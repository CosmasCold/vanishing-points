"""Stage E: jacket neckline/hole fixes, boot merge, beard density, hair tuning."""
import bpy, bmesh, sys, os, math, time
import numpy as np
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cm_lib as C

t0 = time.time()
bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, "blender", "charmorph", "stageD.blend"))
body = bpy.data.objects["InvOne_Body"]
rig = body.find_armature()

# remove the mis-placed collar entirely
col = bpy.data.objects.get("InvOne_Collar")
if col:
    bpy.data.objects.remove(col, do_unlink=True)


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


# ------------------------------------------------------------------ rebuild jacket
old = bpy.data.objects.get("InvOne_Jacket")
if old:
    bpy.data.objects.remove(old, do_unlink=True)

TORSO = ("Spine", "Shoulder", "Arm", "ForeArm")
EXCLUDE = ("Hand", "Head", "Thumb", "Index", "Middle", "Ring", "Pinky", "Neck")
NECK_LIMIT = 1.408

sel = set()
for v in body.data.vertices:
    if v.co.z < 0.955 or v.co.z > NECK_LIMIT:
        continue
    if weight_of(v, EXCLUDE) > 0.2:
        continue
    if weight_of(v, TORSO) < 0.3:
        continue
    sel.add(v.index)

faces = []
for p in body.data.polygons:
    inside = sum(1 for i in p.vertices if i in sel)
    if inside >= len(p.vertices) - 1:
        faces.append((p.material_index, list(p.vertices)))

used = sorted({i for _m, poly in faces for i in poly})
remap = {o: n for n, o in enumerate(used)}
verts = [body.data.vertices[i].co.copy() for i in used]
normals = [body.data.vertices[i].normal.copy() for i in used]
for _ in range(4):
    acc = [Vector() for _ in verts]
    cnt = [0] * len(verts)
    for _m, poly in faces:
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
    verts[i] = co + normals[i] * 0.026

keep_faces = []
for _m, poly in faces:
    pts = [verts[remap[i]] for i in poly]
    c = sum(pts, Vector()) / len(pts)
    if c.y < -0.02 and abs(c.x) < 0.015 and c.z < 1.36:
        continue   # front zip opening
    keep_faces.append(tuple(remap[i] for i in poly))

jacket = make_object("InvOne_Jacket", verts, keep_faces)
sol = jacket.modifiers.new("Thickness", "SOLIDIFY")
sol.thickness = 0.008
sol.offset = 0.0
lm = jacket.modifiers.new("Relax", "LAPLACIANSMOOTH")
lm.lambda_factor = 0.35
lm.iterations = 3
lm.use_volume_preserve = True
bev = jacket.modifiers.new("Bevel", "BEVEL")
bev.width = 0.003
bev.segments = 2
bev.limit_method = 'ANGLE'
for p in jacket.data.polygons:
    p.use_smooth = True
transfer_weights(body, jacket)

mat_jacket = bpy.data.materials.get("VP_Jacket")
jacket.data.materials.clear()
jacket.data.materials.append(mat_jacket)
C.log("jacket rebuilt", len(verts), "verts", round(time.time() - t0, 1))

# ------------------------------------------------------------------ boots: merge shaft/foot
boots = bpy.data.objects["InvOne_Boots"]
for v in boots.data.vertices:
    if v.co.z < 0.13:
        # lift the instep so the shaft reads as one boot
        t = max(0.0, (v.co.y + 0.02) / 0.20)
        v.co.z += 0.045 * min(1.0, t) * max(0.0, 1.0 - v.co.z / 0.13)
boots.data.update()
C.log("boots merged", round(time.time() - t0, 1))

# ------------------------------------------------------------------ beard rebuild
for name in ("InvOne_Beard",):
    ob = bpy.data.objects.get(name)
    if ob:
        bpy.data.objects.remove(ob, do_unlink=True)

eye_idx = next(i for i, m in enumerate(body.data.materials) if m and m.name == "Iris")
mouth_idx = next(i for i, m in enumerate(body.data.materials) if m and m.name == "Mouth")
skin_idx = next(i for i, m in enumerate(body.data.materials) if m and m.name == "UDIM.Skin")
dg = bpy.context.evaluated_depsgraph_get()
ev = body.evaluated_get(dg)
me = ev.to_mesh()
mw = body.matrix_world
vv = [mw @ v.co for v in me.vertices]
pp = [(p.material_index, list(p.vertices)) for p in me.polygons]
ev.to_mesh_clear()

mouth_pts = [vv[i] for mi, poly in pp if mi == mouth_idx for i in poly]
mouth_c = sum(mouth_pts, Vector()) / len(mouth_pts)
eye_pts = [vv[i] for mi, poly in pp if mi == eye_idx for i in poly]
eye_z = sum(p.z for p in eye_pts) / len(eye_pts)
head_verts = [v for v in vv if v.z > eye_z - 0.25 and abs(v.x) < 0.13]
chin_z = min(v.z for v in head_verts)

rng = np.random.default_rng(23)
strands = []
for mi, poly in pp:
    if mi != skin_idx or len(poly) < 3:
        continue
    pts = [vv[i] for i in poly]
    c = sum(pts, Vector()) / len(pts)
    if c.y > -0.025 or abs(c.x) > 0.085:
        continue
    if c.z > mouth_c.z + 0.05 or c.z < chin_z + 0.002:
        continue
    if (c - mouth_c).length < 0.030:
        continue
    n = (pts[1] - pts[0]).cross(pts[2] - pts[0])
    if n.length < 1e-9:
        continue
    n.normalize()
    if n.y > -0.05:
        continue
    count = 26
    for _ in range(count):
        a, b = rng.random(), rng.random()
        if a + b > 1:
            a, b = 1 - a, 1 - b
        p = pts[0] + (pts[1] - pts[0]) * a + (pts[2] - pts[0]) * b
        jitter = Vector((rng.normal(0, 0.0032), 0, rng.normal(0, 0.0032)))
        length = 0.0011 + rng.random() * 0.0009
        d = (n * 0.6 + Vector((0, 0, -0.8))).normalized()
        p0 = p + n * 0.0002 + jitter
        p1 = p0 + d * (length * 0.55)
        p2 = p0 + d * length
        strands.append(np.array([[*p0], [*p1], [*p2]]))

beard = C.ribbons_from_strands("InvOne_Beard", strands, 0.0010, taper=0.75,
                               head_center=(0, 0, eye_z))
transfer_weights(body, beard)
beard.data.materials.clear()
beard.data.materials.append(bpy.data.materials["VP_Beard"])
C.log("beard rebuilt", len(strands), round(time.time() - t0, 1))

# ------------------------------------------------------------------ hair: tuck flyaways
hair = bpy.data.objects["InvOne_Hair"]
top = max(v.co.z for v in hair.data.vertices)
for v in hair.data.vertices:
    # pull extreme tips down/in slightly so the silhouette reads as combed hair
    if v.co.z > top - 0.012:
        v.co.z -= 0.004
hair.data.update()
C.log("hair tuned", round(time.time() - t0, 1))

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


shoot("stageE_front", 0, 3.4, 0.9)
shoot("stageE_threequarter", 35, 3.3, 0.9)
shoot("stageE_face", 12, 0.75, 1.62, (760, 860), 85)
shoot("stageE_feet", 25, 1.2, 0.22, (760, 760), 70)

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "blender", "charmorph", "stageE.blend"))
C.log("saved stageE", round(time.time() - t0, 1))
