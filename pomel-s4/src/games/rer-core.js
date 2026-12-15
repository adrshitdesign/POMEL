// ═══════════════════════════════════════════════════════════
// RER RUNNER — règles du jeu, sans dessin (testable en Node : voir scripts/test-rer.mjs).
//
// Équilibrage (déc. 2026, 2e version) — inspiré du jeu du dinosaure :
//  · Le score, c'est la DISTANCE : 1 point tous les 360 px, plus 1 point par tranche de pomelo.
//  · C'est un mini-jeu : la partie doit démarrer tout de suite et finir vite (3e réglage, déc. 2026).
//    580 px/s au départ, 900 à 20 s, 1 060 à 1 min, jamais plus de 1 100. Tous les obstacles sont là dès 10 s.
//    Une bonne partie dure 1 min à 1 min 30 (250 à 300 points), un record 450 à 550.
//  · Chaque obstacle est placé avec un écart MINIMUM qui dépend de ce qu'il faut faire
//    (on ne demande jamais deux sauts plus rapprochés que la durée d'un saut, ni de glisser en pleine retombée),
//    plus une marge qui fond en 50 s ; de 25 s à 1 min 40, les écarts minimums eux-mêmes fondent.
//  · Trois familles d'obstacles, trois réponses : rose = SAUTE, bleu = GLISSE, violet (pigeon) = RESTE AU SOL.
// ═══════════════════════════════════════════════════════════

export const H = 300, GROUND = 250, PX = 96;
export const EVERY = 12; // obstacles entre deux gares
export const PX_PER_POINT = 360;
export const SLICE_POINTS = 1;
export const MAX_SPEED = 1100;
export const MSGS = ['RETARD 10 MIN', 'TRAFIC PERTURBÉ', 'TRAIN SUPPRIMÉ', 'VOIE CHANGÉE', 'À L’APPROCHE', 'COLIS SUSPECT'];
export const ZONE = (st) => (st < 5 ? 0 : st < 9 ? 1 : 2);
export const STATION_COUNT = 15;

// Physique (px et secondes)
export const PHYS = { jumpV: 620, g: 2400, cut: 3.0, cutAfter: 0.1, fastFall: 950, slideTime: 0.55 };
export const AIR = (2 * PHYS.jumpV) / PHYS.g; // durée d'un saut complet (≈ 0,52 s)

// Boîtes de collision relatives au sol (négatif = au-dessus) : hb = [haut, bas]
const DEF = {
  valise:   { w: 28, h: 30, y: 0,   hb: [-30, 0], act: 'jump' },
  colis:    { w: 32, h: 26, y: 0,   hb: [-26, 0], act: 'jump' },
  barriere: { w: 50, h: 48, y: 0,   hb: [-48, 0], act: 'jump' },
  rangee:   { w: 110, h: 34, y: 0,  hb: [-34, 0], act: 'jump' },
  panneau:  { w: 70, h: 30, y: -34, hb: [-260, -34], act: 'slide' }, // portique suspendu : on passe dessous
  pigeon:   { w: 30, h: 16, y: -56, hb: [-72, -54], act: 'stay' },   // vole à hauteur de saut : rester au sol
};
// vitesse : monte vite puis se tasse (jamais plus de MAX_SPEED)
export const speedAt = (t) => TUNE.v0 + ((TUNE.vmax || MAX_SPEED) - TUNE.v0) * (1 - Math.exp(-t / TUNE.tau));
// difficulté 0 → 1 en 2 min 30
export const levelAt = (t) => Math.min(1, t / TUNE.lvT);

// Écart minimum (en secondes, d'un début d'obstacle au suivant) pour que l'enchaînement reste faisable.
// w = largeur de l'obstacle précédent, v = vitesse
// k (1 → TIGHT_END) : la marge de sécurité fond avec la difficulté, sans jamais rendre l'enchaînement impossible.
export let TUNE = { v0: 580, tau: 25, lvT: 50, intro: 10, k1: 0.9, kEnd: 0.5, late0: 25, lateT: 75, tight0: 0.04, tight1: 0.35, slack0: 0.6, slack1: 0.25 };
// « fin de partie » : après 2 min 30, les marges continuent de fondre doucement (personne ne tient indéfiniment)
export const lateAt = (t) => Math.max(0, Math.min(1, (t - TUNE.late0) / TUNE.lateT));
function minGap(prev, next, v, k) {
  const across = prev.w / v; // temps pour passer l'obstacle précédent
  const a = prev.act, b = next.act;
  if (a === 'jump' && b === 'jump') return across + AIR + 0.18 * k;  // retomber, puis ressauter
  if (a === 'jump' && b === 'slide') return across + AIR * 0.75 + 0.2 * k; // retomber (on peut accélérer la chute), puis glisser
  if (a === 'jump' && b === 'stay') return across + AIR + 0.12 * k;  // il faut être retombé avant le pigeon
  if (a === 'slide' && b === 'jump') return across + 0.3 * k;
  if (a === 'slide' && b === 'slide') return across + 0.12;
  if (a === 'slide' && b === 'stay') return across + 0.1;
  if (a === 'stay' && b === 'jump') return across + 0.32 * k;         // laisser passer le pigeon avant de sauter
  return across + 0.2 * k;
}

