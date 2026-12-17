"""
Upgrade InvestigatorRig Mat_Skin with Weathered Aged Character Skin (Phase 2A).

Bakes seamless 3D box-projected micro-surface maps (2048x2048) onto
Investigator_Body's existing untouched UVMap in Blender Cycles, composites
high-pass weathered detail and micro-AO onto the preserved Brazilian skin
albedo, packs a calibrated tangent-space OpenGL normal map and roughness map,
and surgically patches Mat_Skin in public/objects/investigator/investigator-surveyor.glb
without altering geometry, UVs, skeleton, skin weights, animations, or other materials.

Usage:
  blender -b --python-exit-code 1 --python scripts/assets/upgrade_investigator_skin_p2a.py
"""

from __future__ import annotations

import json
import os
import shutil
import struct
import sys

import bpy
import numpy as np

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
BACKUP_GLB = os.path.join(REPO_ROOT, "characters", "investigator", "backups", "investigator-surveyor.pre-phase2a.glb")
BACKUP_SKIN = os.path.join(REPO_ROOT, "characters", "investigator", "backups", "Mat_Skin_BaseColor.pre-phase2a.png")
OUT_GLB = os.path.join(REPO_ROOT, "public", "objects", "investigator", "investigator-surveyor.glb")
SRC_TEX_DIR = os.path.join(REPO_ROOT, "characters", "investigator", "textures", "weathered-aged-character-skin")
OUT_TEX_DIR = os.path.join(REPO_ROOT, "characters", "investigator", "textures", "investigator_skin_p2a")

BAKE_RES = 2048
TRIPLANAR_SCALE = 8.333  # Match authored 0.12m x 0.12m physical skin tile cleanly
BUMP_DISTANCE = 0.0020   # Subtle ~0.32mm organic pore/crease relief (avoids leathery cracks)
BUMP_STRENGTH = 0.48
NORMAL_EXPORT_SCALE = 0.38
BASE_DETAIL_STRENGTH = 0.14
AO_DETAIL_STRENGTH = 0.08
ROUGHNESS_TARGET_MEAN = 0.50
ROUGHNESS_CONTRAST = 0.85


def srgb_to_linear(arr: np.ndarray) -> np.ndarray:
    a = np.clip(arr, 0.0, 1.0)
    return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)


def linear_to_srgb(arr: np.ndarray) -> np.ndarray:
    a = np.clip(arr, 0.0, 1.0)
    return np.where(a <= 0.0031308, a * 12.92, 1.055 * (a ** (1.0 / 2.4)) - 0.055)


def extract_backup_base_skin(glb_path: str, out_png: str) -> None:
    with open(glb_path, "rb") as f:
        data = f.read()
    jlen = struct.unpack_from("<I", data, 12)[0]
    g = json.loads(data[20 : 20 + jlen].decode("utf-8"))
    blen = struct.unpack_from("<I", data, 20 + jlen)[0]
    bin_d = data[28 + jlen : 28 + jlen + blen]
    skin_im = next(im for im in g["images"] if im.get("name") == "Mat_Skin_BaseColor")
    bv = g["bufferViews"][skin_im["bufferView"]]
    off = bv.get("byteOffset", 0)
    os.makedirs(os.path.dirname(out_png), exist_ok=True)
    with open(out_png, "wb") as out:
        out.write(bin_d[off : off + bv["byteLength"]])


def setup_cycles_cpu():
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 16
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.use_denoising = False
    scene.cycles.bake_type = "EMIT"
    scene.render.bake.margin = 16
    scene.render.bake.margin_type = "EXTEND"
    scene.render.bake.use_selected_to_active = False
    scene.render.bake.use_clear = True
    try:
        scene.view_settings.view_transform = "Standard"
    except Exception:
        pass


def make_bake_image(name: str, colorspace: str, is_float: bool = False) -> bpy.types.Image:
    img = bpy.data.images.new(name, width=BAKE_RES, height=BAKE_RES, alpha=False, float_buffer=is_float)
    img.colorspace_settings.name = colorspace
    return img


