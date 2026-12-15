"use client";

/**
 * Gedi vegetation data — Arabuko-Sokoke coastal forest margin.
 *
 * Shared geometries built once per mount (owned by the critical "shared"
 * streaming section), deterministic seeded placement in 300 m cells:
 * - outside the outer wall: dense closing forest (extra ring pass just
 *   outside the wall forms the deliberate environmental boundary);
 * - between the walls: sparse trees, shrubby regrowth, clearings on lanes;
 * - inside the inner wall: clearing mosaic — rare grove trees, sparse
 *   shrubs, grass tufts; streets, pads and wall lines excluded.
 * No colliders (case-04 precedent): placement keeps vegetation off routes.
 */

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  GATES,
  INNER_WALL,
  OUTER_WALL,
  PADS,
  groundHeight,
  pointInWallCircuit,
  streetDistance,
  wallDistance,
} from "./gediLayout";

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function grassGeometry() {
  const p: number[] = [];
  for (let i = 0; i < 28; i++) {
    const a = i * 2.39996,
      r = 0.32 + (i % 4) * 0.11,
      h = 0.24 + (i % 5) * 0.055,
      c = Math.cos(a),
      s = Math.sin(a),
      w = 0.018;
    p.push(-s * w, 0, c * w, s * w, 0, -c * w, c * r, h, s * r);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}

/** Coastal forest tree: tall tapered trunk, broad flattened canopy tiers. */
function treeGeometries() {
  const trunkParts: THREE.BufferGeometry[] = [];
  const lower = new THREE.CylinderGeometry(0.13, 0.26, 4.4, 6);
  lower.translate(0, 2.2, 0);
  trunkParts.push(lower);
  const upper = new THREE.CylinderGeometry(0.07, 0.13, 3.4, 5);
  upper.rotateZ(0.06);
  upper.translate(0.1, 5.8, 0);
  trunkParts.push(upper);

  const leafParts: THREE.BufferGeometry[] = [];
  const tiers: readonly (readonly [number, number, number, number, number])[] = [
    // [y, radius, squashY, offsetX, offsetZ]
    [6.4, 2.9, 0.5, 0, 0],
    [7.6, 2.3, 0.55, 0.9, 0.4],
    [5.6, 2.0, 0.45, -1.3, -0.5],
    [8.6, 1.5, 0.5, -0.3, 0.8],
  ];
  for (const [y, r, sy, ox, oz] of tiers) {
    const canopy = new THREE.IcosahedronGeometry(r, 1);
    canopy.scale(1, sy, 1);
    canopy.translate(ox, y, oz);
    leafParts.push(canopy);
  }
  const result = {
    trunk: mergeGeometries(trunkParts)!,
    leaves: mergeGeometries(leafParts)!,
  };
  for (const g of [...trunkParts, ...leafParts]) g.dispose();
  return result;
}

function shrubGeometry() {
  const g = new THREE.IcosahedronGeometry(0.85, 1);
  g.scale(1.15, 0.55, 1.15);
  g.translate(0, 0.42, 0);
  return g;
}

export interface VegetationChunk {
  grass: THREE.Matrix4[];
  shrubs: THREE.Matrix4[];
  trees: THREE.Matrix4[];
}

export interface VegetationData {
  grass: THREE.BufferGeometry;
  shrub: THREE.BufferGeometry;
  tree: { trunk: THREE.BufferGeometry; leaves: THREE.BufferGeometry };
  chunks: Array<[string, VegetationChunk]>;
}

let cached: VegetationData | null = null;

function padDistance(x: number, z: number) {
  let d = Infinity;
  for (const p of PADS) {
    const dx = Math.max(Math.abs(x - p.x) - p.width / 2, 0);
    const dz = Math.max(Math.abs(z - p.z) - p.depth / 2, 0);
    if (dx === 0 && dz === 0) return -1;
    d = Math.min(d, Math.hypot(dx, dz));
  }
  return d;
}

/**
 * Builds (once) and returns the shared vegetation data. Deterministic
 * (seed 707) so streamed chunks match the legacy all-at-once build.
 */
export function vegetationData(): VegetationData {
  if (cached) return cached;
  const random = rng(707);
  const chunks = new Map<string, VegetationChunk>();
  const o = new THREE.Object3D();

  const push = (kind: "trees" | "shrubs" | "grass", x: number, z: number, scale: number) => {
    const id = `${Math.floor(x / 300)}:${Math.floor(z / 300)}`;
    if (!chunks.has(id)) chunks.set(id, { grass: [], shrubs: [], trees: [] });
    const h = groundHeight(x, z);
    o.position.set(x, h - (kind === "trees" ? 0.15 : 0.02), z);
    o.rotation.set(0, random() * Math.PI * 2, 0);
    o.scale.setScalar(scale);
    o.updateMatrix();
    chunks.get(id)![kind].push(o.matrix.clone());
  };

  const slopeOk = (x: number, z: number) =>
    Math.abs(groundHeight(x + 2, z) - groundHeight(x - 2, z)) +
      Math.abs(groundHeight(x, z + 2) - groundHeight(x, z - 2)) <
    2.8;

  // Main uniform pass over the streamed field (±1024 m tiles).
  for (let i = 0; i < 42000; i++) {
    const x = (random() - 0.5) * 2048,
      z = (random() - 0.5) * 2048;
    if (streetDistance(x, z) < 3.2) continue;
    const pd = padDistance(x, z);
    if (pd < 3) continue;
    const inOuter = pointInWallCircuit(x, z, OUTER_WALL);
    const inInner = inOuter && pointInWallCircuit(x, z, INNER_WALL);
    const wdO = wallDistance(x, z, OUTER_WALL);
    const wdI = wallDistance(x, z, INNER_WALL);
    const r = random();
    if (inInner) {
      if (wdO < 6 || wdI < 4) continue;
      if (r < 0.012) {
        if (slopeOk(x, z)) push("trees", x, z, 0.85 + random() * 0.6);
      } else if (r < 0.11) push("shrubs", x, z, 0.7 + random() * 0.9);
      else if (r < 0.55) push("grass", x, z, 0.65 + random() * 0.9);
    } else if (inOuter) {
      if (wdO < 5 || wdI < 4) continue;
      if (r < 0.05) {
        if (slopeOk(x, z)) push("trees", x, z, 0.85 + random() * 0.65);
      } else if (r < 0.33) push("shrubs", x, z, 0.7 + random() * 0.9);
      else if (r < 0.68) push("grass", x, z, 0.65 + random() * 0.9);
    } else {
      const near = Math.max(0, 1.1 - wdO / 240);
      if (wdO < 4.5) continue;
      const pTree = 0.1 + 0.72 * Math.max(0, near) * Math.max(0, near);
      if (r < pTree) {
        if (slopeOk(x, z)) push("trees", x, z, 0.85 + random() * 0.7);
      } else if (r < pTree + 0.3) push("shrubs", x, z, 0.7 + random() * 0.9);
      else if (r < pTree + 0.52) push("grass", x, z, 0.65 + random() * 0.9);
    }
  }

  // Boundary ring pass: dense forest just outside the outer wall so the
  // playable edge reads as closing Arabuko-Sokoke forest, not a void.
  for (let i = 0; i < 9000; i++) {
    const x = -320 + random() * 640,
      z = -60 + random() * 640;
    if (pointInWallCircuit(x, z, OUTER_WALL)) continue;
    const wdO = wallDistance(x, z, OUTER_WALL);
    if (wdO < 13 || wdO > 44) continue;
    if (streetDistance(x, z) < 4) continue; // keep the approach + gates clear
    if (GATES.some((g) => Math.hypot(g.x - x, g.z - z) < 11)) continue;
    if (!slopeOk(x, z)) continue;
    push("trees", x, z, 0.9 + random() * 0.65);
    if (random() < 0.5) push("shrubs", x, z, 0.75 + random() * 0.8);
  }

  // P5 restrained courtyard & extramural margin dressing:
  // sparse grass/shrubs inside open courtyard interiors and forest encroachment
  // around the First Great Mosque salient without blocking entrances or paths.
  const courtyardZones: readonly [number, number, number, number, number][] = [
    [-98, 124, 5.5, 4.0, 12], // Palace sunken court margin
    [-92, 101, 4.5, 3.2, 8],  // House of the Venetian Bead court
    [-94, 119, 4.5, 3.5, 8],  // House of the Chinese Cash court
    [-41, 138, 6.0, 4.5, 10], // House of the Long Court
    [126.5, 71, 3.2, 5.0, 9], // First Great Mosque east courtyard
  ];
  for (const [cx, cz, hw, hd, count] of courtyardZones) {
    for (let i = 0; i < count; i++) {
      const gx = cx + (random() * 2 - 1) * hw;
      const gz = cz + (random() * 2 - 1) * hd;
      if (streetDistance(gx, gz) < 2.2) continue;
      if (random() < 0.22) push("shrubs", gx, gz, 0.55 + random() * 0.45);
      else push("grass", gx, gz, 0.55 + random() * 0.65);
    }
  }
  for (let i = 0; i < 48; i++) {
    const fx = 92 + random() * 54;
    const fz = 50 + random() * 44;
    // Keep First Great Mosque footprint (101..136, 58..85) and south approach clear
    if (fx > 100 && fx < 137 && fz > 57 && fz < 87) continue;
    if (streetDistance(fx, fz) < 3.5 || !slopeOk(fx, fz)) continue;
    if (random() < 0.45) push("trees", fx, fz, 0.85 + random() * 0.55);
    else push("shrubs", fx, fz, 0.65 + random() * 0.65);
  }

  cached = {
    grass: grassGeometry(),
    shrub: shrubGeometry(),
    tree: treeGeometries(),
    chunks: [...chunks.entries()],
  };
  return cached;
}

/** Test/teardown hook. The case shell owns disposal via its shared section. */
export function resetVegetationData(): void {
  cached = null;
}
