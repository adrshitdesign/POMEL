// Composant « pomelo roulette » : 3D si possible, sinon tranche SVG.
import { ROULETTE_PRIZES } from '../data/catalog.js';
import { store, act, holdMe } from './store.js';
import { icon } from './icons.js';
import { nf } from './fmt.js';
import { toastGain, zestBurst, toast } from './ui.js';
import { segPath } from '../pages/login.js';

export function mountFruit(host, { onSpun, size = 440 } = {}) {
  const labels = ROULETTE_PRIZES.map((p) => (p.amount >= 1000 ? `${p.amount / 1000}k` : String(p.amount)));
  host.innerHTML = `
    <button type="button" class="fruit-btn" style="width:${size}px" aria-label="Pomelo roulette : lance-le pour tourner, clique pour le couper">
      <span class="fruit-shadow" aria-hidden="true"></span>
      <canvas aria-hidden="true"></canvas>
      <span class="fruit-pointer" aria-hidden="true">${icon('chevron')}</span>
    </button>
    <span class="label center" data-cap></span>`;
  const btn = host.querySelector('.fruit-btn');
  const canvas = host.querySelector('canvas');
  const cap = host.querySelector('[data-cap]');
  host.querySelector('.fruit-pointer').style.transform = 'translateX(-50%) rotate(-90deg)';
  let p3 = null, disposed = false, spinning = false, release = null;

  const caption = () => {
    const me = store.me;
    if (spinning) cap.textContent = 'ÇA TOURNE…';
    else if (me?.can_spin) cap.innerHTML = '<span class="zest">LANCE-LE : C’EST LA ROULETTE DU JOUR</span>';
    else if (me?.spun_today) cap.textContent = 'ROULETTE FAITE · CLIQUE POUR LE COUPER';
    else cap.textContent = 'ROULETTE À 9H15 · LANCE-LE QUAND MÊME';
  };
  caption();

  (async () => {
    const { createPomelo, webglAvailable } = await import('../three/pomelo.js');
    if (disposed) return;
    if (!webglAvailable()) { fallback(); return; }
    try {
      p3 = createPomelo(canvas, { segments: ROULETTE_PRIZES.length, labels });
    } catch (e) { console.warn(e); fallback(); }
  })();

  function fallback() {
    canvas.remove();
    btn.insertAdjacentHTML('beforeend', `<span class="fruit-fallback"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="98" fill="#F5CF4A"/><circle cx="100" cy="100" r="90" fill="#F6EBD3"/><path d="${segPath(100, 100, 82, ROULETTE_PRIZES.length, 0.04)}" fill="#FF7C86"/></svg></span>`);
  }

  async function doSpin() {
    if (spinning) return;
    spinning = true; caption();
    release = holdMe(); // le solde ne bouge qu'une fois le fruit arrêté
    const seen = btn.getBoundingClientRect();
    if (seen.top < 0 || seen.bottom > innerHeight) btn.scrollIntoView({ block: 'center', behavior: 'smooth' }); // lancé avec le bouton : on montre le fruit
    try {
      const r = await act('roulette_spin', {}, { refresh: false });
      if (p3) { p3.setOpen(1); await Promise.race([p3.spinTo(r.index), new Promise((res) => setTimeout(res, 7000))]); } // hors écran, l'animation est en pause : on n'attend pas sans fin
      else await new Promise((res) => setTimeout(res, 1200));
      if (disposed) return;
      release();
      showResult(r.amount);
      toastGain(r.amount, 'Roulette du jour');
      const b = btn.getBoundingClientRect(); zestBurst(b.left + b.width / 2, b.top + b.height * 0.45, 46);
      if (p3) p3.burst();
      (await import('./store.js')).refreshMe();
      onSpun?.(r);
    } catch { /* message déjà affiché */ } finally { release(); }
    spinning = false; caption();
  }
  function showResult(amount) {
    host.querySelector('.fruit-result')?.remove();
    host.insertAdjacentHTML('beforeend', `<div class="fruit-result">+${nf(amount)} <span class="muted" style="font-weight:400">Pomels</span></div>`);
    setTimeout(() => host.querySelector('.fruit-result')?.remove(), 5000);
  }

  btn.addEventListener('pointerdown', (e) => { if (!p3) return; btn.setPointerCapture?.(e.pointerId); p3.down(e.clientX, e.clientY); });
  btn.addEventListener('pointermove', (e) => p3?.move(e.clientX, e.clientY));
  const up = () => {
    if (!p3) return;
    const r = p3.up();
    if (!r || r.busy) return;
    if (r.tap) { p3.toggle(); return; }
    if (store.me?.can_spin && Math.abs(r.fling) > 0.08) doSpin();
  };
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointercancel', up);
  btn.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (store.me?.can_spin) doSpin(); else p3?.toggle(); }
  });
  btn.addEventListener('click', () => { if (!p3 && store.me?.can_spin) doSpin(); });

  return { spin: doSpin, caption, dispose() { disposed = true; release?.(); p3?.dispose(); } };
}

// Bocal de pièces : nombre de pièces ~ log du solde
export function jarHtml(balance) {
  const n = Math.max(2, Math.min(48, Math.round(Math.log10(Math.max(10, balance)) * 9)));
  return `<div class="jar" aria-hidden="true"><div class="jar-lid"></div><div class="jar-body" data-jar>${coins(n, n)}<div class="jar-shine"></div></div></div>`;
}
function coins(n, prev) {
  let out = '';
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / 5), col = i % 5, jitter = ((i * 37) % 11) - 5;
    out += `<span class="jar-coin ${i >= prev ? 'new' : ''}" style="left:${10 + col * 38 + (row % 2 ? 12 : 0) + jitter * 0.6}px;bottom:${8 + row * 15 + ((i * 13) % 5)}px;animation-delay:${i >= prev ? (i - prev) * 110 : 0}ms"></span>`;
  }
  return out;
}
export function jarUpdate(root, oldBal, newBal) {
  const body = root.querySelector('[data-jar]');
  if (!body) return;
  const nOld = Math.max(2, Math.min(48, Math.round(Math.log10(Math.max(10, oldBal)) * 9)));
  let nNew = Math.max(2, Math.min(48, Math.round(Math.log10(Math.max(10, newBal)) * 9)));
  if (newBal > oldBal && nNew <= nOld) nNew = Math.min(48, nOld + Math.max(2, Math.min(8, Math.round((newBal - oldBal) / 500))));
  body.innerHTML = coins(nNew, nOld) + '<div class="jar-shine"></div>';
}
