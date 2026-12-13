"""Stand-alone GLB inspector: parses the binary glTF container directly.

Used to verify the exported models independently of Godot's importer.
"""

from __future__ import annotations

import json
import os
import struct
import sys


def load_glb(path):
    with open(path, "rb") as fh:
        data = fh.read()
    magic, version, total = struct.unpack("<III", data[:12])
    assert magic == 0x46546C67, f"not a GLB: {path}"
    offset = 12
    gltf = None
    bin_chunk = b""
    while offset < total:
        length, ctype = struct.unpack("<II", data[offset:offset + 8])
        chunk = data[offset + 8:offset + 8 + length]
        if ctype == 0x4E4F534A:
            gltf = json.loads(chunk)
        elif ctype == 0x004E4942:
            bin_chunk = chunk
        offset += 8 + length + ((4 - length % 4) % 4 if length % 4 else 0)
    return gltf, bin_chunk, len(data)


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    models = os.path.join(root, "assets", "models")
    print(f"{'file':34s} {'MB':>6s} {'nodes':>6s} {'meshes':>7s} {'prims':>6s} {'mats':>5s} {'imgs':>5s} {'tris':>8s}")
    total_bytes = 0
    for name in sorted(os.listdir(models)):
        if not name.endswith(".glb"):
            continue
        gltf, bin_chunk, size = load_glb(os.path.join(models, name))
        total_bytes += size
        tris = 0
        prims = 0
        for mesh in gltf.get("meshes", []):
            for prim in mesh["primitives"]:
                prims += 1
                acc = prim.get("indices")
                if acc is not None:
                    tris += gltf["accessors"][acc]["count"] // 3
                else:
                    tris += gltf["accessors"][prim["attributes"]["POSITION"]]["count"] // 3
        print(f"{name:34s} {size/1e6:6.2f} {len(gltf.get('nodes', [])):6d} "
              f"{len(gltf.get('meshes', [])):7d} {prims:6d} {len(gltf.get('materials', [])):5d} "
              f"{len(gltf.get('images', [])):5d} {tris:8d}")

    # Structural assertions on LOD0.
    gltf, _, _ = load_glb(os.path.join(models, "rugged_field_tablet_lod0.glb"))
    nodes = {n.get("name") for n in gltf["nodes"]}
    required = {
        "RuggedFieldTablet", "Housing", "Display", "Buttons", "Legends", "Fasteners",
        "LEDs", "Branding", "Rear", "Ports", "Grips", "Corners",
        "Housing_RearShell", "Housing_FrontBezel", "Housing_PerimeterGasket",
        "Display_ActiveArea", "Display_CoverGlass", "Display_WellLiner",
        "Button_Power", "Button_Home", "Button_NavUp", "Button_NavDown",
        "Plate_Identification", "Plate_BrandingDecal",
        "LED_Status_Green", "LED_Status_Amber",
        "Screw_TorxHead_01", "Screw_TorxHead_04",
        "Corner_Overmold_NE", "Corner_Overmold_SW",
        "GripFlute_L_00", "GripFlute_R_09",
        "Port_USB_C_Cap", "Rear_PalmRail_L", "Rear_PalmRail_R",
    }
    missing = sorted(required - nodes)
    print("\nrequired parts present:", "OK" if not missing else f"MISSING {missing}")
    print("total node count:", len(nodes))

    banned = ("VP", "VANISHING", "SURVEY", "FSI", "ARCHIVE", "CARREL")
    hits = sorted(n for n in nodes if any(b in n.upper() for b in banned) and n.upper() != "VP")
    print("game-specific naming in node set:", hits or "none")
    tex = sum(bv["byteLength"] for i in gltf.get("images", [])
              for bv in [gltf["bufferViews"][i["bufferView"]]])
    print(f"embedded texture payload (lod0): {tex/1e6:.2f} MB")
    print(f"total glb payload: {total_bytes/1e6:.2f} MB")
    return 0 if not missing else 1


if __name__ == "__main__":
    sys.exit(main())
