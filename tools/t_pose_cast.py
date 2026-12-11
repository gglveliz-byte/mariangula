"""Rebind the existing textured plaza cast in a T stance, then retarget Mixamo Idle.
blender -b -t 2 -P tools/t_pose_cast.py -- web/assets/models/cast/dona-rosa.glb Idle.fbx output/dona-rosa
Only the seven existing upper-body deform bones are supported; no lip sync or leg rig is implied.
"""
import math, sys
from pathlib import Path
import bpy
from mathutils import Matrix, Quaternion, Vector
src, motion, dest = sys.argv[sys.argv.index('--')+1:]
dest = Path(dest).resolve()
dest.parent.mkdir(exist_ok=True, parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(Path(src).resolve()))
sc = bpy.context.scene
rig = next(o for o in sc.objects if o.type=='ARMATURE')
meshes = [o for o in sc.objects if o.type=='MESH' and any(m.type=='ARMATURE' and m.object==rig for m in o.modifiers)]
assert meshes
for ob in list(sc.objects):
 if ob!=rig and ob not in meshes:
  bpy.data.objects.remove(ob,do_unlink=True)
sc.render.fps=24
old={}
if rig.animation_data:
 for track in rig.animation_data.nla_tracks:
  if track.strips:
   old[track.name] = (int(track.strips[0].frame_start),int(track.strips[0].frame_end),{})
 for title,(first,last,poses) in old.items():
  for track in rig.animation_data.nla_tracks:track.mute=track.name!=title
  rig.animation_data.action=None
  for f in range(first,last+1,2):
   sc.frame_set(f)
   poses[f]={b.name:b.matrix.copy() for b in rig.pose.bones}
rig.animation_data_clear()
for b in rig.pose.bones:b.matrix_basis=Matrix.Identity(4)
bpy.context.view_layer.update()
arms=['arm.L','fore.L','arm.R','fore.R']
# Luz's original nearest-arm weighting incorrectly pinned hand tips to the skirt.
# Keep torso weights in the center, explicitly repaint her separated hands and lower sleeves.
if Path(src).stem=='plaza-luz':
 def blend01(a,b,v):
  t=max(0,min(1,(v-a)/(b-a)))
  return t*t*(3-2*t)
 for ob in meshes:
  vg={g.name:g for g in ob.vertex_groups}
  basis_names=['root','spine','head','arm.L','fore.L','arm.R','fore.R']
  image=next(i for i in bpy.data.images if 'basecolor' in i.name.lower())
  iw,ih=image.size
  pixels=image.pixels[:]
  uv=ob.data.uv_layers.active.data
  swatches={}
  for loop in ob.data.loops:
   u,v=uv[loop.index].uv
   pos=((int(v*ih)%ih)*iw+(int(u*iw)%iw))*4
   r,g,b,_=pixels[pos:pos+4]
   if r>b*1.18 and g>b*.89:swatches[loop.vertex_index]=True
  for v in ob.data.vertices:
   x,y,z=v.co
   side='L' if x>0 else 'R'
   if not .385<z<.773:continue
   xx=abs(x)
   inner=.138-.048*blend01(.59,.748,z)
   arm=blend01(inner,inner+.025,xx)*(1-blend01(.745,.774,z))
   if z<.53 and not swatches.get(v.index):arm*=blend01(.485,.53,z)
   if arm<.0001 and xx<.1:continue
   fore=1-blend01(.568,.646,z)
   root=1-blend01(.445,.585,z)
   w={'root':root*(1-arm),'spine':(1-root)*(1-arm),'arm.'+side:arm*(1-fore),'fore.'+side:arm*fore}
   for name in basis_names:
    if name not in vg:continue
    vg[name].remove([v.index])
    if w.get(name,0)>.0001:vg[name].add([v.index],w[name],'REPLACE')
def aim(b,d):
 v=b.tail-b.head
 assert v.length>.001
 q=v.normalized().rotation_difference(d.normalized())
 m=(q.to_matrix().to_4x4() @ b.matrix)
 m.translation=b.head
 b.matrix=m
 bpy.context.view_layer.update()
for name in arms:
 aim(rig.pose.bones[name],Vector((1 if name.endswith('L') else -1,0,0)))
def select(o):
 bpy.ops.object.select_all(action='DESELECT')
 o.select_set(True);bpy.context.view_layer.objects.active=o
for ob in meshes:
 select(ob)
 for m in list(ob.modifiers):
  if m.type=='ARMATURE' and m.object==rig:bpy.ops.object.modifier_apply(modifier=m.name)
select(rig)
bpy.ops.object.mode_set(mode='POSE')
bpy.ops.pose.armature_apply(selected=False)
bpy.ops.object.mode_set(mode='OBJECT')
for ob in meshes:
 m=ob.modifiers.new('T-pose skin','ARMATURE');m.object=rig;m.use_deform_preserve_volume=True
