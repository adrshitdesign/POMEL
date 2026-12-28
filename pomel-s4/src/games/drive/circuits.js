// Pomel Drive : écran de choix des circuits (entraînement), médailles et tracés en miniature.
// Sans Three.js : utilisable par la page avant que le moteur 3D soit prêt.
import { esc } from '../../lib/dom.js';
import { scoreText, GAMES } from '../../data/catalog.js';
import { TRACKS, AMBIANCES, trackById, trackOfWeek, climbOf, medalOf, medalTimes, MEDAL_NAMES } from './tracks.js';

const timeOf = (score) => (GAMES.drive.timeBase - score) / 100;
export const medalDot = (m) => `<i class="medal ${m || 'none'}" title="${m ? MEDAL_NAMES[m] : 'Pas encore de médaille'}"></i>`;
export const medalOfScore = (id, score) => (score > 0 ? medalOf(id, timeOf(score)) : null);
const short = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}${t % 1 ? ',5' : ''}`;
export const targetsHtml = (id) => `<span class="medal-goals">${medalTimes(id).map(([m, t]) => `<span>${medalDot(m)}${short(t)}</span>`).join('')}</span>`;

// Tracé fermé en courbes de Bézier (Catmull-Rom centripète, comme la vraie piste), cadré dans 100 × 64
export function trackSvg(t) {
  const P = t.ctrl, n = P.length, xs = P.map((p) => p[0]), zs = P.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), k = Math.min(84 / (x1 - x0), 48 / (z1 - z0));
  const Q = P.map(([x, z]) => [50 + (x - (x0 + x1) / 2) * k, 32 + (z - (z0 + z1) / 2) * k]), f = (v) => v.toFixed(1);
  let d = `M${f(Q[0][0])} ${f(Q[0][1])}`;
  for (let i = 0; i < n; i++) {
    const [a, b, c, e] = [-1, 0, 1, 2].map((j) => Q[(i + j + n) % n]);
    const d1 = Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])) || 1, d2 = Math.sqrt(Math.hypot(c[0] - b[0], c[1] - b[1])) || 1, d3 = Math.sqrt(Math.hypot(e[0] - c[0], e[1] - c[1])) || 1;
    const h = (A, B, C, u, v, w) => (u * u * C - v * v * A + (2 * u * u + 3 * u * v + v * v) * B) / (3 * u * (u + v)) || w;
    d += `C${f(h(a[0], b[0], c[0], d1, d2, b[0]))} ${f(h(a[1], b[1], c[1], d1, d2, b[1]))} ${f(h(e[0], c[0], b[0], d3, d2, c[0]))} ${f(h(e[1], c[1], b[1], d3, d2, c[1]))} ${f(c[0])} ${f(c[1])}`;
  }
  // départ : point et petite flèche dans le sens de la course
  const a = Math.atan2(Q[1][1] - Q[0][1], Q[1][0] - Q[0][0]) * 180 / Math.PI, mx = Q[0][0] * 0.55 + Q[1][0] * 0.45, mz = Q[0][1] * 0.55 + Q[1][1] * 0.45;
  return `<svg viewBox="0 0 100 64" aria-hidden="true"><path class="tk-b" d="${d}Z"/><path class="tk" d="${d}Z"/><path class="tk-go" transform="translate(${f(mx)} ${f(mz)}) rotate(${f(a)})" d="M-3.6 -4.2L4.4 0L-3.6 4.2Z"/></svg>`;
}

// Panneau de choix : les 12 circuits, sens normal ou inversé, mon record, ma médaille et le n°1 de chacun
export function mountPicker(el, { call, current }) {
  let inv = !!current.inv, rec = {};
  const week = trackOfWeek();
  const render = () => {
    const list = TRACKS.map((t) => (inv ? trackById(`${t.id}inv`) : t));
    const got = { or: 0, argent: 0, bronze: 0 }; let done = 0;
    for (const t of TRACKS) for (const id of [t.id, `${t.id}inv`]) { const m = medalOfScore(id, rec[id]?.me); if (m) { got[m]++; done++; } }
    el.innerHTML = `<div class="row-between"><div class="row" style="gap:12px;align-items:center;flex-wrap:wrap"><span class="eyebrow">Choisis ton circuit</span><span class="medal-goals" title="Tes médailles, sur 24 tracés">${['or', 'argent', 'bronze'].map((m) => `<span>${medalDot(m)}${got[m]}</span>`).join('')}<span class="faint">${done}/24</span></span></div>
      <div class="pills" role="group" aria-label="Sens de la course"><button class="pill ${inv ? '' : 'on'}" data-inv="0" aria-pressed="${!inv}">Sens normal</button><button class="pill ${inv ? 'on' : ''}" data-inv="1" aria-pressed="${inv}">Inversé</button></div></div>
      <div class="circuits">${list.map((t) => {
        const r = rec[t.id], m = medalOfScore(t.id, r?.me), on = t.id === current.id;
        return `<a class="circuit ${on ? 'on' : ''}" href="#/pomel-drive-libre/${t.id}" ${on ? 'aria-current="true"' : ''}>
          <span class="c-map amb-${t.amb}">${trackSvg(t)}${t.id === week.id ? '<span class="c-week">Cette semaine</span>' : ''}</span>
          <span class="c-name">${medalDot(m)}<b>${esc(t.base ? trackById(t.base).name : t.name)}</b></span>
          <span class="c-sub">${AMBIANCES[t.amb].name} · ${(t.len / 1000).toFixed(2).replace('.', ',')} km${climbOf(t) ? ` · ▲ ${climbOf(t)} m` : ''}</span>
          <span class="c-rec">${r?.me ? `Toi <b>${scoreText('drive', r.me)}</b>` : 'Pas encore couru'}${r?.top ? `<br>N°1 ${scoreText('drive', r.top)} · ${esc(r.pseudo)}` : ''}</span></a>`;
      }).join('')}</div>`;
    const box = el.querySelector('.circuits'), on = box.querySelector('.on');
    if (on) box.scrollLeft = on.offsetLeft - box.offsetLeft - 24; // la carte choisie reste visible dans la rangée
  };
  el.addEventListener('click', (e) => { const b = e.target.closest('[data-inv]'); if (b) { inv = b.dataset.inv === '1'; render(); el.querySelector(`[data-inv="${inv ? 1 : 0}"]`)?.focus({ preventScroll: true }); } });
  const load = () => call('drive_records_all', {}).then((r) => { rec = r || {}; if (el.isConnected) render(); }).catch(() => {});
  render(); load();
  return { reload: load };
}
