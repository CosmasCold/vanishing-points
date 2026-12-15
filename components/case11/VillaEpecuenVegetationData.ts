"use client";

/**
 * Villa Epecuén (case-11) vegetation: the dead eucalyptus stands of the
 * former campings, dry pampa grass tufts and sparse salt-margin scrub.
 *
 * The lake killed the planted trees; what remains are bleached trunks. No
 * living canopy is placed in the town or on the salt flat.
 */

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  insideBuilding,
  groundHeight,
  streetDistance,
} from "./villaEpecuenLayout";

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export interface VillaVegetationData {
  trunk: THREE.BufferGeometry;
  tuft: THREE.BufferGeometry;
  scrub: THREE.BufferGeometry;
  chunks: Array<{
    id: string;
    trunks: THREE.Matrix4[];
    tufts: THREE.Matrix4[];
    scrub: THREE.Matrix4[];
  }>;
}

let cached: VillaVegetationData | null = null;

/** A bare, broken eucalyptus: tapered trunk plus three dead limbs. */
function trunkGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const trunk = new THREE.CylinderGeometry(0.1, 0.26, 7.4, 7, 3);
  trunk.translate(0, 3.7, 0);
  parts.push(trunk);
  const limbs: Array<[number, number, number, number]> = [
    [0.7, 5.6, 0.5, 0.9],
    [-0.6, 4.4, -0.7, 0.72],
    [0.2, 6.6, -0.4, 0.62],
  ];
  for (const [ox, y, oz, tilt] of limbs) {
    const limb = new THREE.CylinderGeometry(0.045, 0.09, 2.1, 5, 1);
    limb.translate(0, 1.05, 0);
    limb.rotateZ(tilt);
    limb.rotateY(ox * 2.4 + oz);
    limb.translate(ox * 0.4, y, oz * 0.4);
    parts.push(limb);
  }
  const merged = mergeGeometries(parts)!;
  merged.computeVertexNormals();
  for (const p of parts) p.dispose();
  return merged;
}

export function villaVegetationData(): VillaVegetationData {
  if (cached) return cached;
  const random = rng(1111);
  const o = new THREE.Object3D();
  const chunks = new Map<
    string,
    { trunks: THREE.Matrix4[]; tufts: THREE.Matrix4[]; scrub: THREE.Matrix4[] }
  >();

  const chunkFor = (x: number, z: number) => {
    const id = `${Math.floor(x / 300)}:${Math.floor(z / 300)}`;
    let chunk = chunks.get(id);
    if (!chunk) {
      chunk = { trunks: [], tufts: [], scrub: [] };
      chunks.set(id, chunk);
    }
    return chunk;
  };

  const push = (
    kind: "trunks" | "tufts" | "scrub",
    x: number,
    z: number,
    scale: number,
    lean: number,
  ) => {
    o.position.set(x, groundHeight(x, z) - 0.05, z);
    o.rotation.set(0, random() * Math.PI * 2, lean);
    o.scale.setScalar(scale);
    o.updateMatrix();
    chunkFor(x, z)[kind].push(o.matrix.clone());
  };

  // Dead eucalyptus stands: former camping grounds near the old shore
  // (north and south of the breach), plus a few scattered in the ruin field.
  for (let i = 0; i < 900; i++) {
    const x = -272 + random() * 96;
    const z = -300 + random() * 600;
    const h = groundHeight(x, z);
    if (h < 0.05 || h > 2.4) continue;
    if (insideBuilding(x, z, 2.5) || streetDistance(x, z) < 2) continue;
    const camping =
      (z > 110 && z < 320) || (z > -170 && z < -20);
    if (!camping && random() > 0.16) continue;
    const r = random();
    if (r < 0.5) push("trunks", x, z, 0.7 + random() * 0.65, (random() - 0.5) * 0.22);
    else if (r < 0.78) push("scrub", x, z, 0.5 + random() * 0.6, 0);
  }

  // Dry pampa tufts: town edges, blocks and the salt margin. No lawns.
  for (let i = 0; i < 9000; i++) {
    const x = -300 + random() * 740;
    const z = -370 + random() * 740;
    const h = groundHeight(x, z);
    if (h < 0.35) continue;
    if (insideBuilding(x, z, 1.2)) continue;
    if (streetDistance(x, z) < 1.2) continue;
    if (Math.abs(x + 150) < 11) continue; // dyke crest stays bare
    const r = random();
    if (r < 0.22) push("tufts", x, z, 0.5 + random() * 0.7, 0);
    else if (r < 0.28) push("scrub", x, z, 0.35 + random() * 0.45, 0);
  }

  const trunk = trunkGeometry();
  const tuft = new THREE.ConeGeometry(0.3, 0.42, 4);
  tuft.translate(0, 0.2, 0);
  const scrub = new THREE.IcosahedronGeometry(0.55, 0);
  scrub.translate(0, 0.26, 0);

  cached = {
    trunk,
    tuft,
    scrub,
    chunks: [...chunks.entries()].map(([id, value]) => ({ id, ...value })),
  };
  return cached;
}

export function resetVillaVegetationData(): void {
  cached = null;
}
