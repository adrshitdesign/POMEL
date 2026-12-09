// ═══════════════════════════════════════════════════════════
// RER RUNNER — tu cours le long du RER C, de Versailles à Paris.
// Vue de côté, décors en parallaxe pré-rendus (un drawImage par couche),
// gare toutes les 10 obstacles, cycle jour/nuit, café et pass Navigo.
// ═══════════════════════════════════════════════════════════
import { C, ctx2d, rr } from './common.js';
import { icon } from '../lib/icons.js';

// Largeur logique : 720 sur ordinateur, 480 sur téléphone (cadre moins écrasé)
let W = 720;
const H = 300, GROUND = 250;
const STATIONS = ['Versailles-Château', 'Porchefontaine', 'Viroflay-RG', 'Chaville-Vélizy', 'Meudon-Val-Fleury', 'Issy', 'Issy-Val-de-Seine',
  'Javel', 'Champ de Mars', 'Pont de l’Alma', 'Invalides', 'Musée d’Orsay', 'Saint-Michel', 'Austerlitz', 'Bibliothèque F. Mitterrand'];
const EVERY = 10;               // obstacles entre deux gares
const ZONE = (st) => (st < 5 ? 0 : st < 8 ? 1 : 2); // banlieue boisée · Seine · Paris
const MSGS = ['RETARD 10 MIN', 'TRAFIC PERTURBÉ', 'TRAIN SUPPRIMÉ', 'VOIE CHANGÉE', 'À L’APPROCHE', 'COLIS SUSPECT'];

// Graine pour des décors identiques à chaque partie
const rng = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ── Ciels (haut, bas) par phase : aube, jour, couchant, nuit ──
// Ciels sombres et sobres (aube, jour, couchant, nuit) : le décor reste au fond
const SKIES = [['#191A27', '#2A2430'], ['#0F1C16', '#1A2D22'], ['#1C1624', '#2D1E27'], ['#070C0A', '#0D1712']];

// ── Décors pré-rendus (k = 2 px par unité, largeur qui boucle) ──
const SK = 2;
function strip(w, h, draw, tint = null) {
  const cv = document.createElement('canvas'); cv.width = w * SK; cv.height = h * SK;
  const g = cv.getContext('2d'); g.scale(SK, SK); draw(g, w, h);
  // DA minimaliste : chaque couche devient une silhouette d'une seule teinte
  if (tint) { g.globalCompositeOperation = 'source-in'; g.fillStyle = tint; g.fillRect(0, 0, w, h); }
  return { cv, w, h };
}
const poly = (g, pts, fill) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = fill; g.fill(); };

