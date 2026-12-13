"use client";
import { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  STRUCTURES,
  LANDMARKS,
  CATHEDRAL_FLOOR,
  PALACE_FLOOR,
  LION_RUN_TOP_Y,
  LION_FLOOR_Y,
  CIT_RUN_TOP_Y,
  CAVE_BASE_Y,
  CAVE_FLOOR_Y,
  groundHeight,
} from "./wittenoomLayout";
import StElmoRecurringVictorianLamp from "../case01/StElmoRecurringVictorianLamp";

/**
 * Ani defensive frontage (Phase 10.3), built on the Phase 10.2 wall masses:
 * subdivided curtain bays with seeded height/finish/ruin variation, plinths,
 * wall-walk slabs, parapets with merlons on the inner line, semicircular
 * towers (VirtualANI: numerous, closely set, often well above the curtain),
 * dressed gate jambs/lintels/thresholds with a grander Lion Gate treatment
 * (twin towers are layout structures; triple-arch inner face suggested by
 * relieving arch bands — the lion relief itself is deferred), and fallen
 * rubble at the wall bases. All variation is deterministic (seeded per
 * structure id) so builds agree across mounts. Visual-only detail (parapets,
 * merlons, arch bands, bridge mass over the Lion passage) carries no
 * colliders; collision comes from the layout STRUCTURES footprints.
 *
 * Phase 10.4 adds, in the same merged batches: the cathedral shell
 * (roofless, blind-arcade pilasters, tall window insets, three portals,
 * eastern apse, NW breach), small ruined churches, the citadel palace
 * mass, the citadel enclosure with corner/gate towers, lane-offset urban
 * clusters (standing shells, ruined houses, market shopfronts, the
 * Minuchihr minaret), and visual-only foundation pads (kind "pad": low
 * perimeter remains, no collider). Cathedral/church/palace/urban/citadel
 * colliders derive from their STRUCTURES footprints; all dressing
 * (pilasters, panels, parapets) is visual-only and inside the footprint.
 */
const PALETTE = {
  tuff: "#bda888",
  tuffDark: "#94836c",
  trim: "#6d6053",
  bone: "#cfc4a6",
  void: "#14120f",
};
type Finish = keyof typeof PALETTE;
// Phase 10.7: subtle per-finish roughness separation readable in low
// light (dressed trim slightly smoother than rubble-core tuffDark).
const ROUGHNESS: Record<Finish, number> = {
  tuff: 0.93,
  tuffDark: 0.98,
  trim: 0.87,
  bone: 0.84,
  void: 1,
};

