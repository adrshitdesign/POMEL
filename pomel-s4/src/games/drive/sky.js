// Ciel de Pomel Drive : diffusion atmosphérique (Sky de Three.js) le jour, voûte étoilée avec lune et halo
// de ville la nuit, et une couche de nuages procéduraux (bruit fractal) éclairés par le soleil.
// La même voûte sert à fabriquer la lumière d'environnement (reflets de la carrosserie et de l'eau).
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';

const NOISE = /* glsl */ `
  float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(h2(i), h2(i + vec2(1, 0)), u.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), u.x), u.y); }
  float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { s += a * vn(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }
`;

// Nuages : une calotte au-dessus de la scène ; chaque pixel projette sa direction sur un plafond nuageux
function cloudLayer(o) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      sunDir: { value: o.sun.clone() }, sunCol: { value: new THREE.Color(o.sunCol) }, skyCol: { value: new THREE.Color(o.skyCol) },
      horizon: { value: new THREE.Color(o.horizon) }, cover: { value: o.cover }, bright: { value: o.bright }, time: { value: 0 }, dark: { value: o.dark || 0 },
    },
    vertexShader: 'varying vec3 vDir; void main() { vDir = normalize((modelMatrix * vec4(position, 1.0)).xyz - cameraPosition); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */ `
      uniform vec3 sunDir, sunCol, skyCol, horizon; uniform float cover, bright, time, dark; varying vec3 vDir;
      ${NOISE}
      void main() {
        vec3 d = normalize(vDir);
        if (d.y < 0.005) discard;
        vec2 uv = d.xz / (d.y + 0.06) * 1.4 + vec2(time * 0.004, time * 0.0015);
        float n = fbm(uv * 1.3);
        float detail = fbm(uv * 5.0 + 3.1);
        float dens = smoothstep(1.0 - cover, 1.0 - cover + 0.32, n * 0.82 + detail * 0.28);
        if (dens < 0.01) discard;
        // éclairage : plus clair côté soleil (diffusion vers l'avant), dessous plus sombre
        float toSun = max(0.0, dot(d, sunDir));
        float thick = smoothstep(0.2, 0.9, dens);
        vec3 lit = mix(skyCol * 0.9, sunCol, 0.55 + 0.45 * pow(toSun, 6.0));
        vec3 col = mix(lit * 1.15, lit * mix(0.45, 0.75, 1.0 - thick), thick * 0.75) * bright;
        col += sunCol * pow(toSun, 24.0) * (1.0 - thick) * 1.6 * bright; // liseré lumineux autour du soleil
        col = mix(col, horizon, smoothstep(0.35, 0.0, d.y) * 0.85);
        float a = dens * smoothstep(0.0, 0.12, d.y) * (1.0 - dark * 0.35);
        gl_FragColor = vec4(col, a);
      }`,
    transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat);
  m.renderOrder = -1; m.frustumCulled = false;
  return m;
}

// Nuit : dégradé bleu nuit, étoiles scintillantes, lune, halo orangé de la ville à l'horizon
function nightDome(o) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { moon: { value: o.moon }, top: { value: new THREE.Color(0x02040c) }, mid: { value: new THREE.Color(0x0a1230) }, glow: { value: new THREE.Color(o.glow) }, time: { value: 0 } },
    vertexShader: 'varying vec3 vDir; void main() { vDir = normalize((modelMatrix * vec4(position, 1.0)).xyz - cameraPosition); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */ `
      uniform vec3 moon, top, mid, glow; uniform float time; varying vec3 vDir;
      ${NOISE}
      void main() {
        vec3 d = normalize(vDir);
        float y = max(d.y, 0.0);
        vec3 c = mix(mid, top, pow(y, 0.55));
        c += glow * pow(1.0 - y, 7.0) * 0.55;
        // étoiles : une grille sur la sphère, une étoile par case ou presque
        vec2 g = vec2(atan(d.z, d.x) * 120.0, d.y * 240.0);
        vec2 id = floor(g), f = fract(g) - 0.5;
        float s = h2(id);
        float star = step(0.86, s) * smoothstep(0.22, 0.0, length(f + (vec2(h2(id + 3.1), h2(id + 7.7)) - 0.5) * 0.5));
        star *= (0.55 + 0.45 * sin(time * (1.5 + s * 3.0) + s * 40.0)) * smoothstep(0.05, 0.3, d.y);
        c += vec3(0.85, 0.9, 1.0) * star * (s - 0.86) * 9.0;
        float m = dot(d, moon);
        c += vec3(0.95, 0.93, 0.85) * smoothstep(0.99955, 0.99975, m) * 6.0; // disque de la lune
        c += vec3(0.35, 0.42, 0.6) * pow(max(m, 0.0), 180.0) * 0.6;          // halo
        gl_FragColor = vec4(c, 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(3500, 48, 24), mat);
  m.renderOrder = -2; m.frustumCulled = false;
  return m;
}

// Réglages des nuages par ambiance
const CLOUDS = {
  couchant: { cover: 0.42, bright: 1.25, sunCol: 0xffa070, skyCol: 0x9a7da0, horizon: 0xe8a27a },
  matin: { cover: 0.34, bright: 1.1, sunCol: 0xfff4e0, skyCol: 0xa9c2de, horizon: 0xc9d6e2 },
  heureBleue: { cover: 0.5, bright: 0.32, sunCol: 0xff8f7a, skyCol: 0x4a5a8a, horizon: 0x5a6890, dark: 0.4 },
  nuit: { cover: 0.38, bright: 0.07, sunCol: 0x6a78a8, skyCol: 0x1a2240, horizon: 0x1a1a38, dark: 1 },
  zenith: { cover: 0.16, bright: 1.15, sunCol: 0xfff6e6, skyCol: 0xb8cfe6, horizon: 0xecd9b4 },
  brume: { cover: 0.78, bright: 0.85, sunCol: 0xf0f0ec, skyCol: 0xb8bcc0, horizon: 0xa9adb0 },
};

export function buildSky(renderer, scene, amb, ambId, sun, groundColor = 0x2a2a2e) {
  const parts = [];
  const mkSky = () => { const s = new Sky(); s.scale.setScalar(4000); const u = s.material.uniforms; u.turbidity.value = amb.turbidity; u.rayleigh.value = amb.rayleigh; u.mieCoefficient.value = 0.006; u.mieDirectionalG.value = 0.85; u.sunPosition.value.copy(sun); return s; };
  const cfg = CLOUDS[ambId] || CLOUDS.couchant;
  const sunDir = sun.clone().normalize();
  const mkDome = () => (amb.night ? nightDome({ moon: new THREE.Vector3(-0.4, 0.55, -0.73).normalize(), glow: 0x8a5a7a }) : mkSky());
  const dome = mkDome(), clouds = cloudLayer({ ...cfg, sun: sunDir });
  scene.add(dome, clouds); parts.push(dome, clouds);
  // Environnement : la même voûte, nuages compris, au-dessus d'un sol de la couleur du décor
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = new THREE.Scene();
  env.add(mkDome(), cloudLayer({ ...cfg, sun: sunDir }));
  env.add(new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2).translate(0, -2, 0), new THREE.MeshBasicMaterial({ color: groundColor })));
  scene.environment = pmrem.fromScene(env, 0.015).texture;
  env.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  pmrem.dispose();
  return {
    update(dt, camPos) {
      for (const p of parts) { p.position.copy(camPos); if (p.material.uniforms?.time) p.material.uniforms.time.value += dt; }
    },
  };
}
