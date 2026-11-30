"""Shared helpers for the Vanishing Points CharMorph character pipeline.

Everything here works on the real CharMorph/Vitruvian data (no placeholders):
  * groomed hair strands  -> exportable ribbon mesh
  * particle eyelashes/eyebrows -> ribbon mesh
  * UDIM EXR tiles -> single game atlas + UV remap
  * plain PBR materials for garments, leather, hair
"""
import os
import math

import bpy
import numpy as np
from mathutils import Vector


# ---------------------------------------------------------------- utilities
def log(*args):
    print("[CM]", *args, flush=True)


def clear_scene():
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.images,
                 bpy.data.lights, bpy.data.cameras, bpy.data.armatures):
        for item in list(coll):
            if item.users == 0:
                coll.remove(item)


def set_active(obj):
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


# ---------------------------------------------------------------- hair
def _strand_arrays(cnts, data, roots=None):
    """Split the packed CharMorph hair format into per-strand point lists."""
    out, pos = [], 0
    for c in cnts:
        n = int(c)
        pts = data[pos:pos + n]
        pos += n
        if roots is not None:
            pts = np.vstack((roots[len(out)], pts))
        out.append(pts)
    return out


def ribbons_from_strands(name, strands, width, taper=0.55, head_center=(0.0, 0.0, 1.655)):
    """Build a double-sided ribbon mesh (2 verts per point) from strand polylines."""
    verts, faces = [], []
    hc = Vector(head_center)
    for pts in strands:
        if len(pts) < 2:
            continue
        p = [Vector(v) for v in pts]
        n_pts = len(p)
        base = len(verts)
        for i, co in enumerate(p):
            tan = (p[min(i + 1, n_pts - 1)] - p[max(i - 1, 0)])
            if tan.length < 1e-9:
                tan = Vector((0, 0, -1))
            tan.normalize()
            radial = (co - hc)
            if radial.length < 1e-6:
                radial = Vector((0, -1, 0))
            radial.normalize()
            side = tan.cross(radial)
            if side.length < 1e-6:
                side = tan.cross(Vector((1, 0, 0)))
            side.normalize()
            t = i / (n_pts - 1)
            w = width * (1.0 - taper * t)
            verts.append(co + side * (w * 0.5))
            verts.append(co - side * (w * 0.5))
        for i in range(n_pts - 1):
            a = base + i * 2
            faces.append((a, a + 1, a + 3, a + 2))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(v) for v in verts], [], faces)
    mesh.validate()
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def hairstyle_strands(char, style):
    z = char.get_np(f"hairstyles/{style}.npz")
    if z is None:
        raise RuntimeError("hairstyle data missing: " + style)
    return z["cnt"], z["data"].astype(np.float64)


def snap_roots_to_scalp(body, strands, offset=0.0012):
    """Replace first point of each strand with a point on the body surface."""
    from mathutils.bvhtree import BVHTree
    dg = bpy.context.evaluated_depsgraph_get()
    ev = body.evaluated_get(dg)
    me = ev.to_mesh()
    bvh = BVHTree.FromPolygons([body.matrix_world @ v.co for v in me.vertices],
                               [tuple(p.vertices) for p in me.polygons])
    ev.to_mesh_clear()
    roots = []
    for pts in strands:
        co = Vector(pts[0])
        hit, normal, _idx, _dist = bvh.find_nearest(co)
        if hit is None:
            roots.append(np.array([co[:]]))
            continue
        roots.append(np.array([(hit + normal * offset)[:]]))
    return roots


def particles_to_strands(obj, psys_index):
    psys = obj.particle_systems[psys_index]
    strands = []
    mw = obj.matrix_world
    for p in psys.particles:
        keys = p.hair_keys
        if len(keys) < 2:
            continue
        pts = [mw @ k.co_local for k in keys]
        strands.append(np.array([[*v] for v in pts]))
    return strands


# ---------------------------------------------------------------- textures
def _tile_index(name):
    base = os.path.basename(name)
    parts = base.split(".")
    for part in reversed(parts[:-1]):
        if part.isdigit() and len(part) == 4:
            return int(part)
    return None


