"""Shared geometry / material helpers for the VP-T04 Timing Calibrator build.

World convention: X = width, Y = depth (front = -Y, facing the camera), Z = up.
Units are metres. Origin is bottom centre, feet rest on Z = 0.
"""
from __future__ import annotations

import math
import os
from math import cos, pi, radians, sin

import bmesh
import bpy
from mathutils import Matrix, Vector

BASE = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.join(BASE, "textures")

# ---------------------------------------------------------------------------
# Enclosure / panel dimensions (metres)
# ---------------------------------------------------------------------------
W = 0.320
D = 0.142
H = 0.244
FOOT_H = 0.012
Z0 = FOOT_H                 # bottom of aluminium body
Z1 = Z0 + H                 # top of aluminium body (0.256)
ZC = (Z0 + Z1) * 0.5        # body centre height
YF = -D * 0.5               # front face (-0.071)
YR = D * 0.5                # rear face (+0.071)

PANEL_W = 0.298
PANEL_H = 0.215
PANEL_X0 = -0.149
PANEL_Z0 = 0.024            # panel artwork z0; panel top = 0.239
PANEL_FACE_Y = -0.0755      # front face of the printed panel plate (recessed in frame)

# Panel control grid (mm, matching gen_textures_t04.py)
KNOB = (-98.0, 90.0)
KEY_COLS = (-12.0, 28.0)
KEY_ROWS = (102.0, 74.0)
ENC = (104.0, 100.0)
PWR = (104.0, 66.0)
LEDS = (-20.0, 14.0, 48.0, 82.0, 116.0)
LED_Z = 128.0
CONNS = (
    (-112.0, "SIG A"), (-64.0, "SIG B"), (-28.0, "REF"), (-8.0, "TRIG"),
    (12.0, "GND"), (52.0, "SYNC"), (104.0, "12V DC"),
)
CONN_Z = 44.0
LCD_C = (0.0, 181.0)
LCD_W, LCD_H = 0.174, 0.086


def mm(x, z):
    """Millimetre panel coordinate -> world (x, z)."""
    return x * 0.001, z * 0.001


