// Physique de Pomel Drive : modèle « bicyclette » à deux essieux, calculé 240 fois par seconde.
// - Moteur : courbe de couple (atmosphérique ou turbo avec temps de réponse), frein moteur, rupteur.
// - Boîte automatique à rapports réels : passe au meilleur moment (là où le rapport suivant pousse plus fort),
//   coupure de couple le temps du passage, embrayage qui patine au départ, marche arrière.
// - Pneus : courbe « magic formula » (adhérence max vers 6° de dérive, puis glisse), sensibilité à la charge
//   (un pneu très chargé adhère moins par kilo), cercle d'adhérence (freiner ou accélérer prend sur le virage),
//   temps d'établissement de la dérive (le pneu met quelques centimètres à « prendre »).
// - Transferts de charge longitudinal et latéral (hauteur du centre de gravité, voies, répartition anti-roulis),
//   avec le retard des suspensions. Traction (avant) ou propulsion (arrière) : sous-virage ou survirage à la remise des gaz.
// - Freins avec répartition avant / arrière et ABS, frein à main qui bloque l'arrière (glisse réelle des pneus).
// - Traînée aérodynamique et résistance au roulement : la vitesse de pointe vient de la puissance.
// Fichier sans Three.js : le garage s'en sert aussi pour le 0 à 100.
export const G = 9.81;
const RHO = 1.2, CRR = 0.013, EFF = 0.88, LS = 0.1, SIGMA = 0.35, KP = 16;
// Relance de dérive : vitesse de charge, poussée (m/s²), durée (s) d'une réserve pleine, adhérence en plus pendant la dérive.
// Réglé avec un pilote auto : ~1 s de mieux au tour sur les circuits rapides, 3 à 4 s dans les épingles ; zigzaguer en ligne
// droite perd toujours du temps (vrai jusqu'à grip 0.12 / push 4, faux à 0.2 / 6 : revérifier avant de monter).
const DRIFT = { charge: 2.2, push: 4, last: 0.9, grip: 0.12 };
// Mode Drift seulement (fiche avec glisse : 1) : une fois la voiture en travers, la direction dose l'angle et le virage.
// a0, a1 : angle (rad) direction à peine tournée / à fond ; grip : part de l'adhérence qui tourne la voiture ;
// scrub : freinage de la glisse ; keep : temps (s) sans tourner avant que la voiture se remette droite.
const GLISSE = { a0: 0.16, a1: 0.66, grip: 0.96, scrub: 0.3, keep: 0.55, lag: 5.5 };
const TAU = 2 * Math.PI / 60; // tr/min → rad/s

// Fiches techniques (masse, empattement, voie, hauteur du centre de gravité, part du poids sur l'avant…)
const SPEC = {
  citadine: { m: 950, wb: 2.39, track: 1.40, h: 0.50, wf: 0.62, drive: 'F', gears: 5, idle: 950, red: 7200, turbo: 0, r: 0.29, rollF: 0.6, esc: 1 },
  familiale: { m: 1480, wb: 2.79, track: 1.58, h: 0.56, wf: 0.60, drive: 'F', gears: 6, idle: 750, red: 6300, turbo: 1, r: 0.33, rollF: 0.62, esc: 1.25 },
  compacte: { m: 1360, wb: 2.65, track: 1.55, h: 0.52, wf: 0.61, drive: 'F', gears: 6, idle: 850, red: 6800, turbo: 1, r: 0.32, rollF: 0.57, esc: 1 },
  limousine: { m: 1950, wb: 3.04, track: 1.62, h: 0.56, wf: 0.52, drive: 'R', gears: 6, idle: 650, red: 6400, turbo: 0, r: 0.34, rollF: 0.58, esc: 1.2 },
  jdm: { m: 1650, wb: 2.85, track: 1.56, h: 0.50, wf: 0.53, drive: 'R', gears: 6, idle: 800, red: 6800, turbo: 0, r: 0.32, rollF: 0.54, esc: 0.85, tc: 0.98 },
};
export const specOf = (id) => SPEC[id] || SPEC.citadine;