function hashId(id: string) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildStatic() {
  const batches = new Map<Finish, THREE.BufferGeometry[]>();
  const add = (finish: Finish, g: THREE.BufferGeometry) => {
    if (!batches.has(finish)) batches.set(finish, []);
    batches.get(finish)!.push(g);
  };
  const box = (
    m: Finish,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    ry = 0,
    rz = 0,
    rx = 0,
  ) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rx) g.rotateX(rx);
    if (rz) g.rotateZ(rz);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    add(m, g);
  };
  /** Half-cylinder drum bulging north (-Z): thetaStart PI/2 spans cos<0 half. */
  const drum = (
    m: Finish,
    x: number,
    y: number,
    z: number,
    rTop: number,
    rBot: number,
    h: number,
  ) => {
    const g = new THREE.CylinderGeometry(
      rTop,
      rBot,
      h,
      12,
      1,
      false,
      Math.PI / 2,
      Math.PI,
    );
    g.translate(x, y, z);
    add(m, g);
  };

  /** Half-cylinder bulging east (+X): theta 0..PI gives sin>=0 half. */
  const halfCylEast = (m: Finish, x: number, y: number, z: number, r: number, h: number) => {
    const g = new THREE.CylinderGeometry(r, r, h, 14, 1, false, 0, Math.PI);
    g.translate(x, y, z);
    add(m, g);
  };
  const cyl = (m: Finish, x: number, y: number, z: number, rTop: number, rBot: number, h: number, seg = 14) => {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, seg);
    g.translate(x, y, z);
    add(m, g);
  };
  /** Small round window disc on a north/south face. */
  const discZ = (m: Finish, x: number, y: number, z: number, r: number) => {
    const g = new THREE.CylinderGeometry(r, r, 0.22, 14);
    g.rotateX(Math.PI / 2);
    g.translate(x, y, z);
    add(m, g);
  };
  type Face = "N" | "S" | "W" | "E";
  /** Recessed dark doorway with dressed jambs, lintel and threshold on a face. */
  const portal = (fx: number, fz: number, face: Face, gy: number, w: number, h: number) => {
    const alongX = face === "N" || face === "S";
    const out = face === "N" || face === "W" ? -1 : 1;
    if (alongX) {
      const zo = out * 0.06;
      box("void", fx, gy + h / 2 + 0.35, fz + zo, w, h, 0.16);
      for (const s of [-1, 1])
        box("bone", fx + s * (w / 2 + 0.3), gy + (h + 0.5) / 2 + 0.35, fz + out * 0.12, 0.6, h + 0.5, 0.32);
      box("bone", fx, gy + h + 0.72, fz + out * 0.12, w + 1.6, 0.55, 0.34);
      box("bone", fx, gy + 0.1, fz + out * 1.0, w + 0.9, 0.2, 1.7);
    } else {
      const xo = out * 0.06;
      box("void", fx + xo, gy + h / 2 + 0.35, fz, 0.16, h, w);
      for (const s of [-1, 1])
        box("bone", fx + out * 0.12, gy + (h + 0.5) / 2 + 0.35, fz + s * (w / 2 + 0.3), 0.32, h + 0.5, 0.6);
      box("bone", fx + out * 0.12, gy + h + 0.72, fz, 0.34, 0.55, w + 1.6);
      box("bone", fx + out * 1.0, gy + 0.1, fz, 1.7, 0.2, w + 0.9);
    }
  };
  /** Tall dark window inset with bone lintel and trim sill on a face. */
  const windowInset = (fx: number, fz: number, face: Face, cy: number, w: number, h: number) => {
    const alongX = face === "N" || face === "S";
    const out = face === "N" || face === "W" ? -1 : 1;
    if (alongX) {
      box("void", fx, cy, fz + out * 0.05, w, h, 0.14);
      box("bone", fx, cy + h / 2 + 0.22, fz + out * 0.09, w + 0.55, 0.42, 0.26);
      box("trim", fx, cy - h / 2 - 0.16, fz + out * 0.09, w + 0.4, 0.3, 0.28);
    } else {
      box("void", fx + out * 0.05, cy, fz, 0.14, h, w);
      box("bone", fx + out * 0.09, cy + h / 2 + 0.22, fz, 0.26, 0.42, w + 0.55);
      box("trim", fx + out * 0.09, cy - h / 2 - 0.16, fz, 0.28, 0.3, w + 0.4);
    }
  };

  const isTower = (id: string) => id.includes("tower");
  const walls = STRUCTURES.filter((s) => s.kind === "wall" && !isTower(s.id));
  const towers = STRUCTURES.filter((s) => s.kind === "wall" && isTower(s.id));
  const INNER_Z = 0;
  const OUTER_Z = -10;
  const WALL_FACE = -1.75; // inner curtain north face (depth 3.5 centred z=0)

  // ---- Curtain walls: subdivided into variable bays -----------------------
  for (const s of walls) {
    const rand = mulberry32(hashId(s.id));
    const inner = s.z === INNER_Z;
    const outer = s.z === OUTER_Z;
    // Phase 10.9.4: the sanctioned Lion reach pins every bay top to the walk
    // datum (pinned bay top + 0.18 slab = LION surface datum); its parapet
    // and merlons are built from parapet pieces instead of this loop.
    const sanctioned = s.id === "ani-inner-wall-2w";
    const ruinChance = inner ? 0.12 : outer ? 0.26 : 0.45;
    const standing: Finish = inner ? "tuff" : "tuffDark";
    let cursor = s.x - s.width / 2;
    const xEnd = s.x + s.width / 2;
    while (cursor < xEnd - 0.5) {
      let bayLen = 8 + rand() * 9;
      if (xEnd - (cursor + bayLen) < 4.5) bayLen = xEnd - cursor;
      const cx = cursor + bayLen / 2;
      const gy = groundHeight(cx, s.z);
      const ruined = sanctioned ? false : rand() < ruinChance;
      const drop = ruined
        ? 0.35 + rand() * 1.1
        : (rand() - 0.5) * 0.22;
      let top = Math.max(gy + 1.1, gy + s.height + drop);
      if (sanctioned) top = LION_RUN_TOP_Y;
      const finish = ruined ? "tuffDark" : standing;
      // Foundation plinth (basalt-dark), embedded below grade.
      box("trim", cx, gy + 0.15, s.z, bayLen + 0.05, 1.1, s.depth + 0.7);
      // Curtain mass from below grade to bay top.
      box(
        finish,
        cx,
        (top + gy - 1.5) / 2,
        s.z,
        bayLen + 0.08,
        top - (gy - 1.5),
        s.depth + (rand() - 0.5) * 0.1,
      );
      if (inner || outer) {
        // Wall-walk slab.
        box("trim", cx, top + 0.09, s.z, bayLen + 0.05, 0.18, s.depth - 0.15);
      }
      if (inner && !ruined && !sanctioned) {
        // Parapet on the outer (north) edge with merlons.
        const pz = s.z - s.depth / 2 + 0.22;
        box(finish, cx, top + 0.63, pz, bayLen, 0.9, 0.38);
        for (let mx = cursor + 0.95; mx < cursor + bayLen - 0.4; mx += 1.75) {
          if (rand() < 0.06) continue;
          box("tuff", mx, top + 1.36, pz, 0.85, 0.56, 0.34);
        }
      } else if (inner && ruined) {
        // Surviving parapet stubs on ruined bays.
        const pz = s.z - s.depth / 2 + 0.22;
        const stubLen = bayLen * (0.3 + rand() * 0.3);
        box(
          "tuffDark",
          cx - bayLen / 2 + stubLen / 2,
          top + 0.5,
          pz,
          stubLen,
          0.64,
          0.38,
        );
      }
      if (outer && !ruined) {
        // Low coping strip on the outer line (no merlons: lower, less preserved).
        box(
          "trim",
          cx,
          top + 0.32,
          s.z - s.depth / 2 + 0.2,
          bayLen,
          0.28,
          0.42,
        );
      }
      // Fallen blocks at the north face.
      const rubbleN = Math.floor(bayLen / 13);
      for (let i = 0; i < rubbleN; i++) {
        const rx = cursor + rand() * bayLen;
        const rz2 = s.z - s.depth / 2 - (0.9 + rand() * 1.9);
        const ry2 = groundHeight(rx, rz2);
        box(
          rand() < 0.6 ? "tuffDark" : "trim",
          rx,
          ry2 + 0.22,
          rz2,
          0.4 + rand() * 0.8,
          0.3 + rand() * 0.45,
          0.4 + rand() * 0.8,
          rand() * Math.PI,
        );
      }
      cursor += bayLen;
    }
  }

  // ---- Semicircular towers on the inner line ------------------------------
  for (const s of towers) {
    const rand = mulberry32(hashId(s.id));
    const lion = s.id.includes("lion");
    const R = s.width / 2;
    const gy = groundHeight(s.x, INNER_Z);
    let H = lion
      ? s.height
      : Math.min(12.2, Math.max(8.6, s.height + (rand() - 0.35) * 2.6));
    const ruined = !lion && rand() < 0.18;
    if (ruined) H -= 1.2 + rand() * 1.2;
    const baseY = gy - 1.5;
    const midY = baseY + (H + 1.5) / 2;
    const westLion = s.id === "ani-lion-tower-w";
    // Plinth ring + back mass into the curtain.
    drum("trim", s.x, gy + 0.1, WALL_FACE, R + 0.5, R + 0.62, 1.3);
    if (westLion) {
      // Hollow shell (Phase 10.9.4): plate walls stand proud of the lioncore
      // ring (the collision/interior faces) so the chamber stays clear; the
      // south plates flank the door slot (x -188.1..-186.9) under a tall
      // door-head lintel box. Drum, cap and merlon arc stay shared.
      box("trim", -190.675, gy + 0.15, 3.4, 5.15, 1.1, 0.3);
      box("trim", -185.825, gy + 0.15, 3.4, 2.15, 1.1, 0.3);
      box("trim", -192.45, gy + 0.15, 0.725, 0.3, 1.1, 5.65);
      box("trim", -185.55, gy + 0.15, 0.725, 0.3, 1.1, 5.65);
      box("tuff", -190.675, midY, 3.4, 5.15, H + 1.5, 0.3);
      box("tuff", -185.825, midY, 3.4, 2.15, H + 1.5, 0.3);
      // West side block is split at the parapet notch (z 0.9..1.75) so the
      // wall-walk exit stays open through the shell from the run side.
      box("tuff", -192.75, midY, -0.425, 1.0, H + 1.5, 2.65);
      box("tuff", -192.75, midY, 2.57, 1.0, H + 1.5, 1.64);
      box("tuff", -185.25, midY, 0.82, 1.0, H + 1.5, 5.14);
      box("tuff", -187.5, gy + 5.55, 3.4, 1.2, 5.9, 0.3);
    } else {
      box(
        "trim",
        s.x,
        gy + 0.15,
        WALL_FACE + 1.75,
        s.width + 0.7,
        1.1,
        3.5 + 0.7,
      );
    }
    // Drum + back box.
    drum("tuff", s.x, midY, WALL_FACE, R, R + 0.18, H + 1.5);
    if (!westLion) box("tuff", s.x, midY, WALL_FACE + 1.75, s.width + (lion ? 2 : 0.8), H + 1.5, 3.5);
    // Cap slab + arc parapet merlons.
    drum("trim", s.x, gy + H + 0.17, WALL_FACE, R + 0.18, R + 0.18, 0.35);
    const skipP = ruined ? 0.45 : 0.12;
    for (let a = Math.PI / 2 + 0.32; a <= (3 * Math.PI) / 2 - 0.3; a += 0.42) {
      if (rand() < skipP) continue;
      const px = s.x + (R - 0.3) * Math.sin(a);
      const pz = WALL_FACE + (R - 0.3) * Math.cos(a);
      box("tuff", px, gy + H + 0.62, pz, 0.8, 0.55, 0.32, a);
    }
  }

  // ---- West Lion tower interior + sanctioned run parapet (Phase 10.9.4) ----
  // lioncore/citcore ring masses, stair tread masses, landing/roof slabs, parapet
  // guards and the run parapet with merlons. Heights derive from the piece
  // records (visual top = groundHeight(centre) + height); walking surfaces
  // are LION_SURFACES (layout) read by the walker height function.
  for (const s of STRUCTURES.filter((v) => v.kind === "lioncore" || v.kind === "citcore")) {
    const gy = groundHeight(s.x, s.z);
    const top = gy + s.height;
    box("tuff", s.x, (top + gy - 0.6) / 2, s.z, s.width, top - gy + 0.6, s.depth);
  }
  // Interior arrow slits on the chamber faces (visual insets).
  box("void", -189.7, LION_FLOOR_Y + 2.6, -4.32, 0.34, 1.15, 0.1);
  box("void", -188.3, LION_FLOOR_Y + 4.6, -4.32, 0.34, 1.15, 0.1);
  box("void", -186.62, LION_FLOOR_Y + 7.0, -0.5, 0.1, 1.15, 0.34);
  box("void", -191.32, LION_FLOOR_Y + 7.3, 0.4, 0.1, 1.15, 0.34);
  box("void", -187.5, LION_FLOOR_Y + 3.35, 3.28, 0.34, 1.15, 0.1);
  for (const s of STRUCTURES.filter((v) => v.kind === "stair")) {
    const gy = groundHeight(s.x, s.z);
    const top = gy + s.height;
    box("tuff", s.x, (top + gy - 0.6) / 2, s.z, s.width + 0.04, top - gy + 0.6, s.depth + 0.04);
  }
  for (const s of STRUCTURES.filter((v) => v.kind === "slab" && !v.id.startsWith("ani-cavew2-"))) {
    const gy = groundHeight(s.x, s.z);
    const top = gy + s.height;
    box("trim", s.x, top - 0.225, s.z, s.width + 0.04, 0.45, s.depth + 0.04);
  }
  for (const s of STRUCTURES.filter((v) => v.kind === "parapet" && !v.id.startsWith("ani-cavew2-"))) {
    const rand = mulberry32(hashId(s.id));
    const gy = groundHeight(s.x, s.z);
    const top = gy + s.height;
    box("tuff", s.x, top - 0.525, s.z, s.width, 1.05, s.depth);
    if (s.id.startsWith("ani-lion-runpar") || s.id.startsWith("ani-citpar")) {
      for (let mx = s.x - s.width / 2 + 0.95; mx < s.x + s.width / 2 - 0.4; mx += 1.75) {
        if (rand() < 0.12) continue;
        box("tuff", mx, top + 0.28, s.z, 0.85, 0.56, 0.34);
      }
    }
  }

  // ---- Gates ---------------------------------------------------------------
  const gapsOf = (segs: typeof walls) => {
    const sorted = [...segs].sort((a, b) => a.x - b.x);
    const gaps: { cx: number; w: number }[] = [];
    for (let i = 1; i < sorted.length; i++) {
      const a = sorted[i - 1].x + sorted[i - 1].width / 2;
      const b = sorted[i].x - sorted[i].width / 2;
      // Gates are the designed 8 m gaps; narrower openings (the west Lion
      // tower footprint between wall-2w and the jamb stub, Phase 10.9.4) are
      // not gate passages and get no gate dressing.
      if (b - a >= 7.5) gaps.push({ cx: (a + b) / 2, w: b - a });
    }
    return gaps;
  };
  const archRing = (
    cx: number,
    cy: number,
    z: number,
    R: number,
    finish: Finish,
  ) => {
    const n = 9;
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1)) * Math.PI;
      box(
        finish,
        cx + R * Math.cos(a),
        cy + R * Math.sin(a),
        z,
        0.72,
        0.52,
        0.3,
        0,
        a - Math.PI / 2,
      );
    }
  };
  const dressGate = (
    cx: number,
    wallZ: number,
    depth: number,
    passageH: number,
    grand: boolean,
    rand: () => number,
  ) => {
    const gy = groundHeight(cx, wallZ);
    const gapW = 8;
    // Dressed jambs: alternating dark/pale ashlar stacks at both reveals.
    for (const side of [-1, 1] as const) {
      const jx = cx + side * (gapW / 2 - 0.35);
      let k = 0;
      for (let y = gy - 0.3; y < gy + passageH; y += 0.52, k++) {
        box(
          k % 2 === 0 ? "trim" : "bone",
          jx,
          y + 0.26,
          wallZ,
          1.15,
          0.5,
          depth + 0.26,
        );
      }
    }
    // Lintel band.
    box("trim", cx, gy + passageH + 0.45, wallZ, gapW + 2.4, 0.9, depth + 0.3);
    // Worn threshold slab across the passage (causeway level).
    box("bone", cx, gy + 0.07, wallZ, gapW - 0.6, 0.14, depth + 2.4);
    if (grand) {
      // Main arch on the outer face.
      archRing(cx, gy + passageH - 0.5, wallZ - depth / 2 - 0.14, 3.05, "bone");
      // Triple relieving arches on the inner face (visual only, passage stays clear).
      for (const off of [-2.3, 0, 2.3]) {
        archRing(cx + off, gy + passageH - 1.7, wallZ + depth / 2 + 0.14, 1.15, "bone");
      }
      // Gatehouse bridge mass above the passage, parapet continuing over.
      const bridgeBase = gy + passageH + 0.9;
      const bridgeTop = gy + 7;
      box(
        "tuff",
        cx,
        (bridgeBase + bridgeTop) / 2,
        wallZ,
        gapW + 2.4,
        bridgeTop - bridgeBase,
        depth,
      );
      box("trim", cx, bridgeTop + 0.09, wallZ, gapW + 2.45, 0.18, depth - 0.15);
      const pz = wallZ - depth / 2 + 0.22;
      box("tuff", cx, bridgeTop + 0.63, pz, gapW + 2.4, 0.9, 0.38);
      for (let mx = cx - gapW / 2 - 0.6; mx < cx + gapW / 2 + 1; mx += 1.75) {
        if (rand() < 0.05) continue;
        box("tuff", mx, bridgeTop + 1.36, pz, 0.85, 0.56, 0.34);
      }
    }
  };
  const gateRand = mulberry32(hashId("ani-gates"));
  for (const g of gapsOf(walls.filter((s) => s.z === INNER_Z))) {
    dressGate(g.cx, INNER_Z, 3.5, 4.3, Math.abs(g.cx + 180) < 1, gateRand);
  }
  for (const g of gapsOf(walls.filter((s) => s.z === OUTER_Z))) {
    dressGate(g.cx, OUTER_Z, 2.5, 3.3, false, gateRand);
  }

  // ---- Cathedral (Phase 10.8): walkable Armenian basilica shell -----------
  // Exterior extents unchanged (34.3 x 21.9 m at 40,280; eaves 17 m). The
  // shell is now a set of real wall masses: west wall split by the main
  // portal, north wall split by a north portal and stepped down at the 1988
  // NW breach, south wall split by a south portal, east wall flanking a
  // five-chord polygonal apse (6.2 m outer radius). Interior: 11.4 m nave
  // between two arcade rows (piers at x 31 / 36.5 / 42) with 4.2 m aisles,
  // roofless, on the level terrace floor of `CATHEDRAL_FLOOR` (Phase 10.8.1).
  // Each mass is drawn exactly over its layout footprint, so stone and
  // collider agree; all dressing (cornices, pilasters, arcade bands, jambs,
  // rubble) is visual-only.
  {
    const pieces = STRUCTURES.filter((v) => v.kind === "cathedral");
    const rand = mulberry32(hashId("ani-cathedral"));
    const X0 = 22.85, XW = 24.25, XE = 50.95;
    const ZN = 268.05, ZS = 291.95, ZIN_N = 269.45, ZIN_S = 290.55;
    // Phase 10.8.1: one level floor datum for the whole building (the terrace
    // in `groundHeight`); every mass starts below it.
    const gy = CATHEDRAL_FLOOR.y;
    const yb = gy - 0.9;
    const PAVE_TOP = gy + 0.02;
    const pierXs = [31, 36.5, 42];
    const pierZs = [274.4, 285.8];
    const pilaster = (cx: number, cz: number, face: Face, hTop: number) => {
      const hgt = hTop - (gy + 0.6);
      if (face === "N" || face === "S")
        box("trim", cx, gy + 0.6 + hgt / 2, cz + (face === "N" ? -0.09 : 0.09), 0.55, hgt, 0.18);
      else box("trim", cx - 0.09, gy + 0.6 + hgt / 2, cz, 0.18, hgt, 0.55);
    };

    // Wall masses to the eaves (or to the breach top), exactly as laid out.
    for (const s of pieces) {
      if (s.id.includes("-pier-") || s.id.includes("-apse-")) continue;
      const top = gy + s.height;
      const breach = s.id.includes("breach");
      box(breach ? "tuffDark" : "tuff", s.x, (yb + top) / 2, s.z, s.width, top - yb, s.depth);
      if (breach) {
        // Ragged top of the 1988 collapse (visual only, under the collider top).
        for (let rx = s.x - s.width / 2 + 0.4; rx < s.x + s.width / 2 - 0.3; rx += 0.7 + rand() * 0.9)
          box(rand() < 0.5 ? "tuffDark" : "trim", rx, top - 0.3 - rand() * 0.4, s.z, 0.6 + rand() * 0.8, 0.5 + rand() * 0.4, s.depth * 0.94, (rand() - 0.5) * 0.5);
        continue;
      }
      // Dressed eaves cornice, proud only across the wall thickness.
      box("trim", s.x, top + 0.22, s.z, s.width + (s.width < s.depth ? 0.26 : 0), 0.45, s.depth + (s.depth < s.width ? 0.26 : 0));
      // Blind-arcade pilasters and tall window insets on the outer faces.
      // Classified by id: the east strips face the apse, so they carry no
      // outer dressing (Phase 10.8 drew west-front details on them by shape).
      const isNorth = s.id.startsWith("ani-cathedral-n-");
      const isSouth = s.id.startsWith("ani-cathedral-s-");
      const isWest = s.id.startsWith("ani-cathedral-w-");
      if (isNorth || isSouth) {
        const face: Face = isNorth ? "N" : "S";
        const fz = isNorth ? ZN : ZS;
        for (let px = s.x - s.width / 2 + 1.5; px < s.x + s.width / 2 - 0.8; px += 2.9)
          pilaster(px, fz, face, top - 0.7);
        for (let px = s.x - s.width / 2 + 3.05; px < s.x + s.width / 2 - 1.6; px += 2.9)
          windowInset(px, fz, face, gy + 6.4, 1.15, 4.8);
      } else if (isWest) {
        for (let pz = s.z - s.depth / 2 + 1.8; pz < s.z + s.depth / 2 - 0.9; pz += 2.85)
          pilaster(X0, pz, "W", top - 0.7);
        for (const pz of [s.z - 3.4, s.z + 3.4])
          windowInset(X0, pz, "W", gy + 6.4, 1.15, 4.8);
      }
    }

    // Five-chord polygonal apse: outer radius 6.2 m about (XE, 280).
    for (const s of pieces) {
      const m = /-apse-(\d+)$/.exec(s.id);
      if (!m) continue;
      const am = -Math.PI / 2 + ((Number(m[1]) + 0.5) * Math.PI) / 5;
      const chord = 2 * 6.2 * Math.sin(Math.PI / 10);
      const top = gy + s.height;
      box("tuff", s.x, (yb + top) / 2, s.z, chord, top - yb, 1.4, -(am + Math.PI / 2));
      box("trim", s.x, top + 0.22, s.z, chord + 0.06, 0.45, 1.56, -(am + Math.PI / 2));
    }

    // Arcade: piers with bases and capitals, plus the surviving spandrel
    // band 7 m up. The bays stay open at ground level (walkable).
    for (const s of pieces) {
      if (!s.id.includes("-pier-")) continue;
      const top = gy + s.height;
      box("tuff", s.x, (yb + top) / 2, s.z, s.width, top - yb, s.depth);
      box("trim", s.x, top - 0.22, s.z, s.width + 0.34, 0.44, s.depth + 0.34);
      box("trim", s.x, gy + 0.22, s.z, s.width + 0.36, 0.44, s.depth + 0.36);
    }
    for (const pz of pierZs)
      for (let i = 0; i < pierXs.length - 1; i++)
        box("trim", (pierXs[i] + pierXs[i + 1]) / 2, gy + 7.12, pz, pierXs[i + 1] - pierXs[i] - 0.8, 0.55, 0.62);

    // Engaged pilaster strips on the inner wall faces (visible from inside;
    // the wall masses themselves stay solid — no fake interior openings).
    for (const px of [27, 31.75, 36.5, 41.25, 46]) {
      for (const [z, out] of [[ZIN_N, 1], [ZIN_S, -1]] as const)
        box("trim", px, gy + 4.6, z + out * 0.09, 0.55, 9.2, 0.2);
    }

    // ---- Stone paving (Phase 10.8.1) --------------------------------------
    // One level floor at the terrace datum: running-bond tuff courses with
    // 3 cm open joints (the terrain shows dark in them), laid slab by slab so
    // the construction varies. The top sits 2 cm above `groundHeight` so the
    // visible stone and the walker floor agree and never z-fight.
    let row = 0;
    for (let pz = ZIN_N; pz < ZIN_S - 0.001; pz += 1.1, row++) {
      const dz = Math.min(1.1, ZIN_S - pz);
      const off = row % 2 ? 0.55 : 0;
      for (let px = XW - off; px < XE - 0.001; px += 1.1) {
        const x1 = Math.max(XW, px),
          x2 = Math.min(XE, px + 1.1);
        if (x2 - x1 < 0.2) continue;
        const t = rand();
        box(
          t < 0.3 ? "tuffDark" : t < 0.9 ? "tuff" : "bone",
          (x1 + x2) / 2,
          PAVE_TOP - 0.08,
          pz + dz / 2,
          x2 - x1 - 0.025,
          0.16,
          dz - 0.025,
        );
      }
    }
    // Apse floor: the inner five-sided sanctuary fan, meeting the nave paving
    // on the east wall line (the polygon corners lie on the chord faces).
    {
      const rIn = 6.2 * Math.cos(Math.PI / 10) - 1.4;
      const rV = rIn / Math.cos(Math.PI / 10);
      const shape = new THREE.Shape();
      for (let i = 0; i <= 5; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const sx = Math.cos(a) * rV,
          sz = Math.sin(a) * rV;
        if (i === 0) shape.moveTo(sx, -sz);
        else shape.lineTo(sx, -sz);
      }
      const g = new THREE.ShapeGeometry(shape);
      g.rotateX(-Math.PI / 2);
      g.translate(XE, PAVE_TOP, 280);
      add("tuff", g);
    }
    // Threshold slabs across the three portal openings (same level, dressed
    // stone): they sit in the wall thickness, so they never overlap the paving.
    box("bone", (X0 + XW) / 2, PAVE_TOP - 0.08, 280, XW - X0, 0.16, 3.4);
    box("bone", 47, PAVE_TOP - 0.08, (ZN + ZIN_N) / 2, 2.6, 0.16, ZIN_N - ZN);
    box("bone", 47, PAVE_TOP - 0.08, (ZIN_S + ZS) / 2, 2.6, 0.16, ZS - ZIN_S);

    // ---- Masonry coursing (Phase 10.8.1) ----------------------------------
    // Visual course lines on the inner faces of the standing walls, seeded in
    // height and length, with courses lost to erosion. Restrained: no new
    // openings, no invented carving.
    for (const s of pieces) {
      const isN = s.id.startsWith("ani-cathedral-n-"),
        isS = s.id.startsWith("ani-cathedral-s-"),
        isW = s.id.startsWith("ani-cathedral-w-");
      if (!isN && !isS && !isW) continue;
      const iz = isN ? ZIN_N : ZIN_S;
      const hTop = s.id.includes("breach") ? 8.6 : 9.4;
      for (let cy = 0.75; cy < hTop; cy += 1.05) {
        if (rand() < 0.12) continue;
        const proud = 0.05 + rand() * 0.03;
        if (isW)
          box("tuffDark", XW + 0.02, gy + cy, s.z, 0.06, 0.05, Math.min(s.depth - 0.5, s.depth - rand() * 0.8));
        else
          box("tuffDark", s.x, gy + cy, iz + (isN ? 1 : -1) * 0.02, s.width - 0.5, 0.05, 0.06 + proud);
      }
    }

    // Weathering: fallen blocks and rubble drift on the floor, denser under the
    // 1988 breach. Small, low, visual-only.
    for (let i = 0; i < 13; i++) {
      const rx = 25.6 + rand() * 23.5,
        rz = 270.6 + rand() * 18.6;
      box(
        rand() < 0.6 ? "tuffDark" : "trim",
        rx,
        PAVE_TOP + 0.1,
        rz,
        0.3 + rand() * 0.55,
        0.2 + rand() * 0.35,
        0.3 + rand() * 0.5,
        rand() * Math.PI,
      );
    }
    for (let i = 0; i < 7; i++)
      box("tuffDark", 25 + rand() * 6.6, PAVE_TOP + 0.12, 270 + rand() * 0.9, 0.25 + rand() * 0.45, 0.2 + rand() * 0.3, 0.25 + rand() * 0.4, rand() * Math.PI);

    // Real portals: dressed jambs, lintel and threshold. The opening stays
    // clear through the 1.4 m wall, so the shared walker passes through.
    // Thresholds are the paving itself (below), flush with the floor: no sill
    // block stands proud of the walk line.
    const realPortal = (fx: number, fz: number, face: Face, w: number, h: number) => {
      if (face === "W") {
        for (const s of [-1, 1])
          box("bone", fx - 0.06, gy + h / 2 + 0.3, fz + s * (w / 2 + 0.34), 0.42, h, 0.68);
        box("bone", fx - 0.06, gy + h + 0.55, fz, 0.42, 0.55, w + 1.7);
      } else {
        for (const s of [-1, 1])
          box("bone", fx + s * (w / 2 + 0.34), gy + h / 2 + 0.3, fz, 0.68, h, 0.42);
        box("bone", fx, gy + h + 0.55, fz, w + 1.7, 0.55, 0.42);
      }
    };
    realPortal(X0, 280, "W", 3.4, 5.6);
    realPortal(47, ZN, "N", 2.6, 4.8);
    realPortal(47, ZS, "S", 2.6, 4.8);
    // Masonry over the openings. The layout gaps run full height so the
    // walker passes through; the wall above each portal is drawn here as
    // dressing at head height and above, where no collider is needed.
    box("tuff", 23.55, gy + (5.6 + 17) / 2, 280, 1.4, 17 - 5.6, 3.4);
    box("tuff", 47, gy + (4.8 + 17) / 2, ZN + 0.7, 2.6, 17 - 4.8, 1.4);
    box("tuff", 47, gy + (4.8 + 17) / 2, ZS - 0.7, 2.6, 17 - 4.8, 1.4);

    // Transept gable stubs with portholes at x 42 (roofless).
    for (const seg of [-1, 1] as const) {
      const gz = seg < 0 ? ZN + 0.7 : ZS - 0.7;
      box("tuff", 42, gy + 18, gz, 7.5, 2.0, 1.4);
      discZ("void", 42, gy + 18.15, gz + seg * 0.78, 0.55);
    }

    // Fallen blocks outside the west portal and along the breach base.
    for (let i = 0; i < 10; i++) {
      const rx = 20.5 + rand() * 8;
      const rz2 = 272 + rand() * 16;
      if (rx > 21.9 && rz2 > 268.05 && rz2 < 291.95) continue;
      box(rand() < 0.6 ? "tuffDark" : "trim", rx, groundHeight(rx, rz2) + 0.3, rz2, 0.5 + rand() * 1.1, 0.35 + rand() * 0.6, 0.5 + rand() * 1.0, rand() * Math.PI);
    }
    for (let i = 0; i < 7; i++) {
      const rx = XW + rand() * 7.5;
      const rz2 = ZN - (1 + rand() * 2.2);
      box("tuffDark", rx, groundHeight(rx, rz2) + 0.3, rz2, 0.5 + rand() * 0.9, 0.35 + rand() * 0.5, 0.5 + rand() * 0.9, rand() * Math.PI);
    }
  }

  // ---- Citadel palace porch (Phase 10.8) ----------------------------------
  // Four free-standing pier bases on the palace-court pad mark the Kamsaragan
  // palace's south threshold. Interpretation of the court approach only: no
  // roof, arcade vault or gallery is asserted beyond these piers.
  for (const s of STRUCTURES.filter((v) => v.kind === "colonnade")) {
    const gy2 = groundHeight(s.x, s.z);
    box("tuff", s.x, gy2 + s.height / 2 - 0.4, s.z, s.width, s.height + 0.8, s.depth);
    box("trim", s.x, gy2 + s.height - 0.6, s.z, s.width + 0.3, 0.42, s.depth + 0.3);
    box("trim", s.x, gy2 - 0.15, s.z, s.width + 0.34, 0.9, s.depth + 0.34);
  }

  // ---- Small ruined churches (Phase 10.4) --------------------------------
  for (const s of STRUCTURES.filter((v) => v.kind === "church")) {
    const rand = mulberry32(hashId(s.id));
    const gy = groundHeight(s.x, s.z);
    const { width: W, depth: D, height: H } = s;
    const zN = s.z - D / 2;
    const zS = s.z + D / 2;
    box("trim", s.x, gy - 0.05, s.z, W + 1.6, 1.15, D + 1.6);
    box("tuff", s.x, gy + H / 2 - 0.4, s.z, W, H + 0.8, D);
    // Eastern apse inside the footprint edge.
    const R = Math.min(4.4, D / 2 - 0.3);
    halfCylEast("tuff", s.x + W / 2 - R, gy + H * 0.4, s.z, R, H * 0.8);
    halfCylEast("trim", s.x + W / 2 - R, gy + H * 0.8 + 0.1, s.z, R + 0.12, 0.4);
    // Cornice band + ruined upper step.
    box("trim", s.x, gy + H + 0.15, s.z, W + 0.3, 0.4, D + 0.3);
    if (rand() < 0.8)
      box("tuffDark", s.x - W * 0.18, gy + H + 0.85, s.z, W * 0.52, 1.5, D * 0.78);
    // Pilaster strips + windows N/S; portal west.
    for (let px = s.x - W / 2 + 1.4; px < s.x + W / 2 - 1; px += 2.7) {
      box("trim", px, gy + H * 0.45, zN - 0.07, 0.45, H * 0.82, 0.16);
      box("trim", px, gy + H * 0.45, zS + 0.07, 0.45, H * 0.82, 0.16);
    }
    windowInset(s.x - W * 0.22, zN, "N", gy + H * 0.55, 0.9, 2.6);
    windowInset(s.x + W * 0.2, zN, "N", gy + H * 0.55, 0.9, 2.6);
    windowInset(s.x - W * 0.22, zS, "S", gy + H * 0.55, 0.9, 2.6);
    windowInset(s.x + W * 0.2, zS, "S", gy + H * 0.55, 0.9, 2.6);
    portal(s.x - W / 2, s.z, "W", gy, 2.2, 3.8);
    // Rubble at the west base.
    for (let i = 0; i < 5; i++) {
      const rx = s.x - W / 2 - (0.8 + rand() * 1.8);
      const rz2 = s.z - D / 2 + rand() * D;
      box("tuffDark", rx, groundHeight(rx, rz2) + 0.25, rz2, 0.4 + rand() * 0.8, 0.3 + rand() * 0.45, 0.4 + rand() * 0.7, rand() * Math.PI);
    }
  }

  // ---- Citadel palace (Phase 10.4 mass; Phase 10.9.3 corridor) -----------
  // Layout-decomposed pieces (see palacePieces): exterior walls carry
  // plinth + cornice courses and window insets on their outer faces;
  // partitions get cap courses; suite masses are plain ruined blocks.
  // Corridor/entrance/forecourt paving and the NW gateway approach slabs
  // below are visual dressing laid on the analytic ground (no colliders).
  for (const s of STRUCTURES.filter((v) => v.kind === "palace")) {
    const rand = mulberry32(hashId(s.id));
    const gy = groundHeight(s.x, s.z);
    const { width: W, depth: D, height: H } = s;
    const ext = s.id.includes("-wall-");
    const part = s.id.includes("-part-");
    box(part ? "tuffDark" : "tuff", s.x, gy + H / 2 - 0.3, s.z, W, H + 0.6, D);
    if (ext) {
      // Plinth + cornice courses segmented along the piece so they follow
      // the terrain (the long north/south walls span a rising grade).
      const alongX = W >= D;
      const len = alongX ? W : D;
      const nSeg = Math.max(2, Math.round(len / 7));
      for (let i = 0; i < nSeg; i++) {
        const t = (i + 0.5) / nSeg - 0.5;
        const px = alongX ? s.x + t * W : s.x;
        const pz = alongX ? s.z : s.z + t * D;
        const pg = groundHeight(px, pz);
        box("trim", px, pg + 0.35, pz, alongX ? len / nSeg + 0.08 : W + 0.5, 0.7, alongX ? D + 0.5 : len / nSeg + 0.08);
        box("trim", px, pg + H + 0.12, pz, alongX ? len / nSeg + 0.08 : W + 0.45, 0.42, alongX ? D + 0.45 : len / nSeg + 0.08);
      }
    } else if (part) {
      const nSeg = Math.max(2, Math.round(W / 6));
      for (let i = 0; i < nSeg; i++) {
        const px = s.x - W / 2 + ((i + 0.5) * W) / nSeg;
        box("trim", px, groundHeight(px, s.z) + H + 0.06, s.z, W / nSeg + 0.06, 0.32, D + 0.3);
      }
    } else if (s.id.includes("-back")) {
      // Ruined upper remains stepping down on the suite back bands.
      box("tuffDark", s.x - W * 0.22 + rand() * 4, gy + H + 0.75, s.z, W * 0.3, 1.5, D * 0.7);
      box("tuffDark", s.x + W * 0.18, gy + H + 0.45, s.z, W * 0.2, 0.9, D * 0.6);
    }
  }
  // Exterior window insets (outer faces only).
  for (const wx of [-12, -2, 8, 18, 28, 38])
    windowInset(wx, 434, "N", groundHeight(wx, 434) + 5.4, 1.1, 2.6);
  for (const wx of [-8, 4, 16, 28, 38])
    windowInset(wx, 458, "S", groundHeight(wx, 458) + 5.4, 1.1, 2.6);
  for (const wz of [438, 442]) windowInset(-17, wz, "W", groundHeight(-17, wz) + 5.4, 1.1, 2.6);
  // Entrance header course over the west gap (visual only; the 2.2 m
  // passage below stays open and walkable).
  box("tuffDark", -16.3, groundHeight(-16.3, 446) + 6.7, 446, 1.7, 1.2, 3.6);
  box("trim", -16.3, groundHeight(-16.3, 446) + 7.45, 446, 1.9, 0.35, 3.8);
  // Vestibule rubble at the pockets' back walls (visual only).
  {
    const rand = mulberry32(hashId("ani-palace-vestibules"));
    for (const [vx, vz] of [[1.1, 441.9], [29.1, 441.9], [9.6, 450.1]] as const) {
      for (let i = 0; i < 4; i++) {
        const rx = vx - 1.1 + rand() * 2.2;
        const rz2 = vz + (rand() - 0.5) * 0.9;
        box("tuffDark", rx, groundHeight(rx, rz2) + 0.3, rz2, 0.4 + rand() * 0.7, 0.3 + rand() * 0.45, 0.4 + rand() * 0.6, rand() * Math.PI);
      }
    }
  }
  // Corridor floor paving: slab tops sit 2 cm above the level terrace
  // datum (mirrors the cathedral floor treatment).
  {
    const rand = mulberry32(hashId("ani-palace-paving"));
    const y = PALACE_FLOOR.y;
    box("bone", -17.4, y - 0.02, 446, 1.7, 0.12, 2.6); // entrance threshold
    for (let x = -16.2; x < 41.8; x += 1.18) {
      const m: Finish = rand() < 0.55 ? "tuff" : rand() < 0.72 ? "tuffDark" : "trim";
      box(m, x, y - 0.03, 446, 1.08, 0.1, 2.1);
    }
    // Forecourt slabs west of the entrance (inside the terrace footprint).
    for (let fx = -24; fx < -17.4; fx += 1.7) {
      for (let fz = 442.6; fz < 449.5; fz += 1.7) {
        if (rand() < 0.22) continue;
        const m: Finish = rand() < 0.4 ? "bone" : rand() < 0.6 ? "trim" : "tuffDark";
        box(m, fx, groundHeight(fx, fz) + 0.02, fz, 1.5, 0.1, 1.5, (rand() - 0.5) * 0.06);
      }
    }
  }
  // NW gateway approach: slab-paved ramp (documented) from the lane's
  // southern leg, through the gateway, inside to the palace forecourt.
  // Visual dressing only — the walker floor is the analytic ground.
  // Slab heights follow the VISIBLE terrain mesh (8 m tile grid, nodes at
  // world multiples of 8 m — see WittenoomTerrain) and stay proud of the
  // road ribbon (+0.065 analytic); on convex slopes the mesh can sit
  // above the analytic ground between nodes, which would bury slabs
  // placed on groundHeight alone.
  {
    const rand = mulberry32(hashId("ani-citadel-approach-slabs"));
    const meshH = (x: number, z: number) => {
      const gx = Math.floor(x / 8) * 8, gz = Math.floor(z / 8) * 8;
      const u = (x - gx) / 8, v = (z - gz) / 8;
      const h00 = groundHeight(gx, gz), h10 = groundHeight(gx + 8, gz);
      const h01 = groundHeight(gx, gz + 8), h11 = groundHeight(gx + 8, gz + 8);
      return u + v <= 1
        ? h00 * (1 - u - v) + h10 * u + h01 * v
        : h11 * (u + v - 1) + h10 * (1 - v) + h01 * (1 - u);
    };
    const surfH = (x: number, z: number) => Math.max(meshH(x, z), groundHeight(x, z) + 0.065);
    // gateway threshold, pitched to the lane grade through the gap
    const th1 = groundHeight(-26.85, 406.5), th2 = groundHeight(-26.85, 409.5);
    const thTop = Math.max(th1, th2, groundHeight(-26.85, 408), meshH(-26.85, 408)) + 0.065;
    box("bone", -26.85, thTop - 0.04, 408, 7.3, 0.2, 4.6, 0, 0, -Math.atan2(th2 - th1, 3));
    const pts: readonly (readonly [number, number])[] = [
      [-25, 394], [-26, 400], [-26.8, 405], [-27, 408], [-25, 415], [-23, 426], [-24, 438], [-22, 443], [-19, 445.8],
    ];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const yaw = Math.atan2(bx - ax, bz - az);
      const n = Math.max(1, Math.floor(len / 1.7));
      for (let j = 0; j < n; j++) {
        const t = (j + 0.5) / n;
        const px = ax + (bx - ax) * t;
        const pz = az + (bz - az) * t;
        const m: Finish = rand() < 0.45 ? "bone" : rand() < 0.6 ? "trim" : "tuffDark";
        // Pitch each slab to the local grade so neither edge floats on the
        // ramp (flat slabs on a 20% grade read as floating shards).
        const dxn = Math.sin(yaw), dzn = Math.cos(yaw);
        const y1 = groundHeight(px - dxn * 0.7, pz - dzn * 0.7);
        const y2 = groundHeight(px + dxn * 0.7, pz + dzn * 0.7);
        // Seat on the highest analytic/mesh sample under the slab so the
        // slab stays proud of both the terrain mesh and the road ribbon
        // even where either interpolation bulges over the analytic point.
        const topA = Math.max(y1, y2, groundHeight(px, pz), meshH(px, pz)) + 0.065;
        box(m, px, topA - 0.035, pz, 4.4, 0.15, 1.55, yaw, 0, -Math.atan2(y2 - y1, 1.4));
      }
    }
  }

  // ---- Urban fabric (Phase 10.4): shells, ruins, shops, minaret ----------
  for (const s of STRUCTURES.filter((v) => v.kind === "urban")) {
    const rand = mulberry32(hashId(s.id));
    const gy = groundHeight(s.x, s.z);
    const { width: W, depth: D, height: H } = s;
    if (s.id.includes("minaret")) {
      box("trim", s.x, gy + 0.3, s.z, W + 1.2, 1.4, D + 1.2);
      cyl("tuff", s.x, gy + 6.2, s.z, 1.5, 1.85, 13.5, 16);
      cyl("trim", s.x, gy + 11.4, s.z, 2.25, 2.25, 0.55, 16);
      cyl("tuff", s.x, gy + 13.4, s.z, 1.2, 1.35, 3.4, 14);
      cyl("tuffDark", s.x, gy + 16.4, s.z, 0.12, 1.65, 2.8, 12);
      box("trim", s.x, gy + 18.0, s.z, 0.22, 0.7, 0.22);
      continue;
    }
    const zN = s.z - D / 2;
    const zS = s.z + D / 2;
    const faceN = rand() < 0.5;
    const frontZ = faceN ? zN : zS;
    const frontFace: Face = faceN ? "N" : "S";
    box("trim", s.x, gy + 0.12, s.z, W + 0.7, 0.95, D + 0.7);
    if (H < 4 && rand() < 0.65) {
      // Shopfront: low mass with a row of dark arcade openings on the front.
      box(rand() < 0.4 ? "tuffDark" : "tuff", s.x, gy + H / 2 - 0.3, s.z, W, H + 0.6, D);
      box("trim", s.x, gy + H + 0.28, s.z, W + 0.4, 0.45, D + 0.4);
      const n = Math.max(2, Math.floor(W / 3.2));
      for (let i = 0; i < n; i++) {
        const px = s.x - W / 2 + (W / n) * (i + 0.5);
        box("void", px, gy + 1.55, frontZ + (faceN ? -0.05 : 0.05), 1.5, 2.5, 0.14);
        box("bone", px, gy + 2.95, frontZ + (faceN ? -0.09 : 0.09), 1.9, 0.4, 0.24);
      }
    } else if (H >= 4) {
      // Standing house/civic shell.
      const m: Finish = rand() < 0.3 ? "tuffDark" : "tuff";
      box(m, s.x, gy + H / 2 - 0.3, s.z, W, H + 0.6, D);
      box("trim", s.x, gy + H + 0.28, s.z, W + 0.35, 0.45, D + 0.35);
      if (rand() < 0.35)
        box(m, s.x - W * 0.16, gy + H + 0.9, s.z, W * 0.58, 1.5, D * 0.72);
      portal(
        s.x + (rand() - 0.5) * W * 0.4,
        frontZ,
        frontFace,
        gy,
        1.6 + rand() * 0.4,
        2.7 + rand() * 0.5,
      );
      const nWin = 1 + Math.floor(rand() * 2);
      for (let i = 0; i < nWin; i++) {
        windowInset(s.x + (rand() - 0.5) * W * 0.55, faceN ? zS : zN, faceN ? "S" : "N", gy + H * (0.55 + rand() * 0.12), 0.85, 1.7 + rand() * 0.5);
      }
    } else {
      // Ruined shell: stepped broken top.
      const hA = H * (0.9 + rand() * 0.2);
      box("tuffDark", s.x - W * 0.25, gy + hA / 2 - 0.3, s.z, W * 0.5, hA + 0.6, D);
      box("tuffDark", s.x + W * 0.25, gy + H * 0.3 - 0.3, s.z, W * 0.5, H * 0.6 + 0.6, D);
      box("void", s.x + (rand() - 0.5) * W * 0.4, gy + 1.2, frontZ + (faceN ? -0.05 : 0.05), 1.4, 2.2, 0.14);
    }
    const nRubble = 2 + Math.floor(rand() * 4);
    for (let i = 0; i < nRubble; i++) {
      const rx = s.x - W / 2 + rand() * W;
      const rz2 = (faceN ? zN : zS) + (faceN ? -1 : 1) * (0.7 + rand() * 1.4);
      box(rand() < 0.6 ? "tuffDark" : "trim", rx, groundHeight(rx, rz2) + 0.22, rz2, 0.35 + rand() * 0.75, 0.28 + rand() * 0.4, 0.35 + rand() * 0.7, rand() * Math.PI);
    }
  }

  // ---- Citadel enclosure (Phase 10.4) ------------------------------------
  for (const s of STRUCTURES.filter((v) => v.kind === "citadelwall")) {
    const rand = mulberry32(hashId(s.id));
    const gy = groundHeight(s.x, s.z);
    if (s.id.includes("ctower")) {
      const R = s.width / 2;
      const H = s.height;
      cyl("trim", s.x, gy + 0.25, s.z, R + 0.45, R + 0.6, 1.3, 16);
      cyl("tuff", s.x, gy + H / 2 - 0.4, s.z, R, R + 0.2, H + 0.8, 16);
      cyl("trim", s.x, gy + H + 0.55, s.z, R + 0.2, R + 0.2, 0.4, 16);
      if (s.id === "ani-ctower-ne") {
        // Hollowed NE corner tower (Phase 10.9.5): proud plate shell stands
        // outside the citcore ring (the collision/interior faces): solid
        // south plate; west face split at the datum notch (z 408.4..409.5,
        // open slot like the Lion tower) and the ground door slot
        // (z 410.3..411.5, lintel above). Drum, cap and merlon arc shared.
        const midY = gy + H / 2 - 0.4, ph = H + 0.4;
        box("tuff", 95, midY, 403.225, 9.9, ph, 0.35);
        box("tuff", 99.775, midY, 408, 0.35, ph, 9.9);
        box("tuff", 95, midY, 412.775, 9.9, ph, 0.35);
        box("tuff", 90.225, midY, 405.725, 0.35, ph, 5.35);
        box("tuff", 90.225, midY, 409.9, 0.35, ph, 0.8);
        box("tuff", 90.225, gy + 5.9, 410.9, 0.35, 7.2, 1.2);
        box("tuff", 90.225, midY, 412.225, 0.35, ph, 1.45);
        box("trim", 95, gy + 0.15, 403.225, 9.9, 1.1, 0.35);
        box("trim", 99.775, gy + 0.15, 408, 0.35, 1.1, 9.9);
        box("trim", 95, gy + 0.15, 412.775, 9.9, 1.1, 0.35);
        box("trim", 90.225, gy + 0.15, 406.675, 0.35, 1.1, 7.25);
        box("trim", 90.225, gy + 0.15, 412.225, 0.35, 1.1, 1.45);
      }
      for (let a = 0; a < Math.PI * 2; a += 0.55) {
        if (rand() < 0.15) continue;
        box("tuff", s.x + (R - 0.25) * Math.sin(a), gy + H + 1.05, s.z + (R - 0.25) * Math.cos(a), 0.75, 0.55, 0.3, a);
      }
      continue;
    }
    const alongX = s.width >= s.depth;
    const len = alongX ? s.width : s.depth;
    const outside = s.id.includes("-n") ? -1 : s.id.includes("-s") ? 1 : s.id.includes("-w") ? -2 : 2;
    let cursor = -len / 2;
    while (cursor < len / 2 - 0.5) {
      let bayLen = 7 + rand() * 4;
      if (len / 2 - (cursor + bayLen) < 3.5) bayLen = len / 2 - cursor;
      const c = cursor + bayLen / 2;
      const cx = alongX ? s.x + c : s.x;
      const cz = alongX ? s.z : s.z + c;
      const bgy = groundHeight(cx, cz);
      // Phase 10.9.5: the sanctioned citwall-n run pins every bay top to
      // the walk datum (pinned bay top + 0.18 slab = CIT_DATUM_Y); its
      // parapet is built from parapet pieces instead of this loop.
      const citWalk = s.id === "ani-citwall-n";
      const ruined = citWalk ? false : rand() < 0.22;
      const top = citWalk ? CIT_RUN_TOP_Y : bgy + s.height + (ruined ? -(0.8 + rand() * 1.1) : (rand() - 0.5) * 0.4);
      const fin: Finish = ruined ? "tuffDark" : "tuff";
      if (alongX) {
        box("trim", cx, bgy + 0.12, cz, bayLen + 0.05, 1.0, s.depth + 0.6);
        box(fin, cx, (top + bgy - 1.2) / 2, cz, bayLen + 0.06, top - (bgy - 1.2), s.depth);
        if (citWalk) box("trim", cx, top + 0.09, cz, bayLen + 0.05, 0.18, s.depth - 0.15);
        const pz = outside === -1 ? cz - s.depth / 2 + 0.2 : cz + s.depth / 2 - 0.2;
        if (!citWalk && rand() < 0.75)
          box(fin, cx, top + 0.45, pz, bayLen * (0.4 + rand() * 0.5), 0.7, 0.34);
      } else {
        box("trim", cx, bgy + 0.12, cz, s.width + 0.6, 1.0, bayLen + 0.05);
        box(fin, cx, (top + bgy - 1.2) / 2, cz, s.width, top - (bgy - 1.2), bayLen + 0.06);
        const px = outside === -2 ? cx - s.width / 2 + 0.2 : cx + s.width / 2 - 0.2;
        if (rand() < 0.75)
          box(fin, px, top + 0.45, cz, 0.34, 0.7, bayLen * (0.4 + rand() * 0.5));
      }
      cursor += bayLen;
    }
  }

  // ---- Silk Road Bridge ruin (east gorge) ---------------------------------
  // Axis along the channel normal u=(0.9762,0.2169): THREE rotateY(-0.219)
  // maps +X to u. Two piers in the channel, broken arch ring, and deck
  // stubs dropping from both banks into the gap.
  {
    const bridge = STRUCTURES.find((v) => v.kind === "bridge")!;
    const ry = -0.219;
    const ux = 0.9762;
    const uz = 0.2169;
    const bedM = groundHeight(bridge.x, bridge.z);
    const at = (s2: number) => [bridge.x + ux * s2, bridge.z + uz * s2] as const;
    for (const s2 of [-11, 11]) {
      const [px, pz] = at(s2);
      const bed = groundHeight(px, pz);
      box("tuffDark", px, bed + 4.6, pz, 4.5, 11.2, 6, ry);
      box("trim", px, bed + 10.3, pz, 5.2, 0.7, 6.7, ry);
      box("tuffDark", px + ux * 2.7, bed + 3.2, pz + uz * 2.7, 1.9, 8.2, 3.4, ry); // cutwater nose
    }
    for (const s2 of [-16.5, 16.5]) {
      const [px, pz] = at(s2);
      const bed = groundHeight(px, pz);
      box("tuffDark", px, bed + 3.4, pz, 3.6, 8.4, 7.2, ry); // abutment stubs
    }
    // Broken arch ring: voussoirs on a semicircle between the pier caps.
    for (let k = 0; k <= 8; k++) {
      if (k === 4) continue; // crown fallen into the channel
      const a = (k / 8) * Math.PI;
      const ss = Math.cos(a) * 10.6;
      const yy = bedM + 9.4 + Math.sin(a) * 3.1;
      const [vx, vz] = at(ss);
      box("trim", vx, yy, vz, 2.7, 1.15, 5.4, ry, (0.5 - k / 8) * Math.PI * 0.92);
    }
    // Deck stubs from both banks, ends fractured short of the crown.
    for (const side of [-1, 1]) {
      const [dx2, dz2] = at(side * 12.6);
      box("tuff", dx2, bedM + 11.1, dz2, 9.5, 0.85, 5.6, ry, side * -0.06);
      const [ex2, ez2] = at(side * 8.4);
      box("tuff", ex2, bedM + 10.45, ez2, 2.2, 1.3, 5.0, ry, side * 0.22); // fractured lip
      const [px2, pz2] = at(side * 16.2);
      box("tuffDark", px2, bedM + 11.75, pz2 - 2.7, 3.2, 0.9, 0.5, ry); // parapet stub
      box("tuffDark", px2, bedM + 11.75, pz2 + 2.7, 3.2, 0.9, 0.5, ry);
    }
    // Fallen crown blocks in the channel below the gap.
    const brand2 = mulberry32(hashId(bridge.id));
    for (let i = 0; i < 6; i++) {
      const [rx2, rz2] = at((brand2() - 0.5) * 7);
      const off = (brand2() - 0.5) * 4.5;
      box("tuff", rx2 + -uz * off, groundHeight(rx2, rz2) + 0.5, rz2 + ux * off, 1.6 + brand2() * 1.8, 0.9 + brand2() * 0.9, 1.4 + brand2() * 1.6, brand2() * Math.PI, (brand2() - 0.5) * 0.4);
    }
  }

  // ---- Rock-cut masses (rim rocks, talus, cave mouths, Secret Gate) -------
  for (const s of STRUCTURES.filter((v) => v.kind === "rockcut")) {
    const rand = mulberry32(hashId(s.id));
    const gy = groundHeight(s.x, s.z);
    if (s.id.startsWith("ani-cavew2-")) continue; // bespoke interior branch below
    if (s.id.includes("rimrock")) {
      box(rand() < 0.5 ? "trim" : "tuffDark", s.x, gy + s.height / 2 - 0.25, s.z, s.width, s.height, s.depth, rand() * Math.PI);
      box("tuffDark", s.x + (rand() - 0.5) * s.width * 0.4, gy + s.height - 0.1, s.z + (rand() - 0.5) * s.depth * 0.4, s.width * 0.55, s.height * 0.5, s.depth * 0.55, rand() * Math.PI);
    } else if (s.id.includes("talus")) {
      box("tuffDark", s.x, gy + s.height / 2 - 0.3, s.z, s.width, s.height, s.depth, rand() * Math.PI);
      box("trim", s.x + (rand() - 0.5) * 1.4, gy + s.height + 0.05, s.z + (rand() - 0.5) * 1.2, s.width * 0.45, s.height * 0.55, s.depth * 0.45, rand() * Math.PI);
    } else if (s.id.includes("secretgate-wing")) {
      box("tuffDark", s.x, gy + s.height / 2 - 0.6, s.z, s.width + 0.8, s.height + 1.2, s.depth + 0.8);
      box("trim", s.x, gy + s.height + 0.25, s.z, s.width * 0.7, 0.7, s.depth * 0.7, (rand() - 0.5) * 0.15);
    } else if (s.id.includes("secretgate-side")) {
      box("tuffDark", s.x, gy + s.height / 2 - 0.8, s.z, s.width, s.height, s.depth + 0.5);
    } else if (s.id.includes("secretgate-seal")) {
      for (let i = 0; i < 5; i++)
        box("tuffDark", s.x + (rand() - 0.5) * 0.8, gy + 0.35 + i * 0.4, s.z + (rand() - 0.5) * 1.5, 1.3, 0.55, 0.7 + rand() * 0.8, rand() * 0.5);
    } else if (s.id === "ani-cave-w2") {
      // Opened mouth (Phase 10.9.5): proud rock mass over the real opening
      // (jambs + lintel are cavew2 pieces drawn by the bespoke branch),
      // stepped roof rocks burying into the slope, cheek rocks, rubble apron.
      box("tuffDark", -374.2, CAVE_FLOOR_Y + 3.675, 336.95, 5.4, 2.65, 3.9);
      box("tuffDark", -370.0, CAVE_FLOOR_Y + 3.4, 336.95, 3.0, 1.6, 3.9);
      box("tuffDark", -377.2, CAVE_FLOOR_Y + 0.9, 334.9, 1.6, 1.8, 1.4, 0.4);
      box("tuffDark", -377.2, CAVE_FLOOR_Y + 0.7, 339.0, 1.4, 1.4, 1.2, -0.3);
      for (let i = 0; i < 4; i++) {
        const rx3 = -378.6 - rand() * 1.2;
        const rz3 = 337 + (rand() - 0.5) * 3.2;
        box("trim", rx3, groundHeight(rx3, rz3) + 0.22, rz3, 0.7 + rand() * 0.9, 0.4 + rand() * 0.5, 0.6 + rand() * 0.9, rand() * Math.PI);
      }
    } else if (s.id.includes("cave-w")) {
      // Sealed mouth: rock mass proud of the slope, dark recess on the
      // west face, rubble apron below. No interior is asserted.
      box("tuffDark", s.x, gy + s.height / 2 - 0.8, s.z, s.width, s.height + 1.6, s.depth + 1.2);
      box("void", s.x - s.width / 2 - 0.05, gy + 1.3, s.z + 0.3, 0.18, 2.3, 1.7);
      box("bone", s.x - s.width / 2 - 0.14, gy + 2.55, s.z + 0.3, 0.3, 0.35, 2.1);
      for (let i = 0; i < 4; i++) {
        const rx3 = s.x - s.width / 2 - 1.2 - rand() * 1.4;
        const rz3 = s.z + (rand() - 0.5) * 3.4;
        box("trim", rx3, groundHeight(rx3, rz3) + 0.22, rz3, 0.7 + rand() * 0.9, 0.4 + rand() * 0.5, 0.6 + rand() * 0.9, rand() * Math.PI);
      }
    } else {
      box("tuffDark", s.x, gy + s.height / 2 - 0.3, s.z, s.width, s.height, s.depth, rand() * 0.4);
    }
  }

  // ---- Cave W2 interior pieces (Phase 10.9.5) ------------------------------
  // Absolute-Y boxes from lit piece tops (CAVE_BASE_Y + height): wall
  // masses and jambs rising from below floor, floor plates, stepped
  // ceiling plates and the lintel band. The slope terrain passes above
  // the chamber (backface-culled from inside).
  for (const s of STRUCTURES.filter((v) => v.id.startsWith("ani-cavew2-"))) {
    const top = CAVE_BASE_Y + s.height;
    if (s.kind === "slab") {
      box("trim", s.x, top - 0.26, s.z, s.width, 0.52, s.depth);
    } else if (s.kind === "parapet") {
      if (s.id.includes("lintel")) {
        box("tuffDark", s.x, CAVE_FLOOR_Y + 3.35, s.z, s.width, 2.1, s.depth);
      } else {
        const under = s.id.includes("ceil-c") ? CAVE_FLOOR_Y + 2.6 : CAVE_FLOOR_Y + 2.35;
        box("tuffDark", s.x, under + 0.4, s.z, s.width, 0.8, s.depth);
      }
    } else {
      box("tuffDark", s.x, (top + CAVE_FLOOR_Y - 0.6) / 2, s.z, s.width, top - CAVE_FLOOR_Y + 0.6, s.depth);
    }
  }
  // Rubble dressing on the collapse seal.
  box("tuffDark", -367.4, CAVE_FLOOR_Y + 1.75, 341.5, 1.1, 0.55, 0.7, 0.4);
  box("tuffDark", -366.6, CAVE_FLOOR_Y + 1.65, 341.4, 0.8, 0.45, 0.6, -0.7);
  box("trim", -367.0, CAVE_FLOOR_Y + 2.05, 341.6, 0.7, 0.4, 0.55, 1.1);

  // ---- Secret Gate facade + gallery roof (one-off dressing) ---------------
  {
    const gyM = groundHeight(-434, 257);
    box("bone", -435.2, gyM + 2.5, 257, 0.9, 0.55, 2.7); // doorway lintel between wings
    for (let i = 0; i < 5; i++) {
      const gx = -432 + i * 4.6;
      const gy = groundHeight(gx, 257);
      const tilt = Math.atan((groundHeight(gx + 2.3, 257) - groundHeight(gx - 2.3, 257)) / 4.6);
      box("tuffDark", gx, gy + 2.45, 257, 4.9, 0.45, 4.4, 0, tilt); // stepped roof slab
    }
    // Rock cheeks embedding the wings into the slope above.
    box("tuffDark", -430.5, groundHeight(-430.5, 252) + 2.0, 252, 7, 6.5, 5.5, 0, 0.16);
    box("tuffDark", -430.5, groundHeight(-430.5, 262) + 2.0, 262, 7, 6.5, 5.5, 0, -0.16);
  }

  // ---- Foundation pads (visual only, no collider) -------------------------
  for (const s of STRUCTURES.filter((v) => v.kind === "pad")) {
    const rand = mulberry32(hashId(s.id));
    const gy = groundHeight(s.x, s.z);
    const lh = Math.min(0.62, s.height * 0.62);
    const th = 0.55;
    const edges: readonly [number, number, number, number][] = [
      [s.x, s.z - s.depth / 2 + th / 2, s.width, th],
      [s.x, s.z + s.depth / 2 - th / 2, s.width, th],
      [s.x - s.width / 2 + th / 2, s.z, th, s.depth],
      [s.x + s.width / 2 - th / 2, s.z, th, s.depth],
    ];
    // Descent/gallery/cave ledge pads are graded walking surfaces: scatter
    // stones only, no perimeter curb to trip the shared walker.
    const shaped =
      s.id.includes("descent") || s.id.includes("secretgate") || s.id.includes("cave-ledge") || s.id.includes("citadel-approach");
    if (!shaped)
      for (const [ex, ez, ew, ed] of edges) {
        if (rand() < 0.18) continue; // breached side
        box(rand() < 0.5 ? "tuffDark" : "trim", ex, gy + lh / 2 - 0.06, ez, ew, lh, ed);
      }
    for (let i = 0; i < 3; i++) {
      const rx = s.x + (rand() - 0.5) * (s.width - 2);
      const rz2 = s.z + (rand() - 0.5) * (s.depth - 2);
      box("tuffDark", rx, groundHeight(rx, rz2) + 0.18, rz2, 0.35 + rand() * 0.7, 0.25 + rand() * 0.35, 0.35 + rand() * 0.6, rand() * Math.PI);
    }
  }

  const output = [...batches.entries()].map(([finish, geometries]) => {
    const geometry = mergeGeometries(geometries)!;
    geometry.computeBoundingSphere();
    for (const g of geometries) g.dispose();
    return { finish, geometry };
  });
  return output;
}
export default function WittenoomBlockout() {
  const batches = useMemo(buildStatic, []);
  const ret = LANDMARKS.find((l) => l.id === "ani-return") ?? LANDMARKS[0];
  const [rx, rz] = ret.position;
  return (
    <group name="wittenoom-static-structures">
      {batches.map(({ finish, geometry }) => (
        <mesh key={finish} geometry={geometry} castShadow receiveShadow>
          <meshStandardMaterial
            color={PALETTE[finish]}
            roughness={ROUGHNESS[finish]}
            metalness={0}
          />
        </mesh>
      ))}
      {/* Canonical Victorian Return Lamp for Return to Archive */}
      <group position={[rx, groundHeight(rx, rz), rz]} name="wittenoom-victorian-return-lamp">
        <StElmoRecurringVictorianLamp position={[0, 0, 0]} />
        {/* Subtle warm amber illumination on ground around return landmark */}
        <pointLight position={[0, 3.2, 0]} color="#ffeedd" intensity={25} distance={12} decay={2} />
      </group>
    </group>
  );
}
