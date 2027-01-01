// Déco des voitures : motifs, numéro, couleurs d'écurie, jantes, néon sous la caisse.
// Marche sur tous les modèles 3D sans toucher à leurs textures : la carrosserie est projetée à plat (dessus, côté gauche,
// côté droit) sur deux images dessinées au canvas, que le vernis pose par-dessus la couleur de la voiture.
import * as THREE from 'three';
import { icon } from '../../lib/icons.js';
import { ACCENTS, teamColors } from './ecuries.js';
import { createKit } from './kit.js';
import { ARC, cleanExtras, createExtras, rainbow } from './extras.js';
import { drawSticker } from './stickers.js';
import { BADGES, GROUP_SHOP_BY_ID } from '../../data/catalog.js';

const TW = 512, TH = 1024, SW = 1024, SH = 512; // dessus (avant en haut) ; côtés (moitié haute : côté gauche de la voiture, avant à gauche)
const poly = (g, pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
const checks = (g, x, y, n, m, s, col) => { g.fillStyle = col; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) if ((i + j) % 2 === 0) g.fillRect(x + i * s, y + j * s, s + 0.5, s + 0.5); };
function slice(g, x, y, r, col) {
  g.save(); g.translate(x, y); g.fillStyle = col; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
  g.fillStyle = '#F6E7CF'; g.beginPath(); g.arc(0, 0, r * 0.88, 0, 7); g.fill(); g.fillStyle = '#FF7C86';
  for (let i = 0; i < 9; i++) { g.rotate((Math.PI * 2) / 9); g.beginPath(); g.moveTo(0, -r * 0.1); g.arc(0, 0, r * 0.78, -Math.PI / 2 - 0.29, -Math.PI / 2 + 0.29); g.closePath(); g.fill(); }
  g.restore();
}
function flames(g, w, y, h, col) { // langues de feu qui partent de l'avant (gauche)
  const L = [[0.62, 0.1], [0.42, 0.3], [0.7, 0.5], [0.46, 0.7], [0.56, 0.9]];
  for (const [k, c] of [[1, col], [0.72, '#FFB02E'], [0.42, '#FFF0B0']]) {
    g.fillStyle = c; g.beginPath(); g.moveTo(-10, y);
    for (const [len, at] of L) { const tip = w * len * k, cy = y + h * at; g.quadraticCurveTo(tip * 0.55, cy - h * 0.11, tip, cy - h * 0.03); g.quadraticCurveTo(tip * 0.5, cy + h * 0.02, tip * 0.24, cy + h * 0.1); }
    g.lineTo(-10, y + h); g.closePath(); g.fill();
  }
}
const rnd = (i, j) => { const x = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return x - Math.floor(x); }; // toujours le même tirage : même motif chez tout le monde
function zebra(g, w, h, c, n) { g.fillStyle = c; for (let i = 0; i < n; i++) { const x = (i + 0.5) * w / n, t = w / n * (0.2 + 0.12 * rnd(i, 3)), b = (rnd(i, 1) - 0.5) * w / n * 1.5, d = i % 3; g.beginPath(); g.moveTo(x - t, d === 1 ? h * 0.24 : -2); g.quadraticCurveTo(x + b - t, h * 0.5, x + b * 0.4, d === 2 ? h * 0.78 : h + 2); g.quadraticCurveTo(x + b + t * 1.5, h * 0.5, x + t, d === 1 ? h * 0.24 : -2); g.fill(); } }
function blobs(g, w, h, c, n, seed) { for (let i = 0; i < n; i++) { const x = rnd(i, seed) * w, y = rnd(i, seed + 9) * h, r = (0.07 + rnd(i, seed + 5) * 0.09) * Math.sqrt(w * h); g.fillStyle = i % 3 === 0 ? '#16171B' : i % 3 === 1 ? c : `${c}88`; g.beginPath(); for (let k = 0; k <= 9; k++) { const a = (k % 9) / 9 * Math.PI * 2, q = r * (0.6 + 0.55 * rnd(i * 9 + (k % 9), seed)); g.lineTo(x + Math.cos(a) * q * 1.3, y + Math.sin(a) * q * 0.75); } g.closePath(); g.lineJoin = 'round'; g.lineWidth = r * 0.3; g.strokeStyle = g.fillStyle; if (i % 3 !== 2) g.stroke(); g.fill(); } }
function splash(g, w, h, c, seed) { for (let i = 0; i < 6; i++) { const col = [c, '#FF7C86', '#29D8FF', '#F5CF4A', '#4FE08A', c][i], x = (0.08 + 0.17 * i + 0.06 * rnd(i, seed)) * w, y = (0.2 + 0.6 * rnd(i, seed + 2)) * h, r = Math.min(w, h) * (0.11 + 0.09 * rnd(i, seed + 4)); g.fillStyle = col; for (let k = 0; k < 15; k++) { const a = rnd(i, k + seed) * 7, d = r * (0.2 + 1.9 * rnd(k, i + seed)), q = r * (k < 5 ? 0.62 : 0.05 + 0.16 * rnd(k, seed)); g.beginPath(); g.arc(x + Math.cos(a) * d * (k < 5 ? 0.35 : 1), y + Math.sin(a) * d * (k < 5 ? 0.35 : 1), q, 0, 7); g.fill(); } } }
function notes(g, w, h, n, s, seed) { for (let i = 0; i < n; i++) { g.save(); g.translate(rnd(i, seed) * w, (0.08 + 0.86 * rnd(i, seed + 7)) * h); g.rotate((rnd(i, seed + 3) - 0.5) * 0.7); g.fillStyle = ['#FFE45C', '#FF8FB0', '#7CE0FF', '#A6F28F'][i % 4]; g.fillRect(-s / 2, -s / 2, s, s); g.fillStyle = 'rgba(0,0,0,.1)'; g.fillRect(-s / 2, -s / 2, s, s * 0.17); g.fillStyle = 'rgba(30,34,40,.65)'; for (let k = 0; k < 3; k++) g.fillRect(-s * 0.34, -s * 0.16 + k * s * 0.19, s * (k === 2 ? 0.38 : 0.66), s * 0.055); g.restore(); } }
function cells(g, w, h, c, a, b) { for (let i = 0; i * a < w; i++) for (let j = 0; j * b < h; j++) { const r = rnd(i, j + 20); if (r < 0.16) { g.fillStyle = `${c}cc`; g.fillRect(i * a, j * b, a, b); } else if (r < 0.62) { g.fillStyle = c; g.fillRect(i * a + a * 0.14, j * b + b * 0.4, a * (0.3 + 0.4 * rnd(j, i)), b * 0.22); } } g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); for (let i = 0; i * a <= w; i++) { g.moveTo(i * a, 0); g.lineTo(i * a, h); } for (let j = 0; j * b <= h; j++) { g.moveTo(0, j * b); g.lineTo(w, j * b); } g.stroke(); }
// Finitions de la peinture (réglages du vernis) ; le caméléon change aussi de teinte selon l'angle de vue
const FINISH = {
  mat: { clearcoat: 0, roughness: 0.85, metalness: 0.05, envMapIntensity: 0.75 }, satin: { clearcoat: 0.4, clearcoatRoughness: 0.45, roughness: 0.52, metalness: 0.3 }, metal: { metalness: 0.95, roughness: 0.27, envMapIntensity: 1.35 },
  nacre: { metalness: 0.3, roughness: 0.3, iridescence: 1, iridescenceIOR: 1.9, envMapIntensity: 1.3 }, cameleon: { metalness: 0.65, roughness: 0.3, envMapIntensity: 1.3 },
};
// Un motif = son dessin sur un côté (avant à gauche, w × h, h = du toit au bas de caisse) et vu de dessus (avant en haut)
const MOTIFS = {
  bandes: { side: (g, w, h, c) => { g.fillStyle = c; g.fillRect(0, h * 0.8, w, h * 0.05); }, top: (g, w, h, c) => { g.fillStyle = c; g.fillRect(w * 0.31, 0, w * 0.13, h); g.fillRect(w * 0.56, 0, w * 0.13, h); } },
  virgule: { side: (g, w, h, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(w * 0.06, h * 0.66); g.quadraticCurveTo(w * 0.42, h * 0.92, w * 0.98, h * 0.4); g.lineTo(w * 0.98, h * 0.6); g.quadraticCurveTo(w * 0.46, h * 1.02, w * 0.06, h * 0.66); g.fill(); }, top: null },
  damier: { side: (g, w, h, c) => { const s = h * 0.095; for (let i = 0; i < 12; i++) { g.globalAlpha = 1 - i / 13; checks(g, w * 0.97 - (i + 1) * s, h * 0.46 + (i % 2) * s, 1, 5, s, c); } g.globalAlpha = 1; }, top: (g, w, h, c) => checks(g, w * 0.02, h * 0.36, 8, 7, w * 0.12, c) },
  eclair: { side: (g, w, h, c) => poly(g, [[0.02, 0.56], [0.4, 0.5], [0.36, 0.64], [0.7, 0.52], [0.66, 0.66], [0.99, 0.5], [0.6, 0.86], [0.63, 0.73], [0.29, 0.86], [0.33, 0.7]].map(([x, y]) => [x * w, y * h]), c), top: (g, w, h, c) => poly(g, [[0.62, 0.02], [0.32, 0.17], [0.5, 0.17], [0.36, 0.31], [0.74, 0.13], [0.55, 0.13]].map(([x, y]) => [x * w, y * h]), c) },
  flammes: { side: (g, w, h, c) => flames(g, w, h * 0.44, h * 0.46, c), top: (g, w, h, c) => { g.save(); g.translate(0, 0); g.transform(0, 1, 1, 0, 0, 0); flames(g, h * 0.5, 0, w, c); g.restore(); } },
  tranches: { side: (g, w, h, c) => { for (const [x, y, r] of [[0.1, 0.62, 0.13], [0.27, 0.8, 0.09], [0.62, 0.62, 0.11], [0.76, 0.78, 0.1], [0.9, 0.56, 0.15]]) slice(g, w * x, h * y, h * r, c); }, top: (g, w, h, c) => { for (const [x, y, r] of [[0.3, 0.09, 0.13], [0.68, 0.18, 0.17], [0.32, 0.46, 0.15], [0.7, 0.56, 0.12], [0.45, 0.93, 0.16]]) slice(g, w * x, h * y, w * r, c); } },
  degrade: { side: (g, w, h, c) => { const q = g.createLinearGradient(w * 0.12, 0, w, 0); q.addColorStop(0, `${c}00`); q.addColorStop(1, c); g.fillStyle = q; g.fillRect(0, 0, w, h); }, top: (g, w, h, c) => { const q = g.createLinearGradient(0, h * 0.12, 0, h); q.addColorStop(0, `${c}00`); q.addColorStop(1, c); g.fillStyle = q; g.fillRect(0, 0, w, h); } },
  pois: { side: (g, w, h, c) => { g.fillStyle = c; for (let i = 0; i < 14; i++) for (let j = 0; j < 5; j++) { g.beginPath(); g.arc((i + (j % 2) / 2) * w / 13, h * (0.3 + j * 0.16), h * 0.05, 0, 7); g.fill(); } }, top: (g, w, h, c) => { g.fillStyle = c; for (let i = 0; i < 6; i++) for (let j = 0; j < 13; j++) { g.beginPath(); g.arc((i + (j % 2) / 2) * w / 5, j * h / 12, w * 0.045, 0, 7); g.fill(); } } },
  pixels: { side: (g, w, h, c) => { const s = h / 11; g.fillStyle = c; for (let i = 0; i < w / s; i++) for (let j = 0; j < 11; j++) if (rnd(i, j) < (i * s / w) ** 1.6 * 1.15) g.fillRect(i * s, j * s, s + 0.5, s + 0.5); }, top: (g, w, h, c) => { const s = w / 13; g.fillStyle = c; for (let i = 0; i < 13; i++) for (let j = 0; j < h / s; j++) if (rnd(i + 40, j) < (j * s / h) ** 1.6 * 1.15) g.fillRect(i * s, j * s, s + 0.5, s + 0.5); } },
  zebre: { side: (g, w, h, c) => zebra(g, w, h, c, 15), top: (g, w, h, c) => { g.save(); g.transform(0, 1, 1, 0, 0, 0); zebra(g, h, w, c, 15); g.restore(); } },
  camouflage: { side: (g, w, h, c) => blobs(g, w, h, c, 34, 1), top: (g, w, h, c) => blobs(g, w, h, c, 40, 2) },
  peinture: { side: (g, w, h, c) => splash(g, w, h, c, 5), top: (g, w, h, c) => splash(g, w, h, c, 9) },
  postits: { side: (g, w, h) => notes(g, w, h, 17, h * 0.17, 3), top: (g, w, h) => notes(g, w, h, 20, w * 0.13, 4) },
  tableur: { side: (g, w, h, c) => cells(g, w, h, c, w / 13, h / 9), top: (g, w, h, c) => cells(g, w, h, c, w / 5, h / 26) },
  // voiture de service de la Brigade des Contrôleurs : bas jade, filet orange, damier
  service: {
    side: (g, w, h) => { g.fillStyle = '#1f8a63'; g.fillRect(0, h * 0.66, w, h * 0.34); g.fillStyle = '#ff7a22'; g.fillRect(0, h * 0.62, w, h * 0.045); checks(g, 0, h * 0.86, 30, 1, h * 0.075, '#f4f1e4'); },
    top: (g, w, h) => { g.fillStyle = '#1f8a63'; g.fillRect(0, 0, w, h * 0.07); g.fillStyle = '#ff7a22'; g.fillRect(0, h * 0.07, w, h * 0.012); g.fillStyle = '#1f8a63'; g.fillRect(0, h * 0.93, w, h * 0.07); },
  },
  // couleurs d'écurie : bas de caisse c1 bordé de c2, capot et coffre habillés selon le style
  equipe: {
    side: (g, w, h, c, t) => { poly(g, [[0, h * 0.62], [w * 0.56, h * 0.62], [w * 0.86, 0], [w, 0], [w, h], [0, h]], t.c1); poly(g, [[0, h * 0.57], [w * 0.54, h * 0.57], [w * 0.815, 0], [w * 0.86, 0], [w * 0.565, h * 0.63], [0, h * 0.63]], t.c2);
      if (t.motif === 'damier') checks(g, w * 0.6, h * 0.86, 24, 2, h * 0.07, t.c2); if (t.motif === 'bandes') { g.fillStyle = t.c2; g.fillRect(0, h * 0.84, w, h * 0.05); } },
    top: (g, w, h, c, t) => { if (t.motif === 'bandes') { g.fillStyle = t.c1; g.fillRect(w * 0.27, 0, w * 0.46, h); g.fillStyle = t.c2; g.fillRect(w * 0.23, 0, w * 0.05, h); g.fillRect(w * 0.72, 0, w * 0.05, h); }
      else if (t.motif === 'damier') { g.fillStyle = t.c1; g.fillRect(0, 0, w, h * 0.13); checks(g, 0, h * 0.13, 9, 2, w * 0.12, t.c2); g.fillStyle = t.c1; g.fillRect(0, h * 0.86, w, h * 0.14); }
      else { poly(g, [[0, 0], [w * 0.78, 0], [0, h * 0.27]], t.c1); poly(g, [[w * 0.78, 0], [w * 0.92, 0], [0, h * 0.32], [0, h * 0.27]], t.c2); poly(g, [[w, h], [w, h * 0.8], [0, h]], t.c1); } },
  },
};
export const MOTIF_IDS = Object.keys(MOTIFS);

