// Vitrine 3D de la page des écuries : la voiture de championne sur son podium, aux couleurs de l'écurie qui la garde cette semaine.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CHAMPION } from './cars.js';
import { loadCar } from './car.js';
import { createLivery } from './livery.js';

// team : l'écurie championne ({ name, livery, equip }), ou null (personne ne l'a gagnée : robe dorée)
export async function createVitrine(canvas, { team = null, calm = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 2, 0.1, 60);
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(new RoomEnvironment(), 0.03); scene.environment = env.texture; pm.dispose();
  const key = new THREE.SpotLight(0xfff1d6, 190, 26, 0.55, 0.7, 1.6); key.position.set(4.5, 7.5, 5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004; scene.add(key, key.target);
  const rim = new THREE.PointLight(0xf5cf4a, 46, 18, 1.7); rim.position.set(-5, 3, -4.5); scene.add(rim);
  const turn = new THREE.Group(); scene.add(turn);
  const step = new THREE.Mesh(new THREE.CylinderGeometry(2.72, 2.86, 0.34, 96), new THREE.MeshStandardMaterial({ color: 0x17231e, roughness: 0.38, metalness: 0.35 })); step.position.y = -0.17; step.receiveShadow = true;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.74, 0.035, 12, 128).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#F5CF4A').multiplyScalar(1.3) })); scene.add(step, ring);
  let dead = false, raf = 0, last = 0, seen = true, drag = null, a = 0.62, v = 0;
  const free = () => { dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); scene.traverse((o) => { o.geometry?.dispose?.(); [].concat(o.material || []).forEach((m) => { Object.values(m).forEach((t) => t?.isTexture && t.dispose()); m.dispose?.(); }); }); env.dispose(); renderer.dispose(); };
  const size = () => { const w = canvas.clientWidth || 600, h = canvas.clientHeight || 300; renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); const d = Math.max(8.9, 13.6 / camera.aspect); camera.position.set(0, 1.9 + d * 0.13, d); camera.lookAt(0, 0.3, 0); wake(); };
  const frame = (t) => {
    raf = 0; if (dead) return; const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
    if (!drag) { if (!calm) a += dt * 0.32; a += v * dt; v *= Math.exp(-dt * 3); }
    turn.rotation.y = a; renderer.render(scene, camera);
    if (seen && !document.hidden && (!calm || drag || Math.abs(v) > 0.02)) raf = requestAnimationFrame(frame); // hors de l'écran : on ne dessine plus rien
  };
  const wake = () => { if (!raf && !dead) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const ro = new ResizeObserver(size), io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); });
  canvas.style.touchAction = 'pan-y';
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, t: performance.now() }; canvas.setPointerCapture(e.pointerId); wake(); });
  canvas.addEventListener('pointermove', (e) => { if (!drag) return; const d = (e.clientX - drag.x) * 0.011, n = performance.now(); a += d; v = Math.max(-5, Math.min(5, d / Math.max(0.008, (n - drag.t) / 1000))); drag = { x: e.clientX, t: n }; });
  for (const k of ['pointerup', 'pointercancel']) canvas.addEventListener(k, () => { drag = null; wake(); });
  document.addEventListener('visibilitychange', wake);
  try {
    const car = await loadCar(new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), CHAMPION, `${import.meta.env.BASE_URL}drive/${CHAMPION.file}`);
    if (dead) return { dispose() {} };
    car.root.position.y = 0.01; turn.add(car.root);
    await createLivery(car).set(team ? { team, num: 1, jantes: '#F5CF4A' } : { num: 1, jantes: '#F5CF4A' }, 1);
  } catch (e) { free(); throw e; }
  ro.observe(canvas); io.observe(canvas); size();
  return { dispose() { document.removeEventListener('visibilitychange', wake); free(); } };
}
