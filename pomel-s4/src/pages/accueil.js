import { icon } from '../lib/icons.js';
import { esc } from '../lib/dom.js';
import { nf, countdown } from '../lib/fmt.js';
import { bus } from '../lib/ui.js';
import { store, refreshMe } from '../lib/store.js';
import { api } from '../api/index.js';
import { mountFruit, jarHtml, jarUpdate } from '../lib/fruit.js';
import { netMapSvg, lineLegend } from '../lib/netmap.js';
import { feedItemHtml, groupFeed } from '../lib/feed.js';
import { TEAMS } from '../data/network.js';
import { GAMES, STREAK_REWARDS, bpThemeFor, SHOP, GAME_ROUTE, scoreText, scoreLabel } from '../data/catalog.js';
import { avatarHtml, nameHtml } from '../lib/people.js';
import { act } from '../lib/store.js';
import { isOpen, nextFeature, msUntil, features, shownName, isPrelaunch, seesAll, gameShown } from '../lib/features.js';
import { seasonTrack } from './saison.js';
import { earnStatus } from '../lib/earn.js';
import { lockArt } from './bientot.js';
import { toastGain, zestBurst } from '../lib/ui.js';
import { arrivalHtml, arrivalClick, isNew } from '../lib/welcome.js';
import { arrivalRecaps } from '../lib/recap.js';
import { installHtml, installClick } from '../lib/install.js';
import { avgGain, pinHtml } from '../lib/pin.js';
import { EMOJIS } from './proverbe.js';

// Cadeau de Noël 2026 : compte à rebours jusqu'au 25 à minuit, puis il s'ouvre tout seul une fois par visite tant
// qu'il n'est pas pris. Ensuite reste un bouton pour relire le mot (jusqu'au 5 janvier).
let noelShown = false;
function noelGift(el) {
  if (!store.me?.noel) return () => {};
  const at = (import.meta.env.DEV && +localStorage.getItem('noel-at')) || Date.parse('2026-12-25T00:00:00+01:00');
  const b = document.createElement('button'); b.type = 'button'; let gone = false, next = 0, was = null;
  const go = () => import('../lib/noel.js').then((m) => { if (!gone) m.openNoel(store.me); }).catch(() => {});
  const p2 = (n) => String(n).padStart(2, '0');
  const draw = () => {
    const s = store.me?.noel; if (!s) { b.remove(); return; }
    b.className = `noel-pill${s === 'soon' ? ' soon' : ''}`;
    if (s === 'soon') { const t = Math.max(0, Math.ceil((at - Date.now()) / 1000)); b.innerHTML = `${icon('gift')}<span>Un cadeau tombe dans ${p2(Math.floor(t / 3600))}:${p2(Math.floor(t / 60) % 60)}:${p2(t % 60)}</span>`; } else if (s !== was) b.innerHTML = `${icon('gift')}${s === 'ready' ? 'Ton cadeau de Noël' : 'Le mot de Noël'}`;
    was = s;
    if (s === 'ready' && !noelShown) { noelShown = true; setTimeout(go, 600); }
  };
  b.onclick = () => { if (store.me.noel !== 'soon') go(); };
  import('../styles/noel.css').then(() => { if (!gone) document.body.appendChild(b); });
  // à minuit, c'est le serveur qui décide : on lui redemande jusqu'à ce que le cadeau soit là
  const tick = setInterval(() => { if (store.me?.noel !== 'soon') return; draw(); if (Date.now() >= at && Date.now() > next) { next = Date.now() + 4000 + Math.random() * 3000; refreshMe(); } }, 1000);
  const off = bus.on('me', draw); draw();
  return () => { gone = true; clearInterval(tick); b.remove(); off?.(); };
}

