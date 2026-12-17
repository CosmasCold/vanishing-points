"""
Build the Vanishing Points main investigator (.glb) from scratch using Blender + MPFB.

Usage:
  blender -b --python scripts/assets/build_investigator_glb.py
"""

from __future__ import annotations

import os
import sys
import math
import shutil
import tempfile
import bmesh
import bpy
import addon_utils
import numpy as np
from mathutils import Vector

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT_GLB = os.path.join(REPO_ROOT, "public", "objects", "investigator", "investigator-surveyor.glb")
_TEX_TMP_DIR = None


def ensure_mpfb():
    if "bl_ext.blender_org.mpfb" not in bpy.context.preferences.addons:
        addon_utils.enable("bl_ext.blender_org.mpfb", default_set=False)
    from bl_ext.blender_org.mpfb.services.humanservice import HumanService
    from bl_ext.blender_org.mpfb.services.assetservice import AssetService
    from bl_ext.blender_org.mpfb.services.locationservice import LocationService
    from bl_ext.blender_org.mpfb.services.materialservice import MaterialService
    return HumanService, AssetService, LocationService, MaterialService


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col)


def bake_shape_keys(obj: bpy.types.Object):
    if obj.type != "MESH" or not obj.data.shape_keys or not obj.data.shape_keys.key_blocks:
        return
    baked = obj.shape_key_add(name="__BAKED__", from_mix=True)
    coords = [v.co.copy() for v in baked.data]
    obj.shape_key_clear()
    for i, v in enumerate(obj.data.vertices):
        v.co = coords[i]


def strip_non_armature_modifiers(obj: bpy.types.Object):
    for mod in list(obj.modifiers):
        if mod.type != "ARMATURE":
            obj.modifiers.remove(mod)


def delete_verts_by_indices(obj: bpy.types.Object, indices_to_delete: set[int]):
    if not indices_to_delete:
        return
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.verts.ensure_lookup_table()
    verts = [bm.verts[i] for i in indices_to_delete if i < len(bm.verts)]
    if verts:
        bmesh.ops.delete(bm, geom=verts, context="VERTS")
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def clean_basemesh_occluded_and_helpers(basemesh: bpy.types.Object, rig: bpy.types.Object, hidden_groups: list[str]):
    """Keep only visible 'body' skin vertices (head, neck, hands/wrists) not covered by clothes/boots."""
    strip_non_armature_modifiers(basemesh)
    bake_shape_keys(basemesh)

    body_vg = basemesh.vertex_groups.get("body")
    body_idx = body_vg.index if body_vg else None

    hidden_vg_indices = {
        basemesh.vertex_groups[g].index
        for g in hidden_groups
        if g in basemesh.vertex_groups
    }

    bones = rig.data.bones
    neck_z = bones["neck_01"].head_local.z if "neck_01" in bones else 1.44
    hand_l = bones["hand_l"].head_local if "hand_l" in bones else Vector((0.46, 0.0, 1.05))
    hand_r = bones["hand_r"].head_local if "hand_r" in bones else Vector((-0.46, 0.0, 1.05))

    mesh = basemesh.data
    to_delete: set[int] = set()
    protect: set[int] = set()

    for v in mesh.vertices:
        in_body = body_idx is None or any(g.group == body_idx and g.weight > 0.1 for g in v.groups)
        if not in_body:
            to_delete.add(v.index)
            continue
        # Protect head/upper neck and hands/wrists (extending ~5cm under sleeve cuff so no gap appears)
        if v.co.z >= neck_z - 0.03:
            protect.add(v.index)
        elif (v.co - hand_l).length < 0.22 or (v.co - hand_r).length < 0.22:
            protect.add(v.index)

    for v in mesh.vertices:
        if v.index in to_delete or v.index in protect:
            continue
        # Trim feet completely inside boots, and anything marked hidden by garments
        if v.co.z < 0.12 or any(g.group in hidden_vg_indices and g.weight > 0.5 for g in v.groups):
            to_delete.add(v.index)

    delete_verts_by_indices(basemesh, to_delete)


