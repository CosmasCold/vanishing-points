"use client";

import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGlobalWind } from "@/hooks/useGlobalWind";
import { clusterMayCastShadowIntoView } from "./voronShadowCulling";
import {
  FLORA_MODELS,
  FloraInstancedMesh,
  FloraTransformEntry,
  makeMatrixAttribute,
  makeTintAttribute,
  preloadBorovskoFlora,
} from "@/components/shared/FloraInstancedSystem";
import {
  VORON_ARRAY_FENCE,
  VORON_ARRAY_FOUNDATIONS,
  VORON_ARRAYS,
  VORON_BUILDINGS,
  VORON_FENCE_LINES,
  VORON_GALLERY,
  VORON_LAMP_POSITION,
  VORON_ROADS,
  VORON_SERVICE_GATE,
  VORON_SUBSTATION,
  rectX0,
  rectX1,
  rectZ0,
  rectZ1,
  voronTerrainHeight,
} from "./voronLayout";

preloadBorovskoFlora();

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const inRect = (x: number, z: number, x0: number, z0: number, x1: number, z1: number, pad = 0) =>
  x >= x0 - pad && x <= x1 + pad && z >= z0 - pad && z <= z1 + pad;

function distToSegment(x: number, z: number, fx0: number, fz0: number, fx1: number, fz1: number) {
  const dx = fx1 - fx0;
  const dz = fz1 - fz0;
  const l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((x - fx0) * dx + (z - fz0) * dz) / l2));
  return Math.hypot(x - (fx0 + t * dx), z - (fz0 + t * dz));
}

const PROTECTED_POINTS: readonly [number, number, number][] = [
  [VORON_LAMP_POSITION[0], VORON_LAMP_POSITION[2], 3.8], // Victorian return lamp
  [13.2, 214, 3.0], // Checkpoint duty register
  [-6.5, -88, 3.0], // Receiver R-1 anchor
  [80, -80, 3.0],   // Command K-1 anchor
  [50, -86, 3.0],
  [-92, 110, 3.0],  // Barracks/Admin anchor
  [-160, 60, 3.0],
  [-90, 50, 3.0],
  [0, 238, 6.0],    // Player spawn
  [(VORON_SERVICE_GATE.x0 + VORON_SERVICE_GATE.x1) / 2, VORON_SERVICE_GATE.z, 7.5], // Open service gate
];

/**
 * Checks whether (x, z) is clear of roads, aprons, buildings, radar foundations,
 * fences, and investigation anchors for a given vegetation class.
 */
