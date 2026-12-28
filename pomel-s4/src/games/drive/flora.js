// Végétation de Pomel Drive : arbres « à cartes » comme dans les jeux de course (tronc en volume, feuillage en
// plans détourés peints au canvas), herbes hautes et fleurs. Normales « gonflées » vers l'extérieur du houppier
// (ombré comme une boule de feuillage, des deux côtés de chaque carte), balancement au vent, ombres détourées.
// Une seule texture pour tout, et un découpage en tuiles de 200 m pour que la caméra (et celle des ombres)
// ignore ce qui est hors champ.
import * as THREE from 'three';

const R = (a, b) => a + Math.random() * (b - a);
// Zones de l'atlas 2048 × 2048 (en pixels)
const ZONES = {
  leaf: [0, 0, 1024, 1024], fruit: [1024, 0, 2048, 1024], fir: [0, 1024, 512, 2048], pine: [512, 1024, 1024, 1536],
  autumn: [1024, 1024, 1536, 1536], bark: [1536, 1024, 2048, 1536], grass: [512, 1536, 1024, 2048], flower: [1024, 1536, 1536, 2048],
  branch: [1536, 1536, 2048, 2048],
};

// ── Peinture des zones ──
function leafShape(g, x, y, s, a, col) {
  g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col;
  g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * 0.55, s, 0); g.quadraticCurveTo(0, s * 0.55, -s, 0); g.fill(); g.restore();
}
// Masse de feuillage : des milliers de feuilles dans une forme irrégulière, plus sombres dessous et au cœur
function cluster(g, [x0, y0, x1, y1], pal, { n = 2600, size = [5, 11], fruits = 0 } = {}) {
  const w = x1 - x0, h = y1 - y0, cx = x0 + w / 2, cy = y0 + h / 2;
  const blobs = Array.from({ length: 9 }, () => ({ x: cx + R(-0.24, 0.24) * w, y: cy + R(-0.2, 0.22) * h, r: R(0.17, 0.27) * Math.min(w, h) }));
  const inside = (x, y) => blobs.some((b) => Math.hypot(x - b.x, y - b.y) < b.r);
  g.strokeStyle = '#3b2a1c'; g.lineCap = 'round';
  for (let i = 0; i < 14; i++) { g.lineWidth = R(2, 5) * w / 1024; g.beginPath(); g.moveTo(cx + R(-0.05, 0.05) * w, y1 - h * 0.05); g.quadraticCurveTo(cx + R(-0.3, 0.3) * w, cy + R(0, 0.2) * h, cx + R(-0.38, 0.38) * w, cy + R(-0.3, 0.1) * h); g.stroke(); }
  const sc = w / 1024;
  for (let i = 0; i < n; i++) {
    let x, y, k = 0;
    do { x = x0 + Math.random() * w; y = y0 + Math.random() * h; } while (!inside(x, y) && ++k < 30);
    if (k >= 30) continue;
    const t = i / n; // les dernières feuilles peintes sont devant : plus claires, surtout en haut
    const light = Math.min(0.999, Math.max(0, t * 0.8 + (1 - (y - y0) / h) * 0.45 + R(-0.15, 0.15)));
    leafShape(g, x, y, R(size[0], size[1]) * sc, Math.random() * Math.PI * 2, pal[Math.floor(light * pal.length)]);
  }
  for (let i = 0; i < fruits; i++) { // pomelos : boules jaunes avec reflet
    let x, y, k = 0; do { x = x0 + Math.random() * w; y = y0 + Math.random() * h; } while (!inside(x, y) && ++k < 30);
    const r = R(9, 14), gr = g.createRadialGradient(x - r * 0.35, y - r * 0.35, 1, x, y, r);
    gr.addColorStop(0, '#fff3a8'); gr.addColorStop(0.5, '#f2c230'); gr.addColorStop(1, '#b98316');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    for (let j = 0; j < 3; j++) leafShape(g, x + R(-r, r), y + R(-r, r), R(6, 10), Math.random() * 7, pal[(Math.random() * pal.length) | 0]);
  }
}
// Aiguilles en arêtes de poisson le long d'une tige (x, y) → (x2, y2)
function needles(g, x, y, x2, y2, spread, pal, n) {
  const dx = x2 - x, dy = y2 - y, l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l;
  g.strokeStyle = '#3a2c1e'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
  for (let i = 0; i < n; i++) {
    const t = Math.random(), px = x + dx * t, py = y + dy * t, side = Math.random() < 0.5 ? -1 : 1, s = spread * (1 - t * 0.6) * R(0.6, 1);
    g.strokeStyle = pal[Math.min(pal.length - 1, Math.floor((t * 0.5 + Math.random() * 0.6) * pal.length))]; g.lineWidth = R(1.5, 3);
    g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + nx * side * s * 0.5 + dx / l * s * 0.3, py + ny * side * s * 0.5 + dy / l * s * 0.3, px + nx * side * s + dx / l * s * 0.6, py + ny * side * s + dy / l * s * 0.6 + R(2, 8)); g.stroke();
  }
}
// Silhouette complète de sapin : étages de branches qui retombent, de plus en plus courtes vers la pointe
function fir(g, [x0, y0, x1, y1], pal) {
  const w = x1 - x0, h = y1 - y0, cx = x0 + w / 2;
  g.strokeStyle = '#3a2c1e'; g.lineWidth = 8; g.beginPath(); g.moveTo(cx, y1); g.lineTo(cx, y0 + 6); g.stroke();
  for (let i = 0; i < 46; i++) {
    const t = i / 46, y = y1 - h * 0.08 - t * h * 0.88, len = (1 - t) * w * 0.47 + 10;
    for (const s of [-1, 1]) needles(g, cx, y, cx + s * len * R(0.85, 1), y + len * R(0.18, 0.4), 22 * (1 - t * 0.5), pal, 70);
  }
}
function branch(g, [x0, y0, x1, y1], pal) { // branche seule (pour donner du volume aux sapins vus d'en haut)
  const h = y1 - y0; for (let k = 0; k < 3; k++) needles(g, x0 + 8, y0 + h * (0.3 + k * 0.2), x1 - 20, y0 + h * (0.25 + k * 0.25) + R(-20, 20), 42, pal, 260);
}
// Touffes de pin parasol : aiguilles longues en étoiles
function pineTufts(g, [x0, y0, x1, y1], pal) {
  const w = x1 - x0, h = y1 - y0;
  for (let i = 0; i < 700; i++) {
    const cx = x0 + R(0.06, 0.94) * w, cy = y0 + R(0.1, 0.9) * h;
    if (Math.hypot((cx - x0 - w / 2) / w, (cy - y0 - h / 2) / h) > 0.44) continue;
    g.strokeStyle = pal[(Math.random() * pal.length) | 0]; g.lineWidth = R(1.2, 2.4);
    for (let k = 0; k < 14; k++) { const a = Math.random() * Math.PI * 2, l = R(10, 22); g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l); g.stroke(); }
  }
}
function grass(g, [x0, y0, x1, y1], pal, n = 420) {
  const w = x1 - x0, h = y1 - y0;
  g.lineCap = 'round';
  // touffe : brins serrés au pied, plus hauts au centre, qui s'écartent et s'affinent vers le haut
  for (let i = 0; i < n; i++) {
    const u = (R(0, 1) + R(0, 1) + R(0, 1)) / 3, c = Math.abs(u - 0.5) * 2; // concentrés au centre
    const x = x0 + (0.3 + u * 0.4) * w, tall = (1 - c * 0.75) * R(0.45, 1), top = y1 - h * 0.92 * tall, bend = (u - 0.5) * w * R(0.5, 1.1) + R(-12, 12);
    g.strokeStyle = pal[(Math.random() * pal.length) | 0];
    for (const [lw, a] of [[R(2.5, 4), 1], [1.2, 0.6]]) { // brin, puis pointe plus fine
      g.lineWidth = lw; g.globalAlpha = a; g.beginPath(); g.moveTo(x, y1);
      g.quadraticCurveTo(x + bend * 0.2, y1 - (y1 - top) * 0.6, x + bend * (a < 1 ? 1.08 : 0.92), a < 1 ? top - 6 : top + 8); g.stroke();
    }
  }
  g.globalAlpha = 1;
}
function flowers(g, z) {
  grass(g, z, ['#4f6b2e', '#5d7a34', '#3f5a26'], 260);
  const [x0, y0, x1, y1] = z, w = x1 - x0, h = y1 - y0;
  for (let i = 0; i < 70; i++) { // épis de lavande et fleurs des champs, dans la touffe
    const u = (R(0, 1) + R(0, 1)) / 2, x = x0 + (0.25 + u * 0.5) * w, y = y0 + h * (0.12 + Math.abs(u - 0.5) * 0.7 + R(0, 0.2)), lav = Math.random() < 0.7;
    for (let k = 0; k < (lav ? 9 : 1); k++) { g.fillStyle = lav ? ['#7b62b0', '#8d73c4', '#6a5199'][(Math.random() * 3) | 0] : ['#f4efe6', '#f5cf4a', '#e0533b'][(Math.random() * 3) | 0]; g.beginPath(); g.arc(x + R(-3, 3), y + k * 6, lav ? R(3, 5) : R(5, 8), 0, 7); g.fill(); }
  }
}
function bark(g, [x0, y0, x1, y1]) {
  const w = x1 - x0, h = y1 - y0;
  g.fillStyle = '#4a3a2c'; g.fillRect(x0, y0, w, h);
  for (let i = 0; i < 300; i++) { const x = x0 + Math.random() * w; g.strokeStyle = Math.random() < 0.5 ? 'rgba(20,14,8,.5)' : 'rgba(140,120,96,.35)'; g.lineWidth = R(1, 4); g.beginPath(); g.moveTo(x, y0); g.bezierCurveTo(x + R(-8, 8), y0 + h * 0.3, x + R(-8, 8), y0 + h * 0.7, x + R(-6, 6), y1); g.stroke(); }
}

