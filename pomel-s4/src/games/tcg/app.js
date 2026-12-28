// TCG Pomel — interface. Point d'entrée : mount(element, adapter, options).
import * as E from './engine.js';
import * as K from './collection.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Number(n).toLocaleString('fr-FR');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PICTO = { 'Prod': '🖨️', 'SSI/Dev': '⚙️', 'Projet': '📋', 'Conformité': '⚖️', 'Créa': '🎨', 'Formation': '🎓', 'RSE': '🌱', 'Légendes': '✨' };

export async function mount(root, adapter, opts = {}) {
  const base = (opts.assetsBase ?? adapter.assetsBase ?? './').replace(/\/?$/, '/');
  const cards = opts.cards || (await (await fetch(base + 'data/cartes.json')).json());
  const C = Object.fromEntries(cards.map((c) => [c.id, c]));
  const boosterCards = cards.filter((c) => !c.horsBooster);
  let S = Object.assign(K.newState(), (await adapter.loadState()) || {});
  let balance = await adapter.getBalance();
  const ui = { tab: 'home', filter: { fac: 'all', rar: 'all', own: 'all' }, deckEdit: null, duel: null, sel: null, targeting: null, busy: false };

  root.classList.add('tcgp');
  if (opts.embedded) root.classList.add('embedded');
  const img = (id) => `${base}cartes/${id}.webp`;
  // Le serveur renvoie toujours l'état à jour : on ne modifie jamais la collection ici
  const sync = (r) => { if (r?.state) S = Object.assign(K.newState(), r.state); if (r?.balance != null) balance = r.balance; return r; };
  const call = async (p) => { try { return sync(await p); } catch (e) { toast(e?.message || 'Ça n’a pas marché. Réessaie.'); return null; } };
  const toast = (msg, ms = 2600) => {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; root.appendChild(t); setTimeout(() => t.remove(), ms);
  };
  const cardHTML = (id, { cls = '', count = null, holo = false, isNew = false, extra = '' } = {}) =>
    `<div class="card ${cls} ${holo ? 'holo' : ''}" data-card="${id}"><img src="${img(id)}" alt="${esc(C[id]?.nom)}" loading="lazy">` +
    `${count !== null ? `<span class="count">×${count}</span>` : ''}${isNew ? '<span class="new">NOUVELLE</span>' : ''}${holo ? '<span class="holotag">ÉDITION POMEL</span>' : ''}${extra}</div>`;

  // ------------------------------------------------------------ rendu général
  function render() {
    if (ui.duel) return renderDuel();
    const tabs = [['home', '🏠', 'Accueil'], ['collection', '🗂️', 'Album'], ['decks', '🃏', 'Decks'], ['play', '⚔️', 'Duel'], ['rules', '📖', 'Règles']];
    root.innerHTML = `
      <div class="topbar"><div class="logo">🍊 TCG Pomel</div>
        <span class="chip gold" title="Solde de Pomels">🪙 ${fmt(balance)}</span>
        <span class="chip" title="Confettis (Déchiqueteuse)">🎊 ${fmt(S.confettis)}</span></div>
      <div class="wrap">${({ home: homeHTML, collection: collectionHTML, decks: decksHTML, play: playHTML, rules: rulesHTML })[ui.tab]()}</div>
      <nav class="nav">${tabs.map(([k, i, l]) => `<button data-tab="${k}" class="${ui.tab === k ? 'on' : ''}"><span class="i">${i}</span>${l}</button>`).join('')}</nav>`;
  }

  // ------------------------------------------------------------ accueil / boutique
  function homeHTML() {
    const comp = K.completion(cards, S);
    const freeOk = S.lastFreeWeek !== K.weekKey();
    return `
      <div class="hero"><h1>Bienvenue au bureau, ${esc(adapter.user?.pseudo || '')}</h1>
        <div class="muted">${comp.total.have}/${comp.total.total} cartes · ${S.opened} boosters ouverts · ${S.stats.wins} victoires</div>
        <div class="bar"><div style="width:${comp.total.pct}%"></div></div></div>
      <h2 class="sectiontitle">La boutique</h2>
      <div class="grid2">
        <div class="panel pack-offer"><div class="pack-mini"></div><div style="display:grid;gap:8px">
          <b>Booster</b><span class="muted">5 cartes : 2 Communes, 2 Peu communes, 1 Rare ou mieux.</span>
          <div class="row"><button class="btn primary" data-buy="1" ${balance < K.ECONOMY.boosterPrice ? 'disabled' : ''}>🪙 ${fmt(K.ECONOMY.boosterPrice)}</button>
          <button class="btn" data-buy="free" ${freeOk ? '' : 'disabled'}>${freeOk ? '🎁 Gratuit cette semaine' : '🎁 Déjà pris cette semaine'}</button></div></div></div>
        <div class="panel pack-offer"><div class="pack-mini" style="filter:hue-rotate(40deg)"></div><div style="display:grid;gap:8px">
          <b>Coffret de 5 boosters</b><span class="muted">−10 % par rapport à 5 boosters achetés un par un.</span>
          <div class="row"><button class="btn primary" data-buy="5" ${balance < K.ECONOMY.boxPrice ? 'disabled' : ''}>🪙 ${fmt(K.ECONOMY.boxPrice)}</button></div></div></div>
      </div>
      <div class="panel" style="margin-top:12px;display:grid;gap:6px">
        <div class="row" style="justify-content:space-between"><b>Garantie Légendaire</b><span class="muted">${S.pityCount}/${K.ECONOMY.pity}</span></div>
        <div class="pity"><div style="width:${(100 * S.pityCount) / K.ECONOMY.pity}%"></div></div>
        <span class="muted" style="font-size:13px">Une Légendaire au plus tard tous les ${K.ECONOMY.pity} boosters. Holo : environ 1 booster sur 10.</span></div>
      ${S.titles.length ? `<h2 class="sectiontitle">Tes titres</h2><div class="row">${S.titles.map((t) => `<span class="chip gold">🏅 ${esc(t)}</span>`).join('')}</div>` : ''}`;
  }

  async function buy(kind) {
    if (ui.busy) return;
    ui.busy = true;
    try {
      const before = S.titles, r = await call(adapter.open(kind === 'free' ? 'free' : kind === '5' ? 'box' : 'single')); // tirage par le serveur
      if (!r) return;
      const titles = S.titles.filter((t) => !before.includes(t));
      for (const p of r.packs) await openingAnimation(p);
      if (titles.length) toast(`Nouveau titre : ${titles.join(', ')} 🏅`, 4000);
      render();
    } finally { ui.busy = false; }
  }

  function openingAnimation(pack) {
    return new Promise((resolve) => {
      const ov = document.createElement('div'); ov.className = 'opening';
      ov.innerHTML = `<div style="display:grid;gap:16px;justify-items:center"><div class="bigpack" role="button" aria-label="Ouvrir le booster">🍊</div><div class="muted">Touche le booster pour le déchirer</div></div>`;
      root.appendChild(ov);
      ov.querySelector('.bigpack').addEventListener('click', (e) => {
        e.currentTarget.classList.add('tear');
        setTimeout(() => {
          ov.innerHTML = `<div style="display:grid;gap:16px;justify-items:center;width:100%">
            <div class="reveal">${pack.map((d, k) => `<div class="flip r-${d.rarete}" data-k="${k}"><div class="inner">
              <div class="face back"><div class="card"><img src="${img('_dos')}" alt="Dos de carte"></div></div>
              <div class="face front">${cardHTML(d.id, { holo: d.holo, isNew: d.isNew })}</div></div></div>`).join('')}</div>
            <div class="row"><button class="btn" data-all>Tout retourner</button><button class="btn primary" data-done disabled>Continuer</button></div></div>`;
          const flips = [...ov.querySelectorAll('.flip')];
          const check = () => { if (flips.every((f) => f.classList.contains('on'))) ov.querySelector('[data-done]').disabled = false; };
          flips.forEach((f) => f.addEventListener('click', () => { f.classList.add('on'); check(); }));
          ov.querySelector('[data-all]').addEventListener('click', async () => { for (const f of flips) { f.classList.add('on'); await sleep(160); } check(); });
          ov.querySelector('[data-done]').addEventListener('click', () => { ov.remove(); resolve(); });
        }, 420);
      });
    });
  }

  // ------------------------------------------------------------ album / collection
  function collectionHTML() {
    const f = ui.filter, comp = K.completion(cards, S);
    const list = boosterCards.filter((c) => (f.fac === 'all' || c.faction === f.fac) && (f.rar === 'all' || c.rarete === f.rar)
      && (f.own === 'all' || (f.own === 'have' ? S.owned[c.id] > 0 : f.own === 'miss' ? !S.owned[c.id] : K.spareCount(S, c.id) > 0)));
    const spares = boosterCards.reduce((s, c) => s + K.spareCount(S, c.id), 0);
    return `
      <div class="row" style="justify-content:space-between"><h2>L'Organigramme</h2><span class="chip">${comp.total.have}/${comp.total.total}</span></div>
      <div class="grid2" style="margin:12px 0">${K.FACTIONS.map((fa) => `<button class="panel" data-fac="${fa}" style="text-align:left;display:grid;gap:6px;${f.fac === fa ? 'border-color:var(--gold)' : ''}">
        <div class="row" style="justify-content:space-between"><b>${PICTO[fa]} ${fa}</b><span class="muted">${comp[fa].have}/${comp[fa].total}</span></div>
        <div class="bar"><div style="width:${comp[fa].pct}%"></div></div>${comp[fa].pct === 100 ? `<span class="muted">🏅 ${K.TITLES[fa]}</span>` : ''}</button>`).join('')}</div>
      <div class="panel row" style="justify-content:space-between;margin-bottom:12px"><div><b>🎊 La Déchiqueteuse</b><div class="muted" style="font-size:13px">Les doubles au-delà de 2 deviennent des Confettis (holos conservés). ${spares} carte(s) en trop.</div></div>
        <button class="btn small" data-shredall ${spares ? '' : 'disabled'}>Tout déchiqueter</button></div>
      <div class="filters">${['all', ...K.FACTIONS].map((x) => `<button data-ffac="${x}" class="${f.fac === x ? 'on' : ''}">${x === 'all' ? 'Toutes' : PICTO[x] + ' ' + x}</button>`).join('')}</div>
      <div class="filters">${['all', ...K.RARITIES].map((x) => `<button data-frar="${x}" class="${f.rar === x ? 'on' : ''}">${x === 'all' ? 'Toutes raretés' : x}</button>`).join('')}
        ${[['all', 'Tout'], ['have', 'Possédées'], ['miss', 'Manquantes'], ['spare', 'En trop']].map(([k, l]) => `<button data-fown="${k}" class="${f.own === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div class="cardgrid" style="margin-top:8px">${list.map((c) => cardHTML(c.id, { cls: S.owned[c.id] ? '' : 'off', count: S.owned[c.id] ? S.owned[c.id] : null, holo: !!S.holo[c.id] })).join('') || '<p class="muted">Aucune carte.</p>'}</div>`;
  }

  function showCard(id, { actions = '', note = '' } = {}) {
    const c = C[id], m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = `<div class="box">${cardHTML(id, { holo: !!S.holo[id] })}
      <div class="note"><b class="r-${c.rarete}">${esc(c.rarete)}</b> · ${PICTO[c.faction]} ${esc(c.faction)} · ${esc(c.type)}${c.atk != null ? ` · ⚡${c.atk} ❤️${c.def}` : ''}<br>${esc(c.effet)}</div>
      ${note ? `<div class="note">${note}</div>` : ''}<div class="actions">${actions}<button class="btn" data-close>Fermer</button></div></div>`;
    m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-close]')) m.remove(); });
    root.appendChild(m);
    return m;
  }
  function collectionCard(id) {
    const c = C[id], own = S.owned[id] || 0, price = K.ECONOMY.craft[c.rarete], gain = K.ECONOMY.shred[c.rarete];
    const canShred = Math.min(own - 1, own - (S.holo[id] || 0)) > 0;
    const m = showCard(id, {
      note: `Tu en as <b>${own}</b>${S.holo[id] ? ` (dont ${S.holo[id]} holo)` : ''}. Fabriquer : ${price} 🎊 · Déchiqueter : +${gain} 🎊`,
      actions: `<button class="btn primary" data-craft ${S.confettis >= price ? '' : 'disabled'}>Fabriquer (${price} 🎊)</button>
        <button class="btn" data-shred ${canShred ? '' : 'disabled'}>Déchiqueter 1</button>`,
    });
    m.querySelector('[data-craft]').addEventListener('click', async () => { if (!(await call(adapter.craft(id)))) return; m.remove(); toast(`${c.nom} fabriquée !`); render(); });
    m.querySelector('[data-shred]').addEventListener('click', async () => { const r = await call(adapter.shred(id)); if (!r) return; m.remove(); toast(`+${r.gain} Confettis`); render(); });
  }

  // ------------------------------------------------------------ decks
  const ownedDeckOk = (d) => E.validateDeck(cards, d.cards).ok && d.cards.every((id, _, a) => a.filter((x) => x === id).length <= (S.owned[id] || 0));
  function decksHTML() {
    if (ui.deckEdit) return deckEditorHTML();
    return `
      <div class="row" style="justify-content:space-between"><h2>Mes decks</h2><button class="btn primary small" data-newdeck>+ Nouveau deck</button></div>
      <p class="muted">20 cartes, 2 exemplaires au plus, une seule Légendaire, et au moins 6 Personnages. Tu peux mélanger les factions.</p>
      <div class="grid2">${S.decks.map((d, k) => { const v = E.validateDeck(cards, d.cards); const own = ownedDeckOk(d);
        return `<div class="panel" style="display:grid;gap:8px"><div class="row" style="justify-content:space-between"><b>${esc(d.name)}</b><span class="muted">${d.cards.length}/20</span></div>
          <span class="muted" style="font-size:13px">${v.ok ? (own ? '✅ Prêt à jouer' : '⚠️ Il te manque des cartes') : '⚠️ ' + esc(v.reason)}</span>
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
        <div class="row" style="justify-content:space-between"><span class="${v.ok ? '' : 'muted'}">${d.cards.length}/20 · ${d.cards.filter((id) => C[id].type === 'Personnage').length} Personnages · ${v.ok ? '✅ valide' : esc(v.reason)}</span>
        <div class="row"><select data-autofac aria-label="Faction pour remplir">${K.FACTIONS.map((x) => `<option>${x}</option>`).join('')}</select><button class="btn small" data-autofill>Remplir</button><button class="btn small" data-deckclear>Vider</button></div></div>
        <div class="decklist">${lines.map((id) => `<div class="line" data-rem="${id}"><span class="c">${C[id].cafe}</span><span class="r-${C[id].rarete}">${esc(C[id].nom)}</span><span class="muted">${PICTO[C[id].faction]}</span><b>×${counts[id]}</b></div>`).join('')}</div></div>
      <div class="filters">${['all', ...K.FACTIONS].map((x) => `<button data-ffac="${x}" class="${f.fac === x ? 'on' : ''}">${x === 'all' ? 'Toutes' : PICTO[x] + ' ' + x}</button>`).join('')}</div>
      <p class="muted" style="font-size:13px">Touche une carte pour l'ajouter, une ligne de la liste pour la retirer.</p>
      <div class="cardgrid">${pool.map((c) => cardHTML(c.id, { count: `${counts[c.id] || 0}/${Math.min(2, S.owned[c.id])}`, cls: (counts[c.id] || 0) >= Math.min(2, S.owned[c.id]) ? 'off' : '' }).replace('data-card=', 'data-add=')).join('') || '<p class="muted">Aucune carte possédée.</p>'}</div>`;
  }

  // ------------------------------------------------------------ duel : préparation
  const LOANER = K.FACTIONS.filter((f) => f !== 'Légendes');
  function playHTML() {
    const mine = S.decks.map((d, k) => ({ k, d })).filter(({ d }) => ownedDeckOk(d));
    return `
      <h2>Défi contre le bot</h2>
      <p class="muted">Parties de 3 à 5 minutes. Gagne contre le bot pour recevoir ${K.ECONOMY.botWinConfettis} 🎊 (${K.ECONOMY.botWinDailyCap} fois par jour).</p>
      <div class="panel" style="display:grid;gap:10px">
        <label>Ton deck<br><select data-mydeck style="width:100%">
          ${mine.map(({ k, d }) => `<option value="own:${k}">${esc(d.name)}</option>`).join('')}
          ${LOANER.map((f) => `<option value="loan:${f}">Deck de prêt — ${PICTO[f]} ${f}</option>`).join('')}</select></label>
        <label>Adversaire<br><select data-botdeck style="width:100%">${['random', ...LOANER].map((f) => `<option value="${f}">${f === 'random' ? '🎲 Au hasard' : PICTO[f] + ' ' + f}</option>`).join('')}</select></label>
        <button class="btn primary" data-startduel>⚔️ Lancer la partie</button></div>
      <div class="panel" style="margin-top:12px"><b>Bilan</b> <span class="muted">· ${S.stats.wins} victoires · ${S.stats.losses} défaites · ${S.stats.draws} égalités</span></div>
      <p class="muted" style="font-size:13px;margin-top:12px">Les decks de prêt permettent de jouer tout de suite, même sans cartes.</p>`;
  }
  function startDuel(mySel, botSel) {
    let myDeck, myName = adapter.user?.pseudo || 'Toi';
    if (mySel.startsWith('own:')) myDeck = S.decks[+mySel.slice(4)].cards.slice();
    else myDeck = E.autoDeck(cards, mySel.slice(5));
    const fac = botSel === 'random' ? LOANER[Math.floor(Math.random() * LOANER.length)] : botSel;
    const botDeck = E.autoDeck(cards, fac);
    const G = E.createGame({ cards, decks: [myDeck, botDeck], names: [myName, `Bot ${fac}`], seed: (Math.random() * 2147483647) | 0 });
    ui.duel = { G, botFac: fac, rewarded: false };
    ui.sel = null; ui.targeting = null;
    call(adapter.duelStart());
    render();
    if (G.active === 1) botTurn();
  }

  // ------------------------------------------------------------ duel : plateau
  function deskHTML(G, side, k, targets) {
    const p = G.p[side].desk[k], isT = targets && targets.some((t) => t.side === side && t.desk === k);
    if (!p) return `<div class="desk ${isT ? 'target' : ''}" data-desk="${side}:${k}">Bureau ${k + 1}</div>`;
    const c = C[p.id], atk = E.power(G, p), maxd = p.maxd;
    const st = [];
    if (p.tunnels.length) st.push(`<i class="tun">🚧${p.tunnels.length}</i>`);
    if (p.sick) st.push('<i title="Vient d’arriver">💤</i>');
    if (p.skip) st.push('<i title="Saute son tour">⏸️</i>');
    if (p.puff) st.push('<i>💨</i>');
    if (p.f.away) st.push('<i>🚶</i>');
    if (p.objs.length) st.push(`<i title="${esc(p.objs.map((o) => C[o].nom).join(', '))}">🎒${p.objs.length}</i>`);
    if (G.p[side].turn && p.id === 'le-teletravailleur-fantome' && G.p[side].turn % 2 === 1) st.push('<i>👻</i>');
    return `<div class="desk filled ${p.sick ? 'sick' : ''} ${isT ? 'target' : ''}" data-desk="${side}:${k}">${cardHTML(p.id, {})}
      <div class="status">${st.join('')}</div>
      <div class="stats"><b class="${atk > c.atk ? 'buff' : atk < c.atk ? 'hurt' : ''}">⚡${atk}</b><b class="${p.hp < maxd ? 'hurt' : maxd > c.def ? 'buff' : ''}">❤️${p.hp}</b></div></div>`;
  }
  function renderDuel() {
    const { G } = ui.duel, me = G.p[0], bot = G.p[1], my = G.active === 0 && !G.over;
    const targets = ui.targeting?.targets || null;
    const cups = (P) => `<span class="cups">${[1, 2, 3, 4, 5, 6].slice(0, Math.max(5, P.cafe)).map((k) => `<span class="${k <= P.cafe ? 'full' : ''}">☕</span>`).join('')}</span>`;
    const moral = (P) => `<span class="moral">❤️ ${P.moral}<span class="m"><div style="width:${(100 * P.moral) / E.MORAL}%"></div></span></span>`;
    const lieu = G.lieu ? `<div class="lieu filled ${G.lieu.off ? 'off' : ''}" data-lieu>${cardHTML(G.lieu.id)}</div>` : '<div class="lieu">Lieu</div>';
    const last = G.log.slice(-3).map((l) => `<div>${esc(l.msg)}</div>`).join('');
    const hand = me.hand.map((id, h) => {
      const chk = E.canPlay(G, 0, h), ev = E.evolveTargets(G, 0, h), evOk = my && ev.length && E.evolveCost(G, 0, id) <= me.cafe;
      const cost = chk.cost ?? E.costOf(G, 0, id);
      return cardHTML(id, { cls: `${my && (chk.ok || evOk) ? 'playable' : ''} ${ui.sel === h ? 'sel' : ''}`,
        extra: `<span class="cost ${cost < C[id].cafe ? 'cheaper' : cost > C[id].cafe ? 'dearer' : ''}">${cost}</span>` }).replace('data-card=', `data-hand="${h}" data-card=`);
    }).join('');
    const frigoBtn = G.lieu && G.lieu.id === 'le-frigo-commun' && G.lieu.owner === 1 && G.lieu.frigo && my && me.cafe >= 1 && !me.f.frigoDone ? `<button class="btn small" data-frigo>🧊 Manger (1 ☕)</button>` : '';
    const quadriBtn = G.lieu && G.lieu.id === 'imprime-en-quadri' && G.lieu.owner === 0 && !G.lieu.off && my && !me.f.quadriDone && me.hand.length ? `<button class="btn small" data-quadri>🎨 Quadri</button>` : '';
    root.innerHTML = `
      <div class="duel">
        <div class="pbar ${G.active === 1 ? 'active' : ''}"><span class="name">🤖 ${esc(bot.name)}</span>
          <span title="Pièges posés" class="traps">${bot.traps.map(() => '<span></span>').join('')}</span>
          <span class="muted" title="Main / pioche">🂠 ${bot.hand.length} · 📚 ${bot.deck.length}</span>${moral(bot)}</div>
        ${me.seen?.length ? `<div class="muted" style="font-size:12px">👀 Tu as vu dans sa main : ${me.seen.map((id) => esc(C[id].nom)).join(', ')}</div>` : ''}
        <div class="desks">${[0, 1, 2].map((k) => deskHTML(G, 1, k, targets)).join('')}</div>
        <div class="mid">${lieu}<div class="lastlog" data-log>${last}</div>
          <div style="display:grid;gap:6px;justify-items:end"><span class="chip">Tour ${Math.max(me.turn, bot.turn)}/${E.TURNS}</span><button class="btn small" data-quit>Quitter</button></div></div>
        <div class="desks">${[0, 1, 2].map((k) => deskHTML(G, 0, k, targets)).join('')}</div>
        <div class="pbar ${my ? 'active' : ''}"><span class="name">🙂 ${esc(me.name)}</span>
          <span class="traps">${me.traps.map((t) => `<span title="${esc(C[t].nom)}"></span>`).join('')}</span>
          ${cups(me)}<span class="muted">📚 ${me.deck.length}</span>${moral(me)}</div>
        ${ui.targeting ? `<div class="panel row" style="justify-content:space-between;padding:8px 10px"><span>🎯 Choisis la cible de <b>${esc(C[ui.targeting.id].nom)}</b></span><button class="btn small" data-canceltarget>Annuler</button></div>` : ''}
        <div class="hand">${hand || '<span class="muted" style="padding:20px">Main vide</span>'}</div>
        <div class="row" style="justify-content:space-between">${frigoBtn}${quadriBtn}<span class="muted" style="font-size:12px">${my ? (me.limit < 99 ? `Cartes : ${me.played}/${me.limit}` : '') : 'Le bot réfléchit…'}</span>
          <button class="btn primary endbtn" data-endturn ${my && !ui.targeting ? '' : 'disabled'}>Fin de journée ▶</button></div>
      </div>
      ${G.over ? endBannerHTML(G) : ''}`;
    if (G.over && !ui.duel.rewarded) finishDuel(G);
    flashEvents(G);
  }
  function flashEvents(G) {
    for (const e of G.events || []) if (e.kind === 'attack') { const el = root.querySelector(`[data-desk="${1 - e.side}:${e.desk}"]`); if (el) el.classList.add('hit'); }
  }
  function endBannerHTML(G) {
    const win = G.winner === 0, draw = G.winner === null;
    return `<div class="banner"><div class="box"><h2>${draw ? 'Égalité' : win ? 'Victoire !' : 'Défaite'}</h2>
      <div class="muted">${G.endReason === '17h58' ? '17h58 : fin de la journée.' : win ? 'Le bot part à l’amiable.' : 'Tu pars à l’amiable…'} Moral ${G.p[0].moral} – ${G.p[1].moral}</div>
      ${ui.duel.reward ? `<div class="chip gold" style="justify-self:center">+${ui.duel.reward} 🎊 Confettis</div>` : ''}
      <div class="row" style="justify-content:center"><button class="btn primary" data-rematch>Rejouer</button><button class="btn" data-quitduel>Retour</button></div></div></div>`;
  }
  async function finishDuel(G) {
    ui.duel.rewarded = true;
    const duel = ui.duel, r = await call(adapter.duelEnd(G.winner === 0 ? 'win' : G.winner === 1 ? 'loss' : 'draw'));
    if (r?.reward && ui.duel === duel) { duel.reward = r.reward; renderDuel(); }
  }
  async function botTurn() {
    const { G } = ui.duel;
    if (G.over || G.active !== 1) return;
    renderDuel();
    await sleep(500);
    const from = G.log.length;
    E.aiPlayTurn(G);
    const lines = G.log.slice(from).filter((l) => l.kind !== 'turn').map((l) => l.msg);
    renderDuel();
    if (lines.length && !G.over) {
      const f = document.createElement('div'); f.className = 'botfeed';
      f.innerHTML = `<b>Tour du bot</b>${lines.slice(-8).map((m) => `<div>${esc(m)}</div>`).join('')}`;
      root.appendChild(f); setTimeout(() => f.remove(), 3200); f.addEventListener('click', () => f.remove());
    }
  }
  function doAct(a) {
    const { G } = ui.duel;
    try { E.act(G, a); } catch (e) { toast(e.message); return false; }
    ui.sel = null; ui.targeting = null;
    renderDuel();
    if (G.active === 1 && !G.over) botTurn();
    return true;
  }
  function handClick(h) {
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
    return `<h2>Les règles en 1 minute</h2><div class="rules panel" style="margin-top:12px">
      <div><b>But.</b> Faire tomber le Moral adverse de 15 à 0 (« départ à l'amiable »). Au bout de 10 tours chacun, c'est 17h58 : le plus de Moral gagne.</div>
      <div><b>Café.</b> 1 tasse au 1ᵉʳ tour, puis +1 par tour (5 au maximum). Chaque carte coûte du Café (chiffre sur la tasse).</div>
      <div><b>Ton tour.</b> Tu pioches, tu joues tes cartes, puis « Fin de journée » : chacun de tes Personnages attaque le bureau d'en face, ou le Moral adverse si ce bureau est vide.</div>
      <div><b>Combat.</b> La DEF (❤️) est la vie du Personnage : l'ATK (⚡) de l'attaquant la fait baisser, les dégâts restent. Un Personnage n'attaque pas le tour où il arrive.</div>
      <div><b>Tunnels 🚧.</b> Posés sur un Personnage adverse, ils l'empêchent d'attaquer. Touche ton Personnage pour les traiter en payant du Café.</div>
      <div><b>Évolution.</b> Une carte « Évolution de X » se pose sur X (en jeu depuis un tour) pour la différence de Café. Le Personnage est soigné et garde ses Objets.</div>
      <div><b>Turn-over.</b> Les Personnages Prod partent au bout de 3 tours, sauf si tu paies 1 Café (automatique si tu en as).</div>
      <div><b>Factions.</b> +1 ATK contre la faction suivante : Conformité → Projet → Prod → Créa → SSI/Dev → Conformité.</div>
      <div><b>Pièges.</b> Posés face cachée, ils se déclenchent tout seuls pendant le tour adverse.</div></div>
      <h2 class="sectiontitle">Collection</h2><div class="rules panel">
      <div><b>Booster.</b> ${fmt(K.ECONOMY.boosterPrice)} Pomels, ou ${fmt(K.ECONOMY.boxPrice)} le coffret de 5. Un booster gratuit chaque semaine.</div>
      <div><b>Garantie.</b> Une Légendaire au plus tard tous les ${K.ECONOMY.pity} boosters.</div>
      <div><b>Déchiqueteuse.</b> Un double rapporte 1 / 2 / 5 / 20 / 75 Confettis selon sa rareté ; une carte se fabrique pour 5 / 10 / 20 / 80 / 300.</div></div>`;
  }

  // ------------------------------------------------------------ événements
  root.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-tab],[data-buy],[data-card],[data-fac],[data-ffac],[data-frar],[data-fown],[data-shredall],[data-newdeck],[data-editdeck],[data-deldeck],[data-deckback],[data-decksave],[data-autofill],[data-deckclear],[data-rem],[data-add],[data-startduel],[data-hand],[data-desk],[data-endturn],[data-canceltarget],[data-log],[data-quit],[data-rematch],[data-quitduel],[data-lieu],[data-frigo],[data-quadri]');
    if (!t || t.closest('.modal')) return;
    const d = t.dataset;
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
      if (d.quit !== undefined) { if (ui.duel.G.over || await adapter.confirm('Abandonner la partie ? Elle comptera comme une défaite.')) { if (!ui.duel.G.over) await call(adapter.duelEnd('loss')); ui.duel = null; ui.tab = 'play'; render(); } return; }
      if (d.rematch !== undefined) { const sel = root.ownerDocument.defaultView.__tcgpLastSel || ['loan:Prod', 'random']; ui.duel = null; return startDuel(...sel); }
      if (d.quitduel !== undefined) { ui.duel = null; ui.tab = 'play'; return render(); }
      return;
    }
    if (d.card && ui.tab === 'collection') return collectionCard(d.card);
    if (d.fac) { ui.filter.fac = ui.filter.fac === d.fac ? 'all' : d.fac; return render(); }
    if (d.ffac) { ui.filter.fac = d.ffac; return render(); }
    if (d.frar) { ui.filter.rar = d.frar; return render(); }
    if (d.fown) { ui.filter.own = d.fown; return render(); }
    if (d.shredall !== undefined) { const r = await call(adapter.shred(null)); if (!r) return; toast(`${r.cards} carte(s) déchiquetée(s) : +${r.gain} 🎊`); return render(); }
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
  return { refresh: async () => { balance = await adapter.getBalance(); render(); }, getState: () => S };
}
