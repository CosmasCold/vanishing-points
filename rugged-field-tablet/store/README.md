# Marketplace publication kits

**FIELD / 01 — Rugged Field Tablet** · Vanishing Tools (Gabriel Freitas Dentler) ·
version 1.0.0 · support coldcosmas@gmail.com

Three self-contained folders. Each one holds the customer package(s), the images that
platform wants, the video, the copy-paste listing text and checksums — everything needed
to fill the publishing form, and nothing else.

```
store/
├─ fab/
│   ├─ LISTING.md                      two listings, form fields, Fab licence rules
│   ├─ FIELD-01-…-Model-1.0.0.zip
│   ├─ FIELD-01-…-Godot-1.0.0.zip
│   ├─ images/   cover, thumbnail, gallery 01–07
│   ├─ video/    rugged_field_tablet_demo.mp4
│   └─ CHECKSUMS.txt
├─ itch/
│   ├─ LISTING.md                      two pages, tags, page settings
│   ├─ FIELD-01-…-Model-1.0.0.zip
│   ├─ FIELD-01-…-Godot-1.0.0.zip
│   ├─ images/   cover 630×500 + 5 screenshots
│   ├─ video/
│   └─ CHECKSUMS.txt
└─ cgtrader/
    ├─ LISTING.md                      model listing, form fields, CGTrader licence rules
    ├─ FIELD-01-…-Model-1.0.0.zip
    ├─ FIELD-01-…-Godot-1.0.0.zip
    ├─ images/   cover 1200×900, square 2048, gallery 01–07
    ├─ video/
    └─ CHECKSUMS.txt
```

Rebuild the folders after any change to the packages, the images or the video:

```bash
py -3 tools/package.py        # archives + staging
py -3 tools/publish_kit.py    # folders, copies, SHA-256
py -3 tools/make_store_images.py   # only if a render changed
```

**Nothing here has been uploaded.** `store/` is excluded from every customer package by
`tools/package.py`.

## Prices

| Edition | Price | Package |
|---|---|---|
| Model Edition | USD $14.99 | `FIELD-01-Rugged-Field-Tablet-Model-1.0.0.zip` |
| Interactive Godot Edition | USD $29.99 | `FIELD-01-Rugged-Field-Tablet-Godot-1.0.0.zip` |

## Licensing, per platform

The three marketplaces do not all accept a custom end-user licence, so the kit does not
pretend they do:

| Platform | Operative licence | What to do |
|---|---|---|
| **Fab** | Fab End User Licence Agreement | Select **Standard** (Personal tier). Fab states that content is licensed only under the Fab EULA and that custom licences inside the files do not supersede it. |
| **itch.io** | The page's own terms | The included `LICENSE.md` can be the operative licence; link it in the description. |
| **CGTrader** | The CGTrader licence selected on the listing | Select **Royalty Free**. Do not substitute a custom licence. |

`LICENSE.md` inside the ZIP is written for direct sales and states in section 7 that a
marketplace's terms prevail where they differ. It is never a way to add restrictions on
top of a platform EULA.

## Image inventory

| File | Size | Weight | Used for |
|---|---|---|---|
| `fab_cover_1920x1080.jpg` | 1920 × 1080 | 0.16 MB | Fab cover / header |
| `fab_thumb_1000x1000.jpg` | 1000 × 1000 | 0.08 MB | Square thumbnail |
| `fab_gallery_01_hero.jpg` | 1920 × 1080 | 0.15 MB | Gallery 1 |
| `fab_gallery_02_front.jpg` | 1920 × 1080 | 0.15 MB | Gallery 2 |
| `fab_gallery_03_back.jpg` | 1920 × 1080 | 0.10 MB | Gallery 3 |
| `fab_gallery_04_detail.jpg` | 1920 × 1080 | 0.12 MB | Gallery 4 |
| `fab_gallery_05_variants.jpg` | 1920 × 1080 | 0.26 MB | Gallery 5 — four colourways |
| `fab_gallery_06_screen.jpg` | 1920 × 1080 | 0.14 MB | Gallery 6 — display and glass |
| `fab_gallery_07_screen_map.jpg` | 1920 × 1080 | 0.16 MB | Gallery 7 — the map application |
| `itch_cover_630x500.png` | 630 × 500 | 0.20 MB | itch.io cover (315:250) |
| `cgtrader_cover_1200x900.jpg` | 1200 × 900 | 0.09 MB | CGTrader cover |
| `cgtrader_square_2048.jpg` | 2048 × 2048 | 0.23 MB | CGTrader square upload |

Platform limits, all met: Fab needs ≥1920 × 1080, JPEG/PNG, <3 MB per image and <25 MB
for the whole gallery (this gallery is ≈1.1 MB); itch.io needs a 630 × 500 cover; CGTrader
wants at least 1200 × 900.

## Video

`rugged_field_tablet_demo.mp4` — 1920 × 1080, 60 fps, 22 s, H.264, 6.3 MB. Fab accepts
1920 × 1080 MP4 up to 300 MB; itch.io and CGTrader both accept it as is.

It shows, in order: the device opening, map panning and zooming by touch, documents,
equipment status, messages, hardware navigation buttons, hardware power off and on, all
four housing colourways, and an orbit to the rear. Every input in the film goes through
the real presenter and device input paths — it is a screen recording of the shipped
project driven by `godot_tools/record_video.gd`, not a composited animation.

## AI disclosure

Every platform asks. The accurate answer for both editions:

> Code, documentation and marketplace copy were developed with AI assistance. The 3D
> geometry is procedurally generated and fully parametric. The textures derive from a
> public-domain (CC0) photographic scan and mathematical noise. No generative image,
> texture or 3D model was used.

Detail: `docs/AI_DISCLOSURE.md` inside each package.

## Compatibility claims

Verified: **Godot 4.7.2** (engine, all three harnesses, clean import) and **Blender 5.3**
(GLB/FBX round-trip, renders). **GLB** is glTF 2.0 binary and **FBX** is 7.4 binary, both
re-imported and checked. **Unity and Unreal Engine were never tested** — no listing claims
them, and none should.

## What is deliberately not claimed

- Unity or Unreal Engine compatibility.
- Godot versions other than 4.7.2, or Blender versions other than 5.3.
- Performance on hardware other than the build machine (RTX 4050 laptop).
- Behaviour on real touch hardware (input was tested with synthetic pointer events).
- Audio, collision, rigging or baked animation, none of which exist in the package.

## Before you press publish

- [ ] `py -3 tools/verify_package.py --godot "…" --blender "…"` prints `ZIP_VERIFY PASS`.
- [ ] `CHECKSUMS.txt` in each folder matches `dist/SHA256SUMS.txt`.
- [ ] Publisher identity, tax and payout details completed on each platform (manual —
      see `RELEASE_READY.md`).
- [ ] Gallery order read through once on the live preview.
- [ ] No Unity or Unreal claim anywhere in the listing text.
- [ ] Support mailbox `coldcosmas@gmail.com` actually monitored.
