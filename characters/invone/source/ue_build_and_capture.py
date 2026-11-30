"""Synchronous UE 5.8 GUI Editor script to:
1. Build /Game/InvOne via build_meta_human (CINEMATIC + HIGH) into /Game/_CleanInvOneAudit/Cinematic and persist all assets.
2. Export materials into /Game/_CleanInvOneAudit/Materials and save.
3. Spawn BP_InvOne in a clean neutral studio level and capture 8 multi-angle UE reference PNGs.
4. Export all assembled SkeletalMeshes (Face, Body, 4 fitted Outfits) as glTF and inspect/export Grooms & Materials.
Never modifies or saves /Game/InvOne.
"""
import json
import os
import traceback
import unreal

REPORT_PATH = r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\characters\invone\source\ue_build_capture_report.json"
REF_DIR = r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\characters\invone\validation"
ASM_DIR = r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\characters\invone\exported\assembled"
TEX_OUT_DIR = r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\characters\invone\textures"
os.makedirs(REF_DIR, exist_ok=True)
os.makedirs(ASM_DIR, exist_ok=True)
os.makedirs(TEX_OUT_DIR, exist_ok=True)

report = {"steps": {}, "built_assets": [], "bp_components": [], "exported_meshes": {}, "grooms_detail": {}, "exported_textures": {}}

def log_err(step, exc):
    report["steps"][step] = {"ok": False, "err": str(exc), "tb": traceback.format_exc()}

char = unreal.EditorAssetLibrary.load_asset("/Game/InvOne")
subsys = unreal.get_editor_subsystem(unreal.MetaHumanCharacterEditorSubsystem)
aes = unreal.get_editor_subsystem(unreal.AssetEditorSubsystem)
level_sub = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
actor_sub = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)

