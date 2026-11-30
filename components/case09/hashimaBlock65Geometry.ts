import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { SCALE } from "./hashimaScale";

// =========================================================================
// BLOCK 65 — 65号棟 (1945 north / 1949 east / 1958 south) + Hashima Park
//
// Everything here is authored as flat-shaded structural solids that are merged
// per material. Box normals are deliberately NOT recomputed after merging: the
// faces must stay crisp, otherwise the whole building shades like one soft
// blob.
// =========================================================================

const FLOOR_H = 3.15;
// Clear door head above the local floor: never below the player's head height.
const DOOR_H = SCALE.DOOR_CLEAR_H;
const BASE_Y = 4.0;
const ROOF_Y = BASE_Y + 9 * FLOOR_H; // 32.35
const TOP_Y = ROOF_Y + FLOOR_H; // 35.50 — stepped 10F roof

// Footprints. These are canonical: collision, interior plans and the bridge
// decks are all keyed to them, so they must never drift.
const NW = { x0: -39.0, x1: 6.0, z0: -184.5, z1: -167.0 };
const EW = { x0: -8.0, x1: 9.5, z0: -184.5, z1: -125.0 };
const SW = { x0: -41.0, x1: 2.0, z0: -139.0, z1: -120.0 };
const F10 = { x0: -38.5, x1: -2.0, z0: -136.0, z1: -123.0 };
const CY = { x0: -38.5, x1: -8.0, z0: -167.0, z1: -139.0 };
// Stair cores as built by the interior plan (SE and NE of the east spine).
const STAIR_SE = { x: 1.9, z: -133.5 };
const STAIR_NE = { x: 1.9, z: -177.0 };

const h1 = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

type Buf = THREE.BufferGeometry;

function newParts() {
  const parts: Buf[] = [];
  const put = (g: Buf) => {
    parts.push(g);
    return g;
  };
  return { parts, put };
}

/** Axis-aligned box; rotation applied before translation. */
function box(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  ry = 0,
  rx = 0,
  rz = 0,
): Buf {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rz) g.rotateZ(rz);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return g;
}

