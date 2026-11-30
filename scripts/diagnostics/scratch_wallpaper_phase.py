import numpy as np
from PIL import Image, ImageFilter

CELL_W, CELL_H = 306, 258
OUT_W, OUT_H = 1530, 1548
a = np.asarray(Image.open('scratch_albedo2.jpg').convert('RGB')).astype(np.float32) / 255.0
lum = a @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
blur = np.asarray(Image.fromarray((lum * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(24))).astype(np.float32) / 255.0
hp = lum - blur
hp -= hp.mean()

def sim(lag, axis):
    if axis == 1:
        x, y = hp[:, :-lag], hp[:, lag:]
    else:
        x, y = hp[:-lag], hp[lag:]
    return float((x * y).mean() / np.sqrt((x * x).mean() * (y * y).mean()))

print('phase lock x: 304', round(sim(304, 1), 3), '305', round(sim(305, 1), 3),
      '306', round(sim(306, 1), 3), '307', round(sim(307, 1), 3), '308', round(sim(308, 1), 3))
print('phase lock y: 256', round(sim(256, 0), 3), '257', round(sim(257, 0), 3),
      '258', round(sim(258, 0), 3), '259', round(sim(259, 0), 3), '260', round(sim(260, 0), 3))

# 1:1 crop straddling the horizontal wrap seam, inside a 3-wide tile
t = Image.open('scratch_albedo2.jpg')
w, h = t.size
strip = Image.new('RGB', (w * 3, h))
for i in range(3):
    strip.paste(t, (i * w, 0))
strip.crop((w - 160, 300, w + 160, 700)).save('scratch_seam_x.png')
strip_v = Image.new('RGB', (w, h * 3))
for i in range(3):
    strip_v.paste(t, (0, i * h))
strip_v.crop((500, h - 160, 900, h + 160)).save('scratch_seam_y.png')
print('ok')
