import { icon } from '../lib/icons.js';
import { api } from '../api/index.js';
import { store } from '../lib/store.js';
import { nf } from '../lib/fmt.js';
import { GAMES, scoreText } from '../data/catalog.js';
import { lockedFeatureForRoute, roadmap, msUntil, shownName, seesAll } from '../lib/features.js';
import { esc } from '../lib/dom.js';
import { countdown } from '../lib/fmt.js';

const TILES = [
  { to: 'carriere', icon: 'career', color: 'var(--flesh)', label: 'NOUVEAU · CLASSÉ', title: 'Carrière <b>du jour</b>', text: 'L’évaluation annuelle, même graine pour tout le monde. Tes choix, ton score.', big: true },
  { to: 'conquete', icon: 'train', color: 'var(--leaf)', label: 'NOUVEAU · PAR ÉQUIPES', title: 'Conquête <b>du réseau</b>', text: 'RER C, L, N, U et V : rachète les gares, tiens Versailles-Chantiers.', big: true },
  { to: 'pomel-drive', icon: 'car', color: 'var(--zest)', label: 'NOUVEAU · 3D', title: 'Pomel <b>Drive</b>', text: 'Contre-la-montre dans la ville. Un circuit par semaine, cinq voitures à débloquer, un défi du jour à armes égales.', game: 'drive', big: true },
  { to: 'pokepom', icon: 'pokepom', color: 'var(--flesh)', label: 'AVENTURE', title: 'Poke<b>Pom</b>', text: 'Une histoire en trois chapitres, 85 créatures, arènes, ligue et PvP.' },
  { to: 'roulette', icon: 'roulette', label: 'QUOTIDIEN', title: '<b>Roulette</b>', text: 'Un tirage par jour à partir de 9h15.' },
  { to: 'battle-pass', icon: 'star', label: 'PROGRESSION', title: 'Battle <b>Pass</b>', text: '100 paliers, un défi par jour.' },
  { to: 'serpent', icon: 'snake', color: 'var(--leaf)', label: 'ARCADE', title: '<b>Serpent</b>', game: 'snake' },
  { to: 'rer-runner', icon: 'train', label: 'ARCADE · REMPLACE DINO', title: 'RER <b>Runner</b>', game: 'rer' },
  { to: 'flappy', icon: 'bird', color: 'var(--albedo)', label: 'ARCADE', title: 'Flappy <b>Pomel</b>', game: 'flappy' },
  { to: 'tetris', icon: 'blocks', color: 'var(--sky)', label: 'ARCADE', title: '<b>Tetris</b>', game: 'tetris' },
  { to: 'jeu-2048', icon: 'grid2048', label: 'ARCADE', title: '<b>2048</b>', game: 'g2048' },
  { to: 'verger', icon: 'sprout', color: 'var(--leaf)', label: 'CLICKER', title: 'Le <b>Verger</b>', text: 'Récolte des pépins, plante des arbres.' },
  { to: 'pfc', icon: 'rock', color: 'var(--flesh)', label: 'DUEL', title: 'Pierre-Feuille-<b>Ciseaux</b>', text: 'Un duel par jour contre un·e collègue.' },
];

export default {
  async mount(el) {
    el.innerHTML = `<div class="page">
      <div class="page-head"><span class="eyebrow">Jouer</span><h1 class="h1">Des jeux pour<br><b>remplir le bocal.</b></h1>
      <p class="lead">Chaque jeu à score rapporte des Pomels (plafonné à ${nf(5000)} par jeu et par jour) et compte pour les classements hebdo et le score de ton groupe.</p></div>
      <div class="grid" style="--min:260px" data-tiles>${TILES.map(tile).join('')}</div>
    </div>`;
    const lb = await Promise.all(Object.keys(GAMES).filter((g) => el.querySelector(`[data-best="${g}"]`)).map((g) => api.call('lb_game', { game: g, period: 'all' }).then((r) => [g, r]).catch(() => [g, []])));
    lb.forEach(([g, rows]) => {
      const slot = el.querySelector(`[data-best="${g}"]`);
      if (!slot) return;
      const mine = rows.find((r) => r.id === store.me.id);
      slot.innerHTML = `<span class="label">RECORD</span> <b>${rows[0] ? scoreText(g, rows[0].score) : '—'}</b> <span class="muted small">${rows[0] ? 'par ' + rows[0].pseudo : ''}</span>${mine ? `<br><span class="label">TOI</span> <b>${scoreText(g, mine.score)}</b>` : ''}`;
    });
  },
};

function tile(t) {
  const lock = lockedFeatureForRoute(t.to);
  const lf = lock && roadmap().find((f) => f.id === lock.id);
  if (lock && !seesAll()) return '';
  if (lock) return `<a class="card hover game-tile mystery ${t.big ? 'big' : ''}" href="#/saison">
    <span class="tile-lock tag zest">${icon('lock')}${lf && msUntil(lf) > 0 ? 'Dans ' + countdown(msUntil(lf)) : 'Bientôt'}</span>
    <span class="gt-ico"><b class="gt-q">?</b></span>
    <span class="label">${esc(shownName(lf || lock).toUpperCase())}</span>
    <h2 class="card-title" style="font-size:${t.big ? 34 : 26}px">???</h2>
    <p class="muted small"><i>${esc(lock.hint)}</i></p>
  </a>`;
  return `<a class="card hover game-tile ${t.big ? 'big' : ''}" href="#/${t.to}">
    <span class="gt-ico" style="color:${t.color || 'var(--zest)'}">${icon(t.icon)}</span>
    <span class="label">${t.label}</span>
    <h2 class="card-title" style="font-size:${t.big ? 34 : 26}px">${t.title}</h2>
    ${t.text ? `<p class="muted small">${t.text}</p>` : ''}
    ${t.game ? `<p class="small" data-best="${t.game}"><span class="label">RECORD</span> …</p>` : ''}
    <svg class="gt-deco" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" aria-hidden="true">${icon(t.icon).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>
  </a>`;
}
