import { C, ctx2d, rr, loop, particles, swipe } from './common.js';
import { icon } from '../lib/icons.js';

const COLS = 10, ROWS = 20, S = 24, BW = COLS * S, W = BW + 130, H = ROWS * S;
const SHAPES = {
  I: [[0, 1], [1, 1], [2, 1], [3, 1]], O: [[1, 0], [2, 0], [1, 1], [2, 1]], T: [[1, 0], [0, 1], [1, 1], [2, 1]],
  S: [[1, 0], [2, 0], [0, 1], [1, 1]], Z: [[0, 0], [1, 0], [1, 1], [2, 1]], J: [[0, 0], [0, 1], [1, 1], [2, 1]], L: [[2, 0], [0, 1], [1, 1], [2, 1]],
};
const COLORS = { I: '#9DB6FF', O: '#F5CF4A', T: '#C9A6D9', S: '#86D19A', Z: '#FF7C86', J: '#3FB59D', L: '#FF9F43' };
const LINE_SCORE = [0, 100, 300, 500, 800];

export default {
  title: '<b>Tetris</b>', kicker: 'Arcade · par ligne', width: W, height: H,
  intro: 'Complète des lignes. Plus tu en fais d’un coup, mieux c’est. Ça accélère tous les 10 lignes.',
  controls: '← → BOUGER · ↑ TOURNER · ↓ DESCENDRE · ESPACE : CHUTE · GLISSER', rewardText: '12 Pomels par ligne.',
  dpad: `<button data-k="ArrowLeft" aria-label="Gauche">${icon('back')}</button><button data-k="ArrowUp" aria-label="Tourner">${icon('refresh')}</button><button data-k="ArrowRight" aria-label="Droite">${icon('arrow')}</button>
    <button data-k="ArrowDown" aria-label="Descendre">${icon('chevron').replace('<svg', '<svg style="transform:rotate(90deg)"')}</button><button data-k=" " aria-label="Chute" style="grid-column:span 2">${icon('down')}</button>`,
  create(canvas, api) {
    const c = ctx2d(canvas);
    const fx = particles();
    let st, paused = false;
    const bag = [];
    const nextType = () => { if (!bag.length) bag.push(...Object.keys(SHAPES).sort(() => Math.random() - 0.5)); return bag.pop(); };
    const reset = () => {
      bag.length = 0;
      st = { grid: Array.from({ length: ROWS }, () => Array(COLS).fill(null)), cur: null, next: nextType(), lines: 0, points: 0, drop: 0, dead: false, flash: [], flashT: 0, lock: 0 };
      spawn();
    };
    const cells = (p) => p.cells.map(([x, y]) => [x + p.x, y + p.y]);
    const fits = (p) => cells(p).every(([x, y]) => x >= 0 && x < COLS && y < ROWS && (y < 0 || !st.grid[y][x]));
    const spawn = () => {
      const t = st.next; st.next = nextType();
      st.cur = { t, cells: SHAPES[t].map((a) => a.slice()), x: 3, y: t === 'I' ? -1 : 0 };
      if (!fits(st.cur)) die();
    };
    const rotate = () => {
      const p = st.cur; if (p.t === 'O') return;
      const size = p.t === 'I' ? 4 : 3;
      const rot = { ...p, cells: p.cells.map(([x, y]) => [size - 1 - y, x]) };
      for (const k of [0, -1, 1, -2, 2]) { const q = { ...rot, x: p.x + k }; if (fits(q)) { st.cur = q; return; } }
    };
    const move = (dx, dy) => { const q = { ...st.cur, x: st.cur.x + dx, y: st.cur.y + dy }; if (fits(q)) { st.cur = q; return true; } return false; };
    const lock = () => {
      for (const [x, y] of cells(st.cur)) { if (y < 0) return die(); st.grid[y][x] = st.cur.t; }
      const full = st.grid.map((r, i) => (r.every(Boolean) ? i : -1)).filter((i) => i >= 0);
      if (full.length) {
        full.forEach((y) => fx.burst(BW / 2, y * S + S / 2, 10));
        st.grid = st.grid.filter((r) => !r.every(Boolean));
        while (st.grid.length < ROWS) st.grid.unshift(Array(COLS).fill(null));
        st.lines += full.length; st.points += LINE_SCORE[full.length] * (1 + Math.floor(st.lines / 10));
        api.score(st.lines);
      }
      spawn();
    };
    const hard = () => { let n = 0; while (move(0, 1)) n++; lock(); };
    const level = () => Math.floor(st.lines / 10);
    const step = (dt) => {
      if (paused || st.dead) { fx.step(dt); return; }
      fx.step(dt);
      st.drop += dt;
      const speed = Math.max(0.06, 0.75 - level() * 0.065);
      if (st.drop >= speed) { st.drop = 0; if (!move(0, 1)) lock(); }
    };
    const die = () => { st.dead = true; L.running = false; setTimeout(() => api.over(st.lines), 400); };
    const block = (x, y, col, ghost = false) => {
      if (ghost) { rr(c, x + 2, y + 2, S - 4, S - 4, 5); c.strokeStyle = col; c.globalAlpha = 0.35; c.lineWidth = 1.5; c.stroke(); c.globalAlpha = 1; return; }
      rr(c, x + 1, y + 1, S - 2, S - 2, 6); c.fillStyle = col; c.fill();
      c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(x + 5, y + 4, S - 12, 3);
    };
    const draw = () => {
      c.fillStyle = C.bg; c.fillRect(0, 0, W, H);
      if (!st) return;
      c.strokeStyle = 'rgba(244,239,230,.04)'; c.lineWidth = 1;
      for (let x = 0; x <= COLS; x++) { c.beginPath(); c.moveTo(x * S, 0); c.lineTo(x * S, H); c.stroke(); }
      for (let y = 0; y <= ROWS; y++) { c.beginPath(); c.moveTo(0, y * S); c.lineTo(BW, y * S); c.stroke(); }
      st.grid.forEach((r, y) => r.forEach((t, x) => t && block(x * S, y * S, COLORS[t])));
      if (st.cur && !st.dead) {
        const g = { ...st.cur }; while (fits({ ...g, y: g.y + 1 })) g.y++;
        cells(g).forEach(([x, y]) => y >= 0 && block(x * S, y * S, COLORS[g.t], true));
        cells(st.cur).forEach(([x, y]) => y >= 0 && block(x * S, y * S, COLORS[st.cur.t]));
      }
      fx.draw(c);
      // panneau
      c.fillStyle = C.surface; c.fillRect(BW, 0, W - BW, H);
      c.fillStyle = C.muted; c.font = '500 10px "IBM Plex Mono", monospace';
      c.fillText('SUIVANTE', BW + 16, 26);
      SHAPES[st.next].forEach(([x, y]) => block(BW + 18 + x * 22, 40 + y * 22, COLORS[st.next]));
      [['LIGNES', st.lines], ['NIVEAU', level() + 1], ['POINTS', st.points]].forEach(([l, v], i) => {
        c.fillStyle = C.muted; c.font = '500 10px "IBM Plex Mono", monospace'; c.fillText(l, BW + 16, 140 + i * 58);
        c.fillStyle = C.text; c.font = '800 24px "Bricolage Grotesque", sans-serif'; c.fillText(String(v), BW + 16, 166 + i * 58);
      });
      if (paused) { c.fillStyle = 'rgba(10,18,14,.7)'; c.fillRect(0, 0, W, H); c.fillStyle = C.text; c.textAlign = 'center'; c.font = '600 18px "IBM Plex Mono", monospace'; c.fillText('PAUSE', BW / 2, H / 2); c.textAlign = 'left'; }
    };
    const L = loop(step, draw);
    const act = (k) => {
      if (!L.running || paused || !st.cur) return;
      if (k === 'ArrowLeft' || k === 'q' || k === 'a') move(-1, 0);
      else if (k === 'ArrowRight' || k === 'd') move(1, 0);
      else if (k === 'ArrowDown' || k === 's') { if (!move(0, 1)) lock(); st.drop = 0; }
      else if (k === 'ArrowUp' || k === 'z' || k === 'w' || k === 'x') rotate();
      else if (k === ' ') hard();
    };
    const off = swipe(canvas, (k) => act(k === 'ArrowDown' ? ' ' : k === 'ArrowUp' ? 'ArrowUp' : k), { tap: () => act('ArrowUp') });
    reset();
    return {
      idle() { reset(); },
      start() { reset(); paused = false; fx.clear(); L.running = true; },
      key(e, down) { if (down) act(e.key.length === 1 && e.key !== ' ' ? e.key.toLowerCase() : e.key); },
      pause() { paused = true; }, togglePause() { paused = !paused; },
      dispose() { L.stop(); off(); },
    };
  },
};
