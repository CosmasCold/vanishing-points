"""
Builds the marketplace image set from the Cycles renders in renders/.

    py -3 tools/make_store_images.py

Writes store/images/: a 16:9 cover, a square thumbnail, seven 1920x1080 gallery
images (including a four-colourway sheet and an application screen), an itch.io cover at
its 315:250 ratio and two CGTrader sizes.

Text is rasterised from an installed system font. No font file is copied or
distributed; the output is pixels, which is how every store image is made.
"""

from __future__ import annotations

import os
import sys

from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
RENDERS = os.path.join(ROOT, "renders")
OUT = os.path.join(ROOT, "store", "images")

BG_TOP = (14, 19, 23)
BG_BOTTOM = (5, 7, 9)
INK = (236, 240, 238)
MUTED = (150, 168, 172)
ACCENT = (122, 214, 222)

FONT_CANDIDATES = [
    r"C:\Windows\Fonts\segoeuib.ttf",
    r"C:\Windows\Fonts\segoeui.ttf",
    r"C:\Windows\Fonts\arialbd.ttf",
    r"C:\Windows\Fonts\arial.ttf",
    "/System/Library/Fonts/Helvetica.ttc",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
]


def font(size: int) -> ImageFont.FreeTypeFont | None:
    for path in FONT_CANDIDATES:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size)
            except OSError:
                continue
    return None


def load(name: str) -> Image.Image:
    return Image.open(os.path.join(RENDERS, name)).convert("RGB")


def fit_cover(im: Image.Image, size: tuple[int, int]) -> Image.Image:
    tw, th = size
    scale = max(tw / im.width, th / im.height)
    resized = im.resize((max(tw, int(im.width * scale + 0.5)),
                         max(th, int(im.height * scale + 0.5))), Image.LANCZOS)
    left = (resized.width - tw) // 2
    top = (resized.height - th) // 2
    return resized.crop((left, top, left + tw, top + th))


def fit_contain(im: Image.Image, size: tuple[int, int]) -> Image.Image:
    tw, th = size
    scale = min(tw / im.width, th / im.height)
    return im.resize((int(im.width * scale), int(im.height * scale)), Image.LANCZOS)


def gradient(size: tuple[int, int]) -> Image.Image:
    w, h = size
    strip = Image.new("RGB", (1, h))
    for y in range(h):
        t = y / max(1, h - 1)
        strip.putpixel((0, y), tuple(int(a + (b - a) * t) for a, b in zip(BG_TOP, BG_BOTTOM)))
    return strip.resize((w, h), Image.BILINEAR)