def load_tile_pixels(path, size):
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    buf = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(buf)
    buf = buf.reshape(h, w, 4)
    bpy.data.images.remove(img)
    if (w, h) != (size, size):
        step = max(1, w // size)
        buf = buf[::step, ::step]
        if buf.shape[0] != size or buf.shape[1] != size:
            out = np.empty((size, size, 4), dtype=np.float32)
            yi = (np.arange(size) * (buf.shape[0] / size)).astype(int)
            xi = (np.arange(size) * (buf.shape[1] / size)).astype(int)
            out[:] = buf[yi][:, xi]
            buf = out
    return buf


def build_atlas(image_paths, tile_size=2048, name="atlas"):
    """Pack UDIM tiles of one image set into a single square-ish atlas."""
    tiles = {}
    for p in image_paths:
        ti = _tile_index(p)
        if ti is None:
            continue
        u = (ti - 1001) % 10
        v = (ti - 1001) // 10
        tiles[(u, v)] = p
    if not tiles:
        return None, None
    us = [k[0] for k in tiles]
    vs = [k[1] for k in tiles]
    u0, u1, v0, v1 = min(us), max(us), min(vs), max(vs)
    cols, rows = u1 - u0 + 1, v1 - v0 + 1
    W, H = cols * tile_size, rows * tile_size
    atlas = np.zeros((H, W, 4), dtype=np.float32)
    atlas[..., 3] = 1.0
    for (u, v), path in tiles.items():
        px = load_tile_pixels(path, tile_size)
        cx, cy = u - u0, v - v0
        atlas[cy * tile_size:(cy + 1) * tile_size,
              cx * tile_size:(cx + 1) * tile_size] = px
    info = {"u0": u0, "v0": v0, "cols": cols, "rows": rows,
            "tile_size": tile_size, "width": W, "height": H}
    return atlas, info


def atlas_to_image(atlas, name, path, non_color=False):
    H, W = atlas.shape[:2]
    img = bpy.data.images.new(name, W, H, alpha=False, float_buffer=False)
    img.colorspace_settings.name = "Non-Color" if non_color else "sRGB"
    img.pixels.foreach_set(atlas.reshape(-1))
    img.file_format = "PNG"
    img.filepath_raw = path
    img.save()
    img.pack()
    return img


def height_to_normal(height, strength=2.0):
    """Sobel height -> tangent-space normal atlas (OpenGL +Y)."""
    h = height[..., 0].astype(np.float32)
    dx = np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)
    dy = np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)
    nx = -dx * strength
    ny = -dy * strength
    nz = np.ones_like(h)
    ln = np.sqrt(nx * nx + ny * ny + nz * nz)
    out = np.empty((h.shape[0], h.shape[1], 4), dtype=np.float32)
    out[..., 0] = nx / ln * 0.5 + 0.5
    out[..., 1] = ny / ln * 0.5 + 0.5
    out[..., 2] = nz / ln * 0.5 + 0.5
    out[..., 3] = 1.0
    return out


def remap_uvs(obj, info):
    """Map UDIM UV coordinates onto the packed atlas."""
    if not info:
        return
    uv = obj.data.uv_layers.active
    if uv is None:
        return
    cols, rows = info["cols"], info["rows"]
    u0, v0 = info["u0"], info["v0"]
    arr = np.empty(len(uv.data) * 2, dtype=np.float32)
    uv.data.foreach_get("uv", arr)
    arr = arr.reshape(-1, 2)
    arr[:, 0] = (arr[:, 0] - u0) / cols
    arr[:, 1] = (arr[:, 1] - v0) / rows
    uv.data.foreach_set("uv", arr.reshape(-1))


# ---------------------------------------------------------------- materials
def _principled(name):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    return mat, nt, bsdf


def make_pbr(name, base_color=(0.5, 0.5, 0.5, 1), roughness=0.6, metallic=0.0,
             base_tex=None, rough_tex=None, normal_tex=None, normal_strength=1.0,
             sheen=0.0, specular=0.5, subsurface=0.0):
    mat, nt, bsdf = _principled(name)
    bsdf.inputs["Base Color"].default_value = base_color
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Sheen Weight" in bsdf.inputs:
        bsdf.inputs["Sheen Weight"].default_value = sheen
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular
    if subsurface and "Subsurface Weight" in bsdf.inputs:
        bsdf.inputs["Subsurface Weight"].default_value = subsurface
        bsdf.inputs["Subsurface Radius"].default_value = (0.08, 0.03, 0.015)
    if base_tex:
        node = nt.nodes.new("ShaderNodeTexImage")
        node.image = base_tex
        node.location = (-600, 300)
        nt.links.new(node.outputs["Color"], bsdf.inputs["Base Color"])
    if rough_tex:
        node = nt.nodes.new("ShaderNodeTexImage")
        node.image = rough_tex
        node.image.colorspace_settings.name = "Non-Color"
        node.location = (-600, 0)
        nt.links.new(node.outputs["Color"], bsdf.inputs["Roughness"])
    if normal_tex:
        node = nt.nodes.new("ShaderNodeTexImage")
        node.image = normal_tex
        node.image.colorspace_settings.name = "Non-Color"
        node.location = (-600, -300)
        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nmap.inputs["Strength"].default_value = normal_strength
        nmap.location = (-300, -300)
        nt.links.new(node.outputs["Color"], nmap.inputs["Color"])
        nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def procedural_normal(name, kind="weave", size=512, strength=0.35, scale=6.0):
    """Tileable fabric / leather micro-normal generated numerically."""
    y, x = np.mgrid[0:size, 0:size].astype(np.float32) / size
    if kind == "weave":
        h = (np.sin(x * np.pi * 2 * size / 32.0) * 0.5
             + np.sin(y * np.pi * 2 * size / 32.0) * 0.5)
        h += 0.35 * np.sin((x + y) * np.pi * 2 * scale)
    elif kind == "twill":
        h = np.sin((x * 6 + y * 3) * np.pi * 2 * scale) * 0.6
        h += np.sin(y * np.pi * 2 * size / 24.0) * 0.4
    else:  # leather
        rng = np.random.default_rng(7)
        h = rng.normal(0, 1, (size, size)).astype(np.float32)
        k = 9
        h = sum(np.roll(np.roll(h, i, 0), j, 1) for i in range(-k, k + 1, 3)
                for j in range(-k, k + 1, 3))
        h = h / (np.abs(h).max() + 1e-6)
    h = (h - h.min()) / (h.max() - h.min() + 1e-9)
    height = np.stack((h, h, h, np.ones_like(h)), axis=-1)
    nrm = height_to_normal(height, strength=strength)
    return nrm


def normal_image_from_array(arr, name, path):
    img = bpy.data.images.new(name, arr.shape[1], arr.shape[0], alpha=False, float_buffer=False)
    img.colorspace_settings.name = "Non-Color"
    img.pixels.foreach_set(arr.reshape(-1))
    img.file_format = "PNG"
    img.filepath_raw = path
    img.save()
    img.pack()
    return img
