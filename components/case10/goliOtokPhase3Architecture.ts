/**
 * Goli Otok (case-10) — Phase 3 Architectural Blockout:
 * 1. Tatinja Harbour Works (quay retaining walls, service shed, cistern plinth)
 * 2. 1949–1956 Stara žica / Old Wire Camp (timber barracks, rough stone, wire perimeter)
 * 3. 1956–1988 Later Prison Compound (walled penal-industrial blocks, gatehouse, workshops)
 * 4. Quarry Works (cut-limestone faces, stepped benches, loading ramp, stone stockpiles)
 */

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TerrainWalkerConfig } from "../shared/terrainCollision";
import { scaleBoxUVs } from "./GoliOtokTerrainGeometry";

export type GoliP3Finish =
  | "quayStone"
  | "karstRock"
  | "roughStone"
  | "barrackTimber"
  | "barrackFloor"
  | "wireFence"
  | "prisonMasonry"
  | "prisonConcrete"
  | "interiorPlaster"
  | "cutLimestone"
  | "quarryRubble"
  | "surveyMarker";

export const P3_SECTIONS = [
  {
    key: "p3-harbour-works",
    bounds: { minX: -45, maxX: 45, minZ: -35, maxZ: 40 },
  },
  {
    key: "p3-old-wire-camp",
    bounds: { minX: 30, maxX: 205, minZ: -165, maxZ: 5 },
  },
  {
    key: "p3-prison-compound",
    bounds: { minX: 205, maxX: 320, minZ: -85, maxZ: 180 },
  },
  {
    key: "p3-quarry-works",
    bounds: { minX: 370, maxX: 575, minZ: -175, maxZ: -15 },
  },
] as const;

export type GoliP3SectionKey = (typeof P3_SECTIONS)[number]["key"];

export interface P3BoxSpec {
  section: GoliP3SectionKey;
  finish: GoliP3Finish;
  x: number;
  z: number;
  w: number;
  d: number;
  botOffset: number;
  topOffset: number;
  collide: boolean;
  /** Optional geometry shape & pitch rotation (for pitched barrack roofs). */
  kind?: "box" | "gableX" | "gableZ";
  rotX?: number;
  rotZ?: number;
  /** Optional reference point for flat building foundations. */
  datumX?: number;
  datumZ?: number;
}

interface WallOpening {
  center: number;
  width: number;
  sillBot?: number;
  lintelBot?: number;
}

function addWallWithOpenings(
  boxes: P3BoxSpec[],
  opts: {
    section: GoliP3SectionKey;
    finish: GoliP3Finish;
    axis: "x" | "z";
    perp: number;
    start: number;
    end: number;
    thick: number;
    height: number;
    botOffset?: number;
    openings?: readonly WallOpening[];
    datumX?: number;
    datumZ?: number;
  },
) {
  const {
    section,
    finish,
    axis,
    perp,
    start,
    end,
    thick,
    height,
    botOffset = -1.2,
    openings = [],
    datumX,
    datumZ,
  } = opts;

  const pushSeg = (s0: number, s1: number, bot = botOffset, top = height, collide = true) => {
    const len = s1 - s0;
    if (len < 0.12) return;
    const mid = (s0 + s1) / 2;
    boxes.push({
      section,
      finish,
      x: axis === "x" ? mid : perp,
      z: axis === "x" ? perp : mid,
      w: axis === "x" ? len : thick,
      d: axis === "x" ? thick : len,
      botOffset: bot,
      topOffset: top,
      collide,
      datumX,
      datumZ,
    });
  };

  const sorted = [...openings].sort((a, b) => a.center - b.center);
  let cur = start;
  for (const op of sorted) {
    const o0 = Math.max(start, op.center - op.width / 2);
    const o1 = Math.min(end, op.center + op.width / 2);
    if (o0 > cur) pushSeg(cur, o0);
    if (op.sillBot !== undefined && op.sillBot > botOffset) {
      pushSeg(o0, o1, botOffset, op.sillBot, true);
    }
    if (op.lintelBot !== undefined && op.lintelBot < height) {
      pushSeg(o0, o1, op.lintelBot, height, false);
    }
    cur = Math.max(cur, o1);
  }
  if (cur < end) pushSeg(cur, end);
}