export function voronVegetationCleared(
  x: number,
  z: number,
  kind: "tree" | "shrub" | "grass",
): boolean {
  const roadPad = kind === "tree" ? 2.6 : kind === "shrub" ? 1.1 : 0.75;
  const buildingPad = kind === "tree" ? 3.8 : kind === "shrub" ? 2.35 : 2.15;
  const fencePad = kind === "tree" ? 2.4 : kind === "shrub" ? 1.15 : 0.55;

  // Forest approach road ribbon (z > 250)
  if (z >= 248) {
    const roadHalf = 4 - 0.8 * Math.min(1, Math.max(0, (z - 250) / 240));
    if (Math.abs(x) < roadHalf + roadPad) return true;
  }

  for (const r of VORON_ROADS) {
    if (r.id === "forest-approach") continue;
    if (inRect(x, z, r.x - r.w / 2, r.z - r.d / 2, r.x + r.w / 2, r.z + r.d / 2, roadPad)) return true;
  }

  for (const b of VORON_BUILDINGS) {
    if (inRect(x, z, rectX0(b.rect), rectZ0(b.rect), rectX1(b.rect), rectZ1(b.rect), buildingPad)) return true;
  }

  // Radar mast foundations
  for (const f of VORON_ARRAY_FOUNDATIONS) {
    if (inRect(x, z, f.x - f.w / 2, f.z - f.d / 2, f.x + f.w / 2, f.z + f.d / 2, kind === "tree" ? 2.8 : 1.1)) {
      return true;
    }
  }

  // Elevated inspection gallery & stair
  if (inRect(x, z, rectX0(VORON_GALLERY.rect), rectZ0(VORON_GALLERY.rect), rectX1(VORON_GALLERY.rect), rectZ1(VORON_GALLERY.rect), 2.5)) {
    return true;
  }
  if (inRect(x, z, rectX0(VORON_GALLERY.stair), rectZ0(VORON_GALLERY.stair), rectX1(VORON_GALLERY.stair), rectZ1(VORON_GALLERY.stair), 2.0)) {
    return true;
  }

  // Radar curtain corridors: keep tall trees out of the antenna sightlines and feeder zone,
  // while permitting low undergrowth/grass outside the immediate mast service strips.
  if (kind === "tree") {
    for (const a of VORON_ARRAYS) {
      if (inRect(x, z, a.x0 - 6, a.z - 12, a.x1 + 6, a.z + 44, 2)) return true;
    }
    if (inRect(x, z, -184, -188, 274, -130, 2)) return true;
  } else {
    for (const a of VORON_ARRAYS) {
      if (inRect(x, z, a.x0 - 2, a.z - 5, a.x1 + 2, a.z + 10, 0.5)) return true;
    }
  }

  // Parade ground, checkpoint approach, and active service yards
  if (kind === "tree") {
    if (inRect(x, z, -108, 80, -24, 98, 2)) return true;
    if (inRect(x, z, -30, 212, 34, 250, 2)) return true;
    if (inRect(x, z, 34, -44, 104, -8, 2)) return true;
    if (inRect(x, z, 100, -72, 196, 42, 2)) return true;
    // Substation switchyard & 110 kV incoming transmission corridor
    if (inRect(x, z, rectX0(VORON_SUBSTATION.yard), rectZ0(VORON_SUBSTATION.yard), rectX1(VORON_SUBSTATION.yard), rectZ1(VORON_SUBSTATION.yard), 2)) return true;
    if (inRect(x, z, VORON_SUBSTATION.transmissionLine.gantryX, VORON_SUBSTATION.transmissionLine.z - 6.5, 275, VORON_SUBSTATION.transmissionLine.z + 6.5, 1.5)) return true;
  }

  // Fence lines & array reservation fence
  for (const f of VORON_FENCE_LINES) {
    if (distToSegment(x, z, f.x0, f.z0, f.x1, f.z1) < fencePad) return true;
  }
  const af = VORON_ARRAY_FENCE;
  for (const [x0, z0, x1, z1] of [
    [af.x0, af.z0, af.x1, af.z0],
    [af.x0, af.z1, af.x1, af.z1],
    [af.x0, af.z0, af.x0, af.z1],
    [af.x1, af.z0, af.x1, af.z1],
  ] as const) {
    if (distToSegment(x, z, x0, z0, x1, z1) < fencePad) return true;
  }

  for (const [px, pz, r] of PROTECTED_POINTS) {
    if (Math.hypot(x - px, z - pz) < r) return true;
  }

  return false;
}

/** Legacy export kept for compatibility if referenced elsewhere. */
export function voronCleared(x: number, z: number, pad = 3): boolean {
  return voronVegetationCleared(x, z, pad > 1 ? "tree" : "shrub");
}

function getLodTier(x: number, z: number): "near" | "mid" | "far" {
  // High-detail near player approach, compound spine, technical corridor, and service road
  if (Math.abs(x) < 36 && z > -135 && z < 285) return "near";
  if (z > -62 && z < -8 && x > -125 && x < 145) return "near";
  if (Math.abs(x - (-60)) < 26 && z > -170 && z < -25) return "near";
  if (x > -185 && x < -10 && z > 40 && z < 140) return "near";
  // Mid-detail across the compound & immediate surrounding forest
  if (x > -275 && x < 330 && z > -235 && z < 340) return "mid";
  return "far";
}

