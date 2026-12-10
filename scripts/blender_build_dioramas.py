import json
import math
import os
import random
import bpy
from mathutils import Euler, Matrix, Vector

CC0_DIR = r"C:\Users\My PC\.gemini\antigravity\brain\35c60a8d-81db-4370-b361-381719ad5d57\scratch\diorama_cc0"
OUT_DIR = r"c:\Users\My PC\Documents\Physics lab\me-career-fest\assets\blender"
SCRATCH_DIR = r"C:\Users\My PC\.gemini\antigravity\brain\35c60a8d-81db-4370-b361-381719ad5d57\scratch"
REPORT_PATH = os.path.join(OUT_DIR, "dioramas_report.json")

TRAY_W = 0.94   # X width in meters (table is 1.08 m wide)
TRAY_L = 2.16   # Y length in meters (table is 2.48 m long)
TRAY_H = 0.042  # Z tray height above y=0


def make_mat(name, color, rough=0.65, metal=0.05, emit_color=None, emit_strength=0.0, alpha=1.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name=name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color[:3], 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if "Emission Color" in bsdf.inputs and emit_color is not None:
        bsdf.inputs["Emission Color"].default_value = (*emit_color[:3], 1.0)
        bsdf.inputs["Emission Strength"].default_value = emit_strength
    if alpha < 1.0 and "Alpha" in bsdf.inputs:
        bsdf.inputs["Alpha"].default_value = alpha
        if hasattr(m, "blend_method"):
            m.blend_method = "BLEND"
    return m


def set_origin_to_world_point(obj, pt):
    mw = obj.matrix_world.copy()
    inv = mw.inverted()
    local_pt = inv @ Vector(pt)
    for v in obj.data.vertices:
        v.co -= local_pt
    obj.matrix_world.translation = Vector(pt)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def decimate_mesh(obj, max_faces=2500):
    if obj.type != "MESH" or not obj.data:
        return
    fc = len(obj.data.polygons)
    if fc <= max_faces:
        return
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    mod = obj.modifiers.new("MobileDec", "DECIMATE")
    mod.ratio = max(0.04, float(max_faces) / float(fc))
    bpy.ops.object.modifier_apply(modifier=mod.name)


def bake_compact_scene_materials():
    """Replace heavy multi-MB CC0 PBR images with tiny 128-256px base colors or crisp flat PBR so each GLB stays <1MB."""
    for m in list(bpy.data.materials):
        if not m or not m.use_nodes:
            continue
        nt = m.node_tree
        bsdf = nt.nodes.get("Principled BSDF")
        if not bsdf:
            continue
        # Remove heavy normal / roughness / metallic image textures while preserving scalar roughness/metallic & base color
        base_link = bsdf.inputs["Base Color"].links[0] if bsdf.inputs["Base Color"].is_linked else None
        base_img = None
        if base_link:
            src_node = base_link.from_node
            if src_node.type == "TEX_IMAGE" and src_node.image:
                base_img = src_node.image
            elif hasattr(src_node, "inputs"):
                for inp in src_node.inputs:
                    if inp.is_linked and inp.links[0].from_node.type == "TEX_IMAGE" and inp.links[0].from_node.image:
                        base_img = inp.links[0].from_node.image
                        break
        # Downscale kept diffuse images aggressively (256px) and drop normal/roughness maps from node tree
        for n in list(nt.nodes):
            if n.type == "TEX_IMAGE" and n.image:
                is_base = (n.image == base_img)
                if not is_base:
                    nt.nodes.remove(n)
                else:
                    if n.image.size[0] > 256 or n.image.size[1] > 256:
                        n.image.scale(256, 256)
            elif n.type == "NORMAL_MAP":
                nt.nodes.remove(n)


def import_glb_objects(fname):
    path = os.path.join(CC0_DIR, fname)
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new_objs = [o for o in bpy.data.objects if o not in before]
    bpy.ops.object.select_all(action="DESELECT")
    for o in new_objs:
        o.select_set(True)
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    bpy.context.view_layer.update()
    meshes = []
    for o in new_objs:
        if o.type == "MESH" and len(o.data.vertices) > 0:
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.select_all(action="DESELECT")
            o.select_set(True)
            bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
            meshes.append(o)
        else:
            bpy.data.objects.remove(o, do_unlink=True)
    return meshes


def join_and_clean_cottage(target_width=0.14):
    """Import CC0 cottage once, keep main structure, simplify to light solid PBR (<20KB), return template."""
    objs = import_glb_objects("cottage.glb")
    keep = []
    for o in objs:
        dims = o.dimensions
        max_d = max(dims.x, dims.y, dims.z)
        if max_d < 0.45 or len(o.data.vertices) < 12:
            bpy.data.objects.remove(o, do_unlink=True)
        else:
            keep.append(o)
    bpy.ops.object.select_all(action="DESELECT")
    for o in keep:
        o.select_set(True)
    bpy.context.view_layer.objects.active = keep[0]
    bpy.ops.object.join()
    house = bpy.context.view_layer.objects.active
    house.name = "VillageCottage"
    decimate_mesh(house, max_faces=420)

    # Replace heavy cottage PBR texture maps with clean solid painted craft colors per slot
    for idx, m in enumerate(list(house.data.materials)):
        mname = (m.name if m else "").lower()
        if "roof" in mname or "slate" in mname or "tile" in mname:
            house.data.materials[idx] = make_mat("CottageRoof", (0.20, 0.22, 0.26), rough=0.72)
        elif "wood" in mname or "door" in mname or "timber" in mname:
            house.data.materials[idx] = make_mat("CottageTimber", (0.36, 0.20, 0.11), rough=0.70)
        elif "brick" in mname or "stone" in mname or "wall" in mname or "plaster" in mname:
            house.data.materials[idx] = make_mat("CottageWall", (0.86, 0.78, 0.66), rough=0.78)
        else:
            house.data.materials[idx] = make_mat("CottageTrim", (0.72, 0.52, 0.36), rough=0.75)

    pts = [house.matrix_world @ Vector(c) for c in house.bound_box]
    min_p = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    max_p = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    cx = (min_p.x + max_p.x) * 0.5
    cy = (min_p.y + max_p.y) * 0.5
    set_origin_to_world_point(house, (cx, cy, min_p.z))
    house.location = (0, 0, 0)
    w = max(0.01, max_p.x - min_p.x)
    s = target_width / w
    house.scale = (s, s, s)
    bpy.ops.object.select_all(action="DESELECT")
    house.select_set(True)
    bpy.context.view_layer.objects.active = house
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return house


def add_wooden_tray():
    mat_wood = make_mat("TrayWalnut", (0.14, 0.08, 0.045), rough=0.52, metal=0.05)
    mat_rim = make_mat("TrayGoldTrim", (0.85, 0.65, 0.16), rough=0.35, metal=0.6)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, TRAY_H * 0.5))
    tray = bpy.context.active_object
    tray.name = "DioramaTray"
    tray.scale = (TRAY_W, TRAY_L, TRAY_H)
    bpy.ops.object.transform_apply(scale=True)
    tray.data.materials.append(mat_wood)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, TRAY_H - 0.004))
    trim = bpy.context.active_object
    trim.name = "DioramaTrim"
    trim.scale = (TRAY_W + 0.008, TRAY_L + 0.008, 0.008)
    bpy.ops.object.transform_apply(scale=True)
    trim.data.materials.append(mat_rim)
    return tray


