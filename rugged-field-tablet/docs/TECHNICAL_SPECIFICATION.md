# Technical Specification

## Physical dimensions

| | mm |
|---|---|
| Body width | 330.0 |
| Body height | 222.0 |
| Body depth (rear shell to front bezel) | 35.0 |
| **Overall width** | **330.0** |
| **Overall height** (perimeter gasket) | **226.5** |
| **Overall depth** (palm rails to button crowns) | **43.5** |
| Display active area | 280.0 × 175.0 (16:10) |
| Cover glass | 280.0 × 175.0, 0.8 mm proud of the LCD |
| Bezel width (left/right) | 25.0 |
| Bezel height (top/bottom) | 24.5 |

## Coordinate system

- Units: **metres**, 1 glTF unit = 1 m.
- Axes: **+Y up**, **+Z out of the screen** (toward the viewer), +X to the right.
- Origin: centre of the display area, on the rear shell's mid-plane.
- Screen plane at `z = +0.0147`; cover glass at `z = +0.0155`;
  hardware button crowns at `z ≈ +0.0210`.

These constants are mirrored in `TabletDevice`
(`SCREEN_WIDTH_M`, `SCREEN_HEIGHT_M`, `SCREEN_PLANE_Z`, `BUTTON_PLANE_Z`).

## Geometry

| LOD | Meshes | Triangles | Use |
|---|---|---|---|
| LOD0 | 86 | 37,694 | Hero / close inspection |
| LOD1 | 68 | 14,654 | Mid distance |
| LOD2 | 41 | 6,582 | Background, distant props |

LOD reduction is structural, not decimated: cross-section arc counts drop from 96 to
48 to 32 points, fasteners simplify from Torx heads to cylinders, and the smallest
details (grip flutes, corner ribs, cap retention loops) are omitted. UVs and material
assignments are identical across all three, so swapping LODs never causes a texture
pop.

Shading is **flat** (faceted), matching the approved look: folded metal bezels and
moulded polymer read with crisp highlights rather than a soft blob.

## Part hierarchy

```
RuggedFieldTablet
├─ Housing      RearShell, PerimeterGasket, FrontBezel
├─ Display      ActiveArea, CoverGlass, CoverGlassEdge, Seal, WellLiner
├─ Corners      Corner_Overmold_{NE,NW,SE,SW}, CornerGrip_{...}_{0..2}
├─ Fasteners    Screw_Counterbore_01..04, Screw_TorxHead_01..04, Screw_DriveSocket_01..04
├─ Buttons      Button_{Power,Home,NavUp,NavDown} + _Gasket
├─ Legends      Button_*_Legend (geometry glyphs, no fonts)
├─ Ports        Port_USB_C_Cap, Port_CapRetention_{L,R}
├─ Grips        GripFlute_{L,R}_00..09
├─ Branding     Plate_Identification, Plate_BrandingDecal
├─ LEDs         LED_Status_{Green,Amber} + LED_Seal_*
└─ Rear         Rear_ServicePanel, Rear_PalmRail_{L,R}
```

Every part is a separate, independently movable object. Parent groups are empties, so
you can hide whole subsystems (`Fasteners`, `Grips`) without touching the rest.

## Materials

| Material | Type | Maps |
|---|---|---|
| `M_Housing_Graphite` (+ Olive, DesertTan, IndustrialOrange) | PBR polymer | BaseColor, Normal, ORM |
| `M_Rubber` | PBR elastomer | Normal (micrograin) |
| `M_Titanium` | Metal, aniso 0.38 | — |
| `M_MachinedDark` | Dark polymer | — |
| `M_DisplayLiner` | Metallic recess | — |
| `M_Display_Active` | Unlit LCD surface | Assigned at runtime |
| `M_CoverGlass` | Alpha-blended AR cover | — |
| `M_Ink` | Legend marking | — |
| `M_Branding` | Plate decal | Assigned at runtime |
| `M_LED_Green`, `M_LED_Amber` | Emissive | — |

11 materials on LOD0. Housing, glass, screen and branding are each overridden once by
`TabletDevice`/`TabletMaterials`, so the scene resolves to a small, shared set.

### Texture set

| File | Size | Colour space | Content |
|---|---|---|---|
| `T_Housing_BaseColor_Graphite.png` | 1024² | sRGB | Albedo, near-black graphite |
| `T_Housing_BaseColor_Olive.png` | 1024² | sRGB | Albedo, olive drab |
| `T_Housing_BaseColor_DesertTan.png` | 1024² | sRGB | Albedo, desert tan |
| `T_Housing_BaseColor_IndustrialOrange.png` | 1024² | sRGB | Albedo, industrial orange |
| `T_Housing_Normal.png` | 1024² | Linear | OpenGL (+Y up) tangent normal |
| `T_Housing_ORM.png` | 1024² | Linear | R = AO, G = roughness, B = metallic |
| `T_Rubber_Normal.png` | 512² | Linear | Tileable elastomer micrograin |

