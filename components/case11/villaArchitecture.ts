/**
 * Villa Epecuén (case-11) — Phase 2 architecture.
 *
 * One module turns a `BuildingSpec` (footprint, family, roof, damage) into
 *   - finished masonry boxes (walls with real openings, sills, lintels,
 *     reveals, floors, roofs, balconies, stairs, details),
 *   - roof descriptions the renderer turns into gable/hip meshes,
 *   - collider volumes that match the masonry exactly,
 *   - a small set of interior lights.
 *
 * Rules kept from Phase 1 and extended here:
 *   - Collision is generated from the same wall data as the geometry, so no
 *     wall is decorative-only and no invisible barrier exists.
 *   - Every building keeps at least one real door gap, and a window sill is
 *     always above waist height, so a solid collider across a window bay is
 *     physically honest.
 *   - Ruin height varies per bay, not per building, so a roofless hotel reads
 *     as a broken structure rather than a scaled-down box.
 */

import {
  BUILDINGS,
  DYKE_X,
  groundHeight,
  type BuildingFamily,
  type BuildingSpec,
  type RoofForm,
} from "./villaEpecuenLayout";

export type VillaFinish =
  | "saltMasonry"
  | "plaster"
  | "brick"
  | "stone"
  | "concrete"
  | "timber"
  | "rustMetal"
  | "roofTile"
  | "floorTile"
  | "interiorPlaster"
  | "glass"
  | "darkInterior"
  | "rawEarth"
  | "foundation"
  | "ironwork";

export interface ArchBox {
  finish: VillaFinish;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  rotX?: number;
  rotY?: number;
  rotZ?: number;
  /** Texture repeat density in metres per tile. */
  tile?: number;
  /** Rendered only; never collides. */
  noCollide?: boolean;
  /** Per-building surface tint (0.82..1.06 grey with a warm bias). */
  tint?: readonly [number, number, number];
}

/** Hyperbolic-paraboloid shell canopy (the balneario 'mushrooms'). */
export interface ArchShell {
  x: number;
  y: number;
  z: number;
  size: number;
  rise: number;
  /** Twist direction of the hypar. */
  phase: number;
  finish: VillaFinish;
}

export interface RoofSpec {
  kind: "gable" | "hip";
  /** Centre of the roof slab at eave level. */
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  rise: number;
  /** Fraction of the roof still standing, taken from the west end. */
  remaining: number;
  finish: VillaFinish;
  /** Triangular masonry gable walls at the two ends. */
  endWalls: boolean;
  endFinish: VillaFinish;
  /** Ridge runs along world Z rather than world X. */
  rotated: boolean;
  /** Exposed rafters where the covering has fallen. */
  rafters: boolean;
  /** Comments copied into the reference sheet. */
  note?: string;
}

export interface ArchCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
}

export interface ArchLight {
  x: number;
  y: number;
  z: number;
  intensity: number;
  distance: number;
  color: string;
}

export interface BuildingParts {
  boxes: ArchBox[];
  roofs: RoofSpec[];
  shells: ArchShell[];
  colliders: ArchCollider[];
  lights: ArchLight[];
}

interface FamilyProfile {
  floorHeight: number;
  /** Total height override for single-volume buildings (church, shed). */
  height?: number;
  bay: number;
  window: { w: number; h: number; sill: number };
  door: { w: number; h: number };
  thickness: number;
  wall: VillaFinish;
  trim: VillaFinish;
  roofFinish: VillaFinish;
  /** Interior wall finish. */
  inner: VillaFinish;
  /** Pier width kept at the corners of each facade. */
  corner: number;
}

const FAMILY: Record<BuildingFamily, FamilyProfile> = {
  "hotel-grand": {
    floorHeight: 3.7,
    bay: 3.4,
    window: { w: 1.25, h: 2.1, sill: 1.0 },
    door: { w: 2.4, h: 2.9 },
    thickness: 0.55,
    wall: "saltMasonry",
    trim: "stone",
    roofFinish: "roofTile",
    inner: "interiorPlaster",
    corner: 0.75,
  },
  "hotel-veranda": {
    floorHeight: 3.4,
    bay: 3.3,
    window: { w: 1.2, h: 1.9, sill: 0.95 },
    door: { w: 2.0, h: 2.6 },
    thickness: 0.5,
    wall: "plaster",
    trim: "stone",
    roofFinish: "roofTile",
    inner: "interiorPlaster",
    corner: 0.7,
  },
  hospedaje: {
    floorHeight: 3.2,
    bay: 3.2,
    window: { w: 1.1, h: 1.7, sill: 1.0 },
    door: { w: 1.9, h: 2.5 },
    thickness: 0.45,
    wall: "saltMasonry",
    trim: "stone",
    roofFinish: "roofTile",
    inner: "interiorPlaster",
    corner: 0.65,
  },
  "shop-row": {
    floorHeight: 4.2,
    bay: 4.0,
    window: { w: 1.5, h: 1.5, sill: 2.3 },
    door: { w: 2.6, h: 3.0 },
    thickness: 0.45,
    wall: "plaster",
    trim: "concrete",
    roofFinish: "roofTile",
    inner: "interiorPlaster",
    corner: 0.5,
  },
  "house-masonry": {
    floorHeight: 3.1,
    bay: 3.1,
    window: { w: 1.05, h: 1.5, sill: 1.05 },
    door: { w: 1.2, h: 2.35 },
    thickness: 0.42,
    wall: "brick",
    trim: "stone",
    roofFinish: "roofTile",
    inner: "interiorPlaster",
    corner: 0.6,
  },
  "house-two-storey": {
    floorHeight: 3.3,
    bay: 3.3,
    window: { w: 1.1, h: 1.7, sill: 1.0 },
    door: { w: 1.5, h: 2.5 },
    thickness: 0.45,
    wall: "brick",
    trim: "stone",
    roofFinish: "roofTile",
    inner: "interiorPlaster",
    corner: 0.65,
  },
  "civic-block": {
    floorHeight: 4.0,
    bay: 3.8,
    window: { w: 1.35, h: 2.2, sill: 0.95 },
    door: { w: 2.8, h: 3.2 },
    thickness: 0.55,
    wall: "saltMasonry",
    trim: "stone",
    roofFinish: "roofTile",
    inner: "interiorPlaster",
    corner: 0.85,
  },
  church: {
    floorHeight: 9.4,
    height: 9.4,
    bay: 3.6,
    window: { w: 1.15, h: 3.1, sill: 3.3 },
    door: { w: 2.4, h: 4.0 },
    thickness: 0.7,
    wall: "saltMasonry",
    trim: "stone",
    roofFinish: "roofTile",
    inner: "interiorPlaster",
    corner: 0.8,
  },
  cinema: {
    floorHeight: 4.3,
    bay: 3.9,
    window: { w: 1.4, h: 2.4, sill: 1.0 },
    door: { w: 3.0, h: 3.2 },
    thickness: 0.5,
    wall: "plaster",
    trim: "concrete",
    roofFinish: "roofTile",
    inner: "interiorPlaster",
    corner: 0.7,
  },
  station: {
    floorHeight: 4.2,
    height: 4.2,
    bay: 3.6,
    window: { w: 1.3, h: 2.0, sill: 1.1 },
    door: { w: 2.2, h: 2.9 },
    thickness: 0.5,
    wall: "plaster",
    trim: "concrete",
    roofFinish: "roofTile",
    inner: "interiorPlaster",
    corner: 0.6,
  },
  "goods-shed": {
    floorHeight: 4.6,
    height: 4.6,
    bay: 4.4,
    window: { w: 1.0, h: 1.2, sill: 2.4 },
    door: { w: 3.6, h: 4.0 },
    thickness: 0.45,
    wall: "brick",
    trim: "concrete",
    roofFinish: "roofTile",
    inner: "interiorPlaster",
    corner: 0.5,
  },
  utility: {
    floorHeight: 3.2,
    bay: 3.6,
    window: { w: 0.9, h: 1.1, sill: 2.0 },
    door: { w: 1.8, h: 2.4 },
    thickness: 0.45,
    wall: "concrete",
    trim: "concrete",
    roofFinish: "concrete",
    inner: "concrete",
    corner: 0.5,
  },
  balneario: {
    floorHeight: 3.6,
    height: 3.6,
    bay: 4.4,
    window: { w: 2.2, h: 2.2, sill: 0.4 },
    door: { w: 3.0, h: 2.9 },
    thickness: 0.35,
    wall: "concrete",
    trim: "concrete",
    roofFinish: "concrete",
    inner: "interiorPlaster",
    corner: 0.5,
  },
  matadero: {
    floorHeight: 8.6,
    height: 8.6,
    bay: 4.2,
    window: { w: 1.2, h: 2.4, sill: 4.2 },
    door: { w: 3.2, h: 4.4 },
    thickness: 0.6,
    wall: "brick",
    trim: "stone",
    roofFinish: "concrete",
    inner: "interiorPlaster",
    corner: 0.7,
  },
  castle: {
    floorHeight: 3.6,
    bay: 3.0,
    window: { w: 1.0, h: 1.6, sill: 1.1 },
    door: { w: 1.8, h: 2.7 },
    thickness: 0.6,
    wall: "stone",
    trim: "stone",
    roofFinish: "roofTile",
    inner: "interiorPlaster",
    corner: 0.7,
  },
  "fire-site": {
    floorHeight: 3.0,
    bay: 3.2,
    window: { w: 1.0, h: 1.4, sill: 1.0 },
    door: { w: 1.0, h: 2.2 },
    thickness: 0.3,
    wall: "brick",
    trim: "stone",
    roofFinish: "roofTile",
    inner: "brick",
    corner: 0.4,
  },
  foundation: {
    floorHeight: 3.0,
    bay: 4.0,
    window: { w: 1.0, h: 1.2, sill: 1.0 },
    door: { w: 1.6, h: 2.2 },
    thickness: 0.4,
    wall: "foundation",
    trim: "concrete",
    roofFinish: "concrete",
    inner: "concrete",
    corner: 0.5,
  },
};