// Courbe de couple (1 = couple à la puissance maxi, au rupteur). x = régime / rupteur.
const na = (x) => 0.72 + 0.6 * x - 0.32 * x * x;
const turboShape = (x) => (x < 0.7 ? Math.min(1.22, 0.55 + 1.6 * x) : 1.22 - (x - 0.7) * 0.733);
const shape = (V, x, boost) => {
  x = Math.max(0.12, x);
  if (!V.turbo) return na(x);
  const low = 0.62 * na(x);
  return low + (turboShape(x) - low) * boost;
};
// Pneu : force latérale relative (1 au pic) selon l'angle de dérive (rad)
const B = 13, C = 1.55, E = 0.2;
export const tyre = (a) => { const ba = B * a; return Math.sin(C * Math.atan(ba - E * (ba - Math.atan(ba)))); };

// Voiture prête à rouler : caractéristiques (cars.js + réglages) → paramètres physiques
export function vehicle(c) {
  const s = specOf(c.id), m = s.m, L = s.wb, la = L * (1 - s.wf), lb = L * s.wf;
  const wRed = s.red * TAU, wIdle = s.idle * TAU;
  const P = m * c.accel * KP, Tref = P / wRed;
  const n = s.gears, spread = n === 5 ? 3.7 : 4.6, vTop = c.top * 1.07, v1 = vTop / spread;
  const k = [];
  for (let i = 0; i < n; i++) k.push((wRed * s.r) / (v1 * spread ** ((i / (n - 1)) ** 0.88)));
  const V = { ...s, c, m, L, la, lb, Iz: m * la * lb * 1.05, wRed, wIdle, Tref, k, kR: k[0] * 1.1, mu0: 1.05 * c.grip, fz0: (m * G) / 4 };
  // traînée réglée pour que la vitesse de pointe soit bien celle annoncée (en dernier rapport, pleine charge)
  const wTop = (c.top / s.r) * k[n - 1], pTop = shape(V, wTop / wRed, 1) * Tref * wTop * EFF;
  V.CdA = Math.max(0.35, (pTop - CRR * m * G * c.top) / (0.5 * RHO * c.top ** 3));
  return V;
}

export function resetDrive(st) {
  Object.assign(st, { gi: 0, erpm: 0, shiftT: 0, shiftCd: 0, boost: 0, limT: 0, aF: 0, aR: 0, fyD: 0, axF: 0, ayF: 0, rollV: 0, pitchV: 0, spin: 0, slip: 0, thr: 0, load: 0, shifted: 0, handT: 0, sd: 0, dq: 0, dqOn: 0, gl: 0, gq: 0, gt: 0 });
}

const engineTorque = (V, w, thr, boost, cut) => {
  const x = w / V.wRed, fric = V.Tref * (0.05 + 0.11 * x);
  if (cut) return -fric;
  return thr * shape(V, x, boost) * V.Tref - (1 - thr) * fric;
};
// pneu : adhérence d'une roue selon sa charge (sensibilité à la charge)
const wheelCap = (V, mu, fz) => (fz <= 0 ? 0 : mu * fz * Math.max(0.5, 1 - LS * (fz / V.fz0 - 1)));
const axleCap = (V, mu, Fz, dF) => {
  let l = Fz / 2 + dF, r = Fz / 2 - dF;
  if (l < 0) { r += l; l = 0; } else if (r < 0) { l += r; r = 0; }
  return wheelCap(V, mu, l) + wheelCap(V, mu, r);
};

// Voiture préparée pour le mode Drift (cars.js + réglages → fiche) : propulsion, plus de couple, glisse tenue aux gaz.
// Une fiche à part : la conduite des autres modes n'y touche pas.
export const driftSheet = (c) => Object.assign(vehicle({ ...c, accel: c.accel * 1.3 }), { drive: 'R', glisse: 1 });

