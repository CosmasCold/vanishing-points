import bpy, os, math, random
import mathutils

BASE = os.path.dirname(os.path.abspath(__file__))
BLEND = os.path.join(BASE, "laser_prism_master.blend")
RENDER_DIR = os.path.join(BASE, "renders")
os.makedirs(RENDER_DIR, exist_ok=True)

def setup_scene():
    bpy.ops.wm.open_mainfile(filepath=BLEND)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 96
    scene.render.resolution_x = 1920
    scene.render.resolution_y = 1080
    scene.render.image_settings.file_format = 'PNG'
    scene.cycles.use_denoising = True
    world = bpy.data.worlds.new("World")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.05,0.05,0.055,1)
    bg.inputs[1].default_value = 1.0
    # ground
    bpy.ops.mesh.primitive_plane_add(size=5, location=(0.3,0,-0.6))
    g = bpy.context.active_object
    gm = bpy.data.materials.new("GroundMat")
    gm.use_nodes=True
    bsdf=gm.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value=(0.2,0.2,0.21,1)
    bsdf.inputs["Roughness"].default_value=0.8
    g.data.materials.append(gm)
    def add_light(name, typ, loc, energy, size=1.0):
        ld = bpy.data.lights.new(name=name, type=typ)
        ld.energy = energy
        if typ=='AREA': ld.size=size
        o = bpy.data.objects.new(name, ld)
        bpy.context.collection.objects.link(o)
        o.location = loc
        return o
    add_light("Key","AREA",(2.5,-2.0,2.8),1200,2.0)
    add_light("Fill","AREA",(-2.0,-1.0,1.8),400,2.5)
    add_light("Rim","AREA",(0.5,2.2,2.0),600,1.5)
    add_light("Top","AREA",(0,0,3.5),300,3.0)
    cam_data = bpy.data.cameras.new("Camera")
    cam = bpy.data.objects.new("Camera", cam_data)
    bpy.context.collection.objects.link(cam)
    scene.camera = cam
    return scene, cam

def render_view(scene, cam, name, loc, target):
    cam.location = loc
    direction = mathutils.Vector(target)-mathutils.Vector(loc)
    cam.rotation_euler = direction.to_track_quat('-Z','Y').to_euler()
    scene.render.filepath = os.path.join(RENDER_DIR, name+".png")
    bpy.ops.render.render(write_still=True)
    print("rendered", name)

# 1. component breakdown: random color per object
scene, cam = setup_scene()
rng = random.Random(42)
for o in bpy.data.objects:
    if o.type!='MESH': continue
    m = bpy.data.materials.new("Breakdown_"+o.name)
    m.use_nodes=True
    bsdf=m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value=(rng.random(),rng.random(),rng.random(),1)
    bsdf.inputs["Roughness"].default_value=0.5
    bsdf.inputs["Metallic"].default_value=0.0
    o.data.materials.clear()
    o.data.materials.append(m)
render_view(scene, cam, "breakdown_components", (2.0,-2.0,1.6), (0.3,0,0.25))

# 2. material identification: flat color per material
bpy.ops.wm.open_mainfile(filepath=BLEND)
scene = bpy.context.scene
# reuse lighting by calling setup? easier: just render with simple override materials
scene.render.engine='CYCLES'
scene.cycles.samples=96
scene.render.resolution_x=1920
scene.render.resolution_y=1080
scene.render.image_settings.file_format='PNG'
scene.cycles.use_denoising=True
world=bpy.data.worlds.new("World"); scene.world=world; world.use_nodes=True
bg=world.node_tree.nodes["Background"]; bg.inputs[0].default_value=(0.05,0.05,0.055,1); bg.inputs[1].default_value=1.0
# materials flat colors
palette = {
 "M_Housing_Painted": (0.15,0.18,0.2,1),
 "M_Structural_Aluminium": (0.7,0.72,0.74,1),
 "M_Stainless_Steel": (0.8,0.8,0.82,1),
 "M_Optical_Barrel": (0.05,0.05,0.06,1),
 "M_Rubber": (0.02,0.02,0.02,1),
 "M_Polymer": (0.08,0.08,0.1,1),
 "M_Brass": (0.75,0.6,0.25,1),
 "M_Glass": (0.6,0.8,1.0,1),
 "M_Coated_Optic": (0.2,0.35,0.7,1),
 "M_Label": (0.95,0.95,0.9,1),
}
for mat in bpy.data.materials:
    if mat.name in palette:
        mat.use_nodes=True
        bsdf=mat.node_tree.nodes["Principled BSDF"]
        # remove textures by setting base color only; keep nodes but override value
        bsdf.inputs["Base Color"].default_value=palette[mat.name]
        bsdf.inputs["Roughness"].default_value=0.5
        bsdf.inputs["Metallic"].default_value=0.0
        bsdf.inputs["Transmission Weight"].default_value=0.0
