import importlib
import json
import math
import os
import sys
import traceback
import bpy
from mathutils import Euler, Matrix, Quaternion, Vector


def dyn(sub, key):
    for mod in sys.modules:
        if mod.endswith(sub):
            m = importlib.import_module(mod)
            if hasattr(m, key):
                return getattr(m, key)
    raise ImportError(f"Missing {sub}.{key}")


PEOPLE_DIR = r"c:\Users\My PC\Documents\Physics lab\me-career-fest\assets\blender\people"
SCRATCH_DIR = r"C:\Users\My PC\.gemini\antigravity\brain\35c60a8d-81db-4370-b361-381719ad5d57\scratch"
EMBLEM_PATH = os.path.join(SCRATCH_DIR, "uphsd_me_emblem.png")
EYE_TEX_PATH = os.path.join(SCRATCH_DIR, "mpfb_eye_tex.jpg")
REPORT_PATH = os.path.join(PEOPLE_DIR, "people_report.json")

os.makedirs(PEOPLE_DIR, exist_ok=True)


def make_mix_rgba(nt, blend_type="MIX", factor=1.0):
    node = nt.nodes.new("ShaderNodeMix")
    node.data_type = "RGBA"
    node.blend_type = blend_type
    node.clamp_factor = True
    rgba_in = [s for s in node.inputs if s.type == "RGBA"]
    rgba_out = [s for s in node.outputs if s.type == "RGBA"]
    fac_in = node.inputs[0]
    fac_in.default_value = factor
    return node, fac_in, rgba_in[0], rgba_in[1], rgba_out[0]


def ensure_emblem_png(path, size=256):
    if os.path.exists(path):
        return
    img = bpy.data.images.new("uphsd_me_emblem", width=size, height=size, alpha=True)
    buf = [0.0] * (size * size * 4)
    c = (size - 1) * 0.5
    navy = (0.09, 0.14, 0.34, 1.0)
    gold = (0.95, 0.77, 0.18, 1.0)
    white = (0.97, 0.98, 1.0, 1.0)
    for y in range(size):
        for x in range(size):
            dx = (x - c) / c
            dy = (y - c) / c
            r = math.hypot(dx, dy)
            idx = (y * size + x) * 4
            if r > 0.96:
                continue
            col = white
            ang = math.atan2(dy, dx)
            tooth = 0.065 if math.cos(ang * 14.0) > 0.15 else 0.0
            if 0.62 <= r <= (0.81 + tooth) or (0.50 <= r < 0.56):
                col = navy
            elif r < 0.45:
                if r < 0.13:
                    col = gold
                elif abs(dx - dy) < 0.065 or abs(dx + dy) < 0.065:
                    col = navy
            buf[idx : idx + 4] = col
    img.pixels.foreach_set(buf)
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()


def ensure_eye_texture(path, size=128):
    """Create a realistic dark-brown iris + pupil + sclera texture (iris centered at UV u=0.5, v=0.5)."""
    img = bpy.data.images.new("mpfb_eye_tex", width=size, height=size, alpha=False)
    buf = [0.0] * (size * size * 4)
    for y in range(size):
        v = y / float(size - 1)
        for x in range(size):
            u = x / float(size - 1)
            dx = u - 0.5
            dy = v - 0.5
            r = math.hypot(dx, dy)
            col = (0.92, 0.90, 0.88, 1.0)
            if r < 0.085:
                col = (0.04, 0.04, 0.05, 1.0)
            elif r < 0.195:
                col = (0.14, 0.08, 0.04, 1.0) if r < 0.16 else (0.08, 0.05, 0.03, 1.0)
            elif r < 0.215:
                col = (0.52, 0.48, 0.46, 1.0)
            if math.hypot(dx + 0.05, dy - 0.05) < 0.028:
                col = (0.98, 0.98, 1.0, 1.0)
            idx = (y * size + x) * 4
            buf[idx : idx + 4] = col
    img.pixels.foreach_set(buf)
    img.filepath_raw = path
    img.file_format = "JPEG"
    bpy.context.scene.render.image_settings.quality = 85
    img.save()


def find_helper_sphere(basemesh, group_name):
    vg = basemesh.vertex_groups.get(group_name)
    if not vg:
        return None, 0.0126
    sk = basemesh.data.shape_keys
    blocks = list(sk.key_blocks) if (sk and len(sk.key_blocks) > 0) else []
    basis = blocks[0] if blocks else None
    active = [kb for kb in blocks[1:] if abs(kb.value) > 1e-6]
    pts = []
    for v in basemesh.data.vertices:
        if any(g.group == vg.index and g.weight > 0.5 for g in v.groups):
            if basis is not None:
                bco = basis.data[v.index].co
                co = bco.copy()
                for kb in active:
                    co += (kb.data[v.index].co - bco) * kb.value
            else:
                co = v.co.copy()
            pts.append(basemesh.matrix_world @ co)
    if not pts:
        return None, 0.0126
    min_p = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    max_p = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    center = (min_p + max_p) * 0.5
    radius = max(0.0110, min(0.0155, ((max_p.x - min_p.x) + (max_p.z - min_p.z)) * 0.25))
    center.y -= 0.0008
    return center, radius


def add_anatomical_eyes(basemesh, rig, eye_img):
    mat = bpy.data.materials.new("EyeRealMat")
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = 0.08
    bsdf.inputs["Metallic"].default_value = 0.02
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = eye_img
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])

    rig_inv = rig.matrix_world.inverted()
    for side, gname in (("L", "helper-l-eye"), ("R", "helper-r-eye")):
        c, radius = find_helper_sphere(basemesh, gname)
        if not c:
            continue
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=radius, location=(0, 0, 0))
        eye = bpy.context.active_object
        eye.name = f"Eye_{side}"
        uv_layer = eye.data.uv_layers.active or eye.data.uv_layers.new(name="UVMap")
        uv_data = uv_layer.data
        verts = eye.data.vertices
        for poly in eye.data.polygons:
            for li in poly.loop_indices:
                v_co = verts[eye.data.loops[li].vertex_index].co
                if v_co.y < 0.0:
                    u = max(0.02, min(0.98, 0.5 + (v_co.x / radius) * 0.36))
                    v = max(0.02, min(0.98, 0.5 + (v_co.z / radius) * 0.36))
                else:
                    u, v = 0.05, 0.05
                uv_data[li].uv = (u, v)
        eye.location = rig_inv @ c
        for poly in eye.data.polygons:
            poly.use_smooth = True
        eye.data.materials.clear()
        eye.data.materials.append(mat)
        vg = eye.vertex_groups.new(name="head")
        vg.add(list(range(len(eye.data.vertices))), 1.0, "REPLACE")
        eye.parent = rig
        mod = eye.modifiers.new("Armature", "ARMATURE")
        mod.object = rig


