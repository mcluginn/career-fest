import json
import math
import os
import traceback
import bpy
from mathutils import Vector

ASSETS_DIR = r"c:\Users\My PC\Documents\Physics lab\me-career-fest\assets\blender"
UNIFORMS_DIR = os.path.join(ASSETS_DIR, "uniforms")
EMBLEM_PATH = r"C:\Users\My PC\.gemini\antigravity\brain\35c60a8d-81db-4370-b361-381719ad5d57\scratch\uphsd_me_emblem.png"
REPORT_PATH = os.path.join(UNIFORMS_DIR, "uniforms_bake_report.json")

os.makedirs(UNIFORMS_DIR, exist_ok=True)


def generate_emblem_png(path, size=256):
    """Create a crisp 256x256 white-badge + navy-gear UPHSD ME chest emblem PNG."""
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
                continue  # transparent outer
            col = white
            ang = math.atan2(dy, dx)
            # Gear teeth outer ring
            tooth = 0.065 if math.cos(ang * 14.0) > 0.15 else 0.0
            if 0.62 <= r <= (0.81 + tooth):
                col = navy
            elif 0.50 <= r < 0.56:
                col = navy
            elif r < 0.45:
                # Crossed ME calipers / compass X + gold gear center dot
                if r < 0.13:
                    col = gold
                elif abs(dx - dy) < 0.065 or abs(dx + dy) < 0.065:
                    col = navy
            buf[idx] = col[0]
            buf[idx + 1] = col[1]
            buf[idx + 2] = col[2]
            buf[idx + 3] = col[3]

    img.pixels.foreach_set(buf)
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    return img


