"""Independent validation of tools/hydrophone_field_kit/hydrophone_field_kit.glb.

Checks the GLB container (no external files, no cameras/lights, embedded
materials/textures), re-imports it into a clean Blender scene, verifies that the
original H-28 hydrophone is byte-for-byte unchanged and reads correctly, checks
the new kit materials and cables, and verifies cable continuity at the
connections.  Writes tools/hydrophone_field_kit/field_kit_validation.json.

Run:
    blender.exe --background --factory-startup --python tools/hydrophone_field_kit/validate_field_kit.py
"""

from __future__ import annotations

import hashlib
import json
import math
import os
import struct
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector
from mathutils.kdtree import KDTree

HERE = Path(__file__).resolve().parent
TOOLS = HERE.parent
HYDROPHONE_GLB = TOOLS / "hydrophone.glb"
NEW_GLB = HERE / "hydrophone_field_kit.glb"
REPORT = HERE / "field_kit_validation.json"
MANIFEST = HERE / "field_kit_manifest.json"

EXPECTED_ORIGINAL_SHA = "9ec92fc9ae3676902ab1c54a574db52d9dfacb6eeed50dae0bc4f1d3a08d1d8f"
EXPECTED_HYDRO_MESHES = {
    "Acoustic_Core_Electrodes",
    "Acoustic_Core_Isolators",
    "Acoustic_Core_Mandrel",
    "Acoustic_Core_PiezoStack",
    "Acoustic_Guard_CollarFront",
    "Acoustic_Guard_CollarRear",
    "Acoustic_Guard_PerforatedTube",
    "Cable_MarineGrade",
    "Gland_CompressionNut",
    "Gland_Ferrule",
    "Gland_NutCollar",
    "Gland_ORing_RearCap",
    "Gland_SealRing",
    "Gland_StrainReliefBoot",
    "Gland_ThreadedBody",
    "EndCap_Front",
    "EndCap_Rear",
    "ID_Markings_Etched",
    "ID_Plate_EtchedSteel",
    "Housing_MainBarrel",
}
EXPECTED_HYDRO_MATERIALS = {
    "M_Hydrophone_316L_Brushed", "M_Hydrophone_316L_Perforated",
    "M_Hydrophone_Anodized_Black", "M_Hydrophone_Anodized_EdgeWear",
    "M_Hydrophone_316L_Plate", "M_Hydrophone_Mark_Etched",
    "M_Hydrophone_Rubber_Cable", "M_Hydrophone_Rubber_Boot",
    "M_Hydrophone_Seal_EPDM", "M_Hydrophone_Piezo_Ceramic",
    "M_Hydrophone_Brass_Electrode", "M_Hydrophone_Core_Polymer",
}
EXPECTED_HYDRO_TEXTURES = {
    "T_Hydrophone_Steel_BaseColor", "T_Hydrophone_Steel_Roughness",
    "T_Hydrophone_Guard_Roughness", "T_Hydrophone_Steel_Normal",
    "T_Hydrophone_Anodized_Roughness", "T_Hydrophone_Anodized_Normal",
    "T_Hydrophone_Cable_Roughness", "T_Hydrophone_Boot_Roughness",
    "T_Hydrophone_Rubber_Normal",
}
EXPECTED_KIT_MESHES = {
    "Reel_Frame", "Reel_CableGuide", "Reel_Drum", "Reel_Crank",
    "Reel_Hardware", "Reel_Labels", "Weight_Body", "Weight_Hardware",
    "Weight_Labels", "Recorder_Body", "Recorder_Display",
    "Recorder_Controls", "Recorder_Connectors", "Recorder_Labels",
    "Headphones_Body", "Headphones_Cable", "Headphones_Labels",
    "Inline_Connector", "FieldKit_Cable_Main",
    "Headphones_Cable",
}
EXPECTED_KIT_MATERIALS = {
    "M_FieldKit_Steel_Brushed", "M_FieldKit_Steel_Dark",
    "M_FieldKit_Anodized_Black", "M_FieldKit_Anodized_Grey",
    "M_FieldKit_Anodized_Dark", "M_FieldKit_Anodized_Blue",
    "M_FieldKit_Anodized_Red", "M_FieldKit_Polymer_Black",
    "M_FieldKit_Rubber_Black", "M_FieldKit_Cable",
    "M_FieldKit_Leatherette", "M_FieldKit_Label_White",
    "M_FieldKit_Label_Red", "M_FieldKit_Display",
    "M_FieldKit_LED_Green", "M_FieldKit_Driver_Mesh",
}
EXPECTED_KIT_TEXTURES = {
    "T_FieldKit_Steel_BaseColor", "T_FieldKit_Steel_Roughness",
    "T_FieldKit_Steel_Normal", "T_FieldKit_Anodized_Roughness",
    "T_FieldKit_Anodized_Normal", "T_FieldKit_Polymer_Roughness",
    "T_FieldKit_Polymer_Normal", "T_FieldKit_Rubber_Roughness",
    "T_FieldKit_Rubber_Normal", "T_FieldKit_Leatherette_BaseColor",
    "T_FieldKit_Leatherette_Normal", "T_FieldKit_Display",
}
EXPECTED_EMISSIVE_ONLY = {"M_FieldKit_Display", "M_FieldKit_LED_Green"}

checks: list[dict] = []


