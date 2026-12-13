"""Placeholder screen content for product renders.

This is a stand-in until the Godot demo capture exists; tools/capture_demo.gd
overwrites renders/_screen_demo.png with the real running demo.
"""

import os

from PIL import Image, ImageDraw, ImageFont

W, H = 2048, 1280
BG = (10, 16, 20)
PANEL = (16, 26, 32)
LINE = (38, 62, 70)
ACCENT = (122, 214, 222)
TEXT = (236, 240, 236)
MUTED = (150, 168, 172)
WARM = (226, 178, 108)


def font(size, bold=False):
    for name in ("segoeuib.ttf" if bold else "segoeui.ttf", "arialbd.ttf" if bold else "arial.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default()


img = Image.new("RGB", (W, H), BG)
d = ImageDraw.Draw(img)

d.rectangle([0, 0, W, 96], fill=(14, 22, 28))
d.rectangle([0, 95, W, 97], fill=LINE)
d.text((44, 30), "FIELD OPERATIONS", font=font(34, True), fill=TEXT)
d.text((44, 66), "REGION 4 / NORTH BASIN", font=font(22), fill=MUTED)
d.text((W - 300, 34), "12:41", font=font(34, True), fill=TEXT)
d.text((W - 300, 70), "BATTERY 87%", font=font(20), fill=ACCENT)

# Map pane
d.rectangle([40, 130, 1290, 1180], fill=PANEL, outline=LINE)
for x in range(80, 1290, 96):
    d.line([x, 130, x, 1180], fill=(22, 36, 42))
for y in range(170, 1180, 96):
    d.line([40, y, 1290, y], fill=(22, 36, 42))

blocks = [
    (200, 260, 420, 400), (470, 250, 340, 250), (860, 300, 380, 300),
    (230, 470, 300, 320), (560, 540, 300, 380), (900, 640, 330, 300),
]
for (x, y, w, h) in blocks:
    d.rectangle([x, y, x + w, y + h], fill=(24, 38, 44), outline=(60, 92, 100))
    d.rectangle([x, y, x + w, y + 8], fill=(46, 74, 82))

d.line([680, 430, 760, 560, 900, 640], fill=WARM, width=6)
d.ellipse([672, 422, 690, 440], outline=ACCENT, width=5)
d.text((960, 210), "SECTOR 4-B", font=font(28, True), fill=TEXT)

# Side column
d.rectangle([1330, 130, W - 40, 560], fill=PANEL, outline=LINE)
d.text((1370, 158), "EQUIPMENT", font=font(24), fill=WARM)
rows = [("DRILL UNIT", "NOMINAL", ACCENT), ("POWER CELL", "84%", TEXT),
        ("SENSOR ARRAY", "CALIBRATING", WARM), ("LINK", "STRONG", ACCENT)]
for i, (name, value, colour) in enumerate(rows):
    y = 220 + i * 78
    d.text((1370, y), name, font=font(24), fill=MUTED)
    d.text((W - 340, y), value, font=font(24, True), fill=colour)
    d.line([1370, y + 56, W - 70, y + 56], fill=(28, 44, 52))

d.rectangle([1330, 600, W - 40, 1180], fill=PANEL, outline=LINE)
d.text((1370, 628), "MESSAGES", font=font(24), fill=WARM)
msgs = ["Survey team cleared grid 12.", "Replacement seal dispatched.",
        "Wind advisory after 16:00.", "Sample log synced to archive."]
for i, m in enumerate(msgs):
    y = 690 + i * 110
    d.text((1370, y), m, font=font(23), fill=TEXT)
    d.text((1370, y + 34), "09:%02d" % (40 - i * 6), font=font(19), fill=MUTED)

d.rectangle([0, H - 66, W, H], fill=(14, 22, 28))
d.text((44, H - 50), "TAB  MAP   /   DOCS   /   STATUS   /   INBOX", font=font(22), fill=MUTED)

out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "renders", "_screen_demo.png")
os.makedirs(os.path.dirname(out), exist_ok=True)
img.save(out)
print("screen placeholder ->", out)
