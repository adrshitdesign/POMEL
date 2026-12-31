// À lancer depuis pomel-s4 : node scripts/glb-decompresser.mjs <dossier de sortie> 106.glb passat.glb … (avant voiture-legere.py)
// glb compressé (meshopt) → glb simple, lisible par Blender
import fs from 'fs'; 
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'; await MeshoptDecoder.ready;
for (const f of process.argv.slice(3)) {
  const b=fs.readFileSync('public/drive/'+f), jl=b.readUInt32LE(12), j=JSON.parse(b.subarray(20,20+jl)), bin=b.subarray(20+jl+8);
  const out=[]; let len=0;
  j.bufferViews=j.bufferViews.map(v=>{const x=v.extensions?.EXT_meshopt_compression; let d; if(x){d=new Uint8Array(x.count*x.byteStride);MeshoptDecoder.decodeGltfBuffer(d,x.count,x.byteStride,new Uint8Array(bin.subarray(x.byteOffset||0,(x.byteOffset||0)+x.byteLength)),x.mode,x.filter);}else d=bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength);
    const n={buffer:0,byteOffset:len,byteLength:d.length}; if(v.byteStride||(x&&x.mode==='ATTRIBUTES'))n.byteStride=v.byteStride||x.byteStride; if(v.target)n.target=v.target; out.push(Buffer.from(d)); len+=d.length; const p=(4-len%4)%4; if(p){out.push(Buffer.alloc(p));len+=p;} return n;});
  j.buffers=[{byteLength:len}]; for(const k of ['extensionsUsed','extensionsRequired']) if(j[k]) {j[k]=j[k].filter(e=>e!=='EXT_meshopt_compression'); if(!j[k].length) delete j[k];}
  let js=Buffer.from(JSON.stringify(j)); js=Buffer.concat([js,Buffer.alloc((4-js.length%4)%4,32)]); const h=Buffer.alloc(20); h.writeUInt32LE(0x46546C67,0);h.writeUInt32LE(2,4);h.writeUInt32LE(20+js.length+8+len,8);h.writeUInt32LE(js.length,12);h.writeUInt32LE(0x4E4F534A,16); const bh=Buffer.alloc(8);bh.writeUInt32LE(len,0);bh.writeUInt32LE(0x004E4942,4);
  fs.writeFileSync(process.argv[2]+'/'+f,Buffer.concat([h,js,bh,...out]));
  let tri=0; for(const m of j.meshes)for(const p of m.primitives)tri+=j.accessors[p.indices??p.attributes.POSITION].count/3; console.log(f,Math.round(tri),'triangles',j.meshes.length,'pièces',j.materials.length,'matières',(j.images||[]).length,'images',(j.images||[]).map(i=>i.mimeType).join(','),j.extensionsRequired||'');
}
