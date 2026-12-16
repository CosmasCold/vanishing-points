"""Build the Vanishing Points H-28 research hydrophone.

Outputs:
    tools/hydrophone.blend      editable Blender source (asset + packed textures + studio)
    tools/hydrophone.glb        asset-only export (no cameras, lights or studio)
    tools/textures/*.png        generated seamless PBR textures (also packed in the .blend)
    tools/hydrophone_manifest.json

Run with Blender 5.2:
    blender.exe --background --factory-startup --python tools/build_hydrophone.py
"""

from __future__ import annotations

import json
import math
import os
import struct
import zlib
from math import cos, pi, radians, sin

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(HERE)
TEX_DIR = os.path.join(HERE, "textures")
OUT_BLEND = os.path.join(HERE, "hydrophone.blend")
OUT_GLB = os.path.join(HERE, "hydrophone.glb")
MANIFEST = os.path.join(HERE, "hydrophone_manifest.json")

# ---------------------------------------------------------------------------
# Target dimensions (metres). Sensor axis = world X after the lathe rotation.
# Acoustic end = -X, cable gland = +X, nameplate faces -Y (glTF +Z).
# ---------------------------------------------------------------------------
BODY_X_MIN = -0.0900
BODY_X_MAX = 0.0900
R_HOUSING = 0.0140
R_CABLE = 0.0025
FLOOR_Z = -0.0140
CABLE_FLOOR_Z = FLOOR_Z + R_CABLE

# Acoustic guard and stack limits.
GUARD_X0 = -0.0810
GUARD_X1 = -0.0490
GUARD_TUBE_X0 = -0.0790
GUARD_TUBE_X1 = -0.0510
GUARD_PERF_X0 = -0.0778
GUARD_PERF_X1 = -0.0522
GUARD_R = 0.01320
GUARD_THICKNESS = 0.00075

# Nameplate on the main barrel.
PLATE_X_CENTER = 0.0040
PLATE_LENGTH = 0.0320
PLATE_ARC_WIDTH = 0.0180
PLATE_R_IN = 0.01399
PLATE_R_OUT = 0.01426
PLATE_OUTER_NAME = "M_Hydrophone_316L_Plate"

X_ROT = Matrix.Rotation(radians(90.0), 4, "Y")  # lathe +Z -> world +X

# ---------------------------------------------------------------------------
# Small utilities
# ---------------------------------------------------------------------------

def log(*args):
    print("[hydrophone]", *args, flush=True)


def write_png(path, arr):
    """Write a uint8 HxW or HxWx3 array as an 8-bit PNG without external libraries."""
    arr = np.ascontiguousarray(arr, dtype=np.uint8)
    if arr.ndim == 2:
        h, w = arr.shape
        color_type = 0
        rows = arr
    else:
        h, w, c = arr.shape
        assert c == 3
        color_type = 2
        rows = arr
    raw = b"".join(b"\x00" + rows[y].tobytes() for y in range(h))

    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(
            ">I", zlib.crc32(tag + data) & 0xFFFFFFFF
        )

    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, color_type, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(raw, 6))
    png += chunk(b"IEND", b"")
    with open(path, "wb") as fh:
        fh.write(png)


def aniso_noise(size, cutoff_x, cutoff_y, seed):
    """Periodic, tileable anisotropic Gaussian-filtered noise with unit variance."""
    rng = np.random.default_rng(seed)
    base = rng.standard_normal((size, size))
    spec = np.fft.fft2(base)
    fy = np.fft.fftfreq(size)[:, None] * size
    fx = np.fft.fftfreq(size)[None, :] * size
    filt = np.exp(-((fx / cutoff_x) ** 2) - ((fy / cutoff_y) ** 2))
    out = np.fft.ifft2(spec * filt).real
    out -= out.mean()
    out /= max(out.std(), 1e-9)
    return out.astype(np.float32)


def height_to_normal(height, strength):
    """Tileable height field -> OpenGL-style tangent-space normal map (uint8 RGB)."""
    gx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * 0.5
    gy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * 0.5
    nx = -gx * strength
    ny = gy * strength
    nz = np.ones_like(height)
    length = np.sqrt(nx * nx + ny * ny + nz * nz)
    nrm = np.stack([nx / length, ny / length, nz / length], axis=-1)
    return np.clip((nrm * 0.5 + 0.5) * 255.0 + 0.5, 0, 255).astype(np.uint8)


def make_textures():
    os.makedirs(TEX_DIR, exist_ok=True)
    textures = {}

    # --- Brushed 316L stainless: fine circumferential machining grain ----------
    n = 1024
    streak = aniso_noise(n, 5.0, 190.0, 11)
    fine = aniso_noise(n, 22.0, 360.0, 12)
    blotch = aniso_noise(n, 11.0, 13.0, 13)

    base_srgb = np.zeros((n, n, 3), dtype=np.float32)
    base_srgb[..., 0] = 176.0
    base_srgb[..., 1] = 179.0
    base_srgb[..., 2] = 183.0
    luma = streak * 3.0 + fine * 1.7 + blotch * 1.6
    base_srgb += luma[..., None]
    # Very slight cool/warm drift across the length of a brush pass.
    base_srgb[..., 0] += fine * 0.55
    base_srgb[..., 2] -= fine * 0.80
    write_png(os.path.join(TEX_DIR, "T_Hydrophone_Steel_BaseColor.png"), np.clip(base_srgb, 0, 255))
    textures["steel_basecolor"] = "T_Hydrophone_Steel_BaseColor.png"

    rough = 0.355 + streak * 0.020 + fine * 0.016 + blotch * 0.010
    # A few slightly more rubbed bands, still restrained.
    rough += np.clip(blotch - 1.45, 0, 2.0) * 0.030
    write_png(os.path.join(TEX_DIR, "T_Hydrophone_Steel_Roughness.png"), np.clip(rough, 0.24, 0.48) * 255.0)
    textures["steel_roughness"] = "T_Hydrophone_Steel_Roughness.png"

    # Dedicated guard roughness: same brushed map with +0.05 baked in, so the
    # Blender material and the exported GLB carry exactly the same values.
    guard_rough = np.clip(rough + 0.050, 0.28, 0.56)
    write_png(os.path.join(TEX_DIR, "T_Hydrophone_Guard_Roughness.png"), guard_rough * 255.0)
    textures["guard_roughness"] = "T_Hydrophone_Guard_Roughness.png"

    height = streak * 0.55 + fine * 0.45
    write_png(os.path.join(TEX_DIR, "T_Hydrophone_Steel_Normal.png"), height_to_normal(height, 0.45))
    textures["steel_normal"] = "T_Hydrophone_Steel_Normal.png"

    # --- Bead-blasted black anodized aluminium --------------------------------
    n2 = 512
    bead = aniso_noise(n2, 230.0, 230.0, 21)
    bead_fine = aniso_noise(n2, 100.0, 100.0, 22)
    rub = aniso_noise(n2, 5.0, 50.0, 23)
    anod_rough = 0.425 + bead * 0.022 + bead_fine * 0.015 + rub * 0.020
    anod_rough += np.clip(rub - 1.5, 0, 2.5) * 0.018
    write_png(os.path.join(TEX_DIR, "T_Hydrophone_Anodized_Roughness.png"), np.clip(anod_rough, 0.30, 0.56) * 255.0)
    textures["anodized_roughness"] = "T_Hydrophone_Anodized_Roughness.png"
    write_png(os.path.join(TEX_DIR, "T_Hydrophone_Anodized_Normal.png"),
              height_to_normal(bead * 0.55 + bead_fine * 0.45, 0.28))
    textures["anodized_normal"] = "T_Hydrophone_Anodized_Normal.png"

    # --- Marine cable / moulded rubber ----------------------------------------
    n3 = 512
    grain = aniso_noise(n3, 180.0, 180.0, 31)
    die = aniso_noise(n3, 4.0, 120.0, 32)
    low = aniso_noise(n3, 10.0, 10.0, 33)
    cable_rough = 0.585 + grain * 0.030 + die * 0.018 + low * 0.020
    boot_rough = 0.705 + grain * 0.035 + die * 0.020 + low * 0.022
    write_png(os.path.join(TEX_DIR, "T_Hydrophone_Cable_Roughness.png"), np.clip(cable_rough, 0.45, 0.72) * 255.0)
    write_png(os.path.join(TEX_DIR, "T_Hydrophone_Boot_Roughness.png"), np.clip(boot_rough, 0.58, 0.82) * 255.0)
    textures["cable_roughness"] = "T_Hydrophone_Cable_Roughness.png"
    textures["boot_roughness"] = "T_Hydrophone_Boot_Roughness.png"
    write_png(os.path.join(TEX_DIR, "T_Hydrophone_Rubber_Normal.png"),
              height_to_normal(grain * 0.45 + die * 0.55, 0.55))
    textures["rubber_normal"] = "T_Hydrophone_Rubber_Normal.png"

    return textures


