"""Independent validation of tools/hydrophone.glb.

Checks the GLB container (no external files, no cameras/lights, embedded
materials/textures), re-imports it into a clean Blender scene, measures the
real-world dimensions, checks closed topology, and verifies the acoustic guard
hole count from its Euler characteristic. Writes tools/hydrophone_validation.json.

Run:
    blender.exe --background --factory-startup --python tools/validate_hydrophone_glb.py
"""

from __future__ import annotations

import json
import math
import os
import struct
import sys

import bmesh
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
GLB = os.path.join(HERE, "hydrophone.glb")
REPORT = os.path.join(HERE, "hydrophone_validation.json")

EXPECTED_MESHES = {
    "Housing_MainBarrel",
    "EndCap_Front",
    "EndCap_Rear",
    "Acoustic_Guard_PerforatedTube",
    "Acoustic_Guard_CollarFront",
    "Acoustic_Guard_CollarRear",
    "Acoustic_Core_Mandrel",
    "Acoustic_Core_PiezoStack",
    "Acoustic_Core_Electrodes",
    "Acoustic_Core_Isolators",
    "Gland_ThreadedBody",
    "Gland_NutCollar",
    "Gland_CompressionNut",
    "Gland_ORing_RearCap",
    "Gland_SealRing",
    "Gland_Ferrule",
    "Gland_StrainReliefBoot",
    "Cable_MarineGrade",
    "ID_Plate_EtchedSteel",
    "ID_Markings_Etched",
}
EXPECTED_GROUPS = {
    "Assembly_MainHousing",
    "Assembly_AcousticSection",
    "Assembly_EndFittings",
    "Assembly_CableGland",
    "Assembly_Cable",
    "Assembly_Identification",
}
EXPECTED_MATERIALS = {
    "M_Hydrophone_316L_Brushed",
    "M_Hydrophone_316L_Perforated",
    "M_Hydrophone_Anodized_Black",
    "M_Hydrophone_Anodized_EdgeWear",
    "M_Hydrophone_316L_Plate",
    "M_Hydrophone_Mark_Etched",
    "M_Hydrophone_Rubber_Cable",
    "M_Hydrophone_Rubber_Boot",
    "M_Hydrophone_Seal_EPDM",
    "M_Hydrophone_Piezo_Ceramic",
    "M_Hydrophone_Brass_Electrode",
    "M_Hydrophone_Core_Polymer",
}
TEXTURED_MATERIALS = {
    "M_Hydrophone_316L_Brushed": {"baseColorTexture", "metallicRoughnessTexture", "normalTexture"},
    "M_Hydrophone_316L_Perforated": {"baseColorTexture", "metallicRoughnessTexture", "normalTexture"},
    "M_Hydrophone_Anodized_Black": {"metallicRoughnessTexture", "normalTexture"},
    "M_Hydrophone_Anodized_EdgeWear": {"normalTexture"},
    "M_Hydrophone_316L_Plate": {"normalTexture"},
    "M_Hydrophone_Rubber_Cable": {"metallicRoughnessTexture", "normalTexture"},
    "M_Hydrophone_Rubber_Boot": {"metallicRoughnessTexture", "normalTexture"},
    "M_Hydrophone_Seal_EPDM": {"normalTexture"},
}
EXPECTED_HOLES = 24 * 9

checks = []


def check(name, ok, detail=None):
    checks.append({"check": name, "ok": bool(ok), "detail": detail})
    suffix = "" if detail is None else " :: " + str(detail)
    print(("PASS " if ok else "FAIL ") + name + suffix, flush=True)


def parse_glb(path):
    raw = open(path, "rb").read()
    magic, version, length = struct.unpack_from("<III", raw, 0)
    offset = 12
    gltf = None
    bin_data = b""
    while offset + 8 <= len(raw):
        clen, ctype = struct.unpack_from("<II", raw, offset)
        offset += 8
        chunk = raw[offset:offset + clen]
        offset += clen
        if ctype == 0x4E4F534A:
            gltf = json.loads(chunk.decode("utf-8"))
        elif ctype == 0x004E4942:
            bin_data = chunk
    return raw, magic, version, length, gltf, bin_data


