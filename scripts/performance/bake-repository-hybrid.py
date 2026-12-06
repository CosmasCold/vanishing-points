"""Offline Cycles bake of the authored Repository export; never modifies sources.

Static sconces: direct + indirect in the atlas. Ceiling key: indirect only;
its direct light stays native so moving doors/objects cast correct live shadows.
Switchable lamps and movable receivers are excluded from the bake entirely.
"""
import argparse
import hashlib
import json
import math
import sys
import time
import struct
import subprocess
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

parser = argparse.ArgumentParser()
parser.add_argument('--directory', default='artifacts/captures/archive-repository-hybrid')
parser.add_argument('--resolution', type=int, default=2048)
parser.add_argument('--samples', type=int, default=32)
parser.add_argument('--inspect-only', action='store_true')
parser.add_argument('--reflection-only', action='store_true')
parser.add_argument('--refined', action='store_true', help='Connected prototype ambient bake, spatial samples and half-float ZIP assets')
parser.add_argument('--batch-size', type=int, default=12)
parser.add_argument('--joined-target', action='store_true', help='Join disposable copies only for baking, retaining original receiver exports')
args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
if args.batch_size < 1 or args.batch_size > 16:
    parser.error('--batch-size must be between 1 and 16')
directory = Path(args.directory).resolve()
manifest = json.loads((directory / 'manifest.json').read_text())
source_bytes = (directory / 'source.glb').read_bytes()
gltf = json.loads(source_bytes[20:20 + struct.unpack_from('<I', source_bytes, 12)[0]])
exported_receivers = {node['name'] for node in gltf['nodes'] if 'mesh' in node}
transmitting_covers = {
    node['name'] for node in gltf['nodes'] if 'mesh' in node
    and any((material := gltf.get('materials', [])[primitive['material']]).get('extras', {}).get('archivePracticalShade')
            or material.get('extras', {}).get('archiveOpalGlobe')
            or material.get('name') in ('CeilingLamp_BankersGreen_Shade', 'CeilingLamp_BrownGlass_Shade')
            for primitive in gltf['meshes'][node['mesh']]['primitives'] if 'material' in primitive)
}
del source_bytes, gltf
started = time.time()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(directory / 'source.glb'))
scene = bpy.context.scene
mesh_info = {item['id']: item for item in manifest['meshes']}
meshes = [obj for obj in scene.objects if obj.type == 'MESH']
overlay_ids = {item['id'] for item in manifest.get('liveOverlays', [])}
overlays = [obj for obj in meshes if obj.name in overlay_ids]
static = [obj for obj in meshes if obj.name not in overlay_ids and not mesh_info.get(obj.name, {}).get('dynamic', True)]
dynamic = [obj for obj in meshes if obj not in static and obj not in overlays]
print('REPOSITORY_IMPORT', json.dumps({'meshes': len(meshes), 'static': len(static), 'dynamic': len(dynamic),
      'triangles': sum(len(obj.data.loop_triangles) for obj in meshes)}), flush=True)
if {obj.name for obj in meshes} != exported_receivers:
    raise RuntimeError('Export/import receiver mismatch; refuse to bake incomplete authored content')
if args.inspect_only:
    for obj in static:
        print('STATIC_RECEIVER', obj.name, len(obj.data.polygons), mesh_info[obj.name]['path'][:100])
    sys.exit(0)

scene.render.engine = 'CYCLES'
preferences = bpy.context.preferences.addons['cycles'].preferences
preferences.compute_device_type = 'OPTIX'
preferences.get_devices()
for device in preferences.devices:
    device.use = device.type == 'OPTIX'
scene.cycles.device = 'GPU'
scene.cycles.samples = args.samples
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 6
scene.cycles.diffuse_bounces = 4
scene.cycles.glossy_bounces = 2
scene.cycles.transmission_bounces = 4
scene.render.bake.margin = 2
scene.render.bake.use_selected_to_active = False
scene.render.threads_mode = 'FIXED'
scene.render.threads = 4

# Three uses Y-up; Blender's glTF importer maps it to Z-up.
def position(value):
    return Vector((value[0], -value[2], value[1]))

