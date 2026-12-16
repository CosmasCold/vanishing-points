# T-01 — H-28 Research Hydrophone

## Technical report

**Asset:** `tools/hydrophone.glb` (T-01 hydrophone component; waders assembly not implemented)  
**Source:** `tools/hydrophone.blend` (Blender 5.2.1 LTS)  
**Model identifier:** H-28  
**Serial / rating markings:** `S/N 0417-2291`, `MAX DEPTH 500 m`, `316L STAINLESS`

The H-28 is a compact cylindrical research hydrophone built as a close-up,
first-person prop. It uses a brushed 316L stainless-steel main housing, a
protected acoustic section with a real perforated guard and a visible
piezoelectric stack, black anodized front and rear end caps, a compression
cable gland with a hex nut and ribbed strain relief, and a 5 mm black
marine-grade cable. A curved, laser-etched stainless nameplate carries the
model, serial number and depth rating.

---

## 1. Deliverables

| File | Description |
| --- | --- |
| `tools/hydrophone.blend` | Editable Blender source. Packed textures, asset hierarchy, studio backdrop, 3 cameras and 5 area lights. 4,625,542 bytes. |
| `tools/hydrophone.glb` | Asset-only GLB export. No studio, cameras, lights or animations. 6,664,044 bytes (6.36 MiB). |
| `tools/renders/hydrophone_hero.png` | Presentation render, 1600 × 1200, Cycles, 128 samples, AgX. |
| `tools/renders/hydrophone_detail_acoustic.png` | Close-up of the front end cap, perforated guard, inner stack and housing transitions. |
| `tools/renders/hydrophone_detail_connector.png` | Close-up of the rear cap, threaded gland, hex nut, seals, ferrule, strain-relief boot and cable exit. |
| `tools/textures/*.png` | Nine generated seamless PBR textures (also packed in the `.blend` and embedded in the GLB). |
| `tools/build_hydrophone.py` | Reproducible procedural build, material, studio and export script. |
| `tools/render_hydrophone.py` | Render driver for the three saved studio cameras. |
| `tools/validate_hydrophone_glb.py` | Independent GLB container check, fresh-scene re-import and topology check. |
| `tools/check_hydrophone_reimport_look.py` | Renders the fresh GLB import under the saved studio and compares it with the hero render. |
| `tools/hydrophone_manifest.json` | Build metadata, per-mesh counts, bounds and material assignments. |
| `tools/hydrophone_validation.json` | Full validation results (47/47 checks passed). |
| `tools/hydrophone_reimport_validation.json` | Appearance comparison metrics for the re-imported GLB render. |

The task added only the new `tools/` folder. No existing project assets, scene
files, routes, registries, dependencies or runtime systems were changed.

---

## 2. Dimensions and construction

All values are metres in Blender and millimetres in the report. The sensor axis
is **+X** after the final lathe rotation: acoustic end at **−X**, cable gland at
**+X**. The root origin is the centre of the 180 mm sensor body, on the sensor
axis. The nameplate faces **−Y** in Blender, which becomes **+Z** in glTF.

| Item | Target | Built / validated |
| --- | --- | --- |
| Overall sensor length | 180 mm | **180.0 mm** — front face at X = −90.0 mm, strain-relief boot tip at X = +90.0 mm |
| Main housing diameter | 28 mm | **28.0 mm** on `Housing_MainBarrel` |
| Body envelope height | — | **28.0 mm** (Z), tangent to the tabletop plane at Z = −14.0 mm |
| Body envelope across nameplate | — | **28.285 mm** (Y); the raised plate adds 0.285 mm locally |
| Cable diameter | 5 mm | **5.0 mm nominal**; 5.03 mm measured at the straight exit section |
| Cable path length | — | **276.5 mm** path; about 266.5 mm exposed beyond the boot |
| Full asset bounds (X × Y × Z) | — | **340.1 × 121.2 × 28.0 mm** including the cable arc |
| Guard tube outer diameter | — | **26.4 mm** (0.8 mm recessed below the 28.0 mm guard collars) |
| Guard wall thickness | — | **0.75 mm** |
| Guard perforations | — | **216 real radial through-holes** (24 columns × 9 staggered rows, 1.40 mm diameter) |
| Acoustic core | — | 6 PZT ceramic rings, 12 brass electrode rings, 5 polymer isolators, polymer mandrel |
| Compression nut | — | 20.6 mm across flats, 23.8 mm across corners, 11.0 mm bore |
| Cable free end | — | Clean flat cut, capped, at approximately X = 250 mm, Y = 107 mm, Z = −11.5 mm |

