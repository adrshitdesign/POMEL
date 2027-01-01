# python scripts/objet-3d-alleger.py entree.glb id public/drive/toit/id.glb [512] (numpy, pillow, scipy) : objet de l'IA -> petit .glb du jeu, posé à y = 0, centré, plus grande mesure = 1, images webp.
import sys,json,struct,io,numpy as np
from PIL import Image
from scipy import ndimage as nd
src,ID,out=sys.argv[1:4]; T=int(sys.argv[4]) if len(sys.argv)>4 else 512
b=open(src,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); B=b[20+n+8:]
CT={5120:'i1',5121:'u1',5122:'i2',5123:'u2',5125:'u4',5126:'f4'}; SZ={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
def rd(i):
    a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); c=SZ[a['type']]; assert not v.get('byteStride') or v['byteStride']==c*np.dtype(CT[a['componentType']]).itemsize
    return np.frombuffer(B,CT[a['componentType']],a['count']*c,o).reshape(-1,c)
prims=[p for m in j['meshes'] for p in m['primitives']]; assert len(prims)==1,len(prims); p=prims[0]
P=rd(p['attributes']['POSITION']).astype('f4').copy(); N=rd(p['attributes']['NORMAL']).astype('f4'); U=rd(p['attributes']['TEXCOORD_0']).astype('f4'); I=rd(p['indices']).ravel().astype('u4')
for nd_ in j['nodes']: assert not any(k in nd_ for k in('rotation','scale','translation','matrix')),nd_
lo,hi=P.min(0),P.max(0); s=(hi-lo).max(); P=(P-[(lo[0]+hi[0])/2,lo[1],(lo[2]+hi[2])/2])/s; P=P.astype('f4')
M=j['materials'][p['material']]; pb=M['pbrMetallicRoughness']
def im(t):
    x=j['images'][j['textures'][t['index']]['source']]; v=j['bufferViews'][x['bufferView']]; o=v.get('byteOffset',0); return Image.open(io.BytesIO(B[o:o+v['byteLength']])).convert('RGB').resize((T,T),Image.LANCZOS)
base=im(pb['baseColorTexture']); nor=im(M['normalTexture']); orm=np.asarray(im(pb['metallicRoughnessTexture'])).copy()
orm[...,0]=np.asarray(im(M['occlusionTexture']))[...,0] if 'occlusionTexture' in M else 255
imgs=[(base,80),(nor,82),(Image.fromarray(orm),70)]
if ID in('gyro','taxi'): # ce qui s'allume : trouvé à la couleur
    a=np.asarray(base).astype(float)/255; r,g,bl=a[...,0],a[...,1],a[...,2]; sat=a.max(-1)-a.min(-1)
    m={'gyro':(bl>r+.18)&(bl>.3),'rampe':(r>.45)&(g>.3)&(bl<.7*r),'taxi':(r>.85)&(g>.72)&(bl>.38)}[ID]; m=nd.binary_opening(m); m=nd.binary_closing(m,iterations=9) if ID=='rampe' else m; m=nd.gaussian_filter(m.astype(float),1)
    if ID=='gyro': k=m[...,None]; a=a*(1-k)+k*(a.max(-1,keepdims=True)*np.array([.1,.42,1.25])+a.min(-1,keepdims=True)*.6).clip(0,1); imgs[0]=(Image.fromarray((a*255).astype('u1')),80) # bleu franc plutôt que marine
    imgs.append((Image.fromarray((a*m[...,None]*255).astype('u1')),78)); print('allumé',round(m.mean()*100,1),'%')
buf=b'';V=[];A=[]
def view(d,**k):
    global buf; V.append({'buffer':0,'byteOffset':len(buf),'byteLength':len(d),**k}); buf+=d+b'\0'*((-len(d))%4); return len(V)-1
def acc(x,t,ty,bs=0,**k): A.append({'bufferView':view(x.tobytes(),**({'byteStride':bs} if bs else {})),'componentType':t,'count':len(x),'type':ty,**k}); return len(A)-1
# nombres compressés : positions sur 16 bits (étalées par la pièce : scale/translation), normales sur 8, images sur 16
q0=P.min(0); qs=float((P.max(0)-q0).max()); q4=np.zeros((len(P),4),'u2'); q4[:,:3]=np.round((P-q0)/qs*65535); n4=np.zeros((len(P),4),'i1'); n4[:,:3]=np.round(N*127); u2=np.round(np.clip(U,0,1)*65535).astype('u2')
at={'POSITION':acc(q4,5123,'VEC3',bs=8,normalized=True,min=q4[:,:3].min(0).tolist(),max=q4[:,:3].max(0).tolist()),'NORMAL':acc(n4,5120,'VEC3',bs=4,normalized=True),'TEXCOORD_0':acc(u2,5123,'VEC2',bs=4,normalized=True)}; ix=acc(I.astype('u2') if len(P)<65536 else I,5123 if len(P)<65536 else 5125,'SCALAR'); im2=[];tx=[]
for x,q in imgs:
    f=io.BytesIO(); x.save(f,'WEBP',quality=q,method=6); im2.append({'bufferView':view(f.getvalue()),'mimeType':'image/webp'}); tx.append({'extensions':{'EXT_texture_webp':{'source':len(im2)-1}}})
mat={'name':ID,'pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicRoughnessTexture':{'index':2}},'normalTexture':{'index':1},'occlusionTexture':{'index':2}}
if len(imgs)>3: mat.update(emissiveTexture={'index':3},emissiveFactor=[1,1,1])
J={'asset':{'version':'2.0','generator':'Pomel : image (Z-Image) puis 3D (TRELLIS.2)'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'mesh':0,'name':ID,'translation':q0.tolist(),'scale':[qs]*3}],'meshes':[{'primitives':[{'attributes':at,'indices':ix,'material':0}]}],'materials':[mat],'textures':tx,'images':im2,'accessors':A,'bufferViews':V,'buffers':[{'byteLength':len(buf)}],'extensionsUsed':['EXT_texture_webp','KHR_mesh_quantization'],'extensionsRequired':['EXT_texture_webp','KHR_mesh_quantization']}
h=json.dumps(J).encode(); h+=b' '*((-len(h))%4); open(out,'wb').write(b'glTF'+struct.pack('<II',2,28+len(h)+len(buf))+struct.pack('<I',len(h))+b'JSON'+h+struct.pack('<I',len(buf))+b'BIN\0'+buf)
print(ID,len(I)//3,'triangles',len(P),'points','mesures',((hi-lo)/s).round(2).tolist(),len(buf)//1024,'ko')
