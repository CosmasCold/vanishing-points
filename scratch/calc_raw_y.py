import json

with open(r'C:\Users\gfrei\.gemini\antigravity\brain\23e01f52-5563-4f74-8644-4ace876c3a82\.system_generated\tasks\task-16463.log', 'r') as f:
    text = f.read()

start = text.find('[')
end = text.rfind(']') + 1
data = json.loads(text[start:end])

# In task-16463:
# position was: [0, 0.60, -1.63]
# scaleRise was: 3.20 / 2708.81738
scaleY = 3.20 / 2708.81738
posY = 0.60

fbx_meshes = [m for m in data if m['name']]

# Find lowest mesh vertex in world space:
lowest_world_y = min(min(m['worldMin'][1], m['worldMax'][1]) for m in fbx_meshes)
raw_lowest_y = (lowest_world_y - posY) / scaleY
print(f"Lowest world Y was: {lowest_world_y:.4f} m")
print(f"Raw lowest Y in FBX: {raw_lowest_y:.4f} mm")

# Find top landing tread mesh: Group_004
top_tread = [m for m in fbx_meshes if m['name'] == 'Group_004'][0]
top_world_y = max(top_tread['worldMin'][1], top_tread['worldMax'][1])
raw_top_y = (top_world_y - posY) / scaleY
print(f"Top landing tread world Y was: {top_world_y:.4f} m")
print(f"Raw top landing tread Y in FBX: {raw_top_y:.4f} mm")

# Desired in world space:
# Lowest vertex touches ground floor: worldMinY = 0.60 m
# Top landing tread flush with 2nd floor: worldTopY = 3.80 m
# Span required = 3.80 - 0.60 = 3.20 m
raw_span_y = raw_top_y - raw_lowest_y
print(f"Raw span between lowest vertex and top tread: {raw_span_y:.4f} mm")

scale_rise_new = 3.20 / (raw_span_y / 1000.0 * 1000.0) # 3.20 / raw_span_y (in meters)
scale_rise_new = 3.20 / raw_span_y
print(f"New scaleRise: {scale_rise_new:.8f}")

# Find groupPosY:
# groupPosY + raw_lowest_y * scale_rise_new = 0.60
group_pos_y = 0.60 - raw_lowest_y * scale_rise_new
print(f"New groupPosY: {group_pos_y:.6f} m")

# Verification:
calc_lowest_world_y = group_pos_y + raw_lowest_y * scale_rise_new
calc_top_world_y = group_pos_y + raw_top_y * scale_rise_new
print(f"Verified Lowest World Y: {calc_lowest_world_y:.4f} m (Target: 0.6000 m)")
print(f"Verified Top World Y: {calc_top_world_y:.4f} m (Target: 3.8000 m)")