def build_sculpted_terrain(name, height_fn, water_mask_fn=None, magma_cutaway=False):
    """Build multi-layered craft diorama terrain mesh sitting cleanly inside tray (Z base = TRAY_H)."""
    nx, ny = 36, 62
    w = TRAY_W - 0.04
    l = TRAY_L - 0.04
    base_z = TRAY_H - 0.004

    mat_grass = make_mat("CraftGrass", (0.13, 0.38, 0.11), rough=0.90, metal=0.0)
    mat_rock = make_mat("CraftRockStrata", (0.33, 0.22, 0.14), rough=0.88, metal=0.02)
    mat_cliff = make_mat("CraftDarkRock", (0.21, 0.16, 0.13), rough=0.86, metal=0.04)
    mat_riverbed = make_mat("CraftRiverbed", (0.14, 0.20, 0.24), rough=0.82, metal=0.02)

    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    for m in (mat_grass, mat_rock, mat_cliff, mat_riverbed):
        obj.data.materials.append(m)

    verts = []
    faces = []
    mat_indices = []

    top_grid = []
    for j in range(ny + 1):
        row = []
        v = j / float(ny)
        y = -l * 0.5 + v * l
        for i in range(nx + 1):
            u = i / float(nx)
            x = -w * 0.5 + u * w
            z_off = height_fn(x, y)
            if 0 < i < nx and 0 < j < ny:
                z_off += 0.0025 * math.sin(x * 29.0) * math.cos(y * 23.0)
            verts.append((x, y, base_z + max(0.012, z_off)))
            row.append(len(verts) - 1)
        top_grid.append(row)

    bot_grid = {}
    for j in range(ny + 1):
        for i in range(nx + 1):
            if i in (0, nx) or j in (0, ny):
                x, y, _ = verts[top_grid[j][i]]
                verts.append((x, y, base_z))
                bot_grid[(i, j)] = len(verts) - 1

    for j in range(ny):
        for i in range(nx):
            v00 = top_grid[j][i]
            v10 = top_grid[j][i + 1]
            v11 = top_grid[j + 1][i + 1]
            v01 = top_grid[j + 1][i]
            faces.append((v00, v10, v11, v01))
            zc = 0.25 * (verts[v00][2] + verts[v10][2] + verts[v11][2] + verts[v01][2]) - base_z
            cx = 0.25 * (verts[v00][0] + verts[v10][0] + verts[v11][0] + verts[v01][0])
            cy = 0.25 * (verts[v00][1] + verts[v10][1] + verts[v11][1] + verts[v01][1])
            dz = max(abs(verts[v00][2] - verts[v10][2]), abs(verts[v00][2] - verts[v01][2]))
            if water_mask_fn and water_mask_fn(cx, cy):
                mat_indices.append(3)
            elif dz > 0.020 or zc > 0.22:
                mat_indices.append(2 if dz > 0.030 else 1)
            else:
                mat_indices.append(0)

    def add_side(v_a_top, v_b_top, v_b_bot, v_a_bot, strata_idx=1):
        faces.append((v_a_top, v_b_top, v_b_bot, v_a_bot))
        mat_indices.append(strata_idx)

    for i in range(nx):
        add_side(top_grid[0][i + 1], top_grid[0][i], bot_grid[(i, 0)], bot_grid[(i + 1, 0)], 1)
        add_side(top_grid[ny][i], top_grid[ny][i + 1], bot_grid[(i + 1, ny)], bot_grid[(i, ny)], 1)
    for j in range(ny):
        add_side(top_grid[j][0], top_grid[j + 1][0], bot_grid[(0, j + 1)], bot_grid[(0, j)], 1)
        add_side(top_grid[j + 1][nx], top_grid[j][nx], bot_grid[(nx, j)], bot_grid[(nx, j + 1)], 2 if magma_cutaway else 1)

    mesh.from_pydata(verts, [], faces)
    for idx, poly in enumerate(mesh.polygons):
        poly.material_index = mat_indices[idx]
        poly.use_smooth = (mat_indices[idx] == 0)
    mesh.update()
    return obj


def add_craft_trees(tree_coords, rng_seed=42):
    rng = random.Random(rng_seed)
    mat_trunk = make_mat("TreeTrunk", (0.20, 0.12, 0.07), rough=0.88, metal=0.0)
    flock_mats = [
        make_mat("FlockGreenA", (0.09, 0.34, 0.07), rough=0.92, metal=0.0),
        make_mat("FlockGreenB", (0.14, 0.44, 0.09), rough=0.92, metal=0.0),
        make_mat("FlockGreenC", (0.07, 0.27, 0.06), rough=0.92, metal=0.0),
    ]
    tree_objs = []
    for idx, (x, y, z, s) in enumerate(tree_coords):
        h = 0.056 * s
        bpy.ops.mesh.primitive_cone_add(vertices=7, radius1=0.011 * s, radius2=0.005 * s, depth=h, location=(x, y, z + h * 0.45))
        tr = bpy.context.active_object
        tr.data.materials.append(mat_trunk)
        tree_objs.append(tr)
        f_mat = flock_mats[idx % len(flock_mats)]
        puffs = [
            (0.0, 0.0, h * 0.92, 0.030 * s),
            (-0.014 * s, 0.008 * s, h * 0.78, 0.024 * s),
            (0.014 * s, -0.008 * s, h * 0.80, 0.023 * s),
            (0.004 * s, 0.013 * s, h * 1.06, 0.022 * s),
            (-0.006 * s, -0.013 * s, h * 0.88, 0.021 * s),
        ]
        for px, py, pz, pr in puffs:
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=pr, location=(x + px, y + py, z + pz))
            pf = bpy.context.active_object
            pf.rotation_euler = (rng.uniform(0, 3), rng.uniform(0, 3), rng.uniform(0, 3))
            pf.scale = (rng.uniform(0.9, 1.15), rng.uniform(0.9, 1.15), rng.uniform(0.8, 1.05))
            bpy.ops.object.transform_apply(rotation=True, scale=True)
            pf.data.materials.append(f_mat)
            tree_objs.append(pf)

    bpy.ops.object.select_all(action="DESELECT")
    for o in tree_objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = tree_objs[0]
    bpy.ops.object.join()
    joined = bpy.context.view_layer.objects.active
    joined.name = "CraftTrees"
    return joined


def add_boulders(boulder_coords, rng_seed=99):
    rng = random.Random(rng_seed)
    mat_rock = make_mat("RiverBoulder", (0.34, 0.32, 0.30), rough=0.85, metal=0.04)
    objs = []
    for x, y, z, r in boulder_coords:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=r, location=(x, y, z + r * 0.45))
        b = bpy.context.active_object
        b.scale = (rng.uniform(0.85, 1.3), rng.uniform(0.85, 1.3), rng.uniform(0.55, 0.85))
        b.rotation_euler = (rng.uniform(0, 3), rng.uniform(0, 3), rng.uniform(0, 3))
        bpy.ops.object.transform_apply(rotation=True, scale=True)
        b.data.materials.append(mat_rock)
        objs.append(b)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    res = bpy.context.view_layer.objects.active
    res.name = "CraftBoulders"
    return res


def add_village_cluster(placements):
    """Place decimated CC0 cottage instances + compact flush glowing VillageGlow window panes & street lamps."""
    tpl = join_and_clean_cottage(target_width=0.14)
    glow_mat = make_mat("VillageGlowMat", (1.0, 0.82, 0.28), rough=0.25, metal=0.0, emit_color=(1.0, 0.78, 0.22), emit_strength=2.2)
    pole_mat = make_mat("LampPoleMat", (0.14, 0.16, 0.20), rough=0.5, metal=0.7)

    glow_objs = []
    lamp_poles = []
    for idx, (x, y, z, rz) in enumerate(placements):
        if idx == 0:
            h = tpl
        else:
            h = tpl.copy()
            h.data = tpl.data
            bpy.context.scene.collection.objects.link(h)
        h.name = f"VillageHouse_{idx}"
        h.location = (x, y, z)
        h.rotation_euler = (0, 0, rz)

        # Measure lower wall bounds of cottage (ignoring roof eaves and foundation slab) so windows sit flush on walls
        wall_vs = [v.co for v in tpl.data.vertices if 0.012 < v.co.z < 0.052] or [v.co for v in tpl.data.vertices]
        w_min_y = min(v.y for v in wall_vs)
        w_max_x = max(v.x for v in wall_vs)
        w_cx = 0.5 * (min(v.x for v in wall_vs) + w_max_x)
        w_cy = 0.5 * (w_min_y + max(v.y for v in wall_vs))

        ca, sa = math.cos(rz), math.sin(rz)
        for wx_off, wy_off, wz_off, ww, wd in [
            (w_cx - 0.018, w_min_y - 0.001, 0.026, 0.016, 0.004),
            (w_cx + 0.018, w_min_y - 0.001, 0.026, 0.016, 0.004),
            (w_max_x + 0.001, w_cy, 0.026, 0.004, 0.018),
        ]:
            wx = x + ca * wx_off - sa * wy_off
            wy = y + sa * wx_off + ca * wy_off
            bpy.ops.mesh.primitive_cube_add(size=1.0, location=(wx, wy, z + wz_off))
            win = bpy.context.active_object
            win.scale = (ww, wd, 0.014)
            win.rotation_euler = (0, 0, rz)
            bpy.ops.object.transform_apply(rotation=True, scale=True)
            win.data.materials.append(glow_mat)
            glow_objs.append(win)

        lx = x + ca * 0.095 - sa * (-0.095)
        ly = y + sa * 0.095 + ca * (-0.095)
        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.0035, depth=0.068, location=(lx, ly, z + 0.034))
        lp = bpy.context.active_object
        lp.data.materials.append(pole_mat)
        lamp_poles.append(lp)

        bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=0.009, location=(lx, ly, z + 0.072))
        bulb = bpy.context.active_object
        bulb.data.materials.append(glow_mat)
        glow_objs.append(bulb)

        bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=0.013, radius2=0.004, depth=0.007, location=(lx, ly, z + 0.080))
        cap = bpy.context.active_object
        cap.data.materials.append(pole_mat)
        lamp_poles.append(cap)

    bpy.ops.object.select_all(action="DESELECT")
    for o in glow_objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = glow_objs[0]
    bpy.ops.object.join()
    bpy.context.view_layer.objects.active.name = "VillageGlow"

    bpy.ops.object.select_all(action="DESELECT")
    for o in lamp_poles:
        o.select_set(True)
    bpy.context.view_layer.objects.active = lamp_poles[0]
    bpy.ops.object.join()
    bpy.context.view_layer.objects.active.name = "VillagePoles"


