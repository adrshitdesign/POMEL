// Voitures légères (public/drive/leger/, 4 000 à 12 000 triangles) pour en montrer beaucoup : Brigade, adversaires.
// mergeCar : toutes les pièces d'une voiture chargée réunies par matière, dans son repère (une dizaine d'objets au lieu de cent).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export function mergeCar(car) {
  car.root.updateMatrixWorld(true);
  const inv = car.root.matrixWorld.clone().invert(), by = new Map(), m4 = new THREE.Matrix4();
  car.root.traverse((o) => {
    if (!o.isMesh || !o.visible || Array.isArray(o.material) || !o.geometry.attributes.position) return;
    for (let p = o.parent; p; p = p.parent) if (!p.visible) return;
    const g = new THREE.BufferGeometry(), src = o.geometry, n = src.attributes.position.count;
    m4.multiplyMatrices(inv, o.matrixWorld);
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
    for (let i = 0; i < n; i++) g.attributes.position.setXYZ(i, src.attributes.position.getX(i), src.attributes.position.getY(i), src.attributes.position.getZ(i));
    const nor = new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3), uv = new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2);
    if (src.attributes.normal) for (let i = 0; i < n; i++) nor.setXYZ(i, src.attributes.normal.getX(i), src.attributes.normal.getY(i), src.attributes.normal.getZ(i));
    if (src.attributes.uv) for (let i = 0; i < n; i++) uv.setXY(i, src.attributes.uv.getX(i), src.attributes.uv.getY(i));
    g.setAttribute('normal', nor); g.setAttribute('uv', uv);
    for (const k of ['aCar', 'aRim']) if (src.attributes[k]) g.setAttribute(k, src.attributes[k].clone());
    let idx = src.index ? Array.from(src.index.array) : Array.from({ length: n }, (_, i) => i);
    if (m4.determinant() < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; } // pièce en miroir : faces retournées
    g.setIndex(idx); g.applyMatrix4(m4);
    const k = `${o.material.uuid}|${Object.keys(g.attributes).join()}`;
    if (!by.has(k)) by.set(k, { material: o.material, list: [] });
    by.get(k).list.push(g);
  });
  return [...by.values()].map(({ material, list }) => { const geometry = mergeGeometries(list); list.forEach((g) => g.dispose()); if (material.vertexColors) material.vertexColors = false; return { geometry, material }; }).filter((x) => x.geometry);
}
