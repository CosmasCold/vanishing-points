"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  makeForestTreePlacements,
  makeLargeForestTreePlacements,
  makeMapleTreePlacements,
  stElmoTerrainHeight,
  type ForestInstancePlacement,
} from "./StElmoLocationTerrain";
import { applyExteriorWindToMaterial } from "./StElmoExteriorWeathering";

type PrototypeEntry = {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  isFoliage: boolean;
};

type TreePrototype = {
  entries: PrototypeEntry[];
  footprintRadius: number;
};

const PINE_PATH = "/objects/case01/pinetree/pine_tree.glb";
const MAPLE_PATH = "/objects/case01/maple_tree_variants.glb";
const CHUNK_SIZE = 96;

function applyTrunkBaseMudShader(material: THREE.Material) {
  if (!(material instanceof THREE.MeshStandardMaterial)) return;

  const previousCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (previousCompile) previousCompile(shader, renderer);

    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
varying float vTrunkHeightAboveRoot;`,
    );

    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
#ifdef USE_INSTANCING
vTrunkHeightAboveRoot = (instanceMatrix * vec4(transformed, 1.0)).y - instanceMatrix[3].y;
#else
vTrunkHeightAboveRoot = position.y;
#endif`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
varying float vTrunkHeightAboveRoot;`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `#include <map_fragment>
if (vTrunkHeightAboveRoot < 0.85) {
  vec3 dampGroundColor = vec3(0.0392, 0.0314, 0.0235); // #0a0806
  float groundFactor = 1.0 - smoothstep(0.08, 0.85, vTrunkHeightAboveRoot);
  diffuseColor.rgb = mix(diffuseColor.rgb, dampGroundColor, groundFactor * 0.92);
}`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
if (vTrunkHeightAboveRoot < 0.85) {
  float groundFactor = 1.0 - smoothstep(0.08, 0.85, vTrunkHeightAboveRoot);
  roughnessFactor = mix(roughnessFactor, 0.92, groundFactor * 0.90);
}`,
    );
  };

  material.customProgramCacheKey = () => "st-elmo-restored-trunk-base-mud-world-v5";
  material.needsUpdate = true;
}

let sharedRestoredDecalTexture: THREE.CanvasTexture | null = null;
function getRestoredTrunkContactDecalTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  if (sharedRestoredDecalTexture) return sharedRestoredDecalTexture;

  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0.0, "rgb(25, 20, 15)");
  gradient.addColorStop(0.40, "rgb(70, 60, 50)");
  gradient.addColorStop(0.80, "rgb(180, 175, 170)");
  gradient.addColorStop(1.0, "rgb(255, 255, 255)");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);

  sharedRestoredDecalTexture = new THREE.CanvasTexture(canvas);
  sharedRestoredDecalTexture.wrapS = THREE.ClampToEdgeWrapping;
  sharedRestoredDecalTexture.wrapT = THREE.ClampToEdgeWrapping;
  return sharedRestoredDecalTexture;
}

let sharedRestoredDecalGeometry: THREE.BufferGeometry | null = null;
function getRestoredTrunkContactDecalGeometry(): THREE.BufferGeometry {
  if (!sharedRestoredDecalGeometry) {
    sharedRestoredDecalGeometry = new THREE.CircleGeometry(1.0, 24);
    sharedRestoredDecalGeometry.rotateX(-Math.PI / 2);
  }
  return sharedRestoredDecalGeometry;
}

let sharedRestoredDecalMaterial: THREE.MeshBasicMaterial | null = null;
function getRestoredTrunkContactDecalMaterial(): THREE.MeshBasicMaterial | null {
  if (!sharedRestoredDecalMaterial) {
    const tex = getRestoredTrunkContactDecalTexture();
    if (!tex) return null;
    sharedRestoredDecalMaterial = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      blending: THREE.MultiplyBlending,
      premultipliedAlpha: true,
      depthWrite: false,
      depthTest: true,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
  }
  return sharedRestoredDecalMaterial;
}

function cloneMaterial(source: THREE.Material): THREE.Material {
  const material = source.clone();
  const lower = material.name.toLowerCase();
  const isFoliage =
    Boolean(material.userData?.isFoliage) ||
    lower.includes("leaf") ||
    lower.includes("needle") ||
    lower.includes("foliage") ||
    (!lower.includes("bark") && !lower.includes("trunk") && !lower.includes("wood"));

  material.userData.isFoliage = isFoliage;
  material.userData.stElmoRestoredTree = true;

  if (material instanceof THREE.MeshStandardMaterial) {
    material.depthWrite = true;
    material.depthTest = true;
    if (isFoliage) {
      material.transparent = false;
      material.alphaTest = Math.max(material.alphaTest, 0.38);
      material.side = THREE.DoubleSide;
    } else {
      applyTrunkBaseMudShader(material);
    }
  }

  return material;
}