def place_cc0_asset(fname, name, loc, rot_z=0.0, target_max_dim=0.45, max_faces=2400, skip_substrs=()):
    objs = import_glb_objects(fname)
    kept = []
    for o in objs:
        low = o.name.lower()
        if any(s in low for s in skip_substrs):
            bpy.data.objects.remove(o, do_unlink=True)
        else:
            kept.append(o)
    bpy.ops.object.select_all(action="DESELECT")
    for o in kept:
        o.select_set(True)
    bpy.context.view_layer.objects.active = kept[0]
    bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    obj.name = name
    decimate_mesh(obj, max_faces=max_faces)

    pts = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    min_p = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    max_p = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    cx = (min_p.x + max_p.x) * 0.5
    cy = (min_p.y + max_p.y) * 0.5
    set_origin_to_world_point(obj, (cx, cy, min_p.z))
    obj.location = (0, 0, 0)
    max_d = max(max_p.x - min_p.x, max_p.y - min_p.y, max_p.z - min_p.z, 0.001)
    s = target_max_dim / max_d
    obj.scale = (s, s, s)
    obj.rotation_euler = (0, 0, rot_z)
    obj.location = loc
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return obj


def add_transmission_line(points):
    mat_wire = make_mat("PowerCable", (0.10, 0.12, 0.15), rough=0.4, metal=0.8)
    objs = []
    for a, b in zip(points[:-1], points[1:]):
        va, vb = Vector(a), Vector(b)
        mid = (va + vb) * 0.5
        d = vb - va
        ln = d.length
        if ln < 0.005:
            continue
        bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.0025, depth=ln, location=mid)
        c = bpy.context.active_object
        c.rotation_euler = d.normalized().to_track_quat("Z", "Y").to_euler()
        c.data.materials.append(mat_wire)
        objs.append(c)
    if objs:
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.join()
        bpy.context.view_layer.objects.active.name = "PowerLines"


def add_empty(name, loc):
    em = bpy.data.objects.new(name, None)
    em.empty_display_type = "PLAIN_AXES"
    em.empty_display_size = 0.05
    em.location = loc
    bpy.context.scene.collection.objects.link(em)
    return em


def add_mini_transformer(loc, name="MiniTransformer"):
    mat_steel = make_mat("XfmrSteel", (0.28, 0.34, 0.40), rough=0.4, metal=0.65)
    mat_ins = make_mat("CeramicInsulator", (0.92, 0.94, 0.96), rough=0.22, metal=0.05)
    objs = []
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(loc[0], loc[1], loc[2] + 0.024))
    box = bpy.context.active_object
    box.scale = (0.052, 0.044, 0.048)
    bpy.ops.object.transform_apply(scale=True)
    box.data.materials.append(mat_steel)
    objs.append(box)
    for dx in (-0.015, 0.0, 0.015):
        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.0045, depth=0.018, location=(loc[0] + dx, loc[1], loc[2] + 0.056))
        ins = bpy.context.active_object
        ins.data.materials.append(mat_ins)
        objs.append(ins)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    bpy.context.view_layer.objects.active.name = name
    return bpy.context.view_layer.objects.active


def add_village_details(road_pts, fence_pts=()):
    mat_road = make_mat("CraftGravelRoad", (0.58, 0.54, 0.46), rough=0.92, metal=0.0)
    mat_fence = make_mat("CraftWoodFence", (0.45, 0.31, 0.18), rough=0.82, metal=0.0)
    objs = []
    for a, b in zip(road_pts[:-1], road_pts[1:]):
        va, vb = Vector(a), Vector(b)
        d = vb - va
        ln = d.length
        if ln < 0.01:
            continue
        mid = (va + vb) * 0.5
        ang = math.atan2(d.y, d.x)
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(mid.x, mid.y, mid.z + 0.003))
        seg = bpy.context.active_object
        seg.scale = (ln + 0.02, 0.048, 0.006)
        seg.rotation_euler = (0.0, 0.0, ang)
        bpy.ops.object.transform_apply(rotation=True, scale=True)
        seg.data.materials.append(mat_road)
        objs.append(seg)

    for fx, fy, fz in fence_pts:
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(fx, fy, fz + 0.014))
        post = bpy.context.active_object
        post.scale = (0.006, 0.006, 0.028)
        bpy.ops.object.transform_apply(scale=True)
        post.data.materials.append(mat_fence)
        objs.append(post)

    for a, b in zip(fence_pts[:-1], fence_pts[1:]):
        va, vb = Vector(a), Vector(b)
        d = vb - va
        ln = d.length
        if 0.01 < ln < 0.25:
            mid = (va + vb) * 0.5
            ang = math.atan2(d.y, d.x)
            bpy.ops.mesh.primitive_cube_add(size=1.0, location=(mid.x, mid.y, mid.z + 0.020))
            rail = bpy.context.active_object
            rail.scale = (ln, 0.004, 0.004)
            rail.rotation_euler = (0.0, 0.0, ang)
            bpy.ops.object.transform_apply(rotation=True, scale=True)
            rail.data.materials.append(mat_fence)
            objs.append(rail)

    if objs:
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.join()
        bpy.context.view_layer.objects.active.name = "CraftVillageDetails"


def render_verify_preview(cam_loc, look_at, out_png):
    cam_d = bpy.data.cameras.new("DioramaCam")
    cam_o = bpy.data.objects.new("DioramaCam", cam_d)
    bpy.context.scene.collection.objects.link(cam_o)
    cam_o.location = Vector(cam_loc)
    cam_o.rotation_euler = (Vector(look_at) - Vector(cam_loc)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = cam_o

    sun_d = bpy.data.lights.new("Sun", type="SUN")
    sun_d.energy = 3.2
    sun_o = bpy.data.objects.new("Sun", sun_d)
    bpy.context.scene.collection.objects.link(sun_o)
    sun_o.rotation_euler = Euler((0.75, 0.25, 0.5), "XYZ")

    world = bpy.data.worlds.new("World")
    bpy.context.scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.14, 0.18, 0.26, 1.0)
        bg.inputs[1].default_value = 0.8

    bpy.context.scene.render.engine = "CYCLES"
    bpy.context.scene.cycles.device = "CPU"
    bpy.context.scene.cycles.samples = 14
    bpy.context.scene.view_settings.view_transform = "Standard"
    bpy.context.scene.render.resolution_x = 640
    bpy.context.scene.render.resolution_y = 480
    bpy.context.scene.render.image_settings.file_format = "PNG"
    bpy.context.scene.render.filepath = out_png
    bpy.ops.render.render(write_still=True)

    bpy.data.objects.remove(cam_o, do_unlink=True)
    bpy.data.objects.remove(sun_o, do_unlink=True)


