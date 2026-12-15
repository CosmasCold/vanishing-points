# Case 07 — Gedi: P2 Completion Report

**Phase:** P2 — Terrain + wall rings (first geometry milestone), per
`GEDI_SPATIAL_PRODUCTION_PLAN.md` §12/§14.
**Authorities:** `GEDI_RESEARCH.md` > production plan > UNESCO doc 200793
annex (`reference/SITE_PLAN_PROVENANCE.md`). Nothing committed, staged or
pushed; the 32 MB annex PDF remains untracked reference material.

## 1. Coordinate frame and registration

- Project origin: **North Gate (33) threshold**, UTM (612932, 9634249)
  WGS 84 read from the p2 sheet grid. +X east, +Z south (Ani convention).
- Wall circuits traced on the 300 dpi p2 sheet (orange machine scans +
  row/column runs, grid-crop reads); p6/p7 central-area features registered
  relatively (Umeyama similarity on label anchors + p2 grid anchors, residuals
  6–17 m). Sheet datums are never mixed absolutely (p6/p7 are Arc 1960).
- Confidence: wall lines **class B ±10–25 m**; Great Mosque / southern-band
  pocket class C. Survey extents (project): inner wall x −167…150,
  z 31…347; outer x −255…261, z −18…495 (irregular, not rectangles).

## 2. What was built

- **Terrain** (`GediTerrainGeometry.ts`, single `groundHeight` authority in
  `gediLayout.ts`): designed interpretation — damped undulation inside the
  walls, settlement dome, forest-floor roughness outside, graded streets,
  level pads, palace/scissors sunken-court depressions. **No elevations
  exist in the annex**; all heights are flagged game interpretations.
- **Walls** (`GediBlockout.tsx`): both circuits as collided coral-rag masses
  (outer thick 1.3 m / base 4.4 m; inner 1.1 m / 3.6 m — interpretations),
  ≤11 m chunks (≤4 m near gates), gate gaps cut at span boundaries, seeded
  breaches (~12% outer / ~16% inner, never within 14 m of gates) with dark
  rubble. **357 chunks, 367 AABB colliders** (padded convention
  base−3 … height+3). Wall tops are **not** enterable in P2.
- **Gates (documented only):** North Gate 33 (9,0,w5), East Gate 25
  (150,254,w4), South Inner Gate 36 (28,334,w4). The sheet shows the inner
  wall joined to the outer bastion at the NE junction; P2 opens it as
  `gedi-inner-ne-gate` (12,81,w4) so the North Gate route functions —
  **flagged interpretation for P3 survey review**.
- **Pads:** 20 reserved footprints (Great Mosque complex 40×30 m at
  (−32,164), Palace 42×28 m at (−110,121), etc.); architecture is P3+.
- **Arrival:** spawn on the NE modern approach (285,70, yaw 0.732),
  entrance posts + approach street to the North Gate.
  `WALK_BOUNDS {minX:-292, maxX:308, minZ:-48, maxZ:538}`.
- **Vegetation:** coastal-forest margin (boundary ring outside the outer
  wall + clearing mosaic inside), instanced grass/shrubs/trees.
- **Streaming** (case-04 pattern, no new system): 512 m terrain tiles
  ±1024 m (16) + critical outer ring/streets; walls in 8 arc-quarter
  sections + pads/entrance sections; 300 m vegetation cells; critical
  shared section (coral texture + vegetation geometries).
  Legacy `?noStream` / `?streamAll` twins retained.
- **Shell:** `GediShell` (landmarks A–H, generic tablet until P7,
  `preset="gedi"`, `__gedi` diagnostics bridge, expedition return via
  `withdrawExpedition`). Additive shared registrations only:
  `"gedi"` post preset + optics + cinematic entry, `case-07` rendering
  profile, `"gedi"` surface-audio scene (`gedi-coral`).

## 3. Traversal verification (in-browser, dev :3000)

Route teleports all grounded with feetY exactly on `groundHeight`:
outside North Gate (9,−16), strip (9,12), before NE inner gate (12,66),
inner city (10,96), (−6,140), Great Mosque pad, Palace pad, inside East
Gate (138,254), between-walls east (205,254), SW bounds corner (−240,480).

Driven walks (keyboard input through the shared locomotion):

| Test | Result |
|---|---|
| Walk north into outer wall at (−85.5,−1) | Blocked at z=−4.62 (wall centre −8.5) ✓ |
| North Gate axis (14.5,−2.6)→init | Reached (5.87,1.56), past gate centre (9,0) ✓ |
| Inner NE gate axis (15,77)→ | Reached (9.31,84.62), past (12,81) into city ✓ |
| East Gate axis (157,254.6)→ | Reached (148.73,253.85), past (150,254) ✓ |
| South Inner Gate axis (30.1,340.7)→ | Reached (27.18,331.59), past (28,334) ✓ |

