"use client";

import { useMemo, useEffect, useRef } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { mergeCompatibleGeometries } from "@/lib/geometry/mergeCompatibleGeometries";
import { stElmoTerrainHeight as stElmoBaseTerrainHeight } from "./StElmoTerrainMath";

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
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  rotation: number;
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

function coastalLipZ(x: number) {
  return (
    15.15 +
    0.22 * Math.sin(x * 0.052) +
    0.10 * Math.sin(x * 0.137 + 0.8)
  );
}

function makeBushPlacements(): BushPlacement[] {
  const random = seededRandom(0x4a37793);
  const placements: BushPlacement[] = [];

  // Dense native-bush belt tied directly to the authoritative jetty lip.
  for (let i = 0; i < 118; i += 1) {
    const t = i / 117;
    const x = -123 + t * 246 + (random() - 0.5) * 1.6;
    const lip = coastalLipZ(x);
    const z = lip - 0.25 + random() * 2.6;
    const scale = THREE.MathUtils.lerp(0.26, 0.46, random());

    placements.push({
      x,
      z,
      scaleX: scale,
      scaleY: scale * THREE.MathUtils.lerp(0.92, 1.10, random()),
      scaleZ: scale,
      rotation: random() * Math.PI * 2,
    });
  }

  const pocketSeeds = [
    [-94, 18.0], [-72, 18.5], [-47, 17.0], [-20, 17.8],
    [8, 17.2], [33, 18.2], [58, 17.0], [86, 18.4], [108, 17.4],
  ] as const;

  for (const [baseX, baseZ] of pocketSeeds) {
    for (let i = 0; i < 4; i += 1) {
      const x = baseX + (random() - 0.5) * 4.6;
      const z = baseZ + (random() - 0.5) * 2.0;
      const scale = THREE.MathUtils.lerp(0.24, 0.43, random());
      placements.push({
        x,
        z,
        scaleX: scale,
        scaleY: scale * THREE.MathUtils.lerp(0.94, 1.08, random()),
        scaleZ: scale,
        rotation: random() * Math.PI * 2,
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
    // Authored bush meshes mix second-UV (`uv1`) and first-UV-only geometry.
    // Merge only compatible attribute sets; every batch keeps its authored
    // channels and the same material, so no vegetation is dropped and no
    // texture coordinates are invented.
    const batches = mergeCompatibleGeometries(group.geometries);
    for (const batch of batches) {
      batch.geometry.computeBoundingSphere();
      prototypes.push({ geometry: batch.geometry, material: group.material });
      // Merged inputs are copies owned by this component; pass-through
      // geometries are used directly and must stay alive.
      for (const source of batch.sources) source.dispose();
    }
  }

  return prototypes;
}

export default function StElmoJettyBushRecovery() {
  const { scene } = useGLTF(BUSH_PATH);
  const containerRef = useRef<THREE.Group>(null);
  const chunksRef = useRef<BushChunk[]>([]);

  const { chunks, prototypes } = useMemo(() => {
    const protos = extractPrototypes(scene);
    const placements = makeBushPlacements();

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
      center.y = stElmoBaseTerrainHeight(center.x, center.z);

      const chunkGroup = new THREE.Group();
      chunkGroup.name = `st-elmo-jetty-bush-recovery-chunk-${key}`;
      chunkGroup.position.copy(center);

      for (let pIdx = 0; pIdx < protos.length; pIdx += 1) {
        const proto = protos[pIdx];
        const inst = new THREE.InstancedMesh(proto.geometry, proto.material, items.length);
        inst.name = `st-elmo-jetty-bush-recovery-${key}-m${pIdx}`;
        inst.castShadow = false;
        inst.receiveShadow = false;
        inst.frustumCulled = true;
        inst.userData.stElmoJettyBushRecovery = true;
        inst.instanceMatrix.setUsage(THREE.StaticDrawUsage);

        for (let i = 0; i < items.length; i += 1) {
          const item = items[i];
          const terrainY = stElmoBaseTerrainHeight(item.x, item.z);
          position.set(item.x - center.x, terrainY - 0.07 - center.y, item.z - center.z);
          quaternion.setFromAxisAngle(axis, item.rotation);
          scale.set(item.scaleX, item.scaleY, item.scaleZ);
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

  return <group ref={containerRef} name="st-elmo-jetty-bush-recovery" />;
}

useGLTF.preload(BUSH_PATH);
