import os, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.dirname(os.path.abspath(__file__)) + "/textures"
os.makedirs(OUT, exist_ok=True)

def noise_map(size, scale, base, amp, seed=1):
    rng = np.random.default_rng(seed)
    arr = rng.normal(0, 1, (size, size))
    img = Image.fromarray(np.clip((arr*amp+base),0,255).astype(np.uint8), mode="L")
    img = img.filter(ImageFilter.GaussianBlur(radius=scale))
    return img

size = 1024

# Black anodized aluminum base color
bc = Image.new("RGB", (size, size), (28, 30, 34))
d = ImageDraw.Draw(bc)
for i in range(5000):
    x = random.randrange(size); y = random.randrange(size)
    v = random.randint(-4, 4)
    d.point((x, y), (28+v, 30+v, 34+v))
bc = bc.filter(ImageFilter.GaussianBlur(0.5))
bc.save(os.path.join(OUT, "metal_anodized_basecolor.png"))

# Metal roughness
r = noise_map(size, 1.8, 70, 14, seed=2)
r = Image.merge("RGB", (r, r, r))
r.save(os.path.join(OUT, "metal_anodized_roughness.png"))

# Metal metallic (high)
mm = Image.new("L", (size, size), 220)
mm = Image.merge("RGB", (mm, mm, mm))
mm.save(os.path.join(OUT, "metal_anodized_metallic.png"))

# Metal normal (subtle)
nm = noise_map(size, 3.0, 128, 8, seed=4)
nm2 = noise_map(size, 1.0, 128, 6, seed=5)
# combine into normal-like (just grayscale normal hint)
nimg = Image.merge("RGB", (nm, nm2, Image.new("L", (size, size), 200)))
nimg.save(os.path.join(OUT, "metal_anodized_normal.png"))

# Rubber base color (dark gray, textured grip)
rc = Image.new("RGB", (size, size), (38, 40, 42))
d = ImageDraw.Draw(rc)
for i in range(8000):
    x = random.randrange(size); y = random.randrange(size)
    v = random.randint(-5, 5)
    d.point((x, y), (38+v, 40+v, 42+v))
rc = rc.filter(ImageFilter.GaussianBlur(0.7))
rc.save(os.path.join(OUT, "rubber_basecolor.png"))

rr = noise_map(size, 1.4, 190, 22, seed=3)
rr = Image.merge("RGB", (rr, rr, rr))
rr.save(os.path.join(OUT, "rubber_roughness.png"))

rm = Image.new("L", (size, size), 0)
rm = Image.merge("RGB", (rm, rm, rm))
rm.save(os.path.join(OUT, "rubber_metallic.png"))

rn = noise_map(size, 2.0, 128, 12, seed=6)
rn = Image.merge("RGB", (rn, rn, Image.new("L", (size, size), 160)))
rn.save(os.path.join(OUT, "rubber_normal.png"))

# Polymer/plastic base color (dark charcoal)
pc = Image.new("RGB", (size, size), (26, 28, 30))
pc.save(os.path.join(OUT, "polymer_basecolor.png"))
pr = Image.new("L", (size, size), 110)
pr = Image.merge("RGB", (pr, pr, pr))
pr.save(os.path.join(OUT, "polymer_roughness.png"))
pm = Image.new("L", (size, size), 0)
pm = Image.merge("RGB", (pm, pm, pm))
pm.save(os.path.join(OUT, "polymer_metallic.png"))
pn = Image.new("L", (size, size), 128)
pn = Image.merge("RGB", (pn, pn, pn))
pn.save(os.path.join(OUT, "polymer_normal.png"))

# Stainless steel
sc = Image.new("RGB", (size, size), (195, 198, 200))
sc.save(os.path.join(OUT, "steel_basecolor.png"))
sr = noise_map(size, 1.2, 40, 10, seed=7)
sr = Image.merge("RGB", (sr, sr, sr))
sr.save(os.path.join(OUT, "steel_roughness.png"))
sm = Image.new("L", (size, size), 250)
sm = Image.merge("RGB", (sm, sm, sm))
sm.save(os.path.join(OUT, "steel_metallic.png"))
sn = Image.new("L", (size, size), 128)
sn = Image.merge("RGB", (sn, sn, sn))
sn.save(os.path.join(OUT, "steel_normal.png"))