def paint_uphsd_shirt(shirt_obj, emblem_img, mode="officer", spec_tag="char"):
    """Bake crisp 512x512 UPHSD Navy Polo (Gold/White Sash + Yellow Cuffs + ME Emblem) or Faculty attire onto shirt mesh."""
    mesh = shirt_obj.data
    coords = [shirt_obj.matrix_world @ v.co for v in mesh.vertices]
    min_x = min(p.x for p in coords)
    max_x = max(p.x for p in coords)
    min_y = min(p.y for p in coords)
    max_y = max(p.y for p in coords)
    min_z = min(p.z for p in coords)
    max_z = max(p.z for p in coords)
    sx = max(0.01, max_x - min_x)
    sy = max(0.01, max_y - min_y)
    sz = max(0.01, max_z - min_z)

    if "shirt_pose" in mesh.color_attributes:
        mesh.color_attributes.remove(mesh.color_attributes["shirt_pose"])
    attr = mesh.color_attributes.new(name="shirt_pose", type="FLOAT_COLOR", domain="POINT")
    vals = [0.0] * (len(mesh.vertices) * 4)
    for i, wp in enumerate(coords):
        nx = (wp.x - min_x) / sx
        ny = (wp.y - min_y) / sy
        nz = (wp.z - min_z) / sz
        b = i * 4
        vals[b] = max(0.0, min(1.0, nx))
        vals[b + 1] = max(0.0, min(1.0, ny))
        vals[b + 2] = max(0.0, min(1.0, nz))
        vals[b + 3] = 1.0
    attr.data.foreach_set("color", vals)

    # Extract existing shirt diffuse image for subtle cloth folds
    orig_img = None
    for m in mesh.materials:
        if m and m.use_nodes:
            for n in m.node_tree.nodes:
                if n.type == "TEX_IMAGE" and n.image:
                    orig_img = n.image
                    break
        if orig_img:
            break

    mat = bpy.data.materials.new(name=f"BakeShirt_{spec_tag}")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out_n = nt.nodes.new("ShaderNodeOutputMaterial")
    emit = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(emit.outputs["Emission"], out_n.inputs["Surface"])

    luma_out = None
    if orig_img:
        t_orig = nt.nodes.new("ShaderNodeTexImage")
        t_orig.image = orig_img
        bw = nt.nodes.new("ShaderNodeRGBToBW")
        nt.links.new(t_orig.outputs["Color"], bw.inputs["Color"])
        lmap = nt.nodes.new("ShaderNodeMapRange")
        lmap.clamp = True
        lmap.inputs["From Min"].default_value = 0.0
        lmap.inputs["From Max"].default_value = 1.0
        lmap.inputs["To Min"].default_value = 0.72
        lmap.inputs["To Max"].default_value = 1.18
        nt.links.new(bw.outputs["Val"], lmap.inputs["Value"])
        luma_out = lmap.outputs["Result"]

    def make_shaded(rgb, name):
        c_n = nt.nodes.new("ShaderNodeRGB")
        c_n.name = name
        c_n.outputs["Color"].default_value = (*rgb, 1.0)
        if not luma_out:
            return c_n.outputs["Color"]
        comb = nt.nodes.new("ShaderNodeCombineColor")
        nt.links.new(luma_out, comb.inputs["Red"])
        nt.links.new(luma_out, comb.inputs["Green"])
        nt.links.new(luma_out, comb.inputs["Blue"])
        _, _, a_in, b_in, r_out = make_mix_rgba(nt, "MULTIPLY", 1.0)
        nt.links.new(c_n.outputs["Color"], a_in)
        nt.links.new(comb.outputs["Color"], b_in)
        return r_out

    attr_n = nt.nodes.new("ShaderNodeAttribute")
    attr_n.attribute_name = "shirt_pose"
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(attr_n.outputs["Color"], sep.inputs["Color"])

    JACKET_MODES = {
        "faculty_amparo": ((0.10, 0.12, 0.18), (0.93, 0.95, 0.98)),
        "faculty_khaki": ((0.72, 0.57, 0.36), (0.95, 0.96, 0.98)),
        "faculty_navy": ((0.07, 0.08, 0.11), (0.93, 0.95, 0.98)),
        "faculty_blue": ((0.08, 0.10, 0.13), (0.13, 0.31, 0.42)),
        "faculty_charcoal": ((0.07, 0.08, 0.10), (0.12, 0.25, 0.68)),
    }

    if mode == "faculty_sena":
        cur = make_shaded((0.14, 0.16, 0.21), "CharcoalPolo")
        # White center collar trim on upper front neck (ny < 0.5, |nx-0.5| < 0.07, nz > 0.78)
        f_mask = nt.nodes.new("ShaderNodeMapRange")
        f_mask.clamp = True
        f_mask.inputs["From Min"].default_value = 0.42
        f_mask.inputs["From Max"].default_value = 0.55
        f_mask.inputs["To Min"].default_value = 1.0
        f_mask.inputs["To Max"].default_value = 0.0
        nt.links.new(sep.outputs["Green"], f_mask.inputs["Value"])

        zn = nt.nodes.new("ShaderNodeMapRange")
        zn.clamp = True
        zn.inputs["From Min"].default_value = 0.78
        zn.inputs["From Max"].default_value = 0.84
        nt.links.new(sep.outputs["Blue"], zn.inputs["Value"])

        xl = nt.nodes.new("ShaderNodeMapRange")
        xl.clamp = True
        xl.inputs["From Min"].default_value = 0.43
        xl.inputs["From Max"].default_value = 0.45
        nt.links.new(sep.outputs["Red"], xl.inputs["Value"])

        xr = nt.nodes.new("ShaderNodeMapRange")
        xr.clamp = True
        xr.inputs["From Min"].default_value = 0.55
        xr.inputs["From Max"].default_value = 0.57
        xr.inputs["To Min"].default_value = 1.0
        xr.inputs["To Max"].default_value = 0.0
        nt.links.new(sep.outputs["Red"], xr.inputs["Value"])

        m1 = nt.nodes.new("ShaderNodeMath")
        m1.operation = "MULTIPLY"
        nt.links.new(xl.outputs["Result"], m1.inputs[0])
        nt.links.new(xr.outputs["Result"], m1.inputs[1])
        m2 = nt.nodes.new("ShaderNodeMath")
        m2.operation = "MULTIPLY"
        nt.links.new(m1.outputs["Value"], m2.inputs[0])
        nt.links.new(zn.outputs["Result"], m2.inputs[1])
        m3 = nt.nodes.new("ShaderNodeMath")
        m3.operation = "MULTIPLY"
        nt.links.new(m2.outputs["Value"], m3.inputs[0])
        nt.links.new(f_mask.outputs["Result"], m3.inputs[1])

        w_trim = make_shaded((0.92, 0.94, 0.97), "WhiteTrim")
        _, ft, ta, tb, tout = make_mix_rgba(nt, "MIX", 0.0)
        nt.links.new(m3.outputs["Value"], ft)
        nt.links.new(cur, ta)
        nt.links.new(w_trim, tb)
        cur = tout

    elif mode in JACKET_MODES:
        outer_rgb, inner_rgb = JACKET_MODES[mode]
        cur = make_shaded(outer_rgb, "FacultyJacket")
        f_mask = nt.nodes.new("ShaderNodeMapRange")
        f_mask.clamp = True
        f_mask.inputs["From Min"].default_value = 0.42
        f_mask.inputs["From Max"].default_value = 0.55
        f_mask.inputs["To Min"].default_value = 1.0
        f_mask.inputs["To Max"].default_value = 0.0
        nt.links.new(sep.outputs["Green"], f_mask.inputs["Value"])

        xl = nt.nodes.new("ShaderNodeMapRange")
        xl.clamp = True
        xl.inputs["From Min"].default_value = 0.39
        xl.inputs["From Max"].default_value = 0.42
        nt.links.new(sep.outputs["Red"], xl.inputs["Value"])

        xr = nt.nodes.new("ShaderNodeMapRange")
        xr.clamp = True
        xr.inputs["From Min"].default_value = 0.58
        xr.inputs["From Max"].default_value = 0.61
        xr.inputs["To Min"].default_value = 1.0
        xr.inputs["To Max"].default_value = 0.0
        nt.links.new(sep.outputs["Red"], xr.inputs["Value"])

        m1 = nt.nodes.new("ShaderNodeMath")
        m1.operation = "MULTIPLY"
        nt.links.new(xl.outputs["Result"], m1.inputs[0])
        nt.links.new(xr.outputs["Result"], m1.inputs[1])
        m2 = nt.nodes.new("ShaderNodeMath")
        m2.operation = "MULTIPLY"
        nt.links.new(m1.outputs["Value"], m2.inputs[0])
        nt.links.new(f_mask.outputs["Result"], m2.inputs[1])

        w_blouse = make_shaded(inner_rgb, "InnerShirt")
        _, fb, ba, bb, bout = make_mix_rgba(nt, "MIX", 0.0)
        nt.links.new(m2.outputs["Value"], fb)
        nt.links.new(cur, ba)
        nt.links.new(w_blouse, bb)
        cur = bout

    else:
        # Official UPHSD BSME Navy Polo + Diagonal Gold & White Sash + Yellow Sleeve Cuffs + Chest Emblem!
        cur = make_shaded((0.07, 0.11, 0.29), "UPHSDNavy")
        gold = make_shaded((0.97, 0.78, 0.12), "UPHSDGold")
        white = make_shaded((0.95, 0.97, 0.99), "UPHSDWhite")

        # Diagonal Sash across lower torso: u = (nz - 0.14) + 0.38 * (nx - 0.5)
        nxc = nt.nodes.new("ShaderNodeMath")
        nxc.operation = "SUBTRACT"
        nt.links.new(sep.outputs["Red"], nxc.inputs[0])
        nxc.inputs[1].default_value = 0.5

        nxs = nt.nodes.new("ShaderNodeMath")
        nxs.operation = "MULTIPLY"
        nt.links.new(nxc.outputs["Value"], nxs.inputs[0])
        nxs.inputs[1].default_value = 0.42

        nzo = nt.nodes.new("ShaderNodeMath")
        nzo.operation = "SUBTRACT"
        nt.links.new(sep.outputs["Blue"], nzo.inputs[0])
        nzo.inputs[1].default_value = 0.16

        su = nt.nodes.new("ShaderNodeMath")
        su.operation = "ADD"
        nt.links.new(nzo.outputs["Value"], su.inputs[0])
        nt.links.new(nxs.outputs["Value"], su.inputs[1])

        # White stripe 0.0..0.09, Gold stripe 0.09..0.18
        wl = nt.nodes.new("ShaderNodeMapRange")
        wl.clamp = True
        wl.inputs["From Min"].default_value = 0.00
        wl.inputs["From Max"].default_value = 0.02
        nt.links.new(su.outputs["Value"], wl.inputs["Value"])
        wh = nt.nodes.new("ShaderNodeMapRange")
        wh.clamp = True
        wh.inputs["From Min"].default_value = 0.085
        wh.inputs["From Max"].default_value = 0.105
        wh.inputs["To Min"].default_value = 1.0
        wh.inputs["To Max"].default_value = 0.0
        nt.links.new(su.outputs["Value"], wh.inputs["Value"])
        wm = nt.nodes.new("ShaderNodeMath")
        wm.operation = "MULTIPLY"
        nt.links.new(wl.outputs["Result"], wm.inputs[0])
        nt.links.new(wh.outputs["Result"], wm.inputs[1])

        gl = nt.nodes.new("ShaderNodeMapRange")
        gl.clamp = True
        gl.inputs["From Min"].default_value = 0.085
        gl.inputs["From Max"].default_value = 0.105
        nt.links.new(su.outputs["Value"], gl.inputs["Value"])
        gh = nt.nodes.new("ShaderNodeMapRange")
        gh.clamp = True
        gh.inputs["From Min"].default_value = 0.175
        gh.inputs["From Max"].default_value = 0.195
        gh.inputs["To Min"].default_value = 1.0
        gh.inputs["To Max"].default_value = 0.0
        nt.links.new(su.outputs["Value"], gh.inputs["Value"])
        gm = nt.nodes.new("ShaderNodeMath")
        gm.operation = "MULTIPLY"
        nt.links.new(gl.outputs["Result"], gm.inputs[0])
        nt.links.new(gh.outputs["Result"], gm.inputs[1])

        # Restrict sash to torso (0.20 < nx < 0.80)
        tl = nt.nodes.new("ShaderNodeMapRange")
        tl.clamp = True
        tl.inputs["From Min"].default_value = 0.20
        tl.inputs["From Max"].default_value = 0.24
        nt.links.new(sep.outputs["Red"], tl.inputs["Value"])
        tr = nt.nodes.new("ShaderNodeMapRange")
        tr.clamp = True
        tr.inputs["From Min"].default_value = 0.76
        tr.inputs["From Max"].default_value = 0.80
        tr.inputs["To Min"].default_value = 1.0
        tr.inputs["To Max"].default_value = 0.0
        nt.links.new(sep.outputs["Red"], tr.inputs["Value"])
        tbox = nt.nodes.new("ShaderNodeMath")
        tbox.operation = "MULTIPLY"
        nt.links.new(tl.outputs["Result"], tbox.inputs[0])
        nt.links.new(tr.outputs["Result"], tbox.inputs[1])

        w_t = nt.nodes.new("ShaderNodeMath")
        w_t.operation = "MULTIPLY"
        nt.links.new(wm.outputs["Value"], w_t.inputs[0])
        nt.links.new(tbox.outputs["Value"], w_t.inputs[1])

        g_t = nt.nodes.new("ShaderNodeMath")
        g_t.operation = "MULTIPLY"
        nt.links.new(gm.outputs["Value"], g_t.inputs[0])
        nt.links.new(tbox.outputs["Value"], g_t.inputs[1])

        # Yellow sleeve cuffs: outermost edges |nx - 0.5| > 0.39 (end tips of polo sleeves!)
        ax = nt.nodes.new("ShaderNodeMath")
        ax.operation = "ABSOLUTE"
        nt.links.new(nxc.outputs["Value"], ax.inputs[0])
        cuff_m = nt.nodes.new("ShaderNodeMapRange")
        cuff_m.clamp = True
        cuff_m.inputs["From Min"].default_value = 0.375
        cuff_m.inputs["From Max"].default_value = 0.405
        nt.links.new(ax.outputs["Value"], cuff_m.inputs["Value"])

        _, fw, wa, wb, wout = make_mix_rgba(nt, "MIX", 0.0)
        nt.links.new(w_t.outputs["Value"], fw)
        nt.links.new(cur, wa)
        nt.links.new(white, wb)

        _, fg, ga, gb, gout = make_mix_rgba(nt, "MIX", 0.0)
        nt.links.new(g_t.outputs["Value"], fg)
        nt.links.new(wout, ga)
        nt.links.new(gold, gb)

        _, fc, ca, cb, cout = make_mix_rgba(nt, "MIX", 0.0)
        nt.links.new(cuff_m.outputs["Result"], fc)
        nt.links.new(gout, ca)
        nt.links.new(gold, cb)
        cur = cout

        # Left-chest ME Gear Emblem projected cleanly onto front (ny < 0.5, nx ~ 0.62, nz ~ 0.64)
        front_m = nt.nodes.new("ShaderNodeMapRange")
        front_m.clamp = True
        front_m.inputs["From Min"].default_value = 0.42
        front_m.inputs["From Max"].default_value = 0.54
        front_m.inputs["To Min"].default_value = 1.0
        front_m.inputs["To Max"].default_value = 0.0
        nt.links.new(sep.outputs["Green"], front_m.inputs["Value"])

        uv_u = nt.nodes.new("ShaderNodeMapRange")
        uv_u.clamp = False
        uv_u.inputs["From Min"].default_value = 0.555
        uv_u.inputs["From Max"].default_value = 0.685
        uv_u.inputs["To Min"].default_value = 0.0
        uv_u.inputs["To Max"].default_value = 1.0
        nt.links.new(sep.outputs["Red"], uv_u.inputs["Value"])

        uv_v = nt.nodes.new("ShaderNodeMapRange")
        uv_v.clamp = False
        uv_v.inputs["From Min"].default_value = 0.555
        uv_v.inputs["From Max"].default_value = 0.705
        uv_v.inputs["To Min"].default_value = 0.0
        uv_v.inputs["To Max"].default_value = 1.0
        nt.links.new(sep.outputs["Blue"], uv_v.inputs["Value"])

        cxyz = nt.nodes.new("ShaderNodeCombineXYZ")
        nt.links.new(uv_u.outputs["Result"], cxyz.inputs["X"])
        nt.links.new(uv_v.outputs["Result"], cxyz.inputs["Y"])

        tem = nt.nodes.new("ShaderNodeTexImage")
        tem.image = emblem_img
        tem.extension = "CLIP"
        nt.links.new(cxyz.outputs["Vector"], tem.inputs["Vector"])

        em_f = nt.nodes.new("ShaderNodeMath")
        em_f.operation = "MULTIPLY"
        nt.links.new(tem.outputs["Alpha"], em_f.inputs[0])
        nt.links.new(front_m.outputs["Result"], em_f.inputs[1])

        _, fem, ema, emb, emout = make_mix_rgba(nt, "MIX", 0.0)
        nt.links.new(em_f.outputs["Value"], fem)
        nt.links.new(cur, ema)
        nt.links.new(tem.outputs["Color"], emb)
        cur = emout

    nt.links.new(cur, emit.inputs["Color"])

    bake_img = bpy.data.images.new(name=f"ShirtBaked_{spec_tag}", width=512, height=512, alpha=False)
    bnode = nt.nodes.new("ShaderNodeTexImage")
    bnode.image = bake_img
    bnode.select = True
    nt.nodes.active = bnode

    mesh.materials.clear()
    mesh.materials.append(mat)
    bpy.ops.object.select_all(action="DESELECT")
    shirt_obj.select_set(True)
    bpy.context.view_layer.objects.active = shirt_obj
    bpy.ops.object.bake(type="EMIT", use_clear=True, margin=6)

    shirt_path = os.path.join(SCRATCH_DIR, f"shirt_{spec_tag}.jpg")
    bpy.context.scene.render.image_settings.file_format = "JPEG"
    bpy.context.scene.render.image_settings.quality = 82
    bake_img.filepath_raw = shirt_path
    bake_img.file_format = "JPEG"
    bake_img.save()
    shirt_saved = bpy.data.images.load(shirt_path)

    # Replace bake shader with clean standard PBR Principled BSDF for glTF!
    pbr = bpy.data.materials.new(name=f"ShirtPBR_{spec_tag}")
    pbr.use_nodes = True
    pnt = pbr.node_tree
    bsdf = pnt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = 0.72
    bsdf.inputs["Metallic"].default_value = 0.03
    tn = pnt.nodes.new("ShaderNodeTexImage")
    tn.image = shirt_saved
    pnt.links.new(tn.outputs["Color"], bsdf.inputs["Base Color"])
    mesh.materials.clear()
    mesh.materials.append(pbr)


