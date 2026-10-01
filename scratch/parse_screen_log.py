import json

with open(r'C:\Users\gfrei\.gemini\antigravity\brain\23e01f52-5563-4f74-8644-4ace876c3a82\.system_generated\tasks\task-16485.log', 'r') as f:
    text = f.read()

start = text.find('[')
end = text.rfind(']') + 1
data = json.loads(text[start:end])

print(f"Total objects: {len(data)}")
for m in data:
    if m['dist'] < 4.5 and m['sx'] > 900:
        print(f"sx={m['sx']} sy={m['sy']} dist={m['dist']} pos={m['worldPos']} color={m['color']} parent={m['parentName']} name={m['name']}")

