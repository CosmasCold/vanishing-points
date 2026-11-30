// Interactive architectural survey at ceiling height for the Greater Archive.
// One authoritative, portable SVG source for the running game and the static verification sheet.
// Derived in full from the authoritative case plan so no separate floor plan is maintained.

import type { Vector3 } from "three";


// -----------------------------------------------------------------------------
// Authoritative scale
// -----------------------------------------------------------------------------
const METERS_PER_PIXEL = 12.545229935626843;

export const ARCHIVE_FLOOR_HEIGHT_METERS = 3.60;
export const ARCHIVE_CEILING_HEIGHT_METERS = 3.60;
export const ARCHIVE_CEILING_HEIGHT_PIXELS =
  (ARCHIVE_CEILING_HEIGHT_METERS / METERS_PER_PIXEL) * 400;

export const ARCHIVE_CEILING_FOCAL_PIXELS = ARCHIVE_CEILING_HEIGHT_PIXELS;
export const ARCHIVE_CEILING_FOCAL_METERS = ARCHIVE_CEILING_HEIGHT_METERS;

// map pan relative to the player (meters) — used at runtime and mirrored in the test for
// the same ceiling-height satellite view
export const ARCHIVE_MAP_PAN_CENTER_X = -3.5;
export const ARCHIVE_MAP_PAN_CENTER_Y = 10.645;
export const ARCHIVE_MAP_PAN_CENTER_Z = 16.149;

// -----------------------------------------------------------------------------
// Subcanvas raster
// p1 or A: modern archive drawing
// p1 section: canonical raars-sale archive drawing at the modern plan scale
// layout: ceiling probe covers the whole archive. It is aligned to the centre of the plan.
// subcanvas: 1120 × 1120 px
//         1120 × 758 px
//         viewBox = "0 0 1120 1120"



