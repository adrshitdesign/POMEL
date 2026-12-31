// Monde de Pomel Drive : ciel (sky.js), circuit (route, vibreurs, bas-côtés, muret), réverbères, portique
// de départ et tribune, puis le décor du thème : quartiers 3D (ville) ou décor procédural (scenery.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AMBIANCES } from './tracks.js';
import { buildTheme } from './scenery.js';
import { buildSky } from './sky.js';
import { tileNoise, normalTexture } from './terrain.js';
import { plant, floraUpdate } from './flora.js';

export const HW = 6.5, CURB = 1.0, WALK = 5;   // demi-largeur de route, vibreur, trottoir (m)
export const N = 1400;                          // échantillons le long du circuit
const CLEAR = HW + CURB + WALK + 1.5;

// ── Circuit (remis à la longueur voulue : les chronos restent comparables) ──
const curveOf = (ctrl, k = 1) => new THREE.CatmullRomCurve3(ctrl.map(([x, z]) => new THREE.Vector3(x * k, 0, z * k)), true, 'centripetal');
export function buildTrack(ctrl, lapM) {
  const curve = curveOf(ctrl, lapM / curveOf(ctrl).getLength());
  const P = [], T = [], NR = [], DIST = [];
  let len = 0;
  for (let i = 0; i < N; i++) {
    const p = curve.getPointAt(i / N), t = curve.getTangentAt(i / N);
    P.push(p); T.push(t); NR.push(new THREE.Vector3(-t.z, 0, t.x)); // normale vers la droite (vue du conducteur)
    if (i) len += p.distanceTo(P[i - 1]);
    DIST.push(len);
  }
  len += P[0].distanceTo(P[N - 1]);
  // Relief : l'altitude des points de contrôle, en pentes régulières raccordées en douceur (filtre d'environ 28 m).
  // H : altitude, SL : pente dans le sens de la course (0,08 = 8 %), KV : courbure verticale (bosse < 0, creux > 0).
  const alt = ctrl.some((c) => c[2]), ds = len / N, H = new Float64Array(N), SL = new Float64Array(N), KV = new Float64Array(N);
  if (alt) {
    const n = ctrl.length, raw = P.map((_, i) => { const t = curve.getUtoTmapping(i / N) * n, k = Math.floor(t) % n, f = t - Math.floor(t); return (ctrl[k][2] || 0) * (1 - f) + (ctrl[(k + 1) % n][2] || 0) * f; });
    const sg = 28 / ds, R = Math.ceil(sg * 3), w = Array.from({ length: 2 * R + 1 }, (_, k) => Math.exp(-0.5 * ((k - R) / sg) ** 2)), sum = w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < N; i++) { let v = 0; for (let k = -R; k <= R; k++) v += raw[(i + k + N) % N] * w[k + R]; H[i] = v / sum; }
    for (let i = 0; i < N; i++) SL[i] = (H[(i + 1) % N] - H[(i - 1 + N) % N]) / (2 * ds);
    for (let i = 0; i < N; i++) KV[i] = (SL[(i + 3) % N] - SL[(i - 3 + N) % N]) / (6 * ds);
  }
  // altitude de la chaussée en (x, z), près du point i (la route est toujours à plat en travers)
  const roadY = (i, x, z) => (alt ? H[i] + SL[i] * Math.max(-8, Math.min(8, (x - P[i].x) * T[i].x + (z - P[i].z) * T[i].z)) : 0);
  const dist = (x, z) => { let b = 1e12; for (let i = 0; i < N; i += 3) { const dx = P[i].x - x, dz = P[i].z - z, d = dx * dx + dz * dz; if (d < b) b = d; } return Math.sqrt(b); };
  const xs = P.map((p) => p.x), zs = P.map((p) => p.z);
  const bounds = { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
  return { P, T, NR, DIST, alt, H, SL, KV, roadY, length: len, dist, bounds, center: { x: (bounds.minX + bounds.maxX) / 2, z: (bounds.minZ + bounds.maxZ) / 2 } };
}