function makeVoronVegetation() {
  const rnd = mulberry32(0x5eed14);
  const upVec = new THREE.Vector3(0, 1, 0);

  const bushNear: FloraTransformEntry[] = [];
  const bushMid: FloraTransformEntry[] = [];
  const bushFar: FloraTransformEntry[] = [];

  const grassNear: FloraTransformEntry[] = [];
  const grassMid: FloraTransformEntry[] = [];
  const grassFar: FloraTransformEntry[] = [];

  // 1. Shrubs & Undergrowth: margins, damp depressions, drainage ditches, and building thickets
  let shrubCount = 0;
  let attempts = 0;
  while (shrubCount < 1650 && attempts < 24000) {
    attempts++;
    const x = -280 + rnd() * 580;
    const z = -220 + rnd() * 520;
    if (voronVegetationCleared(x, z, "shrub")) continue;

    const y = voronTerrainHeight(x, z);
    const isDamp = y < -0.22;
    const thicketNoise = Math.sin(x * 0.08 + z * 0.06) * Math.cos(x * 0.05 - z * 0.07);
    if (!isDamp && thicketNoise < -0.15 && rnd() > 0.35) continue;

    const s = (isDamp ? 0.85 : 0.65) + rnd() * 1.15;
    const rotation = new THREE.Quaternion().setFromAxisAngle(upVec, rnd() * Math.PI * 2);
    const entry: FloraTransformEntry = {
      position: new THREE.Vector3(x, y - 0.08, z),
      scale: new THREE.Vector3(s, s * (0.78 + rnd() * 0.38), s),
      rotation,
    };
    const tier = getLodTier(x, z);
    if (tier === "near") bushNear.push(entry);
    else if (tier === "mid") bushMid.push(entry);
    else bushFar.push(entry);
    shrubCount++;
  }

  // 2. Ground Grass Cover: roadside ditches, wet hollows, fence margins, and open ground
  const alignQuat = new THREE.Quaternion();
  const yawQuat = new THREE.Quaternion();
  const blendedNormal = new THREE.Vector3();
  let grassCount = 0;
  attempts = 0;
  while (grassCount < 4200 && attempts < 28000) {
    attempts++;
    const x = -260 + rnd() * 540;
    const z = -210 + rnd() * 480;
    if (voronVegetationCleared(x, z, "grass")) continue;

    const y = voronTerrainHeight(x, z);
    const eps = 0.45;
    const hL = voronTerrainHeight(x - eps, z);
    const hR = voronTerrainHeight(x + eps, z);
    const hD = voronTerrainHeight(x, z - eps);
    const hU = voronTerrainHeight(x, z + eps);
    const nx = -(hR - hL) / (2 * eps);
    const nz = -(hU - hD) / (2 * eps);
    const invLen = 1 / Math.hypot(nx, 1, nz);
    blendedNormal.set(nx * invLen, invLen, nz * invLen).lerp(upVec, 0.65).normalize();

    alignQuat.setFromUnitVectors(upVec, blendedNormal);
    yawQuat.setFromAxisAngle(upVec, rnd() * Math.PI * 2);
    const rotation = alignQuat.clone().multiply(yawQuat);

    const baseScale = 0.68 + rnd() * 0.72;
    const heightScale = baseScale * (0.6 + rnd() * 0.85);
    const entry: FloraTransformEntry = {
      position: new THREE.Vector3(x, y - 0.02, z),
      scale: new THREE.Vector3(baseScale, heightScale, baseScale),
      rotation,
    };
    const tier = getLodTier(x, z);
    if (tier === "near") grassNear.push(entry);
    else if (tier === "mid") grassMid.push(entry);
    else grassFar.push(entry);
    grassCount++;
  }

  const makeGroup = (entries: FloraTransformEntry[]) => ({
    matrices: makeMatrixAttribute(entries),
    tints: makeTintAttribute(entries),
  });

  return {
    bushNear: makeMatrixAttribute(bushNear),
    bushMid: makeMatrixAttribute(bushMid),
    bushFar: makeMatrixAttribute(bushFar),
    grassNear: makeMatrixAttribute(grassNear),
    grassMid: makeMatrixAttribute(grassMid),
    grassFar: makeMatrixAttribute(grassFar),
  };
}

