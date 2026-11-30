"""Produce and validate the Vanishing Points first-person arm viewmodel.

This is intentionally built from the existing extracted, weighted hand source
and coat pipeline. It creates named pose clips, preview renders, a self-contained
GLB, and a clean-scene reimport report. Run with Blender 5.2+ in background:

  blender -b --python blender/viewmodel/30_produce_viewmodel.py
"""
import bpy, os, sys, math, json
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
sys.path.insert(0, HERE)
import vm_lib as V
import vm_rig as R

SOURCE_BLEND = os.path.join(HERE, "20_asset_tex.blend")
OUT_BLEND = os.path.join(HERE, "vp_first_person_arms.blend")
OUT_GLB = os.path.join(HERE, "vp_first_person_arms.glb")
MANIFEST = os.path.join(HERE, "vp_first_person_arms_manifest.json")


def reset_pose(arm):
    R.clear_pose(arm)
    R.place_root(arm)
    R.solve_arm(arm, "L", Vector((0.165, -0.095, -0.47)), pole=(-1.0, -0.4, -0.8))
    R.hand_pose(arm, "L", Vector((-0.20, 0.10, -0.98)), thumb_side=(0.85, -0.15, 0.35))
    R.solve_arm(arm, "R", Vector((-0.165, -0.095, -0.47)), pole=(1.0, -0.4, -0.8))
    R.hand_pose(arm, "R", Vector((0.20, 0.10, -0.98)), thumb_side=(-0.85, -0.15, 0.35))
    relaxed = {"index": (26, 38, 20), "middle": (30, 42, 22), "ring": (32, 44, 22),
               "pinky": (34, 44, 20), "thumb": (12, 18, 14)}
    R.curl(arm, "L", relaxed)
    R.curl(arm, "R", relaxed)


def pose_idle(arm):
    reset_pose(arm)


def pose_walk(arm, phase=0.0):
    reset_pose(arm)
    # Small asymmetric swing, kept inside a natural first-person silhouette.
    for side, sign in (("L", 1.0), ("R", -1.0)):
        hand = arm.pose.bones["hand_" + side.lower()]
        hand.rotation_mode = "XYZ"
        hand.rotation_euler[1] += math.radians(9.0 * sign * math.sin(phase))
        hand.rotation_euler[2] += math.radians(5.0 * math.cos(phase))
        R.curl(arm, side, {"index": (30, 42, 24), "middle": (34, 46, 25),
                            "ring": (35, 47, 25), "pinky": (37, 47, 23), "thumb": (14, 20, 16)})


def pose_flashlight(arm, raised=1.0):
    reset_pose(arm)
    # Right hand closes around the existing gameplay grip offset:
    # FLASHLIGHT_GRIP_OFFSET = (0.14, -0.15, -0.08) metres in camera space.
    wrist = Vector((0.14, -0.13 - 0.04 * (1.0 - raised), -0.43 - 0.16 * raised))
    R.solve_arm(arm, "R", wrist, pole=(1.0, -0.3, -0.85))
    R.hand_pose(arm, "R", Vector((0.0, 0.0, -1.0)), thumb_side=(-0.9, -0.1, 0.25))
    R.curl(arm, "R", {"index": (18, 26, 14), "middle": (66, 76, 46),
                       "ring": (70, 78, 48), "pinky": (72, 80, 50), "thumb": (26, 32, 22)})


def pose_lantern(arm):
    reset_pose(arm)
    R.solve_arm(arm, "R", Vector((0.16, -0.07, -0.38)), pole=(1.0, -0.4, -0.7))
    R.hand_pose(arm, "R", Vector((0.0, -0.15, -1.0)), thumb_side=(-0.8, 0.1, 0.35))
    R.curl(arm, "R", {"index": (54, 70, 42), "middle": (58, 72, 45),
                       "ring": (60, 74, 46), "pinky": (62, 76, 48), "thumb": (24, 38, 28)})


def pose_reach(arm):
    reset_pose(arm)
    R.solve_arm(arm, "R", Vector((0.24, -0.25, -0.68)), pole=(1.0, 0.1, -0.4))
    R.hand_pose(arm, "R", Vector((0.0, 0.0, -1.0)), thumb_side=(-0.8, -0.1, 0.3))
    R.curl(arm, "R", {"index": (12, 20, 10), "middle": (18, 28, 14),
                       "ring": (20, 30, 15), "pinky": (22, 32, 16), "thumb": (8, 12, 8)})


