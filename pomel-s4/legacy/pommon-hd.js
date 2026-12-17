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
  // Réglage « graphismes légers » (vieux téléphones) : moins de pixels, pas d'inclinaison ni de voile
  let LITE = false; try { LITE = localStorage.getItem('pm-gfx-lite') === '1'; } catch (e) {}
  window.PM_GFX_LITE = LITE;
  window.pmGfxToggle = function () { try { localStorage.setItem('pm-gfx-lite', LITE ? '0' : '1'); } catch (e) {} location.reload(); };
  const K = LITE ? 3 : (window.devicePixelRatio || 1) >= 1.5 ? 4 : 3; // pixels réels par pixel logique (4 sur écran Retina / téléphone : image nette)
  const U = 0.4;               // pixel logique par unité de design (40 unités = 1 case de 16)
  const DS = Math.round(K * U * 1000) / 1000; // pixels réels par unité de design (1,2) — arrondi : 3 × 0,4 ≠ 1,2 en flottant, ce qui laissait une ligne vide sous chaque case
  const PS = 1.25;             // taille des personnages (fausse 3D : plus grands)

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

  // début d'image : on mémorise la fenêtre visible ; les arbres sont dessinés à la fin (profondeur correcte, canopées libres)
  function begin(vx, vy, cols, rows) { VIEW = { vx, vy, cols, rows }; QUEUE.length = 0; }
  // dessin « debout » (perso, façade…) trié en profondeur avec les arbres : y = bas de l'objet à l'écran
  function later(y, fn) { if (VIEW) QUEUE.push([y, fn]); else fn(); }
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

  function drawSlice(g, x, y, r) {
    g.fillStyle = '#F5CF4A'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#F6EBD3'; g.beginPath(); g.arc(x, y, r * 0.86, 0, 7); g.fill();
    g.fillStyle = '#FF7C86'; for (let i = 0; i < 8; i++) { const a0 = i * 0.785 + 0.07; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r * 0.76, a0, a0 + 0.65); g.fill(); }
  }

  /* ═══ FAUSSE 3D FAÇON DS : contours sombres, volumes ombrés, éclairage en haut à gauche ═══
     Chaque élément (herbe, arbre, perso, bâtiment) est dessiné une fois dans un sprite :
     on y ajoute un contour foncé, puis les ombres au sol passent dessous (sans contour). */
  function outline(cv, px, col) {
    const w = cv.width, h = cv.height;
    const sil = document.createElement('canvas'); sil.width = w; sil.height = h;
    const sg = sil.getContext('2d'); sg.drawImage(cv, 0, 0); sg.globalCompositeOperation = 'source-in'; sg.fillStyle = col; sg.fillRect(0, 0, w, h);
    const out = document.createElement('canvas'); out.width = w; out.height = h;
    const og = out.getContext('2d');
    for (let a = 0; a < 8; a++) og.drawImage(sil, Math.cos(a * Math.PI / 4) * px, Math.sin(a * Math.PI / 4) * px);
    og.drawImage(cv, 0, 0);
    return out;
  }
  function sprite3(key, wD, hD, draw, o = {}) {
    let s = CACHE.get(key);
    if (s) return s;
    const mk = () => { const cv = document.createElement('canvas'); cv.width = Math.ceil(wD * DS - 1e-6); cv.height = Math.ceil(hD * DS - 1e-6); const g = cv.getContext('2d'); g.scale(DS, DS); return [cv, g]; };
    let [cv, g] = mk(); draw(g);
    cv = outline(cv, o.lw || 1.5, o.lc || 'rgba(26,24,34,.9)');
    if (o.under) { const [cv2, g2] = mk(); g2.save(); o.under(g2); g2.restore(); g2.setTransform(1, 0, 0, 1, 0, 0); g2.drawImage(cv, 0, 0); cv = cv2; }
    s = { cv, wD, hD }; CACHE.set(key, s);
    if (CACHE.size > 800) CACHE.delete(CACHE.keys().next().value);
    return s;
  }
  // feuillage « en touffe » : bord dentelé
  function scallop(g, cx, cy, rx, ry, n, depth, seed) {
    g.beginPath();
    for (let k = 0; k <= n * 2; k++) {
      const a = (k / (n * 2)) * Math.PI * 2 - Math.PI / 2, inner = k % 2 ? 1 - depth : 1, j = 1 + (hs(seed, k, 7) - 0.5) * 0.14;
      const px = cx + Math.cos(a) * rx * inner * j, py = cy + Math.sin(a) * ry * inner * j;
      if (k) g.lineTo(px, py); else g.moveTo(px, py);
    }
    g.closePath();
  }
  // touffe ombrée : base sombre, volume éclairé en haut à gauche, reflets en pointe
  function clump(g, cx, cy, rx, ry, L, seed, n = 9) {
    const [d, m, l] = L;
    g.fillStyle = darken(d, 0.32); scallop(g, cx, cy, rx, ry, n, 0.2, seed); g.fill();
    const gr = g.createLinearGradient(cx - rx, cy - ry, cx + rx * 0.5, cy + ry); gr.addColorStop(0, m); gr.addColorStop(1, d);
    g.fillStyle = gr; scallop(g, cx - rx * 0.06, cy - ry * 0.14, rx * 0.86, ry * 0.78, n, 0.2, seed + 1); g.fill();
    g.fillStyle = l; scallop(g, cx - rx * 0.3, cy - ry * 0.36, rx * 0.46, ry * 0.4, Math.max(5, n - 3), 0.26, seed + 2); g.fill();
    g.fillStyle = lighten(l, 0.4); g.globalAlpha = 0.85;
    for (let i = 0; i < 4; i++) { const a = -2.45 + i * 0.34, px = cx + Math.cos(a) * rx * 0.6, py = cy + Math.sin(a) * ry * 0.6; g.beginPath(); g.moveTo(px - 1.8, py + 1.4); g.lineTo(px, py - 2.6); g.lineTo(px + 1.8, py + 1.4); g.closePath(); g.fill(); }
    g.globalAlpha = 1;
  }

  /* ── Hautes herbes : trois rangs de lames (fond sombre, devant clair), contour, balancement ── */
  function tuft(ctx, x, y, col, dark, r, c, t) {
    const v = Math.floor(hs(r, c, 5) * 3);
    const s = sprite3('g3' + col + dark + v, 60, 58, (g) => {
      g.translate(30, 50);
      // masse sombre derrière : l'herbe a du volume et pas de trous
      g.fillStyle = darken(dark, 0.4); scallop(g, 0, -9, 25, 11, 13, 0.32, v + 40); g.fill();
      const rows = [[darken(dark, 0.12), darken(dark, 0.5), -8, 0.9, 8], [dark, darken(dark, 0.38), -4, 1, 8], [mix(dark, col, 0.55), darken(dark, 0.25), -0.5, 0.92, 7], [lighten(col, 0.1), mix(dark, col, 0.35), 2.5, 0.72, 6]];
      rows.forEach(([top, bot, yo, hk, cnt], ri) => {
        for (let i = 0; i < cnt; i++) {
          const q = i + ri * 11, bx = -23 + (i + 0.5) * (46 / cnt) + (hs(v, q, 1) - 0.5) * 4, hh = (17 + hs(v, q, 2) * 12) * hk, lean = (hs(v, q, 3) - 0.5) * 10, w = 4.8;
          const gr = g.createLinearGradient(0, yo - hh, 0, yo); gr.addColorStop(0, ri === 3 ? lighten(top, 0.3) : top); gr.addColorStop(1, bot);
          g.fillStyle = gr; g.beginPath(); g.moveTo(bx - w, yo); g.quadraticCurveTo(bx - w * 0.2 + lean * 0.3, yo - hh * 0.55, bx + lean, yo - hh); g.quadraticCurveTo(bx + w * 0.5 + lean * 0.3, yo - hh * 0.5, bx + w, yo); g.closePath(); g.fill();
          if (ri >= 2) { g.strokeStyle = ri === 3 ? 'rgba(255,255,220,.55)' : 'rgba(255,255,220,.25)'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(bx - w * 0.4, yo - 2); g.quadraticCurveTo(bx - w * 0.3 + lean * 0.3, yo - hh * 0.5, bx + lean - 0.5, yo - hh + 2); g.stroke(); }
        }
      });
    }, { under: (g) => { g.translate(30, 50); g.fillStyle = 'rgba(10,30,20,.3)'; g.beginPath(); g.ellipse(3, 1, 25, 5.5, 0, 0, 7); g.fill(); }, lc: darken(dark, 0.62), lw: 1.25 });
    const sk = Math.sin(t / 650 + c * 0.8 + r * 0.35) * 0.07;
    ctx.save(); ctx.translate(x + 20 * U, y + 38 * U); ctx.transform(1, 0, sk, 1, 0, 0); ctx.drawImage(s.cv, -30 * U, -50 * U, 60 * U, 58 * U); ctx.restore();
  }

  /* ── Arbres : étages de feuillage dentelés (style de la référence DS), tronc à racines, ombre portée ── */
  const LEAF = {
    oak:  ['#2C8A48', '#45A85A', '#86D46E'], big: ['#1F6B3A', '#2F8A4A', '#66BC64'],
    pine: ['#1F5E38', '#2E7A48', '#5FA868'], snow: ['#2E5A4A', '#3E7A64', '#7FAE96'],
    dead: ['#3A3040', '#4A3E52', '#5A4E64'], plat: ['#4F8A3E', '#68A64E', '#A2D678'],
  };
  const QUEUE = [];
  let VIEW = null;
  function trunk(g, h) {
    const tg = g.createLinearGradient(-6, 0, 6, 0); tg.addColorStop(0, '#A06E40'); tg.addColorStop(1, '#5A3820');
    g.fillStyle = tg; g.beginPath(); g.moveTo(-10, 0); g.quadraticCurveTo(-5, -2.5, -5, -11); g.lineTo(-4.5, -h); g.lineTo(4.5, -h); g.lineTo(5, -11); g.quadraticCurveTo(5, -2.5, 11, 0); g.quadraticCurveTo(4, -1.8, 0, 1.2); g.quadraticCurveTo(-4, -1.8, -10, 0); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,225,170,.3)'; g.fillRect(-3.4, -h + 4, 1.8, h - 10);
    g.fillStyle = 'rgba(40,20,10,.35)'; g.fillRect(1.5, -h + 6, 1.2, h - 12);
  }
  function pineTier(g, ty, w, h, L, seed, snow) {
    const zig = (s, dy) => {
      g.beginPath(); g.moveTo(0, ty - h * s + dy);
      const n = 7; for (let i = 0; i <= n; i++) { const px = w * s * (i / n * 2 - 1), py = ty + dy + (i % 2 ? -3.2 : 1.8) * s + (hs(seed, i, 2) - 0.5) * 1.6; g.lineTo(px, py); }
      g.closePath();
    };
    g.fillStyle = darken(L[0], 0.35); zig(1, 0); g.fill();
    const gr = g.createLinearGradient(-w, 0, w, 0); gr.addColorStop(0, L[1]); gr.addColorStop(0.55, L[0]); gr.addColorStop(1, darken(L[0], 0.3));
    g.fillStyle = gr; zig(0.86, -2.5); g.fill();
    g.fillStyle = L[2]; g.beginPath(); g.moveTo(-1, ty - h * 0.86 + 1); g.lineTo(-w * 0.55, ty - 3); g.lineTo(-w * 0.15, ty - h * 0.3); g.closePath(); g.fill();
    if (snow) { g.fillStyle = '#F4FAFF'; g.beginPath(); g.moveTo(0, ty - h); g.lineTo(w * 0.5, ty - h * 0.45); g.quadraticCurveTo(0, ty - h * 0.6, -w * 0.5, ty - h * 0.45); g.closePath(); g.fill(); }
  }
  function tree(ctx, x, y, kind, r, c, opts = {}) {
    if (VIEW && !opts.now) { QUEUE.push([y, () => tree(ctx, x, y, kind, r, c, { now: true })]); return; }
    const k = LEAF[kind] ? kind : 'oak', v = Math.floor(hs(r, c, 2) * 3), SC = [0.98, 1.08, 1.16][v], L = LEAF[k];
    const s = sprite3('t3' + k + v, 110, 132, (g) => {
      g.translate(55, 122); g.scale(SC, SC);
      if (k === 'dead') {
        trunk(g, 50);
        g.strokeStyle = '#5A4636'; g.lineWidth = 4; g.lineCap = 'round';
        g.beginPath(); g.moveTo(0, -30); g.lineTo(-16, -46); g.moveTo(0, -40); g.lineTo(15, -58); g.moveTo(0, -50); g.lineTo(-8, -64); g.moveTo(-10, -40); g.lineTo(-20, -42); g.stroke();
        return;
      }
      if (k === 'pine' || k === 'snow') {
        trunk(g, 26);
        for (let i = 0; i < 4; i++) pineTier(g, -20 - i * 17, 30 - i * 6.5, 30 - i * 2, L, v * 10 + i, k === 'snow');
        return;
      }
      if (k === 'big' || k === 'plat') {
        trunk(g, 40);
        [[-15, -48, 20, 16, 1], [15, -50, 20, 16, 2], [0, -40, 24, 14, 3], [-7, -66, 21, 17, 4], [10, -68, 18, 15, 5], [0, -82, 15, 12, 6]].forEach(([cx, cy, rx, ry, sd]) => clump(g, cx, cy, rx, ry, L, v * 20 + sd, 10));
        return;
      }
      trunk(g, 34);
      [[-38, 35, 20], [-58, 30, 19], [-77, 22, 16], [-90, 11, 9]].forEach(([cy, rx, ry], i) => clump(g, 0, cy, rx, ry, L, v * 10 + i, 12 - i * 2));
    }, { under: (g) => { g.translate(55, 122); g.scale(SC, SC); g.fillStyle = 'rgba(10,30,20,.32)'; g.beginPath(); g.ellipse(10, 0.5, k === 'pine' || k === 'snow' ? 24 : 30, 8, -0.08, 0, 7); g.fill(); }, lc: darken(L[0], 0.7), lw: 1.5 });
    blit(ctx, s, x, y, -35, -84);
  }
  function bush(ctx, x, y, col = '#3C9B55') {
    const s = sprite3('b3' + col, 52, 48, (g) => clump(g, 26, 27, 20, 15, [darken(col, 0.12), col, lighten(col, 0.32)], 3, 10),
      { under: (g) => { g.fillStyle = 'rgba(10,30,20,.3)'; g.beginPath(); g.ellipse(29, 41, 21, 5, 0, 0, 7); g.fill(); }, lc: darken(col, 0.68) });
    blit(ctx, s, x, y, -6, -6);
  }

  /* ── Personnage « chibi » façon DS : grosse tête, ombrage, contour sombre. Mis en cache par tenue et pose.
        look = {shirt, hair, skin, pants, cap, bag, scarf} ; facing : 0 de dos · 1 de face · 2 gauche · 3 droite ; step : 0/1 */
  function chibi(g, L, facing, step) {
    // step : 0 debout, 1 jambe gauche levée, 2 jambe droite levée (on alterne d'une case à l'autre)
    const bob = step ? -1.2 : 0, lL = step === 1 ? 2.2 : 0, lR = step === 2 ? 2.2 : 0;
    const pg = g.createLinearGradient(-7, 0, 7, 0); pg.addColorStop(0, lighten(L.pants, 0.18)); pg.addColorStop(1, darken(L.pants, 0.3));
    g.fillStyle = pg; rr(g, -6.4, -10 + bob, 5.6, 9.5 - lL, 2); g.fill(); rr(g, 0.8, -10 + bob, 5.6, 9.5 - lR, 2); g.fill();
    g.fillStyle = '#3A3442'; rr(g, -7.2, -3.6 + bob - lL, 7, 4.2, 2); g.fill(); rr(g, 0.2, -3.6 + bob - lR, 7, 4.2, 2); g.fill();
    g.fillStyle = '#EDE6DA'; g.fillRect(-6.6, -1.2 + bob - lL, 5.8, 1.3); g.fillRect(0.8, -1.2 + bob - lR, 5.8, 1.3);
    // buste
    const ty = -21.5 + bob;
    if (facing === 0 && L.bag) { g.fillStyle = darken(L.bag, 0.2); rr(g, -7.5, ty + 0.5, 15, 12.5, 4); g.fill(); }
    const sg = g.createLinearGradient(-9, ty, 9, ty + 14); sg.addColorStop(0, lighten(L.shirt, 0.22)); sg.addColorStop(0.55, L.shirt); sg.addColorStop(1, darken(L.shirt, 0.28));
    g.fillStyle = sg; rr(g, -8.8, ty, 17.6, 13.5, 5); g.fill();
    g.fillStyle = darken(L.pants, 0.15); g.fillRect(-8, ty + 11, 16, 2.6);
    if (L.scarf) { g.fillStyle = L.scarf; rr(g, -8.2, ty - 0.3, 16.4, 4.4, 2.2); g.fill(); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(-8, ty + 3, 16, 1.1); }
    if (facing === 0 && L.bag) {
      const bg = g.createLinearGradient(-6, ty, 6, ty + 12); bg.addColorStop(0, lighten(L.bag, 0.2)); bg.addColorStop(1, darken(L.bag, 0.2));
      g.fillStyle = bg; rr(g, -6.2, ty + 2, 12.4, 10.5, 3.5); g.fill(); g.fillStyle = '#F5CF4A'; g.fillRect(-1.2, ty + 6, 2.4, 2.2);
      g.fillStyle = 'rgba(255,255,255,.3)'; rr(g, -4.6, ty + 3.4, 3.2, 6, 1.6); g.fill();
    } else if (L.bag && facing === 1) { g.fillStyle = L.bag; g.fillRect(-6.5, ty + 0.5, 2, 9); g.fillRect(4.5, ty + 0.5, 2, 9); }
    // bras
    const sl = darken(L.shirt, 0.12);
    g.fillStyle = sl; rr(g, -12.2, ty + 1, 4.6, 7.5, 2.2); g.fill(); rr(g, 7.6, ty + 1, 4.6, 7.5, 2.2); g.fill();
    g.fillStyle = L.skin; g.beginPath(); g.arc(-10, ty + 9.4 + (step === 2 ? -1.6 : step ? 1.2 : 0), 2.7, 0, 7); g.arc(10, ty + 9.4 + (step === 1 ? -1.6 : step ? 1.2 : 0), 2.7, 0, 7); g.fill();
    // tête
    const hy = ty - 7.5, hg = g.createRadialGradient(-3.5, hy - 3.5, 1, 0, hy, 11.5);
    hg.addColorStop(0, lighten(L.skin, 0.3)); hg.addColorStop(0.6, L.skin); hg.addColorStop(1, darken(L.skin, 0.22));
    g.fillStyle = hg; g.beginPath(); g.arc(0, hy, 10.6, 0, 7); g.fill();
    const hair = (fn) => { const gr = g.createLinearGradient(-8, hy - 12, 8, hy + 6); gr.addColorStop(0, lighten(L.hair, 0.28)); gr.addColorStop(0.5, L.hair); gr.addColorStop(1, darken(L.hair, 0.3)); g.fillStyle = gr; fn(); };
    if (facing === 0) {
      hair(() => { g.beginPath(); g.arc(0, hy - 0.4, 11, 0, 7); g.fill(); });
      g.fillStyle = darken(L.hair, 0.3); g.beginPath(); g.moveTo(-7, hy + 7); g.lineTo(-3, hy + 10.5); g.lineTo(0, hy + 7.5); g.lineTo(3, hy + 10.5); g.lineTo(7, hy + 7); g.closePath(); g.fill();
    } else {
      hair(() => {
        g.beginPath(); g.arc(0, hy - 1.6, 11, Math.PI * 0.93, Math.PI * 2.07); g.fill();
        if (facing === 1) {
          g.beginPath(); g.moveTo(-10.6, hy - 2); for (let i = 0; i <= 6; i++) g.lineTo(-10.6 + i * 3.53, hy - 2 + (i % 2 ? 4.2 : 0)); g.lineTo(10.6, hy - 6); g.lineTo(-10.6, hy - 6); g.closePath(); g.fill();
          g.fillRect(-10.8, hy - 3, 3.6, 9); g.fillRect(7.2, hy - 3, 3.6, 9);
        } else {
          const bx = facing === 2 ? 4.8 : -4.8;
          g.beginPath(); g.arc(bx, hy + 1, 7, 0, 7); g.fill();
          g.beginPath(); g.moveTo(-bx * 1.9, hy - 3); g.lineTo(-bx * 1.4, hy + 1.5); g.lineTo(-bx * 0.8, hy - 3.5); g.closePath(); g.fill();
        }
      });
      // yeux brillants
      const ex = facing === 1 ? [-3.9, 3.9] : facing === 2 ? [-5.2] : [5.2];
      g.fillStyle = '#1A1522'; g.beginPath(); ex.forEach((e) => g.ellipse(e, hy + 2, 1.55, 2.4, 0, 0, 7)); g.fill();
      g.fillStyle = '#FFFFFF'; g.beginPath(); ex.forEach((e) => g.arc(e - 0.5, hy + 1, 0.7, 0, 7)); g.fill();
      if (facing === 1) {
        g.fillStyle = 'rgba(255,124,134,.45)'; g.beginPath(); g.ellipse(-6.8, hy + 5.2, 2.4, 1.4, 0, 0, 7); g.ellipse(6.8, hy + 5.2, 2.4, 1.4, 0, 0, 7); g.fill();
        g.strokeStyle = darken(L.skin, 0.5); g.lineWidth = 0.9; g.beginPath(); g.moveTo(-1.2, hy + 6.4); g.quadraticCurveTo(0, hy + 7.3, 1.2, hy + 6.4); g.stroke();
      }
    }
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(-4, hy - 7.5, 3.6, 1.6, -0.5, 0, 7); g.fill(); // reflet des cheveux
    if (L.cap) {
      const cg = g.createLinearGradient(-8, hy - 13, 8, hy); cg.addColorStop(0, lighten(L.cap, 0.3)); cg.addColorStop(1, darken(L.cap, 0.2));
      g.fillStyle = cg; g.beginPath(); g.arc(0, hy - 2.8, 11, Math.PI, 0); g.fill(); g.fillRect(-11, hy - 3.8, 22, 3);
      g.fillStyle = darken(L.cap, 0.3);
      if (facing === 1) { g.beginPath(); g.ellipse(0, hy - 1.4, 11.6, 2.8, 0, 0, Math.PI); g.fill(); }
      else if (facing >= 2) { g.beginPath(); g.ellipse(facing === 2 ? -9.5 : 9.5, hy - 1.8, 5, 2.2, 0, 0, 7); g.fill(); }
      else { g.fillRect(-4, hy - 2, 8, 1.8); }
      g.fillStyle = '#FFF6DE'; g.beginPath(); g.arc(0, hy - 13.6, 2, 0, 7); g.fill();
      if (facing === 1) { g.fillStyle = '#FFF6DE'; g.beginPath(); g.arc(0, hy - 7, 3, 0, 7); g.fill(); g.fillStyle = L.cap; g.beginPath(); g.arc(0, hy - 7, 1.6, 0, 7); g.fill(); }
      g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(-4.5, hy - 9, 3.4, 1.4, -0.4, 0, 7); g.fill();
    }
  }
  function person(ctx, x, y, look, facing = 1, step = 0) {
    const L = Object.assign({ skin: '#F2C79B', hair: '#5A3A28', shirt: '#86D19A', pants: '#35508A' }, look);
    const key = 'p3' + L.skin + L.hair + L.shirt + L.pants + (L.cap || '') + (L.bag || '') + (L.scarf || '') + facing + (step || 0);
    const s = sprite3(key, 44, 62, (g) => { g.translate(22, 56); chibi(g, L, facing, step); }, { lc: 'rgba(34,24,30,.95)', lw: 1.4 });
    ctx.save(); ctx.translate(x + 20 * U, y + 37 * U); ctx.scale(PS, PS);
    ctx.fillStyle = 'rgba(10,30,20,.32)'; ctx.beginPath(); ctx.ellipse(1.6 * U, 0.8 * U, 10.5 * U, 3.4 * U, -0.1, 0, 7); ctx.fill();
    ctx.drawImage(s.cv, -22 * U, -56 * U, 44 * U, 62 * U); ctx.restore();
  }


  /* ── Blé : tiges et épis dorés sur trois rangs, contour, balancement ── */
  function wheat(ctx, x, y, r, c, t) {
    const v = Math.floor(hs(r, c, 6) * 3);
    const s = sprite3('w3' + v, 60, 60, (g) => {
      g.translate(30, 52);
      g.fillStyle = '#8A6A2A'; scallop(g, 0, -6, 24, 8, 12, 0.3, v + 60); g.fill();
      [[-9, 7, '#B8902E', '#D9B04A'], [-4.5, 7, '#D0A43A', '#EBC860'], [0, 6, '#E2B848', '#F8E08A']].forEach(([yo, cnt, dk, lt], ri) => {
        for (let i = 0; i < cnt; i++) {
          const q = i + ri * 9, bx = -22 + (i + 0.5) * (44 / cnt) + (hs(v, q, 1) - 0.5) * 4, hh = 22 + hs(v, q, 2) * 9, lean = (hs(v, q, 3) - 0.5) * 7;
          g.strokeStyle = dk; g.lineWidth = 1.7; g.beginPath(); g.moveTo(bx, yo); g.quadraticCurveTo(bx + lean * 0.3, yo - hh * 0.6, bx + lean, yo - hh + 6); g.stroke();
          const ex = bx + lean, ey = yo - hh, eg = g.createLinearGradient(ex - 3, ey - 6, ex + 3, ey + 6); eg.addColorStop(0, lighten(lt, 0.3)); eg.addColorStop(1, dk);
          g.fillStyle = eg; g.beginPath(); g.ellipse(ex, ey, 2.8, 6.5, lean * 0.03, 0, 7); g.fill();
          g.strokeStyle = 'rgba(120,80,20,.5)'; g.lineWidth = 0.7; for (let k = -3; k <= 3; k += 2) { g.beginPath(); g.moveTo(ex - 2.4, ey + k); g.lineTo(ex, ey + k + 1.4); g.lineTo(ex + 2.4, ey + k); g.stroke(); }
          g.strokeStyle = 'rgba(255,240,180,.7)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(ex, ey - 6.5); g.lineTo(ex + lean * 0.1, ey - 11); g.stroke();
        }
      });
    }, { under: (g) => { g.translate(30, 52); g.fillStyle = 'rgba(60,40,10,.3)'; g.beginPath(); g.ellipse(3, 1, 25, 5.5, 0, 0, 7); g.fill(); }, lc: 'rgba(90,60,20,.85)', lw: 1.2 });
    const sk = Math.sin(t / 700 + c * 0.6 + r * 0.3) * 0.07;
    ctx.save(); ctx.translate(x + 20 * U, y + 38 * U); ctx.transform(1, 0, sk, 1, 0, 0); ctx.drawImage(s.cv, -30 * U, -52 * U, 60 * U, 60 * U); ctx.restore();
  }

  /* ── Sols spéciaux en volume : champ labouré, lave, glace ── */
  function crop(ctx, x, y, kind, r, c, t) {
    at(ctx, x, y, (g) => {
      g.fillStyle = '#5E4026'; g.fillRect(0, 0, 40, 40);
      for (let i = 0; i < 3; i++) {
        const yy = 4 + i * 13, rg = g.createLinearGradient(0, yy, 0, yy + 9); rg.addColorStop(0, '#9A7046'); rg.addColorStop(1, '#6A4A2C');
        g.fillStyle = rg; g.fillRect(0, yy, 40, 9); g.fillStyle = 'rgba(255,230,190,.25)'; g.fillRect(0, yy, 40, 1.4); g.fillStyle = 'rgba(30,15,5,.35)'; g.fillRect(0, yy + 9, 40, 2);
      }
    });
    const v = (r + c) % 2;
    const s = sprite3('cp' + kind + v, 48, 48, (g) => {
      for (let i = 0; i < 3; i++) {
        const px = 8 + i * 13 + (v ? 3 : 0), py = 14 + (i % 2) * 13;
        if (kind === 'crop1') {
          const og = g.createRadialGradient(px - 2, py - 2, 1, px, py, 6); og.addColorStop(0, '#FFC870'); og.addColorStop(1, '#C8641E');
          g.fillStyle = og; g.beginPath(); g.ellipse(px, py, 6, 4.6, 0, 0, 7); g.fill();
          g.strokeStyle = 'rgba(120,50,10,.5)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(px - 2, py - 4); g.quadraticCurveTo(px - 3, py, px - 2, py + 4); g.moveTo(px + 2, py - 4); g.quadraticCurveTo(px + 3, py, px + 2, py + 4); g.stroke();
          g.fillStyle = '#4E8A3A'; g.beginPath(); g.ellipse(px + 2, py - 5, 3, 1.6, -0.5, 0, 7); g.fill();
        } else clump(g, px, py, 6.5, 5.5, ['#3E8A3A', '#62B252', '#A8E07A'], i + v * 3, 7);
      }
    }, { lc: 'rgba(40,30,20,.85)', lw: 1.1 });
    blit(ctx, s, x, y, -4, -6);
  }
  function lava(ctx, x, y, t, r, c) {
    at(ctx, x, y, (g) => {
      g.fillStyle = '#F26A26'; g.fillRect(0, 0, 40, 40);
      const k = Math.sin(t / 500 + r * 1.3 + c) * 0.5 + 0.5, gr = g.createRadialGradient(10 + hs(r, c, 9) * 20, 10 + hs(r, c, 10) * 20, 1, 10 + hs(r, c, 9) * 20, 10 + hs(r, c, 10) * 20, 13);
      gr.addColorStop(0, `rgba(255,220,110,${0.55 + k * 0.4})`); gr.addColorStop(1, 'rgba(255,220,110,0)'); g.fillStyle = gr; g.fillRect(0, 0, 40, 40);
      g.fillStyle = 'rgba(60,10,5,.45)'; for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(6 + hs(r, c, i) * 28, 6 + hs(r, c, i + 4) * 28, 5, 2.4, hs(r, c, i + 8) * 3, 0, 7); g.fill(); }
      const b = (t / 900 + hs(r, c, 2)) % 1; g.fillStyle = `rgba(255,240,170,${0.8 * (1 - b)})`; g.beginPath(); g.arc(12 + hs(r, c, 3) * 16, 14 + hs(r, c, 5) * 12, 1.5 + b * 4, 0, 7); g.fill();
    });
  }
  function ice(ctx, x, y, r, c) {
    at(ctx, x, y, (g) => {
      g.fillStyle = '#BFE3F5'; g.fillRect(0, 0, 40, 40);
      g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(5 + hs(r, c, 1) * 10, 8); g.lineTo(20, 14 + hs(r, c, 2) * 6); g.lineTo(34, 10); g.stroke();
      g.strokeStyle = 'rgba(90,140,180,.45)'; g.lineWidth = 1; g.beginPath(); g.moveTo(8, 30); g.lineTo(18 + hs(r, c, 3) * 8, 24); g.lineTo(30, 34); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(26, 22, 4, 1.4, -0.6, 0, 7); g.fill();
    });
  }
  /* ── Petits décors de zone (rochers, champs, souches…) : l'ancien dessin 16 px passe en volume :
        agrandi, éclairé en haut à gauche, contour sombre, ombre au sol. sway : se balance au vent. ── */
  function deco(ctx, x, y, key, draw, sway, t, r, c) {
    const s = sprite3('d3' + key, 56, 60, (g) => {
      g.save(); g.translate(8, 16); g.scale(2.5, 2.5); draw(g); g.restore();
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop';
      const W = g.canvas.width, H = g.canvas.height, gr = g.createLinearGradient(0, 0, W, H);
      gr.addColorStop(0, 'rgba(255,250,215,.38)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(12,10,30,.38)');
      g.fillStyle = gr; g.fillRect(0, 0, W, H); g.restore();
    }, { under: (g) => { g.fillStyle = 'rgba(10,30,20,.28)'; g.beginPath(); g.ellipse(31, 55, 17, 4.5, 0, 0, 7); g.fill(); }, lc: 'rgba(28,24,32,.85)', lw: 1.3 });
    if (!sway) { blit(ctx, s, x, y, -8, -16); return; }
    const sk = Math.sin(t / 650 + c * 0.8 + r * 0.35) * 0.06;
    ctx.save(); ctx.translate(x + 20 * U, y + 56 * U); ctx.transform(1, 0, sk, 1, 0, 0); ctx.drawImage(s.cv, -28 * U, -56 * U, 56 * U, 60 * U); ctx.restore();
  }

  /* ── Bâtiments façon DS : boîtes en volume (mur de face, mur de côté selon la place à l'écran),
        toits épais, fenêtres en renfoncement, porte avec marche, contour sombre. Mis en cache. ── */
  const FACADE = {
    gym:    { roof: '#D9443F', roof2: '#A02A26', wall: '#F1E6CF', trim: '#B9C0CC', sign: '#F5CF4A', label: '★' },
    ligue:  { roof: '#7A58C0', roof2: '#4E3488', wall: '#ECE4F4', trim: '#C4BCD6', sign: '#F5CF4A', label: '♛' },
    centre: { roof: '#EE6A52', roof2: '#B8403A', wall: '#F6EFE0', trim: '#C2C8D2', sign: '#FFFFFF', label: '+' },
    dojo:   { roof: '#9A3A28', roof2: '#64180F', wall: '#E9D8B0', trim: '#7A5A3A', sign: '#F5CF4A', label: '道' },
    shop:   { roof: '#2F8C9C', roof2: '#1C5864', wall: '#F4EFE6', trim: '#B9C0CC', sign: '#F5CF4A', label: '$' },
    tower:  { roof: '#34373D', roof2: '#1E2024', wall: '#7A7E88', trim: '#5A5E68', sign: '#C4C8D0', label: 'G' },
    pension:  { roof: '#E8823A', roof2: '#B85A24', wall: '#F6EBD6', trim: '#C89A64', sign: '#FF7C86', label: '♥' },
    combat:   { roof: '#3A3E48', roof2: '#22252C', wall: '#E6E2D8', trim: '#C9A23A', sign: '#F5CF4A', label: '⚔' },
    echanges: { roof: '#4FA6D4', roof2: '#2E7AA6', wall: '#F2F4F8', trim: '#B9C4D2', sign: '#FFFFFF', label: '⇄' },
  };
  const HOUSE_ROOFS = ['#D9573F', '#4F78B8', '#6E9E48', '#9A5FA0'];
  const HOUSE_WALLS = ['#F6EFE0', '#EFDDBC', '#F2E1CC', '#E8E6DC'];

  function wallFace(g, x0, y0, w, h, col, pillar, plinth) {
    const gr = g.createLinearGradient(0, y0, 0, y0 + h); gr.addColorStop(0, darken(col, 0.06)); gr.addColorStop(0.3, lighten(col, 0.1)); gr.addColorStop(1, darken(col, 0.1));
    g.fillStyle = gr; g.fillRect(x0, y0, w, h);
    if (pillar === col) { g.fillStyle = 'rgba(90,60,30,.07)'; for (let yy = y0 + 12; yy < y0 + h - 10; yy += 6) g.fillRect(x0 + 5, yy, w - 10, 1); }
    const ao = g.createLinearGradient(0, y0, 0, y0 + 10); ao.addColorStop(0, 'rgba(30,14,30,.42)'); ao.addColorStop(1, 'rgba(30,14,30,0)'); g.fillStyle = ao; g.fillRect(x0, y0, w, 10);
    g.fillStyle = lighten(pillar, 0.25); g.fillRect(x0, y0, 5, h); g.fillStyle = darken(pillar, 0.25); g.fillRect(x0 + w - 5, y0, 5, h);
    g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(x0 + 1, y0, 1.2, h);
    g.fillStyle = plinth; g.fillRect(x0, y0 + h - 8, w, 8);
    g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(x0, y0 + h - 8, w, 1.3);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x0, y0 + h - 2, w, 2);
    if (typeof edge === 'function') edge(g, x0, y0, w, h);
  }
  function win3(g, wx, wy, ww, wh, night, frame = '#5B4330') {
    g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(wx - 3, wy + wh + 4, ww + 6, 2.5);
    g.fillStyle = frame; rr(g, wx - 2.6, wy - 2.6, ww + 5.2, wh + 5.2, 2); g.fill();
    g.fillStyle = '#263040'; g.fillRect(wx, wy, ww, wh);
    const gr = g.createLinearGradient(wx, wy, wx + ww, wy + wh); gr.addColorStop(0, night ? '#FFF2B8' : '#E2F4FF'); gr.addColorStop(0.5, night ? '#FFC870' : '#86BCE6'); gr.addColorStop(1, night ? '#E8963F' : '#4C7CB6');
    g.fillStyle = gr; g.fillRect(wx + 1.4, wy + 1.8, ww - 1.4, wh - 1.8);
    g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.moveTo(wx + 3, wy + wh); g.lineTo(wx + 8, wy + 1.8); g.lineTo(wx + 11.5, wy + 1.8); g.lineTo(wx + 6.5, wy + wh); g.fill();
    g.fillStyle = frame; g.fillRect(wx + ww / 2 - 1, wy, 2, wh); g.fillRect(wx, wy + wh / 2 - 0.8, ww, 1.6);
    g.fillStyle = '#EFE8DA'; g.fillRect(wx - 4, wy + wh + 1.6, ww + 8, 3); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(wx - 4, wy + wh + 3.9, ww + 8, 0.9);
  }
  function door3(g, dx, H, dw, dh, glass, awning) {
    g.fillStyle = '#231C2A'; rr(g, dx - 3.5, H - dh - 4, dw + 7, dh + 4, 3); g.fill();
    const dg = g.createLinearGradient(dx, H - dh, dx + dw, H);
    if (glass) { dg.addColorStop(0, '#9ED8F2'); dg.addColorStop(0.5, '#4C9FD0'); dg.addColorStop(1, '#25608E'); }
    else { dg.addColorStop(0, '#A87448'); dg.addColorStop(1, '#6A4428'); }
    g.fillStyle = dg; rr(g, dx + 0.5, H - dh - 1.5, dw - 1, dh + 1.5, 2); g.fill();
    if (glass) { g.fillStyle = '#1E4E74'; g.fillRect(dx + dw / 2 - 0.8, H - dh - 1.5, 1.6, dh + 1.5); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(dx + 3, H - dh + 1, 2.2, dh - 5); g.fillRect(dx + dw / 2 + 3, H - dh + 1, 2.2, dh - 5); }
    else { g.strokeStyle = 'rgba(60,30,10,.45)'; g.lineWidth = 1; g.strokeRect(dx + 4, H - dh + 3, dw - 8, dh * 0.38); g.strokeRect(dx + 4, H - dh * 0.5, dw - 8, dh * 0.38); g.fillStyle = '#FFE27A'; g.beginPath(); g.arc(dx + dw - 5, H - dh * 0.45, 1.7, 0, 7); g.fill(); }
    if (awning) {
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(dx - 5, H - dh - 4, dw + 10, 3);
      g.fillStyle = awning; g.beginPath(); g.moveTo(dx - 7, H - dh - 4); g.lineTo(dx + dw + 7, H - dh - 4); g.lineTo(dx + dw + 4, H - dh - 11); g.lineTo(dx - 4, H - dh - 11); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(dx - 4, H - dh - 11, dw + 8, 1.4);
    }
    g.fillStyle = '#D8D2C4'; g.fillRect(dx - 6, H - 1.5, dw + 12, 4.5); g.fillStyle = '#F2EEE4'; g.fillRect(dx - 6, H - 1.5, dw + 12, 1.3); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(dx - 6, H + 3, dw + 12, 1.4);
  }

  /* ── Places pavées et leurs objets (parc, marché) ── */
  function plaza(ctx, x, y, r, c) {
    const v = (r * 7 + c * 3) % 4;
    const s = sprite('pz' + v, 40, 40, (g) => {
      g.fillStyle = '#B8B0A0'; g.fillRect(0, 0, 40, 40);
      [[1, 1, 18, 18], [21, 1, 18, 18], [1, 21, 18, 18], [21, 21, 18, 18]].forEach(([sx, sy, w, h], i) => {
        const k = hs(v, i, 3); g.fillStyle = mix('#DDD6C6', '#CFC6B2', k); rr(g, sx, sy, w, h, 2.5); g.fill();
        g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(sx + 2, sy + 1.4, w - 4, 1.2); g.fillStyle = 'rgba(80,60,40,.12)'; g.fillRect(sx + 2, sy + h - 2, w - 4, 1.2);
      });
    });
    blit(ctx, s, x, y);
  }
  function prop(ctx, x, y, kind, t = 0, c = 0) {
    if (kind === 'mill' || kind === 'wheel' || kind === 'lighthouse') return landmark(ctx, x, y, kind, t);
    if (kind === 'dock') {
      const s = sprite3('dock', 64, 64, (g) => {
        g.translate(12, 12);
        g.fillStyle = '#5A3E26'; [[2, 34], [36, 34], [2, 2], [36, 2]].forEach(([a, b]) => g.fillRect(a, b, 3, 8));
        for (let i = 0; i < 5; i++) { const gr = g.createLinearGradient(0, i * 8, 0, i * 8 + 7); gr.addColorStop(0, '#C89A64'); gr.addColorStop(1, '#9A6E44'); g.fillStyle = gr; g.fillRect(0, i * 8, 40, 6.8); }
        g.fillStyle = '#F2F0E8'; g.beginPath(); g.moveTo(30, 6); g.lineTo(52, 6); g.lineTo(48, 18); g.lineTo(32, 18); g.closePath(); g.fill(); // petit bateau
        g.fillStyle = '#E0403A'; g.fillRect(31, 12, 19, 2.5); g.fillStyle = '#5A3E26'; g.fillRect(40, -10, 1.6, 16); g.fillStyle = '#FFFDF6'; g.beginPath(); g.moveTo(41.6, -10); g.lineTo(50, 2); g.lineTo(41.6, 2); g.closePath(); g.fill();
      }, { lc: 'rgba(40,30,30,.85)', lw: 1.3 });
      blit(ctx, s, x, y, -12, -12); return;
    }
    if (kind === 'cavemouth' || kind === 'exitlight') {
      const s = sprite3(kind, 72, 72, (g) => {
        g.translate(16, 24);
        if (kind === 'cavemouth') {
          g.fillStyle = '#7A7268'; g.beginPath(); g.ellipse(20, 22, 26, 22, 0, Math.PI, 0); g.lineTo(46, 40); g.lineTo(-6, 40); g.closePath(); g.fill();
          g.fillStyle = '#9A9286'; g.beginPath(); g.ellipse(14, 6, 10, 6, -0.4, 0, 7); g.fill(); g.beginPath(); g.ellipse(32, 10, 8, 5, 0.3, 0, 7); g.fill();
          g.fillStyle = '#0E0A14'; g.beginPath(); g.ellipse(20, 30, 13, 14, 0, Math.PI, 0); g.lineTo(33, 40); g.lineTo(7, 40); g.closePath(); g.fill();
          g.fillStyle = 'rgba(255,200,120,.25)'; g.beginPath(); g.ellipse(20, 36, 7, 3, 0, 0, 7); g.fill();
        } else {
          g.fillStyle = 'rgba(255,240,200,.35)'; g.beginPath(); g.moveTo(8, -24); g.lineTo(32, -24); g.lineTo(40, 40); g.lineTo(0, 40); g.closePath(); g.fill();
          g.fillStyle = '#8A6440'; g.fillRect(10, -10, 3, 50); g.fillRect(27, -10, 3, 50); for (let k = -6; k < 40; k += 8) g.fillRect(10, k, 20, 2.6);
        }
      }, { lc: 'rgba(30,24,30,.85)', lw: 1.3 });
      blit(ctx, s, x, y, -16, -24); return;
    }
    if (kind === 'chest' || kind === 'chestOpen') {
      const s = sprite3(kind, 48, 48, (g) => {
        g.translate(4, 8);
        g.fillStyle = '#8A5A2E'; g.fillRect(6, 16, 28, 16); g.fillStyle = '#F5CF4A'; g.fillRect(6, 22, 28, 2.4); g.fillRect(18, 16, 4, 16);
        if (kind === 'chest') { g.fillStyle = '#A8703A'; g.beginPath(); g.moveTo(6, 16); g.quadraticCurveTo(20, 4, 34, 16); g.closePath(); g.fill(); g.fillStyle = '#F5CF4A'; g.fillRect(18, 8, 4, 8); g.fillStyle = '#2A2230'; g.fillRect(19, 18, 2, 3); }
        else { g.fillStyle = '#6A4424'; g.fillRect(6, 4, 28, 10); g.fillStyle = '#FFE27A'; g.beginPath(); g.ellipse(20, 17, 10, 3, 0, 0, 7); g.fill(); }
      }, { under: (g) => { g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(26, 41, 16, 4, 0, 0, 7); g.fill(); }, lc: 'rgba(30,20,10,.9)', lw: 1.3 });
      blit(ctx, s, x, y, -4, -8);
      if (kind === 'chest') at(ctx, x, y, (g) => { const k = (Math.sin(t / 300) + 1) / 2; g.fillStyle = `rgba(255,240,150,${0.3 + k * 0.5})`; g.fillRect(30 + k * 2, 0, 2, 6); g.fillRect(27 + k * 2, 3, 8, 2); });
      return;
    }
    if (kind === 'bridge') {
      const s = sprite('br', 40, 40, (g) => {
        g.fillStyle = '#5A3E26'; g.fillRect(4, 0, 32, 40);
        for (let i = 0; i < 5; i++) { const gr = g.createLinearGradient(0, i * 8, 0, i * 8 + 7); gr.addColorStop(0, '#C89A64'); gr.addColorStop(1, '#9A6E44'); g.fillStyle = gr; g.fillRect(5, i * 8 + 0.6, 30, 6.6); g.fillStyle = 'rgba(255,240,210,.35)'; g.fillRect(5, i * 8 + 0.6, 30, 1); g.fillStyle = '#4A3020'; g.fillRect(9, i * 8 + 3, 1.4, 1.4); g.fillRect(30, i * 8 + 3, 1.4, 1.4); }
        g.fillStyle = '#6A4A2E'; g.fillRect(2, 0, 3, 40); g.fillRect(35, 0, 3, 40); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(38, 0, 2, 40);
      });
      blit(ctx, s, x, y); return;
    }
    if (kind === 'shell') {
      const s = sprite3('sh' + (c % 2), 40, 40, (g) => { g.fillStyle = c % 2 ? '#FFD6C8' : '#FFF2D8'; g.beginPath(); g.moveTo(14, 30); g.quadraticCurveTo(20, 18, 26, 30); g.closePath(); g.fill(); g.strokeStyle = 'rgba(160,100,80,.5)'; g.lineWidth = 0.8; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(20, 21); g.lineTo(20 + i * 2.6, 30); g.stroke(); } }, { lc: 'rgba(120,80,60,.7)', lw: 1 });
      blit(ctx, s, x, y); return;
    }
    if (kind === 'palm' || kind === 'parasol') {
      const s = sprite3('pl' + kind + (c % 2), 80, 104, (g) => {
        g.translate(40, 92);
        if (kind === 'palm') {
          const lean = c % 2 ? 1 : -1;
          for (let i = 0; i < 9; i++) { const yy = -i * 7.5, xx = lean * (i * i) * 0.18; g.fillStyle = i % 2 ? '#A8784A' : '#8A5E3A'; g.beginPath(); g.ellipse(xx, yy - 3, 4.2 - i * 0.12, 4.4, 0, 0, 7); g.fill(); }
          const tx = lean * 64 * 0.18, ty = -66;
          [[-1, -0.35], [1, -0.35], [-1, 0.35], [1, 0.35], [0, -1], [-0.6, 0.8], [0.6, 0.8]].forEach(([dx, dy], i) => {
            g.fillStyle = i % 2 ? '#3E9A48' : '#2E8A3E';
            g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(tx + dx * 16, ty + dy * 10 - 10, tx + dx * 28, ty + dy * 18 + 6); g.quadraticCurveTo(tx + dx * 14, ty + dy * 8, tx, ty + 2); g.fill();
          });
          g.fillStyle = '#7A4A2A'; [[-3, 2], [3, 1], [0, 4]].forEach(([a, b]) => { g.beginPath(); g.arc(tx + a, ty + b, 2.6, 0, 7); g.fill(); });
        } else {
          g.fillStyle = '#F2F0E8'; g.fillRect(-1.2, -44, 2.4, 44);
          for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#FFFDF6' : '#E0403A'; g.beginPath(); g.moveTo(0, -52); g.arc(0, -40, 24, Math.PI + i * Math.PI / 8, Math.PI + (i + 1) * Math.PI / 8); g.closePath(); g.fill(); }
          g.fillStyle = '#5BB3D6'; g.fillRect(-26, -4, 22, 9); g.fillStyle = '#FFFDF6'; for (let i = 0; i < 3; i++) g.fillRect(-26 + i * 8, -4, 3, 9);
        }
      }, { under: (g) => { g.translate(40, 92); g.fillStyle = 'rgba(10,30,20,.25)'; g.beginPath(); g.ellipse(8, 0, kind === 'palm' ? 24 : 20, 6, 0, 0, 7); g.fill(); }, lc: 'rgba(40,30,30,.85)', lw: 1.3 });
      blit(ctx, s, x, y, -20, -54); return;
    }
    if (kind === 'fountain') {
      const s = sprite3('pf', 96, 100, (g) => {
        g.translate(48, 52);
        g.fillStyle = '#9A958A'; g.beginPath(); g.ellipse(0, 6, 38, 26, 0, 0, 7); g.fill();               // rebord (face)
        g.fillStyle = '#E2DCCD'; g.beginPath(); g.ellipse(0, 0, 38, 26, 0, 0, 7); g.fill();               // rebord (dessus)
        g.fillStyle = '#3E8AC8'; g.beginPath(); g.ellipse(0, 1, 31, 20, 0, 0, 7); g.fill();               // eau
        g.fillStyle = '#5FA8DE'; g.beginPath(); g.ellipse(-4, -2, 24, 14, 0, 0, 7); g.fill();
        g.fillStyle = '#CFC8B8'; g.fillRect(-5, -24, 10, 22); g.fillStyle = '#E8E2D4'; g.beginPath(); g.ellipse(0, -24, 12, 6, 0, 0, 7); g.fill(); // colonne + vasque
        g.fillStyle = '#5FA8DE'; g.beginPath(); g.ellipse(0, -25, 9, 3.6, 0, 0, 7); g.fill();
      }, { under: (g) => { g.translate(48, 52); g.fillStyle = 'rgba(10,30,20,.25)'; g.beginPath(); g.ellipse(8, 12, 40, 24, 0, 0, 7); g.fill(); }, lc: 'rgba(40,34,48,.85)' });
      blit(ctx, s, x, y, -8, -12);
      at(ctx, x, y, (g) => { // jets et reflets animés
        g.translate(40, 40);
        g.strokeStyle = 'rgba(220,245,255,.9)'; g.lineWidth = 1.6; g.lineCap = 'round';
        for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.45, k = (t / 700 + i * 0.2) % 1; g.globalAlpha = 1 - k; g.beginPath(); g.moveTo(0, -36); g.quadraticCurveTo(Math.cos(a) * 14, -44, Math.cos(a) * (10 + k * 12), -30 + k * 14); g.stroke(); }
        g.globalAlpha = 1; g.fillStyle = 'rgba(255,255,255,.55)';
        for (let i = 0; i < 3; i++) { const k = (t / 1500 + i / 3) % 1; g.globalAlpha = 1 - k; g.beginPath(); g.ellipse(0, 2, 8 + k * 20, 4 + k * 12, 0, 0, 7); g.lineWidth = 1; g.strokeStyle = 'rgba(255,255,255,.6)'; g.stroke(); }
        g.globalAlpha = 1;
      });
      return;
    }
    const s = sprite3('pp' + kind + (kind === 'stall' ? c % 3 : ''), 48, 56, (g) => {
      g.translate(4, 16);
      if (kind === 'bench') {
        g.fillStyle = '#5A4636'; g.fillRect(6, 22, 3, 10); g.fillRect(31, 22, 3, 10);
        const sg = g.createLinearGradient(0, 14, 0, 24); sg.addColorStop(0, '#C89A64'); sg.addColorStop(1, '#9A6E44'); g.fillStyle = sg; rr(g, 2, 18, 36, 6, 1.5); g.fill();
        g.fillStyle = '#B8865A'; rr(g, 3, 6, 34, 5, 1.5); g.fill(); rr(g, 3, 12, 34, 4, 1.5); g.fill();
        g.fillStyle = '#5A4636'; g.fillRect(5, 6, 3, 14); g.fillRect(32, 6, 3, 14);
      } else if (kind === 'bed') {
        g.fillStyle = '#8A7A66'; g.fillRect(2, 22, 36, 10); g.fillStyle = '#B8AA94'; g.fillRect(2, 18, 36, 5); g.fillStyle = '#6A4A2E'; g.fillRect(5, 19, 30, 3);
        [[9, 14, '#FF7C86'], [17, 11, '#FFE27A'], [25, 14, '#B79CFF'], [32, 12, '#FF7C86'], [13, 9, '#FFFFFF']].forEach(([fx, fy, col]) => { g.fillStyle = '#3C9B55'; g.beginPath(); g.arc(fx, fy + 5, 4, 0, 7); g.fill(); g.fillStyle = col; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(fx + Math.cos(k * 1.256) * 2.2, fy + Math.sin(k * 1.256) * 2.2, 1.7, 0, 7); g.fill(); } g.fillStyle = '#FFE27A'; g.beginPath(); g.arc(fx, fy, 1.1, 0, 7); g.fill(); });
      } else if (kind === 'stall') {
        const aw = ['#E0403A', '#2F8C9C', '#E8A23A'][c % 3];
        g.fillStyle = '#5A4636'; g.fillRect(3, -6, 2.5, 38); g.fillRect(34.5, -6, 2.5, 38);
        g.fillStyle = '#C89A64'; g.fillRect(1, 18, 38, 5); g.fillStyle = '#9A6E44'; g.fillRect(1, 23, 38, 9);
        [[6, '#F28C5B'], [15, '#86D19A'], [24, '#F5CF4A'], [32, '#E0403A']].forEach(([fx, col]) => { for (let k = 0; k < 3; k++) { g.fillStyle = col; g.beginPath(); g.arc(fx + (k % 2) * 3, 16 - Math.floor(k / 2) * 3, 2.6, 0, 7); g.fill(); } });
        for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#FFFDF6' : aw; g.fillRect(-1 + i * 8.4, -10, 8.4, 8); g.beginPath(); g.arc(3.2 + i * 8.4, -2, 4.2, 0, Math.PI); g.fill(); }
      }
    }, { under: (g) => { g.fillStyle = 'rgba(10,30,20,.25)'; g.beginPath(); g.ellipse(27, 49, 19, 4.5, 0, 0, 7); g.fill(); }, lc: 'rgba(40,30,30,.85)', lw: 1.3 });
    blit(ctx, s, x, y, -4, -16);
  }

  /* ── Repères : moulin (2 × 2), grande roue (3 × 3), phare (1 case, très haut). Les parties qui tournent sont animées. ── */
  function landmark(ctx, x, y, kind, t) {
    if (kind === 'mill') {
      const s = sprite3('lm-mill2', 168, 225, (g) => {
        g.translate(84, 215); g.scale(1.5, 1.5);
        // tour en pierre (boîte vue de 3/4) + toit conique
        const wg = g.createLinearGradient(-24, 0, 24, 0); wg.addColorStop(0, '#F2E8D6'); wg.addColorStop(1, '#C8B89C');
        g.fillStyle = wg; g.beginPath(); g.moveTo(-26, 0); g.lineTo(-20, -70); g.lineTo(20, -70); g.lineTo(26, 0); g.closePath(); g.fill();
        g.fillStyle = 'rgba(120,90,60,.18)'; for (let yy = -64; yy < 0; yy += 9) g.fillRect(-24, yy, 48, 1.2);
        g.fillStyle = '#6A4A2E'; g.fillRect(-7, -22, 14, 22); g.fillStyle = '#8A6440'; g.fillRect(-5.5, -20, 11, 20);
        g.fillStyle = '#7FB4E0'; g.fillRect(-5, -52, 10, 10); g.fillStyle = '#6A4A2E'; g.fillRect(-0.6, -52, 1.2, 10);
        const rg = g.createLinearGradient(-26, 0, 26, 0); rg.addColorStop(0, '#C8603A'); rg.addColorStop(1, '#8A3A24');
        g.fillStyle = rg; g.beginPath(); g.moveTo(-27, -68); g.lineTo(0, -102); g.lineTo(27, -68); g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.moveTo(-20, -70); g.lineTo(0, -98); g.lineTo(-8, -70); g.closePath(); g.fill();
      }, { under: (g) => { g.translate(84, 215); g.scale(1.5, 1.5); g.fillStyle = 'rgba(10,30,20,.28)'; g.beginPath(); g.ellipse(12, 2, 36, 9, 0, 0, 7); g.fill(); }, lc: 'rgba(40,30,30,.85)', lw: 1.6 });
      blit(ctx, s, x, y, -44, -137);
      at(ctx, x, y, (g) => { // ailes qui tournent
        g.translate(40, -75); g.scale(1.5, 1.5); const a = t / 1400;
        for (let i = 0; i < 4; i++) { g.save(); g.rotate(a + i * Math.PI / 2); g.fillStyle = '#3A2A1E'; g.fillRect(-1.6, 0, 3.2, 38); g.fillStyle = '#C8503A'; g.fillRect(1.6, 8, 10, 29); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(1.6, 8, 3, 29); g.strokeStyle = '#2A1E16'; g.lineWidth = 1.3; g.strokeRect(1.6, 8, 10, 29); g.lineWidth = 0.8; for (let k = 13; k < 37; k += 5) { g.beginPath(); g.moveTo(1.6, k); g.lineTo(11.6, k); g.stroke(); } g.restore(); }
        g.fillStyle = '#3A2A1E'; g.beginPath(); g.arc(0, 0, 3.4, 0, 7); g.fill();
      });
      return;
    }
    if (kind === 'lighthouse') {
      const s = sprite3('lm-lh', 64, 170, (g) => {
        g.translate(32, 160);
        for (let i = 0; i < 6; i++) { const y0 = -i * 20, w0 = 15 - i * 1.3, w1 = 15 - (i + 1) * 1.3; g.fillStyle = i % 2 ? '#E0403A' : '#FFFDF6'; g.beginPath(); g.moveTo(-w0, y0); g.lineTo(-w1, y0 - 20); g.lineTo(w1, y0 - 20); g.lineTo(w0, y0); g.closePath(); g.fill(); }
        g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.moveTo(4, 0); g.lineTo(3, -120); g.lineTo(7.4, -120); g.lineTo(15, 0); g.closePath(); g.fill();
        g.fillStyle = '#2A2D33'; g.fillRect(-11, -124, 22, 4); g.fillStyle = '#FFF1A0'; g.fillRect(-7, -138, 14, 14); g.strokeStyle = '#2A2D33'; g.lineWidth = 1.2; g.strokeRect(-7, -138, 14, 14);
        g.fillStyle = '#E0403A'; g.beginPath(); g.moveTo(-10, -138); g.lineTo(0, -150); g.lineTo(10, -138); g.closePath(); g.fill();
        g.fillStyle = '#5A3E26'; g.fillRect(-4, -14, 8, 14);
      }, { under: (g) => { g.translate(32, 160); g.fillStyle = 'rgba(10,30,20,.28)'; g.beginPath(); g.ellipse(10, 2, 22, 6, 0, 0, 7); g.fill(); }, lc: 'rgba(40,30,30,.85)', lw: 1.4 });
      blit(ctx, s, x, y, -12, -122);
      at(ctx, x, y, (g) => { const k = (Math.sin(t / 500) + 1) / 2; g.fillStyle = `rgba(255,240,160,${0.25 + k * 0.35})`; g.beginPath(); g.arc(20, -100, 14 + k * 4, 0, 7); g.fill(); });
      return;
    }
    // grande roue
    const s = sprite3('lm-wh2', 190, 205, (g) => {
      g.translate(95, 195); g.scale(1.35, 1.35);
      g.fillStyle = '#9AA0AA'; g.beginPath(); g.moveTo(-34, 0); g.lineTo(0, -70); g.lineTo(34, 0); g.lineTo(28, 0); g.lineTo(0, -58); g.lineTo(-28, 0); g.closePath(); g.fill();
      g.fillStyle = '#5BB3D6'; g.fillRect(-14, -8, 28, 8); g.fillStyle = '#FFFDF6'; g.fillRect(-10, -6, 6, 4); g.fillRect(4, -6, 6, 4);
    }, { under: (g) => { g.translate(95, 195); g.scale(1.35, 1.35); g.fillStyle = 'rgba(10,30,20,.28)'; g.beginPath(); g.ellipse(12, 2, 46, 9, 0, 0, 7); g.fill(); }, lc: 'rgba(40,30,30,.85)', lw: 1.5 });
    blit(ctx, s, x, y, -35, -77);
    at(ctx, x, y, (g) => {
      g.translate(60, 24); const a = t / 4000, R = 70;
      g.strokeStyle = '#2A2230'; g.lineWidth = 3.2; g.beginPath(); g.arc(0, 0, R, 0, 7); g.stroke();
      g.strokeStyle = '#E0403A'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, R, 0, 7); g.stroke();
      g.strokeStyle = 'rgba(42,34,48,.8)'; g.lineWidth = 1;
      for (let i = 0; i < 8; i++) { const q = a + i * Math.PI / 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(q) * R, Math.sin(q) * R); g.stroke(); }
      for (let i = 0; i < 8; i++) { const q = a + i * Math.PI / 4, gx = Math.cos(q) * R, gy = Math.sin(q) * R; g.fillStyle = ['#F5CF4A', '#5BB3D6', '#86D19A', '#FF7C86'][i % 4]; g.strokeStyle = '#2A2230'; g.lineWidth = 1; rr(g, gx - 6, gy, 12, 10, 3); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(gx - 4, gy + 2, 3, 4); }
      g.fillStyle = '#2A2230'; g.beginPath(); g.arc(0, 0, 4, 0, 7); g.fill();
    });
  }
  /* ── Bâtiments : des boîtes vues de 3/4 dessus, comme dans les Pokémon DS.
        L'emprise au sol (W × H) est le dessus du bâtiment remonté de sa hauteur Hw ;
        la façade (hauteur Hw) occupe le bas de l'emprise. Aucune face de côté, aucun angle de fuite :
        tout est cohérent avec la caméra. ── */
  const ROOFH = { house: 46, pension: 50, immeuble: 72, dojo: 48, tower: 124, combat: 64 };
  const EDGE = 'rgba(34,26,44,.55)';
  const edge = (g, x, y, w, h) => { g.strokeStyle = EDGE; g.lineWidth = 0.9; g.strokeRect(x + 0.45, y + 0.45, w - 0.9, h - 0.9); };
  // toit à deux pans : faîtage horizontal, grand pan avant (éclairé), petit pan arrière (dans l'ombre)
  function gableRoof(g, W, H, Hw, col, opts = {}) {
    const x0 = -6, x1 = W + 6, ye = H - Hw + 7, yb = -Hw - 3, yr = opts.ridge ? yb + (ye - yb) * opts.ridge : (ye + yb) / 2 - 9;
    if (opts.trim) { g.fillStyle = opts.trim; g.fillRect(x0 - 3, yb - 3, x1 - x0 + 6, ye - yb + 8); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x0 - 3, yb - 3, x1 - x0 + 6, 1.4); }
    // pan arrière
    g.fillStyle = darken(col, 0.38); g.fillRect(x0 + 2, yb, x1 - x0 - 4, yr - yb + 1);
    g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x0 + 2, yb, x1 - x0 - 4, 1.4);
    // pan avant
    const fg = g.createLinearGradient(0, yr, 0, ye); fg.addColorStop(0, lighten(col, 0.3)); fg.addColorStop(1, darken(col, 0.05));
    g.fillStyle = fg; g.fillRect(x0, yr, x1 - x0, ye - yr);
    g.save(); g.beginPath(); g.rect(x0, yr, x1 - x0, ye - yr); g.clip();
    const rows = Math.max(3, Math.round((ye - yr) / 9));
    for (let i = 0; i < rows; i++) {
      const yy = yr + 3 + (i + 1) * (ye - yr - 3) / rows;
      g.fillStyle = darken(col, 0.32); g.globalAlpha = 0.55; g.fillRect(x0, yy - 1.2, x1 - x0, 1.2); g.globalAlpha = 1;
      if (opts.panels) for (let cx = x0 + 14; cx < x1 - 6; cx += 14) { g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(cx, yr, 1.2, ye - yr); g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(cx + 1.2, yr, 1, ye - yr); }
      else if (!opts.flatTiles) for (let cx = x0 + (i % 2) * 5; cx < x1; cx += 10) { g.fillStyle = darken(col, 0.28); g.globalAlpha = 0.4; g.fillRect(cx, yy - (ye - yr) / rows + 1, 1, (ye - yr) / rows - 2); g.globalAlpha = 1; }
    }
    g.restore();
    edge(g, x0, yr, x1 - x0, ye - yr); edge(g, x0 + 2, yb, x1 - x0 - 4, yr - yb + 1);
    // faîtage
    g.fillStyle = lighten(col, 0.45); g.fillRect(x0 + 1, yr - 2, x1 - x0 - 2, 3.2);
    g.fillStyle = darken(col, 0.45); g.fillRect(x0 + 1, yr + 1.2, x1 - x0 - 2, 0.9);
    // avant-toit (épaisseur) et son ombre sur la façade
    g.fillStyle = darken(col, 0.42); g.fillRect(x0, ye, x1 - x0, 5); edge(g, x0, ye, x1 - x0, 5);
    g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(x0, ye, x1 - x0, 1.1);
    const sh = g.createLinearGradient(0, ye + 5, 0, ye + 13); sh.addColorStop(0, 'rgba(20,10,25,.38)'); sh.addColorStop(1, 'rgba(20,10,25,0)'); g.fillStyle = sh; g.fillRect(3, ye + 5, W - 6, 8);
    g.__ye = ye; g.__yr = yr;
    if (opts.chimney) {
      const cx = W - 34, top = yr - 16;
      g.fillStyle = '#C98A6E'; g.fillRect(cx, top, 11, 4);                      // dessus
      g.fillStyle = '#2A1A1A'; g.fillRect(cx + 2, top + 0.8, 7, 2.2);
      const cg = g.createLinearGradient(cx, 0, cx + 11, 0); cg.addColorStop(0, '#B07058'); cg.addColorStop(1, '#8A5040'); g.fillStyle = cg; g.fillRect(cx, top + 4, 11, 13); // face
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(cx - 1, top + 17, 13, 2);
    }
    if (opts.upturn) { // dojo : bouts de toit relevés
      g.fillStyle = darken(col, 0.42);
      g.beginPath(); g.moveTo(x0 - 6, ye - 6); g.quadraticCurveTo(x0 - 2, ye + 4, x0 + 8, ye + 5); g.lineTo(x0 + 8, ye); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(x1 + 6, ye - 6); g.quadraticCurveTo(x1 + 2, ye + 4, x1 - 8, ye + 5); g.lineTo(x1 - 8, ye); g.closePath(); g.fill();
    }
  }
  // toit-terrasse : rebord (dessus clair + face avant), surface du toit, petits équipements
  function flatTop(g, W, H, Hw, surf, rim, opts = {}) {
    const x0 = -3, x1 = W + 3, yt = -Hw - 2, yf = H - Hw;
    g.fillStyle = lighten(rim, 0.15); g.fillRect(x0, yt, x1 - x0, yf - yt + 2);                  // rebord vu de dessus
    const sg = g.createLinearGradient(0, yt, 0, yf); sg.addColorStop(0, lighten(surf, 0.1)); sg.addColorStop(1, darken(surf, 0.06));
    g.fillStyle = sg; g.fillRect(x0 + 5, yt + 5, x1 - x0 - 10, yf - yt - 8);                     // surface
    g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x0 + 5, yt + 5, x1 - x0 - 10, 2.5);                // ombre du rebord arrière
    g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(x0 + 5, yt + 5, 2.5, yf - yt - 8);
    edge(g, x0, yt, x1 - x0, yf - yt + 2); edge(g, x0 + 5, yt + 5, x1 - x0 - 10, yf - yt - 8);
    g.fillStyle = darken(rim, 0.18); g.fillRect(x0, yf, x1 - x0, 6); edge(g, x0, yf, x1 - x0, 6);       // face avant du rebord
    g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x0, yf, x1 - x0, 1.1);
    g.fillStyle = 'rgba(20,10,25,.3)'; g.fillRect(3, yf + 6, W - 6, 4);
    if (opts.units) { // climatiseurs
      [[W * 0.18, yt + 12], [W * 0.72, yt + 16]].forEach(([ux, uy]) => { g.fillStyle = '#D8DCE2'; g.fillRect(ux, uy, 14, 6); g.fillStyle = '#9AA0AA'; g.fillRect(ux, uy + 6, 14, 6); g.fillStyle = '#6E747E'; g.beginPath(); g.arc(ux + 7, uy + 9, 2.4, 0, 7); g.fill(); });
    }
  }
  // petit volume posé sur le toit, avec emblème sur sa face avant
  function roofBlock(g, cx, yBase, bw, bd, bh, col, S, kind) {
    const x = cx - bw / 2, yTop = yBase - bd - bh;
    const tg = g.createLinearGradient(0, yTop, 0, yTop + bd); tg.addColorStop(0, lighten(col, 0.42)); tg.addColorStop(1, lighten(col, 0.18));
    g.fillStyle = tg; g.fillRect(x, yTop, bw, bd); edge(g, x, yTop, bw, bd);
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + 4, yTop + 3, bw * 0.35, 2);
    const fg = g.createLinearGradient(0, yTop + bd, 0, yBase); fg.addColorStop(0, darken(col, 0.05)); fg.addColorStop(1, darken(col, 0.35));
    g.fillStyle = fg; g.fillRect(x, yTop + bd, bw, bh); edge(g, x, yTop + bd, bw, bh);
    g.fillStyle = 'rgba(20,10,25,.35)'; g.fillRect(x, yBase, bw, 3);
    const sy = yTop + bd + bh / 2;
    if (kind === 'centre') { g.fillStyle = '#FFF6DE'; g.beginPath(); g.arc(cx, sy, Math.min(11, bh / 2 - 1), 0, 7); g.fill(); drawSlice(g, cx, sy, Math.min(9, bh / 2 - 3)); }
    else {
      const rad = Math.min(11, bh / 2 - 1);
      g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(cx, sy, rad, 0, 7); g.fill();
      g.fillStyle = '#23262B'; g.beginPath(); g.arc(cx, sy, rad - 2.4, 0, 7); g.fill();
      g.fillStyle = S.sign; g.font = '700 ' + Math.round(rad * 1.1) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(S.label, cx, sy + 0.8); g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    }
  }
  function building(g, b, W, H, night) {
    const S = FACADE[b.kind] || FACADE.centre;
    const pens = b.kind === 'pension', house = b.kind === 'house' || pens, imm = b.kind === 'immeuble', tower = b.kind === 'tower', dojo = b.kind === 'dojo';
    const pub = !house && !imm && !tower && !dojo;
    const Hw = ROOFH[b.kind] || 56;
    const roofC = pens ? S.roof : house ? HOUSE_ROOFS[b.hue % 4] : imm ? '#7C8794' : S.roof;
    const wallC = pens ? S.wall : house ? HOUSE_WALLS[b.hue % 4] : imm ? '#E6DAC2' : S.wall;
    const fy = H - Hw; // haut de la façade
    // façade
    wallFace(g, 3, fy, W - 6, Hw, wallC, house || imm ? wallC : S.trim, house || dojo ? darken(wallC, 0.32) : '#8A909C');
    if (b.kind === 'ligue') for (let i = 0; i < W - 12; i += 20) { g.fillStyle = 'rgba(110,90,160,.2)'; g.fillRect(i + 14, fy + 4, 4, Hw - 12); }
    const cols = Math.round(W / 40), doorC = house ? Math.floor(cols / 2) : (b.door ? b.door[1] - b.c0 : Math.floor(cols / 2)), dh = Math.min(30, Hw - 12);
    if (tower) {
      for (let ry = fy + 8; ry < H - 40; ry += 16) for (let cx = 10; cx < W - 16; cx += 16) win3(g, cx, ry, 8, 9, night, '#3A3E46');
    } else for (let i = 0; i < cols; i++) {
      if (i === doorC) continue;
      if (imm) { win3(g, i * 40 + 9, fy + 9, 22, 13, night); win3(g, i * 40 + 9, fy + 36, 22, 13, night); }
      else win3(g, i * 40 + 8, fy + 9, 24, pub ? 17 : 15, night, pub ? '#6A7280' : '#5B4330');
    }
    if (b.kind === 'shop') { // store rayé au-dessus des vitrines
      for (let i = 0; i < W - 6; i += 10) { g.fillStyle = (i / 10) % 2 ? '#F4EFE6' : '#2F8C9C'; g.fillRect(3 + i, fy + 1, 10, 6); g.beginPath(); g.arc(3 + i + 5, fy + 7, 5, 0, Math.PI); g.fill(); }
      g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(3, fy + 12, W - 6, 2);
    }
    door3(g, tower ? W / 2 - 13 : doorC * 40 + 7, H, 26, dh, pub || tower || imm, house ? darken(roofC, 0.1) : null);
    // dessus
    if (pens) { // enseigne de la pension au-dessus de la porte
      const ex = W / 2; g.fillStyle = '#FFFDF6'; rr(g, ex - 16, fy + 1, 32, 9, 3); g.fill(); g.strokeStyle = 'rgba(34,26,44,.6)'; g.lineWidth = 0.9; g.stroke();
      g.fillStyle = '#E0403A'; g.font = '700 7px sans-serif'; g.textAlign = 'center'; g.fillText('PENSION', ex, fy + 8); g.textAlign = 'left';
    }
    if (house) gableRoof(g, W, H, Hw, roofC, { chimney: true });
    else if (dojo) gableRoof(g, W, H, Hw, roofC, { upturn: true, flatTiles: true });
    else if (imm) flatTop(g, W, H, Hw, '#A9AFB8', '#8E949E', { units: true });
    else if (tower) {
      flatTop(g, W, H, Hw, '#4A4E57', '#2A2D33');
      g.fillStyle = '#2A2D33'; g.fillRect(W / 2 - 1, -Hw - 30, 2, 26); g.fillStyle = '#FF5A5A'; g.beginPath(); g.arc(W / 2, -Hw - 31, 2.6, 0, 7); g.fill();
      roofBlock(g, W / 2, H - Hw - 2, 26, 12, 16, S.roof, S, b.kind);
    } else {
      gableRoof(g, W, H, Hw, S.roof, { trim: S.trim, panels: true, ridge: 0.26 });
      const ye = g.__ye, yr = g.__yr, bw = Math.min(62, W * 0.52);
      roofBlock(g, W / 2, ye + 6, bw, Math.max(12, (ye - yr) * 0.55), 24, lighten(S.roof, 0.05), S, b.kind);
    }
  }
  function facade(ctx, b, x, y, w, h, o) {
    const W = Math.round(w / U), H = Math.round(h / U), night = !!o.night, Hw = ROOFH[b.kind] || 56;
    const PX = 24, PY = Hw + 40;
    const key = 'f4' + b.kind + W + 'x' + H + '|' + (b.hue || 0) + (night ? 'n' : 'd') + '|' + (b.door ? b.door[1] - b.c0 : '');
    const s = sprite3(key, W + PX * 2, H + PY + 14, (g) => { g.translate(PX, PY); building(g, b, W, H, night); }, {
      under: (g) => {
        g.translate(PX, PY);
        // ombre portée vers la droite (soleil en haut à gauche) + ombre de contact
        g.fillStyle = 'rgba(10,30,20,.24)'; g.beginPath(); g.moveTo(W - 2, H - Hw * 0.15); g.lineTo(W + 16, H - Hw * 0.15 + 10); g.lineTo(W + 16, H + 7); g.lineTo(10, H + 7); g.lineTo(2, H + 1); g.closePath(); g.fill();
        g.fillStyle = 'rgba(10,20,15,.32)'; g.fillRect(-1, H - 2, W + 2, 4);
      }, lc: 'rgba(30,24,38,.92)', lw: 1.6 });
    blit(ctx, s, x, y, -PX, -PY);
    if (o.hot) at(ctx, x, y, (g) => { g.fillStyle = `rgba(255,124,134,${0.25 + (o.pulse || 0) * 0.4})`; rr(g, W / 2 - 13, H - 29, 26, 29, 2); g.fill(); });
  }

  /* ── Ambiance : voile chaud + vignette, appliqué en fin d'image ── */
  function grade(ctx, wLogic, hLogic, night) {
    if (LITE) return;
    ctx.save();
    // brume de profondeur en haut (le fond de la scène est « plus loin »)
    const hz = ctx.createLinearGradient(0, 0, 0, hLogic * 0.42); hz.addColorStop(0, night ? 'rgba(40,50,110,.26)' : 'rgba(205,232,255,.2)'); hz.addColorStop(1, 'rgba(205,232,255,0)');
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
  const P3 = { TILT: LITE ? 0 : 0.26 };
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

  window.PMHD = { K, U, begin, later, flush, bank, floor, tuft, water, tree, bush, flower, sign, rock, path, wall, person, facade, deco, plaza, prop, wheat, crop, lava, ice, grade, tilt, untilt, P3, hs, lighten, darken, at };
})();
