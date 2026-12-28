import { icon } from '../lib/icons.js';
import { api } from '../api/index.js';
import { store } from '../lib/store.js';
import { nf } from '../lib/fmt.js';
import { GAMES, scoreText } from '../data/catalog.js';
import { lockedFeatureForRoute, roadmap, msUntil, shownName, seesAll, gameClosed } from '../lib/features.js';
import { esc } from '../lib/dom.js';
import { countdown } from '../lib/fmt.js';
import { thumb } from '../lib/scorecard.js';
import { earnStatus, meterHtml } from '../lib/earn.js';

const TILES = [
  { to: 'carriere', icon: 'career', color: 'var(--flesh)', label: 'NOUVEAU · CLASSÉ', title: 'Carrière <b>du jour</b>', text: 'L’évaluation annuelle, même graine pour tout le monde. Tes choix, ton score.', big: true },
  { to: 'conquete', icon: 'train', color: 'var(--leaf)', label: 'NOUVEAU · PAR ÉQUIPES', title: 'Conquête <b>du réseau</b>', text: 'RER C, L, N, U et V : rachète les gares, tiens Versailles-Chantiers.', big: true },
  { to: 'pomel-drive', icon: 'car', color: 'var(--zest)', label: 'NOUVEAU · 3D', title: 'Pomel <b>Drive</b>', text: 'Contre-la-montre sur douze circuits, dans les deux sens. Une course par semaine, un défi du jour à armes égales, des médailles à décrocher.', game: 'drive', big: true },
  { to: 'pokepom', icon: 'pokepom', color: 'var(--flesh)', label: 'AVENTURE', title: 'Poke<b>Pom</b>', text: 'Une histoire en trois chapitres, 85 créatures, arènes, ligue et PvP.', big: true },
  { to: 'tcg', icon: 'cards', color: 'var(--zest)', label: 'NOUVEAU · CARTES', title: 'TCG <b>Pomel</b>', text: '138 cartes sur la vie de bureau : ouvre des boosters, monte ton deck, bats le bot avant 17h58.', big: true },
  { to: 'battle-pass', icon: 'star', label: 'PROGRESSION', title: 'Battle <b>Pass</b>', text: '100 paliers, un défi par jour.', prog: true },
  { to: 'missions', icon: 'target', label: 'PROGRESSION', title: '<b>Missions</b>', text: 'Une nouvelle mission chaque jour, à valider quand c’est fait.', prog: true },
  { to: 'roulette', icon: 'roulette', label: 'DÉTENTE', title: '<b>Roulette</b>', text: 'Un tirage par jour à partir de 9h15.' },
  { to: 'serpent', icon: 'snake', color: 'var(--leaf)', label: 'ARCADE', title: '<b>Serpent</b>', game: 'snake' },
  { to: 'rer-runner', icon: 'train', label: 'ARCADE · REMPLACE DINO', title: 'RER <b>Runner</b>', game: 'rer' },
  { to: 'flappy', icon: 'bird', color: 'var(--albedo)', label: 'ARCADE', title: 'Flappy <b>Pomel</b>', game: 'flappy' },
  { to: 'tetris', icon: 'blocks', color: 'var(--sky)', label: 'ARCADE', title: '<b>Tetris</b>', game: 'tetris' },
  { to: 'jeu-2048', icon: 'grid2048', label: 'ARCADE', title: '<b>2048</b>', game: 'g2048' },
  { to: 'verger', icon: 'sprout', color: 'var(--leaf)', label: 'CLICKER', title: 'Le <b>Verger</b>', text: 'Récolte des pépins, plante des arbres.' },
];

// Les mêmes rayons que le menu (déc. 2026) : Aventures, Arcade, Progression, Détente
const GROUPS = [
  ['grands', 'Aventures · les grands jeux', (t) => t.big],
  ['arcade', 'Arcade · jusqu’à 6 500 Pomels par jeu et par jour', (t) => t.game && !t.big],
  ['quotidien', 'Progression · paliers et missions', (t) => t.prog],
  ['quotidien', 'Détente · chaque jour', (t) => !t.big && !t.game && !t.prog],
];

