# python scripts/objet-3d.py nom,image.png,triangles[,graine[,angle]] ... : une image sur fond uni devient un objet 3D texturé (ComfyUI local, TRELLIS.2, 80 à 120 s, 12 Go de mémoire vidéo).
# image : dans ComfyUI/input ; résultat : ComfyUI/output/pomel-toit3d/. Ensuite : scripts/objet-3d-alleger.py.
import json,sys,time,shutil,urllib.request as u
H='http://127.0.0.1:8188'
def post(p,d): return json.load(u.urlopen(u.Request(H+p,json.dumps(d).encode(),{'Content-Type':'application/json'})))
def run(nom,img,faces,seed=42,res=1024,tex=1024,crease=60,steps=12):
    n=lambda t,**k:{'class_type':t,'inputs':k}
    W={'img':n('LoadImage',image=img),'bgm':n('LoadBackgroundRemovalModel',bg_removal_name='birefnet.safetensors'),'bg':n('RemoveBackground',bg_removal_model=['bgm',0],image=['img',0]),
    'crop':n('ImageCropToMask',images=['img',0],masks=['bg',0],width=1024,height=1024,pad_factor=1.1,grow_mask=0,background='#000000'),
    'clip':n('CLIPVisionLoader',clip_name='dino_v3_vit_l.safetensors'),'cond':n('Trellis2Conditioning',clip_vision_model=['clip',0],image=['crop',0]),
    'unet':n('UNETLoader',unet_name='trellis_2_int8_convrot.safetensors',weight_dtype='default'),'vs':n('VAELoader',vae_name='trellis_2_shape_vae_bf16.safetensors'),'vt':n('VAELoader',vae_name='trellis_2_texture_vae_bf16.safetensors'),
    'c1':n('CFGOverride',model=['unet',0],cfg=1,start_percent=.667,end_percent=1),'r1':n('RescaleCFG',model=['c1',0],multiplier=.7),'m1':n('ModelSamplingSD3',model=['r1',0],shift=5),
    'c2':n('CFGOverride',model=['unet',0],cfg=1,start_percent=.769,end_percent=1),'r2':n('RescaleCFG',model=['c2',0],multiplier=.5),
    'e':n('EmptyTrellis2LatentStructure',batch_size=1)}
    ks=lambda m,p,ng,l,s,st,cfg,sch='normal':n('KSampler',model=m,positive=p,negative=ng,latent_image=l,seed=s,steps=st,cfg=cfg,sampler_name='euler',scheduler=sch,denoise=1)
    W.update({'k1':ks(['m1',0],['cond',0],['cond',1],['e',0],seed,12,7.5),'vox':n('VaeDecodeStructureTrellis2',samples=['k1',0],vae=['vs',0],resolution='32'),
    'ss':n('Trellis2ShapeStage',positive=['cond',0],negative=['cond',1],voxel=['vox',0]),'k2':ks(['r2',0],['ss',0],['ss',1],['ss',2],seed,steps,7.5),
    'up':n('Trellis2UpsampleStage',positive=['ss',0],negative=['ss',1],shape_latent=['k2',0],vae=['vs',0],target_resolution=res),'k3':ks(['r2',0],['up',0],['up',1],['up',2],seed,steps,7.5,'simple'),
    'mesh':n('VaeDecodeShapeTrellis',samples=['k3',0],vae=['vs',0]),'ts':n('Trellis2TextureStage',positive=['up',0],negative=['up',1],shape_latent=['k3',0]),
    'k4':ks(['unet',0],['ts',0],['ts',1],['ts',2],seed+1,12,1),'tv':n('VaeDecodeTextureTrellis',samples=['k4',0],vae=['vt',0],shape_subdivides=['mesh',1]),
    'hi':{'class_type':'RemeshMesh','inputs':{'mesh':['mesh',0],'resolution':512,'sign_mode':'solid','sign_mode.fill':20,'sign_mode.qef':False,'band':1,'project_back':0,'fix_poles':False,'smooth_iters':2,'drop_small_components':.01,'precluster_max_verts':20000000}},
    'lo':{'class_type':'DecimateMesh','inputs':{'mesh':['hi',0],'target_face_count':faces,'placement_mode':'qem','placement_mode.line_quadric_weight':0,'placement_mode.feature_edge_quadric_weight':0,'placement_mode.feature_edge_min_dihedral_deg':30,'placement_mode.clamp_v_to_edge':True}},
    'sm':n('MeshSmoothNormals',mesh=['lo',0],crease_angle=crease),'uv':n('UnwrapMesh',mesh=['sm',0],segmenter='adaptive',resolution=tex,padding=3,weld_distance=.0002),
    'bk':n('BakeTextureFromVoxel',mesh=['uv',0],voxel_colors=['tv',0],texture_size=tex,reference_mesh=['mesh',0]),'nm':n('BakeNormalMapFromMesh',low_poly=['uv',0],high_poly=['hi',0],resolution=tex,cage_distance=.05,ignore_backfaces=True),
    'ao':n('BakeAmbientOcclusion',low_poly=['uv',0],high_poly=['hi',0],resolution=tex,samples=64,max_distance=.5,strength=1,bias=.01),
    'ap':n('ApplyTextureToMesh',mesh=['uv',0],base_color=['bk',0],metallic=['bk',1],roughness=['bk',2],occlusion=['ao',0],normal_map=['nm',0]),'f':n('MeshToFile3D',mesh=['ap',0]),
    'save':n('Save3DAdvanced',model_3d=['f',0],filename_prefix=f'pomel-toit3d/{nom}',viewport_state='',width=1024,height=1024)})
    t=time.time()
    try: pid=post('/prompt',{'prompt':W})['prompt_id']
    except u.HTTPError as e: print(nom,'REFUS',e.read().decode()[:2500]); return
    while True:
        time.sleep(2); h=json.load(u.urlopen(H+'/history/'+pid))
        if pid in h:
            s=h[pid]['status']; 
            if s['status_str']!='success': print(nom,'ERREUR',[m[1].get('exception_message','')[:600]+' @'+str(m[1].get('node_id')) for m in s['messages'] if m[0]=='execution_error'])
            else: print(nom,round(time.time()-t),'s',json.dumps(h[pid]['outputs'])[:300])
            return
if __name__=='__main__':
    for a in sys.argv[1:]:
        p=a.split(','); run(p[0],p[1],int(p[2]),int(p[3]) if len(p)>3 else 42,**({'crease':float(p[4])} if len(p)>4 else {}))
