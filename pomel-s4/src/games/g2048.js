import { C, ctx2d, rr, loop, particles, swipe, PAD_CROSS } from './common.js';

const N = 4, W = 400, H = 400, G = 12, T = (W - G * (N + 1)) / N;
const TILE = {
  2: ['#1B2A21', '#F4EFE6'], 4: ['#223429', '#F4EFE6'], 8: ['#3B5A44', '#F4EFE6'], 16: ['#86D19A', '#0D1712'], 32: ['#C9C64A', '#0D1712'], 64: ['#F5CF4A', '#0D1712'],
  128: ['#FFB547', '#0D1712'], 256: ['#FF9F43', '#0D1712'], 512: ['#FF7C86', '#0D1712'], 1024: ['#E85566', '#F4EFE6'], 2048: ['#F6EBD3', '#0D1712'],
};

export default {
  title: '<b>2048</b>', kicker: 'Arcade · 8 Pomels pour 100 points', width: W, height: H,
  intro: 'Fais glisser les tuiles. Deux tuiles identiques fusionnent. Vise 2048 : la tuile Albédo.',
  controls: 'FLÈCHES · ZQSD · GLISSER', rewardText: '8 Pomels pour 100 points.', pad: PAD_CROSS,
  create(canvas, api) {
    const c = ctx2d(canvas);
    const fx = particles();
    let st, id = 0;
    const reset = () => { st = { tiles: [], score: 0, dead: false, anim: 0 }; add(); add(); };
    const at = (x, y) => st.tiles.find((t) => t.x === x && t.y === y && !t.gone);
    const add = () => {
      const free = [];
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!at(x, y)) free.push([x, y]);
      if (!free.length) return;
      const [x, y] = free[Math.floor(Math.random() * free.length)];
      st.tiles.push({ id: id++, x, y, px: x, py: y, v: Math.random() < 0.9 ? 2 : 4, born: 0 });
    };
    const move = (dir) => {
      if (st.dead) return;
      const [dx, dy] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[dir] || [];
      if (dx === undefined) return;
      st.tiles = st.tiles.filter((t) => !t.gone);
      st.tiles.forEach((t) => { t.px = t.x; t.py = t.y; t.merged = false; });
      let moved = false;
      const order = [...Array(N).keys()];
      const xs = dx > 0 ? order.slice().reverse() : order, ys = dy > 0 ? order.slice().reverse() : order;
      for (const y of ys) for (const x of xs) {
        const t = at(x, y); if (!t) continue;
        let nx = x, ny = y;
        while (true) {
          const tx = nx + dx, ty = ny + dy;
          if (tx < 0 || ty < 0 || tx >= N || ty >= N) break;
          const o = at(tx, ty);
          if (!o) { nx = tx; ny = ty; continue; }
          if (o.v === t.v && !o.merged && !t.merged) {
            o.v *= 2; o.merged = true; o.pop = 0; t.gone = true; t.x = tx; t.y = ty; st.score += o.v; moved = true;
            fx.burst(G + tx * (T + G) + T / 2, G + ty * (T + G) + T / 2, o.v >= 128 ? 16 : 6);
            break;
          }
          break;
        }
        if (!t.gone && (nx !== x || ny !== y)) { t.x = nx; t.y = ny; moved = true; }
      }
      if (moved) { st.anim = 0; add(); api.score(st.score); if (!canMove()) { st.dead = true; setTimeout(() => { L.running = false; api.over(st.score); }, 600); } }
    };
    const canMove = () => {
      const live = st.tiles.filter((t) => !t.gone);
      if (live.length < N * N) return true;
      return live.some((t) => [[1, 0], [0, 1]].some(([dx, dy]) => { const o = at(t.x + dx, t.y + dy); return o && o.v === t.v; }));
    };
    const step = (dt) => { st.anim = Math.min(1, st.anim + dt * 9); st.tiles.forEach((t) => { t.born = Math.min(1, t.born + dt * 6); if (t.pop !== undefined) t.pop = Math.min(1, t.pop + dt * 6); }); fx.step(dt); };
    const draw = () => {
      c.fillStyle = C.bg; c.fillRect(0, 0, W, H);
      if (!st) return;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { rr(c, G + x * (T + G), G + y * (T + G), T, T, 14); c.fillStyle = 'rgba(244,239,230,.04)'; c.fill(); }
      const e = 1 - Math.pow(1 - st.anim, 3);
      for (const t of st.tiles) {
        const x = t.px + (t.x - t.px) * e, y = t.py + (t.y - t.py) * e;
        if (t.gone && st.anim >= 1) continue;
        const [bg, fg] = TILE[t.v] || ['#F6EBD3', '#0D1712'];
        const s = t.born < 1 ? t.born : t.pop !== undefined && t.pop < 1 ? 1 + Math.sin(t.pop * Math.PI) * 0.12 : 1;
        const cx = G + x * (T + G) + T / 2, cy = G + y * (T + G) + T / 2, w = T * s;
        rr(c, cx - w / 2, cy - w / 2, w, w, 14); c.fillStyle = bg; c.fill();
        c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = `800 ${t.v >= 16384 ? 24 : t.v >= 1024 ? 30 : t.v >= 128 ? 36 : 42}px "Bricolage Grotesque", sans-serif`;
        c.fillText(String(t.v), cx, cy + 2);
      }
      c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      fx.draw(c);
    };
    const L = loop(step, draw);
    const off = swipe(canvas, (k) => L.running && move(k));
    const K = { z: 'ArrowUp', w: 'ArrowUp', s: 'ArrowDown', q: 'ArrowLeft', a: 'ArrowLeft', d: 'ArrowRight' };
    reset();
    return {
      idle() { reset(); },
      start() { reset(); fx.clear(); L.running = true; },
      key(e, down) { if (down) move(K[e.key.toLowerCase?.()] || e.key); },
      dispose() { L.stop(); off(); },
    };
  },
};
