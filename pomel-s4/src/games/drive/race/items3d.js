// La Course aux Pomelos : ce qu'on voit sur la piste. Cagettes, peaux, pépins, flaques de jus, badge autour des voitures.
// Tout est dessiné ici, sans modèle à télécharger, et en série (une dizaine d'objets 3D en tout). Ne décide de rien : items.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const tint = (g, c) => { const q = g.index ? g.toNonIndexed() : g, k = new THREE.Color(c), n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.deleteAttribute('uv'); return q; };
const box = (w, h, d, x, y, z, c, ry = 0) => tint(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), c);
const ball = (r, x, y, z, c) => tint(new THREE.SphereGeometry(r, 14, 10).translate(x, y, z), c);
// cagette : lattes de bois clair, coins, et des pomelos qui dépassent
const crateGeo = () => {
  const L = [], W = 1.5, D = 1.05, w1 = '#d9b27a', w2 = '#c0935a'; L.push(box(W, 0.05, D, 0, 0.06, 0, w2));
  for (const y of [0.2, 0.4, 0.6]) { for (const s of [1, -1]) { L.push(box(W, 0.13, 0.04, 0, y, s * D / 2, w1)); L.push(box(0.04, 0.13, D, s * W / 2, y, 0, w1)); } }
  for (const x of [1, -1]) for (const z of [1, -1]) L.push(box(0.09, 0.74, 0.09, x * (W / 2 - 0.05), 0.37, z * (D / 2 - 0.05), w2));
  for (const s of [1, -1]) { L.push(box(0.62, 0.2, 0.02, 0, 0.4, s * (D / 2 + 0.03), '#1f7d5c'), box(0.4, 0.05, 0.02, 0, 0.4, s * (D / 2 + 0.045), '#F4EFE6')); }
  const fr = ['#FFC24A', '#FF9E57', '#FFD35E']; [[-0.46, -0.24], [0, -0.26], [0.46, -0.22], [-0.44, 0.24], [0.02, 0.24], [0.47, 0.23]].forEach(([x, z], i) => L.push(ball(0.235, x, 0.66, z, fr[i % 3]), box(0.05, 0.05, 0.05, x, 0.9, z, '#3c8a4a')));
  L.push(ball(0.25, -0.2, 0.92, 0, fr[0]), ball(0.24, 0.27, 0.9, 0.02, fr[1])); return mergeGeometries(L);
};
// peau : cinq quartiers ouverts à plat, zeste dehors, blanc dedans
const peelGeo = () => {
  const L = []; for (let p = 0; p < 5; p++) for (const [side, c, dy] of [[1, '#FF9A1F', 0.03], [-1, '#FFF1D6', 0]]) {
    const n = 8, V = []; const at = (i, e) => { const u = i / n, r = 0.05 + u * 0.72, h = 0.34 * Math.max(0, Math.sin(Math.PI * (0.35 + u * 0.72))) ** 1.5 + (u > 0.8 ? (u - 0.8) * 0.7 : 0), w = 0.27 * Math.max(0, Math.sin(Math.PI * Math.min(1, 0.16 + u * 0.84))) + 0.015; return [r, h + dy, e * w]; };
    for (let i = 0; i < n; i++) { const a = at(i, -1), b = at(i, 1), c2 = at(i + 1, 1), d = at(i + 1, -1); for (const t of side > 0 ? [a, c2, b, a, d, c2] : [a, b, c2, a, c2, d]) V.push(...t); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.computeVertexNormals(); L.push(tint(g.rotateY((p / 5) * Math.PI * 2 + 0.3), c));
  }
  L.push(tint(new THREE.CylinderGeometry(0.05, 0.08, 0.07, 8).translate(0, 0.33, 0), '#5f8f3c')); return mergeGeometries(L);
};
const seedGeo = () => { const pts = []; for (let i = 0; i <= 14; i++) { const u = i / 14; pts.push(new THREE.Vector2(0.23 * Math.max(0, Math.sin(Math.PI * u)) ** 0.8 * (1 - u * 0.45) + 0.001, u * 0.95 - 0.4)); } return tint(new THREE.LatheGeometry(pts, 18).rotateX(Math.PI / 2), '#FFF3D2'); };
const puddleGeo = () => { const s = new THREE.Shape(), n = 40; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, r = 2.2 + 0.24 * Math.sin(a * 3 + 1) + 0.16 * Math.sin(a * 7) + 0.1 * Math.sin(a * 11 + 2); i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } return new THREE.ShapeGeometry(s, 2).rotateX(-Math.PI / 2); };
const badgeGeo = () => { const L = []; for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2, g = mergeGeometries([box(0.62, 0.4, 0.03, 0, 0, 0, '#F4EFE6'), box(0.62, 0.11, 0.035, 0, 0.145, 0, '#1f9d6c'), box(0.16, 0.18, 0.04, -0.19, -0.05, 0, '#FF7C86'), box(0.24, 0.035, 0.04, 0.12, 0, 0, '#33413a'), box(0.18, 0.035, 0.04, 0.09, -0.08, 0, '#33413a')]); L.push(g.translate(0, 0, 2.55).rotateY(a)); } return mergeGeometries(L); };
function card(draw) { const c = document.createElement('canvas'); c.width = 256; c.height = 128; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false }); }
const chip = (bg, fg, text) => card((g) => { g.fillStyle = bg; g.beginPath(); g.roundRect(6, 26, 244, 76, 18); g.fill(); g.fillStyle = fg; g.font = '800 34px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 66, 222); });

export function createItems3d({ scene, sit, night, calm }) {
  const o = new THREE.Object3D(), root = new THREE.Group(); scene.add(root);
  const inst = (g, m, n, sh = true) => { const x = new THREE.InstancedMesh(g, m, n); x.frustumCulled = false; x.castShadow = sh; x.receiveShadow = true; x.count = 0; root.add(x); return x; };
  const col = (e = 0) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide, ...(e ? { emissive: '#ffffff', emissiveIntensity: e } : {}) });
  const glow = night ? 0.07 : 0, crates = inst(crateGeo(), col(glow), 24), peels = inst(peelGeo(), col(glow * 1.6), 24), seeds = inst(seedGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, emissive: '#FFB36B', emissiveIntensity: 0.55 }), 10);
  const puddles = inst(puddleGeo(), new THREE.MeshStandardMaterial({ color: '#FF5B3A', roughness: 0.34, envMapIntensity: 0.35, transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, emissive: '#FF4A2A', emissiveIntensity: 0.28 }), 12, false); puddles.renderOrder = 2;
  const rings = inst(new THREE.RingGeometry(1.0, 1.14, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#F5CF4A').multiplyScalar(1.3), transparent: true, opacity: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), 24, false);
  // éclats : des pomelos qui sautent quand une cagette est prise, des gouttes quand ça touche
  const B = Array.from({ length: 48 }, () => ({ l: 0 })), bits = inst(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 }), 48), cA = new THREE.Color(); let bk = 0;
  for (let i = 0; i < 48; i++) bits.setColorAt(i, cA.set('#FFC24A'));
  const bub = new THREE.MeshBasicMaterial({ color: new THREE.Color('#7FF0BE'), transparent: true, opacity: 0.13, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), sph = new THREE.SphereGeometry(1, 28, 18), cards = badgeGeo(), cardM = col(0.25);
  const tags = { mail: chip('#F4EFE6', '#B3261E', '99+ mails'), reunion: chip('#FF7C86', '#16191a', 'En réunion') };
  const pool = Array.from({ length: 6 }, () => { const g = new THREE.Group(), s = new THREE.Mesh(sph, bub), k = new THREE.Mesh(cards, cardM), t = new THREE.Sprite(tags.mail); s.scale.set(1.75, 1.35, 2.85); s.position.y = 0.55; k.position.y = 0.75; t.position.y = 2.75; t.scale.set(2.3, 1.15, 1); g.add(s, k, t); g.visible = false; root.add(g); return { g, s, k, t }; });
  const grow = new Map(); let clock = 0;
  return {
    root,
    burst(x, y, z, colors, n = 8, size = 0.17) { for (let i = 0; i < n; i++) { const b = B[bk]; bits.setColorAt(bk, cA.set(colors[i % colors.length])); bk = (bk + 1) % B.length; Object.assign(b, { l: 1.1, x: x + (Math.random() - 0.5) * 0.8, y: y + 0.6, z: z + (Math.random() - 0.5) * 0.8, f: y, vx: (Math.random() - 0.5) * 8, vy: 3.5 + Math.random() * 4, vz: (Math.random() - 0.5) * 8, r: size * (0.7 + Math.random() * 0.6) }); } bits.instanceColor.needsUpdate = true; },
    // v : { up (cagettes présentes), crates, things } ; cars : [{ x, z, idx, head, sh, tag }]
    update(dt, v, cars) {
      clock += dt; let n = 0;
      v.crates.forEach((c, i) => { let k = grow.get(c.id) ?? 1; k += ((v.up[i] ? 1 : 0) - k) * (1 - Math.exp(-dt * (v.up[i] ? 7 : 30))); grow.set(c.id, k); if (k < 0.03) return; sit(o, c.idx, c.x, c.z, calm ? 0.4 : clock * 0.9 + c.id); const y = o.position.y; o.position.y = y + 0.05; o.scale.setScalar(1); o.updateMatrix(); rings.setMatrixAt(n, o.matrix); o.position.y = y + 0.22 + (calm ? 0 : Math.sin(clock * 2.4 + c.id) * 0.09); o.scale.setScalar(k); o.updateMatrix(); crates.setMatrixAt(n++, o.matrix); });
      crates.count = rings.count = n; let p = 0, s = 0, j = 0;
      for (const t of v.things) {
        if (t.k === 'peau' && p < 24) { sit(o, t.idx, t.x, t.z, t.x + t.z); o.position.y += 0.03; o.scale.setScalar(1.25); o.updateMatrix(); peels.setMatrixAt(p++, o.matrix); }
        else if (t.k === 'jus' && j < 12) { sit(o, t.idx, t.x, t.z, t.x); o.position.y += 0.05; o.scale.setScalar(1); o.updateMatrix(); puddles.setMatrixAt(j++, o.matrix); }
        else if (t.k === 'pepin' && s < 10) { sit(o, t.idx, t.x, t.z, t.head || 0); o.position.y += 0.62; o.rotateZ(clock * 14); o.scale.setScalar(1.15); o.updateMatrix(); seeds.setMatrixAt(s++, o.matrix); }
      }
      peels.count = p; seeds.count = s; puddles.count = j; o.scale.setScalar(1);
      B.forEach((b, i) => { if (b.l > 0) { b.l -= dt; b.vy -= 14 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < b.f + b.r) { b.y = b.f + b.r; b.vy *= -0.45; b.vx *= 0.8; b.vz *= 0.8; } } o.position.set(b.x || 0, b.y || 0, b.z || 0); o.rotation.set(0, 0, 0); o.scale.setScalar(b.l > 0 ? b.r * Math.min(1, b.l * 3) : 0.0001); o.updateMatrix(); bits.setMatrixAt(i, o.matrix); }); bits.count = B.length; o.scale.setScalar(1);
      for (const q of [crates, rings, peels, seeds, puddles, bits]) q.instanceMatrix.needsUpdate = true;
      pool.forEach((r, i) => { const c = cars[i], on = !!c && (c.sh || c.tag); r.g.visible = on; if (!on) return; sit(r.g, c.idx, c.x, c.z, c.head); r.s.visible = r.k.visible = !!c.sh; if (c.sh && !calm) r.k.rotation.y = clock * 1.5; r.t.visible = !!c.tag; if (c.tag) r.t.material = tags[c.tag]; });
    },
    hide() { root.visible = false; }, show() { root.visible = true; grow.clear(); B.forEach((b) => (b.l = 0)); },
    dispose() { scene.remove(root); root.traverse((x) => { x.geometry?.dispose?.(); [].concat(x.material || []).forEach((m) => { m.map?.dispose(); m.dispose(); }); }); Object.values(tags).forEach((m) => { m.map.dispose(); m.dispose(); }); },
  };
}
