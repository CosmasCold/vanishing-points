"""Author the seven viewmodel animation clips.

Each clip is a separate Action, keys every deform bone at every key pose, and is
pushed to its own NLA track so the glTF exporter emits named animations.
"""
import bpy, os, sys, math, json
from mathutils import Vector, Quaternion, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vm_lib as V
import vm_rig as R

bpy.ops.wm.open_mainfile(filepath=os.path.join(V.VM_DIR, "20_asset_tex.blend"))
arm = bpy.data.objects["VP_Arms_Rig"]
R.ensure_root(arm)
R.add_grip_bones(arm)
R.clear_pose(arm)
for pb in arm.pose.bones:
    pb.rotation_mode = "QUATERNION"

scene = bpy.context.scene
scene.render.fps = 30
arm.animation_data_create()

RELAXED = {"index": (22, 32, 16), "middle": (26, 36, 18), "ring": (28, 38, 18),
           "pinky": (30, 38, 16), "thumb": (10, 16, 12)}
OPEN = {"index": (-6, -4, -2), "middle": (-8, -6, -2), "ring": (-8, -6, -2),
        "pinky": (-8, -6, -2), "thumb": (-6, -4, 0)}
GRIP = {"index": (60, 66, 34), "middle": (64, 70, 36), "ring": (66, 72, 36),
        "pinky": (68, 72, 34), "thumb": (30, 34, 26)}
SUPPORT = {"index": (48, 58, 30), "middle": (52, 62, 32), "ring": (54, 64, 32),
           "pinky": (56, 64, 30), "thumb": (26, 30, 22)}


def apply_pose(spec):
    R.clear_pose(arm)
    R.place_root(arm)
    if spec.get("root"):
        pb = arm.pose.bones["root"]
        m = pb.matrix.copy()
        m.translation = m.translation + Vector(spec["root"])
        pb.matrix = m
        bpy.context.view_layer.update()
    for side in ("L", "R"):
        data = spec.get(side)
        if not data:
            continue
        R.solve_arm(arm, side, Vector(data["wrist"]), pole=data.get("pole", (0, -1, -0.5)))
        R.hand_pose(arm, side, Vector(data["fingers"]), thumb_side=data.get("thumb", (0, 0, 0)))
        R.curl(arm, side, data.get("curl", RELAXED))


def key_all(frame):
    scene.frame_set(frame)
    for pb in arm.pose.bones:
        pb.keyframe_insert("rotation_quaternion", frame=frame, group=pb.name)
        pb.keyframe_insert("location", frame=frame, group=pb.name)


def make_action(name, keys, length):
    action = bpy.data.actions.new(name)
    arm.animation_data.action = action
    for frame, spec in keys:
        apply_pose(spec)
        key_all(frame)
    action.use_fake_user = True
    arm.animation_data.action = None
    # NLA track carrying the clip name for export.
    track = arm.animation_data.nla_tracks.new()
    track.name = name
    strip = track.strips.new(name, 1, action)
    strip.name = name
    strip.action_frame_start = 1
    strip.action_frame_end = length
    track.mute = True
    return {"name": name, "frames": length, "keys": len(keys)}


def idle_spec(dx=0.0, dy=0.0, dz=0.0, breath=0.0):
    return {
        "root": (dx, dy, dz),
        "L": {"wrist": (-0.165, -0.105 + breath, -0.46 + dz * 0.3),
              "fingers": (0.18, 0.12, -0.97), "thumb": (0.85, -0.15, 0.35),
              "pole": (-1.0, -0.4, -0.8), "curl": RELAXED},
        "R": {"wrist": (0.165, -0.105 + breath, -0.46 + dz * 0.3),
              "fingers": (-0.18, 0.12, -0.97), "thumb": (-0.85, -0.15, 0.35),
              "pole": (1.0, -0.4, -0.8), "curl": RELAXED},
    }


clips = []

# 1. Relaxed idle: breathing, micro-sway, loop.
keys = []
for i, f in enumerate((1, 30, 60, 90, 121)):
    t = i / 4.0
    breath = 0.006 * math.sin(t * math.tau)
    keys.append((f, idle_spec(dx=0.004 * math.sin(t * math.tau + 1.2), breath=breath)))
clips.append(make_action("VP_Idle_Relaxed", keys, 121))

# 2. Walking arms: counter-swing with body bob.
keys = []
for i, f in enumerate((1, 11, 21, 31, 41)):
    t = i / 4.0
    swing = math.sin(t * math.tau)
    keys.append((f, {
        "root": (0.0, 0.008 * math.cos(t * math.tau * 2), -0.010 * abs(math.sin(t * math.tau * 2))),
        "L": {"wrist": (-0.165 - 0.008 * swing, -0.105, -0.46 + 0.035 * swing),
              "fingers": (0.18, 0.12, -0.97), "thumb": (0.85, -0.15, 0.35),
              "pole": (-1.0, -0.4, -0.8), "curl": RELAXED},
        "R": {"wrist": (0.165 - 0.008 * swing, -0.105, -0.46 - 0.035 * swing),
              "fingers": (-0.18, 0.12, -0.97), "thumb": (-0.85, -0.15, 0.35),
              "pole": (1.0, -0.4, -0.8), "curl": RELAXED},
    }))
clips.append(make_action("VP_Walk_Arms", keys, 41))