// Un pas de calcul. st : état (x, z, head, vx, vz, yaw, steer…), inp : commandes, env : { racing, curb, rev }
// Relief (facultatif) : env.gx, env.gz = poids qui tire la voiture dans la pente (m/s²) ; env.load = poids apparent
// (1 à plat, moins en haut d'une bosse, plus dans un creux) : les pneus tiennent selon ce qui appuie dessus.
export function driveStep(st, inp, V, dt, env) {
  const c = V.c, racing = env.racing;
  const fx = Math.sin(st.head), fz = Math.cos(st.head), rx = fz, rz = -fx;
  let u = st.vx * fx + st.vz * fz, v = st.vx * rx + st.vz * rz, r = st.yaw;
  const speed = Math.abs(u), mu = V.mu0 * (env.curb ? 0.94 : 1) * (1 + DRIFT.grip * Math.min(1, (st.dq || 0) * 3));
  const L = V.L, la = V.la, lb = V.lb, m = V.m;

  // ── Direction : limitée à ce que l'avant peut tenir (aide au clavier), plus vive à basse vitesse ──
  const maxSteer = Math.min(0.6 * c.steer, (L * mu * G / Math.max(speed * speed, 1) + 0.11) * c.steer);
  // Contre-braquage assisté : les roues suivent d'elles-mêmes la direction de la glisse (comme un volant qu'on
  // laisse filer), la commande s'ajoute par-dessus. Sans ça, impossible de sortir d'une dérive au clavier.
  const beta = speed > 5 ? Math.atan2(v, speed) * Math.min(1, (speed - 5) / 5) : 0;
  // amorti par la rotation : quand la voiture revient déjà droite, l'aide relâche (sinon elle repart dans l'autre sens)
  // (amorti seulement en glisse, pour ne rien changer au virage normal) ; aide plafonnée à 20°
  const slideK = Math.min(1, Math.max(0, (Math.abs(beta) - 0.03) / 0.09));
  const assist = speed > 5 ? Math.max(-0.35, Math.min(0.35, (beta * 0.9 - 0.08 * r * slideK * Math.min(1, (speed - 5) / 5)) * (u < 0 ? -1 : 1))) : 0;
  const drv = (inp.axis ?? ((inp.left ? 1 : 0) - (inp.right ? 1 : 0))) * maxSteer;
  const want = Math.max(-0.6 * c.steer, Math.min(0.6 * c.steer, drv + assist));
  const rate = (want && Math.sign(want) === Math.sign(st.steer) ? 8 : 12) * (1.15 - Math.min(0.35, speed / 160));
  st.steer += (want - st.steer) * Math.min(1, dt * rate);
  // part du braquage voulue par le pilote (sans l'aide) : c'est elle que suit l'aide à la stabilité plus bas
  st.sd = (st.sd || 0) + (drv - (st.sd || 0)) * Math.min(1, dt * rate);
  const d = st.steer;

  // ── Commandes : marche avant / arrière ──
  const gasV = inp.gas ? inp.throttle ?? 1 : 0, brkV = inp.brake ? Math.max(0.25, inp.brakeV ?? 1) : 0;
  if (st.gi === -1 && inp.gas && u > -0.8) st.gi = 0;
  else if (racing && st.gi >= 0 && inp.brake && !inp.gas && u < 0.5) { st.gi = -1; st.shiftT = 0; }
  const rev = st.gi === -1;
  let thr = rev ? (inp.brake ? brkV : 0) : gasV;
  let brake = rev ? (u < -0.5 ? gasV : 0) : (u > 0.5 ? brkV : 0) + (inp.gas && u < -0.5 ? gasV : 0);
  if (!racing) { thr = 0; brake = inp.brake ? 1 : 0; }
  if (st.shiftT > 0) thr = 0; // coupure le temps du passage
  // RWD au frein à main : on débraye
  const declutch = inp.hand && V.drive === 'R';

  // ── Boîte automatique : passe au rapport qui pousse le plus fort ──
  st.shiftCd = Math.max(0, st.shiftCd - dt);
  const wOf = (i) => (Math.abs(u) / V.r) * V.k[i];
  const force = (i) => { const w = wOf(i); return w > V.wRed ? 0 : shape(V, w / V.wRed, st.boost) * V.k[i]; };
  if (!rev && racing && st.shiftT <= 0 && st.shiftCd <= 0) {
    const g = st.gi, n = V.k.length, w = wOf(g);
    if (g < n - 1 && (w >= V.wRed * 0.985 || (gasV > 0.3 && force(g + 1) > force(g)))) { st.gi++; st.shiftT = 0.15; st.shiftCd = 0.45; st.shifted = 1; }
    else if (g > 0 && wOf(g - 1) < V.wRed * 0.9 && (w < V.wRed * 0.45 || (gasV > 0.6 && force(g - 1) > force(g) * 1.12))) { st.gi--; st.shiftT = 0.11; st.shiftCd = 0.45; st.shifted = -1; }
  }
  if (!racing && speed < 0.5) st.gi = 0;

  // ── Moteur et embrayage ──
  const kk = rev ? V.kR : V.k[st.gi];
  const wWheel = (Math.abs(u) / V.r) * kk;
  const turboT = V.turbo ? thr * Math.min(1, Math.max(0, (st.erpm / V.wRed - 0.22) / 0.33)) : 0;
  st.boost += (turboT - st.boost) * (1 - Math.exp(-dt / (turboT > st.boost ? 0.45 : 0.12)));
  st.limT = Math.max(0, st.limT - dt);
  let Fdrive = 0, Te = 0;
  if (env.rev != null) { // compte à rebours : on fait chanter le moteur à l'arrêt (boîte au point mort)
    const target = env.rev ? V.wRed * 1.02 : V.wIdle;
    const up = env.rev && st.limT <= 0;
    st.erpm += up ? Math.min(target - st.erpm, V.wRed * 1.5 * dt) : Math.max((V.wIdle - st.erpm) * 3 * dt, -V.wRed * 0.9 * dt);
    if (st.erpm < V.wIdle) st.erpm = V.wIdle;
    Te = up ? V.Tref : -V.Tref * 0.15; thr = env.rev ? 1 : 0;
  } else if (st.shiftT > 0) {
    st.shiftT -= dt;
    st.erpm += (Math.max(V.wIdle, wWheel) - st.erpm) * (1 - Math.exp(-dt / 0.045)); // le régime tombe (ou monte : coup de gaz)
    Te = -V.Tref * 0.05;
  } else if (declutch || ((st.gi <= 0) && wWheel < V.wIdle * 1.4)) {
    // embrayage qui patine (départ, manœuvre) ou débrayé : le moteur tourne à son régime, le couple passe quand même
    const target = declutch ? (thr > 0 ? V.wRed * 0.95 : V.wIdle) : thr > 0 ? Math.max(wWheel, V.wRed * (0.38 + 0.22 * thr)) : V.wIdle;
    st.erpm += (target - st.erpm) * (1 - Math.exp(-dt / 0.1));
    Te = engineTorque(V, st.erpm, thr, st.boost, st.limT > 0);
    if (!declutch && thr > 0) Fdrive = (Math.max(0, Te) * kk * EFF) / V.r;
  } else {
    st.erpm = Math.max(V.wIdle, wWheel);
    if (st.erpm >= V.wRed) st.limT = 0.06; // rupteur
    Te = engineTorque(V, st.erpm, thr, st.boost, st.limT > 0);
    Fdrive = (Te * kk * EFF) / V.r;
  }
  if (st.erpm >= V.wRed * 1.01) { st.erpm = V.wRed * 1.01; st.limT = 0.06; }
  if (rev) Fdrive = -Fdrive;
  st.thr = thr; st.load = Te / V.Tref;

  // ── Charges sur les roues (avec le retard des suspensions) ──
  const Wt = m * G * (env.load ?? 1);
  const FzF = Math.max(0.12 * m * G, (Wt * lb - m * st.axF * V.h) / L), FzR = Math.max(0.12 * m * G, Wt - FzF);
  const dF = (m * st.ayF * V.h) / V.track;
  const capF = axleCap(V, mu, FzF, dF * V.rollF), capR = axleCap(V, mu * 1.03, FzR, dF * (1 - V.rollF));

  // ── Forces longitudinales par essieu : moteur, freins (ABS), roulement ──
  const sgU = u > 0.05 ? 1 : u < -0.05 ? -1 : 0;
  const Fb = brake * m * G * 1.2;
  let FxF = -sgU * Math.min(Fb * 0.67, capF * 0.92) - CRR * FzF * sgU;
  let FxR = -sgU * Math.min(Fb * 0.33, capR * 0.92) - CRR * FzR * sgU;
  let spin = 0;
  const capD = V.drive === 'F' ? capF : capR;
  // antipatinage : garde une réserve pour le virage en cours (la Berline JDM en laisse moins : elle glisse)
  const tcMax = capD * Math.max(0.6, Math.sqrt(Math.max(0, (V.tc || 0.95) ** 2 - 0.6 * (st.fyD / Math.max(capD, 1)) ** 2)));
  if (Fdrive > tcMax) Fdrive = tcMax; else if (Fdrive < -tcMax && thr > 0) Fdrive = -tcMax;
  if (Math.abs(Fdrive) > capD) { spin = Math.abs(Fdrive) / capD - 1; Fdrive = Math.sign(Fdrive) * capD * (1 - 0.12 * Math.min(1, spin)); }
  if (V.drive === 'F') FxF += Fdrive; else FxR += Fdrive;
  st.spin += (Math.min(1.5, spin) - st.spin) * Math.min(1, dt * 10);

  // ── Dérive des pneus (avec temps d'établissement) ──
  const uu = Math.max(Math.abs(u), 1.5), sg = u < 0 ? -1 : 1;
  const kRel = 1 - Math.exp(-(Math.max(Math.abs(u), 2) * dt) / SIGMA);
  st.aF += (Math.atan2(v + la * r, uu) - d * sg - st.aF) * kRel;
  st.aR += (Math.atan2(v - lb * r, uu) - st.aR) * kRel;
  // cercle d'adhérence un peu adouci : on garde du virage en accélérant (sinon tourner coupe toute l'accélération)
  const ell = (Fx, cap, sp) => (cap * Math.sqrt(Math.max(0.2, 1 - 0.7 * (Fx / Math.max(cap, 1)) ** 2))) / (1 + 1.2 * sp);
  const FyF = -ell(FxF, capF, V.drive === 'F' ? st.spin : 0) * tyre(st.aF);
  let FyR = -ell(FxR, capR, V.drive === 'R' ? st.spin : 0) * tyre(st.aR);
  st.fyD = Math.abs(V.drive === 'F' ? FyF : FyR);
  // frein à main : l'arrière est bloqué, les pneus glissent dans le sens du mouvement
  if (inp.hand && racing) {
    const vy = v - lb * r, sp = Math.hypot(u, vy);
    if (sp > 0.5) { const F = (mu * 0.8 * FzR) / Math.sqrt(c.hand); FxR = (-F * u) / sp; FyR = (-F * vy) / sp; }
  }

  // ── Relance de dérive ── une vraie glisse au frein à main (8 à 45°) charge une réserve ; frein à main lâché et gaz
  // remis, elle pousse la voiture. En ligne droite rien ne se charge ; trop d'angle, les freins ou un mur la vident.
  const ab = Math.abs(beta), sliding = racing && u > 9 && (inp.hand || st.handT > 0) && ab > 0.14;
  if (sliding && ab < 0.8) st.dq = Math.min(1, (st.dq || 0) + dt * DRIFT.charge * Math.min(1, (ab - 0.14) / 0.12));
  else if (ab >= 0.8 || inp.brake) st.dq = Math.max(0, (st.dq || 0) - dt * 3);
  st.dqOn = 0;
  if (!inp.hand && racing && st.dq > 0) {
    if (gasV > 0 && u > 0) { st.dqOn = Math.min(1, st.dq * 4) * gasV; FxR += m * DRIFT.push * st.dqOn * (u / (Math.hypot(u, v) || 1)); }
    st.dq = Math.max(0, st.dq - dt / DRIFT.last);
  }

  // ── Équations du mouvement ──
  const Fdrag = 0.5 * RHO * V.CdA * u * Math.abs(u);
  const cd = Math.cos(d), sd = Math.sin(d);
  const Xf = FxF * cd - FyF * sd, Yf = FxF * sd + FyF * cd;
  const axB = (Xf + FxR - Fdrag) / m, ayB = (Yf + FyR) / m;
  let dr = (la * Yf - lb * FyR) / V.Iz;
  // Aide à la stabilité (au clavier, le braquage est tout ou rien) : ramène la rotation vers ce que demande
  // le pilote (pas le contre-braquage assisté, sinon elle relance la voiture dans l'autre sens en fin de dérive),
  // plus un rappel doux vers la trajectoire quand ça glisse. Coupée au frein à main et pendant la glisse qui suit, pour laisser drifter.
  st.handT = inp.hand ? 0.7 : Math.max(0, (st.handT || 0) - dt);
  if (!st.handT) { const lim = (mu * G) / Math.max(speed, 2), rk = Math.max(-lim, Math.min(lim, (u * Math.tan(st.sd)) / L)) + 0.8 * beta * (u < 0 ? -1 : 1); dr += (rk - r) * ((3.2 * V.esc) / c.hand); }
  let glA = null;
  if (V.glisse) {
    // en travers : on y entre d'un coup de frein à main en tournant, on y reste tant qu'on tourne avec les gaz
    const q0 = Math.max(-1, Math.min(1, drv / Math.max(maxSteer, 1e-3))), sp = Math.hypot(u, v);
    if (racing && inp.hand && u > 7 && Math.abs(q0) > 0.15 && !(st.gl > 0)) { st.gl = 0.01; st.gq = q0 * 0.3; st.gt = GLISSE.keep; }
    if (st.gl > 0) {
      st.gt = Math.abs(q0) > 0.12 ? GLISSE.keep : st.gt - dt;
      const hold = racing && sp > 6 && u > 0 && st.gt > 0 && (gasV > 0 || inp.hand || inp.brake || st.gt > GLISSE.keep * 0.4);
      st.gl = hold ? Math.min(1, st.gl + dt * 5) : Math.max(0, st.gl - dt * 3);
      st.gq += ((hold ? q0 : 0) - st.gq) * (1 - Math.exp(-dt * GLISSE.lag * (inp.hand ? 1.5 : 1)));
      const q = st.gq, a = Math.abs(q), bt = -Math.sign(q) * Math.min(1, a * 6) * (GLISSE.a0 + (GLISSE.a1 - GLISSE.a0) * a) * (hold ? 1 : 0);
      const an = q * GLISSE.grip * mu * G * (1 - 0.35 * brake), b2 = Math.atan2(v, Math.max(u, 0.5));
      const at = -GLISSE.scrub * mu * G * Math.min(1, Math.abs(b2) / GLISSE.a1) - brake * 0.55 * mu * G - (inp.hand ? 0.28 * mu * G : 0) - Fdrag / m;
      glA = [(Math.max(0, Fdrive) / m) + (at * u - an * v) / Math.max(sp, 1), (at * v + an * u) / Math.max(sp, 1)];
      dr = dr * (1 - st.gl) + (an / Math.max(sp, 4) + 7 * (b2 - bt) - r) * 14 * st.gl; // rotation : suit la trajectoire, plus l'angle voulu
    }
  }
  const gu = env.gx ? env.gx * fx + env.gz * fz : 0, gv = env.gx ? env.gx * rx + env.gz * rz : 0; // pente
  const mx = glA ? st.gl : 0, axT = mx ? axB * (1 - mx) + glA[0] * mx : axB, ayT = mx ? ayB * (1 - mx) + glA[1] * mx : ayB;
  u += (axT + gu + v * r) * dt; v += (ayT + gv - u * r) * dt; r += dr * dt;
  if (thr < 0.02 && Math.abs(u) < 0.3 && !(st.gi === -1 && inp.brake)) u = 0;
  if (brake > 0 && Math.abs(u) < 0.6 && sgU !== 0 && Math.sign(u) !== sgU) u = 0; // les freins ne font pas reculer
  // À basse vitesse, le modèle dynamique laisse la place à une géométrie simple (pas de dérive à l'arrêt)
  const w = Math.min(1, Math.max(0, (Math.abs(u) - 2) / 4));
  if (w < 1) { const rk = (u * Math.tan(d)) / L; r = r * w + rk * (1 - w); v *= w + (1 - w) * Math.exp(-12 * dt); }
  const kf = 1 - Math.exp(-dt / 0.11);
  st.axF += (axT - st.axF) * kf; st.ayF += (ayT - st.ayF) * kf;
  st.ax = axT; st.ay = ayT;
  st.slip = Math.max(Math.abs(st.aR), Math.abs(st.aF) * 0.5, st.spin * 0.22, inp.hand && racing ? 0.2 : 0) * w * (speed > 4 ? 1 : 0);
  st.head += r * dt;
  const nfx = Math.sin(st.head), nfz = Math.cos(st.head);
  st.vx = nfx * u + nfz * v; st.vz = nfz * u - nfx * v; st.yaw = r;
  st.x += st.vx * dt; st.z += st.vz * dt;
  // Caisse : roulis et tangage sur ressorts amortis
  const spring = (x, vel, target) => { const om = 10, z = 0.5; const a = om * om * (target - x) - 2 * z * om * vel; vel += a * dt; return [x + vel * dt, vel]; };
  [st.roll, st.rollV] = spring(st.roll, st.rollV, Math.max(-0.09, Math.min(0.09, -ayT * 0.0085)));
  [st.pitch, st.pitchV] = spring(st.pitch, st.pitchV, Math.max(-0.05, Math.min(0.05, -axT * 0.006)));
  st.vl = u; st.rpmN = st.erpm / V.wRed;
  return { u, v, ax: axT };
}

// 0 à 100 km/h en ligne droite, départ arrêté (même physique que la course)
export function zeroTo100(c) {
  const V = vehicle(c), st = { x: 0, z: 0, head: 0, vx: 0, vz: 0, yaw: 0, steer: 0, roll: 0, pitch: 0 };
  resetDrive(st);
  let t = 0;
  while (st.vl === undefined || (st.vl < 27.78 && t < 30)) { driveStep(st, { gas: true }, V, 1 / 240, { racing: true }); t += 1 / 240; }
  return t;
}
