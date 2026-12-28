// Arrivée d'un nouveau compte en trois temps : relier la S3, jouer une partie, choisir un titre offert.
// Où on en est se lit sur le compte (me.s3, me.stats.games, me.stats.starter) : rien ne se perd en changeant d'appareil.
import { icon } from './icons.js';
import { esc } from './dom.js';
import { nf } from './fmt.js';
import { act, store, refreshMe } from './store.js';
import { modal, zestBurst, toast } from './ui.js';
import { thumb } from './scorecard.js';
import { SHOP_BY_ID, S3_LINK_REWARD } from '../data/catalog.js';

export const STARTERS = ['t_pausedej', 't_mug', 't_trafic'];
const age = (me) => Date.now() - Date.parse(me.created_at);
export const isNew = (me) => age(me) < 3 * 864e5;
const canPick = (me) => age(me) < 14 * 864e5 && !me.stats?.starter;
const played = (me) => (me.stats?.games || 0) > 0;
const noS3 = (me, v) => { const k = 'pomel-sans-s3-' + me.id; try { if (v) localStorage.setItem(k, '1'); return localStorage.getItem(k) === '1'; } catch { return false; } };

const steps = (n) => `<ol class="wl-steps" aria-label="Étape ${n} sur 3">${['Ton compte S3', 'Une partie', 'Ton titre'].map((l, i) => `<li class="${i + 1 < n ? 'done' : i + 1 === n ? 'on' : ''}"><i>${i + 1 < n ? icon('check') : i + 1}</i>${l}</li>`).join('')}</ol>`;

export async function startWelcome() {
  const { offerS3 } = await import('../pages/login.js');
  offerS3({ head: steps(1), later: 'Passer', onClose: () => stepPlay() });
}
export function stepPlay() {
  modal({ title: 'Lance ta <b>première partie</b>', wide: true, body: `<div class="wl">${steps(2)}<p class="muted">Chaque partie rapporte des Pomels. Joue une fois, n’importe quel score compte : un titre offert t’attend juste après.</p>
    <div class="wl-games">${[['serpent', 'Serpent', 'Mange les pomelos'], ['flappy', 'Flappy Pomel', 'Passe entre les pylônes'], ['tetris', 'Tetris', 'Complète des lignes']].map(([r, n, t]) => `<a class="wl-game" href="#/${r}" data-action="close"><img src="${thumb(r)}" alt="" width="640" height="400"><b>${n}</b><span class="muted small">${t}</span></a>`).join('')}</div></div>` });
}
export function stepTitle() {
  const me = store.me; if (!me || !canPick(me)) return;
  modal({ title: 'Choisis ton <b>titre offert</b>', body: `<div class="wl">${steps(3)}<p class="muted">Il s’affiche sous ton pseudo, partout sur le site. Un seul des trois, pour toujours.</p>
    <div class="wl-titles">${STARTERS.filter((id) => !me.owned.includes(id)).map((id) => `<button class="wl-title" data-action="pick" data-id="${id}"><b>${esc(me.pseudo)}</b><span class="title-badge">${esc(SHOP_BY_ID[id].name)}</span></button>`).join('')}</div></div>`,
  actions: { pick: async (b, e, close) => { b.disabled = true; const r = await act('starter_pick', { id: b.dataset.id }).catch(() => null); if (r) { close(); zestBurst(); toast(`<b>${esc(SHOP_BY_ID[b.dataset.id].name)}</b> est à toi, et déjà affiché.`, { ico: 'gift' }); await refreshMe(); } else b.disabled = false; } } });
}
// Appelé en fin de partie
export async function afterGame() {
  const me = await refreshMe();
  if (me && canPick(me) && played(me) && isNew(me)) setTimeout(() => { if (!document.querySelector('.modal-backdrop') && !document.documentElement.classList.contains('game-run')) stepTitle(); }, 2200);
}

// Cartes à l'accueil tant que ce n'est pas fait
export function arrivalHtml(me) {
  const s3 = !me.s3 && !noS3(me) ? `<div class="card arr arr-s3"><span class="arr-ico">${icon('star')}</span><div class="stack grow" style="--gap:4px"><b class="arr-t">Récupère tes ${nf(S3_LINK_REWARD)} Pomels</b><span class="muted small">Tu jouais en saison 3 ? Relie ton ancien compte : Pomels, avatar, titre de vétéran et Wrapped.</span></div><div class="row"><button class="btn btn-primary" data-arr="s3">Relier mon compte</button><button class="btn btn-quiet btn-sm" data-arr="no">Je n’y jouais pas</button></div></div>` : '';
  const t = canPick(me) ? `<div class="card arr"><span class="arr-ico">${icon('gift')}</span><div class="stack grow" style="--gap:4px"><b class="arr-t">${played(me) ? 'Ton titre offert t’attend' : 'Un titre offert après ta première partie'}</b><span class="muted small">${played(me) ? 'Choisis-en un parmi trois.' : 'N’importe quel jeu, n’importe quel score.'}</span></div><button class="btn btn-ghost" data-arr="${played(me) ? 'title' : 'play'}">${played(me) ? 'Choisir' : 'Jouer'}</button></div>` : '';
  return s3 + t;
}
export async function arrivalClick(k) {
  if (k === 's3') (await import('../pages/login.js')).offerS3();
  if (k === 'no') { noS3(store.me, true); toast('C’est noté. Tu peux toujours le faire depuis ton profil.', { ico: 'check' }); return true; }
  if (k === 'play') stepPlay();
  if (k === 'title') stepTitle();
  return false;
}
