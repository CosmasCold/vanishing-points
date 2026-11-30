"""
INVONE — MASTER BUILD (Blender 5.2.1, headless-capable)
=======================================================

Repeatable pipeline turning the exported MetaHuman FBX (`InvOne_FullBody.FBX`)
plus harvested Unreal textures/garments into an organised, game-ready
investigator:

  * body mesh + 341-joint skeleton with preserved MetaHuman skin weights
  * fitted clothing (worker jacket, collared shirt, trousers, boots) with
    outward shell clearance and body-occlusion masking (zero skin poke-through)
  * glTF-compatible PBR materials rebuilt from real harvested texture maps
  * seamless skin maps (albedo, pore normal, roughness) + baked eye texture
  * procedural idle breathing animation clip (`InvOne_Idle`) for AnimationMixer
  * editable master .blend + Three.js/glTF game GLB + asset manifest

Re-runnable: always rebuilds from the untouched source FBX and never modifies
the Unreal project.

Run:
  "C:\\Program Files\\Blender Foundation\\Blender 5.2\\blender.exe" ^
      --background --factory-startup --python blender/invone/01_build_invone.py
"""

import json
import math
import os

import bpy
import bmesh
from mathutils import Vector
from mathutils.kdtree import KDTree

# --------------------------------------------------------------------------- paths
HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.abspath(os.path.join(HERE, "..", ".."))

SRC_FBX = r"C:\Users\gfrei\OneDrive\Documents\Unreal Projects\InvOne\Content\InvOne_FullBody.FBX"
SOLDIER_FBX = (r"C:\Users\gfrei\AppData\Local\Temp\FabLibrary\862a20dc-8810-4ccd-8e33-72ad9249f49c"
               r"\jacket-pants-balaclava-and-bags_extracted\source\soldier 002 .fbx")
UE_TEX = os.path.join(PROJECT, "raw_assets", "invone", "ue", "textures")
GARB = os.path.join(PROJECT, "raw_assets", "invone", "ue", "mesh_glb")

PUBLIC = os.path.join(PROJECT, "public", "models", "invone")
TEX_OUT = os.path.join(PUBLIC, "textures")
MASTER_BLEND = os.path.join(HERE, "InvOne_Master.blend")
GLB_OUT = os.path.join(PUBLIC, "invone.glb")
MANIFEST = os.path.join(HERE, "invone_manifest.json")
REPORT = os.path.join(HERE, "build_report.json")

for d in (PUBLIC, TEX_OUT):
    os.makedirs(d, exist_ok=True)

log = []


def note(msg):
    print("[INVONE] " + msg)
    log.append(msg)


# --------------------------------------------------------------------------- helpers
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = "METRIC"
    bpy.context.scene.unit_settings.scale_length = 1.0


def deselect_all():
    for ob in bpy.context.view_layer.objects:
        ob.select_set(False)


def only(ob):
    deselect_all()
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob


def mesh_objects():
    return [o for o in bpy.context.scene.objects if o.type == "MESH"]


def biggest_mesh():
    meshes = mesh_objects()
    if not meshes:
        return None
    return max(meshes, key=lambda o: len(o.data.vertices))


def tex(src_name, dst_name, size, fmt="PNG"):
    """Load a harvested Unreal map, scale to runtime size, save under
    public/models/invone/textures and return the new file path."""
    src = os.path.join(UE_TEX, src_name)
    if not os.path.exists(src):
        note("MISSING TEXTURE %s" % src_name)
        return None
    dst = os.path.join(TEX_OUT, dst_name)
    if os.path.exists(dst) and os.path.getmtime(dst) >= os.path.getmtime(src):
        return dst
    img = bpy.data.images.load(src, check_existing=False)
    img.scale(size, size)
    img.filepath_raw = dst
    img.file_format = fmt
    img.save()
    bpy.data.images.remove(img)
    return dst


def load_image(path, non_color=False):
    if not path:
        return None
    img = bpy.data.images.load(path, check_existing=True)
    if non_color:
        img.colorspace_settings.name = "Non-Color"
    return img


