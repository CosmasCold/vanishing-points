"use client";

import * as THREE from "three";
import { useEffect, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import {
  stElmoTerrainHeight,
  getTrailBounds,
  evalTrailAt,
  makeLargeForestTreePlacements,
  makeForestTreePlacements,
  makeMapleTreePlacements,
  makeFernPlacements,
} from "./StElmoLocationTerrain";

const WEED_PLANT_PATH = "/objects/case01/weed_plant_02_1k.gltf";
const GRASS_MEDIUM_PATH = "/objects/case01/grass_medium_02_1k.gltf";

// [OPTIMIZATION: On-demand load] 
// [OPTIMIZATION: On-demand load] 

// Deterministic pseudo-random generator
function createPRNG(initialSeed: number) {
  let s = initialSeed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// TYPES
// ---------------------------------------------------------------------------
export type UnderstoryInstance = {
  x: number;
  z: number;
  scale: number;
  yaw: number;
  pitch: number;
  roll: number;
  variant: number; // 0..4
};

// Fallen deadwood trunk coordinates to cluster around
const DEADWOOD_LOG_ANCHORS = [
  { x: -7.2, z: -124 },
  { x: 7.8, z: -118 },
  { x: -115, z: -60 },
  { x: -88, z: -82 },
  { x: -68, z: -38 },
  { x: -38, z: -88 },
  { x: 28, z: -65 },
  { x: 58, z: -42 },
  { x: 82, z: -78 },
  { x: -45, z: -120 },
  { x: 35, z: -118 },
  { x: 65, z: -95 },
  // Side hills and ridges
  { x: -82, z: -52 },
  { x: -75, z: -42 },
  { x: -92, z: -48 },
  { x: 84, z: -50 },
  { x: 74, z: -45 },
  { x: 95, z: -46 },
  { x: -112, z: -92 },
  { x: -125, z: -105 },
  { x: 118, z: -90 },
  { x: 122, z: -108 },
];

// Landmark exclusion zones (clearings for future lighthouse/house/headland)
const EXCLUSION_CLEARINGS = [
  { x: 0, z: 25, radius: 26 },      // Lighthouse apron
  { x: -5, z: -10, radius: 22 },    // Keeper's house clearing
  { x: -18, z: 5, radius: 15 },     // West walkway
  { x: 18, z: 5, radius: 15 },      // East grounds
];

function isInsideExclusion(x: number, z: number, padding = 1.0): boolean {
  // Island outer boundary & ocean cliff limits
  if (z < -142 || z > 12) return true;
  if (Math.abs(x) > 135) return true;
  if (z > -4 && Math.abs(x) < 118) return true; // ocean drop

  // Clearings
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
// 1. WEED PLANT 02 PLACEMENT GENERATION
// Target: ~600 instances, with clustered plants plus a broad natural ground-fill layer
// ---------------------------------------------------------------------------
export function makeWeedPlantPlacements(): UnderstoryInstance[] {
  const rng = createPRNG(0x5A3C19);
  const placements: UnderstoryInstance[] = [];

  const largeTrees = makeLargeForestTreePlacements(0.35);
  const maples = makeMapleTreePlacements(0.35);
  const ferns = makeFernPlacements();

  // Helper to test if a point is on the trail center vs. edge
  const evalTrail = (x: number, z: number) => {
    const res = evalTrailAt(x, z);
    return {
      onTrail: res.inPath,
      inCenter: res.inCenter,
      onMargin: res.inPath && !res.inCenter,
    };
  };

  // Group A: Clusters flanking deadwood logs (3-5 plants per log, emerging along decomposing wood)
  DEADWOOD_LOG_ANCHORS.forEach((log) => {
    const clusterSize = 3 + Math.floor(rng() * 3); // 3 to 5
    for (let i = 0; i < clusterSize; i++) {
      const angle = rng() * Math.PI * 2;
      const r = 0.4 + rng() * 1.6;
      const x = log.x + Math.cos(angle) * r;
      const z = log.z + Math.sin(angle) * r;
      if (isInsideExclusion(x, z)) continue;

      const trail = evalTrail(x, z);
      if (trail.inCenter) continue;

      // Weed plant scale: low understory (~0.35m - 0.55m spread)
      const scale = 1.6 + rng() * 0.6;
      const yaw = rng() * Math.PI * 2;
      const pitch = (rng() - 0.5) * 0.08;
      const roll = (rng() - 0.5) * 0.08;
      const variant = Math.floor(rng() * 5);

      placements.push({ x, z, scale, yaw, pitch, roll, variant });
    }
  });

  // Group B: Clusters around mature TREE2243 conifer bases & exposed root zones
  // Sample 22 mature conifers
  const coniferStep = Math.floor(largeTrees.length / 22);
  for (let i = 0; i < largeTrees.length; i += coniferStep) {
    if (placements.length >= 140) break;
    const tree = largeTrees[i];
    if (isInsideExclusion(tree.x, tree.z)) continue;

    // Cluster size: 2-4 plants
    const clusterCount = 2 + Math.floor(rng() * 3);
    for (let c = 0; c < clusterCount; c++) {
      const angle = rng() * Math.PI * 2;
      const r = 1.2 + rng() * 2.2;
      const x = tree.x + Math.cos(angle) * r;
      const z = tree.z + Math.sin(angle) * r;
      if (isInsideExclusion(x, z)) continue;

      const trail = evalTrail(x, z);
      if (trail.inCenter) continue;

      const scale = 1.5 + rng() * 0.6;
      const yaw = rng() * Math.PI * 2;
      const pitch = (rng() - 0.5) * 0.08;
      const roll = (rng() - 0.5) * 0.08;
      const variant = Math.floor(rng() * 5);

      placements.push({ x, z, scale, yaw, pitch, roll, variant });
    }
  }

  // Group C: Path Margin Reclamation (old trail borders between z = -136 and z = -15)
  // Irregular clusters along left/right edge, with occasional small breakthrough
  for (let z = -136; z <= -15; z += 3.8 + rng() * 3.2) {
    const bounds = getTrailBounds(z);

    // 65% chance of edge cluster
    if (rng() < 0.65) {
      const side = rng() > 0.5 ? 1 : -1;
      const edgeX = side > 0 ? bounds.rightEdgeX : bounds.leftEdgeX;
      const clusterCount = 1 + Math.floor(rng() * 3); // 1 to 3 plants
      for (let k = 0; k < clusterCount; k++) {
        // Natural intrusions right along the irregular edge
        const offsetDist = (rng() - 0.2) * 0.7; // slight intrusion into margin (-0.14m) to outward (+0.56m)
        const x = edgeX + side * offsetDist;
        const instZ = z + (rng() - 0.5) * 0.6;
        if (isInsideExclusion(x, instZ)) continue;

        const scale = 1.4 + rng() * 0.5;
        const yaw = rng() * Math.PI * 2;
        const pitch = (rng() - 0.5) * 0.08;
        const roll = (rng() - 0.5) * 0.08;
        const variant = Math.floor(rng() * 5);

        placements.push({ x, z: instZ, scale, yaw, pitch, roll, variant });
      }
    }

    // Rare tiny breakthrough in path center (< 15% chance per 7m step = ~3-4 total across entire path)
    if (rng() < 0.12 && z < -30 && z > -125) {
      const x = bounds.cx + (rng() - 0.5) * (bounds.nominalHalfWidth * 0.5);
      const instZ = z + (rng() - 0.5) * 0.5;
      const scale = 1.0 + rng() * 0.35; // compact small plant
      const yaw = rng() * Math.PI * 2;
      const pitch = (rng() - 0.5) * 0.06;
      const roll = (rng() - 0.5) * 0.06;
      const variant = Math.floor(rng() * 5);
      placements.push({ x, z: instZ, scale, yaw, pitch, roll, variant });
    }
  }

  // Group D: Deep Forest Understory (interspersed near ferns & sheltered hollows)
  // Sample near existing ferns to establish vertical layering (soil -> weed -> fern)
  const fernStep = Math.max(1, Math.floor(ferns.length / 18));
  for (let i = 0; i < ferns.length; i += fernStep) {
    if (placements.length >= 260) break;
    const f = ferns[i];
    if (isInsideExclusion(f.x, f.z)) continue;

    // Place 1-2 weed plants nestled near the base of the fern cluster
    const count = 1 + Math.floor(rng() * 2);
    for (let c = 0; c < count; c++) {
      const angle = rng() * Math.PI * 2;
      const dist = 0.5 + rng() * 0.9;
      const x = f.x + Math.cos(angle) * dist;
      const z = f.z + Math.sin(angle) * dist;
      if (isInsideExclusion(x, z)) continue;

      const trail = evalTrail(x, z);
      if (trail.inCenter) continue;

      const scale = 1.4 + rng() * 0.5;
      const yaw = rng() * Math.PI * 2;
      const pitch = (rng() - 0.5) * 0.08;
      const roll = (rng() - 0.5) * 0.08;
      const variant = Math.floor(rng() * 5);

      placements.push({ x, z, scale, yaw, pitch, roll, variant });
    }
  }

  // Group E: Deciduous Maple Understory (scattered beneath maples where conifer needles are excluded)
  maples.forEach((m) => {
    if (placements.length >= 300) return;
    if (isInsideExclusion(m.x, m.z)) return;
    if (rng() < 0.6) {
      const angle = rng() * Math.PI * 2;
      const dist = 1.0 + rng() * 1.8;
      const x = m.x + Math.cos(angle) * dist;
      const z = m.z + Math.sin(angle) * dist;
      if (isInsideExclusion(x, z)) return;

      const trail = evalTrail(x, z);
      if (trail.inCenter) return;

      const scale = 1.5 + rng() * 0.6;
      const yaw = rng() * Math.PI * 2;
      const pitch = (rng() - 0.5) * 0.08;
      const roll = (rng() - 0.5) * 0.08;
      const variant = Math.floor(rng() * 5);

      placements.push({ x, z, scale, yaw, pitch, roll, variant });
    }
  });

  // Group F: Broad natural ground fill.
  // This is deliberately denser than the landmark-driven clusters above so the
  // forest floor reads as continuously vegetated rather than a collection of
  // isolated "hero" clumps. Keep the trail center and all landmark clearings open.
  const groundFillTarget = 650;
  let fillAttempts = 0;
  while (placements.length < groundFillTarget && fillAttempts < 5000) {
    fillAttempts++;
    const x = -112 + rng() * 224;
    const z = -138 + rng() * 136;

    if (isInsideExclusion(x, z, 0.35)) continue;

    const trail = evalTrail(x, z);
    if (trail.inCenter) continue;

    // Favor the forest interior and avoid making the path look fenced in.
    const scale = 1.35 + rng() * 0.65;
    const yaw = rng() * Math.PI * 2;
    const pitch = (rng() - 0.5) * 0.08;
    const roll = (rng() - 0.5) * 0.08;
    const variant = Math.floor(rng() * 5);

    placements.push({ x, z, scale, yaw, pitch, roll, variant });
  }

  return placements;
}

// ---------------------------------------------------------------------------
// 2. GRASS MEDIUM 02 PLACEMENT GENERATION
// Target: ~480 instances, providing a continuous fine-grass texture layer
// ---------------------------------------------------------------------------
export function makeMediumGrassPlacements(): UnderstoryInstance[] {
  const rng = createPRNG(0x8B2D4F);
  const placements: UnderstoryInstance[] = [];

  const forestTrees = makeForestTreePlacements();

  const evalTrail = (x: number, z: number) => {
    const res = evalTrailAt(x, z);
    return {
      onTrail: res.inPath,
      inCenter: res.inCenter,
    };
  };

  // Group A: Fallen log flanks (1-2 tufts per deadwood log)
  DEADWOOD_LOG_ANCHORS.forEach((log) => {
    if (rng() < 0.85) {
      const angle = rng() * Math.PI * 2;
      const r = 0.6 + rng() * 1.4;
      const x = log.x + Math.cos(angle) * r;
      const z = log.z + Math.sin(angle) * r;
      if (isInsideExclusion(x, z)) return;
      if (evalTrail(x, z).inCenter) return;

      // Grass scale: 1.3 - 1.8x raw = low fine grass tufts
      const scale = 1.3 + rng() * 0.5;
      const yaw = rng() * Math.PI * 2;
      const pitch = (rng() - 0.5) * 0.06;
      const roll = (rng() - 0.5) * 0.06;
      const variant = Math.floor(rng() * 5);

      placements.push({ x, z, scale, yaw, pitch, roll, variant });
    }
  });

  // Group B: Trail Margins (sparse tufts growing along path edge, partially reclaiming borders)
  for (let z = -134; z <= -18; z += 5.5 + rng() * 4.0) {
    if (rng() < 0.6) {
      const bounds = getTrailBounds(z);
      const side = rng() > 0.5 ? 1 : -1;
      const edgeX = side > 0 ? bounds.rightEdgeX : bounds.leftEdgeX;
      const x = edgeX + side * (0.05 + rng() * 0.7);
      const instZ = z + (rng() - 0.5) * 0.8;
      if (isInsideExclusion(x, instZ)) continue;

      const scale = 1.25 + rng() * 0.5;
      const yaw = rng() * Math.PI * 2;
      const pitch = (rng() - 0.5) * 0.06;
      const roll = (rng() - 0.5) * 0.06;
      const variant = Math.floor(rng() * 5);

      placements.push({ x, z: instZ, scale, yaw, pitch, roll, variant });
    }
  }

  // Group C: Tree base hollows & exposed root zones
  const coniferSample = Math.floor(forestTrees.length / 28);
  for (let i = 0; i < forestTrees.length; i += coniferSample) {
    if (placements.length >= 115) break;
    const tree = forestTrees[i];
    if (isInsideExclusion(tree.x, tree.z)) continue;
    if (rng() < 0.7) {
      const angle = rng() * Math.PI * 2;
      const r = 0.9 + rng() * 1.8;
      const x = tree.x + Math.cos(angle) * r;
      const z = tree.z + Math.sin(angle) * r;
      if (isInsideExclusion(x, z)) continue;
      if (evalTrail(x, z).inCenter) continue;

      const scale = 1.3 + rng() * 0.5;
      const yaw = rng() * Math.PI * 2;
      const pitch = (rng() - 0.5) * 0.06;
      const roll = (rng() - 0.5) * 0.06;
      const variant = Math.floor(rng() * 5);

      placements.push({ x, z, scale, yaw, pitch, roll, variant });
    }
  }

  // Group D: Forest / Meadow Transition Margin (natural transitional woodland tufts)
  const transitionAnchors = [
    { x: -35, z: -30 }, { x: -28, z: -25 }, { x: 30, z: -32 }, { x: 38, z: -26 },
    { x: -50, z: -40 }, { x: 52, z: -45 }, { x: -62, z: -55 }, { x: 65, z: -58 }
  ];
  transitionAnchors.forEach((anc) => {
    if (placements.length >= 170) return;
    const count = 1 + Math.floor(rng() * 2);
    for (let c = 0; c < count; c++) {
      const angle = rng() * Math.PI * 2;
      const r = 0.5 + rng() * 2.0;
      const x = anc.x + Math.cos(angle) * r;
      const z = anc.z + Math.sin(angle) * r;
      if (isInsideExclusion(x, z)) continue;

      const scale = 1.35 + rng() * 0.5;
      const yaw = rng() * Math.PI * 2;
      const pitch = (rng() - 0.5) * 0.06;
      const roll = (rng() - 0.5) * 0.06;
      const variant = Math.floor(rng() * 5);

      placements.push({ x, z, scale, yaw, pitch, roll, variant });
    }
  });

  // Group E: Broad natural grass fill.
  // Adds the fine vertical texture that closes the gaps between ferns, weeds,
  // logs and tree bases without spilling into the playable trail center.
  const grassFillTarget = 540;
  let fillAttempts = 0;
  while (placements.length < grassFillTarget && fillAttempts < 5000) {
    fillAttempts++;
    const x = -112 + rng() * 224;
    const z = -138 + rng() * 136;

    if (isInsideExclusion(x, z, 0.25)) continue;

    const trail = evalTrail(x, z);
    if (trail.inCenter) continue;

    const scale = 1.25 + rng() * 0.55;
    const yaw = rng() * Math.PI * 2;
    const pitch = (rng() - 0.5) * 0.06;
    const roll = (rng() - 0.5) * 0.06;
    const variant = Math.floor(rng() * 5);

    placements.push({ x, z, scale, yaw, pitch, roll, variant });
  }

  return placements;
}

// ---------------------------------------------------------------------------
// PROTOTYPE EXTRACTION HELPERS
// ---------------------------------------------------------------------------
function extractUnderstoryPrototypes(
  scene: THREE.Group,
  expectedVariants: number,
  materialName: string,
): { geometries: THREE.BufferGeometry[]; material: THREE.MeshStandardMaterial } | null {
  const meshes: THREE.Mesh[] = [];
  scene.traverse((node) => {
    const m = node as THREE.Mesh;
    if (m.isMesh && m.geometry && m.material) {
      meshes.push(m);
    }
  });

  if (meshes.length < expectedVariants) return null;

  // Sort deterministically by mesh/node name
  meshes.sort((a, b) => (a.name || "").localeCompare(b.name || ""));

  const geometries: THREE.BufferGeometry[] = [];
  for (let i = 0; i < expectedVariants; i++) {
    const originalMesh = meshes[i];
    const geom = originalMesh.geometry.clone();

    // Center X/Z and ground Y base at 0.0
    const pos = geom.attributes.position;
    let minY = Infinity;
    let minX = Infinity, maxX = -Infinity;
    let minZ = Infinity, maxZ = -Infinity;
    for (let p = 0; p < pos.count; p++) {
      const x = pos.getX(p);
      const y = pos.getY(p);
      const z = pos.getZ(p);
      if (y < minY) minY = y;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }

    const centerX = (minX + maxX) * 0.5;
    const centerZ = (minZ + maxZ) * 0.5;

    // Translate so root base is at local origin (0, 0, 0)
    geom.translate(-centerX, -minY, -centerZ);
    geom.computeBoundingBox();
    geom.computeBoundingSphere();
    geometries.push(geom);
  }

  // Material setup: preserve PBR maps, configure alpha cutout and wetness
  const rawMat = Array.isArray(meshes[0].material) ? meshes[0].material[0] : meshes[0].material;
  const material = (rawMat as THREE.MeshStandardMaterial).clone();
  material.name = materialName;
  material.transparent = false;
  material.alphaTest = 0.5;
  material.depthWrite = true;
  material.depthTest = true;
  material.side = THREE.DoubleSide;

  // Coordinated wetness pass: subtle lightness dampening & specular roughness clamp
  if (material.color && material.roughness !== undefined) {
    const hsl = { h: 0, s: 0, l: 0 };
    material.color.getHSL(hsl);
    material.color.setHSL(hsl.h, hsl.s * 1.02, hsl.l * 0.85);
    material.roughness = Math.max(0.46, material.roughness * 0.78);
  }
  material.needsUpdate = true;

  return { geometries, material };
}

// ---------------------------------------------------------------------------
// MAIN COMPONENT: StElmoGreenUnderstory
// ---------------------------------------------------------------------------
export default function StElmoGreenUnderstory() {
  const weedGLTF = useGLTF(WEED_PLANT_PATH);
  const grassGLTF = useGLTF(GRASS_MEDIUM_PATH);

  const weedPlacements = useMemo(() => makeWeedPlantPlacements(), []);
  const grassPlacements = useMemo(() => makeMediumGrassPlacements(), []);

  // 1. Build Weed Plant Instanced Meshes (5 variations)
  const weedMeshes = useMemo(() => {
    const prototypes = extractUnderstoryPrototypes(weedGLTF.scene, 5, "polyhaven_weed_plant_02_wet");
    if (!prototypes) return [];

    const { geometries, material } = prototypes;
    const result: THREE.InstancedMesh[] = [];
    const mat4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const sca = new THREE.Vector3();
    const euler = new THREE.Euler(0, 0, 0, "YXZ");

    for (let v = 0; v < 5; v++) {
      const items = weedPlacements.filter((p) => p.variant === v);
      const instMesh = new THREE.InstancedMesh(geometries[v], material, items.length);
      instMesh.name = `st-elmo-weed-plant-var-${v}`;
      instMesh.castShadow = false;
      instMesh.receiveShadow = true;

      items.forEach((p, idx) => {
        // Weed root base lightly embedded into turf/litter (-0.012m)
        const y = stElmoTerrainHeight(p.x, p.z) - 0.012;
        pos.set(p.x, y, p.z);
        euler.set(p.pitch, p.yaw, p.roll);
        quat.setFromEuler(euler);
        sca.set(p.scale, p.scale, p.scale);
        mat4.compose(pos, quat, sca);
        instMesh.setMatrixAt(idx, mat4);
      });

      instMesh.instanceMatrix.needsUpdate = true;
      instMesh.computeBoundingSphere();
      result.push(instMesh);
    }

    return result;
  }, [weedGLTF, weedPlacements]);

  // 2. Build Grass Medium Instanced Meshes (5 variations)
  const grassMeshes = useMemo(() => {
    const prototypes = extractUnderstoryPrototypes(grassGLTF.scene, 5, "polyhaven_grass_medium_02_wet");
    if (!prototypes) return [];

    const { geometries, material } = prototypes;
    const result: THREE.InstancedMesh[] = [];
    const mat4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const sca = new THREE.Vector3();
    const euler = new THREE.Euler(0, 0, 0, "YXZ");

    for (let v = 0; v < 5; v++) {
      const items = grassPlacements.filter((p) => p.variant === v);
      const instMesh = new THREE.InstancedMesh(geometries[v], material, items.length);
      instMesh.name = `st-elmo-grass-medium-var-${v}`;
      instMesh.castShadow = false;
      instMesh.receiveShadow = true;

      items.forEach((p, idx) => {
        // Grass base lightly embedded into soil (-0.015m)
        const y = stElmoTerrainHeight(p.x, p.z) - 0.015;
        pos.set(p.x, y, p.z);
        euler.set(p.pitch, p.yaw, p.roll);
        quat.setFromEuler(euler);
        sca.set(p.scale, p.scale, p.scale);
        mat4.compose(pos, quat, sca);
        instMesh.setMatrixAt(idx, mat4);
      });

      instMesh.instanceMatrix.needsUpdate = true;
      instMesh.computeBoundingSphere();
      result.push(instMesh);
    }

    return result;
  }, [grassGLTF, grassPlacements]);

  // Component-owned prototype geometries/materials are rendered through
  // dispose={null}, so release them explicitly on unmount. The source GLTF
  // geometries/materials remain cache-owned and are never disposed here.
  useEffect(() => {
    return () => {
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();

      for (const mesh of [...weedMeshes, ...grassMeshes]) {
        geometries.add(mesh.geometry);
        const meshMaterials = Array.isArray(mesh.material)
          ? mesh.material
          : [mesh.material];
        meshMaterials.forEach((material) => materials.add(material));
      }

      geometries.forEach((geometry) => geometry.dispose());
      materials.forEach((material) => material.dispose());
    };
  }, [weedMeshes, grassMeshes]);

  // Population logger
  useEffect(() => {
    console.log(
      `[GREEN UNDERSTORY PASS] Active Instances:
- Weed Plant 02: ${weedPlacements.length} instances across 5 variations
- Grass Medium 02: ${grassPlacements.length} instances across 5 variations`,
    );
  }, [weedPlacements, grassPlacements]);

  return (
    <group name="st-elmo-green-understory-system">
      {/* Low Broadleaf / Weed Layer */}
      <group name="st-elmo-understory-weeds">
        {weedMeshes.map((mesh, i) => (
          <primitive key={`weed-mesh-${i}`} object={mesh} dispose={null} />
        ))}
      </group>

      {/* Woodland Grass Clump Layer */}
      <group name="st-elmo-understory-grass">
        {grassMeshes.map((mesh, i) => (
          <primitive key={`grass-mesh-${i}`} object={mesh} dispose={null} />
        ))}
      </group>
    </group>
  );
}