function farStrip(zone) {
  const R = rng(11 + zone * 97);
  return strip(1600, 170, (g, w, h) => {
    const base = h;
    if (zone === 0) {
      // collines de Meudon + château de Versailles au loin
      g.fillStyle = '#5E7F6B';
      g.beginPath(); g.moveTo(0, base);
      for (let x = 0; x <= w; x += 40) g.lineTo(x, base - 70 - Math.sin(x / 210) * 22 - Math.sin(x / 90) * 8);
      g.lineTo(w, base); g.fill();
      const cx = 260;
      g.fillStyle = '#8FA79A'; g.fillRect(cx, base - 92, 300, 40); g.fillRect(cx + 110, base - 112, 80, 60);
      poly(g, [[cx - 6, base - 92], [cx + 306, base - 92], [cx + 290, base - 104], [cx + 10, base - 104]], '#7E978A');
      g.fillStyle = '#E8D58A'; g.fillRect(cx + 140, base - 122, 20, 10);
      for (let i = 0; i < 14; i++) { g.fillStyle = '#6F8A7C'; g.fillRect(cx + 10 + i * 21, base - 84, 7, 16); }
      for (let i = 0; i < 22; i++) { const x = R() * w; g.fillStyle = '#4E705C'; g.beginPath(); g.arc(x, base - 60 - R() * 20, 18 + R() * 16, 0, 7); g.fill(); }
    } else if (zone === 1) {
      // tours d'Issy et la Seine
      g.fillStyle = '#6E8794'; g.beginPath(); g.moveTo(0, base);
      for (let x = 0; x <= w; x += 60) g.lineTo(x, base - 40 - Math.sin(x / 300) * 10);
      g.lineTo(w, base); g.fill();
      for (let i = 0; i < 16; i++) {
        const x = 40 + i * 98 + R() * 30, bw = 30 + R() * 34, bh = 70 + R() * 80;
        g.fillStyle = R() > 0.5 ? '#7F97A3' : '#91A9B3'; g.fillRect(x, base - bh, bw, bh);
        g.fillStyle = 'rgba(255,255,255,.18)'; for (let y = base - bh + 8; y < base - 10; y += 9) g.fillRect(x + 4, y, bw - 8, 2);
      }
      g.fillStyle = '#8FB4C8'; g.fillRect(0, base - 14, w, 14);
    } else {
      // Paris : tour Eiffel, dôme des Invalides, toits
      g.fillStyle = '#7C8896'; g.beginPath(); g.moveTo(0, base);
      for (let x = 0; x <= w; x += 24) g.lineTo(x, base - 46 - (R() * 14));
      g.lineTo(w, base); g.fill();
      const ex = 420;
      g.strokeStyle = '#5D6A79'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(ex - 46, base - 40); g.quadraticCurveTo(ex - 10, base - 70, ex - 6, base - 165); g.lineTo(ex + 6, base - 165); g.quadraticCurveTo(ex + 10, base - 70, ex + 46, base - 40); g.stroke();
      poly(g, [[ex - 46, base - 40], [ex - 6, base - 165], [ex + 6, base - 165], [ex + 46, base - 40], [ex + 30, base - 40], [ex, base - 70], [ex - 30, base - 40]], '#6B7787');
      g.fillStyle = '#6B7787'; g.fillRect(ex - 2, base - 182, 4, 18); g.fillRect(ex - 30, base - 98, 60, 5); g.fillRect(ex - 20, base - 130, 40, 4);
      const dx = 1080;
      g.fillStyle = '#C9A85A'; g.beginPath(); g.arc(dx, base - 96, 34, Math.PI, 0); g.fill();
      g.fillStyle = '#8692A0'; g.fillRect(dx - 44, base - 96, 88, 50); g.fillRect(dx - 3, base - 150, 6, 22);
      g.fillStyle = '#E8D58A'; g.fillRect(dx - 2, base - 160, 4, 10);
    }
  }, '#16241C');
}
function midStrip() {
  const R = rng(4242);
  return strip(1200, 120, (g, w, h) => {
    for (let i = 0; i < 26; i++) {
      const x = R() * w, s = 0.7 + R() * 0.8;
      if (R() < 0.55) { // arbre
        g.fillStyle = '#2E4B39'; g.fillRect(x - 3 * s, h - 34 * s, 6 * s, 34 * s);
        g.fillStyle = R() > 0.5 ? '#3E6B4C' : '#4A7A57'; g.beginPath(); g.arc(x, h - 46 * s, 22 * s, 0, 7); g.fill();
        g.beginPath(); g.arc(x - 14 * s, h - 36 * s, 14 * s, 0, 7); g.fill(); g.beginPath(); g.arc(x + 14 * s, h - 38 * s, 15 * s, 0, 7); g.fill();
      } else { // pavillon / immeuble bas
        const bw = 50 * s, bh = 44 * s;
        g.fillStyle = R() > 0.5 ? '#C9B79A' : '#B7A58A'; g.fillRect(x, h - bh, bw, bh);
        poly(g, [[x - 4, h - bh], [x + bw / 2, h - bh - 18 * s], [x + bw + 4, h - bh]], '#8C5A48');
        g.fillStyle = '#5A6B70'; for (let k = 0; k < 3; k++) g.fillRect(x + 6 + k * (bw - 12) / 3, h - bh + 10, 8 * s, 10 * s);
      }
    }
    // talus
    g.fillStyle = '#3A5A45'; g.fillRect(0, h - 10, w, 10);
  }, '#1C3025');
}
// Fenêtres éclairées la nuit (même placement que midStrip, en plus simple)
function lightsStrip() {
  const R = rng(777);
  return strip(1600, 170, (g, w, h) => {
    for (let i = 0; i < 160; i++) { g.fillStyle = R() > 0.3 ? '#F5CF4A' : '#FFE7A3'; g.fillRect(R() * w, h - 20 - R() * 120, 2, 2); }
  });
}

