import { icon } from '../lib/icons.js';
import { isOpen, releasedGames } from '../lib/features.js';
import { esc } from '../lib/dom.js';
import { nf, dateShort } from '../lib/fmt.js';
import { act, store } from '../lib/store.js';
import { api } from '../api/index.js';
import { toast, zestBurst, modal } from '../lib/ui.js';
import { avatarHtml, nameHtml, titleHtml, titlesHtml, bannerClass, showcaseHtml } from '../lib/people.js';
import { SHOP_BY_ID } from '../data/catalog.js';
import { timeAgo } from '../lib/fmt.js';
import { feedItemHtml } from '../lib/feed.js';
import { GAMES, scoreText, scoreLabel } from '../data/catalog.js';
import { TEAMS } from '../data/network.js';

export default {
  async mount(el, { arg }) {
    if (arg === store.me.id) { location.hash = '#/profil'; return; }
    const p = await api.call('profile_get', { id: arg }).catch(() => null);
    if (!p) { el.innerHTML = `<div class="page"><div class="empty">${icon('user')}<span>Joueur introuvable.</span></div></div>`; return; }
    el.innerHTML = `<div class="page">
      <section class="profile-card pcard ${bannerClass(p)}">
        ${avatarHtml(p, 'xl')}
        <div class="stack grow" style="--gap:10px">
          <span class="eyebrow">Profil</span>
          <h1 class="h1" style="font-weight:800">${nameHtml(p, { link: false })}</h1>
          <div class="row">${titlesHtml(p)}${p.group ? `<span class="tag">${icon('group')}${esc(p.group.name)}</span>` : ''}${p.team ? `<span class="tag"><span class="dot" style="background:${TEAMS[p.team].color}"></span>${esc(TEAMS[p.team].name)}</span>` : ''}${p.veteran ? `<span class="tag zest">${icon('star')}Vétéran S3</span>` : ''}</div>
          ${p.status ? `<p class="mood-line"><span>${esc(p.status.emoji)}</span>${esc(p.status.text || 'Humeur du jour')}</p>` : ''}
          ${p.bio ? `<p class="muted">${esc(p.bio)}</p>` : ''}
          ${p.last_game ? `<span class="mono xsmall muted">DERNIÈRE PARTIE : ${esc(GAMES[p.last_game.game]?.name || '').toUpperCase()} · ${esc(scoreLabel(p.last_game.game, p.last_game.score)).toUpperCase()} · ${timeAgo(p.last_game.at).toUpperCase()}</span>` : ''}
          <span class="mono xsmall faint">ARRIVÉ·E LE ${dateShort(p.created_at).toUpperCase()}</span>
        </div>
        <div class="stack" style="--gap:8px">
          <button class="btn btn-primary" data-gift ${store.me.gift_today ? 'disabled' : ''}>${icon('gift')}Cadeau surprise</button>
          <button class="btn btn-ghost" data-duel>${icon('trophy')}Défier sur un jeu</button>
          ${isOpen('pfc') ? `<a class="btn btn-ghost" href="#/pfc/${esc(p.id)}">${icon('rock')}Défier au PFC</a>` : ''}
          ${isOpen('quetes') ? `<a class="btn btn-ghost" href="#/missions/${esc(p.id)}">${icon('target')}Lui confier une mission</a>` : ''}
        </div>
      </section>
      ${showcaseHtml(p, SHOP_BY_ID) ? `<section class="section"><span class="eyebrow">Sa vitrine</span>${showcaseHtml(p, SHOP_BY_ID)}</section>` : ''}
      <section class="kpis">
        <div class="kpi"><span class="label">Solde</span><span class="v">${nf(p.balance)}</span></div>
        <div class="kpi"><span class="label">Gagné en S4</span><span class="v">${nf(p.total_earned)}</span></div>
        ${isOpen('battlepass') ? `<div class="kpi"><span class="label">Battle Pass</span><span class="v">${p.bp_palier}</span></div>` : ''}
        <div class="kpi"><span class="label">Série</span><span class="v">${p.streak_days} j</span></div>
        <div class="kpi"><span class="label">Objets</span><span class="v">${p.owned_count}</span></div>
      </section>
      <section class="split">
        <div class="main section"><span class="eyebrow">Records</span>
          <ul class="list">${releasedGames().map(([g, d]) => `<li>${icon(d.icon)}<span class="li-main">${d.name}</span><b class="tnum">${p.best[g] ? (d.timeBase ? scoreText(g, p.best[g]) : nf(p.best[g]) + ' <span class="muted small" style="font-weight:400">' + d.unit + '</span>') : '<span class="faint">—</span>'}</b></li>`).join('')}</ul></div>
        <div class="side section"><span class="eyebrow">Activité récente</span>
          <ul class="list feed">${p.feed.length ? p.feed.map((f) => feedItemHtml(f, { relative: true })).join('') : '<li class="muted">Rien de récent.</li>'}</ul></div>
      </section>
    </div>`;
    el.querySelector('[data-duel]')?.addEventListener('click', () => {
      const mine = store.me.best || {};
      const playable = releasedGames().filter(([g]) => (store.me.scores?.[g]?.best || mine[g] || 0) > 0);
      modal({
        title: `Défier <b>${esc(p.pseudo)}</b>`,
        body: `<form class="stack" data-action="submit:send"><p class="muted small">Ton meilleur score devient la cible. ${esc(p.pseudo)} a 24 h pour le battre : s’il y arrive, il empoche 150 Pomels et le double de ta mise. Sinon, ta mise te revient.</p>
          <label class="field"><span>Jeu</span><select class="input" name="game">${releasedGames().map(([g, d]) => `<option value="${g}">${d.name}</option>`).join('')}</select></label>
          <label class="field"><span>Mise (facultatif, 2 000 max)</span><input class="input" type="number" name="stake" min="0" max="2000" step="50" value="0"></label>
          <div class="row" style="justify-content:flex-end"><button class="btn btn-primary">${icon('trophy')}Lancer le défi</button></div></form>`,
        actions: { send: async (f, e, close) => { const r = await act('duel_create', { to: p.id, game: f.game.value, stake: +f.stake.value || 0 }).catch(() => null); if (r) { toast(`Défi lancé : ${scoreLabel(f.game.value, r.target)} à battre.`, { ico: 'trophy' }); close(); } } },
      });
      void playable;
    });
    el.querySelector('[data-gift]')?.addEventListener('click', async (e) => {
      const r = await act('gift_send', { to: p.id }).catch(() => null);
      if (r) { toast(`<b>${nf(r.amount)} Pomels</b> offerts à ${esc(r.to)}.`, { ico: 'gift' }); zestBurst(); e.target.disabled = true; }
    });
  },
};