def apply_solid_cloth_pbr(obj, rgb, rough=0.72, spec_tag="cloth"):
    pbr = bpy.data.materials.new(name=f"PBR_{spec_tag}")
    pbr.use_nodes = True
    bsdf = pbr.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = 0.04
    obj.data.materials.clear()
    obj.data.materials.append(pbr)


def simplify_hair_material(hair_obj, tint_rgb=(0.055, 0.042, 0.036), spec_tag="char"):
    """Keep alpha cutout if hair uses PNG alpha, tint base color softly to preserve strand detail, save compact file."""
    for idx, m in enumerate(list(hair_obj.data.materials)):
        if not m or not m.use_nodes:
            continue
        diff_img = None
        for n in m.node_tree.nodes:
            if n.type == "TEX_IMAGE" and n.image and "norm" not in n.image.name.lower() and "spec" not in n.image.name.lower():
                diff_img = n.image
                break
        nm = bpy.data.materials.new(name=f"HairClean_{idx}")
        nm.use_nodes = True
        nt = nm.node_tree
        bsdf = nt.nodes.get("Principled BSDF")
        bsdf.inputs["Roughness"].default_value = 0.56
        bsdf.inputs["Metallic"].default_value = 0.04
        if diff_img:
            if diff_img.size[0] > 384 or diff_img.size[1] > 384:
                diff_img.scale(384, 384)
            ch = diff_img.channels
            px = list(diff_img.pixels[:])
            has_alpha = ch >= 4 and min(px[3::ch]) < 0.98
            vis_lum = [0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2] for i in range(0, len(px), ch) if (ch < 4 or px[i + 3] > 0.5)]
            mean_lum = (sum(vis_lum) / len(vis_lum)) if vis_lum else 0.5
            # Target natural hair luma (~0.11-0.14) keeping visible strand highlight variation
            target_lum = max(0.11, min(0.24, 0.299 * tint_rgb[0] + 0.587 * tint_rgb[1] + 0.114 * tint_rgb[2] + 0.07))
            scale_lum = target_lum / max(0.05, mean_lum)
            r_bias = tint_rgb[0] / max(0.02, (tint_rgb[0] + tint_rgb[1] + tint_rgb[2]) / 3.0)
            g_bias = tint_rgb[1] / max(0.02, (tint_rgb[0] + tint_rgb[1] + tint_rgb[2]) / 3.0)
            b_bias = tint_rgb[2] / max(0.02, (tint_rgb[0] + tint_rgb[1] + tint_rgb[2]) / 3.0)
            out_px = [1.0] * (diff_img.size[0] * diff_img.size[1] * 4)
            npix = diff_img.size[0] * diff_img.size[1]
            for pi in range(npix):
                si = pi * ch
                di = pi * 4
                lum = 0.299 * px[si] + 0.587 * px[si + 1] + 0.114 * px[si + 2]
                out_px[di] = max(0.0, min(1.0, lum * scale_lum * r_bias))
                out_px[di + 1] = max(0.0, min(1.0, lum * scale_lum * g_bias))
                out_px[di + 2] = max(0.0, min(1.0, lum * scale_lum * b_bias))
                out_px[di + 3] = px[si + 3] if ch >= 4 else 1.0
            baked_hair = bpy.data.images.new(name=f"HairBaked_{spec_tag}_{idx}", width=diff_img.size[0], height=diff_img.size[1], alpha=has_alpha)
            baked_hair.pixels.foreach_set(out_px)
            ext = "png" if has_alpha else "jpg"
            hpath = os.path.join(SCRATCH_DIR, f"hair_{spec_tag}_{idx}.{ext}")
            bpy.context.scene.render.image_settings.quality = 82
            baked_hair.filepath_raw = hpath
            baked_hair.file_format = "PNG" if has_alpha else "JPEG"
            baked_hair.save()
            hair_saved = bpy.data.images.load(hpath)
            ti = nt.nodes.new("ShaderNodeTexImage")
            ti.image = hair_saved
            nt.links.new(ti.outputs["Color"], bsdf.inputs["Base Color"])
            if has_alpha:
                nt.links.new(ti.outputs["Alpha"], bsdf.inputs["Alpha"])
                if hasattr(nm, "blend_method"):
                    nm.blend_method = "CLIP"
        else:
            bsdf.inputs["Base Color"].default_value = (*tint_rgb, 1.0)
        hair_obj.data.materials[idx] = nm