if args.refined:
    # glTF cannot serialize createPlasteredWallMaterial's GLSL retint. Restore
    # its palette for static transport/probes as well as the runtime surface.
    # Fine world-space plaster detail remains with the authoritative GLSL hook;
    # the offline diffuse transport uses its luminance-normalized base colour.
    palettes = {'archive-carrel-antique-olive-plaster': ('535840', .36, .78, .55, 1.38),
                'archive-corridor-smoky-mushroom-plaster': ('70695F', .36, .78, .55, 1.38),
                'archive-corridor-wainscot': ('372820', .05, .5, .42, 1.48)}
    def linear_channel(value):
        value /= 255
        return value / 12.92 if value <= .04045 else ((value + .055) / 1.055) ** 2.4
    for material in bpy.data.materials:
        treatment = palettes.get(material.name)
        if not treatment or not material.use_nodes:
            continue
        palette, luma_reference, gamma, low, high = treatment
        tree = material.node_tree
        bsdf = next((node for node in tree.nodes if node.type == 'BSDF_PRINCIPLED'), None)
        if not bsdf:
            continue
        base = bsdf.inputs['Base Color']
        tint = tuple(linear_channel(int(palette[i:i+2], 16)) for i in (0, 2, 4))
        if base.is_linked:
            original = base.links[0].from_socket
            luminance = tree.nodes.new('ShaderNodeRGBToBW'); tree.links.new(original, luminance.inputs[0])
            previous = luminance.outputs[0]
            for operation, value in [('DIVIDE', luma_reference), ('POWER', gamma), ('MAXIMUM', low), ('MINIMUM', high)]:
                node = tree.nodes.new('ShaderNodeMath'); node.operation = operation
                tree.links.new(previous, node.inputs[0]); node.inputs[1].default_value = value; previous = node.outputs[0]
            scale = tree.nodes.new('ShaderNodeVectorMath'); scale.operation = 'SCALE'; scale.inputs[0].default_value = tint
            tree.links.new(previous, scale.inputs[3]); tree.links.new(scale.outputs[0], base)
        else:
            base.default_value = (*tint, 1)

for obj in list(scene.objects):
    if obj.type == 'LIGHT':
        bpy.data.objects.remove(obj, do_unlink=True)
key_lights = []
baked_lights = []
for fixture in manifest['lights']:
    if fixture['dynamic'] or fixture['intensity'] <= 0 or fixture['type'] not in ('PointLight', 'SpotLight') or (not args.refined and fixture.get('distance', 0) < 1):
        continue
    spot = fixture['type'] == 'SpotLight'
    light = bpy.data.lights.new(fixture['id'], 'SPOT' if spot else 'POINT')
    light.color = fixture['color']
    angle = min(fixture.get('angle', math.pi / 2), math.pi / 2 - 0.001)
    solid_angle = 2 * math.pi * (1 - math.cos(angle)) if spot else 4 * math.pi
    light.energy = fixture['intensity'] * solid_angle
    light.use_shadow = not fixture['fill']
    light.shadow_soft_size = 0.035 if spot else 0.06
    if spot:
        light.spot_size = angle * 2
        light.spot_blend = fixture.get('penumbra', 0.8)
    obj = bpy.data.objects.new(fixture['id'], light)
    scene.collection.objects.link(obj)
    obj.location = position(fixture['position'])
    if spot:
        direction = position(fixture['target']) - obj.location
        obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    (key_lights if fixture['runtimeKey'] else baked_lights).append(obj)

world = bpy.data.worlds.new('Repository static environment')
scene.world = world
world.use_nodes = True
nodes = world.node_tree.nodes
environment = nodes.new('ShaderNodeTexEnvironment')
environment.image = bpy.data.images.load(str(Path('public/hdri/combination_room_4k.hdr').resolve()))
multiply = nodes.new('ShaderNodeVectorMath')
multiply.operation = 'SCALE'
multiply.inputs[3].default_value = 0.18
world.node_tree.links.new(environment.outputs['Color'], multiply.inputs[0])
ambient = nodes.new('ShaderNodeVectorMath')
ambient.operation = 'ADD'
# The native ambient and hemisphere irradiance are included offline rather
# than added again by the runtime. Keep their warm low-frequency contribution.
ambient.inputs[1].default_value = (0.042, 0.033, 0.021)
world.node_tree.links.new(multiply.outputs['Vector'], ambient.inputs[0])
world.node_tree.links.new(ambient.outputs['Vector'], nodes['Background'].inputs['Color'])
nodes['Background'].inputs['Strength'].default_value = 1

