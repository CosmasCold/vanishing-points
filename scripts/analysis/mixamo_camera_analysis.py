#!/usr/bin/env python3
"""Offline analysis of the 74 retargeted Mixamo clips in the unoptimized bake
(public/models/male_character_animated.glb; identical clips/tracks to
male_character_opt.glb, whose animation accessors are meshopt-compressed)
for Phase 8 first-person camera work. Forward kinematics in pure Python:
pelvis/head world trajectories, durations, cadence (DFT), spine/neck/head
angular excursion. The character is never mounted at runtime.

Writes artifacts/reports/mixamo-first-person-mapping.json/.md
"""
import json, math, struct, sys
from pathlib import Path

GLB = sys.argv[1] if len(sys.argv) > 1 else "public/models/male_character_animated.glb"
OUT_JSON = Path("artifacts/reports/mixamo-first-person-mapping.json")
OUT_MD = Path("artifacts/reports/mixamo-first-person-mapping.md")

data = open(GLB, "rb").read()
clen = struct.unpack("<I", data[12:16])[0]
gltf = json.loads(data[20:20 + clen])
BIN_OFF = 20 + clen + 8


def accessor(idx):
    acc = gltf["accessors"][idx]
    bv = gltf["bufferViews"][acc["bufferView"]]
    comp = {5126: ("f", 4), 5123: ("H", 2), 5125: ("I", 4), 5121: ("B", 1), 5122: ("h", 2), 5120: ("b", 1)}[acc["componentType"]]
    ncomp = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[acc["type"]]
    start = BIN_OFF + bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
    stride = bv.get("byteStride", comp[1] * ncomp)
    out = []
    for i in range(acc["count"]):
        off = start + i * stride
        out.append(struct.unpack("<" + comp[0] * ncomp, data[off:off + comp[1] * ncomp]))
    return out


node_names = [n.get("name", "") for n in gltf["nodes"]]
name_to_idx = {n: i for i, n in enumerate(node_names)}
parent = {}
for i, n in enumerate(gltf["nodes"]):
    for c in n.get("children", []):
        parent[c] = i
scene_root = gltf["scenes"][gltf.get("scene", 0)]["nodes"][0]


def chain_to(idx):
    chain = []
    cur = idx
    while True:
        chain.append(cur)
        if cur == scene_root or cur not in parent:
            break
        cur = parent[cur]
    return list(reversed(chain))