export const BUILDING_FAMILY_PROFILE = FAMILY;

function hash(id: string, seed: number): number {
  let h = seed >>> 0;
  const key = `${id}:${seed}`;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return (h % 10000) / 10000;
}

export function buildingHeight(b: BuildingSpec): number {
  const f = FAMILY[b.family];
  return f.height ?? b.storeys * f.floorHeight;
}

// ---------------------------------------------------------------------------
// Wall bays
// ---------------------------------------------------------------------------

interface Opening {
  /** Centre offset along the wall from the building centre. */
  at: number;
  width: number;
  sill: number;
  head: number;
  kind: "door" | "window" | "shopfront";
}

interface BayBuildArgs {
  b: BuildingSpec;
  f: FamilyProfile;
  gy: number;
  /** Wall direction: "x" runs along X at a fixed Z; "z" runs along Z. */
  axis: "x" | "z";
  /** Fixed coordinate of the wall centre line. */
  line: number;
  /** Outward normal sign along the fixed axis. */
  outward: number;
  top: number;
  bore: VillaFinish;
  parts: BuildingParts;
  /** Collider spans one solid volume per bay. */
  collide: boolean;
}

/** Masonry, sills and lintels for one facade bay carrying a column of openings. */
function buildBay(
  args: BayBuildArgs,
  centre: number,
  bayWidth: number,
  openings: Opening[],
  topFactor: number,
  skip: boolean,
) {
  const { b, f, gy, axis, line, parts, collide } = args;
  if (skip) return;
  const bayTop = Math.max(0.5, args.top * topFactor);
  const solid = (from: number, to: number, width: number, at: number, finish = args.bore) => {
    if (to - from < 0.04 || width < 0.04) return;
    const y = gy + (from + to) / 2;
    if (axis === "x") {
      parts.boxes.push({
        finish,
        x: b.x + at,
        y,
        z: line,
        w: width,
        h: to - from,
        d: f.thickness,
        tile: 3.2,
      });
    } else {
      parts.boxes.push({
        finish,
        x: line,
        y,
        z: b.z + at,
        w: f.thickness,
        h: to - from,
        d: width,
        tile: 3.2,
      });
    }
  };

  const live = openings
    .map((o) => ({ ...o, head: Math.min(o.head, bayTop - 0.15) }))
    .filter((o) => o.head - o.sill > 0.3)
    .sort((p, q) => p.sill - q.sill);

  let cursor = 0;
  for (const o of live) {
    if (o.sill > cursor) solid(cursor, o.sill, bayWidth, centre);
    // Side piers either side of the void.
    const pierW = Math.max(0.16, (bayWidth - o.width) / 2);
    for (const side of [-1, 1]) {
      const at = centre + side * (o.width + pierW) / 2;
      solid(o.sill, o.head, pierW, at);
    }
    // Sill projection and lintel band, both reading as real masonry depth.
    const proj = 0.09;
    if (axis === "x") {
      parts.boxes.push({
        finish: f.trim,
        x: b.x + centre,
        y: gy + o.sill - 0.06,
        z: line + args.outward * 0.02,
        w: o.width + 0.42,
        h: 0.14,
        d: f.thickness + proj * 2,
        tile: 1.6,
      });
      parts.boxes.push({
        finish: f.trim,
        x: b.x + centre,
        y: gy + o.head + 0.1,
        z: line + args.outward * 0.02,
        w: o.width + 0.46,
        h: 0.2,
        d: f.thickness + proj * 2,
        tile: 1.6,
      });
    } else {
      parts.boxes.push({
        finish: f.trim,
        x: line + args.outward * 0.02,
        y: gy + o.sill - 0.06,
        z: b.z + centre,
        w: f.thickness + proj * 2,
        h: 0.14,
        d: o.width + 0.42,
        tile: 1.6,
      });
      parts.boxes.push({
        finish: f.trim,
        x: line + args.outward * 0.02,
        y: gy + o.head + 0.1,
        z: b.z + centre,
        w: f.thickness + proj * 2,
        h: 0.2,
        d: o.width + 0.46,
        tile: 1.6,
      });
    }
    cursor = Math.max(cursor, o.head);
  }
  if (bayTop > cursor) solid(cursor, bayTop, bayWidth, centre);

  if (collide) {
    const y0 = gy + 0.15;
    const y1 = gy + bayTop;
    const doors = live.filter((o) => o.kind === "door");
    const pushCollider = (
      fromX: number,
      toX: number,
      fromZ: number,
      toZ: number,
      fromY: number,
      toY: number,
    ) => {
      parts.colliders.push({
        minX: fromX,
        maxX: toX,
        minZ: fromZ,
        maxZ: toZ,
        minY: fromY,
        maxY: toY,
      });
    };
    const half = f.thickness / 2 + 0.05;
    if (axis === "x") {
      const left = b.x + centre - bayWidth / 2;
      const right = b.x + centre + bayWidth / 2;
      const near = line - half;
      const far = line + half;
      if (doors.length === 0) {
        pushCollider(left, right, near, far, y0, y1);
      } else {
        for (const o of doors) {
          const oL = b.x + o.at - o.width / 2;
          const oR = b.x + o.at + o.width / 2;
          // Jambs on both sides of the door bay, then the lintel band.
          if (oL > left) pushCollider(left, oL, near, far, y0, y1);
          if (oR < right) pushCollider(oR, right, near, far, y0, y1);
          pushCollider(oL, oR, near, far, gy + o.head, y1);
        }
      }
    } else {
      const near = b.z + centre - bayWidth / 2;
      const farZ = b.z + centre + bayWidth / 2;
      const left = line - half;
      const right = line + half;
      if (doors.length === 0) {
        pushCollider(left, right, near, farZ, y0, y1);
      } else {
        for (const o of doors) {
          const oL = b.z + o.at - o.width / 2;
          const oR = b.z + o.at + o.width / 2;
          if (oL > near) pushCollider(left, right, near, oL, y0, y1);
          if (oR < farZ) pushCollider(left, right, oR, farZ, y0, y1);
          pushCollider(left, right, oL, oR, gy + o.head, y1);
        }
      }
    }
  }
}

const SIDE_ORDER = ["n", "s", "e", "w"] as const;

/**
 * Perimeter masonry. Each side is split into equal bays; every bay carries a
 * column of openings. Ruin damage lowers individual bays, never the whole
 * building, and the door bay keeps a real gap.
 */
function buildWalls(b: BuildingSpec, f: FamilyProfile, gy: number, parts: BuildingParts) {
  const total = buildingHeight(b);
  const cond = b.condition;
  const skeleton = cond === "skeleton";
  let bayIndex = 0;

  for (const side of SIDE_ORDER) {
    const axis: "x" | "z" = side === "n" || side === "s" ? "x" : "z";
    const length = axis === "x" ? b.w : b.d;
    const line =
      axis === "x"
        ? b.z + (side === "s" ? 1 : -1) * (b.d / 2 - f.thickness / 2)
        : b.x + (side === "e" ? 1 : -1) * (b.w / 2 - f.thickness / 2);
    const outward = side === "s" || side === "e" ? 1 : -1;

    const inner = length - f.corner * 2;
    let bays = Math.max(1, Math.round(inner / f.bay));
    // An odd bay count on the entrance side puts the door bay exactly on the
    // facade centre line, where the portico and the church portal are drawn.
    if (side === b.door && bays % 2 === 0) bays += 1;
    const bayW = inner / bays;
    const doorBay = Math.floor(bays / 2);
    const start = -length / 2 + f.corner;

    for (let i = 0; i < bays; i++) {
      const centre = start + (i + 0.5) * bayW;
      const seed = hash(b.id + side, i + 1);
      let topFactor = 1;
      if (cond === "shell") topFactor = 0.74 + seed * 0.26;
      else if (cond === "roofless") topFactor = 0.58 + seed * 0.42;
      else if (cond === "collapsed") topFactor = 0.16 + seed * 0.5;
      else if (cond === "colonnade") topFactor = 0.24;

      const openings: Opening[] = [];
      if (skeleton) {
        // Skeleton: only the frame bays survive, no infill panels.
        openings.push({
          at: centre,
          width: bayW - 0.5,
          sill: 0,
          head: total,
          kind: "door",
        });
      } else {
        const isDoorSide = side === b.door && i === doorBay;
        for (let storey = 0; storey < b.storeys; storey++) {
          const base = storey * f.floorHeight;
          if (isDoorSide && storey === 0) {
            openings.push({
              at: centre,
              width: Math.min(f.door.w, bayW - 0.5),
              sill: 0,
              head: f.door.h,
              kind: "door",
            });
            continue;
          }
          if (cond === "foundation") continue;
          const w = Math.min(f.window.w, bayW - 0.7);
          const sill = base + f.window.sill;
          const head = sill + f.window.h;
          // Damaged bays lose their upper openings when the wall is cut low;
          // a few ground windows are simply missing.
          const missing =
            cond === "collapsed" ? seed < 0.3 : cond === "shell" ? seed < 0.1 : false;
          if (missing) continue;
          openings.push({
            at: centre,
            width: w,
            sill,
            head,
            kind: "window",
          });
        }
      }

      // The entrance bay always survives: every building keeps a real door.
      const isDoorBay = side === b.door && i === doorBay;
      const skip = skeleton
        ? false
        : isDoorBay
          ? false
          : cond === "collapsed"
            ? seed > 0.86
            : false;
      if (isDoorBay && topFactor < 0.95) topFactor = 1;
      buildBay(
        { b, f, gy, axis, line, outward, top: total, bore: f.wall, parts, collide: !skeleton },
        centre,
        bayW,
        openings,
        topFactor,
        skip,
      );
      bayIndex++;
    }

    // Corner piers keep the corners readable after bay damage.
    for (const s of [-1, 1]) {
      const at = (s * (length - f.corner)) / 2;
      const pierTop = total * (cond === "collapsed" ? 0.55 : cond === "shell" ? 0.9 : 1);
      parts.boxes.push({
        finish: f.wall,
        x: axis === "x" ? b.x + at : line,
        y: gy + pierTop / 2,
        z: axis === "x" ? line : b.z + at,
        w: axis === "x" ? f.corner : f.thickness + 0.06,
        h: pierTop,
        d: axis === "x" ? f.thickness + 0.06 : f.corner,
        tile: 3,
      });
      parts.colliders.push({
        minX: (axis === "x" ? b.x + at : line) - (axis === "x" ? f.corner : f.thickness + 0.06) / 2,
        maxX: (axis === "x" ? b.x + at : line) + (axis === "x" ? f.corner : f.thickness + 0.06) / 2,
        minZ: (axis === "x" ? line : b.z + at) - (axis === "x" ? f.thickness + 0.06 : f.corner) / 2,
        maxZ: (axis === "x" ? line : b.z + at) + (axis === "x" ? f.thickness + 0.06 : f.corner) / 2,
        minY: gy + 0.15,
        maxY: gy + pierTop,
      });
    }
  }
  void bayIndex;
}

