"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import {
  stElmoTerrainHeight,
  evalGroundGeometryDeformation,
  evalTrailAt,
} from "./StElmoLocationTerrain";
import { applyExteriorWindToMaterial } from "./StElmoExteriorWeathering";

const BUSH_GLB_PATH = "/objects/case01/foliage_bush.glb";
const FERN_GLB_PATH = "/objects/case01/foliage_fern.glb";

// Same authored bush/fern assets. Density is increased; the models themselves are untouched.
const BUSH_TARGET = 1400;
const FERN_TARGET = 2600;
const CHUNK_SIZE = 64;

const WORLD_MIN_X = -135;
const WORLD_MAX_X = 135;
const WORLD_MIN_Z = -136;
const WORLD_MAX_Z = 17;

const STRUCTURAL_EXCLUSIONS = [
  { x: 0, z: -1, radius: 11.5 },
  { x: 13.1564, z: 9.9946, radius: 16.5 },
  { x: 30, z: -31, radius: 8.5 },
  { x: 72, z: -104, radius: 10 },
  { x: -128, z: -91, radius: 12 },
  { x: -104, z: -78, radius: 10 },
  { x: 0, z: -18, radius: 6 },
];

interface MeshSource {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
}

type Placement = {
  x: number;
  z: number;
  scale: number;
  yaw: number;
  pitch: number;
  roll: number;
  yOffset: number;
};

function hash01(ix: number, iz: number, seed: number): number {
  let h = Math.imul(ix | 0, 374761393);
  h = Math.imul(h ^ Math.imul(iz | 0, 668265263), 1274126177);
  h = Math.imul(h ^ (h >>> 13), 2246822519);
  h = Math.imul(h ^ (h >>> 16), 3266489917);
  h ^= seed | 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

function insideStructuralExclusion(x: number, z: number, extraRadius = 0): boolean {
  for (const zone of STRUCTURAL_EXCLUSIONS) {
    const r = zone.radius + extraRadius;
    const dx = x - zone.x;
    const dz = z - zone.z;
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
}

function validGround(x: number, z: number, species: "bush" | "fern"): boolean {
  if (x < WORLD_MIN_X || x > WORLD_MAX_X || z < WORLD_MIN_Z || z > WORLD_MAX_Z) return false;

  const y = stElmoTerrainHeight(x, z);
  if (!Number.isFinite(y) || y < -1.35) return false;

  // Keep the playable trail readable while allowing vegetation to close in naturally at its margins.
  const trail = evalTrailAt(x, z);
  if (trail.inCenter) return false;
  if (trail.inPath) return hash01(Math.floor(x * 3), Math.floor(z * 3), species === "bush" ? 91 : 173) > 0.12;

  if (insideStructuralExclusion(x, z, species === "bush" ? 0.8 : 0.45)) return false;

  // Keep the cliff frontage visually open, as in the existing forest layout.
  if (z > -2 && Math.abs(x) < 118) return false;

  return true;
}

function generateCover(target: number, species: "bush" | "fern"): Placement[] {
  const result: Placement[] = [];
  const isBush = species === "bush";
  const step = isBush ? 3.85 : 3.65;
  const minimum = isBush ? 1.25 : 1.70;
  const seed = isBush ? 0xB751 : 0xF3A7;

  const minCellX = Math.floor(WORLD_MIN_X / step) - 1;
  const maxCellX = Math.ceil(WORLD_MAX_X / step) + 1;
  const minCellZ = Math.floor(WORLD_MIN_Z / step) - 1;
  const maxCellZ = Math.ceil(WORLD_MAX_Z / step) + 1;

  const spatial = new Map<string, Placement[]>();
  const cellSize = minimum * 1.25;

  const addCandidate = (x: number, z: number, ix: number, iz: number) => {
    if (result.length >= target) return;
    if (!validGround(x, z, species)) return;

    // Broad density field. The intent is continuous forest-floor coverage with calm patches,
    // not a visible procedural grid.
    const broadA = 0.5 + 0.5 * Math.sin(x * 0.067 + z * 0.031 + seed * 0.00001);
    const broadB = 0.5 + 0.5 * Math.cos(x * 0.041 - z * 0.073 - seed * 0.00002);
    const cluster = broadA * 0.52 + broadB * 0.48;
    const chance = isBush ? 0.68 + cluster * 0.28 : 0.74 + cluster * 0.22;
    if (hash01(ix, iz, seed) > chance) return;

    const scatterX = (hash01(ix, iz, seed + 17) - 0.5) * step * 0.92;
    const scatterZ = (hash01(ix, iz, seed + 31) - 0.5) * step * 0.92;
    const px = x + scatterX;
    const pz = z + scatterZ;
    if (!validGround(px, pz, species)) return;

    const bx = Math.floor(px / cellSize);
    const bz = Math.floor(pz / cellSize);
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dz = -1; dz <= 1; dz += 1) {
        const bucket = spatial.get(`${bx + dx}_${bz + dz}`);
        if (!bucket) continue;
        for (const p of bucket) {
          const ddx = p.x - px;
          const ddz = p.z - pz;
          if (ddx * ddx + ddz * ddz < minimum * minimum) return;
        }
      }
    }

    const sizeRandom = hash01(ix, iz, seed + 71);
    const scale = isBush
      ? THREE.MathUtils.lerp(0.20, 0.38, sizeRandom)
      : THREE.MathUtils.lerp(0.85, 1.45, sizeRandom);

    const basePitch = isBush ? -Math.PI / 2 : -Math.PI / 2;
    const pitchJitter = (hash01(ix, iz, seed + 83) - 0.5) * (isBush ? 0.045 : 0.11);
    const rollJitter = (hash01(ix, iz, seed + 97) - 0.5) * (isBush ? 0.045 : 0.10);

    const placement: Placement = {
      x: px,
      z: pz,
      scale,
      yaw: hash01(ix, iz, seed + 53) * Math.PI * 2,
      pitch: basePitch + pitchJitter,
      roll: rollJitter,
      yOffset: isBush ? -0.08 : -0.12,
    };

    let bucket = spatial.get(`${bx}_${bz}`);
    if (!bucket) {
      bucket = [];
      spatial.set(`${bx}_${bz}`, bucket);
    }
    bucket.push(placement);
    result.push(placement);
  };

  for (let iz = minCellZ; iz <= maxCellZ && result.length < target; iz += 1) {
    for (let ix = minCellX; ix <= maxCellX && result.length < target; ix += 1) {
      const x = ix * step;
      const z = iz * step;
      addCandidate(x, z, ix, iz);
    }
  }

  return result;
}

