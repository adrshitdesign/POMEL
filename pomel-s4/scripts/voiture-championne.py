# Prépare la voiture de championne à partir de « Car Concept » (Khronos, CC-BY 4.0) : logos retirés, pièces réunies par matière, maillage allégé.
#   blender -b --factory-startup --python scripts/voiture-championne.py -- CarConcept.glb sortie.glb      puis scripts/glb-compacter.mjs
# Les logos (plaque, pneus, moyeu du volant, reflets) ne sont pas couverts par la licence : ne pas les remettre.
import bpy, sys, os, re
src, dst = sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
DROP = r'^(License Plate|InteriorSteeringEmblem|Engine)$'
# matière d'origine : [nom, couleur, métal, rugosité, émission, part de triangles gardée]
M = {'Paint 1 Carmine':['peinture',(0.58,0.36,0.02),.5,.25,None,.8], 'Paint 2 Carmine':['carbone',(0.014,0.015,0.017),.35,.32,None,.6], 'Glass':['glass',(0.01,0.014,0.016),0,.05,None,.6],
 'Mechanical':['mecanique',(0.03,0.03,0.03),.6,.6,None,.7], 'Interior 1':['interior_noir',(0.012,0.012,0.013),0,.7,None,.7], 'Interior 2':['interior_noir',0,0,0,None,.7], 'Interior 3 Carmine':['interior_creme',(0.3,0.26,0.19),0,.75,None,.7],
 'Panel Sides':['interior_noir',0,0,0,None,.7], 'Floormat':['interior_noir',0,0,0,None,.6], 'Hardware':['metal',(0.27,0.27,0.27),.9,.45,None,.5], 'Dashboard':['interior_noir',0,0,0,None,1],
 'Signallight':['clignotant',(0.03,0.014,0),0,.4,(.8,.35,0),1], 'Brakelight':['taillight',(0.05,0,0),0,.4,(.7,0,0),1], 'Headlight':['headlight',(0.5,0.55,0.6),0,.3,(.54,.74,1),1],
 'Mirror':['mirror',(0.9,0.9,0.9),1,.02,None,1], 'Brake':['etrier',(0.75,0.5,0.03),.5,.3,None,.22], 'Disc':['disc',(0.2,0.2,0.21),.9,.4,None,1], 'Tireside':['tire',(0.012,0.012,0.012),0,.75,None,1], 'Tiretread':['tire',0,0,0,None,1],
 'Rim2':['rim',(0.6,0.6,0.62),1,.22,None,.3], 'Rim1':['rim_noir',(0.015,0.015,0.015),.6,.35,None,.3], None:['noir',(0.012,0.012,0.012),0,.6,None,.35]}