export function createRun({ rnd = Math.random, W = 720, on = () => {} } = {}) {
  const st = {
    t: 0, dist: 0, speed: TUNE.v0, score: 0, y: 0, vy: 0, grounded: true, coyote: 0, buffer: 0, hold: false, air: 0, slide: 0, duck: false,
    obs: [], items: [], nextX: 700, station: 0, stationAt: null, banner: 0, sinceStation: 0, cleared: 0, slices: 0,
    cafe: 0, shield: false, inv: 0, dead: false, deadT: 0, shake: 0, zoneFade: 1, zone: 0, prevZone: 0, last: null, streak: 0, metres: 0,
  };
  const mk = (type, x) => ({ ...DEF[type], type, x, passed: false, hit: false, flap: rnd() * 6, msg: MSGS[Math.floor(rnd() * MSGS.length)] });

  // ── Génération : un obstacle à la fois, type tiré selon la difficulté, écart = minimum + marge ──
  function pickType(lv) {
    const w = [
      ['valise', 3], ['colis', 2.5],
      ['panneau', st.t > TUNE.intro * 0.15 ? 2 : 0],
      ['barriere', st.t > TUNE.intro * 0.4 ? 1.4 : 0],
      ['pigeon', st.t > TUNE.intro * 0.6 ? 1.3 + lv : 0],
      ['rangee', st.t > TUNE.intro ? 0.8 : 0],
    ];
    // pas trois fois la même réponse d'affilée (sinon on joue en rythme sans regarder)
    if (st.last && st.streak >= 2) for (const e of w) if (DEF[e[0]].act === st.last.act) e[1] *= 0.15;
    const sum = w.reduce((s, e) => s + e[1], 0);
    let r = rnd() * sum;
    for (const [k, p] of w) { if ((r -= p) <= 0) return k; }
    return 'valise';
  }
  function spawn() {
    const v = st.speed, lv = levelAt(st.t);
    const type = pickType(lv), next = DEF[type];
    let x = st.nextX;
    if (st.last) {
      // marge : fond avec la difficulté ; de temps en temps un « enchaînement serré » (marge presque nulle)
      const T = TUNE, k = 1 - (1 - T.k1) * lv - (T.k1 - T.kEnd) * lateAt(st.t);
      const tight = rnd() < T.tight0 + lv * (T.tight1 - T.tight0);
      const slack = tight ? rnd() * 0.08 : (T.slack0 + (T.slack1 - T.slack0) * lv) * (0.5 + rnd());
      x = st.last.x + v * (minGap(st.last, next, v, k) + slack);
    }
    const o = mk(type, Math.max(x, st.dist + W + 40));
    st.obs.push(o);
    if (st.last && DEF[st.last.type].act === next.act) st.streak++; else st.streak = 1;
    st.last = o;
    // tranches de pomelo : sur le chemin « risqué » (arc au-dessus d'un obstacle à sauter, ligne basse sous un portique)
    if (rnd() < 0.2) {
      const n = 3;
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) / n;
        if (next.act !== 'jump') st.items.push({ kind: 'slice', x: o.x - 12 + k * 26, y: GROUND - 14 });
        else st.items.push({ kind: 'slice', x: o.x - 30 + u * (o.w + 60), y: GROUND - 66 - Math.sin(u * Math.PI) * 30 });
      }
    }
    // bonus rares : café 2 %, Navigo 3 % (un seul à la fois)
    const b = rnd();
    if (b < 0.02) st.items.push({ kind: 'cafe', x: o.x + o.w + v * 0.45, y: GROUND - 70 });
    else if (b < 0.05 && !st.shield) st.items.push({ kind: 'navigo', x: o.x + o.w + v * 0.45, y: GROUND - 70 });
    st.nextX = o.x + o.w;
  }

  function nextStation() {
    st.station = Math.min(STATION_COUNT - 1, st.station + 1);
    st.banner = 3; st.sinceStation = 0;
    st.stationAt = st.dist + W + 60;
    const z = ZONE(st.station);
    if (z !== st.zone) { st.prevZone = st.zone; st.zone = z; st.zoneFade = 0; }
    on('station');
  }

  const doJump = () => { st.vy = -PHYS.jumpV; st.grounded = false; st.coyote = 0; st.buffer = 0; st.slide = 0; st.air = 0; on('jump'); };
  const addScore = (n) => { st.score += n; on('score'); };

  const api = {
    st,
    jump() { if (st.dead) return; st.buffer = 0.14; st.hold = true; },
    release() { st.hold = false; },
    slide(onOff) {
      st.duck = onOff;
      if (onOff) { if (!st.grounded) st.vy = Math.max(st.vy, PHYS.fastFall); else st.slide = Math.max(st.slide, PHYS.slideTime); }
    },
    step(dt) {
      st.t += dt;
      st.shake = Math.max(0, st.shake - dt);
      st.zoneFade = Math.min(1, st.zoneFade + dt * 0.6);
      if (st.dead) { st.deadT += dt; return; }
      st.speed += (speedAt(st.t) - st.speed) * Math.min(1, dt * 2);
      st.dist += st.speed * dt;
      // le score suit la distance
      const m = Math.floor(st.dist / PX_PER_POINT);
      if (m > st.metres) { addScore(m - st.metres); st.metres = m; }
      st.cafe = Math.max(0, st.cafe - dt); st.inv = Math.max(0, st.inv - dt);
      st.banner = Math.max(0, st.banner - dt);
      st.slide = Math.max(0, st.slide - dt);

      // saut : tampon de 0,14 s + temps de grâce de 0,09 s ; relâcher tôt raccourcit le saut (après 0,1 s)
      st.buffer = Math.max(0, st.buffer - dt);
      st.coyote = st.grounded ? 0.09 : Math.max(0, st.coyote - dt);
      if (st.buffer > 0 && (st.grounded || st.coyote > 0)) doJump();
      if (!st.grounded) st.air += dt;
      const cut = !st.hold && st.vy < 0 && st.air > PHYS.cutAfter;
      st.vy += PHYS.g * (cut ? PHYS.cut : 1) * dt;
      st.y += st.vy * dt;
      if (st.y >= 0) { if (!st.grounded && st.vy > 300) on('land'); st.y = 0; st.vy = 0; st.grounded = true; } else st.grounded = false;

      while (st.nextX - st.dist < W + 400) spawn();

      // collisions
      const sliding = st.grounded && (st.duck || st.slide > 0);
      const ph = sliding ? 22 : 46, pw = sliding ? 34 : 22, top = st.y - ph;
      for (const o of st.obs) {
        const ox = o.x - st.dist;
        if (o.type === 'pigeon') o.flap += dt * 14;
        if (!o.hit && PX + 5 < ox + o.w - 4 && PX + pw - 5 > ox + 4 && top + 6 < o.hb[1] && st.y > o.hb[0] + 4) {
          o.hit = true;
          if (st.cafe > 0) continue;
          if (st.shield) { st.shield = false; st.shake = 0.25; st.inv = 1; on('shield'); continue; }
          st.dead = true; st.deadT = 0; st.shake = 0.4; on('die');
          return;
        }
        if (!o.passed && ox + o.w < PX) {
          o.passed = true; st.sinceStation++; st.cleared++;
          if (st.sinceStation >= EVERY) nextStation();
        }
      }
      for (const it of st.items) {
        if (it.got) continue;
        const ix = it.x - st.dist;
        if (Math.abs(ix - (PX + pw / 2)) < 20 && it.y > GROUND + top - 14 && it.y < GROUND + st.y + 10) {
          it.got = true;
          if (it.kind === 'slice') { st.slices++; addScore(SLICE_POINTS); on('slice', { x: ix, y: it.y }); }
          if (it.kind === 'cafe') { st.cafe = 3; on('cafe', { x: ix, y: it.y }); }
          if (it.kind === 'navigo') { st.shield = true; on('navigo', { x: ix, y: it.y }); }
        }
      }
      st.obs = st.obs.filter((o) => o.x - st.dist > -160);
      st.items = st.items.filter((it) => it.x - st.dist > -40 && !it.got);
    },
  };
  return api;
}