/** Merge without touching normals — keeps every structural edge hard. */
function merge(parts: Buf[]): Buf {
  const clean = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const merged = mergeGeometries(clean, false) ?? clean[0];
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Horizontal wall (runs along X) pierced by rectangular holes.
 * Holes are [x0, x1, y0, y1] in world space. Each opening gets a sill, a
 * header and two jamb reveals, so it reads as a punched opening rather than
 * a missing panel.
 */
function wallX(
  parts: Buf[],
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z: number,
  th: number,
  holes: [number, number, number, number][] = [],
) {
  const hs = [...holes].sort((a, b) => a[0] - b[0]);
  let cursor = x0;
  for (const [hx0, hx1, hy0, hy1] of hs) {
    if (hx0 > cursor + 0.001) {
      parts.push(box(hx0 - cursor, y1 - y0, th, (cursor + hx0) / 2, (y0 + y1) / 2, z));
    }
    if (hy0 > y0 + 0.001) {
      parts.push(box(hx1 - hx0, hy0 - y0, th, (hx0 + hx1) / 2, (y0 + hy0) / 2, z));
    }
    if (hy1 < y1 - 0.001) {
      parts.push(box(hx1 - hx0, y1 - hy1, th, (hx0 + hx1) / 2, (hy1 + y1) / 2, z));
    }
    // reveals sit slightly proud of the wall face on both sides
    for (const jx of [hx0 + 0.035, hx1 - 0.035]) {
      parts.push(box(0.07, hy1 - hy0, th + 0.08, jx, (hy0 + hy1) / 2, z));
    }
    cursor = hx1;
  }
  if (cursor < x1 - 0.001) {
    parts.push(box(x1 - cursor, y1 - y0, th, (cursor + x1) / 2, (y0 + y1) / 2, z));
  }
}

/** Vertical wall (runs along Z) pierced by rectangular holes. */
function wallZ(
  parts: Buf[],
  z0: number,
  z1: number,
  y0: number,
  y1: number,
  x: number,
  th: number,
  holes: [number, number, number, number][] = [],
) {
  const hs = [...holes].sort((a, b) => a[0] - b[0]);
  let cursor = z0;
  for (const [hz0, hz1, hy0, hy1] of hs) {
    if (hz0 > cursor + 0.001) {
      parts.push(box(th, y1 - y0, hz0 - cursor, x, (y0 + y1) / 2, (cursor + hz0) / 2));
    }
    if (hy0 > y0 + 0.001) {
      parts.push(box(th, hy0 - y0, hz1 - hz0, x, (y0 + hy0) / 2, (hz0 + hz1) / 2));
    }
    if (hy1 < y1 - 0.001) {
      parts.push(box(th, y1 - hy1, hz1 - hz0, x, (hy1 + y1) / 2, (hz0 + hz1) / 2));
    }
    for (const jz of [hz0 + 0.035, hz1 - 0.035]) {
      parts.push(box(th + 0.08, hy1 - hy0, 0.07, x, (hy0 + hy1) / 2, jz));
    }
    cursor = hz1;
  }
  if (cursor < z1 - 0.001) {
    parts.push(box(th, y1 - y0, z1 - cursor, x, (y0 + y1) / 2, (cursor + z1) / 2));
  }
}

/** Timber window/door frame lining inside a punched opening (runs along X). */
function frameX(
  parts: Buf[],
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z: number,
  mullions = 1,
) {
  const w = 0.075;
  parts.push(box(x1 - x0, w * 1.6, 0.12, (x0 + x1) / 2, y1 - w, z)); // head
  parts.push(box(x1 - x0, w, 0.16, (x0 + x1) / 2, y0 + w / 2, z)); // sill
  parts.push(box(w, y1 - y0, 0.12, x0 + w / 2, (y0 + y1) / 2, z));
  parts.push(box(w, y1 - y0, 0.12, x1 - w / 2, (y0 + y1) / 2, z));
  for (let m = 1; m <= mullions; m++) {
    const mx = x0 + ((x1 - x0) * m) / (mullions + 1);
    parts.push(box(0.05, y1 - y0, 0.09, mx, (y0 + y1) / 2, z));
  }
}

function frameZ(
  parts: Buf[],
  z0: number,
  z1: number,
  y0: number,
  y1: number,
  x: number,
  mullions = 1,
) {
  const w = 0.075;
  parts.push(box(0.12, w * 1.6, z1 - z0, x, y1 - w, (z0 + z1) / 2));
  parts.push(box(0.16, w, z1 - z0, x, y0 + w / 2, (z0 + z1) / 2));
  parts.push(box(0.12, y1 - y0, w, x, (y0 + y1) / 2, z0 + w / 2));
  parts.push(box(0.12, y1 - y0, w, x, (y0 + y1) / 2, z1 - w / 2));
  for (let m = 1; m <= mullions; m++) {
    const mz = z0 + ((z1 - z0) * m) / (mullions + 1);
    parts.push(box(0.09, y1 - y0, 0.05, x, (y0 + y1) / 2, mz));
  }
}

/** Steel pipe railing along X: continuous top/mid rail with evenly set posts. */
function railX(
  parts: Buf[],
  x0: number,
  x1: number,
  y: number,
  z: number,
  height = 1.05,
  spacing = 1.15,
) {
  parts.push(box(x1 - x0, 0.055, 0.055, (x0 + x1) / 2, y + height, z));
  parts.push(box(x1 - x0, 0.035, 0.035, (x0 + x1) / 2, y + height * 0.52, z));
  for (let x = x0 + spacing * 0.5; x < x1; x += spacing) {
    parts.push(box(0.055, height, 0.055, x, y + height / 2, z));
  }
  // end standards, slightly heavier
  for (const ex of [x0 + 0.04, x1 - 0.04]) {
    parts.push(box(0.07, height, 0.07, ex, y + height / 2, z));
  }
}

function railZ(
  parts: Buf[],
  z0: number,
  z1: number,
  y: number,
  x: number,
  height = 1.05,
  spacing = 1.15,
) {
  parts.push(box(0.055, 0.055, z1 - z0, x, y + height, (z0 + z1) / 2));
  parts.push(box(0.035, 0.035, z1 - z0, x, y + height * 0.52, (z0 + z1) / 2));
  for (let z = z0 + spacing * 0.5; z < z1; z += spacing) {
    parts.push(box(0.055, height, 0.055, x, y + height / 2, z));
  }
  for (const ez of [z0 + 0.04, z1 - 0.04]) {
    parts.push(box(0.07, height, 0.07, x, y + height / 2, ez));
  }
}

/** Slab with a drip lip and a chamfered edge band, typical postwar RC. */
function slab(
  parts: Buf[],
  w: number,
  d: number,
  x: number,
  y: number,
  z: number,
  lipAxis: "x" | "z" | "all" = "all",
) {
  parts.push(box(w, 0.26, d, x, y - 0.13, z));
  if (lipAxis === "x" || lipAxis === "all") {
    parts.push(box(w, 0.07, 0.1, x, y - 0.28, z - d / 2 - 0.03));
    parts.push(box(w, 0.07, 0.1, x, y - 0.28, z + d / 2 + 0.03));
  }
  if (lipAxis === "z" || lipAxis === "all") {
    parts.push(box(0.1, 0.07, d, x - w / 2 - 0.03, y - 0.28, z));
    parts.push(box(0.1, 0.07, d, x + w / 2 + 0.03, y - 0.28, z));
  }
}

/** Concrete laundry sink / washing trough set against a gallery wall. */
function laundrySink(parts: Buf[], x: number, y: number, z: number, ry = 0) {
  const g: Buf[] = [];
  g.push(box(0.85, 0.09, 0.5, 0, 0.74, 0));
  g.push(box(0.85, 0.09, 0.5, 0, 0.36, 0));
  g.push(box(0.09, 0.38, 0.5, -0.38, 0.55, 0));
  g.push(box(0.09, 0.38, 0.5, 0.38, 0.55, 0));
  g.push(box(0.85, 0.38, 0.06, 0, 0.55, -0.22));
  g.push(box(0.76, 0.04, 0.4, 0, 0.38, 0));
  g.push(box(0.05, 0.26, 0.05, -0.24, 0.85, -0.16)); // tap
  for (const t of g) {
    if (ry) t.rotateY(ry);
    t.translate(x, y, z);
    parts.push(t);
  }
}

/** Rusted laundry pole across a balcony. */
function laundryPole(parts: Buf[], x0: number, x1: number, y: number, z: number) {
  const g = new THREE.CylinderGeometry(0.028, 0.028, x1 - x0, 6);
  g.rotateZ(Math.PI / 2);
  g.translate((x0 + x1) / 2, y, z);
  parts.push(g);
}

// =========================================================================
// 1. REINFORCED CONCRETE SUPERSTRUCTURE
// =========================================================================
export function createBlock65ConcreteGeometry(): THREE.BufferGeometry {
  const { parts } = newParts();
  const nwLen = NW.x1 - NW.x0;
  const nwDepth = NW.z1 - NW.z0;
  const ewLen = EW.z1 - EW.z0;
  const ewW = EW.x1 - EW.x0;
  const swLen = SW.x1 - SW.x0;
  const swDepth = SW.z1 - SW.z0;

  // ---------------------------------------------------------------------
  // NORTH WING (1945) — exterior access gallery on the sea (north) side,
  // private balconies facing the courtyard on the south side.
  // ---------------------------------------------------------------------
  const bayNW = 3.75;
  const baysNW = Math.round(nwLen / bayNW); // 12

  // Foundation plinth + basement openings on the sea side
  parts.push(box(nwLen + 0.6, 1.1, nwDepth + 0.6, (NW.x0 + NW.x1) / 2, BASE_Y - 0.55, (NW.z0 + NW.z1) / 2));
  for (let b = 0; b < baysNW; b++) {
    const x = NW.x0 + b * bayNW + bayNW / 2;
    if (b % 3 === 1) continue;
    parts.push(box(1.15, 0.9, 0.3, x, BASE_Y - 0.55, NW.z0 - 0.28)); // basement vent
  }

  for (let f = 0; f <= 9; f++) {
    const fy = BASE_Y + f * FLOOR_H;
    // main slab — also the ceiling of the floor below
    slab(parts, nwLen, nwDepth, (NW.x0 + NW.x1) / 2, fy, (NW.z0 + NW.z1) / 2);

    if (f === 9) continue;

    // ---- North (sea) elevation: open access gallery ----
    const gz = NW.z0 - 0.9; // gallery centre line
    parts.push(box(nwLen - 1.2, 0.2, 1.8, (NW.x0 + NW.x1) / 2, fy - 0.1, gz));
    parts.push(box(nwLen - 1.2, 0.16, 0.14, (NW.x0 + NW.x1) / 2, fy - 0.22, NW.z0 - 1.78)); // drip
    // gallery edge: low kerb + pipe rail (1945 pattern)
    parts.push(box(nwLen - 1.2, 0.28, 0.16, (NW.x0 + NW.x1) / 2, fy + 0.14, NW.z0 - 1.78));
    railX(parts, NW.x0 + 0.8, NW.x1 - 0.8, fy + 0.28, NW.z0 - 1.78, 0.86, 1.25);
    // gallery soffit beams
    for (let x = NW.x0 + 1.5; x < NW.x1 - 1; x += 3.75) {
      parts.push(box(0.18, 0.26, 1.6, x, fy - 0.26, gz));
    }
    // gallery wall: unit doors + kitchen window per bay
    const holes: [number, number, number, number][] = [];
    for (let b = 0; b < baysNW; b++) {
      const bx = NW.x0 + b * bayNW;
      if (b % 4 === 2) {
        holes.push([bx + 0.55, bx + 2.5, fy + 0.95, fy + 2.45]); // wider kitchen window
      } else {
        holes.push([bx + 0.5, bx + 1.4, fy + 0.02, fy + DOOR_H]); // entry door
        holes.push([bx + 2.35, bx + 3.3, fy + 0.95, fy + 2.2]); // window
      }
    }
    wallX(parts, NW.x0, NW.x1, fy, fy + FLOOR_H, NW.z0 + 0.15, 0.3, holes);
    for (let b = 0; b < baysNW; b++) {
      const bx = NW.x0 + b * bayNW;
      frameX(parts, bx + 0.5, bx + 1.4, fy + 0.02, fy + DOOR_H, NW.z0 + 0.16, 1);
      if (b % 4 !== 2) {
        frameX(parts, bx + 2.35, bx + 3.3, fy + 0.95, fy + 2.2, NW.z0 + 0.16, 1);
      }
    }
    // laundry sinks, a few bays only, set against the corridor wall
    for (let b = 1; b < baysNW; b += 4) {
      laundrySink(parts, NW.x0 + b * bayNW + 2.5, fy, NW.z0 - 0.34, 0);
    }

    // ---- South (courtyard) elevation: private balcony per unit ----
    const bz = NW.z1 + 0.75;
    for (let b = 0; b < baysNW; b++) {
      const bx = NW.x0 + b * bayNW;
      // balcony slab + soffit brackets
      parts.push(box(bayNW - 0.1, 0.2, 1.55, bx + bayNW / 2, fy - 0.1, bz));
      parts.push(box(bayNW - 0.1, 0.08, 0.12, bx + bayNW / 2, fy - 0.24, NW.z1 + 1.55));
      for (const cx of [bx + 0.55, bx + bayNW - 0.55]) {
        parts.push(box(0.15, 0.22, 0.55, cx, fy - 0.26, NW.z1 + 0.38, 0, -0.55));
      }
      // 1945 pattern: solid parapet with a steel top rail. Two bays per floor
      // have lost their parapet entirely — a genuine collapse, not decoration.
      const fallen = b === 4 || (b === 9 && f % 2 === 0);
      if (!fallen) {
        parts.push(box(bayNW - 0.1, 0.92, 0.14, bx + bayNW / 2, fy + 0.46, NW.z1 + 1.44));
        parts.push(box(bayNW - 0.1, 0.07, 0.24, bx + bayNW / 2, fy + 0.955, NW.z1 + 1.44)); // coping
        railX(parts, bx + 0.15, bx + bayNW - 0.15, fy + 0.99, NW.z1 + 1.44, 0.4, 0.95);
      } else {
        // stub of parapet left at each end, broken edge between
        parts.push(box(0.55, 0.92, 0.14, bx + 0.28, fy + 0.46, NW.z1 + 1.44));
        parts.push(box(0.4, 0.5, 0.14, bx + bayNW - 0.25, fy + 0.25, NW.z1 + 1.44));
        parts.push(box(0.5, 0.22, 0.16, bx + bayNW - 0.5, fy + 0.6, NW.z1 + 1.4, 0.3, 0.35));
      }
      // dividing wall between neighbouring flats
      if (b % 2 === 0) {
        parts.push(box(0.14, FLOOR_H - 0.02, 1.55, bx, fy + (FLOOR_H - 0.02) / 2, bz));
      }
      laundryPole(parts, bx + 0.35, bx + bayNW - 0.35, fy + 1.85, NW.z1 + 1.15);
    }
    // courtyard wall with sliding-door openings
    const southHoles: [number, number, number, number][] = [];
    for (let b = 0; b < baysNW; b++) {
      const bx = NW.x0 + b * bayNW;
      if (b % 5 === 3) {
        southHoles.push([bx + 0.45, bx + 2.6, fy + 0.02, fy + DOOR_H]); // collapsed opening, no frame
      } else {
        southHoles.push([bx + 0.6, bx + 2.85, fy + 0.03, fy + DOOR_H]);
      }
    }
    wallX(parts, NW.x0, NW.x1, fy, fy + FLOOR_H, NW.z1 - 0.15, 0.3, southHoles);
    for (let b = 0; b < baysNW; b++) {
      const bx = NW.x0 + b * bayNW;
      if (b % 5 === 3) continue;
      frameX(parts, bx + 0.6, bx + 2.85, fy + 0.03, fy + DOOR_H, NW.z1 - 0.15, 2);
    }
  }

  // North wing end walls
  const nwWestHoles: [number, number, number, number][] = [];
  for (let f = 0; f < 9; f++) {
    for (const wz of [NW.z0 + 4.5, NW.z0 + 9.5, NW.z0 + 14.0]) {
      nwWestHoles.push([wz - 0.45, wz + 0.45, BASE_Y + f * FLOOR_H + 1.05, BASE_Y + f * FLOOR_H + 2.25]);
    }
  }
  wallZ(parts, NW.z0, NW.z1, BASE_Y, ROOF_Y, NW.x0, 0.55, nwWestHoles);
  for (const f of [0, 2, 4, 6, 8]) {
    for (const wz of [NW.z0 + 4.5, NW.z0 + 9.5, NW.z0 + 14.0]) {
      parts.push(box(0.3, 0.09, 1.05, NW.x0 - 0.15, BASE_Y + f * FLOOR_H + 1.02, wz));
    }
  }
  // east end is the shared corner with the east wing — solid
  wallZ(parts, NW.z0, NW.z1, BASE_Y, ROOF_Y, NW.x1, 0.55);
  // courtyard-facing west return
  parts.push(box(0.55, ROOF_Y - BASE_Y, 0.4, NW.x0, (BASE_Y + ROOF_Y) / 2, NW.z1 - 0.2));
  for (const wz of [NW.z0 + 2.0, NW.z0 + 15.0]) {
    const dp = new THREE.CylinderGeometry(0.07, 0.07, ROOF_Y - BASE_Y, 8);
    dp.translate(NW.x0 - 0.34, (BASE_Y + ROOF_Y) / 2, wz);
    parts.push(dp);
  }

  // ---------------------------------------------------------------------
  // EAST WING (1949) — courtyard galleries on the west, flats facing the
  // rock ridge on the east.
  // ---------------------------------------------------------------------
  const bayEW = 3.5;
  const baysEW = Math.round(ewLen / bayEW); // 17

  for (let f = 0; f <= 9; f++) {
    const fy = BASE_Y + f * FLOOR_H;
    slab(parts, ewW, ewLen, (EW.x0 + EW.x1) / 2, fy, (EW.z0 + EW.z1) / 2);
    if (f === 9) continue;

    // ---- West (courtyard) gallery ----
    parts.push(box(1.8, 0.2, ewLen - 1.2, EW.x0 - 0.9, fy - 0.1, (EW.z0 + EW.z1) / 2));
    parts.push(box(0.12, 0.08, ewLen - 1.2, EW.x0 - 1.78, fy - 0.24, (EW.z0 + EW.z1) / 2));
    // 1949 pattern: continuous pipe railing, no parapet
    parts.push(box(0.16, 0.22, ewLen - 1.2, EW.x0 - 1.72, fy + 0.11, (EW.z0 + EW.z1) / 2));
    railZ(parts, EW.z0 + 0.8, EW.z1 - 0.8, fy + 0.22, EW.x0 - 1.72, 0.82, 1.2);
    // gallery cross beams and columns
    for (let k = 0; k <= baysEW; k++) {
      const z = EW.z0 + k * bayEW;
      parts.push(box(1.7, 0.24, 0.2, EW.x0 - 0.85, fy - 0.24, z));
      parts.push(box(0.3, FLOOR_H, 0.3, EW.x0 - 1.62, fy + FLOOR_H / 2, z));
    }
    // corridor wall: doors and kitchen windows to the units
    const holes: [number, number, number, number][] = [];
    for (let k = 0; k < baysEW; k++) {
      const z = EW.z0 + k * bayEW;
      holes.push([z + 0.5, z + 1.35, fy + 0.02, fy + DOOR_H]);
      holes.push([z + 2.2, z + 3.1, fy + 1.0, fy + DOOR_H]);
    }
    wallZ(parts, EW.z0, EW.z1, fy, fy + FLOOR_H, EW.x0 + 0.15, 0.3, holes);
    for (let k = 0; k < baysEW; k++) {
      const z = EW.z0 + k * bayEW;
      frameZ(parts, z + 0.5, z + 1.35, fy + 0.02, fy + DOOR_H, EW.x0 + 0.16, 1);
      frameZ(parts, z + 2.2, z + 3.1, fy + 1.0, fy + DOOR_H, EW.x0 + 0.16, 1);
    }
    for (let k = 1; k < baysEW; k += 4) {
      laundrySink(parts, EW.x0 - 0.55, fy, EW.z0 + k * bayEW + 1.7, Math.PI / 2);
    }
    const poleZ = new THREE.CylinderGeometry(0.028, 0.028, 12, 6);
    poleZ.rotateX(Math.PI / 2);
    poleZ.translate(EW.x0 - 1.0, fy + 1.9, EW.z0 + 10);
    parts.push(poleZ);

    // ---- East (rock) elevation: punched windows ----
    const eHoles: [number, number, number, number][] = [];
    for (let k = 0; k < baysEW; k++) {
      const z = EW.z0 + k * bayEW;
      if (k % 5 === 2) {
        eHoles.push([z + 0.6, z + 2.9, fy + 0.9, fy + 2.3]); // wide bay, later alteration
      } else {
        eHoles.push([z + 0.85, z + 2.55, fy + 0.95, fy + 2.25]);
      }
    }
    wallZ(parts, EW.z0, EW.z1, fy, fy + FLOOR_H, EW.x1 - 0.15, 0.3, eHoles);
    for (let k = 0; k < baysEW; k++) {
      const z = EW.z0 + k * bayEW;
      frameZ(parts, z + 0.85, z + 2.55, fy + 0.95, fy + 2.25, EW.x1 - 0.16, 1);
    }
    // shallow exterior sills
    for (let k = 0; k < baysEW; k++) {
      const z = EW.z0 + k * bayEW;
      parts.push(box(0.22, 0.08, 1.8, EW.x1 + 0.04, fy + 0.9, z + 1.7));
    }
  }

  // East wing ends
  wallX(parts, EW.x0, EW.x1, BASE_Y, ROOF_Y, EW.z0, 0.55);
  // south end wall of the east wing, with the spine entrance and stair windows
  wallX(parts, EW.x0, EW.x1, BASE_Y, ROOF_Y, EW.z1 - 0.2, 0.3, [
    [-4.2, -2.6, BASE_Y + 0.1, BASE_Y + 2.3],
    [-4.2, -2.6, BASE_Y + FLOOR_H + 0.1, BASE_Y + FLOOR_H + 2.3],
    [-1.2, 0.2, BASE_Y + 2 * FLOOR_H + 1.0, BASE_Y + 2 * FLOOR_H + 2.3],
    [-1.2, 0.2, BASE_Y + 4 * FLOOR_H + 1.0, BASE_Y + 4 * FLOOR_H + 2.3],
  ]);

  // ---------------------------------------------------------------------
  // SOUTH WING (1958) — regular modular bays, paired fins, private
  // balconies to both the courtyard and the sea.
  // ---------------------------------------------------------------------
  const baySW = 3.5;
  const baysSW = Math.round(swLen / baySW); // 12
  // plinth (the south wing stands on the lower terrace)
  parts.push(box(swLen + 0.5, 0.9, swDepth + 0.5, (SW.x0 + SW.x1) / 2, BASE_Y - 0.45, (SW.z0 + SW.z1) / 2));

  for (let f = 0; f <= 9; f++) {
    const fy = BASE_Y + f * FLOOR_H;
    slab(parts, swLen, swDepth, (SW.x0 + SW.x1) / 2, fy, (SW.z0 + SW.z1) / 2);
    if (f === 9) continue;

    for (const side of ["n", "s"] as const) {
      const cz = side === "n" ? SW.z0 - 0.8 : SW.z1 + 0.8;
      const faceZ = side === "n" ? SW.z0 : SW.z1;
      // one cantilevered balcony per bay
      for (let b = 0; b < baysSW; b++) {
        const bx = SW.x0 + b * baySW;
        parts.push(box(baySW - 0.15, 0.2, 1.6, bx + baySW / 2, fy - 0.1, cz));
        parts.push(box(baySW - 0.15, 0.08, 0.12, bx + baySW / 2, fy - 0.26, cz + (side === "n" ? -0.75 : 0.75)));
        // 1958 vertical fin between bays
        parts.push(box(0.12, FLOOR_H - 0.02, 1.6, bx, fy + (FLOOR_H - 0.02) / 2, cz));
        // slim steel rail with concrete kerb
        parts.push(box(baySW - 0.15, 0.24, 0.12, bx + baySW / 2, fy + 0.12, cz + (side === "n" ? -0.74 : 0.74)));
        railX(parts, bx + 0.1, bx + baySW - 0.1, fy + 0.24, cz + (side === "n" ? -0.74 : 0.74), 0.82, 1.0);
      }
      // wall with sliding doors, wider than the north wing's
      const holes: [number, number, number, number][] = [];
      for (let b = 0; b < baysSW; b++) {
        const bx = SW.x0 + b * baySW;
        holes.push([bx + 0.4, bx + 2.9, fy + 0.03, fy + DOOR_H]);
      }
      if (side === "n") {
        wallX(parts, SW.x0, SW.x1, fy, fy + FLOOR_H, faceZ + 0.15, 0.3, holes);
      } else {
        wallX(parts, SW.x0, SW.x1, fy, fy + FLOOR_H, faceZ - 0.15, 0.3, holes);
      }
      for (let b = 0; b < baysSW; b++) {
        const bx = SW.x0 + b * baySW;
        frameX(parts, bx + 0.4, bx + 2.9, fy + 0.03, fy + DOOR_H, faceZ + (side === "n" ? 0.15 : -0.15), 2);
      }
    }
  }
  const swWestHoles: [number, number, number, number][] = [];
  for (let f = 0; f < 9; f++) {
    for (const wz of [SW.z0 + 4.5, SW.z0 + 9.0, SW.z0 + 14.0]) {
      swWestHoles.push([wz - 0.42, wz + 0.42, BASE_Y + f * FLOOR_H + 1.1, BASE_Y + f * FLOOR_H + 2.25]);
    }
  }
  wallZ(parts, SW.z0, SW.z1, BASE_Y, ROOF_Y, SW.x0, 0.55, swWestHoles);
  wallZ(parts, SW.z0, SW.z1, BASE_Y, ROOF_Y, SW.x1, 0.55);

  // ---------------------------------------------------------------------
  // STEPPED 10th FLOOR (1958 "New 65") — X -38.5..-2, Z -136..-123
  // ---------------------------------------------------------------------
  const f10Len = F10.x1 - F10.x0;
  const f10Depth = F10.z1 - F10.z0;
  slab(parts, f10Len + 0.6, f10Depth + 0.6, (F10.x0 + F10.x1) / 2, TOP_Y, (F10.z0 + F10.z1) / 2);
  for (const at of [F10.z0, F10.z1]) {
    const holes: [number, number, number, number][] = [];
    for (let x = F10.x0 + 0.9; x < F10.x1 - 1.4; x += 3.6) {
      holes.push([x, x + 2.0, ROOF_Y + 0.95, ROOF_Y + 2.35]);
    }
    wallX(parts, F10.x0, F10.x1, ROOF_Y, ROOF_Y + FLOOR_H, at, 0.4, holes);
    for (let x = F10.x0 + 0.9; x < F10.x1 - 1.4; x += 3.6) {
      frameX(parts, x, x + 2.0, ROOF_Y + 0.95, ROOF_Y + 2.35, at, 1);
    }
  }
  for (const at of [F10.x0, F10.x1]) {
    wallZ(parts, F10.z0, F10.z1, ROOF_Y, ROOF_Y + FLOOR_H, at, 0.4);
  }
  // south wing west end: service stair lights and a projecting escape stair

  for (let f = 1; f < 8; f++) {
    parts.push(box(1.1, 0.16, 2.2, SW.x0 - 0.7, BASE_Y + f * FLOOR_H + 0.9, SW.z0 + 10.5));
    parts.push(box(0.8, 0.05, 0.05, SW.x0 - 0.7, BASE_Y + f * FLOOR_H + 1.9, SW.z0 + 9.5));
  }
  // 10F access stair penthouse
  parts.push(box(3.2, 2.8, 4.4, F10.x1 - 3.0, TOP_Y + 1.4, F10.z1 - 3.4));
  parts.push(box(3.5, 0.18, 4.7, F10.x1 - 3.0, TOP_Y + 2.85, F10.z1 - 3.4));

  // ---------------------------------------------------------------------
  // INTERNAL STAIR CORES — dog-leg, aligned to the interior plans
  // ---------------------------------------------------------------------
  for (const core of [STAIR_SE, STAIR_NE]) {
    const { x, z } = core;
    const w = 4.0;
    const d = 4.6;
    // enclosure with landing door at each floor
    for (let f = 0; f < 9; f++) {
      const fy = BASE_Y + f * FLOOR_H;
      wallZ(parts, z - d / 2, z + d / 2, fy, fy + FLOOR_H, x - w / 2, 0.25, [
        [z - 0.9, z + 0.9, fy + 0.02, fy + DOOR_H],
      ]);
      parts.push(box(w, FLOOR_H, 0.25, x, fy + FLOOR_H / 2, z - d / 2));
      parts.push(box(w, FLOOR_H, 0.25, x, fy + FLOOR_H / 2, z + d / 2));
      frameZ(parts, z - 0.9, z + 0.9, fy + 0.02, fy + DOOR_H, x - w / 2, 1);
    }
    // roof penthouse over the core: door, window and vent on the visible faces
    wallZ(parts, z - d / 2, z + d / 2, ROOF_Y, ROOF_Y + 2.4, x - w / 2, 0.3, [
      [z - 1.4, z + 0.2, ROOF_Y + 0.9, ROOF_Y + 2.0],
    ]);
    wallZ(parts, z - d / 2, z + d / 2, ROOF_Y, ROOF_Y + 2.4, x + w / 2, 0.3);
    wallX(parts, x - w / 2, x + w / 2, ROOF_Y, ROOF_Y + 2.4, z - d / 2, 0.3, [
      [x - 0.6, x + 0.6, ROOF_Y + 0.05, ROOF_Y + DOOR_H],
    ]);
    frameX(parts, x - 0.6, x + 0.6, ROOF_Y + 0.05, ROOF_Y + DOOR_H, z - d / 2, 1);
    wallX(parts, x - w / 2, x + w / 2, ROOF_Y, ROOF_Y + 2.4, z + d / 2, 0.3);
    parts.push(box(w + 0.4, 0.18, d + 0.4, x, ROOF_Y + 2.5, z));
    const vent = new THREE.CylinderGeometry(0.18, 0.2, 0.9, 10);
    vent.translate(x + 1.1, ROOF_Y + 3.0, z + 1.2);
    parts.push(vent);
  }

  // ---------------------------------------------------------------------
  // ROOF EDGE: parapet with coping, collapsed section at the NW corner
  // ---------------------------------------------------------------------
  const parapet = (x0: number, x1: number, z: number) => {
    // gap where the parapet has fallen away
    const gap: [number, number] = [x0 + 6.0, x0 + 9.5];
    parts.push(box(gap[0] - x0, 0.95, 0.34, (x0 + gap[0]) / 2, ROOF_Y + 0.475, z));
    parts.push(box(x1 - gap[1], 0.95, 0.34, (gap[1] + x1) / 2, ROOF_Y + 0.475, z));
    parts.push(box(gap[0] - x0, 0.09, 0.42, (x0 + gap[0]) / 2, ROOF_Y + 0.99, z));
    parts.push(box(x1 - gap[1], 0.09, 0.42, (gap[1] + x1) / 2, ROOF_Y + 0.99, z));
    // exposed slab edge across the breach
    parts.push(box(gap[1] - gap[0], 0.3, 0.4, (gap[0] + gap[1]) / 2, ROOF_Y - 0.15, z));
    parts.push(box(0.5, 0.9, 0.5, gap[0], ROOF_Y + 0.2, z - 0.4)); // hanging chunk
  };
  parapet(NW.x0, NW.x1, NW.z0);
  parapet(NW.x0, NW.x1, NW.z1);
  parts.push(box(0.34, 0.95, nwDepth, NW.x0, ROOF_Y + 0.475, (NW.z0 + NW.z1) / 2));
  parts.push(box(0.34, 0.95, ewLen, EW.x1, ROOF_Y + 0.475, (EW.z0 + EW.z1) / 2));
  parts.push(box(ewW, 0.95, 0.34, (EW.x0 + EW.x1) / 2, ROOF_Y + 0.475, EW.z0));
  parts.push(box(ewW, 0.95, 0.34, (EW.x0 + EW.x1) / 2, ROOF_Y + 0.475, EW.z1 - 0.2));
  // south wing roof (10F roof is the stepped block above)
  parts.push(box(swLen, 0.95, 0.34, (SW.x0 + SW.x1) / 2, ROOF_Y + 0.475, SW.z1));
  parts.push(box(0.34, 0.95, swDepth, SW.x0, ROOF_Y + 0.475, (SW.z0 + SW.z1) / 2));
  // 10F parapet
  for (const z of [F10.z0, F10.z1]) {
    parts.push(box(f10Len + 0.8, 0.8, 0.26, (F10.x0 + F10.x1) / 2, TOP_Y + 0.4, z));
    parts.push(box(f10Len + 0.8, 0.08, 0.34, (F10.x0 + F10.x1) / 2, TOP_Y + 0.84, z));
  }

  // Roof service structures: water tank on the north wing, vent stacks
  const tankX = -30.0;
  const tankZ = -178.0;
  for (const dx of [-1.6, 1.6]) {
    for (const dz of [-1.6, 1.6]) {
      parts.push(box(0.24, 1.4, 0.24, tankX + dx, ROOF_Y + 0.7, tankZ + dz));
    }
  }
  parts.push(box(3.9, 0.16, 3.9, tankX, ROOF_Y + 1.45, tankZ));
  const tank = new THREE.CylinderGeometry(1.55, 1.55, 2.2, 18);
  tank.translate(tankX, ROOF_Y + 2.6, tankZ);
  parts.push(tank);
  const tankLid = new THREE.CylinderGeometry(1.62, 1.62, 0.12, 18);
  tankLid.translate(tankX, ROOF_Y + 3.72, tankZ);
  parts.push(tankLid);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    parts.push(box(0.1, 2.3, 0.1, tankX + Math.cos(a) * 1.55, ROOF_Y + 2.6, tankZ + Math.sin(a) * 1.55));
  }
  // vent / flue stacks
  for (const [vx, vz] of [
    [-33.0, -170.0],
    [-12.0, -170.5],
    [-2.0, -180.0],
    [4.0, -132.0],
    [-30.0, -124.0],
  ]) {
    const v = new THREE.CylinderGeometry(0.22, 0.26, 2.0, 10);
    v.translate(vx, ROOF_Y + 1.0, vz);
    parts.push(v);
    const cap = new THREE.CylinderGeometry(0.36, 0.3, 0.16, 10);
    cap.translate(vx, ROOF_Y + 2.06, vz);
    parts.push(cap);
  }
  // antenna mast with cross arms
  const antX = -20.0;
  const antZ = -181.5;
  const mast = new THREE.CylinderGeometry(0.07, 0.09, 6.0, 8);
  mast.translate(antX, ROOF_Y + 3.0, antZ);
  parts.push(mast);
  for (const [ay, aw] of [
    [ROOF_Y + 2.4, 1.6],
    [ROOF_Y + 3.6, 1.2],
    [ROOF_Y + 4.8, 0.8],
  ]) {
    parts.push(box(aw, 0.05, 0.05, antX, ay, antZ));
  }

  const shell = merge(parts);
  shell.userData.block65 = {
    doorClearH: DOOR_H,
    floorHeight: FLOOR_H,
    slab: 0.26,
    clearHeadroom: FLOOR_H - 0.26,
  };
  return shell;
}

