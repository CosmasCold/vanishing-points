"""Build the portable hydrophone field kit around the existing H-28 hydrophone.

Outputs under tools/hydrophone_field_kit/:
    hydrophone_field_kit.blend   editable source (asset + packed textures + studio)
    hydrophone_field_kit.glb     asset-only export
    field_kit_manifest.json      build metadata and dimensions

The original tools/hydrophone.glb is imported read-only and never modified.

Run with Blender 5.2:
    blender.exe --background --factory-startup --python tools/hydrophone_field_kit/build_field_kit.py
"""

from __future__ import annotations

import json
import math
import os
from math import cos, pi, radians, sin
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
TOOLS = HERE.parent
TEX_DIR = HERE / "textures"
HYDROPHONE_GLB = TOOLS / "hydrophone.glb"
OUT_BLEND = HERE / "hydrophone_field_kit.blend"
OUT_GLB = HERE / "hydrophone_field_kit.glb"
MANIFEST = HERE / "field_kit_manifest.json"

# World layout (metres, Blender Z up, camera on -Y).
H_ROOT = Vector((-0.18, -0.12, 0.046))
R_CENTER = Vector((-0.27, 0.10, 0.0))
R_DRUM_Z = 0.16
REC_CENTER = Vector((0.18, -0.10, 0.0))
REC_TOP_Z = 0.045
REC_PANEL_Z = 0.0472
HP_CENTER = Vector((0.24, 0.11, 0.0))
Z_CONN = 0.023
R_CABLE = 0.0025
HP_CABLE_R = 0.0015


def log(*args):
    print("[field-kit]", *args, flush=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    scene.unit_settings.length_unit = "MILLIMETERS"
    return scene


# ---------------------------------------------------------------------------
# Materials
# ---------------------------------------------------------------------------

def _principled(mat):
    mat.use_nodes = True
    nt = mat.node_tree
    for node in list(nt.nodes):
        nt.nodes.remove(node)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (520, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (220, 0)
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return nt, bsdf


def _set(bsdf, name, value):
    sock = bsdf.inputs.get(name)
    if sock is not None:
        sock.default_value = value


def _load_image(filename, non_color):
    path = TEX_DIR / filename
    img = bpy.data.images.load(str(path), check_existing=True)
    img.colorspace_settings.name = "Non-Color" if non_color else "sRGB"
    return img


def _add_image(nt, filename, non_color, location):
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.location = location
    tex.image = _load_image(filename, non_color)
    tex.interpolation = "Linear"
    tex.extension = "REPEAT"
    return tex


def _add_normal(nt, bsdf, filename, strength, location=(-260, -360)):
    tex = _add_image(nt, filename, True, location)
    nmap = nt.nodes.new("ShaderNodeNormalMap")
    nmap.location = (location[0] + 220, location[1])
    nmap.inputs["Strength"].default_value = strength
    nt.links.new(tex.outputs["Color"], nmap.inputs["Color"])
    nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])


def make_material(name, base_color, metallic, roughness, base_map=None, rough_map=None,
                  normal_map=None, normal_strength=0.25, emission_map=None,
                  emission_color=(0.0, 0.0, 0.0), emission_strength=0.0,
                  rough_scale=1.0):
    mat = bpy.data.materials.new(name)
    nt, bsdf = _principled(mat)
    _set(bsdf, "Base Color", (*base_color, 1.0))
    _set(bsdf, "Metallic", metallic)
    _set(bsdf, "Roughness", roughness)
    if base_map:
        tex = _add_image(nt, base_map, False, (-620, 260))
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    if rough_map:
        tex = _add_image(nt, rough_map, True, (-620, -40))
        if rough_scale != 1.0:
            mul = nt.nodes.new("ShaderNodeMath")
            mul.operation = "MULTIPLY"
            mul.location = (-300, -40)
            mul.inputs[1].default_value = rough_scale
            nt.links.new(tex.outputs["Color"], mul.inputs[0])
            nt.links.new(mul.outputs["Value"], bsdf.inputs["Roughness"])
        else:
            nt.links.new(tex.outputs["Color"], bsdf.inputs["Roughness"])
    if normal_map:
        _add_normal(nt, bsdf, normal_map, normal_strength, (-620, -360))
    if emission_map:
        tex = _add_image(nt, emission_map, False, (-620, -650))
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
        _set(bsdf, "Emission Color", (1.0, 1.0, 1.0, 1.0))
        _set(bsdf, "Emission Strength", emission_strength)
    elif emission_strength > 0.0:
        _set(bsdf, "Emission Color", (*emission_color, 1.0))
        _set(bsdf, "Emission Strength", emission_strength)
    mat.diffuse_color = (*base_color, 1.0)
    mat.metallic = metallic
    mat.roughness = roughness
    return mat


def build_materials():
    m = {}
    m["steel"] = make_material(
        "M_FieldKit_Steel_Brushed", (0.46, 0.48, 0.50), 1.0, 0.36,
        base_map="T_FieldKit_Steel_BaseColor.png", rough_map="T_FieldKit_Steel_Roughness.png",
        normal_map="T_FieldKit_Steel_Normal.png", normal_strength=0.24)
    m["steel_dark"] = make_material(
        "M_FieldKit_Steel_Dark", (0.18, 0.19, 0.20), 1.0, 0.36,
        normal_map="T_FieldKit_Anodized_Normal.png", normal_strength=0.10)
    m["anodized_black"] = make_material(
        "M_FieldKit_Anodized_Black", (0.018, 0.020, 0.023), 0.78, 0.43,
        rough_map="T_FieldKit_Anodized_Roughness.png",
        normal_map="T_FieldKit_Anodized_Normal.png", normal_strength=0.10)
    m["anodized_dark"] = make_material(
        "M_FieldKit_Anodized_Dark", (0.035, 0.038, 0.043), 0.75, 0.43,
        rough_map="T_FieldKit_Anodized_Roughness.png",
        normal_map="T_FieldKit_Anodized_Normal.png", normal_strength=0.10)
    m["anodized_grey"] = make_material(
        "M_FieldKit_Anodized_Grey", (0.075, 0.080, 0.088), 0.72, 0.43,
        rough_map="T_FieldKit_Anodized_Roughness.png",
        normal_map="T_FieldKit_Anodized_Normal.png", normal_strength=0.10)
    m["anodized_blue"] = make_material(
        "M_FieldKit_Anodized_Blue", (0.012, 0.055, 0.140), 0.72, 0.40,
        normal_map="T_FieldKit_Anodized_Normal.png", normal_strength=0.08)
    m["anodized_red"] = make_material(
        "M_FieldKit_Anodized_Red", (0.220, 0.025, 0.018), 0.65, 0.40,
        normal_map="T_FieldKit_Anodized_Normal.png", normal_strength=0.08)
    m["polymer"] = make_material(
        "M_FieldKit_Polymer_Black", (0.012, 0.013, 0.015), 0.0, 0.52,
        rough_map="T_FieldKit_Polymer_Roughness.png",
        normal_map="T_FieldKit_Polymer_Normal.png", normal_strength=0.24)
    m["rubber"] = make_material(
        "M_FieldKit_Rubber_Black", (0.010, 0.011, 0.013), 0.0, 0.64,
        rough_map="T_FieldKit_Rubber_Roughness.png",
        normal_map="T_FieldKit_Rubber_Normal.png", normal_strength=0.30)
    m["cable"] = make_material(
        "M_FieldKit_Cable", (0.012, 0.013, 0.015), 0.0, 0.55,
        rough_map="T_FieldKit_Rubber_Roughness.png", rough_scale=0.78,
        normal_map="T_FieldKit_Rubber_Normal.png", normal_strength=0.28)
    m["leatherette"] = make_material(
        "M_FieldKit_Leatherette", (0.018, 0.019, 0.021), 0.0, 0.58,
        base_map="T_FieldKit_Leatherette_BaseColor.png",
        rough_map="T_FieldKit_Rubber_Roughness.png", rough_scale=0.90,
        normal_map="T_FieldKit_Leatherette_Normal.png", normal_strength=0.42)
    m["label_white"] = make_material(
        "M_FieldKit_Label_White", (0.70, 0.72, 0.72), 0.0, 0.45)
    m["label_red"] = make_material(
        "M_FieldKit_Label_Red", (0.55, 0.050, 0.035), 0.0, 0.45)
    m["display"] = make_material(
        "M_FieldKit_Display", (0.010, 0.012, 0.015), 0.0, 0.16,
        base_map="T_FieldKit_Display.png", emission_map="T_FieldKit_Display.png",
        emission_strength=0.35)
    m["led_green"] = make_material(
        "M_FieldKit_LED_Green", (0.02, 0.25, 0.06), 0.0, 0.25,
        emission_color=(0.08, 1.0, 0.22), emission_strength=0.55)
    m["driver"] = make_material(
        "M_FieldKit_Driver_Mesh", (0.008, 0.009, 0.010), 0.15, 0.72,
        normal_map="T_FieldKit_Polymer_Normal.png", normal_strength=0.45)
    m["ceramic"] = make_material(
        "M_FieldKit_Ceramic_Insulator", (0.52, 0.52, 0.49), 0.0, 0.34)
    return m


# ---------------------------------------------------------------------------
# Geometry helpers
# ---------------------------------------------------------------------------

def finish_normals(obj, smooth=True, angle_deg=36.0):
    mesh = obj.data
    if smooth:
        for poly in mesh.polygons:
            poly.use_smooth = True
        try:
            mesh.set_sharp_from_angle(angle=radians(angle_deg))
        except Exception:
            pass
    else:
        for poly in mesh.polygons:
            poly.use_smooth = False
    mesh.update()


def recalc_normals(obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def create_mesh_object(name, verts, faces, face_uvs, face_mats, materials, collection,
                       smooth=True, angle_deg=36.0, recalc=True):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    for mat in materials:
        mesh.materials.append(mat)
    for i, poly in enumerate(mesh.polygons):
        poly.material_index = int(face_mats[i]) if face_mats is not None else 0
        poly.use_smooth = smooth
    uv = mesh.uv_layers.new(name="UVMap")
    if face_uvs is not None:
        for poly in mesh.polygons:
            for k, loop_index in enumerate(poly.loop_indices):
                uv.data[loop_index].uv = face_uvs[poly.index][k]
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)
    if recalc:
        recalc_normals(obj)
    finish_normals(obj, smooth=smooth, angle_deg=angle_deg)
    return obj


def apply_modifier(obj, mod_name):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod_name)


