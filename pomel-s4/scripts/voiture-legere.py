# Fabrique une version légère d'une voiture de Pomel Drive (public/drive/leger/), pour en montrer beaucoup à la fois.
#   blender -b --factory-startup --python scripts/voiture-legere.py -- entree.glb sortie.glb 1      (0 : garder tous les triangles ; un nombre de plus, 0.33, allège encore)
# L'entrée doit être décompressée (Blender ne lit pas la compression des .glb du site). Les noms de matières ne changent pas : cars.js marche tel quel.
import bpy, sys, os
src, dst, target, *part = sys.argv[sys.argv.index('--')+1:]; target=int(target); part=float(part[0]) if part else 1
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
ms=[o for o in bpy.context.scene.objects if o.type=='MESH']
tri=lambda o: sum(len(p.vertices)-2 for p in o.data.polygons)
tot=sum(tri(o) for o in ms); print('LOD avant',tot,len(ms))
import mathutils
import re
# part de triangles gardée selon la matière : tôle presque entière, habitacle et mécanique presque rien
RULES=[(r'engine|logo|nameplate|badges_(body|int)|stitch|gauge|dashboard|emiss|badges$',0),(r'^glass|window|1018010001|carclr|body1|frame1|light_glass|glass_(head|tail)',0.8),(r'^paint$|^noir$',0.42),(r'^peinture$|^carbone$',0.5),(r'^mecanique$|^metal$|etrier',0.1),(r'cabin|interior|leather|cloth|darkgray|exhaust|brake|disk|caliper|rotor|chassis',0.1),(r'rim|tyre|tire|rubber|chrome|focus_3_674',0.34),(r'.',0.4)]
if target==0: RULES=[(r'.',1)]
gone=[]
for o in ms:
    t=tri(o); n=(o.material_slots[0].material.name if o.material_slots and o.material_slots[0].material else '')
    r=next(k for x,k in RULES if re.search(x,n,re.I))
    if r==0: gone.append(o); continue
    if r*part==1 or t<40: continue
    if o.data.users>1: o.data=o.data.copy()
    w=o.modifiers.new('w','WELD'); w.merge_threshold=0.0002/max(1e-6,o.matrix_world.to_scale().x)
    d=o.modifiers.new('d','DECIMATE'); d.ratio=r*part; d.use_collapse_triangulate=True
    # l'allègement peut envoyer un sommet loin de la pièce (le jeu poserait alors la voiture en l'air) : on le ramène dans la boîte d'origine
    bb=[mathutils.Vector(c) for c in o.bound_box]; lo=[min(c[k] for c in bb) for k in range(3)]; hi=[max(c[k] for c in bb) for k in range(3)]
    me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); far=[v for v in me.vertices if any(v.co[k]<lo[k]-.01 or v.co[k]>hi[k]+.01 for k in range(3))]
    if far:
        import bmesh
        print('SOMMETS PERDUS',o.name,len(far)); bm=bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[bm.verts[v.index] for v in far],context='VERTS'); bm.to_mesh(me); bm.free()
    o.modifiers.clear(); o.data=me
for o in gone: ms.remove(o); bpy.data.objects.remove(o,do_unlink=True)
for m in bpy.data.materials:
    if not m.node_tree: continue
    for n in m.node_tree.nodes:
        if n.type!='BSDF_PRINCIPLED': continue
        for k in ('Normal','Roughness','Metallic','Coat Normal'):
            i=n.inputs.get(k)
            if i and i.is_linked:
                m.node_tree.links.remove(i.links[0])
                if k=='Roughness': i.default_value=0.5
                if k=='Metallic': i.default_value=0.0
for im in bpy.data.images:
    if im.size[0]>256: im.scale(256, max(1,int(256*im.size[1]/im.size[0])))
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_apply=True, export_image_format='WEBP', export_image_quality=78, export_animations=False, export_tangents=False, export_materials='EXPORT', export_extras=False, export_yup=True)
dg=bpy.context.evaluated_depsgraph_get(); print('LOD apres',sum(sum(len(p.vertices)-2 for p in o.evaluated_get(dg).data.polygons) for o in ms),os.path.getsize(dst))