for obj in dynamic:
    obj.hide_render = True
for obj in overlays:
    obj.hide_render = True
for obj in meshes:
    # Native practical covers transmit/spill light. Treating the exported cover
    # as an opaque Cycles shadow blocker extinguishes its own static fixture.
    # Keep the cover visible; walls, furniture and other casters still occlude.
    obj.visible_shadow = mesh_info[obj.name].get('castShadow', True) and not (args.refined and obj.name in transmitting_covers)

if args.reflection_only:
    if args.refined:
        # A receiver using probes is not necessarily a moving prop. Include the
        # fixed workstations in reflections, but leave moving leaves/props out.
        for obj in dynamic:
            path = mesh_info[obj.name]['path']
            obj.hide_render = bool('EntranceDoor' in path or '/door/' in path or 'repository-camera' in path)
    camera_data = bpy.data.cameras.new('RepositoryStaticReflection')
    camera_data.type = 'PANO'
    camera_data.panorama_type = 'EQUIRECTANGULAR'
    camera = bpy.data.objects.new('RepositoryStaticReflection', camera_data)
    scene.collection.objects.link(camera)
    camera.rotation_euler = (math.pi / 2, 0, 0)
    scene.camera = camera
    scene.render.resolution_x = 1024
    scene.render.resolution_y = 512
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'OPEN_EXR'
    scene.render.image_settings.color_mode = 'RGB'
    if args.refined:
        scene.render.image_settings.color_depth = '16'
        scene.render.image_settings.exr_codec = 'ZIP'
    locations = [('reflection.exr', [0, 1.7, 9.4])]
    if args.refined:
        locations += [('reflection-carrel.exr', [0, 1.7, 2]), ('reflection-corridor.exr', [10, 1.7, 10.2]), ('reflection-west.exr', [-10, 1.7, 9.8])]
    for filename, center in locations:
        camera.location = position(center)
        scene.render.filepath = str(directory / filename)
        bpy.ops.render.render(write_still=True)
        if not args.refined:
            continue
        # Reflection calibration is independent of diffuse irradiance. Preserve
        # local practical reflections and restore the cool authored HDR field.
        reflection = bpy.data.images.load(str(directory / filename), check_existing=False)
        source = environment.image.copy()
        source.scale(1024, 512)
        local = np.array(reflection.pixels[:], dtype=np.float32).reshape((-1, 4))
        distant = np.array(source.pixels[:], dtype=np.float32).reshape((-1, 4))
        local[:, :3] = local[:, :3] * 0.65 + distant[:, :3] * 0.28
        local[:, 3] = 1
        reflection.pixels.foreach_set(local.ravel())
        reflection.save_render(str(directory / filename), scene=scene)
    print('REPOSITORY_REFLECTION_COMPLETE', time.time() - started, flush=True)
    bpy.ops.wm.quit_blender()
    sys.exit(0)

