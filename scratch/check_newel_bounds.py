import json

with open(r'C:\Users\gfrei\.gemini\antigravity\brain\23e01f52-5563-4f74-8644-4ace876c3a82\.system_generated\tasks\task-16463.log', 'r') as f:
    text = f.read()
start = text.find('[')
end = text.rfind(']') + 1
data = json.loads(text[start:end])

print(f"Total meshes: {len(data)}")
for m in data:
    minY = min(m['worldMin'][1], m['worldMax'][1])
    maxY = max(m['worldMin'][1], m['worldMax'][1])
    minX = min(m['worldMin'][0], m['worldMax'][0])
    maxX = max(m['worldMin'][0], m['worldMax'][0])
    minZ = min(m['worldMin'][2], m['worldMax'][2])
    maxZ = max(m['worldMin'][2], m['worldMax'][2])
    if maxX > 0.3 and maxZ > 0.1:
        print(f"{m['name']:30} X=[{minX:.3f}, {maxX:.3f}] Y=[{minY:.3f}, {maxY:.3f}] Z=[{minZ:.3f}, {maxZ:.3f}]")

