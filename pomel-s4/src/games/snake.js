import { C, ctx2d, rr, slice, swipe, loop, particles, PAD_CROSS } from './common.js';
import { createSnake, N, DIRS } from './snake-core.js';

const S = 20;

export default {
  title: 'Le <b>Serpent</b>', kicker: 'Arcade · 7 Pomels par fruit', width: 400, height: 400,
  intro: 'Mange les tranches de pomelo, ne te mords pas la queue, évite les murs. Ça accélère.',
  controls: 'FLÈCHES · ZQSD · GLISSER · P POUR PAUSE', rewardText: '7 Pomels par fruit.', pad: PAD_CROSS,
  seeded: true, // la partie attend la graine du serveur avant de commencer (rejeu côté serveur)
  create(canvas, api) {
    const c = ctx2d(canvas);
    const fx = particles();
    let st, timer = 0, paused = false;
    // damier de fond : un seul tracé, préparé une fois
    const board = new Path2D();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if ((x + y) % 2) board.rect(x * S, y * S, S, S);
    // st : état de jeu (règles dans snake-core.js, rejouées par le serveur) + ce qui sert à l'affichage
    let g = null, queue = [], prev = null, t = 0, turns = 0;
    const reset = (seed = Math.floor(Math.random() * 2147483646) + 1) => { g = createSnake(seed); queue = []; prev = null; t = 0; turns = 0; st = g; };
    const KEYS = { ArrowUp: 0, z: 0, w: 0, ArrowRight: 1, d: 1, ArrowDown: 2, s: 2, ArrowLeft: 3, q: 3, a: 3 };
    const turn = (k) => {
      const d = KEYS[k];
      if (d == null) return;
      const last = queue.length ? queue[queue.length - 1] : g.dir;
      if (d === last || (d + 2) % 4 === last) return;
      if (queue.length < 3) { queue.push(d); turns++; }
    };
    const advance = () => {
      prev = g.body.map((b) => ({ x: b.x, y: b.y })); // positions d'avant, pour un déplacement fluide
      const r = g.advance(queue.length ? queue.shift() : null);
      if (r === 'dead') { die(); return; }
      if (r === 'eat') { const h = g.body[0]; api.score(g.score); fx.burst(h.x * S + S / 2, h.y * S + S / 2, 16); }
    };
    const die = () => { L.running = false; fx.burst(g.body[0].x * S + 10, g.body[0].y * S + 10, 30, [C.flesh, C.fleshDeep]); setTimeout(() => api.over(g.score), 450); };
    const step = (dt) => {
      if (paused || g.dead) return;
      t += dt; timer += dt; fx.step(dt);
      while (timer >= g.speed) { timer -= g.speed; advance(); if (g.dead) break; }
    };
    const draw = () => {
      c.fillStyle = C.bg; c.fillRect(0, 0, 400, 400);
      c.fillStyle = 'rgba(244,239,230,0.025)'; c.fill(board);
      if (!st) return;
      const pulse = 1 + Math.sin(t * 6) * 0.06;
      if (st.fruit.x >= 0) slice(c, st.fruit.x * S + S / 2, st.fruit.y * S + S / 2, 8.5 * pulse, t);
      const n = st.body.length;
      // entre deux cases, chaque anneau glisse de sa position d'avant à la nouvelle
      const a = st.dead || paused ? 1 : Math.min(1, timer / st.speed);
      const at = (i) => { const b = st.body[i], p = prev?.[i] || b; return { x: p.x + (b.x - p.x) * a, y: p.y + (b.y - p.y) * a }; };
      for (let i = n - 1; i >= 0; i--) {
        const b = at(i), k = i / Math.max(1, n - 1);
        c.fillStyle = i === 0 ? C.leaf : mix(C.leaf, '#2F6B3E', k);
        const pad = i === 0 ? 1 : 2 + k * 2;
        rr(c, b.x * S + pad, b.y * S + pad, S - pad * 2, S - pad * 2, 6); c.fill();
      }
      const h = at(0);
      c.fillStyle = C.bg;
      const dir = { x: DIRS[st.dir][0], y: DIRS[st.dir][1] };
      const ex = dir.y !== 0 ? [5, 15] : [dir.x > 0 ? 13 : 7, dir.x > 0 ? 13 : 7];
      const ey = dir.x !== 0 ? [5, 15] : [dir.y > 0 ? 13 : 7, dir.y > 0 ? 13 : 7];
      c.beginPath(); c.arc(h.x * S + ex[0], h.y * S + ey[0], 2.2, 0, 7); c.arc(h.x * S + ex[1], h.y * S + ey[1], 2.2, 0, 7); c.fill();
      fx.draw(c);
      if (paused) { c.fillStyle = 'rgba(10,18,14,.7)'; c.fillRect(0, 0, 400, 400); c.fillStyle = C.text; c.font = '600 18px "IBM Plex Mono", monospace'; c.textAlign = 'center'; c.fillText('PAUSE', 200, 205); }
    };
    const L = loop(step, draw);
    const off = swipe(canvas, (k) => L.running && !paused && turn(k), { live: true });
    reset();
    return {
      idle() { reset(); },
      // seed : graine donnée par le serveur au lancement (elle décide où tombent les fruits)
      start({ seed } = {}) { reset(seed || undefined); paused = false; timer = 0; fx.clear(); L.running = true; },
      key(e, down) { if (down && !paused) turn(e.key.length === 1 ? e.key.toLowerCase() : e.key); },
      pause() { paused = true; }, togglePause() { paused = !paused; },
      // pour la trace envoyée avec le score : temps de jeu réel (hors pause), cases parcourues, virages, cause de la fin
      trace() { return { played: Math.round(t * 10) / 10, steps: g.steps, turns, length: g.body.length, why: g.why }; },
      // relevé de la partie, rejoué par le serveur pour compter lui-même les fruits
      moves() { return { s: g.steps, m: g.moves }; },
      dispose() { L.stop(); off(); },
    };
  },
};

function mix(a, b, t) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`;
}
