// Orage en pleine partie (modes de la guerre des écuries) : le ciel se ferme, la pluie tombe, la route brille et glisse un peu.
// Sur la neige, c'est une tempête de neige. k = force de l'orage, de 0 à 1.
import * as THREE from 'three';

const BOX = new THREE.Vector3(26, 15, 26), DROPS = 1500;
export function createStorm({ scene, post, sunLight, roadMat, snow = false, night = false, calm = false }) {
  const p = new Float32Array(DROPS * 6), e = new Float32Array(DROPS * 2);
  for (let i = 0; i < DROPS; i++) { const a = [Math.random(), Math.random(), Math.random()]; p.set([...a, ...a], i * 6); e[i * 2 + 1] = 1; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('end', new THREE.BufferAttribute(e, 1));
  const u = { box: { value: BOX }, cam: { value: new THREE.Vector3() }, fall: { value: new THREE.Vector3() }, streak: { value: new THREE.Vector3() }, k: { value: 0 }, color: { value: new THREE.Color(snow ? 0xffffff : 0xb9cbdc) } };
  const rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `attribute float end; uniform vec3 box, cam, fall, streak; varying float vA;
      void main() { vec3 q = mod(position * box + fall - cam, box) - box * 0.5; float d = length(q); vA = (1.0 - end * 0.85) * smoothstep(13.0, 7.0, d) * smoothstep(0.8, 2.2, d); gl_Position = projectionMatrix * viewMatrix * vec4(cam + q - streak * end, 1.0); }`,
    fragmentShader: `uniform vec3 color; uniform float k; varying float vA; void main() { gl_FragColor = vec4(color, vA * k * ${snow ? '0.9' : '0.5'}); }`,
  }));
  rain.frustumCulled = false; rain.renderOrder = 4; rain.visible = false; scene.add(rain);
  // plafond de nuages sombres par-dessus le ciel du circuit
  const lid = new THREE.Mesh(new THREE.SphereGeometry(3000, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, uniforms: { k: u.k, low: { value: new THREE.Color(snow ? 0xb9c2cb : night ? 0x141824 : 0x6b747d) }, high: { value: new THREE.Color(snow ? 0x8f9aa6 : night ? 0x090b12 : 0x2b3138) }, fl: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main() { vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 low, high; uniform float k, fl; varying vec3 vP; void main() { gl_FragColor = vec4(mix(low, high, smoothstep(0.0, 0.5, vP.y)) + fl * 0.8, k * 0.94); }' }));
  lid.frustumCulled = false; lid.renderOrder = 0.5; lid.visible = false; scene.add(lid);
  const bolt = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: new THREE.Color(0xdfe8ff).multiplyScalar(6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); bolt.frustumCulled = false; bolt.visible = false; scene.add(bolt);
  const fog0 = scene.fog.color.clone(), dens0 = scene.fog.density, sun0 = sunLight.intensity, U = post.uniforms, exp0 = U.exposure.value, sat0 = U.saturation.value, r0 = roadMat.roughness, env0 = roadMat.envMapIntensity;
  const fogT = new THREE.Color(snow ? 0xc3ccd4 : night ? 0x10141f : 0x68727b), last = new THREE.Vector3(), vel = new THREE.Vector3();
  let k = 0, goal = 0, next = 3, fl = 0, show = 0;
  function strike(cam, dir) { // éclair au loin, dans le champ de vision
    const a = dir + (Math.random() - 0.5) * 1.3, R = 900, pts = []; let x = cam.x + Math.sin(a) * R, z = cam.z + Math.cos(a) * R, y = 520;
    while (y > 0) { const nx = x + (Math.random() - 0.5) * 70, nz = z + (Math.random() - 0.5) * 70, ny = y - 24 - Math.random() * 34; pts.push(x, y, z, nx, ny, nz); if (Math.random() < 0.22) pts.push(nx, ny, nz, nx + (Math.random() - 0.5) * 160, ny - 90, nz + (Math.random() - 0.5) * 160); x = nx; y = ny; z = nz; }
    bolt.geometry.dispose(); bolt.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  }
  return {
    get k() { return k; }, snow,
    start() { goal = 1; next = 2.5; }, 
    reset() { goal = k = fl = show = 0; this.apply(); },
    apply() {
      const on = k > 0.001; rain.visible = lid.visible = on; u.k.value = k; bolt.visible = show > 0;
      scene.fog.color.copy(fog0).lerp(fogT, k); scene.fog.density = dens0 + (snow ? 0.006 : 0.0032) * k; sunLight.intensity = sun0 * (1 - 0.82 * k);
      U.exposure.value = exp0 * (1 - (night ? 0.08 : 0.2) * k) * (1 + fl * 0.7); U.saturation.value = sat0 * (1 - 0.22 * k); lid.material.uniforms.fl.value = fl * 0.5;
      if (!snow) { roadMat.roughness = r0 + (0.5 - r0) * k; roadMat.envMapIntensity = env0 + (0.95 - env0) * k; }
    },
    // renvoie le délai du tonnerre (s) quand un éclair tombe
    update(dt, cam, dir) {
      if (!goal && !k) { last.copy(cam); return 0; }
      k += Math.max(-dt, Math.min(dt / 5, goal - k)); let thunder = 0;
      if (dt > 0) vel.lerp(last.sub(cam).multiplyScalar(-1 / dt).clampLength(0, 70), 0.2); last.copy(cam);
      u.cam.value.copy(cam); lid.position.copy(cam);
      const fy = snow ? -3.2 : -17, wx = snow ? 3 : 2.4; u.fall.value.x = (u.fall.value.x + wx * dt) % BOX.x; u.fall.value.y = (u.fall.value.y + fy * dt) % BOX.y;
      u.streak.value.set(wx - vel.x, fy - vel.y, -vel.z).multiplyScalar(snow ? 0.012 : 0.026);
      fl = Math.max(0, fl - dt * 3.2); show = Math.max(0, show - dt);
      if (!snow && k > 0.6 && (next -= dt) <= 0) { next = 6 + Math.random() * 7; strike(cam, dir); show = 0.22; fl = calm ? 0 : 1; thunder = 0.5 + Math.random() * 1.6; } // « animations réduites » : pas de flash
      this.apply(); return thunder;
    },
  };
}