ao = next((n.image for m in bpy.data.materials if m.node_tree for n in m.node_tree.nodes if n.type=='TEX_IMAGE' and n.image and tuple(n.image.size)==(2048,2048)), None)
ao.scale(1024,1024); px=ao.pixels[:]; ao=bpy.data.images.new('ombrage',1024,1024); ao.colorspace_settings.name='Non-Color'; ao.pixels=px; ao.pack()
grp = bpy.data.node_groups.new('glTF Material Output','ShaderNodeTree'); grp.interface.new_socket('Occlusion',in_out='INPUT',socket_type='NodeSocketFloat')
made = {}
def mat(key):
    n,c,me,ro,em,_ = M[key]
    if n in made: return made[n]
    if c==0: return mat(next(k for k,v in M.items() if v[0]==n and v[1]!=0))
    m = bpy.data.materials.new(n); m.use_nodes=True; t=m.node_tree; b=next(x for x in t.nodes if x.type=='BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value=(*c,1); b.inputs['Metallic'].default_value=me; b.inputs['Roughness'].default_value=ro
    if em: b.inputs['Emission Color'].default_value=(*em,1); b.inputs['Emission Strength'].default_value=1
    if n=='glass': b.inputs['Alpha'].default_value=.42; m.surface_render_method='BLENDED'
    elif not em and n!='mirror':
        i=t.nodes.new('ShaderNodeTexImage'); i.image=ao; u=t.nodes.new('ShaderNodeUVMap'); u.uv_map='AO'; t.links.new(u.outputs[0],i.inputs[0])
        s=t.nodes.new('ShaderNodeSeparateColor'); t.links.new(i.outputs[0],s.inputs[0]); g=t.nodes.new('ShaderNodeGroup'); g.node_tree=grp; t.links.new(s.outputs[0],g.inputs['Occlusion'])
    m.use_backface_culling = False; made[n]=m; return m
tri=lambda o: sum(len(p.vertices)-2 for p in o.data.polygons)
ms=[o for o in bpy.context.scene.objects if o.type=='MESH']; print('AVANT',sum(map(tri,ms)))
for sd in 'LR':  # roues avant droites, comme celles de l'arrière
    f,r=bpy.data.objects['WheelFront'+sd],bpy.data.objects['WheelRear'+sd]; print('ROUE',sd,[round(x,2) for x in f.matrix_basis.to_euler()],[round(x,2) for x in r.matrix_basis.to_euler()])
    f.rotation_mode=r.rotation_mode='QUATERNION'; f.rotation_quaternion=r.rotation_quaternion
bpy.context.view_layer.update()
groups={}
for o in list(ms):
    if re.match(DROP,o.name): bpy.data.objects.remove(o,do_unlink=True); continue
    wh=None; p=o
    while p: 
        if re.match(r'Wheel(Front|Rear)[LR]$',p.name): wh=p.name
        p=p.parent
    if o.data.users>1: o.data=o.data.copy()
    uv=o.data.uv_layers  # l'ombrage précalculé est sur la deuxième carte
    keep=uv[1] if len(uv)>1 else (uv[0] if len(uv) else None)
    if keep:
        keep.name='AO'
        for x in [x.name for x in uv if x.name!='AO']: uv.remove(uv[x])
    keys=[re.sub(r'\.\d+$','',s.material.name) if s.material and not s.material.name.startswith('Material') else None for s in o.material_slots] or [None]
    keys=[k if k in M else None for k in keys]
    r=min(M[k][5] for k in keys)
    if 'WindshieldWipers' in o.name and 'Base' not in o.name: r=.05
    for i,k in enumerate(keys):
        if i<len(o.material_slots): o.material_slots[i].material=mat(k)
        else: o.data.materials.append(mat(k))
    if r<1:
        w=o.modifiers.new('w','WELD'); w.merge_threshold=0.0002
        d=o.modifiers.new('d','DECIMATE'); d.ratio=r; d.use_collapse_triangulate=True
    groups.setdefault((wh if wh and not all(M[k][0]=='etrier' for k in keys) else 'caisse'),[]).append(o)
bpy.context.view_layer.update()
dg=bpy.context.evaluated_depsgraph_get(); out=[]
for g,L in groups.items():
    new=[]
    for o in L:
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg); me.transform(o.matrix_world)
        if o.matrix_world.determinant()<0: me.flip_normals()
        q=bpy.data.objects.new(g+'_',me); bpy.context.scene.collection.objects.link(q); new.append(q)
    bpy.ops.object.select_all(action='DESELECT'); [q.select_set(True) for q in new]; bpy.context.view_layer.objects.active=new[0]; bpy.ops.object.join(); q=bpy.context.view_layer.objects.active
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.separate(type='MATERIAL'); bpy.ops.object.mode_set(mode='OBJECT')
    for o in bpy.context.selected_objects:
        used={p.material_index for p in o.data.polygons}; n=o.material_slots[next(iter(used))].material if o.data.polygons else None
        if not n: bpy.data.objects.remove(o,do_unlink=True); continue
        o.data.materials.clear(); o.data.materials.append(n)
        for p in o.data.polygons: p.material_index=0
        o.name=f'{g}_{n.name}'; out.append(o)
for o in list(bpy.context.scene.objects):
    if o not in out: bpy.data.objects.remove(o,do_unlink=True)
print('APRES',sum(map(tri,out)),[(o.name,tri(o)) for o in out])
bpy.ops.export_scene.gltf(filepath=dst,export_format='GLB',export_image_format='WEBP',export_image_quality=80,export_animations=False,export_tangents=False,export_extras=False,export_yup=True); print('OCTETS',os.path.getsize(dst))
