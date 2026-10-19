"use client";

import * as THREE from "three";
import { useEffect, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import {
  stElmoTerrainHeight,
  trailCenterlineX,
  trailWidthAt,
  ForestInstancePlacement,
  makeLargeForestTreePlacements,
  makeForestTreePlacements,
  makeMapleTreePlacements,
} from "./StElmoLocationTerrain";
import {
  makeDeadwoodTrunkPlacements,
  TrunkPlacement,
} from "./StElmoDeadwood";

const PINE_LITTER_PATH = "/objects/case01/long-needle_pine_litter_ld_lod2.glb";
const BARK_DEBRIS_PATH = "/objects/case01/bark_debris_01_1k.gltf";

// [OPTIMIZATION: On-demand load] 
// [OPTIMIZATION: On-demand load] 

// Helper for deterministic pseudo-random numbers
function createPRNG(initialSeed: number) {
  let s = initialSeed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function isTooCloseToTrailCenter(x: number, z: number, clearance = 0.25): boolean {
  if (z < -142 || z > 4) return false;
  const pathX = trailCenterlineX(z);
  const t = Math.max(0, Math.min(1, (z + 142) / 144));
  const halfWidth = trailWidthAt(t) * 0.5;
  return Math.abs(x - pathX) < halfWidth + clearance;
}

// Landmark exclusion zones (clearings for lighthouse, house, shed, cemetery, etc.)
const EXCLUSION_CLEARINGS = [
  { x: 0, z: 25, radius: 26 },      // Lighthouse apron
  { x: -5, z: -10, radius: 22 },    // Keeper's house clearing
  { x: -18, z: 5, radius: 15 },     // West walkway
  { x: 18, z: 5, radius: 15 },      // East grounds
  { x: 72, z: -104, radius: 10 },   // Cemetery
  { x: -128, z: -91, radius: 13 },  // Ruins
  { x: 118, z: 27, radius: 13 },    // Cave
  { x: -104, z: -78, radius: 11 },  // Observation
  { x: 86, z: 10, radius: 11 },     // Landing
  { x: -52, z: -103, radius: 10 },  // Clearing
];

function isInsideExclusion(x: number, z: number, padding = 1.0): boolean {
  if (z < -142 || z > 12) return true;
  if (Math.abs(x) > 135) return true;
  if (z > -4 && Math.abs(x) < 118) return true; // ocean drop

  for (const zone of EXCLUSION_CLEARINGS) {
    const dx = x - zone.x;
    const dz = z - zone.z;
    if (dx * dx + dz * dz < (zone.radius + padding) * (zone.radius + padding)) {
      return true;
    }
  }
  return false;
}

// ---------------------------------------------------------------------------
// 4. LAYER 2: BARK DEBRIS (4 MESH VARIANTS)
// Target: ~500-650 instances across the 4 variants
// ---------------------------------------------------------------------------
type BarkPlacement = {
  x: number;
  z: number;
  rotation: number;
  scale: number;
  tiltX: number;
  tiltZ: number;
  variant: number; // 0..3
};

function makeBarkDebrisPlacements(
  trunks: TrunkPlacement[],
  conifers: ForestInstancePlacement[],
  maples: ForestInstancePlacement[],
): BarkPlacement[] {
  const rng = createPRNG(0x7D3E91);
  const placements: BarkPlacement[] = [];

  // A. Clustered around Layer 4 deadwood trunks (8-12 pieces per trunk along both flanks)
  for (const trunk of trunks) {
    const count = 8 + Math.floor(rng() * 5);
    for (let i = 0; i < count; i++) {
      const logT = (rng() - 0.5) * 3.2;
      const perpAngle = trunk.yaw + Math.PI / 2 + (rng() < 0.65 ? 0 : Math.PI);
      const dist = 0.35 + rng() * 1.5;
      const bx = trunk.x + Math.sin(trunk.yaw) * logT + Math.cos(perpAngle) * dist;
      const bz = trunk.z + Math.cos(trunk.yaw) * logT + Math.sin(perpAngle) * dist;
      if (isInsideExclusion(bx, bz, 0.2)) continue;
      if (isTooCloseToTrailCenter(bx, bz, 0.20)) continue;

      placements.push({
        x: bx,
        z: bz,
        rotation: rng() * Math.PI * 2,
        scale: 0.70 + rng() * 0.45,
        tiltX: (rng() - 0.5) * 0.15,
        tiltZ: (rng() - 0.5) * 0.15,
        variant: Math.floor(rng() * 4),
      });
    }
  }

    // B. Scattered near mature conifer bases
  for (let i = 0; i < conifers.length; i += 2) {
    if (rng() > 0.65) continue;
    const conifer = conifers[i];
    const count = 1 + (rng() < 0.4 ? 1 : 0);
    for (let k = 0; k < count; k++) {
      const angle = rng() * Math.PI * 2;
      const dist = 0.6 + rng() * 1.8;
      const bx = conifer.x + Math.cos(angle) * dist;
      const bz = conifer.z + Math.sin(angle) * dist;
      if (isInsideExclusion(bx, bz, 0.2)) continue;
      if (isTooCloseToTrailCenter(bx, bz, 0.20)) continue;

      placements.push({
        x: bx,
        z: bz,
        rotation: rng() * Math.PI * 2,
        scale: 0.65 + rng() * 0.45,
        tiltX: (rng() - 0.5) * 0.10,
        tiltZ: (rng() - 0.5) * 0.10,
        variant: Math.floor(rng() * 4),
      });
    }
  }

  // C. Occasional bark debris and twigs under maples
  for (let i = 0; i < maples.length; i++) {
    if (rng() > 0.55) continue;
    const m = maples[i];
    const angle = rng() * Math.PI * 2;
    const dist = 0.8 + rng() * 1.8;
    const bx = m.x + Math.cos(angle) * dist;
    const bz = m.z + Math.sin(angle) * dist;
    if (isInsideExclusion(bx, bz, 0.2)) continue;
    if (isTooCloseToTrailCenter(bx, bz, 0.20)) continue;

    placements.push({
      x: bx,
      z: bz,
      rotation: rng() * Math.PI * 2,
      scale: 0.60 + rng() * 0.40,
      tiltX: (rng() - 0.5) * 0.10,
      tiltZ: (rng() - 0.5) * 0.10,
      variant: Math.floor(rng() * 4),
    });
  }

  // D. Broad woodland floor bark fragments & twigs across wooded interior
  const targetTotal = 450;
  let attempts = 0;
  while (placements.length < targetTotal && attempts < 3500) {
    attempts++;
    const bx = -112 + rng() * 224;
    const bz = -138 + rng() * 128;
    if (isInsideExclusion(bx, bz, 0.3)) continue;
    if (isTooCloseToTrailCenter(bx, bz, 0.20)) continue;

    placements.push({
      x: bx,
      z: bz,
      rotation: rng() * Math.PI * 2,
      scale: 0.55 + rng() * 0.38,
      tiltX: (rng() - 0.5) * 0.10,
      tiltZ: (rng() - 0.5) * 0.10,
      variant: Math.floor(rng() * 4),
    });
  }

  return placements;
}

// ---------------------------------------------------------------------------
// 5. LAYER 1: LONG-NEEDLE PINE LITTER
// Target: ~1100-1300 instances
// ---------------------------------------------------------------------------
type PineLitterPlacement = {
  x: number;
  z: number;
  rotation: number;
  scaleXZ: number;
  scaleY: number;
};

function makePineLitterPlacements(
  conifersLarge: ForestInstancePlacement[],
  conifersSmall: ForestInstancePlacement[],
  maples: ForestInstancePlacement[],
  trunks: TrunkPlacement[],
): PineLitterPlacement[] {
  const rngNeedles = createPRNG(0x1B8E4F);
  const placements: PineLitterPlacement[] = [];

  // Check if position is beneath deciduous maples (skip pine needles under maples)
  const isUnderMaple = (x: number, z: number) =>
    maples.some((m) => Math.hypot(x - m.x, z - m.z) < 3.2);

  // A. Heaviest around mature TREE2243 conifer bases (1-3 patches per eligible conifer)
  for (let i = 0; i < conifersLarge.length; i++) {
    if (rngNeedles() > 0.75) continue;
    const c = conifersLarge[i];
    const clusterCount = 1 + Math.floor(rngNeedles() * 3);
    for (let k = 0; k < clusterCount; k++) {
      const angle = rngNeedles() * Math.PI * 2;
      const dist = 0.5 + rngNeedles() * 2.2;
      const lx = c.x + Math.cos(angle) * dist;
      const lz = c.z + Math.sin(angle) * dist;

      if (isUnderMaple(lx, lz)) continue;
      if (isInsideExclusion(lx, lz, 0.2)) continue;
      if (isTooCloseToTrailCenter(lx, lz, 0.20)) continue;

      placements.push({
        x: lx,
        z: lz,
        rotation: rngNeedles() * Math.PI * 2,
        scaleXZ: 0.85 + rngNeedles() * 0.55,
        scaleY: 0.70 + rngNeedles() * 0.35,
      });
    }
  }

  // B. Moderate under TREE243 conifers
  for (let i = 0; i < conifersSmall.length; i += 5) {
    if (rngNeedles() > 0.65) continue;
    const c = conifersSmall[i];
    const angle = rngNeedles() * Math.PI * 2;
    const dist = 0.5 + rngNeedles() * 1.4;
    const lx = c.x + Math.cos(angle) * dist;
    const lz = c.z + Math.sin(angle) * dist;

    if (isUnderMaple(lx, lz)) continue;
    if (isInsideExclusion(lx, lz, 0.2)) continue;
    if (isTooCloseToTrailCenter(lx, lz, 0.20)) continue;

    placements.push({
      x: lx,
      z: lz,
      rotation: rngNeedles() * Math.PI * 2,
      scaleXZ: 0.70 + rngNeedles() * 0.40,
      scaleY: 0.65 + rngNeedles() * 0.30,
    });
  }

  // B. Sheltered accumulation near fallen deadwood trunks (3-5 patches per trunk)
  for (const trunk of trunks) {
    const count = 3 + Math.floor(rngNeedles() * 3);
    for (let k = 0; k < count; k++) {
      const logT = (rngNeedles() - 0.5) * 3.0;
      const perpAngle = trunk.yaw + Math.PI / 2 + (rngNeedles() < 0.7 ? 0 : Math.PI);
      const dist = 0.4 + rngNeedles() * 0.9;
      const lx = trunk.x + Math.sin(trunk.yaw) * logT + Math.cos(perpAngle) * dist;
      const lz = trunk.z + Math.cos(trunk.yaw) * logT + Math.sin(perpAngle) * dist;

      if (isUnderMaple(lx, lz)) continue;
      if (isInsideExclusion(lx, lz, 0.2)) continue;
      if (isTooCloseToTrailCenter(lx, lz, 0.20)) continue;

      placements.push({
        x: lx,
        z: lz,
        rotation: trunk.yaw + (rngNeedles() - 0.5) * 0.5,
        scaleXZ: 1.05 + rngNeedles() * 0.40,
        scaleY: 0.85 + rngNeedles() * 0.25,
      });
    }
  }

    // D. Broad woodland floor accumulation clusters (70 organic clusters) & beds
  const clusterCount = 70;
  for (let c = 0; c < clusterCount; c++) {
    const cx = -108 + rngNeedles() * 216;
    const cz = -136 + rngNeedles() * 124;
    if (isInsideExclusion(cx, cz, 1.0)) continue;
    if (isUnderMaple(cx, cz)) continue;

    const patchesPerCluster = 3 + Math.floor(rngNeedles() * 4); // 3-6 patches
    for (let p = 0; p < patchesPerCluster; p++) {
      const angle = rngNeedles() * Math.PI * 2;
      const dist = 0.3 + rngNeedles() * 2.2;
      const lx = cx + Math.cos(angle) * dist;
      const lz = cz + Math.sin(angle) * dist;

      if (isUnderMaple(lx, lz)) continue;
      if (isInsideExclusion(lx, lz, 0.2)) continue;
      if (isTooCloseToTrailCenter(lx, lz, 0.20)) continue;

      placements.push({
        x: lx,
        z: lz,
        rotation: rngNeedles() * Math.PI * 2,
        scaleXZ: 0.80 + rngNeedles() * 0.50,
        scaleY: 0.68 + rngNeedles() * 0.32,
      });
    }
  }

  // E. Continuous scattered floor beds to reach target ~700
  const targetTotal = 700;
  let attempts = 0;
  while (placements.length < targetTotal && attempts < 4000) {
    attempts++;
    const lx = -110 + rngNeedles() * 220;
    const lz = -138 + rngNeedles() * 128;

    if (isUnderMaple(lx, lz)) continue;
    if (isInsideExclusion(lx, lz, 0.3)) continue;
    if (isTooCloseToTrailCenter(lx, lz, 0.20)) continue;

    placements.push({
      x: lx,
      z: lz,
      rotation: rngNeedles() * Math.PI * 2,
      scaleXZ: 0.75 + rngNeedles() * 0.45,
      scaleY: 0.65 + rngNeedles() * 0.30,
    });
  }

  return placements;
}

// ---------------------------------------------------------------------------
// MAIN COMPONENT: StElmoForestLitter
// ---------------------------------------------------------------------------
export default function StElmoForestLitter() {
  // Load models
  const pineLitterGLTF = useGLTF(PINE_LITTER_PATH);
  const barkDebrisGLTF = useGLTF(BARK_DEBRIS_PATH);

  // Retrieve authoritative tree positions
  const largeConifers = useMemo(() => makeLargeForestTreePlacements(0.35), []);
  const smallConifers = useMemo(() => makeForestTreePlacements(), []);
  const maples = useMemo(() => makeMapleTreePlacements(0.35), []);

  // Shared deadwood and root locations so fine litter clusters around visible logs and roots
  const trunkPlacements = useMemo(() => makeDeadwoodTrunkPlacements(), []);
  const barkPlacements = useMemo(
    () => makeBarkDebrisPlacements(trunkPlacements, largeConifers, maples),
    [trunkPlacements, largeConifers, maples],
  );
  const pineLitterPlacements = useMemo(
    () => makePineLitterPlacements(largeConifers, smallConifers, maples, trunkPlacements),
    [largeConifers, smallConifers, maples, trunkPlacements],
  );

  // -------------------------------------------------------------------------
  // LAYER 1: PINE LITTER INSTANCED MESHES
  // -------------------------------------------------------------------------
  const pineLitterMeshes = useMemo(() => {
    const scene = pineLitterGLTF.scene;
    const meshes: { mesh: THREE.Mesh; instanced: THREE.InstancedMesh }[] = [];

    scene.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh && m.geometry && m.material) {
        // Pine litter meshes in the GLB are oriented in raw Z-up space; the parent
        // node in the GLB scene had a -90 deg X-rotation. We bake that rotation
        // directly into the cloned BufferGeometry so instances lie flat horizontally.
        const geom = m.geometry.clone();
        geom.rotateX(-Math.PI / 2);
        geom.computeBoundingBox();
        geom.computeBoundingSphere();

        const mat = (Array.isArray(m.material) ? m.material[0] : m.material).clone() as THREE.MeshStandardMaterial;
        // Wetness tuning
        mat.color.multiplyScalar(0.78);
        mat.roughness = Math.max(0.48, mat.roughness * 0.72);
        mat.transparent = false;
        mat.alphaTest = 0.35;
        mat.depthWrite = true;
        mat.depthTest = true;
        mat.side = THREE.DoubleSide;

        const instanced = new THREE.InstancedMesh(geom, mat, pineLitterPlacements.length);
        instanced.name = `st-elmo-pine-litter-${m.name}`;
        instanced.castShadow = false;
        instanced.receiveShadow = true;
        meshes.push({ mesh: m, instanced });
      }
    });

    const mat4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const sca = new THREE.Vector3();
    const euler = new THREE.Euler();

    pineLitterPlacements.forEach((p, idx) => {
      // Pine needle contact: sit flush on terrain surface (+0.008m to avoid z-fighting with meadow)
      const y = stElmoTerrainHeight(p.x, p.z) + 0.008;
      pos.set(p.x, y, p.z);
      euler.set(0, p.rotation, 0);
      quat.setFromEuler(euler);
      sca.set(p.scaleXZ, p.scaleY, p.scaleXZ);
      mat4.compose(pos, quat, sca);

      for (const item of meshes) {
        item.instanced.setMatrixAt(idx, mat4);
      }
    });

    for (const item of meshes) {
      item.instanced.instanceMatrix.needsUpdate = true;
      item.instanced.computeBoundingSphere();
    }

    return meshes.map((item) => item.instanced);
  }, [pineLitterGLTF, pineLitterPlacements]);

  // -------------------------------------------------------------------------
  // LAYER 2: BARK DEBRIS INSTANCED MESHES (4 VARIANTS)
  // -------------------------------------------------------------------------
  const barkDebrisMeshes = useMemo(() => {
    const scene = barkDebrisGLTF.scene;
    // Find the 4 bark mesh variants
    const variantMeshes: THREE.Mesh[] = [];
    scene.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh && m.geometry && m.material) {
        variantMeshes.push(m);
      }
    });

    if (!variantMeshes.length) return [];

    // Clone and tune material with wetness
    const baseMat = (Array.isArray(variantMeshes[0].material)
      ? variantMeshes[0].material[0]
      : variantMeshes[0].material
    ).clone() as THREE.MeshStandardMaterial;
    baseMat.color.multiplyScalar(0.72);
    baseMat.roughness = Math.max(0.46, baseMat.roughness * 0.68);

    // Group placements by variant
    const groups: BarkPlacement[][] = [[], [], [], []];
    barkPlacements.forEach((p) => {
      const v = Math.max(0, Math.min(3, p.variant));
      groups[v].push(p);
    });

    const mat4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const sca = new THREE.Vector3();
    const euler = new THREE.Euler();

    const result: THREE.InstancedMesh[] = [];

    variantMeshes.forEach((mesh, vIdx) => {
      const items = groups[vIdx] || [];
      if (!items.length) return;

      const instanced = new THREE.InstancedMesh(mesh.geometry, baseMat, items.length);
      instanced.castShadow = false;
      instanced.receiveShadow = true;

      items.forEach((p, idx) => {
        // Bark debris is slightly embedded in forest floor (-0.015m)
        const y = stElmoTerrainHeight(p.x, p.z) - 0.015;
        pos.set(p.x, y, p.z);
        euler.set(p.tiltX, p.rotation, p.tiltZ);
        quat.setFromEuler(euler);
        sca.set(p.scale, p.scale, p.scale);
        mat4.compose(pos, quat, sca);
        instanced.setMatrixAt(idx, mat4);
      });

      instanced.instanceMatrix.needsUpdate = true;
      instanced.computeBoundingSphere();
      result.push(instanced);
    });

    return result;
  }, [barkDebrisGLTF, barkPlacements]);

  // These InstancedMesh objects cross an explicit dispose={null} primitive boundary.
  // Their ownership is split:
  //   - pine litter: component-owned cloned geometry + cloned material
  //   - bark debris: shared GLTF geometry + component-owned cloned material
  // Never dispose the cached GLTF geometries or their source materials/textures.
  useEffect(() => {
    return () => {
      const pineGeometries = new Set<THREE.BufferGeometry>();
      const pineMaterials = new Set<THREE.Material>();

      for (const mesh of pineLitterMeshes) {
        pineGeometries.add(mesh.geometry);
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        materials.forEach((material) => pineMaterials.add(material));
      }

      pineGeometries.forEach((geometry) => geometry.dispose());
      pineMaterials.forEach((material) => material.dispose());

      const barkMaterials = new Set<THREE.Material>();
      for (const mesh of barkDebrisMeshes) {
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        materials.forEach((material) => barkMaterials.add(material));
      }
      barkMaterials.forEach((material) => material.dispose());
    };
  }, [pineLitterMeshes, barkDebrisMeshes]);

  // Grounding & instance count validation logger
  useEffect(() => {
    console.log(
      `[FOREST LITTER PASS VALIDATION] Loaded:
- Layer 1 (Pine Needle Beds): ${pineLitterPlacements.length} instances
- Layer 2 (Bark Debris): ${barkPlacements.length} instances`,
    );
  }, [pineLitterPlacements, barkPlacements]);

  return (
    <group name="st-elmo-forest-floor-litter-system">
      {/* Layer 1: Long-needle pine litter */}
      <group name="st-elmo-litter-layer1-pine-needles">
        {pineLitterMeshes.map((mesh, i) => (
          <primitive key={`pine-litter-${i}`} object={mesh} dispose={null} />
        ))}
      </group>

      {/* Layer 2: Bark debris */}
      <group name="st-elmo-litter-layer2-bark-debris">
        {barkDebrisMeshes.map((mesh, i) => (
          <primitive key={`bark-debris-${i}`} object={mesh} dispose={null} />
        ))}
      </group>
    </group>
  );
}
