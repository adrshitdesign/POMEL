// Poursuite : ce qu'on voit de la Brigade des Contrôleurs. Voitures de service (une seule voiture légère, dessinée en série),
// gyrophares orange, barrages, cônes, contrôleurs à pied. Ne décide de rien : tout vient de brain.js (ou du ralenti).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CARS } from '../cars.js';
import { loadCar } from '../car.js';
import { mergeCar } from '../light.js';
import { createLivery } from '../livery.js';

const MAX = 12, tint = (g, c) => { const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const box = (w, h, d, x, y, z, c) => tint(new THREE.BoxGeometry(w, h, d).toNonIndexed().translate(x, y, z), c);
const ball = (r, x, y, z, c, sy = 1) => tint(new THREE.SphereGeometry(r, 12, 9).toNonIndexed().scale(1, sy, 1).translate(x, y, z), c);
const tube = (r0, r1, h, x, y, z, c) => tint(new THREE.CylinderGeometry(r0, r1, h, 12).toNonIndexed().translate(x, y, z), c);
const glowTex = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(0.25, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); };

export async function createBrigade({ scene, loader, base, track, sit, night }) {
  const cfg = CARS.find((c) => c.id === 'familiale'), car = await loadCar(loader, cfg, `${base}leger/${cfg.file}`);
  car.paints.forEach((m) => m.color.set('#eef0ec'));
  await createLivery(car).set({ service: true });
  const o = new THREE.Object3D(), H = car.dims.y, zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const inst = (g, m, n = MAX, shadow = true) => { const x = new THREE.InstancedMesh(g, m, n); x.frustumCulled = false; x.castShadow = shadow; x.receiveShadow = true; x.count = 0; scene.add(x); return x; };
  const parts = mergeCar(car).map(({ geometry, material }) => inst(geometry, material, MAX, !material.transparent));
  const bar = inst(mergeGeometries([box(1.0, 0.1, 0.24, 0, H + 0.03, -0.1, '#22262a'), box(0.34, 0.13, 0.2, 0.3, H + 0.12, -0.1, '#ff8a1c'), box(0.34, 0.13, 0.2, -0.3, H + 0.12, -0.1, '#ff8a1c'), box(0.2, 0.1, 0.22, 0, H + 0.11, -0.1, '#e8e4da')]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 }));
  // gyrophares : deux halos par voiture, qui s'allument l'un après l'autre ; phares blancs devant
  const tex = glowTex(), glow = (c, op) => new THREE.SpriteMaterial({ map: tex, color: c, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const gA = glow(new THREE.Color('#ff8a1c').multiplyScalar(2.2), 1), gB = gA.clone(), gH = glow(new THREE.Color('#fff4dc').multiplyScalar(1.4), night ? 0.8 : 0.28);
  const halos = Array.from({ length: MAX }, () => { const g = new THREE.Group(); for (const [m, x, y, z, s] of [[gA, 0.3, H + 0.13, -0.1, 1.5], [gB, -0.3, H + 0.13, -0.1, 1.5], [gH, 0.62, 0.68, car.dims.z / 2, 0.8], [gH, -0.62, 0.68, car.dims.z / 2, 0.8]]) { const sp = new THREE.Sprite(m); sp.position.set(x, y, z); sp.scale.setScalar(s); g.add(sp); } g.visible = false; scene.add(g); return g; });
  const lamp = new THREE.PointLight(0xff8a1c, 0, 22, 1.6); scene.add(lamp);

  // Cônes
  const cone = inst(mergeGeometries([box(0.42, 0.04, 0.42, 0, 0.02, 0, '#d8551c'), tube(0.05, 0.16, 0.62, 0, 0.34, 0, '#f0662a'), tube(0.088, 0.118, 0.16, 0, 0.4, 0, '#f6f2ea')]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), 16);
  // Contrôleurs : corps, bras et jambes articulés, veste jade et chasuble orange, casquette, palette « stop »
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), skins = ['#8d5a3a', '#e0ac85', '#c98d63', '#5c3a28'];
  const torso = (sk) => mergeGeometries([box(0.42, 0.5, 0.24, 0, 1.12, 0, '#1f7d5c'), box(0.45, 0.36, 0.27, 0, 1.16, 0, '#ff7a22'), box(0.46, 0.05, 0.28, 0, 1.1, 0, '#f4f1e4'), box(0.38, 0.12, 0.23, 0, 0.84, 0, '#16202e'), tube(0.06, 0.06, 0.08, 0, 1.4, 0, sk), ball(0.13, 0, 1.54, 0, sk, 1.15), tube(0.14, 0.145, 0.09, 0, 1.65, 0, '#16202e'), box(0.2, 0.02, 0.12, 0, 1.62, 0.16, '#16202e')]);
  const leg = mergeGeometries([box(0.15, 0.74, 0.17, 0, -0.38, 0, '#1b2638'), box(0.16, 0.09, 0.28, 0, -0.79, 0.05, '#101318')]);
  const arm = (sk) => mergeGeometries([box(0.11, 0.5, 0.13, 0, -0.24, 0, '#1f7d5c'), ball(0.065, 0, -0.54, 0, sk)]);
  const paddle = mergeGeometries([box(0.03, 0.34, 0.03, 0, -0.72, 0, '#e8e4da'), tint(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 20).toNonIndexed().rotateX(Math.PI / 2).translate(0, -0.98, 0), '#e23b3b'), box(0.2, 0.05, 0.04, 0, -0.98, 0, '#f8f5ec')]);
  const men = skins.map((sk) => {
    const g = new THREE.Group(), T = new THREE.Mesh(torso(sk), mat), L = [], A = [];
    for (const x of [0.1, -0.1]) { const p = new THREE.Mesh(leg, mat); p.position.set(x, 0.82, 0); g.add(p); L.push(p); }
    for (const x of [0.27, -0.27]) { const p = new THREE.Mesh(arm(sk), mat); p.position.set(x, 1.34, 0); g.add(p); A.push(p); }
    const pal = new THREE.Mesh(paddle, mat); A[0].add(pal); g.add(T); g.traverse((m) => (m.castShadow = true)); g.visible = false; scene.add(g);
    return { g, L, A, pal };
  });
  const { P, T, NR, roadY } = track, N = P.length, spot = (s, off) => { const i = ((Math.round(s) % N) + N) % N; return { i, x: P[i].x + NR[i].x * off, z: P[i].z + NR[i].z * off }; };
  const smooth = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
  const cones = []; let clock = 0;
  // pose d'un contrôleur : u = 0 debout palette levée, 0→1 il saute, 2 il proteste les bras en l'air
  function man(m, x, z, i, head, y, pose, t) {
    m.g.visible = true; sit(m.g, i, x, z, head); m.g.position.y += y;
    const wave = Math.sin(t * 9);
    if (pose === 'stop') { m.A[0].rotation.set(-2.9 + wave * 0.12, 0, 0.12); m.A[1].rotation.set(0.1, 0, -0.12); m.L.forEach((l) => l.rotation.set(0, 0, 0)); }
    else if (pose === 'saut') { m.A[0].rotation.set(-2.2, 0, 1.1); m.A[1].rotation.set(-2.2, 0, -1.1); m.L[0].rotation.set(-1.1, 0, 0.2); m.L[1].rotation.set(0.9, 0, -0.2); }
    else { m.A[0].rotation.set(-2.7 + wave * 0.45, 0, 0.3); m.A[1].rotation.set(-2.7 - wave * 0.45, 0, -0.3); m.L.forEach((l) => l.rotation.set(0, 0, 0)); m.g.position.y += Math.abs(Math.sin(t * 7)) * 0.08; }
  }
  return {
    lamp,
    // cars : voitures en poursuite ; blocks : barrages ({ id, s, gap, w, side, jump, parked }) ; player : { x, z, vx, vz, head }
    update(dt, { cars, blocks, player, flash = true }) {
      clock += dt;
      const all = [...cars, ...blocks.flatMap((b) => b.parked.map((c) => ({ ...c, idx: c.idx ?? b.idx })))].slice(0, MAX);
      all.forEach((c, k) => { sit(o, c.idx, c.x, c.z, c.head); o.updateMatrix(); for (const p of parts) p.setMatrixAt(k, o.matrix); bar.setMatrixAt(k, o.matrix); const h = halos[k]; h.visible = true; h.position.copy(o.position); h.rotation.copy(o.rotation); });
      for (let k = all.length; k < MAX; k++) halos[k].visible = false;
      for (const p of [...parts, bar]) { p.count = all.length; p.instanceMatrix.needsUpdate = true; }
      const f = flash ? (clock * 1.4) % 1 : 0.25, on = (x) => 0.1 + 0.9 * Math.max(0, 1 - Math.abs(f - x) * 5); // un éclat par lampe, en alternance (moins de 3 par seconde)
      gA.opacity = flash ? on(0.2) : 0.6; gB.opacity = flash ? on(0.7) : 0.6;
      let near = null, d = 30; for (const c of all) { const q = Math.hypot(c.x - player.x, c.z - player.z); if (q < d) { d = q; near = c; } }
      if (near) { lamp.position.set(near.x, roadY(near.idx, near.x, near.z) + H + 0.6, near.z); lamp.intensity = (night ? 60 : 22) * Math.max(gA.opacity, gB.opacity); } else lamp.intensity = 0;
      // contrôleurs à pied : un dans le passage, qui bondit derrière la voiture garée ; un autre derrière le barrage
      let k = 0;
      for (const b of blocks.slice(0, 2)) {
        const i = b.idx, face = Math.atan2(-T[i].x, -T[i].z), ds = track.length / N, u = smooth((b.jump - 0.1) / 0.55), side = b.side || 1, safe = b.gap - side * (b.w / 2 + 1.6);
        const a = spot(b.s + (u * 4.2) / ds, b.gap + (safe - b.gap) * u), m1 = men[k++], m2 = men[k++];
        man(m1, a.x, a.z, a.i, face, Math.sin(Math.PI * u) * 1.1, !b.jump ? 'stop' : u < 1 ? 'saut' : 'rale', clock);
        const q = spot(b.s + 4.6 / ds, b.gap - side * (b.w / 2 + 3.6)); man(m2, q.x, q.z, q.i, face, 0, b.jump > 0.5 ? 'rale' : 'stop', clock + 1.7);
        if (!cones.some((c) => c.b === b.id)) for (const e of [1, -1]) for (const back of [-3, 0]) { const off = b.gap + e * (b.w / 2 - 0.15); if (Math.abs(off) > 7.3) continue; const c = spot(b.s + back / ds, off); cones.push({ b: b.id, x: c.x, z: c.z, i: c.i, y: 0, vx: 0, vy: 0, vz: 0, r: 0, w: 0 }); }
      }
      for (; k < men.length; k++) men[k].g.visible = men[k].arrest || false;
      for (let q = cones.length - 1; q >= 0; q--) if (!blocks.some((b) => b.id === cones[q].b)) cones.splice(q, 1);
      cones.slice(0, 16).forEach((c, j) => {
        if (!c.w && Math.hypot(c.x - player.x, c.z - player.z) < 1.9) { c.vx = player.vx * 0.8 + (Math.random() - 0.5) * 4; c.vz = player.vz * 0.8 + (Math.random() - 0.5) * 4; c.vy = 3.5 + Math.random() * 3; c.w = 8 + Math.random() * 8; }
        if (c.w) { c.vy -= 9.8 * dt; c.x += c.vx * dt; c.z += c.vz * dt; c.y = Math.max(0, c.y + c.vy * dt); if (c.y > 0.02) c.r += c.w * dt; else { c.vx *= 0.94; c.vz *= 0.94; c.r += (1.5 - (c.r % 6.28)) * 0.1; c.vy = Math.abs(c.vy) > 1 ? -c.vy * 0.4 : 0; } }
        sit(o, c.i, c.x, c.z, c.r * 0.3); o.position.y += 0.03 + c.y; o.rotateX(c.r); o.updateMatrix(); cone.setMatrixAt(j, o.matrix);
      });
      cone.count = Math.min(16, cones.length); cone.instanceMatrix.needsUpdate = true;
    },
    // l'amende : un contrôleur à la portière du joueur
    arrest(st, on = true) { const m = men[3]; m.arrest = on; if (!on) { m.g.visible = false; return; } const sx = Math.cos(st.head), sz = -Math.sin(st.head); man(m, st.x + sx * 1.75, st.z + sz * 1.75, st.idx, st.head - Math.PI / 2, 0, 'stop', clock); },
    clear() { cones.length = 0; men.forEach((m) => { m.arrest = false; m.g.visible = false; }); halos.forEach((h) => (h.visible = false)); for (const p of [...parts, bar, cone]) p.count = 0; lamp.intensity = 0; },
    zero,
  };
}