def simplify_skin_materials(basemesh, skin_tint=(1.0, 0.94, 0.89), spec_tag="char"):
    """Scale skin image to 512x512, apply skin tint directly, save JPEG and connect direct Base Color for glTF."""
    saved_by_src = {}
    for idx, m in enumerate(list(basemesh.data.materials)):
        if not m or not m.use_nodes:
            continue
        diff_img = None
        for n in m.node_tree.nodes:
            if n.type == "TEX_IMAGE" and n.image:
                diff_img = n.image
                break
        nm = bpy.data.materials.new(name=f"SkinClean_{idx}")
        nm.use_nodes = True
        nt = nm.node_tree
        bsdf = nt.nodes.get("Principled BSDF")
        bsdf.inputs["Roughness"].default_value = 0.68
        bsdf.inputs["Metallic"].default_value = 0.02
        if diff_img:
            if diff_img.name not in saved_by_src:
                if diff_img.size[0] > 512 or diff_img.size[1] > 512:
                    diff_img.scale(512, 512)
                ch = diff_img.channels
                w = diff_img.size[0]
                h = diff_img.size[1]
                px = list(diff_img.pixels[:])
                npix = w * h
                out_px = [1.0] * (npix * 4)
                tr, tg, tb = skin_tint
                for pi in range(npix):
                    si = pi * ch
                    di = pi * 4
                    u = (pi % w) / float(w)
                    v = (pi // w) / float(h)
                    r, g, b = px[si], px[si + 1], px[si + 2]
                    if u < 0.17 and 0.45 < v < 0.72 and r > 0.55 and g < 0.35 and b < 0.35:
                        out_px[di] = 0.24
                        out_px[di + 1] = 0.17
                        out_px[di + 2] = 0.15
                    else:
                        out_px[di] = max(0.0, min(1.0, r * tr))
                        out_px[di + 1] = max(0.0, min(1.0, g * tg))
                        out_px[di + 2] = max(0.0, min(1.0, b * tb))
                s_img = bpy.data.images.new(name=f"SkinBaked_{spec_tag}_{idx}", width=diff_img.size[0], height=diff_img.size[1], alpha=False)
                s_img.pixels.foreach_set(out_px)
                spath = os.path.join(SCRATCH_DIR, f"skin_{spec_tag}_{idx}.jpg")
                bpy.context.scene.render.image_settings.quality = 82
                s_img.filepath_raw = spath
                s_img.file_format = "JPEG"
                s_img.save()
                saved_by_src[diff_img.name] = bpy.data.images.load(spath)
            ti = nt.nodes.new("ShaderNodeTexImage")
            ti.image = saved_by_src[diff_img.name]
            nt.links.new(ti.outputs["Color"], bsdf.inputs["Base Color"])
        basemesh.data.materials[idx] = nm


def aim_bone_world(rig, bone_name, target_world_dir):
    pb = rig.pose.bones.get(bone_name)
    if not pb:
        return
    bpy.context.view_layer.update()
    m_world = rig.matrix_world @ pb.matrix
    # In Blender PoseBone local matrix, +Y axis points head -> tail!
    cur_dir = (m_world.to_3x3() @ Vector((0.0, 1.0, 0.0))).normalized()
    tgt = Vector(target_world_dir).normalized()
    rot_w = cur_dir.rotation_difference(tgt)
    new_r3 = rot_w.to_matrix() @ m_world.to_3x3()
    new_m4 = new_r3.to_4x4()
    new_m4.translation = m_world.translation
    pb.matrix = rig.matrix_world.inverted() @ new_m4
    bpy.context.view_layer.update()


def apply_pose_and_anim(rig, pose_kind):
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="POSE")
    for pb in rig.pose.bones:
        pb.rotation_mode = "QUATERNION"

    # Wearer faces -Y, Left is +X, Up is +Z
    if pose_kind == "wave":
        aim_bone_world(rig, "upperarm_l", (0.18, -0.04, -1.0))
        aim_bone_world(rig, "lowerarm_l", (0.06, -0.22, -1.0))
        aim_bone_world(rig, "upperarm_r", (-0.82, -0.30, -0.22))
        aim_bone_world(rig, "lowerarm_r", (-0.18, -0.38, 0.92))
    elif pose_kind == "present":
        aim_bone_world(rig, "upperarm_l", (0.18, -0.04, -1.0))
        aim_bone_world(rig, "lowerarm_l", (0.06, -0.22, -1.0))
        aim_bone_world(rig, "upperarm_r", (-0.35, -0.45, -0.82))
        aim_bone_world(rig, "lowerarm_r", (-0.10, -0.95, 0.16))
    elif pose_kind == "clipboard":
        aim_bone_world(rig, "upperarm_r", (-0.18, -0.04, -1.0))
        aim_bone_world(rig, "lowerarm_r", (-0.06, -0.22, -1.0))
        aim_bone_world(rig, "upperarm_l", (0.14, -0.32, -0.92))
        aim_bone_world(rig, "lowerarm_l", (-0.12, -0.95, 0.18))
    elif pose_kind == "crossed":
        aim_bone_world(rig, "upperarm_l", (0.20, -0.28, -0.94))
        aim_bone_world(rig, "lowerarm_l", (-0.88, -0.42, 0.12))
        aim_bone_world(rig, "upperarm_r", (-0.20, -0.28, -0.94))
        aim_bone_world(rig, "lowerarm_r", (0.88, -0.42, 0.18))
    else:
        aim_bone_world(rig, "upperarm_l", (0.18, -0.04, -1.0))
        aim_bone_world(rig, "lowerarm_l", (0.05, -0.22, -1.0))
        aim_bone_world(rig, "upperarm_r", (-0.18, -0.04, -1.0))
        aim_bone_world(rig, "lowerarm_r", (-0.05, -0.22, -1.0))

    # Build smooth 40-frame idle/breathing/wave loop
    bpy.context.scene.frame_start = 1
    bpy.context.scene.frame_end = 41
    anim_bones = [bn for bn in ("spine_01", "upperarm_l", "lowerarm_l", "upperarm_r", "lowerarm_r") if rig.pose.bones.get(bn)]

    def key_all(frame):
        for bn in anim_bones:
            rig.pose.bones[bn].keyframe_insert(data_path="rotation_quaternion", frame=frame)

    key_all(1)
    key_all(41)

    sp = rig.pose.bones.get("spine_01")
    la_r = rig.pose.bones.get("lowerarm_r")
    sp_q0 = sp.rotation_quaternion.copy() if sp else None
    lar_q0 = la_r.rotation_quaternion.copy() if la_r else None

    if sp:
        sp.rotation_quaternion = sp_q0 @ Quaternion(Euler((0.025, 0.0, 0.0), "XYZ"))
    if pose_kind == "wave" and la_r:
        la_r.rotation_quaternion = lar_q0 @ Quaternion(Euler((0.0, 0.0, 0.28), "XYZ"))
    key_all(21)

    if sp:
        sp.rotation_quaternion = sp_q0
    if pose_kind == "wave" and la_r:
        la_r.rotation_quaternion = lar_q0

    bpy.ops.object.mode_set(mode="OBJECT")


