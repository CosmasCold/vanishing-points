"""
Rugged Field Tablet - native Blender source generator.

Builds the physical device as editable geometry (no imported Godot meshes, no
fonts, no external silhouettes), then writes:
    blender/rugged_field_tablet.blend
    assets/models/rugged_field_tablet_lod0.glb / _lod1 / _lod2
    assets/models/rugged_field_tablet_lod0.fbx

Designed to match the approved Vanishing Points Survey Tablet construction so the
silhouette, hardware layout and surface language are identical while every marking
is removed and branding becomes a swappable decal.

Run:  blender --background --python tools/build_tablet.py -- [--render]
"""

from __future__ import annotations

import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
TEX = os.path.join(ROOT, "assets", "textures", "polymer")
OUT_MODELS = os.path.join(ROOT, "assets", "models")
# The FBX lives in a .gdignore'd folder so Godot does not try to import it through
# Blender when the project is opened.
OUT_FBX = os.path.join(OUT_MODELS, "source")
OUT_BLEND = os.path.join(ROOT, "blender", "rugged_field_tablet.blend")

# ----------------------------------------------------------------------------
# Device specification (metres, Godot axis order: X right, Y up, Z out of screen)
# ----------------------------------------------------------------------------
BODY_W, BODY_H, BODY_D = 0.330, 0.222, 0.035
DISPLAY_W, DISPLAY_H = 0.280, 0.175
DISPLAY_Z = 0.0147
GLASS_Z = 0.0155
UV_SCALE = 0.11  # original planar projection scale

SEG = 24  # arc subdivisions per rounded corner (LOD0)


def V(x: float, y: float, z: float) -> Vector:
    """Godot-space point -> Blender-space point (Z up, -Y is the front face)."""
    return Vector((x, -z, y))


def uv_of(x: float, y: float) -> tuple[float, float]:
    return (x / UV_SCALE, -y / UV_SCALE)


# ----------------------------------------------------------------------------
# Geometry primitives
# ----------------------------------------------------------------------------
def contour(w: float, h: float, r: float, z: float, seg: int = SEG) -> list[tuple]:
    """Rounded-rectangle cross-section, CCW, starting on the +X axis."""
    r = max(r, 1e-5)
    pts = []
    sxs = [1, -1, -1, 1]
    sys_ = [1, 1, -1, -1]
    for corner in range(4):
        cx = sxs[corner] * (w * 0.5 - r)
        cy = sys_[corner] * (h * 0.5 - r)
        for step in range(seg + 1):
            a = corner * math.pi * 0.5 + step / seg * math.pi * 0.5
            pts.append((cx + math.cos(a) * r, cy + math.sin(a) * r, z))
    return pts


def loft(name, profiles, material, cap_front=True, cap_back=True):
    """Loft a stack of equal-length cross-sections into a closed shell."""
    n = len(profiles[0])
    k_count = len(profiles)
    verts, uvs, faces = [], [], []

    def index(k, j):
        return k * n + j

    for prof in profiles:
        for (x, y, z) in prof:
            verts.append(V(x, y, z))
            uvs.append(uv_of(x, y))

    for k in range(k_count - 1):
        for j in range(n):
            jn = (j + 1) % n
            faces.append((index(k, j), index(k, jn), index(k + 1, jn)))
            faces.append((index(k, j), index(k + 1, jn), index(k + 1, j)))

    if cap_back:
        centre = len(verts)
        verts.append(V(0, 0, profiles[0][0][2]))
        uvs.append((0.0, 0.0))
        for j in range(n):
            faces.append((centre, index(0, (j + 1) % n), index(0, j)))
    if cap_front:
        centre = len(verts)
        verts.append(V(0, 0, profiles[-1][0][2]))
        uvs.append((0.0, 0.0))
        for j in range(n):
            faces.append((centre, index(k_count - 1, j), index(k_count - 1, (j + 1) % n)))

    return Part(name, verts, faces, uvs, material)


