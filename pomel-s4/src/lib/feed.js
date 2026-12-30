import { icon } from './icons.js';
import { esc } from './dom.js';
import { hhmm, timeAgo } from './fmt.js';

const KIND_ICON = {
  roulette: 'roulette', record: 'podium', conquete: 'train', carriere: 'career', hotel: 'gavel', marche: 'shades', bet: 'dice', mission: 'target',
  quete: 'sword', proverbe: 'quote', gift: 'gift', group: 'group', join: 'user', veteran: 'star', bp: 'star', pfc: 'rock', jardin: 'sprout', shop: 'bag', game: 'games', pokepom: 'pokepom', defi: 'trophy', event: 'sparkle',
};

export const FEED_REACTS = ['🔥', '👏', '😂', '😮', '🍊'];
export function feedReactsHtml(f, meId) {
  const r = f.reactions || {};
  return `<span class="f-reacts">${FEED_REACTS.map((e) => { const ids = r[e] || []; return `<button class="react ${ids.includes(meId) ? 'mine' : ''} ${ids.length ? 'has' : ''}" data-freact="${e}" data-fid="${esc(f.id)}" aria-label="Réagir ${e}">${e}${ids.length ? ` ${ids.length}` : ''}</button>`; }).join('')}</span>`;
}
// Même joueur, même sujet, même jour : une seule ligne (la plus récente) avec « ×3 ». Sinon une soirée de records noie tout le reste.
export function groupFeed(items) {
  const seen = new Map(), out = [];
  for (const f of items) {
    const topic = f.kind === 'record' ? String(f.text).split(/ : \S*$/)[0].replace(/[\d\s\u202f\u00a0.,:]+$/, '') : ['join', 'feature', 'event', 'proverbe', 'group'].includes(f.kind) ? f.id : '';
    const k = [f.actor_id, f.kind, topic, String(f.at).slice(0, 10)].join('|'), prev = seen.get(k);
    if (prev) { prev.n++; continue; }
    const x = { ...f, n: 1 }; seen.set(k, x); out.push(x);
  }
  return out;
}
export function feedItemHtml(f, { relative = false, fresh = false, reacts = false, meId = null } = {}) {
  return `<li class="${fresh ? 'new' : ''}" data-fitem="${esc(f.id)}" data-kind="${esc(f.kind)}">
    <span class="f-ico">${icon(KIND_ICON[f.kind] || 'sparkle')}</span>
    <span class="f-time">${relative ? timeAgo(f.at).replace("il y a ", "") : hhmm(f.at)}</span>
    <span class="f-text">${f.actor_id ? `<a class="plink" href="#/joueur/${esc(f.actor_id)}"><b>${esc(f.actor)}</b></a>` : `<b>${esc(f.actor || 'Pomel')}</b>`} ${esc(f.text)}${f.n > 1 ? ` <em class="f-n" title="${f.n} fois aujourd’hui">×${f.n}</em>` : ''}${reacts ? feedReactsHtml(f, meId) : ''}</span>
  </li>`;
}