def build_person(spec, user_data, emblem_img, eye_img):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.engine = "CYCLES"
    bpy.context.scene.cycles.device = "CPU"
    bpy.context.scene.cycles.samples = 1
    bpy.context.scene.cycles.bake_type = "EMIT"
    bpy.context.scene.view_settings.view_transform = "Standard"

    LocationService = dyn("mpfb.services.locationservice", "LocationService")
    HumanService = dyn("mpfb.services.humanservice", "HumanService")
    TargetService = dyn("mpfb.services.targetservice", "TargetService")

    macro = TargetService.get_default_macro_info_dict()
    macro.update(spec["macro"])
    basemesh = HumanService.create_human(
        mask_helpers=True,
        detailed_helpers=True,
        extra_vertex_groups=True,
        feet_on_ground=True,
        scale=0.1,
        macro_detail_dict=macro,
    )

    # Apply distinct facial & head morph targets so no two faces look alike!
    for t_name, t_val in spec.get("face_targets", []):
        try:
            full_p = TargetService.target_full_path(t_name)
            if full_p and os.path.exists(full_p):
                TargetService.load_target(basemesh, full_p, weight=t_val)
        except Exception:
            pass
    TargetService.reapply_macro_details(basemesh)

    skin_path = os.path.join(user_data, spec["skin"])
    HumanService.set_character_skin(skin_path, basemesh, skin_type="MAKESKIN")
    rig = HumanService.add_builtin_rig(basemesh, "game_engine", import_weights=True)

    # Load shared images BEFORE building eyes and shirt!
    emblem_loaded = bpy.data.images.load(EMBLEM_PATH)
    eye_loaded = bpy.data.images.load(EYE_TEX_PATH)

    # 3D Anatomical Eyes at exact helper sockets
    add_anatomical_eyes(basemesh, rig, eye_loaded)

    # Dress character
    shirt_obj = HumanService.add_mhclo_asset(os.path.join(user_data, spec["shirt"]), basemesh, asset_type="Clothes", subdiv_levels=0, material_type="MAKESKIN")
    pants_obj = HumanService.add_mhclo_asset(os.path.join(user_data, spec["pants"]), basemesh, asset_type="Clothes", subdiv_levels=0, material_type="MAKESKIN")
    shoes_obj = HumanService.add_mhclo_asset(os.path.join(user_data, spec["shoes"]), basemesh, asset_type="Clothes", subdiv_levels=0, material_type="MAKESKIN")
    hair_obj = HumanService.add_mhclo_asset(os.path.join(user_data, spec["hair"]), basemesh, asset_type="Hair", subdiv_levels=0, material_type="MAKESKIN") if spec.get("hair") else None
    brows_obj = HumanService.add_mhclo_asset(os.path.join(user_data, spec["eyebrows"]), basemesh, asset_type="Eyebrows", subdiv_levels=0, material_type="MAKESKIN") if spec.get("eyebrows") else None
    lashes_obj = HumanService.add_mhclo_asset(os.path.join(user_data, spec["eyelashes"]), basemesh, asset_type="Eyelashes", subdiv_levels=0, material_type="MAKESKIN") if spec.get("eyelashes") else None

    # Clean & uniform-paint textures
    paint_uphsd_shirt(shirt_obj, emblem_loaded, mode=spec["uniform_mode"], spec_tag=spec["id"])
    apply_solid_cloth_pbr(pants_obj, spec["pants_rgb"], rough=0.78, spec_tag=f"{spec['id']}_pants")
    apply_solid_cloth_pbr(shoes_obj, spec["shoes_rgb"], rough=0.45, spec_tag=f"{spec['id']}_shoes")
    if hair_obj:
        simplify_hair_material(hair_obj, spec.get("hair_rgb", (0.045, 0.036, 0.030)), spec_tag=spec["id"])
    if brows_obj:
        simplify_hair_material(brows_obj, spec.get("brow_rgb", (0.032, 0.026, 0.024)), spec_tag=f"{spec['id']}_brows")
    if lashes_obj:
        simplify_hair_material(lashes_obj, (0.025, 0.022, 0.020), spec_tag=f"{spec['id']}_lashes")
    simplify_skin_materials(basemesh, spec.get("skin_tint", (1.0, 0.94, 0.89)), spec_tag=spec["id"])

    # Remove shape keys & apply Mask modifiers (deletes HelperGeometry & occluded torso/legs) + gentle decimate
    bpy.context.view_layer.update()
    total_verts = 0
    for obj in [o for o in [basemesh, shirt_obj, pants_obj, shoes_obj, hair_obj, brows_obj, lashes_obj] if o is not None]:
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        if obj.data.shape_keys and len(obj.data.shape_keys.key_blocks) > 0:
            bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
        for mod in list(obj.modifiers):
            if mod.type != "ARMATURE":
                bpy.ops.object.modifier_apply(modifier=mod.name)

        vc = len(obj.data.vertices)
        if obj not in (basemesh, brows_obj, lashes_obj) and vc > 7500:
            dec = obj.modifiers.new("MobileClean", "DECIMATE")
            dec.ratio = 7500.0 / float(vc)
            bpy.ops.object.modifier_apply(modifier=dec.name)
        for poly in obj.data.polygons:
            poly.use_smooth = True
        total_verts += len(obj.data.vertices)

    # Scale cleanly to target standing height & ground feet at Z=0
    bpy.context.view_layer.update()
    pts = [basemesh.matrix_world @ Vector(c) for c in basemesh.bound_box] + [shoes_obj.matrix_world @ Vector(c) for c in shoes_obj.bound_box]
    min_z = min(p.z for p in pts)
    max_z = max(p.z for p in pts)
    cur_h = max(0.5, max_z - min_z)
    scale_f = spec["target_height"] / cur_h
    rig.scale = (rig.scale.x * scale_f, rig.scale.y * scale_f, rig.scale.z * scale_f)
    bpy.context.view_layer.update()
    pts2 = [basemesh.matrix_world @ Vector(c) for c in basemesh.bound_box] + [shoes_obj.matrix_world @ Vector(c) for c in shoes_obj.bound_box]
    min_z2 = min(p.z for p in pts2)
    rig.location.z -= min_z2
    bpy.context.view_layer.update()

    # Pose & animate smoothly
    apply_pose_and_anim(rig, spec["pose"])

    out_glb = os.path.join(PEOPLE_DIR, spec["file"])
    bpy.ops.export_scene.gltf(
        filepath=out_glb,
        export_format="GLB",
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_jpeg_quality=82,
        export_skins=True,
        export_animations=True,
        export_yup=True,
    )

    if spec["id"] in {"gabbielle", "lance", "ej", "james", "john", "delacruz", "deguia", "hermano", "herbosa"}:
        cam_d = bpy.data.cameras.new("VerifyCam")
        cam_o = bpy.data.objects.new("VerifyCam", cam_d)
        bpy.context.scene.collection.objects.link(cam_o)
        hz = spec["target_height"] - 0.14
        cam_o.location = Vector((0.0, -0.55, hz + 0.02))
        direction = Vector((0.0, -0.05, hz - 0.02)) - cam_o.location
        cam_o.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
        bpy.context.scene.camera = cam_o
        light_d = bpy.data.lights.new("VerifySun", type="SUN")
        light_d.energy = 3.2
        light_o = bpy.data.objects.new("VerifySun", light_d)
        bpy.context.scene.collection.objects.link(light_o)
        light_o.rotation_euler = Euler((0.9, 0.2, 0.4), "XYZ")
        bpy.context.scene.cycles.samples = 12
        bpy.context.scene.render.resolution_x = 320
        bpy.context.scene.render.resolution_y = 320
        bpy.context.scene.render.image_settings.file_format = "PNG"
        bpy.context.scene.render.filepath = os.path.join(SCRATCH_DIR, f"verify_{spec['id']}.png")
        bpy.ops.render.render(write_still=True)

    return {
        "file": spec["file"],
        "verts": total_verts,
        "kb": round(os.path.getsize(out_glb) / 1024.0, 1),
        "height_m": round(spec["target_height"], 2),
        "hair": os.path.basename(spec["hair"]) if spec.get("hair") else "buzzed_scalp",
    }


