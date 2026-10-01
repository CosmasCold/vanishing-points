"""
ST. ELMO KEEPER'S QUARTERS — STAGE 1: ARCHITECTURAL MASSING
============================================================

Blender 5.2 Python Script

Generates volumetric massing for the St. Elmo Lighthouse keeper's quarters:
an asymmetrical Victorian/Queen Anne coastal residence on the Oregon Coast.

Five connected architectural volumes + porch + chimneys + foundation:
  Main Block:       16m x 16m, 2.5-story, E-W gable, ridge at 16.67m
  East Service Ell:  8m x 14m, rear kitchen wing, N-S gable, ridge at 13.33m
  West Bay:          4m x 6m, shed-roofed side projection
  Entry Pavilion:    5m x 3m, front-projecting steep gable, peak at 10m
  Front Porch:      15m wide veranda with posts, beam, shed roof, stairs

Overall envelope target: ~20m wide x ~34m deep x ~18-20m tall

Run headless:
    "C:\\Program Files\\Blender Foundation\\Blender 5.2\\blender.exe" ^
        --background --python blender/st_elmo_keeper_stage1.py

Run in Blender GUI:
    Open Blender -> Scripting workspace -> Open -> Run Script

Output:
    blender/st_elmo_keeper_stage1.blend
"""

import bpy
import bmesh
from mathutils import Vector
import os
import math


# ═══════════════════════════════════════════════════════════════════════════════
# OUTPUT PATH
# ═══════════════════════════════════════════════════════════════════════════════

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
OUTPUT_BLEND = os.path.join(SCRIPT_DIR, "st_elmo_keeper_stage1.blend")


# ═══════════════════════════════════════════════════════════════════════════════
# DIMENSIONAL CONSTANTS (meters, at 2x scene scale)
# ═══════════════════════════════════════════════════════════════════════════════
#
# Coordinate system (Blender Z-up):
#   +X = East,   -X = West
#   +Y = South (player-facing front),  -Y = North (rear)
#   +Z = Up
#
# After glTF Y-up export:
#   Blender +X  -> glTF +X
#   Blender +Y  -> glTF -Z  (south in Three.js)
#   Blender +Z  -> glTF +Y  (up in Three.js)
#
# Historical reference: Oregon Coast USLHB 13th District keeper's quarters
# (Heceta Head / Cape Meares analog). Proportions scaled to 2x world.
# ═══════════════════════════════════════════════════════════════════════════════

# --- Roof pitch ---
PITCH_MAIN = 10.0 / 12.0      # 10:12 main gables (~39.8 deg)
PITCH_ENTRY = 12.0 / 12.0     # 12:12 entry gable (45 deg)
PITCH_PORCH = 4.0 / 12.0      # 4:12 porch shed (~18.4 deg)

# --- Roof overhangs ---
EAVE_OVERHANG = 0.5            # eave soffit overhang past wall
RAKE_OVERHANG = 0.35           # gable-end rake overhang

# --- Foundation ---
FOUND_HEIGHT = 1.5             # stone foundation height above grade
FOUND_STEP = 0.15              # plinth step-out beyond walls

# --- Main Block (central 2.5-story residence) ---
MAIN_W = 16.0                  # width (X extent)
MAIN_D = 16.0                  # depth (Y extent)
MAIN_EAVE_Z = 10.0             # eave plate height
MAIN_HALF_SPAN = MAIN_D / 2.0  # half-span for roof rise
MAIN_RIDGE_Z = MAIN_EAVE_Z + MAIN_HALF_SPAN * PITCH_MAIN  # 16.67m
MAIN_RIDGE_Y = 0.0             # ridge at Y center (E-W ridge line)

MAIN_X_MIN = -MAIN_W / 2.0     # -8.0
MAIN_X_MAX = MAIN_W / 2.0      # +8.0
MAIN_Y_MIN = -MAIN_D / 2.0     # -8.0  (north / rear)
MAIN_Y_MAX = MAIN_D / 2.0      # +8.0  (south / front)

