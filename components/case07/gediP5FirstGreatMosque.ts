/**
 * Gedi (case-07) — Phase P5: First Great Mosque (Feature 22).
 *
 * Distinct from the inner-city Great Mosque (`gedi-pad-great-mosque` at (-32, 164)):
 * - Located in the extramural NE salient pocket outside the outer wall at
 *   `gedi-pad-first-great-mosque` ((118, 71), 28 × 20 m reserved pad, UNESCO 200793 p2).
 * - Earlier, more compact plan: 17 × 18 m prayer hall (x: 105..122, z: 62..80)
 *   with 6 coral-rag piers (2 × 3 bays), projecting north Mihrab without
 *   porcelain bowl insets, eastern walled courtyard (x: 122..131, z: 64..78),
 *   west ablution cistern/basin (102.2, 69), and east stone-lined well (134.2, 73.5).
 *
 * All wall heights, lintel clearances, and survival profiles are restrained
 * game interpretations (the UNESCO annex surveys no elevations).
 */

import * as THREE from "three";
import {
  type ArchBoxSpec,
  type ArchCylinderSpec,
  type ArchDiscSpec,
  type ArchFinish,
  type CentralCollider,
  addWallWithOpenings,
  buildCollidersFromSpecs,
  buildGeometriesFromSpecs,
} from "./gediCentralCore";

export const P5_BUILT_PADS = new Set<string>(["gedi-pad-first-great-mosque"]);

export const P5_SECTIONS = [
  {
    key: "structures-p5-first-great-mosque",
    bounds: { minX: 95, maxX: 145, minZ: 55, maxZ: 90 },
  },
] as const;

export type P5SectionKey = (typeof P5_SECTIONS)[number]["key"];

