// Personnalisation « pièce par pièce » : formes de jantes, finition de peinture, hauteur, vitres, phares, plaque, antenne,
// objets dans l'habitacle. Rien ne change la conduite. Tout se pose sur les mesures de la voiture, ou en la sondant avec un rayon.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PLATE_STYLES, cleanPlate, drawPlate } from './plaque.js';
import { STICKER_IDS } from './stickers.js';
import { TRAILS, WINS } from './bits.js';

const HEX = /^#[0-9a-f]{6}$/i;
export const ARC = 'arc'; // arc-en-ciel : néon ou fumée qui change de couleur
export const EXTRA_IDS = {
  roues: ['cinq', 'batons', 'rayons', 'pleines', 'turbine', 'pomelo', 'pendule'], finition: ['mat', 'satin', 'metal', 'nacre', 'cameleon'], hauteur: ['bas', 'haut'],
  antenne: ['pomelo', 'fanion', 'badge', 'canard', 'ballon'], miroir: ['pomelo', 'des', 'sapin', 'badge'], tableau: ['figurine', 'mug', 'canard', 'cactus'],
  klaxon: ['canard', 'telephone', 'ascenseur', 'trompette', 'camion', 'modem'], trainee: TRAILS, victoire: WINS, stp: STICKER_IDS, stc: STICKER_IDS,
};
export const EXTRA_COLORS = ['vitres', 'phares'];
// Ce qui vient du réseau est filtré ici
export function cleanExtras(d) {
  const o = {}; for (const [k, ids] of Object.entries(EXTRA_IDS)) if (ids.includes(d?.[k])) o[k] = d[k];
  for (const k of EXTRA_COLORS) if (HEX.test(d?.[k] || '')) o[k] = d[k];
  const p = typeof d?.plaque === 'string' ? cleanPlate(d.plaque) : null; if (p) { o.plaque = p; o.pstyle = PLATE_STYLES.some((s) => s[0] === d.pstyle) ? d.pstyle : 'blanche'; }
  return o;
}
export const rainbow = (t, c) => c.setHSL((t * 0.12) % 1, 0.95, 0.6);

const V = (x, y, z) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0);
const cyl = (a, b, h, s = 16) => new THREE.CylinderGeometry(a, b, h, s), sph = (r, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b);
const at = (g, x = 0, y = 0, z = 0) => g.translate(x, y, z);
const plain = (g) => { const q = g.index ? g.toNonIndexed() : g; for (const n of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(n)) q.deleteAttribute(n); return q; };
// liste [couleur, géométrie, options] → un objet par couleur
export function build(list, g = new THREE.Group()) {
  const by = new Map(); for (const [c, geo, o = {}] of list) { const k = c + JSON.stringify(o); if (!by.has(k)) by.set(k, { c, o, l: [] }); by.get(k).l.push(plain(geo)); }
  for (const { c, o, l } of by.values()) { const m = new THREE.Mesh(mergeGeometries(l), new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.5, metalness: o.m ?? 0, emissive: o.e || '#000000', emissiveIntensity: o.ei ?? 1, side: THREE.DoubleSide })); m.castShadow = true; m.material.name = 'extra'; l.forEach((x) => x.dispose()); g.add(m); } return g;
}
const free = (g) => { g.traverse((o) => { o.geometry?.dispose(); [].concat(o.material || []).forEach((m) => { m.map?.dispose(); m.dispose(); }); }); g.removeFromParent(); };
const slice = (r, d) => { const L = [['#F2A93B', cyl(r, r, d, 28).rotateX(Math.PI / 2), { r: 0.55 }], ['#F6E7CF', at(new THREE.CircleGeometry(r * 0.93, 28), 0, 0, d / 2 + r * 0.006), { r: 0.7 }], ['#F6E7CF', at(new THREE.CircleGeometry(r * 0.93, 28).rotateY(Math.PI), 0, 0, -d / 2 - r * 0.006), { r: 0.7 }]];
  for (const s of [1, -1]) for (let i = 0; i < 9; i++) { const q = new THREE.Shape(); q.moveTo(r * 0.08, 0); q.lineTo(r * 0.82 * Math.cos(0.29), -r * 0.82 * Math.sin(0.29)); q.absarc(0, 0, r * 0.82, -0.29, 0.29, false); q.closePath(); const g = new THREE.ShapeGeometry(q, 5).rotateZ((i / 9) * Math.PI * 2); if (s < 0) g.rotateY(Math.PI); L.push(['#FF6F7C', at(g, 0, 0, s * (d / 2 + r * 0.03)), { r: 0.25, e: '#5a1118', ei: 0.3 }]); } return L; };