// =========================================================================
// 2. HASHIMA PARK COURTYARD
// =========================================================================
export function createBlock65CourtyardGeometry(): THREE.BufferGeometry {
  const { parts } = newParts();
  const w = CY.x1 - CY.x0;
  const l = CY.z1 - CY.z0;
  const mx = (CY.x0 + CY.x1) / 2;
  const mz = (CY.z0 + CY.z1) / 2;

  // base slab, then paving flags with real joints (dark base shows through)
  parts.push(box(w, 0.26, l, mx, BASE_Y - 0.15, mz));
  const flag = 2.4;
  for (let x = CY.x0 + flag / 2; x < CY.x1; x += flag) {
    for (let z = CY.z0 + flag / 2; z < CY.z1; z += flag) {
      const i = Math.round(x * 7 + z * 3);
      if (h1(i) < 0.06) continue; // missing flag: soil/water below
      const lift = h1(i + 17) * 0.02;
      parts.push(box(flag - 0.06, 0.07, flag - 0.06, x, BASE_Y - 0.02 + lift, z));
    }
  }
  // a few cracked, tipped flags
  for (const [cx, cz, ry] of [
    [-33.0, -160.0, 0.08],
    [-19.5, -151.0, -0.06],
    [-14.0, -162.0, 0.05],
    [-30.0, -144.0, -0.09],
  ]) {
    parts.push(box(2.2, 0.07, 2.2, cx, BASE_Y + 0.045, cz, ry, 0.04));
  }

  // perimeter kerb + gutter on three sides
  const kerb = (
    kw: number,
    kd: number,
    kx: number,
    kz: number,
    gw: number,
    gd: number,
    gx: number,
    gz: number,
  ) => {
    parts.push(box(kw, 0.24, kd, kx, BASE_Y + 0.12, kz));
    parts.push(box(gw, 0.1, gd, gx, BASE_Y - 0.02, gz));
  };
  kerb(w, 0.24, mx, CY.z0 + 0.2, w, 0.4, mx, CY.z0 + 0.52);
  kerb(w, 0.24, mx, CY.z1 - 0.2, w, 0.4, mx, CY.z1 - 0.52);
  kerb(0.24, l, CY.x1 - 0.2, mz, 0.4, l, CY.x1 - 0.52, mz);

  // west terrace retaining wall with a central stair down to the sea road
  wallZ(parts, CY.z0, CY.z1, BASE_Y - 0.9, BASE_Y + 0.55, CY.x0, 0.5, [
    [CY.z0 + 9.0, CY.z0 + 15.0, BASE_Y - 0.9, BASE_Y + 0.35],
  ]);
  parts.push(box(0.5, 1.6, l, CY.x0 - 0.15, BASE_Y - 1.6, mz));
  for (let s = 0; s < 5; s++) {
    parts.push(box(0.42, 0.2, 6.0, CY.x0 - 0.3 - s * 0.42, BASE_Y - 0.1 - s * 0.2, CY.z0 + 12.0));
  }
  // step cheek walls
  for (const z of [CY.z0 + 9.0, CY.z0 + 15.0]) {
    parts.push(box(2.4, 0.9, 0.24, CY.x0 - 1.2, BASE_Y - 0.35, z));
  }

  // ---------------------------------------------------------------------
  // PLAYGROUND REMAINS — nothing intact; footings, sheared stubs, kerbs
  // ---------------------------------------------------------------------
  // 1. Sandpit (砂場)
  const sandX = -26.0;
  const sandZ = -155.0;
  const sandW = 5.2;
  const sandL = 3.6;
  for (const [kw, kd, kx, kz] of [
    [sandW, 0.22, sandX, sandZ - sandL / 2],
    [sandW, 0.22, sandX, sandZ + sandL / 2],
    [0.22, sandL, sandX - sandW / 2, sandZ],
    [0.22, sandL, sandX + sandW / 2, sandZ],
  ]) {
    parts.push(box(kw, 0.24, kd, kx, BASE_Y + 0.12, kz));
  }
  parts.push(box(sandW - 0.5, 0.1, sandL - 0.5, sandX, BASE_Y + 0.05, sandZ));
  // broken kerb corner
  parts.push(box(0.6, 0.24, 0.22, sandX - sandW / 2 + 0.2, BASE_Y + 0.06, sandZ - sandL / 2, 0.2, 0.5));

  // 2. Swing frame: bent A-frame, one leg torn out, no seats
  const swX = -22.0;
  const swZ = -146.0;
  const bar = new THREE.CylinderGeometry(0.055, 0.055, 4.8, 8);
  bar.rotateZ(Math.PI / 2);
  bar.rotateY(0.04);
  bar.translate(swX, BASE_Y + 2.25, swZ);
  parts.push(bar);
  for (const [ex, tilt, len] of [
    [swX - 2.4, 0.26, 2.35],
    [swX + 2.35, -0.3, 2.05],
  ] as const) {
    for (const side of [-1, 1]) {
      const leg = new THREE.CylinderGeometry(0.05, 0.05, len, 8);
      leg.rotateX(tilt * side);
      leg.rotateZ(ex < swX ? 0.05 : -0.08);
      leg.translate(ex, BASE_Y + len / 2 - 0.1, swZ + Math.tan(tilt) * (len / 2) * side);
      parts.push(leg);
    }
  }
  // sheared chain stubs
  for (const cx of [swX - 1.5, swX - 0.55, swX + 0.6, swX + 1.55]) {
    const ch = new THREE.CylinderGeometry(0.018, 0.018, 0.5 + h1(cx) * 0.5, 5);
    ch.translate(cx, BASE_Y + 2.0, swZ);
    parts.push(ch);
  }
  // concrete footings under the swing
  for (const fx of [swX - 2.4, swX + 2.35]) {
    parts.push(box(0.7, 0.18, 0.7, fx, BASE_Y + 0.09, swZ - 0.75));
    parts.push(box(0.7, 0.18, 0.7, fx, BASE_Y + 0.09, swZ + 0.75));
  }

  // 3. Climbing dome footings with sheared pipe stubs
  const domeX = -18.0;
  const domeZ = -148.0;
  for (let a = 0; a < 6; a++) {
    const ang = (a / 6) * Math.PI * 2;
    const px = domeX + Math.cos(ang) * 2.2;
    const pz = domeZ + Math.sin(ang) * 2.2;
    parts.push(box(0.5, 0.22, 0.5, px, BASE_Y + 0.11, pz, ang));
    const stub = new THREE.CylinderGeometry(0.035, 0.04, 0.28 + h1(a + 3) * 0.2, 6);
    stub.rotateX(0.2 * (h1(a) - 0.5));
    stub.translate(px, BASE_Y + 0.3, pz);
    parts.push(stub);
  }

  // 4. Drinking fountain pedestal
  const fountX = -14.0;
  const fountZ = -158.0;
  parts.push(box(0.55, 0.85, 0.55, fountX, BASE_Y + 0.425, fountZ));
  parts.push(box(0.75, 0.12, 0.72, fountX, BASE_Y + 0.9, fountZ));
  parts.push(box(0.5, 0.1, 0.48, fountX, BASE_Y + 0.84, fountZ));
  const spout = new THREE.CylinderGeometry(0.022, 0.022, 0.22, 6);
  spout.rotateX(Math.PI / 2);
  spout.translate(fountX, BASE_Y + 0.98, fountZ + 0.12);
  parts.push(spout);

  // 5. Bench remains: concrete legs, timbers long gone
  for (const [bx, bz, ry] of [
    [-32.0, -145.0, 0.15],
    [-32.0, -161.0, -0.15],
    [-13.5, -145.5, -0.1],
  ] as const) {
    for (const off of [-0.9, 0.9]) {
      parts.push(box(0.2, 0.44, 0.55, bx + off * Math.cos(ry), BASE_Y + 0.22, bz - off * Math.sin(ry), ry));
    }
  }

  // 6. Edge planting bed against the north wing, edged with kerbs
  parts.push(box(9.0, 0.28, 0.9, -33.0, BASE_Y + 0.14, CY.z0 + 1.0));
  parts.push(box(0.24, 0.3, 6.0, -20.5, BASE_Y + 0.15, CY.z1 - 3.2));
  // drainage channel across the courtyard centre
  parts.push(box(0.6, 0.06, l - 4.0, -23.0, BASE_Y - 0.03, mz));

  // 7. Courtyard entrance canopy on the east gallery at 1F
  parts.push(box(2.2, 0.16, 3.4, CY.x1 - 1.1, BASE_Y + 2.5, -152.5));
  parts.push(box(0.16, 2.5, 0.16, CY.x1 - 2.1, BASE_Y + 1.25, -151.0));
  parts.push(box(0.16, 2.5, 0.16, CY.x1 - 2.1, BASE_Y + 1.25, -154.0));

  return merge(parts);
}

