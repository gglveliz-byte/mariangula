"""Blender 4.3: keep Tomás's skinned bind pose and add restrained acting.
blender -b -t 2 -P animate_tomas.py -- <source.glb> <output.glb>
No automatic rest-pose conversion: the poncho and footwear share geometry.
"""
import json, math, sys
from pathlib import Path
import bpy, numpy as np
from mathutils import Quaternion, Vector
source, target = [Path(i).resolve() for i in sys.argv[sys.argv.index('--')+1:]]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source))
sc=bpy.context.scene
sc.render.fps=24
rig=next(o for o in sc.objects if o.type=='ARMATURE')
geo=next(o for o in sc.objects if o.type=='MESH' and o.parent==rig)
sc.frame_set(1)
# Preserve the production idle base pose (toy stays close to the chest).
base={b.name:b.matrix_basis.copy().to_quaternion() for b in rig.pose.bones}
rig.animation_data_clear()
rig.animation_data_create()
for a in list(bpy.data.actions): bpy.data.actions.remove(a)
for b in rig.pose.bones: b.rotation_mode='QUATERNION'
axes={b.name:tuple(b.bone.matrix_local.to_quaternion().inverted() @ Vector(v)
                 for v in ((1,0,0),(0,0,1),(0,-1,0))) for b in rig.pose.bones}
def q(name, x,y,z):
    ax,ay,az=axes[name]
    return Quaternion(ay,math.radians(y)) @ Quaternion(ax,math.radians(x)) @ Quaternion(az,math.radians(z))
def act(name, states):
    a=bpy.data.actions.new(name)
    a.use_fake_user=True
    rig.animation_data.action=a
    for f, joints in states:
        for b in rig.pose.bones:
            b.rotation_quaternion=base[b.name] @ q(b.name,*joints.get(b.name,(0,0,0)))
            b.keyframe_insert(data_path='rotation_quaternion',frame=f,group=b.name)
    for fc in a.fcurves:
        for k in fc.keyframe_points:
            k.handle_left_type=k.handle_right_type='AUTO_CLAMPED'
    return a
# Axes in asset-world convention: forward flex, yaw, sideways lean. No root motion or
# independent steps; use walking animation on a remeshed, separately weighted future rig.
idle=act('Idle',[
(1,{}),
(13,{'spine':(-.9,1,.4),'head':(1,-2,-1),'fore.L':(.9,0,0)}),
(26,{'spine':(-1.25,.7,.8),'head':(-.6,-3,-1.7),'fore.L':(.6,0,.5)}),
(43,{'spine':(.4,-.9,-.8),'head':(.9,1,.8),'fore.L':(-.5,0,0)}),
(57,{'spine':(-.85,-.65,-.4),'head':(-.5,1.8,.8),'fore.L':(.8,0,.4)}),
(73,{})])
gesture=act('Gesture',[
(1,{}),
(5,{'head':(-.8,3.2,1)}),
(12,{'spine':(-1.1,1.45,1.1),'head':(-4,8.2,2.3),'arm.L':(-1.5,.5,0),'fore.L':(3,.3,-.5)}),
(18,{'spine':(-.6,1,.7),'head':(1.8,7.0,1.55),'arm.L':(-1,.4,.2),'fore.L':(4.4,.65,-.5)}),
(23,{'spine':(.25,1,.25),'head':(4.3,6.3,1),'arm.L':(-.3,.15,.1),'fore.L':(3.1,.3,-.4)}),
(29,{'spine':(.4,.6,-.2),'head':(.3,4.1,.6),'fore.L':(2,.1,-.3)}),
(39,{'spine':(-.25,.2,-.25),'head':(-1,1,.3),'fore.L':(.8,0,-.05)}),
(49,{})])
# Evaluate actual skin deformation, relative to the baseline, every two frames.
def positions():
    ev=geo.evaluated_get(bpy.context.evaluated_depsgraph_get())
    buf=np.empty(len(ev.data.vertices)*3,dtype=np.float32);ev.data.vertices.foreach_get('co',buf)
    return buf.reshape(-1,3)
edges=np.array([tuple(e.vertices) for e in geo.data.edges]); 
def lengths(pos):return np.linalg.norm(pos[edges[:,0]]-pos[edges[:,1]],axis=1)
rig.animation_data.action=idle
sc.frame_set(1)
baseline=positions()
length0=lengths(baseline)
valid=length0>.0008
report={}
for clip, last in ((idle,73),(gesture,49)):
    rig.animation_data.action=clip
    frac,deltas,fold=[],[],[]
    for f in range(1,last+1,2):
        sc.frame_set(f)
        xyz=positions()
        delta=np.linalg.norm(xyz-baseline,axis=1)
        r=lengths(xyz)[valid]/length0[valid]
        frac.append(float(np.quantile(np.abs(r-1),.99)))
        fold.append(float(np.max(np.abs(r-1))))
        deltas.append(float(delta.max()))
    assert max(frac)<.18, (clip.name,frac)
    report[clip.name]=dict(frames=last,maximum_p99_edge_strain=round(max(frac),4),max_edge_strain=round(max(fold),4),max_displacement_asset_units=round(max(deltas),4))
rig.animation_data.action=None
for clip in (idle,gesture):
    track=rig.animation_data.nla_tracks.new()
    track.name=clip.name
    track.strips.new(clip.name,1,clip)
for o in sc.objects:o.select_set(False)
rig.select_set(True)
geo.select_set(True)
bpy.context.view_layer.objects.active=rig
sc.frame_set(1)
bpy.ops.export_scene.gltf(filepath=str(target),use_selection=True,export_animation_mode='NLA_TRACKS',
    export_force_sampling=True,export_optimize_animation_size=True,export_frame_range=False,
    export_animations=True,export_image_format='AUTO')
rig.animation_data.nla_tracks['Gesture'].mute=True
bpy.ops.wm.save_as_mainfile(filepath=str(target.with_suffix('.blend')),compress=True)
target.with_name('deformation-report.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,indent=2))
