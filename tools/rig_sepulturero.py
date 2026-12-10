"""Offline shading and walk cycle for the exported Tripo P2 mesh.
Usage: blender -b -t 2 -P tools/rig_sepulturero.py -- source.glb out.glb
"""
import math,sys
import bpy
from mathutils import Vector,Quaternion
src,out=sys.argv[sys.argv.index("--")+1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
mesh=next(o for o in bpy.context.scene.objects if o.type=="MESH")
bpy.context.view_layer.objects.active=mesh
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
lo=min(v.co.z for v in mesh.data.vertices);hi=max(v.co.z for v in mesh.data.vertices)
mesh.location.z=-lo
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
h=hi-lo
pal=[('Fieltro oscuro',(.035,.025,.020),.95),('Piel',(.42,.25,.16),.78),('Lana',(.075,.050,.035),.98),('Lino',(.48,.37,.25),.92),('Pantalón',(.04,.053,.057),.91),('Bota',(.05,.038,.033),.77)]
mesh.data.materials.clear()
for name,color,roughness in pal:
 mat=bpy.data.materials.new(name);mat.use_nodes=True
 p=mat.node_tree.nodes.get("Principled BSDF");p.inputs["Base Color"].default_value=(*color,1);p.inputs["Roughness"].default_value=roughness
 mesh.data.materials.append(mat)
for p in mesh.data.polygons:
 x,y,z=(sum((mesh.data.vertices[i].co for i in p.vertices),Vector())/len(p.vertices))/h
 if z>.94:idx=0
 elif z>.812 or (abs(x)>.438 and z>.62):idx=1
 elif z>.67 and abs(x)>.29:idx=3
 elif z>.53:idx=2
 elif z>.12:idx=4
 else:idx=5
 p.material_index=idx
mesh.name="Sepulturero de San Diego"
arm=bpy.data.armatures.new("Esqueleto de patrulla")
obj=bpy.data.objects.new("Patrulla",arm);bpy.context.collection.objects.link(obj)
bpy.ops.object.select_all(action='DESELECT');obj.select_set(True);bpy.context.view_layer.objects.active=obj
bpy.ops.object.mode_set(mode='EDIT')
def bone(n,a,b,par=None):
 x=arm.edit_bones.new(n);x.head=Vector(a)*h;x.tail=Vector(b)*h
 if par:x.parent=arm.edit_bones[par]
 return x
bone('pelvis',(0,0,.48),(0,0,.58))
bone('spine',(0,0,.58),(0,0,.75),'pelvis')
bone('head',(0,0,.77),(0,0,.96),'spine')
for tag,k in [('L',1),('R',-1)]:
 bone('thigh.'+tag,(.094*k,0,.49),(.089*k,-.01,.25),'pelvis')
 bone('shin.'+tag,(.089*k,-.01,.25),(.093*k,0,.063),'thigh.'+tag)
 bone('foot.'+tag,(.093*k,0,.069),(.095*k,-.075,.038),'shin.'+tag)
 bone('upper.'+tag,(.152*k,0,.758),(.281*k,0,.733),'spine')
 bone('lower.'+tag,(.281*k,0,.733),(.410*k,0,.709),'upper.'+tag)
 bone('hand.'+tag,(.410*k,0,.709),(.47*k,0,.70),'lower.'+tag)
bpy.ops.object.mode_set(mode="OBJECT")
mesh.select_set(True)
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
groups={g.name:g for g in mesh.vertex_groups}
# Repair any vertices the heat solver leaves unweighted without touching valid assignments.
for v in mesh.data.vertices:
 if sum(g.weight for g in v.groups)>0.001:continue
 x,y,z=v.co/h; side='L' if x>=0 else 'R'
 name='head' if z>.8 else ('lower.'+side if abs(x)>.29 else 'spine') if z>.58 else 'pelvis' if z>.45 else ('thigh.'+side if z>.25 else 'shin.'+side if z>.075 else 'foot.'+side)
 g=groups.get(name)
 if g is None:g=mesh.vertex_groups.new(name=name);groups[name]=g
 g.add([v.index],1,'REPLACE')
if not any(m.type=='ARMATURE' for m in mesh.modifiers):
 m=mesh.modifiers.new("Patrulla","ARMATURE");m.object=obj
obj.animation_data_create()
act=bpy.data.actions.new("PatrolWalk");obj.animation_data.action=act
def q(b,axis,deg):
 return Quaternion(b.bone.matrix_local.to_quaternion().inverted()@Vector(axis),math.radians(deg))
for f in range(1,26,2):
 phase=(f-1)/24*math.tau
 for name,b in obj.pose.bones.items():
  b.rotation_mode='QUATERNION';b.rotation_quaternion=Quaternion()
  if name=='pelvis':
   b.location=(0,.015*h*(1-math.cos(2*phase)),0)
   b.keyframe_insert(data_path='location',frame=f)
  if name=='spine':b.rotation_quaternion=q(b,(0,0,1),2.0*math.sin(phase))
  if name=='head':b.rotation_quaternion=q(b,(0,0,1),-3.2*math.sin(phase))
  if '.' in name:
   kind,tag=name.split('.');k=1 if tag=='L' else -1; ph=phase+(0 if k==1 else math.pi)
   if kind=='thigh':b.rotation_quaternion=q(b,(1,0,0),20*math.sin(ph))
   if kind=='shin':b.rotation_quaternion=q(b,(1,0,0),-34*max(0,math.sin(ph+.8)))
   if kind=='foot':b.rotation_quaternion=q(b,(1,0,0),11*math.sin(ph))
   if kind=='upper':b.rotation_quaternion=q(b,(0,1,0),k*66) @ q(b,(1,0,0),-18*math.sin(ph))
   if kind=='lower':b.rotation_quaternion=q(b,(0,0,1),-k*(11+5*math.cos(ph)))
  b.keyframe_insert(data_path='rotation_quaternion',frame=f)
bpy.context.scene.render.fps=24
bpy.context.scene.frame_set(1)
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_animations=True,export_yup=True)
