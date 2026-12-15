/* ═══════════════════════════════════════════════════════════════════════════
   POKEPOM — HABILLAGE « 2D HD » DE LA CARTE (déc. 2026)
   Chargé entre pommon.js et pommon-s4.js. Fournit window.PMHD : des dessins de sol, d'herbes,
   d'arbres, d'eau, de façades et de personnages qui remplacent les carrés de 16 px.
   · Le canvas de la carte fait K × plus de pixels (K = 3) ; tout le code existant continue de
     raisonner en cases de 16 px « logiques » (le contexte est mis à l'échelle K).
   · Les dessins sont composés en « unités de design » : une case = 40 unités (0,4 px logique par unité).
   · Les éléments lourds (sol, arbres) sont dessinés une fois dans un petit canvas, puis recopiés.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const K = 3;                 // pixels réels par pixel logique
  const U = 0.4;               // pixel logique par unité de design (40 unités = 1 case de 16)
  const DS = Math.round(K * U * 1000) / 1000; // pixels réels par unité de design (1,2) — arrondi : 3 × 0,4 ≠ 1,2 en flottant, ce qui laissait une ligne vide sous chaque case
  const PS = 1.15;             // taille des personnages (fausse 3D : un peu plus grands)

  const hs = (r, c, i = 0) => { const n = Math.sin(r * 127.1 + c * 311.7 + i * 74.7) * 43758.5453; return n - Math.floor(n); };
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, k) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
  const lighten = (c, k) => mix(c, '#FFFFFF', k), darken = (c, k) => mix(c, '#0A1A12', k);

  // ── mini-cache de sprites : clé → canvas ──
  const CACHE = new Map();
  function sprite(key, wD, hD, draw) {
    let s = CACHE.get(key);
    if (!s) {
      const cv = document.createElement('canvas'); cv.width = Math.ceil(wD * DS - 1e-6); cv.height = Math.ceil(hD * DS - 1e-6);
      const g = cv.getContext('2d'); g.scale(DS, DS); draw(g);
      s = { cv, wD, hD }; CACHE.set(key, s);
      if (CACHE.size > 600) CACHE.delete(CACHE.keys().next().value);
    }
    return s;
  }
  const blit = (ctx, s, x, y, dx = 0, dy = 0) => ctx.drawImage(s.cv, x + dx * U, y + dy * U, s.wD * U, s.hD * U);
  const shadow = (g, x, y, rx, ry, a = 0.22) => { g.fillStyle = `rgba(10,30,20,${a})`; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  // dessin direct en unités de design à la case (x,y) logique
  function at(ctx, x, y, fn) { ctx.save(); ctx.translate(x, y); ctx.scale(U, U); fn(ctx); ctx.restore(); }

  /* ── Sol : couleur de base + taches douces + brins, 6 variantes sans couture ── */
  function floor(ctx, x, y, col, r, c) {
    const v = Math.floor(hs(r, c, 1) * 6), base = Array.isArray(col) ? col[0] : col;
    const s = sprite('fl' + base + v, 40, 40, (g) => {
      g.fillStyle = base; g.fillRect(0, 0, 40, 40);
      if (v === 5) for (let i = 0; i < 3; i++) { const fx = 8 + hs(v, i, 20) * 24, fy = 14 + hs(v, i, 21) * 20, fc = ['#FF7C86', '#FFE27A', '#FFFFFF'][i % 3]; g.fillStyle = fc; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(fx + Math.cos(k * 1.256) * 2.4, fy + Math.sin(k * 1.256) * 2.4, 1.7, 0, 7); g.fill(); } g.fillStyle = '#FFE27A'; g.beginPath(); g.arc(fx, fy, 1.3, 0, 7); g.fill(); }
      for (let i = 0; i < 5; i++) {
        const px = 3 + hs(v, i, 6) * 34, py = 6 + hs(v, i, 7) * 30;
        g.strokeStyle = i % 2 ? lighten(base, 0.22) : darken(base, 0.2); g.globalAlpha = 0.55; g.lineWidth = 1.3; g.lineCap = 'round';
        g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + 1, py - 3, px + (hs(v, i, 8) - 0.5) * 3, py - 5.5); g.stroke(); g.globalAlpha = 1;
      }
    });
    blit(ctx, s, x, y);
  }

  /* ── Hautes herbes : bouquet de lames qui ondule ── */
  function tuft(ctx, x, y, col, dark, r, c, t, n = 4) {
    at(ctx, x, y, (g) => {
      g.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const bx = 5 + i * (30 / (n - 1)) + (hs(r, c, i) - 0.5) * 5, h = 20 + hs(r, c, i + 9) * 10, sw = Math.sin(t / 520 + c * 0.7 + i) * 2.2;
        g.strokeStyle = dark; g.lineWidth = 3.4; g.beginPath(); g.moveTo(bx, 40); g.quadraticCurveTo(bx + sw * 0.4, 40 - h * 0.55, bx + sw + (i % 2 ? 3 : -3), 40 - h); g.stroke();
        g.strokeStyle = col; g.lineWidth = 1.8; g.beginPath(); g.moveTo(bx + 1, 40); g.quadraticCurveTo(bx + sw * 0.4 + 1, 40 - h * 0.55, bx + sw + (i % 2 ? 3 : -3) + 1, 40 - h + 1); g.stroke();
      }
    });
  }

  /* ── Eau : aplat + reflets qui glissent (pas de dégradé : aucune couture entre cases) ── */
  function water(ctx, x, y, deep, light, t, r, c) {
    at(ctx, x, y, (g) => {
      g.fillStyle = deep; g.fillRect(0, 0, 40, 40);
      g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(0, 0, 40, 18);
      g.strokeStyle = light; g.lineWidth = 1.7; g.lineCap = 'round'; g.globalAlpha = 0.75;
      for (let i = 0; i < 2; i++) {
        const k = (t / 1700 + hs(r, c, i) * 6 + i * 0.5) % 1, px = (k * 52 - 8), py = 10 + i * 18 + hs(r, c, i + 3) * 4;
        g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + 5, py - 3.5, px + 10, py); g.stroke();
      }
      g.globalAlpha = 1;
    });
  }

  /* ── Arbres : sprites de 40 × 64 unités (le pied de l'arbre est à 24 unités du haut) ── */
  const LEAF = {
    oak:  ['#2F8F4E', '#43A65C', '#6BCB7B'], big: ['#1F6B3A', '#2E8A4C', '#58B36E'],
    pine: ['#24603A', '#2F7A4A', '#52A06A'], snow: ['#2E5A4A', '#3E7A64', '#6FA08A'],
    dead: ['#3A3040', '#4A3E52', '#5A4E64'], plat: ['#4F8A3E', '#68A64E', '#95CE74'],
  };
  const QUEUE = [];
  let VIEW = null;
  function tree(ctx, x, y, kind, r, c, opts = {}) {
    if (VIEW && !opts.now) { QUEUE.push([y, () => tree(ctx, x, y, kind, r, c, { now: true })]); return; }
    const k = LEAF[kind] ? kind : 'oak', v = Math.floor(hs(r, c, 2) * 3), SC = [1.1, 1.25, 1.4][v];
    const s = sprite('tr' + k + v, 100, 96, (g) => {
      const L = LEAF[k], gy = 88;
      g.translate(50, gy); g.scale(SC, SC); g.translate(-20, -62); // le dessin d'origine : pied en (20, 62)
      shadow(g, 26, 58.5, 19, 5.8, 0.3);
      if (k === 'dead') {
        g.strokeStyle = L[0]; g.lineWidth = 4.5; g.lineCap = 'round';
        g.beginPath(); g.moveTo(20, 58); g.lineTo(20, 18); g.moveTo(20, 46); g.lineTo(9, 36); g.moveTo(20, 38); g.lineTo(31, 28); g.moveTo(20, 28); g.lineTo(12, 19); g.stroke();
        g.strokeStyle = L[2]; g.lineWidth = 1.2; g.beginPath(); g.moveTo(21.5, 58); g.lineTo(21.5, 20); g.stroke();
        return;
      }
      if (k === 'pine' || k === 'snow') {
        g.fillStyle = '#6B4A2A'; rr(g, 17.5, 46, 5, 14, 1.5); g.fill();
        for (let i = 0; i < 4; i++) {
          const ty = 6 + i * 13, w = 10 + i * 4.6;
          const grd = g.createLinearGradient(20 - w, 0, 20 + w, 0); grd.addColorStop(0, L[1]); grd.addColorStop(0.55, L[0]); grd.addColorStop(1, darken(L[0], 0.25));
          g.fillStyle = grd; g.beginPath(); g.moveTo(20, ty - 3); g.lineTo(20 + w, ty + 17); g.quadraticCurveTo(20, ty + 21, 20 - w, ty + 17); g.closePath(); g.fill();
          g.fillStyle = L[2]; g.globalAlpha = 0.5; g.beginPath(); g.moveTo(20, ty - 3); g.lineTo(20 - w * 0.5, ty + 9); g.lineTo(20 - w * 0.12, ty + 5); g.closePath(); g.fill(); g.globalAlpha = 1;
          if (k === 'snow') { g.fillStyle = '#F4FAFF'; g.beginPath(); g.moveTo(20, ty - 3); g.lineTo(20 + w * 0.55, ty + 9); g.quadraticCurveTo(20, ty + 6, 20 - w * 0.55, ty + 9); g.closePath(); g.fill(); }
        }
        return;
      }
      const trunk = g.createLinearGradient(15, 0, 25, 0); trunk.addColorStop(0, '#8A5A34'); trunk.addColorStop(1, '#5E3C22');
      g.fillStyle = trunk; rr(g, 16.5, 36, 7, 24, 2); g.fill();
      const blob = (bx, by, rad, col) => { g.fillStyle = col; g.beginPath(); g.arc(bx, by, rad, 0, 7); g.fill(); };
      const big = k === 'big' ? 1.08 : 1;
      blob(11, 36, 10.5 * big, L[0]); blob(29, 36, 10.5 * big, L[0]); blob(20, 20, 16 * big, L[0]); blob(20, 34, 12 * big, L[0]);
      blob(10, 34, 8.5 * big, L[1]); blob(28, 33, 8.5 * big, L[1]); blob(19, 19, 13 * big, L[1]);
      blob(14, 16, 7.5, L[2]); blob(25, 26, 5, L[2]); blob(8, 30, 3.5, L[2]);
      g.fillStyle = 'rgba(15,60,35,.22)'; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(8 + hs(v, i, 11) * 24, 22 + hs(v, i, 12) * 20, 1.6 + hs(v, i, 13) * 2, 0, 7); g.fill(); }
      if (opts.fruit) { g.fillStyle = '#F5CF4A'; [[14, 30], [27, 24], [21, 38]].forEach(([fx, fy]) => { g.beginPath(); g.arc(fx, fy, 2.6, 0, 7); g.fill(); }); }
    });
    blit(ctx, s, x, y, -30, -52);
  }
  // début d'image : on mémorise la fenêtre visible ; les arbres sont dessinés à la fin (profondeur correcte, canopées libres)
  function begin(vx, vy, cols, rows) { VIEW = { vx, vy, cols, rows }; QUEUE.length = 0; }
  function flush(ctx) {
    if (!VIEW) return;
    const V = VIEW; VIEW = null;
    // grandes taches de lumière et d'ombre, fixées au monde (pas à l'écran)
    ctx.save();
    for (let gy = Math.floor(V.vy / 3) - 1; gy <= Math.ceil((V.vy + V.rows) / 3) + 1; gy++) for (let gx = Math.floor(V.vx / 3) - 1; gx <= Math.ceil((V.vx + V.cols) / 3) + 1; gx++) {
      const bx = (gx * 3 + hs(gx, gy, 1) * 3 - V.vx) * 16, by = (gy * 3 + hs(gx, gy, 2) * 3 - V.vy) * 16, rad = 26 + hs(gx, gy, 3) * 30, light = hs(gx, gy, 4) > 0.45;
      const gr = ctx.createRadialGradient(bx, by, 0, bx, by, rad); gr.addColorStop(0, light ? 'rgba(235,255,170,.13)' : 'rgba(8,60,40,.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr; ctx.fillRect(bx - rad, by - rad, rad * 2, rad * 2);
    }
    ctx.restore();
    QUEUE.sort((a, b) => a[0] - b[0]).forEach((q) => q[1]());
    QUEUE.length = 0;
  }

  /* ── Petits décors : buisson, fleur, panneau, rocher ── */
  function bush(ctx, x, y, col = '#3C9B55') {
    const s = sprite('bu' + col, 40, 40, (g) => {
      shadow(g, 20, 35, 15, 4.5, 0.24);
      [[12, 28, 9, col], [28, 28, 9, col], [20, 22, 11, lighten(col, 0.12)], [17, 19, 5, lighten(col, 0.4)]].forEach(([bx, by, rad, cc]) => { g.fillStyle = cc; g.beginPath(); g.arc(bx, by, rad, 0, 7); g.fill(); });
    });
    blit(ctx, s, x, y);
  }
  function flower(ctx, x, y, col, r, c) {
    const pal = col ? [col] : ['#FF7C86', '#FFE27A', '#FFFFFF', '#B79CFF'];
    const f = col || pal[Math.floor(hs(r, c, 3) * pal.length)];
    const s = sprite('fw' + f, 40, 40, (g) => {
      for (const [fx, fy] of [[13, 30], [26, 33], [20, 24]]) {
        g.strokeStyle = '#3C9B55'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(fx, fy + 6); g.lineTo(fx, fy); g.stroke();
        g.fillStyle = f; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(fx + Math.cos(i * 1.256) * 3.2, fy + Math.sin(i * 1.256) * 3.2, 2.4, 0, 7); g.fill(); }
        g.fillStyle = '#FFE27A'; g.beginPath(); g.arc(fx, fy, 1.8, 0, 7); g.fill();
      }
    });
    blit(ctx, s, x, y);
  }
  function sign(ctx, x, y) {
    const s = sprite('sg', 40, 40, (g) => {
      shadow(g, 20, 36, 10, 3.5, 0.22);
      g.fillStyle = '#8A5A34'; g.fillRect(17.5, 18, 5, 18);
      rr(g, 5, 6, 30, 20, 4); g.fillStyle = '#C99A62'; g.fill(); g.strokeStyle = '#7A4E2D'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#5A3A1E'; for (let i = 0; i < 3; i++) g.fillRect(10, 11 + i * 5, 20 - i * 5, 2.2);
    });
    blit(ctx, s, x, y);
  }
  function rock(ctx, x, y, col = '#8A867C', r = 0, c = 0) {
    const s = sprite('rk' + col, 40, 40, (g) => {
      shadow(g, 20, 35, 15, 4.5, 0.25);
      g.fillStyle = darken(col, 0.18); g.beginPath(); g.moveTo(5, 34); g.quadraticCurveTo(3, 18, 14, 12); g.quadraticCurveTo(24, 6, 33, 16); g.quadraticCurveTo(38, 26, 35, 34); g.closePath(); g.fill();
      g.fillStyle = col; g.beginPath(); g.moveTo(7, 32); g.quadraticCurveTo(6, 19, 15, 14); g.quadraticCurveTo(23, 9, 30, 17); g.quadraticCurveTo(30, 24, 27, 31); g.closePath(); g.fill();
      g.fillStyle = lighten(col, 0.35); g.globalAlpha = 0.6; g.beginPath(); g.ellipse(16, 17, 6, 3.4, -0.5, 0, 7); g.fill(); g.globalAlpha = 1;
    });
    blit(ctx, s, x, y);
  }
  // chemin de terre : bords arrondis et herbe autour (e = {n,s,w,o} : vrai si le voisin est aussi du chemin)
  function path(ctx, x, y, r, c, e, ground) {
    e = e || { n: 1, s: 1, w: 1, o: 1 };
    if (ground) floor(ctx, x, y, ground, r, c);
    const base = '#D9B97E', v = Math.floor(hs(r, c, 4) * 5);
    const key = 'pa' + v + (e.n ? 1 : 0) + (e.s ? 1 : 0) + (e.w ? 1 : 0) + (e.o ? 1 : 0);
    const s = sprite(key, 40, 40, (g) => {
      const l = e.w ? 0 : 3, t = e.n ? 0 : 3, rgt = e.o ? 40 : 37, bot = e.s ? 40 : 37;
      g.save();
      const cr = [(!e.n && !e.w) ? 9 : 0, (!e.n && !e.o) ? 9 : 0, (!e.s && !e.o) ? 9 : 0, (!e.s && !e.w) ? 9 : 0];
      const X0 = l, Y0 = t, X1 = rgt, Y1 = bot;
      g.beginPath(); g.moveTo(X0 + cr[0], Y0); g.lineTo(X1 - cr[1], Y0); g.arcTo(X1, Y0, X1, Y0 + cr[1], cr[1] || 0.01); g.lineTo(X1, Y1 - cr[2]); g.arcTo(X1, Y1, X1 - cr[2], Y1, cr[2] || 0.01);
      g.lineTo(X0 + cr[3], Y1); g.arcTo(X0, Y1, X0, Y1 - cr[3], cr[3] || 0.01); g.lineTo(X0, Y0 + cr[0]); g.arcTo(X0, Y0, X0 + cr[0], Y0, cr[0] || 0.01); g.closePath(); g.clip();
      g.fillStyle = base; g.fillRect(0, 0, 40, 40);
      g.fillStyle = 'rgba(255,240,190,.3)'; g.fillRect(0, 0, 40, 13);
      for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? 'rgba(150,110,60,.4)' : 'rgba(255,245,215,.5)'; g.beginPath(); g.ellipse(3 + hs(v, i, 1) * 34, 4 + hs(v, i, 2) * 32, 1.4 + hs(v, i, 3) * 2.4, 1 + hs(v, i, 4) * 1.4, 0, 0, 7); g.fill(); }
      g.restore();
      // petit liseré d'ombre sous les bords ouverts
      g.fillStyle = 'rgba(90,60,20,.18)'; if (!e.s) g.fillRect(l + 4, bot - 1.5, rgt - l - 8, 1.5);
    });
    blit(ctx, s, x, y);
  }
  // eau avec berge de terre sur les côtés où il n'y a pas d'eau
  function bank(ctx, x, y, e) {
    at(ctx, x, y, (g) => {
      const edge = (cond, rx, ry, w, h) => { if (cond) return; g.fillStyle = '#B58B55'; g.fillRect(rx, ry, w, h); g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(rx, ry, w, h * 0.45); };
      edge(e.n, 0, 0, 40, 6); edge(e.s, 0, 34, 40, 6); edge(e.w, 0, 0, 6, 40); edge(e.o, 34, 0, 6, 40);
    });
  }

  // mur de bâtiment « bas » (S3) : crépi + liseré
  function wall(ctx, x, y, col = '#E9DDC3') {
    at(ctx, x, y, (g) => { g.fillStyle = col; g.fillRect(0, 0, 40, 40); g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(0, 0, 40, 4); g.fillStyle = 'rgba(90,60,30,.14)'; g.fillRect(0, 34, 40, 6); for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(90,60,30,.07)'; g.fillRect(0, 10 + i * 10, 40, 1.4); } });
  }

  /* ── Personnage « chibi » : grosse tête, petit corps. look = {shirt, hair, skin, pants, cap, bag, scarf} ──
        facing : 0 haut (de dos) · 1 bas (de face) · 2 gauche · 3 droite ; step : 0/1 pour la marche */
  function person(ctx, x, y, look, facing = 1, step = 0, t = 0) {
    const L = Object.assign({ skin: '#F2C79B', hair: '#5A3A28', shirt: '#86D19A', pants: '#35508A' }, look);
    ctx.save(); ctx.translate(x + 20 * U, y + 37 * U); ctx.scale(U * PS, U * PS); ctx.translate(-20, -37);
    (() => { const g = ctx;
      const bob = step ? -1.5 : 0, cx = 20, fy = 37 + 0; // pieds
      g.fillStyle = 'rgba(10,30,20,.26)'; g.beginPath(); g.ellipse(cx + 3, fy + 1.2, 10.5, 3.4, -0.12, 0, 7); g.fill();
      const sw = step ? 2.4 : 0;
      g.fillStyle = L.pants; rr(g, cx - 6.5, fy - 9 + bob, 5.5, 9 - (step ? 1 : 0), 2); g.fill(); rr(g, cx + 1, fy - 9 + bob + (step ? 1 : 0), 5.5, 9 - (step ? 0 : 0), 2); g.fill();
      g.fillStyle = '#F4EFE6'; rr(g, cx - 7, fy - 3 + bob - sw * 0.2, 6.5, 4, 1.8); g.fill(); rr(g, cx + 0.5, fy - 3 + bob + sw * 0.2, 6.5, 4, 1.8); g.fill();
      const ty = fy - 20 + bob;
      g.fillStyle = L.shirt; rr(g, cx - 8.5, ty, 17, 13.5, 5); g.fill();
      g.fillStyle = 'rgba(0,0,0,.14)'; rr(g, cx + 2, ty, 6.5, 13.5, 4); g.fill();
      if (L.scarf) { g.fillStyle = L.scarf; rr(g, cx - 8.5, ty, 17, 4.6, 2.3); g.fill(); }
      if (facing === 0 && L.bag) { g.fillStyle = L.bag; rr(g, cx - 6, ty + 1.5, 12, 10, 3.5); g.fill(); g.fillStyle = 'rgba(255,255,255,.25)'; rr(g, cx - 4.5, ty + 3, 3.4, 6.5, 1.7); g.fill(); }
      g.fillStyle = L.skin; g.beginPath(); g.arc(cx - 9.5, ty + 7 + (step ? -1 : 0), 2.7, 0, 7); g.arc(cx + 9.5, ty + 7 + (step ? 1 : 0), 2.7, 0, 7); g.fill();
      const hy = ty - 6.5; // centre de la tête
      g.fillStyle = L.skin; g.beginPath(); g.arc(cx, hy, 10, 0, 7); g.fill();
      g.fillStyle = L.hair;
      if (facing === 0) { g.beginPath(); g.arc(cx, hy - 0.3, 10.4, 0, 7); g.fill(); }
      else {
        g.beginPath(); g.arc(cx, hy - 1.4, 10.4, Math.PI * 0.92, Math.PI * 2.08); g.fill();
        if (facing === 1) { g.fillRect(cx - 10.3, hy - 3, 4, 8); g.fillRect(cx + 6.3, hy - 3, 4, 8); }
        else { g.beginPath(); g.arc(facing === 2 ? cx + 4.5 : cx - 4.5, hy + 1.5, 6.5, 0, 7); g.fill(); }
        g.fillStyle = '#16141C';
        const ex = facing === 1 ? [-3.7, 3.7] : facing === 2 ? [-5.5, -0.5] : [0.5, 5.5];
        g.beginPath(); ex.forEach((e) => g.arc(cx + e, hy + 1.2, 1.5, 0, 7)); g.fill();
        if (facing === 1) { g.fillStyle = 'rgba(255,124,134,.45)'; g.beginPath(); g.arc(cx - 6.6, hy + 5, 2.3, 0, 7); g.arc(cx + 6.6, hy + 5, 2.3, 0, 7); g.fill(); }
      }
      if (L.cap) {
        g.fillStyle = L.cap; g.beginPath(); g.arc(cx, hy - 2.5, 10.4, Math.PI, 0); g.fill(); g.fillRect(cx - 10.4, hy - 3.5, 20.8, 3);
        if (facing === 1) { g.beginPath(); g.ellipse(cx, hy - 1.6, 11, 2.6, 0, 0, Math.PI); g.fill(); }
        else if (facing >= 2) { g.beginPath(); g.ellipse(facing === 2 ? cx - 9 : cx + 9, hy - 1.6, 4.6, 2.2, 0, 0, 7); g.fill(); }
        g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(cx - 10.4, hy - 1.2, 20.8, 1.4);
        g.fillStyle = '#FFF6DE'; g.beginPath(); g.arc(cx, hy - 13, 2.1, 0, 7); g.fill();
      }
    })();
    ctx.restore();
  }

  /* ── Façades : bâtiments (centre, arène, ligue, dojo, boutique, tour) et maisons ──
        b = { kind, c0, c1, r0, r1, door:[r,c], hue } ; (x,y) coin haut-gauche de l'emprise, w × h en px logiques */
  const FACADE = {
    gym:    { roof: '#D9534F', roof2: '#A8382C', wall: '#F3E7CC', sign: '#F5CF4A', label: '★' },
    ligue:  { roof: '#7A58C0', roof2: '#52388E', wall: '#EAE2F2', sign: '#F5CF4A', label: '♛' },
    centre: { roof: '#F28C5B', roof2: '#D95B4A', wall: '#F6EFE0', sign: '#FFFFFF', label: '+' },
    dojo:   { roof: '#9A3A28', roof2: '#6A1E16', wall: '#E9D8B0', sign: '#F5CF4A', label: '道' },
    shop:   { roof: '#2F8C9C', roof2: '#1E5E6A', wall: '#F4EFE6', sign: '#F5CF4A', label: '$' },
    tower:  { roof: '#34373D', roof2: '#1E2024', wall: '#7A7E88', sign: '#C4C8D0', label: 'G' },
  };
  const HOUSE_ROOFS = ['#D9694F', '#5B7FB8', '#7BA055', '#A06AA0'];
  const HOUSE_WALLS = ['#F6EFE0', '#EDDDBF', '#F2E3D0', '#EAE6DA'];
  function facade(ctx, b, x, y, w, h, o) {
    const house = b.kind === 'house' || b.kind === 'immeuble', S = FACADE[b.kind];
    const night = o.night, pulse = o.pulse || 0;
    at(ctx, x, y, (g) => {
      const W = w / U, H = h / U, tall = b.kind === 'tower';
      const roofC = house ? (b.kind === 'immeuble' ? '#6F7E8C' : HOUSE_ROOFS[b.hue % 4]) : S.roof;
      const roofD = house ? darken(roofC, 0.25) : S.roof2;
      const wallC = house ? (b.kind === 'immeuble' ? '#E4D8BE' : HOUSE_WALLS[b.hue % 4]) : S.wall;
      // ombre portée (soleil en haut à gauche) + mur de côté visible selon la place à l'écran (parallaxe)
      g.fillStyle = 'rgba(10,30,20,.24)'; g.beginPath(); g.moveTo(W - 4, (tall ? -30 : 20)); g.lineTo(W + 16, (tall ? -18 : 30)); g.lineTo(W + 16, H + 7); g.lineTo(16, H + 7); g.lineTo(4, H); g.closePath(); g.fill();
      const scx = ctx.canvas.width / (+ctx.canvas.dataset.k || 1) / 2, off = Math.max(-1, Math.min(1, ((x + w / 2) - scx) / scx));
      const dd = Math.round(off * 12 * 10) / 10, sideTop = tall ? -34 : (house ? 16 : 14);
      if (Math.abs(dd) > 0.6) {
        const ex = dd > 0 ? 2 : W - 2, sg = dd > 0 ? -1 : 1, d = Math.abs(dd);
        const sgr = g.createLinearGradient(ex, 0, ex + sg * d, 0); sgr.addColorStop(0, darken(wallC, 0.32)); sgr.addColorStop(1, darken(wallC, 0.48));
        g.fillStyle = sgr; g.beginPath(); g.moveTo(ex, sideTop); g.lineTo(ex + sg * d, sideTop - d * 0.7); g.lineTo(ex + sg * d, H - d * 0.7); g.lineTo(ex, H); g.closePath(); g.fill();
        g.fillStyle = roofD; g.beginPath(); g.moveTo(ex - sg * 4, tall ? -36 : -2); g.lineTo(ex + sg * (d + 4), (tall ? -36 : -2) - d * 0.7); g.lineTo(ex + sg * (d + 6), sideTop + 6 - d * 0.7); g.lineTo(ex + sg * 6, sideTop + 8); g.closePath(); g.fill();
      }
      if (tall) {
        const top = -34, gr = g.createLinearGradient(0, top, W, top); gr.addColorStop(0, lighten(wallC, 0.12)); gr.addColorStop(1, darken(wallC, 0.18));
        g.fillStyle = gr; rr(g, 2, top, W - 4, H - top, 4); g.fill();
        g.fillStyle = roofD; rr(g, -2, top - 2, W + 4, 9, 3); g.fill();
        for (let ry = top + 14; ry < H - 22; ry += 17) for (let cx = 8; cx < W - 14; cx += 17) { g.fillStyle = night ? '#FFE08A' : '#8FB0D8'; rr(g, cx, ry, 10, 10, 2); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(cx + 1.5, ry + 1.5, 3, 7); }
      } else {
        // mur
        const roofH = house ? Math.min(40, H * 0.5) : Math.min(44, H * 0.5), wy = house ? 16 : 14;
        const gr = g.createLinearGradient(0, wy, 0, H); gr.addColorStop(0, lighten(wallC, 0.1)); gr.addColorStop(1, darken(wallC, 0.1));
        g.fillStyle = gr; rr(g, 2, wy, W - 4, H - wy, 4); g.fill();
        g.fillStyle = 'rgba(120,90,50,.16)'; g.fillRect(2, H - 7, W - 4, 7);
        if (b.kind === 'ligue') for (let i = 0; i < W; i += 28) { g.fillStyle = 'rgba(120,100,160,.2)'; g.fillRect(i + 10, wy + 10, 7, H - wy - 18); }
        if (b.kind === 'shop') for (let i = 0; i < W; i += 14) { g.fillStyle = (i / 14) % 2 ? '#F4EFE6' : '#2F8C9C'; g.fillRect(i, wy + 2, 14, 8); }
        // toit à tuiles
        const top = -18, bot = wy + 4;
        if (b.kind === 'dojo') {
          g.fillStyle = roofC; g.beginPath(); g.moveTo(-10, bot + 2); g.quadraticCurveTo(W / 2, top - 22, W + 10, bot + 2); g.lineTo(W + 4, bot + 8); g.lineTo(-4, bot + 8); g.closePath(); g.fill();
          g.fillStyle = roofD; g.fillRect(-4, bot + 6, W + 8, 4);
        } else {
          const gr2 = g.createLinearGradient(0, top, 0, bot); gr2.addColorStop(0, lighten(roofC, 0.2)); gr2.addColorStop(1, roofC);
          g.fillStyle = gr2; g.beginPath(); g.moveTo(-6, bot + 2); g.lineTo(10, top); g.lineTo(W - 10, top); g.lineTo(W + 6, bot + 2); g.closePath(); g.fill();
          g.strokeStyle = 'rgba(80,20,20,.26)'; g.lineWidth = 1.3;
          for (let row = 0; row < 4; row++) for (let cx = 6 + (row % 2) * 5; cx < W - 6; cx += 10) { const yy = top + 5 + row * (bot - top - 6) / 4; g.beginPath(); g.arc(cx, yy, 5, 0.15, Math.PI - 0.15); g.stroke(); }
          g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.moveTo(10, top); g.lineTo(W - 10, top); g.lineTo(W - 14, top + 6); g.lineTo(14, top + 6); g.fill();
          g.fillStyle = roofD; rr(g, -7, bot, W + 14, 6, 2.5); g.fill(); g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(-7, bot + 3, W + 14, 3);
        }
        // enseigne
        if (!house) {
          const sx = W / 2, sy = top + (bot - top) / 2 + 1;
          if (b.kind === 'centre') { g.fillStyle = '#FFF6DE'; g.beginPath(); g.arc(sx, sy, 13, 0, 7); g.fill(); drawSlice(g, sx, sy, 11); }
          else { g.fillStyle = '#23262B'; g.beginPath(); g.arc(sx, sy, 12, 0, 7); g.fill(); g.fillStyle = S.sign; g.font = '700 15px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(S.label, sx, sy + 1); g.textBaseline = 'alphabetic'; g.textAlign = 'left'; }
        }
        // fenêtres et porte
        const cols = Math.round(W / 40), doorC = b.door ? b.door[1] - b.c0 : 1;
        for (let i = 0; i < cols; i++) {
          const wx = i * 40 + 8;
          if (house ? i === 1 : i === doorC) continue;
          if (b.kind === 'immeuble') { for (let k = 0; k < 2; k++) win(g, wx, wy + 8 + k * 17, night); }
          else win(g, wx, wy + 8, night);
        }
        const dx = house ? 40 + 7 : doorC * 40 + 6, dh = Math.min(30, H - wy - 2);
        const hot = o.hot;
        g.fillStyle = '#6B4A2E'; rr(g, dx - 2, H - dh - 2, 30, dh + 2, 4); g.fill();
        const dg = g.createLinearGradient(0, H - dh, 0, H); dg.addColorStop(0, hot ? `rgba(255,124,134,${0.6 + pulse * 0.4})` : (house ? '#8A5E3A' : '#5BB3D6')); dg.addColorStop(1, hot ? '#C84A5A' : (house ? '#6B4A2E' : '#3B86B5'));
        g.fillStyle = dg; rr(g, dx + 1, H - dh + 1, 24, dh - 1, 3); g.fill();
        g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(dx + 4, H - dh + 4, 4, dh - 8); g.fillStyle = '#FFE27A'; g.beginPath(); g.arc(dx + 20, H - dh / 2 + 3, 1.8, 0, 7); g.fill();
        if (b.kind === 'immeuble') { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(2, wy + 1, W - 4, 3); }
        if (house) { g.fillStyle = '#8A5A44'; g.fillRect(W - 24, -22, 8, 14); g.fillStyle = '#6B4034'; g.fillRect(W - 25, -24, 10, 3); }
      }
    });
  }
  function win(g, wx, wy, night) {
    g.fillStyle = '#8A6A44'; rr(g, wx - 2, wy - 2, 28, 22, 3); g.fill();
    const gr = g.createLinearGradient(0, wy, 0, wy + 18); gr.addColorStop(0, night ? '#FFE9A8' : '#BFE0F4'); gr.addColorStop(1, night ? '#F4B35E' : '#86B6DE');
    g.fillStyle = gr; rr(g, wx, wy, 24, 18, 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(wx + 3, wy + 2, 5, 14); g.fillStyle = '#8A6A44'; g.fillRect(wx + 11, wy, 2, 18);
  }
  function drawSlice(g, x, y, r) {
    g.fillStyle = '#F5CF4A'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#F6EBD3'; g.beginPath(); g.arc(x, y, r * 0.86, 0, 7); g.fill();
    g.fillStyle = '#FF7C86'; for (let i = 0; i < 8; i++) { const a0 = i * 0.785 + 0.07; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r * 0.76, a0, a0 + 0.65); g.fill(); }
  }

  /* ── Ambiance : voile chaud + vignette, appliqué en fin d'image ── */
  function grade(ctx, wLogic, hLogic, night) {
    ctx.save();
    // brume de profondeur en haut (le fond de la scène est « plus loin »)
    const hz = ctx.createLinearGradient(0, 0, 0, hLogic * 0.42); hz.addColorStop(0, night ? 'rgba(40,50,110,.34)' : 'rgba(205,232,255,.34)'); hz.addColorStop(1, 'rgba(205,232,255,0)');
    ctx.fillStyle = hz; ctx.fillRect(0, 0, wLogic, hLogic * 0.42);
    // lumière chaude venant d'en haut à gauche
    const gl = ctx.createLinearGradient(0, 0, wLogic * 0.85, hLogic * 0.85); gl.addColorStop(0, night ? 'rgba(120,150,255,.10)' : 'rgba(255,236,160,.22)'); gl.addColorStop(0.6, 'rgba(255,240,170,0)');
    ctx.fillStyle = gl; ctx.fillRect(0, 0, wLogic, hLogic);
    // premier plan un peu plus sombre et contrasté (effet caméra inclinée)
    const fg = ctx.createLinearGradient(0, hLogic * 0.7, 0, hLogic); fg.addColorStop(0, 'rgba(10,25,20,0)'); fg.addColorStop(1, night ? 'rgba(4,8,24,.30)' : 'rgba(10,30,25,.20)');
    ctx.fillStyle = fg; ctx.fillRect(0, hLogic * 0.7, wLogic, hLogic * 0.3);
    const vg = ctx.createRadialGradient(wLogic / 2, hLogic * 0.55, hLogic * 0.42, wLogic / 2, hLogic * 0.55, hLogic * 1.0); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, night ? 'rgba(4,10,30,.32)' : 'rgba(8,30,25,.24)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, wLogic, hLogic);
    ctx.restore();
  }

  /* ── Fausse 3D (style DS) : la caméra est inclinée. L'image finie est redessinée par bandes
        horizontales : le haut est « au loin » (tassé), le bas est « tout près » (agrandi).
        TILT = 0 coupe l'effet. untilt() fait le calcul inverse pour le toucher. ── */
  let BUF = null;
  const P3 = { TILT: 0.3 };
  function tilt(canvas) {
    const A = P3.TILT; if (!(A > 0)) return;
    const W = canvas.width, H = canvas.height;
    if (!BUF || BUF.width !== W || BUF.height !== H) { BUF = document.createElement('canvas'); BUF.width = W; BUF.height = H; }
    const b = BUF.getContext('2d'); b.clearRect(0, 0, W, H); b.drawImage(canvas, 0, 0);
    const ctx = canvas.getContext('2d'); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = true;
    const L = Math.log(1 + A), STEP = 4;
    for (let y = 0; y < H; y += STEP) {
      const y1 = Math.min(H, y + STEP);
      const v0 = H * Math.log(1 + A * y / H) / L, v1 = H * Math.log(1 + A * y1 / H) / L;
      const sc = 1 + A * ((y + y1) / 2) / H, sw = W / sc;
      ctx.drawImage(BUF, (W - sw) / 2, v0, sw, Math.max(0.5, v1 - v0), 0, y, W, y1 - y);
    }
    ctx.restore();
  }
  // écran (px logiques) → image avant inclinaison (px logiques)
  function untilt(sx, sy, wL, hL) {
    const A = P3.TILT; if (!(A > 0)) return [sx, sy];
    const f = Math.max(0, Math.min(1, sy / hL)), sc = 1 + A * f;
    return [wL / 2 + (sx - wL / 2) / sc, hL * Math.log(1 + A * f) / Math.log(1 + A)];
  }

  window.PMHD = { K, U, begin, flush, bank, floor, tuft, water, tree, bush, flower, sign, rock, path, wall, person, facade, grade, tilt, untilt, P3, hs, lighten, darken, at };
})();