def export_diorama_glb(out_name, preview_png):
    bake_compact_scene_materials()
    render_verify_preview((0.92, -1.55, 1.15), (0.0, 0.0, 0.22), preview_png)
    out_path = os.path.join(OUT_DIR, out_name)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_materials="EXPORT",
        export_image_format="JPEG",
        export_jpeg_quality=72,
        export_yup=True,
    )
    total_verts = sum(len(o.data.vertices) for o in bpy.data.objects if o.type == "MESH")
    total_tris = sum(len(o.data.polygons) for o in bpy.data.objects if o.type == "MESH")
    return {
        "file": out_name,
        "verts": total_verts,
        "polys": total_tris,
        "kb": round(os.path.getsize(out_path) / 1024.0, 1),
    }


def build_hydro():
    clear_scene()
    add_wooden_tray()

    def hydro_h(x, y):
        in_river = (y < 0.25 and abs(x - 0.04 * math.sin(y * 4.5)) < 0.14)
        in_res = (y > 0.30 and abs(x) < 0.32)
        side_hill = max(0.0, abs(x) - 0.16) * 0.56
        back_hill = max(0.0, y - 0.18) * 0.32
        val = 0.058 + side_hill + back_hill
        if 0.10 < y < 0.34:
            val += 0.11
        if in_res:
            val = 0.155 + max(0.0, abs(x) - 0.24) * 0.45
        if in_river:
            val = 0.025 + max(0.0, abs(x - 0.04 * math.sin(y * 4.5)) - 0.08) * 0.25
        if -0.92 < y < -0.25 and x > 0.12:
            val = max(0.068, min(0.095, val))
        return val

    def hydro_water_mask(x, y):
        return (y > 0.30 and abs(x) < 0.26) or (y < 0.22 and abs(x - 0.04 * math.sin(y * 4.5)) < 0.11)

    build_sculpted_terrain("HydroTerrain", hydro_h, hydro_water_mask)

    # CC0 Concrete Gravity Dam spanning the canyon
    dam = place_cc0_asset(
        "dam.glb",
        "HydroDam",
        (0.0, 0.27, TRAY_H + 0.042),
        rot_z=0.0,
        target_max_dim=0.80,
        max_faces=3200,
        skip_substrs=("valley floor", "water"),
    )

    # Upper reservoir + cascading spillway sheet fitted flush along dam spillway face + lower river
    mat_water = make_mat("HydroWater", (0.06, 0.46, 0.80), rough=0.10, metal=0.12, alpha=0.88)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.62, TRAY_H + 0.195))
    res_w = bpy.context.active_object
    res_w.name = "UpperReservoirWater"
    res_w.scale = (0.58, 0.64, 0.036)
    bpy.ops.object.transform_apply(scale=True)
    res_w.data.materials.append(mat_water)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, -0.40, TRAY_H + 0.036))
    riv_w = bpy.context.active_object
    riv_w.name = "LowerRiverWater"
    riv_w.scale = (0.24, 1.32, 0.016)
    bpy.ops.object.transform_apply(scale=True)
    riv_w.data.materials.append(mat_water)

    # White cascading spillway water chute & frothy plunge pool apron
    mat_foam = make_mat("HydroFoamMat", (0.86, 0.96, 1.0), rough=0.32, metal=0.05, emit_color=(0.55, 0.85, 1.0), emit_strength=0.25)
    f0 = Vector((0.0, 0.24, TRAY_H + 0.175))
    f1 = Vector((0.0, 0.12, TRAY_H + 0.048))
    fd = f1 - f0
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(f0 + f1) * 0.5)
    chute = bpy.context.active_object
    chute.name = "SpillwayFoamChute"
    chute.scale = (0.14, 0.022, fd.length)
    chute.rotation_euler = fd.normalized().to_track_quat("Z", "Y").to_euler()
    bpy.ops.object.transform_apply(rotation=True, scale=True)
    chute.data.materials.append(mat_foam)

    bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.078, depth=0.010, location=(0.0, 0.09, TRAY_H + 0.044))
    apron = bpy.context.active_object
    apron.name = "PlungePoolFoam"
    apron.scale = (1.15, 0.68, 1.0)
    bpy.ops.object.transform_apply(scale=True)
    apron.data.materials.append(mat_foam)

    # Powerhouse tucked right beside lower left spillway bank, fed by steel penstock straight from dam!
    mat_house = make_mat("PowerhouseConc", (0.74, 0.78, 0.82), rough=0.45, metal=0.15)
    mat_pipe = make_mat("PenstockSteel", (0.22, 0.27, 0.34), rough=0.28, metal=0.82)
    mat_brass = make_mat("TurbineBrass", (0.90, 0.68, 0.18), rough=0.22, metal=0.88)
    mat_valve = make_mat("GateValveRed", (0.86, 0.16, 0.14), rough=0.35, metal=0.45)

    ph_loc = Vector((-0.20, 0.04, TRAY_H + 0.088))
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=ph_loc)
    ph = bpy.context.active_object
    ph.name = "PowerhouseBlock"
    ph.scale = (0.14, 0.14, 0.09)
    bpy.ops.object.transform_apply(scale=True)
    ph.data.materials.append(mat_house)

    # Connect Dam face (-0.19, 0.24, TRAY_H+0.19) straight into Powerhouse top (-0.19, 0.07, TRAY_H+0.115)
    p0 = Vector((-0.19, 0.24, TRAY_H + 0.195))
    p1 = Vector((-0.19, 0.07, TRAY_H + 0.115))
    pd = p1 - p0
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.019, depth=pd.length, location=(p0 + p1) * 0.5)
    pen = bpy.context.active_object
    pen.name = "PenstockPipe"
    pen.rotation_euler = pd.normalized().to_track_quat("Z", "Y").to_euler()
    bpy.ops.object.transform_apply(rotation=True)
    pen.data.materials.append(mat_pipe)

    # Bright red Intake Gate Valve Wheel on upper Penstock
    bpy.ops.mesh.primitive_torus_add(major_radius=0.022, minor_radius=0.0045, location=(-0.19, 0.20, TRAY_H + 0.202))
    vw = bpy.context.active_object
    vw.name = "PenstockGateValve"
    vw.rotation_euler = (math.radians(55), 0.0, 0.0)
    bpy.ops.object.transform_apply(rotation=True)
    vw.data.materials.append(mat_valve)

    # Visible horizontal Francis/Pelton turbine wheel centered cleanly in front of Powerhouse
    t_center = Vector((-0.20, -0.04, TRAY_H + 0.092))
    wheel_parts = []
    bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.020, depth=0.036, location=t_center)
    hub = bpy.context.active_object
    hub.rotation_euler = (0.0, math.pi * 0.5, 0.0)
    bpy.ops.object.transform_apply(rotation=True)
    hub.data.materials.append(mat_brass)
    wheel_parts.append(hub)
    for k in range(10):
        ang = (k * math.pi * 2.0) / 10.0
        by = math.cos(ang) * 0.040
        bz = math.sin(ang) * 0.040
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(t_center.x, t_center.y + by, t_center.z + bz))
        bl = bpy.context.active_object
        bl.scale = (0.028, 0.034, 0.008)
        bl.rotation_euler = (ang, 0.0, 0.0)
        bpy.ops.object.transform_apply(rotation=True, scale=True)
        bl.data.materials.append(mat_brass)
        wheel_parts.append(bl)
    bpy.ops.object.select_all(action="DESELECT")
    for o in wheel_parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = wheel_parts[0]
    bpy.ops.object.join()
    turb = bpy.context.view_layer.objects.active
    turb.name = "Anim_HydroTurbine"
    set_origin_to_world_point(turb, t_center)

    add_mini_transformer((-0.26, -0.06, TRAY_H + 0.085), "HydroTransformer")
    place_cc0_asset("pylon.glb", "HydroPylon", (-0.28, -0.26, TRAY_H + 0.088), rot_z=0.3, target_max_dim=0.34, max_faces=1500)
    add_transmission_line([
        (-0.26, -0.06, TRAY_H + 0.14),
        (-0.28, -0.26, TRAY_H + 0.35),
        (0.25, -0.45, TRAY_H + 0.13),
    ])
    add_village_cluster([
        (0.25, -0.45, TRAY_H + 0.072, -0.3),
        (0.28, -0.72, TRAY_H + 0.070, -0.6),
        (0.16, -0.88, TRAY_H + 0.068, 0.2),
    ])
    add_village_details(
        [(0.14, -0.35, TRAY_H + 0.07), (0.16, -0.62, TRAY_H + 0.07), (0.06, -0.94, TRAY_H + 0.068)],
        [(0.12, -0.42, TRAY_H + 0.07), (0.12, -0.56, TRAY_H + 0.07), (0.12, -0.70, TRAY_H + 0.07)],
    )
    add_craft_trees([
        (-0.35, 0.45, TRAY_H + 0.21, 1.35),
        (-0.37, 0.68, TRAY_H + 0.25, 1.5),
        (-0.34, 0.88, TRAY_H + 0.28, 1.45),
        (0.35, 0.82, TRAY_H + 0.26, 1.45),
        (0.37, 0.54, TRAY_H + 0.22, 1.35),
        (0.35, 0.25, TRAY_H + 0.19, 1.25),
        (-0.36, -0.18, TRAY_H + 0.13, 1.25),
        (-0.35, -0.52, TRAY_H + 0.12, 1.3),
        (-0.32, -0.80, TRAY_H + 0.11, 1.35),
        (0.36, -0.22, TRAY_H + 0.10, 1.2),
        (0.35, -0.56, TRAY_H + 0.09, 1.15),
        (0.34, -0.92, TRAY_H + 0.09, 1.2),
    ], rng_seed=11)
    add_boulders([
        (-0.14, -0.15, TRAY_H + 0.03, 0.026),
        (0.14, -0.20, TRAY_H + 0.03, 0.024),
        (0.13, -0.38, TRAY_H + 0.03, 0.022),
        (-0.13, -0.60, TRAY_H + 0.03, 0.028),
        (0.12, -0.78, TRAY_H + 0.03, 0.022),
    ], rng_seed=12)
    add_empty("WaterEmit_1", (0.0, 0.12, TRAY_H + 0.055))
    return export_diorama_glb("diorama_hydro.glb", os.path.join(SCRATCH_DIR, "verify_diorama_hydro.png"))


