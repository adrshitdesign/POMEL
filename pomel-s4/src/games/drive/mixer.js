// Réglages du son de Pomel Drive : un volume par famille de sons, retenu sur cet appareil.
// Fenêtre <dialog> : elle passe au-dessus de tout, même en plein écran.
import { icon } from '../../lib/icons.js';

const KEY = 'pomel-drive-vol';
export const CHANNELS = [
  ['master', 'Général', 'tout d’un coup'],
  ['engine', 'Moteur', 'régime, turbo, pétarades'],
  ['tyres', 'Pneus', 'crissements, dérapages'],
  ['road', 'Route et vent', 'roulement, vibreurs, vitesse'],
  ['fx', 'Chocs et bips', 'murets, rapports, départ'],
  ['radio', 'Autoradio', 'les morceaux'],
];
export const FULL = Object.fromEntries(CHANNELS.map(([k]) => [k, 100]));
export function loadVolumes() {
  const v = { ...FULL };
  try { const s = JSON.parse(localStorage.getItem(KEY)) || {}; for (const k in v) if (Number.isFinite(s[k])) v[k] = Math.max(0, Math.min(100, Math.round(s[k]))); } catch {}
  return v;
}
const saveVolumes = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} };
// L'oreille entend mal les petites différences en haut : le carré rend le curseur régulier
export const gainOf = (pct) => (pct / 100) ** 2;

const CSS = `
.dmix { width: min(440px, calc(100vw - 20px)); max-height: calc(100dvh - 20px); margin: auto; padding: 0; border: 1px solid var(--line-2); border-radius: var(--r-lg); background: var(--surface); color: var(--text); box-shadow: var(--shadow); overflow: hidden auto; overscroll-behavior: contain; }
.dmix::backdrop { background: rgba(6, 10, 8, .55); }
.dmix-in { display: grid; gap: 14px; padding: 18px 20px 20px; }
.dmix-top { display: flex; align-items: center; gap: 8px; } .dmix-top h2 { flex: 1; margin: 0; font: 700 20px var(--font); }
.dmix-list { display: grid; gap: 4px 20px; }
.dmix-row { display: grid; grid-template-columns: 1fr auto; align-items: center; column-gap: 10px; font-size: 15px; font-weight: 600; }
.dmix-row small { font-weight: 400; color: var(--muted); font-size: 12px; margin-left: 6px; }
.dmix-row output { font: 500 13px var(--mono); font-variant-numeric: tabular-nums; color: var(--muted); }
.dmix-row input { grid-column: 1 / -1; height: 30px; margin: 0; cursor: pointer; touch-action: pan-y; }
.dmix.off .dmix-list { opacity: .5; }
.dmix-foot { display: flex; flex-wrap: wrap; gap: 8px; } .dmix-foot .btn { flex: 1 1 auto; }
@media (max-height: 520px) and (min-width: 600px) { .dmix { width: min(720px, calc(100vw - 20px)); } .dmix-in { gap: 10px; padding: 12px 16px; } .dmix-list { grid-template-columns: 1fr 1fr; } }
@media (max-width: 420px) { .dmix-in { padding: 14px 16px 16px; } }`;

// h : { volumes, muted(), setMuted(on), radioOn(), toggleRadio(), change(canal), closed() }
export function createMixer(h) {
  const v = h.volumes, d = document.createElement('dialog');
  d.className = 'dmix'; d.setAttribute('aria-labelledby', 'dmix-t');
  d.innerHTML = `<style>${CSS}</style><div class="dmix-in">
    <div class="dmix-top"><h2 id="dmix-t">Réglages du son</h2><button class="btn btn-ghost btn-sm" data-mute></button></div>
    <div class="dmix-list">${CHANNELS.map(([k, n, s]) => `<label class="dmix-row"><span>${n}<small>${s}</small></span><output></output><input type="range" min="0" max="100" step="5" data-v="${k}" aria-label="${n}"></label>`).join('')}</div>
    <div class="dmix-foot"><button class="btn btn-ghost btn-sm" data-radio></button><button class="btn btn-ghost btn-sm" data-reset>Tout à 100 %</button><button class="btn btn-primary btn-sm" data-close>${icon('check')}C’est bon</button></div></div>`;
  document.body.appendChild(d);
  const $ = (s) => d.querySelector(s);
  function sync() {
    d.querySelectorAll('[data-v]').forEach((i) => { i.value = v[i.dataset.v]; i.previousElementSibling.textContent = `${v[i.dataset.v]} %`; i.setAttribute('aria-valuetext', `${v[i.dataset.v]} %`); });
    const m = h.muted(), r = h.radioOn();
    d.classList.toggle('off', m);
    $('[data-mute]').textContent = m ? 'Remettre le son' : 'Tout couper';
    $('[data-radio]').textContent = r ? 'Éteindre l’autoradio' : 'Allumer l’autoradio';
  }
  d.addEventListener('input', (e) => {
    const k = e.target.dataset.v; if (!k) return;
    v[k] = +e.target.value; saveVolumes(v);
    if (h.muted()) h.setMuted(false); // toucher un curseur remet le son
    h.change(k); sync();
  });
  d.addEventListener('click', (e) => {
    if (e.target === d) return d.close(); // à côté de la fenêtre
    if (e.target.closest('[data-mute]')) h.setMuted(!h.muted());
    else if (e.target.closest('[data-radio]')) h.toggleRadio();
    else if (e.target.closest('[data-reset]')) { Object.assign(v, FULL); saveVolumes(v); h.change('master'); }
    else if (e.target.closest('[data-close]')) return d.close();
    else return;
    sync();
  });
  // les touches du jeu (flèches, Entrée, P…) ne partent pas à la page tant que la fenêtre est ouverte
  for (const t of ['keydown', 'keyup']) d.addEventListener(t, (e) => { e.stopPropagation(); if (t === 'keydown' && e.code === 'KeyM' && !e.repeat) { h.setMuted(!h.muted()); sync(); } });
  d.addEventListener('close', () => { document.activeElement?.blur?.(); h.closed(); });
  return { get open() { return d.open; }, show() { if (d.open) return; sync(); d.showModal(); $('[data-close]').focus({ preventScroll: true }); }, close() { if (d.open) d.close(); }, dispose() { d.remove(); } };
}
