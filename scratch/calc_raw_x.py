import json

with open(r'C:\Users\gfrei\.gemini\antigravity\brain\23e01f52-5563-4f74-8644-4ace876c3a82\.system_generated\tasks\task-16463.log', 'r') as f:
    text = f.read()

start = text.find('[')
end = text.rfind(']') + 1
data = json.loads(text[start:end])

# In task-16463:
# position was: [0, 0.60, -1.63]
# scale was: [1.40 / 1301.34566, 3.20 / 2708.81738, 4.86 / 3282.5355]
scaleX = 1.40 / 1301.34566

# Compute raw X for key components:
# 1. Leftmost point in FBX:
left_treads = [m for m in data if m['name'] and 'group_004' in m['name'].lower()]
raw_left = min(m['worldMin'][0] for m in left_treads) / scaleX
print(f"Raw Left of treads/stringer: {raw_left:.2f} mm")

# 2. Right stringer / paneled side:
# Difference_004, Group_011:
diff4 = [m for m in data if m['name'] == 'Difference_004'][0]
raw_right_stringer_min = diff4['worldMin'][0] / scaleX
raw_right_stringer_max = diff4['worldMax'][0] / scaleX
print(f"Raw Right stringer (Difference_004): [{raw_right_stringer_min:.2f}, {raw_right_stringer_max:.2f}] mm")

# Group_011:
grp11 = [m for m in data if m['name'] == 'Group_011'][0]
raw_grp11_min = grp11['worldMin'][0] / scaleX
raw_grp11_max = grp11['worldMax'][0] / scaleX
print(f"Raw Right stringer (Group_011): [{raw_grp11_min:.2f}, {raw_grp11_max:.2f}] mm")

# Group61#7Panel-A_001 (the panel face!):
panel = [m for m in data if 'group61#7panel' in m['name'].lower()][0]
raw_panel_min = panel['worldMin'][0] / scaleX
raw_panel_max = panel['worldMax'][0] / scaleX
print(f"Raw Panel face: [{raw_panel_min:.2f}, {raw_panel_max:.2f}] mm")

# 3. Overall raw X bounds:
raw_min_x = min(m['worldMin'][0] for m in data if m['name']) / scaleX
raw_max_x = max(m['worldMax'][0] for m in data if m['name']) / scaleX
print(f"Raw Model Overall X: [{raw_min_x:.2f}, {raw_max_x:.2f}] mm (span: {raw_max_x - raw_min_x:.2f} mm)")

# Span between left wall face and right stringer/panel:
tread_span_raw = raw_right_stringer_max - raw_min_x
print(f"Raw Span from Left to Right Stringer: {tread_span_raw:.2f} mm")