function createNormalizedPrototype(scene: THREE.Group): TreePrototype | null {
  scene.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = [];
  scene.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry && mesh.material) meshes.push(mesh);
  });
  if (!meshes.length) return null;

  const bounds = new THREE.Box3();
  const baseBounds = new THREE.Box3();
  const detached: { geometry: THREE.BufferGeometry; material: THREE.Material; materialKey: string; isFoliage: boolean }[] = [];
  const materialCache = new Map<string, THREE.Material>();

  for (const source of meshes) {
    const sourceMaterial = Array.isArray(source.material) ? source.material[0] : source.material;
    const materialKey = sourceMaterial.uuid;
    const material = materialCache.get(materialKey) ?? cloneMaterial(sourceMaterial);
    materialCache.set(materialKey, material);
    const isFoliage = Boolean(material.userData.isFoliage);
    const geometry = source.geometry.clone();
    geometry.applyMatrix4(source.matrixWorld);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();

    const temp = new THREE.Mesh(geometry, material);
    bounds.expandByObject(temp);
    if (!isFoliage) baseBounds.expandByObject(temp);
    detached.push({ geometry, material, materialKey, isFoliage });
  }

  const size = new THREE.Vector3();
  bounds.getSize(size);
  if (size.y <= 0) return null;

  const center = new THREE.Vector3();
  bounds.getCenter(center);
  const baseY = baseBounds.isEmpty() ? bounds.min.y : baseBounds.min.y;
  const norm = 1 / size.y;

  for (const entry of detached) {
    entry.geometry.translate(-center.x, -baseY, -center.z);
    entry.geometry.scale(norm, norm, norm);
    entry.geometry.computeBoundingBox();
    entry.geometry.computeBoundingSphere();
  }

  // Merge same-material geometry to minimize draw calls while preserving the original UVs/material maps.
  const groups = new Map<string, { geometries: THREE.BufferGeometry[]; material: THREE.Material; isFoliage: boolean }>();
  for (const entry of detached) {
    const materialKey = entry.materialKey;
    let group = groups.get(materialKey);
    if (!group) {
      group = { geometries: [], material: entry.material, isFoliage: entry.isFoliage };
      groups.set(materialKey, group);
    }
    group.geometries.push(entry.geometry);
  }

  const entries: PrototypeEntry[] = [];
  for (const group of groups.values()) {
    const geometry = group.geometries.length === 1
      ? group.geometries[0]
      : mergeGeometries(group.geometries, false);
    if (!geometry) continue;
    geometry.computeBoundingSphere();
    entries.push({ geometry, material: group.material, isFoliage: group.isFoliage });
  }

  const footprintRadius = Math.max(size.x, size.z) * 0.5 * norm;
  return { entries, footprintRadius };
}

function createMaplePrototypes(scene: THREE.Group): [TreePrototype, TreePrototype] | null {
  scene.updateMatrixWorld(true);

  const variantNodes: THREE.Object3D[] = [];
  scene.traverse((obj) => {
    if (obj.name === "Maple" || obj.name === "Maple001") variantNodes.push(obj);
  });

  if (variantNodes.length < 2 && scene.children.length >= 2) {
    variantNodes.length = 0;
    variantNodes.push(scene.children[0], scene.children[1]);
  }

  if (variantNodes.length < 2) return null;

  const prototypes = variantNodes.slice(0, 2).map((node) =>
    createNormalizedPrototype(node as THREE.Group),
  );

  if (!prototypes[0] || !prototypes[1]) return null;
  return [prototypes[0], prototypes[1]];
}