// =========================================================================
// 3. ROOFTOP NURSERY & WATER SLIDE
// =========================================================================
export function createBlock65RooftopNurseryGeometry(): THREE.BufferGeometry {
  const { parts } = newParts();
  const y = ROOF_Y;

  // ---------------------------------------------------------------------
  // Childcare pavilion, X -16..-8, Z -180..-172: real openings, partition,
  // and a raised play terrace on its roof.
  // ---------------------------------------------------------------------
  const px0 = -16.0;
  const px1 = -8.0;
  const pz0 = -180.0;
  const pz1 = -172.0;
  const wallH = 2.7;
  // south wall: entrance + two windows
  wallX(parts, px0, px1, y, y + wallH, pz1, 0.3, [
    [px0 + 0.7, px0 + 1.8, y + 0.02, y + 2.1],
    [px0 + 2.6, px0 + 4.4, y + 0.95, y + DOOR_H],
    [px0 + 5.4, px0 + 7.2, y + 0.95, y + DOOR_H],
  ]);
  frameX(parts, px0 + 2.6, px0 + 4.4, y + 0.95, y + DOOR_H, pz1, 1);
  frameX(parts, px0 + 5.4, px0 + 7.2, y + 0.95, y + DOOR_H, pz1, 1);
  // north wall: clerestory band
  wallX(parts, px0, px1, y, y + wallH, pz0, 0.3, [
    [px0 + 1.2, px0 + 3.0, y + 1.5, y + 2.35],
    [px0 + 3.8, px0 + 5.6, y + 1.5, y + 2.35],
    [px0 + 6.2, px0 + 7.4, y + 1.5, y + 2.35],
  ]);
  for (const [a, b] of [
    [px0 + 1.2, px0 + 3.0],
    [px0 + 3.8, px0 + 5.6],
    [px0 + 6.2, px0 + 7.4],
  ]) {
    frameX(parts, a, b, y + 1.5, y + 2.35, pz0, 1);
  }
  wallZ(parts, pz0, pz1, y, y + wallH, px0, 0.3, [
    [pz0 + 0.9, pz0 + 2.0, y + 0.02, y + 2.1],
    [pz0 + 2.6, pz0 + 4.2, y + 0.95, y + DOOR_H],
    [pz0 + 5.4, pz0 + 7.4, y + 0.95, y + DOOR_H],
  ]);
  frameZ(parts, pz0 + 2.6, pz0 + 4.2, y + 0.95, y + DOOR_H, px0, 1);
  frameZ(parts, pz0 + 5.4, pz0 + 7.4, y + 0.95, y + DOOR_H, px0, 2);
  wallZ(parts, pz0, pz1, y, y + wallH, px1, 0.3, [
    [pz0 + 3.0, pz0 + 4.6, y + 1.1, y + 2.3],
  ]);
  frameZ(parts, pz0 + 3.0, pz0 + 4.6, y + 1.1, y + 2.3, px1, 1);
  // roof slab, upturned edge, internal partition and classroom bench
  parts.push(box(8.6, 0.22, 8.6, (px0 + px1) / 2, y + wallH + 0.11, (pz0 + pz1) / 2));
  // roof upstand and coping on all four edges, so the pavilion reads as a
  // building rather than a poured cube
  for (const [rw, rd, rx, rz] of [
    [8.6, 0.18, (px0 + px1) / 2, pz0 - 0.3],
    [8.6, 0.18, (px0 + px1) / 2, pz1 + 0.3],
    [0.18, 8.6, px0 - 0.3, (pz0 + pz1) / 2],
    [0.18, 8.6, px1 + 0.3, (pz0 + pz1) / 2],
  ]) {
    parts.push(box(rw, 0.42, rd, rx, y + wallH + 0.42, rz));
    parts.push(box(rw + (rw > rd ? 0 : 0.12), 0.08, rd + (rw > rd ? 0.12 : 0), rx, y + wallH + 0.67, rz));
  }
  // roof vent and a small flue
  const pavVent = new THREE.CylinderGeometry(0.24, 0.26, 0.7, 10);
  pavVent.translate((px0 + px1) / 2 + 2.2, y + wallH + 0.55, (pz0 + pz1) / 2 - 1.8);
  parts.push(pavVent);
  parts.push(box(0.5, 1.1, 0.5, (px0 + px1) / 2 - 2.4, y + wallH + 0.75, (pz0 + pz1) / 2 + 1.6));
  parts.push(box(0.16, wallH, 3.2, px0 + 4.6, y + wallH / 2, pz0 + 1.6));
  // classroom furniture: low tables, benches, a shelf, coat hooks
  for (const [tx, tz] of [
    [px0 + 2.4, pz0 + 3.0],
    [px0 + 2.4, pz0 + 4.6],
    [px0 + 5.6, pz0 + 3.8],
  ] as const) {
    parts.push(box(1.1, 0.06, 0.7, tx, y + 0.44, tz));
    for (const dx of [-0.42, 0.42]) {
      parts.push(box(0.06, 0.42, 0.06, tx + dx, y + 0.21, tz - 0.26));
      parts.push(box(0.06, 0.42, 0.06, tx + dx, y + 0.21, tz + 0.26));
    }
    parts.push(box(0.55, 0.06, 0.6, tx, y + 0.3, tz + 0.85));
  }
  // low shelf and coat rail against the north wall
  parts.push(box(2.6, 0.06, 0.42, px0 + 5.6, y + 0.7, pz0 + 0.45));
  parts.push(box(2.6, 0.06, 0.42, px0 + 5.6, y + 1.3, pz0 + 0.45));
  parts.push(box(0.06, 2.0, 0.06, px0 + 4.3, y + 1.0, pz0 + 0.55));
  parts.push(box(0.06, 2.0, 0.06, px0 + 6.9, y + 1.0, pz0 + 0.55));
  // door leaf hanging on one hinge
  parts.push(box(1.0, 2.0, 0.06, px0 + 1.06, y + 1.02, pz1 + 0.12, 0.35));

  // ---------------------------------------------------------------------
  // THE ICONIC CONCRETE WATER SLIDE
  // ---------------------------------------------------------------------
  const sx = -23.0;
  const sz = -174.0;
  const platH = 2.1;
  const platY = y + platH;
  // platform on four piers, reached by a short flight from the north
  parts.push(box(1.35, 0.16, 1.3, sx, platY, sz + 0.4));
  for (const dx of [-0.55, 0.55]) {
    for (const dz of [-0.5, 0.5]) {
      parts.push(box(0.14, platH, 0.14, sx + dx, y + platH / 2, sz + 0.4 + dz));
    }
    parts.push(box(0.14, 0.16, 1.3, sx + dx, platY - 0.12, sz + 0.4));
  }
  const steps = 7;
  for (let s = 0; s < steps; s++) {
    const top = ((s + 1) * platH) / steps;
    parts.push(box(0.95, top, 0.34, sx, y + top / 2, sz + 1.25 + (steps - 1 - s) * 0.34));
  }
  // stringer wall under the flight
  parts.push(box(0.14, platH * 0.75, 2.5, sx - 0.55, y + platH * 0.3, sz + 2.2));

  // Curved chute: one continuous ribbon, not a row of tilted slabs.
  const chuteW = 0.78;
  const chuteLen = 3.5;
  const drop = platH - 0.25;
  const N = 7;
  const surf = (t: number) => ({
    z: sz + 0.1 - chuteLen * t,
    yy: platY - 0.06 - drop * t * t,
  });
  const chute: Buf[] = [];
  for (let i = 0; i < N; i++) {
    const a = surf(i / N);
    const b = surf((i + 1) / N);
    const dz = a.z - b.z;
    const dy = a.yy - b.yy;
    // +Z end of the slab must rise: rotateX by -atan(dy/dz)
    const pitch = -Math.atan2(dy, dz);
    const len = Math.hypot(dz, dy) * 1.02;
    chute.push(box(chuteW, 0.11, len, sx, (a.yy + b.yy) / 2, (a.z + b.z) / 2, 0, pitch));
    for (const lx of [-chuteW / 2 + 0.04, chuteW / 2 - 0.04]) {
      chute.push(box(0.08, 0.2, len, sx + lx, (a.yy + b.yy) / 2 + 0.07, (a.z + b.z) / 2, 0, pitch));
    }
  }
  for (const g of chute) parts.push(g);
  // splash basin at the chute foot, with a raised rim on three sides
  const bz = sz - 3.55;
  parts.push(box(1.85, 0.1, 2.4, sx, y + 0.05, bz));
  for (const [bw, bd, bx, bbz] of [
    [1.85, 0.18, sx, bz - 1.2],
    [1.85, 0.18, sx, bz + 1.2],
    [0.18, 2.4, sx - 0.86, bz],
    [0.18, 2.4, sx + 0.86, bz],
  ]) {
    parts.push(box(bw, 0.28, bd, bx, y + 0.14, bbz));
  }
  const drain = new THREE.CylinderGeometry(0.09, 0.09, 0.2, 8);
  drain.translate(sx + 0.4, y + 0.02, bz - 0.5);
  parts.push(drain);

  // handrails on the flight and around the platform
  for (const hx of [sx - 0.62, sx + 0.62]) {
    for (let p = 0; p <= steps; p += 2) {
      const top = (p * platH) / steps;
      parts.push(box(0.05, 0.9, 0.05, hx, y + top + 0.45, sz + 1.25 + (steps - p) * 0.34));
    }
    const r = new THREE.CylinderGeometry(0.026, 0.026, 2.5, 6);
    r.rotateX(0.72);
    r.translate(hx, y + 1.35, sz + 2.1);
    parts.push(r);
  }
  for (const lx of [-0.72, 0.72]) {
    parts.push(box(0.05, 0.95, 0.05, sx + lx, platY + 0.48, sz + 0.95));
    parts.push(box(0.05, 0.95, 0.05, sx + lx, platY + 0.48, sz - 0.1));
    parts.push(box(0.05, 0.05, 1.1, sx + lx, platY + 0.95, sz + 0.42));
  }

  // ---------------------------------------------------------------------
  // Rooftop play area: kerbed margins, planter troughs, laundry frames
  // ---------------------------------------------------------------------
  for (let b = 0; b < 4; b++) {
    const bx = -29.6 + b * 1.9;
    const bzz = -173.5;
    for (const [pw, pd, px, pz] of [
      [1.7, 0.12, bx, bzz - 0.45],
      [1.7, 0.12, bx, bzz + 0.45],
      [0.12, 0.9, bx - 0.85, bzz],
      [0.12, 0.9, bx + 0.85, bzz],
    ]) {
      parts.push(box(pw, 0.36, pd, px, y + 0.18, pz));
    }
    parts.push(box(1.5, 0.24, 0.7, bx, y + 0.14, bzz));
  }
  // low kerb dividing the nursery terrace from the roof edge
  parts.push(box(10.0, 0.22, 0.22, -20.0, y + 0.11, -169.8));
  // climbing frame footings (frame gone)
  for (const fx of [-13.0, -10.6, -13.0, -10.6]) {
    parts.push(box(0.34, 0.16, 0.34, fx, y + 0.08, -169.2 + (fx < -12 ? 0 : 0.7)));
  }

  return merge(parts);
}