function buildFirstGreatMosqueSpecs(): {
  boxes: ArchBoxSpec[];
  cylinders: ArchCylinderSpec[];
  discs: ArchDiscSpec[];
} {
  const boxes: ArchBoxSpec[] = [];
  const cylinders: ArchCylinderSpec[] = [];
  const discs: ArchDiscSpec[] = [];
  const complex = "first-great-mosque";

  // 1. Prayer hall paved floor (x: 105..122, z: 62..80) and eastern courtyard paving
  boxes.push({
    id: "fgm-hall-floor",
    complex,
    finish: "padStone",
    x: 113.5,
    z: 71,
    w: 17.4,
    d: 18.4,
    botOffset: -0.45,
    topOffset: 0.04,
    collide: false,
  });
  boxes.push({
    id: "fgm-court-floor",
    complex,
    finish: "padStone",
    x: 126.5,
    z: 71,
    w: 9.2,
    d: 14.4,
    botOffset: -0.45,
    topOffset: 0.02,
    collide: false,
  });

  // 2. Prayer hall perimeter walls (coralOuterAlt + interior limePlaster traces)
  // North qibla wall (z = 62) with central mihrab opening (center 113.5, width 2.2)
  addWallWithOpenings(boxes, {
    id: "fgm-north-qibla",
    complex,
    finish: "coralOuterAlt",
    perp: 62,
    axis: "x",
    start: 105,
    end: 122,
    thick: 0.58,
    height: 3.15,
    plasterSide: 1,
    openings: [{ center: 113.5, width: 2.2, lintelBot: 2.55, lintelTop: 3.15, jambs: true }],
  });

  // Projecting north Mihrab apse (x: 111.7..115.3, z: 59.6..62)
  addWallWithOpenings(boxes, {
    id: "fgm-mihrab-west",
    complex,
    finish: "coralInner",
    perp: 111.9,
    axis: "z",
    start: 59.6,
    end: 62,
    thick: 0.48,
    height: 3.05,
    plasterSide: 1,
  });
  addWallWithOpenings(boxes, {
    id: "fgm-mihrab-east",
    complex,
    finish: "coralInner",
    perp: 115.1,
    axis: "z",
    start: 59.6,
    end: 62,
    thick: 0.48,
    height: 3.05,
    plasterSide: -1,
  });
  addWallWithOpenings(boxes, {
    id: "fgm-mihrab-back",
    complex,
    finish: "coralOuterAlt",
    perp: 59.6,
    axis: "x",
    start: 111.66,
    end: 115.34,
    thick: 0.52,
    height: 3.05,
    plasterSide: 1,
  });
  boxes.push({
    id: "fgm-mihrab-floor",
    complex,
    finish: "limePlaster",
    x: 113.5,
    z: 60.8,
    w: 2.7,
    d: 2.2,
    botOffset: -0.4,
    topOffset: 0.08,
    collide: false,
  });

  // South wall (z = 80) with main south entrance (center 113.5, width 2.6)
  addWallWithOpenings(boxes, {
    id: "fgm-south-wall",
    complex,
    finish: "coralOuterAlt",
    perp: 80,
    axis: "x",
    start: 105,
    end: 122,
    thick: 0.56,
    height: 2.95,
    plasterSide: -1,
    openings: [{ center: 113.5, width: 2.6, lintelBot: 2.35, lintelTop: 2.95, jambs: true }],
  });

  // West wall (x = 105) — solid coral-rag with weathered top
  addWallWithOpenings(boxes, {
    id: "fgm-west-wall",
    complex,
    finish: "coralOuterAlt",
    perp: 105,
    axis: "z",
    start: 62,
    end: 80,
    thick: 0.56,
    height: 2.85,
    plasterSide: 1,
  });

  // East hall wall (x = 122) with courtyard doorway (center 71, width 2.4)
  addWallWithOpenings(boxes, {
    id: "fgm-east-hall-wall",
    complex,
    finish: "coralOuterAlt",
    perp: 122,
    axis: "z",
    start: 62,
    end: 80,
    thick: 0.56,
    height: 2.95,
    plasterSide: -1,
    openings: [{ center: 71, width: 2.4, lintelBot: 2.35, lintelTop: 2.95, jambs: true }],
  });

  // 3. Six interior coral-rag piers (2 rows × 3 piers) — distinct from Great Mosque's 12
  const pierXs = [109.6, 117.4];
  const pierZs = [66.5, 71, 75.5];
  for (let i = 0; i < pierXs.length; i++) {
    for (let j = 0; j < pierZs.length; j++) {
      boxes.push({
        id: `fgm-pier-${i}-${j}`,
        complex,
        finish: "coralInner",
        x: pierXs[i],
        z: pierZs[j],
        w: 0.82,
        d: 0.82,
        botOffset: -0.35,
        topOffset: 2.8,
        collide: true,
      });
      boxes.push({
        id: `fgm-pier-plinth-${i}-${j}`,
        complex,
        finish: "trim",
        x: pierXs[i],
        z: pierZs[j],
        w: 0.96,
        d: 0.96,
        botOffset: -0.35,
        topOffset: 0.16,
        collide: false,
      });
    }
  }

  // 4. Eastern walled courtyard (x: 122..131, z: 64..78)
  addWallWithOpenings(boxes, {
    id: "fgm-court-north",
    complex,
    finish: "coralOuter",
    perp: 64,
    axis: "x",
    start: 122,
    end: 131,
    thick: 0.48,
    height: 2.2,
  });
  addWallWithOpenings(boxes, {
    id: "fgm-court-south",
    complex,
    finish: "coralOuter",
    perp: 78,
    axis: "x",
    start: 122,
    end: 131,
    thick: 0.48,
    height: 2.15,
  });
  addWallWithOpenings(boxes, {
    id: "fgm-court-east",
    complex,
    finish: "coralOuter",
    perp: 131,
    axis: "z",
    start: 64,
    end: 78,
    thick: 0.5,
    height: 2.25,
    openings: [{ center: 71, width: 2.6, jambs: true }],
  });

  // 5. West ablution cistern / basin (sheet p2 feature west of 22)
  const cx = 102.2;
  const cz = 69;
  addWallWithOpenings(boxes, {
    id: "fgm-cistern-n",
    complex,
    finish: "coralInner",
    perp: cz - 1.15,
    axis: "x",
    start: cx - 1.3,
    end: cx + 1.3,
    thick: 0.34,
    height: 0.72,
  });
  addWallWithOpenings(boxes, {
    id: "fgm-cistern-s",
    complex,
    finish: "coralInner",
    perp: cz + 1.15,
    axis: "x",
    start: cx - 1.3,
    end: cx + 1.3,
    thick: 0.34,
    height: 0.72,
  });
  addWallWithOpenings(boxes, {
    id: "fgm-cistern-w",
    complex,
    finish: "coralInner",
    perp: cx - 1.15,
    axis: "z",
    start: cz - 1.3,
    end: cz + 1.3,
    thick: 0.34,
    height: 0.72,
  });
  addWallWithOpenings(boxes, {
    id: "fgm-cistern-e",
    complex,
    finish: "coralInner",
    perp: cx + 1.15,
    axis: "z",
    start: cz - 1.3,
    end: cz + 1.3,
    thick: 0.34,
    height: 0.72,
  });
  boxes.push({
    id: "fgm-cistern-lining",
    complex,
    finish: "limePlaster",
    x: cx,
    z: cz,
    w: 1.9,
    d: 1.9,
    botOffset: -0.35,
    topOffset: 0.08,
    collide: false,
  });

  // 6. East stone-lined well collar (sheet p2 feature east of 22)
  cylinders.push({
    id: "fgm-east-well",
    complex,
    finish: "coralInner",
    x: 134.2,
    z: 73.5,
    radiusTop: 1.05,
    radiusBot: 1.15,
    height: 0.88,
    collide: true,
    radialSegments: 14,
  });
  discs.push({
    id: "fgm-east-well-shaft",
    complex,
    finish: "coralDark",
    x: 134.2,
    z: 73.5,
    radius: 0.76,
    yOffset: 0.89,
  });

  // 7. Restrained fallen coral-rag masonry rubble at exterior corners (non-blocking)
  const rubble: readonly [number, number, number, number, number][] = [
    [104.2, 61.2, 0.75, 0.6, 0.32],
    [104.0, 80.7, 0.85, 0.65, 0.28],
    [122.7, 62.6, 0.7, 0.55, 0.26],
    [131.6, 78.6, 0.8, 0.6, 0.3],
  ];
  rubble.forEach(([rx, rz, rw, rd, rh], idx) => {
    boxes.push({
      id: `fgm-rubble-${idx}`,
      complex,
      finish: "coralDark",
      x: rx,
      z: rz,
      w: rw,
      d: rd,
      botOffset: -0.25,
      topOffset: rh,
      collide: false,
    });
  });

  return { boxes, cylinders, discs };
}

export function buildP5Colliders(
  groundHeightFn: (x: number, z: number) => number,
): CentralCollider[] {
  const { boxes, cylinders } = buildFirstGreatMosqueSpecs();
  return buildCollidersFromSpecs(boxes, cylinders, groundHeightFn);
}

export function buildP5SectionGeometries(
  sectionKey: P5SectionKey,
  groundHeightFn: (x: number, z: number) => number,
): Partial<Record<ArchFinish, THREE.BufferGeometry>> {
  if (sectionKey !== "structures-p5-first-great-mosque") return {};
  const { boxes, cylinders, discs } = buildFirstGreatMosqueSpecs();
  return buildGeometriesFromSpecs(boxes, cylinders, discs, groundHeightFn);
}