function buildTreeInstances(
  prototypes: TreePrototype[],
  placements: ForestInstancePlacement[],
  label: string,
): THREE.InstancedMesh[] {
  const result: THREE.InstancedMesh[] = [];

  // Apply the wind patch once per unique prototype material. The same material
  // is reused by every spatial chunk, so doing this inside the chunk loop would
  // wrap the shader repeatedly.
  for (const prototype of prototypes) {
    for (const entry of prototype.entries) {
      if (entry.isFoliage) applyExteriorWindToMaterial(entry.material, 0.07);
    }
  }

  const byVariant = new Map<number, ForestInstancePlacement[]>();
  for (const placement of placements) {
    const v = placement.variant ?? 0;
    let list = byVariant.get(v);
    if (!list) { list = []; byVariant.set(v, list); }
    list.push(placement);
  }

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const axis = new THREE.Vector3(0, 1, 0);

  for (const [variant, variantPlacements] of byVariant) {
    const prototype = prototypes[Math.min(variant, prototypes.length - 1)];
    if (!prototype) continue;

    const chunkMap = new Map<string, ForestInstancePlacement[]>();
    for (const p of variantPlacements) {
      const cx = Math.floor(p.x / CHUNK_SIZE);
      const cz = Math.floor(p.z / CHUNK_SIZE);
      const key = `${cx}_${cz}`;
      let list = chunkMap.get(key);
      if (!list) { list = []; chunkMap.set(key, list); }
      list.push(p);
    }

    for (const [chunkKey, chunkPlacements] of chunkMap) {
      prototype.entries.forEach((entry, entryIndex) => {
        const inst = new THREE.InstancedMesh(entry.geometry, entry.material, chunkPlacements.length);
        inst.name = `st-elmo-restored-${label}-v${variant}-m${entryIndex}-c${chunkKey}`;
        // Restored forest is background dressing. The authoritative coastal forest
        // already supplies the expensive tree shadow silhouettes. Keeping these
        // restored instances out of the shadow pass is the major frame-time win.
        inst.castShadow = false;
        inst.receiveShadow = false;
        inst.frustumCulled = true;
        inst.userData.stElmoSpatialFoliageChunk = true;
        inst.userData.stElmoRestoredTree = true;


        for (let i = 0; i < chunkPlacements.length; i += 1) {
          const p = chunkPlacements[i];
          const sink = (p.yOffset ?? 0) <= -0.15 ? (p.yOffset ?? 0) : -0.22;
          const y = stElmoTerrainHeight(p.x, p.z) + sink;
          position.set(p.x, y, p.z);
          quaternion.setFromAxisAngle(axis, p.rotation || 0);
          scale.set(p.scaleX, p.scaleY, p.scaleZ);
          matrix.compose(position, quaternion, scale);
          inst.setMatrixAt(i, matrix);
        }

        inst.instanceMatrix.needsUpdate = true;
        inst.computeBoundingSphere();
        result.push(inst);
      });

      const decalGeo = getRestoredTrunkContactDecalGeometry();
      const decalMat = getRestoredTrunkContactDecalMaterial();
      if (decalMat) {
        const decalInst = new THREE.InstancedMesh(decalGeo, decalMat, chunkPlacements.length);
        decalInst.name = `st-elmo-restored-${label}-v${variant}-decals-c${chunkKey}`;
        decalInst.castShadow = false;
        decalInst.receiveShadow = false;
        decalInst.frustumCulled = true;
        for (let i = 0; i < chunkPlacements.length; i += 1) {
          const p = chunkPlacements[i];
          const y = stElmoTerrainHeight(p.x, p.z) + 0.014;
          position.set(p.x, y, p.z);
          quaternion.setFromAxisAngle(axis, p.rotation || 0);
          const decalRadius = (prototype.footprintRadius || 0.6) * Math.max(p.scaleX, p.scaleZ) * 1.85;
          scale.set(decalRadius, 1.0, decalRadius);
          matrix.compose(position, quaternion, scale);
          decalInst.setMatrixAt(i, matrix);
        }
        decalInst.instanceMatrix.needsUpdate = true;
        decalInst.computeBoundingSphere();
        result.push(decalInst);
      }
    }
  }

  return result;
}

export default function StElmoRestoredTreeForest() {
  const pineGLTF = useGLTF(PINE_PATH);
  const mapleGLTF = useGLTF(MAPLE_PATH);

  const pinePrototype = useMemo(() => createNormalizedPrototype(pineGLTF.scene as THREE.Group), [pineGLTF]);
  const maplePrototypes = useMemo(() => createMaplePrototypes(mapleGLTF.scene as THREE.Group), [mapleGLTF]);

  const largePinePlacements = useMemo(
    () => [],
    [pinePrototype],
  );
  const forestPinePlacements = useMemo(() => makeForestTreePlacements().slice(0, 90), []);
  const maplePlacements = useMemo(
    () => maplePrototypes ? makeMapleTreePlacements(
      (maplePrototypes[0].footprintRadius + maplePrototypes[1].footprintRadius) * 0.5,
    ).slice(0, 32) : [],
    [maplePrototypes],
  );

  // The two pine populations use the exact same source model. Batch them into
  // one population before chunking so a chunk does not pay for duplicate draw calls.
  const allPinePlacements = useMemo(
    () => [...largePinePlacements, ...forestPinePlacements],
    [largePinePlacements, forestPinePlacements],
  );

  const restoredPines = useMemo(
    () => pinePrototype ? buildTreeInstances([pinePrototype], allPinePlacements, "pine") : [],
    [pinePrototype, allPinePlacements],
  );
  const maples = useMemo(
    () => maplePrototypes ? buildTreeInstances(maplePrototypes, maplePlacements, "maple") : [],
    [maplePrototypes, maplePlacements],
  );

  useEffect(() => {
    return () => {
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      for (const mesh of [...restoredPines, ...maples]) {
        geometries.add(mesh.geometry);
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => materials.add(m));
      }
      materials.forEach((material) => material.dispose());
      geometries.forEach((geometry) => geometry.dispose());
    };
  }, [restoredPines, maples]);

  return (
    <group name="st-elmo-restored-original-tree-forest">
      {restoredPines.map((mesh) => <primitive key={mesh.name} object={mesh} dispose={null} />)}
      {maples.map((mesh) => <primitive key={mesh.name} object={mesh} dispose={null} />)}
    </group>
  );
}

useGLTF.preload(PINE_PATH);
useGLTF.preload(MAPLE_PATH);