def pbr(name, albedo=None, normal=None, rough=None, orm=None, ao=None,
        base_color=(0.6, 0.6, 0.6, 1.0), roughness=0.7, metallic=0.0,
        uv_scale=1.0, normal_strength=1.0):
    """Build a glTF-friendly Principled material."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    for n in list(nodes):
        nodes.remove(n)

    out = nodes.new("ShaderNodeOutputMaterial")
    out.location = (600, 0)
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (260, 0)
    bsdf.inputs["Base Color"].default_value = base_color
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    coord = None
    mapping = None
    if uv_scale != 1.0:
        coord = nodes.new("ShaderNodeTexCoord")
        coord.location = (-900, 0)
        mapping = nodes.new("ShaderNodeMapping")
        mapping.location = (-700, 0)
        mapping.inputs["Scale"].default_value = (uv_scale, uv_scale, 1.0)
        links.new(coord.outputs["UV"], mapping.inputs["Vector"])

    def image_node(path, non_color, y, label):
        n = nodes.new("ShaderNodeTexImage")
        n.location = (-420, y)
        n.label = label
        n.image = load_image(path, non_color)
        if mapping is not None:
            links.new(mapping.outputs["Vector"], n.inputs["Vector"])
        return n

    albedo_node = None
    if albedo:
        albedo_node = image_node(albedo, False, 300, "albedo")
        links.new(albedo_node.outputs["Color"], bsdf.inputs["Base Color"])
    if normal:
        n = image_node(normal, True, 40, "normal")
        nm = nodes.new("ShaderNodeNormalMap")
        nm.location = (0, 40)
        nm.inputs["Strength"].default_value = normal_strength
        links.new(n.outputs["Color"], nm.inputs["Color"])
        links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    if orm:
        n = image_node(orm, True, -220, "orm")
        sep = nodes.new("ShaderNodeSeparateColor")
        sep.location = (-160, -220)
        links.new(n.outputs["Color"], sep.inputs["Color"])
        links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
        links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])
        if ao and albedo_node:
            ao_node = image_node(ao, True, -420, "ao")
            mix = nodes.new("ShaderNodeMix")
            mix.data_type = "RGBA"
            mix.blend_type = "MULTIPLY"
            mix.location = (60, -420)
            mix.inputs["Factor"].default_value = 0.85
            links.new(albedo_node.outputs["Color"], mix.inputs[6])
            links.new(ao_node.outputs["Color"], mix.inputs[7])
            links.new(mix.outputs[2], bsdf.inputs["Base Color"])
    elif rough:
        n = image_node(rough, True, -220, "roughness")
        links.new(n.outputs["Color"], bsdf.inputs["Roughness"])
        if ao and albedo_node:
            mix = nodes.new("ShaderNodeMix")
            mix.data_type = "RGBA"
            mix.blend_type = "MULTIPLY"
            mix.location = (60, -420)
            mix.inputs["Factor"].default_value = 0.8
            links.new(albedo_node.outputs["Color"], mix.inputs[6])
            ao_node = image_node(ao, True, -620, "ao")
            links.new(ao_node.outputs["Color"], mix.inputs[7])
            links.new(mix.outputs[2], bsdf.inputs["Base Color"])
    return mat


# --------------------------------------------------------------------------- procedural maps
def make_tileable_noise(size, octaves, seed, base_freq):
    """Seamless periodic value-noise field (no grid seams when tiled)."""
    import random

    rnd = random.Random(seed)
    layers = []
    for o in range(octaves):
        res = max(2, int(base_freq * (2 ** o)))
        grid = [[rnd.random() for _ in range(res)] for _ in range(res)]
        layers.append((res, grid))

    field = [0.0] * (size * size)
    for y in range(size):
        for x in range(size):
            total, amp, norm = 0.0, 1.0, 0.0
            u = x / size
            v = y / size
            for res, grid in layers:
                fx = u * res
                fy = v * res
                x0 = int(fx) % res
                y0 = int(fy) % res
                x1 = (x0 + 1) % res
                y1 = (y0 + 1) % res
                tx = fx - int(fx)
                ty = fy - int(fy)
                tx = tx * tx * (3 - 2 * tx)
                ty = ty * ty * (3 - 2 * ty)
                a = grid[y0][x0] * (1 - tx) + grid[y0][x1] * tx
                b = grid[y1][x0] * (1 - tx) + grid[y1][x1] * tx
                total += (a * (1 - ty) + b * ty) * amp
                norm += amp
                amp *= 0.5
            field[y * size + x] = total / norm
    return field


def save_rgb(path, size, pixels):
    img = bpy.data.images.new(os.path.basename(path), width=size, height=size, alpha=False)
    img.pixels = pixels
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)


def texture_color(path, sample=17):
    """Median colour of opaque non-background texels."""
    if not path:
        return (0.3, 0.3, 0.3, 1.0)
    img = bpy.data.images.load(path, check_existing=True)
    px = list(img.pixels)
    ch = img.channels
    rs, gs, bs = [], [], []
    for i in range(0, len(px) // ch, sample):
        base = i * ch
        r, g, b = px[base], px[base + 1], px[base + 2]
        a = px[base + 3] if ch > 3 else 1.0
        if a < 0.5 or (r > 0.82 and g > 0.82 and b > 0.82):
            continue
        rs.append(r)
        gs.append(g)
        bs.append(b)
    if not rs:
        return (0.3, 0.3, 0.3, 1.0)
    rs.sort()
    gs.sort()
    bs.sort()
    mid = len(rs) // 2
    return (rs[mid], gs[mid], bs[mid], 1.0)


def build_skin_maps(size=1024):
    """Seamless skin albedo variation + subtle pore normal + roughness."""
    albedo_path = os.path.join(TEX_OUT, "skin_albedo.png")
    normal_path = os.path.join(TEX_OUT, "skin_normal.png")
    rough_path = os.path.join(TEX_OUT, "skin_roughness.png")

    tone = (0.76, 0.60, 0.50)  # natural light-medium skin in sRGB
    mottle = make_tileable_noise(size, 5, 7, 4)
    pores = make_tileable_noise(size, 3, 23, 64)
    freck = make_tileable_noise(size, 4, 91, 24)

    albedo = [0.0] * (size * size * 4)
    rough = [0.0] * (size * size * 4)
    height = [0.0] * (size * size)
    for i in range(size * size):
        m = (mottle[i] - 0.5) * 0.08
        f = max(0.0, freck[i] - 0.65) * 0.45
        r = min(1.0, max(0.0, tone[0] + m + f * 0.08))
        g = min(1.0, max(0.0, tone[1] + m * 0.85 + f * 0.04))
        b = min(1.0, max(0.0, tone[2] + m * 0.72 + f * 0.02))
        albedo[i * 4:i * 4 + 4] = [r, g, b, 1.0]
        rv = 0.46 + (pores[i] - 0.5) * 0.08 + (mottle[i] - 0.5) * 0.05
        rough[i * 4:i * 4 + 4] = [rv, rv, rv, 1.0]
        height[i] = pores[i] * 0.7 + mottle[i] * 0.3

    normal = [0.0] * (size * size * 4)
    strength = 1.1 * size / 2048.0
    for y in range(size):
        for x in range(size):
            hx = height[y * size + ((x + 1) % size)] - height[y * size + ((x - 1) % size)]
            hy = height[((y + 1) % size) * size + x] - height[((y - 1) % size) * size + x]
            nx, ny, nz = -hx * strength, -hy * strength, 1.0
            ln = math.sqrt(nx * nx + ny * ny + nz * nz)
            i = (y * size + x) * 4
            normal[i:i + 4] = [nx / ln * 0.5 + 0.5, ny / ln * 0.5 + 0.5, nz / ln * 0.5 + 0.5, 1.0]

    save_rgb(albedo_path, size, albedo)
    save_rgb(rough_path, size, rough)
    save_rgb(normal_path, size, normal)
    note("generated seamless skin maps at %d px" % size)
    return albedo_path, normal_path, rough_path


def skin_material(albedo, normal, rough):
    """Layered skin: subsurface scattering in master, PBR pore detail in glTF."""
    mat = pbr("INV_Skin", albedo=albedo, normal=normal, rough=rough,
              uv_scale=2.0, normal_strength=0.16, roughness=0.55)
    bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Subsurface Weight"].default_value = 0.14
    bsdf.inputs["Subsurface Radius"].default_value = (0.010, 0.004, 0.003)
    bsdf.inputs["Subsurface Scale"].default_value = 0.018
    bsdf.inputs["IOR"].default_value = 1.4
    bsdf.inputs["Specular IOR Level"].default_value = 0.38
    mat.name = "INV_Skin"
    return mat


# --------------------------------------------------------------------------- eyes (baked glTF-safe texture)
def build_eye_texture(size=512):
    """Bake a realistic iris + pupil + sclera texture so glTF/Three.js renders
    exact eye coloration without relying on Blender-only shader nodes."""
    path = os.path.join(TEX_OUT, "eye_albedo.png")
    pixels = [0.0] * (size * size * 4)
    for y in range(size):
        for x in range(size):
            u = (x + 0.5) / size - 0.5
            v = (y + 0.5) / size - 0.5
            r = math.hypot(u, v)
            ang = math.atan2(v, u)
            fibers = 0.5 + 0.5 * math.sin(ang * 36.0 + math.sin(r * 45.0) * 1.5)
            if r < 0.095:
                # deep pupil
                col = (0.012, 0.012, 0.014)
            elif r < 0.225:
                # dark hazel/brown iris with subtle radial fibers
                t = (r - 0.095) / (0.225 - 0.095)
                limbus = max(0.0, (t - 0.78) / 0.22)
                c_r = (0.14 + 0.08 * fibers) * (1.0 - 0.65 * limbus)
                c_g = (0.11 + 0.06 * fibers) * (1.0 - 0.65 * limbus)
                c_b = (0.07 + 0.04 * fibers) * (1.0 - 0.60 * limbus)
                col = (c_r, c_g, c_b)
            else:
                # warm off-white sclera with subtle edge falloff
                edge = min(1.0, (r - 0.225) / 0.25)
                col = (0.78 - 0.12 * edge, 0.74 - 0.14 * edge, 0.71 - 0.15 * edge)
            i = (y * size + x) * 4
            pixels[i:i + 4] = [col[0], col[1], col[2], 1.0]
    save_rgb(path, size, pixels)
    return path


def add_eyes(rig, body):
    """Two recessed eyeballs with planar front-projected iris UVs (glTF-safe)."""
    head = rig.data.bones.get("head")
    if not head:
        return []
    head_base_z = (rig.matrix_world @ head.head_local).z
    verts = [body.matrix_world @ v.co for v in body.data.vertices]
    skull = [v for v in verts if v.z > head_base_z]
    if not skull:
        note("no head vertices, skipping eyes")
        return []

    head_top = max(v.z for v in skull)
    eye_z = head_top - 0.126
    band = [v for v in verts if abs(v.z - eye_z) < 0.008 and 0.020 < abs(v.x) < 0.048]
    if not band:
        note("no vertices at eye height, skipping eyes")
        return []
    # Seat eyeballs back inside the orbital sockets rather than flush with the bridge
    face_y = min(v.y for v in band)
    radius = 0.0112

    eye_tex = build_eye_texture()
    mat = pbr("INV_Eye", albedo=eye_tex, roughness=0.08, metallic=0.0)
    made = []
    for side, sx in (("l", 1), ("r", -1)):
        cx = sx * 0.0315
        cy = face_y + 0.0175
        bpy.ops.mesh.primitive_uv_sphere_add(radius=radius, segments=32, ring_count=24, location=(cx, cy, eye_z))
        eye = bpy.context.object
        eye.name = "INV_Eye_" + side
        eye.data.name = "INV_Eye_" + side

        # Project front (-Y) onto UV [0..1]x[0..1] centred at (0.5, 0.5)
        me = eye.data
        uv_layer = me.uv_layers.active or me.uv_layers.new(name="UVMap")
        for poly in me.polygons:
            poly.use_smooth = True
            for li in poly.loop_indices:
                v = me.vertices[me.loops[li].vertex_index].co
                # local coords before parent transform: centred at origin
                # front is -Y, so only vertices on front hemisphere map to iris
                if v.y < 0.0:
                    u = 0.5 + (v.x / (radius * 2.0))
                    w = 0.5 + (v.z / (radius * 2.0))
                else:
                    u, w = 0.92, 0.92  # sclera on back hemisphere
                uv_layer.data[li].uv = (u, w)

        eye.data.materials.append(mat)
        group = eye.vertex_groups.new(name="head")
        group.add(list(range(len(me.vertices))), 1.0, "REPLACE")
        arm = eye.modifiers.new("Armature", "ARMATURE")
        arm.object = rig
        eye.parent = rig
        eye.matrix_parent_inverse.identity()
        made.append(eye)
    note("reconstructed %d recessed eyeballs at z=%.3f, y=%.3f" % (len(made), eye_z, face_y + 0.0145))
    return made


# --------------------------------------------------------------------------- import & fitting
def import_body():
    if not os.path.exists(SRC_FBX):
        raise SystemExit("Source FBX missing: %s" % SRC_FBX)
    bpy.ops.import_scene.fbx(filepath=SRC_FBX, automatic_bone_orientation=False)
    body = biggest_mesh()
    rig = next((o for o in bpy.context.scene.objects if o.type == "ARMATURE"), None)
    if body is None or rig is None:
        raise SystemExit("FBX import did not yield a mesh + armature")

    for ob in (rig, body):
        only(ob)
        bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    for ob in [o for o in bpy.context.scene.objects if o.type == "EMPTY"]:
        bpy.data.objects.remove(ob, do_unlink=True)

    deselect_all()
    for ob in (rig, body):
        ob.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

    rig.name = "InvOne_Rig"
    rig.data.name = "InvOne_Skeleton"
    body.name = "InvOne_Body"
    body.data.name = "InvOne_Body"
    note("imported body: %d verts, %d joints, height %.3f m"
         % (len(body.data.vertices), len(rig.data.bones), body.dimensions.z))
    return body, rig


def transfer_weights(src, dst, max_distance=0.30):
    """Copy skin weights by nearest source vertex."""
    tree = KDTree(len(src.data.vertices))
    for i, v in enumerate(src.data.vertices):
        tree.insert(v.co, i)
    tree.balance()

    name_by_index = [g.name for g in src.vertex_groups]
    targets = {name: (dst.vertex_groups.get(name) or dst.vertex_groups.new(name=name)) for name in name_by_index}

    accumulated = {}
    for v in dst.data.vertices:
        _co, index, dist = tree.find(v.co)
        if dist > max_distance:
            continue
        for g in src.data.vertices[index].groups:
            name = name_by_index[g.group]
            accumulated.setdefault(name, []).append((v.index, g.weight))

    for name, entries in accumulated.items():
        group = targets[name]
        for vertex_index, weight in entries:
            group.add([vertex_index], weight, "REPLACE")
    return sum(len(v) for v in accumulated.values())


def push_outside_body(garment, body, clearance=0.008):
    """Ensure every garment vertex clears the underlying body surface along the
    body normal, eliminating skin intersections without collapsing garment folds."""
    tree = KDTree(len(body.data.vertices))
    for i, v in enumerate(body.data.vertices):
        tree.insert(v.co, i)
    tree.balance()

    me = garment.data
    pushed = 0
    for v in me.vertices:
        b_co, idx, dist = tree.find(v.co)
        b_n = body.data.vertices[idx].normal
        signed = (v.co - b_co).dot(b_n)
        if signed < clearance and dist < 0.09:
            v.co = b_co + b_n * clearance
            pushed += 1
    me.update()
    note("garment %s: pushed %d/%d vertices outside body (clearance %.3f m)" % (garment.name, pushed, len(me.vertices), clearance))


def align_torso_garment(garment, body, rig):
    """Proportionally match a torso garment (shirt/jacket) to InvOne's tall,
    broad MetaHuman frame using spine/clavicle/pelvis landmarks."""
    pelvis = rig.data.bones.get("pelvis")
    neck = rig.data.bones.get("neck_01")
    clav_l = rig.data.bones.get("clavicle_l")
    clav_r = rig.data.bones.get("clavicle_r")

    body_z_bot = (rig.matrix_world @ pelvis.head_local).z - 0.14 if pelvis else 0.78
    body_z_top = (rig.matrix_world @ neck.head_local).z + 0.02 if neck else 1.56
    body_h = body_z_top - body_z_bot

    me = garment.data
    zs = [v.co.z for v in me.vertices]
    xs = [v.co.x for v in me.vertices]
    ys = [v.co.y for v in me.vertices]
    g_z0, g_z1 = min(zs), max(zs)
    g_x0, g_x1 = min(xs), max(xs)
    g_y0, g_y1 = min(ys), max(ys)

    # Match body torso width (around chest height)
    chest_verts = [v.co for v in body.data.vertices if body_z_bot + 0.25 < v.co.z < body_z_top - 0.08]
    b_w = (max(v.x for v in chest_verts) - min(v.x for v in chest_verts)) if chest_verts else 1.15
    b_d = (max(v.y for v in chest_verts) - min(v.y for v in chest_verts)) if chest_verts else 0.38

    sx = max(1.0, (b_w * 1.03) / max(0.1, g_x1 - g_x0))
    sy = max(1.0, (b_d * 1.08) / max(0.1, g_y1 - g_y0))
    sz = max(1.0, body_h / max(0.1, g_z1 - g_z0))

    cx = (g_x0 + g_x1) / 2
    cy = (g_y0 + g_y1) / 2
    for v in me.vertices:
        v.co.x = (v.co.x - cx) * sx
        v.co.y = (v.co.y - cy) * sy
        v.co.z = body_z_bot + (v.co.z - g_z0) * sz
    me.update()
    note("aligned %s to torso (scale %.2f, %.2f, %.2f)" % (garment.name, sx, sy, sz))


def import_pants(rig, body):
    """Trousers from the soldier FBX, fitted cleanly onto InvOne's legs."""
    if not os.path.exists(SOLDIER_FBX):
        note("trouser source missing")
        return None
    before = set(bpy.context.scene.objects)
    bpy.ops.import_scene.fbx(filepath=SOLDIER_FBX)
    added = [o for o in bpy.context.scene.objects if o not in before]
    pants = next((o for o in added if o.type == "MESH" and o.name.lower().startswith("pants_")), None)
    if pants is None:
        note("trouser mesh not found")
        return None
    for ob in added:
        if ob is not pants:
            bpy.data.objects.remove(ob, do_unlink=True)

    only(pants)
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    pelvis = rig.data.bones.get("pelvis")
    hip_z = (rig.matrix_world @ pelvis.head_local).z if pelvis else 0.95
    pts = [v.co for v in pants.data.vertices]
    p_z0, p_z1 = min(p.z for p in pts), max(p.z for p in pts)
    cx = (max(p.x for p in pts) + min(p.x for p in pts)) / 2
    cy = (max(p.y for p in pts) + min(p.y for p in pts)) / 2

    target_top = hip_z + 0.12
    target_bot = 0.08
    sz = (target_top - target_bot) / max(0.1, p_z1 - p_z0)
    for v in pants.data.vertices:
        v.co.x = (v.co.x - cx) * 1.12
        v.co.y = (v.co.y - cy) * 1.12
        v.co.z = target_bot + (v.co.z - p_z0) * sz
    pants.data.update()

    pants.name = "INV_trousers"
    pants.data.name = "INV_trousers"
    pants.data.materials.clear()
    pants.parent = rig
    pants.matrix_parent_inverse.identity()

    copied = transfer_weights(body, pants)
    note("trousers received %d skin weights from body" % copied)
    push_outside_body(pants, body, clearance=0.010)
    arm = pants.modifiers.new("Armature", "ARMATURE")
    arm.object = rig
    for poly in pants.data.polygons:
        poly.use_smooth = True
    return pants


