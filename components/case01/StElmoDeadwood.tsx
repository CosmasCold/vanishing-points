"use client";

import * as THREE from "three";
import { useEffect, useMemo } from "react";
import { useGLTF, useTexture } from "@react-three/drei";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  stElmoTerrainHeight,
  trailCenterlineX,
  getTrailBounds,
  applyStElmoMossShader,
  type StElmoMossMaps,
} from "./StElmoLocationTerrain";
import { sharedStaticDepthMaterial } from "./StElmoExteriorWeathering";
import { initAssetLoadingManager } from "@/lib/case01/assetUrlResolver";

const DRY_BRANCHES_PATH = "/objects/case01/dry_branches_medium_01_1k.gltf";
const TREE_STUMP_PATH = "/objects/case01/tree_stump_02_1k.gltf";
const BRANCH_DIFFUSE_PATH = "/objects/case01/dry_branches_medium_01_diff_1k.jpg";
const BRANCH_NORMAL_PATH = "/objects/case01/dry_branches_medium_01_nor_gl_1k.jpg";
const BRANCH_ARM_PATH = "/objects/case01/dry_branches_medium_01_arm_1k.jpg";
const STUMP_DIFFUSE_PATH = "/objects/case01/tree_stump_02_diff_1k.jpg";
const STUMP_NORMAL_PATH = "/objects/case01/tree_stump_02_nor_gl_1k.jpg";
const STUMP_ARM_PATH = "/objects/case01/tree_stump_02_arm_1k.jpg";

initAssetLoadingManager();

// [OPTIMIZATION: On-demand load] 
// [OPTIMIZATION: On-demand load] 

// Deterministic PRNG
function createPRNG(initialSeed: number) {
  let s = initialSeed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Landmark exclusion clearings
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
  { x: 30, z: -31, radius: 9 },     // Shed
];

