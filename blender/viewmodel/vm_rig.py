"""Pose helpers for the Vanishing Points first-person viewmodel.

Authoring happens in camera space: origin at the eye, -Z forward, +Y up, +X
right, metres. A non-deforming `root` bone carries the rigid placement of the
armature so the object transform stays identity for export.
"""
import math
import bpy
from mathutils import Vector, Matrix, Quaternion

# rig space (Z up, character faces -Y) -> camera space (Y up, forward -Z)
RIG_TO_CAM = Matrix((
    (-1.0, 0.0, 0.0),
    (0.0, 0.0, 1.0),
    (0.0, 1.0, 0.0),
))
# where the character's LEFT shoulder must sit in camera space, metres
LEFT_SHOULDER_CAM = Vector((-0.203, -0.26, 0.04))
REST_LEFT_SHOULDER = Vector((0.203, 0.024, 1.550))
PLACEMENT = Matrix.Translation(
    LEFT_SHOULDER_CAM - RIG_TO_CAM @ REST_LEFT_SHOULDER
) @ RIG_TO_CAM.to_4x4()


def ensure_root(arm):
    if "root" in arm.data.bones:
        return
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm.data.edit_bones.new("root")
    eb.head = (0, 0, 0)
    eb.tail = (0, 0, 0.22)
    eb.use_deform = False
    for side in ("_l", "_r"):
        clav = arm.data.edit_bones.get("clavicle" + side)
        if clav and clav.parent is None:
            clav.parent = eb
            clav.use_connect = False
    bpy.ops.object.mode_set(mode="OBJECT")


def place_root(arm):
    """Put the armature in viewmodel space via the root bone.

    Pose transforms compose with each bone's rest matrix, so the target world
    placement is multiplied by the root's own rest matrix.
    """
    pb = arm.pose.bones["root"]
    pb.matrix = PLACEMENT @ pb.bone.matrix_local
    bpy.context.view_layer.update()


def clear_pose(arm):
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()


def aim(arm, name, direction, roll_ref=(0, 0, 1)):
    """Point a bone's Y axis along `direction` (camera space), keeping roll."""
    pb = arm.pose.bones[name]
    y = Vector(direction).normalized()
    ref = Vector(roll_ref)
    if abs(y.dot(ref)) > 0.97:
        ref = Vector((0, 1, 0))
    z = (ref - y * ref.dot(y)).normalized()
    x = y.cross(z).normalized()
    z = x.cross(y).normalized()
    m = Matrix((x, y, z)).transposed().to_4x4()
    m.translation = pb.head
    pb.matrix = m
    bpy.context.view_layer.update()


def _rotate_bone_towards(pb, current, desired):
    """Rotate a pose bone about its head so `current` maps onto `desired`."""
    q = Vector(current).normalized().rotation_difference(Vector(desired).normalized())
    m = pb.matrix.copy()
    head = m.translation.copy()
    pb.matrix = Matrix.Translation(head) @ q.to_matrix().to_4x4() @ Matrix.Translation(-head) @ m
    bpy.context.view_layer.update()


def solve_arm(arm, side, wrist, pole=(0, -1, -0.4)):
    """Place the wrist at `wrist` (camera space).

    MetaHuman bones have gaps between a bone's tail and its child's head, so the
    limb is solved on its real joint offsets (shoulder->elbow, elbow->wrist)
    rather than bone tails.
    """
    s = "_l" if side == "L" else "_r"
    up = arm.pose.bones["upperarm" + s]
    low = arm.pose.bones["lowerarm" + s]
    hand = arm.pose.bones["hand" + s]

    shoulder = up.head.copy()
    a_vec = low.head - shoulder
    b_vec = hand.head - low.head
    a_len, b_len = a_vec.length, b_vec.length

    d = Vector(wrist) - shoulder
    dist = min(max(d.length, abs(a_len - b_len) + 0.01), (a_len + b_len) * 0.998)
    dn = d.normalized()

    cos_a = (a_len * a_len + dist * dist - b_len * b_len) / (2 * a_len * dist)
    ang = math.acos(max(-1.0, min(1.0, cos_a)))

    p = Vector(pole)
    p = p - dn * p.dot(dn)
    if p.length < 1e-5:
        p = Vector((0, -1, 0)) - dn * dn.dot(Vector((0, -1, 0)))
    p.normalize()
    elbow = shoulder + dn * (a_len * math.cos(ang)) + p * (a_len * math.sin(ang))

    _rotate_bone_towards(up, low.head - up.head, elbow - up.head)
    _rotate_bone_towards(low, hand.head - low.head, (shoulder + dn * dist) - low.head)
    return hand.head.copy()


FINGERS = {
    "index": ("index_01", "index_02", "index_03"),
    "middle": ("middle_01", "middle_02", "middle_03"),
    "ring": ("ring_01", "ring_02", "ring_03"),
    "pinky": ("pinky_01", "pinky_02", "pinky_03"),
    "thumb": ("thumb_01", "thumb_02", "thumb_03"),
}