function plate(g, x, y, r, num) { // rond de course et son numéro
  g.fillStyle = '#16171B'; g.beginPath(); g.arc(x, y, r * 1.08, 0, 7); g.fill(); g.fillStyle = '#F8F5EC'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.fillStyle = '#16171B'; g.font = `800 ${r * 1.25}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(num), x, y + r * 0.07);
}
const emblems = new Map(); // emblème d'écurie → image (dessinée une fois)
function emblemOf(team) {
  const it = team?.equip?.badge ? GROUP_SHOP_BY_ID[team.equip.badge] : null, b = it ? BADGES[it.badge] : { icon: 'group' };
  if (!b) return null;
  if (!emblems.has(b.icon)) {
    const im = new Image(), box = document.createElement('div'); box.innerHTML = icon(b.icon); const s = box.querySelector('svg'); if (!s) return null;
    s.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); s.setAttribute('width', 128); s.setAttribute('height', 128); s.style.color = '#fff';
    im.src = `data:image/svg+xml,${encodeURIComponent(s.outerHTML.replaceAll('currentColor', '#ffffff'))}`;
    emblems.set(b.icon, im.decode().then(() => im).catch(() => null));
  }
  return emblems.get(b.icon);
}

// Voiture chargée (car.js) → déco réglable. set({ motif, c2, num, team, jantes, neon })
export function createLivery(car) {
  const dim = car.dims, mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { c, g: c.getContext('2d'), t }; };
  const kit = createKit(car, car.cfg), ex = createExtras(car, car.cfg), stock = car.paints.map((m) => Object.fromEntries(['clearcoat', 'clearcoatRoughness', 'roughness', 'metalness', 'envMapIntensity', 'iridescence', 'iridescenceIOR'].map((k) => [k, m[k]]))); let fin = null, arc = false, pw = 1, clock = 0, top = null, side = null, neon = null, sig = '', tok = 0;
  const U = { lvTop: { value: null }, lvSide: { value: null }, lvDim: { value: new THREE.Vector3(dim.x, dim.y, dim.z) }, lvOn: { value: 0 }, lvCam: { value: 0 } };
  const R = { rimCol: { value: new THREE.Color() }, rimOn: { value: 0 }, rimHide: { value: 0 } };
  const m4 = new THREE.Matrix4(), v = new THREE.Vector3();
  // position de chaque sommet dans le repère de la voiture, calculée une fois
  const bake = (o, name, size, fn) => {
    const p = o.geometry.attributes.position, a = new Float32Array(p.count * size);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m4); fn(a, i); }
    if (o.geometry.attributes[name]) o.geometry = o.geometry.clone(); // même pièce posée à deux endroits
    o.geometry.setAttribute(name, new THREE.BufferAttribute(a, size));
  };
  const setup = () => {
    top = mk(TW, TH); side = mk(SW, SH); U.lvTop.value = top.t; U.lvSide.value = side.t;
    const lift = car.body.position.y; car.body.position.y = 0; // caisse à sa hauteur d'origine, le temps de repérer les dessins
    car.root.updateMatrixWorld(true); const inv = car.root.matrixWorld.clone().invert(), paints = new Set(car.paints);
    car.root.traverse((o) => { if (!o.isMesh || ![].concat(o.material).some((m) => paints.has(m))) return; m4.multiplyMatrices(inv, o.matrixWorld); bake(o, 'aCar', 3, (a, i) => { a[i * 3] = v.x; a[i * 3 + 1] = v.y; a[i * 3 + 2] = v.z; }); }); car.body.position.y = lift;
    for (const m of car.paints) {
      m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, U);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aCar; varying vec3 vCar;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCar = aCar;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCar; uniform sampler2D lvTop, lvSide; uniform vec3 lvDim; uniform float lvOn, lvCam;')
          .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - 0.75 * lvA;') // un dessin sur une peinture très métallisée resterait noir
          .replace('#include <color_fragment>', `#include <color_fragment>
            float lvA = 0.0;
            if (lvCam > 0.5) { // rotation de teinte, de face vers les bords
              float fz = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 1.3), an = fz * 3.6, ca = cos(an), sa = sin(an); vec3 kk = vec3(0.57735), cc = max(diffuseColor.rgb, vec3(0.03)); float gm = dot(cc, vec3(0.333)); cc = mix(cc, vec3(gm * 0.5, gm * 1.1, gm * 1.5), 0.25);
              diffuseColor.rgb = clamp(cc * ca + cross(kk, cc) * sa + kk * dot(kk, cc) * (1.0 - ca), 0.0, 1.0);
            }
            if (lvOn > 0.5) {
              vec3 cn = abs(normalize(cross(dFdx(vCar), dFdy(vCar))));
              vec4 lt = texture2D(lvTop, vec2(0.5 - vCar.x / lvDim.x, vCar.z / lvDim.z + 0.5));
              float hy = clamp(vCar.y / lvDim.y, 0.0, 0.995) * 0.5;
              vec4 ls = vCar.x > 0.0 ? texture2D(lvSide, vec2(0.5 - vCar.z / lvDim.z, 0.5 + hy)) : texture2D(lvSide, vec2(0.5 + vCar.z / lvDim.z, hy));
              vec4 lv = mix(lt, ls, smoothstep(0.5, 0.72, cn.x));
              diffuseColor.rgb = mix(diffuseColor.rgb, lv.rgb, lv.a); lvA = lv.a;
            }`);
      };
      m.customProgramCacheKey = () => 'pomel-livery'; m.needsUpdate = true;
    }
    // jantes : le rond intérieur de la roue prend la couleur (pneu, frein et logo gardent la leur)
    const done = new Map();
    for (const w of car.wheels) {
      w.steer.updateMatrixWorld(true); const wi = w.spin.matrixWorld.clone().invert();
      w.spin.traverse((o) => {
        if (!o.isMesh || Array.isArray(o.material) || /^extra$|tire|tyre|rubber|brake|rotor|logo/i.test(o.material.name) || /disk/i.test(o.material.name)) return;
        m4.multiplyMatrices(wi, o.matrixWorld); bake(o, 'aRim', 1, (a, i) => { a[i] = Math.hypot(v.y, v.z) / car.radius; });
        if (!done.has(o.material)) {
          const m = o.material.clone(); done.set(o.material, m);
          m.onBeforeCompile = (s) => {
            Object.assign(s.uniforms, R);
            s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aRim; varying float vRim;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRim = aRim;');
            s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRim; uniform vec3 rimCol; uniform float rimOn, rimHide;')
              .replace('#include <color_fragment>', '#include <color_fragment>\nif (rimHide > 0.5 && vRim < 0.7) discard;\n{ float lum = dot(diffuseColor.rgb, vec3(0.33)); diffuseColor.rgb = mix(diffuseColor.rgb, rimCol * (0.3 + 1.1 * smoothstep(0.0, 0.5, lum)), rimOn * (1.0 - smoothstep(0.7, 0.76, vRim))); }');
          };
          m.customProgramCacheKey = () => 'pomel-rim'; m.side = THREE.DoubleSide;
        }
        o.material = done.get(o.material);
      });
    }
  };
  // Lueur au sol : rectangle flou additif, posé sous la caisse
  const glow = () => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d');
    // halo : fort au ras de la caisse, puis il s'éteint en douceur (carré de la distance), jusqu'à zéro au bord de l'image
    const im = g.createImageData(128, 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 128; x++) {
      const dx = Math.max(0, Math.abs(x - 63.5) / 63.5 - 0.4) / 0.6, dy = Math.max(0, Math.abs(y - 127.5) / 127.5 - 0.66) / 0.34, k = Math.max(0, 1 - Math.hypot(dx, dy)), o = (y * 128 + x) * 4;
      im.data[o] = im.data[o + 1] = im.data[o + 2] = 255 * k * k * k; im.data[o + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(dim.x * 2.1, dim.z * 1.42).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    m.position.y = 0.07; m.renderOrder = 1; car.root.add(m); return m;
  };
  return {
    get motif() { return sig; },
    async set(o = {}, power = 1) {
      const { motif = null, c2 = ACCENTS[0], num = null, team = null, jantes = null, neon: nc = null, service = false, stp = null, stc = null } = o, xt = cleanExtras(o);
      kit.set(o.kit, { body: team ? teamColors(team).c1 : `#${car.paints[0]?.color.getHexString() || 'd9dbe0'}`, accent: team ? teamColors(team).c2 : c2 });
      ex.set(xt, { c1: team ? teamColors(team).c1 : c2, c2: team ? teamColors(team).c2 : '#16171B', jantes });
      if (fin !== (xt.finition || null)) { fin = xt.finition || null; car.paints.forEach((m, i) => { Object.assign(m, stock[i], FINISH[fin] || {}); m.needsUpdate = true; }); U.lvCam.value = fin === 'cameleon' ? 1 : 0; }
      const s = JSON.stringify([fin === 'cameleon', !!xt.roues, stp, stc, motif, c2, num, team && [team.name, team.livery, team.equip?.badge], jantes, nc, power, service]); if (s === sig) return; sig = s;
      const on = !!(motif || team || num != null || service || stp || stc); arc = nc === ARC; pw = power;
      if (nc) { neon ||= glow(); neon.visible = true; neon.material.color.set(arc ? '#FF4F81' : nc).multiplyScalar(1.6 * power); } else if (neon) neon.visible = false;
      if (!on && !jantes && !xt.roues && fin !== 'cameleon' && !top) return; // voiture d'origine : rien à préparer
      if (!top) setup();
      R.rimHide.value = xt.roues ? 1 : 0; R.rimOn.value = jantes ? 1 : 0; if (jantes) R.rimCol.value.set(jantes);
      const k = ++tok, em = team ? await emblemOf(team) : null; if (k !== tok) return;
      const tc = team ? teamColors(team) : null, h = SH / 2;
      top.g.clearRect(0, 0, TW, TH); side.g.clearRect(0, 0, SW, SH);
      const both = (fn) => { side.g.save(); side.g.beginPath(); side.g.rect(0, 0, SW, h); side.g.clip(); fn(side.g); side.g.restore(); side.g.save(); side.g.beginPath(); side.g.rect(0, h, SW, h); side.g.clip(); side.g.translate(SW, h); side.g.scale(-1, 1); fn(side.g); side.g.restore(); };
      for (const id of [service && 'service', team && 'equipe', motif]) { const M = id && MOTIFS[id]; if (!M) continue; both((g) => M.side?.(g, SW, h, c2, tc)); M.top?.(top.g, TW, TH, c2, tc); }
      if (em) { side.g.drawImage(em, SW * 0.85, h * 0.45, 74, 74); side.g.drawImage(em, SW * 0.15 - 74, h * 1.45, 74, 74); const x = TW / 2 - 62; top.g.drawImage(em, x, TH * (num != null || stc ? 0.86 : 0.1), 124, 124); }
      if (num != null) { const [ny, nr, nt] = car.num || [0.64, 0.17, 0.15]; plate(side.g, SW * 0.47, h * ny, h * nr, num); plate(side.g, SW * 0.53, h * (1 + ny), h * nr, num); plate(top.g, TW / 2, TH * nt, TW * 0.15, num); } // num (cars.js) : hauteur et taille sur les portes, place sur le capot
      // autocollants : sur les portes (derrière le numéro s'il y en a un) et sur le capot (sur le toit avec un numéro) ; ronds malgré l'étirement de l'image
      const [sy, , st] = car.num || [0.64, 0, 0.15], stick = (g, id, x, y, r, px, py) => { g.save(); g.translate(x, y); g.scale(r * px, r * py); if (g === top.g) g.rotate(Math.PI); drawSticker(g, id, 0, 0, 1); g.restore(); };
      if (stp) { const x = num != null ? 0.69 : 0.48, r = num != null ? 0.15 : 0.2; stick(side.g, stp, SW * x, h * sy, r, SW / dim.z, h / dim.y); stick(side.g, stp, SW * (1 - x), h * (1 + sy), r, SW / dim.z, h / dim.y); }
      if (stc) stick(top.g, stc, TW / 2, TH * (num != null ? 0.52 : st), 0.29, TW / dim.x, TH / dim.z);
      if (service) {
        const word = (g, x, y, s, t) => { g.fillStyle = '#12382b'; g.font = `800 ${s}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y); };
        word(side.g, SW * 0.47, h * 0.54, h * 0.15, 'CONTRÔLE'); word(side.g, SW * 0.53, h * 1.54, h * 0.15, 'CONTRÔLE');
        for (const y of [h * 0.76, h * 1.76]) { side.g.fillStyle = '#f4f1e4'; side.g.font = `700 ${h * 0.075}px system-ui, sans-serif`; side.g.textAlign = 'center'; side.g.fillText('BRIGADE DES CONTRÔLEURS', SW / 2, y); }
        word(top.g, TW / 2, TH * 0.17, 74, 'CONTRÔLE');
      }
      top.t.needsUpdate = side.t.needsUpdate = true; U.lvOn.value = on ? 1 : 0;
    },
    // ce qui bouge : antenne, objets de l'habitacle, gyrophare, néon arc-en-ciel. ax, az : accélérations (m/s²)
    update(dt, ax, az, calm) { clock += dt; kit.update(dt, calm); ex.update(dt, ax, az); if (arc && neon?.visible) rainbow(calm ? 0 : clock, neon.material.color).multiplyScalar(1.7 * pw); },
  };
}