// ---------------------------------------------------------------------------
// Floors, plinths and ceilings
// ---------------------------------------------------------------------------

function buildFloors(b: BuildingSpec, f: FamilyProfile, gy: number, parts: BuildingParts) {
  if (b.condition === "foundation" || b.condition === "skeleton") return;
  const innerW = b.w - f.thickness * 2;
  const innerD = b.d - f.thickness * 2;

  // Ground floor finish (stoneware tiles in the galleries and salons).
  parts.boxes.push({
    finish: b.family === "fire-site" ? "floorTile" : "floorTile",
    x: b.x,
    y: gy + 0.035,
    z: b.z,
    w: innerW,
    h: 0.07,
    d: innerD,
    tile: 2.4,
  });

  // Plinth course, proud of the wall.
  parts.boxes.push({
    finish: "concrete",
    x: b.x,
    y: gy + 0.16,
    z: b.z,
    w: b.w + 0.12,
    h: 0.32,
    d: b.d + 0.12,
    tile: 3,
    noCollide: true,
  });

  // Upper floor slabs: kept where the structure survives, holed where it fell.
  if (b.storeys > 1) {
    for (let storey = 1; storey < b.storeys; storey++) {
      const y = gy + storey * f.floorHeight;
      if (b.condition === "collapsed") {
        // One broken slab fragment only.
        parts.boxes.push({
          finish: "concrete",
          x: b.x - b.w * 0.2,
          y,
          z: b.z,
          w: b.w * 0.5,
          h: 0.24,
          d: innerD,
          tile: 3,
          rotZ: 0.02,
        });
        parts.boxes.push({
          finish: "timber",
          x: b.x + b.w * 0.28,
          y: y + 0.1,
          z: b.z,
          w: 0.18,
          h: 0.2,
          d: innerD * 0.8,
          rotY: 0.02,
        });
      } else {
        // Slab with a stair well left open at the western end.
        const holeW = b.interior === "hotel" ? 6 : 0;
        const slabW = b.w - holeW;
        parts.boxes.push({
          finish: "concrete",
          x: b.x + holeW / 2,
          y,
          z: b.z,
          w: slabW - f.thickness,
          h: 0.26,
          d: innerD,
          tile: 3,
        });
        // Exposed joists below the slab, visible through the ruin.
        for (let i = 0; i < 6; i++) {
          parts.boxes.push({
            finish: "timber",
            x: b.x + (i - 2.5) * (slabW / 7),
            y: y - 0.3,
            z: b.z,
            w: 0.16,
            h: 0.26,
            d: innerD - 0.3,
            noCollide: true,
          });
        }
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Roofs
// ---------------------------------------------------------------------------

function buildRoof(b: BuildingSpec, f: FamilyProfile, gy: number, parts: BuildingParts) {
  const total = buildingHeight(b);
  const eave = gy + total;
  if (b.roof === "none" || b.roof === "canopy") return;

  if (b.roof === "flat" || b.roof === "parapet") {
    // Flat roof slab plus a parapet, broken along the ruin edges.
    parts.boxes.push({
      finish: "concrete",
      x: b.x,
      y: eave + 0.14,
      z: b.z,
      w: b.w + 0.2,
      h: 0.28,
      d: b.d + 0.2,
      tile: 3,
    });
    const ph = b.roof === "parapet" ? 0.85 : 0.45;
    const segments = 6;
    for (const side of SIDE_ORDER) {
      const axis: "x" | "z" = side === "n" || side === "s" ? "x" : "z";
      const length = axis === "x" ? b.w : b.d;
      const line =
        axis === "x"
          ? b.z + (side === "s" ? 1 : -1) * (b.d / 2)
          : b.x + (side === "e" ? 1 : -1) * (b.w / 2);
      for (let i = 0; i < segments; i++) {
        const seed = hash(b.id + "parapet" + side, i);
        if (b.condition === "collapsed" && seed < 0.5) continue;
        if (b.condition === "shell" && seed < 0.2) continue;
        const segLen = length / segments;
        const at = -length / 2 + (i + 0.5) * segLen;
        const h = ph * (b.condition === "weathered" ? 1 : 0.55 + seed * 0.45);
        parts.boxes.push({
          finish: f.wall,
          x: axis === "x" ? b.x + at : line,
          y: eave + 0.2 + h / 2,
          z: axis === "x" ? line : b.z + at,
          w: axis === "x" ? segLen : 0.34,
          h,
          d: axis === "x" ? 0.34 : segLen,
          tile: 3,
        });
      }
    }
    return;
  }

  const ridgeAlongX = b.w >= b.d;
  const w = ridgeAlongX ? b.w : b.d;
  const d = ridgeAlongX ? b.d : b.w;
  const rise = b.roof === "hip" ? d * 0.34 : d * 0.42;
  let remaining = 1;
  if (b.condition === "roofless") remaining = 0.55;
  else if (b.condition === "shell") remaining = 0.3;
  else if (b.condition === "collapsed") remaining = 0.12;

  parts.roofs.push({
    kind: b.roof === "hip" ? "hip" : "gable",
    x: b.x,
    y: eave,
    z: b.z,
    w,
    d,
    rise,
    remaining,
    finish: f.roofFinish,
    // A masonry gable end outlives the covering it carried.
    endWalls: b.roof === "gable" && remaining > 0.25,
    endFinish: f.wall,
    rotated: !ridgeAlongX,
    rafters: remaining < 0.9,
    note: `${b.roof} roof, ${Math.round(remaining * 100)}% surviving`,
  });

  // Exposed ridge beam and a few rafters where the covering has gone. Both are
  // kept inside the surviving part of the roof so nothing floats free.
  if (remaining < 0.9) {
    const half = w / 2;
    const ridgeY = eave + rise;
    const keptLen = (w * Math.round(3 * remaining)) / 3;
    if (remaining >= 0.5) {
      parts.boxes.push({
        finish: "timber",
        x: b.x - w / 2 + keptLen / 2,
        y: ridgeY - (ridgeAlongX ? 0.14 : 0.5),
        z: b.z,
        w: ridgeAlongX ? keptLen : 0.2,
        h: ridgeAlongX ? 0.28 : 0.2,
        d: ridgeAlongX ? 0.2 : keptLen,
        noCollide: true,
      });
    }
    for (let i = 0; i < 7; i++) {
      const t = -0.5 + (i + 0.5) / 7;
      const px = b.x + t * keptLen;
      if (ridgeAlongX) {
        for (const s of [-1, 1]) {
          const len = Math.hypot(d / 2, rise);
          parts.boxes.push({
            finish: "timber",
            x: px,
            y: eave + rise / 2 - 0.08,
            z: b.z + (s * d) / 4,
            w: 0.2,
            h: 0.22,
            d: len,
            rotX: s * Math.atan2(rise, d / 2),
            noCollide: true,
          });
          // Purlins run with the ridge so the frame reads as a roof, not sticks.
          for (const f2 of [0.42, 0.76]) {
            parts.boxes.push({
              finish: "timber",
              x: px,
              y: eave + rise * f2 - 0.02,
              z: b.z + s * (d / 2) * (1 - f2),
              w: 0.12,
              h: 0.13,
              d: keptLen / 3.4,
              noCollide: true,
            });
          }
        }
      } else {
        for (const s of [-1, 1]) {
          parts.boxes.push({
            finish: "timber",
            x: b.x + (s * d) / 4,
            y: eave + rise / 2 - 0.08,
            z: b.z + t * w * remaining,
            w: 0.14,
            h: 0.16,
            d: Math.hypot(w / 2, rise),
            rotZ: -s * Math.atan2(rise, w / 2),
            noCollide: true,
          });
        }
      }
    }
    void half;
  }
}

// ---------------------------------------------------------------------------
// Facade detail
// ---------------------------------------------------------------------------

function buildFacadeDetail(
  b: BuildingSpec,
  f: FamilyProfile,
  gy: number,
  parts: BuildingParts,
) {
  const total = buildingHeight(b);
  const eave = gy + total;
  const doorIsX = b.door === "n" || b.door === "s";
  const front = doorIsX
    ? b.z + (b.door === "s" ? 1 : -1) * (b.d / 2)
    : b.x + (b.door === "e" ? 1 : -1) * (b.w / 2);
  const out = b.door === "s" || b.door === "e" ? 1 : -1;
  const frontLen = doorIsX ? b.w : b.d;

  // Entrance steps and threshold.
  parts.boxes.push({
    finish: "concrete",
    x: doorIsX ? b.x : front + out * 0.9,
    y: gy + 0.11,
    z: doorIsX ? front + out * 0.9 : b.z,
    w: doorIsX ? f.door.w + 1.4 : 1.9,
    h: 0.22,
    d: doorIsX ? 1.9 : f.door.w + 1.4,
    tile: 2,
  });

  if (b.family === "hotel-grand" || b.family === "civic-block") {
    // Portico: two pilasters, a head beam and a projecting cornice.
    const px = f.door.w / 2 + 0.55;
    for (const s of [-1, 1]) {
      parts.boxes.push({
        finish: f.trim,
        x: doorIsX ? b.x + s * px : front + out * 0.22,
        y: gy + 2.2,
        z: doorIsX ? front + out * 0.22 : b.z + s * px,
        w: doorIsX ? 0.55 : 0.42,
        h: 4.4,
        d: doorIsX ? 0.42 : 0.55,
        tile: 2,
      });
    }
    parts.boxes.push({
      finish: f.trim,
      x: doorIsX ? b.x : front + out * 0.24,
      y: gy + 4.55,
      z: doorIsX ? front + out * 0.24 : b.z,
      w: doorIsX ? f.door.w + 2.3 : 1.1,
      h: 0.38,
      d: doorIsX ? 1.1 : f.door.w + 2.3,
      tile: 2,
    });
    // Steps up to the portico.
    parts.boxes.push({
      finish: "concrete",
      x: doorIsX ? b.x : front + out * 1.7,
      y: gy + 0.09,
      z: doorIsX ? front + out * 1.7 : b.z,
      w: doorIsX ? f.door.w + 2.6 : 1.5,
      h: 0.18,
      d: doorIsX ? 1.5 : f.door.w + 2.6,
      tile: 2,
    });
  }

  // Balconies: upper-storey floor-level slabs with corroded railings.
  if (b.family === "hotel-grand" || b.family === "house-two-storey" || b.family === "hospedaje") {
    for (let storey = 1; storey < b.storeys; storey++) {
      const y = gy + storey * f.floorHeight;
      if (b.condition === "collapsed" && storey % 2 === 1) continue;
      const bays = Math.max(1, Math.round((frontLen - f.corner * 2) / f.bay));
      const bayW = (frontLen - f.corner * 2) / bays;
      for (let i = 0; i < bays; i++) {
        const seed = hash(b.id + "balc", i + storey * 10);
        if (b.condition !== "weathered" && seed < 0.25) continue;
        const at = -frontLen / 2 + f.corner + (i + 0.5) * bayW;
        const depth = 1.25;
        const bx = doorIsX ? b.x + at : front + out * (depth / 2);
        const bz = doorIsX ? front + out * (depth / 2) : b.z + at;
        parts.boxes.push({
          finish: "concrete",
          x: bx,
          y: y - 0.12,
          z: bz,
          w: doorIsX ? bayW - 0.5 : depth,
          h: 0.24,
          d: doorIsX ? depth : bayW - 0.5,
          tile: 2.5,
        });
        // Railings: a top rail and vertical bars, corroded thin metal.
        const railY = y + 0.85;
        const railLen = bayW - 0.6;
        parts.boxes.push({
          finish: "rustMetal",
          x: doorIsX ? b.x + at : front + out * depth,
          y: railY,
          z: doorIsX ? front + out * depth : b.z + at,
          w: doorIsX ? railLen : 0.05,
          h: 0.06,
          d: doorIsX ? 0.05 : railLen,
          noCollide: true,
        });
        for (let k = 1; k < 7; k++) {
          const t = -0.5 + k / 7;
          if (hash(b.id + "bar" + i, k + storey * 5) < 0.25) continue;
          parts.boxes.push({
            finish: "rustMetal",
            x: doorIsX ? b.x + at + t * railLen : front + out * depth,
            y: y + 0.45,
            z: doorIsX ? front + out * depth : b.z + at + t * railLen,
            w: 0.035,
            h: 0.8,
            d: 0.035,
            noCollide: true,
          });
        }
      }
    }
  }

  // Street veranda for the low houses and the second-row hotel.
  if (b.family === "house-masonry" || b.family === "hotel-veranda" || b.family === "hospedaje") {
    const depth = 2.1;
    const vy = gy + Math.min(3.0, total - 0.9);
    parts.boxes.push({
      finish: "timber",
      x: doorIsX ? b.x : front + out * (depth / 2),
      y: vy,
      z: doorIsX ? front + out * (depth / 2) : b.z,
      w: doorIsX ? frontLen - 1 : depth,
      h: 0.16,
      d: doorIsX ? depth : frontLen - 1,
      tile: 2.4,
    });
    const posts = Math.max(2, Math.round(frontLen / 3.2));
    for (let i = 0; i < posts; i++) {
      const at = -frontLen / 2 + 0.9 + (i * (frontLen - 1.8)) / (posts - 1 || 1);
      parts.boxes.push({
        finish: "timber",
        x: doorIsX ? b.x + at : front + out * depth,
        y: gy + 1.4,
        z: doorIsX ? front + out * depth : b.z + at,
        w: 0.14,
        h: 2.8,
        d: 0.14,
        rotZ: hash(b.id + "post", i) * 0.03 - 0.015,
        noCollide: true,
      });
    }
    // Fallen veranda roof fragment against the facade.
    parts.boxes.push({
      finish: "roofTile",
      x: doorIsX ? b.x + 2.5 : front + out * 3.6,
      y: gy + 0.28,
      z: doorIsX ? front + out * 3.6 : b.z + 2.5,
      w: 3.2,
      h: 0.3,
      d: 2.0,
      rotY: 0.24,
      rotZ: 0.06,
      noCollide: true,
    });
  }

  // Shopfront: glazed band, sign board and an awning bracket line.
  if (b.family === "shop-row") {
    const bays = Math.max(1, Math.round((frontLen - f.corner * 2) / f.bay));
    for (let i = 0; i < bays; i++) {
      const at = -frontLen / 2 + f.corner + (i + 0.5) * (frontLen - f.corner * 2) / bays;
      const seed = hash(b.id + "shop", i);
      parts.boxes.push({
        finish: "plaster",
        x: doorIsX ? b.x + at : front + out * 0.14,
        y: gy + 3.3,
        z: doorIsX ? front + out * 0.14 : b.z + at,
        w: doorIsX ? f.bay - 0.9 : 0.14,
        h: 0.62,
        d: doorIsX ? 0.14 : f.bay - 0.9,
        noCollide: true,
      });
      if (seed > 0.4) {
        // Surviving awning bars.
        for (const s of [-1, 1]) {
          parts.boxes.push({
            finish: "rustMetal",
            x: doorIsX ? b.x + at + s * 0.8 : front + out * 0.75,
            y: gy + 2.85,
            z: doorIsX ? front + out * 0.75 : b.z + at + s * 0.8,
            w: 0.06,
            h: 0.06,
            d: 1.5,
            rotY: doorIsX ? Math.PI / 2 : 0,
            rotX: doorIsX ? 0 : -0.35,
            noCollide: true,
          });
        }
      }
    }
  }

  // Cornice line.
  if (b.condition !== "collapsed" && b.roof !== "none") {
    parts.boxes.push({
      finish: f.trim,
      x: b.x,
      y: eave - 0.22,
      z: b.z,
      w: b.w + 0.3,
      h: 0.28,
      d: b.d + 0.3,
      tile: 3,
      noCollide: true,
    });
  }

  // Chimney stack, seated on the wall head.
  if ((b.family === "house-masonry" || b.family === "hotel-veranda") && b.condition !== "collapsed") {
    parts.boxes.push({
      finish: "brick",
      x: b.x + b.w * 0.26,
      y: eave + (b.roof === "gable" ? 1.5 : 0.9),
      z: b.z + b.d * 0.18,
      w: 0.8,
      h: 2.0,
      d: 0.9,
      tile: 2,
    });
  }
}

// ---------------------------------------------------------------------------
// Interiors
// ---------------------------------------------------------------------------

function interiorWall(
  parts: BuildingParts,
  f: FamilyProfile,
  gy: number,
  x: number,
  z: number,
  w: number,
  d: number,
  height: number,
  openings: Array<{ at: number; width: number; axis: "x" | "z" }>,
) {
  const axis: "x" | "z" = w >= d ? "x" : "z";
  const length = axis === "x" ? w : d;
  const t = 0.22;
  let cursor = -length / 2;
  const sorted = [...openings].sort((p, q) => p.at - q.at);
  const solid = (from: number, to: number) => {
    const mid = (from + to) / 2;
    if (to - from < 0.05) return;
    parts.boxes.push({
      finish: f.inner,
      x: axis === "x" ? x + mid : x,
      y: gy + height / 2,
      z: axis === "x" ? z : z + mid,
      w: axis === "x" ? to - from : t,
      h: height,
      d: axis === "x" ? t : to - from,
      tile: 2.6,
    });
    parts.colliders.push({
      minX: axis === "x" ? x + from : x - t / 2,
      maxX: axis === "x" ? x + to : x + t / 2,
      minZ: axis === "x" ? z - t / 2 : z + from,
      maxZ: axis === "x" ? z + t / 2 : z + to,
      minY: gy + 0.1,
      maxY: gy + height,
    });
  };
  for (const o of sorted) {
    const from = o.at - o.width / 2;
    if (from > cursor) solid(cursor, from);
    // Lintel above the interior opening.
    const mid = o.at;
    parts.boxes.push({
      finish: f.inner,
      x: axis === "x" ? x + mid : x,
      y: gy + height - 0.25,
      z: axis === "x" ? z : z + mid,
      w: axis === "x" ? o.width : t,
      h: 0.5,
      d: axis === "x" ? t : o.width,
      tile: 2.6,
    });
    cursor = o.at + o.width / 2;
  }
  if (cursor < length / 2) solid(cursor, length / 2);
}

function buildInterior(
  b: BuildingSpec,
  f: FamilyProfile,
  gy: number,
  parts: BuildingParts,
) {
  if (!b.interior) return;
  // Interior partitions stop under the first-floor slab, never at the roof.
  const ceiling = f.floorHeight - 0.32;
  const lights = parts.lights;

  if (b.interior === "hotel") {
    // Documented programme of the post-1930 Radium Hotel: three salons, a
    // dining room, thirteen rooms, three baths and two kitchens. Here: entry
    // lobby with reception, a spine gallery, guest rooms off it, stair hall.
    // Plan (world offsets from the building centre):
    //   lobby        x +12 .. +19.5, z -6 .. +6
    //   gallery      x -19 .. +12,   z -1 .. +4
    //   rooms south  x -19 .. +6,    z -9 .. -1
    //   rooms north  x -19 .. +8,    z +4 .. +8.5
    //   stair        x -17 .. -12,   z +4.5 .. +8.5
    const hallH = ceiling;
    // Lobby / gallery partition, doorway on the gallery axis.
    interiorWall(parts, f, gy, b.x + 8, b.z, 0.22, 12, hallH, [
      { at: 3, width: 2.6, axis: "z" },
    ]);
    // South room wall, two room doors and a service door.
    interiorWall(parts, f, gy, b.x - 6.5, b.z + 1, 25, 0.22, hallH, [
      { at: -12, width: 1.15, axis: "x" },
      { at: -4, width: 1.15, axis: "x" },
      { at: 2, width: 1.15, axis: "x" },
    ]);
    // North room wall, one room door and the stair opening.
    interiorWall(parts, f, gy, b.x - 5.5, b.z + 5, 27, 0.22, hallH, [
      { at: -12, width: 1.2, axis: "x" },
      { at: 4, width: 1.1, axis: "x" },
    ]);
    // Room partitions across the south range.
    for (const ox of [-15.5, -9.5, -1.5]) {
      interiorWall(parts, f, gy, b.x + ox, b.z - 4, 0.22, 6, hallH, []);
    }

    // Reception counter, kept as built joinery rather than furniture.
    parts.boxes.push({
      finish: "timber",
      x: b.x + 13,
      y: gy + 0.55,
      z: b.z - 4.2,
      w: 4.4,
      h: 1.1,
      d: 0.75,
      tile: 2,
    });
    // Key rack on the lobby wall.
    parts.boxes.push({
      finish: "timber",
      x: b.x + 13,
      y: gy + 1.95,
      z: b.z - 8.1,
      w: 3.2,
      h: 1.5,
      d: 0.18,
      tile: 1.6,
      noCollide: true,
    });
    // Ceiling beams under the first floor slab.
    for (let i = 0; i < 5; i++) {
      parts.boxes.push({
        finish: "timber",
        x: b.x - 8 + i * 7.6,
        y: gy + ceiling + 0.12,
        z: b.z,
        w: 0.2,
        h: 0.3,
        d: b.d - 1.4,
        noCollide: true,
      });
    }

    // Stair: a flight rising north from the gallery to the first floor,
    // broken at the landing. The ruin has no surviving upper slab, so the
    // flight is architecture, not a route: the collapse closes the stair.
    const sx = b.x - 15.5;
    const sz = b.z + 4.6;
    for (let i = 0; i < 9; i++) {
      const h = 0.18 * (i + 1);
      parts.boxes.push({
        finish: "concrete",
        x: sx,
        y: gy + h / 2,
        z: sz + i * 0.34,
        w: 3.4,
        h,
        d: 0.36,
        tile: 2,
        noCollide: true,
      });
    }
    // Collapsed landing and rubble that closes the flight.
    parts.boxes.push({
      finish: "concrete",
      x: sx,
      y: gy + 1.5,
      z: sz + 3.5,
      w: 3.6,
      h: 1.5,
      d: 1.9,
      rotZ: 0.05,
      tile: 2.4,
    });
    parts.colliders.push({
      minX: sx - 1.9,
      maxX: sx + 1.9,
      minZ: sz + 2.5,
      maxZ: sz + 4.6,
      minY: gy + 0.1,
      maxY: gy + 2.4,
    });
    // Handrail stubs on the surviving lower flight.
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        parts.boxes.push({
          finish: "rustMetal",
          x: sx + s * 1.65,
          y: gy + 0.35 + i * 0.34,
          z: sz + i * 0.34,
          w: 0.05,
          h: 0.9,
          d: 0.05,
          noCollide: true,
        });
      }
    }

    // Restrained local light, not stage lighting: a low warm pool in the
    // lobby and a weaker one down the gallery, both near the ceiling.
    lights.push({
      x: b.x + 5,
      y: gy + 3.1,
      z: b.z - 4,
      intensity: 0.85,
      distance: 22,
      color: "#d8c8a4",
    });
    lights.push({
      x: b.x - 10,
      y: gy + 3.0,
      z: b.z + 1,
      intensity: 0.45,
      distance: 16,
      color: "#c2b69c",
    });
    return;
  }

  if (b.interior === "nave") {
    // Aisle arcade: two rows of piers with arches left open to the nave.
    for (let i = 0; i < 5; i++) {
      for (const s of [-1, 1]) {
        parts.boxes.push({
          finish: f.trim,
          x: b.x + s * (b.w / 2 - 3.2),
          y: gy + 2.6,
          z: b.z - b.d / 2 + 4 + i * 4.4,
          w: 0.72,
          h: 5.2,
          d: 0.72,
          tile: 2.4,
        });
      }
    }
    // Sanctuary step and altar block.
    parts.boxes.push({
      finish: "stone",
      x: b.x,
      y: gy + 0.13,
      z: b.z - b.d / 2 + 3,
      w: b.w - 2.2,
      h: 0.26,
      d: 3.2,
      tile: 2.4,
    });
    parts.boxes.push({
      finish: "stone",
      x: b.x,
      y: gy + 0.72,
      z: b.z - b.d / 2 + 2.4,
      w: 2.4,
      h: 1.2,
      d: 1.0,
      tile: 2,
    });
    lights.push({
      x: b.x,
      y: gy + 6.2,
      z: b.z - b.d / 2 + 6,
      intensity: 1.1,
      distance: 24,
      color: "#cfc5aa",
    });
    return;
  }

  if (b.interior === "waiting-room") {
    interiorWall(parts, f, gy, b.x - 2, b.z, 0.22, b.d - 1.2, ceiling, [
      { at: 0.5, width: 1.6, axis: "z" },
    ]);
    // Benches along the waiting room wall.
    parts.boxes.push({
      finish: "timber",
      x: b.x + 2.4,
      y: gy + 0.46,
      z: b.z,
      w: 0.55,
      h: 0.1,
      d: b.d - 3.6,
      tile: 2,
    });
    for (let i = 0; i < 3; i++) {
      parts.boxes.push({
        finish: "timber",
        x: b.x + 2.4,
        y: gy + 0.22,
        z: b.z - 3 + i * 3,
        w: 0.4,
        h: 0.44,
        d: 0.4,
        noCollide: true,
      });
    }
    lights.push({
      x: b.x + 1,
      y: gy + 3.3,
      z: b.z,
      intensity: 1.0,
      distance: 18,
      color: "#d3c7a8",
    });
    return;
  }

  if (b.interior === "lobby") {
    // A modest public room: counter, corridor opening, tiled floor.
    interiorWall(parts, f, gy, b.x - 5, b.z, 0.22, b.d - 1.2, ceiling, [
      { at: 1.0, width: 2.0, axis: "z" },
    ]);
    parts.boxes.push({
      finish: "timber",
      x: b.x + 3.4,
      y: gy + 0.5,
      z: b.z + b.d * 0.2,
      w: 3.2,
      h: 1.0,
      d: 0.7,
      tile: 2,
    });
    lights.push({
      x: b.x,
      y: gy + 2.8,
      z: b.z,
      intensity: 2.6,
      distance: 12,
      color: "#c9bda1",
    });
    return;
  }

  if (b.interior === "living" || b.interior === "shop") {
    interiorWall(parts, f, gy, b.x, b.z + 1.6, b.w - 1.2, 0.22, ceiling, [
      { at: 2.4, width: 1.2, axis: "x" },
    ]);
    lights.push({
      x: b.x,
      y: gy + 2.4,
      z: b.z - 1,
      intensity: 1.8,
      distance: 9,
      color: "#c6baa0",
    });
  }
}

// ---------------------------------------------------------------------------
// Landmark-specific architecture
// ---------------------------------------------------------------------------

function buildChurch(b: BuildingSpec, f: FamilyProfile, gy: number, parts: BuildingParts) {
  // Buttresses along the nave walls.
  for (let i = 0; i < 4; i++) {
    for (const s of [-1, 1]) {
      parts.boxes.push({
        finish: f.wall,
        x: b.x + s * (b.w / 2 + 0.28),
        y: gy + 2.6,
        z: b.z - b.d / 2 + 3 + (i * (b.d - 6)) / 3,
        w: 0.7,
        h: 5.2,
        d: 1.1,
        tile: 3,
      });
    }
  }
  // Arched west portal: two jambs, a stepped arch and a threshold.
  const fx = b.x - b.w / 2;
  for (const s of [-1, 1]) {
    parts.boxes.push({
      finish: f.trim,
      x: fx - 0.16,
      y: gy + 1.9,
      z: b.z + s * 1.55,
      w: 0.34,
      h: 3.8,
      d: 0.5,
      tile: 2,
    });
  }
  for (let i = 0; i < 5; i++) {
    const t = (i + 0.5) / 5;
    const half = 1.75 * Math.cos((t - 0.5) * Math.PI * 0.82);
    parts.boxes.push({
      finish: f.trim,
      x: fx - 0.18,
      y: gy + 4.0 + 0.72 * Math.sin(t * Math.PI * 0.5),
      z: b.z,
      w: 0.32,
      h: 0.34,
      d: Math.max(0.5, half * 2),
      tile: 2,
      noCollide: true,
    });
  }
  // Rose window over the portal, built from four masonry segments.
  parts.boxes.push({
    finish: f.trim,
    x: fx - 0.1,
    y: gy + 6.2,
    z: b.z,
    w: 0.22,
    h: 2.0,
    d: 0.34,
    tile: 2,
    noCollide: true,
  });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    parts.boxes.push({
      finish: "glass",
      x: fx - 0.16,
      y: gy + 6.2 + Math.sin(a) * 0.72,
      z: b.z + Math.cos(a) * 0.72,
      w: 0.06,
      h: 0.5,
      d: 0.5,
      rotX: a,
      noCollide: true,
    });
  }

  // Bell tower against the north-east corner, broken above the belfry.
  const tx = b.x + b.w / 2 - 1.4;
  const tz = b.z - b.d / 2 + 1.4;
  parts.boxes.push({
    finish: f.wall,
    x: tx,
    y: gy + 5.2,
    z: tz,
    w: 4.4,
    h: 10.4,
    d: 4.4,
    tile: 3.2,
  });
  parts.colliders.push({
    minX: tx - 2.2,
    maxX: tx + 2.2,
    minZ: tz - 2.2,
    maxZ: tz + 2.2,
    minY: gy + 0.1,
    maxY: gy + 10.4,
  });
  // Belfry openings on two faces.
  for (const [dx, dz, w, d] of [
    [0, -2.2, 1.5, 0.2],
    [-2.2, 0, 0.2, 1.5],
  ]) {
    parts.boxes.push({
      finish: "darkInterior",
      x: tx + dx,
      y: gy + 8.2,
      z: tz + dz,
      w,
      h: 2.2,
      d,
      noCollide: true,
    });
  }
  // Broken top: a slanted wall head instead of a clean cap.
  parts.boxes.push({
    finish: f.wall,
    x: tx,
    y: gy + 10.9,
    z: tz,
    w: 4.5,
    h: 1.0,
    d: 4.5,
    rotZ: 0.06,
    tile: 3,
  });
  // Fallen cross finial in the nave rubble.
  parts.boxes.push({
    finish: "ironwork",
    x: b.x + 1.2,
    y: gy + 0.18,
    z: b.z + 4,
    w: 2.4,
    h: 0.12,
    d: 0.12,
    rotY: 0.8,
    noCollide: true,
  });
}

function buildBalneario(b: BuildingSpec, f: FamilyProfile, gy: number, parts: BuildingParts) {
  /**
   * The 1968–71 complex stood between the pavilion and the dyke, on the
   * former beach. The terrain here is a heightfield, so the pools are shallow
   * basins lifted just above grade and surrounded by a raised concrete deck:
   * a genuinely sunken pool would be buried by the ground mesh.
   */
  const deckTop = gy + 0.4;
  // A 20 x 40 m terrace west-south of the pavilion, toward the dyke and the
  // former beach. The recorded main pool held 1,600 m²; at this footprint the
  // basin is a reduced 16 x 26 m, which the research note records.
  const poolX = b.x - 28;
  const poolZ = b.z - 4;
  const poolW = 16;
  const poolD = 26;
  const x0 = poolX - poolW / 2;
  const x1 = poolX + poolW / 2;
  const z0 = poolZ - poolD / 2;
  const z1 = poolZ + poolD / 2;
  const deckX0 = b.x - 38;
  const deckX1 = b.x - 18;
  const deckZ0 = b.z - 24;
  const deckZ1 = b.z + 16;

  const slab = (x0s: number, x1s: number, z0s: number, z1s: number, finish: VillaFinish = "concrete") => {
    parts.boxes.push({
      finish,
      x: (x0s + x1s) / 2,
      y: gy + 0.2,
      z: (z0s + z1s) / 2,
      w: x1s - x0s,
      h: 0.4,
      d: z1s - z0s,
      tile: 3.5,
    });
  };

  // Deck ring around the main pool.
  slab(deckX0, deckX1, deckZ0, z0);
  slab(deckX0, deckX1, z1, deckZ1);
  slab(deckX0, x0, z0, z1);
  slab(x1, deckX1, z0, z1);

  // Empty main pool: 1,600 m² of water at 1.5 m depth, now a tiled basin.
  parts.boxes.push({
    finish: "floorTile",
    x: poolX,
    y: gy + 0.08,
    z: poolZ,
    w: poolW - 0.4,
    h: 0.16,
    d: poolD - 0.4,
    tile: 2,
  });
  for (const [ox, oz, w, d] of [
    [0, -poolD / 2, poolW + 0.9, 0.45],
    [0, poolD / 2, poolW + 0.9, 0.45],
    [-poolW / 2, 0, 0.45, poolD],
    [poolW / 2, 0, 0.45, poolD],
  ]) {
    parts.boxes.push({
      finish: "concrete",
      x: poolX + ox,
      y: gy + 0.19,
      z: poolZ + oz,
      w,
      h: 0.5,
      d,
      tile: 2.4,
    });
    parts.colliders.push({
      minX: poolX + ox - w / 2,
      maxX: poolX + ox + w / 2,
      minZ: poolZ + oz - d / 2,
      maxZ: poolZ + oz + d / 2,
      minY: gy,
      maxY: gy + 0.44,
    });
  }

  // Children's pool, at the town end of the terrace.
  const kidX = b.x - 28;
  const kidZ = b.z + 13;
  parts.boxes.push({
    finish: "floorTile",
    x: kidX,
    y: gy + 0.44,
    z: kidZ,
    w: 7.4,
    h: 0.08,
    d: 5.4,
    tile: 2,
  });
  for (const [ox, oz, w, d] of [
    [0, -2.9, 8.4, 0.4],
    [0, 2.9, 8.4, 0.4],
    [-4.1, 0, 0.4, 5.4],
    [4.1, 0, 0.4, 5.4],
  ]) {
    parts.boxes.push({
      finish: "concrete",
      x: kidX + ox,
      y: gy + 0.62,
      z: kidZ + oz,
      w,
      h: 0.36,
      d,
      tile: 2.2,
    });
  }

  // Hyperbolic-paraboloid shells, 'the mushrooms', on central columns. The
  // membrane itself is a real hypar surface built by the renderer.
  const canopy = (cx: number, cz: number, size: number, height: number, phase = 0) => {
    parts.boxes.push({
      finish: "concrete",
      x: cx,
      y: gy + 0.2 + (height - 1.2) / 2,
      z: cz,
      w: 0.7,
      h: height - 1.2,
      d: 0.7,
      tile: 2,
    });
    parts.colliders.push({
      minX: cx - 0.4,
      maxX: cx + 0.4,
      minZ: cz - 0.4,
      maxZ: cz + 0.4,
      minY: gy,
      maxY: gy + height,
    });
    parts.shells.push({
      x: cx,
      y: gy + height,
      z: cz,
      size,
      rise: size * 0.34,
      phase,
      finish: "concrete",
    });
  };
  canopy(b.x - 22, b.z, 9, 5.6, 0);
  canopy(b.x - 33, b.z - 10, 8, 5.0, 1);
  canopy(b.x - 24, b.z - 20, 7.5, 4.6, 0.5);
  // A fourth shell collapsed across the deck.
  parts.boxes.push({
    finish: "concrete",
    x: b.x - 36,
    y: gy + 1.2,
    z: b.z + 6,
    w: 8.5,
    h: 0.3,
    d: 6.5,
    rotZ: 0.46,
    rotY: 0.28,
    tile: 3,
  });

  // Rambla and steps down toward the former beach, on the dyke side.
  for (let i = 0; i < 5; i++) {
    parts.boxes.push({
      finish: "concrete",
      x: deckX0 - 1 - i * 0.95,
      y: gy + 0.22 - i * 0.09,
      z: b.z,
      w: 0.95,
      h: 0.3 - i * 0.05,
      d: 16,
      tile: 2.4,
    });
  }

  // The large orange supply tank, still standing south of the pavilion.
  const tankX = b.x + 9;
  const tankZ = b.z - 14;
  parts.boxes.push({
    finish: "rustMetal",
    x: tankX,
    y: gy + 4.3,
    z: tankZ,
    w: 4.8,
    h: 4.4,
    d: 4.8,
    tile: 3,
  });
  for (const [ox, oz] of [
    [-1.6, -1.6],
    [1.6, -1.6],
    [-1.6, 1.6],
    [1.6, 1.6],
  ]) {
    parts.boxes.push({
      finish: "rustMetal",
      x: tankX + ox,
      y: gy + 1.1,
      z: tankZ + oz,
      w: 0.24,
      h: 2.2,
      d: 0.24,
      noCollide: true,
    });
  }
  parts.colliders.push({
    minX: tankX - 2.6,
    maxX: tankX + 2.6,
    minZ: tankZ - 2.6,
    maxZ: tankZ + 2.6,
    minY: gy,
    maxY: gy + 6.6,
  });

  // Changing rooms, showers and first aid behind the shells.
  for (let i = 0; i < 4; i++) {
    parts.boxes.push({
      finish: "concrete",
      x: b.x + 18 + i * 3.4,
      y: gy + 1.9,
      z: b.z - 2,
      w: 3.0,
      h: 3.8,
      d: 7.5,
      tile: 3,
    });
    parts.boxes.push({
      finish: "darkInterior",
      x: b.x + 19.4 + i * 3.4,
      y: gy + 1.2,
      z: b.z - 5.8,
      w: 0.9,
      h: 2.1,
      d: 0.1,
      noCollide: true,
    });
    parts.colliders.push({
      minX: b.x + 16.5 + i * 3.4,
      maxX: b.x + 19.5 + i * 3.4,
      minZ: b.z - 5.8,
      maxZ: b.z + 1.8,
      minY: gy,
      maxY: gy + 3.8,
    });
  }
  void f;
  void deckTop;
}

function buildCastle(b: BuildingSpec, f: FamilyProfile, gy: number, parts: BuildingParts) {
  // Two round turrets; the north one stands at half height, the south one lies
  // on the ground.
  parts.boxes.push({
    finish: "stone",
    x: b.x - b.w / 2 + 1.6,
    y: gy + 3.4,
    z: b.z - b.d / 2 + 1.6,
    w: 3.2,
    h: 6.8,
    d: 3.2,
    rotY: Math.PI / 8,
    tile: 2.6,
  });
  parts.boxes.push({
    finish: "stone",
    x: b.x + b.w / 2 - 1.4,
    y: gy + 1.6,
    z: b.z + b.d / 2 - 1.4,
    w: 3.0,
    h: 3.2,
    d: 3.0,
    rotY: Math.PI / 8,
    tile: 2.6,
  });
  // Fallen turret lying in the yard.
  parts.boxes.push({
    finish: "stone",
    x: b.x + b.w / 2 + 3.6,
    y: gy + 1.4,
    z: b.z + 1.2,
    w: 3.0,
    h: 3.0,
    d: 7.2,
    rotY: 0.35,
    rotZ: Math.PI / 2,
    tile: 2.6,
  });
  // Crenellated parapet fragments.
  for (let i = 0; i < 6; i++) {
    if (hash(b.id + "merlon", i) < 0.4) continue;
    parts.boxes.push({
      finish: "stone",
      x: b.x - b.w / 2 + 1 + i * 2.6,
      y: gy + 7.0,
      z: b.z - b.d / 2,
      w: 1.0,
      h: 0.9,
      d: 0.55,
      noCollide: true,
    });
  }
  // Chapel window tracery remnant.
  parts.boxes.push({
    finish: "stone",
    x: b.x,
    y: gy + 5.0,
    z: b.z - b.d / 2 + 0.1,
    w: 1.2,
    h: 2.4,
    d: 0.2,
    noCollide: true,
  });
}

function buildMatadero(b: BuildingSpec, f: FamilyProfile, gy: number, parts: BuildingParts) {
  // Salamone's austere vertical massing: a tall tower and cut grooves.
  const tx = b.x + b.w / 2 - 3;
  parts.boxes.push({
    finish: "brick",
    x: tx,
    y: gy + 7.4,
    z: b.z - b.d / 2 - 1.6,
    w: 5.4,
    h: 14.8,
    d: 5.4,
    tile: 3.2,
  });
  parts.boxes.push({
    finish: "concrete",
    x: tx,
    y: gy + 15.0,
    z: b.z - b.d / 2 - 1.6,
    w: 5.9,
    h: 0.5,
    d: 5.9,
    tile: 2,
  });
  for (let i = 0; i < 4; i++) {
    parts.boxes.push({
      finish: "brick",
      x: tx - 2.6 + i * 1.74,
      y: gy + 12.4,
      z: b.z - b.d / 2 - 4.3,
      w: 0.5,
      h: 2.6,
      d: 0.3,
      noCollide: true,
    });
  }
  parts.colliders.push({
    minX: tx - 2.7,
    maxX: tx + 2.7,
    minZ: b.z - b.d / 2 - 4.3,
    maxZ: b.z - b.d / 2 + 1.1,
    minY: gy,
    maxY: gy + 15.2,
  });
  // Tall portal opening in the main hall.
  parts.boxes.push({
    finish: "concrete",
    x: b.x - b.w / 2 - 0.1,
    y: gy + 2.4,
    z: b.z,
    w: 0.3,
    h: 4.8,
    d: 3.6,
    noCollide: true,
  });
  void f;
}

function buildFireSite(b: BuildingSpec, f: FamilyProfile, gy: number, parts: BuildingParts) {
  // 30 cm brick footings, four to five courses high: the documented remains of
  // the first Radium Hotel after the 19 November 1931 fire and demolition.
  const footingH = 0.62;
  const rooms = [
    [-b.w / 2, -b.d / 2, b.w, b.d],
  ];
  const outer = rooms[0];
  const wall = (x: number, z: number, w: number, d: number) => {
    parts.boxes.push({
      finish: "brick",
      x,
      y: gy + footingH / 2,
      z,
      w,
      h: footingH,
      d,
      tile: 2.2,
    });
    parts.colliders.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      minY: gy - 0.2,
      maxY: gy + footingH,
    });
  };
  wall(outer[0] + outer[2] / 2, outer[1], outer[2], 0.3);
  wall(outer[0] + outer[2] / 2, outer[1] + outer[3], outer[2], 0.3);
  wall(outer[0], outer[1] + outer[3] / 2, 0.3, outer[3]);
  wall(outer[0] + outer[2], outer[1] + outer[3] / 2, 0.3, outer[3]);
  // Internal room divisions, with door gaps.
  for (let i = 1; i < 5; i++) {
    const x = outer[0] + (outer[2] * i) / 5;
    wall(x, outer[1] + outer[3] * 0.25, 0.28, outer[3] * 0.5);
    wall(x, outer[1] + outer[3] * 0.78, 0.28, outer[3] * 0.4);
  }
  // Gallery floor of stoneware tiles (baldosas calcáreas), no wall above.
  for (let i = 0; i < 3; i++) {
    parts.boxes.push({
      finish: "floorTile",
      x: b.x - b.w * 0.28 + i * b.w * 0.28,
      y: gy + 0.04,
      z: b.z - b.d / 2 + 1.6,
      w: b.w * 0.24,
      h: 0.06,
      d: 2.1,
      tile: 1.8,
      noCollide: true,
    });
  }
  // Melted 'inglés' glass, fused into blobs by the fire (600 °C+).
  for (let i = 0; i < 14; i++) {
    const s = hash(b.id + "glass", i);
    const s2 = hash(b.id + "glass2", i);
    parts.boxes.push({
      finish: "glass",
      x: b.x + (s - 0.5) * (b.w - 3),
      y: gy + 0.14,
      z: b.z + (s2 - 0.5) * (b.d - 2),
      w: 0.18 + s * 0.35,
      h: 0.1 + s2 * 0.1,
      d: 0.14 + s2 * 0.28,
      rotY: s * Math.PI,
      noCollide: true,
    });
  }
  // Burnt crockery fragments.
  for (let i = 0; i < 8; i++) {
    const s = hash(b.id + "china", i);
    parts.boxes.push({
      finish: "stone",
      x: b.x + (s - 0.5) * (b.w - 4),
      y: gy + 0.1,
      z: b.z + (hash(b.id + "china2", i) - 0.5) * (b.d - 3),
      w: 0.16,
      h: 0.05,
      d: 0.16,
      noCollide: true,
    });
  }
  // Surviving stone threshold at the street entrance.
  parts.boxes.push({
    finish: "stone",
    x: b.x,
    y: gy + 0.12,
    z: b.z + b.d / 2 + 0.5,
    w: 2.2,
    h: 0.24,
    d: 1.0,
    tile: 2,
  });
  void f;
}

