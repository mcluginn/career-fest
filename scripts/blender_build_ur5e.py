import json
import math
import os
import traceback
import xml.etree.ElementTree as ET
import bpy
from mathutils import Euler, Quaternion, Vector

XML_PATH = r"C:\Users\My PC\.gemini\antigravity\brain\35c60a8d-81db-4370-b361-381719ad5d57\scratch\ur5e_raw\ur5e.xml"
MESH_DIR = r"C:\Users\My PC\.gemini\antigravity\brain\35c60a8d-81db-4370-b361-381719ad5d57\scratch\ur5e_raw\assets"
OUT_GLB = r"c:\Users\My PC\Documents\Physics lab\me-career-fest\assets\github\ur5e_robot_arm.glb"
REPORT_PATH = r"c:\Users\My PC\Documents\Physics lab\me-career-fest\assets\github\ur5e_build_report.json"

JOINT_NODE_MAP = {
    "shoulder_link": ("ur5e_shoulder_pan", "shoulder_pan_joint"),
    "upper_arm_link": ("ur5e_shoulder_lift", "shoulder_lift_joint"),
    "forearm_link": ("ur5e_elbow", "elbow_joint"),
    "wrist_1_link": ("ur5e_wrist_1", "wrist_1_joint"),
    "wrist_2_link": ("ur5e_wrist_2", "wrist_2_joint"),
    "wrist_3_link": ("ur5e_wrist_3", "wrist_3_joint"),
}


def parse_vec(s, default=(0.0, 0.0, 0.0)):
    if not s:
        return list(default)
    return [float(x) for x in s.strip().split()]


def make_pbr_materials():
    specs = {
        "linkgray": ((0.79, 0.83, 0.88, 1.0), 0.78, 0.25, None),
        "urblue": ((0.145, 0.455, 0.77, 1.0), 0.62, 0.24, None),
        "black": ((0.09, 0.11, 0.15, 1.0), 0.45, 0.40, None),
        "jointgray": ((0.38, 0.43, 0.50, 1.0), 0.85, 0.28, None),
        "servo_cyan": ((0.02, 0.85, 1.0, 1.0), 0.2, 0.15, (0.0, 0.88, 1.0, 1.0)),
    }
    mats = {}
    for name, (rgba, metallic, rough, emissive) in specs.items():
        mat = bpy.data.materials.new(name=f"UR5e_{name}")
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        if bsdf:
            bsdf.inputs["Base Color"].default_value = rgba
            bsdf.inputs["Metallic"].default_value = metallic
            bsdf.inputs["Roughness"].default_value = rough
            if emissive:
                bsdf.inputs["Emission Color"].default_value = emissive
                bsdf.inputs["Emission Strength"].default_value = 2.2
        mats[name] = mat
    return mats


def import_obj_mesh(filepath, mat):
    before = set(bpy.data.objects)
    bpy.ops.wm.obj_import(filepath=filepath, forward_axis="Y", up_axis="Z")
    after = set(bpy.data.objects)
    created = [o for o in (after - before) if o.type == "MESH"]
    for obj in created:
        obj.data.materials.clear()
        obj.data.materials.append(mat)
        for poly in obj.data.polygons:
            poly.use_smooth = True
    return created


def add_servo_gripper(parent_empty, mats):
    """Attach a detailed 2-finger industrial servo gripper with glowing cyan collar at attachment_site."""
    # From ur5e.xml: <site name="attachment_site" pos="0 0.1 0" quat="-1 1 0 0"/>
    site = bpy.data.objects.new("ur5e_tool_flange", None)
    site.empty_display_type = "PLAIN_AXES"
    site.empty_display_size = 0.04
    site.location = Vector((0.0, 0.1, 0.0))
    site.rotation_mode = "QUATERNION"
    site.rotation_quaternion = Quaternion((-1.0, 1.0, 0.0, 0.0)).normalized()
    bpy.context.collection.objects.link(site)
    site.parent = parent_empty

    def add_prim(kind, name, loc, scale, mat, rot=(0, 0, 0)):
        if kind == "cyl":
            bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=1.0, depth=1.0, location=(0, 0, 0))
        else:
            bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0))
        obj = bpy.context.active_object
        obj.name = name
        obj.location = Vector(loc)
        obj.rotation_euler = Euler(rot, "XYZ")
        obj.scale = Vector(scale)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        obj.data.materials.clear()
        obj.data.materials.append(mat)
        for poly in obj.data.polygons:
            poly.use_smooth = (kind == "cyl")
        obj.parent = site
        return obj

    # Tool flange + glowing LED status ring + housing + dual parallel fingers
    add_prim("cyl", "gripper_flange", (0, 0, 0.012), (0.042, 0.042, 0.024), mats["jointgray"])
    add_prim("cyl", "gripper_led_ring", (0, 0, 0.028), (0.044, 0.044, 0.010), mats["servo_cyan"])
    add_prim("box", "gripper_body", (0, 0, 0.056), (0.095, 0.056, 0.048), mats["black"])
    add_prim("box", "gripper_rail", (0, 0, 0.083), (0.090, 0.024, 0.014), mats["linkgray"])
    for side, sx in (("L", -0.034), ("R", 0.034)):
        add_prim(f"box", f"gripper_jaw_{side}", (sx, 0, 0.115), (0.014, 0.026, 0.058), mats["linkgray"])
        add_prim(f"box", f"gripper_tip_{side}", (sx * 0.85, 0, 0.148), (0.010, 0.022, 0.024), mats["urblue"])


