import { C, ctx2d, rr, slice, swipe, loop, particles, DPAD4 } from './common.js';

const N = 20, S = 20;

export default {
  title: 'Le <b>Serpent</b>', kicker: 'Arcade · 5 Pomels par fruit', width: 400, height: 400,
  intro: 'Mange les tranches de pomelo, ne te mords pas la queue, évite les murs. Ça accélère.',
  controls: 'FLÈCHES · ZQSD · GLISSER · P POUR PAUSE', rewardText: '5 Pomels par fruit.', dpad: DPAD4,
  create(canvas, api) {
    const c = ctx2d(canvas);
    const fx = particles();
    let st, timer = 0, paused = false;
    // damier de fond : un seul tracé, préparé une fois
    const board = new Path2D();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if ((x + y) % 2) board.rect(x * S, y * S, S, S);
    const reset = () => {
      st = { body: [{ x: 8, y: 10 }, { x: 7, y: 10 }, { x: 6, y: 10 }], dir: { x: 1, y: 0 }, queue: [], fruit: null, score: 0, speed: 0.13, dead: false, t: 0, prev: null, steps: 0, turns: 0, why: null };
      place();
    };
    const place = () => {
      let p;
      do { p = { x: Math.floor(Math.random() * N), y: Math.floor(Math.random() * N) }; } while (st.body.some((b) => b.x === p.x && b.y === p.y));
      st.fruit = p;
    };
    const turn = (k) => {
      const d = { ArrowUp: [0, -1], z: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], q: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] }[k];
      if (!d) return;
      const last = st.queue.length ? st.queue[st.queue.length - 1] : st.dir;
      if (last.x === -d[0] && last.y === -d[1]) return;
      if (last.x === d[0] && last.y === d[1]) return;
      if (st.queue.length < 3) { st.queue.push({ x: d[0], y: d[1] }); st.turns++; }
    };
    const advance = () => {
      if (st.queue.length) st.dir = st.queue.shift();
      st.prev = st.body.map((b) => ({ x: b.x, y: b.y })); // positions d'avant, pour un déplacement fluide
      st.steps++;
      const h = st.body[0], n = { x: h.x + st.dir.x, y: h.y + st.dir.y };
      if (n.x < 0 || n.y < 0 || n.x >= N || n.y >= N || st.body.slice(0, -1).some((b) => b.x === n.x && b.y === n.y)) { st.why = n.x < 0 || n.y < 0 || n.x >= N || n.y >= N ? 'mur' : 'queue'; die(); return; }
      st.body.unshift(n);
      if (n.x === st.fruit.x && n.y === st.fruit.y) {
        st.score++; api.score(st.score); fx.burst(n.x * S + S / 2, n.y * S + S / 2, 16);
        st.speed = Math.max(0.055, 0.13 - st.score * 0.0028); place();
      } else st.body.pop();
    };
    const die = () => { st.dead = true; L.running = false; fx.burst(st.body[0].x * S + 10, st.body[0].y * S + 10, 30, [C.flesh, C.fleshDeep]); setTimeout(() => api.over(st.score), 450); };
    const step = (dt) => {
      if (paused || st.dead) return;
      st.t += dt; timer += dt; fx.step(dt);
      while (timer >= st.speed) { timer -= st.speed; advance(); if (st.dead) break; }
    };
    const draw = () => {
      c.fillStyle = C.bg; c.fillRect(0, 0, 400, 400);
      c.fillStyle = 'rgba(244,239,230,0.025)'; c.fill(board);
      if (!st) return;
      const pulse = 1 + Math.sin(st.t * 6) * 0.06;
      slice(c, st.fruit.x * S + S / 2, st.fruit.y * S + S / 2, 8.5 * pulse, st.t);
      const n = st.body.length;
      // entre deux cases, chaque anneau glisse de sa position d'avant à la nouvelle
      const a = st.dead || paused ? 1 : Math.min(1, timer / st.speed);
      const at = (i) => { const b = st.body[i], p = st.prev?.[i] || b; return { x: p.x + (b.x - p.x) * a, y: p.y + (b.y - p.y) * a }; };
      for (let i = n - 1; i >= 0; i--) {
        const b = at(i), k = i / Math.max(1, n - 1);
        c.fillStyle = i === 0 ? C.leaf : mix(C.leaf, '#2F6B3E', k);
        const pad = i === 0 ? 1 : 2 + k * 2;
        rr(c, b.x * S + pad, b.y * S + pad, S - pad * 2, S - pad * 2, 6); c.fill();
      }
      const h = at(0);
      c.fillStyle = C.bg;
      const ex = st.dir.y !== 0 ? [5, 15] : [st.dir.x > 0 ? 13 : 7, st.dir.x > 0 ? 13 : 7];
      const ey = st.dir.x !== 0 ? [5, 15] : [st.dir.y > 0 ? 13 : 7, st.dir.y > 0 ? 13 : 7];
      c.beginPath(); c.arc(h.x * S + ex[0], h.y * S + ey[0], 2.2, 0, 7); c.arc(h.x * S + ex[1], h.y * S + ey[1], 2.2, 0, 7); c.fill();
      fx.draw(c);
      if (paused) { c.fillStyle = 'rgba(10,18,14,.7)'; c.fillRect(0, 0, 400, 400); c.fillStyle = C.text; c.font = '600 18px "IBM Plex Mono", monospace'; c.textAlign = 'center'; c.fillText('PAUSE', 200, 205); }
    };
    const L = loop(step, draw);
    const off = swipe(canvas, (k) => L.running && !paused && turn(k), { live: true });
    reset();
    return {
      idle() { reset(); },
      start() { reset(); paused = false; timer = 0; fx.clear(); L.running = true; },
      key(e, down) { if (down && !paused) turn(e.key.length === 1 ? e.key.toLowerCase() : e.key); },
      pause() { paused = true; }, togglePause() { paused = !paused; },
      // pour la trace envoyée avec le score : temps de jeu réel (hors pause), cases parcourues, virages, cause de la fin
      trace() { return { played: Math.round(st.t * 10) / 10, steps: st.steps, turns: st.turns, length: st.body.length, why: st.why }; },
      dispose() { L.stop(); off(); },
    };
  },
};

function mix(a, b, t) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`;
}