function isInsideExclusion(x: number, z: number, padding = 1.0): boolean {
  if (z < -142 || z > 4) return true; // Keep off ocean frontage and extreme limits
  if (Math.abs(x) > 132) return true;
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
// TYPES
// ---------------------------------------------------------------------------
export type TrunkPlacement = {
  x: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  scale: number;
  scaleXZ?: number;
  scaleY?: number;
  variant?: 0 | 1 | 2 | 3;
  type?: 1 | 2;
};

export type StumpPlacement = {
  x: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  scale: number;
};

export type BranchPlacement = {
  x: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  scale: number;
  variant: 0 | 1 | 2;
  burial?: number;
};

// ---------------------------------------------------------------------------
// 1. DEAD STANDING TREES PLACEMENTS (Target: 35-50, Actual: 45)
// Upright snags & broken standing trunks distributed throughout the woodland
// and across the three side hills. All instances stand upright: pitch=0, roll=0.
// ---------------------------------------------------------------------------
export const DEADWOOD_TRUNK_ANCHORS: TrunkPlacement[] = [];

export function makeDeadwoodTrunkPlacements(): TrunkPlacement[] {
  return [];
}

// ---------------------------------------------------------------------------
// 2. TREE STUMPS PLACEMENTS (Target: 25-40)
// ---------------------------------------------------------------------------
export const STUMP_ANCHORS: StumpPlacement[] = [
  // Visible abandoned trailside stumps (trailhead stump removed)
  { x: 4.2, z: -125, yaw: -0.5, pitch: -0.02, roll: 0.02, scale: 1.05 },
  { x: -4.5, z: -108, yaw: 0.8, pitch: 0.03, roll: 0.01, scale: 1.10 },
  { x: 4.6, z: -92, yaw: -0.3, pitch: -0.01, roll: -0.02, scale: 0.90 },
  { x: -4.0, z: -76, yaw: 1.1, pitch: 0.02, roll: -0.01, scale: 1.00 },
  { x: 5.0, z: -58, yaw: -0.8, pitch: -0.02, roll: 0.03, scale: 1.15 },
  { x: -3.6, z: -45, yaw: 0.4, pitch: 0.01, roll: -0.02, scale: 0.85 },
  { x: 4.2, z: -35, yaw: -0.6, pitch: -0.03, roll: 0.02, scale: 1.05 },

  // Three side hills & ridges
  { x: -78, z: -50, yaw: 0.4, pitch: 0.02, roll: -0.02, scale: 1.05 },
  { x: 82, z: -52, yaw: -0.5, pitch: 0.02, roll: 0.01, scale: 1.05 },
  { x: -112, z: -88, yaw: 0.3, pitch: 0.02, roll: -0.02, scale: 1.10 },
  { x: 115, z: -86, yaw: -0.4, pitch: -0.02, roll: 0.02, scale: 1.05 },

  // Woodland interior & pockets
  { x: -22, z: -112, yaw: 0.3, pitch: 0.02, roll: 0.01, scale: 1.15 },
  { x: 18, z: -115, yaw: -0.7, pitch: -0.02, roll: 0.02, scale: 0.90 },
  { x: -75, z: -72, yaw: 0.5, pitch: 0.01, roll: -0.02, scale: 1.05 },
  { x: -92, z: -65, yaw: -0.4, pitch: -0.03, roll: 0.01, scale: 1.20 },
  { x: -48, z: -68, yaw: 0.9, pitch: 0.02, roll: 0.03, scale: 1.00 },
  { x: 42, z: -78, yaw: -0.2, pitch: -0.01, roll: -0.02, scale: 1.10 },
  { x: 74, z: -62, yaw: 0.6, pitch: 0.02, roll: -0.01, scale: 0.85 },
  { x: -82, z: -42, yaw: -0.8, pitch: -0.02, roll: 0.03, scale: 1.05 },
  { x: 52, z: -55, yaw: 0.1, pitch: 0.01, roll: -0.02, scale: 0.95 },
  { x: -32, z: -48, yaw: -0.5, pitch: -0.03, roll: 0.02, scale: 1.15 },
  { x: 22, z: -42, yaw: 0.7, pitch: 0.02, roll: -0.01, scale: 0.90 },
  { x: -62, z: -92, yaw: -0.3, pitch: -0.01, roll: 0.03, scale: 1.20 },
  { x: 62, z: -88, yaw: 0.4, pitch: 0.03, roll: -0.02, scale: 1.00 },
  { x: -108, z: -82, yaw: -0.6, pitch: -0.02, roll: 0.01, scale: 1.10 },
  { x: 92, z: -70, yaw: 0.8, pitch: 0.01, roll: -0.02, scale: 0.95 },
  { x: -28, z: -125, yaw: -0.2, pitch: -0.02, roll: 0.03, scale: 1.05 },
  { x: 38, z: -125, yaw: 0.5, pitch: 0.02, roll: -0.01, scale: 1.00 },
  { x: -118, z: -50, yaw: -0.9, pitch: -0.03, roll: 0.02, scale: 1.10 },
  { x: 110, z: -68, yaw: 0.3, pitch: 0.01, roll: -0.02, scale: 0.90 },
  { x: -55, z: -115, yaw: -0.4, pitch: -0.01, roll: 0.03, scale: 1.15 },
  { x: 58, z: -110, yaw: 0.6, pitch: 0.02, roll: -0.01, scale: 1.00 },
  { x: -85, z: -98, yaw: -0.7, pitch: -0.02, roll: 0.02, scale: 1.05 },
  { x: 88, z: -90, yaw: 0.2, pitch: 0.03, roll: -0.02, scale: 0.95 },
  { x: -15, z: -60, yaw: -0.5, pitch: -0.01, roll: 0.01, scale: 1.10 },
  { x: 16, z: -75, yaw: 0.8, pitch: 0.02, roll: -0.02, scale: 1.05 },
  { x: -70, z: -55, yaw: -0.3, pitch: -0.02, roll: 0.02, scale: 0.90 },
  { x: 68, z: -50, yaw: 0.5, pitch: 0.01, roll: -0.01, scale: 1.00 },
];

export function makeTreeStumpPlacements(): StumpPlacement[] {
  const trailheadZ = -124.8;
  const trailheadX = trailCenterlineX(trailheadZ);
  let nearestIndex = -1;
  let nearestDistance = Infinity;

  STUMP_ANCHORS.forEach((s, index) => {
    if (isInsideExclusion(s.x, s.z, 0.5)) return;
    const distance = Math.hypot(s.x - trailheadX, s.z - trailheadZ);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestIndex = index;
    }
  });

  return STUMP_ANCHORS.filter((s, index) =>
    !isInsideExclusion(s.x, s.z, 0.5) &&
    !(index === nearestIndex && nearestDistance < 9.0),
  );
}

