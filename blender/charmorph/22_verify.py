import bpy, os, sys, math
from mathutils import Vector
ROOT = r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points"
bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, "blender", "charmorph", "InvOne_Export.blend"))
sc = bpy.context.scene
sc.render.engine = "BLENDER_EEVEE"
sc.view_settings.view_transform = "AgX"
sc.view_settings.look = "AgX - Medium High Contrast"
sc.eevee.use_raytracing = True
w = bpy.data.worlds.new("W"); sc.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (0.05, 0.053, 0.06, 1)

def light(n, loc, e, s, c):
    d = bpy.data.lights.new(n, "AREA"); d.energy = e; d.size = s; d.color = c
    o = bpy.data.objects.new(n, d); sc.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector((0,0,1.2)) - Vector(loc)).to_track_quat("-Z","Y").to_euler()
light("K", (1.6,-2.2,2.5), 170, 1.8, (1,0.95,0.88))
light("F", (-2.1,-1.6,1.7), 55, 2.4, (0.75,0.84,1.0))
light("R", (-0.5,2.4,2.1), 120, 1.4, (0.85,0.9,1.0))
cd = bpy.data.cameras.new("C"); cam = bpy.data.objects.new("C", cd)
sc.collection.objects.link(cam); sc.camera = cam

def shoot(name, ang, dist, tz, res=(760,1040), lens=60):
    sc.render.resolution_x, sc.render.resolution_y = res; cd.lens = lens
    a = math.radians(ang)
    cam.location = (math.sin(a)*dist, -math.cos(a)*dist, tz+0.05)
    cam.rotation_euler = (Vector((0,0,tz)) - cam.location).to_track_quat("-Z","Y").to_euler()
    sc.render.filepath = os.path.join(ROOT, "blender", "charmorph", "renders", name + ".png")
    bpy.ops.render.render(write_still=True)

shoot("export_front", 0, 3.4, 0.9)
shoot("export_face", 10, 0.72, 1.62, (760,860), 85)
shoot("export_threequarter", 40, 3.3, 0.9)

# stats
tot_v = tot_t = 0
for o in bpy.data.objects:
    if o.type == "MESH":
        o.data.calc_loop_triangles()
        tot_v += len(o.data.vertices); tot_t += len(o.data.loop_triangles)
body = bpy.data.objects["InvOne_Body"]
print("[V] verts", tot_v, "tris", tot_t)
print("[V] body morphs", len(body.data.shape_keys.key_blocks)-1 if body.data.shape_keys else 0)
print("[V] bones", len(bpy.data.objects["mixamo_vitruvian"].data.bones))
print("[V] actions", [a.name for a in bpy.data.actions])
print("[V] materials", sorted({m.name for o in bpy.data.objects if o.type=="MESH" for m in o.data.materials if m}))