let ATLAS = null;
function atlas(renderer) {
  if (ATLAS) return ATLAS;
  const S = matchMedia('(pointer: coarse)').matches ? 1024 : 2048, k = S / 2048;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'); g.scale(k, k);
  cluster(g, ZONES.leaf, ['#1f3a14', '#2a4a1a', '#355a20', '#41692a', '#4f7a30', '#64903c', '#7aa64a'], { n: 5200, size: [7, 16] });
  cluster(g, ZONES.fruit, ['#1c3812', '#264a18', '#2f5a1e', '#3b6a26', '#4a7c2e', '#5e9238'], { n: 4600, size: [8, 16], fruits: 40 });
  const firPal = ['#14241a', '#1b3022', '#233d29', '#2c4a30', '#375a39'];
  fir(g, ZONES.fir, firPal); branch(g, ZONES.branch, firPal);
  pineTufts(g, ZONES.pine, ['#26401f', '#2f4d26', '#3a5b2d', '#476b36', '#55783e']);
  cluster(g, ZONES.autumn, ['#5a2a10', '#8a3c12', '#b8561a', '#d9782a', '#e89a32', '#f2bd46', '#f5cf4a'], { n: 2600, size: [8, 16] });
  bark(g, ZONES.bark);
  grass(g, ZONES.grass, ['#4c6b2a', '#5b7d31', '#6e8f3a', '#7e9a44', '#8fa552', '#a3ad60']);
  flowers(g, ZONES.flower);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const uv = Object.fromEntries(Object.entries(ZONES).map(([n, [a, b, cc, d]]) => [n, [a / 2048, 1 - d / 2048, cc / 2048, 1 - b / 2048]]));
  const mat = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.85, metalness: 0, alphaToCoverage: true });
  const uniforms = { time: { value: 0 } };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.time = uniforms.time;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float leaf; uniform float time;')
      .replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\n vColor.xyz = mix(vec3(1.0), instanceColor.xyz, leaf);\n#endif')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 ip = instanceMatrix[3].xyz;
          float ph = time * 1.3 + ip.x * 0.11 + ip.z * 0.07;
          float sw = leaf * (0.05 + 0.04 * sin(time * 0.37 + ip.x * 0.01)) * max(0.0, position.y) * 0.12;
          transformed.x += sin(ph + position.y * 0.4) * sw; transformed.z += cos(ph * 0.83 + position.x) * sw * 0.7;
        #endif`);
    // les deux faces d'une carte gardent la normale « gonflée » (sinon le dos des feuilles serait sombre)
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''));
  };
  ATLAS = { tex: t, uv, mat, uniforms };
  return ATLAS;
}