export default {
  async mount(el) {
    const sections = GROUPS.map(([id, name, f]) => {
      let label = name;
      const tiles = TILES.filter(f).map((t) => tile(t, id)).filter(Boolean);
      if (tiles.length === 1 && label.startsWith('Détente')) label = 'Roulette · chaque jour';
      return tiles.length ? `<section class="section jouer-sec"><span class="eyebrow">${label}</span><div class="jouer-grid ${id}">${tiles.join('')}</div></section>` : '';
    }).join('');
    el.innerHTML = `<div class="page jouer-page">
      <div class="page-head"><span class="eyebrow">Jouer</span><h1 class="h2">Des jeux pour <b>remplir le bocal.</b></h1>
      <p class="muted" data-left>Chaque jeu à score rapporte des Pomels et compte pour les classements de la semaine.</p></div>
      ${resume()}
      ${sections}
    </div>`;
    // Records (en arrière-plan) et jauge du jour
    earnStatus(true).then((st) => {
      el.querySelectorAll('[data-meter]').forEach((m) => { m.innerHTML = meterHtml(st, m.dataset.meter, { compact: true }); });
      const games = Object.keys(st?.games || {}).filter((g) => el.querySelector(`[data-meter="${g}"]`));
      const left = games.reduce((a, g) => a + Math.max(0, st.games[g].cap - st.games[g].earned), 0);
      if (games.length) el.querySelector('[data-left]').innerHTML = left > 0 ? `Il te reste <b style="color:var(--text)">${nf(left)} Pomels</b> à gagner aujourd’hui sur les jeux à score.` : 'Tu as atteint tous les plafonds du jour. Bravo, ça repart demain.';
    });
    const lb = await Promise.all(Object.keys(GAMES).filter((g) => el.querySelector(`[data-best="${g}"]`)).map((g) => api.call('lb_game', { game: g, period: 'all' }).then((r) => [g, r]).catch(() => [g, []])));
    lb.forEach(([g, rows]) => {
      const slot = el.querySelector(`[data-best="${g}"]`);
      if (!slot) return;
      const mine = rows.find((r) => r.id === store.me.id);
      slot.innerHTML = `Record <b>${rows[0] ? scoreText(g, rows[0].score) : '—'}</b>${rows[0] ? ` · ${esc(rows[0].pseudo)}` : ''}${mine ? ` · toi <b>${scoreText(g, mine.score)}</b>` : ''}`;
    });
  },
};

// « Reprendre » : le dernier jeu lancé sur cet appareil
function resume() {
  let last = null; try { last = localStorage.getItem('pomel-dernier-jeu'); } catch {}
  const t = TILES.find((x) => x.to === last);
  if (!t || lockedFeatureForRoute(t.to) || (t.game && gameClosed(t.game))) return '';
  return `<a class="card hover resume" href="#/${t.to}"><img src="${thumb(t.to)}" alt="" width="640" height="400"><span class="stack grow" style="--gap:4px"><span class="label">Reprendre</span><b class="jt-title">${t.title}</b>${t.game ? `<span data-meter="${t.game}"></span>` : ''}</span><span class="btn btn-primary">${icon('play')}Jouer</span></a>`;
}
function tile(t, group) {
  const lock = lockedFeatureForRoute(t.to);
  const lf = lock && roadmap().find((f) => f.id === lock.id);
  if (lock && !seesAll()) return '';
  const color = t.color || 'var(--zest)';
  if (lock) return `<a class="card hover jt mystery" href="#/saison">
    <span class="jt-ico"><b class="gt-q">?</b></span>
    <span class="jt-body"><span class="label">${esc(shownName(lf || lock).toUpperCase())} · ${lf && msUntil(lf) > 0 ? 'DANS ' + countdown(msUntil(lf)).toUpperCase() : 'BIENTÔT'}</span>
    <b class="jt-title">???</b><span class="muted xsmall"><i>${esc(lock.hint)}</i></span></span></a>`;
  const closed = t.game && gameClosed(t.game);
  return `<a class="card hover jt ${group} ${closed ? 'closed' : ''}" href="#/${t.to}" data-g="${t.to}" style="--jc:${color}">
    <span class="jt-img"><img src="${thumb(t.to)}" alt="" width="640" height="400" loading="lazy">${closed ? `<i>${icon('lock')}</i>` : ''}</span>
    <span class="jt-body">
      <span class="label">${closed ? 'FERMÉ TEMPORAIREMENT' : t.label}</span>
      <b class="jt-title">${t.title}</b>
      ${group === 'grands' && t.text ? `<span class="muted xsmall jt-text">${t.text}</span>` : ''}
      ${group === 'quotidien' && t.text ? `<span class="muted xsmall">${t.text}</span>` : ''}
      ${t.game ? `<span class="xsmall muted jt-best" data-best="${t.game}">Record …</span>${closed ? '<span class="xsmall muted">Petite pause, il revient bientôt.</span>' : `<span data-meter="${t.game}"></span>`}` : ''}
    </span>
  </a>`;
}
