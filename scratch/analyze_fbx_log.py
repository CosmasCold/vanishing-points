import json

with open(r'C:\Users\gfrei\.gemini\antigravity\brain\23e01f52-5563-4f74-8644-4ace876c3a82\.system_generated\tasks\task-16463.log', 'r') as f:
    text = f.read()

start = text.find('[')
end = text.rfind(']') + 1
data = json.loads(text[start:end])

print(f"Total FBX meshes: {len(data)}")

print("\n--- Meshes reaching highest Y (> 3.2 in world or raw > 2700) ---")
for m in data:
    # check max Y
    if m['worldMax'][1] > 3.2 or m['worldMin'][1] > 3.2:
        print(f"{m['name']:30} worldY=[{m['worldMin'][1]:.3f}, {m['worldMax'][1]:.3f}] worldX=[{m['worldMin'][0]:.3f}, {m['worldMax'][0]:.3f}] worldZ=[{m['worldMin'][2]:.3f}, {m['worldMax'][2]:.3f}]")

print("\n--- Meshes near the starting newel post (bottom of stairs, world Z > 0.3, world Y < 2.5) ---")
for m in data:
    if m['worldMax'][2] > 0.2 or m['worldMin'][2] > 0.2:
        print(f"{m['name']:30} worldY=[{m['worldMin'][1]:.3f}, {m['worldMax'][1]:.3f}] worldX=[{m['worldMin'][0]:.3f}, {m['worldMax'][0]:.3f}] worldZ=[{m['worldMin'][2]:.3f}, {m['worldMax'][2]:.3f}]")