F7 classification (`window.__traversalDebug`): clean strip floor —
supported, traction 0.82, slip ~0, walk/step-up eligible; at the outer
wall base — passage 0.34 m, obstacle present at 0.32 m, top unsupported
(no wall-walk in P2, as designed); forest margin SW corner — supported,
slip 0.01. No case-specific traversal rules were written; all limits come
from the shared standard.

### Defects found and fixed during P2 verification

1. **Gate passages sealed by colliders.** Square AABBs at diagonal-gate
   jambs (3×3 m) covered the passage. Fixed in `gediLayout.ts`: jambs
   offset to `width/2+0.95`, colliders are rotated-rect AABBs of the
   (thick+0.5) footprint, visual jambs resized to match.
2. **NE junction gate direction sign.** `dirZ` was −15 (from ΔN);
   project +Z is south, correct value +15. Jambs/lintel were mirrored
   across the passage.
3. **Near-gate chunk AABB bulge.** Rotated end-chunk AABBs still crossed
   the NE approach. Fixed: gate cuts widened by 1.6 m/side (jambs cover
   the extra cut; clear width between jamb faces ≥ nominal) and chunks
   within 15 m of a gate subdivided to ≤4 m.
4. **F7 overlay crash (shared, pre-existing).** Enabling F7 crashed every
   terrain case with `R3F: Strong is not part of the THREE namespace!` —
   reproduced as a control in Ani (case-04) before fixing. Cause:
   `TraversalDebugOverlay` rendered its DOM panel with JSX inside the R3F
   Canvas, so `div`/`strong` were reconciled as THREE objects. Fixed
   dev-only in `TraversalDebugOverlay.tsx`: the panel is now built
   imperatively (`document.createElement`); hooks moved above the early
   return. Verified working in both Ani and Gedi afterwards.

## 4. Required checks

| Check | Result |
|---|---|
| `npx tsc --noEmit -p tsconfig.json` | clean |
| `npm run build` | clean (dev server stopped for build, restarted after) |
| `npm test` | 355/355 |
| `verify:movement` / `verify:advanced` / `verify:terrain` | 85/85 · 57/57 · 10/10 |
| `verify-expedition.mjs` | 35/35 |
| `verify-adapters.mjs` | 30/30 (one intermittent 29/30 run; clean on reruns) |

In-browser captures (gitignored evidence):
`artifacts/captures/verification/case07-p2/` — spawn approach, North Gate
outside, strip with F7 panel, inner-city wide, East Gate inside,
between-walls east, Palace pad, Great Mosque pad, south wall.

## 5. Known limitations / carried risks

- Wall/terrain heights, breach pattern and the NE junction opening are
  interpretations (no elevations or per-segment survival data in the
  annex); wall lines class B ±10–25 m. Revisit at P3 survey review.
- Blockout visuals are flat and dark by design at this phase (sepia
  twilight, untextured trim reads pale under flashlight); materials,
  canopy density and legibility are the P6 pass.
- Teleporting the walker inside a collider is not resolved until the
  player next moves (shared locomotion behaviour, also true in Ani);
  driven-walk collision is unaffected.
- `__gedi.stats()` draw-call/triangle fields read the composer's last
  direct render (1 call) because post-processing resets `gl.info`;
  geometry/texture counts remain meaningful.
- First Great Mosque pocket (22) access remains unresolved (class C).

## 6. Files

New: `components/case07/*` (19 modules), `public/images/gedi-field-atlas.svg`.
Modified (additive registrations P1+P2): `lib/caseRoutes.ts`,
`lib/expedition/types.ts`, `lib/framework/traversal/movementCapabilities.ts`,
`lib/archive/records/archiveRecords.ts`,
`components/archive/ArchiveFieldTravel.tsx`, `components/shell/GameShell.tsx`,
`scripts/verification/case-identity.test.mjs`,
`components/shared/PostProcessProfiles.ts`,
`components/shared/SharedPostProcessing.tsx`,
`components/shared/InvestigatorSurfaceAudio.ts`,
`lib/cinematics/cinematicSettings.ts`,
`lib/rendering/caseRenderingProfiles.ts`, and the dev-only F7 fix in
`components/shared/traversal/TraversalDebugOverlay.tsx`.

**Next:** P3 — Palace complex + Grand Mosque (Tier 1) on this footprint.
Stopping here per phase boundary.
