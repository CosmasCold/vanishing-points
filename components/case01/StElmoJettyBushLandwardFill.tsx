"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { stElmoTerrainHeight } from "./StElmoTerrainMath";

const BUSH_PATH = "/objects/case01/foliage_bush.glb";

interface BushSource {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
}

interface BushPlacement {
  x: number;
  z: number;
  scale: number;
  yaw: number;
}

function seededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function jettyLipZ(x: number) {
  return (
    15.15 +
    0.22 * Math.sin(x * 0.052) +
    0.10 * Math.sin(x * 0.137 + 0.8)
  );
}

function isClear(x: number, z: number) {
  // Keep the investigator's sightline and the lighthouse working apron open.
  if (Math.hypot(x - 13.1564, z - 9.99) < 6.4) return false;
  // Keep a little breathing room around the keeper-house approach.
  if (x > -12 && x < 7 && z > 6.0 && z < 9.2) return false;
  return true;
}

function makePlacements() {
  const random = seededRandom(0x71a9d4c3);
  const placements: BushPlacement[] = [];

  // LANDWARD side of the jetty only. The shoreline system owns z ~= 15.15
  // and the rocky apron extends seaward from there. These bushes fill the
  // foreground immediately in front of the rocks without ever crossing onto
  // the ocean-facing side.
  const rows = [
    { zOffset: -0.55, spread: 0.85, spacing: 1.95, min: 0.22, max: 0.38 },
    { zOffset: -2.15, spread: 1.15, spacing: 2.25, min: 0.20, max: 0.34 },
    { zOffset: -3.65, spread: 1.35, spacing: 2.75, min: 0.18, max: 0.31 },
  ];

  for (const row of rows) {
    let index = 0;
    for (let x = -66; x <= 84; x += row.spacing, index += 1) {
      const px = x + (random() - 0.5) * 1.35 + (index % 2 === 0 ? -0.18 : 0.18);
      const lip = jettyLipZ(px);
      const pz = lip + row.zOffset + (random() - 0.5) * row.spread;

      // Absolute guard: never place on the seaward side of the authored lip.
      if (pz > lip - 0.10) continue;
      if (!isClear(px, pz)) continue;

      // Organic gaps keep this reading as naturally accumulated scrub, not a hedge.
      if (random() < (row.zOffset > -1 ? 0.15 : row.zOffset > -3 ? 0.10 : 0.18)) continue;

      placements.push({
        x: px,
        z: pz,
        scale: THREE.MathUtils.lerp(row.min, row.max, random()),
        yaw: random() * Math.PI * 2,
      });
    }
  }

  // Small irregular pockets widen the coverage without creating a continuous wall.
  const pockets = [
    [-57, 13.0], [-46, 11.9], [-34, 13.3],
    [-23, 12.1], [28, 12.4], [39, 13.2],
    [54, 11.8], [68, 13.0], [79, 11.7],
  ] as const;

  for (const [x0, z0] of pockets) {
    const count = 2 + Math.floor(random() * 2);
    for (let i = 0; i < count; i += 1) {
      const x = x0 + (random() - 0.5) * 5.0;
      const z = z0 + (random() - 0.5) * 2.4;
      const lip = jettyLipZ(x);
      if (z >= lip - 0.12 || !isClear(x, z)) continue;
      placements.push({
        x,
        z,
        scale: THREE.MathUtils.lerp(0.17, 0.30, random()),
        yaw: random() * Math.PI * 2,
      });
    }
  }

  return placements;
}

function cloneSources(scene: THREE.Object3D): BushSource[] {
  scene.updateMatrixWorld(true);
  const sources: BushSource[] = [];

  scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || !object.geometry || !object.material) return;

    const sourceMaterial = Array.isArray(object.material)
      ? object.material[0]
      : object.material;

    const geometry = object.geometry.clone();
    geometry.applyMatrix4(object.matrixWorld);
    geometry.computeBoundingSphere();

    const material = sourceMaterial.clone();
    if (material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshPhysicalMaterial) {
      // Preserve the authored foliage material. Only set alpha/depth behavior
      // required for stable instancing in the wet nighttime environment.
      material.transparent = false;
      material.alphaTest = Math.max(material.alphaTest, 0.35);
      material.depthWrite = true;
      material.depthTest = true;
      material.side = THREE.DoubleSide;
    }
    material.needsUpdate = true;

    sources.push({ geometry, material });
  });

  return sources;
}

export default function StElmoJettyBushLandwardFill() {
  const { scene } = useGLTF(BUSH_PATH);

  const meshes = useMemo(() => {
    const sources = cloneSources(scene);
    const placements = makePlacements();
    const result: THREE.InstancedMesh[] = [];

    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const axis = new THREE.Vector3(0, 1, 0);

    for (const source of sources) {
      const inst = new THREE.InstancedMesh(source.geometry, source.material, placements.length);
      inst.name = "st-elmo-jetty-bush-landward-fill";
      inst.castShadow = false;
      inst.receiveShadow = false;
      inst.frustumCulled = false;
      inst.userData.stElmoJettyBushRecovery = true;
      inst.userData.stElmoJettyBushLandward = true;
      inst.instanceMatrix.setUsage(THREE.StaticDrawUsage);

      for (let i = 0; i < placements.length; i += 1) {
        const p = placements[i];
        const terrainY = stElmoTerrainHeight(p.x, p.z);
        position.set(p.x, terrainY - 0.07, p.z);
        quaternion.setFromAxisAngle(axis, p.yaw);
        scale.set(p.scale, p.scale * THREE.MathUtils.lerp(0.94, 1.08, (i % 17) / 16), p.scale);
        matrix.compose(position, quaternion, scale);
        inst.setMatrixAt(i, matrix);
      }

      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      result.push(inst);
    }

    return result;
  }, [scene]);

  return (
    <group name="st-elmo-jetty-bush-landward-fill">
      {meshes.map((mesh, index) => (
        <primitive key={`${mesh.name}-${index}`} object={mesh} dispose={null} />
      ))}
    </group>
  );
}

useGLTF.preload(BUSH_PATH);
