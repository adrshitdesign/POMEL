// Sons du site : petits bruitages synthétisés (pas de fichiers), coupés par défaut.
import { prefs } from './prefs.js';
let ctx = null, master = null;
function ac() {
  if (!prefs().sound) return null;
  if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination); }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function note(f, t, d, type = 'sine', v = 0.12) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + d + 0.02);
}
const SEQ = {
  noel: [[659, 0, .16], [659, .22, .16], [659, .44, .34], [659, .88, .16], [659, 1.1, .16], [659, 1.32, .34], [659, 1.76, .16], [784, 1.98, .16], [523, 2.2, .24], [587, 2.53, .12], [659, 2.64, .8]].flatMap(([f, d, l]) => [[f * 2, d, l * 2.2, 'sine', 0.06], [f * 4, d, l, 'triangle', 0.02]]),
  coin: [[1318, 0, 0.09, 'square', 0.05], [1760, 0.07, 0.22, 'square', 0.05]],
  click: [[880, 0, 0.04, 'triangle', 0.05]],
  pop: [[520, 0, 0.06, 'sine', 0.09], [780, 0.04, 0.08, 'sine', 0.07]],
  notif: [[988, 0, 0.12, 'sine', 0.09], [1319, 0.12, 0.2, 'sine', 0.09]],
  error: [[220, 0, 0.14, 'sawtooth', 0.05], [180, 0.1, 0.18, 'sawtooth', 0.05]],
  win: [[784, 0, 0.1, 'triangle', 0.09], [988, 0.09, 0.1, 'triangle', 0.09], [1175, 0.18, 0.1, 'triangle', 0.09], [1568, 0.27, 0.3, 'triangle', 0.09]],
};
export function sfx(kind) {
  try { const c = ac(); if (!c) return; const t = c.currentTime + 0.01; (SEQ[kind] || []).forEach(([f, d, len, type, v]) => note(f, t + d, len, type, v)); } catch {}
}