// ---------------------------------------------------------------------------
// 3. DRY BRANCHES PLACEMENTS (Target: 250-450)
// ---------------------------------------------------------------------------
export function makeDryBranchPlacements(
  trunks: TrunkPlacement[],
  stumps: StumpPlacement[],
): BranchPlacement[] {
  const rng = createPRNG(0x3B8E17);
  const branches: BranchPlacement[] = [];

  // A. Trunk flanks (3-6 branches along fallen nurse logs)
  for (const t of trunks) {
    const count = 4 + Math.floor(rng() * 3);
    for (let i = 0; i < count; i++) {
      const logT = (rng() - 0.5) * 4.0;
      const perp = t.yaw + Math.PI / 2 + (rng() < 0.5 ? 0 : Math.PI);
      const dist = 0.35 + rng() * 1.2;
      const bx = t.x + Math.sin(t.yaw) * logT + Math.cos(perp) * dist;
      const bz = t.z + Math.cos(t.yaw) * logT + Math.sin(perp) * dist;
      if (isInsideExclusion(bx, bz, 0.2)) continue;

      branches.push({
        x: bx,
        z: bz,
        yaw: rng() * Math.PI * 2,
        pitch: (rng() - 0.5) * 0.15,
        roll: (rng() - 0.5) * 0.15,
        scale: 0.75 + rng() * 0.50,
        variant: Math.floor(rng() * 3) as 0 | 1 | 2,
        burial: 0.01 + rng() * 0.03,
      });
    }
  }

  // B. Stump & root pockets (2-3 branches around stumps and roots)
  for (const s of stumps) {
    const count = 2 + Math.floor(rng() * 2);
    for (let i = 0; i < count; i++) {
      const angle = rng() * Math.PI * 2;
      const dist = 0.6 + rng() * 1.1;
      const bx = s.x + Math.cos(angle) * dist;
      const bz = s.z + Math.sin(angle) * dist;
      if (isInsideExclusion(bx, bz, 0.2)) continue;

      branches.push({
        x: bx,
        z: bz,
        yaw: rng() * Math.PI * 2,
        pitch: (rng() - 0.5) * 0.14,
        roll: (rng() - 0.5) * 0.14,
        scale: 0.70 + rng() * 0.45,
        variant: Math.floor(rng() * 3) as 0 | 1 | 2,
        burial: 0.008 + rng() * 0.025,
      });
    }
  }

  // C. Abandoned Trail Intrusion (30-45 branches crossing or lying across the old path)
  for (let z = -135; z < 0; z += 3.2) {
    if (rng() > 0.70) continue;
    const bounds = getTrailBounds(z);
    const halfWidth = (bounds.leftHalfWidth + bounds.rightHalfWidth) * 0.5;
    const offset = (rng() - 0.5) * (halfWidth * 1.8);
    const bx = bounds.cx + offset;
    const bz = z + (rng() - 0.5) * 1.5;

    branches.push({
      x: bx,
      z: bz,
      yaw: rng() * Math.PI * 2,
      pitch: (rng() - 0.5) * 0.10,
      roll: (rng() - 0.5) * 0.10,
      scale: 0.60 + rng() * 0.45,
      variant: Math.floor(rng() * 3) as 0 | 1 | 2,
      burial: 0.008 + rng() * 0.02,
    });
  }

  // D. 25 Deadwood Pockets (3-5 branches per pocket)
  const pocketCenters = [
    { x: -18, z: -128 }, { x: 14, z: -120 }, { x: -35, z: -105 }, { x: 25, z: -102 },
    { x: -58, z: -95 }, { x: 48, z: -90 }, { x: -75, z: -85 }, { x: 68, z: -80 },
    { x: -25, z: -78 }, { x: 32, z: -72 }, { x: -48, z: -62 }, { x: 55, z: -60 },
    { x: -85, z: -55 }, { x: 78, z: -52 }, { x: -62, z: -45 }, { x: 42, z: -42 },
    { x: -105, z: -70 }, { x: 95, z: -65 }, { x: -112, z: -48 }, { x: 88, z: -45 },
    { x: -28, z: -52 }, { x: 18, z: -50 }, { x: -42, z: -118 }, { x: 35, z: -112 },
    { x: -92, z: -90 },
  ];

  for (const p of pocketCenters) {
    const count = 3 + Math.floor(rng() * 3);
    for (let i = 0; i < count; i++) {
      const angle = rng() * Math.PI * 2;
      const dist = 0.4 + rng() * 2.2;
      const bx = p.x + Math.cos(angle) * dist;
      const bz = p.z + Math.sin(angle) * dist;
      if (isInsideExclusion(bx, bz, 0.2)) continue;

      branches.push({
        x: bx,
        z: bz,
        yaw: rng() * Math.PI * 2,
        pitch: (rng() - 0.5) * 0.16,
        roll: (rng() - 0.5) * 0.16,
        scale: 0.70 + rng() * 0.55,
        variant: Math.floor(rng() * 3) as 0 | 1 | 2,
        burial: 0.01 + rng() * 0.035,
      });
    }
  }

  // E. Broad woodland floor scatter to fill clean gaps (Target total ~350)
  const targetTotal = 350;
  let attempts = 0;    while (branches.length < targetTotal && attempts < 2500) {
      attempts++;
      const bx = -118 + rng() * 236;
      const bz = -138 + rng() * 135;
      if (isInsideExclusion(bx, bz, 0.4)) continue;

    branches.push({
      x: bx,
      z: bz,
      yaw: rng() * Math.PI * 2,
      pitch: (rng() - 0.5) * 0.12,
      roll: (rng() - 0.5) * 0.12,
      scale: 0.65 + rng() * 0.45,
      variant: Math.floor(rng() * 3) as 0 | 1 | 2,
      burial: 0.008 + rng() * 0.025,
    });
  }

  return branches;
}

