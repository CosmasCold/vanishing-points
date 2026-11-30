"""Stage C: replace broken boots/belt with lofted, fitted geometry."""
import bpy, bmesh, sys, os, math, time
import numpy as np
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cm_lib as C

t0 = time.time()
bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, "blender", "charmorph", "stageB.blend"))
body = bpy.data.objects["InvOne_Body"]
rig = body.find_armature()

for name in ("InvOne_Boots", "InvOne_Soles", "InvOne_Belt", "InvOne_Buckle"):
    ob = bpy.data.objects.get(name)
    if ob:
        bpy.data.objects.remove(ob, do_unlink=True)


def transfer_weights(src, dst, k=6):
    from mathutils.kdtree import KDTree
    kd = KDTree(len(src.data.vertices))
    for i, v in enumerate(src.data.vertices):
        kd.insert(v.co, i)
    kd.balance()
    arm = src.find_armature()
    groups = {}
    for vg in src.vertex_groups:
        groups[vg.index] = dst.vertex_groups.new(name=vg.name)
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


def bone(name):
    return rig.matrix_world @ rig.data.bones[name].head_local, rig.matrix_world @ rig.data.bones[name].tail_local


def ring(center, tangent, rh, rv, seg=20):
    t = tangent.normalized()
    up = Vector((0, 0, 1))
    side = t.cross(up)
    if side.length < 1e-6:
        side = Vector((1, 0, 0))
    side.normalize()
    vert = side.cross(t).normalized()
    return [center + side * math.cos(2 * math.pi * i / seg) * rh
            + vert * math.sin(2 * math.pi * i / seg) * rv for i in range(seg)]


def superellipse(cx, cy, rx, ry, n=28, power=3.2):
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n
        ca, sa = math.cos(a), math.sin(a)
        x = math.copysign(abs(ca) ** (2.0 / power), ca) * rx
        y = math.copysign(abs(sa) ** (2.0 / power), sa) * ry
        pts.append((cx + x, cy + y))
    return pts


def build_boot(foot_name, leg_name, toe_name):
    ankle_h, _ = bone(foot_name)
    side = 1.0 if ankle_h.x > 0 else -1.0
    foot = [v.co for v in body.data.vertices if v.co.z < 0.075 and v.co.x * side > 0.01]
    xs = [p.x for p in foot]
    ys = [p.y for p in foot]
    x0, x1 = min(xs) - 0.006, max(xs) + 0.006
    y0, y1 = min(ys) - 0.012, max(ys) + 0.010
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    rx, ry = (x1 - x0) / 2, (y1 - y0) / 2

    n = 28
    verts, faces = [], []
    # ---- foot shell: footprint at the sole, slightly tapered at the instep
    bottom = superellipse(cx, cy, rx, ry, n)
    top = superellipse(cx, cy - 0.004, rx * 0.94, ry * 0.965, n)
    base = 0
    for (x, y) in bottom:
        verts.append((x, y, 0.012))
    for (x, y) in top:
        verts.append((x, y, 0.088))
    for i in range(n):
        j = (i + 1) % n
        faces.append((base + i, base + j, base + n + j, base + n + i))
    faces.append(tuple(range(n - 1, -1, -1)))
    faces.append(tuple(range(n, 2 * n)))

    # ---- shaft: tapered calf tube
    cx2, cy2 = ankle_h.x, ankle_h.y + 0.004
    rings = [(0.095, 0.084), (0.055, 0.078), (0.16, 0.072), (0.30, 0.076)]
    seg = 24
    start = len(verts)
    for z, r in rings:
        for i in range(seg):
            a = 2 * math.pi * i / seg
            verts.append((cx2 + math.cos(a) * r, cy2 + math.sin(a) * r * 0.92, z))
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
    bev.width = 0.012
    bev.segments = 3
    bev.limit_method = 'ANGLE'

    # ---- sole slab under the foot
    v = []
    for z in (0.0, 0.016):
        for (x, y) in superellipse(cx, cy, rx + 0.004, ry + 0.004, n):
            v.append((x, y, z))
    f = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))]
    for i in range(n):
        j = (i + 1) % n
        f.append((i, j, n + j, n + i))
    sole = make_object("InvOne_Soles", v, f)
    sb = sole.modifiers.new("Bevel", "BEVEL")
    sb.width = 0.006
    sb.segments = 2
    return ob, sole


