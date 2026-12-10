import bpy, os, math
from mathutils import Vector

OUT_DIR = r"C:\Users\HP\OneDrive\Desktop\mariangula\web\assets\models"
TEX_DIR = r"C:\Users\HP\OneDrive\Desktop\mariangula\web\assets\textures"
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(TEX_DIR, exist_ok=True)


def clear():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.curves,
                  bpy.data.armatures, bpy.data.cameras, bpy.data.lights, bpy.data.actions):
        for item in list(block):
            if item.users == 0:
                block.remove(item)


def import_fbx(path):
    bpy.ops.import_scene.fbx(filepath=path, automatic_bone_orientation=True)


def join_meshes():
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    return bpy.context.view_layer.objects.active


def apply_transform(obj):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)


def decimate(obj, target_faces):
    current = len(obj.data.polygons)
    if current <= target_faces:
        return
    ratio = max(0.0005, min(1.0, target_faces / current))
    mod = obj.modifiers.new("DecimateWeb", 'DECIMATE')
    mod.decimate_type = 'COLLAPSE'
    mod.ratio = ratio
    mod.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=mod.name)
    print("DECIMATED", current, "->", len(obj.data.polygons))


def strip_extra_maps(obj, keep_normal=True, base_size=1024):
    material_images = {}
    for slot in obj.material_slots:
        mat = slot.material
        if not mat or not mat.use_nodes:
            continue
        nt = mat.node_tree
        bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if not bsdf:
            continue
        # Disconnect metallic / roughness and set sensible values
        for inp_name, value in (("Metallic", 0.15), ("Roughness", 0.62)):
            inp = bsdf.inputs.get(inp_name)
            if inp:
                for link in list(inp.links):
                    nt.links.remove(link)
                inp.default_value = value
        # Remove unused image nodes for metallic / roughness / rm
        for node in list(nt.nodes):
            if node.type == 'TEX_IMAGE' and node.image:
                n = node.image.name.lower()
                if ('metallic' in n) or ('roughness' in n) or ('_rm' in n) or n.endswith('_rm.jpg'):
                    nt.nodes.remove(node)
                else:
                    material_images[node.image.name] = node.image
    for img in bpy.data.images:
        if img.size[0] > base_size or img.size[1] > base_size:
            if img.size[0] > 0:
                scale = base_size / max(img.size[0], img.size[1])
                img.scale(int(img.size[0] * scale), int(img.size[1] * scale))
                print("RESIZED_IMAGE", img.name, img.size[:])


def export_glb(path):
    bpy.ops.object.select_all(action='SELECT')
    kwargs = dict(
        filepath=path,
        export_format='GLB',
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_cameras=False,
        export_lights=False,
        export_animations=False,
        export_image_format='AUTO',
    )
    try:
        bpy.ops.export_scene.gltf(**kwargs)
    except TypeError as e:
        print("EXPORT_ARG_WARN", e)
        kwargs.pop('export_image_format', None)
        bpy.ops.export_scene.gltf(**kwargs)
    print("EXPORTED", path, os.path.getsize(path))


# ---------------------------------------------------------------------------
# 1. CAR
# ---------------------------------------------------------------------------
print("\n===== CAR =====")
clear()
import_fbx(r"C:\Users\HP\Downloads\carro\tripo_convert_27ad8eae-c203-43a0-9155-2816733e6c72.fbx")
car = join_meshes()
apply_transform(car)
decimate(car, 95000)
strip_extra_maps(car, keep_normal=True, base_size=1024)

# normalize: length along Y => 4.55 m, base on z=0, centered x/y
bpy.context.view_layer.update()
mn = Vector((1e9, 1e9, 1e9)); mx = Vector((-1e9, -1e9, -1e9))
for c in car.bound_box:
    w = car.matrix_world @ Vector(c)
    mn.x = min(mn.x, w.x); mn.y = min(mn.y, w.y); mn.z = min(mn.z, w.z)
    mx.x = max(mx.x, w.x); mx.y = max(mx.y, w.y); mx.z = max(mx.z, w.z)
dims = mx - mn
factor = 4.55 / dims.y
car.scale = (factor, factor, factor)
apply_transform(car)
bpy.context.view_layer.update()
mn = Vector((1e9, 1e9, 1e9)); mx = Vector((-1e9, -1e9, -1e9))
for c in car.bound_box:
    w = car.matrix_world @ Vector(c)
    mn.x = min(mn.x, w.x); mn.y = min(mn.y, w.y); mn.z = min(mn.z, w.z)
    mx.x = max(mx.x, w.x); mx.y = max(mx.y, w.y); mx.z = max(mx.z, w.z)
center = (mn + mx) * 0.5
car.location.x -= center.x
car.location.y -= center.y
car.location.z -= mn.z
apply_transform(car)
print("CAR_DIMS", tuple(round(v, 3) for v in (mx - mn)), "FACES", len(car.data.polygons))
export_glb(os.path.join(OUT_DIR, "carro_clasico.glb"))

