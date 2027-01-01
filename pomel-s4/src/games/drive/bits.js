// Petits objets qui volent : traînées de glisse (pépins, post-it, confettis, feuilles, pétales) et effets d'arrivée
// (pluie de pomelos, feu d'artifice, tempête de paperasse, canons à confettis, pluie de pièces). Un appel de dessin par sorte, créé au besoin.
import * as THREE from 'three';

export const TRAILS = ['pepins', 'postit', 'confettis', 'feuilles', 'petales'], WINS = ['pomelos', 'artifice', 'paperasse', 'canons', 'pieces'];
const FUN = ['#F5CF4A', '#FF7C86', '#4FE08A', '#29D8FF', '#F4EFE6', '#B58CFF'];
const sheet = () => { const c = document.createElement('canvas'); c.width = 64; c.height = 90; const g = c.getContext('2d'); g.fillStyle = '#FBF8F0'; g.fillRect(0, 0, 64, 90); g.fillStyle = '#5b6470'; g.fillRect(8, 9, 28, 5); g.fillStyle = '#a9b0b8'; for (let i = 0; i < 9; i++) g.fillRect(8, 22 + i * 7, i % 4 === 3 ? 26 : 48, 2.4); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
// geo, couleurs, max, gravité, frottement de l'air, rebond, flottement
const KINDS = {
  pepins: { geo: () => new THREE.SphereGeometry(0.06, 7, 5).scale(0.7, 0.55, 1.4), col: ['#EBCB8B', '#F4DDAE', '#D9B06C'], g: 9, drag: 0.4, b: 0.35 },
  postit: { geo: () => new THREE.PlaneGeometry(0.2, 0.2), col: ['#FFE45C', '#FF8FB0', '#7CE0FF', '#A6F28F'], g: 2.4, drag: 1.8, sway: 1 },
  confettis: { geo: () => new THREE.PlaneGeometry(0.07, 0.13), col: FUN, g: 2.2, drag: 1.9, sway: 1 },
  feuilles: { geo: () => new THREE.PlaneGeometry(0.27, 0.38), col: ['#ffffff'], map: sheet, g: 1.7, drag: 1.7, sway: 1.5 },
  petales: { geo: () => new THREE.CircleGeometry(0.085, 7).scale(0.7, 1, 1), col: ['#FFC2D4', '#FF9DB8', '#FFE3EB'], g: 1.3, drag: 1.9, sway: 1.5 },
  pomelos: { geo: () => new THREE.SphereGeometry(0.23, 16, 12), col: ['#F2A93B', '#FFB85C', '#FF9A5A'], g: 9.8, drag: 0.1, b: 0.5 },
  pieces: { geo: () => new THREE.CylinderGeometry(0.14, 0.14, 0.03, 16), col: ['#F5CF4A', '#FFE08A'], g: 9.8, drag: 0.1, b: 0.45, metal: 0.8 },
  etincelles: { geo: () => new THREE.OctahedronGeometry(0.075), col: FUN, g: 1.6, drag: 1.5, glow: true, max: 420 },
};
export function createBits(scene, { calm = false } = {}) {
  const sets = {}, o = new THREE.Object3D(), C = new THREE.Color(), R = Math.random, wins = [];
  const need = (k) => sets[k] ||= (() => {
    const K = KINDS[k], max = K.max || 220, mat = K.glow ? new THREE.MeshBasicMaterial({ toneMapped: false, fog: false, transparent: true, depthWrite: false }) : new THREE.MeshStandardMaterial({ roughness: K.metal ? 0.3 : 0.75, metalness: K.metal || 0, side: THREE.DoubleSide, map: K.map?.() || null });
    const m = new THREE.InstancedMesh(K.geo(), mat, max); m.frustumCulled = false; m.count = 0; m.visible = false; m.userData.bits = true;
    if (!K.glow) { m.material.emissive = new THREE.Color('#ffffff'); m.material.emissiveIntensity = 0.12; }
    for (let i = 0; i < max; i++) m.setColorAt(i, C.set('#fff')); scene.add(m); return { K, m, max, at: 0, L: [] };
  })();
  function emit(kind, x, y, z, vx, vy, vz, { life = 3, floor = 0, size = 1, color = null, ride = null } = {}) {
    const S = need(kind), i = S.at; S.at = (i + 1) % S.max;
    S.L[i] = { x, y, z, vx, vy, vz, life, age: 0, floor, size, ride, rx: R() * 6, ry: R() * 6, rz: R() * 6, w: (R() - 0.5) * 12, p: R() * 6 };
    S.m.setColorAt(i, C.set(color || S.K.col[(R() * S.K.col.length) | 0])); S.m.instanceColor.needsUpdate = true; S.m.count = Math.max(S.m.count, i + 1); S.m.visible = true;
  }
  const E = (w, k, x, y, z, vx, vy, vz, o) => emit(k, x, y, z, vx, vy, vz, { ...o, ride: w.follow ? w : null }); // ride : l'objet avance avec la voiture
  const play = {
    pomelos(w, dt, n) { for (w.acc += dt * 26 * n; w.acc >= 1; w.acc--) { const a = R() * 7, r = 1.4 + R() * (w.follow ? 3.6 : w.near ? 2 : 6); E(w, 'pomelos', w.x + Math.sin(a) * r, w.y + (w.near ? 3 : 7) + R() * (w.near ? 2 : 4), w.z + Math.cos(a) * r, 0, -2, 0, { life: 4, floor: w.y + 0.2, size: 0.7 + R() * 0.7 }); } },
    pieces(w, dt, n) { for (w.acc += dt * 46 * n; w.acc >= 1; w.acc--) { const a = R() * 7, r = 1.2 + R() * (w.follow ? 3.4 : w.near ? 2 : 5); E(w, 'pieces', w.x + Math.sin(a) * r, w.y + (w.near ? 3 : 6) + R() * (w.near ? 2 : 4), w.z + Math.cos(a) * r, 0, -1, 0, { life: 3.6, floor: w.y + 0.05 }); } },
    artifice(w, dt, n) { for (w.acc += dt * 3.2; w.acc >= 1; w.acc--) { const a = R() * 7, r = w.follow ? 2 + R() * 3 : w.near ? 1 + R() * 2 : 4 + R() * 7, X = w.x + Math.sin(a) * r, Y = w.y + (w.near ? 2.2 + R() : 4.5 + R() * 4.5), Z = w.z + Math.cos(a) * r, c = FUN[(R() * FUN.length) | 0], m = Math.round(46 * n); for (let i = 0; i < m; i++) { const u = R() * 2 - 1, q = R() * 7, s = Math.sqrt(1 - u * u), v = (5.5 + R() * 1.6) * (w.near ? 0.55 : 1); E(w, 'etincelles', X, Y, Z, s * Math.cos(q) * v, u * v, s * Math.sin(q) * v, { life: 1.3 + R() * 0.5, floor: -1e9, color: c, size: w.near ? 1.1 : 1.5 }); } } },
    paperasse(w, dt, n) { for (w.acc += dt * 44 * n; w.acc >= 1; w.acc--) { const a = R() * 7, r = 2.3 + R() * 2.2, v = calm ? 1.5 : 6; E(w, 'feuilles', w.x + Math.sin(a) * r, w.y + 0.2 + R(), w.z + Math.cos(a) * r, Math.cos(a) * v, 4.5 + R() * 4, -Math.sin(a) * v, { life: 4.2, floor: w.y + 0.03 }); } },
    canons(w, dt, n) { if (w.t > 0.5 && w.t < 1.3) return; for (w.acc += dt * 170 * n; w.acc >= 1; w.acc--) { const s = R() < 0.5 ? 1 : -1, c = Math.cos(w.a), d = Math.sin(w.a); E(w, 'confettis', w.x + c * s * 3, w.y + 0.3, w.z - d * s * 3, -c * s * (2 + R() * 6) + (R() - 0.5) * 4, (7 + R() * 7) * (w.near ? 0.6 : 1), d * s * (2 + R() * 6) + (R() - 0.5) * 4, { life: 4, floor: w.y + 0.03, size: 1.3 }); } },
  };
  return {
    emit,
    // glisse : k de 0 à 1, à l'arrière de la voiture
    trail(kind, dt, k, { x, y, z, vx = 0, vz = 0 }, acc) {
      if (!KINDS[kind] || k <= 0) return; acc.v = (acc.v || 0) + dt * (kind === 'pepins' ? 34 : 24) * (0.35 + 0.65 * k) * (calm ? 0.6 : 1);
      for (; acc.v >= 1; acc.v--) emit(kind, x + (R() - 0.5) * 1.5, y + 0.25 + R() * 0.3, z + (R() - 0.5) * 1.5, vx * 0.35 + (R() - 0.5) * 3, 1.8 + R() * 2.6, vz * 0.35 + (R() - 0.5) * 3, { life: 2.2 + R(), floor: y + 0.03 });
    },
    // effet d'arrivée autour d'un point ; a : direction de la voiture
    // near : resserré autour de la voiture pour tenir dans l'image
    win(kind, x, y, z, a = 0, time = 4.5, near = false, follow = null) { if (play[kind]) wins.push({ kind, x, y, z, a, t: 0, time, near, follow, acc: kind === 'artifice' ? 1 : 0 }); },
    stop() { wins.length = 0; for (const S of Object.values(sets)) for (const p of S.L) if (p) p.age = p.life; },
    update(dt) {
      for (let i = wins.length - 1; i >= 0; i--) { const w = wins[i]; w.t += dt; if (w.follow) { const f = w.follow(); w.y = f.y; w.a = f.a; w.vx = f.vx; w.vz = f.vz; w.x = f.x; w.z = f.z; } if (w.t > w.time) { w.vx = w.vz = 0; wins.splice(i, 1); } else play[w.kind](w, dt, (calm ? 0.7 : 1) * (w.follow ? 2.2 : w.near ? 1.5 : 1)); }
      for (const S of Object.values(sets)) {
        if (!S.m.visible) continue; let live = 0; const { K } = S, dr = Math.exp(-K.drag * dt);
        for (let i = 0; i < S.m.count; i++) {
          const p = S.L[i]; o.scale.setScalar(0);
          if (p && p.age < p.life) {
            live++; p.age += dt; p.vx *= dr; p.vz *= dr; p.vy = p.vy * dr - K.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.ride?.vx || p.ride?.vz) { p.x += p.ride.vx * dt; p.z += p.ride.vz * dt; p.floor = p.ride.y + (p.floor > -1e6 ? 0.04 : -1e9); } const down = p.y <= p.floor;
            if (down) { p.y = p.floor; if (K.b && p.vy < -0.8) p.vy *= -K.b; else p.vy = 0; p.vx *= 0.9; p.vz *= 0.9; }
            const still = down && Math.abs(p.vy) < 0.5; if (!still) { p.rx += p.w * dt; p.ry += p.w * 0.6 * dt; } else if (K.sway) { p.rx = -Math.PI / 2; p.ry = 0; }
            if (K.sway && !still) { p.x += Math.sin(p.age * 3 + p.p) * K.sway * 0.5 * dt; p.z += Math.cos(p.age * 2.6 + p.p) * K.sway * 0.5 * dt; }
            const f = p.age / p.life; o.scale.setScalar(p.size * (K.glow ? 1 - f * f : Math.min(1, (1 - f) * 6))); o.position.set(p.x, p.y, p.z); o.rotation.set(p.rx, p.ry, p.rz);
          }
          o.updateMatrix(); S.m.setMatrixAt(i, o.matrix);
        }
        S.m.instanceMatrix.needsUpdate = true; if (!live) { S.m.visible = false; S.m.count = 0; S.at = 0; S.L.length = 0; }
      }
    },
  };
}
