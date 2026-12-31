// Podium en 3D, posé en travers de la piste : trois marches, les trois voitures, des confettis, une caméra qui tourne doucement.
import * as THREE from 'three';

const COL = ['#F5CF4A', '#C9D2D8', '#C98A54'], H = [1.05, 0.7, 0.42], X = [0, -4.7, 4.7];
export function createPodium({ scene, track, roadY, sun, calm = false }) {
  const g = new THREE.Group(); g.visible = false; scene.add(g);
  const steps = [0, 1, 2].map((k) => {
    const box = new THREE.Mesh(new THREE.BoxGeometry(4.3, H[k], 5.9), new THREE.MeshStandardMaterial({ color: 0x17231e, roughness: 0.45, metalness: 0.2 })); box.position.set(X[k], H[k] / 2, 0); box.receiveShadow = box.castShadow = true;
    const edge = new THREE.Mesh(new THREE.BoxGeometry(4.36, 0.07, 5.96), new THREE.MeshStandardMaterial({ color: COL[k], roughness: 0.3, metalness: 0.5, emissive: COL[k], emissiveIntensity: 0.25 })); edge.position.set(X[k], H[k], 0);
    const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round((1024 * H[k]) / 4.3); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(4.3, H[k]), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, transparent: true })); face.position.set(X[k], H[k] / 2, 2.97);
    g.add(box, edge, face); return { c, t };
  });
  const lights = [0, 1].map((k) => { const l = new THREE.PointLight(0xfff0d8, 0, 26, 1.4); l.position.set(k ? 7 : -7, 6, 8); g.add(l); return l; });
  const NC = 260, conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.11, 0.18), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), NC), o = new THREE.Object3D(), bits = Array.from({ length: NC }, () => ({ x: (Math.random() - 0.5) * 17, y: Math.random() * 11, z: (Math.random() - 0.5) * 9 + 1.5, v: 0.9 + Math.random() * 1.1, r: Math.random() * 6, w: 2 + Math.random() * 5 }));
  conf.frustumCulled = false; g.add(conf); bits.forEach((_, i) => conf.setColorAt(i, new THREE.Color(['#F5CF4A', '#FF7C86', '#4FE08A', '#29D8FF', '#F4EFE6'][i % 5])));
  let t = 0, at = null, cars = [];
  return {
    get on() { return g.visible; },
    // list : du premier au troisième, { root (Object3D), n, g (écurie), color }
    show(list, idx) {
      const p = track.P[idx], d = track.T[idx], y = roadY(idx, p.x, p.z), w = -d.x * sun.x - d.z * sun.z >= 0 ? -1 : 1, a = Math.atan2(d.x * w, d.z * w); t = 0; // la caméra garde le soleil dans le dos : jamais de contre-jour
      at = { x: p.x, y, z: p.z, a };
      g.position.set(p.x, y - 0.02, p.z); g.rotation.y = a; g.visible = true; cars = [];
      list.slice(0, 3).forEach((e, k) => {
        const { c, t: tx } = steps[k], q = c.getContext('2d'), h = c.height; q.clearRect(0, 0, 1024, h); const fs = Math.min(h * 0.46, 92);
        q.fillStyle = COL[k]; q.font = `800 ${Math.min(h * 0.9, 170)}px system-ui, sans-serif`; q.textBaseline = 'middle'; q.textAlign = 'left'; q.fillText(String(k + 1), 40, h * 0.53);
        q.fillStyle = '#F4EFE6'; q.font = `800 ${fs}px system-ui, sans-serif`; q.fillText(e.n, 170, h * (e.g ? 0.38 : 0.53), 820); if (e.g) { q.fillStyle = '#A3B4A8'; q.font = `600 ${fs * 0.55}px system-ui, sans-serif`; q.fillText(e.g, 172, h * 0.76, 820); }
        tx.needsUpdate = true;
        const s = Math.sin(a), co = Math.cos(a); cars.push({ root: e.root, x: p.x + X[k] * co, z: p.z - X[k] * s, y: y + H[k] + 0.03, a: a + [0.42, 0.3, -0.3][k] });
      });
      lights.forEach((l) => (l.intensity = 60));
    },
    update(dt, camera) {
      if (!g.visible) return; t += dt;
      for (const c of cars) { c.root.visible = true; c.root.position.set(c.x, c.y, c.z); c.root.rotation.set(0, c.a, 0); }
      bits.forEach((b, i) => { b.y -= b.v * dt; b.r += b.w * dt; if (b.y < 0.03) b.y = 9 + Math.random() * 3; o.position.set(b.x + Math.sin(b.r * 0.5) * 0.3, b.y, b.z); o.rotation.set(b.r, b.r * 0.7, 0); o.updateMatrix(); conf.setMatrixAt(i, o.matrix); }); conf.instanceMatrix.needsUpdate = true;
      const k = calm ? 0.12 : -0.42 + t * 0.13, R = 12.6 - Math.min(1, t / 5) * 1.8, a = at.a + k; camera.position.set(at.x + Math.sin(a) * R, at.y + 2.6, at.z + Math.cos(a) * R); camera.fov = 44; camera.lookAt(at.x, at.y + 1.25, at.z); camera.updateProjectionMatrix();
    },
    hide() { g.visible = false; cars = []; lights.forEach((l) => (l.intensity = 0)); },
  };
}