function addWallWithGate(
  boxes: P3BoxSpec[],
  opts: {
    section: GoliP3SectionKey;
    finish: GoliP3Finish;
    axis: "x" | "z";
    perp: number;
    start: number;
    end: number;
    thick: number;
    height: number;
    botOffset?: number;
    gateCenter?: number;
    gateWidth?: number;
    lintelBot?: number;
    datumX?: number;
    datumZ?: number;
  },
) {
  addWallWithOpenings(boxes, {
    ...opts,
    openings:
      opts.gateCenter !== undefined && (opts.gateWidth ?? 0) > 0
        ? [{ center: opts.gateCenter, width: opts.gateWidth!, lintelBot: opts.lintelBot }]
        : [],
  });
}

function addWirePerimeter(
  boxes: P3BoxSpec[],
  section: GoliP3SectionKey,
  cx: number,
  cz: number,
  w: number,
  d: number,
  opts: { northGateX?: number; southGateX?: number; westGateZ?: number; gateW?: number } = {},
) {
  const x0 = cx - w / 2;
  const x1 = cx + w / 2;
  const z0 = cz - d / 2;
  const z1 = cz + d / 2;
  const gateW = opts.gateW ?? 6.5;

  // Low stone/wire boundary rails + timber fence posts
  const railOpts = [
    { axis: "x" as const, perp: z0, start: x0, end: x1, gate: opts.northGateX },
    { axis: "x" as const, perp: z1, start: x0, end: x1, gate: opts.southGateX },
    { axis: "z" as const, perp: x0, start: z0, end: z1, gate: opts.westGateZ },
    { axis: "z" as const, perp: x1, start: z0, end: z1, gate: undefined },
  ];
  for (const r of railOpts) {
    addWallWithGate(boxes, {
      section,
      finish: "wireFence",
      axis: r.axis,
      perp: r.perp,
      start: r.start,
      end: r.end,
      thick: 0.16,
      height: 1.75,
      botOffset: 1.25,
      gateCenter: r.gate,
      gateWidth: r.gate !== undefined ? gateW : 0,
      datumX: cx,
      datumZ: cz,
    });
    // Low rough-stone footing beneath wire
    addWallWithGate(boxes, {
      section,
      finish: "roughStone",
      axis: r.axis,
      perp: r.perp,
      start: r.start,
      end: r.end,
      thick: 0.42,
      height: 0.45,
      botOffset: -1.0,
      gateCenter: r.gate,
      gateWidth: r.gate !== undefined ? gateW : 0,
      datumX: cx,
      datumZ: cz,
    });
  }

  // Corner & interval timber posts
  for (const px of [x0, cx - w * 0.25, cx + w * 0.25, x1]) {
    for (const pz of [z0, z1]) {
      if (pz === z0 && opts.northGateX !== undefined && Math.abs(px - opts.northGateX) < gateW / 2) continue;
      if (pz === z1 && opts.southGateX !== undefined && Math.abs(px - opts.southGateX) < gateW / 2) continue;
      boxes.push({
        section,
        finish: "barrackTimber",
        x: px,
        z: pz,
        w: 0.22,
        d: 0.22,
        botOffset: -0.8,
        topOffset: 1.95,
        collide: true,
        datumX: cx,
        datumZ: cz,
      });
    }
  }
}