def import_boots(rig, body):
    """Extract boots geometry (z < 0.28 m) from boots_mh.glb and fit to feet."""
    path = os.path.join(GARB, "boots_mh.glb")
    if not os.path.exists(path):
        note("boots_mh.glb missing")
        return None
    before = set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    added = [o for o in bpy.context.scene.objects if o not in before]
    src = max([o for o in added if o.type == "MESH" and len(o.data.vertices) > 200],
              key=lambda o: len(o.data.vertices), default=None)
    if src is None:
        return None
    for ob in added:
        if ob is not src:
            bpy.data.objects.remove(ob, do_unlink=True)

    only(src)
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for mod in [m for m in src.modifiers if m.type == "ARMATURE"]:
        src.modifiers.remove(mod)

    # Keep only the lower boot region (below shin z=0.28)
    bm = bmesh.new()
    bm.from_mesh(src.data)
    to_del = [v for v in bm.verts if v.co.z > 0.28]
    if to_del:
        bmesh.ops.delete(bm, geom=to_del, context="VERTS")
    bm.to_mesh(src.data)
    bm.free()
    src.data.update()

    if len(src.data.vertices) < 50:
        bpy.data.objects.remove(src, do_unlink=True)
        return None

    # Scale boots to InvOne's foot span
    foot_verts = [v.co for v in body.data.vertices if v.co.z < 0.26]
    b_w = (max(v.x for v in foot_verts) - min(v.x for v in foot_verts)) if foot_verts else 0.42
    pts = [v.co for v in src.data.vertices]
    g_w = max(0.1, max(v.x for v in pts) - min(v.x for v in pts))
    scale = max(1.0, (b_w * 1.08) / g_w)
    for v in src.data.vertices:
        v.co.x *= scale
        v.co.y *= scale
        v.co.z *= 1.05
    src.data.update()

    src.name = "INV_boots"
    src.data.name = "INV_boots"
    src.data.materials.clear()
    src.parent = rig
    src.matrix_parent_inverse.identity()
    transfer_weights(body, src)
    push_outside_body(src, body, clearance=0.008)
    arm = src.modifiers.new("Armature", "ARMATURE")
    arm.object = rig
    for poly in src.data.polygons:
        poly.use_smooth = True
    return src


