"""Stage B: hair, beard stubble, brows/lashes as exportable meshes, boots, belt, materials."""
import bpy, bmesh, sys, os, math, time, random
import numpy as np
from mathutils import Vector, Matrix
from mathutils.kdtree import KDTree

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cm_lib as C

RENDERS = os.path.join(ROOT, "blender", "charmorph", "renders")
TEX = os.path.join(ROOT, "blender", "charmorph", "tex")
os.makedirs(TEX, exist_ok=True)
t0 = time.time()

bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, "blender", "charmorph", "stageA.blend"))
bpy.ops.preferences.addon_enable(module="CharMorph")
body = bpy.data.objects["InvOne_Body"]
rig = body.find_armature()
from CharMorph.lib import charlib
charlib.library.load()
from CharMorph import common
common.manager.create_charmorphs(body)
char = charlib.library.chars["Vitruvian"]
C.log("loaded stageA", round(time.time() - t0, 1))


# ------------------------------------------------------------------ helpers
def transfer_weights(src, dst, k=6):
    """Nearest-surface-vertex skin weight transfer (keeps CharMorph's real weights)."""
    kd = KDTree(len(src.data.vertices))
    for i, v in enumerate(src.data.vertices):
        kd.insert(v.co, i)
    kd.balance()
    arm = src.find_armature()
    groups = {}
    for vg in src.vertex_groups:
        groups[vg.index] = dst.vertex_groups.new(name=vg.name) if vg.name not in dst.vertex_groups else dst.vertex_groups[vg.name]
    for v in dst.data.vertices:
        hits = kd.find_n(v.co, k)
        acc = {}
        for co, idx, dist in hits:
            w = 1.0 / (dist + 1e-4)
            for g in src.data.vertices[idx].groups:
                acc[g.group] = acc.get(g.group, 0.0) + g.weight * w
        total = sum(acc.values()) or 1.0
        for gi, w in acc.items():
            if w / total < 0.002:
                continue
            groups[gi].add([v.index], w / total, 'REPLACE')
    if arm:
        mod = dst.modifiers.new("Armature", 'ARMATURE')
        mod.object = arm
        dst.parent = arm
    return arm


def make_object(name, verts, faces):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.validate()
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def mesh_points(obj):
    """World-space evaluated vertices + polygons + normals."""
    dg = bpy.context.evaluated_depsgraph_get()
    ev = obj.evaluated_get(dg)
    me = ev.to_mesh()
    mw = obj.matrix_world
    verts = [mw @ v.co for v in me.vertices]
    polys = [(p.material_index, [v for v in p.vertices]) for p in me.polygons]
    ev.to_mesh_clear()
    return verts, polys


def material_index(obj, name):
    for i, mtl in enumerate(obj.data.materials):
        if mtl and mtl.name == name:
            return i
    return -1


# ------------------------------------------------------------------ material zones
eye_idx = material_index(body, "Iris")
mouth_idx = material_index(body, "Mouth")
skin_idx = material_index(body, "UDIM.Skin")
vv, pp = mesh_points(body)
eye_pts = [vv[i] for mi, poly in pp if mi == eye_idx for i in poly]
mouth_pts = [vv[i] for mi, poly in pp if mi == mouth_idx for i in poly]
eye_z = sum(p.z for p in eye_pts) / max(1, len(eye_pts))
mouth_c = Vector((sum(p.x for p in mouth_pts), sum(p.y for p in mouth_pts),
                  sum(p.z for p in mouth_pts))) / max(1, len(mouth_pts))
head_verts = [v for v in vv if v.z > eye_z - 0.25 and abs(v.x) < 0.13]
chin_z = min(v.z for v in head_verts)
C.log("eye_z", round(eye_z, 3), "chin_z", round(chin_z, 3), "mouth_z", round(mouth_c.z, 3))