def build_geothermal():
    clear_scene()
    add_wooden_tray()

    def geo_h(x, y):
        ridge = math.exp(-((y - 0.50) ** 2) / 0.22) * math.exp(-((x - 0.02) ** 2) / 0.14) * 0.24
        hill = 0.08 + ridge + max(0.0, y - 0.15) * 0.10
        if -0.26 < y < 0.34 and abs(x) < 0.34:
            hill = max(0.088, min(0.105, hill))
        if y < -0.35:
            hill = 0.07 + max(0.0, -x - 0.15) * 0.12
        return hill

    build_sculpted_terrain("GeothermalTerrain", geo_h, magma_cutaway=True)

    # Exposed Geological Cross-Section on RIGHT (+X wall, facing aisle/viewer!) showing glowing Magma Chamber & Reservoir
    mat_magma = make_mat("MagmaGlowMat", (1.0, 0.34, 0.05), rough=0.35, metal=0.0, emit_color=(1.0, 0.28, 0.02), emit_strength=3.4)
    mat_aquifer = make_mat("HotAquiferMat", (0.95, 0.55, 0.12), rough=0.4, metal=0.0, emit_color=(0.95, 0.45, 0.08), emit_strength=1.5)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.448, 0.42, TRAY_H + 0.036))
    magma = bpy.context.active_object
    magma.name = "MagmaGlow"
    magma.scale = (0.024, 0.68, 0.044)
    bpy.ops.object.transform_apply(scale=True)
    magma.data.materials.append(mat_magma)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.446, 0.42, TRAY_H + 0.072))
    aq = bpy.context.active_object
    aq.name = "GeothermalAquifer"
    aq.scale = (0.018, 0.62, 0.024)
    bpy.ops.object.transform_apply(scale=True)
    aq.data.materials.append(mat_aquifer)

    mat_cap = make_mat("PorousCaprock", (0.48, 0.34, 0.22), rough=0.88, metal=0.02)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.445, 0.42, TRAY_H + 0.095))
    cap = bpy.context.active_object
    cap.name = "GeothermalCaprock"
    cap.scale = (0.014, 0.60, 0.018)
    bpy.ops.object.transform_apply(scale=True)
    cap.data.materials.append(mat_cap)

    mat_red = make_mat("HotWellPipe", (0.86, 0.20, 0.12), rough=0.32, metal=0.5)
    mat_blue = make_mat("ColdReturnPipe", (0.14, 0.48, 0.88), rough=0.32, metal=0.5)
    mat_tank = make_mat("FlashTankSteel", (0.76, 0.80, 0.86), rough=0.25, metal=0.88)

    # Production Wellhead rising vertically at (-0.18, 0.44) -> Flash Separator with flange cap -> Cutaway Turbine
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.016, depth=0.32, location=(-0.18, 0.44, TRAY_H + 0.18))
    prod = bpy.context.active_object
    prod.name = "ProductionWellPipe"
    prod.data.materials.append(mat_red)

    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.052, depth=0.18, location=(-0.18, 0.34, TRAY_H + 0.20))
    sep = bpy.context.active_object
    sep.name = "FlashSteamSeparator"
    sep.data.materials.append(mat_tank)

    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.058, depth=0.016, location=(-0.18, 0.34, TRAY_H + 0.29))
    sep_cap = bpy.context.active_object
    sep_cap.name = "SeparatorFlange"
    sep_cap.data.materials.append(mat_tank)

    # Connected red steam header pipe from Flash Separator (-0.18, 0.34, +0.26) -> Turbine (-0.04, 0.04, +0.16)
    s0 = Vector((-0.18, 0.34, TRAY_H + 0.26))
    s1 = Vector((-0.04, 0.04, TRAY_H + 0.165))
    sd = s1 - s0
    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.013, depth=sd.length, location=(s0 + s1) * 0.5)
    spipe = bpy.context.active_object
    spipe.name = "SteamHeaderPipe"
    spipe.rotation_euler = sd.normalized().to_track_quat("Z", "Y").to_euler()
    bpy.ops.object.transform_apply(rotation=True)
    spipe.data.materials.append(mat_red)

    # Blue reinjection return pipe connecting Cooling Tower -> deep Cold Well
    c0 = Vector((0.23, 0.20, TRAY_H + 0.14))
    c1 = Vector((0.23, 0.05, TRAY_H + 0.08))
    cd = c1 - c0
    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.013, depth=cd.length, location=(c0 + c1) * 0.5)
    rpipe = bpy.context.active_object
    rpipe.name = "ReinjectionWellPipe"
    rpipe.rotation_euler = cd.normalized().to_track_quat("Z", "Y").to_euler()
    bpy.ops.object.transform_apply(rotation=True)
    rpipe.data.materials.append(mat_blue)

    # CC0 Steam Turbine HP/LP Cutaway: split Rotor as Anim_GeoTurbine
    st_objs = import_glb_objects("steam_turbine.glb")
    casing_parts = []
    rotor_parts = []
    for o in st_objs:
        if "rotor" in o.name.lower() or "blades" in o.name.lower() or "machined steel" in o.name.lower():
            rotor_parts.append(o)
        else:
            casing_parts.append(o)

    bpy.ops.object.select_all(action="DESELECT")
    for o in casing_parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = casing_parts[0]
    bpy.ops.object.join()
    st_case = bpy.context.view_layer.objects.active
    st_case.name = "GeoTurbineCasing"
    decimate_mesh(st_case, max_faces=2000)

    bpy.ops.object.select_all(action="DESELECT")
    for o in rotor_parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = rotor_parts[0]
    bpy.ops.object.join()
    st_rot = bpy.context.view_layer.objects.active
    st_rot.name = "Anim_GeoTurbine"
    decimate_mesh(st_rot, max_faces=1600)

    all_pts = [st_case.matrix_world @ Vector(c) for c in st_case.bound_box]
    c_min_z = min(p.z for p in all_pts)
    c_cx = 0.5 * (min(p.x for p in all_pts) + max(p.x for p in all_pts))
    c_cy = 0.5 * (min(p.y for p in all_pts) + max(p.y for p in all_pts))
    c_max_d = max(
        max(p.x for p in all_pts) - min(p.x for p in all_pts),
        max(p.y for p in all_pts) - min(p.y for p in all_pts),
        max(p.z for p in all_pts) - c_min_z,
    )
    st_scale = 0.34 / c_max_d
    r_pts = [st_rot.matrix_world @ Vector(c) for c in st_rot.bound_box]
    r_center_raw = Vector((
        0.5 * (min(p.x for p in r_pts) + max(p.x for p in r_pts)),
        0.5 * (min(p.y for p in r_pts) + max(p.y for p in r_pts)),
        0.5 * (min(p.z for p in r_pts) + max(p.z for p in r_pts)),
    ))
    set_origin_to_world_point(st_case, (c_cx, c_cy, c_min_z))
    set_origin_to_world_point(st_rot, r_center_raw)
    st_target = Vector((-0.04, -0.02, TRAY_H + 0.088))
    st_case.location = st_target
    st_case.scale = (st_scale, st_scale, st_scale)
    st_rot.location = st_target + (r_center_raw - Vector((c_cx, c_cy, c_min_z))) * st_scale
    st_rot.scale = (st_scale, st_scale, st_scale)

    # CC0 Cooling Tower seated flush on terrain pad at (0.23, 0.25, TRAY_H + 0.088)
    ct_objs = import_glb_objects("cooling_tower.glb")
    ct_body = []
    ct_fan = []
    for o in ct_objs:
        if o.name.strip().lower() == "fan":
            ct_fan.append(o)
        else:
            ct_body.append(o)
    bpy.ops.object.select_all(action="DESELECT")
    for o in ct_body:
        o.select_set(True)
    bpy.context.view_layer.objects.active = ct_body[0]
    bpy.ops.object.join()
    ct_case = bpy.context.view_layer.objects.active
    ct_case.name = "GeoCoolingTower"
    decimate_mesh(ct_case, max_faces=2200)

    fan_obj = ct_fan[0]
    fan_obj.name = "Anim_GeoFan"

    ct_pts = [ct_case.matrix_world @ Vector(c) for c in ct_case.bound_box]
    ct_min_z = min(p.z for p in ct_pts)
    ct_cx = 0.5 * (min(p.x for p in ct_pts) + max(p.x for p in ct_pts))
    ct_cy = 0.5 * (min(p.y for p in ct_pts) + max(p.y for p in ct_pts))
    ct_h = max(p.z for p in ct_pts) - ct_min_z
    ct_scale = 0.34 / max(0.01, ct_h)

    fan_pts = [fan_obj.matrix_world @ Vector(c) for c in fan_obj.bound_box]
    fan_c = Vector((
        0.5 * (min(p.x for p in fan_pts) + max(p.x for p in fan_pts)),
        0.5 * (min(p.y for p in fan_pts) + max(p.y for p in fan_pts)),
        0.5 * (min(p.z for p in fan_pts) + max(p.z for p in fan_pts)),
    ))
    set_origin_to_world_point(ct_case, (ct_cx, ct_cy, ct_min_z))
    set_origin_to_world_point(fan_obj, fan_c)
    ct_target = Vector((0.23, 0.25, TRAY_H + 0.088))
    ct_case.location = ct_target
    ct_case.scale = (ct_scale, ct_scale, ct_scale)
    fan_obj.location = ct_target + (fan_c - Vector((ct_cx, ct_cy, ct_min_z))) * ct_scale
    fan_obj.scale = (ct_scale, ct_scale, ct_scale)

    add_empty("SteamEmit_1", (ct_target.x, ct_target.y, ct_target.z + 0.31))

    add_mini_transformer((-0.19, -0.05, TRAY_H + 0.088), "GeoTransformer")
    place_cc0_asset("pylon.glb", "GeoPylon", (-0.26, -0.32, TRAY_H + 0.085), rot_z=-0.25, target_max_dim=0.33, max_faces=1500)
    add_transmission_line([
        (-0.19, -0.05, TRAY_H + 0.145),
        (-0.26, -0.32, TRAY_H + 0.34),
        (0.20, -0.62, TRAY_H + 0.13),
    ])
    add_village_cluster([
        (0.20, -0.62, TRAY_H + 0.072, -0.4),
        (-0.08, -0.78, TRAY_H + 0.074, 0.25),
    ])
    add_village_details(
        [(0.06, -0.42, TRAY_H + 0.072), (0.06, -0.68, TRAY_H + 0.072), (-0.02, -0.92, TRAY_H + 0.072)],
        [(-0.22, -0.66, TRAY_H + 0.072), (-0.22, -0.82, TRAY_H + 0.072), (-0.12, -0.92, TRAY_H + 0.072)],
    )
    add_craft_trees([
        (-0.34, 0.72, TRAY_H + 0.19, 1.35),
        (0.32, 0.72, TRAY_H + 0.19, 1.45),
        (0.02, 0.85, TRAY_H + 0.22, 1.35),
        (-0.36, 0.15, TRAY_H + 0.13, 1.25),
        (0.36, -0.28, TRAY_H + 0.09, 1.25),
        (-0.34, -0.72, TRAY_H + 0.09, 1.3),
        (0.34, -0.88, TRAY_H + 0.08, 1.2),
        (-0.32, -0.45, TRAY_H + 0.09, 1.15),
    ], rng_seed=21)
    add_boulders([
        (-0.35, 0.56, TRAY_H + 0.16, 0.028),
        (0.05, 0.65, TRAY_H + 0.24, 0.032),
        (-0.10, 0.55, TRAY_H + 0.26, 0.026),
        (0.28, 0.52, TRAY_H + 0.18, 0.024),
    ], rng_seed=22)

    return export_diorama_glb("diorama_geothermal.glb", os.path.join(SCRATCH_DIR, "verify_diorama_geothermal.png"))