function extractSources(scene: THREE.Group, roughness: number): MeshSource[] {
  const result: MeshSource[] = [];
  scene.traverse((child) => {
    if (!(child instanceof THREE.Mesh) || !child.geometry) return;
    const sourceMaterial = Array.isArray(child.material) ? child.material[0] : child.material;
    const material = sourceMaterial.clone();

    if (material instanceof THREE.MeshStandardMaterial) {
      material.transparent = false;
      material.alphaTest = 0.35;
      material.depthWrite = true;
      material.depthTest = true;
      material.side = THREE.DoubleSide;
      material.roughness = roughness;
      material.userData.stElmoUnderstoryFoliage = true;
    }

    applyExteriorWindToMaterial(material, 0.07);

    result.push({ geometry: child.geometry, material });
  });
  return result;
}

function buildChunkedMeshes(
  sources: MeshSource[],
  placements: Placement[],
  label: string,
): THREE.InstancedMesh[] {
  const chunks = new Map<string, Placement[]>();
  for (const p of placements) {
    const cx = Math.floor(p.x / CHUNK_SIZE);
    const cz = Math.floor(p.z / CHUNK_SIZE);
    const key = `${cx}_${cz}`;
    let list = chunks.get(key);
    if (!list) {
      list = [];
      chunks.set(key, list);
    }
    list.push(p);
  }

  const result: THREE.InstancedMesh[] = [];
  const matrix = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const euler = new THREE.Euler(0, 0, 0, "YXZ");

  for (const [chunkKey, chunkPlacements] of chunks) {
    sources.forEach((source, sourceIndex) => {
      const inst = new THREE.InstancedMesh(source.geometry, source.material, chunkPlacements.length);
      inst.name = `st-elmo-${label}-chunk-${chunkKey}-${sourceIndex}`;
      inst.castShadow = false;
      inst.receiveShadow = false;
      inst.frustumCulled = true;
      inst.userData.stElmoSpatialFoliageChunk = true;
      inst.userData.stElmoDenseUnderstory = true;

      for (let i = 0; i < chunkPlacements.length; i += 1) {
        const p = chunkPlacements[i];
        const terrainY = stElmoTerrainHeight(p.x, p.z) + evalGroundGeometryDeformation(p.x, p.z) + p.yOffset;
        pos.set(p.x, terrainY, p.z);
        euler.set(p.pitch, p.yaw, p.roll);
        quat.setFromEuler(euler);
        scale.setScalar(p.scale);
        matrix.compose(pos, quat, scale);
        inst.setMatrixAt(i, matrix);
      }

      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      result.push(inst);
    });
  }

  return result;
}

export function StElmoUnderstory() {
  const bushGltf = useGLTF(BUSH_GLB_PATH);
  const fernGltf = useGLTF(FERN_GLB_PATH);

  const bushSources = useMemo(() => extractSources(bushGltf.scene as THREE.Group, 0.55), [bushGltf]);
  const fernSources = useMemo(() => extractSources(fernGltf.scene as THREE.Group, 0.60), [fernGltf]);

  const bushPlacements = useMemo(() => generateCover(BUSH_TARGET, "bush"), []);
  const fernPlacements = useMemo(() => generateCover(FERN_TARGET, "fern"), []);

  const bushMeshes = useMemo(
    () => buildChunkedMeshes(bushSources, bushPlacements, "bush"),
    [bushSources, bushPlacements],
  );
  const fernMeshes = useMemo(
    () => buildChunkedMeshes(fernSources, fernPlacements, "fern"),
    [fernSources, fernPlacements],
  );

  useEffect(() => {
    console.log(
      `[ST ELMO UNDERSTORY] bush=${bushPlacements.length} fern=${fernPlacements.length} chunks=${bushMeshes.length + fernMeshes.length}`,
    );
  }, [bushPlacements, fernPlacements, bushMeshes, fernMeshes]);

  useEffect(() => {
    return () => {
      const materials = new Set<THREE.Material>();
      for (const source of [...bushSources, ...fernSources]) materials.add(source.material);
      materials.forEach((material) => material.dispose());
    };
  }, [bushSources, fernSources]);

  return (
    <group name="st-elmo-understory-foliage">
      {bushMeshes.map((mesh) => <primitive key={mesh.name} object={mesh} dispose={null} />)}
      {fernMeshes.map((mesh) => <primitive key={mesh.name} object={mesh} dispose={null} />)}
    </group>
  );
}

useGLTF.preload(BUSH_GLB_PATH);
useGLTF.preload(FERN_GLB_PATH);

export default StElmoUnderstory;
