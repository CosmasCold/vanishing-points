"use client";

import { Clone, useGLTF } from "@react-three/drei";
import { useMemo } from "react";
import * as THREE from "three";
import { stElmoTerrainHeight } from "./StElmoLocationTerrain";

const MOSS_PATH = "/objects/case01/moss_01/moss_01_1k.gltf";

const MOSS_COUNT = 320;
const MOSS_MIN_SCALE = 4.0;
const MOSS_MAX_SCALE = 8.0;

const CLEARING_ZONES = [
  { x: 0, z: -18, rx: 10.5, rz: 7.5 },
  { x: 0, z: -1, rx: 9.5, rz: 8.0 },
  { x: 0, z: 10.5, rx: 8.0, rz: 8.0 },
];

const SEED = 19420314;

function seededRandom(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function inClearing(x: number, z: number) {
  return CLEARING_ZONES.some((zone) => {
    const dx = (x - zone.x) / zone.rx;
    const dz = (z - zone.z) / zone.rz;
    return dx * dx + dz * dz < 1;
  });
}

function densityWeight(x: number, z: number) {
  const interior = 1 - Math.min(
    1,
    Math.max(Math.abs(x) / 63, Math.max(0, (-z - 136) / 25)),
  );

  const variation =
    0.72 +
    0.18 * Math.sin(x * 0.17 + z * 0.11) +
    0.12 * Math.sin(x * 0.047 - z * 0.21);

  return Math.max(0.2, Math.min(1, interior * 0.7 + variation * 0.3));
}

function buildMossPlacements() {
  const random = seededRandom(SEED);
  const placements: {
    position: [number, number, number];
    rotation: number;
    scale: number;
  }[] = [];

  const cellSize = 5.2;
  const minX = -58;
  const maxX = 58;
  const minZ = -134;
  const maxZ = 16;

  for (let z0 = minZ; z0 <= maxZ && placements.length < MOSS_COUNT; z0 += cellSize) {
    for (let x0 = minX; x0 <= maxX && placements.length < MOSS_COUNT; x0 += cellSize) {
      const x = x0 + (random() - 0.5) * cellSize * 0.9;
      const z = z0 + (random() - 0.5) * cellSize * 0.9;

      if (Math.abs(x) > 59.5 || z < -136 || z > 18) continue;
      if (inClearing(x, z)) continue;

      if (random() > densityWeight(x, z) * 0.92) continue;

      const y = stElmoTerrainHeight(x, z) + 0.018;

      placements.push({
        position: [x, y, z],
        rotation: random() * Math.PI * 2,
        scale: THREE.MathUtils.lerp(
          MOSS_MIN_SCALE,
          MOSS_MAX_SCALE,
          Math.pow(random(), 0.78),
        ),
      });
    }
  }

  return placements;
}

export default function StElmoMoss01() {
  const { scene } = useGLTF(MOSS_PATH);
  const placements = useMemo(() => buildMossPlacements(), []);

  return (
    <group name="st-elmo-moss-01">
      {placements.map((item, index) => (
        <Clone
          key={`moss-${index}`}
          object={scene}
          position={item.position}
          rotation={[0, item.rotation, 0]}
          scale={item.scale}
        />
      ))}
    </group>
  );
}

// [OPTIMIZATION: On-demand load] 
