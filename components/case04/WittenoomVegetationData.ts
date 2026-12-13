"use client";

/**
 * Wittenoom vegetation data — shared geometry and instance placement.
 *
 * Extracted from WittenoomVegetation without behaviour change. Placement uses
 * the same seeded RNG (410) and the same exclusion rules, so the streamed
 * chunks are identical to the previous all-at-once build.
 *
 * The geometries are built once per case mount and shared by every chunk
 * section; the case's critical "shared" section owns and disposes them.
 */

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { roadDistance, riverDistance, RIVER_SURFACE_Y, STRUCTURES } from "./wittenoomLayout";
import { groundHeight } from "./wittenoomTerrainMath";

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

/** Poplar form for Ani: tall thin trunk, narrow vertical canopy tiers. */
function treeGeometries() {
  const trunk: THREE.BufferGeometry[] = [],
    leaves: THREE.BufferGeometry[] = [];
  const stem = new THREE.CylinderGeometry(0.06, 0.13, 3.2, 5);
  stem.translate(0, 1.6, 0);
  trunk.push(stem);
  const tiers: readonly (readonly [number, number, number, number])[] = [
    // [height, radiusScaleXZ, stretchY, lean]
    [3.4, 0.62, 1.5, 0.1],
    [4.8, 0.5, 1.4, -0.14],
    [6.1, 0.36, 1.3, 0.06],
  ];
  for (const [h, r, sy, lean] of tiers) {
    const canopy = new THREE.IcosahedronGeometry(1, 1);
    canopy.scale(r, sy, r);
    canopy.translate(lean, h, -lean * 0.6);
    leaves.push(canopy);
  }
  const result = {
    trunk: mergeGeometries(trunk)!,
    leaves: mergeGeometries(leaves)!,
  };
  for (const g of [...trunk, ...leaves]) g.dispose();
  return result;
}

export interface VegetationChunk {
  grass: THREE.Matrix4[];
  trees: THREE.Matrix4[];
}

export interface VegetationData {
  grass: THREE.BufferGeometry;
  tree: { trunk: THREE.BufferGeometry; leaves: THREE.BufferGeometry };
  chunks: Array<[string, VegetationChunk]>;
}

let cached: VegetationData | null = null;

/**
 * Builds (once) and returns the shared vegetation data. Placement is
 * deterministic (seed 410) so streaming chunks match the original build.
 */
export function vegetationData(): VegetationData {
  if (cached) return cached;
  const random = rng(410),
    grass = grassGeometry(),
    tree = treeGeometries();
  const chunks = new Map<string, VegetationChunk>();
  const o = new THREE.Object3D();
  for (let i = 0; i < 6200; i++) {
    const x = (random() - 0.5) * 1800,
      z = (random() - 0.5) * 1800;
    if (
      roadDistance(x, z) < 3 ||
      STRUCTURES.some(
        (s) =>
          Math.abs(x - s.x) < s.width / 2 + 4 &&
          Math.abs(z - s.z) < s.depth / 2 + 4,
      )
    )
      continue;
    const h = groundHeight(x, z);
    const rDist = riverDistance(x, z);
    // Steppe rules: nothing in the river channel or on near-cliff slopes;
    // poplars cluster on gorge floors and grow denser near the Akhuryan
    // banks (moisture), sparse single trees on the plateau.
    if (rDist < 12 && h < RIVER_SURFACE_Y - 0.2) continue; // in the river channel
    if (rDist < 60 && h < RIVER_SURFACE_Y - 2) continue; // saturated bank margin
    if (h < -88 && rDist < 40) continue; // deep channel lows
    const slp =
      Math.abs(groundHeight(x + 2, z) - groundHeight(x - 2, z)) +
      Math.abs(groundHeight(x, z + 2) - groundHeight(x, z - 2));
    if (slp > 3.4) continue;
    const id = `${Math.floor(x / 300)}:${Math.floor(z / 300)}`;
    if (!chunks.has(id)) chunks.set(id, { grass: [], trees: [] });
    const c = chunks.get(id)!;
    const nearRiver = rDist < 34 && h > -86;
    const isTree =
        (nearRiver && i % 3 === 0) ||
        (h < -28 ? i % 9 === 0 : i % 220 === 0),
      scale = isTree
        ? nearRiver && rDist < 34 && h > -86
          ? 1.0 + random() * 0.45
          : 0.8 + random() * 0.5
        : 0.65 + random() * 0.95;
    o.position.set(x, h, z);
    o.rotation.set(0, random() * Math.PI * 2, 0);
    o.scale.setScalar(scale);
    o.updateMatrix();
    (isTree ? c.trees : c.grass).push(o.matrix.clone());
  }
  cached = { grass, tree, chunks: [...chunks.entries()] };
  return cached;
}

/** Test/teardown hook. The case shell owns disposal through its shared section. */
export function resetVegetationData(): void {
  cached = null;
}
