import re

with open('components/case01/KeeperHouseInterior.tsx', 'r') as f:
    text = f.read()

boxes = re.findall(r'<ArchitecturalBox\s+position=\{([^}]+)\}\s+size=\{([^}]+)\}(.*?)(?:/>|>)', text, re.DOTALL)
print(f"Total ArchitecturalBox: {len(boxes)}")

for pos, size, rest in boxes:
    try:
        pos_nums = [float(x.strip()) for x in pos.strip('[]').split(',')]
        size_nums = [float(x.strip()) for x in size.strip('[]').split(',')]
        if size_nums[1] > 1.8 and size_nums[0] < 0.25 and size_nums[2] < 0.25:
            print(f"Tall box: pos={pos_nums}, size={size_nums}")
            match_idx = text.find(pos)
            start_idx = max(0, match_idx - 150)
            print("Context:", text[start_idx:match_idx + 80].replace('\n', ' '))
            print("-" * 50)
    except:
        pass