def add_wind_turbine_split(idx, loc, height=0.48):
    objs = import_glb_objects("wind_turbine.glb")
    tower_parts = []
    rotor_parts = []
    for o in objs:
        low = o.name.lower()
        if "blade" in low or "hub" in low or "spinner" in low:
            rotor_parts.append(o)
        else:
            tower_parts.append(o)

    bpy.ops.object.select_all(action="DESELECT")
    for o in tower_parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = tower_parts[0]
    bpy.ops.object.join()
    tower = bpy.context.view_layer.objects.active
    tower.name = f"WindTower_{idx}"
    decimate_mesh(tower, max_faces=1500)

    bpy.ops.object.select_all(action="DESELECT")
    for o in rotor_parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = rotor_parts[0]
    bpy.ops.object.join()
    rotor = bpy.context.view_layer.objects.active
    rotor.name = f"Anim_WindRotor_{idx}"
    decimate_mesh(rotor, max_faces=1500)

    for o in (tower, rotor):
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        o.rotation_euler = (0.0, 0.0, -math.pi * 0.5)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)

    t_pts = [tower.matrix_world @ Vector(c) for c in tower.bound_box]
    t_min_z = min(p.z for p in t_pts)
    t_max_z = max(p.z for p in t_pts)
    wt_scale = height / max(0.01, (t_max_z - t_min_z) * 1.45)

    r_pts = [rotor.matrix_world @ Vector(c) for c in rotor.bound_box]
    hub_x = 0.5 * (min(p.x for p in r_pts) + max(p.x for p in r_pts))
    hub_y = 0.5 * (min(p.y for p in r_pts) + max(p.y for p in r_pts))
    hub_z = min(p.z for p in r_pts) + (max(p.z for p in r_pts) - min(p.z for p in r_pts)) * (30.45 / 90.45)

    set_origin_to_world_point(tower, (0.0, 0.0, t_min_z))
    set_origin_to_world_point(rotor, (hub_x, hub_y, hub_z))
    tower.location = loc
    tower.scale = (wt_scale, wt_scale, wt_scale)
    rotor.location = Vector(loc) + Vector((hub_x, hub_y, hub_z - t_min_z)) * wt_scale
    rotor.scale = (wt_scale, wt_scale, wt_scale)


