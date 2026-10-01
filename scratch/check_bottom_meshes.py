import json

with open(r'C:\Users\gfrei\.gemini\antigravity\brain\23e01f52-5563-4f74-8644-4ace876c3a82\.system_generated\tasks\task-16463.log', 'r') as f:
    text = f.read()

start = text.find('[')
end = text.rfind(']') + 1
data = json.loads(text[start:end])

print("Checking meshes at bottom of stairs (Z > 0.0):")
for m in data:
    if m['worldMax'][2] > 0.0:
        print(f"{m['name']:30} X=[{m['worldMin'][0]:.3f}, {m['worldMax'][0]:.3f}] Y=[{m['worldMin'][1]:.3f}, {m['worldMax'][1]:.3f}] Z=[{m['worldMin'][2]:.3f}, {m['worldMax'][2]:.3f}]")

