import json

with open(r'C:\Users\gfrei\.gemini\antigravity\brain\23e01f52-5563-4f74-8644-4ace876c3a82\.system_generated\tasks\task-16236.log', 'r') as f:
    text = f.read()

start = text.find('[')
end = text.rfind(']') + 1
data = json.loads(text[start:end])

print(f"Total FBX meshes: {len(data)}")
for m in data:
    print(f"Mesh: {m['name']:30} Y=[{m['minY']:.3f}, {m['maxY']:.3f}] Z=[{m['minZ']:.3f}, {m['maxZ']:.3f}]")

