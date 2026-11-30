import numpy as np
from PIL import Image, ImageFilter

a = np.asarray(Image.open('5784.jpg').convert('RGB')).astype(np.float32) / 255.0
H, W = a.shape[:2]
lum = a @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
lp = np.asarray(Image.fromarray((lum * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(10))).astype(np.float32) / 255.0
hp = lum - lp

def corr(a, b):
    a = a - a.mean()
    b = b - b.mean()
    return float((a * b).mean() / (np.sqrt((a * a).mean() * (b * b).mean()) + 1e-9))

def metric_y(h):
    A = hp[:90, :]
    B = hp[h - 90:h, :]
    c0 = corr(A, B)
    others = [corr(A, np.roll(B, lag, axis=0)) for lag in (8, 16, 24, 32, 48, 64, 90)]
    return c0 - float(np.mean(others)), c0

res = []
for h in range(1550, 1990):
    m, c0 = metric_y(h)
    res.append((round(m, 4), h, round(c0, 3)))
res.sort(reverse=True)
print('best heights', res[:10])
print('worst heights', res[-5:])