// ── Textures de la route (canvas, rien à télécharger) ──
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
// cover : 'neige' (chaussée blanche, traces de roues dégagées) ou 'sable' (sable poussé sur les bords)
function asphalt(renderer, wet, cover = null) {
  const S = 1024, big = tileNoise(128, 4, 4, 21), mid = tileNoise(256, 16, 3, 22);
  const col = canvas(S, S), g = col.getContext('2d'), img = g.createImageData(S, S);
  const rough = canvas(S / 2, S / 2), rg = rough.getContext('2d'), rimg = rg.createImageData(S / 2, S / 2);
  const wear = (u) => Math.exp(-(((u - 0.3) / 0.07) ** 2)) + Math.exp(-(((u - 0.7) / 0.07) ** 2)); // traces des roues
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, b = big[((y >> 3) & 127) * 128 + ((x >> 3) & 127)], m = mid[((y >> 2) & 255) * 256 + ((x >> 2) & 255)];
    let v = 0.31 + (b - 0.5) * 0.09 + (m - 0.5) * 0.05 + (Math.random() - 0.5) * 0.11 - wear(u) * 0.035;
    if (Math.random() < 0.012) v += 0.18 * Math.random(); // gravillons clairs
    const k = (y * S + x) * 4, c = Math.max(0, Math.min(1, v)) * 255;
    img.data[k] = c * 0.96; img.data[k + 1] = c * 0.97; img.data[k + 2] = c; img.data[k + 3] = 255;
    if (cover) { // neige tassée sauf dans les traces de roues ; sable poussé par le vent sur les bords
      const e = Math.abs(u - 0.5) * 2, q = cover === 'neige' ? 0.92 - wear(u) * 0.62 + (b - 0.5) * 0.9 : (e - 0.7) * 2.6 + (b - 0.5) * 2.2 + (m - 0.5) * 0.6;
      const f = Math.max(0, Math.min(cover === 'neige' ? 0.94 : 0.85, q)), l = 0.94 + (m - 0.5) * 0.14 + (Math.random() - 0.5) * 0.05, C = cover === 'neige' ? [214, 223, 234] : [205, 164, 112];
      for (let i = 0; i < 3; i++) img.data[k + i] += (C[i] * l - img.data[k + i]) * f;
    }
  }
  for (let y = 0; y < S / 2; y++) for (let x = 0; x < S / 2; x++) {
    const u = (x * 2) / S, b = big[((y >> 2) & 127) * 128 + ((x >> 2) & 127)];
    const r = (wet ? 0.5 : 0.9) - wear(u) * 0.14 - (wet ? Math.max(0, b - 0.55) * 1.6 : 0); // flaques sur route mouillée
    const k = (y * (S / 2) + x) * 4, c = Math.max(0.06, Math.min(1, r)) * 255;
    rimg.data[k] = rimg.data[k + 1] = rimg.data[k + 2] = c; rimg.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0); rg.putImageData(rimg, 0, 0);
  // fissures et rustines
  g.strokeStyle = 'rgba(10,10,12,.55)'; g.lineWidth = 1.5;
  for (let i = 0; i < 14; i++) { let x = Math.random() * S, y = Math.random() * S; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (Math.random() - 0.5) * 60; y += Math.random() * 40; g.lineTo(x, y); } g.stroke(); }
  for (let i = 0; i < 3; i++) { g.fillStyle = `rgba(20,20,22,${0.18 + Math.random() * 0.12})`; g.fillRect(Math.random() * S * 0.8, Math.random() * S * 0.8, 60 + Math.random() * 140, 80 + Math.random() * 200); }
  // marquages (un peu usés ; presque effacés sous la neige) : lignes de rive pleines, axe en pointillés
  const paint = (x, w, y0, y1) => { for (let y = y0; y < y1; y += 2) { g.fillStyle = `rgba(236,232,222,${(0.72 + Math.random() * 0.2) * (cover === 'neige' ? 0.25 : 1)})`; g.fillRect(x, y, w, 2); rg.fillStyle = 'rgb(130,130,130)'; rg.fillRect(x / 2, y / 2, w / 2, 1); } };
  paint(S * 0.035, S * 0.016, 0, S); paint(S * 0.949, S * 0.016, 0, S); paint(S * 0.494, S * 0.012, 0, S * 0.42);
  const mk = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t; };
  // grain du bitume : quelques centimètres (la texture fait 13 m de large, d'où la répétition)
  const n = normalTexture(256, 24, 0.9, 31); n.anisotropy = renderer.capabilities.getMaxAnisotropy(); n.repeat.set(7, 7);
  return { map: mk(col, true), roughnessMap: mk(rough, false), normalMap: n };
}
const tex = (renderer, w, h, draw, repeat = true) => { const c = canvas(w, h); draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t; };
const speckle = (g, w, h, base, amp, n, cols = ['255,255,255', '0,0,0']) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${cols[(Math.random() * cols.length) | 0]},${Math.random() * amp})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); } };

// Couleur du sol vue dans les reflets (environnement)
const GROUND = { verger: 0x3c4a28, vignes: 0x46482a, neige: 0xb9c4d0, desert: 0xb98d58, foret: 0x2a3322, corniche: 0x6a6450, port: 0x3a3a3c, ville: 0x3a3a3c };
const FOG = { couchant: 0.00072, matin: 0.0008, heureBleue: 0.00095, nuit: 0.00115, brume: 0.0028, zenith: 0.0006 };

