// Autocollants collés sur la voiture : on projette l'image sur les triangles de la carrosserie (peinture, vitres, pare-chocs),
// découpés au bord de l'image. Marche sur tous les modèles, aucune texture de voiture modifiée.
import * as THREE from 'three';
import { BOTH, FLIP, STICKERS, stickerUrl } from './stickers.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), surfs = new WeakMap(), texs = new Map();
const tex = (id) => { if (!texs.has(id)) { const t = new THREE.TextureLoader().load(stickerUrl(id)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; texs.set(id, t); } return texs.get(id); };

// Tous les triangles de la caisse, dans son repère : positions, normales (9 nombres par triangle)
function surface(car) {
  if (surfs.has(car)) return surfs.get(car);
  car.root.updateMatrixWorld(true);
  const inv = car.body.matrixWorld.clone().invert(), m = new THREE.Matrix4(), nm = new THREE.Matrix3(), list = []; let n = 0;
  car.model.traverse((o) => { if (!o.isMesh || !o.geometry.attributes.position) return; for (let p = o; p && p !== car.model.parent; p = p.parent) if (!p.visible) return; list.push(o); n += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; });
  const P = new Float32Array(n * 9), N = new Float32Array(n * 9), a = [V(), V(), V()], b = [V(), V(), V()], e1 = V(), e2 = V(), f = V(); let k = 0;
  for (const o of list) {
    const g = o.geometry, pos = g.attributes.position, nor = g.attributes.normal, idx = g.index, c = (idx?.count ?? pos.count) / 3; m.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(m);
    for (let t = 0; t < c; t++) {
      for (let i = 0; i < 3; i++) { const q = idx ? idx.getX(t * 3 + i) : t * 3 + i; a[i].fromBufferAttribute(pos, q).applyMatrix4(m); if (nor) b[i].fromBufferAttribute(nor, q).applyMatrix3(nm).normalize(); }
      f.crossVectors(e1.subVectors(a[1], a[0]), e2.subVectors(a[2], a[0])); if (f.lengthSq() < 1e-14) continue; f.normalize();
      let s = [0, 1, 2]; if (!nor) b.forEach((v) => v.copy(f)); else if (f.dot(b[0]) + f.dot(b[1]) + f.dot(b[2]) < 0) s = [0, 2, 1]; // face à l'envers : on suit les normales du modèle
      s.forEach((i, j) => { a[i].toArray(P, k * 9 + j * 3); b[i].toArray(N, k * 9 + j * 3); }); k++;
    }
  }
  const S = { P: P.subarray(0, k * 9), N: N.subarray(0, k * 9), n: k }; surfs.set(car, S); return S;
}
// Premier point de la caisse touché par un rayon (repère de la caisse) : { p, n } ou null
function cast({ P, n }, o, d, far = 1e3) {
  let best = far, hit = -1;
  for (let t = 0, i = 0; t < n; t++, i += 9) {
    const ax = P[i], ay = P[i + 1], az = P[i + 2], ux = P[i + 3] - ax, uy = P[i + 4] - ay, uz = P[i + 5] - az, vx = P[i + 6] - ax, vy = P[i + 7] - ay, vz = P[i + 8] - az;
    const hx = d.y * vz - d.z * vy, hy = d.z * vx - d.x * vz, hz = d.x * vy - d.y * vx, det = ux * hx + uy * hy + uz * hz; if (det < 1e-10) continue; // faces vues de dos ignorées
    const sx = o.x - ax, sy = o.y - ay, sz = o.z - az, u = (sx * hx + sy * hy + sz * hz) / det; if (u < 0 || u > 1) continue;
    const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (d.x * qx + d.y * qy + d.z * qz) / det; if (v < 0 || u + v > 1) continue;
    const w = (vx * qx + vy * qy + vz * qz) / det; if (w > 0 && w < best) { best = w; hit = i; }
  }
  if (hit < 0) return null;
  const e1 = V(P[hit + 3] - P[hit], P[hit + 4] - P[hit + 1], P[hit + 5] - P[hit + 2]), e2 = V(P[hit + 6] - P[hit], P[hit + 7] - P[hit + 1], P[hit + 8] - P[hit + 2]);
  return { p: o.clone().addScaledVector(d, best), n: e1.cross(e2).normalize() };
}
// Direction moyenne de la tôle autour d'un point : l'image reste stable sur les arêtes et les poignées
function facing({ P, n }, p, n0, r) {
  const s = V(), e1 = V(), e2 = V(), r2 = r * r;
  for (let t = 0, i = 0; t < n; t++, i += 9) {
    const x = (P[i] + P[i + 3] + P[i + 6]) / 3 - p.x, y = (P[i + 1] + P[i + 4] + P[i + 7]) / 3 - p.y, z = (P[i + 2] + P[i + 5] + P[i + 8]) / 3 - p.z; if (x * x + y * y + z * z > r2) continue;
    e1.set(P[i + 3] - P[i], P[i + 4] - P[i + 1], P[i + 5] - P[i + 2]).cross(e2.set(P[i + 6] - P[i], P[i + 7] - P[i + 1], P[i + 8] - P[i + 2])); const l = e1.length(), c = e1.dot(n0) / (l || 1); if (c > 0.5) s.addScaledVector(e1, c);
  }
  return s.addScaledVector(n0, 1e-5).normalize();
}
// Repère de l'image : z vers l'extérieur, y vers le haut (sur le capot et le toit : lisible de devant ; sur le coffre : lisible de derrière)
function basis(nz, rot, z) {
  const y = V(0, 1, 0).addScaledVector(nz, -nz.y); if (y.length() < 0.3) y.set(0, 0, z < 0 ? 1 : -1).addScaledVector(nz, -nz.z * (z < 0 ? 1 : -1)); y.normalize();
  const x = V().crossVectors(y, nz), c = Math.cos(rot), s = Math.sin(rot); return { x: x.clone().multiplyScalar(c).addScaledVector(y, s), y: y.multiplyScalar(c).addScaledVector(x, -s), z: nz };
}
const sizeOf = (id, s) => { const q = Math.sqrt(STICKERS[id].r); return [s * q, s / q]; };
// Où est posé un autocollant ; side −1 : son double de l'autre côté
function frame(car, S, [id, x, y, z, nx, ny, nz, size, rot], side = 1) {
  const D = car.dims, n0 = V(nx * side, ny, nz).normalize(), p = V(x * D.x * side, y * D.y, z * D.z), h = cast(S, p.clone().addScaledVector(n0, 0.4), n0.clone().negate(), 0.9), c = h?.p || p, [w, ht] = sizeOf(id, size);
  return { c, w, h: ht, ...basis(facing(S, c, h && h.n.dot(n0) > 0.3 ? h.n : n0, Math.max(0.09, Math.min(w, ht) * 0.5)), rot * side, c.z) };
}
function geometry(S, F, flip, lift) {
  const { P, N, n } = S, { c, x, y, z, w, h } = F, R = Math.hypot(w, h) / 2 + 0.15, deep = 0.08 + 0.3 * Math.max(w, h), G = 72, map = new Float32Array(G * G).fill(-9), cand = [], q = new Float32Array(9);
  const cell = (u, v) => { const i = Math.floor((u / w + 0.5) * G), j = Math.floor((v / h + 0.5) * G); return i < 0 || j < 0 || i >= G || j >= G ? -1 : j * G + i; };
  for (let t = 0, i = 0; t < n; t++, i += 9) {
    let out = 0; for (let k = 0; k < 9 && !out; k++) { const m = k % 3, o = m === 0 ? c.x : m === 1 ? c.y : c.z; if (k < 3) { const a = P[i + m] - o, b = P[i + 3 + m] - o, d = P[i + 6 + m] - o; if ((a > R && b > R && d > R) || (a < -R && b < -R && d < -R)) out = 1; } } if (out) continue;
    for (let k = 0; k < 3; k++) { const X = P[i + k * 3] - c.x, Y = P[i + k * 3 + 1] - c.y, Z = P[i + k * 3 + 2] - c.z; q[k * 3] = X * x.x + Y * x.y + Z * x.z; q[k * 3 + 1] = X * y.x + Y * y.y + Z * y.z; q[k * 3 + 2] = X * z.x + Y * z.y + Z * z.z; }
    const W = w / 2, H = h / 2; if ((q[0] > W && q[3] > W && q[6] > W) || (q[0] < -W && q[3] < -W && q[6] < -W) || (q[1] > H && q[4] > H && q[7] > H) || (q[1] < -H && q[4] < -H && q[7] < -H)) continue;
    const zc = (q[2] + q[5] + q[8]) / 3; if (zc < -deep || zc > 0.13) continue;
    const ux = q[3] - q[0], uy = q[4] - q[1], uz = q[5] - q[2], vx = q[6] - q[0], vy = q[7] - q[1], vz = q[8] - q[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; if (nz < 0.22 * Math.hypot(nx, ny, nz)) continue;
    cand.push({ i, q: q.slice(), zc }); // hauteur la plus haute de chaque case : ce qui est dessous (sièges, doublures de porte) ne reçoit rien
    const st = Math.min(40, Math.ceil(Math.max(Math.hypot(ux / w, uy / h), Math.hypot(vx / w, vy / h)) * G * 1.2) + 1);
    for (let a = 0; a <= st; a++) for (let b = 0; a + b <= st; b++) { const s = a / st, r = b / st, k = cell(q[0] + ux * s + vx * r, q[1] + uy * s + vy * r); if (k >= 0) { const d = q[2] + uz * s + vz * r; if (d > map[k]) map[k] = d; } }
  }
  const pos = [], nor = [], uv = [], o = V(), m = V();
  for (const { i, q: Q } of cand) {
    let seen = false; for (const [a, b, d] of [[1 / 3, 1 / 3, 1 / 3], [0.8, 0.1, 0.1], [0.1, 0.8, 0.1], [0.1, 0.1, 0.8]]) { const k = cell(Q[0] * a + Q[3] * b + Q[6] * d, Q[1] * a + Q[4] * b + Q[7] * d); if (k >= 0 && Q[2] * a + Q[5] * b + Q[8] * d > map[k] - 0.035) { seen = true; break; } if (k < 0 && a === 1 / 3) seen = true; } if (!seen) continue;
    let poly = [0, 1, 2].map((k) => [Q[k * 3], Q[k * 3 + 1], P[i + k * 3], P[i + k * 3 + 1], P[i + k * 3 + 2], N[i + k * 3], N[i + k * 3 + 1], N[i + k * 3 + 2]]);
    for (const [ax, s, lim] of [[0, 1, w / 2], [0, -1, w / 2], [1, 1, h / 2], [1, -1, h / 2]]) { // découpe au bord de l'image
      const out = []; for (let k = 0; k < poly.length; k++) { const a = poly[k], b = poly[(k + 1) % poly.length], da = lim - a[ax] * s, db = lim - b[ax] * s; if (da >= 0) out.push(a); if (da * db < 0) { const t = da / (da - db); out.push(a.map((v, j) => v + (b[j] - v) * t)); } } poly = out; if (poly.length < 3) break;
    }
    for (let k = 1; k < poly.length - 1; k++) for (const v of [poly[0], poly[k], poly[k + 1]]) { m.set(v[5], v[6], v[7]).normalize(); o.set(v[2], v[3], v[4]).addScaledVector(m, lift); pos.push(o.x, o.y, o.z); nor.push(m.x, m.y, m.z); const u = v[0] / w + 0.5; uv.push(flip ? 1 - u : u, v[1] / h + 0.5); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}

export function createDecals(car) {
  const g = new THREE.Group(), made = new Map(); g.name = 'autocollants'; let box = null;
  const drop = (k) => { for (const m of made.get(k).meshes) { m.geometry.dispose(); m.material.dispose(); m.removeFromParent(); } made.delete(k); };
  return {
    // list : autocollants (stickers.js), le dernier par-dessus ; sel : celui qu'on règle au garage (un cadre l'entoure)
    set(l = [], sel = -1) {
      if (!l.length && !made.size) return; if (!g.parent) car.body.add(g);
      const S = surface(car), keep = new Set();
      l.forEach((s, i) => {
        const k = `${i}|${s.join()}`; keep.add(k); if (made.has(k)) return; const frames = [frame(car, S, s)]; if (s[9] & BOTH) frames.push(frame(car, S, s, -1));
        const meshes = frames.map((F, j) => {
          const flip = !!(s[9] & FLIP) !== (j === 1 && !!STICKERS[s[0]].flip), m = new THREE.Mesh(geometry(S, F, flip, 0.0025 + i * 0.0012 + j * 0.0005), new THREE.MeshStandardMaterial({ map: tex(s[0]), transparent: true, depthWrite: false, roughness: 0.36, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 - i * 2 }));
          m.receiveShadow = true; m.renderOrder = m.material.userData.order = 2 + i * 0.01; m.userData.decal = true; m.material.name = 'extra'; g.add(m); return m;
        });
        made.set(k, { meshes, frames, F: frames[0], i });
      });
      for (const k of [...made.keys()]) if (!keep.has(k)) drop(k);
      const on = [...made.values()].find((m) => m.i === sel); if (!on) { if (box) box.visible = false; return; }
      if (!box) { const e = 0.5, c = 0.16, L = []; for (const sx of [1, -1]) for (const sy of [1, -1]) L.push([sx * e, sy * e], [sx * (e - c), sy * e], [sx * e, sy * e], [sx * e, sy * (e - c)]); box = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(L.map(([x, y]) => V(x, y, 0))), new THREE.LineBasicMaterial({ color: '#F5CF4A', depthTest: false, transparent: true, toneMapped: false, fog: false })); box.renderOrder = 9; box.userData.decal = true; g.add(box); }
      const { F } = on; box.visible = true; box.matrixAutoUpdate = false; box.matrix.makeBasis(F.x, F.y, F.z).scale(V(F.w + 0.05, F.h + 0.05, 1)).setPosition(F.c.clone().addScaledVector(F.z, 0.03));
    },
    // rayon (repère du monde) → où il touche la caisse : { at: [x, y, z, nx, ny, nz], on: numéro de l'autocollant à cet endroit ou −1, side: −1 sur son double }
    pick(ray) {
      const inv = car.body.matrixWorld.clone().invert(), o = ray.origin.clone().applyMatrix4(inv), d = ray.direction.clone().transformDirection(inv), S = surface(car), h = cast(S, o, d); if (!h) return null;
      const D = car.dims, n = facing(S, h.p, h.n, 0.08); let on = -1, side = 1;
      for (const { frames, i } of made.values()) for (const [j, F] of frames.entries()) { const q = h.p.clone().sub(F.c); if (i > on && Math.abs(q.dot(F.x)) < F.w / 2 && Math.abs(q.dot(F.y)) < F.h / 2 && Math.abs(q.dot(F.z)) < 0.4 && h.n.dot(F.z) > 0.2) { on = i; side = j ? -1 : 1; } }
      return { at: [h.p.x / D.x, h.p.y / D.y, h.p.z / D.z, n.x, n.y, n.z], on, side };
    },
    spot(i, side, v) { const m = [...made.values()].find((q) => q.i === i), F = m?.frames[side < 0 ? 1 : 0]; return F ? car.body.localToWorld(v.copy(F.c)) : null; },
  };
}
