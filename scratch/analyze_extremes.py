import json

with open(r'C:\Users\gfrei\.gemini\antigravity\brain\23e01f52-5563-4f74-8644-4ace876c3a82\.system_generated\tasks\task-16463.log', 'r') as f:
    text = f.read()

start = text.find('[')
end = text.rfind(']') + 1
data = json.loads(text[start:end])

print(f"Total meshes in task-16463: {len(data)}")
all_min_y = min(min(m['worldMin'][1], m['worldMax'][1]) for m in data)
print(f"Overall lowest Y: {all_min_y:.4f}")

lowest = []
for m in data:
    minY = min(m['worldMin'][1], m['worldMax'][1])
    maxY = max(m['worldMin'][1], m['worldMax'][1])
    minX = min(m['worldMin'][0], m['worldMax'][0])
    maxX = max(m['worldMin'][0], m['worldMax'][0])
    minZ = min(m['worldMin'][2], m['worldMax'][2])
    maxZ = max(m['worldMin'][2], m['worldMax'][2])
    lowest.append((minY, maxY, minX, maxX, minZ, maxZ, m['name']))

lowest.sort(key=lambda x: x[0])
print("\nLowest 10 meshes by Y:")
for item in lowest[:10]:
    print(f"{item[6]:30} Y=[{item[0]:.4f}, {item[1]:.4f}] X=[{item[2]:.4f}, {item[3]:.4f}] Z=[{item[4]:.4f}, {item[5]:.4f}]")

print("\nHighest 5 meshes by Y:")
lowest.sort(key=lambda x: -x[1])
for item in lowest[:5]:
    print(f"{item[6]:30} Y=[{item[0]:.4f}, {item[1]:.4f}] X=[{item[2]:.4f}, {item[3]:.4f}] Z=[{item[4]:.4f}, {item[5]:.4f}]")

print("\nRightmost 10 meshes by maxX:")
lowest.sort(key=lambda x: -x[3])
for item in lowest[:10]:
    print(f"{item[6]:30} X=[{item[2]:.4f}, {item[3]:.4f}] Y=[{item[0]:.4f}, {item[1]:.4f}] Z=[{item[4]:.4f}, {item[5]:.4f}]")

print("\nLeftmost 10 meshes by minX:")
lowest.sort(key=lambda x: x[2])
for item in lowest[:10]:
    print(f"{item[6]:30} X=[{item[2]:.4f}, {item[3]:.4f}] Y=[{item[0]:.4f}, {item[1]:.4f}] Z=[{item[4]:.4f}, {item[5]:.4f}]")

