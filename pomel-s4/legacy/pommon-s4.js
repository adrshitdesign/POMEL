/* ═══════════════════════════════════════════════════════════════════════════
   POKEPOM — EXTENSION SAISON 4
   Chargé après pommon.js. Ajoute sans réécrire le jeu de la S3 :
     1. 22 PokePoms (pixel art généré), dont 6 évolutions, 3 légendaires
        et un mythique (Pomélor)
     2. La Région 3 « La Grande Ceinture » (5 zones, Tour Grisaille)
     3. Les légendaires à horaires (nuit, week-end, pause déjeuner)
     4. Le mode histoire « L'affaire Grisaille » (3 chapitres, PNJ, combats
        de dresseurs, journal)
   Ouverture pilotée par le site : window.PM_FEATURES = { r3, legendaires }.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const FEAT = () => window.PM_FEATURES || { r3: true, legendaires: true };

  /* ─────────────────────────────────────────────────────────────────────────
     1. GÉNÉRATEUR DE PIXEL ART (grille 32×32, rendue en 64×64)
     Formes simples → contour et ombrage automatiques, comme les sprites S3.
     ───────────────────────────────────────────────────────────────────────── */
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const toHex = (rgb) => '#' + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const shade = (h, f) => { const c = hex(h); return toHex(c.map((v) => (f > 0 ? v + (255 - v) * f : v * (1 + f)))); };

  function raster(ops) {
    const N = 32, buf = new Array(N * N).fill(null), flat = new Array(N * N).fill(false);
    const set = (x, y, c, f) => { x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= N || y >= N) return; buf[y * N + x] = c; flat[y * N + x] = !!f; };
    const inTri = (px, py, a, b, c) => {
      const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
      const l1 = ((b[1] - c[1]) * (px - c[0]) + (c[0] - b[0]) * (py - c[1])) / d;
      const l2 = ((c[1] - a[1]) * (px - c[0]) + (a[0] - c[0]) * (py - c[1])) / d;
      return l1 >= -0.01 && l2 >= -0.01 && 1 - l1 - l2 >= -0.01;
    };
    for (const op of ops) {
      const k = op[0];
      if (k === 'e') { const [, cx, cy, rx, ry, c, f] = op; for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) { const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry; if (dx * dx + dy * dy <= 1) set(x, y, c, f); } }
      else if (k === 'r') { const [, x0, y0, w, h, c, f] = op; for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) set(x, y, c, f); }
      else if (k === 't') { const [, x1, y1, x2, y2, x3, y3, c, f] = op; const A = [x1, y1], B = [x2, y2], C = [x3, y3]; for (let y = Math.floor(Math.min(y1, y2, y3)); y <= Math.max(y1, y2, y3); y++) for (let x = Math.floor(Math.min(x1, x2, x3)); x <= Math.max(x1, x2, x3); x++) if (inTri(x + 0.5, y + 0.5, A, B, C)) set(x, y, c, f); }
      else if (k === 'l') { const [, x1, y1, x2, y2, c, w = 1, f] = op; const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) * 2) + 1; for (let i = 0; i <= n; i++) { const x = x1 + ((x2 - x1) * i) / n, y = y1 + ((y2 - y1) * i) / n; for (let dy = 0; dy < w; dy++) for (let dx = 0; dx < w; dx++) set(x + dx - (w - 1) / 2, y + dy - (w - 1) / 2, c, f); } }
      else if (k === 'p') { const [, pts, c] = op; for (let i = 0; i < pts.length; i += 2) set(pts[i], pts[i + 1], c, true); }
      else if (k === 'eye') { const [, x, y, big] = op; set(x, y, '#ffffff', 1); set(x + 1, y, '#ffffff', 1); set(x, y + 1, '#ffffff', 1); set(x + 1, y + 1, '#16141c', 1); if (big) { set(x, y - 1, '#ffffff', 1); set(x + 1, y - 1, '#ffffff', 1); set(x + 1, y + 2, '#16141c', 1); set(x, y + 2, '#ffffff', 1); } }
    }
    const out = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, c = buf[i];
      if (c) {
        let col = c;
        if (!flat[i]) {
          const up = y > 0 ? buf[i - N] : null, left = x > 0 ? buf[i - 1] : null, down = y < N - 1 ? buf[i + N] : null, right = x < N - 1 ? buf[i + 1] : null;
          if (!up || !left) col = shade(c, 0.22); else if (!down || !right) col = shade(c, -0.25);
        }
        out.push([x, y, col]);
      } else {
        const nb = [y > 0 && buf[i - N], y < N - 1 && buf[i + N], x > 0 && buf[i - 1], x < N - 1 && buf[i + 1]].find(Boolean);
        if (nb) out.push([x, y, shade(nb, -0.72)]);
      }
    }
    return out;
  }
  function sprite(ops) {
    let cv = null;
    return (ctx) => {
      if (!cv) {
        cv = document.createElement('canvas'); cv.width = cv.height = 64;
        const g = cv.getContext('2d');
        for (const [x, y, c] of raster(ops)) { g.fillStyle = c; g.fillRect(x * 2, y * 2, 2, 2); }
      }
      ctx.drawImage(cv, 0, 0);
    };
  }
  const slicePetals = (cx, cy, r, n, col, f = true) => Array.from({ length: n }, (_, i) => { const a0 = (i / n) * Math.PI * 2 + 0.12, a1 = ((i + 1) / n) * Math.PI * 2 - 0.12; return ['t', cx, cy, cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, cx + Math.cos(a1) * r, cy + Math.sin(a1) * r, col, f]; });

  /* ─────────────────────────────────────────────────────────────────────────
     2. LES NOUVEAUX POKEPOMS
     ───────────────────────────────────────────────────────────────────────── */
  const ART = {
    pepinelle: [
      ['e', 16, 21, 8, 7.5, '#8BD45A'], ['e', 13, 23, 4, 3, '#A8E47A', 1],
      ['t', 16, 13, 8, 6, 13, 15, '#5FB04E'], ['t', 16, 13, 24, 5, 19, 15, '#5FB04E'], ['l', 16, 14, 16, 9, '#3E8A2E', 1],
      ['e', 16, 7, 3, 3, '#FF9BB0'], ['e', 16, 7, 1.2, 1.2, '#F5CF4A', 1],
      ['eye', 12, 19], ['eye', 18, 19], ['r', 15, 24, 3, 1, '#3E7A2E', 1],
      ['e', 10, 28, 2.5, 1.5, '#5FB04E'], ['e', 22, 28, 2.5, 1.5, '#5FB04E'],
    ],
    quartzine: [
      ['e', 16, 21, 9, 7, '#9FD6F0'], ['e', 13, 22, 5, 3, '#C8ECFA', 1],
      ['t', 9, 17, 11, 6, 14, 16, '#C79BFF'], ['t', 14, 15, 16, 3, 19, 15, '#BFE8FF'], ['t', 19, 16, 22, 6, 24, 17, '#C79BFF'], ['t', 23, 18, 28, 11, 26, 20, '#BFE8FF'],
      ['p', [15, 6, 16, 8, 21, 9], '#FFFFFF'],
      ['eye', 12, 20], ['eye', 19, 20], ['r', 15, 24, 3, 1, '#4E7A9A', 1],
      ['r', 10, 27, 3, 3, '#7AB0CE'], ['r', 20, 27, 3, 3, '#7AB0CE'],
    ],
    ticketome: [
      ['e', 16, 15, 9, 9, '#8A80A8'], ['r', 7, 15, 18, 10, '#8A80A8'],
      ['t', 7, 25, 10, 25, 8.5, 29, '#8A80A8'], ['t', 12, 25, 16, 25, 14, 29, '#8A80A8'], ['t', 18, 25, 22, 25, 20, 29, '#8A80A8'], ['t', 23, 25, 25, 25, 24.5, 29, '#8A80A8'],
      ['r', 9, 18, 14, 6, '#F5CF4A'], ['r', 10, 19, 3, 4, '#2E4FA0', 1], ['p', [11, 20, 11, 21], '#FFFFFF'], ['r', 15, 20, 6, 1, '#6A5A2A', 1], ['r', 15, 22, 4, 1, '#6A5A2A', 1],
      ['eye', 12, 12], ['eye', 18, 12], ['e', 16, 16, 1.6, 1, '#2A2632', 1],
    ],
    railopin: [
      ['e', 15, 21, 10, 6.5, '#8C97A3'], ['e', 17, 23.5, 6, 3, '#C9CED6'],
      ['t', 6, 19, 9, 10, 12, 18, '#5D6A79'], ['t', 10, 17, 13, 8, 16, 16, '#5D6A79'], ['t', 14, 16, 17, 8, 20, 16, '#5D6A79'], ['t', 18, 17, 21, 10, 23, 18, '#5D6A79'],
      ['r', 8, 10, 3, 1, '#D8DCE1'], ['r', 12, 8, 3, 1, '#D8DCE1'], ['r', 16, 8, 3, 1, '#D8DCE1'], ['r', 20, 10, 3, 1, '#D8DCE1'],
      ['e', 25, 22, 5, 4, '#8C97A3'], ['r', 29, 21, 2, 2, '#16141c', 1], ['eye', 24, 19], ['r', 13, 13, 2, 2, '#FF5A6A', 1],
      ['r', 9, 27, 3, 2, '#4A5560'], ['r', 20, 27, 3, 2, '#4A5560'],
    ],
    railopique: [
      ['e', 14, 19, 12, 8, '#7D8894'], ['e', 16, 22.5, 7, 3.5, '#C9CED6'],
      ['t', 3, 18, 6, 4, 10, 16, '#4E5A68'], ['t', 8, 14, 12, 2, 15, 13, '#4E5A68'], ['t', 13, 12, 17, 1, 20, 12, '#4E5A68'], ['t', 18, 13, 22, 3, 24, 14, '#4E5A68'], ['t', 22, 16, 26, 8, 27, 17, '#4E5A68'],
      ['l', 6, 9, 24, 9, '#D8DCE1', 1], ['l', 6, 11, 24, 11, '#D8DCE1', 1],
      ['e', 26, 20, 5, 5, '#7D8894'], ['r', 30, 19, 2, 2, '#16141c', 1], ['eye', 25, 17], ['r', 9, 12, 2, 2, '#FF5A6A', 1], ['r', 20, 11, 2, 2, '#86D19A', 1],
      ['r', 6, 26, 4, 3, '#3E4854'], ['r', 13, 27, 4, 2, '#3E4854'], ['r', 21, 26, 4, 3, '#3E4854'],
    ],
    catenelle: [
      ['l', 6, 21, 3, 15, '#E0A92A', 2], ['l', 3, 15, 7, 11, '#E0A92A', 2], ['l', 7, 11, 4, 5, '#E0A92A', 2], ['p', [3, 3, 5, 2, 2, 5, 6, 4], '#9DB6FF'],
      ['e', 14, 22, 9, 4.5, '#F2C53A'], ['e', 14, 24, 6, 2, '#FFF1B8'],
      ['e', 23, 18, 5, 4.5, '#F2C53A'], ['t', 20, 15, 21, 9, 23, 14, '#F2C53A'], ['t', 24, 14, 27, 9, 27, 15, '#F2C53A'],
      ['eye', 24, 17], ['r', 27, 19, 2, 1, '#16141c', 1], ['p', [22, 20, 26, 20], '#FF7C86'],
      ['r', 8, 26, 2, 3, '#C9952A'], ['r', 18, 26, 2, 3, '#C9952A'],
    ],
    catenaure: [
      ['l', 16, 6, 12, 2, '#5D6A79', 1], ['l', 16, 6, 20, 2, '#5D6A79', 1], ['l', 12, 2, 20, 2, '#5D6A79', 1], ['p', [11, 1, 21, 1, 16, 0], '#9DB6FF'],
      ['l', 26, 26, 29, 18, '#E0A92A', 2], ['l', 29, 18, 25, 13, '#E0A92A', 2], ['l', 25, 13, 30, 8, '#E0A92A', 2],
      ['e', 16, 20, 6.5, 8.5, '#F2C53A'], ['e', 16, 22, 4, 5, '#FFF1B8'],
      ['e', 16, 11, 5.5, 5, '#F2C53A'], ['t', 11, 9, 11, 3, 14, 7, '#F2C53A'], ['t', 21, 9, 21, 3, 18, 7, '#F2C53A'],
      ['eye', 13, 10], ['eye', 18, 10], ['p', [15, 14, 16, 14], '#16141c'],
      ['l', 10, 17, 6, 22, '#E8B83A', 2], ['l', 22, 17, 26, 22, '#E8B83A', 2], ['r', 12, 28, 3, 3, '#C9952A'], ['r', 18, 28, 3, 3, '#C9952A'],
    ],
    canardisse: [
      ['e', 15, 22, 10, 6, '#4FA6C8'], ['e', 12, 21, 6, 3.5, '#3A8BB0'], ['t', 3, 19, 7, 20, 4, 23, '#3A8BB0'],
      ['e', 22, 13, 5, 5, '#2E7E86'], ['t', 26, 12, 31, 14, 26, 16, '#F2A03A'], ['eye', 22, 11],
      ['r', 13, 28, 3, 2, '#F2A03A'], ['r', 18, 28, 3, 2, '#F2A03A'], ['p', [9, 21, 11, 22, 13, 21], '#9AD4EA'],
    ],
    canarmiral: [
      ['e', 15, 21, 11, 7.5, '#4FA6C8'], ['e', 12, 20, 7, 4, '#3A8BB0'], ['t', 2, 17, 7, 19, 3, 23, '#3A8BB0'], ['e', 18, 24, 5, 2.5, '#D8EEF5'],
      ['e', 22, 12, 6, 5.5, '#2E7E86'], ['t', 27, 11, 32, 13, 27, 15, '#F2A03A'], ['eye', 23, 10],
      ['e', 21, 6, 8, 2.5, '#1F2A4A'], ['t', 14, 6, 21, 1, 28, 6, '#1F2A4A'], ['p', [21, 3, 21, 4], '#F5CF4A'],
      ['r', 9, 16, 4, 2, '#F5CF4A', 1], ['r', 13, 28, 3, 3, '#F2A03A'], ['r', 19, 28, 3, 3, '#F2A03A'],
    ],
    givrapeau: [
      ['e', 16, 22, 10, 6.5, '#7FD3E6'], ['e', 16, 25, 7, 3, '#D8F5FB'],
      ['e', 11, 15, 3.5, 3.5, '#9FE0F0'], ['e', 21, 15, 3.5, 3.5, '#9FE0F0'], ['eye', 10, 14, true], ['eye', 20, 14, true],
      ['t', 12, 11, 14, 5, 16, 11, '#E8FBFF'], ['t', 15, 11, 17, 3, 19, 11, '#E8FBFF'], ['t', 18, 11, 20, 6, 22, 11, '#E8FBFF'],
      ['l', 12, 21, 20, 21, '#4E9AB0', 1], ['r', 5, 26, 5, 3, '#5FB8CF'], ['r', 22, 26, 5, 3, '#5FB8CF'],
    ],
    fougerel: [
      ['l', 9, 17, 5, 8, '#4A9A4A', 2], ['l', 13, 16, 12, 6, '#4A9A4A', 2], ['l', 18, 16, 20, 7, '#4A9A4A', 2],
      ['p', [4, 9, 6, 10, 7, 12, 11, 7, 13, 8, 19, 8, 21, 9, 20, 6], '#86D19A'],
      ['e', 15, 22, 9, 6, '#7A5A3A'], ['e', 16, 24, 6, 2.5, '#B08A5E'],
      ['e', 23, 22, 4.5, 4, '#9A7448'], ['r', 27, 22, 2, 2, '#16141c', 1], ['eye', 22, 20],
      ['r', 10, 27, 3, 2, '#5A4028'], ['r', 18, 27, 3, 2, '#5A4028'],
    ],
    fougeraine: [
      ['l', 22, 8, 18, 2, '#4A9A4A', 1], ['l', 22, 8, 27, 2, '#4A9A4A', 1], ['l', 20, 5, 17, 5, '#4A9A4A', 1], ['l', 25, 5, 29, 5, '#4A9A4A', 1],
      ['p', [17, 1, 19, 3, 16, 4, 28, 1, 30, 4, 27, 4, 18, 6, 29, 6], '#86D19A'],
      ['e', 13, 19, 9, 5, '#8A6A44'], ['e', 13, 21, 6, 2.5, '#C9A57A'], ['r', 19, 11, 4, 8, '#8A6A44'],
      ['e', 23, 11, 4.5, 3.5, '#9A7A50'], ['r', 27, 11, 2, 1, '#16141c', 1], ['eye', 22, 9],
      ['r', 6, 23, 2, 7, '#6A4E30'], ['r', 10, 23, 2, 7, '#6A4E30'], ['r', 16, 23, 2, 7, '#6A4E30'], ['r', 20, 23, 2, 7, '#6A4E30'],
      ['t', 3, 16, 6, 18, 4, 21, '#F6EBD3'], ['p', [9, 17, 12, 18, 15, 16], '#F6EBD3'],
    ],
    verrelys: [
      ['l', 16, 18, 16, 30, '#4A9A4A', 1], ['e', 12, 26, 3, 1.5, '#5AAA5A'], ['e', 20, 24, 3, 1.5, '#5AAA5A'],
      ['e', 10, 12, 4, 6, '#F6EBD3'], ['e', 22, 12, 4, 6, '#F6EBD3'], ['e', 16, 9, 4, 6, '#FFFDF4'], ['e', 13, 16, 4, 3, '#F5E3B0'], ['e', 19, 16, 4, 3, '#F5E3B0'],
      ['e', 16, 14, 3.5, 3.5, '#F5CF4A'], ['p', [15, 13, 17, 13, 15, 15, 17, 15], '#16141c'],
      ['e', 5, 10, 3, 2, '#CFE3F0'], ['e', 27, 10, 3, 2, '#CFE3F0'], ['p', [3, 4, 28, 3, 25, 20, 6, 22], '#FFE7A3'],
    ],
    cranelot: [
      ['e', 15, 25, 12, 3.5, '#6B4C8A'], ['e', 25, 22, 3.5, 4.5, '#6B4C8A'], ['l', 24, 18, 23, 13, '#6B4C8A', 1], ['l', 27, 18, 29, 13, '#6B4C8A', 1], ['p', [23, 12, 29, 12], '#E8E0CF'],
      ['e', 13, 16, 8, 8, '#E8E0CF'], ['e', 10, 15, 2, 2.5, '#2A1E36', 1], ['e', 16, 15, 2, 2.5, '#2A1E36', 1], ['p', [10, 15, 16, 15], '#B98CFF'],
      ['r', 11, 20, 5, 2, '#2A1E36', 1], ['p', [12, 20, 14, 20], '#E8E0CF'], ['eye', 25, 20],
    ],
    ossuarion: [
      ['e', 16, 17, 9.5, 11, '#4E3A6E'], ['t', 7, 24, 10, 31, 13, 24, '#4E3A6E'], ['t', 12, 24, 15, 31, 18, 24, '#4E3A6E'], ['t', 18, 24, 21, 31, 24, 24, '#4E3A6E'],
      ['l', 11, 16, 21, 16, '#D8CFBC', 1], ['l', 10, 19, 22, 19, '#D8CFBC', 1], ['l', 11, 22, 21, 22, '#D8CFBC', 1], ['l', 16, 14, 16, 23, '#D8CFBC', 1],
      ['e', 16, 8, 5.5, 5, '#E8E0CF'], ['e', 13.5, 8, 1.6, 2, '#1E1428', 1], ['e', 18.5, 8, 1.6, 2, '#1E1428', 1], ['p', [13, 8, 18, 8], '#C98CFF'], ['r', 14, 11, 5, 1, '#1E1428', 1],
      ['l', 7, 14, 3, 20, '#4E3A6E', 2], ['l', 25, 14, 29, 20, '#4E3A6E', 2],
    ],
    paveon: [
      ['r', 8, 16, 16, 12, '#8E8478'], ['r', 11, 7, 10, 9, '#9A9084'],
      ['l', 8, 21, 24, 21, '#6E655A', 1], ['l', 13, 16, 13, 21, '#6E655A', 1], ['l', 19, 21, 19, 28, '#6E655A', 1], ['l', 16, 11, 21, 11, '#6E655A', 1],
      ['r', 13, 10, 2, 2, '#F5CF4A', 1], ['r', 17, 10, 2, 2, '#F5CF4A', 1],
      ['r', 3, 17, 5, 7, '#8E8478'], ['r', 24, 17, 5, 7, '#8E8478'], ['r', 9, 28, 5, 2, '#6E655A'], ['r', 18, 28, 5, 2, '#6E655A'],
      ['p', [10, 25, 22, 18, 12, 8], '#5FA86A'],
    ],
    cheminard: [
      ['e', 6, 19, 4, 6, '#E8702A'], ['e', 5, 15, 2.5, 2.5, '#F6EBD3'],
      ['e', 14, 22, 8, 5, '#E8702A'], ['e', 15, 24, 5, 2, '#FFD3A8'],
      ['e', 22, 17, 5, 4.5, '#E8702A'], ['t', 18, 15, 19, 9, 21, 14, '#E8702A'], ['t', 23, 14, 26, 9, 26, 15, '#E8702A'], ['t', 25, 18, 30, 19, 25, 20, '#FFD3A8'],
      ['eye', 23, 16], ['r', 29, 18, 2, 1, '#16141c', 1],
      ['r', 20, 7, 4, 5, '#A0614E'], ['r', 19, 6, 6, 2, '#6E4436'], ['e', 25, 4, 2.2, 1.6, '#C9CED6', 1], ['e', 28, 2, 1.8, 1.3, '#E2E5EA', 1], ['e', 30, 0.8, 1.2, 0.9, '#F0F2F5', 1],
      ['r', 9, 26, 2, 3, '#B8521A'], ['r', 17, 26, 2, 3, '#B8521A'],
    ],
    pigeonaille: [
      ['t', 2, 18, 8, 19, 4, 24, '#6E7887'], ['e', 14, 21, 9, 6, '#8D97A5'], ['e', 12, 20, 6, 3.5, '#6E7887'], ['r', 9, 21, 5, 1, '#4E5866', 1], ['r', 10, 23, 5, 1, '#4E5866', 1],
      ['e', 21, 17, 4, 3, '#5FA88A'], ['p', [19, 18, 20, 19, 22, 19], '#9B6FC8'],
      ['e', 23, 12, 4.5, 4.5, '#7E889A'], ['t', 27, 12, 31, 13, 27, 14, '#3A3A44'], ['r', 23, 10, 2, 2, '#FF9F43', 1], ['p', [24, 11], '#16141c'],
      ['r', 13, 27, 2, 3, '#E88A9A'], ['r', 17, 27, 2, 3, '#E88A9A'],
    ],
    pigeonarque: [
      ['t', 1, 12, 9, 13, 5, 28, '#C0392B'], ['t', 0, 16, 6, 20, 2, 24, '#6E7887'],
      ['e', 14, 20, 10, 7, '#8D97A5'], ['e', 12, 19, 7, 4, '#6E7887'], ['r', 8, 20, 6, 1, '#4E5866', 1], ['r', 9, 22, 6, 1, '#4E5866', 1],
      ['e', 21, 15, 5, 3.5, '#5FA88A'], ['p', [19, 16, 20, 17, 22, 17, 23, 16], '#9B6FC8'],
      ['e', 23, 10, 5, 5, '#7E889A'], ['t', 27, 10, 32, 11, 27, 12, '#3A3A44'], ['r', 23, 8, 2, 2, '#FF9F43', 1], ['p', [24, 9], '#16141c'],
      ['t', 19, 5, 20, 1, 22, 5, '#F5CF4A'], ['t', 21, 5, 23, 0, 25, 5, '#F5CF4A'], ['t', 24, 5, 26, 1, 27, 5, '#F5CF4A'], ['r', 19, 5, 9, 2, '#F5CF4A'], ['p', [23, 6], '#FF5A6A'],
      ['r', 12, 27, 3, 3, '#E88A9A'], ['r', 18, 27, 3, 3, '#E88A9A'],
    ],
    neonard: [
      ['e', 9, 13, 6.5, 6, '#FF4FD8'], ['e', 23, 13, 6.5, 6, '#4FE0FF'], ['e', 10, 22, 4.5, 3.5, '#FF8AE8'], ['e', 22, 22, 4.5, 3.5, '#8AF0FF'],
      ['e', 9, 13, 3, 2.5, '#FFD1F4', 1], ['e', 23, 13, 3, 2.5, '#D1F9FF', 1],
      ['e', 16, 17, 2.8, 8, '#3A2A4A'], ['e', 16, 9, 3, 3, '#3A2A4A'], ['l', 15, 7, 11, 2, '#3A2A4A', 1], ['l', 17, 7, 21, 2, '#3A2A4A', 1], ['p', [11, 2, 21, 2], '#F5CF4A'],
      ['p', [15, 9, 17, 9], '#F5CF4A'],
    ],
    brumaille: [
      ['l', 6, 20, 3, 14, '#C9D6E0', 2], ['l', 3, 14, 6, 9, '#C9D6E0', 2], ['e', 7, 8, 2.5, 2, '#E8EEF3', 1],
      ['e', 15, 21, 9, 5, '#DDE6EE'], ['e', 22, 15, 5, 4.5, '#E8EEF3'], ['t', 18, 13, 19, 7, 21, 12, '#E8EEF3'], ['t', 23, 12, 26, 7, 26, 13, '#E8EEF3'],
      ['r', 21, 15, 2, 1, '#3A4A5A', 1], ['r', 24, 15, 2, 1, '#3A4A5A', 1], ['p', [23, 17], '#FF9AA2'],
      ['e', 12, 28, 6, 1.5, '#B8C8D4', 1], ['e', 24, 27, 4, 1.3, '#C9D6E0', 1],
      ['r', 10, 25, 2, 3, '#B8C8D4'], ['r', 19, 25, 2, 3, '#B8C8D4'],
    ],
    yuzuvolt: [
      ['l', 6, 24, 2, 18, '#F5CF4A', 2], ['l', 2, 18, 6, 14, '#F5CF4A', 2], ['l', 6, 14, 1, 7, '#F5CF4A', 2], ['p', [0, 6, 2, 5, 3, 20, 1, 15], '#9DB6FF'],
      ['e', 17, 18, 10, 10, '#F5D23A'], ['p', [12, 12, 20, 11, 23, 17, 13, 24, 21, 24, 10, 18], '#D9A92A'],
      ['e', 17, 7, 3, 1.6, '#5FA86A'], ['l', 17, 8, 17, 9, '#3E7A4A', 1],
      ['t', 12, 15, 16, 16, 12, 18, '#16141c', true], ['t', 22, 15, 18, 16, 22, 18, '#16141c', true], ['p', [13, 16, 21, 16], '#FFFFFF'],
      ['r', 14, 21, 6, 1, '#16141c', 1], ['p', [14, 20, 19, 20], '#FFFFFF'],
      ['r', 11, 27, 3, 3, '#D9A92A'], ['r', 20, 27, 3, 3, '#D9A92A'], ['p', [28, 8, 29, 10, 27, 12, 30, 22], '#9DB6FF'],
    ],
    bergamaris: [
      ['e', 5, 27, 4, 3, '#2E7EC8'], ['e', 9, 25, 4.5, 3.5, '#3A8ED8'], ['e', 14, 22, 5, 4, '#2E7EC8'], ['e', 18, 18, 5, 4.5, '#3A8ED8'], ['e', 21, 14, 4.5, 4, '#2E7EC8'],
      ['p', [6, 28, 10, 26, 14, 24, 18, 20], '#9AD4F0'], ['t', 12, 19, 10, 14, 15, 18, '#5FB8E8'], ['t', 17, 15, 16, 9, 20, 13, '#5FB8E8'],
      ['e', 25, 9, 5.5, 5, '#B8D84A'], ['e', 25, 9, 3.5, 3, '#D8EC7A', 1], ['e', 25, 3.5, 2, 1.2, '#3E7A4A'],
      ['eye', 25, 8], ['l', 29, 11, 31, 14, '#F5CF4A', 1], ['l', 21, 11, 19, 14, '#F5CF4A', 1],
    ],
    kumquartz: [
      ['t', 6, 28, 10, 8, 14, 28, '#FF9A3A'], ['t', 18, 28, 22, 6, 26, 28, '#FF9A3A'], ['t', 11, 28, 16, 2, 21, 28, '#FFB45E'],
      ['t', 3, 28, 5, 18, 8, 28, '#FFD08A'], ['t', 24, 28, 27, 16, 29, 28, '#FFD08A'],
      ['e', 16, 21, 6, 6, '#FF8A2A'], ['e', 16, 21, 3.5, 3.5, '#FFC27A', 1], ['eye', 13, 19], ['eye', 17, 19],
      ['p', [16, 0, 9, 4, 23, 3, 2, 14, 30, 12], '#FFFFFF'], ['p', [12, 10, 20, 9, 14, 6], '#FFE7C2'],
    ],
    pomelor: [
      ['e', 16, 18, 13, 13, '#F5CF4A'], ['e', 16, 18, 11.5, 11.5, '#F6EBD3'], ...slicePetals(16, 18, 10, 9, '#FF7C86'), ['e', 16, 18, 2, 2, '#F6EBD3', 1],
      ['e', 12, 4, 4, 1.8, '#3E8A4A'], ['e', 20, 4, 4, 1.8, '#4E9A5A'], ['l', 16, 5, 16, 7, '#3E7A4A', 1],
      ['r', 11, 15, 3, 3, '#16141c', 1], ['r', 18, 15, 3, 3, '#16141c', 1], ['p', [11, 15, 18, 15], '#FFFFFF'], ['r', 14, 21, 4, 1, '#16141c', 1],
      ['p', [1, 10, 31, 12, 2, 26, 30, 25, 5, 2, 27, 3], '#FFE7A3'],
    ],
  };
  const NEW = {
    railopin:    { name: 'Railopin',    type: 'metal',      hp: 70, atk: 60, def: 78, vit: 32, talent: 'carapace', lore: 'Hérisson des voies de service. Ses piquants sont des bouts de rail qu’il ramasse la nuit, quand les trains dorment.' },
    railopique:  { name: 'Railopique',  type: 'metal',      hp: 100, atk: 85, def: 110, vit: 45, talent: 'intimidation', isEvolution: true, lore: 'Ses rails se sont soudés en carapace. Un feu rouge s’allume sur son dos quand quelqu’un approche trop vite.' },
    catenelle:   { name: 'Caténelle',   type: 'electrique', hp: 55, atk: 68, def: 45, vit: 88, talent: 'foudre', lore: 'Belette qui court sur les caténaires. Sa queue en zigzag recharge sur les lignes à 25 000 volts.' },
    catenaure:   { name: 'Caténaure',   type: 'electrique', hp: 75, atk: 100, def: 60, vit: 115, talent: 'tinte', isEvolution: true, lore: 'Un pantographe a poussé sur sa tête. Elle capte l’énergie de tout ce qui roule à moins de cent mètres.' },
    canardisse:  { name: 'Canardisse',  type: 'eau',        hp: 70, atk: 58, def: 60, vit: 62, talent: 'pluie', lore: 'Canard du canal Saint-Pépin. Il compte les péniches et se vexe quand on lui jette du pain rassis.' },
    canarmiral:  { name: 'Canarmiral',  type: 'eau',        hp: 100, atk: 85, def: 85, vit: 80, talent: 'pression', isEvolution: true, lore: 'Il commande désormais toutes les écluses du canal. Personne ne sait où il a trouvé ce bicorne.' },
    givrapeau:   { name: 'Givrapeau',   type: 'glace',      hp: 68, atk: 62, def: 66, vit: 58, talent: 'frisson', lore: 'Grenouille des bassins gelés. Sa couronne de givre fond l’été, et elle boude jusqu’en novembre.' },
    fougerel:    { name: 'Fougerel',    type: 'plante',     hp: 74, atk: 56, def: 68, vit: 44, talent: 'phototropisme', lore: 'Petit hérisson des serres d’Auteuil. Les fougères de son dos se tournent vers la lumière, même la nuit.' },
    fougeraine:  { name: 'Fougeraine',  type: 'plante',     hp: 105, atk: 80, def: 95, vit: 62, talent: 'regeForce', isEvolution: true, lore: 'Cerf aux bois de fougère. Il marche si doucement que les jardiniers le prennent pour une rumeur.' },
    verrelys:    { name: 'Verrelys',    type: 'lumiere',    hp: 60, atk: 70, def: 55, vit: 72, talent: 'coeurFestif', lore: 'Fleur de verre née sous les verrières. Elle diffuse la lumière qu’elle a gardée toute la journée.' },
    cranelot:    { name: 'Crânelot',    type: 'ombre',      hp: 66, atk: 60, def: 74, vit: 38, talent: 'reflux', lore: 'Escargot des catacombes. Sa coquille ressemble à un crâne, et il en est assez fier.' },
    ossuarion:   { name: 'Ossuarion',   type: 'ombre',      hp: 92, atk: 92, def: 100, vit: 52, talent: 'sangFroid', isEvolution: true, lore: 'Gardien des galeries sous la ville. Il range les os par taille, puis par humeur.' },
    paveon:      { name: 'Pavéon',      type: 'metal',      hp: 88, atk: 66, def: 92, vit: 24, talent: 'mue', lore: 'Golem de pavés. Il s’est levé un matin de grève et n’a jamais voulu se recoucher.' },
    cheminard:   { name: 'Cheminard',   type: 'feu',        hp: 58, atk: 72, def: 48, vit: 78, talent: 'secheresse', lore: 'Renard des toits. Il dort dans les cheminées et sort quand ça sent le croissant.' },
    pigeonaille: { name: 'Pigeonaille', type: 'air',        hp: 62, atk: 60, def: 52, vit: 80, talent: 'vitessePlus', lore: 'Le pigeon des quais. Il connaît les horaires du RER C mieux que la SNCF.' },
    pigeonarque: { name: 'Pigeonarque', type: 'air',        hp: 88, atk: 88, def: 72, vit: 110, talent: 'intimidation', isEvolution: true, lore: 'Roi autoproclamé des quais. Sa cape a été un sac de viennoiseries, autrefois.' },
    neonard:     { name: 'Néonard',     type: 'electrique', hp: 56, atk: 74, def: 50, vit: 84, talent: 'cran', lore: 'Papillon de nuit des enseignes. Il tombe amoureux de chaque néon et ne s’en remet jamais.' },
    brumaille:   { name: 'Brumaille',   type: 'air',        hp: 64, atk: 58, def: 60, vit: 76, talent: 'multiscale', lore: 'Chat de brouillard. Il apparaît sur les quais les matins de grève, et disparaît quand le train arrive.' },
    yuzuvolt:    { name: 'Yuzuvolt',    type: 'electrique', hp: 82, atk: 102, def: 70, vit: 104, talent: 'foudre', legendary: true, lore: 'Agrume légendaire. Il ne sort que la nuit, quand les dépôts du Faubourg s’éteignent.' },
    bergamaris:  { name: 'Bergamaris',  type: 'eau',        hp: 100, atk: 90, def: 92, vit: 80, talent: 'pluie', legendary: true, lore: 'Serpent du canal à tête de bergamote. On ne le voit que le week-end, quand les écluses se reposent.' },
    kumquartz:   { name: 'Kumquartz',   type: 'lumiere',    hp: 90, atk: 95, def: 100, vit: 70, talent: 'toisonMagique', legendary: true, lore: 'Cristal vivant des serres. Il brille entre midi et deux, pendant la pause déjeuner, et seulement là.' },
    pomelor:     { name: 'Pomélor',     type: 'lumiere',    hp: 105, atk: 105, def: 100, vit: 95, talent: 'coeurFestif', legendary: true, mythic: true, lore: 'L’esprit du grand pomelo. On dit qu’il rend leurs couleurs à ceux qui les ont perdues.' },
  };
  Object.entries(NEW).forEach(([id, d]) => {
    PM_DEX[id] = { id, region: 3, ...d };
    if (!PM_DEX_IDS.includes(id)) PM_DEX_IDS.push(id);
    PM_SPRITES[id] = sprite(ART[id]);
  });
  const SECRET_DEX = {
    pepinelle: { name: 'Pépinelle', type: 'plante', region: 1, hp: 78, atk: 70, def: 72, vit: 74, talent: 'phototropisme', lore: 'Une graine qui a choisi de ne jamais pousser. Elle vit cachée dans une clairière que les cartes oublient.' },
    quartzine: { name: 'Quartzine', type: 'glace', region: 2, hp: 80, atk: 78, def: 92, vit: 60, talent: 'frisson', lore: 'Hérisson de cristal. Il pousse un nouveau piquant chaque fois que quelqu’un dit « c’est joli » devant lui.' },
    ticketome: { name: 'Ticketome', type: 'ombre', region: 3, hp: 74, atk: 86, def: 66, vit: 88, talent: 'reflux', lore: 'Le fantôme d’un ticket de métro jamais composté. Il hante le dernier quai où il aurait dû servir.' },
  };
  Object.entries(SECRET_DEX).forEach(([id, d]) => {
    PM_DEX[id] = { id, ...d, secret: true };
    if (!PM_DEX_IDS.includes(id)) PM_DEX_IDS.push(id);
    PM_SPRITES[id] = sprite(ART[id]);
  });
  Object.assign(PM_EVOLUTIONS, { railopin: 'railopique', catenelle: 'catenaure', canardisse: 'canarmiral', fougerel: 'fougeraine', cranelot: 'ossuarion', pigeonaille: 'pigeonarque' });

  /* ── PokePoms de l'Archipel des Agrumes (Région 4, déc. 2026) : 6 lignées + Cédralis, cadeau du chapitre 5 ──
     On ne les croise QUE dans l'Archipel (et chez ses dresseurs). */
  const spikes = (cx, cy, r0, r1, n, a0, a1, col, tip) => Array.from({ length: n }, (_, i) => { const a = a0 + (a1 - a0) * (n === 1 ? 0.5 : i / (n - 1)), x = cx + Math.cos(a) * r1, y = cy + Math.sin(a) * r1; return [['l', cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, x, y, col, 1], ['p', [x, y], tip]]; }).flat();
  const star = (cx, cy, r, w, col, rot = -Math.PI / 2) => Array.from({ length: 5 }, (_, i) => { const a = rot + (i * Math.PI * 2) / 5; return ['t', cx + Math.cos(a) * r, cy + Math.sin(a) * r, cx + Math.cos(a + Math.PI / 2) * w, cy + Math.sin(a + Math.PI / 2) * w, cx - Math.cos(a + Math.PI / 2) * w, cy - Math.sin(a + Math.PI / 2) * w, col]; });
  const ART4 = {
    citronin: [
      ['e', 11, 11, 5, 3.5, '#DFF4FF'], ['e', 20, 10, 5, 3.5, '#EAF8FF'], ['l', 11, 9, 14, 13, '#B8D8E8', 1, 1], ['l', 20, 8, 17, 13, '#B8D8E8', 1, 1],
      ['e', 15, 19, 8, 6.5, '#F5E04A'], ['t', 5, 19, 8, 15, 8, 23, '#F5E04A'], ['t', 26, 19, 22, 15, 22, 23, '#F5E04A'], ['e', 12, 17, 4, 2.5, '#FFF3A0', 1],
      ['l', 13, 13, 10, 6, '#5A5A2A', 1], ['l', 18, 13, 21, 6, '#5A5A2A', 1], ['p', [10, 5, 21, 5], '#FFF6A0'],
      ['eye', 11, 18], ['eye', 17, 18], ['r', 14, 22, 3, 1, '#8A6A1A', 1],
      ['r', 11, 25, 2, 3, '#C9A52A'], ['r', 18, 25, 2, 3, '#C9A52A'], ['p', [3, 9, 28, 8, 4, 27, 28, 26, 26, 3], '#FFF6A0'],
    ],
    citroluxe: [
      ['e', 8, 12, 7.5, 6.5, '#FFF3B0'], ['e', 24, 12, 7.5, 6.5, '#FFF3B0'], ['e', 8, 12, 3.5, 3, '#F5CF4A', 1], ['e', 24, 12, 3.5, 3, '#F5CF4A', 1], ['e', 8, 12, 1.5, 1.5, '#FF7C86', 1], ['e', 24, 12, 1.5, 1.5, '#FF7C86', 1],
      ['e', 9, 22, 5.5, 4.5, '#FFE27A'], ['e', 23, 22, 5.5, 4.5, '#FFE27A'],
      ['e', 16, 18, 4, 9, '#F5D23A'], ['l', 13, 18, 19, 18, '#C9952A', 1, 1], ['l', 13, 21, 19, 21, '#C9952A', 1, 1], ['l', 14, 24, 18, 24, '#C9952A', 1, 1],
      ['e', 16, 8, 4.5, 3.5, '#F5D23A'], ['eye', 13, 7], ['eye', 17, 7], ['p', [15, 10, 16, 10], '#8A6A1A'],
      ['l', 14, 5, 10, 0, '#6A5A2A', 1], ['l', 18, 5, 22, 0, '#6A5A2A', 1], ['p', [10, 0, 22, 0], '#FFF6A0'],
      ['p', [1, 3, 30, 4, 0, 28, 31, 27, 3, 18, 29, 18], '#FFF6A0'],
    ],
    lianou: [
      ['l', 6, 20, 3, 24, '#4E9A3E', 2], ['l', 3, 24, 5, 27, '#4E9A3E', 2], ['e', 7, 27, 2, 1.6, '#4E9A3E'], ['e', 4, 17, 2.5, 1.5, '#A8E47A'],
      ['e', 14, 21, 9, 5.5, '#5FB04E'], ['e', 14, 24, 6, 2, '#A8E47A'], ['p', [10, 18, 13, 17, 16, 18, 19, 17], '#F5E04A'],
      ['e', 23, 17, 5.5, 5, '#6CC05A'], ['t', 19, 13, 22, 8, 25, 13, '#4E9A3E'],
      ['e', 24, 16, 2.6, 2.6, '#9ADF7A'], ['eye', 24, 15], ['r', 25, 20, 4, 1, '#2E5A2A', 1],
      ['r', 9, 25, 2, 4, '#3E8A2E'], ['r', 18, 25, 2, 4, '#3E8A2E'],
    ],
    lianodor: [
      ['l', 4, 19, 2, 24, '#3E8A2E', 2], ['l', 2, 24, 4, 28, '#3E8A2E', 2], ['l', 4, 28, 7, 26, '#3E8A2E', 2], ['e', 3, 16, 2.2, 2.2, '#FF9BB0'], ['p', [3, 16], '#F5CF4A'],
      ['t', 6, 15, 9, 7, 12, 15, '#86D19A'], ['t', 11, 14, 14, 5, 17, 14, '#86D19A'], ['t', 16, 14, 19, 7, 21, 15, '#86D19A'], ['l', 9, 9, 9, 14, '#4E9A3E', 1, 1], ['l', 14, 7, 14, 13, '#4E9A3E', 1, 1],
      ['e', 14, 20, 11, 7, '#4E9A3E'], ['e', 14, 24, 7, 2.5, '#A8E47A'], ['p', [8, 18, 11, 17, 14, 18, 17, 17, 20, 18], '#F5E04A'],
      ['e', 25, 15, 6, 5.5, '#5FB04E'], ['t', 25, 10, 30, 5, 29, 11, '#F5E04A'],
      ['e', 25, 14, 3, 3, '#9ADF7A'], ['eye', 25, 13], ['r', 27, 19, 4, 1, '#2E5A2A', 1],
      ['r', 7, 25, 3, 5, '#2E6A2E'], ['r', 19, 25, 3, 5, '#2E6A2E'],
    ],
    bergamouk: [
      ['e', 26, 24, 4, 3, '#E0A86A'], ['e', 28, 21, 2.5, 2.5, '#E0A86A'],
      ['t', 3, 15, 10, 15, 8, 25, '#E0A86A'], ['t', 28, 15, 21, 15, 23, 25, '#E0A86A'],
      ['e', 15, 20, 7, 6, '#C98A4A'], ['e', 15, 22, 4, 3, '#F6EBD3'],
      ['t', 9, 11, 9, 5, 13, 8, '#C98A4A'], ['t', 22, 11, 22, 5, 18, 8, '#C98A4A'],
      ['e', 15.5, 12, 6, 5, '#C98A4A'], ['e', 15.5, 14, 3.5, 2.2, '#F6EBD3'],
      ['e', 15.5, 7, 5, 2.5, '#B8D84A'], ['l', 16, 3, 16, 5, '#3E7A4A', 1], ['e', 18, 3.5, 2, 1, '#5FA86A'],
      ['eye', 12, 11, true], ['eye', 17, 11, true], ['p', [15, 14, 16, 14], '#5A3A2A'],
      ['r', 11, 26, 2, 2, '#8A5A2A'], ['r', 18, 26, 2, 2, '#8A5A2A'],
    ],
    bergamandrill: [
      ['t', 1, 9, 10, 13, 8, 26, '#86C84A'], ['t', 31, 9, 22, 13, 24, 26, '#86C84A'], ['l', 3, 11, 8, 22, '#4E8A2E', 1, 1], ['l', 29, 11, 24, 22, '#4E8A2E', 1, 1],
      ['l', 9, 18, 5, 25, '#8A5030', 2], ['l', 23, 18, 27, 25, '#8A5030', 2],
      ['e', 16, 20, 8, 8, '#A8683A'], ['e', 16, 22, 5, 5, '#F6EBD3'],
      ['e', 16, 10, 6.5, 5.5, '#A8683A'], ['e', 16, 11.5, 4, 3.8, '#FF7C86'], ['l', 16, 9, 16, 13, '#5AA8E8', 1, 1],
      ['eye', 12, 9], ['eye', 18, 9], ['p', [15, 14, 17, 14], '#5A2A2A'],
      ['e', 16, 4.5, 5.5, 2.2, '#B8D84A'], ['p', [16, 2, 17, 2], '#3E7A4A'],
      ['r', 11, 27, 3, 4, '#8A5030'], ['r', 18, 27, 3, 4, '#8A5030'],
    ],
    oursinelle: [
      ...spikes(16, 21, 6, 12, 9, Math.PI * 1.02, Math.PI * 1.98, '#1E4A88', '#F5A03A'),
      ['e', 16, 21, 8.5, 6.5, '#3A7EC8'], ['e', 16, 24, 5.5, 2.2, '#9AD4F0'],
      ['e', 16, 13.5, 4.5, 2.5, '#F5A03A'], ['e', 16, 13.5, 3.2, 1.6, '#FFD08A', 1], ['p', [14, 13, 16, 13, 18, 13], '#FF9A3A'],
      ['eye', 12, 19], ['eye', 18, 19], ['r', 15, 23, 3, 1, '#1A3A6A', 1],
      ['r', 9, 27, 2, 2, '#2E5FA0'], ['r', 14, 28, 2, 2, '#2E5FA0'], ['r', 20, 27, 2, 2, '#2E5FA0'],
    ],
    oursiroi: [
      ...spikes(16, 20, 7, 15, 11, Math.PI * 1.0, Math.PI * 2.0, '#163A70', '#F5A03A'),
      ['e', 16, 20, 11, 8, '#2E6AB8'], ['e', 16, 24, 7, 3, '#9AD4F0'],
      ['e', 16, 10, 6, 3.6, '#F5A03A'], ['e', 16, 10, 4.8, 2.6, '#FFE0A8', 1], ...slicePetals(16, 10, 4, 7, '#FF9A3A'), ['p', [16, 10], '#FFE0A8'],
      ['t', 11, 8, 12, 3, 14, 7, '#F5CF4A'], ['t', 15, 7, 16, 2, 17, 7, '#F5CF4A'], ['t', 18, 7, 20, 3, 21, 8, '#F5CF4A'],
      ['eye', 11, 18], ['eye', 19, 18], ['r', 13, 22, 6, 1, '#102A5A', 1],
      ['r', 7, 27, 3, 3, '#1E4A88'], ['r', 14, 28, 4, 2, '#1E4A88'], ['r', 22, 27, 3, 3, '#1E4A88'],
    ],
    sorbetoile: [
      ...star(16, 20, 12, 4.2, '#9FD6F0'), ['e', 16, 20, 5.5, 5.5, '#9FD6F0'], ...star(16, 20, 7, 2, '#C8ECFA'),
      ['e', 16, 15, 4.5, 3.6, '#FFB7C8'], ['e', 15, 14, 2, 1.2, '#FFD8E2', 1], ['p', [14, 14, 17, 13, 18, 16], '#F5CF4A'],
      ['eye', 12, 20], ['eye', 18, 20], ['r', 15, 23, 3, 1, '#3A6A8A', 1],
      ['p', [3, 6, 28, 5, 5, 29, 28, 29], '#FFFFFF'],
    ],
    sorbestral: [
      ...star(16, 20, 15, 5.2, '#7FC8EE'), ['e', 16, 20, 7, 7, '#7FC8EE'], ...star(16, 20, 9, 2.6, '#BFE8FF'),
      ['t', 13, 14, 19, 14, 16, 19, '#E0B070'], ['l', 14, 15, 17, 17, '#B88A4A', 1, 1],
      ['e', 16, 12, 5, 3.6, '#FFB7C8'], ['e', 16, 8.5, 4, 3, '#FFE7A3'], ['e', 16, 5, 1.7, 1.7, '#FF5A6A'], ['p', [15, 11, 18, 12, 14, 8, 17, 9], '#FFFFFF'],
      ['eye', 11, 20], ['eye', 19, 20], ['r', 14, 24, 4, 1, '#2E5A7A', 1],
      ['p', [2, 4, 29, 3, 1, 25, 30, 26, 6, 1], '#FFFFFF'],
    ],
    cedraton: [
      ['t', 0, 18, 7, 20, 6, 24, '#E8702A'], ['t', 0, 13, 3, 19, 1, 20, '#F5CF4A'],
      ['e', 14, 22, 9, 5, '#E8702A'], ['e', 14, 24.5, 6, 1.8, '#FFD3A8'], ['e', 10, 19, 2, 1.4, '#F5CF4A', 1], ['e', 15, 18.5, 2, 1.4, '#F5CF4A', 1],
      ['e', 23, 19, 5, 4.5, '#F08A3A'], ['eye', 24, 17], ['r', 26, 21, 3, 1, '#6A2A1A', 1],
      ['e', 22, 13.5, 3.6, 2.6, '#E8E04A'], ['p', [20, 13, 22, 12, 24, 13], '#C9C02A'], ['p', [22, 10], '#5FA86A'],
      ['r', 8, 26, 2, 3, '#B8521A'], ['r', 13, 26, 2, 3, '#B8521A'], ['r', 19, 25, 2, 4, '#B8521A'],
    ],
    cedragon: [
      ['t', 0, 23, 6, 19, 6, 25, '#D85A1A'], ['t', 0, 17, 3, 22, 1, 24, '#F5CF4A'],
      ['t', 8, 16, 3, 3, 14, 13, '#F5A03A'], ['t', 13, 14, 14, 2, 20, 13, '#F5A03A'], ['l', 5, 6, 10, 14, '#C9752A', 1, 1],
      ['e', 14, 21, 10, 6.5, '#D85A1A'], ['e', 14, 24.5, 7, 2.2, '#FFD3A8'], ['p', [8, 18, 11, 17, 14, 18, 17, 17], '#F5CF4A'],
      ['e', 25, 14, 5.5, 5, '#E8702A'], ['t', 22, 10, 21, 4, 25, 9, '#E8E04A'], ['t', 27, 9, 29, 3, 30, 10, '#E8E04A'],
      ['eye', 26, 12], ['r', 27, 17, 4, 1, '#5A1A0A', 1], ['p', [31, 15, 31, 17], '#F5CF4A'],
      ['r', 7, 25, 3, 5, '#9A3A10'], ['r', 18, 25, 3, 5, '#9A3A10'],
    ],
    cedralis: [
      ['t', 7, 14, 0, 6, 3, 23, '#FF7C40'], ['t', 25, 14, 32, 6, 29, 23, '#FF7C40'], ['t', 7, 16, 2, 10, 4, 20, '#F5CF4A'], ['t', 25, 16, 30, 10, 28, 20, '#F5CF4A'],
      ['t', 10, 11, 12, 1, 16, 9, '#FF5A2A'], ['t', 13, 9, 16, 0, 19, 9, '#F5CF4A'], ['t', 16, 9, 20, 1, 22, 11, '#FF5A2A'],
      ['e', 16, 19, 9.5, 9.5, '#E8801A'], ['e', 16, 19, 8, 8, '#FFF0C8'], ...slicePetals(16, 19, 7, 8, '#FF5A1E'), ['e', 16, 19, 1.6, 1.6, '#FFE0A8', 1],
      ['r', 11, 15, 3, 3, '#16141c', 1], ['r', 18, 15, 3, 3, '#16141c', 1], ['p', [11, 15, 18, 15], '#FFFFFF'],
      ['e', 16, 30, 7, 1.4, '#7A2A10', 1], ['p', [2, 28, 29, 29, 5, 3, 27, 2, 31, 16], '#F5CF4A'],
    ],
  };
  const NEW4 = {
    citronin:      { name: 'Citronin',      type: 'lumiere', hp: 60, atk: 72, def: 55, vit: 82, talent: 'coeurFestif', lore: 'Luciole-citron de l’Île Citron. Elle s’allume quand quelqu’un épluche un agrume, même à l’autre bout de l’île.' },
    citroluxe:     { name: 'Citroluxe',     type: 'lumiere', hp: 88, atk: 100, def: 78, vit: 110, talent: 'tinte', isEvolution: true, lore: 'Ses ailes gardent le soleil de midi. Les pêcheurs s’en servent de phare quand la brume tombe.' },
    lianou:        { name: 'Lianou',        type: 'plante',  hp: 74, atk: 64, def: 72, vit: 56, talent: 'phototropisme', lore: 'Caméléon de la Jungle Bergamote. Il prend la couleur de ce qu’il mange : surtout jaune citron, donc.' },
    lianodor:      { name: 'Lianodor',      type: 'plante',  hp: 104, atk: 92, def: 100, vit: 76, talent: 'regeForce', isEvolution: true, lore: 'Une fleur pousse au bout de sa queue chaque printemps. Il la garde pour la personne qui le battra.' },
    bergamouk:     { name: 'Bergamouk',     type: 'air',     hp: 64, atk: 66, def: 54, vit: 88, talent: 'vitessePlus', lore: 'Écureuil volant coiffé d’une bergamote. Il plane d’arbre en arbre et ne paie jamais le ferry.' },
    bergamandrill: { name: 'Bergamandrill', type: 'air',     hp: 92, atk: 100, def: 74, vit: 112, talent: 'intimidation', isEvolution: true, lore: 'Chef de bande de la jungle. Ses ailes-feuilles font un bruit d’averse quand il atterrit.' },
    oursinelle:    { name: 'Oursinelle',    type: 'eau',     hp: 70, atk: 58, def: 84, vit: 44, talent: 'carapace', lore: 'Oursin du Récif qui porte une tranche d’orange comme un chapeau. Il ne pique que les gens pressés.' },
    oursiroi:      { name: 'Oursiroi',      type: 'eau',     hp: 106, atk: 84, def: 114, vit: 56, talent: 'pression', isEvolution: true, lore: 'Roi du Récif des Agrumes. Sa couronne est une orange entière, qu’il refuse de partager.' },
    sorbetoile:    { name: 'Sorbétoile',    type: 'glace',   hp: 62, atk: 70, def: 64, vit: 72, talent: 'frisson', lore: 'Étoile de mer glacée qui vit dans les trous d’eau froide du Récif. Elle sent la framboise.' },
    sorbestral:    { name: 'Sorbestral',    type: 'glace',   hp: 90, atk: 98, def: 88, vit: 94, talent: 'multiscale', isEvolution: true, lore: 'Trois boules, une cerise, aucune pitié. Elle ne fond jamais, même au pied du volcan.' },
    cedraton:      { name: 'Cédraton',      type: 'feu',     hp: 64, atk: 80, def: 56, vit: 74, talent: 'secheresse', lore: 'Salamandre du Volcan du Cédrat. Elle fait mûrir un cédrat sur sa tête, au chaud, pendant des mois.' },
    cedragon:      { name: 'Cédragon',      type: 'feu',     hp: 94, atk: 112, def: 80, vit: 98, talent: 'brulure', isEvolution: true, lore: 'Ses cornes sont des zestes durcis par la lave. Quand il rugit, toute l’île sent le citron grillé.' },
    cedralis:      { name: 'Cédralis',      type: 'feu',     hp: 108, atk: 110, def: 96, vit: 100, talent: 'sangFroid', legendary: true, storyGift: true, lore: 'L’esprit du Volcan du Cédrat. Il dort sous la lave et ne se réveille que pour protéger les couleurs de l’Archipel.' },
  };
  Object.entries(NEW4).forEach(([id, d]) => {
    PM_DEX[id] = { id, region: 4, ...d };
    if (!PM_DEX_IDS.includes(id)) PM_DEX_IDS.push(id);
    PM_SPRITES[id] = sprite(ART4[id]);
  });
  Object.assign(PM_EVOLUTIONS, { citronin: 'citroluxe', lianou: 'lianodor', bergamouk: 'bergamandrill', oursinelle: 'oursiroi', sorbetoile: 'sorbestral', cedraton: 'cedragon' });

  /* ─────────────────────────────────────────────────────────────────────────
     3. RÉGION 3 — LA GRANDE CEINTURE
     Tuiles ajoutées : 16 = passage R2 → R3, 17 = retour R3 → R2,
     18 = porte de la Tour Grisaille, 20 = personnage de l'histoire
     ───────────────────────────────────────────────────────────────────────── */
  const R3_W = 84, R3_H = 58; // cartes agrandies (déc. 2026)
  const R3_ZONES = {
    faubourg:   { label: 'Faubourg des Rails',        grass1: '#5B5852', grass2: '#66625B', ground: '#4F4C47', types: ['metal', 'electrique'], water: 0.02 },
    serres:     { label: 'Serres d’Auteuil',          grass1: '#4C7B52', grass2: '#5A8A5E', ground: '#3F6B45', types: ['plante', 'lumiere'], water: 0 },
    toits:      { label: 'Toits de Pomelopolis',       grass1: '#6F7E8C', grass2: '#7D8C99', ground: '#6F7E8C', types: ['air', 'feu'], water: 0 },
    canal:      { label: 'Canal Saint-Pépin',          grass1: '#557A4A', grass2: '#62884F', ground: '#8C8273', types: ['eau', 'glace'], water: 0 },
    catacombes: { label: 'Catacombes de Pomelopolis',  grass1: '#3B3631', grass2: '#46403A', ground: '#3B3631', types: ['ombre', 'metal'], water: 0.02 },
  };
  // Légendaires : où et quand ils sortent (heure locale du joueur)
  const LEGENDS = [
    { id: 'yuzuvolt', zone: 'faubourg', when: (d) => d.getHours() >= 19 || d.getHours() < 7, label: 'de 19 h à 7 h', hint: 'Cette nuit, Yuzuvolt rôde dans le Faubourg des Rails.' },
    { id: 'bergamaris', zone: 'canal', when: (d) => d.getDay() === 0 || d.getDay() === 6, label: 'le week-end', hint: 'Ce week-end, Bergamaris remonte le Canal Saint-Pépin.' },
    { id: 'kumquartz', zone: 'serres', when: (d) => d.getHours() >= 12 && d.getHours() < 14, label: 'de 12 h à 14 h', hint: 'C’est la pause déjeuner : Kumquartz brille dans les Serres d’Auteuil.' },
  ];
  const LEGEND_RATE = 0.06;
  const PM_LORE_R3 = [
    { kind: 'sign', zone: 'faubourg', text: 'Faubourg des Rails. Ici dorment les trains de la nuit. Ne réveillez pas les Railopins, ils mordent les semelles.' },
    { kind: 'pnj', zone: 'faubourg', pnjLabel: 'Aiguilleur à la retraite', pages: ['Quarante ans à aiguiller le RER C. Je pourrais le faire les yeux fermés.', 'D’ailleurs je le faisais souvent les yeux fermés. Ça explique certains retards.'] },
    { kind: 'sign', zone: 'serres', text: 'Serres d’Auteuil. Merci de ne pas arroser les Fougerels sans leur demander.' },
    { kind: 'sign', zone: 'toits', text: 'Toits de Pomelopolis. Vue imprenable, cheminées occupées. Les Cheminards ne paient pas de loyer.' },
    { kind: 'pnj', zone: 'toits', pnjLabel: 'Couvreuse', pages: ['Tu montes sur les toits sans harnais ? Courageux.', 'Si tu vois un pigeon avec une couronne, salue-le. Il est susceptible.'] },
    { kind: 'sign', zone: 'canal', text: 'Canal Saint-Pépin. Baignade interdite. Les Canardisses ont porté plainte.' },
    { kind: 'sign', zone: 'catacombes', text: 'Catacombes. Six millions de pavés, deux millions de Crânelots, une seule sortie. Bonne chance.' },
    { kind: 'pnj', zone: 'catacombes', pnjLabel: 'Cataphile', pages: ['Chut. On entend les trains passer au-dessus.', 'Le Cabinet Grisaille a fait venir des camions la nuit. Ils ont muré trois galeries. Pourquoi faire ?'] },
  ];

  let R3 = null; // { grid, zones, lore, story, tower }

  function buildR3() {
    const W = R3_W, H = R3_H, grid = [], zones = [];
    for (let r = 0; r < H; r++) { grid[r] = []; zones[r] = []; for (let c = 0; c < W; c++) { grid[r][c] = 0; zones[r][c] = null; } }
    for (let c = 0; c < W; c++) { grid[0][c] = 8; grid[H - 1][c] = 8; }
    for (let r = 0; r < H; r++) { grid[r][0] = 8; grid[r][W - 1] = 8; }
    const cy = Math.floor(H / 2), c1 = Math.floor(W / 3), c2 = Math.floor((2 * W) / 3);
    for (let c = 2; c < W - 2; c++) { grid[cy][c] = 7; grid[cy + 1][c] = 7; }
    for (let r = 2; r < H - 2; r++) { grid[r][c1] = 7; grid[r][c1 + 1] = 7; grid[r][c2] = 7; grid[r][c2 + 1] = 7; }
    // Centre PokePom (3×3) au nord de la route centrale, entre les deux axes
    const ccx = Math.floor((c1 + c2) / 2) - 4;
    for (let dr = 0; dr <= 2; dr++) for (let dc = 0; dc <= 2; dc++) grid[cy - 4 + dr][ccx - 1 + dc] = 2;
    grid[cy - 2][ccx] = 5;
    for (let dc = -2; dc <= 2; dc++) if (grid[cy - 1][ccx + dc] === 0) grid[cy - 1][ccx + dc] = 7;
    // Tour Grisaille (3×5) au sud, porte en bas
    const tx = Math.floor((c1 + c2) / 2) + 4, ty = cy + 3;
    for (let dr = 0; dr <= 4; dr++) for (let dc = -1; dc <= 1; dc++) grid[ty + dr][tx + dc] = 2;
    grid[ty + 4][tx] = 18;
    for (let r = ty + 5; r < H - 2; r++) if (grid[r][tx] === 0) grid[r][tx] = 7;
    for (let c = c1 + 2; c < c2; c++) if (grid[H - 4][c] === 0) grid[H - 4][c] = 7;
    // Passage retour R2 (ouest)
    grid[cy][1] = 17; grid[cy + 1][1] = 17;
    const defs = [
      { id: 'faubourg', r: 2, c: 2, rows: cy - 3, cols: c1 - 3 },
      { id: 'serres', r: 2, c: c1 + 3, rows: cy - 7, cols: c2 - c1 - 4 },
      { id: 'toits', r: 2, c: c2 + 3, rows: cy - 3, cols: W - c2 - 5 },
      { id: 'canal', r: cy + 3, c: 2, rows: H - cy - 5, cols: c1 - 3 },
      { id: 'catacombes', r: cy + 3, c: c2 + 3, rows: H - cy - 5, cols: W - c2 - 5 },
    ];
    for (const z of defs) {
      const Z = R3_ZONES[z.id];
      for (let r = z.r; r < z.r + z.rows && r < H - 1; r++) for (let c = z.c; c < z.c + z.cols && c < W - 1; c++) {
        if (grid[r][c] !== 0) continue;
        const x = Math.random();
        // Le canal : une vraie bande d'eau au milieu de la zone
        if (z.id === 'canal' && Math.abs(r - (z.r + z.rows / 2)) < 1.5 && c % 9 !== 4) grid[r][c] = 6;
        else if (x < 0.55) grid[r][c] = 1; else if (x < 0.8 - Z.water) grid[r][c] = 0; else if (x < 0.8) grid[r][c] = 6; else if (x < 0.88) grid[r][c] = 9; else grid[r][c] = 8;
        zones[r][c] = z.id;
      }
    }
    organicZones(grid, zones, W, H, 33);
    for (let r = 1; r < H - 1; r++) for (let c = 1; c < W - 1; c++) if (grid[r][c] === 0 && !zones[r][c] && Math.random() < 0.05) grid[r][c] = Math.random() < 0.6 ? 8 : 9;
    const { deco, tracks } = decorateR3(grid, zones, defs);
    const lore = {};
    pmPlaceLore(grid, zones, W, H, PM_LORE_R3, lore);
    R3 = { grid, zones, lore, story: {}, tower: { x: tx, y: ty }, deco, tracks };
    placeStory('r3', grid, zones, W, H, R3.story);
  }

  /* Décor de la Région 3 : chaque quartier a ses objets à lui, qu'on ne croise nulle part ailleurs.
     La grille garde ses codes (0 sol, 1 hautes herbes, 6 eau, 8 obstacle, 9 fleur) pour la logique :
     `deco` ne change que le dessin. */
  function decorateR3(grid, zones, defs) {
    const W = R3_W, H = R3_H;
    const deco = grid.map((row) => row.map(() => null));
    const tracks = [];
    const rnd = Math.random;
    for (const z of defs) {
      const r0 = z.r, c0 = z.c, r1 = Math.min(z.r + z.rows, H - 1), c1 = Math.min(z.c + z.cols, W - 1);
      const inZ = (r, c) => r >= r0 && r < r1 && c >= c0 && c < c1 && zones[r][c] === z.id;
      const free = (r, c) => inZ(r, c) && [0, 1, 8, 9].includes(grid[r][c]);
      const set = (r, c, g, d) => { if (free(r, c)) { grid[r][c] = g; deco[r][c] = d; return true; } return false; };
      if (z.id === 'faubourg') {
        // Deux voies ferrées qui traversent le quartier, un faisceau de wagons garés, des signaux
        const rows = [r0 + 2, r1 - 3];
        for (const tr of rows) {
          let a = null, b = null;
          for (let c = c0; c < c1; c++) if (set(tr, c, 0, 'rail')) { if (a === null) a = c; b = c; }
          if (a !== null) tracks.push({ r: tr, c0: a, c1: b + 1, dir: tracks.length % 2 ? -1 : 1 });
          for (let k = 0; k < 2; k++) { const c = c0 + 2 + Math.floor(rnd() * (c1 - c0 - 4)); if (deco[tr - 1] && !deco[tr - 1][c]) set(tr - 1, c, 8, 'signal'); }
        }
        const sid = Math.floor((r0 + r1) / 2);
        for (let c = c0; c < c1; c++) set(sid, c, 0, 'rail');
        for (let c = c0 + 1; c + 2 < c1; c += 6) {
          if ([0, 1, 2].every((k) => inZ(sid, c + k) && deco[sid][c + k] === 'rail')) ['wagonL', 'wagonM', 'wagonR'].forEach((d, k) => { grid[sid][c + k] = 8; deco[sid][c + k] = d; });
        }
        for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) if (!deco[r][c] && inZ(r, c)) {
          if (grid[r][c] === 8 && rnd() < 0.6) { grid[r][c] = 1; deco[r][c] = 'weeds'; }
          else if (grid[r][c] === 8) deco[r][c] = 'crate';
          else if (grid[r][c] === 1) deco[r][c] = 'weeds';
          else if (grid[r][c] === 6) deco[r][c] = 'puddle';
        }
      } else if (z.id === 'serres') {
        // Deux grandes serres de verre, des rangs de fougères alignés, des palmiers en pot
        const ok = (r, c) => inZ(r, c) && !deco[r][c] && [0, 1, 6, 8, 9].includes(grid[r][c]);
        const house = (rr, cc, w, h) => { for (let dr = 0; dr < h; dr++) for (let dc = 0; dc < w; dc++) if (!ok(rr + dr, cc + dc)) return; for (let dr = 0; dr < h; dr++) for (let dc = 0; dc < w; dc++) { grid[rr + dr][cc + dc] = 8; deco[rr + dr][cc + dc] = dr === 0 ? 'glassT' : 'glass'; } };
        house(r0 + 1, c0 + 1, 6, 3); house(r1 - 4, c1 - 7, 6, 3);
        const fr = Math.floor((r0 + r1) / 2) - 1, fc = Math.floor((c0 + c1) / 2) - 1;
        if ([0, 1].every((dr) => [0, 1].every((dc) => ok(fr + dr, fc + dc)))) for (const dr of [0, 1]) for (const dc of [0, 1]) { grid[fr + dr][fc + dc] = 6; deco[fr + dr][fc + dc] = 'fountain' + dr + dc; }
        for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) if (!deco[r][c] && inZ(r, c)) {
          const g = grid[r][c];
          if ((r - r0) % 3 === 2 && (g === 0 || g === 1 || g === 9)) { grid[r][c] = 1; deco[r][c] = 'fern'; }
          else if (g === 1) { grid[r][c] = rnd() < 0.5 ? 0 : 9; deco[r][c] = grid[r][c] === 9 ? 'bloom' : null; }
          else if (g === 8) deco[r][c] = 'pot';
          else if (g === 9) deco[r][c] = 'bloom';
          else if (g === 6) deco[r][c] = 'basin';
        }
      } else if (z.id === 'toits') {
        // Zinc parisien, faîtages, cheminées qui fument, antennes, vasistas
        for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) if (!deco[r][c] && inZ(r, c)) {
          const g = grid[r][c];
          if (g === 8 && rnd() < 0.4) { grid[r][c] = 0; }
          else if (g === 8) deco[r][c] = rnd() < 0.75 ? 'chimney' : 'antenna';
          else if (g === 1) deco[r][c] = 'moss';
          else if (g === 9) deco[r][c] = 'velux';
          else if (g === 0 && (r - r0) % 5 === 0) deco[r][c] = 'ridge';
        }
      } else if (z.id === 'canal') {
        // Le canal : quais de pierre, passerelles de fer vert, une péniche amarrée, platanes et réverbères
        const band = [];
        for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) if (inZ(r, c) && grid[r][c] === 6 && Math.abs(r - (z.r + z.rows / 2)) < 1.5) band.push([r, c]);
        const bandRows = [...new Set(band.map(([r]) => r))];
        for (const r of bandRows) for (let c = c0; c < c1; c++) if (inZ(r, c) && grid[r][c] !== 6 && c % 9 === 4) { grid[r][c] = 0; deco[r][c] = 'bridge'; }
        const br = bandRows[0];
        if (br != null) {
          const seq = ['boatL', 'boatM', 'boatM', 'boatR'];
          for (let start = c0 + 5; start + 4 <= c1; start++) if (seq.every((_, k) => grid[br][start + k] === 6 && inZ(br, start + k))) { seq.forEach((d, k) => { deco[br][start + k] = d; }); break; }
        }
        const top = Math.min(...bandRows), bot = Math.max(...bandRows);
        for (let c = c0; c < c1; c++) {
          for (const [r, side] of [[top - 1, 'S'], [bot + 1, 'N']]) {
            if (!inZ(r, c) || deco[r][c]) continue;
            if (grid[r][c] === 8 || grid[r][c] === 1 || grid[r][c] === 9) grid[r][c] = 0;
            deco[r][c] = (c - c0) % 6 === 3 ? 'lamp' + side : 'quai' + side;
            if (deco[r][c].startsWith('lamp')) grid[r][c] = 8;
          }
        }
        for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) if (!deco[r][c] && inZ(r, c)) {
          const g = grid[r][c];
          if (g === 8) deco[r][c] = 'platane';
          else if (g === 1) deco[r][c] = 'reeds';
          else if (g === 6) deco[r][c] = 'pond';
        }
      } else if (z.id === 'catacombes') {
        // Galeries murées de crânes, ossements au sol, bougies : il fait noir, seule ta lampe éclaire
        for (const rr of [r0 + 3, r0 + 7, r0 + 11]) if (rr < r1 - 1) for (let c = c0; c < c1; c++) if ((c - c0) % 7 !== 3 && (c - c0) % 7 !== 4) set(rr, c, 8, 'skulls');
        for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) if (!deco[r][c] && inZ(r, c)) {
          const g = grid[r][c];
          if (g === 8) deco[r][c] = 'skulls';
          else if (g === 1) deco[r][c] = 'bones';
          else if (g === 9) deco[r][c] = 'candle';
          else if (g === 6) deco[r][c] = 'darkwater';
          else if (g === 0 && rnd() < 0.04) { grid[r][c] = 9; deco[r][c] = 'candle'; }
        }
      }
    }
    return { deco, tracks };
  }
  function r3Data() {
    if (!R3 && frozen('r3')) { const F = frozen('r3'), U = unpack(F); R3 = { grid: U.grid, zones: U.zones, deco: U.deco, lore: clone(F.lore), story: clone(F.story), tower: clone(F.tower), tracks: clone(F.tracks) }; MAPX.r3 = mapxFrom(F, U.deco); openFronts(R3.grid, R3.zones, U.deco, MAPX.r3, R3.lore, R3.story); lateStory('r3', U.grid, U.zones, R3.story, U.deco); }
    if (!R3) seeded(3303, () => {
      buildR3();
      carvePocket(R3.grid, R3.zones, R3.deco, R3_W, R3_H, 'canal', 'quai_fantome', 24, 'fence', 'ghostgrass');
      addWheel(R3.grid, R3.zones, R3.deco, R3.lore, R3_W, R3_H);
      addHiddenGlade(R3.grid, R3.zones, R3.deco, R3_W, R3_H, 'toit_secret', 'platane');
      const houses = decorateCountryside('r3', R3.grid, R3.zones, R3_W, R3_H, R3.deco);
      clearDoors(R3.grid, R3.deco, R3_W, R3_H);
      MAPX.r3 = { deco: R3.deco, houses, buildings: findBuildings(R3.grid, R3_W, R3_H), life: placeLife('r3', R3.grid, R3.zones, R3.deco, R3_W, R3_H) };
    });
    return { grid: R3.grid, zones: R3.zones, W: R3_W, H: R3_H, mapId: 'r3', zoneDefs: R3_ZONES, encounter: r3Encounter };
  }

  // Rencontres R3 : natifs R3 (hors évolutions, légendaires et mythique)
  function r3Encounter(zoneId) {
    const zone = R3_ZONES[zoneId];
    const player = pmGetPlayer();
    const now = new Date();
    if (FEAT().legendaires) {
      const lg = LEGENDS.find((l) => l.zone === zoneId && l.when(now) && !player.collection.some((i) => i.pokepomId === l.id));
      if (lg && Math.random() < LEGEND_RATE) return pmCreatePokePomInstance(lg.id, 28);
    }
    const pool = PM_DEX_IDS.filter((id) => { const p = PM_DEX[id]; return p.region === 3 && !p.isEvolution && !p.legendary && !p.secret && zone.types.includes(p.type); });
    const pick = pool[Math.floor(Math.random() * pool.length)] || 'pigeonaille';
    const team = pmGetTeam(player);
    const avg = team.length ? Math.floor(team.reduce((s, p) => s + p.level, 0) / team.length) : 18;
    const lvl = Math.max(18, Math.min(PM_LEVEL_MAX, avg + Math.floor(Math.random() * 5) - 2));
    return pmCreatePokePomInstance(pick, lvl);
  }

  /* ─────────────────────────────────────────────────────────────────────────
     4. MODE HISTOIRE — « L'affaire Grisaille »
     ───────────────────────────────────────────────────────────────────────── */
  const LOOKS = {
    prof: { body: '#F4F1EA', hair: '#B8B8C0', accent: '#86D19A' },
    rival: { body: '#5FA86A', hair: '#2E4A2A', accent: '#F5CF4A' },
    grunt: { body: '#6B6E76', hair: '#2A2C30', accent: '#B8BCC4' },
    admin: { body: '#3E4048', hair: '#16171B', accent: '#9AA0AC' },
    ranger: { body: '#5A7A3A', hair: '#6A4A2A', accent: '#C9A57A' },
    rail: { body: '#1F3F8F', hair: '#3A2A1A', accent: '#F5CF4A' },
    sailor: { body: '#2E6FA0', hair: '#8A5A2A', accent: '#F6EBD3' },
    boss: { body: '#24262E', hair: '#D8DCE1', accent: '#F5CF4A' },
  };
  const NPCS = {
    prof_r1: { map: 'r1', at: 'hub', name: 'Professeure Pamplemousse', look: 'prof' },
    grunt_r1a: { map: 'r1', zone: 'elementaire', name: 'Consultant Grisaille', look: 'grunt' },
    grunt_r1b: { map: 'r1', zone: 'grotte', name: 'Consultante Grisaille', look: 'grunt' },
    kiwi_r1: { map: 'r1', zone: 'lumiere', name: 'Kiwi, ton rival', look: 'rival' },
    garde_r2: { map: 'r2', zone: 'bois_aelmoria', name: 'Garde-forestière Ilse', look: 'ranger' },
    taupe_r2: { map: 'r2', zone: 'mines_orichal', name: 'Associée Taupe', look: 'admin' },
    kiwi_r2: { map: 'r2', zone: 'glaciers_vorh', name: 'Kiwi, ton rival', look: 'rival' },
    anthracite_r2: { map: 'r2', zone: 'marais_oblivion', name: 'Associé Anthracite', look: 'admin' },
    prof_r2: { map: 'r2', at: 'hub', name: 'Professeure Pamplemousse', look: 'prof' },
    mireille_r3: { map: 'r3', zone: 'faubourg', name: 'Mireille, cheffe de gare', look: 'rail' },
    duo_r3: { map: 'r3', zone: 'toits', name: 'Duo de consultants', look: 'grunt' },
    kiwi_r3: { map: 'r3', zone: 'canal', name: 'Kiwi, ton rival', look: 'rival' },
    capitaine_r2: { map: 'r2', zone: 'ile_phare', name: 'Capitaine Clémentine', look: 'prof' },
    pirate_r4: { map: 'r4', zone: 'recif', name: 'Pirate Satsuma', look: 'admin' },
    heritiere_r4: { map: 'r4', zone: 'volcan', name: 'Héritière Grisaille', look: 'grunt' },
    prof_r4: { map: 'r4', at: 'hub', name: 'Professeure Pamplemousse', look: 'prof' },
    // Histoire étoffée (déc. 2026) : posés « tard » sur les cartes figées, voir lateStory
    stagiaire_r1: { map: 'r1', zone: 'montagne', name: 'Stagiaire Grisaille', look: 'grunt' },
    astronome_r2: { map: 'r2', zone: 'hauteurs_solenne', name: 'Astronome Véga', look: 'prof' },
    contremaitresse_r2: { map: 'r2', zone: 'cendrelande', name: 'Contremaîtresse Grisaille', look: 'grunt' },
    cataphile_r3: { map: 'r3', zone: 'catacombes', name: 'Lou, cataphile', look: 'ranger' },
    pecheuse_r4: { map: 'r4', zone: 'ile_citron', name: 'Pêcheuse Mandarine', look: 'sailor' },
    kiwi_r4: { map: 'r4', zone: 'jungle', name: 'Kiwi, ton rival', look: 'rival' },
    conseil_r4: { map: 'r4', zone: 'recif', name: 'Conseil d’administration', look: 'admin' },
    presidente_r4: { map: 'r4', zone: 'volcan', name: 'Présidente Grisaille', look: 'boss' },
  };
  const CHAPTERS = [
    { id: 1, title: 'Des couleurs qui pâlissent', region: 'Région 1', steps: [
      { id: '1a', kind: 'talk', npc: 'prof_r1', goal: 'Parle à la Professeure Pamplemousse, sur la place de l’arène.', reward: 200,
        pages: ['Ah, te voilà ! Assieds-toi, enfin, reste debout, on est dehors.', 'Depuis quelques semaines, des PokePoms perdent leurs couleurs. Ils deviennent gris, mous, sans entrain.', 'Des gens en costume gris rôdent dans les herbes. Ils se présentent comme le « Cabinet Grisaille ». Ils disent qu’ils « optimisent ».', 'Va voir ce qu’ils trafiquent dans la Prairie Élémentaire. Et prends soin de ton équipe.'] },
      { id: '1b', kind: 'battle', npc: 'grunt_r1a', goal: 'Un consultant en gris rôde dans la Prairie Élémentaire. Va lui parler.', reward: 400,
        pre: ['Bonjour. Je suis consultant chez Grisaille. Ces PokePoms sont beaucoup trop colorés pour être productifs.', 'Nous allons les harmoniser. Gris clair, gris moyen, gris foncé. Tu veux un devis ?'],
        team: [['thornet', 5], ['goutapom', 6]], win: ['Inacceptable. Je vais devoir faire remonter ça à mon associée.', 'Note pour plus tard : le petit dresseur n’est pas « aligné ».'] },
      { id: '1b2', kind: 'capture', map: 'r1', type: 'plante', count: 1, goal: 'La Professeure veut comparer : capture un PokePom Plante encore bien vert dans la Région 1.', reward: 250 },
      { id: '1c', kind: 'badges', map: 'r1', count: 3, goal: 'Gagne 3 badges d’arène : la Professeure veut être sûre que tu tiens la route.', reward: 300 },
      { id: '1d', kind: 'battle', npc: 'grunt_r1b', goal: 'Des PokePoms ternes sortent de la Grotte du Crépuscule. Trouve qui les vide de leurs couleurs.', reward: 500,
        pre: ['Tu n’as rien à faire ici. Cette grotte est en cours de « restructuration ».', 'Les ombres, c’est pratique : personne ne voit qu’on a tout repeint en gris.'],
        team: [['spectrelis', 9], ['carapulse', 9], ['volture', 10]], win: ['Bon. Je vais classer cet incident sans suite.', 'Le Directeur ne sera pas content. Il n’est jamais content, remarque.'] },
      { id: '1d2', kind: 'talk', npc: 'stagiaire_r1', goal: 'Un stagiaire Grisaille fait les cent pas au Mont des Vents. Il a l’air de vouloir parler.', reward: 400,
        pages: ['Psst. Je suis stagiaire chez Grisaille. Six mois, non payé, mais on a des tickets resto.', 'Je voulais te dire : les PokePoms ne perdent pas leurs couleurs tout seuls. On les « collecte ».', 'Il y a une machine. Le Directeur l’appelle le Grisailleur. Elle aspire les couleurs et les met en bocaux.', 'Je n’ai rien dit, hein. Moi, je finis mon stage et je deviens fleuriste.'] },
      { id: '1e', kind: 'battle', npc: 'kiwi_r1', goal: 'Kiwi t’attend dans la Plaine Lumineuse. Il veut voir ce que vaut ton équipe.', reward: 600,
        pre: ['Te voilà enfin ! Tout l’étage parle de toi et de tes histoires de consultants.', 'Avant de sauver le monde, montre-moi si tu sais te battre.'],
        team: [['zephibri', 11], ['flameche', 11], ['fulguron', 12]], win: ['Pas mal. Vraiment pas mal.', 'Si les Grisaille repassent par ici, tu peux compter sur moi. Enfin, un peu.'] },
      { id: '1f', kind: 'badges', map: 'r1', count: 7, goal: 'Termine les 7 arènes de la région.', reward: 500 },
      { id: '1g', kind: 'talk', npc: 'prof_r1', goal: 'Retourne voir la Professeure : elle a une piste.', reward: 800,
        pages: ['Sept badges ! Je n’en espérais pas tant.', 'Les camions du Cabinet Grisaille partent vers l’est, par le passage des Terres de PomStud.', 'Il est ouvert pour toi maintenant. Sois prudent : là-bas, ils ont des Associés.'] },
    ] },
    { id: 2, title: 'Les Terres de PomStud', region: 'Région 2', steps: [
      { id: '2a', kind: 'talk', npc: 'garde_r2', goal: 'Trouve la garde-forestière dans le Bois d’Aelmoria.', reward: 300,
        pages: ['Encore un dresseur ? Tant mieux, j’ai besoin de bras.', 'Les arbres perdent leur vert, feuille par feuille. Les traces de pneus mènent aux Mines d’Orichal.', 'Une certaine Associée Taupe y a installé un « pôle performance ».'] },
      { id: '2b', kind: 'battle', npc: 'taupe_r2', goal: 'Affronte l’Associée Taupe dans les Mines d’Orichal.', reward: 800,
        pre: ['Taupe, Associée. Enchantée, même si je ne le suis pas.', 'Le gris est la couleur de la sérénité. Pas de couleur, pas de débat, pas de retard.'],
        team: [['forgemin', 16], ['acierus', 17], ['voltaigle', 18]], win: ['Ma présentation était pourtant parfaite.', 'Anthracite prendra le relais. Il ne fait pas de présentation, lui.'] },
      { id: '2b2', kind: 'talk', npc: 'astronome_r2', goal: 'Une astronome observe les camions depuis les Hauteurs de Solenne. Va la voir.', reward: 400,
        pages: ['Je regarde les étoiles depuis quarante ans. Depuis un mois, je regarde surtout des camions.', 'Ils roulent la nuit, phares éteints, vers l’est. Leurs bâches brillent : des bocaux de couleur, par centaines.', 'J’ai noté un nom sur une caisse : « Propriété du Conseil d’administration ». Ça ne me dit rien qui vaille.', 'Tiens, prends cette lunette. Non, je rigole, j’en ai besoin. Mais bonne chance.'] },
      { id: '2c', kind: 'capture', type: 'glace', count: 1, goal: 'La garde a besoin d’un PokePom Glace pour suivre la piste dans le froid. Capture-en un.', reward: 500 },
      { id: '2d', kind: 'battle', npc: 'kiwi_r2', goal: 'Kiwi t’a suivi jusqu’aux Glaciers de Vorh.', reward: 900,
        pre: ['Tu croyais partir sans moi ? J’ai capturé des trucs incroyables ici.', 'Revanche. Tout de suite.'],
        team: [['brumelope', 20], ['braslune', 20], ['goutaragon', 21]], win: ['D’accord, d’accord. T’es fort.', 'Anthracite est dans le Marais d’Oblivion. Je te couvre.'] },
      { id: '2d2', kind: 'battle', npc: 'contremaitresse_r2', goal: 'Une contremaîtresse Grisaille éteint les braises de la Cendrelande. Arrête le chantier.', reward: 900,
        pre: ['Contremaîtresse Grisaille, chantier n° 47 : extinction des braises.', 'Le rouge, ça énerve les gens. Le gris, ça les calme. On a fait une étude.', 'Recule, le chantier n’est pas sécurisé. Enfin, pour toi.'],
        team: [['braslune', 21], ['pyrecate', 22], ['magmaturne', 23]], win: ['Le chantier prend du retard. Je vais devoir remplir un formulaire.', 'Les bocaux partent au Marais, chez Anthracite. Et après, je ne sais pas. Je ne pose pas de questions, moi.'] },
      { id: '2e', kind: 'battle', npc: 'anthracite_r2', goal: 'Mets fin au chantier de l’Associé Anthracite dans le Marais d’Oblivion.', reward: 1000,
        pre: ['...', 'Le Directeur m’a demandé de ne pas parler aux dresseurs.', 'Il ne m’a pas interdit de les battre.'],
        team: [['voilombre', 22], ['frimadon', 23], ['spectreval', 24]], win: ['...', 'Le siège est dans la Grande Ceinture. La Tour. Tu n’y arriveras pas.'] },
      { id: '2f', kind: 'badges', map: 'r2', count: 3, goal: 'Gagne 3 badges des arènes des Terres de PomStud.', reward: 600 },
      { id: '2g', kind: 'talk', npc: 'prof_r2', goal: 'La Professeure t’attend devant le Dojo des Terres de PomStud.', reward: 800,
        pages: ['J’ai fait le voyage exprès. Mes genoux ne me remercient pas.', 'Le Cabinet Grisaille a son siège au-delà de l’est : la Grande Ceinture, une ville entière autour des voies.', 'Le passage est sur le bord est de cette région. Le Directeur Grisaille t’y attend.'] },
    ] },
    { id: 3, title: 'La Grande Ceinture', region: 'Région 3', needs: 'r3', steps: [
      { id: '3a', kind: 'talk', npc: 'mireille_r3', goal: 'Présente-toi à Mireille, la cheffe de gare du Faubourg des Rails.', reward: 300,
        pages: ['Bienvenue dans la Grande Ceinture. Ici, tout tourne autour des voies.', 'Depuis que la Tour Grisaille a poussé au sud, les trains sont gris, les pigeons sont gris, même les retards sont gris.', 'Rapporte-moi des preuves : des PokePoms d’ici, en couleur. Trois, ça suffira.'] },
      { id: '3b', kind: 'capture', region: 3, count: 3, goal: 'Capture 3 PokePoms de la Grande Ceinture pour Mireille.', reward: 700 },
      { id: '3b2', kind: 'talk', npc: 'cataphile_r3', goal: 'Mireille dit qu’une cataphile connaît les galeries sous la Tour. Trouve-la dans les Catacombes.', reward: 500,
        pages: ['Chut. Ici, on parle bas. Les Crânelots ont l’ouïe fine.', 'Sous la Tour Grisaille, il y a une salle pleine de bocaux de couleur. Des milliers. Tout ce qu’ils ont volé depuis la Région 1.', 'Le Grisailleur est branché dessus. S’il tombe, les couleurs rentrent à la maison.', 'Mais il faut d’abord rallumer les aiguillages, sinon les trains bloquent l’entrée. Va voir Mireille.'] },
      { id: '3c', kind: 'battle', npc: 'duo_r3', goal: 'Deux consultants installent des capteurs sur les Toits de Pomelopolis. Arrête-les.', reward: 1000,
        pre: ['On mesure le taux de couleur des toits. Il est beaucoup trop élevé.', 'À deux, on est plus efficaces. C’est dans le rapport.'],
        team: [['cheminard', 25], ['pigeonaille', 25], ['neonard', 26]], win: ['Le rapport ne prévoyait pas ça.', 'Le Directeur a promis une prime. On peut dire adieu à la prime.'] },
      { id: '3c2', kind: 'capture', region: 3, type: 'electrique', count: 2, goal: 'Les aiguillages sont éteints : capture 2 PokePoms Électrique de la Grande Ceinture pour les rallumer.', reward: 800 },
      { id: '3d', kind: 'battle', npc: 'kiwi_r3', goal: 'Kiwi veut un dernier duel au bord du Canal Saint-Pépin.', reward: 1200,
        pre: ['Le dernier combat avant la Tour. Je veux savoir si tu es prêt.', 'Et si tu perds, c’est moi qui y vais.'],
        team: [['canarmiral', 27], ['zephirion', 27], ['brasileon', 28]], win: ['Tu es prêt. Vas-y.', 'Rends-leur leurs couleurs. À tous.'] },
      { id: '3e', kind: 'boss', goal: 'Entre dans la Tour Grisaille et affronte le Directeur.', reward: 2000,
        pre: ['Bonjour. Je suis le Directeur Grisaille. Vous avez rendez-vous ?', 'Non ? Dommage. Le monde était tellement plus simple en gris.', 'Pas de couleur, pas d’opinion. Pas d’opinion, pas de retard. C’est mathématique.'],
        team: [['railopique', 29], ['ossuarion', 29], ['glacedrak', 30]], win: ['Impossible. J’avais un tableau croisé dynamique.', 'Faites ce que vous voulez. Je démissionne.', 'Au sommet de la tour, quelque chose s’allume. Une lumière orange et rose.'] },
      { id: '3f', kind: 'epilogue', goal: 'Monte au sommet de la Tour Grisaille.', reward: 1500,
        pages: ['Au sommet, un fruit énorme flotte au-dessus d’une machine à gris débranchée.', 'Il brille. Les couleurs reviennent sur toute la Grande Ceinture, puis au-delà.', 'Pomélor, l’esprit du grand pomelo, rejoint ton équipe.'] },
    ] },
    { id: 4, title: 'L’Archipel des Agrumes', region: 'Région 4', steps: [
      { id: '4a', kind: 'talk', npc: 'capitaine_r2', goal: 'Une capitaine attend sur l’Île du Phare, dans les Terres de PomStud.', reward: 500,
        pages: ['C’est toi, le dresseur qui a fait tomber la Tour Grisaille ? On n’entend parler que de toi au port.', 'Au large, il y a l’Archipel des Agrumes. Des îles où les PokePoms deviennent très forts.', 'Depuis une semaine, des bateaux gris y débarquent. Une certaine « Héritière » a racheté le volcan.', 'Mon ferry part du ponton, juste à côté du phare. Monte quand tu veux.'] },
      { id: '4b', kind: 'capture', map: 'r4', count: 3, goal: 'Capture 3 PokePoms dans l’Archipel pour montrer à la capitaine que tu tiens le large.', reward: 700 },
      { id: '4b2', kind: 'talk', npc: 'pecheuse_r4', goal: 'Une pêcheuse raccommode ses filets sur l’Île Citron. Elle sait ce qui se passe au Récif.', reward: 500,
        pages: ['Salut, terrien. Tu viens pour les citrons ou pour les ennuis ?', 'Depuis que le pirate Satsuma s’est installé au Récif, on n’a plus le droit de pêcher. Il dit que le poisson est « en cours d’audit ».', 'Et la nuit, je vois des bocaux qui remontent du volcan par bateau. Des bocaux pleins de couleurs.', 'Débarrasse-nous de Satsuma, et je te raconterai la suite.'] },
      { id: '4c', kind: 'battle', npc: 'pirate_r4', goal: 'Un pirate rançonne les pêcheurs du Récif. Va le déloger.', reward: 1500,
        pre: ['Satsuma, pirate à mi-temps et consultant le reste de la semaine.', 'L’Héritière me paie pour garder le récif. Elle paie bien. En gris, mais bien.'],
        team: [['canarmiral', 33], ['oursiroi', 34], ['glacedrak', 35]], win: ['Ça ne se passera pas comme ça ! Enfin, si, apparemment.', 'L’Héritière est sur le volcan. Elle veut repeindre la lave.'] },
      { id: '4c2', kind: 'capture', map: 'r4', type: 'feu', count: 1, goal: 'Le volcan est brûlant : capture un PokePom Feu de l’Archipel pour t’ouvrir le chemin.', reward: 900 },
      { id: '4d', kind: 'battle', npc: 'heritiere_r4', goal: 'Monte sur le Volcan du Cédrat et arrête l’Héritière Grisaille.', reward: 2500,
        pre: ['Mon oncle était Directeur. Moi, je suis Héritière. C’est mieux payé.', 'Une île grise, c’est une île calme. Je voulais juste un peu de calme.', 'Mais puisque tu insistes…'],
        team: [['brasileon', 38], ['cedragon', 39], ['pyrecarde', 40], ['voilarchive', 40]], win: ['Le volcan a toujours été orange, de toute façon.', 'Je rentre. Je vais ouvrir une boutique de couleurs. Pour me racheter.'] },
      { id: '4e', kind: 'talk', npc: 'prof_r4', goal: 'La Professeure t’attend sur l’île principale de l’Archipel.', reward: 1500,
        pages: ['Je suis venue en ferry. Mon mal de mer et moi, on ne se parle plus.', 'Grâce à toi, l’Archipel garde ses couleurs. Enfin, presque.', 'La nuit, le volcan gronde. Et l’Héritière m’a laissé un mot : « Ce n’était pas moi la cheffe. Venez au volcan. »', 'Je n’aime pas ça. Va la voir quand tu seras prêt.'] },
    ] },
    { id: 5, title: 'Le Cœur du Cédrat', region: 'Archipel', steps: [
      { id: '5a', kind: 'talk', npc: 'heritiere_r4', goal: 'L’Héritière Grisaille t’attend sur le Volcan du Cédrat. Elle a quelque chose à avouer.', reward: 800,
        pages: ['Merci d’être venu. Je n’ai pas été honnête : je n’étais qu’une façade.', 'La vraie patronne, c’est ma mère. La Présidente Grisaille. Mon oncle le Directeur lui faisait ses rapports.', 'Elle a installé le Grisailleur au cœur du volcan, avec toutes les couleurs volées depuis la Région 1. Elle veut les vendre aux enchères.', 'Si elle fait ça, les couleurs ne reviendront jamais. Il n’y a qu’une chose plus forte qu’elle ici : l’esprit du volcan, Cédralis. Il dort.'] },
      { id: '5b', kind: 'capture', region: 4, count: 4, goal: 'Capture 4 PokePoms nés dans l’Archipel : leurs couleurs aideront à réveiller l’esprit du volcan.', reward: 1200 },
      { id: '5c', kind: 'battle', npc: 'kiwi_r4', goal: 'Kiwi a pris le ferry pour te rejoindre. Il t’attend dans la Jungle Bergamote.', reward: 2000,
        pre: ['Tu pensais finir l’histoire sans moi ? Même pas en rêve.', 'J’ai entendu parler de la Présidente. Avant d’y aller, un dernier duel. Le vrai. Le meilleur.', 'Celui qui gagne passe devant. L’autre couvre ses arrières.'],
        team: [['bergamandrill', 42], ['cedragon', 42], ['canarmiral', 43], ['fulgurion', 43]], win: ['Bon. C’est toi qui passes devant. Comme d’habitude.', 'Je vais retenir le Conseil d’administration au Récif. Enfin, j’essaie. Rejoins-moi vite.'] },
      { id: '5d', kind: 'battle', npc: 'conseil_r4', goal: 'Le Conseil d’administration Grisaille a coincé Kiwi au Récif. Va l’aider.', reward: 2500,
        pre: ['Le Conseil d’administration est réuni. Ordre du jour : vous.', 'Point 1 : vous dérangez. Point 2 : vous dérangez beaucoup. Point 3 : divers.', 'Nous passons au vote. À l’unanimité : on vous combat.'],
        team: [['oursiroi', 44], ['sorbestral', 44], ['acierox', 45], ['spectreval', 45]], win: ['Le Conseil prend acte de sa défaite.', 'La séance est levée. La Présidente est au sommet du volcan, près du Grisailleur. Bonne… non, rien.'] },
      { id: '5e', kind: 'battle', npc: 'presidente_r4', goal: 'Grimpe au sommet du Volcan du Cédrat et affronte la Présidente Grisaille.', reward: 4000,
        pre: ['Ah. Le petit dresseur. Mon frère m’avait prévenue. Ma fille aussi. Personne ne m’écoute, dans cette famille.', 'Les couleurs, c’est un marché. On les récolte, on les met en bocaux, on les revend à ceux qui peuvent payer. C’est simple.', 'Les autres en auront moins ? Oui. C’est le principe d’un marché.', 'Allez. Montrez-moi ce que vaut une équipe en couleur.'],
        team: [['cedragon', 46], ['ossuarion', 46], ['glacedrak', 47], ['voilarchive', 47], ['citroluxe', 48]], win: ['Ce n’est pas possible. J’avais le budget.', 'Le sol tremble. Le volcan… Le Grisailleur surchauffe !', 'Une lumière orange monte de la lave. Les bocaux éclatent un par un. Les couleurs s’envolent vers l’ouest.'] },
      { id: '5f', kind: 'talk', npc: 'prof_r4', goal: 'Les couleurs sont libres. Retourne voir la Professeure sur l’île principale.', reward: 3000, gift: ['cedralis', 45],
        pages: ['Tu as vu ce ciel ? Toutes les couleurs volées rentrent chez elles. La Région 1, les Terres de PomStud, la Grande Ceinture… Tout.', 'Et ce n’est pas tout : quelqu’un t’a suivi depuis le volcan.', 'C’est Cédralis, l’esprit du Cédrat. Il a fondu le Grisailleur à lui tout seul. Il veut rester avec toi.', 'La Présidente est partie « en séminaire ». L’Héritière a ouvert sa boutique de couleurs, et Kiwi parle déjà de revanche.', 'Moi, je prends ma retraite ici. Avec un hamac et une citronnade. Merci pour tout, dresseur.'] },
    ] },
  ];
  const STEPS = CHAPTERS.flatMap((c) => c.steps.map((s) => ({ ...s, chapter: c })));
  const stepById = (id) => STEPS.find((s) => s.id === id);

  function story(player = pmGetPlayer()) {
    if (!player) return null;
    if (!player.story) player.story = { step: '1a', done: [], counts: {} };
    if (!player.story.counts) player.story.counts = {};
    // Histoire finie avant l'ajout d'un chapitre (4 puis 5) : on reprend à la première étape qui suit la dernière faite.
    // Les étapes insérées plus tôt dans l'histoire ne sont pas imposées à ceux qui les ont déjà dépassées.
    if (!player.story.step && player.story.done.length) {
      const last = Math.max(...player.story.done.map((id) => STEPS.findIndex((s) => s.id === id)));
      const nxt = STEPS.slice(last + 1).find((s) => !player.story.done.includes(s.id));
      if (nxt) player.story.step = nxt.id;
    }
    return player.story;
  }
  const currentStep = () => { const s = story(); return s && s.step ? stepById(s.step) : null; };
  const stepIndex = (id) => STEPS.findIndex((s) => s.id === id);
  function reward(amount, label) {
    if (!amount || typeof addBalanceTransaction !== 'function') return;
    addBalanceTransaction(state.code, amount, { type: 'pokepom_story', desc: label, amount, date: new Date().toISOString() });
  }
  function toast(html) { if (typeof showToast === 'function') showToast(html.replace(/<[^>]+>/g, '')); }

  function completeStep(id) {
    const st = story();
    const step = stepById(id);
    if (!st || !step || st.step !== id) return;
    st.done.push(id);
    const next = STEPS[stepIndex(id) + 1];
    st.step = next ? next.id : null;
    st.counts = {};
    if (step.kind === 'epilogue') {
      const player = pmGetPlayer();
      if (!player.collection.some((i) => i.pokepomId === 'pomelor')) pmAddToCollection(player, pmCreatePokePomInstance('pomelor', 25));
    }
    if (step.gift) {
      const player = pmGetPlayer(), [gid, glv] = step.gift;
      if (!player.collection.some((i) => i.pokepomId === gid)) { pmAddToCollection(player, pmCreatePokePomInstance(gid, glv)); toast(`${PM_DEX[gid].name} rejoint ton équipe !`); }
    }
    reward(step.reward, `Histoire · ${step.chapter.title}`);
    pmSavePlayer(pmGetPlayer()); pmSaveNow();
    toast(next ? `Étape terminée (+${step.reward} Pomels). Suite : ${next.goal}` : `Histoire terminée ! +${step.reward} Pomels`);
    if (next && next.chapter.id !== step.chapter.id) toast(`Chapitre ${next.chapter.id} : ${next.chapter.title}`);
  }
  // Étapes qui se valident seules (badges, captures)
  function autoCheck() {
    const step = currentStep();
    if (!step) return;
    const player = pmGetPlayer();
    if (step.kind === 'badges') {
      const n = step.map === 'r2' ? (player.badgesR2 || []).length : (player.badges || []).length;
      if (n >= step.count) completeStep(step.id);
    }
    if (step.kind === 'capture' && (story().counts.capture || 0) >= step.count) completeStep(step.id);
  }
  const _addToCollection = pmAddToCollection;
  pmAddToCollection = function (player, instance) {
    _addToCollection(player, instance);
    try {
      sfx('capture'); bumpChallenge('capture', 1, PM_DEX[instance.pokepomId] && PM_DEX[instance.pokepomId].type);
      const d = PM_DEX[instance.pokepomId];
      const kind = instance.shiny ? 'shiny' : d && d.secret ? 'secret' : d && d.legendary && !d.mythic ? 'legendaire' : null;
      if (kind && window.pmS4Api) window.pmS4Api('pokepom_feed', { kind, name: d.name }).catch(() => {});
    } catch (e) {}
    const step = currentStep();
    const p = PM_DEX[instance.pokepomId];
    if (step && step.kind === 'capture' && p && (!step.type || p.type === step.type) && (!step.region || p.region === step.region) && (!step.map || _pmCurrentMap === step.map) && instance.pokepomId !== 'pomelor') {
      story(player).counts.capture = (story(player).counts.capture || 0) + 1;
      autoCheck();
    }
  };

  // Place les personnages de l'histoire sur une carte (chemin près de leur zone, ou au centre)

  /* ═══════════════════════════════════════════════════════════════════════
     CARTES V2 — graine fixe, décor propre à chaque zone, villages, façades
     ═══════════════════════════════════════════════════════════════════════ */
  // Les cartes ne changent plus d'un chargement à l'autre : on fige le hasard pendant leur construction
  function seeded(seed, fn) {
    let a = seed >>> 0; const orig = Math.random;
    Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    try { return fn(); } finally { Math.random = orig; }
  }
  const MAPX = { r1: null, r2: null, r3: null }; // { deco, buildings, visitedKey }

  const zoneBoxes = (zones, H, W) => {
    const b = {};
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { const z = zones[r][c]; if (!z) continue; const o = b[z] || (b[z] = { r0: r, r1: r + 1, c0: c, c1: c + 1 }); o.r0 = Math.min(o.r0, r); o.r1 = Math.max(o.r1, r + 1); o.c0 = Math.min(o.c0, c); o.c1 = Math.max(o.c1, c + 1); }
    return b;
  };

  // Ce que devient chaque case « générique » d'une zone : [hautes herbes, sol, fleur, obstacle, eau]
  const ZONE_SKIN = {
    elementaire:      { tall: 'grassE', flower: null, obst: 'oak', water: 'lake', strayWater: 0 },
    montagne:         { tall: 'alpine', flower: 'edelweiss', obst: 'pine', water: null, strayWater: 'boulder' },
    lumiere:          { tall: 'wheat', flower: 'sunflower', obst: 'haystack', water: null, strayWater: 0 },
    grotte:           { tall: 'cavemoss', flower: 'crystal', obst: 'stalag', water: 'cavepool', strayWater: 'keep' },
    bois_aelmoria:    { tall: 'fern2', flower: 'mushroom', obst: 'bigtree', water: null, strayWater: 0 },
    cendrelande:      { tall: 'ashgrass', flower: 'ember', obst: 'basalt', water: 'lava', strayWater: 'keep' },
    glaciers_vorh:    { tall: 'snowgrass', flower: 'icecrystal', obst: 'snowpine', water: 'ice', strayWater: 'keep' },
    mines_orichal:    { tall: 'gravel', flower: 'minelamp', obst: 'orerock', water: null, strayWater: 0 },
    hauteurs_solenne: { tall: 'goldgrass', flower: 'sunbloom', obst: 'column', water: null, strayWater: 0 },
    marais_oblivion:  { tall: 'reeds2', flower: 'wisp', obst: 'deadtree', water: 'swamp', strayWater: 'keep' },
    plage:            { tall: 'dune', flower: 'shell', obst: 'palm', water: 'lake', strayWater: 'keep' },
    ile_phare:        { tall: 'grassE', flower: null, obst: 'palm', water: 'lake', strayWater: 'keep' },
  };

  function decorateZonesV2(mapId, grid, zones, W, H, pre) {
    const deco = pre || grid.map((row) => row.map(() => null));
    const rnd = Math.random;
    const boxes = zoneBoxes(zones, H, W);
    for (const [id, b] of Object.entries(boxes)) {
      const S = ZONE_SKIN[id]; if (!S) continue;
      const inZ = (r, c) => r >= 1 && c >= 1 && r < H - 1 && c < W - 1 && zones[r][c] === id;
      const ok = (r, c) => inZ(r, c) && !deco[r][c] && [0, 1, 6, 8, 9].includes(grid[r][c]);
      const put = (r, c, g, d) => { if (ok(r, c)) { grid[r][c] = g; deco[r][c] = d; return true; } return false; };
      const rect = (r, c, h, w, fn) => { for (let dr = 0; dr < h; dr++) for (let dc = 0; dc < w; dc++) if (!ok(r + dr, c + dc)) return false; for (let dr = 0; dr < h; dr++) for (let dc = 0; dc < w; dc++) fn(r + dr, c + dc, dr, dc); return true; };
      const mr = Math.floor((b.r0 + b.r1) / 2), mc = Math.floor((b.c0 + b.c1) / 2);
      // 1) Les flaques semées au hasard disparaissent (ou deviennent l'élément de la zone)
      for (let r = b.r0; r < b.r1; r++) for (let c = b.c0; c < b.c1; c++) if (inZ(r, c) && grid[r][c] === 6) {
        if (S.strayWater === 'keep') continue;
        if (S.strayWater === 'boulder') { grid[r][c] = 8; deco[r][c] = 'boulder'; } else { grid[r][c] = rnd() < 0.5 ? 1 : 0; }
      }
      // 2) Les structures qui font l'identité de la zone
      if (id === 'elementaire') {
        rect(mr - 3, b.c0 + 2, 3, 5, (r, c, dr, dc) => { grid[r][c] = 6; deco[r][c] = (dr === 1 && dc % 2) ? 'lily' : 'lake'; });
        // cercle des quatre pierres élémentaires
        const sr = b.r1 - 5, sc = b.c1 - 8;
        [['stoneF', 0, 0], ['stoneE', 0, 2], ['stoneP', 2, 0], ['stoneL', 2, 2]].forEach(([d, dr, dc]) => put(sr + dr, sc + dc, 8, d));
        put(sr + 1, sc + 1, 8, 'altar');
      } else if (id === 'montagne') {
        for (const rr of [b.r0 + 4, b.r0 + 9]) if (rr < b.r1 - 1) for (let c = b.c0; c < b.c1; c++) if ((c - b.c0) % 7 > 1) put(rr, c, 8, 'cliff');
        put(b.r0 + 1, mc, 8, 'cairn'); put(b.r1 - 2, b.c0 + 3, 8, 'cairn');
      } else if (id === 'lumiere') {
        for (let r = b.r0; r < b.r1; r++) for (let c = b.c0; c < b.c1; c++) if (inZ(r, c) && grid[r][c] === 1 && (r - b.r0) % 3 === 2) { grid[r][c] = 0; }
        put(mr, mc, 8, 'obelisk');
      } else if (id === 'grotte') {
        for (const cc of [b.c0 + 4, b.c0 + 10]) for (let r = b.r0; r < b.r1; r++) if ((r - b.r0) % 6 > 1) put(r, cc, 8, 'rockwall');
      } else if (id === 'bois_aelmoria') {
        for (let k = 0; k < 6; k++) { const r = b.r0 + 1 + Math.floor(rnd() * (b.r1 - b.r0 - 3)), c = b.c0 + 1 + Math.floor(rnd() * (b.c1 - b.c0 - 3)); rect(r, c, 2, 2, (rr, cc) => { grid[rr][cc] = 8; deco[rr][cc] = 'bigtree'; }); }
        for (let k = 0; k < 3; k++) put(b.r0 + 2 + Math.floor(rnd() * (b.r1 - b.r0 - 4)), b.c0 + 2 + Math.floor(rnd() * (b.c1 - b.c0 - 4)), 8, 'log');
      } else if (id === 'cendrelande') {
        rect(mr - 1, mc - 2, 3, 4, (r, c) => { grid[r][c] = 6; deco[r][c] = 'lava'; });
      } else if (id === 'glaciers_vorh') {
        rect(mr - 2, mc - 3, 3, 6, (r, c) => { grid[r][c] = 6; deco[r][c] = 'ice'; });
      } else if (id === 'mines_orichal') {
        for (const rr of [b.r0 + 3, b.r1 - 4]) { for (let c = b.c0; c < b.c1; c++) put(rr, c, 0, 'minerail'); }
        for (let c = b.c0 + 3; c < b.c1; c += 7) { if (deco[b.r0 + 3] && deco[b.r0 + 3][c] === 'minerail') { grid[b.r0 + 3][c] = 8; deco[b.r0 + 3][c] = 'cart'; } }
        for (let c = b.c0 + 2; c < b.c1 - 1; c += 6) { put(b.r0 + 7, c, 8, 'beam'); put(b.r0 + 7, c + 2, 8, 'beam'); }
      } else if (id === 'hauteurs_solenne') {
        for (let c = b.c0 + 2; c < b.c1 - 1; c += 3) { put(b.r0 + 2, c, 8, 'column'); put(b.r0 + 6, c, 8, 'column'); }
        rect(mr + 2, mc - 1, 1, 3, (r, c, dr, dc) => { grid[r][c] = 8; deco[r][c] = 'ruin'; });
      } else if (id === 'marais_oblivion') {
        for (let r = b.r0; r < b.r1; r++) for (let c = b.c0; c < b.c1; c++) if (inZ(r, c) && grid[r][c] === 0 && rnd() < 0.14) { grid[r][c] = 6; deco[r][c] = 'swamp'; }
      }
      // 3) Tout le reste prend l'habit de la zone
      for (let r = b.r0; r < b.r1; r++) for (let c = b.c0; c < b.c1; c++) {
        if (!inZ(r, c) || deco[r][c]) continue;
        const g = grid[r][c];
        if (g === 1) deco[r][c] = S.tall;
        else if (g === 9) deco[r][c] = S.flower;
        else if (g === 8) deco[r][c] = S.obst;
        else if (g === 6) deco[r][c] = S.water || 'lake';
      }
    }
    return deco;
  }

  // Hors des zones : villages, champs, étangs, réverbères le long des routes
  function decorateCountryside(mapId, grid, zones, W, H, deco) {
    const rnd = Math.random, houses = [];
    const SPECIAL = new Set([2, 3, 4, 5, 6, 7, 10, 11, 12, 13, 14, 15, 16, 17, 18, 20, 27, 28, 29, 30, 34, 35, 36, 37]);
    const freeBox = (r, c, h, w, margin) => {
      for (let dr = -margin; dr < h + margin; dr++) for (let dc = -margin; dc < w + margin; dc++) {
        const rr = r + dr, cc = c + dc;
        if (rr < 1 || cc < 1 || rr >= H - 1 || cc >= W - 1) return false;
        if (zones[rr][cc] || deco[rr][cc] || SPECIAL.has(grid[rr][cc])) return false;
      }
      return true;
    };
    const spots = [];
    for (let r = 2; r < H - 3; r++) for (let c = 2; c < W - 4; c++) spots.push([r, c]);
    for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
    const want = mapId === 'r1' ? { house: 8, field: 5, pond: 3 } : mapId === 'r2' ? { house: 11, field: 6, pond: 4 } : { house: 12, field: 0, pond: 0 };
    const kind = mapId === 'r3' ? 'immeuble' : 'house';
    // les maisons d'abord, près d'une route (pour faire village)
    const nearRoad = (r, c, h, w) => { for (let dr = -2; dr <= h + 1; dr++) for (let dc = -2; dc <= w + 1; dc++) { const rr = r + dr, cc = c + dc; if (rr >= 0 && cc >= 0 && rr < H && cc < W && grid[rr][cc] === 7) return true; } return false; };
    let n = 0;
    for (const [r, c] of spots) {
      if (n >= want.house) break;
      const w = mapId === 'r3' ? 4 : 3, h = 2;
      if (!freeBox(r, c, h, w, 1) || !nearRoad(r, c, h, w)) continue;
      for (let dr = 0; dr < h; dr++) for (let dc = 0; dc < w; dc++) { grid[r + dr][c + dc] = 8; deco[r + dr][c + dc] = 'bldg'; }
      const door = [r + h - 1, c + Math.floor(w / 2)];
      grid[door[0]][door[1]] = 30; // porte : on entre dans toutes les maisons
      if (grid[door[0] + 1] && grid[door[0] + 1][door[1]] === 0) { grid[door[0] + 1][door[1]] = 7; deco[door[0] + 1][door[1]] = null; }
      houses.push({ r0: r, c0: c, r1: r + h, c1: c + w, kind, hue: Math.floor(rnd() * 4), door, idx: houses.length }); n++;
    }
    n = 0;
    for (const [r, c] of spots) {
      if (n >= want.field) break;
      if (!freeBox(r, c, 3, 5, 1)) continue;
      for (let dr = 0; dr < 3; dr++) for (let dc = 0; dc < 5; dc++) { grid[r + dr][c + dc] = 0; deco[r + dr][c + dc] = 'crop' + (n % 2); }
      n++;
    }
    n = 0;
    for (const [r, c] of spots) {
      if (n >= want.pond) break;
      if (!freeBox(r, c, 2, 3, 1)) continue;
      for (let dr = 0; dr < 2; dr++) for (let dc = 0; dc < 3; dc++) { grid[r + dr][c + dc] = 6; deco[r + dr][c + dc] = 'pond2'; }
      n++;
    }
    // réverbères le long des routes, tous les 9 pas environ
    for (let r = 1; r < H - 1; r++) for (let c = 1; c < W - 1; c++) {
      if (zones[r][c] || deco[r][c] || grid[r][c] !== 0) continue;
      const road = [grid[r - 1][c], grid[r + 1][c], grid[r][c - 1], grid[r][c + 1]].filter((v) => v === 7).length;
      if (road === 1 && (r * 7 + c * 3) % 19 === 0) { grid[r][c] = 8; deco[r][c] = 'streetlamp'; }
    }
    return houses;
  }

  // Bâtiments à porte (arène, Ligue, Centre, Dojo, boutique, tour) : on retrouve leur emprise pour dessiner une façade
  function findBuildings(grid, W, H) {
    const out = [], seen = new Set();
    const DOORS = { 3: 'gym', 4: 'ligue', 5: 'centre', 12: 'dojo', 15: 'shop', 18: 'tower', 27: 'pension', 28: 'combat', 29: 'echanges' };
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      const kind = DOORS[grid[r][c]]; if (!kind) continue;
      // composante de murs (2) touchant la porte
      const stack = [[r, c]], comp = [[r, c]]; const vis = new Set([r + ',' + c]);
      while (stack.length) { const [a, b] = stack.pop(); for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const aa = a + da, bb = b + db, k = aa + ',' + bb; if (aa < 0 || bb < 0 || aa >= H || bb >= W || vis.has(k) || grid[aa][bb] !== 2) continue; vis.add(k); stack.push([aa, bb]); comp.push([aa, bb]); } }
      const key = comp.map((p) => p.join(',')).sort()[0]; if (seen.has(key)) continue; seen.add(key);
      const rs = comp.map((p) => p[0]), cs = comp.map((p) => p[1]);
      out.push({ kind, r0: Math.min(...rs), r1: Math.max(...rs) + 1, c0: Math.min(...cs), c1: Math.max(...cs) + 1, door: [r, c] });
    }
    return out;
  }

  // deco fourni = « pose tardive » sur une carte figée : on n'ajoute que les personnages absents (nouvelles étapes),
  // sur une route sans décor, avec un départage déterministe (même place pour tout le monde, sans regénérer la carte)
  function placeStory(mapId, grid, zones, W, H, dict, deco) {
    const used = new Set();
    const placed = new Set(Object.values(dict));
    // pose tardive : le personnage ne doit jamais boucher un passage (pont, route d'une case) : on vérifie qu'on peut le contourner
    const pass = (r, c) => grid[r] && [0, 1, 7, 9].includes(grid[r][c]) && ([1, 9].includes(grid[r][c]) || !(deco[r] && deco[r][c])); // herbes hautes et fleurs : on passe
    const detour = (r, c) => {
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [r + a, c + b]).filter(([a, b]) => pass(a, b));
      if (nb.length < 2) return false;
      const seen = new Set([nb[0].join(',')]), q = [nb[0]];
      while (q.length) { const [a, b] = q.shift(); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (a + x) + ',' + (b + y); if (seen.has(k) || (a + x === r && b + y === c) || Math.abs(a + x - r) > 6 || Math.abs(b + y - c) > 6 || !pass(a + x, b + y)) continue; seen.add(k); q.push([a + x, b + y]); } }
      return nb.every(([a, b]) => seen.has(a + ',' + b));
    };
    const mids = {}; // centre de chaque zone : on y pose le personnage plutôt qu'au bord de la carte
    const mid = (z) => { if (!mids[z]) { let n = 0, sr = 0, sc = 0; for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (zones[r][c] === z) { n++; sr += r; sc += c; } mids[z] = n ? [sr / n, sc / n] : [H / 2, W / 2]; } return mids[z]; };
    const tie = (r, c, id) => { let h = 7; for (const ch of id + r + ':' + c) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return (h % 1000) / 1000; };
    Object.entries(NPCS).filter(([id, n]) => n.map === mapId && !placed.has(id)).forEach(([id, n]) => {
      let best = null, bestScore = -1;
      for (let r = 2; r < H - 2; r++) for (let c = 2; c < W - 2; c++) {
        // pose tardive : route, ou sol libre DANS la zone (les îles de l'Archipel n'ont pas de route)
        const inZoneGround = deco && n.zone && [0, 9].includes(grid[r][c]) && zones[r][c] === n.zone;
        if ((grid[r][c] !== 7 && !inZoneGround) || used.has(r + ',' + c)) continue;
        if (deco && (deco[r] && deco[r][c] || !detour(r, c))) continue;
        // jamais collé à un bâtiment ou devant une porte
        const near = [grid[r - 1][c], grid[r + 1][c], grid[r][c - 1], grid[r][c + 1]];
        if (near.some((t) => [2, 3, 4, 5, 10, 11, 12, 15, 16, 17, 18, 20, 27, 28, 29, 30, 34, 35, 36].includes(t))) continue;
        // pas collé à un autre personnage ou panneau (2 cases d'écart)
        let crowd = false; for (let dr = -2; dr <= 2 && !crowd; dr++) for (let dc = -2; dc <= 2; dc++) { const v = grid[r + dr] && grid[r + dr][c + dc]; if ([13, 14, 20, 26].includes(v)) { crowd = true; break; } }
        if (crowd) continue;
        let score;
        if (n.at === 'hub') score = 100 - Math.abs(r - H / 2) - Math.abs(c - W / 2) * 0.6;
        else {
          let d = 99; const R = deco ? 8 : 4; // pose tardive : on accepte une route un peu plus loin de la zone
          for (let dr = -R; dr <= R; dr++) for (let dc = -R; dc <= R; dc++) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < H && cc >= 0 && cc < W && zones[rr][cc] === n.zone) d = Math.min(d, Math.abs(dr) + Math.abs(dc)); }
          if (d > R) continue;
          score = 50 - d * 5 + (deco ? tie(r, c, id) + (grid[r][c] === 7 ? 2 : 0) - (Math.abs(r - mid(n.zone)[0]) + Math.abs(c - mid(n.zone)[1])) * 0.35 : Math.random());
        }
        if (score > bestScore) { bestScore = score; best = [r, c]; }
      }
      if (best) { grid[best[0]][best[1]] = 20; dict[best[0] + ',' + best[1]] = id; used.add(best.join(',')); }
    });
  }
  function lateStory(mapId, grid, zones, dict, deco) { placeStory(mapId, grid, zones, grid[0].length, grid.length, dict, deco); }
  // Devant chaque porte et passage : jamais d'arbre, de rocher, d'eau ou de lampadaire (2 cases dégagées)
  const DOOR_CELLS = [3, 4, 5, 10, 11, 12, 15, 16, 17, 18, 27, 28, 29, 30, 36];
  function clearDoors(grid, deco, W, H) {
    for (let r = 0; r < H - 1; r++) for (let c = 0; c < W; c++) {
      if (!DOOR_CELLS.includes(grid[r][c])) continue;
      const side = grid[r][c] === 10 || grid[r][c] === 11 || grid[r][c] === 16 || grid[r][c] === 17; // passages : on dégage sur le côté
      const cells = side ? [[r, c - 1], [r, c + 1], [r, c - 2], [r, c + 2]] : [[r + 1, c], [r + 2, c]];
      cells.forEach(([rr, cc], i) => {
        if (!grid[rr] || grid[rr][cc] == null || rr >= H - 1 || cc <= 0 || cc >= W - 1) return;
        const v = grid[rr][cc], d = deco[rr] && deco[rr][cc];
        const blocked = [6, 8].includes(v) || (d && ['streetlamp', 'oak', 'pine', 'bigtree', 'snowpine', 'deadtree', 'boulder', 'cliff', 'rockwall', 'log', 'basalt', 'stalag', 'orerock', 'haystack', 'column', 'ruin', 'cairn', 'bed', 'bench', 'stall', 'fountainX'].includes(d));
        if (!blocked) return;
        grid[rr][cc] = (i === 0 && !side) ? 7 : 0; if (deco[rr]) deco[rr][cc] = null;
      });
    }
  }
  /* ── Biomes, repères et clairières cachées (déc. 2026) ── */
  // un coin de campagne libre (ni zone, ni route, ni décor) de h × w cases
  function findSpot(grid, zones, deco, W, H, h, w, near) {
    const cand = [];
    for (let r = 2; r < H - h - 2; r++) for (let c = 2; c < W - w - 2; c++) cand.push([r, c]);
    for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
    if (near) cand.sort((a, b) => Math.hypot(a[0] - near[0], a[1] - near[1]) - Math.hypot(b[0] - near[0], b[1] - near[1]));
    for (const [r0, c0] of cand) {
      let ok = true;
      for (let r = r0 - 1; r <= r0 + h && ok; r++) for (let c = c0 - 1; c <= c0 + w; c++) {
        const v = grid[r][c], z = zones[r][c];
        // on peut empiéter sur le bord d'une zone ordinaire, jamais sur une route, un bâtiment, un décor ou un lieu secret
        if ((z && (SECRET_ZONES[z] || ['plage', 'ile_phare'].includes(z))) || (deco[r] && deco[r][c]) || ![0, 1, 6, 8, 9].includes(v)) { ok = false; break; }
      }
      if (ok) return [r0, c0];
    }
    return null;
  }
  // chemin de terre jusqu'à la route la plus proche (en évitant zones et décors)
  function linkToRoad(grid, zones, deco, W, H, r, c) {
    const prev = new Map(), q = [[r, c]], key = (a, b) => a * 1000 + b; prev.set(key(r, c), null);
    while (q.length) {
      const [a, b] = q.shift();
      if (grid[a][b] === 7 && !(a === r && b === c)) { let k = key(a, b); while (k != null) { const ra = Math.floor(k / 1000), cb = k % 1000; if (grid[ra][cb] !== 7 && [0, 1, 8, 9].includes(grid[ra][cb])) { grid[ra][cb] = 7; deco[ra][cb] = null; zones[ra][cb] = null; } k = prev.get(k); } return true; }
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const na = a + dr, nb = b + dc, k = key(na, nb);
        if (na < 1 || nb < 1 || na >= H - 1 || nb >= W - 1 || prev.has(k)) continue;
        if (!(grid[na][nb] === 7 || ([0, 1, 8, 9].includes(grid[na][nb]) && !(deco[na] && deco[na][nb]) && !SECRET_ZONES[zones[na][nb]]))) continue;
        prev.set(k, key(a, b)); q.push([na, nb]);
      }
      if (prev.size > 4000) break;
    }
    return false;
  }
  function addSign(grid, deco, lore, r, c, text) { if (!grid[r] || ![0, 9].includes(grid[r][c])) return; grid[r][c] = 13; deco[r][c] = null; lore[r + ',' + c] = { kind: 'sign', text }; }
  // Plage : un lac, du sable tout autour, des palmiers et des parasols
  function addBeach(grid, zones, deco, lore, W, H) {
    const s = findSpot(grid, zones, deco, W, H, 11, 15); if (!s) return;
    const [r0, c0] = s, cr = r0 + 5, cc = c0 + 7;
    for (let r = r0; r < r0 + 11; r++) for (let c = c0; c < c0 + 15; c++) {
      const e = ((r - cr) / 5.5) ** 2 + ((c - cc) / 7.5) ** 2, lake = ((r - cr + 1) / 3.2) ** 2 + ((c - cc) / 5.2) ** 2;
      if (e > 1) continue;
      zones[r][c] = 'plage';
      if (lake <= 1) { grid[r][c] = 6; deco[r][c] = 'lake'; }
      else { const x = Math.random(); grid[r][c] = x < 0.3 ? 1 : x < 0.38 ? 9 : 0; deco[r][c] = null; }
    }
    [[r0 + 2, c0 + 2], [r0 + 8, c0 + 12], [r0 + 9, c0 + 3], [r0 + 1, c0 + 12]].forEach(([r, c]) => { if (zones[r][c] === 'plage' && grid[r][c] !== 6) { grid[r][c] = 8; deco[r][c] = 'palm'; } });
    [[r0 + 9, c0 + 7], [r0 + 8, c0 + 9]].forEach(([r, c]) => { if (zones[r][c] === 'plage' && grid[r][c] !== 6) { grid[r][c] = 8; deco[r][c] = 'parasol'; } });
    if (linkToRoad(grid, zones, deco, W, H, r0 + 10, cc)) addSign(grid, deco, lore, r0 + 10, cc + 1, 'Plage du Lac. Baignade surveillée par deux Canardisses très sérieux. Les PokePoms d’eau adorent la fin d’après-midi.');
  }
  // Grand lac avec une île, un pont de bois et un phare
  function addLighthouseLake(grid, zones, deco, lore, W, H) {
    const s = findSpot(grid, zones, deco, W, H, 11, 17); if (!s) return;
    const [r0, c0] = s, cr = r0 + 5, cc = c0 + 8;
    for (let r = r0; r < r0 + 11; r++) for (let c = c0; c < c0 + 17; c++) {
      const e = ((r - cr) / 5.5) ** 2 + ((c - cc) / 8.5) ** 2, isle = ((r - cr) / 2.2) ** 2 + ((c - cc) / 3.2) ** 2;
      if (e > 1) continue;
      if (isle <= 1) { zones[r][c] = 'ile_phare'; grid[r][c] = Math.random() < 0.5 ? 1 : 0; deco[r][c] = null; }
      else { grid[r][c] = 6; deco[r][c] = 'lake'; zones[r][c] = null; }
    }
    grid[cr - 1][cc] = 8; deco[cr - 1][cc] = 'lighthouse';
    if (grid[cr][cc + 2] !== undefined) { grid[cr][cc + 1] = 0; zones[cr][cc + 1] = 'ile_phare'; deco[cr][cc + 1] = null; grid[cr][cc + 2] = 34; zones[cr][cc + 2] = null; deco[cr][cc + 2] = 'dock'; }
    grid[cr][cc] = 7; deco[cr][cc] = null; zones[cr][cc] = null;
    // pont : de l'île vers le sud
    for (let r = cr + 1; r <= r0 + 11; r++) { if (grid[r][cc] === 6 || r === r0 + 11) { grid[r][cc] = 7; deco[r][cc] = grid[r][cc] === 7 && r < r0 + 11 ? 'bridge' : null; zones[r][cc] = null; } }
    for (let r = cr + 1; r < r0 + 11; r++) if (deco[r][cc] !== 'bridge' && grid[r][cc] === 7) deco[r][cc] = 'bridge';
    if (linkToRoad(grid, zones, deco, W, H, r0 + 11, cc)) addSign(grid, deco, lore, r0 + 11, cc + 1, 'Phare de l’Étang. Il ne guide plus de bateaux depuis longtemps, mais les PokePoms volants s’y posent pour regarder le coucher de soleil.');
  }
  // Moulin à vent (2 × 2) au bord d'un champ
  function addMill(grid, zones, deco, lore, W, H) {
    const s = findSpot(grid, zones, deco, W, H, 3, 4); if (!s) return;
    const [r0, c0] = s;
    grid[r0][c0 + 1] = 8; deco[r0][c0 + 1] = 'mill'; grid[r0][c0 + 2] = 8; deco[r0][c0 + 2] = 'millX'; grid[r0 + 1][c0 + 1] = 8; deco[r0 + 1][c0 + 1] = 'millX'; grid[r0 + 1][c0 + 2] = 8; deco[r0 + 1][c0 + 2] = 'millX';
    if (linkToRoad(grid, zones, deco, W, H, r0 + 2, c0 + 1)) addSign(grid, deco, lore, r0 + 2, c0 + 3, 'Moulin du vieux Pépin. Il tourne tout seul quand le vent souffle du Mont des Vents. Il paraît qu’il moud du pollen pour les PokePoms plante.');
  }
  // Grande roue (3 × 3) sur une petite place
  function addWheel(grid, zones, deco, lore, W, H) {
    const s = findSpot(grid, zones, deco, W, H, 5, 7); if (!s) return;
    const [r0, c0] = s;
    for (let r = r0; r < r0 + 5; r++) for (let c = c0; c < c0 + 7; c++) { grid[r][c] = 7; deco[r][c] = 'plaza'; }
    for (let r = r0; r < r0 + 3; r++) for (let c = c0 + 2; c < c0 + 5; c++) { grid[r][c] = 8; deco[r][c] = 'wheelX'; }
    deco[r0][c0 + 2] = 'wheel';
    linkToRoad(grid, zones, deco, W, H, r0 + 4, c0 + 3);
    addSign(grid, deco, lore, r0 + 4, c0 + 1, 'La Grande Roue de Pomelopolis. Un tour complet dure exactement une pause café. Du haut, on voit les Toits… et ce qui pousse dessus.');
    if (grid[r0 + 4][c0 + 1] !== 13) { grid[r0 + 4][c0 + 1] = 13; deco[r0 + 4][c0 + 1] = null; lore[(r0 + 4) + ',' + (c0 + 1)] = { kind: 'sign', text: 'La Grande Roue de Pomelopolis. Un tour complet dure exactement une pause café.' }; }
  }
  // Clairière cachée : un anneau d'arbres, une seule entrée par un fourré qu'on peut traverser
  function addHiddenGlade(grid, zones, deco, W, H, zoneId, treeDeco) {
    const s = findSpot(grid, zones, deco, W, H, 6, 8); if (!s) return;
    const [r0, c0] = s, h = 6, w = 8;
    for (let r = r0; r < r0 + h; r++) for (let c = c0; c < c0 + w; c++) {
      const edge = r === r0 || c === c0 || r === r0 + h - 1 || c === c0 + w - 1;
      if (edge) { grid[r][c] = 8; deco[r][c] = treeDeco; zones[r][c] = null; }
      else { grid[r][c] = (r + c) % 4 === 0 ? 9 : 1; deco[r][c] = grid[r][c] === 9 ? 'secretgrassFlower' : 'secretgrass'; zones[r][c] = zoneId; }
    }
    // l'entrée, côté route la plus proche : un fourré qui ressemble aux autres buissons
    const er = r0 + h - 1, ec = c0 + 1 + Math.floor(Math.random() * (w - 2));
    grid[er][ec] = 0; deco[er][ec] = 'thicket'; zones[er][ec] = null;
    if (grid[er + 1] && [6, 8].includes(grid[er + 1][ec])) { grid[er + 1][ec] = 0; deco[er + 1][ec] = null; }
  }

  /* ── Zones aux contours organiques : coins arrondis et bords ondulés (bruit lissé) au lieu de rectangles ── */
  function organicZones(grid, zones, W, H, seed) {
    const boxes = zoneBoxes(zones, H, W);
    const hh = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7 + seed * 17.3) * 43758.5453; return n - Math.floor(n); };
    const vn = (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sm = (q) => q * q * (3 - 2 * q);
      const a = hh(xi, yi), b = hh(xi + 1, yi), c = hh(xi, yi + 1), d = hh(xi + 1, yi + 1);
      return a + (b - a) * sm(fx) + (c - a) * sm(fy) + (a - b - c + d) * sm(fx) * sm(fy);
    };
    for (const [id, b] of Object.entries(boxes)) {
      const cx = (b.c0 + b.c1) / 2, cy = (b.r0 + b.r1) / 2, hx = (b.c1 - b.c0) / 2, hy = (b.r1 - b.r0) / 2, R = Math.min(6, Math.min(hx, hy) * 0.65);
      for (let r = b.r0; r < b.r1; r++) for (let c = b.c0; c < b.c1; c++) {
        if (zones[r][c] !== id || ![0, 1, 6, 8, 9, 13, 14].includes(grid[r][c])) continue;
        const qx = Math.abs(c + 0.5 - cx) - (hx - R), qy = Math.abs(r + 0.5 - cy) - (hy - R);
        const sd = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - R;
        const n = vn(c / 4.5, r / 4.5) + 0.5 * vn(c / 2 + 9, r / 2 + 9) - 0.75;
        if (-sd + n * 4.4 < 1.4) { zones[r][c] = null; if (grid[r][c] === 13 || grid[r][c] === 14) continue; const x = Math.random(); grid[r][c] = x < 0.08 ? 8 : x < 0.14 ? 9 : 0; } // un panneau ou un PNJ reste, mais sur l'herbe de la campagne
      }
    }
  }
  /* ── Lieux spéciaux des cartes agrandies : Pension, Salle des échanges, Tour de combat, parc, marché ── */
  const OPEN_GROUND = [0, 1, 6, 8, 9];
  function carvePath(grid, zones, r, c) { if (grid[r] && OPEN_GROUND.includes(grid[r][c])) { grid[r][c] = 7; zones[r][c] = null; } }
  // bâtiment 3 × 3, porte en bas au milieu, chemin jusqu'à la route la plus proche
  function addPlace(grid, zones, W, H, r0, c0, doorCell) {
    for (let dr = -1; dr <= 3; dr++) for (let dc = -1; dc <= 3; dc++) { const r = r0 + dr, c = c0 + dc; if (grid[r] && [1, 6, 8, 9].includes(grid[r][c])) { grid[r][c] = 0; zones[r][c] = null; } }
    for (let dr = 0; dr < 3; dr++) for (let dc = 0; dc < 3; dc++) { grid[r0 + dr][c0 + dc] = 2; zones[r0 + dr][c0 + dc] = null; }
    const dr0 = r0 + 2, dc0 = c0 + 1; grid[dr0][dc0] = doorCell;
    let r = dr0 + 1; carvePath(grid, zones, r, dc0);
    for (let k = 1; k < 16; k++) {
      for (const sgn of [-1, 1]) {
        const c = dc0 + sgn * k;
        if (grid[r] && grid[r][c] === 7) { for (let j = 1; j < k; j++) carvePath(grid, zones, r, dc0 + sgn * j); return; }
      }
      if (grid[r + k] && grid[r + k][dc0] === 7) { for (let j = 1; j < k; j++) carvePath(grid, zones, r + j, dc0); return; }
    }
  }
  // place pavée (parc ou marché) : dalles, et les objets posés dessus
  function addPlaza(grid, zones, pre, r0, c0, rows, cols, kind) {
    for (let r = r0; r < r0 + rows; r++) for (let c = c0; c < c0 + cols; c++) { if (!grid[r] || [2, 3, 4, 5, 10, 11, 12, 15, 27, 28, 29].includes(grid[r][c])) continue; grid[r][c] = 7; zones[r][c] = null; pre[r][c] = 'plaza'; }
    const put = (r, c, d) => { grid[r][c] = 8; pre[r][c] = d; };
    const mr = r0 + Math.floor(rows / 2) - 1, mc = c0 + Math.floor(cols / 2) - 1;
    if (kind === 'parc') {
      put(mr, mc, 'fountain'); put(mr, mc + 1, 'fountainX'); put(mr + 1, mc, 'fountainX'); put(mr + 1, mc + 1, 'fountainX');
      [[r0, c0], [r0, c0 + cols - 1], [r0 + rows - 1, c0], [r0 + rows - 1, c0 + cols - 1]].forEach(([r, c]) => put(r, c, 'bed'));
      [[mr - 1, mc - 2], [mr + 2, mc + 3]].forEach(([r, c]) => put(r, c, 'bench'));
    } else {
      for (let c = c0 + 1; c < c0 + cols - 1; c += 2) { put(r0 + 1, c, 'stall'); if (rows > 4) put(r0 + rows - 2, c, 'stall'); }
    }
  }

  const STORY_DICT = { r1: {}, r2: {}, r4: {} };
  const _buildR1 = pmBuildMap, _buildR2 = pmBuildMapR2;
  /* ═════════════════════════════════════════════════════════════════
     CARTES FIGÉES — les cartes ne sont plus recalculées à chaque version du code.
     legacy/pommon-maps.js contient une photo de toutes les cartes (window.PM_MAPS, version PM_MAPS.v).
     Si elle est là, on la charge telle quelle ; sinon on génère (mode développement).
     Pour changer une carte : modifier le générateur, régénérer la photo (scripts/freeze-maps.cjs)
     et augmenter PM_MAPS.v. Les progrès liés aux positions (dresseurs battus, objets trouvés,
     passages ouverts, quêtes) repartent alors à zéro pour les joueurs, une fois, avec un message.
     ═════════════════════════════════════════════════════════════════ */
  const enc2 = (rows, pal) => rows.map((row) => row.map((v) => { if (v == null) return '0'; let i = pal.indexOf(v); if (i < 0) { pal.push(v); i = pal.length - 1; } return String.fromCharCode(49 + i); }).join(''));
  const dec2 = (rows, pal) => rows.map((row) => Array.from(row).map((ch) => (ch === '0' ? null : pal[ch.charCodeAt(0) - 49])));
  const encG = (rows) => rows.map((row) => row.map((v) => String.fromCharCode(48 + v)).join(''));
  const decG = (rows) => rows.map((row) => Array.from(row).map((ch) => ch.charCodeAt(0) - 48));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  function packMap(grid, zones, deco, extra) { const zp = [], dp = []; return Object.assign({ g: encG(grid), z: enc2(zones, zp), zp, d: enc2(deco, dp), dp }, clone(extra)); }
  const FROZEN = () => (window.PM_MAPS && window.PM_MAPS.maps) || null;
  function frozen(id) { const F = FROZEN(); return F && F[id] ? F[id] : null; }
  window.pmS4ExportMaps = function () {
    pmBuildMap(); pmBuildMapR2(); r3Data(); r4Data(); Object.keys(DUNGEONS).forEach((id) => dgData(id));
    const life = (m) => ({ houses: MAPX[m].houses, buildings: MAPX[m].buildings, life: MAPX[m].life });
    return {
      r1: packMap(_pmMapGrid, _pmMapZoneGrid, MAPX.r1.deco, Object.assign({ lore: _pmLoreR1, story: STORY_DICT.r1, entry: DG_ENTRY.r1 || null }, life('r1'))),
      r2: packMap(_pmMapR2Grid, _pmMapR2ZoneGrid, MAPX.r2.deco, Object.assign({ lore: _pmLoreR2, story: STORY_DICT.r2, entry: DG_ENTRY.r2 || null }, life('r2'))),
      r3: packMap(R3.grid, R3.zones, R3.deco, Object.assign({ lore: R3.lore, story: R3.story, tower: R3.tower, tracks: R3.tracks }, life('r3'))),
      r4: packMap(R4.grid, R4.zones, R4.deco, Object.assign({ lore: R4.lore, story: STORY_DICT.r4 }, life('r4'))),
      dg_grotte: packMap(DG.dg_grotte.grid, DG.dg_grotte.zones, DG.dg_grotte.deco, life('dg_grotte')),
      dg_mines: packMap(DG.dg_mines.grid, DG.dg_mines.zones, DG.dg_mines.deco, life('dg_mines')),
    };
  };
  function unpack(F) { return { grid: decG(F.g), zones: dec2(F.z, F.zp), deco: dec2(F.d, F.dp) }; }
  function mapxFrom(F, deco) { return { deco, houses: clone(F.houses), buildings: clone(F.buildings), life: clone(F.life) }; }
  // Aucune porte cachée : les bâtiments peints sont plus hauts que leur emprise. Au chargement (même résultat pour tous),
  // on déplace une maison qui en masque une autre, puis on retire les arbres plantés devant une porte.
  // h.k0 garde la position d'origine : les habitants et leurs quêtes ne changent pas.
  const TALL = { centre: 0.91, combat: 1.03, dojo: 0.9, echanges: 0.99, gym: 1.04, house: 1.12, immeuble: 1.31, ligue: 0.91, pension: 1, shop: 0.96, tower: 1.75 };
  const bRect = (b) => { const w = (b.c1 - b.c0) * 16, W = w * (b.kind === 'tower' ? 1.08 : 1.2), cx = b.c0 * 16 + w / 2 + (b.kind === 'immeuble' ? 4 : 0), y = b.r1 * 16 + 1.5; return [cx - W / 2, y - W * (TALL[b.kind] || 1), cx + W / 2, y]; };
  const lap = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
  function hides(b, z, max) { // z (un objet dessiné devant b) cache-t-il sa porte, le pas de la porte ou trop de façade ?
    const R = bRect(b), [r, c] = b.door || [b.r1 - 1, (b.c0 + b.c1) >> 1];
    return lap([c * 16 + 1, r * 16 - 6, c * 16 + 15, r * 16 + 16], z) > 12 || lap([c * 16 - 1, r * 16 + 8, c * 16 + 17, r * 16 + 30], z) > 60 || lap(R, z) > max * (R[2] - R[0]) * (R[3] - R[1]);
  }
  function openFronts(grid, zones, deco, X, lore, story) {
    const H = grid.length, W = grid[0].length, all = () => [...X.houses, ...X.buildings], taken = new Set([...Object.keys(lore || {}), ...Object.keys(story || {})]);
    ['trainers', 'hidden', 'walkers'].forEach((k) => ((X.life && X.life[k]) || []).forEach((q) => taken.add(q.r + ',' + q.c)));
    const clash = (h) => all().some((o) => o !== h && ((o.r1 > h.r1 && hides(h, bRect(o), 0.12)) || (h.r1 > o.r1 && hides(o, bRect(h), 0.12))));
    const TREES = new Set(['oak', 'pine', 'bigtree', 'snowpine', 'deadtree', 'platane']);
    const isTree = (r, c) => grid[r][c] === 8 && (!deco[r][c] || TREES.has(deco[r][c]));
    X.houses.forEach((h) => {
      if (!clash(h)) return;
      const hh = h.r1 - h.r0, w = h.c1 - h.c0, dc = h.door[1] - h.c0, old = [h.r0, h.c0], spots = [];
      const free = (r, c) => {
        let road = false;
        for (let a = -2; a < hh + 2; a++) for (let b = -2; b < w + 2; b++) {
          const rr = r + a, cc = c + b, edge = a < -1 || b < -1 || a > hh || b > w; if (rr < 1 || cc < 1 || rr >= H - 1 || cc >= W - 1) return false;
          if (grid[rr][cc] === 7) road = true; if (edge) continue;
          if (zones[rr][cc] || taken.has(rr + ',' + cc) || !([0, 1, 9].includes(grid[rr][cc]) || isTree(rr, cc)) || (deco[rr][cc] && !TREES.has(deco[rr][cc]))) return false;
        }
        return road;
      };
      for (let r = 2; r < H - 4; r++) for (let c = 2; c < W - w - 2; c++) spots.push([Math.hypot(r - old[0], c - old[1]), r, c]);
      spots.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
      const put = (r, c) => Object.assign(h, { r0: r, r1: r + hh, c0: c, c1: c + w, door: [r + hh - 1, c + dc] });
      const spot = spots.find(([d, r, c]) => { if (!free(r, c)) return false; put(r, c); const ok = !clash(h); put(old[0], old[1]); return ok; });
      if (!spot) return;
      for (let a = 0; a < hh; a++) for (let b = 0; b < w; b++) { grid[old[0] + a][old[1] + b] = 0; deco[old[0] + a][old[1] + b] = null; }
      h.k0 = old.join(','); put(spot[1], spot[2]);
      for (let a = 0; a < hh; a++) for (let b = 0; b < w; b++) { grid[h.r0 + a][h.c0 + b] = 8; deco[h.r0 + a][h.c0 + b] = 'bldg'; }
      grid[h.door[0]][h.door[1]] = 30; grid[h.r1][h.door[1]] = 7; deco[h.r1][h.door[1]] = null;
    });
    all().forEach((b) => { for (let r = b.r1; r < Math.min(H - 1, b.r1 + 4); r++) for (let c = Math.max(1, b.c0 - 2); c < Math.min(W - 1, b.c1 + 2); c++) {
      if (isTree(r, c) && hides(b, [c * 16 - 14, r * 16 - 38, c * 16 + 30, r * 16], 0.14)) { grid[r][c] = 0; deco[r][c] = null; }
    } });
    return X;
  }
  // une seule fois par joueur et par version : remise à zéro des progrès liés aux positions
  function checkMapVersion(p) {
    const V = window.PM_MAPS && window.PM_MAPS.v; if (!V || !p) return;
    p.s4 = p.s4 || {};
    if (p.s4.mapv && p.s4.mapv !== V) {
      ['beaten', 'found', 'cleared', 'quests'].forEach((k) => { p.s4[k] = {}; });
      setTimeout(() => toast('Les cartes ont changé : dresseurs, objets cachés et quêtes des habitants sont de retour.'), 600);
    }
    if (p.s4.mapv !== V) { p.s4.mapv = V; pmSavePlayer(p); }
  }

  pmBuildMap = function () {
    const F = frozen('r1');
    if (F) { const U = unpack(F); _pmMapGrid = U.grid; _pmMapZoneGrid = U.zones; _pmLoreR1 = clone(F.lore); STORY_DICT.r1 = clone(F.story); if (F.entry) DG_ENTRY.r1 = clone(F.entry); MAPX.r1 = mapxFrom(F, U.deco); openFronts(_pmMapGrid, _pmMapZoneGrid, U.deco, MAPX.r1, _pmLoreR1, STORY_DICT.r1); lateStory('r1', U.grid, U.zones, STORY_DICT.r1, U.deco); return; }
    seeded(1101, () => {
      _buildR1();
      const W = PM_MAP_FULL_W, H = PM_MAP_FULL_H, cx = Math.floor(W / 2), cy = Math.floor(H / 2);
      organicZones(_pmMapGrid, _pmMapZoneGrid, W, H, 11);
      addPlace(_pmMapGrid, _pmMapZoneGrid, W, H, cy + 4, cx + 3, 27); // Pension
      addPlace(_pmMapGrid, _pmMapZoneGrid, W, H, cy + 4, cx - 6, 29); // Salle des échanges
      const pre = _pmMapGrid.map((row) => row.map(() => null));
      addPlaza(_pmMapGrid, _pmMapZoneGrid, pre, cy + 10, cx - 4, 6, 10, 'parc');
      addBeach(_pmMapGrid, _pmMapZoneGrid, pre, _pmLoreR1, W, H);
      addMill(_pmMapGrid, _pmMapZoneGrid, pre, _pmLoreR1, W, H);
      addHiddenGlade(_pmMapGrid, _pmMapZoneGrid, pre, W, H, 'lucioles', 'oak');
      addDungeonEntry(_pmMapGrid, _pmMapZoneGrid, pre, W, H, 'r1');
      carvePocket(_pmMapGrid, _pmMapZoneGrid, pre, W, H, 'elementaire', 'clairiere', 22, 'hedge', 'secretgrass');
      const deco = decorateZonesV2('r1', _pmMapGrid, _pmMapZoneGrid, W, H, pre);
      const houses = decorateCountryside('r1', _pmMapGrid, _pmMapZoneGrid, W, H, deco);
      STORY_DICT.r1 = {};
      placeStory('r1', _pmMapGrid, _pmMapZoneGrid, W, H, STORY_DICT.r1);
      clearDoors(_pmMapGrid, deco, W, H);
      MAPX.r1 = { deco, houses, buildings: findBuildings(_pmMapGrid, W, H), life: placeLife('r1', _pmMapGrid, _pmMapZoneGrid, deco, W, H) };
    });
  };
  pmBuildMapR2 = function () {
    const F = frozen('r2');
    if (F) { const U = unpack(F); _pmMapR2Grid = U.grid; _pmMapR2ZoneGrid = U.zones; _pmLoreR2 = clone(F.lore); STORY_DICT.r2 = clone(F.story); if (F.entry) DG_ENTRY.r2 = clone(F.entry); MAPX.r2 = mapxFrom(F, U.deco); openFronts(_pmMapR2Grid, _pmMapR2ZoneGrid, U.deco, MAPX.r2, _pmLoreR2, STORY_DICT.r2); lateStory('r2', U.grid, U.zones, STORY_DICT.r2, U.deco); return; }
    seeded(2202, buildR2v2);
  };
  function buildR2v2() {
    _buildR2();
    const g = _pmMapR2Grid, W = PM_MAP_R2_W, H = PM_MAP_R2_H, cy = Math.floor(H / 2), rc = Math.floor((2 * W) / 3);
    // Route et passage vers la Région 3, au bord est
    for (let c = rc; c < W - 1; c++) { if ([0, 8, 9, 1, 6].includes(g[cy][c])) g[cy][c] = 7; if ([0, 8, 9, 1, 6].includes(g[cy + 1][c])) g[cy + 1][c] = 7; _pmMapR2ZoneGrid[cy][c] = null; _pmMapR2ZoneGrid[cy + 1][c] = null; }
    g[cy][W - 2] = 16; g[cy + 1][W - 2] = 16;
    // Arène des Terres de PomStud (la S3 n'avait pas de porte vers ses arènes R2)
    const ax = Math.floor(W / 2) - 5;
    for (let dr = 0; dr <= 2; dr++) for (let dc = -1; dc <= 1; dc++) g[cy - 1 + dr][ax + dc] = 2;
    g[cy + 1][ax] = 3;
    for (let dc = -2; dc <= 2; dc++) if ([0, 8, 9].includes(g[cy + 2][ax + dc])) g[cy + 2][ax + dc] = 7;
    organicZones(g, _pmMapR2ZoneGrid, W, H, 22);
    const lc = Math.floor(W / 3);
    addPlace(g, _pmMapR2ZoneGrid, W, H, cy - 1, lc + 4, 28); // Tour de combat
    const pre = g.map((row) => row.map(() => null));
    addPlaza(g, _pmMapR2ZoneGrid, pre, cy + 4, Math.floor(W / 2) + 4, 5, 9, 'marche');
    addLighthouseLake(g, _pmMapR2ZoneGrid, pre, _pmLoreR2, W, H);
    addHiddenGlade(g, _pmMapR2ZoneGrid, pre, W, H, 'source', 'bigtree');
    addDungeonEntry(g, _pmMapR2ZoneGrid, pre, W, H, 'r2');
    carvePocket(g, _pmMapR2ZoneGrid, pre, W, H, 'mines_orichal', 'grotte_cristal', 21, 'rockwall', 'crystalgrass');
    const deco = decorateZonesV2('r2', g, _pmMapR2ZoneGrid, W, H, pre);
    const houses = decorateCountryside('r2', g, _pmMapR2ZoneGrid, W, H, deco);
    STORY_DICT.r2 = {};
    placeStory('r2', g, _pmMapR2ZoneGrid, W, H, STORY_DICT.r2);
    clearDoors(g, deco, W, H);
    MAPX.r2 = { deco, houses, buildings: findBuildings(g, W, H), life: placeLife('r2', g, _pmMapR2ZoneGrid, deco, W, H) };
  }
  const storyDictFor = (mapId) => (mapId === 'r3' ? (R3 ? R3.story : {}) : STORY_DICT[mapId] || {});

  // ── Dialogues avec suite ──
  let afterDialog = null;
  const _closeLore = pmCloseLoreDialog;
  pmCloseLoreDialog = function () {
    _closeLore();
    const fn = afterDialog; afterDialog = null;
    if (fn) setTimeout(fn, 60);
  };
  function say(name, pages, then) {
    afterDialog = then || null;
    pmShowLoreDialog({ kind: 'pnj', pnjLabel: name, pages: pages.slice() });
  }

  function talkTo(npcId) {
    const npc = NPCS[npcId];
    const step = currentStep();
    const st = story();
    if (step && step.npc === npcId) {
      if (step.kind === 'talk') return say(npc.name, step.pages, () => completeStep(step.id));
      if (step.kind === 'battle') return say(npc.name, step.pre, () => startStoryBattle(step, npc.name));
    }
    // Pas (ou plus) son tour
    const mySteps = STEPS.filter((s) => s.npc === npcId);
    const doneAll = mySteps.length && mySteps.every((s) => st.done.includes(s.id));
    const lines = doneAll
      ? (npc.look === 'grunt' || npc.look === 'admin' ? ['Je n’ai plus rien à te dire. Je réfléchis à ma reconversion.'] : npc.look === 'rival' ? ['On se recroisera. Entraîne-toi en attendant.'] : ['Merci encore. Continue comme ça.'])
      : [step ? `Pas maintenant. ${step.goal}` : 'Les couleurs sont revenues. Profite.'];
    say(npc.name, lines);
  }

  /* ── Combats de dresseurs (mode 'story') ── */
  function startStoryBattle(step, trainerName) {
    const player = pmGetPlayer();
    const team = pmGetTeam(player);
    if (!team.length) return;
    const keepHp = step.kind !== 'raid' && step.kind !== 'tower'; // raid et Tour : équipe toujours au complet
    const teamFighters = keepHp ? pmTeamFighters(team) : team.map((inst) => pmCreateFighter(inst, 1.0));
    const first0 = teamFighters.findIndex((f) => !f.ko);
    if (first0 < 0) { pmGoTo('home'); return; }
    step.team.forEach(([id]) => markSeen(id));
    const queue = step.team.map(([id, lvl]) => pmCreateFighter(pmCreatePokePomInstance(id, lvl), step.kind === 'boss' ? 1.15 : 1.05));
    const first = queue.shift();
    if (step.kind === 'raid') { first.hp = first.maxHp = RAID_HP; }
    _pmBattleState = {
      mode: 'story', keepHp, step, trainerName, oppQueue: queue, oppTotal: step.team.length,
      team, teamFighters, currentTeamIdx: first0, playerInstance: team[first0], playerFighter: teamFighters[first0], opponentFighter: first,
      log: [`${trainerName} te défie !`, `${trainerName} envoie ${first.name} (Niv ${first.level}).`, `Tu envoies ${teamFighters[first0].name} !`],
      turn: 0, playerSide: { traps: 0 }, opponentSide: { traps: 0 }, finished: false, ended: false,
    };
    pmApplyTalentOnSwitchIn(teamFighters[first0], first).forEach((ev) => _pmBattleState.log.push(pmEventToText(ev)));
    pmApplyTalentOnSwitchIn(first, teamFighters[first0]).forEach((ev) => _pmBattleState.log.push(pmEventToText(ev)));
    pmStopMap();
    _pmView = 'battle';
    pmRenderPage();
  }
  const _handleEnd = pmHandleBattleEnd;
  pmHandleBattleEnd = function () {
    const bs = _pmBattleState;
    if (!bs || bs.mode !== 'story') return _handleEnd();
    const p = bs.playerFighter, o = bs.opponentFighter, player = pmGetPlayer();
    if (o.ko) {
      const xp = pmGainXPTeam(player, bs.playerInstance, PM_XP_GAIN.gym);
      if (xp.primary.leveledUp) bs.log.push(`${p.name} monte au niveau ${bs.playerInstance.level} !`);
      if (xp.primary.evolved) bs.pendingEvolution = { oldId: xp.primary.oldId, newId: xp.primary.newId };
      xp.secondary.forEach((s) => { if (s.leveledUp) bs.log.push(`${s.name} (équipe) monte au niveau ${s.instance.level} !`); });
      (bs.team || []).forEach((inst) => pmUpdateInstance(player, inst));
      if (bs.oppQueue.length) {
        const next = bs.oppQueue.shift();
        bs.opponentFighter = next;
        bs.opponentSide = { traps: 0 };
        bs.log.push(`${bs.trainerName} envoie ${next.name} (Niv ${next.level}).`);
        pmApplyTalentOnSwitchIn(next, bs.playerFighter).forEach((ev) => bs.log.push(pmEventToText(ev)));
        return;
      }
      player.totalBattlesWon = (player.totalBattlesWon || 0) + 1;
      bs.log.push(`<strong>${bs.trainerName} est battu !</strong>`);
      sfx('win');
      bs.won = true; bs.ended = true;
      pmSavePlayer(player); pmSaveNow();
    } else if (p.ko) {
      const hasOther = bs.teamFighters && bs.teamFighters.some((f, i) => !f.ko && i !== bs.currentTeamIdx);
      if (hasOther) { bs.forcedSwitch = true; return; }
      bs.log.push('<strong>Toute ton équipe est K.O.</strong> On te ramène au Centre PokePom.');
      bs.ended = true;
    }
  };
  const _hbeS4 = pmHandleBattleEnd;
  pmHandleBattleEnd = function () {
    const bs = _pmBattleState;
    const r = _hbeS4.apply(this, arguments);
    try {
      pmKeepHp(bs); if (bs && bs.ended && bs.keepHp) { pmSavePlayer(pmGetPlayer()); pmSaveNow(); }
      if (bs && bs.mode === 'wild' && bs.opponentFighter && bs.opponentFighter.ko && !bs._chalWin) { bs._chalWin = true; bumpChallenge('win', 1); }
      if (bs && bs.mode === 'story' && bs.step) {
        if (bs.step.kind === 'raid' && bs.ended) raidSend(bs);
        if (bs.step.kind === 'tower' && bs.ended && !bs._towerDone) { bs._towerDone = true; if (bs.won) towerWin(bs.step); else towerLose(); }
        if (bs.step.kind === 'trainer' && bs.won && !bs._chalT) { bs._chalT = true; bumpChallenge('trainer', 1); }
      }
    } catch (e) {}
    return r;
  };
  const _renderEnd = pmRenderBattleEnd;
  pmRenderBattleEnd = function (bs) {
    if (bs.mode !== 'story') return _renderEnd(bs);
    const kind = bs.step && bs.step.kind;
    if (kind === 'raid') {
      const dmg = Math.max(0, Math.round(RAID_HP - Math.max(0, bs.opponentFighter.hp)));
      return `<div class="pm-result-screen"><div class="pm-result-title ${bs.won ? 'win' : 'lose'}">${bs.won ? 'Phase brisée !' : 'Le boss tient bon'}</div><div>Tu as infligé <b>${dmg.toLocaleString('fr-FR')}</b> dégâts à la barre commune.</div><button class="btn-primary" onclick="pmGoTo('home').then(() => setTimeout(pmS4Raid, 300))">Voir le raid</button></div>`;
    }
    if (kind === 'tower') {
      const f = bs.step.floor;
      return bs.won
        ? `<div class="pm-result-screen"><div class="pm-result-title win">Étage ${f} gagné !</div><div>+${Math.min(600, 60 + f * 30)} Pomels</div><button class="btn-primary" onclick="pmGoTo('home').then(() => setTimeout(pmS4Tower, 300))">Continuer la montée</button></div>`
        : `<div class="pm-result-screen"><div class="pm-result-title lose">Fin de la montée</div><div>Tu t’arrêtes à l’étage ${f - 1}. Record : ${towerState().best}.</div><button class="btn-primary" onclick="pmGoTo('home')">Retour à la carte</button></div>`;
    }
    const tr = kind === 'trainer';
    return bs.won
      ? `<div class="pm-result-screen"><div class="pm-result-title win">Victoire !</div><div>${bs.trainerName} est battu.${tr ? ` +${trainerPrize(bs.step)} Pomels` : ''}</div><button class="btn-primary" onclick="pmS4StoryWin()">${tr ? 'Retour à la carte' : 'Continuer l’histoire'}</button></div>`
      : `<div class="pm-result-screen"><div class="pm-result-title lose">Défaite…</div><div>Ton équipe a besoin de repos : on te ramène au Centre PokePom.</div><button class="btn-primary" onclick="pmGoTo('home')">Retour à la carte</button></div>`;
  };
  const trainerPrize = (step) => ({ r1: 150, r2: 250, r3: 350, r4: 450, dg_grotte: 250, dg_mines: 350 }[step.mapId] || 150);
  window.pmS4StoryWin = function () {
    const bs = _pmBattleState;
    const step = bs && bs.step;
    if (step && step.kind === 'trainer') {
      const st = s4(); st.beaten = st.beaten || {};
      if (!bs.paid) {
        bs.paid = true;
        (st.beaten[step.mapId] = st.beaten[step.mapId] || []).push(step.trainer.id);
        pmSavePlayer(pmGetPlayer()); pmSaveNow();
        reward(trainerPrize(step), 'Combat de dresseur');
      }
      pmGoTo('home');
      return;
    }
    pmGoTo('home').then(() => {
      if (!step) return;
      if (step.kind === 'boss') return say('Directeur Grisaille', step.win, () => { completeStep(step.id); setTimeout(() => window.pmS4Epilogue(), 300); });
      say(bs.trainerName, step.win, () => completeStep(step.id));
    });
  };
  window.pmS4Epilogue = function () {
    const step = currentStep();
    if (step && step.kind === 'epilogue') say('Sommet de la Tour', step.pages, () => { completeStep(step.id); pmGoTo('collection'); });
  };
  const _renderBattle = pmRenderBattle;
  pmRenderBattle = function (page, player) {
    _renderBattle(page, player);
    try { pmKeepHp(_pmBattleState); netBusy(); } catch (e) {}
    const bs = _pmBattleState;
    if (bs && bs.mode === 'story') {
      const t = page.querySelector('.pm-title');
      const left = bs.oppQueue.length + (bs.opponentFighter.ko ? 0 : 1);
      if (t) t.innerHTML = `⚔ ${bs.trainerName}`;
      const head = page.querySelector('.pm-header > div');
      if (head && !head.querySelector('.pm-sub')) head.insertAdjacentHTML('beforeend', `<div class="pm-sub">${({ trainer: 'Combat de dresseur', tower: 'Tour de combat', raid: 'Raid de la semaine · ' + Math.max(0, Math.round(bs.opponentFighter.hp)) + ' PV dans cette phase' })[bs.step && bs.step.kind] || 'Combat de l’histoire'} · ${left} PokePom${left > 1 ? 's' : ''} restant${left > 1 ? 's' : ''} chez l’adversaire</div>`);
    }
  };

  /* ─────────────────────────────────────────────────────────────────────────
     5. BRANCHEMENT SUR LA CARTE
     ───────────────────────────────────────────────────────────────────────── */
  const _activeMap = pmGetActiveMapData;
  pmGetActiveMapData = function () {
    const M = _pmCurrentMap === 'r3' ? r3Data() : _pmCurrentMap === 'r4' ? r4Data() : DUNGEONS[_pmCurrentMap] ? dgData(_pmCurrentMap) : _activeMap();
    const orig = M.encounter;
    return { ...M, encounter: (z) => { const inst = maybeShiny(boostedPick(secretEncounter(z, orig), z, M.mapId)); if (inst) markSeen(inst.pokepomId); return inst; } };
  };
  const _filter = pmFilterCandidatesForMap;
  pmFilterCandidatesForMap = function (cands, mapId) {
    if (mapId === 'r3') return cands.filter((id) => PM_DEX[id].region === 3 && !PM_DEX[id].isEvolution && !PM_DEX[id].legendary && !PM_DEX[id].secret);
    if (mapId === 'r4') return cands.filter((id) => !PM_DEX[id].legendary && !PM_DEX[id].secret && !PM_DEX[id].mythic);
    return _filter(cands, mapId).filter((id) => PM_DEX[id].region !== 3 && PM_DEX[id].region !== 4 && !PM_DEX[id].secret);
  };
  const _league = pmGenerateLeagueOpponent;
  pmGenerateLeagueOpponent = function (round) {
    for (let i = 0; i < 8; i++) { const o = _league(round); if (!PM_DEX[o.pokepomId].mythic && PM_DEX[o.pokepomId].region !== 3 && PM_DEX[o.pokepomId].region !== 4 && !PM_DEX[o.pokepomId].secret) return o; }
    return pmCreatePokePomInstance('pomalis', Math.min(PM_R1_WILD_LEVEL_CAP, 4 + round));
  };
  const _getLore = pmGetLoreAt;
  pmGetLoreAt = function (r, c) { if (_pmCurrentMap === 'r4') return (R4 && R4.lore[r + ',' + c]) || null; return _pmCurrentMap === 'r3' ? (R3 && R3.lore[r + ',' + c]) || null : _getLore(r, c); };

  const r3Unlocked = () => !!window.PM_TEST_ALL || (FEAT().r3 && story().done.includes('2g'));
  function goR3() {
    if (!r3Unlocked()) {
      const why = !FEAT().r3 ? 'Le passage est scellé. De l’autre côté, on entend des trains… Quelque chose se prépare à l’est. Reviens plus tard.' : 'Le passage est gardé. Termine le chapitre 2 de l’histoire (Les Terres de PomStud) pour qu’on te laisse passer.';
      say('Passage vers l’est', [why], () => pmStartMap());
      return;
    }
    _pmCurrentMap = 'r3';
    pmGetPlayer().currentMap = 'r3';
    r3Data();
    _pmMapPlayer = { r: Math.floor(R3_H / 2), c: 3 };
    pmSaveNow();
    pmGoTo('home');
  }
  function backToR2() {
    _pmCurrentMap = 'r2';
    pmGetPlayer().currentMap = 'r2';
    _activeMap();
    _pmMapPlayer = { r: Math.floor(PM_MAP_R2_H / 2), c: PM_MAP_R2_W - 4 };
    pmSaveNow();
    pmGoTo('home');
  }

  const _tryMove = pmMapTryMove;
  pmMapTryMove = function (dr, dc) {
    if (window.PM_LOCK && Date.now() - window.PM_LOCK < 15000) return; // un dresseur arrive : on ne bouge plus
    const M = pmGetActiveMapData();
    const nr = _pmMapPlayer.r + dr, nc = _pmMapPlayer.c + dc;
    if (nr < 0 || nr >= M.H || nc < 0 || nc >= M.W) return;
    const cell = M.grid[nr][nc];
    if (cell === 26) {
      const now = Date.now();
      if (now - _pmMapLastStep < PM_STEP_COOLDOWN) return;
      _pmMapLastStep = now;
      const X = MAPX[M.mapId], t = X && X.life && X.life.trainers.find((x) => x.r === nr && x.c === nc);
      if (t) challenge(t, M);
      return;
    }
    if (GATES[cell]) {
      const now = Date.now();
      if (now - _pmMapLastStep < PM_STEP_COOLDOWN) return;
      _pmMapLastStep = now;
      tryGate(M, nr, nc, cell); return;
    }
    { const Xw = MAPX[M.mapId]; if (Xw && Xw.life && Xw.life.walkers.some((w) => w.r === nr && w.c === nc)) { window.PM_FACE = dr < 0 ? 0 : dr > 0 ? 1 : dc < 0 ? 2 : 3; return; } } // un passant devant : on ne lui marche pas dessus
    if ([34, 35, 36, 37].includes(cell)) {
      const now = Date.now();
      if (now - _pmMapLastStep < PM_STEP_COOLDOWN) return;
      _pmMapLastStep = now;
      if (cell === 36) { if (DUNGEONS[M.mapId]) leaveDungeon(); else { const E = DG_ENTRY[M.mapId]; if (E) enterDungeon(E.id, { r: nr, c: nc }); } return; }
      if (cell === 37) { openChest(M.mapId); return; }
      if (cell === 34) {
        if (!r4Unlocked()) { say('Ponton du phare', ['Un ferry attend, amarré. Sa capitaine n’est pas là… Elle doit se promener sur l’île.']); return; }
        say('Capitaine Clémentine', ['En route pour l’Archipel des Agrumes ! Accroche-toi, ça tangue.'], () => { const p = pmGetPlayer(); p.currentMap = 'r4'; pmStopMap(); _pmCurrentMap = 'r4'; r4Data(); _pmMapPlayer = { r: 38, c: 40 }; window.PM_TW = null; pmSaveNow(); pmGoTo('home'); });
        return;
      }
      if (cell === 35) {
        say('Capitaine Clémentine', ['Retour vers les Terres de PomStud ? On lève l’ancre !'], () => { const p = pmGetPlayer(); p.currentMap = 'r2'; pmStopMap(); _pmCurrentMap = 'r2'; const M2 = pmGetActiveMapData(); let pos = null; for (let r = 0; r < M2.H && !pos; r++) for (let c = 0; c < M2.W; c++) if (M2.grid[r][c] === 34) { pos = { r, c: c - 1 }; break; } _pmMapPlayer = pos || { r: Math.floor(PM_MAP_R2_H / 2), c: 3 }; window.PM_TW = null; pmSaveNow(); pmGoTo('home'); });
        return;
      }
    }
    if (cell === 30) {
      const now = Date.now();
      if (now - _pmMapLastStep < PM_STEP_COOLDOWN) return;
      _pmMapLastStep = now;
      const X = MAPX[M.mapId], h = X && X.houses.find((q) => q.door && q.door[0] === nr && q.door[1] === nc);
      if (h && window.pmEnterHouse) window.pmEnterHouse(M.mapId, h);
      return;
    }
    if ([27, 28, 29].includes(cell)) {
      const now = Date.now();
      if (now - _pmMapLastStep < PM_STEP_COOLDOWN) return;
      _pmMapLastStep = now;
      if (window.pmEnterPlace) window.pmEnterPlace({ 27: 'pension', 28: 'tower', 29: 'trades' }[cell]);
      return;
    }
    if ([16, 17, 18, 20].includes(cell)) {
      const now = Date.now();
      if (now - _pmMapLastStep < PM_STEP_COOLDOWN) return;
      _pmMapLastStep = now;
      if (cell === 16) { pmStopMap(); goR3(); return; }
      if (cell === 17) { pmStopMap(); backToR2(); return; }
      if (cell === 18) {
        const step = currentStep();
        if (step && step.kind === 'boss') { say('Tour Grisaille', step.pre, () => startStoryBattle(step, 'Directeur Grisaille')); return; }
        if (step && step.kind === 'epilogue') { window.pmS4Epilogue(); return; }
        say('Tour Grisaille', [story().done.includes('3e') ? 'La tour est vide. Quelqu’un a laissé un mot : « Parti planter des citronniers. »' : 'Un vigile en gris : « Sans rendez-vous, on ne passe pas. Revenez quand vous aurez de vraies raisons. »']);
        return;
      }
      const id = storyDictFor(M.mapId)[nr + ',' + nc];
      if (id) talkTo(id);
      return;
    }
    const before = _pmMapPlayer.r + ',' + _pmMapPlayer.c;
    _tryMove(dr, dc);
    if (before !== _pmMapPlayer.r + ',' + _pmMapPlayer.c) { try { pensionStep(); bumpChallenge('walk', 1); } catch (e) {} }
    if (_pmView === 'home' && before !== _pmMapPlayer.r + ',' + _pmMapPlayer.c) { const M2 = pmGetActiveMapData(); checkHidden(M2); checkSight(M2); }
  };


  /* ── Rendu de la Région 3 : tuiles maison, train, fumées, nuit et galeries sombres ── */
  const isNight = () => { if (typeof window.PM_S4_NIGHT === 'boolean') return window.PM_S4_NIGHT; const h = new Date().getHours(); return h >= 19 || h < 7; };
  const hsh = (r, c, k = 0) => (((r * 73856093) ^ (c * 19349663) ^ (k * 83492791)) >>> 0) % 1000 / 1000;
  let _lightCv = null;

  function r3Tile(ctx, x, y, cell, d, zone, r, c, t, lights) {
    const T = 16, R = (a, b, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x + a, y + b, w, h); };
    if (HDON(ctx) && PMHD.city) { // version peinte des quartiers
      const M = CUR_M, D = MAPX.r3 && MAPX.r3.deco, g = (a, b) => (M && M.grid[a] ? M.grid[a][b] : -1), q = (a, b) => (D && D[a] ? D[a][b] : null) || '';
      const wet = (a, b) => g(a, b) === 6 || q(a, b) === 'bridge' || q(a, b) === 'pond', same = d === 'skulls' ? (a, b) => q(a, b) === 'skulls' : wet;
      const e = { n: same(r - 1, c), s: same(r + 1, c), w: same(r, c - 1), o: same(r, c + 1) };
      const lawn = (a, b) => { const z = M && M.zones[a] && M.zones[a][b], o = q(a, b); return (z === 'serres' || z === 'canal') && g(a, b) !== 7 && g(a, b) !== 6 && !/^(quai|lamp|bridge|pond)/.test(o); };
      e.g = [lawn(r - 1, c), lawn(r, c + 1), lawn(r + 1, c), lawn(r, c - 1)];
      let k = -1; // objet large : dessiné une seule fois, par sa première case visible
      const run = (w) => { let n = 0; while (n < w && q(r, c - n - 1).slice(0, 4) === d.slice(0, 4) && !q(r, c - n).endsWith('L')) n++; return n; };
      if (d && (d.startsWith('wagon') || d.startsWith('boat'))) { const n = run(4); if (n === 0 || c === _pmMapViewX) k = n; }
      if (PMHD.city(ctx, x, y, cell, d, zone, r, c, t, e, k, lights)) return;
    }
    const Z = zone ? R3_ZONES[zone] : null;
    // ── Sol de base, propre à chaque quartier
    const floor = () => {
      if (cell === 7 || !zone) { // pavés de Pomelopolis
        R(0, 0, T, T, '#7A746B');
        const o = r % 2 ? 4 : 0;
        ctx.fillStyle = '#69635B';
        for (let i = 0; i < 3; i++) ctx.fillRect(x + ((o + i * 8) % 16), y, 1, 8);
        for (let i = 0; i < 3; i++) ctx.fillRect(x + ((o + 4 + i * 8) % 16), y + 8, 1, 8);
        ctx.fillRect(x, y + 7, T, 1); ctx.fillRect(x, y + 15, T, 1);
        R(1, 1, 3, 1, '#8A847A'); R(9, 9, 3, 1, '#8A847A');
        return;
      }
      if (zone === 'faubourg') { R(0, 0, T, T, Z.ground); for (let i = 0; i < 6; i++) R(Math.floor(hsh(r, c, i) * 15), Math.floor(hsh(r, c, i + 9) * 15), 1, 1, i % 2 ? '#3F3C38' : '#66625B'); }
      else if (zone === 'serres') { R(0, 0, T, T, Z.ground); R(0, 7, T, 1, '#4C7B52'); R(7, 0, 1, 7, '#4C7B52'); R(15, 8, 1, 8, '#4C7B52'); }
      else if (zone === 'toits') { R(0, 0, T, T, Z.ground); for (let i = 1; i < 16; i += 5) { R(i, 0, 1, T, '#5F6D7A'); R(i + 1, 0, 1, T, '#8F9CA8'); } }
      else if (zone === 'canal') {
        if (d && (d.startsWith('quai') || d.startsWith('lamp'))) { R(0, 0, T, T, Z.ground); R(0, 7, T, 1, '#7A7164'); R(0, 15, T, 1, '#7A7164'); R(r % 2 ? 5 : 11, 0, 1, 7, '#7A7164'); R(r % 2 ? 12 : 3, 8, 1, 7, '#7A7164'); }
        else { R(0, 0, T, T, '#557A4A'); for (let i = 0; i < 4; i++) R(Math.floor(hsh(r, c, i) * 14), Math.floor(hsh(r, c, i + 7) * 14), 2, 1, '#62884F'); }
      }
      else if (zone === 'catacombes') { R(0, 0, T, T, Z.ground); ctx.fillStyle = '#2E2A26'; ctx.fillRect(x, y + 7, T, 1); ctx.fillRect(x + (r % 2 ? 7 : 3), y, 1, 7); ctx.fillRect(x + (r % 2 ? 2 : 11), y + 8, 1, 8); }
    };
    const water = (deep, light) => { R(0, 0, T, T, deep); const w = Math.floor(t / 420 + c) % 4; R(w * 3, 4, 5, 1, light); R(((w + 2) % 4) * 3, 11, 4, 1, light); };

    if (cell === 6) {
      if (d && d.startsWith('fountain')) { const dr = +d[8], dc = +d[9]; R(0, 0, T, T, '#B8AE9C'); R(dc ? 0 : 3, dr ? 0 : 3, 13, 13, '#3E8A92'); if (dr === 0 && dc === 1) { R(0, 13, 3, 3, '#D2C8B4'); } const k = Math.floor(t / 300) % 3; R(dc ? 0 : 13, dr ? 0 : 13, 3, 3, '#D2C8B4'); R(dc ? 1 : 12, dr ? 1 : 12, 2, 2, k ? '#8FD0D4' : '#E8F6F6'); R(dc ? 4 + k : 6 + k, dr ? 5 : 8, 3, 1, '#8FD0D4'); return; }
      if (d === 'basin') { R(0, 0, T, T, '#B8AE9C'); R(2, 2, 12, 12, '#3E8A92'); R(3 + Math.floor(t / 500 + c) % 6, 6, 3, 1, '#8FD0D4'); return; }
      if (d === 'darkwater') { water('#1A2328', '#2C3A40'); return; }
      if (d === 'puddle') { floor(); R(3, 6, 10, 5, '#2A2F33'); R(5, 7, 3, 1, '#5A6A78'); return; }
      water('#2F6672', '#5FA3B0');
      if (d && d.startsWith('boat')) {
        R(0, 5, T, 8, '#2A2C30'); R(0, 10, T, 1, '#B8453A');
        if (d === 'boatL') { R(0, 5, 3, 8, '#2F6672'); R(3, 6, 1, 6, '#2A2C30'); }
        if (d === 'boatR') { R(13, 5, 3, 8, '#2F6672'); R(12, 6, 1, 6, '#2A2C30'); R(8, 0, 1, 5, '#2A2C30'); R(9, 0, 4, 2, '#F5CF4A'); }
        if (d === 'boatM') { R(2, 2, 12, 4, '#E8E0D0'); R(4, 3, 2, 2, '#2F6672'); R(9, 3, 2, 2, '#2F6672'); if (c % 2) { R(3, 1, 2, 1, '#5FA866'); R(11, 0, 2, 2, '#FF7C86'); } }
      }
      return;
    }
    if (d === 'bridge') { water('#2F6672', '#5FA3B0'); R(0, 3, T, 10, '#3E6E5A'); R(0, 2, T, 1, '#2C4A3A'); R(0, 13, T, 1, '#2C4A3A'); for (let i = 1; i < 16; i += 3) { R(i, 0, 1, 3, '#2C4A3A'); R(i, 13, 1, 3, '#2C4A3A'); } R(0, 7, T, 1, '#4E8270'); return; }
    floor();
    if (cell === 7) return;

    switch (d) {
      // Faubourg des Rails
      case 'rail': R(0, 3, T, 10, '#3F3C38'); for (let i = 1; i < 16; i += 4) R(i, 3, 2, 10, '#6B5640'); R(0, 5, T, 1, '#A9B0B8'); R(0, 11, T, 1, '#A9B0B8'); R(0, 6, T, 1, '#5D646C'); R(0, 12, T, 1, '#5D646C'); return;
      case 'signal': { R(7, 6, 2, 10, '#2A2C30'); R(5, 0, 6, 7, '#1E2024'); const on = Math.floor(t / 900 + c) % 2; R(6, 1, 4, 2, on ? '#FF5A5A' : '#3A1E1E'); R(6, 4, 4, 2, on ? '#1F3A26' : '#5AE07A'); lights.push([x + 8, y + 3, 14, on ? 'rgba(255,90,90,' : 'rgba(90,224,122,']); return; }
      case 'wagonL': case 'wagonM': case 'wagonR': {
        R(0, 3, T, 10, '#3F3C38'); R(0, 5, T, 1, '#A9B0B8'); R(0, 11, T, 1, '#A9B0B8');
        R(d === 'wagonL' ? 2 : 0, 2, d === 'wagonM' ? T : 14, 11, '#C9C2B4'); R(d === 'wagonL' ? 2 : 0, 8, d === 'wagonM' ? T : 14, 2, '#3A5A9A');
        for (let i = (d === 'wagonL' ? 4 : 2); i < (d === 'wagonR' ? 12 : 15); i += 5) R(i, 4, 3, 3, '#2A3440');
        R(3, 13, 3, 3, '#1E2024'); R(10, 13, 3, 3, '#1E2024');
        if (d === 'wagonL') R(2, 2, 1, 11, '#A9A294'); if (d === 'wagonR') R(15, 2, 1, 11, '#A9A294');
        if (hsh(r, c, 3) < 0.3) R(5, 9, 6, 2, '#FF7C86'); // tag
        return; }
      case 'crate': R(2, 4, 12, 11, '#8A6A42'); R(2, 4, 12, 1, '#A88452'); R(2, 9, 12, 1, '#6E5233'); R(7, 4, 1, 11, '#6E5233'); R(2, 14, 12, 1, '#4E3A24'); return;
      case 'weeds': for (let i = 0; i < 3; i++) { const bx = 2 + i * 5; ctx.fillStyle = '#7C8A4E'; ctx.fillRect(x + bx, y + 9, 1, 6); ctx.fillRect(x + bx + 1, y + 6 + (i % 2), 1, 9); ctx.fillRect(x + bx + 2, y + 10, 1, 5); } R(11, 5, 1, 1, '#F5CF4A'); return;
      // Serres d'Auteuil
      case 'glassT': R(0, 0, T, T, '#9FD3C2'); R(0, 0, T, 2, '#E8F0EC'); for (let i = 0; i < 16; i += 4) R(i, 0, 1, T, '#E8F0EC'); R(0, 8, T, 1, '#E8F0EC'); R(3, 3, 2, 2, '#FFFFFF'); lights.push([x + 8, y + 8, 18, 'rgba(255,230,170,']); return;
      case 'glass': R(0, 0, T, T, '#7FBFA8'); for (let i = 0; i < 16; i += 8) R(i, 0, 1, T, '#E8F0EC'); R(0, 0, T, 1, '#E8F0EC'); R(0, 15, T, 1, '#5E8A6E'); R(2 + Math.floor(hsh(r, c) * 6), 6, 5, 7, '#3E7A45'); R(3 + Math.floor(hsh(r, c) * 6), 4, 3, 3, '#5FA866'); lights.push([x + 8, y + 8, 16, 'rgba(255,230,170,']); return;
      case 'fern': R(0, 12, T, 4, '#6E4B33'); for (let i = 0; i < 3; i++) { const bx = 2 + i * 5; ctx.fillStyle = '#5FA866'; ctx.fillRect(x + bx, y + 4, 2, 9); ctx.fillRect(x + bx - 2, y + 6, 2, 1); ctx.fillRect(x + bx + 2, y + 6, 2, 1); ctx.fillRect(x + bx - 2, y + 9, 2, 1); ctx.fillRect(x + bx + 2, y + 9, 2, 1); } return;
      case 'bloom': { const cols = ['#FF7C86', '#F5CF4A', '#C79BFF', '#FFFFFF']; for (let i = 0; i < 3; i++) { const bx = 2 + Math.floor(hsh(r, c, i) * 11), by = 3 + Math.floor(hsh(r, c, i + 5) * 9); R(bx, by + 2, 1, 3, '#3E7A45'); R(bx - 1, by, 3, 2, cols[(i + r + c) % 4]); } return; }
      case 'pot': R(4, 10, 8, 6, '#C0633F'); R(3, 10, 10, 2, '#D9783F'); R(7, 4, 2, 6, '#6B5640'); ctx.fillStyle = '#4E9A55'; [[1, 2, 6, 2], [9, 2, 6, 2], [3, 0, 3, 3], [10, 0, 3, 3], [6, 1, 4, 2]].forEach(([a, b, w, h]) => ctx.fillRect(x + a, y + b, w, h)); return;
      // Toits de Pomelopolis
      case 'ridge': R(0, 6, T, 3, '#55636F'); R(0, 6, T, 1, '#A3AFB9'); return;
      case 'chimney': R(3, 5, 10, 11, '#9A4E3C'); for (let i = 7; i < 16; i += 3) R(3, i, 10, 1, '#7E3E30'); R(2, 3, 12, 3, '#B8604A'); R(4, 0, 3, 4, '#D9783F'); R(9, 1, 3, 3, '#D9783F'); R(4, 0, 3, 1, '#2A2C30'); R(9, 1, 3, 1, '#2A2C30'); return;
      case 'antenna': R(7, 2, 1, 14, '#2A2C30'); R(3, 4, 9, 1, '#2A2C30'); R(4, 7, 7, 1, '#2A2C30'); R(5, 10, 5, 1, '#2A2C30'); R(8, 1, 3, 1, '#FF5A5A'); return;
      case 'velux': R(3, 3, 10, 10, '#3A4654'); R(4, 4, 8, 8, isNight() ? '#F5CF4A' : '#9DB6FF'); R(4, 4, 3, 2, '#E8F0FF'); R(7, 4, 1, 8, '#3A4654'); if (isNight()) lights.push([x + 8, y + 8, 14, 'rgba(245,207,74,']); return;
      case 'moss': for (let i = 0; i < 2; i++) { const bx = 1 + Math.floor(hsh(r, c, i) * 12), by = 3 + Math.floor(hsh(r, c, i + 4) * 10); R(bx, by, 4, 3, '#6E9A5C'); R(bx + 1, by - 1, 2, 1, '#86B26E'); } return;
      // Canal Saint-Pépin
      case 'quaiS': case 'quaiN': { const e = d === 'quaiS' ? 13 : 0; R(0, e, T, 3, '#B8AE9C'); R(0, d === 'quaiS' ? 13 : 2, T, 1, '#D2C8B4'); if (c % 4 === 1) R(7, d === 'quaiS' ? 10 : 3, 3, 3, '#2A2C30'); return; }
      case 'lampS': case 'lampN': R(7, 3, 2, 13, '#2C4A3A'); R(5, 0, 6, 4, '#2C4A3A'); R(6, 1, 4, 2, isNight() ? '#FFE08A' : '#D8D2B0'); R(5, 14, 6, 2, '#2C4A3A'); lights.push([x + 8, y + 2, 34, 'rgba(255,224,138,']); return;
      case 'platane': R(6, 9, 4, 7, '#B9A98A'); R(7, 11, 2, 2, '#8C7E64'); R(6, 14, 2, 1, '#8C7E64'); ctx.fillStyle = '#5E8A4A'; ctx.beginPath(); ctx.arc(x + 8, y + 6, 7, 0, 7); ctx.fill(); ctx.fillStyle = '#7BA35E'; ctx.fillRect(x + 4, y + 2, 4, 3); ctx.fillRect(x + 9, y + 5, 3, 2); return;
      case 'pond': water('#2F6672', '#5FA3B0'); return;
      case 'reeds': for (let i = 0; i < 4; i++) { const bx = 1 + i * 4; R(bx, 5 + (i % 2) * 2, 1, 11 - (i % 2) * 2, '#3E5E36'); R(bx + 1, 7, 1, 9, '#4E7440'); R(bx, 3 + (i % 2) * 2, 2, 3, '#8A5A3A'); } return;
      // Catacombes
      case 'skulls': R(0, 0, T, T, '#2A2622'); for (let row = 0; row < 3; row++) for (let i = 0; i < 3; i++) { const sx = 1 + i * 5 + (row % 2 ? 2 : 0), sy = 1 + row * 5; if (sx > 12) continue; R(sx, sy, 4, 3, '#D8CFBC'); R(sx + 1, sy + 3, 2, 1, '#D8CFBC'); R(sx, sy + 1, 1, 1, '#2A2622'); R(sx + 2, sy + 1, 1, 1, '#2A2622'); } return;
      case 'bones': R(2, 5, 5, 1, '#CFC6B4'); R(1, 4, 1, 3, '#CFC6B4'); R(7, 4, 1, 3, '#CFC6B4'); R(9, 11, 5, 1, '#B8AE9C'); R(8, 10, 1, 3, '#B8AE9C'); R(14, 10, 1, 3, '#B8AE9C'); R(11, 3, 3, 2, '#CFC6B4'); R(11, 3, 1, 1, '#2A2622'); return;
      case 'candle': { const f = Math.sin(t / 120 + c * 3) > 0; R(6, 9, 4, 6, '#EDE6D6'); R(5, 14, 6, 2, '#8C7E64'); R(7, f ? 5 : 6, 2, 4, '#F5CF4A'); R(7, f ? 7 : 8, 2, 1, '#FF9B4A'); lights.push([x + 8, y + 7, f ? 30 : 27, 'rgba(255,190,110,']); return; }
    }
    // Hautes herbes / fleurs / obstacles restants : version du quartier
    if (cell === 1) { R(2, 6, 12, 8, Z ? Z.grass2 : '#5A8A5E'); for (let i = 0; i < 3; i++) R(3 + i * 4, 4 + (i % 2), 2, 10, Z ? Z.grass1 : '#4C7B52'); }
    else if (cell === 9) { R(7, 8, 1, 5, '#3E7A45'); R(6, 6, 3, 3, '#F5CF4A'); }
    else if (cell === 8) { R(4, 4, 8, 10, '#3E4A44'); R(4, 4, 8, 2, '#56645C'); }
  }

  // Le RER C passe sur les voies du Faubourg
  function r3Trains(ctx, T, t) {
    if (!R3 || !R3.tracks) return;
    R3.tracks.forEach((tr, i) => {
      const period = 16000 + i * 7000, ph = ((t + i * 5000) % period) / period;
      if (ph > 0.45) return;
      const span = tr.c1 - tr.c0, L = HDON(ctx) ? 10 : 7;
      let head = tr.c0 - L + (ph / 0.45) * (span + L);
      if (tr.dir < 0) head = tr.c1 - (ph / 0.45) * (span + L);
      const sx = (tr.c0 - _pmMapViewX) * T, ex = (tr.c1 - _pmMapViewX) * T, sy = (tr.r - _pmMapViewY) * T;
      ctx.save(); ctx.beginPath(); ctx.rect(sx, sy - 9, ex - sx, T + 9); ctx.clip();
      const x0 = (head - _pmMapViewX) * T;
      if (HDON(ctx) && PMHD.train(ctx, x0, sy)) { ctx.restore(); return; }
      for (let k = 0; k < 3; k++) {
        const vx = x0 + k * 37;
        ctx.fillStyle = '#D9D4C7'; ctx.fillRect(vx, sy - 3, 35, 16);
        ctx.fillStyle = '#2E4FA0'; ctx.fillRect(vx, sy + 6, 35, 3);
        ctx.fillStyle = '#2A3440'; for (let w = 0; w < 4; w++) ctx.fillRect(vx + 3 + w * 8, sy, 5, 4);
        ctx.fillStyle = '#1E2024'; ctx.fillRect(vx + 4, sy + 12, 4, 2); ctx.fillRect(vx + 27, sy + 12, 4, 2);
      }
      const nose = tr.dir > 0 ? x0 + 3 * 37 - 4 : x0;
      ctx.fillStyle = '#F5CF4A'; ctx.fillRect(nose, sy - 3, 4, 16);
      ctx.restore();
    });
  }

  // Fumées des cheminées (au-dessus des tuiles)
  function r3Smoke(ctx, x, y, t, c) {
    if (HDON(ctx)) { PMHD.puff(ctx, x, y, t, c); return; }
    for (let i = 0; i < 3; i++) {
      const k = ((t / 1600 + i / 3 + c * 0.17) % 1);
      ctx.fillStyle = `rgba(220,220,225,${0.55 * (1 - k)})`;
      const s = 2 + Math.floor(k * 4);
      ctx.fillRect(x + 5 + Math.round(Math.sin(k * 6 + c) * 3), y - Math.round(k * 18), s, s);
    }
  }

  // Le joueur, redessiné par-dessus le décor (même dessin que la carte de la S3)
  function r3Player(ctx, T) {
    if (window.PMHD && HDON(ctx)) { const PPq = pmPlayerPos(); PMHD.later((PPq.r - _pmMapViewY) * T + 1.5, () => r3PlayerNow(ctx, T)); if (window.PMNET.me.say) PMHD.later(9999, () => drawSay(ctx, (PPq.c - _pmMapViewX) * T, (PPq.r - _pmMapViewY) * T, window.PMNET.me)); return; }
    r3PlayerNow(ctx, T);
  }
  function r3PlayerNow(ctx, T) {
    const PP = pmPlayerPos(), kq = +ctx.canvas.dataset.k || 1;
    const ppx = Math.round((PP.c - _pmMapViewX) * T * kq) / kq, ppy = Math.round((PP.r - _pmMapViewY) * T * kq) / kq;
    const av = PM_AVATARS.find((a) => a.id === _pmMapAvatar) || PM_AVATARS[0];
    const wf = Math.floor(Date.now() / 200) % 2;
    if (HDON(ctx)) {
      // pas alterné : jambe gauche puis droite d'une case à l'autre
      const stepF = PP.k != null ? (PP.k < 0.75 ? 1 + ((_pmMapPlayer.r + _pmMapPlayer.c) % 2) : 0) : 0;
      PMHD.person(ctx, ppx, ppy, { shirt: av.body, hair: av.hair, skin: av.skin, cap: '#F5CF4A', bag: '#1F3F8F', scarf: '#F6EBD3' }, window.PM_FACE == null ? 1 : window.PM_FACE, stepF, 0);
      return;
    }
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(ppx + T / 2, ppy + T - 1, 5, 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = av.body; ctx.fillRect(ppx + 4, ppy + 6, 8, 7);
    ctx.fillStyle = av.skin; ctx.fillRect(ppx + 4, ppy + 1, 8, 6);
    ctx.fillStyle = av.hair; ctx.fillRect(ppx + 3, ppy, 10, 3); ctx.fillRect(ppx + 3, ppy + 1, 2, 3);
    ctx.fillStyle = '#000'; ctx.fillRect(ppx + 6, ppy + 4, 1, 1); ctx.fillRect(ppx + 9, ppy + 4, 1, 1);
    ctx.fillStyle = av.body;
    if (wf === 0) { ctx.fillRect(ppx + 5, ppy + 13, 3, 3); ctx.fillRect(ppx + 9, ppy + 13, 3, 3); }
    else { ctx.fillRect(ppx + 4, ppy + 13, 3, 3); ctx.fillRect(ppx + 10, ppy + 13, 3, 3); }
  }


  // ── Dessin des tuiles des régions 1 et 2 ──
  const ZFLOOR = {
    elementaire: ['#6FB04E', '#7FC05A', '#5E9C42'], montagne: ['#8FA07E', '#9DAE8B', '#7A8A6A'], lumiere: ['#D8C878', '#E4D68A', '#C4B262'], grotte: ['#55525E', '#625F6C', '#46434F'],
    bois_aelmoria: ['#3E5A28', '#4A6A30', '#33491F'], cendrelande: ['#4A3028', '#583A30', '#3A241E'], glaciers_vorh: ['#DCE8F0', '#EEF5FA', '#C2D4E2'], mines_orichal: ['#5A4A34', '#685640', '#4A3C2A'],
    hauteurs_solenne: ['#CFC27A', '#DDD08C', '#B8AA62'], marais_oblivion: ['#3A3A4A', '#44445A', '#2E2E3C'],
  };
  // HD actif quand le canvas de la carte est à l'échelle K (voir pommon-hd.js)
  // décors de zone dessinés en volume en mode HD (ceux sans lumière ni animation propre)
  const PROP3D = new Set(['cliff', 'rockwall', 'edelweiss', 'boulder', 'cairn', 'sunflower', 'haystack', 'stalag', 'mushroom', 'log', 'basalt', 'icecrystal', 'orerock', 'cart', 'beam', 'sunbloom', 'column', 'ruin', 'reeds2']);
  const SWAY3D = new Set(['sunflower', 'sunbloom', 'reeds2', 'edelweiss']);
  window.pmDecoAt = (mapId, r, c) => { const X = MAPX[mapId] || (mapId === 'r3' && R3 ? R3 : null) || (mapId === 'r4' && R4 ? R4 : null); return X && X.deco && X.deco[r] ? X.deco[r][c] : null; };
  // quel personnage peint pour ce nom (voir « Personnages peints » dans pommon-hd.js)
  const whoIs = (n) => !n ? null : /^Professeure/.test(n) ? 'prof' : /Odile|Inès|Malika|Clara|Nadia|Léa|Zoé|Josy|Kenza|Romane|Lou\b|Ilse|Mireille|Clémentine|Véga|Consultante|Associée|Héritière|Contremaîtresse|Pêcheuse|Présidente|Satsuma/.test(n) ? 'f' : 'm';
  const HDON = (ctx) => !!(window.PMHD && ctx.canvas && +ctx.canvas.dataset.k > 1);
  // sol sous un PNJ : se raccorde au chemin voisin, sinon herbe de la zone (plus de carré de sable isolé)
  function groundUnder(ctx, M, x, y, mr, mc, onRoad) {
    const P = [7, 14, 16, 17, 20, 10, 11, 12, 15], g = (r, c) => (M.grid[r] ? M.grid[r][c] : -1);
    if (M.mapId === 'r3') { // en ville : le pavé ou la rue de la Région 3, pas le chemin de terre
      const road = onRoad != null ? onRoad : [g(mr - 1, mc), g(mr + 1, mc), g(mr, mc - 1), g(mr, mc + 1)].some((v) => v === 7);
      r3Tile(ctx, x, y, road ? 7 : 0, null, M.zones[mr][mc], mr, mc, Date.now(), []); return;
    }
    const e = { n: P.includes(g(mr - 1, mc)), s: P.includes(g(mr + 1, mc)), w: P.includes(g(mr, mc - 1)), o: P.includes(g(mr, mc + 1)) };
    const z = M.zones && M.zones[mr] ? M.zones[mr][mc] : null, zd = z && M.zoneDefs ? M.zoneDefs[z] : null;
    const zf = z ? ZFLOOR[z] : null, ground = zf ? zf[0] : zd && zd.ground ? zd.ground : GBA.grass;
    if (e.n || e.s || e.w || e.o) PMHD.path(ctx, x, y, mr, mc, e, ground); else PMHD.floor(ctx, x, y, ground, mr, mc);
  }
  function zoneTile(ctx, x, y, cell, d, zone, r, c, t, lights) {
    const T = 16, R = (a, b, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x + a, y + b, w, h); };
    const F = ZFLOOR[zone];
    if (F) { if (HDON(ctx)) PMHD.floor(ctx, x, y, F[0], r, c); else { R(0, 0, T, T, F[0]); for (let i = 0; i < 4; i++) R(Math.floor(hsh(r, c, i) * 14), Math.floor(hsh(r, c, i + 5) * 14), 2, 1, i % 2 ? F[1] : F[2]); } }
    else if (d && d.startsWith('crop')) { if (!HDON(ctx)) R(0, 0, T, T, '#7A5A3A'); }
    else if (d === 'pond2' || d === 'streetlamp') { if (HDON(ctx)) PMHD.floor(ctx, x, y, GBA.grass, r, c); else { R(0, 0, T, T, '#78C850'); R(3, 9, 2, 1, '#58A838'); R(11, 4, 2, 1, '#58A838'); } }
    const tufts = (col, dark, n = 3) => { if (HDON(ctx)) { PMHD.tuft(ctx, x, y, col, dark, r, c, t, n + 1); return; } for (let i = 0; i < n; i++) { const bx = 2 + i * (12 / n) + Math.floor(hsh(r, c, i) * 2); R(bx, 6, 2, 9, dark); R(bx + 1, 4 + (i % 2), 1, 11, col); R(bx - 1, 8, 1, 6, col); } };
    const glow = (rad, col) => lights.push([x + 8, y + 8, rad, col]);
    const wave = (deep, light) => { if (HDON(ctx)) { PMHD.water(ctx, x, y, deep, light, t, r, c); const G = CUR_M && CUR_M.grid, w = (a, b) => !G || !G[a] || G[a][b] === 6 || G[a][b] === undefined; PMHD.bank(ctx, x, y, { n: w(r - 1, c), s: w(r + 1, c), w: w(r, c - 1), o: w(r, c + 1) }); return; } R(0, 0, T, T, deep); const w = Math.floor(t / 420 + c) % 4; R(w * 3, 4, 5, 1, light); R(((w + 2) % 4) * 3, 11, 4, 1, light); };
    if (HDON(ctx) && PROP3D.has(d)) { PMHD.deco(ctx, x, y, d + (c % 3), (g) => zoneTile(g, 0, 0, cell, d, null, r, c, 0, []), SWAY3D.has(d), t, r, c); return; }
    switch (d) {
      // Prairie Élémentaire
      case 'grassE': tufts('#8FD86A', '#4E9A3A'); return;
      case 'oak': if (HDON(ctx)) { PMHD.tree(ctx, x, y, 'oak', r, c); return; } R(6, 10, 4, 6, '#6B4A2A'); ctx.fillStyle = '#3E8A3A'; ctx.beginPath(); ctx.arc(x + 8, y + 7, 7, 0, 7); ctx.fill(); R(4, 3, 4, 3, '#5FAA4E'); R(10, 6, 2, 2, '#5FAA4E'); return;
      case 'lake': wave('#3E8AC8', '#8FC8F0'); return;
      case 'lily': wave('#3E8AC8', '#8FC8F0'); R(4, 6, 6, 4, '#4E9A3A'); R(7, 6, 2, 2, '#3E8AC8'); R(9, 5, 2, 2, '#FF9BB0'); return;
      case 'stoneF': case 'stoneE': case 'stoneP': case 'stoneL': { const col = { stoneF: '#E8603A', stoneE: '#3E9AE8', stoneP: '#4EB84E', stoneL: '#F5CF4A' }[d]; R(4, 2, 8, 13, '#7A7A82'); R(5, 3, 6, 11, '#8E8E96'); R(6, 5, 4, 4, col); glow(16, 'rgba(255,240,200,'); return; }
      case 'altar': { R(2, 6, 12, 8, '#8E8E96'); R(3, 5, 10, 2, '#A8A8B0'); const p = Math.floor(t / 300) % 4; R(6, 1, 4, 4, ['#E8603A', '#3E9AE8', '#4EB84E', '#F5CF4A'][p]); glow(20, 'rgba(255,240,200,'); return; }
      // Mont des Vents
      case 'alpine': tufts('#B4C49E', '#7A8A6A'); return;
      case 'edelweiss': R(7, 8, 1, 6, '#5E7A4E'); R(5, 5, 5, 4, '#F4F4EE'); R(7, 6, 1, 2, '#F5CF4A'); return;
      case 'pine': if (HDON(ctx)) { PMHD.tree(ctx, x, y, 'pine', r, c); return; } R(7, 12, 2, 4, '#5A3E24'); ctx.fillStyle = '#2E5A3A'; ctx.beginPath(); ctx.moveTo(x + 8, y); ctx.lineTo(x + 14, y + 13); ctx.lineTo(x + 2, y + 13); ctx.fill(); R(7, 3, 2, 2, '#4E7A5A'); return;
      case 'cliff': R(0, 0, T, T, '#6E6A60'); R(0, 0, T, 3, '#A8A496'); R(0, 13, T, 3, '#4E4A42'); R(3, 5, 4, 2, '#5E5A50'); R(9, 8, 5, 2, '#5E5A50'); return;
      case 'boulder': R(2, 5, 12, 10, '#7E7A70'); R(3, 4, 9, 3, '#9E9A8E'); R(9, 10, 4, 3, '#6A665C'); return;
      case 'cairn': { R(4, 11, 8, 4, '#8E8A80'); R(5, 7, 6, 4, '#A09C92'); R(6, 3, 4, 4, '#8E8A80'); const f = Math.sin(t / 200) > 0; R(10, 0, 1, 7, '#5A3E24'); R(11, 0, f ? 4 : 3, 3, '#E8603A'); return; }
      // Plaine Lumineuse
      case 'wheat': if (HDON(ctx)) { PMHD.wheat(ctx, x, y, r, c, t); return; } for (let i = 0; i < 4; i++) { const bx = 1 + i * 4, sw = Math.round(Math.sin(t / 500 + c + i) * 1); R(bx + sw, 3, 2, 4, '#E8B830'); R(bx, 6, 1, 10, '#B89A40'); } return;
      case 'sunflower': R(7, 7, 2, 9, '#4E8A3A'); R(9, 10, 3, 2, '#4E8A3A'); R(4, 1, 8, 7, '#F5CF4A'); R(6, 3, 4, 3, '#6B4A2A'); return;
      case 'haystack': R(2, 6, 12, 9, '#D8B048'); R(4, 3, 8, 4, '#E8C460'); R(3, 9, 10, 1, '#B8902E'); return;
      case 'obelisk': R(5, 0, 6, 16, '#E8E0C8'); R(6, 0, 4, 2, '#F5CF4A'); R(7, 5, 2, 6, '#C8B88A'); glow(26, 'rgba(255,230,150,'); return;
      // Grotte du Crépuscule
      case 'cavemoss': tufts('#9A86C8', '#5E4E86'); return;
      case 'stalag': ctx.fillStyle = '#6E6A7A'; ctx.beginPath(); ctx.moveTo(x + 3, y + 16); ctx.lineTo(x + 7, y + 2); ctx.lineTo(x + 11, y + 16); ctx.fill(); R(9, 9, 4, 7, '#5A5666'); return;
      case 'crystal': { const k = 0.5 + Math.sin(t / 300 + c) * 0.5; if (HDON(ctx) && PMHD.gem(ctx, x, y, k)) { glow(16, 'rgba(199,155,255,'); return; } R(6, 4, 4, 10, '#9DB6FF'); R(3, 8, 3, 6, '#C79BFF'); R(10, 7, 3, 7, '#C79BFF'); R(7, 5, 1, 4, '#FFFFFF'); glow(24 + k * 6, 'rgba(180,160,255,'); return; }
      case 'cavepool': wave('#2A2A44', '#4A4A7A'); return;
      case 'rockwall': R(0, 0, T, T, '#3E3B46'); R(0, 0, T, 2, '#5A5664'); R(4, 6, 6, 3, '#4A4654'); return;
      // Bois d'Aelmoria
      case 'fern2': tufts('#5FA866', '#2E5A28', 3); return;
      case 'mushroom': R(7, 9, 2, 6, '#F4EFE6'); R(4, 5, 8, 5, '#D9403A'); R(5, 6, 2, 1, '#FFFFFF'); R(9, 7, 2, 1, '#FFFFFF'); return;
      case 'bigtree': if (HDON(ctx)) { PMHD.tree(ctx, x, y, 'big', r, c); return; } R(5, 9, 6, 7, '#4A3420'); ctx.fillStyle = '#244A1E'; ctx.beginPath(); ctx.arc(x + 8, y + 7, 8, 0, 7); ctx.fill(); R(3, 2, 5, 4, '#346A2A'); R(10, 5, 3, 3, '#346A2A'); return;
      case 'log': R(1, 8, 14, 6, '#6B4A2A'); R(1, 8, 14, 1, '#8A6A42'); R(12, 8, 3, 6, '#A88452'); R(13, 10, 1, 2, '#6B4A2A'); return;
      // Cendrelande
      case 'ashgrass': tufts('#A8584A', '#5A2A22'); return;
      case 'ember': { const k = Math.sin(t / 180 + c) > 0; R(5, 10, 6, 5, '#2A1A18'); R(6, k ? 7 : 8, 4, 4, '#FF7A2A'); R(7, k ? 6 : 7, 2, 2, '#F5CF4A'); glow(20, 'rgba(255,120,40,'); return; }
      case 'basalt': R(2, 4, 12, 12, '#2A2224'); R(3, 3, 5, 3, '#3E3436'); R(9, 6, 4, 2, '#3E3436'); return;
      case 'lava': if (HDON(ctx)) { PMHD.lava(ctx, x, y, t, r, c); glow(28, 'rgba(255,110,40,'); return; } { R(0, 0, T, T, '#C8401E'); const w = Math.floor(t / 300 + c * 2) % 4; R(w * 3, 3, 6, 2, '#FF9A2A'); R(((w + 2) % 4) * 3, 10, 5, 2, '#F5CF4A'); glow(28, 'rgba(255,110,40,'); return; }
      // Glaciers de Vorh
      case 'snowgrass': tufts('#9DC8E8', '#5E8AAE'); return;
      case 'icecrystal': R(7, 3, 2, 11, '#BFE8FF'); R(3, 7, 10, 2, '#BFE8FF'); R(5, 5, 6, 6, '#E8F8FF'); return;
      case 'snowpine': if (HDON(ctx)) { PMHD.tree(ctx, x, y, 'snow', r, c); return; } R(7, 12, 2, 4, '#5A3E24'); ctx.fillStyle = '#2E5A4A'; ctx.beginPath(); ctx.moveTo(x + 8, y); ctx.lineTo(x + 14, y + 13); ctx.lineTo(x + 2, y + 13); ctx.fill(); R(5, 4, 6, 2, '#F4FAFF'); R(3, 9, 10, 2, '#F4FAFF'); return;
      case 'ice': if (HDON(ctx)) { PMHD.ice(ctx, x, y, r, c); return; } R(0, 0, T, T, '#A8D8F0'); R(2, 3, 8, 1, '#E8F8FF'); R(6, 9, 7, 1, '#E8F8FF'); R(9, 4, 1, 6, '#88B8D4'); return;
      // Mines d'Orichal
      case 'gravel': for (let i = 0; i < 6; i++) R(1 + Math.floor(hsh(r, c, i) * 12), 3 + Math.floor(hsh(r, c, i + 3) * 10), 3, 2, i % 2 ? '#8A7A5E' : '#3A2E20'); R(4, 6, 1, 8, '#6E7A4A'); R(10, 5, 1, 9, '#6E7A4A'); return;
      case 'minerail': R(0, 3, T, 10, '#4A3C2A'); for (let i = 1; i < 16; i += 4) R(i, 3, 2, 10, '#7A5A3A'); R(0, 5, T, 1, '#A9A294'); R(0, 11, T, 1, '#A9A294'); return;
      case 'cart': R(0, 3, T, 10, '#4A3C2A'); R(0, 5, T, 1, '#A9A294'); R(0, 11, T, 1, '#A9A294'); R(2, 2, 12, 8, '#5A5E66'); R(3, 1, 10, 3, '#E8B830'); R(5, 0, 3, 2, '#F5CF4A'); R(3, 10, 3, 3, '#1E2024'); R(10, 10, 3, 3, '#1E2024'); return;
      case 'beam': R(2, 0, 3, 16, '#7A5A3A'); R(11, 0, 3, 16, '#7A5A3A'); R(2, 0, 12, 3, '#8A6A42'); return;
      case 'orerock': R(2, 4, 12, 11, '#5E5A56'); R(3, 3, 8, 3, '#7A7670'); R(5, 7, 2, 2, '#F5CF4A'); R(10, 10, 2, 2, '#F5CF4A'); if (Math.floor(t / 400 + c) % 5 === 0) R(5, 7, 1, 1, '#FFFFFF'); return;
      case 'minelamp': R(7, 4, 2, 12, '#3A2E20'); R(5, 2, 6, 5, '#2A2C30'); R(6, 3, 4, 3, '#FFD27A'); glow(26, 'rgba(255,210,122,'); return;
      // Hauteurs de Solenne
      case 'goldgrass': tufts('#F0DC7A', '#B89A40'); return;
      case 'sunbloom': R(7, 8, 1, 7, '#6E8A3A'); R(5, 4, 6, 5, '#FFB84A'); R(7, 5, 2, 2, '#FFFFFF'); return;
      case 'column': R(4, 0, 8, 2, '#F4EEDC'); R(5, 2, 6, 12, '#E8E0C8'); R(6, 2, 1, 12, '#C8BEA4'); R(9, 2, 1, 12, '#C8BEA4'); R(3, 14, 10, 2, '#F4EEDC'); return;
      case 'ruin': R(0, 6, T, 10, '#D8CEB4'); R(0, 6, T, 1, '#F4EEDC'); R(2 + (c % 3) * 3, 2, 5, 4, '#D8CEB4'); R(5, 10, 6, 1, '#B8AE94'); return;
      // Marais d'Oblivion
      case 'reeds2': for (let i = 0; i < 4; i++) { const bx = 1 + i * 4; R(bx, 5 + (i % 2) * 2, 1, 11, '#2E4A3A'); R(bx, 3 + (i % 2) * 2, 2, 3, '#5A4A6A'); } return;
      case 'wisp': { const fy = Math.round(Math.sin(t / 400 + c) * 2); R(6, 5 + fy, 4, 4, '#9DE8FF'); R(7, 6 + fy, 2, 2, '#FFFFFF'); glow(22, 'rgba(140,220,255,'); return; }
      case 'deadtree': if (HDON(ctx)) { PMHD.tree(ctx, x, y, 'dead', r, c); return; } R(7, 4, 2, 12, '#3A3040'); R(3, 5, 5, 1, '#3A3040'); R(9, 3, 4, 1, '#3A3040'); R(3, 3, 1, 3, '#3A3040'); R(12, 1, 1, 3, '#3A3040'); return;
      case 'swamp': wave('#2A3A30', '#4A6A50'); if ((r + c) % 3 === 0) R(4, 6, 5, 3, '#3E6A3A'); return;
      // Zones secrètes
      case 'hedge': R(0, 0, T, T, '#1E4A1E'); R(1, 1, 6, 6, '#2E6A2A'); R(9, 3, 6, 6, '#2E6A2A'); R(3, 9, 7, 6, '#2E6A2A'); R(5, 3, 2, 2, '#4E8A3A'); return;
      case 'secretgrass': tufts('#B8F08A', '#3E8A2E'); if (Math.floor(t / 500 + r * 3 + c) % 9 === 0) R(4 + (c % 3) * 3, 3, 2, 2, '#FFFFFF'); return;
      case 'secretgrassFlower': R(7, 8, 1, 6, '#3E8A2E'); R(5, 5, 5, 4, '#FF9BB0'); R(7, 6, 1, 2, '#F5CF4A'); glow(14, 'rgba(255,200,220,'); return;
      case 'crystalgrass': tufts('#BFE8FF', '#5E6A9A'); return;
      case 'crystalgrassFlower': R(6, 4, 4, 10, '#BFE8FF'); R(3, 8, 3, 6, '#C79BFF'); R(10, 7, 3, 7, '#C79BFF'); glow(18, 'rgba(180,200,255,'); return;
      case 'fence': R(0, 0, T, T, '#2A2632'); for (let i = 1; i < 16; i += 4) R(i, 0, 2, 16, '#5A5664'); R(0, 3, 16, 2, '#4A4654'); R(0, 11, 16, 2, '#4A4654'); return;
      case 'ghostgrass': tufts('#8A80A8', '#4A4458'); return;
      case 'ghostgrassFlower': { const fy = Math.round(Math.sin(t / 400 + c) * 2); R(5, 5 + fy, 6, 4, '#F5CF4A'); R(6, 6 + fy, 2, 2, '#2E4FA0'); glow(16, 'rgba(200,190,255,'); return; }
      case 'gateOpen': R(3, 10, 3, 2, 'rgba(0,0,0,.25)'); R(10, 4, 2, 2, 'rgba(0,0,0,.25)'); return;
      // Campagne : champs, étangs, réverbères
      case 'crop0': case 'crop1': if (HDON(ctx)) { PMHD.crop(ctx, x, y, d, r, c, t); return; } for (let i = 0; i < 4; i++) { R(i * 4 + 1, 0, 2, T, '#5E4228'); R(i * 4 + 1, 3 + (i % 2) * 6, 2, 3, d === 'crop0' ? '#6EBB4E' : '#E8A23A'); R(i * 4 + 1, 10 - (i % 2) * 6, 2, 3, d === 'crop0' ? '#4E9A3A' : '#D9783F'); } return;
      case 'sea': wave('#2A7FC4', '#BDE6FF'); return;
      case 'sand': if (HDON(ctx)) { PMHD.floor(ctx, x, y, '#E8D49A', r, c); return; } R(0, 0, T, T, '#E8D49A'); return;
      case 'cavewall': R(0, 0, T, T, '#16121E'); R(0, 0, T, 2, '#221C2C'); return;
      case 'cavemouth': case 'dock': if (HDON(ctx)) { const kk = d; PMHD.later(y + 2, () => PMHD.prop(ctx, x, y, kk, t, c)); return; } R(2, 2, 12, 12, '#2A2230'); return;
      case 'dune': tufts('#E8D890', '#B89A50'); return;
      case 'shell': if (HDON(ctx)) { PMHD.prop(ctx, x, y, 'shell', t, c); return; } R(6, 8, 4, 3, '#FFE6D0'); return;
      case 'palm': case 'parasol': case 'lighthouse': if (HDON(ctx)) { const kk = d; PMHD.later(y + 2, () => PMHD.prop(ctx, x, y, kk, t, c)); return; } R(6, 2, 4, 14, '#8A6A42'); return;
      case 'mill': case 'wheel': if (HDON(ctx)) { const kk = d, span = d === 'mill' ? 2 : 3; if (d === 'wheel') for (let i = 0; i < 9; i++) PMHD.plaza(ctx, x + (i % 3) * T, y + Math.floor(i / 3) * T, r, c + i); PMHD.later(y + (span - 1) * T + 2, () => PMHD.prop(ctx, x, y, kk, t, c)); return; } R(0, 0, T, T, '#A8A096'); return;
      case 'millX': case 'wheelX': return; // dessinés avec la case principale
      case 'bridge': if (HDON(ctx)) { PMHD.water(ctx, x, y, '#3E8AC8', '#8FC8F0', t, r, c); PMHD.prop(ctx, x, y, 'bridge', t, c); return; } R(0, 0, T, T, '#A8784A'); return;
      case 'thicket': if (HDON(ctx)) { PMHD.bush(ctx, x, y, '#3C8A4E'); if (Math.floor(t / 300 + c) % 17 === 0) { ctx.fillStyle = 'rgba(255,255,220,.9)'; ctx.fillRect(x + 11, y + 3, 1.5, 1.5); } return; } R(2, 4, 12, 10, '#3C8A4E'); return;
      case 'plaza': if (HDON(ctx)) { PMHD.plaza(ctx, x, y, r, c); return; } R(0, 0, T, T, '#CFC8BA'); return;
      case 'fountain': if (HDON(ctx)) { for (let i = 0; i < 4; i++) PMHD.plaza(ctx, x + (i % 2) * T, y + Math.floor(i / 2) * T, r + Math.floor(i / 2), c + (i % 2)); PMHD.prop(ctx, x, y, 'fountain', t); return; } R(0, 0, T * 2, T * 2, '#8FC8F0'); return;
      case 'fountainX': return; // dessinée avec la fontaine
      case 'bench': case 'bed': case 'stall': if (HDON(ctx)) { PMHD.plaza(ctx, x, y, r, c); PMHD.prop(ctx, x, y, d, t, c); return; } R(2, 4, 12, 8, d === 'bed' ? '#5E9C42' : '#8A6A42'); return;
      case 'pond2': wave('#3E8AC8', '#8FC8F0'); return;
      case 'streetlamp': if (HDON(ctx)) {
        if (PMHD.lamp(ctx, x, y, isNight())) { lights.push([x + 8, y - 7, 32, 'rgba(255,224,138,']); return; }
        PMHD.at(ctx, x, y, (g) => {
          g.fillStyle = 'rgba(10,30,20,.25)'; g.beginPath(); g.ellipse(25, 38, 9, 2.6, -0.1, 0, 7); g.fill();
          const pg = g.createLinearGradient(17, 0, 23, 0); pg.addColorStop(0, '#4A5A66'); pg.addColorStop(1, '#232D35'); g.fillStyle = pg; g.fillRect(18, -6, 4.5, 44);
          g.fillStyle = '#232D35'; g.fillRect(15, 34, 10.5, 4); g.fillRect(13, -10, 14.5, 4);
          g.fillStyle = isNight() ? '#FFE08A' : '#E8E2C4'; g.beginPath(); g.moveTo(14, -6); g.lineTo(26.5, -6); g.lineTo(24, 1); g.lineTo(16.5, 1); g.closePath(); g.fill();
          g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(16, -5, 2, 5);
        });
        lights.push([x + 8, y - 1, 32, 'rgba(255,224,138,']); return;
      }
      R(7, 3, 2, 13, '#2E3A44'); R(5, 0, 6, 4, '#2E3A44'); R(6, 1, 4, 2, isNight() ? '#FFE08A' : '#D8D2B0'); lights.push([x + 8, y + 2, 32, 'rgba(255,224,138,']); return;
    }
    // Repli : herbes/fleurs/obstacles sans habit particulier
    if (cell === 1) tufts(F ? F[1] : '#58C058', F ? F[2] : '#48A848');
    else if (cell === 6) wave('#3E8AC8', '#8FC8F0');
  }

  // ── Façades : bâtiments à porte et maisons des villages ──
  const FACADE = {
    gym:    { roof: '#C8483A', roof2: '#A8382C', wall: '#EADBC0', sign: '#F5CF4A', label: '★' },
    ligue:  { roof: '#6A4AB0', roof2: '#52388E', wall: '#E8E0F0', sign: '#F5CF4A', label: '♛' },
    centre: { roof: '#D9534F', roof2: '#B83E3A', wall: '#F4EFE6', sign: '#FFFFFF', label: '+' },
    dojo:   { roof: '#8A2A20', roof2: '#6A1E16', wall: '#E9D8B0', sign: '#F5CF4A', label: '道' },
    shop:   { roof: '#2A7A8A', roof2: '#1E5E6A', wall: '#F4EFE6', sign: '#F5CF4A', label: '$' },
    tower:  { roof: '#2A2C30', roof2: '#1E2024', wall: '#6B6E76', sign: '#B8BCC4', label: 'G' },
  };
  const HOUSE_ROOFS = ['#B8604A', '#4E6A9A', '#6A8A4A', '#8A5A8A'];
  function drawFacade(ctx, b, T, t, pulse) {
    const x = (b.c0 - _pmMapViewX) * T, y = (b.r0 - _pmMapViewY) * T, w = (b.c1 - b.c0) * T, h = (b.r1 - b.r0) * T;
    const R = (a, bb, ww, hh, col) => { ctx.fillStyle = col; ctx.fillRect(x + a, y + bb, ww, hh); };
    if (HDON(ctx)) {
      const step0 = currentStep();
      PMHD.facade(ctx, b, x, y, w, h, { night: isNight(), pulse, hot: b.kind === 'tower' && step0 && (step0.kind === 'boss' || step0.kind === 'epilogue') });
      return;
    }
    if (b.kind === 'house' || b.kind === 'immeuble') {
      const roof = b.kind === 'immeuble' ? '#5F6D7A' : HOUSE_ROOFS[b.hue % 4];
      const wall = b.kind === 'immeuble' ? '#E4D8BE' : ['#F4EFE6', '#EADBC0', '#F0E2D0', '#E8E4DA'][b.hue % 4];
      R(0, 12, w, h - 12, wall);
      ctx.fillStyle = roof; ctx.beginPath(); ctx.moveTo(x - 2, y + 13); ctx.lineTo(x + 6, y - 4); ctx.lineTo(x + w - 6, y - 4); ctx.lineTo(x + w + 2, y + 13); ctx.fill();
      R(4, -4, w - 8, 2, 'rgba(255,255,255,.18)');
      const win = isNight() ? '#FFE08A' : '#9DB6FF';
      for (let i = 0; i < b.c1 - b.c0 + (b.kind === 'house' ? 0 : 0); i++) { if (i === 1 && b.kind === 'house') { R(i * T + 5, h - 11, 6, 11, '#6B4A2A'); continue; } R(i * T + 4, 16, 8, 7, win); R(i * T + 4, 19, 8, 1, '#3A3A48'); if (b.kind === 'immeuble') R(i * T + 3, 23, 10, 2, '#2E3A44'); }
      if (b.kind === 'immeuble') { R(0, 12, w, 2, '#C8BCA2'); R(w / 2 - 4, h - 10, 8, 10, '#3A3A48'); }
      R(w - 6, -8, 4, 6, '#8A5A44');
      return;
    }
    const S = FACADE[b.kind]; if (!S) return;
    const top = b.kind === 'tower' ? -T : -8;
    // mur
    R(0, 4, w, h - 4, S.wall); R(0, h - 3, w, 3, 'rgba(0,0,0,.18)');
    // toit qui déborde au-dessus du bâtiment
    if (b.kind === 'dojo') { ctx.fillStyle = S.roof; ctx.beginPath(); ctx.moveTo(x - 6, y + 8); ctx.quadraticCurveTo(x + w / 2, y + top - 4, x + w + 6, y + 8); ctx.lineTo(x + w + 6, y + 12); ctx.lineTo(x - 6, y + 12); ctx.fill(); }
    else if (b.kind === 'tower') { R(0, top, w, h - top, S.wall); R(0, top, w, 4, S.roof); for (let rr = 0; rr < (h - top) / 10 - 1; rr++) for (let cc = 0; cc < 4; cc++) R(4 + cc * (w - 8) / 4, top + 7 + rr * 10, 6, 5, isNight() ? '#FFE08A' : '#9AA0AC'); }
    else { R(-3, top, w + 6, 12, S.roof); R(-3, top + 10, w + 6, 3, S.roof2); for (let i = -3; i < w + 3; i += 6) R(i, top + 2, 1, 8, S.roof2); }
    if (b.kind === 'ligue') { for (let i = 0; i < w; i += 12) R(i + 3, 8, 4, h - 12, '#CFC4E2'); }
    if (b.kind === 'shop') { for (let i = 0; i < w; i += 8) R(i, 8, 4, 5, i % 16 ? '#F4EFE6' : '#2A7A8A'); }
    if (b.kind === 'centre') { R(w / 2 - 9, top + 1, 18, 9, '#FFFFFF'); R(w / 2 - 2, top + 2, 4, 7, '#4EB84E'); R(w / 2 - 6, top + 4, 12, 3, '#4EB84E'); }
    // fenêtres
    const win = isNight() ? '#FFE08A' : '#9DB6FF';
    if (b.kind !== 'tower') for (let i = 0; i < (b.c1 - b.c0); i++) if (i * T + 8 !== (b.door[1] - b.c0) * T + 8) R(i * T + 4, 16, 8, 8, win);
    // enseigne
    if (b.kind !== 'centre') { R(w / 2 - 7, 3, 14, 11, '#2A2C30'); ctx.fillStyle = S.sign; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(S.label, x + w / 2, y + 12); ctx.textAlign = 'left'; }
    // porte
    const dx = (b.door[1] - b.c0) * T, dy = (b.door[0] - b.r0) * T;
    const step = currentStep();
    const hot = b.kind === 'tower' && step && (step.kind === 'boss' || step.kind === 'epilogue');
    R(dx + 3, dy + 2, 10, 14, '#3A2A20'); R(dx + 4, dy + 3, 8, 13, hot ? `rgba(255,124,134,${0.5 + pulse * 0.5})` : '#5A4030');
    R(dx + 10, dy + 9, 1, 2, '#F5CF4A');
  }


  /* ── Mini-carte et carte du monde ── */
  const MINI_K = 2;
  function cellColor(M, X, r, c) {
    const cell = M.grid[r][c], z = M.zones[r][c], d = X && X.deco[r][c];
    const r3 = M.mapId === 'r3';
    if ([3, 4, 5, 12, 15, 18].includes(cell)) return '#F5CF4A';
    if ([10, 11, 16, 17].includes(cell)) return '#FF7C86';
    if (cell === 20 || cell === 14) return '#F4EFE6';
    if (cell === 13) return '#C8884A';
    if (cell === 2 || d === 'bldg') return '#E8DCC4';
    if (cell === 7) return r3 ? '#8A847A' : '#D8C088';
    if (d === 'lava') return '#E8602A';
    if (d === 'ice') return '#BFE3F4';
    if (cell === 6) return r3 && d !== 'basin' ? '#2F6672' : d === 'swamp' ? '#2A3A30' : '#3E8AC8';
    const F = ZFLOOR[z] || (r3 && z ? [R3_ZONES[z].ground, R3_ZONES[z].grass2, R3_ZONES[z].grass1] : null);
    if (cell === 8) return F ? shadeHex(F[0], -0.35) : r3 ? '#6E8A5A' : '#2E7A2E';
    if (cell === 1) return F ? F[2] : '#4E9A3A';
    return F ? F[0] : r3 ? '#7A746B' : '#78C850';
  }
  function shadeHex(hex, k) { const n = parseInt(hex.slice(1), 16); const f = (v) => Math.max(0, Math.min(255, Math.round(v * (1 + k)))); return '#' + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map((v) => v.toString(16).padStart(2, '0')).join(''); }
  function miniImage(M, k) {
    const X = MAPX[M.mapId];
    const key = 'mini' + k;
    if (X && X[key]) return X[key];
    const cv = document.createElement('canvas'); cv.width = M.W * k; cv.height = M.H * k;
    const g = cv.getContext('2d');
    for (let r = 0; r < M.H; r++) for (let c = 0; c < M.W; c++) { g.fillStyle = cellColor(M, X, r, c); g.fillRect(c * k, r * k, k, k); }
    if (X) X[key] = cv;
    return cv;
  }
  function visitedSet(mapId) {
    const p = pmGetPlayer(); if (!p) return new Set();
    p.s4 = p.s4 || {}; p.s4.visited = p.s4.visited || {};
    return new Set(p.s4.visited[mapId] || []);
  }
  function markVisited(mapId, zone) {
    if (!zone) return;
    const p = pmGetPlayer(); if (!p) return;
    p.s4 = p.s4 || {}; p.s4.visited = p.s4.visited || {};
    const list = p.s4.visited[mapId] || (p.s4.visited[mapId] = []);
    if (!list.includes(zone)) { list.push(zone); pmSavePlayer(p); }
  }
  function storyTarget(M) {
    const step = currentStep(); if (!step || !step.npc) return null;
    const dict = storyDictFor(M.mapId);
    const k = Object.keys(dict).find((kk) => dict[kk] === step.npc);
    return k ? k.split(',').map(Number) : null;
  }
  /* ── Guide d'histoire (déc. 2026) : objectif posé sur la carte, bulle « ! » et flèche vers la cible ── */
  function questMark(ctx, cx, cy) {
    ctx.save();
    ctx.fillStyle = '#0D1712'; ctx.beginPath(); ctx.arc(cx, cy, 7.4, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx - 3.6, cy + 5.6); ctx.lineTo(cx + 3.6, cy + 5.6); ctx.lineTo(cx, cy + 11); ctx.fill();
    ctx.fillStyle = '#F5CF4A'; ctx.beginPath(); ctx.arc(cx, cy, 6.2, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx - 2.2, cy + 5.4); ctx.lineTo(cx + 2.2, cy + 5.4); ctx.lineTo(cx, cy + 9); ctx.fill();
    ctx.fillStyle = '#0D1712'; ctx.fillRect(cx - 1.1, cy - 4, 2.2, 5); ctx.fillRect(cx - 1.1, cy + 2.2, 2.2, 2.2);
    ctx.restore();
  }
  const REGION = { r1: 'Région 1', r2: 'Terres de PomStud', r3: 'Grande Ceinture', r4: 'Archipel des Agrumes' };
  const stepLocked = (step) => step.chapter.needs === 'r3' && !FEAT().r3;
  const stepMap = (step) => (step.npc ? NPCS[step.npc].map : step.map || (step.region ? 'r' + step.region : step.kind === 'boss' || step.kind === 'epilogue' ? 'r3' : null));
  function nearestCell(M, codes) {
    let best = null, bd = 1e9;
    for (let r = 0; r < M.H; r++) for (let c = 0; c < M.W; c++) if (codes.includes(M.grid[r][c])) { const d = Math.hypot(r - _pmMapPlayer.r, c - _pmMapPlayer.c); if (d < bd) { bd = d; best = [r, c]; } }
    return best;
  }
  // Où aller maintenant : le personnage, l'arène, la tour, ou le passage vers la bonne région
  function guideTarget(M, step) {
    const want = stepMap(step), here = M.mapId;
    if (DUNGEONS[here]) return nearestCell(M, [36]);
    if (!want || want === here) return step.npc ? storyTarget(M) : step.kind === 'badges' ? nearestCell(M, [3]) : step.kind === 'boss' || step.kind === 'epilogue' ? nearestCell(M, [18]) : null;
    if (here === 'r4') return nearestCell(M, [35]);
    if (here === 'r1') return nearestCell(M, [10]);
    if (here === 'r3') return nearestCell(M, [17]);
    return nearestCell(M, want === 'r1' ? [11] : want === 'r4' ? [34] : [16]);
  }
  let G_KEY = '', G_TGT = null, G_CENTRE = false;
  // Sous l'objectif : la vie de l'équipe (touche : la flèche mène au Centre) et le nombre de joueurs présents
  function chips(wrap) {
    let el = wrap.querySelector('.pm-s4-chips');
    if (!el) {
      wrap.insertAdjacentHTML('beforeend', '<div class="pm-s4-chips"><button type="button" class="pm-s4-team"></button><button type="button" class="pm-s4-here"></button></div>'); el = wrap.querySelector('.pm-s4-chips');
      el.firstElementChild.addEventListener('click', () => { G_CENTRE = !G_CENTRE; G_KEY = ''; });
      el.lastElementChild.addEventListener('click', () => window.pmPeersList && window.pmPeersList());
    }
    const bar = wrap.querySelector('.pm-s4-obj'), top = bar.hidden ? 8 : bar.offsetTop + bar.offsetHeight + 6;
    if (el.dataset.top !== String(top)) { el.dataset.top = top; el.style.top = top + 'px'; }
    const team = pmGetTeam(pmGetPlayer()), rs = team.map(pmHpr), low = rs.length && rs.reduce((a, b) => a + b, 0) / rs.length < 0.4;
    if (G_CENTRE && rs.every((r) => r >= 1)) { G_CENTRE = false; G_KEY = ''; }
    const key = rs.join() + G_CENTRE + PEERS.size; if (el.dataset.k === key) return; el.dataset.k = key;
    const b = el.firstElementChild, n = PEERS.size;
    b.classList.toggle('low', !!low); b.setAttribute('aria-label', 'Vie de l’équipe : montrer le Centre PokePom');
    b.innerHTML = rs.map((r) => `<i><u style="width:${Math.round(r * 100)}%;background:${r > 0.5 ? '#86D19A' : r > 0.2 ? '#F5CF4A' : '#FF5A6A'}"></u></i>`).join('') + (G_CENTRE ? '<em>→ Centre</em>' : low ? '<em>À soigner</em>' : '');
    el.lastElementChild.hidden = !n; el.lastElementChild.textContent = n > 1 ? `${n} joueurs ici` : '1 joueur ici';
  }
  function guide(M) {
    const wrap = document.querySelector('.pm-mapwrap'); if (!wrap) return;
    let bar = wrap.querySelector('.pm-s4-obj'), arrow = wrap.querySelector('.pm-s4-arrow');
    const step = currentStep(), show = !!step && !stepLocked(step);
    if (!bar) {
      G_KEY = '';
      wrap.insertAdjacentHTML('beforeend', '<button type="button" class="pm-s4-obj" aria-label="Objectif : ouvrir le journal"><i aria-hidden="true">!</i><span></span></button><div class="pm-s4-arrow" aria-hidden="true"><i></i><b></b></div>');
      bar = wrap.querySelector('.pm-s4-obj'); arrow = wrap.querySelector('.pm-s4-arrow');
      bar.addEventListener('click', () => window.pmS4Journal());
    }
    const key = [M.mapId, step && step.id, step && step.kind === 'capture' ? story().counts.capture || 0 : 0, _pmMapPlayer.r, _pmMapPlayer.c].join();
    if (key !== G_KEY) {
      G_KEY = key; G_TGT = G_CENTRE ? nearestCell(M, [5]) : show ? guideTarget(M, step) : null;
      const want = show && stepMap(step), away = want && want !== M.mapId && !DUNGEONS[M.mapId];
      const txt = show ? step.goal + stepProgress(step) + (away ? ` → ${REGION[want]}` : '') : '';
      const sp = bar.querySelector('span'); if (sp.textContent !== txt) sp.textContent = txt;
      bar.hidden = !show;
      // le panneau au-dessus de la carte suit aussi, sans attendre de recharger l'écran
      const panel = document.querySelector('.pm-home > .pm-s4-story');
      if (panel && panel.dataset.step !== String(step ? step.id : '')) panel.outerHTML = storyPanel();
    }
    // flèche au bord de l'écran quand la cible n'est pas visible
    chips(wrap);
    if (!G_TGT) { arrow.hidden = true; return; }
    const cv = _pmMapCanvas, kk = +cv.dataset.k || 1, T = PM_TILE, cam = window.PM_CAM || { ox: 0, oy: 0 };
    const fx = ((G_TGT[1] + 0.5 - _pmMapViewX) * T - cam.ox) / (cv.width / kk), fy = ((G_TGT[0] + 0.5 - _pmMapViewY) * T - cam.oy) / (cv.height / kk);
    if (fx > 0.03 && fx < 0.97 && fy > 0.06 && fy < 0.97) { arrow.hidden = true; return; }
    const W = wrap.clientWidth, H = wrap.clientHeight, dx = (fx - 0.5) * W, dy = (fy - 0.5) * H;
    const k = Math.min((W / 2 - 34) / Math.max(1, Math.abs(dx)), (H / 2 - 34) / Math.max(1, Math.abs(dy)));
    arrow.hidden = false;
    arrow.style.transform = `translate(${Math.round(W / 2 + dx * k)}px,${Math.round(H / 2 + dy * k)}px)`;
    arrow.firstElementChild.style.transform = `rotate(${Math.round(Math.atan2(dy, dx) * 57.3)}deg)`;
    const n = String(Math.abs(G_TGT[0] - _pmMapPlayer.r) + Math.abs(G_TGT[1] - _pmMapPlayer.c)); if (arrow.lastElementChild.textContent !== n) arrow.lastElementChild.textContent = n;
  }
  function drawMinimap(M) {
    const mm = document.getElementById('pm-s4-mini'); if (!mm) return;
    const img = miniImage(M, MINI_K);
    if (mm.width !== img.width) { mm.width = img.width; mm.height = img.height; }
    const g = mm.getContext('2d');
    g.drawImage(img, 0, 0);
    // champ de vision
    const cv = _pmMapCanvas, T = PM_TILE;
    g.strokeStyle = 'rgba(244,239,230,.8)'; g.lineWidth = 1;
    const kk = +cv.dataset.k || 1; g.strokeRect(_pmMapViewX * MINI_K + 0.5, _pmMapViewY * MINI_K + 0.5, (cv.width / kk / T) * MINI_K, (cv.height / kk / T) * MINI_K);
    const tg = storyTarget(M);
    const blink = Math.floor(Date.now() / 350) % 2;
    if (tg) { g.fillStyle = blink ? '#F5CF4A' : '#FF7C86'; g.fillRect(tg[1] * MINI_K - 1, tg[0] * MINI_K - 1, MINI_K + 2, MINI_K + 2); }
    g.fillStyle = blink ? '#FFFFFF' : '#FF7C86'; g.fillRect(_pmMapPlayer.c * MINI_K - 1, _pmMapPlayer.r * MINI_K - 1, MINI_K + 2, MINI_K + 2);
  }
  const zoneLabel = (M, z) => (M.zoneDefs && M.zoneDefs[z] ? M.zoneDefs[z].label : z);
  window.pmS4WorldMap = function () {
    const M = pmGetActiveMapData();
    const k = 7, img = miniImage(M, k), seen = visitedSet(M.mapId);
    const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
    const g = cv.getContext('2d'); g.drawImage(img, 0, 0);
    const boxes = zoneBoxes(M.zones, M.H, M.W);
    for (const [z, b] of Object.entries(boxes)) {
      const x = b.c0 * k, y = b.r0 * k, w = (b.c1 - b.c0) * k, h = (b.r1 - b.r0) * k;
      if (!seen.has(z)) {
        g.fillStyle = 'rgba(13,23,18,.86)'; g.fillRect(x, y, w, h);
        g.strokeStyle = 'rgba(244,239,230,.18)'; for (let i = -h; i < w; i += 10) { g.beginPath(); g.moveTo(x + Math.max(0, i), y + Math.max(0, -i)); g.lineTo(x + Math.min(w, i + h), y + Math.min(h, h - (i + h - Math.min(w, i + h)))); g.stroke(); }
      }
      g.font = 'bold 13px "Bricolage Grotesque", sans-serif'; g.textAlign = 'center';
      const label = seen.has(z) ? zoneLabel(M, z) : '???';
      const tw = g.measureText(label).width + 14;
      g.fillStyle = 'rgba(13,23,18,.8)'; g.fillRect(x + w / 2 - tw / 2, y + h / 2 - 11, tw, 20);
      g.fillStyle = seen.has(z) ? '#F4EFE6' : '#A3B4A8'; g.fillText(label, x + w / 2, y + h / 2 + 4);
    }
    const tg = storyTarget(M);
    if (tg) { g.fillStyle = '#F5CF4A'; g.beginPath(); g.arc(tg[1] * k + k / 2, tg[0] * k + k / 2, 6, 0, 7); g.fill(); }
    g.fillStyle = '#FF7C86'; g.strokeStyle = '#FFFFFF'; g.lineWidth = 2; g.beginPath(); g.arc(_pmMapPlayer.c * k + k / 2, _pmMapPlayer.r * k + k / 2, 7, 0, 7); g.fill(); g.stroke();
    const names = { r1: 'Région 1 · Pomel World', r2: 'Région 2 · Terres de PomStud', r3: 'Région 3 · La Grande Ceinture' };
    const total = Object.keys(boxes).length;
    const ov = document.createElement('div'); ov.className = 'pm-s4-modal';
    ov.innerHTML = `<div class="pm-s4-box" style="width:min(980px,100%)"><div class="pm-s4-row"><div class="pm-s4-chap"><span>Carte</span><b>${names[M.mapId] || 'Carte'}</b></div><button class="pm-btn" data-close>Fermer</button></div>
      <div class="pm-s4-wm"></div>
      <div class="pm-s4-row" style="font-size:13px;color:var(--muted,#A3B4A8)"><span>Zones explorées : <b style="color:var(--text,#F4EFE6)">${[...seen].filter((z) => boxes[z]).length} / ${total}</b></span><span><i class="pm-s4-dot" style="background:#FF7C86"></i>Toi <i class="pm-s4-dot" style="background:#F5CF4A"></i>Histoire et bâtiments <i class="pm-s4-dot" style="background:#FF7C86;border-radius:2px"></i>Passages</span></div></div>`;
    cv.style.cssText = 'width:100%;height:auto;image-rendering:pixelated;border-radius:12px;display:block';
    ov.querySelector('.pm-s4-wm').appendChild(cv);
    ov.addEventListener('click', (e) => { if (e.target === ov || e.target.closest('[data-close]')) ov.remove(); });
    document.body.appendChild(ov);
  };


  /* ── Obstacles à badges et zones secrètes ── */
  const GATES = {
    21: { need: 9,  title: 'Rocher énorme',      no: 'Un rocher énorme bloque le passage. Il faudrait des PokePoms bien plus forts : 9 badges au total.', yes: 'Tes PokePoms poussent le rocher de toutes leurs forces. Il roule sur le côté : un passage s’ouvre !' },
    22: { need: 2,  title: 'Buisson d’épines',    no: 'Un buisson d’épines barre le chemin. Avec 2 badges, tes PokePoms sauront le tailler.', yes: 'Tes PokePoms taillent le buisson. Derrière, une clairière que personne n’a vue depuis longtemps.' },
    24: { need: 10, title: 'Grille rouillée',     no: 'Une grille rouillée, fermée par un vieux cadenas. Il faudrait 10 badges pour qu’on te prête la clé.', yes: 'Le cadenas cède dans un grincement. La grille s’ouvre sur un quai que plus aucun train ne dessert.' },
  };
  const SECRET_ZONES = {
    clairiere:      { map: 'r1', species: 'pepinelle', def: { label: 'Clairière cachée', grass1: '#5FB04E', grass2: '#7ED05E', ground: '#4E9A3A', types: ['plante', 'lumiere'], legendRate: 0 } },
    grotte_cristal: { map: 'r2', species: 'quartzine', def: { label: 'Grotte de cristal', grass1: '#5E6A9A', grass2: '#7A86B8', ground: '#3E4670', types: ['glace', 'lumiere'], legendRate: 0 } },
    quai_fantome:   { map: 'r3', species: 'ticketome', def: { label: 'Quai fantôme', grass1: '#4A4458', grass2: '#5E586E', ground: '#35303F', types: ['ombre', 'air'], water: 0 } },
  };
  // Nouveaux lieux (déc. 2026) : biomes et clairières cachées
  Object.assign(SECRET_ZONES, {
    lucioles: { map: 'r1', species: null, def: { label: 'Clairière des lucioles', grass1: '#4E9A4E', grass2: '#6EBE6A', ground: '#3E7E42', types: ['lumiere', 'plante'], legendRate: 0 } },
    source:   { map: 'r2', species: null, def: { label: 'Source cachée', grass1: '#4E8A9A', grass2: '#6EAABA', ground: '#3E6E7A', types: ['eau', 'glace'], legendRate: 0 } },
    toit_secret: { map: 'r3', species: null, def: { label: 'Jardin suspendu', grass1: '#5E8A4E', grass2: '#7EAA6A', ground: '#4E6E42', types: ['air', 'plante'], water: 0 } },
  });
  Object.assign(PM_ZONES, {
    plage: { label: 'Plage du Lac', grass1: '#C8B070', grass2: '#E0CC8A', ground: '#E8D49A', types: ['eau', 'lumiere'], legendRate: 0 },
    lucioles: SECRET_ZONES.lucioles.def,
  });
  Object.assign(PM_R2_ZONES, {
    ile_phare: { label: 'Île du Phare', grass1: '#6EA860', grass2: '#88C478', ground: '#7CB86A', types: ['eau', 'air'], legendRate: 0.03 },
    source: SECRET_ZONES.source.def,
  });
  Object.assign(R3_ZONES, { toit_secret: SECRET_ZONES.toit_secret.def });
  ZFLOOR.plage = ['#E8D49A', '#F0DEAA', '#D8C084'];
  ZFLOOR.ile_phare = ['#7CB86A', '#8CC87A', '#6CA85A'];
  ZFLOOR.lucioles = ['#3E7E42', '#4E8E52', '#2E6E32'];
  ZFLOOR.source = ['#3E6E7A', '#4E7E8A', '#2E5E6A'];
  ZFLOOR.toit_secret = ['#4E6E42', '#5E7E52', '#3E5E32'];
  Object.assign(PM_ZONES, { clairiere: SECRET_ZONES.clairiere.def });
  Object.assign(PM_R2_ZONES, { grotte_cristal: SECRET_ZONES.grotte_cristal.def });
  Object.assign(R3_ZONES, { quai_fantome: SECRET_ZONES.quai_fantome.def });
  ZFLOOR.clairiere = ['#4E9A3A', '#5FB04E', '#3E8A2E'];
  ZFLOOR.grotte_cristal = ['#3E4670', '#4E5888', '#2E3458'];
  ZFLOOR.quai_fantome = ['#35303F', '#423C4E', '#2A2632'];

  // Une poche fermée dans un coin de zone, avec une seule entrée gardée
  function carvePocket(grid, zones, deco, W, H, zoneId, secretId, gate, ring, inner) {
    const b = zoneBoxes(zones, H, W)[zoneId]; if (!b) return null;
    const h = 5, w = 7;
    // avec les zones organiques, les coins ont souvent disparu : on essaie aussi toutes les positions de la zone
    const corners = [[b.r0, b.c1 - w], [b.r0, b.c0], [b.r1 - h, b.c0], [b.r1 - h, b.c1 - w]];
    for (let r = b.r0; r <= b.r1 - h; r++) for (let c = b.c0; c <= b.c1 - w; c++) corners.push([r, c]);
    for (const [r0, c0] of corners) {
      let okk = true;
      for (let dr = -1; dr <= h && okk; dr++) for (let dc = -1; dc <= w && okk; dc++) {
        const r = r0 + dr, c = c0 + dc;
        if (r < 1 || c < 1 || r >= H - 1 || c >= W - 1) { if (dr >= 0 && dr < h && dc >= 0 && dc < w) okk = false; continue; }
        if (dr >= 0 && dr < h && dc >= 0 && dc < w && zones[r][c] !== zoneId) okk = false;
        if (![0, 1, 6, 8, 9].includes(grid[r][c])) okk = false;
      }
      if (!okk) continue;
      // l'entrée : au milieu du côté qui donne vers le centre de la zone
      const towardDown = r0 + h / 2 < (b.r0 + b.r1) / 2;
      const gr = towardDown ? r0 + h - 1 : r0, gc = c0 + Math.floor(w / 2);
      for (let dr = 0; dr < h; dr++) for (let dc = 0; dc < w; dc++) {
        const r = r0 + dr, c = c0 + dc, edge = dr === 0 || dc === 0 || dr === h - 1 || dc === w - 1;
        if (edge) { grid[r][c] = 8; deco[r][c] = ring; }
        else { grid[r][c] = (dr + dc) % 4 === 0 ? 9 : 1; deco[r][c] = grid[r][c] === 9 ? inner + 'Flower' : inner; zones[r][c] = secretId; }
      }
      grid[gr][gc] = gate; deco[gr][gc] = null;
      const outR = towardDown ? gr + 1 : gr - 1;
      if (grid[outR] && [6, 8].includes(grid[outR][gc])) { grid[outR][gc] = 0; deco[outR][gc] = null; }
      return { r: gr, c: gc };
    }
    return null;
  }

  function clearedSet(mapId) { const p = pmGetPlayer(); return new Set(((p && p.s4 && p.s4.cleared) || {})[mapId] || []); }
  function applyCleared(M) {
    const X = MAPX[M.mapId]; if (!X || X.clearedApplied) return;
    X.clearedApplied = true;
    clearedSet(M.mapId).forEach((k) => { const [r, c] = k.split(',').map(Number); if (GATES[M.grid[r] && M.grid[r][c]]) { M.grid[r][c] = 0; X.deco[r][c] = 'gateOpen'; } });
  }
  function badgeTotal(p) { return (p.badges || []).length + (p.badgesR2 || []).length; }
  function tryGate(M, r, c, cell) {
    const G = GATES[cell], p = pmGetPlayer();
    if (badgeTotal(p) < G.need && !window.PM_TEST_ALL) { say(G.title, [G.no]); return; }
    sfx('gate');
    say(G.title, [G.yes], () => {
      M.grid[r][c] = 0; MAPX[M.mapId].deco[r][c] = 'gateOpen';
      p.s4 = p.s4 || {}; p.s4.cleared = p.s4.cleared || {};
      (p.s4.cleared[M.mapId] = p.s4.cleared[M.mapId] || []).push(r + ',' + c);
      pmSavePlayer(p); pmRenderMap();
    });
  }
  function drawGate(ctx, x, y, cell, t) {
    const R = (a, b, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x + a, y + b, w, h); };
    if (cell === 21) { R(1, 3, 14, 13, '#6E6A64'); R(2, 2, 10, 4, '#8E8A82'); R(5, 8, 5, 1, '#4E4A44'); R(9, 9, 1, 4, '#4E4A44'); R(11, 4, 3, 3, '#A09C92'); }
    else if (cell === 22) { ctx.fillStyle = '#2E5A28'; ctx.beginPath(); ctx.arc(x + 8, y + 9, 7, 0, 7); ctx.fill(); R(3, 4, 10, 10, '#3E6A30'); for (const [a, b] of [[2, 6], [12, 5], [7, 2], [4, 12], [11, 12], [8, 8]]) R(a, b, 2, 2, '#B86ACF'); }
    else if (cell === 24) { R(0, 0, 16, 16, '#35303F'); for (let i = 1; i < 16; i += 4) R(i, 0, 2, 16, '#8A5A3A'); R(0, 2, 16, 2, '#6E4A30'); R(0, 12, 16, 2, '#6E4A30'); R(6, 6, 5, 5, '#C8A040'); R(7, 4, 3, 3, '#C8A040'); R(8, 8, 1, 2, '#2A2622'); }
    // petite lueur pour signaler qu'il y a quelque chose
    const k = 0.25 + Math.abs(Math.sin(t / 600)) * 0.35; ctx.fillStyle = `rgba(245,207,74,${k})`; ctx.fillRect(x + 13, y + 1, 2, 2);
  }
  function secretEncounter(zone, orig) {
    const S = SECRET_ZONES[zone];
    if (!S) return orig(zone);
    const p = pmGetPlayer(), team = pmGetTeam(p);
    const avg = team.length ? Math.floor(team.reduce((s, x) => s + x.level, 0) / team.length) : 5;
    if (S.species && Math.random() < 0.55) return pmCreatePokePomInstance(S.species, Math.max(5, Math.min(PM_LEVEL_MAX, avg + 1)));
    const pool = PM_DEX_IDS.filter((id) => { const d = PM_DEX[id]; return S.def.types.includes(d.type) && !d.isEvolution && !d.legendary && !d.secret && d.region !== 4; });
    return pmCreatePokePomInstance(pool[Math.floor(Math.random() * pool.length)] || S.species, Math.max(3, Math.min(PM_LEVEL_MAX, avg)));
  }


  /* ── Météo, dresseurs, passants, objets cachés ── */
  const WEATHER = {
    clair: { icon: '⛅', label: 'Temps clair', type: null }, soleil: { icon: '☀️', label: 'Grand soleil', type: 'feu' }, pluie: { icon: '🌧️', label: 'Pluie', type: 'eau' },
    orage: { icon: '⛈️', label: 'Orage', type: 'electrique' }, neige: { icon: '❄️', label: 'Neige', type: 'glace' }, brouillard: { icon: '🌫️', label: 'Brouillard', type: 'ombre' },
    vent: { icon: '🍃', label: 'Grand vent', type: 'air' }, cendres: { icon: '🌋', label: 'Pluie de cendres', type: 'feu' },
  };
  const CLIMATE = {
    elementaire: ['clair', 'pluie', 'soleil', 'orage'], montagne: ['vent', 'brouillard', 'neige', 'clair'], lumiere: ['soleil', 'clair', 'soleil', 'vent'], grotte: ['clair'],
    bois_aelmoria: ['pluie', 'brouillard', 'clair'], cendrelande: ['cendres', 'soleil', 'cendres'], glaciers_vorh: ['neige', 'neige', 'vent', 'clair'], mines_orichal: ['clair'],
    hauteurs_solenne: ['soleil', 'vent', 'clair', 'orage'], marais_oblivion: ['brouillard', 'pluie', 'brouillard'],
    faubourg: ['clair', 'pluie', 'brouillard'], serres: ['clair', 'soleil'], toits: ['vent', 'pluie', 'clair', 'orage'], canal: ['clair', 'pluie', 'brouillard'], catacombes: ['clair'],
  };
  // Change toutes les 6 heures, identique pour tout le monde
  function weatherFor(zone) {
    if (window.PM_S4_WEATHER) return window.PM_S4_WEATHER;
    const list = CLIMATE[zone]; if (!list) return 'clair';
    const d = new Date(), slot = Math.floor(d.getTime() / (6 * 3600 * 1000));
    let h = 0; for (const ch of zone + slot) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return list[h % list.length];
  }
  function boostedPick(inst, zone, mapId) {
    if (!inst || SECRET_ZONES[zone]) return inst;
    const w = WEATHER[weatherFor(zone)];
    const want = Math.random() < 0.35 && w.type ? w.type : isNight() && Math.random() < 0.25 ? 'ombre' : null;
    if (!want || PM_DEX[inst.pokepomId].type === want || PM_DEX[inst.pokepomId].legendary) return inst;
    const pool = pmFilterCandidatesForMap(PM_DEX_IDS.filter((id) => { const d = PM_DEX[id]; return d.type === want && !d.isEvolution && !d.legendary && !d.secret; }), mapId);
    if (!pool.length) return inst;
    return pmCreatePokePomInstance(pool[Math.floor(Math.random() * pool.length)], inst.level);
  }
  // Particules de météo, sur tout l'écran de la carte
  const FX = Array.from({ length: 90 }, (_, i) => ({ x: Math.random(), y: Math.random(), s: 0.6 + Math.random() * 0.8, k: i }));
  function weatherFx(ctx, canvas, w, t) {
    const kk = +canvas.dataset.k || 1, W = canvas.width / kk, H = canvas.height / kk;
    if (w === 'pluie' || w === 'orage') {
      ctx.strokeStyle = 'rgba(170,200,255,.55)'; ctx.lineWidth = 1; ctx.beginPath();
      FX.forEach((p) => { const y = ((p.y + t / (900 / p.s)) % 1) * H, x = ((p.x + t / 9000) % 1) * W; ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 9); });
      ctx.stroke(); ctx.fillStyle = 'rgba(20,30,60,.16)'; ctx.fillRect(0, 0, W, H);
      if (w === 'orage') { const k = t % 9000; if (k < 120) { ctx.fillStyle = `rgba(255,255,240,${0.35 * (1 - k / 120)})`; ctx.fillRect(0, 0, W, H); } }
    } else if (w === 'neige' || w === 'cendres') {
      ctx.fillStyle = w === 'neige' ? 'rgba(255,255,255,.85)' : 'rgba(90,80,80,.7)';
      FX.forEach((p) => { const y = ((p.y + t / (6000 / p.s)) % 1) * H, x = ((p.x + Math.sin(t / 1400 + p.k) * 0.01) % 1 + 1) % 1 * W; ctx.fillRect(x, y, p.s > 1 ? 2 : 1, p.s > 1 ? 2 : 1); });
      if (w === 'cendres') { ctx.fillStyle = 'rgba(120,40,20,.12)'; ctx.fillRect(0, 0, W, H); }
    } else if (w === 'brouillard') {
      for (let i = 0; i < 4; i++) { const y = (i / 4) * H + Math.sin(t / 3000 + i) * 20; const g = ctx.createLinearGradient(0, y - 40, 0, y + 40); g.addColorStop(0, 'rgba(200,210,220,0)'); g.addColorStop(0.5, 'rgba(200,210,220,.22)'); g.addColorStop(1, 'rgba(200,210,220,0)'); ctx.fillStyle = g; ctx.fillRect(0, y - 40, W, 80); }
    } else if (w === 'vent') {
      ctx.fillStyle = 'rgba(140,200,110,.8)';
      FX.slice(0, 24).forEach((p) => { const x = ((p.x + t / (1800 / p.s)) % 1) * W, y = ((p.y + Math.sin(t / 500 + p.k) * 0.02) % 1 + 1) % 1 * H; ctx.fillRect(x, y, 3, 2); });
      ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); FX.slice(24, 34).forEach((p) => { const x = ((p.x + t / 700) % 1) * W, y = p.y * H; ctx.moveTo(x, y); ctx.lineTo(x + 18, y); }); ctx.stroke();
    } else if (w === 'soleil') {
      const g = ctx.createRadialGradient(W * 0.85, -20, 0, W * 0.85, -20, H); g.addColorStop(0, 'rgba(255,230,150,.28)'); g.addColorStop(1, 'rgba(255,230,150,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
  }

  const TRAINER_NAMES = ['Stagiaire Lucas', 'Comptable Odile', 'Graphiste Inès', 'Commercial Bruno', 'Cheffe de projet Malika', 'Assistante Clara', 'Coursier Théo', 'DSI Fabrice', 'RH Nadia', 'Livreur Sami', 'Ingé son Léa', 'Barista Hugo', 'Juriste Paul', 'Community manager Zoé', 'Vigile Marcel', 'Standardiste Josy', 'Data analyst Kenza', 'Imprimeur Gérard'];
  const TRAINER_LINES = [
    'Hé ! Tu n’as pas une réunion, toi ? Moi j’ai un combat.', 'Mon PokePom a fait un séminaire de motivation. Tu vas voir.', 'J’ai posé ma RTT pour être là. Ne me déçois pas.',
    'On a dit pas de PokePoms au bureau. Donc on fait ça dehors.', 'Je t’attendais depuis la pause café.', 'Un combat, et après je retourne sur mon tableur.',
    'Mes PokePoms sont en télétravail… sauf aujourd’hui.', 'Je relis tes coups comme je relis les factures : ligne par ligne.',
  ];
  const TRAINER_LOOKS = [['#3A5A9A', '#2A3A5A'], ['#9A3A5A', '#5A2A3A'], ['#3A8A5A', '#2A5A3A'], ['#8A6A3A', '#5A4A2A'], ['#6A4A9A', '#3A2A5A'], ['#2A2C30', '#8A8C90']];
  const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  function placeLife(mapId, grid, zones, deco, W, H) {
    const rnd = Math.random, trainers = [], hidden = [], walkers = [];
    const SPECIAL = new Set([2, 3, 4, 5, 10, 11, 12, 13, 14, 15, 16, 17, 18, 20, 21, 22, 24, 26, 27, 28, 29, 30, 34, 35, 36, 37]);
    const near = (r, c, d) => { for (let dr = -d; dr <= d; dr++) for (let dc = -d; dc <= d; dc++) { const v = grid[r + dr] && grid[r + dr][c + dc]; if (SPECIAL.has(v)) return true; } return false; };
    const cand = [];
    for (let r = 2; r < H - 2; r++) for (let c = 2; c < W - 2; c++) {
      if (grid[r][c] !== 0 || zones[r][c] || deco[r][c] || near(r, c, 2)) continue;
      const roadDir = DIRS.findIndex(([dr, dc]) => grid[r + dr][c + dc] === 7);
      if (roadDir < 0) continue;
      cand.push([r, c, roadDir]);
    }
    for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
    const want = { r1: 6, r2: 8, r3: 7 }[mapId] || 6; // assez pour animer les routes, pas assez pour être lourd
    for (const [r, c, dir] of cand) {
      if (trainers.length >= want) break;
      if (trainers.some((t) => Math.abs(t.r - r) + Math.abs(t.c - c) < 10)) continue;
      grid[r][c] = 26;
      const k = Math.floor(rnd() * TRAINER_NAMES.length);
      trainers.push({ id: `${mapId}-${r}-${c}`, r, c, dir, name: TRAINER_NAMES[k], line: TRAINER_LINES[Math.floor(rnd() * TRAINER_LINES.length)], look: TRAINER_LOOKS[k % TRAINER_LOOKS.length], size: mapId === 'r1' ? 2 : 3 });
    }
    // objets cachés dans les zones
    const zc = [];
    for (let r = 1; r < H - 1; r++) for (let c = 1; c < W - 1; c++) if (zones[r][c] && !SECRET_ZONES[zones[r][c]] && [0, 1].includes(grid[r][c])) zc.push([r, c]);
    for (let i = 0; i < 13 && zc.length; i++) { const [r, c] = zc.splice(Math.floor(rnd() * zc.length), 1)[0]; hidden.push({ r, c, item: i === 0 }); }
    // passants sur les routes
    const roads = []; for (let r = 1; r < H - 1; r++) for (let c = 1; c < W - 1; c++) if (grid[r][c] === 7) roads.push([r, c]);
    for (let i = 0; i < 10 && roads.length; i++) { const [r, c] = roads[Math.floor(rnd() * roads.length)]; walkers.push({ r, c, pr: r, pc: c, dir: Math.floor(rnd() * 4), at: 0, look: TRAINER_LOOKS[i % TRAINER_LOOKS.length] }); }
    return { trainers, hidden, walkers };
  }

  const s4 = () => { const p = pmGetPlayer(); p.s4 = p.s4 || {}; return p.s4; };
  const beaten = (mapId) => new Set((s4().beaten || {})[mapId] || []);
  const found = (mapId) => new Set((s4().found || {})[mapId] || []);

  function trainerTeam(t, mapId) {
    const p = pmGetPlayer(), team = pmGetTeam(p);
    const avg = team.length ? Math.floor(team.reduce((s, x) => s + x.level, 0) / team.length) : 5;
    const reg = mapId === 'r4' ? 4 : mapId === 'r3' ? 3 : mapId === 'r2' ? 2 : 1;
    const pool = PM_DEX_IDS.filter((id) => { const d = PM_DEX[id]; return (d.region || 1) === reg && !d.legendary && !d.secret && !d.mythic; });
    let h = 0; for (const ch of t.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return Array.from({ length: t.size }, (_, i) => [pool[(h + i * 7) % pool.length], Math.max(3, Math.min(PM_LEVEL_MAX, avg + (i === t.size - 1 ? 1 : 0)))]);
  }
  // Défi d'un dresseur, comme dans les jeux : il te repère (« ! »), marche jusqu'à toi, parle, puis le combat s'ouvre
  function battleIntro(then) {
    const el = document.createElement('div'); el.className = 'pm-vs';
    el.innerHTML = '<i></i><i></i><i></i><i></i><i></i><i></i>';
    document.body.appendChild(el);
    sfx('encounter');
    setTimeout(() => { try { then(); } finally { setTimeout(() => el.remove(), 350); } }, 900);
  }
  function lockMap(on) { window.PM_LOCK = on ? Date.now() : 0; }
  function challenge(t, M) {
    if (beaten(M.mapId).has(t.id)) { say(t.name, ['Bien joué tout à l’heure. Je retourne à mon poste.']); return; }
    if (window.PM_LOCK) return;
    lockMap(true);
    t.alert = Date.now(); sfx('gate');
    const P = _pmMapPlayer;
    // le dresseur se tourne vers toi, avance case par case jusqu'à être collé
    const face = Math.abs(P.r - t.r) >= Math.abs(P.c - t.c) ? (P.r < t.r ? 0 : 1) : (P.c < t.c ? 2 : 3);
    t.dir = face;
    const walk = () => {
      if (_pmView !== 'home') { lockMap(false); return; }
      const dist = Math.abs(P.r - t.r) + Math.abs(P.c - t.c);
      if (dist <= 1) {
        window.PM_FACE = [1, 0, 3, 2][t.dir]; // le joueur se tourne vers le dresseur
        setTimeout(() => say(t.name, [t.line], () => { lockMap(false); battleIntro(() => startStoryBattle({ id: 'trainer:' + t.id, kind: 'trainer', trainer: t, mapId: M.mapId, team: trainerTeam(t, M.mapId) }, t.name)); }), 160);
        return;
      }
      const [dr, dc] = DIRS[t.dir], nr = t.r + dr, nc = t.c + dc;
      const v = M.grid[nr] && M.grid[nr][nc];
      if (v === undefined || ![0, 1, 7, 9].includes(v)) { t.walkTo = null; setTimeout(() => { walk.blocked = true; say(t.name, [t.line], () => { lockMap(false); battleIntro(() => startStoryBattle({ id: 'trainer:' + t.id, kind: 'trainer', trainer: t, mapId: M.mapId, team: trainerTeam(t, M.mapId) }, t.name)); }); }, 160); return; }
      M.grid[t.r][t.c] = t.under == null ? 0 : t.under; t.under = v; M.grid[nr][nc] = 26;
      t.pr = t.r; t.pc = t.c; t.mv = Date.now(); t.r = nr; t.c = nc;
      setTimeout(walk, 230);
    };
    setTimeout(walk, 750); // le temps de voir le « ! »
  }
  function checkSight(M) {
    const X = MAPX[M.mapId]; if (!X || !X.life || _pmView !== 'home' || window.PM_LOCK) return;
    const won = beaten(M.mapId);
    for (const t of X.life.trainers) {
      if (won.has(t.id)) continue;
      const [dr, dc] = DIRS[t.dir];
      for (let k = 1; k <= 4; k++) {
        const r = t.r + dr * k, c = t.c + dc * k;
        const v = M.grid[r] && M.grid[r][c];
        if (v === undefined || [2, 6, 8].includes(v)) break;
        if (_pmMapPlayer.r === r && _pmMapPlayer.c === c) { challenge(t, M); return; }
      }
    }
  }
  // Objets au sol (moins nombreux depuis le 23 déc.) : par carte, un objet et trois petites bourses, une seule fois ;
  // quatre buissons de baies qui soignent l'équipe et repoussent chaque jour (12 par jour au plus). Donjons : des baies seulement.
  function berries() { const st = s4(), d = new Date().toLocaleDateString('fr-CA'); if (!st.berries || st.berries.day !== d) st.berries = { day: d, got: [] }; st.berries.got = st.berries.got || []; return st.berries; }
  function hiddenKind(M, X, h) {
    const i = X.life.hidden.indexOf(h), k = h.r + ',' + h.c;
    if (DUNGEONS[M.mapId] || (i > 3 && i < 8)) { const B = berries(); return B.got.length < 12 && !B.got.includes(M.mapId + ':' + k) ? 'baie' : null; }
    return i > 3 || found(M.mapId).has(k) ? null : i === 0 ? 'objet' : 'bourse';
  }
  function checkHidden(M) {
    const X = MAPX[M.mapId]; if (!X || !X.life) return;
    const h = X.life.hidden.find((o) => o.r === _pmMapPlayer.r && o.c === _pmMapPlayer.c);
    const kind = h && hiddenKind(M, X, h); if (!kind) return;
    if (kind === 'baie') {
      const B = berries(), k = M.mapId + ':' + h.r + ',' + h.c;
      B.got.push(k); sfx('item'); bumpChallenge('hidden', 1);
      const hurt = pmGetTeam(pmGetPlayer()).some((i) => pmHpr(i) < 1);
      window.pmS4Heal(0.35);
      toast(hurt ? 'Des baies de pomelo ! Ton équipe récupère un tiers de sa vie.' : 'Des baies de pomelo ! Ton équipe se régale, elle est déjà en pleine forme.');
      return;
    }
    const st = s4(); st.found = st.found || {}; (st.found[M.mapId] = st.found[M.mapId] || []).push(h.r + ',' + h.c);
    sfx('item'); bumpChallenge('hidden', 1);
    const p = pmGetPlayer();
    const missing = Object.keys(PM_ITEMS).filter((id) => !(p.ownedItems || []).includes(id));
    if (h.item && missing.length) {
      const it = PM_ITEMS[missing[Math.floor(Math.random() * missing.length)]];
      p.ownedItems = p.ownedItems || []; p.ownedItems.push(it.id);
      pmSavePlayer(p);
      say('Objet trouvé', [`Tu fouilles l’herbe… et tu trouves ${it.emoji} <b>${it.name}</b> ! ${it.desc}`]);
    } else {
      const amount = 20 + Math.floor(Math.random() * 5) * 10;
      pmSavePlayer(p);
      reward(amount, 'Objet trouvé');
      toast(`Tu trouves une bourse oubliée dans l’herbe : +${amount} Pomels`);
    }
  }
  function stepWalkers(X, M, t) {
    for (const w of X.life.walkers) {
      if (t - w.at < 520) continue;
      w.at = t; w.pr = w.r; w.pc = w.c;
      const P = _pmMapPlayer, occupied = (r, c) => (P && P.r === r && P.c === c) || X.life.walkers.some((o) => o !== w && o.r === r && o.c === c);
      const opts = DIRS.map((d, i) => i).filter((i) => { const [dr, dc] = DIRS[i]; return M.grid[w.r + dr] && M.grid[w.r + dr][w.c + dc] === 7 && !occupied(w.r + dr, w.c + dc); });
      if (!opts.length) continue;
      if (!opts.includes(w.dir) || Math.random() < 0.15) w.dir = opts[Math.floor(Math.random() * opts.length)];
      w.r += DIRS[w.dir][0]; w.c += DIRS[w.dir][1];
    }
  }
  function drawPerson(ctx, x, y, look, facing) {
    if (HDON(ctx)) { PMHD.person(ctx, x, y, { shirt: look[0], hair: look[1] }, facing === 0 ? 0 : facing === 1 ? 1 : facing === 2 ? 2 : 3, Math.floor(Date.now() / 260) % 2 + 1, 0); return; }
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(x + 8, y + 15, 5, 2, 0, 0, 7); ctx.fill();
    ctx.fillStyle = look[0]; ctx.fillRect(x + 4, y + 7, 8, 6);
    ctx.fillStyle = '#F0C890'; ctx.fillRect(x + 5, y + 2, 6, 5);
    ctx.fillStyle = look[1]; ctx.fillRect(x + 4, y + 1, 8, 3);
    ctx.fillStyle = '#1A1A22';
    if (facing !== 0) { ctx.fillRect(x + 6 + (facing === 2 ? -1 : facing === 3 ? 1 : 0), y + 4, 1, 1); ctx.fillRect(x + 9 + (facing === 2 ? -1 : facing === 3 ? 1 : 0), y + 4, 1, 1); }
    ctx.fillStyle = '#3A3A48'; ctx.fillRect(x + 5, y + 13, 2, 3); ctx.fillRect(x + 9, y + 13, 2, 3);
  }
  function drawBerries(ctx, x, y) {
    ctx.fillStyle = 'rgba(10,30,20,.28)'; ctx.beginPath(); ctx.ellipse(x + 8.6, y + 13.4, 5.6, 1.8, 0, 0, 7); ctx.fill();
    [[5.4, 10.6], [10.8, 10.4], [8, 7.6], [8.2, 11.4]].forEach(([a, b]) => { ctx.fillStyle = '#2F7A44'; ctx.beginPath(); ctx.arc(x + a, y + b, 3.3, 0, 7); ctx.fill(); ctx.fillStyle = '#4FA85C'; ctx.beginPath(); ctx.arc(x + a - 0.7, y + b - 0.8, 2.2, 0, 7); ctx.fill(); });
    [[5, 9.6], [8.6, 7], [11.4, 10], [8, 11.6]].forEach(([a, b]) => { ctx.fillStyle = '#C9334A'; ctx.beginPath(); ctx.arc(x + a, y + b, 1.6, 0, 7); ctx.fill(); ctx.fillStyle = '#FFB3BC'; ctx.beginPath(); ctx.arc(x + a - 0.5, y + b - 0.6, 0.55, 0, 7); ctx.fill(); });
  }

  /* ── Les autres joueurs sur la même carte (déc. 2026) ──
     Chacun annonce sa case (window.PM_NET, posé par pages/pokepom.js). Rien n'est enregistré. Saluer, échanger, défier : pommon-joueurs.js. */
  const PEERS = new Map(), NET = { map: null, ch: null, last: '', at: 0, beat: 0 };
  function netMsg(m) {
    if (!m || typeof m.id !== 'string' || m.id === window.PM_NET.id) return;
    if (m.bye) { PEERS.delete(m.id); return; }
    const M = pmGetActiveMapData(), r = m.r | 0, c = m.c | 0, now = Date.now();
    if (m.map !== NET.map || r < 0 || c < 0 || r >= M.H || c >= M.W) return;
    let o = PEERS.get(m.id);
    if (!o) { if (PEERS.size >= 40) return; o = { r, c, pr: r, pc: c, at: 0 }; PEERS.set(m.id, o); }
    if (o.r !== r || o.c !== c) { const near = Math.abs(o.r - r) + Math.abs(o.c - c) <= 3; o.pr = near ? o.r : r; o.pc = near ? o.c : c; o.r = r; o.c = c; o.at = now; }
    o.n = String(m.n || 'Joueur').slice(0, 20); o.f = [0, 1, 2, 3].includes(m.f) ? m.f : 1; o.busy = !!m.b; o.seen = now;
    o.av = PM_AVATARS.find((a) => a.id === m.av) || PM_AVATARS[0];
    if (m.hi) { NET.beat = 0; }
    if (window.pmPeerMsg) window.pmPeerMsg(m, o);
  }
  const netSend = (x) => { if (NET.ch) NET.ch.send(Object.assign({ id: window.PM_NET.id, n: window.PM_NET.name, map: NET.map, r: _pmMapPlayer.r, c: _pmMapPlayer.c, f: window.PM_FACE == null ? 1 : window.PM_FACE, av: _pmMapAvatar }, x)); };
  function netLeave() { if (NET.ch) { try { netSend({ bye: 1 }); } catch (e) {} NET.ch.close(); } NET.ch = null; NET.map = null; PEERS.clear(); }
  window.pmS4NetLeave = netLeave;
  // Pour pommon-joueurs.js (saluer, échanger, défier) ; me = ma propre bulle
  window.PMNET = { PEERS, me: {}, send: (x) => netSend(x), id: () => window.PM_NET && window.PM_NET.id, toast: (t) => toast(t), sfx: (k) => sfx(k), esc: (t) => esc2(t) };
  function drawSay(ctx, x, y, s) { // bulle au-dessus d'un joueur, 4 secondes
    const age = Date.now() - (s.sayAt || 0); if (!s.say || age > 4000) return;
    ctx.save(); ctx.globalAlpha = Math.min(1, age / 120, (4000 - age) / 300); ctx.font = '700 7px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(s.say).width + 9, by = y - 31;
    ctx.fillStyle = '#F4EFE6'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x + 8 - w / 2, by, w, 12, 5) : ctx.rect(x + 8 - w / 2, by, w, 12); ctx.moveTo(x + 5, by + 11); ctx.lineTo(x + 8, by + 15); ctx.lineTo(x + 11, by + 11); ctx.fill();
    ctx.fillStyle = '#0D1712'; ctx.fillText(s.say, x + 8, by + 6.4); ctx.restore();
  }
  function netTick(M) {
    if (!window.PM_NET || !_pmMapPlayer) return;
    if (NET.map !== M.mapId) { netLeave(); NET.map = M.mapId; NET.ch = window.PM_NET.join(M.mapId, netMsg, () => netSend({ hi: 1 })); NET.last = ''; }
    const now = Date.now(), key = _pmMapPlayer.r + ',' + _pmMapPlayer.c + ',' + window.PM_FACE + ',' + _pmMapAvatar;
    if ((key !== NET.last && now - NET.at > 300) || now - NET.beat > 12000) { NET.last = key; NET.at = NET.beat = now; netSend(); }
    for (const [id, o] of PEERS) if (now - o.seen > 40000) PEERS.delete(id);
  }
  function netBusy() { if (NET.ch && Date.now() - NET.at > 5000) { NET.at = Date.now(); netSend({ b: 1 }); } }
  function drawPeers(ctx, T, cols, rows) {
    if (!HDON(ctx)) return;
    const now = Date.now();
    for (const o of PEERS.values()) {
      const k = Math.min(1, (now - o.at) / 320), mv = k < 1 && (o.pr !== o.r || o.pc !== o.c);
      const x = (o.pc + (o.c - o.pc) * k - _pmMapViewX) * T, y = (o.pr + (o.r - o.pr) * k - _pmMapViewY) * T;
      if (x < -T * 2 || y < -T || x > (cols + 1) * T || y > (rows + 1) * T) continue;
      PMHD.later(y + 1.2, () => {
        if (o.busy) ctx.globalAlpha = 0.6;
        PMHD.person(ctx, x, y, { shirt: o.av.body, hair: o.av.hair, skin: o.av.skin, cap: '#9DB6FF', bag: '#F5CF4A', scarf: '#F6EBD3' }, o.f, mv ? 1 + ((o.r + o.c) % 2) : 0, 0);
        ctx.globalAlpha = 1;
        const txt = (o.busy ? '⚔ ' : '') + o.n;
        ctx.font = '700 5.4px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const w = ctx.measureText(txt).width + 6;
        ctx.fillStyle = 'rgba(13,23,18,.78)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x + 8 - w / 2, y - 17, w, 8, 4) : ctx.rect(x + 8 - w / 2, y - 17, w, 8); ctx.fill();
        ctx.fillStyle = '#F4EFE6'; ctx.fillText(txt, x + 8, y - 12.7); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      });
      if (o.say) PMHD.later(9999, () => drawSay(ctx, x, y, o));
    }
  }
  function drawLife(ctx, M, X, T, t, cols, rows) {
    drawPeers(ctx, T, cols, rows);
    if (!X.life) return;
    stepWalkers(X, M, t);
    const won = beaten(M.mapId), got = found(M.mapId);
    // éclats discrets au-dessus des objets cachés
    for (const h of X.life.hidden) {
      const hk = hiddenKind(M, X, h); if (!hk) continue;
      if (hk === 'baie') { const x = (h.c - _pmMapViewX) * T, y = (h.r - _pmMapViewY) * T; if (x > -T && y > -T && x < cols * T && y < rows * T && HDON(ctx)) drawBerries(ctx, x, y); continue; }
      if (Math.floor(t / 250 + h.r * 7 + h.c) % 22 !== 0) continue;
      const x = (h.c - _pmMapViewX) * T, y = (h.r - _pmMapViewY) * T;
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x + 7, y + 3, 2, 6); ctx.fillRect(x + 5, y + 5, 6, 2);
    }
    for (const w of X.life.walkers) {
      const k = Math.min(1, (t - w.at) / 520), moving = k < 1 && (w.pr !== w.r || w.pc !== w.c);
      const x = ((w.pc + (w.c - w.pc) * k) - _pmMapViewX) * T, y = ((w.pr + (w.r - w.pr) * k) - _pmMapViewY) * T;
      if (x < -T || y < -T || x > cols * T || y > rows * T) continue;
      if (HDON(ctx)) PMHD.later(y + 1, () => PMHD.person(ctx, x, y, { shirt: w.look[0], hair: w.look[1] }, w.dir, moving ? 1 + ((w.r + w.c + (k < 0.5 ? 0 : 1)) % 2) : 0, 0));
      else drawPerson(ctx, x, y, w.look, w.dir);
    }
    for (const tr of X.life.trainers) {
      const km = tr.mv ? Math.min(1, (t - tr.mv) / 230) : 1, rr0 = tr.mv && km < 1 ? tr.pr + (tr.r - tr.pr) * km : tr.r, cc0 = tr.mv && km < 1 ? tr.pc + (tr.c - tr.pc) * km : tr.c;
      const x = (cc0 - _pmMapViewX) * T, y = (rr0 - _pmMapViewY) * T;
      if (x < -T || y < -T || x > cols * T || y > rows * T) continue;
      const drawTr = () => {
      if (HDON(ctx)) PMHD.person(ctx, x, y, { shirt: tr.look[0], hair: tr.look[1], g: whoIs(tr.name) }, tr.dir, km < 1 ? 1 + ((tr.r + tr.c) % 2) : 0, 0);
      else drawPerson(ctx, x, y, tr.look, tr.dir);
      if (!won.has(tr.id) && tr.alert && t - tr.alert < 1500) {
        const pop = Math.min(1, (t - tr.alert) / 140), bx = x + 8, by = y - 13 - pop * 3;
        ctx.save(); ctx.translate(bx, by); ctx.scale(pop, pop);
        ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#2A2230'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(-5, -7); ctx.lineTo(5, -7); ctx.quadraticCurveTo(7, -7, 7, -5); ctx.lineTo(7, 3); ctx.quadraticCurveTo(7, 5, 5, 5); ctx.lineTo(2, 5); ctx.lineTo(0, 8); ctx.lineTo(-2, 5); ctx.lineTo(-5, 5); ctx.quadraticCurveTo(-7, 5, -7, 3); ctx.lineTo(-7, -5); ctx.quadraticCurveTo(-7, -7, -5, -7); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#E0403A'; ctx.fillRect(-1.1, -5, 2.2, 5.6); ctx.fillRect(-1.1, 1.6, 2.2, 2);
        ctx.restore();
      } else if (!won.has(tr.id)) { ctx.fillStyle = '#FF7C86'; ctx.beginPath(); ctx.arc(x + 12.5, y + 9, 1.1, 0, 7); ctx.fill(); }
      };
      if (HDON(ctx)) PMHD.later(y + 1, drawTr); else drawTr();
    }
  }


  /* ── Sons et musique (synthé maison, coupé par défaut) ── */
  const SND = { on: false, ctx: null, master: null, timer: null, mode: null, step: 0, next: 0 };
  try { SND.on = localStorage.getItem('pm-s4-sound') === '1'; } catch (e) {}
  const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
  // Thèmes : gamme, tempo, motif de basse. Le motif mélodique est tiré d'une graine fixe par thème.
  const THEMES = {
    r1:     { bpm: 112, root: 60, scale: [0, 2, 4, 7, 9], wave: 'square', bass: [0, 0, 7, 5] },
    r2:     { bpm: 100, root: 57, scale: [0, 2, 3, 5, 7, 9, 10], wave: 'square', bass: [0, 5, 3, 7] },
    r3:     { bpm: 92,  root: 58, scale: [0, 3, 5, 7, 10], wave: 'triangle', bass: [0, 3, 5, 3] },
    dark:   { bpm: 76,  root: 50, scale: [0, 1, 5, 7, 8], wave: 'triangle', bass: [0, 0, 1, 0] },
    battle: { bpm: 150, root: 57, scale: [0, 3, 5, 6, 7, 10], wave: 'sawtooth', bass: [0, 0, 3, 5] },
  };
  function melodyFor(name) {
    const th = THEMES[name]; let a = 0; for (const ch of name) a = (a * 31 + ch.charCodeAt(0)) >>> 0;
    const rnd = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
    return Array.from({ length: 32 }, (_, i) => (i % 4 === 3 && rnd() < 0.4 ? null : th.scale[Math.floor(rnd() * th.scale.length)] + (rnd() < 0.25 ? 12 : 0)));
  }
  const MELO = {};
  function tone(freq, t, dur, type, vol) {
    const o = SND.ctx.createOscillator(), g = SND.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(SND.master); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(t, dur, vol) {
    const b = SND.ctx.createBuffer(1, Math.floor(SND.ctx.sampleRate * dur), SND.ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const s = SND.ctx.createBufferSource(), g = SND.ctx.createGain(); s.buffer = b; g.gain.value = vol; s.connect(g); g.connect(SND.master); s.start(t);
  }
  function schedule() {
    if (!SND.ctx || !SND.mode) return;
    const th = THEMES[SND.mode], mel = MELO[SND.mode] || (MELO[SND.mode] = melodyFor(SND.mode));
    const spb = 60 / th.bpm / 2; // croches
    while (SND.next < SND.ctx.currentTime + 0.25) {
      const i = SND.step % 32, n = mel[i];
      if (n !== null) tone(NOTE(th.root + 12 + n), SND.next, spb * 0.9, th.wave, 0.045);
      if (i % 4 === 0) tone(NOTE(th.root - 12 + th.bass[(i / 4) % th.bass.length]), SND.next, spb * 3.2, 'triangle', 0.08);
      if (SND.mode === 'battle' && i % 2 === 0) noise(SND.next, 0.04, i % 4 === 0 ? 0.06 : 0.03);
      SND.next += spb; SND.step++;
    }
  }
  function ensureAudio() {
    if (SND.ctx) { if (SND.ctx.state === 'suspended') SND.ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    SND.ctx = new AC(); SND.master = SND.ctx.createGain(); SND.master.gain.value = 0.7; SND.master.connect(SND.ctx.destination);
    SND.timer = setInterval(schedule, 90);
    return true;
  }
  function setMusic(mode) {
    if (!SND.on || !ensureAudio()) { SND.mode = mode; return; }
    if (SND.mode === mode) return;
    SND.mode = mode; SND.step = 0; SND.next = SND.ctx.currentTime + 0.08;
  }
  // Sons des attaques : souffle filtré qui glisse d'une fréquence à l'autre, ou suite de notes
  function sweep(t, dur, vol, f0, f1, q) {
    const c = SND.ctx, b = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = 'bandpass'; f.Q.value = q || 1; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(SND.master); s.start(t);
  }
  const notes = (t, list, gap, len, type, vol) => list.forEach((n, i) => tone(NOTE(n), t + i * gap, len, type, vol));
  const FXS = {
    fire: (t) => { sweep(t, 0.6, 0.4, 300, 900, 0.7); sweep(t + 0.2, 0.5, 0.25, 1200, 400, 1); },
    water: (t) => { sweep(t, 0.6, 0.35, 500, 1800, 1.4); sweep(t + 0.25, 0.4, 0.25, 2200, 600, 1); },
    wind: (t) => { sweep(t, 0.7, 0.32, 500, 2600, 2.2); },
    elec: (t) => { for (let i = 0; i < 9; i++) tone(180 + Math.random() * 1500, t + i * 0.045, 0.05, 'sawtooth', 0.045); sweep(t, 0.45, 0.16, 3500, 5000, 1); },
    dark: (t) => { tone(98, t, 0.6, 'sawtooth', 0.06); tone(92, t + 0.04, 0.6, 'sawtooth', 0.06); sweep(t, 0.6, 0.22, 700, 120, 1.5); },
    light: (t) => notes(t, [84, 88, 91, 96, 100], 0.055, 0.3, 'sine', 0.07),
    ice: (t) => { notes(t, [96, 103, 98, 108], 0.06, 0.16, 'triangle', 0.07); sweep(t + 0.15, 0.4, 0.14, 5000, 2500, 2); },
    metal: (t) => { [523, 1310, 2093, 2790].forEach((f, i) => tone(f, t + 0.16, 0.4 - i * 0.06, 'square', 0.025)); sweep(t, 0.2, 0.2, 1500, 5000, 1.5); },
    leaf: (t) => { sweep(t, 0.22, 0.3, 1400, 4200, 1.2); sweep(t + 0.24, 0.22, 0.3, 1600, 4600, 1.2); },
    rock: (t) => { [0, 0.12, 0.25, 0.34].forEach((d) => { noise(t + 0.3 + d, 0.1, 0.18); tone(85, t + 0.3 + d, 0.1, 'square', 0.05); }); },
    heal: (t) => notes(t, [72, 76, 79, 84, 88], 0.09, 0.28, 'sine', 0.07),
    buff: (t) => notes(t, [60, 64, 67, 72, 76, 79], 0.06, 0.12, 'square', 0.04),
    debuff: (t) => notes(t, [72, 69, 65, 62, 58], 0.08, 0.16, 'triangle', 0.08),
    faint: (t) => { notes(t + 0.3, [60, 55, 50, 43], 0.09, 0.14, 'square', 0.05); },
  };
  function sfx(kind) {
    if (!SND.on || !ensureAudio()) return;
    const t = SND.ctx.currentTime + 0.01;
    const seq = {
      encounter: [[72, 0, 0.08], [76, 0.08, 0.08], [79, 0.16, 0.08], [84, 0.24, 0.2]],
      capture: [[72, 0, 0.1], [76, 0.1, 0.1], [79, 0.2, 0.1], [84, 0.3, 0.12], [88, 0.42, 0.3]],
      win: [[67, 0, 0.12], [72, 0.12, 0.12], [76, 0.24, 0.12], [79, 0.36, 0.4]],
      gate: [[55, 0, 0.12], [60, 0.12, 0.2]],
      item: [[84, 0, 0.06], [88, 0.06, 0.06], [91, 0.12, 0.18]],
      click: [[79, 0, 0.04]],
    }[kind];
    if (kind === 'hit') { noise(t, 0.12, 0.25); tone(110, t, 0.12, 'square', 0.06); return; }
    if (FXS[kind]) return FXS[kind](t);
    (seq || []).forEach(([n, d, len]) => tone(NOTE(n), t + d, len, 'square', 0.07));
  }
  function musicForView() {
    const M = _pmView === 'home' ? pmGetActiveMapData() : null;
    if (['battle', 'wild', 'gym', 'league', 'pvpBattle'].includes(_pmView)) return setMusic('battle');
    if (!M) return setMusic(SND.mode && SND.mode !== 'battle' ? SND.mode : 'r1');
    const z = M.zones[_pmMapPlayer.r] && M.zones[_pmMapPlayer.r][_pmMapPlayer.c];
    setMusic(['catacombes', 'grotte', 'marais_oblivion', 'quai_fantome'].includes(z) ? 'dark' : M.mapId);
  }
  window.pmS4ToggleSound = function () {
    SND.on = !SND.on;
    try { localStorage.setItem('pm-s4-sound', SND.on ? '1' : '0'); } catch (e) {}
    if (SND.on) { ensureAudio(); SND.mode = null; musicForView(); sfx('click'); }
    else if (SND.ctx) { SND.mode = null; SND.ctx.suspend(); }
    document.querySelectorAll('[data-s4-sound]').forEach((b) => { b.textContent = SND.on ? '🔊 Son' : '🔇 Son'; });
  };
  const soundBtn = () => `<button class="pm-btn" data-s4-sound onclick="pmS4ToggleSound()">${SND.on ? '🔊 Son' : '🔇 Son'}</button>`;
  const _renderPage = pmRenderPage;
  pmRenderPage = function () { const r = _renderPage.apply(this, arguments); try { musicForView(); if (['wild'].includes(_pmView)) sfx('encounter'); } catch (e) {} return r; };


  /* ── Chromatiques ── */
  const SHINY_RATE = 1 / 150;
  const shinyCache = {};
  function shinyCanvas(id) {
    if (shinyCache[id]) return shinyCache[id];
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const g = cv.getContext('2d'); const fn = PM_SPRITES[id]; if (fn) fn(g);
    const im = g.getImageData(0, 0, 64, 64), d = im.data;
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), l = (mx + mn) / 2;
      if (mx - mn < 0.08) continue; // gris et contours : inchangés
      let h, s = l > 0.5 ? (mx - mn) / (2 - mx - mn) : (mx - mn) / (mx + mn);
      if (mx === r) h = (gg - b) / (mx - mn) + (gg < b ? 6 : 0); else if (mx === gg) h = (b - r) / (mx - mn) + 2; else h = (r - gg) / (mx - mn) + 4;
      h = ((h / 6) + 0.42) % 1; s = Math.min(1, s * 1.1);
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
      const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
      d[i] = f(h + 1 / 3) * 255; d[i + 1] = f(h) * 255; d[i + 2] = f(h - 1 / 3) * 255;
    }
    g.putImageData(im, 0, 0);
    g.fillStyle = '#FFF6B0'; [[6, 8], [54, 12], [50, 50]].forEach(([x, y]) => { g.fillRect(x, y - 3, 2, 8); g.fillRect(x - 3, y, 8, 2); });
    return (shinyCache[id] = cv);
  }
  function isShinyCanvas(canvas, id) {
    const cid = canvas && canvas.id || '', p = pmGetPlayer(); if (!p) return false;
    const byUid = (uid) => (p.collection || []).some((i) => i.uid === uid && i.shiny);
    const m = cid.match(/^pm-(?:team|teambar|pick|gympick)-(.+)$/);
    if (m && /^pm-(team|teambar)-/.test(cid)) return byUid(m[1]);
    const bs = _pmBattleState;
    if (canvas.dataset.uid) return byUid(canvas.dataset.uid);
    if (cid === 'pm-battle-player') return !!(bs && bs.playerFighter && bs.playerFighter.instance && bs.playerFighter.instance.shiny);
    if (cid === 'pm-battle-opp') return !!(bs && bs.opponentFighter && bs.opponentFighter.instance && bs.opponentFighter.instance.shiny);
    if (cid.startsWith('pm-coll-')) return (p.collection || []).some((i) => i.pokepomId === id && i.shiny);
    return false;
  }
  window.pmIsShiny = isShinyCanvas;
  const _drawPP = (cv, id) => { drawPokePom(cv, id); };
  const _drawPix = drawPokePom;
  drawPokePom = function (canvas, id) {
    if (canvas && isShinyCanvas(canvas, id)) { const g = canvas.getContext('2d'); g.clearRect(0, 0, 64, 64); g.drawImage(shinyCanvas(id), 0, 0); return; }
    return _drawPix(canvas, id);
  };
  function maybeShiny(inst) {
    if (inst && !PM_DEX[inst.pokepomId].legendary && Math.random() < (window.PM_S4_SHINY || SHINY_RATE)) {
      inst.shiny = true;
      setTimeout(() => { toast('✨ Un PokePom chromatique ! Ses couleurs ne ressemblent à aucun autre.'); sfx('item'); }, 400);
    }
    return inst;
  }

  /* ── PokéDex enrichi : vus, capturés, lieux, paliers ── */
  function markSeen(id) { const st = s4(); st.seen = st.seen || []; if (!st.seen.includes(id)) { st.seen.push(id); pmSavePlayer(pmGetPlayer()); } }
  const DEX_TIERS = [[0.25, 500], [0.5, 1000], [0.75, 2000], [1, 5000]];
  function whereFound(id) {
    const d = PM_DEX[id];
    if (d.secret) return 'Quelque part, derrière un passage fermé…';
    if (d.mythic) return 'Au bout de l’histoire.';
    if (d.storyGift) return 'Au bout du chapitre 5, sur le Volcan du Cédrat.';
    if (d.legendary) { const L = LEGENDS.find((l) => l.id === id); return L ? `${R3_ZONES[L.zone].label}, ${L.label}` : 'Lieu légendaire'; }
    if (d.isEvolution) return 'Par évolution';
    const reg = d.region === 4 ? R4_ZONES : d.region === 3 ? R3_ZONES : d.region === 2 ? PM_R2_ZONES : PM_ZONES;
    const z = Object.entries(reg).filter(([k, zz]) => !SECRET_ZONES[k] && (zz.types || []).includes(d.type)).map(([, zz]) => zz.label);
    return z.length ? z.join(', ') : 'Rencontres rares';
  }
  window.pmS4Dex = function (region) {
    const p = pmGetPlayer(); const st = s4(); st.dexRewards = st.dexRewards || [];
    const caught = new Set([...(p.dexSeen || []), ...(p.collection || []).map((i) => i.pokepomId)]);
    const seen = new Set([...(st.seen || []), ...caught]);
    const all = PM_DEX_IDS.filter((id) => caught.has(id) || ((FEAT().legendaires || !PM_DEX[id].legendary) && (FEAT().r3 || (PM_DEX[id].region || 1) !== 3) && (PM_DEX[id].region !== 4 || r4Unlocked())));
    const pct = caught.size / all.length;
    const reg = region || 1;
    const list = all.filter((id) => (PM_DEX[id].region || 1) === reg);
    const ov = document.createElement('div'); ov.className = 'pm-s4-modal';
    const tiers = DEX_TIERS.map(([k, amt]) => { const got = st.dexRewards.includes(k), can = pct >= k && !got; return `<button class="pm-s4-tier ${got ? 'got' : can ? 'can' : ''}" ${can ? `data-claim="${k}"` : 'disabled'}><b>${Math.round(k * 100)} %</b><span>${got ? 'Reçu' : `+${amt}`}</span></button>`; }).join('');
    ov.innerHTML = `<div class="pm-s4-box" style="width:min(880px,100%)">
      <div class="pm-s4-row"><div class="pm-s4-chap"><span>PokéDex</span><b>${caught.size} capturés · ${seen.size} vus · ${all.length} au total</b></div><button class="pm-btn" data-close>Fermer</button></div>
      <div class="pm-s4-bar"><i style="width:${Math.round(pct * 100)}%"></i></div>
      <div class="pm-s4-tiers">${tiers}</div>
      <div class="pm-s4-tabs">${[1, 2, 3, 4].filter((r) => r < 3 || (r === 3 && FEAT().r3) || (r === 4 && all.some((id) => PM_DEX[id].region === 4))).map((r) => `<button class="pm-btn ${r === reg ? 'on' : ''}" data-reg="${r}">${r === 4 ? 'Archipel' : `Région ${r}`}</button>`).join('')}</div>
      <div class="pm-s4-dex">${list.map((id) => { const d = PM_DEX[id], c = caught.has(id), v = seen.has(id), sh = (p.collection || []).some((i) => i.pokepomId === id && i.shiny);
        return `<div class="pm-s4-dexcard ${c ? 'c' : v ? 'v' : 'u'}"><canvas width="64" height="64" data-dex="${id}" data-mode="${c ? 'c' : v ? 'v' : 'u'}"></canvas><b>${c || v ? d.name : '???'}${sh ? ' ✨' : ''}</b><span>${c || v ? `${PM_TYPE_EMOJI[d.type] || ''} ${d.type}` : '—'}</span><em>${c || v ? whereFound(id) : 'Pas encore vu'}</em></div>`; }).join('')}</div>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelectorAll('canvas[data-dex]').forEach((cv) => { const id = cv.dataset.dex; if (cv.dataset.mode === 'c') _drawPP(cv, id); else if (cv.dataset.mode === 'v') drawPokePomSilhouette(cv, id); });
    ov.addEventListener('click', (e) => {
      if (e.target === ov || e.target.closest('[data-close]')) return ov.remove();
      const t = e.target.closest('[data-reg]'); if (t) { ov.remove(); return window.pmS4Dex(+t.dataset.reg); }
      const c = e.target.closest('[data-claim]');
      if (c) { const k = +c.dataset.claim, amt = DEX_TIERS.find(([kk]) => kk === k)[1]; if (!st.dexRewards.includes(k)) { st.dexRewards.push(k); pmSavePlayer(p); pmSaveNow(); reward(amt, `PokéDex ${Math.round(k * 100)} %`); sfx('capture'); } ov.remove(); window.pmS4Dex(reg); }
    });
  };


  /* ── Échanges entre collègues ── */
  const API = (fn, args) => (window.pmS4Api ? window.pmS4Api(fn, args) : Promise.reject(new Error('Hors ligne')));
  const esc2 = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function tradeable(p) { return (p.collection || []).filter((i) => !(p.team || []).includes(i.uid) && i.pokepomId !== 'pomelor' && !i.inPension); }
  function instLabel(i) { return `${PM_DEX[i.pokepomId] ? PM_DEX[i.pokepomId].name : '?'} · Niv ${i.level}${i.shiny ? ' ✨' : ''}`; }
  function receive(p, inst) {
    if (inst && inst.spec) { // collègue fictif de la démo
      const pool = PM_DEX_IDS.filter((id) => { const d = PM_DEX[id]; return (d.region || 1) <= 2 && !d.isEvolution && !d.legendary && !d.secret; });
      inst = pmCreatePokePomInstance(pool[Math.floor(Math.random() * pool.length)], Math.max(1, Math.min(PM_LEVEL_MAX, inst.level || 5)));
    }
    if (!inst || !PM_DEX[inst.pokepomId]) return null;
    if ((p.collection || []).some((i) => i.uid === inst.uid)) inst.uid = inst.uid + '-' + Date.now().toString(36);
    p.collection.push(inst);
    p.dexSeen = p.dexSeen || []; if (!p.dexSeen.includes(inst.pokepomId)) p.dexSeen.push(inst.pokepomId);
    return inst;
  }
  let claiming = false;
  async function claimTrades() {
    if (claiming || !window.pmS4Api) return; claiming = true;
    try {
      const list = await API('pokepom_trade_claim');
      if (list && list.length) {
        const p = pmGetPlayer();
        list.forEach((x) => { const got = receive(p, x.instance); const who = x.with ? x.with.pseudo : 'Un collègue'; if (got) toast(x.status === 'done' ? `🔄 Échange avec ${who} : tu reçois ${PM_DEX[got.pokepomId].name} !` : `${who} n’a pas pris ton échange : ${PM_DEX[got.pokepomId].name} revient chez toi.`); });
        pmSavePlayer(p); await pmSaveNow(); sfx('capture');
      }
    } catch (e) {} finally { claiming = false; }
  }
  setInterval(() => { if (typeof _pmView !== 'undefined' && _pmView === 'home' && document.getElementById('pm-map-canvas')) claimTrades(); }, 20000);
  /* « Je cherche / je donne » : chacun affiche jusqu'à 6 PokePoms, et l'étage voit d'un coup d'œil qui peut troquer avec qui */
  const ppName = (id) => (PM_DEX[id] ? PM_DEX[id].name : id);
  const wishChips = (l, k) => l.map((id) => `<button type="button" class="pm-s4-chip" data-wdel="${k}" data-id="${esc2(id)}" title="Retirer">${esc2(ppName(id))} ×</button>`).join('') || '<span class="pm-s4-note">Rien.</span>';
  function wishHtml(W, mine) {
    const dex = Object.keys(PM_DEX).filter((id) => id !== 'pomelor').sort((a, b) => ppName(a).localeCompare(ppName(b), 'fr')), own = [...new Set(mine.map((i) => i.pokepomId))].filter((id) => id !== 'pomelor');
    const sel = (k, ids) => `<select data-wadd="${k}"><option value="">Ajouter…</option>${ids.map((id) => `<option value="${esc2(id)}">${esc2(ppName(id))}</option>`).join('')}</select>`;
    const rows = W.others.map((o) => {
      const can = o.want.filter((id) => own.includes(id)), gets = o.give.filter((id) => W.mine.want.includes(id));
      return { n: can.length + gets.length * 2, h: `<div class="pm-s4-wish ${can.length || gets.length ? 'hit' : ''}"><b>${esc2(o.player ? o.player.pseudo : '?')}</b><span>cherche ${o.want.map((id) => (can.includes(id) ? `<button type="button" class="pm-s4-chip on" data-wgive="${esc2(id)}" data-wto="${esc2(o.player.id)}" title="Tu l’as : préparer l’échange">${esc2(ppName(id))}, tu l’as</button>` : esc2(ppName(id)))).join(', ') || 'rien de précis'}</span><span>donne ${o.give.map((id) => (gets.includes(id) ? `<b class="ok">${esc2(ppName(id))}, tu le cherches</b>` : esc2(ppName(id)))).join(', ') || 'rien de précis'}</span></div>` };
    }).sort((a, b) => b.n - a.n).map((x) => x.h).join('');
    return `<section class="pm-s4-tsec"><h4>Je cherche, je donne</h4><div class="pm-s4-wmine"><div><span class="pm-s4-note">Je cherche</span><div data-wlist="want">${wishChips(W.mine.want, 'want')}</div>${sel('want', dex)}</div><div><span class="pm-s4-note">Je donne</span><div data-wlist="give">${wishChips(W.mine.give, 'give')}</div>${sel('give', own)}</div></div>${rows || '<p class="pm-s4-note">Personne n’a encore rempli sa liste. Commence, les autres verront ce que tu cherches.</p>'}</section>`;
  }
  function wishBind(ov, W, mine) {
    const save = async (k, l) => {
      const next = { want: W.mine.want, give: W.mine.give, [k]: l };
      try { const r = await API('pokepom_wish_set', next); W.mine = r.mine; } catch (e) { toast(e.message || 'Liste non enregistrée.'); }
      ov.querySelector(`[data-wlist="${k}"]`).innerHTML = wishChips(W.mine[k], k);
    };
    ov.addEventListener('change', (e) => {
      const s = e.target.closest('[data-wadd]'); if (!s || !s.value) return;
      const k = s.dataset.wadd, id = s.value; s.value = '';
      if (W.mine[k].includes(id)) return;
      if (W.mine[k].length >= 6) { toast('Six PokePoms au plus.'); return; }
      save(k, [...W.mine[k], id]);
    });
    ov.addEventListener('click', (e) => {
      const d = e.target.closest('[data-wdel]'); if (d) return save(d.dataset.wdel, W.mine[d.dataset.wdel].filter((x) => x !== d.dataset.id));
      const g = e.target.closest('[data-wgive]'); if (!g) return;
      const i = mine.find((x) => x.pokepomId === g.dataset.wgive), to = ov.querySelector('[data-to]'), give = ov.querySelector('[data-give]');
      if (i && to && give) { to.value = g.dataset.wto; give.value = i.uid; ov.querySelector('[data-offer]').focus(); toast('Échange prêt : vérifie, puis « Proposer l’échange ».'); }
    });
  }
  window.pmS4Trades = async function (withId) {
    await claimTrades();
    const p = pmGetPlayer();
    let data = { incoming: [], outgoing: [] }, players = [], W = { mine: { want: [], give: [] }, others: [] };
    try { [data, players, W] = await Promise.all([API('pokepom_trades'), API('profiles_list'), API('pokepom_wishes').catch(() => W)]); } catch (e) { toast('Échanges indisponibles pour le moment.'); return; }
    const me = state && state.code;
    const mine = tradeable(p);
    const opts = mine.map((i) => `<option value="${esc2(i.uid)}">${esc2(instLabel(i))}</option>`).join('');
    const ov = document.createElement('div'); ov.className = 'pm-s4-modal';
    const card = (i) => `<div class="pm-s4-tcard"><canvas width="64" height="64" data-pp="${esc2(i.pokepomId)}"></canvas><b>${esc2(instLabel(i))}</b></div>`;
    ov.innerHTML = `<div class="pm-s4-box" style="width:min(760px,100%)">
      <div class="pm-s4-row"><div class="pm-s4-chap"><span>Échanges</span><b>Troque tes PokePoms avec l’étage</b></div><button class="pm-btn" data-close>Fermer</button></div>
      <section class="pm-s4-tsec"><h4>Proposer</h4>${mine.length ? `<div class="pm-s4-row" style="justify-content:flex-start"><select data-to>${players.filter((x) => x.id !== me).map((x) => `<option value="${esc2(x.id)}" ${x.id === withId ? 'selected' : ''}>${esc2(x.pseudo)}</option>`).join('')}</select><select data-give>${opts}</select><button class="pm-btn" data-offer>Proposer l’échange</button></div><p class="pm-s4-note">Le PokePom part en attente jusqu’à la réponse. S’il est refusé, il te revient. Les PokePoms de ton équipe ne s’échangent pas.</p>` : '<p class="pm-s4-note">Il te faut au moins un PokePom hors de ton équipe pour proposer un échange.</p>'}</section>
      ${wishHtml(W, mine)}
      <section class="pm-s4-tsec"><h4>On te propose (${data.incoming.length})</h4>${data.incoming.length ? data.incoming.map((t) => `<div class="pm-s4-trow">${card(t.give)}<div class="pm-s4-tside"><span>De <b>${esc2(t.from ? t.from.pseudo : '?')}</b></span>${mine.length ? `<select data-back="${t.id}">${opts}</select><div class="pm-s4-row" style="justify-content:flex-start"><button class="pm-btn" data-accept="${t.id}">Accepter et donner</button><button class="pm-btn" data-decline="${t.id}">Refuser</button></div>` : '<span class="pm-s4-note">Ajoute un PokePom hors équipe pour pouvoir répondre.</span>'}</div></div>`).join('') : '<p class="pm-s4-note">Rien pour l’instant.</p>'}</section>
      <section class="pm-s4-tsec"><h4>En attente (${data.outgoing.length})</h4>${data.outgoing.length ? data.outgoing.map((t) => `<div class="pm-s4-trow">${card(t.give)}<div class="pm-s4-tside"><span>Pour <b>${esc2(t.to ? t.to.pseudo : '?')}</b></span><button class="pm-btn" data-cancel="${t.id}">Annuler</button></div></div>`).join('') : '<p class="pm-s4-note">Aucun échange en attente.</p>'}</section>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelectorAll('canvas[data-pp]').forEach((cv) => _drawPP(cv, cv.dataset.pp));
    wishBind(ov, W, mine);
    const busy = async (fn) => { ov.querySelectorAll('button').forEach((b) => { b.disabled = true; }); try { await fn(); } catch (e) { toast(e.message || 'Opération refusée.'); } ov.remove(); window.pmS4Trades(); };
    ov.addEventListener('click', (e) => {
      if (e.target === ov || e.target.closest('[data-close]')) return ov.remove();
      if (e.target.closest('[data-offer]')) return busy(async () => {
        const uid = ov.querySelector('[data-give]').value, to = ov.querySelector('[data-to]').value;
        pmSavePlayer(p); await pmSaveNow();
        await API('pokepom_trade_offer', { to, uid });
        p.collection = p.collection.filter((i) => i.uid !== uid); pmSavePlayer(p); await pmSaveNow();
        toast('Échange proposé. Tu seras prévenu dès la réponse.');
      });
      const acc = e.target.closest('[data-accept]');
      if (acc) return busy(async () => {
        const id = +acc.dataset.accept, uid = ov.querySelector(`[data-back="${id}"]`).value;
        pmSavePlayer(p); await pmSaveNow();
        const r = await API('pokepom_trade_answer', { id, uid });
        p.collection = p.collection.filter((i) => i.uid !== uid);
        const got = receive(p, r.received); pmSavePlayer(p); await pmSaveNow(); sfx('capture');
        if (got) toast(`🔄 Échange conclu : tu reçois ${PM_DEX[got.pokepomId].name} !`);
      });
      const dec = e.target.closest('[data-decline]');
      if (dec) return busy(async () => { await API('pokepom_trade_answer', { id: +dec.dataset.decline }); toast('Échange refusé.'); });
      const can = e.target.closest('[data-cancel]');
      if (can) return busy(async () => { await API('pokepom_trade_cancel', { id: +can.dataset.cancel }); await claimTrades(); });
    });
  };

  /* ── Pension et œufs ── */
  const PRE_EVO = Object.fromEntries(Object.entries(PM_EVOLUTIONS).map(([a, b]) => [b, a]));
  const baseForm = (id) => { let k = id, n = 0; while (PRE_EVO[k] && n++ < 4) k = PRE_EVO[k]; return k; };
  const EGG_EVERY = 1200, EGG_HATCH = 2000, EGG_DAY = 3; // environ 3 min 30 de marche pour un œuf, 6 min pour l'éclosion (26 s et 23 s avant)
  function pension() { const st = s4(); st.pension = st.pension || { slots: [], steps: 0, eggs: [] }; return st.pension; }
  function pensionStep() {
    const P = pension(), p = pmGetPlayer();
    P.slots = P.slots.filter((uid) => p.collection.some((i) => i.uid === uid));
    let changed = false;
    if (P.slots.length === 2) {
      P.steps++;
      const today = new Date().toLocaleDateString('fr-CA'); if (P.day !== today) { P.day = today; P.n = 0; }
      if (P.steps % EGG_EVERY === 0 && P.eggs.length < 3 && (P.n || 0) < EGG_DAY) {
        const parents = P.slots.map((uid) => p.collection.find((i) => i.uid === uid)).filter((i) => !PM_DEX[i.pokepomId].legendary);
        if (parents.length) { const par = parents[Math.floor(Math.random() * parents.length)]; P.n = (P.n || 0) + 1; P.eggs.push({ species: baseForm(par.pokepomId), steps: 0 }); toast('🥚 La pension a trouvé un œuf ! Marche pour le faire éclore.'); sfx('item'); }
      }
      changed = true;
    }
    P.eggs.forEach((egg) => { egg.steps++; changed = true; });
    const ready = P.eggs.filter((egg) => egg.steps >= EGG_HATCH);
    if (ready.length) {
      P.eggs = P.eggs.filter((egg) => egg.steps < EGG_HATCH);
      ready.forEach((egg) => {
        const inst = pmCreatePokePomInstance(egg.species, 1);
        if (Math.random() < SHINY_RATE * 2) inst.shiny = true;
        receive(p, inst); markSeen(egg.species);
        toast(`🐣 Ton œuf éclot : c’est un ${PM_DEX[egg.species].name}${inst.shiny ? ' chromatique ✨' : ''} !`); sfx('capture');
      });
    }
    if (changed && P.steps % 10 === 0) pmSavePlayer(p);
    if (ready.length) pmSavePlayer(p);
  }
  window.pmS4Pension = function () {
    const p = pmGetPlayer(), P = pension();
    const free = (p.collection || []).filter((i) => !(p.team || []).includes(i.uid) && !PM_DEX[i.pokepomId].legendary);
    const slot = (k) => { const uid = P.slots[k], inst = uid && p.collection.find((i) => i.uid === uid);
      return inst ? `<div class="pm-s4-tcard"><canvas width="64" height="64" data-pp="${esc2(inst.pokepomId)}"></canvas><b>${esc2(instLabel(inst))}</b><button class="pm-btn" data-out="${k}">Reprendre</button></div>`
        : `<div class="pm-s4-tcard empty"><span>Place libre</span>${free.length ? `<select data-in="${k}"><option value="">Choisir…</option>${free.filter((i) => !P.slots.includes(i.uid)).map((i) => `<option value="${esc2(i.uid)}">${esc2(instLabel(i))}</option>`).join('')}</select>` : '<em>Aucun PokePom hors équipe</em>'}</div>`; };
    const ov = document.createElement('div'); ov.className = 'pm-s4-modal';
    ov.innerHTML = `<div class="pm-s4-box" style="width:min(640px,100%)">
      <div class="pm-s4-row"><div class="pm-s4-chap"><span>Pension</span><b>Deux PokePoms, un œuf de temps en temps</b></div><button class="pm-btn" data-close>Fermer</button></div>
      <p class="pm-s4-note">Dépose deux PokePoms hors de ton équipe. Tous les ${EGG_EVERY} pas sur la carte, ils trouvent un œuf (${EGG_DAY} par jour, trois à la fois au maximum). Chaque œuf éclot après ${EGG_HATCH} pas : il donne un PokePom de niveau 1, de la forme de base d’un des parents.</p>
      <div class="pm-s4-pens">${slot(0)}${slot(1)}</div>
      <div class="pm-s4-bar" title="Prochain œuf"><i style="width:${P.slots.length === 2 ? Math.round(((P.steps % EGG_EVERY) / EGG_EVERY) * 100) : 0}%"></i></div>
      <div class="pm-s4-eggs">${P.eggs.length ? P.eggs.map((egg) => `<div class="pm-s4-egg"><span>🥚</span><div class="pm-s4-bar"><i style="width:${Math.round((egg.steps / EGG_HATCH) * 100)}%"></i></div><em>${EGG_HATCH - egg.steps} pas</em></div>`).join('') : '<p class="pm-s4-note">Pas d’œuf pour l’instant.</p>'}</div>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelectorAll('canvas[data-pp]').forEach((cv) => _drawPP(cv, cv.dataset.pp));
    ov.addEventListener('click', (e) => {
      if (e.target === ov || e.target.closest('[data-close]')) return ov.remove();
      const o = e.target.closest('[data-out]');
      if (o) { const uid = P.slots[+o.dataset.out]; P.slots = P.slots.filter((x) => x !== uid); const inst = p.collection.find((i) => i.uid === uid); if (inst) delete inst.inPension; pmSavePlayer(p); ov.remove(); window.pmS4Pension(); }
    });
    ov.addEventListener('change', (e) => {
      const sel = e.target.closest('[data-in]'); if (!sel || !sel.value) return;
      P.slots = [...P.slots, sel.value].slice(0, 2); const inst = p.collection.find((i) => i.uid === sel.value); if (inst) inst.inPension = true;
      pmSavePlayer(p); ov.remove(); window.pmS4Pension();
    });
  };


  /* ── Niveau maximum : 30, puis 50 une fois la Ligue faite ── */
  const CAP_BASE = 30;
  function capUnlocked(p) { p = p || pmGetPlayer(); return !!p && ((p.leagueBestScore || 0) >= 3 || ((p.story && p.story.done) || []).includes('2g') || !!(p.s4 && p.s4.cap50)); }
  function levelCap(p) { return capUnlocked(p) ? PM_LEVEL_MAX : CAP_BASE; }
  const _gainXP = pmGainXP;
  pmGainXP = function (inst, amount) {
    const cap = levelCap();
    if (inst.level >= cap) { inst.xp = 0; return { leveledUp: false, evolved: false }; }
    const r = _gainXP(inst, amount);
    if (inst.level > cap) { inst.level = cap; inst.xp = 0; }
    const p = pmGetPlayer();
    if (capUnlocked(p) && !(p.s4 && p.s4.cap50)) { s4().cap50 = true; setTimeout(() => toast('⭐ Tes PokePoms peuvent désormais monter jusqu’au niveau 50.'), 300); }
    return r;
  };

  /* ── Tour de combat (après la Ligue) : étages sans fin, revanche des champions tous les 5 étages ── */
  const TOWER_TRIES = 3;
  const TYPES9 = ['plante', 'feu', 'eau', 'electrique', 'air', 'ombre', 'lumiere', 'glace', 'metal'];
  function towerState() { const st = s4(); const d = new Date().toDateString(); st.tower = st.tower || { day: d, tries: 0, floor: 0, best: 0 }; if (st.tower.day !== d) { st.tower.day = d; st.tower.tries = 0; st.tower.floor = 0; } return st.tower; }
  function towerTeam(floor) {
    const champ = floor % 5 === 0, type = TYPES9[(floor * 7) % TYPES9.length];
    const pool = PM_DEX_IDS.filter((id) => { const d = PM_DEX[id]; return !d.legendary && !d.secret && (FEAT().r3 || (d.region || 1) !== 3) && (d.region !== 4 || r4Unlocked()) && (!champ || d.type === type); });
    const lvl = Math.min(PM_LEVEL_MAX, 26 + floor * 2);
    return Array.from({ length: 3 }, (_, i) => [pool[(floor * 13 + i * 29) % pool.length], Math.min(PM_LEVEL_MAX, lvl + (champ && i === 2 ? 2 : 0))]);
  }
  window.pmS4Tower = async function () {
    const p = pmGetPlayer(), T = towerState();
    let board = [];
    try { const all = await window.dbGet('pommon_league_tower'); board = Object.values(all || {}).sort((a, b) => b.best - a.best).slice(0, 5); } catch (e) {}
    const ov = document.createElement('div'); ov.className = 'pm-s4-modal';
    const unlocked = capUnlocked(p), next = T.floor + 1, champ = next % 5 === 0;
    ov.innerHTML = `<div class="pm-s4-box" style="width:min(640px,100%)">
      <div class="pm-s4-row"><div class="pm-s4-chap"><span>Après la Ligue</span><b>Tour de combat</b></div><button class="pm-btn" data-close>Fermer</button></div>
      ${unlocked ? `<p class="pm-s4-note">Des étages sans fin, des adversaires toujours plus forts. Tous les 5 étages, un champion d’arène prend sa revanche avec trois PokePoms de son type. Chaque étage gagné rapporte des Pomels. ${TOWER_TRIES} montées par jour.</p>
      <div class="pm-s4-kpis"><div><span>Étage actuel</span><b>${T.floor}</b></div><div><span>Record</span><b>${T.best}</b></div><div><span>Montées restantes</span><b>${Math.max(0, TOWER_TRIES - T.tries)}</b></div></div>
      ${T.floor > 0 || T.tries < TOWER_TRIES ? `<button class="pm-btn pm-s4-cta" data-go>${T.floor > 0 ? `Étage ${next}${champ ? ' · revanche d’un champion' : ''}` : 'Commencer une montée'}</button>` : '<p class="pm-s4-note">Plus de montée aujourd’hui. Reviens demain.</p>'}
      ${board.length ? `<div class="pm-s4-tsec"><h4>Les plus hauts</h4>${board.map((b, i) => `<div class="pm-s4-row"><span>${i + 1}. ${esc2(b.pseudo)}</span><b>étage ${b.best}</b></div>`).join('')}</div>` : ''}`
      : '<p class="pm-s4-note">La Tour ouvre après la Ligue : fais au moins 3 victoires d’affilée en Ligue, ou termine le chapitre 2 de l’histoire. Tes PokePoms pourront alors aussi monter jusqu’au niveau 50.</p>'}
    </div>`;
    document.body.appendChild(ov);
    ov.addEventListener('click', (e) => {
      if (e.target === ov || e.target.closest('[data-close]')) return ov.remove();
      if (e.target.closest('[data-go]')) {
        if (T.floor === 0) T.tries++;
        pmSavePlayer(p); ov.remove();
        const floor = T.floor + 1, champ = floor % 5 === 0;
        startStoryBattle({ id: 'tower:' + floor, kind: 'tower', floor, team: towerTeam(floor) }, champ ? `Champion · étage ${floor}` : `Tour · étage ${floor}`);
      }
    });
  };
  async function towerWin(step) {
    const T = towerState();
    T.floor = step.floor; T.best = Math.max(T.best, T.floor);
    pmSavePlayer(pmGetPlayer()); pmSaveNow();
    reward(Math.min(600, 60 + step.floor * 30), `Tour de combat · étage ${step.floor}`);
    if (step.floor % 10 === 0 && window.pmS4Api) window.pmS4Api('pokepom_feed', { kind: 'tour', name: String(step.floor) }).catch(() => {});
    try { await window.dbSet('pommon_league_tower/' + state.code, { pseudo: state.name || 'Joueur', best: T.best }); } catch (e) {}
    bumpChallenge('tower', 1);
  }
  function towerLose() { const T = towerState(); T.floor = 0; pmSavePlayer(pmGetPlayer()); }

  /* ── Raid de la semaine : un légendaire, une barre de vie pour tout l'étage ── */
  const RAID_HP = 1500;
  window.pmS4Raid = async function () {
    let R;
    try { R = await API('pokepom_raid'); } catch (e) { toast('Raid indisponible pour le moment.'); return; }
    const pct = Math.round((R.hp / R.max_hp) * 100);
    const ov = document.createElement('div'); ov.className = 'pm-s4-modal';
    ov.innerHTML = `<div class="pm-s4-box" style="width:min(640px,100%)">
      <div class="pm-s4-row"><div class="pm-s4-chap"><span>Raid de la semaine · ${esc2(R.week)}</span><b>${esc2(PM_DEX[R.boss] ? PM_DEX[R.boss].name : R.boss)}</b></div><button class="pm-btn" data-close>Fermer</button></div>
      <div class="pm-s4-raid"><canvas width="64" height="64" data-pp="${esc2(R.boss)}"></canvas><div class="pm-s4-raidhp"><div class="pm-s4-bar big"><i style="width:${pct}%;background:linear-gradient(90deg,#FF7C86,#F5CF4A)"></i></div><span>${R.hp.toLocaleString('fr-FR')} / ${R.max_hp.toLocaleString('fr-FR')} PV · ${R.players} participant${R.players > 1 ? 's' : ''}</span></div></div>
      <p class="pm-s4-note">Tout l’étage tape le même boss. Trois attaques par jour : chaque combat inflige des dégâts à la barre commune, même si tu perds. Quand il tombe, chaque participant reçoit 1 500 Pomels et un exemplaire du légendaire.</p>
      <div class="pm-s4-kpis"><div><span>Tes dégâts</span><b>${R.my_dmg.toLocaleString('fr-FR')}</b></div><div><span>Attaques aujourd’hui</span><b>${R.tries_today} / ${R.tries_max}</b></div></div>
      ${R.claimable ? '<button class="pm-btn pm-s4-cta" data-claim>Récupérer ta récompense</button>' : R.beaten ? '<p class="pm-s4-note">Le boss est tombé. Rendez-vous lundi pour le prochain.</p>' : R.tries_today < R.tries_max ? '<button class="pm-btn pm-s4-cta" data-hit>Attaquer</button>' : '<p class="pm-s4-note">Tes trois attaques sont faites. Reviens demain.</p>'}
      ${R.top.length ? `<div class="pm-s4-tsec"><h4>Plus gros dégâts</h4>${R.top.map((t, i) => `<div class="pm-s4-row"><span>${i + 1}. ${esc2(t.player ? t.player.pseudo : '?')}</span><b>${t.dmg.toLocaleString('fr-FR')}</b></div>`).join('')}</div>` : ''}
    </div>`;
    document.body.appendChild(ov);
    ov.querySelectorAll('canvas[data-pp]').forEach((cv) => _drawPP(cv, cv.dataset.pp));
    ov.addEventListener('click', async (e) => {
      if (e.target === ov || e.target.closest('[data-close]')) return ov.remove();
      if (e.target.closest('[data-hit]')) { ov.remove(); startStoryBattle({ id: 'raid:' + R.week, kind: 'raid', boss: R.boss, team: [[R.boss, 40]] }, `Raid · ${PM_DEX[R.boss] ? PM_DEX[R.boss].name : R.boss}`); }
      if (e.target.closest('[data-claim]')) {
        try {
          const r = await API('pokepom_raid_claim');
          const p = pmGetPlayer(); const inst = pmCreatePokePomInstance(r.boss, 30); receive(p, inst); pmSavePlayer(p); await pmSaveNow();
          toast(`Raid gagné : +${r.reward} Pomels et ${PM_DEX[r.boss].name} rejoint ta collection !`); sfx('capture');
        } catch (err) { toast(err.message || 'Impossible pour le moment.'); }
        ov.remove(); window.pmS4Raid();
      }
    });
  };
  async function raidSend(bs) {
    if (bs.raidSent) return; bs.raidSent = true;
    const o = bs.opponentFighter, dmg = Math.max(0, Math.round(RAID_HP - Math.max(0, o.hp)));
    bs.raidDmg = dmg;
    try { await API('pokepom_raid_hit', { dmg }); bumpChallenge('raid', 1); } catch (e) { bs.raidErr = e.message; }
  }

  /* ── Défis PokePom : 3 par jour, 2 par semaine ── */
  const CHAL = {
    capture: { label: (n) => `Capture ${n} PokePoms`, n: [2, 3] }, win: { label: (n) => `Gagne ${n} combats sauvages`, n: [3, 4] }, walk: { label: (n) => `Marche ${n} pas`, n: [200, 300] },
    trainer: { label: () => 'Bats un dresseur', n: [1] }, hidden: { label: () => 'Trouve un objet caché', n: [1] }, type: { label: (n, t) => `Capture un PokePom ${t}`, n: [1] },
  };
  const WEEK = { capture: { label: (n) => `Capture ${n} PokePoms`, n: [10] }, win: { label: (n) => `Gagne ${n} combats sauvages`, n: [15] }, raid: { label: (n) => `Attaque le raid ${n} fois`, n: [3] }, tower: { label: (n) => `Gagne ${n} étages de la Tour`, n: [5] }, walk: { label: (n) => `Marche ${n} pas`, n: [1500] } };
  const isoWeek = (d) => { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return t.getUTCFullYear() + '-W' + Math.ceil(((t - y) / 86400000 + 1) / 7); };
  function pickList(defs, count, seed) {
    let a = 0; for (const ch of seed) a = (a * 31 + ch.charCodeAt(0)) >>> 0;
    const keys = Object.keys(defs).filter((k) => (k !== 'raid' && k !== 'tower') || capUnlocked() || k === 'raid'), out = [];
    while (out.length < count && keys.length) { a = (a * 1664525 + 1013904223) >>> 0; const k = keys.splice(a % keys.length, 1)[0]; const n = defs[k].n[a % defs[k].n.length]; const type = TYPES9[a % 7]; out.push({ id: k, n, type, got: 0, claimed: false }); }
    return out;
  }
  function chal() {
    const st = s4(), d = new Date(), day = d.toDateString(), wk = isoWeek(d);
    st.chal = st.chal || {};
    if (st.chal.day !== day) { st.chal.day = day; st.chal.daily = pickList(CHAL, 3, (state.code || '') + day); st.chal.bonus = false; }
    if (st.chal.week !== wk) { st.chal.week = wk; st.chal.weekly = pickList(WEEK, 2, (state.code || '') + wk); }
    return st.chal;
  }
  function bumpChallenge(kind, n, extra) {
    try {
      const C = chal(); let changed = false;
      [...C.daily, ...C.weekly].forEach((c) => { if (c.id !== kind || c.got >= c.n) return; if (kind === 'type' && extra !== c.type) return; c.got = Math.min(c.n, c.got + n); changed = true; if (c.got >= c.n) toast(`📋 Défi rempli : ${(CHAL[c.id] || WEEK[c.id]).label(c.n, c.type)}`); });
      if (kind === 'capture' && extra) bumpChallenge('type', 1, extra);
      if (changed) pmSavePlayer(pmGetPlayer());
    } catch (e) {}
  }
  window.pmS4Challenges = function () {
    const C = chal(), p = pmGetPlayer();
    const row = (c, defs, prize) => `<div class="pm-s4-chal ${c.got >= c.n ? 'ok' : ''}"><div><b>${(defs[c.id]).label(c.n, c.type)}</b><div class="pm-s4-bar"><i style="width:${Math.round((c.got / c.n) * 100)}%"></i></div></div><span>${c.got}/${c.n}</span>${c.claimed ? '<em>Reçu</em>' : c.got >= c.n ? `<button class="pm-btn" data-cl="${defs === CHAL ? 'd' : 'w'}:${c.id}">+${prize}</button>` : `<em>+${prize}</em>`}</div>`;
    const all3 = C.daily.every((c) => c.claimed);
    const ov = document.createElement('div'); ov.className = 'pm-s4-modal';
    ov.innerHTML = `<div class="pm-s4-box" style="width:min(600px,100%)">
      <div class="pm-s4-row"><div class="pm-s4-chap"><span>Défis PokePom</span><b>Aujourd’hui et cette semaine</b></div><button class="pm-btn" data-close>Fermer</button></div>
      <div class="pm-s4-tsec"><h4>Du jour</h4>${C.daily.map((c) => row(c, CHAL, 150)).join('')}</div>
      <p class="pm-s4-note">${all3 ? (C.bonus ? 'Bonus du jour reçu.' : '') : 'Les trois défis du jour réunis : +300 Pomels, et ton palier de Battle Pass du jour est validé.'}</p>
      ${all3 && !C.bonus ? '<button class="pm-btn pm-s4-cta" data-bonus>Récupérer le bonus du jour</button>' : ''}
      <div class="pm-s4-tsec"><h4>De la semaine</h4>${C.weekly.map((c) => row(c, WEEK, 800)).join('')}</div>
    </div>`;
    document.body.appendChild(ov);
    ov.addEventListener('click', async (e) => {
      if (e.target === ov || e.target.closest('[data-close]')) return ov.remove();
      const b = e.target.closest('[data-cl]');
      if (b) { const [kind, id] = b.dataset.cl.split(':'); const list = kind === 'd' ? C.daily : C.weekly; const c = list.find((x) => x.id === id && !x.claimed && x.got >= x.n); if (c) { c.claimed = true; pmSavePlayer(p); pmSaveNow(); reward(kind === 'd' ? 150 : 800, 'Défi PokePom'); sfx('item'); } ov.remove(); window.pmS4Challenges(); }
      if (e.target.closest('[data-bonus]')) {
        C.bonus = true; pmSavePlayer(p); pmSaveNow(); reward(300, 'Défis PokePom du jour');
        try { const r = await API('pokepom_challenges_done'); if (r && r.palier) toast(`Battle Pass : palier ${r.palier} validé !`); } catch (err) {}
        ov.remove(); window.pmS4Challenges();
      }
    });
  };


  /* ── Confort mobile : caméra en portrait, toucher pour avancer, barre d'outils défilante ── */
  const isPhone = () => window.matchMedia('(max-width: 700px)').matches;
  let holdTimer = null;
  function tapCell(e, cv) {
    const r = cv.getBoundingClientRect();
    const k = +cv.dataset.k || 1, wL = cv.width / k, hL = cv.height / k;
    let lx = ((e.clientX - r.left) / r.width) * wL, ly = ((e.clientY - r.top) / r.height) * hL;
    if (window.PMHD && k > 1) [lx, ly] = PMHD.untilt(lx, ly, wL, hL); // l'image est inclinée : on revient aux cases
    const cam = window.PM_CAM || { ox: 0, oy: 0 };
    return [(lx + cam.ox) / PM_TILE + _pmMapViewX, (ly + cam.oy) / PM_TILE + _pmMapViewY];
  }
  window.PMNET.cell = (e) => tapCell(e, e.target);
  function tapMove(e) {
    const [tx, ty] = tapCell(e, e.currentTarget);
    const dx = tx - (_pmMapPlayer.c + 0.5), dy = ty - (_pmMapPlayer.r + 0.5);
    if (Math.abs(dx) < 0.6 && Math.abs(dy) < 0.6) return null;
    return Math.abs(dx) > Math.abs(dy) ? [0, Math.sign(dx)] : [Math.sign(dy), 0];
  }
  // Touche maintenue = on marche en continu, au rythme d'un pas (sans attendre la répétition du clavier)
  const HELD = [];
  document.addEventListener('keydown', (e) => { const d = pmKeyDir(e); if (d && !HELD.some((h) => h.code === e.code)) HELD.push({ code: e.code, d }); });
  document.addEventListener('keyup', (e) => { const i = HELD.findIndex((h) => h.code === e.code); if (i >= 0) HELD.splice(i, 1); });
  window.addEventListener('blur', () => { HELD.length = 0; });
  function walkHeld() {
    if (!HELD.length || _pmView !== 'home' || window.PM_LOCK || document.getElementById('pm-lore-overlay')) return;
    if (Date.now() - _pmMapLastStep < PM_STEP_COOLDOWN) return;
    const { d } = HELD[HELD.length - 1]; pmMapTryMove(d[0], d[1]);
  }
  function bindTouchMove(cv) {
    const stop = () => { clearInterval(holdTimer); holdTimer = null; };
    cv.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      e.preventDefault();
      const d = tapMove(e); if (!d) return;
      pmMapTryMove(d[0], d[1]);
      stop(); holdTimer = setInterval(() => { if (_pmView !== 'home') return stop(); pmMapTryMove(d[0], d[1]); }, PM_STEP_COOLDOWN + 5);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => cv.addEventListener(ev, stop));
  }

  // Croix tactile (déc. 2026) : on marche tant que le doigt reste appuyé, petit bouton ⇄ pour les gauchers,
  // et la carte se recadre quand on tourne le téléphone (portrait : vue haute, paysage : vue large).
  function setupPad() {
    const pad = document.getElementById('pm-map-dpad');
    if (!pad || pad.dataset.s4) return;
    pad.dataset.s4 = '1';
    const DIR = { 'pm-dpad-up': [-1, 0], 'pm-dpad-down': [1, 0], 'pm-dpad-left': [0, -1], 'pm-dpad-right': [0, 1] };
    let t = null;
    const stop = () => { clearInterval(t); t = null; pad.querySelectorAll('.on').forEach((b) => b.classList.remove('on')); };
    pad.querySelectorAll('.pm-map-dpad-btn').forEach((b) => {
      const d = DIR[[...b.classList].find((c) => DIR[c])];
      if (!d) return;
      b.removeAttribute('ontouchstart');
      b.setAttribute('aria-label', { '-1,0': 'Haut', '1,0': 'Bas', '0,-1': 'Gauche', '0,1': 'Droite' }[d.join()]);
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault(); stop(); b.classList.add('on');
        if (!_pmMapPlayer) return;
        pmMapTryMove(d[0], d[1]);
        t = setInterval(() => { if (_pmView !== 'home' || !document.body.contains(b)) return stop(); pmMapTryMove(d[0], d[1]); }, PM_STEP_COOLDOWN + 5);
      });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => b.addEventListener(ev, stop));
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    });
    pad.insertAdjacentHTML('beforeend', '<button class="pm-dpad-swap" type="button" aria-label="Inverser le côté de la croix (gaucher)" title="Inverser le côté (gaucher)">⇄</button>');
    pad.querySelector('.pm-dpad-swap').addEventListener('click', () => {
      const on = !document.documentElement.classList.contains('pm-lefty');
      document.documentElement.classList.toggle('pm-lefty', on);
      try { localStorage.setItem('pomel-gaucher', on ? '1' : '0'); } catch (e) {}
    });
  }
  // Taille de la vue : en plein écran, elle prend les proportions de l'écran
  function camSize() {
    if (document.documentElement.classList.contains('pm-fs')) {
      const a = window.innerWidth / Math.max(1, window.innerHeight);
      return a >= 1 ? [Math.min(640, Math.round(256 * a)), 256] : [240, Math.min(528, Math.round(240 / a))];
    }
    return isPhone() ? [240, 304] : [384, 256];
  }
  window.pmS4Fit = function () {
    const cv = document.getElementById('pm-map-canvas');
    if (!cv) return;
    const KH = +cv.dataset.k || 1, [w, h] = camSize();
    if (cv.width !== w * KH || cv.height !== h * KH) { cv.width = w * KH; cv.height = h * KH; try { pmRenderMap(); } catch (e) {} }
  };

  let CUR_M = null;
  function r3DrawLayer(ctx, canvas, M, T) {
    CUR_M = M;
    const X = MAPX[M.mapId];
    { const P0 = _pmMapPlayer, shut = (r, c) => !M.grid[r] || [undefined, 2, 6, 8, 30].includes(M.grid[r][c]); // une sauvegarde dans un mur (maison déplacée) : on la remet à côté
      if (X.houses && shut(P0.r, P0.c)) { let best = null; for (let r = 0; r < M.H; r++) for (let c = 0; c < M.W; c++) if ([0, 7].includes(M.grid[r][c]) && !X.deco[r][c]) { const d = Math.hypot(r - P0.r, c - P0.c); if (!best || d < best[0]) best = [d, r, c]; } if (best) { P0.r = best[1]; P0.c = best[2]; window.PM_TW = null; } } }
    { const PPv = pmPlayerPos(); window.PM_SEE = [(PPv.c - _pmMapViewX) * T + 1, (PPv.r - _pmMapViewY) * T - 8, (PPv.c - _pmMapViewX) * T + 15, (PPv.r - _pmMapViewY) * T + 14]; }
    if (!X) { if (window.PMHD) PMHD.flush(ctx); return null; }
    applyCleared(M);
    const t = Date.now(), lights = [], smokes = [];
    const r3 = M.mapId === 'r3';
    const kk = +canvas.dataset.k || 1, cols = Math.ceil(canvas.width / kk / T) + 1, rows = Math.ceil(canvas.height / kk / T) + 1;
    for (let vr = 0; vr < rows; vr++) for (let vc = 0; vc < cols; vc++) {
      const mr = vr + _pmMapViewY, mc = vc + _pmMapViewX;
      if (mr < 0 || mr >= M.H || mc < 0 || mc >= M.W) continue;
      const cell = M.grid[mr][mc];
      if (cell === 26) { if (r3) { const tq = X.life && X.life.trainers.find((q) => q.r === mr && q.c === mc); r3Tile(ctx, vc * T, vr * T, tq && tq.under === 7 ? 7 : 0, null, M.zones[mr][mc], mr, mc, t, lights); } else if (M.zones[mr][mc]) zoneTile(ctx, vc * T, vr * T, 0, null, M.zones[mr][mc], mr, mc, t, lights); else if (HDON(ctx)) { const tr = X.life && X.life.trainers.find((q) => q.r === mr && q.c === mc); if (tr && tr.under === 7) groundUnder(ctx, M, vc * T, vr * T, mr, mc); else PMHD.floor(ctx, vc * T, vr * T, GBA.grass, mr, mc); } else { ctx.fillStyle = GBA.grass; ctx.fillRect(vc * T, vr * T, T, T); } continue; }
      if (GATES[cell]) {
        if (r3) r3Tile(ctx, vc * T, vr * T, 0, null, M.zones[mr][mc], mr, mc, t, lights); else zoneTile(ctx, vc * T, vr * T, 0, null, M.zones[mr][mc], mr, mc, t, lights);
        drawGate(ctx, vc * T, vr * T, cell, t); continue;
      }
      if ([34, 35, 36, 37].includes(cell) && HDON(ctx)) { // ponton, entrée/sortie de grotte, coffre
        const x = vc * T, y = vr * T, z = M.zones[mr][mc], dg = !!DUNGEONS[M.mapId];
        if (cell === 34 || cell === 35) PMHD.water(ctx, x, y, '#2A7FC4', '#BDE6FF', t, mr, mc);
        else PMHD.floor(ctx, x, y, ZFLOOR[z] ? ZFLOOR[z][0] : (M.zoneDefs && M.zoneDefs[z] ? M.zoneDefs[z].ground : GBA.grass), mr, mc);
        const kind = cell === 37 ? ((s4().found || {})[M.mapId] || []).includes('coffre') ? 'chestOpen' : 'chest' : cell === 36 ? (dg ? 'exitlight' : 'cavemouth') : 'dock';
        PMHD.later(y + 2, () => PMHD.prop(ctx, x, y, kind, t, mc));
        if (cell === 36 && dg) lights.push([x + 8, y + 8, 40, 'rgba(255,240,200,']);
        if (cell === 37) lights.push([x + 8, y + 8, 30, 'rgba(255,220,120,']);
        continue;
      }
      if ((cell === 13 || cell === 14) && r3 && HDON(ctx)) {
        const x = vc * T, y = vr * T; groundUnder(ctx, M, x, y, mr, mc);
        if (cell === 13) PMHD.sign(ctx, x, y);
        else { const sd = (mr * 13 + mc * 7) % 3; PMHD.later(y + 1, () => PMHD.person(ctx, x, y, { shirt: ['#5B8FD6', '#E0709A', '#6FC07A'][sd], hair: ['#4A3020', '#2A2A3A', '#8A5A2A'][sd] }, 1, 0, t)); }
        continue;
      }
      if ((cell === 13 || cell === 14) && !r3 && HDON(ctx) && ZFLOOR[M.zones[mr][mc]]) {
        const x = vc * T, y = vr * T, zf = ZFLOOR[M.zones[mr][mc]][0];
        if (cell === 13) { PMHD.floor(ctx, x, y, zf, mr, mc); PMHD.sign(ctx, x, y); }
        else {
          const P = [7, 14, 16, 17, 20, 26], g = (a, b) => (M.grid[a] ? M.grid[a][b] : -1), e = { n: P.includes(g(mr - 1, mc)), s: P.includes(g(mr + 1, mc)), w: P.includes(g(mr, mc - 1)), o: P.includes(g(mr, mc + 1)) };
          if (e.n || e.s || e.w || e.o) PMHD.path(ctx, x, y, mr, mc, e, zf); else PMHD.floor(ctx, x, y, zf, mr, mc);
          const sd = (mr * 13 + mc * 7) % 3;
          PMHD.later(y + 1, () => PMHD.person(ctx, x, y, { shirt: ['#5B8FD6', '#E0709A', '#6FC07A'][sd], hair: ['#4A3020', '#2A2A3A', '#8A5A2A'][sd] }, 1, 0, t));
        }
        continue;
      }
      if (![0, 1, 6, 7, 8, 9].includes(cell)) { if (cell === 5) lights.push([vc * T + 8, vr * T + 8, 26, 'rgba(255,230,170,']); continue; }
      const sd = X.deco[mr][mc];
      if (r3 && (SECRET_ZONES[M.zones[mr][mc]] || ['fence', 'gateOpen', 'plaza', 'wheel', 'wheelX', 'thicket'].includes(sd))) { zoneTile(ctx, vc * T, vr * T, cell, sd, M.zones[mr][mc], mr, mc, t, lights); continue; }
      if (r3) {
        const d = X.deco[mr][mc] || (cell === 8 && !M.zones[mr][mc] ? 'platane' : null); // arbres d'alignement hors quartiers
        r3Tile(ctx, vc * T, vr * T, d === 'bldg' ? 7 : cell, d === 'bldg' ? null : d, M.zones[mr][mc], mr, mc, t, lights);
        if (d === 'chimney') smokes.push([vc * T, vr * T, mc]);
      } else {
        const d = X.deco[mr][mc];
        if (!d && !M.zones[mr][mc]) continue; // campagne : rendu de la S3
        if (d === 'bldg') { const zf = ZFLOOR[M.zones[mr][mc]], zd = M.zoneDefs && M.zoneDefs[M.zones[mr][mc]]; if (HDON(ctx)) PMHD.floor(ctx, vc * T, vr * T, zf ? zf[0] : (zd && zd.ground) || GBA.grass, mr, mc); else if (HDON(ctx)) { const tr = X.life && X.life.trainers.find((q) => q.r === mr && q.c === mc); if (tr && tr.under === 7) groundUnder(ctx, M, vc * T, vr * T, mr, mc); else PMHD.floor(ctx, vc * T, vr * T, GBA.grass, mr, mc); } else { ctx.fillStyle = GBA.grass; ctx.fillRect(vc * T, vr * T, T, T); } continue; }
        zoneTile(ctx, vc * T, vr * T, cell, d, M.zones[mr][mc], mr, mc, t, lights);
      }
    }
    // façades (débordent au-dessus de leur emprise)
    const pulse = Math.abs(Math.sin(t / 450));
    const vis = (b) => b.r1 + 2 >= _pmMapViewY && b.r0 - 2 <= _pmMapViewY + rows && b.c1 >= _pmMapViewX && b.c0 <= _pmMapViewX + cols;
    [...X.houses, ...X.buildings].filter(vis).sort((a, b) => a.r0 - b.r0).forEach((b) => {
      if (HDON(ctx)) for (let r = b.r0; r < b.r1; r++) for (let c = b.c0; c < b.c1; c++) {
        const x = (c - _pmMapViewX) * T, y = (r - _pmMapViewY) * T, z = M.zones && M.zones[r] ? M.zones[r][c] : null, zd = z && M.zoneDefs ? M.zoneDefs[z] : null;
        if (r3 || r === b.r1 - 1) groundUnder(ctx, M, x, y, r, c); else PMHD.floor(ctx, x, y, ZFLOOR[z] ? ZFLOOR[z][0] : (zd && zd.ground) || GBA.grass, r, c);
      } // le bâtiment peint ne remplit pas tout son carré
      if (HDON(ctx)) PMHD.later((b.r1 - _pmMapViewY) * T - 1, () => drawFacade(ctx, b, T, t, pulse)); else drawFacade(ctx, b, T, t, pulse);
      if (isNight()) lights.push([(b.c0 - _pmMapViewX) * T + (b.c1 - b.c0) * T / 2, (b.r0 - _pmMapViewY) * T + 20, 26, 'rgba(255,224,138,']);
    });
    if (r3) { r3Trains(ctx, T, t); smokes.forEach(([x, y, c]) => r3Smoke(ctx, x, y, t, c)); }
    drawLife(ctx, M, X, T, t, cols, rows);
    r3Player(ctx, T);
    return lights;
  }

  // Nuit (19 h – 7 h) et galeries sombres : un calque d'ombre percé par les lumières
  function r3Lights(ctx, canvas, M, T, lights) {
    const z = M.zones[_pmMapPlayer.r] && M.zones[_pmMapPlayer.r][_pmMapPlayer.c];
    const night = isNight();
    const DARK = { catacombes: 'rgba(6,5,10,0.88)', grotte: 'rgba(12,8,24,0.62)', marais_oblivion: 'rgba(18,22,34,0.42)', dg_grotte: 'rgba(8,6,16,0.7)', dg_mines: 'rgba(12,8,4,0.66)' };
    const cata = !!DARK[z];
    if (!cata && !night) return;
    if (!_lightCv) _lightCv = document.createElement('canvas');
    const kk = +canvas.dataset.k || 1, L = _lightCv; L.width = canvas.width / kk + T; L.height = canvas.height / kk + T; // + une case : la caméra glisse
    const g = L.getContext('2d');
    g.fillStyle = cata ? DARK[z] : 'rgba(8,14,40,0.42)';
    g.fillRect(0, 0, L.width, L.height);
    g.globalCompositeOperation = 'destination-out';
    const hole = (x, y, rad) => { const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.55, 'rgba(0,0,0,.7)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); };
    const PPl = pmPlayerPos(), px = (PPl.c - _pmMapViewX) * T + T / 2, py = (PPl.r - _pmMapViewY) * T + T / 2;
    hole(px, py, DUNGEONS[M.mapId] ? 72 + Math.sin(Date.now() / 160) * 3 : cata ? 44 + Math.sin(Date.now() / 160) * 2 : 30); // en donjon : une lanterne
    lights.forEach(([x, y, rad]) => hole(x, y, rad));
    ctx.drawImage(L, 0, 0);
    // halo coloré des lampes
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    lights.forEach(([x, y, rad, col]) => { const gr = ctx.createRadialGradient(x, y, 0, x, y, rad * 0.7); gr.addColorStop(0, col + (cata ? '0.35)' : '0.28)')); gr.addColorStop(1, col + '0)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, rad * 0.7, 0, 7); ctx.fill(); });
    ctx.restore();
  }

  // Rendu des nouvelles tuiles par-dessus la carte de la S3
  const _render = pmRenderMap;
  pmRenderMap = function () {
    const shown = _pmMapCanvas;
    if (!shown || !shown.isConnected) return;
    walkHeld();
    if (!shown.isConnected || _pmMapCanvas !== shown) return; // un pas vient d'ouvrir un combat ou un bâtiment
    // le monde est dessiné dans une image à part, puis incliné vers l'écran : pas de recopie de l'image entière
    const scene = window.PMHD && +shown.dataset.k > 1 ? PMHD.scene(shown) : null;
    if (scene) _pmMapCanvas = scene;
    try { drawWorld(shown, scene); } finally { if (_pmMapCanvas === scene) _pmMapCanvas = shown; }
  };
  function drawWorld(shown, scene) {
    _render();
    let canvas = _pmMapCanvas;
    if (!canvas) return;
    let ctx = canvas.getContext('2d'), T = PM_TILE, M = pmGetActiveMapData();
    const kk = +canvas.dataset.k || 1, cols = Math.ceil(canvas.width / kk / T) + 1, rows = Math.ceil(canvas.height / kk / T) + 1;
    const r3Light = r3DrawLayer(ctx, canvas, M, T);
    const step = currentStep();
    const dict = storyDictFor(M.mapId);
    const pulse = Math.abs(Math.sin(Date.now() / 450));
    for (let vr = 0; vr < rows; vr++) for (let vc = 0; vc < cols; vc++) {
      const mr = vr + _pmMapViewY, mc = vc + _pmMapViewX;
      if (mr < 0 || mr >= M.H || mc < 0 || mc >= M.W) continue;
      const cell = M.grid[mr][mc], x = vc * T, y = vr * T;
      if (cell === 16 || cell === 17) {
        ctx.fillStyle = GBA.path; ctx.fillRect(x, y, T, T);
        ctx.fillStyle = '#3A2A5A'; ctx.fillRect(x + 2, y, T - 4, T);
        ctx.fillStyle = cell === 16 && !r3Unlocked() ? '#6B6E76' : '#FF7C86'; ctx.fillRect(x + 4, y + 3, T - 8, T - 3);
        ctx.fillStyle = '#F5CF4A'; ctx.fillRect(x + 7, y + 6 + Math.round(pulse * 2), 2, 2);
      } else if (cell === 20) {
        const id = dict[mr + ',' + mc], npc = NPCS[id], L = LOOKS[npc ? npc.look : 'grunt'];
        if (HDON(ctx)) {
          groundUnder(ctx, M, x, y, mr, mc);
          PMHD.later(y + 1, () => {
            PMHD.person(ctx, x, y, { shirt: L.body, hair: L.hair, scarf: L.accent, g: whoIs(NPCS[id] && NPCS[id].name) }, 1, 0, 0);
            if (step && step.npc === id) questMark(ctx, x + 8, y - 13 - pulse * 2.5);
          });
          continue;
        }
        ctx.fillStyle = GBA.path; ctx.fillRect(x, y, T, T);
        ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(x + 8, y + 15, 5, 2, 0, 0, 7); ctx.fill();
        ctx.fillStyle = L.body; ctx.fillRect(x + 4, y + 7, 8, 6);
        ctx.fillStyle = L.accent; ctx.fillRect(x + 7, y + 7, 2, 4);
        ctx.fillStyle = '#F0C890'; ctx.fillRect(x + 5, y + 2, 6, 5);
        ctx.fillStyle = L.hair; ctx.fillRect(x + 4, y + 1, 8, 3);
        ctx.fillStyle = '#1A1A22'; ctx.fillRect(x + 6, y + 4, 1, 1); ctx.fillRect(x + 9, y + 4, 1, 1);
        ctx.fillStyle = '#3A3A48'; ctx.fillRect(x + 5, y + 13, 2, 3); ctx.fillRect(x + 9, y + 13, 2, 3);
        if (step && step.npc === id) {
          questMark(ctx, x + 8, y - 11 - Math.round(pulse * 2));
        }
      }
    }
    if (window.PMHD) PMHD.flush(ctx); // arbres, façades et personnages, du fond vers l'avant
    if (r3Light) r3Lights(ctx, canvas, M, T, r3Light);
    if (scene) { PMHD.tilt(scene, shown); _pmMapCanvas = canvas = shown; ctx = shown.getContext('2d'); } // fausse 3D : caméra inclinée (après le décor, avant météo et étalonnage)
    const ks = +canvas.dataset.k || 1; ctx.setTransform(ks, 0, 0, ks, 0, 0); // météo et étalonnage : repère de l'écran, pas du monde
    const here = M.zones[_pmMapPlayer.r] && M.zones[_pmMapPlayer.r][_pmMapPlayer.c];
    if (here && CLIMATE[here]) weatherFx(ctx, canvas, weatherFor(here), Date.now());
    if (window.PMHD && +canvas.dataset.k > 1) PMHD.grade(ctx, canvas.width / +canvas.dataset.k, canvas.height / +canvas.dataset.k, isNight());
    markVisited(M.mapId, here);
    guide(M);
    netTick(M);
    if (SND.on && _pmView === 'home') musicForView();
    drawMinimap(M);
    // Étiquette de zone pour la Région 3
    if (M.mapId === 'r3') {
      const z = M.zones[_pmMapPlayer.r] && M.zones[_pmMapPlayer.r][_pmMapPlayer.c];
      const cell = M.grid[_pmMapPlayer.r][_pmMapPlayer.c];
      const el = document.getElementById('pm-map-zone-label');
      if (el) el.textContent = z ? R3_ZONES[z].label : cell === 5 ? 'Centre PokePom' : 'La Grande Ceinture';
    }
    const lab = document.getElementById('pm-map-zone-label');
    if (lab) {
      const w = here && CLIMATE[here] ? WEATHER[weatherFor(here)] : null;
      const extra = (w && weatherFor(here) !== 'clair' ? ` · ${w.icon} ${w.label}` : '') + (isNight() ? ' · 🌙 Nuit' : '');
      if (extra && !lab.textContent.endsWith(extra)) lab.textContent = lab.textContent.split(' · ')[0] + extra;
    }
  }

  /* ═════════════════════════════════════════════════════════════════
     RÉGION 4 — L'ARCHIPEL DES AGRUMES (après la Tour Grisaille)
     Une île principale (village, Centre, ponton du ferry) et quatre îles reliées par des ponts.
     Débloquée par l'étape 4a (la capitaine, sur l'Île du Phare en Région 2).
     ═════════════════════════════════════════════════════════════════ */
  const R4_W = 80, R4_H = 56;
  const R4_ZONES = {
    ile_citron: { label: 'Île Citron',         grass1: '#8CC860', grass2: '#A8DC78', ground: '#9CD070', types: ['plante', 'lumiere'], legendRate: 0 },
    jungle:     { label: 'Jungle Bergamote',   grass1: '#2E6A32', grass2: '#4A8A44', ground: '#3A7A3C', types: ['plante', 'air'], legendRate: 0 },
    recif:      { label: 'Récif des Agrumes',  grass1: '#C8B070', grass2: '#E0CC8A', ground: '#E8D49A', types: ['eau', 'glace'], legendRate: 0 },
    volcan:     { label: 'Volcan du Cédrat',   grass1: '#5A3A30', grass2: '#7A4A38', ground: '#5A4038', types: ['feu', 'ombre'], legendRate: 0 },
  };
  ZFLOOR.ile_citron = ['#9CD070', '#ACE080', '#8CC060']; ZFLOOR.jungle = ['#3A7A3C', '#4A8A4C', '#2A6A2C'];
  ZFLOOR.recif = ['#E8D49A', '#F0DEAA', '#D8C084']; ZFLOOR.volcan = ['#5A4038', '#6A4A40', '#4A302A'];
  Object.assign(ZONE_SKIN, {
    ile_citron: { tall: 'grassE', flower: null, obst: 'palm', water: 'sea', strayWater: 0 },
    jungle:     { tall: 'fern2', flower: 'mushroom', obst: 'bigtree', water: 'sea', strayWater: 0 },
    recif:      { tall: 'dune', flower: 'shell', obst: 'palm', water: 'sea', strayWater: 'keep' },
    volcan:     { tall: 'ashgrass', flower: 'ember', obst: 'basalt', water: 'lava', strayWater: 'keep' },
  });
  let R4 = null;
  const r4Unlocked = () => !!window.PM_TEST_ALL || story().done.includes('4a');
  function buildR4() {
    const W = R4_W, H = R4_H, grid = [], zones = [];
    for (let r = 0; r < H; r++) { grid[r] = []; zones[r] = []; for (let c = 0; c < W; c++) { grid[r][c] = 6; zones[r][c] = null; } }
    const hh = (a, b) => { const n = Math.sin(a * 91.7 + b * 37.3) * 43758.5453; return n - Math.floor(n); };
    const isles = [
      { id: null, cx: 40, cy: 29, rx: 14, ry: 10 },
      { id: 'ile_citron', cx: 17, cy: 13, rx: 12, ry: 8 }, { id: 'jungle', cx: 63, cy: 13, rx: 12, ry: 8.5 },
      { id: 'recif', cx: 17, cy: 44, rx: 12, ry: 8 }, { id: 'volcan', cx: 63, cy: 44, rx: 12, ry: 8 },
    ];
    for (const I of isles) for (let r = 1; r < H - 1; r++) for (let c = 1; c < W - 1; c++) {
      const e = ((c - I.cx) / I.rx) ** 2 + ((r - I.cy) / I.ry) ** 2, wob = (hh(Math.floor(c / 3), Math.floor(r / 3)) - 0.5) * 0.45;
      if (e > 1 + wob) continue;
      if (I.id) { zones[r][c] = I.id; const x = Math.random(); grid[r][c] = x < 0.5 ? 1 : x < 0.78 ? 0 : x < 0.86 ? 9 : x < 0.95 ? 8 : 6; }
      else grid[r][c] = Math.random() < 0.05 ? 8 : 0;
    }
    // ponts de l'île principale vers chaque île
    const bridge = (r0, c0, r1, c1) => { let r = r0, c = c0; while (c !== c1) { if (grid[r][c] !== 2) { grid[r][c] = 7; zones[r][c] = null; } c += Math.sign(c1 - c); } while (r !== r1) { if (grid[r][c] !== 2) { grid[r][c] = 7; zones[r][c] = null; } r += Math.sign(r1 - r); } grid[r][c] = 7; zones[r][c] = null; };
    bridge(29, 40, 13, 17); bridge(29, 41, 13, 63); bridge(30, 40, 44, 17); bridge(30, 41, 44, 63);
    // Centre PokePom et ponton sur l'île principale
    for (let dr = 0; dr <= 2; dr++) for (let dc = 0; dc <= 2; dc++) grid[24 + dr][33 + dc] = 2;
    grid[26][34] = 5; grid[27][34] = 7;
    for (let c = 31; c <= 40; c++) if (grid[27][c] !== 2) grid[27][c] = 7;
    for (let r = 30; r <= 38; r++) if (grid[r][40] === 0 || grid[r][40] === 8) grid[r][40] = 7;
    grid[39][40] = 35; // ponton : retour vers la Région 2
    const lore = {};
    return { grid, zones, lore, story: {} };
  }
  function r4Encounter(zoneId) {
    const Z = R4_ZONES[zoneId]; if (!Z) return pmGenerateWildEncounter();
    const type = Z.types[Math.floor(Math.random() * Z.types.length)];
    // 2 rencontres sur 3 : un PokePom né dans l'Archipel (forme de base, parfois déjà évolué) ; sinon un visiteur des autres régions
    const native = PM_DEX_IDS.filter((id) => { const d = PM_DEX[id]; return d.region === 4 && d.type === type && !d.legendary && (!d.isEvolution || Math.random() < 0.2); });
    const pool = native.length && Math.random() < 0.67 ? native
      : PM_DEX_IDS.filter((id) => { const d = PM_DEX[id]; return d.type === type && d.region !== 4 && !d.legendary && !d.secret && !d.mythic && id !== 'pomelor'; });
    const p = pmGetPlayer(), team = pmGetTeam(p), avg = team.length ? Math.floor(team.reduce((s, x) => s + x.level, 0) / team.length) : 30;
    return pmCreatePokePomInstance(pool[Math.floor(Math.random() * pool.length)] || 'goutapom', Math.max(24, Math.min(levelCap(p), avg + Math.floor(Math.random() * 3))));
  }
  function r4Data() {
    if (!R4 && frozen('r4')) { const F = frozen('r4'), U = unpack(F); R4 = { grid: U.grid, zones: U.zones, deco: U.deco, lore: clone(F.lore), story: {} }; STORY_DICT.r4 = clone(F.story); MAPX.r4 = mapxFrom(F, U.deco); openFronts(R4.grid, R4.zones, U.deco, MAPX.r4, R4.lore, STORY_DICT.r4); lateStory('r4', U.grid, U.zones, STORY_DICT.r4, U.deco); }
    if (!R4) seeded(4404, () => {
      R4 = buildR4();
      const W = R4_W, H = R4_H, g = R4.grid, z = R4.zones;
      const pre = g.map((row) => row.map(() => null));
      for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
        if (g[r][c] === 6 && !z[r][c]) pre[r][c] = 'sea';
        if (g[r][c] === 7 && [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => g[r + a] && g[r + a][c + b] === 6).length >= 2) pre[r][c] = 'bridge';
        if (g[r][c] === 0 && !z[r][c] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => g[r + a] && g[r + a][c + b] === 6)) pre[r][c] = 'sand';
      }
      const deco = decorateZonesV2('r4', g, z, W, H, pre);
      for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (g[r][c] === 6 && !deco[r][c]) deco[r][c] = 'sea';
      [[20, 17, 'Île Citron. Les citronniers y poussent tout seuls. Les PokePoms plante adorent faire la sieste à l’ombre.'], [20, 63, 'Jungle Bergamote. Si tu entends rire dans les arbres, ce n’est pas un dresseur. Enfin, pas toujours.'],
        [37, 17, 'Récif des Agrumes. Marée basse le matin, PokePoms d’eau l’après-midi.'], [37, 63, 'Volcan du Cédrat. Défense de faire griller des agrumes. Même les petits.'],
        [38, 41, 'Ponton du ferry. Départ pour les Terres de PomStud quand tu veux.']].forEach(([r, c, text]) => { for (const dc of [1, -1, 2, -2]) if ([0, 9].includes(g[r][c + dc]) && !deco[r][c + dc]) { addSign(g, deco, R4.lore, r, c + dc, text); return; } });
      const houses = decorateCountryside('r4', g, z, W, H, deco);
      placeStory('r4', g, z, W, H, STORY_DICT.r4 = {});
      clearDoors(g, deco, W, H);
      R4.deco = deco;
      MAPX.r4 = { deco, houses, buildings: findBuildings(g, W, H), life: placeLife('r4', g, z, deco, W, H) };
    });
    return { grid: R4.grid, zones: R4.zones, W: R4_W, H: R4_H, mapId: 'r4', zoneDefs: R4_ZONES, encounter: r4Encounter };
  }

  /* ═════════════════════════════════════════════════════════════════
     DONJONS — grottes sur plusieurs salles, dans le noir, avec dresseurs et un coffre au bout.
     Entrée (case 36) au bord d'une zone ; dans le donjon, la case 36 ramène dehors ; le coffre est la case 37.
     ═════════════════════════════════════════════════════════════════ */
  const DUNGEONS = {
    dg_grotte: { label: 'Profondeurs du Crépuscule', map: 'r1', zone: 'grotte', types: ['ombre', 'metal'], seed: 5501, prize: 800, wall: 'rockwall', tall: 'cavemoss', floor: ['#3A3648', '#46425A', '#2E2A3A'] },
    dg_mines:  { label: 'Galeries d’Orichal',        map: 'r2', zone: 'mines_orichal', types: ['metal', 'electrique', 'feu'], seed: 5502, prize: 1200, wall: 'orerock', tall: 'gravel', floor: ['#4A3C2A', '#5A4A34', '#3A2E20'] },
  };
  Object.entries(DUNGEONS).forEach(([id, D]) => { ZFLOOR[id] = D.floor; });
  const DG = {};
  const DG_W = 44, DG_H = 32;
  function dgData(id) {
    const D = DUNGEONS[id];
    if (!DG[id] && frozen(id)) { const F = frozen(id), U = unpack(F); DG[id] = U; MAPX[id] = mapxFrom(F, U.deco); }
    if (!DG[id]) seeded(D.seed, () => {
      const W = DG_W, H = DG_H, grid = [], zones = [], deco = [];
      for (let r = 0; r < H; r++) { grid[r] = []; zones[r] = []; deco[r] = []; for (let c = 0; c < W; c++) { grid[r][c] = 8; zones[r][c] = null; deco[r][c] = 'cavewall'; } }
      const open = (r, c, tall) => { if (r < 1 || c < 1 || r >= H - 1 || c >= W - 1) return; grid[r][c] = tall && Math.random() < 0.45 ? 1 : 0; zones[r][c] = id; deco[r][c] = grid[r][c] === 1 ? D.tall : null; };
      const room = (cy, cx, ry, rx) => { for (let r = cy - ry - 1; r <= cy + ry + 1; r++) for (let c = cx - rx - 1; c <= cx + rx + 1; c++) if (((r - cy) / ry) ** 2 + ((c - cx) / rx) ** 2 <= 1 + (Math.random() - 0.5) * 0.25) open(r, c, true); };
      const tunnel = (r0, c0, r1, c1) => { let r = r0, c = c0; while (c !== c1) { open(r, c); open(r + 1, c); c += Math.sign(c1 - c); } while (r !== r1) { open(r, c); open(r, c + 1); r += Math.sign(r1 - r); } };
      room(25, 22, 4, 7);  // salle 1 : l'entrée
      room(9, 9, 5, 7);    // salle 2
      room(9, 34, 5, 7);   // salle 3 : le coffre
      tunnel(22, 16, 10, 12); tunnel(21, 28, 10, 31); tunnel(9, 15, 9, 28);
      // murs visibles : la roche qui touche le sol est en relief, le reste est un fond sombre
      for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (grid[r][c] === 8 && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => grid[r + a] && zones[r + a][c + b] === id)) deco[r][c] = D.wall;
      grid[30][22] = 0; zones[30][22] = id; deco[30][22] = null; grid[29][22] = 0; zones[29][22] = id; deco[29][22] = null;
      grid[30][22] = 36; // sortie
      grid[7][34] = 37;  // coffre
      const trainers = [
        { id: id + '-t1', r: 16, c: 17, dir: 1, name: 'Spéléologue Romane', line: 'Personne ne descend aussi loin sans se battre. C’est la règle des profondeurs.', look: ['#E8A23A', '#4A3020'], size: 3 },
        { id: id + '-t2', r: 9, c: 22, dir: 2, name: 'Mineur Gaspard', line: 'Tu marches sur mon filon. Défends-toi !', look: ['#6B6E76', '#2A2C30'], size: 3 },
        { id: id + '-t3', r: 14, c: 33, dir: 1, name: 'Chercheuse de trésors Lou', line: 'Le coffre est à moi. Enfin, il le sera après ce combat.', look: ['#8A6AC8', '#1E1E28'], size: 3 },
      ];
      trainers.forEach((t) => { if (![0, 1].includes(grid[t.r][t.c])) { grid[t.r][t.c] = 0; zones[t.r][t.c] = id; deco[t.r][t.c] = null; } t.under = grid[t.r][t.c] === 1 ? 0 : grid[t.r][t.c]; grid[t.r][t.c] = 26; });
      const hidden = []; for (let k = 0; k < 40 && hidden.length < 3; k++) { const r = 2 + Math.floor(Math.random() * (H - 4)), c = 2 + Math.floor(Math.random() * (W - 4)); if (grid[r][c] === 1) hidden.push({ r, c, item: hidden.length === 0 }); }
      DG[id] = { grid, zones, deco };
      MAPX[id] = { deco, houses: [], buildings: [], life: { trainers, hidden, walkers: [] } };
    });
    const zd = {}; zd[id] = { label: D.label, ground: D.floor[0], grass1: D.floor[2], grass2: D.floor[1], types: D.types, legendRate: 0 };
    return { grid: DG[id].grid, zones: DG[id].zones, W: DG_W, H: DG_H, mapId: id, zoneDefs: zd, encounter: () => {
      const type = D.types[Math.floor(Math.random() * D.types.length)];
      const pool = PM_DEX_IDS.filter((pid) => { const d = PM_DEX[pid]; return d.type === type && !d.legendary && !d.secret && !d.mythic && pid !== 'pomelor'; });
      const p = pmGetPlayer(), team = pmGetTeam(p), avg = team.length ? Math.floor(team.reduce((a, x) => a + x.level, 0) / team.length) : 10;
      return pmCreatePokePomInstance(pool[Math.floor(Math.random() * pool.length)], Math.max(5, Math.min(levelCap(p), avg + 1 + Math.floor(Math.random() * 2))));
    } };
  }
  // entrée d'un donjon : au bord de sa zone, avec un chemin jusqu'à la route
  function addDungeonEntry(grid, zones, deco, W, H, mapId) {
    const entry = Object.entries(DUNGEONS).find(([, D]) => D.map === mapId); if (!entry) return;
    const [id, D] = entry, b = zoneBoxes(zones, H, W)[D.zone]; if (!b) return;
    const cr = (b.r0 + b.r1) / 2, cc = (b.c0 + b.c1) / 2, cand = [];
    for (let r = b.r0 + 1; r < b.r1 - 1; r++) for (let c = b.c0 + 1; c < b.c1 - 1; c++) if (zones[r][c] === D.zone && [0, 1, 8, 9].includes(grid[r][c]) && !(deco[r][c] && ['lake', 'cavepool', 'rockwall', 'minerail', 'cart', 'beam'].includes(deco[r][c]))) cand.push([Math.hypot(r - cr, c - cc), r, c]);
    cand.sort((a, b2) => a[0] - b2[0]);
    for (const [, r, c] of cand) {
      if (!grid[r + 1] || ![0, 1, 7, 9].includes(grid[r + 1][c])) continue;
      grid[r][c] = 36; deco[r][c] = 'cavemouth'; DG_ENTRY[mapId] = { id, r, c };
      grid[r + 1][c] = 0; deco[r + 1][c] = null;
      return;
    }
  }
  const DG_ENTRY = {};
  function enterDungeon(id, from) {
    const D = DUNGEONS[id]; dgData(id);
    window.PM_DG = { id, back: { map: _pmCurrentMap, r: from.r + 1, c: from.c } };
    pmStopMap(); _pmCurrentMap = id; _pmMapPlayer = { r: 29, c: 22 }; window.PM_TW = null; window.PM_FACE = 0;
    sfx('gate'); pmGoTo('home');
    setTimeout(() => say(D.label, ['Il fait noir et frais. Au loin, on entend des pas… et le bruit d’un coffre qu’on referme.']), 400);
  }
  function leaveDungeon() {
    const B = window.PM_DG && window.PM_DG.back; window.PM_DG = null;
    pmStopMap(); if (B) { _pmCurrentMap = B.map; _pmMapPlayer = { r: B.r, c: B.c }; } window.PM_TW = null; window.PM_FACE = 1;
    pmGoTo('home');
  }
  function openChest(id) {
    const D = DUNGEONS[id], st = s4(); st.found = st.found || {}; const got = (st.found[id] = st.found[id] || []);
    if (got.includes('coffre')) { say('Coffre', ['Le coffre est vide. Tu l’as déjà ouvert.']); return; }
    got.push('coffre'); pmSavePlayer(pmGetPlayer()); pmSaveNow(); reward(D.prize, 'Coffre : ' + D.label); sfx('item');
    say('Coffre', [`Tu ouvres le coffre… ${D.prize} Pomels ! Les mineurs d’autrefois avaient du goût.`]);
  }
  window.pmS4Dungeon = (id) => { const M = pmGetActiveMapData(); enterDungeon(id, { r: _pmMapPlayer.r, c: _pmMapPlayer.c }); };
  window.pmS4R4 = () => r4Data();

  const _startMap = pmStartMap;
  pmStartMap = function () {
    const player = pmGetPlayer();
    const loopStart = () => { document.addEventListener('keydown', pmMapKeyDown); pmMapLoopStart(); };
    if (window.PM_DG) { _pmCurrentMap = window.PM_DG.id; dgData(window.PM_DG.id); loopStart(); return; }
    if (player && player.currentMap === 'r4' && r4Unlocked()) {
      _pmCurrentMap = 'r4'; r4Data();
      if (!_pmMapPlayer || !R4.grid[_pmMapPlayer.r] || [2, 6, 8].includes(R4.grid[_pmMapPlayer.r][_pmMapPlayer.c])) _pmMapPlayer = { r: 38, c: 40 };
      loopStart(); return;
    }
    if (player && player.currentMap === 'r4') player.currentMap = 'r2';
    if (player && player.currentMap === 'r3' && r3Unlocked()) {
      _pmCurrentMap = 'r3'; r3Data();
      if (!_pmMapPlayer || !R3.grid[_pmMapPlayer.r] || [2, 6, 8].includes(R3.grid[_pmMapPlayer.r][_pmMapPlayer.c])) _pmMapPlayer = { r: Math.floor(R3_H / 2), c: 3 };
      document.addEventListener('keydown', pmMapKeyDown);
      pmMapLoopStart();
      return;
    }
    if (player && player.currentMap === 'r3') player.currentMap = 'r2';
    _startMap();
  };

  /* ─────────────────────────────────────────────────────────────────────────
     6. PANNEAU HISTOIRE + ÉVÉNEMENTS (au-dessus de la carte)
     ───────────────────────────────────────────────────────────────────────── */
  function stepProgress(step) {
    const p = pmGetPlayer();
    if (step.kind === 'capture') return ` (${story().counts.capture || 0}/${step.count})`;
    if (step.kind === 'badges') return ` (${step.map === 'r2' ? (p.badgesR2 || []).length : p.badges.length}/${step.count})`;
    return '';
  }
  function storyPanel() {
    const st = story();
    const step = currentStep();
    // une étape ajoutée plus tôt dans l'histoire (mise à jour) compte comme passée pour qui l'a déjà dépassée
    const total = STEPS.length, done = step ? stepIndex(step.id) : total;
    const chap = step ? step.chapter : CHAPTERS[CHAPTERS.length - 1];
    const locked = step && step.chapter.needs === 'r3' && !FEAT().r3;
    const chapTitle = locked ? '???' : chap.title, chapRegion = locked ? 'Région ?' : chap.region;
    const progress = step ? stepProgress(step) : '';
    const now = new Date();
    const live = FEAT().legendaires ? LEGENDS.filter((l) => l.when(now)) : [];
    return `<div class="pm-card pm-s4-story" data-step="${step ? step.id : ''}">
      <div class="pm-s4-row">
        <div class="pm-s4-chap"><span>Chapitre ${chap.id} · ${chapRegion}</span><b>${chapTitle}</b></div>
        <button class="btn-outline" onclick="pmS4Journal()">Journal</button>
      </div>
      <div class="pm-s4-goal">${step ? (locked ? 'La suite de l’histoire n’est pas encore arrivée. Patience…' : step.goal + progress) : 'Histoire terminée. Les couleurs sont revenues partout. Merci, dresseur.'}</div>
      <div class="pm-s4-bar"><i style="width:${(done / total) * 100}%"></i></div>
      ${live.length ? `<div class="pm-s4-events">${live.map((l) => `<span>✨ ${l.hint}</span>`).join('')}</div>` : ''}
    </div>`;
  }
  window.pmS4Journal = function () {
    const st = story();
    const ov = document.createElement('div');
    ov.className = 'pm-s4-modal';
    ov.innerHTML = `<div class="pm-s4-box"><div class="pm-s4-row"><b style="font-size:1.2rem">Journal de l’affaire Grisaille</b><button class="btn-outline" data-x>Fermer</button></div>
      ${CHAPTERS.map((c) => (c.needs === 'r3' && !FEAT().r3) ? `<div class="pm-s4-jchap"><span>Chapitre ${c.id} · Région ?</span><b>???</b><ol><li>· Bientôt.</li></ol></div>` : `<div class="pm-s4-jchap"><span>Chapitre ${c.id} · ${c.region}</span><b>${c.title}</b><ol>${c.steps.map((s) => {
        const cur = st.step === s.id, done = st.done.includes(s.id) || stepIndex(s.id) < (st.step ? stepIndex(st.step) : STEPS.length);
        return `<li class="${done ? 'done' : cur ? 'cur' : ''}">${done ? '✓' : cur ? '→' : '·'} ${done || cur ? s.goal : '???'} <em>${s.reward ? '+' + s.reward + ' Pomels' : ''}</em></li>`;
      }).join('')}</ol></div>`).join('')}
      ${!FEAT().legendaires ? '' : `<div class="pm-s4-jchap"><span>Légendaires</span><b>Les agrumes rares</b><ol>${LEGENDS.map((l) => { const own = pmGetPlayer().collection.some((i) => i.pokepomId === l.id); return `<li class="${own ? 'done' : ''}">${own ? '✓ ' + PM_DEX[l.id].name : '???'} · ${R3_ZONES[l.zone].label}, ${l.label}</li>`; }).join('')}</ol></div>`}
      ${window.pmQuestJournal ? window.pmQuestJournal() : ''}
    </div>`;
    ov.addEventListener('click', (e) => { if (e.target === ov || e.target.closest('[data-x]')) ov.remove(); });
    document.body.appendChild(ov);
  };
  /* ── Santé : soin au Centre, réveil au Centre quand toute l'équipe est K.O. ── */
  window.pmS4Heal = function (part) { // sans argument : tout le monde en pleine forme ; sinon on rend cette part à l'équipe
    const p = pmGetPlayer(); if (!p) return;
    (part ? pmGetTeam(p) : p.collection).forEach((i) => { const r = part ? pmHpr(i) + part : 1; if (r >= 1) delete i.hpr; else i.hpr = Math.round(r * 1000) / 1000; });
    pmSavePlayer(p);
  };
  function wakeUp(player) {
    const team = pmGetTeam(player);
    if (!team.length || team.some((i) => pmHpr(i) > 0)) return;
    window.pmS4Heal(); pmSaveNow();
    if (_pmMapPlayer) {
      if (window.PM_DG) { const B = window.PM_DG.back; window.PM_DG = null; if (B) { _pmCurrentMap = B.map; _pmMapPlayer = { r: B.r, c: B.c }; } }
      try { const M = pmGetActiveMapData(), t = nearestCell(M, [5]); if (t) { _pmMapPlayer = { r: t[0] + 1, c: t[1] }; window.PM_TW = null; window.PM_FACE = 1; } } catch (e) {}
    }
    setTimeout(() => { if (_pmView === 'home') say('Centre PokePom', ['Te revoilà ! Toute ton équipe était K.O., on l’a soignée.', 'Pense à passer au Centre avant que ça tourne mal. Les baies que tu trouves dans la nature aident aussi.']); }, 500);
  }

  const _renderHome = pmRenderHome;
  pmRenderHome = function (page, player) {
    story(player);
    wakeUp(player);
    try { checkMapVersion(player); } catch (e) {}
    autoCheck();
    // Reprise : la S3 remet la carte en R1 si elle ne connaît pas la R3
    const wasR3 = player.currentMap === 'r3' && r3Unlocked();
    _renderHome(page, player);
    if (wasR3 && _pmMapNeedsResume) { _pmCurrentMap = 'r3'; r3Data(); if (!_pmMapPlayer || [2, 6, 8].includes((R3.grid[_pmMapPlayer.r] || [])[_pmMapPlayer.c])) _pmMapPlayer = { r: Math.floor(R3_H / 2), c: 3 }; pmRenderMap(); }
    const header = page.querySelector('.pm-header');
    if (header) header.insertAdjacentHTML('afterend', storyPanel());
    // Caméra plus proche : 30 × 20 cases au lieu de toute la carte d'un coup
    const cv = document.getElementById('pm-map-canvas');
    if (cv) {
      const KH = window.PMHD ? PMHD.K : 1; cv.dataset.k = KH; if (KH > 1) cv.style.imageRendering = 'auto'; const [vw, vh] = camSize(); cv.width = vw * KH; cv.height = vh * KH;
      bindTouchMove(cv);
      const wrap = cv.parentElement;
      wrap.classList.add('pm-mapwrap'); wrap.parentElement.classList.add('pm-home');
      wrap.insertAdjacentHTML('beforeend', '<button type="button" class="pm-fs-menu" aria-label="Menu PokePom">☰ Menu</button>');
      wrap.querySelector('.pm-fs-menu').addEventListener('click', () => { const h = wrap.parentElement, on = h.classList.toggle('pm-menu-on'); if (on && !document.documentElement.classList.contains('pm-fs')) h.querySelector('.pm-s4-tools')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); });
      setupPad();
      wrap.insertAdjacentHTML('beforeend', '<canvas id="pm-s4-mini" class="pm-s4-mini" title="Ouvrir la carte"></canvas>');
      wrap.querySelector('#pm-s4-mini').addEventListener('click', () => window.pmS4WorldMap());
      const label = document.getElementById('pm-map-zone-label');
      if (label) label.insertAdjacentHTML('beforebegin', `<div class="pm-s4-tools">${soundBtn()}<button class="pm-btn pm-only-fs" onclick="pmGoTo('pvp')">⚔️ PvP</button><button class="pm-btn pm-only-fs" onclick="pmGoTo('info')">📖 Guide</button><button class="pm-btn" onclick="pmS4Dex()">📖 PokéDex</button><button class="pm-btn" onclick="pmS4Challenges()">📋 Défis</button><button class="pm-btn" onclick="pmS4Raid()">⚔️ Raid</button><button class="pm-btn" onclick="pmS4Tower()">🏰 Tour</button><button class="pm-btn" onclick="pmS4Trades()">🔄 Échanges</button><button class="pm-btn" onclick="pmS4Pension()">🥚 Pension</button><button class="pm-btn" onclick="pmS4WorldMap()">🗺️ Carte</button><button class="pm-btn" data-gfx onclick="pmGfxToggle()">${window.PM_GFX_LITE ? '🖼️ Graphismes : légers' : '🖼️ Graphismes : détaillés'}</button></div>`);
      pmRenderMap();
    }
  };

  // Styles du panneau (DA Agrume, variables du site)
  const css = document.createElement('style');
  css.textContent = `
    .pm-s4-story{display:flex;flex-direction:column;gap:10px;border-color:rgba(245,207,74,.35)!important;background:linear-gradient(180deg,rgba(245,207,74,.08),var(--surface) 70%)!important}
    .pm-s4-row{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
    .pm-s4-chap{display:flex;flex-direction:column;gap:2px}
    .pm-s4-chap span,.pm-s4-jchap span{font-family:var(--mono,monospace);font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--zest,#F5CF4A)}
    .pm-s4-chap b{font-size:20px;letter-spacing:-.01em}
    .pm-s4-goal{font-size:15px;line-height:1.45}
    .pm-s4-bar{height:6px;border-radius:99px;background:rgba(0,0,0,.35);overflow:hidden}
    .pm-s4-bar i{display:block;height:100%;background:linear-gradient(90deg,#86D19A,#F5CF4A)}
    .pm-s4-events{display:flex;flex-direction:column;gap:4px;font-size:13px;color:#FFE7A3}
    .pm-s4-mini{position:absolute;top:8px;right:8px;width:22%;max-width:160px;height:auto;image-rendering:pixelated;border:2px solid rgba(244,239,230,.7);border-radius:6px;opacity:.92;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.5)}
    .pm-s4-tools{display:flex;gap:8px;justify-content:flex-end;margin:6px 0}
    .pm-s4-tiers{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
    .pm-s4-tier{display:flex;flex-direction:column;align-items:center;gap:2px;padding:10px;border-radius:12px;border:1px solid rgba(244,239,230,.14);background:rgba(0,0,0,.2);color:var(--muted,#A3B4A8);font:inherit}
    .pm-s4-tier b{font-size:16px;color:var(--text,#F4EFE6)}.pm-s4-tier span{font-size:12px}
    .pm-s4-tier.can{border-color:#F5CF4A;background:rgba(245,207,74,.14);cursor:pointer;color:#F5CF4A}.pm-s4-tier.got{opacity:.55}
    .pm-s4-tabs{display:flex;gap:8px}.pm-s4-tabs .on{background:var(--zest,#F5CF4A)!important;color:#0D1712!important}
    .pm-s4-dex{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:10px}
    .pm-s4-dexcard{display:flex;flex-direction:column;align-items:center;gap:3px;padding:10px 8px;border-radius:14px;background:rgba(0,0,0,.22);border:1px solid rgba(244,239,230,.08);text-align:center}
    .pm-s4-dexcard canvas{width:64px;height:64px;image-rendering:pixelated}
    .pm-s4-dexcard b{font-size:13px}.pm-s4-dexcard span{font-size:11px;color:var(--muted,#A3B4A8);text-transform:capitalize}
    .pm-s4-dexcard em{font-style:normal;font-size:11px;line-height:1.3;color:#C9D6CC}
    .pm-s4-dexcard.v canvas{opacity:.5}.pm-s4-dexcard.u{opacity:.45}.pm-s4-dexcard.u canvas{visibility:hidden}
    .pm-s4-tools{flex-wrap:wrap}
    .pm-s4-note{font-size:13px;line-height:1.45;color:var(--muted,#A3B4A8);margin:0}
    .pm-s4-tsec{display:flex;flex-direction:column;gap:10px}.pm-s4-tsec h4{margin:0;font-size:15px}
    .pm-s4-tsec select,.pm-s4-pens select{background:rgba(0,0,0,.3);color:var(--text,#F4EFE6);border:1px solid rgba(244,239,230,.18);border-radius:10px;padding:8px 10px;font:inherit;max-width:100%}
    .pm-s4-trow{display:flex;gap:14px;align-items:center;padding:10px;border-radius:14px;background:rgba(0,0,0,.2)}
    .pm-s4-tside{display:flex;flex-direction:column;gap:8px;font-size:14px}
    .pm-s4-tcard{display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px;border-radius:14px;background:rgba(0,0,0,.22);min-width:150px;text-align:center;font-size:13px}
    .pm-s4-chip{border:1px solid rgba(244,239,230,.2);background:rgba(244,239,230,.06);color:inherit;border-radius:999px;padding:7px 12px;font:inherit;font-size:13px;cursor:pointer;margin:2px 4px 2px 0}.pm-s4-chip.on{background:var(--zest,#F5CF4A);border-color:var(--zest,#F5CF4A);color:#0D1712}.pm-s4-wmine{display:grid;grid-template-columns:1fr 1fr;gap:14px}.pm-s4-wmine>div{display:flex;flex-direction:column;gap:6px;min-width:0}.pm-s4-wmine select{width:100%}.pm-s4-wish{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:center;padding:9px 12px;border-radius:12px;background:rgba(0,0,0,.18);font-size:13.5px;margin-top:6px}.pm-s4-wish.hit{outline:1px solid var(--zest,#F5CF4A)}.pm-s4-wish .ok{color:#86D19A}
    .pm-s4-tcard canvas{width:64px;height:64px;image-rendering:pixelated}.pm-s4-tcard.empty{border:1px dashed rgba(244,239,230,.2);justify-content:center;min-height:120px;color:var(--muted,#A3B4A8)}
    .pm-s4-pens{display:grid;grid-template-columns:1fr 1fr;gap:12px}
    .pm-s4-eggs{display:flex;flex-direction:column;gap:8px}.pm-s4-egg{display:grid;grid-template-columns:28px 1fr 70px;gap:10px;align-items:center;font-size:13px}.pm-s4-egg span{font-size:22px}.pm-s4-egg em{font-style:normal;color:var(--muted,#A3B4A8)}
    .pm-s4-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px}.pm-s4-kpis div{display:flex;flex-direction:column;gap:2px;padding:12px;border-radius:14px;background:rgba(0,0,0,.22)}.pm-s4-kpis span{font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted,#A3B4A8);font-family:var(--mono,monospace)}.pm-s4-kpis b{font-size:22px}
    .pm-s4-cta{align-self:flex-start;background:var(--zest,#F5CF4A)!important;color:#0D1712!important;font-weight:700!important;border:0!important;padding:10px 18px!important;border-radius:999px!important}
    .pm-s4-raid{display:grid;grid-template-columns:96px 1fr;gap:16px;align-items:center}.pm-s4-raid canvas{width:96px;height:96px;image-rendering:pixelated}.pm-s4-raidhp{display:flex;flex-direction:column;gap:6px;font-size:13px;color:var(--muted,#A3B4A8)}.pm-s4-bar.big{height:14px}
    .pm-s4-chal{display:grid;grid-template-columns:1fr 56px 80px;gap:10px;align-items:center;padding:10px 12px;border-radius:12px;background:rgba(0,0,0,.2);font-size:14px}.pm-s4-chal b{display:block;margin-bottom:6px;font-weight:600}.pm-s4-chal em{font-style:normal;font-size:12px;color:var(--muted,#A3B4A8);text-align:right}.pm-s4-chal.ok b{color:#86D19A}
    .pm-s4-tools .pm-btn{border-radius:999px!important;background:rgba(244,239,230,.07)!important;border:1px solid rgba(244,239,230,.14)!important;color:var(--text,#F4EFE6)!important;padding:7px 12px!important;font-size:13px!important;white-space:nowrap}
    .pm-s4-tools .pm-btn:hover{background:rgba(245,207,74,.16)!important;border-color:rgba(245,207,74,.5)!important}
    .pm-s4-box .pm-btn{border-radius:999px!important}
    #pm-map-canvas{touch-action:none}
    .pm-vs{position:fixed;inset:0;z-index:9500;display:flex;flex-direction:column;pointer-events:none;animation:pmVsFlash .3s steps(2) 2}
    .pm-vs i{flex:1;background:#14121c;transform:scaleX(0);transform-origin:left;animation:pmVsBar .42s cubic-bezier(.6,0,.4,1) .3s forwards}
    .pm-vs i:nth-child(even){transform-origin:right}
    .pm-vs i:nth-child(2){animation-delay:.36s}.pm-vs i:nth-child(3){animation-delay:.42s}.pm-vs i:nth-child(4){animation-delay:.48s}.pm-vs i:nth-child(5){animation-delay:.54s}.pm-vs i:nth-child(6){animation-delay:.6s}
    @keyframes pmVsFlash{0%{background:rgba(255,255,255,.85)}100%{background:transparent}}
    @keyframes pmVsBar{to{transform:scaleX(1)}}
    @media (prefers-reduced-motion: reduce){.pm-vs,.pm-vs i{animation-duration:.01s!important}}
    @media (max-width:700px){
      .pm-s4-tools{flex-wrap:nowrap!important;justify-content:flex-start!important;overflow-x:auto;scrollbar-width:none;margin:8px -16px;padding:0 16px}
      .pm-s4-tools::-webkit-scrollbar{display:none}
      .pm-s4-modal{padding:0;place-items:end stretch}
      .pm-s4-box{width:100%!important;max-height:92dvh;border-radius:22px 22px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom))}
      .pm-s4-mini{width:30%}
      .pm-map-dpad{position:sticky;bottom:calc(84px + env(safe-area-inset-bottom));z-index:5;width:180px!important;height:180px!important;margin-top:-196px!important;margin-left:auto!important;margin-right:6px!important;opacity:.85}
      .pm-map-dpad-btn{width:58px!important;height:58px!important;border-radius:50%!important;background:rgba(13,23,18,.72)!important;border:1px solid rgba(244,239,230,.25)!important;color:#F4EFE6;backdrop-filter:blur(6px)}
      .pm-battle-arena{display:flex;flex-direction:column}.pm-battle-log{order:3;max-height:120px}
      .pm-s4-pens{grid-template-columns:1fr}.pm-s4-tiers{grid-template-columns:repeat(2,1fr)}.pm-s4-chal{grid-template-columns:1fr 50px 64px}
      .pm-s4-wmine{grid-template-columns:1fr}.pm-s4-trow{flex-direction:column;align-items:stretch}.pm-s4-tsec .pm-s4-row{flex-wrap:wrap}
    }
    .pm-s4-dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin:0 4px 0 10px;vertical-align:-1px}
    .pm-s4-modal{position:fixed;inset:0;z-index:9000;background:rgba(6,10,8,.8);display:grid;place-items:center;padding:16px}
    .pm-s4-box{width:min(640px,100%);max-height:86vh;overflow:auto;background:var(--surface,#142019);border:1px solid rgba(244,239,230,.14);border-radius:22px;padding:22px;display:flex;flex-direction:column;gap:18px;color:var(--text,#F4EFE6)}
    .pm-s4-jchap{display:flex;flex-direction:column;gap:6px}
    .pm-s4-jchap b{font-size:17px}
    .pm-s4-jchap ol{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;font-size:14px;color:var(--muted,#A3B4A8)}
    .pm-s4-jchap li.done{color:#86D19A}.pm-s4-jchap li.cur{color:var(--text,#F4EFE6);font-weight:600}
    .pm-s4-jchap em{font-style:normal;font-family:var(--mono,monospace);font-size:11px;opacity:.7;margin-left:6px}
  `;
  document.head.appendChild(css);

  // Guide : une carte « Nouveautés de la saison 4 » en tête
  const _renderInfo = pmRenderInfo;
  pmRenderInfo = function (page, player) {
    _renderInfo(page, player);
    const header = page.querySelector('.pm-header');
    if (!header) return;
    header.insertAdjacentHTML('afterend', `<div class="pm-card pm-s4-story">
      <div class="pm-s4-chap"><span>Saison 4</span><b>Quoi de neuf ?</b></div>
      <div class="pm-s4-goal">• <b>L’affaire Grisaille</b> : une histoire en trois chapitres. Suis l’objectif affiché au-dessus de la carte, les personnages concernés ont une bulle « ! » jaune, et une flèche au bord de la carte montre où aller.<br>
      • <b>Arène des Terres de PomStud</b> : les 6 arènes de la Région 2 ont enfin leur porte, à gauche du Dojo.<br>
      ${FEAT().r3 ? '• <b>La Grande Ceinture</b> (Région 3) : 5 zones, 12 nouveaux PokePoms et 6 évolutions. Passage à l’est de la Région 2, après le chapitre 2.<br>• <b>Pomélor</b>, le PokePom mythique, attend au sommet de la Tour Grisaille.<br>' : '• <b>Et à l’est ?</b> On n’en dit pas plus. Pour l’instant.<br>'}
      ${FEAT().legendaires ? '• <b>Légendaires à horaires</b> : Yuzuvolt la nuit, Bergamaris le week-end, Kumquartz à la pause déjeuner.' : ''}</div>
    </div>`);
  };

  // Repères pour les tests
  window.PM_S4 = { CHAPTERS, STEPS, NPCS, LEGENDS, R3_ZONES, storyDict: (m) => storyDictFor(m), story, completeStep, currentStep, r3Data, startStoryBattle, talkTo, r3: () => R3, mapx: () => MAPX, weatherFor, trainerTeam, beaten, reward, s4, battleIntro, sfx };
})();
