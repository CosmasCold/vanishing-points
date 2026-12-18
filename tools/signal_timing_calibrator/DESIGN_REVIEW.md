# T-04 VP-T04 Signal Timing Calibrator — Design Review

Rejected v1 archived at `tools/signal_timing_calibrator/archive/v1_rejected_2026-12-17/`.
Design specification: `docs/equipment/T-04-signal-timing-calibrator-design.md`.

## Stage gate — blockout

Blockout renders: `Previews_blockout/` (front, three-quarter, side, rear three-quarter,
top three-quarter). Built by `blockout_t04.py` at the final dimensions and control layout.

Result: **pass after layout correction.**

- First blockout pass showed the corner bumpers wrapping too far onto the panel, covering
  the header legends, and the handle framing clipped the top of the front view.
- Corrections: bumpers reduced to 36 mm with 2 mm wrap, header legends moved inside
  +/-137.5 mm, orthographic framing widened to 0.45 m, three-quarter lens changed to 68 mm.
- The corrected blockout reads as a signal timing instrument: rectangular enclosure,
  recessed LCD, rotary selector, 2 x 2 measurement keys, encoder, power key, seven
  labelled connectors, protective corners and carry handle.

## Production model — final evaluation

Production renders: `Previews/`. Built by `build_calibrator.py` from generated 4K/2K PBR
maps (`gen_textures_t04.py`), 11 joined mesh groups, 56.8k triangles, dimensions
355.5 x 189.8 x 316.8 mm including bumpers, connectors and handle (body 320 x 142 x 244 mm).

| Question | Result | Notes |
| --- | --- | --- |
| 1. Does it read as professional electronic test equipment? | Yes | Recessed LCD with live timing UI, clean face frame, satin bezel, carry handle, protective corners. |
| 2. Is the purpose of every visible control clear? | Yes | Printed scale ring and knob pointer, key legends MEASURE/SYNC/HOLD/STORE, VALUE encoder, POWER key, status LEDs, connector legends SIG A / SIG B / REF / TRIG / GND / SYNC / 12V DC. |
| 3. Does the front panel look professionally engineered? | Yes | 4K screen-printed panel artwork, aligned grid, recessed LCD module with Torx fasteners, grouped measurement keys, separated connector bay. |
| 4. Do the materials look convincingly different? | Yes | Graphite powder coat, satin machined aluminium, black anodised knobs, moulded polymer keys, pebbled rubber, stainless steel, brass/PTFE connector details, optical cover glass, emissive LCD. |
| 5. Does the model hold up under close inspection? | Yes | Knurled/ fluted selector and encoder, actual banana socket bores, BNC bayonet lugs / PTFE dielectric / gold pin, key bezels with crisp legends, door hinges and captive fasteners, gasket seam, machining and powder-coat maps. |

### Fixes found during review (v2 iteration 1 to iteration 2)

- Removed a stray selector knob mesh caused by slicing the placement matrix.
- Front-view LCD washout fixed by removing the direct front fill light and reducing cover
  glass reflection; LCD emission reduced to keep the UI readable.
- Banana jacks rebuilt as real recessed 4 mm sockets (bore and collar) instead of domed
  studs.
- Keys changed to deeper moulded colours with crisp bevels.
- Rear serial plate UV mirrored so the text reads correctly from the rear.
- Rear door gained two hinges and service-access stencil text.
- Powder coat metallic value reduced to 0.10; panel metallic to 0.30 for a darker graphite
  contrast against satin aluminium.
- Normal maps converted to high-quality JPEG (4K powder/machined, 2K secondary), reducing
  the GLB from 136 MB to 92 MB with no visible loss.
- Blockout re-rendered with the corrected bumper and handle proportions so the gate
  evidence matches the production model.

## In-game integration (T-04)

`components/shared/equipment/TimingCalibratorModel.tsx` now loads the production GLB
(`public/objects/tools/timing_calibrator.glb`, glTF Y-up, origin bottom centre, +Z front
panel) with `useGLTF` and the local Draco decoder in `public/draco/`. The procedural
fallback is removed. Materials are cloned from the cached asset so shared geometry and
embedded 4K/2K textures stay shared, live mode/lock state drives the LCD and status LEDs,
and a local PMREM `RoomEnvironment` fallback keeps metals readable in shells without a
scene environment. The first-person carry pose holds the instrument in the left hand,
clear of the flashlight beam (which otherwise blows out glossy edges held at arm's
length); the torch viewmodel and dust cone hide while an instrument occupies the hand,
while the spotlight and scene lighting stay active. The universal equipment switching
system, registration and remappable controls are unchanged, and mode, frequency, phase
offset and lock state survive switching. In-game captures: `docs/screenshots/t04-integration/`.

Dimension note: the 316.8 mm height is the complete assembly, not the enclosure. The
enclosure body is 320 x 244 x 142 mm (`T04_Enclosure` mesh 321.2 x 245.2 x 142.0 mm
including the gasket seam). Body top Z1 = 0.256 m; the handle rises 50 mm to 0.306 m and
the rubber handle-grip parts (radius 10.8 mm, in `T04_Rubber_Protection`) reach 0.3168 m.
The 355.5 x 316.8 x 189.8 mm assembly bounds include corner bumpers, handle and connectors.

## Known limits

- GLB size is 92 MB because of the 4K maps. If runtime memory is a concern, downscale the
  4K maps to 2K for the shipped GLB only.
- Re-import check (`validate_t04.py`): 11 mesh groups, 56,852 triangles, 22 materials,
  21 embedded textures (4K for powder coat, satin aluminium and front panel; 2K for the
  rest), no missing image nodes, bounds 355.5 x 189.8 x 316.8 mm.
- `TimingCalibratable.tsx` remains unused; no new case-06 calibration mechanics were
  added. The instrument's existing [N] Listen/Sync control and measurement state are
  wired through the established timing calibrator store.
