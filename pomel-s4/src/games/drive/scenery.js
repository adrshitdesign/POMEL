// Décors de Pomel Drive hors de la ville : campagne et vergers, forêt de montagne, corniche au bord de la mer,
// port de nuit. Tout est procédural (rien à télécharger) : relief (terrain.js), végétation à cartes (flora.js),
// bâtiments texturés au canvas, mer animée. Tirages à graine fixe : le décor est le même pour tout le monde.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildTerrain, distField, liftField, makeNoise, normalTexture } from './terrain.js';
import { plant, rockGeometry } from './flora.js';

export const seeded = (s) => {
  let a = 2166136261; for (const c of String(s)) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
};

// ── Outils ──
export function canvasTex(renderer, w, h, draw, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t;
}
export const noise = (g, w, h, base, amp, n, cols = ['255,255,255', '0,0,0']) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${cols[(Math.random() * cols.length) | 0]},${Math.random() * amp})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); }
};
const tmpO = new THREE.Object3D(), tmpC = new THREE.Color();
function instanced(scene, geo, mat, items, shadow = true) {
  if (!items.length) return null;
  const im = new THREE.InstancedMesh(geo, mat, items.length);
  items.forEach((it, k) => {
    tmpO.position.set(it.x, it.y ?? 0, it.z); tmpO.rotation.set(it.rx || 0, it.r || 0, 0);
    tmpO.scale.set(it.sx ?? it.s ?? 1, it.sy ?? it.s ?? 1, it.sz ?? it.s ?? 1); tmpO.updateMatrix();
    im.setMatrixAt(k, tmpO.matrix);
    if (it.c != null) im.setColorAt(k, tmpC.set(it.c));
  });
  im.computeBoundingSphere(); im.castShadow = shadow; im.receiveShadow = true; scene.add(im); return im;
}
// Occupation au sol : évite que deux objets se chevauchent (cercles dans une grille de 20 m)
class Occ {
  constructor() { this.g = new Map(); }
  free(x, z, r) {
    const i0 = Math.floor(x / 20), j0 = Math.floor(z / 20);
    for (let i = i0 - 2; i <= i0 + 2; i++) for (let j = j0 - 2; j <= j0 + 2; j++) for (const o of this.g.get(`${i},${j}`) || []) if (Math.hypot(o.x - x, o.z - z) < o.r + r) return false;
    return true;
  }
  add(x, z, r) { const k = `${Math.floor(x / 20)},${Math.floor(z / 20)}`; if (!this.g.has(k)) this.g.set(k, []); this.g.get(k).push({ x, z, r }); }
}

// ── Textures de la grande carte du sol ──
// fond : couleur de base modulée par un bruit large (peint en basse définition puis agrandi : doux et rapide)
function paintBase(g, MS, noise, cols, scale = 1) {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const cg = c.getContext('2d'), img = cg.createImageData(S, S), C = cols.map((h) => new THREE.Color(h));
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const n = noise.fbm((x / S) * 9 * scale, (y / S) * 9 * scale, 4), m = noise.fbm((x / S) * 31 * scale + 4, (y / S) * 31 * scale, 3);
    const t = Math.max(0, Math.min(0.999, n * 1.25 - 0.12)) * (C.length - 1), i = Math.floor(t), f = t - i;
    const a = C[i], b = C[Math.min(C.length - 1, i + 1)], k = (y * S + x) * 4, l = 0.85 + m * 0.3;
    img.data[k] = (a.r + (b.r - a.r) * f) * 255 * l; img.data[k + 1] = (a.g + (b.g - a.g) * f) * 255 * l; img.data[k + 2] = (a.b + (b.b - a.b) * f) * 255 * l; img.data[k + 3] = 255;
  }
  cg.putImageData(img, 0, 0);
  g.imageSmoothingEnabled = true; g.drawImage(c, 0, 0, MS, MS);
}
// accotement le long de la piste (terre, gravier) puis herbe usée
function paintShoulder(g, toPx, ppm, track, color, width, alpha = 0.85) {
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
  for (const [w, a] of [[width * 1.6, alpha * 0.35], [width, alpha]]) {
    g.strokeStyle = color; g.globalAlpha = a; g.lineWidth = w * ppm * 2; g.beginPath();
    track.P.forEach((p, i) => { const [x, y] = toPx(p.x, p.z); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.stroke();
  }
  g.restore();
}
function speckles(g, MS, n, cols, size = [1, 3]) { for (let i = 0; i < n; i++) { g.fillStyle = cols[(Math.random() * cols.length) | 0]; const s = size[0] + Math.random() * (size[1] - size[0]); g.fillRect(Math.random() * MS, Math.random() * MS, s, s); } }

// ── Bâtiments texturés ──
let BTEX = null;
function buildingTextures(renderer) {
  if (BTEX) return BTEX;
  const plaster = canvasTex(renderer, 512, 512, (g, w, h) => { // 6 × 6 m : deux étages, deux fenêtres à volets par étage
    noise(g, w, h, '#efe7d8', 0.08, 9000, ['255,255,255', '120,100,80']);
    for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(150,120,90,${Math.random() * 0.06})`; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 30 + Math.random() * 60, 10 + Math.random() * 40, 0, 0, 7); g.fill(); }
    for (let fl = 0; fl < 2; fl++) for (let c = 0; c < 2; c++) {
      const x = c * 256 + 92, y = fl * 256 + 58, ww = 72, hh = 110;
      g.fillStyle = '#6f8f86'; g.fillRect(x - 36, y, 34, hh); g.fillRect(x + ww + 2, y, 34, hh); // volets
      g.strokeStyle = 'rgba(0,0,0,.25)'; for (let k = 0; k < 9; k++) { g.beginPath(); g.moveTo(x - 36, y + 8 + k * 11); g.lineTo(x - 2, y + 8 + k * 11); g.moveTo(x + ww + 2, y + 8 + k * 11); g.lineTo(x + ww + 36, y + 8 + k * 11); g.stroke(); }
      const gr = g.createLinearGradient(x, y, x + ww, y + hh); gr.addColorStop(0, '#2b3640'); gr.addColorStop(0.6, '#55697a'); gr.addColorStop(1, '#22303a');
      g.fillStyle = '#e9e2d2'; g.fillRect(x - 4, y - 4, ww + 8, hh + 8); g.fillStyle = gr; g.fillRect(x, y, ww, hh);
      g.fillStyle = '#e9e2d2'; g.fillRect(x + ww / 2 - 2, y, 4, hh); g.fillRect(x, y + hh * 0.42, ww, 4);
      g.fillStyle = '#c9bfae'; g.fillRect(x - 8, y + hh + 2, ww + 16, 8); // appui
    }
    g.fillStyle = 'rgba(80,70,60,.35)'; g.fillRect(0, h - 26, w, 26); // soubassement
  });
  const roof = canvasTex(renderer, 256, 256, (g, w, h) => { // tuiles rondes (3 × 3 m)
    g.fillStyle = '#8e3f22'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 12; r++) for (let c = 0; c < 10; c++) {
      const x = c * 25.6 + (r % 2) * 12.8, y = r * 21.3, l = 0.75 + Math.random() * 0.4;
      const gr = g.createLinearGradient(x, 0, x + 25, 0); gr.addColorStop(0, `rgb(${120 * l},${52 * l},${30 * l})`); gr.addColorStop(0.5, `rgb(${205 * l},${100 * l},${58 * l})`); gr.addColorStop(1, `rgb(${110 * l},${48 * l},${28 * l})`);
      g.fillStyle = gr; g.fillRect(x, y, 24, 22); g.fillStyle = 'rgba(40,15,8,.45)'; g.fillRect(x, y + 19, 24, 3);
    }
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '70,80,50' : '230,220,200'},${Math.random() * 0.12})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 3 + Math.random() * 10, 0, 7); g.fill(); }
  });
  const wood = canvasTex(renderer, 256, 256, (g, w, h) => { // planches de grange (4 × 4 m)
    for (let i = 0; i < 16; i++) { const l = 0.8 + Math.random() * 0.3; g.fillStyle = `rgb(${128 * l},${42 * l},${32 * l})`; g.fillRect(i * 16, 0, 16, h); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(i * 16, 0, 2, h); }
    noise(g, 0, 0, 'rgba(0,0,0,0)', 0, 0); for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.15})`; g.fillRect(Math.random() * w, Math.random() * h, 1, 4 + Math.random() * 10); }
  });
  const metal = canvasTex(renderer, 256, 256, (g, w, h) => { // tôle ondulée claire (teintée par instance), 4 × 4 m
    const gr = g.createLinearGradient(0, 0, 16, 0); gr.addColorStop(0, '#9a9a9a'); gr.addColorStop(0.5, '#f2f2f2'); gr.addColorStop(1, '#9a9a9a');
    g.fillStyle = gr; for (let x = 0; x < w; x += 16) { g.save(); g.translate(x, 0); g.fillRect(0, 0, 16, h); g.restore(); }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(110,60,30,${Math.random() * 0.18})`; const x = Math.random() * w; g.fillRect(x, Math.random() * h * 0.5, 2 + Math.random() * 5, 30 + Math.random() * 90); }
  });
  const container = canvasTex(renderer, 512, 128, (g, w, h) => { // flanc de conteneur 12,2 × 2,6 m
    for (let x = 0; x < w; x += 12) { const gr = g.createLinearGradient(x, 0, x + 12, 0); gr.addColorStop(0, '#8c8c8c'); gr.addColorStop(0.5, '#e6e6e6'); gr.addColorStop(1, '#8c8c8c'); g.fillStyle = gr; g.fillRect(x, 0, 12, h); }
    g.fillStyle = '#6e6e6e'; g.fillRect(0, 0, w, 7); g.fillRect(0, h - 9, w, 9); g.fillRect(0, 0, 8, h); g.fillRect(w - 8, 0, 8, h);
    for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(120,60,25,${Math.random() * 0.3})`; g.fillRect(Math.random() * w, 6, 2 + Math.random() * 4, 20 + Math.random() * 60); }
    g.fillStyle = 'rgba(255,255,255,.85)'; g.font = '800 34px sans-serif'; g.textBaseline = 'middle'; g.fillText('POMEL LINES', 150, h / 2);
  });
  const glass = canvasTex(renderer, 256, 256, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); for (let fl = 0; fl < 8; fl++) for (let c = 0; c < 8; c++) if (Math.random() < 0.55) { g.fillStyle = `hsl(${30 + Math.random() * 20},85%,${50 + Math.random() * 25}%)`; g.fillRect(c * 32 + 6, fl * 32 + 8, 20, 18); } });
  BTEX = { plaster, roof, wood, metal, container, glass };
  return BTEX;
}
// Maison à toit à deux pans : murs (groupe 0) de y = -2 (fondations) à h, pignons, toit débordant (groupe 1)
function houseGeo(w, d, h, rh, tileW = 6, tileR = 3) {
  const pos = [], uv = [], groups = [[], []];
  const quad = (g, a, b, c, e, ua) => { groups[g].push([a, b, c, a, c, e], [ua[0], ua[1], ua[2], ua[0], ua[2], ua[3]]); };
  const x0 = -w / 2, x1 = w / 2, z0 = -d / 2, z1 = d / 2, y0 = -2, o = 0.45;
  const wallUV = (len) => [[0, y0 / tileW], [len / tileW, y0 / tileW], [len / tileW, h / tileW], [0, h / tileW]];
  quad(0, [x0, y0, z1], [x1, y0, z1], [x1, h, z1], [x0, h, z1], wallUV(w));
  quad(0, [x1, y0, z0], [x0, y0, z0], [x0, h, z0], [x1, h, z0], wallUV(w));
  quad(0, [x1, y0, z1], [x1, y0, z0], [x1, h, z0], [x1, h, z1], wallUV(d));
  quad(0, [x0, y0, z0], [x0, y0, z1], [x0, h, z1], [x0, h, z0], wallUV(d));
  // pignons (triangles), avant et arrière
  for (const [z, s] of [[z1, 1], [z0, -1]]) groups[0].push([[x0 * s, h, z], [x1 * s, h, z], [0, h + rh, z]], [[0, h / tileW], [w / tileW, h / tileW], [w / 2 / tileW, (h + rh) / tileW]]);
  const slope = Math.hypot(w / 2 + o, rh + o * rh / (w / 2)), ey = h - o * rh / (w / 2);
  const rUV = [[0, 0], [(d + 2 * o) / tileR, 0], [(d + 2 * o) / tileR, slope / tileR], [0, slope / tileR]];
  quad(1, [x1 + o, ey, z1 + o], [x1 + o, ey, z0 - o], [0, h + rh, z0 - o], [0, h + rh, z1 + o], rUV);
  quad(1, [x0 - o, ey, z0 - o], [x0 - o, ey, z1 + o], [0, h + rh, z1 + o], [0, h + rh, z0 - o], rUV);
  const geo = new THREE.BufferGeometry(); let start = 0;
  for (let gi = 0; gi < 2; gi++) {
    let n = 0;
    for (let i = 0; i < groups[gi].length; i += 2) { const tri = groups[gi][i], uvs = groups[gi][i + 1]; tri.forEach((p) => pos.push(...p)); uvs.forEach((u) => uv.push(...u)); n += tri.length; }
    geo.addGroup(start, n, gi); start += n;
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals(); return geo;
}
// Pose au sol : hauteur la plus basse sous l'emprise (les fondations rattrapent la pente)
const groundAt = (ctx, x, z, r) => Math.min(ctx.h(x, z), ctx.h(x + r, z), ctx.h(x - r, z), ctx.h(x, z + r), ctx.h(x, z - r));

// ── Mer : reflets du ciel, deux couches de vaguelettes en mouvement, reflet du soleil ──
function sea(ctx, y, color, { size = 12000 } = {}) {
  const n = normalTexture(256, 12, 2.6, 41);
  const mat = new THREE.MeshPhysicalMaterial({ color, roughness: 0.06, metalness: 0, normalMap: n, normalScale: new THREE.Vector2(0.45, 0.45), envMapIntensity: 1.15, ior: 1.33, specularIntensity: 1 });
  const u = { time: { value: 0 } };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.time = u.time;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform float time;')
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;',
        'vec3 mapN = normalize((texture2D(normalMap, vWP.xz * 0.045 + vec2(time * 0.011, time * 0.006)).xyz * 2.0 - 1.0) + (texture2D(normalMap, vWP.xz * 0.13 - vec2(time * 0.017, -time * 0.009)).xyz * 2.0 - 1.0) * 0.6);'));
  };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), mat);
  m.position.set(ctx.cx, y, ctx.cz); ctx.scene.add(m);
  return (dt) => { u.time.value += dt; };
}

