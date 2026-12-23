/* ═══════════════════════════════════════════════════════════════════════════
   POKEPOM — INTÉRIEURS ET DIALOGUES FAÇON DS (déc. 2026)
   Chargé après pommon-s4.js.
   · Entrer dans un bâtiment (Centre, Boutique, Dojo, Arène, Ligue, lieux spéciaux) affiche
     la pièce dessinée, l'hôte derrière son comptoir, une bulle de dialogue et un menu.
   · Les pages existantes (arènes, objets, dojo, ligue) gardent leur contenu, habillé en panneaux clairs.
   · La boîte de dialogue des panneaux et PNJ passe au style DS (texte qui s'écrit, ▼).
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (!window.PMHD) return;
  const PMHD = window.PMHD, K = PMHD.K;
  const SW = 320, SH = 136; // taille logique d'une pièce

  /* ── petits outils de dessin (repère logique, en pixels de 16 par case) ── */
  const LINE = 'rgba(34,26,44,.75)';
  function box(g, x, y, w, d, h, top, front, o = {}) {
    // boîte vue de 3/4 : dessus (profondeur d) puis face avant (hauteur h)
    const tg = g.createLinearGradient(0, y, 0, y + d); tg.addColorStop(0, PMHD.lighten(top, 0.12)); tg.addColorStop(1, top);
    g.fillStyle = tg; g.fillRect(x, y, w, d);
    const fg = g.createLinearGradient(0, y + d, 0, y + d + h); fg.addColorStop(0, front); fg.addColorStop(1, PMHD.darken(front, 0.22));
    g.fillStyle = fg; g.fillRect(x, y + d, w, h);
    g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x + 0.5, y + d, w - 1, 0.6);
    g.strokeStyle = LINE; g.lineWidth = 0.6; g.strokeRect(x + 0.3, y + 0.3, w - 0.6, d + h - 0.6); g.beginPath(); g.moveTo(x, y + d); g.lineTo(x + w, y + d); g.stroke();
    if (!o.noShadow) { g.fillStyle = 'rgba(20,10,30,.22)'; g.fillRect(x + 1, y + d + h, w + 2, 2.5); }
  }
  function floorTiles(g, y0, a, b, size = 16) {
    for (let r = 0; y0 + r * size < SH; r++) for (let c = 0; c * size < SW; c++) { g.fillStyle = (r + c) % 2 ? a : b; g.fillRect(c * size, y0 + r * size, size, size); }
    const sh = g.createLinearGradient(0, y0, 0, y0 + 20); sh.addColorStop(0, 'rgba(20,10,30,.25)'); sh.addColorStop(1, 'rgba(20,10,30,0)'); g.fillStyle = sh; g.fillRect(0, y0, SW, 20);
  }
  function wall(g, h, col, band) {
    const wg = g.createLinearGradient(0, 0, 0, h); wg.addColorStop(0, PMHD.darken(col, 0.08)); wg.addColorStop(1, col);
    g.fillStyle = wg; g.fillRect(0, 0, SW, h);
    if (band) { g.fillStyle = band; g.fillRect(0, h - 16, SW, 10); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, h - 16, SW, 0.8); }
    g.fillStyle = PMHD.darken(col, 0.35); g.fillRect(0, h - 6, SW, 6); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(0, h - 6, SW, 0.7);
  }
  function plant(g, x, y) {
    box(g, x - 6, y - 4, 12, 3, 8, '#C8784A', '#A85A34');
    [[-5, -10, 7], [5, -11, 7], [0, -16, 8], [-2, -7, 6]].forEach(([dx, dy, r], i) => { g.fillStyle = ['#2C8A48', '#3E9E58', '#62BC6A', '#2C8A48'][i]; g.beginPath(); g.arc(x + dx, y + dy, r, 0, 7); g.fill(); g.strokeStyle = LINE; g.lineWidth = 0.5; g.stroke(); });
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(x - 2, y - 19, 3, 0, 7); g.fill();
  }
  function windowPane(g, x, y, w, h) {
    g.fillStyle = '#7A5A3A'; g.fillRect(x - 2, y - 2, w + 4, h + 4);
    const sg = g.createLinearGradient(x, y, x + w, y + h); sg.addColorStop(0, '#DFF2FF'); sg.addColorStop(1, '#7FB4E0'); g.fillStyle = sg; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.moveTo(x + 3, y + h); g.lineTo(x + 9, y); g.lineTo(x + 13, y); g.lineTo(x + 7, y + h); g.fill();
    g.fillStyle = '#7A5A3A'; g.fillRect(x + w / 2 - 0.8, y, 1.6, h); g.strokeStyle = LINE; g.lineWidth = 0.6; g.strokeRect(x - 2, y - 2, w + 4, h + 4);
  }
  // dans une pièce, les personnages sont dessinés plus grands que sur la carte
  const ZP = 1.7;
  function bigPerson(g, x, feetY, look, facing) { g.save(); g.translate(x, feetY); g.scale(ZP, ZP); PMHD.person(g, -8, -14.8, look, facing, 0, 0); g.restore(); }
  function host(g, x, feetY, look, facing = 1) { bigPerson(g, x, feetY, look, facing); }

  /* ── les pièces ── */
  const ROOMS = {
    centre: {
      place: 'Centre PokePom', host: 'Infirmière Pomme', look: { g: 'f', shirt: '#FFFFFF', hair: '#E86A8A', scarf: '#FF7C86', pants: '#F2B8C4' },
      line: 'Bienvenue au Centre PokePom ! Ici, on soigne tes PokePoms et on range ton équipe.',
      draw(g, t, st) {
        wall(g, 58, '#F8E6E8', '#FF9FB0');
        windowPane(g, 24, 12, 30, 22); windowPane(g, 266, 12, 30, 22);
        // affiche avec le logo
        g.fillStyle = '#FFFFFF'; g.fillRect(70, 10, 26, 30); g.strokeStyle = LINE; g.lineWidth = 0.6; g.strokeRect(70, 10, 26, 30);
        g.fillStyle = '#F5CF4A'; g.beginPath(); g.arc(83, 22, 8, 0, 7); g.fill(); g.fillStyle = '#FF7C86'; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(83, 22); g.arc(83, 22, 6.5, i * 0.785, i * 0.785 + 0.6); g.fill(); }
        floorTiles(g, 58, '#F4EEE4', '#E8DFD0');
        host(g, 160, 70, this.look);
        box(g, 92, 64, 136, 9, 22, '#FFFFFF', '#FF8FA0');
        g.fillStyle = '#FFFFFF'; g.fillRect(150, 77, 20, 8); g.fillStyle = '#FF7C86'; g.fillRect(158, 78, 4, 6); g.fillRect(157, 79.5, 6, 3); // croix
        // machine de soin sur le comptoir
        box(g, 190, 52, 30, 8, 12, '#D8DCE6', '#A8AEBA', { noShadow: true });
        const heal = st.heal && t - st.heal < 1800;
        for (let i = 0; i < 6; i++) { const on = heal && Math.floor((t - st.heal) / 150) % 6 >= i; g.fillStyle = on ? '#FFF1A0' : '#FF7C86'; g.beginPath(); g.arc(195 + (i % 3) * 10, 54 + Math.floor(i / 3) * 4, 1.8, 0, 7); g.fill(); }
        if (heal) { g.fillStyle = `rgba(255,240,160,${0.35 + Math.sin(t / 80) * 0.15})`; g.beginPath(); g.arc(205, 58, 16, 0, 7); g.fill(); }
        plant(g, 20, 90); plant(g, 300, 90);
        box(g, 30, 104, 44, 8, 10, '#8FC0E8', '#5E8EC0'); box(g, 246, 104, 44, 8, 10, '#8FC0E8', '#5E8EC0'); // banquettes
      },
    },
    itemShop: {
      place: 'Boutique d’objets', host: 'Vendeur Kumquat', look: { g: 'm', shirt: '#2F8C9C', hair: '#4A3020', scarf: '#F5CF4A' },
      line: 'Bonjour ! Un objet pour ton équipe ? Un seul objet par PokePom, mais tu peux l’échanger quand tu veux.',
      draw(g) {
        wall(g, 58, '#E4F0EA', '#9FD4C8');
        // étagères pleines
        [[12, 8], [222, 8]].forEach(([sx, sy]) => {
          for (let k = 0; k < 3; k++) {
            const y = sy + k * 15; g.fillStyle = '#8A5E3A'; g.fillRect(sx, y + 11, 86, 3); g.strokeStyle = LINE; g.lineWidth = 0.5; g.strokeRect(sx, y + 11, 86, 3);
            for (let i = 0; i < 9; i++) { const c = ['#FF7C86', '#5BB3D6', '#F5CF4A', '#86D19A', '#B79CFF'][(i + k * 2) % 5]; g.fillStyle = c; g.fillRect(sx + 2 + i * 9.4, y + 3 + (i % 2), 7, 8 - (i % 2)); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(sx + 3 + i * 9.4, y + 4, 1.5, 5); g.strokeStyle = LINE; g.strokeRect(sx + 2 + i * 9.4, y + 3 + (i % 2), 7, 8 - (i % 2)); }
          }
        });
        g.fillStyle = '#F5CF4A'; g.fillRect(132, 8, 56, 16); g.strokeStyle = LINE; g.lineWidth = 0.6; g.strokeRect(132, 8, 56, 16);
        g.fillStyle = '#2A2230'; g.font = '700 9px sans-serif'; g.textAlign = 'center'; g.fillText('BOUTIQUE', 160, 19.5); g.textAlign = 'left';
        for (let r = 0; r * 10 + 58 < SH; r++) { g.fillStyle = r % 2 ? '#D8B888' : '#CFAE7C'; g.fillRect(0, 58 + r * 10, SW, 10); g.fillStyle = 'rgba(90,60,30,.25)'; g.fillRect(0, 58 + r * 10, SW, 0.6); for (let c = (r % 2) * 20; c < SW; c += 40) g.fillRect(c, 58 + r * 10, 0.6, 10); }
        host(g, 160, 70, this.look);
        box(g, 100, 64, 120, 9, 22, '#E8C890', '#2F8C9C');
        box(g, 186, 56, 18, 8, 8, '#4A4E57', '#2A2D33', { noShadow: true }); g.fillStyle = '#86D19A'; g.fillRect(189, 57, 12, 4); // caisse
        plant(g, 20, 100); plant(g, 300, 100);
      },
    },
    dojo: {
      place: 'Dojo', host: 'Maître Yuzu', look: { g: 'm', shirt: '#F4EFE6', hair: '#D8D0C0', scarf: '#9A3A28', pants: '#2A2A3A' },
      line: 'Un disciple, un art. Choisis un PokePom de niveau 10 ou plus et je lui apprendrai une technique.',
      draw(g) {
        wall(g, 60, '#C8A070');
        for (let x = 8; x < SW; x += 44) { g.fillStyle = '#FBF6E8'; g.fillRect(x, 6, 36, 40); g.strokeStyle = '#6A4A2A'; g.lineWidth = 1; g.strokeRect(x, 6, 36, 40); g.lineWidth = 0.5; for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(x + i * 12, 6); g.lineTo(x + i * 12, 46); g.stroke(); } for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(x, 6 + i * 10); g.lineTo(x + 36, 6 + i * 10); g.stroke(); } }
        // rouleau
        g.fillStyle = '#F8F2E2'; g.fillRect(150, 4, 20, 40); g.fillStyle = '#6A4A2A'; g.fillRect(148, 3, 24, 2.5); g.fillRect(148, 44, 24, 2.5); g.strokeStyle = LINE; g.lineWidth = 0.6; g.strokeRect(150, 4, 20, 40);
        g.fillStyle = '#2A2230'; g.font = '700 14px serif'; g.textAlign = 'center'; g.fillText('道', 160, 30); g.textAlign = 'left';
        // tatamis
        for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) { const x = c * 64 + (r % 2 ? -32 : 0), y = 60 + r * 26; g.fillStyle = (r + c) % 2 ? '#C8C890' : '#D4D49C'; g.fillRect(x, y, 64, 26); g.strokeStyle = '#4A5A2A'; g.lineWidth = 1.2; g.strokeRect(x + 0.6, y + 0.6, 62.8, 24.8); }
        g.fillStyle = 'rgba(20,10,30,.22)'; g.fillRect(0, 60, SW, 6);
        // lanternes
        [40, 280].forEach((x) => { g.fillStyle = '#2A2230'; g.fillRect(x - 0.5, 0, 1, 8); g.fillStyle = '#E8503A'; g.beginPath(); g.ellipse(x, 16, 7, 9, 0, 0, 7); g.fill(); g.strokeStyle = LINE; g.stroke(); g.fillStyle = 'rgba(255,230,150,.6)'; g.fillRect(x - 5, 12, 10, 1); g.fillRect(x - 5, 18, 10, 1); });
        host(g, 160, 84, this.look);
      },
    },
    gym: {
      place: 'Arènes', host: 'Guide des arènes', look: { shirt: '#3A5A9A', hair: '#8A5A2A', cap: '#E0403A', pants: '#2A3A5A' },
      line: 'Les champions t’attendent ! Tu peux gagner un combat d’arène par jour : choisis bien ton adversaire.',
      draw(g, t) {
        wall(g, 50, '#2E3A5E');
        const cols = ['#4FB85A', '#3E9AE8', '#E8603A', '#F5CF4A', '#9DC8E8', '#8A6AC8', '#C84A5A'];
        cols.forEach((c, i) => { const x = 18 + i * 42; g.fillStyle = c; g.beginPath(); g.moveTo(x, 4); g.lineTo(x + 22, 4); g.lineTo(x + 22, 30); g.lineTo(x + 11, 25); g.lineTo(x, 30); g.closePath(); g.fill(); g.strokeStyle = LINE; g.lineWidth = 0.6; g.stroke(); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(x + 2, 6, 3, 18); });
        floorTiles(g, 50, '#D8DCE6', '#C8CDD8', 20);
        // grand emblème au sol
        g.save(); g.translate(160, 100); g.scale(1, 0.42);
        g.fillStyle = '#F5CF4A'; g.beginPath(); g.arc(0, 0, 46, 0, 7); g.fill(); g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(0, 0, 38, 0, 7); g.fill();
        g.fillStyle = '#E0403A'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 14 : 32; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill();
        g.restore();
        // statues
        [[40, 70], [280, 70]].forEach(([x, y]) => { box(g, x - 10, y, 20, 6, 14, '#E6E8EE', '#A8AEBA'); g.fillStyle = '#C8CCD6'; g.beginPath(); g.arc(x, y - 6, 8, 0, 7); g.fill(); g.strokeStyle = LINE; g.lineWidth = 0.6; g.stroke(); g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(x - 3, y - 9, 2.5, 0, 7); g.fill(); });
        host(g, 160, 74, this.look);
      },
    },
    league: {
      place: 'Ligue PokePom', host: 'Huissière Bergamote', look: { g: 'f', shirt: '#6A4A9A', hair: '#D8D0C0', scarf: '#F5CF4A', pants: '#3A2A5A' },
      line: 'Seuls les dresseurs qui ont battu les sept arènes peuvent entrer dans la Ligue. Le Conseil t’attend.',
      draw(g) {
        wall(g, 58, '#4A3A78', '#F5CF4A');
        [30, 110, 210, 290].forEach((x) => { box(g, x - 9, 0, 18, 4, 54, '#E8DCF4', '#C8B8E0', { noShadow: true }); });
        floorTiles(g, 58, '#3A2E5E', '#33285A');
        // tapis rouge
        g.fillStyle = '#C8303A'; g.fillRect(136, 58, 48, 78); g.fillStyle = '#F5CF4A'; g.fillRect(136, 58, 2, 78); g.fillRect(182, 58, 2, 78);
        // trophées
        [[70, 74], [250, 74]].forEach(([x, y]) => { box(g, x - 10, y, 20, 6, 12, '#F2EEE4', '#C8C0B0'); g.fillStyle = '#F5CF4A'; g.beginPath(); g.moveTo(x - 6, y - 14); g.lineTo(x + 6, y - 14); g.lineTo(x + 3, y - 4); g.lineTo(x - 3, y - 4); g.closePath(); g.fill(); g.fillRect(x - 1, y - 4, 2, 3); g.fillRect(x - 4, y - 1.5, 8, 2); g.strokeStyle = LINE; g.lineWidth = 0.5; g.stroke(); });
        host(g, 160, 76, this.look);
      },
    },
    pension: {
      place: 'Pension PokePom', host: 'Mamie Clémentine', look: { g: 'f', shirt: '#E8A23A', hair: '#E8E4DC', scarf: '#86D19A', pants: '#6A4A2A' },
      line: 'Je garde tes PokePoms pendant que tu te promènes. Deux PokePoms qui s’entendent bien… parfois, on trouve un œuf !',
      draw(g) {
        wall(g, 58, '#F2E4C8', '#E8A23A'); windowPane(g, 40, 12, 30, 22); windowPane(g, 250, 12, 30, 22);
        for (let r = 0; r * 10 + 58 < SH; r++) { g.fillStyle = r % 2 ? '#C89A64' : '#BE905A'; g.fillRect(0, 58 + r * 10, SW, 10); g.fillStyle = 'rgba(90,60,30,.25)'; g.fillRect(0, 58 + r * 10, SW, 0.6); }
        g.fillStyle = '#E86A5A'; g.beginPath(); g.ellipse(160, 108, 70, 20, 0, 0, 7); g.fill(); g.fillStyle = '#F2C064'; g.beginPath(); g.ellipse(160, 108, 58, 15, 0, 0, 7); g.fill();
        host(g, 160, 78, this.look);
        box(g, 110, 66, 100, 8, 18, '#F4E8D0', '#C88A54');
        // œuf dans son panier
        g.fillStyle = '#A8764A'; g.beginPath(); g.ellipse(196, 64, 9, 4, 0, 0, 7); g.fill(); g.fillStyle = '#FFF6E6'; g.beginPath(); g.ellipse(196, 59, 5, 6.5, 0, 0, 7); g.fill(); g.fillStyle = '#86D19A'; g.beginPath(); g.arc(194, 58, 1.4, 0, 7); g.arc(198, 61, 1.2, 0, 7); g.fill();
        plant(g, 20, 96); plant(g, 300, 96);
      },
    },
    tower: {
      place: 'Tour de combat', host: 'Arbitre Cédrat', look: { g: 'm', shirt: '#2A2C30', hair: '#4A3020', scarf: '#F5CF4A', pants: '#2A2C30' },
      line: 'Des étages sans fin, des adversaires de plus en plus forts. Tous les cinq étages, un champion revient se venger.',
      draw(g) {
        wall(g, 54, '#2A2D33', '#F5CF4A');
        for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(245,207,74,.18)'; g.fillRect(12 + i * 52, 6, 30, 38); g.strokeStyle = 'rgba(245,207,74,.5)'; g.lineWidth = 0.6; g.strokeRect(12 + i * 52, 6, 30, 38); }
        floorTiles(g, 54, '#4A4E57', '#42464F', 20);
        g.fillStyle = 'rgba(245,207,74,.6)'; g.fillRect(40, 96, 240, 1.4); g.fillRect(40, 124, 240, 1.4); g.fillRect(40, 96, 1.4, 28); g.fillRect(278.6, 96, 1.4, 28);
        host(g, 160, 78, this.look);
        box(g, 122, 66, 76, 7, 16, '#5A5E68', '#2A2D33');
      },
    },
    trades: {
      place: 'Salle des échanges', host: 'Hôtesse Mandarine', look: { g: 'f', shirt: '#F28C5B', hair: '#2A2A3A', scarf: '#FFFFFF' },
      line: 'Échange tes PokePoms avec tes collègues ! Propose un échange, ils te répondent quand ils passent.',
      draw(g) {
        wall(g, 58, '#E4ECF8', '#5BB3D6'); windowPane(g, 30, 12, 30, 22); windowPane(g, 260, 12, 30, 22);
        floorTiles(g, 58, '#F2F4F8', '#E2E6EE');
        [[96, 92], [224, 92]].forEach(([x, y]) => { g.fillStyle = '#5BB3D6'; g.beginPath(); g.ellipse(x, y, 22, 8, 0, 0, 7); g.fill(); g.fillStyle = '#BFE8FF'; g.beginPath(); g.ellipse(x, y - 1, 17, 5.5, 0, 0, 7); g.fill(); g.strokeStyle = LINE; g.lineWidth = 0.6; g.beginPath(); g.ellipse(x, y, 22, 8, 0, 0, 7); g.stroke(); });
        g.strokeStyle = '#5BB3D6'; g.lineWidth = 2; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(120, 90); g.lineTo(200, 90); g.stroke(); g.setLineDash([]);
        host(g, 160, 72, this.look);
        box(g, 132, 62, 56, 8, 18, '#FFFFFF', '#5BB3D6');
      },
    },
  };

  function drawRoom(cv, kind, st) {
    const room = ROOMS[kind]; if (!room || !cv.isConnected) return;
    const g = cv.getContext('2d'); g.setTransform(K, 0, 0, K, 0, 0); g.imageSmoothingEnabled = true;
    const t = Date.now();
    room.draw.call(room, g, t, st);
    // le joueur, de dos, au premier plan
    const av = PM_AVATARS.find((a) => a.id === _pmMapAvatar) || {};
    bigPerson(g, 160, 128, { shirt: av.body || '#D9403A', hair: av.hair || '#2A2A3A', skin: av.skin, cap: '#F5CF4A', bag: '#1F3F8F', scarf: '#F6EBD3' }, 0);
    // lumière douce et coins assombris
    const vg = g.createRadialGradient(SW / 2, SH * 0.45, SH * 0.3, SW / 2, SH * 0.5, SW * 0.62); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(20,10,30,.32)');
    g.fillStyle = vg; g.fillRect(0, 0, SW, SH);
    const lg = g.createLinearGradient(0, 0, SW * 0.6, SH); lg.addColorStop(0, 'rgba(255,245,200,.16)'); lg.addColorStop(1, 'rgba(255,245,200,0)'); g.fillStyle = lg; g.fillRect(0, 0, SW, SH);
  }
  let animTimer = null;
  function mountRoom(root, kind, st) {
    const cv = root.querySelector('.pm-int-scene'); if (!cv) return;
    cv.width = SW * K; cv.height = SH * K;
    drawRoom(cv, kind, st);
    clearInterval(animTimer);
    animTimer = setInterval(() => { if (!cv.isConnected) { clearInterval(animTimer); return; } if (st.heal && Date.now() - st.heal < 2000) drawRoom(cv, kind, st); }, 60);
  }

  /* ── texte qui s'écrit, comme dans les jeux ── */
  let typing = null;
  function typeInto(el, text, speed = 16) {
    if (typing) clearInterval(typing.id);
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { el.textContent = text; typing = null; return; }
    let i = 0; el.textContent = '';
    typing = { el, text, id: setInterval(() => { i += 2; el.textContent = text.slice(0, i); if (i >= text.length) { clearInterval(typing.id); typing = null; } }, speed) };
  }
  function finishTyping() { if (!typing) return false; clearInterval(typing.id); typing.el.textContent = typing.text; typing = null; return true; }

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  function headerHtml(kind, place, hostName) {
    const R = ROOMS[kind];
    return `<div class="pm-int" data-kind="${kind}">
      <div class="pm-int-stage"><canvas class="pm-int-scene" aria-hidden="true"></canvas>
        <div class="pm-int-place">${esc(place || R.place)}</div>
        <button type="button" class="pm-int-out" data-int-out>Sortir</button></div>
      <div class="pm-int-talk" role="status"><span class="pm-int-name">${esc(hostName || R.host)}</span><p class="pm-int-line"></p><i aria-hidden="true">▼</i></div>
    </div>`;
  }
  function bindHeader(root, kind, line, st) {
    mountRoom(root, kind, st);
    typeInto(root.querySelector('.pm-int-line'), line || ROOMS[kind].line);
    root.querySelector('.pm-int-talk').addEventListener('click', finishTyping);
    root.querySelector('[data-int-out]').addEventListener('click', () => { clearInterval(animTimer); pmGoTo('home'); });
  }
  function say(root, text, who) { const el = root.querySelector('.pm-int-line'); if (el) typeInto(el, text); if (who) { const n = root.querySelector('.pm-int-name'); if (n) n.textContent = who; } }

  // menu façon DS : flèches + Entrée, ou clic
  function menuHtml(items) {
    return `<div class="pm-int-menu" role="menu">${items.map((it, i) => `<button type="button" role="menuitem" class="pm-int-item${it.off ? ' off' : ''}" data-i="${i}"${it.off ? ' aria-disabled="true"' : ''}>
      <span class="pm-int-ico" aria-hidden="true">${it.ico}</span><span class="pm-int-txt"><b>${esc(it.label)}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</span><span class="pm-int-arrow" aria-hidden="true">▶</span></button>`).join('')}</div>`;
  }
  function bindMenu(root, items, onPick) {
    const btns = [...root.querySelectorAll('.pm-int-item')];
    btns.forEach((b) => b.addEventListener('click', () => { const it = items[+b.dataset.i]; if (!it.off) onPick(it, b); else if (it.why) onPick({ say: it.why }); }));
    const key = (e) => {
      if (!root.isConnected) { document.removeEventListener('keydown', key); return; }
      if (document.getElementById('pm-lore-overlay') || document.querySelector('.pm-s4-modal')) return;
      const cur = btns.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = cur < 0 ? 0 : (cur + (e.key === 'ArrowDown' ? 1 : -1) + btns.length) % btns.length; btns[n].focus(); }
      else if (e.key === 'Escape') { pmGoTo('home'); }
    };
    document.addEventListener('keydown', key);
    setTimeout(() => btns[0] && btns[0].focus({ preventScroll: true }), 50);
  }

  /* ── Centre PokePom ── */
  function avatarStrip() {
    return `<div class="pm-int-panel"><h3>Changer de personnage</h3><div class="pm-int-avs">${PM_AVATARS.map((av) => `<button type="button" class="pm-int-av${_pmMapAvatar === av.id ? ' on' : ''}" data-av="${av.id}"><canvas width="${40 * K}" height="${48 * K}"></canvas><span>${esc(av.label)}</span></button>`).join('')}</div></div>`;
  }
  function drawAvatars(root) {
    root.querySelectorAll('.pm-int-av').forEach((b) => {
      const av = PM_AVATARS.find((a) => a.id === b.dataset.av), cv = b.querySelector('canvas'), g = cv.getContext('2d');
      g.setTransform(K, 0, 0, K, 0, 0); g.clearRect(0, 0, 40, 48);
      PMHD.person(g, 12, 22, { shirt: av.body, hair: av.hair, skin: av.skin, cap: '#F5CF4A', bag: '#1F3F8F', scarf: '#F6EBD3' }, 1, 0, 0);
      b.addEventListener('click', () => { _pmMapAvatar = av.id; window._pmShowCentreMenu(); });
    });
  }
  window._pmShowCentreMenu = function () {
    const page = document.getElementById('page-pokepom'); if (!page) return;
    const p = pmGetPlayer(); if (!p) return;
    const st = {};
    const items = [
      { id: 'heal', ico: '✚', label: 'Soigner l’équipe', sub: 'Remet tes PokePoms en pleine forme' },
      { id: 'team', ico: '⇄', label: 'Gérer l’équipe', sub: `${(p.team || []).length} PokePom${(p.team || []).length > 1 ? 's' : ''} dans l’équipe` },
      { id: 'dex', ico: '▤', label: 'PomeDex', sub: `${p.collection.length} / ${PM_DEX_IDS.length} capturés` },
      { id: 'info', ico: '?', label: 'Infos et guide', sub: 'Types, arènes, astuces' },
      { id: 'out', ico: '↩', label: 'Sortir', sub: 'Retour à la carte' },
    ];
    page.innerHTML = `<div class="pm-wrap pm-in">${headerHtml('centre')}${menuHtml(items)}${avatarStrip()}</div>`;
    const root = page.querySelector('.pm-wrap');
    bindHeader(root, 'centre', null, st);
    drawAvatars(root);
    bindMenu(root, items, (it) => {
      if (it.say) return say(root, it.say);
      if (it.id === 'heal') { st.heal = Date.now(); window.pmS4Heal(); pmSaveNow(); say(root, 'Un instant… Voilà ! Tes PokePoms sont en pleine forme. Reviens quand tu veux !'); return; }
      if (it.id === 'team') return pmGoTo('team');
      if (it.id === 'dex') return pmGoTo('collection');
      if (it.id === 'info') return pmGoTo('info');
      if (it.id === 'out') return pmGoTo('home');
    });
  };

  /* ── Arènes, Boutique, Dojo, Ligue : la pièce au-dessus du contenu existant ── */
  const _renderPage = window.pmRenderPage;
  window.pmRenderPage = function () {
    const r = _renderPage.apply(this, arguments);
    try {
      const kind = { gym: 'gym', itemShop: 'itemShop', dojo: 'dojo', league: 'league' }[_pmView];
      const page = document.getElementById('page-pokepom'), wrap = page && page.querySelector('.pm-wrap');
      if (kind && wrap && !wrap.querySelector('.pm-int')) {
        wrap.classList.add('pm-in');
        const sub = wrap.querySelector('.pm-header .pm-sub');
        wrap.insertAdjacentHTML('afterbegin', headerHtml(kind));
        let line = ROOMS[kind].line;
        if (kind === 'gym' && sub) line += ' ' + sub.textContent.replace(/^[^·]*·\s*/, '').replace(/[⛔✅]\s*/g, '');
        if (kind === 'league' && /arènes avant/.test(wrap.textContent)) line = 'Halte ! ' + (wrap.querySelector('.pm-card') || {}).textContent;
        bindHeader(wrap, kind, line, {});
      }
    } catch (e) { console.warn('[intérieur]', e); }
    return r;
  };

  /* ── Lieux spéciaux (Pension, Tour, Échanges) : la pièce, puis la fenêtre de la fonction ── */
  window.pmEnterPlace = function (kind) {
    const page = document.getElementById('page-pokepom'); if (!page || !ROOMS[kind]) return;
    pmStopMap(); _pmView = 'place';
    const open = { pension: window.pmS4Pension, tower: window.pmS4Tower, trades: window.pmS4Trades }[kind];
    const items = [
      { id: 'go', ico: '▶', label: { pension: 'Voir la pension', tower: 'Monter dans la tour', trades: 'Voir les échanges' }[kind] },
      { id: 'out', ico: '↩', label: 'Sortir', sub: 'Retour à la carte' },
    ];
    page.innerHTML = `<div class="pm-wrap pm-in">${headerHtml(kind)}${menuHtml(items)}</div>`;
    const root = page.querySelector('.pm-wrap');
    bindHeader(root, kind, null, {});
    bindMenu(root, items, (it) => { if (it.id === 'out') return pmGoTo('home'); if (open) open(); });
  };

  /* ── Boîte de dialogue des panneaux et PNJ ── */
  const _renderLore = window.pmRenderLorePage;
  window.pmRenderLorePage = function () {
    const box = document.getElementById('pm-lore-box'), entry = window._pmLoreCurrentEntry || (typeof _pmLoreCurrentEntry !== 'undefined' ? _pmLoreCurrentEntry : null);
    if (!box || !entry) return _renderLore();
    const sign = entry.kind === 'sign', pages = sign ? [entry.text || ''] : (entry.pages || [entry.text || '']);
    const pg = typeof _pmLoreCurrentPage !== 'undefined' ? _pmLoreCurrentPage : 0;
    const more = !sign && pg < pages.length - 1;
    box.className = 'pm-ds-box' + (sign ? ' sign' : '');
    box.innerHTML = `<span class="pm-ds-name">${esc(sign ? 'Panneau' : (entry.pnjLabel || 'Voyageur'))}</span><p class="pm-ds-text"></p><i class="pm-ds-next" aria-label="${more ? 'Continuer' : 'Fermer'}">${more ? '▼' : '■'}</i>`;
    typeInto(box.querySelector('.pm-ds-text'), pages[pg] || '');
  };
  const _advance = window.pmAdvanceLore;
  window.pmAdvanceLore = function () { if (finishTyping()) return; return _advance.apply(this, arguments); };



  /* ═══ MAISONS ET IMMEUBLES : on entre partout, et on y croise des habitants ═══
     Chaque maison a 1 ou 2 habitants (tirés d'après sa position, donc toujours les mêmes) :
     · bavard : une phrase, parfois un vrai indice (légendaires, météo, secrets) ;
     · quête : une petite mission vérifiable, payée en Pomels une seule fois ;
     · dresseur : un combat, une seule victoire comptée (comme les dresseurs de la carte). */
  const HUES = [['#F4E2CF', '#D9573F'], ['#DCE6F2', '#4F78B8'], ['#E4EED6', '#6E9E48'], ['#EEDDF0', '#9A5FA0']];
  const FIRST = ['Mamie Bergamote', 'Papi Cédrat', 'Lina', 'Noé', 'Madame Yuzu', 'Monsieur Pomelo', 'Jules', 'Inès', 'Karim', 'Sofia', 'Le petit Tom', 'Tata Clem', 'Ana', 'Hugo', 'Maëlle', 'Rayan', 'Tonton Kumquat', 'Zélie'];
  const OFFICE = ['Stagiaire Jade', 'Maquettiste Yanis', 'Cheffe de projet Lou', 'DA Bastien', 'Commerciale Nadia', 'Comptable Gérard', 'Graphiste Mia', 'Imprimeur Paco', 'Assistante Rose', 'Développeur Théo'];
  const LOOKS2 = [['#E0709A', '#4A3020'], ['#5B8FD6', '#2A2A3A'], ['#6FC07A', '#8A5A2A'], ['#F28C5B', '#E8E4DC'], ['#8A6AC8', '#4A3020'], ['#F5CF4A', '#2A2A3A'], ['#3A8A9A', '#C8784A'], ['#C84A5A', '#1E1E28']];
  const CHAT = [
    'Les hautes herbes, c’est comme les mails du lundi : il y a toujours quelque chose qui en sort.',
    'Mon PokePom dort sur le radiateur. Il appelle ça « faire du télétravail ».',
    'Il paraît que des PokePoms changent de couleur, très rarement. Une chance sur cent cinquante, d’après mon cousin.',
    'Quand il pleut, les PokePoms d’eau sortent plus souvent. Prends un parapluie… et des Pokéballes.',
    'Va voir le Dojo de la Région 2 : le maître apprend des techniques qu’on ne trouve nulle part ailleurs.',
    'À la Pension, deux PokePoms qui s’entendent bien finissent parfois par trouver un œuf. Mystère.',
    'Le niveau maximum, c’est 30. Il paraît qu’après la Ligue, on peut aller jusqu’à 50.',
    'Les panneaux en bois racontent l’histoire de la région. Les gens les lisent jamais, c’est dommage.',
    'J’ai vu un dresseur fuir son propre PokePom. Moi, je dis : bien fait.',
    'Ici, c’est calme. Sauf le vendredi, quand tout le monde rentre du tournoi.',
    'Mon grand-père imprimait des affiches. Il disait toujours : « Le calage, c’est la vie. »',
    'Le marché de la Région 2 vend des fruits énormes. Je soupçonne un PokePom plante derrière tout ça.',
  ];
  const OFFICE_CHAT = [
    'On a une réunion pour préparer la réunion de demain. Tu veux venir ?',
    'J’ai changé une virgule dans le document. On repart pour un tour de relecture.',
    'Le bon à tirer est parti. Ou peut-être pas. Personne ne sait vraiment.',
    'La machine à café fait un bruit bizarre depuis qu’un PokePom électrique s’est installé dedans.',
    'Ici on travaille. Enfin, on fait des captures d’écran de notre travail.',
    'Le chef veut « un truc qui claque, mais sobre ». Je cherche encore.',
  ];
  const TYPES = ['feu', 'eau', 'plante', 'electrique', 'air', 'ombre', 'lumiere', 'glace', 'metal'];
  const hash = (str) => { let h = 2166136261; for (const ch of str) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  function residents(mapId, h) {
    const key = mapId + ':' + (h.k0 || h.r0 + ',' + h.c0), k = hash(key), office = h.kind === 'immeuble';
    const names = office ? OFFICE : FIRST, n = 1 + (k % 3 === 0 ? 1 : 0);
    const out = [];
    for (let i = 0; i < n; i++) {
      const q = hash(key + '#' + i), name = names[(q >>> 3) % names.length];
      if (out.some((o) => o.name === name)) continue;
      const roll = q % 10;
      const role = roll < 4 ? 'talk' : roll < 7 ? 'quest' : 'battle';
      const look = LOOKS2[(q >>> 7) % LOOKS2.length];
      out.push({ id: key + '#' + i, name, role: out.some((o) => o.role === 'battle') && role === 'battle' ? 'talk' : role, look: { shirt: look[0], hair: look[1] }, q, office });
    }
    return out;
  }
  // les quêtes : toujours vérifiables avec ce que le jeu sait déjà
  function questFor(res, mapId) {
    const q = res.q, reg = { r1: 1, r2: 2, r3: 3, r4: 3 }[mapId] || 1, kind = (q >>> 11) % 4;
    if (kind === 0) { const ty = TYPES[(q >>> 13) % TYPES.length]; return { text: `Tu pourrais me montrer un PokePom de type ${PM_TYPE_LABEL[ty] || ty} ? J’adorerais en voir un de près.`, check: (p) => p.collection.some((i) => PM_DEX[i.pokepomId] && PM_DEX[i.pokepomId].type === ty), prog: () => '', prize: 150 + reg * 50 }; }
    if (kind === 1) { const n = [6, 12, 20][reg - 1]; return { text: `Je fais une collection. Reviens quand ton PomeDex comptera ${n} espèces différentes.`, check: (p) => new Set(p.collection.map((i) => i.pokepomId)).size >= n, prog: (p) => ` (${new Set(p.collection.map((i) => i.pokepomId)).size}/${n})`, prize: 200 + reg * 60 }; }
    if (kind === 2) { const n = 2 + reg; return { text: `Les dresseurs du coin se croient forts. Bats-en ${n} dans cette région et reviens me voir.`, check: () => [...PM_S4.beaten(mapId)].filter((x) => !/^house:/.test(x)).length >= n, prog: () => ` (${[...PM_S4.beaten(mapId)].filter((x) => !/^house:/.test(x)).length}/${n})`, prize: 220 + reg * 60 }; }
    const lvl = [12, 22, 32][reg - 1];
    return { text: `Montre-moi un PokePom de niveau ${lvl} ou plus. Je veux voir ce que donne un vrai entraînement.`, check: (p) => p.collection.some((i) => i.level >= lvl), prog: () => '', prize: 200 + reg * 70 };
  }
  ROOMS.house = {
    place: 'Maison', host: 'Habitant', line: '',
    draw(g, t, st) {
      const [wallC, accent] = HUES[st.hue % 4];
      wall(g, 58, wallC, PMHD.lighten(accent, 0.55));
      for (let x = 8; x < SW; x += 14) { g.fillStyle = 'rgba(0,0,0,.04)'; g.fillRect(x, 0, 6, 42); } // papier peint
      windowPane(g, 26, 12, 30, 22); windowPane(g, 264, 12, 30, 22);
      g.fillStyle = '#FFFDF6'; g.fillRect(140, 10, 40, 26); g.strokeStyle = '#8A5E3A'; g.lineWidth = 2; g.strokeRect(140, 10, 40, 26); // tableau
      g.fillStyle = '#86C8E8'; g.fillRect(142, 12, 36, 12); g.fillStyle = '#6FB04E'; g.beginPath(); g.moveTo(142, 34); g.lineTo(155, 20); g.lineTo(166, 30); g.lineTo(178, 22); g.lineTo(178, 34); g.closePath(); g.fill();
      box(g, 70, 18, 40, 4, 36, '#B88A5A', '#9A6E44', { noShadow: true }); // bibliothèque
      for (let k = 0; k < 3; k++) for (let i = 0; i < 6; i++) { g.fillStyle = ['#D9403A', '#5BB3D6', '#F5CF4A', '#86D19A'][(i + k) % 4]; g.fillRect(72 + i * 6, 25 + k * 11, 4.5, 8); }
      for (let r = 0; r * 10 + 58 < SH; r++) { g.fillStyle = r % 2 ? '#C89A64' : '#BE905A'; g.fillRect(0, 58 + r * 10, SW, 10); g.fillStyle = 'rgba(90,60,30,.25)'; g.fillRect(0, 58 + r * 10, SW, 0.6); }
      g.fillStyle = PMHD.lighten(accent, 0.2); g.beginPath(); g.ellipse(160, 104, 76, 20, 0, 0, 7); g.fill(); g.fillStyle = PMHD.lighten(accent, 0.45); g.beginPath(); g.ellipse(160, 104, 62, 14, 0, 0, 7); g.fill(); // tapis
      box(g, 214, 70, 60, 8, 14, PMHD.lighten(accent, 0.25), accent); // canapé
      box(g, 216, 62, 56, 6, 8, PMHD.lighten(accent, 0.15), PMHD.darken(accent, 0.1), { noShadow: true });
      box(g, 40, 76, 40, 6, 12, '#D8B888', '#A8784A'); // table basse
      g.fillStyle = '#FFFDF6'; g.beginPath(); g.ellipse(60, 78, 6, 2.5, 0, 0, 7); g.fill();
      plant(g, 300, 98); plant(g, 20, 104);
      st.res.forEach((r, i) => bigPerson(g, r.x, r.y, r.look, 1));
    },
  };
  ROOMS.flat = {
    place: 'Bureaux', host: 'Collègue', line: '',
    draw(g, t, st) {
      wall(g, 54, '#DDE3EA', '#9AA6B4');
      for (let x = 14; x < SW; x += 76) { g.fillStyle = '#B9D6EE'; g.fillRect(x, 8, 50, 30); g.strokeStyle = '#6E7A88'; g.lineWidth = 1.5; g.strokeRect(x, 8, 50, 30); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x + 6, 10, 6, 26); }
      floorTiles(g, 54, '#B8C0CA', '#AEB6C1', 20);
      [[40, 70], [128, 70], [216, 70]].forEach(([x, y]) => { box(g, x, y, 64, 8, 14, '#F2F2EE', '#9AA0AA'); box(g, x + 22, y - 10, 20, 3, 10, '#2A2D33', '#1E2024', { noShadow: true }); g.fillStyle = '#5BB3D6'; g.fillRect(x + 23.5, y - 6.5, 17, 6); });
      box(g, 292, 60, 14, 4, 22, '#DCEFFF', '#8AB8E0'); // fontaine à eau
      plant(g, 18, 106);
      st.res.forEach((r) => bigPerson(g, r.x, r.y, r.look, 1));
    },
  };
  window.pmHouseResidents = residents; // pour les tests
  window.pmCleanSprite = (id) => cleanSprite(id, () => {}); // pour les tests

  /* ── Journal : les quêtes des habitants (en cours et terminées) ── */
  const MAPNAME = { r1: 'Région 1', r2: 'Région 2', r3: 'Région 3', r4: 'Archipel' };
  window.pmQuestJournal = function () {
    const S4 = window.PM_S4, p = pmGetPlayer(); if (!S4 || !p) return '';
    const store = S4.s4().quests || {}, X = S4.mapx(), on = [], done = [];
    ['r1', 'r2', 'r3', 'r4'].forEach((m) => { if (!X[m]) return; X[m].houses.forEach((h) => residents(m, h).forEach((r) => {
      if (r.role !== 'quest' || !store[r.id]) return;
      const Q = questFor(r, m);
      if (store[r.id] === 'done') done.push(`<li class="done">✓ ${esc(r.name)} <em>${MAPNAME[m]}</em></li>`);
      else on.push(`<li class="cur">→ ${esc(r.name)} : ${esc(Q.text)}${esc(Q.prog(p))} <em>${MAPNAME[m]} · +${Q.prize} Pomels</em></li>`);
    })); });
    return `<div class="pm-s4-jchap"><span>Quêtes des habitants</span><b>${on.length} en cours · ${done.length} terminée${done.length > 1 ? 's' : ''}</b><ol>${on.join('') || '<li>· Entre dans les maisons : certains habitants ont besoin d’un coup de main.</li>'}${done.join('')}</ol></div>`;
  };
  window.pmEnterHouse = function (mapId, h) {
    const page = document.getElementById('page-pokepom'); const p = pmGetPlayer(); if (!page || !p) return;
    pmStopMap(); _pmView = 'place';
    const office = h.kind === 'immeuble', kind = office ? 'flat' : 'house';
    const res = residents(mapId, h);
    const xs = office ? (res.length === 1 ? [112] : [112, 200]) : (res.length === 1 ? [212] : [112, 212]);
    res.forEach((r, i) => { r.x = xs[i]; r.y = office ? 104 : 96; });
    const st = { hue: h.hue || 0, res };
    const S4 = window.PM_S4, store = S4.s4(); store.quests = store.quests || {};
    const won = S4.beaten(mapId);
    const sub = (r) => r.role === 'battle' ? (won.has('house:' + r.id) ? 'Déjà battu' : 'Veut se battre') : r.role === 'quest' ? (store.quests[r.id] === 'done' ? 'Quête terminée' : store.quests[r.id] === 'on' ? 'Quête en cours' : 'A une quête pour toi') : 'Discuter';
    const ico = (r) => r.role === 'battle' ? '⚔' : r.role === 'quest' ? '!' : '…';
    const items = res.map((r) => ({ id: r.id, ico: ico(r), label: r.name, sub: sub(r), res: r })).concat([{ id: 'out', ico: '↩', label: 'Sortir', sub: 'Retour à la carte' }]);
    const place = office ? 'Bureaux' : (res[0] ? 'Chez ' + res[0].name.replace(/^(Mamie|Papi|Madame|Monsieur|Tata|Tonton|Le petit) /, '') : 'Maison');
    const hello = office ? 'Bienvenue à l’étage. Ne fais pas trop de bruit, il y a une visio.' : 'Oh, de la visite ! Entre, fais comme chez toi.';
    page.innerHTML = `<div class="pm-wrap pm-in">${headerHtml(kind, place, res[0] ? res[0].name : 'Habitant')}${menuHtml(items)}</div>`;
    const root = page.querySelector('.pm-wrap');
    bindHeader(root, kind, hello, st);
    const refresh = (r) => { const b = root.querySelector(`.pm-int-item[data-i="${items.findIndex((x) => x.res === r)}"] small`); if (b) b.textContent = sub(r); };
    bindMenu(root, items, (it) => {
      if (it.id === 'out') return pmGoTo('home');
      const r = it.res; if (!r) return;
      if (r.role === 'talk') { const pool = r.office ? OFFICE_CHAT : CHAT.concat((S4.LEGENDS || []).map((l) => l.hint)); return say(root, pool[(r.q >>> 5) % pool.length], r.name); }
      if (r.role === 'quest') {
        const Q = questFor(r, mapId), stq = store.quests[r.id];
        if (stq === 'done') return say(root, 'Merci encore pour ton aide ! Tu es toujours le bienvenu ici.', r.name);
        if (stq !== 'on') { store.quests[r.id] = 'on'; pmSavePlayer(p); refresh(r); return say(root, Q.text + ` Récompense : ${Q.prize} Pomels.`, r.name); }
        if (Q.check(p)) { store.quests[r.id] = 'done'; pmSavePlayer(p); if (typeof pmSaveNow === 'function') pmSaveNow(); S4.reward(Q.prize, 'Quête : ' + r.name); try { S4.sfx('item'); } catch (e) {} refresh(r); return say(root, `Génial, merci ! Voilà ${Q.prize} Pomels, tu les as bien mérités.`, r.name); }
        return say(root, 'Alors, c’est pour quand ? ' + Q.text + Q.prog(p), r.name);
      }
      if (r.role === 'battle') {
        const id = 'house:' + r.id;
        if (S4.beaten(mapId).has(id)) return say(root, 'Tu m’as battu à la loyale. Reviens prendre un café quand tu veux !', r.name);
        if (!(pmGetTeam(p) || []).length) return say(root, 'Reviens avec des PokePoms dans ton équipe, et on en reparle !', r.name);
        if (!r.armed) { r.armed = true; const b = root.querySelector(`.pm-int-item[data-i="${items.findIndex((x) => x.res === r)}"] small`); if (b) b.textContent = 'Appuie encore pour lancer le combat'; return say(root, ['Toi, là ! Tu as l’air d’un dresseur. Un petit combat, ici, dans le salon ?', 'On m’a dit que tu étais fort. Prouve-le, mais ne casse pas le vase.', 'Pile quand je m’ennuyais. En garde !'][(r.q >>> 9) % 3], r.name); }
        const tr = { id, name: r.name, size: mapId === 'r1' ? 2 : 3, look: [r.look.shirt, r.look.hair] };
        S4.battleIntro(() => S4.startStoryBattle({ id: 'trainer:' + id, kind: 'trainer', trainer: tr, mapId, team: S4.trainerTeam(tr, mapId) }, r.name));
      }
    });
  };

  /* ═══ SPRITES DES POKEPOMS : nettoyage du pixel art ═══
     Les dessins d'origine sont gardés ; on corrige à l'affichage :
     1. les fonds carrés (une vingtaine de PokePoms avaient un rectangle derrière eux) sont retirés,
        en partant des bords et en suivant les couleurs proches ; les poussières isolées qui restent partent aussi ;
     2. un contour sombre d'un pixel, de la couleur du bord assombrie, quand il manque ;
     3. un léger éclairage : bord haut-gauche un peu plus clair, bord bas-droit un peu plus sombre. */
  const CLEAN = {};
  function cleanSprite(id, fn) {
    if (CLEAN[id]) return CLEAN[id];
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const g = cv.getContext('2d'); try { fn(g); } catch (e) { return (CLEAN[id] = cv); }
    const im = g.getImageData(0, 0, 64, 64), d = im.data, W = 64, A = (x, y) => d[(y * W + x) * 4 + 3];
    const idx = (x, y) => (y * W + x) * 4, col = (i) => [d[i], d[i + 1], d[i + 2]];
    const dist = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
    // 1. fonds : « auras » translucides peintes derrière la créature, et cadres pleins
    let x0 = 64, y0 = 64, x1 = -1, y1 = -1;
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (A(x, y) > 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    let changed = 0;
    const flood = (seeds, ok) => { const seen = new Uint8Array(W * W), q = []; seeds.forEach(([x, y]) => { const j = y * W + x; if (!seen[j] && ok(x, y, null)) { seen[j] = 1; q.push([x, y]); } });
      while (q.length) { const [x, y] = q.pop(), i = idx(x, y), c = col(i); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx > 63 || ny > 63) continue; const j = ny * W + nx; if (!seen[j] && ok(nx, ny, c)) { seen[j] = 1; q.push([nx, ny]); } } d[i + 3] = 0; changed++; } };
    if (x1 > x0 + 30 && y1 > y0 + 30) {
      const edgeBand = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x - x0 < 3 || x1 - x < 3 || y - y0 < 3 || y1 - y < 3) edgeBand.push([x, y]);
      // a) aura translucide reliée au bord
      const back = d.slice();
      flood(edgeBand, (x, y) => { const a = A(x, y); return a > 0 && a < 235; });
      let opaque = 0; for (let j = 3; j < d.length; j += 4) if (d[j] >= 235) opaque++;
      if (opaque < 1000) { d.set(back); changed = 0; } // le corps lui-même est lumineux (Fulgurion, Sentinhelm) : on garde le dessin
      // b) cadre opaque : on suit les couleurs proches de celles du pourtour
      const per = []; for (let x = x0; x <= x1; x++) per.push([x, y0], [x, y1]); for (let y = y0 + 1; y < y1; y++) per.push([x0, y], [x1, y]);
      if (per.filter(([x, y]) => A(x, y) > 0).length / per.length > 0.6) {
        const ref = per.filter(([x, y]) => A(x, y) > 0).map(([x, y]) => col(idx(x, y)));
        const near = (c) => ref.some((r) => dist(r, c) < 90);
        flood(per, (x, y, from) => { if (A(x, y) === 0) return false; const c = col(idx(x, y)); return near(c) && (!from || dist(from, c) < 40); });
      }
    }
    if (changed > 300) {
      // poussières : on ne garde que les morceaux de plus de 12 pixels
      const lab = new Int32Array(W * W).fill(-1), sizes = [];
      for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
        if (A(x, y) === 0 || lab[y * W + x] >= 0) continue;
        const id2 = sizes.length, st = [[x, y]]; lab[y * W + x] = id2; let n = 0;
        while (st.length) { const [a, b] = st.pop(); n++; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const nx = a + dx, ny = b + dy; if (nx < 0 || ny < 0 || nx > 63 || ny > 63) continue; const j = ny * W + nx; if (lab[j] < 0 && d[j * 4 + 3] > 0) { lab[j] = id2; st.push([nx, ny]); } } }
        sizes.push(n);
      }
      for (let j = 0; j < W * W; j++) if (lab[j] >= 0 && sizes[lab[j]] <= 12) d[j * 4 + 3] = 0;
    }
    const alpha = new Uint8Array(W * W); for (let j = 0; j < W * W; j++) alpha[j] = d[j * 4 + 3] > 40 ? 1 : 0;
    const on = (x, y) => x >= 0 && y >= 0 && x < 64 && y < 64 && alpha[y * W + x];
    // 3. éclairage des bords (avant le contour, sur les pixels du dessin)
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      if (!on(x, y)) continue;
      const i = idx(x, y), lum = (d[i] * 3 + d[i + 1] * 6 + d[i + 2]) / 10;
      if (lum < 45) continue; // contour d'origine : on n'y touche pas
      if (!on(x - 1, y - 1) || !on(x, y - 1)) for (let k = 0; k < 3; k++) d[i + k] = Math.min(255, d[i + k] + (255 - d[i + k]) * 0.18);
      else if (!on(x + 1, y + 1) || !on(x, y + 1)) for (let k = 0; k < 3; k++) d[i + k] = d[i + k] * 0.82;
    }
    // 2. contour : pixels vides collés au dessin
    const add = [];
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      if (on(x, y)) continue;
      let src = null; for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) if (on(x + dx, y + dy)) { src = idx(x + dx, y + dy); break; }
      if (src == null) continue;
      const lum = (d[src] * 3 + d[src + 1] * 6 + d[src + 2]) / 10;
      if (lum < 55) continue; // déjà un contour sombre à cet endroit
      add.push([idx(x, y), Math.round(d[src] * 0.28 + 8), Math.round(d[src + 1] * 0.26 + 6), Math.round(d[src + 2] * 0.3 + 14)]);
    }
    add.forEach(([i, r, gg, b]) => { d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = 255; });
    g.putImageData(im, 0, 0);
    return (CLEAN[id] = cv);
  }
  if (typeof PM_SPRITES !== 'undefined') Object.keys(PM_SPRITES).forEach((id) => {
    const orig = PM_SPRITES[id];
    if (typeof orig !== 'function' || orig.__clean) return;
    const f = function (g) { g.drawImage(cleanSprite(id, orig), 0, 0); };
    f.__clean = true; PM_SPRITES[id] = f;
  });

  /* ═══ ÉCRAN DE COMBAT FAÇON DS ═══
     Même contenu (mêmes boutons, mêmes animations), autre mise en scène :
     un décor selon l'endroit du combat, l'adversaire en haut à droite sur son socle, ton PokePom en bas à gauche,
     des cadres d'info clairs et un journal en boîte de dialogue. */
  const ARENA = {
    herbe:  { sky: ['#BDE6FF', '#EAF7FF'], ground: ['#8CD070', '#6AB050'], pad: '#5E9C42' },
    foret:  { sky: ['#7FB88A', '#BFE0C0'], ground: ['#4E8A44', '#3A6E34'], pad: '#2E5A2A' },
    grotte: { sky: ['#2A2438', '#3E3650'], ground: ['#4A4458', '#3A3448'], pad: '#2A2436' },
    neige:  { sky: ['#CFE6F6', '#F2FAFF'], ground: ['#EAF4FA', '#C8DCEA'], pad: '#A8C4D8' },
    feu:    { sky: ['#5A2A20', '#A04A2A'], ground: ['#6A4038', '#4A2A24'], pad: '#3A1E1A' },
    sable:  { sky: ['#9AD8F8', '#E6F6FF'], ground: ['#F0DEAA', '#D8C084'], pad: '#C8A868' },
    ville:  { sky: ['#B8C8D8', '#E2EAF2'], ground: ['#A8A49C', '#8A867E'], pad: '#6E6A64' },
    marais: { sky: ['#3A3E4E', '#5A6070'], ground: ['#3E4A40', '#2E382E'], pad: '#1E261E' },
    ciel:   { sky: ['#F2E2A0', '#FFF6D8'], ground: ['#E0CC8A', '#C8B070'], pad: '#A8904E' },
  };
  const ZONE_ARENA = { elementaire: 'herbe', montagne: 'ciel', lumiere: 'ciel', grotte: 'grotte', bois_aelmoria: 'foret', cendrelande: 'feu', glaciers_vorh: 'neige', mines_orichal: 'grotte', hauteurs_solenne: 'ciel', marais_oblivion: 'marais',
    plage: 'sable', ile_phare: 'herbe', ile_citron: 'herbe', jungle: 'foret', recif: 'sable', volcan: 'feu', dg_grotte: 'grotte', dg_mines: 'grotte', lucioles: 'foret', source: 'neige', toit_secret: 'ville',
    faubourg: 'ville', serres: 'foret', toits: 'ville', canal: 'ville', catacombes: 'grotte', clairiere: 'foret', grotte_cristal: 'grotte', quai_fantome: 'marais' };
  function arenaFor(bs) {
    if (bs.mode === 'gym' || bs.mode === 'league') return 'ville';
    try { const M = pmGetActiveMapData(), z = M.zones[_pmMapPlayer.r] && M.zones[_pmMapPlayer.r][_pmMapPlayer.c]; if (z && ZONE_ARENA[z]) return ZONE_ARENA[z]; if (M.mapId === 'r3') return 'ville'; if (M.mapId === 'r4') return 'sable'; } catch (e) {}
    return 'herbe';
  }
  function drawArena(cv, key) { // fond peint dès que l'image est là ; dessin simple en attendant (et en graphismes légers)
    arena0(cv, key);
    let n = 0;
    (function wait() {
      const img = window.PMHD.art && PMHD.art('a_' + (ARENA[key] ? key : 'herbe'));
      if (!img) { if (!window.PM_GFX_LITE && n++ < 60) setTimeout(wait, 100); return; }
      const g = cv.getContext('2d'), W = cv.width / K, H = cv.height / K, sc = Math.max(W / img.naturalWidth, H / img.naturalHeight), w = img.naturalWidth * sc, h = img.naturalHeight * sc;
      g.imageSmoothingQuality = 'high'; g.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
      (H > 200 ? [[246, 150, 52, 13], [80, 262, 66, 16]] : [[228, 92, 56, 13], [84, 156, 70, 16]]).forEach(([x, y, rx, ry]) => {
        g.save(); g.translate(x, y); g.scale(1, ry / rx);
        const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx); gr.addColorStop(0, 'rgba(10,20,16,.42)'); gr.addColorStop(0.65, 'rgba(10,20,16,.24)'); gr.addColorStop(1, 'rgba(10,20,16,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, 7); g.fill(); g.restore();
      });
    })();
  }
  function arena0(cv, key) {
    const A = ARENA[key] || ARENA.herbe, W = 320, H = window.matchMedia('(max-width: 600px)').matches ? 300 : 180;
    cv.width = W * K; cv.height = H * K; const g = cv.getContext('2d'); g.setTransform(K, 0, 0, K, 0, 0);
    const HZ = H > 200 ? 130 : 86; const sk = g.createLinearGradient(0, 0, 0, HZ); sk.addColorStop(0, A.sky[0]); sk.addColorStop(1, A.sky[1]); g.fillStyle = sk; g.fillRect(0, 0, W, HZ + 4);
    if (key === 'herbe' || key === 'sable' || key === 'ciel') { g.fillStyle = 'rgba(255,255,255,.8)'; [[50, 26, 18], [70, 22, 14], [230, 34, 20], [252, 30, 13]].forEach(([x, y, r]) => { g.beginPath(); g.ellipse(x, y, r, r * 0.55, 0, 0, 7); g.fill(); }); }
    if (key === 'grotte') { g.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(i * 30, 0); g.lineTo(i * 30 + 10, 26 + (i % 3) * 8); g.lineTo(i * 30 + 20, 0); g.fill(); } }
    if (key === 'ville') { g.fillStyle = 'rgba(80,90,110,.35)'; for (let i = 0; i < 9; i++) g.fillRect(i * 38, 50 - (i % 3) * 14, 30, 40 + (i % 3) * 14); }
    if (key === 'foret' || key === 'marais') { g.fillStyle = 'rgba(30,60,30,.35)'; for (let i = 0; i < 10; i++) { g.beginPath(); g.ellipse(i * 34 + 10, 80, 22, 30, 0, 0, 7); g.fill(); } }
    const gr = g.createLinearGradient(0, HZ, 0, H); gr.addColorStop(0, A.ground[0]); gr.addColorStop(1, A.ground[1]); g.fillStyle = gr; g.fillRect(0, HZ, W, H - HZ);
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, HZ, W, 2);
    // socles
    (H > 200 ? [[246, 150, 52, 13], [80, 262, 66, 16]] : [[228, 92, 56, 13], [84, 156, 70, 16]]).forEach(([x, y, rx, ry]) => { g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(x + 4, y + 4, rx, ry, 0, 0, 7); g.fill(); g.fillStyle = A.pad; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.ellipse(x - 6, y - 3, rx * 0.7, ry * 0.5, 0, 0, 7); g.fill(); });
  }
  const _renderBattle = window.pmRenderBattle;
  window.pmRenderBattle = function (page, player) {
    const r = _renderBattle.apply(this, arguments);
    try {
      const bs = _pmBattleState, arena = page.querySelector('.pm-battle-arena'), field = page.querySelector('.pm-battle-field');
      if (bs && arena && field && !field.querySelector('.pm-ds-bg')) {
        arena.classList.add('pm-ds-battle');
        const cv = document.createElement('canvas'); cv.className = 'pm-ds-bg'; cv.setAttribute('aria-hidden', 'true');
        field.prepend(cv); drawArena(cv, arenaFor(bs));
        const sides = field.querySelectorAll('.pm-battle-side'); if (sides[0]) sides[0].classList.add('pm-ds-me'); if (sides[1]) sides[1].classList.add('pm-ds-foe');
      }
    } catch (e) { console.warn('[combat]', e); }
    return r;
  };
  /* ── Version de test : barre pour se promener partout ── */
  if (window.PM_TEST_ALL) {
    const spawn = (M) => {
      const cr = Math.floor(M.H / 2), cc = Math.floor(M.W / 2);
      for (let d = 0; d < 30; d++) for (let dr = -d; dr <= d; dr++) for (let dc = -d; dc <= d; dc++) { const v = M.grid[cr + dr] && M.grid[cr + dr][cc + dc]; if (v === 7 || v === 0) return { r: cr + dr, c: cc + dc }; }
      return { r: cr, c: cc };
    };
    window.pmTestGo = function (m) {
      const p = pmGetPlayer(); if (!p) return;
      pmStopMap(); p.currentMap = m; _pmCurrentMap = m;
      const M = pmGetActiveMapData(); _pmMapPlayer = spawn(M); window.PM_TW = null;
      pmSavePlayer(p); pmGoTo('home');
    };
    window.pmTestEnc = function () { window.PM_NO_ENC = !window.PM_NO_ENC; const b = document.getElementById('pm-test-enc'); if (b) b.textContent = 'Rencontres : ' + (window.PM_NO_ENC ? 'non' : 'oui'); };
    window.PM_NO_ENC = true; // en test, on se promène sans être dérangé (bouton pour les remettre)
    const _home = window.pmRenderHome;
    window.pmRenderHome = function (page) {
      const r = _home.apply(this, arguments);
      try {
        if (!page.querySelector('.pm-testbar')) page.insertAdjacentHTML('afterbegin', `<div class="pm-testbar"><b>Version de test</b>
          <button type="button" onclick="pmTestGo('r1')">Région 1</button><button type="button" onclick="pmTestGo('r2')">Région 2</button><button type="button" onclick="pmTestGo('r3')">Région 3</button><button type="button" onclick="pmTestGo('r4')">Archipel</button><button type="button" onclick="pmS4Dungeon('dg_grotte')">Grotte</button><button type="button" onclick="pmS4Dungeon('dg_mines')">Galeries</button>
          <button type="button" id="pm-test-enc" onclick="pmTestEnc()">Rencontres : ${window.PM_NO_ENC ? 'non' : 'oui'}</button></div>`);
      } catch (e) {}
      return r;
    };
    const tcss = document.createElement('style');
    tcss.textContent = `.pm-testbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 12px;padding:10px 12px;border-radius:14px;background:#FFF4C6;color:#2A2230;border:2px solid #2A2230;font:600 14px/1.2 var(--sans,system-ui,sans-serif)}
      .pm-testbar b{margin-right:6px}.pm-testbar button{min-height:40px;padding:6px 14px;border-radius:999px;border:2px solid #2A2230;background:#FFFDF6;color:#2A2230;font:600 14px/1 var(--sans,system-ui,sans-serif);cursor:pointer}
      .pm-testbar button:hover{background:#2A2230;color:#FFFDF6}`;
    document.head.appendChild(tcss);
  }
  /* ── styles ── */
  const css = document.createElement('style');
  css.textContent = `
    .pm-in{--surface:#FFFDF6;--surface2:#F3EDDD;--surface-2:#F3EDDD;--bg-deep:#F3EDDD;--border:#2A2230;--line:#CFC6B0;--line-3:#2A2230;--text:#2A2230;--muted:#6B6478;--ink:#2A2230;color:#2A2230}
    .pm-in .pm-int-menu,.pm-in .pm-int-panel{color:#2A2230}
    .pm-in .pm-header{display:none}
    .pm-int{display:flex;flex-direction:column;gap:0;margin:0 auto 18px;width:100%;max-width:720px}
    .pm-int-menu,.pm-int-panel{max-width:720px;margin-inline:auto;width:100%}
    .pm-int-stage{position:relative;border:3px solid #2A2230;border-radius:18px 18px 0 0;overflow:hidden;background:#1A1622;line-height:0}
    .pm-int-scene{width:100%;height:auto;display:block;aspect-ratio:${SW}/${SH}}
    .pm-int-place{position:absolute;left:12px;top:12px;line-height:1.2;background:#FFFDF6;color:#2A2230;border:2px solid #2A2230;border-radius:999px;padding:5px 14px;font:700 14px/1.2 var(--sans,system-ui,sans-serif);box-shadow:0 3px 0 #2A2230}
    .pm-int-out{position:absolute;right:12px;top:12px;line-height:1.2;background:#2A2230;color:#FFFDF6;border:2px solid #FFFDF6;border-radius:999px;padding:7px 16px;font:700 14px/1.2 var(--sans,system-ui,sans-serif);cursor:pointer;min-height:40px}
    .pm-int-out:hover{background:#3E3448}.pm-int-out:focus-visible,.pm-int-item:focus-visible,.pm-int-av:focus-visible{outline:3px solid #F5CF4A;outline-offset:2px}
    .pm-int-talk{position:relative;background:#FFFDF6;color:#2A2230;border:3px solid #2A2230;border-top:0;border-radius:0 0 18px 18px;padding:16px 46px 18px 18px;box-shadow:inset 0 0 0 3px #E9E2CF,0 5px 0 rgba(0,0,0,.35);cursor:pointer;min-height:84px}
    .pm-int-name{position:absolute;left:16px;top:-15px;background:#5BB3D6;color:#fff;border:2px solid #2A2230;border-radius:8px;padding:2px 10px;font:700 13px/1.4 var(--sans,system-ui,sans-serif)}
    .pm-int-line{margin:6px 0 0;font:500 17px/1.5 var(--sans,system-ui,sans-serif);min-height:3em}
    .pm-int-talk i{position:absolute;right:18px;bottom:12px;font-style:normal;color:#E0403A;animation:pmDsBob 1s ease-in-out infinite}
    .pm-int-menu{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:10px;margin-bottom:16px}
    .pm-int-item{display:flex;align-items:center;gap:12px;min-height:60px;padding:10px 14px;text-align:left;background:#FFFDF6;color:#2A2230;border:3px solid #2A2230;border-radius:14px;box-shadow:inset 0 0 0 2px #fff,0 4px 0 #2A2230;cursor:pointer;transition:transform .08s,box-shadow .08s}
    .pm-int-item:hover,.pm-int-item:focus-visible{background:#FFF4C6;transform:translateY(-1px)}
    .pm-int-item:active{transform:translateY(3px);box-shadow:inset 0 0 0 2px #fff,0 1px 0 #2A2230}
    .pm-int-item.off{opacity:.55}
    .pm-int-ico{flex:none;width:36px;height:36px;display:grid;place-items:center;border-radius:10px;background:#5BB3D6;color:#fff;border:2px solid #2A2230;font:700 18px/1 var(--sans,system-ui,sans-serif)}
    .pm-int-txt{display:flex;flex-direction:column;gap:2px;flex:1;min-width:0}.pm-int-txt b{font-size:16px}.pm-int-txt small{font-size:13px;color:#6B6478}
    .pm-int-arrow{color:#E0403A;opacity:0;transition:opacity .1s}.pm-int-item:hover .pm-int-arrow,.pm-int-item:focus-visible .pm-int-arrow{opacity:1}
    .pm-int-panel{background:#FFFDF6;color:#2A2230;border:3px solid #2A2230;border-radius:14px;padding:14px;box-shadow:inset 0 0 0 2px #fff,0 4px 0 #2A2230}
    .pm-int-panel h3{margin:0 0 10px;font-size:14px}
    .pm-int-avs{display:flex;gap:10px;flex-wrap:wrap}
    .pm-int-av{display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 8px;border-radius:12px;background:#F3EDDD;border:2px solid #CFC6B0;color:#2A2230;cursor:pointer;font:600 12px/1.2 var(--sans,system-ui,sans-serif)}
    .pm-int-av canvas{width:40px;height:48px}.pm-int-av.on{border-color:#2A2230;background:#FFF4C6}
    #page-pokepom .pm-in :is(.pm-card,.pm-gym-card,.pm-stat-box,.pm-coll-stat),.pm-in .pm-card,.pm-in .pm-gym-card{background:#FFFDF6!important;color:#2A2230;border:3px solid #2A2230!important;border-radius:14px!important;box-shadow:inset 0 0 0 2px #fff,0 4px 0 #2A2230}
    .pm-in .pm-gym-card:hover{background:#FFF4C6!important;transform:translateY(-2px)}
    .pm-in .pm-gym-card.won{background:#EAF6E4!important}
    .pm-in .pm-gym-name,.pm-in h3,.pm-in b{color:#2A2230}
    #page-pokepom .pm-in .btn-outline,.pm-in .btn-outline{background:#FFFDF6;color:#2A2230;border:2px solid #2A2230}
    .pm-in .pm-sprite-wrap{background:#F3EDDD;border-radius:10px}
    html.pm-skin #pm-lore-box.pm-ds-box,#pm-lore-box.pm-ds-box{position:relative;background:#FFFDF6!important;color:#2A2230!important;border:3px solid #2A2230!important;border-radius:16px!important;box-shadow:inset 0 0 0 3px #E9E2CF,0 6px 0 rgba(0,0,0,.4)!important;padding:20px 48px 18px 20px!important;font-family:var(--sans,system-ui,sans-serif)!important;min-height:96px}
    html.pm-skin #pm-lore-box.pm-ds-box.sign,#pm-lore-box.pm-ds-box.sign{background:#F6E6C4!important;box-shadow:inset 0 0 0 3px #E2C994,0 6px 0 rgba(0,0,0,.4)!important}
    .pm-ds-name{position:absolute;left:16px;top:-15px;background:#5BB3D6;color:#fff;border:2px solid #2A2230;border-radius:8px;padding:2px 10px;font:700 13px/1.4 var(--sans,system-ui,sans-serif)}
    .sign .pm-ds-name{background:#A8764A}
    .pm-ds-text{margin:4px 0 0;font:500 17px/1.5 var(--sans,system-ui,sans-serif);min-height:3em}
    .pm-ds-next{position:absolute;right:18px;bottom:12px;font-style:normal;color:#E0403A;animation:pmDsBob 1s ease-in-out infinite}

    #page-pokepom .pm-ds-battle .pm-battle-field{position:relative;display:block!important;aspect-ratio:320/180;width:100%;max-width:760px;margin:0 auto;align-self:center;border:3px solid #2A2230;border-radius:18px;overflow:hidden;background:#BDE6FF;padding:0!important}
    .pm-ds-bg{position:absolute;inset:0;width:100%;height:100%;display:block}
    #page-pokepom .pm-ds-battle .pm-battle-side{position:absolute!important;background:none!important;border:0!important;box-shadow:none!important;padding:0!important;width:100%;height:100%;inset:0;pointer-events:none}
    #page-pokepom .pm-ds-battle .pm-battle-side canvas{position:absolute;width:24%!important;height:auto!important;aspect-ratio:1}
    #page-pokepom .pm-ds-battle .pm-battle-side.active canvas{animation:pmDsBreath 2.8s ease-in-out infinite;transform-origin:50% 98%}#page-pokepom .pm-ds-battle .pm-ds-foe canvas{animation-delay:-1.1s}
    @keyframes pmDsBreath{50%{transform:scale(1.012,.975)}}
    #page-pokepom .pm-ds-battle .pm-ds-foe canvas{left:59%;top:14%}
    #page-pokepom .pm-ds-battle .pm-ds-me canvas{left:12%;top:auto;bottom:4%;width:30%!important}
    #page-pokepom .pm-ds-battle .pm-battle-info{text-align:left;position:absolute;pointer-events:auto;width:min(44%,300px);background:#FFFDF6;color:#2A2230;border:3px solid #2A2230;border-radius:14px;padding:8px 12px 8px;box-shadow:inset 0 0 0 2px #E9E2CF,0 4px 0 rgba(0,0,0,.3)}
    #page-pokepom .pm-ds-battle .pm-ds-foe .pm-battle-info{left:4%;top:6%}
    #page-pokepom .pm-ds-battle .pm-ds-me .pm-battle-info{right:4%;bottom:6%}
    #page-pokepom .pm-ds-battle .pm-battle-name{color:#2A2230;font-size:16px}
    #page-pokepom .pm-ds-battle .pm-battle-level,#page-pokepom .pm-ds-battle .pm-battle-hp-text{color:#5A5468}
    #page-pokepom .pm-ds-battle .pm-ds-foe .pm-battle-hp-text{display:none}
    #page-pokepom .pm-ds-battle .pm-hp-bar{background:#3A3448!important;border:2px solid #2A2230;height:10px!important;border-radius:6px!important;overflow:hidden}
    #page-pokepom .pm-ds-battle .pm-hp-fill.ok{background:linear-gradient(#7EE08A,#3EB25A)!important}
    #page-pokepom .pm-ds-battle .pm-hp-fill.mid{background:linear-gradient(#FFE27A,#E8B830)!important}
    #page-pokepom .pm-ds-battle .pm-hp-fill.low{background:linear-gradient(#FF9A8A,#E0403A)!important}
    #page-pokepom .pm-ds-battle .pm-battle-log{max-width:760px;margin:12px auto 0;background:#FFFDF6!important;color:#2A2230!important;border:3px solid #2A2230!important;border-radius:14px!important;box-shadow:inset 0 0 0 3px #E9E2CF,0 4px 0 rgba(0,0,0,.3);font-family:var(--sans,system-ui,sans-serif)!important;font-size:15px!important}
    #page-pokepom .pm-ds-battle .pm-log-line{color:#2A2230!important}
    #page-pokepom .pm-ds-battle .pm-moves-grid{max-width:760px;margin:12px auto 0}
    #page-pokepom .pm-ds-battle :is(.pm-move-btn,.pm-switch-btn){background:#FFFDF6!important;color:#2A2230!important;border:3px solid #2A2230!important;box-shadow:inset 0 0 0 2px #fff,0 4px 0 #2A2230!important;border-radius:14px!important}
    #page-pokepom .pm-ds-battle :is(.pm-move-btn,.pm-switch-btn):not(:disabled):hover{background:#FFF4C6!important;transform:translateY(-1px)}
    #page-pokepom .pm-ds-battle .pm-move-info,#page-pokepom .pm-ds-battle .pm-move-desc{color:#5A5468!important}
    @media (max-width:600px){
      #page-pokepom .pm-ds-battle .pm-battle-field{aspect-ratio:320/300}
      #page-pokepom .pm-ds-battle .pm-battle-info{width:54%;padding:5px 8px;border-width:2px}
      #page-pokepom .pm-ds-battle .pm-battle-name{font-size:13px}#page-pokepom .pm-ds-battle .pm-battle-level,#page-pokepom .pm-ds-battle .pm-battle-hp-text{font-size:11px}
      #page-pokepom .pm-ds-battle .pm-battle-talent{display:none}
      #page-pokepom .pm-ds-battle .pm-ds-foe .pm-battle-info{left:3%;top:3%}#page-pokepom .pm-ds-battle .pm-ds-me .pm-battle-info{right:3%;bottom:3%}
      #page-pokepom .pm-ds-battle .pm-ds-foe canvas{left:60%;top:20%;width:34%!important}#page-pokepom .pm-ds-battle .pm-ds-me canvas{left:5%;top:auto;bottom:9%;width:40%!important}
    }
    @keyframes pmDsBob{50%{transform:translateY(3px)}}
    @media (max-width:600px){.pm-int-line,.pm-ds-text{font-size:16px}.pm-int-place{font-size:12px;top:8px;left:8px}.pm-int-out{top:8px;right:8px;padding:6px 12px}}
    @media (prefers-reduced-motion: reduce){.pm-int-talk i,.pm-ds-next{animation:none}#page-pokepom .pm-ds-battle .pm-battle-side canvas{animation:none!important}}
  `;
  document.head.appendChild(css);
})();