export function buildWorld(renderer, scene, track, amb = AMBIANCES.couchant, theme = 'ville', ambId = 'couchant') {
  const city = theme === 'ville' || theme === 'port', green = ['verger', 'foret', 'vignes', 'neige'].includes(theme);
  const { P, T, NR, DIST, H } = track;
  // Soleil, ciel, nuages, lumière d'environnement, brouillard qui fond l'horizon
  const sun = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(amb.elev), THREE.MathUtils.degToRad(amb.azim));
  renderer.toneMappingExposure = amb.exposure;
  const sky = buildSky(renderer, scene, amb, ambId, sun, GROUND[theme]);
  scene.fog = new THREE.FogExp2(amb.fog, FOG[ambId] || 0.0009);
  // sous l'horizon (heure bleue, nuit), la lumière principale vient d'en haut (lune / ciel)
  if (amb.elev > 90) sun.setFromSphericalCoords(1, THREE.MathUtils.degToRad(50), THREE.MathUtils.degToRad(amb.azim));
  const sunLight = new THREE.DirectionalLight(amb.sun, amb.sunI);
  sunLight.castShadow = true; sunLight.shadow.mapSize.set(2048, 2048);
  Object.assign(sunLight.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, near: 1, far: 420 });
  sunLight.shadow.bias = -0.0004; sunLight.shadow.normalBias = 0.035;
  scene.add(sunLight, sunLight.target, new THREE.HemisphereLight(amb.hemiSky, amb.hemiGround, amb.hemiI));

  // ── Route ──
  const wet = !!amb.night || !!track.wet;
  const road = asphalt(renderer, wet, { neige: 'neige', desert: 'sable' }[theme]);
  const ribbon = (a, b, y, mat, vScale, shadow = true) => {
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const k = i % N, p = P[k], n = NR[k], d = i === N ? track.length : DIST[k];
      const h = y + H[k];
      pos.push(p.x + n.x * a, h, p.z + n.z * a, p.x + n.x * b, h, p.z + n.z * b);
      uv.push(0, d / vScale, 1, d / vScale);
      if (i < N) { const j = i * 2; idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = shadow; scene.add(m); return m;
  };
  const roadMat = new THREE.MeshStandardMaterial({ ...road, roughness: 1, normalScale: new THREE.Vector2(0.3, 0.3), envMapIntensity: wet ? 1.4 : 0.8 });
  ribbon(-HW, HW, 0.02, roadMat, 12);
  const curb = tex(renderer, 64, 128, (g, w, h) => { g.fillStyle = '#e2ded6'; g.fillRect(0, 0, w, h); g.fillStyle = '#b8262e'; g.fillRect(0, 0, w, h / 2); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(w - 6, 0, 6, h); });
  const curbMat = new THREE.MeshStandardMaterial({ map: curb, roughness: 0.6 });
  ribbon(HW, HW + CURB, 0.06, curbMat, 2.4); ribbon(-HW - CURB, -HW, 0.06, curbMat, 2.4);
  // bas-côtés : trottoir dallé en ville et au port, gravier clair sur la corniche ; à la campagne et en forêt,
  // c'est le terrain lui-même (accotement peint dans sa texture) qui borde la route
  const walk = theme === 'corniche'
    ? tex(renderer, 256, 256, (g, w, h) => speckle(g, w, h, '#b9ae92', 0.3, 22000, ['255,255,240', '90,80,60', '140,130,100']))
    : city ? tex(renderer, 256, 256, (g, w, h) => { speckle(g, w, h, '#8a8781', 0.12, 6000); g.strokeStyle = 'rgba(40,40,40,.35)'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(0, i * h / 4); g.lineTo(w, i * h / 4); g.stroke(); g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, h); g.stroke(); } }) : null;
  if (walk) { const walkMat = new THREE.MeshStandardMaterial({ map: walk, roughness: wet ? 0.6 : 0.95 }); ribbon(HW + CURB, HW + CURB + WALK, theme === 'corniche' ? 0.04 : 0.16, walkMat, 5); ribbon(-HW - CURB - WALK, -HW - CURB, theme === 'corniche' ? 0.04 : 0.16, walkMat, 5); }
  if (amb.neon) { // bandes néon au bord des trottoirs
    const edge = HW + CURB + WALK;
    ribbon(edge - 0.6, edge, 0.2, new THREE.MeshBasicMaterial({ color: new THREE.Color(amb.neon[0]).multiplyScalar(2.2), fog: false }), 1, false);
    ribbon(-edge, -edge + 0.6, 0.2, new THREE.MeshBasicMaterial({ color: new THREE.Color(amb.neon[1]).multiplyScalar(2.2), fog: false }), 1, false);
  }
  if (theme === 'ville') { // les autres décors posent leur propre sol (scenery.js)
    const slab = tex(renderer, 256, 256, (g, w, h) => { speckle(g, w, h, '#5d5a52', 0.14, 14000); g.strokeStyle = 'rgba(30,30,30,.25)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h); });
    slab.repeat.set(600, 600);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: slab, roughness: 1 }));
    ground.position.y = -0.03; ground.receiveShadow = true; scene.add(ground);
  }
  const startTex = tex(renderer, 128, 32, (g) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#eee'; g.fillRect(i * 8, j * 8, 8, 8); } }, false);
  const start = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: startTex, roughness: 0.8 }));
  start.position.copy(P[0]).setY(0.03 + H[0]); start.rotation.y = Math.atan2(T[0].x, T[0].z); start.receiveShadow = true; scene.add(start);

  // ── Réverbères (instanciés) ──
  const lamps = [];
  const lampStep = city ? 20 : theme === 'corniche' ? 40 : 0; // pas de réverbères en pleine campagne ni en forêt
  if (lampStep) for (let i = 0; i < N; i += lampStep) for (const side of [1, -1]) { const o = HW + CURB + 0.8; lamps.push({ y: H[i], x: P[i].x + NR[i].x * o * side, z: P[i].z + NR[i].z * o * side, rot: Math.atan2(NR[i].x * -side, NR[i].z * -side) }); }
  const metal = new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.45, metalness: 0.7 });
  const bulb = new THREE.MeshStandardMaterial({ color: 0xfff1d0, emissive: 0xffd9a0, emissiveIntensity: amb.lamps * 1.6 });
  if (lamps.length) for (const [geo, mat] of [[new THREE.CylinderGeometry(0.08, 0.12, 7, 8).translate(0, 3.5, 0), metal], [new THREE.BoxGeometry(0.1, 0.1, 1.6).translate(0, 7, 0.8), metal], [new THREE.BoxGeometry(0.35, 0.12, 0.6).translate(0, 6.92, 1.5), bulb]]) {
    const im = new THREE.InstancedMesh(geo, mat, lamps.length); im.castShadow = mat === metal;
    const o = new THREE.Object3D();
    lamps.forEach((l, k) => { o.position.set(l.x, 0.16 + l.y, l.z); o.rotation.set(0, l.rot, 0); o.updateMatrix(); im.setMatrixAt(k, o.matrix); });
    im.computeBoundingSphere(); scene.add(im);
  }
  // De nuit : halo de lumière sous chaque réverbère (disque additif, pas de vraie lumière)
  if (amb.lamps >= 4 && lamps.length) {
    const glow = tex(renderer, 128, 128, (g, w, h) => { const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); r.addColorStop(0, 'rgba(255,214,150,.9)'); r.addColorStop(0.45, 'rgba(255,190,120,.3)'); r.addColorStop(1, 'rgba(255,180,110,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); }, false);
    const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(16, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: Math.min(0.42, (amb.lamps - 3) / 8) }), lamps.length);
    const o = new THREE.Object3D();
    lamps.forEach((l, k) => { o.position.set(l.x + Math.sin(l.rot) * 3, 0.24 + l.y, l.z + Math.cos(l.rot) * 3); o.updateMatrix(); im.setMatrixAt(k, o.matrix); });
    im.computeBoundingSphere(); im.renderOrder = 1; scene.add(im);
  }

  // ── Muret au bord de la piste (c'est lui qui arrête la voiture : voir la physique) ──
  const wallTex = green ? tex(renderer, 512, 64, (g, w, h) => { // glissière de sécurité, poteaux et catadioptres
    g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, w, h); g.fillStyle = '#2e2a22'; g.fillRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, h * 0.2, 0, h * 0.7); gr.addColorStop(0, '#e3e7ea'); gr.addColorStop(0.35, '#9aa1a6'); gr.addColorStop(0.5, '#cdd2d6'); gr.addColorStop(0.65, '#8a9196'); gr.addColorStop(1, '#b9bec2');
    g.fillStyle = gr; g.fillRect(0, h * 0.2, w, h * 0.5);
    for (let i = 0; i < 4; i++) { g.fillStyle = '#4a4f54'; g.fillRect(i * w / 4 + 4, h * 0.15, 10, h * 0.85); g.fillStyle = '#F5CF4A'; g.fillRect(i * w / 4 + w / 8, h * 0.38, 12, 8); }
  }) : theme === 'corniche' ? tex(renderer, 512, 64, (g, w, h) => { // muret de pierres sèches
    g.fillStyle = '#8f8169'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) for (let x = -((y / 16) % 2) * 12; x < w; x += 20 + Math.random() * 14) { const c = 170 + Math.random() * 50; g.fillStyle = `rgb(${c},${c * 0.93},${c * 0.8})`; g.fillRect(x + 1, y + 1, 18 + Math.random() * 10, 14); }
    g.fillStyle = '#e8e0cc'; g.fillRect(0, 0, w, 6);
  }) : tex(renderer, 512, 64, (g, w, h) => {
    speckle(g, w, h, '#c9c5bb', 0.1, 5000);
    const cols = ['#F5CF4A', '#f4efe6', '#FF7C86', '#f4efe6'];
    for (let i = 0; i < 4; i++) { g.fillStyle = cols[i]; g.fillRect(i * w / 4, h * 0.18, w / 4, h * 0.5); }
    g.fillStyle = '#1d211e'; g.font = '800 26px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    ['POMEL', 'DRIVE', 'ZESTE', 'DRIVE'].forEach((t, i) => g.fillText(t, i * w / 4 + w / 8, h * 0.44));
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, h - 6, w, 6);
  });
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: green ? 0.4 : 0.85, metalness: green ? 0.5 : 0 });
  const wall = (side) => {
    const a = HW + CURB, b = a + 0.5, hgt = 0.95, pos = [], uv = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const k = i % N, p = P[k], n = NR[k], u = (i === N ? track.length : DIST[k]) / 16 * -side; // NR pointe à droite : sur le muret de droite, on inverse pour lire le texte à l’endroit
      const xa = p.x + n.x * a * side, za = p.z + n.z * a * side, xb = p.x + n.x * b * side, zb = p.z + n.z * b * side;
      const y0 = H[k] - (track.alt ? 0.7 : 0.1), y1 = H[k] + hgt; // en relief, le pied descend plus bas : le terrain ondule derrière
      pos.push(xa, y0, za, xa, y1, za, xb, y1, zb, xb, y0, zb);
      uv.push(u, 0, u, 1, u, 1, u, 0);
      if (i < N) { const j = i * 4; for (const [q, r] of [[0, 1], [1, 2], [2, 3]]) side > 0 ? idx.push(j + q, j + 4 + q, j + r, j + r, j + 4 + q, j + 4 + r) : idx.push(j + q, j + r, j + 4 + q, j + r, j + 4 + r, j + 4 + q); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, wallMat); m.castShadow = m.receiveShadow = true; scene.add(m);
  };
  wall(1); wall(-1);
  if (track.alt && city) buildDeck(scene, renderer, track);

  // Arbres d'alignement sur les trottoirs de la ville
  if (theme === 'ville') {
    const trees = [];
    for (let i = 10; i < N; i += 20) for (const side of [1, -1]) {
      if (Math.random() < 0.15 || H[i] > 1) continue; // pas d'arbres sur les viaducs
      const o = HW + CURB + WALK - 1.6, x = P[i].x + NR[i].x * o * side, z = P[i].z + NR[i].z * o * side;
      if (track.dist(x, z) < o - 0.5) continue; // intérieur d'un virage serré : déjà sur la chaussée d'en face
      trees.push({ x, z, y: 0.16 + H[i], s: 0.7 + Math.random() * 0.3, c: new THREE.Color().setHSL(0.25, 0.3, amb.night ? 0.5 : 0.95 + Math.random() * 0.2).getHex() });
    }
    plant(scene, renderer, 'broadleaf', trees);
  }

  // ── Départ : portique « POMEL DRIVE » et tribune pleine de monde ──
  const banner = tex(renderer, 512, 96, (g, w, h) => { g.fillStyle = '#1d211e'; g.fillRect(0, 0, w, h); g.fillStyle = '#F5CF4A'; g.fillRect(0, h - 10, w, 10); g.fillStyle = '#f4efe6'; g.font = '800 54px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('POMEL DRIVE', w / 2, h / 2 - 4); }, false);
  const gantry = new THREE.Group(), span = HW + CURB + 0.9;
  for (const sd of [1, -1]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 7, 0.5), metal); post.position.set(sd * span, 3.5, 0); post.castShadow = true; gantry.add(post); }
  const board = new THREE.Mesh(new THREE.BoxGeometry(span * 2 + 0.5, 1.6, 0.4), [metal, metal, metal, metal, new THREE.MeshStandardMaterial({ map: banner, emissive: 0xffffff, emissiveMap: banner, emissiveIntensity: amb.night ? 1.2 : 0.15 }), new THREE.MeshStandardMaterial({ map: banner })]);
  board.position.y = 6.6; board.castShadow = true; gantry.add(board);
  gantry.position.copy(P[0]).setY(H[0]); gantry.rotation.y = Math.atan2(T[0].x, T[0].z); scene.add(gantry);
  const crowd = tex(renderer, 256, 128, (g, w, h) => {
    g.fillStyle = '#2b2f2c'; g.fillRect(0, 0, w, h);
    const cols = ['#F5CF4A', '#FF7C86', '#86D19A', '#f4efe6', '#7aa7ff', '#e9893c', '#3b3f3c'];
    for (let r = 0; r < 4; r++) { g.fillStyle = '#5a5e5a'; g.fillRect(0, r * h / 4 + h / 4 - 5, w, 5); for (let i = 0; i < 40; i++) { g.fillStyle = cols[(Math.random() * cols.length) | 0]; const x = i * w / 40 + Math.random() * 2, y = r * h / 4 + 6; g.fillRect(x, y + 8, 5, 12); g.fillStyle = '#e8c9a8'; g.beginPath(); g.arc(x + 2.5, y + 5, 3, 0, 7); g.fill(); } }
  });
  crowd.repeat.set(4, 1);
  // gradins en pente : un coin (et non une boîte pleine, qui cachait le public)
  const wedge = new THREE.Shape([new THREE.Vector2(-4.45, 0), new THREE.Vector2(4.45, 9), new THREE.Vector2(6, 9), new THREE.Vector2(6, 0)]);
  const stand = new THREE.Mesh(new THREE.ExtrudeGeometry(wedge, { depth: 60, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-30, -4.5, 0), new THREE.MeshStandardMaterial({ color: 0x6d7276, roughness: 0.7, metalness: 0.2 }));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(60, 12.7), new THREE.MeshStandardMaterial({ map: crowd, roughness: 0.9 }));
  face.rotation.x = -0.79; face.position.set(0, 4.55, 0.06);
  const standG = new THREE.Group(); standG.add(stand, face);
  stand.position.y = 4.5; stand.castShadow = true;
  // tribune du côté extérieur de la ligne droite de départ (celui qui ne touche pas un autre bout du circuit)
  const sOff = CLEAR + 6.5;
  const sideOk = (sd) => { for (const k of [-20, 0, 20]) { const i = (k + N) % N; if (track.dist(P[i].x + NR[i].x * sOff * sd, P[i].z + NR[i].z * sOff * sd) < CLEAR + 5) return false; } return true; };
  const sd = sideOk(1) ? 1 : sideOk(-1) ? -1 : 0;
  if (sd) { standG.position.set(P[0].x + NR[0].x * sOff * sd, H[0], P[0].z + NR[0].z * sOff * sd); standG.rotation.y = Math.atan2(NR[0].x * -sd, NR[0].z * -sd); scene.add(standG); track.stand = standG; }
  return { sunLight, sun, sky, roadMat };
}

