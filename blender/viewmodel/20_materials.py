"""Bake procedural skin and wool-coat textures into exportable PBR maps.

Hands get a fresh, packed UV layout (pores are stochastic, so seams vanish).
The coat keeps its cylindrical UVs. Base colour, roughness and tangent-space
normal are baked from world-scale procedural shaders so the weave and pores
have physically correct dimensions.
"""
import bpy, os, sys, math, json, time
import numpy as np
from mathutils import Vector, kdtree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vm_lib as V

bpy.ops.wm.open_mainfile(filepath=os.path.join(V.VM_DIR, "10_asset.blend"))
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 4
scene.cycles.use_denoising = False
scene.render.bake.margin = 8
scene.render.bake.use_clear = True

TEX = V.TEX_DIR
arm = bpy.data.objects["VP_Arms_Rig"]


def new_image(name, size, color=False):
    img = bpy.data.images.new(name, size, size, alpha=False, float_buffer=False)
    img.colorspace_settings.name = "sRGB" if color else "Non-Color"
    img.file_format = "JPEG"
    return img


def uv_smart(obj, margin=0.004):
    bpy.context.view_layer.objects.active = obj
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=margin)
    bpy.ops.object.mode_set(mode="OBJECT")


def add_tex_image_node(mat, img):
    nt = mat.node_tree
    node = nt.nodes.new("ShaderNodeTexImage")
    node.image = img
    node.select = True
    nt.nodes.active = node
    return node


def bake(obj, img, bake_type, pass_filter=None, samples=8):
    scene.cycles.samples = samples
    t0 = time.time()
    bpy.context.view_layer.objects.active = obj
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    obj.select_set(True)
    node = add_tex_image_node(obj.data.materials[0], img)
    kwargs = {"type": bake_type, "margin": 6, "use_clear": True}
    if pass_filter:
        kwargs["pass_filter"] = pass_filter
    bpy.ops.object.bake(**kwargs)
    V.log("baked", bake_type, obj.name, "in", round(time.time() - t0, 1), "s")
    nt = obj.data.materials[0].node_tree
    nt.nodes.remove(node)


