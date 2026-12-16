"""Appearance check: render the re-imported GLB under the saved studio and compare it
with the hero render of the source .blend.

This complements validate_hydrophone_glb.py (which already imports the GLB into a
factory-clean scene and checks dimensions, materials, textures and topology).
Here the fresh import is lit by the same studio from hydrophone.blend and rendered
with the same Cycles settings/camera, then compared numerically with
tools/renders/hydrophone_hero.png.

Run:
    blender.exe --background --factory-startup --python tools/check_hydrophone_reimport_look.py
"""

from __future__ import annotations

import json
import os
import tempfile

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
BLEND = os.path.join(HERE, "hydrophone.blend")
GLB = os.path.join(HERE, "hydrophone.glb")
HERO = os.path.join(HERE, "renders", "hydrophone_hero.png")
TMP_RENDER = os.path.join(tempfile.gettempdir(), "hydrophone_reimport_hero.png")
REPORT = os.path.join(HERE, "hydrophone_reimport_validation.json")


def load_8bit_rgb(path):
    """Load a PNG through Blender's image API as raw H x W x 3 sRGB values (0..255)."""
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    buf = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(buf)
    arr = buf.reshape(h, w, 4)[..., :3] * 255.0
    return arr.astype(np.float32)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=GLB)
    imported_meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    print(f"[look] fresh import meshes: {len(imported_meshes)}", flush=True)

    # Append only the studio from the source file; the asset stays the fresh GLB import.
    with bpy.data.libraries.load(BLEND, link=False) as (df, dt):
        dt.collections = [name for name in df.collections if name == "Studio"]
    studio = dt.collections[0]
    bpy.context.scene.collection.children.link(studio)
    with bpy.data.libraries.load(BLEND, link=False) as (df, dt):
        dt.worlds = [name for name in df.worlds if name == "Studio_World"]
    scene = bpy.context.scene
    scene.world = dt.worlds[0]

    # Match the saved render configuration.
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 128
    scene.cycles.use_denoising = True
    try:
        scene.cycles.denoiser = "OPENIMAGEDENOISE"
    except Exception:
        pass
    scene.cycles.max_bounces = 7
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 4
    scene.cycles.transmission_bounces = 3
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.015
    scene.render.resolution_x = 1600
    scene.render.resolution_y = 1200
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.color_depth = "8"
    scene.render.film_transparent = False
    for vt in ("AgX", "Filmic", "Standard"):
        try:
            scene.view_settings.view_transform = vt
            break
        except Exception:
            continue
    for look in ("AgX - Medium High Contrast", "Medium High Contrast", "AgX - Base Contrast", "None"):
        try:
            scene.view_settings.look = look
            break
        except Exception:
            continue
    scene.view_settings.exposure = 0.05
    scene.view_settings.gamma = 1.0
    scene.camera = bpy.data.objects.get("Studio_Camera_Hero")
    scene.render.filepath = TMP_RENDER
    print("[look] rendering re-imported GLB with Studio_Camera_Hero ...", flush=True)
    bpy.ops.render.render(write_still=True)

    a = load_8bit_rgb(HERO)
    b = load_8bit_rgb(TMP_RENDER)
    if a.shape != b.shape:
        raise SystemExit(f"Render size mismatch: {a.shape} vs {b.shape}")
    diff = np.abs(a - b)
    per_pixel = diff.mean(axis=2)
    metrics = {
        "resolution": [int(a.shape[1]), int(a.shape[0])],
        "mean_abs_diff_8bit": round(float(diff.mean()), 4),
        "rms_diff_8bit": round(float(np.sqrt((diff ** 2).mean())), 4),
        "p99_pixel_diff_8bit": round(float(np.percentile(per_pixel, 99)), 4),
        "max_diff_8bit": round(float(diff.max()), 2),
        "percent_pixels_diff_gt_8": round(float((per_pixel > 8).mean() * 100.0), 4),
        "percent_pixels_diff_gt_16": round(float((per_pixel > 16).mean() * 100.0), 4),
    }
    passed = metrics["mean_abs_diff_8bit"] < 2.0 and metrics["percent_pixels_diff_gt_16"] < 2.0
    report = {
        "source_render": "tools/renders/hydrophone_hero.png",
        "reimport_render": TMP_RENDER,
        "fresh_import_meshes": len(imported_meshes),
        "camera": "Studio_Camera_Hero",
        "samples": 128,
        "metrics": metrics,
        "passed": passed,
    }
    with open(REPORT, "w", encoding="utf-8") as fh:
        json.dump(report, fh, indent=2)
    print("[look] metrics:", metrics, flush=True)
    print("[look] APPEARANCE", "PASSED" if passed else "FAILED", flush=True)
    if not passed:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