def soft_plate(im: Image.Image, size: tuple[int, int]) -> Image.Image:
    """Letterbox onto a blurred, darkened copy so the source aspect never shows."""
    bg = fit_cover(im, size).filter(ImageFilter.GaussianBlur(48))
    bg = Image.eval(bg, lambda v: int(v * 0.32))
    fg = fit_contain(im, size)
    out = bg.copy()
    out.paste(fg, ((size[0] - fg.width) // 2, (size[1] - fg.height) // 2))
    return out


def bottom_aligned(im: Image.Image, size: tuple[int, int]) -> Image.Image:
    """Whole model in frame, sitting on the bottom edge.

    The hero render's background fades to near-black at the top and to a light
    studio sweep at the bottom, so a centred letterbox shows a hard seam under the
    device. Anchoring the render to the bottom edge and leaving the gap above — where
    the background is already almost black — keeps the source intact on all four
    sides with no visible join.
    """
    w, h = size
    fg = fit_contain(im, size)
    band = h - fg.height
    canvas = Image.new("RGB", size, BG_TOP)
    if band > 0:
        # Stretch the render's own top few rows up into the band. That keeps the
        # horizontal variation and matches the join exactly, so the fill reads as
        # more of the same background instead of a dark letterbox stripe.
        strip = fg.crop((0, 0, fg.width, 4)).resize((w, band), Image.BILINEAR)
        canvas.paste(strip, (0, 0))
    canvas.paste(fg, ((w - fg.width) // 2, band))
    return canvas


def top_scrim(im: Image.Image, height: int) -> Image.Image:
    """Darken the top edge so a wordmark stays legible over any render."""
    w, h = im.size
    scrim = Image.new("L", (1, h), 0)
    for y in range(h):
        v = max(0.0, 1.0 - y / height) ** 1.6
        scrim.putpixel((0, y), int(190 * v))
    im = im.copy()
    im.paste(Image.new("RGB", (w, h), (4, 6, 8)), (0, 0), scrim.resize((w, h)))
    return im


def bottom_scrim(im: Image.Image, height: int) -> Image.Image:
    w, h = im.size
    scrim = Image.new("L", (1, h), 0)
    for y in range(h):
        v = max(0.0, (y - (h - height)) / height) ** 1.4 if y > h - height else 0.0
        scrim.putpixel((0, y), int(210 * v))
    im = im.copy()
    im.paste(Image.new("RGB", (w, h), (4, 6, 8)), (0, 0), scrim.resize((w, h)))
    return im


def spaced(draw: ImageDraw.ImageDraw, xy: tuple[int, int], text: str,
           face, fill, spacing: int) -> int:
    x, y = xy
    for ch in text:
        draw.text((x, y), ch, font=face, fill=fill)
        x += draw.textlength(ch, font=face) + spacing
    return x


def spaced_width(draw: ImageDraw.ImageDraw, text: str, face, spacing: int) -> int:
    return int(sum(draw.textlength(ch, font=face) for ch in text) + spacing * (len(text) - 1))


def wordmark(im: Image.Image, title: str, subtitle: str, scale: float = 1.0,
             origin: tuple[int, int] = (96, 92)) -> Image.Image:
    draw = ImageDraw.Draw(im)
    title_size = int(78 * scale)
    sub_size = int(23 * scale)
    title_face = font(title_size) or font(title_size * 2)
    sub_face = font(sub_size)
    x, y = origin
    if not title_face or not sub_face:
        return im
    tracking = max(2, int(9 * scale))
    # Accent rule above the wordmark.
    draw.rectangle([x, y - int(26 * scale), x + int(64 * scale), y - int(24 * scale)],
                   fill=ACCENT)
    spaced(draw, (x, y), title, title_face, INK, tracking)
    sub_tracking = max(1, int(5 * scale))
    spaced(draw, (x, y + int(title_size * 1.28)), subtitle, sub_face, MUTED, sub_tracking)
    return im


def save(im: Image.Image, name: str, quality: int = 90) -> None:
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, name)
    if name.lower().endswith(".png"):
        im.save(path, optimize=True)
    else:
        im.save(path, quality=quality, optimize=True, progressive=True)
    print(f"  {name:34s} {im.size[0]}x{im.size[1]}  {os.path.getsize(path) / 1024:6.0f} KB")


def cover(size: tuple[int, int], title: str, subtitle: str) -> Image.Image:
    # 16:9 takes a straight crop; anything squarer would cut the device's ends, so
    # it gets the blurred-fill plate and the whole model stays in frame.
    image = load("product_hero.png")
    aspect = size[0] / size[1]
    base = fit_cover(image, size) if abs(aspect - 16 / 9) < 0.05 else soft_plate(image, size)
    base = top_scrim(base, int(size[1] * 0.55))
    return wordmark(base, title, subtitle, scale=size[0] / 1920.0)


def gallery(name: str, src: str) -> None:
    save(fit_cover(load(src), (1920, 1080)), name)


def variants_sheet() -> None:
    names = ["Graphite", "Olive", "DesertTan", "IndustrialOrange"]
    canvas = gradient((1920, 1080))
    cell = (930, 510)
    for i, name in enumerate(names):
        tile = fit_cover(load(f"variant_{name.lower()}.png"), cell)
        x = 20 + (i % 2) * (cell[0] + 20)
        y = 20 + (i // 2) * (cell[1] + 20)
        canvas.paste(tile, (x, y))
    save(canvas, "fab_gallery_05_variants.jpg")


def main() -> int:
    for required in ("product_hero.png", "product_front.png"):
        if not os.path.exists(os.path.join(RENDERS, required)):
            print(f"missing renders/{required}")
            return 1

    print("store images")
    save(cover((1920, 1080), "RUGGED FIELD TABLET",
               "INDUSTRIAL SURVEY DEVICE  ·  4 COLOURWAYS  ·  3 LODS"), "fab_cover_1920x1080.jpg")

    square = bottom_aligned(load("product_hero.png"), (1000, 1000))
    square = wordmark(square, "RUGGED FIELD TABLET", "INDUSTRIAL SURVEY DEVICE",
                      scale=0.52, origin=(56, 74))
    save(square, "fab_thumb_1000x1000.jpg")

    gallery("fab_gallery_01_hero.jpg", "product_hero.png")
    gallery("fab_gallery_02_front.jpg", "product_front.png")
    gallery("fab_gallery_03_back.jpg", "product_back.png")
    gallery("fab_gallery_04_detail.jpg", "product_detail_hardware.png")
    variants_sheet()
    gallery("fab_gallery_06_screen.jpg", "product_screen_closeup.png")
    gallery("fab_gallery_07_screen_map.jpg", "screen_map.png")

    save(cover((630, 500), "RUGGED FIELD TABLET", "GODOT 4 · INTERACTIVE"), "itch_cover_630x500.png")
    save(cover((1200, 900), "RUGGED FIELD TABLET", "3D MODEL  ·  PBR  ·  3 LODS"),
         "cgtrader_cover_1200x900.jpg")

    big = bottom_aligned(load("product_hero.png"), (2048, 2048))
    big = wordmark(big, "RUGGED FIELD TABLET", "INDUSTRIAL SURVEY DEVICE",
                   scale=1.02, origin=(112, 158))
    save(big, "cgtrader_square_2048.jpg")

    print("STORE_IMAGES_DONE")
    return 0


if __name__ == "__main__":
    sys.exit(main())