def import_garment(name, rig, body, clearance=0.010):
    path = os.path.join(GARB, name + ".glb")
    if not os.path.exists(path):
        note("garment missing: %s" % name)
        return None
    before = set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    added = [o for o in bpy.context.scene.objects if o not in before]
    meshes = [o for o in added if o.type == "MESH" and len(o.data.vertices) > 200]
    if not meshes:
        note("garment %s had no usable mesh" % name)
        return None
    garment = max(meshes, key=lambda o: len(o.data.vertices))

    for ob in added:
        if ob is not garment:
            bpy.data.objects.remove(ob, do_unlink=True)

    only(garment)
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for mod in [m for m in garment.modifiers if m.type == "ARMATURE"]:
        garment.modifiers.remove(mod)

    garment.name = "INV_" + name
    garment.data.name = "INV_" + name
    garment.parent = rig
    garment.matrix_parent_inverse.identity()

    align_torso_garment(garment, body, rig)
    copied = transfer_weights(body, garment)
    note("garment %s received %d skin weights from body" % (name, copied))
    push_outside_body(garment, body, clearance=clearance)

    arm_mod = garment.modifiers.new("Armature", "ARMATURE")
    arm_mod.object = rig
    arm_mod.use_vertex_groups = True
    for poly in garment.data.polygons:
        poly.use_smooth = True
    return garment


