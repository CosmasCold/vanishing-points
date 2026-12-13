# RELEASE READY — FIELD / 01 Rugged Field Tablet 1.0.0

**Publisher:** Vanishing Tools — Gabriel Freitas Dentler (sole individual publisher, not
an incorporated company) · Amazonas, Brazil
**Support:** coldcosmas@gmail.com
**Copyright:** © 2026 Gabriel Freitas Dentler, publishing as Vanishing Tools
**Status:** prepared, verified, **not published and not uploaded**.

---

## 1. Customer packages

| Edition | Path | Size | SHA-256 |
|---|---|---|---|
| Model Edition | `dist/FIELD-01-Rugged-Field-Tablet-Model-1.0.0.zip` | 46.9 MB (54 files) | `5fda1974c7afca0d293928765bf4303380788fd0a71c04cabd7dc6b3447e604d` |
| Interactive Godot Edition | `dist/FIELD-01-Rugged-Field-Tablet-Godot-1.0.0.zip` | 47.0 MB (135 files) | `ec9b2a01b7e18b59d027b7a549b1e1bbe0b40bc8a0ee91a1add22c695ade1e36` |

Machine-readable copy: `dist/SHA256SUMS.txt` (identically reproduced as `CHECKSUMS.txt`
in each marketplace folder).

Both archives hold a single top-level folder named after the file. Both are built from
clean staging directories by `tools/package.py` — an archive can only contain what was
staged — and contain no `.exe`, `.dll`, `.so`, `.pyc`, editor cache, frame sequence,
`_vendor` directory or 2K source scan.

## 2. Marketplace publication folders

| Platform | Folder | Contents |
|---|---|---|
| Fab | `store/fab/` | both ZIPs, `LISTING.md`, `images/` (cover, square thumb, gallery 01–07), `video/`, `CHECKSUMS.txt` |
| itch.io | `store/itch/` | both ZIPs, `LISTING.md`, `images/` (630×500 cover + 5 screenshots), `video/`, `CHECKSUMS.txt` |
| CGTrader | `store/cgtrader/` | both ZIPs, `LISTING.md`, `images/` (1200×900 cover, 2048² square, gallery 01–07), `video/`, `CHECKSUMS.txt` |

Rebuild anytime with `py -3 tools/package.py && py -3 tools/publish_kit.py`.

### Exact files to upload

**Fab**
- Listing A (Model, $14.99 Standard / Personal): `FIELD-01-Rugged-Field-Tablet-Model-1.0.0.zip`,
  `images/fab_cover_1920x1080.jpg`, `images/fab_gallery_01..07_*.jpg` in order,
  `video/rugged_field_tablet_demo.mp4`.
- Listing B (Godot, $29.99 Standard / Personal): the Godot ZIP with the same media set,
  `06_screen` first if the UI should lead.

**itch.io**
- `FIELD-01-Rugged-Field-Tablet-Godot-1.0.0.zip` ($29.99, primary page),
  `FIELD-01-Rugged-Field-Tablet-Model-1.0.0.zip` ($14.99, second download or page),
  `images/itch_cover_630x500.png`, the five screenshots, the embedded video.

**CGTrader**
- `FIELD-01-Rugged-Field-Tablet-Model-1.0.0.zip` ($14.99, Royalty Free),
  `images/cgtrader_cover_1200x900.jpg` as cover, `images/cgtrader_square_2048.jpg`,
  gallery 01–07, optional preview video. The Godot ZIP only if you list that edition there.

Media compliance: every gallery image is 1920 × 1080, ≤0.26 MB (≈1.1 MB for the whole
Fab gallery, against a 25 MB cap); the video is 1920 × 1080 H.264 MP4, 22 s, 6.3 MB
against Fab's 300 MB cap; the itch cover is exactly 630 × 500; the CGTrader cover is
1200 × 900 plus a 2048² square.

## 3. Verified compatibility