def quat_mat(q):
    x, y, z, w = q
    return [
        [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
        [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
        [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
    ]


def mat4_mul(a, b):
    return [[sum(a[i][k] * b[k][j] for k in range(4)) for j in range(4)] for i in range(4)]


def local_mat(node, trs):
    t, r, s = trs
    m = quat_mat(r)
    return [
        [m[0][0] * s[0], m[0][1] * s[1], m[0][2] * s[2], t[0]],
        [m[1][0] * s[0], m[1][1] * s[1], m[1][2] * s[2], t[1]],
        [m[2][0] * s[0], m[2][1] * s[1], m[2][2] * s[2], t[2]],
        [0, 0, 0, 1],
    ]


def slerp(a, b, f):
    d = sum(x * y for x, y in zip(a, b))
    if d < 0:
        b = tuple(-v for v in b)
        d = -d
    if d > 0.9995:
        r = tuple(x + (y - x) * f for x, y in zip(a, b))
        n = math.sqrt(sum(v * v for v in r)) or 1.0
        return tuple(v / n for v in r)
    th = math.acos(min(1.0, d))
    s = math.sin(th)
    wa = math.sin((1 - f) * th) / s
    wb = math.sin(f * th) / s
    return tuple(wa * x + wb * y for x, y in zip(a, b))


class AnimTracks:
    def __init__(self, anim):
        self.tracks = {}  # (node,path) -> (times, vals, interp)
        self.duration = 0.0
        for ch in anim["channels"]:
            s = anim["samplers"][ch["sampler"]]
            times = [v[0] for v in accessor(s["input"])]
            vals = accessor(s["output"])
            self.tracks[(ch["target"]["node"], ch["target"]["path"])] = (times, vals, s.get("interpolation", "LINEAR"))
            if times:
                self.duration = max(self.duration, times[-1])

    def sample(self, node, path, t, default):
        tr = self.tracks.get((node, path))
        if tr is None:
            return default
        times, vals, interp = tr
        if t <= times[0]:
            return vals[0]
        if t >= times[-1]:
            return vals[-1]
        lo = 0
        while lo + 1 < len(times) and times[lo + 1] < t:
            lo += 1
        if interp == "STEP":
            return vals[lo]
        f = (t - times[lo]) / (times[lo + 1] - times[lo]) if times[lo + 1] > times[lo] else 0.0
        if path == "rotation":
            return slerp(vals[lo], vals[lo + 1], f)
        return tuple(a + (b - a) * f for a, b in zip(vals[lo], vals[lo + 1]))


def fk_positions(anim, target_name, samples=96):
    idx = name_to_idx[target_name]
    chain = chain_to(idx)
    tracks = AnimTracks(anim)
    dur = tracks.duration
    positions = []
    for i in range(samples):
        t = dur * i / (samples - 1) if samples > 1 and dur > 0 else 0.0
        world = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]]
        for ni in chain:
            node = gltf["nodes"][ni]
            trs = (
                tracks.sample(ni, "translation", t, tuple(node.get("translation", [0, 0, 0]))),
                tracks.sample(ni, "rotation", t, tuple(node.get("rotation", [0, 0, 0, 1]))),
                tracks.sample(ni, "scale", t, tuple(node.get("scale", [1, 1, 1]))),
            )
            world = mat4_mul(world, local_mat(node, trs))
        positions.append((world[0][3], world[1][3], world[2][3]))
    return dur, positions


def dominant_freq(dur, values):
    if len(values) < 8 or dur <= 0:
        return None
    n = len(values)
    mean = sum(values) / n
    sig = [v - mean for v in values]
    total = sum(v * v for v in sig)
    if total <= 1e-12:
        return None
    best_k, best_mag = 0, -1
    for k in range(1, n // 2):
        re = sum(sig[i] * math.cos(2 * math.pi * k * i / n) for i in range(n))
        im = -sum(sig[i] * math.sin(2 * math.pi * k * i / n) for i in range(n))
        mag = re * re + im * im
        if mag > best_mag:
            best_mag, best_k = mag, k
    return {"hz": round(best_k / dur, 3), "energyShare": round(min(1.0, 2 * best_mag / (total * n)), 3)}


def quat_angle_deg(a, b):
    d = abs(sum(x * y for x, y in zip(a, b)))
    return math.degrees(2 * math.acos(min(1.0, d)))


def rotation_excursion(anim, node_name):
    idx = name_to_idx.get(node_name)
    if idx is None:
        return None
    tracks = AnimTracks(anim)
    tr = tracks.tracks.get((idx, "rotation"))
    if not tr or not tr[1]:
        return None
    quats = tr[1]
    return round(max(quat_angle_deg(quats[0], q) for q in quats), 2)


MAPPING = {
    "Idle": ("primary", "stationary-idle", "standing idle; balance reference (head turns baked in)"),
    "BreathingIdle": ("primary", "stationary-breathing", "clean breathing frequency reference"),
    "LookAround": ("primary", "stationary-look", "head yaw/pitch while standing (look inertia)"),
    "LookOverShoulder": ("primary", "stationary-look", "large head turn; turn-inertia reference"),
    "Walking": ("primary", "walk", "gait cadence + head/pelvis bob source"),
    "Jogging": ("primary", "jog", "gait cadence + bob source"),
    "Running": ("primary", "run", "gait cadence + bob/exertion source"),
    "StartWalking": ("primary", "walk-start", "acceleration transient"),
    "StopWalking": ("primary", "walk-stop", "deceleration/settle transient"),
    "ChangeDirection": ("primary", "turn", "in-place turn; yaw-rate/roll reference"),
    "WalkingTurn180": ("primary", "turn", "walking 180 turn"),
    "RunningToTurn": ("primary", "turn", "running turn lean"),
    "WalkingUpTheStairs": ("secondary", "stairs", "step-up gait (no stair traversal state)"),
    "RunningUpStairs": ("secondary", "stairs", "step-up gait"),
    "CrouchedWalking": ("primary", "crouch-walk", "crouch gait cadence + restricted bob"),
    "CrouchingIdle": ("primary", "crouch-idle", "crouch posture breathing"),
    "StandingToCrouched": ("primary", "crouch-down", "stand→crouch transition duration/depth"),
    "CrouchedToStanding": ("primary", "crouch-up", "crouch→stand transition"),
    "StandingUp": ("primary", "crouch-up", "alternate crouch→stand take"),
    "StandingUpV2": ("secondary", "crouch-up", "alternate take"),
    "Jump": ("primary", "jump", "anticipation dip + launch"),
    "Falling": ("primary", "fall", "airborne posture (sway only, no gait)"),
    "FallingToLanding": ("primary", "landing", "landing compression + recovery duration"),
    "HardLanding": ("primary", "landing-hard", "deep landing reference"),
    "FallingFlatImpact": ("secondary", "landing-hard", "exaggerated full-body impact"),
    "FallOver": ("secondary", "stumble", "exaggerated balance loss; decay shape only"),
    "FallingFromLosingBalance": ("secondary", "stumble", "balance-loss onset"),
    "GettingHit": ("secondary", "stumble", "impact flinch impulse"),
    "Climbing": ("primary", "climb", "wall climb cycle cadence"),
    "ClimbingV2": ("secondary", "climb", "alternate take"),
    "ClimbingV3": ("secondary", "climb", "alternate take"),
    "ClimbingV4": ("secondary", "climb", "alternate take"),
    "ClimbingV5": ("secondary", "climb", "alternate take"),
    "ClimbingDown": ("primary", "climb-down", "descent cycle"),
    "ClimbingDownV2": ("secondary", "climb-down", "alternate take"),
    "ClimbingDownWall": ("secondary", "climb-down", "alternate take"),
    "ClimbingUpWall": ("secondary", "climb", "alternate take"),
    "ClimbingLadder": ("primary", "ladder", "ladder cycle cadence"),
    "StartClimbingLadder": ("primary", "ladder-attach", "ladder attach transient"),
    "ClimbingToTop": ("primary", "ladder-detach", "ladder top-out"),
    "ClimbingToTopV2": ("secondary", "ladder-detach", "alternate take"),
    "FreehangClimb": ("secondary", "ledge-climb", "hanging traverse"),
    "RopeClimb": ("secondary", "climb", "rope cycle (no rope state)"),
    "SprintToWallClimb": ("secondary", "climb", "sprint mantle onset"),
    "BracedHangShimmy": ("primary", "ledge-hang", "hanging shimmy cycle"),
    "BracedHangShimmyV2": ("secondary", "ledge-hang", "alternate take"),
    "BracedHangToCrouch": ("secondary", "ledge-recovery", "hang→crouch recovery"),
    "LeftShimmy": ("primary", "sidle", "leftward shimmy"),
    "RightShimmy": ("primary", "sidle", "rightward shimmy"),
    "ButtonPushing": ("primary", "interact-reach", "reach; lean/exertion cue only"),
    "PullingLever": ("primary", "interact-operate", "operate lever"),
    "Opening": ("secondary", "interact-operate", "generic open"),
    "OpeningDoorInwards": ("primary", "interact-door", "door opening"),
    "Pushing": ("secondary", "interact-push", "sustained push"),
    "PushStart": ("secondary", "interact-push", "push onset"),
    "PushStop": ("secondary", "interact-push", "push release"),
    "PullHeavyObject": ("secondary", "interact-pull", "heavy pull exertion"),
    "PullHeavyObjectStart": ("secondary", "interact-pull", "pull onset"),
    "PullHeavyObjectStop": ("secondary", "interact-pull", "pull release"),
    "PickingUp": ("primary", "interact-pickup", "bend/reach down"),
    "ReachingDown": ("primary", "inspect-lean", "lean-down inspection"),
    "ReachingOut": ("secondary", "interact-reach", "reach forward"),
    "KneelingDown": ("secondary", "posture", "kneel (no kneel state)"),
    "LookingThroughFilesLow": ("primary", "inspect-low", "low inspection posture"),
    "SearchingFilesHigh": ("primary", "inspect-high", "high reach inspection"),
    "SearchingPockets": ("secondary", "interact", "brief fumble"),
    "Rummaging": ("secondary", "interact", "two-handed search"),
    "TextingWhileStanding": ("secondary", "inspect-device", "device-hold posture analogue (tablet)"),
    "ThrowObject": ("secondary", "interact-throw", "no throw action in game"),
    "SittingIdle": ("not-relevant", "none", "seated (no sit state)"),
    "SitToStand": ("not-relevant", "none", "seated transition"),
    "StandToSit": ("not-relevant", "none", "seated transition"),
    "SitToType": ("not-relevant", "none", "seated typing"),
    "TypeToSit": ("not-relevant", "none", "seated typing"),
}

rows = []
for anim in gltf["animations"]:
    name = anim.get("name", "?")
    dur, pelvis = fk_positions(anim, "CC_Base_Pelvis_03")
    _, head = fk_positions(anim, "CC_Base_Head_038")
    pelvis_y = [p[1] for p in pelvis]
    head_y = [p[1] for p in head]
    xs = [p[0] for p in pelvis]
    zs = [p[2] for p in pelvis]
    tier, vocab, note = MAPPING.get(name, ("unmapped", "none", "not classified"))
    rows.append({
        "clip": name, "tier": tier, "fpVocabulary": vocab, "note": note,
        "durationS": round(dur, 3),
        "pelvisYRangeM": round(max(pelvis_y) - min(pelvis_y), 4),
        "pelvisYFirstLastM": round(pelvis_y[-1] - pelvis_y[0], 4),
        "pelvisXZTravelM": round(math.hypot(pelvis[-1][0] - pelvis[0][0], pelvis[-1][2] - pelvis[0][2]), 4),
        "pelvisXZRangeM": round(max(xs) - min(xs) + max(zs) - min(zs), 4),
        "headYRangeM": round(max(head_y) - min(head_y), 4),
        "pelvisYFreq": dominant_freq(dur, pelvis_y),
        "headYFreq": dominant_freq(dur, head_y),
        "spine1ExcursionDeg": rotation_excursion(anim, "CC_Base_Spine01_034"),
        "spine2ExcursionDeg": rotation_excursion(anim, "CC_Base_Spine02_035"),
        "neckExcursionDeg": rotation_excursion(anim, "CC_Base_NeckTwist02_037"),
        "headExcursionDeg": rotation_excursion(anim, "CC_Base_Head_038"),
    })

rows.sort(key=lambda r: r["clip"])
OUT_JSON.write_text(json.dumps({"source": GLB, "clipCount": len(rows), "clips": rows}, indent=2))
lines = [
    "# Mixamo clips -> first-person movement vocabulary (Phase 8 §2)",
    "",
    f"Source: `{GLB}` ({len(rows)} clips, FK world positions in metres).",
    "Pelvis/head world trajectories via forward kinematics over the baked tracks;",
    "ranges are peak-to-peak. XZ travel ≈ 0 confirms the in-place bake.",
    "",
    "| Clip | Tier | FP vocabulary | Dur s | PelvisY m | PelvisY Δlast m | HeadY m | Pelvis freq Hz (share) | Head freq Hz | Spine01° | Spine02° | Neck° | Head° | XZ travel m |",
    "|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|",
]
for r in rows:
    f = r["pelvisYFreq"]
    hf = r["headYFreq"]
    lines.append(
        f"| {r['clip']} | {r['tier']} | {r['fpVocabulary']} | {r['durationS']} | {r['pelvisYRangeM']} | {r['pelvisYFirstLastM']} | {r['headYRangeM']} | "
        f"{f['hz'] if f else '-'} ({f['energyShare'] if f else '-'}) | {hf['hz'] if hf else '-'} | {r['spine1ExcursionDeg']} | {r['spine2ExcursionDeg']} | {r['neckExcursionDeg']} | {r['headExcursionDeg']} | {r['pelvisXZTravelM']} |"
    )
lines += ["", "## Notes per clip", ""]
for r in rows:
    lines.append(f"- **{r['clip']}** ({r['tier']} → {r['fpVocabulary']}): {r['note']}")
OUT_MD.write_text("\n".join(lines) + "\n")
print(f"wrote {OUT_JSON} and {OUT_MD} ({len(rows)} clips)")
for key in ("Walking", "Jogging", "Running", "CrouchedWalking", "Idle", "BreathingIdle",
            "Jump", "FallingToLanding", "HardLanding", "ClimbingLadder", "Climbing",
            "StandingToCrouched", "CrouchedToStanding", "CrouchingIdle",
            "BracedHangShimmy", "LeftShimmy", "ChangeDirection", "StartWalking", "StopWalking",
            "Falling", "LookAround"):
    r = next(x for x in rows if x["clip"] == key)
    print(key, "dur", r["durationS"], "pelvisY", r["pelvisYRangeM"], "Δ", r["pelvisYFirstLastM"],
          "headY", r["headYRangeM"], "f", r["pelvisYFreq"], "head°", r["headExcursionDeg"])