boots_l, sole_l = build_boot("mixamorig:LeftFoot", "mixamorig:LeftLeg", "mixamorig:LeftToeBase")
boots_r, sole_r = build_boot("mixamorig:RightFoot", "mixamorig:RightLeg", "mixamorig:RightToeBase")

bpy.ops.object.select_all(action='DESELECT')
for o in (boots_l, boots_r):
    o.select_set(True)
bpy.context.view_layer.objects.active = boots_l
bpy.ops.object.join()
boots = bpy.context.object
boots.name = "InvOne_Boots"

bpy.ops.object.select_all(action='DESELECT')
for o in (sole_l, sole_r):
    o.select_set(True)
bpy.context.view_layer.objects.active = sole_l
bpy.ops.object.join()
soles = bpy.context.object
soles.name = "InvOne_Soles"

transfer_weights(body, boots)
transfer_weights(body, soles)
C.log("boots rebuilt", round(time.time() - t0, 1))


# ------------------------------------------------------------------ belt
def build_belt(z0=1.015, z1=1.075, thickness=0.005):
    seg = 96
    perim = []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        dx, dy = math.cos(a), math.sin(a)
        rs = []
        for v in body.data.vertices:
            if z0 - 0.02 <= v.co.z <= z1 + 0.02 and abs(v.co.x) < 0.19:
                r = v.co.x * dx + v.co.y * dy
                if r > 0.02:
                    rs.append(r)
        r = float(np.percentile(rs, 92)) if rs else 0.16
        perim.append((dx, dy, r + 0.016))
    verts, faces = [], []
    for z in (z0, z1):
        for dx, dy, r in perim:
            verts.append((dx * r, dy * r, z))
    for i in range(seg):
        j = (i + 1) % seg
        faces.append((i, j, seg + j, seg + i))
    belt = make_object("InvOne_Belt", verts, faces)
    sol = belt.modifiers.new("Thickness", "SOLIDIFY")
    sol.thickness = thickness
    sol.offset = 0.0
    transfer_weights(body, belt)
    return belt, perim


belt, perim = build_belt()

# buckle at the front (-Y)
front = min(perim, key=lambda p: p[1])
rx, ry = front[0] * front[2], front[1] * front[2]
bw, bh, bd = 0.075, 0.052, 0.012
cx, cy, cz = rx * 1.0, ry - bd * 0.5, (1.015 + 1.075) / 2
v = []
for zz in (cz - bh / 2, cz + bh / 2):
    for yy in (cy - bd / 2, cy + bd / 2):
        v += [(cx - bw / 2, yy, zz), (cx + bw / 2, yy, zz)]
f = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]
buckle = make_object("InvOne_Buckle", v, f)
bev = buckle.modifiers.new("Bevel", "BEVEL")
bev.width = 0.004
bev.segments = 2
transfer_weights(body, buckle)
C.log("belt rebuilt", round(time.time() - t0, 1))

# ------------------------------------------------------------------ materials
mat_boot = bpy.data.materials.get("VP_Boots")
mat_belt = bpy.data.materials.get("VP_Belt")
buckle_mat = bpy.data.materials.new("VP_BuckleMetal")
buckle_mat.use_nodes = True
bsdf = buckle_mat.node_tree.nodes["Principled BSDF"]
bsdf.inputs["Base Color"].default_value = (0.22, 0.21, 0.19, 1)
bsdf.inputs["Metallic"].default_value = 0.9
bsdf.inputs["Roughness"].default_value = 0.38

for ob, mat in ((boots, mat_boot), (soles, mat_boot), (belt, mat_belt), (buckle, buckle_mat)):
    ob.data.materials.clear()
    ob.data.materials.append(mat)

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


shoot("stageC_front", 0, 3.4, 0.9)
shoot("stageC_threequarter", 35, 3.3, 0.9)
shoot("stageC_feet", 25, 1.2, 0.22, (760, 760), 70)
shoot("stageC_waist", 20, 1.4, 0.95, (760, 760), 70)

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "blender", "charmorph", "stageC.blend"))
C.log("saved stageC", round(time.time() - t0, 1))
