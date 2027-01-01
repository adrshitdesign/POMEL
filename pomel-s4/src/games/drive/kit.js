// Carrosserie : bas de caisse, aileron, lame avant, diffuseur, accessoire de toit. Tout est dessiné ici (aucun modèle à
// télécharger) et posé grâce aux mesures de chaque voiture (kit, dans cars.js). Purement esthétique : la conduite ne change pas.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { build, duck } from './extras.js';

export const KIT_SLOTS = ['bas', 'aileron', 'avant', 'arriere', 'toit'];
export const KIT_IDS = { bas: ['sport', 'course', 'marchepied', 'bicolore'], aileron: ['becquet', 'gt', 'double', 'canard', 'requin', 'geant'], avant: ['lame', 'course', 'buffle', 'longue'], arriere: ['diffuseur', 'echappement', 'centrale', 'casseroles'],
  toit: ['taxi', 'archives', 'pomelo', 'plante', 'tasse', 'imprimante', 'gyro', 'couronne', 'cone', 'coffre', 'rampe', 'canard'] };
export const KIT_FINISH = [['noir', 'Carbone'], ['caisse', 'Couleur caisse'], ['accent', 'Couleur du motif']];
// Ce qui vient du réseau ou du navigateur est filtré ici
export function cleanKit(k) {
  const o = {}; for (const s of KIT_SLOTS) if (KIT_IDS[s].includes(k?.[s])) o[s] = k[s];
  if (Object.keys(o).length) o.fini = KIT_FINISH.some(([id]) => id === k.fini) ? k.fini : 'noir'; return o;
}