def find_uris(obj, path=""):
    found = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k == "uri":
                found.append((path + "/uri", v))
            else:
                found.extend(find_uris(v, path + "/" + str(k)))
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            found.extend(find_uris(v, path + f"[{i}]"))
    return found


def near(a, b, tol):
    return abs(a - b) <= tol


def world_verts(obj):
    mw = obj.matrix_world
    return [mw @ v.co for v in obj.data.vertices]


def bounds(pts):
    return ([min(p[i] for p in pts) for i in range(3)],
            [max(p[i] for p in pts) for i in range(3)])


def topology(obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=1e-6)
    boundary = sum(1 for e in bm.edges if e.is_boundary)
    nonmanifold = sum(1 for e in bm.edges if not e.is_manifold and not e.is_boundary)
    v, e, f = len(bm.verts), len(bm.edges), len(bm.faces)
    chi = v - e + f
    bm.free()
    return {"verts": v, "edges": e, "faces": f, "euler": chi,
            "boundary_edges": boundary, "nonmanifold_edges": nonmanifold}


def main():
    if not os.path.exists(GLB):
        raise SystemExit(f"GLB missing: {GLB}")

    raw, magic, version, length, gltf, bin_data = parse_glb(GLB)
    size_bytes = os.path.getsize(GLB)

    check("glb exists and is non-trivial", size_bytes > 100_000, f"{size_bytes} bytes")
    check("glb magic is glTF", magic == 0x46546C67, hex(magic))
    check("glb version is 2", version == 2, version)
    check("glb declared length matches file size", length == len(raw), f"{length} vs {len(raw)}")
    check("glb has JSON and BIN chunks", gltf is not None and len(bin_data) > 0, len(bin_data))
    check("asset version is 2.0", gltf.get("asset", {}).get("version") == "2.0",
          gltf.get("asset", {}).get("version"))

    # Container hygiene -----------------------------------------------------
    buffers = gltf.get("buffers", [])
    check("single embedded binary buffer", len(buffers) == 1 and "uri" not in buffers[0],
          buffers[0].get("byteLength") if buffers else None)
    uris = find_uris(gltf)
    check("no external URIs anywhere in glTF", len(uris) == 0, uris[:4])
    images = gltf.get("images", [])
    check("all images embedded via bufferView", len(images) >= 9 and all("bufferView" in im and "uri" not in im for im in images),
          [(im.get("name"), im.get("mimeType")) for im in images])
    check("no cameras in export", not gltf.get("cameras"), gltf.get("cameras"))
    used_ext = set(gltf.get("extensionsUsed", []))
    check("no lights extension in export", "KHR_lights_punctual" not in used_ext, sorted(used_ext))
    check("no animations or skins in export", not gltf.get("animations") and not gltf.get("skins"),
          {"animations": len(gltf.get("animations", [])), "skins": len(gltf.get("skins", []))})
    check("no draco/meshopt compression (plain glTF)", not any("draco" in str(gltf.get("extensionsRequired", [])).lower()
                                                               or "meshopt" in str(gltf.get("extensionsRequired", [])).lower()
                                                               for _ in [0]),
          gltf.get("extensionsRequired", []))

    # Nodes ------------------------------------------------------------------
    nodes = gltf.get("nodes", [])
    root_node = next((n for n in nodes if n.get("name") == "Hydrophone_H28"), None)
    check("root node Hydrophone_H28 present", root_node is not None)
    mesh_nodes = [(i, n) for i, n in enumerate(nodes) if "mesh" in n]
    mesh_node_names = {n.get("name") for _, n in mesh_nodes}
    check("all expected mesh nodes exported", EXPECTED_MESHES.issubset(mesh_node_names),
          sorted(EXPECTED_MESHES - mesh_node_names))
    check("no unexpected mesh nodes", mesh_node_names.issubset(EXPECTED_MESHES),
          sorted(mesh_node_names - EXPECTED_MESHES))
    group_names = {n.get("name") for n in nodes if "mesh" not in n}
    check("logical assembly groups exported", EXPECTED_GROUPS.issubset(group_names),
          sorted(EXPECTED_GROUPS - group_names))

    def identity_node(n):
        t = n.get("translation", [0, 0, 0])
        r = n.get("rotation", [0, 0, 0, 1])
        s = n.get("scale", [1, 1, 1])
        return ("matrix" not in n
                and all(near(float(v), 0.0, 1e-6) for v in t)
                and all(near(float(v), 0.0, 1e-6) for v in r[:3]) and near(float(r[3]), 1.0, 1e-6)
                and all(near(float(v), 1.0, 1e-6) for v in s))
    non_identity = [n.get("name") for n in nodes if not identity_node(n)]
    check("all exported node transforms are applied/identity", len(non_identity) == 0, non_identity)
    extras = root_node.get("extras", {}) if root_node else {}
    check("root metadata preserved in GLB extras",
          extras.get("model") == "H-28" and extras.get("serial_number") == "0417-2291"
          and extras.get("depth_rating_m") == 500 and extras.get("sensor_length_mm") == 180.0,
          extras)

    # Materials --------------------------------------------------------------
    mats = {m.get("name"): m for m in gltf.get("materials", [])}
    check("all expected materials exported", EXPECTED_MATERIALS.issubset(set(mats)),
          sorted(EXPECTED_MATERIALS - set(mats)))
    mat_problems = []
    for name, mat in mats.items():
        pbr = mat.get("pbrMetallicRoughness", {})
        bcf = pbr.get("baseColorFactor", [1, 1, 1, 1])
        if len(bcf) != 4 or not all(math.isfinite(float(v)) for v in bcf):
            mat_problems.append(f"{name}: bad baseColorFactor")
        for key in ("metallicFactor", "roughnessFactor"):
            if key in pbr and not math.isfinite(float(pbr[key])):
                mat_problems.append(f"{name}: bad {key}")
        if any(float(v) > 0 for v in mat.get("emissiveFactor", [0, 0, 0])):
            mat_problems.append(f"{name}: emissive")
        if mat.get("alphaMode", "OPAQUE") != "OPAQUE":
            mat_problems.append(f"{name}: non-opaque alphaMode")
    check("materials are finite opaque PBR metal-roughness", len(mat_problems) == 0, mat_problems)
    tex_problems = []
    for name, required in TEXTURED_MATERIALS.items():
        m = mats.get(name, {})
        pbr = m.get("pbrMetallicRoughness", {})
        got = set()
        if "baseColorTexture" in pbr:
            got.add("baseColorTexture")
        if "metallicRoughnessTexture" in pbr:
            got.add("metallicRoughnessTexture")
        if "normalTexture" in m:
            got.add("normalTexture")
        missing = required - got
        if missing:
            tex_problems.append(f"{name}: missing {sorted(missing)}")
        for tex_key, holder in (("baseColorTexture", pbr), ("metallicRoughnessTexture", pbr), ("normalTexture", m)):
            if tex_key in holder:
                ti = holder[tex_key].get("index")
                if not isinstance(ti, int) or ti < 0 or ti >= len(gltf.get("textures", [])):
                    tex_problems.append(f"{name}: bad {tex_key} index")
    check("PBR texture maps bound on all textured materials", len(tex_problems) == 0, tex_problems)
    anod = mats.get("M_Hydrophone_Anodized_Black", {}).get("pbrMetallicRoughness", {})
    anod_base = anod.get("baseColorFactor", [1, 1, 1, 1])
    check("anodized finish is genuinely dark", max(anod_base[:3]) < 0.08,
          [round(float(v), 4) for v in anod_base])
    emissive_total = sum(sum(float(v) for v in m.get("emissiveFactor", [0, 0, 0])) for m in mats.values())
    check("no glowing/emissive materials", emissive_total == 0.0, emissive_total)

    # Accessors / primitives ------------------------------------------------
    accessors = gltf.get("accessors", [])
    meshes_json = gltf.get("meshes", [])
    prim_problems = []
    tri_from_json = 0
    prim_count = 0
    for mi, m in enumerate(meshes_json):
        for pi, p in enumerate(m.get("primitives", [])):
            prim_count += 1
            attrs = p.get("attributes", {})
            for req in ("POSITION", "NORMAL", "TEXCOORD_0"):
                if req not in attrs:
                    prim_problems.append(f"{m.get('name')}[{pi}]: missing {req}")
            if "indices" not in p:
                prim_problems.append(f"{m.get('name')}[{pi}]: non-indexed")
                continue
            if p.get("mode", 4) != 4:
                prim_problems.append(f"{m.get('name')}[{pi}]: not triangles")
            ia = accessors[p["indices"]]
            if ia.get("count", 0) % 3 != 0:
                prim_problems.append(f"{m.get('name')}[{pi}]: index count not multiple of 3")
            tri_from_json += ia.get("count", 0) // 3
            if "material" in p and not (0 <= p["material"] < len(gltf.get("materials", []))):
                prim_problems.append(f"{m.get('name')}[{pi}]: bad material index")
            pa = accessors[attrs.get("POSITION", 0)]
            if "min" not in pa or "max" not in pa:
                prim_problems.append(f"{m.get('name')}[{pi}]: POSITION missing min/max")
    check("all primitives indexed triangles with POSITION/NORMAL/TEXCOORD_0", len(prim_problems) == 0,
          prim_problems[:6])
    check("mesh count in JSON is 20", len(meshes_json) == 20, len(meshes_json))
    check("triangle count is suitable for close-up prop", tri_from_json >= 50_000, tri_from_json)

    # Fresh-scene re-import --------------------------------------------------
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=GLB)
    bpy.context.view_layer.update()
    scene_objs = list(bpy.context.scene.objects)
    meshes = {o.name: o for o in scene_objs if o.type == "MESH"}
    empties = {o.name: o for o in scene_objs if o.type == "EMPTY"}
    cams = [o.name for o in scene_objs if o.type == "CAMERA"]
    lights = [o.name for o in scene_objs if o.type == "LIGHT"]
    check("fresh import contains all 20 meshes", set(meshes) == EXPECTED_MESHES,
          sorted(set(meshes) ^ EXPECTED_MESHES))
    check("fresh import contains no cameras or lights", not cams and not lights, {"cameras": cams, "lights": lights})
    check("fresh import preserves assembly groups", EXPECTED_GROUPS.issubset(set(empties)),
          sorted(EXPECTED_GROUPS - set(empties)))
    check("root empty present after import", "Hydrophone_H28" in empties, list(empties))

    if set(meshes) == EXPECTED_MESHES:
        # Transforms.
        non_id = []
        for name, obj in meshes.items():
            loc_ok = all(near(c, 0.0, 1e-5) for c in obj.location)
            scl_ok = all(near(c, 1.0, 1e-5) for c in obj.scale)
            rot_ok = all(near(c, 0.0, 1e-5) for c in obj.rotation_euler)
            if not (loc_ok and scl_ok and rot_ok):
                non_id.append({"name": name, "location": [round(c, 6) for c in obj.location],
                               "rotation": [round(c, 6) for c in obj.rotation_euler],
                               "scale": [round(c, 6) for c in obj.scale]})
        check("imported mesh transforms are applied (no residual rotations/scales)", len(non_id) == 0, non_id[:4])

        # Geometry totals.
        total_v = sum(len(o.data.vertices) for o in meshes.values())
        total_polys = sum(len(o.data.polygons) for o in meshes.values())
        total_tris = 0
        for o in meshes.values():
            o.data.calc_loop_triangles()
            total_tris += len(o.data.loop_triangles)
        check("re-imported triangle count matches GLB JSON", total_tris == tri_from_json,
              {"blender": total_tris, "json": tri_from_json})
        check("re-imported vertex count recorded", total_v > 20_000, {"vertices": total_v, "polygons": total_polys})

        # Dimensions.
        all_pts = []
        body_pts = []
        for name, obj in meshes.items():
            pts = world_verts(obj)
            all_pts.extend(pts)
            if name != "Cable_MarineGrade":
                body_pts.extend(pts)
        bmin, bmax = bounds(body_pts)
        amin, amax = bounds(all_pts)
        sensor_len_mm = (bmax[0] - bmin[0]) * 1000.0
        housing_pts = world_verts(meshes["Housing_MainBarrel"])
        hmin, hmax = bounds(housing_pts)
        housing_dia_mm = max(hmax[1] - hmin[1], hmax[2] - hmin[2]) * 1000.0
        body_width_mm = (bmax[1] - bmin[1]) * 1000.0
        body_height_mm = (bmax[2] - bmin[2]) * 1000.0
        check("sensor length is 180.0 mm (front face to boot tip)", near(sensor_len_mm, 180.0, 0.1),
              round(sensor_len_mm, 3))
        check("main housing diameter is 28.0 mm", near(housing_dia_mm, 28.0, 0.05), round(housing_dia_mm, 3))
        check("body envelope is 28.0 mm high; raised nameplate adds <0.5 mm",
              near(body_height_mm, 28.0, 0.05) and 28.0 < body_width_mm < 28.6,
              {"height_mm": round(body_height_mm, 3), "width_with_plate_mm": round(body_width_mm, 3)})
        check("body end faces are at +/-90 mm on X",
              near(bmin[0] * 1000.0, -90.0, 0.05) and near(bmax[0] * 1000.0, 90.0, 0.05),
              {"min_x_mm": round(bmin[0] * 1000.0, 3), "max_x_mm": round(bmax[0] * 1000.0, 3)})

        # Cable diameter in its straight exit section.
        cable_pts = world_verts(meshes["Cable_MarineGrade"])
        # Control points keep the cable exactly straight from x=80 mm to x=101 mm;
        # x 92.5..98.5 mm is clear of both the boot and the onset of the bend.
        straight = [p for p in cable_pts if 0.0925 < p.x < 0.0985]
        radii = [(p.y * p.y + p.z * p.z) ** 0.5 for p in straight]
        cable_dia_mm = 2.0 * max(radii) * 1000.0 if radii else 0.0
        cable_cv_mm = (max(radii) - min(radii)) * 1000.0 if radii else 999.0
        check("cable diameter is 5.0 mm at the straight exit", near(cable_dia_mm, 5.0, 0.06) and cable_cv_mm < 0.2,
              {"diameter_mm": round(cable_dia_mm, 3), "radial_variation_mm": round(cable_cv_mm, 4),
               "samples": len(straight)})
        cable_len_pts = sorted(p.x for p in cable_pts)
        check("cable extends cleanly beyond the sensor", max(p.x for p in cable_pts) > 0.20,
              {"max_x_mm": round(max(p.x for p in cable_pts) * 1000.0, 1),
               "all_bounds_mm": [round((amax[i] - amin[i]) * 1000.0, 2) for i in range(3)]})

        # Topology.
        topo = {}
        topo_problems = []
        for name, obj in sorted(meshes.items()):
            t = topology(obj)
            topo[name] = t
            if t["boundary_edges"] != 0 or t["nonmanifold_edges"] != 0:
                topo_problems.append({name: t})
        check("every mesh is closed and manifold after welding split normals/UV seams", len(topo_problems) == 0,
              topo_problems[:3])

        guard = topo.get("Acoustic_Guard_PerforatedTube", {})
        genus = (2 - guard.get("euler", 2)) / 2.0
        # A plain hollow sleeve is already a torus (genus 1); every side hole
        # through its wall adds one more handle.
        holes = int(round(genus - 1.0)) if near(genus - 1.0, round(genus - 1.0), 1e-6) else -1
        check("perforated guard has 216 real radial through-holes (genus minus the sleeve bore)",
              holes == EXPECTED_HOLES,
              {"expected_holes": EXPECTED_HOLES, "holes_measured": holes, "topological_genus": genus,
               "euler": guard.get("euler"), "verts": guard.get("verts"), "faces": guard.get("faces")})
        guard_tris = sum(len(p.vertices) - 2 for p in meshes["Acoustic_Guard_PerforatedTube"].data.polygons)
        check("guard hole geometry is substantial", guard_tris > 15_000, guard_tris)

        # Materials and textures after import.
        imported_mats = {m.name for m in bpy.data.materials if m.name.startswith("M_Hydrophone_")}
        check("all 12 hydrophone materials present after import", EXPECTED_MATERIALS.issubset(imported_mats),
              sorted(EXPECTED_MATERIALS - imported_mats))
        imported_images = [im for im in bpy.data.images if im.size[0] > 0]
        check("textures embedded and decoded after import", len(imported_images) >= 9,
              [(im.name, list(im.size)) for im in imported_images])
        node_tex_mats = []
        for name in ("M_Hydrophone_316L_Brushed", "M_Hydrophone_Anodized_Black", "M_Hydrophone_Rubber_Cable"):
            mat = bpy.data.materials.get(name)
            if mat and mat.use_nodes and any(n.type == "TEX_IMAGE" and n.image for n in mat.node_tree.nodes):
                node_tex_mats.append(name)
        check("imported materials reference real image textures", len(node_tex_mats) == 3, node_tex_mats)

        # Mesh origins / hierarchy.
        root = empties.get("Hydrophone_H28")
        mesh_parents = {o.parent.name if o.parent else None for o in meshes.values()}
        check("every mesh is parented into a logical assembly group", EXPECTED_GROUPS.issubset(mesh_parents),
              sorted(mesh_parents))

        summary = {
            "reimport_meshes": len(meshes),
            "reimport_vertices": total_v,
            "reimport_polygons": total_polys,
            "reimport_triangles": total_tris,
            "glb_json_triangles": tri_from_json,
            "glb_json_primitives": prim_count,
            "materials": len(mats),
            "embedded_images": len(images),
            "sensor_length_mm": round(sensor_len_mm, 3),
            "housing_diameter_mm": round(housing_dia_mm, 3),
            "body_width_with_plate_mm": round(body_width_mm, 3),
            "body_height_mm": round(body_height_mm, 3),
            "cable_diameter_mm": round(cable_dia_mm, 3),
            "body_bounds_mm": {"min": [round(v * 1000.0, 3) for v in bmin],
                               "max": [round(v * 1000.0, 3) for v in bmax]},
            "all_bounds_mm": {"min": [round(v * 1000.0, 3) for v in amin],
                              "max": [round(v * 1000.0, 3) for v in amax]},
            "guard_through_holes": holes,
            "guard_triangles": guard_tris,
            "guard_topology": guard,
            "topology": topo,
            "glb_bytes": size_bytes,
            "glb_megabytes": round(size_bytes / (1024.0 * 1024.0), 2),
        }
    else:
        summary = {"glb_bytes": size_bytes}

    failed = [c for c in checks if not c["ok"]]
    report = {
        "glb": GLB,
        "blender_version": bpy.app.version_string,
        "checks": checks,
        "summary": summary,
        "passed": len(failed) == 0,
        "failures": [c["check"] for c in failed],
    }
    with open(REPORT, "w", encoding="utf-8") as fh:
        json.dump(report, fh, indent=2)
    print("VALIDATION", "PASSED" if not failed else "FAILED", f"({len(checks) - len(failed)}/{len(checks)} checks)", flush=True)
    print("report:", REPORT, flush=True)
    if failed:
        sys.exit(1)


if __name__ == "__main__":
    main()