// ── Viaducs (ville, port) ── le sol reste plat : la route monte sur un remblai bordé de murs, puis sur des piles
// quand il y a la place de passer dessous. Parapet au bord du tablier.
function buildDeck(scene, renderer, track) {
  const { P, NR, DIST, H, T } = track, E = HW + CURB + WALK, LOW = 3.6, TH = 1.3;
  const conc = tex(renderer, 256, 256, (g, w, h) => { speckle(g, w, h, '#8f8c86', 0.14, 14000); g.strokeStyle = 'rgba(30,30,30,.4)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h); for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(30,28,24,${Math.random() * 0.16})`; g.fillRect(Math.random() * w, 0, 3 + Math.random() * 10, h * (0.3 + Math.random() * 0.7)); } });
  const mat = new THREE.MeshStandardMaterial({ map: conc, roughness: 0.9, side: THREE.DoubleSide });
  const pos = [], uv = [], idx = [], quad = (a, b, c, d, ua, ub, uc, ud) => { const k = pos.length / 3; pos.push(...a, ...b, ...c, ...d); uv.push(...ua, ...ub, ...uc, ...ud); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const at = (i, o, y) => [P[i].x + NR[i].x * o, y, P[i].z + NR[i].z * o];
  const high = (i) => H[i] > LOW, rim = (i) => H[i] + 0.16 + 0.95 * THREE.MathUtils.smoothstep(H[i], 0.4, 1.8);
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N; if (H[i] < 0.12 && H[j] < 0.12) continue;
    const u0 = DIST[i] / 6, u1 = u0 + track.length / N / 6, b0 = high(i) ? H[i] - TH : -0.1, b1 = high(i) ? H[j] - TH : -0.1;
    for (const s of [1, -1]) {
      quad(at(i, E * s, b0), at(j, E * s, b1), at(j, E * s, rim(j)), at(i, E * s, rim(i)), [u0, b0 / 6], [u1, b1 / 6], [u1, rim(j) / 6], [u0, rim(i) / 6]);
      const q = (E - 0.35) * s; // face intérieure et dessus du parapet
      if (rim(i) - H[i] > 0.2) { quad(at(i, q, H[i] + 0.1), at(j, q, H[j] + 0.1), at(j, q, rim(j)), at(i, q, rim(i)), [u0, 0], [u1, 0], [u1, 0.16], [u0, 0.16]); quad(at(i, q, rim(i)), at(j, q, rim(j)), at(j, E * s, rim(j)), at(i, E * s, rim(i)), [u0, 0], [u1, 0], [u1, 0.06], [u0, 0.06]); }
    }
    if (high(i)) quad(at(i, -E, b0), at(j, -E, b1), at(j, E, b1), at(i, E, b0), [u0, 0], [u1, 0], [u1, 4], [u0, 4]); // dessous du tablier
    if (high(i) !== high(j)) { const k = high(i) ? j : i; quad(at(k, -E, -0.1), at(k, E, -0.1), at(k, E, H[k]), at(k, -E, H[k]), [0, 0], [4, 0], [4, H[k] / 6], [0, H[k] / 6]); } // culée
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; scene.add(m);
  // piles tous les 26 m environ : deux colonnes et un chevêtre
  const parts = [], step = Math.round(26 / (track.length / N));
  for (let i = 0; i < N; i += step) if (high(i) && high((i + 8) % N) && high((i - 8 + N) % N)) {
    const r = Math.atan2(T[i].x, T[i].z), top = H[i] - TH, put = (geo) => parts.push(geo.rotateY(r).translate(P[i].x, 0, P[i].z));
    for (const s of [1, -1]) put(new THREE.CylinderGeometry(0.75, 0.85, top, 12).translate(s * 7, top / 2, 0));
    put(new THREE.BoxGeometry(E * 2 - 2, 0.9, 1.9).translate(0, top - 0.4, 0));
  }
  if (parts.length) { const pm = new THREE.Mesh(mergeGeometries(parts), mat); pm.castShadow = pm.receiveShadow = true; scene.add(pm); }
}

// ── Façades le long de la route (ville) ─────────────────────────
// Là où les quartiers 3D laissent un vide (blocs retirés car ils mordaient sur la route, intérieur des boucles),
// on pose des immeubles simples : boîtes fusionnées, façade dessinée au canvas, teintes variées.
export function buildFiller(scene, track, occ, amb, renderer) {
  const { P, NR, T } = track;
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const facade = (lit) => {
    const c = canvas(256, 256), g = c.getContext('2d');
    g.fillStyle = lit ? '#000' : '#fff'; g.fillRect(0, 0, 256, 256);
    for (let fx = 0; fx < 4; fx++) for (let fy = 0; fy < 4; fy++) {
      const x = fx * 64 + 14, y = fy * 64 + 12;
      if (lit) { if (Math.random() < 0.45) { g.fillStyle = `hsl(${35 + Math.random() * 15},90%,${55 + Math.random() * 20}%)`; g.fillRect(x, y, 36, 40); } continue; }
      g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x - 3, y + 40, 42, 5);
      const gr = g.createLinearGradient(x, y, x + 36, y + 40); gr.addColorStop(0, '#3d4a58'); gr.addColorStop(1, '#6f8193');
      g.fillStyle = gr; g.fillRect(x, y, 36, 40);
      g.fillStyle = 'rgba(255,255,255,.65)'; g.fillRect(x + 17, y, 2, 40); g.fillRect(x, y + 18, 36, 2);
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t;
  };
  const shopTex = (() => {
    const c = canvas(256, 64), g = c.getContext('2d');
    g.fillStyle = '#2a2622'; g.fillRect(0, 0, 256, 64);
    const aw = ['#F5CF4A', '#FF7C86', '#86D19A', '#7aa7ff'];
    for (let i = 0; i < 2; i++) { const x = i * 128; g.fillStyle = aw[(Math.random() * 4) | 0]; g.fillRect(x + 6, 6, 116, 12); g.fillStyle = 'rgba(255,255,255,.35)'; for (let k = 0; k < 116; k += 16) g.fillRect(x + 6 + k, 6, 8, 12); g.fillStyle = '#e9d9b0'; g.fillRect(x + 12, 22, 104, 38); g.fillStyle = '#6b5a44'; g.fillRect(x + 54, 22, 18, 38); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t;
  })();
  const PALETTE = [0xe7dcc6, 0xd9c7a8, 0xc98f6b, 0xb5684e, 0xeae6df, 0x9aa3a8, 0xe9cfa0, 0xc7d3c3, 0xf0c9b8, 0xa58a74];
  const placed = [];
  const hits = (b) => occ.some((o) => b.minX < o.max.x && b.maxX > o.min.x && b.minZ < o.max.z && b.maxZ > o.min.z) || placed.some((o) => b.minX < o.maxX && b.maxX > o.minX && b.minZ < o.maxZ && b.maxZ > o.minZ);
  const walls = [], roofs = [], shops = [];
  const box = (cx, cz, ang, w, d, h, color) => { // w : axe u (perpendiculaire à la route), d : axe v (le long)
    const ca = Math.cos(ang), sa = Math.sin(ang), col = new THREE.Color(color);
    const pt = (u, v) => [cx + u * ca + v * sa, cz - u * sa + v * ca];
    const corners = [pt(-w / 2, -d / 2), pt(w / 2, -d / 2), pt(w / 2, d / 2), pt(-w / 2, d / 2)];
    for (let f = 0; f < 4; f++) {
      const [ax, az] = corners[f], [bx, bz] = corners[(f + 1) % 4], len = Math.hypot(bx - ax, bz - az), y0 = 4;
      walls.push({ q: [ax, y0, az, bx, y0, bz, bx, h, bz, ax, h, az], uv: [0, 0, len / 12, 0, len / 12, (h - y0) / 12.8, 0, (h - y0) / 12.8], col });
      shops.push({ q: [ax, 0.16, az, bx, 0.16, bz, bx, y0, bz, ax, y0, az], uv: [0, 0, len / 10, 0, len / 10, 1, 0, 1], col: new THREE.Color(0xffffff) });
    }
    const r = corners.flatMap(([x, z]) => [x, h, z]);
    roofs.push({ q: [r[0], r[1], r[2], r[9], r[10], r[11], r[6], r[7], r[8], r[3], r[4], r[5]], uv: [0, 0, 0, 0, 0, 0, 0, 0], col: col.clone().multiplyScalar(0.55) });
  };
  for (const row of [0, 1]) for (let i = 0; i < track.P.length; i += row ? 9 : 6) for (const side of [1, -1]) {
    const w = 10 + Math.random() * 8, d = 10 + Math.random() * 10;
    const front = CLEAR + 0.5 + row * 22 + Math.random() * 2;
    const cx = P[i].x + NR[i].x * (front + d / 2) * side, cz = P[i].z + NR[i].z * (front + d / 2) * side;
    const ang = Math.atan2(T[i].x, T[i].z) - Math.PI / 2;
    const rad = Math.hypot(w, d) / 2;
    if (track.dist(cx, cz) < CLEAR + rad - 0.5) continue;
    const b = { minX: cx - rad * 0.8, maxX: cx + rad * 0.8, minZ: cz - rad * 0.8, maxZ: cz + rad * 0.8 };
    if (hits(b)) continue;
    placed.push(b);
    const h = 8 + Math.random() * (row ? 34 : 22);
    box(cx, cz, ang + Math.PI / 2, d, w, h, PALETTE[(Math.random() * PALETTE.length) | 0]);
  }
  const geo = (list) => {
    const pos = [], uv = [], col = [], idx = [];
    list.forEach((f, k) => { pos.push(...f.q); uv.push(...f.uv); for (let v = 0; v < 4; v++) col.push(f.col.r, f.col.g, f.col.b); const j = k * 4; idx.push(j, j + 1, j + 2, j, j + 2, j + 3); });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  if (!placed.length) return [];
  const glow = amb.cityGlow || amb.night;
  const mats = [
    new THREE.MeshStandardMaterial({ map: facade(false), vertexColors: true, roughness: 0.85, side: THREE.DoubleSide, ...(glow ? { emissive: 0xffd7a0, emissiveMap: facade(true), emissiveIntensity: 1.6 } : {}) }),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ map: shopTex, roughness: 0.8, side: THREE.DoubleSide, ...(glow ? { emissive: 0xffe2b0, emissiveMap: shopTex, emissiveIntensity: 0.7 } : {}) }),
  ];
  return [walls, roofs, shops].map((list, k) => { const m = new THREE.Mesh(geo(list), mats[k]); m.castShadow = m.receiveShadow = true; scene.add(m); return m; });
}

// ── Quartiers 3D ─────────────────────────────────
// Chaque copie est posée au niveau de la rue ; tout ce qui empiète sur la route ou les trottoirs
// est retiré, puis on fusionne par matériau (une poignée d'appels de dessin au lieu de milliers).
function toFloat(geo) {
  const g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const a = geo.attributes[name]; if (!a) continue;
    const out = new Float32Array(a.count * a.itemSize);
    const get = [a.getX, a.getY, a.getZ, a.getW].map((f) => f.bind(a));
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = get[k](i);
    g.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize));
  }
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  if (!g.attributes.normal) g.computeVertexNormals();
  if (geo.index) g.setIndex(Array.from(geo.index.array));
  return g;
}
export async function loadDistrict(loader, url, copies, scene, track, occ) {
  const src = (await loader.loadAsync(url)).scene; src.updateMatrixWorld(true);
  // niveau de la rue = surfaces plates proches du bas du modèle (pas les toits), retirées ensuite
  const minY = new THREE.Box3().setFromObject(src).min.y;
  let street = minY; const flats = new Set();
  src.traverse((o) => { if (!o.isMesh) return; const b = new THREE.Box3().setFromObject(o), s = b.getSize(new THREE.Vector3()); if (s.y < 1.2 && (s.x > 40 || s.z > 40) && b.max.y < minY + 6) { flats.add(o); street = Math.max(street, b.max.y); } });
  const ctr = new THREE.Box3().setFromObject(src).getCenter(new THREE.Vector3());
  // empiète sur la route ? (un point tous les 8 m sur l'emprise, même pour les très grands blocs)
  const clear = (b) => {
    const nx = Math.max(2, Math.ceil((b.max.x - b.min.x) / 8)), nz = Math.max(2, Math.ceil((b.max.z - b.min.z) / 8));
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) if (track.dist(b.min.x + (b.max.x - b.min.x) * i / nx, b.min.z + (b.max.z - b.min.z) * j / nz) < CLEAR) return false;
    return true;
  };
  const byMat = new Map(), add = (o, m) => {
    if (!o._float) o._float = toFloat(o.geometry);
    const g = o._float.clone(); g.applyMatrix4(m);
    if (!byMat.has(o.material)) byMat.set(o.material, []);
    byMat.get(o.material).push(g);
  };
  for (const { x, z, rot } of copies) {
    const place = new THREE.Matrix4().compose(new THREE.Vector3(x, 0.16, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot), new THREE.Vector3(1, 1, 1))
      .multiply(new THREE.Matrix4().makeTranslation(-ctr.x, -street, -ctr.z));
    const kept = [];
    src.traverse((o) => {
      if (!o.isMesh || flats.has(o)) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      const mats = [];
      if (o.isInstancedMesh) { const im = new THREE.Matrix4(); for (let k = 0; k < o.count; k++) { o.getMatrixAt(k, im); mats.push(new THREE.Matrix4().multiplyMatrices(o.matrixWorld, im)); } }
      else mats.push(o.matrixWorld);
      for (const mw of mats) {
        const m = new THREE.Matrix4().multiplyMatrices(place, mw);
        const b = o.geometry.boundingBox.clone().applyMatrix4(m);
        if (b.max.y < 0.3 && (b.max.x - b.min.x > 15 || b.max.z - b.min.z > 15)) continue;
        if (clear(b)) kept.push({ o, m, b });
      }
    });
    // Pas d'objets en l'air : une pièce surélevée (enseigne, étage, panneau) n'est gardée que si elle repose
    // sur une pièce gardée (de proche en proche depuis le sol). Sinon, son support a été retiré avec la route.
    const C = 12, cell = (x, z) => `${Math.floor(x / C)},${Math.floor(z / C)}`, grid = new Map();
    const hold = (k) => { for (let i = Math.floor(k.b.min.x / C); i <= Math.floor(k.b.max.x / C); i++) for (let j = Math.floor(k.b.min.z / C); j <= Math.floor(k.b.max.z / C); j++) { const key = `${i},${j}`; if (!grid.has(key)) grid.set(key, []); grid.get(key).push(k.b); } };
    const rests = (b) => {
      const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
      return (grid.get(cell(cx, cz)) || []).some((s) => cx > s.min.x - 0.5 && cx < s.max.x + 0.5 && cz > s.min.z - 0.5 && cz < s.max.z + 0.5 && s.max.y > b.min.y - 1.2 && s.min.y < b.min.y + 0.5);
    };
    let wait = [];
    for (const k of kept) if (k.b.min.y < 1.2) { hold(k); add(k.o, k.m); if (occ && k.b.max.y > 2.5) occ.push(k.b); } else wait.push(k);
    for (let pass = 0; pass < 8 && wait.length; pass++) {
      const next = [];
      for (const k of wait) if (rests(k.b)) { hold(k); add(k.o, k.m); } else next.push(k);
      if (next.length === wait.length) break;
      wait = next;
    }
  }
  const meshes = [];
  for (const [mat, list] of byMat) {
    const merged = mergeGeometries(list, false);
    list.forEach((g) => g.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat); mesh.castShadow = true; mesh.receiveShadow = true;
    scene.add(mesh); meshes.push(mesh);
  }
  return meshes;
}
export function loadScenery(loader, base, scene, track, amb, renderer, theme = 'ville', ambId = 'couchant') {
  if (theme !== 'ville') { // décors procéduraux : rien à télécharger
    const update = buildTheme(theme, { scene, track, amb, ambId, renderer, clear: CLEAR });
    return Promise.resolve({ ville: [], immeubles: [], update: (dt) => { update?.(dt); floraUpdate(dt); } });
  }
  const { x, z } = track.center, occ = [];
  if (track.stand) occ.push(new THREE.Box3().setFromObject(track.stand));
  return Promise.all([
    loadDistrict(loader, base + 'ville.glb', [{ x: x - 200, z: z - 200, rot: 0 }, { x: x + 200, z: z - 200, rot: Math.PI / 2 }, { x: x - 200, z: z + 200, rot: Math.PI }, { x: x + 200, z: z + 200, rot: -Math.PI / 2 }], scene, track, occ),
    loadDistrict(loader, base + 'immeubles.glb', [{ x, z: z - 560, rot: 0 }, { x: x + 600, z, rot: Math.PI / 2 }, { x, z: z + 560, rot: Math.PI }, { x: x - 600, z, rot: -Math.PI / 2 }], scene, track, occ),
  ]).then(([a, b]) => ({ ville: a, immeubles: b, filler: buildFiller(scene, track, occ, amb, renderer), update: floraUpdate }));
}
