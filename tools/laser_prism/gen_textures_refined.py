import os, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

BASE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(BASE, "textures")
os.makedirs(OUT, exist_ok=True)

def save_rgb(arr, name):
    arr = np.clip(arr, 0, 255).astype(np.uint8)
    Image.fromarray(arr, mode="RGB").save(os.path.join(OUT, name))

def save_gray(arr, name):
    arr = np.clip(arr, 0, 255).astype(np.uint8)
    Image.fromarray(arr, mode="L").save(os.path.join(OUT, name))

def smooth(a, r):
    img = Image.fromarray(a.astype(np.uint8))
    return np.asarray(img.filter(ImageFilter.GaussianBlur(radius=r)), dtype=np.float32)

def perlin_noise(size, scale, seed=0):
    rng = np.random.default_rng(seed)
    # multi-octave value noise
    acc = np.zeros((size, size), dtype=np.float32)
    amp = 1.0
    freq = 1.0
    for _ in range(5):
        g = rng.normal(0, 1, (max(2, int(size/scale*freq)), max(2, int(size/scale*freq))))
        img = Image.fromarray(np.clip((g+1)*127.5,0,255).astype(np.uint8))
        img = img.resize((size, size), Image.BILINEAR)
        acc += np.asarray(img, dtype=np.float32)/255.0 * amp
        amp *= 0.5
        freq *= 2.0
    acc = (acc - acc.min())/(acc.max()-acc.min()+1e-6)
    return acc

def normal_from_height(h, strength=4.0):
    # h 0..1
    h = h.astype(np.float32)
    dx = np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)
    dy = np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)
    nx = -dx * strength
    ny = -dy * strength
    nz = np.ones_like(h)
    n = np.stack([nx, ny, nz], axis=-1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-6
    n = (n*0.5+0.5)*255
    return n.astype(np.uint8)

def ao_from_height(h):
    # darker in valleys
    h = h.astype(np.float32)
    ao = 0.6 + 0.4*(h - h.min())/(h.max()-h.min()+1e-6)
    return (ao*255).astype(np.uint8)

# Material presets: name, base color rgb, roughness range, metallic, height scale
presets = {
 "metal_anodized": ((150,158,165), (0.18,0.35), 1.0, 0.06),
 "metal_painted": ((52,58,62), (0.35,0.55), 0.0, 0.04),
 "rubber": ((34,36,38), (0.75,0.92), 0.0, 0.05),
 "polymer": ((24,26,28), (0.45,0.65), 0.0, 0.03),
 "brass": ((185,150,70), (0.22,0.38), 1.0, 0.05),
 "glass": ((225,232,240), (0.02,0.08), 0.0, 0.01),
 "coated_optic": ((70,90,130), (0.05,0.15), 0.0, 0.02),
}

size = 1024
for name,(color,rrange,met,h) in presets.items():
    height = perlin_noise(size, 40 if 'metal' in name else 24, seed=hash(name)%999)
    # brushed grain for metal
    if 'metal' in name or name=='brass':
        grain = np.random.default_rng(7).normal(0,1,(size,size))
        grain = smooth(grain, 0.0 if False else 0.3)
        # directional brush
        brush = np.tile(np.sin(np.linspace(0, 40*np.pi, size)), (size,1))
        brush = (brush+1)*0.5
        height = 0.7*height + 0.3*brush
    base = np.zeros((size,size,3), dtype=np.float32)
    for c in range(3):
        n = perlin_noise(size, 12, seed=hash(name+str(c))%1000)
        base[:,:,c] = color[c] + (n-0.5)*18
    # darkening in valleys
    base = base * (0.85 + 0.15*height[:,:,None])
    rough = rrange[0] + (rrange[1]-rrange[0])*(1-height)
    # add fine variation
    rv = perlin_noise(size, 8, seed=hash(name+'r')%1000)
    rough = rough*0.85 + rv*0.15*0.1
    rough = np.clip(rough, 0, 1)
    metal = np.full((size,size), met, dtype=np.float32)
    # normal
    nrm = normal_from_height(height, strength=3.0 if 'metal' in name else 2.0)
    ao = ao_from_height(height)
    save_rgb(base, f"{name}_basecolor.png")
    save_gray((rough*255), f"{name}_roughness.png")
    save_gray((metal*255), f"{name}_metallic.png")
    save_rgb(nrm, f"{name}_normal.png")
    save_gray(ao, f"{name}_ao.png")

# label texture
label = Image.new("RGB",(512,256),(210,210,205))
ld = ImageDraw.Draw(label)
ld.text((12,20),"VANISHING POINTS", fill=(30,30,30))
ld.text((12,60),"T-02 LASER PRISM", fill=(30,30,30))
ld.text((12,100),"S/N 0417-A", fill=(30,30,30))
ld.text((12,140),"CALIBRATED", fill=(30,30,30))
label.save(os.path.join(OUT,"label_basecolor.png"))
# label normal/roughness simple
Image.new("L",(512,256),180).save(os.path.join(OUT,"label_roughness.png"))
Image.new("RGB",(512,256),(128,128,255)).save(os.path.join(OUT,"label_normal.png"))

print("refined textures generated")
