import { icon } from '../lib/icons.js';

export const C = {
  bg: '#0A120E', bg2: '#0D1712', surface: '#142019', line: 'rgba(244,239,230,0.07)', text: '#F4EFE6', muted: '#A3B4A8',
  zest: '#F5CF4A', zestDeep: '#D9A92A', flesh: '#FF7C86', fleshDeep: '#E85566', albedo: '#F6EBD3', leaf: '#86D19A', leafDeep: '#3F8F55', sky: '#9DB6FF',
};

// Touches tactiles (déc. 2026) : deux groupes, l = pouce gauche (déplacements), r = pouce droit (actions).
// La page de jeu les range selon l'écran (sous le jeu en portrait, de chaque côté en paysage)
// et les inverse pour les gauchers. kind choisit la disposition (voir pages.css, « Touches tactiles »).
const ch = (deg) => icon('chevron').replace('<svg', `<svg style="transform:rotate(${deg}deg)"`);
export const padBtn = (k, label, ico, txt = '') => `<button data-k="${k}" aria-label="${label}">${ico}${txt ? `<small>${txt}</small>` : ''}</button>`;
export const PAD_CROSS = { kind: 'cross', l: padBtn('ArrowUp', 'Haut', ch(-90)) + padBtn('ArrowLeft', 'Gauche', icon('back')) + padBtn('ArrowRight', 'Droite', icon('arrow')) + padBtn('ArrowDown', 'Bas', ch(90)) };
export const PAD_DOWN = ch(90), PAD_UP = ch(-90);

export function ctx2d(canvas) {
  const c = canvas.getContext('2d');
  // Le canvas est dessiné en haute définition (k× la taille logique)
  const k = canvas.width / (+canvas.dataset.w || canvas.width / 2);
  c.setTransform(k, 0, 0, k, 0, 0);
  return c;
}

export function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

// Tranche de pomelo dessinée au canvas
export function slice(c, x, y, r, rot = 0, segs = 9) {
  c.save(); c.translate(x, y); c.rotate(rot);
  c.fillStyle = C.zest; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
  c.fillStyle = C.albedo; c.beginPath(); c.arc(0, 0, r * 0.88, 0, 7); c.fill();
  c.fillStyle = C.flesh;
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2 + 0.06, a1 = ((i + 1) / segs) * Math.PI * 2 - 0.06;
    c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r * 0.78, a0, a1); c.closePath(); c.fill();
  }
  c.fillStyle = C.albedo; c.beginPath(); c.arc(0, 0, r * 0.12, 0, 7); c.fill();
  c.restore();
}

// Écran de pause, avec la façon de repartir (toucher l'image, P ou Espace : géré par pages/game.js)
export function pauseScreen(c, w, h, cx = w / 2) {
  c.fillStyle = 'rgba(10,18,14,.7)'; c.fillRect(0, 0, w, h);
  c.fillStyle = C.text; c.textAlign = 'center'; c.font = '600 18px "IBM Plex Mono", monospace'; c.fillText('PAUSE', cx, h / 2);
  c.fillStyle = C.zest; c.font = '500 11px "IBM Plex Mono", monospace';
  c.fillText(matchMedia('(pointer: coarse)').matches ? 'TOUCHE POUR REPRENDRE' : 'ESPACE POUR REPRENDRE', cx, h / 2 + 24); c.textAlign = 'left';
}
// Le doigt ou la souris reste suivi même en sortant de l'élément (sinon le relâchement se perd)
export const hold = (el, e) => { try { el.setPointerCapture(e.pointerId); } catch {} };

// Glisser (swipe) sur un élément → callback(direction)
// live : la direction part dès que le doigt a assez glissé, sans attendre qu'il se lève (et on peut enchaîner)
export function swipe(el, cb, { tap, live = false } = {}) {
  let s = null;
  const down = (e) => { hold(el, e); s = { x: e.clientX, y: e.clientY, t: Date.now(), moved: false }; };
  const move = (e) => {
    if (!live || !s) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (Math.hypot(dx, dy) < 22) return;
    cb(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : (dy > 0 ? 'ArrowDown' : 'ArrowUp'));
    s = { x: e.clientX, y: e.clientY, t: s.t, moved: true };
  };
  const up = (e) => {
    if (!s) return;
    if (s.moved) { s = null; return; }
    const dx = e.clientX - s.x, dy = e.clientY - s.y; const d = Math.hypot(dx, dy);
    if (d < 18) { if (Date.now() - s.t < 300) tap?.(e); s = null; return; }
    cb(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : (dy > 0 ? 'ArrowDown' : 'ArrowUp'));
    s = null;
  };
  const cancel = () => { s = null; };
  el.addEventListener('pointercancel', cancel);
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointermove', move);
  return () => { el.removeEventListener('pointercancel', cancel); el.removeEventListener('pointerdown', down); el.removeEventListener('pointerup', up); el.removeEventListener('pointermove', move); };
}

// Boucle à pas fixe
export function loop(step, draw) {
  let raf = 0, last = 0, acc = 0, running = false;
  const DT = 1000 / 60;
  const frame = (t) => {
    raf = requestAnimationFrame(frame);
    if (!last) last = t;
    acc += Math.min(100, t - last); last = t;
    while (acc >= DT) { if (running) step(DT / 1000); acc -= DT; }
    draw();
  };
  raf = requestAnimationFrame(frame);
  return {
    get running() { return running; },
    set running(v) { running = v; last = 0; acc = 0; },
    stop() { cancelAnimationFrame(raf); },
  };
}

export function particles() {
  const ps = [];
  return {
    burst(x, y, n = 14, cols = [C.zest, C.flesh, C.leaf, C.albedo]) {
      for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = 40 + Math.random() * 140; ps.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: 0.6 + Math.random() * 0.5, age: 0, c: cols[i % cols.length], r: 1.5 + Math.random() * 2.5 }); }
    },
    step(dt) { for (let i = ps.length - 1; i >= 0; i--) { const p = ps[i]; p.age += dt; if (p.age > p.life) { ps.splice(i, 1); continue; } p.vy += 300 * dt; p.x += p.vx * dt; p.y += p.vy * dt; } },
    draw(c) { ps.forEach((p) => { c.globalAlpha = 1 - p.age / p.life; c.fillStyle = p.c; c.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); }); c.globalAlpha = 1; },
    clear() { ps.length = 0; },
  };
}
