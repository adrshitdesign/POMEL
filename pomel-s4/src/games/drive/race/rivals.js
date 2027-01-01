// Course en direct : les autres voitures à l'écran (modèles légers), avec leur peinture, leur déco et une étiquette de nom.
import * as THREE from 'three';
import { CARS } from '../cars.js';
import { loadCar } from '../car.js';
import { mergeCar } from '../light.js';
import { createLivery } from '../livery.js';
import { twirl } from './items.js';

export function nameTag(name, color, big = false) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), font = '700 40px system-ui, sans-serif'; g.font = font;
  const w = Math.min(520, Math.ceil(g.measureText(name).width) + 62); c.width = w; c.height = 64;
  g.fillStyle = 'rgba(8,12,11,.78)'; g.beginPath(); g.roundRect(0, 0, w, 64, 14); g.fill(); g.fillStyle = color; g.beginPath(); g.roundRect(12, 14, 10, 36, 5); g.fill();
  g.font = font; g.fillStyle = '#F4EFE6'; g.textBaseline = 'middle'; g.fillText(name, 36, 34, w - 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false })), k = big ? 0.011 : 0.0085; s.scale.set(w * k, 64 * k, 1); return s;
}
export const colorOf = (look) => look.d?.team?.c1 || look.p || '#d9dbe0';

export async function createRivals({ scene, loader, base, sit, night, list }) {
  const tex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(0.3, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const glow = (c, op) => new THREE.SpriteMaterial({ map: tex, color: new THREE.Color(c).multiplyScalar(1.6), transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const red = glow('#ff2a20', night ? 0.9 : 0.3), whites = glow('#fff2d8', night ? 0.9 : 0.25);
  const made = await Promise.all(list.map(async (c) => {
    const cfg = CARS.find((x) => x.id === c.look.c) || CARS[0], car = await loadCar(loader, cfg, `${base}leger/${cfg.file}`);
    if (c.look.p) car.paints.forEach((m) => m.color.set(c.look.p));
    await createLivery(car).set({ ...c.look.d, neon: null }, 1);
    // la caisse est réunie par matière ; les roues restent à part pour tourner
    car.wheels.forEach((w) => (w.steer.visible = false)); const parts = mergeCar(car); car.wheels.forEach((w) => (w.steer.visible = true));
    const g = new THREE.Group(); parts.forEach(({ geometry, material }) => { const m = new THREE.Mesh(geometry, material); m.castShadow = !material.transparent; m.receiveShadow = true; m.renderOrder = material.userData.order || 0; g.add(m); });
    car.wheels.forEach((w) => g.add(w.steer));
    const z = car.dims.z / 2, x = car.dims.x * 0.36, white = c.look.d?.phares ? glow(c.look.d.phares, night ? 0.95 : 0.6) : whites; for (const [m, sx, sy, sz, k] of [[red, x, 0.72, -z, 0.8], [red, -x, 0.72, -z, 0.8], [white, x, 0.66, z, 0.8], [white, -x, 0.66, z, 0.8]]) { const s = new THREE.Sprite(m); s.position.set(sx, sy, sz); s.scale.setScalar(k); g.add(s); }
    const tag = nameTag(c.look.n, colorOf(c.look)); tag.position.set(0, car.dims.y + 0.75, 0); g.add(tag);
    g.visible = false; scene.add(g);
    return [c.u, { g, tag, wheels: car.wheels, radius: car.radius, roll: 0, x: null, z: null }];
  }));
  const by = new Map(made);
  return {
    by,
    update(dt, cars, cam) {
      for (const [u, r] of by) {
        const c = cars.find((q) => (q.u || q.id) === u); r.g.visible = !!c && !c.gone; if (!r.g.visible) continue;
        sit(r.g, c.idx, c.x, c.z, c.head + twirl(c.tw)); const d = Math.hypot(c.x - cam.x, c.z - cam.z);
        if (r.x != null) { const m = (c.x - r.x) * Math.sin(c.head) + (c.z - r.z) * Math.cos(c.head); if (Math.abs(m) < 5) r.roll += m / r.radius; } r.x = c.x; r.z = c.z;
        for (const w of r.wheels) w.spin.rotation.x = r.roll;
        r.tag.visible = d > 5 && d < 90; r.tag.material.opacity = Math.min(1, (d - 5) / 4, (90 - d) / 25);
      }
    },
    // sur le podium : les étiquettes s'effacent, le nom est écrit sur la marche
    get(u) { return by.get(u)?.g || null; },
    tags(on) { for (const r of by.values()) r.tag.visible = on; },
    dispose() { for (const r of by.values()) { scene.remove(r.g); r.g.traverse((o) => { o.geometry?.dispose?.(); [].concat(o.material || []).forEach((m) => { m.map?.dispose?.(); m.dispose?.(); }); }); } by.clear(); },
  };
}