// ── Géométries ──
const V = (x, y, z) => new THREE.Vector3(x, y, z);
class Builder {
  constructor() { this.p = []; this.n = []; this.u = []; this.l = []; this.i = []; }
  vert(x, y, z, nx, ny, nz, u, v, leaf) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.l.push(leaf); }
  // carte de feuillage : centre c, axe de largeur aw (u de la texture), axe de hauteur ah (v), normales tirées depuis `center`
  card(c, aw, ah, w, h, zone, center, bend = 0.75) {
    const [u0, v0, u1, v1] = zone, fn = aw.clone().cross(ah).normalize(), base = this.p.length / 3;
    for (const [sx, sy, uu, vv] of [[-0.5, -0.5, u0, v0], [0.5, -0.5, u1, v0], [0.5, 0.5, u1, v1], [-0.5, 0.5, u0, v1]]) {
      const x = c.x + aw.x * sx * w + ah.x * sy * h, y = c.y + aw.y * sx * w + ah.y * sy * h, z = c.z + aw.z * sx * w + ah.z * sy * h;
      const o = V(x - center.x, (y - center.y) * 1.3, z - center.z).normalize().multiplyScalar(bend).addScaledVector(fn, 0.12).add(V(0, 0.35, 0)).normalize();
      this.vert(x, y, z, o.x, o.y, o.z, uu, vv, 1);
    }
    this.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  // carte orientée au hasard (lacet, tangage)
  cardE(c, w, h, yaw, pitch, zone, center, bend) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
    this.card(c, V(1, 0, 0).applyQuaternion(q), V(0, 1, 0).applyQuaternion(q), w, h, zone, center, bend);
  }
  trunk(r0, r1, h, zone, seg = 6, lean = [0, 0]) {
    const [u0, v0, u1, v1] = zone, base = this.p.length / 3;
    for (let s = 0; s <= seg; s++) for (const [yy, rr] of [[0, r0], [h, r1]]) {
      const a = (s / seg) * Math.PI * 2, f = yy / h;
      this.vert(Math.cos(a) * rr + lean[0] * f, yy - (yy ? 0 : 0.3), Math.sin(a) * rr + lean[1] * f, Math.cos(a), 0, Math.sin(a), u0 + (u1 - u0) * (s / seg), yy ? v1 : v0, 0);
    }
    for (let s = 0; s < seg; s++) { const a = base + s * 2; this.i.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('leaf', new THREE.Float32BufferAttribute(this.l, 1));
    g.setIndex(this.i); g.computeBoundingSphere(); return g;
  }
}
const inEllipsoid = (rx, ry) => { let x, y, z; do { x = R(-1, 1); y = R(-1, 1); z = R(-1, 1); } while (x * x + y * y + z * z > 1); return V(x * rx, y * ry, z * rx); };
const UP = V(0, 1, 0);
const cross3 = (b, c, w, h, zone, center, bend = 0.5, n = 3) => { for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI; b.card(c, V(Math.cos(a), 0, Math.sin(a)), UP, w, h, zone, center, bend); } };

