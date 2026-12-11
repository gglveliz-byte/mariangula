"""Preserve Tripo's color textures, reduce mesh size, and add a subtle standing / speaking rig.
blender -b -t 2 -P tools/rig_plaza_cast.py -- raw.glb output.glb actor [front|back]
"""
import math,sys
from pathlib import Path
import bpy
from mathutils import Vector, Quaternion
args=sys.argv[sys.argv.index('--')+1:]
src,out,actor=args[:3]
facing=args[3] if len(args)>3 else 'front'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
if not meshes: raise RuntimeError('The GLB contains no mesh')
bpy.ops.object.select_all(action='DESELECT')
for obj in meshes: obj.select_set(True)
bpy.context.view_layer.objects.active=meshes[0]
bpy.ops.object.join()
mesh=bpy.context.object
if facing=='back':mesh.rotation_euler.z+=math.pi
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
vs=mesh.data.vertices
minimum=[min(v.co[i] for v in vs) for i in range(3)]
maximum=[max(v.co[i] for v in vs) for i in range(3)]
h=maximum[2]-minimum[2]
if not h or (maximum[0]-minimum[0])/h>1.6: raise RuntimeError('Expected one upright character')
mesh.location=(-(minimum[0]+maximum[0])/2,-(minimum[1]+maximum[1])/2,-minimum[2])
mesh.scale=(1/h,)*3
mesh.location/=h
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
if len(mesh.data.polygons)>15500:
 mod=mesh.modifiers.new('Runtime mesh budget','DECIMATE')
 mod.ratio=15500/len(mesh.data.polygons);mod.use_collapse_triangulate=True
 bpy.ops.object.modifier_apply(modifier=mod.name)
for img in bpy.data.images:
 if img.type in ('RENDER_RESULT','COMPOSITING') or not img.has_data: continue
 w,h=img.size
 if max(w,h)>768:
  s=768/max(w,h)
  img.scale(max(1,round(w*s)),max(1,round(h*s)))
  # Repack the resized pixels instead of keeping the incoming full-size packed image.
  img.file_format='JPEG'
  tmp=str(Path(out).parent/(actor+'-'+bpy.path.clean_name(img.name)+'.jpg'))
  img.filepath_raw=tmp
  img.save()
  img.pack()
  Path(tmp).unlink()
mesh.name=actor+' · Modelo Tripo'
arm=bpy.data.armatures.new(actor+' · Esqueleto')
skel=bpy.data.objects.new(actor+' · Animación',arm);bpy.context.collection.objects.link(skel)
bpy.ops.object.select_all(action='DESELECT');skel.select_set(True);bpy.context.view_layer.objects.active=skel
bpy.ops.object.mode_set(mode='EDIT')
def bone(name,a,b,parent=None):
 n=arm.edit_bones.new(name);n.head=Vector(a);n.tail=Vector(b)
 if parent:n.parent=arm.edit_bones[parent]
bone('root',(0,0,.32),(0,0,.58))
bone('spine',(0,0,.58),(0,0,.77),'root')
bone('head',(0,0,.80),(0,0,.97),'spine')
# Adapt joints to the hands' actual lateral extension and height.
sides={}
for tag,k in [('L',1),('R',-1)]:
 band=sorted([(v.co.x*k,v.co.y,v.co.z) for v in mesh.data.vertices if .37<v.co.z<.86],reverse=True)
 xh,yh,zh=band[len(band[:10])//2] if band else (.29,0,.51)
 xh=max(.20,xh)
 xs=min(.156,xh*.55);za=.752 if actor!='rosa' else .74
 elbow=((xs+xh)*.5*k,yh*.48,(za+zh)*.5)
 bone('arm.'+tag,(xs*k,0,za),elbow,'spine')
 bone('fore.'+tag,elbow,(xh*k,yh,zh),'arm.'+tag)
 sides[tag]=(xs,xh,za,zh)
bpy.ops.object.mode_set(mode='OBJECT')
mesh.parent=skel
mod=mesh.modifiers.new('Cast skin','ARMATURE');mod.object=skel;mod.use_deform_preserve_volume=True
names=['root','spine','head','arm.L','fore.L','arm.R','fore.R']
g={name:mesh.vertex_groups.new(name=name) for name in names}
def clamp01(x): return max(0,min(1,x))
for v in mesh.data.vertices:
 x,y,z=v.co; tag='L' if x>=0 else 'R';x=abs(x)
 xs,xh,za,zh=sides[tag]
 root=1-clamp01((z-.47)/.17)
 head=clamp01((z-.785)/.066)
 width=max(.035,xh-xs)
 lane=za+(zh-za)*clamp01((x-xs)/width)
 armw=clamp01((x-xs+.008)/.066)*clamp01((.155-abs(z-lane))/.065)*(1-head)
 lower=clamp01((x-xs-width*.31)/max(.03,width*.28))
 weights={'root':root*(1-armw)*(1-head),'spine':(1-root)*(1-armw)*(1-head),'head':head,
          'arm.'+tag:armw*(1-lower),'fore.'+tag:armw*lower}
 for name,w in weights.items():
  if w>.00001:g[name].add([v.index],w,'REPLACE')
scene=bpy.context.scene;scene.render.fps=24
skel.animation_data_create()
def rot(b,axis,deg):
 return Quaternion(b.bone.matrix_local.to_quaternion().inverted()@Vector(axis),math.radians(deg))
def animate(name,duration,gesture):
 act=bpy.data.actions.new(name);skel.animation_data.action=act
 for fr in range(1,duration+2,6):
  phase=(fr-1)*math.tau/duration
  for b in skel.pose.bones:
   k=1 if b.name.endswith('L') else -1
   b.rotation_mode='QUATERNION'; b.rotation_quaternion=Quaternion()
   if b.name=='head':b.rotation_quaternion=rot(b,(0,0,1),3*math.sin(phase))@rot(b,(1,0,0),(3.6 if gesture else 1.8)*math.sin(phase))
   if b.name=='spine':b.rotation_quaternion=rot(b,(0,1,0),1.55*math.sin(phase))
   if b.name.startswith('arm.'):
    xs,xh,za,zh=sides[b.name[-1]]; spread=math.degrees(math.atan2(max(0,xh-xs),max(.05,za-zh)))
    settle=max(0,min(48,spread-11))
    approach=(.5-.5*math.cos(phase)) if gesture and k==1 else 0
    b.rotation_quaternion=rot(b,(0,1,0),k*(settle+.8*math.sin(phase)))@rot(b,(1,0,0),-12*approach)
   if b.name.startswith('fore.') and gesture and k==1:
    b.rotation_quaternion=rot(b,(1,0,0),-18*(.5-.5*math.cos(phase)))
   b.keyframe_insert(data_path='rotation_quaternion',frame=fr,group=b.name)
 track=skel.animation_data.nla_tracks.new();track.name=name
 strip=track.strips.new(name,1,act);strip.name=name
 skel.animation_data.action=None
 return act
animate('Idle',72,False);animate('Gesture',48,True)
scene.frame_start=1;scene.frame_end=73;scene.frame_set(1)
bpy.ops.object.select_all(action='DESELECT');mesh.select_set(True);skel.select_set(True)
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',use_selection=True,export_animations=True,
                         export_animation_mode='NLA_TRACKS',export_yup=True,export_image_format='AUTO',
                         export_jpeg_quality=84)
print(f'{actor} · {len(mesh.data.polygons)} polygons, {len(bpy.data.images)} texture maps')