// =========================================================================
// 4. RESIDENTIAL INTERIORS (furniture & fittings, floors 1-3)
// =========================================================================
export function createBlock65InteriorsGeometry(): THREE.BufferGeometry {
  const { parts } = newParts();

  const unit = (
    side: "north" | "east" | "south",
    c: number, // lateral centre of the bay
    fy: number,
    face: number, // courtyard-facade coordinate for this wing
    width: number,
    seed: number,
  ) => {
    // Local frame: x runs along the bay, z grows into the flat.
    const local: Buf[] = [];
    const L = (w: number, h: number, d: number, u: number, v: number, yy: number) =>
      local.push(box(w, h, d, u, yy, v));

    // room enclosure: rear wall and party walls, so the flat reads as a room
    // rather than furniture floating in a void
    L(width, 2.45, 0.12, 0, 8.55, fy + 1.22);
    L(width * 0.42, 2.45, 0.12, -width / 2 + 0.1, 5.4, fy + 1.22);
    L(0.12, 2.45, 8.4, -width / 2, 4.25, fy + 1.22);
    L(0.12, 2.45, 3.0, width / 2, 7.0, fy + 1.22);
    L(0.12, 2.45, 3.0, width / 2, 1.6, fy + 1.22);
    // entry-side partition with the doorway visible from the gallery
    L(0.9, 2.45, 0.1, -width / 2 + 0.45, 1.3, fy + 1.22);

    // genkan: raised timber entry platform with a step and shoe shelf
    L(width - 0.5, 0.16, 0.9, 0, 0.45, fy + 0.08);
    L(0.7, 0.3, 0.22, 0, 0.15, fy + 0.55);
    // tatami room 1 (6 mats) with a raised timber frame
    L(width - 0.6, 0.09, 2.7, 0, 2.55, fy + 0.05);
    for (let m = 0; m < 3; m++) {
      L(width - 0.8, 0.05, 0.06, 0, 1.25 + m * 0.9, fy + 0.11);
    }
    // second room frame + shoji track between rooms
    L(width - 0.6, 0.09, 2.5, 0, 5.25, fy + 0.05);
    L(width - 0.2, 0.09, 0.12, 0, 3.85, fy + DOOR_H - 0.04);
    L(0.1, DOOR_H, 0.12, -width / 2 + 0.3, 3.85, fy + DOOR_H / 2);
    L(0.1, DOOR_H, 0.12, width / 2 - 0.3, 3.85, fy + DOOR_H / 2);
    // oshiire closet with hanging rail and shelf
    L(1.25, 1.95, 0.5, width / 2 - 0.85, 7.6, fy + 0.98);
    L(1.15, 0.05, 0.45, width / 2 - 0.85, 7.6, fy + 1.7);
    // kitchen counter in the entry corner: concrete body, steel sink
    L(1.05, 0.76, 0.55, -width / 2 + 0.92, 0.5, fy + 0.38);
    L(0.55, 0.14, 0.4, -width / 2 + 0.92, 0.52, fy + 0.83);
    L(0.45, 0.05, 0.32, -width / 2 + 0.92, 0.52, fy + 0.76);
    const tap = new THREE.CylinderGeometry(0.025, 0.025, 0.28, 6);
    tap.translate(-width / 2 + 1.22, fy + 0.98, 0.4);
    local.push(tap);
    // gas ring / charcoal hearth ring
    const ring = new THREE.TorusGeometry(0.16, 0.028, 5, 10);
    ring.rotateX(Math.PI / 2);
    ring.translate(-width / 2 + 0.6, fy + 0.8, 0.55);
    local.push(ring);
    // ceiling light pendant + conduit
    L(0.06, 0.06, 0.5, 0, 3.4, fy + 2.9);
    const shade = new THREE.CylinderGeometry(0.16, 0.06, 0.16, 10);
    shade.translate(0, fy + 2.55, 3.4);
    local.push(shade);
    // fallen ceiling plaster and a toppled screen panel
    if (h1(seed) > 0.35) {
      L(1.1, 0.06, 0.7, -0.6, 4.4, fy + 0.06, );
    }
    if (h1(seed + 9) > 0.5) {
      L(1.7, 0.05, 0.9, 0.5, 2.4, fy + 0.14);
    }

    for (const g of local) {
      if (side === "north") {
        // bay along X, depth into the wing (negative Z from the courtyard face)
        g.rotateY(Math.PI);
        g.translate(c, 0, face);
      } else if (side === "east") {
        // bay along Z, depth east into the wing
        g.rotateY(Math.PI / 2);
        g.translate(face, 0, c);
      } else {
        g.translate(c, 0, face);
      }
      parts.push(g);
    }
  };

  // North wing, floors 1-3: bay width 3.75, flats run from the courtyard
  // wall (z -167) inward to the north gallery.
  for (let f = 0; f < 3; f++) {
    const fy = BASE_Y + f * FLOOR_H;
    for (let b = 0; b < 11; b++) {
      const c = NW.x0 + 1.9 + b * 3.75;
      unit("north", c, fy, NW.z1 - 0.35, 3.4, b * 13 + f);
    }
  }
  // East wing, floors 1-3: flats run east from the gallery wall (x -8).
  for (let f = 0; f < 3; f++) {
    const fy = BASE_Y + f * FLOOR_H;
    for (let k = 0; k < 12; k++) {
      const c = EW.z0 + 2.0 + k * 3.5;
      unit("east", c, fy, EW.x0 + 0.35, 3.2, k * 7 + f + 3);
    }
  }
  // South wing, floors 1-3.
  for (let f = 0; f < 3; f++) {
    const fy = BASE_Y + f * FLOOR_H;
    for (let b = 0; b < 11; b++) {
      const c = SW.x0 + 2.0 + b * 3.5;
      unit("south", c, fy, SW.z0 + 0.35, 3.2, b * 5 + f + 7);
    }
  }

  return merge(parts);
}

