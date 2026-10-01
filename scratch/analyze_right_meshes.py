import json

with open(r'C:\Users\gfrei\OneDrive\Desktop\vanishing-points\scratch\analyze_extremes.py', 'r') as f:
    pass

with open(r'C:\Users\gfrei\.gemini\antigravity\brain\23e01f52-5563-4f74-8644-4ace876c3a82\.system_generated\tasks\task-16463.log', 'r') as f:
    text = f.read()

start = text.find('[')
end = text.rfind(']') + 1
data = json.loads(text[start:end])

# In task-16463:
# stair was centered at X=0, scaleX = 1.40 / 1301.34566
# rawX = worldX / scaleX
# Let's inspect all panel / spandrel / baluster / stringer meshes on the right side:
print("Right side meshes in FBX:")
panels = []
for m in data:
    if m['name']:
        maxX = max(m['worldMin'][0], m['worldMax'][0])
        minX = min(m['worldMin'][0], m['worldMax'][0])
        panels.append((minX, maxX, m['name']))

panels.sort(key=lambda x: -x[1])
for p in panels[:25]:
    print(f"{p[2]:30} X=[{p[0]:.4f}, {p[1]:.4f}]")