# ---------------------------------------------------------------------------
# Scene reset
# ---------------------------------------------------------------------------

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
    path = os.path.join(TEX_DIR, filename)
    img = bpy.data.images.load(path, check_existing=True)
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


def make_material_steel(name, rough_map, normal_map, rough_strength=1.0, normal_strength=0.30,
                        normal_color_strength=1.0):
    mat = bpy.data.materials.new(name)
    nt, bsdf = _principled(mat)
    _set(bsdf, "Metallic", 1.0)
    _set(bsdf, "Base Color", (0.46, 0.48, 0.50, 1.0))
    _set(bsdf, "Roughness", 0.34)
    base = _add_image(nt, "T_Hydrophone_Steel_BaseColor.png", False, (-620, 260))
    nt.links.new(base.outputs["Color"], bsdf.inputs["Base Color"])
    rt = _add_image(nt, rough_map, True, (-620, -40))
    if rough_strength != 1.0:
        mul = nt.nodes.new("ShaderNodeMath")
        mul.operation = "MULTIPLY"
        mul.location = (-300, -40)
        mul.inputs[1].default_value = rough_strength
        nt.links.new(rt.outputs["Color"], mul.inputs[0])
        nt.links.new(mul.outputs["Value"], bsdf.inputs["Roughness"])
    else:
        nt.links.new(rt.outputs["Color"], bsdf.inputs["Roughness"])
    _add_normal(nt, bsdf, normal_map, normal_strength, (-620, -380))
    mat.diffuse_color = (0.50, 0.52, 0.54, 1.0)
    mat.metallic = 1.0
    mat.roughness = 0.36
    return mat


def make_material_anodized(name):
    mat = bpy.data.materials.new(name)
    nt, bsdf = _principled(mat)
    _set(bsdf, "Base Color", (0.021, 0.023, 0.026, 1.0))
    _set(bsdf, "Metallic", 0.78)
    _set(bsdf, "Roughness", 0.42)
    rt = _add_image(nt, "T_Hydrophone_Anodized_Roughness.png", True, (-620, -40))
    nt.links.new(rt.outputs["Color"], bsdf.inputs["Roughness"])
    _add_normal(nt, bsdf, "T_Hydrophone_Anodized_Normal.png", 0.10, (-620, -380))
    mat.diffuse_color = (0.050, 0.052, 0.057, 1.0)
    mat.metallic = 0.78
    mat.roughness = 0.42
    return mat


def make_material_edge_wear():
    mat = bpy.data.materials.new("M_Hydrophone_Anodized_EdgeWear")
    nt, bsdf = _principled(mat)
    _set(bsdf, "Base Color", (0.068, 0.072, 0.078, 1.0))
    _set(bsdf, "Metallic", 0.88)
    _set(bsdf, "Roughness", 0.30)
    nt2 = mat.node_tree
    tex = _add_image(nt2, "T_Hydrophone_Anodized_Normal.png", True, (-620, -300))
    nmap = nt2.nodes.new("ShaderNodeNormalMap")
    nmap.location = (-260, -300)
    nmap.inputs["Strength"].default_value = 0.07
    nt2.links.new(tex.outputs["Color"], nmap.inputs["Color"])
    nt2.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
    mat.diffuse_color = (0.12, 0.125, 0.13, 1.0)
    mat.metallic = 0.88
    mat.roughness = 0.30
    return mat


def make_material_plate():
    mat = bpy.data.materials.new(PLATE_OUTER_NAME)
    nt, bsdf = _principled(mat)
    _set(bsdf, "Base Color", (0.56, 0.575, 0.59, 1.0))
    _set(bsdf, "Metallic", 0.92)
    _set(bsdf, "Roughness", 0.47)
    _add_normal(nt, bsdf, "T_Hydrophone_Anodized_Normal.png", 0.10, (-620, -360))
    mat.diffuse_color = (0.60, 0.615, 0.63, 1.0)
    mat.metallic = 0.92
    mat.roughness = 0.47
    return mat


def make_material_constant(name, color, metallic, roughness, normal_map=None, normal_strength=0.0, diffuse=None):
    mat = bpy.data.materials.new(name)
    nt, bsdf = _principled(mat)
    _set(bsdf, "Base Color", (*color, 1.0))
    _set(bsdf, "Metallic", metallic)
    _set(bsdf, "Roughness", roughness)
    if normal_map:
        _add_normal(nt, bsdf, normal_map, normal_strength, (-620, -360))
    mat.diffuse_color = (*(diffuse or color), 1.0)
    mat.metallic = metallic
    mat.roughness = roughness
    return mat


def make_material_rubber(name, rough_map):
    mat = bpy.data.materials.new(name)
    nt, bsdf = _principled(mat)
    _set(bsdf, "Base Color", (0.0125, 0.0135, 0.0150, 1.0))
    _set(bsdf, "Metallic", 0.0)
    _set(bsdf, "Roughness", 0.62)
    rt = _add_image(nt, rough_map, True, (-620, -40))
    nt.links.new(rt.outputs["Color"], bsdf.inputs["Roughness"])
    _add_normal(nt, bsdf, "T_Hydrophone_Rubber_Normal.png", 0.36, (-620, -380))
    mat.diffuse_color = (0.025, 0.027, 0.03, 1.0)
    mat.metallic = 0.0
    mat.roughness = 0.62
    return mat


def build_materials():
    m = {}
    m["steel"] = make_material_steel(
        "M_Hydrophone_316L_Brushed",
        "T_Hydrophone_Steel_Roughness.png",
        "T_Hydrophone_Steel_Normal.png",
        normal_strength=0.22,
    )
    # The perforated guard uses the same 316L texture set, pushed slightly brighter
    # and rougher so the thin edges read against the darker shadowed core.
    guard = bpy.data.materials.new("M_Hydrophone_316L_Perforated")
    nt, bsdf = _principled(guard)
    _set(bsdf, "Metallic", 1.0)
    _set(bsdf, "Base Color", (0.50, 0.52, 0.54, 1.0))
    _set(bsdf, "Roughness", 0.38)
    base = _add_image(nt, "T_Hydrophone_Steel_BaseColor.png", False, (-620, 260))
    nt.links.new(base.outputs["Color"], bsdf.inputs["Base Color"])
    rough = _add_image(nt, "T_Hydrophone_Guard_Roughness.png", True, (-620, -40))
    nt.links.new(rough.outputs["Color"], bsdf.inputs["Roughness"])
    _add_normal(nt, bsdf, "T_Hydrophone_Steel_Normal.png", 0.20, (-620, -380))
    guard.diffuse_color = (0.53, 0.55, 0.57, 1.0)
    guard.metallic = 1.0
    guard.roughness = 0.39
    m["guard"] = guard

    m["anodized"] = make_material_anodized("M_Hydrophone_Anodized_Black")
    m["wear"] = make_material_edge_wear()
    m["plate"] = make_material_plate()
    m["etch"] = make_material_constant(
        "M_Hydrophone_Mark_Etched", (0.009, 0.010, 0.012), 0.15, 0.48)
    m["cable"] = make_material_rubber("M_Hydrophone_Rubber_Cable", "T_Hydrophone_Cable_Roughness.png")
    m["boot"] = make_material_rubber("M_Hydrophone_Rubber_Boot", "T_Hydrophone_Boot_Roughness.png")
    m["seal"] = make_material_constant(
        "M_Hydrophone_Seal_EPDM", (0.010, 0.011, 0.012), 0.0, 0.55,
        normal_map="T_Hydrophone_Rubber_Normal.png", normal_strength=0.18,
        diffuse=(0.022, 0.023, 0.025))
    m["ceramic"] = make_material_constant(
        "M_Hydrophone_Piezo_Ceramic", (0.46, 0.445, 0.405), 0.0, 0.33,
        normal_map="T_Hydrophone_Anodized_Normal.png", normal_strength=0.05,
        diffuse=(0.72, 0.70, 0.65))
    m["brass"] = make_material_constant(
        "M_Hydrophone_Brass_Electrode", (0.60, 0.39, 0.125), 1.0, 0.30,
        diffuse=(0.76, 0.58, 0.27))
    m["core"] = make_material_constant(
        "M_Hydrophone_Core_Polymer", (0.016, 0.018, 0.020), 0.0, 0.54,
        diffuse=(0.035, 0.038, 0.042))
    return m


