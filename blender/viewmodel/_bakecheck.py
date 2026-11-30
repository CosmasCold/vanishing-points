import bpy, numpy as np, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vm_lib as V
V.clear_scene()
bpy.ops.mesh.primitive_plane_add(size=1)
obj = bpy.context.object
m = bpy.data.materials.new("T"); m.use_nodes=True
b = m.node_tree.nodes["Principled BSDF"]
b.inputs["Base Color"].default_value = (0.032,0.032,0.032,1)
obj.data.materials.append(m)
sc = bpy.context.scene
sc.render.engine="CYCLES"; sc.cycles.samples=1
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(); bpy.ops.object.mode_set(mode="OBJECT")
img = bpy.data.images.new("bake", 64, 64, alpha=False, float_buffer=False)
img.colorspace_settings.name="sRGB"
n = m.node_tree.nodes.new("ShaderNodeTexImage"); n.image = img
m.node_tree.nodes.active = n
bpy.ops.object.bake(type="DIFFUSE", pass_filter={"COLOR"}, margin=2, use_clear=True)
buf = np.empty(64*64*4, dtype=np.float32); img.pixels.foreach_get(buf)
print("bake read mean", buf.reshape(-1,4)[:,0].mean(), "colorspace", img.colorspace_settings.name)
print("srgb encode of 0.032", round((1.055*0.032**(1/2.4)-0.055),3))
