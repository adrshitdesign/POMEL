import { icon } from '../lib/icons.js';
import { isOpen, releasedGames } from '../lib/features.js';
import { esc } from '../lib/dom.js';
import { nf, dateShort } from '../lib/fmt.js';
import { act, store } from '../lib/store.js';
import { api } from '../api/index.js';
import { toast, zestBurst } from '../lib/ui.js';
import { avatarHtml, nameHtml, titleHtml, titlesHtml, bannerClass, showcaseHtml } from '../lib/people.js';
import { SHOP_BY_ID } from '../data/catalog.js';
import { timeAgo } from '../lib/fmt.js';
import { feedItemHtml } from '../lib/feed.js';
import { GAMES, scoreText, scoreLabel } from '../data/catalog.js';
import { openDuel } from '../lib/duel.js';
import { TEAMS } from '../data/network.js';

export default {
  async mount(el, { arg }) {
    if (arg === store.me.id) { location.hash = '#/profil'; return; }
    const p = await api.call('profile_get', { id: arg }).catch(() => null);
    if (!p) { el.innerHTML = `<div class="page"><div class="empty">${icon('user')}<span>Joueur introuvable.</span></div></div>`; return; }
    // Toi contre lui : les deux records côte à côte, et qui mène
    const my = (await api.call('profile_get', { id: store.me.id }).catch(() => null))?.best || {};
    const vs = releasedGames().map(([g, d]) => ({ g, d, a: my[g] || 0, b: p.best[g] || 0 }));
    const lead = [vs.filter((v) => v.a > v.b).length, vs.filter((v) => v.b > v.a).length];
    const val = (g, n) => (n ? scoreText(g, n) : '—');
    const vsRow = ({ g, d, a, b }) => `<li><b class="tnum vs-a ${a > b ? 'win' : ''}">${val(g, a)}</b><span class="vs-g">${icon(d.icon)}<span>${esc(d.name)}</span>${a ? `<button class="btn btn-quiet btn-sm" data-dg="${g}" aria-label="Défier au ${esc(d.name)}">Défier</button>` : ''}</span><b class="tnum vs-b ${b > a ? 'win' : ''}">${val(g, b)}</b></li>`;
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
        <div class="kpi"><span class="label">Gagné en S4</span><span class="v">${nf(p.won ?? p.total_earned)}</span></div>
        ${isOpen('battlepass') ? `<div class="kpi"><span class="label">Battle Pass</span><span class="v">${p.bp_palier}</span></div>` : ''}
        <div class="kpi"><span class="label">Série</span><span class="v">${p.streak_days} j</span></div>
        <div class="kpi"><span class="label">Objets</span><span class="v">${p.owned_count}</span></div>
      </section>
      <section class="split">
        <div class="main section"><div class="row-between"><span class="eyebrow">Toi contre ${esc(p.pseudo)}</span><span class="tag ${lead[0] > lead[1] ? 'leaf' : lead[0] < lead[1] ? 'flesh' : ''}">${lead[0]} à ${lead[1]}</span></div>
          <ul class="list vs"><li class="vs-head"><span class="label">Toi</span><span class="label">Record</span><span class="label">${esc(p.pseudo)}</span></li>${vs.map(vsRow).join('')}</ul></div>
        <div class="side section"><span class="eyebrow">Activité récente</span>
          <ul class="list feed">${p.feed.length ? p.feed.map((f) => feedItemHtml(f, { relative: true })).join('') : '<li class="muted">Rien de récent.</li>'}</ul></div>
      </section>
    </div>`;
    el.querySelector('[data-duel]')?.addEventListener('click', () => openDuel(p));
    el.querySelectorAll('[data-dg]').forEach((b) => b.addEventListener('click', () => openDuel(p, b.dataset.dg)));
    el.querySelector('[data-gift]')?.addEventListener('click', async (e) => {
      const r = await act('gift_send', { to: p.id }).catch(() => null);
      if (r) { toast(`<b>${nf(r.amount)} Pomels</b> offerts à ${esc(r.to)}.`, { ico: 'gift' }); zestBurst(); e.target.disabled = true; }
    });
  },
};
