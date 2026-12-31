// Points du mode Drift. Sans Three.js : le jeu et les tests s'en servent.
// Les points comptent au mètre parcouru vers l'avant, multipliés par l'angle : tourner en rond ou refaire deux fois
// le même bout de route ne rapporte rien. Une série grossit tant qu'on glisse ; un multiplicateur (×1 à ×5) monte avec
// elle et à chaque changement de côté. La série est encaissée quand la voiture se remet droite ; toucher un mur la casse.
export const DRIFT_MIN = 0.17, MULT_MAX = 5; // 10° au moins
const LINK = 1.1, STEP = [0, 700, 1900, 3700, 6200]; // temps (s) pour enchaîner ; points de série pour ×2, ×3…
const NEAR = 1.3; // « frôlé » : à moins de 1,3 m du mur, en glisse

export function createDrift() {
  const s = { total: 0, chain: 0, mult: 1, extra: 0, side: 0, idle: 0, best: 0, angle: 0, on: false, maxProg: 0, flips: 0, nears: 0, breaks: 0, slideT: 0, topAngle: 0, wet: 1, near: false, nearCd: 0, lastFlip: 0, dist: 0 };
  const multOf = () => Math.min(MULT_MAX, 1 + STEP.filter((x, i) => i && s.chain >= x).length + s.extra);
  function bank() {
    if (!s.chain) return null;
    const gain = Math.round(s.chain * s.mult), r = { type: 'bank', gain, mult: s.mult };
    s.total += gain; s.best = Math.max(s.best, gain); s.chain = 0; s.extra = 0; s.mult = 1; s.side = 0; return r;
  }
  return Object.assign(s, {
    // o : { vx, vz, head, tx, tz (sens de la piste), prog (points de piste), gap (m jusqu'au mur), ds (m par point) }
    // renvoie la liste de ce qui vient d'arriver : flip, near, mult, bank
    step(dt, o) {
      const ev = [], sp = Math.hypot(o.vx, o.vz), along = (o.vx * o.tx + o.vz * o.tz);
      let a = sp > 6 ? Math.atan2(o.vx, o.vz) - o.head : 0; a = Math.atan2(Math.sin(a), Math.cos(a));
      const ab = Math.abs(a); s.angle = a;
      s.on = sp > 8 && ab > DRIFT_MIN && ab < 1.35 && along > sp * 0.5;
      const fresh = o.prog >= s.maxProg - 6; s.maxProg = Math.max(s.maxProg, o.prog); // un bout de route ne compte qu'une fois
      s.nearCd = Math.max(0, s.nearCd - dt); s.lastFlip += dt; s.near = false;
      if (s.on) {
        s.idle = 0; s.slideT += dt; s.topAngle = Math.max(s.topAngle, ab);
        if (fresh) { const m = along * dt; s.dist += m; s.chain += m * Math.min(46, ab * 57.3) * 0.22 * (0.7 + Math.min(1, sp / 28) * 0.8) * s.wet; } // wet : sous l'orage, chaque mètre rapporte 15 % de plus
        const side = Math.sign(a);
        if (s.side && side !== s.side && ab > 0.24 && s.lastFlip > 0.7 && fresh) { s.extra = Math.min(MULT_MAX - 1, s.extra + 1); s.flips++; s.lastFlip = 0; ev.push({ type: 'flip' }); }
        if (ab > 0.24) s.side = side;
        if (o.gap < NEAR && o.gap > 0.02 && sp > 10 && fresh) { s.near = true; if (!s.nearCd) { s.nearCd = 1.6; s.nears++; s.chain += 180; ev.push({ type: 'near' }); } }
      } else if (s.chain) { s.idle += dt; if (s.idle > LINK) { const b = bank(); if (b) ev.push(b); } }
      const m = multOf(); if (s.chain && m > s.mult) { s.mult = m; ev.push({ type: 'mult', mult: m }); }
      return ev;
    },
    // vrai choc contre un mur : la série en cours est perdue (frotter ne casse rien, mais ralentit)
    hit() { if (!s.chain) return null; const lost = Math.round(s.chain * s.mult); s.chain = 0; s.extra = 0; s.mult = 1; s.side = 0; s.breaks++; return { type: 'break', lost }; },
    bank,
    live: () => Math.round(s.total + s.chain * s.mult),
  });
}
