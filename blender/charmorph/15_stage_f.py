"""Stage F: clean jacket neckline, correct beard zone, boots merged into one silhouette."""
import bpy, bmesh, sys, os, math, time
import numpy as np
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cm_lib as C

t0 = time.time()
bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, "blender", "charmorph", "stageE.blend"))
body = bpy.data.objects["InvOne_Body"]
rig = body.find_armature()
NECK_Z = 1.462
CHIN_Z = 1.492


def transfer_weights(src, dst, k=6):
    from mathutils.kdtree import KDTree
    kd = KDTree(len(src.data.vertices))
    for i, v in enumerate(src.data.vertices):
        kd.insert(v.co, i)
    kd.balance()
    arm = src.find_armature()
    groups = {vg.index: dst.vertex_groups.new(name=vg.name) for vg in src.vertex_groups}
    for v in dst.data.vertices:
        acc = {}
        for co, idx, dist in kd.find_n(v.co, k):
            w = 1.0 / (dist + 1e-4)
            for g in src.data.vertices[idx].groups:
                acc[g.group] = acc.get(g.group, 0.0) + g.weight * w
        total = sum(acc.values()) or 1.0
        for gi, w in acc.items():
            if w / total >= 0.002:
                groups[gi].add([v.index], w / total, 'REPLACE')
    if arm:
        dst.modifiers.new("Armature", 'ARMATURE').object = arm
        dst.parent = arm


def make_object(name, verts, faces):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.validate()
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def weight_of(v, names):
    total = 0.0
    for g in v.groups:
        vg = body.vertex_groups[g.group]
        if any(n in vg.name for n in names):
            total += g.weight
    return total


# ------------------------------------------------------------------ jacket v3
old = bpy.data.objects.get("InvOne_Jacket")
if old:
    bpy.data.objects.remove(old, do_unlink=True)

TORSO = ("Spine", "Shoulder", "Arm", "ForeArm")
EXCLUDE = ("Hand", "Head", "Thumb", "Index", "Middle", "Ring", "Pinky", "Neck")
sel = set()
for v in body.data.vertices:
    if v.co.z < 0.95 or v.co.z > 1.56:
        continue
    if weight_of(v, EXCLUDE) > 0.2:
        continue
    if weight_of(v, TORSO) < 0.3:
        continue
    sel.add(v.index)

faces = []
for p in body.data.polygons:
    if sum(1 for i in p.vertices if i in sel) >= len(p.vertices) - 1:
        faces.append(list(p.vertices))

used = sorted({i for poly in faces for i in poly})
remap = {o: n for n, o in enumerate(used)}
verts = [body.data.vertices[i].co.copy() for i in used]
normals = [body.data.vertices[i].normal.copy() for i in used]
for _ in range(6):
    acc = [Vector() for _ in verts]
    cnt = [0] * len(verts)
    for poly in faces:
        for k in range(len(poly)):
            a, b = remap[poly[k]], remap[poly[(k + 1) % len(poly)]]
            acc[a] += normals[b]
            acc[b] += normals[a]
            cnt[a] += 1
            cnt[b] += 1
    for i in range(len(normals)):
        if cnt[i]:
            normals[i] = (normals[i] + acc[i] / max(1, cnt[i])).normalized()
for i, co in enumerate(verts):
    verts[i] = co + normals[i] * 0.027

keep = []
for poly in faces:
    pts = [verts[remap[i]] for i in poly]
    c = sum(pts, Vector()) / len(pts)
    if c.y < -0.02 and abs(c.x) < 0.016 and c.z < 1.34:
        continue
    keep.append(tuple(remap[i] for i in poly))

jacket = make_object("InvOne_Jacket", verts, keep)
bm = bmesh.new()
bm.from_mesh(jacket.data)
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:],
                       plane_co=(0, 0, NECK_Z), plane_no=(0, 0, 1), clear_outer=True)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(jacket.data)
bm.free()
jacket.data.update()

sol = jacket.modifiers.new("Thickness", "SOLIDIFY")
sol.thickness = 0.008
sol.offset = 0.0
lm = jacket.modifiers.new("Relax", "LAPLACIANSMOOTH")
lm.lambda_factor = 0.5
lm.iterations = 8
lm.use_volume_preserve = False
bev = jacket.modifiers.new("Bevel", "BEVEL")
bev.width = 0.003
bev.segments = 2
bev.limit_method = 'ANGLE'
for p in jacket.data.polygons:
    p.use_smooth = True
