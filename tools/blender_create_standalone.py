import bpy, os

blend_path = os.environ["BLEND_PATH"]
out_path = os.environ["OUT_PATH"]

bpy.ops.wm.open_mainfile(filepath=blend_path)

# Identify field-kit-only objects to remove
fieldkit_objects = []
hydrophone_objects = []

for obj in list(bpy.data.objects):
    name = obj.name
    # Keep hydrophone-related objects
    if name.startswith("Hydrophone_") or name.startswith("Assembly_Acoustic") or \
       name.startswith("Assembly_Cable") or name.startswith("Assembly_EndFittings") or \
       name.startswith("Assembly_Identification") or name.startswith("Assembly_MainHousing") or \
       name.startswith("Acoustic_") or name.startswith("Cable_MarineGrade") or \
       name.startswith("EndCap_") or name.startswith("Gland_") or \
       name.startswith("Housing_") or name.startswith("ID_"):
        hydrophone_objects.append(obj)
    elif name.startswith("Studio_"):
        # Keep studio setup for rendering
        pass
    else:
        fieldkit_objects.append(obj)

# Remove field kit objects
for obj in fieldkit_objects:
    bpy.data.objects.remove(obj, do_unlink=True)

# Remove field kit collections
for c in list(bpy.data.collections):
    if "FieldKit" in c.name or "Reel" in c.name or "Recorder" in c.name or "Headphones" in c.name or "Weight" in c.name or "Connections" in c.name or "Deployment" in c.name:
        bpy.data.collections.remove(c)

# Clean up orphaned data
bpy.ops.outliner.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)

# Save
bpy.ops.wm.save_as_mainfile(filepath=out_path)
print("Saved standalone hydrophone to", out_path)
print("Remaining objects:", len(bpy.data.objects))
print("Remaining collections:", [c.name for c in bpy.data.collections])
