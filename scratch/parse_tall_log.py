import json

with open(r'C:\Users\gfrei\.gemini\antigravity\brain\23e01f52-5563-4f74-8644-4ace876c3a82\.system_generated\tasks\task-16438.log', 'r') as f:
    text = f.read()

# find json array
start = text.find('[')
end = text.rfind(']') + 1
data = json.loads(text[start:end])

print(f"Total meshes in log: {len(data)}")
for m in data:
    wp = m['worldPos']
    # Filter for meshes with X between 0.0 and 2.5, Y between 1.0 and 4.0, Z between -1.0 and 3.5
    if 0.0 <= wp[0] <= 2.5 and -1.0 <= wp[2] <= 3.5:
        print(f"Mesh: color={m['color']}, size=({m['w']}, {m['h']}, {m['d']}), pos={wp}, parent={m['parentName']}")