// Recettes (dimensions réelles en mètres) ; lod = version allégée pour le lointain
const SPECIES = {
  // feuillu (chêne, platane…) ~ 9 m
  broadleaf: (uv, lod) => { const b = new Builder(), C = V(0, 5.6, 0); b.trunk(0.32, 0.18, 4.6, uv.bark, lod ? 5 : 7); const n = lod ? 6 : 16; for (let k = 0; k < n; k++) b.cardE(inEllipsoid(2.6, 2.1).add(C), lod ? 4.2 : 2.9, lod ? 4.2 : 2.9, R(0, Math.PI), R(-0.5, 0.5), uv.leaf, C); if (!lod) cross3(b, C, 5.4, 4.6, uv.leaf, C); return b.geometry(); },
  autumn: (uv, lod) => { const b = new Builder(), C = V(0, 5.2, 0); b.trunk(0.26, 0.15, 4.2, uv.bark, lod ? 5 : 7); const n = lod ? 6 : 14; for (let k = 0; k < n; k++) b.cardE(inEllipsoid(2.3, 2.3).add(C), lod ? 3.8 : 2.7, lod ? 3.8 : 2.7, R(0, Math.PI), R(-0.5, 0.5), uv.autumn, C); return b.geometry(); },
  // pomelier ~ 3,8 m, plein de fruits
  pomelo: (uv, lod) => { const b = new Builder(), C = V(0, 2.4, 0); b.trunk(0.16, 0.11, 1.9, uv.bark, 5); const n = lod ? 5 : 12; for (let k = 0; k < n; k++) b.cardE(inEllipsoid(1.6, 1.15).add(C), lod ? 2.4 : 1.7, lod ? 2.4 : 1.7, R(0, Math.PI), R(-0.5, 0.5), uv.fruit, C); if (!lod) cross3(b, C, 3.2, 2.6, uv.fruit, C, 0.5, 2); return b.geometry(); },
  // sapin ~ 16 m : silhouettes croisées + branches qui retombent (volume vu de près)
  fir: (uv, lod) => {
    const b = new Builder(), H = 16; b.trunk(0.34, 0.08, H * 0.7, uv.bark, 5);
    cross3(b, V(0, H / 2, 0), 7.4, H, uv.fir, V(0, H * 0.4, 0), 0.55, lod ? 2 : 3);
    if (!lod) for (let t = 0; t < 5; t++) {
      const f = t / 5, y = 2.2 + f * (H - 5), len = (1 - f) * 3.4 + 0.8;
      for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2 + t * 0.8, d = V(Math.cos(a), -0.35, Math.sin(a)).normalize(); b.card(V(0, y, 0).addScaledVector(d, len / 2), d, V(-Math.sin(a), 0, Math.cos(a)), len, len * 0.7, uv.branch, V(0, y + 1.5, 0), 0.6); }
    }
    return b.geometry();
  },
  // pin parasol ~ 12 m : long fût penché, houppier plat
  pine: (uv, lod) => {
    const b = new Builder(), lean = [R(-1.2, 1.2), R(-1.2, 1.2)]; b.trunk(0.3, 0.2, 9.6, uv.bark, 6, lean);
    const C = V(lean[0], 10.2, lean[1]), n = lod ? 6 : 16;
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 4, d = V(Math.cos(a), 0, Math.sin(a));
      // cartes inclinées (30 à 60°) : le houppier garde de l'épaisseur vu de côté
      const tilt = V(-Math.sin(a), R(0.45, 1.1) * (Math.random() < 0.5 ? 1 : -1), Math.cos(a)).normalize();
      b.card(V(C.x + d.x * r, C.y + R(-0.4, 0.7) - r * 0.12, C.z + d.z * r), d, tilt, lod ? 4.6 : 3.4, lod ? 4.6 : 3.4, uv.pine, V(C.x, C.y - 1.5, C.z), 0.8);
    }
    cross3(b, V(C.x, C.y + 0.2, C.z), 8.4, 2.6, uv.pine, V(C.x, C.y - 1.5, C.z), 0.7, lod ? 2 : 3);
    return b.geometry();
  },
  // cyprès ~ 11 m : colonne serrée (silhouette de sapin étroite)
  cypress: (uv, lod) => { const b = new Builder(); b.trunk(0.16, 0.1, 1.4, uv.bark, 5); cross3(b, V(0, 5.9, 0), 2.2, 10.6, uv.fir, V(0, 5.2, 0), 0.5, lod ? 2 : 4); return b.geometry(); },
  // peuplier ~ 17 m
  // (houppier : la masse de feuillage étirée en colonne, plus quelques cartes pour le volume)
  poplar: (uv, lod) => { const b = new Builder(), C = V(0, 10, 0); b.trunk(0.24, 0.1, 9, uv.bark, 5); cross3(b, V(0, 9.4, 0), 3.6, 14, uv.leaf, C, 0.5, lod ? 2 : 3); if (!lod) for (let k = 0; k < 6; k++) b.cardE(inEllipsoid(0.9, 5).add(C), 1.8, 2.6, R(0, Math.PI), R(-0.25, 0.25), uv.leaf, C); return b.geometry(); },
  // rang de vigne : un tronçon de 4 m le long de l'axe x, piquet et ceps (à aligner avec r)
  vine: (uv, lod) => {
    const b = new Builder(), C = V(0, 0.5, 0), X = V(1, 0, 0);
    for (const k of lod ? [0] : [-1, 1]) b.card(V(0, 1.02, k * 0.13), X, V(0, 1, k * 0.16).normalize(), 4.5, 1.15, uv.leaf, C, 0.6);
    if (!lod) { for (let k = 0; k < 4; k++) b.cardE(V(-1.5 + k + R(-0.2, 0.2), R(0.95, 1.25), R(-0.1, 0.1)), 1.05, 0.85, R(0.9, 2.2), R(-0.4, 0.4), uv.leaf, C); b.trunk(0.045, 0.04, 1.6, uv.bark, 4); }
    return b.geometry();
  },
  // buisson ~ 1,4 m
  bush: (uv) => { const b = new Builder(), C = V(0, 0.7, 0); for (let k = 0; k < 7; k++) b.cardE(inEllipsoid(0.9, 0.5).add(C), 1.4, 1.2, R(0, Math.PI), R(-0.4, 0.4), uv.leaf, C); return b.geometry(); },
  grass: (uv) => { const b = new Builder(); cross3(b, V(0, 0.3, 0), 1.0, 0.64, uv.grass, V(0, -0.6, 0), 0.4); return b.geometry(); },
  flower: (uv) => { const b = new Builder(); cross3(b, V(0, 0.34, 0), 1.0, 0.72, uv.flower, V(0, -0.6, 0), 0.4); return b.geometry(); },
};
const GEO = new Map();
const geoOf = (name, lod, uv) => { const k = `${name}${lod}`; if (!GEO.has(k)) GEO.set(k, SPECIES[name](uv, lod)); return GEO.get(k); };