def log(*a):
    print("[T04]", *a, flush=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    scene.unit_settings.length_unit = "METERS"
    root = bpy.data.collections.new("T04_Calibrator")
    scene.collection.children.link(root)
    return scene, root


def make_collection(root, name):
    c = bpy.data.collections.new(name)
    root.children.link(c)
    return c


# ---------------------------------------------------------------------------
# Materials
# ---------------------------------------------------------------------------
def _principled(mat):
    mat.use_nodes = True
    nt = mat.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (520, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (200, 0)
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return nt, bsdf


def _set(bsdf, name, value):
    sock = bsdf.inputs.get(name)
    if sock is not None:
        sock.default_value = value


def _img(filename, non_color):
    path = filename if os.path.isabs(filename) else os.path.join(TEX, filename)
    im = bpy.data.images.load(path, check_existing=True)
    im.colorspace_settings.name = "Non-Color" if non_color else "sRGB"
    return im


def _tex(nt, filename, non_color, loc):
    t = nt.nodes.new("ShaderNodeTexImage")
    t.location = loc
    t.image = _img(filename, non_color)
    t.interpolation = "Linear"
    t.extension = "REPEAT"
    return t


def make_material(name, base_color, metallic, roughness, base_map=None, rough_map=None,
                  metal_map=None, normal_map=None, normal_strength=1.0, emission_map=None,
                  emission_color=(0, 0, 0), emission_strength=0.0, transmission=0.0,
                  coat=0.0, uv_scale=None):
    mat = bpy.data.materials.new(name)
    nt, bsdf = _principled(mat)
    _set(bsdf, "Base Color", (*base_color, 1.0))
    _set(bsdf, "Metallic", metallic)
    _set(bsdf, "Roughness", roughness)
    if transmission > 0:
        _set(bsdf, "Transmission Weight", transmission)
        _set(bsdf, "IOR", 1.5)
    if coat > 0:
        _set(bsdf, "Coat Weight", coat)
        _set(bsdf, "Coat Roughness", 0.03)
    mapping = None
    if uv_scale is not None:
        tc = nt.nodes.new("ShaderNodeTexCoord")
        tc.location = (-1100, 100)
        mp = nt.nodes.new("ShaderNodeMapping")
        mp.location = (-900, 100)
        mp.inputs["Scale"].default_value = (uv_scale, uv_scale, uv_scale)
        nt.links.new(tc.outputs["UV"], mp.inputs["Vector"])
        mapping = mp
    if base_map:
        t = _tex(nt, base_map, False, (-640, 320))
        if mapping:
            nt.links.new(mapping.outputs["Vector"], t.inputs["Vector"])
        nt.links.new(t.outputs["Color"], bsdf.inputs["Base Color"])
    if rough_map:
        t = _tex(nt, rough_map, True, (-640, 40))
        if mapping:
            nt.links.new(mapping.outputs["Vector"], t.inputs["Vector"])
        nt.links.new(t.outputs["Color"], bsdf.inputs["Roughness"])
    if metal_map:
        t = _tex(nt, metal_map, True, (-640, -220))
        if mapping:
            nt.links.new(mapping.outputs["Vector"], t.inputs["Vector"])
        nt.links.new(t.outputs["Color"], bsdf.inputs["Metallic"])
    if normal_map:
        t = _tex(nt, normal_map, True, (-640, -500))
        if mapping:
            nt.links.new(mapping.outputs["Vector"], t.inputs["Vector"])
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nm.location = (-240, -500)
        nm.inputs["Strength"].default_value = normal_strength
        nt.links.new(t.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    if emission_map:
        t = _tex(nt, emission_map, False, (-640, -800))
        nt.links.new(t.outputs["Color"], bsdf.inputs["Emission Color"])
        _set(bsdf, "Emission Color", (1, 1, 1, 1))
        _set(bsdf, "Emission Strength", emission_strength)
    elif emission_strength > 0:
        _set(bsdf, "Emission Color", (*emission_color, 1.0))
        _set(bsdf, "Emission Strength", emission_strength)
    mat.diffuse_color = (*base_color, 1.0)
    mat.metallic = metallic
    mat.roughness = roughness
    return mat


def build_materials():
    m = {}
    m["powder"] = make_material(
        "M_T04_PowderCoat_Graphite", (0.15, 0.157, 0.167), 0.10, 0.52,
        base_map="T04_Powder_BaseColor.jpg", rough_map="T04_Powder_Roughness.jpg",
        normal_map="T04_Powder_Normal.jpg", normal_strength=0.85, uv_scale=7.0)
    m["machined"] = make_material(
        "M_T04_SatinMachined_Aluminium", (0.42, 0.43, 0.45), 0.92, 0.30,
        base_map="T04_Machined_BaseColor.jpg", rough_map="T04_Machined_Roughness.jpg",
        normal_map="T04_Machined_Normal.jpg", normal_strength=0.55, uv_scale=11.0)
    m["machined_dark"] = make_material(
        "M_T04_DarkAnodised_Bezel", (0.035, 0.037, 0.041), 0.85, 0.34,
        base_map="T04_Machined_BaseColor.jpg", rough_map="T04_Machined_Roughness.jpg",
        normal_map="T04_Machined_Normal.jpg", normal_strength=0.35, uv_scale=14.0)
    # Darken the bezel base colour by multiplying texture with a dark tint.
    for key, tint in (("machined_dark", (0.10, 0.105, 0.115, 1.0)),):
        mat = m[key]
        nt = mat.node_tree
        bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
        src = bsdf.inputs["Base Color"].links[0].from_socket
        mix = nt.nodes.new("ShaderNodeMixRGB")
        mix.blend_type = "MULTIPLY"
        mix.location = (-240, 300)
        mix.inputs["Fac"].default_value = 1.0
        mix.inputs["Color2"].default_value = tint
        nt.links.new(src, mix.inputs["Color1"])
        nt.links.new(mix.outputs["Color"], bsdf.inputs["Base Color"])
    m["polymer"] = make_material(
        "M_T04_Polymer_Black", (0.045, 0.046, 0.050), 0.0, 0.46,
        base_map="T04_Polymer_BaseColor.jpg", rough_map="T04_Polymer_Roughness.jpg",
        normal_map="T04_Polymer_Normal.jpg", normal_strength=0.75, uv_scale=16.0)
    m["rubber"] = make_material(
        "M_T04_Rubber", (0.040, 0.040, 0.042), 0.0, 0.80,
        base_map="T04_Rubber_BaseColor.jpg", rough_map="T04_Rubber_Roughness.jpg",
        normal_map="T04_Rubber_Normal.jpg", normal_strength=0.95, uv_scale=14.0)
    m["steel"] = make_material(
        "M_T04_Stainless", (0.74, 0.75, 0.76), 1.0, 0.22,
        base_map="T04_Steel_BaseColor.jpg", rough_map="T04_Steel_Roughness.jpg",
        normal_map="T04_Steel_Normal.jpg", normal_strength=0.5, uv_scale=18.0)
    m["brass"] = make_material("M_T04_Brass_Gold", (0.82, 0.62, 0.25), 1.0, 0.20)
    m["ptfe"] = make_material("M_T04_PTFE_White", (0.86, 0.86, 0.84), 0.0, 0.38)
    m["red"] = make_material("M_T04_Anodised_Red", (0.34, 0.028, 0.022), 0.6, 0.36)
    m["black_anod"] = make_material("M_T04_Anodised_Black", (0.020, 0.021, 0.023), 0.82, 0.30)
    m["yellow"] = make_material("M_T04_Anodised_Yellow", (0.46, 0.32, 0.025), 0.6, 0.36)
    m["green_key"] = make_material("M_T04_Key_Green", (0.014, 0.095, 0.032), 0.0, 0.50)
    m["blue_key"] = make_material("M_T04_Key_Blue", (0.012, 0.036, 0.10), 0.0, 0.50)
    m["amber_key"] = make_material("M_T04_Key_Amber", (0.11, 0.050, 0.010), 0.0, 0.50)
    m["white_ink"] = make_material("M_T04_Print_White", (0.82, 0.83, 0.84), 0.0, 0.5)
    m["label"] = make_material("M_T04_Label_Polyester", (0.80, 0.81, 0.82), 0.0, 0.38)
    m["panel"] = make_material(
        "M_T04_FrontPanel_Printed", (0.20, 0.21, 0.225), 0.55, 0.42,
        base_map="T04_Panel_BaseColor.png", rough_map="T04_Panel_Roughness.jpg",
        metal_map="T04_Panel_Metallic.jpg", normal_map="T04_Panel_Normal.png",
        normal_strength=0.18)
    m["lcd"] = make_material(
        "M_T04_LCD_Active", (0.008, 0.014, 0.020), 0.0, 0.16,
        base_map="T04_LCD_BaseColor.png", emission_map="T04_LCD_BaseColor.png",
        emission_strength=0.55, coat=0.15)
    m["glass"] = make_material(
        "M_T04_Cover_Glass", (0.75, 0.80, 0.85), 0.0, 0.045, transmission=1.0, coat=0.0)
    m["led_blue"] = make_material("M_T04_LED_Blue", (0.04, 0.22, 0.5), 0.0, 0.2,
                                  emission_color=(0.15, 0.55, 1.0), emission_strength=2.0)
    m["led_green"] = make_material("M_T04_LED_Green", (0.03, 0.3, 0.09), 0.0, 0.2,
                                   emission_color=(0.1, 1.0, 0.35), emission_strength=2.0)
    m["led_amber"] = make_material("M_T04_LED_Amber", (0.4, 0.22, 0.03), 0.0, 0.2,
                                   emission_color=(1.0, 0.55, 0.1), emission_strength=2.0)
    m["led_dark"] = make_material("M_T04_LED_Off", (0.06, 0.07, 0.075), 0.0, 0.2)
    m["rear_plate"] = make_material(
        "M_T04_Rear_SerialPlate", (0.12, 0.125, 0.135), 0.6, 0.36,
        base_map="T04_RearPlate_BaseColor.png", rough_map="T04_Panel_Roughness.jpg")
    return m


def build_blockout_materials():
    m = {}
    m["powder"] = make_material("B_Powder", (0.16, 0.165, 0.175), 0.3, 0.55)
    m["machined"] = make_material("B_Machined", (0.46, 0.47, 0.49), 0.9, 0.32)
    m["machined_dark"] = make_material("B_Bezel", (0.03, 0.032, 0.035), 0.8, 0.35)
    m["polymer"] = make_material("B_Polymer", (0.045, 0.046, 0.05), 0.0, 0.46)
    m["rubber"] = make_material("B_Rubber", (0.035, 0.035, 0.037), 0.0, 0.82)
    m["steel"] = make_material("B_Steel", (0.74, 0.75, 0.76), 1.0, 0.22)
    m["brass"] = make_material("B_Brass", (0.82, 0.62, 0.25), 1.0, 0.2)
    m["ptfe"] = make_material("B_PTFE", (0.86, 0.86, 0.84), 0.0, 0.38)
    m["red"] = make_material("B_Red", (0.5, 0.045, 0.035), 0.7, 0.34)
    m["black_anod"] = make_material("B_BlackAnod", (0.02, 0.021, 0.023), 0.8, 0.3)
    m["yellow"] = make_material("B_Yellow", (0.66, 0.48, 0.045), 0.7, 0.34)
    m["green_key"] = make_material("B_GreenKey", (0.035, 0.26, 0.09), 0.0, 0.44)
    m["blue_key"] = make_material("B_BlueKey", (0.035, 0.10, 0.26), 0.0, 0.44)
    m["amber_key"] = make_material("B_AmberKey", (0.36, 0.19, 0.035), 0.0, 0.44)
    m["white_ink"] = make_material("B_WhiteInk", (0.82, 0.83, 0.84), 0.0, 0.5)
    m["label"] = make_material("B_Label", (0.8, 0.81, 0.82), 0.0, 0.38)
    m["panel"] = make_material("B_Panel", (0.12, 0.125, 0.135), 0.4, 0.45,
                               base_map="T04_Panel_BaseColor.png", rough_map="T04_Panel_Roughness.jpg")
    m["lcd"] = make_material("B_LCD", (0.02, 0.04, 0.05), 0.0, 0.12,
                             base_map="T04_LCD_BaseColor.png", emission_map="T04_LCD_BaseColor.png",
                             emission_strength=0.9, coat=0.5)
    m["glass"] = make_material("B_Glass", (0.9, 0.93, 0.96), 0.0, 0.04, transmission=0.9, coat=0.3)
    m["led_blue"] = make_material("B_LED_Blue", (0.04, 0.22, 0.5), 0.0, 0.2,
                                  emission_color=(0.15, 0.55, 1.0), emission_strength=2.0)
    m["led_green"] = make_material("B_LED_Green", (0.03, 0.3, 0.09), 0.0, 0.2,
                                   emission_color=(0.1, 1.0, 0.35), emission_strength=2.0)
    m["led_amber"] = make_material("B_LED_Amber", (0.4, 0.22, 0.03), 0.0, 0.2,
                                   emission_color=(1.0, 0.55, 0.1), emission_strength=2.0)
    m["led_dark"] = make_material("B_LED_Off", (0.06, 0.07, 0.075), 0.0, 0.2)
    return m


# ---------------------------------------------------------------------------
# Geometry helpers
# ---------------------------------------------------------------------------
def _new_mesh_obj(name, verts, faces, fuvs, material, col, smooth=True, angle_deg=38.0):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    if material is not None:
        me.materials.append(material)
    if fuvs is not None:
        uv = me.uv_layers.new(name="UVMap")
        for p in me.polygons:
            uvs = fuvs[p.index] if p.index < len(fuvs) else [(0, 0)] * p.loop_total
            for k, li in enumerate(p.loop_indices):
                uv.data[li].uv = uvs[k] if k < len(uvs) else (0, 0)
    else:
        me.uv_layers.new(name="UVMap")
    for p in me.polygons:
        p.use_smooth = smooth
    obj = bpy.data.objects.new(name, me)
    col.objects.link(obj)
    recalc_normals(obj)
    if smooth:
        finish_normals(obj, angle_deg)
    return obj


def finish_normals(obj, angle_deg=38.0):
    me = obj.data
    try:
        me.set_sharp_from_angle(angle=radians(angle_deg))
    except Exception:
        pass
    me.update()


def recalc_normals(obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def activate(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def apply_mod(obj, name):
    activate(obj)
    bpy.ops.object.modifier_apply(modifier=name)


def add_bevel(obj, width, segments=2, angle_deg=32.0):
    if width <= 0:
        return obj
    mod = obj.modifiers.new("Bevel", "BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = radians(angle_deg)
    mod.harden_normals = False
    apply_mod(obj, mod.name)
    return obj


def boolean_cut(obj, cutter):
    mod = obj.modifiers.new("Cut", "BOOLEAN")
    mod.operation = "DIFFERENCE"
    mod.object = cutter
    mod.solver = "EXACT"
    apply_mod(obj, mod.name)
    bpy.data.objects.remove(cutter, do_unlink=True)
    recalc_normals(obj)
    return obj


def boolean_op(obj, other, op="UNION"):
    mod = obj.modifiers.new("Bool", "BOOLEAN")
    mod.operation = op
    mod.object = other
    mod.solver = "EXACT"
    apply_mod(obj, mod.name)
    bpy.data.objects.remove(other, do_unlink=True)
    recalc_normals(obj)
    return obj


BOX_FACES = (
    (0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4),
    (2, 3, 7, 6), (1, 2, 6, 5), (3, 0, 4, 7),
)


def box_uvs(local, uv_scale=4.0):
    fuvs = []
    for fi, face in enumerate(BOX_FACES):
        if fi in (0, 1):
            fuvs.append([(local[v][0] * uv_scale, local[v][1] * uv_scale) for v in face])
        elif fi in (2, 3):
            fuvs.append([(local[v][0] * uv_scale, local[v][2] * uv_scale) for v in face])
        else:
            fuvs.append([(local[v][1] * uv_scale, local[v][2] * uv_scale) for v in face])
    return fuvs


def make_box(name, size, material, col, matrix=None, bevel=0.0, segs=2, uv_scale=4.0,
             angle_deg=36.0, smooth=True):
    sx, sy, sz = size[0] * 0.5, size[1] * 0.5, size[2] * 0.5
    local = [
        (-sx, -sy, -sz), (sx, -sy, -sz), (sx, sy, -sz), (-sx, sy, -sz),
        (-sx, -sy, sz), (sx, -sy, sz), (sx, sy, sz), (-sx, sy, sz),
    ]
    mat = matrix if matrix is not None else Matrix.Identity(4)
    verts = [tuple(mat @ Vector(v)) for v in local]
    fuvs = box_uvs(local, uv_scale)
    obj = _new_mesh_obj(name, verts, list(BOX_FACES), fuvs, material, col,
                        smooth=smooth, angle_deg=angle_deg)
    if bevel > 0:
        add_bevel(obj, bevel, segs, angle_deg=30.0)
    return obj


def make_rounded_box(name, size, radius, material, col, matrix=None, segs=4, uv_scale=4.0,
                     angle_deg=40.0):
    """Box with all edges rounded by `radius`."""
    obj = make_box(name, size, material, col, matrix=matrix, uv_scale=uv_scale, angle_deg=angle_deg)
    add_bevel(obj, radius, segs, angle_deg=30.0)
    return obj


def _axis_point(axis, axial, r, angle):
    if axis == "X":
        return Vector((axial, r * cos(angle), r * sin(angle)))
    if axis == "Y":
        return Vector((r * cos(angle), axial, r * sin(angle)))
    return Vector((r * cos(angle), r * sin(angle), axial))


def revolve(name, profile, axis, origin, material, col, segs=48, closed_loop=False,
            cap_start=True, cap_end=True, uv_tile=0.04, angle_deg=38.0, smooth=True):
    """Revolve a (axial, radius) profile around an axis through origin."""
    n = len(profile)
    origin = Vector(origin)
    verts = []
    for axial, r in profile:
        for j in range(segs):
            a = 2.0 * pi * j / segs
            verts.append(tuple(origin + _axis_point(axis, axial, r, a)))
    faces, fuvs = [], []

    def idx(k, j):
        return k * segs + (j % segs)

    for k in range(n if closed_loop else n - 1):
        k1 = (k + 1) % n
        v0 = profile[k][0] / uv_tile
        v1 = profile[k1][0] / uv_tile
        for j in range(segs):
            faces.append((idx(k, j), idx(k, j + 1), idx(k1, j + 1), idx(k1, j)))
            u0, u1 = j / segs * 2.0, (j + 1) / segs * 2.0
            fuvs.append([(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
    if not closed_loop:
        if cap_start and profile[0][1] > 1e-6:
            c = len(verts)
            verts.append(tuple(origin + _axis_point(axis, profile[0][0], 0.0, 0.0)))
            for j in range(segs):
                faces.append((c, idx(0, j + 1), idx(0, j)))
                fuvs.append([(0.5, 0.5)] * 3)
        if cap_end and profile[-1][1] > 1e-6:
            c = len(verts)
            verts.append(tuple(origin + _axis_point(axis, profile[-1][0], 0.0, 0.0)))
            for j in range(segs):
                faces.append((c, idx(n - 1, j), idx(n - 1, j + 1)))
                fuvs.append([(0.5, 0.5)] * 3)
    return _new_mesh_obj(name, verts, faces, fuvs, material, col, smooth=smooth, angle_deg=angle_deg)


def make_cylinder(name, radius, depth, material, col, matrix=None, segs=40, bevel=0.0,
                  bevel_segs=2, radius_top=None, angle_deg=36.0):
    """Cylinder along local +Z from z=0 to z=depth, centred in XY, then transformed."""
    rt = radius if radius_top is None else radius_top
    origin = Vector((0, 0, 0))
    prof = [(0.0, radius), (depth, rt)]
    obj = revolve(name, prof, "Z", origin, material, col, segs=segs, uv_tile=0.04,
                  angle_deg=angle_deg)
    # Shade the flat caps hard; sides smooth.
    if bevel > 0:
        add_bevel(obj, min(bevel, radius * 0.45, depth * 0.45), bevel_segs, angle_deg=45.0)
    if matrix is not None:
        obj.matrix_world = matrix
        bpy.context.view_layer.update()
        obj.data.transform(matrix)
        obj.matrix_world = Matrix.Identity(4)
    return obj


def front_matrix(x, z, y_back=-0.071, depth=0.01, extra_x_rot=0.0):
    """Matrix placing a local +Z cylinder so it points toward the viewer (-Y).

    Local z=0 sits at y_back and z=depth ends up at y_back - depth.
    """
    rot = Matrix.Rotation(pi / 2, 4, "X")
    if extra_x_rot:
        rot = Matrix.Rotation(radians(extra_x_rot), 4, "Y") @ rot
    return Matrix.Translation((x, y_back, z)) @ rot


def make_ring(name, outer_r, inner_r, depth, material, col, matrix=None, segs=48,
              bevel=0.0, arc=360.0, start_deg=0.0):
    """Flat ring / annulus along +Z. arc<360 makes a partial ring (C-shape closed by caps)."""
    if arc >= 359.9:
        prof = [(0.0, inner_r), (0.0, outer_r), (depth, outer_r), (depth, inner_r)]
        # build as closed loop: inner wall, top face, outer wall, bottom face
        obj = _make_annulus(name, inner_r, outer_r, depth, material, col, segs, bevel)
    else:
        obj = _make_arc(name, inner_r, outer_r, depth, material, col, segs,
                        radians(start_deg), radians(arc), bevel)
    if matrix is not None:
        obj.data.transform(matrix)
        obj.matrix_world = Matrix.Identity(4)
    return obj


def _make_annulus(name, r_in, r_out, depth, material, col, segs, bevel):
    verts, faces = [], []
    for z in (0.0, depth):
        for r in (r_in, r_out):
            for j in range(segs):
                a = 2 * pi * j / segs
                verts.append((r * cos(a), r * sin(a), z))
    # indices: layer z(0/1), radius(0 in/1 out), j
    def I(zl, rl, j):
        return (zl * 2 + rl) * segs + (j % segs)

    for j in range(segs):
        # top face
        faces.append((I(1, 0, j), I(1, 1, j), I(1, 1, j + 1), I(1, 0, j + 1)))
        # bottom face
        faces.append((I(0, 0, j), I(0, 0, j + 1), I(0, 1, j + 1), I(0, 1, j)))
        # outer wall
        faces.append((I(0, 1, j), I(0, 1, j + 1), I(1, 1, j + 1), I(1, 1, j)))
        # inner wall
        faces.append((I(0, 0, j), I(1, 0, j), I(1, 0, j + 1), I(0, 0, j + 1)))
    fuvs = [[(0.0, 0.0)] * 4 for _ in faces]
    obj = _new_mesh_obj(name, verts, faces, fuvs, material, col, smooth=True, angle_deg=40.0)
    if bevel > 0:
        add_bevel(obj, bevel, 2, angle_deg=45.0)
    return obj


def _make_arc(name, r_in, r_out, depth, material, col, segs, a0, a1, bevel=0.0):
    n = max(8, int(segs * (a1 - a0) / (2 * pi)))
    verts, faces = [], []
    for z in (0.0, depth):
        for r in (r_in, r_out):
            for j in range(n + 1):
                a = a0 + (a1 - a0) * j / n
                verts.append((r * cos(a), r * sin(a), z))

    def I(zl, rl, j):
        return (zl * 2 + rl) * (n + 1) + j

    for j in range(n):
        faces.append((I(1, 0, j), I(1, 1, j), I(1, 1, j + 1), I(1, 0, j + 1)))
        faces.append((I(0, 0, j), I(0, 0, j + 1), I(0, 1, j + 1), I(0, 1, j)))
        faces.append((I(0, 1, j), I(0, 1, j + 1), I(1, 1, j + 1), I(1, 1, j)))
        faces.append((I(0, 0, j), I(1, 0, j), I(1, 0, j + 1), I(0, 0, j + 1)))
    # end caps
    for j, rr in ((0, True), (n, False)):
        a = a0 + (a1 - a0) * j / n
        quad = (I(0, 0, j), I(0, 1, j), I(1, 1, j), I(1, 0, j))
        faces.append(quad if rr else tuple(reversed(quad)))
    fuvs = [[(0.0, 0.0)] * 4 for _ in faces]
    obj = _new_mesh_obj(name, verts, faces, fuvs, material, col, smooth=True, angle_deg=40.0)
    if bevel > 0:
        add_bevel(obj, bevel, 2, angle_deg=40.0)
    return obj


def make_profile_solid(name, profile_rz, origin, axis, material, col, segs=64,
                       uv_tile=0.04, angle_deg=36.0, smooth=True):
    """Lathed solid from a closed profile (r, z) in local frame around +Z."""
    # profile is list of (r, axial) forming closed loop in r-z plane (r >= 0)
    prof = [(ax, r) for (r, ax) in profile_rz]
    origin = Vector(origin)
    verts, faces, fuvs = [], [], []
    n = len(prof)
    ring_index = []
    for ax, r in prof:
        if r < 1e-6:
            ring_index.append([len(verts)] * segs)
            verts.append(tuple(origin + Vector((0, 0, ax))))
        else:
            base = len(verts)
            ring_index.append(list(range(base, base + segs)))
            for j in range(segs):
                a = 2 * pi * j / segs
                verts.append(tuple(origin + Vector((r * cos(a), r * sin(a), ax))))
    for k in range(n):
        k1 = (k + 1) % n
        for j in range(segs):
            j1 = (j + 1) % segs
            a, b, c, d = ring_index[k][j], ring_index[k][j1], ring_index[k1][j1], ring_index[k1][j]
            face = []
            for idx in (a, b, c, d):
                if idx not in face:
                    face.append(idx)
            if len(face) >= 3:
                faces.append(tuple(face))
                fuvs.append([(0.0, 0.0)] * len(face))
    return _new_mesh_obj(name, verts, faces, fuvs, material, col, smooth=smooth, angle_deg=angle_deg)


def make_fluted_knob(name, radius, height, material, col, flutes=24, depth_frac=0.955,
                     top_chamfer=0.0012, cap_material=None, matrix=None, uv_tile=0.04):
    """Precision knurled/fluted knob along local +Z (z=0 base, z=height top)."""
    n = flutes * 2
    z0, z1 = 0.0, height - top_chamfer
    verts, faces, fuvs = [], [], []
    for z in (z0, z1):
        for j in range(n):
            a = 2 * pi * j / n
            r = radius * depth_frac if j % 2 else radius
            verts.append((r * cos(a), r * sin(a), z))
    for j in range(n):
        j1 = (j + 1) % n
        faces.append((j, j1, n + j1, n + j))
        u0, u1 = j / n * 3.0, (j + 1) / n * 3.0
        fuvs.append([(u0, 0), (u1, 0), (u1, height / uv_tile), (u0, height / uv_tile)])
    # top chamfer ring
    cz = len(verts)
    for j in range(n):
        a = 2 * pi * j / n
        verts.append(((radius - top_chamfer) * cos(a), (radius - top_chamfer) * sin(a), height))
    for j in range(n):
        j1 = (j + 1) % n
        faces.append((n + j, n + j1, cz + j1, cz + j))
        fuvs.append([(j / n * 3, 0), ((j + 1) / n * 3, 0), ((j + 1) / n * 3, 0.1), (j / n * 3, 0.1)])
    # top cap as triangle fan (same material; separate cap disc added by caller if needed)
    ctop = len(verts)
    verts.append((0, 0, height))
    for j in range(n):
        j1 = (j + 1) % n
        faces.append((ctop, cz + j, cz + j1))
        fuvs.append([(0.5, 0.5), (0.5, 0.5), (0.5, 0.5)])
    # bottom cap
    cb = len(verts)
    verts.append((0, 0, z0))
    for j in range(n):
        j1 = (j + 1) % n
        faces.append((cb, j1, j))
        fuvs.append([(0.5, 0.5)] * 3)
    obj = _new_mesh_obj(name, verts, faces, fuvs, material, col, smooth=True, angle_deg=44.0)
    if matrix is not None:
        obj.data.transform(matrix)
        obj.matrix_world = Matrix.Identity(4)
    return obj


def make_sphere(name, radius, material, col, matrix=None, segs=20, rings=12):
    verts, faces, fuvs = [], [], []
    verts.append((0, 0, radius))
    for i in range(1, rings):
        phi = pi * i / rings
        for j in range(segs):
            th = 2 * pi * j / segs
            verts.append((radius * sin(phi) * cos(th), radius * sin(phi) * sin(th), radius * cos(phi)))
    verts.append((0, 0, -radius))
    for j in range(segs):
        faces.append((0, 1 + j, 1 + (j + 1) % segs))
        fuvs.append([(0, 0)] * 3)
    for i in range(1, rings - 1):
        for j in range(segs):
            a = 1 + (i - 1) * segs + j
            b = 1 + (i - 1) * segs + (j + 1) % segs
            c = 1 + i * segs + (j + 1) % segs
            d = 1 + i * segs + j
            faces.append((a, b, c, d))
            fuvs.append([(0, 0)] * 4)
    last = len(verts) - 1
    base = 1 + (rings - 2) * segs
    for j in range(segs):
        faces.append((last, base + (j + 1) % segs, base + j))
        fuvs.append([(0, 0)] * 3)
    obj = _new_mesh_obj(name, verts, faces, fuvs, material, col, smooth=True, angle_deg=80.0)
    if matrix is not None:
        obj.data.transform(matrix)
        obj.matrix_world = Matrix.Identity(4)
    return obj


def make_sweep(name, path, radius, material, col, radial_segs=16, cap=True, uv_tile=0.04):
    """Tube swept along a 3D polyline (round section)."""
    pts = [Vector(p) for p in path]
    n = len(pts)
    tangents = []
    for i in range(n):
        if i == 0:
            t = pts[1] - pts[0]
        elif i == n - 1:
            t = pts[-1] - pts[-2]
        else:
            t = pts[i + 1] - pts[i - 1]
        tangents.append(t.normalized())
    up = Vector((0, 1, 0))
    nrm = (up - tangents[0] * up.dot(tangents[0]))
    if nrm.length < 1e-5:
        up = Vector((1, 0, 0))
        nrm = (up - tangents[0] * up.dot(tangents[0]))
    nrm.normalize()
    normals = [nrm]
    for i in range(1, n):
        axis = tangents[i - 1].cross(tangents[i])
        if axis.length > 1e-9:
            ang = tangents[i - 1].angle(tangents[i])
            nrm = Matrix.Rotation(ang, 3, axis.normalized()) @ normals[-1]
        nrm = (nrm - tangents[i] * nrm.dot(tangents[i])).normalized()
        normals.append(nrm)
    arc = [0.0]
    for i in range(1, n):
        arc.append(arc[-1] + (pts[i] - pts[i - 1]).length)
    verts, faces, fuvs = [], [], []
    for i in range(n):
        b = tangents[i].cross(normals[i]).normalized()
        for j in range(radial_segs):
            a = 2 * pi * j / radial_segs
            verts.append(tuple(pts[i] + normals[i] * (cos(a) * radius) + b * (sin(a) * radius)))
    for i in range(n - 1):
        for j in range(radial_segs):
            j1 = (j + 1) % radial_segs
            faces.append((i * radial_segs + j, (i + 1) * radial_segs + j,
                          (i + 1) * radial_segs + j1, i * radial_segs + j1))
            v0, v1 = arc[i] / uv_tile, arc[i + 1] / uv_tile
            u0, u1 = j / radial_segs * 2, (j + 1) / radial_segs * 2
            fuvs.append([(u0, v0), (u0, v1), (u1, v1), (u1, v0)])
    if cap:
        c0 = len(verts)
        verts.append(tuple(pts[0]))
        for j in range(radial_segs):
            faces.append((c0, (j + 1) % radial_segs, j))
            fuvs.append([(0.5, 0.5)] * 3)
        c1 = len(verts)
        verts.append(tuple(pts[-1]))
        base = (n - 1) * radial_segs
        for j in range(radial_segs):
            faces.append((c1, base + j, base + (j + 1) % radial_segs))
            fuvs.append([(0.5, 0.5)] * 3)
    return _new_mesh_obj(name, verts, faces, fuvs, material, col, smooth=True, angle_deg=70.0)


def catmull(points, samples=10):
    pts = [Vector(p) for p in points]
    ext = [pts[0] + (pts[0] - pts[1])] + pts + [pts[-1] + (pts[-1] - pts[-2])]
    out = []
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        for s in range(samples):
            t = s / samples
            t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2
                              + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    out.append(pts[-1])
    return out


def join_objects(objs, name, col):
    objs = [o for o in objs if o is not None]
    if not objs:
        return None
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    active = objs[0]
    bpy.context.view_layer.objects.active = active
    if len(objs) > 1:
        bpy.ops.object.join()
    active.name = name
    active.data.name = name
    for c in list(active.users_collection):
        c.objects.unlink(active)
    col.objects.link(active)
    return active


def planar_uv_box(obj, x0, x1, z0, z1, y_front, axis="-Y"):
    """Assign full planar UV on the -Y facing face(s) of a mesh from world bounds."""
    me = obj.data
    uv = me.uv_layers.get("UVMap") or me.uv_layers.new(name="UVMap")
    for p in me.polygons:
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            u = (co.x - x0) / (x1 - x0)
            v = (co.z - z0) / (z1 - z0)
            uv.data[li].uv = (u, v)


def add_text(name, body, size, material, col, origin, normal=(0, -1, 0), up=(0, 0, 1),
             extrude=0.00015, align="CENTER", spacing=1.02):
    cu = bpy.data.curves.new(f"_tmp_{name}", "FONT")
    cu.body = body
    cu.size = size
    cu.align_x = align
    cu.align_y = "CENTER"
    cu.extrude = extrude
    cu.space_character = spacing
    tmp = bpy.data.objects.new(f"_tmp_{name}", cu)
    col.objects.link(tmp)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp, do_unlink=True)
    bpy.data.curves.remove(cu)
    nrm = Vector(normal).normalized()
    upv = Vector(up).normalized()
    right = upv.cross(nrm).normalized()
    upv = nrm.cross(right).normalized()
    o = Vector(origin)
    mat = Matrix(((right.x, upv.x, nrm.x, o.x),
                  (right.y, upv.y, nrm.y, o.y),
                  (right.z, upv.z, nrm.z, o.z),
                  (0, 0, 0, 1)))
    for v in me.vertices:
        v.co = mat @ v.co
    me.update()
    me.materials.clear()
    me.materials.append(material)
    for p in me.polygons:
        p.use_smooth = False
    obj = bpy.data.objects.new(name, me)
    col.objects.link(obj)
    uv = me.uv_layers.new(name="UVMap")
    for p in me.polygons:
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv = (co.x * 8.0, co.z * 8.0)
    return obj


def apply_modifiers_and_uv(obj):
    activate(obj)
    for mod in list(obj.modifiers):
        try:
            bpy.ops.object.modifier_apply(modifier=mod.name)
        except Exception as e:
            log("modifier apply failed", obj.name, mod.name, e)
            obj.modifiers.remove(mod)