def separate_suit_jacket_and_shirt(suit_obj: bpy.types.Object) -> tuple[bpy.types.Object, bpy.types.Object]:
    """
    male_casualsuit05 consists of 4 disconnected components:
      - comp 0 (~1659 verts): 4-pocket field jacket body + sleeves
      - comp 1 (~886 verts, min_z < 0.70m): jeans (discarded)
      - comp 2 (~373 verts, mid-height min_z ~ 0.96m): inner collared button-up shirt
      - comp 3 (~277 verts, upper min_z > 1.35m): upper jacket lapels/collar
    Keep comp 0 + comp 3 as Investigator_Jacket, and comp 2 as Investigator_Shirt.
    """
    strip_non_armature_modifiers(suit_obj)
    bake_shape_keys(suit_obj)

    bpy.ops.object.select_all(action="DESELECT")
    suit_obj.select_set(True)
    bpy.context.view_layer.objects.active = suit_obj
    bpy.ops.mesh.separate(type="LOOSE")

    parts = [o for o in bpy.context.selected_objects if o.type == "MESH"]
    stats = []
    for p in parts:
        zs = [v.co.z for v in p.data.vertices]
        stats.append((len(p.data.vertices), min(zs), max(zs), p))
    stats.sort(key=lambda t: t[0], reverse=True)

    jacket_main = stats[0][3]
    jeans_parts = [t[3] for t in stats[1:] if t[1] < 0.70]
    lapel_parts = [t[3] for t in stats[1:] if t[1] >= 1.25]
    shirt_parts = [t[3] for t in stats[1:] if 0.70 <= t[1] < 1.25]

    for j in jeans_parts:
        bpy.data.objects.remove(j, do_unlink=True)

    jacket_parts = [jacket_main] + lapel_parts
    bpy.ops.object.select_all(action="DESELECT")
    for jp in jacket_parts:
        jp.select_set(True)
    bpy.context.view_layer.objects.active = jacket_main
    if len(jacket_parts) > 1:
        bpy.ops.object.join()

    shirt_obj = shirt_parts[0]
    if len(shirt_parts) > 1:
        bpy.ops.object.select_all(action="DESELECT")
        for sp in shirt_parts:
            sp.select_set(True)
        bpy.context.view_layer.objects.active = shirt_obj
        bpy.ops.object.join()

    jacket_main.name = "Investigator_Jacket"
    jacket_main.data.name = "Investigator_Jacket"
    shirt_obj.name = "Investigator_Shirt"
    shirt_obj.data.name = "Investigator_Shirt"
    return jacket_main, shirt_obj


def strip_opaque_cornea_shell(eyes_obj: bpy.types.Object):
    """
    MakeHuman high-poly eyes have an outer translucent cornea shell mapped to the bottom-right
    white alpha disk (U > 0.75, V < 0.25). Removing those outer shell faces reveals the crisp
    inner sclera/iris geometry in standard opaque PBR glTF without milky alpha artifacts.
    """
    bm = bmesh.new()
    bm.from_mesh(eyes_obj.data)
    uv_layer = bm.loops.layers.uv.active
    if uv_layer is None:
        bm.free()
        return

    faces_to_del = []
    for f in bm.faces:
        uvs = [loop[uv_layer].uv for loop in f.loops]
        avg_u = sum(u.x for u in uvs) / len(uvs)
        avg_v = sum(u.y for u in uvs) / len(uvs)
        if avg_u > 0.72 and avg_v < 0.28:
            faces_to_del.append(f)

    if faces_to_del:
        bmesh.ops.delete(bm, geom=faces_to_del, context="FACES")
        # Clean any loose vertices left behind
        loose = [v for v in bm.verts if not v.link_faces]
        if loose:
            bmesh.ops.delete(bm, geom=loose, context="VERTS")
        bm.to_mesh(eyes_obj.data)
        eyes_obj.data.update()
    bm.free()


def prevent_clipping_and_trim_hidden_garments(
    jacket: bpy.types.Object,
    shirt: bpy.types.Object,
    trousers: bpy.types.Object,
    boots: bpy.types.Object,
):
    """
    1) Trim boot shaft vertices high inside the trouser leg so boot tops never poke out of pant cuffs.
    2) Push any trouser or shirt vertices that sit too close to / outside the jacket belly/hips cleanly inward.
    """
    # Check trouser bottom z vs boot top z
    tr_min_z = min(v.co.z for v in trousers.data.vertices)
    # Boots extend above trouser hem; trim boot vertices well above trouser cuff (z > tr_min_z + 0.085)
    boot_cut_z = tr_min_z + 0.085
    boot_del = {v.index for v in boots.data.vertices if v.co.z > boot_cut_z}
    delete_verts_by_indices(boots, boot_del)

    # Ensure trouser cuff clears remaining boot upper slightly (avoid calf/ankle z-fighting)
    bm_tr = bmesh.new()
    bm_tr.from_mesh(trousers.data)
    bm_tr.verts.ensure_lookup_table()
    bm_tr.normal_update()

    # Build BVH of boot after trim
    depsgraph = bpy.context.evaluated_depsgraph_get()
    from mathutils.bvhtree import BVHTree
    boot_bvh = BVHTree.FromObject(boots, depsgraph)
    for v in bm_tr.verts:
        if v.co.z < boot_cut_z + 0.03:
            loc, norm, _, dist = boot_bvh.find_nearest(v.co)
            if loc is not None and dist < 0.006:
                push_dir = (v.co - loc)
                if push_dir.length > 1e-5:
                    push_dir.normalize()
                else:
                    push_dir = v.normal.normalized()
                v.co = loc + push_dir * 0.006
    bm_tr.to_mesh(trousers.data)
    bm_tr.free()
    trousers.data.update()

    # Push trouser waistband slightly inward if it approaches jacket hem/hips (keep outer jacket crisp)
    jk_min_z = min(v.co.z for v in jacket.data.vertices)
    jk_bvh = BVHTree.FromObject(jacket, depsgraph)
    bm_tr = bmesh.new()
    bm_tr.from_mesh(trousers.data)
    bm_tr.verts.ensure_lookup_table()
    bm_tr.normal_update()
    for v in bm_tr.verts:
        if v.co.z >= jk_min_z - 0.01:
            loc, _, _, dist = jk_bvh.find_nearest(v.co)
            if loc is not None and dist < 0.008:
                # Move waistband vertex slightly toward spine axis (x=0, y=v.co.y)
                inward = Vector((-v.co.x, -v.co.y * 0.6, 0.0))
                if inward.length > 1e-5:
                    inward.normalize()
                    v.co += inward * (0.009 - dist)
    bm_tr.to_mesh(trousers.data)
    bm_tr.free()
    trousers.data.update()