# ---------------------------------------------------------------- skin shader
def skin_shader(mat):
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    coord = nt.nodes.new("ShaderNodeTexCoord")
    mapping = nt.nodes.new("ShaderNodeMapping")
    nt.links.new(coord.outputs["Object"], mapping.inputs["Vector"])

    # Base colour: warm skin with mottling and slightly redder creases.
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 22.0
    noise.inputs["Detail"].default_value = 4.0
    nt.links.new(coord.outputs["Object"], noise.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.35
    ramp.color_ramp.elements[0].color = (0.30, 0.165, 0.128, 1)
    ramp.color_ramp.elements[1].position = 0.68
    ramp.color_ramp.elements[1].color = (0.44, 0.26, 0.205, 1)
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])

    # Joint redness and ambient occlusion come from a baked vertex attribute.
    attr = nt.nodes.new("ShaderNodeVertexColor")
    attr.layer_name = "Redness"
    red_mix = nt.nodes.new("ShaderNodeMixRGB")
    red_mix.blend_type = "MIX"
    red_mix.inputs["Color2"].default_value = (0.26, 0.105, 0.086, 1)
    nt.links.new(attr.outputs["Color"], red_mix.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], red_mix.inputs["Color1"])
    nt.links.new(red_mix.outputs["Color"], bsdf.inputs["Base Color"])

    # Roughness: oily T-zone style variation, slightly glossier over the back.
    rough = nt.nodes.new("ShaderNodeMapRange")
    rough.inputs["From Min"].default_value = 0.0
    rough.inputs["From Max"].default_value = 1.0
    rough.inputs["To Min"].default_value = 0.42
    rough.inputs["To Max"].default_value = 0.62
    nt.links.new(noise.outputs["Fac"], rough.inputs["Value"])
    nt.links.new(rough.outputs["Result"], bsdf.inputs["Roughness"])

    # Height: pores (voronoi) + micro wrinkles (noise) + fine grain.
    vor = nt.nodes.new("ShaderNodeTexVoronoi")
    vor.feature = "F1"
    vor.inputs["Scale"].default_value = 1200.0
    nt.links.new(coord.outputs["Object"], vor.inputs["Vector"])
    pore_ramp = nt.nodes.new("ShaderNodeValToRGB")
    pore_ramp.color_ramp.elements[0].position = 0.0
    pore_ramp.color_ramp.elements[0].color = (0, 0, 0, 1)
    pore_ramp.color_ramp.elements[1].position = 0.35
    pore_ramp.color_ramp.elements[1].color = (1, 1, 1, 1)
    nt.links.new(vor.outputs["Distance"], pore_ramp.inputs["Fac"])

    wrinkle = nt.nodes.new("ShaderNodeTexNoise")
    wrinkle.inputs["Scale"].default_value = 90.0
    wrinkle.inputs["Detail"].default_value = 8.0
    wrinkle.inputs["Roughness"].default_value = 0.7
    nt.links.new(coord.outputs["Object"], wrinkle.inputs["Vector"])

    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "FLOAT"
    mix.inputs["Factor"].default_value = 0.35
    nt.links.new(pore_ramp.outputs["Color"], mix.inputs[2])
    nt.links.new(wrinkle.outputs["Fac"], mix.inputs[3])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.28
    bump.inputs["Distance"].default_value = 0.0012
    nt.links.new(mix.outputs[0], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return bsdf


# ---------------------------------------------------------------- wool shader
def wool_shader(mat, tone=(0.026, 0.028, 0.032)):
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    coord = nt.nodes.new("ShaderNodeTexCoord")

    # Two wave sets crossed at 90 degrees = woven twill in object space.
    w1 = nt.nodes.new("ShaderNodeTexWave")
    w1.wave_type = "BANDS"
    w1.bands_direction = "X"
    w1.inputs["Scale"].default_value = 760.0
    w1.inputs["Distortion"].default_value = 0.32
    w1.inputs["Detail"].default_value = 1.0
    nt.links.new(coord.outputs["Object"], w1.inputs["Vector"])

    w2 = nt.nodes.new("ShaderNodeTexWave")
    w2.wave_type = "BANDS"
    w2.bands_direction = "Y"
    w2.inputs["Scale"].default_value = 760.0
    w2.inputs["Distortion"].default_value = 0.32
    w2.inputs["Detail"].default_value = 1.0
    nt.links.new(coord.outputs["Object"], w2.inputs["Vector"])

    weave = nt.nodes.new("ShaderNodeMath")
    weave.operation = "MULTIPLY"
    nt.links.new(w1.outputs["Fac"], weave.inputs[0])
    nt.links.new(w2.outputs["Fac"], weave.inputs[1])

    # Heather: irregular fibre colour and slubs.
    heather = nt.nodes.new("ShaderNodeTexNoise")
    heather.inputs["Scale"].default_value = 140.0
    heather.inputs["Detail"].default_value = 6.0
    nt.links.new(coord.outputs["Object"], heather.inputs["Vector"])

    fibre = nt.nodes.new("ShaderNodeTexNoise")
    fibre.inputs["Scale"].default_value = 2600.0
    fibre.inputs["Detail"].default_value = 3.0
    nt.links.new(coord.outputs["Object"], fibre.inputs["Vector"])

    color = nt.nodes.new("ShaderNodeMixRGB")
    color.blend_type = "MIX"
    color.inputs["Fac"].default_value = 1.0
    color.inputs["Color1"].default_value = (*tone, 1)
    color.inputs["Color2"].default_value = (tone[0] * 1.9, tone[1] * 1.9, tone[2] * 1.85, 1)
    nt.links.new(heather.outputs["Fac"], color.inputs["Fac"])
    nt.links.new(color.outputs["Color"], bsdf.inputs["Base Color"])

    rough = nt.nodes.new("ShaderNodeMapRange")
    rough.inputs["To Min"].default_value = 0.72
    rough.inputs["To Max"].default_value = 0.92
    nt.links.new(fibre.outputs["Fac"], rough.inputs["Value"])
    nt.links.new(rough.outputs["Result"], bsdf.inputs["Roughness"])

    height = nt.nodes.new("ShaderNodeMath")
    height.operation = "ADD"
    nt.links.new(weave.outputs[0], height.inputs[0])
    nt.links.new(fibre.outputs["Fac"], height.inputs[1])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.32
    bump.inputs["Distance"].default_value = 0.0014
    nt.links.new(height.outputs[0], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return bsdf


def make_simple(name, color, rough, sheen=0.0, coat=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    if sheen:
        b.inputs["Sheen Weight"].default_value = sheen
        b.inputs["Sheen Roughness"].default_value = 0.5
    if coat:
        b.inputs["Coat Weight"].default_value = coat
    return m


def finish_material(name, color_img, rough_img, normal_img, bump_strength=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    n_col = nt.nodes.new("ShaderNodeTexImage")
    n_col.image = color_img
    nt.links.new(n_col.outputs["Color"], bsdf.inputs["Base Color"])
    n_rough = nt.nodes.new("ShaderNodeTexImage")
    n_rough.image = rough_img
    n_rough.image.colorspace_settings.name = "Non-Color"
    nt.links.new(n_rough.outputs["Color"], bsdf.inputs["Roughness"])
    n_nrm = nt.nodes.new("ShaderNodeTexImage")
    n_nrm.image = normal_img
    n_nrm.image.colorspace_settings.name = "Non-Color"
    nmap = nt.nodes.new("ShaderNodeNormalMap")
    nmap.inputs["Strength"].default_value = bump_strength
    nt.links.new(n_nrm.outputs["Color"], nmap.inputs["Color"])
    nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
    return m


# ---------------------------------------------------------------- vertex data
def paint_redness(obj):
    """Redder skin over joints, knuckles and the wrist, for the bake."""
    joints = []
    for b in arm.data.bones:
        n = b.name
        if n.startswith(("index_", "middle_", "ring_", "pinky_", "thumb_")) or n in (
                "hand_l", "hand_r", "lowerarm_l", "lowerarm_r"):
            joints.append(b.head_local.copy())
            joints.append(b.tail_local.copy())
    kd = kdtree.KDTree(len(joints))
    for i, p in enumerate(joints):
        kd.insert(p, i)
    kd.balance()

    if "Redness" in obj.data.color_attributes:
        obj.data.color_attributes.remove(obj.data.color_attributes["Redness"])
    layer = obj.data.color_attributes.new(name="Redness", type="FLOAT_COLOR", domain="POINT")
    for v in obj.data.vertices:
        co, idx, dist = kd.find(v.co)
        r = math.exp(-(dist / 0.016) ** 2) * 0.55
        # Palm side stays a touch redder than the back of the hand.
        if v.normal.z < 0.15:
            r = min(1.0, r + 0.10)
        r = min(1.0, r)
        layer.data[v.index].color = (r, r, r, 1.0)


def multiply_ao(obj, img, strength=0.45):
    ao = new_image("AO_tmp", img.size[0])
    bake(obj, ao, "AO", samples=8)
    w, h = img.size
    buf = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(buf)
    buf = buf.reshape(-1, 4)
    abuf = np.empty(w * h * 4, dtype=np.float32)
    ao.pixels.foreach_get(abuf)
    abuf = abuf.reshape(-1, 4)
    for c in range(3):
        buf[:, c] = buf[:, c] * (1.0 - strength + strength * abuf[:, c])
    img.pixels.foreach_set(buf.reshape(-1))
    img.filepath_raw = os.path.join(TEX, img.name + ".png")
    img.save()
    bpy.data.images.remove(ao)


def add_stitches(img, v_positions, dash=9, gap=11, width=2, color=(0.12, 0.12, 0.125)):
    """Topstitching dashes along the sleeve seam in UV space."""
    w, h = img.size
    buf = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(buf)
    buf = buf.reshape(h, w, 4)
    for vp in v_positions:
        r0 = int(vp * h)
        for x in range(0, w, dash + gap):
            y0 = max(0, r0 - width)
            y1 = min(h, r0 + width + 1)
            buf[y0:y1, x:x + dash, 0:3] = color
    img.pixels.foreach_set(buf.reshape(-1))
    img.filepath_raw = os.path.join(TEX, img.name + ".png")
    img.save()


# ---------------------------------------------------------------- hands
hand_l = bpy.data.objects["Hand_L"]
hand_r = bpy.data.objects["Hand_R"]
nail_l = bpy.data.objects.get("Nails_L")
nail_r = bpy.data.objects.get("Nails_R")

skin_bake_mat = bpy.data.materials.new("SkinBake")
skin_bake_mat.use_nodes = True
skin_shader(skin_bake_mat)

for hand, tag, size in ((hand_l, "L", 2048), (hand_r, "R", 2048)):
    uv_smart(hand)
    paint_redness(hand)
    hand.data.materials.clear()
    hand.data.materials.append(skin_bake_mat)
    col = new_image(f"Skin_{tag}_BaseColor", size, color=True)
    rgh = new_image(f"Skin_{tag}_Roughness", size)
    nrm = new_image(f"Skin_{tag}_Normal", size)
    bake(hand, col, "DIFFUSE", {"COLOR"}, samples=6)
    bake(hand, rgh, "ROUGHNESS", samples=4)
    bake(hand, nrm, "NORMAL", samples=4)
    multiply_ao(hand, col, 0.5)
    for img, suffix in ((col, "BaseColor"), (rgh, "Roughness"), (nrm, "Normal")):
        img.filepath_raw = os.path.join(TEX, f"skin_{tag}_{suffix}.jpg")
        img.save()
        img.pack()

skin_mat_l = finish_material("Skin_L", bpy.data.images["Skin_L_BaseColor"],
                             bpy.data.images["Skin_L_Roughness"], bpy.data.images["Skin_L_Normal"], 0.9)
skin_mat_r = finish_material("Skin_R", bpy.data.images["Skin_R_BaseColor"],
                             bpy.data.images["Skin_R_Roughness"], bpy.data.images["Skin_R_Normal"], 0.9)
hand_l.data.materials.clear(); hand_l.data.materials.append(skin_mat_l)
hand_r.data.materials.clear(); hand_r.data.materials.append(skin_mat_r)

nail_mat = make_simple("Nail", (0.44, 0.31, 0.28), 0.33, coat=0.16)
for n in (nail_l, nail_r):
    if n is None:
        continue
    n.data.materials.clear()
    n.data.materials.append(nail_mat)

# ---------------------------------------------------------------- coat
sleeve_l = bpy.data.objects["CoatSleeve_L"]
sleeve_r = bpy.data.objects["CoatSleeve_R"]

wool_bake = bpy.data.materials.new("WoolBake")
wool_bake.use_nodes = True
wool_shader(wool_bake)

for sleeve, tag, size in ((sleeve_l, "L", 2048), (sleeve_r, "R", 2048)):
    sleeve.data.materials.clear()
    sleeve.data.materials.append(wool_bake)
    col = new_image(f"Coat_{tag}_BaseColor", size, color=True)
    rgh = new_image(f"Coat_{tag}_Roughness", size)
    nrm = new_image(f"Coat_{tag}_Normal", size)
    bake(sleeve, col, "DIFFUSE", {"COLOR"}, samples=6)
    bake(sleeve, rgh, "ROUGHNESS", samples=4)
    bake(sleeve, nrm, "NORMAL", samples=4)
    for img, suffix in ((col, "BaseColor"), (rgh, "Roughness"), (nrm, "Normal")):
        img.filepath_raw = os.path.join(TEX, f"coat_{tag}_{suffix}.jpg")
        img.save()
        img.pack()

coat_l = finish_material("CoatWool_L", bpy.data.images["Coat_L_BaseColor"],
                         bpy.data.images["Coat_L_Roughness"], bpy.data.images["Coat_L_Normal"], 0.48)
coat_r = finish_material("CoatWool_R", bpy.data.images["Coat_R_BaseColor"],
                         bpy.data.images["Coat_R_Roughness"], bpy.data.images["Coat_R_Normal"], 0.48)
cuff_mat = make_simple("CuffKnit", (0.036, 0.038, 0.042), 0.88, sheen=0.25)
for sleeve, coat in ((sleeve_l, coat_l), (sleeve_r, coat_r)):
    sleeve.data.materials.clear()
    sleeve.data.materials.append(coat)
    sleeve.data.materials.append(cuff_mat)
    knit = sleeve.data.attributes.get("knit")
    for p in sleeve.data.polygons:
        p.material_index = 1 if (knit and knit.data[p.index].value > 0.5) else 0

V.log("materials done")
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(V.VM_DIR, "20_asset_tex.blend"))