def add_bevel(obj, width, segments=2, angle_deg=30.0):
    if width <= 0:
        return
    mod = obj.modifiers.new("Bevel", "BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = radians(angle_deg)
    apply_modifier(obj, mod.name)


def boolean_cut(obj, cutter):
    mod = obj.modifiers.new("Cut", "BOOLEAN")
    mod.operation = "DIFFERENCE"
    mod.object = cutter
    mod.solver = "EXACT"
    apply_modifier(obj, mod.name)
    bpy.data.objects.remove(cutter, do_unlink=True)


def ensure_uv(obj):
    mesh = obj.data
    if mesh.uv_layers:
        mesh.uv_layers[0].name = "UVMap"
        return
    uv = mesh.uv_layers.new(name="UVMap")
    for poly in mesh.polygons:
        for li in poly.loop_indices:
            co = mesh.vertices[mesh.loops[li].vertex_index].co
            uv.data[li].uv = (co.x * 4.0, co.y * 4.0)


def make_box(name, size, material, collection, matrix=None, bevel=0.0, bevel_segments=2,
             uv_scale=4.0, smooth=True):
    sx, sy, sz = size[0] * 0.5, size[1] * 0.5, size[2] * 0.5
    local = [
        (-sx, -sy, -sz), (sx, -sy, -sz), (sx, sy, -sz), (-sx, sy, -sz),
        (-sx, -sy, sz), (sx, -sy, sz), (sx, sy, sz), (-sx, sy, sz),
    ]
    faces = [
        (0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4),
        (2, 3, 7, 6), (1, 2, 6, 5), (3, 0, 4, 7),
    ]
    fuvs = []
    for fi, face in enumerate(faces):
        if fi in (0, 1):
            fuvs.append([(local[v][0] * uv_scale, local[v][1] * uv_scale) for v in face])
        elif fi in (2, 3):
            fuvs.append([(local[v][0] * uv_scale, local[v][2] * uv_scale) for v in face])
        else:
            fuvs.append([(local[v][1] * uv_scale, local[v][2] * uv_scale) for v in face])
    mat = matrix if matrix is not None else Matrix.Identity(4)
    verts = [tuple(mat @ Vector(v)) for v in local]
    obj = create_mesh_object(name, verts, faces, fuvs, [0] * 6, [material], collection,
                             smooth=smooth, angle_deg=36.0)
    add_bevel(obj, bevel, bevel_segments)
    return obj


def _axis_point(axis, axial, r, angle):
    if axis == "X":
        return Vector((axial, r * cos(angle), r * sin(angle)))
    if axis == "Y":
        return Vector((r * cos(angle), axial, r * sin(angle)))
    return Vector((r * cos(angle), r * sin(angle), axial))


def revolve(name, profile, axis, origin, material, collection, segs=48,
            closed_loop=False, cap_start=True, cap_end=True, smooth=True,
            angle_deg=36.0, u_repeat=2.0, uv_tile=0.04):
    """Revolve an (axial, radius) profile around an axis at origin."""
    n = len(profile)
    origin = Vector(origin)
    verts = []
    for axial, r in profile:
        for j in range(segs):
            a = 2.0 * pi * j / segs
            verts.append(tuple(origin + _axis_point(axis, axial, r, a)))
    faces, fuvs, fmats = [], [], []

    def idx(k, j):
        return k * segs + (j % segs)

    arc = [0.0]
    for i in range(1, n):
        da = profile[i][0] - profile[i - 1][0]
        dr = profile[i][1] - profile[i - 1][1]
        arc.append(arc[-1] + math.hypot(da, dr))
    seg_count = n if closed_loop else n - 1
    for k in range(seg_count):
        k1 = (k + 1) % n
        v0 = arc[k] / uv_tile
        v1 = (arc[k1] if k1 > k else arc[-1] + math.hypot(profile[0][0] - profile[-1][0],
                                                          profile[0][1] - profile[-1][1])) / uv_tile
        for j in range(segs):
            faces.append((idx(k, j), idx(k, j + 1), idx(k1, j + 1), idx(k1, j)))
            u0, u1 = j / segs * u_repeat, (j + 1) / segs * u_repeat
            fuvs.append([(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
            fmats.append(0)
    if not closed_loop:
        if cap_start and profile[0][1] > 1e-6:
            c = len(verts)
            verts.append(tuple(origin + _axis_point(axis, profile[0][0], 0.0, 0.0)))
            for j in range(segs):
                a0, a1 = 2.0 * pi * j / segs, 2.0 * pi * (j + 1) / segs
                faces.append((c, idx(0, j + 1), idx(0, j)))
                fuvs.append([(0.5, 0.5), (0.5 + 0.5 * cos(a1), 0.5 + 0.5 * sin(a1)),
                             (0.5 + 0.5 * cos(a0), 0.5 + 0.5 * sin(a0))])
                fmats.append(0)
        if cap_end and profile[-1][1] > 1e-6:
            c = len(verts)
            verts.append(tuple(origin + _axis_point(axis, profile[-1][0], 0.0, 0.0)))
            for j in range(segs):
                a0, a1 = 2.0 * pi * j / segs, 2.0 * pi * (j + 1) / segs
                faces.append((c, idx(n - 1, j), idx(n - 1, j + 1)))
                fuvs.append([(0.5, 0.5), (0.5 + 0.5 * cos(a0), 0.5 + 0.5 * sin(a0)),
                             (0.5 + 0.5 * cos(a1), 0.5 + 0.5 * sin(a1))])
                fmats.append(0)
    return create_mesh_object(name, verts, faces, fuvs, fmats, [material], collection,
                              smooth=smooth, angle_deg=angle_deg)


def cylinder_between(name, p0, p1, radius, material, collection, segs=24,
                     bevel=0.0, smooth=True):
    p0, p1 = Vector(p0), Vector(p1)
    vec = p1 - p0
    length = vec.length
    if length < 1e-9:
        return None
    center = (p0 + p1) * 0.5
    quat = Vector((0, 0, 1)).rotation_difference(vec.normalized())
    mat = Matrix.Translation(center) @ quat.to_matrix().to_4x4()
    profile = [(p[0], p[1] * radius) for p in ((-1.0, 0.0), (-1.0, 1.0), (1.0, 1.0), (1.0, 0.0))]
    # Build in local space then transform explicitly.
    verts, faces, fuvs = [], [], []
    ax0, ax1 = -length * 0.5, length * 0.5
    for ax in (ax0, ax1):
        for j in range(segs):
            a = 2.0 * pi * j / segs
            verts.append(tuple(mat @ Vector((radius * cos(a), radius * sin(a), ax))))
    for j in range(segs):
        j1 = (j + 1) % segs
        faces.append((j, j1, segs + j1, segs + j))
        u0, u1 = j / segs * 2.0, (j + 1) / segs * 2.0
        v0, v1 = 0.0, length / 0.04
        fuvs.append([(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
    cb = len(verts)
    verts.append(tuple(mat @ Vector((0, 0, ax0))))
    ct = len(verts)
    verts.append(tuple(mat @ Vector((0, 0, ax1))))
    for j in range(segs):
        j1 = (j + 1) % segs
        a0, a1 = 2.0 * pi * j / segs, 2.0 * pi * j1 / segs
        u0, v0 = 0.5 + 0.5 * cos(a0), 0.5 + 0.5 * sin(a0)
        u1, v1 = 0.5 + 0.5 * cos(a1), 0.5 + 0.5 * sin(a1)
        faces.append((cb, j1, j))
        fuvs.append([(0.5, 0.5), (u1, v1), (u0, v0)])
        faces.append((ct, segs + j, segs + j1))
        fuvs.append([(0.5, 0.5), (u0, v0), (u1, v1)])
    obj = create_mesh_object(name, verts, faces, fuvs, [0] * len(faces), [material], collection,
                             smooth=smooth, angle_deg=40.0)
    add_bevel(obj, bevel, 2)
    return obj


def make_knurled_knob(name, radius, height, material, collection, matrix, flutes=18,
                      segs_per_flute=2, smooth=True):
    n = flutes * segs_per_flute
    verts, faces, fuvs = [], [], []
    for z in (0.0, height):
        for j in range(n):
            a = 2.0 * pi * j / n
            r = radius if j % segs_per_flute == 0 else radius * 0.945
            verts.append(tuple(matrix @ Vector((r * cos(a), r * sin(a), z))))
    for j in range(n):
        j1 = (j + 1) % n
        faces.append((j, j1, n + j1, n + j))
        u0, u1 = j / n * 2.0, (j + 1) / n * 2.0
        fuvs.append([(u0, 0.0), (u1, 0.0), (u1, height / 0.04), (u0, height / 0.04)])
    cb = len(verts)
    verts.append(tuple(matrix @ Vector((0, 0, 0))))
    ct = len(verts)
    verts.append(tuple(matrix @ Vector((0, 0, height))))
    for j in range(n):
        j1 = (j + 1) % n
        faces.append((cb, j1, j))
        fuvs.append([(0.5, 0.5), (0.6, 0.5), (0.5, 0.6)])
        faces.append((ct, n + j, n + j1))
        fuvs.append([(0.5, 0.5), (0.5, 0.6), (0.6, 0.5)])
    obj = create_mesh_object(name, verts, faces, fuvs, [0] * len(faces), [material], collection,
                             smooth=smooth, angle_deg=42.0)
    add_bevel(obj, min(radius, height) * 0.06, 2, angle_deg=35.0)
    return obj


def make_hex_bolt(name, radius, height, material, collection, matrix, washer_mat=None,
                  washer_radius=None, washer_height=0.0015):
    objs = []
    # Hex head.
    objs.append(make_knurled_knob(name, radius, height, material, collection, matrix,
                                  flutes=6, segs_per_flute=1, smooth=False))
    if washer_mat is not None:
        wr = washer_radius or radius * 1.35
        wm = matrix @ Matrix.Scale(0.0, 4)  # unused placeholder
        # Build washer as a short cylinder under the head.
        mat = matrix @ Matrix.Translation((0, 0, -washer_height * 0.5))
        # make_knurled_knob with a high flute count is effectively a cylinder.
        washer = make_knurled_knob(name + "_washer", wr, washer_height, washer_mat,
                                   collection, matrix @ Matrix.Translation((0, 0, -washer_height)),
                                   flutes=24, segs_per_flute=1)
        objs.append(washer)
    return objs


def sweep_tube(name, path, radius, material, collection, radial_segs=12,
               radius_b=None, closed_path=False, cap=True, initial_normal=None,
               u_repeat=2.0, uv_tile=0.04, smooth=True, angle_deg=80.0):
    """Sweep a round or oval section along a 3D polyline."""
    pts = []
    for p in path:
        p = Vector(p)
        if not pts or (p - pts[-1]).length > 1e-7:
            pts.append(p)
    if len(pts) < 2:
        return None
    n = len(pts)
    tangents = []
    for i in range(n):
        if closed_path:
            t = pts[(i + 1) % n] - pts[(i - 1) % n]
        elif i == 0:
            t = pts[1] - pts[0]
        elif i == n - 1:
            t = pts[-1] - pts[-2]
        else:
            t = pts[i + 1] - pts[i - 1]
        tangents.append(t.normalized())
    if initial_normal is not None:
        nrm = Vector(initial_normal)
        nrm = (nrm - tangents[0] * nrm.dot(tangents[0])).normalized()
    else:
        candidate = Vector((0, 0, 1))
        if abs(candidate.dot(tangents[0])) > 0.92:
            candidate = Vector((1, 0, 0))
        nrm = (candidate - tangents[0] * candidate.dot(tangents[0])).normalized()
    normals = [nrm]
    for i in range(1, n):
        prev_t, cur_t = tangents[i - 1], tangents[i]
        axis = prev_t.cross(cur_t)
        if axis.length > 1e-9:
            angle = prev_t.angle(cur_t)
            nrm = Matrix.Rotation(angle, 3, axis.normalized()) @ normals[-1]
        nrm = (nrm - cur_t * nrm.dot(cur_t)).normalized()
        normals.append(nrm)
    # Arc length for UVs.
    arc = [0.0]
    for i in range(1, n):
        arc.append(arc[-1] + (pts[i] - pts[i - 1]).length)
    rb = radius_b if radius_b is not None else radius
    verts = []
    for i in range(n):
        t, nv = tangents[i], normals[i]
        bv = t.cross(nv).normalized()
        for j in range(radial_segs):
            a = 2.0 * pi * j / radial_segs
            verts.append(tuple(pts[i] + nv * (cos(a) * radius) + bv * (sin(a) * rb)))
    faces, fuvs = [], []

    def vid(i, j):
        return (i % n) * radial_segs + (j % radial_segs)

    seg_count = n if closed_path else n - 1
    for i in range(seg_count):
        i1 = (i + 1) % n
        v0, v1 = arc[i] / uv_tile, (arc[i1] if i1 > i else arc[-1] + (pts[0] - pts[-1]).length) / uv_tile
        for j in range(radial_segs):
            faces.append((vid(i, j), vid(i1, j), vid(i1, j + 1), vid(i, j + 1)))
            u0, u1 = j / radial_segs * u_repeat, (j + 1) / radial_segs * u_repeat
            fuvs.append([(u0, v0), (u0, v1), (u1, v1), (u1, v0)])
    if cap and not closed_path:
        c0 = len(verts)
        verts.append(tuple(pts[0]))
        for j in range(radial_segs):
            faces.append((c0, vid(0, j + 1), vid(0, j)))
            fuvs.append([(0.5, 0.5), (0.6, 0.5), (0.5, 0.6)])
        c1 = len(verts)
        verts.append(tuple(pts[-1]))
        for j in range(radial_segs):
            faces.append((c1, vid(n - 1, j), vid(n - 1, j + 1)))
            fuvs.append([(0.5, 0.5), (0.5, 0.6), (0.6, 0.5)])
    return create_mesh_object(name, verts, faces, fuvs, [0] * len(faces), [material], collection,
                              smooth=smooth, angle_deg=angle_deg)


def catmull_rom(points, samples_per_seg=12):
    pts = [Vector(p) for p in points]
    ext = [pts[0] + (pts[0] - pts[1])] + pts + [pts[-1] + (pts[-1] - pts[-2])]
    out = []
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        for s in range(samples_per_seg):
            t = s / samples_per_seg
            t2, t3 = t * t, t * t * t
            p = 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2
                       + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
            out.append(p)
    out.append(pts[-1])
    return out


def resample_polyline(points, spacing=0.005):
    pts = [Vector(p) for p in points]
    if len(pts) < 2:
        return pts
    dist = [0.0]
    for i in range(1, len(pts)):
        dist.append(dist[-1] + (pts[i] - pts[i - 1]).length)
    total = dist[-1]
    if total < 1e-9:
        return pts
    n = max(2, int(math.ceil(total / spacing)) + 1)
    out = []
    j = 0
    for i in range(n):
        target = total * i / (n - 1)
        while j < len(dist) - 2 and dist[j + 1] < target:
            j += 1
        seg = max(dist[j + 1] - dist[j], 1e-12)
        f = (target - dist[j]) / seg
        out.append(pts[j].lerp(pts[j + 1], f))
    return out


def add_planar_uv(obj):
    mesh = obj.data
    uv = mesh.uv_layers.get("UVMap") or mesh.uv_layers.new(name="UVMap")
    for poly in mesh.polygons:
        for li in poly.loop_indices:
            co = mesh.vertices[mesh.loops[li].vertex_index].co
            uv.data[li].uv = (co.x * 4.0, co.y * 4.0)


def make_text_mesh(name, body, size, material, collection, origin, normal=(0, 0, 1),
                   up=(0, 1, 0), extrude=0.00012, align="CENTER"):
    curve = bpy.data.curves.new(f"_tmp_{name}", type="FONT")
    curve.body = body
    curve.size = size
    curve.align_x = align
    curve.align_y = "CENTER"
    curve.extrude = extrude
    curve.resolution_u = 2
    curve.space_character = 1.04
    tmp = bpy.data.objects.new(f"_tmp_{name}", curve)
    collection.objects.link(tmp)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp, do_unlink=True)
    bpy.data.curves.remove(curve)
    nrm = Vector(normal).normalized()
    upv = Vector(up).normalized()
    right = upv.cross(nrm).normalized()
    upv = nrm.cross(right).normalized()
    origin = Vector(origin)
    mat = Matrix(((right.x, upv.x, nrm.x, origin.x),
                  (right.y, upv.y, nrm.y, origin.y),
                  (right.z, upv.z, nrm.z, origin.z),
                  (0.0, 0.0, 0.0, 1.0)))
    for v in me.vertices:
        v.co = mat @ v.co
    me.update()
    me.materials.clear()
    me.materials.append(material)
    for p in me.polygons:
        p.use_smooth = False
    obj = bpy.data.objects.new(name, me)
    collection.objects.link(obj)
    add_planar_uv(obj)
    return obj


def join_objects(objs, name, collection):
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
    for coll in list(active.users_collection):
        coll.objects.unlink(active)
    collection.objects.link(active)
    ensure_uv(active)
    return active


# ---------------------------------------------------------------------------
# Reel helpers and build
# ---------------------------------------------------------------------------

def rounded_rect_outline(w, h, r, segs=8):
    pts = []
    cx, cz = w * 0.5 - r, h * 0.5 - r
    for ang0 in (-90.0, 0.0, 90.0, 180.0):
        for s in range(segs + 1):
            a = radians(ang0 + 90.0 * s / segs)
            x = cx * (1 if ang0 in (-90.0, 0.0) else -1) + r * cos(a)
            z = cz * (1 if ang0 in (0.0, 90.0) else -1) + r * sin(a)
            pts.append((x, z))
    return pts


def make_prism_y(name, outline_xz, offset_xz, y_min, y_max, material, collection, bevel=0.002):
    n = len(outline_xz)
    verts = []
    for y in (y_min, y_max):
        for ox, oz in outline_xz:
            verts.append((offset_xz[0] + ox, y, offset_xz[1] + oz))
    faces, fuvs = [], []
    # Front and back n-gons.
    faces.append(tuple(reversed(range(n))))
    faces.append(tuple(range(n, 2 * n)))
    for face in (faces[0], faces[1]):
        fuvs.append([(verts[v][0] * 4.0, verts[v][2] * 4.0) for v in face])
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, j, n + j, n + i))
        fuvs.append([(verts[i][0] * 4.0, verts[i][1] * 4.0), (verts[j][0] * 4.0, verts[j][1] * 4.0),
                     (verts[n + j][0] * 4.0, verts[n + j][1] * 4.0), (verts[n + i][0] * 4.0, verts[n + i][1] * 4.0)])
    obj = create_mesh_object(name, verts, faces, fuvs, [0] * len(faces), [material], collection,
                             smooth=True, angle_deg=36.0)
    add_bevel(obj, bevel, 2)
    return obj


def build_reel(collection, m):
    frame, drum, crank, guide, hardware, labels = [], [], [], [], [], []
    cx, cy, cz = R_CENTER.x, R_CENTER.y, R_CENTER.z

    # --- Frame side plates -------------------------------------------------
    outline = rounded_rect_outline(0.230, 0.290, 0.035, 8)
    plate_center = (cx, cz + R_DRUM_Z)
    for side in (-1.0, 1.0):
        y_outer = cy + side * 0.089
        y_inner = cy + side * 0.081
        y_min, y_max = min(y_outer, y_inner), max(y_outer, y_inner)
        plate = make_prism_y(f"_reel_plate_{side}", outline, plate_center, y_min, y_max,
                             m["anodized_dark"], collection, bevel=0.0025)
        # Open the side plate around the drum so the flanges and wound cable stay visible.
        cutter = cylinder_between(
            f"_reel_cut_{side}", (cx, cy + side * 0.078, cz + R_DRUM_Z),
            (cx, cy + side * 0.092, cz + R_DRUM_Z), 0.086, m["anodized_dark"], collection, segs=72)
        boolean_cut(plate, cutter)
        frame.append(plate)
        # Central hub and three spokes carry the axle across the open plate.
        boss_y = cy + side * 0.093
        frame.append(cylinder_between(
            f"_reel_boss_{side}", (cx, cy + side * 0.0895, cz + R_DRUM_Z),
            (cx, boss_y, cz + R_DRUM_Z), 0.030, m["anodized_grey"], collection, segs=36, bevel=0.0015))
        for k, ang in enumerate((90.0, 210.0, 330.0)):
            a = radians(ang)
            spoke_mat = (Matrix.Translation((cx, cy + side * 0.085, cz + R_DRUM_Z))
                         @ Matrix.Rotation(-a, 4, "Y")
                         @ Matrix.Translation((0.059, 0.0, 0.0)))
            frame.append(make_box(f"_reel_spoke_{side}_{k}", (0.066, 0.009, 0.014),
                                  m["anodized_dark"], collection, spoke_mat,
                                  bevel=0.002, bevel_segments=2, uv_scale=4.0))
        # Four stainless mounting bolts around the boss.
        for k in range(4):
            a = radians(45.0 + 90.0 * k)
            px = cx + 0.024 * cos(a)
            pz = cz + R_DRUM_Z + 0.024 * sin(a)
            # Bolt axis along Y, pointing outward.
            rot = Vector((0, 0, 1)).rotation_difference(Vector((0, side, 0))).to_matrix().to_4x4()
            hardware.extend(make_hex_bolt(
                f"_reel_bolt_{side}_{k}", 0.0052, 0.0045, m["steel"], collection,
                Matrix.Translation((px, cy + side * 0.0955, pz)) @ rot,
                washer_mat=m["steel"], washer_radius=0.0075, washer_height=0.0012))
        # Rubber feet under the plate.
        for fx in (-0.075, 0.075):
            frame.append(cylinder_between(
                f"_reel_foot_{side}_{fx}", (cx + fx, cy + side * 0.085, 0.0),
                (cx + fx, cy + side * 0.085, 0.015), 0.014, m["rubber"], collection,
                segs=24, bevel=0.002))
        # Mounting bosses on the plate outer face.
        for mx, mz in ((0.095, 0.055), (0.095, 0.265), (-0.095, 0.055), (-0.095, 0.265)):
            frame.append(cylinder_between(
                f"_reel_mount_{side}_{mx}_{mz}", (cx + mx, cy + side * 0.0895, cz + mz),
                (cx + mx, cy + side * 0.095, cz + mz), 0.0065, m["steel_dark"], collection,
                segs=18, bevel=0.001))

    # --- Carry handle ------------------------------------------------------
    handle_path = [
        (cx, cy - 0.085, 0.300), (cx, cy - 0.085, 0.322), (cx, cy - 0.068, 0.336),
        (cx, cy + 0.068, 0.336), (cx, cy + 0.085, 0.322), (cx, cy + 0.085, 0.300),
    ]
    frame.append(sweep_tube("_reel_handle", catmull_rom(handle_path, 8), 0.0075,
                            m["steel"], collection, radial_segs=14, cap=True,
                            initial_normal=(1, 0, 0), uv_tile=0.04))
    frame.append(cylinder_between("_reel_handle_grip", (cx, cy - 0.055, 0.336),
                                  (cx, cy + 0.055, 0.336), 0.011, m["rubber"], collection,
                                  segs=24, bevel=0.002))

    # --- Drum and flanges --------------------------------------------------
    drum.append(cylinder_between("_reel_drum_core", (cx, cy - 0.053, cz + R_DRUM_Z),
                                 (cx, cy + 0.053, cz + R_DRUM_Z), 0.075, m["anodized_grey"],
                                 collection, segs=72))
    drum.append(cylinder_between("_reel_drum_hub", (cx, cy - 0.061, cz + R_DRUM_Z),
                                 (cx, cy + 0.061, cz + R_DRUM_Z), 0.026, m["anodized_grey"],
                                 collection, segs=40, bevel=0.0015))
    for side in (-1.0, 1.0):
        fy = cy + side * 0.056
        # Spoked flange: outer rim plus six spokes, so the wound cable stays visible.
        rim_loop = [
            (-0.0025, 0.086), (-0.0025, 0.100), (-0.0010, 0.1015), (0.0010, 0.1015),
            (0.0025, 0.100), (0.0025, 0.086),
        ]
        drum.append(revolve(f"_reel_flange_rim_{side}", rim_loop, "Y", (cx, fy, cz + R_DRUM_Z),
                            m["anodized_grey"], collection, segs=72, closed_loop=True,
                            angle_deg=40.0, uv_tile=0.04))
        for k in range(4):
            a = radians(45.0 + 90.0 * k)
            spoke_mat = (Matrix.Translation((cx, fy, cz + R_DRUM_Z))
                         @ Matrix.Rotation(-a, 4, "Y")
                         @ Matrix.Translation((0.055, 0.0, 0.0)))
            drum.append(make_box(f"_reel_flange_spoke_{side}_{k}", (0.064, 0.0045, 0.012),
                                 m["anodized_grey"], collection, spoke_mat,
                                 bevel=0.0012, bevel_segments=2, uv_scale=4.0))
    drum.append(cylinder_between("_reel_axle", (cx, cy - 0.102, cz + R_DRUM_Z),
                                 (cx, cy + 0.102, cz + R_DRUM_Z), 0.012, m["steel"],
                                 collection, segs=32))
    for side in (-1.0, 1.0):
        y0 = cy + side * 0.091
        drum.append(cylinder_between(f"_reel_washer_{side}", (cx, y0, cz + R_DRUM_Z),
                                     (cx, y0 + side * 0.0025, cz + R_DRUM_Z), 0.021, m["steel"],
                                     collection, segs=32))
        rot = Vector((0, 0, 1)).rotation_difference(Vector((0, side, 0))).to_matrix().to_4x4()
        drum.extend(make_hex_bolt(f"_reel_axle_nut_{side}", 0.016, 0.010, m["anodized_black"],
                                  collection, Matrix.Translation((cx, y0 + side * 0.007, cz + R_DRUM_Z)) @ rot,
                                  washer_mat=None))

    # --- Crank handle (front side) ----------------------------------------
    crank.append(cylinder_between("_reel_crank_hub", (cx, cy - 0.091, cz + R_DRUM_Z),
                                  (cx, cy - 0.106, cz + R_DRUM_Z), 0.021, m["anodized_black"],
                                  collection, segs=36, bevel=0.002))
    crank.append(cylinder_between("_reel_crank_boss", (cx + 0.070, cy - 0.101, cz + R_DRUM_Z),
                                  (cx + 0.070, cy - 0.113, cz + R_DRUM_Z), 0.013, m["anodized_grey"],
                                  collection, segs=28, bevel=0.002))
    crank.append(make_box("_reel_crank_arm", (0.086, 0.009, 0.017), m["steel"], collection,
                          Matrix.Translation((cx + 0.035, cy - 0.109, cz + R_DRUM_Z)),
                          bevel=0.0035, bevel_segments=2, uv_scale=5.0))
    # Rotating grip.
    crank.append(cylinder_between("_reel_crank_grip", (cx + 0.070, cy - 0.113, cz + R_DRUM_Z),
                                  (cx + 0.070, cy - 0.152, cz + R_DRUM_Z), 0.0115, m["rubber"],
                                  collection, segs=28, bevel=0.002))
    crank.append(cylinder_between("_reel_crank_grip_cap", (cx + 0.070, cy - 0.152, cz + R_DRUM_Z),
                                  (cx + 0.070, cy - 0.157, cz + R_DRUM_Z), 0.0125, m["steel"],
                                  collection, segs=28, bevel=0.0015))
    for k, off in enumerate((0.118, 0.128, 0.138)):
        crank.append(cylinder_between(f"_reel_grip_rib_{k}", (cx + 0.070, cy - off, cz + R_DRUM_Z),
                                      (cx + 0.070, cy - off - 0.002, cz + R_DRUM_Z), 0.0128,
                                      m["rubber"], collection, segs=24))
    # Crank pivot bolt.
    rot = Vector((0, 0, 1)).rotation_difference(Vector((0, -1, 0))).to_matrix().to_4x4()
    hardware.extend(make_hex_bolt("_reel_crank_bolt", 0.0075, 0.006, m["steel"], collection,
                                  Matrix.Translation((cx, cy - 0.107, cz + R_DRUM_Z)) @ rot,
                                  washer_mat=m["steel"], washer_radius=0.0105, washer_height=0.0015))

    # --- Cable guide with roller ------------------------------------------
    arm_path = [
        (cx + 0.090, cy - 0.089, cz + 0.125), (cx + 0.103, cy - 0.094, cz + 0.125),
        (cx + 0.118, cy - 0.098, cz + 0.116),
    ]
    guide.append(sweep_tube("_reel_guide_arm", catmull_rom(arm_path, 8), 0.0055,
                            m["steel"], collection, radial_segs=14, cap=True,
                            initial_normal=(0, 0, 1), uv_tile=0.04))
    gx, gy, gz = cx + 0.125, cy - 0.098, cz + 0.118
    for side in (-1.0, 1.0):
        guide.append(make_box(f"_reel_guide_fork_{side}", (0.026, 0.004, 0.032), m["steel"],
                              collection, Matrix.Translation((gx + 0.002, gy + side * 0.018, gz - 0.002)),
                              bevel=0.0015, bevel_segments=2, uv_scale=5.0))
    guide.append(cylinder_between("_reel_guide_roller", (gx, gy - 0.0155, gz),
                                  (gx, gy + 0.0155, gz), 0.010, m["polymer"], collection,
                                  segs=32, bevel=0.0015))
    guide.append(cylinder_between("_reel_guide_axle", (gx + 0.003, gy - 0.021, gz),
                                  (gx + 0.003, gy + 0.021, gz), 0.0032, m["steel"], collection, segs=18))
    # Retaining bail over the roller.
    bail = [(gx, gy - 0.018, gz + 0.012), (gx, gy - 0.014, gz + 0.027),
            (gx, gy + 0.014, gz + 0.027), (gx, gy + 0.018, gz + 0.012)]
    guide.append(sweep_tube("_reel_guide_bail", catmull_rom(bail, 8), 0.0022, m["steel"],
                            collection, radial_segs=10, cap=True, initial_normal=(1, 0, 0)))
    # Adjustment knob on top of the fork.
    guide.append(make_knurled_knob("_reel_guide_knob", 0.009, 0.010, m["anodized_black"],
                                   collection, Matrix.Translation((gx + 0.002, gy, gz + 0.014)),
                                   flutes=14))
    guide.append(cylinder_between("_reel_guide_knob_screw", (gx + 0.002, gy, gz + 0.024),
                                  (gx + 0.002, gy, gz + 0.026), 0.0035, m["steel"], collection, segs=18))

    # --- Label plate -------------------------------------------------------
    label_y = cy - 0.0915
    labels.append(make_box("_reel_label_plate", (0.094, 0.0016, 0.026), m["anodized_black"],
                           collection, Matrix.Translation((cx, label_y, 0.262)),
                           bevel=0.0012, bevel_segments=2, uv_scale=4.0))
    labels.append(make_text_mesh("_reel_label_1", "VP-50 FIELD REEL", 0.0048, m["label_white"],
                                 collection, (cx, label_y - 0.0012, 0.2672), normal=(0, -1, 0), up=(0, 0, 1)))
    labels.append(make_text_mesh("_reel_label_2", "50 m  /  5 mm CABLE", 0.0034, m["label_white"],
                                 collection, (cx, label_y - 0.0012, 0.2572), normal=(0, -1, 0), up=(0, 0, 1)))

    objs = {
        "Reel_Frame": join_objects(frame, "Reel_Frame", collection),
        "Reel_Drum": join_objects(drum, "Reel_Drum", collection),
        "Reel_Crank": join_objects(crank, "Reel_Crank", collection),
        "Reel_CableGuide": join_objects(guide, "Reel_CableGuide", collection),
        "Reel_Hardware": join_objects(hardware, "Reel_Hardware", collection),
        "Reel_Labels": join_objects(labels, "Reel_Labels", collection),
    }
    guide_contact = Vector((gx, gy, gz + 0.010 + R_CABLE))
    return objs, guide_contact


# ---------------------------------------------------------------------------
# Deployment weight
# ---------------------------------------------------------------------------

def build_weight(collection, m):
    body, hardware, labels = [], [], []
    hx, hy, hz = H_ROOT.x, H_ROOT.y, H_ROOT.z
    cx = hx + 0.032

    # Split collar around the main housing behind the nameplate.
    collar_loop = [
        (-0.0130, 0.0142), (-0.0130, 0.0180), (-0.0115, 0.0185), (0.0115, 0.0185),
        (0.0130, 0.0180), (0.0130, 0.0142),
    ]
    body.append(revolve("_weight_collar", collar_loop, "X", (cx, hy, hz), m["anodized_black"],
                        collection, segs=64, closed_loop=True, angle_deg=36.0))
    liner_loop = [(-0.0115, 0.0140), (-0.0115, 0.0144), (0.0115, 0.0144), (0.0115, 0.0140)]
    body.append(revolve("_weight_liner", liner_loop, "X", (cx, hy, hz), m["rubber"],
                        collection, segs=48, closed_loop=True, angle_deg=42.0))
    # Top clamp lug, lifting boss and eye.
    body.append(make_box("_weight_lug", (0.018, 0.014, 0.012), m["anodized_black"], collection,
                         Matrix.Translation((cx, hy, hz + 0.0245)), bevel=0.0025, bevel_segments=2))
    body.append(cylinder_between("_weight_eye_boss", (cx, hy, hz + 0.0305), (cx, hy, hz + 0.037),
                                 0.0048, m["steel"], collection, segs=20, bevel=0.001))
    eye_loop = [(0.0020 * sin(2.0 * pi * i / 24.0), 0.0080 + 0.0020 * cos(2.0 * pi * i / 24.0))
                for i in range(24)]
    body.append(revolve("_weight_eye", eye_loop, "Y", (cx, hy, hz + 0.045), m["steel"],
                        collection, segs=32, closed_loop=True, angle_deg=50.0, uv_tile=0.02))
    # Clamp bolt and thumb nut through the lug.
    rot = Vector((0, 0, 1)).rotation_difference(Vector((0, 1, 0))).to_matrix().to_4x4()
    hardware.extend(make_hex_bolt("_weight_bolt", 0.0042, 0.004, m["steel"], collection,
                                  Matrix.Translation((cx, hy + 0.0085, hz + 0.0245)) @ rot,
                                  washer_mat=m["steel"], washer_radius=0.0062, washer_height=0.001))
    rot_neg = Vector((0, 0, 1)).rotation_difference(Vector((0, -1, 0))).to_matrix().to_4x4()
    hardware.append(make_knurled_knob("_weight_thumb_nut", 0.0068, 0.007, m["anodized_black"],
                                      collection, Matrix.Translation((cx, hy - 0.007, hz + 0.0245)) @ rot_neg,
                                      flutes=16))
    # Saddle web between collar and ballast.
    body.append(make_box("_weight_saddle", (0.026, 0.024, 0.013), m["anodized_black"], collection,
                         Matrix.Translation((cx, hy, hz - 0.017)), bevel=0.003, bevel_segments=2))
    # Streamlined 316L ballast, resting on the bench at Z = 0.
    ballast_origin = (cx, hy, hz - 0.030)
    ballast_profile = [
        (-0.0375, 0.0000), (-0.0375, 0.0100), (-0.0362, 0.0132), (-0.0338, 0.0152),
        (-0.0300, 0.0160), (0.0300, 0.0160), (0.0338, 0.0152), (0.0362, 0.0132),
        (0.0375, 0.0100), (0.0375, 0.0000),
    ]
    body.append(revolve("_weight_ballast", ballast_profile, "X", ballast_origin, m["steel"],
                        collection, segs=64, angle_deg=40.0, uv_tile=0.04))
    for k, bx in enumerate((-0.0315, 0.0315)):
        body.append(cylinder_between(f"_weight_bumper_{k}", (cx + bx - 0.003, hy, hz - 0.030),
                                     (cx + bx + 0.003, hy, hz - 0.030), 0.0168, m["rubber"],
                                     collection, segs=40, bevel=0.001))
    # Mass label on the front of the ballast.
    labels.append(make_box("_weight_label_plate", (0.028, 0.0012, 0.011), m["anodized_black"],
                           collection, Matrix.Translation((cx, hy - 0.0166, hz - 0.030)),
                           bevel=0.0008, bevel_segments=2))
    labels.append(make_text_mesh("_weight_label", "0.4 kg", 0.0042, m["label_white"], collection,
                                 (cx, hy - 0.0174, hz - 0.030), normal=(0, -1, 0), up=(0, 0, 1)))
    return {
        "Weight_Body": join_objects(body, "Weight_Body", collection),
        "Weight_Hardware": join_objects(hardware, "Weight_Hardware", collection),
        "Weight_Labels": join_objects(labels, "Weight_Labels", collection),
    }


# ---------------------------------------------------------------------------
# Recorder helpers and build
# ---------------------------------------------------------------------------

def make_screen(name, center, width, height, thickness, material, collection):
    hw, hh, ht = width * 0.5, height * 0.5, thickness * 0.5
    cx, cy, cz = center
    local = [(-hw, -hh, -ht), (hw, -hh, -ht), (hw, hh, -ht), (-hw, hh, -ht),
             (-hw, -hh, ht), (hw, -hh, ht), (hw, hh, ht), (-hw, hh, ht)]
    faces = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6), (1, 2, 6, 5), (3, 0, 4, 7)]
    top_uv = [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]
    fuvs = []
    for fi, face in enumerate(faces):
        if fi == 1:
            fuvs.append(top_uv)
        else:
            fuvs.append([(0.0, 0.0)] * len(face))
    verts = [(cx + v[0], cy + v[1], cz + v[2]) for v in local]
    return create_mesh_object(name, verts, faces, fuvs, [0] * 6, [material], collection,
                              smooth=False, angle_deg=30.0)


def make_triangle_icon(name, origin, size, material, collection, direction=1.0):
    ox, oy, oz = origin
    s = size
    local = [(-s * 0.55, -s * 0.55, 0.0), (s * 0.55 * direction, 0.0, 0.0), (-s * 0.55, s * 0.55, 0.0)]
    verts = [(ox + v[0], oy + v[1], oz + v[2]) for v in local]
    top = len(verts)
    verts += [(ox + v[0], oy + v[1], oz + 0.00035) for v in local]
    faces = [(0, 1, 2), (5, 4, 3), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)]
    fuvs = [[(0.5, 0.5)] * len(f) for f in faces]
    return create_mesh_object(name, verts, faces, fuvs, [0] * len(faces), [material], collection,
                              smooth=False, angle_deg=30.0)


def build_recorder(collection, m):
    body, controls, connectors, labels = [], [], [], []
    rx, ry = REC_CENTER.x, REC_CENTER.y
    top_z = REC_TOP_Z

    # Chassis and top panel.
    body.append(make_box("_rec_body", (0.190, 0.115, 0.045), m["anodized_dark"], collection,
                         Matrix.Translation((rx, ry, 0.0225)), bevel=0.006, bevel_segments=3, uv_scale=4.0))
    body.append(make_box("_rec_panel", (0.174, 0.100, 0.002), m["anodized_grey"], collection,
                         Matrix.Translation((rx, ry, 0.0462)), bevel=0.0015, bevel_segments=2, uv_scale=4.0))
    # Rubber corner bumpers and side grips.
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            body.append(make_box(f"_rec_bumper_{sx}_{sy}", (0.030, 0.030, 0.050), m["rubber"], collection,
                                 Matrix.Translation((rx + sx * 0.085, ry + sy * 0.048, 0.025)),
                                 bevel=0.008, bevel_segments=3, uv_scale=6.0))
        body.append(make_box(f"_rec_grip_{sx}", (0.006, 0.060, 0.026), m["rubber"], collection,
                             Matrix.Translation((rx + sx * 0.097, ry, 0.025)),
                             bevel=0.003, bevel_segments=2, uv_scale=6.0))
    # Display bezel and screen.
    body.append(make_box("_rec_bezel", (0.088, 0.058, 0.003), m["polymer"], collection,
                         Matrix.Translation((0.144, -0.105, 0.0482)), bevel=0.002, bevel_segments=2, uv_scale=6.0))
    display = make_screen("Recorder_Display", (0.144, -0.105, 0.0501), 0.080, 0.050, 0.0008,
                          m["display"], collection)

    # --- Rotary controls ---------------------------------------------------
    for k, (kx, ky, kr, kh, angle) in enumerate((
        (0.215, -0.115, 0.012, 0.012, 25.0),
        (0.215, -0.078, 0.012, 0.012, -20.0),
        (0.250, -0.098, 0.009, 0.010, 10.0),
    )):
        controls.append(cylinder_between(f"_rec_knob_ring_{k}", (kx, ky, REC_PANEL_Z),
                                         (kx, ky, REC_PANEL_Z + 0.002), kr + 0.0015,
                                         m["steel"], collection, segs=32, bevel=0.0005))
        controls.append(make_knurled_knob(f"_rec_knob_{k}", kr, kh, m["anodized_black"], collection,
                                          Matrix.Translation((kx, ky, REC_PANEL_Z + 0.0015)), flutes=18))
        ind = Matrix.Translation((kx, ky, REC_PANEL_Z + 0.0015 + kh + 0.0002)) \
            @ Matrix.Rotation(radians(angle), 4, "Z") @ Matrix.Translation((0.0, -(kr * 0.58), 0.0))
        controls.append(make_box(f"_rec_knob_indicator_{k}", (0.0016, kr * 0.95, 0.0008),
                                 m["label_white"], collection, ind, bevel=0.0003, bevel_segments=1))

    # --- Transport buttons ------------------------------------------------
    controls.append(cylinder_between("_rec_btn_rec_ring", (0.116, -0.143, REC_PANEL_Z),
                                     (0.116, -0.143, REC_PANEL_Z + 0.0018), 0.0092, m["steel"],
                                     collection, segs=32, bevel=0.0005))
    controls.append(cylinder_between("_rec_btn_rec", (0.116, -0.143, REC_PANEL_Z + 0.0018),
                                     (0.116, -0.143, REC_PANEL_Z + 0.006), 0.0072, m["anodized_red"],
                                     collection, segs=32, bevel=0.0012))
    controls.append(make_box("_rec_btn_stop", (0.011, 0.011, 0.0032), m["polymer"], collection,
                             Matrix.Translation((0.137, -0.143, REC_PANEL_Z + 0.0022)),
                             bevel=0.001, bevel_segments=2, uv_scale=6.0))
    controls.append(make_box("_rec_icon_stop", (0.0045, 0.0045, 0.0005), m["label_white"], collection,
                             Matrix.Translation((0.137, -0.143, REC_PANEL_Z + 0.0040)), bevel=0.0))
    controls.append(cylinder_between("_rec_btn_play", (0.158, -0.143, REC_PANEL_Z),
                                     (0.158, -0.143, REC_PANEL_Z + 0.0035), 0.0065, m["polymer"],
                                     collection, segs=32, bevel=0.001))
    controls.append(make_triangle_icon("_rec_icon_play", (0.158, -0.143, REC_PANEL_Z + 0.0036),
                                       0.0055, m["label_white"], collection, direction=1.0))
    controls.append(cylinder_between("_rec_btn_rew", (0.179, -0.143, REC_PANEL_Z),
                                     (0.179, -0.143, REC_PANEL_Z + 0.0035), 0.0065, m["polymer"],
                                     collection, segs=32, bevel=0.001))
    controls.append(make_triangle_icon("_rec_icon_rew_1", (0.183, -0.143, REC_PANEL_Z + 0.0036),
                                       0.0042, m["label_white"], collection, direction=-1.0))
    controls.append(make_triangle_icon("_rec_icon_rew_2", (0.179, -0.143, REC_PANEL_Z + 0.0036),
                                       0.0042, m["label_white"], collection, direction=-1.0))
    # Power button, LED and hold switch.
    controls.append(cylinder_between("_rec_btn_power", (0.258, -0.135, REC_PANEL_Z),
                                     (0.258, -0.135, REC_PANEL_Z + 0.004), 0.0052, m["polymer"],
                                     collection, segs=28, bevel=0.001))
    controls.append(cylinder_between("_rec_led", (0.258, -0.123, REC_PANEL_Z),
                                     (0.258, -0.123, REC_PANEL_Z + 0.0014), 0.0018, m["led_green"],
                                     collection, segs=16, bevel=0.0004))
    controls.append(make_box("_rec_hold_switch", (0.0045, 0.018, 0.008), m["polymer"], collection,
                             Matrix.Translation((rx + 0.097, -0.120, 0.028)),
                             bevel=0.0012, bevel_segments=2, uv_scale=6.0))
    controls.append(make_box("_rec_hold_slider", (0.0048, 0.008, 0.005), m["anodized_grey"], collection,
                             Matrix.Translation((rx + 0.100, -0.124, 0.028)),
                             bevel=0.001, bevel_segments=2, uv_scale=6.0))

    # --- Front panel connections -----------------------------------------
    # XLR input: panel flange, female shell, mated male plug, locking ring, boot.
    connectors.append(make_box("_rec_xlr_flange", (0.030, 0.002, 0.030), m["steel"], collection,
                               Matrix.Translation((0.120, -0.1585, Z_CONN)),
                               bevel=0.003, bevel_segments=2, uv_scale=5.0))
    connectors.append(cylinder_between("_rec_xlr_female", (0.120, -0.1585, Z_CONN),
                                       (0.120, -0.178, Z_CONN), 0.0105, m["anodized_black"],
                                       collection, segs=32, bevel=0.001))
    connectors.append(cylinder_between("_rec_xlr_ring", (0.120, -0.162, Z_CONN),
                                       (0.120, -0.168, Z_CONN), 0.0122, m["steel"],
                                       collection, segs=32, bevel=0.001))
    connectors.append(cylinder_between("_rec_xlr_male", (0.120, -0.176, Z_CONN),
                                       (0.120, -0.198, Z_CONN), 0.0115, m["anodized_dark"],
                                       collection, segs=32, bevel=0.001))
    rot_neg_y = Vector((0, 0, 1)).rotation_difference(Vector((0, -1, 0))).to_matrix().to_4x4()
    connectors.append(make_knurled_knob("_rec_xlr_lock", 0.0135, 0.010, m["anodized_black"], collection,
                                        Matrix.Translation((0.120, -0.178, Z_CONN)) @ rot_neg_y,
                                        flutes=20))
    connectors.append(make_box("_rec_xlr_latch", (0.006, 0.012, 0.003), m["steel"], collection,
                               Matrix.Translation((0.120, -0.187, Z_CONN + 0.012)),
                               bevel=0.0008, bevel_segments=1))
    xlr_boot = [(0.0048, 0.0), (0.0058, 0.003), (0.0072, 0.006), (0.0062, 0.009),
                (0.0082, 0.013), (0.0072, 0.017), (0.0092, 0.021), (0.0092, 0.024)]
    xlr_profile = [(a, r) for r, a in xlr_boot]
    connectors.append(revolve("_rec_xlr_boot", xlr_profile, "Y", (0.120, -0.222, Z_CONN), m["rubber"],
                              collection, segs=32, angle_deg=42.0, uv_tile=0.025))
    # 3.5 mm headphone output with mated plug and boot.
    connectors.append(cylinder_between("_rec_phone_jack", (0.240, -0.1585, Z_CONN),
                                       (0.240, -0.1615, Z_CONN), 0.0062, m["steel"],
                                       collection, segs=28, bevel=0.0008))
    connectors.append(cylinder_between("_rec_phone_plug", (0.240, -0.1615, Z_CONN),
                                       (0.240, -0.172, Z_CONN), 0.0032, m["steel"],
                                       collection, segs=20))
    hp_boot = [(0.0028, 0.0), (0.0036, 0.003), (0.0050, 0.006), (0.0040, 0.009),
               (0.0056, 0.012), (0.0046, 0.015), (0.0054, 0.018), (0.0050, 0.020)]
    hp_profile = [(a, r) for r, a in hp_boot]
    connectors.append(revolve("_rec_phone_boot", hp_profile, "Y", (0.240, -0.192, Z_CONN), m["rubber"],
                              collection, segs=24, angle_deg=42.0, uv_tile=0.02))
    # Sealed USB-C and DC input caps on the right side.
    for k, cy_cap in enumerate((-0.075, -0.115)):
        body.append(make_box(f"_rec_side_cap_{k}", (0.004, 0.016, 0.009), m["rubber"], collection,
                             Matrix.Translation((rx + 0.098, cy_cap, 0.022)),
                             bevel=0.002, bevel_segments=2, uv_scale=6.0))

    # --- Panel labels ------------------------------------------------------
    lz = REC_PANEL_Z + 0.00025
    def label(body_text, x, y, size, mat=m["label_white"]):
        return make_text_mesh(f"_rec_label_{len(labels)}", body_text, size, mat, collection,
                              (x, y, lz), normal=(0, 0, 1), up=(0, 1, 0))

    labels.append(label("VP-FR4", 0.116, -0.057, 0.0055))
    labels.append(label("FIELD RECORDER", 0.116, -0.066, 0.0027))
    labels.append(label("CH1 HYDRO", 0.120, -0.1515, 0.0029))
    labels.append(label("PHONES", 0.240, -0.1515, 0.0029))
    labels.append(label("GAIN", 0.215, -0.0965, 0.0026))
    labels.append(label("PHONES", 0.250, -0.0775, 0.0025))
    labels.append(label("REC", 0.116, -0.1345, 0.0025, m["label_red"]))
    labels.append(label("STOP", 0.137, -0.1345, 0.0025))
    labels.append(label("PLAY", 0.158, -0.1345, 0.0025))
    labels.append(label("REW", 0.179, -0.1345, 0.0025))
    labels.append(label("PWR", 0.258, -0.1455, 0.0024))
    labels.append(label("USB", 0.262, -0.075, 0.0024))
    labels.append(label("DC", 0.262, -0.115, 0.0024))
    labels.append(label("HOLD", 0.258, -0.067, 0.0024))

    return {
        "Recorder_Body": join_objects(body, "Recorder_Body", collection),
        "Recorder_Display": display,
        "Recorder_Controls": join_objects(controls, "Recorder_Controls", collection),
        "Recorder_Connectors": join_objects(connectors, "Recorder_Connectors", collection),
        "Recorder_Labels": join_objects(labels, "Recorder_Labels", collection),
    }


# ---------------------------------------------------------------------------
# Headphones
# ---------------------------------------------------------------------------

def revolve_along(name, profile, origin, direction, material, collection, segs=32,
                  closed_loop=False, cap_start=True, cap_end=True, smooth=True,
                  angle_deg=40.0, u_repeat=2.0, uv_tile=0.03):
    obj = revolve(name, profile, "Z", (0.0, 0.0, 0.0), material, collection, segs=segs,
                  closed_loop=closed_loop, cap_start=cap_start, cap_end=cap_end,
                  smooth=smooth, angle_deg=angle_deg, u_repeat=u_repeat, uv_tile=uv_tile)
    axis = Vector(direction).normalized()
    quat = Vector((0, 0, 1)).rotation_difference(axis)
    mat = Matrix.Translation(Vector(origin)) @ quat.to_matrix().to_4x4()
    for v in obj.data.vertices:
        v.co = mat @ v.co
    obj.data.update()
    return obj


def build_headphones(collection, m):
    body, labels = [], []
    hp_x, hp_y = HP_CENTER.x, HP_CENTER.y
    cup_z = 0.048
    hp_cable_start = Vector((hp_x - 0.075, hp_y - 0.020, 0.0025))

    for side in (-1.0, 1.0):
        cup_x = hp_x + side * 0.075
        # Closed-back cup shell.
        inner_x = cup_x - side * 0.013
        outer_x = cup_x + side * 0.013
        body.append(cylinder_between(f"_hp_cup_{side}", (inner_x, hp_y, cup_z),
                                     (outer_x, hp_y, cup_z), 0.040, m["anodized_dark"],
                                     collection, segs=48, bevel=0.003))
        # Outer accent ring, center cap and channel ring.
        body.append(cylinder_between(f"_hp_accent_{side}", (outer_x, hp_y, cup_z),
                                     (outer_x + side * 0.0025, hp_y, cup_z), 0.030, m["steel"],
                                     collection, segs=48, bevel=0.0008))
        body.append(cylinder_between(f"_hp_cap_{side}", (outer_x + side * 0.0025, hp_y, cup_z),
                                     (outer_x + side * 0.0055, hp_y, cup_z), 0.014, m["anodized_black"],
                                     collection, segs=32, bevel=0.0015))
        ring_mat = m["anodized_blue"] if side < 0 else m["anodized_red"]
        ring_loop = [(0.0016 * sin(2.0 * pi * i / 20.0), 0.019 + 0.0016 * cos(2.0 * pi * i / 20.0))
                     for i in range(20)]
        body.append(revolve(f"_hp_channel_ring_{side}", ring_loop, "X",
                            (outer_x + side * 0.0038, hp_y, cup_z), ring_mat, collection,
                            segs=32, closed_loop=True, angle_deg=50.0, uv_tile=0.02))
        labels.append(make_text_mesh(
            f"_hp_lr_{side}", "L" if side < 0 else "R", 0.014, m["label_white"], collection,
            (outer_x + side * 0.0062, hp_y, cup_z), normal=(side, 0, 0), up=(0, 0, 1)))
        # Leatherette cushion on the inner face.
        cushion = [
            (-0.013, 0.026), (-0.015, 0.028), (-0.018, 0.036), (-0.022, 0.044),
            (-0.027, 0.048), (-0.033, 0.047), (-0.037, 0.043), (-0.039, 0.037),
            (-0.039, 0.030), (-0.036, 0.025), (-0.030, 0.023), (-0.020, 0.023),
        ]
        if side < 0:
            cushion = [(-a, r) for a, r in cushion]
        body.append(revolve(f"_hp_cushion_{side}", cushion, "X", (cup_x, hp_y, cup_z),
                            m["leatherette"], collection, segs=48, closed_loop=True, angle_deg=50.0))
        # Driver grille on the inner face.
        gx0 = cup_x - side * 0.014
        gx1 = cup_x - side * 0.016
        body.append(cylinder_between(f"_hp_driver_{side}", (gx0, hp_y, cup_z),
                                     (gx1, hp_y, cup_z), 0.023, m["driver"], collection, segs=40))
        body.append(cylinder_between(f"_hp_driver_dot_{side}", (gx1, hp_y, cup_z),
                                     (gx1 - side * 0.001, hp_y, cup_z), 0.0045, m["steel"],
                                     collection, segs=20, bevel=0.0005))
        # Yoke over the top of the cup.
        arc = []
        for i in range(21):
            t = pi * i / 20.0
            arc.append((cup_x, hp_y + 0.045 * cos(t), cup_z + 0.047 * sin(t)))
        body.append(sweep_tube(f"_hp_yoke_{side}", arc, 0.0035, m["steel"], collection,
                               radial_segs=12, cap=True, initial_normal=(1, 0, 0), uv_tile=0.03))
        for py in (-0.045, 0.045):
            body.append(cylinder_between(f"_hp_pivot_{side}_{py}", (cup_x - 0.005, hp_y + py, cup_z),
                                         (cup_x + 0.005, hp_y + py, cup_z), 0.0052,
                                         m["anodized_black"], collection, segs=20, bevel=0.001))
        # Hinge, slider and slider block.
        body.append(make_box(f"_hp_hinge_{side}", (0.012, 0.018, 0.012), m["anodized_black"], collection,
                             Matrix.Translation((cup_x, hp_y, 0.097)), bevel=0.003, bevel_segments=2))
        body.append(make_box(f"_hp_slider_{side}", (0.006, 0.012, 0.044), m["steel"], collection,
                             Matrix.Translation((cup_x, hp_y, 0.117)), bevel=0.0015, bevel_segments=2))
        body.append(make_box(f"_hp_slider_block_{side}", (0.012, 0.016, 0.012), m["anodized_black"], collection,
                             Matrix.Translation((cup_x, hp_y, 0.108)), bevel=0.002, bevel_segments=2))

    # Headband arc and padded sleeve.
    band = []
    for i in range(33):
        t = pi - pi * i / 32.0
        band.append((hp_x + 0.075 * cos(t), hp_y, 0.138 + 0.060 * sin(t)))
    body.append(sweep_tube("_hp_headband", band, 0.0055, m["steel"], collection,
                           radial_segs=14, cap=True, initial_normal=(0, 1, 0), uv_tile=0.03))
    pad = []
    for i in range(21):
        t = 0.25 * pi + 0.50 * pi * i / 20.0
        pad.append((hp_x + 0.075 * cos(t), hp_y, 0.138 + 0.060 * sin(t) + 0.002))
    body.append(sweep_tube("_hp_headband_pad", pad, 0.013, m["leatherette"], collection,
                           radial_segs=16, radius_b=0.0075, cap=True,
                           initial_normal=(0, 1, 0), uv_tile=0.03))
    # Cable exit boot on the left cup.
    exit_boot = [(0.0, 0.0030), (0.003, 0.0045), (0.006, 0.0055), (0.009, 0.0045), (0.011, 0.0065)]
    body.append(revolve("_hp_exit_boot", [(a, r) for r, a in exit_boot], "Z", hp_cable_start,
                        m["rubber"], collection, segs=24, angle_deg=42.0, uv_tile=0.02))

    return {
        "Headphones_Body": join_objects(body, "Headphones_Body", collection),
        "Headphones_Labels": join_objects(labels, "Headphones_Labels", collection),
    }, hp_cable_start


# ---------------------------------------------------------------------------
# Inline waterproof connector and cables
# ---------------------------------------------------------------------------

def build_inline_connector(collection, m, free_end, tangent):
    parts = []
    axis = Vector((tangent.x, tangent.y, 0.0)).normalized()
    center = Vector((free_end.x, free_end.y, 0.012)) + axis * 0.032
    q = Vector((0, 0, 1)).rotation_difference(axis).to_matrix().to_4x4()

    parts.append(cylinder_between("_inline_body", center - axis * 0.030, center + axis * 0.030,
                                  0.011, m["anodized_dark"], collection, segs=36, bevel=0.0015))
    parts.append(make_knurled_knob("_inline_lock", 0.013, 0.018, m["anodized_black"], collection,
                                   Matrix.Translation(center - axis * 0.009) @ q, flutes=20))
    for k, off in enumerate((-0.021, 0.021)):
        parts.append(cylinder_between(f"_inline_ring_{k}", center + axis * (off - 0.0015),
                                      center + axis * (off + 0.0015), 0.0119, m["steel"],
                                      collection, segs=36, bevel=0.0006))
    parts.append(cylinder_between("_inline_band", center + axis * 0.024, center + axis * 0.0265,
                                  0.0116, m["anodized_blue"], collection, segs=36))
    # Gland nut at the rear and right-angle rubber boot up to the original cable end.
    parts.append(make_knurled_knob("_inline_rear_gland", 0.0092, 0.008, m["anodized_grey"], collection,
                                   Matrix.Translation(center - axis * 0.038) @ q, flutes=16))
    rear_pts = [
        free_end + axis * 0.001,
        free_end + axis * 0.010 + Vector((0, 0, -0.006)),
        free_end + axis * 0.015 + Vector((0, 0, -0.016)),
        center - axis * 0.030 + Vector((0, 0, 0.006)),
        center - axis * 0.032,
    ]
    parts.append(sweep_tube("_inline_rear_boot", catmull_rom(rear_pts, 10), 0.0065, m["rubber"],
                            collection, radial_segs=14, cap=True, initial_normal=(0, 0, 1), uv_tile=0.025))
    # Ribbed front strain-relief boot along the connector axis.
    boot_profile = [
        (0.0, 0.0090), (0.004, 0.0090), (0.006, 0.0075), (0.009, 0.0086),
        (0.012, 0.0074), (0.015, 0.0082), (0.018, 0.0068), (0.022, 0.0048),
    ]
    parts.append(revolve_along("_inline_front_boot", boot_profile, center + axis * 0.030, axis,
                                m["rubber"], collection, segs=28, angle_deg=42.0, uv_tile=0.025))
    cable_start = center + axis * 0.052
    obj = join_objects(parts, "Inline_Connector", collection)
    return obj, cable_start


def concat_paths(*paths):
    out = []
    for path in paths:
        for p in path:
            p = Vector(p)
            if not out or (p - out[-1]).length > 1e-6:
                out.append(p)
    return out


def build_main_cable(collection, m, cable_start, guide_contact, cable_end):
    drum_center = R_CENTER + Vector((0.0, 0.0, R_DRUM_Z))
    r_h = 0.075 + R_CABLE
    theta0 = radians(-45.0)
    y0, y1 = R_CENTER.y - 0.040, R_CENTER.y + 0.040
    turns = 10
    n_per_turn = 24

    helix = []
    for i in range(turns * n_per_turn + 1):
        t = i / (turns * n_per_turn)
        theta = theta0 - 2.0 * pi * turns * t
        y = y0 + (y1 - y0) * t
        helix.append(drum_center + Vector((r_h * cos(theta), y - drum_center.y, r_h * sin(theta))))
    helix_start, helix_end = helix[0], helix[-1]

    d0 = (guide_contact - cable_start).normalized()
    p0 = cable_start
    p1 = cable_start + d0 * 0.032 + Vector((0.0, 0.0, -0.006))
    seg1 = catmull_rom([
        p0, p1, Vector((-0.112, 0.010, 0.0035)), Vector((-0.130, 0.008, 0.006)),
        Vector((-0.140, 0.004, 0.040)), Vector((-0.144, 0.002, 0.100)),
        guide_contact + Vector((0.0, 0.0, 0.010)), guide_contact,
    ], 12)
    seg2 = catmull_rom([
        guide_contact, guide_contact + Vector((-0.012, 0.003, 0.008)),
        Vector((-0.178, 0.018, 0.128)), Vector((-0.198, 0.038, 0.112)), helix_start,
    ], 14)
    seg3 = catmull_rom([
        helix_end, Vector((-0.225, 0.160, 0.085)), Vector((-0.225, 0.150, 0.055)),
        Vector((-0.205, 0.115, 0.025)), Vector((-0.180, 0.075, 0.008)),
        Vector((-0.145, 0.030, 0.0035)), Vector((-0.075, -0.020, 0.0035)),
        Vector((0.020, -0.105, 0.0035)), Vector((0.070, -0.155, 0.0035)),
        Vector((0.100, -0.200, 0.010)), Vector((0.120, -0.245, 0.023)), cable_end,
    ], 14)
    path = resample_polyline(concat_paths(seg1, seg2, helix, seg3), spacing=0.005)
    obj = sweep_tube("FieldKit_Cable_Main", path, R_CABLE, m["cable"], collection,
                     radial_segs=12, cap=True, initial_normal=(0, 0, 1), uv_tile=0.045)
    length = sum((path[i] - path[i - 1]).length for i in range(1, len(path)))
    return obj, length, {
        "start": list(cable_start), "end": list(cable_end),
        "helix_start": list(helix_start), "helix_end": list(helix_end),
        "guide_contact": list(guide_contact), "helix_radius_m": r_h,
        "turns": turns,
    }


def build_headphone_cable(collection, m, hp_start, hp_end):
    a = Vector((0.160, 0.070, 0.0085))
    b = Vector((0.205, 0.030, 0.0085))
    turns = 8
    radius = 0.006
    n_per_turn = 24
    axis = (b - a).normalized()
    u = axis.cross(Vector((0, 0, 1))).normalized()
    v = axis.cross(u).normalized()
    helix = []
    for i in range(turns * n_per_turn + 1):
        t = i / (turns * n_per_turn)
        angle = 2.0 * pi * turns * t
        helix.append(a.lerp(b, t) + (u * cos(angle) + v * sin(angle)) * radius)
    h0, h1 = helix[0], helix[-1]
    tan0 = ((b - a) + v * (2.0 * pi * turns * radius)).normalized()
    tan1 = tan0
    lead_in = h0 - tan0 * 0.018
    lead_out = h1 + tan1 * 0.018
    seg1 = catmull_rom([hp_start, Vector((0.162, 0.080, 0.005)), lead_in], 12)
    seg3 = catmull_rom([
        lead_out, Vector((0.245, 0.002, 0.004)), Vector((0.285, -0.020, 0.0025)),
        Vector((0.300, -0.075, 0.0025)), Vector((0.300, -0.130, 0.0025)),
        Vector((0.285, -0.180, 0.004)), Vector((0.260, -0.235, 0.013)),
        Vector((0.245, -0.240, 0.020)), hp_end,
    ], 14)
    path = resample_polyline(concat_paths(seg1, helix, seg3), spacing=0.0035)
    obj = sweep_tube("Headphones_Cable", path, HP_CABLE_R, m["cable"], collection,
                     radial_segs=10, cap=True, initial_normal=(0, 0, 1), uv_tile=0.03)
    length = sum((path[i] - path[i - 1]).length for i in range(1, len(path)))
    return obj, length, {"start": list(hp_start), "end": list(hp_end), "coil_turns": turns,
                         "coil_radius_m": radius}


# ---------------------------------------------------------------------------
# Hydrophone import and diagnostics
# ---------------------------------------------------------------------------

def import_hydrophone(scene, hydro_col):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(HYDROPHONE_GLB))
    imported = [o for o in bpy.data.objects if o not in before]
    for o in imported:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        hydro_col.objects.link(o)
    root = bpy.data.objects.get("Hydrophone_H28")
    if root is None:
        raise RuntimeError("Hydrophone_H28 root missing after GLB import")
    root.location = H_ROOT
    bpy.context.view_layer.update()
    cable = bpy.data.objects.get("Cable_MarineGrade")
    if cable is None:
        raise RuntimeError("Cable_MarineGrade missing after GLB import")
    world_verts = [cable.matrix_world @ v.co for v in cable.data.vertices]
    # The cable is a closed arc that curls back on itself. Its capped free end
    # is the documented end of the centreline at local (187.0, 104.5, -11.5) mm,
    # not the widest point of the arc (local X ~250 mm). Verify against the
    # imported mesh, then use the centreline tangent at that end.
    expected_local = Vector((0.1870, 0.1045, -0.0115))
    expected_world = cable.matrix_world @ expected_local
    nearest = min(world_verts, key=lambda v: (v - expected_world).length)
    if (nearest - expected_world).length > 0.003:
        raise RuntimeError(f"Cable free end mismatch: nearest vertex is {(nearest - expected_world).length * 1000:.2f} mm away")
    free_end = nearest.copy()
    tangent_local = Vector((-0.0260, 0.0060, 0.0)).normalized()
    tangent = (cable.matrix_world.to_3x3() @ tangent_local).normalized()
    log("cable free-end vertex error mm", round((nearest - expected_world).length * 1000.0, 4))
    return root, cable, free_end, tangent