def build_brazilian_skin_image(data_root: str) -> bpy.types.Image:
    """
    Blend middleage Caucasian and middleage African MakeHuman hm08 diffuse maps
    with a warm olive-brown undertone for a realistic 38-45yo Brazilian complexion
    preserving pores, creases, lips, and knuckles.
    """
    p_light = os.path.join(data_root, "skins/middleage_caucasian_male/middleage_lightskinned_male_diffuse.png")
    p_dark = os.path.join(data_root, "skins/middleage_african_male/middleage_darkskinned_male_diffuse.png")
    im_l = bpy.data.images.load(p_light, check_existing=False)
    im_d = bpy.data.images.load(p_dark, check_existing=False)
    w, h = im_l.size[0], im_l.size[1]
    if im_d.size[0] != w or im_d.size[1] != h:
        im_d.scale(w, h)
        im_d.update()

    px_l = np.array(im_l.pixels[:], dtype=np.float32).reshape((h, w, 4))
    px_d = np.array(im_d.pixels[:], dtype=np.float32).reshape((h, w, 4))

    # Blend 60% light / 40% dark for warm medium-brown pardo/olive-brown complexion
    blended = 0.60 * px_l + 0.40 * px_d
    # Subtle warm olive-golden shift without oversaturating
    blended[..., 0] = np.clip(blended[..., 0] * 1.03, 0.0, 1.0)
    blended[..., 1] = np.clip(blended[..., 1] * 0.99, 0.0, 1.0)
    blended[..., 2] = np.clip(blended[..., 2] * 0.91, 0.0, 1.0)
    blended[..., 3] = 1.0

    out = bpy.data.images.new("Skin_Brazilian_Raw", width=w, height=h, alpha=True)
    out.colorspace_settings.name = "sRGB"
    out.pixels.foreach_set(blended.ravel())
    out.update()
    return out


def build_brown_leather_boots_image(data_root: str) -> bpy.types.Image:
    """
    Remap dark charcoal shoes03_diffuse.png into weathered medium-dark chestnut-brown
    field leather while keeping subtle sole/stitching contrast.
    """
    src_path = os.path.join(data_root, "clothes/shoes03/shoes03_diffuse.png")
    img = bpy.data.images.load(src_path, check_existing=False)
    w, h = img.size[0], img.size[1]
    px = np.array(img.pixels[:], dtype=np.float32).reshape((h, w, 4))
    lum = 0.299 * px[..., 0] + 0.587 * px[..., 1] + 0.114 * px[..., 2]

    # Lift crushed charcoal leather into medium-dark brown leather preserving stitch & sole variations
    leather_v = np.clip(0.16 + lum * 1.45, 0.13, 0.56)
    px[..., 0] = np.clip(leather_v * 1.18, 0.0, 1.0)
    px[..., 1] = np.clip(leather_v * 0.71, 0.0, 1.0)
    px[..., 2] = np.clip(leather_v * 0.43, 0.0, 1.0)
    px[..., 3] = 1.0

    out = bpy.data.images.new("Boots_BrownLeather_Raw", width=w, height=h, alpha=True)
    out.colorspace_settings.name = "sRGB"
    out.pixels.foreach_set(px.ravel())
    out.update()
    return out