# Preserve authored UV0 for albedo, normal, roughness and metalness. Only the
# additional irradiance UV is unwrapped/packed; geometry detail is unchanged.
authored_uv_hashes = {}
for obj in static:
    obj.data = obj.data.copy()
    if not obj.data.uv_layers:
        obj.data.uv_layers.new(name='UVMap')
    original_uv = obj.data.uv_layers[0].name
    # Several authored meshes carry ten UV attributes although their materials
    # use only UV0. Blender supports eight: retain every named UV actually used
    # by a material and remove only unreferenced attributes from this bake copy.
    used_uvs = {original_uv}
    for slot in obj.material_slots:
        if slot.material and slot.material.use_nodes:
            for node in slot.material.node_tree.nodes:
                if node.type == 'UVMAP' and node.outputs['UV'].is_linked:
                    used_uvs.add(node.uv_map)
                if node.type == 'NORMAL_MAP' and node.uv_map:
                    used_uvs.add(node.uv_map)
    highest_used = max(i for i, layer in enumerate(obj.data.uv_layers) if layer.name in used_uvs)
    for i, uv_layer in list(enumerate(obj.data.uv_layers))[::-1]:
        if i > highest_used:
            obj.data.uv_layers.remove(uv_layer)
    original_values = np.empty(len(obj.data.uv_layers[0].data) * 2, dtype=np.float32)
    obj.data.uv_layers[0].data.foreach_get('uv', original_values)
    authored_uv_hashes[obj.name] = hashlib.sha256(original_values.tobytes()).hexdigest()
    bake_uv = obj.data.uv_layers.new(name='BakeUV')
    obj.data.uv_layers.active = bake_uv
    obj.data.uv_layers[0].active_render = True
    for slot in obj.material_slots:
        material = slot.material
        if not material or not material.use_nodes:
            continue
        uv = material.node_tree.nodes.get('RepositoryAuthoredUV')
        if not uv:
            uv = material.node_tree.nodes.new('ShaderNodeUVMap')
            uv.name = 'RepositoryAuthoredUV'
            uv.uv_map = original_uv
            for node in material.node_tree.nodes:
                if node.type == 'TEX_IMAGE' and not node.inputs['Vector'].is_linked:
                    material.node_tree.links.new(uv.outputs['UV'], node.inputs['Vector'])

bpy.ops.object.select_all(action='DESELECT')
for obj in static:
    obj.select_set(True)
bpy.context.view_layer.objects.active = static[0]
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.001)
bpy.ops.uv.average_islands_scale()
bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='SCALED', margin=0.001)
bpy.ops.object.mode_set(mode='OBJECT')
print('REPOSITORY_UVS_READY', round(time.time() - started, 2), flush=True)
for obj in static:
    print('BAKE_RECEIVER', obj.name, 'UVS', list(obj.data.uv_layers.keys()), 'MATERIALS', [slot.material.name if slot.material else None for slot in obj.material_slots], flush=True)
    if 'BakeUV' not in obj.data.uv_layers:
        raise RuntimeError('Bake UV lost before baking: ' + obj.name)
    if any(co < -0.0001 or co > 1.0001 for loop in obj.data.uv_layers['BakeUV'].data for co in loop.uv):
        raise RuntimeError('Irradiance UV outside atlas: ' + obj.name)
    original_values = np.empty(len(obj.data.uv_layers[0].data) * 2, dtype=np.float32)
    obj.data.uv_layers[0].data.foreach_get('uv', original_values)
    if hashlib.sha256(original_values.tobytes()).hexdigest() != authored_uv_hashes[obj.name]:
        raise RuntimeError('Authored UV0 changed: ' + obj.name)

target = None
if args.joined_target:
    # Only disposable copies are joined. Hide original receivers during baking
    # to avoid coincident self-occlusion. Preserve each source's shadow-ray
    # visibility with a transparent shadow-only material branch where needed.
    bpy.ops.object.select_all(action='DESELECT')
    copies = []
    target_materials = {}
    for obj in static:
        copy = obj.copy(); copy.data = obj.data.copy()
        for slot in copy.material_slots:
            if not slot.material:
                continue
            key = (slot.material.name, obj.visible_shadow)
            if key not in target_materials:
                material = slot.material.copy()
                if not obj.visible_shadow:
                    tree = material.node_tree
                    output = next(node for node in tree.nodes if node.type == 'OUTPUT_MATERIAL' and node.is_active_output)
                    original = output.inputs['Surface'].links[0].from_socket
                    path = tree.nodes.new('ShaderNodeLightPath')
                    transparent = tree.nodes.new('ShaderNodeBsdfTransparent')
                    mix = tree.nodes.new('ShaderNodeMixShader')
                    tree.links.new(path.outputs['Is Shadow Ray'], mix.inputs[0]); tree.links.new(original, mix.inputs[1])
                    tree.links.new(transparent.outputs[0], mix.inputs[2]); tree.links.new(mix.outputs[0], output.inputs['Surface'])
                target_materials[key] = material
            slot.material = target_materials[key]
        bpy.context.collection.objects.link(copy)
        copy.select_set(True); copies.append(copy)
        obj.hide_render = True
    bpy.context.view_layer.objects.active = copies[0]
    bpy.ops.object.join()
    target = bpy.context.object
    target.name = 'RepositoryOfflineBakeTarget'
    target.visible_shadow = target.visible_diffuse = target.visible_glossy = target.visible_transmission = target.visible_camera = True
    if 'BakeUV' not in target.data.uv_layers:
        raise RuntimeError('Combined target lost globally packed bake UVs')

