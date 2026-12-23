/* ═══ Animations de combat (23 déc. 2026) ═══
   Une animation dessinée par attaque (table FX, une entrée par id de PM_MOVES), jouée sur une toile posée
   au-dessus du terrain. Le moteur calcule tout le tour d'un coup : ici on le REJOUE, dans l'ordre. Barres de vie,
   journal, K.O. et écran de fin n'apparaissent qu'au moment de l'impact (jamais avant : pas de spoil).
   Toucher le terrain = passer. Réglage « animations réduites » : effets gardés, sans secousse, éclair ni élan. */
(function () {
  const TAU = Math.PI * 2, cl = (v) => Math.max(0, Math.min(1, v)), ph = (p, a, b) => cl((p - a) / (b - a)), mix = (a, b, k) => a + (b - a) * k;
  const out = (p) => 1 - (1 - p) ** 3, bell = (p) => Math.sin(Math.PI * cl(p));
  const calm = () => document.documentElement.dataset.motion === 'reduce';

  /* ── Briques de dessin. Unité : 100 = la taille d'un PokePom. c.A = lanceur, c.D = cible, c.dir = sens de l'attaque ── */
  const al = (g, a) => { g.globalAlpha = cl(a); };
  function glow(g, x, y, r, col, a = 1) { if (r <= 0 || a <= 0) return; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(0.35, col + 'AA'); q.addColorStop(1, col + '00'); g.save(); al(g, a); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.restore(); }
  function ring(g, x, y, r, w, col, a = 1, sq = 1) { if (r <= 0 || a <= 0) return; g.save(); al(g, a); g.strokeStyle = col; g.lineWidth = Math.max(0.5, w); g.beginPath(); g.ellipse(x, y, r, r * sq, 0, 0, TAU); g.stroke(); g.restore(); }
  function dot(g, x, y, r, col, a = 1) { if (r <= 0 || a <= 0) return; g.save(); al(g, a); g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.restore(); }
  function poly(g, pts, col, a = 1, line) { g.save(); al(g, a); g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath(); g.fillStyle = col; g.fill(); if (line) { g.strokeStyle = line; g.lineWidth = 1.4; g.lineJoin = 'round'; g.stroke(); } g.restore(); }
  function star(g, x, y, r, col, a = 1, n = 4, w = 0.28, rot = 0) { if (r <= 0) return; const q = []; for (let i = 0; i < n * 2; i++) { const t = rot + i * Math.PI / n - Math.PI / 2, s = i % 2 ? r * w : r; q.push([x + Math.cos(t) * s, y + Math.sin(t) * s]); } poly(g, q, col, a); }
  function line(g, pts, cols, a = 1) { g.save(); al(g, a); g.lineCap = 'round'; g.lineJoin = 'round'; cols.forEach(([col, w]) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.stroke(); }); g.restore(); }
  const ELEC = [['#4A78FF88', 11], ['#FFD91F', 5], ['#FFFFF0', 2]], BLEU = [['#1D6CFF88', 11], ['#5CD6FF', 5], ['#F2FEFF', 2]];
  function bolt(c, x1, y1, x2, y2, cols = ELEC, a = 1, amp = 12, k = 0) { const n = 8, q = [[x1, y1]], L = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / L, ny = (x2 - x1) / L, f = Math.floor(c.t / 55) * 17 + k * 31; for (let i = 1; i < n; i++) { const o = (c.r(f + i) - 0.5) * 2 * amp; q.push([mix(x1, x2, i / n) + nx * o, mix(y1, y2, i / n) + ny * o]); } q.push([x2, y2]); line(c.g, q, cols, a); }
  function flame(g, x, y, r, cols = ['#FF4A0E', '#FFA51F', '#FFF1A0'], a = 1, sway = 0) { if (r <= 0) return; g.save(); al(g, a); cols.forEach((col, i) => { const q = r * (1 - i * 0.32), b = y + r * 0.25; g.fillStyle = col; g.beginPath(); g.moveTo(x + sway * q, b - q * 2.5); g.quadraticCurveTo(x + q * 1.25, b - q * 0.7, x, b); g.quadraticCurveTo(x - q * 1.25, b - q * 0.7, x + sway * q, b - q * 2.5); g.fill(); }); g.restore(); }
  function leaf(g, x, y, r, rot, col = '#58C441', a = 1) { g.save(); al(g, a); g.translate(x, y); g.rotate(rot); g.fillStyle = col; g.beginPath(); g.moveTo(-r, 0); g.quadraticCurveTo(0, -r * 0.95, r, 0); g.quadraticCurveTo(0, r * 0.95, -r, 0); g.fill(); g.strokeStyle = '#E4FFC8'; g.lineWidth = r * 0.12; g.beginPath(); g.moveTo(-r * 0.8, 0); g.lineTo(r * 0.8, 0); g.stroke(); g.restore(); }
  function flake(g, x, y, r, rot, a = 1) { g.save(); al(g, a); g.translate(x, y); g.rotate(rot); g.lineCap = 'round'; [['#5AB4E8', r * 0.34], ['#FFFFFF', r * 0.18]].forEach(([col, w]) => { g.strokeStyle = col; g.lineWidth = w; for (let i = 0; i < 3; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(-r, 0); g.lineTo(r, 0); g.stroke(); } }); g.restore(); }
  function shard(g, x, y, r, rot, cols = ['#BDF1FF', '#FFFFFF', '#4FB2E6'], a = 1) { const f = (u, v) => [x + Math.cos(rot) * u - Math.sin(rot) * v, y + Math.sin(rot) * u + Math.cos(rot) * v]; poly(g, [f(r, 0), f(0, r * 0.3), f(-r * 0.6, 0), f(0, -r * 0.3)], cols[0], a, cols[2]); poly(g, [f(r, 0), f(0, -r * 0.3), f(-r * 0.6, 0)], cols[1], a * 0.8); }
  function rock(c, x, y, r, rot, i, cols = ['#8C8494', '#C9C2CE', '#4A4452'], a = 1) { const q = []; for (let k = 0; k < 7; k++) { const t = rot + k / 7 * TAU, s = r * (0.75 + 0.35 * c.r(i * 9 + k)); q.push([x + Math.cos(t) * s, y + Math.sin(t) * s]); } poly(c.g, q, cols[0], a, cols[2]); poly(c.g, [q[4], q[5], q[6], [x, y]], cols[1], a); }
  function slash(g, x, y, L, ang, p, cols, w = 13) { // croissant qui se dessine puis s'efface
    const a0 = -0.95, hd = mix(a0, 0.95, out(ph(p, 0, 0.5))), tl = mix(a0, 0.95, ph(p, 0.35, 1)); if (hd <= tl) return;
    g.save(); g.translate(x, y); g.rotate(ang); cols.forEach((col, i) => { const q = w * (1 - i * 0.33); g.fillStyle = col; al(g, 1 - ph(p, 0.75, 1)); g.beginPath(); for (let k = 0; k <= 12; k++) { const t = mix(tl, hd, k / 12); g[k ? 'lineTo' : 'moveTo'](Math.sin(t) * L, L * 0.75 - Math.cos(t) * L); } for (let k = 12; k >= 0; k--) { const t = mix(tl, hd, k / 12), m = L - q * Math.sin(Math.PI * k / 12); g.lineTo(Math.sin(t) * m, L * 0.75 - Math.cos(t) * m); } g.fill(); }); g.restore();
  }
  function beam(c, x1, y1, x2, y2, w, p, cols) { // jet ondulant qui part de 1, atteint 2, puis se vide
    const h = ph(p, 0, 0.35), t = ph(p, 0.72, 1), L0 = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / L0, ny = (x2 - x1) / L0; if (h <= t) return;
    cols.forEach((col, i) => { const up = [], dn = []; for (let n = 0; n <= 22; n++) { const k = mix(t, h, n / 22), q = w * (1 - i * 0.32) * (0.38 + 0.3 * k) * Math.min(1, n / 3) + Math.sin(k * 17 - c.t / 32 + i * 1.7) * 3.2, o = Math.sin(k * 6 - c.t / 70) * 5, X = mix(x1, x2, k) + nx * o, Y = mix(y1, y2, k) + ny * o; up.push([X + nx * q, Y + ny * q]); dn.unshift([X - nx * q, Y - ny * q]); } poly(c.g, [...up, ...dn], col, 0.94); });
  }
  const parts = (c, n, f, s = 0) => { for (let i = 0; i < n; i++) f(i, c.r(s + i * 4), c.r(s + i * 4 + 1), c.r(s + i * 4 + 2)); };
  const burst = (c, x, y, p, n, R, f, s = 50) => { if (p <= 0 || p >= 1) return; parts(c, n, (i, a, b, d) => { const t = (i + a * 0.8) / n * TAU, q = out(p) * R * (0.55 + 0.6 * b); f(x + Math.cos(t) * q, y + Math.sin(t) * q + p * p * 14, (1 - p) * (0.6 + 0.6 * d), t, i); }, s); };
  const L = (c, k, h = 0) => [mix(c.A.x, c.D.x, k), mix(c.A.y, c.D.y, k) - Math.sin(Math.PI * k) * h];
  const veil = (c, col, a) => { if (a <= 0) return; c.g.save(); al(c.g, a); c.g.fillStyle = col; c.g.fillRect(0, 0, c.W, c.H); c.g.restore(); };
  const flash = (c, p, at, col = '#FFFFFF', a = 0.55) => { if (!c.calm) veil(c, col, a * (1 - ph(p, at, at + 0.14)) * (p >= at ? 1 : 0)); };
  const plus = (g, x, y, r, a) => { g.save(); al(g, a); g.fillStyle = '#1F8F4A'; g.fillRect(x - r * 1.15, y - r * 0.5, r * 2.3, r); g.fillRect(x - r * 0.5, y - r * 1.15, r, r * 2.3); g.fillStyle = '#A6FFB8'; g.fillRect(x - r, y - r * 0.32, r * 2, r * 0.64); g.fillRect(x - r * 0.32, y - r, r * 0.64, r * 2); g.restore(); };
  /* Effets peints (public/legacy/fx/*.webp, générés en local puis détourés). (x, y) = milieu du BAS de l'image (ou son centre avec mid), h = hauteur.
     w largeur forcée, sx étirement, reveal 0..1 = sort du sol, sway = ondulation qui grandit vers le haut, rot, a */
  const FXV = 5, ART = {};
  let TRACK = null;
  function art(n) { let m = ART[n]; if (!m) { m = ART[n] = new Image(); m.decoding = 'async'; m.src = new URL('legacy/fx/' + n + '.webp?v=' + FXV, document.baseURI).href; } if (TRACK) TRACK.add(m); return m; }
  const ready = (m) => m.complete && m.naturalWidth > 0;
  let BUF = null;
  function buf(w, h) { if (!BUF) BUF = document.createElement('canvas').getContext('2d'); const k = BUF.canvas; if (k.width < w) k.width = w; if (k.height < h) k.height = h; BUF.clearRect(0, 0, k.width, k.height); return BUF; }
  function pic(c, n, x, y, h, o = {}) {
    const m = art(n), g = c.g, a = o.a === undefined ? 1 : o.a; if (!ready(m) || a <= 0 || h <= 0) return;
    const W = m.naturalWidth, H = m.naturalHeight, w = (o.w || h * W / H) * (o.sx || 1), v = o.reveal === undefined ? 1 : cl(o.reveal);
    g.save(); al(g, a); g.imageSmoothingQuality = 'high'; g.translate(x, y); if (o.rot) g.rotate(o.rot); if (o.fx || o.fy) g.scale(o.fx ? -1 : 1, o.fy ? -1 : 1);
    if (o.sway) { // déformé dans une image tampon, par rangées entières de pixels : pas de rayures dans la transparence
      const px = W / w, pad = Math.ceil(o.sway * px) + 1, Hv = Math.max(1, Math.round(H * v)), b = buf(W + pad * 2, Hv);
      for (let y0 = 0; y0 < Hv; y0 += 6) { const n = Math.min(6, Hv - y0), u = 1 - y0 / H; b.drawImage(m, 0, y0, W, n, pad + Math.sin(u * 7 + c.t / 95) * o.sway * u * px, y0, W, n); }
      g.drawImage(b.canvas, 0, 0, W + pad * 2, Hv, -w / 2 - pad / px, -h * v, w + pad * 2 / px, h * v);
    }
    else if (o.cut) { const [q0, q1] = o.cut, d = q1 - q0; if (d > 0.01) g.drawImage(m, q0 * W, 0, d * W, H, -w / 2 + q0 * w, -h / 2, d * w, h); }
    else if (v < 1) g.drawImage(m, 0, 0, W, H * v, -w / 2, -h * v, w, h * v); else g.drawImage(m, -w / 2, o.mid ? -h / 2 : -h, w, h);
    if (o.add && !o.sway && v >= 1) { g.globalCompositeOperation = 'lighter'; al(g, a * o.add); g.drawImage(m, -w / 2, o.mid ? -h / 2 : -h, w, h); }
    g.restore();
  }
  const fr = (c, n, ms = 80) => Math.floor(c.t / ms) % n;
  // image couchée (tournée vers la droite) qui suit la trajectoire lanceur → cible, de k0 à k1. fix = se dévoile au lieu de s'étirer
  function stream(c, n, k0, k1, h, o = {}) {
    const m = art(n), g = c.g, a = o.a === undefined ? 1 : o.a; if (!ready(m) || a <= 0 || k1 - k0 < 0.02) return;
    const W = m.naturalWidth, H = m.naturalHeight, px = H / h, arc = o.arc || 0, wob = o.wob || 0, pad = Math.ceil((Math.abs(arc) + wob) * px) + 1, b = buf(W, H + pad * 2);
    const [q0, q1] = o.fix ? [0, 1] : [k0, k1], P = (k) => L(c, mix(o.from || 0.05, 1.04, k)), A = P(q0), B = P(q1), l = Math.hypot(B[0] - A[0], B[1] - A[1]);
    for (let x = Math.floor(o.fix ? k0 * W : 0), X = o.fix ? k1 * W : W; x < X; x += 5) { const u = x / W, q = mix(q0, q1, u), n = Math.min(5, W - x); b.drawImage(m, x, 0, n, H, x, pad + (Math.sin(u * 9 - c.t / 60) * wob * Math.min(1, u * 3) - Math.sin(Math.PI * q) * arc) * px, n, H); }
    g.save(); al(g, a); g.translate(A[0], A[1]); g.rotate(Math.atan2(c.D.y - c.A.y, c.D.x - c.A.x)); g.scale(1, c.dir < 0 ? -1 : 1);
    for (let k = 0; k < (o.add ? 2 : 1); k++) { if (k) { g.globalCompositeOperation = 'lighter'; al(g, a * o.add); } g.drawImage(b.canvas, 0, 0, W, H + pad * 2, 0, -h / 2 - pad / px, l, h + pad * 2 / px); }
    g.restore();
  }
  const fly = (c, n, k, h, o = {}) => { const [x, y] = L(c, k, o.arc || 0), [X, Y] = L(c, k + 0.02, o.arc || 0); pic(c, n, x, y + (o.dy || 0), h, { mid: true, rot: Math.atan2(Y - y, X - x) + (o.tilt || 0) * (c.dir < 0 ? -1 : 1), fy: c.dir < 0, sx: o.sx, a: o.a }); };
  const boom = (c, n, x, y, p, s, rot = 0) => { if (p > 0 && p < 1) pic(c, n, x, y, s * (0.3 + 0.7 * out(ph(p, 0, 0.6))), { mid: true, rot: rot + p * 0.35, a: 1 - ph(p, 0.45, 1) }); }; // éclate et s'efface
  const cutp = (c, n, x, y, h, an, p) => { if (p > 0 && p < 1) { const d = c.dir < 0; glow(c.g, x, y, h * 0.4, '#FFFFFF', bell(ph(p, 0.1, 0.6)) * 0.35); pic(c, n, x, y, h * (0.92 + 0.12 * p), { mid: true, rot: (an - 0.75 + 1.1 * out(ph(p, 0, 0.7))) * c.dir, fx: d, cut: [ph(p, 0.5, 1) ** 1.5, out(ph(p, 0, 0.32))], a: 1 - ph(p, 0.75, 1) }); } }; // coup tranchant : se trace puis s'efface
  const embers = (c, p, x, y, w, a) => parts(c, 18, (i, r, s, t) => { const k = (p * 1.7 + t) % 1; dot(c.g, x + (r - 0.5) * w + Math.sin(k * 7 + i) * 7, y - k * 125, 0.7 + 1.1 * s, i % 3 ? '#FFB23A' : '#FFF0B0', bell(k) * a * 1.5); }, 700);
  const leaves = (c, p, n, R, s0 = 50) => burst(c, c.D.x, c.D.y, p, n, R, (x, y, s, t) => pic(c, 'leaf' + (Math.floor(t * 3) % 2), x, y, 15 * s + 5, { mid: true, rot: t + p * 5, a: s * 1.7 }), s0);
  const healup = (c, p) => { if (p <= 0 || p >= 1) return; const a = bell(p) ** 0.6; pic(c, 'heal' + fr(c, 2, 130), c.A.x, c.foot(c.A) + 8, 128, { a: a * 0.85, reveal: out(ph(p, 0, 0.45)), sway: 3 }); heals(c, p); };
  const heals = (c, p, s = 300) => parts(c, 8, (i, a, b, d) => { const q = ph(p, 0.25 + d * 0.3, 0.75 + d * 0.25); if (q > 0 && q < 1) plus(c.g, c.A.x + (a - 0.5) * 90, c.foot(c.A) - 10 - q * 85, 4 + 3 * b, bell(q) * 1.6); }, s);
  const spiral = (c, x, y, p, h, r, cols, w, turns = 5) => { for (let k = 0; k < turns; k++) { const f = ((k + c.t / 260) % turns) / turns, R = r * (0.25 + 0.75 * f), yy = y - f * h; c.g.save(); al(c.g, bell(p) * 2 * Math.min(1, (1 - f) * 4)); c.g.lineCap = 'round'; cols.forEach((col, i) => { c.g.strokeStyle = col; c.g.lineWidth = w * (1 - i * 0.5); c.g.beginPath(); const s = c.t / 90 + k * 2; c.g.ellipse(x + Math.sin(c.t / 120 + f * 4) * 5, yy, R, R * 0.28, 0, s, s + 4.4); c.g.stroke(); }); c.g.restore(); } };

  /* ── Une animation par attaque. d = durée (ms), h = moment de l'impact, m = élan du lanceur, q = secousse du terrain, s = son ── */
  const FX = {
    // Plante
    fouet_roncier: { d: 1050, h: 0.42, m: 'cast', q: 1, f(c, p) { const k = out(ph(p, 0.04, 0.42)), b = 1 - ph(p, 0.78, 1); stream(c, 'vine0', 0, k, 62, { a: b, fix: 1, arc: 62 - 45 * ph(p, 0.3, 0.5) + Math.sin(p * 26) * 10 * ph(p, 0.4, 0.5), wob: 3 }); boom(c, 'impact0', c.D.x, c.D.y, ph(p, 0.41, 0.72), 88); leaves(c, ph(p, 0.42, 1), 11, 78); } },
    photosynthese: { d: 1300, h: 0.55, self: 1, s: 'heal', f(c, p) { const { x, y } = c.A, f = c.foot(c.A), a = bell(p) ** 0.6; pic(c, 'sunray0', x + 4, f + 8, f + 20, { w: 165, a: a * 0.75, sway: 2 }); glow(c.g, x, y, 78, '#D8FF7A', a * 0.45); pic(c, 'heal' + fr(c, 2, 130), x, f + 8, 125, { a: a * 0.8, reveal: out(ph(p, 0.1, 0.5)), sway: 3 }); parts(c, 9, (i, r, s, t) => { const k = (p * 1.3 + t) % 1; pic(c, 'leaf0', x + Math.sin(k * 5 + i) * 55, f - k * 105, 11 + 6 * r, { mid: true, rot: k * 6 + i, a: bell(k) * a * 1.6 }); }); heals(c, p); } },
    lancer_seve: { d: 950, h: 0.4, m: 'cast', f(c, p) { stream(c, 'foam' + fr(c, 2), ph(p, 0.62, 0.95), ph(p, 0.05, 0.4), 62, { arc: 22, wob: 4 }); boom(c, 'splash0', c.D.x, c.D.y, ph(p, 0.38, 0.8), 105); boom(c, 'splash1', c.D.x + 6, c.D.y + 8, ph(p, 0.55, 1), 85); } },
    pollen_lourd: { d: 1200, h: 0.55, s: 'debuff', f(c, p) { parts(c, 9, (i, r, s, t) => { const k = out(ph(p, r * 0.12, 0.55)), [x, y] = L(c, k, 40), a = Math.min(1, p * 6) * (1 - ph(p, 0.72, 1)); pic(c, 'pollen' + (i % 2), x + (s - 0.5) * 95 * k, y + (t - 0.5) * 80 * k + ph(p, 0.55, 1) * 22, 62 + 44 * r, { mid: true, rot: i + p * 1.4, a: a * 0.8 }); }); parts(c, 22, (i, r, s, t) => { const k = ph(p, 0.4, 1); dot(c.g, c.D.x + (r - 0.5) * 120, c.D.y - 45 + ((s + p * 0.9) % 1) * 95, 1 + 1.3 * t, '#FFF29A', bell(k)); }, 90); } },
    racine_choc: { d: 950, h: 0.3, h2: 0.62, m: 'lunge', f(c, p) { cutp(c, 'leafslash0', c.D.x, c.D.y, 118, -0.35, ph(p, 0.14, 0.56)); cutp(c, 'leafslash1', c.D.x, c.D.y, 124, 2.5, ph(p, 0.46, 0.9)); leaves(c, ph(p, 0.3, 0.75), 6, 62); leaves(c, ph(p, 0.62, 1), 7, 72, 90); } },
    lame_seve: { d: 1150, h: 0.52, m: 'lunge', q: 2, f(c, p) { const g = c.g, z = ph(p, 0, 0.22), k = ph(p, 0.24, 0.52) ** 2, [x, y] = L(c, k, 12); glow(g, x, y, 60 * z, '#7BFF5A', p < 0.53 ? 0.7 : 0); if (p < 0.53) { for (let i = 3; i >= 0; i--) { const [X, Y] = L(c, Math.max(0, k - i * 0.07), 12); pic(c, 'leafblade0', X, Y, 66 * z, { mid: true, rot: (p - i * 0.012) * 30 * c.dir, a: i ? 0.28 : 1 }); } } cutp(c, 'leafslash0', c.D.x, c.D.y, 165, -0.5, ph(p, 0.48, 0.95)); boom(c, 'impact0', c.D.x, c.D.y, ph(p, 0.51, 0.75), 100); leaves(c, ph(p, 0.52, 1), 14, 95); } },
    // Feu
    brasier: { d: 1200, h: 0.38, m: 'cast', q: 1, f(c, p) { const x = c.D.x, y = c.foot(c.D) + 8, a = 1 - ph(p, 0.82, 1); glow(c.g, x, y - 35, 110, '#FF6A14', bell(p) * 0.85); [[-34, 0.1, 82], [34, 0.16, 88], [-14, 0.22, 112], [14, 0.27, 104], [0, 0.32, 128]].forEach(([dx, t, h], i) => { const k = out(ph(p, t, t + 0.18)); pic(c, 'firecol' + ((fr(c, 3, 85) + i) % 3), x + dx, y + (i < 2 ? -4 : 3), h * (0.92 + 0.08 * Math.sin(c.t / 60 + i)), { a, reveal: k, sway: 5, sx: 1.35 }); }); boom(c, 'flash0', x, y - 40, ph(p, 0.37, 0.55), 125); embers(c, p, x, y, 120, a); } },
    flamme_vive: { d: 1050, h: 0.4, h2: 0.66, m: 'cast', f(c, p) { [0, 0.13, 0.26].forEach((d, i) => { const k = ph(p, 0.04 + d, 0.4 + d), ar = 22 + i * 18, dx = (i - 1) * 16, dy = (i % 2) * 14 - 4; if (k > 0 && k < 1) { const [x, y] = L(c, k, ar); glow(c.g, x, y, 34, '#FF8A1C', 0.7); fly(c, 'fireball' + fr(c, 3, 70), k, 44, { arc: ar, tilt: -0.3 }); } boom(c, 'explo' + i, c.D.x + dx, c.D.y + dy, ph(p, 0.4 + d, 0.72 + d), 92); }); embers(c, ph(p, 0.4, 1), c.D.x, c.foot(c.D), 90, 1); } },
    surchauffe: { d: 1100, h: 0.55, self: 1, m: 'pump', s: 'buff', f(c, p) { const { x, y } = c.A, a = bell(p) ** 0.6; glow(c.g, x, y, 95 + 6 * Math.sin(c.t / 50), '#FF3A12', a * 0.7); pic(c, 'fireaura' + fr(c, 3, 80), x, y, 150 * (0.7 + 0.35 * out(ph(p, 0, 0.5))) + 5 * Math.sin(c.t / 55), { mid: true, a, rot: Math.sin(p * 5) * 0.15 }); embers(c, p, x, c.foot(c.A), 105, a); } },
    flamme_maudite: { d: 1200, h: 0.6, s: 'dark', f(c, p) { const { x, y } = c.D, k = ph(p, 0.05, 0.6); veil(c, '#14041F', bell(p) * 0.35); glow(c.g, x, y, 85, '#8A2AF0', bell(p) * 0.65); for (let i = 0; i < 6; i++) { const t = i / 6 * TAU + p * 9, R = mix(88, 4, k * k); if (p < 0.61) pic(c, 'ghostfire' + ((fr(c, 3, 90) + i) % 3), x + Math.cos(t) * R, y + Math.sin(t) * R * 0.65, 42 * Math.min(1, p * 9), { mid: true }); } const e = ph(p, 0.58, 1); if (e > 0) [[-26, 74], [26, 74], [0, 122]].forEach(([dx, h], i) => pic(c, 'ghostfire' + ((fr(c, 3, 80) + i) % 3), x + dx, c.foot(c.D) + 8, h * out(ph(e, 0, 0.3)), { a: 1 - ph(e, 0.6, 1), sway: 4, sx: 1.1 })); } },
    poing_brulant: { d: 950, h: 0.4, m: 'dash', q: 2, f(c, p) { const k = ph(p, 0.08, 0.4); if (k > 0 && k < 1) { const [x, y] = L(c, mix(0.3, 0.92, k * k)); glow(c.g, x, y, 55, '#FF7A1F', 0.8); fly(c, 'firefist' + fr(c, 2, 70), mix(0.3, 0.92, k * k), 74); } boom(c, 'explo1', c.D.x, c.D.y, ph(p, 0.4, 0.85), 135); boom(c, 'flash0', c.D.x, c.D.y, ph(p, 0.39, 0.6), 150); embers(c, ph(p, 0.4, 1), c.D.x, c.foot(c.D), 120, 1); } },
    volcan_sacre: { d: 1900, h: 0.42, h2: 0.56, m: 'cast', q: 3, f(c, p) {
      const g = c.g, x = c.D.x, y = c.foot(c.D) + 5, F = (n) => Math.floor(c.t / 75) % n, end = 1 - ph(p, 0.84, 1), open = out(ph(p, 0, 0.2)), up = out(ph(p, 0.3, 0.45)) * (1 - ph(p, 0.86, 1) ** 2 * 0.5), jig = p > 0.12 && p < 0.42 ? Math.sin(c.t / 14) * 1.6 : 0;
      veil(c, '#2A0600', bell(ph(p, 0, 1)) ** 0.5 * 0.42);
      if (p > 0.55) pic(c, 'smoke0', x + 8, y - 60 - 40 * ph(p, 0.55, 1), 105 + 40 * ph(p, 0.55, 1), { a: ph(p, 0.55, 0.68) * end * 0.85, sway: 5 });
      glow(g, x, y - 20, 125, '#FF5A12', open * end * (0.55 + 0.1 * Math.sin(c.t / 60)));
      pic(c, 'crack' + (F(4) < 2 ? 0 : 1), x + jig, y + 11, 38 * open + 4, { w: 178 * open, a: open * end });
      if (p < 0.34) parts(c, 9, (i, r, s, t) => { const k = (p * 5 + t) % 1; flame(g, x + (r - 0.5) * 120 * open, y - k * 40, 6 * (1 - k), undefined, open); });
      if (up > 0) { // le jet : six images peintes qui s'enchaînent, plus une ondulation de bas en haut
        pic(c, 'lava' + F(6), x + jig, y + 4 + 11 * ph(up, 0.75, 1), Math.min(175, y + 12), { a: end, reveal: up, sway: 3, sx: 1.05 + 0.3 * up });
        pic(c, 'lsplash' + F(3), x, y + 13, (up < 1 ? 74 : 50) * (0.85 + 0.15 * Math.sin(p * 40)), { a: end * 0.95 });
      }
      parts(c, 9, (i, r, s, t) => { // blocs de roche en feu, projetés en cloche
        const a = 0.36 + t * 0.2, k = ph(p, a, a + 0.42); if (k <= 0 || k >= 1) return; const vx = (i % 2 ? 1 : -1) * (45 + 110 * r), top = 95 + 75 * s, X = x + vx * k, Y = y - 25 - 4 * top * k * (1 - k) + 25 * k, dx = vx, dy = -4 * top * (1 - 2 * k) + 25;
        pic(c, 'bomb0', X, Y, 17 + 13 * r, { rot: Math.atan2(dy, dx) - 0.35, mid: true, a: (1 - ph(k, 0.88, 1)) });
      });
      const b = ph(p, 0.4, 0.62); if (b > 0 && b < 1) { pic(c, 'explo' + Math.min(2, Math.floor(b * 3)), x, y - 45, 70 + 105 * out(b), { a: (1 - ph(b, 0.45, 1)) * 0.95, mid: true, rot: b * 0.4 }); pic(c, 'flash0', x, y - 48, 190 * out(ph(b, 0, 0.35)), { a: 1 - ph(b, 0.12, 0.5), mid: true, rot: -b }); }
      flash(c, p, 0.41, '#FFE2A0', 0.6);
      parts(c, 26, (i, r, s, t) => { const k = (p * 1.7 + t) % 1; dot(g, x + (r - 0.5) * 210 + Math.sin(k * 7 + i) * 8, y + 6 - k * 165, 0.7 + 1.2 * s, i % 3 ? '#FFB23A' : '#FFF0B0', bell(k) * open * end * 1.6); }, 700);
    } },
    embrasement: { d: 1400, h: 0.48, m: 'pump', q: 3, f(c, p) { const g = c.g, { x, y } = c.D, k = ph(p, 0, 0.45); veil(c, '#2A0600', bell(p) * 0.4); if (p < 0.48) { parts(c, 22, (i, r, s, t) => { const a = r * TAU + p * 6, R = 135 * (1 - ph(p, s * 0.15, 0.45)); dot(g, x + Math.cos(a) * R, y + Math.sin(a) * R, 1.4 + 1.6 * t, i % 2 ? '#FFD36A' : '#FF7A1C'); }); glow(g, x, y, 20 + 55 * k, '#FFB03A', k); pic(c, 'fireaura' + fr(c, 3, 60), x, y, 150 * (1 - k) + 25, { mid: true, a: k, rot: p * 6 }); } flash(c, p, 0.47, '#FFE9B0', 0.7); const e = ph(p, 0.47, 1); if (e > 0) { pic(c, 'fireaura1', x, y, 90 + 190 * out(e), { mid: true, a: 1 - ph(e, 0.2, 0.7) }); [[0, 0, 0], [-38, 14, 0.1], [36, -12, 0.16], [6, 30, 0.24]].forEach(([dx, dy, t], i) => boom(c, 'explo' + (i % 3), x + dx, y + dy, ph(e, t, t + 0.7), i ? 105 : 185)); boom(c, 'flash0', x, y, ph(e, 0, 0.3), 215); pic(c, 'smoke0', x, y + 30, 110, { a: bell(ph(e, 0.4, 1)) * 0.6 }); embers(c, e, x, y + 40, 200, 1 - e); } } },
    // Air
    tranchant: { d: 950, h: 0.36, h2: 0.62, m: 'cast', f(c, p) { const D = c.dir; [[0, 0.38, -1], [0.26, 0.64, 1]].forEach(([t, h, s], i) => { const k = ph(p, t, t + 0.6), hit = (h - t) / 0.6; if (k <= 0 || k >= 1) return; for (let n = 2; n >= 0; n--) { const q = Math.max(0, k - n * 0.05), u = q < hit ? q / hit : 1 + (q - hit) / (1 - hit); pic(c, 'wing' + i, u < 1 ? mix(c.A.x, c.D.x, u) : c.D.x + D * 130 * (u - 1), u < 1 ? mix(c.A.y, c.D.y, u) + s * 55 * Math.sin(u * Math.PI) - 12 * s : c.D.y - 110 * (u - 1), 74, { mid: true, fx: D < 0, rot: (s < 0 ? mix(-0.9, 0.35, Math.min(1, u)) : -0.9) * D - Math.max(0, u - 1) * 0.6 * D, a: (n ? 0.22 : 1) * (1 - ph(k, 0.75, 1)) }); } }); cutp(c, 'windslash0', c.D.x, c.D.y, 118, 0.2, ph(p, 0.33, 0.68)); cutp(c, 'windslash1', c.D.x, c.D.y, 124, -0.3, ph(p, 0.58, 0.98)); } },
    cyclone: { d: 1300, h: 0.5, m: 'cast', q: 1, f(c, p) { const k = out(ph(p, 0, 0.42)), x = mix(c.A.x, c.D.x, k) + Math.sin(c.t / 110) * 6, y = mix(c.foot(c.A), c.foot(c.D), k) + 10, h = Math.min(160, y - 2) * (0.55 + 0.45 * k), a = Math.min(1, p * 7) * (1 - ph(p, 0.85, 1)); pic(c, 'dust0', x, y + 5, 34, { a: a * 0.75, w: 125 }); pic(c, 'tornado' + fr(c, 3, 70), x, y, h, { a, sway: 7, sx: 1.35, fx: fr(c, 6, 70) > 2 }); parts(c, 9, (i, r, s) => { const t = p * 18 + i * 2.1; pic(c, i % 3 ? 'leaf0' : 'rock0', x + Math.cos(t) * 62 * (0.3 + 0.7 * s), y - s * h * 0.95 + Math.sin(t) * 12, 9 + 5 * r, { mid: true, rot: t, a }); }); } },
    brise_vitale: { d: 1200, h: 0.38, s: 'wind', f(c, p) { stream(c, 'wind1', ph(p, 0.3, 0.6), ph(p, 0, 0.36), 84, { arc: 20, wob: 7 }); parts(c, 16, (i, r, s, t) => { const k = ph(p, 0.4 + r * 0.15, 0.78 + r * 0.15); if (k <= 0 || k >= 1) return; const [x, y] = L(c, 1 - k, 34); glow(c.g, x + (s - 0.5) * 34, y + (t - 0.5) * 34, 9, '#7BFFA0', bell(k)); dot(c.g, x + (s - 0.5) * 34, y + (t - 0.5) * 34, 1.8, '#F0FFF4', bell(k)); }); healup(c, ph(p, 0.55, 1)); } },
    vent_curatif: { d: 1200, h: 0.55, self: 1, s: 'heal', f(c, p) { const { x, y } = c.A, a = bell(p) ** 0.6; glow(c.g, x, y, 80, '#9CFFD8', a * 0.45); pic(c, 'wind1', x + Math.sin(p * 9) * 12, y + 26, 62, { mid: true, w: 150, a: a * 0.75, fx: Math.sin(p * 9) < 0 }); pic(c, 'wind1', x - Math.sin(p * 9) * 12, y - 22, 50, { mid: true, w: 130, a: a * 0.6, fx: Math.sin(p * 9) > 0 }); healup(c, p); } },
    vent_polaire: { d: 1050, h: 0.42, m: 'cast', f(c, p) { const a = bell(p) ** 0.6; veil(c, '#BFE8FF', a * 0.16); stream(c, 'blizzard' + fr(c, 2, 90), ph(p, 0.6, 1), out(ph(p, 0, 0.4)), 105, { a: 0.95, wob: 5 }); parts(c, 14, (i, r, s, t) => { const k = (p * 1.7 + t) % 1, [x, y] = L(c, k); pic(c, 'flake0', x, y + (r - 0.5) * 110, 9 + 8 * s, { mid: true, rot: p * 8 + i, a: a * bell(k) * 1.4 }); }); boom(c, 'iceburst0', c.D.x, c.D.y, ph(p, 0.42, 0.85), 95); } },
    souffle_aurore: { d: 1350, h: 0.48, m: 'cast', s: 'light', f(c, p) { veil(c, '#101A4A', bell(p) ** 0.6 * 0.42); stream(c, 'aurora0', ph(p, 0.62, 1), out(ph(p, 0, 0.46)), 105, { arc: 34, wob: 8 }); stream(c, 'aurora1', ph(p, 0.66, 1), out(ph(p, 0.05, 0.5)), 80, { arc: 14, wob: 10, a: 0.6 }); burst(c, c.D.x, c.D.y, ph(p, 0.48, 0.95), 14, 80, (x, y, s, t, i) => { const q = ['#5CFFB0', '#4FE3FF', '#FF8CD8'][i % 3]; glow(c.g, x, y, 14 * s, q, s * 1.3); star(c.g, x, y, 7 * s, '#FFFFFF', s * 1.4); }); healup(c, ph(p, 0.6, 1)); } },
    tornade_spirale: { d: 1300, h: 0.48, m: 'dash', q: 2, f(c, p) { const dx = c.D.x - c.A.x, dy = c.D.y - c.A.y, l = Math.hypot(dx, dy) + 42, k = out(ph(p, 0.02, 0.48)), a = 1 - ph(p, 0.78, 1), X = c.A.x + dx * 0.55 * ph(p, 0.55, 1), Y = c.A.y + dy * 0.55 * ph(p, 0.55, 1); pic(c, 'drill' + fr(c, 3, 55), X, Y, l * k * (1 - 0.45 * ph(p, 0.55, 1)), { a, rot: Math.atan2(dy, dx) + Math.PI / 2, sway: 8, sx: 1.05, fx: fr(c, 6, 55) > 2 }); boom(c, 'windslash0', c.D.x, c.D.y, ph(p, 0.46, 0.8), 150); boom(c, 'windslash1', c.D.x, c.D.y, ph(p, 0.56, 0.9), 130, 3); parts(c, 10, (i, r, s, t) => { const q = (p * 2.2 + t) % 1, [x, y] = L(c, q * k); pic(c, 'leaf0', x + Math.sin(q * 20 + i) * 32 * q, y + Math.cos(q * 20 + i) * 32 * q, 10, { mid: true, rot: q * 20, a: a * bell(q) * 1.5 }); }); } },
    souffle_purif: { d: 1100, h: 0.48, m: 'cast', s: 'wind', f(c, p) { const D = c.dir, X = D > 0 ? mix(-70, c.W + 90, p) : mix(c.W + 70, -90, p); pic(c, 'windslash0', X, c.H / 2, c.H * 1.15, { mid: true, a: bell(p) * 1.6, fx: D < 0, rot: 0.75 * D }); pic(c, 'wind1', X - D * 95, c.H * 0.38, 90, { mid: true, w: 200, a: bell(p) * 1.2, fx: D < 0 }); pic(c, 'wind1', X - D * 125, c.H * 0.74, 80, { mid: true, w: 200, a: bell(p), fx: D < 0 }); parts(c, 24, (i, r, s, t) => { const x = X - D * (10 + s * 170), y = r * c.H; glow(c.g, x, y, 9 * (1 - s) + 3, '#C8F6FF', 1 - s); star(c.g, x, y, 5 * (1 - s) + 2, '#FFFFFF', (1 - s) * 1.5, 4, 0.22, p * 5 + i); }); } },
    // Eau
    torrent: { d: 1150, h: 0.36, m: 'cast', q: 1, f(c, p) { stream(c, 'waterjet' + fr(c, 3, 70), ph(p, 0.7, 0.95), ph(p, 0.02, 0.36), 92, { from: 0.08, wob: 4 }); [0.34, 0.48, 0.62].forEach((t, i) => boom(c, 'splash' + (i % 2), c.D.x + (i - 1) * 9, c.D.y + (i - 1) * 7, ph(p, t, t + 0.33), 118)); } },
    aqua_jet: { d: 750, h: 0.4, m: 'dash', s: 'water', f(c, p) { const k = ph(p, 0, 0.4); if (k < 1) { for (let i = 4; i >= 0; i--) { const [x, y] = L(c, Math.max(0, k * k - i * 0.07)); pic(c, 'waterorb' + ((fr(c, 2, 70) + i) % 2), x, y, 92 - i * 12, { mid: true, rot: p * 16 + i, a: i ? 0.35 : 0.92 }); } } boom(c, 'splash0', c.D.x, c.D.y, ph(p, 0.39, 0.9), 145); boom(c, 'splash1', c.D.x, c.D.y, ph(p, 0.45, 1), 110, 1.2); } },
    eclair_marin: { d: 950, h: 0.36, m: 'cast', s: 'elec', f(c, p) { const a = p < 0.7 ? 1 : 1 - ph(p, 0.7, 0.88); if (p > 0.05 && a) { stream(c, 'bluebolt' + fr(c, 3, 60), 0, ph(p, 0.05, 0.3), 80, { a, add: 0.5 }); } glow(c.g, c.D.x, c.D.y, 80, '#4AA8FF', bell(ph(p, 0.3, 0.9)) * 0.8); boom(c, 'splash0', c.D.x, c.D.y, ph(p, 0.36, 0.85), 125); boom(c, 'bluezap0', c.D.x, c.D.y, ph(p, 0.35, 0.65), 125); } },
    corrosion: { d: 1250, h: 0.45, s: 'debuff', f(c, p) { const k = ph(p, 0, 0.38), [x, y] = L(c, k, 72); if (k < 1) { glow(c.g, x, y, 32, '#8CFF3A', 0.6); pic(c, 'acid1', x, y, 46, { mid: true, rot: p * 14 }); } const z = ph(p, 0.38, 0.55), a = 1 - ph(p, 0.8, 1); if (z > 0) { glow(c.g, c.D.x, c.D.y, 78, '#7CFF2A', a * 0.4); pic(c, 'acid0', c.D.x, c.D.y - 52 + 108 * (0.6 + 0.4 * out(z)) + 14 * ph(p, 0.55, 1), 112 * (0.6 + 0.4 * out(z)) + 14 * ph(p, 0.55, 1), { w: 112 * (0.7 + 0.3 * out(z)), a }); parts(c, 12, (i, r, s, t) => { const q = (p * 2 + t) % 1; ring(c.g, c.D.x + (r - 0.5) * 95, c.foot(c.D) - q * 85, 2 + 3 * s, 1.4, '#D6FF7A', bell(q) * a); }); } } },
    raz_de_maree: { d: 1500, h: 0.52, q: 3, m: 'cast', f(c, p) { const D = c.dir, k = ph(p, 0, 0.95), Hh = Math.min(c.H * 1.02, 215), Ww = Hh * 1.9, X = D > 0 ? mix(-Ww * 0.5, c.W + Ww * 0.55, k) : mix(c.W + Ww * 0.5, -Ww * 0.55, k); veil(c, '#0A3A7A', bell(p) * 0.35); const w = (n, dx, h, a) => pic(c, n, X - D * dx, c.H + 12 + Math.sin(c.t / 120) * 4, h, { w: Ww * h / Hh, a, fx: D < 0 }); w('tide1', Ww * 0.42, Hh * 0.8, 0.85); w('tide' + fr(c, 3, 110), 0, Hh, 1); parts(c, 20, (i, r, s, t) => dot(c.g, X + D * (r * 150 - 30), c.H - Hh * (0.35 + 0.6 * s) + Math.sin(p * 30 + i) * 6, 1.2 + 2.2 * t, '#F4FCFF', 0.9)); boom(c, 'splash0', c.D.x, c.D.y, ph(p, 0.5, 0.85), 150); } },
    geyser_latent: { d: 1450, h: 0.42, m: 'pump', q: 2, f(c, p) { const x = c.D.x, y = c.foot(c.D) + 10, z = ph(p, 0, 0.36), e = out(ph(p, 0.36, 0.5)), a = 1 - ph(p, 0.86, 1); if (p < 0.42) { pic(c, 'waterorb0', x, y, 24 * z + 4, { mid: true, w: 130 * z + 4, a: z, rot: 0 }); parts(c, 14, (i, r, s, t) => { const k = (p * 4 + t) % 1; ring(c.g, x + (r - 0.5) * 100 * z, y - k * 26, 2 + 4 * s, 1.5, '#D8F5FF', bell(k)); }); } if (e > 0) { pic(c, 'geyser' + fr(c, 3, 75), x, y + 4, Math.min(165, y), { reveal: e, a, sway: 3, sx: 1.25 }); pic(c, 'splash' + fr(c, 2, 90), x, y - 8, 52, { mid: true, w: 135, a: a * 0.9 }); parts(c, 24, (i, r, s, t) => { const k = (p * 2 + t) % 1; dot(c.g, x + (r - 0.5) * 210 * k, y - 125 + k * k * 130 + s * 18, 1 + 2 * (1 - k), '#E8FAFF', a); }); } } },
    // Électrique
    arc_voltaique: { d: 1000, h: 0.32, m: 'cast', f(c, p) { const a = p > 0.08 ? 1 - ph(p, 0.72, 0.92) : 0; if (a) { stream(c, 'arcel' + fr(c, 3, 55), 0, ph(p, 0.08, 0.26), 92, { a, add: 0.5, arc: 10 * Math.sin(c.t / 40) }); glow(c.g, c.D.x, c.D.y, 85, '#FFE23A', a * ph(p, 0.26, 0.34) * 0.8); } if (p > 0.3) pic(c, 'zap' + fr(c, 3, 60), c.D.x, c.D.y, 95 + 14 * Math.sin(c.t / 30), { mid: true, a, rot: fr(c, 7, 60) }); } },
    surcharge: { d: 1150, h: 0.58, m: 'pump', f(c, p) { const k = out(ph(p, 0, 0.32)), z = ph(p, 0.36, 0.58) ** 1.6, [x, y] = L(c, z, 18); if (p < 0.59) { glow(c.g, x, y, 72 * k, '#FFE23A', 0.9); pic(c, 'plasma' + fr(c, 3, 60), x, y, 92 * k + 5 * Math.sin(c.t / 25), { mid: true, rot: fr(c, 5, 60) }); } flash(c, p, 0.58, '#FFF6B0', 0.45); boom(c, 'zap0', c.D.x, c.D.y, ph(p, 0.57, 0.9), 190); boom(c, 'zap1', c.D.x, c.D.y, ph(p, 0.66, 1), 150, 1); } },
    galvanisation: { d: 1100, h: 0.52, self: 1, m: 'pump', s: 'buff', f(c, p) { const { x, y } = c.A, a = bell(p) ** 0.5, f = c.foot(c.A) + 6; glow(c.g, x, y, 88, '#FFE23A', a * 0.65); [-46, 0, 46].forEach((dx, i) => { if ((fr(c, 4, 70) + i) % 4) pic(c, 'boltv' + ((fr(c, 3, 70) + i) % 3), x + dx, f - Math.abs(dx) * 0.1, 118, { a: a * (dx ? 1 : 0.55), w: 46, fx: i % 2 > 0 }); }); pic(c, 'zap' + fr(c, 3, 70), x, f - 4, 30, { mid: true, w: 150, a }); } },
    foudre_pure: { d: 1450, h: 0.4, h2: 0.6, m: 'cast', q: 3, f(c, p) { const x = c.D.x, y = c.foot(c.D) + 8, a = ph(p, 0, 0.2) * (1 - ph(p, 0.84, 1)); veil(c, '#080A20', a * 0.62); if (!c.calm && p < 0.38 && fr(c, 9, 60) === 3) veil(c, '#8C9CFF', 0.25); [[0.4, 0.58, 1], [0.6, 0.8, 0.8]].forEach(([t0, t1, s], i) => { const k = ph(p, t0, t1); if (k > 0 && k < 1) { glow(c.g, x, y - 20, 125, '#FFF2A0', 1 - k); pic(c, 'boltv' + ((fr(c, 3, 55) + i) % 3), x + (i ? -0.24 : 0.24) * (y + 14) * 0.72 * s, y + 4, y + 14, { w: (y + 14) * 0.72 * s, a: 1 - ph(k, 0.6, 1), add: 0.6, fx: i > 0 }); pic(c, 'zap' + i, x, y - 4, 60 * out(k) + 20, { mid: true, w: 210 * out(k) + 30, a: 1 - k }); } }); pic(c, 'cloud1', x - 12, 14, 62, { mid: true, w: 260, a }); pic(c, 'cloud1', x + 34, 6, 52, { mid: true, w: 230, a: a * 0.9, fx: true }); flash(c, p, 0.4, '#FFFFFF', 0.5); flash(c, p, 0.6, '#FFF6C8', 0.4); } },
    decharge_diff: { d: 1550, h: 0.64, m: 'cast', q: 3, f(c, p) { const g = c.g, k = ph(p, 0, 0.18), [x, y] = L(c, k, 50), u = ph(p, 0.18, 0.64) * 3, n = Math.floor(u); if (p < 0.64) { const b = 1 + 0.3 * bell(u % 1) * (p > 0.18 ? 1 : 0), s = (32 + n * 20) * b; glow(g, x, y, s * 1.1, n > 1 ? '#FF7A3A' : '#8A9CFF', 0.85); pic(c, 'plasma' + fr(c, 3, 65), x, y, s, { mid: true, rot: fr(c, 5, 65) }); if (p > 0.18) ring(g, x, y, mix(84, 20, u % 1), 3, n > 1 ? '#FF6A4A' : '#FFE98A', 0.9); } flash(c, p, 0.64, '#FFFBD0', 0.75); const e = ph(p, 0.63, 1); if (e > 0) { glow(g, c.D.x, c.D.y, 150, '#FFE23A', 1 - e); [[0, 235], [0.12, 200], [0.24, 170]].forEach(([t, s], i) => boom(c, 'zap' + i, c.D.x, c.D.y, ph(e, t, t + 0.6), s, i)); } } },
    // Lumière
    eclat_celeste: { d: 1150, h: 0.42, h2: 0.68, s: 'light', f(c, p) { veil(c, '#1A1A4A', bell(p) ** 0.6 * 0.28); parts(c, 7, (i, r, s, t) => { const t0 = i * 0.06, k = ph(p, t0, t0 + 0.36), x1 = c.D.x + (r - 0.5) * 90, y1 = c.D.y + (s - 0.5) * 60; if (k <= 0) return; if (k < 1) { const x = x1 - c.dir * 120 * (1 - k), y = y1 - 190 * (1 - k); pic(c, 'comet0', x - c.dir * 18, y - 26, 70, { mid: true, fx: c.dir < 0, rot: 0.2 * c.dir }); } else boom(c, 'goldburst0', x1, y1, ph(p, t0 + 0.36, t0 + 0.62), 68, i); }); } },
    rayon_sacre: { d: 1300, h: 0.36, q: 1, m: 'cast', f(c, p) { const x = c.D.x, y = c.foot(c.D) + 14, o = out(ph(p, 0.22, 0.38)) * (1 - ph(p, 0.8, 1)), a = ph(p, 0, 0.18) * (1 - ph(p, 0.85, 1)); veil(c, '#1A1408', a * 0.25); pic(c, 'halo0', x, y - 6, 42, { mid: true, w: 165, a }); glow(c.g, x, y - 50, 120, '#FFF0A0', o * 0.7); pic(c, 'beam' + fr(c, 2, 90), x, y, y + 14, { w: 175 * o + 2, a: Math.min(1, o * 1.4), add: 0.25 }); parts(c, 18, (i, r, s, t) => { const k = (p * 2 + t) % 1, X = x + (r - 0.5) * 140, Y = y - k * 165; glow(c.g, X, Y, 8, '#FFE9A0', bell(k) * o); star(c.g, X, Y, 4 * s + 2, '#FFFFFF', bell(k) * o * 1.5); }); flash(c, p, 0.36, '#FFF9DC', 0.5); } },
    eclat_dore: { d: 1000, h: 0.4, h2: 0.6, m: 'cast', s: 'light', f(c, p) { [0, 0.1, 0.2].forEach((d, i) => { const k = ph(p, 0.04 + d, 0.4 + d), ar = [30, -26, 6][i], [x, y] = L(c, k, ar); if (k > 0 && k < 1) { for (let n = 3; n >= 0; n--) { const [X, Y] = L(c, Math.max(0, k - n * 0.05), ar); pic(c, 'goldburst1', X, Y, 46 - n * 8, { mid: true, rot: p * 18 + n, a: n ? 0.35 : 1 }); } glow(c.g, x, y, 30, '#FFE27A', 0.6); } boom(c, 'goldburst0', c.D.x + (i - 1) * 14, c.D.y + (i - 1) * 9, ph(p, 0.4 + d, 0.75 + d), 125, i); }); } },
    aura_radieuse: { d: 1200, h: 0.52, self: 1, m: 'pump', s: 'buff', f(c, p) { const { x, y } = c.A, a = bell(p) ** 0.6; glow(c.g, x, y, 95, '#FFE9A0', a * 0.7); pic(c, 'halo0', x, y, 165 * (0.6 + 0.4 * out(ph(p, 0, 0.45))), { mid: true, rot: p * 1.8, a }); pic(c, 'halo1', x, y, 128 * (0.6 + 0.4 * out(ph(p, 0.1, 0.5))), { mid: true, rot: -p * 2.2, a: a * 0.7 }); parts(c, 14, (i, r, s, t) => { const k = (p * 1.6 + t) % 1; star(c.g, x + (r - 0.5) * 130, c.foot(c.A) - k * 125, 3 + 4 * s, '#FFFFFF', bell(k) * a * 1.6); }); } },
    trait_adaptatif: { d: 1100, h: 0.5, m: 'cast', q: 2, s: 'light', f(c, p) { const z = out(ph(p, 0, 0.28)), k = ph(p, 0.32, 0.5) ** 1.5; if (p < 0.51) { const [x, y] = L(c, 0.08 + 0.85 * k); glow(c.g, x, y, 60 * z, '#FFE27A', 0.8); if (p < 0.33) pic(c, 'halo0', c.A.x + c.dir * 14, c.A.y, 120 * (1.25 - 0.5 * z), { mid: true, a: z * 0.9, rot: p * 7 }); fly(c, 'arrow0', 0.08 + 0.85 * k, 62 * z, { sx: 0.75 + 0.45 * k }); } flash(c, p, 0.5, '#FFF6D0', 0.4); boom(c, 'goldburst0', c.D.x, c.D.y, ph(p, 0.49, 0.88), 175); boom(c, 'flash0', c.D.x, c.D.y, ph(p, 0.49, 0.68), 140); [0, 0.15].forEach((d) => { const b = ph(p, 0.5 + d, 0.9 + d * 0.6); ring(c.g, c.D.x, c.D.y, 95 * out(b), 5 * (1 - b), '#FFE98A', 1 - b); }); } },
    // Ombre
    nuit_noire: { d: 1550, h: 0.6, q: 2, s: 'dark', f(c, p) { const { x, y } = c.D, a = bell(p) ** 0.45, k = ph(p, 0.18, 0.6); veil(c, '#05020C', a * 0.82); pic(c, 'eyes0', c.W * 0.36, c.H * 0.34, c.H * 0.55, { mid: true, w: c.W * 0.7, a: bell(ph(p, 0.08, 0.62)) * (fr(c, 14, 90) === 5 ? 0.1 : 1) }); pic(c, 'eyes1', c.W * 0.62, c.H * 0.68, c.H * 0.5, { mid: true, w: c.W * 0.7, a: bell(ph(p, 0.2, 0.7)) * (fr(c, 13, 90) === 9 ? 0.1 : 0.9) }); if (k > 0 && p < 0.62) { glow(c.g, x, y, 130, '#8A2AF0', k * 0.8); pic(c, 'darkorb' + fr(c, 2, 80), x, y, mix(230, 62, k * k), { mid: true, rot: p * 9, a: Math.min(1, k * 3) }); } const b = ph(p, 0.6, 1); if (b > 0) { glow(c.g, x, y, 170 * out(b), '#B04BFF', 1 - b); boom(c, 'darkorb0', x, y, ph(b, 0, 0.8), 215); burst(c, x, y, b, 16, 125, (X, Y, s) => glow(c.g, X, Y, 15 * s, '#C46AFF', s * 1.5)); } } },
    griffure_spec: { d: 900, h: 0.36, m: 'dash', s: 'dark', f(c, p) { const { x, y } = c.D, k = ph(p, 0.18, 0.9), z = out(ph(k, 0, 0.3)); glow(c.g, x, y, 85, '#6A1FD0', bell(p) * 0.7); if (k > 0 && k < 1) { c.g.save(); c.g.beginPath(); c.g.rect(x - 110, y - 80, 220, 160 * z); c.g.clip(); pic(c, 'claw0', x, y, 148, { mid: true, fx: c.dir < 0, a: 1 - ph(k, 0.55, 1), add: 0.35 }); c.g.restore(); } burst(c, x, y, ph(p, 0.34, 0.95), 12, 82, (X, Y, s) => glow(c.g, X, Y, 10 * s, '#C98CFF', s * 1.4)); } },
    voile_obscur: { d: 1200, h: 0.52, self: 1, s: 'buff', f(c, p) { const { x, y } = c.A, f = c.foot(c.A) + 12, k = out(ph(p, 0, 0.4)), a = 1 - ph(p, 0.78, 1); glow(c.g, x, y, 95, '#5B1FB0', bell(p) * 0.6); pic(c, 'veil' + fr(c, 2, 140), x, f, 145, { reveal: k, a: a * 0.88, sway: 3, sx: 1.08 }); parts(c, 12, (i, r, s, t) => { const q = (p * 1.5 + t) % 1; glow(c.g, x + (r - 0.5) * 140, f - q * 130, 7, '#D8B8FF', bell(q) * a); }); } },
    ombre_inversee: { d: 1150, h: 0.46, q: 2, s: 'dark', f(c, p) { const x = c.D.x, y = c.foot(c.D) + 12, o = out(ph(p, 0, 0.32)), a = 1 - ph(p, 0.84, 1); veil(c, '#0A0414', bell(p) * 0.35); c.g.save(); al(c.g, a * 0.85); c.g.fillStyle = '#0D0418'; c.g.beginPath(); c.g.ellipse(x, y - 6, 92 * o, 17 * o, 0, 0, TAU); c.g.fill(); c.g.restore(); glow(c.g, x, y - 20, 95, '#8A2AF0', o * a * 0.5); const k = out(ph(p, 0.38, 0.5)); pic(c, 'darkspike1', x, y - 8, 96, { w: 150, reveal: out(ph(p, 0.44, 0.56)), a: a * 0.9 }); pic(c, 'darkspike0', x, y, 118, { w: 200, reveal: k, a }); } },
    malediction: { d: 1400, h: 0.55, s: 'debuff', f(c, p) { const { x, y } = c.D, a = Math.min(1, p * 5) * (1 - ph(p, 0.8, 1)), s = 0.55 + 0.45 * out(ph(p, 0, 0.5)) + 0.04 * Math.sin(c.t / 70); veil(c, '#14041F', a * 0.42); glow(c.g, x, y, 105, '#A02AF0', a * 0.7); pic(c, 'curse' + (p < 0.5 ? 1 : 0), x, y, 158 * s, { mid: true, a, rot: Math.sin(p * 7) * 0.07 }); for (let i = 0; i < 4; i++) { const t = i / 4 * TAU + p * 6; pic(c, 'ghostfire' + ((fr(c, 3, 90) + i) % 3), x + Math.cos(t) * 82, y + Math.sin(t) * 58, 32, { mid: true, a }); } } },
    lame_adaptative: { d: 1100, h: 0.34, h2: 0.56, m: 'dash', q: 2, s: 'dark', f(c, p) { const { x, y } = c.D; veil(c, '#0A0314', bell(p) ** 0.6 * 0.45); cutp(c, 'darkslash0', x, y, 160, -0.5, ph(p, 0.2, 0.66)); cutp(c, 'darkslash1', x, y, 172, 2.4, ph(p, 0.42, 0.96)); glow(c.g, x, y, 100, '#9A3AF0', bell(ph(p, 0.3, 0.95)) * 0.7); boom(c, 'impact0', x, y, ph(p, 0.55, 0.75), 80); burst(c, x, y, ph(p, 0.54, 1), 14, 100, (X, Y, s) => glow(c.g, X, Y, 9 * s, '#D08CFF', s * 1.4)); } },
    // Glace
    blizzard: { d: 1450, h: 0.45, m: 'cast', q: 1, f(c, p) { const D = c.dir, a = bell(p) ** 0.5; veil(c, '#D4EEFF', a * 0.42); for (let i = 0; i < 3; i++) { const k = (p * 1.5 + i / 3) % 1, x = D > 0 ? mix(-c.W * 0.35, c.W * 1.35, k) : mix(c.W * 1.35, -c.W * 0.35, k); pic(c, 'blizzard' + (i % 2), x, c.H * (0.3 + i * 0.2), c.H * 0.75, { mid: true, w: c.W * 0.85, a: a * bell(k) * 1.5, fx: D < 0, rot: 0.12 * D }); } parts(c, 24, (i, r, s, t) => { const k = (p * (1.4 + t) + r) % 1; pic(c, 'flake0', D > 0 ? k * (c.W + 40) - 20 : c.W + 20 - k * (c.W + 40), s * c.H + k * 50 - 25, 7 + 11 * t, { mid: true, rot: p * 7 + i, a }); }); boom(c, 'iceburst0', c.D.x, c.D.y, ph(p, 0.44, 0.85), 125); } },
    cristal_eclat: { d: 1000, h: 0.42, h2: 0.62, m: 'cast', f(c, p) { for (let i = 0; i < 4; i++) { const z = out(ph(p, 0, 0.16)), k = ph(p, 0.16 + i * 0.06, 0.42 + i * 0.06) ** 1.4, o = (i - 1.5) * 24; if (k < 1) fly(c, 'iceshard' + (i % 2), 0.05 + 0.9 * k, 34 * z, { dy: o * (1 - k * 0.6) }); else boom(c, 'iceburst' + (i % 2), c.D.x, c.D.y + o * 0.5, ph(p, 0.42 + i * 0.06, 0.74 + i * 0.06), 88, i); } } },
    givre_acere: { d: 1200, h: 0.42, s: 'debuff', f(c, p) { const x = c.D.x, y = c.foot(c.D) + 12, a = 1 - ph(p, 0.82, 1); glow(c.g, x, c.D.y, 90, '#A8E8FF', bell(p) * 0.6); pic(c, 'icespike1', x + 8, y - 9, 74, { w: 150, reveal: out(ph(p, 0.22, 0.42)), a: a * 0.85, fx: true }); pic(c, 'icespike0', x, y, 86, { w: 190, reveal: out(ph(p, 0.1, 0.34)), a }); parts(c, 10, (i, r, s, t) => pic(c, 'flake0', x + (r - 0.5) * 130, c.D.y - 55 + ((p + s) % 1) * 95, 9 + 6 * t, { mid: true, rot: p * 4 + i, a: bell(p) * 1.4 })); } },
    cristal_brise: { d: 1450, h: 0.56, m: 'cast', q: 3, f(c, p) { const { x, y } = c.D, k = out(ph(p, 0.03, 0.34)), j = ph(p, 0.4, 0.56), s = j * Math.sin(c.t / 12) * 3; if (p < 0.565) { glow(c.g, x, y, 105, '#8CE0FF', k * 0.7); pic(c, 'iceblock0', x + s, y + 62, 138, { reveal: k, a: 0.9, sx: 0.95 }); if (j > 0) for (let i = 0; i < 6; i++) { const t = i / 6 * TAU + 0.4; line(c.g, [[x + s, y], [x + s + Math.cos(t) * 28 * j, y + Math.sin(t) * 28 * j], [x + s + Math.cos(t + 0.35) * 62 * j, y + Math.sin(t + 0.35) * 62 * j]], [['#FFFFFF', 2.4], ['#3A8CC8', 0.9]]); } } flash(c, p, 0.56, '#E8FBFF', 0.65); const e = ph(p, 0.555, 1); boom(c, 'iceburst0', x, y, ph(e, 0, 0.75), 225); boom(c, 'iceburst1', x, y, ph(e, 0.1, 0.95), 165, 1); burst(c, x, y, e, 14, 140, (X, Y, q, t, i) => pic(c, 'iceshard0', X, Y, 14 * q + 4, { mid: true, rot: t + p * 4, a: q * 1.6 })); } },
    avalanche_glaciale: { d: 1550, h: 0.4, h2: 0.66, m: 'pump', q: 3, f(c, p) { const y = c.foot(c.D) + 8; veil(c, '#CFEAFF', bell(p) * 0.22); parts(c, 13, (i, r, s, t) => { const a = r * 0.46, k = ph(p, a, a + 0.28), X = c.D.x + (s - 0.5) * 130, R = 32 + 34 * t; if (k <= 0) return; if (k < 1) pic(c, 'iceboulder' + (i % 2), X - 45 * (1 - k), mix(-50, y - R * 0.4, k * k), R, { mid: true, rot: p * 8 + i }); else boom(c, 'iceburst' + (i % 2), X, y - R * 0.4, ph(p, a + 0.28, a + 0.5), R * 1.7, i); }); const m = ph(p, 0.32, 0.95); pic(c, 'snow0', c.D.x, y + 6, 58 * out(m), { w: 120 + 110 * out(m), a: bell(m) * 1.4 }); pic(c, 'snow1', c.D.x + 8, y + 12, 44 * out(m), { w: 90 + 130 * out(m), a: bell(m) * 1.2, fx: true }); } },
    // Métal
    charge_lourde: { d: 1000, h: 0.42, m: 'dash', q: 3, f(c, p) { const k = ph(p, 0.12, 0.42), y = c.foot(c.D) + 10; if (k > 0) parts(c, 5, (i, r, s, t) => { const z = i / 5 * 0.75, q = ph(k, z, 1) > 0 ? ph(p, 0.12 + z * 0.3, 0.6 + z * 0.3) : 0; pic(c, 'dust' + (i % 2), mix(c.A.x, c.D.x, z), mix(c.foot(c.A), c.foot(c.D), z) + 8, 26 + 22 * q, { w: 80 + 40 * q, a: bell(q) * 1.3, fx: i % 2 > 0 }); }); const b = ph(p, 0.41, 1); boom(c, 'impact0', c.D.x, c.D.y, ph(b, 0, 0.55), 195); boom(c, 'impact1', c.D.x, c.D.y, ph(b, 0.12, 0.7), 140, 1); pic(c, 'dust0', c.D.x, y, 56 * out(b), { w: 90 + 160 * out(b), a: b > 0 ? 1 - ph(b, 0.4, 1) : 0 }); burst(c, c.D.x, y - 15, b, 9, 95, (x, Y, s, t, i) => pic(c, 'rock' + (i % 2), x, Y - 25 * s, 17 * s + 3, { mid: true, rot: t + p * 7, a: s * 1.7 })); } },
    lame_acier: { d: 1000, h: 0.45, m: 'lunge', q: 1, s: 'metal', f(c, p) { const D = c.dir, k = ph(p, 0.2, 0.46), an = mix(-1.35, 1.15, k * k) * D, a = Math.min(1, p * 7) * (1 - ph(p, 0.6, 0.78)); for (let i = 2; i >= 0; i--) pic(c, 'sword0', c.D.x - D * 48, c.D.y + 30, 128, { rot: an - i * 0.13 * D * bell(k), a: i ? a * 0.25 * (k > 0 && k < 1 ? 1 : 0) : a }); cutp(c, 'steelslash0', c.D.x, c.D.y, 142, 0.1, ph(p, 0.32, 0.88)); burst(c, c.D.x, c.D.y, ph(p, 0.45, 0.9), 14, 82, (x, y, s) => { glow(c.g, x, y, 8 * s, '#FFD36A', s); star(c.g, x, y, 5 * s, '#FFFFFF', s * 1.6); }); } },
    forteresse: { d: 1250, h: 0.42, self: 1, q: 1, s: 'metal', f(c, p) { const { x, y } = c.A, k = ph(p, 0, 0.36), a = Math.min(1, p * 6) * (1 - ph(p, 0.84, 1)), Y = y - 150 * (1 - k * k), b = p > 0.36 ? Math.exp(-(p - 0.36) * 22) * Math.sin((p - 0.36) * 70) * 5 : 0; glow(c.g, x, y, 95, '#9CC8FF', bell(p) * 0.55); pic(c, 'wall0', x, Y + b, 138, { mid: true, a: a * 0.93 }); boom(c, 'impact1', x, c.foot(c.A), ph(p, 0.35, 0.6), 105); pic(c, 'dust0', x, c.foot(c.A) + 14, 40 * out(ph(p, 0.36, 0.6)), { w: 175, a: 1 - ph(p, 0.5, 0.8) }); const s = ph(p, 0.52, 0.76); if (s > 0 && s < 1) { c.g.save(); c.g.beginPath(); c.g.arc(x, y, 60, 0, TAU); c.g.clip(); line(c.g, [[x - 85 + 170 * s, y - 75], [x - 125 + 170 * s, y + 75]], [['#FFFFFF66', 26], ['#FFFFFF', 7]], 0.75); c.g.restore(); } } },
    lame_orichal: { d: 1200, h: 0.36, h2: 0.58, m: 'dash', q: 3, s: 'metal', f(c, p) { const { x, y } = c.D; veil(c, '#2A1000', bell(p) * 0.3); glow(c.g, x, y, 115, '#FF9A1F', bell(p) * 0.75); cutp(c, 'goldslash0', x, y, 178, -0.2, ph(p, 0.2, 0.68)); cutp(c, 'goldslash1', x, y, 185, 2.8, ph(p, 0.42, 0.95)); boom(c, 'flash0', x, y, ph(p, 0.57, 0.76), 130); [0.36, 0.58].forEach((t, i) => burst(c, x, y, ph(p, t, t + 0.4), 14, 110, (X, Y, s, q) => { glow(c.g, X, Y, 8 * s, '#FFB03A', s * 1.3); line(c.g, [[X, Y], [X - Math.cos(q) * 12 * s, Y - Math.sin(q) * 12 * s]], [['#FFE9A0', 1.8 * s]], s * 1.6); }, 60 + i * 60)); } },
    piege_de_roc: { d: 1250, h: 0.55, m: 'cast', q: 1, s: 'rock', f(c, p) { const y = c.foot(c.D) + 12, a = 1 - ph(p, 0.86, 1); parts(c, 6, (i, r, s, t) => { const k = ph(p, i * 0.04, 0.36 + i * 0.04), X = c.D.x + (i / 5 - 0.5) * 130; if (k > 0 && k < 1) pic(c, 'rock' + (i % 2), mix(c.A.x, X, k), mix(c.A.y, y - 8, k) - 95 * Math.sin(Math.PI * k), 26 + 12 * r, { mid: true, rot: p * 12 + i }); }); pic(c, 'rockspike1', c.D.x + 6, y - 10, 58, { w: 150, reveal: out(ph(p, 0.44, 0.58)), a: a * 0.9, fx: true }); pic(c, 'rockspike0', c.D.x, y, 72, { w: 190, reveal: out(ph(p, 0.36, 0.52)), a }); const b = ph(p, 0.36, 0.85); pic(c, 'dust0', c.D.x, y + 8, 48 * out(b), { w: 110 + 110 * out(b), a: b > 0 ? bell(b) : 0 }); } },
    // Universelles
    aura_de_fer: { d: 1200, h: 0.52, self: 1, m: 'pump', s: 'buff', f(c, p) { const { x, y } = c.A, a = bell(p) ** 0.55, k = 0.6 + 0.4 * out(ph(p, 0, 0.4)); glow(c.g, x, y, 95, '#6AD8E8', a * 0.5); pic(c, 'gears0', x, y, 165 * k, { mid: true, rot: p * 3.2, a }); pic(c, 'gears1', x, y, 128 * k, { mid: true, rot: -p * 3.8, a: a * 0.75 }); } },
    hate_ancienne: { d: 1100, h: 0.5, self: 1, m: 'zip', s: 'buff', f(c, p) { const g = c.g, { x, y } = c.A, a = bell(p) ** 0.55; glow(g, x, y, 95, '#4FE8D8', a * 0.5); pic(c, 'clock0', x, y - 4, 138, { mid: true, a: a * 0.72, rot: -p * 0.6 }); [[p * 38, 44], [p * 8, 30]].forEach(([t, l]) => line(g, [[x, y - 4], [x + Math.cos(t) * l, y - 4 + Math.sin(t) * l]], [['#3A2A08', 6], ['#FFE9A0', 3]], a)); parts(c, 16, (i, r, s, t) => { const k = (p * 3 + t) % 1, Y = y - 60 + r * 120; line(g, [[x + 100 - 200 * k, Y], [x + 100 - 200 * k + 30 + 26 * s, Y]], [['#4FE8D888', 3.5], ['#FFFFFF', 1.2]], a * bell(k)); }); } },
    lutte: { d: 850, h: 0.32, h2: 0.6, m: 'dash', f(c, p) { [[0.18, -20, -14], [0.36, 18, 6], [0.54, -4, 20]].forEach(([t, dx, dy], i) => boom(c, 'impact' + (i % 2), c.D.x + dx, c.D.y + dy, ph(p, t, t + 0.34), 82, i)); pic(c, 'dust0', c.D.x, c.foot(c.D) + 8, 32, { w: 135, a: bell(ph(p, 0.15, 1)) * 0.8 }); } },
    // Hors attaque : brûlure de fin de tour
    _brulure: { d: 750, h: 0.4, s: 'fire', f(c, p) { const y = c.foot(c.D) + 6, a = bell(p) ** 0.6; glow(c.g, c.D.x, c.D.y, 70, '#FF6A14', a * 0.5); [[-26, 62], [24, 70], [0, 84]].forEach(([dx, h], i) => pic(c, 'firecol' + ((fr(c, 3, 85) + i) % 3), c.D.x + dx, y, h * out(ph(p, 0, 0.4)), { a: a * 0.9, sway: 4 })); embers(c, p, c.D.x, y, 80, a); } },
  };
  const SOUND = { feu: 'fire', eau: 'water', electrique: 'elec', air: 'wind', ombre: 'dark', lumiere: 'light', glace: 'ice', metal: 'metal', plante: 'leaf', neutre: 'hit' };
  const sound = (k) => { try { window.PM_S4 && PM_S4.sfx(k); } catch (e) {} };

  /* ── Le moteur calcule, on note tout : état des deux camps avant et après chaque attaque ── */
  const REC = []; let ORIGIN = 0;
  const snap = (f) => (f ? { ref: f, id: f.pokepomId, name: f.name, level: f.level, type: f.type, hp: Math.max(0, f.hp), max: f.maxHp } : null);
  const EFF = /class="pm-log-line eff"/;
  function events(list) { // ce qu'il faut écrire au-dessus des PokePoms
    const o = { miss: false, eff: '', st: [] };
    list.forEach((e) => { if (e.type === 'miss') o.miss = true; if (e.type === 'effectiveness') o.eff = String(e.label).replace(/<[^>]+>/g, ''); if (e.type === 'stage') o.st.push({ name: e.target, stat: e.stat, dir: e.dir }); });
    return o;
  }
  function record(fn, args, att, def, move) {
    const bs = _pmBattleState, on = bs && !bs.ended && (att === bs.playerFighter || att === bs.opponentFighter) && (def === bs.playerFighter || def === bs.opponentFighter);
    const b = on && { me: snap(bs.playerFighter), foe: snap(bs.opponentFighter) };
    const r = fn.apply(null, args);
    if (on) {
      if (!REC.length) ORIGIN = bs.log.length;
      const burn = !move && r.some((e) => e.type === 'burn_damage'), side = att === bs.playerFighter ? 'me' : 'foe', mine = side === 'me' ? 'foe' : 'me';
      REC.push({ bs, n: r.length, id: move ? move.id : burn ? '_brulure' : null, type: move ? move.type : 'feu', cat: move ? move.category : '', att: move ? side : mine, def: move ? mine : side, before: b, after: { me: snap(bs.playerFighter), foe: snap(bs.opponentFighter) }, ...events(r) });
    }
    return r;
  }
  const _exec = pmExecuteMove; pmExecuteMove = function (att, def, move) { return record(_exec, arguments, att, def, move); };
  const _eot = pmApplyEndOfTurnEffects; pmApplyEndOfTurnEffects = function (f, o) { return record(_eot, arguments, f, o, null); };

  /* ── Lecteur ── */
  let RUN = null, waiters = [];
  const IDS = [{ me: 'pm-battle-player', foe: 'pm-battle-opp' }, { me: 'pvp-active-me', foe: 'pvp-active-opp' }];
  const blank = document.createElement('canvas').getContext('2d');
  function preload(ids) { const q = { x: 50, y: 60, h: 100 }; ids.forEach((id) => { const F = FX[id]; if (!F || F.pre) return; TRACK = new Set(); const c = { g: blank, W: 9, H: 9, A: q, D: q, dir: 1, calm: true, r: (n) => (Math.abs(Math.sin(n * 78.233) * 437.585)) % 1, foot: () => 99 }; for (let p = 0.02; p < 1; p += 0.03) { c.t = p * 4000; try { F.f(c, p); } catch (e) {} } F.pre = [...TRACK]; TRACK = null; }); }
  const loaded = (id) => (preload([id]), FX[id] || FX.lutte).pre.every((m) => m.complete);
  function stop() { if (RUN) { RUN.dead = true; RUN = null; } waiters.splice(0).forEach((w) => w()); }
  function done() { return RUN ? new Promise((r) => waiters.push(r)) : Promise.resolve(); }
  function play(root, list, ids, last, hidden, onEnd) {
    stop();
    const field = root.querySelector('.pm-battle-field'), arena = root.querySelector('.pm-battle-arena'); if (!field) { onEnd && onEnd(); return; }
    const el = { me: document.getElementById(ids.me), foe: document.getElementById(ids.foe) }; if (!el.me || !el.foe) { onEnd && onEnd(); return; }
    const info = {}, final = {}, shown = {}, quiet = calm(), run = (RUN = { dead: false });
    ['me', 'foe'].forEach((s) => { info[s] = el[s].closest('.pm-battle-side').querySelector('.pm-battle-info'); final[s] = info[s].innerHTML; });
    const lines = [...arena.querySelectorAll('.pm-battle-log .pm-log-line')].filter((x) => x.parentElement.classList.contains('pm-battle-log'));
    let hide = Math.min(lines.length, hidden); const logBox = lines[0] && lines[0].parentElement;
    const reveal = (n) => { hide = Math.max(0, hide - n); lines.forEach((l, i) => { l.style.display = i >= lines.length - hide ? 'none' : ''; }); if (logBox) logBox.scrollTop = logBox.scrollHeight; };
    reveal(0); arena.classList.add('pm-fx-on');
    field.style.position = 'relative';
    const cv = document.createElement('canvas'); cv.className = 'pm-fx'; cv.setAttribute('aria-hidden', 'true'); field.appendChild(cv);
    const g = cv.getContext('2d');
    const tr = (e, frames, opt) => { try { return e.animate(frames, opt); } catch (x) { return null; } };
    function bar(s, f, slow) {
      const b = info[s].querySelector('.pm-hp-fill'), t = info[s].querySelector('.pm-battle-hp-text'); if (!b || !f) return;
      b.style.transition = slow ? 'width .5s ease-out' : 'none'; if (slow) void b.offsetWidth;
      b.style.width = f.hp / f.max * 100 + '%'; b.classList.remove('ok', 'mid', 'low'); b.classList.add(pmHpClass({ hp: f.hp, maxHp: f.max })); if (t) t.textContent = `${Math.round(f.hp)} / ${f.max} HP`;
    }
    function sprite(s, f, enter) { // un autre PokePom que celui affiché : on change l'image et l'étiquette
      if (!f) return; const same = shown[s] && shown[s].ref === f.ref;
      if (!same) {
        shown[s] = f; el[s].style.opacity = ''; el[s].getAnimations && el[s].getAnimations().forEach((a) => { if (a.pmfx) a.cancel(); });
        drawPokePom(el[s], f.id);
        const n = info[s].querySelector('.pm-battle-name'), l = info[s].querySelector('.pm-battle-level'); if (n) n.textContent = f.name; if (l) l.textContent = `Niv ${f.level} · ${PM_TYPE_EMOJI[f.type] || ''}`;
        if (enter) { run.enter.push({ s, t0: performance.now() }); if (!quiet) tr(el[s], [{ transform: 'scale(.15)', filter: 'brightness(4)' }, { transform: 'scale(1.08)', filter: 'brightness(1.6)', offset: 0.75 }, { transform: 'none', filter: 'none' }], { duration: 380, easing: 'ease-out' }); }
      }
    }
    run.enter = []; const pops = [];
    let W = 0, H = 0, U = 1, pos = null;
    function measure() {
      const r = field.getBoundingClientRect(); W = field.clientWidth; H = field.clientHeight; const k = Math.min(2, window.devicePixelRatio || 1, Math.max(0.75, Math.sqrt(1.6e6 / Math.max(1, W * H)))); // grand écran : pas plus de 1,6 million de pixels
      if (cv.width !== Math.round(W * k) || cv.height !== Math.round(H * k)) { cv.width = Math.round(W * k); cv.height = Math.round(H * k); }
      const q = {}; let S = 0; ['me', 'foe'].forEach((s) => { const e = el[s], p = e.offsetParent ? e.offsetParent.getBoundingClientRect() : r; const w = e.offsetWidth, h = e.offsetHeight, x = p.left - r.left - field.clientLeft + e.offsetLeft + w / 2, y = p.top - r.top - field.clientTop + e.offsetTop + h / 2; q[s] = { x, y, h }; S += w; });
      U = Math.max(0.3, S / 200); ['me', 'foe'].forEach((s) => { q[s].x /= U; q[s].y /= U; q[s].h /= U; }); pos = q; g.setTransform(k * U, 0, 0, k * U, 0, 0); g.clearRect(0, 0, W / U + 1, H / U + 1);
    }
    const pop = (s, txt, col, size = 17, dy = 0) => pops.push({ s, txt, col, size, dy, t0: performance.now() });
    function text(p, now) {
      const k = (now - p.t0) / 1050; if (k >= 1) return false; const a = pos[p.s], y = a.y - a.h * 0.28 - out(k) * 20 + p.dy, s = p.size * (quiet ? 1 : k < 0.12 ? 0.6 + 5 * k : Math.max(1, 1.2 - (k - 0.12) * 2));
      g.save(); al(g, 1 - ph(k, 0.75, 1)); g.font = `800 ${s}px 'Bricolage Grotesque',system-ui,sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = s * 0.28; g.strokeStyle = '#14101C'; const w = g.measureText(p.txt).width / 2 + 4, x = Math.max(w, Math.min(W / U - w, a.x)), Y = Math.max(s, y); g.strokeText(p.txt, x, Y); g.fillStyle = p.col; g.fillText(p.txt, x, Y); g.restore(); return true;
    }
    function lunge(m, r, F) {
      if (quiet || !m) return; const s = r.att, t = r.def, a = pos[s], d = pos[t], dx = (d.x - a.x) * U, dy = (d.y - a.y) * U, h = F.h, e = el[s]; let K = null;
      if (m === 'dash') K = [{ transform: 'none' }, { transform: `translate(${-dx * 0.06}px,${-dy * 0.06}px)`, offset: h * 0.4 }, { transform: `translate(${dx * 0.62}px,${dy * 0.62}px)`, offset: h }, { transform: `translate(${dx * 0.5}px,${dy * 0.5}px)`, offset: Math.min(0.95, h + 0.12) }, { transform: 'none' }];
      if (m === 'lunge') K = [{ transform: 'none' }, { transform: `translate(${dx * 0.16}px,${dy * 0.16}px)`, offset: h }, { transform: 'none' }];
      if (m === 'cast') K = [{ transform: 'none' }, { transform: `translate(${-dx * 0.04}px,${-dy * 0.04}px) scale(.95)`, offset: h * 0.35 }, { transform: `translate(${dx * 0.05}px,${dy * 0.05}px) scale(1.07)`, offset: h * 0.7 }, { transform: 'none' }];
      if (m === 'pump') K = [{ transform: 'none' }, { transform: 'scale(.92)', offset: 0.25 }, { transform: 'scale(1.13)', offset: 0.6 }, { transform: 'none' }];
      if (m === 'zip') K = [0, -9, 9, -9, 9, -5, 0].map((v) => ({ transform: `translateX(${v}px)` }));
      tr(e, K, { duration: F.d, easing: 'ease-in-out' });
    }
    function impact(r, F, second) {
      const D = r.def, dmg = r.before[D].hp - r.after[D].hp;
      if (r.miss) { if (!second) { pop(D, 'Raté !', '#E6F1FF'); if (!quiet) tr(el[D], [{ transform: 'none' }, { transform: `translateX(${D === 'foe' ? 26 : -26}px)`, offset: 0.4 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' }); } return; }
      if (dmg > 0 || (second && !F.self)) {
        sound('hit');
        if (!quiet) { tr(el[D], [{ transform: 'none', filter: 'brightness(3)' }, { transform: 'translateX(-9px)', filter: 'brightness(1.8)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(-5px)' }, { transform: 'none', filter: 'none' }], { duration: 380 }); if (F.q) { const z = F.q * 4; tr(field, [0, z, -z, z * 0.6, -z * 0.4, 0].map((v, i) => ({ transform: `translate(${v}px,${i % 2 ? v / 2 : -v / 2}px)` })), { duration: 340 }); } }
      }
      if (second) return;
      if (dmg > 0) { const big = dmg > r.before[D].max * 0.35 || /super/i.test(r.eff); pop(D, '-' + Math.round(dmg), big ? '#FFD84A' : '#FFFFFF', big ? 31 : 24); if (r.eff) pop(D, r.eff.replace(/^[^\wÀ-ÿ]+/, ''), '#FFE98A', 12, 17); }
      const own = r.after[r.att].hp - r.before[r.att].hp; if (own) pop(r.att, (own > 0 ? '+' : '') + Math.round(own), own > 0 ? '#8CFFA8' : '#FFB0A0', 21);
      r.st.forEach((s, i) => { const who = r.after.me.name === r.after.foe.name ? (s.dir > 0 ? r.att : D) : s.name === r.after.me.name ? 'me' : 'foe'; run.arrows.push({ s: who, up: s.dir > 0, t0: performance.now() }); pop(who, `${{ ATK: 'Attaque', DEF: 'Défense', VIT: 'Vitesse' }[s.stat] || s.stat} ${s.dir > 0 ? '+' : '−'}`, s.dir > 0 ? '#FFD84A' : '#9CC8FF', 14, i * 15 + (dmg > 0 && who === D ? 32 : 0)); });
      ['me', 'foe'].forEach((s) => bar(s, r.after[s], !quiet)); reveal(r.n);
      ['me', 'foe'].forEach((s) => { if (r.after[s].hp <= 0 && r.before[s].hp > 0) { sound('faint'); el[s].dataset.fxko = '1'; const a = tr(el[s], [{ transform: 'none', opacity: 1 }, { transform: 'translateY(6px)', opacity: 1, offset: 0.3 }, { transform: quiet ? 'none' : 'translateY(45%) scale(1,.55)', opacity: 0 }], { duration: 520, delay: quiet ? 100 : 380, fill: 'forwards', easing: 'ease-in' }); if (a) a.pmfx = true; else el[s].style.opacity = 0; r.ko = true; } });
    }
    run.arrows = [];
    function arrows(q, now) { const k = (now - q.t0) / 800; if (k >= 1) return false; const a = pos[q.s]; for (let i = 0; i < 5; i++) { const z = (k * 1.3 + i * 0.17) % 1, x = a.x + (i - 2) * 21, y = a.y + (q.up ? 45 - z * 95 : -45 + z * 95), s = q.up ? -1 : 1; poly(g, [[x, y + s * 13], [x + 10, y], [x + 4, y], [x + 4, y - s * 12], [x - 4, y - s * 12], [x - 4, y], [x - 10, y]], q.up ? '#FFB52E' : '#4F9CFF', bell(z) * (1 - ph(k, 0.8, 1)) * 1.6, '#FFFFFF'); } return true; }
    function finish(skip) {
      if (run.dead) return; run.dead = true; if (RUN === run) RUN = null; field.removeEventListener('click', onSkip); arena.removeEventListener('click', onSkip, true);
      cv.remove(); reveal(1e6); arena.classList.remove('pm-fx-on');
      ['me', 'foe'].forEach((s) => { const f = last[s]; sprite(s, f, !skip); info[s].innerHTML = final[s]; el[s].style.opacity = f && f.hp <= 0 ? 0 : ''; });
      onEnd && onEnd(); waiters.splice(0).forEach((w) => w());
    }
    const onSkip = (e) => { if (e.type === 'click' && (field.contains(e.target) || arena.classList.contains('pm-fx-wait'))) { e.preventDefault(); e.stopPropagation(); finish(true); } };
    arena.addEventListener('click', onSkip, true);
    const start = list[0] ? list[0].before : last;
    const known = play.last || {}; play.last = { me: last.me && last.me.ref, foe: last.foe && last.foe.ref, k: ids.me };
    // départ : on remet l'écran dans l'état d'AVANT le tour, une fois les images dessinées par la page
    ['me', 'foe'].forEach((s) => { bar(s, start[s], false); const n = info[s].querySelector('.pm-battle-name'); if (n && start[s].ref !== last[s].ref) n.textContent = start[s].name; });
    let i = -1, t0 = 0, cur = null, F = null, hit = 0;
    const next = (now) => { do { i++; cur = list[i]; if (cur && !cur.id) { ['me', 'foe'].forEach((s) => bar(s, cur.after[s], !quiet)); reveal(cur.n); } } while (cur && !cur.id); if (!cur) return false; F = FX[cur.id] || FX.lutte; t0 = now; hit = 0; ['me', 'foe'].forEach((s) => sprite(s, cur.before[s], true)); sound(F.s || SOUND[cur.type] || 'hit'); return true; };
    setTimeout(() => {
      if (run.dead) return;
      measure(); let wait = 0; const now0 = performance.now();
      ['me', 'foe'].forEach((s) => { const fresh = known.k !== ids.me || known[s] !== start[s].ref; sprite(s, start[s], fresh); if (fresh) wait = 430; });
      let going = false; const seed = Math.random() * 1000;
      const loop = (now) => {
        if (run.dead) return; if (!cv.isConnected) { stop(); waiters.splice(0).forEach((w) => w()); return; }
        measure();
        run.enter = run.enter.filter((e) => { const k = (now - e.t0) / 480, a = pos[e.s]; if (k >= 1) return false; ring(g, a.x, a.y, 90 * out(cl(k)), 9 * (1 - cl(k)), '#FFFFFF', 1 - k); glow(g, a.x, a.y, 70, '#FFF6C8', 1 - k); return true; });
        if (!going && now - now0 >= wait && (now - now0 > 1500 || list.every((q) => !q.id || loaded(q.id)))) { going = true; if (!next(now)) { if (run.enter.length) { going = false; wait = 1e9; } else return finish(); } else lunge(F.m, cur, F); }
        if (wait > 1e8 && !run.enter.length) return finish();
        if (going && cur) {
          const p = (now - t0) / F.d;
          if (p < 1) {
            const A = pos[cur.att], D = pos[cur.def], c = { g, t: now, W: W / U, H: H / U, A, D: cur.miss ? { ...D, x: D.x + (cur.def === 'foe' ? -34 : 34), y: D.y + 14 } : D, dir: D.x >= A.x ? 1 : -1, calm: quiet, r: (n) => { const v = Math.sin((seed + i * 7) * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); }, foot: (q) => q.y + q.h * 0.44 };
            g.save(); try { F.f(c, Math.max(0, p)); } catch (e) { console.warn('[anim]', cur.id, e); } g.restore();
          }
          if (hit < 1 && p >= F.h) { hit = 1; impact(cur, F, false); }
          if (hit < 2 && F.h2 && p >= F.h2) { hit = 2; if (!cur.miss) impact(cur, F, true); }
          const tail = cur.ko ? 1000 - F.d * (1 - F.h) : 0;
          if (now - t0 > F.d + Math.max(130, tail)) { if (next(now)) lunge(F.m, cur, F); else { cur = null; } }
        }
        run.arrows = run.arrows.filter((q) => arrows(q, now));
        for (let k = pops.length - 1; k >= 0; k--) if (!text(pops[k], now)) pops.splice(k, 1);
        if (going && !cur && !pops.some((q) => now - q.t0 < 650)) return finish();
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }, 5);
  }

  /* ── Combats contre l'ordinateur ── */
  const _render = window.pmRenderBattle;
  window.pmRenderBattle = pmRenderBattle = function (page) {
    stop(); const r = _render.apply(this, arguments);
    try {
      const bs = _pmBattleState, list = REC.splice(0).filter((x) => x.bs === bs); if (!bs) return r;
      const last = { me: snap(bs.playerFighter), foe: snap(bs.opponentFighter) }, arena = page.querySelector('.pm-battle-arena'), ids = IDS[0];
      setTimeout(() => preload([bs.playerFighter, bs.opponentFighter].flatMap((f) => (f.moves || []).map((m) => m.id))), 60);
      const known = play.last || {}, fresh = known.k !== ids.me || known.me !== last.me.ref || known.foe !== last.foe.ref;
      if (!list.length && !fresh) { ['me', 'foe'].forEach((s) => { if (last[s].hp <= 0) document.getElementById(ids[s]).style.opacity = 0; }); return r; }
      if (bs.ended || bs.forcedSwitch) arena.classList.add('pm-fx-wait'); // la suite dévoile le résultat : on attend la fin
      play(page, list, ids, last, list.length ? bs.log.length - ORIGIN : 0, () => arena.classList.remove('pm-fx-wait'));
    } catch (e) { console.warn('[anim]', e); }
    return r;
  };
  const _evo = pmShowEvolutionAnimation; pmShowEvolutionAnimation = function () { const a = arguments; return done().then(() => _evo.apply(null, a)); };

  /* ── Combats entre joueurs : le tour est résolu ailleurs, on le relit dans le journal du combat ── */
  let PREV = null; const byName = {}; Object.values(PM_MOVES).forEach((m) => { byName[m.name] = m; });
  const psnap = (f, key) => f && { ref: key, id: f.pokepomId, name: f.name, level: f.level, type: f.type, hp: Math.max(0, f.hp), max: f.maxHp };
  function active(b, k) { const i = b[k + 'ActiveIdx'] || 0, f = (b[k + 'Team'] || [])[i]; return psnap(f, k + i); }
  function readLog(old, b, me) {
    const opp = me === 'p1' ? 'p2' : 'p1', S = { me: active(old, me), foe: active(old, opp) }, out = []; let cur = null, flip = 0;
    const plain = (l) => l.replace(/<[^>]+>/g, '').trim(), at = () => ({ me: { ...S.me }, foe: { ...S.foe } }), sideOf = (n) => (S.me.name === n && S.foe.name !== n ? 'me' : S.foe.name === n && S.me.name !== n ? 'foe' : null);
    for (const l of (b.log || []).slice((old.log || []).length)) {
      const t = plain(l), mv = /utilise <strong>([^<]+)<\/strong>/.exec(l); let m;
      if (mv && byName[mv[1]]) { const M = byName[mv[1]], a = sideOf(t.split(' utilise ')[0]) || (flip++ % 2 ? 'foe' : 'me'), z = at(); cur = { n: 1, id: M.id, type: M.type, cat: M.category, att: a, def: a === 'me' ? 'foe' : 'me', before: z, after: z, miss: false, eff: '', st: [] }; out.push(cur); continue; }
      if ((m = /^(.*) envoie (.+?) !$/.exec(t))) { const s = t.startsWith(b[me].displayName) ? 'me' : 'foe', k = s === 'me' ? me : opp, j = (old[k + 'Team'] || []).findIndex((f) => f.name === m[2].replace(/^.* envoie /, '')); if (j >= 0) S[s] = psnap(old[k + 'Team'][j], k + j); cur = null; }
      if (!cur) { out.push({ n: 1, id: null, before: at(), after: at() }); continue; }
      cur.n++;
      if (/rate son attaque/.test(t)) cur.miss = true;
      if (EFF.test(l)) cur.eff = t;
      if ((m = /^(.*) perd (\d+) PV( à cause)?/.exec(t))) { const w = m[3] ? sideOf(m[1]) : cur.def; if (m[3]) { cur.n--; cur = { n: 1, id: '_brulure', type: 'feu', cat: '', att: w === 'me' ? 'foe' : 'me', def: w || 'foe', before: at(), after: at(), miss: false, eff: '', st: [] }; out.push(cur); } S[cur.def].hp = Math.max(0, S[cur.def].hp - +m[2]); }
      else if ((m = /subit (\d+) de dégâts de recul/.exec(t))) S[cur.att].hp = Math.max(0, S[cur.att].hp - +m[1]);
      else if ((m = /récupère (\d+) PV/.exec(t))) S[cur.att].hp = Math.min(S[cur.att].max, S[cur.att].hp + +m[1]);
      else if ((m = /^(.*), (ATK|DEF|VIT) (augmente|baisse)/.exec(t))) cur.st.push({ name: m[1], stat: m[2], dir: m[3] === 'augmente' ? 1 : -1 });
      cur.after = at();
    }
    return out;
  }
  const _pvp = pvpRenderBattleUI;
  pvpRenderBattleUI = window.pvpRenderBattleUI = function (b) {
    const old = PREV, me = b && pvpIdentifyMe(b), root = document.getElementById('pvp-battle-content');
    let list = []; try { if (me && old && old.id === b.id && (b.log || []).length > (old.log || []).length) list = readLog(old, b, me); } catch (e) { console.warn('[anim]', e); }
    PREV = b ? JSON.parse(JSON.stringify(b)) : null;
    const go = list.some((x) => x.id) && root, opp = me === 'p1' ? 'p2' : 'p1';
    if (go && b.status === 'completed' && root.querySelector('.pm-battle-field') && document.getElementById('pvp-active-me')) { // dernier coup : on le montre, puis l'écran de fin
      pvpDetachListener(); const a = root.querySelector('.pm-battle-arena'), last = { me: active(b, me), foe: active(b, opp) }; a.classList.add('pm-fx-wait');
      play(root, list, IDS[1], last, 0, () => { if (document.getElementById('pvp-battle-content') === root) _pvp(b); }); return;
    }
    if (!go && RUN && old && b && old.id === b.id && b.status === 'active' && (b.log || []).length === (old.log || []).length) { const x = this, y = arguments; stop(); return _pvp.apply(x, y); }
    stop(); const r = _pvp.apply(this, arguments);
    if (go) try { play(root, list, IDS[1], { me: active(b, me), foe: active(b, opp) }, b.log.length - old.log.length); } catch (e) { console.warn('[anim]', e); }
    return r;
  };

  const css = document.createElement('style');
  css.textContent = `.pm-fx{position:absolute!important;inset:0;width:100%!important;height:100%!important;z-index:3;pointer-events:none;image-rendering:auto!important}
    #page-pokepom .pm-ds-battle .pm-battle-info{z-index:2}
    .pm-fx-on .pm-battle-field{cursor:pointer}.pm-fx-wait>:not(.pm-battle-field,.pm-battle-log){visibility:hidden}`;
  document.head.appendChild(css);
  window.PM_FX = { FX, play, done, stop, REC }; // pour vérifier : chaque attaque de PM_MOVES doit avoir son entrée
})();