function addTimberBarrack(
  boxes: P3BoxSpec[],
  section: GoliP3SectionKey,
  cx: number,
  cz: number,
  w: number,
  d: number,
  doorSide: "e" | "w" | "s",
  opts: {
    secondDoor?: "n" | "s" | "e" | "w";
    windows?: boolean;
    partitionZ?: number;
  } = {},
) {
  const x0 = cx - w / 2;
  const x1 = cx + w / 2;
  const z0 = cz - d / 2;
  const z1 = cz + d / 2;
  const hasDoor = (side: "n" | "s" | "e" | "w") =>
    doorSide === side || opts.secondDoor === side;

  // Rough stone plinth footing + timber plank interior floor
  boxes.push({
    section,
    finish: "roughStone",
    x: cx,
    z: cz,
    w: w + 0.4,
    d: d + 0.4,
    botOffset: -1.2,
    topOffset: 0.12,
    collide: false,
    datumX: cx,
    datumZ: cz,
  });
  boxes.push({
    section,
    finish: "barrackFloor",
    x: cx,
    z: cz,
    w: w - 0.1,
    d: d - 0.1,
    botOffset: 0.08,
    topOffset: 0.16,
    collide: false,
    datumX: cx,
    datumZ: cz,
  });

  const nOps: WallOpening[] = hasDoor("n")
    ? [{ center: cx, width: 1.9, lintelBot: 2.25 }]
    : [];
  const sOps: WallOpening[] = hasDoor("s")
    ? [{ center: cx, width: 1.9, lintelBot: 2.25 }]
    : [];
  const wOps: WallOpening[] = [];
  const eOps: WallOpening[] = [];

  if (hasDoor("w")) wOps.push({ center: cz, width: 1.9, lintelBot: 2.25 });
  if (hasDoor("e")) eOps.push({ center: cz, width: 1.9, lintelBot: 2.25 });
  if (opts.windows && d >= 12) {
    for (const wz of [cz - d * 0.28, cz + d * 0.28]) {
      wOps.push({ center: wz, width: 1.4, sillBot: 1.05, lintelBot: 2.15 });
      eOps.push({ center: wz, width: 1.4, sillBot: 1.05, lintelBot: 2.15 });
    }
  }

  addWallWithOpenings(boxes, {
    section, finish: "barrackTimber", axis: "x", perp: z0, start: x0, end: x1,
    thick: 0.24, height: 2.85, botOffset: 0.14, openings: nOps, datumX: cx, datumZ: cz,
  });
  addWallWithOpenings(boxes, {
    section, finish: "barrackTimber", axis: "x", perp: z1, start: x0, end: x1,
    thick: 0.24, height: 2.85, botOffset: 0.14, openings: sOps, datumX: cx, datumZ: cz,
  });
  addWallWithOpenings(boxes, {
    section, finish: "barrackTimber", axis: "z", perp: x0, start: z0, end: z1,
    thick: 0.24, height: 2.85, botOffset: 0.14, openings: wOps, datumX: cx, datumZ: cz,
  });
  addWallWithOpenings(boxes, {
    section, finish: "barrackTimber", axis: "z", perp: x1, start: z0, end: z1,
    thick: 0.24, height: 2.85, botOffset: 0.14, openings: eOps, datumX: cx, datumZ: cz,
  });

  // Reconstructed internal timber partition (when specified)
  if (opts.partitionZ !== undefined) {
    addWallWithOpenings(boxes, {
      section, finish: "barrackTimber", axis: "x", perp: opts.partitionZ,
      start: x0 + 0.24, end: x1 - 0.24, thick: 0.18, height: 2.65, botOffset: 0.14,
      openings: [{ center: cx, width: 2.0, lintelBot: 2.25 }], datumX: cx, datumZ: cz,
    });
  }

  // Exposed timber roof rafters + pitched gable roof (1949–56 barrack silhouette)
  if (opts.windows) {
    for (const rz of [cz - d * 0.25, cz, cz + d * 0.25]) {
      boxes.push({
        section, finish: "barrackTimber", x: cx, z: rz, w: w - 0.3, d: 0.22,
        botOffset: 2.55, topOffset: 2.85, collide: false, datumX: cx, datumZ: cz,
      });
    }
  }

  const ridgeAlongZ = d >= w;
  const eaveY = 2.85;
  const overhang = 0.35;
  const halfSpan = (ridgeAlongZ ? w : d) / 2 + overhang;
  const rise = Math.min(1.35, Math.max(0.95, halfSpan * 0.28));
  const slopeLen = Math.hypot(halfSpan, rise);
  const pitch = Math.atan2(rise, halfSpan);
  const roofThick = 0.16;
  const midY = eaveY + rise / 2 + 0.04;

  if (ridgeAlongZ) {
    // Two slopes pitched in X, running full length along Z
    for (const s of [-1, 1] as const) {
      boxes.push({
        section, finish: "barrackTimber",
        x: cx + (s * halfSpan) / 2, z: cz,
        w: slopeLen, d: d + overhang * 2,
        botOffset: midY - roofThick / 2, topOffset: midY + roofThick / 2,
        rotZ: -s * pitch, collide: false, datumX: cx, datumZ: cz,
      });
    }
    // Gable-end triangular infill walls at z0 and z1
    for (const gz of [z0 + 0.12, z1 - 0.12]) {
      boxes.push({
        section, finish: "barrackTimber", kind: "gableZ",
        x: cx, z: gz, w, d: 0.24,
        botOffset: eaveY, topOffset: eaveY + rise,
        collide: false, datumX: cx, datumZ: cz,
      });
    }
    // Ridge beam
    boxes.push({
      section, finish: "barrackTimber",
      x: cx, z: cz, w: 0.22, d: d + overhang * 2,
      botOffset: eaveY + rise - 0.14, topOffset: eaveY + rise + 0.1,
      collide: false, datumX: cx, datumZ: cz,
    });
  } else {
    // Two slopes pitched in Z, running full length along X
    for (const s of [-1, 1] as const) {
      boxes.push({
        section, finish: "barrackTimber",
        x: cx, z: cz + (s * halfSpan) / 2,
        w: w + overhang * 2, d: slopeLen,
        botOffset: midY - roofThick / 2, topOffset: midY + roofThick / 2,
        rotX: s * pitch, collide: false, datumX: cx, datumZ: cz,
      });
    }
    // Gable-end triangular infill walls at x0 and x1
    for (const gx of [x0 + 0.12, x1 - 0.12]) {
      boxes.push({
        section, finish: "barrackTimber", kind: "gableX",
        x: gx, z: cz, w: 0.24, d,
        botOffset: eaveY, topOffset: eaveY + rise,
        collide: false, datumX: cx, datumZ: cz,
      });
    }
    // Ridge beam
    boxes.push({
      section, finish: "barrackTimber",
      x: cx, z: cz, w: w + overhang * 2, d: 0.22,
      botOffset: eaveY + rise - 0.14, topOffset: eaveY + rise + 0.1,
      collide: false, datumX: cx, datumZ: cz,
    });
  }
}