export const duck = (r) => [['#FFD23F', at(sph(r).scale(0.85, 0.72, 1.1), 0, r * 0.7, 0)], ['#FFD23F', at(sph(r * 0.62), 0, r * 1.62, r * 0.42)], ['#FFD23F', at(new THREE.ConeGeometry(r * 0.4, r * 0.8, 10).rotateX(-0.9), 0, r * 1.05, -r * 1.05)], ['#FF7A22', at(sph(r * 0.3, 10, 8).scale(1, 0.35, 1), 0, r * 1.5, r * 1.02)], ...[1, -1].map((s) => ['#16171B', at(sph(r * 0.1, 8, 6), s * r * 0.3, r * 1.8, r * 0.9)])];

// Jantes, dessinées à plat (z vers l'extérieur), rayon 1 = bord de la jante
const bar = (r0, r1, w0, w1, d, a, z = 0) => { const s = new THREE.Shape(); s.moveTo(-w0 / 2, r0); s.lineTo(w0 / 2, r0); s.lineTo(w1 / 2, r1); s.lineTo(-w1 / 2, r1); s.closePath(); return at(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.02, bevelSegments: 1 }), 0, 0, z - d).rotateZ(a); };
const turn = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * Math.PI * 2, i)), hub = (r, d = 0.16) => cyl(r * 0.85, r, d, 20).rotateX(Math.PI / 2);
const RIMS = {
  cinq: () => [...turn(5, (a) => ['J', bar(0.1, 0.95, 0.34, 0.2, 0.12, a)]), ['J', hub(0.2)]],
  batons: () => [...turn(10, (a) => ['J', bar(0.1, 0.95, 0.1, 0.085, 0.1, a)]), ['J', hub(0.2)]],
  rayons: () => [...turn(28, (a, i) => ['J', at(cyl(0.011, 0.011, 0.86, 5), 0, 0.53, 0).rotateX(i % 2 ? 0.07 : -0.07).rotateZ(a)]), ['J', hub(0.15, 0.3)], ['J', at(new THREE.SphereGeometry(0.1, 14, 8), 0, 0, 0.14)]],
  pleines: () => [['J', at(new THREE.LatheGeometry([[0, 0.05], [0.3, 0.05], [0.45, 0.02], [0.8, 0.04], [0.97, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 40).rotateX(Math.PI / 2), 0, 0, 0)], ...turn(8, (a) => ['#101114', at(new THREE.CircleGeometry(0.065, 14), 0, 0.64, 0.045).rotateZ(a)]), ['J', at(hub(0.16, 0.06), 0, 0, 0.06)]],
  turbine: () => [...turn(14, (a) => { const s = new THREE.Shape(); s.moveTo(0.14, -0.05); s.quadraticCurveTo(0.6, -0.02, 0.95, 0.26); s.lineTo(0.95, 0.38); s.quadraticCurveTo(0.55, 0.14, 0.14, 0.06); s.closePath(); return ['J', at(new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: false, curveSegments: 6 }), 0, 0, -0.07).rotateZ(a)]; }), ['J', hub(0.22)]],
  pomelo: () => slice(0.97, 0.08),
  pendule: () => [['#F6F3EA', at(new THREE.CircleGeometry(0.95, 36), 0, 0, 0)], ...turn(12, (a, i) => ['#16171B', at(new THREE.BoxGeometry(i % 3 ? 0.03 : 0.07, i % 3 ? 0.11 : 0.2, 0.02), 0, 0.8, 0.012).rotateZ(a)]), ['#16171B', at(new THREE.BoxGeometry(0.07, 0.5, 0.03), 0, 0.22, 0.025).rotateZ(1)], ['#16171B', at(new THREE.BoxGeometry(0.05, 0.72, 0.03), 0, 0.33, 0.045).rotateZ(-1.05)], ['#E5383B', at(new THREE.CircleGeometry(0.07, 16), 0, 0, 0.065)]],
};
const TIPS = { // bout d'antenne, posé sur (0, 0, 0)
  pomelo: () => [['#F2A93B', sph(0.085), { r: 0.55 }], ['#4C8C4A', at(cyl(0.008, 0.01, 0.03, 6), 0, 0.09, 0)], ['#5FA85B', at(sph(0.035, 10, 6).scale(1.2, 0.25, 0.7), 0.035, 0.1, 0)]],
  badge: () => [['#F4EFE6', at(new THREE.BoxGeometry(0.17, 0.23, 0.012), 0, -0.05, 0)], ['#FF7A22', at(new THREE.BoxGeometry(0.172, 0.05, 0.014), 0, 0.04, 0)], ['#5b6470', at(new THREE.BoxGeometry(0.065, 0.075, 0.015), -0.035, -0.045, 0)], ['#a9b0b8', at(new THREE.BoxGeometry(0.12, 0.012, 0.015), 0, -0.115, 0)]],
  canard: () => duck(0.075), ballon: () => [['#E5383B', at(sph(0.17, 20, 16).scale(1, 1.15, 1), 0, 0.17, 0), { r: 0.2 }], ['#E5383B', at(new THREE.ConeGeometry(0.03, 0.04, 8), 0, -0.02, 0)]],
  fanion: (c1, c2) => { const t = (w, h, y) => { const s = new THREE.Shape(); s.moveTo(0, y + h); s.lineTo(-w, y + h / 2); s.lineTo(0, y); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: false }).rotateY(-Math.PI / 2); }; return [[c1, t(0.34, 0.2, -0.2)], [c2, at(t(0.17, 0.1, -0.15), 0.004, 0, 0)], [c2, at(t(0.17, 0.1, -0.15), -0.004, 0, 0)]]; },
};
const HANG = { // sous le rétroviseur, le fil part de (0, 0, 0)
  pomelo: () => slice(0.035, 0.012).map(([c, g, o]) => [c, at(g, 0, -0.115, 0), o]),
  des: () => [0, 1].flatMap((k) => { const x = k ? 0.022 : -0.022, y = k ? -0.1 : -0.13; return [['#E5383B', at(new THREE.BoxGeometry(0.036, 0.036, 0.036).rotateY(0.5 + k), x, y, 0)], ...[-0.009, 0, 0.009].map((d) => ['#F4EFE6', at(new THREE.CircleGeometry(0.0035, 8).rotateY(Math.PI), d, d, -0.0185).rotateY(0.5 + k).translate(x, y, 0)])]; }),
  sapin: () => [0, 1, 2].map((i) => { const s = new THREE.Shape(), w = 0.02 + i * 0.008, y = -0.078 - i * 0.02; s.moveTo(0, y + 0.018); s.lineTo(w, y - 0.014); s.lineTo(-w, y - 0.014); s.closePath(); return ['#2F9E62', new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: false })]; }).concat([['#7A5230', at(new THREE.BoxGeometry(0.01, 0.014, 0.004), 0, -0.138, 0.002)]]),
  badge: () => TIPS.badge().map(([c, g, o]) => [c, at(g.scale(0.32, 0.32, 0.5), 0, -0.1, 0), o]),
};
// sur la planche de bord, posés sur y = 0, face au conducteur (-z) ; tete : ce qui hoche
const SIT = {
  figurine: () => ({ fixe: [['#2B3A55', at(cyl(0.017, 0.026, 0.05, 12), 0, 0.03, 0)], ['#16171B', at(cyl(0.03, 0.032, 0.008, 16), 0, 0.004, 0)], ['#F4EFE6', at(new THREE.BoxGeometry(0.012, 0.026, 0.004), 0, 0.042, -0.021)], ['#E5383B', at(new THREE.BoxGeometry(0.004, 0.024, 0.004), 0, 0.04, -0.0235)]], y: 0.056,
    tete: [['#F0C39A', at(sph(0.03).scale(1, 1.05, 0.95), 0, 0.028, 0), { r: 0.7 }], ['#4A3222', at(sph(0.0315, 16, 8).scale(1, 0.7, 1), 0, 0.043, 0.006), { r: 0.9 }], ...[1, -1].map((s) => ['#16171B', at(sph(0.0036, 6, 5), s * 0.011, 0.03, -0.0285)]), ['#16171B', at(new THREE.BoxGeometry(0.014, 0.0025, 0.003), 0, 0.016, -0.027)]] }),
  mug: () => ({ fixe: [['#F4EFE6', at(new THREE.CylinderGeometry(0.03, 0.028, 0.066, 24, 1, true), 0, 0.034, 0)], ['#3B2415', at(new THREE.CircleGeometry(0.029, 22).rotateX(-Math.PI / 2), 0, 0.058, 0), { r: 0.15 }], ['#F4EFE6', at(new THREE.TorusGeometry(0.017, 0.005, 8, 16), 0.034, 0.034, 0)], ['#FF6F7C', at(new THREE.CylinderGeometry(0.0304, 0.0298, 0.018, 24, 1, true), 0, 0.034, 0)]] }),
  canard: () => ({ fixe: [], y: 0, tete: duck(0.028).map(([c, g, o]) => [c, g.rotateY(Math.PI), o]) }),
  cactus: () => ({ fixe: [['#C4693C', at(cyl(0.027, 0.02, 0.036, 16), 0, 0.018, 0), { r: 0.9 }], ['#4E9A58', at(new THREE.CapsuleGeometry(0.016, 0.045, 6, 12), 0, 0.068, 0), { r: 0.8 }], ...[1, -1].map((s) => ['#4E9A58', at(new THREE.CapsuleGeometry(0.008, 0.018, 4, 8).rotateZ(s * -0.5), s * 0.022, 0.07 + s * 0.006, 0), { r: 0.8 }]), ['#FF8FB0', at(sph(0.009, 8, 6), 0, 0.108, 0)]] }),
};

