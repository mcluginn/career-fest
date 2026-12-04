import json
import os
import traceback
import bpy
from mathutils import Vector

OUT_DIR = r"c:\Users\My PC\Documents\Physics lab\me-career-fest\assets\blender"
TEX_DIR = r"c:\Users\My PC\Documents\Physics lab\Waves_Electrostatics_Virtual_Lab\public\assets\tex"

ERIC_FBX = r"c:\Users\My PC\Documents\Physics lab\Waves_Electrostatics_Virtual_Lab\public\assets\rp_eric_rigged_001_yup_a.fbx"
CARLA_FBX_YUP = r"c:\Users\My PC\Documents\Physics lab\Waves_Electrostatics_Virtual_Lab\public\assets\rp_carla_rigged_001_yup_a.fbx"
CARLA_FBX_U3D = r"c:\Users\My PC\Documents\Physics lab\assets\rp_carla_rigged_001_u3d.fbx"

os.makedirs(OUT_DIR, exist_ok=True)
REPORT = {"humans": [], "errors": []}


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_human_mat(name, dif_path, norm_path):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    bsdf = nodes.get("Principled BSDF")

    if bsdf:
        bsdf.inputs["Roughness"].default_value = 0.78
        bsdf.inputs["Metallic"].default_value = 0.03

        if os.path.exists(dif_path):
            tex_dif = nodes.new("ShaderNodeTexImage")
            tex_dif.image = bpy.data.images.load(dif_path)
            tex_dif.image.colorspace_settings.name = "sRGB"
            links.new(tex_dif.outputs["Color"], bsdf.inputs["Base Color"])

        if os.path.exists(norm_path):
            tex_norm = nodes.new("ShaderNodeTexImage")
            tex_norm.image = bpy.data.images.load(norm_path)
            tex_norm.image.colorspace_settings.name = "Non-Color"
            nmap = nodes.new("ShaderNodeNormalMap")
            nmap.inputs["Strength"].default_value = 0.7
            links.new(tex_norm.outputs["Color"], nmap.inputs["Color"])
            links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def convert_human(fbx_path, out_name, dif_name, norm_name, target_height):
    clear_scene()
    bpy.ops.import_scene.fbx(filepath=fbx_path, automatic_bone_orientation=False)
    bpy.context.view_layer.update()

    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    armatures = [o for o in bpy.context.scene.objects if o.type == "ARMATURE"]
    mat = make_human_mat(out_name + "_mat", os.path.join(TEX_DIR, dif_name), os.path.join(TEX_DIR, norm_name))

    total_verts = 0
    for m in meshes:
        m.data.materials.clear()
        m.data.materials.append(mat)
        for poly in m.data.polygons:
            poly.use_smooth = True
        if len(m.data.vertices) > 35000:
            bpy.context.view_layer.objects.active = m
            dec = m.modifiers.new(name="MobileClean", type="DECIMATE")
            dec.ratio = 32000.0 / float(len(m.data.vertices))
            bpy.ops.object.modifier_apply(modifier=dec.name)
        total_verts += len(m.data.vertices)

    # Measure world bounding box across meshes
    bpy.context.view_layer.update()
    min_x, min_y, min_z = 1e9, 1e9, 1e9
    max_x, max_y, max_z = -1e9, -1e9, -1e9
    for m in meshes:
        for c in m.bound_box:
            wc = m.matrix_world @ Vector(c)
            min_x = min(min_x, wc.x)
            max_x = max(max_x, wc.x)
            min_y = min(min_y, wc.y)
            max_y = max(max_y, wc.y)
            min_z = min(min_z, wc.z)
            max_z = max(max_z, wc.z)

    cur_h = max(0.01, max_z - min_z)
    scale_f = target_height / cur_h
    roots = [o for o in bpy.context.scene.objects if o.parent is None]
    for r in roots:
        r.scale = (r.scale.x * scale_f, r.scale.y * scale_f, r.scale.z * scale_f)
    bpy.context.view_layer.update()

    # Recompute min_z & center after scaling
    min_x2, min_y2, min_z2 = 1e9, 1e9, 1e9
    max_x2, max_y2 = -1e9, -1e9
    for m in meshes:
        for c in m.bound_box:
            wc = m.matrix_world @ Vector(c)
            min_x2 = min(min_x2, wc.x)
            max_x2 = max(max_x2, wc.x)
            min_y2 = min(min_y2, wc.y)
            max_y2 = max(max_y2, wc.y)
            min_z2 = min(min_z2, wc.z)

    cx = (min_x2 + max_x2) * 0.5
    cy = (min_y2 + max_y2) * 0.5
    for r in roots:
        r.location.x -= cx
        r.location.y -= cy
        r.location.z -= min_z2
    bpy.context.view_layer.update()

    bone_names = []
    if armatures:
        bone_names = [b.name for b in armatures[0].data.bones]

    out_path = os.path.join(OUT_DIR, out_name)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_materials="EXPORT",
        export_image_format="JPEG",
        export_skins=True,
        export_yup=True,
    )
    size_kb = round(os.path.getsize(out_path) / 1024.0, 1)
    REPORT["humans"].append({
        "file": out_name,
        "verts": total_verts,
        "bones": len(bone_names),
        "sample_bones": [b for b in bone_names if "arm" in b.lower() or "spine" in b.lower()][:10],
        "kb": size_kb,
    })


def main():
    try:
        convert_human(
            ERIC_FBX,
            "human_male.glb",
            "rp_eric_rigged_001_dif.jpg",
            "rp_eric_rigged_001_norm.jpg",
            1.78,
        )
    except Exception as exc:
        REPORT["errors"].append({"file": "human_male.glb", "error": str(exc), "trace": traceback.format_exc()})

    carla_src = CARLA_FBX_YUP if os.path.exists(CARLA_FBX_YUP) else CARLA_FBX_U3D
    try:
        convert_human(
            carla_src,
            "human_female.glb",
            "rp_carla_rigged_001_dif.jpg",
            "rp_carla_rigged_001_norm.jpg",
            1.66,
        )
    except Exception as exc:
        REPORT["errors"].append({"file": "human_female.glb", "error": str(exc), "trace": traceback.format_exc()})

    with open(os.path.join(OUT_DIR, "humans_report.json"), "w", encoding="utf-8") as f:
        json.dump(REPORT, f, indent=2)


if __name__ == "__main__":
    main()