function addMasonryBuilding(
  boxes: P3BoxSpec[],
  section: GoliP3SectionKey,
  cx: number,
  cz: number,
  w: number,
  d: number,
  h: number,
  doorSide: "n" | "s" | "e" | "w",
  opts: {
    extraDoors?: readonly ("n" | "s" | "e" | "w")[];
    windows?: boolean;
    floorFinish?: GoliP3Finish;
  } = {},
) {
  const x0 = cx - w / 2;
  const x1 = cx + w / 2;
  const z0 = cz - d / 2;
  const z1 = cz + d / 2;
  const hasDoor = (side: "n" | "s" | "e" | "w") =>
    doorSide === side || (opts.extraDoors?.includes(side) ?? false);

  boxes.push({
    section,
    finish: opts.floorFinish ?? "prisonConcrete",
    x: cx,
    z: cz,
    w: w + 0.3,
    d: d + 0.3,
    botOffset: -1.4,
    topOffset: 0.16,
    collide: false,
    datumX: cx,
    datumZ: cz,
  });

  const nOps: WallOpening[] = hasDoor("n") ? [{ center: cx, width: w >= 20 ? 3.2 : 2.3, lintelBot: 2.6 }] : [];
  const sOps: WallOpening[] = hasDoor("s") ? [{ center: cx, width: 2.3, lintelBot: 2.6 }] : [];
  const wOps: WallOpening[] = hasDoor("w") ? [{ center: cz, width: 2.2, lintelBot: 2.6 }] : [];
  const eOps: WallOpening[] = hasDoor("e") ? [{ center: cz, width: 2.2, lintelBot: 2.6 }] : [];

  if (opts.windows) {
    if (w >= 14) {
      for (const wx of [cx - w * 0.28, cx + w * 0.28]) {
        if (!hasDoor("n") || Math.abs(wx - cx) > 3.2) nOps.push({ center: wx, width: 1.6, sillBot: 1.15, lintelBot: 2.55 });
        if (!hasDoor("s") || Math.abs(wx - cx) > 3.2) sOps.push({ center: wx, width: 1.6, sillBot: 1.15, lintelBot: 2.55 });
      }
    }
    if (d >= 10) {
      for (const wz of [cz - d * 0.26, cz + d * 0.26]) {
        if (!hasDoor("w") || Math.abs(wz - cz) > 2.6) wOps.push({ center: wz, width: 1.5, sillBot: 1.15, lintelBot: 2.45 });
        if (!hasDoor("e") || Math.abs(wz - cz) > 2.6) eOps.push({ center: wz, width: 1.5, sillBot: 1.15, lintelBot: 2.45 });
      }
    }
  }

  addWallWithOpenings(boxes, {
    section, finish: "prisonMasonry", axis: "x", perp: z0, start: x0, end: x1,
    thick: 0.5, height: h, botOffset: 0.1, openings: nOps, datumX: cx, datumZ: cz,
  });
  addWallWithOpenings(boxes, {
    section, finish: "prisonMasonry", axis: "x", perp: z1, start: x0, end: x1,
    thick: 0.5, height: h, botOffset: 0.1, openings: sOps, datumX: cx, datumZ: cz,
  });
  addWallWithOpenings(boxes, {
    section, finish: "prisonMasonry", axis: "z", perp: x0, start: z0, end: z1,
    thick: 0.5, height: h, botOffset: 0.1, openings: wOps, datumX: cx, datumZ: cz,
  });
  addWallWithOpenings(boxes, {
    section, finish: "prisonMasonry", axis: "z", perp: x1, start: z0, end: z1,
    thick: 0.5, height: h, botOffset: 0.1, openings: eOps, datumX: cx, datumZ: cz,
  });
  // Concrete roof cornice
  boxes.push({
    section,
    finish: "prisonConcrete",
    x: cx,
    z: cz,
    w: w + 0.35,
    d: d + 0.35,
    botOffset: h,
    topOffset: h + 0.32,
    collide: false,
    datumX: cx,
    datumZ: cz,
  });
}