def setup_zone_attributes(mesh_obj, arm_obj):
    """Compute bone-weight masks + normalized body coordinates per vertex."""
    mesh = mesh_obj.data
    vgroups = {vg.index: vg.name.lower() for vg in mesh_obj.vertex_groups}

    shirt_keys = ("spine_01", "spine_02", "spine_03", "shoulder", "upperarm", "lowerarm")
    pants_keys = ("hip", "upperleg", "lowerleg")
    skin_keys = ("head", "eye", "jaw", "mouth", "eyebrow", "eyelid", "hand", "thumb", "index", "middle", "ring", "pinky", "foot", "ball")

    # Find wrist/ankle/head bone positions in mesh local space for cuff & pose coords
    inv_m = mesh_obj.matrix_world.inverted()
    bones = arm_obj.data.bones if arm_obj else {}
    hand_pts = []
    elbow_pts = []
    shoulder_z = []
    waist_z = 0.95
    chin_z = 1.48
    min_co = Vector((1e9, 1e9, 1e9))
    max_co = Vector((-1e9, -1e9, -1e9))

    for v in mesh.vertices:
        wp = mesh_obj.matrix_world @ v.co
        min_co.x = min(min_co.x, wp.x)
        min_co.y = min(min_co.y, wp.y)
        min_co.z = min(min_co.z, wp.z)
        max_co.x = max(max_co.x, wp.x)
        max_co.y = max(max_co.y, wp.y)
        max_co.z = max(max_co.z, wp.z)

    height = max(0.1, max_co.z - min_co.z)
    span_x = max(0.1, max_co.x - min_co.x)
    span_y = max(0.1, max_co.y - min_co.y)

    hand_l_pos = None
    hand_r_pos = None
    neck_pos = None
    foot_fwd_y = 0.0
    for b in bones:
        bn = b.name.lower()
        wp_head = arm_obj.matrix_world @ b.head_local
        wp_tail = arm_obj.matrix_world @ b.tail_local
        if bn.endswith("hand_l"):
            hand_l_pos = wp_head
            hand_pts.append(wp_head)
        elif bn.endswith("hand_r"):
            hand_r_pos = wp_head
            hand_pts.append(wp_head)
        elif bn.endswith("lowerarm_l") or bn.endswith("lowerarm_r"):
            elbow_pts.append(wp_head)
        elif bn.endswith("shoulder_l") or bn.endswith("shoulder_r"):
            shoulder_z.append(wp_head.z)
        elif bn.endswith("spine_01"):
            waist_z = wp_head.z
        elif bn == "neck":
            neck_pos = wp_head
            chin_z = wp_head.z + 0.035
        elif bn.endswith("ball_l") or bn.endswith("ball_r"):
            foot_fwd_y += wp_head.y - wp_tail.y
        elif bn.endswith("foot_l") or bn.endswith("foot_r"):
            foot_fwd_y -= wp_head.y

    # Determine facing sign along world Y via toes/head (Renderpeople face -Y in Blender Z-up!)
    front_sign = -1.0
    for b in bones:
        bn = b.name.lower()
        if bn.endswith("ball_l"):
            bh = (arm_obj.matrix_world @ b.head_local).y
            fh = 0.0
            for b2 in bones:
                if b2.name.lower().endswith("foot_l"):
                    fh = (arm_obj.matrix_world @ b2.head_local).y
            front_sign = 1.0 if (bh - fh) >= 0 else -1.0
            break

    left_x_sign = 1.0
    if hand_l_pos and hand_r_pos:
        left_x_sign = 1.0 if hand_l_pos.x > hand_r_pos.x else -1.0

    for attr_name in ("zone_mask", "pose_norm"):
        if attr_name in mesh.color_attributes:
            mesh.color_attributes.remove(mesh.color_attributes[attr_name])

    attr_zone = mesh.color_attributes.new(name="zone_mask", type="FLOAT_COLOR", domain="POINT")
    attr_pose = mesh.color_attributes.new(name="pose_norm", type="FLOAT_COLOR", domain="POINT")

    zone_vals = [0.0] * (len(mesh.vertices) * 4)
    pose_vals = [0.0] * (len(mesh.vertices) * 4)

    for i, v in enumerate(mesh.vertices):
        wp = mesh_obj.matrix_world @ v.co
        w_shirt = 0.0
        w_pants = 0.0
        w_skin = 0.0
        for g in v.groups:
            gname = vgroups.get(g.group, "")
            wt = g.weight
            if any(k in gname for k in skin_keys):
                w_skin += wt
            elif any(k in gname for k in shirt_keys):
                w_shirt += wt
            elif any(k in gname for k in pants_keys):
                w_pants += wt

        # Clamp and clean shirt vs neck/waist boundaries
        z_frac = (wp.z - min_co.z) / height
        if wp.z > chin_z - 0.035:
            w_shirt = 0.0
            w_skin = 1.0

        # Sleeve cuff zone: near wrist end of long sleeves or Carla mid-arm sleeve edge (protected by cloth_safe in shader)
        w_cuff = 0.0
        for hp in hand_pts:
            d_hand = (wp - hp).length
            if 0.03 < d_hand < 0.09 and w_skin < 0.25:
                w_cuff = max(w_cuff, 1.0)
        for ep in elbow_pts:
            d_el = (wp - ep).length
            if 0.115 < d_el < 0.165 and w_shirt > 0.5 and wp.z > waist_z + 0.04:
                w_cuff = max(w_cuff, 0.9)

        nx = (wp.x - min_co.x) / span_x
        ny = (wp.y - min_co.y) / span_y
        nz = z_frac

        base = i * 4
        zone_vals[base] = min(1.0, w_shirt)
        zone_vals[base + 1] = min(1.0, w_pants)
        zone_vals[base + 2] = min(1.0, w_cuff)
        zone_vals[base + 3] = min(1.0, w_skin)

        pose_vals[base] = max(0.0, min(1.0, nx))
        pose_vals[base + 1] = max(0.0, min(1.0, ny))
        pose_vals[base + 2] = max(0.0, min(1.0, nz))
        pose_vals[base + 3] = 1.0

    attr_zone.data.foreach_set("color", zone_vals)
    attr_pose.data.foreach_set("color", pose_vals)

    return {
        "height": round(height, 3),
        "span_x": round(span_x, 3),
        "span_y": round(span_y, 3),
        "front_sign_y": front_sign,
        "left_x_sign": left_x_sign,
        "waist_frac": round((waist_z - min_co.z) / height, 3),
    }


def extract_orig_image(mesh_obj):
    if mesh_obj.data.materials:
        for mat in mesh_obj.data.materials:
            if not mat or not mat.use_nodes:
                continue
            for node in mat.node_tree.nodes:
                if node.type == "TEX_IMAGE" and node.image and node.image.name != "uphsd_me_emblem":
                    return node.image
    return None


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


