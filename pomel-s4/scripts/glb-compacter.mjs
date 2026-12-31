// node scripts/glb-compacter.mjs entree.glb sortie.glb : positions sur 16 bits, normales sur 8 (KHR_mesh_quantization, lu tel quel par Three.js).
// Pour un .glb simple dont chaque pièce a son propre maillage (sortie de voiture-championne.py ou voiture-legere.py).
import fs from 'fs';
const b = fs.readFileSync(process.argv[2]), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(20 + n + 8), parts = [], views = []; let len = 0;
const put = (d, extra = {}) => { const u = Buffer.from(d.buffer, d.byteOffset, d.byteLength), pad = (4 - (u.length % 4)) % 4; parts.push(u, Buffer.alloc(pad)); views.push({ buffer: 0, byteOffset: len, byteLength: u.length, ...extra }); len += u.length + pad; return views.length - 1; };
const SZ = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }, T = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const read = (i) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], c = a.count * SZ[a.type], C = T[a.componentType], o = (v.byteOffset || 0) + (a.byteOffset || 0); return new C(Uint8Array.from(bin.subarray(o, o + c * C.BYTES_PER_ELEMENT)).buffer); };
const acc = [], add = (a) => acc.push(a) - 1;
for (const nd of j.nodes) {
  if (nd.mesh == null) continue; if (nd.rotation || nd.scale || nd.translation || nd.matrix) throw new Error('pièce déplacée : ' + nd.name);
  const M = j.meshes[nd.mesh], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of M.primitives) { const v = read(p.attributes.POSITION); v.forEach((x, i) => { lo[i % 3] = Math.min(lo[i % 3], x); hi[i % 3] = Math.max(hi[i % 3], x); }); }
  const s = Math.max(...hi.map((h, i) => h - lo[i])) || 1; nd.translation = lo; nd.scale = [s, s, s];
  for (const p of M.primitives) {
    const v = read(p.attributes.POSITION), N = v.length / 3, q = new Uint16Array(N * 4), mn = [65535, 65535, 65535], mx = [0, 0, 0]; for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) { const x = Math.round(((v[i * 3 + k] - lo[k]) / s) * 65535); q[i * 4 + k] = x; mn[k] = Math.min(mn[k], x); mx[k] = Math.max(mx[k], x); }
    const A = { POSITION: add({ bufferView: put(q, { byteStride: 8, target: 34962 }), componentType: 5123, normalized: true, count: N, type: 'VEC3', min: mn, max: mx }) };
    if (p.attributes.NORMAL != null) { const m = read(p.attributes.NORMAL), r = new Int8Array(N * 4); for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) r[i * 4 + k] = Math.round(m[i * 3 + k] * 127); A.NORMAL = add({ bufferView: put(r, { byteStride: 4, target: 34962 }), componentType: 5120, normalized: true, count: N, type: 'VEC3' }); }
    if (p.attributes.TEXCOORD_0 != null) { const m = read(p.attributes.TEXCOORD_0), r = new Uint16Array(N * 2); m.forEach((x, i) => (r[i] = Math.round((x - Math.floor(x === 1 ? 0 : x)) * 65535))); A.TEXCOORD_0 = add({ bufferView: put(r, { byteStride: 4, target: 34962 }), componentType: 5123, normalized: true, count: N, type: 'VEC2' }); }
    const ix = read(p.indices); p.indices = add({ bufferView: put(N < 65536 ? Uint16Array.from(ix) : ix, { target: 34963 }), componentType: N < 65536 ? 5123 : 5125, count: ix.length, type: 'SCALAR' }); p.attributes = A;
  }
}
for (const im of j.images || []) { const v = j.bufferViews[im.bufferView]; im.bufferView = put(bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength)); }
j.accessors = acc; j.bufferViews = views; j.buffers = [{ byteLength: len }]; for (const k of ['extensionsUsed', 'extensionsRequired']) j[k] = [...new Set([...(j[k] || []), 'KHR_mesh_quantization'])];
let js = Buffer.from(JSON.stringify(j)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 32)]); const h = Buffer.alloc(20), bh = Buffer.alloc(8);
h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + len, 8); h.writeUInt32LE(js.length, 12); h.writeUInt32LE(0x4e4f534a, 16); bh.writeUInt32LE(len, 0); bh.writeUInt32LE(0x004e4942, 4);
fs.writeFileSync(process.argv[3], Buffer.concat([h, js, bh, ...parts])); console.log(process.argv[3], fs.statSync(process.argv[3]).size, 'octets', acc.length, 'tableaux');