# ---------------------------------------------------------------------------
# Studio scene (kept in the .blend, excluded from the GLB)
# ---------------------------------------------------------------------------

def look_at(obj, target):
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def add_area_light(col, name, location, target, size_x, size_y, energy, color):
    data = bpy.data.lights.new(name, "AREA")
    data.shape = "RECTANGLE"
    data.size = size_x
    data.size_y = size_y
    data.energy = energy
    data.color = color
    obj = bpy.data.objects.new(name, data)
    obj.location = location
    col.objects.link(obj)
    look_at(obj, target)
    return obj


def add_camera(col, name, location, target, lens=55.0, fstop=None):
    data = bpy.data.cameras.new(name)
    data.lens = lens
    data.sensor_width = 36.0
    data.sensor_fit = "HORIZONTAL"
    data.clip_start = 0.005
    data.clip_end = 30.0
    obj = bpy.data.objects.new(name, data)
    obj.location = location
    col.objects.link(obj)
    look_at(obj, target)
    if fstop is not None:
        data.dof.use_dof = True
        data.dof.aperture_fstop = fstop
        data.dof.focus_distance = (Vector(target) - Vector(location)).length
    return obj


def build_studio(scene):
    studio = bpy.data.collections.new("Studio")
    scene.collection.children.link(studio)

    # Larger matte cyclorama; floor at Z = 0 carries the whole kit.
    profile = []
    for i in range(20):
        t = i / 19.0
        profile.append((-1.40 + (0.75 - (-1.40)) * t, 0.0))
    radius = 0.35
    cy, cz = 0.75, radius
    for i in range(1, 25):
        a = -pi * 0.5 + (pi * 0.5) * i / 24.0
        profile.append((cy + radius * cos(a), cz + radius * sin(a)))
    for i in range(1, 14):
        z = cz + (1.25 - cz) * i / 13.0
        profile.append((cy + radius, z))
    xs = [-1.7, 1.7]
    verts, faces = [], []
    for x in xs:
        for (y, z) in profile:
            verts.append((x, y, z))
    n = len(profile)
    for ix in range(len(xs) - 1):
        for i in range(n - 1):
            a, b = ix * n + i, ix * n + i + 1
            c, d = (ix + 1) * n + i + 1, (ix + 1) * n + i
            faces.append((a, b, c, d))
    me = bpy.data.meshes.new("Studio_Backdrop")
    me.from_pydata(verts, [], faces)
    me.update()
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    if sum(f.normal.z for f in bm.faces) < 0:
        bmesh.ops.reverse_faces(bm, faces=list(bm.faces))
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    backdrop = bpy.data.objects.new("Studio_Backdrop", me)
    studio.objects.link(backdrop)

    mat = bpy.data.materials.new("M_Studio_BasaltSlate")
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.012, 0.016, 0.021, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.78
    bsdf.inputs["Metallic"].default_value = 0.0
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 38.0
    noise.inputs["Detail"].default_value = 4.0
    noise.inputs["Roughness"].default_value = 0.55
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.075
    bump.inputs["Distance"].default_value = 0.002
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    me.materials.append(mat)

    add_camera(studio, "Studio_Camera_Hero", (-0.02, -1.06, 0.63), (0.0, 0.02, 0.10), lens=50.0, fstop=11.0)
    add_camera(studio, "Studio_Camera_Reel", (-0.27, -0.58, 0.22), (-0.27, 0.08, 0.16), lens=70.0)
    add_camera(studio, "Studio_Camera_Winding", (0.02, -0.16, 0.23), (-0.24, 0.10, 0.16), lens=70.0)
    add_camera(studio, "Studio_Camera_Weight", (-0.08, -0.55, 0.23), (-0.14, -0.06, 0.04), lens=70.0)
    add_camera(studio, "Studio_Camera_Recorder", (0.16, -0.56, 0.33), (0.18, -0.10, 0.04), lens=70.0)
    add_camera(studio, "Studio_Camera_Headphones", (0.38, -0.38, 0.30), (0.24, 0.10, 0.08), lens=70.0)
    add_camera(studio, "Studio_Camera_Connectors", (0.16, -0.50, 0.19), (0.17, -0.18, 0.02), lens=72.0)
    add_camera(studio, "Studio_Camera_Inline", (-0.01, -0.38, 0.15), (-0.02, -0.008, 0.02), lens=82.0)
    add_camera(studio, "Studio_Camera_Guide", (-0.05, -0.36, 0.28), (-0.16, 0.02, 0.13), lens=82.0)

    add_area_light(studio, "Studio_Light_Key", (-0.55, -0.80, 0.95), (0.0, 0.0, 0.10),
                   1.00, 0.80, 38.0, (1.0, 0.965, 0.925))
    add_area_light(studio, "Studio_Light_Fill", (0.75, -0.65, 0.55), (0.10, 0.0, 0.08),
                   0.90, 0.70, 15.0, (0.84, 0.91, 1.0))
    add_area_light(studio, "Studio_Light_RimStrip", (0.35, 0.55, 0.70), (0.0, 0.05, 0.12),
                   0.15, 1.00, 26.0, (0.82, 0.90, 1.0))
    add_area_light(studio, "Studio_Light_TopStrip", (0.0, -0.10, 1.15), (0.0, 0.0, 0.10),
                   1.00, 0.15, 10.0, (1.0, 1.0, 1.0))
    add_area_light(studio, "Studio_Light_FrontSoft", (0.0, -1.00, 0.25), (0.0, 0.0, 0.08),
                   0.90, 0.40, 8.0, (1.0, 0.98, 0.95))

    world = bpy.data.worlds.new("Studio_World")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.018, 0.024, 0.033, 1.0)
    bg.inputs["Strength"].default_value = 0.20
    scene.world = world

    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 96
    scene.cycles.use_denoising = True
    try:
        scene.cycles.denoiser = "OPENIMAGEDENOISE"
    except Exception:
        pass
    scene.cycles.max_bounces = 7
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 4
    scene.cycles.transmission_bounces = 3
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.015
    scene.render.resolution_x = 1600
    scene.render.resolution_y = 1200
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.color_depth = "8"
    scene.render.film_transparent = False
    for vt in ("AgX", "Filmic", "Standard"):
        try:
            scene.view_settings.view_transform = vt
            break
        except Exception:
            continue
    for look in ("AgX - Medium High Contrast", "Medium High Contrast", "AgX - Base Contrast", "None"):
        try:
            scene.view_settings.look = look
            break
        except Exception:
            continue
    scene.view_settings.exposure = 0.05
    scene.view_settings.gamma = 1.0
    (HERE / "renders").mkdir(parents=True, exist_ok=True)
    scene.render.filepath = str(HERE / "renders" / "field_kit_hero.png")
    scene.camera = bpy.data.objects.get("Studio_Camera_Hero")
    return studio