def ensure_headwear_clearance(obj: bpy.types.Object, head_mesh: bpy.types.Object, min_dist: float = 0.0012):
    """Ensure beard/glasses vertices don't sink inside facial skin at rest."""
    from mathutils.bvhtree import BVHTree
    depsgraph = bpy.context.evaluated_depsgraph_get()
    bvh = BVHTree.FromObject(head_mesh, depsgraph)

    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.normal_update()
    for v in bm.verts:
        loc, norm, _, dist = bvh.find_nearest(v.co)
        if loc is None:
            continue
        # If vertex is inside skin (pointing opposite to surface normal) or closer than min_dist
        delta = v.co - loc
        signed = delta.dot(norm)
        if signed < min_dist and dist < 0.015:
            v.co = loc + norm * min_dist
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def split_glasses_materials_and_bind(glasses_obj: bpy.types.Object, rig: bpy.types.Object, frame_mat, lens_mat):
    """Assign Mat_GlassesFrame / Mat_GlassesLens by UV island (V > 0.78 = lenses) and rigidly bind to head."""
    glasses_obj.data.materials.clear()
    glasses_obj.data.materials.append(frame_mat)
    glasses_obj.data.materials.append(lens_mat)

    uv_layer = glasses_obj.data.uv_layers.active
    if uv_layer is not None:
        uvs = uv_layer.data
        for poly in glasses_obj.data.polygons:
            avg_v = sum(uvs[li].uv.y for li in poly.loop_indices) / len(poly.loop_indices)
            poly.material_index = 1 if avg_v > 0.78 else 0

    # Rigidly bind every vertex 100% to 'head' bone so lenses & frames never bend softly
    for vg in list(glasses_obj.vertex_groups):
        glasses_obj.vertex_groups.remove(vg)
    head_vg = glasses_obj.vertex_groups.new(name="head")
    all_idx = [v.index for v in glasses_obj.data.vertices]
    if all_idx:
        head_vg.add(all_idx, 1.0, "REPLACE")

    for m in list(glasses_obj.modifiers):
        if m.type == "ARMATURE":
            glasses_obj.modifiers.remove(m)
    mod = glasses_obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = rig
    mod.use_vertex_groups = True

    glasses_obj.parent = rig
    glasses_obj.matrix_parent_inverse.identity()
    glasses_obj.location = (0.0, 0.0, 0.0)
    glasses_obj.rotation_euler = (0.0, 0.0, 0.0)
    glasses_obj.scale = (1.0, 1.0, 1.0)


def build_derived_suit_textures(suit_dir: str):
    """
    Split male_casualsuit05_diffuse.png into two dedicated textures saved to _TEX_TMP_DIR:
      - Jacket diffuse: muted weathered olive-charcoal waxed field canvas
      - Shirt diffuse: desaturated muted stone-oatmeal oxford fabric (removes red-and-black stripes)
    """
    src_path = os.path.join(suit_dir, "male_casualsuit05_diffuse.png")
    img = bpy.data.images.load(src_path, check_existing=True)
    w, h = img.size[0], img.size[1]
    px = np.array(img.pixels[:], dtype=np.float32).reshape((h, w, 4))

    # 1) Jacket texture: gently warm/olive-shift the slate fabric without touching dark seams
    jk = px.copy()
    lum = 0.299 * jk[..., 0] + 0.587 * jk[..., 1] + 0.114 * jk[..., 2]
    jk[..., 0] = np.clip(jk[..., 0] * 0.98 + lum * 0.04, 0.0, 1.0)
    jk[..., 1] = np.clip(jk[..., 1] * 1.03 + lum * 0.02, 0.0, 1.0)
    jk[..., 2] = np.clip(jk[..., 2] * 0.88, 0.0, 1.0)
    jk_img = bpy.data.images.new("FieldJacket_BaseColor_Raw", width=w, height=h, alpha=True)
    jk_img.colorspace_settings.name = "sRGB"
    jk_img.pixels.foreach_set(jk.ravel())
    jk_img.update()

    # 2) Shirt texture: uniform muted stone-oatmeal brushed cotton/flannel (eliminates dark neck shadow dots)
    sh = px.copy()
    sh_lum = 0.299 * sh[..., 0] + 0.587 * sh[..., 1] + 0.114 * sh[..., 2]
    neutral = np.clip(0.50 + (sh_lum - 0.25) * 0.14, 0.36, 0.64)
    sh[..., 0] = np.clip(neutral * 1.02, 0.0, 1.0)
    sh[..., 1] = np.clip(neutral * 0.99, 0.0, 1.0)
    sh[..., 2] = np.clip(neutral * 0.93, 0.0, 1.0)
    sh_img = bpy.data.images.new("Shirt_BaseColor_Raw", width=w, height=h, alpha=True)
    sh_img.colorspace_settings.name = "sRGB"
    sh_img.pixels.foreach_set(sh.ravel())
    sh_img.update()

    return jk_img, sh_img