transfer_weights(body, jacket)
jacket.data.materials.clear()
jacket.data.materials.append(bpy.data.materials["VP_Jacket"])
C.log("jacket v3", len(jacket.data.vertices), "verts", round(time.time() - t0, 1))

# ------------------------------------------------------------------ boots v2
for name in ("InvOne_Boots", "InvOne_Soles"):
    o = bpy.data.objects.get(name)
    if o:
        bpy.data.objects.remove(o, do_unlink=True)


def superellipse(cx, cy, rx, ry, n=28, power=3.2):
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n
        ca, sa = math.cos(a), math.sin(a)
        pts.append((cx + math.copysign(abs(ca) ** (2.0 / power), ca) * rx,
                    cy + math.copysign(abs(sa) ** (2.0 / power), sa) * ry))
    return pts


def bone(name):
    return rig.matrix_world @ rig.data.bones[name].head_local


def build_boot(foot_name):
    ankle = bone(foot_name)
    side = 1.0 if ankle.x > 0 else -1.0
    foot = [v.co for v in body.data.vertices if v.co.z < 0.075 and v.co.x * side > 0.01]
    xs = [p.x for p in foot]
    ys = [p.y for p in foot]
    x0, x1 = min(xs) - 0.006, max(xs) + 0.006
    y0, y1 = min(ys) - 0.014, max(ys) + 0.012
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    rx, ry = (x1 - x0) / 2, (y1 - y0) / 2

    n = 28
    verts, faces = [], []
    bottom = superellipse(cx, cy, rx, ry, n)
    top = superellipse(cx, cy - 0.008, rx * 0.86, ry * 0.94, n)
    for (x, y) in bottom:
        verts.append((x, y, 0.012))
    for (x, y) in top:
        verts.append((x, y, 0.085))
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, j, n + j, n + i))
    faces.append(tuple(range(n - 1, -1, -1)))
    faces.append(tuple(range(n, 2 * n)))

    # shaft from sole to mid-calf (one continuous boot leg)
    seg = 26
    rings = [(0.012, 0.088), (0.10, 0.081), (0.20, 0.076), (0.30, 0.078)]
    start = len(verts)
    for z, r in rings:
        for i in range(seg):
            a = 2 * math.pi * i / seg
            verts.append((ankle.x + math.cos(a) * r, ankle.y + math.sin(a) * r * 0.95, z))
    for k in range(len(rings) - 1):
        for i in range(seg):
            j = (i + 1) % seg
            a = start + k * seg + i
            b = start + k * seg + j
            faces.append((a, b, b + seg, a + seg))
    faces.append(tuple(range(start, start + seg)))

    ob = make_object("InvOne_Boots", verts, faces)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()
    for p in ob.data.polygons:
        p.use_smooth = True
    bev = ob.modifiers.new("Bevel", "BEVEL")
    bev.width = 0.014
    bev.segments = 3
    bev.limit_method = 'ANGLE'

    v = []
    for z in (0.0, 0.012):
        for (x, y) in superellipse(cx, cy, rx + 0.002, ry + 0.002, n):
            v.append((x, y, z))
    f = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))]
    for i in range(n):
        j = (i + 1) % n
        f.append((i, j, n + j, n + i))
    sole = make_object("InvOne_Soles", v, f)
    sb = sole.modifiers.new("Bevel", "BEVEL")
    sb.width = 0.004
    sb.segments = 2
    return ob, sole


bl, sl = build_boot("mixamorig:LeftFoot")
br, sr = build_boot("mixamorig:RightFoot")
bpy.ops.object.select_all(action='DESELECT')
bl.select_set(True)
br.select_set(True)
bpy.context.view_layer.objects.active = bl
bpy.ops.object.join()
boots = bpy.context.object
boots.name = "InvOne_Boots"

bpy.ops.object.select_all(action='DESELECT')
sl.select_set(True)
sr.select_set(True)
bpy.context.view_layer.objects.active = sl
bpy.ops.object.join()
soles = bpy.context.object
soles.name = "InvOne_Soles"