// =========================================================================
// 4b. TIMBER TRIM — door leaves, sliding screens, tatami borders
// =========================================================================
export function createBlock65TrimGeometry(): THREE.BufferGeometry {
  const { parts } = newParts();

  // A pair of sliding leaves inside an opening; some are missing, some are
  // slid open, a few are hanging off one runner.
  const leaves = (
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z: number,
    axis: "x" | "z",
    seed: number,
  ) => {
    const w = (x1 - x0) / 2;
    const state = h1(seed);
    if (state < 0.22) return; // both leaves gone
    for (let i = 0; i < 2; i++) {
      if (i === 1 && state < 0.5) continue; // single surviving leaf
      const off = state > 0.72 ? w * 0.35 : 0;
      if (axis === "x") {
        const cx = (x0 + x1) / 2 + (i === 0 ? -w / 2 : w / 2) + (i === 0 ? -off : off);
        parts.push(box(w - 0.05, y1 - y0 - 0.06, 0.045, cx, (y0 + y1) / 2, z));
        // rail and stile frame
        parts.push(box(w - 0.05, 0.07, 0.06, cx, y1 - 0.08, z));
        parts.push(box(w - 0.05, 0.07, 0.06, cx, y0 + 0.08, z));
        for (let m = 1; m < 3; m++) {
          parts.push(box(0.035, y1 - y0 - 0.2, 0.055, cx - w / 2 + (w * m) / 3, (y0 + y1) / 2, z));
        }
      } else {
        const cz = (x0 + x1) / 2 + (i === 0 ? -w / 2 : w / 2) + (i === 0 ? -off : off);
        parts.push(box(0.045, y1 - y0 - 0.06, w - 0.05, z, (y0 + y1) / 2, cz));
        parts.push(box(0.06, 0.07, w - 0.05, z, y1 - 0.08, cz));
        parts.push(box(0.06, 0.07, w - 0.05, z, y0 + 0.08, cz));
        for (let m = 1; m < 3; m++) {
          parts.push(box(0.055, y1 - y0 - 0.2, 0.035, z, (y0 + y1) / 2, cz - w / 2 + (w * m) / 3));
        }
      }
    }
  };

  for (let f = 0; f < 3; f++) {
    const fy = BASE_Y + f * FLOOR_H;
    // north wing courtyard openings
    for (let b = 0; b < 12; b++) {
      const bx = NW.x0 + b * 3.75;
      if (b % 5 === 3) continue;
      leaves(bx + 0.62, bx + 2.83, fy + 0.05, fy + DOOR_H - 0.04, NW.z1 - 0.2, "x", b * 3 + f);
    }
    // east wing gallery openings
    for (let k = 0; k < 17; k++) {
      const z = EW.z0 + 1.0 + k * 3.5;
      leaves(z + 0.52, z + 1.33, fy + 0.05, fy + DOOR_H - 0.04, EW.x0 + 0.2, "z", k * 5 + f + 2);
    }
    // south wing openings (courtyard side only)
    for (let b = 0; b < 12; b++) {
      const bx = SW.x0 + b * 3.5;
      leaves(bx + 0.45, bx + 2.85, fy + 0.05, fy + DOOR_H - 0.04, SW.z0 + 0.2, "x", b * 7 + f + 4);
    }
  }

  return merge(parts);
}

// =========================================================================
// 5. CONNECTING BRIDGES
// =========================================================================
/**
 * 3F enclosed skybridge spanning between Block 65 East exterior wall (X: 9.4)
 * and School 70 West entrance portal (X: 13.5) at Z: -159.5, Y: 10.30.
 * Preserves the documented historical skybridge link between housing and school.
 */