def prepare_baked_image(
    ref: bpy.types.Image | str,
    *,
    name: str,
    colorspace: str = "sRGB",
    tint_color=None,
    max_dim: int = 1024,
) -> bpy.types.Image:
    """Load/copy an image, apply optional tint, resize cleanly, write to temp PNG, and pack."""
    if isinstance(ref, bpy.types.Image):
        src = ref
    else:
        src = bpy.data.images.load(ref, check_existing=False)

    w, h = src.size[0], src.size[1]
    px = np.array(src.pixels[:], dtype=np.float32).reshape((h, w, 4))

    if tint_color is not None:
        tr, tg, tb, ta = tint_color
        px[..., 0] = np.clip(px[..., 0] * tr, 0.0, 1.0)
        px[..., 1] = np.clip(px[..., 1] * tg, 0.0, 1.0)
        px[..., 2] = np.clip(px[..., 2] * tb, 0.0, 1.0)
        px[..., 3] = np.clip(px[..., 3] * ta, 0.0, 1.0)

    out = bpy.data.images.new(name, width=w, height=h, alpha=True)
    out.colorspace_settings.name = colorspace
    out.pixels.foreach_set(px.ravel())
    out.update()
    if max(w, h) > max_dim:
        scale = max_dim / float(max(w, h))
        out.scale(max(1, int(round(w * scale))), max(1, int(round(h * scale))))
        out.update()

    png_path = os.path.join(_TEX_TMP_DIR, f"{name}.png")
    out.filepath_raw = png_path
    out.file_format = "PNG"
    out.save()
    bpy.data.images.remove(out)

    loaded = bpy.data.images.load(png_path, check_existing=False)
    loaded.name = name
    loaded.colorspace_settings.name = colorspace
    loaded.pack()
    return loaded