# ---------------------------------------------------------------------------
# Geometry helpers
# ---------------------------------------------------------------------------

def create_mesh_object(name, verts, faces, face_uvs, face_mats, materials, collection,
                       smooth=True, angle_deg=36.0, weighted=True, recalc=True, rotate_x=True):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    for mat in materials:
        mesh.materials.append(mat)
    for i, poly in enumerate(mesh.polygons):
        poly.material_index = int(face_mats[i]) if face_mats is not None else 0
        poly.use_smooth = smooth
    if face_uvs is not None:
        uv = mesh.uv_layers.new(name="UVMap")
        for poly in mesh.polygons:
            for k, loop_index in enumerate(poly.loop_indices):
                uv.data[loop_index].uv = face_uvs[poly.index][k]
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)

    if recalc:
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(mesh)
        bm.free()
        mesh.update()
    if rotate_x:
        mesh.transform(X_ROT)
    finish_normals(obj, smooth=smooth, angle_deg=angle_deg, weighted=weighted)
    return obj


def finish_normals(obj, smooth=True, angle_deg=36.0, weighted=True):
    mesh = obj.data
    if smooth:
        for poly in mesh.polygons:
            poly.use_smooth = True
        try:
            mesh.set_sharp_from_angle(angle=radians(angle_deg))
        except Exception:
            pass
        if weighted:
            mod = obj.modifiers.new("WeightedNormals", "WEIGHTED_NORMAL")
            mod.keep_sharp = True
            mod.weight = 50
            apply_modifier(obj, mod.name)
    else:
        for poly in mesh.polygons:
            poly.use_smooth = False
    mesh.update()


def apply_modifier(obj, mod_name):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod_name)


def join_objects(objs, name, collection, smooth=True, angle_deg=36.0, weighted=True):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objs:
        obj.select_set(True)
    active = objs[0]
    bpy.context.view_layer.objects.active = active
    if len(objs) > 1:
        bpy.ops.object.join()
    active.name = name
    active.data.name = name
    if active.name not in collection.objects:
        for coll in list(active.users_collection):
            coll.objects.unlink(active)
        collection.objects.link(active)
    finish_normals(active, smooth=smooth, angle_deg=angle_deg, weighted=weighted)
    return active