def rounded(name, w, h, d, r, bevel, material, pos=(0, 0, 0), seg: int = SEG):
    """Rounded slab with a bevelled silhouette, matching the original builder."""
    b = max(bevel, 1e-5)
    inner = max(r - bevel, 2e-4)
    profiles = [
        contour(w - b * 2, h - b * 2, inner, -d * 0.5, seg),
        contour(w, h, r, -d * 0.5 + b, seg),
        contour(w, h, r, d * 0.5 - b, seg),
        contour(w - b * 2, h - b * 2, inner, d * 0.5, seg),
    ]
    p = loft(name, profiles, material, True, True)
    p.offset(pos)
    return p


def slab(name, w, h, thickness, material, pos=(0, 0, 0), rot_z: float = 0.0):
    """Plain rectangular prism (used for legends and plates)."""
    hw, hh = w * 0.5, h * 0.5
    cos_r, sin_r = math.cos(rot_z), math.sin(rot_z)
    base = [(-hw, -hh), (hw, -hh), (hw, hh), (-hw, hh)]
    verts, uvs, faces = [], [], []
    for z in (-thickness * 0.5, thickness * 0.5):
        for (x, y) in base:
            verts.append(V(pos[0] + x * cos_r - y * sin_r, pos[1] + x * sin_r + y * cos_r, pos[2] + z))
            uvs.append(uv_of(x, y))
    for j in range(4):
        faces.append((j, (j + 1) % 4, 4 + (j + 1) % 4, 4 + j))
    faces.append((4, 5, 6, 7))
    faces.append((3, 2, 1, 0))
    return Part(name, verts, faces, uvs, material)


def quad(name, w, h, material, pos=(0, 0, 0)):
    """Single-sided plane facing +Z (screen, glass, decals)."""
    hw, hh = w * 0.5, h * 0.5
    verts = [V(pos[0] - hw, pos[1] - hh, pos[2]), V(pos[0] + hw, pos[1] - hh, pos[2]),
             V(pos[0] + hw, pos[1] + hh, pos[2]), V(pos[0] - hw, pos[1] + hh, pos[2])]
    # Blender UV space has v=0 at the bottom of the image, so the mesh's bottom
    # edge takes v=0 for the picture to read upright.
    uvs = [(0, 0), (1, 0), (1, 1), (0, 1)]
    return Part(name, verts, [(0, 1, 2, 3)], uvs, material)


def arc_band(name, r_in, r_out, a0, a1, thickness, material, pos=(0, 0, 0), segs=28):
    """Flat annulus sector with thickness, used for arc glyphs (power symbol)."""
    verts, uvs, faces = [], [], []
    for z in (pos[2] - thickness * 0.5, pos[2] + thickness * 0.5):
        for i in range(segs + 1):
            a = a0 + (a1 - a0) * i / segs
            for r in (r_in, r_out):
                verts.append(V(pos[0] + math.cos(a) * r, pos[1] + math.sin(a) * r, z))
                uvs.append(uv_of(math.cos(a) * r, math.sin(a) * r))
    stride = 4
    for i in range(segs):
        b0 = i * stride
        b1 = (i + 1) * stride
        # back (-z) and front (+z) rings, each with inner/outer
        faces.append((b0 + 0, b0 + 1, b1 + 1, b1 + 0))
        faces.append((b0 + 2, b1 + 2, b1 + 3, b0 + 3))
        faces.append((b0 + 0, b1 + 0, b1 + 2, b0 + 2))
        faces.append((b0 + 1, b0 + 3, b1 + 3, b1 + 1))
    faces.append((0, 2, 3, 1))
    last = segs * stride
    faces.append((last + 0, last + 1, last + 3, last + 2))
    return Part(name, verts, faces, uvs, material)


def torus(name, major, minor, material, pos=(0, 0, 0), rings=32, ring_seg=12):
    verts, uvs, faces = [], [], []
    for i in range(rings):
        a = 2 * math.pi * i / rings
        for j in range(ring_seg):
            b = 2 * math.pi * j / ring_seg
            rr = major + math.cos(b) * minor
            verts.append(V(pos[0] + math.cos(a) * rr, pos[1] + math.sin(a) * rr, pos[2] + math.sin(b) * minor))
            uvs.append(uv_of(math.cos(a) * rr, math.sin(a) * rr))
    for i in range(rings):
        for j in range(ring_seg):
            i1, j1 = (i + 1) % rings, (j + 1) % ring_seg
            faces.append((i * ring_seg + j, i * ring_seg + j1, i1 * ring_seg + j1, i1 * ring_seg + j))
    return Part(name, verts, faces, uvs, material)


