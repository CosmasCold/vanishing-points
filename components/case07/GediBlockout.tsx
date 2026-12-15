"use client";

/**
 * Gedi (case-07) blockout geometry — P2 scope strictly:
 * - both wall circuits as merged per-chunk coral-rag masses (seeded ruined
 *   tops + dark breach rubble), gate jambs/lintels/thresholds;
 * - reserved building pads (low stone slabs + corner markers) marking the
 *   surveyed footprints for later architectural phases;
 * - the modern NE entrance posts/sign.
 *
 * No houses, mosques, palace interiors, wells or drainage are built here.
 * Geometry is grouped by finish and merged (case-04 pattern). The streamed
 * sections (GediStreamingSections) slice these builders per circuit quarter;
 * the legacy component below renders everything at once for `?noStream`.
 */

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  CIRCUIT_THICK,
  ENTRANCE_POSTS,
  GATES,
  GATE_JAMBS,
  PADS,
  SUNKEN_COURTS,
  WALL_CHUNKS,
  groundHeight,
  type GateDef,
  type WallChunk,
} from "./gediLayout";
import { buildComplexGeometries, type ArchFinish } from "./gediCentralCore";
import { P4_BUILT_PADS, P4_SECTIONS, buildP4SectionGeometries } from "./gediP4Fabric";
import { P5_BUILT_PADS, P5_SECTIONS, buildP5SectionGeometries } from "./gediP5FirstGreatMosque";
import { P5A_SECTIONS, buildP5ASectionGeometries } from "./gediP5AWellDiscovery";

export type Finish = ArchFinish | "signFace";

export const PALETTE: Record<Finish, string> = {
  coralOuter: "#b3a58e",
  coralOuterAlt: "#a2917a",
  coralInner: "#c2b299",
  coralDark: "#857a68",
  trim: "#cdbcA4",
  padStone: "#a79b84",
  limePlaster: "#dad1bf",
  porcelainInset: "#c8dedc",
  timber: "#6b5138",
  signFace: "#d8cfb8",
};

const ROUGHNESS: Record<Finish, number> = {
  coralOuter: 0.96,
  coralOuterAlt: 0.96,
  coralInner: 0.94,
  coralDark: 1,
  trim: 0.88,
  padStone: 0.97,
  limePlaster: 0.86,
  porcelainInset: 0.24,
  timber: 0.85,
  signFace: 0.8,
};

type Batch = Map<Finish, THREE.BufferGeometry[]>;

function addBox(
  batches: Batch,
  finish: Finish,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  ry = 0,
) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  if (!batches.has(finish)) batches.set(finish, []);
  batches.get(finish)!.push(g);
}

function mergeBatches(batches: Batch): Partial<Record<Finish, THREE.BufferGeometry>> {
  const out: Partial<Record<Finish, THREE.BufferGeometry>> = {};
  for (const [finish, geometries] of batches) {
    if (!geometries.length) continue;
    const geometry = mergeGeometries(geometries)!;
    geometry.computeBoundingSphere();
    for (const g of geometries) g.dispose();
    out[finish] = geometry;
  }
  return out;
}