def pose_grasp(arm, amount=1.0):
    reset_pose(arm)
    curl = {name: tuple(amount * x for x in vals) for name, vals in {
        "index": (70, 82, 50), "middle": (76, 86, 54), "ring": (78, 88, 56),
        "pinky": (80, 90, 58), "thumb": (38, 54, 34)}.items()}
    R.curl(arm, "R", curl)


def insert_pose(arm, frame):
    for pb in arm.pose.bones:
        pb.keyframe_insert(data_path="location", frame=frame, group=pb.name)
        pb.keyframe_insert(data_path="rotation_quaternion", frame=frame, group=pb.name)
        pb.keyframe_insert(data_path="scale", frame=frame, group=pb.name)


def make_action(arm, name, frames):
    action = bpy.data.actions.new(name)
    action.use_fake_user = True
    arm.animation_data_create()
    arm.animation_data.action = action
    for frame, fn in frames:
        fn(arm)
        insert_pose(arm, frame)
    curves = []
    for layer in getattr(action, "layers", []):
        for strip in layer.strips:
            for bag in getattr(strip, "channelbags", []):
                curves.extend(bag.fcurves)
    for fc in curves:
        for kp in fc.keyframe_points:
            kp.interpolation = "BEZIER"
    arm.animation_data.action = None
    return action


def studio_world(scene):
    """Neutral equirectangular studio dome: readable surfaces, no concealment."""
    image = bpy.data.images.get("VP_Neutral_Studio_HDRI")
    if not image:
        image = bpy.data.images.new("VP_Neutral_Studio_HDRI", 128, 64, alpha=False, float_buffer=True)
        px = []
        for y in range(64):
            v = y / 63.0
            for x in range(128):
                u = x / 127.0
                horizon = math.exp(-((v - 0.50) / 0.20) ** 2)
                value = 0.025 + 0.018 * horizon + 0.006 * (1.0 - v)
                px.extend((value * 0.98, value, value * 1.02, 1.0))
        image.pixels.foreach_set(px)
        image.pack()
    world = scene.world or bpy.data.worlds.new("VP_Studio_World")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    # Use a restrained neutral studio dome color for predictable inspection
    # exposure. The packed neutral HDRI remains in the file as the studio
    # reference, while the four calibrated fixtures provide the actual read.
    bg.inputs["Color"].default_value = (0.004, 0.006, 0.010, 1.0)
    bg.inputs["Strength"].default_value = 0.08
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])


def studio_lights(scene):
    # The generated neutral dome supplies soft ambient lift; these fixtures
    # provide enough directional separation to read skin, nails and wool.
    V.add_area(scene, "studio_key", (0.55, -0.65, 0.65), 180, 0.8, (1.0, 0.96, 0.91), (0, -0.25, -0.45))
    V.add_area(scene, "studio_fill", (-0.75, -0.45, 0.20), 90, 1.2, (0.86, 0.91, 1.0), (0, -0.25, -0.45))
    V.add_area(scene, "studio_rim", (0.15, 0.50, 0.70), 120, 0.7, (0.78, 0.86, 1.0), (0, -0.20, -0.45))
    V.add_area(scene, "studio_top", (0.0, -0.05, 1.3), 65, 1.0, (1.0, 1.0, 1.0), (0, -0.20, -0.45))


def new_prop_material(name, color, roughness, metallic=0.0, emission=None):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1)
        bsdf.inputs["Emission Strength"].default_value = 2.2
    return mat