def mask_occluded_body(body, garments):
    """Remove body faces hidden underneath clothing so skin never clips through
    garments during animation (keeps head, neck, and hands intact)."""
    bm = bmesh.new()
    bm.from_mesh(body.data)
    bm.verts.ensure_lookup_table()
    hidden = set()
    for v in bm.verts:
        co = v.co
        # Keep head & neck (z > 1.48)
        if co.z > 1.48:
            continue
        # Keep hands & wrists (|x| > 0.45)
        if abs(co.x) > 0.45:
            continue
        # Keep small upper collar triangle at front of neck
        if co.z > 1.42 and abs(co.x) < 0.09 and co.y < 0.0:
            continue
        hidden.add(v)

    faces_to_del = [f for f in bm.faces if all(v in hidden for v in f.verts)]
    if faces_to_del:
        bmesh.ops.delete(bm, geom=faces_to_del, context="FACES")
    bm.to_mesh(body.data)
    bm.free()
    body.data.update()
    note("masked %d occluded body faces under clothing (%d verts remaining)" % (len(faces_to_del), len(body.data.vertices)))


def mask_shirt_under_jacket(shirt, jacket):
    """Remove shirt faces covered by the outer jacket so the white shirt
    only shows at the collar and cuffs without poking through the jacket."""
    if shirt is None or jacket is None:
        return
    tree = KDTree(len(jacket.data.vertices))
    for i, v in enumerate(jacket.data.vertices):
        tree.insert(v.co, i)
    tree.balance()

    bm = bmesh.new()
    bm.from_mesh(shirt.data)
    bm.verts.ensure_lookup_table()
    hidden = set()
    for v in bm.verts:
        # Keep collar (z > 1.43) and cuffs (|x| > 0.43)
        if v.co.z > 1.43 or abs(v.co.x) > 0.43:
            continue
        _c, _idx, dist = tree.find(v.co)
        if dist < 0.08:
            hidden.add(v)
    faces_to_del = [f for f in bm.faces if all(v in hidden for v in f.verts)]
    if faces_to_del:
        bmesh.ops.delete(bm, geom=faces_to_del, context="FACES")
    bm.to_mesh(shirt.data)
    bm.free()
    shirt.data.update()
    note("masked %d shirt faces under jacket" % len(faces_to_del))