export function createSchool70BridgeGeometry(): THREE.BufferGeometry {
  const { parts } = newParts();
  const sbX0 = 9.4;
  const sbX1 = 13.5;
  const sbZ = -159.5;
  const sbW = 3.4;
  const sbY = BASE_Y + 2 * FLOOR_H;
  const sbSpan = sbX1 - sbX0;
  parts.push(box(sbSpan, 0.3, sbW, (sbX0 + sbX1) / 2, sbY - 0.15, sbZ));
  // deck ribs and soffit
  for (let x = sbX0 + 0.8; x < sbX1; x += 1.4) {
    parts.push(box(0.22, 0.3, sbW - 0.2, x, sbY - 0.36, sbZ));
  }
  parts.push(box(sbSpan, 0.24, sbW + 0.3, (sbX0 + sbX1) / 2, sbY + 2.72, sbZ));
  parts.push(box(sbSpan, 0.1, sbW + 0.44, (sbX0 + sbX1) / 2, sbY + 2.89, sbZ));
  for (const bz of [sbZ - sbW / 2 + 0.1, sbZ + sbW / 2 - 0.1]) {
    // sill wall, glazing band, mullions, head beam
    parts.push(box(sbSpan, 1.0, 0.22, (sbX0 + sbX1) / 2, sbY + 0.5, bz));
    parts.push(box(sbSpan, 0.14, 0.26, (sbX0 + sbX1) / 2, sbY + 1.02, bz));
    parts.push(box(sbSpan, 0.5, 0.22, (sbX0 + sbX1) / 2, sbY + 2.45, bz));
    for (let x = sbX0 + 0.05; x <= sbX1; x += 0.9) {
      parts.push(box(0.09, 1.35, 0.2, x, sbY + 1.72, bz));
    }
    for (let x = sbX0 + 0.5; x < sbX1; x += 0.9) {
      parts.push(box(0.8, 0.05, 0.2, x, sbY + 1.72, bz)); // broken glazing bars
    }
  }
  // support pier and brackets
  parts.push(box(0.7, sbY - BASE_Y, 0.7, (sbX0 + sbX1) / 2, BASE_Y + (sbY - BASE_Y) / 2, sbZ));
  parts.push(box(1.4, 0.5, sbW + 0.2, (sbX0 + sbX1) / 2, sbY - 0.55, sbZ));
  for (const ex of [sbX0 + 0.4, sbX1 - 0.4]) {
    parts.push(box(0.5, 0.9, sbW + 0.1, ex, sbY - 0.65, sbZ));
  }
  return merge(parts);
}

export function createBlock65BridgesGeometry(): THREE.BufferGeometry {
  const { parts } = newParts();

  // 3F enclosed skybridge to School 70 — deck top exactly at y = 10.30
  const sbX0 = 5.5;
  const sbX1 = 13.5;
  const sbZ = -159.5;
  const sbW = 3.4;
  const sbY = BASE_Y + 2 * FLOOR_H;
  const sbSpan = sbX1 - sbX0;
  parts.push(box(sbSpan, 0.3, sbW, (sbX0 + sbX1) / 2, sbY - 0.15, sbZ));
  // deck ribs and soffit
  for (let x = sbX0 + 1.0; x < sbX1; x += 1.6) {
    parts.push(box(0.22, 0.3, sbW - 0.2, x, sbY - 0.36, sbZ));
  }
  parts.push(box(sbSpan, 0.24, sbW + 0.3, (sbX0 + sbX1) / 2, sbY + 2.72, sbZ));
  parts.push(box(sbSpan, 0.1, sbW + 0.44, (sbX0 + sbX1) / 2, sbY + 2.89, sbZ));
  for (const bz of [sbZ - sbW / 2 + 0.1, sbZ + sbW / 2 - 0.1]) {
    // sill wall, glazing band, mullions, head beam
    parts.push(box(sbSpan, 1.0, 0.22, (sbX0 + sbX1) / 2, sbY + 0.5, bz));
    parts.push(box(sbSpan, 0.14, 0.26, (sbX0 + sbX1) / 2, sbY + 1.02, bz));
    parts.push(box(sbSpan, 0.5, 0.22, (sbX0 + sbX1) / 2, sbY + 2.45, bz));
    for (let x = sbX0 + 0.05; x <= sbX1; x += 1.0) {
      parts.push(box(0.09, 1.35, 0.2, x, sbY + 1.72, bz));
    }
    for (let x = sbX0 + 0.5; x < sbX1; x += 1.0) {
      parts.push(box(0.9, 0.05, 0.2, x, sbY + 1.72, bz)); // broken glazing bars
    }
  }
  // mid-span pier and brackets
  parts.push(box(0.7, sbY - BASE_Y, 0.7, (sbX0 + sbX1) / 2, BASE_Y + (sbY - BASE_Y) / 2, sbZ));
  parts.push(box(1.4, 0.5, sbW + 0.2, (sbX0 + sbX1) / 2, sbY - 0.55, sbZ));
  for (const ex of [sbX0 + 0.4, sbX1 - 0.4]) {
    parts.push(box(0.5, 0.9, sbW + 0.1, ex, sbY - 0.65, sbZ));
  }

  // Hillside bridges (2F / 4F / 7F) — unchanged alignments.
  const hillside = [
    { y: BASE_Y + FLOOR_H, z: -148.0, x: [9.5, 14.5], w: 1.8 },
    { y: BASE_Y + 3 * FLOOR_H, z: -162.0, x: [9.5, 15.5], w: 1.6 },
    { y: BASE_Y + 6 * FLOOR_H, z: -155.0, x: [9.5, 16.5], w: 1.6 },
  ];
  for (const hb of hillside) {
    const span = hb.x[1] - hb.x[0];
    const midX = (hb.x[0] + hb.x[1]) / 2;
    parts.push(box(span, 0.26, hb.w, midX, hb.y - 0.13, hb.z));
    // soffit ribs
    for (let x = hb.x[0] + 0.8; x < hb.x[1]; x += 1.1) {
      parts.push(box(0.16, 0.26, hb.w - 0.16, x, hb.y - 0.35, hb.z));
    }
    // parapets with coping
    for (const pz of [hb.z - hb.w / 2 + 0.1, hb.z + hb.w / 2 - 0.1]) {
      parts.push(box(span, 0.95, 0.2, midX, hb.y + 0.475, pz));
      parts.push(box(span, 0.09, 0.28, midX, hb.y + 0.99, pz));
    }
    // wall opening surround at the building
    parts.push(box(0.5, 2.35, hb.w + 0.5, hb.x[0] + 0.2, hb.y + 1.1, hb.z));
    // cantilever brackets and rock abutment
    for (const bxo of [hb.x[0] + 0.8, hb.x[0] + 2.0]) {
      parts.push(box(0.4, 0.7, hb.w - 0.3, bxo, hb.y - 0.5, hb.z, 0, 0, 0.32));
    }
    parts.push(box(0.9, 1.5, hb.w + 0.5, hb.x[1] - 0.45, hb.y - 0.62, hb.z));
    parts.push(box(1.4, 0.4, hb.w + 0.7, hb.x[1] - 0.7, hb.y - 1.35, hb.z));
  }

  return merge(parts);
}

// =========================================================================
// 6. METALWORK
// =========================================================================
export function createBlock65MetalDetailGeometry(): THREE.BufferGeometry {
  const { parts } = newParts();

  // Vertical service risers on the courtyard elevations
  const riser = (x: number, z: number, toY: number, r = 0.06) => {
    const p = new THREE.CylinderGeometry(r, r, toY - BASE_Y, 8);
    p.translate(x, (BASE_Y + toY) / 2, z);
    parts.push(p);
    for (let f = 1; f <= 8; f++) {
      parts.push(box(0.1, 0.06, 0.3, x, BASE_Y + f * FLOOR_H + 0.5, z));
    }
  };
  for (let x = NW.x0 + 3.5; x < NW.x1 - 2; x += 7.5) riser(x, NW.z1 - 0.55, ROOF_Y);
  for (let z = CY.z0 + 4.0; z < CY.z1 - 2; z += 7.0) riser(EW.x0 + 0.5, z, ROOF_Y);
  for (let x = SW.x0 + 4.0; x < SW.x1 - 3; x += 8.0) riser(x, SW.z0 + 0.5, ROOF_Y);

  // Horizontal conduit runs along the galleries (single, broken lengths)
  for (let f = 1; f < 9; f++) {
    const y = BASE_Y + f * FLOOR_H + 2.55;
    parts.push(box(NW.x1 - NW.x0 - 4, 0.07, 0.07, (NW.x0 + NW.x1) / 2, y, NW.z0 - 1.55));
    parts.push(box(0.07, 0.07, EW.z1 - EW.z0 - 6, EW.x0 - 1.5, y, (EW.z0 + EW.z1) / 2));
  }

  // Courtyard lamp standards (two survivors, one broken)
  for (const [lx, lz, h] of [
    [-19.0, -159.0, 4.2],
    [-30.0, -147.0, 2.6],
  ] as const) {
    const post = new THREE.CylinderGeometry(0.07, 0.09, h, 8);
    post.translate(lx, BASE_Y + h / 2, lz);
    parts.push(post);
    if (h > 3) {
      parts.push(box(0.7, 0.08, 0.08, lx + 0.3, BASE_Y + h, lz));
      const head = new THREE.CylinderGeometry(0.22, 0.3, 0.28, 8);
      head.translate(lx + 0.6, BASE_Y + h - 0.15, lz);
      parts.push(head);
    } else {
      parts.push(box(0.5, 0.06, 0.06, lx + 0.22, BASE_Y + h, lz, 0, 0, 0.4));
    }
  }

  // Rooftop perimeter fence: angle posts + tensioned wires, partly missing
  const fenceH = 1.55;
  const fence = (x0: number, x1: number, z: number, step: number) => {
    for (let x = x0; x <= x1 + 0.01; x += step) {
      parts.push(box(0.06, fenceH, 0.06, x, ROOF_Y + fenceH / 2, z));
    }
    for (const wy of [0.55, 1.05, 1.5]) {
      parts.push(box(x1 - x0, 0.02, 0.02, (x0 + x1) / 2, ROOF_Y + wy, z));
    }
  };
  fence(-27.5, -19.8, NW.z0 + 0.2, 2.2);
  // roof-edge fence along the nursery terrace, one gap
  fence(-18.0, -9.0, -169.6, 2.0);

  // Ladder up to the north wing tank
  for (const lz of [-179.2, -176.8]) {
    const rail = new THREE.CylinderGeometry(0.03, 0.03, 3.4, 6);
    rail.translate(-27.4, ROOF_Y + 1.7, lz);
    parts.push(rail);
  }
  for (let r = 0; r < 8; r++) {
    parts.push(box(0.05, 0.03, 2.4, -27.4, ROOF_Y + 0.35 + r * 0.42, -178.0));
  }

  // Balcony guard rails that survived on the south wing sea front
  for (let f = 1; f < 9; f++) {
    railX(parts, SW.x0 + 1.0, SW.x0 + 12.0, BASE_Y + f * FLOOR_H + 0.24, SW.z1 + 1.54, 0.82, 1.1);
  }

  return merge(parts);
}

