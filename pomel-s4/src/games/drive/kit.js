// Carrosserie : bas de caisse, aileron, lame avant, diffuseur, accessoire de toit. Tout est dessiné ici (aucun modèle à
// télécharger) et posé grâce aux mesures de chaque voiture (kit, dans cars.js). Purement esthétique : la conduite ne change pas.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const KIT_SLOTS = ['bas', 'aileron', 'avant', 'arriere', 'toit'];
export const KIT_IDS = { bas: ['sport', 'course'], aileron: ['becquet', 'gt', 'double'], avant: ['lame', 'course'], arriere: ['diffuseur', 'echappement'], toit: ['taxi', 'archives', 'pomelo'] };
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
const PARTS = {
  bas: {
    sport(k, A) { const { x, y, z0, z1 } = k.bas, L = z1 - z0; for (const s of [1, -1]) { const g = new THREE.ExtrudeGeometry(shape([[x - 0.1, y + 0.16], [x + 0.015, y + 0.15], [x + 0.075, y + 0.02], [x + 0.06, y - 0.035], [x - 0.1, y - 0.035]]), { depth: L, bevelEnabled: false }).translate(0, 0, z0); A.fini.push(s > 0 ? g : flipped(g.scale(-1, 1, 1))); } },
    course(k, A) { const { x, y, z0, z1 } = k.bas, L = z1 - z0, zm = (z0 + z1) / 2; for (const s of [1, -1]) { A.noir.push(box(0.26, 0.022, L, s * (x + 0.03), y - 0.035, zm)); A.fini.push(box(0.035, 0.11, L * 0.94, s * (x + 0.01), y + 0.03, zm, 0, 0, s * 0.18)); for (const [z, h] of [[z0 + 0.06, 0.17], [z0 + 0.26, 0.13], [z1 - 0.08, 0.1]]) A.fini.push(box(0.016, h, 0.17, s * (x + 0.15), y - 0.03 + h / 2, z, -0.25)); } },
  },
  aileron: {
    becquet(k, A) { const { y, z, w } = k.aile; A.fini.push(across([[z + 0.2, y - 0.03], [z + 0.06, y + 0.035], [z - 0.07, y + 0.105], [z - 0.085, y + 0.085], [z - 0.05, y - 0.02]], w * 2)); },
    gt(k, A) { const { y, z, w, h } = k.aile, W = w * 2.06, Y = y + h; A.fini.push(across(foil(0.3, 0.04, 0.03), W).translate(0, Y, z - 0.06)); for (const s of [1, -1]) { A.noir.push(box(0.02, h + 0.04, 0.13, s * w * 0.55, y + h / 2 - 0.03, z - 0.02, 0.14)); A.accent.push(box(0.018, 0.17, 0.36, s * (W / 2), Y - 0.005, z - 0.05)); } },
    double(k, A) { const { y, z, w, h } = k.aile, W = w * 2.06, Y = y + h; A.fini.push(across(foil(0.3, 0.04, 0.03), W).translate(0, Y, z - 0.04)); A.accent.push(across(foil(0.2, 0.03, 0.035), W).translate(0, Y + 0.17, z - 0.16)); for (const s of [1, -1]) { A.noir.push(box(0.02, h + 0.04, 0.15, s * w * 0.55, y + h / 2 - 0.03, z, 0.14)); A.fini.push(box(0.018, 0.34, 0.4, s * (W / 2), Y + 0.06, z - 0.07)); } },
  },
  avant: {
    lame(k, A) { A.fini.push(lip(k.nez, 0.07, 0.3, k.nez.y - 0.02, 0.028)); },
    course(k, A) { const n = k.nez; A.noir.push(lip(n, 0.13, 0.34, n.y - 0.03, 0.022)); A.accent.push(lip({ ...n, w: n.w * 1.01 }, 0.14, -0.115, n.y - 0.008, 0.016)); for (const s of [1, -1]) { A.fini.push(box(0.14, 0.014, 0.3, s * (n.w + 0.07), n.y + 0.2, n.zs - 0.18, -0.2, 0, s * 0.1)); A.noir.push(box(0.014, 0.13, 0.22, s * n.w, n.y + 0.03, n.zs - 0.05)); } for (const s of [1, -1]) A.metal.push(new THREE.CylinderGeometry(0.007, 0.007, 0.2, 6).translate(s * n.w * 0.45, n.y + 0.07, n.zs + (n.zc - n.zs) * 0.84 + 0.05)); },
  },
  arriere: {
    diffuseur(k, A) { const q = k.cul; A.noir.push(lip(q, 0.05, 0.4, q.y - 0.05, 0.022, -1)); const z = -(Math.abs(q.zc) + Math.abs(q.zs)) / 2; for (const u of [-0.72, -0.36, 0, 0.36, 0.72]) A.fini.push(box(0.016, 0.1, 0.34, u * q.w, q.y - 0.005, z + 0.09, 0.12)); },
    echappement(k, A) { PARTS.arriere.diffuseur(k, A); const q = k.cul, z = -Math.abs(q.zs) - 0.02; for (const s of [1, -1]) for (const d of [0.3, 0.46]) { const x = s * d * q.w * 1.2, zz = z - (Math.abs(q.zc) - Math.abs(q.zs)) * (1 - Math.abs(x / q.w) ** 2.6); A.metal.push(new THREE.CylinderGeometry(0.052, 0.048, 0.2, 20, 1, true).rotateX(Math.PI / 2).translate(x, q.y + 0.075, zz), new THREE.TorusGeometry(0.05, 0.008, 8, 22).translate(x, q.y + 0.075, zz - 0.1)); A.noir.push(new THREE.CircleGeometry(0.045, 18).rotateY(Math.PI).translate(x, q.y + 0.075, zz - 0.05)); } },
  },
  toit: {
    taxi(k, A) { const { y, z } = k.toit; A.noir.push(box(0.5, 0.03, 0.24, 0, y + 0.01, z)); A.signe = { y: y + 0.12, z }; },
    archives(k, A) { // la galerie de bureau : barres, trois cartons d'archives et une sangle
      const { y, z } = k.toit; for (const dz of [-0.34, 0.34]) { A.metal.push(new THREE.CylinderGeometry(0.014, 0.014, 1.02, 8).rotateZ(Math.PI / 2).translate(0, y + 0.06, z + dz)); for (const s of [1, -1]) A.noir.push(box(0.05, 0.09, 0.05, s * 0.48, y + 0.02, z + dz)); }
      for (const [x, dy, dz, a, s] of [[-0.23, 0, 0.02, 0.06, 1], [0.24, 0, -0.03, -0.05, 1], [-0.04, 0.27, 0, 0.2, 0.92]]) { A.carton.push(box(0.43 * s, 0.25 * s, 0.56 * s, x, y + 0.2 + dy, z + dz, 0, a)); A.papier.push(box(0.46 * s, 0.055, 0.59 * s, x, y + 0.31 + dy - (1 - s) * 0.1, z + dz, 0, a)); A.accent.push(box(0.2, 0.09, 0.57 * s, x, y + 0.19 + dy, z + dz, 0, a)); }
    },
    pomelo(k, A) { // un demi-pomelo posé sur le toit, tranche vers l'avant
      const { y, z } = k.toit, r = 0.36, tilt = -0.5, put = (g) => g.rotateX(tilt).translate(0, y + r * 0.72, z); A.zeste.push(put(new THREE.SphereGeometry(r, 30, 18, 0, Math.PI))); A.blanc.push(put(new THREE.CircleGeometry(r * 0.998, 36).rotateY(Math.PI).scale(-1, 1, -1).translate(0, 0, 0.001)));
      A.zeste.push(put(new THREE.SphereGeometry(r, 30, 18, Math.PI, Math.PI).scale(1, 1, 0.12)));
      for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, s = new THREE.Shape(); s.moveTo(0.03, 0); s.absarc(0, 0, r * 0.84, -0.29, 0.29, false); s.closePath(); A.pulpe.push(put(new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 6 }).rotateZ(a).translate(0, 0, r * 0.11))); }
    },
  },
};
const signTex = () => { const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d'); g.fillStyle = '#F5CF4A'; g.fillRect(0, 0, 256, 96); g.fillStyle = '#16171B'; for (let i = 0; i < 16; i++) g.fillRect(i * 16, (i % 2) * 8, 16, 8), g.fillRect(i * 16, 80 + (i % 2) * 8, 16, 8); g.font = '800 46px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('POMEL', 128, 50, 230); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const std = (o) => new THREE.MeshStandardMaterial(o);
const plain = (g) => { const q = g.index ? g.toNonIndexed() : g; for (const n of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(n)) q.deleteAttribute(n); q.computeVertexNormals(); return q; };

// car : voiture chargée (car.js) ; cfg : sa fiche (cars.js). set(pièces, { body, accent }) refait les pièces, dans la caisse.
export function createKit(car, cfg) {
  const k = cfg?.kit, g = new THREE.Group(); let sig = ''; g.name = 'carrosserie';
  const clear = () => { g.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); g.clear(); };
  return {
    set(kit, { body = '#d9dbe0', accent = '#F4EFE6' } = {}) {
      const c = cleanKit(kit), s = JSON.stringify([c, body, accent]); if (!k || s === sig) return; sig = s; clear();
      const A = { noir: [], fini: [], accent: [], metal: [], carton: [], papier: [], zeste: [], blanc: [], pulpe: [], signe: null };
      for (const sl of KIT_SLOTS) PARTS[sl][c[sl]]?.(k, A);
      const gloss = (col) => new THREE.MeshPhysicalMaterial({ color: col, metalness: 0.35, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.08 }), black = () => new THREE.MeshPhysicalMaterial({ color: '#15171a', metalness: 0.2, roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.2 });
      const M = { noir: black, fini: () => (c.fini === 'caisse' ? gloss(body) : c.fini === 'accent' ? gloss(accent) : black()), accent: () => gloss(accent), metal: () => std({ color: '#c9ccd2', metalness: 0.9, roughness: 0.25 }), carton: () => std({ color: '#b98d5d', roughness: 0.9 }), papier: () => std({ color: '#efe9db', roughness: 0.85 }), zeste: () => std({ color: '#F2A93B', roughness: 0.55 }), blanc: () => std({ color: '#F6E7CF', roughness: 0.7 }), pulpe: () => std({ color: '#FF6F7C', roughness: 0.25, emissive: '#5a1118', emissiveIntensity: 0.25 }) };
      for (const [n, mk] of Object.entries(M)) { if (!A[n].length) continue; const m = new THREE.Mesh(mergeGeometries(A[n].map(plain)), mk()); m.material.side = THREE.DoubleSide; m.material.name = `carro_${n}`; m.castShadow = m.receiveShadow = true; g.add(m); A[n].forEach((x) => x.dispose()); }
      if (A.signe) { const t = signTex(), m = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.15), std({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.55, roughness: 0.4 })); m.position.set(0, A.signe.y, A.signe.z); m.castShadow = true; g.add(m); }
      if (!g.parent) car.body.add(g);
    },
  };
}