// Plantation : items { x, z, y?, s?, r?, c? } → InstancedMesh découpés en tuiles
const tmpO = new THREE.Object3D(), tmpC = new THREE.Color();
export function plant(scene, renderer, name, items, { lod = 0, shadow = true, tile = 200 } = {}) {
  if (!items.length) return [];
  const A = atlas(renderer), geo = geoOf(name, lod, A.uv), tiles = new Map(), out = [];
  for (const it of items) { const k = `${Math.floor(it.x / tile)},${Math.floor(it.z / tile)}`; if (!tiles.has(k)) tiles.set(k, []); tiles.get(k).push(it); }
  for (const list of tiles.values()) {
    const im = new THREE.InstancedMesh(geo, A.mat, list.length);
    list.forEach((it, k) => {
      tmpO.position.set(it.x, it.y ?? 0, it.z); tmpO.rotation.set(0, it.r ?? Math.random() * 6.28, 0); tmpO.scale.setScalar(it.s ?? 1); tmpO.updateMatrix();
      im.setMatrixAt(k, tmpO.matrix);
      im.setColorAt(k, it.c != null ? tmpC.set(it.c) : tmpC.setHSL(0, 0, R(0.82, 1.12)));
    });
    im.computeBoundingSphere(); im.castShadow = shadow; im.receiveShadow = true;
    scene.add(im); out.push(im);
  }
  return out;
}
export const floraUpdate = (dt) => { if (ATLAS) ATLAS.uniforms.time.value += dt; };
export const floraDispose = () => { if (!ATLAS) return; ATLAS.tex.dispose(); ATLAS.mat.dispose(); GEO.forEach((g) => g.dispose()); GEO.clear(); ATLAS = null; };

// ── Rochers : icosaèdres cabossés, plus clairs sur le dessus ──
export function rockGeometry(seed = 1) {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, v = new THREE.Vector3();
  const f = (x, y, z) => Math.sin(x * 3.1 + seed) * Math.cos(y * 2.7 - seed * 1.3) * Math.sin(z * 3.7 + seed * 0.7);
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const d = 1 + f(v.x, v.y, v.z) * 0.22 + f(v.x * 2.3, v.y * 2.3, v.z * 2.3) * 0.08;
    v.multiplyScalar(d); v.y = v.y < 0 ? v.y * 0.4 : v.y * 0.8; p.setXYZ(i, v.x, v.y, v.z);
    const sh = Math.min(1.1, 0.72 + 0.28 * (v.y + 0.6)); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = sh;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals(); return g;
}
