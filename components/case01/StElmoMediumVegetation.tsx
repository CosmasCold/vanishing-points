"use client";

import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { useMemo, useEffect } from "react";
import {
  evalTrailAt,
  stElmoTerrainHeight,
} from "./StElmoLocationTerrain";

const PINE_TREE_PATH = "/objects/case01/pinetree/pine_tree.glb";

// Natural scale range for full-grown coastal pines
const TREE_SCALE_MIN = 3.5;
const TREE_SCALE_MAX = 5.5;

const PINE_TARGET_REMOVALS = [
  { x: 7.17, z: 5.46 },
  { x: 8.92, z: 4.73 },
];

const ROCK_PINE_POSITION = {
  x: 16.8,
  z: -37.78,
  radius: 3.5,
};

const LIGHTHOUSE_POSITION = {
  x: 13.1564,
  z: 9.9946,
  radius: 16.0,
};

const SHED_POSITION = {
  x: 30,
  z: -31,
  radius: 10,
};

type Placement = {
  x: number;
  z: number;
  scale: number;
  rotation: number;
  yOffset?: number;
};

function seededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

function isValidLandPlacement(x: number, z: number): boolean {
  if (x < -58 || x > 58) return false;
  if (z < -130 || z > 16) return false;

  const dRock = (x - ROCK_PINE_POSITION.x) ** 2 + (z - ROCK_PINE_POSITION.z) ** 2;
  if (dRock < ROCK_PINE_POSITION.radius ** 2) return false;

  const dLight = (x - LIGHTHOUSE_POSITION.x) ** 2 + (z - LIGHTHOUSE_POSITION.z) ** 2;
  if (dLight < LIGHTHOUSE_POSITION.radius ** 2) return false;

  const dShed = (x - SHED_POSITION.x) ** 2 + (z - SHED_POSITION.z) ** 2;
  if (dShed < SHED_POSITION.radius ** 2) return false;

  if (Math.hypot(x, z + 18) < 8.5) return false;

  if (z >= -144 && z <= 6) {
    if (Math.abs(x) < 6.0 && z > -32 && z < 2) return false;
    const trail = evalTrailAt(x, z);
    if (Math.abs(x - trail.bounds.cx) < 4.8) return false;
  }

  return true;
}

function makePlacements(
  count: number,
  seed: number,
  scaleMin: number,
  scaleMax: number,
  yOffset = 0,
): Placement[] {
  const random = seededRandom(seed);
  const result: Placement[] = [];

  let attempts = 0;
  const maxAttempts = count * 80;

  while (result.length < count && attempts < maxAttempts) {
    attempts += 1;

    const x = THREE.MathUtils.lerp(-58, 58, random());
    const z = THREE.MathUtils.lerp(-130, 16, random());

    if (!isValidLandPlacement(x, z)) continue;

    const scaleRandom = Math.pow(random(), 0.75);

    result.push({
      x,
      z,
      scale: THREE.MathUtils.lerp(scaleMin, scaleMax, scaleRandom),
      rotation: random() * Math.PI * 2,
      yOffset,
    });
  }

  return result;
}

function removeNearestPines(placements: Placement[]): Placement[] {
  const remaining = [...placements];

  for (const target of PINE_TARGET_REMOVALS) {
    if (remaining.length === 0) break;

    let nearestIndex = -1;
    let nearestDistanceSquared = Infinity;

    for (let i = 0; i < remaining.length; i += 1) {
      const placement = remaining[i];
      const dx = placement.x - target.x;
      const dz = placement.z - target.z;
      const distSq = dx * dx + dz * dz;

      if (distSq < nearestDistanceSquared) {
        nearestDistanceSquared = distSq;
        nearestIndex = i;
      }
    }

    if (nearestIndex >= 0) {
      remaining.splice(nearestIndex, 1);
    }
  }

  return remaining;
}

interface MeshEntry {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  localTransform: THREE.Matrix4;
}

export default function StElmoMediumVegetation() {
  const pineTree = useGLTF(PINE_TREE_PATH);

  const placements = useMemo(() => {
    const raw = makePlacements(180, 0x51e17a91, TREE_SCALE_MIN, TREE_SCALE_MAX, 0);
    return removeNearestPines(raw);
  }, []);

  // Extract meshes while keeping each mesh's untouched original geometry and material
  const meshEntries = useMemo<MeshEntry[]>(() => {
    const list: MeshEntry[] = [];
    pineTree.scene.updateMatrixWorld(true);

    pineTree.scene.traverse((child) => {
      if (child instanceof THREE.Mesh && child.geometry) {
        const mat = Array.isArray(child.material) ? child.material[0] : child.material;
        
        // The GLTF material belongs to the Drei cache. Clone it before
        // changing render flags so this component never mutates shared state.
        const ownedMat = mat.clone();
        if (ownedMat instanceof THREE.MeshStandardMaterial) {
          ownedMat.side = THREE.DoubleSide;
          ownedMat.depthWrite = true;
          ownedMat.depthTest = true;
          if (ownedMat.map) {
            const map = ownedMat.map.clone();
            map.colorSpace = THREE.SRGBColorSpace;
            map.needsUpdate = true;
            ownedMat.map = map;
          }
        }

        list.push({
          geometry: child.geometry,
          material: ownedMat,
          // Preserves the relative offset/rotation between trunk and branches authored in Blender
          localTransform: child.matrix.clone(),
        });
      }
    });

    return list;
  }, [pineTree]);

  // Build instanced meshes
  const instancedGroup = useMemo(() => {
    const group = new THREE.Group();
    group.name = "st-elmo-pines-instanced";

    const dummy = new THREE.Object3D();
    const finalMatrix = new THREE.Matrix4();

    meshEntries.forEach((entry, idx) => {
      const instMesh = new THREE.InstancedMesh(
        entry.geometry,
        entry.material,
        placements.length,
      );
      instMesh.name = `pine-submesh-${idx}`;
      instMesh.castShadow = true;
      instMesh.receiveShadow = true;

      for (let i = 0; i < placements.length; i++) {
        const p = placements[i];
        const terrainY = stElmoTerrainHeight(p.x, p.z);

        // Reset dummy
        dummy.position.set(p.x, terrainY - 0.25, p.z); // Small sink into soil
        dummy.rotation.set(0, p.rotation, 0);
        dummy.scale.set(p.scale, p.scale, p.scale);
        dummy.updateMatrix();

        // Multiply: WorldInstanceTransform * ChildLocalTransform
        finalMatrix.multiplyMatrices(dummy.matrix, entry.localTransform);

        instMesh.setMatrixAt(i, finalMatrix);
      }

      instMesh.instanceMatrix.needsUpdate = true;
      instMesh.computeBoundingSphere();
      group.add(instMesh);
    });

    return group;
  }, [meshEntries, placements]);

  useEffect(() => {
    return () => {
      instancedGroup.traverse((node) => {
        if (!(node instanceof THREE.InstancedMesh)) return;
        const materials = Array.isArray(node.material) ? node.material : [node.material];
        materials.forEach((material) => {
          if (material instanceof THREE.MeshStandardMaterial && material.map) {
            // This diffuse map was cloned by this component from the GLTF cache.
            material.map.dispose();
          }
          material.dispose();
        });
      });
    };
  }, [instancedGroup]);

  return <primitive object={instancedGroup} dispose={null} />;
}