### Axial layout (X, mm)

| Section | Span | Notes |
| --- | --- | --- |
| Front end cap | −90.0 … −81.0 | Black anodized stepped nose with shallow 1.0 mm front recess and one fine groove |
| Guard front collar | −81.0 … −78.2 | 316L stainless, 28.0 mm OD, chamfered |
| Perforated guard | −79.0 … −51.0 (tube); holes −77.8 … −52.2 | 0.75 mm wall, 316L stainless, holes actual geometry |
| Guard rear collar | −51.8 … −49.0 | 316L stainless, 28.0 mm OD |
| Main housing | −49.0 … +46.0 | 28.0 mm OD, brushed 316L stainless, two front grooves and two rear grooves, chamfered seams |
| Rear end cap | +46.0 … +64.0 | Black anodized flange, taper and threaded neck with EPDM O-ring groove |
| Threaded gland body | +64.0 … +70.8 | Black anodized, six raised thread ridges |
| Nut collar | +69.3 … +71.4 | Black anodized thrust collar |
| Hex compression nut | +70.85 … +77.65 | Black anodized hex nut with chamfered edges and true 11 mm bore |
| Seal ring | +77.65 … +78.95 | EPDM rubber |
| Ferrule | +78.85 … +80.35 | Black anodized |
| Ribbed strain-relief boot | +80.15 … +90.0 | Matte black rubber, three relief ribs, 2.52 mm cable bore |
| Cable | +80.0 … free end | 5.0 mm black rubber cable, straight exit to +101 mm, then smooth arc |

The acoustic core sits behind the guard at radii 6.0–8.65 mm, leaving roughly
3.8 mm of visible depth between the inner guard wall and the stack. The
stack is visible through the holes in the close-up render.

---

## 3. Scene and object hierarchy

The Blender source contains two collections:

- `Hydrophone_H28` — exported asset (meshes and assembly empties).
- `Studio` — backdrop, cameras, lights and world; kept in the `.blend` only.

Asset hierarchy:

```text
Hydrophone_H28                       Empty, root at body centre
├── Assembly_MainHousing
│   └── Housing_MainBarrel
├── Assembly_AcousticSection
│   ├── Acoustic_Guard_CollarFront
│   ├── Acoustic_Guard_PerforatedTube
│   ├── Acoustic_Guard_CollarRear
│   ├── Acoustic_Core_Mandrel
│   ├── Acoustic_Core_PiezoStack
│   ├── Acoustic_Core_Electrodes
│   └── Acoustic_Core_Isolators
├── Assembly_EndFittings
│   ├── EndCap_Front
│   └── EndCap_Rear
├── Assembly_CableGland
│   ├── Gland_ORing_RearCap
│   ├── Gland_ThreadedBody
│   ├── Gland_NutCollar
│   ├── Gland_CompressionNut
│   ├── Gland_SealRing
│   ├── Gland_Ferrule
│   └── Gland_StrainReliefBoot
├── Assembly_Cable
│   └── Cable_MarineGrade
└── Assembly_Identification
    ├── ID_Plate_EtchedSteel
    └── ID_Markings_Etched
```

All mesh transforms are applied (identity location, rotation and scale). Mesh
data is in world coordinates from the build, so every object shares the same
sensible pivot at the sensor centre. The cable is a separate object so it can
be hidden, re-routed or replaced for the T-01 waders assembly.

### Polygon count

- **20 mesh objects**
- **26 glTF primitives** (multi-material parts use separate primitives per material)
- **77,628 triangles**
- **40,254 welded vertices** in the Blender meshes
- **65,856 vertices** after glTF export/import splits at normals and UV seams