def make_clean_pbr_material(
    name: str,
    *,
    base_color_image: bpy.types.Image | str | None = None,
    base_color_fallback=(0.5, 0.5, 0.5, 1.0),
    tint_color=None,
    normal_image: str | None = None,
    normal_strength: float = 0.85,
    roughness: float = 0.75,
    roughness_image: str | None = None,
    metallic: float = 0.0,
    specular_ior: float = 0.35,
    alpha_clip: bool = False,
    alpha_threshold: float = 0.38,
    alpha_blend: bool = False,
    alpha_value: float = 1.0,
) -> bpy.types.Material:
    """Create a pure glTF-clean Principled BSDF material with zero unsupported mixer nodes."""
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    if alpha_blend:
        mat.blend_method = "BLEND"
    elif alpha_clip:
        mat.blend_method = "CLIP"
        mat.alpha_threshold = alpha_threshold
    else:
        mat.blend_method = "OPAQUE"

    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (400, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (100, 0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular_ior
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.0
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    if base_color_image is not None:
        col_img = prepare_baked_image(
            base_color_image,
            name=f"{name}_BaseColor",
            colorspace="sRGB",
            tint_color=tint_color,
        )
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = col_img
        tex.location = (-380, 200)
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
        if alpha_clip:
            # Blender glTF exporter maps Math(GREATER_THAN) -> Alpha into glTF alphaMode=MASK
            gt = nt.nodes.new("ShaderNodeMath")
            gt.operation = "GREATER_THAN"
            gt.inputs[1].default_value = alpha_threshold
            gt.location = (-130, 40)
            nt.links.new(tex.outputs["Alpha"], gt.inputs[0])
            nt.links.new(gt.outputs["Value"], bsdf.inputs["Alpha"])
        elif alpha_blend:
            nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
    else:
        bsdf.inputs["Base Color"].default_value = base_color_fallback
        if alpha_blend:
            bsdf.inputs["Alpha"].default_value = alpha_value

    if roughness_image:
        r_img = prepare_baked_image(
            roughness_image,
            name=f"{name}_Roughness",
            colorspace="Non-Color",
        )
        r_tex = nt.nodes.new("ShaderNodeTexImage")
        r_tex.image = r_img
        r_tex.location = (-350, -60)
        nt.links.new(r_tex.outputs["Color"], bsdf.inputs["Roughness"])

    if normal_image:
        n_img = prepare_baked_image(
            normal_image,
            name=f"{name}_Normal",
            colorspace="Non-Color",
        )
        n_tex = nt.nodes.new("ShaderNodeTexImage")
        n_tex.image = n_img
        n_tex.location = (-380, -300)
        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nmap.inputs["Strength"].default_value = normal_strength
        nmap.location = (-120, -300)
        nt.links.new(n_tex.outputs["Color"], nmap.inputs["Color"])
        nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def assign_material(obj: bpy.types.Object, mat: bpy.types.Material):
    obj.data.materials.clear()
    obj.data.materials.append(mat)


def fix_normals_and_shading(obj: bpy.types.Object):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def verify_and_normalize_weights(obj: bpy.types.Object, rig: bpy.types.Object, fallback_bone: str):
    bone_names = {b.name for b in rig.data.bones}
    # Remove any vertex groups that don't correspond to bones in the rig (keeps GLTF clean)
    for vg in list(obj.vertex_groups):
        if vg.name not in bone_names:
            obj.vertex_groups.remove(vg)

    fb_vg = obj.vertex_groups.get(fallback_bone)
    if fb_vg is None and fallback_bone in bone_names:
        fb_vg = obj.vertex_groups.new(name=fallback_bone)

    mesh = obj.data
    fixed = 0
    for v in mesh.vertices:
        total = sum(g.weight for g in v.groups if g.weight > 0.0)
        if total <= 1e-6:
            if fb_vg is not None:
                fb_vg.add([v.index], 1.0, "REPLACE")
                fixed += 1
        elif abs(total - 1.0) > 1e-4:
            for g in v.groups:
                g.weight = g.weight / total

    # Ensure single Armature modifier targeting rig
    for m in list(obj.modifiers):
        if m.type == "ARMATURE":
            obj.modifiers.remove(m)
    mod = obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = rig
    mod.use_vertex_groups = True

    obj.parent = rig
    obj.matrix_parent_inverse.identity()
    obj.location = (0.0, 0.0, 0.0)
    obj.rotation_euler = (0.0, 0.0, 0.0)
    obj.scale = (1.0, 1.0, 1.0)
    return fixed


def ground_character_at_z_zero(rig: bpy.types.Object, meshes: list[bpy.types.Object]):
    """Shift character vertices / bone heads vertically so lowest mesh vertex rests exactly at Z=0."""
    min_z = min((rig.matrix_world @ o.matrix_world @ v.co).z for o in meshes for v in o.data.vertices)
    if abs(min_z) < 1e-5:
        return
    offset = -min_z
    for o in meshes:
        for v in o.data.vertices:
            v.co.z += offset
        o.data.update()

    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for eb in rig.data.edit_bones:
        eb.head.z += offset
        eb.tail.z += offset
    bpy.ops.object.mode_set(mode="OBJECT")


def build():
    global _TEX_TMP_DIR
    _TEX_TMP_DIR = tempfile.mkdtemp(prefix="vp_inv_tex_")
    try:
        _build_inner()
    finally:
        shutil.rmtree(_TEX_TMP_DIR, ignore_errors=True)
        _TEX_TMP_DIR = None


def _build_inner():
    clear_scene()
    HumanService, AssetService, LocationService, MaterialService = ensure_mpfb()
    data_root = LocationService.get_user_data()

    # 1. Realistic 38-45yo Brazilian field geographer / surveyor proportions (scale=0.1 -> 1 unit = 1 meter)
    macro_details = {
        "race": {"asian": 0.14, "caucasian": 0.62, "african": 0.24},
        "gender": 1.0,
        "age": 0.62,
        "muscle": 0.56,
        "weight": 0.49,
        "proportions": 0.56,
        "height": 0.54,
        "cupsize": 0.0,
        "firmness": 0.5,
    }
    basemesh = HumanService.create_human(
        mask_helpers=True,
        detailed_helpers=True,
        extra_vertex_groups=True,
        feet_on_ground=True,
        scale=0.1,
        macro_detail_dict=macro_details,
    )
    basemesh.name = "Investigator_Body"
    basemesh.data.name = "Investigator_Body"

    # 2. Clean standard game-engine humanoid rig FIRST so MPFB interpolates skin weights on every part
    rig = HumanService.add_builtin_rig(basemesh, "game_engine", import_weights=True)
    rig.name = "InvestigatorRig"
    rig.data.name = "InvestigatorRig"
    rig.location = (0.0, 0.0, 0.0)
    rig.rotation_euler = (0.0, 0.0, 0.0)
    rig.scale = (1.0, 1.0, 1.0)

    def load_asset(rel_path: str, asset_type: str, label: str) -> bpy.types.Object:
        abs_path = os.path.join(data_root, rel_path)
        if not os.path.isfile(abs_path):
            raise FileNotFoundError(f"Missing MPFB asset: {abs_path}")
        obj = HumanService.add_mhclo_asset(
            abs_path,
            basemesh,
            asset_type=asset_type,
            subdiv_levels=0,
            material_type="MAKESKIN",
            set_up_rigging=True,
            interpolate_weights=True,
            import_subrig=False,
            import_weights=True,
        )
        obj.name = label
        obj.data.name = label
        return obj

    # 3. Head details & accessories
    eyes_obj = load_asset("eyes/high-poly/high-poly.mhclo", "Eyes", "Investigator_Eyes")
    brows_obj = load_asset("eyebrows/eyebrow005/eyebrow005.mhclo", "Eyebrows", "Investigator_Eyebrows")
    lashes_obj = load_asset("eyelashes/eyelashes01/eyelashes01.mhclo", "Eyelashes", "Investigator_Eyelashes")
    hair_obj = load_asset("hair/short04/short04.mhclo", "Hair", "Investigator_Hair")
    beard_obj = load_asset("clothes/grinsegold_beard_sigmund_wip/grinsegold_beard_sigmund_wip.mhclo", "Clothes", "Investigator_Beard")
    glasses_obj = load_asset("clothes/kwnet_at_optical_glasses/kwnet_at_optical_glasses.mhclo", "Clothes", "Investigator_Glasses")

    # 4. Field clothing ensemble
    trousers_obj = load_asset("clothes/toigo_wool_pants/toigo_wool_pants.mhclo", "Clothes", "Investigator_Trousers")
    boots_obj = load_asset("clothes/shoes03/shoes03.mhclo", "Clothes", "Investigator_Boots")
    suit_tmp = load_asset("clothes/male_casualsuit05/male_casualsuit05.mhclo", "Clothes", "SuitTemp")

    # Separate field jacket & collared shirt; discard bundled blue jeans
    jacket_obj, shirt_obj = separate_suit_jacket_and_shirt(suit_tmp)

    # Bake shape keys & remove non-armature modifiers on all meshes
    all_meshes = [
        basemesh,
        eyes_obj,
        brows_obj,
        lashes_obj,
        hair_obj,
        beard_obj,
        glasses_obj,
        trousers_obj,
        boots_obj,
        jacket_obj,
        shirt_obj,
    ]
    for m in all_meshes:
        strip_non_armature_modifiers(m)
        bake_shape_keys(m)

    # Remove translucent cornea shell so iris/sclera render cleanly in opaque PBR glTF
    strip_opaque_cornea_shell(eyes_obj)

    # Ensure beard sits just outside cheek/chin skin without sinking inside
    ensure_headwear_clearance(beard_obj, basemesh, min_dist=0.0010)
    ensure_headwear_clearance(glasses_obj, basemesh, min_dist=0.0008)

    # Trim occluded body & helper geometry cleanly
    clean_basemesh_occluded_and_helpers(
        basemesh,
        rig,
        hidden_groups=["Delete.toigo_wool_pants", "Delete.shoes03", "Delete.male_casualsuit05"],
    )

    # Prevent trousers/boots/jacket z-fighting and poke-through
    prevent_clipping_and_trim_hidden_garments(jacket_obj, shirt_obj, trousers_obj, boots_obj)

    # 5. Build grounded, non-plastic Principled BSDF materials with packed textures
    suit_dir = os.path.join(data_root, "clothes", "male_casualsuit05")
    jk_img, sh_img = build_derived_suit_textures(suit_dir)
    p2a_dir = os.path.join(REPO_ROOT, "characters", "investigator", "textures", "investigator_skin_p2a")
    p2a_base = os.path.join(p2a_dir, "Mat_Skin_BaseColor.png")
    p2a_norm = os.path.join(p2a_dir, "Mat_Skin_Normal.png")
    p2a_rough = os.path.join(p2a_dir, "Mat_Skin_Roughness.png")
    if os.path.isfile(p2a_base) and os.path.isfile(p2a_norm) and os.path.isfile(p2a_rough):
        mat_skin = make_clean_pbr_material(
            "Mat_Skin",
            base_color_image=p2a_base,
            roughness_image=p2a_rough,
            normal_image=p2a_norm,
            normal_strength=0.38,
            roughness=1.0,
            specular_ior=0.54,
        )
    else:
        skin_img = build_brazilian_skin_image(data_root)
        mat_skin = make_clean_pbr_material(
            "Mat_Skin",
            base_color_image=skin_img,
            roughness=0.58,
            specular_ior=0.34,
        )
    mat_eyes = make_clean_pbr_material(
        "Mat_Eyes",
        base_color_image=os.path.join(data_root, "eyes/materials/brown_eye.png"),
        roughness=0.08,
        specular_ior=0.65,
    )
    mat_brows = make_clean_pbr_material(
        "Mat_Eyebrows",
        base_color_image=os.path.join(data_root, "eyebrows/eyebrow005/eyebrow005.png"),
        tint_color=(0.24, 0.19, 0.16, 1.0),
        roughness=0.68,
        specular_ior=0.25,
        alpha_clip=True,
        alpha_threshold=0.35,
    )
    mat_lashes = make_clean_pbr_material(
        "Mat_Eyelashes",
        base_color_image=os.path.join(data_root, "eyelashes/eyelashes01/eyelashes01.png"),
        roughness=0.65,
        specular_ior=0.25,
        alpha_clip=True,
        alpha_threshold=0.35,
    )
    mat_hair = make_clean_pbr_material(
        "Mat_Hair",
        base_color_image=os.path.join(data_root, "hair/short04/short04_diffuse.png"),
        tint_color=(0.56, 0.47, 0.41, 1.0),
        roughness=0.62,
        specular_ior=0.28,
        alpha_clip=True,
        alpha_threshold=0.30,
    )
    mat_beard = make_clean_pbr_material(
        "Mat_Beard",
        base_color_image=os.path.join(data_root, "clothes/grinsegold_beard_sigmund_wip/Material_Diffuse_Color1_d.png"),
        tint_color=(0.26, 0.21, 0.17, 1.0),
        normal_image=os.path.join(data_root, "clothes/grinsegold_beard_sigmund_wip/Material_Diffuse_Color1_hn.png"),
        normal_strength=0.75,
        roughness=0.62,
        specular_ior=0.28,
        alpha_clip=True,
        alpha_threshold=0.46,
    )
    mat_glasses_frame = make_clean_pbr_material(
        "Mat_GlassesFrame",
        base_color_fallback=(0.11, 0.085, 0.068, 1.0),
        roughness=0.38,
        metallic=0.32,
        specular_ior=0.42,
    )
    mat_glasses_lens = make_clean_pbr_material(
        "Mat_GlassesLens",
        base_color_fallback=(0.86, 0.91, 0.94, 0.13),
        roughness=0.14,
        metallic=0.0,
        specular_ior=0.24,
        alpha_blend=True,
        alpha_value=0.13,
    )
    mat_jacket = make_clean_pbr_material(
        "Mat_FieldJacket",
        base_color_image=jk_img,
        normal_image=os.path.join(suit_dir, "male_casualsuit05_normal.png"),
        normal_strength=0.9,
        roughness=0.86,
        specular_ior=0.22,
    )
    mat_shirt = make_clean_pbr_material(
        "Mat_Shirt",
        base_color_image=sh_img,
        normal_image=os.path.join(suit_dir, "male_casualsuit05_normal.png"),
        normal_strength=0.45,
        roughness=0.88,
        specular_ior=0.18,
    )
    mat_trousers = make_clean_pbr_material(
        "Mat_Trousers",
        base_color_image=os.path.join(data_root, "clothes/toigo_wool_pants/Pants_wool.png"),
        tint_color=(0.76, 0.77, 0.75, 1.0),
        roughness=0.86,
        specular_ior=0.22,
    )
    mat_boots = make_clean_pbr_material(
        "Mat_Boots",
        base_color_image=boots_img,
        roughness=0.52,
        specular_ior=0.40,
    )

    mat_map = [
        (basemesh, mat_skin, "pelvis"),
        (eyes_obj, mat_eyes, "head"),
        (brows_obj, mat_brows, "head"),
        (lashes_obj, mat_lashes, "head"),
        (hair_obj, mat_hair, "head"),
        (beard_obj, mat_beard, "head"),
        (jacket_obj, mat_jacket, "spine_02"),
        (shirt_obj, mat_shirt, "spine_02"),
        (trousers_obj, mat_trousers, "pelvis"),
        (boots_obj, mat_boots, "foot_l"),
    ]

    for obj, mat, fallback_bone in mat_map:
        assign_material(obj, mat)
        fix_normals_and_shading(obj)
        fixed = verify_and_normalize_weights(obj, rig, fallback_bone)
        if fixed:
            print(f"[weights] assigned fallback '{fallback_bone}' on {fixed} verts of {obj.name}")

    fix_normals_and_shading(glasses_obj)
    split_glasses_materials_and_bind(glasses_obj, rig, mat_glasses_frame, mat_glasses_lens)

    # Apply transforms on armature cleanly (already identity, verify ground at Z=0)
    ground_character_at_z_zero(rig, all_meshes)

    bpy.ops.outliner.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)
    bpy.ops.file.pack_all()

    os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format="GLB",
        use_selection=False,
        export_yup=True,
        export_apply=False,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_skins=True,
        export_animations=False,
    )
    print(f"Exported: {OUT_GLB} ({os.path.getsize(OUT_GLB) / 1024:.1f} KiB)")


if __name__ == "__main__":
    build()