def bake(name, pass_filter, bake_type='DIFFUSE'):
    image = bpy.data.images.new(name, width=args.resolution, height=args.resolution, float_buffer=True)
    image.colorspace_settings.name = 'Non-Color'
    materials = {slot.material for obj in ([target] if target is not None else static) for slot in obj.material_slots if slot.material}
    for material in materials:
        material.use_nodes = True
        node = material.node_tree.nodes.get('RepositoryBakeTarget') or material.node_tree.nodes.new('ShaderNodeTexImage')
        node.name = 'RepositoryBakeTarget'
        node.image = image
        material.node_tree.nodes.active = node
    print('REPOSITORY_BAKE_BEGIN', name, flush=True)
    # Cycles allocates a full atlas-sized bake buffer per selected receiver.
    # Bound offline selection memory for the connected scene; all batches write
    # their disjoint, globally packed UV islands into the same cleared image.
    bpy.ops.object.select_all(action='DESELECT')
    receivers = [target] if target is not None else static
    for start in range(0, len(receivers), args.batch_size):
        selected = receivers[start:start + args.batch_size]
        for obj in selected:
            obj.select_set(True)
        bpy.context.view_layer.objects.active = selected[0]
        bpy.ops.object.bake(type=bake_type, pass_filter=pass_filter, uv_layer='BakeUV', use_clear=False, margin=2)
        for obj in selected:
            obj.select_set(False)
        print('REPOSITORY_BAKE_BATCH', name, min(start + args.batch_size, len(receivers)), '/', len(receivers), flush=True)
    values = np.empty(len(image.pixels), dtype=np.float32)
    image.pixels.foreach_get(values)
    print('REPOSITORY_BAKE_END', name, 'seconds', round(time.time() - started, 2), 'max', float(np.max(values)), flush=True)
    return image, values

# Ceiling direct is excluded, but its bounced contribution is retained.
indirect_image, indirect = bake('RepositoryStaticIndirect', {'INDIRECT'})
for light in key_lights:
    light.hide_render = True