function buildStationDetail(b: BuildingSpec, f: FamilyProfile, gy: number, parts: BuildingParts) {
  // Platform canopy on cast-iron columns, in the platform footprint used by
  // the collider set.
  for (const cz of [-9, -3, 3, 9]) {
    parts.boxes.push({
      finish: "ironwork",
      x: b.x - 15,
      y: gy + 1.85,
      z: b.z + cz,
      w: 0.18,
      h: 3.7,
      d: 0.18,
      tile: 2,
    });
  }
  parts.boxes.push({
    finish: "rustMetal",
    x: b.x - 14,
    y: gy + 3.75,
    z: b.z,
    w: 6.4,
    h: 0.2,
    d: 26,
    tile: 3,
  });
  // Station nameboard on the platform face.
  parts.boxes.push({
    finish: "plaster",
    x: b.x - 12.8,
    y: gy + 2.6,
    z: b.z,
    w: 0.12,
    h: 0.75,
    d: 6.4,
    noCollide: true,
  });
  // Chimney and a lean-to store on the platform end.
  parts.boxes.push({
    finish: "brick",
    x: b.x + 6,
    y: gy + 5.6,
    z: b.z - 3.4,
    w: 0.9,
    h: 2.4,
    d: 0.9,
    tile: 2,
  });
  void f;
}

