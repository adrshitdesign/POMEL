// Objets de toit : images de l'IA locale passées en 3D (public/drive/toit/*.glb : centrés, posés à y = 0, plus grande mesure = 1).
// Chargés seulement quand une voiture en porte un ; le même fichier sert à toutes.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// t : plus grande mesure (m) ; ry : demi-tours pour faire face à l'avant ; rx : penché ; dz : avance sur le toit ; dy : hauteur ; glow : lumière propre ; c : teinte
export const TOITS = {
  taxi: { t: 0.62, glow: 0.9 }, archives: { t: 0.72 }, pomelo: { t: 0.78, rx: -0.26 }, plante: { t: 0.82 }, tasse: { t: 0.66 }, imprimante: { t: 0.72, c: '#dedede' },
  gyro: { t: 0.4, glow: 1.3 }, couronne: { t: 0.66 }, cone: { t: 0.66 }, coffre: { t: 0.95, dy: -0.03 }, rampe: { t: 0.96, dz: 0.28, dy: -0.02 }, canard: { t: 0.68 },
};
const files = new Map();
const load = (id) => {
  if (!files.has(id)) files.set(id, new GLTFLoader().loadAsync(new URL(`drive/toit/${id}.glb`, document.baseURI).href).then(({ scene }) => { let m = null; scene.updateMatrixWorld(true); scene.traverse((o) => { if (o.isMesh) m ||= o; }); return m; }).catch((e) => { files.delete(id); throw e; }));
  return files.get(id);
};
// un exemplaire à poser : géométrie en nombres simples (les fichiers sont compressés) et matière à soi, images partagées
export async function roofItem(id) {
  const src = await load(id), c = TOITS[id], g = new THREE.BufferGeometry(), v = new THREE.Vector3(), A = src.geometry.attributes, n = A.position.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), nm = new THREE.Matrix3().getNormalMatrix(src.matrixWorld);
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(A.position, i).applyMatrix4(src.matrixWorld).toArray(P, i * 3); v.fromBufferAttribute(A.normal, i).applyMatrix3(nm).normalize().toArray(N, i * 3); U[i * 2] = A.uv.getX(i); U[i * 2 + 1] = A.uv.getY(i); }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(src.geometry.index.clone());
  g.scale(c.t, c.t, c.t); if (c.rx) g.rotateX(c.rx); if (c.ry) g.rotateY(c.ry * Math.PI); g.computeBoundingBox(); g.translate(0, -g.boundingBox.min.y + (c.dy || 0), c.dz || 0);
  const mat = src.material.clone(); mat.name = 'extra'; for (const k of ['map', 'normalMap', 'aoMap', 'emissiveMap']) if (mat[k]) mat[k].anisotropy = 4; if (c.glow) mat.emissiveIntensity = c.glow; if (c.c) mat.color.set(c.c);
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.name = id; return m;
}