const box = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
const shape = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
// profil (z, y) étiré en travers de la voiture, centré
const across = (pts, w, x = 0, seg = 1) => new THREE.ExtrudeGeometry(shape(pts), { depth: w, bevelEnabled: false, steps: seg }).translate(0, 0, -w / 2).rotateY(-Math.PI / 2).scale(-1, 1, 1).translate(x, 0, 0);
const flipped = (g) => { const i = g.index ? g.toNonIndexed() : g, p = i.attributes; for (const a of Object.values(p)) for (let t = 0; t < a.count; t += 3) for (let c = 0; c < a.itemSize; c++) { const q = (t + 1) * a.itemSize + c, r = (t + 2) * a.itemSize + c, v = a.array[q]; a.array[q] = a.array[r]; a.array[r] = v; } return i; };
// aile d'avion à l'envers : bord d'attaque devant (+z), appui vers le bas
const foil = (c, t, up) => { const top = [], bot = []; for (let i = 0; i <= 8; i++) { const u = i / 8, e = t * 2.6 * (0.3 * Math.sqrt(u) - 0.13 * u - 0.17 * u * u), cam = -up * 4 * u * (1 - u); top.push([c * (0.5 - u), cam + e + up * u * 2.2]); bot.unshift([c * (0.5 - u), cam - e + up * u * 2.2]); } return [...top, ...bot.slice(0, -1)]; };
// lame en plan : suit l'arrondi du pare-chocs (zc au milieu, zs aux coins), dépasse de « out »
function lip({ w, zc, zs }, out, deep, y, th, dir = 1) {
  const s = new THREE.Shape(), n = 14, at = (u, o) => dir * (Math.abs(zs) + (Math.abs(zc) - Math.abs(zs)) * (1 - Math.abs(u) ** 2.6) + o);
  for (let i = 0; i <= n; i++) { const u = (i / n) * 2 - 1, x = u * w; i ? s.lineTo(x, at(u, out)) : s.moveTo(x, at(u, out)); }
  for (let i = n; i >= 0; i--) { const u = (i / n) * 2 - 1; s.lineTo(u * w * 0.97, at(u, -deep)); } s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, y + th, 0);
}
const cyl = (a, b, h, x, y, z, s = 20) => new THREE.CylinderGeometry(a, b, h, s).translate(x, y, z), ball = (r, x, y, z, s = 16) => new THREE.SphereGeometry(r, s, Math.round(s * 0.7)).translate(x, y, z);
const tube = (pts, r, n = 24) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.25), n, r, 10);
// p(couleur, géométrie, { m : métal, r : rugosité, e : lumière, ei : sa force }) : pour les accessoires, chacun a ses couleurs
const PARTS = {
  bas: {
    sport(k, A) { const { x, y, z0, z1 } = k.bas, L = z1 - z0; for (const s of [1, -1]) { const g = new THREE.ExtrudeGeometry(shape([[x - 0.1, y + 0.16], [x + 0.015, y + 0.15], [x + 0.075, y + 0.02], [x + 0.06, y - 0.035], [x - 0.1, y - 0.035]]), { depth: L, bevelEnabled: false }).translate(0, 0, z0); A.fini.push(s > 0 ? g : flipped(g.scale(-1, 1, 1))); } },
    course(k, A) { const { x, y, z0, z1 } = k.bas, L = z1 - z0, zm = (z0 + z1) / 2; for (const s of [1, -1]) { A.noir.push(box(0.26, 0.022, L, s * (x + 0.03), y - 0.035, zm)); A.fini.push(box(0.035, 0.11, L * 0.94, s * (x + 0.01), y + 0.03, zm, 0, 0, s * 0.18)); for (const [z, h] of [[z0 + 0.06, 0.17], [z0 + 0.26, 0.13], [z1 - 0.08, 0.1]]) A.fini.push(box(0.016, h, 0.17, s * (x + 0.15), y - 0.03 + h / 2, z, -0.25)); } },
    marchepied(k, A) { const { x, y, z0, z1 } = k.bas; for (const s of [1, -1]) { A.metal.push(tube([[s * (x - 0.06), y + 0.03, z0], [s * (x + 0.1), y - 0.005, z0 + 0.12], [s * (x + 0.1), y - 0.005, z1 - 0.12], [s * (x - 0.06), y + 0.03, z1]], 0.032, 40)); for (const u of [0.28, 0.72]) A.noir.push(box(0.1, 0.012, 0.3, s * (x + 0.1), y + 0.028, z0 + (z1 - z0) * u)); } },
    bicolore(k, A) { PARTS.bas.sport(k, A); const { x, y, z0, z1 } = k.bas; for (const s of [1, -1]) A.accent.push(box(0.014, 0.034, z1 - z0, s * (x + 0.064), y + 0.07, (z0 + z1) / 2, 0, 0, s * 0.42)); },
  },
  aileron: {
    becquet(k, A) { const { y, z, w } = k.aile; A.fini.push(across([[z + 0.2, y - 0.03], [z + 0.06, y + 0.035], [z - 0.07, y + 0.105], [z - 0.085, y + 0.085], [z - 0.05, y - 0.02]], w * 2)); },
    gt(k, A) { const { y, z, w, h } = k.aile, W = w * 2.06, Y = y + h; A.fini.push(across(foil(0.3, 0.04, 0.03), W).translate(0, Y, z - 0.06)); for (const s of [1, -1]) { A.noir.push(box(0.02, h + 0.04, 0.13, s * w * 0.55, y + h / 2 - 0.03, z - 0.02, 0.14)); A.accent.push(box(0.018, 0.17, 0.36, s * (W / 2), Y - 0.005, z - 0.05)); } },
    double(k, A) { const { y, z, w, h } = k.aile, W = w * 2.06, Y = y + h; A.fini.push(across(foil(0.3, 0.04, 0.03), W).translate(0, Y, z - 0.04)); A.accent.push(across(foil(0.2, 0.03, 0.035), W).translate(0, Y + 0.17, z - 0.16)); for (const s of [1, -1]) { A.noir.push(box(0.02, h + 0.04, 0.15, s * w * 0.55, y + h / 2 - 0.03, z, 0.14)); A.fini.push(box(0.018, 0.34, 0.4, s * (W / 2), Y + 0.06, z - 0.07)); } },
    canard(k, A) { const { y, z, w } = k.aile; A.fini.push(across([[z + 0.3, y - 0.03], [z + 0.14, y + 0.02], [z - 0.02, y + 0.09], [z - 0.13, y + 0.2], [z - 0.15, y + 0.19], [z - 0.07, y - 0.02]], w * 2)); },
    requin(k, A) { const { y, z } = k.toit, b = k.aile; A.fini.push(across([[z + 0.05, y - 0.02], [z - 0.35, y + 0.13], [z - 0.72, y + 0.26], [z - 0.84, y + 0.25], [z - 0.8, y - 0.06]], 0.03)); A.accent.push(across([[z - 0.56, y + 0.16], [z - 0.72, y + 0.215], [z - 0.8, y + 0.21], [z - 0.78, y + 0.12]], 0.034)); PARTS.aileron.becquet({ aile: b }, A); },
    geant(k, A) { const { y, z, w, h } = k.aile, W = w * 2.3, Y = y + h + 0.34; A.fini.push(across(foil(0.42, 0.05, 0.045), W).translate(0, Y, z - 0.12)); A.accent.push(across(foil(0.2, 0.03, 0.03), W).translate(0, Y + 0.1, z - 0.36)); for (const s of [1, -1]) { A.metal.push(tube([[s * w * 0.5, y - 0.02, z + 0.1], [s * w * 0.5, Y - 0.01, z - 0.1]], 0.016, 4), tube([[s * w * 0.5, y - 0.02, z - 0.02], [s * w * 0.5, Y - 0.06, z - 0.09]], 0.012, 4)); A.noir.push(box(0.02, 0.34, 0.52, s * (W / 2), Y + 0.02, z - 0.16)); } },
  },
  avant: {
    lame(k, A) { A.fini.push(lip(k.nez, 0.07, 0.3, k.nez.y - 0.02, 0.028)); },
    course(k, A) { const n = k.nez; A.noir.push(lip(n, 0.13, 0.34, n.y - 0.03, 0.022)); A.accent.push(lip({ ...n, w: n.w * 1.01 }, 0.14, -0.115, n.y - 0.008, 0.016)); for (const s of [1, -1]) { A.fini.push(box(0.14, 0.014, 0.3, s * (n.w + 0.07), n.y + 0.2, n.zs - 0.18, -0.2, 0, s * 0.1)); A.noir.push(box(0.014, 0.13, 0.22, s * n.w, n.y + 0.03, n.zs - 0.05)); } for (const s of [1, -1]) A.metal.push(new THREE.CylinderGeometry(0.007, 0.007, 0.2, 6).translate(s * n.w * 0.45, n.y + 0.07, n.zs + (n.zc - n.zs) * 0.84 + 0.05)); },
    buffle(k, A) { const n = k.nez, z = n.zc + 0.09, w = n.w * 0.62; A.metal.push(tube([[-w, n.y + 0.08, z - 0.16], [-w * 0.9, n.y + 0.12, z], [-w * 0.8, n.y + 0.46, z + 0.02], [0, n.y + 0.53, z + 0.03], [w * 0.8, n.y + 0.46, z + 0.02], [w * 0.9, n.y + 0.12, z], [w, n.y + 0.08, z - 0.16]], 0.03, 60), tube([[-w * 0.86, n.y + 0.3, z + 0.01], [w * 0.86, n.y + 0.3, z + 0.01]], 0.02, 6), tube([[-w * 0.9, n.y + 0.11, z], [w * 0.9, n.y + 0.11, z]], 0.026, 6)); A.noir.push(box(w * 1.5, 0.1, 0.02, 0, n.y + 0.04, z)); },
    longue(k, A) { const n = k.nez; PARTS.avant.lame(k, A); A.noir.push(box(n.w * 1.25, 0.03, 0.04, 0, n.y + 0.34, n.zc + 0.03)); for (const u of [-0.5, -0.17, 0.17, 0.5]) { const x = u * n.w * 1.08, z = n.zc + 0.07; A.p('#1A1C20', cyl(0.088, 0.066, 0.08, 0, 0, 0, 24).rotateX(Math.PI / 2).translate(x, n.y + 0.44, z), { m: 0.3 }); A.p('#FFF3D0', new THREE.CircleGeometry(0.078, 24).translate(x, n.y + 0.44, z + 0.042), { e: '#FFE7A8', ei: 0.9 }); A.p('#1A1C20', box(0.012, 0.16, 0.012, x, n.y + 0.44, z + 0.046)); A.p('#1A1C20', box(0.16, 0.012, 0.012, x, n.y + 0.44, z + 0.046)); } },
  },
  arriere: {
    diffuseur(k, A) { const q = k.cul; A.noir.push(lip(q, 0.05, 0.4, q.y - 0.05, 0.022, -1)); const z = -(Math.abs(q.zc) + Math.abs(q.zs)) / 2; for (const u of [-0.72, -0.36, 0, 0.36, 0.72]) A.fini.push(box(0.016, 0.1, 0.34, u * q.w, q.y - 0.005, z + 0.09, 0.12)); },
    echappement(k, A) { PARTS.arriere.diffuseur(k, A); const q = k.cul, z = -Math.abs(q.zs) - 0.02; for (const s of [1, -1]) for (const d of [0.3, 0.46]) { const x = s * d * q.w * 1.2, zz = z - (Math.abs(q.zc) - Math.abs(q.zs)) * (1 - Math.abs(x / q.w) ** 2.6); A.metal.push(new THREE.CylinderGeometry(0.052, 0.048, 0.2, 20, 1, true).rotateX(Math.PI / 2).translate(x, q.y + 0.075, zz), new THREE.TorusGeometry(0.05, 0.008, 8, 22).translate(x, q.y + 0.075, zz - 0.1)); A.noir.push(new THREE.CircleGeometry(0.045, 18).rotateY(Math.PI).translate(x, q.y + 0.075, zz - 0.05)); } },
    centrale(k, A) { PARTS.arriere.diffuseur(k, A); const q = k.cul, z = -Math.abs(q.zc) - 0.03; for (const s of [1, -1]) { const x = s * 0.085; A.metal.push(new THREE.CylinderGeometry(0.075, 0.068, 0.2, 24, 1, true).rotateX(Math.PI / 2).translate(x, q.y + 0.07, z), new THREE.TorusGeometry(0.073, 0.01, 8, 26).translate(x, q.y + 0.07, z - 0.1)); A.noir.push(new THREE.CircleGeometry(0.067, 20).rotateY(Math.PI).translate(x, q.y + 0.07, z - 0.04)); } },
    casseroles(k, A) { // jeunes mariés : boîtes de conserve et pomelos au bout de ficelles, qui traînent derrière
      const q = k.cul, z = -Math.abs(q.zc); [[-0.42, 0.62, 'c'], [-0.2, 0.95, 'p'], [0.02, 0.7, 'c'], [0.22, 1.05, 'c'], [0.44, 0.78, 'p']].forEach(([x, L, t], i) => { const y0 = q.y + 0.02, X = x * 1.25; A.p('#E9DCC0', tube([[x, y0, z + 0.05], [(x + X) / 2, 0.07, z - L * 0.55], [X, 0.06, z - L + 0.05]], 0.006, 12), { r: 0.9 }); if (t === 'c') { const g = (r, h, y) => cyl(r, r, h, 0, y, 0, 18).rotateZ(Math.PI / 2).rotateY(0.5 - i * 0.35).translate(X, 0.062, z - L); A.p('#C9CCD2', g(0.056, 0.15, 0), { m: 0.85, r: 0.3 }); A.p(i % 2 ? '#FF6F7C' : '#F5CF4A', g(0.0575, 0.09, 0), { r: 0.6 }); } else A.p('#F2A93B', ball(0.075, X, 0.075, z - L), { r: 0.55 }); });
    },
  },
  toit: {
    taxi(k, A) { const { y, z } = k.toit; A.noir.push(box(0.5, 0.03, 0.24, 0, y + 0.01, z)); A.signe = { y: y + 0.12, z }; },
    archives(k, A) { // la galerie de bureau : barres, trois cartons d'archives et une sangle
      const { y, z } = k.toit; for (const dz of [-0.34, 0.34]) { A.metal.push(new THREE.CylinderGeometry(0.014, 0.014, 1.02, 8).rotateZ(Math.PI / 2).translate(0, y + 0.06, z + dz)); for (const s of [1, -1]) A.noir.push(box(0.05, 0.09, 0.05, s * 0.48, y + 0.02, z + dz)); }
      for (const [x, dy, dz, a, s] of [[-0.23, 0, 0.02, 0.06, 1], [0.24, 0, -0.03, -0.05, 1], [-0.04, 0.27, 0, 0.2, 0.92]]) { A.carton.push(box(0.43 * s, 0.25 * s, 0.56 * s, x, y + 0.2 + dy, z + dz, 0, a)); A.papier.push(box(0.46 * s, 0.055, 0.59 * s, x, y + 0.31 + dy - (1 - s) * 0.1, z + dz, 0, a)); A.accent.push(box(0.2, 0.09, 0.57 * s, x, y + 0.19 + dy, z + dz, 0, a)); }
    },
    pomelo(k, A) { // un demi-pomelo posé sur le toit, tranche vers l'arrière (face à la caméra de course)
      const { y, z } = k.toit, r = 0.36, tilt = 0.5, put = (g) => g.rotateX(tilt).translate(0, y + r * 0.72, z); A.zeste.push(put(new THREE.SphereGeometry(r, 30, 18, 0, Math.PI))); A.blanc.push(put(new THREE.CircleGeometry(r * 0.985, 36).rotateY(Math.PI).translate(0, 0, -0.002)));
      for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, s = new THREE.Shape(); s.moveTo(0.03, 0); s.lineTo(r * 0.84 * Math.cos(0.29), -r * 0.84 * Math.sin(0.29)); s.absarc(0, 0, r * 0.84, -0.29, 0.29, false); s.closePath(); A.pulpe.push(put(new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 6 }).rotateZ(a).translate(0, 0, -0.022))); }
    },
    plante(k, A) { // monstera de bureau dans son cache-pot
      const { y, z } = k.toit; A.p('#F4EFE6', cyl(0.19, 0.15, 0.27, 0, y + 0.135, z, 26), { r: 0.5 }); A.p('#FF8A3D', cyl(0.192, 0.186, 0.05, 0, y + 0.2, z, 26)); A.p('#4A3222', cyl(0.175, 0.175, 0.01, 0, y + 0.268, z, 20), { r: 1 });
      for (let i = 0; i < 13; i++) { const a = i * 2.4, r = 0.1 + (i % 4) * 0.055, h = 0.3 + (i % 5) * 0.085, x1 = Math.sin(a) * r * 1.5, z1 = Math.cos(a) * r * 1.5, Y = y + 0.26 + h, s = new THREE.Shape(), L = 0.15 + (i % 3) * 0.03; A.p('#3F7D44', tube([[0, y + 0.26, z], [x1 * 0.3, y + 0.26 + h * 0.6, z + z1 * 0.3], [x1, Y, z + z1]], 0.009, 8)); s.moveTo(0, 0); s.bezierCurveTo(L * 0.9, L * 0.1, L * 0.7, L * 1.2, 0, L * 1.7); s.bezierCurveTo(-L * 0.7, L * 1.2, -L * 0.9, L * 0.1, 0, 0); A.p(i % 2 ? '#3E9B52' : '#57B768', new THREE.ShapeGeometry(s, 8).rotateX(Math.PI / 2 - 0.35 - (i % 3) * 0.18).rotateY(a).translate(x1, Y, z + z1), { r: 0.6 }); }
    },
    tasse(k, A) { // tasse de café géante
      const { y, z } = k.toit; A.p('#F4EFE6', cyl(0.44, 0.34, 0.03, 0, y + 0.02, z, 36), { r: 0.3 }); A.p('#F4EFE6', new THREE.LatheGeometry([[0.0, 0], [0.16, 0], [0.25, 0.1], [0.3, 0.26], [0.31, 0.36], [0.285, 0.36], [0.27, 0.25], [0, 0.2]].map(([a, b]) => new THREE.Vector2(a, b)), 36).translate(0, y + 0.035, z), { r: 0.25 }); A.p('#3B2415', new THREE.CircleGeometry(0.278, 32).rotateX(-Math.PI / 2).translate(0, y + 0.345, z), { r: 0.12 }); A.p('#D9B88A', new THREE.TorusGeometry(0.15, 0.022, 6, 28, 4.8).rotateX(-Math.PI / 2).translate(0, y + 0.345, z), { r: 0.6 });
      A.p('#F4EFE6', new THREE.TorusGeometry(0.11, 0.03, 10, 24).scale(1, 1, 1).translate(0.35, y + 0.23, z), { r: 0.25 }); A.p('#FF6F7C', cyl(0.307, 0.293, 0.055, 0, y + 0.27, z, 36)); A.p('#C9CCD2', box(0.025, 0.012, 0.36, -0.37, y + 0.05, z, 0, 0.35), { m: 0.9, r: 0.2 });
    },
    imprimante(k, A) { // l'imprimante du service, bourrage compris
      const { y, z } = k.toit; A.p('#E4E5E2', box(0.72, 0.3, 0.5, 0, y + 0.2, z)); A.p('#3A3E45', box(0.74, 0.07, 0.52, 0, y + 0.085, z)); A.p('#3A3E45', box(0.5, 0.05, 0.02, 0, y + 0.22, z + 0.25)); A.p('#3A3E45', box(0.7, 0.035, 0.46, 0, y + 0.367, z)); A.p('#C9CBC7', box(0.5, 0.012, 0.3, 0, y + 0.14, z + 0.36, 0.12)); A.p('#FFFFFF', box(0.32, 0.006, 0.3, 0.01, y + 0.17, z + 0.37, 0.2, 0.08), { r: 0.9 }); A.p('#FFFFFF', box(0.3, 0.005, 0.28, -0.02, y + 0.2, z + 0.34, -0.25, -0.15, 0.1), { r: 0.9 });
      A.p('#FFFFFF', box(0.34, 0.32, 0.006, 0, y + 0.48, z - 0.19, -0.35), { r: 0.9 }); A.p('#5FE0FF', box(0.15, 0.07, 0.01, 0.22, y + 0.3, z + 0.252), { e: '#2BB8DD', ei: 0.7 }); A.p('#FF3B30', ball(0.016, 0.31, y + 0.3, z + 0.255, 10), { e: '#FF2A1F', ei: 1.5 });
    },
    gyro(k, A) { const { y, z } = k.toit; A.p('#1A1C20', cyl(0.13, 0.15, 0.05, 0, y + 0.03, z, 26)); A.p('#FF8A1F', cyl(0.095, 0.11, 0.15, 0, y + 0.13, z, 24), { e: '#FF7A10', ei: 1.1, r: 0.15, blink: 1 }); A.p('#FF8A1F', ball(0.095, 0, y + 0.205, z), { e: '#FF7A10', ei: 1.1, r: 0.15, blink: 1 }); A.beam = { y: y + 0.15, z }; },
    couronne(k, A) { const { y, z } = k.toit, n = 8, r = 0.31; A.p('#F0B429', new THREE.CylinderGeometry(r, r * 0.94, 0.15, 40, 1, true).translate(0, y + 0.09, z), { m: 0.85, r: 0.22 }); for (const h of [0.02, 0.165]) A.p('#F0B429', new THREE.TorusGeometry(r * (h > 0.1 ? 1 : 0.95), 0.018, 8, 40).rotateX(Math.PI / 2).translate(0, y + h, z), { m: 0.85, r: 0.22 }); A.p('#9B1C3A', ball(r * 0.9, 0, 0, 0, 20).scale(1, 0.62, 1).translate(0, y + 0.1, z), { r: 0.9 });
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, X = Math.sin(a) * r, Z = z + Math.cos(a) * r; A.p('#F0B429', new THREE.ConeGeometry(0.072, 0.2, 4).rotateY(Math.PI / 4).scale(1, 1, 0.4).rotateY(a).translate(X, y + 0.26, Z), { m: 0.85, r: 0.22 }); A.p('#F4EFE6', ball(0.026, X, y + 0.37, Z, 10), { r: 0.2 }); A.p(i % 2 ? '#FF4F6D' : '#29B6E8', ball(0.03, Math.sin(a) * r * 1.01, y + 0.09, z + Math.cos(a) * r * 1.01, 10), { r: 0.1 }); } },
    cone(k, A) { const { y, z } = k.toit, r = (h) => 0.17 - 0.142 * (h / 0.56); A.p('#FF6A1F', box(0.44, 0.035, 0.44, 0, y + 0.025, z), { r: 0.6 }); for (const [a, b, c] of [[0, 0.16, '#FF6A1F'], [0.16, 0.27, '#F6F3EA'], [0.27, 0.38, '#FF6A1F'], [0.38, 0.46, '#F6F3EA'], [0.46, 0.56, '#FF6A1F']]) A.p(c, cyl(r(b), r(a), b - a, 0, y + 0.04 + (a + b) / 2, z, 28), { r: 0.55 }); },
    coffre(k, A) { const { y, z } = k.toit; for (const d of [-0.34, 0.34]) A.metal.push(cyl(0.014, 0.014, 1.0, 0, 0, 0, 8).rotateZ(Math.PI / 2).translate(0, y + 0.06, z + d)); A.fini.push(new THREE.CapsuleGeometry(0.2, 0.95, 8, 20).rotateX(Math.PI / 2).scale(1.55, 0.72, 1).translate(0, y + 0.215, z)); A.accent.push(box(0.625, 0.016, 1.16, 0, y + 0.2, z)); },
    rampe(k, A) { const { y, z } = k.toit, Z = z + 0.34; A.p('#15171A', box(0.98, 0.075, 0.07, 0, y + 0.1, Z), { m: 0.3 }); for (const s of [1, -1]) A.p('#15171A', box(0.03, 0.09, 0.05, s * 0.45, y + 0.04, Z)); for (let i = 0; i < 9; i++) A.p('#FFF6DC', box(0.085, 0.05, 0.01, (i - 4) * 0.103, y + 0.1, Z + 0.037), { e: '#FFF0C0', ei: 1.3 }); },
    canard(k, A) { const { y, z } = k.toit; for (const [c, g] of duck(0.3)) A.p(c, g.translate(0, y + 0.01, z), { r: 0.28 }); },
  },
};
// faisceau du gyrophare : vif à la lampe, éteint au bout
const beamGeo = () => { const g = new THREE.ConeGeometry(0.34, 1.5, 20, 6, true).rotateX(-Math.PI / 2).translate(0, 0, 0.75), p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.fill(Math.max(0, 1 - p.getZ(i) / 1.45) ** 2, i * 3, i * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
const signTex = () => { const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d'); g.fillStyle = '#F5CF4A'; g.fillRect(0, 0, 256, 96); g.fillStyle = '#16171B'; for (let i = 0; i < 16; i++) g.fillRect(i * 16, (i % 2) * 8, 16, 8), g.fillRect(i * 16, 80 + (i % 2) * 8, 16, 8); g.font = '800 46px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('POMEL', 128, 50, 230); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const std = (o) => new THREE.MeshStandardMaterial(o);
const plain = (g, flat) => { const q = g.index ? g.toNonIndexed() : g; for (const n of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(n)) q.deleteAttribute(n); if (flat) q.computeVertexNormals(); return q; }; // flat : arêtes franches (pièces plates) ; sinon les rondeurs restent lisses

// car : voiture chargée (car.js) ; cfg : sa fiche (cars.js). set(pièces, { body, accent }) refait les pièces, dans la caisse.
export function createKit(car, cfg) {
  const k = cfg?.kit, g = new THREE.Group(); let sig = '', blink = [], spot = null, tt = 0; g.name = 'carrosserie';
  const clear = () => { g.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); g.clear(); };
  return {
    set(kit, { body = '#d9dbe0', accent = '#F4EFE6' } = {}) {
      const c = cleanKit(kit), s = JSON.stringify([c, body, accent]); if (!k || s === sig) return; sig = s; clear();
      const A = { noir: [], fini: [], accent: [], metal: [], carton: [], papier: [], zeste: [], blanc: [], pulpe: [], signe: null, beam: null, L: [] }; A.p = (c2, geo, o) => A.L.push([c2, geo, o || {}]); blink = []; spot = null;
      for (const sl of KIT_SLOTS) PARTS[sl][c[sl]]?.(k, A);
      const gloss = (col) => new THREE.MeshPhysicalMaterial({ color: col, metalness: 0.35, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.08 }), black = () => new THREE.MeshPhysicalMaterial({ color: '#15171a', metalness: 0.2, roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.2 });
      const M = { noir: black, fini: () => (c.fini === 'caisse' ? gloss(body) : c.fini === 'accent' ? gloss(accent) : black()), accent: () => gloss(accent), metal: () => std({ color: '#c9ccd2', metalness: 0.9, roughness: 0.25 }), carton: () => std({ color: '#b98d5d', roughness: 0.9 }), papier: () => std({ color: '#efe9db', roughness: 0.85 }), zeste: () => std({ color: '#F2A93B', roughness: 0.55 }), blanc: () => std({ color: '#F6E7CF', roughness: 0.7 }), pulpe: () => std({ color: '#FF6F7C', roughness: 0.25, emissive: '#5a1118', emissiveIntensity: 0.25 }) };
      for (const [n, mk] of Object.entries(M)) { if (!A[n].length) continue; const m = new THREE.Mesh(mergeGeometries(A[n].map((x) => plain(x, ['fini', 'noir', 'accent', 'carton', 'papier'].includes(n)))), mk()); m.material.side = THREE.DoubleSide; m.material.name = `carro_${n}`; m.castShadow = m.receiveShadow = true; g.add(m); A[n].forEach((x) => x.dispose()); }
      if (A.signe) { const t = signTex(), m = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.15), std({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.55, roughness: 0.4 })); m.position.set(0, A.signe.y, A.signe.z); m.castShadow = true; g.add(m); }
      if (A.L.length) { const q = build(A.L); q.traverse((o) => { if (o.isMesh && o.material.emissiveIntensity === 1.1) blink.push(o.material); }); g.add(q); }
      if (A.beam) { spot = new THREE.Mesh(beamGeo(), new THREE.MeshBasicMaterial({ color: '#FF8A1F', vertexColors: true, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); spot.userData.light = true; spot.position.set(0, A.beam.y, A.beam.z); g.add(spot); }
      if (!g.parent) car.body.add(g);
    },
    // gyrophare : il tourne (fixe si « animations réduites »)
    update(dt, calm) {
      if (!spot || calm) return; tt += dt; spot.rotation.y = tt * 5.5; for (const m of blink) m.emissiveIntensity = 0.7 + 0.9 * Math.max(0, Math.sin(tt * 11));
    },
  };
}