# ---------------------------------------------------------------------------
# 2. ROCKY GROUND (seuelo medio raro)
# ---------------------------------------------------------------------------
print("\n===== ROCKY GROUND =====")
clear()
import_fbx(r"C:\Users\HP\Downloads\seuelo medio raro\tripo_convert_fdf9cf37-4a30-49b9-9dd7-0b81980f7857.fbx")
rock = join_meshes()
apply_transform(rock)
decimate(rock, 60000)
strip_extra_maps(rock, keep_normal=True, base_size=1024)
# normalize footprint to 24 x 26 m approx, base at y? Keep Z-up then export.
bpy.context.view_layer.update()
mn = Vector((1e9, 1e9, 1e9)); mx = Vector((-1e9, -1e9, -1e9))
for c in rock.bound_box:
    w = rock.matrix_world @ Vector(c)
    mn.x = min(mn.x, w.x); mn.y = min(mn.y, w.y); mn.z = min(mn.z, w.z)
    mx.x = max(mx.x, w.x); mx.y = max(mx.y, w.y); mx.z = max(mx.z, w.z)
dims = mx - mn
factor = 24.0 / max(dims.x, dims.y)
rock.scale = (factor, factor, factor * 0.55)
apply_transform(rock)
bpy.context.view_layer.update()
mn = Vector((1e9, 1e9, 1e9)); mx = Vector((-1e9, -1e9, -1e9))
for c in rock.bound_box:
    w = rock.matrix_world @ Vector(c)
    mn.x = min(mn.x, w.x); mn.y = min(mn.y, w.y); mn.z = min(mn.z, w.z)
    mx.x = max(mx.x, w.x); mx.y = max(mx.y, w.y); mx.z = max(mx.z, w.z)
rock.location.z -= mn.z
apply_transform(rock)
print("ROCK_FACES", len(rock.data.polygons), "DIMS", tuple(round(v, 3) for v in (mx - mn)))
export_glb(os.path.join(OUT_DIR, "suelo_rocoso.glb"))

# ---------------------------------------------------------------------------
# 3. DRY MUD GROUND (suelo)
# ---------------------------------------------------------------------------
print("\n===== MUD GROUND =====")
clear()
import_fbx(r"C:\Users\HP\Downloads\suelo\tripo_convert_05c06e77-d109-4b05-9a3e-093a63e5edc3.fbx")
mud = join_meshes()
apply_transform(mud)
strip_extra_maps(mud, keep_normal=True, base_size=2048)
bpy.context.view_layer.update()
mn = Vector((1e9, 1e9, 1e9)); mx = Vector((-1e9, -1e9, -1e9))
for c in mud.bound_box:
    w = mud.matrix_world @ Vector(c)
    mn.x = min(mn.x, w.x); mn.y = min(mn.y, w.y); mn.z = min(mn.z, w.z)
    mx.x = max(mx.x, w.x); mx.y = max(mx.y, w.y); mx.z = max(mx.z, w.z)
dims = mx - mn
factor = 12.0 / max(dims.x, dims.y)
mud.scale = (factor, factor, factor * 0.35)
apply_transform(mud)
bpy.context.view_layer.update()
mn = Vector((1e9, 1e9, 1e9)); mx = Vector((-1e9, -1e9, -1e9))
for c in mud.bound_box:
    w = mud.matrix_world @ Vector(c)
    mn.x = min(mn.x, w.x); mn.y = min(mn.y, w.y); mn.z = min(mn.z, w.z)
    mx.x = max(mx.x, w.x); mx.y = max(mx.y, w.y); mx.z = max(mx.z, w.z)
mud.location.z -= mn.z
apply_transform(mud)
print("MUD_FACES", len(mud.data.polygons), "DIMS", tuple(round(v, 3) for v in (mx - mn)))
export_glb(os.path.join(OUT_DIR, "suelo_barro.glb"))

# ---------------------------------------------------------------------------
# 4. COPY GROUND TEXTURES FOR CUSTOM MATERIALS
# ---------------------------------------------------------------------------
import shutil
src_pairs = [
    (r"C:\Users\HP\Downloads\suelo\tripo_convert_05c06e77-d109-4b05-9a3e-093a63e5edc3.fbm\c99cd8ba-787b-430d-a439-0ff34854268e_basecolor.jpg", "suelo_tierra_basecolor.jpg"),
    (r"C:\Users\HP\Downloads\suelo\tripo_convert_05c06e77-d109-4b05-9a3e-093a63e5edc3.fbm\c99cd8ba-787b-430d-a439-0ff34854268e_normal.jpg", "suelo_tierra_normal.jpg"),
    (r"C:\Users\HP\Downloads\seuelo medio raro\tripo_convert_fdf9cf37-4a30-49b9-9dd7-0b81980f7857.fbm\desert_landscape_3d_model_basecolor.jpg", "suelo_roca_basecolor.jpg"),
    (r"C:\Users\HP\Downloads\seuelo medio raro\tripo_convert_fdf9cf37-4a30-49b9-9dd7-0b81980f7857.fbm\desert_landscape_3d_model_normal.jpg", "suelo_roca_normal.jpg"),
]
for src, dst in src_pairs:
    if os.path.exists(src):
        shutil.copy2(src, os.path.join(TEX_DIR, dst))
        print("COPIED", dst)

print("\nALL_DONE")