| Mesh | Vertices (Blender) | Triangles | Material(s) |
| --- | ---: | ---: | --- |
| `Housing_MainBarrel` | 3,842 | 7,680 | 316L brushed |
| `EndCap_Front` | 2,050 | 4,096 | Anodized black, anodized edge wear |
| `EndCap_Rear` | 2,818 | 5,632 | Anodized black, anodized edge wear |
| `Acoustic_Guard_PerforatedTube` | 7,488 | 15,840 | 316L perforated |
| `Acoustic_Guard_CollarFront` | 768 | 1,536 | 316L brushed |
| `Acoustic_Guard_CollarRear` | 768 | 1,536 | 316L brushed |
| `Acoustic_Core_Mandrel` | 482 | 960 | Core polymer |
| `Acoustic_Core_PiezoStack` | 2,304 | 4,608 | Piezo ceramic |
| `Acoustic_Core_Electrodes` | 3,456 | 6,912 | Brass |
| `Acoustic_Core_Isolators` | 1,440 | 2,880 | Core polymer |
| `Gland_ORing_RearCap` | 512 | 1,024 | EPDM seal |
| `Gland_ThreadedBody` | 2,370 | 4,736 | Anodized black, anodized edge wear |
| `Gland_NutCollar` | 514 | 1,024 | Anodized black, anodized edge wear |
| `Gland_CompressionNut` | 72 | 144 | Anodized black, anodized edge wear |
| `Gland_SealRing` | 512 | 1,024 | EPDM seal |
| `Gland_Ferrule` | 386 | 768 | Anodized black, anodized edge wear |
| `Gland_StrainReliefBoot` | 1,760 | 3,520 | Rubber boot |
| `Cable_MarineGrade` | 4,562 | 9,120 | Rubber cable |
| `ID_Plate_EtchedSteel` | 578 | 1,152 | Bead-blasted 316L plate |
| `ID_Markings_Etched` | 3,572 | 3,436 | Dark etch marking |
| **Total** | **40,254** | **77,628** | |

The guard perforations are actual geometry, not a texture or alpha cutout. The
topology check on the re-imported GLB confirms a closed manifold guard whose
surface has topological genus 217: one handle from the hollow sleeve bore plus
216 handles from the radial through-holes. `Acoustic_Guard_PerforatedTube`
accounts for 15,840 triangles, about 20% of the asset.

---

## 4. Materials and textures

All materials are opaque, PBR metallic-roughness materials built with the
Principled BSDF and exported without emission or transmission. Base colours
below are linear Blender / glTF factors.

| Material | Base colour / character | Metallic | Roughness | Maps |
| --- | --- | ---: | --- | --- |
| `M_Hydrophone_316L_Brushed` | Brushed 316L stainless, sRGB ≈ 176–183 | 1.0 | ≈ 0.36 + brushed map | Base colour, roughness, normal |
| `M_Hydrophone_316L_Perforated` | Same 316L set, slightly brighter and rougher for thin edges | 1.0 | ≈ 0.41 (dedicated map, +0.05 baked) | Base colour, roughness, normal |
| `M_Hydrophone_Anodized_Black` | (0.021, 0.023, 0.026), fine bead-blasted satin | 0.78 | ≈ 0.425 map | Roughness, normal |
| `M_Hydrophone_Anodized_EdgeWear` | (0.068, 0.072, 0.078), exposed gunmetal wear on handling chamfers | 0.88 | 0.30 | Normal |
| `M_Hydrophone_316L_Plate` | (0.56, 0.575, 0.59), bead-blasted stainless nameplate | 0.92 | 0.47 | Normal |
| `M_Hydrophone_Mark_Etched` | (0.009, 0.010, 0.012), dark laser-etch oxide | 0.15 | 0.48 | — |
| `M_Hydrophone_Rubber_Cable` | (0.0125, 0.0135, 0.0150), black marine cable jacket | 0.0 | ≈ 0.585 map | Roughness, normal |
| `M_Hydrophone_Rubber_Boot` | Same black rubber, more matte moulded boot | 0.0 | ≈ 0.705 map | Roughness, normal |
| `M_Hydrophone_Seal_EPDM` | (0.010, 0.011, 0.012), O-ring / seal rubber | 0.0 | 0.55 | Normal |
| `M_Hydrophone_Piezo_Ceramic` | (0.46, 0.445, 0.405), cream-grey PZT rings | 0.0 | 0.33 | Normal |
| `M_Hydrophone_Brass_Electrode` | (0.60, 0.39, 0.125), warm brass electrodes | 1.0 | 0.30 | — |
| `M_Hydrophone_Core_Polymer` | (0.016, 0.018, 0.020), dark carrier polymer | 0.0 | 0.54 | — |