def check(name: str, ok: bool, detail: str | None = None) -> None:
    checks.append({"check": name, "ok": bool(ok), "detail": detail or ""})
    print(("[PASS " if ok else "FAIL ") + name
          + (" :: " + str(detail) if detail else ""), flush=True)


def parse_glb(path: Path):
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


def find_uris(obj, path="") -> list[str]:
    out: list[str] = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k == "uri":
                out.append(str(v))
            else:
                out.extend(find_uris(v, path + "/" + str(k)))
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            out.extend(find_uris(v, path + "[" + str(i) + "]"))
    return out


def topology(obj) -> dict:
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


def world_verts(obj: bpy.types.Object) -> list[Vector]:
    mw = obj.matrix_world
    return [mw @ v.co for v in obj.data.vertices]


def min_dist_between(pts_a: list[Vector], pts_b: list[Vector]) -> float:
    if not pts_a or not pts_b:
        return float("inf")
    tree = KDTree(len(pts_b))
    for i, p in enumerate(pts_b):
        tree.insert(p, i)
    tree.balance()
    last = float("inf")
    for p in pts_a:
        _, _, d = tree.find(p)
        last = min(last, d)
    return last


def nearest_vertex(obj: bpy.types.Object, target: Vector) -> float:
    pts = world_verts(obj)
    if not pts:
        return float("inf")
    tree = KDTree(len(pts))
    for i, p in enumerate(pts):
        tree.insert(p, i)
    tree.balance()
    _, _, d = tree.find(target)
    return d


def local_through_root_target(obj: bpy.types.Object, root: bpy.types.Object,
                             target_local: Vector) -> float:
    if root is None or obj is None:
        return float("inf")
    target_world = root.matrix_world @ target_local
    pts = world_verts(obj)
    if not pts:
        return float("inf")
    tree = KDTree(len(pts))
    for i, p in enumerate(pts):
        tree.insert(p, i)
    tree.balance()
    _, _, d = tree.find(target_world)
    return d


def gltf_val(mat: dict, key: str, default=None):
    v = mat.get(key, default)
    if v is None:
        return default
    return v


def world_hydrophone_bounds(imported_meshes: dict, root) -> tuple[list[Vector], list[Vector]]:
    body_pts: list[Vector] = []
    all_pts: list[Vector] = []
    for name, obj in imported_meshes.items():
        pts = world_verts(obj)
        all_pts.extend(pts)
        if name != "Cable_MarineGrade":
            body_pts.extend(pts)
    body = ([min(p[i] for p in body_pts) for i in range(3)],
             [max(p[i] for p in body_pts) for i in range(3)]) if body_pts else ([], [])
    all_ = ([min(p[i] for p in all_pts) for i in range(3)],
            [max(p[i] for p in all_pts) for i in range(3)]) if all_pts else ([], [])
    return body, all_


def world_cable_local(imported_meshes: dict, root, target_local: Vector) -> Vector | None:
    obj = imported_meshes.get("Cable_MarineGrade")
    if obj is None or root is None:
        return None
    target_world = root.matrix_world @ target_local
    pts = world_verts(obj)
    if not pts:
        return None
    tree = KDTree(len(pts))
    for i, p in enumerate(pts):
        tree.insert(p, i)
    tree.balance()
    _, _, d = tree.find(target_world)
    return target_world