function hashIdx(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Wall chunks (one circuit quarter) + their gate dressing. */
export function buildWallGeometries(
  chunks: readonly WallChunk[],
  gates: readonly GateDef[],
): Partial<Record<Finish, THREE.BufferGeometry>> {
  const batches: Batch = new Map();
  for (const c of chunks) {
    const top = c.baseY + c.height;
    const bot = c.baseY - 1.3;
    const finish: Finish = c.breach
      ? "coralDark"
      : c.circuit === "inner"
        ? "coralInner"
        : hashIdx(c.id) % 3 === 0
          ? "coralOuterAlt"
          : "coralOuter";
    addBox(batches, finish, c.x, (top + bot) / 2, c.z, c.len, top - bot, c.thick, -c.yaw);
    if (c.breach) {
      // Rubble spill at the breach foot (dark, low, wider than the wall).
      const px = -Math.sin(c.yaw);
      const pz = Math.cos(c.yaw);
      const side = hashIdx(c.id) % 2 === 0 ? 1 : -1;
      addBox(
        batches,
        "coralDark",
        c.x + px * side * (c.thick / 2 + 0.7),
        c.baseY + 0.35,
        c.z + pz * side * (c.thick / 2 + 0.7),
        c.len * 0.85,
        0.7,
        c.thick + 1.3,
        -c.yaw + (hashIdx(c.id) % 5) * 0.03,
      );
    }
  }
  // Gate dressing: jambs, lintel stub, threshold slab.
  for (const g of gates) {
    const L = Math.hypot(g.dirX, g.dirZ);
    const ux = g.dirX / L;
    const uz = g.dirZ / L;
    const yaw = Math.atan2(uz, ux);
    const thick = CIRCUIT_THICK[g.circuit];
    for (const j of GATE_JAMBS.filter((jj) => jj.gateId === g.id)) {
      const gy = groundHeight(j.x, j.z);
      addBox(
        batches,
        "trim",
        j.x,
        gy + g.jambHeight / 2 - 0.4,
        j.z,
        thick + 0.5,
        g.jambHeight + 0.8,
        thick + 0.5,
        -j.yaw,
      );
    }
    const gy = groundHeight(g.x, g.z);
    // Lintel: partial span across the opening top (ruined arch springing).
    addBox(
      batches,
      "trim",
      g.x,
      gy + g.jambHeight + 0.55,
      g.z,
      g.width + thick + 1.6,
      1.1,
      thick + 0.35,
      -yaw,
    );
    // Threshold slab.
    addBox(
      batches,
      "padStone",
      g.x,
      gy + 0.09,
      g.z,
      g.width + 1.6,
      0.18,
      thick + 1.4,
      -yaw,
    );
  }
  return mergeBatches(batches);
}

const BUILT_PADS = new Set(["gedi-pad-great-mosque", "gedi-pad-palace", ...P4_BUILT_PADS, ...P5_BUILT_PADS]);
const BUILT_SUNKEN = new Set(["gedi-sunken-palace", "gedi-sunken-scissors"]);

/** Reserved footprint pads: stone slab + corner markers + sunken-court kerbs. */
export function buildPadGeometries(): Partial<Record<Finish, THREE.BufferGeometry>> {
  const batches: Batch = new Map();
  for (const p of PADS) {
    if (BUILT_PADS.has(p.id)) continue;
    const gy = groundHeight(p.x, p.z);
    addBox(batches, "padStone", p.x, gy + 0.02, p.z, p.width, 0.22, p.depth, 0);
    const cx = p.width / 2 - 0.4;
    const cz = p.depth / 2 - 0.4;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      addBox(
        batches,
        "padStone",
        p.x + sx * cx,
        gy + 0.3,
        p.z + sz * cz,
        0.55,
        0.6,
        0.55,
        sx * sz * 0.2,
      );
    }
  }
  for (const c of SUNKEN_COURTS) {
    if (BUILT_SUNKEN.has(c.id)) continue;
    const hw = c.width / 2;
    const hd = c.depth / 2;
    const edges: [number, number, number, number][] = [
      [c.x, c.z - hd, c.width, 0.5],
      [c.x, c.z + hd, c.width, 0.5],
      [c.x - hw, c.z, 0.5, c.depth],
      [c.x + hw, c.z, 0.5, c.depth],
    ];
    for (const [ex, ez, w, d] of edges) {
      const gy = groundHeight(ex, ez);
      addBox(batches, "padStone", ex, gy + 0.12, ez, w, 0.75, d, 0);
    }
  }
  return mergeBatches(batches);
}

/** Modern NE entrance: two timber posts, crossbar, interpretation sign. */
export function buildEntranceGeometries(): Partial<Record<Finish, THREE.BufferGeometry>> {
  const batches: Batch = new Map();
  const [a, b] = ENTRANCE_POSTS;
  for (const p of ENTRANCE_POSTS) {
    const gy = groundHeight(p.x, p.z);
    addBox(batches, "timber", p.x, gy + 1.3, p.z, 0.32, 2.6, 0.32, -p.yaw);
  }
  const mx = (a.x + b.x) / 2;
  const mz = (a.z + b.z) / 2;
  const mgy = groundHeight(mx, mz);
  const span = Math.hypot(b.x - a.x, b.z - a.z);
  const yaw = Math.atan2(b.z - a.z, b.x - a.x);
  addBox(batches, "timber", mx, mgy + 2.45, mz, span + 0.7, 0.24, 0.24, -yaw);
  // Sign board beside the path.
  const sx = a.x - 2.2;
  const sz = a.z + 2.6;
  const sgy = groundHeight(sx, sz);
  addBox(batches, "timber", sx, sgy + 0.75, sz, 0.14, 1.5, 0.14, -yaw);
  addBox(batches, "signFace", sx, sgy + 1.35, sz, 1.7, 0.85, 0.08, -yaw + 0.5);
  return mergeBatches(batches);
}

/** All P2 structure geometry (legacy all-at-once path). */
export function buildAllStructureGeometries(): Partial<
  Record<Finish, THREE.BufferGeometry>
