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

def save_rgb(name, img):
    img.save(os.path.join(OUT, name))

def make_set(prefix, base_color, rough_base, rough_amp, metal_val, size=2048, normal_strength=8, seed=1):
    # base color with subtle grain
    bc = Image.new("RGB", (size, size), base_color)
    d = ImageDraw.Draw(bc)
    for i in range(size*size//200):
        x = random.randrange(size); y = random.randrange(size)
        v = random.randint(-3, 3)
        d.point((x, y), (base_color[0]+v, base_color[1]+v, base_color[2]+v))
    bc = bc.filter(ImageFilter.GaussianBlur(0.6))
    save_rgb(f"{prefix}_basecolor.png", bc)

    r = noise_map(size, 1.6, rough_base, rough_amp, seed=seed)
    r = Image.merge("RGB", (r, r, r))
    save_rgb(f"{prefix}_roughness.png", r)

    mm = Image.new("L", (size, size), metal_val)
    mm = Image.merge("RGB", (mm, mm, mm))
    save_rgb(f"{prefix}_metallic.png", mm)

    nm = noise_map(size, 2.5, 128, normal_strength, seed=seed+1)
    nm2 = noise_map(size, 1.0, 128, normal_strength//2+2, seed=seed+2)
    nimg = Image.merge("RGB", (nm, nm2, Image.new("L", (size, size), 200)))
    save_rgb(f"{prefix}_normal.png", nimg)

S = 2048

# 1. Anodized graphite housing (dark)
make_set("housing", (26, 28, 32), 72, 12, 215, size=S, seed=1)

# 2. Front panel satin metal (slightly lighter graphite)
make_set("frontpanel", (40, 42, 46), 48, 8, 200, size=S, seed=2)

# 3. Rubber bumper / feet
make_set("rubber", (32, 33, 35), 185, 20, 0, size=S, seed=3)

# 4. Engineering polymer (knobs/buttons)
make_set("polymer", (24, 26, 28), 115, 10, 0, size=S, seed=4)

# 5. Stainless steel (connectors, fasteners)
make_set("steel", (198, 200, 202), 38, 8, 245, size=1024, seed=5)

# 6. Brass (terminals, collars)
make_set("brass", (182, 148, 72), 78, 12, 232, size=1024, seed=6)

# 7. Optical glass (display window)
gc = Image.new("RGB", (1024,1024), (215, 218, 225))
gc.save(os.path.join(OUT, "glass_basecolor.png"))
gr = Image.new("L", (1024,1024), 12)
gr = Image.merge("RGB", (gr,gr,gr)); gr.save(os.path.join(OUT,"glass_roughness.png"))
gm = Image.new("L", (1024,1024), 0); gm = Image.merge("RGB",(gm,gm,gm)); gm.save(os.path.join(OUT,"glass_metallic.png"))
gn = Image.new("L", (1024,1024), 128); gn = Image.merge("RGB",(gn,gn,gn)); gn.save(os.path.join(OUT,"glass_normal.png"))

# 8. Label plate (light gray with printed text)
label_size = (1024, 256)
lbl = Image.new("RGB", label_size, (205, 207, 210))
d = ImageDraw.Draw(lbl)
d.text((24, 40), "VP-T04  SIGNAL TIMING CALIBRATOR", fill=(30,32,34))
d.text((24, 90), "PROFESSIONAL SIGNAL & RELAY TIMING INSTRUMENT", fill=(30,32,34))
d.text((24, 140), "S/N 0427-B   REV 3.1   100-240 VAC  50/60 Hz", fill=(30,32,34))
d.text((24, 190), "WARNING: HIGH VOLTAGE TERMINALS - DISCONNECT BEFORE SERVICE", fill=(120,30,30))
lbl.save(os.path.join(OUT, "label_basecolor.png"))
lr = Image.new("L", label_size, 85); Image.merge("RGB",(lr,lr,lr)).save(os.path.join(OUT,"label_roughness.png"))
lm = Image.new("L", label_size, 0); Image.merge("RGB",(lm,lm,lm)).save(os.path.join(OUT,"label_metallic.png"))
ln = Image.new("L", label_size, 128); Image.merge("RGB",(ln,ln,ln)).save(os.path.join(OUT,"label_normal.png"))

# 9. LED dark
led = Image.new("RGB", (256,256), (8,10,12)); led.save(os.path.join(OUT,"led_basecolor.png"))
ledr = Image.new("L",(256,256), 35); Image.merge("RGB",(ledr,ledr,ledr)).save(os.path.join(OUT,"led_roughness.png"))
ledm = Image.new("L",(256,256),0); Image.merge("RGB",(ledm,ledm,ledm)).save(os.path.join(OUT,"led_metallic.png"))
ledn = Image.new("L",(256,256),128); Image.merge("RGB",(ledn,ledn,ledn)).save(os.path.join(OUT,"led_normal.png"))

# 10. Cable jacket (dark gray flexible)
make_set("cable", (44, 46, 48), 150, 18, 0, size=1024, seed=7)

# 11. PCB (green)
pcb = Image.new("RGB",(1024,1024),(28,60,40)); pcb.save(os.path.join(OUT,"pcb_basecolor.png"))
pcbr = Image.new("L",(1024,1024),95); Image.merge("RGB",(pcbr,pcbr,pcbr)).save(os.path.join(OUT,"pcb_roughness.png"))
pcbm = Image.new("L",(1024,1024),0); Image.merge("RGB",(pcbm,pcbm,pcbm)).save(os.path.join(OUT,"pcb_metallic.png"))
pcbn = Image.new("L",(1024,1024),128); Image.merge("RGB",(pcbn,pcbn,pcbn)).save(os.path.join(OUT,"pcb_normal.png"))

# 12. Display screen texture (LCD interface)
disp_w, disp_h = 1024, 512
disp = Image.new("RGB", (disp_w, disp_h), (10, 16, 24))
dd = ImageDraw.Draw(disp)
# header
dd.rectangle([0,0,disp_w,40], fill=(18,26,38))
dd.text((16,10), "VP-T04  SIGNAL TIMING CALIBRATOR   CH-A   MODE: MEASURE", fill=(120,200,220))
# measured interval
dd.text((16, 60), "MEASURED INTERVAL", fill=(150,170,185))
dd.text((16, 95), "24.837 ms", fill=(80,220,180))
# reference
dd.text((16, 170), "REFERENCE INTERVAL", fill=(150,170,185))
dd.text((16, 205), "25.000 ms", fill=(200,200,210))
# deviation
dd.text((16, 280), "DEVIATION", fill=(150,170,185))
dd.text((16, 315), "-0.163 ms  (-0.65 %)", fill=(220,120,120))
# status
dd.rectangle([0, disp_h-40, disp_w, disp_h], fill=(18,26,38))
dd.text((16, disp_h-30), "STATUS: STABLE   LOCK: YES   TEST: IDLE", fill=(120,220,160))
# pulse waveform
for i in range(200):
    x = 520 + i*2
    y = 120 if (i//20)%2==0 else 260
    dd.line([(x,y),(x+2,y)], fill=(80,200,220), width=2)
disp.save(os.path.join(OUT, "display_basecolor.png"))
# display roughness/metallic/normal dummy
Image.new("L",(disp_w,disp_h), 8).convert("RGB").save(os.path.join(OUT,"display_roughness.png"))
Image.new("L",(disp_w,disp_h), 0).convert("RGB").save(os.path.join(OUT,"display_metallic.png"))
Image.new("L",(disp_w,disp_h), 128).convert("RGB").save(os.path.join(OUT,"display_normal.png"))

print("Generated textures in", OUT)