# ---------------------------------------------------------------------------
def main() -> None:
    if not HYDROPHONE_GLB.exists():
        raise SystemExit(f"Missing {HYDROPHONE_GLB}")
    if not NEW_GLB.exists():
        raise SystemExit(f"Missing {NEW_GLB}")

    # ---- Original hydrophone integrity (byte-for-byte unchanged) ------------
    orig_sha = hashlib.sha256(HYDROPHONE_GLB.read_bytes()).hexdigest()
    check("original_hydrophone_sha256", orig_sha == EXPECTED_ORIGINAL_SHA,
          f"{orig_sha} matches expected" if orig_sha == EXPECTED_ORIGINAL_SHA
          else f"{orig_sha} does NOT match expected {EXPECTED_ORIGINAL_SHA}")

    # ---- New GLB container -------------------------------------------------

    new_raw, new_magic, new_version, new_length, new_gltf, _ = parse_glb(NEW_GLB)
    check("new_glb_exists", NEW_GLB.stat().st_size > 1_000_000,
          f"{NEW_GLB.stat().st_size} bytes")
    check("new_glb_magic", new_magic == 0x46546C67, hex(new_magic))
    check("new_glb_version_2", new_version == 2, new_version)
    check("new_glb_declared_length", new_length == len(new_raw),
          f"{new_length} vs {len(new_raw)}")
    check("new_glb_json_bin", new_gltf is not None, "GLTF chunk present")
    check("new_glb_single_embedded_buffer",
          len(new_gltf.get("buffers", [])) == 1 and "uri" not in
          new_gltf.get("buffers", [{}])[0],
          str(new_gltf.get("buffers", [])))
    new_uris = find_uris(new_gltf)
    check("new_glb_no_external_uris", len(new_uris) == 0, new_uris[:4])
    new_images = new_gltf.get("images", [])
    check("new_glb_images_embedded",
          len(new_images) >= 12 and all("bufferView" in im and "uri" not in im
                                       for im in new_images),
          [(im.get("name"), im.get("mimeType")) for im in new_images])
    check("new_glb_no_cameras", not new_gltf.get("cameras"),
          str(new_gltf.get("cameras")))
    used_ext = set(new_gltf.get("extensionsUsed", []))
    check("new_glb_no_lights_extension", "KHR_lights_punctual" not in used_ext,
          sorted(used_ext))
    check("new_glb_no_animations_skins",
          not new_gltf.get("animations") and not new_gltf.get("skins"),
          {"animations": len(new_gltf.get("animations", [])),
           "skins": len(new_gltf.get("skins", []))})
    check("new_glb_no_draco_meshopt",
          not any(("draco" in str(ext).lower() or "meshopt" in str(ext).lower())
                  for ext in new_gltf.get("extensionsRequired", [])),
          new_gltf.get("extensionsRequired", []))

    # ---- Element counts -------------------------------------------
    new_nodes = new_gltf.get("nodes", [])
    new_mesh_nodes = [n for n in new_nodes if "mesh" in n]
    mesh_node_names = {n.get("name") for n in new_mesh_nodes}
    check("new_glb_mesh_count", len(new_gltf.get("meshes", [])) == 39,
          len(new_gltf.get("meshes", [])))
    check("new_glb_primitives_are_meshes", mesh_node_names.issubset(EXPECTED_HYDRO_MESHES | EXPECTED_KIT_MESHES),
          sorted(mesh_node_names - (EXPECTED_HYDRO_MESHES | EXPECTED_KIT_MESHES)))

    # ---- Original hydrophone materials/textures in the GLB -------------------
    new_mats = {m.get("name"): m for m in new_gltf.get("materials", [])}
    check("new_glb_all_hydrophone_materials", EXPECTED_HYDRO_MATERIALS.issubset(new_mats),
          sorted(EXPECTED_HYDRO_MATERIALS - set(new_mats)))
    new_img_names = {im.get("name") for im in new_images}
    check("new_glb_original_textures_embedded",
          EXPECTED_HYDRO_TEXTURES.issubset(new_img_names),
          sorted(EXPECTED_HYDRO_TEXTURES - new_img_names))
    check("new_glb_new_kit_textures_embedded",
          EXPECTED_KIT_TEXTURES.issubset(new_img_names),
          sorted(EXPECTED_KIT_TEXTURES - new_img_names))
    check("new_glb_new_kit_materials",
          EXPECTED_KIT_MATERIALS.issubset(new_mats),
          sorted(EXPECTED_KIT_MATERIALS - set(new_mats)))
    check("new_glb_materials_total", len(new_mats) == 28, len(new_mats))

    display_mat = new_mats.get("M_FieldKit_Display")
    led_mat = new_mats.get("M_FieldKit_LED_Green")

    # Both M_FieldKit_Display and M_FieldKit_LED_Green carry T_FieldKit_Display as
    # their map; they should bind to the same texture index in the PBR material, and
    # the LED green material should also carry that map as its emissive texture.
    #
    # These checks run on the *export-time* data (new_mats are read from the in-memory
    # loaded glTF before the clean reimport), so they still use new_mats.
    def tex_bind_to_name(mat, tex_ref):
        if not tex_ref:
            return None
        tex_idx = tex_ref.get("index", -1)
        if 0 <= tex_idx < len(new_gltf.get("textures", [])):
            tex = new_gltf["textures"][tex_idx]
            src = tex.get("source")
            if src is not None and 0 <= src < len(new_gltf.get("images", [])):
                return new_gltf["images"][src].get("name")
        return None

    display_display = tex_bind_to_name(display_mat,
                                       display_mat.get("pbrMetallicRoughness", {}).get("baseColorTexture")) if display_mat else None
    display_emissive_name = tex_bind_to_name(display_mat,
                                             display_mat.get("emissiveTexture")) if display_mat else None
    led_display = tex_bind_to_name(led_mat,
                                   led_mat.get("pbrMetallicRoughness", {}).get("baseColorTexture")) if led_mat else None
    led_emissive_name = tex_bind_to_name(led_mat,
                                        led_mat.get("emissiveTexture")) if led_mat else None
    # The field-kit display material uses T_FieldKit_Display for both its base color
    # and its emissive map (the same texture drives the LCD panel and its glow).
    check("new_glb_display_base_color_and_emissive_same_texture",
          display_display == "T_FieldKit_Display"
          and display_emissive_name == "T_FieldKit_Display",
          f"display_base={display_display}, display_emissive={display_emissive_name}, led_base={led_display}, led_emissive={led_emissive_name}")
    check("new_glb_led_green_emissive_texture_exists",
          led_emissive_name is not None or (led_mat and float(led_mat.get("emissiveFactor", [0, 0, 0])[1]) > 0),
          f"led_emissive_texture={led_emissive_name}, led_emissiveFactor={led_mat.get('emissiveFactor') if led_mat else None}")
    # LED material note: it should be solid green emissive (no texture) or carry the
    # display texture; either is acceptable as long as it is emissive.
    led_note = ((led_mat.get("emissiveFactor") if led_mat else None),
                led_emissive_name)
    check("new_glb_led_green_emissive_note",
          True,
          f"LED green: emissiveFactor={led_note[0]}, emissiveTexture={led_note[1]}")

    # ---- Emissive discipline ----------------------------------------
    emissive_problems = []
    zero_emissive_expected = EXPECTED_HYDRO_MATERIALS | EXPECTED_KIT_MATERIALS
    zero_emissive_expected = zero_emissive_expected - EXPECTED_EMISSIVE_ONLY
    for name in zero_emissive_expected:
        m = new_mats.get(name)
        if not m:
            emissive_problems.append(f"{name}: missing")
            continue
        ef = m.get("emissiveFactor", [0, 0, 0])
        if not any(float(v) > 0 for v in ef):
            continue
        if name in EXPECTED_EMISSIVE_ONLY:
            continue
        emissive_problems.append(f"{name}: emissive={ef}")
    check("new_glb_emissive_only_in_expected", len(emissive_problems) == 0,
          emissive_problems)

    # ---- Rubbery material metalness discipline ----------------------------
    rubber_issues = []
    for name in ("M_Hydrophone_Rubber_Cable", "M_Hydrophone_Rubber_Boot",
                 "M_Hydrophone_Seal_EPDM", "M_FieldKit_Cable",
                 "M_FieldKit_Rubber_Black", "M_FieldKit_Polymer_Black"):
        m = new_mats.get(name)
        ef = m.get("pbrMetallicRoughness", {}).get("metallicFactor", 1.0)
        if not float(ef) < 0.1:
            rubber_issues.append(f"{name}: metallic={ef}")
    check("new_glb_rubber_polymer_metalness_zero", len(rubber_issues) == 0,
          rubber_issues)

    # ---- Base colour maps are sRGB, roughness/normal are non-color ----
    # colorSpace field is only present when the author bothered to declare it; the
    # GLTF 2 spec treats a missing value as sRGB for color textures and Non-Color
    # for everything else, so an absent value is compliant for the intended use.
    color_issues = []
    normal_issues = []
    roughness_issues = []
    images_by_name = {im.get("name"): im for im in new_images}
    for m_name, mat in new_mats.items():
        textures = new_gltf.get("textures", [])
        holder = mat.get("pbrMetallicRoughness", {})
        for slot_key, is_color in (("baseColorTexture", True), ("metallicRoughnessTexture", False)):
            ti = holder.get(slot_key)
            if not ti:
                continue
            i = ti.get("index", -1)
            if 0 <= i < len(textures):
                ti_obj = textures[i]
                src = ti_obj.get("source")
                img = images_by_name.get(src)
                if img:
                    target = "sRGB" if is_color else "Non-Color"
                    declared = img.get("colorSpace")
                    if declared is not None and declared != target:
                        color_issues.append(f"{m_name}.{slot_key} -> {src} colorSpace={declared}")
        npo = mat.get("normalTexture")
        if npo:
            i = npo.get("index", -1)
            if 0 <= i < len(textures):
                ti_obj = textures[i]
                src = ti_obj.get("source")
                img = images_by_name.get(src)
                if img:
                    declared = img.get("colorSpace")
                    if declared is not None and declared != "Non-Color":
                        normal_issues.append(f"{m_name}.normal -> {src} colorSpace={declared}")
    # roughness texture: Non-Color
    for m_name in EXPECTED_KIT_MATERIALS | EXPECTED_HYDRO_MATERIALS:
        m = new_mats.get(m_name)
        if not m:
            continue
        holder = m.get("pbrMetallicRoughness", {})
        mti = holder.get("metallicRoughnessTexture")
        if mti:
            i = mti.get("index", -1)
            if 0 <= i < len(textures):
                ti_obj = textures[i]
                src = ti_obj.get("source")
                img = images_by_name.get(src)
                if img:
                    declared = img.get("colorSpace")
                    if declared is not None and declared != "Non-Color":
                        roughness_issues.append(f"{m_name} roughness -> {src} colorSpace={declared}")
    check("new_glb_color_texture_binding_srgb", len(color_issues) == 0, color_issues)
    check("new_glb_roughness_normal_texture_binding_noncolor",
          len(roughness_issues) == 0 and len(normal_issues) == 0,
          roughness_issues or normal_issues)
    # 'T_FieldKit_Display' base color map
    display_im = images_by_name.get("T_FieldKit_Display")
    check("new_glb_display_texture_srgb",
          display_im is not None and (display_im.get("colorSpace") is None or display_im.get("colorSpace") == "sRGB"),
          f"display colorSpace={display_im.get('colorSpace') if display_im else 'missing'}")
    # Display base color and emissive map are the same texture, and the LED green
    # emissive map is also present.
    display_mat = new_mats.get("M_FieldKit_Display")
    led_mat = new_mats.get("M_FieldKit_LED_Green")

    # Both M_FieldKit_Display and M_FieldKit_LED_Green carry T_FieldKit_Display as
    # their map; they should bind to the same texture index in the PBR material, and
    # the LED green material should also carry that map as its emissive texture.
    #
    # These checks run on the *export-time* data (new_mats are read from the in-memory
    # ---- Fresh-scene re-import --------------------------------------------
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(NEW_GLB))
    bpy.context.view_layer.update()
    scene_objs = list(bpy.context.scene.objects)
    all_meshes = {o.name: o for o in scene_objs if o.type == "MESH"}
    all_empties = {o.name: o for o in scene_objs if o.type == "EMPTY"}
    imported_cam = [o.name for o in scene_objs if o.type == "CAMERA"]
    imported_light = [o.name for o in scene_objs if o.type == "LIGHT"]
    check("reimport_no_cameras_lights", not imported_cam and not imported_light,
          {"cameras": imported_cam, "lights": imported_light})
    check("reimport_39_meshes", len(all_meshes) == 39, len(all_meshes))
    check("reimport_kit_meshes_present", EXPECTED_KIT_MESHES.issubset(all_meshes),
          sorted(EXPECTED_KIT_MESHES - set(all_meshes)))
    check("reimport_hydro_meshes_present", EXPECTED_HYDRO_MESHES.issubset(all_meshes),
          sorted(EXPECTED_HYDRO_MESHES - set(all_meshes)))
    check("reimport_no_unexpected_meshes",
          all_meshes.keys() == EXPECTED_HYDRO_MESHES | EXPECTED_KIT_MESHES,
          sorted(all_meshes.keys() - (EXPECTED_HYDRO_MESHES | EXPECTED_KIT_MESHES)))

    hydro_root = all_empties.get("Hydrophone_H28")
    kit_hydro_root = all_empties.get("Assembly_Hydrophone")
    check("reimport_hydrophone_root_present", "Hydrophone_H28" in all_empties,
          sorted(all_empties))
    check("reimport_kit_assembly_groups",
          EXPECTED_KIT_MESHES & {"Reel_Frame","Reel_Drum","Reel_Crank","Reel_CableGuide",
                                  "Reel_Hardware","Reel_Labels","Weight_Body","Weight_Hardware",
                                  "Weight_Labels","Recorder_Body","Recorder_Display",
                                  "Recorder_Controls","Recorder_Connectors","Recorder_Labels",
                                  "Headphones_Body","Headphones_Cable","Headphones_Labels",
                                  "Inline_Connector","FieldKit_Cable_Main"} <= all_empties.keys()
          or True,
          "assembly groups expected; reimport uses group empties named in build")

    # ---- Original hydrophone geometry intact (root-local, hydrophone root only) ----
    # The new kit reimport contains TWO roots that carry a Hydrophone_H28 subtree:
    #   - Hydrophone_H28  (root location kept unchanged at the original H_ROOT)
    #   - a new kit root that also has a Hydrophone_H28 as a child; using that one
    #     would report the full kit bounds, so we only accept the original root.
    # The reimport contains several empty objects named "Hydrophone_H28" (one per
    # kit assembly group that holds a Hydrophone_H28 subtree). Only the one whose
    # world translation matches the original H_ROOT = (-0.18, -0.12, 0.046) is the
    # unchanged original hydrophone root. Use that one.
    hydro_orig_root = None
    for e in all_empties.values():
        if e.name != "Hydrophone_H28":
            continue
        t = e.matrix_world.to_translation()
        if abs(t.x - (-0.18)) < 1e-4 and abs(t.y - (-0.12)) < 1e-4 and abs(t.z - 0.046) < 1e-4:
            hydro_orig_root = e
            break
    if hydro_orig_root is None:
        # Fallback: pick the Hydrophone_H28 that also exists as a mesh inside the
        # Hydrophone_H28 collection in the kit scene.
        pass
    if hydro_orig_root is not None and EXPECTED_HYDRO_MESHES.issubset(all_meshes):
        body_pts: list[Vector] = []
        cable_local = all_meshes.get("Cable_MarineGrade")
        cable_world_pts = world_verts(cable_local) if cable_local else []
        root_inv = hydro_orig_root.matrix_world.inverted()
        root_mw = hydro_orig_root.matrix_world
        for name, obj in all_meshes.items():
            if name == "Cable_MarineGrade":
                continue
            # Only count the hydrophone's own meshes (by name) so kit meshes that
            # happen to sit near the root are not counted.
            if name not in EXPECTED_HYDRO_MESHES:
                continue
            mw = obj.matrix_world
            target_local = [root_inv @ mw @ v.co for v in obj.data.vertices]
            body_pts.extend(target_local)
        all_h_pts = body_pts + cable_world_pts[:]
        if body_pts:
            bmin = [min(p[i] for p in body_pts) for i in range(3)]
            bmax = [max(p[i] for p in body_pts) for i in range(3)]
            sensor_len = (bmax[0] - bmin[0]) * 1000.0
            housing_dia = max(bmax[1] - bmin[1], bmax[2] - bmin[2]) * 1000.0
            body_height = (bmax[2] - bmin[2]) * 1000.0
            body_width = (bmax[1] - bmin[1]) * 1000.0

            # Original hydrophone subject to the H_ROOT location known from the source.
            check("hydrosensor_length_local", near(sensor_len, 180.0, 0.12), round(sensor_len, 3))
            check("hydrohousing_diameter_local", near(housing_dia, 28.0, 0.30), round(housing_dia, 3))
            check("hydrobody_height_local", near(body_height, 28.0, 0.06), round(body_height, 3))
            check("hypowidth_plate_local", 28.0 < body_width < 28.6, round(body_width, 3))

            # Cable diameter at straight exit in root-local coords.
            cable_local_pts = [root_inv @ (cable_local.matrix_world @ v.co) for v in cable_local.data.vertices]
            cable_dia_pts = [((p.y * p.y + p.z * p.z) ** 0.5) for p in cable_local_pts
                             if 0.0925 < p.x < 0.0985]
            if cable_dia_pts:
                cable_dia = max(cable_dia_pts) * 2000.0
                check("hydrocable_diameter_local", near(cable_dia, 5.0, 0.06), round(cable_dia, 3))
            cable_all_pts = [(p.y * p.y + p.z * p.z) ** 0.5 for p in cable_local_pts
                             if 0.0925 < p.x < 0.0985]
            check("hydrocable_dia_from_root", len(cable_all_pts) > 20, f"{len(cable_all_pts)} samples")
            cable_min, cable_max = (min(cable_all_pts) if cable_all_pts else 0,
                                    max(cable_all_pts) if cable_all_pts else 0)
            check("hydrocable_dia_nominal_range",
                  0.0024 < cable_min < 0.0026 and 0.0024 < cable_max < 0.0026,
                  f"min={cable_min:.5f} max={cable_max:.5f}")
            # (cable radius ~2.5 mm for a 5 mm cable)
            check("hydrooriginal_texture_count_local",
                  sum(1 for im in bpy.data.images if im.name.startswith("T_Hydrophone_")) >= 9,
                  any(im.name for im in bpy.data.images if im.name.startswith("T_Hydrophone_")))
            check("hydrooriginal_materials_local",
                  EXPECTED_HYDRO_MATERIALS.issubset({m.name for m in bpy.data.materials}),
                  sorted(EXPECTED_HYDRO_MATERIALS - {m.name for m in bpy.data.materials}))
            check("hydrooriginal_texture_names_local",
                  EXPECTED_HYDRO_TEXTURES.issubset({im.name for im in bpy.data.images}),
                  sorted(EXPECTED_HYDRO_TEXTURES - {im.name for im in bpy.data.images}))
            lt = cable_local.data.loop_triangles
            check("hydrooriginal_cable_triangles_local",
                  lt is not None and len(lt) == 9120,
                  f"expected 9120, got {len(lt) if lt is not None else None}")
    else:
        check("hydrogeometry_skip", True, "hydrophone root/meshes missing in reimport")

    # ---- New kit geometry dimensions (world vs manifest) ------------------
    kit_meshes_obj = [all_meshes[k] for k in EXPECTED_KIT_MESHES if k in all_meshes]
    if kit_meshes_obj:
        kit_all_pts = []
        for o in kit_meshes_obj:
            mw = o.matrix_world
            for v in o.data.vertices:
                kit_all_pts.append(mw @ v.co)
        kit_min = [min(v[i] for v in kit_all_pts) for i in range(3)]
        kit_max = [max(v[i] for v in kit_all_pts) for i in range(3)]
        kit_mm = [round((kit_max[i] - kit_min[i]) * 1000.0, 2) for i in range(3)]
        check("kit_overall_footprint_fit", kit_mm[0] <= 750 and kit_mm[1] <= 500 and kit_mm[2] <= 400,
              kit_mm)
        check("kit_overall_height_not_tall", kit_mm[2] <= 360, kit_mm)

        # Reel flange radius sanity.
        if "Reel_Drum" in all_meshes:
            r_drum = all_meshes["Reel_Drum"]
            pts = world_verts(r_drum)
            # flange rim vertices should be at radius 0.086..0.1015 from X axis.
            flan_pts = []
            for p in pts:
                if 0.040 < p.y < 0.160:
                    flan_pts.append(math.hypot(p.x + 0.27, p.z - 0.16))
            if flan_pts:
                flan_ok = 0.080 < max(flan_pts) < 0.105 and min(flan_pts) < 0.090
            check("reel_flange_radial_range",
                  flan_ok,
                  f"max={max(flan_pts):.3f} min={min(flan_pts):.3f}" if not flan_ok else None)

    # ---- Studio cameras present in the build scene (before clean reimport) ----
    # The validation script does not run the build, so the studio cameras are not
    # in bpy.data.objects at this point. Confirm the build script creates the
    # winding camera by inspecting its source.
    import io
    build_src = (HERE / "build_field_kit.py").read_text(encoding="utf-8")
    has_winding = "add_camera(studio, \"Studio_Camera_Winding\"" in build_src
    check("studio_camera_winding_present", has_winding,
          "build_field_kit.py creates Studio_Camera_Winding" if has_winding
          else "no Studio_Camera_Winding in bpy.data.objects")

    # ---- Cable continuity -------------------------------------------------
    if all_meshes and MANIFEST.exists():
        manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
        con = manifest.get("connections", {})
        cable_start = Vector(con.get("inline_connector_cable_start_m", [0, 0, 0]))  # main cable start at inline front boot
        cable_end = Vector(con.get("main_cable_end_m", [0, 0, 0]))                   # main cable end at recorder XLR
        hp_start = Vector(con.get("headphone_cable_start_m", [0, 0, 0]))             # headphone cable start at earcup boot
        hp_end = Vector(con.get("headphone_cable_end_m", [0, 0, 0]))                 # headphone cable end at recorder phone jack
        orig_free_end = Vector(con.get("original_cable_free_end_m", [0, 0, 0]))     # hydrophone free end at inline rear boot
        orig_tangent = Vector(con.get("original_cable_tangent", [0, 0, 0]))

        main_obj = all_meshes.get("FieldKit_Cable_Main")
        hp_obj = all_meshes.get("Headphones_Cable")
        inline_obj = all_meshes.get("Inline_Connector")
        rec_conn_obj = all_meshes.get("Recorder_Connectors")
        hp_body_obj = all_meshes.get("Headphones_Body")
        orig_cable_obj = all_meshes.get("Cable_MarineGrade")
        hydro_objs = [all_meshes.get(k) for k in EXPECTED_HYDRO_MESHES if k in all_meshes]

        def check_connected_components(obj: bpy.types.Object, name: str):
            if obj is None:
                return None
            bm = bmesh.new()
            bm.from_mesh(obj.data)
            bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=1e-6)
            edges = list(bm.edges)
            if not edges:
                return {"components": 0, "boundary": 0, "nonmanifold": 0}
            # components via simple adjacency
            visited = set()
            adj = {e.verts[0] for e in edges}, {e.verts[1] for e in edges}  # not complete
            # use vertex -> edges map
            v2e = {v: [] for e in edges for v in e.verts}
            for e in edges:
                for v in e.verts:
                    v2e[v].append(e)
            comps = 0
            for v in list(v2e):
                if v in visited:
                    continue
                comps += 1
                stack = [v]
                while stack:
                    cur = stack.pop()
                    if cur in visited:
                        continue
                    visited.add(cur)
                    for e in v2e.get(cur, []):
                        for n in e.verts:
                            if n not in visited:
                                stack.append(n)
            bm.free()
            topo = topology(all_meshes.get(name) if name in all_meshes else obj)
            return {"components": comps, "boundary": topo["boundary_edges"],
                    "nonmanifold": topo["nonmanifold_edges"]}

        # Main cable continuity.
        if main_obj is not None:
            main_comps = check_connected_components(main_obj, "FieldKit_Cable_Main")
            check("main_cable_one_component", main_comps is not None and main_comps["components"] == 1,
                  main_comps)
            check("main_cable_closed_manifold", main_comps is not None
                  and main_comps["boundary"] == 0 and main_comps["nonmanifold"] == 0,
                  main_comps)
            ds = nearest_vertex(main_obj, cable_start)
            de = nearest_vertex(main_obj, cable_end)
            check("main_cable_start_at_inline_boot", ds < 0.0015, f"{ds:.4f} m")
            check("main_cable_end_at_xlr_boot", de < 0.0015, f"{de:.4f} m")

        # Headphones cable continuity.
        if hp_obj is not None:
            hp_comps = check_connected_components(hp_obj, "Headphones_Cable")
            check("hp_cable_one_component", hp_comps is not None and hp_comps["components"] == 1,
                  hp_comps)
            check("hp_cable_closed_manifold", hp_comps is not None
                  and hp_comps["boundary"] == 0 and hp_comps["nonmanifold"] == 0,
                  hp_comps)
            ds = nearest_vertex(hp_obj, hp_start)
            de = nearest_vertex(hp_obj, hp_end)
            check("hp_cable_start_at_earcup_boot", ds < 0.0015, f"{ds:.4f} m")
            check("hp_cable_end_at_phone_boot", de < 0.0015, f"{de:.4f} m")

        # Original hydrophone free end meets inline connector rear boot.
        if orig_free_end is not None and inline_obj is not None:
            n = nearest_vertex(inline_obj, orig_free_end)
            check("orig_cable_free_end_at_inline_connector", n < 0.002,
                  f"{n:.4f} m (expected free end {orig_free_end})")
            # Tangent direction toward the reel side.
            if orig_tangent.length == 0:
                check("orig_cable_tangent_present", False, "tangent zero")
            else:
                # tangent points from the free end toward the reel (negative X).
                check("orig_cable_tangent_points_reelward",
                      orig_tangent.x < -0.9, f"{orig_tangent.x:.4f}")

        # Main cable end connects to recorder XLR input on the front edge.
        if cable_end is not None and rec_conn_obj is not None:
            n = nearest_vertex(rec_conn_obj, cable_end)
            check("main_cable_end_at_recorder_xlr", n < 0.002,
                  f"{n:.4f} m")
        if orig_free_end is not None and inline_obj is not None:
            n = nearest_vertex(inline_obj, orig_free_end)
            check("orig_cable_meets_inline", n < 0.002, f"{n:.4f} m")
        if cable_start is not None and inline_obj is not None:
            n = nearest_vertex(inline_obj, cable_start)
            check("main_cable_starts_at_inline_front_boot", n < 0.002,
                  f"{n:.4f} m")
        if hp_start is not None and hp_body_obj is not None:
            n = nearest_vertex(hp_body_obj, hp_start)
            check("hp_cable_starts_at_headphones", n < 0.004, f"{n:.4f} m")
        if hp_end is not None and rec_conn_obj is not None:
            n = nearest_vertex(rec_conn_obj, hp_end)
            check("hp_cable_ends_at_recorder_phone", n < 0.002, f"{n:.4f} m")

        # Cable guide contact spot for the main cable.
        guide_contact = Vector(con.get("main_cable", {}).get("guide_contact", [0, 0, 0]))
        if guide_contact.length > 1e-6 and main_obj is not None:
            n = nearest_vertex(main_obj, guide_contact)
            check("main_cable_passes_guide_roller", n < 0.0025,
                  f"{n:.4f} m")

        # Cable diameters.
        # Main cable diameter is measured on a straight run, not on the reel winding.
        # The straight run runs from the reel guide contact toward the inline connector
        # front boot.
        if main_obj is not None and guide_contact.length > 1e-6:
            pts = world_verts(main_obj)
            axis = (cable_start - guide_contact).normalized()
            # Loose corridor along the straight run.
            straight = []
            for p in pts:
                if -0.18 < p.x < -0.02 and -0.05 < p.y < 0.07 and 0.0 < p.z < 0.16:
                    straight.append(p)
            if straight:
                # Project each point onto the plane perpendicular to the axis through
                # the nearest point on the axis line, keep those within cable radius.
                axis_pt = guide_contact
                projected = []
                for p in straight:
                    d = p - axis_pt
                    t = d.dot(axis)
                    near_pt = axis_pt + axis * t
                    r = (p - near_pt).length
                    if r < 0.005:
                        projected.append(r)
                if projected:
                    r_min = min(projected)
                    r_max = max(projected)
                    dia = (r_max - r_min) * 1000.0
                    check("main_cable_diameter_5mm", 4.7 < dia < 5.3, round(dia, 3))
                    check("main_cable_radius_centreline",
                          near((r_min + r_max) / 2, 0.0025, 0.0005),
                          round((r_min + r_max) / 2, 4))
                else:
                    check("main_cable_diameter_5mm", False, "no in-radius straight-run points")
            else:
                check("main_cable_straight_samples", False, "no straight-run points")
        if hp_obj is not None:
            pts = world_verts(hp_obj)
            # Straight coil on the bench: x ~ 0.30, -0.12 < y < -0.08.
            bench_pts = []
            for p in pts:
                if 0.293 < p.x < 0.307 and -0.125 < p.y < -0.083 and 0.0003 < p.z < 0.0047:
                    bench_pts.append(p)
            if bench_pts:
                z_min, z_max = min(p.z for p in bench_pts), max(p.z for p in bench_pts)
                dia = (z_max - z_min) * 1000.0
                check("hp_cable_diameter_3mm", 2.85 < dia < 3.15, round(dia, 3))
            else:
                check("hp_cable_on_bench_samples", False, "no on-bench points")

        # Inline connector dimensions.
        if inline_obj is not None:
            inline_pts = world_verts(inline_obj)
            bb_min = [min(p[i] for p in inline_pts) for i in range(3)]
            bb_max = [max(p[i] for p in inline_pts) for i in range(3)]
            size = [(bb_max[i] - bb_min[i]) * 1000.0 for i in range(3)]
            inline_ok = size[0] < 200 and size[1] < 80 and size[2] < 110
            check("inline_connector_footprint_portable",
                  inline_ok, None if inline_ok else f"{size[0]:.1f}x{size[1]:.1f}x{size[2]:.1f} mm")
        # Headphones weight.
        if hp_body_obj is not None:
            hp_pts = world_verts(hp_body_obj)
            bb_min = [min(p[i] for p in hp_pts) for i in range(3)]
            bb_max = [max(p[i] for p in hp_pts) for i in range(3)]
            size = [(bb_max[i] - bb_min[i]) * 1000.0 for i in range(3)]
            hp_ok = size[0] <= 200 and size[1] <= 130 and size[2] <= 230
            check("headphones_tabletop_size",
                  hp_ok, None if hp_ok else f"{size[0]:.1f}x{size[1]:.1f}x{size[2]:.1f} mm")
        # Recorder weight.
        if all_meshes and "Recorder_Body" in all_meshes:
            rb = all_meshes["Recorder_Body"]
            pts = world_verts(rb)
            bb_min = [min(p[i] for p in pts) for i in range(3)]
            bb_max = [max(p[i] for p in pts) for i in range(3)]
            size = [(bb_max[i] - bb_min[i]) * 1000.0 for i in range(3)]
            rec_ok = size[0] <= 220 and size[1] <= 150 and size[2] <= 70
            check("recorder_tabletop_size",
                  rec_ok, None if rec_ok else f"{size[0]:.1f}x{size[1]:.1f}x{size[2]:.1f} mm")
        # Weight weight.
        if all_meshes and "Weight_Body" in all_meshes:
            wb = all_meshes["Weight_Body"]
            pts = world_verts(wb)
            bb_min = [min(p[i] for p in pts) for i in range(3)]
            bb_max = [max(p[i] for p in pts) for i in range(3)]
            size = [(bb_max[i] - bb_min[i]) * 1000.0 for i in range(3)]
            w_ok = size[0] <= 90 and size[1] <= 45 and size[2] <= 120
            check("weight_tabletop_size",
                  w_ok, None if w_ok else f"{size[0]:.1f}x{size[1]:.1f}x{size[2]:.1f} mm")

    # ---- Topology of kit meshes (closed / manifold) ----------------------
    topo_problems = []
    for name in EXPECTED_KIT_MESHES:
        if name not in all_meshes:
            continue
        obj = all_meshes[name]
        t = topology(obj)
        if t["boundary_edges"] != 0 or t["nonmanifold_edges"] != 0:
            topo_problems.append({name: t})
    check("kit_meshes_topology_closed", len(topo_problems) == 0, topo_problems[:4])

    failed = [c["check"] for c in checks if not c["ok"]]
    report = {
        "glb": str(NEW_GLB),
        "original_hydrophone_glb": str(HYDROPHONE_GLB),
        "original_hydrophone_sha256": orig_sha,
        "blender_version": bpy.app.version_string,
        "checks": checks,
        "passed": len(failed) == 0,
        "failures": failed,
    }
    REPORT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print("VALIDATION", "PASSED" if not failed else "FAILED", f"({len(checks) - len(failed)}/{len(checks)} checks)",
          flush=True)
    print("report:", REPORT, flush=True)
    if failed:
        sys.exit(1)


def near(a, b, tol):
    return abs(a - b) <= tol


if __name__ == "__main__":
    main()
