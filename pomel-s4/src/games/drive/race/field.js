// Course en direct : le peloton. Sans Three.js. Chaque voiture est décrite dans le repère du circuit : s (avancée en points
// de piste depuis la ligne), off (écart latéral), v, voff, yaw. Les pilotes du jeu sont calculés par un seul joueur (le
// « meneur ») et envoyés aux autres ; les collègues arrivent par le réseau, et on prolonge leur trajectoire entre deux messages.
import { bump, HWC, AX } from '../chase/brain.js';
export const SIZE = 6, LAPS = 1; // voitures sur la grille, tours
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Grille : deux colonnes, la place 0 devant
export const gridSlot = (k, ds) => ({ s: -(6 + k * 7) / ds, off: k % 2 ? -2.6 : 2.6 });

export function profile(track) {
  const { P, T, NR } = track, N = P.length, ds = track.length / N;
  const curv = P.map((_, i) => { const a = T[(i - 6 + N) % N], b = T[(i + 6) % N]; return Math.abs(wrap(Math.atan2(b.x, b.z) - Math.atan2(a.x, a.z))) / (12 * ds); });
  const k = P.map((_, i) => { const a = NR[(i - 5 + N) % N], b = NR[(i + 5) % N]; return ((b.x - a.x) * T[i].x + (b.z - a.z) * T[i].z) / (10 * ds); }); // > 0 : l'extérieur du virage est du côté des écarts positifs
  const vc = curv.map((c) => Math.min(56, Math.sqrt(9.81 / Math.max(c, 1e-4))));
  for (let q = 0; q < 2; q++) for (let i = N - 1; i >= 0; i--) vc[i] = Math.min(vc[i], Math.sqrt(vc[(i + 1) % N] ** 2 + 2 * 7 * ds));
  const line = k.map((_, i) => { let m = 0; for (let q = -14; q <= 14; q++) m += k[(i + q + N) % N] / 29; return clamp(-m * 190, -3.6, 3.6); }); // la corde
  return { N, ds, vc, k, line };
}
const accel = (v) => Math.max(0.4, 4.3 * (1 - v / 60)); // reprise d'une voiture du jeu
// Temps mis pour finir avec l'allure f : sert à régler chaque pilote sur le temps voulu
function lapTime(F, f, s0) { let s = s0, v = 0, t = 0; while (s < LAPS * F.N && t < 200) { const i = ((Math.floor(s) % F.N) + F.N) % F.N; v += clamp(F.vc[i] * f - v, -9 / 60, accel(v) * f / 60); s += v / 60 / F.ds; t += 1 / 60; } return t; }
export function pace(F, time, s0) { let a = 0.35, b = 1.6; for (let q = 0; q < 14; q++) { const m = (a + b) / 2; if (lapTime(F, m, s0) > time) a = m; else b = m; } return (a + b) / 2; }

