// Post-traitement de Pomel Drive, façon jeu de course : rendu HDR anticrénelé, halo lumineux (bloom),
// flou radial de vitesse, étalonnage (contraste, saturation, teinte),
// vignette et grain. Le tone mapping ACES est fait ici (même formule que Three.js).
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

const FINAL = {
  uniforms: {
    tDiffuse: { value: null }, exposure: { value: 1 }, speed: { value: 0 }, time: { value: 0 },
    center: { value: new THREE.Vector2(0.5, 0.42) }, vignette: { value: 0.32 }, contrast: { value: 1.06 }, saturation: { value: 1.08 },
    lift: { value: new THREE.Vector3() }, gain: { value: new THREE.Vector3(1, 1, 1) }, grain: { value: 0.03 },
  },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float exposure, speed, time, vignette, contrast, saturation, grain;
    uniform vec2 center; uniform vec3 lift, gain;
    varying vec2 vUv;
    vec3 rrt(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
    vec3 aces(vec3 c) {
      const mat3 inM = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
      const mat3 outM = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
      return clamp(outM * rrt(inM * (c * exposure / 0.6)), 0.0, 1.0);
    }
    vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 d = vUv - center;
      float r = length(d * vec2(1.6, 1.0));
      vec3 c;
      float k = speed * smoothstep(0.12, 0.75, r) * 0.075;
      if (k > 0.0005) { // flou radial : les bords filent, le centre reste net
        c = vec3(0.0);
        for (int i = 0; i < 8; i++) c += texture2D(tDiffuse, vUv - d * k * float(i) / 7.0).rgb;
        c /= 8.0;
      } else c = texture2D(tDiffuse, vUv).rgb;
      c = srgb(aces(c));
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, saturation);
      c = (c - 0.5) * contrast + 0.5;
      c = c * gain + lift * (1.0 - c);
      c *= 1.0 - vignette * smoothstep(0.45, 1.25, r);
      c += (hash(vUv * vec2(1931.7, 1137.3) + fract(time)) - 0.5) * grain;
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};

// Réglages d'étalonnage par ambiance (couleurs des ombres « lift » et des hautes lumières « gain »)
const GRADE = {
  couchant: { bloom: 0.38, threshold: 1.6, contrast: 1.08, saturation: 1.12, lift: [0.025, 0.012, 0.035], gain: [1.04, 0.99, 0.93], vignette: 0.34 },
  matin: { bloom: 0.3, threshold: 1.8, contrast: 1.05, saturation: 1.06, lift: [0.01, 0.018, 0.03], gain: [1.0, 1.0, 0.99], vignette: 0.28 },
  heureBleue: { bloom: 0.62, threshold: 1.0, contrast: 1.08, saturation: 1.1, lift: [0.01, 0.02, 0.05], gain: [0.98, 0.99, 1.05], vignette: 0.38 },
  nuit: { bloom: 0.85, threshold: 0.8, contrast: 1.1, saturation: 1.15, lift: [0.015, 0.01, 0.045], gain: [1.0, 0.98, 1.06], vignette: 0.42 },
  zenith: { bloom: 0.26, threshold: 1.9, contrast: 1.07, saturation: 1.1, lift: [0.022, 0.014, 0.012], gain: [1.03, 1.0, 0.95], vignette: 0.26 },
  brume: { bloom: 0.3, threshold: 1.5, contrast: 1.02, saturation: 0.94, lift: [0.03, 0.032, 0.035], gain: [0.99, 1.0, 1.0], vignette: 0.3 },
};

export function createPost(renderer, scene, camera, ambId, exposure) {
  const g = GRADE[ambId] || GRADE.couchant;
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: renderer.capabilities.isWebGL2 ? 4 : 0 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), g.bloom, 0.45, g.threshold);
  composer.addPass(bloom);
  const fin = new ShaderPass(FINAL);
  const u = fin.uniforms;
  u.exposure.value = exposure; u.contrast.value = g.contrast; u.saturation.value = g.saturation; u.vignette.value = g.vignette;
  u.lift.value.set(...g.lift); u.gain.value.set(...g.gain);
  composer.addPass(fin);
  let speedS = 0;
  return {
    uniforms: u,
    // speed : 0 → 1 (vitesse rapportée à la vitesse de pointe)
    render(dt, speed = 0) {
      speedS += (Math.max(0, speed - 0.45) * 1.6 - speedS) * Math.min(1, dt * 4);
      u.speed.value = speedS; u.time.value += dt;
      composer.render(dt);
    },
    setSize(w, h, pr) { composer.setPixelRatio(pr); composer.setSize(w, h); },
    setQuality(q) { bloom.enabled = q >= 1; u.grain.value = q >= 2 ? 0.03 : 0; },
    dispose() { composer.renderTarget1.dispose(); composer.renderTarget2.dispose(); bloom.dispose(); fin.material.dispose(); },
  };
}
