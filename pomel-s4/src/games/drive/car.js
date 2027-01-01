// Chargement et préparation d'une voiture : orientation (avant vers +Z), échelle réelle,
// roues détectées automatiquement (pivots de braquage et de rotation), logos masqués,
// carrosserie vernie (reflets façon jeu de course).
import * as THREE from 'three';

const WHEEL = /tire|tyre|rubber|rim|disk|disc|wheel|rotor|_WH_/i;
const FRONT = /head ?light|headlamp|light_f|flights|glass_headlights/i;
const LOGO = /logo|badge|emblem|nameplate|punch_eff_num|f_focus_3_56kjnytfgng/i;
// pièces techniques de certains modèles (ombres précalculées, plaques de mélange de textures) : retirées,
// sinon elles faussent la taille de la voiture (elle flottait et se décalait)
const JUNK = /TexBlendObj|car_shadow|shadow_gnd|^shadow/i;
const names = (o) => { const out = []; let p = o; while (p) { if (p.name) out.push(p.name); p = p.parent; } return out.join(' '); };
const matName = (o) => [].concat(o.material || []).map((m) => m?.name || '').join(' ');

// Roues fusionnées en une seule pièce (les 4 d'un coup) : on la coupe en 4 selon le coin de chaque triangle
function splitWheels(root, o) {
  const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert().multiply(o.matrixWorld);
  const pos = g.attributes.position, v = new THREE.Vector3(), quads = [[], [], [], []];
  for (let t = 0; t < pos.count; t += 3) {
    let x = 0, z = 0;
    for (let k = 0; k < 3; k++) { v.fromBufferAttribute(pos, t + k).applyMatrix4(toRoot); x += v.x; z += v.z; }
    quads[(z > 0 ? 0 : 2) + (x > 0 ? 0 : 1)].push(t);
  }
  const parts = quads.filter((q) => q.length).map((tris) => {
    const ng = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(g.attributes)) {
      const arr = new a.array.constructor(tris.length * 3 * a.itemSize);
      tris.forEach((t, i) => { for (let k = 0; k < 3 * a.itemSize; k++) arr[i * 3 * a.itemSize + k] = a.array[t * a.itemSize + k]; });
      ng.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize, a.normalized));
    }
    const m = new THREE.Mesh(ng, o.material); m.name = o.name; m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale);
    return m;
  });
  const parent = o.parent; parts.forEach((m) => parent.add(m)); parent.remove(o);
  return parts;
}

// Peinture vernie : base métallisée + couche de vernis (reflets nets de l'environnement)
function lacquer(m) {
  const p = new THREE.MeshPhysicalMaterial();
  for (const k of ['name', 'map', 'normalMap', 'normalScale', 'aoMap', 'aoMapIntensity', 'roughnessMap', 'metalnessMap', 'emissive', 'emissiveMap', 'emissiveIntensity', 'side', 'transparent', 'opacity', 'alphaTest', 'vertexColors']) if (m[k] !== undefined && p[k] !== undefined) p[k] = m[k]?.clone && !m[k].isTexture ? m[k].clone() : m[k];
  p.color.copy(m.color);
  p.metalness = Math.max(0.35, m.metalness ?? 0); p.roughness = Math.min(0.42, m.roughness ?? 0.4);
  p.clearcoat = 1; p.clearcoatRoughness = 0.06; p.envMapIntensity = 1.15;
  return p;
}