| | Verified | Notes |
|---|---|---|
| Godot | **4.7.2** | clean import, 40 asset checks, 6 world-touch checks, lifecycle suite all pass from a fresh extraction |
| Blender | **5.3** | GLB ×3 + FBX 7.4 re-import: counts, hierarchy, bounds, material count, no leftover branding |
| GLB | glTF 2.0 binary | self-contained, Y-up, metres, **330.0 × 226.5 × 43.5 mm** measured from all three LODs |
| FBX | 7.4 binary (7400) | LOD0 only, embedded textures, self-contained; above CGTrader's 7100 minimum |
| Unity | **not tested** | standard formats, no claim made |
| Unreal Engine | **not tested** | standard formats, no claim made |

No other Godot or Blender version was tested.

## 4. Final verification

`py -3 tools/verify_package.py --godot … --blender …` → **ZIP_VERIFY PASS, 0 checks failed**:

```
model    PASS  no development-only content (clean)
model    PASS  required files present (all present)
model    PASS  model edition holds no engine code (none)
model    PASS  no release placeholders or foreign branding (clean)
model    PASS  GLB/FBX round-trip
godot    PASS  no development-only content (clean)
godot    PASS  required files present (all present)
godot    PASS  Godot edition content present (all present)
godot    PASS  no release placeholders or foreign branding (clean)
godot    PASS  import from clean extraction
godot    PASS  asset verification
godot    PASS  world touch verification
godot    PASS  lifecycle verification
```

Each archive was extracted into a fresh directory under `build/verify/` and re-tested
there. No `Vanishing Points` dependency, no proprietary game content, no unresolved
`[PLACEHOLDER]` remains in any shipped document.

Lifecycle suite detail: 15 presenter open/close cycles, 25 device builds, 25 display
builds (content replaced 3× each), 12 full-demo builds → +0 net objects, 0 orphan nodes,
no RID/ObjectDB warnings at shutdown.

## 5. Remaining limitations

- Unity and Unreal Engine were never tested; no compatibility is claimed anywhere.
- Godot 4.7.2 and Blender 5.3 only; other versions untested.
- No collision meshes, no rigging, no baked animation, no audio, no font files.
- FBX is LOD0 only.
- Performance figures come from one machine (RTX 4050 laptop).
- Touch was exercised with synthetic pointer events, not real touch hardware.
- The texture bake needs the CC0 ambientCG `Plastic012B` 2K-JPG download, which is not
  shipped (documented in the package, `THIRD_PARTY.md`, `docs/AI_DISCLOSURE.md`).
- Licence is a good-faith document, not lawyer-reviewed.

## 6. Manual steps only you can complete

Nothing below can be done from this project.

1. **Fab seller account** — verify identity, complete tax interview and payout/banking
   details for Gabriel Freitas Dentler. Choose the Personal/Professional tier pricing
   (Personal set to $14.99 / $29.99; the Professional tier price is a business decision —
   Fab's minimum listing price is $0.99).
2. **itch.io** — confirm the account email, set the payout method (PayPal or
   itch.io-direct), and answer the AI-generated-content flag as described in the listing.
3. **CGTrader** — accept the seller payment agreement and activate/verify the Hyperwallet
   account; uploads cannot be published until that is approved.
4. **Support mailbox** — confirm `coldcosmas@gmail.com` is actively monitored.
5. **Final read-through of each live preview** — check the gallery order and that no
   Unity/Unreal claim crept into any description field.

No business registration, tax identifier, bank account or payment processor details are
recorded anywhere in this kit; none were invented.

## 7. Licence position per platform

| Platform | Operative licence | Note |
|---|---|---|
| Fab | Fab EULA (Standard) | Fab states content is licensed only under the Fab EULA and custom licences in the files do not supersede it. |
| itch.io | Page terms + included `LICENSE.md` | Custom licence permitted. |
| CGTrader | CGTrader Royalty Free | Platform licence governs; do not substitute a custom one. |
| Direct sales | Included `LICENSE.md` | Full commercial EULA, section 7 defers to marketplace terms. |

`LICENSE.md` grants commercial and non-commercial use in unlimited finished products,
permits modification and integration, prohibits resale/repackaging as an asset, and
explicitly preserves CC0 rights in the texture derivatives without adding conditions to
them.
