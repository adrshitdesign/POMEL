/* ═══ PokePoms en 3D (23 déc. 2026) ═══
   Une image par PokePom (public/legacy/mon/<id>.webp, 320 × 320, tournée vers la gauche, pieds en bas),
   générée en local avec ComfyUI. Remplace le dessin en pixels de PM_SPRITES partout où passe drawPokePom :
   équipe, combats, PokéDex, évolution, PvP, échanges. Si une image manque, l'ancien dessin revient.
   Changer une image = monter MON_V. */
(function () {
  const MON_V = 2, IMGS = {}, SHINY = {};
  const pixel = drawPokePom, pixelShape = drawPokePomSilhouette;
  function load(id) {
    let m = IMGS[id];
    if (!m) {
      m = IMGS[id] = { img: new Image(), ok: false, bad: !PM_DEX[id], wait: [] };
      const end = (ok) => { m.ok = ok; m.bad = !ok; m.wait.splice(0).forEach((f) => f()); };
      m.img.decoding = 'async'; m.img.onload = () => end(true); m.img.onerror = () => end(false);
      if (!m.bad) m.img.src = new URL('legacy/mon/' + id + '.webp?v=' + MON_V, document.baseURI).href;
    }
    return m;
  }
  // Chromatique : mêmes volumes, teinte tournée (gris inchangés), trois étincelles
  function shiny(id, img) {
    if (SHINY[id]) return SHINY[id];
    const cv = document.createElement('canvas'); cv.width = cv.height = 320;
    const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, 320, 320);
    const im = g.getImageData(0, 0, 320, 320), d = im.data;
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const r = d[i] / 255, v = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, v, b), mn = Math.min(r, v, b), c = mx - mn, l = (mx + mn) / 2;
      if (c < 0.06) continue;
      let h = mx === r ? ((v - b) / c + 6) % 6 : mx === v ? (b - r) / c + 2 : (r - v) / c + 4;
      h = (h + 2.52) % 6;
      const x = c * (1 - Math.abs(h % 2 - 1)), k = l - c / 2, q = h < 1 ? [c, x, 0] : h < 2 ? [x, c, 0] : h < 3 ? [0, c, x] : h < 4 ? [0, x, c] : h < 5 ? [x, 0, c] : [c, 0, x];
      for (let n = 0; n < 3; n++) d[i + n] = (q[n] + k) * 255;
    }
    g.putImageData(im, 0, 0);
    g.fillStyle = '#FFF6B0';
    [[34, 46, 17], [276, 66, 14], [256, 252, 12]].forEach(([x, y, s]) => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? s * 0.28 : s; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); });
    return (SHINY[id] = cv);
  }
  // Toile à la vraie taille de l'écran : net sur téléphone, sans changer la place prise dans la page
  function fit(cv) {
    const w0 = cv.clientWidth, want = Math.max(96, Math.min(320, Math.round((w0 || 160) * Math.min(3, window.devicePixelRatio || 1))));
    if (cv.width !== want || cv.height !== want) {
      cv.width = cv.height = want;
      if (w0 && cv.clientWidth !== w0) { cv.style.width = w0 + 'px'; cv.style.height = w0 + 'px'; }
    }
    cv.style.imageRendering = 'auto';
    return want;
  }
  /* ── Le type se lit d'un coup d'œil : halo de couleur autour du corps + particules (éclairs, braises, feuilles…).
     Image fixe dans les listes, animée en combat ; les légendaires ont en plus des rayons derrière eux. ── */
  const AURA = { plante: '#7BE05A', feu: '#FF7A1F', eau: '#38B6FF', electrique: '#FFE23A', air: '#E6F6FF', ombre: '#A04BFF', lumiere: '#FFE9A0', glace: '#9FEBFF', metal: '#D5DEE8' };
  const seedOf = (id) => { let h = 7; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  const rnd = (s, i) => { const x = Math.sin(s % 9973 * 12.9898 + i * 78.233) * 43758.5453; return x - Math.floor(x); };
  function star(g, x, y, r, w) { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? r * w : r; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); }
  const DRAW = {
    electrique(g, x, y, k, p, s) { // éclair en zigzag, qui saute
      const f = Math.floor(p * 9), a = Math.atan2(y - 165, x - 160) + (rnd(s, f) - 0.5), L = 30 + 26 * k, q = [[x, y]];
      for (let i = 1; i < 5; i++) { const d = L * i / 4 - L / 2, o = (i % 2 ? 1 : -1) * (6 + 5 * rnd(s, f + i)); q.push([x + Math.cos(a) * d - Math.sin(a) * o, y + Math.sin(a) * d + Math.cos(a) * o]); }
      q[0] = [x - Math.cos(a) * L / 2, y - Math.sin(a) * L / 2];
      g.lineJoin = 'miter'; g.lineCap = 'round';
      [['rgba(74,120,255,.55)', 9], ['#FFD91F', 5], ['#FFFDE8', 2]].forEach(([c, w]) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); q.forEach((v, i) => g[i ? 'lineTo' : 'moveTo'](v[0], v[1])); g.stroke(); });
    },
    feu(g, x, y, k, p) { y -= p * 46; const r = (6 + 6 * k) * (1 - p * 0.6); [['#FF5A12', 1], ['#FFC02E', 0.58]].forEach(([c, m]) => { const q = r * m; g.fillStyle = c; g.beginPath(); g.moveTo(x + Math.sin(p * 9) * 3, y - q * 2.1); g.quadraticCurveTo(x + q * 1.3, y - q * 0.3, x + q * 0.8, y + q * 0.6); g.quadraticCurveTo(x, y + q * 1.3, x - q * 0.8, y + q * 0.6); g.quadraticCurveTo(x - q * 1.3, y - q * 0.3, x + Math.sin(p * 9) * 3, y - q * 2.1); g.fill(); }); },
    eau(g, x, y, k, p) { y -= p * 30; const r = 5 + 6 * k; g.fillStyle = 'rgba(70,180,255,.78)'; g.strokeStyle = '#E4F8FF'; g.lineWidth = 2; g.beginPath(); if (k > 0.5) g.arc(x, y, r, 0, 7); else { g.moveTo(x, y - r * 1.9); g.quadraticCurveTo(x + r * 1.5, y + r * 0.2, x, y + r); g.quadraticCurveTo(x - r * 1.5, y + r * 0.2, x, y - r * 1.9); } g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.24, 0, 7); g.fill(); },
    plante(g, x, y, k, p, s) { g.save(); g.translate(x + Math.sin(p * 6.28) * 7, y + p * 24); g.rotate(rnd(s, 3) * 6 + p * 2.4); const r = 9 + 7 * k; g.fillStyle = k > 0.5 ? '#6FD14A' : '#3FA63A'; g.beginPath(); g.moveTo(-r, 0); g.quadraticCurveTo(0, -r * 0.95, r, 0); g.quadraticCurveTo(0, r * 0.95, -r, 0); g.fill(); g.strokeStyle = 'rgba(240,255,220,.75)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-r, 0); g.lineTo(r * 0.8, 0); g.stroke(); g.restore(); },
    air(g, x, y, k, p) { const r = 13 + 11 * k, d = p * 22 - 11; g.lineCap = 'round'; [['rgba(120,170,215,.55)', 6], ['#FFFFFF', 3]].forEach(([c, w]) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x - r * 1.9 + d, y + r * 0.5); g.quadraticCurveTo(x + d, y + r * 0.7, x + r * 0.7 + d, y); g.arc(x + r * 0.2 + d, y - r * 0.1, r * 0.5, 0.2, -3.9, true); g.stroke(); }); },
    ombre(g, x, y, k, p) { y -= p * 38; const r = (10 + 9 * k) * (1 - p * 0.45); g.fillStyle = 'rgba(44,14,84,.8)'; g.beginPath(); g.moveTo(x + Math.sin(p * 7) * 7, y - r * 2.4); g.quadraticCurveTo(x + r * 1.7, y, x, y + r); g.quadraticCurveTo(x - r * 1.7, y, x + Math.sin(p * 7) * 7, y - r * 2.4); g.fill(); g.strokeStyle = 'rgba(184,110,255,.85)'; g.lineWidth = 2; g.stroke(); },
    lumiere(g, x, y, k, p) { const r = (9 + 10 * k) * (0.6 + 0.4 * Math.sin(p * 6.28)); g.fillStyle = '#FFD65A'; star(g, x, y, r * 1.25, 0.24); g.fillStyle = '#FFFDEE'; star(g, x, y, r * 0.72, 0.3); },
    glace(g, x, y, k, p) { g.save(); g.translate(x, y + p * 22); g.rotate(p * 1.6 + k); const r = 9 + 7 * k; [['rgba(60,150,220,.7)', 5], ['#F3FDFF', 2.4]].forEach(([c, w]) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; for (let i = 0; i < 3; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(-r, 0); g.lineTo(r, 0); [-1, 1].forEach((q) => { g.moveTo(q * r * 0.55, 0); g.lineTo(q * r * 0.85, r * 0.32); g.moveTo(q * r * 0.55, 0); g.lineTo(q * r * 0.85, -r * 0.32); }); g.stroke(); } }); g.restore(); },
    metal(g, x, y, k, p) { // boulons d'acier et reflets
      if (k > 0.62) { const r = (10 + 9 * k) * (0.55 + 0.45 * Math.sin(p * 6.28)); g.fillStyle = '#FFFFFF'; star(g, x, y, r, 0.16); return; }
      g.save(); g.translate(x, y); g.rotate(p * 1.2 + k * 5); const r = 8 + 6 * k; g.fillStyle = '#8D99A8'; g.strokeStyle = '#F2F6FA'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < 6; i++) g[i ? 'lineTo' : 'moveTo'](Math.cos(i * 1.047) * r, Math.sin(i * 1.047) * r); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#4A5563'; g.beginPath(); g.arc(0, 0, r * 0.4, 0, 7); g.fill(); g.restore(); },
  };
  function particles(g, id, type, t, front) {
    const f = DRAW[type]; if (!f) return;
    const s = seedOf(id), N = 9;
    for (let i = 0; i < N; i++) {
      if ((i % 3 === 0) !== front) continue;
      const k = rnd(s, i), a = (i + 0.25 + rnd(s, i + 20) * 0.5) / N * Math.PI * 2, p = (rnd(s, i + 40) + t / (2200 + 900 * k)) % 1;
      g.save(); g.globalAlpha = Math.min(1, Math.sin(Math.PI * Math.min(0.94, Math.max(0.06, p))) * 1.7);
      f(g, 160 + Math.cos(a) * (122 + 14 * k), 166 + Math.sin(a) * (118 + 14 * k), k, p, s + i * 13); g.restore();
    }
  }
  function rays(g, col, t) { // derrière un légendaire
    g.save(); g.translate(160, 165); g.rotate(t / 9000);
    const q = g.createRadialGradient(0, 0, 30, 0, 0, 158); q.addColorStop(0, col); q.addColorStop(0.55, col + '88'); q.addColorStop(1, col + '00'); g.fillStyle = q; g.globalAlpha = 0.62;
    for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); g.beginPath(); g.moveTo(-5, 0); g.lineTo(i % 2 ? -15 : -26, -158); g.lineTo(i % 2 ? 15 : 26, -158); g.lineTo(5, 0); g.fill(); }
    g.restore();
  }
  const mine = (cv) => /^(pm-battle-player|pvp-active-me)$/.test(cv.id); // de ton côté : il regarde l'adversaire
  function paint(cv, id, mode) {
    if (!cv || !id) return;
    const m = load(id), tag = id + '|' + mode; cv.dataset.mon = tag;
    if (!m.ok && !m.bad) { m.wait.push(() => { if (cv.dataset.mon === tag) paint(cv, id, mode); }); const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height); return; }
    if (m.bad) { if (cv.width !== 64 && cv.width !== 48) cv.width = cv.height = 64; cv.style.imageRendering = 'pixelated'; return mode === 'shape' ? pixelShape(cv, id) : pixel(cv, id); }
    const n = fit(cv), g = cv.getContext('2d'), flip = mine(cv), battle = /^(pm-battle-|pvp-active-)/.test(cv.id);
    let src = mode === 'shiny' ? shiny(id, m.img) : m.img, w = 320;
    while (w / 2 >= n) { const t = document.createElement('canvas'); t.width = t.height = w / 2; const q = t.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(src, 0, 0, w / 2, w / 2); src = t; w /= 2; }
    if (mode === 'shape') {
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, n, n); g.imageSmoothingQuality = 'high'; if (flip) { g.translate(n, 0); g.scale(-1, 1); }
      g.drawImage(src, 0, 0, n, n); g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, n, n); g.globalCompositeOperation = 'source-over'; return;
    }
    const P = PM_DEX[id], col = AURA[P.type] || '#FFFFFF';
    // le corps et son halo ne changent pas : une seule image gardée, seules les particules bougent
    const body = document.createElement('canvas'); body.width = body.height = n;
    { const b = body.getContext('2d'); b.imageSmoothingQuality = 'high'; if (flip) { b.translate(n, 0); b.scale(-1, 1); } b.shadowColor = col; b.shadowBlur = n * 0.055; b.drawImage(src, 0, 0, n, n); b.shadowBlur = n * 0.02; b.drawImage(src, 0, 0, n, n); b.shadowColor = 'transparent'; b.drawImage(src, 0, 0, n, n); }
    const frame = (t) => {
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, n, n);
      if (battle) { g.save(); g.translate(n / 2, n * 0.955); g.scale(1, 0.13); const q = g.createRadialGradient(0, 0, 0, 0, 0, n * 0.34); q.addColorStop(0, 'rgba(10,30,18,.5)'); q.addColorStop(0.6, 'rgba(10,30,18,.3)'); q.addColorStop(1, 'rgba(10,30,18,0)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, n * 0.34, 0, 7); g.fill(); g.restore(); }
      g.save(); g.scale(n / 320, n / 320); if (P.legendary) rays(g, col, t); particles(g, id, P.type, t, false); g.restore();
      g.drawImage(body, 0, 0);
      g.save(); g.scale(n / 320, n / 320); particles(g, id, P.type, t, true); g.restore();
    };
    frame(0);
    if (!battle || document.documentElement.dataset.motion === 'reduce') return; // réglage « animations » du site
    const run = (cv._auraRun = (cv._auraRun || 0) + 1); let last = 0;
    const loop = (t) => { if (cv._auraRun !== run || cv.dataset.mon !== tag || !cv.isConnected) return; if (t - last > 45) { last = t; frame(t); } requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  drawPokePom = function (cv, id) { paint(cv, id, cv && window.pmIsShiny && window.pmIsShiny(cv, id) ? 'shiny' : 'n'); };
  drawPokePomSilhouette = function (cv, id) { paint(cv, id, 'shape'); };
  window.pmMonLoad = load;
})();