# ground
bpy.ops.mesh.primitive_plane_add(size=5, location=(0.3,0,-0.6))
g=bpy.context.active_object
gm=bpy.data.materials.new("GroundMat"); gm.use_nodes=True
bsdf=gm.node_tree.nodes["Principled BSDF"]; bsdf.inputs["Base Color"].default_value=(0.2,0.2,0.21,1); bsdf.inputs["Roughness"].default_value=0.8
g.data.materials.append(gm)
def add_light(name, typ, loc, energy, size=1.0):
    ld=bpy.data.lights.new(name=name,type=typ); ld.energy=energy
    if typ=='AREA': ld.size=size
    o=bpy.data.objects.new(name,ld); bpy.context.collection.objects.link(o); o.location=loc; return o
add_light("Key","AREA",(2.5,-2.0,2.8),1200,2.0)
add_light("Fill","AREA",(-2.0,-1.0,1.8),400,2.5)
add_light("Rim","AREA",(0.5,2.2,2.0),600,1.5)
add_light("Top","AREA",(0,0,3.5),300,3.0)
cam_data=bpy.data.cameras.new("Camera"); cam=bpy.data.objects.new("Camera",cam_data); bpy.context.collection.objects.link(cam); scene.camera=cam
cam.location=(2.0,-2.0,1.6); cam.rotation_euler=(mathutils.Vector((0.3,0,0.25))-mathutils.Vector(cam.location)).to_track_quat('-Z','Y').to_euler()
scene.render.filepath=os.path.join(RENDER_DIR,"material_identification.png")
bpy.ops.render.render(write_still=True)
print("rendered material_identification")

# Now reopen original for final renders
bpy.ops.wm.open_mainfile(filepath=BLEND)
scene=bpy.context.scene
scene.render.engine='CYCLES'; scene.cycles.samples=96; scene.render.resolution_x=1920; scene.render.resolution_y=1080; scene.render.image_settings.file_format='PNG'; scene.cycles.use_denoising=True
world=bpy.data.worlds.new("World"); scene.world=world; world.use_nodes=True
bg=world.node_tree.nodes["Background"]; bg.inputs[0].default_value=(0.05,0.05,0.055,1); bg.inputs[1].default_value=1.0
bpy.ops.mesh.primitive_plane_add(size=5, location=(0.3,0,-0.6))
g=bpy.context.active_object
gm=bpy.data.materials.new("GroundMat"); gm.use_nodes=True
bsdf=gm.node_tree.nodes["Principled BSDF"]; bsdf.inputs["Base Color"].default_value=(0.2,0.2,0.21,1); bsdf.inputs["Roughness"].default_value=0.8
g.data.materials.append(gm)
def add_light2(name, typ, loc, energy, size=1.0):
    ld=bpy.data.lights.new(name=name,type=typ); ld.energy=energy
    if typ=='AREA': ld.size=size
    o=bpy.data.objects.new(name,ld); bpy.context.collection.objects.link(o); o.location=loc; return o
add_light2("Key","AREA",(2.5,-2.0,2.8),1200,2.0)
add_light2("Fill","AREA",(-2.0,-1.0,1.8),400,2.5)
add_light2("Rim","AREA",(0.5,2.2,2.0),600,1.5)
add_light2("Top","AREA",(0,0,3.5),300,3.0)
cam_data=bpy.data.cameras.new("Camera"); cam=bpy.data.objects.new("Camera",cam_data); bpy.context.collection.objects.link(cam); scene.camera=cam

def rv(name,loc,target):
    cam.location=loc
    cam.rotation_euler=(mathutils.Vector(target)-mathutils.Vector(loc)).to_track_quat('-Z','Y').to_euler()
    scene.render.filepath=os.path.join(RENDER_DIR,name+".png")
    bpy.ops.render.render(write_still=True)
    print("rendered",name)

rv("final_front_three_quarter",(1.2,-1.4,0.9),(0,0,0.15))
rv("final_rear_three_quarter",(-1.0,1.3,0.8),(0,0,0.15))
rv("interface_optical",(0.35,-0.7,0.22),(0,0.12,0.15))
rv("interface_knobs",(0.5,-0.35,0.25),(0.12,0,0.15))
rv("interface_tripod",(0.8,-0.8,-0.15),(0,0,-0.1))
rv("interface_target_reflector",(0.9,-0.5,0.62),(0.6,0.04,0.62))
rv("final_together",(2.4,-2.2,1.6),(0.3,0,0.25))

print("MECHANICAL RENDERS DONE")