direct_image, direct = bake('RepositoryStaticDirect', {'DIRECT'})
combined = np.maximum(indirect + direct, 0)
if args.refined:
    # The production ambient/hemisphere field is deliberately unoccluded. A
    # world-light bake alone cannot reproduce it inside an enclosed room. Bake
    # world normals into the same UV atlas, then add that low-frequency field
    # offline, with no extra runtime lights or global exposure compensation.
    saved = []
    for material in {slot.material for obj in ([target] if target is not None else static) for slot in obj.material_slots if slot.material}:
        tree = material.node_tree
        output = next(node for node in tree.nodes if node.type == 'OUTPUT_MATERIAL' and node.is_active_output)
        previous = output.inputs['Surface'].links[0].from_socket if output.inputs['Surface'].links else None
        normal = tree.nodes.new('ShaderNodeNewGeometry')
        scale = tree.nodes.new('ShaderNodeVectorMath'); scale.operation = 'SCALE'; scale.inputs[3].default_value = 0.5
        offset = tree.nodes.new('ShaderNodeVectorMath'); offset.operation = 'ADD'; offset.inputs[1].default_value = (0.5, 0.5, 0.5)
        emission = tree.nodes.new('ShaderNodeEmission')
        tree.links.new(normal.outputs['Normal'], scale.inputs[0]); tree.links.new(scale.outputs['Vector'], offset.inputs[0])
        tree.links.new(offset.outputs['Vector'], emission.inputs['Color']); tree.links.new(emission.outputs[0], output.inputs['Surface'])
        saved.append((tree, output, previous, [normal, scale, offset, emission]))
    _, encoded = bake('RepositoryWorldNormals', set(), 'EMIT')
    normals = encoded.reshape((-1, 4))[:, :3]
    valid = normals.sum(axis=1) > 0.01
    blend = np.clip(normals[:, 2], 0, 1)[:, None]  # Blender Z = Three Y
    def linear(hex_value):
        rgb = np.array([int(hex_value[i:i+2], 16) / 255 for i in (0, 2, 4)])
        return np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
    hemisphere = (linear('4b3e2d') * (1 - blend) + linear('e3d3ae') * blend) * 0.18
    irradiance = hemisphere + linear('e1cd9f') * 0.062 + linear('E8C58D') * 0.28
    combined.reshape((-1, 4))[valid, :3] += irradiance[valid] / (math.pi * 1.5)
    for tree, output, previous, temporary in saved:
        if previous is not None:
            tree.links.new(previous, output.inputs['Surface'])
        for node in temporary:
            tree.nodes.remove(node)
combined[3::4] = 1
atlas = bpy.data.images.new('RepositoryIrradiance', width=args.resolution, height=args.resolution, float_buffer=True)
atlas.colorspace_settings.name = 'Non-Color'
atlas.pixels.foreach_set(combined)
atlas.filepath_raw = str(directory / 'lightmap.exr')
atlas.file_format = 'OPEN_EXR'
encoding_report = None
if args.refined:
    atlas.filepath_raw = str(directory / 'lightmap-reference.exr')
    atlas.save()
    scene.render.image_settings.file_format = 'OPEN_EXR'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.color_depth = '16'
    scene.render.image_settings.exr_codec = 'ZIP'
    atlas.save_render(str(directory / 'lightmap.exr'), scene=scene)
    atlas.filepath_raw = str(directory / 'lightmap-rgbe.hdr'); atlas.file_format = 'HDR'; atlas.save()
    reference = combined.reshape((-1, 4))[:, :3]
    encoding_report = {}
    for filename in ('lightmap.exr', 'lightmap-rgbe.hdr'):
        decoded = bpy.data.images.load(str(directory / filename), check_existing=False)
        pixels = np.empty(len(decoded.pixels), dtype=np.float32); decoded.pixels.foreach_get(pixels)
        error = pixels.reshape((-1, 4))[:, :3] - reference
        encoding_report[filename] = {'bytes': (directory / filename).stat().st_size,
          'rmse': float(np.sqrt(np.mean(error ** 2))), 'maximumAbsoluteError': float(np.max(np.abs(error))),
          'relativeRmsError': float(np.sqrt(np.mean(error ** 2)) / max(1e-9, np.sqrt(np.mean(reference ** 2))))}
    encoding_report['referenceBytes'] = (directory / 'lightmap-reference.exr').stat().st_size
else:
    atlas.save()

# A coarse room irradiance probe for movable receivers. Fit the low-frequency
# directional field from the actual baked receiver samples (not direct lights).
samples = []
rgb = combined.reshape((args.resolution, args.resolution, 4))
for obj in static:
    uv = obj.data.uv_layers['BakeUV'].data
    normal_matrix = obj.matrix_world.to_3x3().inverted().transposed()
    for polygon in obj.data.polygons:
        transformed_normal = normal_matrix @ polygon.normal
        world_area = polygon.area * abs(obj.matrix_world.to_3x3().determinant()) * transformed_normal.length
        if world_area < 0.002:
            continue
        coords = [uv[i].uv for i in polygon.loop_indices]
        u = sum(co.x for co in coords) / len(coords)
        v = sum(co.y for co in coords) / len(coords)
        color = rgb[min(args.resolution - 1, int(v * args.resolution)), min(args.resolution - 1, int(u * args.resolution)), :3]
        normal = transformed_normal.normalized()
        x, y, z = normal.x, normal.z, -normal.y
        point = obj.matrix_world @ polygon.center
        samples.append(([0.886227, 1.023328 * y, 1.023328 * z, 1.023328 * x], color * math.pi * (1.5 if args.refined else 1), world_area,
                        [point.x, point.z, -point.y]))