export async function loadCar(loader, cfg, url) {
  const gltf = await loader.loadAsync(url);
  const model = gltf.scene;
  const junk = [];
  model.traverse((o) => { if (o.isMesh && (JUNK.test(o.name) || JUNK.test(matName(o)))) junk.push(o); });
  junk.forEach((o) => o.removeFromParent());
  model.traverse((o) => { if (o.isMesh && (LOGO.test(matName(o)) || LOGO.test(o.name))) o.visible = false; });
  model.updateMatrixWorld(true);
  const holder = new THREE.Group(); holder.add(model);
  const visibleBox = (obj) => { const b = new THREE.Box3(); obj.updateMatrixWorld(true); obj.traverse((o) => { if (o.isMesh && o.visible) b.union(new THREE.Box3().setFromObject(o)); }); return b; };
  const box = visibleBox(model), size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
  // Avant = côté des phares (sinon : on garde l'orientation du modèle)
  const fronts = new THREE.Box3(); let nf = 0;
  model.traverse((o) => { if (o.isMesh && (FRONT.test(matName(o)) || FRONT.test(names(o)))) { fronts.union(new THREE.Box3().setFromObject(o)); nf++; } });
  const f = nf ? fronts.getCenter(new THREE.Vector3()).sub(ctr) : new THREE.Vector3(0, 0, 1);
  if (size.x > size.z) holder.rotation.y = f.x > 0 ? -Math.PI / 2 : Math.PI / 2;
  else holder.rotation.y = f.z >= 0 ? 0 : Math.PI;
  if (cfg.flip) holder.rotation.y += Math.PI;
  const s2 = visibleBox(holder).getSize(new THREE.Vector3());
  holder.scale.setScalar(cfg.length / s2.z);
  const b3 = visibleBox(holder), c3 = b3.getCenter(new THREE.Vector3());
  holder.position.set(-c3.x, -b3.min.y, -c3.z);
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body); body.add(holder); root.updateMatrixWorld(true);
  const dims = visibleBox(body).getSize(new THREE.Vector3());
  // Matériaux : ombres, vitres teintées, peinture repérée et vernie
  const paints = [], swap = new Map();
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    const list = [].concat(o.material);
    list.forEach((m, k) => {
      if (!m) return;
      if (/glass|window/i.test(m.name) && !/light/i.test(m.name)) { m.transparent = true; m.opacity = Math.min(m.opacity ?? 1, 0.45); m.roughness = 0.05; m.metalness = 0.2; }
      // peinture : seulement la carrosserie (pas le pilote, les vitres ni les roues qui partagent parfois la même texture)
      if (!cfg.paint?.test(m.name) || cfg.noPaint?.test(o.name) || WHEEL.test(o.name)) return;
      if (!swap.has(m)) { const p = lacquer(m); swap.set(m, p); paints.push(p); }
      list[k] = swap.get(m);
    });
    o.material = Array.isArray(o.material) ? list : list[0];
  });
  if (cfg.gold) paints.forEach((m) => m.color.set(cfg.gold)); // couleur d'origine choisie ici plutôt que dans le modèle
  // place des phares (halos de couleur) : au bout de la voiture, à hauteur des optiques du modèle
  const lb = new THREE.Box3(); model.traverse((o) => { if (o.isMesh && o.visible && (FRONT.test(matName(o)) || FRONT.test(names(o)))) { const q = new THREE.Box3().setFromObject(o); if (q.max.z > dims.z * 0.3) lb.union(q); } });
  const lamp = lb.isEmpty() ? { x: dims.x * 0.36, y: dims.y * 0.45, z: dims.z / 2 } : { x: Math.max(0.35, lb.max.x - 0.2), y: (lb.min.y + lb.max.y) / 2, z: Math.min(dims.z / 2 + 0.05, lb.max.z + 0.02) };
  // Roues : pièces « pneu / jante / disque » près des 4 coins, sous la mi-hauteur
  const wheelMeshes = [];
  model.traverse((o) => { if (o.isMesh && (WHEEL.test(matName(o)) || WHEEL.test(names(o)))) wheelMeshes.push(o); });
  const parts = [];
  for (const o of wheelMeshes) {
    const b = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
    // plus long que la moitié de la voiture : les 4 roues sont fusionnées
    if (Math.max(b.x, b.z) > cfg.length * 0.5) parts.push(...splitWheels(root, o)); else parts.push(o);
  }
  root.updateMatrixWorld(true);
  const groups = [[], [], [], []];
  for (const o of parts) {
    const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
    root.worldToLocal(c);
    if (c.y > dims.y * 0.45 || Math.abs(c.z) < cfg.length * 0.2 || Math.abs(c.x) < dims.x * 0.18) continue; // volant, intérieur
    groups[(c.z > 0 ? 0 : 2) + (c.x > 0 ? 0 : 1)].push(o);
  }
  const wheels = [];
  let radius = 0.32;
  for (let i = 0; i < 4; i++) {
    if (!groups[i].length) continue;
    // l'axe est celui du pneu (la plus grande pièce) ; ce qui n'est pas centré dessus (étrier, biellette) ne tourne pas avec la roue
    const bx = groups[i].map((o) => new THREE.Box3().setFromObject(o)), hs = bx.map((b) => b.max.y - b.min.y), wb = bx[hs.indexOf(Math.max(...hs))].clone(), mid = wb.getCenter(new THREE.Vector3());
    groups[i] = groups[i].filter((o, k) => { const c = bx[k].getCenter(new THREE.Vector3()); return Math.hypot(c.y - mid.y, c.z - mid.z) < 0.06; });
    const wc = wb.getCenter(new THREE.Vector3()), ws = wb.getSize(new THREE.Vector3());
    radius = Math.max(0.2, Math.min(0.45, ws.y / 2));
    root.worldToLocal(wc);
    const steer = new THREE.Group(), spin = new THREE.Group();
    steer.position.copy(wc); root.add(steer); steer.add(spin);
    groups[i].forEach((o) => spin.attach(o));
    wheels.push({ steer, spin, front: i < 2 });
  }
  return { root, body, model, wheels, radius, paints, dims, cfg, lamp, num: cfg.num, defaultColors: paints.map((m) => m.color.clone()) };
}

// Fantôme : copie translucide, sans ombres
export function ghostOf(car) {
  const g = car.root.clone(true);
  const mat = new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.28, depthWrite: false });
  const drop = [];
  g.traverse((o) => { if (o.isMesh) { o.material = mat; o.castShadow = false; o.receiveShadow = false; } if (o.isSprite || o.isLight || o.userData.decal) drop.push(o); });
  drop.forEach((o) => o.removeFromParent()); // feux et phares : pas sur le fantôme
  g.userData.mat = mat;
  return g;
}
