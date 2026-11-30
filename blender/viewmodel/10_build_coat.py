"""Build the winter-coat sleeves and fingernails for the viewmodel.

One continuous shell per arm: shoulder -> upper arm -> elbow -> forearm ->
ribbed cuff -> inward-folded lip. Radii follow a real arm plus 12-18 mm of wool.
Weights are analytic along the chain so the elbow bends without collapsing.
"""
import bpy, bmesh, os, sys, math, json
from mathutils import Vector, Matrix, noise, kdtree
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vm_lib as V
import vm_rig as R

bpy.ops.wm.open_mainfile(filepath=os.path.join(V.VM_DIR, "03_hands.blend"))
arm = bpy.data.objects["VP_Arms_Rig"]
hand_l = bpy.data.objects["Hand_L"]
hand_r = bpy.data.objects["Hand_R"]


def bone_point(name):
    return arm.data.bones[name].head_local.copy()


def smoothstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a + 1e-9)))
    return t * t * (3 - 2 * t)


def gauss(x, mu, sigma):
    return math.exp(-((x - mu) ** 2) / (2 * sigma * sigma))


def catmull(points, n):
    pts = [points[0]] + list(points) + [points[-1]]
    out = []
    segs = len(points) - 1
    for i in range(n):
        u = i / (n - 1) * segs
        seg = min(int(u), segs - 1)
        t = u - seg
        p0, p1, p2, p3 = pts[seg], pts[seg + 1], pts[seg + 2], pts[seg + 3]
        t2, t3 = t * t, t * t * t
        out.append(0.5 * ((2 * p1) + (-p0 + p2) * t +
                          (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
                          (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    return out


def frames(centers):
    tangents = []
    for i, c in enumerate(centers):
        if i == 0:
            t = centers[1] - c
        elif i == len(centers) - 1:
            t = c - centers[-2]
        else:
            t = centers[i + 1] - centers[i - 1]
        tangents.append(t.normalized())
    up = Vector((0, 0, 1))
    ref = up.cross(tangents[0])
    if ref.length < 1e-4:
        ref = Vector((1, 0, 0)).cross(tangents[0])
    ref.normalize()
    normals = [ref]
    for i in range(1, len(tangents)):
        prev, cur = tangents[i - 1], tangents[i]
        axis = prev.cross(cur)
        if axis.length < 1e-8:
            normals.append(normals[-1])
            continue
        rot = Matrix.Rotation(prev.angle(cur), 3, axis.normalized())
        n = rot @ normals[-1]
        n = (n - cur * n.dot(cur)).normalized()
        normals.append(n)
    binormals = [t.cross(n).normalized() for t, n in zip(tangents, normals)]
    return tangents, normals, binormals


def radius_at(u):
    """Coat outer radius in metres along the sleeve (u 0 = shoulder)."""
    r = 0.055                                    # fitted heavyweight coat shoulder
    r -= 0.008 * smoothstep(0.06, 0.34, u)       # taper toward the elbow
    r += 0.003 * gauss(u, 0.47, 0.075)           # restrained elbow compression
    r -= 0.003 * smoothstep(0.50, 0.88, u)       # forearm taper
    r += 0.006 * smoothstep(0.90, 0.995, u)      # knit cuff opening over the wrist
    return r


def build_sleeve(name, side, rings=110, segs=64):
    s = "_l" if side == "L" else "_r"
    shoulder = bone_point("upperarm" + s)
    elbow = bone_point("lowerarm" + s)
    wrist = bone_point("hand" + s)
    start = shoulder.lerp(bone_point("clavicle" + s), 0.62)
    forearm_dir = (wrist - elbow).normalized()
    end = wrist - forearm_dir * 0.016

    centers = catmull([start, shoulder, elbow, end], rings)
    tangents, normals, binormals = frames(centers)

    # Arc-length parameter for weights.
    arc = [0.0]
    for i in range(rings - 1):
        arc.append(arc[-1] + (centers[i + 1] - centers[i]).length)
    total = arc[-1]

    verts, faces, uvs = [], [], []
    uv_faces = []
    knit_flags = []
    for i in range(rings):
        u = i / (rings - 1)
        r_base = radius_at(u)
        c = centers[i]
        n, b = normals[i], binormals[i]
        for j in range(segs):
            ang = j / segs * math.tau
            radial = n * math.cos(ang) + b * math.sin(ang) * 0.94
            p = c + radial * r_base
            lump = (noise.noise(p * 7.0) * 0.0040 + noise.noise(p * 17.0) * 0.0014)                 * (1.0 - smoothstep(0.78, 0.93, u))
            # Compression folds, strongest through the elbow and above the cuff.
            fold = 0.0
            if 0.24 < u < 0.74:
                phase = noise.noise(c * 5.0) * 3.0
                fold += math.sin(ang * 3.0 + u * 5.5 + phase) * 0.0048 * gauss(u, 0.52, 0.24)
                fold += math.sin(ang * 6.0 - u * 3.0 + phase * 0.7) * 0.0022 * gauss(u, 0.45, 0.18)
            # Raised seam down the outside of the sleeve.
            d = abs((ang - 0.15 + math.pi) % math.tau - math.pi)
            seam = 0.0022 * math.exp(-(d / 0.10) ** 2) if d < 0.5 else 0.0
            # Knit ribbing on the cuff.
            rib = 0.0010 * math.sin(ang * 28.0) * smoothstep(0.895, 0.915, u) * (1 - smoothstep(0.985, 1.0, u))
            r = r_base + lump + fold + seam + rib
            verts.append(tuple(c + radial * r))
            uvs.append((u * 3.0, j / segs))

    for i in range(rings - 1):
        for j in range(segs):
            a = i * segs + j
            b2 = i * segs + (j + 1) % segs
            c2 = (i + 1) * segs + (j + 1) % segs
            d = (i + 1) * segs + j
            faces.append((a, b2, c2, d))
            uv_faces.append((a, b2, c2, d))
            knit_flags.append(1.0 if i >= (rings - 1) * 0.90 else 0.0)

    base_index = len(verts)

    # Shoulder cap: a small fan closes the top so the interior is never visible.
    cap_index = len(verts)
    cap_center = centers[0] + tangents[0] * 0.02
    verts.append(tuple(cap_center))
    uvs.append((0.0, 0.0))
    for j in range(segs):
        faces.append((j, cap_index, (j + 1) % segs))
        uv_faces.append((j, cap_index, (j + 1) % segs))
        knit_flags.append(0.0)

    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.validate()
    uv_layer = mesh.uv_layers.new(name="UVMap")
    for poly, face in zip(mesh.polygons, uv_faces):
        for li, vi in zip(poly.loop_indices, face):
            uv_layer.data[li].uv = uvs[vi]
    for poly in mesh.polygons:
        poly.use_smooth = True
    attr = mesh.attributes.new("knit", "FLOAT", "FACE")
    for i, val in enumerate(knit_flags):
        attr.data[i].value = val

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)

    # Analytic skin weights along the chain.
    groups = {n: obj.vertex_groups.new(name=n) for n in
              ("clavicle" + s, "upperarm" + s, "lowerarm" + s)}
    for i in range(rings):
        u = arc[i] / total
        w_clav = 1.0 - smoothstep(0.02, 0.16, u)
        w_up = smoothstep(0.02, 0.16, u) * (1.0 - smoothstep(0.44, 0.60, u))
        w_low = smoothstep(0.44, 0.60, u)
        for j in range(segs):
            vi = i * segs + j
            groups["clavicle" + s].add([vi], w_clav, "REPLACE")
            groups["upperarm" + s].add([vi], w_up, "REPLACE")
            groups["lowerarm" + s].add([vi], w_low, "REPLACE")


    obj["mouth_radius"] = radius_at(1.0)
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm
    obj.parent = arm
    return obj


def skin_radius_at(hand, center, axis, half=0.004):
    rs = []
    for v in hand.data.vertices:
        d = hand.matrix_world @ v.co - center
        t = d.dot(axis)
        if abs(t) < half:
            rs.append((d - axis * t).length)
    rs.sort()
    return rs[int(len(rs) * 0.99)] if rs else 0.04


def build_cuff(name, side, sleeve, hand, rings=40, segs=168):
    """Ribbed knit cuff along the hand axis, covering the sleeve/hand junction."""
    s = "_l" if side == "L" else "_r"
    wrist = arm.data.bones["hand" + s].head_local.copy()
    # The cuff is perpendicular to the forearm, not to the short wrist bone.
    axis = (wrist - arm.data.bones["lowerarm" + s].head_local).normalized()
    start = wrist - axis * 0.058
    end = wrist - axis * 0.018
    sleeve_mouth = sleeve["mouth_radius"]
    lip_inner = skin_radius_at(hand, end, axis) + 0.0022
    band = max(sleeve_mouth, lip_inner) + 0.0035

    up = Vector((0, 0, 1))
    if abs(up.dot(axis)) > 0.9:
        up = Vector((0, 1, 0))
    n = (up - axis * up.dot(axis)).normalized()
    b = axis.cross(n).normalized()

    def outer(u):
        # 0 at the sleeve mouth, 1 at the hand end.
        return band - 0.0010 * smoothstep(0.2, 0.95, u)

    verts, faces, uvs = [], [], []
    for i in range(rings):
        u = i / (rings - 1)
        c = start.lerp(end, u)
        for j in range(segs):
            a = j / segs * math.tau
            radial = n * math.cos(a) + b * math.sin(a)
            rib = 0.00065 * math.sin(a * 24.0) + 0.00035 * math.sin(a * 9.0 + u * 4.0)
            r = outer(u) + rib
            verts.append(tuple(c + radial * r))
            uvs.append((u * 2.0, j / segs))

    # Rounded inward lip at the hand end, then a short lining tube.
    lip = 3
    for k in range(1, lip + 1):
        t = k / lip
        ang = t * math.pi * 0.6
        rr = outer(1.0) - (outer(1.0) - lip_inner) * (1 - math.cos(ang)) * 0.5
        back = 0.014 * (1 - math.cos(ang)) * 0.5
        c = end - axis * back
        for j in range(segs):
            a = j / segs * math.tau
            radial = n * math.cos(a) + b * math.sin(a)
            verts.append(tuple(c + radial * rr))
            uvs.append((2.0 + t * 0.5, j / segs))

    for i in range(rings - 1):
        for j in range(segs):
            a = i * segs + j
            b2 = i * segs + (j + 1) % segs
            c2 = (i + 1) * segs + (j + 1) % segs
            d = (i + 1) * segs + j
            faces.append((a, b2, c2, d))
            uvs_faces = None
    # Rim bridge and lining.
    rim = (rings - 1) * segs
    for j in range(segs):
        a = rim + j
        b2 = rim + (j + 1) % segs
        c2 = rim + segs + (j + 1) % segs
        d = rim + segs + j
        faces.append((a, d, c2, b2))
    for k in range(lip - 1):
        for j in range(segs):
            a = rim + (k + 1) * segs + j
            b2 = rim + (k + 1) * segs + (j + 1) % segs
            c2 = rim + (k + 2) * segs + (j + 1) % segs
            d = rim + (k + 2) * segs + j
            faces.append((a, b2, c2, d))

    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.validate()
    uv_layer = mesh.uv_layers.new(name="UVMap")
    for poly in mesh.polygons:
        for li in poly.loop_indices:
            uv_layer.data[li].uv = uvs[mesh.loops[li].vertex_index]
    for poly in mesh.polygons:
        poly.use_smooth = True
    attr = mesh.attributes.new("knit", "FLOAT", "FACE")
    for i, val in enumerate(knit_flags):
        attr.data[i].value = val

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    # A wrist cuff rides the forearm: the hand slides inside it. Giving the lip
    # hand influence made it tear away from the wrist when the wrist rotated.
    vg_low = obj.vertex_groups.new(name="lowerarm" + s)
    vg_hand = obj.vertex_groups.new(name="hand" + s)
    for v in mesh.vertices:
        along = (v.co - start).dot(axis) / (end - start).length
        w_hand = 0.30 * smoothstep(0.80, 1.0, along)
        vg_hand.add([v.index], w_hand, "REPLACE")
        vg_low.add([v.index], 1.0 - w_hand, "REPLACE")
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm
    obj.parent = arm
    return obj


def build_nails(hand, side):
    """Nail plates lifted from the hand's own dorsal faces.

    Ray-casting onto this rig produced stray plates (bone tails overshoot the
    fingertips and rays reached neighbouring fingers), so the nails reuse the
    hand's topology instead: every face on the dorsal side of a distal phalanx
    is duplicated and pushed out by a fraction of a millimetre. The plates then
    follow the finger exactly, whatever the pose.
    """
    s = "_l" if side == "L" else "_r"
    _finger_dir, palm_normal = R.palm_frame(arm, side)
    bones = [arm.data.bones[b.name] for b in arm.data.bones
             if b.name.endswith("_03" + s)
             and b.name.split("_")[0] in ("index", "middle", "ring", "pinky", "thumb")]
    hand_mw = hand.matrix_world

    # Which side of the finger is the bulbous finger pad? The pad is the palm
    # side, so the nail bed is the opposite side. Deciding this from the surface
    # itself avoids depending on bone rolls, which are inconsistent in this rig.
    pad_plus = pad_minus = 0.0
    for poly in hand.data.polygons:
        c = sum((hand_mw @ hand.data.vertices[vi].co for vi in poly.vertices), Vector()) / len(poly.vertices)
        for bone in bones:
            base = arm.matrix_world @ bone.head_local
            tip = arm.matrix_world @ bone.tail_local
            axis = (tip - base).normalized()
            d = c - base
            radial = d - axis * d.dot(axis)
            if radial.length > 0.016 or not (0.2 < d.dot(axis) / max(min((tip - base).length, 0.024), 1e-4) < 1.05):
                continue
            signed = radial.dot(palm_normal)
            if signed > 0:
                pad_plus = max(pad_plus, radial.length)
            else:
                pad_minus = max(pad_minus, radial.length)
    pad_sign = 1.0 if pad_plus > pad_minus else -1.0
    dorsal_g = -palm_normal * pad_sign
    V.log("nail side", side, round(pad_plus, 4), round(pad_minus, 4))

    hand_mw = hand.matrix_world
    nrm_m = hand_mw.to_3x3()
    verts, faces, owner = [], [], {}
    for poly in hand.data.polygons:
        cos = [hand_mw @ hand.data.vertices[vi].co for vi in poly.vertices]
        c = sum(cos, Vector()) / len(cos)
        placed = False
        for bone in bones:
            base = arm.matrix_world @ bone.head_local
            tip = arm.matrix_world @ bone.tail_local
            axis = (tip - base).normalized()
            d = (c - base)
            radial = d - axis * d.dot(axis)
            length = min((tip - base).length, 0.024)
            if not (0.28 < d.dot(axis) / max(length, 1e-4) < 0.90):
                continue
            if radial.length < 1e-6 or radial.length > 0.013:
                continue
            dors = dorsal_g - axis * dorsal_g.dot(axis)
            if radial.normalized().dot(dors.normalized()) < 0.45:
                continue
            placed = True
            break
        if not placed:
            continue
        out = nrm_m @ poly.normal
        idx = []
        for vi, co in zip(poly.vertices, cos):
            key = (vi,)
            if key not in owner:
                owner[key] = len(verts)
                verts.append(tuple(co + out * 0.00035))
            idx.append(owner[key])
        if len(set(idx)) >= 3:
            faces.append(tuple(idx))

    mesh = bpy.data.meshes.new("Nails" + s.upper())
    mesh.from_pydata(verts, [], faces)
    mesh.validate()
    for poly in mesh.polygons:
        poly.use_smooth = True
    obj = bpy.data.objects.new("Nails" + s.upper(), mesh)
    bpy.context.scene.collection.objects.link(obj)

    src = [k[0] for k in owner]
    groups = {}
    for vi, newi in zip(src, range(len(src))):
        for g in hand.data.vertices[vi].groups:
            if g.group not in groups:
                groups[g.group] = obj.vertex_groups.new(name=hand.vertex_groups[g.group].name)
            groups[g.group].add([newi], g.weight, "REPLACE")

    amod = obj.modifiers.new("Armature", "ARMATURE")
    amod.object = arm
    obj.parent = arm
    return obj


sleeve_l = build_sleeve("CoatSleeve_L", "L")
sleeve_r = build_sleeve("CoatSleeve_R", "R")
# The knit cuff is part of the sleeve mesh (see the "knit" face attribute).
# Nail plates are disabled: every placement attempt on this source mesh produced
# stray fragments on the finger flanks (the MetaHuman skin has no nail geometry and
# its bone rolls give no reliable dorsal reference). The fingers keep their natural
# tips; see the deliverable notes for this known limitation.
nail_l = nail_r = None

report = {
    "sleeves": {o.name: V.mesh_stats(o) for o in (sleeve_l, sleeve_r)},
}
V.save_json(os.path.join(V.VM_DIR, "10_geometry.json"), report)
V.log(json.dumps(report))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(V.VM_DIR, "10_asset.blend"))