export function buildGoliPhase3Specs(): P3BoxSpec[] {
  const boxes: P3BoxSpec[] = [];

  // -------------------------------------------------------------------------
  // 1. Tatinja Harbour Works (p3-harbour-works)
  // -------------------------------------------------------------------------
  const sH: GoliP3SectionKey = "p3-harbour-works";
  // East coastal retaining wall along the quay approach (open at z=-4.5..4.5 road & z=19.3..22.7 harbour shed access)
  addWallWithOpenings(boxes, {
    section: sH,
    finish: "quayStone",
    axis: "z",
    perp: 14.5,
    start: -16,
    end: 30,
    thick: 0.9,
    height: 1.65,
    botOffset: -1.4,
    openings: [
      { center: 0, width: 9.0 },
      { center: 21.0, width: 3.4 },
    ],
    datumX: 14.5,
    datumZ: 0,
  });
  // Harbour service/storage shed (1956-88 harbour works pad at (20, 20))
  addMasonryBuilding(boxes, sH, 22, 22, 11, 7.5, 3.3, "w", {
    windows: true,
    floorFinish: "interiorPlaster",
  });
  // Shipped-water storage cistern plinth beside harbour shed
  boxes.push({
    section: sH,
    finish: "prisonConcrete",
    x: 13.5,
    z: 24.5,
    w: 3.4,
    d: 3.4,
    botOffset: -1.0,
    topOffset: 1.45,
    collide: true,
    datumX: 13.5,
    datumZ: 24.5,
  });

  // -------------------------------------------------------------------------
  // 2. 1949–1956: Stara žica / Old Wire Camp (p3-old-wire-camp)
  // -------------------------------------------------------------------------
  const sOW: GoliP3SectionKey = "p3-old-wire-camp";
  // Stara žica landing terrace (52, -22) — low retaining wall + landing hut
  addWirePerimeter(boxes, sOW, 52, -26, 28, 18, { southGateX: 52, gateW: 6.0 });
  addTimberBarrack(boxes, sOW, 46, -26, 9, 5.5, "e");

  // Old Wire Terrace A (126, -48) — road-old-wire-spur runs N-S at x ≈ 124
  addWirePerimeter(boxes, sOW, 126, -48, 42, 28, {
    northGateX: 125,
    southGateX: 121,
    gateW: 7.0,
  });
  addTimberBarrack(boxes, sOW, 112, -48, 8.5, 16, "e", {
    secondDoor: "s",
    windows: true,
    partitionZ: -43,
  });
  addTimberBarrack(boxes, sOW, 139, -52, 8.5, 14, "w", {
    secondDoor: "s",
    windows: true,
    partitionZ: -47.5,
  });
  addTimberBarrack(boxes, sOW, 139, -38, 8.5, 7.5, "w");

  // Old Wire North Terrace B (124, -132) — spur runs N-S at x ≈ 128
  addWirePerimeter(boxes, sOW, 124, -132, 38, 26, {
    northGateX: 123,
    southGateX: 131,
    gateW: 7.0,
  });
  addTimberBarrack(boxes, sOW, 111, -132, 8.0, 15, "e", {
    secondDoor: "n",
    windows: true,
  });
  addTimberBarrack(boxes, sOW, 137, -132, 8.0, 15, "w");

  // Early Stonework & Wire Yard (175, -82) — rough dry-stone walls & work apron
  addWirePerimeter(boxes, sOW, 175, -82, 32, 24, { westGateZ: -82, gateW: 5.5 });
  addWallWithGate(boxes, {
    section: sOW,
    finish: "roughStone",
    axis: "x",
    perp: -82,
    start: 168,
    end: 186,
    thick: 0.65,
    height: 1.55,
    botOffset: -1.0,
    datumX: 175,
    datumZ: -82,
  });

  // -------------------------------------------------------------------------
  // 3. 1956–1988: Later Penal-Industrial Prison (p3-prison-compound)
  // -------------------------------------------------------------------------
  const sP: GoliP3SectionKey = "p3-prison-compound";
  // Main Walled Penal Compound (268, -52, 60 × 36 m) — south gate onto road spine
  const mcX = 268;
  const mcZ = -52;
  const mcW = 60;
  const mcD = 36;
  addWallWithGate(boxes, {
    section: sP,
    finish: "prisonMasonry",
    axis: "x",
    perp: mcZ - mcD / 2,
    start: mcX - mcW / 2,
    end: mcX + mcW / 2,
    thick: 0.75,
    height: 4.1,
    datumX: mcX,
    datumZ: mcZ,
  });
  addWallWithGate(boxes, {
    section: sP,
    finish: "prisonMasonry",
    axis: "x",
    perp: mcZ + mcD / 2,
    start: mcX - mcW / 2,
    end: mcX + mcW / 2,
    thick: 0.75,
    height: 4.1,
    gateCenter: mcX,
    gateWidth: 4.4,
    lintelBot: 3.1,
    datumX: mcX,
    datumZ: mcZ,
  });
  addWallWithGate(boxes, {
    section: sP,
    finish: "prisonMasonry",
    axis: "z",
    perp: mcX - mcW / 2,
    start: mcZ - mcD / 2,
    end: mcZ + mcD / 2,
    thick: 0.75,
    height: 4.1,
    datumX: mcX,
    datumZ: mcZ,
  });
  addWallWithGate(boxes, {
    section: sP,
    finish: "prisonMasonry",
    axis: "z",
    perp: mcX + mcW / 2,
    start: mcZ - mcD / 2,
    end: mcZ + mcD / 2,
    thick: 0.75,
    height: 4.1,
    datumX: mcX,
    datumZ: mcZ,
  });
  // Corner watch-post plinths
  for (const wx of [mcX - mcW / 2, mcX + mcW / 2]) {
    for (const wz of [mcZ - mcD / 2, mcZ + mcD / 2]) {
      boxes.push({
        section: sP,
        finish: "prisonConcrete",
        x: wx,
        z: wz,
        w: 2.2,
        d: 2.2,
        botOffset: -1.2,
        topOffset: 5.1,
        collide: true,
        datumX: mcX,
        datumZ: mcZ,
      });
    }
  }
  // 3 substantial internal penal block shells around muster yard
  addMasonryBuilding(boxes, sP, 268, -62, 26, 8.5, 5.4, "s", {
    extraDoors: ["e", "w"],
    windows: true,
    floorFinish: "interiorPlaster",
  });
  // Reconstructed North Penal Block interior corridor & cell-bay partitions
  addWallWithOpenings(boxes, {
    section: sP, finish: "interiorPlaster", axis: "x", perp: -63.4,
    start: 255.5, end: 280.5, thick: 0.28, height: 3.4, botOffset: 0.14,
    openings: [
      { center: 260, width: 1.6, lintelBot: 2.3 },
      { center: 268, width: 1.6, lintelBot: 2.3 },
      { center: 276, width: 1.6, lintelBot: 2.3 },
    ],
    datumX: 268, datumZ: -62,
  });
  for (const px of [264, 272]) {
    addWallWithOpenings(boxes, {
      section: sP, finish: "interiorPlaster", axis: "z", perp: px,
      start: -66.0, end: -63.4, thick: 0.26, height: 3.4, botOffset: 0.14,
      datumX: 268, datumZ: -62,
    });
  }
  addMasonryBuilding(boxes, sP, 248, -50, 8.5, 16, 5.0, "e", {
    extraDoors: ["s"],
    windows: true,
    floorFinish: "interiorPlaster",
  });
  addMasonryBuilding(boxes, sP, 288, -50, 8.5, 16, 5.0, "w");

  // Penal-Industrial Workshops & Admin (252, 66, 52 × 38 m)
  addWallWithGate(boxes, {
    section: sP,
    finish: "prisonMasonry",
    axis: "x",
    perp: 47,
    start: 226,
    end: 278,
    thick: 0.65,
    height: 3.2,
    gateCenter: 248,
    gateWidth: 4.2,
    datumX: 252,
    datumZ: 66,
  });
  // Industrial Workshop Hall (244, 62, 22 × 10 m) — structural columns & transverse beams
  addMasonryBuilding(boxes, sP, 244, 62, 22, 10, 4.6, "n", {
    extraDoors: ["s", "e"],
    windows: true,
    floorFinish: "prisonConcrete",
  });
  for (const colX of [239, 249]) {
    for (const colZ of [59.5, 64.5]) {
      boxes.push({
        section: sP, finish: "prisonConcrete", x: colX, z: colZ, w: 0.65, d: 0.65,
        botOffset: 0.14, topOffset: 4.6, collide: true, datumX: 244, datumZ: 62,
      });
    }
    boxes.push({
      section: sP, finish: "prisonConcrete", x: colX, z: 62, w: 0.55, d: 9.4,
      botOffset: 3.85, topOffset: 4.6, collide: false, datumX: 244, datumZ: 62,
    });
  }
  // Administrative Building (265, 72, 16 × 12 m) — compartmentalized office interior
  addMasonryBuilding(boxes, sP, 265, 72, 16, 12, 4.2, "w", {
    extraDoors: ["n"],
    windows: true,
    floorFinish: "interiorPlaster",
  });
  addWallWithOpenings(boxes, {
    section: sP, finish: "interiorPlaster", axis: "z", perp: 263,
    start: 66.4, end: 77.6, thick: 0.26, height: 3.6, botOffset: 0.14,
    openings: [
      { center: 69, width: 1.8, lintelBot: 2.35 },
      { center: 75, width: 1.8, lintelBot: 2.35 },
    ],
    datumX: 265, datumZ: 72,
  });
  addWallWithOpenings(boxes, {
    section: sP, finish: "interiorPlaster", axis: "x", perp: 72,
    start: 263, end: 272.6, thick: 0.26, height: 3.6, botOffset: 0.14,
    datumX: 265, datumZ: 72,
  });

  // Southern Industrial Enclosure (242, 146, 44 × 34 m) — west gate onto south track
  addWallWithGate(boxes, {
    section: sP,
    finish: "prisonMasonry",
    axis: "z",
    perp: 220,
    start: 129,
    end: 163,
    thick: 0.65,
    height: 3.1,
    gateCenter: 146,
    gateWidth: 4.2,
    datumX: 242,
    datumZ: 146,
  });
  addMasonryBuilding(boxes, sP, 246, 146, 18, 11, 4.4, "w");

  // -------------------------------------------------------------------------
  // 4. Quarry Works (p3-quarry-works)
  // -------------------------------------------------------------------------
  const sQ: GoliP3SectionKey = "p3-quarry-works";
  // Lower Limestone Quarry Bench (415, -60) — cut-rock faces on N & E, loading ramp on W
  boxes.push({
    section: sQ,
    finish: "cutLimestone",
    x: 415,
    z: -80,
    w: 48,
    d: 5.5,
    botOffset: -1.5,
    topOffset: 6.2,
    collide: true,
    datumX: 415,
    datumZ: -60,
  });
  boxes.push({
    section: sQ,
    finish: "cutLimestone",
    x: 441,
    z: -49,
    w: 5.5,
    d: 20,
    botOffset: -1.5,
    topOffset: 6.8,
    collide: true,
    datumX: 415,
    datumZ: -60,
  });
  // Dressed stone block stockpiles & loading ramp
  boxes.push({
    section: sQ,
    finish: "quayStone",
    x: 396,
    z: -48,
    w: 7.5,
    d: 4.2,
    botOffset: -1.0,
    topOffset: 1.35,
    collide: true,
    datumX: 415,
    datumZ: -60,
  });
  for (const [sx, sz] of [[422, -68], [428, -54], [408, -70]]) {
    boxes.push({
      section: sQ,
      finish: "quarryRubble",
      x: sx,
      z: sz,
      w: 3.2,
      d: 2.6,
      botOffset: -0.5,
      topOffset: 1.25,
      collide: true,
      datumX: 415,
      datumZ: -60,
    });
  }

  // Upper Quarry Bench (525, -135) — cut-limestone east wall + stone blocks
  boxes.push({
    section: sQ,
    finish: "cutLimestone",
    x: 550,
    z: -135,
    w: 5.5,
    d: 36,
    botOffset: -1.5,
    topOffset: 7.2,
    collide: true,
    datumX: 525,
    datumZ: -135,
  });
  boxes.push({
    section: sQ,
    finish: "quarryRubble",
    x: 534,
    z: -124,
    w: 3.8,
    d: 3.0,
    botOffset: -0.5,
    topOffset: 1.45,
    collide: true,
    datumX: 525,
    datumZ: -135,
  });

  return boxes;
}