// ---------------------------------------------------------------------------
// MAIN COMPONENT: StElmoDeadwood
// ---------------------------------------------------------------------------
export default function StElmoDeadwood({
  mossMaps,
  forestFloorMaterial,
}: {
  mossMaps?: StElmoMossMaps;
  forestFloorMaterial?: THREE.MeshStandardMaterial;
} = {}) {
  const branchGLTF = useGLTF(DRY_BRANCHES_PATH);
  const stumpGLTF = useGLTF(TREE_STUMP_PATH);

  const [
    branchDiffuseSource,
    branchNormalSource,
    stumpDiffuseSource,
    stumpNormalSource,
  ] = useTexture([
    BRANCH_DIFFUSE_PATH,
    BRANCH_NORMAL_PATH,
    STUMP_DIFFUSE_PATH,
    STUMP_NORMAL_PATH,
  ]);

  // useTexture returns cached textures. Clone them before configuring or
  // assigning them to component-owned materials so this component never
  // mutates the Drei texture cache.
  const ownedTextures = useMemo(() => {
    const branchDiffuse = branchDiffuseSource.clone();
    const branchNormal = branchNormalSource.clone();
    const stumpDiffuse = stumpDiffuseSource.clone();
    const stumpNormal = stumpNormalSource.clone();

    branchDiffuse.colorSpace = THREE.SRGBColorSpace;
    stumpDiffuse.colorSpace = THREE.SRGBColorSpace;
    branchNormal.colorSpace = THREE.NoColorSpace;
    stumpNormal.colorSpace = THREE.NoColorSpace;

    for (const tex of [branchDiffuse, branchNormal, stumpDiffuse, stumpNormal]) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.needsUpdate = true;
    }

    return { branchDiffuse, branchNormal, stumpDiffuse, stumpNormal };
  }, [branchDiffuseSource, branchNormalSource, stumpDiffuseSource, stumpNormalSource]);

  const { branchDiffuse, branchNormal, stumpDiffuse, stumpNormal } = ownedTextures;

  useEffect(() => {
    return () => {
      if (ownedTextures) {
        ownedTextures.branchDiffuse?.dispose();
        ownedTextures.branchNormal?.dispose();
        ownedTextures.stumpDiffuse?.dispose();
        ownedTextures.stumpNormal?.dispose();
      }
    };
  }, [ownedTextures]);

  const trunkPlacements = useMemo(() => makeDeadwoodTrunkPlacements(), []);
  const stumpPlacements = useMemo(() => makeTreeStumpPlacements(), []);
  const branchPlacements = useMemo(
    () => makeDryBranchPlacements(trunkPlacements, stumpPlacements),
    [trunkPlacements, stumpPlacements],
  );

  // 1. DRY BRANCHES INSTANCED MESHES (3 variants)
  const branchMeshes = useMemo(() => {
    const scene = branchGLTF.scene;
    const meshes: THREE.Mesh[] = [];
    scene.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh && m.geometry && m.material) meshes.push(m);
    });

    if (meshes.length < 3) return [];
    // Sort deterministically by node/mesh name
    meshes.sort((a, b) => (a.name || "").localeCompare(b.name || ""));

    // Prepare geometries with base at Y = 0
    const geometries = meshes.map((m) => {
      const g = m.geometry.clone();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (g as any).stElmoOwnedByDeadwood = true;
      g.computeBoundingBox();
      const minY = g.boundingBox ? g.boundingBox.min.y : 0;
      g.translate(0, -minY, 0);
      g.computeBoundingBox();
      g.computeBoundingSphere();
      return g;
    });

    const result: THREE.InstancedMesh[] = [];
    const mat4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const sca = new THREE.Vector3();
    const euler = new THREE.Euler();

    // Share a single PBR material instance across all 3 dry branch variants
    const rawMat = meshes[0]?.material;
    const branchMat = ((Array.isArray(rawMat) ? rawMat[0] : rawMat) as THREE.MeshStandardMaterial).clone();
    branchMat.map = branchDiffuse;
    branchMat.normalMap = branchNormal;
    branchMat.roughnessMap = null;
    branchMat.metalnessMap = null;
    branchMat.aoMap = null;
    branchMat.color.setRGB(1, 1, 1);
    branchMat.roughness = 0.88;
    branchMat.metalness = 0.02;

    const DEADWOOD_CHUNK_SIZE = 35;

    for (let v = 0; v < 3; v++) {
      const items = branchPlacements.filter((b) => b.variant === v);
      if (!items.length) continue;

      const chunkMap = new Map<string, typeof items>();
      for (let i = 0; i < items.length; i++) {
        const p = items[i];
        const key = `${Math.floor(p.x / DEADWOOD_CHUNK_SIZE)}_${Math.floor(p.z / DEADWOOD_CHUNK_SIZE)}`;
        let list = chunkMap.get(key);
        if (!list) {
          list = [];
          chunkMap.set(key, list);
        }
        list.push(p);
      }

      for (const [chunkKey, chunkItems] of chunkMap.entries()) {
        const inst = new THREE.InstancedMesh(geometries[v], branchMat, chunkItems.length);
        inst.name = `st-elmo-dry-branch-var-${v}-c${chunkKey}`;
        inst.castShadow = false;
        inst.receiveShadow = true;
        inst.frustumCulled = true;
        inst.customDepthMaterial = sharedStaticDepthMaterial;

        chunkItems.forEach((p, idx) => {
          // Variable burial into needle litter / hummocks
          const y = stElmoTerrainHeight(p.x, p.z) - (p.burial ?? 0.015);
          pos.set(p.x, y, p.z);
          euler.set(p.pitch, p.yaw, p.roll);
          quat.setFromEuler(euler);
          sca.set(p.scale, p.scale, p.scale);
          mat4.compose(pos, quat, sca);
          inst.setMatrixAt(idx, mat4);
        });

        inst.instanceMatrix.needsUpdate = true;
        inst.computeBoundingBox();
        inst.computeBoundingSphere();
        // Static deadwood branches: pin to VRAM.
        inst.instanceMatrix.setUsage(THREE.StaticDrawUsage);
        result.push(inst);
      }
    }

    return result;
  }, [branchGLTF, branchPlacements, branchDiffuse, branchNormal]);

  // 2. TREE STUMP INSTANCED MESHES
  //
  // Keep the original GLTF PBR material intact, then make three cloned
  // weathering tiers. Each tier gets the Moss01A shader only when moss maps
  // are available. Stumps are grouped into separate InstancedMeshes so each
  // tier can have its own coverage without changing the source asset.
  const stumpMeshes = useMemo(() => {
    let sourceMesh: THREE.Mesh | null = null;

    stumpGLTF.scene.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (!sourceMesh && m.isMesh && m.geometry && m.material) {
        sourceMesh = m;
      }
    });

    if (!sourceMesh) return [];

    const sm = sourceMesh as THREE.Mesh;      const geom = sm.geometry.clone();
    geom.stElmoOwnedByDeadwood = true;
    geom.computeBoundingBox();

    const minY = geom.boundingBox?.min.y ?? 0;
    geom.translate(0, -minY, 0);
    geom.computeBoundingBox();
    geom.computeBoundingSphere();

    const stumpHeight = geom.boundingBox?.max.y ?? 0.522;

    const rawStumpMat = (
      Array.isArray(sm.material) ? sm.material[0] : sm.material
    ) as THREE.MeshStandardMaterial;

    if (!rawStumpMat) return [];

    const tierConfigs = [
      // Young stump, light moss
      {
        coverage: 0.24,
        scale: 0.12,
        vertical: 0.25,
        colorMult: 0.98,
        roughness: 0.65,
        embedRatio: 0.10,
      },
      // Typical old-growth stump
      {
        coverage: 0.34,
        scale: 0.11,
        vertical: 0.33,
        colorMult: 0.90,
        roughness: 0.68,
        embedRatio: 0.13,
      },
      // Older damp stump, heavier moss
      {
        coverage: 0.44,
        scale: 0.10,
        vertical: 0.40,
        colorMult: 0.82,
        roughness: 0.72,
        embedRatio: 0.16,
      },
    ];

    const tierMaterials = tierConfigs.map((cfg) => {
      const mat = rawStumpMat.clone();
      // Explicitly bind the flattened stump PBR set, preserving the actual
      // scanned bark rather than falling back to the GLTF material color.
      mat.map = stumpDiffuse;
      mat.normalMap = stumpNormal;
      mat.roughnessMap = null;
      mat.metalnessMap = null;
      mat.aoMap = null;
      mat.color.setRGB(cfg.colorMult, cfg.colorMult, cfg.colorMult);
      mat.roughness = cfg.roughness;
      mat.metalness = 0.02;

      if (mossMaps) {
        applyStElmoMossShader(mat, mossMaps, {
          coverage: cfg.coverage,
          scale: cfg.scale,
          vertical: cfg.vertical,
        });
      }

      return mat;
    });

    const tierPlacements: StumpPlacement[][] = [[], [], []];

    stumpPlacements.forEach((placement, index) => {
      tierPlacements[index % 3].push(placement);
    });

    const result: THREE.InstancedMesh[] = [];
    const mat4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const sca = new THREE.Vector3();
    const euler = new THREE.Euler();

    const DEADWOOD_CHUNK_SIZE = 35;

    tierConfigs.forEach((cfg, tierIndex) => {
      const items = tierPlacements[tierIndex];
      if (!items.length) return;

      const chunkMap = new Map<string, typeof items>();
      for (let i = 0; i < items.length; i++) {
        const p = items[i];
        const key = `${Math.floor(p.x / DEADWOOD_CHUNK_SIZE)}_${Math.floor(p.z / DEADWOOD_CHUNK_SIZE)}`;
        let list = chunkMap.get(key);
        if (!list) {
          list = [];
          chunkMap.set(key, list);
        }
        list.push(p);
      }

      for (const [chunkKey, chunkItems] of chunkMap.entries()) {
        const inst = new THREE.InstancedMesh(
          geom,
          tierMaterials[tierIndex],
          chunkItems.length,
        );

        inst.name = `st-elmo-tree-stump-tier-${tierIndex}-c${chunkKey}`;
        inst.castShadow = false;
        inst.receiveShadow = true;
        inst.frustumCulled = true;
        inst.customDepthMaterial = sharedStaticDepthMaterial;

        chunkItems.forEach((placement, index) => {
          const s = placement.scale;

          // Sample a small footprint rather than using only the center point.
          // This keeps the base buried on slopes instead of visibly hovering.
          const radius = 0.35 * s;
          const centerY = stElmoTerrainHeight(placement.x, placement.z);
          const eastY = stElmoTerrainHeight(
            placement.x + radius,
            placement.z,
          );
          const westY = stElmoTerrainHeight(
            placement.x - radius,
            placement.z,
          );
          const northY = stElmoTerrainHeight(
            placement.x,
            placement.z + radius,
          );
          const southY = stElmoTerrainHeight(
            placement.x,
            placement.z - radius,
          );

          const lowestTerrainY = Math.min(
            centerY,
            eastY,
            westY,
            northY,
            southY,
          );

          const totalHeight = stumpHeight * s;
          const targetDepth = totalHeight * cfg.embedRatio;

          // Keep approximately 8-18% of the stump's vertical extent buried.
          const candidateY = Math.min(
            centerY - targetDepth,
            lowestTerrainY - 0.012 * s,
          );
          // Seat the stump into the actual forest floor instead of leaving a
          // clean cylindrical foot on top of it. The visible stump should lose
          // roughly 20-28% of its lower height into litter/soil.
          const minY = centerY - totalHeight * 0.28;
          const maxY = centerY - totalHeight * 0.20;
          const finalY = Math.min(Math.max(candidateY, minY), maxY);

          pos.set(placement.x, finalY, placement.z);
          euler.set(
            placement.pitch,
            placement.yaw,
            placement.roll,
          );
          quat.setFromEuler(euler);
          sca.setScalar(s);
          mat4.compose(pos, quat, sca);
          inst.setMatrixAt(index, mat4);
        });

        inst.instanceMatrix.needsUpdate = true;
        inst.computeBoundingBox();
        inst.computeBoundingSphere();
        // Static stump instances: pin to VRAM.
        inst.instanceMatrix.setUsage(THREE.StaticDrawUsage);
        result.push(inst);
      }
    });

    return result;
  }, [
    stumpGLTF,
    stumpPlacements,
    mossMaps,
    stumpDiffuse,
    stumpNormal,
  ]);

  // Organic stump-ground transition. Merged into 1-2 meshes for optimal performance.
  const stumpBlend = useMemo(() => {
    const soilGeos: THREE.BufferGeometry[] = [];
    const mossGeos: THREE.BufferGeometry[] = [];

    const sourceMaterial = forestFloorMaterial?.clone() ?? null;
    const source = sourceMaterial ?? new THREE.MeshStandardMaterial({
      color: "#3b3026",
      roughness: 1,
      metalness: 0,
    });
    source.color.multiplyScalar(0.52);
    source.roughness = 1;

    const mossMaterial = forestFloorMaterial?.clone() ?? null;
    const moss = mossMaterial ?? new THREE.MeshStandardMaterial({
      color: "#263a2b",
      roughness: 1,
      metalness: 0,
    });
    moss.color.setRGB(0.12, 0.18, 0.11);
    moss.roughness = 1;

    stumpPlacements.forEach((p, index) => {
      const seed = Math.abs(Math.sin(p.x * 12.17 + p.z * 4.71 + index * 2.19));
      const outer = 0.92 + p.scale * (0.42 + seed * 0.26);
      const inner = Math.max(0.34, outer * 0.34);
      const segments = 14;
      const positions: number[] = [];
      const indices: number[] = [];
      for (let i = 0; i < segments; i++) {
        const a = (i / segments) * Math.PI * 2;
        const n = 0.90 + 0.08 * Math.sin(i * 2.73 + seed * 9.1) + 0.05 * Math.cos(i * 4.11 + seed * 3.7);
        const ix = p.x + Math.cos(a) * inner * n;
        const iz = p.z + Math.sin(a) * inner * n;
        const ox = p.x + Math.cos(a) * outer * n;
        const oz = p.z + Math.sin(a) * outer * n;
        positions.push(ix, stElmoTerrainHeight(ix, iz) + 0.004, iz);
        positions.push(ox, stElmoTerrainHeight(ox, oz) + 0.005, oz);
      }
      for (let i = 0; i < segments; i++) {
        const j = (i + 1) % segments;
        const a = i * 2;
        const b = a + 1;
        const c = j * 2;
        const d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      soilGeos.push(geometry);

      if (index % 2 === 0) {
        const mossGeometry = geometry.clone();        mossGeometry.stElmoOwnedByDeadwood = true;
        mossGeometry.scale(0.76, 0.76, 0.76);
        mossGeos.push(mossGeometry);
      }
    });

    const result: THREE.Mesh[] = [];
    if (soilGeos.length > 0) {
      const mergedSoil = mergeGeometries(soilGeos, false);
      mergedSoil.stElmoOwnedByDeadwood = true;
      const soilMesh = new THREE.Mesh(mergedSoil, source);
      soilMesh.name = "st-elmo-stump-ground-blend-merged";
      soilMesh.receiveShadow = true;
      result.push(soilMesh);
      soilGeos.forEach((g) => g.dispose());
    }

    if (mossGeos.length > 0) {
      const mergedMoss = mergeGeometries(mossGeos, false);
      mergedMoss.stElmoOwnedByDeadwood = true;
      const mossMesh = new THREE.Mesh(mergedMoss, moss);
      mossMesh.name = "st-elmo-stump-moss-collar-merged";
      mossMesh.receiveShadow = true;
      result.push(mossMesh);
      mossGeos.forEach((g) => g.dispose());
    }

    return result;
  }, [forestFloorMaterial, stumpPlacements]);

  // All resources created by this component are explicitly owned here.
  // Shared GLTF resources and the shared depth material are never disposed.
  useEffect(() => {
    return () => {
      // Dispose branch geometries and the shared branch material.
      for (const mesh of branchMeshes) {
        if (mesh.geometry?.stElmoOwnedByDeadwood) mesh.geometry.dispose();
      }
      const branchMaterial = branchMeshes[0]?.material;
      if (branchMaterial instanceof THREE.Material) branchMaterial.dispose();

      // Dispose stump geometries (shared) and tier materials.
      for (const mesh of stumpMeshes) {
        if (mesh.geometry?.stElmoOwnedByDeadwood) {
          mesh.geometry.dispose();
        }
        const mat = mesh.material;
        if (mat instanceof THREE.Material) mat.dispose();
        else if (Array.isArray(mat)) mat.forEach((m) => m?.dispose());
      }

      // Dispose stump blend meshes (soil + moss collar).
      for (const mesh of stumpBlend) {
        if (mesh.geometry?.stElmoOwnedByDeadwood) mesh.geometry.dispose();
        const mat = mesh.material;
        if (mat instanceof THREE.Material) mat.dispose();
      }

      // Dispose owned textures.
      if (branchDiffuse) branchDiffuse.dispose();
      if (branchNormal) branchNormal.dispose();
      if (stumpDiffuse) stumpDiffuse.dispose();
      if (stumpNormal) stumpNormal.dispose();
    };
  }, [branchMeshes, stumpMeshes, stumpBlend, branchDiffuse, branchNormal, stumpDiffuse, stumpNormal]);

  // Validation logger
  useEffect(() => {
    console.log(
      `[DEADWOOD / FOREST ECOLOGY PASS VALIDATION] Loaded:
- Dry Branches: ${branchPlacements.length} pieces across 3 variations
- Tree Stumps: ${stumpPlacements.length} weathered stumps`,
    );
  }, [branchPlacements, stumpPlacements]);

  return (
    <group name="st-elmo-deadwood-system">
      {/* Dry Branches Layer */}
      <group name="st-elmo-deadwood-branches">
        {branchMeshes.map((mesh, i) => (
          <primitive key={`branch-mesh-${i}`} object={mesh} dispose={null} />
        ))}
      </group>

      {/* Tree Stumps Layer (3 Age Tiers with Moss Shader Integration) */}
      <group name="st-elmo-deadwood-stumps">
        {stumpBlend.map((mesh) => (
          <primitive key={mesh.name} object={mesh} dispose={null} />
        ))}
        {stumpMeshes.map((mesh, i) => (
          <primitive key={`stump-mesh-${i}`} object={mesh} dispose={null} />
        ))}
      </group>
    </group>
  );
}