export default {
  title: 'RER <b>Runner</b>', kicker: 'Arcade · de Versailles à Paris', width: 720, height: H, mobileWidth: 480,
  intro: 'Tu cours le long du RER C, de Versailles à Paris. Rose : saute par-dessus. Bleu : glisse dessous. Attrape les tranches de pomelo. C = café (invincible), N = pass Navigo (bouclier).',
  controls: 'ESPACE / ↑ : SAUTER (MAINTENIR = PLUS HAUT) · ↓ : GLISSER · TACTILE : TOUCHER = SAUTER, GLISSER VERS LE BAS',
  rewardText: '2 Pomels par point (obstacle franchi ou tranche attrapée).',
  dpad: `<button data-k="ArrowDown" aria-label="Glisser" style="grid-column:1">${icon('chevron').replace('<svg', '<svg style="transform:rotate(90deg)"')}</button><span></span><button data-k="ArrowUp" aria-label="Sauter" style="grid-column:3">${icon('chevron').replace('<svg', '<svg style="transform:rotate(-90deg)"')}</button>`,
  overTitle: (s) => `<b>${s}</b> point${s > 1 ? 's' : ''}`,

  create(canvas, api) {
    W = +canvas.dataset.w || 720;
    const c = ctx2d(canvas);
    const L = { far: [farStrip(0), farStrip(1), farStrip(2)], mid: midStrip(), lights: lightsStrip() };
    const PX = 96; // position du coureur
    let st, raf = 0, last = 0, acc = 0, running = false, paused = false;

    const reset = () => {
      st = { t: 0, dist: 0, speed: 300, score: 0, y: 0, vy: 0, grounded: true, coyote: 0, buffer: 0, hold: false, slide: 0, duck: false,
        obs: [], items: [], fx: [], nextAt: 520, station: 0, stationAt: null, banner: 0, msg: MSGS[0], train: null, trainIn: 3,
        cafe: 0, shield: false, dead: false, deadT: 0, shake: 0, zoneFade: 1, zone: 0, prevZone: 0, sinceStation: 0 };
    };

    // ── Actions ──
    const jump = () => { if (st.dead) return; st.buffer = 0.14; st.hold = true; };
    const doJump = () => { st.vy = -720; st.grounded = false; st.coyote = 0; st.buffer = 0; st.slide = 0; puff(PX + 10, GROUND, 6, '#C9B79A'); };
    const slide = (on) => { st.duck = on; if (on) { if (!st.grounded) st.vy = Math.max(st.vy, 700); else st.slide = Math.max(st.slide, 0.55); } };

    const puff = (x, y, n, col) => { for (let i = 0; i < n; i++) st.fx.push({ x, y, vx: -60 - Math.random() * 120, vy: -Math.random() * 80, life: 0.5, age: 0, r: 2 + Math.random() * 3, col }); };
    const sparkle = (x, y, n, cols) => { for (let i = 0; i < n; i++) { const a = Math.random() * 7, s = 60 + Math.random() * 160; st.fx.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: 0.6, age: 0, r: 2 + Math.random() * 2, col: cols[i % cols.length] }); } };

    // ── Génération : par distance, pour un espacement régulier ──
    const spawn = () => {
      const tier = Math.min(1, st.score / 60), x = st.dist + W + 40;
      const r = Math.random();
      let o;
      if (r < 0.26) o = { type: 'valise', w: 28, h: 30, y: 0 };
      else if (r < 0.44) o = { type: 'colis', w: 32, h: 26, y: 0 };
      else if (r < 0.58 && st.score > 3) o = { type: 'pigeon', w: 30, h: 16, y: -30, flap: Math.random() * 6 };
      else if (r < 0.74 && st.score > 6) o = { type: 'panneau', w: 70, h: 30, y: -34 };
      else if (r < 0.88 && st.score > 10) o = { type: 'barriere', w: 54, h: 44, y: 0 };
      else o = { type: 'valise', w: 28, h: 30, y: 0 };
      o.x = x; o.passed = false; o.msg = MSGS[Math.floor(Math.random() * MSGS.length)];
      st.obs.push(o);
      // tranches de pomelo : en arc au-dessus des obstacles au sol, en ligne sous les panneaux
      if (Math.random() < 0.55) {
        const n = 3 + Math.floor(Math.random() * 3);
        for (let i = 0; i < n; i++) {
          const k = (i + 0.5) / n;
          st.items.push(o.y < 0 && o.type === 'panneau'
            ? { kind: 'slice', x: x - 20 + i * 26, y: GROUND - 14 }
            : { kind: 'slice', x: x - 40 + k * (o.w + 80), y: GROUND - 70 - Math.sin(k * Math.PI) * 60 });
        }
      }
      // bonus rares
      if (Math.random() < 0.07) st.items.push({ kind: Math.random() < 0.5 ? 'cafe' : 'navigo', x: x + o.w + 120, y: GROUND - 80 });
      // combo : deuxième obstacle rapproché
      if (o.y === 0 && Math.random() < 0.15 + tier * 0.25) st.obs.push({ ...o, type: 'colis', w: 30, h: 24, x: x + o.w + 90 + Math.random() * 40, passed: false });
      const gap = (380 - tier * 120) * (0.8 + Math.random() * 0.6) + st.speed * 0.35;
      st.nextAt = st.dist + gap;
    };

    const nextStation = () => {
      st.station = Math.min(STATIONS.length - 1, st.station + 1);
      st.banner = 3.2; st.sinceStation = 0;
      st.stationAt = st.dist + W + 60; // le panneau de gare entre par la droite
      const z = ZONE(st.station);
      if (z !== st.zone) { st.prevZone = st.zone; st.zone = z; st.zoneFade = 0; }
      sparkle(PX + 10, GROUND - 60, 22, [C.zest, C.flesh, C.leaf]);
    };

    const hit = () => {
      if (st.cafe > 0) return false;
      if (st.shield) { st.shield = false; st.shake = 0.25; sparkle(PX + 10, GROUND - 30, 18, [C.sky, '#fff']); st.inv = 1; return false; }
      return true;
    };
    const die = () => { st.dead = true; st.deadT = 0; st.shake = 0.4; sparkle(PX + 10, GROUND - 30, 30, [C.flesh, C.zest]); };

    // ── Simulation à pas fixe ──
    const step = (dt) => {
      st.t += dt;
      st.fx = st.fx.filter((p) => ((p.age += dt) < p.life) && ((p.vy += 400 * dt), (p.x += p.vx * dt), (p.y += p.vy * dt), true));
      st.shake = Math.max(0, st.shake - dt);
      st.zoneFade = Math.min(1, st.zoneFade + dt * 0.6);
      if (st.dead) {
        st.deadT += dt;
        if (st.deadT > 0.9 && running) { running = false; api.over(st.score); }
        return;
      }
      const target = Math.min(760, 300 + st.score * 3 + st.station * 14) * (st.cafe > 0 ? 1.35 : 1);
      st.speed += (target - st.speed) * Math.min(1, dt * 2);
      st.dist += st.speed * dt;
      st.cafe = Math.max(0, st.cafe - dt); st.inv = Math.max(0, (st.inv || 0) - dt);
      st.banner = Math.max(0, st.banner - dt);
      st.slide = Math.max(0, st.slide - dt);

      // saut : tampon + temps de grâce
      st.buffer = Math.max(0, st.buffer - dt);
      st.coyote = st.grounded ? 0.09 : Math.max(0, st.coyote - dt);
      if (st.buffer > 0 && (st.grounded || st.coyote > 0)) doJump();
      st.vy += (st.hold && st.vy < 0 ? 1450 : 2600) * dt;
      st.y += st.vy * dt;
      if (st.y >= 0) { if (!st.grounded && st.vy > 300) puff(PX + 10, GROUND, 5, '#C9B79A'); st.y = 0; st.vy = 0; st.grounded = true; } else st.grounded = false;

      if (st.dist >= st.nextAt) spawn();

      // RER C qui passe au fond
      st.trainIn -= dt;
      if (!st.train && st.trainIn <= 0) { st.train = { x: W + 20, v: (Math.random() < 0.5 ? 1 : -1) * (180 + Math.random() * 160) }; if (st.train.v < 0) st.train.x = W + 20; else st.train.x = -620; st.msg = MSGS[Math.floor(Math.random() * MSGS.length)]; }
      if (st.train) { st.train.x -= (st.speed * 0.25 + st.train.v) * dt; if (st.train.x < -700 || st.train.x > W + 700) { st.train = null; st.trainIn = 5 + Math.random() * 7; } }

      // collisions (boîtes indulgentes)
      const sliding = st.grounded && (st.duck || st.slide > 0);
      const ph = sliding ? 22 : 46, pw = sliding ? 34 : 22, top = GROUND + st.y - ph;
      for (const o of st.obs) {
        const ox = o.x - st.dist, oy = GROUND + o.y - o.h;
        if (o.type === 'pigeon') o.flap += dt * 14;
        if (!o.hit && PX + 5 < ox + o.w - 4 && PX + pw - 5 > ox + 4 && top + 6 < oy + o.h && top + ph > oy + 4) {
          o.hit = true;
          if (hit()) { die(); return; }
        }
        if (!o.passed && ox + o.w < PX) {
          o.passed = true; st.score++; st.sinceStation++; api.score(st.score);
          if (st.sinceStation >= EVERY) nextStation();
        }
      }
      for (const it of st.items) {
        if (it.got) continue;
        const ix = it.x - st.dist;
        if (Math.abs(ix - (PX + pw / 2)) < 20 && it.y > top - 14 && it.y < top + ph + 10) {
          it.got = true;
          if (it.kind === 'slice') { st.score++; api.score(st.score); sparkle(ix, it.y, 6, [C.zest, C.flesh]); }
          if (it.kind === 'cafe') { st.cafe = 4; sparkle(ix, it.y, 14, ['#C08A5B', C.albedo]); }
          if (it.kind === 'navigo') { st.shield = true; sparkle(ix, it.y, 14, [C.sky, '#fff']); }
        }
      }
      st.obs = st.obs.filter((o) => o.x - st.dist > -120);
      st.items = st.items.filter((it) => it.x - st.dist > -40 && !it.got);
    };

    // ── Rendu ──
    const phaseAt = (t) => { const p = (t % 4 + 4) % 4; const i = Math.floor(p); return [i, (i + 1) % 4, p - i]; };
    const mix = (a, b, k) => { const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16); const ch = (s) => Math.round(((pa >> s) & 255) * (1 - k) + ((pb >> s) & 255) * k); return `rgb(${ch(16)},${ch(8)},${ch(0)})`; };
    const drawStrip = (s, speed, y, alpha = 1) => {
      const off = ((st.dist * speed) % s.w + s.w) % s.w;
      c.globalAlpha = alpha;
      for (let x = -off; x < W; x += s.w) c.drawImage(s.cv, x, y, s.w, s.h);
      c.globalAlpha = 1;
    };
    function draw() {
      const shake = st.shake > 0 ? (Math.random() - 0.5) * 8 * st.shake : 0;
      c.save(); c.translate(shake, shake * 0.5);
      // ciel : teintes sombres qui changent doucement avec les gares
      const [a, b, k] = phaseAt(st.station * 0.55 + st.sinceStation * 0.055);
      const g = c.createLinearGradient(0, 0, 0, GROUND);
      g.addColorStop(0, mix(SKIES[a][0], SKIES[b][0], k)); g.addColorStop(1, mix(SKIES[a][1], SKIES[b][1], k));
      c.fillStyle = g; c.fillRect(-10, -10, W + 20, GROUND + 10);
      const night = a === 3 ? 1 - k : b === 3 ? k : 0;
      // astre : une tranche de pomelo pâle
      const sunX = W * 0.8 - (st.dist * 0.01) % 40, sunY = 66;
      c.globalAlpha = 0.35; c.fillStyle = '#F5CF4A'; c.beginPath(); c.arc(sunX, sunY, 20, 0, 7); c.fill();
      c.fillStyle = '#0D1712'; c.beginPath(); c.arc(sunX, sunY, 16, 0, 7); c.fill();
      c.fillStyle = '#FF7C86'; for (let i = 0; i < 8; i++) { const a0 = i * 0.785 + 0.08; c.beginPath(); c.moveTo(sunX, sunY); c.arc(sunX, sunY, 14, a0, a0 + 0.62); c.fill(); }
      c.globalAlpha = 1;

      // lointain + proche : silhouettes (fondu entre zones)
      const farY = GROUND - 44 - 170;
      if (st.zoneFade < 1) drawStrip(L.far[st.prevZone], 0.06, farY, 1 - st.zoneFade);
      drawStrip(L.far[st.zone], 0.06, farY, st.zoneFade);
      if (night > 0.05) drawStrip(L.lights, 0.06, farY, night * 0.5);
      if (st.train) {
        const x = st.train.x, y = GROUND - 104;
        c.fillStyle = '#1E3126';
        for (let v = 0; v < 3; v++) rr(c, x + v * 206, y, 200, 56, 10), c.fill();
        c.fillStyle = '#2B4434';
        for (let v = 0; v < 3; v++) for (let i = 0; i < 6; i++) c.fillRect(x + v * 206 + 12 + i * 31, y + 10, 22, 10);
      }
      drawStrip(L.mid, 0.28, GROUND - 44 - 120 + 6);

      // caténaire et voies, en traits fins
      const pole = 220, offP = (st.dist * 0.7) % pole;
      c.strokeStyle = '#2A4234'; c.lineWidth = 1;
      c.beginPath();
      for (let x = -offP; x < W + pole; x += pole) { c.moveTo(x, 40); c.quadraticCurveTo(x + pole / 2, 52, x + pole, 40); }
      c.stroke();
      c.fillStyle = '#20342A';
      for (let x = -offP; x < W + pole; x += pole) { c.fillRect(x - 2, 36, 4, GROUND - 76); c.fillRect(x - 2, 38, 22, 3); }
      c.fillStyle = '#1A2A21'; c.fillRect(0, GROUND - 40, W, 12);
      c.fillStyle = '#2F4A3A'; c.fillRect(0, GROUND - 40, W, 2); c.fillRect(0, GROUND - 31, W, 2);

      // sol uni, ligne de quai
      const sx = st.stationAt != null ? st.stationAt - st.dist : null;
      c.fillStyle = '#0F1A14'; c.fillRect(0, GROUND - 28, W, H - GROUND + 28);
      c.fillStyle = '#16251C'; c.fillRect(0, GROUND, W, H - GROUND);
      const offG = st.dist % 48;
      c.fillStyle = '#1E3126'; for (let x = -offG; x < W; x += 48) c.fillRect(x, GROUND + 16, 22, 2);
      if (sx != null && sx < W + 900 && sx > -900) {
        const qx = sx - 40, qw = 860;
        c.fillStyle = '#1D2F25'; c.fillRect(qx, GROUND - 6, qw, H - GROUND + 6);
        c.fillStyle = 'rgba(245,207,74,.75)'; c.fillRect(qx, GROUND - 6, qw, 3);
        const px = sx + 160;
        c.fillStyle = '#20342A'; c.fillRect(px + 70, GROUND - 116, 4, 110);
        rr(c, px, GROUND - 146, 200, 34, 8); c.fillStyle = '#1C2D45'; c.fill();
        c.fillStyle = '#F5CF4A'; c.beginPath(); c.arc(px + 19, GROUND - 129, 10, 0, 7); c.fill();
        c.fillStyle = '#1C2D45'; c.font = '800 12px "Bricolage Grotesque", sans-serif'; c.textAlign = 'center'; c.fillText('C', px + 19, GROUND - 125);
        c.fillStyle = '#F4EFE6'; c.font = '700 14px "Bricolage Grotesque", sans-serif'; c.textAlign = 'left'; c.fillText(STATIONS[st.station], px + 38, GROUND - 124);
      }

      // tranches et bonus
      for (const it of st.items) {
        const x = it.x - st.dist, y = it.y + Math.sin(st.t * 5 + it.x) * 3;
        if (x < -30 || x > W + 30) continue;
        if (it.kind === 'slice') { c.fillStyle = '#F5CF4A'; c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); c.fillStyle = '#FF7C86'; c.beginPath(); c.arc(x, y, 4.5, 0, 7); c.fill(); }
        else {
          const col = it.kind === 'cafe' ? '#F5CF4A' : '#86D19A';
          c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 13, 0, 7); c.stroke();
          c.fillStyle = col; c.font = '800 13px "Bricolage Grotesque", sans-serif'; c.textAlign = 'center'; c.fillText(it.kind === 'cafe' ? 'C' : 'N', x, y + 5); c.textAlign = 'left';
        }
      }

      // obstacles : formes pleines, contour clair. Rose = saute, bleu = glisse dessous
      const JUMP = '#FF7C86', DUCK = '#9DB6FF', EDGE = 'rgba(244,239,230,.9)';
      const box = (x, y, w, h, r, col) => { rr(c, x, y, w, h, r); c.fillStyle = col; c.fill(); c.strokeStyle = EDGE; c.lineWidth = 2; c.stroke(); };
      for (const o of st.obs) {
        const x = o.x - st.dist, y = GROUND + o.y - o.h;
        if (x < -100 || x > W + 100) continue;
        if (o.y === 0) { c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x + o.w / 2, GROUND + 2, o.w / 2 + 4, 3, 0, 0, 7); c.fill(); }
        if (o.type === 'valise') {
          box(x, y + 6, o.w, o.h - 6, 5, JUMP);
          c.strokeStyle = EDGE; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 8, y + 6); c.lineTo(x + 8, y - 2); c.lineTo(x + o.w - 8, y - 2); c.lineTo(x + o.w - 8, y + 6); c.stroke();
        } else if (o.type === 'colis') {
          box(x, y, o.w, o.h, 3, JUMP);
          c.fillStyle = '#0D1712'; c.fillRect(x + o.w / 2 - 2, y + 2, 4, o.h - 4);
        } else if (o.type === 'barriere') {
          box(x, y + 6, o.w, o.h - 6, 4, JUMP);
          c.fillStyle = '#0D1712'; for (let i = 0; i < 3; i++) c.fillRect(x + 8 + i * 16, y + 12, 8, o.h - 18);
        } else if (o.type === 'panneau') {
          c.fillStyle = 'rgba(157,182,255,.35)'; c.fillRect(x + o.w / 2 - 1, 0, 2, y);
          box(x, y, o.w, o.h, 6, DUCK);
          c.fillStyle = '#0D1712'; c.font = '700 9px "IBM Plex Mono", monospace'; c.textAlign = 'center'; c.fillText(o.msg.slice(0, 12), x + o.w / 2, y + o.h / 2 + 3); c.textAlign = 'left';
          c.fillStyle = 'rgba(157,182,255,.6)'; c.beginPath(); c.moveTo(x + o.w / 2 - 6, y + o.h + 6); c.lineTo(x + o.w / 2 + 6, y + o.h + 6); c.lineTo(x + o.w / 2, y + o.h + 12); c.fill();
        } else if (o.type === 'pigeon') {
          const wy = Math.sin(o.flap) * 6;
          c.fillStyle = DUCK; c.strokeStyle = EDGE; c.lineWidth = 2;
          c.beginPath(); c.ellipse(x + 15, y + 9, 14, 7, -0.1, 0, 7); c.fill(); c.stroke();
          c.beginPath(); c.moveTo(x + 10, y + 7); c.lineTo(x + 18, y - 5 + wy); c.lineTo(x + 24, y + 7); c.closePath(); c.fill(); c.stroke();
          c.fillStyle = '#0D1712'; c.fillRect(x + 4, y + 5, 2, 2);
        }
      }

      // coureur
      drawRunner();

      // particules
      for (const p of st.fx) { c.globalAlpha = 1 - p.age / p.life; c.fillStyle = p.col; c.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r); }
      c.globalAlpha = 1;
      c.restore();

      // HUD : prochain arrêt + bonus
      rr(c, 12, 12, 250, 34, 10); c.fillStyle = 'rgba(5,9,10,.72)'; c.fill();
      c.fillStyle = '#F5CF4A'; c.beginPath(); c.arc(30, 29, 9, 0, 7); c.fill();
      c.fillStyle = '#1F3F8F'; c.font = '800 11px "Bricolage Grotesque", sans-serif'; c.textAlign = 'center'; c.fillText('C', 30, 33); c.textAlign = 'left';
      c.fillStyle = '#A3B4A8'; c.font = '500 9px "IBM Plex Mono", monospace'; c.fillText('PROCHAIN ARRÊT', 46, 25);
      c.fillStyle = '#F4EFE6'; c.font = '700 12px "Bricolage Grotesque", sans-serif'; c.fillText(STATIONS[Math.min(STATIONS.length - 1, st.station + 1)], 46, 39);
      for (let i = 0; i < EVERY; i++) { c.fillStyle = i < st.sinceStation ? '#F5CF4A' : 'rgba(244,239,230,.2)'; c.fillRect(46 + i * 19, 44, 15, 2); }
      let bx = W - 16;
      if (st.cafe > 0) { bx -= 70; rr(c, bx, 12, 70, 26, 8); c.fillStyle = 'rgba(192,138,91,.9)'; c.fill(); c.fillStyle = '#fff'; c.font = '700 11px "Bricolage Grotesque", sans-serif'; c.fillText(`CAFÉ ${st.cafe.toFixed(1)}`, bx + 10, 29); bx -= 8; }
      if (st.shield) { bx -= 64; rr(c, bx, 12, 64, 26, 8); c.fillStyle = 'rgba(122,63,176,.9)'; c.fill(); c.fillStyle = '#fff'; c.font = '700 11px "Bricolage Grotesque", sans-serif'; c.fillText('NAVIGO', bx + 10, 29); }
      // annonce de gare
      if (st.banner > 0) {
        const a = Math.min(1, st.banner, 3.2 - st.banner + 0.2);
        c.globalAlpha = Math.max(0, Math.min(1, a * 2));
        rr(c, W / 2 - Math.min(170, W / 2 - 20), 70, Math.min(340, W - 40), 54, 14); c.fillStyle = '#1F3F8F'; c.fill();
        c.fillStyle = '#A3C3FF'; c.font = '500 10px "IBM Plex Mono", monospace'; c.textAlign = 'center'; c.fillText('GARE ATTEINTE · ÇA ACCÉLÈRE', W / 2, 90);
        c.fillStyle = '#fff'; c.font = '800 20px "Bricolage Grotesque", sans-serif'; c.fillText(STATIONS[st.station], W / 2, 114); c.textAlign = 'left';
        c.globalAlpha = 1;
      }
      if (paused && !st.dead) { c.fillStyle = 'rgba(10,18,14,.7)'; c.fillRect(0, 0, W, H); c.fillStyle = C.text; c.textAlign = 'center'; c.font = '600 18px "IBM Plex Mono", monospace'; c.fillText('PAUSE', W / 2, H / 2); c.textAlign = 'left'; }
    }

    // Le coureur : une silhouette simple, manteau crème, bonnet et écharpe zeste
    const SKIN = '#F4EFE6', COAT = '#E9E0CF', BACK = '#9AA89D', ZEST = '#F5CF4A';
    const limb = (x, y, a1, a2, l1, l2, col, w) => {
      const kx = x + Math.sin(a1) * l1, ky = y + Math.cos(a1) * l1;
      c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(x, y); c.lineTo(kx, ky); c.lineTo(kx + Math.sin(a2) * l2, ky + Math.cos(a2) * l2); c.stroke();
    };
    function scarf(nx, ny, len, lift) {
      c.strokeStyle = ZEST; c.lineWidth = 4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(nx, ny);
      for (let i = 1; i <= 4; i++) c.lineTo(nx - i * len / 4, ny + lift * i + Math.sin(st.t * 14 - i * 1.3) * (1 + i * 0.7));
      c.stroke();
    }
    function headAt(hx, hy) {
      c.fillStyle = SKIN; c.beginPath(); c.arc(hx, hy, 7.5, 0, 7); c.fill();
      // bonnet zeste avec pompon
      c.fillStyle = ZEST; c.beginPath(); c.arc(hx, hy - 1, 8, Math.PI * 1.05, Math.PI * 1.95); c.closePath(); c.fill();
      c.fillRect(hx - 8, hy - 2.5, 16, 2.5);
      c.beginPath(); c.arc(hx - 2, hy - 9.5, 2.4, 0, 7); c.fill();
      c.fillStyle = '#0D1712'; c.beginPath(); c.arc(hx + 4, hy + 1.5, 1.2, 0, 7); c.fill();
    }
    function drawRunner() {
      const sliding = st.grounded && (st.duck || st.slide > 0) && !st.dead;
      const x = PX, base = GROUND + st.y;
      const ph = st.grounded && !st.dead ? st.dist / 30 : 0;
      const bob = st.grounded && !sliding ? Math.abs(Math.sin(ph)) * 2.5 : 0;
      c.save();
      if (st.inv > 0 && Math.floor(st.t * 20) % 2) c.globalAlpha = 0.4;
      if (st.cafe > 0) { c.fillStyle = 'rgba(245,207,74,.18)'; for (let i = 1; i <= 3; i++) { c.beginPath(); c.ellipse(x + 10 - i * 13, base - 24, 9, 18, 0, 0, 7); c.fill(); } }
      if (st.shield) { c.strokeStyle = 'rgba(134,209,154,.85)'; c.lineWidth = 2; c.beginPath(); c.arc(x + 11, base - 26, 32, 0, 7); c.stroke(); }
      c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(x + 11, GROUND + 2, 15 - Math.min(9, -st.y / 10), 3, 0, 0, 7); c.fill();
      if (st.dead) { c.translate(x + 11, base - 20); c.rotate(-Math.min(1.4, st.deadT * 4)); c.translate(-(x + 11), -(base - 20)); }

      if (sliding) {
        // glissade : allongé, pieds devant
        const hx = x + 6, hy = base - 7;
        limb(hx + 4, hy + 1, 1.45, 1.6, 10, 10, BACK, 4.5);
        c.strokeStyle = COAT; c.lineWidth = 11; c.lineCap = 'round';
        c.beginPath(); c.moveTo(hx + 4, hy); c.lineTo(hx - 8, hy - 7); c.stroke();
        limb(hx + 4, hy, 1.3, 1.75, 10, 11, COAT, 4.5);
        scarf(hx - 10, hy - 11, 18, 0.15);
        limb(hx - 6, hy - 7, 1.9, 1.7, 7, 7, SKIN, 4);
        headAt(hx - 13, hy - 14);
        c.restore(); return;
      }

      const lean = st.grounded ? 0.18 : 0.08;
      const hipX = x + 10, hipY = base - 19 - bob;
      const shX = hipX + Math.sin(lean) * 17, shY = hipY - 17;
      let lA, lB, aA, aB;
      if (!st.grounded) {
        const up = st.vy < 0;
        lA = [0.9, up ? -0.5 : -0.1]; lB = [-0.35, -1.3];
        aA = [up ? 2.4 : 1.6, up ? 2.9 : 2.3]; aB = [-0.9, -0.2];
      } else {
        const sA = Math.sin(ph), sB = Math.sin(ph + Math.PI);
        const knee = (p) => -(0.25 + Math.max(0, Math.cos(p)) * 1.25);
        lA = [0.12 + sA * 0.75, 0]; lA[1] = lA[0] + knee(ph);
        lB = [0.12 + sB * 0.75, 0]; lB[1] = lB[0] + knee(ph + Math.PI);
        aA = [-sA * 0.85, -sA * 0.85 + 1.4]; aB = [-sB * 0.85, -sB * 0.85 + 1.4];
      }
      // membres arrière (plus sombres), corps, membres avant
      limb(hipX, hipY, lB[0], lB[1], 10, 10, BACK, 4.5);
      limb(shX, shY + 2, aB[0], aB[1], 8, 8, BACK, 4);
      c.strokeStyle = COAT; c.lineWidth = 12; c.lineCap = 'round';
      c.beginPath(); c.moveTo(hipX, hipY); c.lineTo(shX, shY); c.stroke();
      // pan du manteau
      c.fillStyle = COAT; c.beginPath(); c.moveTo(hipX - 6, hipY - 2); c.lineTo(hipX + 6, hipY - 2); c.lineTo(hipX + 4, hipY + 5); c.lineTo(hipX - 8 - (st.grounded ? 0 : 2), hipY + 4); c.fill();
      limb(hipX, hipY, lA[0], lA[1], 10, 10, COAT, 4.5);
      scarf(shX - 1, shY - 1, st.grounded ? 16 + Math.min(6, st.speed / 120) : 14, st.grounded ? 0.3 : (st.vy < 0 ? 1.2 : -0.8));
      limb(shX, shY + 2, aA[0], aA[1], 8, 8, SKIN, 4);
      headAt(shX + 2, shY - 9);
      c.restore();
    }

    // ── Boucle (pas fixe, s'arrête quand l'onglet est caché) ──
    const frame = (t) => {
      raf = requestAnimationFrame(frame);
      if (!last) last = t;
      acc += Math.min(100, t - last); last = t;
      while (acc >= 1000 / 60) { if (running && !paused) step(1 / 60); acc -= 1000 / 60; }
      draw();
    };
    raf = requestAnimationFrame(frame);

    // ── Contrôles tactiles : toucher = saut, glisser vers le bas = glissade ──
    let touch = null;
    const down = (e) => { if (!running) return; e.preventDefault(); touch = { y: e.clientY, slid: false }; jump(); };
    const move = (e) => { if (!touch || touch.slid) return; if (e.clientY - touch.y > 22) { touch.slid = true; st.buffer = 0; if (st.vy < 0) st.vy = 200; slide(true); setTimeout(() => slide(false), 380); } };
    const up = () => { touch = null; if (st) st.hold = false; };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    reset();
    return {
      idle() { reset(); },
      start() { reset(); paused = false; running = true; last = 0; acc = 0; },
      key(e, isDown) {
        const k = e.key;
        if (k === ' ' || k === 'ArrowUp' || k === 'z' || k === 'w') { if (isDown) jump(); else st.hold = false; }
        if (k === 'ArrowDown' || k === 's') slide(isDown);
      },
      pause() { paused = true; }, togglePause() { paused = !paused; },
      dispose() { cancelAnimationFrame(raf); ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'].forEach((ev, i) => canvas.removeEventListener(ev, [down, move, up, up][i])); },
    };
  },
};