# Glass (UV lens - slight violet tint)
gc = Image.new("RGB", (size, size), (220, 215, 235))
gc.save(os.path.join(OUT, "glass_basecolor.png"))
gr = Image.new("L", (size, size), 15)
gr = Image.merge("RGB", (gr, gr, gr))
gr.save(os.path.join(OUT, "glass_roughness.png"))
gm = Image.new("L", (size, size), 0)
gm = Image.merge("RGB", (gm, gm, gm))
gm.save(os.path.join(OUT, "glass_metallic.png"))
gn = Image.new("L", (size, size), 128)
gn = Image.merge("RGB", (gn, gn, gn))
gn.save(os.path.join(OUT, "glass_normal.png"))

# Painted label base color (light gray with text)
label = Image.new("RGB", (512, 128), (210, 212, 215))
ld = ImageDraw.Draw(label)
ld.text((12, 30), "VP-T03  UV EXAMINATION LAMP", fill=(30, 32, 34))
ld.text((12, 70), "365 nm UV-A  /  WHITE  S/N 0312-A", fill=(30, 32, 34))
label.save(os.path.join(OUT, "label_basecolor.png"))

lr = Image.new("L", (512, 128), 90)
lr = Image.merge("RGB", (lr, lr, lr))
lr.save(os.path.join(OUT, "label_roughness.png"))

lm = Image.new("L", (512, 128), 0)
lm = Image.merge("RGB", (lm, lm, lm))
lm.save(os.path.join(OUT, "label_metallic.png"))

ln = Image.new("L", (512, 128), 128)
ln = Image.merge("RGB", (ln, ln, ln))
ln.save(os.path.join(OUT, "label_normal.png"))

# Brass (fasteners)
bc2 = Image.new("RGB", (size, size), (180, 145, 70))
bc2.save(os.path.join(OUT, "brass_basecolor.png"))
br = noise_map(size, 1.0, 80, 15, seed=8)
br = Image.merge("RGB", (br, br, br))
br.save(os.path.join(OUT, "brass_roughness.png"))
bm = Image.new("L", (size, size), 230)
bm = Image.merge("RGB", (bm, bm, bm))
bm.save(os.path.join(OUT, "brass_metallic.png"))
bn = Image.new("L", (size, size), 128)
bn = Image.merge("RGB", (bn, bn, bn))
bn.save(os.path.join(OUT, "brass_normal.png"))

# LED emitter (dark)
led = Image.new("RGB", (256, 256), (10, 12, 14))
led.save(os.path.join(OUT, "led_basecolor.png"))
ledr = Image.new("L", (256, 256), 30)
ledr = Image.merge("RGB", (ledr, ledr, ledr))
ledr.save(os.path.join(OUT, "led_roughness.png"))
ledm = Image.new("L", (256, 256), 0)
ledm = Image.merge("RGB", (ledm, ledm, ledm))
ledm.save(os.path.join(OUT, "led_metallic.png"))

# Coated optic (slight blue AR coating)
coat = Image.new("RGB", (size, size), (170, 185, 210))
coat.save(os.path.join(OUT, "coated_optic_basecolor.png"))
coatr = Image.new("L", (size, size), 25)
coatr = Image.merge("RGB", (coatr, coatr, coatr))
coatr.save(os.path.join(OUT, "coated_optic_roughness.png"))
coatt = Image.new("L", (size, size), 0)
coatt = Image.merge("RGB", (coatt, coatt, coatt))
coatt.save(os.path.join(OUT, "coated_optic_metallic.png"))

# Coated optic normal
con = Image.new("L", (size, size), 128)
con = Image.merge("RGB", (con, con, con))
con.save(os.path.join(OUT, "coated_optic_normal.png"))

# LED normal
ln2 = Image.new("L", (256, 256), 128)
ln2 = Image.merge("RGB", (ln2, ln2, ln2))
ln2.save(os.path.join(OUT, "led_normal.png"))

print("Generated textures in", OUT)