def bake_box_maps() -> dict[str, str]:
    os.makedirs(OUT_TEX_DIR, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=BACKUP_GLB)

    body = bpy.data.objects.get("Investigator_Body")
    if body is None or body.type != "MESH":
        raise RuntimeError("Investigator_Body mesh not found in GLB")

    # Bake in clean rest pose with Armature disabled so TexCoord.Object is unposed.
    for mod in body.modifiers:
        if mod.type == "ARMATURE":
            mod.show_viewport = False
            mod.show_render = False

    bpy.ops.object.select_all(action="DESELECT")
    body.select_set(True)
    bpy.context.view_layer.objects.active = body

    setup_cycles_cpu()

    mat = bpy.data.materials.new("Temp_Skin_Triplanar_Bake")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out_node = nt.nodes.new("ShaderNodeOutputMaterial")
    out_node.location = (650, 0)

    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (320, -120)
    emit = nt.nodes.new("ShaderNodeEmission")
    emit.location = (320, 140)

    tc = nt.nodes.new("ShaderNodeTexCoord")
    tc.location = (-750, 0)
    mapping = nt.nodes.new("ShaderNodeMapping")
    mapping.location = (-550, 0)
    mapping.inputs["Scale"].default_value = (TRIPLANAR_SCALE, TRIPLANAR_SCALE, TRIPLANAR_SCALE)
    nt.links.new(tc.outputs["Object"], mapping.inputs["Vector"])

    def load_box_tex(filename: str, colorspace: str, y_loc: int) -> bpy.types.ShaderNodeTexImage:
        path = os.path.join(SRC_TEX_DIR, filename)
        img = bpy.data.images.load(path, check_existing=False)
        img.colorspace_settings.name = colorspace
        node = nt.nodes.new("ShaderNodeTexImage")
        node.image = img
        node.projection = "BOX"
        node.projection_blend = 0.35
        node.location = (-280, y_loc)
        nt.links.new(mapping.outputs["Vector"], node.inputs["Vector"])
        return node

    tex_height = load_box_tex("weathered-aged-character-skin_Height.png", "Non-Color", 260)
    tex_base = load_box_tex("weathered-aged-character-skin_BaseColor.png", "sRGB", 0)
    tex_ao = load_box_tex("weathered-aged-character-skin_AO.png", "Non-Color", -240)
    tex_rough = load_box_tex("weathered-aged-character-skin_Roughness.png", "Non-Color", -480)

    bump = nt.nodes.new("ShaderNodeBump")
    bump.location = (40, 260)
    bump.inputs["Strength"].default_value = BUMP_STRENGTH
    bump.inputs["Distance"].default_value = BUMP_DISTANCE
    nt.links.new(tex_height.outputs["Color"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    bake_target = nt.nodes.new("ShaderNodeTexImage")
    bake_target.location = (320, -400)
    for n in nt.nodes:
        n.select = False
    bake_target.select = True
    nt.nodes.active = bake_target

    body.data.materials.clear()
    body.data.materials.append(mat)

    out_paths: dict[str, str] = {}

    # 1. Bake tangent-space normal map (+X, +Y, +Z OpenGL)
    nt.links.new(bsdf.outputs["BSDF"], out_node.inputs["Surface"])
    norm_img = make_bake_image("raw_normal", "Non-Color", is_float=True)
    bake_target.image = norm_img
    bpy.context.scene.cycles.bake_type = "NORMAL"
    bpy.context.scene.render.bake.normal_space = "TANGENT"
    bpy.context.scene.render.bake.normal_r = "POS_X"
    bpy.context.scene.render.bake.normal_g = "POS_Y"
    bpy.context.scene.render.bake.normal_b = "POS_Z"
    bpy.ops.object.bake(type="NORMAL")
    norm_path = os.path.join(OUT_TEX_DIR, "raw_normal.png")
    norm_img.filepath_raw = norm_path
    norm_img.file_format = "PNG"
    norm_img.save()
    out_paths["normal"] = norm_path

    # 2. Bake scalar/color maps via EMIT
    for l in list(nt.links):
        if l.to_node == out_node:
            nt.links.remove(l)
    nt.links.new(emit.outputs["Emission"], out_node.inputs["Surface"])
    bpy.context.scene.cycles.bake_type = "EMIT"

    emit_jobs = [
        ("detail_color", tex_base, "sRGB", "raw_detail_color.png"),
        ("ao", tex_ao, "Non-Color", "raw_ao.png"),
        ("roughness", tex_rough, "Non-Color", "raw_roughness.png"),
    ]
    for key, src_node, cs, fname in emit_jobs:
        for l in list(nt.links):
            if l.to_node == emit:
                nt.links.remove(l)
        nt.links.new(src_node.outputs["Color"], emit.inputs["Color"])
        img = make_bake_image(f"raw_{key}", cs, is_float=False)
        bake_target.image = img
        bpy.ops.object.bake(type="EMIT")
        out_p = os.path.join(OUT_TEX_DIR, fname)
        img.filepath_raw = out_p
        img.file_format = "PNG"
        img.save()
        out_paths[key] = out_p

    # 3. Bake UV coverage mask (1 inside active skin islands + margin, 0 elsewhere)
    for l in list(nt.links):
        if l.to_node == emit:
            nt.links.remove(l)
    emit.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    mask_img = make_bake_image("raw_mask", "Non-Color", is_float=False)
    bake_target.image = mask_img
    bpy.ops.object.bake(type="EMIT")
    mask_path = os.path.join(OUT_TEX_DIR, "raw_mask.png")
    mask_img.filepath_raw = mask_path
    mask_img.file_format = "PNG"
    mask_img.save()
    out_paths["mask"] = mask_path

    return out_paths


def load_bpy_pixels(path: str, colorspace: str, resize: tuple[int, int] | None = None) -> np.ndarray:
    img = bpy.data.images.load(path, check_existing=False)
    img.colorspace_settings.name = colorspace
    if resize and (img.size[0] != resize[0] or img.size[1] != resize[1]):
        img.scale(resize[0], resize[1])
        img.update()
    w, h = img.size[0], img.size[1]
    arr = np.array(img.pixels[:], dtype=np.float32).reshape((h, w, 4))
    bpy.data.images.remove(img)
    return arr


def save_bpy_png(name: str, rgba: np.ndarray, colorspace: str, out_path: str) -> None:
    h, w, _ = rgba.shape
    img = bpy.data.images.new(name, width=w, height=h, alpha=(rgba.shape[2] == 4))
    img.colorspace_settings.name = colorspace
    if rgba.shape[2] == 3:
        buf = np.ones((h, w, 4), dtype=np.float32)
        buf[..., :3] = rgba
    else:
        buf = rgba.astype(np.float32)
    img.pixels.foreach_set(buf.ravel())
    img.update()
    img.filepath_raw = out_path
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)


def build_final_skin_maps(raw_paths: dict[str, str]) -> dict[str, str]:
    # 1. Upscale preserved Brazilian BaseColor cleanly to 2048x2048
    orig_rgba = load_bpy_pixels(BACKUP_SKIN, "sRGB", resize=(BAKE_RES, BAKE_RES))
    orig_srgb = orig_rgba[..., :3]
    orig_lin = srgb_to_linear(orig_srgb)

    # Load source tile mean in linear space so high-pass preserves exact skin hue & brightness
    tile_srgb = load_bpy_pixels(
        os.path.join(SRC_TEX_DIR, "weathered-aged-character-skin_BaseColor.png"),
        "sRGB",
    )[..., :3]
    tile_lin = srgb_to_linear(tile_srgb)
    tile_mean_lin = tile_lin.mean(axis=(0, 1), keepdims=False)

    det_srgb = load_bpy_pixels(raw_paths["detail_color"], "sRGB")[..., :3]
    det_lin = srgb_to_linear(det_srgb)
    detail_ratio = (det_lin / np.maximum(tile_mean_lin, 1e-4)) - 1.0

    ao_f = load_bpy_pixels(raw_paths["ao"], "Non-Color")[..., 0]
    uv_mask = np.clip(load_bpy_pixels(raw_paths["mask"], "Non-Color")[..., 0], 0.0, 1.0)

    # Reduce detail inside pure inner-mouth / red eye-corner islands so wet inner tissues stay smooth,
    # and strictly zero out detail in unbaked UV background regions so zero margin step occurs.
    red_dominance = np.clip((orig_srgb[..., 0] - np.maximum(orig_srgb[..., 1], orig_srgb[..., 2]) - 0.22) * 4.0, 0.0, 1.0)
    region_weight = (uv_mask * (1.0 - 0.80 * red_dominance))[..., None]

    comp_lin = orig_lin * (1.0 + BASE_DETAIL_STRENGTH * region_weight * detail_ratio) * (
        1.0 - AO_DETAIL_STRENGTH * region_weight * (1.0 - ao_f[..., None])
    )
    comp_srgb = np.clip(linear_to_srgb(comp_lin), 0.0, 1.0)

    final_base_path = os.path.join(OUT_TEX_DIR, "Mat_Skin_BaseColor.png")
    save_bpy_png("Mat_Skin_BaseColor_Final", comp_srgb, "sRGB", final_base_path)

    # 2. Normal map (soften inside red inner-mouth/eye islands, neutral outside UV islands)
    norm_arr = load_bpy_pixels(raw_paths["normal"], "Non-Color")[..., :3]
    neutral = np.array([0.5, 0.5, 1.0], dtype=np.float32)
    norm_masked = np.clip(neutral + (norm_arr - neutral) * region_weight, 0.0, 1.0)
    final_norm_path = os.path.join(OUT_TEX_DIR, "Mat_Skin_Normal.png")
    save_bpy_png("Mat_Skin_Normal_Final", norm_masked, "Non-Color", final_norm_path)

    # 3. Roughness packed into glTF metallicRoughnessTexture (R=1.0, G=roughness, B=0.0)
    rough_f = load_bpy_pixels(raw_paths["roughness"], "Non-Color")[..., 0]
    active_vals = rough_f[uv_mask > 0.5]
    src_mean = float(active_vals.mean()) if active_vals.size > 0 else float(rough_f.mean())
    rough_cal = np.clip(ROUGHNESS_TARGET_MEAN + (rough_f - src_mean) * ROUGHNESS_CONTRAST, 0.42, 0.62)
    rough_cal = ROUGHNESS_TARGET_MEAN + (rough_cal - ROUGHNESS_TARGET_MEAN) * uv_mask
    rough_cal = rough_cal * (1.0 - 0.22 * red_dominance * uv_mask)
    mr_rgb = np.zeros((BAKE_RES, BAKE_RES, 3), dtype=np.float32)
    mr_rgb[..., 0] = 1.0
    mr_rgb[..., 1] = rough_cal
    final_mr_path = os.path.join(OUT_TEX_DIR, "Mat_Skin_MetallicRoughness.png")
    save_bpy_png("Mat_Skin_MR_Final", mr_rgb, "Non-Color", final_mr_path)

    print(
        "Skin BaseColor mean sRGB before:",
        np.round(orig_srgb.mean(axis=(0, 1)) * 255.0, 2),
        "after:",
        np.round(comp_srgb.mean(axis=(0, 1)) * 255.0, 2),
    )
    print(
        "Skin Roughness mean:",
        round(float(rough_cal.mean()), 4),
        "range:",
        round(float(rough_cal.min()), 4),
        "..",
        round(float(rough_cal.max()), 4),
    )

    return {
        "base": final_base_path,
        "normal": final_norm_path,
        "mr": final_mr_path,
    }


def patch_glb_mat_skin(src_glb: str, dst_glb: str, tex_paths: dict[str, str]) -> None:
    with open(src_glb, "rb") as f:
        raw = f.read()

    jlen = struct.unpack_from("<I", raw, 12)[0]
    g = json.loads(raw[20 : 20 + jlen].decode("utf-8"))
    blen = struct.unpack_from("<I", raw, 20 + jlen)[0]
    old_bin = raw[28 + jlen : 28 + jlen + blen]

    # Collect per-bufferView bytes so we can cleanly replace Mat_Skin_BaseColor without corrupting offsets
    bvs = g["bufferViews"]
    chunks = []
    for bv in bvs:
        off = bv.get("byteOffset", 0)
        chunks.append(bytearray(old_bin[off : off + bv["byteLength"]]))

    with open(tex_paths["base"], "rb") as f:
        base_bytes = f.read()
    with open(tex_paths["normal"], "rb") as f:
        norm_bytes = f.read()
    with open(tex_paths["mr"], "rb") as f:
        mr_bytes = f.read()

    skin_base_im_idx = next(i for i, im in enumerate(g["images"]) if im.get("name") == "Mat_Skin_BaseColor")
    skin_base_bv_idx = g["images"][skin_base_im_idx]["bufferView"]
    chunks[skin_base_bv_idx] = bytearray(base_bytes)

    def append_image(name: str, img_bytes: bytes) -> int:
        bv_idx = len(chunks)
        chunks.append(bytearray(img_bytes))
        bvs.append({"buffer": 0, "byteLength": len(img_bytes), "byteOffset": 0})
        im_idx = len(g["images"])
        g["images"].append({"bufferView": bv_idx, "mimeType": "image/png", "name": name})
        tex_idx = len(g["textures"])
        g["textures"].append({"sampler": 0, "source": im_idx})
        return tex_idx

    norm_tex_idx = append_image("Mat_Skin_Normal", norm_bytes)
    mr_tex_idx = append_image("Mat_Skin_MetallicRoughness", mr_bytes)

    mat_skin = next(m for m in g["materials"] if m.get("name") == "Mat_Skin")
    pbr = mat_skin.setdefault("pbrMetallicRoughness", {})
    pbr["metallicFactor"] = 0.0
    pbr["roughnessFactor"] = 1.0
    pbr["metallicRoughnessTexture"] = {"index": mr_tex_idx}
    mat_skin["normalTexture"] = {"index": norm_tex_idx, "scale": NORMAL_EXPORT_SCALE}
    mat_skin.setdefault("extensions", {}).setdefault("KHR_materials_specular", {})["specularFactor"] = 0.54

    # Re-pack binary buffer with 4-byte alignment
    new_bin = bytearray()
    for i, chunk in enumerate(chunks):
        while len(new_bin) % 4 != 0:
            new_bin.append(0)
        bvs[i]["byteOffset"] = len(new_bin)
        bvs[i]["byteLength"] = len(chunk)
        new_bin.extend(chunk)
    while len(new_bin) % 4 != 0:
        new_bin.append(0)

    g["buffers"][0]["byteLength"] = len(new_bin)
    json_bytes = bytearray(json.dumps(g, separators=(",", ":")).encode("utf-8"))
    while len(json_bytes) % 4 != 0:
        json_bytes.extend(b" ")

    total_len = 12 + 8 + len(json_bytes) + 8 + len(new_bin)
    out = bytearray()
    out.extend(struct.pack("<III", 0x46546C67, 2, total_len))
    out.extend(struct.pack("<II", len(json_bytes), 0x4E4F534A))
    out.extend(json_bytes)
    out.extend(struct.pack("<II", len(new_bin), 0x004E4942))
    out.extend(new_bin)

    tmp_dst = dst_glb + ".tmp"
    with open(tmp_dst, "wb") as f:
        f.write(out)
    os.replace(tmp_dst, dst_glb)
    print(f"Wrote upgraded GLB: {dst_glb} ({len(out) / (1024 * 1024):.2f} MiB)")


def main():
    if not os.path.isfile(BACKUP_GLB):
        os.makedirs(os.path.dirname(BACKUP_GLB), exist_ok=True)
        shutil.copy2(OUT_GLB, BACKUP_GLB)
    if not os.path.isfile(BACKUP_SKIN):
        extract_backup_base_skin(BACKUP_GLB, BACKUP_SKIN)

    raw_paths = bake_box_maps()
    final_paths = build_final_skin_maps(raw_paths)
    patch_glb_mat_skin(BACKUP_GLB, OUT_GLB, final_paths)
    print("DONE: Mat_Skin upgraded from weathered-aged-character-skin.")


if __name__ == "__main__":
    main()