PEOPLE_SPECS = [
    {
        "id": "sena",
        "file": "char_sena.glb",
        "target_height": 1.74,
        "pose": "wave",
        "uniform_mode": "faculty_sena",
        "macro": {"gender": 1.0, "age": 0.60, "muscle": 0.56, "weight": 0.52, "proportions": 0.5, "height": 0.55, "race": {"asian": 0.84, "caucasian": 0.12, "african": 0.04}},
        "face_targets": [("head/head-angle-in", 0.35), ("nose/nose-flaring-incr", 0.25), ("chin/chin-bones-incr", 0.35), ("mouth/mouth-angles-up", 0.3)],
        "skin": r"skins\onlytheghosts_middle_aged_eurasian_female\onlytheghosts_middle_aged_eurasian_female.mhmat",
        "skin_tint": (0.98, 0.89, 0.81),
        "shirt": r"clothes\namuhekam_male_polo_shirt\namuhekam_male_polo_shirt.mhclo",
        "pants": r"clothes\toigo_wool_pants\toigo_wool_pants.mhclo",
        "pants_rgb": (0.09, 0.11, 0.15),
        "shoes": r"clothes\toigo_ankle_boots_male\toigo_ankle_boots_male.mhclo",
        "shoes_rgb": (0.07, 0.07, 0.08),
        "hair": r"hair\cortu_short_messy_hair\cortu_short_messy_hair.mhclo",
        "hair_rgb": (0.04, 0.035, 0.032),
    },
    {
        "id": "amparo",
        "file": "char_amparo.glb",
        "target_height": 1.63,
        "pose": "present",
        "uniform_mode": "faculty_amparo",
        "macro": {"gender": 0.0, "age": 0.58, "muscle": 0.38, "weight": 0.44, "proportions": 0.5, "height": 0.48, "cupsize": 0.48, "race": {"asian": 0.85, "caucasian": 0.12, "african": 0.03}},
        "face_targets": [("head/head-diamond", 0.35), ("cheek/l-cheek-bones-incr", 0.35), ("mouth/mouth-angles-up", 0.35), ("nose/nose-curve-concave", 0.25)],
        "skin": r"skins\onlytheghosts_young_eurasian_female\onlytheghosts_young_eurasian_female.mhmat",
        "skin_tint": (1.0, 0.94, 0.89),
        "shirt": r"clothes\namuhekam_male_polo_shirt\namuhekam_male_polo_shirt.mhclo",
        "pants": r"clothes\toigo_wool_pants\toigo_wool_pants.mhclo",
        "pants_rgb": (0.11, 0.13, 0.18),
        "shoes": r"clothes\toigo_ankle_boots_female\toigo_ankle_boots_female.mhclo",
        "shoes_rgb": (0.06, 0.06, 0.07),
        "hair": r"hair\toigo_blunt_bob\toigo_blunt_bob.mhclo",
        "hair_rgb": (0.04, 0.032, 0.028),
    },
    {
        "id": "ephraim",
        "file": "char_ephraim.glb",
        "target_height": 1.77,
        "pose": "crossed",
        "uniform_mode": "officer",
        "macro": {"gender": 1.0, "age": 0.48, "muscle": 0.72, "weight": 0.62, "proportions": 0.5, "height": 0.64, "race": {"asian": 0.84, "caucasian": 0.12, "african": 0.04}},
        "face_targets": [("chin/chin-bones-incr", 0.50), ("chin/chin-height-incr", 0.25), ("head/head-angle-in", 0.25), ("eyebrows/eyebrows-trans-down", 0.30), ("mouth/mouth-angles-up", 0.35)],
        "skin": r"skins\onlytheghosts_young_eurasian_female\onlytheghosts_young_eurasian_female.mhmat",
        "skin_tint": (0.98, 0.93, 0.88),
        "shirt": r"clothes\namuhekam_male_polo_shirt\namuhekam_male_polo_shirt.mhclo",
        "pants": r"clothes\toigo_wool_pants\toigo_wool_pants.mhclo",
        "pants_rgb": (0.08, 0.10, 0.14),
        "shoes": r"clothes\toigo_mj_cloth_shoes\toigo_mj_cloth_shoes.mhclo",
        "shoes_rgb": (0.09, 0.10, 0.12),
        "hair": r"hair\culturalibre_hair_02\culturalibre_hair_02.mhclo",
        "hair_rgb": (0.032, 0.030, 0.028),
    },
    {
        "id": "dmd",
        "file": "char_dmd.glb",
        "target_height": 1.75,
        "pose": "relaxed",
        "uniform_mode": "officer",
        "macro": {"gender": 1.0, "age": 0.44, "muscle": 0.64, "weight": 0.45, "proportions": 0.5, "height": 0.60, "race": {"asian": 0.80, "caucasian": 0.16, "african": 0.04}},
        "face_targets": [("head/head-fat-decr", 0.35), ("chin/chin-bones-incr", 0.45), ("chin/chin-jaw-drop-decr", 0.25), ("mouth/mouth-angles-up", 0.35)],
        "skin": r"skins\onlytheghosts_young_eurasian_female\onlytheghosts_young_eurasian_female.mhmat",
        "skin_tint": (1.0, 0.96, 0.92),
        "shirt": r"clothes\namuhekam_male_polo_shirt\namuhekam_male_polo_shirt.mhclo",
        "pants": r"clothes\toigo_wool_pants\toigo_wool_pants.mhclo",
        "pants_rgb": (0.10, 0.12, 0.16),
        "shoes": r"clothes\toigo_ankle_boots_male\toigo_ankle_boots_male.mhclo",
        "shoes_rgb": (0.07, 0.07, 0.08),
        "hair": r"hair\culturalibre_hair_05\culturalibre_hair_05.mhclo",
        "hair_rgb": (0.032, 0.030, 0.028),
    },
    {
        "id": "ryu",
        "file": "char_ryu.glb",
        "target_height": 1.72,
        "pose": "clipboard",
        "uniform_mode": "officer",
        "macro": {"gender": 1.0, "age": 0.36, "muscle": 0.48, "weight": 0.40, "proportions": 0.50, "height": 0.52, "race": {"asian": 0.88, "caucasian": 0.10, "african": 0.02}},
        "face_targets": [("head/head-fat-decr", 0.4), ("chin/chin-height-incr", 0.35), ("nose/nose-compression-compress", 0.25), ("eyebrows/eyebrows-angle-up", 0.2)],
        "skin": r"skins\onlytheghosts_young_eurasian_female\onlytheghosts_young_eurasian_female.mhmat",
        "skin_tint": (0.99, 0.93, 0.87),
        "shirt": r"clothes\namuhekam_male_polo_shirt\namuhekam_male_polo_shirt.mhclo",
        "pants": r"clothes\toigo_wool_pants\toigo_wool_pants.mhclo",
        "pants_rgb": (0.14, 0.24, 0.42),
        "shoes": r"clothes\toigo_mj_cloth_shoes\toigo_mj_cloth_shoes.mhclo",
        "shoes_rgb": (0.14, 0.15, 0.18),
        "hair": r"hair\culturalibre_hair_05\culturalibre_hair_05.mhclo",
        "hair_rgb": (0.035, 0.032, 0.03),
    },
    {
        "id": "vanna",
        "file": "char_vanna.glb",
        "target_height": 1.60,
        "pose": "wave",
        "uniform_mode": "officer",
        "macro": {"gender": 0.0, "age": 0.35, "muscle": 0.36, "weight": 0.42, "proportions": 0.5, "height": 0.42, "cupsize": 0.45, "race": {"asian": 0.86, "caucasian": 0.11, "african": 0.03}},
        "face_targets": [("head/head-age-decr", 0.25), ("cheek/l-cheek-volume-incr", 0.35), ("mouth/mouth-angles-up", 0.45), ("eyes/l-eye-corner1-up", 0.25)],
        "skin": r"skins\onlytheghosts_young_eurasian_female\onlytheghosts_young_eurasian_female.mhmat",
        "skin_tint": (1.0, 0.94, 0.89),
        "shirt": r"clothes\namuhekam_male_polo_shirt\namuhekam_male_polo_shirt.mhclo",
        "pants": r"clothes\toigo_wool_pants\toigo_wool_pants.mhclo",
        "pants_rgb": (0.20, 0.34, 0.56),
        "shoes": r"clothes\toigo_mj_cloth_shoes\toigo_mj_cloth_shoes.mhclo",
        "shoes_rgb": (0.78, 0.80, 0.84),
        "hair": r"hair\toigo_inverted_bob\toigo_inverted_bob.mhclo",
        "hair_rgb": (0.048, 0.036, 0.030),
    },
    {
        "id": "gabbielle",
        "file": "char_gabbielle.glb",
        "target_height": 1.62,
        "pose": "present",
        "uniform_mode": "officer",
        "macro": {"gender": 0.0, "age": 0.34, "muscle": 0.36, "weight": 0.40, "proportions": 0.50, "height": 0.46, "cupsize": 0.46, "race": {"asian": 0.88, "caucasian": 0.10, "african": 0.02}},
        "face_targets": [
            ("head/head-oval", 0.42),
            ("cheek/l-cheek-volume-incr", 0.48),
            ("cheek/r-cheek-volume-incr", 0.48),
            ("mouth/mouth-angles-up", 0.85),
            ("mouth/mouth-scale-horiz-incr", 0.25),
            ("nose/nose-curve-concave", 0.25),
            ("nose/nose-scale-vert-decr", 0.15),
            ("eyes/l-eye-corner1-up", 0.30),
            ("eyes/r-eye-corner1-up", 0.30),
            ("chin/chin-cleft-decr", 0.35),
            ("chin/chin-width-decr", 0.22),
        ],
        "skin": r"skins\onlytheghosts_young_eurasian_female\onlytheghosts_young_eurasian_female.mhmat",
        "skin_tint": (0.99, 0.93, 0.87),
        "shirt": r"clothes\namuhekam_male_polo_shirt\namuhekam_male_polo_shirt.mhclo",
        "pants": r"clothes\toigo_wool_pants\toigo_wool_pants.mhclo",
        "pants_rgb": (0.09, 0.11, 0.16),
        "shoes": r"clothes\toigo_ankle_boots_female\toigo_ankle_boots_female.mhclo",
        "shoes_rgb": (0.07, 0.07, 0.08),
        "hair": r"hair\toigo_curled_under_bob\toigo_curled_under_bob.mhclo",
        "hair_rgb": (0.025, 0.022, 0.021),
        "eyebrows": r"eyebrows\mindfront_eyebrows_01\mindfront_eyebrows_01.mhclo",
        "brow_rgb": (0.016, 0.013, 0.012),
        "eyelashes": r"eyelashes\mindfront_eyelashes_02\mindfront_eyelashes_02.mhclo",
    },
    {
        "id": "prince",
        "file": "char_prince.glb",
        "target_height": 1.73,
        "pose": "wave",
        "uniform_mode": "officer",
        "macro": {"gender": 1.0, "age": 0.44, "muscle": 0.56, "weight": 0.58, "proportions": 0.5, "height": 0.56, "race": {"asian": 0.85, "caucasian": 0.11, "african": 0.04}},
        "face_targets": [("head/head-fat-decr", -0.2), ("cheek/l-cheek-bones-incr", 0.35), ("mouth/mouth-angles-up", 0.45), ("nose/nose-flaring-incr", 0.2)],
        "skin": r"skins\onlytheghosts_young_eurasian_female\onlytheghosts_young_eurasian_female.mhmat",
        "skin_tint": (1.0, 0.95, 0.91),
        "shirt": r"clothes\namuhekam_male_polo_shirt\namuhekam_male_polo_shirt.mhclo",
        "pants": r"clothes\toigo_wool_pants\toigo_wool_pants.mhclo",
        "pants_rgb": (0.08, 0.10, 0.14),
        "shoes": r"clothes\toigo_mj_cloth_shoes\toigo_mj_cloth_shoes.mhclo",
        "shoes_rgb": (0.10, 0.11, 0.13),
        "hair": r"hair\culturalibre_hair_06\culturalibre_hair_06.mhclo",
        "hair_rgb": (0.032, 0.030, 0.028),
    },
    {
        "id": "lance",
        "file": "char_lance.glb",
        "target_height": 1.74,
        "pose": "crossed",
        "uniform_mode": "officer",
        "macro": {"gender": 1.0, "age": 0.44, "muscle": 0.62, "weight": 0.50, "proportions": 0.5, "height": 0.56, "race": {"asian": 0.86, "caucasian": 0.10, "african": 0.04}},
        "face_targets": [("cheek/l-cheek-bones-incr", 0.35), ("chin/chin-bones-incr", 0.35), ("mouth/mouth-angles-up", 0.45), ("eyebrows/eyebrows-trans-down", 0.25)],
        "skin": r"skins\onlytheghosts_young_eurasian_female\onlytheghosts_young_eurasian_female.mhmat",
        "skin_tint": (0.96, 0.89, 0.82),
        "shirt": r"clothes\namuhekam_male_polo_shirt\namuhekam_male_polo_shirt.mhclo",
        "pants": r"clothes\toigo_wool_pants\toigo_wool_pants.mhclo",
        "pants_rgb": (0.09, 0.11, 0.15),
        "shoes": r"clothes\toigo_mj_cloth_shoes\toigo_mj_cloth_shoes.mhclo",
        "shoes_rgb": (0.10, 0.11, 0.13),
        "hair": r"hair\culturalibre_hair_05\culturalibre_hair_05.mhclo",
        "hair_rgb": (0.032, 0.030, 0.028),
    },
    {
        "id": "ej",
        "file": "char_ej.glb",
        "target_height": 1.71,
        "pose": "crossed",
        "uniform_mode": "officer",
        "macro": {"gender": 1.0, "age": 0.42, "muscle": 0.58, "weight": 0.54, "proportions": 0.5, "height": 0.52, "race": {"asian": 0.86, "caucasian": 0.11, "african": 0.03}},
        "face_targets": [("cheek/l-cheek-volume-incr", 0.25), ("chin/chin-height-decr", 0.20), ("mouth/mouth-angles-up", 0.40), ("nose/nose-flaring-incr", 0.20)],
        "skin": r"skins\onlytheghosts_young_eurasian_female\onlytheghosts_young_eurasian_female.mhmat",
        "skin_tint": (0.99, 0.94, 0.89),
        "shirt": r"clothes\namuhekam_male_polo_shirt\namuhekam_male_polo_shirt.mhclo",
        "pants": r"clothes\toigo_wool_pants\toigo_wool_pants.mhclo",
        "pants_rgb": (0.10, 0.12, 0.16),
        "shoes": r"clothes\toigo_mj_cloth_shoes\toigo_mj_cloth_shoes.mhclo",
        "shoes_rgb": (0.12, 0.13, 0.15),
        "hair": r"hair\culturalibre_hair_06\culturalibre_hair_06.mhclo",
        "hair_rgb": (0.032, 0.030, 0.028),
    },
    {
        "id": "james",
        "file": "char_james.glb",
        "target_height": 1.76,
        "pose": "clipboard",
        "uniform_mode": "officer",
        "macro": {"gender": 1.0, "age": 0.46, "muscle": 0.54, "weight": 0.42, "proportions": 0.5, "height": 0.58, "race": {"asian": 0.85, "caucasian": 0.13, "african": 0.02}},
        "face_targets": [("head/head-fat-decr", 0.40), ("chin/chin-bones-incr", 0.40), ("chin/chin-height-incr", 0.25), ("mouth/mouth-angles-up", 0.35)],
        "skin": r"skins\onlytheghosts_young_eurasian_female\onlytheghosts_young_eurasian_female.mhmat",
        "skin_tint": (1.0, 0.96, 0.93),
        "shirt": r"clothes\namuhekam_male_polo_shirt\namuhekam_male_polo_shirt.mhclo",
        "pants": r"clothes\toigo_wool_pants\toigo_wool_pants.mhclo",
        "pants_rgb": (0.08, 0.10, 0.14),
        "shoes": r"clothes\toigo_ankle_boots_male\toigo_ankle_boots_male.mhclo",
        "shoes_rgb": (0.07, 0.07, 0.08),
        "hair": r"hair\culturalibre_hair_02\culturalibre_hair_02.mhclo",
        "hair_rgb": (0.032, 0.030, 0.028),
    },
    {
        "id": "john",
        "file": "char_john.glb",
        "target_height": 1.70,
        "pose": "wave",
        "uniform_mode": "officer",
        "macro": {"gender": 1.0, "age": 0.42, "muscle": 0.52, "weight": 0.46, "proportions": 0.5, "height": 0.50, "race": {"asian": 0.88, "caucasian": 0.09, "african": 0.03}},
        "face_targets": [("chin/chin-jaw-drop-decr", 0.20), ("eyebrows/eyebrows-trans-down", 0.30), ("nose/nose-flaring-incr", 0.25), ("mouth/mouth-angles-up", 0.30)],
        "skin": r"skins\onlytheghosts_young_eurasian_female\onlytheghosts_young_eurasian_female.mhmat",
        "skin_tint": (0.98, 0.92, 0.86),
        "shirt": r"clothes\namuhekam_male_polo_shirt\namuhekam_male_polo_shirt.mhclo",
        "pants": r"clothes\toigo_wool_pants\toigo_wool_pants.mhclo",
        "pants_rgb": (0.11, 0.13, 0.17),
        "shoes": r"clothes\toigo_mj_cloth_shoes\toigo_mj_cloth_shoes.mhclo",
        "shoes_rgb": (0.09, 0.10, 0.12),
        "hair": r"hair\cortu_short_messy_hair\cortu_short_messy_hair.mhclo",
        "hair_rgb": (0.032, 0.030, 0.028),
    },
    {
        "id": "delacruz",
        "file": "char_delacruz.glb",
        "target_height": 1.73,
        "pose": "present",
        "uniform_mode": "faculty_khaki",
        "macro": {"gender": 1.0, "age": 0.56, "muscle": 0.58, "weight": 0.58, "proportions": 0.5, "height": 0.54, "race": {"asian": 0.85, "caucasian": 0.11, "african": 0.04}},
        "face_targets": [("head/head-fat-decr", -0.15), ("cheek/l-cheek-volume-incr", 0.30), ("mouth/mouth-angles-up", 0.45), ("chin/chin-bones-incr", 0.25)],
        "skin": r"skins\onlytheghosts_middle_aged_eurasian_female\onlytheghosts_middle_aged_eurasian_female.mhmat",
        "skin_tint": (0.99, 0.93, 0.88),
        "shirt": r"clothes\namuhekam_male_polo_shirt\namuhekam_male_polo_shirt.mhclo",
        "pants": r"clothes\toigo_wool_pants\toigo_wool_pants.mhclo",
        "pants_rgb": (0.14, 0.15, 0.19),
        "shoes": r"clothes\toigo_ankle_boots_male\toigo_ankle_boots_male.mhclo",
        "shoes_rgb": (0.10, 0.07, 0.05),
        "hair": r"hair\culturalibre_hair_02\culturalibre_hair_02.mhclo",
        "hair_rgb": (0.035, 0.032, 0.030),
    },
    {
        "id": "deguia",
        "file": "char_deguia.glb",
        "target_height": 1.74,
        "pose": "relaxed",
        "uniform_mode": "faculty_navy",
        "macro": {"gender": 1.0, "age": 0.50, "muscle": 0.60, "weight": 0.52, "proportions": 0.5, "height": 0.55, "race": {"asian": 0.86, "caucasian": 0.10, "african": 0.04}},
        "face_targets": [("chin/chin-bones-incr", 0.40), ("head/head-angle-in", 0.25), ("eyebrows/eyebrows-trans-down", 0.25), ("mouth/mouth-angles-up", 0.25)],
        "skin": r"skins\onlytheghosts_young_eurasian_female\onlytheghosts_young_eurasian_female.mhmat",
        "skin_tint": (0.98, 0.91, 0.85),
        "shirt": r"clothes\namuhekam_male_polo_shirt\namuhekam_male_polo_shirt.mhclo",
        "pants": r"clothes\toigo_wool_pants\toigo_wool_pants.mhclo",
        "pants_rgb": (0.07, 0.08, 0.11),
        "shoes": r"clothes\toigo_ankle_boots_male\toigo_ankle_boots_male.mhclo",
        "shoes_rgb": (0.05, 0.05, 0.06),
        "hair": r"hair\culturalibre_hair_05\culturalibre_hair_05.mhclo",
        "hair_rgb": (0.032, 0.030, 0.028),
    },
    {
        "id": "hermano",
        "file": "char_hermano.glb",
        "target_height": 1.75,
        "pose": "clipboard",
        "uniform_mode": "faculty_blue",
        "macro": {"gender": 1.0, "age": 0.72, "muscle": 0.52, "weight": 0.58, "proportions": 0.5, "height": 0.56, "race": {"asian": 0.86, "caucasian": 0.11, "african": 0.03}},
        "face_targets": [("head/head-age-incr", 0.35), ("chin/chin-bones-incr", 0.30), ("eyebrows/eyebrows-angle-up", 0.20), ("cheek/l-cheek-bones-incr", 0.25)],
        "skin": r"skins\onlytheghosts_middle_aged_eurasian_female\onlytheghosts_middle_aged_eurasian_female.mhmat",
        "skin_tint": (1.0, 0.95, 0.91),
        "shirt": r"clothes\namuhekam_male_polo_shirt\namuhekam_male_polo_shirt.mhclo",
        "pants": r"clothes\toigo_wool_pants\toigo_wool_pants.mhclo",
        "pants_rgb": (0.10, 0.12, 0.16),
        "shoes": r"clothes\toigo_ankle_boots_male\toigo_ankle_boots_male.mhclo",
        "shoes_rgb": (0.07, 0.07, 0.08),
        "hair": None,
        "hair_rgb": (0.08, 0.08, 0.09),
    },
    {
        "id": "herbosa",
        "file": "char_herbosa.glb",
        "target_height": 1.74,
        "pose": "wave",
        "uniform_mode": "faculty_charcoal",
        "macro": {"gender": 1.0, "age": 0.56, "muscle": 0.56, "weight": 0.60, "proportions": 0.5, "height": 0.55, "race": {"asian": 0.86, "caucasian": 0.10, "african": 0.04}},
        "face_targets": [("head/head-fat-decr", -0.20), ("cheek/l-cheek-volume-incr", 0.35), ("mouth/mouth-angles-up", 0.40), ("chin/chin-height-incr", 0.20)],
        "skin": r"skins\onlytheghosts_middle_aged_eurasian_female\onlytheghosts_middle_aged_eurasian_female.mhmat",
        "skin_tint": (0.98, 0.91, 0.85),
        "shirt": r"clothes\namuhekam_male_polo_shirt\namuhekam_male_polo_shirt.mhclo",
        "pants": r"clothes\toigo_wool_pants\toigo_wool_pants.mhclo",
        "pants_rgb": (0.08, 0.09, 0.12),
        "shoes": r"clothes\toigo_ankle_boots_male\toigo_ankle_boots_male.mhclo",
        "shoes_rgb": (0.06, 0.06, 0.07),
        "hair": r"hair\culturalibre_hair_06\culturalibre_hair_06.mhclo",
        "hair_rgb": (0.032, 0.030, 0.028),
    },
]


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ensure_emblem_png(EMBLEM_PATH, 256)
    ensure_eye_texture(EYE_TEX_PATH, 128)
    LocationService = dyn("mpfb.services.locationservice", "LocationService")
    user_data = LocationService.get_user_data()

    only_ids = None
    if "--" in sys.argv:
        args = sys.argv[sys.argv.index("--") + 1 :]
        if "--only" in args:
            idx = args.index("--only")
            if idx + 1 < len(args):
                only_ids = {s.strip() for s in args[idx + 1].split(",") if s.strip()}

    specs = [s for s in PEOPLE_SPECS if (only_ids is None or s["id"] in only_ids)]

    existing_map = {}
    if only_ids is not None and os.path.exists(REPORT_PATH):
        try:
            with open(REPORT_PATH, "r", encoding="utf-8") as f:
                old_rep = json.load(f)
                for p in old_rep.get("people", []):
                    existing_map[p["file"]] = p
        except Exception:
            pass

    errors = []
    for spec in specs:
        try:
            info = build_person(spec, user_data, EMBLEM_PATH, EYE_TEX_PATH)
            existing_map[spec["file"]] = info
        except Exception as exc:
            errors.append({"file": spec["file"], "error": str(exc), "trace": traceback.format_exc()})

    ordered_people = [existing_map[s["file"]] for s in PEOPLE_SPECS if s["file"] in existing_map]
    rep = {"people": ordered_people, "errors": errors}
    with open(REPORT_PATH, "w", encoding="utf-8") as f:
        json.dump(rep, f, indent=2)


if __name__ == "__main__":
    main()