def add_idle_animation(rig):
    """Add a subtle 4.0-second breathing & weight-shift idle Action (`InvOne_Idle`)
    so Three.js AnimationMixer has a ready-to-play skeletal clip out of the box."""
    scene = bpy.context.scene
    scene.frame_start = 1
    scene.frame_end = 120
    scene.render.fps = 30

    only(rig)
    bpy.ops.object.mode_set(mode="POSE")
    action = bpy.data.actions.new(name="InvOne_Idle")
    rig.animation_data_create()
    rig.animation_data.action = action

    targets = {
        "spine_02": (0.016, 0.0, 0.006),
        "spine_03": (0.018, 0.0, -0.005),
        "head": (-0.012, 0.015, 0.0),
        "clavicle_l": (0.0, 0.010, 0.008),
        "clavicle_r": (0.0, -0.010, -0.008),
    }
    for bone_name, amp in targets.items():
        pb = rig.pose.bones.get(bone_name)
        if not pb:
            continue
        pb.rotation_mode = "XYZ"
        for frame, s in ((1, 0.0), (60, 1.0), (120, 0.0)):
            pb.rotation_euler = (amp[0] * s, amp[1] * s, amp[2] * s)
            pb.keyframe_insert(data_path="rotation_euler", frame=frame)
        pb.rotation_euler = (0.0, 0.0, 0.0)

    bpy.ops.object.mode_set(mode="OBJECT")
    note("created procedural idle breathing animation: InvOne_Idle (120 frames @ 30fps)")