**Textures (9 embedded PNGs):**

- 1024 × 1024: `T_Hydrophone_Steel_BaseColor.png`, `T_Hydrophone_Steel_Roughness.png`, `T_Hydrophone_Guard_Roughness.png`, `T_Hydrophone_Steel_Normal.png`
- 512 × 512: `T_Hydrophone_Anodized_Roughness.png`, `T_Hydrophone_Anodized_Normal.png`, `T_Hydrophone_Cable_Roughness.png`, `T_Hydrophone_Boot_Roughness.png`, `T_Hydrophone_Rubber_Normal.png`

The guard roughness map is the brushed-steel roughness map with the +0.05
roughness offset baked in. This keeps the Blender shader and the GLB
metallic-roughness texture numerically identical; the exporter packs roughness in
the green channel with factor 1.0 and writes the correct metallic factors.

The steel maps use circumferential anisotropic machining streaks, subtle
roughness variation and a low-strength normal map, so the finish reads as satin
brushed stainless rather than chrome. The anodized finish uses a finer
bead-blast roughness/normal pair. Handling wear is deliberately restrained:
the darkest anodized parts show a slightly lighter, more metallic edge material
on a few handling chamfers (front nose, rear cap shoulder, nut/collar/ferrule
edges), supported by roughness-map variation. No dirt, scratches, pitting or
decorative effects were added.

---

## 5. Identification and text

The nameplate is a 32.0 × 18.0 mm curved bead-blasted stainless plate wrapped
onto the main barrel from X = −12 mm to X = +20 mm. It rises 0.285 mm above the
28.0 mm housing surface. Four curved text meshes are merged into
`ID_Markings_Etched`:

| Line | Text | Measured glyph width | Cap height |
| --- | --- | ---: | ---: |
| 1 | `H-28 HYDROPHONE` | 28.0 mm | 2.09 mm |
| 2 | `S/N 0417-2291` | 18.98 mm | 2.17 mm |
| 3 | `MAX DEPTH 500 m` | 26.36 mm | 2.17 mm |
| 4 | `316L STAINLESS` | 20.23 mm | 2.00 mm |

The lettering is geometry with a thin dark etch material, wrapped around the
barrel with the text baseline along the sensor axis. At 1600 × 1200 the four
lines are legible in the hero render under a zoomed crop; the close-up renders
prioritise the acoustic and connector details. The model, serial and rating are
plausible fictional identifiers. No real manufacturer names, logos or
trademarks appear on the asset.

---

## 6. Render and presentation setup

The saved `.blend` contains:

- **Cameras:** `Studio_Camera_Hero` (55 mm, f/11), `Studio_Camera_DetailAcoustic`
  (82 mm), `Studio_Camera_DetailConnector` (82 mm).
- **Lights:** key, fill, rear rim strip, overhead strip and low front softbox
  (five area lights), tuned for a 180 mm prop at about 0.5 m.
- **Backdrop:** seamless matte basalt-slate cyclorama; floor tangent to the
  resting 28 mm body at Z = −14 mm.
- **Render settings:** Cycles CPU, 128 samples, adaptive sampling, OpenImageDenoise,
  1600 × 1200 PNG, AgX view transform, “AgX – Medium High Contrast”.

Renders were visually checked at full resolution and in a zoomed crop of the
nameplate. The hero render shows the full instrument and cable arc; the two
detail renders show the guarded acoustic section and the cable gland/connector
assembly respectively.

---

## 7. GLB export validation

`tools/validate_hydrophone_glb.py` parses the binary container, checks the glTF
JSON, then imports the GLB into a factory-clean Blender scene. Result:
**47/47 checks passed.**

Key verified items:

| Check | Result |
| --- | --- |
| glTF 2.0 container, single embedded BIN chunk, declared length matches file | Pass |
| No external URIs in buffers, images or any other glTF object | Pass |
| 9 images embedded via `bufferView` and decoded after re-import | Pass |
| No cameras, lights, animations, skins or Draco/meshopt compression | Pass |
| Root node `Hydrophone_H28` with extras, six assembly groups, 20 mesh nodes | Pass |
| All exported node transforms are identity (transforms applied) | Pass |
| All 12 expected materials present; all opaque, finite PBR factors; zero emission | Pass |
| Textured materials bind embedded base colour / metallic-roughness / normal maps | Pass |
| All 26 primitives are indexed triangles with `POSITION`, `NORMAL`, `TEXCOORD_0` | Pass |
| Fresh Blender import: 20 meshes, 12 materials, 9 decoded images, no cameras/lights | Pass |
| Appearance check: fresh GLB import rendered under the saved studio camera | Pass — mean difference 0.0022/255, 0.00% of pixels differ by > 16/255 |
| Triangle count after re-import matches the GLB JSON (77,628) | Pass |
| Sensor length 180.0 mm; main housing diameter 28.0 mm | Pass |
| Body height 28.0 mm; width across the raised nameplate 28.285 mm (< 0.5 mm allowance) | Pass |
| Cable diameter 5.03 mm at the straight exit (5.0 mm nominal, < 0.06 mm tolerance) | Pass |
| Every mesh closed and manifold after welding split normal/UV seams | Pass |
| Guard topology: 216 radial through-holes + sleeve bore = genus 217; 15,840 triangles | Pass |

Measured re-import bounds:

- Body (no cable): X −90.0 … +90.0 mm, Y −14.285 … +14.0 mm, Z −14.0 … +14.0 mm.
- Full asset: X −90.0 … +250.1 mm, Y −14.285 … +106.94 mm, Z −14.0 … +14.0 mm.

GLB file size: **6,664,044 bytes (6.36 MiB)**. Blender source: **4,625,542 bytes**.

### Appearance match after fresh import

`tools/check_hydrophone_reimport_look.py` imports the GLB into a factory-clean
scene (20 meshes), appends only the `Studio` collection and world from
`hydrophone.blend`, and renders the same 1600 × 1200, 128-sample hero frame with
`Studio_Camera_Hero`. The re-import render is compared pixel by pixel with
`tools/renders/hydrophone_hero.png`:

| Metric | Value |
| --- | ---: |
| Mean absolute difference | 0.0022 / 255 |
| RMS difference | 0.0647 / 255 |
| 99th-percentile per-pixel difference | 0.0 / 255 |
| Maximum difference | 14.0 / 255 |
| Pixels differing by more than 8 / 255 | 0.0004% |
| Pixels differing by more than 16 / 255 | 0.0% |

Result: **appearance passed**. The difference is limited to a handful of
sub-pixel edge samples from the different triangulation; dimensions, materials,
textures, lighting and silhouette match the source project.

---

## 8. Deviations and interpretation notes

1. **180 mm length definition.** The 180.0 mm “overall sensor length” covers the
   complete probe from the front face to the tip of the strain-relief boot,
   including the gland. The cable continues beyond that envelope as a separate
   object. This keeps the specified sensor dimension unambiguous while leaving
   the cable free for waders integration.
2. **28 mm diameter definition.** The main barrel, guard collars and end-cap
   flanges are 28.0 mm diameter. The perforated guard tube is recessed to
   26.4 mm OD to protect its thin wall between the 28 mm collars. The raised
   nameplate adds 0.285 mm locally, making the body envelope 28.285 mm across
   the plate.
3. **Front face.** The front end cap is a solid black-anodized protective nose
   with a shallow circular recess. The acoustic sensing section is protected
   behind the perforated guard, immediately behind that cap, with the
   piezoelectric stack visible through the holes. This is a plausible protected
   sensing layout rather than an exposed front diaphragm.
4. **Cable termination.** The cable is about 266.5 mm exposed beyond the boot
   and ends in a clean, capped flat cut for later routing into the waders
   harness. It has no second connector in this standalone task.