// ══ Campagne : vergers de pomelos, champs, haies, fermes ══
// (vines : la même campagne en version vignoble — Clos des Vignes — rangs de vigne, cyprès, fermes)
function verger(ctx, vines = false) {
  const { scene, renderer, rng, ok, occ, track } = ctx;
  // Parcellaire : grille de parcelles de ~70 m, légèrement tournée
  const ang = rng() * Math.PI, ca = Math.cos(ang), sa = Math.sin(ang), S = 70, E = ctx.maxR + 460;
  const parcels = [], VROW = 3.4; // écart entre deux rangs de vigne (m)
  for (let i = -E / S; i < E / S; i++) for (let j = -E / S; j < E / S; j++) {
    const u = (i + 0.5) * S, v = (j + 0.5) * S, x = ctx.cx + u * ca - v * sa, z = ctx.cz + u * sa + v * ca, d = ctx.df.get(x, z);
    if (Math.hypot(x - ctx.cx, z - ctx.cz) > E) continue;
    const r = rng(); let type = d < ctx.clear + 10 ? 'meadow' : r < (d < 360 ? 0.42 : 0.12) ? 'orchard' : r < 0.56 ? 'wheat' : r < 0.66 ? 'plow' : r < 0.76 ? 'lavender' : r < 0.82 ? 'farm' : 'meadow';
    if (vines) { const v = rng(); type = d < ctx.clear + 4 ? 'meadow' : v < 0.74 ? 'vine' : v < 0.8 ? 'plow' : v < 0.88 ? 'farm' : 'meadow'; }
    parcels.push({ x, z, type, d, hedge: rng() < 0.45, sx: S - 3, sz: S - 3 });
  }
  const T = buildTerrain({
    ...ctx.terrainBase, heightAmp: 16, hillScale: 260, mountains: 150, farColor: 0x5a6a3e, rock: 0x8a8070,
    macroDraw: (g, toPx, ppm, { noise }) => {
      const MS = g.canvas.width;
      paintBase(g, MS, noise, ['#4f6a2c', '#5d7a32', '#6e8a3a', '#7d9444', '#8f9a52']);
      for (const p of parcels) {
        const [px, py] = toPx(p.x, p.z), w = p.sx * ppm, h = p.sz * ppm;
        g.save(); g.translate(px, py); g.rotate(ang);
        const rows = (col, step, lw, a = 1) => { g.strokeStyle = col; g.globalAlpha = a; g.lineWidth = lw * ppm; for (let k = -h / 2; k < h / 2; k += step * ppm) { g.beginPath(); g.moveTo(-w / 2, k); g.lineTo(w / 2, k); g.stroke(); } g.globalAlpha = 1; };
        if (p.type === 'wheat') { g.fillStyle = ['#c9a64e', '#d4b25a', '#bf9a45'][(rng() * 3) | 0]; g.fillRect(-w / 2, -h / 2, w, h); rows('rgba(140,100,40,.35)', 2.5, 0.6); }
        else if (p.type === 'plow') { g.fillStyle = '#6e5235'; g.fillRect(-w / 2, -h / 2, w, h); rows('#4f3a25', 1.4, 0.6, 0.8); }
        else if (p.type === 'lavender') { g.fillStyle = '#58663a'; g.fillRect(-w / 2, -h / 2, w, h); rows('#7a64ad', 2.2, 1.2); }
        else if (p.type === 'orchard') { g.fillStyle = '#5f7a34'; g.fillRect(-w / 2, -h / 2, w, h); rows('rgba(70,55,30,.5)', 7, 1.6); }
        else if (p.type === 'vine') { g.fillStyle = '#8a7450'; g.fillRect(-w / 2, -h / 2, w, h); rows('#4f6428', VROW, 1.5); }
        else if (p.type === 'farm') { g.fillStyle = '#7a7a5a'; g.globalAlpha = 0.5; g.fillRect(-w * 0.3, -h * 0.3, w * 0.6, h * 0.6); g.globalAlpha = 1; }
        g.strokeStyle = 'rgba(120,100,70,.55)'; g.lineWidth = 2.2 * ppm; g.strokeRect(-w / 2 - 1.5 * ppm, -h / 2 - 1.5 * ppm, w + 3 * ppm, h + 3 * ppm); // chemins de terre
        g.restore();
      }
      speckles(g, MS, 40000, ['rgba(255,240,190,.08)', 'rgba(20,30,10,.1)', 'rgba(90,70,40,.08)']);
      paintShoulder(g, toPx, ppm, track, '#7a6a4c', 10.5);
    },
  });
  ctx.h = T.height;
  // Arbres : vergers en rangs, haies de feuillus et peupliers en bordure de parcelles
  const vine = [], vineFar = [], pom = [], pomFar = [], hedge = [], poplar = [], houses = [], barns = [], hay = [];
  for (const p of parcels) {
    const at = (u, v) => [p.x + u * ca - v * sa, p.z + u * sa + v * ca];
    if (p.type === 'orchard') for (let u = -p.sx / 2 + 3; u < p.sx / 2 - 2; u += 6.5) for (let v = -p.sz / 2 + 3; v < p.sz / 2 - 2; v += 7) {
      const [x, z] = at(u + (rng() - 0.5) * 0.8, v + (rng() - 0.5) * 0.8), d = ctx.df.get(x, z) - ctx.clear;
      if (d < 3) continue;
      (d < 130 ? pom : pomFar).push({ x, z, y: T.height(x, z) - 0.05, s: 0.85 + rng() * 0.35, r: rng() * 6 });
    }
    // rangs de vigne : tronçons de 4 m ; au-delà de 170 m, les rangs peints au sol suffisent
    if (p.type === 'vine' && p.d < 210) for (let v = -p.sz / 2 + VROW / 2; v < p.sz / 2 - 1; v += VROW) for (let u = -p.sx / 2 + 3; u < p.sx / 2 - 3; u += 4) {
      const [x, z] = at(u, v), d = ctx.df.get(x, z) - ctx.clear;
      if (d < 1.5 || d > 170) continue;
      (d < 55 ? vine : vineFar).push({ x, z, y: T.height(x, z) - 0.05, s: 0.95 + rng() * 0.12, r: -ang, c: tmpC.setHSL(0.17 + rng() * 0.05, 0.35, 0.86 + rng() * 0.12).getHex() });
    }
    if (p.hedge) for (let u = -p.sx / 2; u < p.sx / 2; u += rng() < 0.5 ? 5 : 9) {
      const [x, z] = at(u, -p.sz / 2 - 1.5);
      if (!ok(x, z, 3)) continue;
      if (rng() < 0.18) poplar.push({ x, z, y: T.height(x, z) - 0.1, s: 0.8 + rng() * 0.35 }); else hedge.push({ x, z, y: T.height(x, z) - 0.1, s: 0.55 + rng() * 0.5 });
    }
    if (p.type === 'farm' && ok(p.x, p.z, 22) && occ.free(p.x, p.z, 22)) {
      occ.add(p.x, p.z, 22);
      houses.push({ x: p.x, z: p.z, y: groundAt(ctx, p.x, p.z, 7), r: ang, c: tmpC.setHSL(0.09, 0.3, 0.8 + rng() * 0.2).getHex() });
      const [bx, bz] = at(18, 4); barns.push({ x: bx, z: bz, y: groundAt(ctx, bx, bz, 9), r: ang + Math.PI / 2 });
      for (let k = 0; k < 6; k++) { const [hx, hz] = at(-16 + (k % 3) * 3.2, 14 + Math.floor(k / 3) * 3.2); hay.push({ x: hx, z: hz, y: T.height(hx, hz) + 0.75, r: rng() * 6 }); }
    }
  }
  plant(scene, renderer, 'vine', vine);
  plant(scene, renderer, 'vine', vineFar, { lod: 1, shadow: false });
  plant(scene, renderer, 'pomelo', pom);
  plant(scene, renderer, 'pomelo', pomFar, { lod: 1, shadow: false });
  plant(scene, renderer, 'broadleaf', hedge);
  plant(scene, renderer, vines ? 'cypress' : 'poplar', poplar);
  // herbes hautes et fleurs sauvages au bord de la route ; bosquets sur les collines au loin
  roadside(ctx, T, { grass: 9000, flower: 2200 });
  const far = [];
  for (let i = 0; i < 2600; i++) { const a = rng() * Math.PI * 2, r = ctx.maxR + 520 + rng() * 900, x = ctx.cx + Math.cos(a) * r, z = ctx.cz + Math.sin(a) * r; if (T.noise.fbm(x / 160, z / 160) > 0.55) far.push({ x, z, y: T.height(x, z) - 0.3, s: 0.9 + rng() * 0.6 }); }
  plant(scene, renderer, 'broadleaf', far, { lod: 1, shadow: false, tile: 400 });
  const B = buildingTextures(renderer);
  instanced(scene, houseGeo(10, 8, 5.6, 2.6), [new THREE.MeshStandardMaterial({ map: B.plaster, roughness: 0.9 }), new THREE.MeshStandardMaterial({ map: B.roof, roughness: 0.75 })], houses);
  instanced(scene, houseGeo(12, 16, 6, 3.4, 4, 4), [new THREE.MeshStandardMaterial({ map: B.wood, roughness: 0.85 }), new THREE.MeshStandardMaterial({ map: B.metal, color: 0x6a6e72, roughness: 0.5, metalness: 0.6 })], barns);
  const straw = canvasTex(renderer, 128, 128, (g, w, h) => { noise(g, w, h, '#c9a24e', 0.3, 5000, ['255,235,170', '120,85,30']); g.strokeStyle = 'rgba(110,80,30,.4)'; for (let i = 0; i < 10; i++) { g.beginPath(); g.arc(w / 2, h / 2, i * 6, 0, 7); g.stroke(); } });
  instanced(scene, new THREE.CylinderGeometry(0.75, 0.75, 1.3, 16).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ map: straw, roughness: 0.95 }), hay);
  return null;
}

