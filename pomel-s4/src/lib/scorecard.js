// Carte de score dans le chat. Le message « :score:jeu:valeur: » n'est écrit que par le serveur (score_share).
import { icon } from './icons.js';
import { GAMES, GAME_ROUTE, scoreLabel } from '../data/catalog.js';
const RE = /^:score:([a-z0-9]+):(\d+):$/;
export function scoreOf(text) { const m = RE.exec(text || ''); return m && GAMES[m[1]] ? { game: m[1], score: +m[2] } : null; }
export const plainMsg = (text) => { const s = scoreOf(text); return s ? `${scoreLabel(s.game, s.score)} à ${GAMES[s.game].name}` : text; };
export const thumb = (route) => `./vignettes/${route === 'pomel-drive-defi' ? 'pomel-drive' : route}.webp`;
export function scoreCard(s) {
  const G = GAMES[s.game], r = GAME_ROUTE[s.game];
  return `<a class="score-card" href="#/${r}"><img src="${thumb(r)}" alt="" width="640" height="400" loading="lazy"><span class="sc-in"><span class="label">${G.name}</span><b>${scoreLabel(s.game, s.score)}</b><span class="small">Essaie de me battre ${icon('arrow')}</span></span></a>`;
}
