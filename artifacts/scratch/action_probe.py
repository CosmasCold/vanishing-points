"""Checks empty-action slot creation and NLA export options in Blender 5.3."""
import bpy

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.mesh.primitive_cube_add()
obj = bpy.context.object
obj.animation_data_create()
action = bpy.data.actions.new("ProbeClip")
obj.animation_data.action = action
print("SLOTS_BEFORE", [s.identifier for s in action.slots])
print("SLOT_ASSIGNED_BEFORE", obj.animation_data.action_slot)
obj.keyframe_insert("location", frame=1)
print("SLOTS_AFTER", [s.identifier for s in action.slots])
print("SLOT_ASSIGNED_AFTER", obj.animation_data.action_slot.identifier if obj.animation_data.action_slot else None)
print("FCURVES", len(action.fcurves), "SLOT_FCURVES", len(action.layers[0].strips[0].channelbags[0].fcurves) if action.layers else 0)
track = obj.animation_data.nla_tracks.new()
track.name = "Probe Track"
strip = track.strips.new("ProbeClip", 1, action)
print("STRIP", strip.name, strip.frame_start, strip.frame_end)
obj.animation_data.action = None
print("NLA_OK", track.name, strip.action.name)