// Herbes hautes et fleurs le long de la piste (là où le terrain borde la route)
function roadside(ctx, T, { grass = 8000, flower = 1500, rock = 0, rockColor = 0x8a877f, reach = 32 } = {}) {
  const { track, rng } = ctx, out = { grass: [], flower: [], rock: [] };
  const L = track.P.length;
  const put = (list, n, near) => {
    for (let i = 0; i < n; i++) {
      const k = Math.floor(rng() * L), p = track.P[k], nr = track.NR[k], side = rng() < 0.5 ? -1 : 1;
      const off = ctx.clear - 4.5 + (near ? rng() ** 1.6 * reach : rng() * reach * 2), x = p.x + nr.x * off * side + (rng() - 0.5) * 3, z = p.z + nr.z * off * side + (rng() - 0.5) * 3;
      if (ctx.df.get(x, z) < 9.6) continue; // pas sur la route ni contre le muret côté piste
      list.push({ x, z, y: T.height(x, z) - 0.04, s: 0.7 + rng() * 0.8, r: rng() * 6 });
    }
  };
  put(out.grass, grass, true); put(out.flower, flower, true);
  plant(ctx.scene, ctx.renderer, 'grass', out.grass, { shadow: false, tile: 120 });
  plant(ctx.scene, ctx.renderer, 'flower', out.flower, { shadow: false, tile: 120 });
  if (rock) { put(out.rock, rock, false); rocks(ctx, out.rock.map((r) => ({ ...r, s: 0.4 + rng() * 1.4 })), rockColor); }
}
function rocks(ctx, list, color, shadow = true) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.92, vertexColors: true, normalMap: normalTexture(128, 8, 3, 55), normalScale: new THREE.Vector2(1.2, 1.2) });
  const groups = [[], [], []]; list.forEach((r, i) => groups[i % 3].push({ ...r, sx: r.s * (0.8 + Math.random() * 0.6), sy: r.s * (0.6 + Math.random() * 0.5), sz: r.s * (0.8 + Math.random() * 0.6) }));
  groups.forEach((g, k) => instanced(ctx.scene, rockGeometry(k * 7 + 3), mat, g, shadow));
}