function VisibleVegetationShadows({ vegetationRef }: { vegetationRef: React.RefObject<THREE.Group | null> }) {
  const casters = useRef<{ mesh: THREE.InstancedMesh; sphere: THREE.Sphere }[] | null>(null);
  const frustum = useMemo(() => new THREE.Frustum(), []);
  const projectionView = useMemo(() => new THREE.Matrix4(), []);
  const cameraPosition = useMemo(() => new THREE.Vector3(), []);
  const cameraRotation = useMemo(() => new THREE.Quaternion(), []);

  useFrame(({ camera }) => {
    const group = vegetationRef.current;
    if (!group) return;
    if (!casters.current) {
      group.updateWorldMatrix(true, true);
      const entries: { mesh: THREE.InstancedMesh; sphere: THREE.Sphere }[] = [];
      group.traverse((object) => {
        const mesh = object as THREE.InstancedMesh;
        if (!mesh.isInstancedMesh || !mesh.castShadow) return;
        if (!mesh.boundingSphere) mesh.computeBoundingSphere();
        if (!mesh.boundingSphere) return;
        entries.push({ mesh, sphere: mesh.boundingSphere.clone().applyMatrix4(mesh.matrixWorld) });
      });
      if (!entries.length) return;
      casters.current = entries;
    }

    if (cameraPosition.equals(camera.position) && cameraRotation.equals(camera.quaternion)) return;
    cameraPosition.copy(camera.position);
    cameraRotation.copy(camera.quaternion);
    camera.updateMatrixWorld();
    projectionView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projectionView);
    for (const { mesh, sphere } of casters.current) {
      mesh.castShadow = clusterMayCastShadowIntoView(frustum, sphere);
    }
  });

  return null;
}

export default function VoronVegetation() {
  useGlobalWind();
  const vegetation = useMemo(makeVoronVegetation, []);
  const vegetationRef = useRef<THREE.Group>(null);
  const query = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
  // The 128 m mid-tier diagnostic saved draws but had no repeatable frame-time
  // gain and submitted more geometry at some entrances. Gameplay keeps 96 m.
  const midChunkSize = query?.get("voronPerf") === "1" && query.get("floraMidCell") === "128" ? 128 : 96;

  return (
    <group ref={vegetationRef} name="voron-forest-vegetation">
      <VisibleVegetationShadows vegetationRef={vegetationRef} />
      {vegetation.bushNear.count > 0 && (
        <FloraInstancedMesh
          gltfPath={FLORA_MODELS.bush.high}
          matrices={vegetation.bushNear}
          chunkSize={60}
          castShadow
          receiveShadow
        />
      )}
      {vegetation.bushMid.count > 0 && (
        <FloraInstancedMesh
          gltfPath={FLORA_MODELS.bush.mid}
          matrices={vegetation.bushMid}
          chunkSize={midChunkSize}
          windCellSize={96}
          receiveShadow
        />
      )}
      {vegetation.bushFar.count > 0 && (
        <FloraInstancedMesh
          gltfPath={FLORA_MODELS.bush.far}
          matrices={vegetation.bushFar}
          chunkSize={160}
        />
      )}

      {vegetation.grassNear.count > 0 && (
        <FloraInstancedMesh
          gltfPath={FLORA_MODELS.furGrass.high}
          matrices={vegetation.grassNear}
          chunkSize={60}
          receiveShadow
        />
      )}
      {vegetation.grassMid.count > 0 && (
        <FloraInstancedMesh
          gltfPath={FLORA_MODELS.furGrass.mid}
          matrices={vegetation.grassMid}
          chunkSize={midChunkSize}
          windCellSize={96}
          receiveShadow
        />
      )}
      {vegetation.grassFar.count > 0 && (
        <FloraInstancedMesh
          gltfPath={FLORA_MODELS.furGrass.far}
          matrices={vegetation.grassFar}
          chunkSize={160}
        />
      )}
    </group>
  );
}