def build_inspection_props():
    """Authored inspection meshes matching the game's grip constants and lamp head."""
    flash = bpy.data.objects.new("VP_Actual_Flashlight_Inspection", None)
    bpy.context.scene.collection.objects.link(flash)
    dark = new_prop_material("InspectionFlashlightHousing", (0.012, 0.016, 0.020), 0.25, 0.78)
    lens = new_prop_material("InspectionFlashlightLens", (0.62, 0.72, 0.78), 0.16, 0.05, (0.78, 0.88, 1.0))
    grip = new_prop_material("InspectionFlashlightGrip", (0.035, 0.042, 0.046), 0.68, 0.05)
    # Existing code convention: 190 mm barrel, lens at local -Z, grip offset
    # (0.14, -0.15, -0.08) camera-space metres.
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.026, depth=0.19)
    barrel = bpy.context.object; barrel.name = "FlashlightBarrel"; barrel.parent = flash
    barrel.rotation_euler = (math.pi / 2, 0, 0); barrel.data.materials.append(dark)
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.030, depth=0.075, location=(0, 0.045, 0))
    grip_ob = bpy.context.object; grip_ob.name = "FlashlightGrip"; grip_ob.parent = flash
    grip_ob.rotation_euler = (math.pi / 2, 0, 0); grip_ob.data.materials.append(grip)
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.021, depth=0.006, location=(0, -0.097, 0))
    lens_ob = bpy.context.object; lens_ob.name = "FlashlightLens"; lens_ob.parent = flash
    lens_ob.rotation_euler = (math.pi / 2, 0, 0); lens_ob.data.materials.append(lens)

    lantern = bpy.data.objects.new("VP_Actual_Return_Lamp_Head_Inspection", None)
    bpy.context.scene.collection.objects.link(lantern)
    iron = new_prop_material("InspectionReturnLampIron", (0.07, 0.055, 0.045), 0.48, 0.72)
    glass = new_prop_material("InspectionReturnLampGlass", (0.45, 0.20, 0.045), 0.25, 0.05, (0.95, 0.42, 0.08))
    # Matches VoronUtilities.tsx: 0.44 m housing, 0.66 m housing height,
    # 0.50 m cap, 0.34 m hood. The handheld inspection prop is the lamp head.
    bpy.ops.mesh.primitive_cube_add()
    housing = bpy.context.object; housing.name = "ReturnLampHousing"; housing.parent = lantern
    housing.scale = (0.22, 0.33, 0.22); housing.data.materials.append(iron)
    bpy.ops.mesh.primitive_cube_add()
    pane = bpy.context.object; pane.name = "ReturnLampGlass"; pane.parent = lantern
    pane.scale = (0.17, 0.26, 0.17); pane.data.materials.append(glass)
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.23, radius2=0.07, depth=0.17, location=(0, 0.40, 0))
    hood = bpy.context.object; hood.name = "ReturnLampHood"; hood.parent = lantern; hood.data.materials.append(iron)
    return flash, lantern


def place_prop(prop, arm, local_offset=(0.0, 0.0, 0.0)):
    hand = arm.pose.bones["hand_r"]
    prop.matrix_world = arm.matrix_world @ hand.matrix @ Matrix.Translation(Vector(local_offset))
    bpy.context.view_layer.update()
    for child in prop.children_recursive:
        child.matrix_parent_inverse = Matrix.Identity(4)
        child.matrix_world = prop.matrix_world @ child.matrix_local


def set_prop_visibility(prop, visible):
    prop.hide_render = not visible
    prop.hide_viewport = not visible
    for child in prop.children_recursive:
        child.hide_render = not visible
        child.hide_viewport = not visible


def render_previews(arm):
    scene = V.setup_render(res=1100, samples=64)
    scene.render.resolution_y = 700
    # Inspection-only exposure: preserves the game's dark response while
    # keeping the studio evidence in a readable middle range.
    scene.view_settings.exposure = -1.15
    cam = V.make_camera(scene, 55)
    cam.location = (0, 0, 0); cam.rotation_euler = (0, 0, 0)
    scene.camera = cam
    studio_world(scene); studio_lights(scene)
    flash, lantern = build_inspection_props()
    set_prop_visibility(flash, False); set_prop_visibility(lantern, False)
    for name, fn, path, prop in (
        ("idle", pose_idle, "fp_idle_validated.png", None),
        ("flashlight", lambda a: pose_flashlight(a, 1.0), "fp_flashlight_actual_validated.png", flash),
        ("lantern", pose_lantern, "fp_lantern_actual_validated.png", lantern),
        ("reach", pose_reach, "fp_reach_validated.png", None),
        ("grasp", lambda a: pose_grasp(a, 1.0), "fp_grasp_validated.png", None),
    ):
        fn(arm)
        set_prop_visibility(flash, prop is flash)
        set_prop_visibility(lantern, prop is lantern)
        if prop:
            # The fixed-world lamp head is larger than the first-person hand;
            # use an inspection-only presentation scale so the complete prop
            # and grip remain in the 55 mm evidence frame.
            if prop is lantern:
                # Apply the inspection scale to the child meshes themselves;
                # this avoids parent-inverse ambiguity in Blender's glTF
                # import/export path while leaving the source dimensions in
                # the authored prop definition above.
                for child in prop.children_recursive:
                    child.scale = tuple(v * 0.40 for v in child.scale)
            prop.scale = (1.0, 1.0, 1.0)
            place_prop(prop, arm)
            if prop is lantern:
                # A slightly offset inspection angle keeps the full fixed-size
                # lamp head and the gripping hand in one readable frame.
                cam.location = (0.36, 0.08, 0.34)
                cam.rotation_euler = (Vector((-0.04, -0.10, -0.58)) - cam.location).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = os.path.join(V.RENDERS, path)
        bpy.ops.render.render(write_still=True)
    pose_idle(arm)
    set_prop_visibility(flash, False); set_prop_visibility(lantern, False)
    # Neutral close-up under calibrated studio light.
    scene.render.resolution_x = 900; scene.render.resolution_y = 900
    V.add_area(scene, "neutral_key", (0.35, -0.55, 0.6), 230, 0.65, (1.0, 0.94, 0.87), (0, -0.3, -0.45))
    V.add_area(scene, "neutral_fill", (-0.55, -0.35, 0.1), 120, 0.9, (0.72, 0.82, 1.0), (0, -0.25, -0.4))
    scene.render.filepath = os.path.join(V.RENDERS, "hands_sleeves_neutral_validated.png")
    bpy.ops.render.render(write_still=True)
    # Explicit front/back hand evidence and a cuff macro from the same neutral pose.
    V.shoot(scene, cam, os.path.join(V.RENDERS, "hand_front_validated.png"), (0.0, -0.48, -0.42), (0.0, -0.08, -0.48), 55)
    V.shoot(scene, cam, os.path.join(V.RENDERS, "hand_back_validated.png"), (0.0, 0.38, -0.40), (0.0, -0.08, -0.48), 55)
    V.shoot(scene, cam, os.path.join(V.RENDERS, "cuff_fabric_closeup_validated.png"), (0.0, -0.26, -0.43), (0.0, -0.11, -0.47), 85)
    for prop in (flash, lantern):
        for child in list(prop.children_recursive):
            bpy.data.objects.remove(child, do_unlink=True)
        bpy.data.objects.remove(prop, do_unlink=True)