transfer_weights(body, boots)
transfer_weights(body, soles)
boots.data.materials.clear()
boots.data.materials.append(bpy.data.materials["VP_Boots"])
soles.data.materials.clear()
soles.data.materials.append(bpy.data.materials["VP_Boots"])
C.log("boots v2", round(time.time() - t0, 1))

# ------------------------------------------------------------------ beard v3
ob = bpy.data.objects.get("InvOne_Beard")
if ob:
    bpy.data.objects.remove(ob, do_unlink=True)

eye_idx = next(i for i, m in enumerate(body.data.materials) if m and m.name == "Iris")
mouth_idx = next(i for i, m in enumerate(body.data.materials) if m and m.name == "Mouth")
skin_idx = next(i for i, m in enumerate(body.data.materials) if m and m.name == "UDIM.Skin")
ev = body.evaluated_get(bpy.context.evaluated_depsgraph_get())
me = ev.to_mesh()
mw = body.matrix_world
vv = [mw @ v.co for v in me.vertices]
pp = [(p.material_index, list(p.vertices)) for p in me.polygons]
ev.to_mesh_clear()
mouth_pts = [vv[i] for mi, poly in pp if mi == mouth_idx for i in poly]
mouth_c = sum(mouth_pts, Vector()) / len(mouth_pts)
eye_pts = [vv[i] for mi, poly in pp if mi == eye_idx for i in poly]
eye_z = sum(p.z for p in eye_pts) / len(eye_pts)

rng = np.random.default_rng(31)
strands = []
for mi, poly in pp:
    if mi != skin_idx or len(poly) < 3:
        continue
    pts = [vv[i] for i in poly]
    c = sum(pts, Vector()) / len(pts)
    if c.y > -0.028 or abs(c.x) > 0.078:
        continue
    if c.z > mouth_c.z + 0.048 or c.z < CHIN_Z - 0.004:
        continue
    if (c - mouth_c).length < 0.028:
        continue
    n = (pts[1] - pts[0]).cross(pts[2] - pts[0])
    if n.length < 1e-9:
        continue
    n.normalize()
    if n.y > -0.15:
        continue
    for _ in range(22):
        a, b = rng.random(), rng.random()
        if a + b > 1:
            a, b = 1 - a, 1 - b
        p = pts[0] + (pts[1] - pts[0]) * a + (pts[2] - pts[0]) * b
        jitter = Vector((rng.normal(0, 0.0026), 0, rng.normal(0, 0.0022)))
        length = 0.0010 + rng.random() * 0.0008
        d = (n * 0.65 + Vector((0, 0, -0.75))).normalized()
        p0 = p + n * 0.0002 + jitter
        p1 = p0 + d * (length * 0.55)
        p2 = p0 + d * length
        strands.append(np.array([[*p0], [*p1], [*p2]]))

beard = C.ribbons_from_strands("InvOne_Beard", strands, 0.00095, taper=0.7,
                               head_center=(0, 0, eye_z))
transfer_weights(body, beard)
beard.data.materials.clear()
beard.data.materials.append(bpy.data.materials["VP_Beard"])
C.log("beard v3", len(strands), round(time.time() - t0, 1))

# ------------------------------------------------------------------ renders
cam = bpy.data.objects["Cam"]
scene = bpy.context.scene


def shoot(name, angle, dist, target_z, res=(760, 1040), lens=60):
    scene.render.resolution_x, scene.render.resolution_y = res
    cam.data.lens = lens
    a = math.radians(angle)
    cam.location = (math.sin(a) * dist, -math.cos(a) * dist, target_z + 0.05)
    cam.rotation_euler = (Vector((0, 0, target_z)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = os.path.join(ROOT, "blender", "charmorph", "renders", name + ".png")
    bpy.ops.render.render(write_still=True)
    C.log("render", name, round(time.time() - t0, 1))


shoot("stageF_front", 0, 3.4, 0.9)
shoot("stageF_threequarter", 35, 3.3, 0.9)
shoot("stageF_face", 12, 0.75, 1.62, (760, 860), 85)
shoot("stageF_feet", 25, 1.2, 0.22, (760, 760), 70)

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "blender", "charmorph", "stageF.blend"))
C.log("saved stageF", round(time.time() - t0, 1))
