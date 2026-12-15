// ═══════════════════════════════════════════════════════════
// RER RUNNER — tu cours le long du RER C, de Versailles à Paris.
// Vue de côté, décors en parallaxe pré-rendus (un drawImage par couche),
// gare tous les 12 obstacles, cycle jour/nuit, café et pass Navigo. Score = distance (comme le jeu du dinosaure).
// ═══════════════════════════════════════════════════════════
import { C, ctx2d, rr, slice } from './common.js';
import { icon } from '../lib/icons.js';
import { createRun, H, GROUND, PX, EVERY, MSGS, ZONE } from './rer-core.js';

// Largeur logique : 720 sur ordinateur, 480 sur téléphone (cadre moins écrasé)
let W = 720;
const STATIONS = ['Versailles-Château', 'Porchefontaine', 'Viroflay-RG', 'Chaville-Vélizy', 'Meudon-Val-Fleury', 'Issy', 'Issy-Val-de-Seine',
  'Javel', 'Champ de Mars', 'Pont de l’Alma', 'Invalides', 'Musée d’Orsay', 'Saint-Michel', 'Austerlitz', 'Bibliothèque F. Mitterrand'];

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
  intro: 'Tu cours le long du RER C, de Versailles à Paris. Le score, c’est la distance parcourue (1 point tous les quelques mètres), comme le jeu du dinosaure : 250, c’est bien, 450, c’est un record. Rose : saute par-dessus (appui court = petit saut). Bleu : glisse dessous. Violet (pigeon) : reste au sol. Ça part vite et les obstacles se resserrent : une partie dure une minute ou deux. Tranche de pomelo = +1. C = café (3 s invincible), N = pass Navigo (bouclier).',
  controls: 'ESPACE / ↑ : SAUTER (APPUI COURT = PETIT SAUT, MAINTENIR = PLUS HAUT) · ↓ : GLISSER · TACTILE : TOUCHER = SAUTER, GLISSER VERS LE BAS',
  rewardText: '1 Pomel par point (la distance parcourue, +1 par tranche attrapée).',
  dpad: `<button data-k="ArrowDown" aria-label="Glisser" style="grid-column:1">${icon('chevron').replace('<svg', '<svg style="transform:rotate(90deg)"')}</button><span></span><button data-k="ArrowUp" aria-label="Sauter" style="grid-column:3">${icon('chevron').replace('<svg', '<svg style="transform:rotate(-90deg)"')}</button>`,
  overTitle: (s) => `<b>${s}</b> point${s > 1 ? 's' : ''}`,

  create(canvas, api) {
    W = +canvas.dataset.w || 720;
    const c = ctx2d(canvas);
    const L = { far: [farStrip(0), farStrip(1), farStrip(2)], mid: midStrip(), lights: lightsStrip() };
    let st, run, raf = 0, last = 0, acc = 0, running = false, paused = false;

    const puff = (x, y, n, col) => { for (let i = 0; i < n; i++) st.fx.push({ x, y, vx: -60 - Math.random() * 120, vy: -Math.random() * 80, life: 0.5, age: 0, r: 2 + Math.random() * 3, col }); };
    const sparkle = (x, y, n, cols) => { for (let i = 0; i < n; i++) { const a = Math.random() * 7, s = 60 + Math.random() * 160; st.fx.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: 0.6, age: 0, r: 2 + Math.random() * 2, col: cols[i % cols.length] }); } };

    // Les règles vivent dans rer-core.js ; ici on ne fait que réagir à ce qui s'y passe (particules, sons, score)
    const reset = () => {
      run = createRun({ W, on: (ev, d) => {
        if (ev === 'jump') puff(PX + 10, GROUND, 6, '#C9B79A');
        else if (ev === 'land') puff(PX + 10, GROUND, 5, '#C9B79A');
        else if (ev === 'score') api.score(st.score);
        else if (ev === 'slice') sparkle(d.x, d.y, 6, [C.zest, C.flesh]);
        else if (ev === 'cafe') sparkle(d.x, d.y, 14, ['#C08A5B', C.albedo]);
        else if (ev === 'navigo') sparkle(d.x, d.y, 14, [C.sky, '#fff']);
        else if (ev === 'shield') sparkle(PX + 10, GROUND - 30, 18, [C.sky, '#fff']);
        else if (ev === 'station') sparkle(PX + 10, GROUND - 60, 22, [C.zest, C.flesh, C.leaf]);
        else if (ev === 'die') sparkle(PX + 10, GROUND - 30, 30, [C.flesh, C.zest]);
      } });
      st = run.st;
      Object.assign(st, { fx: [], msg: MSGS[0], train: null, trainIn: 3 });
      if (import.meta.env.VITE_TEST_ALL) window.__rer = run; // site de test uniquement : pilotage par les scripts de capture
    };

    // ── Simulation à pas fixe : règles (core) + décor vivant (particules, train du fond) ──
    const step = (dt) => {
      run.step(dt);
      st.fx = st.fx.filter((p) => ((p.age += dt) < p.life) && ((p.vy += 400 * dt), (p.x += p.vx * dt), (p.y += p.vy * dt), true));
      if (st.dead) { if (st.deadT > 0.9 && running) { running = false; api.over(st.score); } return; }
      st.trainIn -= dt;
      if (!st.train && st.trainIn <= 0) { st.train = { x: W + 20, v: (Math.random() < 0.5 ? 1 : -1) * (180 + Math.random() * 160) }; if (st.train.v < 0) st.train.x = W + 20; else st.train.x = -620; st.msg = MSGS[Math.floor(Math.random() * MSGS.length)]; }
      if (st.train) { st.train.x -= (st.speed * 0.25 + st.train.v) * dt; if (st.train.x < -700 || st.train.x > W + 700) { st.train = null; st.trainIn = 5 + Math.random() * 7; } }
    };
    const jump = () => run.jump();
    const slide = (on) => run.slide(on);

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
      // voie au premier plan : traverses qui défilent à la vitesse du coureur, rail avec reflet
      const offG = st.dist % 34;
      c.fillStyle = '#1B2C22'; for (let x = -offG; x < W; x += 34) c.fillRect(x, GROUND + 14, 18, H - GROUND - 14);
      c.fillStyle = '#2C4636'; c.fillRect(0, GROUND + 20, W, 3); c.fillStyle = 'rgba(244,239,230,.16)'; c.fillRect(0, GROUND + 20, W, 1);
      c.fillStyle = '#2C4636'; c.fillRect(0, GROUND + 38, W, 3); c.fillStyle = 'rgba(244,239,230,.1)'; c.fillRect(0, GROUND + 38, W, 1);
      // bord de quai (bande d'éveil) qui défile
      const offQ = st.dist % 12;
      c.fillStyle = 'rgba(245,207,74,.22)'; for (let x = -offQ; x < W; x += 12) c.fillRect(x, GROUND + 3, 6, 3);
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
        if (it.kind === 'slice') slice(c, x, y, 7.5, st.t * 2 + it.x * 0.01, 8);
        else {
          const col = it.kind === 'cafe' ? '#F5CF4A' : '#86D19A';
          c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 13, 0, 7); c.stroke();
          c.fillStyle = col; c.font = '800 13px "Bricolage Grotesque", sans-serif'; c.textAlign = 'center'; c.fillText(it.kind === 'cafe' ? 'C' : 'N', x, y + 5); c.textAlign = 'left';
        }
      }

      // obstacles : de vrais objets du quai, mais toujours la même couleur de « consigne »
      // Rose = saute par-dessus · Bleu = glisse dessous · Violet = reste au sol
      const JUMP = '#FF7C86', JUMP_D = '#D9566A', JUMP_L = '#FFB7BE', DUCK = '#9DB6FF', STAY = '#C9A6D9', EDGE = 'rgba(244,239,230,.92)', INK = '#0D1712';
      const box = (x, y, w, h, r, col) => { rr(c, x, y, w, h, r); c.fillStyle = col; c.fill(); c.strokeStyle = EDGE; c.lineWidth = 2; c.stroke(); };
      const shade = (x, y, w, h, r) => { c.save(); rr(c, x, y, w, h, r); c.clip(); c.fillStyle = JUMP_D; c.fillRect(x + w * 0.68, y, w, h); c.fillStyle = JUMP_L; c.fillRect(x, y, w, 3); c.restore(); };
      for (const o of st.obs) {
        const x = o.x - st.dist, y = GROUND + o.y - o.h;
        if (x < -120 || x > W + 120) continue;
        if (o.y === 0) { c.fillStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.ellipse(x + o.w / 2 + 3, GROUND + 2, o.w / 2 + 6, 3.5, 0, 0, 7); c.fill(); }
        if (o.type === 'valise') {
          // valise cabine : poignée télescopique, sangles, roulettes
          c.strokeStyle = EDGE; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 9, y + 7); c.lineTo(x + 9, y - 4); c.lineTo(x + o.w - 9, y - 4); c.lineTo(x + o.w - 9, y + 7); c.stroke();
          box(x, y + 6, o.w, o.h - 10, 5, JUMP); shade(x, y + 6, o.w, o.h - 10, 5);
          c.fillStyle = 'rgba(13,23,18,.45)'; c.fillRect(x + 7, y + 9, 2, o.h - 16); c.fillRect(x + o.w - 9, y + 9, 2, o.h - 16);
          c.fillStyle = INK; for (const wx of [x + 6, x + o.w - 6]) { c.beginPath(); c.arc(wx, GROUND - 2.5, 2.8, 0, 7); c.fill(); }
        } else if (o.type === 'colis') {
          // carton en légère perspective : dessus clair, scotch, étiquette « fragile »
          box(x, y + 4, o.w, o.h - 4, 2, JUMP); shade(x, y + 4, o.w, o.h - 4, 2);
          c.fillStyle = JUMP_L; c.beginPath(); c.moveTo(x + 1, y + 4); c.lineTo(x + 6, y); c.lineTo(x + o.w + 3, y); c.lineTo(x + o.w - 1, y + 4); c.fill();
          c.strokeStyle = EDGE; c.lineWidth = 1.5; c.stroke();
          c.fillStyle = 'rgba(244,239,230,.55)'; c.fillRect(x + o.w / 2 - 2, y + 4, 4, o.h - 4);
          c.fillStyle = '#F6EBD3'; c.fillRect(x + 4, y + 11, 9, 6); c.fillStyle = JUMP_D; c.fillRect(x + 5, y + 13, 7, 1.5);
        } else if (o.type === 'rangee') {
          // rangée de sièges de quai (3 coques sur une poutre)
          c.fillStyle = INK; c.fillRect(x + 8, GROUND - 12, 4, 12); c.fillRect(x + o.w - 12, GROUND - 12, 4, 12);
          box(x + 2, GROUND - 16, o.w - 4, 6, 3, JUMP_D);
          const sw = (o.w - 8) / 3;
          for (let i = 0; i < 3; i++) {
            const sx2 = x + 4 + i * sw;
            box(sx2 + 2, y, sw - 4, o.h - 18, 7, JUMP); shade(sx2 + 2, y, sw - 4, o.h - 18, 7);
            box(sx2, GROUND - 20, sw, 6, 3, JUMP);
          }
        } else if (o.type === 'barriere') {
          // barrière Vauban : tubes, barreaux, pieds
          c.fillStyle = 'rgba(255,124,134,.16)'; c.fillRect(x + 4, y + 6, o.w - 8, o.h - 14);
          c.lineCap = 'round';
          c.strokeStyle = EDGE; c.lineWidth = 6; c.strokeRect(x + 4, y + 6, o.w - 8, o.h - 14);
          c.strokeStyle = JUMP; c.lineWidth = 3.5; c.strokeRect(x + 4, y + 6, o.w - 8, o.h - 14);
          c.lineWidth = 2; c.strokeStyle = JUMP_L; for (let i = 1; i < 6; i++) { const bx2 = x + 4 + i * (o.w - 8) / 6; c.beginPath(); c.moveTo(bx2, y + 7); c.lineTo(bx2, y + o.h - 9); c.stroke(); }
          c.strokeStyle = EDGE; c.lineWidth = 2.5; for (const fx of [x + 4, x + o.w - 4]) { c.beginPath(); c.moveTo(fx - 7, GROUND); c.lineTo(fx, y + o.h - 8); c.lineTo(fx + 7, GROUND); c.stroke(); }
          c.lineCap = 'butt';
        } else if (o.type === 'panneau') {
          // écran d'info voyageurs suspendu : texte qui défile, flèches qui clignotent dessous
          c.strokeStyle = 'rgba(157,182,255,.55)'; c.lineWidth = 2;
          c.beginPath(); c.moveTo(x + 12, 0); c.lineTo(x + 12, y); c.moveTo(x + o.w - 12, 0); c.lineTo(x + o.w - 12, y); c.stroke();
          box(x - 2, y - 2, o.w + 4, o.h + 4, 7, DUCK);
          rr(c, x + 3, y + 3, o.w - 6, o.h - 6, 4); c.fillStyle = '#0E1A33'; c.fill();
          c.save(); rr(c, x + 3, y + 3, o.w - 6, o.h - 6, 4); c.clip();
          c.fillStyle = '#F5CF4A'; c.font = '700 10px "IBM Plex Mono", monospace';
          const txt = o.msg + '   ·   ', tw = c.measureText(txt).width, sc2 = (st.t * 40) % tw;
          c.fillText(txt + txt, x + 6 - sc2, y + o.h / 2 + 4);
          c.restore();
          if (Math.floor(st.t * 4) % 2) { c.fillStyle = 'rgba(157,182,255,.8)'; for (const ax of [x + o.w / 2 - 14, x + o.w / 2 + 14]) { c.beginPath(); c.moveTo(ax - 5, y + o.h + 6); c.lineTo(ax + 5, y + o.h + 6); c.lineTo(ax, y + o.h + 11); c.fill(); } }
        } else if (o.type === 'pigeon') {
          // pigeon parisien : cou irisé, bec, aile qui bat
          const wy = Math.sin(o.flap) * 7;
          c.fillStyle = STAY; c.strokeStyle = EDGE; c.lineWidth = 2;
          c.beginPath(); c.moveTo(x + 26, y + 9); c.lineTo(x + 33, y + 5); c.lineTo(x + 33, y + 13); c.closePath(); c.fill(); c.stroke();
          c.beginPath(); c.ellipse(x + 16, y + 9, 13, 7, -0.08, 0, 7); c.fill(); c.stroke();
          c.beginPath(); c.arc(x + 4, y + 5, 5, 0, 7); c.fill(); c.stroke();
          c.fillStyle = '#7FD1B0'; c.beginPath(); c.ellipse(x + 8, y + 9, 4, 3.5, 0, 0, 7); c.fill();
          c.fillStyle = '#F5CF4A'; c.beginPath(); c.moveTo(x - 1, y + 4); c.lineTo(x - 5, y + 6); c.lineTo(x - 1, y + 7); c.fill();
          c.fillStyle = INK; c.fillRect(x + 2, y + 3, 2, 2);
          c.fillStyle = '#E8D6F0'; c.strokeStyle = EDGE; c.beginPath(); c.moveTo(x + 12, y + 7); c.quadraticCurveTo(x + 18, y - 6 + wy, x + 27, y - 3 + wy); c.lineTo(x + 22, y + 8); c.closePath(); c.fill(); c.stroke();
        }
      }

      // traînées de vitesse : apparaissent au-delà de ~55 km/h et s'allongent avec la vitesse
      const sp = Math.min(1, Math.max(0, (st.speed - 600) / 450));
      if (sp > 0 && !st.dead) {
        c.fillStyle = `rgba(244,239,230,${(0.05 + sp * 0.1).toFixed(3)})`;
        for (let i = 0; i < 9; i++) {
          const ly = 34 + ((i * 53) % (GROUND - 60)), len = 30 + sp * 90 + (i % 3) * 20;
          const lx = W - ((st.dist * (1.4 + (i % 4) * 0.25) + i * 211) % (W + len * 2));
          c.fillRect(lx, ly, len, 1.5);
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
      for (let i = 0; i < EVERY; i++) { c.fillStyle = i < st.sinceStation ? '#F5CF4A' : 'rgba(244,239,230,.2)'; c.fillRect(46 + i * 16, 44, 12, 2); }
      // compteur de vitesse sous le prochain arrêt (580 px/s ≈ 58 km/h)
      const kmh = Math.round(st.speed / 10), fill = Math.min(1, Math.max(0, (st.speed - 580) / 520));
      rr(c, 12, 52, 138, 18, 7); c.fillStyle = 'rgba(5,9,10,.6)'; c.fill();
      c.fillStyle = '#F4EFE6'; c.font = '700 9px "IBM Plex Mono", monospace'; c.fillText(`${kmh} KM/H`, 20, 64);
      rr(c, 82, 59, 60, 4, 2); c.fillStyle = 'rgba(244,239,230,.15)'; c.fill();
      if (fill > 0.01) { rr(c, 82, 59, 60 * fill, 4, 2); c.fillStyle = fill > 0.8 ? '#FF7C86' : '#F5CF4A'; c.fill(); }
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
    const move = (e) => { if (!touch || touch.slid) return; if (e.clientY - touch.y > 22) { touch.slid = true; st.buffer = 0; run.release(); slide(true); setTimeout(() => slide(false), 380); } };
    const up = () => { touch = null; if (st) run.release(); };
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
        if (k === ' ' || k === 'ArrowUp' || k === 'z' || k === 'w') { if (isDown) jump(); else run.release(); }
        if (k === 'ArrowDown' || k === 's') slide(isDown);
      },
      pause() { paused = true; }, togglePause() { paused = !paused; },
      dispose() { cancelAnimationFrame(raf); ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'].forEach((ev, i) => canvas.removeEventListener(ev, [down, move, up, up][i])); },
    };
  },
};