// ══ Forêt de montagne : sapins serrés, feuillus d'automne, rochers, sommets ══
// (winter : la même forêt sous la neige — Station des Cimes)
function foret(ctx, winter = false) {
  const { scene, renderer, rng, track } = ctx;
  const snowy = ctx.ambId === 'couchant'; // le col : sommets enneigés au soleil couchant
  const T = buildTerrain({
    ...ctx.terrainBase, heightAmp: 34, hillScale: 170, mountains: winter ? 520 : snowy ? 420 : 300, farColor: winter ? 0xdfe6ee : 0x34452f, rock: winter ? 0x8b929c : 0x77746c, snow: snowy ? 230 : 0,
    macroDraw: (g, toPx, ppm, { noise }) => {
      const MS = g.canvas.width;
      if (winter) {
        paintBase(g, MS, noise, ['#c3cfdd', '#d3dce7', '#e2e8ef', '#eef2f6', '#f7f9fb'], 1.3);
        speckles(g, MS, 30000, ['rgba(150,170,200,.14)', 'rgba(255,255,255,.3)'], [1, 5]);
        return paintShoulder(g, toPx, ppm, track, '#e9eef4', 10.2);
      }
      paintBase(g, MS, noise, ['#2b3820', '#34422a', '#3d4a2c', '#4a5233', '#5b5a3a'], 1.3);
      speckles(g, MS, 60000, ['rgba(120,85,40,.12)', 'rgba(15,20,10,.14)', 'rgba(160,140,90,.08)'], [1, 4]);
      for (let i = 0; i < 70; i++) { const [x, y] = [Math.random() * MS, Math.random() * MS]; g.fillStyle = `rgba(${rng() < 0.5 ? '110,120,70' : '120,115,100'},${0.25 + rng() * 0.3})`; g.beginPath(); g.ellipse(x, y, 20 + rng() * 60, 15 + rng() * 40, rng() * 3, 0, 7); g.fill(); } // clairières, pierriers
      paintShoulder(g, toPx, ppm, track, '#6c6250', 10.2);
    },
  });
  ctx.h = T.height;
  // sapins givrés : la teinte éclaircit le feuillage au-delà de 1 (l'atlas est sombre)
  const frost = () => { const k = 1.9 + rng() * 0.9; return new THREE.Color(k * 1.75, k * 1.15, k * 1.7); };
  const near = [], mid = [], autumn = [], bush = [], stones = [];
  const E = ctx.maxR + 260;
  for (let x = ctx.cx - E; x < ctx.cx + E; x += 5.2) for (let z = ctx.cz - E; z < ctx.cz + E; z += 5.2) {
    const tx = x + (rng() - 0.5) * 4.4, tz = z + (rng() - 0.5) * 4.4, d = ctx.df.get(tx, tz) - ctx.clear;
    if (d < 1.5) continue;
    const dens = T.noise.fbm(tx / 90, tz / 90); // clairières
    if (dens < 0.38 || (d > 45 && rng() < 0.5) || (d > 120 && rng() < 0.55)) continue;
    const y = T.height(tx, tz) - 0.2, r = rng();
    if (r < 0.04) { stones.push({ x: tx, z: tz, y: y + 0.2, s: 0.6 + rng() * 1.8, r: rng() * 6 }); continue; }
    if (d < 10 && r < 0.3) { if (!winter) bush.push({ x: tx, z: tz, y, s: 0.8 + rng() * 0.6 }); continue; }
    if (winter && ctx.occ && !ctx.occ.free(tx, tz, 2)) continue;
    const it = { x: tx, z: tz, y, s: 0.7 + rng() * 0.6, r: rng() * 6, ...(winter ? { c: frost() } : {}) };
    if (rng() < (winter ? 0 : snowy ? 0.08 : 0.15)) autumn.push({ ...it, s: it.s * 0.9 });
    else (d < 45 ? near : mid).push(it);
  }
  plant(scene, renderer, 'fir', near);
  plant(scene, renderer, 'fir', mid, { lod: 1, shadow: false });
  plant(scene, renderer, 'autumn', autumn);
  plant(scene, renderer, 'bush', bush);
  rocks(ctx, stones, winter ? 0xc4ccd6 : 0x7d7a72);
  if (winter) roadside(ctx, T, { grass: 0, flower: 0, rock: 160, rockColor: 0xd2dae4 }); else roadside(ctx, T, { grass: 6000, flower: 600, rock: 220 });
  // forêt lointaine sur les pentes (silhouettes légères)
  const far = [];
  for (let i = 0; i < 5200; i++) { const a = rng() * Math.PI * 2, r = E + rng() * 1100, x = ctx.cx + Math.cos(a) * r, z = ctx.cz + Math.sin(a) * r, y = T.height(x, z); if (y < (snowy ? 200 : 260) && T.noise.fbm(x / 120, z / 120) > 0.42) far.push({ x, z, y: y - 0.5, s: 0.9 + rng() * 0.7, ...(winter ? { c: frost() } : {}) }); }
  plant(scene, renderer, 'fir', far, { lod: 1, shadow: false, tile: 500 });
  return null;
}