function buildUtilityFrame(b: BuildingSpec, f: FamilyProfile, gy: number, parts: BuildingParts) {
  // Skeletal process frame: four posts, three beams, a corroded chimney.
  const hx = b.w / 2 - 2;
  const hz = b.d / 2 - 2;
  for (const [ox, oz] of [
    [-hx, -hz],
    [hx, -hz],
    [-hx, hz],
    [hx, hz],
    [0, 0],
  ]) {
    parts.boxes.push({
      finish: "rustMetal",
      x: b.x + ox,
      y: gy + 3.2,
      z: b.z + oz,
      w: 0.45,
      h: 6.4,
      d: 0.45,
      tile: 2,
    });
    parts.colliders.push({
      minX: b.x + ox - 0.24,
      maxX: b.x + ox + 0.24,
      minZ: b.z + oz - 0.24,
      maxZ: b.z + oz + 0.24,
      minY: gy,
      maxY: gy + 6.4,
    });
  }
  parts.boxes.push({
    finish: "rustMetal",
    x: b.x,
    y: gy + 6.5,
    z: b.z - hz,
    w: hx * 2 + 0.5,
    h: 0.4,
    d: 0.4,
    tile: 2,
  });
  parts.boxes.push({
    finish: "rustMetal",
    x: b.x,
    y: gy + 6.5,
    z: b.z + hz,
    w: hx * 2 + 0.5,
    h: 0.4,
    d: 0.4,
    tile: 2,
  });
  if (b.id === "bld-sulfate-plant") {
    parts.boxes.push({
      finish: "brick",
      x: b.x + 12,
      y: gy + 7.5,
      z: b.z + 6,
      w: 3.2,
      h: 15,
      d: 3.2,
      rotY: Math.PI / 8,
      tile: 3,
    });
    parts.colliders.push({
      minX: b.x + 10.2,
      maxX: b.x + 13.8,
      minZ: b.z + 4.2,
      maxZ: b.z + 7.8,
      minY: gy,
      maxY: gy + 15,
    });
  }
  if (b.id === "bld-water-tower") {
    // Legs and tank replace the generic frame.
    for (const [ox, oz] of [
      [-2.4, -2.4],
      [2.4, -2.4],
      [-2.4, 2.4],
      [2.4, 2.4],
    ]) {
      parts.boxes.push({
        finish: "brick",
        x: b.x + ox,
        y: gy + 3.2,
        z: b.z + oz,
        w: 0.62,
        h: 6.4,
        d: 0.62,
        tile: 2,
      });
    }
    parts.boxes.push({
      finish: "brick",
      x: b.x,
      y: gy + 7.2,
      z: b.z,
      w: 6.4,
      h: 2.2,
      d: 6.4,
      tile: 2.6,
    });
    parts.boxes.push({
      finish: "rustMetal",
      x: b.x,
      y: gy + 8.5,
      z: b.z,
      w: 6.8,
      h: 0.3,
      d: 6.8,
      noCollide: true,
    });
  }
  void f;
}