// list : [{ u, kind: 'me' | 'peer' | 'bot', slot, time (pilotes du jeu : temps visé), … }]
export function createField(track, list, { rnd = Math.random } = {}) {
  const { P, T, NR } = track, F = profile(track), { N, ds } = F, END = LAPS * N;
  const pose = (a) => { const f0 = Math.floor(a.s), i = ((f0 % N) + N) % N, j = (i + 1) % N, f = a.s - f0, n = NR[i]; a.x = P[i].x + (P[j].x - P[i].x) * f + n.x * a.off; a.z = P[i].z + (P[j].z - P[i].z) * f + n.z * a.off; a.idx = i; a.head = Math.atan2(T[i].x, T[i].z) + (a.yaw || 0); return a; };
  const cars = list.map((c) => { const g = gridSlot(c.slot, ds); return pose({ ...c, s: g.s, off: g.off, v: 0, voff: 0, yaw: 0, spin: 0, fin: 0, gone: false, net: null, f: c.kind === 'bot' ? pace(F, c.time, g.s) : 0, bias: (rnd() - 0.5) * 1.6, go: rnd() * 0.35, wob: rnd() * 9 }); });
  const me = cars.find((c) => c.kind === 'me') || null;
  const R = { cars, me, N, ds, END, t: 0, draft: 0, hits: 0, wet: 0 };

  function drive(a, dt) {
    const i = a.idx, humans = cars.filter((c) => c.kind !== 'bot' && !c.gone), lead = Math.max(...humans.map((c) => c.s), -1e9);
    // allure : réglée sur le temps visé, un peu plus vive quand il est loin derrière les joueurs, un peu moins quand il est loin devant
    const f = a.f * (1 + (humans.length ? clamp(((lead - a.s) * ds) / 1400, -0.05, 0.05) : 0)), slow = a.stun > 0 ? 0.5 : 1;
    let v = a.fin ? Math.min(F.vc[i] * 0.55, 24) : F.vc[i] * f * slow * (R.wet ? 0.965 : 1), off = clamp(F.line[i] + a.bias + Math.sin(R.t * 0.5 + a.wob) * 0.5, -5, 5);
    if (R.t < 2.5 + a.go) off = gridSlot(a.slot, ds).off; // départ : chacun dans sa file
    if (R.aim) [off, v] = R.aim(a, off, v); // Course aux Pomelos : cagettes, pièges, barrage (items.js)
    for (const c of cars) {
      if (c === a || c.gone) continue;
      const gap = (c.s - a.s) * ds, d = a.off - c.off;
      if (gap > 0 && gap < 6 + (a.v - c.v) * 1.6 + 5 && Math.abs(off - c.off) < 2.3) { const side = Math.abs(d) > 0.5 ? Math.sign(d) : c.off > 0 ? -1 : 1; off = clamp(c.off + side * 2.7, -HWC, HWC); if (gap < 5.4 && Math.abs(d) < 1.95) v = Math.min(v, Math.max(0, c.v - 0.6)); }
      else if (Math.abs(gap) < 4.8 && Math.abs(d) < 2.5) off = clamp(a.off + (Math.sign(d) || (a.slot % 2 ? 1 : -1)) * 1.2, -HWC, HWC); // côte à côte : on se laisse la place
    }
    a.stun = Math.max(0, (a.stun || 0) - dt);
    if (R.t < a.go) v = 0;
    a.v = Math.max(0, a.v + clamp(v - a.v, -9.5 * dt, accel(a.v) * a.f * dt));
    const wo = clamp((clamp(off, -HWC, HWC) - a.off) * 1.5, -1, 1) * Math.min(4.6, a.v * 0.2);
    a.voff += clamp(wo - a.voff, -11 * dt, 11 * dt);
  }
  // Deux pilotes du jeu ne se traversent jamais : ils s'écartent, et celui de derrière lève le pied
  function touch(dt) {
    for (const a of cars) for (const c of cars) {
      if (a.kind !== 'bot' || a === c || c === me || a.gone || c.gone || (c.kind === 'bot' && c.u > a.u)) continue;
      const gap = (c.s - a.s) * ds, d = a.off - c.off, lon = 4.9 - Math.abs(gap), lat = 1.95 - Math.abs(d); if (lon <= 0 || lat <= 0) continue;
      const both = c.kind === 'bot';
      if (lat < lon * 0.8) { const k = Math.min(lat, 3.5 * dt) * (Math.sign(d) || 1), room = (x) => Math.abs(x) < HWC - 0.02; a.off = clamp(a.off + (both && room(c.off - k) ? k / 2 : k), -HWC, HWC); if (both) c.off = clamp(c.off - (room(a.off) ? k / 2 : k), -HWC, HWC); }
      const back = gap > 0 ? a : c, front = back === a ? c : a; if (back.kind === 'bot') { back.v = Math.min(back.v, Math.max(0, front.v - 1.2)); if (lon < lat) back.s -= Math.min(lon, 4 * dt) / ds; }
    }
  }
  // o : le joueur, comme dans chase/brain.js. own : je calcule les pilotes du jeu. t : temps de course (s)
  R.step = (dt, t, o, own) => {
    const ev = []; R.t = t;
    if (o && me) { { const p = P[o.idx], d = T[o.idx]; me.s = o.prog + ((o.x - p.x) * d.x + (o.z - p.z) * d.z) / ds; } me.off = o.off; me.v = o.vx * T[o.idx].x + o.vz * T[o.idx].z; me.voff = o.vx * NR[o.idx].x + o.vz * NR[o.idx].z; me.x = o.x; me.z = o.z; me.head = o.head; me.idx = o.idx; me.yaw = wrap(o.head - Math.atan2(T[o.idx].x, T[o.idx].z)); }
    R.draft = 0;
    if (own) touch(dt);
    for (const a of cars) {
      if (a === me || a.gone) continue;
      if (a.kind === 'bot' && own) drive(a, dt);
      a.spin *= Math.exp(-2.6 * dt);
      if (a.kind === 'bot' && own) a.yaw = Math.atan2(a.voff, Math.max(6, a.v)) + a.spin;
      a.s += (a.v * dt) / (ds * Math.max(0.7, 1 + F.k[a.idx] * a.off)); a.off = clamp(a.off + a.voff * dt, -HWC, HWC);
      if (!(a.kind === 'bot' && own) && a.net) { // reçu : on rejoint en douceur l'endroit où il doit être maintenant
        const n = a.net, late = clamp(t - n.t, 0, 1.2), s = n.s + (n.v * late) / ds, far = Math.abs(s - a.s) * ds > 14, k = far ? 1 : 1 - Math.exp(-7 * dt);
        a.s += (s - a.s) * k; a.off += (clamp(n.off + n.voff * late, -HWC, HWC) - a.off) * k; a.v += (n.v - a.v) * (1 - Math.exp(-10 * dt)); a.voff += (n.voff - a.voff) * (1 - Math.exp(-10 * dt)); a.yaw += wrap(n.yaw - a.yaw) * (1 - Math.exp(-10 * dt));
      }
      if (!a.fin && a.s >= END && a.kind === 'bot' && own) a.fin = t;
      pose(a);
      if (!o || !me) continue;
      const dx = a.x - o.x, dz = a.z - o.z, dist = Math.hypot(dx, dz);
      // aspiration : juste derrière une voiture, on fend moins d'air
      if (dist > 4 && dist < 24 && me.v > 18) { const fx = Math.sin(o.head), fz = Math.cos(o.head), fw = dx * fx + dz * fz, sd = Math.abs(dx * fz - dz * fx); if (fw > 3 && sd < 1.9) R.draft = Math.max(R.draft, 1 - Math.max(0, fw - 9) / 15); }
      if (dist < 6) {
        const fx = Math.sin(a.head), fz = Math.cos(a.head), px = Math.sin(o.head), pz = Math.cos(o.head), n = NR[a.idx], avx = fx * a.v, avz = fz * a.v;
        for (const e of [1, -1]) for (const f of [1, -1]) {
          o.cx = px * AX * e; o.cz = pz * AX * e;
          const h = bump(o, a.x + fx * AX * f, a.z + fz * AX * f, avx, avz, 0.5); if (!h) continue;
          const side = -(h.nx * n.x + h.nz * n.z), fore = -(h.nx * fx + h.nz * fz);
          if (a.kind === 'bot') { a.off = clamp(a.off + side * h.pen * 0.5, -HWC, HWC); a.voff += side * h.vn * 0.5; a.v = Math.max(0, a.v + fore * h.vn * 0.55); a.s += (fore * h.pen * 0.5) / ds; }
          if (h.vn > 1.2) { o.yaw = (o.yaw || 0) + clamp((o.cx * h.nz - o.cz * h.nx) * -h.vn * 0.03, -0.45, 0.45); if (!(a.cool > 0)) { a.cool = 0.6; R.hits++; a.spin += side * Math.min(0.3, h.vn * 0.03); if (h.vn > 8) a.stun = 0.8; ev.push({ type: 'hit', v: h.vn, x: a.x + fx * f, z: a.z + fz * f }); } }
        }
      }
      a.cool = Math.max(0, (a.cool || 0) - dt);
    }
    return ev;
  };
  // réseau : une ligne par voiture
  const r2 = (x) => Math.round(x * 100) / 100;
  R.pack = (a) => [a.u, r2(a.s), r2(a.off), r2(a.v), r2(a.voff), r2(wrap(a.yaw || 0)), a.fin ? r2(a.fin) : 0];
  R.unpack = (row, t) => {
    const a = cars.find((c) => c.u === row?.[0]); if (!a || a === me || !row.slice(1).every(Number.isFinite)) return;
    const [, s, off, v, voff, yaw, fin] = row; if (a.net && a.net.t > t) return; // message arrivé dans le désordre
    a.net = { s: clamp(s, -80, END + N), off, v: clamp(v, -20, 90), voff: clamp(voff, -30, 30), yaw, t }; if (fin && !a.fin) a.fin = fin; a.seen = performance.now();
  };
  // ordre de la course : les arrivés d'abord, puis la distance
  R.order = () => cars.filter((c) => !c.gone || c.fin).sort((a, b) => (a.fin && b.fin ? a.fin - b.fin : a.fin ? -1 : b.fin ? 1 : b.s - a.s));
  R.place = (u) => R.order().findIndex((c) => c.u === u) + 1;
  return R;
}

// Points : la place, les collègues battus, et le temps (medals : [['or', s], …] du circuit)
export const PLACE = [6000, 4800, 3800, 3000, 2300, 1700];
export function racePoints({ place, beaten, time, gold, bronze }) {
  const clock = Math.round(3000 * clamp((bronze * 1.15 - time) / (bronze * 1.15 - gold * 0.97), 0, 1));
  return { place: PLACE[place - 1] || 1200, duel: Math.min(5, beaten) * 600, clock, total: (PLACE[place - 1] || 1200) + Math.min(5, beaten) * 600 + clock };
}
