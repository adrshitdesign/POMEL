// Traces de pneus : un ruban continu par roue, qui suit la route et se fond au début et à la fin. Styles achetés au garage (objets « traces »).
// Un style = un seul appel de dessin, quel que soit le nombre de voitures. Images dessinées au canvas (aucun fichier à charger).
import * as THREE from 'three';

const W = 128, H = 256, rnd = (i, j = 0) => { const x = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return x - Math.floor(x); };
const wave = (g, w, amp, seed, col) => { g.fillStyle = col; g.beginPath(); for (const s of [-1, 1]) for (let k = 0; k <= 32; k++) { const y = (s < 0 ? k : 32 - k) * 8, a = (y / H) * Math.PI * 2; g.lineTo(W / 2 + s * (w / 2 + amp * (Math.sin(a * 2 + seed + s) * 0.6 + Math.sin(a * 5 + seed * 2 + s * 2) * 0.4)), y); } g.fill(); };
const slice = (g, r) => { const c = (q, f) => { g.fillStyle = f; g.beginPath(); g.arc(0, 0, q, 0, 7); g.fill(); }; c(r, '#F2A93B'); c(r * 0.88, '#F6E7CF'); g.fillStyle = '#FF6F7C'; for (let i = 0; i < 9; i++) { g.rotate((Math.PI * 2) / 9); g.beginPath(); g.moveTo(0, -r * 0.1); g.arc(0, 0, r * 0.78, -Math.PI / 2 - 0.29, -Math.PI / 2 + 0.29); g.fill(); } };
// w : largeur (m) ; l : longueur d'un motif (m) ; a : force ; glow : lumineux, même la nuit ; life : s'efface après (s) ; anim : ondule
const STYLES = {
  gomme: { w: 0.25, l: 1.6, a: 0.8, draw: (g) => { for (let x = 8; x < 120; x += 2) { const rib = Math.abs(((x - 8) % 28) - 14) > 11 ? 0.25 : 1; for (let y = 0; y < H; y += 16) { g.fillStyle = `rgba(10,10,11,${rib * (0.42 + 0.5 * rnd(x, y))})`; g.fillRect(x, y, 2, 16); } } for (let i = 0; i < 260; i++) { g.clearRect(8 + rnd(i) * 112, rnd(i, 2) * H, 1 + rnd(i, 3) * 3, 1 + rnd(i, 4) * 6); } const q = g.createLinearGradient(0, 0, W, 0); q.addColorStop(0, '#000'); q.addColorStop(0.16, 'transparent'); q.addColorStop(0.84, 'transparent'); q.addColorStop(1, '#000'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = q; g.fillRect(0, 0, W, H); } },
  surligneur: { w: 0.34, l: 3, a: 0.86, draw: (g) => { g.fillStyle = '#E9FF2E'; g.fillRect(8, 0, 112, H); for (let x = 8; x < 120; x += 3) { g.fillStyle = `rgba(190,214,0,${0.34 * rnd(x)})`; g.fillRect(x, 0, 3, H); } g.fillStyle = 'rgba(170,196,0,.55)'; g.fillRect(8, 0, 5, H); g.fillRect(115, 0, 5, H); } },
  jus: { w: 0.46, l: 2.4, a: 0.95, draw: (g) => { wave(g, 92, 13, 1, '#D93A52'); wave(g, 80, 12, 1.1, '#FF6F7C'); wave(g, 40, 10, 2.4, '#FF9A8E'); for (let i = 0; i < 12; i++) { const x = 34 + rnd(i) * 60, y = (i + rnd(i, 1) * 0.7) * 21; g.fillStyle = i % 3 ? 'rgba(255,255,255,.55)' : '#F6E3B4'; g.beginPath(); if (i % 3) g.arc(x, y, 2 + rnd(i, 4) * 5, 0, 7); else g.ellipse(x, y, 4, 8, rnd(i, 2) * 3, 0, 7); g.fill(); } } },
  pattes: { w: 0.44, l: 1.15, a: 1, draw: (g) => { for (const [x, y, a] of [[40, 66, -0.14], [88, 194, 0.14]]) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#FF8A1F'; g.strokeStyle = '#FF8A1F'; g.lineJoin = 'round'; g.lineWidth = 8; g.beginPath(); g.moveTo(0, 42); g.lineTo(-29, -26); g.quadraticCurveTo(-15, -18, -11, -24); g.lineTo(0, -40); g.lineTo(11, -24); g.quadraticCurveTo(15, -18, 29, -26); g.closePath(); g.fill(); g.stroke(); g.strokeStyle = '#D9620A'; g.lineWidth = 4; for (const t of [[-22, -18], [0, -30], [22, -18]]) { g.beginPath(); g.moveTo(0, 34); g.lineTo(...t); g.stroke(); } g.restore(); } } },
  tranches: { w: 0.44, l: 1, a: 1, draw: (g) => { for (const [x, y, a] of [[64, 64, 0], [64, 192, 0.3]]) { g.save(); g.translate(x, y); g.rotate(a); slice(g, 54); g.restore(); } } },
  piano: { w: 0.44, l: 1.9, a: 1, draw: (g) => { g.fillStyle = '#16171B'; g.fillRect(6, 0, 116, H); for (let i = 0; i < 7; i++) { g.fillStyle = '#F8F5EC'; g.fillRect(10, (i * H) / 7 + 1.5, 108, H / 7 - 3); } g.fillStyle = '#16171B'; for (const i of [1, 2, 4, 5, 6]) g.fillRect(10, (i * H) / 7 - 9, 66, 18); } },
  neon: { w: 0.46, l: 4, a: 1, glow: 1, life: 16, draw: (g) => { const q = g.createLinearGradient(0, 0, W, 0); for (const [p, c] of [[0, 'rgba(41,216,255,0)'], [0.34, 'rgba(41,216,255,.4)'], [0.44, 'rgba(120,236,255,1)'], [0.5, '#fff'], [0.56, 'rgba(120,236,255,1)'], [0.66, 'rgba(41,216,255,.4)'], [1, 'rgba(41,216,255,0)']]) q.addColorStop(p, c); g.fillStyle = q; g.fillRect(0, 0, W, H); } },
  flammes: { w: 0.66, l: 1.5, a: 1, glow: 1, life: 5, anim: 1, draw: (g) => { for (const [w, c, n] of [[112, '#C4200A', 0], [84, '#FF6A13', 2], [52, '#FFC12E', 4], [22, '#FFF6C8', 6]]) { g.fillStyle = c; for (let i = 0; i < 9; i++) for (const o of [-H, 0, H]) { const y = ((i + rnd(i, n)) / 9) * H + o, x = W / 2 + (rnd(i, n + 1) - 0.5) * w * 0.5, r = w * (0.2 + 0.12 * rnd(i, n + 2)); g.beginPath(); g.moveTo(x - r, y); g.quadraticCurveTo(x - r * 0.9, y + r, x, y + r); g.quadraticCurveTo(x + r, y + r, x + r, y); g.quadraticCurveTo(x + r * 0.5, y - r, x + (rnd(i, n + 3) - 0.5) * r * 2, y - r * 2.6); g.quadraticCurveTo(x - r * 0.4, y - r, x - r, y); g.fill(); } } } },
  arc: { w: 0.5, l: 1, a: 0.95, draw: (g) => { ['#FF4F81', '#FF9A3D', '#F5CF4A', '#4CE08A', '#29B6E8', '#9B5CFF'].forEach((c, i) => { g.fillStyle = c; g.fillRect(10 + i * 18, 0, 18.5, H); }); } },
};
export const MARKS = Object.keys(STYLES).filter((k) => k !== 'gomme');
export const markThumb = (id) => { const c = document.createElement('canvas'); c.width = W; c.height = H; STYLES[id]?.draw(c.getContext('2d')); return c.toDataURL(); };

const SEG = 1500;
export function createMarks(scene, { dim = 1 } = {}) {
  const sets = {}, pens = new Map(); let now = 0;
  const need = (id) => sets[id] ||= (() => {
    const S = STYLES[id], c = document.createElement('canvas'); c.width = W; c.height = H; S.draw(c.getContext('2d'));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    const g = new THREE.BufferGeometry(), at = (n, k) => { const a = new THREE.BufferAttribute(new Float32Array(SEG * 4 * k), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }, idx = []; for (let i = 0; i < SEG; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); g.setIndex(idx); g.setDrawRange(0, 0);
    const pos = at('position', 3), uv = at('uv', 2), al = at('ink', 2), mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: t }, now: { value: 0 }, life: { value: S.life || 0 }, k: { value: S.glow ? 1.5 : dim }, anim: { value: S.anim || 0 }, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog) },
      vertexShader: 'attribute vec2 ink; varying vec2 vU; varying vec2 vI;\n#include <fog_pars_vertex>\nvoid main() { vU = uv; vI = ink; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
      fragmentShader: `uniform sampler2D map; uniform float now, life, k, anim; varying vec2 vU; varying vec2 vI;\n#include <fog_pars_fragment>\nvoid main() {
        float age = now - vI.y, fade = life > 0.0 ? 1.0 - smoothstep(0.35, 1.0, age / life) : 1.0; vec2 u = vU;
        if (anim > 0.5) { u.x = 0.5 + (u.x - 0.5) * (1.0 + 0.9 * (1.0 - fade)) + 0.07 * sin(u.y * 19.0 + now * 11.0) * sin(u.y * 7.0 - now * 6.0); u.y += now * 0.35; }
        vec4 t = texture2D(map, u); float e = anim > 0.5 ? smoothstep(0.0, 0.12, u.x) * smoothstep(1.0, 0.88, u.x) : 1.0;
        gl_FragColor = vec4(t.rgb * k, t.a * vI.x * fade * e); if (gl_FragColor.a < 0.01) discard;\n#include <tonemapping_fragment>\n#include <fog_fragment>\n}`,
      transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, blending: id === 'neon' ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 1; scene.add(m); return { S, g, m, mat, pos, uv, al, at: 0, n: 0 };
  })();
  const clear = () => { pens.clear(); for (const s of Object.values(sets)) { s.at = s.n = 0; s.g.setDrawRange(0, 0); } };
  return {
    // pen : une roue ; (x, y, z) : où elle touche le sol ; k : force (0 : la roue ne marque plus). step : longueur d'un morceau (m)
    draw(pen, id, x, y, z, k, step = 0.3) {
      let p = pens.get(pen); if (!(k > 0) || !STYLES[id] || (p && p.id !== id)) { pens.delete(pen); if (!(k > 0) || !STYLES[id]) return; p = null; }
      if (!p) { pens.set(pen, { id, x, y, z, v: 0, a: 0, l: null }); return; }
      const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < step) return; if (d > 4) { pens.set(pen, { id, x, y, z, v: 0, a: 0, l: null }); return; }
      const s = need(id), w = s.S.w / 2, nx = (-dz / d) * w, nz = (dx / d) * w, L = p.l || [p.x + nx, p.y, p.z + nz, p.x - nx, p.y, p.z - nz], R = [x + nx, y, z + nz, x - nx, y, z - nz], v1 = p.v + d / s.S.l, a = Math.min(1, k) * s.S.a, i = s.at;
      s.pos.array.set([...L, ...R], i * 12); s.uv.array.set([0, p.v, 1, p.v, 0, v1, 1, v1], i * 8); s.al.array.set([p.a, now, p.a, now, a, now, a, now], i * 8);
      for (const [b, n] of [[s.pos, 12], [s.uv, 8], [s.al, 8]]) { b.addUpdateRange(i * n, n); b.needsUpdate = true; } // seul le nouveau morceau part vers la carte graphique
      s.at = (i + 1) % SEG; s.n = Math.max(s.n, i + 1); s.g.setDrawRange(0, s.n * 6); Object.assign(p, { x, y, z, v: v1, a, l: R });
    },
    update(dt) { now += dt; for (const s of Object.values(sets)) s.mat.uniforms.now.value = now; },
    clear,
  };
}