def cylinder(name, radius, height, material, pos=(0, 0, 0), segs=24):
    verts, uvs, faces = [], [], []
    for z in (pos[2] - height * 0.5, pos[2] + height * 0.5):
        for i in range(segs):
            a = 2 * math.pi * i / segs
            verts.append(V(pos[0] + math.cos(a) * radius, pos[1] + math.sin(a) * radius, z))
            uvs.append(uv_of(math.cos(a) * radius, math.sin(a) * radius))
    for i in range(segs):
        i1 = (i + 1) % segs
        faces.append((i, i1, segs + i1, segs + i))
    back = len(verts)
    verts.append(V(pos[0], pos[1], pos[2] - height * 0.5))
    uvs.append((0, 0))
    front = len(verts)
    verts.append(V(pos[0], pos[1], pos[2] + height * 0.5))
    uvs.append((0, 0))
    for i in range(segs):
        i1 = (i + 1) % segs
        faces.append((back, i1, i))
        faces.append((front, segs + i, segs + i1))
    return Part(name, verts, faces, uvs, material)


class Part:
    __slots__ = ("name", "verts", "faces", "uvs", "material")

    def __init__(self, name, verts, faces, uvs, material):
        self.name = name
        self.verts = verts
        self.faces = faces
        self.uvs = uvs
        self.material = material

    def offset(self, pos):
        self.verts = [v + V(*pos) for v in self.verts]
        return self


# ----------------------------------------------------------------------------
# Materials
# ----------------------------------------------------------------------------
def set_input(bsdf, name, value):
    """Set a Principled input if this Blender version exposes it."""
    socket = bsdf.inputs.get(name)
    if socket is not None:
        socket.default_value = value


def _principled(mat):
    mat.use_nodes = True
    mat.use_fake_user = True
    nt = mat.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (600, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (280, 0)
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return nt, bsdf


def _img(nt, filename, colorspace, location, non_color=False):
    node = nt.nodes.new("ShaderNodeTexImage")
    node.location = location
    node.image = bpy.data.images.load(os.path.join(TEX, filename), check_existing=True)
    node.image.colorspace_settings.name = "Non-Color" if non_color else colorspace
    node.interpolation = "Linear"
    node.extension = "REPEAT"
    return node


def make_polymer(name, albedo_file):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    nt, bsdf = _principled(mat)
    alb = _img(nt, albedo_file, "sRGB", (-620, 260))
    orm = _img(nt, "T_Housing_ORM.png", "Non-Color", (-620, -60), non_color=True)
    nrm = _img(nt, "T_Housing_Normal.png", "Non-Color", (-620, -400), non_color=True)
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    sep.location = (-360, -60)
    nmap = nt.nodes.new("ShaderNodeNormalMap")
    nmap.location = (-240, -400)
    nmap.inputs["Strength"].default_value = 0.46
    nt.links.new(alb.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(orm.outputs["Color"], sep.inputs["Color"])
    nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
    nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])
    nt.links.new(nrm.outputs["Color"], nmap.inputs["Color"])
    nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
    set_input(bsdf, "Specular IOR Level", 0.33)
    mat["rft_variant"] = name.replace("M_Housing_", "")
    return mat


def make_flat(name, color, roughness, metallic=0.0, anisotropy=0.0):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    nt, bsdf = _principled(mat)
    set_input(bsdf, "Base Color", (*color, 1.0))
    set_input(bsdf, "Roughness", roughness)
    set_input(bsdf, "Metallic", metallic)
    if anisotropy:
        set_input(bsdf, "Anisotropic", anisotropy)
    return mat


def make_rubber():
    mat = bpy.data.materials.get("M_Rubber") or bpy.data.materials.new("M_Rubber")
    nt, bsdf = _principled(mat)
    nrm = _img(nt, "T_Rubber_Normal.png", "Non-Color", (-620, -300), non_color=True)
    nmap = nt.nodes.new("ShaderNodeNormalMap")
    nmap.location = (-240, -300)
    nmap.inputs["Strength"].default_value = 0.55
    nt.links.new(nrm.outputs["Color"], nmap.inputs["Color"])
    nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
    set_input(bsdf, "Base Color", (0.014, 0.017, 0.019, 1.0))
    set_input(bsdf, "Roughness", 0.79)
    set_input(bsdf, "Metallic", 0.0)
    set_input(bsdf, "Specular IOR Level", 0.4)
    return mat