# ---------------------------------------------------------------------------
# Stats and export
# ---------------------------------------------------------------------------

def mesh_world_bounds(objs):
    pts = []
    for obj in objs:
        if obj is None or obj.type != "MESH":
            continue
        mw = obj.matrix_world
        pts.extend(mw @ v.co for v in obj.data.vertices)
    if not pts:
        return None
    mn = [min(p[i] for p in pts) for i in range(3)]
    mx = [max(p[i] for p in pts) for i in range(3)]
    return {"min_m": [round(v, 6) for v in mn], "max_m": [round(v, 6) for v in mx],
            "size_mm": [round((mx[i] - mn[i]) * 1000.0, 2) for i in range(3)]}


def collect_asset_stats(collections):
    meshes = []
    for col in collections:
        for obj in col.all_objects:
            if obj.type == "MESH":
                me = obj.data
                me.calc_loop_triangles()
                meshes.append(obj)
    total_v = sum(len(o.data.vertices) for o in meshes)
    total_t = sum(len(o.data.loop_triangles) for o in meshes)
    material_names = sorted({slot.material.name for o in meshes for slot in o.material_slots if slot.material})
    bounds = mesh_world_bounds(meshes)
    by_name = {o.name: {"triangles": len(o.data.loop_triangles), "vertices": len(o.data.vertices),
                        "bounds": mesh_world_bounds([o]),
                        "materials": [slot.material.name for slot in o.material_slots if slot.material]}
               for o in sorted(meshes, key=lambda o: o.name)}
    return {"mesh_count": len(meshes), "vertices": total_v, "triangles": total_t,
            "materials": material_names, "bounds": bounds, "meshes": by_name}