# 3. Flashlight hold: right fist on the barrel (lens at -Z), left supports.
torch_hold_R = {"wrist": (0.140, -0.135, -0.455), "fingers": (-0.05, 0.10, -0.99),
                "thumb": (0.0, -0.90, 0.25), "pole": (1.0, -0.8, -0.6), "curl": GRIP}
torch_hold_L = {"wrist": (0.035, -0.155, -0.470), "fingers": (0.35, 0.30, -0.89),
                "thumb": (-1.0, 0.0, 0.15), "pole": (-1.0, -0.8, -0.6), "curl": SUPPORT}
keys = []
for i, f in enumerate((1, 45, 90, 121)):
    t = i / 3.0
    sway = 0.004 * math.sin(t * math.tau)
    keys.append((f, {
        "root": (sway, 0.0, 0.002 * math.sin(t * math.tau + 0.8)),
        "R": dict(torch_hold_R, wrist=(0.140 + sway, -0.135, -0.455)),
        "L": dict(torch_hold_L, wrist=(0.035 + sway, -0.155, -0.470)),
    }))
clips.append(make_action("VP_Flashlight_Hold", keys, 121))

# 4. Flashlight raise/lower: torch starts low, comes up to eye line, lowers.
def raise_spec(u):
    """u=0 lowered, u=1 raised."""
    return {
        "root": (0.0, 0.0, -0.02 * (1 - u)),
        "R": {"wrist": (0.140, -0.200 + 0.060 * u, -0.470 + 0.020 * u),
              "fingers": (-0.05, 0.10, -0.99), "thumb": (0.0, -0.90, 0.25),
              "pole": (1.0, -0.8, -0.6), "curl": GRIP},
        "L": {"wrist": (0.035, -0.215 + 0.055 * u, -0.480 + 0.020 * u),
              "fingers": (0.35, 0.30, -0.89), "thumb": (-1.0, 0.0, 0.15),
              "pole": (-1.0, -0.8, -0.6), "curl": SUPPORT},
    }


keys = [(1, raise_spec(0.0)), (18, raise_spec(1.0)), (34, raise_spec(1.0)), (48, raise_spec(0.0))]
clips.append(make_action("VP_Flashlight_Raise", keys, 48))

# 5. Lantern hold: both hands on one handle, palms facing in.
lantern = {"root": (0.0, 0.0, -0.01)}
for side, sign in (("L", -1), ("R", 1)):
    lantern[side] = {"wrist": (0.100 * sign, -0.150, -0.500),
                     "fingers": (0.25 * sign, 0.25, -0.93),
                     "thumb": (0.0, 0.95 * sign, 0.25),
                     "pole": (sign * 1.0, -0.7, -0.6), "curl": GRIP}
keys = []
for i, f in enumerate((1, 40, 80, 121)):
    t = i / 3.0
    s = dict(lantern)
    s["root"] = (0.003 * math.sin(t * math.tau), 0.0, -0.01)
    keys.append((f, s))
clips.append(make_action("VP_Lantern_Hold", keys, 121))

# 6. Reach toward an interactive object.
reach = {
    "root": (0.0, 0.0, -0.015),
    "R": {"wrist": (0.060, -0.115, -0.585), "fingers": (-0.02, 0.16, -0.98),
          "thumb": (0.0, -0.90, 0.25), "pole": (1.0, -0.7, -0.6), "curl": OPEN},
    "L": {"wrist": (-0.17, -0.115, -0.455), "fingers": (0.18, 0.12, -0.97),
          "thumb": (0.85, -0.15, 0.35), "pole": (-1.0, -0.4, -0.8), "curl": RELAXED},
}
start = {
    "root": (0.0, 0.0, 0.0),
    "R": {"wrist": (0.165, -0.115, -0.455), "fingers": (-0.18, 0.12, -0.97),
          "thumb": (-0.85, -0.15, 0.35), "pole": (1.0, -0.4, -0.8), "curl": RELAXED},
    "L": {"wrist": (-0.165, -0.105, -0.46), "fingers": (0.18, 0.12, -0.97),
          "thumb": (0.85, -0.15, 0.35), "pole": (-1.0, -0.4, -0.8), "curl": RELAXED},
}
keys = [(1, start), (20, reach), (34, reach), (50, start)]
clips.append(make_action("VP_Reach_Interact", keys, 50))

# 7. Grasp and release.
grasp_pose = {
    "root": (0.0, 0.0, -0.01),
    "R": {"wrist": (0.060, -0.130, -0.575), "fingers": (0.0, 0.18, -0.98),
          "thumb": (0.0, -0.90, 0.25), "pole": (1.0, -0.7, -0.6), "curl": OPEN},
    "L": {"wrist": (-0.17, -0.115, -0.455), "fingers": (0.18, 0.12, -0.97),
          "thumb": (0.85, -0.15, 0.35), "pole": (-1.0, -0.4, -0.8), "curl": RELAXED},
}
closed = json.loads(json.dumps(grasp_pose))
closed["R"]["curl"] = {"index": (62, 70, 40), "middle": (66, 74, 42), "ring": (68, 76, 42),
                       "pinky": (70, 76, 40), "thumb": (30, 36, 26)}
keys = [(1, grasp_pose), (12, closed), (26, closed), (38, grasp_pose), (48, grasp_pose)]
clips.append(make_action("VP_Grasp_Release", keys, 48))

scene.frame_start = 1
scene.frame_end = 121
scene.frame_set(1)

V.save_json(os.path.join(V.VM_DIR, "30_clips.json"), {"clips": clips})
V.log(json.dumps(clips))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(V.VM_DIR, "30_animated.blend"))