for name in arms:
 b=rig.data.bones[name]; d=(b.tail_local-b.head_local).normalized()
 assert abs(d.x)>.999 and abs(d.z)<.002, (name,list(d))
 print('REST',name,*[round(c,4) for c in d])
sc.frame_set(1)
select(rig)
rig.show_in_front=True
# Save a packed, editable true rest-pose reference. Export visual clothed textured skin as-is.
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(dest)+'.blend',compress=True)
def key(b,f,translate=False):
 b.rotation_mode='QUATERNION'
 b.keyframe_insert(data_path='rotation_quaternion',frame=f,group=b.name)
 if translate:b.keyframe_insert(data_path='location',frame=f,group=b.name)
def stash(name,action):
 track=rig.animation_data.nla_tracks.new();track.name=name
 strip=track.strips.new(name, int(action.frame_range[0]), action);strip.name=name
 rig.animation_data.action=None
 track.mute=True
def action(name):
 if hasattr(rig.animation_data,'action_slot'):rig.animation_data.action=None
 act=bpy.data.actions.new(name);rig.animation_data.action=act
 return act
rig.animation_data_create()
# Rebase the original in-game gesture using its sampled absolute transforms.
for title,(first,last,poses) in old.items():
 if 'gesture' not in title.lower():continue
 act=action('Gesture')
 for f,p in poses.items():
  sc.frame_set(f)
  for b in rig.pose.bones:
   b.rotation_mode='QUATERNION'
   b.matrix=p[b.name]
   bpy.context.view_layer.update()
   key(b,f,True)
 stash('Gesture',act)
before=set(sc.objects)
bpy.ops.import_scene.fbx(filepath=str(Path(motion).resolve()))
imported=[o for o in sc.objects if o not in before]
source=next(o for o in imported if o.type=='ARMATURE')
sact=source.animation_data.action
lo,hi=[round(v) for v in sact.frame_range]
def get(n):return source.pose.bones['mixamorig:'+n]
def des(s):
 return source.matrix_world.to_3x3() @ (get(s).tail-get(s).head).normalized()
# Derive source facing frame from named shoulders rather than assuming FBX world axes.
sx=(get('LeftArm').bone.head_local-get('RightArm').bone.head_local).normalized()
sz=Vector((0,0,1))
sx=(source.matrix_world.to_3x3() @ sx).normalized()
sz=(source.matrix_world.to_3x3() @ sz).normalized()
sy=sz.cross(sx).normalized()
basis=Matrix((sx,sy,sz))
act=action('Idle')
last={}
first={}
sc.frame_set(lo)
src_neutral={n:get(n).matrix.copy() for n in ['Hips','Spine2','Head']}
for f in range(lo,hi+1,2):
 sc.frame_set(f)
 snapshot={n:des(n) for n in ['LeftArm','LeftForeArm','RightArm','RightForeArm']}
 for b in rig.pose.bones:b.matrix_basis=Matrix.Identity(4);b.rotation_mode='QUATERNION'
 bpy.context.view_layer.update()
 for target,origin,damp in [('root','Hips',.35),('spine','Spine2',.6),('head','Head',.8)]:
  b=rig.pose.bones[target]
  mq=source.matrix_world.to_quaternion()
  d=basis.to_quaternion() @ mq @ (get(origin).matrix.to_quaternion() @ src_neutral[origin].to_quaternion().inverted()) @ mq.inverted() @ basis.to_quaternion().inverted()
  q=Quaternion().slerp(d,damp)
  m=q.to_matrix().to_4x4() @ b.matrix
  m.translation=b.head
  b.matrix=m
  bpy.context.view_layer.update()
 for side,label in [('L','Left'),('R','Right')]:
  for target,origin in [('arm.','Arm'),('fore.','ForeArm')]:
   name=target+side
   d=basis @ snapshot[label+origin]
   if Path(src).stem=='plaza-luz':
    # This shorter character's fixed skirt is wider than the source hips.
    sign=1 if side=='L' else -1
    d.x=sign*max(.31,sign*d.x)
    d.y=min(.10,max(-.22,d.y))
   aim(rig.pose.bones[name],d)
 for b in rig.pose.bones:
  if b.name in last and b.rotation_quaternion.dot(last[b.name])<0:b.rotation_quaternion.negate()
  last[b.name]=b.rotation_quaternion.copy()
  key(b,f-lo+1)
stash('Idle',act)
for ob in imported:bpy.data.objects.remove(ob,do_unlink=True)
for track in rig.animation_data.nla_tracks:track.mute=False
sc.frame_start=1;sc.frame_end=hi-lo+1;sc.frame_set(1)
select(rig)
for ob in meshes:ob.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(dest)+'.glb',export_format='GLB',use_selection=True,
 export_animations=True,export_animation_mode='NLA_TRACKS',export_yup=True,export_image_format='AUTO')
print('RETARGET',sact.name,lo,hi,'FRAME RANGE',act.frame_range[:])