design = np.array([sample[0] for sample in samples])
values = np.array([sample[1] for sample in samples])
weights = np.sqrt(np.array([sample[2] for sample in samples]))
weighted = design * weights[:, None]
coefficients = np.linalg.solve(weighted.T @ weighted + np.eye(4) * weights.sum() * 0.001,
                               weighted.T @ (values * weights[:, None]))
probe = np.zeros((9, 3))
probe[:4] = coefficients
spatial_probes = []
if args.refined:
    for center in ([0, 1.2, 2], [0, 1.2, 8], [0, 1.2, 12], [8, 1.2, 10.2], [16, 1.2, 10.2], [-8, 1.2, 9.8], [-16, 1.2, 9.8]):
        distances = np.linalg.norm((np.array([sample[3] for sample in samples]) - center)[:, [0, 2]], axis=1)
        spatial_weights = weights * np.exp(-(distances / 4) ** 2)
        local = design * spatial_weights[:, None]
        local_coefficients = np.linalg.solve(local.T @ local + np.eye(4) * max(spatial_weights.sum(), 0.001) * 0.001,
                                             local.T @ (values * spatial_weights[:, None]))
        local_probe = np.zeros((9, 3)); local_probe[:4] = local_coefficients
        spatial_probes.append({'position': center, 'sh': local_probe.tolist()})

if target is not None:
    bpy.data.objects.remove(target, do_unlink=True)
    for obj in static:
        obj.hide_render = False
for obj in dynamic:
    obj.hide_render = False
for obj in overlays:
    obj.hide_render = False
for obj in static:
    obj['prototypeLightmap'] = True
    obj['prototypeLightmapChannel'] = obj.data.uv_layers.find('BakeUV')
for obj in meshes:
    obj.select_set(True)
    obj['dynamic'] = mesh_info[obj.name].get('dynamic', True)
    obj.data.uv_layers.active_index = 0
    if obj.data.uv_layers:
        obj.data.uv_layers[0].active_render = True

# Lights are reconstructed from the manifest by the prototype, with a fixed
# small native layout. The atlas is loaded separately as linear HDR data.
bpy.ops.export_scene.gltf(filepath=str(directory / 'baked.glb'), export_format='GLB', export_animations=False,
                          export_lights=False, export_extras=True, export_materials='EXPORT')
subprocess.run(['node', 'scripts/performance/restore-repository-hybrid-materials.mjs', str(directory)], check=True)
report = {'resolution': args.resolution, 'samples': args.samples, 'seconds': time.time() - started,
          'staticReceivers': len(static), 'movableReceivers': len(dynamic),
          'bakedFixtures': [obj.name for obj in baked_lights], 'runtimeKey': [obj.name for obj in key_lights],
          'irradianceSH': probe.tolist(), 'probeSamples': len(samples), 'probeUsesWorldArea': True,
          'irradianceProbes': spatial_probes, 'refinedAmbient': args.refined,
          'lightmapEncoding': 'RGB half-float ZIP EXR' if args.refined else 'float EXR',
          'joinedOfflineTarget': args.joined_target,
          'encodingComparison': encoding_report,
          'sourceMeshes': len(meshes), 'uv0Preserved': True,
          'authoredMaterialsAndImagesRestored': True,
          'liveOverlays': list(overlay_ids),
          'bakedDirectExcludesRuntimeKey': True, 'switchableFixturesExcluded': True,
          'lightmapBytes': (directory / 'lightmap.exr').stat().st_size,
          'geometryBytes': (directory / 'baked.glb').stat().st_size}
(directory / 'bake-report.json').write_text(json.dumps(report, indent=2))
print('REPOSITORY_BAKE_COMPLETE', json.dumps(report), flush=True)
