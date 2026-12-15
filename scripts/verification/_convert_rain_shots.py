from PIL import Image, ImageStat
import os, glob

src = 'artifacts/captures/verification/case15-screen-tablet-rain'
outdir = os.path.join(os.environ['TEMP'], 'vp2', 'rain-check')
os.makedirs(outdir, exist_ok=True)
for name in glob.glob(src + '/*.png'):
    im = Image.open(name).convert('RGB')
    im.thumbnail((960, 540))
    im.save(os.path.join(outdir, os.path.basename(name).replace('.png', '.jpg')), quality=84)

def crop(name, box, scale, out):
    im = Image.open(os.path.join(src, name)).convert('RGB')
    c = im.crop(box)
    if scale != 1:
        c = c.resize((int(c.width * scale), int(c.height * scale)), Image.LANCZOS)
    c.save(os.path.join(outdir, out), quality=88)

# Close-ups from the 1280x720 captures
crop('05-st-kilda-tablet-raised.png', (300, 190, 720, 470), 1.7, 'closeup-display-stkilda.jpg')
crop('04-st-elmo-tablet-raised.png', (300, 190, 720, 470), 1.7, 'closeup-display-stelmo.jpg')
crop('05-st-kilda-tablet-raised.png', (195, 60, 540, 250), 2.0, 'closeup-bezel-stkilda.jpg')
crop('05-st-kilda-tablet-raised.png', (820, 60, 1110, 300), 2.0, 'closeup-casing-right-stkilda.jpg')

# Display area mean luminance: old tablet screenshot vs new St Kilda tablet.
def mean_luma(path, box):
    im = Image.open(path).convert('RGB').crop(box)
    s = ImageStat.Stat(im).mean
    return round(0.2126 * s[0] + 0.7152 * s[1] + 0.0722 * s[2], 2), [round(v, 1) for v in s]

old = 'artifacts/captures/verification/case15-p2_2b/11b-tablet-droplets.png'
new = os.path.join(src, '05-st-kilda-tablet-raised.png')
print('old display luma', mean_luma(old, (320, 200, 900, 470)))
print('new display luma', mean_luma(new, (320, 200, 900, 470)))
print('new casing luma', mean_luma(new, (220, 80, 1040, 150)))
print('old casing luma', mean_luma(old, (220, 80, 1040, 150)))
print('outdir', outdir)