# --- East Service Ell (kitchen/service wing extending north) ---
ELL_W = 8.0
ELL_D = 14.0
ELL_EAVE_Z = 10.0
ELL_HALF_SPAN = ELL_W / 2.0
ELL_RIDGE_Z = ELL_EAVE_Z + ELL_HALF_SPAN * PITCH_MAIN  # 13.33m

ELL_X_MIN = 0.0                # west edge aligned with main center
ELL_X_MAX = ELL_W              # +8.0
ELL_Y_MIN = MAIN_Y_MIN - ELL_D # -22.0  (north / rear of ell)
ELL_Y_MAX = MAIN_Y_MIN         # -8.0   (meets main block north wall)
ELL_RIDGE_X = (ELL_X_MIN + ELL_X_MAX) / 2.0  # +4.0

# --- West Bay Projection (side bump-out with shed roof) ---
BAY_W = 4.0
BAY_D = 6.0
BAY_WALL_Z = 8.5               # wall height (lower than main eave)

BAY_X_MIN = MAIN_X_MIN - BAY_W # -12.0
BAY_X_MAX = MAIN_X_MIN         # -8.0
BAY_Y_MIN = -3.0               # centered on main block Y range
BAY_Y_MAX = 3.0

# --- Entry Pavilion (front projecting gable) ---
ENTRY_W = 5.0
ENTRY_D = 3.0
ENTRY_EAVE_Z = 7.5             # lower eave (1.5-story pavilion)
ENTRY_HALF_SPAN = ENTRY_W / 2.0
ENTRY_PEAK_Z = ENTRY_EAVE_Z + ENTRY_HALF_SPAN * PITCH_ENTRY  # 10.0m

ENTRY_X_MIN = -ENTRY_W / 2.0   # -2.5
ENTRY_X_MAX = ENTRY_W / 2.0    # +2.5
ENTRY_Y_MIN = MAIN_Y_MAX       # +8.0  (flush with main front wall)
ENTRY_Y_MAX = MAIN_Y_MAX + ENTRY_D  # +11.0
ENTRY_RIDGE_X = 0.0

# --- Front Porch ---
PORCH_W = 15.0
PORCH_DECK_THICKNESS = 0.2     # deck board thickness

PORCH_X_MIN = -PORCH_W / 2.0   # -7.5
PORCH_X_MAX = PORCH_W / 2.0    # +7.5
PORCH_Y_MIN = MAIN_Y_MAX       # +8.0  (flush with main front)
PORCH_Y_MAX = ENTRY_Y_MAX      # +11.0 (same depth as entry pavilion)
PORCH_DECK_Z_BOT = FOUND_HEIGHT - PORCH_DECK_THICKNESS  # 1.3
PORCH_DECK_Z_TOP = FOUND_HEIGHT                          # 1.5

PORCH_POST_RADIUS = 0.12       # 6x6 turned posts at 2x scale
PORCH_POST_Z_TOP = 4.0
PORCH_POST_Y = PORCH_Y_MAX     # posts at front edge

# 6 posts evenly distributed, gap at entry center
PORCH_POST_X = [-7.0, -4.5, -2.7, 2.7, 4.5, 7.0]

PORCH_BEAM_Z_BOT = 3.85
PORCH_BEAM_Z_TOP = 4.15

PORCH_SHED_Z_WALL = 4.5        # shed roof where it meets wall
PORCH_SHED_Z_DRIP = 3.5        # drip edge at front

# --- Porch Stairs ---
STAIR_W = 3.6                  # stair width
STAIR_STEPS = 5
STAIR_TOTAL_RISE = FOUND_HEIGHT # 0 to 1.5m

STAIR_X_MIN = -STAIR_W / 2.0
STAIR_X_MAX = STAIR_W / 2.0
STAIR_Y_MIN = PORCH_Y_MAX      # start at porch front
STAIR_STEP_RUN = 0.30
STAIR_Y_MAX = STAIR_Y_MIN + STAIR_STEPS * STAIR_STEP_RUN

# --- Chimneys ---
CHIM_W = 1.0                   # chimney stack width
CHIM_D = 0.8                   # chimney stack depth
CHIM_CAP_OVERHANG = 0.12

