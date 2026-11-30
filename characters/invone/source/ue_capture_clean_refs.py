"""Capture clean neutral-studio UE reference views of assembled BP_InvOne AND test use_cards / Groom visibility."""
import json
import os
import traceback
import unreal

REF_DIR = r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\characters\invone\validation"
REPORT_PATH = r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\characters\invone\source\clean_capture_report.json"
os.makedirs(REF_DIR, exist_ok=True)

report = {"grooms": [], "views": [], "errors": []}

level_sub = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
actor_sub = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)

# Destroy existing clutter in current world (e.g. Lvl_IntroRoom backdrop/text/bright lights)
for a in list(actor_sub.get_all_level_actors()):
    try:
        actor_sub.destroy_actor(a)
    except Exception:
        pass

world = unreal.EditorLevelLibrary.get_editor_world()

# Clean neutral 3-point lighting with controlled exposure (no blown-out highlights)
sky = actor_sub.spawn_actor_from_class(unreal.SkyLight, unreal.Vector(0, 0, 300), unreal.Rotator(0, 0, 0))
sky.light_component.set_intensity(0.65)
sky.light_component.set_light_color(unreal.LinearColor(0.95, 0.97, 1.0, 1.0))

key = actor_sub.spawn_actor_from_class(unreal.DirectionalLight, unreal.Vector(0, 0, 300), unreal.Rotator(-32, -135, 0))
key.light_component.set_intensity(1.8)
key.light_component.set_light_color(unreal.LinearColor(1.0, 0.97, 0.94, 1.0))

fill = actor_sub.spawn_actor_from_class(unreal.PointLight, unreal.Vector(-160, 180, 180), unreal.Rotator(0, 0, 0))
fill.light_component.set_intensity_units(unreal.LightUnits.LUMENS)
fill.light_component.set_intensity(950.0)
fill.light_component.set_attenuation_radius(900.0)

rim = actor_sub.spawn_actor_from_class(unreal.PointLight, unreal.Vector(0, -180, 210), unreal.Rotator(0, 0, 0))
rim.light_component.set_intensity_units(unreal.LightUnits.LUMENS)
rim.light_component.set_intensity(1400.0)
rim.light_component.set_attenuation_radius(900.0)

ppv = actor_sub.spawn_actor_from_class(unreal.PostProcessVolume, unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0))
ppv.unbound = True
pp = ppv.settings
pp.override_auto_exposure_bias = True
pp.auto_exposure_bias = -0.35
ppv.settings = pp

# Dark matte cyclorama backdrop so character silhouette & hair show clearly
cube_mesh = unreal.EditorAssetLibrary.load_asset("/Engine/BasicShapes/Cube.Cube")
if cube_mesh:
    mat_floor = unreal.EditorAssetLibrary.load_asset("/Engine/BasicShapes/BasicShapeMaterial")
    for loc, scl in [((0, -300, 120), (10, 0.2, 6)), ((0, 0, -5), (10, 10, 0.1)), ((-350, 0, 120), (0.2, 10, 6)), ((350, 0, 120), (0.2, 10, 6))]:
        sm = actor_sub.spawn_actor_from_class(unreal.StaticMeshActor, unreal.Vector(*loc), unreal.Rotator(0, 0, 0))
        sm.static_mesh_component.set_static_mesh(cube_mesh)
        sm.set_actor_scale3d(unreal.Vector(*scl))

bp_asset = unreal.EditorAssetLibrary.load_asset("/Game/_CleanInvOneAudit/Cinematic/InvOne/BP_InvOne")
actor = actor_sub.spawn_actor_from_class(bp_asset.generated_class(), unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0))

for c in actor.get_components_by_class(unreal.SkinnedMeshComponent):
    c.set_forced_lod(1)

for gc in actor.get_components_by_class(unreal.GroomComponent):
    try:
        gc.set_editor_property("use_cards", True)
        gc.prestream_mesh_lods(0)
        ga = gc.get_editor_property("groom_asset")
        report["grooms"].append({"name": gc.get_name(), "use_cards": True, "groom": ga.get_path_name() if ga else None})
    except Exception as e:
        report["errors"].append(str(e))

rt = unreal.RenderingLibrary.create_render_target2d(world, 1024, 1024, unreal.TextureRenderTargetFormat.RTF_RGBA8_SRGB)
cap = actor_sub.spawn_actor_from_class(unreal.SceneCapture2D, unreal.Vector(0, 290, 100), unreal.Rotator(0, -90, 0))
cc = cap.capture_component2d
cc.texture_target = rt
cc.capture_source = unreal.SceneCaptureSource.SCS_FINAL_COLOR_LDR
cc.capture_every_frame = False
cc.capture_on_movement = False

views = [
    ("ue_studio_front_body", (0, 310, 100), (0, 0, 95), 40.0),
    ("ue_studio_34_body", (210, 220, 112), (0, 0, 96), 40.0),
    ("ue_studio_profile_body", (310, 0, 100), (0, 0, 95), 40.0),
    ("ue_studio_front_face", (0, 82, 174), (0, 0, 174), 28.0),
    ("ue_studio_34_face", (58, 60, 176), (0, 0, 174), 28.0),
    ("ue_studio_profile_face", (82, 0, 174), (0, 0, 174), 28.0),
]

for name, pos, tgt, fov in views:
    p = unreal.Vector(*pos)
    t = unreal.Vector(*tgt)
    rot = unreal.MathLibrary.find_look_at_rotation(p, t)
    cap.set_actor_location_and_rotation(p, rot, False, False)
    cc.fov_angle = fov
    cc.capture_scene()
    unreal.RenderingLibrary.export_render_target(world, rt, REF_DIR, name + ".png")
    out_p = os.path.join(REF_DIR, name + ".png")
    report["views"].append({"name": name + ".png", "exists": os.path.exists(out_p), "size": os.path.getsize(out_p) if os.path.exists(out_p) else 0})

with open(REPORT_PATH, "w", encoding="utf-8") as f:
    json.dump(report, f, indent=2)
unreal.SystemLibrary.quit_editor()
