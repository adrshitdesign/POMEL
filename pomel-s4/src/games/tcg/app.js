// TCG Pomel — interface. Point d'entrée : mount(element, adapter, options).
import * as E from './engine.js';
import * as K from './collection.js';
import { icon } from '../../lib/icons.js';
import { openPack, recap, burst } from './opening.js';
import { demoGame, demoBot, STEPS } from './demo.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Number(n).toLocaleString('fr-FR');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PICTO = { 'Prod': '🖨️', 'SSI/Dev': '⚙️', 'Projet': '📋', 'Conformité': '⚖️', 'Créa': '🎨', 'Formation': '🎓', 'RSE': '🌱', 'Légendes': '✨' };
const DEMO_KEY = 'pomel-tcg-demo';
const demoDone = () => { try { return !!localStorage.getItem(DEMO_KEY); } catch { return false; } };
const markDemo = () => { try { localStorage.setItem(DEMO_KEY, '1'); } catch { /* stockage indisponible */ } };

export async function mount(root, adapter, opts = {}) {
  const base = (opts.assetsBase ?? adapter.assetsBase ?? './').replace(/\/?$/, '/');
  const cards = opts.cards || (await (await fetch(base + 'data/cartes.json')).json());
  const C = Object.fromEntries(cards.map((c) => [c.id, c]));
  const boosterCards = cards.filter((c) => !c.horsBooster);
  let S = Object.assign(K.newState(), (await adapter.loadState()) || {});
  let balance = await adapter.getBalance();
  const ui = { tab: 'home', filter: { fac: 'all', rar: 'all', own: 'all' }, deckEdit: null, duel: null, sel: null, targeting: null, busy: false, anim: false };
  const sfx = (k) => adapter.sfx?.(k);

  root.classList.add('tcgp');
  if (opts.embedded) root.classList.add('embedded');
  const img = (id) => `${base}cartes/${id}.webp`;
  // Le serveur renvoie toujours l'état à jour : on ne modifie jamais la collection ici
  const sync = (r) => { if (r?.state) S = Object.assign(K.newState(), r.state); if (r?.balance != null) balance = r.balance; return r; };
  const call = async (p) => { try { return sync(await p); } catch (e) { toast(e?.message || 'Ça n’a pas marché. Réessaie.'); return null; } };
  const toast = (msg, ms = 2600) => {
    root.querySelectorAll('.toast').forEach((x) => x.remove());
    const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; root.appendChild(t); setTimeout(() => t.remove(), ms);
  };
  const cardHTML = (id, { cls = '', count = null, holo = false, isNew = false, extra = '' } = {}) =>
    `<div class="card ${cls} ${holo ? 'holo' : ''}" data-card="${id}"><img src="${img(id)}" alt="${esc(C[id]?.nom)}" loading="lazy">` +
    `${count !== null ? `<span class="count">×${count}</span>` : ''}${isNew ? '<span class="new">Nouvelle</span>' : ''}${holo ? '<span class="holotag">ÉDITION POMEL</span>' : ''}${extra}</div>`;
  // Carte pas encore obtenue : on ne montre que son dos et son numéro
  const hiddenHTML = (c) => `<div class="card mystery" data-card="${c.id}" role="img" aria-label="Carte n° ${c.n}, pas encore obtenue"><img src="${img('_dos')}" alt="" loading="lazy"><span class="q">?</span><span class="num">N° ${c.n}</span></div>`;
  const plate = (t, cls = '') => `<h2 class="plate ${cls}">${t}</h2>`;

  // ------------------------------------------------------------ rendu général
  function render() {
    root.classList.toggle('calm', document.documentElement.dataset.motion === 'reduce');
    root.classList.toggle('playing', !!ui.duel); document.documentElement.style.overflow = ui.duel ? 'hidden' : '';
    if (ui.duel) return renderDuel();
    const tabs = [['home', 'gift', 'Boosters'], ['collection', 'book', 'Album'], ['decks', 'cards', 'Decks'], ['play', 'swords', 'Duel'], ['rules', 'info', 'Règles']];
    root.innerHTML = `
      <div class="topbar"><div class="plate dark logo">TCG Pomel</div>
        <span class="chip gold" title="Solde de Pomels">${icon('coin')} ${fmt(balance)}<span class="lbl">Pomels</span></span>
        <span class="chip" title="Confettis de la Déchiqueteuse">${icon('sparkle')} ${fmt(S.confettis)}<span class="lbl">Confettis</span></span></div>
      <nav class="nav" aria-label="Menu du TCG">${tabs.map(([k, i, l]) => `<button data-tab="${k}" class="${ui.tab === k ? 'on' : ''}" ${ui.tab === k ? 'aria-current="page"' : ''}>${icon(i)}<span>${l}</span></button>`).join('')}</nav>
      <div class="wrap">${({ home: homeHTML, collection: collectionHTML, decks: decksHTML, play: playHTML, rules: rulesHTML })[ui.tab]()}</div>`;
  }

  // ------------------------------------------------------------ accueil / boutique
  function homeHTML() {
    const comp = K.completion(cards, S), E$ = K.ECONOMY;
    const freeOk = S.test || S.lastFreeWeek !== K.weekKey(), off = (p) => (!S.test && balance < p ? 'disabled' : '');
    const price = (p) => (S.test ? 'Ouvrir (test)' : `${icon('coin')} ${fmt(p)}`);
    return `
      <section class="hero" style="--img:url('${base}accueil.webp')"><h1 class="plate">Bienvenue au bureau</h1>
        <p><b>${comp.total.have}</b> cartes sur ${comp.total.total} · <b>${S.opened}</b> boosters ouverts · <b>${S.stats.wins}</b> victoires</p>
        <div class="bar"><div style="width:${comp.total.pct}%"></div></div>
        <div class="row">${demoDone() ? `<button class="btn primary" data-tab="play">${icon('swords')} Jouer un duel</button>` : `<button class="btn primary" data-demo>${icon('play')} Apprendre à jouer</button>`}<button class="btn" data-tab="collection">${icon('book')} Mon album</button></div></section>
      ${root.classList.contains('calm') && adapter.motionOn ? `<div class="panel row between"><span>Les animations sont coupées, sans doute par un réglage de ton appareil.</span><button class="btn small" data-motion>Les activer sur Pomel</button></div>` : ''}
      <div class="shop">
        <article class="offer"><img src="${base}booster.webp" alt="" class="oimg" width="440" height="660"><div>${plate('Booster')}
          <p>5 cartes : 2 Communes, 2 Peu communes et 1 Rare ou mieux.</p>
          <div class="row"><button class="btn primary" data-buy="1" ${off(E$.boosterPrice)}>${price(E$.boosterPrice)}</button>
          <button class="btn ${freeOk ? 'gift' : ''}" data-buy="free" ${freeOk ? '' : 'disabled'}>${icon('gift')} ${freeOk ? 'Gratuit' : 'Déjà pris cette semaine'}</button></div></div></article>
        <article class="offer"><img src="${base}coffret.webp" alt="" class="oimg" width="560" height="620"><div>${plate('Coffret')}
          <p>5 boosters, 10 % moins cher qu’à l’unité.</p>
          <div class="row"><button class="btn primary" data-buy="5" ${off(E$.boxPrice)}>${price(E$.boxPrice)}</button></div></div></article>
      </div>
      <div class="panel pityrow"><div class="row between"><b>Légendaire garantie</b><span class="muted">au plus tard dans ${E$.pity - S.pityCount} booster${E$.pity - S.pityCount > 1 ? 's' : ''}</span></div>
        <div class="pity"><div style="width:${(100 * S.pityCount) / E$.pity}%"></div></div></div>
      ${S.titles.length ? `${plate('Tes titres', 'sec')}<div class="row">${S.titles.map((t) => `<span class="chip gold">${icon('medal')} ${esc(t)}</span>`).join('')}</div>` : ''}`;
  }

  async function buy(kind) {
    if (ui.busy) return;
    ui.busy = true;
    try {
      const before = S.titles, r = await call(adapter.open(kind === 'free' ? 'free' : kind === '5' ? 'box' : 'single')); // tirage par le serveur
      if (!r) return;
      await Promise.race([Promise.all([...r.packs.flat().map((d) => img(d.id)), img('_dos'), `${base}booster.webp`].map((u) => { const i = new Image(); i.src = u; return i.decode?.().catch(() => {}); })), sleep(2500)]); // pas de carte blanche au retournement
      const titles = S.titles.filter((t) => !before.includes(t)), o = { base, cardHTML, sfx, names: (id) => C[id].nom, onZoom: (id) => showCard(id), total: r.packs.length };
      for (let k = 0; k < r.packs.length; k++) if ((await openPack(root, r.packs[k], { ...o, index: k + 1 })) === 'skip') { await recap(root, r.packs.slice(k + 1), o); break; }
      if (titles.length) toast(`Nouveau titre : ${titles.join(', ')}`, 4000);
      render();
    } finally { ui.busy = false; }
  }

  // ------------------------------------------------------------ album / collection
  function collectionHTML() {
    const f = ui.filter, comp = K.completion(cards, S);
    const list = boosterCards.filter((c) => (f.fac === 'all' || c.faction === f.fac) && (f.rar === 'all' || c.rarete === f.rar)
      && (f.own === 'all' || (f.own === 'have' ? S.owned[c.id] > 0 : f.own === 'miss' ? !S.owned[c.id] : K.spareCount(S, c.id) > 0)));
    const spares = boosterCards.reduce((s, c) => s + K.spareCount(S, c.id), 0);
    return `
      <div class="row between headrow">${plate('L’Organigramme')}<span class="chip gold">${comp.total.have} / ${comp.total.total}</span></div>
      <div class="facs">${K.FACTIONS.map((fa) => `<button class="fac ${f.fac === fa ? 'on' : ''}" data-fac="${fa}" aria-pressed="${f.fac === fa}">
        <b>${PICTO[fa]} ${fa}</b><span>${comp[fa].pct === 100 ? `${icon('medal')} ${K.TITLES[fa]}` : `${comp[fa].have} / ${comp[fa].total}`}</span>
        <span class="bar"><span style="width:${comp[fa].pct}%"></span></span></button>`).join('')}</div>
      ${spares ? `<div class="panel row between shredrow"><div><b>La Déchiqueteuse</b><div class="muted">${spares} carte${spares > 1 ? 's' : ''} en trop (au-delà de 2) à changer en Confettis. Les holos sont gardées.</div></div>
        <button class="btn small" data-shredall>Tout déchiqueter</button></div>` : ''}
      <div class="filters">${[['all', 'Tout'], ['have', 'Obtenues'], ['miss', 'Manquantes'], ['spare', 'En trop']].map(([k, l]) => `<button data-fown="${k}" class="${f.own === k ? 'on' : ''}">${l}</button>`).join('')}
        <i></i>${['all', ...K.RARITIES].map((x) => `<button data-frar="${x}" class="${f.rar === x ? 'on' : ''}">${x === 'all' ? 'Toutes raretés' : x}</button>`).join('')}</div>
      <div class="cardgrid">${list.map((c) => (S.owned[c.id] ? cardHTML(c.id, { count: S.owned[c.id] > 1 ? S.owned[c.id] : null, holo: !!S.holo[c.id] }) : hiddenHTML(c))).join('') || '<p class="muted">Aucune carte ici.</p>'}</div>`;
  }

  function modal(html) {
    const m = document.createElement('div'); m.className = 'modal'; m.innerHTML = `<div class="box">${html}</div>`;
    m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-close]')) m.remove(); });
    root.appendChild(m); return m;
  }
  function showCard(id, { actions = '', note = '' } = {}) {
    const c = C[id];
    return modal(`${cardHTML(id, { holo: !!S.holo[id] })}
      <div class="note"><b class="r-${c.rarete}">${esc(c.rarete)}</b> · ${PICTO[c.faction]} ${esc(c.faction)} · ${esc(c.type)}${c.atk != null ? ` · ⚡${c.atk} ❤️${c.def}` : ''}<br>${esc(c.effet)}</div>
      ${note ? `<div class="note strong">${note}</div>` : ''}<div class="actions">${actions}<button class="btn" data-close>Fermer</button></div>`);
  }
  function collectionCard(id) {
    const c = C[id], own = S.owned[id] || 0, price = K.ECONOMY.craft[c.rarete], gain = K.ECONOMY.shred[c.rarete];
    const canShred = Math.min(own - 1, own - (S.holo[id] || 0)) > 0, craft = `<button class="btn primary" data-craft ${S.confettis >= price ? '' : 'disabled'}>Fabriquer : ${price} Confettis</button>`;
    const m = own
      ? showCard(id, { note: `Tu en as <b>${own}</b>${S.holo[id] ? `, dont ${S.holo[id]} holo` : ''}.`, actions: `${craft}<button class="btn" data-shred ${canShred ? '' : 'disabled'}>Déchiqueter 1 : +${gain}</button>` })
      : modal(`${hiddenHTML(c)}<div class="note">Carte n° ${c.n}, pas encore obtenue.<br><b class="r-${c.rarete}">${esc(c.rarete)}</b> · ${PICTO[c.faction]} ${esc(c.faction)}</div>
        <div class="note">Trouve-la dans un booster ou fabrique-la : tu as ${fmt(S.confettis)} Confetti${S.confettis > 1 ? 's' : ''}.</div><div class="actions">${craft}<button class="btn" data-close>Fermer</button></div>`);
    m.querySelector('[data-craft]').addEventListener('click', async (e) => {
      e.currentTarget.disabled = true;
      if (!(await call(adapter.craft(id)))) { m.remove(); return; }
      m.remove(); render(); const x = showCard(id, { note: `${esc(c.nom)} est à toi !` }), el = x.querySelector('.card'); el.classList.add('born'); sfx('win'); burst(x, el, { n: 30, colors: ['#f7cd52', '#fff'], far: 220 });
    });
    m.querySelector('[data-shred]')?.addEventListener('click', async () => { const r = await call(adapter.shred(id)); if (!r) return; m.remove(); toast(`+${r.gain} Confettis`); render(); });
  }

  // ------------------------------------------------------------ decks
  const ownedDeckOk = (d) => E.validateDeck(cards, d.cards).ok && d.cards.every((id, _, a) => a.filter((x) => x === id).length <= (S.owned[id] || 0));
  function decksHTML() {
    if (ui.deckEdit) return deckEditorHTML();
    return `
      <div class="row between headrow">${plate('Mes decks')}<button class="btn primary small" data-newdeck>+ Nouveau deck</button></div>
      <p class="muted">20 cartes, 2 exemplaires au plus, une seule Légendaire, et au moins 6 Personnages. Tu peux mélanger les factions.</p>
      <div class="grid2">${S.decks.map((d, k) => { const v = E.validateDeck(cards, d.cards); const own = ownedDeckOk(d);
        return `<div class="panel" style="display:grid;gap:8px"><div class="row" style="justify-content:space-between"><b>${esc(d.name)}</b><span class="muted">${d.cards.length}/20</span></div>
          <span class="muted" style="font-size:13px">${v.ok ? (own ? 'Prêt à jouer' : 'Il te manque des cartes') : esc(v.reason)}</span>
          <div class="row"><button class="btn small" data-editdeck="${k}">Modifier</button><button class="btn small danger" data-deldeck="${k}">Supprimer</button></div></div>`; }).join('') || '<p class="muted">Pas encore de deck. Ouvre quelques boosters, puis crée ton premier deck (le bouton « Remplir » le complète tout seul).</p>'}</div>`;
  }
  function deckEditorHTML() {
    const d = ui.deckEdit, v = E.validateDeck(cards, d.cards), f = ui.filter;
    const counts = {}; d.cards.forEach((id) => (counts[id] = (counts[id] || 0) + 1));
    const lines = Object.keys(counts).sort((a, b) => C[a].cafe - C[b].cafe || C[a].nom.localeCompare(C[b].nom));
    const pool = boosterCards.filter((c) => S.owned[c.id] > 0 && (f.fac === 'all' || c.faction === f.fac));
    return `
      <div class="row" style="justify-content:space-between"><button class="btn small" data-deckback>← Retour</button>
        <button class="btn primary small" data-decksave ${d.cards.length ? '' : 'disabled'}>Enregistrer</button></div>
      <div class="panel" style="margin:12px 0;display:grid;gap:8px"><input type="text" data-deckname value="${esc(d.name)}" maxlength="30" aria-label="Nom du deck">
        <div class="row" style="justify-content:space-between"><span class="${v.ok ? '' : 'muted'}">${d.cards.length}/20 · ${d.cards.filter((id) => C[id].type === 'Personnage').length} Personnages · ${v.ok ? 'valide' : esc(v.reason)}</span>
        <div class="row"><select data-autofac aria-label="Faction pour remplir">${K.FACTIONS.map((x) => `<option>${x}</option>`).join('')}</select><button class="btn small" data-autofill>Remplir</button><button class="btn small" data-deckclear>Vider</button></div></div>
        <div class="decklist">${lines.map((id) => `<div class="line" data-rem="${id}"><span class="c">${C[id].cafe}</span><span class="r-${C[id].rarete}">${esc(C[id].nom)}</span><span class="muted">${PICTO[C[id].faction]}</span><b>×${counts[id]}</b></div>`).join('')}</div></div>
      <div class="filters">${['all', ...K.FACTIONS].map((x) => `<button data-ffac="${x}" class="${f.fac === x ? 'on' : ''}">${x === 'all' ? 'Toutes' : PICTO[x] + ' ' + x}</button>`).join('')}</div>
      <p class="muted" style="font-size:13px">Touche une carte pour l'ajouter, une ligne de la liste pour la retirer.</p>
      <div class="cardgrid">${pool.map((c) => cardHTML(c.id, { count: `${counts[c.id] || 0}/${Math.min(2, S.owned[c.id])}`, cls: (counts[c.id] || 0) >= Math.min(2, S.owned[c.id]) ? 'off' : '' }).replace('data-card=', 'data-add=')).join('') || '<p class="muted">Aucune carte possédée.</p>'}</div>`;
  }

  // ------------------------------------------------------------ duel : préparation
  const LOANER = K.FACTIONS.filter((f) => f !== 'Légendes');
  function playHTML() {
    const mine = S.decks.map((d, k) => ({ k, d })).filter(({ d }) => ownedDeckOk(d)), seen = demoDone();
    const demo = `<div class="panel demo ${seen ? '' : 'big'}"><img src="${img('le-lead-dev')}" alt=""><div>${seen ? '<b>Un doute sur les règles ?</b>' : plate('Première partie ?')}<p>Une démo guidée de 2 minutes : tu poses, tu bloques, tu fais évoluer, et tu comprends quand tes cartes attaquent.</p>
      <button class="btn ${seen ? 'small' : 'primary'}" data-demo>${icon('play')} ${seen ? 'Refaire la démo' : 'Lancer la démo'}</button></div></div>`;
    return `${seen ? '' : demo}
      <div class="headrow">${plate('Duel contre le bot')}</div>
      <p class="muted">3 à 5 minutes. Une victoire rapporte ${K.ECONOMY.botWinConfettis} Confettis, ${K.ECONOMY.botWinDailyCap} fois par jour.</p>
      <div class="panel duelsetup">
        <label>Ton deck<select data-mydeck>
          ${mine.map(({ k, d }) => `<option value="own:${k}">${esc(d.name)}</option>`).join('')}
          ${LOANER.map((f) => `<option value="loan:${f}">Deck de prêt : ${PICTO[f]} ${f}</option>`).join('')}</select></label>
        <label>Adversaire<select data-botdeck>${['random', ...LOANER].map((f) => `<option value="${f}">${f === 'random' ? 'Au hasard' : PICTO[f] + ' ' + f}</option>`).join('')}</select></label>
        <button class="btn primary" data-startduel>${icon('swords')} Lancer la partie</button></div>
      <p class="muted">Pas encore assez de cartes ? Les decks de prêt sont complets et gratuits. Ton bilan : ${S.stats.wins} victoires, ${S.stats.losses} défaites, ${S.stats.draws} égalités.</p>
      ${seen ? demo : ''}`;
  }
  function openDuel(G, extra = {}) {
    ui.duel = { G, rewarded: false, seen: new Set(), botTurns: 0, ...extra };
    ui.sel = null; ui.targeting = null; ui.anim = false;
    render(); root.scrollTop = 0;
  }
  function startDuel(mySel, botSel) {
    const myDeck = mySel.startsWith('own:') ? S.decks[+mySel.slice(4)].cards.slice() : E.autoDeck(cards, mySel.slice(5));
    const fac = botSel === 'random' ? LOANER[Math.floor(Math.random() * LOANER.length)] : botSel;
    const G = E.createGame({ cards, decks: [myDeck, E.autoDeck(cards, fac)], names: [adapter.user?.pseudo || 'Toi', `Bot ${fac}`], seed: (Math.random() * 2147483647) | 0 });
    call(adapter.duelStart());
    openDuel(G);
    if (G.active === 1) botTurn(); else turnBanner('À toi de commencer');
  }
  const startDemo = () => openDuel(demoGame(cards, adapter.user?.pseudo || 'Toi'), { demo: { step: 0 }, rewarded: true });

  // ------------------------------------------------------------ duel : plateau
  const WHY = { tunnel: 'bloqué par un Tunnel', absent: 'absent ce tour', pause: 'en pause puff', saute: 'saute son tour', arrive: 'vient d’arriver', empeche: 'ne peut pas attaquer' };
  function deskHTML(G, side, k, targets) {
    const p = G.p[side].desk[k], isT = targets && targets.some((t) => t.side === side && t.desk === k);
    if (!p) return `<div class="desk ${isT ? 'target' : ''}" data-desk="${side}:${k}"><span>Bureau vide</span></div>`;
    const c = C[p.id], atk = E.power(G, p), maxd = p.maxd;
    const st = [];
    if (p.tunnels.length) st.push(`<i class="tun">🚧${p.tunnels.length}</i>`);
    if (p.sick) st.push('<i title="Vient d’arriver">💤</i>');
    if (p.skip) st.push('<i title="Saute son tour">⏸️</i>');
    if (p.puff) st.push('<i>💨</i>');
    if (p.f.away) st.push('<i>🚶</i>');
    if (p.objs.length) st.push(`<i title="${esc(p.objs.map((o) => C[o].nom).join(', '))}">🎒${p.objs.length}</i>`);
    if (G.p[side].turn && p.id === 'le-teletravailleur-fantome' && G.p[side].turn % 2 === 1) st.push('<i>👻</i>');
    const fresh = !ui.duel.seen.has(p.uid); ui.duel.seen.add(p.uid);
    return `<div class="desk filled ${p.sick ? 'sick' : ''} ${isT ? 'target' : ''} ${fresh ? 'drop' : ''}" data-desk="${side}:${k}">${cardHTML(p.id, {})}
      <div class="status">${st.join('')}</div>
      <div class="stats"><b class="${atk > c.atk ? 'buff' : atk < c.atk ? 'hurt' : ''}">⚡${atk}</b><b data-hp class="${p.hp < maxd ? 'hurt' : maxd > c.def ? 'buff' : ''}">❤️${p.hp}</b></div></div>`;
  }
  // Entre les deux rangées : ce que chaque Personnage va faire tout seul à la fin du tour de son camp
  function lanesHTML(G) {
    const mine = E.forecast(G, 0), his = E.forecast(G, 1);
    const cell = (f, dir) => (!f ? '' : `<span class="${dir} ${f.can ? '' : 'no'}" title="${f.can ? (f.face ? 'Attaque le Personnage d’en face' : 'Attaque le Moral') : WHY[f.why]}">${f.can ? `${dir === 'up' ? '▲' : '▼'} −${f.dmg}${f.face ? '' : ' ❤️'}` : { arrive: '💤', tunnel: '🚧' }[f.why] || '⏸️'}</span>`);
    return `<div class="lanes" aria-label="Attaques annoncées">${[0, 1, 2].map((k) => `<div>${cell(his[k], 'down')}${cell(mine[k], 'up')}</div>`).join('')}</div>`;
  }
  function hintText(G, my, playable) {
    const me = G.p[0], n = E.forecast(G, 0).filter((f) => f?.can);
    if (!my) return 'Au tour du bot…';
    if (ui.targeting) return '';
    if (playable) return `Touche une carte au contour doré pour la jouer (${me.cafe} Café${me.cafe > 1 ? 's' : ''}).${me.limit < 99 ? ` Cartes : ${me.played}/${me.limit}.` : ''}`;
    return n.length ? 'Plus rien à jouer. Finis ton tour : tes Personnages attaquent tout seuls.' : 'Plus rien à jouer. Finis ton tour.';
  }
  function renderDuel() {
    const duel = ui.duel, { G } = duel, me = G.p[0], bot = G.p[1], my = G.active === 0 && !G.over && !ui.anim;
    const targets = ui.targeting?.targets || null;
    const cups = (P) => `<span class="cups" aria-label="${P.cafe} Café">${Array.from({ length: Math.max(E.MAX_CAFE, P.cafe) }, (_, k) => `<span class="${k < P.cafe ? 'full' : ''}">☕</span>`).join('')}</span>`;
    const moral = (P, s) => `<span class="moral" data-moral="${s}">❤️ <b>${P.moral}</b><span class="m"><span style="width:${(100 * P.moral) / E.MORAL}%"></span></span></span>`;
    const lieu = G.lieu ? `<button class="lieu filled ${G.lieu.off ? 'off' : ''}" data-lieu>${icon('door')} ${esc(C[G.lieu.id].nom)}</button>` : '';
    const last = G.log.filter((l) => l.kind !== 'turn').slice(-2).map((l) => `<div>${esc(l.msg)}</div>`).join('');
    let playable = false;
    const hand = me.hand.map((id, h) => {
      const chk = E.canPlay(G, 0, h), ev = E.evolveTargets(G, 0, h), evOk = my && ev.length && E.evolveCost(G, 0, id) <= me.cafe;
      const cost = evOk && !chk.ok ? E.evolveCost(G, 0, id) : chk.cost ?? E.costOf(G, 0, id), ok = my && (chk.ok || evOk); playable ||= ok;
      return cardHTML(id, { cls: `${ok ? 'playable' : ''} ${evOk ? 'evo' : ''} ${ui.sel === h ? 'sel' : ''}`,
        extra: `<span class="cost ${cost < C[id].cafe ? 'cheaper' : cost > C[id].cafe ? 'dearer' : ''}">${cost}</span>${evOk ? '<span class="evotag">Évolution</span>' : ''}` }).replace('data-card=', `data-hand="${h}" role="button" data-card=`);
    }).join('');
    const frigoBtn = G.lieu && G.lieu.id === 'le-frigo-commun' && G.lieu.owner === 1 && G.lieu.frigo && my && me.cafe >= 1 && !me.f.frigoDone ? `<button class="btn small" data-frigo>🧊 Manger (1 ☕)</button>` : '';
    const quadriBtn = G.lieu && G.lieu.id === 'imprime-en-quadri' && G.lieu.owner === 0 && !G.lieu.off && my && !me.f.quadriDone && me.hand.length ? `<button class="btn small" data-quadri>🎨 Quadri</button>` : '';
    const n = E.forecast(G, 0).filter((f) => f?.can).length, x = root.querySelector('.hand')?.scrollLeft || 0;
    root.innerHTML = `
      <div class="duel ${duel.demo ? 'isdemo' : ''}">
        ${coachHTML()}
        <div class="pbar ${G.active === 1 ? 'active' : ''}"><span class="name">${icon('robot')} ${esc(bot.name)}</span>
          ${bot.traps.length ? `<span title="Pièges posés" class="traps">${bot.traps.map(() => '<span></span>').join('')}</span>` : ''}
          <span class="muted" title="Cartes en main">${icon('cards')} ${bot.hand.length}</span>${moral(bot, 1)}<button class="quit" data-quit aria-label="Quitter la partie">${icon('close')}</button></div>
        ${me.seen?.length ? `<div class="muted seen">Tu as vu dans sa main : ${me.seen.map((id) => esc(C[id].nom)).join(', ')}</div>` : ''}
        <div class="board"><div class="desks">${[0, 1, 2].map((k) => deskHTML(G, 1, k, targets)).join('')}</div>
        ${lanesHTML(G)}
        <div class="desks">${[0, 1, 2].map((k) => deskHTML(G, 0, k, targets)).join('')}</div></div>
        <div class="pbar ${my ? 'active' : ''}"><span class="name">${icon('user')} ${esc(me.name)}</span>
          ${me.traps.length ? `<span class="traps" title="Tes pièges">${me.traps.map((t) => `<span title="${esc(C[t].nom)}"></span>`).join('')}</span>` : ''}
          ${cups(me)}${moral(me, 0)}</div>
        ${ui.targeting ? `<div class="panel row between targetbar"><span>${icon('target')} Choisis la cible de <b>${esc(C[ui.targeting.id].nom)}</b></span><button class="btn small" data-canceltarget>Annuler</button></div>` : ''}
        <div class="hand">${hand || '<span class="muted empty">Main vide</span>'}</div>
        <div class="endrow"><span class="hint">${hintText(G, my, playable)}</span>${frigoBtn}${quadriBtn}
          <button class="btn primary endbtn" data-endturn ${my && !ui.targeting ? '' : 'disabled'}>${n && my ? `Finir et attaquer <small>${n} attaque${n > 1 ? 's' : ''}</small>` : 'Finir mon tour'}</button></div>
        <div class="mid"><span class="chip">Tour ${Math.max(me.turn, bot.turn)} sur ${E.TURNS}</span>${lieu}<button class="lastlog" data-log aria-label="Voir le journal de la partie">${last}</button></div>
      </div>
      ${G.over && !ui.anim ? endBannerHTML(G) : ''}`;
    root.querySelector('.hand').scrollLeft = x;
    if (G.over && !ui.anim) { if (duel.demo) markDemo(); if (!duel.rewarded) finishDuel(G); if (!duel.cheered) { duel.cheered = true; sfx(G.winner === 0 ? 'win' : 'error'); if (G.winner === 0) burst(root.querySelector('.banner'), root.querySelector('.banner .plate'), { n: 50, colors: ['#f7cd52', '#ff7c86', '#fff', '#b06bff'], far: 320 }); } }
    coachFocus();
  }

  // ------------------------------------------------------------ duel : démo guidée
  const coachStep = () => (ui.duel?.demo && !ui.duel.G.over && !ui.anim && ui.duel.G.active === 0 ? STEPS[ui.duel.demo.step] : null);
  function coachHTML() {
    if (!ui.duel.demo || ui.duel.G.over) return '';
    const s = coachStep();
    if (!s) return `<div class="coach wait"><p>${ui.duel.G.active === 1 ? 'Le bot joue. Regarde ses Personnages attaquer.' : 'Tes Personnages attaquent.'}</p></div>`;
    return `<div class="coach" role="status"><div class="row between"><b>${s.t}</b><span class="muted">${ui.duel.demo.step + 1} / ${STEPS.length}</span></div><p>${s.x}</p>
      ${s.ok ? '' : '<button class="btn primary small" data-coachnext>Compris</button>'}</div>`;
  }
  function coachFocus() {
    const s = coachStep(); if (!s) return;
    const els = [...root.querySelectorAll(s.hl)]; els.forEach((e) => e.classList.add('spot'));
    const e = els.at(-1), coach = root.querySelector('.coach');
    if (!e || ui.duel.demo.shown === ui.duel.demo.step + (ui.targeting ? 0.5 : 0)) return;
    ui.duel.demo.shown = ui.duel.demo.step + (ui.targeting ? 0.5 : 0);
    e.closest('.hand')?.scrollTo({ left: e.offsetLeft - 40, behavior: 'smooth' });
    // l'élément montré doit être visible sous la bulle du coach
    const r = e.getBoundingClientRect(), top = coach.getBoundingClientRect().bottom + 12, bottom = root.querySelector('.endrow').getBoundingClientRect().top - 12;
    if (e.closest('.endrow')) return;
    if (r.top < top || r.bottom > bottom) root.scrollBy({ top: r.bottom > bottom ? Math.min(r.bottom - bottom, r.top - top) : r.top - top, behavior: 'smooth' });
  }

  // ------------------------------------------------------------ duel : animations
  const $desk = (s, k) => root.querySelector(`[data-desk="${s}:${k}"]`);
  function float(el, txt, cls = '') { if (!el) return; const f = document.createElement('span'); f.className = `float ${cls}`; f.textContent = txt; el.appendChild(f); setTimeout(() => f.remove(), 1000); }
  function setMoral(s, v) { const el = root.querySelector(`[data-moral="${s}"]`); if (!el) return; el.querySelector('b').textContent = v; el.querySelector('.m > span').style.width = `${(100 * v) / E.MORAL}%`; el.classList.remove('ouch'); void el.offsetWidth; el.classList.add('ouch'); }
  // Rejoue sur le plateau encore affiché ce que le moteur vient de faire
  async function animate(events, moralBefore) {
    const m = moralBefore.slice(), alive = () => root.isConnected && ui.duel;
    for (const e of events) {
      if (!alive()) return;
      if (e.kind === 'attack') {
        const a = $desk(e.side, e.desk), d = $desk(1 - e.side, e.desk), dir = e.side ? 'lunge-down' : 'lunge-up';
        a?.classList.remove(dir); void a?.offsetWidth; a?.classList.add(dir); await sleep(260);
        if (e.target) { sfx('pop'); d?.classList.add('hit'); float(d, `−${e.dmg}`); const hp = d?.querySelector('[data-hp]'); if (hp) { hp.textContent = `❤️${e.hp}`; hp.className = 'hurt'; } await sleep(430); d?.classList.remove('hit'); }
      } else if (e.kind === 'leave') { $desk(e.side, e.desk)?.classList.add('gone'); await sleep(320); }
      else if (e.kind === 'moral') { m[e.side] = Math.max(0, m[e.side] + e.n); sfx('error'); setMoral(e.side, m[e.side]); float(root.querySelector(`[data-moral="${e.side}"]`), `${e.n} Moral`.replace('-', '−'), 'big'); await sleep(620); }
      else if (e.kind === 'trap') await spotlight(e.id, `Piège ! ${e.side ? 'Le bot' : 'Tu'} l’avai${e.side ? 't' : 's'} posé.`, 1700);
      else if (e.kind === 'tunnel') { float($desk(e.side, e.desk), '🚧'); await sleep(450); }
    }
  }
  // Une carte en grand au milieu du plateau (ce que joue le bot) ; un toucher la fait passer
  function spotlight(id, txt, ms = 1500) {
    return new Promise((ok) => {
      const s = document.createElement('div'); s.className = 'spotcard'; s.innerHTML = `${cardHTML(id)}<div class="plate dark">${txt}</div>`;
      root.appendChild(s); let over = false; const end = () => { if (over) return; over = true; s.remove(); ok(); };
      s.addEventListener('click', (e) => { e.stopPropagation(); end(); }); setTimeout(end, ms);
    });
  }
  function turnBanner(t) { const b = document.createElement('div'); b.className = 'turnflash'; b.innerHTML = `<div class="plate gold">${t}</div>`; root.appendChild(b); setTimeout(() => b.remove(), 1100); }
  // Joue une action, l'anime, puis redessine
  async function perform(a) {
    const { G } = ui.duel, duel = ui.duel, before = [G.p[0].moral, G.p[1].moral];
    E.act(G, a);
    const ev = G.events.slice();
    ui.sel = null; ui.targeting = null;
    if (ev.some((e) => ['attack', 'leave', 'moral', 'trap', 'tunnel'].includes(e.kind))) {
      ui.anim = true; root.querySelectorAll('[data-endturn], .hand').forEach((x) => { x.disabled = true; x.classList.add('locked'); });
      await animate(ev, before);
      if (ui.duel !== duel) return false;
      ui.anim = false;
    }
    if (ev.some((e) => e.kind === 'evolve')) sfx('win'); else if (ev.some((e) => e.kind === 'enter')) sfx('click');
    return true;
  }

  function endBannerHTML(G) {
    const win = G.winner === 0, draw = G.winner === null, demo = ui.duel.demo;
    if (demo) return `<div class="banner"><div class="box"><div class="plate gold huge">Tu sais jouer !</div>
      <div class="recapt"><p><b>Tes Personnages attaquent tout seuls</b> à la fin de ton tour, en face d’eux.</p><p><b>Bureau vide en face ?</b> C’est le Moral qui prend.</p><p><b>Bloque</b> avec tes Personnages et tes Tunnels 🚧.</p><p>Il reste les Objets, les Lieux et les Pièges : leur effet est écrit sur la carte.</p></div>
      <div class="row center"><button class="btn primary" data-quitduel>Choisir un deck et jouer</button><button class="btn" data-demo>Refaire la démo</button></div></div></div>`;
    return `<div class="banner"><div class="box"><div class="plate ${win ? 'gold' : 'dark'} huge">${draw ? 'Égalité' : win ? 'Victoire !' : 'Défaite'}</div>
      <p>${G.endReason === '17h58' ? 'Il est 17h58, la journée est finie : le plus de Moral gagne.' : win ? 'Le bot part à l’amiable.' : 'Tu pars à l’amiable…'}</p>
      <p class="score">${G.p[0].moral} <small>à</small> ${G.p[1].moral}</p>
      ${ui.duel.reward ? `<div class="chip gold">${icon('sparkle')} +${ui.duel.reward} Confettis</div>` : ''}
      <div class="row center"><button class="btn primary" data-rematch>Rejouer</button><button class="btn" data-quitduel>Retour</button></div></div></div>`;
  }
  async function finishDuel(G) {
    ui.duel.rewarded = true;
    const duel = ui.duel, r = await call(adapter.duelEnd(G.winner === 0 ? 'win' : G.winner === 1 ? 'loss' : 'draw'));
    if (r?.reward && ui.duel === duel) { duel.reward = r.reward; renderDuel(); }
  }
  async function botTurn() {
    const duel = ui.duel, { G } = duel, here = () => ui.duel === duel && root.isConnected;
    if (G.over || G.active !== 1) return;
    duel.botTurns++; renderDuel(); await sleep(700);
    for (const a of duel.demo ? demoBot(G, duel.botTurns) : E.aiPlan(G)) {
      if (!here()) return;
      if (G.over || G.active !== 1) break;
      const id = G.p[1].hand[a.hand];
      if (a.type === 'play' || a.type === 'evolve') {
        const c = C[id], who = a.target ? G.p[a.target.side].desk[a.target.desk] : null;
        await spotlight(id, c.type === 'Piège' ? 'Le bot pose un piège' : a.type === 'evolve' ? 'Le bot fait évoluer' : who ? `Le bot vise ${esc(C[who.id].nom)}` : 'Le bot joue', c.type === 'Personnage' ? 1100 : 1900);
      }
      if (!here()) return;
      try { if (!(await perform(a))) return; } catch { continue; }
      renderDuel(); await sleep(a.type === 'end' ? 0 : 380);
    }
    if (!here()) return;
    if (G.active === 1 && !G.over) { try { await perform({ type: 'end' }); } catch { /* partie finie */ } if (here()) renderDuel(); }
    if (here() && !G.over) turnBanner('À toi !');
  }
  async function doAct(a) {
    const duel = ui.duel, { G } = duel;
    if (ui.anim || G.active !== 0) return false;
    const s = coachStep();
    if (duel.demo && !(s?.ok && s.ok(G, a))) { ui.sel = null; ui.targeting = null; renderDuel(); toast(s?.ok ? 'Pas tout de suite : suis la consigne en haut.' : 'Lis la bulle, puis touche « Compris ».'); return false; }
    if (duel.demo) duel.demo.step++;
    try { if (!(await perform(a))) return false; } catch (e) { if (duel.demo) duel.demo.step--; toast(e.message); return false; }
    renderDuel();
    if (G.active === 1 && !G.over) botTurn();
    return true;
  }
  function handClick(h) {
    if (ui.anim) return;
    const { G } = ui.duel, me = G.p[0], id = me.hand[h], my = G.active === 0 && !G.over;
    const chk = E.canPlay(G, 0, h), ev = E.evolveTargets(G, 0, h);
    const evCost = ev.length ? E.evolveCost(G, 0, id) : null;
    ui.sel = h; renderDuel();
    const m = showCard(id, {
      note: my ? (chk.ok ? `Coût : ${chk.cost} ☕ (tu en as ${me.cafe})` : esc(chk.reason)) + (ev.length ? `<br>Évolution possible pour ${evCost} ☕` : '') : 'Attends ton tour.',
      actions: `${my ? `<button class="btn primary" data-doplay ${chk.ok ? '' : 'disabled'}>Jouer</button>` : ''}
        ${my && ev.length ? `<button class="btn primary" data-doevolve ${evCost <= me.cafe ? '' : 'disabled'}>Évoluer (${evCost} ☕)</button>` : ''}`,
    });
    m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-close]')) { ui.sel = null; renderDuel(); } });
    m.querySelector('[data-doplay]')?.addEventListener('click', () => {
      m.remove();
      if (chk.needsTarget) { ui.targeting = { kind: 'play', h, id, targets: E.targetsFor(G, 0, h) }; renderDuel(); }
      else doAct({ type: 'play', hand: h });
    });
    m.querySelector('[data-doevolve]')?.addEventListener('click', () => {
      m.remove();
      if (ev.length === 1) doAct({ type: 'evolve', hand: h, desk: ev[0] });
      else { ui.targeting = { kind: 'evolve', h, id, targets: ev.map((k) => ({ side: 0, desk: k })) }; renderDuel(); }
    });
  }
  function deskClick(side, k) {
    const { G } = ui.duel;
    if (ui.anim) return;
    if (ui.targeting) {
      const t = ui.targeting;
      if (!t.targets.some((x) => x.side === side && x.desk === k)) return toast('Cible non valide.');
      if (t.kind === 'play') doAct({ type: 'play', hand: t.h, target: { side, desk: k } });
      else doAct({ type: 'evolve', hand: t.h, desk: k });
      return;
    }
    const p = G.p[side].desk[k];
    if (!p) return;
    const my = side === 0 && G.active === 0 && !G.over, me = G.p[0];
    const tun = p.tunnels.map((t, j) => { const c = E.treatCost(G, 0, p, t);
      return my ? `<button class="btn small" data-treat="${j}" ${c <= me.cafe ? '' : 'disabled'}>Traiter ${esc(C[t.id].nom)} (${c} ☕)</button>` : `<span class="chip">🚧 ${esc(C[t.id].nom)} (${t.cost} ☕)</span>`; }).join('');
    const objs = p.objs.map((o) => `<span class="chip">🎒 ${esc(C[o].nom)}</span>`).join('');
    const puff = my && p.objs.includes('la-puff') ? `<button class="btn small" data-puff>${p.puff ? 'Annuler la pause puff' : '💨 Pause puff (soin au lieu d’attaquer)'}</button>` : '';
    const state = [p.sick && 'vient d’arriver (n’attaque pas ce tour)', p.skip && 'saute son prochain tour', p.tunnels.length && 'bloqué par un Tunnel', !E.canAttack(G, p) && side === G.active && !p.sick && 'ne peut pas attaquer ce tour'].filter(Boolean).join(' · ');
    const m = showCard(p.id, { note: `⚡ ${E.power(G, p)} · ❤️ ${p.hp}/${p.maxd}${state ? '<br>' + esc(state) : ''}`, actions: `${tun}${objs}${puff}` });
    m.querySelectorAll('[data-treat]').forEach((b) => b.addEventListener('click', () => { m.remove(); doAct({ type: 'treat', desk: k, tunnel: +b.dataset.treat }); }));
    m.querySelector('[data-puff]')?.addEventListener('click', () => { m.remove(); doAct({ type: 'puff', desk: k }); });
  }
  function showLog() {
    const { G } = ui.duel, m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = `<div class="box"><h3>Journal de la partie</h3><div class="logpanel panel">${G.log.map((l) => `<div class="${l.kind}">${esc(l.msg)}</div>`).join('')}</div><button class="btn" data-close>Fermer</button></div>`;
    m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-close]')) m.remove(); });
    root.appendChild(m); const lp = m.querySelector('.logpanel'); lp.scrollTop = lp.scrollHeight;
  }

  // ------------------------------------------------------------ règles
  function rulesHTML() {
    return `<div class="row between headrow">${plate('Les règles en 1 minute')}<button class="btn small" data-demo>${icon('play')} Voir la démo</button></div><div class="rules panel">
      <div><b>But.</b> Faire tomber le Moral adverse de 15 à 0 (« départ à l'amiable »). Au bout de 10 tours chacun, c'est 17h58 : le plus de Moral gagne.</div>
      <div><b>Café.</b> 1 tasse au 1ᵉʳ tour, puis +1 par tour (5 au maximum). Chaque carte coûte du Café (chiffre sur la tasse).</div>
      <div><b>Ton tour.</b> Tu pioches, tu joues tes cartes, puis tu finis ton tour.</div>
      <div><b>L’attaque est automatique.</b> À la fin de ton tour, chacun de tes Personnages attaque tout seul le bureau d’en face, ou le Moral adverse si ce bureau est vide. Les flèches entre les bureaux annoncent les dégâts : ▲ les tiens, ▼ ceux du bot.</div>
      <div><b>Combat.</b> La DEF (❤️) est la vie du Personnage : l'ATK (⚡) de l'attaquant la fait baisser, les dégâts restent. Un Personnage n'attaque pas le tour où il arrive.</div>
      <div><b>Tunnels 🚧.</b> Posés sur un Personnage adverse, ils l'empêchent d'attaquer. Touche ton Personnage pour les traiter en payant du Café.</div>
      <div><b>Évolution.</b> Une carte « Évolution de X » se pose sur X (en jeu depuis un tour) pour la différence de Café. Le Personnage est soigné et garde ses Objets.</div>
      <div><b>Turn-over.</b> Les Personnages Prod partent au bout de 3 tours, sauf si tu paies 1 Café (automatique si tu en as).</div>
      <div><b>Factions.</b> +1 ATK contre la faction suivante : Conformité → Projet → Prod → Créa → SSI/Dev → Conformité.</div>
      <div><b>Pièges.</b> Posés face cachée, ils se déclenchent tout seuls pendant le tour adverse.</div></div>
      ${plate('Collection', 'sec')}<div class="rules panel">
      <div><b>Booster.</b> ${fmt(K.ECONOMY.boosterPrice)} Pomels, ou ${fmt(K.ECONOMY.boxPrice)} le coffret de 5. Un booster gratuit chaque semaine.</div>
      <div><b>Garantie.</b> Une Légendaire au plus tard tous les ${K.ECONOMY.pity} boosters.</div>
      <div><b>Déchiqueteuse.</b> Un double rapporte 1 / 2 / 5 / 20 / 75 Confettis selon sa rareté ; une carte se fabrique pour 5 / 10 / 20 / 80 / 300.</div></div>`;
  }

  // ------------------------------------------------------------ événements
  root.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-tab],[data-buy],[data-card],[data-fac],[data-ffac],[data-frar],[data-fown],[data-shredall],[data-newdeck],[data-editdeck],[data-deldeck],[data-deckback],[data-decksave],[data-autofill],[data-deckclear],[data-rem],[data-add],[data-startduel],[data-hand],[data-desk],[data-endturn],[data-canceltarget],[data-log],[data-quit],[data-rematch],[data-quitduel],[data-lieu],[data-frigo],[data-quadri],[data-demo],[data-coachnext],[data-motion]');
    if (!t || t.closest('.modal')) return;
    const d = t.dataset;
    if (d.demo !== undefined) return startDemo();
    if (d.motion !== undefined) { adapter.motionOn(); toast('Animations activées. Pour les couper : menu de ton compte, en haut à droite.'); return render(); }
    if (d.coachnext !== undefined) { ui.duel.demo.step++; return renderDuel(); }
    if (d.tab) { ui.tab = d.tab; ui.deckEdit = null; render(); root.scrollIntoView({ block: 'start' }); return; }
    if (d.buy) return buy(d.buy);
    if (ui.duel) {
      const hEl = e.target.closest('[data-hand]'), dEl = e.target.closest('[data-desk]'), lEl = e.target.closest('[data-lieu]');
      if (hEl) return handClick(+hEl.dataset.hand);
      if (dEl) { const [s, k] = dEl.dataset.desk.split(':').map(Number); return deskClick(s, k); }
      if (lEl) return showCard(ui.duel.G.lieu.id, { note: ui.duel.G.lieu.off ? 'Ce Lieu a perdu son effet.' : `Posé par ${esc(ui.duel.G.p[ui.duel.G.lieu.owner].name)}.` });
      if (d.endturn !== undefined) return doAct({ type: 'end' });
      if (d.canceltarget !== undefined) { ui.targeting = null; ui.sel = null; return renderDuel(); }
      if (d.log !== undefined) return showLog();
      if (d.lieu !== undefined) return showCard(ui.duel.G.lieu.id, { note: ui.duel.G.lieu.off ? 'Ce Lieu a perdu son effet.' : `Posé par ${esc(ui.duel.G.p[ui.duel.G.lieu.owner].name)}.` });
      if (d.frigo !== undefined) return doAct({ type: 'frigo' });
      if (d.quadri !== undefined) {
        const { G } = ui.duel; const m = document.createElement('div'); m.className = 'modal';
        m.innerHTML = `<div class="box"><h3>Imprimé en Quadri : défausse 1 carte pour en piocher 1</h3><div class="cardgrid" style="width:100%">${G.p[0].hand.map((id, h) => cardHTML(id).replace('data-card=', `data-qh="${h}" data-card=`)).join('')}</div><button class="btn" data-close>Annuler</button></div>`;
        m.addEventListener('click', (ev) => { const q = ev.target.closest('[data-qh]'); if (q) { m.remove(); doAct({ type: 'quadri', hand: +q.dataset.qh }); } else if (ev.target === m || ev.target.closest('[data-close]')) m.remove(); });
        return root.appendChild(m);
      }
      if (d.quit !== undefined) { if (ui.duel.demo) { markDemo(); ui.duel = null; ui.tab = 'play'; return render(); } if (ui.duel.G.over || await adapter.confirm('Abandonner la partie ? Elle comptera comme une défaite.')) { if (!ui.duel.G.over) await call(adapter.duelEnd('loss')); ui.duel = null; ui.tab = 'play'; render(); } return; }
      if (d.rematch !== undefined) { const sel = root.ownerDocument.defaultView.__tcgpLastSel || ['loan:Prod', 'random']; ui.duel = null; return startDuel(...sel); }
      if (d.quitduel !== undefined) { ui.duel = null; ui.tab = 'play'; return render(); }
      return;
    }
    if (d.card && ui.tab === 'collection') return collectionCard(d.card);
    if (d.fac) { ui.filter.fac = ui.filter.fac === d.fac ? 'all' : d.fac; return render(); }
    if (d.ffac) { ui.filter.fac = d.ffac; return render(); }
    if (d.frar) { ui.filter.rar = d.frar; return render(); }
    if (d.fown) { ui.filter.own = d.fown; return render(); }
    if (d.shredall !== undefined) { const r = await call(adapter.shred(null)); if (!r) return; toast(`${r.cards} carte(s) déchiquetée(s) : +${r.gain} Confettis`); return render(); }
    if (d.newdeck !== undefined) { ui.deckEdit = { k: null, name: `Deck ${S.decks.length + 1}`, cards: [] }; ui.filter.fac = 'all'; return render(); }
    if (d.editdeck) { const k = +d.editdeck; ui.deckEdit = { k, name: S.decks[k].name, cards: S.decks[k].cards.slice() }; return render(); }
    if (d.deldeck) { if (await adapter.confirm('Supprimer ce deck ?')) { await call(adapter.decks(S.decks.filter((_, k) => k !== +d.deldeck))); render(); } return; }
    if (d.deckback !== undefined) { ui.deckEdit = null; return render(); }
    if (d.decksave !== undefined) {
      const de = ui.deckEdit; de.name = root.querySelector('[data-deckname]').value.trim() || de.name;
      const obj = { name: de.name, cards: de.cards }; if (!(await call(adapter.decks(de.k === null ? [...S.decks, obj] : S.decks.map((x, k) => (k === de.k ? obj : x)))))) return;
      ui.deckEdit = null; toast('Deck enregistré'); return render();
    }
    if (d.autofill !== undefined) {
      const fac = root.querySelector('[data-autofac]').value, de = ui.deckEdit;
      const owned = {}; for (const id in S.owned) owned[id] = S.owned[id] - de.cards.filter((x) => x === id).length;
      const extra = E.autoDeck(cards, fac, owned).filter((id) => !(C[id].rarete === 'Légendaire' && de.cards.some((x) => C[x].rarete === 'Légendaire')));
      for (const id of extra) { if (de.cards.length >= E.DECK_SIZE) break; if (de.cards.filter((x) => x === id).length < Math.min(2, S.owned[id])) de.cards.push(id); }
      de.name = root.querySelector('[data-deckname]').value; return render();
    }
    if (d.deckclear !== undefined) { ui.deckEdit.cards = []; return render(); }
    if (d.rem) { const de = ui.deckEdit; de.cards.splice(de.cards.indexOf(d.rem), 1); de.name = root.querySelector('[data-deckname]').value; return render(); }
    if (d.add) {
      const de = ui.deckEdit, id = d.add, n = de.cards.filter((x) => x === id).length;
      if (de.cards.length >= E.DECK_SIZE) return toast('Le deck est complet (20 cartes).');
      if (n >= Math.min(2, S.owned[id] || 0)) return toast(n >= 2 ? '2 exemplaires au maximum.' : 'Tu n’as pas d’autre exemplaire.');
      if (C[id].rarete === 'Légendaire' && de.cards.some((x) => C[x].rarete === 'Légendaire')) return toast('Une seule Légendaire par deck.');
      de.cards.push(id); de.name = root.querySelector('[data-deckname]').value; return render();
    }
    if (d.startduel !== undefined) {
      const sel = [root.querySelector('[data-mydeck]').value, root.querySelector('[data-botdeck]').value];
      root.ownerDocument.defaultView.__tcgpLastSel = sel; return startDuel(...sel);
    }
  });

  render();
  return { destroy: () => { document.documentElement.style.overflow = ''; ui.duel = null; }, refresh: async () => { balance = await adapter.getBalance(); render(); }, getState: () => S };
}