// =========================================================================
// 7. VEGETATION — tufted blades and low shrubs, not boxes
// =========================================================================
function tuft(x: number, y: number, z: number, radius: number, height: number, seed: number): Buf[] {
  const out: Buf[] = [];
  const blades = 7 + Math.floor(h1(seed) * 6);
  for (let b = 0; b < blades; b++) {
    const a = (b / blades) * Math.PI * 2 + h1(seed + b) * 0.9;
    const lean = 0.25 + h1(seed + b * 3) * 0.45;
    const h = height * (0.55 + h1(seed + b * 7) * 0.7);
    const w = radius * 0.22;
    const segs = 2;
    const pos: number[] = [];
    const uv: number[] = [];
    for (let s = 0; s < segs; s++) {
      const t0 = s / segs;
      const t1 = (s + 1) / segs;
      const y0 = h * t0;
      const y1 = h * t1;
      const off0 = lean * radius * t0 * t0;
      const off1 = lean * radius * t1 * t1;
      const w0 = w * (1 - t0 * 0.75);
      const w1 = w * (1 - t1 * 0.75);
      const px = Math.cos(a);
      const pz = Math.sin(a);
      pos.push(px * off0 - pz * w0, y0, pz * off0 + px * w0);
      pos.push(px * off0 + pz * w0, y0, pz * off0 - px * w0);
      pos.push(px * off1 + pz * w1, y1, pz * off1 - px * w1);
      pos.push(px * off0 - pz * w0, y0, pz * off0 + px * w0);
      pos.push(px * off1 + pz * w1, y1, pz * off1 - px * w1);
      pos.push(px * off1 - pz * w1, y1, pz * off1 + px * w1);
      uv.push(0, t0, 1, t0, 1, t1, 0, t0, 1, t1, 0, t1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    g.translate(x, y, z);
    out.push(g);
  }
  // fringe of low blades
  for (let s = 0; s < 3; s++) {
    const a = h1(seed + 21 + s) * Math.PI * 2;
    const r = radius * (0.4 + h1(seed + 31 + s) * 0.7);
    const hh = height * (0.3 + h1(seed + 41 + s) * 0.3);
    const g = new THREE.PlaneGeometry(radius * 0.5, hh);
    g.rotateY(a);
    g.translate(x + Math.cos(a) * r, y + hh / 2, z + Math.sin(a) * r);
    out.push(g);
  }
  return out;
}

export function createBlock65VegetationGeometry(): THREE.BufferGeometry {
  const { parts } = newParts();

  // Courtyard: weeds through joints, wall-base growth, planting beds.
  const sites: [number, number, number, number][] = [
    // [x, z, radius, height]
    [-34.2, -160.5, 0.5, 0.55],
    [-31.0, -152.0, 0.4, 0.45],
    [-27.6, -158.6, 0.55, 0.7],
    [-25.4, -149.4, 0.35, 0.4],
    [-21.8, -161.5, 0.6, 0.75],
    [-18.6, -154.2, 0.45, 0.5],
    [-15.2, -160.8, 0.5, 0.6],
    [-12.4, -147.8, 0.6, 0.7],
    [-10.8, -156.0, 0.4, 0.45],
    [-36.4, -166.0, 0.75, 1.05],
    [-28.0, -166.0, 0.6, 0.9],
    [-20.4, -166.0, 0.8, 1.15],
    [-12.2, -166.0, 0.7, 0.95],
    [-9.0, -162.0, 0.75, 1.1],
    [-9.0, -150.0, 0.85, 1.25],
    [-9.0, -142.0, 0.65, 0.9],
    [-16.0, -139.6, 0.6, 0.85],
    [-26.0, -139.6, 0.7, 1.0],
    [-34.0, -139.6, 0.65, 0.9],
    [-26.0, -155.0, 0.55, 0.7],
    [-24.2, -154.0, 0.45, 0.5],
    [-27.6, -156.2, 0.5, 0.6],
    [-33.5, -145.0, 0.7, 0.8],
    [-33.0, -161.2, 0.6, 0.7],
    [-14.5, -150.5, 0.45, 0.5],
    [-30.0, -156.5, 0.5, 0.55],
  ];
  for (let i = 0; i < sites.length; i++) {
    const [x, z, r, h] = sites[i];
    for (const g of tuft(x, BASE_Y + 0.02, z, r, h, i * 3.7)) parts.push(g);
  }
  // Second growth wave: sparse scatter over the whole courtyard plus dense
  // stands along the gutters, kerbs and the west retaining wall.
  const scatter = 74;
  for (let i = 0; i < scatter; i++) {
    const x = CY.x0 + 0.8 + h1(i * 1.7) * (CY.x1 - CY.x0 - 1.6);
    const z = CY.z0 + 0.8 + h1(i * 3.1 + 9) * (CY.z1 - CY.z0 - 1.6);
    const edge = Math.min(x - CY.x0, CY.x1 - x, z - CY.z0, CY.z1 - z);
    const r = 0.16 + h1(i * 5.3) * (edge < 2.5 ? 0.55 : 0.3);
    const h = 0.14 + h1(i * 7.9) * (edge < 2.5 ? 0.75 : 0.4);
    for (const g of tuft(x, BASE_Y + 0.02, z, r, h, i * 11.3 + 5)) parts.push(g);
  }
  // balcony and gallery weeds on the lower three floors of the courtyard faces
  for (let f = 0; f < 3; f++) {
    const fy = BASE_Y + f * FLOOR_H;
    for (let b = 0; b < 12; b++) {
      if (h1(b + f * 3) < 0.45) continue;
      const bx = NW.x0 + 1.2 + b * 3.75;
      for (const g of tuft(bx, fy + 0.02, NW.z1 + 1.2, 0.16, 0.3, b * 3 + f)) parts.push(g);
    }
    for (let k = 0; k < 17; k++) {
      if (h1(k + f * 5) < 0.5) continue;
      const gz = EW.z0 + 1.0 + k * 3.5;
      for (const g of tuft(EW.x0 - 1.3, fy + 0.24, gz, 0.15, 0.26, k * 7 + f)) parts.push(g);
    }
  }
  // wall-base growth climbing the plaster: vertical clumps on the courtyard
  // walls and under the first-floor balconies
  for (let i = 0; i < 26; i++) {
    const along = h1(i * 2.3);
    const side = i % 3;
    const x = side === 0 ? CY.x0 + 1 + along * 26 : -10.0 + h1(i) * 1.2;
    const z = side === 2 ? CY.z1 - 1 - along * 24 : NW.z1 + 0.45 + h1(i + 4) * 0.5;
    for (let c = 0; c < 3; c++) {
      const g = new THREE.PlaneGeometry(0.4 + h1(i + c) * 0.5, 0.5 + h1(i + c + 2) * 0.9);
      g.rotateY(c === 1 ? Math.PI / 2 : 0);
      g.translate(x + (h1(i + c) - 0.5) * 0.8, BASE_Y + 0.35 + h1(i + c) * 0.7, z);
      parts.push(g);
    }
  }
  // moss / damp soil patches on the paving (flat, irregular)
  for (let i = 0; i < 16; i++) {
    const x = CY.x0 + 1.2 + h1(i * 4.1) * (CY.x1 - CY.x0 - 2.4);
    const z = CY.z0 + 1.2 + h1(i * 2.7 + 3) * (CY.z1 - CY.z0 - 2.4);
    const r = 0.28 + h1(i * 6.1) * 0.6;
    const g = new THREE.CircleGeometry(r, 7);
    g.rotateX(-Math.PI / 2);
    g.scale(1, 1, 0.6 + h1(i) * 0.6);
    g.translate(x, BASE_Y + 0.03, z);
    parts.push(g);
  }
  // dense stands at the wall bases and in the corners: overlapping tufts read
  // as a shrub mass and keep the low-poly silhouette out of it
  for (const [x, z, r] of [
    [-37.2, -165.0, 0.9],
    [-10.4, -165.0, 0.8],
    [-10.2, -141.0, 0.85],
    [-36.8, -141.5, 0.7],
    [-24.0, -143.8, 0.5],
  ] as const) {
    for (let c = 0; c < 14; c++) {
      const a = h1(c + x) * Math.PI * 2;
      const d = h1(c + z) * r;
      for (const g of tuft(
        x + Math.cos(a) * d,
        BASE_Y + 0.02,
        z + Math.sin(a) * d,
        0.28 + h1(c * 3) * 0.3,
        0.45 + h1(c * 5) * 0.55,
        c * 9 + x,
      )) {
        parts.push(g);
      }
    }
  }

  // Roof terrace: planters and roof-edge weeds
  for (let b = 0; b < 4; b++) {
    const bx = -29.6 + b * 1.9;
    for (let c = 0; c < 5; c++) {
      const a = h1(b * 3 + c) * Math.PI * 2;
      for (const g of tuft(
        bx + Math.cos(a) * 0.55 * h1(c + b),
        ROOF_Y + 0.24,
        -173.5 + Math.sin(a) * 0.3,
        0.2 + h1(c) * 0.12,
        0.24 + h1(b + c) * 0.2,
        b * 7 + c,
      )) {
        parts.push(g);
      }
    }
  }
  for (let i = 0; i < 14; i++) {
    const gx = -27.0 + i * 1.6;
    for (const g of tuft(gx, ROOF_Y, -168.4 - (i % 3) * 0.5, 0.24, 0.28, i * 5.1)) parts.push(g);
  }
  // roof-edge moss along the north parapet
  for (let i = 0; i < 14; i++) {
    const g = new THREE.CircleGeometry(0.5 + h1(i) * 0.9, 7);
    g.rotateX(-Math.PI / 2);
    g.scale(1, 1, 0.5);
    g.translate(NW.x0 + 2 + h1(i * 3) * 36, ROOF_Y + 0.02, NW.z0 + 1.2 + h1(i) * 1.4);
    parts.push(g);
  }

  return merge(parts);
}

// =========================================================================
// 8. RUBBLE & DEBRIS
// =========================================================================
export function createBlock65DebrisGeometry(): THREE.BufferGeometry {
  const { parts } = newParts();

  const chunk = (x: number, y: number, z: number, s: number, seed: number) => {
    const g = new THREE.DodecahedronGeometry(s, 0);
    g.scale(1 + h1(seed) * 0.5, 0.5 + h1(seed + 1) * 0.4, 1 + h1(seed + 2) * 0.4);
    g.rotateY(h1(seed + 3) * 3);
    g.rotateX(h1(seed + 4) * 0.5);
    g.translate(x, y + s * 0.35, z);
    parts.push(g);
  };

  // Drifts at the courtyard corners and under the balconies.
  const drifts: [number, number, number, number][] = [
    [-37.4, -165.2, 0.9, 6],
    [-10.8, -165.4, 1.0, 7],
    [-10.6, -141.2, 0.85, 5],
    [-36.9, -141.4, 0.8, 5],
    [-22.5, -144.2, 0.6, 4],
    [-24.0, -160.6, 0.55, 3],
  ];
  for (const [x, z, r, n] of drifts) {
    for (let i = 0; i < n; i++) {
      const a = h1(i + x) * Math.PI * 2;
      const d = h1(i + z) * r;
      chunk(x + Math.cos(a) * d, BASE_Y, z + Math.sin(a) * d, 0.16 + h1(i * 3 + x) * 0.3, i + x);
    }
  }
  // Fallen balcony soffit chunks beneath the north wing courtyard face.
  for (let i = 0; i < 5; i++) {
    chunk(-31.0 + i * 4.4, BASE_Y, NW.z1 + 2.2 + h1(i) * 1.2, 0.26 + h1(i * 2) * 0.18, 40 + i);
  }
  // Roof spall and parapet rubble at the collapsed NW corner.
  for (let i = 0; i < 7; i++) {
    const a = h1(i * 5) * Math.PI * 2;
    chunk(
      NW.x0 + 7.7 + Math.cos(a) * 1.6,
      ROOF_Y - 0.1,
      NW.z0 + 0.3 + Math.sin(a) * 1.0,
      0.18 + h1(i) * 0.22,
      i + 60,
    );
  }
  // Roof-terrace debris by the nursery.
  for (let i = 0; i < 5; i++) {
    chunk(-14.0 + i * 1.1, ROOF_Y, -176.5 + h1(i) * 1.6, 0.14 + h1(i + 2) * 0.14, i + 80);
  }

  return merge(parts);
}