const GLASS = /glass|window/i, NOT = /light|red|black/i;
const rayc = new THREE.Raycaster(), m4 = new THREE.Matrix4();
export function createExtras(car, cfg) {
  const body = car.body, parts = {}, sigs = {}; let glass = null, neonT = 0; const rimX = new Map(); let noPlate = null;
  // premier point touché sur la carrosserie, dans le repère de la caisse
  const hit = (o, d, far = 3) => { body.updateWorldMatrix(true, true); const inv = m4.copy(body.matrixWorld).invert(); rayc.set(o.clone().applyMatrix4(body.matrixWorld), d.clone().transformDirection(body.matrixWorld)); rayc.far = far; const q = rayc.intersectObject(car.model, true).find((h) => h.object.visible && !GLASS.test([].concat(h.object.material).map((m) => m.name).join()) && !/^glass/i.test(h.object.name)); return q ? q.point.clone().applyMatrix4(inv) : null; };
  const put = (k, sig, make) => { if (sigs[k] === sig) return; sigs[k] = sig; if (parts[k]) { [].concat(parts[k].all || parts[k].g).forEach(free); delete parts[k]; } if (sig) parts[k] = make(); };
  const spring = () => ({ a: 0, b: 0, va: 0, vb: 0 }), swing = (s, dt, ax, az, k, c) => { for (let n = 0; n < 2; n++) { const h = dt / 2; s.va += (-k * s.a - c * s.va + az) * h; s.vb += (-k * s.b - c * s.vb + ax) * h; s.a = Math.max(-0.9, Math.min(0.9, s.a + s.va * h)); s.b = Math.max(-0.9, Math.min(0.9, s.b + s.vb * h)); } };
  const plate = (text, style) => {
    const P = cfg.plaque || {}, out = [];
    for (const d of [1, -1]) {
      const q = d > 0 ? cfg.kit.nez : cfg.kit.cul, y = (d > 0 ? P.av : P.ar) ?? q.y + 0.2, zOf = (dy) => { let m = 0; for (const x of [-0.2, 0, 0.2]) { const h = hit(V(x, y + dy, d * (car.dims.z / 2 + 0.6)), V(0, 0, -d), 1.6); if (h) m = Math.max(m, d * h.z); } return m; }, lo = zOf(-0.045), hi = zOf(0.045);
      const t = new THREE.CanvasTexture(drawPlate(text, style)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      const dark = new THREE.MeshStandardMaterial({ color: '#16171B', roughness: 0.5 }), m = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.118, 0.012), dark), f = new THREE.Mesh(new THREE.PlaneGeometry(0.49, 0.108), new THREE.MeshStandardMaterial({ map: t, roughness: 0.4, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.12 }));
      f.position.z = 0.0075; m.add(b, f); m.position.set(0, y, d * (Math.max(lo, hi, 0.5) + 0.012)); m.rotation.order = 'YXZ'; m.rotation.y = d > 0 ? 0 : Math.PI; m.rotation.x = Math.max(-0.35, Math.min(0.35, lo && hi ? -Math.atan2(lo - hi, 0.09) * 0.8 : 0)); body.add(m); out.push(m);
    }
    return { all: out };
  };
  const wheels = (id, col) => {
    const all = [], r = car.radius * 0.72;
    for (const w of car.wheels) if (!rimX.has(w)) { const v = V(0, 0, 0); let far = 0; // flanc du pneu, roue par roue
      w.spin.updateWorldMatrix(true, true); const inv = w.spin.matrixWorld.clone().invert(), s = Math.sign(w.steer.position.x); w.spin.traverse((o) => { if (!o.isMesh) return; m4.multiplyMatrices(inv, o.matrixWorld); const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m4); const q = Math.hypot(v.y, v.z) / car.radius; if (q > 0.72 && q < 0.95) far = Math.max(far, v.x * s); } }); rimX.set(w, far); }
    for (const w of car.wheels) {
      const s = Math.sign(w.steer.position.x) || 1, L = RIMS[id]().map(([c, g, o]) => (c === 'J' ? [col, g, { m: 0.75, r: 0.28 }] : [c, g, o || {}]));
      L.push([col, new THREE.TorusGeometry(0.965, 0.045, 8, 44), { m: 0.75, r: 0.28 }], ['#0E0F12', at(new THREE.CircleGeometry(1, 36), 0, 0, -0.24), { r: 0.95 }], ['#0E0F12', new THREE.CylinderGeometry(1, 1, 0.26, 36, 1, true).rotateX(Math.PI / 2).translate(0, 0, -0.12), { r: 0.95 }]);
      const g = build(L); g.scale.setScalar(r); g.rotation.y = s * Math.PI / 2; g.position.x = s * (rimX.get(w) - 0.012); g.traverse((o) => { o.castShadow = false; }); w.spin.add(g); all.push(g);
    }
    return { all };
  };
  const antenna = (id, c1, c2) => {
    const t = cfg.kit.toit, x = -0.36, z = t.z - 0.3, y = (hit(V(x, t.y + 0.5, z), V(0, -1, 0), 1)?.y ?? t.y) - 0.005, H = 0.52, g = new THREE.Group(), bend = new THREE.Group(), tip = build(TIPS[id](c1, c2));
    g.position.set(x, y, z); g.rotation.x = -0.28; build([['#16171B', at(cyl(0.022, 0.03, 0.04, 12), 0, 0.015, 0)]], g); g.add(bend); build([['#2A2D33', at(cyl(0.0045, 0.007, H, 6), 0, H / 2, 0)]], bend); tip.position.y = H + (id === 'badge' ? 0.03 : id === 'pomelo' ? 0.06 : 0); tip.rotation.x = 0.28; bend.add(tip); body.add(g); return { g, bend, tip, s: spring() };
  };
  const spot = () => cfg.pov?.eye || [0.35, 1.1, 0];
  const hang = (id) => { const e = spot(), g = new THREE.Group(), [x, y, z] = cfg.pov?.pend || [e[0] ? 0 : 0.3, e[1] + 0.13, e[2] + 0.5]; g.position.set(x, y, z); g.add(build([['#16171B', at(cyl(0.0012, 0.0012, 0.085, 5), 0, -0.042, 0)], ...HANG[id]()])); g.traverse((o) => { o.castShadow = false; }); body.add(g); return { g, s: spring() }; };
  const seat = (id) => {
    const e = spot(), w = cfg.pov?.wheel?.at || [0.35, 0.9, 0.5], [x, z] = cfg.pov?.pose || [e[0] ? -Math.sign(e[0]) * 0.12 : 0.34, w[2] + 0.32], q = SIT[id](), g = new THREE.Group(), y = hit(V(x, e[1] + 0.02, z), V(0, -1, 0), 0.6)?.y ?? w[1] + 0.02;
    g.position.set(x, y, z); g.rotation.y = Math.atan2(x - e[0], z - e[2]); if (q.fixe.length) build(q.fixe, g); let head = null; if (q.tete) { head = build(q.tete); head.position.y = q.y; g.add(head); } g.traverse((o) => { o.castShadow = false; }); g.scale.setScalar(1.25); body.add(g); return { g, head, s: spring() };
  };
  const lamps = (col) => { const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), r = q.createRadialGradient(32, 32, 0, 32, 32, 32); [[0, 1], [0.1, 0.8], [0.25, 0.34], [0.5, 0.1], [1, 0]].forEach(([k, a]) => r.addColorStop(k, `rgba(255,255,255,${a})`)); q.fillStyle = r; q.fillRect(0, 0, 64, 64);
    const m = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: new THREE.Color(col).multiplyScalar(2.4), transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), h = car.lamp, x = h.x - 0.1, z = hit(V(x, h.y, h.z + 0.6), V(0, 0, -1), 1.6)?.z ?? h.z - 0.1; // au milieu de l'optique, juste devant la carrosserie
    car.halos = [1, -1].map((s) => { const p = new THREE.Sprite(m); p.position.set(s * x, h.y, z + 0.05); p.scale.setScalar(0.8); body.add(p); return p; }); return { all: car.halos }; };
  const tint = (col) => {
    if (!glass) { if (!col) return; glass = []; car.model.traverse((o) => { if (!o.isMesh || Array.isArray(o.material)) return; const n = o.material.name || ''; if ((GLASS.test(n) && !NOT.test(n)) || /^glass/i.test(o.name)) glass.push([o, o.material]); }); }
    const dark = col && new THREE.Color(col).getHSL({}).l < 0.2, m = col ? new THREE.MeshPhysicalMaterial({ name: 'glass', color: col, transparent: true, opacity: dark ? 0.86 : 0.62, roughness: 0.04, metalness: dark ? 0.3 : 0.5, envMapIntensity: 1.4, side: THREE.DoubleSide }) : null; for (const [o, was] of glass) { if (o.material !== was) o.material.dispose(); o.material = m || was; }
  };
  return {
    // d : réglages nettoyés (cleanExtras) ; c1, c2 : couleurs du fanion ; jantes : couleur
    set(d, { c1, c2, jantes }) {
      if (!cfg?.kit) return; body.position.y = d.hauteur === 'bas' ? -0.045 : d.hauteur === 'haut' ? 0.1 : 0;
      if (!noPlate) { noPlate = []; car.model.traverse((o) => { if (o.isMesh && /number ?plate/i.test(o.name) && o.visible) noPlate.push(o); }); } noPlate.forEach((o) => { o.visible = !d.plaque; }); // plaque du modèle
      put('plaque', d.plaque ? `${d.plaque}|${d.pstyle}` : '', () => plate(d.plaque, d.pstyle));
      put('roues', d.roues ? `${d.roues}|${jantes}` : '', () => wheels(d.roues, jantes || '#C4C8CF'));
      put('antenne', d.antenne ? `${d.antenne}|${d.antenne === 'fanion' ? c1 + c2 : ''}` : '', () => antenna(d.antenne, c1, c2));
      put('miroir', d.miroir || '', () => hang(d.miroir)); put('tableau', d.tableau || '', () => seat(d.tableau));
      put('phares', d.phares || '', () => lamps(d.phares)); if (sigs.vitres !== (d.vitres || '')) { sigs.vitres = d.vitres || ''; tint(d.vitres); }
      if (car.beam) car.beam.color.set(d.phares || 0xfff2d8);
    },
    // ax : accélération sur le côté, az : vers l'avant (m/s²)
    update(dt, ax = 0, az = 0, t = (neonT += dt)) {
      if (!(dt > 0)) return; const jig = Math.sin(t * 9) * 0.6;
      const a = parts.antenne; if (a) { swing(a.s, dt, ax * 1.6, -az * 1.6 - 0.02 * jig, 70, 3.2); a.bend.rotation.set(a.s.a, 0, a.s.b); a.tip.rotation.z = -a.s.b * 0.6; }
      const h = parts.miroir; if (h) { swing(h.s, dt, ax * 5, az * 5, 90, 2.2); h.g.rotation.set(h.s.a, 0, h.s.b); }
      const q = parts.tableau; if (q?.head) { swing(q.s, dt, ax * 6, -az * 7 + jig * 2, 150, 4); q.head.rotation.set(q.s.a, 0, q.s.b); }
    },
  };
}
