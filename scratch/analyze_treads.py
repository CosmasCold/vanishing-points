import json

with open(r'C:\Users\gfrei\.gemini\antigravity\brain\23e01f52-5563-4f74-8644-4ace876c3a82\.system_generated\tasks\task-16463.log', 'r') as f:
    text = f.read()

start = text.find('[')
end = text.rfind(']') + 1
data = json.loads(text[start:end])

fbx_meshes = [m for m in data if m['name']]
min_fbx_y = min(min(m['worldMin'][1], m['worldMax'][1]) for m in fbx_meshes)
print(f"Lowest Y across all FBX meshes: {min_fbx_y:.4f}")

# Look at treads specifically:
treads = []
for m in fbx_meshes:
    name = m['name'].lower()
    if 'tread' in name or 'group_0' in name or 'difference_001' in name or '-b_001' in name or '-a_001' in name:
        minY = min(m['worldMin'][1], m['worldMax'][1])
        maxY = max(m['worldMin'][1], m['worldMax'][1])
        minZ = min(m['worldMin'][2], m['worldMax'][2])
        maxZ = max(m['worldMin'][2], m['worldMax'][2])
        treads.append((minY, maxY, minZ, maxZ, m['name']))

treads.sort(key=lambda x: -x[1])
print("\nTop 5 treads by maxY:")
for t in treads[:5]:
    print(f"{t[4]:30} Y=[{t[0]:.4f}, {t[1]:.4f}] Z=[{t[2]:.4f}, {t[3]:.4f}]")

print("\nBottom 5 treads by minY:")
treads.sort(key=lambda x: x[0])
for t in treads[:5]:
    print(f"{t[4]:30} Y=[{t[0]:.4f}, {t[1]:.4f}] Z=[{t[2]:.4f}, {t[3]:.4f}]")

