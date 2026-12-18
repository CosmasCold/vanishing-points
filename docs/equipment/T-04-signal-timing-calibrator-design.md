# T-04 — VP-T04 Signal Timing Calibrator: Industrial Design Specification

Status: redesign (v2). Replaces the rejected first-pass model.
Owner assets: `tools/signal_timing_calibrator/`, shipped at `public/objects/tools/timing_calibrator.glb`.

## 1. Why the first model was rejected

Inspection of `archive/v1_rejected_2026-12-17/` (scripts, source and previews) found
these construction faults:

- **Front on the wrong side.** The control panel, display and connectors were placed
  on +Y, while every preview camera sat on -Y. All renders showed the back of the box.
- **Helper functions called before they existed.** `new_collection`, `prim_cube`,
  `prim_cyl`, `prim_torus` and `make_mat` were used above their definitions, and the
  old script was left in place beside the new one, so there was no single source of truth.
- **Layout by formula, not by design.** Buttons, connectors and markers were placed by
  loop arithmetic without a panel grid. Some landed on top of each other or off the face.
- **Parts not connected to anything.** Star-shaped knurl cylinders floated off the side,
  cable coils sat in mid-air behind the enclosure, the handle rail hovered above the top,
  screws stuck out of edges, and rubber "corners" were large white blocks.
- **Uniform, flat materials.** All textures were blurred random noise with no actual
  printed legends, scale marks or machined detail.

The rejected version is archived and is not used as a base.

## 2. Product definition

A portable railway signal timing test instrument that an engineer carries into a
signal equipment room. It measures interval, phase and drift between two signal inputs,
locks to a relay cadence, and synchronises to an external reference.

Working name on the product: **VORON VP-T04 — SIGNAL TIMING CALIBRATOR**.

## 3. Industrial design

### 3.1 Enclosure

- Envelope (mm): body 320 W x 244 H x 142 D; overall with bumpers, connectors and handle
  355.5 W x 316.8 H x 189.8 D (handle top at 316.8 mm).
- Orientation: front faces -Y in Blender; X is width, Z is up; origin at bottom centre,
  feet on Z = 0.
- Construction: two-piece clamshell. Graphite powder-coated aluminium front housing and
  rear housing, separated by a recessed gasket seam at mid-depth. Rounded vertical edges.
- Face: satin-machined aluminium face frame around a recessed front control panel.
- Protection: eight moulded black rubber corner bumpers wrapping each corner, four
  rubber feet, rubber side grip pads.
- Carry: folding stainless steel bail handle on two bolted machined-aluminium pivot
  brackets, with a ribbed rubber grip sleeve at top centre.
- Service: rear access door with two captive quarter-turn knurled fasteners, a rear
  serial plate, and flush side/edge fasteners. Rear panel is otherwise clean.

### 3.2 Front control panel (panel spans x -149..+149 mm, z 31..239 mm)

| Region | Content |
| --- | --- |
| Header strip (z 228..238) | Brand, model and product name, printed. |
| LCD (centre x 0, z 138..224) | 174 x 86 mm recessed LCD module. Dark anodised bezel, inner chamfer, four recessed Torx screws, AR glass, active display 158 x 70 mm. |
| Status row (z ~125) | Five LED indicators with bezels and printed legends: PWR, LOCK, SYNC, TRIG, ERR. |
| Mode selector (x -98, z 88) | 44 mm precision rotary selector: fluted black anodised body, satin skirt, pointer line, centre screw; printed scale ring with seven positions: OFF, FREQ, PERIOD, PHASE, SYNC, RELAY, DRIFT. |
| Measurement keys (x -14 and +28, z 94 and 64) | 2 x 2 dedicated sealed keys, 34 x 22 mm, in satin bezels: MEASURE (green accent), SYNC, HOLD, STORE. Printed legends below each key. |
| Value encoder (x 100, z 94) | 26 mm fluted encoder with satin cap, pointer and VALUE legend. |
| Power key (x 100, z 60) | 18 mm round sealed key with green ring, POWER legend. |
| Connector bay (z 43) | BNC SIG A (x -112), BNC SIG B (x -66), 4 mm jacks REF/TRIG/GND (x -34, -12, +10; red, black, yellow), 5-pin SYNC connector (x 52), 12 V DC inlet (x 104). Each connector is labelled directly below on the panel. |

Every control sits on the panel face and protrudes along -Y. No free-floating parts.

### 3.3 Rear and sides

- Rear: service door (260 x 150 mm) inset with seam line, two knurled captive
  fasteners, serial plate with model, serial, supply and warning text.
- Right side: five louvred cooling slots near the rear.
- Left side: recessed rubber grip pad and two flush fasteners.
- Top: handle brackets with socket screws; recessed model plate at front-left.

## 4. Material palette

| Material | Use | Metallic | Roughness | Maps |
| --- | --- | --- | --- | --- |
| Graphite powder-coated aluminium | Front/rear shells | 0.35 | 0.52 | 4K base/rough/normal |
| Satin-machined aluminium | Face frame, bezels, handle brackets, LCD bezel | 0.9 | 0.30 | 4K base/rough/normal (machining lines) |
| Black engineering polymer | Keys, encoder/selector body, connector caps | 0.0 | 0.48 | 2K normal/rough |
| Rubber | Corner bumpers, feet, grip pads, handle grip, gasket | 0.0 | 0.82 | 2K grain normal/rough |
| Optical display glass | LCD cover lens | 0.0 | 0.04 | transmission + AR, no noise |
| Stainless steel | BNC bodies, screws, handle tube | 1.0 | 0.22 | 2K brushed |
| Brass / gold | BNC centre pins, jack contacts | 1.0 | 0.20 | flat PBR |
| Red / black / yellow anodised | Jack colour rings | 0.8 | 0.35 | flat PBR |
| Printed front panel | Panel legends, scales | 0.25 | varies | 4K base/rough/normal |
| LCD active | Display UI | 0.0 | 0.12 | 2K base + emission |

## 5. Build pipeline

1. `gen_textures_t04.py` — generates the PBR texture set and the front panel / LCD artwork.
2. `blockout_t04.py` — coarse blockout with the real proportions and layout, rendered to
   `Previews_blockout/`.
3. `build_calibrator.py` — production model, saves blend and exports GLB/FBX.
4. `render_previews_t04.py` — studio renders, close-ups and layout views to `Previews/`.

## 6. Evaluation gate

The blockout and production renders must each show, in front and three-quarter views:
recognisable test equipment silhouette, clear LCD, grouped controls, labelled
connectors, distinct materials and connected construction. Results are recorded in
`tools/signal_timing_calibrator/DESIGN_REVIEW.md`.
