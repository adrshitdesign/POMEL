import { icon } from '../lib/icons.js';
import { esc } from '../lib/dom.js';
import { nf, countdown } from '../lib/fmt.js';
import { bus } from '../lib/ui.js';
import { store } from '../lib/store.js';
import { api } from '../api/index.js';
import { mountFruit, jarHtml, jarUpdate } from '../lib/fruit.js';
import { netMapSvg, lineLegend } from '../lib/netmap.js';
import { feedItemHtml } from '../lib/feed.js';
import { TEAMS } from '../data/network.js';
import { GAMES, bpThemeFor, SHOP, GAME_ROUTE, scoreText, scoreLabel } from '../data/catalog.js';
import { avatarHtml, nameHtml } from '../lib/people.js';
import { act } from '../lib/store.js';
import { isOpen, nextFeature, msUntil, features, shownName, isPrelaunch, seesAll } from '../lib/features.js';
import { seasonTrack } from './saison.js';
import { lockArt } from './bientot.js';

export default {
  async mount(el) {
    // Avant l'ouverture officielle : page d'attente
    if (isPrelaunch()) return (await import('./avant.js')).default.mount(el);
    const me = store.me;
    const all = seesAll();
    el.innerHTML = `
    <div class="page">
      <section class="hero">
        <div class="hero-text">
          <span class="eyebrow">Briefing du jour</span>
          <h1 class="display">Nouvelle saison.<br><b>Même RER.</b></h1>
          <div class="terminal" aria-live="polite">
            <div class="row-between label" style="margin-bottom:10px"><span>POMEL://BRIEFING</span><button class="btn btn-quiet btn-sm mono" data-replay style="height:28px;font-size:11px;letter-spacing:.14em">↻ REJOUER</button></div>
            <div data-term></div>
          </div>
        </div>
        <div class="hero-fruit" data-fruit></div>
      </section>

      <section class="section">
        <span class="eyebrow">À faire aujourd’hui</span>
        <div class="today-grid" data-today>${'<div class="card skeleton" style="height:230px"></div>'.repeat(4)}</div>
      </section>

      <section class="section" data-mine-wrap>
        <span class="eyebrow">Pour toi</span>
        <div class="mine-grid" data-mine><div class="card skeleton" style="height:180px"></div><div class="card skeleton" style="height:180px"></div></div>
      </section>

      <section class="split">
        ${isOpen('conquete') || all ? `<div class="main section">
          <div class="row-between"><span class="eyebrow">Le réseau</span><a class="btn btn-quiet btn-sm" href="#/conquete">Ouvrir la Conquête ${icon('arrow')}</a></div>
          <a class="card netmini" href="#/conquete" style="color:inherit" data-net><div class="skeleton" style="aspect-ratio:1000/640"></div></a>
        </div>` : ''}
        <div class="side section">
          <div class="row-between"><span class="eyebrow">En direct <span class="dot pulse" style="margin-left:4px"></span></span><a class="btn btn-quiet btn-sm" href="#/fil">Tout voir</a></div>
          <ul class="list feed" data-feed></ul>
        </div>
      </section>

      ${all ? `<section class="section" data-season-wrap>
        <div class="row-between"><span class="eyebrow">La saison <span class="tag">admin</span></span><a class="btn btn-quiet btn-sm" href="#/saison">Toute la saison ${icon('arrow')}</a></div>
        <div class="card pad-lg season-home" data-season></div>
      </section>` : ''}

      <section class="bank-hero">
        <div class="txt">
          <span class="eyebrow">Banque</span>
          <h2 class="h1">Ton bocal,<br><b data-bal>${nf(me.balance)} Pomels.</b></h2>
          <p class="lead">Chaque gain tombe dans le bocal. Roulette, jeux, missions, paris : tout finit ici.</p>
          <div class="row"><a class="btn btn-primary" href="#/banque">${icon('jar')}Voir la banque</a><a class="btn btn-ghost" href="#/boutique">${icon('bag')}Dépenser</a></div>
        </div>
        <div class="jar-wrap">${jarHtml(me.balance)}</div>
      </section>
    </div>`;

    // Pomelo roulette
    const fruit = mountFruit(el.querySelector('[data-fruit]'), { onSpun: () => loadToday() });

    // Données
    const [notifs, bp, conq, carr, feed] = await Promise.all([
      api.call('notifs').catch(() => ({})), isOpen('battlepass') ? api.call('bp_state').catch(() => null) : null, isOpen('conquete') ? api.call('conquete_state').catch(() => null) : null,
      isOpen('carriere') ? api.call('carriere_today').catch(() => null) : null, api.call('feed_list', { limit: 7 }).catch(() => []),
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
    const loadToday = async () => {
      const n = await api.call('notifs').catch(() => notifs);
      const b = await api.call('bp_state').catch(() => bp);
      el.querySelector('[data-today]').innerHTML = todayCards(store.me, n, b, conq, carr);
    };
    el.querySelector('[data-today]').innerHTML = todayCards(me, notifs, bp, conq, carr);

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
    feedEl.innerHTML = feed.length ? feed.map((f) => feedItemHtml(f)).join('') : '<li class="muted">Rien pour l’instant.</li>';
    const offFeed = bus.on('rt:feed', (f) => { if (feed.some((x) => x.id === f.id)) return; feed.push(f); feedEl.insertAdjacentHTML('afterbegin', feedItemHtml(f, { fresh: true })); while (feedEl.children.length > 7) feedEl.lastElementChild.remove(); });

    // Bocal
    let bal = me.balance;
    const offMe = bus.on('me', (m) => {
      if (!m || m.balance === bal) return;
      jarUpdate(el, bal, m.balance);
      el.querySelector('[data-bal]').textContent = `${nf(m.balance)} Pomels.`;
      bal = m.balance; fruit.caption();
    });

    return () => { clearInterval(timer); clearInterval(mineTimer); fruit.dispose(); offFeed(); offMe(); offFeat(); };
  },
};

function briefing(me, n, bp, conq, carr) {
  const C = { t: '#F4EFE6', m: '#A3B4A8', p: '#FF7C86', z: '#F5CF4A' };
  const h = new Date().getHours();
  const hello = h < 12 ? 'Bonjour' : h < 18 ? 'Bon après-midi' : 'Bonsoir';
  const L = [{ t: `${hello} ${me.pseudo}. Voilà ta journée :`, c: C.t }];
  if (me.can_spin) L.push({ t: '› Roulette disponible : lance le pomelo', c: C.z });
  else if (me.spun_today) L.push({ t: '› Roulette déjà tournée aujourd’hui', c: C.m });
  else L.push({ t: '› Roulette : ouverture à 9h15', c: C.m });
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

function card({ icon: ic, color = 'var(--zest)', label, title, text = '', action = '', urgent = false }) {
  return `<article class="card today-card ${urgent ? 'urgent' : ''} rise">
    <span style="color:${color}">${icon(ic, '').replace('class="ico ', 'style="width:30px;height:30px" class="ico ')}</span>
    <span class="label">${label}</span>
    <h3 class="card-title">${title}</h3>
    ${text ? `<p class="muted small">${text}</p>` : ''}
    <div class="spacer"></div>${action}</article>`;
}

function todayCards(me, n, bp, conq, carr) {
  const out = [];
  if (n.pfc) out.push(card({ icon: 'rock', color: 'var(--flesh)', label: 'PIERRE-FEUILLE-CISEAUX', title: 'Défi <b>reçu</b>', text: 'Quelqu’un t’attend pour un duel.', action: '<a class="btn btn-pink" href="#/pfc">Répondre</a>', urgent: true }));
  if (n.quetes) out.push(card({ icon: 'sword', color: 'var(--flesh)', label: 'MISSIONS', title: `${n.quetes} mission${n.quetes > 1 ? 's' : ''} <b>à traiter</b>`, action: '<a class="btn btn-pink" href="#/missions">Voir</a>', urgent: true }));
  if (n.missions) out.push(card({ icon: 'target', color: 'var(--flesh)', label: 'MISSIONS', title: `${n.missions} mission${n.missions > 1 ? 's' : ''} <b>en cours</b>`, action: '<a class="btn btn-pink" href="#/missions">Voir</a>', urgent: true }));
  if (n.marche) out.push(card({ icon: 'shades', color: 'var(--flesh)', label: 'MARCHÉ NOIR', title: 'Demande <b>d’achat</b>', text: 'Quelqu’un veut un de tes titres.', action: '<a class="btn btn-pink" href="#/marche-noir">Répondre</a>', urgent: true }));
  if (n.proverbe) out.push(card({ icon: 'quote', color: 'var(--flesh)', label: 'PROVERBE DU JOUR', title: 'C’est <b>ton tour</b>', text: 'Tu as été tiré au sort pour écrire le proverbe.', action: '<a class="btn btn-pink" href="#/proverbe">Écrire</a>', urgent: true }));

  const nextSpin = (() => { const t = new Date(); if (t.getHours() > 9 || (t.getHours() === 9 && t.getMinutes() >= 15)) t.setDate(t.getDate() + 1); t.setHours(9, 15, 0, 0); return t - Date.now(); })();
  out.push(card({ icon: 'roulette', label: 'ROULETTE · 1 TIRAGE', title: 'Tirage <b>du jour</b>', text: me.can_spin ? 'Lance le pomelo en haut de page, ou va sur la roulette.' : `Prochain tirage dans ${countdown(nextSpin)}.`,
    action: me.can_spin ? '<a class="btn btn-primary" href="#/roulette">Tourner</a>' : '<div class="tag leaf" style="height:40px;justify-content:center;font-size:12px">Fait pour aujourd’hui</div>' }));
  if (carr) out.push(card({ icon: 'career', color: 'var(--flesh)', label: `CARRIÈRE · GRAINE ${carr.day.slice(5).replace('-', '')}`, title: carr.played ? `<b>${carr.mine.score}</b> pts aujourd’hui` : 'Ton évaluation <b>t’attend</b>',
    text: carr.played ? esc(carr.mine.fin_label || '') : `Même partie pour tout le monde. ${carr.count} collègue${carr.count > 1 ? 's l’ont' : ' l’a'} déjà jouée.`,
    action: `<a class="btn ${carr.played ? 'btn-ghost' : 'btn-primary'}" href="#/carriere">${carr.played ? 'Voir le classement' : 'Jouer la carrière du jour'}</a>` }));
  if (conq) out.push(card({ icon: 'train', color: 'var(--leaf)', label: `CONQUÊTE · ${conq.actions_left} ACTION${conq.actions_left > 1 ? 'S' : ''}`, title: conq.incident?.kind === 'calme' ? 'Trafic <b>normal</b>' : `${esc(conq.incident?.label || '')} <b>ligne ${conq.incident?.line || ''}</b>`,
    text: conq.my_team ? `Tu roules pour ${esc(TEAMS[conq.my_team].name)}.` : '', action: '<a class="btn btn-ghost" href="#/conquete">Ouvrir la carte</a>' }));
  if (bp) {
    const g = GAMES[bp.today.game];
    out.push(`<article class="card today-card rise"><span style="color:var(--zest)">${icon('star').replace('class="ico ', 'style="width:30px;height:30px" class="ico ')}</span>
      <span class="label">BATTLE PASS · PALIER ${bp.palier}/100</span>
      <h3 class="card-title">${bp.today.done ? 'Défi <b>validé</b>' : `${nf(bp.today.threshold)} ${g.unit} <b>au ${g.name}</b>`}</h3>
      <div class="spacer"></div>
      <div class="progress" role="progressbar" aria-label="Battle Pass" aria-valuenow="${bp.palier}" aria-valuemin="0" aria-valuemax="100"><i style="width:${bp.palier}%"></i></div>
      <a class="btn ${bp.today.done ? 'btn-ghost' : 'btn-primary'}" href="#/battle-pass">${bp.today.done ? 'Voir le Battle Pass' : 'Relever le défi'}</a></article>`);
  }
  if (!me.gift_today) out.push(card({ icon: 'gift', label: 'CADEAU SURPRISE', title: 'Offre un <b>cadeau</b>', text: '1 à 1 000 Pomels offerts par le système à un·e collègue, une fois par jour.', action: '<a class="btn btn-ghost" href="#/banque/cadeau">Offrir</a>' }));
  return out.join('');
}

// ── Pour toi ────────────────────────────────────────────────────
const ROUTE = GAME_ROUTE;
const EV_ICO = { tournoi: 'trophy', double: 'coin', objectif: 'target' };
function nextGoal(me, bp) {
  const goals = [];
  const st = me.streak?.days || 0, mile = [3, 7, 14, 30, 60, 100].find((m) => m > st);
  if (mile) goals.push({ ico: 'flame', t: `Série de ${mile} jours`, s: `Encore ${mile - st} jour${mile - st > 1 ? 's' : ''} de connexion d’affilée.`, p: st / mile });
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