export default {
  async mount(el) {
    // Avant l'ouverture officielle : page d'attente
    if (isPrelaunch()) return (await import('./avant.js')).default.mount(el);
    const me = store.me;
    const all = seesAll();
    const noelOff = noelGift(el);
    el.innerHTML = `
    <div class="page">
      <section class="hero">
        <div class="hero-text">
          <span class="eyebrow">À faire maintenant</span>
          <h1 class="${isNew(me) ? 'h1' : 'display'}">${isNew(me) ? 'Joue, gagne des Pomels,<br><b>passe devant tes collègues.</b>' : 'Nouvelle saison.<br><b>Même RER.</b>'}</h1>
          <div data-now><div class="card now skeleton" style="height:96px"></div></div>
        </div>
        <div class="hero-fruit" data-fruit></div>
      </section>

      <section class="quote-day" data-quote hidden></section>

      <section class="arrivals" data-arrivals></section>

      <section class="section today-sec">
        <div class="row-between"><span class="eyebrow">Aujourd’hui</span><span class="mono xsmall muted" data-today-count></span></div>
        <div class="card today-list" data-today>${'<div class="skeleton" style="height:56px;border-radius:14px"></div>'.repeat(4)}</div>
      </section>

      <section class="section" data-mine-wrap>
        <span class="eyebrow">Pour toi</span>
        <div class="mine-grid" data-mine><div class="card skeleton" style="height:180px"></div><div class="card skeleton" style="height:180px"></div></div>
      </section>

      <details class="fold" data-fold="briefing"><summary><span class="eyebrow">Briefing du jour</span>${icon('down')}</summary><section class="section">
        <span class="eyebrow">Briefing du jour</span>
        <div class="terminal" aria-live="polite">
          <div class="row-between label" style="margin-bottom:10px"><span>POMEL://BRIEFING</span><button class="btn btn-quiet btn-sm mono" data-replay style="height:28px;font-size:11px;letter-spacing:.14em">↻ REJOUER</button></div>
          <div data-term></div>
        </div>
      </section></details>

      <details class="fold" data-fold="direct"><summary><span class="eyebrow">${isOpen('conquete') || all ? 'Le réseau et le direct' : 'En direct'}</span>${icon('down')}</summary><section class="split">
        ${isOpen('conquete') || all ? `<div class="main section">
          <div class="row-between"><span class="eyebrow">Le réseau</span><a class="btn btn-quiet btn-sm" href="#/conquete">Ouvrir la Conquête ${icon('arrow')}</a></div>
          <a class="card netmini" href="#/conquete" style="color:inherit" data-net><div class="skeleton" style="aspect-ratio:1000/640"></div></a>
        </div>` : ''}
        <div class="side section">
          <div class="row-between"><span class="eyebrow">En direct <span class="dot pulse" style="margin-left:4px"></span></span><a class="btn btn-quiet btn-sm" href="#/fil">Tout voir</a></div>
          <ul class="list feed" data-feed></ul>
        </div>
      </section></details>

      ${all ? `<section class="section" data-season-wrap>
        <div class="row-between"><span class="eyebrow">La saison <span class="tag">admin</span></span><a class="btn btn-quiet btn-sm" href="#/saison">Toute la saison ${icon('arrow')}</a></div>
        <div class="card pad-lg season-home" data-season></div>
      </section>` : ''}

      <details class="fold" data-fold="banque"><summary><span class="eyebrow">Ton bocal</span><b class="tnum" data-balmini>${nf(me.balance)}</b>${icon('down')}</summary><section class="bank-hero">
        <div class="txt">
          <span class="eyebrow">Banque</span>
          <h2 class="h1">Ton bocal,<br><b data-bal>${nf(me.balance)} Pomels.</b></h2>
          <p class="lead">Chaque gain tombe dans le bocal. Roulette, jeux, missions, paris : tout finit ici.</p>
          <div class="row"><a class="btn btn-primary" href="#/banque">${icon('jar')}Voir la banque</a><a class="btn btn-ghost" href="#/boutique">${icon('bag')}Dépenser</a></div>
        </div>
        <div class="jar-wrap">${jarHtml(me.balance)}</div>
      </section></details>
    </div>`;
    // Téléphone : le bas de page est replié (on retient ce que le joueur ouvre) ; sur ordinateur tout est ouvert
    const small = matchMedia('(max-width: 760px)');
    const folds = () => el.querySelectorAll('[data-fold]').forEach((d) => { let on = false; try { on = localStorage.getItem('pomel-fold-' + d.dataset.fold) === '1'; } catch {} d.open = !small.matches || on; });
    folds(); small.addEventListener('change', folds);
    el.querySelectorAll('[data-fold]').forEach((d) => d.querySelector('summary').addEventListener('click', (e) => { if (!small.matches) { e.preventDefault(); return; } try { localStorage.setItem('pomel-fold-' + d.dataset.fold, d.open ? '0' : '1'); } catch {} }));

    // Arrivée, installation, objet épinglé : au-dessus de la liste du jour, seulement s'il y a quelque chose à dire
    let alive = true, perGame = 0;
    const drawArrivals = () => { const b = el.querySelector('[data-arrivals]'); if (b) b.innerHTML = arrivalHtml(store.me) + installHtml() + pinHtml(perGame, 'card'); };
    drawArrivals();
    const offArr = [bus.on('me', drawArrivals), bus.on('installable', drawArrivals)];
    el.addEventListener('click', async (e) => {
      const a = e.target.closest('[data-arr]'); if (a) { if (await arrivalClick(a.dataset.arr)) drawArrivals(); return; }
      const i = e.target.closest('[data-app]'); if (i) { await installClick(i.dataset.app); drawArrivals(); return; }
      const c = e.target.closest('[data-chest]');
      if (c) { c.disabled = true; const r = await act('day_chest').catch(() => null); if (r) { toastGain(r.reward, 'Coffre du jour'); const b = c.getBoundingClientRect(); zestBurst(b.left + b.width / 2, b.top); } loadToday(); return; }
      if (e.target.closest('[data-todaymore]')) { el.querySelector('[data-today]').classList.add('all'); return; }
      if (e.target.closest('[data-tofruit]')) el.querySelector('[data-fruit]')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    setTimeout(() => arrivalRecaps(() => alive), 900);

    // Proverbe du jour : en grand, juste sous l'accueil, avec les réactions sur place
    const drawQuote = (p) => { const b = el.querySelector('[data-quote]'); if (b && p) { b.innerHTML = quoteHtml(p); b.hidden = false; b.classList.toggle('wait', !p.text); } };
    const loadQuote = () => api.call('proverbe_today').then(drawQuote).catch(() => {});
    loadQuote();
    el.querySelector('[data-quote]').addEventListener('click', async (e) => {
      const b = e.target.closest('[data-qreact]'); if (!b) return;
      const p = await act('proverbe_react', { emoji: b.dataset.qreact }, { refresh: false }).catch(() => null); if (p) drawQuote(p);
    });
    const offQuote = bus.on('rt:feed', (f) => { if (f.kind === 'proverbe') loadQuote(); });

    // Pomelo roulette
    const fruit = mountFruit(el.querySelector('[data-fruit]'), { onSpun: () => loadToday() });

    // Données
    const [notifs, bp, conq, carr, feed, day0] = await Promise.all([
      api.call('notifs').catch(() => ({})), isOpen('battlepass') ? api.call('bp_state').catch(() => null) : null, isOpen('conquete') ? api.call('conquete_state').catch(() => null) : null,
      isOpen('carriere') ? api.call('carriere_today').catch(() => null) : null, api.call('feed_list', { limit: 40 }).catch(() => []), api.call('day_state').catch(() => null),
    ]);

    // Pour toi : événements, défis reçus, collègues en ligne, prochain objectif
    const loadMine = async () => {
      const [evs, duels, people] = await Promise.all([api.call('events_list').catch(() => []), api.call('duels_list').catch(() => ({ incoming: [], outgoing: [] })), api.call('profiles_list').catch(() => [])]);
      const box = el.querySelector('[data-mine]'); if (!box) return;
      box.innerHTML = mineHtml(store.me, evs, duels, people, bp);
    };
    loadMine();
    const mineTimer = setInterval(loadMine, 60000);

    // Terminal
    const lines = briefing(me, notifs, bp, conq, carr);
    let timer;
    const term = el.querySelector('[data-term]');
    const type = () => {
      clearInterval(timer);
      const total = lines.reduce((a, l) => a + l.t.length, 0);
      let n = 0;
      const draw = () => {
        let left = n, cursorDone = false;
        term.innerHTML = lines.map((l) => {
          const take = Math.max(0, Math.min(l.t.length, left)); left -= take;
          const cur = !cursorDone && take < l.t.length;
          if (cur) cursorDone = true;
          return `<div class="t-line" style="color:${l.c}">${esc(l.t.slice(0, take))}${cur ? '<span class="cursor"></span>' : ''}</div>`;
        }).join('') + (n >= total ? '<span class="cursor"></span>' : '');
      };
      timer = setInterval(() => { n += 2; draw(); if (n >= total) clearInterval(timer); }, 20);
    };
    type();
    el.querySelector('[data-replay]').addEventListener('click', type);

    // Cartes du jour
    // « Aujourd'hui » (déc. 2026) : toutes les actions du jour sur une seule liste, cochée au fur et à mesure
    // On t'a dépassé depuis hier : une ligne « Prends ta revanche »
    let rival = null;
    api.call('inbox_list').then((r) => { rival = (r?.items || []).find((x) => x.kind === 'depasse' && !x.read && Date.now() - Date.parse(x.at) < 36 * 36e5) || null; if (rival) drawToday(); }).catch(() => {});
    let earnSt = null, hist = [], lastN = notifs, lastB = bp, day = day0;
    const drawToday = (n = lastN, b = lastB) => {
      lastN = n; lastB = b;
      const box = el.querySelector('[data-today]'); if (!box) return;
      el.querySelector('.hero')?.classList.toggle('spun', !!store.me.spun_today);
      const { html, done, total, now } = todayList(store.me, n, b, conq, carr, earnSt, hist, day, rival);
      box.innerHTML = html;
      const nb = el.querySelector('[data-now]'); if (nb) nb.innerHTML = nowHtml(now);
      const c = el.querySelector('[data-today-count]'); if (c) c.innerHTML = `${done} / ${total} fait${done > 1 ? 's' : ''}`;
    };
    const loadToday = async () => {
      const n = await api.call('notifs').catch(() => notifs);
      const b = await api.call('bp_state').catch(() => bp);
      day = await api.call('day_state').catch(() => day);
      drawToday(n, b);
    };
    drawToday(notifs, bp);
    const offMeToday = bus.on('me', () => drawToday());
    let actT; const offActed = bus.on('acted', (n) => { if (['streak_claim', 'gift_send'].includes(n)) { clearTimeout(actT); actT = setTimeout(loadToday, 300); } });
    Promise.all([earnStatus(true).catch(() => null), api.call('history', { limit: 80 }).catch(() => [])]).then(([e, h]) => { earnSt = e; hist = h || []; perGame = avgGain(hist); drawArrivals(); drawToday(); });

    // Saison
    const drawSeason = () => {
      const box = el.querySelector('[data-season]');
      const nx = nextFeature();
      if (!box) return;
      box.innerHTML = nx ? `<div class="sh-grid">
          <div class="stack" style="--gap:12px"><span class="label">Prochaine ouverture</span>
            <h3 class="h2">${esc(shownName(nx))}</h3><p class="muted">Indice : <i>${esc(nx.hint)}</i></p>
            <div class="row"><span class="tag zest">${icon('clock')}${msUntil(nx) > 0 ? 'dans ' + countdown(msUntil(nx)) : 'imminent'}</span><span class="mono xsmall muted">OU ${nf(Math.max(0, nx.goal - (features.state?.collective || 0)))} POMELS DE PLUS À L’ÉTAGE</span></div>
            <a class="btn btn-ghost" href="#/saison" style="align-self:flex-start">Toute la saison</a></div>
          ${lockArt(nx, 'sm')}</div>${seasonTrack({ compact: true })}`
        : `<div class="stack" style="--gap:10px"><span class="label">Saison complète</span><h3 class="h2">Tout est <b>ouvert.</b></h3></div>${seasonTrack({ compact: true })}`;
    };
    drawSeason();
    const offFeat = bus.on('features', drawSeason);

    // Réseau
    if (!conq && el.querySelector('[data-net]')) el.querySelector('[data-net]').innerHTML = `<div class="net-locked">${netMapSvg({})}<div class="nl-over"><span class="tag zest">${icon('lock')}Bientôt</span><b>Quelque chose se prépare sur le réseau.</b><span class="muted small">Patience.</span></div></div>`;
    if (conq) {
      const mine = conq.my_team ? TEAMS[conq.my_team] : null;
      el.querySelector('[data-net]').innerHTML = `${netMapSvg(conq.stations, { incident: conq.incident })}
        <div class="row-between">${lineLegend()}<span class="mono xsmall muted">${mine ? `${esc(mine.name.toUpperCase())} : ${conq.held[conq.my_team]} GARES / 36` : ''}</span></div>`;
    }

    // Fil
    const feedEl = el.querySelector('[data-feed]');
    const drawFeed = (fresh) => { feedEl.innerHTML = feed.length ? groupFeed(feed).slice(0, 6).map((f) => feedItemHtml(f, { fresh: f.id === fresh })).join('') : '<li class="muted">Rien pour l’instant.</li>'; };
    drawFeed();
    const offFeed = bus.on('rt:feed', (f) => { if (feed.some((x) => x.id === f.id)) return; feed.unshift(f); drawFeed(f.id); });

    // Bocal
    let bal = me.balance;
    const offMe = bus.on('me', (m) => {
      if (!m || m.balance === bal) return;
      jarUpdate(el, bal, m.balance);
      el.querySelector('[data-bal]').textContent = `${nf(m.balance)} Pomels.`; el.querySelector('[data-balmini]').textContent = nf(m.balance);
      bal = m.balance; fruit.caption();
    });

    return () => { small.removeEventListener('change', folds); clearInterval(timer); clearInterval(mineTimer); fruit.dispose(); offFeed(); offQuote(); offMe(); offFeat(); offMeToday(); offActed(); noelOff(); alive = false; offArr.forEach((f) => f()); };
  },
};

function quoteHtml(p) {
  const who = esc(p.author?.pseudo || '');
  if (!p.text) {
    const last = p.past?.[0];
    return p.mine ? `<span class="qd-label">${icon('quote')}Proverbe du jour</span><p class="qd-text">C’est toi qui l’écris aujourd’hui.</p><div class="qd-foot"><span>Tout l’étage le verra ici. +500 Pomels.</span><a class="btn btn-primary" href="#/proverbe">Écrire le proverbe</a></div>`
      : `<span class="qd-label">${icon('quote')}Proverbe du jour</span><p class="qd-wait">${who} a été tiré·e au sort et n’a pas encore écrit.${last ? ` En attendant, le dernier : <b>« ${esc(last.text)} »</b> — ${esc(last.author?.pseudo || '')}` : ''}</p>`;
  }
  const n = p.text.length;
  return `<span class="qd-label">${icon('quote')}Proverbe du jour</span>
    <blockquote class="qd-text ${n > 130 ? 'long' : n > 60 ? 'mid' : ''}">« ${esc(p.text)} »</blockquote>
    <div class="qd-foot"><a class="qd-who" href="#/proverbe">${avatarHtml(p.author, 'sm')}<span>${who}</span></a>
      <div class="qd-reacts">${EMOJIS.map((e) => { const k = (p.reactions[e] || []).length; return `<button type="button" class="qd-react ${p.my_reaction === e ? 'mine' : ''}" data-qreact="${e}" aria-pressed="${p.my_reaction === e}" aria-label="Réagir ${e}">${e}${k ? `<b>${k}</b>` : ''}</button>`; }).join('')}</div></div>`;
}

function briefing(me, n, bp, conq, carr) {
  const C = { t: '#F4EFE6', m: '#A3B4A8', p: '#FF7C86', z: '#F5CF4A' };
  const h = new Date().getHours();
  const hello = h < 12 ? 'Bonjour' : h < 18 ? 'Bon après-midi' : 'Bonsoir';
  const L = [{ t: `${hello} ${me.pseudo}. Voilà ta journée :`, c: C.t }];
  L.push({ t: me.streak.claimed_today ? `› Série : ${me.streak.days} jour${me.streak.days > 1 ? 's' : ''} · validée` : `› Série : ${me.streak.days} jour${me.streak.days > 1 ? 's' : ''} · pense à la valider`, c: me.streak.claimed_today ? C.m : C.z });
  if (conq?.incident) {
    const i = conq.incident;
    L.push({ t: i.kind === 'calme' ? '› Réseau : trafic normal sur toutes les lignes' : `› ${i.label} sur la ${i.line === 'C' ? 'RER C' : 'ligne ' + i.line}`, c: i.kind === 'calme' ? C.m : C.p });
  }
  if (carr) L.push({ t: carr.played ? `› Carrière du jour : jouée (${carr.mine?.score ?? 0} pts)` : `› Carrière du jour : ${carr.count} collègue${carr.count > 1 ? 's l’ont' : ' l’a'} déjà jouée`, c: carr.played ? C.m : C.t });
  if (bp && bp.palier < 100) L.push({ t: bp.today.done ? `› Battle Pass : palier ${bp.palier} validé` : `› Battle Pass : ${bp.today.threshold} ${GAMES[bp.today.game].unit} au ${GAMES[bp.today.game].name}`, c: bp.today.done ? C.m : C.t });
  if (conq?.my_team) L.push({ t: `› Conquête : ${TEAMS[conq.my_team].name} tiennent ${conq.held[conq.my_team]} gares sur 36`, c: C.m });
  const todo = (n.quetes || 0) + (n.missions || 0) + (n.pfc || 0) + (n.marche || 0) + (n.proverbe || 0);
  if (todo) L.push({ t: `› ${todo} chose${todo > 1 ? 's' : ''} t’attend${todo > 1 ? 'ent' : ''} (missions, défis, ventes)`, c: C.p });
  const nx = null;
  if (nx) L.push({ t: `› Prochaine ouverture : ${shownName(nx).toLowerCase()} (${nx.hint})`, c: C.z });
  L.push({ t: 'Branché. Bonne journée.', c: C.p });
  return L;
}


// La première chose à faire, seule en haut de page. La roulette n'y passe pas : le pomelo est juste à côté.
function nowHtml(r) {
  if (r.chest) return `<div class="card now ready"><span class="now-ico">${icon('gift')}</span><span class="grow"><b>Journée complète !</b><span class="muted">Ton coffre du jour t’attend.</span></span><button class="btn btn-primary btn-lg" data-chest>Ouvrir le coffre</button></div>`;
  if (r.fruit) return `<div class="card now"><span class="now-ico">${icon('roulette')}</span><span class="grow"><b>Lance le pomelo</b><span class="muted">C’est la dernière chose à faire aujourd’hui.</span></span><button class="btn btn-ghost btn-lg" data-tofruit>Le voir</button></div>`;
  if (!r.row) return `<div class="card now"><span class="now-ico leaf">${icon('check')}</span><span class="grow"><b>Tout est fait pour aujourd’hui.</b><span class="muted">Reste à grimper dans les classements.</span></span><a class="btn btn-ghost btn-lg" href="#/jouer">Jouer</a></div>`;
  const x = r.row;
  return `<div class="card now ${x.urgent ? 'urgent' : ''}"><span class="now-ico">${icon(x.ic)}</span><span class="grow"><b>${x.t}</b><span class="muted">${x.d}</span></span>${x.action ? `<button class="btn btn-primary btn-lg" data-action="${x.action}">${x.btn}</button>` : `<a class="btn btn-primary btn-lg" href="${x.href}">${x.btn}</a>`}</div>`;
}

function todayList(me, n, bp, conq, carr, earn, hist, day, rival) {
  // day : l'avis du serveur (day_state). C'est lui qui ouvre le coffre, donc c'est lui qui coche.
  const srv = Object.fromEntries((day?.items || []).map((i) => [i.id, i.done]));
  const rows = [], row = (o) => { if (o.id && day) { if (o.id in srv) o.done = o.done || srv[o.id]; else o.opt = true; } rows.push(o); };
  // à traiter en premier : quelqu'un attend une réponse
  if (n.pfc) row({ ic: 'rock', t: 'Défi PFC reçu', d: 'Quelqu’un t’attend pour un duel.', href: '#/pfc', btn: 'Répondre', urgent: true });
  if (n.quetes) row({ ic: 'sword', t: `${n.quetes} mission${n.quetes > 1 ? 's' : ''} à traiter`, d: 'Quelqu’un compte sur toi.', href: '#/missions', btn: 'Voir', urgent: true });
  if (n.marche) row({ ic: 'shades', t: 'Demande d’achat au Marché Noir', d: 'Quelqu’un veut un de tes titres.', href: '#/marche-noir', btn: 'Répondre', urgent: true });
  if (n.proverbe) row({ ic: 'quote', t: 'Le proverbe du jour', d: 'Tu as été tiré au sort pour l’écrire.', href: '#/proverbe', btn: 'Écrire', urgent: true });
  if (rival) row({ ic: 'podium', t: 'Prends ta revanche', d: esc(rival.text.replace(' À toi de répondre.', '')), href: esc(rival.link || '#/classements'), btn: 'Rejouer', opt: true, hot: true });
  if (n.raid) row({ ic: 'pokepom', t: 'Raid PokePom de la semaine', d: n.raid === 9 ? 'Le boss est tombé : ta récompense t’attend.' : `Il te reste ${n.raid} attaque${n.raid > 1 ? 's' : ''} aujourd’hui contre le boss.`, href: '#/pokepom/raid', btn: n.raid === 9 ? 'Récupérer' : 'Attaquer', opt: true, hot: true });
  // la routine du jour
  row({ id: 'streak', ic: 'flame', t: 'Série quotidienne', d: me.streak?.claimed_today ? `${me.streak.days} jour${me.streak.days > 1 ? 's' : ''} d’affilée` : 'Valide ta série du jour.', done: !!me.streak?.claimed_today, action: 'streak', btn: 'Valider' });
  const nextSpin = (() => { const t = new Date(); if (t.getHours() > 9 || (t.getHours() === 9 && t.getMinutes() >= 15)) t.setDate(t.getDate() + 1); t.setHours(9, 15, 0, 0); return t - Date.now(); })();
  row({ id: 'roulette', ic: 'roulette', t: 'Roulette', d: me.spun_today ? 'Tirage fait.' : me.can_spin ? 'Ton tirage du jour t’attend.' : `Ouvre dans ${countdown(nextSpin)}.`, done: !!me.spun_today, href: '#/roulette', btn: 'Tourner', wait: !me.can_spin && !me.spun_today });
  if (bp && bp.palier < 100) { const g = GAMES[bp.today.game]; row({ id: 'bp', ic: 'star', t: `Battle Pass · palier ${bp.palier + (bp.today.done ? 0 : 1)}`, d: bp.today.done ? 'Défi validé.' : `${nf(bp.today.threshold)} ${g.unit} au ${g.name}`, done: !!bp.today.done, href: '#/battle-pass', btn: 'Relever' }); }
  // Facultatif : une mission ne se « fait » pas tous les jours, il faut qu'un collègue en lance une
  if (isOpen('quetes')) row({ ic: 'target', t: 'Missions', d: n.missions ? `${n.missions} en cours` : me.mission_today ? 'Tu as lancé la tienne aujourd’hui.' : 'En réaliser une, ou en lancer une.', href: '#/missions', btn: 'Voir', opt: true });
  if (carr) row({ id: 'carriere', ic: 'career', t: 'Carrière du jour', d: carr.played ? `${carr.mine.score} pts · ${esc(carr.mine.fin_label || '')}` : `Même dossier pour tout le monde · ${carr.count} l’ont joué`, done: !!carr.played, href: '#/carriere', btn: 'Jouer' });
  if (isOpen('drive') && earn?.games?.drivedefi) { const dd = earn.games.drivedefi.earned > 0; row({ id: 'defi', ic: 'car', t: 'Défi du jour Drive', d: dd ? 'Couru. Le top 3 gagne une prime à minuit.' : 'Même voiture pour tout le monde. Top 3 primé.', done: dd, href: '#/pomel-drive-defi', btn: 'Courir' }); }
  if (conq) row({ ic: 'train', t: 'Conquête', d: conq.actions_left ? `${conq.actions_left} action${conq.actions_left > 1 ? 's' : ''} à jouer` : 'Actions jouées.', done: !conq.actions_left, href: '#/conquete', btn: 'Jouer', opt: true });
  row({ id: 'cadeau', ic: 'gift', t: 'Cadeau surprise', d: me.gift_today ? 'Offert.' : '1 à 1 000 Pomels offerts à un·e collègue.', done: !!me.gift_today, href: '#/banque/cadeau', btn: 'Offrir' });
  // arcade : ce qu'il reste à gagner sur les jeux à score
  if (earn?.games) {
    const ar = Object.entries(earn.games).filter(([g]) => g !== 'drivedefi' && GAMES[g] && gameShown(g));
    const left = ar.reduce((a, [, v]) => a + Math.max(0, v.cap - v.earned), 0);
    row({ ic: 'joystick', t: 'Jeux d’arcade', d: left > 0 ? `Encore ${nf(left)} Pomels à gagner aujourd’hui` : 'Tous les plafonds du jour atteints.', done: left <= 0, href: '#/jouer', btn: 'Jouer', opt: true });
  }
  // primes reçues ces derniers jours (classements de la semaine, défi du jour)
  const since = Date.now() - 3 * 864e5, primes = (hist || []).filter((h) => ['weekly', 'defi_jour'].includes(h.type) && Date.parse(h.at) >= since);
  const tot = primes.reduce((a, h) => a + h.amount, 0);
  const banner = tot > 0 ? `<a class="today-prime" href="#/banque">${icon('coin')}<span><b>+${nf(tot)} Pomels de primes</b> ces derniers jours (${primes.length} classement${primes.length > 1 ? 's' : ''}). Le détail est dans ta banque.</span>${icon('arrow')}</a>` : '';
  const counted = rows.filter((r) => !r.opt && !r.urgent), done = counted.filter((r) => r.done).length;
  const order = [...rows.filter((r) => r.urgent), ...rows.filter((r) => !r.urgent && !r.done && (!r.opt || r.hot)), ...rows.filter((r) => !r.urgent && !r.done && r.opt && !r.hot), ...rows.filter((r) => r.done)];
  const full = done === counted.length, chest = day && !day.claimed && full;
  const left = counted.length - done;
  const chestRow = day ? `<div class="chest ${day.claimed ? 'got' : chest ? 'ready' : ''}">${icon('gift')}<span class="grow"><b>Coffre du jour · ${nf(day.reward)} Pomels</b><span class="muted xsmall">${day.claimed ? 'Ouvert. Le prochain est pour demain.' : chest ? 'Tout est coché, il est à toi.' : `Encore ${left} ligne${left > 1 ? 's' : ''} à cocher. Les lignes « bonus » ne comptent pas.`}</span></span>${chest ? '<button class="btn btn-primary btn-sm" data-chest>Ouvrir</button>' : day.claimed ? '<span class="tr-done mono xsmall leaf">FAIT</span>' : ''}</div>` : '';
  const todo = order.filter((r) => !r.done && !r.wait && !r.opt), first = todo.find((r) => r.id !== 'roulette');
  // Tout est fait : on propose la revanche ou le raid plutôt que « rien à faire »
  const now = { chest, row: first || (todo.length ? null : rows.find((r) => r.hot)), fruit: !first && todo.length > 0 };
  const html = banner + `<div class="today-bar" role="progressbar" aria-label="Actions du jour" aria-valuenow="${done}" aria-valuemin="0" aria-valuemax="${counted.length}"><i style="width:${counted.length ? (done / counted.length) * 100 : 0}%"></i></div>
    <ul class="today-rows">${order.map((r, i) => `<li class="today-row ${r.done ? 'done' : ''} ${r.urgent ? 'urgent' : ''} ${i >= 5 ? 'extra' : ''}">
      <span class="tr-check" aria-hidden="true">${r.done ? icon('check') : ''}</span>
      <span class="tr-ico">${icon(r.ic)}</span>
      <span class="tr-main"><b>${r.t}${r.opt ? ' <em class="tr-opt">bonus</em>' : ''}</b><span class="muted xsmall">${r.d}</span></span>
      ${r.done ? '<span class="tr-done mono xsmall">FAIT</span>' : r.wait ? '<span class="tr-done mono xsmall">PLUS TARD</span>' : r.action ? `<button class="btn btn-sm ${r.urgent ? 'btn-pink' : 'btn-primary'}" data-action="${r.action}">${r.btn}</button>` : `<a class="btn btn-sm ${r.urgent ? 'btn-pink' : 'btn-ghost'}" href="${r.href}">${r.btn}</a>`}
    </li>`).join('')}</ul>${order.length > 5 ? `<button type="button" class="btn btn-quiet btn-sm today-more" data-todaymore>Voir les ${order.length - 5} autres</button>` : ''}` + chestRow;
  return { html, done, total: counted.length, now };
}

// ── Pour toi ────────────────────────────────────────────────────
const ROUTE = GAME_ROUTE;
const EV_ICO = { tournoi: 'trophy', double: 'coin', objectif: 'target' };
function nextGoal(me, bp) {
  const goals = [];
  // La série dure 5 jours (streak_claim), le cinquième paie 2 500 Pomels, puis elle repart à 1
  const st = (me.streak?.days || 0) % 5, rest = 5 - st;
  goals.push({ ico: 'flame', t: `Série de 5 jours : ${nf(STREAK_REWARDS[4])} Pomels`, s: `Encore ${rest} jour${rest > 1 ? 's' : ''} d’affilée à valider.`, p: st / 5 });
  if (isOpen('battlepass') && bp) {
    const th = bpThemeFor(), mk = new Date().toISOString().slice(0, 7), n = me.bp?.month?.key === mk ? me.bp.month.n : 0, step = [5, 10, 20].find((x) => x > n);
    if (step) goals.push({ ico: 'star', t: `${th.name} : ${step} paliers ce mois`, s: `${n} validé${n > 1 ? 's' : ''}. Débloque ${step === 5 ? 'le titre du mois' : step === 10 ? 'la bannière de saison' : 'le cadre de saison'}.`, p: n / step, href: '#/battle-pass' });
    const nr = SHOP.filter((i) => i.bp && i.bp > bp.palier).sort((a, b) => a.bp - b.bp)[0];
    if (nr) goals.push({ ico: 'star', t: `Palier ${nr.bp} : ${nr.name}`, s: `Encore ${nr.bp - bp.palier} palier${nr.bp - bp.palier > 1 ? 's' : ''} de Battle Pass.`, p: bp.palier / nr.bp, href: '#/battle-pass' });
  }
  const nf2 = null;
  if (nf2) goals.push({ ico: 'lock', t: shownName(nf2), s: 'Prochaine ouverture de la saison.', p: Math.min(1, (features.state?.collective || 0) / (nf2.goal || 1)), href: '#/saison' });
  return goals.slice(0, 2);
}
function mineHtml(me, evs, duels, people, bp) {
  const live = evs.filter((e) => e.live || (!e.ended && Date.parse(e.starts_at) - Date.now() < 864e5));
  const online = people.filter((p) => p.online && p.id !== me.id).slice(0, 14);
  const goals = nextGoal(me, bp);
  const evCard = live.length ? `<div class="card pad-lg mine-card mine-ev"><span class="label">${icon('sparkle')}Événements</span>${live.map((e) => `<div class="mine-ev-row">
      <span class="gt-ico">${icon(EV_ICO[e.kind] || 'sparkle')}</span>
      <div class="stack grow" style="--gap:4px"><b>${esc(e.title)}</b><span class="muted small">${e.kind === 'double' ? `Gains doublés${e.game ? ' au ' + esc(GAMES[e.game]?.name || '') : ' sur tous les jeux'}` : e.kind === 'tournoi' ? `Meilleur score au ${esc(GAMES[e.game]?.name || '')}${e.mine ? ` · toi : ${scoreText(e.game, e.mine)}` : ''}${e.top?.[0] ? ` · en tête : ${esc(e.top[0].player?.pseudo || '')} (${scoreText(e.game, e.top[0].best)})` : ''}` : `${nf(e.progress || 0)} / ${nf(e.goal)} Pomels gagnés ensemble`}</span>
        ${e.kind === 'objectif' ? `<div class="progress"><i style="width:${Math.min(100, ((e.progress || 0) / e.goal) * 100)}%"></i></div>` : ''}</div>
      <span class="tag ${e.live ? 'leaf' : ''}">${e.live ? 'Fin ' + countdown(Date.parse(e.ends_at) - Date.now()) : 'Dans ' + countdown(Date.parse(e.starts_at) - Date.now())}</span>
      ${e.live && e.game ? `<a class="btn btn-ghost btn-sm" href="#/${ROUTE[e.game]}">Jouer</a>` : ''}</div>`).join('')}</div>` : '';
  const duelCard = duels.incoming.length || duels.outgoing.some((d) => d.status === 'open') ? `<div class="card pad-lg mine-card"><span class="label">${icon('trophy')}Défis</span>
      ${duels.incoming.map((d) => `<div class="mine-ev-row"><span class="gt-ico">${icon(GAMES[d.game]?.icon || 'trophy')}</span><div class="stack grow" style="--gap:2px"><b>${esc(d.from?.pseudo || '?')} te défie</b><span class="muted small">Bats ${esc(scoreLabel(d.game, d.target))} au ${esc(GAMES[d.game]?.name || '')}${d.stake ? ` · mise ${nf(d.stake)}` : ''}</span></div><span class="tag zest">${countdown(Date.parse(d.ends_at) - Date.now())}</span><a class="btn btn-primary btn-sm" href="#/${ROUTE[d.game]}">Relever</a></div>`).join('')}
      ${duels.outgoing.filter((d) => d.status === 'open').map((d) => `<div class="mine-ev-row"><span class="gt-ico">${icon('clock')}</span><div class="stack grow" style="--gap:2px"><b>En attente de ${esc(d.to?.pseudo || '?')}</b><span class="muted small">${esc(scoreLabel(d.game, d.target))} au ${esc(GAMES[d.game]?.name || '')}</span></div></div>`).join('')}
    </div>` : '';
  const goalCard = goals.length ? `<div class="card pad-lg mine-card"><span class="label">${icon('target')}Ton prochain objectif</span>${goals.map((g) => `<a class="mine-goal" href="${g.href || '#/banque'}"><span class="gt-ico">${icon(g.ico)}</span><div class="stack grow" style="--gap:6px"><b>${esc(g.t)}</b><span class="muted small">${esc(g.s)}</span><div class="progress"><i style="width:${Math.round(Math.min(1, g.p) * 100)}%"></i></div></div></a>`).join('')}</div>` : '';
  const onlineCard = `<div class="card pad-lg mine-card"><span class="label"><span class="dot leaf pulse" style="margin-right:6px"></span>En ligne maintenant</span>${online.length ? `<div class="mine-online">${online.map((p) => `<a href="#/joueur/${esc(p.id)}" class="mine-person" title="${esc(p.pseudo)}">${avatarHtml(p, 'sm')}<span>${esc(p.pseudo)}${p.status?.emoji ? ' ' + esc(p.status.emoji) : ''}</span></a>`).join('')}</div>` : '<p class="muted small">Personne d’autre pour l’instant. Lance une partie, ils arrivent.</p>'}</div>`;
  return evCard + duelCard + goalCard + onlineCard;
}