def build_wind_solar():
    clear_scene()
    add_wooden_tray()

    def ws_h(x, y):
        return 0.065 + max(0.0, (y + 0.25)) * 0.11 + 0.012 * math.sin(x * 3.8)

    build_sculpted_terrain("WindSolarTerrain", ws_h)

    add_wind_turbine_split(1, (-0.23, 0.62, TRAY_H + ws_h(-0.23, 0.62) - 0.004), height=0.49)
    add_wind_turbine_split(2, (0.23, 0.56, TRAY_H + ws_h(0.23, 0.56) - 0.004), height=0.46)

    # 8 CC0 Solar Panels (2 rows of 4) tilted at 30 deg rooftop rack pitch facing -Y sun!
    mat_rack = make_mat("SolarRackAlum", (0.68, 0.72, 0.76), rough=0.35, metal=0.82)
    tpl_panel = place_cc0_asset("solar_panel.glb", "SolarPanel_0", (0, 0, 0), rot_z=0.0, target_max_dim=0.145, max_faces=500)
    # Rotating -60 deg around X lays the vertical Y-up glTF panel back into a 30-deg tilted rooftop array facing -Y/+Z.
    bpy.ops.object.select_all(action="DESELECT")
    tpl_panel.select_set(True)
    bpy.context.view_layer.objects.active = tpl_panel
    tpl_panel.rotation_mode = "XYZ"
    tpl_panel.rotation_euler = (math.radians(-60), 0.0, 0.0)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)

    panel_coords = [
        (-0.29, 0.14), (-0.10, 0.14), (0.10, 0.14), (0.29, 0.14),
        (-0.29, -0.14), (-0.10, -0.14), (0.10, -0.14), (0.29, -0.14),
    ]
    rack_objs = []
    for idx, (px, py) in enumerate(panel_coords):
        pz = TRAY_H + ws_h(px, py)
        p = tpl_panel if idx == 0 else tpl_panel.copy()
        if idx > 0:
            p.data = tpl_panel.data
            bpy.context.scene.collection.objects.link(p)
        p.name = f"SolarPanel_{idx}"
        p.location = (px, py - 0.045, pz + 0.012)

        for sx_off in (-0.024, 0.024):
            bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.0045, depth=0.056, location=(px + sx_off, py + 0.048, pz + 0.028))
            st = bpy.context.active_object
            st.data.materials.append(mat_rack)
            rack_objs.append(st)
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(px, py + 0.048, pz + 0.048))
        rail = bpy.context.active_object
        rail.scale = (0.056, 0.008, 0.008)
        bpy.ops.object.transform_apply(scale=True)
        rail.data.materials.append(mat_rack)
        rack_objs.append(rail)

    # Central Solar Combiner / Inverter Box + Anemometer Weather Mast on Wind Ridge
    mat_inv = make_mat("SolarInverter", (0.14, 0.42, 0.68), rough=0.35, metal=0.55)
    inv_z = TRAY_H + ws_h(-0.02, -0.34)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(-0.02, -0.34, inv_z + 0.022))
    inv = bpy.context.active_object
    inv.scale = (0.068, 0.042, 0.044)
    bpy.ops.object.transform_apply(scale=True)
    inv.data.materials.append(mat_inv)
    rack_objs.append(inv)

    wz = TRAY_H + ws_h(0.0, 0.62)
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.005, depth=0.22, location=(0.0, 0.62, wz + 0.11))
    mast = bpy.context.active_object
    mast.data.materials.append(mat_rack)
    rack_objs.append(mast)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.62, wz + 0.215))
    arm = bpy.context.active_object
    arm.scale = (0.045, 0.006, 0.006)
    bpy.ops.object.transform_apply(scale=True)
    arm.data.materials.append(mat_rack)
    rack_objs.append(arm)

    bpy.ops.object.select_all(action="DESELECT")
    for o in rack_objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = rack_objs[0]
    bpy.ops.object.join()
    bpy.context.view_layer.objects.active.name = "SolarRacks"

    place_cc0_asset("substation.glb", "SolarSubstation", (-0.25, -0.58, TRAY_H + ws_h(-0.25, -0.58) - 0.004), rot_z=0.1, target_max_dim=0.22, max_faces=1200)
    add_mini_transformer((-0.14, -0.56, TRAY_H + ws_h(-0.14, -0.56) - 0.004), "SolarTransformer")
    place_cc0_asset("pylon.glb", "WindPylon", (0.02, -0.54, TRAY_H + ws_h(0.02, -0.54) - 0.004), rot_z=0.0, target_max_dim=0.30, max_faces=1500)
    add_transmission_line([
        (-0.14, -0.56, TRAY_H + ws_h(-0.14, -0.56) + 0.055),
        (0.02, -0.54, TRAY_H + 0.29),
        (0.25, -0.74, TRAY_H + 0.13),
    ])
    add_village_cluster([
        (0.25, -0.74, TRAY_H + ws_h(0.25, -0.74) - 0.004, -0.4),
        (-0.08, -0.84, TRAY_H + ws_h(-0.08, -0.84) - 0.004, 0.2),
    ])
    add_village_details(
        [(0.08, -0.58, TRAY_H + 0.068), (0.08, -0.78, TRAY_H + 0.068), (-0.02, -0.94, TRAY_H + 0.068)],
        [(0.12, -0.62, TRAY_H + 0.068), (0.12, -0.74, TRAY_H + 0.068), (0.12, -0.86, TRAY_H + 0.068)],
    )
    add_craft_trees([
        (-0.37, 0.86, TRAY_H + ws_h(-0.37, 0.86), 1.35),
        (-0.02, 0.88, TRAY_H + ws_h(-0.02, 0.88), 1.45),
        (0.37, 0.82, TRAY_H + ws_h(0.37, 0.82), 1.3),
        (-0.38, 0.36, TRAY_H + ws_h(-0.38, 0.36), 1.25),
        (0.38, 0.32, TRAY_H + ws_h(0.38, 0.32), 1.2),
        (-0.38, -0.35, TRAY_H + ws_h(-0.38, -0.35), 1.2),
        (0.38, -0.45, TRAY_H + ws_h(0.38, -0.45), 1.3),
        (-0.34, -0.88, TRAY_H + ws_h(-0.34, -0.88), 1.25),
    ], rng_seed=31)

    return export_diorama_glb("diorama_wind_solar.glb", os.path.join(SCRATCH_DIR, "verify_diorama_wind_solar.png"))