def lathe_solid(name, profile, seg_mats, materials, collection, segs=96,
                u_repeat=2.0, uv_tile=0.04, cap_bottom_mat=0, cap_top_mat=None,
                smooth=True, angle_deg=36.0, weighted=True, rotate_x=True, recalc=True):
    """Revolve an open (z, r) profile with closed end caps. Returns a mesh object."""
    n = len(profile)
    assert n >= 2
    if isinstance(seg_mats, int):
        seg_mats = [seg_mats] * (n - 1)
    assert len(seg_mats) == n - 1
    if cap_top_mat is None:
        cap_top_mat = seg_mats[-1]
    arc = [0.0]
    for i in range(1, n):
        dz = profile[i][0] - profile[i - 1][0]
        dr = profile[i][1] - profile[i - 1][1]
        arc.append(arc[-1] + math.hypot(dz, dr))

    verts = []
    for z, r in profile:
        for j in range(segs):
            a = 2.0 * pi * j / segs
            verts.append((r * cos(a), r * sin(a), z))
    faces, fuvs, fmats = [], [], []

    def idx(k, j):
        return k * segs + (j % segs)

    for k in range(n - 1):
        v0, v1 = arc[k] / uv_tile, arc[k + 1] / uv_tile
        for j in range(segs):
            faces.append((idx(k, j), idx(k, j + 1), idx(k + 1, j + 1), idx(k + 1, j)))
            u0, u1 = j / segs * u_repeat, (j + 1) / segs * u_repeat
            fuvs.append([(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
            fmats.append(seg_mats[k])

    # Bottom cap (profile[0]).
    cb = len(verts)
    r0, z0 = profile[0][1], profile[0][0]
    verts.append((0.0, 0.0, z0))
    for j in range(segs):
        faces.append((cb, idx(0, j + 1), idx(0, j)))
        fuvs.append([(0.5, 0.5),
                     (0.5 + 0.45 * cos(2 * pi * (j + 1) / segs), 0.5 + 0.45 * sin(2 * pi * (j + 1) / segs)),
                     (0.5 + 0.45 * cos(2 * pi * j / segs), 0.5 + 0.45 * sin(2 * pi * j / segs))])
        fmats.append(cap_bottom_mat)
    # Top cap (profile[-1]).
    ct = len(verts)
    zt = profile[-1][0]
    verts.append((0.0, 0.0, zt))
    for j in range(segs):
        faces.append((ct, idx(n - 1, j), idx(n - 1, j + 1)))
        fuvs.append([(0.5, 0.5),
                     (0.5 + 0.45 * cos(2 * pi * j / segs), 0.5 + 0.45 * sin(2 * pi * j / segs)),
                     (0.5 + 0.45 * cos(2 * pi * (j + 1) / segs), 0.5 + 0.45 * sin(2 * pi * (j + 1) / segs))])
        fmats.append(cap_top_mat)
    return create_mesh_object(name, verts, faces, fuvs, fmats, materials, collection,
                              smooth=smooth, angle_deg=angle_deg, weighted=weighted,
                              recalc=recalc, rotate_x=rotate_x)


def lathe_loop(name, loop, seg_mats, materials, collection, segs=64,
               u_repeat=2.0, uv_tile=0.04, smooth=True, angle_deg=38.0,
               weighted=True, rotate_x=True):
    """Revolve a closed (z, r) cross-section loop (rings, boots, seals)."""
    n = len(loop)
    if isinstance(seg_mats, int):
        seg_mats = [seg_mats] * n
    assert len(seg_mats) == n
    arc = [0.0]
    for i in range(1, n + 1):
        p0 = loop[i - 1]
        p1 = loop[i % n]
        arc.append(arc[-1] + math.hypot(p1[0] - p0[0], p1[1] - p0[1]))
    verts = []
    for z, r in loop:
        for j in range(segs):
            a = 2.0 * pi * j / segs
            verts.append((r * cos(a), r * sin(a), z))
    faces, fuvs, fmats = [], [], []

    def idx(k, j):
        return (k % n) * segs + (j % segs)

    for k in range(n):
        k1 = (k + 1) % n
        v0, v1 = arc[k] / uv_tile, arc[k + 1] / uv_tile
        for j in range(segs):
            faces.append((idx(k, j), idx(k, j + 1), idx(k1, j + 1), idx(k1, j)))
            u0, u1 = j / segs * u_repeat, (j + 1) / segs * u_repeat
            fuvs.append([(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
            fmats.append(seg_mats[k])
    return create_mesh_object(name, verts, faces, fuvs, fmats, materials, collection,
                              smooth=smooth, angle_deg=angle_deg, weighted=weighted,
                              recalc=True, rotate_x=rotate_x)


# ---------------------------------------------------------------------------
# Part builders
# ---------------------------------------------------------------------------

def build_housing(col, m):
    profile = [
        (-0.04900, 0.01285), (-0.04870, 0.01355), (-0.04835, 0.01394), (-0.04805, 0.01400),
        (-0.04625, 0.01400), (-0.04608, 0.01395), (-0.04594, 0.01368), (-0.04572, 0.01368),
        (-0.04558, 0.01395), (-0.04545, 0.01400), (-0.04465, 0.01400), (-0.04452, 0.01395),
        (-0.04438, 0.01368), (-0.04416, 0.01368), (-0.04402, 0.01395), (-0.04390, 0.01400),
        (-0.04200, 0.01400), (0.04050, 0.01400), (0.04215, 0.01400), (0.04228, 0.01395),
        (0.04242, 0.01370), (0.04262, 0.01370), (0.04276, 0.01395), (0.04290, 0.01400),
        (0.04460, 0.01400), (0.04490, 0.01400), (0.04525, 0.01393), (0.04562, 0.01362),
        (0.04598, 0.01310), (0.04620, 0.01285),
    ]
    return lathe_solid("Housing_MainBarrel", profile, 0, [m["steel"]], col, segs=128,
                       u_repeat=2.0, uv_tile=0.040, angle_deg=34.0)


def build_front_cap(col, m):
    profile = [
        (-0.08900, 0.00580), (-0.08925, 0.00600), (-0.08990, 0.00620), (-0.09000, 0.00670),
        (-0.09000, 0.00780), (-0.08986, 0.00855), (-0.08945, 0.00900), (-0.08585, 0.01310),
        (-0.08505, 0.01372), (-0.08425, 0.01400), (-0.08275, 0.01400), (-0.08260, 0.01382),
        (-0.08238, 0.01382), (-0.08223, 0.01400), (-0.08125, 0.01400), (-0.08100, 0.01368),
    ]
    seg_mats = [0] * (len(profile) - 1)
    for i in (4, 5, 14):
        seg_mats[i] = 1
    obj = lathe_solid("EndCap_Front", profile, seg_mats, [m["anodized"], m["wear"]], col,
                      segs=128, u_repeat=2.0, uv_tile=0.035, cap_bottom_mat=0, cap_top_mat=0,
                      angle_deg=35.0)
    return obj


def build_rear_cap(col, m):
    profile = [
        (0.04600, 0.01285), (0.04625, 0.01362), (0.04655, 0.01394), (0.04682, 0.01400),
        (0.05280, 0.01400), (0.05355, 0.01395), (0.05388, 0.01378), (0.05438, 0.01378),
        (0.05472, 0.01396), (0.05530, 0.01400), (0.05620, 0.01400), (0.05662, 0.01384),
        (0.05710, 0.01355), (0.05910, 0.01080), (0.05975, 0.01000), (0.06035, 0.00938),
        (0.06155, 0.00930), (0.06190, 0.00904), (0.06290, 0.00904), (0.06325, 0.00930),
        (0.06365, 0.00930), (0.06400, 0.00892),
    ]
    seg_mats = [0] * (len(profile) - 1)
    for i in (1, 2, 11, 12):
        seg_mats[i] = 1
    obj = lathe_solid("EndCap_Rear", profile, seg_mats, [m["anodized"], m["wear"]], col,
                      segs=128, u_repeat=2.0, uv_tile=0.035, cap_bottom_mat=0, cap_top_mat=0,
                      angle_deg=34.0)
    # EPDM O-ring seated in the groove at the rear-cap neck.
    ring_loop = [
        (0.06195, 0.00902), (0.06205, 0.00936), (0.06225, 0.00948), (0.06255, 0.00948),
        (0.06275, 0.00936), (0.06285, 0.00902), (0.06285, 0.00880), (0.06195, 0.00880),
    ]
    oring = lathe_loop("Gland_ORing_RearCap", ring_loop, 0, [m["seal"]], col, segs=64,
                       u_repeat=2.0, uv_tile=0.02, angle_deg=48.0)
    return obj, oring


def build_gland(col, m):
    parts = {}

    # Threaded gland body with six rounded thread ridges.
    prof = [(0.06400, 0.00885), (0.06420, 0.00935), (0.06470, 0.00962), (0.06508, 0.00962)]
    for k in range(6):
        zc = 0.06535 + k * 0.00068
        prof += [(zc - 0.00018, 0.00946), (zc - 0.00009, 0.00984), (zc, 0.00995),
                 (zc + 0.00009, 0.00984), (zc + 0.00018, 0.00946)]
    prof += [(0.06962, 0.00946), (0.06985, 0.00920), (0.07080, 0.00900)]
    seg_mats = [0] * (len(prof) - 1)
    seg_mats[0] = 1
    seg_mats[1] = 1
    parts["Gland_ThreadedBody"] = lathe_solid(
        "Gland_ThreadedBody", prof, seg_mats, [m["anodized"], m["wear"]], col,
        segs=64, u_repeat=2.0, uv_tile=0.025, cap_bottom_mat=0, cap_top_mat=0, angle_deg=32.0)

    # Circular thrust collar beneath the hex nut.
    collar_prof = [
        (0.06930, 0.00905), (0.06950, 0.01070), (0.06982, 0.01130), (0.07005, 0.01142),
        (0.07080, 0.01142), (0.07102, 0.01130), (0.07122, 0.01090), (0.07140, 0.01020),
    ]
    cm = [0] * (len(collar_prof) - 1)
    cm[1] = 1
    cm[2] = 1
    parts["Gland_NutCollar"] = lathe_solid(
        "Gland_NutCollar", collar_prof, cm, [m["anodized"], m["wear"]], col,
        segs=64, u_repeat=2.0, uv_tile=0.03, cap_bottom_mat=0, cap_top_mat=0, angle_deg=34.0)

    parts["Gland_CompressionNut"] = build_hex_nut(col, m)

    # Rubber seal between nut and ferrule.
    seal_outer = [(0.07765, 0.00842), (0.07775, 0.00870), (0.07815, 0.00874),
                  (0.07850, 0.00874), (0.07878, 0.00862), (0.07895, 0.00832)]
    seal_loop = seal_outer + [(0.07895, 0.00600), (0.07765, 0.00600)]
    parts["Gland_SealRing"] = lathe_loop(
        "Gland_SealRing", seal_loop, 0, [m["seal"]], col, segs=64,
        u_repeat=2.0, uv_tile=0.02, angle_deg=50.0)

    ferrule_prof = [
        (0.07885, 0.00835), (0.07910, 0.00862), (0.07955, 0.00862),
        (0.07985, 0.00820), (0.08015, 0.00710), (0.08035, 0.00665),
    ]
    fm = [0] * (len(ferrule_prof) - 1)
    fm[3] = 1
    fm[4] = 1
    parts["Gland_Ferrule"] = lathe_solid(
        "Gland_Ferrule", ferrule_prof, fm, [m["anodized"], m["wear"]], col,
        segs=64, u_repeat=2.0, uv_tile=0.025, cap_bottom_mat=0, cap_top_mat=0, angle_deg=34.0)

    boot_outer = [
        (0.08015, 0.00640), (0.08050, 0.00710), (0.08095, 0.00735), (0.08140, 0.00735),
        (0.08185, 0.00672), (0.08235, 0.00662), (0.08285, 0.00695), (0.08335, 0.00705),
        (0.08385, 0.00640), (0.08435, 0.00608), (0.08485, 0.00635), (0.08535, 0.00655),
        (0.08595, 0.00655), (0.08640, 0.00588), (0.08695, 0.00562), (0.08755, 0.00555),
        (0.08805, 0.00512), (0.08880, 0.00438), (0.08945, 0.00388), (0.09000, 0.00368),
    ]
    boot_loop = boot_outer + [(0.09000, 0.00252), (0.08015, 0.00252)]
    parts["Gland_StrainReliefBoot"] = lathe_loop(
        "Gland_StrainReliefBoot", boot_loop, 0, [m["boot"]], col, segs=80,
        u_repeat=2.0, uv_tile=0.022, angle_deg=62.0)
    return parts


def build_hex_nut(col, m):
    """Chamfered hex compression nut with a true central bore."""
    a0, a1 = 0.07085, 0.07765
    chamfer = 0.00055
    r_corner = 0.01190
    r_flat = r_corner * cos(radians(30.0))
    r_bore = 0.00955
    segs = 12

    def outer_ring(a, shrink):
        ring = []
        for j in range(segs):
            ang = 2.0 * pi * j / segs
            base_r = r_corner if j % 2 == 0 else r_flat
            r = base_r - shrink
            ring.append((r * cos(ang), r * sin(ang), a))
        return ring

    z_rings = [
        outer_ring(a0, chamfer),
        outer_ring(a0 + chamfer, 0.0),
        outer_ring(a1 - chamfer, 0.0),
        outer_ring(a1, chamfer),
    ]
    inner_bot = [(r_bore * cos(2 * pi * j / segs), r_bore * sin(2 * pi * j / segs), a0) for j in range(segs)]
    inner_top = [(r_bore * cos(2 * pi * j / segs), r_bore * sin(2 * pi * j / segs), a1) for j in range(segs)]
    verts = []
    for ring in z_rings + [inner_bot, inner_top]:
        verts.extend(ring)
    faces, fuvs, fmats = [], [], []

    def vid(ring, j):
        return ring * segs + (j % segs)

    # Outer hex flanks.
    for r in range(3):
        for j in range(segs):
            faces.append((vid(r, j), vid(r, j + 1), vid(r + 1, j + 1), vid(r + 1, j)))
            u0, u1 = j / segs * 3.0, (j + 1) / segs * 3.0
            v0, v1 = r * 0.0022 / 0.04, (r + 1) * 0.0022 / 0.04
            fuvs.append([(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
            fmats.append(1 if r in (0, 2) else 0)
    # Bottom annulus.
    for j in range(segs):
        faces.append((vid(0, j + 1), vid(0, j), vid(4, j), vid(4, j + 1)))
        fuvs.append([(0, 0), (1, 0), (1, 1), (0, 1)])
        fmats.append(1)
    # Top annulus.
    for j in range(segs):
        faces.append((vid(3, j), vid(3, j + 1), vid(5, j + 1), vid(5, j)))
        fuvs.append([(0, 0), (1, 0), (1, 1), (0, 1)])
        fmats.append(1)
    # Central bore wall.
    for j in range(segs):
        faces.append((vid(4, j), vid(4, j + 1), vid(5, j + 1), vid(5, j)))
        fuvs.append([(0, 0), (1, 0), (1, 1), (0, 1)])
        fmats.append(0)
    return create_mesh_object("Gland_CompressionNut", verts, faces, fuvs, fmats,
                              [m["anodized"], m["wear"]], col, smooth=True,
                              angle_deg=28.0, weighted=True, recalc=True, rotate_x=True)


def build_acoustic_section(col, m):
    parts = {}

    # Guard collars (316L), outer diameter matches the 28 mm barrel.
    for label, x0, x1 in (("Front", GUARD_X0, -0.0782), ("Rear", -0.0518, GUARD_X1)):
        r_in, r_out, ch = 0.01205, 0.01400, 0.00028
        loop = [
            (x0, r_in), (x0, r_out - ch), (x0 + ch, r_out),
            (x1 - ch, r_out), (x1, r_out - ch), (x1, r_in),
        ]
        parts[f"Acoustic_Guard_Collar{label}"] = lathe_loop(
            f"Acoustic_Guard_Collar{label}", loop, 0, [m["steel"]], col,
            segs=128, u_repeat=2.0, uv_tile=0.035, angle_deg=36.0)

    parts["Acoustic_Guard_PerforatedTube"] = build_perforated_guard(col, m)

    # Inner carrier: turned polymer mandrel with end flanges.
    mandrel_prof = [
        (GUARD_TUBE_X0, 0.00560), (-0.07880, 0.00660), (-0.07820, 0.00720),
        (-0.07680, 0.00720), (-0.07640, 0.00600), (-0.05420, 0.00600),
        (-0.05380, 0.00720), (-0.05240, 0.00720), (-0.05180, 0.00660),
        (GUARD_TUBE_X1, 0.00560),
    ]
    parts["Acoustic_Core_Mandrel"] = lathe_solid(
        "Acoustic_Core_Mandrel", mandrel_prof, 0, [m["core"]], col,
        segs=48, u_repeat=1.0, uv_tile=0.04, angle_deg=40.0)

    # Six PZT rings, brass electrodes and dark isolators.
    centres = [-0.065325 + (k - 2.5) * 0.00375 for k in range(6)]
    ring_h = 0.00310
    piezo_objs = []
    for i, c in enumerate(centres):
        z0, z1 = c - ring_h * 0.5, c + ring_h * 0.5
        r_in, r_out, ch = 0.00600, 0.00845, 0.00024
        loop = [
            (z0, r_in), (z0, r_out - ch), (z0 + ch, r_out),
            (z1 - ch, r_out), (z1, r_out - ch), (z1, r_in),
        ]
        piezo_objs.append(lathe_loop(
            f"_tmp_piezo_{i}", loop, 0, [m["ceramic"]], col, segs=64,
            u_repeat=1.0, uv_tile=0.02, angle_deg=36.0, weighted=False))
    parts["Acoustic_Core_PiezoStack"] = join_objects(piezo_objs, "Acoustic_Core_PiezoStack", col,
                                                     angle_deg=36.0, weighted=True)

    elec_objs = []
    elec_h = 0.00020
    idx = 0
    for c in centres:
        for s in (-1.0, 1.0):
            ec = c + s * (ring_h * 0.5 + elec_h * 0.55)
            z0, z1 = ec - elec_h * 0.5, ec + elec_h * 0.5
            loop = [
                (z0, 0.00600), (z0, 0.00858), (z0 + 0.00005, 0.00863),
                (z1 - 0.00005, 0.00863), (z1, 0.00858), (z1, 0.00600),
            ]
            elec_objs.append(lathe_loop(
                f"_tmp_electrode_{idx}", loop, 0, [m["brass"]], col, segs=48,
                u_repeat=1.0, uv_tile=0.02, angle_deg=55.0, weighted=False))
            idx += 1
    parts["Acoustic_Core_Electrodes"] = join_objects(elec_objs, "Acoustic_Core_Electrodes", col,
                                                     angle_deg=55.0, weighted=True)

    iso_objs = []
    iso_h = 0.00052
    for i in range(5):
        c = centres[0] + (i + 0.5) * (centres[1] - centres[0])
        z0, z1 = c - iso_h * 0.5, c + iso_h * 0.5
        loop = [
            (z0, 0.00600), (z0, 0.00810), (z0 + 0.00010, 0.00826),
            (z1 - 0.00010, 0.00826), (z1, 0.00810), (z1, 0.00600),
        ]
        iso_objs.append(lathe_loop(
            f"_tmp_isolator_{i}", loop, 0, [m["core"]], col, segs=48,
            u_repeat=1.0, uv_tile=0.02, angle_deg=50.0, weighted=False))
    parts["Acoustic_Core_Isolators"] = join_objects(iso_objs, "Acoustic_Core_Isolators", col,
                                                    angle_deg=50.0, weighted=True)
    return parts


def build_perforated_guard(col, m):
    """A real perforated cylindrical guard: 24 x 9 staggered through-holes."""
    n_cols, n_rows = 24, 9
    ring_seg = 12
    R = GUARD_R
    hole_r = 0.00070
    stagger = 0.00050
    z0, z1 = GUARD_PERF_X0, GUARD_PERF_X1
    dz = (z1 - z0) / n_rows
    dth = 2.0 * pi / n_cols
    wc = 0.5 * R * dth
    hc = 0.5 * dz

    bm = bmesh.new()

    def cyl(theta, radius, zc):
        return bm.verts.new((radius * cos(theta), radius * sin(theta), zc))

    # Cell outline in CCW order: two interior points per side plus four exact
    # corners. Neighbouring cells therefore share every boundary vertex, so the
    # sheet tiles without slits and every Solidify rim belongs to a real hole.
    cell_outline = [
        (wc, -hc / 3.0), (wc, hc / 3.0), (wc, hc),
        (wc / 3.0, hc), (-wc / 3.0, hc), (-wc, hc),
        (-wc, hc / 3.0), (-wc, -hc / 3.0), (-wc, -hc),
        (-wc / 3.0, -hc), (wc / 3.0, -hc), (wc, -hc),
    ]
    outline_angles = []
    for s_off, t_off in cell_outline:
        ang = math.atan2(t_off, s_off)
        if ang < 0.0:
            ang += 2.0 * pi
        outline_angles.append(ang)

    for row in range(n_rows):
        grid_z = z0 + (row + 0.5) * dz
        hole_shift = stagger if (row % 2 == 0) else -stagger
        for col_i in range(n_cols):
            grid_theta = -pi * 0.5 + (col_i + 0.5) * dth
            outer_v, inner_v = [], []
            for k, (s_off, t_off) in enumerate(cell_outline):
                outer_v.append(cyl(grid_theta + s_off / R, R, grid_z + t_off))
                a = outline_angles[k]
                s_in = hole_shift + hole_r * cos(a)
                z_in = hole_r * sin(a)
                inner_v.append(cyl(grid_theta + s_in / R, R, grid_z + z_in))
            for k in range(len(cell_outline)):
                kn = (k + 1) % len(cell_outline)
                bm.faces.new((outer_v[k], outer_v[kn], inner_v[kn], inner_v[k]))

    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=1e-7)
    bm.faces.ensure_lookup_table()
    bm.normal_update()
    # Make sure the single-sided sheet faces radially outward.
    score = 0.0
    for f in bm.faces:
        c = f.calc_center_median()
        radial = Vector((c.x, c.y, 0.0))
        if radial.length > 1e-9:
            score += f.normal.dot(radial.normalized())
    if score < 0:
        bmesh.ops.reverse_faces(bm, faces=list(bm.faces))
    for f in bm.faces:
        f.smooth = True

    mesh = bpy.data.meshes.new("Acoustic_Guard_PerforatedTube")
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(m["guard"])
    obj = bpy.data.objects.new("Acoustic_Guard_PerforatedTube", mesh)
    col.objects.link(obj)

    # Cylindrical UVs before the axis rotation.
    uv = mesh.uv_layers.new(name="UVMap")
    for poly in mesh.polygons:
        for li in poly.loop_indices:
            co = mesh.vertices[mesh.loops[li].vertex_index].co
            theta = math.atan2(co.y, co.x)
            uv.data[li].uv = (theta / (2.0 * pi) * 2.0, co.z / 0.036)

    solid = obj.modifiers.new("GuardThickness", "SOLIDIFY")
    solid.thickness = GUARD_THICKNESS
    solid.offset = -1.0
    solid.use_rim = True
    solid.use_even_offset = True
    apply_modifier(obj, solid.name)
    mesh = obj.data
    mesh.transform(X_ROT)
    finish_normals(obj, smooth=True, angle_deg=40.0, weighted=True)
    return obj


def catmull_rom(points, samples_per_seg=16):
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


def build_cable(col, m):
    # World-space points: straight exit from the boot, gentle fall to the table,
    # then a relaxed arc lying on the surface. All bends are wider than 15x cable diameter.
    control = [
        (0.08000, 0.0000, 0.0000),
        (0.09000, 0.0000, 0.0000),
        (0.10050, 0.0000, 0.0000),
        (0.11250, 0.0000, -0.0002),
        (0.12900, 0.0005, -0.0030),
        (0.14750, 0.0020, -0.0080),
        (0.16900, 0.0050, -0.0110),
        (0.19400, 0.0100, CABLE_FLOOR_Z),
        (0.22100, 0.0200, CABLE_FLOOR_Z),
        (0.24100, 0.0380, CABLE_FLOOR_Z),
        (0.24750, 0.0610, CABLE_FLOOR_Z),
        (0.23650, 0.0835, CABLE_FLOOR_Z),
        (0.21300, 0.0985, CABLE_FLOOR_Z),
        (0.18700, 0.1045, CABLE_FLOOR_Z),
    ]
    samples = catmull_rom(control, samples_per_seg=18)
    # Never let the centreline dip into the tabletop.
    for p in samples:
        if p.z < CABLE_FLOOR_Z:
            p.z = CABLE_FLOOR_Z
    # Resample by arc length for even rings.
    dist = [0.0]
    for i in range(1, len(samples)):
        dist.append(dist[-1] + (samples[i] - samples[i - 1]).length)
    total_len = dist[-1]
    n_rings = 190
    ring_pts = []
    j = 0
    for i in range(n_rings):
        target = total_len * i / (n_rings - 1)
        while j < len(dist) - 2 and dist[j + 1] < target:
            j += 1
        seg_len = max(dist[j + 1] - dist[j], 1e-9)
        f = (target - dist[j]) / seg_len
        ring_pts.append(samples[j].lerp(samples[j + 1], f))

    tangents = []
    for i in range(n_rings):
        if i == 0:
            t = ring_pts[1] - ring_pts[0]
        elif i == n_rings - 1:
            t = ring_pts[-1] - ring_pts[-2]
        else:
            t = ring_pts[i + 1] - ring_pts[i - 1]
        tangents.append(t.normalized())

    # Parallel-transport frames. Start with a vector perpendicular to the +X tangent.
    normals = []
    n = Vector((0.0, 0.0, 1.0))
    n = (n - tangents[0] * n.dot(tangents[0])).normalized()
    normals.append(n)
    for i in range(1, n_rings):
        prev_t, cur_t = tangents[i - 1], tangents[i]
        axis = prev_t.cross(cur_t)
        if axis.length > 1e-9:
            angle = prev_t.angle(cur_t)
            n = Matrix.Rotation(angle, 3, axis.normalized()) @ normals[-1]
        n = (n - cur_t * n.dot(cur_t)).normalized()
        normals.append(n)

    radial_segs = 24
    verts = []
    for i in range(n_rings):
        t = tangents[i]
        n = normals[i]
        b = t.cross(n).normalized()
        for j in range(radial_segs):
            a = 2.0 * pi * j / radial_segs
            verts.append(tuple(ring_pts[i] + (n * cos(a) + b * sin(a)) * R_CABLE))
    faces, fuvs, fmats = [], [], []
    arc = [total_len * i / (n_rings - 1) for i in range(n_rings)]

    def vid(i, j):
        return i * radial_segs + (j % radial_segs)

    for i in range(n_rings - 1):
        v0, v1 = arc[i] / 0.045, arc[i + 1] / 0.045
        for j in range(radial_segs):
            faces.append((vid(i, j), vid(i + 1, j), vid(i + 1, j + 1), vid(i, j + 1)))
            u0, u1 = j / radial_segs * 2.0, (j + 1) / radial_segs * 2.0
            fuvs.append([(u0, v0), (u0, v1), (u1, v1), (u1, v0)])
            fmats.append(0)
    # End caps.
    c0 = len(verts)
    verts.append(tuple(ring_pts[0]))
    for j in range(radial_segs):
        faces.append((c0, vid(0, j + 1), vid(0, j)))
        fuvs.append([(0.5, 0.5), (0.55, 0.5), (0.5, 0.55)])
        fmats.append(0)
    c1 = len(verts)
    verts.append(tuple(ring_pts[-1]))
    for j in range(radial_segs):
        faces.append((c1, vid(n_rings - 1, j), vid(n_rings - 1, j + 1)))
        fuvs.append([(0.5, 0.5), (0.5, 0.55), (0.55, 0.5)])
        fmats.append(0)
    obj = create_mesh_object("Cable_MarineGrade", verts, faces, fuvs, fmats, [m["cable"]], col,
                             smooth=True, angle_deg=80.0, weighted=False, recalc=True,
                             rotate_x=False)
    return obj, total_len


def build_identification(col, m):
    R_out, R_in = PLATE_R_OUT, PLATE_R_IN
    x_half = PLATE_LENGTH * 0.5
    half_phi = (PLATE_ARC_WIDTH * 0.5) / R_out
    n_x, n_p = 16, 16
    # Two-layer curved rectangular plate shell.
    verts = []
    for r in (R_in, R_out):
        for ix in range(n_x + 1):
            x = PLATE_X_CENTER - x_half + 2.0 * x_half * ix / n_x
            for ip in range(n_p + 1):
                phi = -half_phi + 2.0 * half_phi * ip / n_p
                verts.append((x, -r * cos(phi), r * sin(phi)))

    def pid(layer, ix, ip):
        return layer * (n_x + 1) * (n_p + 1) + ix * (n_p + 1) + ip

    faces, fuvs, fmats = [], [], []
    # Outer and inner surfaces.
    for layer, flip in ((1, False), (0, True)):
        for ix in range(n_x):
            for ip in range(n_p):
                quad = [pid(layer, ix, ip), pid(layer, ix + 1, ip),
                        pid(layer, ix + 1, ip + 1), pid(layer, ix, ip + 1)]
                if flip:
                    quad.reverse()
                faces.append(tuple(quad))
                uv_quad = []
                for v in quad:
                    co = Vector(verts[v])
                    x, phi = co.x, math.atan2(co.z, -co.y)
                    uv_quad.append((x / 0.04, phi * R_out / 0.04))
                fuvs.append(uv_quad)
                fmats.append(0)
    # Four side walls.
    for ix in range(n_x):
        for ip, swap in ((0, False), (n_p, True)):
            q = [pid(0, ix, ip), pid(0, ix + 1, ip), pid(1, ix + 1, ip), pid(1, ix, ip)]
            if swap:
                q.reverse()
            faces.append(tuple(q))
            fuvs.append([(0, 0), (1, 0), (1, 0.05), (0, 0.05)])
            fmats.append(0)
    for ip in range(n_p):
        for ix, swap in ((0, True), (n_x, False)):
            q = [pid(0, ix, ip), pid(0, ix, ip + 1), pid(1, ix, ip + 1), pid(1, ix, ip)]
            if swap:
                q.reverse()
            faces.append(tuple(q))
            fuvs.append([(0, 0), (1, 0), (1, 0.05), (0, 0.05)])
            fmats.append(0)
    plate = create_mesh_object("ID_Plate_EtchedSteel", verts, faces, fuvs, fmats, [m["plate"]], col,
                               smooth=True, angle_deg=28.0, weighted=True, recalc=True, rotate_x=False)

    # Curved, laser-etched lettering on the plate.
    lines = [
        ("H-28 HYDROPHONE", 0.00330, 0.00525),
        ("S/N 0417-2291", 0.00310, 0.00175),
        ("MAX DEPTH 500 m", 0.00310, -0.00175),
        ("316L STAINLESS", 0.00285, -0.00525),
    ]
    text_objs = []
    metrics = []
    for li, (body, size, y_offset) in enumerate(lines):
        curve = bpy.data.curves.new(f"_tmp_text_curve_{li}", type="FONT")
        curve.body = body
        curve.size = size
        curve.align_x = "CENTER"
        curve.align_y = "CENTER"
        curve.extrude = 0.000035
        curve.resolution_u = 3
        curve.space_character = 1.04
        tobj = bpy.data.objects.new(f"_tmp_text_{li}", curve)
        col.objects.link(tobj)
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(tobj.evaluated_get(dg))
        bpy.data.objects.remove(tobj, do_unlink=True)
        bpy.data.curves.remove(curve)

        xs = [v.co.x for v in me.vertices]
        ys = [v.co.y for v in me.vertices]
        width = max(xs) - min(xs)
        height = max(ys) - min(ys)
        max_width = 0.0280
        fit = min(1.0, max_width / max(width, 1e-9))
        if fit < 1.0:
            for v in me.vertices:
                v.co.x *= fit
                v.co.y *= fit
                v.co.z *= fit
            width *= fit
            height *= fit
        # Wrap local x along the sensor axis and local y around the barrel.
        for v in me.vertices:
            lx, ly, lz = v.co.x, v.co.y, v.co.z
            phi = y_offset / R_out + ly / R_out
            r = R_out + lz
            v.co = Vector((PLATE_X_CENTER + lx, -r * cos(phi), r * sin(phi)))
        me.update()
        me.materials.clear()
        me.materials.append(m["etch"])
        for poly in me.polygons:
            poly.use_smooth = False
        obj = bpy.data.objects.new(f"_tmp_text_mesh_{li}", me)
        col.objects.link(obj)
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
        me.update()
        text_objs.append(obj)
        metrics.append({"line": body, "width_mm": round(width * 1000, 2), "height_mm": round(height * 1000, 2)})
    markings = join_objects(text_objs, "ID_Markings_Etched", col, smooth=False, weighted=False)
    return plate, markings, metrics


# ---------------------------------------------------------------------------
# Asset assembly
# ---------------------------------------------------------------------------

def build_asset():
    scene = reset_scene()
    materials = build_materials()

    asset_col = bpy.data.collections.new("Hydrophone_H28")
    scene.collection.children.link(asset_col)

    root = bpy.data.objects.new("Hydrophone_H28", None)
    root.empty_display_type = "CUBE"
    root.empty_display_size = 0.022
    asset_col.objects.link(root)

    def group(name):
        e = bpy.data.objects.new(name, None)
        e.empty_display_type = "PLAIN_AXES"
        e.empty_display_size = 0.015
        e.parent = root
        asset_col.objects.link(e)
        return e

    g_housing = group("Assembly_MainHousing")
    g_guard = group("Assembly_AcousticSection")
    g_ends = group("Assembly_EndFittings")
    g_gland = group("Assembly_CableGland")
    g_cable = group("Assembly_Cable")
    g_id = group("Assembly_Identification")

    def parent(obj, grp):
        obj.parent = grp
        obj.matrix_parent_inverse = Matrix.Identity(4)
        return obj

    # Build every component.
    parent(build_housing(asset_col, materials), g_housing)
    parent(build_front_cap(asset_col, materials), g_ends)
    rear_cap, rear_oring = build_rear_cap(asset_col, materials)
    parent(rear_cap, g_ends)
    parent(rear_oring, g_gland)

    acoustic = build_acoustic_section(asset_col, materials)
    for obj in acoustic.values():
        parent(obj, g_guard)

    gland = build_gland(asset_col, materials)
    for obj in gland.values():
        parent(obj, g_gland)

    cable, cable_len = build_cable(asset_col, materials)
    parent(cable, g_cable)

    plate, markings, text_metrics = build_identification(asset_col, materials)
    parent(plate, g_id)
    parent(markings, g_id)

    # Root metadata (exported to glTF extras).
    root["asset_id"] = "T-01_hydrophone"
    root["model"] = "H-28"
    root["description"] = "Compact research hydrophone, 316L stainless housing, guarded acoustic section"
    root["serial_number"] = "0417-2291"
    root["depth_rating_m"] = 500
    root["sensor_length_mm"] = 180.0
    root["housing_diameter_mm"] = 28.0
    root["cable_diameter_mm"] = 5.0
    root["cable_visible_length_mm"] = round(cable_len * 1000.0, 1)
    root["units"] = "metres"
    root["orientation"] = "Sensor axis +X; acoustic end -X; cable gland +X; nameplate faces -Y (Blender) / +Z (glTF)"
    root["pivot"] = "Centre of the 180 mm sensor body, on the sensor axis"
    root["materials_standard"] = "PBR metallic-roughness; textures embedded in GLB"
    root["source"] = "Procedural Blender build (tools/build_hydrophone.py)"

    bpy.context.view_layer.update()
    return scene, asset_col, root, materials, text_metrics, cable_len


def asset_stats(asset_col, cable_len, text_metrics):
    meshes = [o for o in asset_col.all_objects if o.type == "MESH"]
    per_mesh = []
    total_v = total_t = 0
    for obj in sorted(meshes, key=lambda o: o.name):
        me = obj.data
        me.calc_loop_triangles()
        tris = len(me.loop_triangles)
        verts = len(me.vertices)
        total_v += verts
        total_t += tris
        xs = [v.co.x for v in me.vertices]
        ys = [v.co.y for v in me.vertices]
        zs = [v.co.z for v in me.vertices]
        per_mesh.append({
            "name": obj.name,
            "parent": obj.parent.name if obj.parent else None,
            "vertices": verts,
            "triangles": tris,
            "bounds_min_m": [round(min(xs), 6), round(min(ys), 6), round(min(zs), 6)],
            "bounds_max_m": [round(max(xs), 6), round(max(ys), 6), round(max(zs), 6)],
            "materials": [slot.material.name for slot in obj.material_slots if slot.material],
            "modifiers": [mod.type for mod in obj.modifiers],
            "location": [round(c, 8) for c in obj.location],
            "scale": [round(c, 8) for c in obj.scale],
        })
    body = [o for o in meshes if o.name != "Cable_MarineGrade"]
    bverts = [v.co for o in body for v in o.data.vertices]
    body_min = [min(v[i] for v in bverts) for i in range(3)]
    body_max = [max(v[i] for v in bverts) for i in range(3)]
    averts = [v.co for o in meshes for v in o.data.vertices]
    all_min = [min(v[i] for v in averts) for i in range(3)]
    all_max = [max(v[i] for v in averts) for i in range(3)]
    return {
        "mesh_count": len(meshes),
        "vertices": total_v,
        "triangles": total_t,
        "body_bounds_min_m": [round(v, 6) for v in body_min],
        "body_bounds_max_m": [round(v, 6) for v in body_max],
        "body_dimensions_mm": [round((body_max[i] - body_min[i]) * 1000.0, 3) for i in range(3)],
        "all_bounds_min_m": [round(v, 6) for v in all_min],
        "all_bounds_max_m": [round(v, 6) for v in all_max],
        "all_dimensions_mm": [round((all_max[i] - all_min[i]) * 1000.0, 3) for i in range(3)],
        "cable_visible_length_mm": round(cable_len * 1000.0, 1),
        "text_lines": text_metrics,
        "meshes": per_mesh,
    }


# ---------------------------------------------------------------------------
# Export
# ---------------------------------------------------------------------------

def export_asset(asset_col, root):
    os.makedirs(HERE, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for obj in asset_col.all_objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = root
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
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


def add_camera(col, name, location, target, lens=55.0, fstop=None, focus_dist=None):
    data = bpy.data.cameras.new(name)
    data.lens = lens
    data.sensor_width = 36.0
    data.sensor_fit = "HORIZONTAL"
    data.clip_start = 0.005
    data.clip_end = 20.0
    obj = bpy.data.objects.new(name, data)
    obj.location = location
    col.objects.link(obj)
    look_at(obj, target)
    if fstop is not None:
        data.dof.use_dof = True
        data.dof.aperture_fstop = fstop
        data.dof.focus_distance = focus_dist if focus_dist is not None else (Vector(target) - Vector(location)).length
    return obj


def build_studio(scene):
    studio = bpy.data.collections.new("Studio")
    scene.collection.children.link(studio)

    # Seamless matte cyclorama; floor is tangent to the 28 mm body.
    profile = []
    for i in range(18):
        t = i / 17.0
        y = -0.95 + (0.30 - (-0.95)) * t
        profile.append((y, FLOOR_Z))
    radius = 0.25
    cy, cz = 0.30, FLOOR_Z + radius
    for i in range(1, 21):
        a = -pi * 0.5 + (pi * 0.5) * i / 20.0
        profile.append((cy + radius * cos(a), cz + radius * sin(a)))
    for i in range(1, 12):
        z = cz + (0.95 - cz) * i / 11.0
        profile.append((0.55, z))
    xs = [-1.25, 1.25]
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
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    # Face the cyclorama up / toward the camera.
    bm.normal_update()
    if sum(f.normal.z for f in bm.faces) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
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

    # Cameras.
    add_camera(studio, "Studio_Camera_Hero", (-0.085, -0.520, 0.265), (0.073, 0.032, -0.004),
               lens=55.0, fstop=11.0)
    add_camera(studio, "Studio_Camera_DetailAcoustic", (-0.086, -0.165, 0.076), (-0.058, -0.006, 0.000),
               lens=82.0)
    add_camera(studio, "Studio_Camera_DetailConnector", (0.118, -0.205, 0.088), (0.067, 0.005, -0.001),
               lens=82.0)

    # Lights. Energies are tuned for a 180 mm prop at roughly 0.5 m.
    add_area_light(studio, "Studio_Light_Key", (-0.24, -0.38, 0.40), (0.005, 0.0, 0.000),
                   0.55, 0.42, 4.4, (1.0, 0.965, 0.925))
    add_area_light(studio, "Studio_Light_Fill", (0.36, -0.36, 0.22), (0.060, 0.01, -0.004),
                   0.50, 0.36, 1.8, (0.84, 0.91, 1.0))
    add_area_light(studio, "Studio_Light_RimStrip", (0.18, 0.36, 0.26), (0.040, 0.015, -0.002),
                   0.085, 0.62, 4.6, (0.82, 0.90, 1.0))
    add_area_light(studio, "Studio_Light_TopStrip", (0.03, -0.05, 0.44), (0.030, 0.004, 0.000),
                   0.58, 0.075, 1.3, (1.0, 1.0, 1.0))
    add_area_light(studio, "Studio_Light_FrontSoft", (-0.02, -0.46, 0.095), (0.025, 0.0, 0.002),
                   0.42, 0.22, 1.0, (1.0, 0.98, 0.95))

    # Dark studio world.
    world = bpy.data.worlds.new("Studio_World")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.018, 0.024, 0.033, 1.0)
    bg.inputs["Strength"].default_value = 0.20
    scene.world = world

    # Render configuration.
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 128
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
    os.makedirs(os.path.join(HERE, "renders"), exist_ok=True)
    scene.render.filepath = os.path.join(HERE, "renders", "hydrophone_hero.png")
    scene.camera = bpy.data.objects.get("Studio_Camera_Hero")
    return studio


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main():
    textures = make_textures()
    log("textures generated", list(textures.keys()))
    scene, asset_col, root, materials, text_metrics, cable_len = build_asset()
    stats = asset_stats(asset_col, cable_len, text_metrics)
    log("asset built:", stats["mesh_count"], "meshes,", stats["vertices"], "verts,", stats["triangles"], "tris")
    log("body dimensions (mm):", stats["body_dimensions_mm"], "bounds", stats["body_bounds_min_m"], stats["body_bounds_max_m"])
    log("text metrics:", text_metrics)

    export_asset(asset_col, root)
    studio = build_studio(scene)

    # Pack textures so the .blend is self-contained.
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
    log("blend saved", OUT_BLEND, round(os.path.getsize(OUT_BLEND) / 1024.0, 1), "KiB")

    manifest = {
        "asset": "T-01_hydrophone",
        "model": "H-28",
        "generated_by": "tools/build_hydrophone.py",
        "blender_version": bpy.app.version_string,
        "blend_file": "tools/hydrophone.blend",
        "glb_file": "tools/hydrophone.glb",
        "glb_bytes": os.path.getsize(OUT_GLB),
        "textures": {k: f"tools/textures/{v}" for k, v in textures.items()},
        "materials": [mat.name for mat in materials.values()],
        "dimensions_specified_mm": {
            "sensor_length": 180.0,
            "main_housing_diameter": 28.0,
            "cable_diameter": 5.0,
        },
        "stats": stats,
    }
    with open(MANIFEST, "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, indent=2)
    log("manifest written", MANIFEST)
    log("BUILD_DONE")


if __name__ == "__main__":
    main()
