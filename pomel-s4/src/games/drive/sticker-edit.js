// Garage : poser les autocollants au doigt ou à la souris, directement sur la voiture.
// Glisser = déplacer ; deux doigts = taille et rotation ; molette = taille ; Maj + molette = rotation.
// task() renvoie { list, sel, on(type, valeurs) } pendant le réglage, sinon null. Toucher la voiture ailleurs la fait tourner comme d'habitude.
import * as THREE from 'three';

export function createStickerEdit({ canvas, camera, car, task }) {
  const ray = new THREE.Raycaster(), v = new THREE.Vector3(), fingers = new Map(); let move = null, pinch = null, wheelT = 0;
  const pickAt = (x, y) => { const r = canvas.getBoundingClientRect(), c = car(); if (!c?.livery) return null; ray.setFromCamera({ x: ((x - r.left) / r.width) * 2 - 1, y: 1 - ((y - r.top) / r.height) * 2 }, camera); return c.livery.pick(ray.ray); };
  const two = () => { const [a, b] = [...fingers.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x) }; };
  return {
    // vrai si le geste est pour un autocollant
    down(e) {
      const t = task(); if (!t) return false; fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (fingers.size === 2 && t.list[t.sel]) { move = null; pinch = { ...two(), size: t.list[t.sel][7], rot: t.list[t.sel][8], side: t.list[t.sel][4] }; return true; }
      const h = pickAt(e.clientX, e.clientY); if (!h || h.on < 0) return false;
      if (h.on !== t.sel) t.on('sel', h.on);
      const r = canvas.getBoundingClientRect(), c = car().livery.spot(h.on, h.side, v); if (!c) return false; c.project(camera);
      move = { id: e.pointerId, side: h.side, dx: r.left + ((c.x + 1) / 2) * r.width - e.clientX, dy: r.top + ((1 - c.y) / 2) * r.height - e.clientY, moved: false }; return true;
    },
    move(e) {
      const t = task(); if (!t) return false; if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && fingers.size === 2) { const q = two(); t.on('turn', pinch.size * (q.d / Math.max(20, pinch.d)), pinch.rot - (q.a - pinch.a)); return true; }
      if (!move || move.id !== e.pointerId) { if (e.pointerType === 'mouse' && !e.buttons) { const h = pickAt(e.clientX, e.clientY); canvas.style.cursor = h?.on >= 0 ? 'move' : ''; } return false; }
      const h = pickAt(e.clientX + move.dx, e.clientY + move.dy); if (h) { const a = h.at; if (move.side < 0) { a[0] = -a[0]; a[3] = -a[3]; } move.moved = true; t.on('move', a); } return true;
    },
    up(e) { const was = move?.moved || pinch; fingers.delete(e.pointerId); if (move?.id === e.pointerId) move = null; if (fingers.size < 2) pinch = null; if (was && !fingers.size) task()?.on('end'); },
    wheel(e) {
      const t = task(), s = t?.list[t.sel]; if (!s || pickAt(e.clientX, e.clientY)?.on !== t.sel) return; e.preventDefault(); const k = -(e.deltaY || e.deltaX) / 100;
      if (e.shiftKey) t.on('turn', s[7], s[8] + k * 0.09); else t.on('turn', s[7] * (1 + k * 0.08), s[8]); clearTimeout(wheelT); wheelT = setTimeout(() => task()?.on('end'), 250);
    },
    // où se pose un nouvel autocollant : au milieu de ce qu'on voit de la voiture
    center(shift = 0) { const c = car(); if (!c?.livery) return null; v.set(0, c.dims.y * 0.42, 0); c.body.localToWorld(v); v.project(camera); ray.setFromCamera({ x: v.x + shift, y: v.y }, camera); return c.livery.pick(ray.ray)?.at || null; },
    stop() { move = pinch = null; fingers.clear(); canvas.style.cursor = ''; },
  };
}