def export_asset(hydro_col, kit_col, root):
    bpy.ops.object.select_all(action="DESELECT")
    for col in (hydro_col, kit_col):
        for obj in col.all_objects:
            obj.select_set(True)
    bpy.context.view_layer.objects.active = root
    bpy.ops.export_scene.gltf(
        filepath=str(OUT_GLB),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_cameras=False,
        export_lights=False,
        export_extras=True,
        export_animations=False,
    )
    log("GLB exported", OUT_GLB, round(os.path.getsize(OUT_GLB) / 1024.0, 1), "KiB")


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def parent_keep(obj, parent):
    if obj is None:
        return
    obj.parent = parent
    obj.matrix_parent_inverse = Matrix.Identity(4)


def main():
    scene = reset_scene()
    m = build_materials()
    hydro_col = bpy.data.collections.new("Hydrophone_H28")
    kit_col = bpy.data.collections.new("FieldKit_Hardware")
    scene.collection.children.link(hydro_col)
    scene.collection.children.link(kit_col)

    hydro_root, hydro_cable, free_end, tangent = import_hydrophone(scene, hydro_col)
    log("hydrophone imported at", tuple(round(v, 4) for v in hydro_root.location))
    log("original cable free end", tuple(round(v, 4) for v in free_end),
        "tangent", tuple(round(v, 3) for v in tangent))

    reel_objs, guide_contact = build_reel(kit_col, m)
    log("reel built; guide contact", tuple(round(v, 4) for v in guide_contact))
    weight_objs = build_weight(kit_col, m)
    log("deployment weight built")
    recorder_objs = build_recorder(kit_col, m)
    log("recorder built")
    hp_objs, hp_cable_start = build_headphones(kit_col, m)
    log("headphones built")
    inline_obj, cable_start = build_inline_connector(kit_col, m, free_end, tangent)
    log("inline connector built; cable start", tuple(round(v, 4) for v in cable_start))

    cable_end = Vector((0.120, -0.222, Z_CONN))
    main_cable, main_len, main_info = build_main_cable(kit_col, m, cable_start, guide_contact, cable_end)
    log("main cable built", round(main_len, 3), "m")

    hp_end = Vector((0.240, -0.192, Z_CONN))
    hp_cable, hp_len, hp_info = build_headphone_cable(kit_col, m, hp_cable_start, hp_end)
    log("headphone cable built", round(hp_len, 3), "m")

    # Logical hierarchy.
    root = bpy.data.objects.new("Hydrophone_Field_Kit", None)
    root.empty_display_type = "CUBE"
    root.empty_display_size = 0.05
    kit_col.objects.link(root)
    groups = {}
    for gname in ("Assembly_Reel", "Assembly_DeploymentWeight", "Assembly_Recorder",
                  "Assembly_Headphones", "Assembly_Connections", "Assembly_Hydrophone"):
        empty = bpy.data.objects.new(gname, None)
        empty.empty_display_type = "PLAIN_AXES"
        empty.empty_display_size = 0.03
        kit_col.objects.link(empty)
        parent_keep(empty, root)
        groups[gname] = empty

    parent_keep(hydro_root, groups["Assembly_Hydrophone"])
    for obj in reel_objs.values():
        parent_keep(obj, groups["Assembly_Reel"])
    for obj in weight_objs.values():
        parent_keep(obj, groups["Assembly_DeploymentWeight"])
    for obj in recorder_objs.values():
        parent_keep(obj, groups["Assembly_Recorder"])
    for obj in hp_objs.values():
        parent_keep(obj, groups["Assembly_Headphones"])
    parent_keep(hp_cable, groups["Assembly_Headphones"])
    parent_keep(inline_obj, groups["Assembly_Connections"])
    parent_keep(main_cable, groups["Assembly_Connections"])

    root["asset_id"] = "T-01_hydrophone_field_kit"
    root["description"] = "Portable hydrophone field kit: H-28 hydrophone, deployment weight, cable reel, field recorder and monitoring headphones"
    root["units"] = "metres"
    root["source_hydrophone"] = "tools/hydrophone.glb (unchanged)"
    root["orientation"] = "Blender Z up; X right; front is -Y. glTF export is Y up."
    root["materials_standard"] = "PBR metallic-roughness; textures embedded in GLB"

    bpy.context.view_layer.update()

    hydro_stats = collect_asset_stats([hydro_col])
    kit_stats = collect_asset_stats([kit_col])
    log("hydrophone:", hydro_stats["mesh_count"], "meshes,", hydro_stats["triangles"], "tris")
    log("field kit:", kit_stats["mesh_count"], "meshes,", kit_stats["triangles"], "tris")

    export_asset(hydro_col, kit_col, root)
    build_studio(scene)
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT_BLEND))
    log("blend saved", OUT_BLEND, round(os.path.getsize(OUT_BLEND) / 1024.0, 1), "KiB")

    import hashlib
    sha = hashlib.sha256(HYDROPHONE_GLB.read_bytes()).hexdigest()
    manifest = {
        "asset": "T-01_hydrophone_field_kit",
        "generated_by": "tools/hydrophone_field_kit/build_field_kit.py",
        "blender_version": bpy.app.version_string,
        "source_hydrophone_glb": "tools/hydrophone.glb",
        "source_hydrophone_sha256": sha,
        "source_hydrophone_bytes": HYDROPHONE_GLB.stat().st_size,
        "glb": str(OUT_GLB.name),
        "glb_bytes": OUT_GLB.stat().st_size,
        "blend": str(OUT_BLEND.name),
        "blend_bytes": OUT_BLEND.stat().st_size,
        "counts": {
            "hydrophone_meshes": hydro_stats["mesh_count"], "hydrophone_triangles": hydro_stats["triangles"],
            "field_kit_meshes": kit_stats["mesh_count"], "field_kit_triangles": kit_stats["triangles"],
            "total_meshes": hydro_stats["mesh_count"] + kit_stats["mesh_count"],
            "total_triangles": hydro_stats["triangles"] + kit_stats["triangles"],
        },
        "field_kit_bounds": kit_stats["bounds"],
        "component_bounds": {k: v for k, v in kit_stats["meshes"].items() if k in (
            "Reel_Frame", "Reel_Drum", "Reel_CableGuide", "Weight_Body", "Recorder_Body",
            "Recorder_Display", "Headphones_Body", "Headphones_Cable", "Inline_Connector",
            "FieldKit_Cable_Main", "Recorder_Connectors")},
        "connections": {
            "hydrophone_root_m": [round(v, 5) for v in H_ROOT],
            "original_cable_free_end_m": [round(v, 5) for v in free_end],
            "original_cable_tangent": [round(v, 5) for v in tangent],
            "inline_connector_cable_start_m": [round(v, 5) for v in cable_start],
            "main_cable_end_m": [round(v, 5) for v in cable_end],
            "headphone_cable_start_m": [round(v, 5) for v in hp_cable_start],
            "headphone_cable_end_m": [round(v, 5) for v in hp_end],
            "main_cable_length_m": round(main_len, 3),
            "headphone_cable_length_m": round(hp_len, 3),
            "main_cable": main_info,
            "headphone_cable": hp_info,
        },
        "materials": {"hydrophone": hydro_stats["materials"], "field_kit": kit_stats["materials"]},
        "textures": sorted(p.name for p in TEX_DIR.glob("*.png")),
        "meshes": {"hydrophone": hydro_stats["meshes"], "field_kit": kit_stats["meshes"]},
    }
    MANIFEST.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    log("manifest written", MANIFEST)
    log("done")


if __name__ == "__main__":
    main()