def bake_variant(mesh_obj, orig_img, emblem_img, meta, spec, out_path):
    """Build clean emission shader from original texture + zone_mask + pose_norm and bake 1024x1024 JPEG."""
    mat = bpy.data.materials.new(name=f"Bake_{spec['file']}")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out_node = nt.nodes.new("ShaderNodeOutputMaterial")
    emit = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(emit.outputs["Emission"], out_node.inputs["Surface"])

    tex_orig = nt.nodes.new("ShaderNodeTexImage")
    tex_orig.image = orig_img

    bw = nt.nodes.new("ShaderNodeRGBToBW")
    nt.links.new(tex_orig.outputs["Color"], bw.inputs["Color"])

    # Detect warm bare skin vs neutral cloth (so Carla's bare forearms never turn blue)
    sep_orig = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(tex_orig.outputs["Color"], sep_orig.inputs["Color"])
    rb_diff = nt.nodes.new("ShaderNodeMath")
    rb_diff.operation = "SUBTRACT"
    nt.links.new(sep_orig.outputs["Red"], rb_diff.inputs[0])
    nt.links.new(sep_orig.outputs["Blue"], rb_diff.inputs[1])

    is_skin_warmth = nt.nodes.new("ShaderNodeMapRange")
    is_skin_warmth.clamp = True
    is_skin_warmth.inputs["From Min"].default_value = 0.025
    is_skin_warmth.inputs["From Max"].default_value = 0.055
    nt.links.new(rb_diff.outputs["Value"], is_skin_warmth.inputs["Value"])

    is_skin_bright = nt.nodes.new("ShaderNodeMapRange")
    is_skin_bright.clamp = True
    is_skin_bright.inputs["From Min"].default_value = 0.12
    is_skin_bright.inputs["From Max"].default_value = 0.18
    nt.links.new(bw.outputs["Val"], is_skin_bright.inputs["Value"])

    is_not_white_shirt = nt.nodes.new("ShaderNodeMapRange")
    is_not_white_shirt.clamp = True
    is_not_white_shirt.inputs["From Min"].default_value = 0.50
    is_not_white_shirt.inputs["From Max"].default_value = 0.58
    is_not_white_shirt.inputs["To Min"].default_value = 1.0
    is_not_white_shirt.inputs["To Max"].default_value = 0.0
    nt.links.new(sep_orig.outputs["Blue"], is_not_white_shirt.inputs["Value"])

    skin_wb = nt.nodes.new("ShaderNodeMath")
    skin_wb.operation = "MULTIPLY"
    nt.links.new(is_skin_warmth.outputs["Result"], skin_wb.inputs[0])
    nt.links.new(is_skin_bright.outputs["Result"], skin_wb.inputs[1])

    is_bare_skin = nt.nodes.new("ShaderNodeMath")
    is_bare_skin.operation = "MULTIPLY"
    nt.links.new(skin_wb.outputs["Value"], is_bare_skin.inputs[0])
    nt.links.new(is_not_white_shirt.outputs["Result"], is_bare_skin.inputs[1])

    # Cloth luminance shading multiplier: preserve natural folds even on dark suits
    luma_scale = nt.nodes.new("ShaderNodeMapRange")
    luma_scale.clamp = True
    luma_scale.inputs["From Min"].default_value = 0.0
    luma_scale.inputs["From Max"].default_value = 0.85
    luma_scale.inputs["To Min"].default_value = 0.56
    luma_scale.inputs["To Max"].default_value = 1.24
    nt.links.new(bw.outputs["Val"], luma_scale.inputs["Value"])

    attr_zone = nt.nodes.new("ShaderNodeAttribute")
    attr_zone.attribute_name = "zone_mask"
    sep_z = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(attr_zone.outputs["Color"], sep_z.inputs["Color"])
    # Remember ShaderNodeAttribute Color Alpha holds skin weight!
    attr_pose = nt.nodes.new("ShaderNodeAttribute")
    attr_pose.attribute_name = "pose_norm"
    sep_p = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(attr_pose.outputs["Color"], sep_p.inputs["Color"])

    # Helper to multiply RGB color by cloth shading luma
    def shade_color(rgb_tuple, name_tag):
        c_node = nt.nodes.new("ShaderNodeRGB")
        c_node.name = name_tag
        c_node.outputs["Color"].default_value = (*rgb_tuple, 1.0)
        comb = nt.nodes.new("ShaderNodeCombineColor")
        nt.links.new(luma_scale.outputs["Result"], comb.inputs["Red"])
        nt.links.new(luma_scale.outputs["Result"], comb.inputs["Green"])
        nt.links.new(luma_scale.outputs["Result"], comb.inputs["Blue"])
        _, _, in_a, in_b, out_r = make_mix_rgba(nt, "MULTIPLY", 1.0)
        nt.links.new(c_node.outputs["Color"], in_a)
        nt.links.new(comb.outputs["Color"], in_b)
        return out_r

    shirt_col = shade_color(spec["shirt_rgb"], "ShirtBase")
    pants_col = shade_color(spec["pants_rgb"], "PantsBase")

    # Apply officer diagonal Gold & White sash + Yellow Cuffs + Left-Chest ME Emblem
    cur_shirt = shirt_col
    if spec["mode"] == "officer":
        # Diagonal line across waist: u = (nz - 0.535) + 0.34 * (nx - 0.5)
        nx_c = nt.nodes.new("ShaderNodeMath")
        nx_c.operation = "SUBTRACT"
        nt.links.new(sep_p.outputs["Red"], nx_c.inputs[0])
        nx_c.inputs[1].default_value = 0.5

        nx_sloped = nt.nodes.new("ShaderNodeMath")
        nx_sloped.operation = "MULTIPLY"
        nt.links.new(nx_c.outputs["Value"], nx_sloped.inputs[0])
        nx_sloped.inputs[1].default_value = 0.32 if meta["left_x_sign"] > 0 else -0.32

        nz_off = nt.nodes.new("ShaderNodeMath")
        nz_off.operation = "SUBTRACT"
        nt.links.new(sep_p.outputs["Blue"], nz_off.inputs[0])
        nz_off.inputs[1].default_value = 0.545

        sash_u = nt.nodes.new("ShaderNodeMath")
        sash_u.operation = "ADD"
        nt.links.new(nz_off.outputs["Value"], sash_u.inputs[0])
        nt.links.new(nx_sloped.outputs["Value"], sash_u.inputs[1])

        # White band below (0.0 .. 0.032), Gold band above (0.032 .. 0.068)
        sash_ramp = nt.nodes.new("ShaderNodeValToRGB")
        ramp = sash_ramp.color_ramp
        ramp.interpolation = "LINEAR"
        e0 = ramp.elements[0]
        e0.position = 0.0
        e0.color = (0, 0, 0, 1)
        e1 = ramp.elements[1]
        e1.position = 0.008
        e1.color = (1, 1, 1, 1)

        sash_norm = nt.nodes.new("ShaderNodeMapRange")
        sash_norm.clamp = True
        sash_norm.inputs["From Min"].default_value = 0.0
        sash_norm.inputs["From Max"].default_value = 0.072
        nt.links.new(sash_u.outputs["Value"], sash_norm.inputs["Value"])

        # White stripe mask: 0.005 .. 0.034
        w_lo = nt.nodes.new("ShaderNodeMapRange")
        w_lo.clamp = True
        w_lo.inputs["From Min"].default_value = 0.002
        w_lo.inputs["From Max"].default_value = 0.010
        nt.links.new(sash_u.outputs["Value"], w_lo.inputs["Value"])

        w_hi = nt.nodes.new("ShaderNodeMapRange")
        w_hi.clamp = True
        w_hi.inputs["From Min"].default_value = 0.032
        w_hi.inputs["From Max"].default_value = 0.040
        w_hi.inputs["To Min"].default_value = 1.0
        w_hi.inputs["To Max"].default_value = 0.0
        nt.links.new(sash_u.outputs["Value"], w_hi.inputs["Value"])

        w_mask = nt.nodes.new("ShaderNodeMath")
        w_mask.operation = "MULTIPLY"
        nt.links.new(w_lo.outputs["Result"], w_mask.inputs[0])
        nt.links.new(w_hi.outputs["Result"], w_mask.inputs[1])

        # Gold stripe mask: 0.034 .. 0.068
        g_lo = nt.nodes.new("ShaderNodeMapRange")
        g_lo.clamp = True
        g_lo.inputs["From Min"].default_value = 0.032
        g_lo.inputs["From Max"].default_value = 0.040
        nt.links.new(sash_u.outputs["Value"], g_lo.inputs["Value"])

        g_hi = nt.nodes.new("ShaderNodeMapRange")
        g_hi.clamp = True
        g_hi.inputs["From Min"].default_value = 0.064
        g_hi.inputs["From Max"].default_value = 0.072
        g_hi.inputs["To Min"].default_value = 1.0
        g_hi.inputs["To Max"].default_value = 0.0
        nt.links.new(sash_u.outputs["Value"], g_hi.inputs["Value"])

        g_mask = nt.nodes.new("ShaderNodeMath")
        g_mask.operation = "MULTIPLY"
        nt.links.new(g_lo.outputs["Result"], g_mask.inputs[0])
        nt.links.new(g_hi.outputs["Result"], g_mask.inputs[1])

        # Keep sash strictly on torso (|nx - 0.5| < 0.24)
        torso_lim_l = nt.nodes.new("ShaderNodeMapRange")
        torso_lim_l.clamp = True
        torso_lim_l.inputs["From Min"].default_value = 0.24
        torso_lim_l.inputs["From Max"].default_value = 0.30
        nt.links.new(sep_p.outputs["Red"], torso_lim_l.inputs["Value"])

        torso_lim_r = nt.nodes.new("ShaderNodeMapRange")
        torso_lim_r.clamp = True
        torso_lim_r.inputs["From Min"].default_value = 0.70
        torso_lim_r.inputs["From Max"].default_value = 0.76
        torso_lim_r.inputs["To Min"].default_value = 1.0
        torso_lim_r.inputs["To Max"].default_value = 0.0
        nt.links.new(sep_p.outputs["Red"], torso_lim_r.inputs["Value"])

        torso_box = nt.nodes.new("ShaderNodeMath")
        torso_box.operation = "MULTIPLY"
        nt.links.new(torso_lim_l.outputs["Result"], torso_box.inputs[0])
        nt.links.new(torso_lim_r.outputs["Result"], torso_box.inputs[1])

        w_torso = nt.nodes.new("ShaderNodeMath")
        w_torso.operation = "MULTIPLY"
        nt.links.new(w_mask.outputs["Value"], w_torso.inputs[0])
        nt.links.new(torso_box.outputs["Value"], w_torso.inputs[1])

        g_torso = nt.nodes.new("ShaderNodeMath")
        g_torso.operation = "MULTIPLY"
        nt.links.new(g_mask.outputs["Value"], g_torso.inputs[0])
        nt.links.new(torso_box.outputs["Value"], g_torso.inputs[1])

        white_shaded = shade_color((0.94, 0.96, 0.98), "SashWhite")
        gold_shaded = shade_color((0.96, 0.78, 0.14), "SashGold")

        _, f_w, w_a, w_b, w_out = make_mix_rgba(nt, "MIX", 0.0)
        nt.links.new(w_torso.outputs["Value"], f_w)
        nt.links.new(cur_shirt, w_a)
        nt.links.new(white_shaded, w_b)

        _, f_g, g_a, g_b, g_out = make_mix_rgba(nt, "MIX", 0.0)
        nt.links.new(g_torso.outputs["Value"], f_g)
        nt.links.new(w_out, g_a)
        nt.links.new(gold_shaded, g_b)

        # Yellow sleeve cuffs on zone_mask Blue channel
        _, f_cuff, c_a, c_b, c_out = make_mix_rgba(nt, "MIX", 0.0)
        nt.links.new(sep_z.outputs["Blue"], f_cuff)
        nt.links.new(g_out, c_a)
        nt.links.new(gold_shaded, c_b)
        cur_shirt = c_out

        # Project ME gear emblem onto left chest (front half only)
        # Left chest normalized coords: nx ~ 0.60 (if left_x_sign > 0) or 0.40, nz ~ 0.74
        cx = 0.595 if meta["left_x_sign"] > 0 else 0.405
        cz = 0.735
        em_w = 0.082
        em_h = 0.056

        # Front face mask: front_sign_y < 0 -> front is ny < 0.48
        front_mask = nt.nodes.new("ShaderNodeMapRange")
        front_mask.clamp = True
        if meta["front_sign_y"] < 0:
            front_mask.inputs["From Min"].default_value = 0.44
            front_mask.inputs["From Max"].default_value = 0.52
            front_mask.inputs["To Min"].default_value = 1.0
            front_mask.inputs["To Max"].default_value = 0.0
        else:
            front_mask.inputs["From Min"].default_value = 0.48
            front_mask.inputs["From Max"].default_value = 0.56
            front_mask.inputs["To Min"].default_value = 0.0
            front_mask.inputs["To Max"].default_value = 1.0
        nt.links.new(sep_p.outputs["Green"], front_mask.inputs["Value"])

        uv_u = nt.nodes.new("ShaderNodeMapRange")
        uv_u.clamp = False
        uv_u.inputs["From Min"].default_value = cx - em_w * 0.5
        uv_u.inputs["From Max"].default_value = cx + em_w * 0.5
        uv_u.inputs["To Min"].default_value = 0.0 if meta["front_sign_y"] < 0 else 1.0
        uv_u.inputs["To Max"].default_value = 1.0 if meta["front_sign_y"] < 0 else 0.0
        nt.links.new(sep_p.outputs["Red"], uv_u.inputs["Value"])

        uv_v = nt.nodes.new("ShaderNodeMapRange")
        uv_v.clamp = False
        uv_v.inputs["From Min"].default_value = cz - em_h * 0.5
        uv_v.inputs["From Max"].default_value = cz + em_h * 0.5
        uv_v.inputs["To Min"].default_value = 0.0
        uv_v.inputs["To Max"].default_value = 1.0
        nt.links.new(sep_p.outputs["Blue"], uv_v.inputs["Value"])

        comb_uv = nt.nodes.new("ShaderNodeCombineXYZ")
        nt.links.new(uv_u.outputs["Result"], comb_uv.inputs["X"])
        nt.links.new(uv_v.outputs["Result"], comb_uv.inputs["Y"])

        tex_em = nt.nodes.new("ShaderNodeTexImage")
        tex_em.image = emblem_img
        tex_em.extension = "CLIP"
        nt.links.new(comb_uv.outputs["Vector"], tex_em.inputs["Vector"])

        em_fac = nt.nodes.new("ShaderNodeMath")
        em_fac.operation = "MULTIPLY"
        nt.links.new(tex_em.outputs["Alpha"], em_fac.inputs[0])
        nt.links.new(front_mask.outputs["Result"], em_fac.inputs[1])

        _, f_em, em_a, em_b, em_out = make_mix_rgba(nt, "MIX", 0.0)
        nt.links.new(em_fac.outputs["Value"], f_em)
        nt.links.new(cur_shirt, em_a)
        nt.links.new(tex_em.outputs["Color"], em_b)
        cur_shirt = em_out

    elif spec["mode"] == "faculty_amparo":
        # White center front inner blouse (|nx - 0.5| < 0.065, front side)
        front_mask = nt.nodes.new("ShaderNodeMapRange")
        front_mask.clamp = True
        front_mask.inputs["From Min"].default_value = 0.44 if meta["front_sign_y"] < 0 else 0.48
        front_mask.inputs["From Max"].default_value = 0.52 if meta["front_sign_y"] < 0 else 0.56
        front_mask.inputs["To Min"].default_value = 1.0 if meta["front_sign_y"] < 0 else 0.0
        front_mask.inputs["To Max"].default_value = 0.0 if meta["front_sign_y"] < 0 else 1.0
        nt.links.new(sep_p.outputs["Green"], front_mask.inputs["Value"])

        c_l = nt.nodes.new("ShaderNodeMapRange")
        c_l.clamp = True
        c_l.inputs["From Min"].default_value = 0.42
        c_l.inputs["From Max"].default_value = 0.445
        nt.links.new(sep_p.outputs["Red"], c_l.inputs["Value"])

        c_r = nt.nodes.new("ShaderNodeMapRange")
        c_r.clamp = True
        c_r.inputs["From Min"].default_value = 0.555
        c_r.inputs["From Max"].default_value = 0.58
        c_r.inputs["To Min"].default_value = 1.0
        c_r.inputs["To Max"].default_value = 0.0
        nt.links.new(sep_p.outputs["Red"], c_r.inputs["Value"])

        in_x = nt.nodes.new("ShaderNodeMath")
        in_x.operation = "MULTIPLY"
        nt.links.new(c_l.outputs["Result"], in_x.inputs[0])
        nt.links.new(c_r.outputs["Result"], in_x.inputs[1])

        in_front = nt.nodes.new("ShaderNodeMath")
        in_front.operation = "MULTIPLY"
        nt.links.new(in_x.outputs["Value"], in_front.inputs[0])
        nt.links.new(front_mask.outputs["Result"], in_front.inputs[1])

        blouse_shaded = shade_color((0.92, 0.94, 0.97), "InnerBlouse")
        _, f_b, b_a, b_b, b_out = make_mix_rgba(nt, "MIX", 0.0)
        nt.links.new(in_front.outputs["Value"], f_b)
        nt.links.new(cur_shirt, b_a)
        nt.links.new(blouse_shaded, b_b)
        cur_shirt = b_out

    elif spec["mode"] == "faculty_sena":
        # Subtle white polo collar/placket trim at upper center chest
        front_mask = nt.nodes.new("ShaderNodeMapRange")
        front_mask.clamp = True
        front_mask.inputs["From Min"].default_value = 0.44 if meta["front_sign_y"] < 0 else 0.48
        front_mask.inputs["From Max"].default_value = 0.52 if meta["front_sign_y"] < 0 else 0.56
        front_mask.inputs["To Min"].default_value = 1.0 if meta["front_sign_y"] < 0 else 0.0
        front_mask.inputs["To Max"].default_value = 0.0 if meta["front_sign_y"] < 0 else 1.0
        nt.links.new(sep_p.outputs["Green"], front_mask.inputs["Value"])

        z_neck = nt.nodes.new("ShaderNodeMapRange")
        z_neck.clamp = True
        z_neck.inputs["From Min"].default_value = 0.77
        z_neck.inputs["From Max"].default_value = 0.80
        nt.links.new(sep_p.outputs["Blue"], z_neck.inputs["Value"])

        trim_l = nt.nodes.new("ShaderNodeMapRange")
        trim_l.clamp = True
        trim_l.inputs["From Min"].default_value = 0.46
        trim_l.inputs["From Max"].default_value = 0.475
        nt.links.new(sep_p.outputs["Red"], trim_l.inputs["Value"])

        trim_r = nt.nodes.new("ShaderNodeMapRange")
        trim_r.clamp = True
        trim_r.inputs["From Min"].default_value = 0.525
        trim_r.inputs["From Max"].default_value = 0.54
        trim_r.inputs["To Min"].default_value = 1.0
        trim_r.inputs["To Max"].default_value = 0.0
        nt.links.new(sep_p.outputs["Red"], trim_r.inputs["Value"])

        p1 = nt.nodes.new("ShaderNodeMath")
        p1.operation = "MULTIPLY"
        nt.links.new(trim_l.outputs["Result"], p1.inputs[0])
        nt.links.new(trim_r.outputs["Result"], p1.inputs[1])

        p2 = nt.nodes.new("ShaderNodeMath")
        p2.operation = "MULTIPLY"
        nt.links.new(p1.outputs["Value"], p2.inputs[0])
        nt.links.new(z_neck.outputs["Result"], p2.inputs[1])

        p3 = nt.nodes.new("ShaderNodeMath")
        p3.operation = "MULTIPLY"
        nt.links.new(p2.outputs["Value"], p3.inputs[0])
        nt.links.new(front_mask.outputs["Result"], p3.inputs[1])

        trim_shaded = shade_color((0.90, 0.92, 0.95), "PoloTrim")
        _, f_t, t_a, t_b, t_out = make_mix_rgba(nt, "MIX", 0.0)
        nt.links.new(p3.outputs["Value"], f_t)
        nt.links.new(cur_shirt, t_a)
        nt.links.new(trim_shaded, t_b)
        cur_shirt = t_out

    # Shield bare skin from shirt/pants recoloring!
    inv_skin_hue = nt.nodes.new("ShaderNodeMath")
    inv_skin_hue.operation = "SUBTRACT"
    inv_skin_hue.inputs[0].default_value = 1.0
    nt.links.new(is_bare_skin.outputs["Value"], inv_skin_hue.inputs[1])

    inv_head_zone = nt.nodes.new("ShaderNodeMath")
    inv_head_zone.operation = "SUBTRACT"
    inv_head_zone.inputs[0].default_value = 1.0
    nt.links.new(attr_zone.outputs["Alpha"], inv_head_zone.inputs[1])

    cloth_safe = nt.nodes.new("ShaderNodeMath")
    cloth_safe.operation = "MULTIPLY"
    nt.links.new(inv_skin_hue.outputs["Value"], cloth_safe.inputs[0])
    nt.links.new(inv_head_zone.outputs["Value"], cloth_safe.inputs[1])

    shirt_fac = nt.nodes.new("ShaderNodeMath")
    shirt_fac.operation = "MULTIPLY"
    nt.links.new(sep_z.outputs["Red"], shirt_fac.inputs[0])
    nt.links.new(cloth_safe.outputs["Value"], shirt_fac.inputs[1])

    pants_fac = nt.nodes.new("ShaderNodeMath")
    pants_fac.operation = "MULTIPLY"
    nt.links.new(sep_z.outputs["Green"], pants_fac.inputs[0])
    nt.links.new(cloth_safe.outputs["Value"], pants_fac.inputs[1])

    # Gentle natural skin tint variation on warm skin zones only
    _, _, st_a, st_b, st_out = make_mix_rgba(nt, "MULTIPLY", 0.25)
    nt.links.new(tex_orig.outputs["Color"], st_a)
    st_b.default_value = (*spec["skin_tint"], 1.0)

    _, f_bs, bs_a, bs_b, bs_out = make_mix_rgba(nt, "MIX", 0.0)
    nt.links.new(is_bare_skin.outputs["Value"], f_bs)
    nt.links.new(tex_orig.outputs["Color"], bs_a)
    nt.links.new(st_out, bs_b)

    # Combine: base_skin -> pants -> shirt
    _, f_p, p_a, p_b, p_out = make_mix_rgba(nt, "MIX", 0.0)
    nt.links.new(pants_fac.outputs["Value"], f_p)
    nt.links.new(bs_out, p_a)
    nt.links.new(pants_col, p_b)

    _, f_s, s_a, s_b, s_out = make_mix_rgba(nt, "MIX", 0.0)
    nt.links.new(shirt_fac.outputs["Value"], f_s)
    nt.links.new(p_out, s_a)
    nt.links.new(cur_shirt, s_b)

    nt.links.new(s_out, emit.inputs["Color"])

    # Target 1024x1024 image node (active selected for Cycles bake!)
    bake_img = bpy.data.images.new(name=f"BakeImg_{spec['file']}", width=1024, height=1024, alpha=False)
    bake_node = nt.nodes.new("ShaderNodeTexImage")
    bake_node.image = bake_img
    bake_node.select = True
    nt.nodes.active = bake_node

    orig_mats = list(mesh_obj.data.materials)
    mesh_obj.data.materials.clear()
    mesh_obj.data.materials.append(mat)

    bpy.ops.object.select_all(action="DESELECT")
    mesh_obj.select_set(True)
    bpy.context.view_layer.objects.active = mesh_obj
    bpy.ops.object.bake(type="EMIT", use_clear=True, margin=8)

    bake_img.filepath_raw = out_path
    bake_img.file_format = "JPEG"
    bpy.context.scene.view_settings.view_transform = "Standard"
    bpy.context.scene.render.image_settings.file_format = "JPEG"
    bpy.context.scene.render.image_settings.quality = 88
    bake_img.save_render(out_path)

    # Restore material
    mesh_obj.data.materials.clear()
    for m in orig_mats:
        mesh_obj.data.materials.append(m)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    report = {"uniforms": [], "meta": {}, "errors": []}

    try:
        emblem_img = generate_emblem_png(EMBLEM_PATH, 256)

        specs_by_glb = [
            (
                os.path.join(ASSETS_DIR, "human_male.glb"),
                [
                    {
                        "file": "tex_faculty_sena.jpg",
                        "mode": "faculty_sena",
                        "shirt_rgb": (0.14, 0.16, 0.21),
                        "pants_rgb": (0.09, 0.11, 0.15),
                        "skin_tint": (0.98, 0.88, 0.78),
                    },
                    {
                        "file": "tex_officer_male_a.jpg",
                        "mode": "officer",
                        "shirt_rgb": (0.075, 0.11, 0.28),
                        "pants_rgb": (0.09, 0.12, 0.17),
                        "skin_tint": (0.95, 0.84, 0.72),
                    },
                    {
                        "file": "tex_officer_male_b.jpg",
                        "mode": "officer",
                        "shirt_rgb": (0.075, 0.11, 0.28),
                        "pants_rgb": (0.18, 0.30, 0.48),
                        "skin_tint": (1.0, 0.94, 0.88),
                    },
                ],
            ),
            (
                os.path.join(ASSETS_DIR, "human_female.glb"),
                [
                    {
                        "file": "tex_faculty_amparo.jpg",
                        "mode": "faculty_amparo",
                        "shirt_rgb": (0.10, 0.12, 0.18),
                        "pants_rgb": (0.13, 0.16, 0.21),
                        "skin_tint": (0.98, 0.90, 0.82),
                    },
                    {
                        "file": "tex_officer_female_a.jpg",
                        "mode": "officer",
                        "shirt_rgb": (0.075, 0.11, 0.28),
                        "pants_rgb": (0.20, 0.33, 0.52),
                        "skin_tint": (0.98, 0.90, 0.82),
                    },
                    {
                        "file": "tex_officer_female_b.jpg",
                        "mode": "officer",
                        "shirt_rgb": (0.075, 0.11, 0.28),
                        "pants_rgb": (0.10, 0.13, 0.19),
                        "skin_tint": (0.93, 0.81, 0.70),
                    },
                ],
            ),
        ]

        for glb_path, variant_list in specs_by_glb:
            bpy.ops.wm.read_factory_settings(use_empty=True)
            bpy.context.scene.render.engine = "CYCLES"
            bpy.context.scene.cycles.device = "CPU"
            bpy.context.scene.cycles.samples = 1
            bpy.context.scene.cycles.bake_type = "EMIT"

            emblem_reloaded = bpy.data.images.load(EMBLEM_PATH)
            bpy.ops.import_scene.gltf(filepath=glb_path)
            bpy.context.view_layer.update()

            meshes = [o for o in bpy.data.objects if o.type == "MESH"]
            arms = [o for o in bpy.data.objects if o.type == "ARMATURE"]
            mesh_obj = max(meshes, key=lambda o: len(o.data.vertices))
            arm_obj = mesh_obj.find_armature() or (arms[0] if arms else None)

            meta = setup_zone_attributes(mesh_obj, arm_obj)
            report["meta"][os.path.basename(glb_path)] = meta
            orig_img = extract_orig_image(mesh_obj)
            if not orig_img:
                raise RuntimeError(f"No source diffuse image found on {mesh_obj.name}")

            for spec in variant_list:
                out_path = os.path.join(UNIFORMS_DIR, spec["file"])
                bake_variant(mesh_obj, orig_img, emblem_reloaded, meta, spec, out_path)
                report["uniforms"].append({
                    "file": spec["file"],
                    "kb": round(os.path.getsize(out_path) / 1024.0, 1),
                })

    except Exception as exc:
        report["errors"].append({"error": str(exc), "trace": traceback.format_exc()})

    with open(REPORT_PATH, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)


if __name__ == "__main__":
    main()
