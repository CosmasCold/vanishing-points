"""
Independent export verification.

Re-imports each delivered model into a clean Blender scene and asserts that the
parts, hierarchy, bounds and materials survived the round trip. Godot-specific
shader work is not assumed to transfer; this checks the portable data itself.

Run: blender --background --factory-startup --python tools/verify_exports.py
"""

import math
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
MODELS = os.path.join(ROOT, "assets", "models")
TEX = os.path.join(ROOT, "assets", "textures", "polymer")

# Blender axis order: X width, Y depth, Z height. Measured from the assembled
# device including the proud buttons, palm rails and the USB weather cap.
EXPECTED_MM = (330.0, 43.5, 226.5)
TOLERANCE_MM = 2.5

# Parts that must survive on every LOD.
CORE = [
    "Housing_RearShell", "Housing_FrontBezel", "Housing_PerimeterGasket",
    "Display_ActiveArea", "Display_CoverGlass",
    "Button_Power", "Button_Home", "Button_NavUp", "Button_NavDown",
    "Plate_Identification", "Plate_BrandingDecal",
    "LED_Status_Green", "LED_Status_Amber",
    "Corner_Overmold_NE", "Corner_Overmold_SW",
    "Port_USB_C_Cap", "Rear_ServicePanel", "Rear_PalmRail_L", "Rear_PalmRail_R",
]

# Full detail only exists on LOD0.
DETAILED = [
    "Housing_RearShell", "Housing_PerimeterGasket", "Housing_FrontBezel",
    "Display_ActiveArea", "Display_CoverGlass", "Display_WellLiner",
    "Button_Power", "Button_Home", "Button_NavUp", "Button_NavDown",
    "Plate_Identification", "Plate_BrandingDecal",
    "LED_Status_Green", "LED_Status_Amber",
    "Screw_TorxHead_01", "Screw_TorxHead_04", "Screw_Counterbore_02",
    "GripFlute_L_00", "GripFlute_R_09", "Port_CapRetention_L",
]

BANNED = ("VANISHING", "SURVEY", "ARCHIVE", "CARREL", "FSI", "VP_")

failures = []


def note(text):
    print("  ·  ", text)


def check(condition, label, detail=""):
    status = "PASS" if condition else "FAIL"
    print(f"  {status}  {label}" + (f"  ({detail})" if detail else ""))
    if not condition:
        failures.append(label)


def world_bounds(objects):
    lo = [math.inf] * 3
    hi = [-math.inf] * 3
    for obj in objects:
        if obj.type != "MESH":
            continue
        for corner in obj.bound_box:
            world = obj.matrix_world @ __import__("mathutils").Vector(corner)
            for i in range(3):
                lo[i] = min(lo[i], world[i])
                hi[i] = max(hi[i], world[i])
    return lo, hi


def inspect(label, loader, path, expect_nodes=True, detailed=True):
    print(f"\n=== {label} : {os.path.basename(path)} ===")
    if not os.path.exists(path):
        check(False, f"{label} file exists", path)
        return
    bpy.ops.wm.read_factory_settings(use_empty=True)
    try:
        loader(path)
    except Exception as exc:  # pragma: no cover
        check(False, f"{label} imports", str(exc))
        return

    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    empty_nodes = [o for o in bpy.context.scene.objects if o.type == "EMPTY"]
    names = {o.name for o in bpy.context.scene.objects}
    tris = 0
    for obj in meshes:
        mesh = obj.data
        mesh.calc_loop_triangles()
        tris += len(mesh.loop_triangles)
    materials = sorted({slot.material.name for o in meshes for slot in o.material_slots if slot.material})

    check(len(meshes) >= (80 if detailed else 35), f"{label} mesh count", f"{len(meshes)} meshes")
    check(tris > (30000 if detailed else 5000), f"{label} triangle count", f"{tris} triangles")
    check(len(materials) >= 8, f"{label} material count", f"{len(materials)}: {', '.join(materials[:6])}…")
    if expect_nodes:
        check(len(empty_nodes) >= 10, f"{label} group hierarchy", f"{len(empty_nodes)} group nodes")

    lo, hi = world_bounds(meshes)
    size_mm = [(hi[i] - lo[i]) * 1000.0 for i in range(3)]
    check(all(abs(size_mm[i] - EXPECTED_MM[i]) < TOLERANCE_MM for i in range(3)),
          f"{label} overall size", "%.1f x %.1f x %.1f mm" % tuple(size_mm))
    note("bounds min mm %.1f, %.1f, %.1f" % tuple(v * 1000 for v in lo))

    # Part names must survive, ignoring any importer suffix.
    cleaned = {n.split(".")[0] for n in names}
    required = CORE + DETAILED if detailed else CORE
    missing = [r for r in required if r not in cleaned]
    check(not missing, f"{label} named parts", "missing: " + ", ".join(missing) if missing else "all present")

    leaked = [n for n in cleaned if any(b in n.upper() for b in BANNED)]
    check(not leaked, f"{label} no game-specific names", ", ".join(leaked) if leaked else "clean")

    # Textures must resolve, not reference an absolute path on the authoring machine.
    images = [i for m in bpy.data.materials if m.use_nodes for n in m.node_tree.nodes
              if n.type == "TEX_IMAGE" and n.image for i in [n.image]]
    external = [i for i in images if i.packed_file is None and not i.filepath.startswith("//")]
    check(len(external) == 0, f"{label} textures are self-contained",
          f"{len(images)} images, {len(external)} absolute references")


def load_glb(path):
    bpy.ops.import_scene.gltf(filepath=path)


def load_fbx(path):
    bpy.ops.import_scene.fbx(filepath=path)


def main():
    print("Export verification")
    inspect("GLB LOD0", load_glb, os.path.join(MODELS, "rugged_field_tablet_lod0.glb"))
    inspect("GLB LOD1", load_glb, os.path.join(MODELS, "rugged_field_tablet_lod1.glb"),
            expect_nodes=False, detailed=False)
    inspect("GLB LOD2", load_glb, os.path.join(MODELS, "rugged_field_tablet_lod2.glb"),
            expect_nodes=False, detailed=False)
    inspect("FBX", load_fbx, os.path.join(MODELS, "source", "rugged_field_tablet_lod0.fbx"))

    print("\n=== TEXTURE SET ===")
    data_maps = ("Normal", "ORM")
    for name in sorted(os.listdir(TEX)):
        if not name.endswith(".png"):
            continue
        image = bpy.data.images.load(os.path.join(TEX, name), check_existing=False)
        role = "linear data" if any(d in name for d in data_maps) else "sRGB colour"
        size = os.path.getsize(os.path.join(TEX, name)) / 1024.0
        print(f"  {name:42s} {image.size[0]}x{image.size[1]}  {role:12s} {size:7.0f} KB")
        bpy.data.images.remove(image)

    print("\n=== SUMMARY ===")
    print(f"  {len(failures)} failures")
    for f in failures:
        print("   -", f)
    print("EXPORT_VERIFY", "PASS" if not failures else "FAIL")
    sys.exit(0 if not failures else 1)


main()
