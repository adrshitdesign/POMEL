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
  function begin(vx, vy, cols, rows, ctx) {
    VIEW = { vx, vy, cols, rows }; QUEUE.length = 0;
    const id = (window.PM_DG ? 'd' : '') + _pmCurrentMap; COVER = { ctx, id, was: COVER.id === id ? COVER.now : new Map(), now: new Map() };
  }
  // Un même sol est souvent peint deux ou trois fois dans l'image (campagne, puis zone) : seul le dernier se voit.
  // On retient combien de fois chaque case l'a été à l'image d'avant, et on saute les couches qui seront recouvertes.
  let COVER = { was: new Map(), now: new Map() };
  function hiddenFloor(ctx, r, c) {
    if (ctx !== COVER.ctx) return false;
    const k = r * 4096 + c, n = (COVER.now.get(k) || 0) + 1; COVER.now.set(k, n);
    return n < (COVER.was.get(k) || 0);
  }
  // dessin « debout » (perso, façade…) trié en profondeur avec les arbres : y = bas de l'objet à l'écran
  function later(y, fn) { if (VIEW) QUEUE.push([y, fn]); else fn(); }
  function flush(ctx) {
    if (!VIEW) return;
    const V = VIEW; VIEW = null;
    // grandes taches de lumière et d'ombre, fixées au monde (pas à l'écran)
    ctx.save();
    if (!(window.PM_SLOW > 1)) for (let gy = Math.floor(V.vy / 3) - 1; gy <= Math.ceil((V.vy + V.rows) / 3) + 1; gy++) for (let gx = Math.floor(V.vx / 3) - 1; gx <= Math.ceil((V.vx + V.cols) / 3) + 1; gx++) {
      const bx = (gx * 3 + hs(gx, gy, 1) * 3 - V.vx) * 16, by = (gy * 3 + hs(gx, gy, 2) * 3 - V.vy) * 16, rad = 26 + hs(gx, gy, 3) * 30, light = hs(gx, gy, 4) > 0.45;
      if (bx + rad < 0 || by + rad < 0 || bx - rad > V.cols * 16 || by - rad > V.rows * 16) continue;
      const sp = sprite('blot' + light, 80, 80, (g) => { const gr = g.createRadialGradient(40, 40, 0, 40, 40, 40); gr.addColorStop(0, light ? 'rgba(235,255,170,.13)' : 'rgba(8,60,40,.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 80, 80); });
      ctx.drawImage(sp.cv, bx - rad, by - rad, rad * 2, rad * 2);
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
  let GR = null, GRK = '';
  function grade(to, wLogic, hLogic, night) {
    if (LITE || window.PM_SLOW > 1) return;
    const key = wLogic + 'x' + hLogic + night;
    if (GRK !== key) { GRK = key; GR = document.createElement('canvas'); GR.width = Math.ceil(wLogic); GR.height = Math.ceil(hLogic); gradeInto(GR.getContext('2d'), wLogic, hLogic, night); }
    to.save(); to.imageSmoothingEnabled = true; to.drawImage(GR, 0, 0, wLogic, hLogic); to.restore();
  }
  function gradeInto(ctx, wLogic, hLogic, night) { // calculé une fois, puis simplement posé sur chaque image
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
  let SCENE = null;
  const P3 = { get TILT() { return LITE || window.PM_SLOW > 2 ? 0 : 0.26; } };
  function scene(cv) {
    if (LITE) return null;
    const k = window.PM_SLOW ? 2 : +cv.dataset.k, w = Math.round(cv.width / +cv.dataset.k * k), h = Math.round(cv.height / +cv.dataset.k * k); // appareil à la peine : monde dessiné avec moins de pixels
    if (!SCENE || SCENE.width !== w || SCENE.height !== h) { SCENE = document.createElement('canvas'); SCENE.width = w; SCENE.height = h; SCENE.getContext('2d', { alpha: false }); }
    SCENE.dataset.k = k; return SCENE;
  }
  function tilt(from, canvas) {
    const A = P3.TILT, W = canvas.width, H = canvas.height, q = from.width / W;
    const ctx = canvas.getContext('2d'); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'low';
    if (!(A > 0)) { ctx.drawImage(from, 0, 0, W, H); ctx.restore(); return; }
    const L = Math.log(1 + A), STEP = K * 2;
    for (let y = 0; y < H; y += STEP) {
      const y1 = Math.min(H, y + STEP);
      const v0 = H * Math.log(1 + A * y / H) / L, v1 = H * Math.log(1 + A * y1 / H) / L;
      const sc = 1 + A * ((y + y1) / 2) / H, sw = W / sc;
      ctx.drawImage(from, (W - sw) / 2 * q, v0 * q, sw * q, Math.max(0.5, (v1 - v0) * q), 0, y, W, y1 - y);
    }
    ctx.restore();
  }
  // écran (px logiques) → image avant inclinaison (px logiques)
  function untilt(sx, sy, wL, hL) {
    const A = P3.TILT; if (!(A > 0)) return [sx, sy];
    const f = Math.max(0, Math.min(1, sy / hL)), sc = 1 + A * f;
    return [wL / 2 + (sx - wL / 2) / sc, hL * Math.log(1 + A * f) / Math.log(1 + A)];
  }

  /* ── Décors peints (23 déc. 2026) ──
        Textures de sol, arbres, bâtiments et fonds de combat en images (legacy/art/*.webp), générées en local
        puis détourées et raccordées. Chargées à la demande : tant qu'une image n'est pas là (ou en graphismes
        légers), on garde le dessin d'origine ci-dessus. Changer une image = monter ART_V. ── */
  const ART_V = 3, ARTS = {};
  const FAST = new Set(['t_grass', 't_path', 's_oak0', 's_oak1', 'p_tuft', 'c_hero', 'c_man', 'c_woman']);
  function art(name) {
    if (LITE) return null;
    let a = ARTS[name];
    if (!a) {
      a = ARTS[name] = { img: new Image(), ok: false };
      a.img.decoding = 'async'; a.img.onload = () => { a.ok = true; };
      a.img.src = new URL('legacy/art/' + name + '.webp?v=' + ART_V, document.baseURI).href;
    }
    return a.ok ? a.img : null;
  }
  FAST.forEach(art);

  // Sols : chaque couleur de zone a sa texture, recentrée sur la teinte de la zone. 12 cases avant de se répéter.
  const TEXOF = {
    '#48a848': 'grass', '#78c850': 'grass', '#6FB04E': 'grass', '#4E9A3A': 'grass', '#7CB86A': 'grass', '#9CD070': 'grass', '#E8D49A': 'sand',
    '#3E7E42': 'forest', '#3E5A28': 'forest', '#4a6028': 'forest', '#3A7A3C': 'forest', '#3F6B45': 'forest', '#4E6E42': 'forest', '#90a880': 'alpine', '#8FA07E': 'alpine', '#3E6E7A': 'alpine',
    '#c8c078': 'gold', '#D8C878': 'gold', '#a8a848': 'gold', '#CFC27A': 'gold', '#606068': 'cave', '#55525E': 'cave', '#3E4670': 'cave', '#35303F': 'cave', '#688898': 'snow', '#DCE8F0': 'snow',
    '#5a2818': 'ash', '#4A3028': 'ash', '#5A4038': 'ash', '#3e3018': 'mine', '#5A4A34': 'mine', '#2a2838': 'mud', '#3A3A4A': 'mud',
    '#4F4C47': 'mine', '#6F7E8C': 'zinc', '#8C8273': 'paving', '#8B857A': 'paving', '#3B3631': 'cave', '#557A4A': 'grass',
  };
  const REP = 12, CELL = 16 * K, GROUND = new Map();
  function ground(name, base) {
    if (name === 'grass') base = '#62B54E'; // un seul vert pour toute la prairie : plus de carrés de deux teintes
    const key = name + base; let g = GROUND.get(key); if (g) return g;
    const img = art('t_' + name); if (!img) return null;
    const cv = document.createElement('canvas'); cv.width = cv.height = REP * CELL;
    const c = cv.getContext('2d', { willReadFrequently: true }); c.imageSmoothingQuality = 'high'; c.drawImage(img, 0, 0, cv.width, cv.height);
    try {
      const im = c.getImageData(0, 0, cv.width, cv.height), d = im.data, m = [0, 0, 0]; let n = 0;
      for (let i = 0; i < d.length; i += 64) { m[0] += d[i]; m[1] += d[i + 1]; m[2] += d[i + 2]; n++; }
      const b = hex(base), off = m.map((v, i) => (b[i] - v / n) * 0.72);
      for (let i = 0; i < d.length; i += 4) { d[i] += off[0]; d[i + 1] += off[1]; d[i + 2] += off[2]; }
      c.putImageData(im, 0, 0);
    } catch (e) {}
    // copie sur une toile normale : une toile « willReadFrequently » reste en mémoire processeur et serait renvoyée à la carte graphique à chaque case
    const out = document.createElement('canvas'); out.width = cv.width; out.height = cv.height; out.getContext('2d').drawImage(cv, 0, 0);
    GROUND.set(key, out); return out;
  }
  const cellOf = (cv, ctx, x, y, r, c) => { if (hiddenFloor(ctx, r, c)) return false; ctx.drawImage(cv, (((c % REP) + REP) % REP) * CELL, (((r % REP) + REP) % REP) * CELL, CELL, CELL, x, y, 16, 16); return true; };
  const SEEN = new Map(), SANDS = new Set(), TILES = new Map(), SIDE = [[-1, 0], [0, 1], [1, 0], [0, -1]];
  const RANK = ['water', 'zinc', 'cave', 'paving', 'mine', 'ash', 'mud', 'sand', 'snow', 'gold', 'alpine', 'forest', 'grass'];
  const keepTile = (key, t) => { TILES.set(key, t); if (TILES.size > 1200) TILES.delete(TILES.keys().next().value); return t; };
  function fringe(name, base, side, r, c) {
    const rr0 = ((r % REP) + REP) % REP, cc0 = ((c % REP) + REP) % REP, key = 'fr' + name + base + side + rr0 + ',' + cc0;
    const had = TILES.get(key); if (had) return had;
    const cv = ground(name, base); if (!cv) return null;
    const t = document.createElement('canvas'); t.width = t.height = CELL; const g = t.getContext('2d'); g.scale(DS, DS);
    g.save(); g.translate(20, 20); g.rotate(side * Math.PI / 2); g.translate(-20, -20);
    for (let i = 0; i < 9; i++) { const px = -2 + i * 5.5, rad = 5 + hs(rr0 * 13 + cc0, i, side) * 6.5; const gr = g.createRadialGradient(px, -1, rad * 0.55, px, -1, rad); gr.addColorStop(0, '#000'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(px, -1, rad, 0, 7); g.fill(); }
    g.restore(); g.globalCompositeOperation = 'source-in'; g.drawImage(cv, cc0 * CELL, rr0 * CELL, CELL, CELL, 0, 0, 40, 40);
    return keepTile(key, t);
  }
  const floor0 = floor;
  floor = function (ctx, x, y, col, r, c) {
    const base = Array.isArray(col) ? col[0] : col, t = TEXOF[base], cv = t && ground(t, base);
    if (!cv) return floor0(ctx, x, y, col, r, c);
    const seen = cellOf(cv, ctx, x, y, r, c);
    const id = (window.PM_DG ? 'd' : '') + _pmCurrentMap + ':', me = RANK.indexOf(t);
    if (SEEN.size > 60000) SEEN.clear();
    SEEN.set(id + r + ',' + c, base);
    if (t === 'sand') SANDS.add(id + r + ',' + c); // le sable des rives est posé après coup sur l'herbe : on s'en souvient pour souder ses cases
    if (!seen) return;
    for (let i = 0; i < 4; i++) { // un sol déborde sur son voisin, en touffes : plus de frontière droite entre deux zones
      const at = id + (r + SIDE[i][0]) + ',' + (c + SIDE[i][1]), nb = SEEN.get(at), nt = nb && TEXOF[nb];
      if (t === 'sand' && SANDS.has(at)) continue;
      if (nt && nt !== t && RANK.indexOf(nt) > me) { const f = fringe(nt, nb, i, r, c); if (f) ctx.drawImage(f, x, y, 16, 16); }
    }
    if ((t === 'grass' || t === 'alpine') && hs(r, c, 21) > 0.93) flower(ctx, x, y, null, r, c);
  };
  // Chemins et places : même principe, avec un bord irrégulier et une ombre douce là où l'herbe commence
  const path0 = path;
  path = function (ctx, x, y, r, c, e, col) {
    const cv = ground('path', '#E2C88F'); if (!cv) return path0(ctx, x, y, r, c, e, col);
    e = e || { n: 1, s: 1, w: 1, o: 1 };
    if (e.n && e.s && e.w && e.o) { cellOf(cv, ctx, x, y, r, c); return; }
    if (col) floor(ctx, x, y, col, r, c);
    const key = (r % REP) + ',' + (c % REP) + (e.n ? 1 : 0) + (e.s ? 1 : 0) + (e.w ? 1 : 0) + (e.o ? 1 : 0);
    let t = TILES.get(key);
    if (!t) {
      t = document.createElement('canvas'); t.width = t.height = CELL; const g = t.getContext('2d'); g.scale(DS, DS);
      const rr0 = r % REP, cc0 = c % REP, w = (i, a, b) => 2.6 + hs(a, b, i) * 3.4, P = [];
      const L = e.w ? 0 : 1, T = e.n ? 0 : 1, R = e.o ? 0 : 1, B = e.s ? 0 : 1;
      // contour : un point tous les quarts de case, partagé entre cases voisines pour que le bord se suive
      for (let i = 0; i <= 4; i++) P.push([i * 10, T ? w(i % 4 + 30, rr0, (cc0 + (i >> 2)) % REP) : 0]);
      for (let i = 0; i <= 4; i++) P.push([40 - (R ? w(i % 4 + 40, (rr0 + (i >> 2)) % REP, cc0) : 0), i * 10]);
      for (let i = 4; i >= 0; i--) P.push([i * 10, 40 - (B ? w(i % 4 + 50, rr0, (cc0 + (i >> 2)) % REP) : 0)]);
      for (let i = 4; i >= 0; i--) P.push([L ? w(i % 4 + 60, (rr0 + (i >> 2)) % REP, cc0) : 0, i * 10]);
      const minX = L ? 3 : 0, minY = T ? 3 : 0, maxX = R ? 37 : 40, maxY = B ? 37 : 40;
      const Q = P.map(([a, b]) => { // coins ouverts arrondis
        let X = Math.max(minX, Math.min(maxX, a)), Y = Math.max(minY, Math.min(maxY, b));
        const cx = L && T && X < 11 && Y < 11 ? [11, 11] : R && T && X > 29 && Y < 11 ? [29, 11] : R && B && X > 29 && Y > 29 ? [29, 29] : L && B && X < 11 && Y > 29 ? [11, 29] : null;
        if (cx) { const dx = X - cx[0], dy = Y - cx[1], d = Math.hypot(dx, dy); if (d > 8) { X = cx[0] + dx / d * 8; Y = cx[1] + dy / d * 8; } }
        return [X, Y];
      });
      const shape = () => { g.beginPath(); Q.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath(); };
      g.save(); shape(); g.clip(); g.drawImage(cv, cc0 * CELL, rr0 * CELL, CELL, CELL, 0, 0, 40, 40);
      g.strokeStyle = 'rgba(110,74,30,.34)'; g.lineWidth = 5; g.lineJoin = 'round';
      const side = (a, b) => { g.beginPath(); for (let i = a; i <= b; i++) (i === a ? g.moveTo(Q[i][0], Q[i][1]) : g.lineTo(Q[i][0], Q[i][1])); g.stroke(); };
      for (const lw of [6, 2.4]) { g.lineWidth = lw; g.strokeStyle = lw > 3 ? 'rgba(120,84,40,.16)' : 'rgba(96,66,28,.34)'; if (T) side(0, 4); if (R) side(5, 9); if (B) side(10, 14); if (L) side(15, 19); }
      g.restore();
      keepTile(key, t);
    }
    ctx.drawImage(t, x, y, 16, 16);
  };
  const plaza0 = plaza;
  plaza = function (ctx, x, y, r, c) { const cv = ground('paving', '#CFC6B4'); if (cv) cellOf(cv, ctx, x, y, r, c); else plaza0(ctx, x, y, r, c); };

  // Eau : texture qui ondule doucement, rive de sable et liseré d'écume (bord irrégulier, comme les chemins)
  const WATER = new Map();
  const water0 = water;
  water = function (ctx, x, y, deep, light, t, r, c) {
    let cv = WATER.get(deep);
    if (!cv) {
      const g0 = ground('water', deep); if (!g0) return water0(ctx, x, y, deep, light, t, r, c);
      cv = document.createElement('canvas'); cv.width = cv.height = (REP + 1) * CELL; const g = cv.getContext('2d'), n = REP * CELL;
      for (const a of [0, n]) for (const b of [0, n]) g.drawImage(g0, a, b);
      WATER.set(deep, cv);
    }
    const u = Math.sin(t / 1900) * 0.5 + 0.5, v = Math.cos(t / 2500) * 0.5 + 0.5;
    ctx.drawImage(cv, (((c % REP) + REP) % REP + u) * CELL, (((r % REP) + REP) % REP + v) * CELL, CELL, CELL, x, y, 16, 16);
    const k = (t / 2600 + hs(r, c, 1)) % 1; // un reflet de temps en temps
    if (hs(r, c, 9) > 0.62) { ctx.strokeStyle = `rgba(255,255,255,${0.5 * Math.sin(k * Math.PI)})`; ctx.lineWidth = 0.7; ctx.lineCap = 'round'; const px = x + 3 + hs(r, c, 2) * 6 + k * 2, py = y + 4 + hs(r, c, 3) * 8; ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(px + 2, py - 1.3, px + 4.5, py); ctx.stroke(); }
  };
  const bank0 = bank;
  bank = function (ctx, x, y, e) {
    if (!WATER.size) return bank0(ctx, x, y, e);
    if (e.n && e.s && e.w && e.o) return;
    const cell = (VIEW ? [Math.round(y / 16 + VIEW.vy), Math.round(x / 16 + VIEW.vx)] : [0, 0]), v = (((cell[0] * 7 + cell[1] * 3) % 5) + 5) % 5;
    const s = sprite('bk' + v + (e.n ? 1 : 0) + (e.s ? 1 : 0) + (e.w ? 1 : 0) + (e.o ? 1 : 0), 40, 40, (g) => {
      g.lineJoin = 'round'; g.lineCap = 'butt';
      const line = (pts) => { // [bord extérieur fixe] ; léger relief au milieu, jointif aux deux bouts
        for (const [lw, col, off] of [[9, 'rgba(20,60,80,.22)', 3], [5.5, '#D3B983', 0], [1.6, 'rgba(255,255,255,.75)', 4]]) {
          g.lineWidth = lw; g.strokeStyle = col; g.beginPath();
          for (let i = 0; i <= 4; i++) { const j = i && i < 4 ? (hs(v, i, 77) - 0.5) * 2.6 : 0, [px, py] = pts(i * 10, 2 + off + j); i ? g.lineTo(px, py) : g.moveTo(px, py); }
          g.stroke();
        }
      };
      if (!e.w) line((a, d) => [d, a]); if (!e.o) line((a, d) => [40 - d, a]); if (!e.s) line((a, d) => [a, 40 - d]); if (!e.n) line((a, d) => [a, d + 1]);
    });
    blit(ctx, s, x, y);
  };

  // Objet debout : image posée au pied de la case, ombre portée vers la droite, léger balancement
  function cutout(name, h) {
    const img = art(name); if (!img) return null;
    const w = h * img.naturalWidth / img.naturalHeight;
    const s = sprite('ai' + name + h, w / U, h / U, (g) => { g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w / U, h / U); });
    if (!s.sh) {
      const q = document.createElement('canvas'); q.width = Math.ceil(s.cv.width / 3); q.height = Math.ceil(s.cv.height / 3);
      const g = q.getContext('2d'); g.drawImage(s.cv, 0, 0, q.width, q.height); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#0B2418'; g.fillRect(0, 0, q.width, q.height); s.sh = q;
    }
    return Object.assign(s, { w, h });
  }
  function cast(ctx, s, cx, by, a = 0.26) {
    ctx.save(); ctx.globalAlpha *= a; ctx.translate(cx, by); ctx.transform(1, 0, 0.6, 0.2, 0, 0); ctx.scale(1, -1);
    ctx.drawImage(s.sh, -s.w / 2, -s.h, s.w, s.h); ctx.restore();
    ctx.fillStyle = 'rgba(8,26,18,.3)'; ctx.beginPath(); ctx.ellipse(cx + 1, by - 0.4, s.w * 0.24, 2, 0, 0, 7); ctx.fill();
  }
  function stand(ctx, s, cx, by, sway) {
    if (!sway) { ctx.drawImage(s.cv, cx - s.w / 2, by - s.h, s.w, s.h); return; }
    ctx.save(); ctx.translate(cx, by); ctx.transform(1, 0, sway, 1, 0, 0); ctx.drawImage(s.cv, -s.w / 2, -s.h, s.w, s.h); ctx.restore();
  }
  // Ce qui passe devant ton personnage devient transparent, d'autant plus qu'il le cache
  function veil(ctx, x0, y0, x1, y1, draw) {
    const P = window.PM_SEE; let k = 0;
    if (P && y1 > P[3] + 1) k = Math.max(0, Math.min(x1, P[2]) - Math.max(x0, P[0])) * Math.max(0, Math.min(y1, P[3]) - Math.max(y0, P[1])) / ((P[2] - P[0]) * (P[3] - P[1]));
    if (k < 0.05) { draw(); return; }
    ctx.save(); ctx.globalAlpha *= 1 - 0.58 * Math.min(1, k * 1.4); draw(); ctx.restore();
  }
  const TREE = { oak: ['s_oak', 46, 1], plat: ['s_oak', 48, 1], pine: ['s_pine', 50, 1], snow: ['s_snowpine', 50, 0], big: ['s_big', 54, 1], dead: ['s_dead', 42, 0] };
  const tree0 = tree;
  tree = function (ctx, x, y, kind, r, c, opts = {}) {
    const D = TREE[kind] || TREE.oak, s = cutout(D[0] + (D[2] ? (hs(r, c, 5) > 0.5 ? 1 : 0) : ''), Math.round(D[1] * [0.94, 1.04, 1.13][Math.floor(hs(r, c, 2) * 3)]));
    if (!s) return tree0(ctx, x, y, kind, r, c, opts);
    const cx = x + 8 + (hs(r, c, 7) - 0.5) * 3, by = y + 14.5;
    const go = () => veil(ctx, cx - s.w * 0.44, by - s.h, cx + s.w * 0.44, by - s.h * 0.25, () => stand(ctx, s, cx, by, Math.sin(Date.now() / 1500 + c * 0.7 + r * 0.4) * 0.012));
    if (VIEW && !opts.now) { QUEUE.push([-1e6 + y, () => cast(ctx, s, cx, by)]); QUEUE.push([y, go]); } else { cast(ctx, s, cx, by); go(); }
  };
  const bush0 = bush;
  bush = function (ctx, x, y, col) { const s = cutout('s_bush', 17); if (!s) return bush0(ctx, x, y, col); ctx.fillStyle = 'rgba(8,26,18,.28)'; ctx.beginPath(); ctx.ellipse(x + 9.5, y + 15, 8.5, 2.2, 0, 0, 7); ctx.fill(); stand(ctx, s, x + 8, y + 16); };
  // [image, hauteur, pied x, pied y, force de l'ombre]
  const PROPS = { palm: ['s_palm', 44, 8, 14.5, 0.24], fountain: ['p_fountain', 36, 16, 31, 0.12], lighthouse: ['p_lighthouse', 66, 8, 15, 0.22], parasol: ['p_parasol', 24, 8, 15.5, 0], bench: ['p_bench', 14, 8, 15, 0.12], stall: ['p_stall', 23, 8, 15.6, 0.16], chest: ['p_chest', 13, 8, 15, 0.14], chestOpen: ['p_chestOpen', 15, 8, 15, 0.14], cavemouth: ['p_cave', 27, 8, 16, 0.12], shell: ['p_shell', 6.5, 8, 13, 0.1] };
  const sign0 = sign;
  sign = function (ctx, x, y) { const s = cutout('p_sign', 16); if (!s) return sign0(ctx, x, y); cast(ctx, s, x + 8, y + 15, 0.18); stand(ctx, s, x + 8, y + 15.4); };
  function lamp(ctx, x, y, night) { // réverbère ; faux si l'image n'est pas là
    const s = cutout('p_lamp', 27); if (!s) return false;
    cast(ctx, s, x + 8, y + 15, 0.16); stand(ctx, s, x + 8, y + 15.4);
    if (night) { ctx.fillStyle = 'rgba(255,224,138,.35)'; ctx.beginPath(); ctx.arc(x + 8, y - 7, 5.5, 0, 7); ctx.fill(); }
    return true;
  }
  const prop0 = prop;
  prop = function (ctx, x, y, kind, t, c) {
    if (kind === 'mill') { // tour peinte + ailes qui tournent, posées sur le toit
      const b = cutout('p_milltower', 62), v = cutout('p_millsail', 50); if (!b || !v) return prop0.apply(this, arguments);
      cast(ctx, b, x + 16, y + 30, 0.2); stand(ctx, b, x + 16, y + 31);
      ctx.save(); ctx.translate(x + 16, y + 31 - 45); ctx.rotate((t || 0) / 2600); ctx.drawImage(v.cv, -v.w / 2, -v.h / 2, v.w, v.h); ctx.restore(); return;
    }
    if (kind === 'wheel') { // grande roue : pieds, anneau qui tourne, nacelles toujours droites
      const b = cutout('p_wheelbase', 58), v = cutout('p_wheelring', 76); if (!b || !v) return prop0.apply(this, arguments);
      const X = x + 24, Y = y + 47, hy = Y - 56, q = (t || 0) / 4000;
      cast(ctx, b, X, Y - 1, 0.2); stand(ctx, b, X, Y);
      ctx.save(); ctx.translate(X, hy); ctx.rotate(q); ctx.drawImage(v.cv, -38, -38, 76, 76); ctx.restore();
      for (let i = 0; i < 12; i++) {
        const an = q + i * Math.PI / 6, gx = X + Math.sin(an) * 37, gy = hy - Math.cos(an) * 37, col = ['#F5CF4A', '#4FA9DC', '#6CC78A', '#FF7C86'][i % 4];
        const s = sprite('wcab' + i % 4, 24, 26, (g) => {
          g.fillStyle = '#7A2A2A'; g.fillRect(11, 1, 2, 5); rr(g, 3, 6, 18, 17, 6); const w = g.createLinearGradient(3, 6, 21, 23); w.addColorStop(0, lighten(col, 0.35)); w.addColorStop(1, darken(col, 0.22)); g.fillStyle = w; g.fill();
          rr(g, 5.5, 9.5, 13, 6, 2); g.fillStyle = '#DDF3FF'; g.fill(); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(6, 7, 9, 1.4);
        });
        blit(ctx, s, gx - 4.8, gy - 1);
      }
      return;
    }
    const D = PROPS[kind], s = D && cutout(D[0], D[1]);
    if (!s) return prop0.apply(this, arguments);
    cast(ctx, s, x + D[2], y + D[3], D[4]); stand(ctx, s, x + D[2], y + D[3], kind === 'palm' ? Math.sin(Date.now() / 1300 + c) * 0.02 : 0);
    if (kind === 'lighthouse') { const k = (Math.sin((t || 0) / 500) + 1) / 2; ctx.fillStyle = `rgba(255,240,160,${0.18 + k * 0.3})`; ctx.beginPath(); ctx.arc(x + 8, y + 15 - 53, 7 + k * 2, 0, 7); ctx.fill(); }
    if (kind === 'chest') { const k = (Math.sin((t || 0) / 300) + 1) / 2; ctx.fillStyle = `rgba(255,240,150,${0.3 + k * 0.5})`; ctx.fillRect(x + 12 + k, y, 0.9, 3); ctx.fillRect(x + 11 + k, y + 1, 3, 0.9); }
  };
  // [image, hauteur, balancement] — les autres décors gardent leur dessin
  Object.assign(PROPS, { signal: ['p_signal', 24, 8, 15, 0.16], crate: ['p_crate', 15, 8, 15.4, 0.16], fern: ['p_fern', 18, 8, 15.6, 0.14], pot: ['p_orangepot', 24, 8, 15.6, 0.2], chimney: ['p_chimney', 28, 8, 15.6, 0.2], bones: ['p_bones', 8, 8, 13.5, 0.12], candle: ['p_candle', 11, 8, 14.6, 0.1] });

  /* ── Région 3 : les quartiers de la ville. Renvoie faux si le décor n'est pas géré ici. ── */
  const HOUR = () => { const h = new Date().getHours(); return h >= 20 || h < 7; };
  function wide(ctx, name, h, x, y, a) { const s = cutout(name, h); if (!s) return false; cast(ctx, s, x, y, a); stand(ctx, s, x, y); return true; }
  function rails(ctx, x, y) {
    blit(ctx, sprite('rails', 40, 40, (g) => {
      for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(0,0,0,.28)'; rr(g, 2 + i * 10, 7.5, 6, 28, 1.2); g.fill(); const w = g.createLinearGradient(0, 6, 0, 34); w.addColorStop(0, '#9A7650'); w.addColorStop(1, '#6A4C32'); g.fillStyle = w; rr(g, 1.5 + i * 10, 6, 5.6, 28, 1.2); g.fill(); }
      for (const v of [11, 27]) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, v + 3, 40, 2.2); g.fillStyle = '#7C858F'; g.fillRect(0, v, 40, 3.4); g.fillStyle = '#DDE4EA'; g.fillRect(0, v, 40, 1.3); }
    }), x, y);
  }
  // e : voisins de même nature {n,s,w,o} ; first : première case visible d'un objet large (k = son rang)
  function city(ctx, x, y, cell, d, zone, r, c, t, e, k, lights) {
    const base = cell === 7 || !zone ? '#8B857A' : { faubourg: '#4F4C47', serres: '#6FB04E', toits: '#6F7E8C', canal: '#6FB04E', catacombes: '#3B3631' }[zone];
    if (!base) return false;
    const sol = (col) => { // l'herbe ne déborde que là où il y a vraiment une pelouse à côté (e.g : nord, est, sud, ouest)
      const n = TEXOF[col], cv = n && ground(n, col); if (!cv || n === 'grass') { floor(ctx, x, y, col, r, c); return; }
      cellOf(cv, ctx, x, y, r, c); SEEN.set((window.PM_DG ? 'd' : '') + _pmCurrentMap + ':' + r + ',' + c, col);
      for (let i = 0; i < 4; i++) if (e.g[i]) { const q = fringe('grass', '#6FB04E', i, r, c); if (q) ctx.drawImage(q, x, y, 16, 16); }
    };
    const wet = (deep, light) => { water(ctx, x, y, deep, light, t, r, c); bank(ctx, x, y, e); };
    if (cell === 6 || d === 'pond') {
      if (d && d.startsWith('fountain')) { sol(base); if (d === 'fountain00') later(y + 16, () => prop(ctx, x, y, 'fountain', t, c)); return true; }
      if (d === 'puddle') { sol(base); at(ctx, x, y, (g) => { g.fillStyle = 'rgba(30,38,46,.75)'; g.beginPath(); g.ellipse(20, 23, 15, 8.5, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(150,190,215,.45)'; g.beginPath(); g.ellipse(16, 20, 7, 2.6, -0.2, 0, 7); g.fill(); }); return true; }
      if (d === 'darkwater') wet('#22343C', '#5C7C86'); else wet('#3E8AC8', '#8FC8F0');
      if (d && d.startsWith('boat') && k >= 0) { const X = x - k * 16 + 32, bob = Math.sin(t / 900) * 0.6; later(y + 6, () => { const s = cutout('p_barge', 17); if (!s) return; ctx.save(); ctx.globalAlpha *= 0.3; ctx.translate(X, y + 13.5); ctx.scale(1, -0.45); ctx.drawImage(s.cv, -34, -s.h, 68, s.h); ctx.restore(); ctx.drawImage(s.cv, X - 34, y + 14 - s.h + bob, 68, s.h); }); }
      return true;
    }
    if (d === 'bridge') {
      wet('#3E8AC8', '#8FC8F0');
      blit(ctx, sprite('ironbridge', 40, 52, (g) => { // passerelle de fer vert : tablier de bois, garde-corps ajourés
        g.fillStyle = 'rgba(8,26,40,.3)'; g.fillRect(3, 6, 38, 46);
        for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#B98B5C' : '#A97C4F'; g.fillRect(5, i * 5.8, 30, 5.3); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(5, i * 5.8, 30, 1.1); }
        for (const v of [1, 33]) { g.fillStyle = '#1F5240'; rr(g, v, 0, 6, 52, 1.5); g.fill(); g.fillStyle = '#4E9A78'; g.fillRect(v + 0.8, 0, 1.8, 52); for (let i = 0; i < 4; i++) { g.fillStyle = '#2F6E55'; g.beginPath(); g.arc(v + 3, 6 + i * 13, 3.6, 0, 7); g.fill(); g.fillStyle = '#7CC4A2'; g.beginPath(); g.arc(v + 2.2, 5 + i * 13, 1.4, 0, 7); g.fill(); } }
      }), x, y - 2);
      return true;
    }
    const quay = zone === 'canal' && d && (d.startsWith('quai') || d.startsWith('lamp'));
    sol(quay ? '#8C8273' : base);
    if (cell === 7) return true;
    if (quay) {
      const S = d.endsWith('S');
      blit(ctx, sprite('quay' + (S ? 1 : 0), 40, 40, (g) => { const v = S ? 31 : 0; g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, S ? 29 : 9, 40, 2); g.fillStyle = '#D9CFBB'; g.fillRect(0, v, 40, 9); g.fillStyle = '#F3ECDD'; g.fillRect(0, v, 40, 2); g.fillStyle = 'rgba(90,76,56,.45)'; g.fillRect(19, v, 1.2, 9); g.fillRect(39, v, 1, 9); }), x, y);
      if (d.startsWith('lamp')) { later(y + 1, () => lamp(ctx, x, y, HOUR())); lights.push([x + 8, y - 7, 34, 'rgba(255,224,138,']); }
      else if (c % 4 === 1) at(ctx, x, y, (g) => { const v = S ? 22 : 15; g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(22, v + 5, 6, 2.6, 0, 0, 7); g.fill(); g.fillStyle = '#2A2F36'; rr(g, 16, v - 4, 8, 9, 2.4); g.fill(); g.fillStyle = '#5E6873'; rr(g, 14.6, v - 6, 10.8, 4, 2); g.fill(); });
      return true;
    }
    const put = (kind) => { later(y + 1, () => prop(ctx, x, y, kind, t, c)); return true; };
    switch (d) {
      case 'rail': rails(ctx, x, y); return true;
      case 'wagonL': case 'wagonM': case 'wagonR': rails(ctx, x, y); if (k >= 0) later(y + 1, () => wide(ctx, 'p_train', 19, x - k * 16 + 24, y + 14, 0.14)); return true;
      case 'signal': { const on = Math.floor(t / 900 + c) % 2; put('signal'); later(y + 1.1, () => { ctx.fillStyle = 'rgba(10,14,18,.62)'; ctx.beginPath(); ctx.arc(x + 8, y - (on ? 0.1 : 5.4), 2.2, 0, 7); ctx.fill(); }); lights.push([x + 8, y - 3, 14, on ? 'rgba(255,90,90,' : 'rgba(90,224,122,']); return true; }
      case 'crate': case 'fern': case 'pot': case 'chimney': case 'bones': return put(d);
      case 'candle': { const f = Math.sin(t / 120 + c * 3) > 0; lights.push([x + 8, y + 6, f ? 30 : 27, 'rgba(255,190,110,']); return put('candle'); }
      case 'weeds': tuft(ctx, x, y, '#A9B25A', '#5E6A34', r, c, t); return true;
      case 'reeds': deco(ctx, x, y, 'reeds2', () => {}, true, t, r, c); return true;
      case 'bloom': flower(ctx, x, y, null, r, c); return true;
      case 'platane': tree(ctx, x, y, 'plat', r, c); return true;
      case 'skulls': {
        const img = art('w_skull'); if (!img) return false;
        const top = !e.n, i = ((c % 4) + 4) % 4;
        const s = sprite('skw' + i + (e.s ? 1 : 0) + (e.w ? 1 : 0) + (e.o ? 1 : 0), 40, 62, (g) => {
          g.fillStyle = '#6E6152'; g.fillRect(0, 0, 40, 26); g.fillStyle = '#8D7E6A'; g.fillRect(0, 0, 40, 23); g.fillStyle = 'rgba(255,240,210,.16)'; for (let q = 0; q < 5; q++) g.fillRect(hs(i, q, 3) * 32, 3 + q * 4, 7, 1.4); g.fillStyle = '#A89880'; g.fillRect(0, 21, 40, 2.4);
          if (!e.s) { g.drawImage(img, img.naturalWidth * i / 4, 0, img.naturalWidth / 4, img.naturalHeight, 0, 24, 40, 38); const q = g.createLinearGradient(0, 24, 0, 62); q.addColorStop(0, 'rgba(20,14,10,.5)'); q.addColorStop(0.25, 'rgba(20,14,10,0)'); q.addColorStop(1, 'rgba(20,14,10,.4)'); g.fillStyle = q; g.fillRect(0, 24, 40, 38); }
          g.fillStyle = 'rgba(20,14,10,.45)'; if (!e.w) g.fillRect(0, 0, 1.6, 62); if (!e.o) g.fillRect(38.4, 0, 1.6, 62);
        });
        later(y + 0.5, () => blit(ctx, s, x, y - 8.8)); return true; }
      case 'ridge': blit(ctx, sprite('ridge', 40, 40, (g) => { g.fillStyle = 'rgba(10,20,30,.3)'; g.fillRect(0, 23, 40, 4); const w = g.createLinearGradient(0, 13, 0, 24); w.addColorStop(0, '#C9D4DD'); w.addColorStop(0.45, '#93A2AF'); w.addColorStop(1, '#5B6975'); g.fillStyle = w; g.fillRect(0, 13, 40, 11); g.fillStyle = 'rgba(40,52,62,.5)'; g.fillRect(19, 13, 1.2, 11); }), x, y); return true;
      case 'velux': { const n = HOUR(); blit(ctx, sprite('velux' + (n ? 1 : 0), 40, 40, (g) => { g.fillStyle = 'rgba(10,20,30,.32)'; rr(g, 7, 7, 30, 31, 3); g.fill(); g.fillStyle = '#39444F'; rr(g, 5, 4, 30, 31, 3); g.fill(); g.fillStyle = '#5D6B78'; rr(g, 5, 4, 30, 28, 3); g.fill(); const w = g.createLinearGradient(8, 7, 32, 30); if (n) { w.addColorStop(0, '#FFF0B8'); w.addColorStop(1, '#F0B84A'); } else { w.addColorStop(0, '#E4F4FF'); w.addColorStop(1, '#6FA9DC'); } g.fillStyle = w; g.fillRect(8.5, 7.5, 23, 21); g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.moveTo(11, 28); g.lineTo(22, 8); g.lineTo(27, 8); g.lineTo(16, 28); g.fill(); }), x, y); if (n) lights.push([x + 8, y + 8, 14, 'rgba(245,207,74,']); return true; }
      case 'antenna': later(y + 1, () => at(ctx, x, y, (g) => { g.lineCap = 'round'; for (const [o, col, lw] of [[1.2, 'rgba(10,20,30,.45)', 3], [0, '#4A5560', 2.6], [-0.6, '#A9B6C2', 0.9]]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(20 + o, 37); g.lineTo(20 + o, -16); for (let i = 0; i < 4; i++) { g.moveTo(8 + i * 1.6 + o, -13 + i * 7); g.lineTo(32 - i * 1.6 + o, -13 + i * 7); } g.stroke(); } g.fillStyle = '#FF5A5A'; g.beginPath(); g.arc(20, -17, 2, 0, 7); g.fill(); })); return true;
      case 'moss': { const v = Math.floor(hs(r, c, 1) * 6); blit(ctx, sprite('moss' + v, 40, 40, (g) => { const mx = 13 + hs(v, 3, 1) * 14, my = 14 + hs(v, 5, 2) * 12; for (const [col, o, q] of [['rgba(10,20,30,.25)', 1.4, 1.12], ['#4F6B40', 0.5, 1], ['#6C8B50', -0.5, 0.72], ['#8FAE66', -1.3, 0.36]]) { g.fillStyle = col; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(mx + (hs(v, 7, i + 3) - 0.5) * 17, my + (hs(v, 9, i + 11) - 0.5) * 9 + o, (1.8 + hs(v, 11, i + 19) * 2.6) * q, 0, 7); g.fill(); } } }), x, y); return true; }
    }
    if (cell === 1) { if (base === '#6FB04E') tuft(ctx, x, y, '#5FB04A', '#2F6B2C', r, c, t); return true; }
    if (d === 'glass' || d === 'glassT') return false;
    if (cell === 9) { if (base === '#6FB04E') flower(ctx, x, y, null, r, c); return true; }
    if (cell === 8) return put('crate');
    return true;
  }
  // Le train de banlieue qui passe : trois voitures
  function train(ctx, x, y) { const s = cutout('p_train', 21); if (!s) return false; for (let k = 0; k < 3; k++) ctx.drawImage(s.cv, x + k * 53, y + 14.5 - s.h, 54, s.h); return true; }
  // Fumée : bouffées douces
  function puff(ctx, x, y, t, c) { for (let i = 0; i < 4; i++) { const k = (t / 2600 + i / 4 + c * 0.17) % 1; ctx.fillStyle = `rgba(236,238,242,${0.42 * (1 - k) * Math.min(1, k * 6)})`; ctx.beginPath(); ctx.arc(x + 5.5 + Math.sin(k * 5 + c) * 2.5 + k * 5, y - 13 - k * 22, 1.8 + k * 5, 0, 7); ctx.fill(); } }
  const DECO = { boulder: ['p_boulder', 17], stalag: ['p_stalag', 20], icecrystal: ['p_icecrystal', 20], basalt: ['p_basalt', 19], orerock: ['p_orerock', 16], haystack: ['p_haystack', 18], sunflower: ['p_sunflower', 24, 1], mushroom: ['p_mushroom', 14], log: ['p_log', 12], column: ['p_column', 25], reeds2: ['p_reeds', 20, 1], cairn: ['p_cairn', 17], edelweiss: ['p_edelweiss', 12, 1], cart: ['p_cart', 17], rockwall: ['p_rockwall', 19], cliff: ['p_rockwall', 19] };
  const deco0 = deco;
  deco = function (ctx, x, y, key, draw, sway, t, r, c) {
    const D = DECO[key.replace(/\d$/, '')] || DECO[key.replace(/\d$/, '').replace(/2$/, '')], s = D && cutout(D[0], D[1]);
    if (!s) return deco0.apply(this, arguments);
    const cx = x + 8, by = y + 15.6, go = () => { stand(ctx, s, cx, by, D[2] ? Math.sin((t || 0) / 700 + c * 0.8) * 0.05 : 0); };
    if (D[0] !== 'p_rockwall') cast(ctx, s, cx, by - 0.6, 0.2);
    go();
  };
  function gem(ctx, x, y, k) { // cristal luisant de la Grotte ; faux si l'image n'est pas là
    const s = cutout('p_crystal', 16); if (!s) return false;
    stand(ctx, s, x + 8, y + 15.5); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.12 + k * 0.3; stand(ctx, s, x + 8, y + 15.5); ctx.restore(); return true;
  }
  // Hautes herbes et blé : une touffe peinte, teintée selon la zone
  function blades(name, col, h) {
    const img = art(name); if (!img) return null;
    const w = h * img.naturalWidth / img.naturalHeight;
    return Object.assign(sprite('bl' + name + (col || ''), w / U, h / U, (g) => {
      g.imageSmoothingQuality = 'high'; const W = w / U, H = h / U; g.drawImage(img, 0, 0, W, H);
      if (col) { g.globalCompositeOperation = 'color'; g.globalAlpha = 0.75; g.fillStyle = col; g.fillRect(0, 0, W, H); g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in'; g.drawImage(img, 0, 0, W, H); }
    }), { w, h });
  }
  const tuft0 = tuft;
  tuft = function (ctx, x, y, col, dark, r, c, t) {
    const s = blades('p_tuft', col, 13); if (!s) return tuft0.apply(this, arguments);
    for (let i = 0; i < 2; i++) {
      const by = y + 9.5 + i * 6.5, cx = x + 8 + (hs(r, c, i) - 0.5) * 3 + (i ? 1 : -1);
      ctx.fillStyle = 'rgba(8,30,18,.2)'; ctx.beginPath(); ctx.ellipse(cx + 0.6, by - 0.2, 7.6, 1.7, 0, 0, 7); ctx.fill();
      stand(ctx, s, cx, by, Math.sin((t || Date.now()) / 620 + c * 0.7 + r * 0.4 + i) * 0.07);
    }
  };
  /* ── Personnages peints : c_<type>.webp = trois vues de 300 px (face, profil gauche, dos).
        Le haut rouge, les cheveux bruns et la casquette jaune de l'image sont reteints selon la tenue ;
        la marche est faite ici : les jambes sont redessinées à part, au-dessous de « cut ». ── */
  const BODY = { hero: { cut: 0.8 }, man: { cut: 0.79 }, woman: { cut: 0.85 }, prof: { cut: 0.87 } };
  const PH = 30, PEOPLE = new Map(); // hauteur d'un personnage, en pixels logiques
  const kindOf = (L) => L.cap ? 'hero' : L.g === 'prof' ? 'prof' : L.g === 'f' ? 'woman' : L.g === 'm' ? 'man' : hs(hex(L.shirt)[0], hex(L.shirt)[2], hex(L.hair)[1]) > 0.5 ? 'woman' : 'man';
  function dye(g, w, h, kind, L) {
    const im = g.getImageData(0, 0, w, h), d = im.data, zone = new Uint8Array(w * h), sum = [0, 0, 0, 0], cnt = [0, 0, 0, 0];
    for (let i = 0, q = 0; i < d.length; i += 4, q++) {
      if (d[i + 3] < 8) continue;
      const R = d[i], G = d[i + 1], B = d[i + 2], mx = Math.max(R, G, B), mn = Math.min(R, G, B), c = mx - mn, y = Math.floor(q / w) / h;
      if (!c) continue;
      const sat = c / mx; let hue = mx === R ? ((G - B) / c) * 60 : mx === G ? 120 + ((B - R) / c) * 60 : 240 + ((R - G) / c) * 60; if (hue < 0) hue += 360;
      const z = y > 0.46 && y < 0.93 && (sat > 0.62 && (hue < 12 || hue > 345) || sat > 0.74 && hue < 17 && y < 0.78) ? 1 : y < 0.62 && hue < 34 && (sat > 0.22 && mx > 42 && mx < 138 || sat > 0.5 && hue < 24 && mx < 168) ? 2 : L.cap && y < 0.4 && hue > 34 && hue < 58 && sat > 0.4 ? 3 : 0;
      zone[q] = z; if (z) { sum[z] += mx; cnt[z]++; }
    }
    const tint = [null, hex(L.shirt), hex(L.hair), L.cap ? hex(L.cap) : null].map((t) => t && (Math.max(...t) < 70 ? t.map((v) => v + 22) : t));
    for (let i = 0, q = 0; i < d.length; i += 4, q++) {
      const z = zone[q]; if (!z || !tint[z] || (z === 3 && L.cap === '#F5CF4A')) continue;
      const r = Math.max(d[i], d[i + 1], d[i + 2]) / (sum[z] / cnt[z]), t = tint[z];
      for (let k = 0; k < 3; k++) { const v = r <= 1 ? t[k] * r : t[k] + (255 - t[k]) * Math.min(0.5, (r - 1) * 0.55); d[i + k] = v; }
    }
    g.putImageData(im, 0, 0);
  }
  function figure(L, facing, step, big) {
    const kind = kindOf(L), key = [kind, L.shirt, L.hair, L.cap || '', facing, step, big ? 1 : 0].join('|');
    const had = PEOPLE.get(key); if (had) return had;
    const img = art('c_' + kind); if (!img) return null;
    const base = kind + L.shirt + L.hair + (L.cap || '');
    let sheet = PEOPLE.get(base);
    if (!sheet) {
      sheet = document.createElement('canvas'); sheet.width = img.naturalWidth; sheet.height = img.naturalHeight;
      const g = sheet.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
      if (kind !== 'prof') try { dye(g, sheet.width, sheet.height, kind, L); } catch (e) {}
      PEOPLE.set(base, sheet);
    }
    const H = sheet.height, view = facing === 1 ? 0 : facing === 0 ? 2 : 1, sx = view * 300, cut = Math.round(H * BODY[kind].cut), side = view === 1;
    const full = document.createElement('canvas'); full.width = 300; full.height = H + 8; const g = full.getContext('2d');
    if (facing === 3) { g.translate(300, 0); g.scale(-1, 1); }
    const leg = (x0, x1, lift, swing, dark) => { // un morceau de jambe : pied levé (lift) ou balancé vers l'avant / l'arrière (swing)
      g.save(); g.translate(0, cut + 4); if (swing) g.transform(1, 0, swing, 1 - Math.abs(swing) * 0.12, 0, 0);
      if (dark) g.filter = 'brightness(.72)';
      g.drawImage(sheet, sx + x0, cut, x1 - x0, H - cut, x0, 0, x1 - x0, (H - cut) * (1 - lift)); g.restore();
    };
    if (!step) leg(0, 300, 0, 0);
    else if (side) { const k = step === 1 ? 1 : -1; leg(0, 300, 0, 0.42 * k, true); leg(0, 300, 0, -0.42 * k); }
    else { leg(0, 150, step === 1 ? 0.3 : 0, 0); leg(150, 300, step === 2 ? 0.3 : 0, 0); }
    g.drawImage(sheet, sx, 0, 300, cut + 2, step && !side ? (step === 1 ? 5 : -5) : 0, step ? 1 : 4, 300, cut + 2);
    // réduit une fois pour toutes à la bonne taille : contours nets sur la carte
    const px = big ? H : Math.round(PH * K * 1.0), out = document.createElement('canvas'); out.width = Math.round(300 * px / H); out.height = Math.round((H + 8) * px / H);
    let src = full, w = 300, h = H + 8; // par moitiés : pas de crénelage
    while (w / 2 > out.width) { const t = document.createElement('canvas'); t.width = Math.round(w / 2); t.height = Math.round(h / 2); const q = t.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(src, 0, 0, t.width, t.height); src = t; w = t.width; h = t.height; }
    const o = out.getContext('2d'); o.imageSmoothingQuality = 'high'; o.drawImage(src, 0, 0, out.width, out.height);
    PEOPLE.set(key, out); if (PEOPLE.size > 500) PEOPLE.delete(PEOPLE.keys().next().value);
    return out;
  }
  const person0 = person;
  person = function (ctx, x, y, look, facing = 1, step = 0) {
    const L = Object.assign({ hair: '#5A3A28', shirt: '#86D19A' }, look), big = Math.abs(ctx.getTransform().a) > K * 1.3;
    const f = figure(L, facing, step || 0, big); if (!f) return person0(ctx, x, y, look, facing, step);
    const h = PH * f.height / (f.height - 8 * f.width / 300), w = h * f.width / f.height, cx = x + 8, by = y + 15;
    ctx.fillStyle = 'rgba(8,26,18,.3)'; ctx.beginPath(); ctx.ellipse(cx + 0.8, by - 0.2, 5.4, 1.7, 0, 0, 7); ctx.fill();
    ctx.drawImage(f, cx - w / 2, by - h + 0.6, w, h);
  };
  const wheat0 = wheat;
  wheat = function (ctx, x, y, r, c, t) {
    const s = blades('p_wheat', '#E3BE48', 17); if (!s) return wheat0.apply(this, arguments);
    for (let i = 0; i < 2; i++) stand(ctx, s, x + 8 + (hs(r, c, i) - 0.5) * 3, y + 9 + i * 7, Math.sin((t || Date.now()) / 700 + c * 0.6 + r * 0.3 + i) * 0.06);
  };
  // Bâtiments : l'image prend la largeur du bâtiment, la porte tombe sur la case d'entrée
  const facade0 = facade;
  facade = function (ctx, b, x, y, w, h, o) {
    const name = 'b_' + (b.kind === 'house' ? 'house' + ((b.hue || 0) % 4) : b.kind), known = b.kind === 'house' || FACADE[b.kind] || b.kind === 'immeuble', img = known && art(name);
    if (!img) return facade0(ctx, b, x, y, w, h, o);
    const W = w * (b.kind === 'tower' ? 1.08 : 1.2), s = cutout(name, Math.round(W * img.naturalHeight / img.naturalWidth));
    const cx = x + w / 2 + (b.kind === 'immeuble' ? 4 : 0), by = y + h + 1.5;
    cast(ctx, s, cx, by - 3, 0.2);
    veil(ctx, cx - s.w / 2, by - s.h, cx + s.w / 2, by, () => stand(ctx, s, cx, by));
    if (o.hot) { ctx.fillStyle = `rgba(255,124,134,${0.2 + (o.pulse || 0) * 0.35})`; ctx.beginPath(); ctx.ellipse(cx, by - 7, 9, 9, 0, 0, 7); ctx.fill(); }
  };

  window.PMHD = { scene, K, U, art, gem, lamp, begin, later, flush, bank, floor, tuft, water, tree, bush, flower, sign, city, train, puff, rock, path, wall, person, facade, deco, plaza, prop, wheat, crop, lava, ice, grade, tilt, untilt, P3, hs, lighten, darken, at };
})();