// ---------------------------------------------------------------------------
// Public: one building -> parts
// ---------------------------------------------------------------------------

export function buildingParts(b: BuildingSpec): BuildingParts {
  const f = FAMILY[b.family];
  const gy = groundHeight(b.x, b.z);
  const parts: BuildingParts = { boxes: [], roofs: [], shells: [], colliders: [], lights: [] };

  if (b.family === "fire-site") {
    buildFireSite(b, f, gy, parts);
    return parts;
  }

  if (b.condition === "foundation") {
    // Slab and a low kerb of footings only.
    parts.boxes.push({
      finish: "foundation",
      x: b.x,
      y: gy + 0.05,
      z: b.z,
      w: b.w,
      h: 0.18,
      d: b.d,
      tile: 3,
    });
    parts.boxes.push({
      finish: "foundation",
      x: b.x,
      y: gy + 0.2,
      z: b.z - b.d / 2 + 0.3,
      w: b.w,
      h: 0.4,
      d: 0.5,
      tile: 2.4,
    });
    parts.boxes.push({
      finish: "foundation",
      x: b.x - b.w / 2 + 0.3,
      y: gy + 0.2,
      z: b.z,
      w: 0.5,
      h: 0.4,
      d: b.d,
      tile: 2.4,
    });
    parts.colliders.push({
      minX: b.x - b.w / 2,
      maxX: b.x + b.w / 2,
      minZ: b.z - b.d / 2,
      maxZ: b.z - b.d / 2 + 0.55,
      minY: gy - 0.2,
      maxY: gy + 0.4,
    });
    parts.colliders.push({
      minX: b.x - b.w / 2,
      maxX: b.x - b.w / 2 + 0.55,
      minZ: b.z - b.d / 2,
      maxZ: b.z + b.d / 2,
      minY: gy - 0.2,
      maxY: gy + 0.4,
    });
    return parts;
  }

  if (b.family === "balneario") {
    buildWalls(b, f, gy, parts);
    buildBalneario(b, f, gy, parts);
    buildFloors(b, f, gy, parts);
    return parts;
  }

  buildWalls(b, f, gy, parts);
  buildFloors(b, f, gy, parts);
  buildRoof(b, f, gy, parts);
  buildFacadeDetail(b, f, gy, parts);
  buildInterior(b, f, gy, parts);

  if (b.family === "church") buildChurch(b, f, gy, parts);
  if (b.family === "castle") buildCastle(b, f, gy, parts);
  if (b.family === "matadero") buildMatadero(b, f, gy, parts);
  if (b.family === "station") buildStationDetail(b, f, gy, parts);
  if (b.family === "utility" || b.id === "bld-water-tower") {
    buildUtilityFrame(b, f, gy, parts);
  }

  // Broken masonry lying inside the footprint: low enough to step over.
  const pieces = b.condition === "collapsed" ? 12 : b.condition === "shell" ? 7 : 4;
  for (let i = 0; i < pieces; i++) {
    const s = hash(b.id + "rub", i);
    const s2 = hash(b.id + "rub2", i);
    const px = b.x + (s - 0.5) * Math.max(2, b.w - 4);
    const pz = b.z + (s2 - 0.5) * Math.max(2, b.d - 4);
    parts.boxes.push({
      finish: b.family === "church" || b.family === "castle" ? "stone" : f.wall,
      x: px,
      y: groundHeight(px, pz) + 0.18,
      z: pz,
      w: 0.9 + s * 1.9,
      h: 0.16 + s2 * 0.3,
      d: 0.5 + s2 * 0.5,
      rotY: s * Math.PI,
      tile: 2.4,
      noCollide: true,
    });
  }

  return parts;
}