// ══ Corniche : presqu'île de garrigue, pins parasols, cyprès, villas, phare, mer ══
function corniche(ctx) {
  const { scene, renderer, rng, ok, occ, track, amb } = ctx, RL = ctx.maxR + 85;
  const T = buildTerrain({
    ...ctx.terrainBase, heightAmp: 20, hillScale: 210, mountains: 260, farColor: 0x6d7556, rock: 0xb8ad94,
    mountainMask: (a) => { const k = Math.cos(a - ctx.landDir); return THREE.MathUtils.smoothstep(k, 0.1, 0.6); }, // la côte d'en face, d'un seul côté
    shape: (h, x, z, r) => { // falaises : la presqu'île plonge dans la mer
      const c = THREE.MathUtils.smoothstep(r, RL - 12, RL + 30);
      const far = THREE.MathUtils.smoothstep(r, ctx.maxR + 700, ctx.maxR + 1500) * ctx.mtn(Math.atan2(z - ctx.cz, x - ctx.cx));
      return h * (1 - c) + (c * -9) * (1 - far) + (far * h);
    },
    macroDraw: (g, toPx, ppm, { noise }) => {
      const MS = g.canvas.width;
      paintBase(g, MS, noise, ['#7b7a52', '#8d8a5c', '#a39a6a', '#b4a87a', '#c4b88f']);
      for (let i = 0; i < 260; i++) { const x = Math.random() * MS, y = Math.random() * MS; g.fillStyle = `rgba(${rng() < 0.6 ? '62,78,40' : '215,205,180'},${0.25 + rng() * 0.35})`; g.beginPath(); g.ellipse(x, y, 6 + rng() * 26, 4 + rng() * 18, rng() * 3, 0, 7); g.fill(); } // touffes de garrigue, calcaire
      speckles(g, MS, 50000, ['rgba(255,250,220,.1)', 'rgba(60,60,30,.12)', 'rgba(100,110,60,.1)']);
      // bord de mer : rochers clairs puis sable
      const [cx, cy] = toPx(ctx.cx, ctx.cz); g.lineWidth = 26 * ppm; g.strokeStyle = 'rgba(205,195,170,.9)'; g.beginPath(); g.arc(cx, cy, (RL - 4) * ppm, 0, 7); g.stroke();
      paintShoulder(g, toPx, ppm, track, '#b3a684', 9.6);
    },
  });
  ctx.h = T.height;
  const update = sea(ctx, -1.2, amb.night ? 0x081624 : ctx.ambId === 'heureBleue' ? 0x0f2a40 : 0x15485e);
  const pines = [], cypress = [], bushes = [], coast = [];
  for (let i = 0; i < 5200; i++) {
    const a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * (RL - 16), x = ctx.cx + Math.cos(a) * r, z = ctx.cz + Math.sin(a) * r, t = rng();
    const rad = t < 0.14 ? 5 : t < 0.24 ? 1.3 : 1.2;
    if (!ok(x, z, rad * 0.6) || !occ.free(x, z, rad)) continue;
    occ.add(x, z, rad);
    const y = T.height(x, z) - 0.1;
    if (t < 0.14) pines.push({ x, z, y, s: 0.8 + rng() * 0.45 }); else if (t < 0.24) cypress.push({ x, z, y, s: 0.75 + rng() * 0.45 }); else bushes.push({ x, z, y, s: 0.6 + rng() * 0.8, c: tmpC.setHSL(0.2, 0.15, 0.8 + rng() * 0.3).getHex() });
  }
  plant(scene, renderer, 'pine', pines);
  plant(scene, renderer, 'cypress', cypress);
  plant(scene, renderer, 'bush', bushes);
  for (let a = 0; a < Math.PI * 2; a += 5 / RL) for (const k of [1.01, 0.985]) { // côte rocheuse
    const rr = RL * k + (rng() - 0.4) * 8, x = ctx.cx + Math.cos(a) * rr, z = ctx.cz + Math.sin(a) * rr;
    if (ok(x, z, 6)) coast.push({ x, z, y: -1.6 + rng() * 1.2, s: (k > 1 ? 4 : 3) + rng() * 5, r: rng() * 6 });
  }
  rocks(ctx, coast, 0xcfc4a8);
  roadside(ctx, T, { grass: 5000, flower: 2600, rock: 160 });
  // villas blanches, toits de tuiles, piscine
  const villas = [], pools = [];
  for (let i = 0; i < 300 && villas.length < 18; i++) {
    const a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * (RL - 30), x = ctx.cx + Math.cos(a) * r, z = ctx.cz + Math.sin(a) * r;
    if (!ok(x, z, 14) || !occ.free(x, z, 13)) continue;
    occ.add(x, z, 13); const ro = rng() * 6, y = groundAt(ctx, x, z, 8);
    villas.push({ x, z, y, r: ro, c: tmpC.setHSL(0.1, 0.3, 0.92 + rng() * 0.08).getHex() });
    pools.push({ x: x + Math.sin(ro) * 9, z: z + Math.cos(ro) * 9, y: y + 0.12, r: ro });
  }
  const B = buildingTextures(renderer);
  instanced(scene, houseGeo(12, 9, 6.2, 2.4), [new THREE.MeshStandardMaterial({ map: B.plaster, roughness: 0.9 }), new THREE.MeshStandardMaterial({ map: B.roof, roughness: 0.75 })], villas);
  instanced(scene, new THREE.BoxGeometry(7, 0.3, 4).translate(0, -0.1, 0), new THREE.MeshStandardMaterial({ color: 0x3fb7cf, roughness: 0.05, metalness: 0.1, emissive: amb.night ? 0x0a3a4a : 0 }), pools, false);
  // phare sur la pointe la plus éloignée de la piste
  let best = null;
  for (let a = 0; a < Math.PI * 2; a += 0.05) { const x = ctx.cx + Math.cos(a) * (RL - 12), z = ctx.cz + Math.sin(a) * (RL - 12), d = ctx.df.get(x, z); if (!best || d > best.d) best = { x, z, d }; }
  if (best && best.d > ctx.clear + 8) {
    const lh = new THREE.Group(), white = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.7 }), red = new THREE.MeshStandardMaterial({ color: 0xc23b2e, roughness: 0.6 });
    const add = (geo, m, y) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.castShadow = o.receiveShadow = true; lh.add(o); };
    add(new THREE.CylinderGeometry(2.2, 3.2, 22, 24), white, 11); add(new THREE.CylinderGeometry(2.42, 2.6, 3, 24), red, 14);
    add(new THREE.CylinderGeometry(2.1, 2.1, 3.2, 16), new THREE.MeshStandardMaterial({ color: 0xfff1b0, emissive: 0xffe39a, emissiveIntensity: amb.night || amb.headlights ? 6 : 0.6 }), 23.6);
    add(new THREE.ConeGeometry(2.8, 2.6, 16), red, 26.5);
    lh.position.set(best.x, groundAt(ctx, best.x, best.z, 3), best.z); scene.add(lh);
  }
  // voiliers au large
  const boats = [];
  for (let i = 0; i < 14; i++) { const a = rng() * Math.PI * 2, r = RL + 50 + rng() * 380; boats.push({ x: ctx.cx + Math.cos(a) * r, z: ctx.cz + Math.sin(a) * r, y: -1.2, r: rng() * 6, s: 0.8 + rng() * 0.5 }); }
  const hull = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.4 }), sail = new THREE.MeshStandardMaterial({ color: 0xfbfaf5, roughness: 0.8, side: THREE.DoubleSide });
  instanced(scene, new THREE.BoxGeometry(2.6, 1.2, 9).translate(0, 0.5, 0), hull, boats, false);
  instanced(scene, new THREE.ConeGeometry(2.4, 10, 3).scale(1, 1, 0.06).translate(0, 6.2, 0.6), sail, boats, false);
  return update;
}