def make_screen():
    mat = bpy.data.materials.get("M_Display_Active") or bpy.data.materials.new("M_Display_Active")
    nt, bsdf = _principled(mat)
    set_input(bsdf, "Base Color", (0.02, 0.03, 0.035, 1.0))
    set_input(bsdf, "Roughness", 1.0)
    # Faint powered-on glow so an untextured build still reads as a live display
    # rather than an unlit grey panel. Assign your UI texture to make it real.
    set_input(bsdf, "Emission Color", (0.020, 0.048, 0.058, 1.0))
    set_input(bsdf, "Emission Strength", 0.6)
    mat["rft_note"] = "Replace Base Color/Emission with the tablet viewport texture at runtime."
    return mat


def make_glass():
    mat = bpy.data.materials.get("M_CoverGlass") or bpy.data.materials.new("M_CoverGlass")
    nt, bsdf = _principled(mat)
    set_input(bsdf, "Base Color", (0.018, 0.034, 0.040, 1.0))
    set_input(bsdf, "Roughness", 0.12)
    set_input(bsdf, "Metallic", 0.0)
    set_input(bsdf, "Specular IOR Level", 0.5)
    set_input(bsdf, "Coat Weight", 1.0)
    set_input(bsdf, "Coat Roughness", 0.05)
    set_input(bsdf, "Alpha", 0.10)
    if hasattr(mat, "surface_render_method"):
        mat.surface_render_method = "BLENDED"
    elif hasattr(mat, "blend_method"):
        mat.blend_method = "BLEND"
    mat.use_backface_culling = True
    return mat


def make_led(name, color, energy):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    nt, bsdf = _principled(mat)
    set_input(bsdf, "Base Color", (*color, 1.0))
    set_input(bsdf, "Roughness", 0.2)
    set_input(bsdf, "Emission Color", (*color, 1.0))
    set_input(bsdf, "Emission Strength", energy)
    return mat


def make_branding():
    """Flat decal surface for the identification plate. Blank by default."""
    mat = bpy.data.materials.get("M_Branding") or bpy.data.materials.new("M_Branding")
    nt, bsdf = _principled(mat)
    # Slightly darker and less polished than the surrounding titanium so the strip
    # reads as an etched recess instead of a bright sticker, and so white artwork
    # stays legible on top of it.
    set_input(bsdf, "Base Color", (0.26, 0.28, 0.29, 1.0))
    set_input(bsdf, "Roughness", 0.46)
    set_input(bsdf, "Metallic", 0.86)
    mat["rft_note"] = "Swap Base Color for your logo texture. No text is baked into the model."
    return mat


