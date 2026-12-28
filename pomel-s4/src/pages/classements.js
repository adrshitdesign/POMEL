import { icon } from '../lib/icons.js';
import { esc } from '../lib/dom.js';
import { nf } from '../lib/fmt.js';
import { store } from '../lib/store.js';
import { api } from '../api/index.js';
import { avatarHtml, nameHtml, titleHtml } from '../lib/people.js';
import { GAMES, WEEKLY_PRIZES, WEEKLY_CONSOLATION, scoreText } from '../data/catalog.js';

import { openDuel } from '../lib/duel.js';
import { isOpen, releasedGames } from '../lib/features.js';
const ALL_TABS = [['general', 'Général'], ['groupes', 'Groupes'], ['jeux', 'Jeux'], ['carriere', 'Carrière']];
const TAB_FEATURE = { groupes: 'groupes', carriere: 'carriere' };

export default {
  mount(el, { arg }) {
    const TABS = ALL_TABS.filter(([k]) => !TAB_FEATURE[k] || isOpen(TAB_FEATURE[k]));
    let tab = TABS.some(([k]) => k === arg) ? arg : 'general';
    let game = 'snake', period = 'week', by = 'won';
    el.innerHTML = `<div class="page">
      <div class="page-head"><span class="eyebrow">Classement</span><h1 class="h1">Qui remplit<br><b>le plus son bocal ?</b></h1></div>
      <div class="row-between"><div class="pills" role="tablist">${TABS.map(([k, l]) => `<button class="pill ${k === tab ? 'on' : ''}" data-tab="${k}" role="tab">${l}</button>`).join('')}</div>
        <a class="btn btn-ghost btn-sm" href="#/joueurs">${icon('search')}Chercher un joueur</a></div>
      <div data-sub></div>
      <ol class="list" data-list></ol>
    </div>`;
    const row = (p, i, value, extra = '', duel = null) => `<li class="${p.id === store.me.id ? 'me' : ''}"><span class="rank r${i + 1}">${i + 1}</span>${avatarHtml(p, 'sm')}<span class="li-main">${nameHtml(p)}${extra}</span><b class="tnum">${value}</b>${duel && p.id !== store.me.id ? `<button class="btn btn-ghost btn-sm duel-btn" data-duel="${esc(p.id)}" aria-label="Défier ${esc(p.pseudo)}">${icon('trophy')}<span>Défier</span></button>` : ''}</li>`;
    const load = async () => {
      const sub = el.querySelector('[data-sub]'), list = el.querySelector('[data-list]');
      list.innerHTML = '<li class="muted">Chargement…</li>';
      if (tab === 'general') {
        sub.innerHTML = `<div class="pills">${[['won', 'Pomels gagnés'], ['balance', 'Solde']].map(([k, l]) => `<button class="pill ${k === by ? 'on' : ''}" data-by="${k}">${l}</button>`).join('')}</div>${by === 'won' ? '<p class="muted small" style="margin-top:12px">Tout ce que chacun a gagné depuis le début de la saison, sauf les virements entre joueurs. Dépenser ne fait pas descendre.</p>' : ''}`;
        const rows = await api.call('lb_general', { by });
        list.innerHTML = rows.map((p, i) => row(p, i, nf(p[by]), titleHtml(p))).join('');
      } else if (tab === 'groupes') {
        sub.innerHTML = `<p class="muted small">Score de la semaine : les places des membres dans les classements hebdo des jeux (10, 7, 5 puis 2 points) et les duels PFC gagnés (3 points).</p>`;
        const rows = await api.call('lb_groups');
        list.innerHTML = rows.length ? rows.map((g, i) => `<li><span class="rank r${i + 1}">${i + 1}</span><span class="icon-tile" style="width:36px;height:36px">${icon('group')}</span><span class="li-main"><b>${esc(g.name)}</b><span class="muted xsmall">${g.members.length} membre${g.members.length > 1 ? 's' : ''}</span></span><b class="tnum">${nf(g.week_score)} pts</b></li>`).join('') : '<li class="muted">Aucun groupe.</li>';
      } else if (tab === 'jeux') {
        sub.innerHTML = `<div class="row-between"><div class="pills">${releasedGames().map(([k, g]) => `<button class="pill ${k === game ? 'on' : ''}" data-game="${k}">${g.name}</button>`).join('')}</div>
          <div class="pills">${[['week', 'Semaine'], ['all', 'Saison']].map(([k, l]) => `<button class="pill ${k === period ? 'on' : ''}" data-period="${k}">${l}</button>`).join('')}</div></div>
          ${period === 'week' ? `<p class="muted small" style="margin-top:12px">Lundi, les trois premiers de la semaine gagnent ${WEEKLY_PRIZES.map(nf).join(', ')} Pomels, les autres participants ${nf(WEEKLY_CONSOLATION)}.</p>` : ''}`;
        const rows = shownRows = await api.call('lb_game', { game, period });
        list.innerHTML = rows.length ? rows.map((p, i) => row(p, i, GAMES[game].timeBase ? scoreText(game, p.score) : `${nf(p.score)} <span class="muted small" style="font-weight:400">${GAMES[game].unit}</span>`, '', p)).join('') : '<li class="muted">Personne n’a encore joué.</li>';
      } else {
        sub.innerHTML = `<div class="pills">${[['week', 'Semaine'], ['all', 'Saison']].map(([k, l]) => `<button class="pill ${k === period ? 'on' : ''}" data-period="${k}">${l}</button>`).join('')}</div>`;
        const rows = await api.call('carriere_lb', { period });
        list.innerHTML = rows.length ? rows.map((p, i) => row(p, i, `${nf(p.total)} pts`, `<span class="muted xsmall">${p.runs} carrière${p.runs > 1 ? 's' : ''} · meilleure ${p.best}</span>`)).join('') : '<li class="muted">Aucune carrière classée.</li>';
      }
    };
    let shownRows = [];
    el.addEventListener('click', (e) => {
      const d = e.target.closest('[data-duel]'); if (d) { openDuel(shownRows.find((p) => p.id === d.dataset.duel), game); return; }
      const b = e.target.closest('[data-tab],[data-by],[data-game],[data-period]');
      if (!b) return;
      if (b.dataset.tab) { tab = b.dataset.tab; el.querySelectorAll('[data-tab]').forEach((x) => x.classList.toggle('on', x === b)); }
      if (b.dataset.by) by = b.dataset.by;
      if (b.dataset.game) game = b.dataset.game;
      if (b.dataset.period) period = b.dataset.period;
      load();
    });
    load();
  },
};
