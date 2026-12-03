"use client";

import { useMemo, useEffect, useRef } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { mergeCompatibleGeometries } from "@/lib/geometry/mergeCompatibleGeometries";
import { stElmoTerrainHeight } from "./StElmoTerrainMath";

const BUSH_PATH = "/objects/case01/foliage_bush_runtime.glb";
const CHUNK_SIZE = 32;
const MAX_CULL_DISTANCE_SQ = 38 * 38;

interface BushPrototype {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
}

interface BushPlacement {
  x: number;
  z: number;
  scale: number;
  yaw: number;
}

interface BushChunk {
  key: string;
  center: THREE.Vector3;
  group: THREE.Group;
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

function extractPrototypes(scene: THREE.Object3D): BushPrototype[] {
  scene.updateMatrixWorld(true);
  const materialGroups = new Map<string, { geometries: THREE.BufferGeometry[]; material: THREE.Material }>();

  scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || !object.geometry || !object.material) return;

    const sourceMaterial = Array.isArray(object.material)
      ? object.material[0]
      : object.material;
    const baseMatName = (sourceMaterial.name || "").replace(/\.\d+$/, "");
    const matKey = baseMatName || sourceMaterial.uuid;

    let group = materialGroups.get(matKey);
    if (!group) {
      const material = sourceMaterial.clone();
      if (material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshPhysicalMaterial) {
        material.transparent = false;
        material.alphaTest = Math.max(material.alphaTest, 0.35);
        material.depthWrite = true;
        material.depthTest = true;
        material.side = THREE.DoubleSide;
        material.roughness = Math.max(0.48, material.roughness);
        material.metalness = Math.min(0.04, material.metalness);
      }
      material.needsUpdate = true;
      group = { geometries: [], material };
      materialGroups.set(matKey, group);
    }

    const geometry = object.geometry.clone();
    geometry.applyMatrix4(object.matrixWorld);
    group.geometries.push(geometry);
  });

  const prototypes: BushPrototype[] = [];
  for (const group of materialGroups.values()) {
    // Same authored library as the recovery pass: some meshes carry `uv1` and
    // some do not. Merge only compatible attribute sets so no batch is
    // rejected and no vegetation is dropped.
    const batches = mergeCompatibleGeometries(group.geometries);
    for (const batch of batches) {
      batch.geometry.computeBoundingSphere();
      prototypes.push({ geometry: batch.geometry, material: group.material });
      for (const source of batch.sources) source.dispose();
    }
  }

  return prototypes;
}

export default function StElmoJettyBushLandwardFill() {
  const { scene } = useGLTF(BUSH_PATH);
  const containerRef = useRef<THREE.Group>(null);
  const chunksRef = useRef<BushChunk[]>([]);

  const { chunks, prototypes } = useMemo(() => {
    const protos = extractPrototypes(scene);
    const placements = makePlacements();

    // Group placements by spatial chunk along X
    const chunkMap = new Map<string, BushPlacement[]>();
    for (const p of placements) {
      const chunkX = Math.floor(p.x / CHUNK_SIZE);
      const key = `${chunkX}`;
      let list = chunkMap.get(key);
      if (!list) {
        list = [];
        chunkMap.set(key, list);
      }
      list.push(p);
    }

    const chunkList: BushChunk[] = [];
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const axis = new THREE.Vector3(0, 1, 0);

    for (const [key, items] of chunkMap.entries()) {
      if (!items.length) continue;

      const center = new THREE.Vector3();
      for (const item of items) {
        center.x += item.x;
        center.z += item.z;
      }
      center.x /= items.length;
      center.z /= items.length;
      center.y = stElmoTerrainHeight(center.x, center.z);

      const chunkGroup = new THREE.Group();
      chunkGroup.name = `st-elmo-jetty-bush-landward-fill-chunk-${key}`;
      chunkGroup.position.copy(center);

      for (let pIdx = 0; pIdx < protos.length; pIdx += 1) {
        const proto = protos[pIdx];
        const inst = new THREE.InstancedMesh(proto.geometry, proto.material, items.length);
        inst.name = `st-elmo-jetty-bush-landward-fill-${key}-m${pIdx}`;
        inst.castShadow = false;
        inst.receiveShadow = false;
        inst.frustumCulled = true;
        inst.userData.stElmoJettyBushRecovery = true;
        inst.userData.stElmoJettyBushLandward = true;
        inst.instanceMatrix.setUsage(THREE.StaticDrawUsage);

        for (let i = 0; i < items.length; i += 1) {
          const item = items[i];
          const terrainY = stElmoTerrainHeight(item.x, item.z);
          position.set(item.x - center.x, terrainY - 0.07 - center.y, item.z - center.z);
          quaternion.setFromAxisAngle(axis, item.yaw);
          scale.set(item.scale, item.scale * THREE.MathUtils.lerp(0.94, 1.08, (i % 17) / 16), item.scale);
          matrix.compose(position, quaternion, scale);
          inst.setMatrixAt(i, matrix);
        }

        inst.instanceMatrix.needsUpdate = true;
        inst.computeBoundingSphere();
        inst.matrixAutoUpdate = false;
        inst.updateMatrix();
        inst.instanceMatrix.needsUpdate = false;
        chunkGroup.add(inst);
      }

      chunkList.push({
        key,
        center,
        group: chunkGroup,
      });
    }

    return { chunks: chunkList, prototypes: protos };
  }, [scene]);

  useEffect(() => {
    chunksRef.current = chunks;
    const container = containerRef.current;
    if (!container) return;

    while (container.children.length > 0) {
      container.remove(container.children[0]);
    }
    for (const chunk of chunks) {
      container.add(chunk.group);
    }

    return () => {
      prototypes.forEach((p) => {
        p.geometry.dispose();
        p.material.dispose();
      });
    };
  }, [chunks, prototypes]);

  useFrame((state) => {
    const cam = state.camera;
    const camX = cam.position.x;
    const camZ = cam.position.z;
    for (const chunk of chunksRef.current) {
      const dx = chunk.center.x - camX;
      const dz = chunk.center.z - camZ;
      chunk.group.visible = dx * dx + dz * dz < MAX_CULL_DISTANCE_SQ;
    }
  });

  return <group ref={containerRef} name="st-elmo-jetty-bush-landward-fill" />;
}

useGLTF.preload(BUSH_PATH);