# ----------------------------------------------------------------------------
# Device assembly
# ----------------------------------------------------------------------------
class Device:
    def __init__(self, quality: str = "lod0"):
        self.quality = quality
        self.seg = {"lod0": 24, "lod1": 12, "lod2": 8}[quality]
        self.parts: list[tuple[str, Part]] = []
        self.groups: dict[str, list[Part]] = {}

    def add(self, group: str, part: Part):
        self.parts.append((group, part))
        self.groups.setdefault(group, []).append(part)

    # --- helpers -----------------------------------------------------------
    def screw(self, pos, index, detailed=True):
        if self.quality == "lod2":
            self.add("Fasteners", cylinder(f"Screw_{index:02d}", 0.0030, 0.0012, "M_Titanium",
                                           pos, 10))
            return
        if detailed:
            self.add("Fasteners", torus(f"Screw_Counterbore_{index:02d}", 0.0034, 0.00045,
                                        "M_MachinedDark", pos,
                                        24 if self.quality == "lod1" else 32,
                                        8 if self.quality == "lod1" else 12))
        rings = []
        seg = 72 if self.quality == "lod0" else 20
        for spec in ((0.0030, -0.0008), (0.0030, 0.0001), (0.00265, 0.00048),
                     (0.0013, 0.00048), (0.0013, -0.00045)):
            ring = []
            for j in range(seg):
                a = 2 * math.pi * j / seg
                radius = spec[0]
                if len(rings) >= 3:
                    radius *= 1.0 + 0.18 * math.cos(a * 6.0)
                ring.append((pos[0] + math.cos(a) * radius, pos[1] + math.sin(a) * radius,
                             pos[2] + spec[1]))
            rings.append(ring)
        self.add("Fasteners", loft(f"Screw_TorxHead_{index:02d}", rings, "M_Titanium",
                                   False, False))
        self.add("Fasteners", cylinder(f"Screw_DriveSocket_{index:02d}", 0.0016, 0.0003,
                                       "M_MachinedDark",
                                       (pos[0], pos[1], pos[2] - 0.00045),
                                       14 if self.quality == "lod0" else 8))

    def legend(self, name, glyph, pos, scale=1.0):
        """Font-free hardware legends: power arc, chevron, square."""
        if glyph == "power":
            self.add("Legends", arc_band(name, 0.0021 * scale, 0.0028 * scale,
                                         math.radians(-58), math.radians(238),
                                         0.00025, "M_Ink", pos, 20 if self.quality == "lod0" else 10))
            self.add("Legends", slab(name + "_Stem", 0.00055 * scale, 0.0032 * scale,
                                     0.00025, "M_Ink", pos, 0.0))
        elif glyph in ("chevron_up", "chevron_down"):
            sign = 1.0 if glyph == "chevron_up" else -1.0
            for s in (-1, 1):
                rot = math.radians(45.0 * sign) * s
                off = Vector((s * 0.0011 * scale, 0.0, 0.0))
                p = (pos[0] + off.x, pos[1] + (-0.0009 if glyph == "chevron_up" else 0.0009) * scale, pos[2])
                self.add("Legends", slab(f"{name}_{s}", 0.0005 * scale, 0.0023 * scale,
                                         0.00025, "M_Ink", p, rot))
        elif glyph == "mint":
            # Mitred navigation device: a small minted square outline.
            for dx, dy, w, h in ((0, 1, 2, 1), (0, -1, 2, 1), (-1, 0, 1, 2), (1, 0, 1, 2)):
                self.add("Legends", slab(f"{name}_{dx}_{dy}", 0.0006 * scale * w,
                                         0.0024 * scale * h, 0.00025, "M_Ink",
                                         (pos[0] + dx * 0.0016 * scale,
                                          pos[1] + dy * 0.0016 * scale, pos[2])))

    def button(self, label, glyph, pos, w, h, legend_scale=1.0):
        self.add("Buttons", rounded(label + "_Gasket", w + 0.0017, h + 0.0017, 0.0025,
                                    0.002, 0.0006, "M_Rubber",
                                    (pos[0], pos[1], pos[2] - 0.0012), self.seg))
        self.add("Buttons", rounded(label, w, h, 0.0035, 0.002, 0.00065, "M_Rubber",
                                    pos, self.seg))
        self.legend(label + "_Legend", glyph, (pos[0], pos[1], pos[2] + 0.00182), legend_scale)

    # --- full assembly -----------------------------------------------------
    def build(self):
        q = self.quality
        # Housing ------------------------------------------------------------
        self.add("Housing", rounded("Housing_RearShell", 0.328, 0.220, 0.024, 0.017, 0.003,
                                    "M_Housing", (0, 0, -0.004), self.seg))
        self.add("Housing", rounded("Housing_PerimeterGasket", 0.330, 0.222, 0.0018, 0.017,
                                    0.0004, "M_Rubber", (0, 0, 0.005), self.seg))
        bezel = [
            contour(0.326, 0.218, 0.016, 0.006, self.seg),
            contour(0.330, 0.222, 0.018, 0.009, self.seg),
            contour(0.330, 0.222, 0.018, 0.015, self.seg),
            contour(0.326, 0.218, 0.016, 0.019, self.seg),
            contour(0.287, 0.182, 0.008, 0.019, self.seg),
            contour(0.284, 0.179, 0.0065, 0.0165, self.seg),
            contour(0.282, 0.177, 0.0055, 0.0145, self.seg),
        ]
        self.add("Housing", loft("Housing_FrontBezel", bezel, "M_Housing", False, False))
        if q != "lod2":
            self.add("Display", loft("Display_Seal",
                                     [contour(0.284, 0.179, 0.0065, 0.0158, self.seg),
                                      contour(0.2808, 0.1758, 0.005, 0.0154, self.seg)],
                                     "M_Rubber", False, False))
            self.add("Display", loft("Display_WellLiner",
                                     [contour(0.2865, 0.1815, 0.007, 0.0167, self.seg),
                                      contour(0.2835, 0.1785, 0.006, 0.0166, self.seg)],
                                     "M_DisplayLiner", False, False))

        # Screen -------------------------------------------------------------
        self.add("Display", quad("Display_ActiveArea", DISPLAY_W, DISPLAY_H,
                                 "M_Display_Active", (0, 0, DISPLAY_Z)))
        self.add("Display", quad("Display_CoverGlass", DISPLAY_W, DISPLAY_H,
                                 "M_CoverGlass", (0, 0, GLASS_Z)))
        if q != "lod2":
            self.add("Display", loft("Display_CoverGlassEdge",
                                     [contour(0.280, 0.175, 0.0045, 0.0147, self.seg),
                                      contour(0.280, 0.175, 0.0045, 0.0155, self.seg)],
                                     "M_CoverGlass", False, False))

        # Corner protection --------------------------------------------------
        ribs = {"lod0": 3, "lod1": 2, "lod2": 0}[q]
        for sx in (-1, 1):
            for sy in (-1, 1):
                ew = "W" if sx < 0 else "E"
                ns = "S" if sy < 0 else "N"
                p = (sx * 0.151, sy * 0.097, 0.0095)
                self.add("Corners", rounded(f"Corner_Overmold_{ns}{ew}", 0.024, 0.024, 0.025,
                                            0.0055, 0.0012, "M_Rubber", p, self.seg))
                for rib in range(ribs):
                    step = 0.0032 if ribs == 3 else 0.0045
                    off = (rib - (ribs - 1) * 0.5) * step
                    self.add("Corners", rounded(f"CornerGrip_{ns}{ew}_{rib}", 0.015, 0.0009,
                                                0.0008, 0.00035, 0.00018, "M_Rubber",
                                                (p[0], p[1] + off, 0.01285),
                                                max(4, self.seg // 2)))

        # Fasteners ----------------------------------------------------------
        index = 0
        for sx in (-1, 1):
            for sy in (-1, 1):
                index += 1
                self.screw((sx * 0.125, sy * 0.101, 0.019), index, q == "lod0")

        # Buttons ------------------------------------------------------------
        self.button("Button_Power", "power", (0.153, 0.057, 0.020), 0.011, 0.019, 0.75)
        self.button("Button_Home", "mint", (0.153, -0.054, 0.020), 0.011, 0.013, 0.7)
        self.button("Button_NavUp", "chevron_up", (-0.153, 0.014, 0.020), 0.011, 0.019, 1.0)
        self.button("Button_NavDown", "chevron_down", (-0.153, -0.013, 0.020), 0.011, 0.019, 1.0)

        # Ports --------------------------------------------------------------
        self.add("Ports", rounded("Port_USB_C_Cap", 0.052, 0.009, 0.003, 0.002, 0.0007,
                                  "M_Rubber", (0, -0.111, -0.003), self.seg))
        if q != "lod2":
            for s in (-1, 1):
                self.add("Ports", rounded(f"Port_CapRetention_{'L' if s < 0 else 'R'}",
                                          0.003, 0.007, 0.0015, 0.0006, 0.0003, "M_Titanium",
                                          (s * 0.022, -0.111, -0.0007), max(4, self.seg // 2)))

        # Side grips ---------------------------------------------------------
        flutes = {"lod0": 10, "lod1": 5, "lod2": 0}[q]
        for sx in (-1, 1):
            for rib in range(flutes):
                span = 0.006 if flutes == 10 else 0.0115
                off = (rib - (flutes - 1) * 0.5) * span
                self.add("Grips", rounded(f"GripFlute_{'L' if sx < 0 else 'R'}_{rib:02d}",
                                          0.0035, 0.002, 0.012, 0.0007, 0.0004, "M_Rubber",
                                          (sx * 0.163, off, -0.003), max(4, self.seg // 2)))

        # Identification plate + branding ------------------------------------
        self.add("Branding", rounded("Plate_Identification", 0.139, 0.010, 0.0014, 0.0015,
                                     0.0003, "M_Titanium", (0, -0.100, 0.0194), self.seg))
        self.add("Branding", quad("Plate_BrandingDecal", 0.133, 0.0075, "M_Branding",
                                  (0, -0.100, 0.02015)))

        # Status LEDs --------------------------------------------------------
        for i, (x, key) in enumerate(((0.079, "Green"), (0.087, "Amber"))):
            p = (x, 0.099, 0.0193)
            self.add("LEDs", torus(f"LED_Seal_{key}", 0.0015, 0.0004, "M_MachinedDark", p,
                                   16 if q == "lod0" else 10, 6))
            if q == "lod2":
                self.add("LEDs", cylinder(f"LED_Status_{key}", 0.00115, 0.0015,
                                          f"M_LED_{key}", p, 10))
            else:
                self.add("LEDs", sphere(f"LED_Status_{key}", 0.00115, 0.0015,
                                        f"M_LED_{key}", p, 12 if q == "lod0" else 8))

        # Rear ---------------------------------------------------------------
        self.add("Rear", rounded("Rear_ServicePanel", 0.245, 0.142, 0.002, 0.008, 0.0006,
                                 "M_Housing", (0, 0, -0.017), self.seg))
        for s in (-1, 1):
            self.add("Rear", rounded(f"Rear_PalmRail_{'L' if s < 0 else 'R'}", 0.022, 0.145,
                                     0.007, 0.009, 0.0018, "M_Rubber",
                                     (s * 0.134, 0, -0.018), self.seg))
        return self


def sphere(name, radius, height, material, pos, segs=12):
    verts, uvs, faces = [], [], []
    rings = max(4, segs // 2)
    for r in range(rings + 1):
        t = math.pi * r / rings
        rz = math.cos(t)
        rr = math.sin(t)
        for i in range(segs):
            a = 2 * math.pi * i / segs
            x = math.cos(a) * rr * radius
            y = math.sin(a) * rr * radius
            verts.append(V(pos[0] + x, pos[1] + y, pos[2] + rz * height * 0.5))
            uvs.append(uv_of(x, y))
    for r in range(rings):
        for i in range(segs):
            i1 = (i + 1) % segs
            faces.append((r * segs + i, r * segs + i1, (r + 1) * segs + i1, (r + 1) * segs + i))
    return Part(name, verts, faces, uvs, material)


# ----------------------------------------------------------------------------
# Blender scene
# ----------------------------------------------------------------------------
def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def apply_part(part: Part, materials: dict, collection):
    mesh = bpy.data.meshes.new(part.name)
    mesh.from_pydata(part.verts, [], part.faces)
    mesh.update()
    uv_layer = mesh.uv_layers.new(name="UVMap")
    for loop in mesh.loops:
        uv_layer.data[loop.index].uv = part.uvs[loop.vertex_index]
    for poly in mesh.polygons:
        poly.use_smooth = False

    obj = bpy.data.objects.new(part.name, mesh)
    obj.data.materials.append(materials[part.material])
    collection.objects.link(obj)

    # Outward-facing normals for closed shells only; open single-sided planes
    # already carry the correct +Z winding and must not be flipped.
    bm = bmesh.new()
    bm.from_mesh(mesh)
    if all(edge.is_manifold for edge in bm.edges):
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(mesh)
        mesh.update()
    bm.free()
    return obj


def build_scene(quality="lod0"):
    device = Device(quality).build()
    materials = {
        "M_Housing": make_polymer("M_Housing_Graphite", "T_Housing_BaseColor_Graphite.png"),
        "M_Rubber": make_rubber(),
        "M_Titanium": make_flat("M_Titanium", (0.56, 0.59, 0.61), 0.32, 0.96, 0.38),
        "M_MachinedDark": make_flat("M_MachinedDark", (0.008, 0.012, 0.015), 0.70),
        "M_DisplayLiner": make_flat("M_DisplayLiner", (0.10, 0.13, 0.15), 0.43, 0.45),
        "M_Ink": make_flat("M_Ink", (0.47, 0.55, 0.55), 0.67, 0.15),
        "M_Display_Active": make_screen(),
        "M_CoverGlass": make_glass(),
        "M_LED_Green": make_led("M_LED_Green", (0.18, 0.80, 0.59), 3.0),
        "M_LED_Amber": make_led("M_LED_Amber", (0.85, 0.52, 0.10), 2.2),
        "M_Branding": make_branding(),
    }
    # Additional colourways stay in the .blend so artists can evaluate them.
    for variant, albedo in (
        ("M_Housing_Olive", "T_Housing_BaseColor_Olive.png"),
        ("M_Housing_DesertTan", "T_Housing_BaseColor_DesertTan.png"),
        ("M_Housing_IndustrialOrange", "T_Housing_BaseColor_IndustrialOrange.png"),
    ):
        make_polymer(variant, albedo)

    collection = bpy.data.collections.new("RuggedFieldTablet")
    bpy.context.scene.collection.children.link(collection)

    root = bpy.data.objects.new("RuggedFieldTablet", None)
    root.empty_display_type = "CUBE"
    root.empty_display_size = 0.2
    collection.objects.link(root)

    group_objects = {}
    ordered_groups = ["Housing", "Display", "Corners", "Fasteners", "Buttons", "Legends",
                      "Ports", "Grips", "Branding", "LEDs", "Rear"]
    for group in ordered_groups:
        empty = bpy.data.objects.new(group, None)
        empty.empty_display_type = "PLAIN_AXES"
        empty.empty_display_size = 0.03
        empty.parent = root
        collection.objects.link(empty)
        group_objects[group] = empty

    tri_count = 0
    for group, part in device.parts:
        obj = apply_part(part, materials, collection)
        obj.parent = group_objects[group]
        mesh = obj.data
        tri_count += sum(len(p.vertices) - 2 for p in mesh.polygons)

    root["device_name"] = "Rugged Field Tablet"
    root["body_mm"] = [round(BODY_W * 1000), round(BODY_H * 1000), round(BODY_D * 1000)]
    root["display_mm"] = [round(DISPLAY_W * 1000), round(DISPLAY_H * 1000)]
    root["units"] = "metres"
    root["screen_plane_z_m"] = DISPLAY_Z
    root["lod"] = quality
    root["triangles"] = tri_count

    return device, root, tri_count


def export_all():
    os.makedirs(OUT_MODELS, exist_ok=True)
    results = {}
    for quality in ("lod0", "lod1", "lod2"):
        clear_scene()
        device, root, tris = build_scene(quality)
        bpy.context.view_layer.update()
        glb = os.path.join(OUT_MODELS, f"rugged_field_tablet_{quality}.glb")
        bpy.ops.export_scene.gltf(
            filepath=glb,
            export_format="GLB",
            use_selection=False,
            export_apply=True,
            export_yup=True,
            export_texcoords=True,
            export_normals=True,
            export_materials="EXPORT",
            export_image_format="AUTO",
            export_cameras=False,
            export_lights=False,
        )
        results[quality] = tris
        print(f"  {quality}: {tris} triangles -> {os.path.basename(glb)}")
        if quality == "lod0":
            bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
            os.makedirs(OUT_FBX, exist_ok=True)
            fbx = os.path.join(OUT_FBX, "rugged_field_tablet_lod0.fbx")
            try:
                bpy.ops.export_scene.fbx(
                    filepath=fbx,
                    use_selection=False,
                    apply_scale_options="FBX_SCALE_ALL",
                    # COPY + embed keeps the FBX self-contained: no reference to a
                    # path on the authoring machine survives delivery.
                    path_mode="COPY",
                    embed_textures=True,
                    mesh_smooth_type="FACE",
                    object_types={"EMPTY", "MESH"},
                )
                print("  fbx ->", os.path.basename(fbx))
            except Exception as exc:  # pragma: no cover - exporter availability
                print("  FBX EXPORT FAILED:", exc)
    with open(os.path.join(OUT_MODELS, "counts.txt"), "w", encoding="utf-8") as fh:
        for k, v in results.items():
            fh.write(f"{k} {v}\n")
    return results


if __name__ == "__main__":
    export_all()
    print("BUILD_DONE")