# Main chimney (on main ridge, offset east)
CHIM1_X = 3.0
CHIM1_Y = 0.0                  # on ridge line
CHIM1_Z_BASE = MAIN_RIDGE_Z - 3.5  # embedded in roof
CHIM1_Z_TOP = 18.5             # chimney cap

# Ell chimney (on ell ridge)
CHIM2_X = 4.0
CHIM2_Y = -15.0                # centered on ell
CHIM2_Z_BASE = ELL_RIDGE_Z - 2.5
CHIM2_Z_TOP = 15.5


# ═══════════════════════════════════════════════════════════════════════════════
# HELPER: SCENE MANAGEMENT
# ═══════════════════════════════════════════════════════════════════════════════

def clear_scene():
    """Remove all objects, meshes, and materials."""
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for mesh in list(bpy.data.meshes):
        if mesh.users == 0:
            bpy.data.meshes.remove(mesh)
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col)


def get_collection(name):
    """Create a collection linked to the scene."""
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    return col


def make_material(name, rgb, roughness=0.8):
    """Create a simple PBR viewport material."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
        bsdf.inputs["Roughness"].default_value = roughness
    return mat


# ═══════════════════════════════════════════════════════════════════════════════
# HELPER: GEOMETRY PRIMITIVES
# ═══════════════════════════════════════════════════════════════════════════════

def _link(name, mesh, collection, material):
    """Link a mesh to a collection and assign material."""
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)
    if material:
        obj.data.materials.append(material)
    return obj


def create_prism(name, profile, ext_start, ext_end, axis, collection, material=None):
    """
    Solid prism: extrude a 2D polygon along an axis.

    Args:
        profile: [(u, v), ...] — cross-section vertices.
                 axis='X' -> (Y, Z);  axis='Y' -> (X, Z)
        ext_start, ext_end: range along extrusion axis
    """
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    n = len(profile)

    sv, ev = [], []  # start/end vertex lists
    for u, v in profile:
        if axis == 'X':
            sv.append(bm.verts.new((ext_start, u, v)))
            ev.append(bm.verts.new((ext_end, u, v)))
        else:
            sv.append(bm.verts.new((u, ext_start, v)))
            ev.append(bm.verts.new((u, ext_end, v)))

    bm.faces.new(sv)                       # start cap
    bm.faces.new(list(reversed(ev)))       # end cap
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new([sv[i], sv[j], ev[j], ev[i]])  # sides

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    return _link(name, mesh, collection, material)


def create_box(name, x0, y0, z0, x1, y1, z1, collection, material=None):
    """Solid axis-aligned box."""
    profile = [(y0, z0), (y1, z0), (y1, z1), (y0, z1)]
    return create_prism(name, profile, x0, x1, 'X', collection, material)


def create_post(name, cx, cy, z_bot, z_top, radius, segs, collection, material=None):
    """Cylindrical post at (cx, cy)."""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()

    bv, tv = [], []
    for i in range(segs):
        a = 2.0 * math.pi * i / segs
        dx, dy = radius * math.cos(a), radius * math.sin(a)
        bv.append(bm.verts.new((cx + dx, cy + dy, z_bot)))
        tv.append(bm.verts.new((cx + dx, cy + dy, z_top)))

    bm.faces.new(list(reversed(bv)))  # bottom cap
    bm.faces.new(tv)                   # top cap
    for i in range(segs):
        j = (i + 1) % segs
        bm.faces.new([bv[i], bv[j], tv[j], tv[i]])

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    return _link(name, mesh, collection, material)


def create_sloped_slab(name, x0, x1, y0, y1, z_y0, z_y1, thick, col, mat=None):
    """
    Thin slab sloping along Y.  z_y0 = Z at y0, z_y1 = Z at y1.
    """
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()

    # Top surface
    t = [
        bm.verts.new((x0, y0, z_y0)),
        bm.verts.new((x1, y0, z_y0)),
        bm.verts.new((x1, y1, z_y1)),
        bm.verts.new((x0, y1, z_y1)),
    ]
    # Bottom surface (offset down by thickness)
    b = [
        bm.verts.new((x0, y0, z_y0 - thick)),
        bm.verts.new((x1, y0, z_y0 - thick)),
        bm.verts.new((x1, y1, z_y1 - thick)),
        bm.verts.new((x0, y1, z_y1 - thick)),
    ]

    bm.faces.new(t)                               # top
    bm.faces.new(list(reversed(b)))                # bottom
    bm.faces.new([b[0], b[1], t[1], t[0]])        # y0 edge
    bm.faces.new([t[2], t[3], b[3], b[2]])        # y1 edge
    bm.faces.new([t[3], t[0], b[0], b[3]])        # x0 edge
    bm.faces.new([t[1], t[2], b[2], b[1]])        # x1 edge

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    return _link(name, mesh, col, mat)


# ═══════════════════════════════════════════════════════════════════════════════
# ARCHITECTURE
# ═══════════════════════════════════════════════════════════════════════════════

def build_foundation(col, mat):
    """Stone foundation following building footprint with step-out."""
    s = FOUND_STEP
    h = FOUND_HEIGHT

    # Main block foundation
    create_box("Foundation_Main",
               MAIN_X_MIN - s, MAIN_Y_MIN - s, 0,
               MAIN_X_MAX + s, MAIN_Y_MAX + s, h,
               col, mat)

    # East ell foundation (meets main at Y_MIN)
    create_box("Foundation_Ell",
               ELL_X_MIN - s, ELL_Y_MIN - s, 0,
               ELL_X_MAX + s, ELL_Y_MAX,      h,
               col, mat)

    # West bay foundation (meets main at X_MIN)
    create_box("Foundation_Bay",
               BAY_X_MIN - s, BAY_Y_MIN - s, 0,
               BAY_X_MAX,     BAY_Y_MAX + s,  h,
               col, mat)

    # Entry pavilion foundation (meets main at Y_MAX)
    create_box("Foundation_Entry",
               ENTRY_X_MIN - s, ENTRY_Y_MIN, 0,
               ENTRY_X_MAX + s, ENTRY_Y_MAX + s, h,
               col, mat)


def build_main_walls(col, mat):
    """Main block wall box (eave height)."""
    create_box("Main_Walls",
               MAIN_X_MIN, MAIN_Y_MIN, 0,
               MAIN_X_MAX, MAIN_Y_MAX, MAIN_EAVE_Z,
               col, mat)


def build_ell_walls(col, mat):
    """East service ell wall box."""
    create_box("Ell_Walls",
               ELL_X_MIN, ELL_Y_MIN, 0,
               ELL_X_MAX, ELL_Y_MAX, ELL_EAVE_Z,
               col, mat)


def build_bay_walls(col, mat):
    """West bay projection wall box (lower than main eave)."""
    create_box("Bay_Walls",
               BAY_X_MIN, BAY_Y_MIN, 0,
               BAY_X_MAX, BAY_Y_MAX, BAY_WALL_Z,
               col, mat)


def build_entry_walls(col, mat):
    """Entry pavilion wall box."""
    create_box("Entry_Walls",
               ENTRY_X_MIN, ENTRY_Y_MIN, 0,
               ENTRY_X_MAX, ENTRY_Y_MAX, ENTRY_EAVE_Z,
               col, mat)


# ═══════════════════════════════════════════════════════════════════════════════
# ROOFS
# ═══════════════════════════════════════════════════════════════════════════════

def build_main_roof(col, mat):
    """Main block gable roof (E-W ridge) with overhangs."""
    eo = EAVE_OVERHANG
    ro = RAKE_OVERHANG

    # Triangular cross-section in YZ plane, extruded along X
    profile = [
        (MAIN_Y_MAX + eo, MAIN_EAVE_Z),    # south eave (with overhang)
        (MAIN_RIDGE_Y,    MAIN_RIDGE_Z),    # ridge
        (MAIN_Y_MIN - eo, MAIN_EAVE_Z),    # north eave (with overhang)
    ]
    create_prism("Roof_Main", profile,
                 MAIN_X_MIN - ro, MAIN_X_MAX + ro, 'X',
                 col, mat)


def build_ell_roof(col, mat):
    """East ell gable roof (N-S ridge) with overhangs."""
    eo = EAVE_OVERHANG
    ro = RAKE_OVERHANG

    # Triangular cross-section in XZ plane, extruded along Y
    profile = [
        (ELL_X_MIN - eo,  ELL_EAVE_Z),     # west eave
        (ELL_RIDGE_X,     ELL_RIDGE_Z),     # ridge
        (ELL_X_MAX + eo,  ELL_EAVE_Z),     # east eave
    ]
    # North end has rake overhang; south end flush with main block
    create_prism("Roof_Ell", profile,
                 ELL_Y_MIN - ro, ELL_Y_MAX, 'Y',
                 col, mat)


def build_bay_roof(col, mat):
    """West bay shed roof (slopes from main eave down to bay wall top)."""
    eo = EAVE_OVERHANG
    ro = RAKE_OVERHANG

    # Triangular wedge on top of the bay wall, filling the gap
    # between bay_wall_z and main_eave_z
    profile = [
        (BAY_X_MIN - eo,  BAY_WALL_Z),      # outer eave (at bay wall top)
        (BAY_X_MAX,        MAIN_EAVE_Z),     # inner edge (meets main wall eave)
        (BAY_X_MAX,        BAY_WALL_Z),      # inner bottom corner
    ]
    create_prism("Roof_Bay", profile,
                 BAY_Y_MIN - ro, BAY_Y_MAX + ro, 'Y',
                 col, mat)


def build_entry_roof(col, mat):
    """Entry pavilion steep gable roof (N-S ridge) with overhangs."""
    eo = EAVE_OVERHANG
    ro = RAKE_OVERHANG

    profile = [
        (ENTRY_X_MIN - eo, ENTRY_EAVE_Z),  # west eave
        (ENTRY_RIDGE_X,    ENTRY_PEAK_Z),   # peak
        (ENTRY_X_MAX + eo, ENTRY_EAVE_Z),  # east eave
    ]
    # South end overhang; north end flush with main house
    create_prism("Roof_Entry", profile,
                 ENTRY_Y_MIN, ENTRY_Y_MAX + ro, 'Y',
                 col, mat)


# ═══════════════════════════════════════════════════════════════════════════════
# PORCH
# ═══════════════════════════════════════════════════════════════════════════════

def build_porch(col, mat_deck, mat_post, mat_roof):
    """Front porch: deck, posts, beam, shed roofs, stairs."""

    # ── Porch Deck ──
    create_box("Porch_Deck",
               PORCH_X_MIN, PORCH_Y_MIN, PORCH_DECK_Z_BOT,
               PORCH_X_MAX, PORCH_Y_MAX, PORCH_DECK_Z_TOP,
               col, mat_deck)

    # ── Posts ──
    for i, px in enumerate(PORCH_POST_X):
        create_post(f"Porch_Post_{i}",
                    px, PORCH_POST_Y,
                    PORCH_DECK_Z_TOP, PORCH_POST_Z_TOP,
                    PORCH_POST_RADIUS, 12,
                    col, mat_post)

    # ── Beam (continuous header across posts) ──
    create_box("Porch_Beam",
               PORCH_X_MIN, PORCH_POST_Y - 0.12, PORCH_BEAM_Z_BOT,
               PORCH_X_MAX, PORCH_POST_Y + 0.12, PORCH_BEAM_Z_TOP,
               col, mat_post)

    # ── Shed Roofs flanking the entry pavilion ──
    overhang_y = PORCH_Y_MAX + 0.4  # slight overhang past posts

    # Left shed
    create_sloped_slab("Porch_Shed_L",
                       PORCH_X_MIN, ENTRY_X_MIN - 0.15,
                       PORCH_Y_MIN, overhang_y,
                       PORCH_SHED_Z_WALL, PORCH_SHED_Z_DRIP,
                       0.12, col, mat_roof)

    # Right shed
    create_sloped_slab("Porch_Shed_R",
                       ENTRY_X_MAX + 0.15, PORCH_X_MAX,
                       PORCH_Y_MIN, overhang_y,
                       PORCH_SHED_Z_WALL, PORCH_SHED_Z_DRIP,
                       0.12, col, mat_roof)

    # ── Stairs (descending from porch deck to grade) ──
    step_rise = STAIR_TOTAL_RISE / STAIR_STEPS
    for s in range(STAIR_STEPS):
        z_top = STAIR_TOTAL_RISE - s * step_rise
        y_front = STAIR_Y_MIN + s * STAIR_STEP_RUN
        y_back = y_front + STAIR_STEP_RUN
        if z_top > 0.01:
            create_box(f"Stair_{s}",
                       STAIR_X_MIN, y_front, 0,
                       STAIR_X_MAX, y_back,  z_top,
                       col, mat_deck)


# ═══════════════════════════════════════════════════════════════════════════════
# CHIMNEYS
# ═══════════════════════════════════════════════════════════════════════════════

def build_chimneys(col, mat):
    """Brick chimney stacks with caps."""
    hw, hd = CHIM_W / 2.0, CHIM_D / 2.0
    co = CHIM_CAP_OVERHANG

    for label, cx, cy, z_base, z_top in [
        ("Main", CHIM1_X, CHIM1_Y, CHIM1_Z_BASE, CHIM1_Z_TOP),
        ("Ell",  CHIM2_X, CHIM2_Y, CHIM2_Z_BASE, CHIM2_Z_TOP),
    ]:
        # Chimney shaft
        create_box(f"Chimney_{label}",
                   cx - hw, cy - hd, z_base,
                   cx + hw, cy + hd, z_top,
                   col, mat)

        # Cap (slight corbel overhang)
        create_box(f"Chimney_{label}_Cap",
                   cx - hw - co, cy - hd - co, z_top,
                   cx + hw + co, cy + hd + co, z_top + 0.18,
                   col, mat)


# ═══════════════════════════════════════════════════════════════════════════════
# CAMERA & VIEWPORT
# ═══════════════════════════════════════════════════════════════════════════════

def setup_camera():
    """Add a camera at front three-quarter view."""
    cam_data = bpy.data.cameras.new("StElmo_Cam")
    cam_data.lens = 35
    cam_data.clip_end = 200

    cam = bpy.data.objects.new("StElmo_Cam", cam_data)
    bpy.context.scene.collection.objects.link(cam)
    cam.location = (22, 24, 18)

    # Aim at building mid-height
    target = bpy.data.objects.new("CamTarget", None)
    bpy.context.scene.collection.objects.link(target)
    target.location = (0, 0, 8)
    target.hide_viewport = True

    track = cam.constraints.new(type='TRACK_TO')
    track.target = target
    track.track_axis = 'TRACK_NEGATIVE_Z'
    track.up_axis = 'UP_Y'

    bpy.context.scene.camera = cam


def setup_viewport():
    """Configure viewport shading and scene units."""
    # Scene units
    bpy.context.scene.unit_settings.system = 'METRIC'
    bpy.context.scene.unit_settings.scale_length = 1.0
    bpy.context.scene.unit_settings.length_unit = 'METERS'

    # Viewport shading (only when GUI is running)
    if not bpy.app.background:
        for area in bpy.context.screen.areas:
            if area.type == 'VIEW_3D':
                for space in area.spaces:
                    if space.type == 'VIEW_3D':
                        space.shading.type = 'MATERIAL'
                        space.clip_end = 200


# ═══════════════════════════════════════════════════════════════════════════════
# DIMENSIONAL VERIFICATION
# ═══════════════════════════════════════════════════════════════════════════════

def verify_dimensions():
    """Compute and print overall bounding box."""
    bb_min = Vector((1e9, 1e9, 1e9))
    bb_max = Vector((-1e9, -1e9, -1e9))

    for obj in bpy.context.scene.objects:
        if obj.type != 'MESH':
            continue
        for corner in obj.bound_box:
            p = obj.matrix_world @ Vector(corner)
            bb_min.x = min(bb_min.x, p.x)
            bb_min.y = min(bb_min.y, p.y)
            bb_min.z = min(bb_min.z, p.z)
            bb_max.x = max(bb_max.x, p.x)
            bb_max.y = max(bb_max.y, p.y)
            bb_max.z = max(bb_max.z, p.z)

    size = bb_max - bb_min
    mesh_count = sum(1 for o in bpy.context.scene.objects if o.type == 'MESH')

    print("\n" + "-" * 60)
    print("DIMENSIONAL VERIFICATION")
    print("-" * 60)
    print(f"  X (width):  {bb_min.x:.2f} to {bb_max.x:.2f}  =  {size.x:.2f}m")
    print(f"  Y (depth):  {bb_min.y:.2f} to {bb_max.y:.2f}  =  {size.y:.2f}m")
    print(f"  Z (height): {bb_min.z:.2f} to {bb_max.z:.2f}  =  {size.z:.2f}m")
    print(f"\n  Target: ~20m wide x ~34m deep x 18-20m tall")
    print(f"  Mesh objects: {mesh_count}")

    # Volume summary
    print(f"\n  Main ridge Z:   {MAIN_RIDGE_Z:.2f}m")
    print(f"  Ell ridge Z:    {ELL_RIDGE_Z:.2f}m")
    print(f"  Entry peak Z:   {ENTRY_PEAK_Z:.2f}m")
    print(f"  Chimney 1 top:  {CHIM1_Z_TOP:.2f}m")
    print(f"  Chimney 2 top:  {CHIM2_Z_TOP:.2f}m")
    print("-" * 60)


# ═══════════════════════════════════════════════════════════════════════════════
# MAIN
# ═══════════════════════════════════════════════════════════════════════════════

def main():
    print("\n" + "=" * 70)
    print("ST. ELMO KEEPER'S QUARTERS — STAGE 1: ARCHITECTURAL MASSING")
    print("=" * 70)

    # ── Clear ──
    clear_scene()

    # ── Collections ──
    col_arch  = get_collection("STELMO_ARCHITECTURE")
    col_roof  = get_collection("STELMO_ROOF")
    col_porch = get_collection("STELMO_PORCH")

    # ── Materials (muted viewport colors for massing study) ──
    mat_siding     = make_material("Siding_DarkGreen",    (0.18, 0.26, 0.16), 0.85)
    mat_foundation = make_material("Foundation_Basalt",   (0.30, 0.30, 0.28), 0.92)
    mat_roof       = make_material("Roof_DarkShingle",    (0.18, 0.09, 0.07), 0.90)
    mat_chimney    = make_material("Chimney_RedBrick",    (0.50, 0.22, 0.15), 0.88)
    mat_deck       = make_material("Porch_WoodDeck",      (0.38, 0.28, 0.18), 0.85)
    mat_post       = make_material("Porch_WhiteTrim",     (0.88, 0.86, 0.82), 0.72)

    # ── Foundation ──
    print("  Foundation...")
    build_foundation(col_arch, mat_foundation)

    # ── Wall Masses ──
    print("  Main block walls...")
    build_main_walls(col_arch, mat_siding)

    print("  East service ell walls...")
    build_ell_walls(col_arch, mat_siding)

    print("  West bay projection walls...")
    build_bay_walls(col_arch, mat_siding)

    print("  Entry pavilion walls...")
    build_entry_walls(col_arch, mat_siding)

    # ── Roof Volumes ──
    print("  Main roof (E-W gable)...")
    build_main_roof(col_roof, mat_roof)

    print("  Ell roof (N-S gable)...")
    build_ell_roof(col_roof, mat_roof)

    print("  Bay shed roof...")
    build_bay_roof(col_roof, mat_roof)

    print("  Entry pavilion roof (steep gable)...")
    build_entry_roof(col_roof, mat_roof)

    # ── Porch ──
    print("  Front porch (deck, posts, beam, sheds, stairs)...")
    build_porch(col_porch, mat_deck, mat_post, mat_roof)

    # ── Chimneys ──
    print("  Chimneys...")
    build_chimneys(col_arch, mat_chimney)

    # ── Camera & Viewport ──
    setup_camera()
    setup_viewport()

    # ── Verify ──
    verify_dimensions()

    # ── Save ──
    os.makedirs(os.path.dirname(OUTPUT_BLEND), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=OUTPUT_BLEND)
    print(f"\n  Saved: {OUTPUT_BLEND}")
    print("\n" + "=" * 70)
    print("  Stage 1 massing complete.")
    print("=" * 70 + "\n")


# ── Entry point ──
main()