// ══ Port de nuit : conteneurs, portiques, hangars, cargos, projecteurs, ville au loin ══
function port(ctx) {
  const { scene, rng, ok, occ, renderer, amb } = ctx, E = 95, B = ctx.B;
  const x0 = B.minX - E, x1 = B.maxX + E, z0 = B.minZ - E, z1 = B.maxZ + E, W = x1 - x0, D = z1 - z0;
  const wet = !!amb.night || !!ctx.track.wet;
  const conc = canvasTex(renderer, 512, 512, (g, w, h) => {
    noise(g, w, h, '#5f5e5a', 0.14, 40000);
    for (let i = 0; i < 18; i++) { g.fillStyle = `rgba(10,10,10,${0.08 + Math.random() * 0.14})`; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 10 + Math.random() * 40, 6 + Math.random() * 26, Math.random() * 3, 0, 7); g.fill(); } // taches d'huile
    g.strokeStyle = 'rgba(25,25,25,.45)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    g.fillStyle = 'rgba(230,190,60,.6)'; g.fillRect(0, h * 0.48, w * 0.45, 7);
  });
  conc.repeat.set(W / 16, D / 16);
  const rough = canvasTex(renderer, 256, 256, (g, w, h) => { g.fillStyle = wet ? '#6a6a6a' : '#e8e8e8'; g.fillRect(0, 0, w, h); if (wet) for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(0,0,0,${0.4 + Math.random() * 0.4})`; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 12 + Math.random() * 40, 8 + Math.random() * 24, Math.random() * 3, 0, 7); g.fill(); } });
  rough.colorSpace = THREE.NoColorSpace; rough.repeat.set(W / 40, D / 40);
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: conc, roughnessMap: rough, roughness: 1, envMapIntensity: wet ? 1.6 : 0.8 }));
  pad.position.set((x0 + x1) / 2, -0.03, (z0 + z1) / 2); pad.receiveShadow = true; scene.add(pad);
  const quay = new THREE.MeshStandardMaterial({ color: 0x2f3134, roughness: 0.9 });
  for (const [px, pz, sx, sz] of [[(x0 + x1) / 2, z0, W + 2, 2], [(x0 + x1) / 2, z1, W + 2, 2], [x0, (z0 + z1) / 2, 2, D], [x1, (z0 + z1) / 2, 2, D]]) { const q = new THREE.Mesh(new THREE.BoxGeometry(sx, 6, sz), quay); q.position.set(px, -3, pz); scene.add(q); }
  // le relief au loin : collines sombres de l'autre côté de l'eau
  ctx.h = () => 0;
  buildTerrain({
    ...ctx.terrainBase, heightAmp: 0, hillScale: 300, mountains: 240, farColor: 0x1e2430, rock: 0x2a2e36,
    mountainMask: (a) => THREE.MathUtils.smoothstep(Math.cos(a - ctx.landDir), -0.2, 0.5),
    shape: (h, x, z, r) => (Math.abs(x - (x0 + x1) / 2) < W / 2 + 2 && Math.abs(z - (z0 + z1) / 2) < D / 2 + 2 ? -6 : h - 9 * (1 - THREE.MathUtils.smoothstep(r, ctx.maxR + 900, ctx.maxR + 1600))),
    macroDraw: (g) => { g.fillStyle = '#1b2026'; g.fillRect(0, 0, g.canvas.width, g.canvas.height); },
  });
  const update = sea(ctx, -1.6, amb.night ? 0x050c16 : 0x173444);
  const Bt = buildingTextures(renderer);
  // hangars d'abord, puis portiques au bord des quais, puis conteneurs dans ce qui reste
  const sheds = [];
  for (let i = 0; i < 60 && sheds.length < 9; i++) {
    const w = 50 + rng() * 30, d = 24 + rng() * 10, h = 10 + rng() * 5, x = x0 + 30 + rng() * (W - 60), z = z0 + 30 + rng() * (D - 60), rad = Math.hypot(w, d) / 2;
    if (ok(x, z, rad) && occ.free(x, z, rad)) { occ.add(x, z, rad); sheds.push({ x, z, sx: w / 12, sz: d / 16, sy: h / 6, c: [0x8d99a6, 0xb7b0a2, 0x6f8a95, 0xa65d47][(rng() * 4) | 0] }); }
  }
  instanced(scene, houseGeo(12, 16, 6, 1.2, 4, 4), [new THREE.MeshStandardMaterial({ map: Bt.metal, roughness: 0.55, metalness: 0.45 }), new THREE.MeshStandardMaterial({ map: Bt.metal, color: 0x5a5e62, roughness: 0.5, metalness: 0.6 })], sheds);
  const cranes = [], beacons = [];
  const edges = [[x0, z0, x1, z0, 0, -1], [x0, z1, x1, z1, 0, 1], [x0, z0, x0, z1, -1, 0], [x1, z0, x1, z1, 1, 0]];
  for (const [ax, az, bx, bz, nx, nz] of edges) {
    const len = Math.hypot(bx - ax, bz - az);
    for (let s = 40; s < len - 40; s += 55) {
      const x = ax + (bx - ax) * s / len - nx * 14, z = az + (bz - az) * s / len - nz * 14;
      if (cranes.length < 10 && ok(x, z, 20) && occ.free(x, z, 16)) { occ.add(x, z, 16); const r = Math.atan2(nx, nz); cranes.push({ x, z, r }); beacons.push({ x: x + nx * 52, z: z + nz * 52, y: 34.5 }, { x, z, y: 46 }); }
    }
  }
  const red = new THREE.MeshStandardMaterial({ color: 0xb8352a, roughness: 0.55, metalness: 0.4 }), white = new THREE.MeshStandardMaterial({ color: 0xd8d4cc, roughness: 0.6, metalness: 0.3 });
  const legs = [-1, 1].flatMap((a) => [-1, 1].map((b) => new THREE.BoxGeometry(1.2, 34, 1.2).translate(a * 9, 17, b * 8)));
  for (const geo of [...legs, new THREE.BoxGeometry(20, 2, 2).translate(0, 30, 8), new THREE.BoxGeometry(20, 2, 2).translate(0, 30, -8), new THREE.BoxGeometry(1, 12, 1).translate(0, 40, -2)]) instanced(scene, geo, red, cranes);
  for (const geo of [new THREE.BoxGeometry(3, 3, 80).translate(0, 34, 22), new THREE.BoxGeometry(7, 6, 10).translate(0, 38, -10)]) instanced(scene, geo, white, cranes);
  instanced(scene, new THREE.SphereGeometry(0.6, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3030).multiplyScalar(4), fog: false }), beacons, false);
  // conteneurs (12 × 2,6 × 2,4 m), empilés sur 1 à 4 niveaux
  const PAL = [0xa8402e, 0x2d5b8c, 0x3f7a4a, 0xd8822e, 0x8a8f94, 0xe9e4d8, 0xf5cf4a, 0x7a2e4a, 0x1f6f78];
  const boxes = [];
  for (let x = x0 + 12; x < x1 - 12; x += 13.6) for (let z = z0 + 10, row = 0; z < z1 - 10; z += row % 7 === 6 ? 14 : 2.7, row++) {
    if (row % 7 === 6) continue;
    if (rng() < 0.15 || !ok(x, z, 7) || !occ.free(x, z, 6.4)) continue;
    const n = 1 + Math.floor(rng() ** 1.6 * 4);
    for (let k = 0; k < n; k++) boxes.push({ x, z, y: k * 2.6, c: PAL[(rng() * PAL.length) | 0], r: (rng() < 0.5 ? 0 : Math.PI) });
  }
  const ships = [];
  for (const [ax, az, bx, bz, nx, nz] of edges.slice(0, 2)) {
    const mx = (ax + bx) / 2 + (rng() - 0.5) * 100, mz = (az + bz) / 2, sx = mx + nx * 30, sz = mz + nz * 30;
    const r = Math.atan2(bx - ax, bz - az); ships.push({ x: sx, z: sz, r });
    const fx = Math.sin(r), fz = Math.cos(r), lx = fz, lz = -fx;
    for (let b = -6; b <= 5; b++) for (let c = -4; c <= 4; c++) for (let k = 0; k < 2 + ((b * 7 + c) & 1); k++) boxes.push({ x: sx + fx * (b * 13.2 + 10) + lx * c * 2.6, z: sz + fz * (b * 13.2 + 10) + lz * c * 2.6, y: 10 + k * 2.6, r: r + Math.PI / 2, c: PAL[(rng() * PAL.length) | 0] });
  }
  const cGeo = new THREE.BoxGeometry(12.2, 2.55, 2.44).translate(0, 1.3, 0);
  { const uv = cGeo.attributes.uv; for (let i = 0; i < uv.count; i++) if (i < 16) uv.setXY(i, uv.getX(i) * (i < 8 ? 0.2 : 0.05), uv.getY(i)); } // bouts, dessus et dessous du conteneur : sans le logo
  instanced(scene, cGeo, new THREE.MeshStandardMaterial({ map: Bt.container, roughness: 0.6, metalness: 0.35 }), boxes);
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x1d2a3a, roughness: 0.6, metalness: 0.2 });
  instanced(scene, new THREE.BoxGeometry(28, 14, 190).translate(0, 3, 0), hullMat, ships);
  instanced(scene, new THREE.BoxGeometry(28.2, 2.5, 190.2).translate(0, -2.5, 0), new THREE.MeshStandardMaterial({ color: 0x8c2a24, roughness: 0.7 }), ships);
  instanced(scene, new THREE.BoxGeometry(24, 16, 12).translate(0, 18, -84), new THREE.MeshStandardMaterial({ color: 0xf1efe9, roughness: 0.7, emissive: 0xffd9a0, emissiveMap: Bt.glass, emissiveIntensity: amb.night ? 1.4 : 0 }), ships);
  // mâts d'éclairage (avec halo au sol la nuit)
  const masts = [];
  for (let i = 0; i < 80 && masts.length < 14; i++) { const x = x0 + rng() * W, z = z0 + rng() * D; if (ok(x, z, 4) && occ.free(x, z, 3)) { occ.add(x, z, 3); masts.push({ x, z, r: rng() * 6 }); } }
  instanced(scene, new THREE.CylinderGeometry(0.25, 0.45, 28, 8).translate(0, 14, 0), new THREE.MeshStandardMaterial({ color: 0x50555b, roughness: 0.5, metalness: 0.6 }), masts);
  instanced(scene, new THREE.BoxGeometry(3.6, 0.3, 1.2).translate(0, 27.6, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff1c8).multiplyScalar(amb.night ? 5 : 1.2) }), masts, false);
  if (amb.night || amb.headlights) {
    const glow = canvasTex(renderer, 128, 128, (g, w, h) => { const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); r.addColorStop(0, 'rgba(255,230,180,.75)'); r.addColorStop(0.5, 'rgba(255,210,150,.22)'); r.addColorStop(1, 'rgba(255,200,140,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); }, false);
    const g = instanced(scene, new THREE.PlaneGeometry(56, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), masts.map((m) => ({ ...m, y: 0.22 })), false);
    if (g) g.renderOrder = 1;
  }
  const bol = [];
  for (const [ax, az, bx, bz, nx, nz] of edges) { const len = Math.hypot(bx - ax, bz - az); for (let s = 6; s < len; s += 14) bol.push({ x: ax + (bx - ax) * s / len - nx * 1.2, z: az + (bz - az) * s / len - nz * 1.2 }); }
  instanced(scene, new THREE.CylinderGeometry(0.35, 0.45, 0.9, 10).translate(0, 0.45, 0), new THREE.MeshStandardMaterial({ color: 0x22262a, roughness: 0.6, metalness: 0.5 }), bol, false);
  // ville illuminée de l'autre côté de l'eau
  const towers = [];
  for (let i = 0; i < 70; i++) { const a = ctx.landDir + (rng() - 0.5) * 1.6, r = ctx.maxR + 1100 + rng() * 700, h = 30 + rng() ** 2 * 150; towers.push({ x: ctx.cx + Math.cos(a) * r, z: ctx.cz + Math.sin(a) * r, y: -2, sx: 18 + rng() * 26, sy: h, sz: 18 + rng() * 26, r: rng() * 6 }); }
  Bt.glass.wrapS = Bt.glass.wrapT = THREE.RepeatWrapping;
  instanced(scene, new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0x1a1d24, roughness: 0.6, emissive: 0xffffff, emissiveMap: Bt.glass, emissiveIntensity: amb.night ? 2.2 : 0.2 }), towers, false);
  return update;
}

// ══ Station de ski : la forêt sous la neige, chalets, télésiège, neige qui tombe ══
function neige(ctx) {
  const { scene, renderer, rng, occ, ok } = ctx;
  // emplacements réservés avant la forêt : chalets près de la piste, ligne du télésiège vers le large
  const chalets = [];
  for (let i = 0; i < 900 && chalets.length < 16; i++) {
    const p = ctx.track.P[(rng() * ctx.track.P.length) | 0], a = rng() * Math.PI * 2, r = 32 + rng() * 60, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
    if (!ok(x, z, 11) || !occ.free(x, z, 13)) continue;
    occ.add(x, z, 13); chalets.push({ x, z, r: rng() * 6, c: tmpC.setHSL(0.07, 0.25, 0.75 + rng() * 0.25).getHex() });
  }
  const la = ctx.landDir, pyl = [];
  for (let k = 0; k < 16; k++) { const r = ctx.maxR + 40 + k * 55, x = ctx.cx + Math.cos(la) * r, z = ctx.cz + Math.sin(la) * r; if (ok(x, z, 6)) { pyl.push({ x, z }); occ.add(x, z, 9); } }
  foret(ctx, true);
  chalets.forEach((c) => (c.y = groundAt(ctx, c.x, c.z, 6))); pyl.forEach((p) => (p.y = ctx.h(p.x, p.z)));
  const B = buildingTextures(renderer);
  instanced(scene, houseGeo(11, 9, 5.2, 3.6), [new THREE.MeshStandardMaterial({ map: B.wood, roughness: 0.85 }), new THREE.MeshStandardMaterial({ color: 0xf2f5f9, roughness: 0.75 })], chalets);
  // fenêtres allumées : un bandeau chaud sur les deux façades
  instanced(scene, mergeGeometries([-1, 1].flatMap((s) => [-3, 0, 3].map((x) => new THREE.BoxGeometry(1.3, 1.2, 0.08).translate(x, 2.1, s * 4.53)))), new THREE.MeshStandardMaterial({ color: 0x3a2a18, emissive: 0xffc878, emissiveIntensity: 1.5, roughness: 0.4 }), chalets, false);
  // télésiège : pylônes, câbles tendus d'un pylône à l'autre, nacelles
  const steel = new THREE.MeshStandardMaterial({ color: 0x59636e, roughness: 0.5, metalness: 0.6 }), rot = -la, H = 15;
  instanced(scene, mergeGeometries([new THREE.CylinderGeometry(0.28, 0.45, H + 4, 10).translate(0, H / 2 - 2, 0), new THREE.BoxGeometry(0.5, 0.45, 6.4).translate(0, H, 0)]), steel, pyl.map((p) => ({ ...p, r: rot })));
  const cable = [], cabins = [];
  for (let k = 1; k < pyl.length; k++) {
    const a = pyl[k - 1], b = pyl[k], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dy, dz);
    for (const s of [-3, 3]) {
      const ox = -Math.sin(la) * s, oz = Math.cos(la) * s, g = new THREE.CylinderGeometry(0.045, 0.045, L, 5);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, dz).normalize())); g.translate((a.x + b.x) / 2 + ox, (a.y + b.y) / 2 + H, (a.z + b.z) / 2 + oz); cable.push(g);
      for (const f of [0.25, 0.75]) cabins.push({ x: a.x + dx * f + ox, y: a.y + dy * f + H - 3.4, z: a.z + dz * f + oz, r: rot, c: [0xF5CF4A, 0xFF7C86, 0x86D19A][(rng() * 3) | 0] });
    }
  }
  if (cable.length) scene.add(new THREE.Mesh(mergeGeometries(cable), new THREE.MeshBasicMaterial({ color: 0x2b3036 })));
  instanced(scene, new THREE.BoxGeometry(1.9, 1.7, 1.5), new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.2 }), cabins, false);
  instanced(scene, new THREE.BoxGeometry(0.1, 2.6, 0.1).translate(0, 2.1, 0), steel, cabins.map(({ c: _c, ...o }) => o), false);
  return snowfall(ctx);
}
// Neige qui tombe : une boîte de flocons qui suit la caméra (tout le mouvement se fait sur la carte graphique)
function snowfall(ctx) {
  const n = matchMedia('(pointer: coarse)').matches ? 1100 : 2600, S = 46, pos = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) pos[i] = ctx.rng() * S;
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const u = { time: { value: 0 }, size: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `uniform float time, size; varying float vA; void main() {
      float S = ${S.toFixed(1)}; vec3 p = position + vec3(sin(time * 0.6 + position.y) * 0.8, -time * (1.6 + fract(position.x * 7.3) * 1.1), cos(time * 0.5 + position.x) * 0.8);
      p = mod(p - cameraPosition, S) - S * 0.5 + cameraPosition;
      vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
      float d = -mv.z; gl_PointSize = clamp(size * (0.05 + fract(position.z * 3.7) * 0.05) / max(d, 0.5), 1.0, 9.0);
      vA = smoothstep(S * 0.5, S * 0.3, d) * smoothstep(0.8, 3.0, d); }`,
    fragmentShader: 'varying float vA; void main() { float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(0.95, 0.97, 1.0), smoothstep(0.5, 0.15, r) * vA * 0.8); }',
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 3;
  const v = new THREE.Vector2(); pts.onBeforeRender = (r) => { u.size.value = r.getDrawingBufferSize(v).y; };
  ctx.scene.add(pts);
  return (dt) => { u.time.value += dt; };
}

// ══ Désert : dunes, buttes rouges, cactus, oasis, village d'adobe ══
function cactusGeo() {
  const arm = (r, h) => mergeGeometries([new THREE.CylinderGeometry(r, r * 1.05, h, 7, 1, true).translate(0, h / 2, 0), new THREE.SphereGeometry(r, 7, 2, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, h, 0)]);
  const side = (s, y, h) => mergeGeometries([new THREE.CylinderGeometry(0.17, 0.17, 0.95, 6, 1, true).rotateZ(Math.PI / 2).translate(s * 0.55, y, 0), arm(0.18, h).translate(s * 0.98, y - 0.05, 0)]);
  return mergeGeometries([arm(0.3, 4.4), side(1, 1.9, 1.5), side(-1, 2.4, 1.1)]);
}
function palmGeo() { // [tronc, palmes]
  const trunk = new THREE.CylinderGeometry(0.16, 0.27, 7.5, 7).translate(0, 3.6, 0), leaves = [];
  for (let k = 0; k < 11; k++) {
    const g = new THREE.PlaneGeometry(3.6, 0.75, 6, 2).translate(1.8, 0, 0), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), w = Math.sin(Math.min(1, x / 3.6 + 0.12) * Math.PI) ** 0.6, y = p.getY(i) * w; p.setXYZ(i, x, 0.75 * x - 0.36 * x * x * (k % 2 ? 1 : 0.72) - Math.abs(y) * 0.55, y); }
    g.computeVertexNormals(); leaves.push(g.rotateY((k / 11) * Math.PI * 2 + (k % 2) * 0.2).translate(0, 7.25, 0));
  }
  return [trunk, mergeGeometries(leaves)];
}
function desert(ctx) {
  const { scene, renderer, rng, ok, occ, track } = ctx, E = ctx.maxR + 420;
  // oasis : le point le plus éloigné de la piste, à l'intérieur du circuit si possible
  let o = null;
  for (let i = 0; i < 1500; i++) { const a = rng() * 6.283, r = Math.sqrt(rng()) * ctx.maxR, x = ctx.cx + Math.cos(a) * r, z = ctx.cz + Math.sin(a) * r, d = ctx.df.get(x, z); if (d < 120 && (!o || d > o.d)) o = { x, z, d }; }
  if (o && o.d <= ctx.clear + 20) o = null;
  const R = o ? Math.min(20, o.d - ctx.clear - 12) : 0, yo = o ? (ctx.terrainBase.lift?.(o.x, o.z) || 0) + 1 : 0, sm = THREE.MathUtils.smoothstep;
  const T = buildTerrain({
    ...ctx.terrainBase, heightAmp: 30, hillScale: 135, mountains: 260, farColor: 0xc79a62, rock: 0xb87a4a,
    shape: o ? (h, x, z) => { const q = Math.hypot(x - o.x, z - o.z), k = 1 - sm(q, R * 0.95, R + 9); return k > 0 ? h * (1 - k) + (yo - 1.6 * (1 - sm(q, R * 0.35, R * 0.85))) * k : h; } : null, // cuvette de l'oasis
    macroDraw: (g, toPx, ppm, { noise }) => {
      const MS = g.canvas.width;
      paintBase(g, MS, noise, ['#b98a55', '#c89a62', '#d6ab72', '#e0ba84', '#e8c896'], 0.9);
      // rides du vent : traits clairs et sombres, tous dans la même direction
      for (let i = 0; i < 2600; i++) { const x = Math.random() * MS, y = Math.random() * MS, l = (6 + Math.random() * 18) * ppm; g.strokeStyle = Math.random() < 0.5 ? 'rgba(255,236,196,.16)' : 'rgba(120,76,38,.13)'; g.lineWidth = (0.5 + Math.random() * 0.8) * ppm; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l * 0.5, y + l * 0.12, x + l, y - l * 0.05); g.stroke(); }
      speckles(g, MS, 40000, ['rgba(255,240,205,.12)', 'rgba(110,70,36,.12)'], [1, 3]);
      paintShoulder(g, toPx, ppm, track, '#cfa671', 10.5);
    },
  });
  ctx.h = T.height;
  const palms = [];
  if (o) {
    occ.add(o.x, o.z, R + 3);
    const top = yo - 0.45; // l'eau remplit la cuvette, bordée de pierres
    const water = new THREE.Mesh(new THREE.CircleGeometry(R * 0.75, 40).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0x1c6f73, roughness: 0.05, normalMap: normalTexture(128, 10, 2, 41), normalScale: new THREE.Vector2(0.12, 0.12), envMapIntensity: 1.2 }));
    water.position.set(o.x, top, o.z); water.receiveShadow = true; scene.add(water);
    const ring = []; for (let a = 0; a < 6.28; a += 0.16) ring.push({ x: o.x + Math.cos(a) * R * 0.77, z: o.z + Math.sin(a) * R * 0.77, y: top - 0.1, s: 0.7 + rng() * 0.8, r: rng() * 6 });
    rocks(ctx, ring, 0xc99c6a);
    for (let k = 0; k < 34; k++) { const a = rng() * 6.283, r = R * (0.92 + rng() * 0.75), x = o.x + Math.cos(a) * r, z = o.z + Math.sin(a) * r; if (ok(x, z, 1)) palms.push({ x, z, y: T.height(x, z) - 0.2, s: 0.75 + rng() * 0.55, r: rng() * 6 }); }
  }
  // village d'adobe : cubes à toit plat, groupés
  const cubes = [], doors = [];
  for (let v = 0; v < 5; v++) {
    let c = null; for (let i = 0; i < 200 && !c; i++) { const p = track.P[(rng() * track.P.length) | 0], a = rng() * 6.283, x = p.x + Math.cos(a) * 58, z = p.z + Math.sin(a) * 58; if (ok(x, z, 20) && occ.free(x, z, 22)) c = { x, z }; }
    if (!c) continue;
    const ro = rng() * 3;
    for (let k = 0; k < 8; k++) {
      const x = c.x + (rng() - 0.5) * 34, z = c.z + (rng() - 0.5) * 34, sx = 6 + rng() * 5, sz = 5 + rng() * 5, h = 3.2 + rng() * 3.6;
      if (!ok(x, z, 7) || !occ.free(x, z, 5.5)) continue;
      occ.add(x, z, 5.5); const y = groundAt(ctx, x, z, 5);
      cubes.push({ x, z, y: y - 0.4, sx, sz, sy: h, r: ro, c: tmpC.setHSL(0.075 + rng() * 0.02, 0.42, 0.62 + rng() * 0.14).getHex() });
      doors.push({ x: x + Math.sin(ro) * sz / 2, z: z + Math.cos(ro) * sz / 2, y, r: ro });
      if (rng() < 0.4) palms.push({ x: x + sx * 0.9, z: z + sz * 0.9, y: T.height(x + sx * 0.9, z + sz * 0.9) - 0.2, s: 0.7 + rng() * 0.4, r: rng() * 6 });
    }
  }
  const adobe = canvasTex(renderer, 256, 256, (g, w, h) => { noise(g, w, h, '#f0e4d2', 0.12, 9000, ['255,250,235', '120,80,50']); g.fillStyle = '#4a2f1c'; for (const x of [0.2, 0.62]) g.fillRect(w * x, h * 0.3, w * 0.13, h * 0.17); g.fillStyle = 'rgba(90,55,30,.8)'; for (let k = 0; k < 7; k++) g.fillRect(w * (0.05 + k * 0.14), h * 0.09, w * 0.03, h * 0.035); });
  const flat = new THREE.MeshStandardMaterial({ color: 0xf0e0c8, roughness: 0.95 }), side = new THREE.MeshStandardMaterial({ map: adobe, roughness: 0.95 });
  instanced(scene, new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), [side, side, flat, flat, side, side], cubes);
  instanced(scene, new THREE.BoxGeometry(1.2, 2.1, 0.16).translate(0, 1, 0), new THREE.MeshStandardMaterial({ color: 0x2f6f78, roughness: 0.7 }), doors, false);
  const [tg, lg] = palmGeo();
  instanced(scene, tg, new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.95 }), palms);
  instanced(scene, lg, new THREE.MeshStandardMaterial({ color: 0x55762f, roughness: 0.8, side: THREE.DoubleSide }), palms);
  // cactus, buissons secs, pierres
  const cactus = [], dry = [], stones = [];
  for (let i = 0; i < 5200; i++) {
    const a = rng() * 6.283, r = Math.sqrt(rng()) * E, x = ctx.cx + Math.cos(a) * r, z = ctx.cz + Math.sin(a) * r, t = rng(), rad = t < 0.16 ? 1.6 : 1;
    if (!ok(x, z, rad) || !occ.free(x, z, rad)) continue;
    occ.add(x, z, rad); const y = T.height(x, z) - 0.1;
    if (t < 0.16) cactus.push({ x, z, y, s: 0.7 + rng() * 0.7, r: rng() * 6, c: tmpC.setHSL(0.2 + rng() * 0.05, 0.42, 0.2 + rng() * 0.08).getHex() });
    else if (ctx.df.get(x, z) > 190) continue; // au loin, ni buissons ni cailloux : on ne les verrait pas
    else if (t < 0.6) dry.push({ x, z, y, s: 0.45 + rng() * 0.5, c: new THREE.Color(3.4 + rng() * 0.8, 1.5, 1.1) });
    else stones.push({ x, z, y, s: 0.4 + rng() ** 3 * 2.8, r: rng() * 6 });
  }
  instanced(scene, cactusGeo(), new THREE.MeshStandardMaterial({ roughness: 0.85 }), cactus);
  plant(scene, renderer, 'bush', dry);
  rocks(ctx, stones, 0xc08a5c);
  // buttes rouges à l'horizon (strates horizontales)
  const strata = canvasTex(renderer, 64, 512, (g, w, h) => { let y = 0; while (y < h) { const k = 6 + Math.random() * 34; g.fillStyle = ['#a9583a', '#c27247', '#b86440', '#d49262', '#934a32', '#cc8354'][(Math.random() * 6) | 0]; g.fillRect(0, y, w, k + 1); y += k; } for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(60,25,12,${Math.random() * 0.2})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 4 + Math.random() * 22); } });
  const mg = new THREE.CylinderGeometry(0.78, 1.05, 1, 40, 8, false); {
    const p = mg.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + 0.13 * Math.sin(a * 3 + 1) + 0.08 * Math.sin(a * 7 + 2) + 0.04 * Math.sin(a * 13); p.setXYZ(i, x * k, y + 0.5, z * k); }
    mg.computeVertexNormals();
  }
  const mesas = [];
  for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283 + rng() * 0.2, r = ctx.maxR + 520 + rng() * 1100, x = ctx.cx + Math.cos(a) * r, z = ctx.cz + Math.sin(a) * r, w = 45 + rng() * 120; mesas.push({ x, z, y: Math.min(T.height(x, z), 45) - 14, sx: w, sz: w * (0.6 + rng() * 0.6), sy: 70 + rng() * 120, r: rng() * 6 }); }
  instanced(scene, mg, new THREE.MeshStandardMaterial({ map: strata, roughness: 0.95 }), mesas, false);
  return null;
}
const vignes = (ctx) => verger(ctx, true);

const THEMES = { verger, vignes, port, corniche, foret, neige, desert };
export function buildTheme(name, base) {
  const { track } = base, { P } = track;
  const cx = track.center.x, cz = track.center.z;
  let maxR = 0; for (const p of P) maxR = Math.max(maxR, Math.hypot(p.x - cx, p.z - cz));
  const occ = new Occ();
  if (track.stand) { const b = new THREE.Box3().setFromObject(track.stand), c = b.getCenter(new THREE.Vector3()); occ.add(c.x, c.z, Math.hypot(b.max.x - b.min.x, b.max.z - b.min.z) / 2); }
  const rng = seeded(name + track.length.toFixed(0));
  const df = distField(track, maxR + 710, 3), nz = makeNoise(Math.floor(rng() * 1e6));
  const landDir = rng() * Math.PI * 2;
  const ctx = {
    ...base, cx, cz, maxR, B: track.bounds, occ, rng, df, landDir, h: () => 0,
    ok: (x, z, r) => df.get(x, z) > base.clear + r,
    mtn: (a) => THREE.MathUtils.smoothstep(Math.cos(a - landDir), 0.1, 0.6),
    terrainBase: { scene: base.scene, track, renderer: base.renderer, clear: base.clear, df, noise: nz, lift: track.alt && name !== 'port' ? liftField(track, df, base.clear, maxR + 710) : null },
  };
  return THEMES[name](ctx) || null;
}