def build_nuclear():
    clear_scene()
    add_wooden_tray()

    def nuc_h(x, y):
        if x > 0.28 and y > -0.32:
            return 0.024 + max(0.0, 0.32 - x) * 0.25
        return 0.068 + max(0.0, y - 0.5) * 0.06

    def nuc_water_mask(x, y):
        return x > 0.29 and y > -0.32

    build_sculpted_terrain("NuclearTerrain", nuc_h, nuc_water_mask)

    mat_sea = make_mat("CoolingBayWater", (0.04, 0.34, 0.62), rough=0.08, metal=0.14, alpha=0.9)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.36, 0.34, TRAY_H + 0.036))
    sea = bpy.context.active_object
    sea.name = "CoolingBayWater"
    sea.scale = (0.17, 1.34, 0.016)
    bpy.ops.object.transform_apply(scale=True)
    sea.data.materials.append(mat_sea)

    # Import CC0 Nuclear Plant Site, keep exact transforms on containment & transformers BEFORE joining
    nuc_objs = import_glb_objects("nuclear_site.glb")
    kept = []
    cont_objs = []
    trans_objs = []
    for o in nuc_objs:
        low = o.name.lower()
        if "site ground" in low:
            bpy.data.objects.remove(o, do_unlink=True)
            continue
        kept.append(o)
        if "containment" in low:
            cont_objs.append(o)
        if "transform" in low:
            trans_objs.append(o)

    all_pts = [o.matrix_world @ Vector(c) for o in kept for c in o.bound_box]
    min_p = Vector((min(p.x for p in all_pts), min(p.y for p in all_pts), min(p.z for p in all_pts)))
    max_p = Vector((max(p.x for p in all_pts), max(p.y for p in all_pts), max(p.z for p in all_pts)))
    site_w = max_p.x - min_p.x
    site_l = max_p.y - min_p.y
    site_scale = min(0.66 / max(1.0, site_w), 1.08 / max(1.0, site_l))
    cx = 0.5 * (min_p.x + max_p.x)
    cy = 0.5 * (min_p.y + max_p.y)

    cont_pt = None
    if cont_objs:
        c_pts = [o.matrix_world @ Vector(c) for o in cont_objs for c in o.bound_box]
        cont_pt = Vector((
            0.5 * (min(p.x for p in c_pts) + max(p.x for p in c_pts)),
            0.5 * (min(p.y for p in c_pts) + max(p.y for p in c_pts)),
            max(p.z for p in c_pts),
        ))

    trans_pt = None
    if trans_objs:
        t_pts = [o.matrix_world @ Vector(c) for o in trans_objs for c in o.bound_box]
        trans_pt = Vector((
            0.5 * (min(p.x for p in t_pts) + max(p.x for p in t_pts)),
            0.5 * (min(p.y for p in t_pts) + max(p.y for p in t_pts)),
            max(p.z for p in t_pts),
        ))

    bpy.ops.object.select_all(action="DESELECT")
    for o in kept:
        o.select_set(True)
    bpy.context.view_layer.objects.active = kept[0]
    bpy.ops.object.join()
    site = bpy.context.view_layer.objects.active
    site.name = "NuclearPlantSite"
    decimate_mesh(site, max_faces=3600)

    # Normalize & scale site cleanly at rz=0 (cooling towers stay right by cooling bay, separated along Y)
    set_origin_to_world_point(site, (cx, cy, min_p.z))
    site.scale = (site_scale, site_scale, site_scale)
    site_loc = Vector((-0.09, 0.36, TRAY_H + 0.066))
    site.location = site_loc
    site.rotation_mode = "XYZ"
    site.rotation_euler = (0.0, 0.0, 0.0)
    bpy.ops.object.select_all(action="DESELECT")
    site.select_set(True)
    bpy.context.view_layer.objects.active = site
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

    # Two cooling towers are separated along Y: split rim vertices along Y
    svs = [site.matrix_world @ v.co for v in site.data.vertices]
    max_z = max(v.z for v in svs)
    rim_vs = [v for v in svs if v.z > max_z - 0.015]
    if rim_vs:
        mid_y = 0.5 * (min(v.y for v in rim_vs) + max(v.y for v in rim_vs))
        g1 = [v for v in rim_vs if v.y < mid_y] or rim_vs
        g2 = [v for v in rim_vs if v.y >= mid_y] or rim_vs
        t1 = Vector((sum(v.x for v in g1) / len(g1), sum(v.y for v in g1) / len(g1), max_z))
        t2 = Vector((sum(v.x for v in g2) / len(g2), sum(v.y for v in g2) / len(g2), max_z))
    else:
        t1 = Vector((0.06, 0.24, TRAY_H + 0.43))
        t2 = Vector((0.06, 0.52, TRAY_H + 0.43))

    add_empty("SteamEmit_1", t1)
    add_empty("SteamEmit_2", t2)

    if cont_pt is not None:
        c_pos = site_loc + (cont_pt - Vector((cx, cy, min_p.z))) * site_scale
    else:
        c_pos = Vector((-0.32, 0.34, TRAY_H + 0.25))

    mat_core = make_mat("CoreGlowMat", (0.22, 0.72, 1.0), rough=0.18, metal=0.1, emit_color=(0.18, 0.68, 1.0), emit_strength=2.5)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.028, minor_radius=0.006, location=(c_pos.x, c_pos.y, c_pos.z + 0.004))
    cg = bpy.context.active_object
    cg.name = "CoreGlow"
    cg.data.materials.append(mat_core)

    tx_start = (-0.15, 0.24, TRAY_H + 0.09)
    if trans_pt is not None:
        tw = site_loc + (trans_pt - Vector((cx, cy, min_p.z))) * site_scale
        tx_start = (tw.x, tw.y, tw.z + 0.006)

    place_cc0_asset("pylon.glb", "NuclearPylon", (-0.22, -0.34, TRAY_H + 0.066), rot_z=0.15, target_max_dim=0.31, max_faces=1500)
    add_transmission_line([
        tx_start,
        (-0.22, -0.34, TRAY_H + 0.31),
        (0.22, -0.60, TRAY_H + 0.13),
    ])

    # Cooling Water Intake Pump House & Bay Pipes + Ventilation Exhaust Stack
    mat_pump = make_mat("PumpHouseGray", (0.58, 0.64, 0.70), rough=0.45, metal=0.25)
    mat_cool_pipe = make_mat("CoolantPipeSteel", (0.36, 0.44, 0.52), rough=0.32, metal=0.72)
    mat_stack_red = make_mat("VentStackRed", (0.84, 0.18, 0.16), rough=0.38, metal=0.2)
    mat_stack_w = make_mat("VentStackWhite", (0.92, 0.94, 0.96), rough=0.38, metal=0.1)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.27, 0.36, TRAY_H + 0.072))
    ph_nuc = bpy.context.active_object
    ph_nuc.name = "CoolingIntakePumpHouse"
    ph_nuc.scale = (0.062, 0.092, 0.044)
    bpy.ops.object.transform_apply(scale=True)
    ph_nuc.data.materials.append(mat_pump)

    for py_pipe in (0.30, 0.42):
        bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.010, depth=0.14, location=(0.20, py_pipe, TRAY_H + 0.082))
        cp = bpy.context.active_object
        cp.name = f"CoolWaterPipe_{py_pipe}"
        cp.rotation_euler = (0.0, math.pi * 0.5, 0.0)
        bpy.ops.object.transform_apply(rotation=True)
        cp.data.materials.append(mat_cool_pipe)

    stack_objs = []
    for si, sz_off in enumerate((0.03, 0.085, 0.14, 0.195)):
        bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.011 - si * 0.001, depth=0.056, location=(-0.36, 0.22, TRAY_H + 0.068 + sz_off))
        seg = bpy.context.active_object
        seg.data.materials.append(mat_stack_w if si % 2 == 0 else mat_stack_red)
        stack_objs.append(seg)
    bpy.ops.object.select_all(action="DESELECT")
    for o in stack_objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = stack_objs[0]
    bpy.ops.object.join()
    bpy.context.view_layer.objects.active.name = "VentilationStack"

    add_village_cluster([
        (0.22, -0.60, TRAY_H + 0.066, -0.35),
        (-0.02, -0.78, TRAY_H + 0.066, 0.15),
        (0.24, -0.88, TRAY_H + 0.066, -0.6),
    ])
    add_village_details(
        [(0.06, -0.45, TRAY_H + 0.068), (0.08, -0.70, TRAY_H + 0.068), (0.06, -0.94, TRAY_H + 0.068)],
        [(-0.34, 0.04, TRAY_H + 0.068), (-0.16, 0.04, TRAY_H + 0.068), (0.04, 0.04, TRAY_H + 0.068)],
    )
    add_craft_trees([
        (-0.39, 0.88, TRAY_H + 0.08, 1.35),
        (-0.40, 0.48, TRAY_H + 0.07, 1.25),
        (-0.40, 0.10, TRAY_H + 0.07, 1.25),
        (-0.38, -0.36, TRAY_H + 0.07, 1.2),
        (-0.36, -0.74, TRAY_H + 0.07, 1.3),
        (0.32, -0.52, TRAY_H + 0.06, 1.2),
        (0.36, -0.82, TRAY_H + 0.06, 1.15),
    ], rng_seed=41)

    return export_diorama_glb("diorama_nuclear.glb", os.path.join(SCRATCH_DIR, "verify_diorama_nuclear.png"))


def main():
    import traceback
    os.makedirs(OUT_DIR, exist_ok=True)
    dioramas = []
    errors = []
    for name, fn in [
        ("hydro", build_hydro),
        ("geothermal", build_geothermal),
        ("wind_solar", build_wind_solar),
        ("nuclear", build_nuclear),
    ]:
        try:
            dioramas.append(fn())
        except Exception as exc:
            errors.append({"name": name, "error": str(exc), "trace": traceback.format_exc()})
    rep = {"dioramas": dioramas, "errors": errors}
    with open(REPORT_PATH, "w", encoding="utf-8") as f:
        json.dump(rep, f, indent=2)


if __name__ == "__main__":
    main()