# ------------------------------------------------------------------ hair
def build_hair():
    style = "Combover_zoro_d"
    cnt, data = C.hairstyle_strands(char, style)
    strands = []
    pos = 0
    for c in cnt:
        n = int(c)
        if n < 2:
            pos += n
            continue
        strands.append(data[pos:pos + n])
        pos += n
    # decimate to a manageable density, keep silhouette
    step = max(1, len(strands) // 13000)
    strands = strands[::step]
    C.log("hair strands", len(strands), "style", style)
    widths = 0.0031
    hair = C.ribbons_from_strands("InvOne_Hair", strands, widths, taper=0.75)
    # fit to the morphed head through CharMorph's own binding
    fitter = common.manager.morpher.fitter
    ui = bpy.context.window_manager.charmorph_ui
    ui.fitting_mask = "NONE"
    ui.fitting_weights = "OBJ"
    fitter.fit_new([hair])
    bpy.context.view_layer.update()
    # snap first two verts of each strand onto the scalp
    from mathutils.bvhtree import BVHTree
    ev = body.evaluated_get(bpy.context.evaluated_depsgraph_get())
    me = ev.to_mesh()
    bvh = BVHTree.FromPolygons([body.matrix_world @ v.co for v in me.vertices],
                               [tuple(p.vertices) for p in me.polygons])
    ev.to_mesh_clear()
    for i in range(0, len(hair.data.vertices), 2):
        for j in (i, i + 1):
            co = hair.data.vertices[j].co
            hit, normal, _i, _d = bvh.find_nearest(co)
            if hit is not None:
                hair.data.vertices[j].co = hit + normal * 0.0015
    hair.data.update()
    return hair


hair = build_hair()
C.log("hair built", round(time.time() - t0, 1))


# ------------------------------------------------------------------ brows + lashes
def convert_particles(obj, psys_name, name, width, taper=0.3):
    idx = next((i for i, p in enumerate(obj.particle_systems) if p.name == psys_name), None)
    if idx is None:
        C.log("psys missing", psys_name)
        return None
    strands = C.particles_to_strands(obj, idx)
    C.log("psys", psys_name, len(strands), "strands")
    ribbons = C.ribbons_from_strands(name, strands, width, taper=taper)
    transfer_weights(obj, ribbons)
    for mod in list(obj.modifiers):
        if mod.type == 'PARTICLE_SYSTEM' and mod.particle_system.name == psys_name:
            obj.modifiers.remove(mod)
    return ribbons


lashes = convert_particles(body, "Eyelashes", "InvOne_Lashes", 0.0012, 0.6)
brows = convert_particles(body, "mind_eyebrows_11_Default", "InvOne_Brows", 0.0026, 0.15)
C.log("brows/lashes done", round(time.time() - t0, 1))


# ------------------------------------------------------------------ beard stubble
def build_beard():
    rng = random.Random(11)
    nprng = np.random.default_rng(11)
    # candidate skin faces on the lower face
    candidates = []
    for mi, poly in pp:
        if mi != skin_idx or len(poly) < 3:
            continue
        pts = [vv[i] for i in poly]
        c = sum(pts, Vector()) / len(pts)
        if c.y > -0.02 or abs(c.x) > 0.095:
            continue
        if c.z > mouth_c.z + 0.042 or c.z < chin_z + 0.003:
            continue
        if (c - mouth_c).length < 0.032:
            continue
        candidates.append((poly, c))
    C.log("beard faces", len(candidates))
    strands = []
    target = 14000
    per_face = max(1, target // max(1, len(candidates)))
    for poly, c in candidates:
        pts = [vv[i] for i in poly]
        # polygon normal
        n = (pts[1] - pts[0]).cross(pts[2] - pts[0])
        if n.length < 1e-9:
            continue
        n.normalize()
        if n.y > 0.2:  # only forward-facing
            continue
        for _ in range(per_face):
            a, b = rng.random(), rng.random()
            if a + b > 1:
                a, b = 1 - a, 1 - b
            p = pts[0] + (pts[1] - pts[0]) * a + (pts[2] - pts[0]) * b
            jitter = Vector((rng.gauss(0, 0.0035), 0, rng.gauss(0, 0.0035)))
            length = 0.0016 + rng.random() * 0.0011
            d = (n * 0.75 + Vector((0, 0, -0.65))).normalized()
            p0 = p + n * 0.0003 + jitter
            p1 = p0 + d * (length * 0.55)
            p2 = p0 + d * length
            strands.append(np.array([[*p0], [*p1], [*p2]]))
    C.log("beard strands", len(strands))
    beard = C.ribbons_from_strands("InvOne_Beard", strands, 0.00085, taper=0.8,
                                   head_center=(0, 0, eye_z))
    transfer_weights(body, beard)
    return beard


beard = build_beard()
C.log("beard done", round(time.time() - t0, 1))


# ------------------------------------------------------------------ boots
def build_shell(name, predicate, offset=0.012, thickness=0.006, smooth=2):
    """Shell garment derived from the body surface (real geometry, not a box)."""
    bm = bmesh.new()
    bm.from_mesh(body.data)
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()
    keep = [f for f in bm.faces if predicate(f.calc_center_median())]
    faces = [(f.material_index, [v.index for v in f.verts]) for f in keep]
    bm.free()
    used = sorted({i for _mi, poly in faces for i in poly})
    remap = {old: new for new, old in enumerate(used)}
    verts = [body.data.vertices[i].co.copy() for i in used]
    normals = [body.data.vertices[i].normal.copy() for i in used]
    # smooth the normals across the region to avoid faceting
    for _ in range(smooth):
        acc = [Vector() for _ in verts]
        cnt = [0] * len(verts)
        for _mi, poly in faces:
            for k in range(len(poly)):
                a, b = remap[poly[k]], remap[poly[(k + 1) % len(poly)]]
                acc[a] += normals[b]
                acc[b] += normals[a]
                cnt[a] += 1
                cnt[b] += 1
        for i in range(len(normals)):
            if cnt[i]:
                normals[i] = (normals[i] + acc[i] / cnt[i]).normalized()
    for i, co in enumerate(verts):
        verts[i] = co + normals[i] * offset
    fcs = [tuple(remap[i] for i in poly) for _mi, poly in faces]
    ob = make_object(name, verts, fcs)
    sol = ob.modifiers.new("Thickness", "SOLIDIFY")
    sol.thickness = thickness
    sol.offset = 0.0
    transfer_weights(body, ob)
    return ob


def boot_zones():
    verts = body.data.vertices
    zs = sorted(v.co.z for v in verts if v.co.z < 0.45)
    return 0.30


boot_top = 0.285
boots = build_shell("InvOne_Boots", lambda c: c.z < boot_top, offset=0.014, thickness=0.007)
# soles
sole_parts = []
for side in (-1, 1):
    pts = [v.co for v in body.data.vertices if v.co.z < 0.055 and v.co.x * side > 0]
    if not pts:
        continue
    xmin, xmax = min(p.x for p in pts), max(p.x for p in pts)
    ymin, ymax = min(p.y for p in pts), max(p.y for p in pts)
    zmin = min(p.z for p in pts)
    mx, my = 0.012, 0.016
    z0, z1 = zmin - 0.012, zmin + 0.016
    v = [(xmin - mx, ymin - my, z0), (xmax + mx, ymin - my, z0),
         (xmax + mx, ymax + my, z0), (xmin - mx, ymax + my, z0),
         (xmin - mx, ymin - my, z1), (xmax + mx, ymin - my, z1),
         (xmax + mx, ymax + my, z1), (xmin - mx, ymax + my, z1)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    sole_parts.append(make_object("Sole", v, f))
if sole_parts:
    bpy.ops.object.select_all(action='DESELECT')
    for s in sole_parts:
        s.select_set(True)
    bpy.context.view_layer.objects.active = sole_parts[0]
    bpy.ops.object.join()
    sole = bpy.context.object
    sole.name = "InvOne_Soles"
    bev = sole.modifiers.new("Bevel", "BEVEL")
    bev.width = 0.008
    bev.segments = 3
    transfer_weights(body, sole)
C.log("boots done", round(time.time() - t0, 1))


# ------------------------------------------------------------------ belt
def build_belt(z0=1.015, z1=1.075, thickness=0.006):
    o = body
    verts, faces = [], []
    seg = 72
    perim_pts = []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        dx, dy = math.cos(a), math.sin(a)
        best = 0.0
        for v in o.data.vertices:
            if z0 - 0.01 <= v.co.z <= z1 + 0.01:
                r = v.co.x * dx + v.co.y * dy
                if r > best:
                    best = r
        perim_pts.append((dx, dy, best + 0.014))
    for z in (z0, z1):
        for dx, dy, r in perim_pts:
            verts.append((dx * r, dy * r, z))
    for i in range(seg):
        j = (i + 1) % seg
        faces.append((i, j, seg + j, seg + i))
    belt = make_object("InvOne_Belt", verts, faces)
    sol = belt.modifiers.new("Thickness", "SOLIDIFY")
    sol.thickness = thickness
    sol.offset = 0.0
    transfer_weights(body, belt)
    return belt, perim_pts


belt, perim = build_belt()
# buckle
front = max(perim, key=lambda p: -p[1])
C.log("belt done", round(time.time() - t0, 1))


# ------------------------------------------------------------------ garment materials
def set_mat(obj, mat):
    obj.data.materials.clear()
    obj.data.materials.append(mat)


weave = C.normal_image_from_array(
    C.procedural_normal("shirtweave", "weave", 512, 0.5, 8.0), "NormalShirt",
    os.path.join(TEX, "normal_shirt.png"))
twill = C.normal_image_from_array(
    C.procedural_normal("twill", "twill", 512, 0.55, 5.0), "NormalTwill",
    os.path.join(TEX, "normal_twill.png"))
leather = C.normal_image_from_array(
    C.procedural_normal("leather", "leather", 512, 0.9), "NormalLeather",
    os.path.join(TEX, "normal_leather.png"))

mat_shirt = C.make_pbr("VP_Shirt", (0.20, 0.235, 0.26, 1), 0.85, sheen=0.25,
                       normal_tex=weave, normal_strength=0.35)
mat_pants = C.make_pbr("VP_Trousers", (0.075, 0.078, 0.085, 1), 0.9, sheen=0.15,
                       normal_tex=twill, normal_strength=0.45)
mat_boot = C.make_pbr("VP_Boots", (0.048, 0.032, 0.023, 1), 0.52,
                      normal_tex=leather, normal_strength=0.6, specular=0.55)
mat_belt = C.make_pbr("VP_Belt", (0.032, 0.022, 0.016, 1), 0.45,
                      normal_tex=leather, normal_strength=0.5)
mat_hair = C.make_pbr("VP_Hair", (0.023, 0.014, 0.009, 1), 0.42, sheen=0.2)
mat_brow = C.make_pbr("VP_Brows", (0.018, 0.011, 0.007, 1), 0.55)
mat_beard = C.make_pbr("VP_Beard", (0.020, 0.013, 0.009, 1), 0.6)

set_mat(bpy.data.objects["Shirt"], mat_shirt)
set_mat(bpy.data.objects["Pants"], mat_pants)
set_mat(boots, mat_boot)
set_mat(sole, mat_boot)
set_mat(belt, mat_belt)
set_mat(hair, mat_hair)
set_mat(brows, mat_brow) if brows else None
set_mat(lashes, mat_hair) if lashes else None
set_mat(beard, mat_beard)
C.log("materials set", round(time.time() - t0, 1))

# ------------------------------------------------------------------ renders
cam = bpy.data.objects["Cam"]
scene = bpy.context.scene


def shoot(name, angle, dist, target_z, res=(760, 1040), lens=60):
    scene.render.resolution_x, scene.render.resolution_y = res
    cam.data.lens = lens
    a = math.radians(angle)
    cam.location = (math.sin(a) * dist, -math.cos(a) * dist, target_z + 0.05)
    cam.rotation_euler = (Vector((0, 0, target_z)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = os.path.join(RENDERS, name + ".png")
    bpy.ops.render.render(write_still=True)
    C.log("render", name, round(time.time() - t0, 1))


shoot("stageB_front", 0, 3.4, 0.9)
shoot("stageB_threequarter", 35, 3.3, 0.9)
shoot("stageB_face", 12, 0.75, 1.62, (760, 860), 85)
shoot("stageB_feet", 25, 1.2, 0.22, (760, 760), 70)

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "blender", "charmorph", "stageB.blend"))
C.log("saved stageB", round(time.time() - t0, 1))
