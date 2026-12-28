// Relief de Pomel Drive : au bord de la piste, le terrain suit l'altitude de la route (`liftField`) ; autour, il se soulève en
// collines puis en montagnes au loin. Un seul maillage polaire (dense près du circuit, lâche à l'horizon),
// une grande texture « vue du ciel » (champs, sous-bois, chemins) et une texture de détail qui se répète.
import * as THREE from 'three';

// ── Bruit (valeurs lissées, graine fixe) ──
export function makeNoise(seed = 1) {
  const perm = new Uint8Array(512);
  let s = seed >>> 0 || 1;
  const rnd = () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9 >>> 0) / 4294967296);
  const p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const val = (i, j) => perm[(perm[i & 255] + j) & 511] / 255;
  const n2 = (x, z) => {
    const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    const a = val(i, j), b = val(i + 1, j), c = val(i, j + 1), d = val(i + 1, j + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const fbm = (x, z, oct = 5) => { let t = 0, a = 0.5, f = 1, n = 0; for (let k = 0; k < oct; k++) { t += a * n2(x * f + k * 17.3, z * f - k * 9.1); n += a; a *= 0.5; f *= 2.02; } return t / n; };
  const ridge = (x, z, oct = 5) => { let t = 0, a = 0.5, f = 1, n = 0; for (let k = 0; k < oct; k++) { const r = 1 - Math.abs(n2(x * f + k * 31.7, z * f + k * 5.3) * 2 - 1); t += a * r * r; n += a; a *= 0.5; f *= 2.05; } return t / n; };
  return { n2, fbm, ridge };
}

// ── Distance au circuit sur une grille (transformée de chanfrein) : rapide à interroger partout ──
export function distField(track, R, cell = 3) {
  const { P } = track, cx = track.center.x, cz = track.center.z;
  const n = Math.ceil((2 * R) / cell) + 1, x0 = cx - R, z0 = cz - R, D = new Float32Array(n * n).fill(1e9);
  for (const p of P) {
    const gi = Math.round((p.x - x0) / cell), gj = Math.round((p.z - z0) / cell);
    for (let j = gj - 3; j <= gj + 3; j++) for (let i = gi - 3; i <= gi + 3; i++) {
      if (i < 0 || j < 0 || i >= n || j >= n) continue;
      const d = Math.hypot(x0 + i * cell - p.x, z0 + j * cell - p.z), k = j * n + i;
      if (d < D[k]) D[k] = d;
    }
  }
  const a = cell, b = cell * Math.SQRT2;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i; let v = D[k];
    if (i > 0) v = Math.min(v, D[k - 1] + a);
    if (j > 0) { v = Math.min(v, D[k - n] + a); if (i > 0) v = Math.min(v, D[k - n - 1] + b); if (i < n - 1) v = Math.min(v, D[k - n + 1] + b); }
    D[k] = v;
  }
  for (let j = n - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--) {
    const k = j * n + i; let v = D[k];
    if (i < n - 1) v = Math.min(v, D[k + 1] + a);
    if (j < n - 1) { v = Math.min(v, D[k + n] + a); if (i < n - 1) v = Math.min(v, D[k + n + 1] + b); if (i > 0) v = Math.min(v, D[k + n - 1] + b); }
    D[k] = v;
  }
  const get = (x, z) => {
    const fx = (x - x0) / cell, fz = (z - z0) / cell;
    if (fx < 0 || fz < 0 || fx >= n - 1 || fz >= n - 1) return 1e4 + Math.hypot(x - cx, z - cz);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * n + i;
    return (D[k] * (1 - u) + D[k + 1] * u) * (1 - v) + (D[k + n] * (1 - u) + D[k + n + 1] * u) * v;
  };
  return { get };
}

// ── Altitude du terrain autour d'une route en relief ── à hauteur de la chaussée près d'elle (le point le plus
// proche), puis une moyenne pondérée de toute la route : les coteaux se raccordent d'un bout du circuit à l'autre.
export function liftField(track, df, clear, R, cell = 10) {
  const { P, H, T } = track, L = P.length, cx = track.center.x, cz = track.center.z, x0 = cx - R, z0 = cz - R, n = Math.ceil((2 * R) / cell) + 1;
  const A = new Float32Array(n * n), I = new Int16Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = x0 + i * cell, z = z0 + j * cell; let sw = 0, sh = 0, b = 1e12, bi = 0;
    for (let k = 0; k < L; k += 7) { const d = (P[k].x - x) ** 2 + (P[k].z - z) ** 2, w = 1 / (d + 300) ** 2; sw += w; sh += w * H[k]; if (d < b) { b = d; bi = k; } }
    A[j * n + i] = sh / sw; I[j * n + i] = bi;
  }
  return (x, z) => {
    const fx = Math.max(0, Math.min(n - 1.001, (x - x0) / cell)), fz = Math.max(0, Math.min(n - 1.001, (z - z0) / cell)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * n + i;
    const far = (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + n] * (1 - u) + A[k + n + 1] * u) * v, d = df.get(x, z);
    const w = 1 - THREE.MathUtils.smoothstep(d, clear + 6, clear + 45);
    if (w <= 0) return far;
    let b = 1e12, bi = 0; const c0 = I[Math.round(fz) * n + Math.round(fx)];
    for (let q = -28; q <= 28; q++) { const m = (c0 + q + L) % L, e = (P[m].x - x) ** 2 + (P[m].z - z) ** 2; if (e < b) { b = e; bi = m; } }
    return far + (track.roadY(bi, x, z) - far) * w;
  };
}

