"""Stage D: jacket (body-derived shell with open front + collar), boot/hair refinements."""
import bpy, bmesh, sys, os, math, time
import numpy as np
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cm_lib as C

t0 = time.time()
bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, "blender", "charmorph", "stageC.blend"))
body = bpy.data.objects["InvOne_Body"]
rig = body.find_armature()
TEX = os.path.join(ROOT, "blender", "charmorph", "tex")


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


# ------------------------------------------------------------------ jacket shell
TORSO = ("Spine", "Shoulder", "Arm", "ForeArm", "Neck")
EXCLUDE = ("Hand", "Head", "Thumb", "Index", "Middle", "Ring", "Pinky")

bpy.ops.object.mode_set(mode='OBJECT')
selected = []
for v in body.data.vertices:
    if v.co.z < 0.94 or v.co.z > 1.685:
        continue
    if weight_of(v, EXCLUDE) > 0.25:
        continue
    if weight_of(v, TORSO) < 0.35:
        continue
    selected.append(v.index)
sel = set(selected)
C.log("jacket verts", len(sel))

faces = []
for p in body.data.polygons:
    if all(i in sel for i in p.vertices):
        faces.append((p.material_index, list(p.vertices)))
C.log("jacket faces", len(faces))

used = sorted({i for _m, poly in faces for i in poly})
remap = {o: n for n, o in enumerate(used)}
verts = [body.data.vertices[i].co.copy() for i in used]
normals = [body.data.vertices[i].normal.copy() for i in used]
# smooth normals a bit so the shell doesn't inherit skin creases
for _ in range(3):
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
    lift = 0.026
    if co.z > 1.5:
        lift += (co.z - 1.5) * 0.12
    verts[i] = co + normals[i] * lift

# keep quads whose centre is not on the front opening
keep_faces = []
for _m, poly in faces:
    pts = [verts[remap[i]] for i in poly]
    c = sum(pts, Vector()) / len(pts)
    if c.y < -0.02 and abs(c.x) < 0.016 and c.z < 1.56:
        continue
    keep_faces.append(tuple(remap[i] for i in poly))

jacket = make_object("InvOne_Jacket", verts, keep_faces)
sol = jacket.modifiers.new("Thickness", "SOLIDIFY")
sol.thickness = 0.008
sol.offset = 0.0
sol.use_rim = True
bev = jacket.modifiers.new("Bevel", "BEVEL")
bev.width = 0.004
bev.segments = 2
bev.limit_method = 'ANGLE'
for p in jacket.data.polygons:
    p.use_smooth = True
transfer_weights(body, jacket)
C.log("jacket built", round(time.time() - t0, 1))

# ------------------------------------------------------------------ collar
def build_collar():
    zc = 1.545
    pts = []
    seg = 64
    for i in range(seg):
        a = 2 * math.pi * i / seg
        dx, dy = math.cos(a), math.sin(a)
        best = 0.0
        for v in body.data.vertices:
            if abs(v.co.z - zc) < 0.035 and abs(v.co.x) < 0.16:
                r = v.co.x * dx + v.co.y * dy
                if r > best:
                    best = r
        pts.append((dx, dy, best))
    verts, faces = [], []
    for k, (z, scale) in enumerate(((1.535, 1.0), (1.60, 1.06))):
        for dx, dy, r in pts:
            rr = r + 0.022 * scale
            verts.append((dx * rr, dy * rr, z))
    for i in range(seg):
        j = (i + 1) % seg
        faces.append((i, j, seg + j, seg + i))
    ob = make_object("InvOne_Collar", verts, faces)
    s = ob.modifiers.new("Thickness", "SOLIDIFY")
    s.thickness = 0.005
    s.offset = 0.0
    transfer_weights(body, ob)
    return ob


collar = build_collar()
C.log("collar built", round(time.time() - t0, 1))

# ------------------------------------------------------------------ boot shape fix
for ob in ("InvOne_Boots",):
    o = bpy.data.objects.get(ob)
    if not o:
        continue
    for v in o.data.vertices:
        if v.co.y > 0.02 and v.co.z < 0.10:
            v.co.z = min(0.125, v.co.z + (v.co.y - 0.02) * 0.35)
    o.data.update()
C.log("boot tweak", round(time.time() - t0, 1))

# ------------------------------------------------------------------ materials
leather = bpy.data.images.get("NormalLeather")
if leather is None:
    leather = C.normal_image_from_array(C.procedural_normal("leather", "leather", 512, 0.9),
                                        "NormalLeather", os.path.join(TEX, "normal_leather.png"))
weave = bpy.data.images.get("NormalShirt")
mat_jacket = C.make_pbr("VP_Jacket", (0.032, 0.031, 0.029, 1), 0.82, sheen=0.35,
                        normal_tex=weave, normal_strength=0.5)
bpy.data.objects["InvOne_Jacket"].data.materials.clear()
bpy.data.objects["InvOne_Jacket"].data.materials.append(mat_jacket)
bpy.data.objects["InvOne_Collar"].data.materials.clear()
bpy.data.objects["InvOne_Collar"].data.materials.append(mat_jacket)

boot_mat = bpy.data.materials.get("VP_Boots")
boot_mat.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.66
boot_mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.035, 0.024, 0.018, 1)

hair_mat = bpy.data.materials.get("VP_Hair")
if hair_mat:
    b = hair_mat.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.016, 0.010, 0.007, 1)
    b.inputs["Roughness"].default_value = 0.62
    if "Sheen Weight" in b.inputs:
        b.inputs["Sheen Weight"].default_value = 0.15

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


shoot("stageD_front", 0, 3.4, 0.9)
shoot("stageD_threequarter", 35, 3.3, 0.9)
shoot("stageD_side", 90, 3.3, 0.9)
shoot("stageD_face", 12, 0.75, 1.62, (760, 860), 85)
shoot("stageD_feet", 25, 1.2, 0.22, (760, 760), 70)

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "blender", "charmorph", "stageD.blend"))
C.log("saved stageD", round(time.time() - t0, 1))
