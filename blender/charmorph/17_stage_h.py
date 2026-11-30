"""Stage H: hair cap fixed, jacket rebuilt without holes, chest flattened."""
import bpy, bmesh, sys, os, math, time
import numpy as np
from mathutils import Vector
from mathutils.kdtree import KDTree

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cm_lib as C

t0 = time.time()
bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, "blender", "charmorph", "stageG.blend"))
body = bpy.data.objects["InvOne_Body"]
scene = bpy.context.scene
scene.eevee.use_raytracing = True


def transfer_weights(src, dst, k=6):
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


def weight_of_vertex(v):
    total, bad = 0.0, 0.0
    for g in v.groups:
        name = body.vertex_groups[g.group].name
        if any(n in name for n in ("Hand", "Head", "Thumb", "Index", "Middle", "Ring", "Pinky", "Neck")):
            bad += g.weight
        if any(n in name for n in ("Spine", "Shoulder", "Arm", "ForeArm")):
            total += g.weight
    return total, bad


# ------------------------------------------------------------------ hair cap v2
cap = bpy.data.objects.get("InvOne_HairCap")
if cap:
    bpy.data.objects.remove(cap, do_unlink=True)

bm = bmesh.new()
bm.from_mesh(body.data)
bm.faces.ensure_lookup_table()
cap_faces = []
for f in bm.faces:
    pts = [v.co for v in f.verts]
    if all((p.z > 1.688) or (p.y > -0.018 and p.z > 1.578) for p in pts):
        cap_faces.append([v.index for v in f.verts])
bm.free()
used = sorted({i for poly in cap_faces for i in poly})
remap = {o: n for n, o in enumerate(used)}
cap_verts = [body.data.vertices[i].co + body.data.vertices[i].normal * 0.004 for i in used]
cap = make_object("InvOne_HairCap", cap_verts, [tuple(remap[i] for i in poly) for poly in cap_faces])
sol = cap.modifiers.new("Thickness", "SOLIDIFY")
sol.thickness = 0.002
sol.offset = 0.0
transfer_weights(body, cap)
cap.data.materials.clear()
cap.data.materials.append(bpy.data.materials["VP_Hair"])
C.log("hair cap v2", len(cap_faces), round(time.time() - t0, 1))

# ------------------------------------------------------------------ jacket v4
old = bpy.data.objects.get("InvOne_Jacket")
if old:
    bpy.data.objects.remove(old, do_unlink=True)

kd = KDTree(len(body.data.vertices))
for i, v in enumerate(body.data.vertices):
    kd.insert(v.co, i)
kd.balance()

faces = []
for p in body.data.polygons:
    c = p.center
    if c.z < 0.95 or c.z > 1.56:
        continue
    _co, idx, _dist = kd.find(c)
    total, bad = weight_of_vertex(body.data.vertices[idx])
    if bad > 0.2 or total < 0.3:
        continue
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
    lift = 0.026
    if co.z > 1.48:
        lift += (co.z - 1.48) * 0.25
    verts[i] = co + normals[i] * lift

keep = []
for poly in faces:
    pts = [verts[remap[i]] for i in poly]
    c = sum(pts, Vector()) / len(pts)
    if c.y < -0.02 and abs(c.x) < 0.015 and c.z < 1.34:
        continue
    keep.append(tuple(remap[i] for i in poly))

jacket = make_object("InvOne_Jacket", verts, keep)

# flatten the pectoral protrusions against the sternum plane
stern = [v.co.y for v in jacket.data.vertices
         if abs(v.co.x) < 0.03 and 1.22 < v.co.z < 1.42 and v.co.y < -0.02]
plane = float(np.median(stern)) if stern else -0.075
for v in jacket.data.vertices:
    if 1.20 < v.co.z < 1.44 and abs(v.co.x) < 0.14 and v.co.y < plane - 0.001:
        v.co.y = plane - 0.001
jacket.data.update()

bm = bmesh.new()
bm.from_mesh(jacket.data)
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:],
                       plane_co=(0, 0, 1.462), plane_no=(0, 0, 1), clear_outer=True)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(jacket.data)
bm.free()
jacket.data.update()

sol = jacket.modifiers.new("Thickness", "SOLIDIFY")
sol.thickness = 0.008
sol.offset = 0.0
lm = jacket.modifiers.new("Relax", "LAPLACIANSMOOTH")
lm.lambda_factor = 0.4
lm.iterations = 6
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
C.log("jacket v4", len(jacket.data.vertices), round(time.time() - t0, 1))

# ------------------------------------------------------------------ renders
cam = bpy.data.objects["Cam"]


def shoot(name, angle, dist, target_z, res=(760, 1040), lens=60):
    scene.render.resolution_x, scene.render.resolution_y = res
    cam.data.lens = lens
    a = math.radians(angle)
    cam.location = (math.sin(a) * dist, -math.cos(a) * dist, target_z + 0.05)
    cam.rotation_euler = (Vector((0, 0, target_z)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = os.path.join(ROOT, "blender", "charmorph", "renders", name + ".png")
    bpy.ops.render.render(write_still=True)
    C.log("render", name, round(time.time() - t0, 1))


shoot("stageH_front", 0, 3.4, 0.9)
shoot("stageH_threequarter", 35, 3.3, 0.9)
shoot("stageH_face", 12, 0.78, 1.62, (760, 860), 85)

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "blender", "charmorph", "stageH.blend"))
C.log("saved stageH", round(time.time() - t0, 1))