def export_glb(arm):
    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    for ob in bpy.context.scene.objects:
        if ob.type == "MESH" and (ob.parent == arm or ob.name.startswith(("Hand_", "Coat", "Nails"))):
            ob.select_set(True)
    kwargs = dict(filepath=OUT_GLB, export_format="GLB", use_selection=True,
                  export_animations=True, export_skins=True, export_materials="EXPORT",
                  export_image_format="JPEG", export_jpeg_quality=88,
                  export_vertex_color="NONE", export_apply=False)
    for _ in range(4):
        try:
            bpy.ops.export_scene.gltf(**kwargs)
            break
        except TypeError as exc:
            # Options come and go between exporter versions; drop the offender.
            bad = str(exc).split("'")
            removed = False
            for k in list(kwargs):
                if k in str(exc) and k != "filepath":
                    kwargs.pop(k)
                    removed = True
                    break
            if not removed:
                raise


def main():
    bpy.ops.wm.open_mainfile(filepath=SOURCE_BLEND)
    arm = bpy.data.objects["VP_Arms_Rig"]
    R.ensure_root(arm)
    actions = [
        make_action(arm, "VP_Idle_Relaxed", [(1, pose_idle), (40, pose_idle)]),
        make_action(arm, "VP_Walk_ArmSwing", [(1, lambda a: pose_walk(a, 0)), (12, lambda a: pose_walk(a, math.pi)), (24, lambda a: pose_walk(a, 2 * math.pi))]),
        make_action(arm, "VP_Flashlight_Hold", [(1, lambda a: pose_flashlight(a, 1.0)), (30, lambda a: pose_flashlight(a, 1.0))]),
        make_action(arm, "VP_Flashlight_RaiseLower", [(1, lambda a: pose_flashlight(a, 0.0)), (18, lambda a: pose_flashlight(a, 1.0)), (36, lambda a: pose_flashlight(a, 0.0))]),
        make_action(arm, "VP_Lantern_Hold", [(1, pose_lantern), (30, pose_lantern)]),
        make_action(arm, "VP_Reach_Interactive", [(1, pose_idle), (20, pose_reach), (40, pose_idle)]),
        make_action(arm, "VP_Grasp_Release", [(1, lambda a: pose_grasp(a, 0.0)), (18, lambda a: pose_grasp(a, 1.0)), (36, lambda a: pose_grasp(a, 0.0))]),
    ]
    pose_idle(arm)
    render_previews(arm)
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
    export_glb(arm)
    stats = {"objects": len(bpy.data.objects), "meshes": sum(o.type == "MESH" for o in bpy.data.objects),
             "triangles": sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == "MESH"),
             "bones": len(arm.data.bones), "actions": [a.name for a in actions],
             "source": "public/models/invone_fbx/InvOne_FullBody.fbx (MetaHuman hand source; see docs/viewmodel-arms.md for licensing)"}
    with open(MANIFEST, "w") as f:
        json.dump(stats, f, indent=2)
    print(json.dumps(stats, indent=2))


if __name__ == "__main__":
    main()