> {
  const outer = buildWallGeometries(
    WALL_CHUNKS.filter((c) => c.circuit === "outer"),
    GATES.filter((g) => g.circuit === "outer"),
  );
  const inner = buildWallGeometries(
    WALL_CHUNKS.filter((c) => c.circuit === "inner"),
    GATES.filter((g) => g.circuit === "inner"),
  );
  const pads = buildPadGeometries();
  const entrance = buildEntranceGeometries();
  const palace = buildComplexGeometries("palace", groundHeight);
  const greatMosque = buildComplexGeometries("great-mosque", groundHeight);
  const p4 = P4_SECTIONS.map((s) => buildP4SectionGeometries(s.key, groundHeight));
  const p5 = P5_SECTIONS.map((s) => buildP5SectionGeometries(s.key, groundHeight));
  const p5a = P5A_SECTIONS.map((s) => buildP5ASectionGeometries(s.key, groundHeight));
  const merged: Partial<Record<Finish, THREE.BufferGeometry[]>> = {};
  for (const src of [outer, inner, pads, entrance, palace, greatMosque, ...p4, ...p5, ...p5a]) {
    for (const [k, v] of Object.entries(src) as [Finish, THREE.BufferGeometry][]) {
      (merged[k] ??= []).push(v);
    }
  }
  const out: Partial<Record<Finish, THREE.BufferGeometry>> = {};
  for (const [k, gs] of Object.entries(merged) as [Finish, THREE.BufferGeometry[]][]) {
    if (gs.length === 1) {
      out[k] = gs[0];
    } else {
      out[k] = mergeGeometries(gs)!;
      out[k]!.computeBoundingSphere();
      for (const g of gs) g.dispose();
    }
  }
  return out;
}

function createCoralMasonryMaps() {
  if (typeof document === "undefined") return { map: null, bump: null };
  const size = 256;
  const colorCanvas = document.createElement("canvas");
  const bumpCanvas = document.createElement("canvas");
  colorCanvas.width = colorCanvas.height = size;
  bumpCanvas.width = bumpCanvas.height = size;
  const cctx = colorCanvas.getContext("2d")!;
  const bctx = bumpCanvas.getContext("2d")!;

  // Pale lime-mortar base
  cctx.fillStyle = "#d9d0be";
  cctx.fillRect(0, 0, size, size);
  bctx.fillStyle = "#525252";
  bctx.fillRect(0, 0, size, size);

  let seed = 707;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Irregular coursed coral-rag blocks with mortar joints
  let y = 0;
  while (y < size) {
    const rowH = 16 + Math.floor(rand() * 14);
    let x = -Math.floor(rand() * 14);
    while (x < size) {
      const bw = 22 + Math.floor(rand() * 28);
      const tone = 188 + Math.floor((rand() - 0.5) * 46);
      const warm = Math.floor(rand() * 10);
      cctx.fillStyle = `rgb(${tone + warm},${tone - 6},${tone - 22})`;
      cctx.fillRect(x + 2, y + 2, bw - 3, rowH - 3);
      const bh = 155 + Math.floor(rand() * 85);
      bctx.fillStyle = `rgb(${bh},${bh},${bh})`;
      bctx.fillRect(x + 2, y + 2, bw - 3, rowH - 3);
      // Pitted coral pores inside each block
      for (let p = 0; p < 10; p++) {
        const px = x + 4 + rand() * Math.max(4, bw - 8);
        const py = y + 4 + rand() * Math.max(4, rowH - 8);
        const pr = 1 + rand() * 2.2;
        cctx.fillStyle = `rgba(90,78,60,${0.18 + rand() * 0.25})`;
        cctx.fillRect(px, py, pr, pr);
        bctx.fillStyle = "rgba(40,40,40,0.65)";
        bctx.fillRect(px, py, pr, pr);
      }
      x += bw;
    }
    y += rowH;
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  const bump = new THREE.CanvasTexture(bumpCanvas);
  for (const t of [map, bump]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
  }
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, bump };
}

const MASONRY_FINISHES = new Set<Finish>([
  "coralOuter",
  "coralOuterAlt",
  "coralInner",
  "coralDark",
  "trim",
  "padStone",
]);

export function StructureMeshes({
  geometries,
}: {
  geometries: Partial<Record<Finish, THREE.BufferGeometry>>;
}) {
  const maps = useMemo(createCoralMasonryMaps, []);
  useEffect(() => {
    return () => {
      maps.map?.dispose();
      maps.bump?.dispose();
    };
  }, [maps]);

  return (
    <>
      {(Object.entries(geometries) as [Finish, THREE.BufferGeometry][]).map(
        ([finish, geometry]) => {
          const textured = MASONRY_FINISHES.has(finish);
          return (
            <mesh key={finish} geometry={geometry} castShadow receiveShadow>
              <meshStandardMaterial
                color={PALETTE[finish]}
                map={textured ? maps.map : null}
                bumpMap={textured ? maps.bump : null}
                bumpScale={finish === "trim" ? 0.025 : textured ? 0.045 : 0}
                roughness={ROUGHNESS[finish]}
                metalness={finish === "porcelainInset" ? 0.08 : 0}
              />
            </mesh>
          );
        },
      )}
    </>
  );
}

export default function GediBlockout() {
  const geometries = useMemo(buildAllStructureGeometries, []);
  useEffect(() => {
    return () => {
      for (const g of Object.values(geometries)) g?.dispose();
    };
  }, [geometries]);
  return (
    <group name="gedi-static-structures">
      <StructureMeshes geometries={geometries} />
    </group>
  );
}