export function buildPhase3Colliders(
  groundHeightFn: (x: number, z: number) => number,
): TerrainWalkerConfig["colliders"] {
  return buildGoliPhase3Specs()
    .filter((b) => b.collide)
    .map((b) => {
      const gy = groundHeightFn(b.datumX ?? b.x, b.datumZ ?? b.z);
      return {
        minX: b.x - b.w / 2,
        maxX: b.x + b.w / 2,
        minZ: b.z - b.d / 2,
        maxZ: b.z + b.d / 2,
        minY: gy + b.botOffset,
        maxY: gy + b.topOffset,
      };
    });
}

function createGablePrismGeometry(
  w: number,
  h: number,
  d: number,
  axis: "gableX" | "gableZ",
): THREE.BufferGeometry {
  // Indexed triangular prism centered at (0, 0, 0), base at -h/2, ridge at +h/2.
  const hw = w / 2;
  const hh = h / 2;
  const hd = d / 2;
  const tile = 3.5;

  const pos: number[] = [];
  const norm: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  const pushTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    n: [number, number, number],
    uva: [number, number],
    uvb: [number, number],
    uvc: [number, number],
  ) => {
    const base = pos.length / 3;
    pos.push(...a, ...b, ...c);
    norm.push(...n, ...n, ...n);
    uv.push(...uva, ...uvb, ...uvc);
    idx.push(base, base + 1, base + 2);
  };

  if (axis === "gableZ") {
    // Front (+Z) and back (-Z) triangles, plus two sloped side quads (hidden inside roof) & bottom
    pushTri([-hw, -hh, hd], [hw, -hh, hd], [0, hh, hd], [0, 0, 1], [0, 0], [w / tile, 0], [hw / tile, h / tile]);
    pushTri([hw, -hh, -hd], [-hw, -hh, -hd], [0, hh, -hd], [0, 0, -1], [0, 0], [w / tile, 0], [hw / tile, h / tile]);
  } else {
    pushTri([hw, -hh, hd], [hw, -hh, -hd], [hw, hh, 0], [1, 0, 0], [0, 0], [d / tile, 0], [hd / tile, h / tile]);
    pushTri([-hw, -hh, -hd], [-hw, -hh, hd], [-hw, hh, 0], [-1, 0, 0], [0, 0], [d / tile, 0], [hd / tile, h / tile]);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

export function buildPhase3SectionGeometries(
  sectionKey: GoliP3SectionKey,
  groundHeightFn: (x: number, z: number) => number,
): Partial<Record<GoliP3Finish, THREE.BufferGeometry>> {
  const batches = new Map<GoliP3Finish, THREE.BufferGeometry[]>();
  for (const b of buildGoliPhase3Specs()) {
    if (b.section !== sectionKey) continue;
    const gy = groundHeightFn(b.datumX ?? b.x, b.datumZ ?? b.z);
    const bot = gy + b.botOffset;
    const top = gy + b.topOffset;
    const h = Math.max(0.05, top - bot);
    let g: THREE.BufferGeometry;
    if (b.kind === "gableX" || b.kind === "gableZ") {
      g = createGablePrismGeometry(b.w, h, b.d, b.kind);
    } else {
      const box = new THREE.BoxGeometry(b.w, h, b.d);
      scaleBoxUVs(box, b.w, h, b.d);
      if (b.rotX) box.rotateX(b.rotX);
      if (b.rotZ) box.rotateZ(b.rotZ);
      g = box;
    }
    g.translate(b.x, bot + h / 2, b.z);
    (batches.get(b.finish) ?? batches.set(b.finish, []).get(b.finish)!).push(g);
  }
  const out: Partial<Record<GoliP3Finish, THREE.BufferGeometry>> = {};
  for (const [k, gs] of batches.entries()) {
    const m = gs.length === 1 ? gs[0] : mergeGeometries(gs)!;
    m.computeBoundingSphere();
    if (gs.length > 1) for (const g of gs) g.dispose();
    out[k] = m;
  }
  return out;
}
