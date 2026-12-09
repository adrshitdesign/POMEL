// ═══════════════════════════════════════════════════════════
// LE POMELO 3D — WebGL pur, sans bibliothèque (≈ 6 Ko gzip).
// Procédural : aucune image ni modèle à charger.
// Lance-le comme une roulette, clique pour le couper.
// En mode roulette, spinTo(i) le fait s'arrêter sur le quartier i.
// ═══════════════════════════════════════════════════════════

// ── Petites maths (matrices 4×4 en colonnes, comme WebGL) ──
const M = {
  id: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
  mul(a, b, o = new Float32Array(16)) {
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return o;
  },
  t(x, y, z) { const m = M.id(); m[12] = x; m[13] = y; m[14] = z; return m; },
  s(k) { const m = M.id(); m[0] = m[5] = m[10] = k; return m; },
  rx(a) { const c = Math.cos(a), s = Math.sin(a), m = M.id(); m[5] = c; m[6] = s; m[9] = -s; m[10] = c; return m; },
  ry(a) { const c = Math.cos(a), s = Math.sin(a), m = M.id(); m[0] = c; m[2] = -s; m[8] = s; m[10] = c; return m; },
  rz(a) { const c = Math.cos(a), s = Math.sin(a), m = M.id(); m[0] = c; m[1] = s; m[4] = -s; m[5] = c; return m; },
  euler(x, y, z) { return M.mul(M.mul(M.rx(x), M.ry(y)), M.rz(z)); }, // ordre XYZ
  persp(fovy, asp, n, f) {
    const t = 1 / Math.tan(fovy / 2), m = new Float32Array(16);
    m[0] = t / asp; m[5] = t; m[10] = (f + n) / (n - f); m[11] = -1; m[14] = (2 * f * n) / (n - f);
    return m;
  },
  look(e, c, u) {
    let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2]; let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
    let xx = u[1] * zz - u[2] * zy, xy = u[2] * zx - u[0] * zz, xz = u[0] * zy - u[1] * zx; l = Math.hypot(xx, xy, xz); xx /= l; xy /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return new Float32Array([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0, -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]);
  },
  pt(m, x, y, z) { return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]; },
  dir(m, x, y, z) { const v = [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z]; const l = Math.hypot(...v) || 1; return v.map((k) => k / l); },
  n3(m) { return new Float32Array([m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]]); },
};
// sRGB → linéaire (les couleurs du design sont en sRGB)
const lin = (hex) => [16, 8, 0].map((sh) => { const c = ((hex >> sh) & 255) / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });

const VS = `
attribute vec3 aPos; attribute vec3 aNorm; attribute vec3 aTan; attribute vec2 aUV;
uniform mat4 uModel; uniform mat4 uVP; uniform mat3 uNM;
varying vec3 vW; varying vec3 vN; varying vec3 vT; varying vec2 vUV;
void main() {
  vec4 w = uModel * vec4(aPos, 1.0);
  vW = w.xyz; vN = uNM * aNorm; vT = uNM * aTan; vUV = aUV;
  gl_Position = uVP * w;
}`;
const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uMap; uniform sampler2D uBump;
uniform float uUseMap; uniform float uUseBump; uniform float uRough; uniform float uDouble; uniform float uBumpK;
uniform vec3 uColor; uniform vec3 uEmis; uniform vec3 uCam; uniform vec2 uTexel;
uniform vec3 uSky; uniform vec3 uGround; uniform vec3 uLD[3]; uniform vec3 uLC[3];
varying vec3 vW; varying vec3 vN; varying vec3 vT; varying vec2 vUV;
const float PI = 3.14159265;
void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(uCam - vW);
  if (uDouble > 0.5 && dot(N, V) < 0.0) N = -N;
  if (uUseBump > 0.5) {
    float h = texture2D(uBump, vUV).r;
    vec2 dh = vec2(texture2D(uBump, vUV + vec2(uTexel.x, 0.0)).r - h, texture2D(uBump, vUV + vec2(0.0, uTexel.y)).r - h) * uBumpK;
    vec3 T = normalize(vT - N * dot(N, vT));
    vec3 B = cross(N, T);
    N = normalize(N - dh.x * T - dh.y * B);
  }
  vec3 albedo = uColor;
  if (uUseMap > 0.5) albedo *= pow(texture2D(uMap, vUV).rgb, vec3(2.2));
  float r = max(uRough, 0.06); float a2 = r * r * r * r;
  float NV = clamp(dot(N, V), 1e-3, 1.0);
  vec3 col = albedo / PI * mix(uGround, uSky, dot(N, vec3(0.0, 1.0, 0.0)) * 0.5 + 0.5);
  for (int i = 0; i < 3; i++) {
    vec3 L = uLD[i]; vec3 H = normalize(L + V);
    float NL = clamp(dot(N, L), 0.0, 1.0);
    float NH = clamp(dot(N, H), 0.0, 1.0);
    float VH = clamp(dot(V, H), 0.0, 1.0);
    float d = NH * NH * (a2 - 1.0) + 1.0;
    float D = a2 / (PI * d * d);
    float Vis = 0.5 / max(NL * sqrt(a2 + (1.0 - a2) * NV * NV) + NV * sqrt(a2 + (1.0 - a2) * NL * NL), 1e-5);
    float F = 0.04 + 0.96 * pow(1.0 - VH, 5.0);
    col += uLC[i] * NL * (albedo / PI + F * Vis * D);
  }
  col += uEmis;
  gl_FragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
}`;

export function createPomelo(canvas, opts = {}) {
  const SEGS = opts.segments || 13;
  const labels = opts.labels || null; // un texte par quartier
  const gl = canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power' });
  if (!gl) throw new Error('WebGL indisponible');

  // ── Programme ──
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const A = Object.fromEntries(['aPos', 'aNorm', 'aTan', 'aUV'].map((n) => [n, gl.getAttribLocation(prog, n)]));
  const U = Object.fromEntries(['uModel', 'uVP', 'uNM', 'uMap', 'uBump', 'uUseMap', 'uUseBump', 'uRough', 'uDouble', 'uBumpK', 'uColor', 'uEmis', 'uCam', 'uTexel', 'uSky', 'uGround', 'uLD', 'uLC'].map((n) => [n, gl.getUniformLocation(prog, n)]));
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0, 0, 0, 0);

  // ── Lumières (mêmes réglages que la maquette validée) ──
  const lights = [[[3, 4, 5], 0xfff0d0, 2.4], [[-4, 1.5, -3], 0xff7c86, 2.6], [[-3, -2, 4], 0x86d19a, 0.7]];
  gl.uniform3fv(U.uLD, lights.flatMap(([p]) => { const l = Math.hypot(...p); return p.map((k) => k / l); }));
  gl.uniform3fv(U.uLC, lights.flatMap(([, c, k]) => lin(c).map((v) => v * k)));
  gl.uniform3fv(U.uSky, lin(0xfff3d6).map((v) => v * 2.3));
  gl.uniform3fv(U.uGround, lin(0x2a3a30).map((v) => v * 2.3));
  gl.uniform1i(U.uMap, 0); gl.uniform1i(U.uBump, 1);
  const eye = [0, 1.0, 10.4];
  gl.uniform3fv(U.uCam, eye);
  const view = M.look(eye, [0, 0.25, 0], [0, 1, 0]);

  // ── Textures procédurales ──
  let s0 = 42;
  const R = () => (s0 = (s0 * 16807) % 2147483647) / 2147483647;
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  function upload(src, tex = gl.createTexture(), repeat = false) {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    return tex;
  }
  // Écorce : dégradé + taches au canvas, pores écrits pixel par pixel (rapide)
  function rindTextures() {
    const w = 2048, h = 512;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#B9B83A'); grd.addColorStop(0.25, '#E4C845'); grd.addColorStop(0.6, '#F2C53A'); grd.addColorStop(1, '#D9A42C');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(${R() > 0.5 ? '170,180,60' : '255,230,140'},${0.05 + R() * 0.08})`;
      g.beginPath(); g.arc(R() * w, R() * h, 10 + R() * 50, 0, 7); g.fill();
    }
    const img = g.getImageData(0, 0, w, h), px = img.data;
    const bump = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < bump.length; i += 4) { bump[i] = bump[i + 1] = bump[i + 2] = 128; bump[i + 3] = 255; }
    for (let i = 0; i < 26000; i++) {
      const x0 = R() * w, y0 = R() * h, r = 0.8 + R() * 1.6, depth = 0.25 + R() * 0.4, tint = 0.08 + R() * 0.1;
      const rr = Math.ceil(r);
      for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) {
        const d = Math.hypot(dx, dy);
        if (d > r) continue;
        const x = ((Math.round(x0) + dx) % w + w) % w, y = Math.round(y0) + dy;
        if (y < 0 || y >= h) continue;
        const k = (y * w + x) * 4, f = 1 - d / (r + 0.5);
        const b = bump[k] - 98 * depth * f; bump[k] = bump[k + 1] = bump[k + 2] = b;
        if (d <= r * 0.7) { px[k] += (150 - px[k]) * tint; px[k + 1] += (120 - px[k + 1]) * tint; px[k + 2] += (20 - px[k + 2]) * tint; }
      }
    }
    g.putImageData(img, 0, 0);
    const b = document.createElement('canvas'); b.width = w; b.height = h;
    b.getContext('2d').putImageData(new ImageData(bump, w, h), 0, 0);
    return { map: upload(c, undefined, true), bump: upload(b, undefined, true), texel: [1 / w, 1 / h] };
  }
  const sliceCanvas = document.createElement('canvas');
  function drawSlice() {
    const s = 1024, c = sliceCanvas; c.width = c.height = s;
    const g = c.getContext('2d'), cx = s / 2, cy = s / 2;
    let s1 = 7; const Q = () => (s1 = (s1 * 16807) % 2147483647) / 2147483647;
    g.fillStyle = '#F2DC6A'; g.beginPath(); g.arc(cx, cy, s / 2, 0, 7); g.fill();
    g.fillStyle = '#F6EBD3'; g.beginPath(); g.arc(cx, cy, s / 2 - 26, 0, 7); g.fill();
    const n = SEGS, rOut = s / 2 - 70, gap = 0.035;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2 + gap, a1 = ((i + 1) / n) * Math.PI * 2 - gap, am = (a0 + a1) / 2;
      const grd = g.createRadialGradient(cx, cy, 20, cx, cy, rOut);
      grd.addColorStop(0, '#FFB0B6'); grd.addColorStop(0.55, '#FF7C86'); grd.addColorStop(1, '#E85566');
      g.fillStyle = grd;
      g.beginPath();
      g.moveTo(cx + Math.cos(am) * 34, cy + Math.sin(am) * 34);
      g.lineTo(cx + Math.cos(a0) * rOut, cy + Math.sin(a0) * rOut);
      g.arc(cx, cy, rOut, a0, a1);
      g.closePath(); g.fill();
      for (let k = 0; k < 70; k++) {
        const t = 0.15 + Q() * 0.82, a = a0 + (a1 - a0) * (0.12 + Q() * 0.76);
        const rr = t * rOut;
        g.save(); g.translate(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); g.rotate(a);
        g.fillStyle = `rgba(255,${200 + Math.floor(Q() * 40)},${205 + Math.floor(Q() * 30)},${0.25 + Q() * 0.35})`;
        g.beginPath(); g.ellipse(0, 0, 9 + Q() * 16, 3 + Q() * 3, 0, 0, 7); g.fill();
        g.restore();
      }
      if (labels && labels[i] != null) {
        g.save(); g.translate(cx + Math.cos(am) * rOut * 0.68, cy + Math.sin(am) * rOut * 0.68); g.rotate(am + Math.PI / 2);
        g.fillStyle = '#5A1420'; g.font = `800 ${n > 10 ? 44 : 52}px "Bricolage Grotesque", system-ui, sans-serif`;
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(String(labels[i]), 0, 0);
        g.restore();
      }
    }
    g.fillStyle = '#F6EBD3'; g.beginPath(); g.arc(cx, cy, 30, 0, 7); g.fill();
    return c;
  }

  // ── Géométrie ──
  const H = 1.35, cutY = 0.12;
  const radiusAt = (y) => {
    const t = y / H;
    const base = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t), 2.2)));
    const pear = 1 + 0.1 * (-t) - 0.16 * Math.max(0, t) * Math.max(0, t);
    return 1.5 * base * pear;
  };
  const RC = radiusAt(cutY);
  function mesh(d) {
    const buf = (arr, T = Float32Array, target = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, new T(arr), gl.STATIC_DRAW); return b; };
    return { pos: buf(d.pos), norm: buf(d.norm), tan: buf(d.tan), uv: buf(d.uv), idx: buf(d.idx, Uint16Array, gl.ELEMENT_ARRAY_BUFFER), count: d.idx.length };
  }
  // Tour (lathe) : profil [r, y] tourné autour de Y, UV v = hauteur
  function lathe(pts, segs, uvY = (y) => (y + H) / (2 * H)) {
    const pos = [], norm = [], tan = [], uv = [], idx = [];
    const n = pts.length;
    const pn = pts.map((p, j) => {
      const a = pts[Math.max(0, j - 1)], b = pts[Math.min(n - 1, j + 1)];
      const dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1;
      return [dy / l, -dr / l];
    });
    for (let i = 0; i <= segs; i++) {
      const phi = (i / segs) * Math.PI * 2, s = Math.sin(phi), c = Math.cos(phi);
      for (let j = 0; j < n; j++) {
        const [r, y] = pts[j], [nr, ny] = pn[j];
        pos.push(r * s, y, r * c); norm.push(nr * s, ny, nr * c); tan.push(c, 0, -s); uv.push(i / segs, uvY(y));
      }
    }
    for (let i = 0; i < segs; i++) for (let j = 0; j < n - 1; j++) {
      const a = i * n + j, b = a + n;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    return { pos, norm, tan, uv, idx };
  }
  const profile = (y0, y1, steps) => Array.from({ length: steps + 1 }, (_, i) => { const y = y0 + (y1 - y0) * (i / steps); return [Math.max(0.0001, radiusAt(y)), y]; });
  // Disque de coupe : même placement d'UV que la maquette (les quartiers restent alignés)
  function disc(r, y, up, segs = 96) {
    const pos = [0, y, 0], norm = [0, up, 0], tan = [1, 0, 0], uv = [0.5, 0.5], idx = [];
    for (let i = 0; i <= segs; i++) {
      const th = (i / segs) * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
      pos.push(r * c, y, up > 0 ? -r * s : r * s); norm.push(0, up, 0); tan.push(1, 0, 0); uv.push((c + 1) / 2, (s + 1) / 2);
      if (i) idx.push(0, i, i + 1);
    }
    return { pos, norm, tan, uv, idx };
  }
  // Feuille : grille déformée, posée sur la tige
  function leafGeo() {
    const pos = [], norm = [], tan = [], uv = [], idx = [], NU = 20, NV = 6;
    const m = M.mul(M.t(0.02, H + 0.12, 0), M.euler(-0.5, 0.4, 0.35));
    const P = (u, v) => { const x = u * 0.95, wv = 0.2 * Math.sin(Math.PI * Math.pow(u, 0.8)), y = (v * 2 - 1) * wv; return [x, y, -0.18 * x * x + 0.15 * Math.abs(y)]; };
    for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
      const u = i / NU, v = j / NV, p = P(u, v), pu = P(Math.min(1, u + 0.01), v), pv = P(u, Math.min(1, v + 0.01));
      const du = pu.map((k, q) => k - p[q]), dv = pv.map((k, q) => k - p[q]);
      let nn = [du[1] * dv[2] - du[2] * dv[1], du[2] * dv[0] - du[0] * dv[2], du[0] * dv[1] - du[1] * dv[0]];
      if (!Math.hypot(...nn)) nn = [0, 0, 1];
      pos.push(...M.pt(m, ...p)); norm.push(...M.dir(m, ...nn)); tan.push(1, 0, 0); uv.push(u, v);
    }
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + NV + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    return { pos, norm, tan, uv, idx };
  }
  function box(x, y, z) {
    const pos = [], norm = [], tan = [], uv = [], idx = [];
    const F = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [0, 0, -1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]]];
    F.forEach(([n, u, v], f) => {
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => {
        const p = [0, 1, 2].map((k) => (n[k] + u[k] * a + v[k] * b) * [x, y, z][k] / 2);
        pos.push(...p); norm.push(...n); tan.push(...u); uv.push(0, 0);
      });
      idx.push(f * 4, f * 4 + 1, f * 4 + 2, f * 4, f * 4 + 2, f * 4 + 3);
    });
    return { pos, norm, tan, uv, idx };
  }
  const sphere = (r) => lathe(Array.from({ length: 7 }, (_, j) => { const a = -Math.PI / 2 + (j / 6) * Math.PI; return [Math.max(0.0001, r * Math.cos(a)), r * Math.sin(a)]; }), 10, () => 0);

  const { map, bump, texel } = rindTextures();
  const sliceTex = upload(drawSlice());
  // Police chargée après coup : on redessine les montants avec la bonne fonte
  document.fonts?.load?.('800 52px "Bricolage Grotesque"').then(() => { if (!dead) upload(drawSlice(), sliceTex); }).catch(() => {});

  const rind = { map, bump, rough: 0.48, color: [1, 1, 1] };
  const flesh = { map: sliceTex, rough: 0.35, color: [1, 1, 1] };
  const parts = {
    bottom: [[mesh(lathe(profile(-H, cutY, 60), 96)), rind], [mesh(disc(RC * 0.995, cutY, 1)), flesh]],
    top: [
      [mesh(lathe(profile(cutY, H, 60), 96)), rind], [mesh(disc(RC * 0.995, cutY, -1)), flesh],
      [mesh(lathe([[0.06, H - 0.05], [0.035, H + 0.17], [0.0001, H + 0.17]], 12)), { rough: 0.8, color: lin(0x5a6b2c) }],
      [mesh(leafGeo()), { rough: 0.6, color: lin(0x1f5a33), double: true }],
    ],
  };
  const zestMesh = mesh(box(0.13, 0.024, 0.06)), juiceMesh = mesh(sphere(0.045));
  const zestCols = [0xf5cf4a, 0xf2b53a, 0xe8d35a, 0xc9c64a, 0xffe07a, 0xf6ebd3].map(lin);
  const juiceMat = { rough: 0.12, color: lin(0xff3d57), emis: lin(0x5a0812) };

  const blank = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, blank); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
  function draw(m, mat, model) {
    gl.uniformMatrix4fv(U.uModel, false, model);
    gl.uniformMatrix3fv(U.uNM, false, M.n3(model));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, mat.map || blank);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, mat.bump || blank);
    gl.uniform1f(U.uUseMap, mat.map ? 1 : 0); gl.uniform1f(U.uUseBump, mat.bump ? 1 : 0);
    gl.uniform1f(U.uBumpK, 2.2); gl.uniform2fv(U.uTexel, texel);
    gl.uniform1f(U.uRough, mat.rough); gl.uniform1f(U.uDouble, mat.double ? 1 : 0);
    gl.uniform3fv(U.uColor, mat.color); gl.uniform3fv(U.uEmis, mat.emis || [0, 0, 0]);
    [['aPos', m.pos, 3], ['aNorm', m.norm, 3], ['aTan', m.tan, 3], ['aUV', m.uv, 2]].forEach(([k, b, n]) => {
      if (A[k] < 0) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(A[k]); gl.vertexAttribPointer(A[k], n, gl.FLOAT, false, 0, 0);
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.idx);
    gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
  }

  // ── Particules : zeste + jus ──
  const NZ = 120, NJ = 70;
  const mkPool = (n) => Array.from({ length: n }, () => ({ live: false, p: [0, 0, 0], v: [0, 0, 0], r: [0, 0, 0], w: [0, 0, 0], age: 0, life: 1, s: 1 }));
  const zest = mkPool(NZ), juice = mkPool(NJ);
  let fruitM = M.id();
  function spawn(pool, count, speed, up, scale) {
    let made = 0;
    for (const q of pool) {
      if (made >= count) break;
      if (q.live) continue;
      const a = Math.random() * Math.PI * 2, rr = RC * (0.75 + Math.random() * 0.3);
      q.p = M.pt(fruitM, Math.cos(a) * rr, cutY + 0.02, Math.sin(a) * rr);
      const o = M.dir(fruitM, Math.cos(a), 0, Math.sin(a));
      const sp = speed * (0.5 + Math.random());
      q.v = [o[0] * sp, up * (0.6 + Math.random() * 0.8), o[2] * sp + 0.6 * Math.random()];
      q.r = [Math.random() * 6, Math.random() * 6, Math.random() * 6];
      q.w = [0, 0, 0].map(() => (Math.random() - 0.5) * 14);
      q.age = 0; q.life = 0.9 + Math.random() * 0.8; q.s = scale * (0.6 + Math.random() * 0.8); q.live = true;
      made++;
    }
  }
  const burst = (big) => { spawn(zest, big ? 90 : 26, big ? 2.6 : 1.4, big ? 3.6 : 2.2, 1); if (big) spawn(juice, 55, 2.0, 3.0, 1); };
  function stepParticles(pool, dt) {
    for (const q of pool) {
      if (!q.live) continue;
      q.age += dt;
      if (q.age >= q.life) { q.live = false; continue; }
      q.v[1] -= 7.5 * dt; q.v = q.v.map((k) => k * 0.992);
      for (let k = 0; k < 3; k++) { q.p[k] += q.v[k] * dt; q.r[k] += q.w[k] * dt; }
    }
  }
  function drawParticles(pool, m, matFor) {
    pool.forEach((q, i) => {
      if (!q.live) return;
      const k = q.age / q.life, sc = Math.max(0.0001, q.s * (1 - k * k));
      draw(m, matFor(i), M.mul(M.mul(M.t(...q.p), M.euler(...q.r)), M.s(sc)));
    });
  }
  const zestMats = zestCols.map((c) => ({ rough: 0.5, color: c }));

  // ── Rotation façon roulette ──
  const SEG = (Math.PI * 2) / SEGS;
  const st = { rx: 0.25, ry: 0.6, w: 0, mode: 'rest', target: 0.6, drag: null, open: 0, openTarget: 0, t: 0, raf: 0, wob: 0, lastSeg: 0, emit: 0, auto: null, visible: true, acc: 0, last: 0 };
  st.lastSeg = Math.floor(st.ry / SEG);
  let dead = false, vp = M.id();
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 400, h = canvas.clientHeight || 400;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    vp = M.mul(M.persp((32 * Math.PI) / 180, w / h, 0.1, 100), view);
  }
  resize();
  const ro = window.ResizeObserver ? new ResizeObserver(resize) : null;
  ro?.observe(canvas);
  const io = window.IntersectionObserver ? new IntersectionObserver(([e]) => { st.visible = e.isIntersecting; }) : null;
  io?.observe(canvas);
  const easeOut = (x) => 1 - Math.pow(1 - x, 4);

  // Pas fixe de 1/60 s : même vitesse sur un écran 60 Hz ou 120 Hz
  function step(now) {
    const dt = 1 / 60;
    st.t += dt;
    if (st.auto) {
      const a = st.auto, k = Math.min(1, (now - a.t0) / a.dur);
      const prev = st.ry;
      st.ry = a.from + (a.to - a.from) * easeOut(k);
      st.w = st.ry - prev;
      if (k >= 1) { st.auto = null; st.w = 0; st.mode = 'rest'; a.done?.(); }
    } else if (!st.drag) {
      if (st.mode === 'spin') {
        st.ry += st.w; st.w *= 0.987; st.w -= Math.sign(st.w) * 0.00025;
        if (Math.abs(st.w) < 0.014) { st.mode = 'snap'; st.target = (st.w >= 0 ? Math.ceil(st.ry / SEG) : Math.floor(st.ry / SEG)) * SEG; }
      } else if (st.mode === 'snap') {
        st.w += (st.target - st.ry) * 0.035; st.w *= 0.82; st.ry += st.w;
        if (Math.abs(st.target - st.ry) < 0.0004 && Math.abs(st.w) < 0.0004) { st.ry = st.target; st.w = 0; st.mode = 'rest'; opts.onSettle?.(currentSegment()); }
      }
    }
    // Coupé, le fruit bascule vers la caméra pour montrer toute la roue
    if (!st.drag) st.rx += (0.25 + st.open * 1.05 - st.rx) * 0.06;
    const seg = Math.floor(st.ry / SEG);
    if (seg !== st.lastSeg) { st.wob = 0.035 * Math.sign(seg - st.lastSeg) * Math.min(1, Math.abs(st.w) * 8 + 0.3); st.lastSeg = seg; opts.onTick?.(); }
    st.wob *= 0.82;
    if (st.open > 0.6 && Math.abs(st.w) > 0.12) { st.emit += Math.abs(st.w) * 6; while (st.emit > 1) { spawn(zest, 1, 2.2, 1.2, 0.8); st.emit -= 1; } }
    st.open += (st.openTarget - st.open) * 0.09;
    stepParticles(zest, dt); stepParticles(juice, dt);
  }
  function frame(now) {
    st.raf = requestAnimationFrame(frame);
    if (!st.visible) { st.last = now; return; }
    st.acc += Math.min(0.1, (now - (st.last || now)) / 1000); st.last = now;
    let n = 0;
    while (st.acc >= 1 / 60 && n < 6) { step(now); st.acc -= 1 / 60; n++; }
    if (!n) return;
    const tilt = M.mul(M.t(0, -0.05 + Math.sin(st.t * 1.4) * 0.05, 0), M.rx(st.rx));
    const spin = M.mul(M.ry(st.ry), M.rz(st.wob));
    fruitM = M.mul(tilt, spin);
    // Charnière fixe à gauche (elle ne tourne pas avec le fruit) : le couvercle
    // ne cache jamais le quartier gagnant, face à la caméra
    // Le couvercle s'envole (et rétrécit) pour libérer la roue
    const o = st.open, fly = o * o;
    const topM = M.mul(M.mul(M.mul(M.t(-0.6 * fly, 1.8 * fly, -1.2 * fly), tilt), M.mul(M.mul(M.mul(M.t(-RC, cutY + o * 0.15, 0), M.rz(o * 0.9)), M.t(RC, -cutY, 0)), M.s(Math.max(0.001, 1 - fly * 0.98)))), spin);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(U.uVP, false, vp);
    parts.bottom.forEach(([m, mat]) => draw(m, mat, fruitM));
    if (st.open < 0.97) parts.top.forEach(([m, mat]) => draw(m, mat, topM));
    drawParticles(zest, zestMesh, (i) => zestMats[i % zestMats.length]);
    drawParticles(juice, juiceMesh, () => juiceMat);
  }
  st.raf = requestAnimationFrame(frame);

  // Quartier face à la caméra : angle local a tel que a - ry = π/2
  function currentSegment() {
    let a = (st.ry + Math.PI / 2) % (Math.PI * 2); if (a < 0) a += Math.PI * 2;
    return Math.floor(a / SEG) % SEGS;
  }
  function setOpen(v) { if (st.openTarget !== v) { st.openTarget = v; burst(v === 1); } }
  function toggle() { setOpen(st.openTarget ? 0 : 1); return st.openTarget === 1; }

  return {
    resize, toggle, setOpen, burst: () => burst(true), currentSegment,
    get spinning() { return !!st.auto || st.mode !== 'rest' || !!st.drag; },
    down(x, y) { st.drag = { x, y, x0: x, y0: y, vs: 0 }; st.w = 0; if (!st.auto) st.mode = 'rest'; },
    move(x, y) {
      if (!st.drag || st.auto) return;
      const dx = x - st.drag.x, dy = y - st.drag.y;
      st.drag.x = x; st.drag.y = y;
      const d = dx * 0.012;
      st.ry += d; st.drag.vs = st.drag.vs * 0.5 + d * 0.5;
      st.rx = Math.max(0.0, Math.min(1.45, st.rx + dy * 0.004));
    },
    // Renvoie { tap: true } si clic simple, { fling: vitesse } sinon
    up() {
      if (!st.drag) return null;
      const moved = Math.hypot(st.drag.x - st.drag.x0, st.drag.y - st.drag.y0) > 5;
      const vs = st.drag.vs; st.drag = null;
      if (st.auto) return { busy: true };
      if (!moved) return { tap: true };
      st.w = Math.max(-0.65, Math.min(0.65, vs * 1.8));
      st.mode = Math.abs(st.w) > 0.014 ? 'spin' : 'snap';
      if (st.mode === 'snap') st.target = Math.round(st.ry / SEG) * SEG;
      return { fling: st.w };
    },
    // Rotation contrôlée qui s'arrête pile sur le quartier index
    spinTo(index, { turns = 5, dur = 4200 } = {}) {
      return new Promise((done) => {
        const center = (index + 0.5) * SEG;
        let target = center - Math.PI / 2;
        const dir = st.w < 0 ? -1 : 1;
        const base = st.ry + dir * turns * Math.PI * 2;
        const k = Math.round((base - target) / (Math.PI * 2));
        target += k * Math.PI * 2;
        if (dir > 0 && target < st.ry + turns * Math.PI * 2 - Math.PI) target += Math.PI * 2;
        if (dir < 0 && target > st.ry - turns * Math.PI * 2 + Math.PI) target -= Math.PI * 2;
        st.mode = 'rest'; st.drag = null;
        st.auto = { from: st.ry, to: target, t0: performance.now(), dur, done };
      });
    },
    dispose() {
      dead = true;
      cancelAnimationFrame(st.raf); ro?.disconnect(); io?.disconnect();
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

export function webglAvailable() {
  try { const c = document.createElement('canvas'); return !!c.getContext('webgl'); } catch { return false; }
}