def add_base_pedestal(parent_empty, mats):
    """Bolted steel floor/bench mounting flange cleanly under base_link."""
    bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=0.115, depth=0.036, location=(0, 0, 0))
    plate = bpy.context.active_object
    plate.name = "ur5e_mount_plate"
    plate.location = Vector((0, 0, -0.018))
    plate.data.materials.clear()
    plate.data.materials.append(mats["black"])
    for poly in plate.data.polygons:
        poly.use_smooth = True
    plate.parent = parent_empty

    for i in range(6):
        ang = (i * math.pi * 2.0) / 6.0
        bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.008, depth=0.016, location=(0, 0, 0))
        bolt = bpy.context.active_object
        bolt.name = f"ur5e_mount_bolt_{i}"
        bolt.location = Vector((math.cos(ang) * 0.092, math.sin(ang) * 0.092, 0.002))
        bolt.data.materials.clear()
        bolt.data.materials.append(mats["linkgray"])
        bolt.parent = parent_empty


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    report = {"joints": [], "meshes": 0, "verts": 0, "errors": []}

    try:
        tree = ET.parse(XML_PATH)
        root = tree.getroot()
        mats = make_pbr_materials()

        mesh_files = {}
        for m_el in root.findall("./asset/mesh"):
            f = m_el.attrib["file"]
            stem = os.path.splitext(f)[0]
            mesh_files[stem] = os.path.join(MESH_DIR, f)

        worldbody = root.find("./worldbody")
        all_mesh_objs = []

        def build_body(body_el, parent_obj):
            raw_name = body_el.attrib.get("name", "body")
            node_name, joint_name = JOINT_NODE_MAP.get(raw_name, (f"ur5e_{raw_name}", None))

            empty = bpy.data.objects.new(node_name, None)
            empty.empty_display_type = "PLAIN_AXES"
            empty.empty_display_size = 0.05
            pos = parse_vec(body_el.attrib.get("pos"), (0, 0, 0))
            quat = parse_vec(body_el.attrib.get("quat"), (1, 0, 0, 0))
            empty.location = Vector(pos)
            empty.rotation_mode = "QUATERNION"
            empty.rotation_quaternion = Quaternion(quat).normalized()
            bpy.context.collection.objects.link(empty)
            if parent_obj is not None:
                empty.parent = parent_obj

            joint_el = body_el.find("./joint")
            if joint_el is not None:
                axis = parse_vec(joint_el.attrib.get("axis"), (0, 1, 0))
                # Blender local -> glTF local uses same basis rotation if parents match;
                # note glTF export_yup converts Blender (x, y, z) -> (x, z, -y) on root.
                report["joints"].append({
                    "node": node_name,
                    "mjcf_body": raw_name,
                    "mjcf_joint": joint_el.attrib.get("name"),
                    "blender_local_axis": axis,
                    "pos": pos,
                    "quat_wxyz": quat,
                })

            for geom_el in body_el.findall("./geom"):
                if geom_el.attrib.get("class") != "visual" and "mesh" not in geom_el.attrib:
                    continue
                mesh_key = geom_el.attrib.get("mesh")
                if not mesh_key or mesh_key not in mesh_files:
                    continue
                mat_key = geom_el.attrib.get("material", "linkgray")
                mat = mats.get(mat_key, mats["linkgray"])
                imported = import_obj_mesh(mesh_files[mesh_key], mat)
                for obj in imported:
                    obj.name = f"{raw_name}_{mesh_key}"
                    obj.parent = empty
                    all_mesh_objs.append(obj)

            if raw_name == "base":
                add_base_pedestal(empty, mats)
            if raw_name == "wrist_3_link":
                add_servo_gripper(empty, mats)

            for child_body in body_el.findall("./body"):
                build_body(child_body, empty)

        for top_body in worldbody.findall("./body"):
            build_body(top_body, None)

        bpy.context.view_layer.update()

        # Deduplicate split OBJ vertices via bmesh, then decimate heavy rings (< 600 KB target)
        import bmesh
        depsgraph = bpy.context.evaluated_depsgraph_get()
        total_verts = 0
        for obj in all_mesh_objs:
            bm = bmesh.new()
            bm.from_mesh(obj.data)
            bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.00015)
            bm.to_mesh(obj.data)
            bm.free()
            obj.data.update()
            for poly in obj.data.polygons:
                poly.use_smooth = True

            vcount = len(obj.data.vertices)
            if vcount > 1200:
                bpy.ops.object.select_all(action="DESELECT")
                obj.select_set(True)
                bpy.context.view_layer.objects.active = obj
                dec = obj.modifiers.new(name="MobileOpt", type="DECIMATE")
                dec.ratio = max(0.18, min(0.65, 900.0 / float(vcount)))
                bpy.ops.object.modifier_apply(modifier=dec.name)
            total_verts += len(obj.data.vertices)

        report["meshes"] = len(all_mesh_objs)
        report["verts"] = total_verts

        os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
        bpy.ops.export_scene.gltf(
            filepath=OUT_GLB,
            export_format="GLB",
            export_apply=False,
            export_materials="EXPORT",
            export_yup=True,
        )
        report["glb_kb"] = round(os.path.getsize(OUT_GLB) / 1024.0, 1)
    except Exception as exc:
        report["errors"].append({"error": str(exc), "trace": traceback.format_exc()})

    with open(REPORT_PATH, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)


if __name__ == "__main__":
    main()