5. **Materials.** The housing, guard and collars are modelled as 316L stainless
   steel; caps, gland and ferrule as black anodized aluminium; cable, boot and
   seals as black marine-grade rubber/EPDM-type PBR materials. “Rubber” is a
   generic visual/PBR specification, not a claim about a specific polymer grade.
6. **Markings.** The H-28 model identifier, serial 0417-2291 and 500 m depth
   rating are plausible fictional values. No manufacturer branding is used.
7. **Wear.** Wear is limited to a slightly lighter edge material on a few
   handling chamfers plus subtle roughness-map variation. There is no
   artificial dirt, heavy scratching, rust or pitting.
8. **Not included.** No LOD chain, collision mesh, rig, animation or waders
   assembly was created, because the task covers the standalone reusable
   hydrophone only.

---

## 9. Reference research

Research used public product information and photographs for visual language,
proportions and construction only. No manufacturer geometry, textures, logos,
labels or other assets were copied.

- Ocean Sonics — icListen HF Smart Digital Hydrophone: compact cylindrical
  housing, depth-rated variants, guarded acoustic sensing, Ethernet connector.
  <https://oceansonics.com/iclisten-hf-hydrophone> and
  <https://oceansonics.com/documents/icListen_FULL_specsheet.pdf>
- Ocean Sonics — icListen Kayak: small cylindrical form, 260 mm overall length,
  23 mm diameter, 900 m / 3500 m ratings.
  <https://oceansonics.com/kayak>
- CO.L.MAR — GP1516 preamplified cylindrical hydrophone: AISI 316 stainless
  body, 500 m maximum working depth, cable connector details.
  <https://www.colmaritalia.it/hydrophone-gp1516/> and
  <https://www.colmaritalia.it/wp-content/uploads/2023/09/colmar-gp1516_datasheet.pdf>
- CO.L.MAR — GP1280 low-noise hydrophone: cylindrical stainless body, oil-filled
  / guarded acoustic end, 233.25 × 33.5 mm, 900 m rating.
  <https://www.colmaritalia.it/omnidirectional_low_noise_hydrophone-gp1280/>
- CO.L.MAR — MupHydro programmable digital hydrophone: cylindrical multi-sensor
  body and multipin connector treatment.
  <https://www.colmaritalia.it/muphydro-programmable-digital-hydrophone>

---

## 10. Reproduce and verify

```bash
# 1. Build .blend, .glb, textures and manifest
"C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" \
  --background --factory-startup --python tools/build_hydrophone.py

# 2. Render all three views (1600x1200, 128 samples)
"C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" \
  --background tools/hydrophone.blend --python tools/render_hydrophone.py -- \
  --views all --samples 128 --percent 100

# 3. Independent export validation into a clean scene
"C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" \
  --background --factory-startup --python tools/validate_hydrophone_glb.py

# 4. Render the fresh GLB import under the studio camera and compare with the hero
"C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" \
  --background --factory-startup --python tools/check_hydrophone_reimport_look.py
```

Last results: **47/47 GLB checks passed** (`tools/hydrophone_validation.json`)
and **appearance comparison passed** (`tools/hydrophone_reimport_validation.json`).

---

## 11. Integration notes for T-01 waders assembly

- **Root / pivot:** `Hydrophone_H28` at `(0, 0, 0)` — centre of the 180 mm
  sensor body, on the sensor axis.
- **Axis convention:** sensor axis is **X**. Acoustic end is **−X**, cable gland
  is **+X**. In Blender the nameplate faces **−Y**; in glTF (Y-up) this is
  **+Z**.
- **Resting pose:** with the body horizontal, the lowest point is at Blender
  Z = −14.0 mm / glTF Y = −14.0 mm.
- **Cable:** `Cable_MarineGrade` is an independent mesh. Its exit centre is at
  Blender `(0.090, 0, 0) m`, glTF `(0.090, 0, 0) m`, and it extends about
  160 mm beyond that point to the free end. Hide or replace it if the harness
  needs a different cable run.
- **Editing:** open `tools/hydrophone.blend`; the asset is under the
  `Hydrophone_H28` collection and studio objects are under `Studio`. Textures
  are packed into the `.blend` and also kept in `tools/textures/` for editing.
