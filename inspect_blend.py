import subprocess
import json

# Use blender to list the .blend file contents
result = subprocess.run([
    'blender', '-b', '-P', '/dev/null',
    '-c', 'import bpy; print("\n".join([f"{obj.name} ({obj.type})" for obj in bpy.data.objects]))',
    'characters/investigator/blender/Investigator_Master.blend'
], capture_output=True, text=True, timeout=30)

print("STDOUT:", result.stdout)
print("STDERR:", result.stderr)