added = False
try:
    added = subsys.try_add_object_to_edit(char)
    report["steps"]["add_to_edit"] = {"ok": bool(added), "can_build": bool(subsys.can_build_meta_human(char))}

    # 1. Build MetaHuman (Cinematic + High) and save even if final ControlRig step warns
    try:
        build_params = unreal.MetaHumanCharacterEditorBuildParameters()
        build_params.pipeline_type = unreal.MetaHumanDefaultPipelineType.CINEMATIC
        build_params.pipeline_quality = unreal.MetaHumanQualityLevel.HIGH
        build_params.absolute_build_path = "/Game/_CleanInvOneAudit/Cinematic"
        build_params.common_folder_path = "/Game/_CleanInvOneAudit/Cinematic/Common"
        build_params.enable_wardrobe_item_validation = False
        subsys.build_meta_human(character=char, params=build_params)
        report["steps"]["build_cinematic"] = {"ok": True}
    except Exception as e:
        log_err("build_cinematic", e)
    finally:
        try:
            unreal.EditorAssetLibrary.save_directory("/Game/_CleanInvOneAudit/Cinematic", only_if_is_dirty=False, recursive=True)
            assets = unreal.EditorAssetLibrary.list_assets("/Game/_CleanInvOneAudit/Cinematic", recursive=True)
            report["built_assets"] = [str(a) for a in assets]
        except Exception as e2:
            log_err("save_cinematic", e2)

    # 2. Export materials & save
    try:
        mat_params = unreal.MetaHumanMaterialsExportParams()
        mat_params.project_path = "/Game/_CleanInvOneAudit/Materials"
        mat_params.apply_as_overrides = False
        unreal.MetaHumanCharacterExportBlueprintLibrary.export_materials(char, mat_params)
        unreal.EditorAssetLibrary.save_directory("/Game/_CleanInvOneAudit/Materials", only_if_is_dirty=False, recursive=True)
        mats = unreal.EditorAssetLibrary.list_assets("/Game/_CleanInvOneAudit/Materials", recursive=True)
        report["steps"]["export_materials"] = {"ok": True, "count": len(mats)}
    except Exception as e:
        log_err("export_materials", e)

    # 3. Clean studio level + neutral lighting + BP_InvOne capture
    try:
        level_sub.new_level("/Game/_CleanInvOneAudit/StudioTemp")
    except Exception:
        pass

    world = unreal.EditorLevelLibrary.get_editor_world()
    try:
        sky = actor_sub.spawn_actor_from_class(unreal.SkyLight, unreal.Vector(0, 0, 300), unreal.Rotator(0, 0, 0))
        sky.light_component.set_intensity(1.4)
        sky.light_component.set_light_color(unreal.LinearColor(0.95, 0.97, 1.0, 1.0))

        key = actor_sub.spawn_actor_from_class(unreal.DirectionalLight, unreal.Vector(0, 0, 300), unreal.Rotator(-32, -135, 0))
        key.light_component.set_intensity(3.0)
        key.light_component.set_light_color(unreal.LinearColor(1.0, 0.98, 0.95, 1.0))

        fill = actor_sub.spawn_actor_from_class(unreal.PointLight, unreal.Vector(-180, 180, 190), unreal.Rotator(0, 0, 0))
        fill.light_component.set_intensity_units(unreal.LightUnits.LUMENS)
        fill.light_component.set_intensity(3800.0)
        fill.light_component.set_attenuation_radius(900.0)
        fill.light_component.set_light_color(unreal.LinearColor(0.92, 0.96, 1.0, 1.0))

        front_fill = actor_sub.spawn_actor_from_class(unreal.PointLight, unreal.Vector(40, 220, 175), unreal.Rotator(0, 0, 0))
        front_fill.light_component.set_intensity_units(unreal.LightUnits.LUMENS)
        front_fill.light_component.set_intensity(2500.0)
        front_fill.light_component.set_attenuation_radius(900.0)

        rim = actor_sub.spawn_actor_from_class(unreal.PointLight, unreal.Vector(0, -200, 210), unreal.Rotator(0, 0, 0))
        rim.light_component.set_intensity_units(unreal.LightUnits.LUMENS)
        rim.light_component.set_intensity(3200.0)
        rim.light_component.set_attenuation_radius(900.0)

        ppv = actor_sub.spawn_actor_from_class(unreal.PostProcessVolume, unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0))
        ppv.unbound = True
        pp = ppv.settings
        pp.override_auto_exposure_bias = True
        pp.auto_exposure_bias = 0.2
        ppv.settings = pp
        report["steps"]["studio_lighting"] = {"ok": True}
    except Exception as e:
        log_err("studio_lighting", e)

    target_actor = None
    try:
        bp_asset = unreal.EditorAssetLibrary.load_asset("/Game/_CleanInvOneAudit/Cinematic/InvOne/BP_InvOne")
        if bp_asset:
            gen_cls = bp_asset.generated_class()
            target_actor = actor_sub.spawn_actor_from_class(gen_cls, unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0))
            for c in target_actor.get_components_by_class(unreal.SceneComponent):
                ci = {"name": c.get_name(), "class": type(c).__name__}
                if hasattr(c, "get_skeletal_mesh_asset") and c.get_skeletal_mesh_asset():
                    ci["skel_mesh"] = c.get_skeletal_mesh_asset().get_path_name()
                try:
                    ga = c.get_editor_property("groom_asset")
                    if ga:
                        ci["groom"] = ga.get_path_name()
                except Exception:
                    pass
                report["bp_components"].append(ci)
            report["steps"]["spawn_bp"] = {"ok": True, "actor": target_actor.get_name(), "components": len(report["bp_components"])}
    except Exception as e:
        log_err("spawn_bp", e)

    if target_actor:
        try:
            for c in target_actor.get_components_by_class(unreal.SkinnedMeshComponent):
                c.set_forced_lod(1)
            rt = unreal.RenderingLibrary.create_render_target2d(world, 1024, 1024, unreal.TextureRenderTargetFormat.RTF_RGBA8_SRGB)
            cap = actor_sub.spawn_actor_from_class(unreal.SceneCapture2D, unreal.Vector(0, 200, 100), unreal.Rotator(0, -90, 0))
            cc = cap.capture_component2d
            cc.texture_target = rt
            cc.capture_source = unreal.SceneCaptureSource.SCS_FINAL_COLOR_LDR
            cc.capture_every_frame = False
            cc.capture_on_movement = False

            origin, extent = target_actor.get_actor_bounds(False)
            top_z = max(185.0, origin.z + extent.z)
            head_z = top_z - 18.0
            mid_z = max(92.0, origin.z)
            report["actor_bounds"] = {
                "origin": [origin.x, origin.y, origin.z],
                "extent": [extent.x, extent.y, extent.z],
            }
            views = [
                ("ue_ref_front_body_posY", (0, 290, mid_z + 10), (0, 0, mid_z + 5), 40.0),
                ("ue_ref_front_body_negY", (0, -290, mid_z + 10), (0, 0, mid_z + 5), 40.0),
                ("ue_ref_34_body_XY", (205, 205, mid_z + 15), (0, 0, mid_z + 5), 40.0),
                ("ue_ref_side_body_posX", (290, 0, mid_z + 10), (0, 0, mid_z + 5), 40.0),
                ("ue_ref_face_posY", (0, 62, head_z), (0, 0, head_z), 28.0),
                ("ue_ref_face_negY", (0, -62, head_z), (0, 0, head_z), 28.0),
                ("ue_ref_face_34", (44, 44, head_z + 2), (0, 0, head_z), 28.0),
                ("ue_ref_face_posX", (62, 0, head_z), (0, 0, head_z), 28.0),
            ]
            captured = []
            for name, pos, tgt, fov in views:
                p = unreal.Vector(*pos)
                t = unreal.Vector(*tgt)
                rot = unreal.MathLibrary.find_look_at_rotation(p, t)
                cap.set_actor_location_and_rotation(p, rot, False, False)
                cc.fov_angle = fov
                cc.capture_scene()
                unreal.RenderingLibrary.export_render_target(world, rt, REF_DIR, name + ".png")
                out_p = os.path.join(REF_DIR, name + ".png")
                captured.append({"name": name + ".png", "exists": os.path.exists(out_p), "size": os.path.getsize(out_p) if os.path.exists(out_p) else 0})
            report["steps"]["capture_views"] = {"ok": True, "views": captured}
        except Exception as e:
            log_err("capture_views", e)

    # 4. Export all assembled SkeletalMeshes from BP_InvOne components via GLTFExporter + inspect Grooms
    opts = unreal.GLTFExportOptions()
    for ci in report["bp_components"]:
        sk_path = ci.get("skel_mesh")
        if sk_path:
            pkg = sk_path.split(".")[0]
            asset = unreal.EditorAssetLibrary.load_asset(pkg)
            if asset:
                out_glb = os.path.join(ASM_DIR, ci["name"] + "_" + asset.get_name() + ".glb")
                ok = unreal.GLTFExporter.export_to_gltf(asset, out_glb, opts, set())
                mats = []
                texs = set()
                for idx, sm in enumerate(asset.materials):
                    m = sm.material_interface
                    m_info = {"slot": str(sm.material_slot_name), "mat": m.get_path_name() if m else None}
                    if isinstance(m, unreal.MaterialInstance):
                        for tp in m.texture_parameter_values:
                            if tp.parameter_value:
                                texs.add(tp.parameter_value.get_path_name())
                    mats.append(m_info)
                report["exported_meshes"][ci["name"]] = {
                    "ok": bool(ok),
                    "asset": pkg,
                    "glb": out_glb,
                    "size": os.path.getsize(out_glb) if os.path.exists(out_glb) else 0,
                    "morph_count": len(asset.get_all_morph_target_names()) if hasattr(asset, "get_all_morph_target_names") else 0,
                    "materials": mats,
                    "textures": sorted(texs),
                }

        gr_path = ci.get("groom")
        if gr_path:
            pkg = gr_path.split(".")[0]
            ga = unreal.EditorAssetLibrary.load_asset(pkg)
            if ga:
                ginfo = {"asset": pkg, "groups_cards": [], "groups_meshes": []}
                try:
                    cards = ga.get_editor_property("hair_groups_cards")
                    ginfo["card_count"] = len(cards)
                    for idx, card in enumerate(cards):
                        sm = card.get_editor_property("imported_mesh") if hasattr(card, "get_editor_property") else None
                        c_entry = {"idx": idx, "imported_mesh": sm.get_path_name() if sm else None}
                        if sm:
                            out_glb = os.path.join(ASM_DIR, f"Groom_{ci['name']}_card{idx}.glb")
                            g_ok = unreal.GLTFExporter.export_to_gltf(sm, out_glb, opts, set())
                            c_entry["exported_glb"] = out_glb if g_ok else None
                        ginfo["groups_cards"].append(c_entry)
                except Exception as ge:
                    ginfo["cards_err"] = str(ge)
                report["grooms_detail"][ci["name"]] = ginfo

finally:
    try:
        if added and subsys.is_object_added_for_editing(char):
            subsys.remove_object_to_edit(char)
    except Exception:
        pass
    try:
        aes.close_all_asset_editors()
    except Exception:
        pass
    with open(REPORT_PATH, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)

unreal.SystemLibrary.quit_editor()
