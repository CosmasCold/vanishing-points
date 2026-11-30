"""Inspect the accessible clothing source files (Fab cache) for usable meshes."""

import json
import os

import bpy

SOURCES = {
    "soldier": r"C:\Users\gfrei\AppData\Local\Temp\FabLibrary\862a20dc-8810-4ccd-8e33-72ad9249f49c\jacket-pants-balaclava-and-bags_extracted\source\soldier 002 .fbx",
    "worker_jacket": r"C:\Users\gfrei\AppData\Local\Temp\FabLibrary\f2688fe9-68c3-4afb-8814-d72b3f563b16\source_extracted\worker jacket.gltf",
    "denim_jacket": r"C:\Users\gfrei\AppData\Local\Temp\FabLibrary\5ef3f2f1-f58c-4f65-94d3-f454db060955\jeans_denim_jacket.glb",
    "puffer": r"C:\Users\gfrei\AppData\Local\Temp\FabLibrary\de5a0f3e-251d-4ed3-bfcf-176ed1fd552a\puffer_scan_medpoly.glb",
}

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "report_clothing_sources.json")
report = {}

for name, path in SOURCES.items():
    entry = {"path": path, "exists": os.path.exists(path)}
    if not entry["exists"]:
        report[name] = entry
        continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    try:
        if path.lower().endswith(".fbx"):
            bpy.ops.import_scene.fbx(filepath=path)
        else:
            bpy.ops.import_scene.gltf(filepath=path)
        entry["imported"] = True
    except Exception as exc:  # noqa: BLE001
        entry["imported"] = "ERR " + str(exc)
        report[name] = entry
        continue
    objs = []
    for ob in bpy.data.objects:
        if ob.type != "MESH":
            continue
        objs.append({
            "name": ob.name,
            "verts": len(ob.data.vertices),
            "tris": sum(max(0, len(p.vertices) - 2) for p in ob.data.polygons),
            "materials": [m.name if m else None for m in ob.data.materials],
            "vgroups": len(ob.vertex_groups),
            "shape_keys": len(ob.data.shape_keys.key_blocks) if ob.data.shape_keys else 0,
            "dims": [round(v, 3) for v in ob.dimensions],
            "parent": ob.parent.name if ob.parent else None,
            "armature": next((m.object.name for m in ob.modifiers if m.type == "ARMATURE" and m.object), None),
        })
    entry["meshes"] = objs
    entry["armatures"] = [{"name": a.name, "bones": len(a.data.bones)} for a in bpy.data.objects if a.type == "ARMATURE"]
    entry["images"] = [{"name": i.name, "size": list(i.size), "path": i.filepath} for i in bpy.data.images]
    report[name] = entry

with open(OUT, "w", encoding="utf-8") as fh:
    json.dump(report, fh, indent=2)

for name, entry in report.items():
    print("SRC", name, entry.get("exists"), entry.get("imported"))
    for m in entry.get("meshes", []):
        print("   ", m["name"], m["verts"], m["tris"], m["dims"], "mats", m["materials"], "vg", m["vgroups"], "sk", m["shape_keys"], "arm", m["armature"])
    for a in entry.get("armatures", []):
        print("    ARM", a)
    print("    IMAGES", [i["name"] for i in entry.get("images", [])])
print("WROTE", OUT)