export function allBuildingParts(): Array<{ building: BuildingSpec; parts: BuildingParts }> {
  return BUILDINGS.map((b) => ({ building: b, parts: buildingParts(b) }));
}

// ---------------------------------------------------------------------------
// Non-building structures
// ---------------------------------------------------------------------------

export interface StaticStructure {
  id: string;
  section: "hotels" | "civic" | "residential" | "station" | "salt" | "arrival" | "dyke";
  parts: BuildingParts;
}

function emptyParts(): BuildingParts {
  return { boxes: [], roofs: [], shells: [], colliders: [], lights: [] };
}

/** Dyke headwalls at the breach, plus a survey marker. */
export function dykeParts(): BuildingParts {
  const parts = emptyParts();
  for (const z of [35.5, 80.5]) {
    const gy = groundHeight(DYKE_X, z);
    parts.boxes.push({
      finish: "concrete",
      x: DYKE_X,
      y: gy + 0.5,
      z,
      w: 6,
      h: 1.1,
      d: 3,
      tile: 3,
    });
    parts.boxes.push({
      finish: "rustMetal",
      x: DYKE_X,
      y: gy + 1.2,
      z,
      w: 0.4,
      h: 1.5,
      d: 0.4,
      noCollide: true,
    });
    parts.colliders.push({
      minX: DYKE_X - 3,
      maxX: DYKE_X + 3,
      minZ: z - 1.5,
      maxZ: z + 1.5,
      minY: gy - 0.4,
      maxY: gy + 1.1,
    });
  }
  const marker = groundHeight(DYKE_X - 5, 58);
  parts.boxes.push({
    finish: "saltMasonry",
    x: DYKE_X - 5,
    y: marker + 0.6,
    z: 58,
    w: 0.5,
    h: 1.2,
    d: 0.5,
    tile: 2,
  });
  return parts;
}

