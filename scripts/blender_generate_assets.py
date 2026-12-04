import json
import math
import os
import traceback
import bpy
from mathutils import Vector

OUT_DIR = r"c:\Users\My PC\Documents\Physics lab\me-career-fest\assets\blender"
os.makedirs(OUT_DIR, exist_ok=True)
REPORT = {"models": [], "errors": []}


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, metallic=0.1, roughness=0.45, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*color, 1.0)
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
        if emission is not None and "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def add_bevel_smooth(obj, width=0.015, segments=2):
    if obj.type != "MESH":
        return
    for poly in obj.data.polygons:
        poly.use_smooth = True
    bev = obj.modifiers.new(name="Bevel", type="BEVEL")
    bev.width = width
    bev.segments = segments
    bev.limit_method = "ANGLE"
    bev.angle_limit = math.radians(32)


def add_box(name, size, loc, mat, bevel=0.015, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    if bevel > 0:
        add_bevel_smooth(obj, width=bevel, segments=2)
    return obj


def add_cyl(name, radius, depth, loc, mat, rot=(0, 0, 0), verts=24, bevel=0.008):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    if bevel > 0:
        add_bevel_smooth(obj, width=bevel, segments=2)
    return obj


def add_sphere(name, radius, loc, mat, scale=(1.0, 1.0, 1.0), segs=22):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=14, radius=radius, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    obj.data.materials.append(mat)
    return obj


def add_torus(name, major_r, minor_r, loc, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(
        major_segments=24, minor_segments=10, major_radius=major_r, minor_radius=minor_r, location=loc, rotation=rot
    )
    obj = bpy.context.active_object
    obj.name = name
    for poly in obj.data.polygons:
        poly.use_smooth = True
    obj.data.materials.append(mat)
    return obj


def ground_all_objects():
    bpy.context.view_layer.update()
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    if not meshes:
        return
    min_x, min_y, min_z = 1e9, 1e9, 1e9
    max_x, max_y = -1e9, -1e9
    for o in meshes:
        for corner in o.bound_box:
            wc = o.matrix_world @ Vector(corner)
            min_x = min(min_x, wc.x)
            max_x = max(max_x, wc.x)
            min_y = min(min_y, wc.y)
            max_y = max(max_y, wc.y)
            min_z = min(min_z, wc.z)
    cx = (min_x + max_x) * 0.5
    cy = (min_y + max_y) * 0.5
    for o in meshes:
        if o.parent is None:
            o.location.x -= cx
            o.location.y -= cy
            o.location.z -= min_z


def export_glb(filename):
    bpy.context.view_layer.update()
    total_verts = 0
    for o in bpy.context.scene.objects:
        if o.type == "MESH":
            depsgraph = bpy.context.evaluated_depsgraph_get()
            eval_obj = o.evaluated_get(depsgraph)
            mesh = eval_obj.to_mesh()
            total_verts += len(mesh.vertices)
            eval_obj.to_mesh_clear()

    out_path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_apply=True,
        export_materials="EXPORT",
        export_yup=True,
    )
    size_kb = round(os.path.getsize(out_path) / 1024.0, 1)
    REPORT["models"].append({"file": filename, "verts": total_verts, "kb": size_kb})


def build_stylized_character(cfg):
    """Build sleek Overcooked/Nintendo-inspired stylized 3D character facing -Y (Three.js +Z)."""
    clear_scene()
    skin = make_mat("Skin", cfg["skin"], metallic=0.0, roughness=0.62)
    hair = make_mat("Hair", cfg["hair"], metallic=0.05, roughness=0.55)
    shirt = make_mat("Shirt", cfg["shirt"], metallic=0.05, roughness=0.55)
    trim = make_mat("Trim", cfg["trim"], metallic=0.15, roughness=0.45)
    pants = make_mat("Pants", cfg["pants"], metallic=0.05, roughness=0.65)
    shoe = make_mat("Shoe", cfg.get("shoe", (0.14, 0.16, 0.2)), metallic=0.1, roughness=0.5)
    eye_white = make_mat("EyeWhite", (0.98, 0.98, 0.99), roughness=0.25)
    pupil = make_mat("Pupil", (0.05, 0.06, 0.09), roughness=0.15)
    frame_mat = make_mat("GlassesFrame", (0.08, 0.09, 0.12), metallic=0.75, roughness=0.25)
    gold_mat = make_mat("Gold", (0.96, 0.77, 0.22), metallic=0.85, roughness=0.22)
    steel_mat = make_mat("Steel", (0.78, 0.82, 0.86), metallic=0.9, roughness=0.22)

    h_scale = cfg.get("height_scale", 1.0)

    # Shoes & Legs
    for side in (-1, 1):
        lx = side * 0.105
        add_box(f"Shoe_{side}", (0.12, 0.20, 0.08), (lx, -0.025, 0.04), shoe, bevel=0.02)
        add_cyl(f"Leg_{side}", 0.068, 0.62, (lx, 0.0, 0.38), pants, verts=16, bevel=0.01)

    # Torso + Collar + Badge
    add_cyl("Torso", 0.18, 0.56, (0, 0, 0.95), shirt, verts=20, bevel=0.04)
    add_torus("Collar", 0.10, 0.028, (0, 0, 1.23), trim)
    add_box("PocketBadge", (0.06, 0.015, 0.04), (0.09, -0.175, 1.06), gold_mat, bevel=0.004)

    # Lab coat / jacket lap if faculty
    if cfg.get("coat"):
        add_box("CoatFrontL", (0.08, 0.04, 0.52), (-0.11, -0.16, 0.88), shirt, bevel=0.012)
        add_box("CoatFrontR", (0.08, 0.04, 0.52), (0.11, -0.16, 0.88), shirt, bevel=0.012)
        add_box("InnerShirt", (0.14, 0.04, 0.48), (0, -0.15, 0.95), trim, bevel=0.01)

    # Arms + Hands (resting naturally slightly angled out)
    for side in (-1, 1):
        ax = side * 0.23
        add_cyl(f"Sleeve_{side}", 0.058, 0.22, (ax, 0, 1.08), shirt, rot=(0, side * 0.18, 0), verts=14, bevel=0.015)
        add_cyl(f"Forearm_{side}", 0.048, 0.28, (ax + side * 0.03, -0.03, 0.86), skin, rot=(0.2, side * 0.1, 0), verts=14, bevel=0.01)
        add_sphere(f"Hand_{side}", 0.052, (ax + side * 0.04, -0.06, 0.71), skin, segs=14)

    # Neck & Head (stylized friendly proportions)
    add_cyl("Neck", 0.062, 0.12, (0, 0, 1.28), skin, verts=14, bevel=0.005)
    add_sphere("Head", 0.195, (0, 0, 1.48), skin, scale=(0.98, 1.02, 1.05), segs=24)

    # Ears
    for side in (-1, 1):
        add_sphere(f"Ear_{side}", 0.038, (side * 0.19, 0.01, 1.47), skin, scale=(0.55, 0.85, 1.1), segs=12)

    # Face: Nose, Eyes, Eyebrows, Smile
    add_sphere("Nose", 0.028, (0, -0.195, 1.46), skin, scale=(0.9, 1.1, 0.85), segs=12)
    for side in (-1, 1):
        ex = side * 0.068
        add_sphere(f"EyeW_{side}", 0.032, (ex, -0.175, 1.50), eye_white, scale=(1.0, 0.55, 1.15), segs=14)
        add_sphere(f"Pupil_{side}", 0.018, (ex, -0.190, 1.50), pupil, scale=(1.0, 0.55, 1.1), segs=12)
        add_box(f"Brow_{side}", (0.055, 0.018, 0.014), (ex, -0.185, 1.545), hair, bevel=0.003, rot=(0, side * -0.08, 0))

    add_torus("Smile", 0.042, 0.009, (0, -0.18, 1.40), pupil, rot=(math.pi * 0.52, 0, 0))

    if cfg.get("mustache"):
        add_box("Mustache", (0.095, 0.025, 0.022), (0, -0.195, 1.425), hair, bevel=0.006)

    # Hair styles
    hstyle = cfg.get("hair_style", "short")
    if hstyle == "short":
        add_sphere("HairCap", 0.206, (0, 0.02, 1.53), hair, scale=(1.0, 1.04, 0.88), segs=22)
        add_box("HairFront", (0.24, 0.12, 0.07), (0, -0.11, 1.63), hair, bevel=0.025, rot=(0.25, 0, 0))
    elif hstyle == "spiky":
        add_sphere("HairCap", 0.205, (0, 0.02, 1.53), hair, scale=(1.0, 1.04, 0.86), segs=20)
        for sx in (-0.08, 0.0, 0.08):
            add_box(f"Spike_{sx}", (0.07, 0.10, 0.11), (sx, -0.06, 1.68), hair, bevel=0.015, rot=(0.35, 0, sx * -1.2))
    elif hstyle == "quiff":
        add_sphere("HairCap", 0.206, (0, 0.02, 1.53), hair, scale=(1.0, 1.04, 0.88), segs=20)
        add_sphere("Quiff", 0.11, (0, -0.09, 1.65), hair, scale=(1.2, 1.35, 0.82), segs=16)
    elif hstyle == "bob":
        add_sphere("HairTop", 0.212, (0, 0.02, 1.53), hair, scale=(1.04, 1.06, 0.94), segs=22)
        for side in (-1, 1):
            add_box(f"BobSide_{side}", (0.08, 0.19, 0.24), (side * 0.175, 0.02, 1.44), hair, bevel=0.025)
        add_box("BobBack", (0.34, 0.10, 0.26), (0, 0.15, 1.44), hair, bevel=0.03)
    elif hstyle == "ponytail":
        add_sphere("HairTop", 0.21, (0, 0.02, 1.53), hair, scale=(1.02, 1.05, 0.92), segs=22)
        add_torus("HairBand", 0.048, 0.015, (0, 0.21, 1.52), gold_mat, rot=(math.pi / 2, 0, 0))
        add_cyl("Ponytail", 0.055, 0.28, (0, 0.24, 1.39), hair, rot=(0.32, 0, 0), verts=14, bevel=0.02)

    # Glasses / Sunglasses
    if cfg.get("glasses"):
        gmat = pupil if cfg.get("sunglasses") else frame_mat
        for side in (-1, 1):
            add_torus(f"LensRim_{side}", 0.046, 0.008, (side * 0.068, -0.20, 1.50), frame_mat, rot=(math.pi / 2, 0, 0))
            if cfg.get("sunglasses"):
                add_cyl(f"Shade_{side}", 0.042, 0.01, (side * 0.068, -0.20, 1.50), gmat, rot=(math.pi / 2, 0, 0), bevel=0.0)
        add_box("Bridge", (0.045, 0.01, 0.01), (0, -0.20, 1.505), frame_mat, bevel=0.002)

    # Hardhat
    if cfg.get("hardhat"):
        hh_mat = make_mat("HardHat", cfg["hardhat"], metallic=0.1, roughness=0.25)
        add_sphere("HardHatDome", 0.225, (0, 0.01, 1.59), hh_mat, scale=(1.02, 1.08, 0.72), segs=22)
        add_box("HardHatBrim", (0.28, 0.16, 0.025), (0, -0.15, 1.58), hh_mat, bevel=0.008, rot=(0.15, 0, 0))
        add_box("HardHatRidge", (0.05, 0.34, 0.045), (0, 0.0, 1.72), hh_mat, bevel=0.01)

    # Handheld Prop
    prop = cfg.get("prop")
    if prop == "clipboard":
        board = make_mat("Board", (0.45, 0.28, 0.14), roughness=0.55)
        paper = make_mat("Paper", (0.96, 0.97, 0.98), roughness=0.8)
        add_box("Clipboard", (0.20, 0.02, 0.27), (0.26, -0.14, 0.80), board, bevel=0.005, rot=(0.55, 0, -0.25))
        add_box("ClipPaper", (0.17, 0.01, 0.23), (0.26, -0.155, 0.80), paper, bevel=0.002, rot=(0.55, 0, -0.25))
        add_box("ClipMetal", (0.07, 0.025, 0.03), (0.24, -0.19, 0.91), steel_mat, bevel=0.004, rot=(0.55, 0, -0.25))
    elif prop == "wrench":
        add_box("WrenchShaft", (0.035, 0.02, 0.34), (-0.27, -0.12, 0.84), steel_mat, bevel=0.005, rot=(0.4, 0, 0.2))
        add_torus("WrenchHead", 0.045, 0.014, (-0.29, -0.18, 0.98), steel_mat, rot=(math.pi / 2, 0, 0))
    elif prop == "tablet":
        screen = make_mat("TabScreen", (0.1, 0.78, 0.96), emission=(0.1, 0.78, 0.96), emission_strength=1.2)
        add_box("TabletBody", (0.21, 0.02, 0.26), (-0.25, -0.14, 0.80), frame_mat, bevel=0.006, rot=(0.55, 0, 0.25))
        add_box("TabletScreen", (0.17, 0.01, 0.21), (-0.25, -0.155, 0.80), screen, bevel=0.002, rot=(0.55, 0, 0.25))

    if h_scale != 1.0:
        for o in bpy.context.scene.objects:
            if o.parent is None:
                o.scale = (o.scale.x * h_scale, o.scale.y * h_scale, o.scale.z * h_scale)
                o.location = (o.location.x * h_scale, o.location.y * h_scale, o.location.z * h_scale)

    ground_all_objects()
    export_glb(cfg["file"])


def build_boiler():
    clear_scene()
    steel_dark = make_mat("SteelDark", (0.20, 0.23, 0.28), metallic=0.84, roughness=0.32)
    steel_light = make_mat("SteelLight", (0.64, 0.68, 0.74), metallic=0.9, roughness=0.22)
    concrete = make_mat("ConcretePad", (0.35, 0.37, 0.40), metallic=0.05, roughness=0.85)
    hazard_yellow = make_mat("HazardYellow", (0.96, 0.75, 0.1), metallic=0.2, roughness=0.35)
    brass = make_mat("Brass", (0.86, 0.65, 0.18), metallic=0.9, roughness=0.22)
    dial_face = make_mat("DialFace", (0.97, 0.97, 0.95), roughness=0.3)
    red_valve = make_mat("RedValve", (0.84, 0.12, 0.12), metallic=0.35, roughness=0.35)
    fire_glow = make_mat("FireGlow", (1.0, 0.36, 0.05), emission=(1.0, 0.36, 0.05), emission_strength=4.2)

    add_cyl("BasePad", 1.2, 0.16, (0, 0, 0.08), concrete, verts=32, bevel=0.02)
    add_torus("HazardRing", 1.15, 0.04, (0, 0, 0.17), hazard_yellow)
    add_cyl("BoilerDrum", 0.96, 1.88, (0, 0, 1.10), steel_dark, verts=36, bevel=0.025)
    add_sphere("BoilerDome", 0.96, (0, 0, 2.02), steel_dark, segs=32)

    for z in (0.36, 0.95, 1.50, 2.00):
        add_torus(f"Flange_{z}", 0.98, 0.036, (0, 0, z), steel_light)

    add_cyl("Chimney", 0.24, 1.0, (0.25, -0.18, 2.78), steel_dark, verts=24, bevel=0.015)
    add_torus("ChimneyCollar", 0.265, 0.032, (0.25, -0.18, 3.24), steel_light)

    # Firebox door + grate bars + glow
    add_cyl("FireboxFrame", 0.36, 0.18, (0, -0.94, 0.74), steel_light, rot=(math.pi / 2, 0, 0), verts=24)
    add_cyl("FireboxWindow", 0.25, 0.08, (0, -1.01, 0.74), fire_glow, rot=(math.pi / 2, 0, 0), verts=20, bevel=0.0)
    for gx in (-0.12, 0.0, 0.12):
        add_box(f"Grate_{gx}", (0.025, 0.04, 0.44), (gx, -1.04, 0.74), steel_dark, bevel=0.004)

    # Dual brass gauges with white dial faces + header pipes + red valve wheel
    for gx, gz in ((-0.45, 1.56), (-0.18, 1.66)):
        add_cyl(f"GaugeStem_{gx}", 0.03, 0.22, (gx, -0.97, gz - 0.08), brass, rot=(math.pi / 2, 0, 0), bevel=0.004)
        add_cyl(f"GaugeBody_{gx}", 0.14, 0.06, (gx, -1.07, gz), brass, rot=(math.pi / 2, 0, 0), verts=24)
        add_cyl(f"GaugeFace_{gx}", 0.11, 0.02, (gx, -1.10, gz), dial_face, rot=(math.pi / 2, 0, 0), verts=20, bevel=0.0)

    add_cyl("PipeVert", 0.055, 1.45, (0.56, -0.98, 1.18), steel_light, bevel=0.006)
    add_cyl("PipeHoriz", 0.055, 0.55, (0.78, -0.98, 1.85), steel_light, rot=(0, math.pi / 2, 0), bevel=0.006)
    add_torus("ValveWheel", 0.15, 0.025, (0.56, -1.11, 1.32), red_valve, rot=(math.pi / 2, 0, 0))

    ground_all_objects()
    export_glb("boiler_industrial.glb")


def build_cnc():
    clear_scene()
    blue_paint = make_mat("RoyalBlue", (0.09, 0.30, 0.76), metallic=0.35, roughness=0.3)
    charcoal = make_mat("Charcoal", (0.14, 0.17, 0.22), metallic=0.55, roughness=0.4)
    steel = make_mat("MachinedSteel", (0.76, 0.80, 0.85), metallic=0.92, roughness=0.2)
    yellow_stripe = make_mat("WarnYellow", (0.96, 0.76, 0.1), roughness=0.35)
    glass = make_mat("TintedGlass", (0.12, 0.28, 0.42), roughness=0.08)
    screen_cyan = make_mat("ScreenCyan", (0.05, 0.82, 1.0), emission=(0.05, 0.82, 1.0), emission_strength=2.2)
    green_btn = make_mat("BtnGreen", (0.1, 0.85, 0.35), emission=(0.1, 0.85, 0.35), emission_strength=1.5)
    red_btn = make_mat("BtnRed", (0.95, 0.15, 0.15), emission=(0.95, 0.15, 0.15), emission_strength=1.2)
    work_light = make_mat("WorkLight", (0.95, 0.98, 1.0), emission=(0.95, 0.98, 1.0), emission_strength=2.5)

    add_box("BaseCab", (2.1, 1.45, 0.78), (0, 0, 0.39), blue_paint, bevel=0.025)
    add_box("WarnBand", (2.12, 1.47, 0.06), (0, 0, 0.74), yellow_stripe, bevel=0.005)
    add_box("UpperLeft", (0.28, 1.42, 1.32), (-0.91, 0, 1.44), blue_paint, bevel=0.02)
    add_box("UpperBack", (2.1, 0.38, 1.32), (0, 0.52, 1.44), blue_paint, bevel=0.02)
    add_box("UpperTop", (2.1, 1.45, 0.24), (0, 0, 2.02), blue_paint, bevel=0.025)
    add_box("RightConsole", (0.64, 1.42, 1.32), (0.73, 0, 1.44), charcoal, bevel=0.02)

    add_box("WorkTable", (0.95, 0.65, 0.12), (-0.22, -0.05, 0.88), steel, bevel=0.01)
    add_box("ViseBase", (0.34, 0.28, 0.14), (-0.22, -0.05, 1.01), charcoal, bevel=0.008)
    add_cyl("SpindleCol", 0.11, 0.62, (-0.22, -0.05, 1.56), steel, bevel=0.01)
    add_cyl("EndMill", 0.032, 0.26, (-0.22, -0.05, 1.18), steel, bevel=0.004)
    add_box("InteriorLight", (0.8, 0.1, 0.04), (-0.22, -0.25, 1.88), work_light, bevel=0.004)

    add_box("GlassWindow", (1.12, 0.03, 0.92), (-0.22, -0.68, 1.38), glass, bevel=0.005)
    add_box("ConsoleBezel", (0.48, 0.08, 0.42), (0.73, -0.71, 1.56), charcoal, bevel=0.01)
    add_box("ConsoleScreen", (0.38, 0.04, 0.28), (0.73, -0.75, 1.58), screen_cyan, bevel=0.004)
    for bx in (0.60, 0.72, 0.84):
        for bz in (1.12, 1.21):
            add_box(f"Key_{bx}_{bz}", (0.07, 0.03, 0.05), (bx, -0.74, bz), steel, bevel=0.003)
    add_cyl("StartBtn", 0.032, 0.05, (0.62, -0.74, 1.30), green_btn, rot=(math.pi / 2, 0, 0), bevel=0.004)
    add_cyl("EStopBtn", 0.042, 0.06, (0.82, -0.74, 1.30), red_btn, rot=(math.pi / 2, 0, 0), bevel=0.005)

    ground_all_objects()
    export_glb("cnc_machine.glb")


def build_wood_lathe():
    clear_scene()
    blue_paint = make_mat("RoyalBlue", (0.09, 0.30, 0.76), metallic=0.35, roughness=0.3)
    steel = make_mat("MachinedSteel", (0.78, 0.82, 0.86), metallic=0.92, roughness=0.2)
    cast_iron = make_mat("CastIron", (0.18, 0.20, 0.24), metallic=0.65, roughness=0.45)
    wood = make_mat("WoodBillet", (0.72, 0.44, 0.18), roughness=0.52)

    add_box("LegLeft", (0.28, 0.56, 0.74), (-0.56, 0, 0.37), blue_paint, bevel=0.015)
    add_box("LegRight", (0.28, 0.56, 0.74), (0.56, 0, 0.37), blue_paint, bevel=0.015)
    add_box("CrossBrace", (1.12, 0.10, 0.12), (0, 0, 0.26), cast_iron, bevel=0.008)
    add_box("ChipTray", (1.42, 0.58, 0.08), (0, 0, 0.78), cast_iron, bevel=0.01)
    add_box("BedWayFront", (1.48, 0.11, 0.09), (0, -0.14, 0.86), steel, bevel=0.008)
    add_box("BedWayRear", (1.48, 0.11, 0.09), (0, 0.14, 0.86), steel, bevel=0.008)

    add_box("Headstock", (0.36, 0.38, 0.38), (-0.55, 0, 1.09), blue_paint, bevel=0.02)
    add_cyl("Chuck", 0.13, 0.11, (-0.31, 0, 1.11), steel, rot=(0, math.pi / 2, 0), bevel=0.008)
    add_cyl("WoodWork", 0.095, 0.68, (0.08, 0, 1.11), wood, rot=(0, math.pi / 2, 0), bevel=0.012)
    add_box("ToolRestBase", (0.16, 0.24, 0.12), (0.08, -0.16, 0.96), cast_iron, bevel=0.006)
    add_box("ToolRestBar", (0.36, 0.04, 0.05), (0.08, -0.16, 1.06), steel, bevel=0.004)
    add_box("Tailstock", (0.26, 0.32, 0.28), (0.54, 0, 1.04), blue_paint, bevel=0.015)
    add_torus("TailWheel", 0.10, 0.018, (0.71, 0, 1.11), steel, rot=(0, math.pi / 2, 0))

    ground_all_objects()
    export_glb("wood_lathe.glb")


def build_milling_bending():
    clear_scene()
    blue_paint = make_mat("RoyalBlue", (0.09, 0.30, 0.76), metallic=0.35, roughness=0.3)
    steel = make_mat("MachinedSteel", (0.78, 0.82, 0.86), metallic=0.92, roughness=0.2)
    dark_iron = make_mat("DarkIron", (0.16, 0.19, 0.24), metallic=0.6, roughness=0.42)
    orange_guard = make_mat("OrangeGuard", (0.95, 0.45, 0.08), roughness=0.32)

    add_box("FootBase", (0.96, 0.96, 0.16), (0, 0, 0.08), dark_iron, bevel=0.02)
    add_box("Column", (0.48, 0.56, 1.58), (0, 0.22, 0.95), blue_paint, bevel=0.025)
    add_box("Knee", (0.54, 0.56, 0.38), (0, -0.2, 0.82), blue_paint, bevel=0.02)
    add_cyl("KneeScrew", 0.05, 0.64, (0, -0.25, 0.42), steel, bevel=0.005)
    add_box("CrossTable", (1.02, 0.36, 0.10), (0, -0.24, 1.08), steel, bevel=0.008)
    add_box("BendingDie", (0.64, 0.16, 0.12), (0, -0.24, 1.19), dark_iron, bevel=0.006)
    add_box("SafetyGuard", (0.74, 0.04, 0.22), (0, -0.42, 1.32), orange_guard, bevel=0.006)
    add_torus("WheelX", 0.11, 0.018, (0.56, -0.24, 1.08), steel, rot=(0, math.pi / 2, 0))
    add_torus("WheelY", 0.11, 0.018, (0, -0.47, 0.98), steel, rot=(math.pi / 2, 0, 0))
    add_box("Overarm", (0.44, 0.78, 0.24), (0, 0.02, 1.76), blue_paint, bevel=0.02)
    add_cyl("SpindleHead", 0.17, 0.42, (0, -0.26, 1.54), dark_iron, bevel=0.015)
    add_cyl("PressPunch", 0.06, 0.26, (0, -0.26, 1.29), steel, bevel=0.005)

    ground_all_objects()
    export_glb("milling_bending_machine.glb")


def build_machine_shop_unit():
    clear_scene()
    slate = make_mat("SlateGray", (0.34, 0.38, 0.44), metallic=0.55, roughness=0.38)
    blue_paint = make_mat("RoyalBlue", (0.10, 0.34, 0.78), metallic=0.35, roughness=0.32)
    steel = make_mat("MachinedSteel", (0.78, 0.82, 0.86), metallic=0.92, roughness=0.2)

    add_box("CabinetBase", (1.05, 0.76, 0.78), (0, 0, 0.39), slate, bevel=0.02)
    add_box("DeckPlate", (1.12, 0.82, 0.08), (0, 0, 0.82), steel, bevel=0.01)
    add_cyl("Column", 0.08, 0.72, (0, 0.2, 1.18), steel, bevel=0.006)
    add_box("PulleyHead", (0.38, 0.56, 0.26), (0, 0.02, 1.56), blue_paint, bevel=0.02)
    add_box("WorkTable", (0.44, 0.44, 0.06), (0, -0.08, 1.06), steel, bevel=0.006)
    add_cyl("ChuckSpindle", 0.045, 0.26, (0, -0.14, 1.32), steel, bevel=0.004)
    add_torus("FeedWheel", 0.12, 0.016, (0.24, -0.08, 1.48), steel, rot=(0, math.pi / 2, 0))

    ground_all_objects()
    export_glb("machine_shop_unit.glb")


def build_refrig_trainer():
    clear_scene()
    blue_paint = make_mat("RoyalBlue", (0.09, 0.30, 0.76), metallic=0.35, roughness=0.3)
    steel = make_mat("Steel", (0.75, 0.78, 0.82), metallic=0.88, roughness=0.22)
    copper = make_mat("Copper", (0.86, 0.45, 0.22), metallic=0.92, roughness=0.2)
    black_comp = make_mat("CompressorBlack", (0.09, 0.10, 0.12), metallic=0.4, roughness=0.35)
    cyan_panel = make_mat("PanelCyan", (0.08, 0.75, 0.92), emission=(0.08, 0.75, 0.92), emission_strength=1.2)

    add_box("BenchLower", (1.42, 0.72, 0.76), (0, 0, 0.38), blue_paint, bevel=0.02)
    add_box("BenchTop", (1.48, 0.78, 0.06), (0, 0, 0.79), steel, bevel=0.01)
    add_box("Backboard", (1.42, 0.08, 0.88), (0, 0.31, 1.24), steel, bevel=0.015)

    add_cyl("Compressor", 0.16, 0.32, (-0.42, -0.05, 0.98), black_comp, bevel=0.03)
    for x in (-0.05, 0.07, 0.19):
        add_torus(f"Coil_{x}", 0.14, 0.018, (x, 0.18, 1.22), copper, rot=(0, math.pi / 2, 0))
    add_cyl("GaugeLow", 0.08, 0.04, (-0.45, 0.24, 1.38), cyan_panel, rot=(math.pi / 2, 0, 0), bevel=0.005)
    add_cyl("GaugeHigh", 0.08, 0.04, (-0.25, 0.24, 1.38), copper, rot=(math.pi / 2, 0, 0), bevel=0.005)
    add_box("ControlDisplay", (0.36, 0.05, 0.22), (0.44, 0.24, 1.38), cyan_panel, bevel=0.006)

    ground_all_objects()
    export_glb("refrig_trainer.glb")


def build_tool_cabinet():
    clear_scene()
    blue_paint = make_mat("RoyalBlue", (0.09, 0.30, 0.76), metallic=0.35, roughness=0.3)
    steel = make_mat("Steel", (0.78, 0.82, 0.86), metallic=0.92, roughness=0.2)
    dark_top = make_mat("DarkTop", (0.16, 0.18, 0.22), metallic=0.3, roughness=0.5)
    red_box = make_mat("RedToolbox", (0.85, 0.14, 0.14), metallic=0.35, roughness=0.32)
    yellow_grip = make_mat("YellowGrip", (0.95, 0.78, 0.1), roughness=0.4)

    add_box("CabBody", (1.38, 0.68, 0.88), (0, 0, 0.44), blue_paint, bevel=0.02)
    add_box("TopMat", (1.42, 0.72, 0.05), (0, 0, 0.90), dark_top, bevel=0.008)
    for row in range(3):
        z = 0.22 + row * 0.24
        add_box(f"DrawerL_{row}", (0.60, 0.04, 0.19), (-0.33, -0.35, z), blue_paint, bevel=0.006)
        add_box(f"HandleL_{row}", (0.38, 0.03, 0.03), (-0.33, -0.37, z + 0.03), steel, bevel=0.003)
        add_box(f"DrawerR_{row}", (0.60, 0.04, 0.19), (0.33, -0.35, z), blue_paint, bevel=0.006)
        add_box(f"HandleR_{row}", (0.38, 0.03, 0.03), (0.33, -0.37, z + 0.03), steel, bevel=0.003)

    # Visible 3D Red Steel Toolbox + Silver Vernier Caliper + Wrenches on tabletop!
    add_box("RedToolbox", (0.44, 0.24, 0.20), (-0.38, -0.04, 1.02), red_box, bevel=0.01)
    add_box("ToolboxHandle", (0.18, 0.03, 0.04), (-0.38, -0.04, 1.14), steel, bevel=0.005)
    add_box("CaliperBeam", (0.38, 0.03, 0.015), (0.24, -0.14, 0.94), steel, bevel=0.002)
    add_box("CaliperJaw1", (0.03, 0.12, 0.015), (0.07, -0.19, 0.94), steel, bevel=0.002)
    add_box("CaliperJaw2", (0.03, 0.12, 0.015), (0.18, -0.19, 0.94), steel, bevel=0.002)

    # Rear pegboard + mounted wrenches & screwdrivers
    add_box("Pegboard", (1.36, 0.05, 0.50), (0, 0.30, 1.17), dark_top, bevel=0.008)
    for x in (-0.44, -0.24, -0.04):
        add_box(f"Wrench_{x}", (0.045, 0.02, 0.30), (x, 0.26, 1.18), steel, bevel=0.004)
        add_torus(f"WrenchRing_{x}", 0.038, 0.01, (x, 0.26, 1.32), steel, rot=(math.pi / 2, 0, 0))
    for x in (0.18, 0.34, 0.50):
        add_cyl(f"DriverHandle_{x}", 0.025, 0.12, (x, 0.26, 1.28), yellow_grip, bevel=0.004)
        add_cyl(f"DriverShaft_{x}", 0.008, 0.16, (x, 0.26, 1.14), steel, bevel=0.002)

    ground_all_objects()
    export_glb("tool_cabinet_blue.glb")


def build_lab_table():
    clear_scene()
    top_gray = make_mat("LightEpoxy", (0.80, 0.82, 0.86), metallic=0.1, roughness=0.35)
    steel = make_mat("SteelFrame", (0.26, 0.30, 0.36), metallic=0.78, roughness=0.3)

    add_box("TableTop", (1.08, 2.48, 0.07), (0, 0, 0.84), top_gray, bevel=0.012)
    add_box("LowerShelf", (0.94, 2.28, 0.04), (0, 0, 0.24), steel, bevel=0.006)
    for lx in (-0.46, 0.46):
        for ly in (-1.12, 1.12):
            add_box(f"Leg_{lx}_{ly}", (0.06, 0.06, 0.81), (lx, ly, 0.405), steel, bevel=0.005)

    ground_all_objects()
    export_glb("lab_table_gray.glb")


def main():
    characters = [
        {"file": "char_sena.glb", "skin": (0.84, 0.64, 0.49), "hair": (0.12, 0.10, 0.09), "shirt": (0.95, 0.96, 0.98), "trim": (0.10, 0.26, 0.62), "pants": (0.15, 0.18, 0.24), "coat": True, "hair_style": "short", "glasses": True, "prop": "clipboard", "height_scale": 1.0},
        {"file": "char_amparo.glb", "skin": (0.86, 0.67, 0.53), "hair": (0.14, 0.09, 0.07), "shirt": (0.10, 0.30, 0.72), "trim": (0.95, 0.76, 0.15), "pants": (0.14, 0.18, 0.26), "coat": True, "hair_style": "bob", "glasses": True, "hardhat": (0.96, 0.78, 0.12), "height_scale": 0.96},
        {"file": "char_delacruz.glb", "skin": (0.76, 0.55, 0.40), "hair": (0.09, 0.08, 0.08), "shirt": (0.94, 0.74, 0.18), "trim": (0.09, 0.24, 0.58), "pants": (0.14, 0.16, 0.20), "hair_style": "quiff", "glasses": True, "sunglasses": True, "mustache": True, "height_scale": 1.02},
        {"file": "char_deguia.glb", "skin": (0.82, 0.62, 0.48), "hair": (0.22, 0.22, 0.24), "shirt": (0.22, 0.25, 0.30), "trim": (0.94, 0.95, 0.97), "pants": (0.16, 0.18, 0.22), "coat": True, "hair_style": "short", "glasses": True, "prop": "wrench", "height_scale": 0.99},
        {"file": "char_hermano.glb", "skin": (0.80, 0.60, 0.46), "hair": (0.10, 0.10, 0.12), "shirt": (0.09, 0.22, 0.52), "trim": (0.95, 0.75, 0.15), "pants": (0.16, 0.18, 0.22), "hair_style": "short", "hardhat": (0.95, 0.96, 0.98), "glasses": True, "height_scale": 1.0},
        {"file": "char_ephraim.glb", "skin": (0.82, 0.61, 0.47), "hair": (0.08, 0.08, 0.10), "shirt": (0.12, 0.34, 0.78), "trim": (0.96, 0.78, 0.18), "pants": (0.14, 0.17, 0.25), "hair_style": "spiky", "prop": "clipboard", "height_scale": 0.98},
        {"file": "char_dmd.glb", "skin": (0.84, 0.64, 0.50), "hair": (0.12, 0.09, 0.08), "shirt": (0.82, 0.16, 0.20), "trim": (0.96, 0.96, 0.98), "pants": (0.12, 0.14, 0.20), "hair_style": "quiff", "glasses": True, "sunglasses": True, "height_scale": 0.98},
        {"file": "char_gabbielle.glb", "skin": (0.88, 0.70, 0.56), "hair": (0.16, 0.10, 0.08), "shirt": (0.95, 0.76, 0.20), "trim": (0.10, 0.28, 0.68), "pants": (0.15, 0.18, 0.26), "hair_style": "ponytail", "prop": "tablet", "height_scale": 0.95},
        {"file": "char_vanna.glb", "skin": (0.86, 0.68, 0.54), "hair": (0.10, 0.08, 0.08), "shirt": (0.06, 0.55, 0.68), "trim": (0.95, 0.78, 0.20), "pants": (0.14, 0.17, 0.24), "hair_style": "bob", "glasses": True, "height_scale": 0.94},
        {"file": "char_ryu.glb", "skin": (0.84, 0.65, 0.52), "hair": (0.12, 0.10, 0.12), "shirt": (0.10, 0.24, 0.56), "trim": (0.22, 0.78, 0.94), "pants": (0.16, 0.18, 0.24), "hair_style": "spiky", "prop": "wrench", "height_scale": 0.97},
    ]

    for ch in characters:
        try:
            build_stylized_character(ch)
        except Exception as exc:
            REPORT["errors"].append({"file": ch["file"], "error": str(exc), "trace": traceback.format_exc()})

    machines = [
        ("boiler_industrial.glb", build_boiler),
        ("cnc_machine.glb", build_cnc),
        ("wood_lathe.glb", build_wood_lathe),
        ("milling_bending_machine.glb", build_milling_bending),
        ("machine_shop_unit.glb", build_machine_shop_unit),
        ("refrig_trainer.glb", build_refrig_trainer),
        ("tool_cabinet_blue.glb", build_tool_cabinet),
        ("lab_table_gray.glb", build_lab_table),
    ]
    for name, fn in machines:
        try:
            fn()
        except Exception as exc:
            REPORT["errors"].append({"file": name, "error": str(exc), "trace": traceback.format_exc()})

    report_path = os.path.join(OUT_DIR, "build_report.json")
    with open(report_path, "w", encoding="utf-8") as f:
        json.dump(REPORT, f, indent=2)


if __name__ == "__main__":
    main()
