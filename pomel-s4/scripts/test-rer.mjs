// Simulation de RER Runner avec un bot « humain » : il voit un obstacle quand il entre à l'écran,
// réagit avec un délai (latence) et un tremblement de timing, et ne ramasse rien.
// Usage : node scripts/test-rer.mjs [parties] — sert à vérifier l'équilibrage.
import { createRun, PX, PHYS, TUNE } from '../src/games/rer-core.js';
if (process.env.TUNE) Object.assign(TUNE, JSON.parse(process.env.TUNE));

const mulberry = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const W = 720, DT = 1 / 60;

function play(seed, lat, jit, maxT = 900) {
  const R = mulberry(seed), noise = () => (R() + R() + R() - 1.5) * 2 * jit;
  const run = createRun({ rnd: mulberry(seed * 7 + 1), W });
  const st = run.st;
  const plan = new Map(); // obstacle → liste d'actions [temps, fn]
  const actions = [];
  while (!st.dead && st.t < maxT) {
    // repérage des nouveaux obstacles
    for (const o of st.obs) {
      if (plan.has(o) || o.x - st.dist > W) continue;
      plan.set(o, true);
      const seen = st.t + lat;
      const v = st.speed;
      const enter = (o.x - st.dist - (PX + 13)) / v, exit = (o.x + o.w - st.dist - (PX + 9)) / v; // secondes à partir de maintenant
      const at = (dt) => Math.max(seen, st.t + dt + noise());
      if (o.type === 'panneau') {
        actions.push([at(enter - 0.13), () => run.slide(true)], [Math.max(seen, st.t + exit + 0.12), () => run.slide(false)]);
      } else if (o.type === 'pigeon') {
        // rien à faire, sauf ne pas sauter
      } else {
        const mid = (enter + exit) / 2, hold = 0.5;
        actions.push([at(mid - PHYS.jumpV / PHYS.g), () => run.jump()], [at(mid + 0.05), () => run.release()]);
      }
    }
    actions.sort((a, b) => a[0] - b[0]);
    while (actions.length && actions[0][0] <= st.t) actions.shift()[1]();
    run.step(DT);
  }
  return { score: st.score, t: st.t, cleared: st.cleared };
}

const N = +process.argv[2] || 120;
const q = (a, p) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(p * a.length))];
console.log('latence  tremblement   score médian / p90 / max     durée médiane (s)   points/s');
for (const [lat, jit] of [[0, 0], [0.15, 0.03], [0.18, 0.04], [0.2, 0.05], [0.2, 0.06], [0.25, 0.08], [0.3, 0.1]]) {
  const r = Array.from({ length: N }, (_, i) => play(i + 1, lat, jit));
  const sc = r.map((x) => x.score), ts = r.map((x) => x.t);
  console.log(`${String(lat).padEnd(8)} ${String(jit).padEnd(13)} ${String(q(sc, .5)).padStart(6)} / ${String(q(sc, .9)).padStart(5)} / ${String(Math.max(...sc)).padStart(5)}      ${q(ts, .5).toFixed(1).padStart(8)}            ${(q(sc, .5) / Math.max(1, q(ts, .5))).toFixed(2)}`);
}