def palm_frame(arm, side):
    """Return (finger direction, palm-facing normal) from the posed hand."""
    s = "_l" if side == "L" else "_r"
    wrist = arm.pose.bones["hand" + s].head.copy()
    tip = arm.pose.bones["middle_03" + s].tail.copy()
    thumb = arm.pose.bones["thumb_01" + s].head.copy()
    pinky = arm.pose.bones["pinky_01" + s].head.copy()
    finger = (tip - wrist).normalized()
    across = (thumb - pinky)
    across = (across - finger * across.dot(finger)).normalized()
    palm = finger.cross(across).normalized()
    return finger, palm


def curl(arm, side, amounts):
    """Curl fingers toward the palm by rotating about a geometric hinge axis.

    The imported phalanx bones have inconsistent local rolls, so local-axis
    rotation extends some fingers. The hinge is derived from the palm frame.
    """
    s = "_l" if side == "L" else "_r"
    finger_dir, palm = palm_frame(arm, side)
    axis = finger_dir.cross(palm).normalized()

    for finger, joints in FINGERS.items():
        vals = amounts.get(finger)
        if vals is None:
            continue
        for bone_base, deg in zip(joints, vals):
            pb = arm.pose.bones.get(bone_base + s)
            if not pb or not deg:
                continue
            head = pb.head.copy()
            q = Quaternion(axis, math.radians(deg))
            pb.matrix = (Matrix.Translation(head) @ q.to_matrix().to_4x4()
                         @ Matrix.Translation(-head) @ pb.matrix)
            bpy.context.view_layer.update()


def add_grip_bones(arm):
    """Non-deforming sockets at each palm centre for props."""
    if "prop_grip_L" in arm.data.bones:
        return
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm.data.edit_bones
    for side in ("_l", "_r"):
        hand = eb.get("hand" + side)
        if not hand:
            continue
        thumb = eb.get("thumb_01" + side)
        pinky = eb.get("pinky_01" + side)
        middle = eb.get("middle_03" + side)
        if not (thumb and pinky and middle):
            continue
        centre = (thumb.head + pinky.head) * 0.5
        g = eb.new("prop_grip" + side.upper())
        g.head = centre
        g.tail = centre + (middle.tail - hand.head).normalized() * 0.06
        g.parent = hand
        g.use_connect = False
        g.use_deform = False
    bpy.ops.object.mode_set(mode="OBJECT")


def hand_pose(arm, side, finger_dir, thumb_side=(0, 0, 0), roll_deg=0.0):
    """Orient the hand using its real geometry (fingertip and thumb side)."""
    s = "_l" if side == "L" else "_r"
    hand = arm.pose.bones["hand" + s]
    wrist = hand.head.copy()
    tip_bone = arm.pose.bones["middle_03" + s]
    thumb_bone = arm.pose.bones["thumb_01" + s]
    pinky_bone = arm.pose.bones["pinky_01" + s]

    v = tip_bone.tail - wrist
    q = v.normalized().rotation_difference(Vector(finger_dir).normalized())
    m = hand.matrix.copy()
    hand.matrix = Matrix.Translation(wrist) @ q.to_matrix().to_4x4() @ Matrix.Translation(-wrist) @ m
    bpy.context.view_layer.update()

    axis = Vector(finger_dir).normalized()
    if Vector(thumb_side).length > 1e-6:
        across = (thumb_bone.head - pinky_bone.head)
        a_vec = across - axis * across.dot(axis)
        b_vec = Vector(thumb_side) - axis * Vector(thumb_side).dot(axis)
        if a_vec.length > 1e-6 and b_vec.length > 1e-6:
            ang = a_vec.angle(b_vec)
            if a_vec.cross(b_vec).dot(axis) < 0:
                ang = -ang
            q2 = Quaternion(axis, ang)
            m = hand.matrix.copy()
            hand.matrix = Matrix.Translation(wrist) @ q2.to_matrix().to_4x4() @ Matrix.Translation(-wrist) @ m
            bpy.context.view_layer.update()


def _hand_pose_legacy(arm, side, direction, roll_deg=0.0):
    s = "_l" if side == "L" else "_r"
    pb = arm.pose.bones["hand" + s]
    y = Vector(direction).normalized()
    ref = Vector((0, 0, 1))
    if abs(y.dot(ref)) > 0.95:
        ref = Vector((1, 0, 0))
    z = (ref - y * ref.dot(y)).normalized()
    if roll_deg:
        z = Quaternion(y, math.radians(roll_deg)) @ z
    x = y.cross(z).normalized()
    z = x.cross(y).normalized()
    m = Matrix((x, y, z)).transposed().to_4x4()
    m.translation = pb.head
    pb.matrix = m
    bpy.context.view_layer.update()
