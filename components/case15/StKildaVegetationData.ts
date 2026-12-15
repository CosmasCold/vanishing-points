/**
 * St Kilda coarse Atlantic grassland: wind-combed tufts and low scrub in
 * 300 m streamed cells. Deliberately no trees — Hirta is treeless.
 */

import * as THREE from "three";
import { VILLAGE_PADS, groundHeight, pathDistance } from "./stKildaLayout";

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export interface StKildaVegetationData {
  scrub: THREE.BufferGeometry;
  tuft: THREE.BufferGeometry;
  chunks: Array<[string, { scrub: THREE.Matrix4[]; tufts: THREE.Matrix4[] }]>;
}

let cached: StKildaVegetationData | null = null;

function padNear(x: number, z: number): boolean {
  for (const p of VILLAGE_PADS) {
    if (
      Math.abs(x - p.x) < p.w / 2 + 2.5 &&
      Math.abs(z - p.z) < p.d / 2 + 2.5
    ) {
      return true;
    }
  }
  return false;
}

export function stKildaVegetationData(): StKildaVegetationData {
  if (cached) return cached;
  const random = rng(1515);
  const chunks = new Map<string, { scrub: THREE.Matrix4[]; tufts: THREE.Matrix4[] }>();
  const o = new THREE.Object3D();

  const push = (kind: "scrub" | "tufts", x: number, z: number, scale: number) => {
    const id = `${Math.floor(x / 300)}:${Math.floor(z / 300)}`;
    if (!chunks.has(id)) chunks.set(id, { scrub: [], tufts: [] });
    o.position.set(x, groundHeight(x, z) - 0.03, z);
    o.rotation.set(0, random() * Math.PI * 2, 0);
    o.scale.set(scale * 1.2, scale * 0.55, scale * 1.2);
    o.updateMatrix();
    chunks.get(id)![kind].push(o.matrix.clone());
  };

  for (let i = 0; i < 14000; i++) {
    const x = -1250 + random() * 2200;
    const z = -1200 + random() * 1850;
    const h = groundHeight(x, z);
    if (h < 1.2 || h > 165) continue;
    if (pathDistance(x, z) < 2.6 || padNear(x, z)) continue;
    if (Math.abs(z) < 4 && x > -160 && x < 185) continue; // village street
    const e = 2.5;
    const slope = Math.hypot(
      (groundHeight(x + e, z) - groundHeight(x - e, z)) / (2 * e),
      (groundHeight(x, z + e) - groundHeight(x, z - e)) / (2 * e),
    );
    if (slope > 0.7) continue;

    const r = random();
    if (r < 0.07) push("scrub", x, z, 0.5 + random() * 0.55);
    else if (r < 0.42) push("tufts", x, z, 0.45 + random() * 0.6);
  }

  const scrub = new THREE.IcosahedronGeometry(0.6, 1);
  scrub.translate(0, 0.3, 0);
  const tuft = new THREE.ConeGeometry(0.3, 0.38, 5);
  tuft.translate(0, 0.17, 0);

  cached = { scrub, tuft, chunks: [...chunks.entries()] };
  return cached;
}

export function resetStKildaVegetationData(): void {
  cached = null;
}
