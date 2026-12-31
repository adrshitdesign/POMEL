// Effets de Pomel Drive : fumée des pneus, étincelles contre le muret, feux arrière / stop.
// Tout est dessiné au canvas et en particules légères (aucune image à télécharger).
import * as THREE from 'three';

const spot = (inner, outer) => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, inner); r.addColorStop(0.4, outer); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};

// Système de particules : un seul appel de dessin, taille et opacité par particule
export class Particles {
  constructor(scene, { max = 260, color = 0xdddddd, additive = false, tex = spot('rgba(255,255,255,1)', 'rgba(255,255,255,.35)'), fog = true } = {}) {
    this.max = max; this.n = 0;
    this.p = new Float32Array(max * 3); this.v = new Float32Array(max * 3);
    this.life = new Float32Array(max); this.age = new Float32Array(max); this.s0 = new Float32Array(max); this.grow = new Float32Array(max);
    this.size = new Float32Array(max); this.alpha = new Float32Array(max); this.a0 = new Float32Array(max); this.y0 = new Float32Array(max); // y0 : sol sous la particule
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: tex }, color: { value: new THREE.Color(color) }, scale: { value: 400 }, ...THREE.UniformsLib.fog },
      vertexShader: `attribute float size; attribute float alpha; varying float vA; uniform float scale;
        #include <fog_pars_vertex>
        void main() { vA = alpha; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * scale / -mvPosition.z; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
        }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 color; varying float vA;
        #include <fog_pars_fragment>
        void main() { vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(color * t.rgb, t.a * vA); if (gl_FragColor.a < 0.004) discard;
        #include <fog_fragment>
        }`,
      transparent: true, depthWrite: false, fog, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.mesh = new THREE.Points(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
    scene.add(this.mesh);
  }
  emit(x, y, z, vx, vy, vz, { life = 1, size = 1, grow = 2, alpha = 0.5, floor = 0 } = {}) {
    const i = this.n < this.max ? this.n++ : (this.k = ((this.k || 0) + 1) % this.max);
    this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3);
    this.life[i] = life; this.age[i] = 0; this.s0[i] = size; this.grow[i] = grow; this.a0[i] = alpha; this.y0[i] = floor + 0.05;
  }
  update(dt, drag = 1.6, gravity = 0) {
    const k = Math.exp(-drag * dt);
    for (let i = 0; i < this.n; i++) {
      this.age[i] += dt;
      const f = this.age[i] / this.life[i];
      if (f >= 1) { this.alpha[i] = 0; this.size[i] = 0; continue; }
      const j = i * 3;
      this.v[j] *= k; this.v[j + 1] = this.v[j + 1] * k - gravity * dt; this.v[j + 2] *= k;
      this.p[j] += this.v[j] * dt; this.p[j + 1] = Math.max(this.y0[i], this.p[j + 1] + this.v[j + 1] * dt); this.p[j + 2] += this.v[j + 2] * dt;
      this.size[i] = this.s0[i] + this.grow[i] * f;
      this.alpha[i] = this.a0[i] * (f < 0.15 ? f / 0.15 : 1 - (f - 0.15) / 0.85);
    }
    const a = this.mesh.geometry.attributes;
    a.position.needsUpdate = a.size.needsUpdate = a.alpha.needsUpdate = true;
  }
  clear() { this.n = 0; this.alpha.fill(0); }
  setColor(c) { this.mesh.material.uniforms.color.value.set(c); }
  setScale(h) { this.mesh.material.uniforms.scale.value = h * 0.75; }
}

export const smokeFx = (scene, night) => new Particles(scene, { max: 320, color: night ? 0x9aa0b0 : 0xe8e4de });
export const sparkFx = (scene) => new Particles(scene, { max: 160, color: 0xffb347, additive: true, tex: spot('rgba(255,255,220,1)', 'rgba(255,160,60,.6)'), fog: false });

// Feux arrière : deux halos rouges posés au cul de la voiture (marche sur tous les modèles 3D).
// Faibles en roulant (plus forts la nuit), vifs au freinage.
export function tailLights(car, cfg) {
  const tex = spot('rgba(255,90,80,1)', 'rgba(255,20,30,.55)');
  const mat = new THREE.SpriteMaterial({ map: tex, color: 0xff2a2a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.2 });
  const w = car.dims.x, y = Math.min(1.0, Math.max(0.55, car.dims.y * 0.55)), z = -cfg.length / 2 + 0.05;
  const lights = [1, -1].map((sd) => { const s = new THREE.Sprite(mat); s.position.set(sd * (w / 2 - 0.3), y, z); s.scale.setScalar(0.55); car.root.add(s); return s; });
  return {
    set(brake, night) {
      mat.opacity = brake ? 0.95 : night ? 0.45 : 0.12;
      const k = brake ? 0.85 : 0.5; lights.forEach((s) => s.scale.setScalar(k));
    },
  };
}