Total on disk: **4.4 MB**. Uncompressed RGBA: ~27 MB. VRAM-compressed (BC7/BC5):
~7 MB.

**Texel density.** The model's UVs are a planar projection scaled at 1 unit per
110 mm, so the 330 mm body spans about 3 UV units. A 1024² map resolves roughly
9 texels per millimetre — around 230 ppi across the whole device. Going to 2048² gives
no visible gain at normal viewing distances and quadruples texture memory, which is
why the delivered set is 1024². `tools/bake_textures.py` regenerates at any resolution
by changing `NORMAL_SIZE` / `ALBEDO_SIZE`.

The ORM packing is the glTF convention, so the maps describe the same surface
properties in any PBR renderer. A renderer with a different channel order needs a
one-time remap.

## What the shaders became

The approved device was authored with two custom Godot spatial shaders: a polymer
shader with procedural grain and roughness remapping, and an AR-coated cover glass
shader with smudge and Fresnel.

Procedural shader detail does not travel through glTF or FBX, so the final shading
result was **baked into portable maps**:

- the polymer shader's `graphite + scan × 0.18` base became the baked albedo;
- its `roughness_base + variation × (r − 0.5) × 2` remap, clamped to 0.48–0.86, became
  the ORM green channel — measured range in the delivered map is 0.543–0.860;
- its two normal terms (base scan plus a UV × 9 micro pass) were blended with the UDN
  operator into a single tangent normal;
- the glass shader became a `StandardMaterial3D` with restrained specular
  (`metallic_specular = 0.03`) and Fresnel-approximating alpha, because a normal
  specular lobe on a 0.09-roughness sheet turns the key light into a white slab over
  the LCD.

The result was checked by rendering the exported GLB in Blender
(`tools/render_tablet.py`) and by running the GLB in Godot — not by assuming the
original shader transferred.

## Format details

| | |
|---|---|
| GLB | glTF 2.0 binary, embedded PNG textures, Y-up, metres, `KHR_materials_*` none required |
| FBX | FBX 7.4 binary, `FBX_SCALE_ALL`, copied + embedded textures, centimetre-native |
| Blender | `.blend` with the full LOD0 scene and all four housing materials |
| Godot | `.tscn` scene instancing the GLB, `.tres`-free (materials built in code) |

### What was verified

`tools/verify_exports.py` (included in both editions) re-imports all three GLBs and the
FBX, and checks mesh counts, triangle counts, material count, group hierarchy, bounding
size, named parts, absence of leftover branding and that the FBX needs no external
texture files. The GLB was then rendered by `tools/render_tablet.py` and loaded into
Godot 4.7.2, where the Interactive Godot Edition's `godot_tools/verify.tscn` checks it
in engine. Overall size measured from all three GLBs: **330.0 × 226.5 × 43.5 mm**.

**Unity and Unreal Engine were not tested.** Both formats are standard, but no import,
material or performance claim is made for those engines. Blender 5.3 and Godot 4.7.2
are the two applications this release was verified in; other versions were not tested.

---

*FIELD / 01 — Rugged Field Tablet 1.0.0 · Published by Vanishing Tools — Gabriel
Freitas Dentler, Amazonas, Brazil · Support: coldcosmas@gmail.com ·
© 2026 Gabriel Freitas Dentler.*

## Screen surface

| Property | Value |
|---|---|
| Active area | 280 × 175 mm, 16:10 |
| Default offscreen resolution | 1280 × 800 (1× the authored layout) |
| Maximum sensible resolution | 2560 × 1600 (≈230 ppi at panel size) |
| Surface material | `SHADING_MODE_UNSHADED`, texture-filtered, no culling |
| Touch mapping | camera ray → device-local plane at z = 0.0147 → normalised UV |

Round-trip error between screen position and LCD coordinate measured **0.00000** in
normalised units at five sample points.

## Collision

The model ships **without collision meshes**. The device is a prop; the appropriate
collision depends on how you use it:

- held/inspected: none needed;
- placed in the world: a single `BoxShape3D` of 0.330 × 0.2265 × 0.0435 m is a good
  approximation and is cheaper than a convex hull of 37k triangles;
- precise physics interaction: build a `ConvexPolygonShape3D` from the housing meshes
  only (not the fasteners or legends).
