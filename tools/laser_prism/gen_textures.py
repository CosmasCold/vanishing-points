import os, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.dirname(os.path.abspath(__file__)) + "/textures"
os.makedirs(OUT, exist_ok=True)

def noise_map(size, scale, base, amp, seed=1):
    rng = np.random.default_rng(seed)
    arr = rng.normal(0, 1, (size, size))
    # smooth by repeated box filter via PIL
    img = Image.fromarray(np.clip((arr*amp+base),0,255).astype(np.uint8), mode="L")
    img = img.filter(ImageFilter.GaussianBlur(radius=scale))
    return img

# Metal anodized base color (cool gray)
size=1024
bc = Image.new("RGB",(size,size),(150,155,160))
d = ImageDraw.Draw(bc)
for i in range(4000):
    x=random.randrange(size); y=random.randrange(size)
    v=random.randint(-8,8)
    d.point((x,y),(150+v,155+v,160+v))
bc = bc.filter(ImageFilter.GaussianBlur(0.6))
bc.save(os.path.join(OUT,"metal_anodized_basecolor.png"))

# Metal roughness
r = noise_map(size, 2.0, 95, 18, seed=2)
r = Image.merge("RGB",(r,r,r))
r.save(os.path.join(OUT,"metal_anodized_roughness.png"))

# Rubber base color (dark gray)
rc = Image.new("RGB",(size,size),(42,44,46))
d = ImageDraw.Draw(rc)
for i in range(6000):
    x=random.randrange(size); y=random.randrange(size)
    v=random.randint(-6,6)
    d.point((x,y),(42+v,44+v,46+v))
rc = rc.filter(ImageFilter.GaussianBlur(0.8))
rc.save(os.path.join(OUT,"rubber_basecolor.png"))

rr = noise_map(size, 1.5, 180, 25, seed=3)
rr = Image.merge("RGB",(rr,rr,rr))
rr.save(os.path.join(OUT,"rubber_roughness.png"))

# Polymer/plastic base color (dark charcoal)
pc = Image.new("RGB",(size,size),(30,32,34))
pc.save(os.path.join(OUT,"polymer_basecolor.png"))
pr = Image.new("L",(size,size),120)
pr = Image.merge("RGB",(pr,pr,pr))
pr.save(os.path.join(OUT,"polymer_roughness.png"))

# Glass base color (near clear with slight tint)
gc = Image.new("RGB",(size,size),(230,235,240))
gc.save(os.path.join(OUT,"glass_basecolor.png"))

# Painted label/serial texture (simple)
label = Image.new("RGB",(512,128),(200,200,200))
ld = ImageDraw.Draw(label)
ld.text((10,40),"VP-T02  S/N 0417-A", fill=(30,30,30))
label.save(os.path.join(OUT,"label_basecolor.png"))

print("textures generated")