// ── Textures procédurales ──
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
// Bruit fractal qui se raccorde aux bords (tuile) : S × S valeurs entre 0 et 1, `cells` mailles par tuile
export function tileNoise(S, cells, oct = 4, seed = 1) {
  const out = new Float32Array(S * S);
  const hash = (i, j, k) => { let h = Math.imul(i * 374761393 + j * 668265263 + k * 2147483647 + seed * 1013904223, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++) {
    const c = cells << o;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const fx = (x / S) * c, fy = (y / S) * c, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j;
      const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
      const a = hash(i % c, j % c, o), b = hash((i + 1) % c, j % c, o), d = hash(i % c, (j + 1) % c, o), e = hash((i + 1) % c, (j + 1) % c, o);
      out[y * S + x] += amp * (a + (b - a) * su + (d - a) * sv + (a - b - d + e) * su * sv);
    }
    tot += amp; amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}
// Texture de détail (niveaux de gris autour de 0,5) : grain du sol vu de près ; R fin, G moyen, B taches
function detailTexture() {
  const S = 256, c = cv(S, S), g = c.getContext('2d'), img = g.createImageData(S, S);
  const r = tileNoise(S, 64, 2, 3), gg = tileNoise(S, 8, 4, 5), b = tileNoise(S, 4, 4, 9);
  for (let i = 0; i < S * S; i++) {
    const k = i * 4;
    img.data[k] = 128 + (r[i] - 0.5) * 230; img.data[k + 1] = 128 + (gg[i] - 0.5) * 250; img.data[k + 2] = 128 + (b[i] - 0.5) * 260; img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; return t;
}
// Carte de normales qui se répète (relief fin), tirée d'un bruit tuilable
export function normalTexture(S = 256, cells = 16, strength = 2.2, seed = 2) {
  const hgt = tileNoise(S, cells, 4, seed);
  const c = cv(S, S), g = c.getContext('2d'), img = g.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const H = (i, j) => hgt[((j + S) % S) * S + ((i + S) % S)];
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength * 8, dy = (H(x, y + 1) - H(x, y - 1)) * strength * 8;
    const l = Math.hypot(dx, dy, 1), k = (y * S + x) * 4;
    img.data[k] = (-dx / l * 0.5 + 0.5) * 255; img.data[k + 1] = (-dy / l * 0.5 + 0.5) * 255; img.data[k + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; return t;
}

// ── Terrain ──
// o : { scene, track, renderer, clear, theme, heightAmp, hillScale, mountains, rock, far, macroDraw(g, toPx), seed, flat }
export function buildTerrain(o) {
  const { scene, track, renderer } = o;
  const cx = track.center.x, cz = track.center.z;
  let maxR = 0; for (const p of track.P) maxR = Math.max(maxR, Math.hypot(p.x - cx, p.z - cz));
  const Rn = maxR + 650, Rfar = 5200;
  const noise = o.noise || makeNoise(o.seed || 7);
  const df = o.df || distField(track, Rn + 60, 3);
  const flat = o.clear + 4, lift = o.lift || null;
  // hauteur du sol : 0 près de la piste (un peu en dessous sous la chaussée), collines plus loin, montagnes à l'horizon
  const height = (x, z) => {
    const d = df.get(x, z), r = Math.hypot(x - cx, z - cz);
    if (d < o.clear - 2) { const v = lift ? lift(x, z) - (d < 8.6 ? 0.5 : 0.05) : d < 9.5 ? -0.12 : -0.04; return o.shape ? o.shape(v, x, z, r, d) : v; }
    const ramp = THREE.MathUtils.smoothstep(d, flat, flat + 70);
    let h = (noise.fbm(x / o.hillScale, z / o.hillScale) - 0.35) * o.heightAmp;
    h = Math.max(h, -0.25 * o.heightAmp) * ramp;
    const m = THREE.MathUtils.smoothstep(r, maxR + 260, maxR + 1400);
    if (m > 0 && o.mountains) h += m * o.mountains * (0.35 + 0.65 * noise.ridge(x / 700, z / 700)) * (o.mountainMask ? o.mountainMask(Math.atan2(z - cz, x - cx)) : 1);
    if (lift) h += lift(x, z);
    if (o.shape) h = o.shape(h, x, z, r, d);
    return h;
  };
  // Maillage polaire : anneaux tous les 8 m jusqu'à Rn, puis de plus en plus espacés jusqu'à l'horizon
  const radii = [0];
  for (let r = 8; r <= Rn; r += 8) radii.push(r);
  for (let r = radii[radii.length - 1] * 1.06; r < Rfar; r *= 1.06) radii.push(r);
  radii.push(Rfar);
  const S = 360, nv = 1 + (radii.length - 1) * S;
  const pos = new Float32Array(nv * 3), col = new Float32Array(nv * 3), mac = new Float32Array(nv), uv = new Float32Array(nv * 2);
  const base = new THREE.Color(o.farColor || 0x55663f), rockC = new THREE.Color(o.rock || 0x7d7a72), snow = new THREE.Color(0xe8ecf0), tmp = new THREE.Color();
  const put = (k, x, z) => {
    const y = height(x, z), r = Math.hypot(x - cx, z - cz);
    pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
    uv[k * 2] = (x - (cx - Rn)) / (2 * Rn); uv[k * 2 + 1] = 1 - (z - (cz - Rn)) / (2 * Rn);
    mac[k] = 1 - THREE.MathUtils.smoothstep(r, Rn - 160, Rn - 20);
    tmp.copy(base).lerp(rockC, THREE.MathUtils.smoothstep(y, 60, 170));
    if (o.snow) tmp.lerp(snow, THREE.MathUtils.smoothstep(y, o.snow, o.snow + 60));
    tmp.multiplyScalar(0.85 + noise.n2(x / 90, z / 90) * 0.3);
    col[k * 3] = tmp.r; col[k * 3 + 1] = tmp.g; col[k * 3 + 2] = tmp.b;
  };
  put(0, cx, cz);
  const idx = [];
  for (let ri = 1; ri < radii.length; ri++) for (let a = 0; a < S; a++) {
    const ang = (a / S) * Math.PI * 2, r = radii[ri];
    put(1 + (ri - 1) * S + a, cx + Math.cos(ang) * r, cz + Math.sin(ang) * r);
  }
  for (let a = 0; a < S; a++) idx.push(0, 1 + ((a + 1) % S), 1 + a);
  for (let ri = 1; ri < radii.length - 1; ri++) for (let a = 0; a < S; a++) {
    const i0 = 1 + (ri - 1) * S, i1 = i0 + S, a1 = (a + 1) % S;
    idx.push(i0 + a, i0 + a1, i1 + a, i0 + a1, i1 + a1, i1 + a);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('macro', new THREE.BufferAttribute(mac, 1));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  // Texture « vue du ciel » dessinée par le décor (champs, chemins, sous-bois…)
  const MS = matchMedia('(pointer: coarse)').matches ? 1024 : 2048, mc = cv(MS, MS), mg = mc.getContext('2d');
  const toPx = (x, z) => [((x - (cx - Rn)) / (2 * Rn)) * MS, ((z - (cz - Rn)) / (2 * Rn)) * MS];
  const pxPerM = MS / (2 * Rn);
  o.macroDraw(mg, toPx, pxPerM, { noise, df, height });
  const macro = new THREE.CanvasTexture(mc); macro.colorSpace = THREE.SRGBColorSpace; macro.anisotropy = renderer.capabilities.getMaxAnisotropy();
  macro.flipY = true;
  const detail = detailTexture(), nrm = normalTexture();
  const mat = new THREE.MeshStandardMaterial({ map: macro, vertexColors: true, roughness: 0.95, normalMap: nrm, normalScale: new THREE.Vector2(0.9, 0.9) });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.detailMap = { value: detail };
    sh.uniforms.rockCol = { value: new THREE.Color(o.rock || 0x7d7a72) };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float macro; varying float vMacro; varying vec3 vWP; varying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMacro = macro; vWP = (modelMatrix * vec4(position, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * normal);')
      .replace('#include <normal_vertex>', '#include <normal_vertex>');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D detailMap; uniform vec3 rockCol; varying float vMacro; varying vec3 vWP; varying vec3 vWN;')
      // près du circuit : la grande texture ; au loin : la couleur des sommets (montagnes) ; partout : le grain de détail
      .replace('#include <map_fragment>', `
        vec4 mcol = texture2D(map, vMapUv);
        vec3 base = mix(vColor.rgb, mcol.rgb, vMacro);
        float d1 = texture2D(detailMap, vWP.xz * 0.31).r, d2 = texture2D(detailMap, vWP.xz * 0.047).g, d3 = texture2D(detailMap, vWP.xz * 0.0071).b;
        float slope = 1.0 - clamp(vWN.y, 0.0, 1.0);
        vec3 rock = rockCol * (0.7 + d2 * 0.6);
        base = mix(base, rock, smoothstep(0.3, 0.52, slope));
        diffuseColor.rgb = base * (0.62 + d1 * 0.76) * (0.78 + d2 * 0.44) * (0.82 + d3 * 0.36);`)
      .replace('#include <color_fragment>', '')
      // la texture de normales se répète en mètres (pas avec l'UV de la grande texture)
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('texture2D( normalMap, vNormalMapUv )', 'texture2D( normalMap, vWP.xz * 0.18 )'));
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  scene.add(mesh);
  return { mesh, height, df, Rn, maxR, noise, pxPerM, toPx };
}