/** Arrival cairn on the station forecourt, always present. */
export function arrivalParts(): BuildingParts {
  const parts = emptyParts();
  const gy = groundHeight(283, 0);
  parts.boxes.push({
    finish: "saltMasonry",
    x: 283,
    y: gy + 0.7,
    z: 0,
    w: 0.7,
    h: 1.4,
    d: 0.7,
    tile: 2,
  });
  parts.boxes.push({
    finish: "rustMetal",
    x: 283,
    y: gy + 1.48,
    z: 0,
    w: 0.9,
    h: 0.16,
    d: 0.9,
    noCollide: true,
  });
  return parts;
}

/**
 * Platform kerb, railway furniture and the track bed. Kept out of the building
 * loop because it is linear infrastructure, not a footprint.
 */
export function railwayParts(): BuildingParts {
  const parts = emptyParts();
  const gy = groundHeight(340, 0);
  // Ballast shoulder and track bed.
  parts.boxes.push({
    finish: "rawEarth",
    x: 340,
    y: gy + 0.08,
    z: 0,
    w: 9,
    h: 0.18,
    d: 700,
    tile: 6,
  });
  for (const rx of [338.4, 341.6]) {
    parts.boxes.push({
      finish: "rustMetal",
      x: rx,
      y: gy + 0.24,
      z: 0,
      w: 0.14,
      h: 0.16,
      d: 700,
      tile: 4,
      noCollide: true,
    });
  }
  for (let z = -330; z <= 330; z += 4) {
    parts.boxes.push({
      finish: "timber",
      x: 340,
      y: gy + 0.15,
      z,
      w: 4.2,
      h: 0.13,
      d: 0.28,
      tile: 2,
      noCollide: true,
    });
  }
  for (let z = -300; z <= 300; z += 75) {
    parts.boxes.push({
      finish: "timber",
      x: 349,
      y: gy + 3.4,
      z,
      w: 0.2,
      h: 6.8,
      d: 0.2,
      tile: 2,
    });
    parts.boxes.push({
      finish: "timber",
      x: 349,
      y: gy + 6.5,
      z,
      w: 0.16,
      h: 0.16,
      d: 2.4,
      noCollide: true,
    });
  }
  // Platform slab and kerb edge (the kerb is the steppable 0.42 m collider).
  const py = groundHeight(304, 0);
  parts.boxes.push({
    finish: "concrete",
    x: 304,
    y: py + 0.16,
    z: 0,
    w: 16,
    h: 0.5,
    d: 120,
    tile: 4,
  });
  parts.boxes.push({
    finish: "saltMasonry",
    x: 304,
    y: py + 0.46,
    z: 54,
    w: 16,
    h: 0.12,
    d: 1.4,
    tile: 3,
    noCollide: true,
  });
  parts.colliders.push({
    minX: 296,
    maxX: 312,
    minZ: -60,
    maxZ: 60,
    minY: py - 0.4,
    maxY: py + 0.42,
  });
  // Buffer stop at the north end of the siding.
  parts.boxes.push({
    finish: "rustMetal",
    x: 340,
    y: gy + 0.7,
    z: -332,
    w: 2.6,
    h: 0.9,
    d: 0.4,
    tile: 2,
  });
  return parts;
}

/** Colliders for every building plus the fixed infrastructure. */
export function villaColliders() {
  const out = allBuildingParts().flatMap(({ parts }) => parts.colliders);
  out.push(...railwayParts().colliders, ...dykeParts().colliders);
  return out;
}

/**
 * The fixed interior light budget: Radium lobby and gallery, the church nave
 * and the station waiting room. Kept out of the streamed sections so the light
 * count never changes while the town streams, which would recompile every
 * material on approach.
 */
export function villaInteriorLights(): ArchLight[] {
  const ids = ["bld-radium-hotel", "bld-church", "bld-station"];
  const out: ArchLight[] = [];
  for (const id of ids) {
    const b = BUILDINGS.find((x) => x.id === id);
    if (b) out.push(...buildingParts(b).lights);
  }
  return out.slice(0, 4);
}

/** Total box count, used by the report and diagnostics (computed once). */
let statsCache: {
  buildings: number;
  boxes: number;
  colliders: number;
  roofs: number;
  lights: number;
} | null = null;

export function villaArchitectureStats() {
  if (statsCache) return statsCache;
  const all = allBuildingParts();
  const boxes = all.reduce((n, a) => n + a.parts.boxes.length, 0);
  const colliders = all.reduce((n, a) => n + a.parts.colliders.length, 0);
  const roofs = all.reduce((n, a) => n + a.parts.roofs.length, 0);
  const lights = all.reduce((n, a) => n + a.parts.lights.length, 0);
  statsCache = { buildings: all.length, boxes, colliders, roofs, lights };
  return statsCache;
}

export type { BuildingSpec, RoofForm };
