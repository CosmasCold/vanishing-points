"use client";

/**
 * Goli Otok (case-10) sparse Mediterranean karst macchia & wind-pruned scrub.
 * Deliberately sparse — no forest canopy, preserving Goli Otok's barren character.
 */

import * as THREE from "three";
import {
  PADS,
  coastlineX,
  groundHeight,
  roadDistance,
} from "./goliOtokLayout";

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export interface GoliVegetationData {
  scrub: THREE.BufferGeometry;
  tuft: THREE.BufferGeometry;
  chunks: Array<[string, { scrub: THREE.Matrix4[]; tufts: THREE.Matrix4[] }]>;
}

let cached: GoliVegetationData | null = null;

function padNear(x: number, z: number): boolean {
  for (const p of PADS) {
    if (
      Math.abs(x - p.x) < p.width / 2 + 2 &&
      Math.abs(z - p.z) < p.depth / 2 + 2
    ) {
      return true;
    }
  }
  return false;
}

export function goliVegetationData(): GoliVegetationData {
  if (cached) return cached;
  const random = rng(1010);
  const chunks = new Map<string, { scrub: THREE.Matrix4[]; tufts: THREE.Matrix4[] }>();
  const o = new THREE.Object3D();

  const push = (kind: "scrub" | "tufts", x: number, z: number, scale: number) => {
    const id = `${Math.floor(x / 300)}:${Math.floor(z / 300)}`;
    if (!chunks.has(id)) chunks.set(id, { scrub: [], tufts: [] });
    o.position.set(x, groundHeight(x, z) - 0.03, z);
    o.rotation.set(0, random() * Math.PI * 2, 0);
    o.scale.set(scale * 1.15, scale * 0.6, scale * 1.15);
    o.updateMatrix();
    chunks.get(id)![kind].push(o.matrix.clone());
  };

  for (let i = 0; i < 6500; i++) {
    const x = -80 + random() * 820;
    const z = -340 + random() * 680;
    const inland = x - coastlineX(z);
    if (inland < 8) continue;
    if (roadDistance(x, z) < 3.5 || padNear(x, z)) continue;
    const h = groundHeight(x, z);
    if (h < 2 || h > 58) continue;
    // Keep quarry scars barren
    if (Math.hypot(x - 415, z + 60) < 42 || Math.hypot(x - 525, z + 135) < 38) continue;

    const r = random();
    if (r < 0.09) push("scrub", x, z, 0.55 + random() * 0.5);
    else if (r < 0.35) push("tufts", x, z, 0.5 + random() * 0.55);
  }

  const scrub = new THREE.IcosahedronGeometry(0.65, 1);
  scrub.translate(0, 0.32, 0);
  const tuft = new THREE.ConeGeometry(0.28, 0.35, 5);
  tuft.translate(0, 0.16, 0);

  cached = { scrub, tuft, chunks: [...chunks.entries()] };
  return cached;
}

export function resetGoliVegetationData(): void {
  cached = null;
}
