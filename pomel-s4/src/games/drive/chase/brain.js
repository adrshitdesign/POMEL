// Poursuite : la Brigade des Contrôleurs. Sans Three.js : le jeu et les tests s'en servent.
// Les voitures de service roulent le long du circuit (avancée s en points de piste + écart latéral), rattrapent, doublent,
// poussent et bouchent. Des barrages apparaissent devant, toujours avec un passage. La jauge « contrôle » monte quand on se
// laisse coincer ou percuter ; pleine, c'est l'amende. Au bout de 150 s, fin de service : la Brigade rentre au dépôt.
export const SERVICE = 150, LEVELS = 5, LEVEL_S = 22; // fin de service (s), niveaux, durée d'un niveau
const HWC = 6.6, R = 0.98, AX = 1.3; // écart latéral possible, rayon et demi-entraxe des deux cercles d'une voiture
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createChase(track, { grip = 1, rnd = Math.random } = {}) {
  const { P, T, NR } = track, N = P.length, ds = track.length / N;
  // vitesse tenable en chaque point (virages, puis freinage en remontant la piste)
  const curv = P.map((_, i) => { const a = T[(i - 6 + N) % N], b = T[(i + 6) % N]; return wrap(Math.atan2(b.x, b.z) - Math.atan2(a.x, a.z)) / (12 * ds); });
  const vc = curv.map((k) => Math.min(58, Math.sqrt(0.92 * grip * 9.81 / Math.max(Math.abs(k), 1e-4))));
  for (let q = 0; q < 2; q++) for (let i = N - 1; i >= 0; i--) vc[i] = Math.min(vc[i], Math.sqrt(vc[(i + 1) % N] ** 2 + 2 * 6.5 * ds));
  const at = (s) => ((Math.floor(s) % N) + N) % N;
  const pose = (a) => { // position monde d'une voiture de la Brigade
    const i = at(a.s), j = (i + 1) % N, f = a.s - Math.floor(a.s), n = NR[i];
    a.x = P[i].x + (P[j].x - P[i].x) * f + n.x * a.off; a.z = P[i].z + (P[j].z - P[i].z) * f + n.z * a.off; a.idx = i;
    a.head = Math.atan2(T[i].x, T[i].z) + (a.yaw || 0); return a;
  };
  const s = { t: 0, level: 1, heat: 0, score: 0, meter: 0, cars: [], blocks: [], passed: 0, lost: 0, hits: 0, closest: 99, over: null, dist: 0, maxProg: 0, nextBlock: 20, nextCar: 2.5, id: 0, wet: 0 };
  const want = () => Math.min(5, s.level + (s.t > 14 ? 1 : 0));
  const spawn = (prog, gap) => { const a = pose({ id: ++s.id, s: prog - gap / ds, off: (rnd() - 0.5) * 7, v: 22, voff: 0, yaw: 0, slot: s.id % 3, stun: 0, ram: 0, seen: false }); s.cars.push(a); return a; };

  // Barrage : deux voitures de service en travers, un passage, un contrôleur qui s'écarte en sautant
  function block(prog) {
    let best = null; // le bout de piste le plus droit entre 190 et 300 m devant
    for (let m = 190; m < 300; m += 6) { const c = Math.max(...[-24, -12, 0, 12].map((x) => Math.abs(curv[at(prog + (m + x) / ds)]))); if (!best || c < best.c) best = { c, sp: prog + m / ds }; }
    const w = s.level >= 4 ? 5 : 5.6, side = Math.floor(rnd() * 3) - 1, gap = side * (7.5 - w / 2); // largeur et centre du passage
    const parked = [];
    const put = (from, to) => { const n = Math.round((to - from) / 4.8); for (let k = 0; k < n; k++) parked.push({ off: from + (k + 0.5) * ((to - from) / n), rot: Math.PI / 2 * (rnd() < 0.5 ? 1 : -1) + (rnd() - 0.5) * 0.24, dx: 0, dz: 0, vx: 0, vz: 0, w: 0, spin: 0, hit: false }); };
    if (gap - w / 2 > -4) put(-7.4, gap - w / 2); if (gap + w / 2 < 4) put(gap + w / 2, 7.4);
    const i = at(best.sp), b = { id: ++s.id, s: Math.floor(best.sp), idx: i, gap, w, side, parked, jump: 0, done: false, touched: false };
    for (const c of parked) { c.x = P[i].x + NR[i].x * c.off; c.z = P[i].z + NR[i].z * c.off; c.head = Math.atan2(T[i].x, T[i].z) + c.rot; }
    s.blocks.push(b); return b;
  }

  // Choc entre deux cercles : écarte le joueur et renvoie la vitesse d'impact
  function bump(o, x, z, vx, vz, mass) {
    const dx = o.x + o.cx - x, dz = o.z + o.cz - z, d = Math.hypot(dx, dz) || 0.01, pen = 2 * R - d;
    if (pen <= 0) return null;
    const nx = dx / d, nz = dz / d, vn = (o.vx - vx) * nx + (o.vz - vz) * nz;
    o.x += nx * pen * mass; o.z += nz * pen * mass;
    if (vn < 0) { const j = -vn * 1.25 * mass; o.vx += nx * j; o.vz += nz * j; }
    return { nx, nz, pen, vn: Math.max(0, -vn) };
  }

  // o : { x, z, vx, vz, head, idx, prog, off } — le joueur ; x, z, vx, vz, yaw sont modifiés par les chocs. Renvoie les évènements.
  s.step = (dt, o) => {
    const ev = [];
    if (s.over) return ev;
    s.t += dt;
    const sp = Math.hypot(o.vx, o.vz), along = o.vx * T[o.idx].x + o.vz * T[o.idx].z;
    const lv = Math.min(LEVELS, 1 + Math.floor(s.t / LEVEL_S)); if (lv > s.level) { s.level = lv; ev.push({ type: 'level', level: lv }); }
    // points : mètres nouveaux × niveau
    if (o.prog > s.maxProg) { const m = (o.prog - s.maxProg) * ds; s.maxProg = o.prog; s.dist += m; s.score += m * (1 + (s.level - 1) * 0.25) * (0.6 + Math.min(1, sp / 32) * 0.8); }
    // renforts : ils arrivent toujours de derrière, hors de vue
    s.nextCar -= dt;
    if (s.cars.length < want() && s.nextCar <= 0) { spawn(o.prog, 85); s.nextCar = s.cars.length < 2 ? 5 : 3.5; ev.push({ type: 'join' }); }
    if (s.t > s.nextBlock && s.blocks.length < 2 && s.t < SERVICE - 10) { const b = block(o.prog); s.nextBlock = s.t + 19 - s.level * 1.6; ev.push({ type: 'block', side: b.side, block: b }); }

    let near = 0, close = 99;
    const drag = 1 - s.wet * 0.1;
    for (const a of s.cars) {
      const i = at(a.s), gapM = (o.prog - a.s) * ds + (o.fore || 0); // > 0 : le joueur est devant
      a.stun = Math.max(0, a.stun - dt); a.ram = Math.max(0, a.ram - dt);
      const dist = Math.hypot(a.x - o.x, a.z - o.z); close = Math.min(close, dist);
      // vitesse : un peu moins vite que la piste ne le permet, mieux à chaque niveau ; ils se défoncent quand ils sont loin
      const skill = 0.7 + s.level * 0.045, boost = clamp((gapM - 16) / 130, 0, 0.42);
      let v = Math.min(vc[i] * (skill + boost) * drag, 40 + s.level * 2.5 + Math.max(0, gapM - 20) * 0.3);
      // vagues : chacun fonce au contact quelques secondes, puis souffle à distance
      a.wave = (a.wave ?? 3 + rnd() * 3) - dt; if (a.wave <= 0) { a.att = !a.att; a.wave = a.att ? 6 + s.level + rnd() * 3 : 6 - s.level * 0.6 + rnd() * 3; }
      if (a.stun <= 0 && gapM > 0 && gapM < 90) { if (a.att || sp < 9) v = Math.max(v, Math.min(vc[i] * 1.24 * drag, sp + clamp((gapM - 5) * 0.35, 1, 8 + s.level))); else if (gapM < 26) v = Math.min(v, sp - 1); }
      if (sp < 9 && gapM > -2) v = Math.min(v, sp * 0.8 + Math.sqrt(14 * Math.max(0, gapM - 1))); // joueur presque arrêté : ils s'arrêtent à sa hauteur
      let off = a.off;
      if (gapM > 7) { // derrière : chacun choisit son côté, puis se place dans le dos du joueur
        const lane = [0, 2.6, -2.6][a.slot]; off = clamp(o.off + (gapM < 28 ? lane : lane * 1.4), -HWC, HWC);
        if (gapM < 11 && Math.abs(a.off - o.off) < 2) v = Math.min(v, sp + 3.2); // il pousse, mais ne traverse pas
      } else if (gapM > -6) { // à côté : il serre, puis donne un coup de volant
        v = Math.min(v, sp + (gapM > 0 ? 3 : 0.6)); off = a.ram > 0 ? a.off + Math.sign(a.off - o.off || 1) * 1.5 : o.off;
      } else { v = Math.min(v, sp < 9 && gapM > -30 ? sp * 0.5 : Math.max(s.level >= 3 ? 7 : 11, sp * (s.level >= 3 ? 0.84 : 0.93))); off = o.off; } // devant : il ralentit et bouche
      for (const b of s.blocks) { const m = (b.s - a.s) * ds; if (m > -8 && m < 55) { off = b.gap + clamp(off - b.gap, -0.8, 0.8); if (m > 0) v = Math.min(v, 26 + m * 0.2); } } // eux aussi passent par le trou
      for (const c of s.cars) if (c !== a && Math.abs(c.s - a.s) * ds < 5.6) { const d = a.off - c.off; if (Math.abs(d) < 2.4) { off += (d || (a.id > c.id ? 1 : -1)) > 0 ? 1.8 : -1.8; if (c.s > a.s) v = Math.min(v, c.v - 0.8); } }
      if (a.stun > 0) v = Math.min(v, 9);
      a.v += clamp(v - a.v, -11 * dt, (a.v < 15 ? 8 : 5.4) * dt); a.v = Math.max(0, a.v);
      const wo = clamp((clamp(off, -HWC, HWC) - a.off) * 1.7, -1, 1) * Math.min(5.2, 1 + a.v * 0.24);
      a.voff += clamp(wo - a.voff, -14 * dt, 14 * dt); a.off = clamp(a.off + a.voff * dt, -HWC, HWC);
      a.s += (a.v * dt) / (ds * Math.max(0.6, 1 - curv[i] * a.off * -1)); // dans la corde, la piste est plus courte
      a.spin = (a.spin || 0) * Math.exp(-2.5 * dt); a.yaw = Math.atan2(a.voff, Math.max(5, a.v)) + a.spin; pose(a);
      // chocs avec le joueur (deux cercles par voiture)
      if (dist < 6) {
        const fx = Math.sin(a.head), fz = Math.cos(a.head), px = Math.sin(o.head), pz = Math.cos(o.head), avx = fx * a.v + NR[i].x * a.voff * 0.7, avz = fz * a.v + NR[i].z * a.voff * 0.7;
        for (const e of [1, -1]) for (const f of [1, -1]) {
          o.cx = px * AX * e; o.cz = pz * AX * e;
          const h = bump(o, a.x + fx * AX * f, a.z + fz * AX * f, avx, avz, 0.5);
          if (!h) continue;
          const side = -(h.nx * NR[i].x + h.nz * NR[i].z), fore = -(h.nx * fx + h.nz * fz);
          a.off = clamp(a.off + side * h.pen * 0.5, -HWC, HWC); a.voff += side * h.vn * 0.5; a.v = Math.max(0, a.v + fore * h.vn * 0.6); a.s += (fore * h.pen * 0.5) / ds;
          if (h.vn > 1.2) {
            o.yaw = (o.yaw || 0) + clamp((o.cx * h.nz - o.cz * h.nx) * -h.vn * 0.04, -0.6, 0.6);
            if (!a.cool) { a.cool = 0.7; a.ram = 1.3; s.hits++; s.meter += clamp(h.vn * 0.006, 0.01, 0.06) * (0.55 + s.level * 0.11); a.spin += side * Math.min(0.4, h.vn * 0.04); if (h.vn > 5) a.stun = 2.6; ev.push({ type: 'hit', v: h.vn, x: a.x + fx * f, z: a.z + fz * f }); }
          }
        }
      }
      a.cool = Math.max(0, (a.cool || 0) - dt);
      if (dist < 6.5) near++;
      if (gapM < 25) a.seen = true;
      if (a.seen && gapM > 80) { a.gone = true; s.lost++; s.score += 400; ev.push({ type: 'lost' }); }
      if (gapM < -90 || gapM > 260) a.gone = true;
    }
    if (s.cars.some((a) => a.gone)) { s.cars = s.cars.filter((a) => !a.gone); s.nextCar = Math.max(s.nextCar, 5); }

    for (const b of s.blocks) {
      const m = (b.s - o.prog) * ds;
      if (!b.jump && m < Math.max(26, sp * 1.7)) b.jump = 1e-3; if (b.jump) b.jump += dt; // il saute bien avant l'arrivée de la voiture
      for (const c of b.parked) {
        if (Math.hypot(c.x - o.x, c.z - o.z) < 7) {
          const fx = Math.sin(c.head), fz = Math.cos(c.head), px = Math.sin(o.head), pz = Math.cos(o.head);
          for (const e of [1, -1]) for (const f of [1.35, 0, -1.35]) {
            o.cx = px * AX * e; o.cz = pz * AX * e; const h = bump(o, c.x + fx * f, c.z + fz * f, c.vx, c.vz, 0.6);
            if (!h) continue;
            c.vx -= h.nx * h.vn * 0.55; c.vz -= h.nz * h.vn * 0.55; c.w += clamp((fx * f * h.nz - fz * f * h.nx) * h.vn * 0.05, -1.5, 1.5);
            if (h.vn > 2 && !c.hit) { c.hit = true; b.touched = true; s.meter += clamp(h.vn * 0.011, 0.04, 0.2); ev.push({ type: 'crash', v: h.vn, x: c.x, z: c.z }); }
          }
        }
        if (c.vx || c.vz || c.w) { c.x += c.vx * dt; c.z += c.vz * dt; c.head += c.w * dt; const k = Math.exp(-3.2 * dt); c.vx *= k; c.vz *= k; c.w *= k; }
      }
      if (!b.done && m < -3) { b.done = true; s.passed++; const clean = !b.touched; s.score += clean ? 500 : 100; ev.push({ type: 'pass', clean }); }
    }
    s.blocks = s.blocks.filter((b) => (o.prog - b.s) * ds < 70);

    // jauge de contrôle : coincé et lent avec un contrôleur tout près, elle grimpe vite ; au large, elle redescend
    s.closest = close; s.near = near;
    const slow = clamp((10 - sp) / 8, 0, 1), K = 0.55 + s.level * 0.11; // indulgente au début, sévère à la fin
    if (close < 7.5 && slow > 0) s.meter += slow * (0.22 + 0.12 * Math.min(3, near)) * K * dt;
    else if (near >= 2) s.meter += 0.035 * (near - 1) * K * dt;
    if (sp < 3 && s.t > 8) s.meter += 0.09 * dt; // garé en pleine poursuite : le contrôle arrive de toute façon
    if (close > 11 && sp > 9) s.meter -= 0.06 * dt;
    if (along < -3) s.meter += 0.12 * dt; // à contresens : on ne sème pas la Brigade en faisant demi-tour
    s.meter = clamp(s.meter, 0, 1);
    if (s.meter >= 1) { s.over = 'caught'; ev.push({ type: 'caught' }); }
    else if (s.t >= SERVICE) { s.over = 'free'; s.score += 3000; ev.push({ type: 'free' }); }
    return ev;
  };
  s.live = () => Math.round(s.score);
  return s;
}
