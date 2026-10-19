"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { stElmoTerrainHeight, evalTrailAt } from "./StElmoLocationTerrain";
import { sharedWindUniforms } from "./StElmoExteriorWeathering";

const WEED_PATH = "/objects/case01/weed_plant_02_1k.gltf";
const GRASS_PATH = "/objects/case01/grass_medium_02_1k.gltf";

// Additive layer only. Existing St. Elmo vegetation is untouched.
const GRASS_COUNT = 12000;
const WEED_COUNT = 6000;
const VARIANT_COUNT = 5;
const CHUNK_SIZE = 56;

const MIN_X = -112;
const MAX_X = 112;
const MIN_Z = -138;
const MAX_Z = 12;

const HOUSE_CLEARING = { x: 0, z: -1, radius: 16 };
const LIGHTHOUSE_CLEARING = { x: 13.1564, z: 9.9946, radius: 10.5 };
const SHED_CLEARING = { x: 30, z: -31, radius: 7.5 };

interface Placement {
  x: number;
  z: number;
  scale: number;
  yaw: number;
  pitch: number;
  roll: number;
  variant: number;
}

interface PrototypeSet {
  geometries: THREE.BufferGeometry[];
  material: THREE.MeshStandardMaterial;
}

function hash2D(x: number, z: number, seed: number): number {
  let h = (Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ seed) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function valueNoise(x: number, z: number, seed: number): number {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const tx = x - x0;
  const tz = z - z0;

  const sx = tx * tx * (3 - 2 * tx);
  const sz = tz * tz * (3 - 2 * tz);

  const a = hash2D(x0, z0, seed);
  const b = hash2D(x0 + 1, z0, seed);
  const c = hash2D(x0, z0 + 1, seed);
  const d = hash2D(x0 + 1, z0 + 1, seed);

  const ab = THREE.MathUtils.lerp(a, b, sx);
  const cd = THREE.MathUtils.lerp(c, d, sx);
  return THREE.MathUtils.lerp(ab, cd, sz);
}

function isExcluded(x: number, z: number): boolean {
  if (x < MIN_X || x > MAX_X || z < MIN_Z || z > MAX_Z) return true;

  // Stay off the current coastal/ocean edge.
  if (z > -4 && Math.abs(x) < 118) return true;

  if (evalTrailAt(x, z).inCenter) return true;

  if ((x - HOUSE_CLEARING.x) ** 2 + (z - HOUSE_CLEARING.z) ** 2 < HOUSE_CLEARING.radius ** 2) {
    return true;
  }
  if (
    (x - LIGHTHOUSE_CLEARING.x) ** 2 +
      (z - LIGHTHOUSE_CLEARING.z) ** 2 <
      LIGHTHOUSE_CLEARING.radius ** 2
  ) {
    return true;
  }
  if ((x - SHED_CLEARING.x) ** 2 + (z - SHED_CLEARING.z) ** 2 < SHED_CLEARING.radius ** 2) {
    return true;
  }

  return false;
}

function buildPlacements(
  targetCount: number,
  seed: number,
  baseSpacing: number,
  densityFloor: number,
  minScale: number,
  maxScale: number,
): Placement[] {
  const placements: Placement[] = [];

  // Jittered lattice avoids both obvious rows and expensive rejection sampling.
  let cellIndex = 0;
  for (
    let z0 = MIN_Z - baseSpacing;
    z0 <= MAX_Z + baseSpacing && placements.length < targetCount;
    z0 += baseSpacing
  ) {
    for (
      let x0 = MIN_X - baseSpacing;
      x0 <= MAX_X + baseSpacing && placements.length < targetCount;
      x0 += baseSpacing
    ) {
      const jx = (hash2D(cellIndex * 17 + seed, cellIndex * 31 + seed * 3, seed + 7) - 0.5) * baseSpacing * 0.92;
      const jz = (hash2D(cellIndex * 31 + seed * 5, cellIndex * 17 + seed * 2, seed + 13) - 0.5) * baseSpacing * 0.92;
      const x = x0 + jx;
      const z = z0 + jz;
      cellIndex += 1;

      if (isExcluded(x, z)) continue;

      const broad = valueNoise(x * 0.055, z * 0.055, seed + 101);
      const mid = valueNoise(x * 0.13, z * 0.13, seed + 211);
      const fine = valueNoise(x * 0.34, z * 0.34, seed + 317);
      const density = broad * 0.48 + mid * 0.32 + fine * 0.20;
      if (density < densityFloor) continue;

      // Occasional gaps keep the floor from becoming one continuous carpet.
      if (hash2D(cellIndex, Math.floor(z0 / baseSpacing), seed + 431) < 0.06) continue;

      const scaleNoise = hash2D(cellIndex * 3, cellIndex * 11, seed + 503);
      const scale = THREE.MathUtils.lerp(minScale, maxScale, scaleNoise);
      const yaw = hash2D(cellIndex * 5, cellIndex * 7, seed + 601) * Math.PI * 2;
      const pitch = (hash2D(cellIndex * 9, cellIndex * 2, seed + 701) - 0.5) * 0.16;
      const roll = (hash2D(cellIndex * 4, cellIndex * 13, seed + 809) - 0.5) * 0.16;
      const variant = Math.min(
        VARIANT_COUNT - 1,
        Math.floor(hash2D(cellIndex * 19, cellIndex * 23, seed + 907) * VARIANT_COUNT),
      );

      placements.push({ x, z, scale, yaw, pitch, roll, variant });
    }
  }

  return placements;
}

function extractPrototypes(
  scene: THREE.Group,
  expectedVariants: number,
  materialName: string,
): PrototypeSet | null {
  const meshes: THREE.Mesh[] = [];
  scene.traverse((node) => {
    if (node instanceof THREE.Mesh && node.geometry && node.material) meshes.push(node);
  });

  if (meshes.length < expectedVariants) return null;

  meshes.sort((a, b) => (a.name || "").localeCompare(b.name || ""));

  const geometries: THREE.BufferGeometry[] = [];
  for (let i = 0; i < expectedVariants; i += 1) {
    const geometry = meshes[i].geometry.clone();
    const positions = geometry.attributes.position;

    let minY = Infinity;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    for (let p = 0; p < positions.count; p += 1) {
      const x = positions.getX(p);
      const y = positions.getY(p);
      const z = positions.getZ(p);
      minY = Math.min(minY, y);
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    }

    geometry.translate(
      -(minX + maxX) * 0.5,
      -minY,
      -(minZ + maxZ) * 0.5,
    );
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    geometries.push(geometry);
  }

  const rawMaterial = Array.isArray(meshes[0].material)
    ? meshes[0].material[0]
    : meshes[0].material;
  const material = (rawMaterial as THREE.MeshStandardMaterial).clone();
  material.name = materialName;
  material.transparent = false;
  material.alphaTest = 0.5;
  material.depthWrite = true;
  material.depthTest = true;
  material.side = THREE.DoubleSide;

  // Keep the asset's original PBR maps. Only damp the foliage slightly for the storm.
  if (material.color) {
    const hsl = { h: 0, s: 0, l: 0 };
    material.color.getHSL(hsl);
    material.color.setHSL(hsl.h, hsl.s * 0.98, hsl.l * 0.86);
  }
  if (material.roughness !== undefined) {
    material.roughness = Math.max(0.48, material.roughness * 0.84);
  }
  material.needsUpdate = true;

  return { geometries, material };
}

function applyWind(material: THREE.MeshStandardMaterial, speed: number, strength: number) {
  const previousCompile = material.onBeforeCompile;
  const uniformNames = {
    time: "uDenseCoverTime",
    speed: "uDenseCoverSpeed",
    strength: "uDenseCoverStrength",
  } as const;
  const originMarker = "vec3 denseCoverOrigin =";

  material.onBeforeCompile = (shader, renderer) => {
    // Preserve any compile hook already carried by the authored vegetation material.
    // Some source materials are already customized by another environment pass, so
    // never inject this layer twice into the same shader string.
    previousCompile?.(shader, renderer);

    shader.uniforms[uniformNames.time] = sharedWindUniforms.uTime;
    shader.uniforms[uniformNames.speed] = { value: speed };
    shader.uniforms[uniformNames.strength] = { value: strength };

    if (!shader.vertexShader.includes(`uniform float ${uniformNames.time};`)) {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <common>",
        `#include <common>
uniform float ${uniformNames.time};
uniform float ${uniformNames.speed};
uniform float ${uniformNames.strength};`,
      );
    }

    if (!shader.vertexShader.includes(originMarker)) {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec3 denseCoverOrigin = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float denseCoverHeight = clamp(transformed.y, 0.0, 1.0);
        float denseCoverPhase = denseCoverOrigin.x * 0.21 + denseCoverOrigin.z * 0.17;
        float denseCoverWave = sin(${uniformNames.time} * ${uniformNames.speed} + denseCoverPhase);
        float denseCoverGust = sin(${uniformNames.time} * (${uniformNames.speed} * 1.71) + denseCoverPhase * 1.83) * 0.3;
        float denseCoverBend = (denseCoverWave + denseCoverGust) * ${uniformNames.strength} * denseCoverHeight * denseCoverHeight;
        transformed.x += denseCoverBend;
        transformed.z += denseCoverBend * 0.62;`,
      );
    }
  };

  material.customProgramCacheKey = () =>
    `st-elmo-dense-cover-wind-${speed.toFixed(3)}-${strength.toFixed(4)}`;
  material.needsUpdate = true;
}

function buildChunkMeshes(
  placements: Placement[],
  geometries: THREE.BufferGeometry[],
  material: THREE.MeshStandardMaterial,
  layerName: string,
): THREE.InstancedMesh[] {
  const chunks = new Map<string, Placement[]>();

  for (const placement of placements) {
    const ix = Math.floor((placement.x - MIN_X) / CHUNK_SIZE);
    const iz = Math.floor((placement.z - MIN_Z) / CHUNK_SIZE);
    const key = `${ix}:${iz}`;
    const bucket = chunks.get(key);
    if (bucket) bucket.push(placement);
    else chunks.set(key, [placement]);
  }

  const meshes: THREE.InstancedMesh[] = [];
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const euler = new THREE.Euler(0, 0, 0, "YXZ");

  for (let variant = 0; variant < geometries.length; variant += 1) {
    for (const [chunkKey, allItems] of chunks) {
      const items = allItems.filter((item) => item.variant === variant);
      if (items.length === 0) continue;

      const mesh = new THREE.InstancedMesh(geometries[variant], material, items.length);
      mesh.name = `st-elmo-dense-${layerName}-v${variant}-${chunkKey}`;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.frustumCulled = true;
      mesh.userData.isFoliage = true;
      mesh.userData.stElmoDenseGroundCover = true;
      mesh.userData.stElmoSpatialFoliageChunk = true;

      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        const y = stElmoTerrainHeight(item.x, item.z);
        position.set(item.x, y, item.z);
        euler.set(item.pitch, item.yaw, item.roll);
        quaternion.setFromEuler(euler);

        const width = item.scale * (0.88 + hash2D(i, variant * 97 + chunkKey.length, 1301) * 0.24);
        const height = item.scale * (0.92 + hash2D(i + 31, variant * 53 + chunkKey.length, 1327) * 0.16);
        const depth = item.scale * (0.86 + hash2D(i + 67, variant * 71 + chunkKey.length, 1361) * 0.20);
        scale.set(width, height, depth);

        matrix.compose(position, quaternion, scale);
        mesh.setMatrixAt(i, matrix);
      }

      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      meshes.push(mesh);
    }
  }

  return meshes;
}

export default function StElmoDenseGroundCover() {
  const weedGLTF = useGLTF(WEED_PATH);
  const grassGLTF = useGLTF(GRASS_PATH);

  const grassPlacements = useMemo(
    () => buildPlacements(GRASS_COUNT, 1703, 0.82, 0.20, 0.44, 0.76),
    [],
  );
  const weedPlacements = useMemo(
    () => buildPlacements(WEED_COUNT, 2917, 1.18, 0.27, 0.42, 0.78),
    [],
  );

  const grassPrototypes = useMemo(
    () => extractPrototypes(grassGLTF.scene as THREE.Group, VARIANT_COUNT, "st-elmo-dense-grass"),
    [grassGLTF],
  );
  const weedPrototypes = useMemo(
    () => extractPrototypes(weedGLTF.scene as THREE.Group, VARIANT_COUNT, "st-elmo-dense-weed"),
    [weedGLTF],
  );

  const grassMeshes = useMemo(() => {
    if (!grassPrototypes) return [];
    applyWind(grassPrototypes.material, 1.1, 0.032);
    return buildChunkMeshes(
      grassPlacements,
      grassPrototypes.geometries,
      grassPrototypes.material,
      "grass",
    );
  }, [grassPlacements, grassPrototypes]);

  const weedMeshes = useMemo(() => {
    if (!weedPrototypes) return [];
    applyWind(weedPrototypes.material, 1.06, 0.045);
    return buildChunkMeshes(
      weedPlacements,
      weedPrototypes.geometries,
      weedPrototypes.material,
      "weed",
    );
  }, [weedPlacements, weedPrototypes]);

  useEffect(() => {
    return () => {
      const ownedMaterials = new Set<THREE.Material>();
      for (const mesh of [...grassMeshes, ...weedMeshes]) {
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        materials.forEach((material) => ownedMaterials.add(material));
      }
      ownedMaterials.forEach((material) => material.dispose());

      grassPrototypes?.geometries.forEach((geometry) => geometry.dispose());
      weedPrototypes?.geometries.forEach((geometry) => geometry.dispose());
    };
  }, [grassMeshes, weedMeshes, grassPrototypes, weedPrototypes]);

  return (
    <group name="st-elmo-dense-ground-cover">
      {grassMeshes.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} dispose={null} />
      ))}
      {weedMeshes.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} dispose={null} />
      ))}
    </group>
  );
}