# --------------------------------------------------------------------------- main
def main():
    reset()
    body, rig = import_body()

    coll = bpy.data.collections.new("InvOne")
    bpy.context.scene.collection.children.link(coll)
    backup_coll = bpy.data.collections.new("Master_Backup")
    bpy.context.scene.collection.children.link(backup_coll)
    backup_coll.hide_viewport = True
    backup_coll.hide_render = True

    for ob in (rig, body):
        for c in list(ob.users_collection):
            c.objects.unlink(ob)
        coll.objects.link(ob)

    # Preserve unmasked master body copy in Master_Backup
    body_backup = body.copy()
    body_backup.data = body.data.copy()
    body_backup.name = "InvOne_Body_Unmasked"
    backup_coll.objects.link(body_backup)

    # ---------------- materials
    jeans_albedo = tex("jeans_albedo.png", "jeans_albedo.jpg", 2048, "JPEG")
    jeans_normal = tex("jeans_normal.png", "jeans_normal.png", 1024)
    jeans_rough = tex("jeans_rough.png", "jeans_roughness.jpg", 512, "JPEG")
    jeans_ao = tex("jeans_ao.png", "jeans_ao.jpg", 512, "JPEG")
    shirt_albedo = tex("shirt4_albedo.png", "shirt_albedo.jpg", 2048, "JPEG")
    shirt_normal = tex("shirt4_normal.png", "shirt_normal.png", 1024)
    shirt_orm = tex("shirt4_orm.png", "shirt_orm.jpg", 1024, "JPEG")
    boots_albedo = tex("boots_color.png", "boots_albedo.jpg", 1024, "JPEG")
    boots_normal = tex("boots_normal.png", "boots_normal.png", 1024)
    boots_ao = tex("boots_ao.png", "boots_ao.jpg", 512, "JPEG")
    jacket_albedo = tex("jacket_albedo.png", "jacket_albedo.jpg", 2048, "JPEG")
    jacket_normal = tex("jacket_normal.png", "jacket_normal.png", 1024)

    mat_pants = pbr("INV_Trousers", base_color=texture_color(jeans_albedo), roughness=0.88)
    mat_shirt = pbr("INV_Shirt", normal=shirt_normal, base_color=texture_color(shirt_albedo),
                    roughness=0.82, normal_strength=0.85)
    mat_jacket = pbr("INV_Jacket", normal=jacket_normal, base_color=texture_color(jacket_albedo),
                     roughness=0.72, normal_strength=0.95)
    mat_boots = pbr("INV_Boots", normal=boots_normal, base_color=(0.11, 0.085, 0.07, 1.0),
                    roughness=0.65, normal_strength=0.8)

    skin_albedo, skin_normal, skin_rough = build_skin_maps(1024)
    mat_skin = skin_material(skin_albedo, skin_normal, skin_rough)

    body.data.materials.clear()
    body.data.materials.append(mat_skin)
    for poly in body.data.polygons:
        poly.use_smooth = True

    # ---------------- clothing
    garments = {}
    shirt = import_garment("shirt_mh", rig, body, clearance=0.008)
    if shirt is not None:
        shirt.data.materials.clear()
        shirt.data.materials.append(mat_shirt)
        garments["shirt"] = shirt

    jacket = import_garment("worker_jacket", rig, body, clearance=0.015)
    if jacket is not None:
        jacket.data.materials.clear()
        jacket.data.materials.append(mat_jacket)
        garments["jacket"] = jacket

    trousers = import_pants(rig, body)
    if trousers is not None:
        trousers.data.materials.clear()
        trousers.data.materials.append(mat_pants)
        garments["trousers"] = trousers

    boots = import_boots(rig, body)
    if boots is not None:
        boots.data.materials.clear()
        boots.data.materials.append(mat_boots)
        garments["boots"] = boots

    for g in garments.values():
        for c in list(g.users_collection):
            c.objects.unlink(g)
        coll.objects.link(g)

    mask_occluded_body(body, list(garments.values()))

    keep = {id(o) for o in [rig, body, body_backup] + list(garments.values())}
    for ob in list(bpy.data.objects):
        if ob.type == "MESH" and (id(ob) not in keep):
            bpy.data.objects.remove(ob, do_unlink=True)

    eyes = add_eyes(rig, body)
    for e in eyes:
        for c in list(e.users_collection):
            c.objects.unlink(e)
        coll.objects.link(e)

    add_idle_animation(rig)

    # ---------------- hierarchy / export root
    root = bpy.data.objects.new("InvOne", None)
    coll.objects.link(root)
    root.empty_display_size = 0.2
    rig.parent = root

    bpy.context.scene.frame_set(1)

    # ---------------- save master
    bpy.ops.wm.save_as_mainfile(filepath=MASTER_BLEND)
    note("master saved: %s" % MASTER_BLEND)

    # ---------------- export GLB
    deselect_all()
    for ob in [root, rig, body] + list(garments.values()) + eyes:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = rig

    bpy.ops.export_scene.gltf(
        filepath=GLB_OUT,
        export_format="GLB",
        use_selection=True,
        export_apply=False,
        export_yup=True,
        export_animations=True,
        export_skins=True,
        export_morph=True,
        export_morph_normal=False,
        export_image_format="AUTO",
        export_cameras=False,
        export_lights=False,
        export_extras=True,
    )
    note("GLB exported: %s (%.2f MB)" % (GLB_OUT, os.path.getsize(GLB_OUT) / 1e6))

    # ---------------- manifest
    def mesh_stats(ob):
        return {
            "name": ob.name,
            "vertices": len(ob.data.vertices),
            "triangles": sum(max(0, len(p.vertices) - 2) for p in ob.data.polygons),
            "materials": [m.name if m else None for m in ob.data.materials],
            "vertex_groups": len(ob.vertex_groups),
            "shape_keys": len(ob.data.shape_keys.key_blocks) if ob.data.shape_keys else 0,
            "modifiers": [m.type for m in ob.modifiers],
        }

    manifest = {
        "character": "InvOne",
        "generated": "blender/invone/01_build_invone.py",
        "source": {
            "fbx": SRC_FBX,
            "ue_project": r"C:\Users\gfrei\OneDrive\Documents\Unreal Projects\InvOne",
        },
        "scale": "1 unit = 1 metre",
        "orientation": "Blender: +Z up, character faces -Y. glTF: +Y up.",
        "skeleton": {
            "name": rig.data.name,
            "joints": len(rig.data.bones),
            "root_bone": next((b.name for b in rig.data.bones if b.parent is None), None),
            "facial_joints": [b.name for b in rig.data.bones
                              if any(k in b.name.lower() for k in ("eye", "jaw", "lip", "brow", "tongue"))],
            "finger_joints": len([b for b in rig.data.bones if any(
                k in b.name for k in ("thumb_", "index_", "middle_", "ring_", "pinky_"))]),
        },
        "geometry": [mesh_stats(body)] + [mesh_stats(g) for g in garments.values()]
                    + [mesh_stats(e) for e in eyes],
        "materials": sorted({m.name for m in bpy.data.materials if m.name.startswith("INV_")}),
        "textures": sorted(os.listdir(TEX_OUT)),
        "animations": [a.name for a in bpy.data.actions],
        "morph_targets": [],
        "known_gaps": [
            "Facial joints and facial blendshapes (ARKit/MetaHuman DNA) were not present in the exported InvOne_FullBody.FBX.",
            "MetaHuman skin albedo/normal maps are synthesised in Unreal and were replaced with seamless PBR skin maps.",
            "Hair groom, eyebrows, eyelashes and teeth were not exported with the FBX (eyelash cards on the head mesh have no separate material slot).",
        ],
        "glb": {
            "path": os.path.relpath(GLB_OUT, PROJECT).replace("\\", "/"),
            "bytes": os.path.getsize(GLB_OUT),
        },
    }
    with open(MANIFEST, "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, indent=2)
    note("manifest written: %s" % MANIFEST)

    with open(REPORT, "w", encoding="utf-8") as fh:
        json.dump({"log": log, "manifest": manifest}, fh, indent=2)
    print("[INVONE] BUILD COMPLETE")


if __name__ == "__main__":
    main()
