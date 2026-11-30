"""Stage G: final look pass — eyes open, hair cap, finer stubble, jacket chest, boots."""
import bpy, bmesh, sys, os, math, time
import numpy as np
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cm_lib as C

t0 = time.time()
bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, "blender", "charmorph", "stageF.blend"))
body = bpy.data.objects["InvOne_Body"]
rig = body.find_armature()
scene = bpy.context.scene
scene.eevee.use_raytracing = True

# ---------------------------------------------------------------- eyes open
sk = body.data.shape_keys
if sk:
    for kb in sk.key_blocks:
        if kb.name.endswith("Eyes_UpperLidOpenness"):
            kb.value = 0.16
        elif kb.name.endswith("Eyes_EyelidsAngle"):
            kb.value = -0.02
        elif kb.name.endswith("Eyes_EyebrowsDroop"):
            kb.value = 0.12
bpy.context.view_layer.update()
C.log("eyes opened", round(time.time() - t0, 1))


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


def shell_from_predicate(name, pred, offset, thickness, smooth_iters=2):
    bm = bmesh.new()
    bm.from_mesh(body.data)
    bm.faces.ensure_lookup_table()
    keep = [f for f in bm.faces if all(pred(v.co) for v in f.verts)]
    faces = [[v.index for v in f.verts] for f in keep]
    bm.free()
    used = sorted({i for poly in faces for i in poly})
    remap = {o: n for n, o in enumerate(used)}
    verts = [body.data.vertices[i].co + body.data.vertices[i].normal * offset for i in used]
    ob = make_object(name, verts, [tuple(remap[i] for i in poly) for poly in faces])
    sol = ob.modifiers.new("Thickness", "SOLIDIFY")
    sol.thickness = thickness
    sol.offset = 0.0
    transfer_weights(body, ob)
    return ob


# ---------------------------------------------------------------- hair cap
cap = shell_from_predicate("InvOne_HairCap",
                           lambda co: co.z > 1.635 or (co.y > 0.02 and co.z > 1.545),
                           0.0035, 0.0015)
cap.data.materials.clear()
cap.data.materials.append(bpy.data.materials["VP_Hair"])
C.log("hair cap", round(time.time() - t0, 1))

# ---------------------------------------------------------------- hair finer
hair = bpy.data.objects["InvOne_Hair"]
# narrow every ribbon toward its centre line (less card-like)
me = hair.data
n = len(me.vertices)
centres = np.empty((n // 2, 3))
co = np.empty(n * 3)
me.vertices.foreach_get("co", co)
co = co.reshape(-1, 3)
for i in range(0, n, 2):
    c = (co[i] + co[i + 1]) * 0.5
    co[i] = c + (co[i] - c) * 0.62
    co[i + 1] = c + (co[i + 1] - c) * 0.62
me.vertices.foreach_set("co", co.reshape(-1))
me.update()
C.log("hair narrowed", round(time.time() - t0, 1))

# ---------------------------------------------------------------- stubble v4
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

rng = np.random.default_rng(41)
strands = []
for mi, poly in pp:
    if mi != skin_idx or len(poly) < 3:
        continue
    pts = [vv[i] for i in poly]
    c = sum(pts, Vector()) / len(pts)
    if c.y > -0.030 or abs(c.x) > 0.076:
        continue
    if c.z > mouth_c.z - 0.006 or c.z < 1.486:
        continue
    if (c - mouth_c).length < 0.031:
        continue
    nn = (pts[1] - pts[0]).cross(pts[2] - pts[0])
    if nn.length < 1e-9:
        continue
    nn.normalize()
    if nn.y > -0.2:
        continue
    for _ in range(30):
        a, b = rng.random(), rng.random()
        if a + b > 1:
            a, b = 1 - a, 1 - b
        p = pts[0] + (pts[1] - pts[0]) * a + (pts[2] - pts[0]) * b
        p += Vector((rng.normal(0, 0.0022), 0, rng.normal(0, 0.0018)))
        length = 0.0022 + rng.random() * 0.0014
        d = (nn * 0.7 + Vector((0, 0, -0.7))).normalized()
        p2 = p + nn * 0.0002 + d * length
        strands.append(np.array([[*p], [*p2]]))

beard = C.ribbons_from_strands("InvOne_Beard", strands, 0.00055, taper=0.35,
                               head_center=(0, 0, eye_z))
transfer_weights(body, beard)
beard.data.materials.clear()
mat_b = bpy.data.materials["VP_Beard"].copy()
mat_b.name = "VP_BeardFine"
mat_b.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.052, 0.035, 0.024, 1)
beard.data.materials.append(mat_b)
C.log("stubble v4", len(strands), round(time.time() - t0, 1))

# ---------------------------------------------------------------- jacket chest + edge
jacket = bpy.data.objects["InvOne_Jacket"]
chest = [v.co.y for v in jacket.data.vertices if 1.22 < v.co.z < 1.42 and v.co.y < -0.02]
if chest:
    plane = float(np.percentile(chest, 35))
    for v in jacket.data.vertices:
        if 1.20 < v.co.z < 1.44 and v.co.y < plane:
            v.co.y = plane - 0.002
jacket.data.update()
C.log("jacket chest flattened", round(time.time() - t0, 1))

# ---------------------------------------------------------------- boots smooth
boots = bpy.data.objects["InvOne_Boots"]
sub = boots.modifiers.new("Subdiv", "SUBSURF")
sub.levels = 1
sub.render_levels = 2
soles = bpy.data.objects["InvOne_Soles"]
s2 = soles.modifiers.new("Subdiv", "SUBSURF")
s2.levels = 1

# ---------------------------------------------------------------- skin tone
for mat_name, props in (("UDIM.Skin", {"Melanin Fraction": 0.2, "Tone": 0.33, "Melanin Blend": 0.22}),):
    mtl = bpy.data.materials.get(mat_name)
    if mtl:
        for node in mtl.node_tree.nodes:
            if node.type == 'GROUP' and node.node_tree.name == "CharMorphSettings":
                for k, val in props.items():
                    if k in node.inputs:
                        node.inputs[k].default_value = val

# ---------------------------------------------------------------- renders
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


shoot("stageG_front", 0, 3.4, 0.9)
shoot("stageG_threequarter", 35, 3.3, 0.9)
shoot("stageG_face", 12, 0.78, 1.62, (760, 860), 85)
shoot("stageG_feet", 25, 1.2, 0.22, (760, 760), 70)

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "blender", "charmorph", "stageG.blend"))
C.log("saved stageG", round(time.time() - t0, 1))
