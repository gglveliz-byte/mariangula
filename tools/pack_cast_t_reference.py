import bpy,sys
from pathlib import Path
p=Path(sys.argv[-2]).resolve()
ref=Path(sys.argv[-1]).resolve()
bpy.ops.wm.open_mainfile(filepath=str(p.with_suffix('.blend')))
scene=bpy.context.scene
rig=next(o for o in scene.objects if o.type=='ARMATURE')
bpy.ops.import_scene.gltf(filepath=str(p.with_suffix('.glb')))
temp=next(o for o in scene.objects if o!=rig and o.type=='ARMATURE')
rig.animation_data_create()
for title in ('Gesture','Idle'):
 act=next(a for a in bpy.data.actions if a.name.startswith(title) and a.users)
 if hasattr(act,'slots') and len(act.slots):act.slots[0].target_id_type # validates the action is readable
 tr=rig.animation_data.nla_tracks.new();tr.name=title
 tr.strips.new(title,1,act)
 tr.mute=True
 act.use_fake_user=True
for o in list(scene.objects):
 if o==temp or o.parent==temp:bpy.data.objects.remove(o,do_unlink=True)
img=bpy.data.images.load(str(ref),check_existing=True);img.pack()
ref_collection=bpy.data.collections.new('Reference · T-pose');scene.collection.children.link(ref_collection)
o=bpy.data.objects.new(ref.stem,None);o.empty_display_type='IMAGE';o.data=img;o.empty_display_size=1.1
o.location=(1.04,.03,.52);o.rotation_euler.x=1.57079632679;o.hide_render=True
ref_collection.objects.link(o)
bpy.ops.object.select_all(action='DESELECT');rig.select_set(True);bpy.context.view_layer.objects.active=rig
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(p.with_suffix('.blend')),compress=True)
