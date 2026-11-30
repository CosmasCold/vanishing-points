"use client";

import { insideMaintenanceShed } from "./StElmoShedFinish";
import { stElmoPerformanceDiagnosticsEnabled } from "./StElmoPerformanceDiagnostics";

import { useEffect, useMemo, useRef } from "react";
import { useGlobalWind } from "../../hooks/useGlobalWind";
import * as THREE from "three";
import { useGLTF, useTexture } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { globalWindUniform } from "../../hooks/useGlobalWind";
import {
  applyStElmoMossShader,
  type StElmoMossMaps,
  evalTrailAt,
  makeForestTreePlacements,
  makeMapleTreePlacements,
  stElmoTerrainHeight,
  type ForestInstancePlacement,
} from "./StElmoLocationTerrain";

/**
 * StElmoVegetationManager
 *
 * Renderer-facing vegetation system for Case 01 (St. Elmo).
 *
 * Runtime policy & distance gates:
 *   0-22m   : Full tree geometry, instanced, foliage contact shadows enabled
 *   22-40m  : Full tree geometry & understory bushes, shadows disabled
 *   40-70m  : Full conifer & deciduous tree canopy, bushes culled under heavy coastal mist
 *   70m+    : Spatially culled in pitch-black exponential distance fog (0.038 density)
 */

const CHUNK_SIZE = 75;
const SHADOW_DISTANCE = 67; // Shared torch reach plus its grip offset; Three culls each light frustum.
const CULL_DISTANCE = 70;
const UNDERSTORY_DISTANCE = 40;
const JETTY_BUSH_DISTANCE = 55;
const TREE_BASE_GRASS_CULL_DISTANCE = 20;
// Spatial sub-batching inside a 75m cell.
// three.js frustum-culls an InstancedMesh by a single bounding sphere, so one
// cell-wide batch submits every instance in the cell even when most of them sit
// outside the view frustum. Splitting the same instances into finer spatial
// batches gives each mesh a tight bounding sphere so the renderer can reject
// off-screen instances. Instance positions, materials, cull distances and every
// other visual property are unchanged.
//
// Tree and bush batches are sized to 25m so Three.js view frustum culling
// rejects instances behind or beside the camera while preserving full cluster
// presence within the view cone. Grass batches use 12.5m.
const BUSH_SUBBATCH_SIZE = 20;
const TREE_SUBBATCH_SIZE = 25;
const GRASS_SUBBATCH_SIZE = 12.5;
const CAMERA_UPDATE_DISTANCE_SQ = 0.9 * 0.9;

const PINE_PATH = "/objects/case01/pinetree/pine_tree.glb";
const MAPLE_PATH = "/objects/case01/maple_tree_variants.glb";
const FIR_PATH = "/objects/case01/tree_douglas_fir.glb";
const SPRUCE_PATH = "/objects/case01/tree_norway_spruce.glb";
const BUSH_PATH = "/objects/case01/foliage_bush_runtime.glb";
const GRASS_PATH = "/objects/case01/lump_grass_runtime.glb";

const GRASS_PER_TREE = 4;
const GRASS_EXTRA_NEAR_LANDMARK = 4;
const GRASS_MIN_RADIUS = 0.70;
const GRASS_MAX_RADIUS = 2.80;
const LUMP_GRASS_SOURCE_SCALE = 0.00034;

const WORLD_MIN_X = -135;
const WORLD_MAX_X = 135;
const WORLD_MIN_Z = -142;
const WORLD_MAX_Z = 17;

const LANDMARK_EXCLUSIONS = [
  { x: 0, z: -1, r: 14.0 },           // Keeper's House
  { x: 13.1564, z: 9.9946, r: 18.0 }, // Lighthouse
  { x: 30, z: -31, r: 15.5 },          // Maintenance Shed
  { x: 72, z: -104, r: 12.0 },        // Cemetery
  { x: -128, z: -91, r: 14.0 },       // Ruins
  { x: 118, z: 27, r: 14.0 },         // Cave
  { x: -104, z: -78, r: 12.0 },       // Observation
  { x: 0, z: -18, r: 7.0 },           // Arrival trail
];

type PrototypeEntry = {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  isFoliage: boolean;
};

type TreePrototype = {
  entries: PrototypeEntry[];
  footprintRadius: number;
};

type VegetationSpecies = "fir" | "spruce" | "pine" | "maple";
type Placement = ForestInstancePlacement & { species: VegetationSpecies; variant: 0 | 1 };
type UnderstorySpecies = "bush" | "fern";
type UnderstoryPlacement = ForestInstancePlacement & { species: UnderstorySpecies; variant: 0; jettyBoundary?: boolean };

type GrassPlacement = {
  x: number;
  z: number;
  rotation: number;
  scale: number;
  tiltX: number;
  tiltZ: number;
};

type SubbatchBounds = {
  mesh: THREE.InstancedMesh;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
};

type SpatialCellData = {
  cellKey: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  group: THREE.Group;
  treesGroup: THREE.Group;
  understoryGroup: THREE.Group;
  grassGroup: THREE.Group;
  bushSubbatches: SubbatchBounds[];
  grassSubbatches: SubbatchBounds[];
  shadowMeshes: SubbatchBounds[];
  isJetty: boolean;
};

type VegetationRuntimeData = {
  root: THREE.Group;
  cells: SpatialCellData[];
  vegetationChunks: THREE.Group[];
  understoryRoot: THREE.Group;
  understoryMeshes: THREE.InstancedMesh[];
  grassChunks: THREE.Group[];
};

class VegetationVisibilityController {
  private readonly cells: SpatialCellData[];

  constructor(cells: SpatialCellData[]) {
    this.cells = cells;
  }

  update(cameraX: number, cameraZ: number) {
    const maxCullSq = CULL_DISTANCE * CULL_DISTANCE;
    const shadowSq = 32 * 32; // 28m flashlight shadow far + 4m canopy padding
    const understorySq = UNDERSTORY_DISTANCE * UNDERSTORY_DISTANCE;
    const jettyBushSq = JETTY_BUSH_DISTANCE * JETTY_BUSH_DISTANCE;
    const grassSq = TREE_BASE_GRASS_CULL_DISTANCE * TREE_BASE_GRASS_CULL_DISTANCE;
    // Diagnostic-only visibility overrides. Never active in a normal production game.
    const diagnostic = stElmoPerformanceDiagnosticsEnabled();
    const flags = diagnostic ? (window as unknown as Record<string, unknown>) : null;
    const hideAll = flags?.__hideVegetation === true;
    const hideTrees = hideAll || flags?.__hideTrees === true;
    const hideUnderstory = hideAll || flags?.__hideUnderstory === true;
    const hideGrass = hideAll || flags?.__hideGrass === true;

    for (let i = 0; i < this.cells.length; i++) {
      const cell = this.cells[i];
      const ddx = Math.max(cell.minX - cameraX, 0, cameraX - cell.maxX);
      const ddz = Math.max(cell.minZ - cameraZ, 0, cameraZ - cell.maxZ);
      const distSq = ddx * ddx + ddz * ddz;

      // 1. Overall cell visibility (trees and foundation)
      if (distSq > maxCullSq) {
        cell.group.visible = false;
        continue;
      }
      cell.group.visible = true;
      cell.treesGroup.visible = !hideTrees;

      // 2. Shadows on foliage: only cast dynamic shadow if subbatch is within flashlight shadow reach (32m)
      for (let s = 0; s < cell.shadowMeshes.length; s++) {
        const sm = cell.shadowMeshes[s];
        const sdx = Math.max(sm.minX - cameraX, 0, cameraX - sm.maxX);
        const sdz = Math.max(sm.minZ - cameraZ, 0, cameraZ - sm.maxZ);
        sm.mesh.castShadow = (sdx * sdx + sdz * sdz) <= shadowSq;
      }

      // 3. Understory bushes visibility: cull subbatches beyond distance gate
      const bushMaxDist = (cell.isJetty ? JETTY_BUSH_DISTANCE : UNDERSTORY_DISTANCE) + 2.0;
      const bushMaxSq = bushMaxDist * bushMaxDist;
      const cellUnderstoryVisible = distSq <= bushMaxSq && !hideUnderstory;
      cell.understoryGroup.visible = cellUnderstoryVisible;
      if (cellUnderstoryVisible) {
        for (let b = 0; b < cell.bushSubbatches.length; b++) {
          const sub = cell.bushSubbatches[b];
          const sdx = Math.max(sub.minX - cameraX, 0, cameraX - sub.maxX);
          const sdz = Math.max(sub.minZ - cameraZ, 0, cameraZ - sub.maxZ);
          sub.mesh.visible = (sdx * sdx + sdz * sdz) <= bushMaxSq;
        }
      }

      // 4. Grass lumps visibility: cull subbatches beyond distance gate
      const cellGrassVisible = distSq <= grassSq && !hideGrass;
      cell.grassGroup.visible = cellGrassVisible;
      if (cellGrassVisible) {
        for (let g = 0; g < cell.grassSubbatches.length; g++) {
          const sub = cell.grassSubbatches[g];
          const sdx = Math.max(sub.minX - cameraX, 0, cameraX - sub.maxX);
          const sdz = Math.max(sub.minZ - cameraZ, 0, cameraZ - sub.maxZ);
          sub.mesh.visible = (sdx * sdx + sdz * sdz) <= grassSq;
        }
      }
    }
  }
}

function seededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function insideLandmarkExclusion(x: number, z: number, extra = 0) {
  for (const zone of LANDMARK_EXCLUSIONS) {
    const r = zone.r + extra;
    const dx = x - zone.x;
    const dz = z - zone.z;
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
}

const _stElmoSlopeVec = new THREE.Vector3();
const _stElmoBox3A = new THREE.Box3();
const _stElmoBox3B = new THREE.Box3();
const _stElmoSizeVec = new THREE.Vector3();
const _stElmoCenterVec = new THREE.Vector3();
const _stElmoTempMesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.Material());
const _stElmoHeightAttr = new THREE.BufferAttribute(new Float32Array(0), 1);
const _stElmoThicknessAttr = new THREE.BufferAttribute(new Float32Array(0), 1);  const _stElmoHeightsScratch = new Float32Array(0);
  // Allow runtime assignment to the shared scratch array reference.
  let _stElmoHeightsScratchRef: Float32Array = _stElmoHeightsScratch;

function isTreeGroundPlacementValid(x: number, z: number) {
  if (x < WORLD_MIN_X || x > WORLD_MAX_X || z < WORLD_MIN_Z || z > 14.2) return false;
  if (insideLandmarkExclusion(x, z, 2.2)) return false;

  const trail = evalTrailAt(x, z);
  if (trail.inPath || trail.normalizedDist < 1.35) return false;

  const y = stElmoTerrainHeight(x, z);
  if (y < -1.2) return false;

  const eps = 0.4;
  _stElmoSlopeVec.set(
    stElmoTerrainHeight(x - eps, z) - stElmoTerrainHeight(x + eps, z),
    2 * eps,
    stElmoTerrainHeight(x, z - eps) - stElmoTerrainHeight(x, z + eps),
  ).normalize().y;
  return _stElmoSlopeVec.y >= 0.58;
}

function isUnderstoryPlacementValid(x: number, z: number, allowShoreline = false): boolean {
  if (x < WORLD_MIN_X || x > WORLD_MAX_X || z < WORLD_MIN_Z) return false;
  const maxZ = allowShoreline ? 31.0 : 14.8;
  if (z > maxZ) return false;

  const dxHouse = x - 0;
  const dzHouse = z - (-1);
  if (dxHouse * dxHouse + dzHouse * dzHouse < 5.2 * 5.2) return false;

  const dxLight = x - 13.1564;
  const dzLight = z - 9.9946;
  if (dxLight * dxLight + dzLight * dzLight < 4.2 * 4.2) return false;

  const dxShed = x - 30;
  const dzShed = z - (-31);
  if (dxShed * dxShed + dzShed * dzShed < 3.8 * 3.8) return false;

  const trail = evalTrailAt(x, z);
  if (trail.inPath) return false;

  const y = stElmoTerrainHeight(x, z);
  if (y < -1.8) return false;

  return true;
}

function makeCoastalConiferPlacements(nativeHeight: number): Placement[] {
  const random = seededRandom(0xC01A57E);
  const placements: Placement[] = [];
  const placed: { x: number; z: number }[] = [];

  const tryAdd = (x: number, z: number, minDistance: number) => {
    if (!isTreeGroundPlacementValid(x, z)) return;
    for (const p of placed) {
      const dx = p.x - x;
      const dz = p.z - z;
      if (dx * dx + dz * dz < minDistance * minDistance) return;
    }

    const normalizedHeight = 0.76 + random() * 0.44;
    const height = nativeHeight * normalizedHeight;
    const width = height * 0.70;
    const spruce = random() < 0.35;
    placed.push({ x, z });
    placements.push({
      species: spruce ? "spruce" : "fir",
      variant: 0,
      x,
      z,
      scaleX: width,
      scaleY: height,
      scaleZ: width,
      rotation: random() * Math.PI * 2,
      yOffset: -0.26,
    });
  };

  for (let i = 0; i < 650; i += 1) tryAdd(-95 + random() * 190, -140 + random() * 58, 4.2);
  for (let i = 0; i < 400; i += 1) tryAdd(-125 + random() * 95, -88 + random() * 95, 4.6);
  for (let i = 0; i < 400; i += 1) tryAdd(30 + random() * 95, -88 + random() * 95, 4.6);
  for (let i = 0; i < 300; i += 1) tryAdd(-90 + random() * 180, -120 + random() * 115, 5.2);
  for (let i = 0; i < 220; i += 1) tryAdd(-42 + random() * 34, -125 + random() * 98, 3.8);
  for (let i = 0; i < 220; i += 1) tryAdd(8 + random() * 34, -125 + random() * 98, 3.8);
  for (let i = 0; i < 220; i += 1) tryAdd(-120 + random() * 88, -15 + random() * 28, 4.4);
  for (let i = 0; i < 220; i += 1) tryAdd(32 + random() * 88, -15 + random() * 28, 4.4);
  for (let i = 0; i < 180; i += 1) tryAdd(-28 + random() * 80, 2 + random() * 12, 4.4);

  return placements;
}

const FOCUSED_VEGETATION_ZONES = [
  { x: 0, z: -1, inner: 12.25, outer: 38.0 },
  { x: 13.1564, z: 9.9946, inner: 17.25, outer: 42.0 },
];

function landmarkFocus(x: number, z: number) {
  let best = 0;
  for (const zone of FOCUSED_VEGETATION_ZONES) {
    const dx = x - zone.x;
    const dz = z - zone.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    if (dist <= zone.inner) {
      best = Math.max(best, 1.0);
    } else if (dist < zone.outer) {
      const factor = 1.0 - (dist - zone.inner) / (zone.outer - zone.inner);
      best = Math.max(best, factor);
    }
  }
  return best;
}

function makeFocusedTreePlacements(existing: Placement[]): Placement[] {
  const random = seededRandom(0x314159);
  const result: Placement[] = [];
  const placed: { x: number; z: number }[] = existing.map((p) => ({ x: p.x, z: p.z }));

  const add = (
    centerX: number,
    centerZ: number,
    count: number,
    species: VegetationSpecies,
    minDist: number,
  ) => {
    let attempts = 0;
    let added = 0;
    while (added < count && attempts < count * 24) {
      attempts += 1;
      const angle = random() * Math.PI * 2;
      const radius = 10.5 + Math.sqrt(random()) * 28.0;
      const x = centerX + Math.cos(angle) * radius;
      const z = centerZ + Math.sin(angle) * radius;

      if (!isTreeGroundPlacementValid(x, z)) continue;

      let tooClose = false;
      for (const p of placed) {
        const dx = p.x - x;
        const dz = p.z - z;
        if (dx * dx + dz * dz < minDist * minDist) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;

      placed.push({ x, z });
      const scaleBase = 7.5 + random() * 4.5;
      const scaleXZ = scaleBase * (species === "maple" ? 0.72 : 0.70);
      result.push({
        species,
        variant: (species === "maple" && random() > 0.5 ? 1 : 0) as 0 | 1,
        x,
        z,
        scaleX: scaleXZ,
        scaleY: scaleBase,
        scaleZ: scaleXZ,
        rotation: random() * Math.PI * 2,
        yOffset: species === "maple" ? -0.22 : -0.26,
      });
      added += 1;
    }
  };

  add(0, -1, 65, "fir", 4.2);
  add(0, -1, 35, "spruce", 4.2);
  add(0, -1, 35, "pine", 3.2);
  add(0, -1, 16, "maple", 5.0);

  add(13.1564, 9.9946, 72, "fir", 4.2);
  add(13.1564, 9.9946, 38, "spruce", 4.2);
  add(13.1564, 9.9946, 38, "pine", 3.2);
  add(13.1564, 9.9946, 18, "maple", 5.0);

  return result;
}

function applyTrunkBaseMudShader(material: THREE.Material) {
  if (!(material instanceof THREE.MeshStandardMaterial)) return;

  const previousCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (previousCompile) previousCompile.call(material, shader, renderer);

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
if (vTrunkHeightAboveRoot < 0.65) {
  vec3 dampGroundColor = vec3(0.048, 0.040, 0.030);
  vec3 mossBaseColor = vec3(0.042, 0.050, 0.034);
  float groundFactor = 1.0 - smoothstep(0.01, 0.60, vTrunkHeightAboveRoot);
  vec3 targetBase = mix(mossBaseColor, dampGroundColor, groundFactor * 0.65);
  diffuseColor.rgb = mix(diffuseColor.rgb, targetBase, groundFactor * 0.82);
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

  material.customProgramCacheKey = () => "st-elmo-trunk-base-mud-world-v6";
  material.needsUpdate = true;
}

const ST_ELMO_COASTAL_SSS_G = new THREE.Color(0x1daaa1);

function applyFoliageTranslucencyShader(material: THREE.Material) {
  if (!(material instanceof THREE.MeshStandardMaterial)) return;
  if (material.userData.stElmoFoliageTranslucencyApplied) return;
  material.userData.stElmoFoliageTranslucencyApplied = true;

  const previousCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (previousCompile) previousCompile(shader, renderer);

    shader.uniforms.uStElmoSSSg =
      shader.uniforms.uStElmoSSSg ?? { value: new THREE.Color(0x1daaa1) };
    shader.uniforms.uIsFoliage = {
      value: material.userData.isFoliage ? 1.0 : 0.0,
    };

    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
attribute float stElmoLeafThickness;
varying float vLeafThickness;
`,
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
vLeafThickness = stElmoLeafThickness;`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
uniform vec3 uStElmoSSSg;
uniform float uIsFoliage;
varying float vLeafThickness;
`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_begin>",
      `#include <normal_fragment_begin>
if (uIsFoliage > 0.5) {
  vec3 dndu = dFdx(normal);
  vec3 dndv = dFdy(normal);
  float nv = dot(dndu, dndu) + dot(dndv, dndv);
  roughnessFactor = max(roughnessFactor, sqrt(clamp(nv * 1.2, 0.0, 0.18)));
}
`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `#include <opaque_fragment>
// Back-lit chlorophyll transmission (thin-leaf SSS).
float backLight = max(0.0, dot(-normal, geometryViewDir));
float tipMask = 0.7 + 0.3 * (1.0 - smoothstep(0.0, 1.0, vLeafThickness));
vec3 ssColor = diffuseColor.rgb * uStElmoSSSg * tipMask * 0.18;
gl_FragColor.rgb += ssColor * pow(backLight, 2.2);

// Inner-canopy ambient occlusion proxy: darken only silhouettes
// so crown interiors stay clear while branch tips and edges get depth.
{
  vec3 dzdx = dFdx(geometryViewDir);
  vec3 dzdy = dFdy(geometryViewDir);
  float edge = length(dzdx) + length(dzdy);
  float innerAO = 1.0 - smoothstep(0.0, 2.2, edge);
  gl_FragColor.rgb *= (0.86 + 0.14 * innerAO);
}
`,
    );
  };

  material.customProgramCacheKey = () => "st-elmo-foliage-translucency-v3";
  material.needsUpdate = true;
}

function applyStElmoFoliageWetGlint(material: THREE.Material) {
  if (!(material instanceof THREE.MeshStandardMaterial)) return;
  if (material.userData.stElmoFoliageWetGlintApplied) return;
  material.userData.stElmoFoliageWetGlintApplied = true;

  const previousCompile = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    if (previousCompile) previousCompile(shader, renderer);

    shader.uniforms.uStElmoFoliageWetGlintStrength =
      shader.uniforms.uStElmoFoliageWetGlintStrength ?? { value: 1.0 };
    shader.uniforms.uIsFoliage =
      shader.uniforms.uIsFoliage ?? {
        value: material.userData.isFoliage ? 1.0 : 0.0,
      };

    if (!shader.fragmentShader.includes("uStElmoFoliageWetGlintStrength")) {
      const needsIsFoliageDecl = !shader.fragmentShader.includes(
        "uniform float uIsFoliage;",
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <common>",
        `#include <common>
        uniform float uStElmoFoliageWetGlintStrength;
        ${needsIsFoliageDecl ? "uniform float uIsFoliage;" : ""}
        `,
      );
      (material as any).userData.uStElmoFoliageWetGlintStrength =
        shader.uniforms.uStElmoFoliageWetGlintStrength;
    }

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
      // Wet leaf highlights belong to the native BRDF and its actual lights /
      // shadows. The previous view-aligned fake light normalized V + (-V),
      // an undefined operation. Keep this highlight in the real light response.
      if (uIsFoliage > 0.5) {
        roughnessFactor = max(0.24, roughnessFactor * mix(1.0, 0.68, clamp(uStElmoFoliageWetGlintStrength, 0.0, 1.0)));
      }`,
    );
  };

  material.customProgramCacheKey = () =>
    `${previousKey()}-st-elmo-foliage-wet-brdf-v3`;
  material.needsUpdate = true;
}

let sharedTrunkContactTexture: THREE.CanvasTexture | null = null;
function getTrunkContactDecalTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  if (sharedTrunkContactTexture) return sharedTrunkContactTexture;

  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const imgData = ctx.createImageData(128, 128);
  const data = imgData.data;

  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      const dx = x - 64;
      const dy = y - 64;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const angle = Math.atan2(dy, dx);

      const lobes = 1.0 + 0.18 * Math.cos(3 * angle) + 0.12 * Math.sin(5 * angle + 0.7) + 0.08 * Math.cos(7 * angle - 0.4);
      const normDist = dist / (58.0 * lobes);

      let factor = 1.0;
      if (normDist <= 0.18) {
        factor = 0.15 + (normDist / 0.18) * 0.15;
      } else if (normDist <= 0.72) {
        const t = (normDist - 0.18) / (0.72 - 0.18);
        const smooth = t * t * (3.0 - 2.0 * t);
        factor = 0.30 + smooth * 0.70;
      } else {
        factor = 1.0;
      }

      const idx = (y * 128 + x) * 4;
      const r = Math.round(25 + factor * 230);
      const g = Math.round(20 + factor * 235);
      const b = Math.round(15 + factor * 240);
      data[idx + 0] = Math.min(255, r);
      data[idx + 1] = Math.min(255, g);
      data[idx + 2] = Math.min(255, b);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);

  sharedTrunkContactTexture = new THREE.CanvasTexture(canvas);
  sharedTrunkContactTexture.wrapS = THREE.ClampToEdgeWrapping;
  sharedTrunkContactTexture.wrapT = THREE.ClampToEdgeWrapping;
  return sharedTrunkContactTexture;
}

let sharedDecalGeometry: THREE.BufferGeometry | null = null;
function getTrunkContactDecalGeometry(): THREE.BufferGeometry {
  if (!sharedDecalGeometry) {
    sharedDecalGeometry = new THREE.CircleGeometry(1.0, 24);
    sharedDecalGeometry.rotateX(-Math.PI / 2);
  }
  return sharedDecalGeometry;
}

let sharedDecalMaterial: THREE.MeshBasicMaterial | null = null;
function getTrunkContactDecalMaterial(): THREE.MeshBasicMaterial | null {
  if (!sharedDecalMaterial) {
    const tex = getTrunkContactDecalTexture();
    if (!tex) return null;
    sharedDecalMaterial = new THREE.MeshBasicMaterial({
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
  return sharedDecalMaterial;
}

type WindProfile = "tree" | "trunk" | "bush" | "fern" | "grass";
const sharedWindTimeUniform = { value: 0 };

function applyInstancedTreeWind(material: THREE.Material, profile: WindProfile = "tree") {
  const previousCompile = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    if (previousCompile) previousCompile(shader, renderer);

    shader.uniforms.uStElmoWindTime = sharedWindTimeUniform;
    material.userData.stElmoWindUniform = sharedWindTimeUniform;

    if (!shader.vertexShader.includes('uniform float uStElmoWindTime;')) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>\nuniform float uStElmoWindTime;`,
      );
    }

    const profileSettings: Record<WindProfile, { low: number; high: number; amplitude: number; phase: number; normalizedHeight: boolean }> = {
      // Tree trunks and canopies must share the same deformation field. They are
      // separate material batches of one prototype, so differing profiles make
      // the foliage visibly slide away from the trunk at their overlap.
      tree: { low: 0.0, high: 1.0, amplitude: 0.014, phase: 1.0, normalizedHeight: false },
      trunk: { low: 0.0, high: 1.0, amplitude: 0.014, phase: 1.0, normalizedHeight: false },
      bush: { low: 0.02, high: 0.88, amplitude: 0.22, phase: 1.35, normalizedHeight: true },
      fern: { low: 0.015, high: 0.92, amplitude: 0.15, phase: 1.55, normalizedHeight: true },
      grass: { low: 0.015, high: 0.88, amplitude: 165.0, phase: 1.8, normalizedHeight: true },
    };
    const settings = profileSettings[profile];
    if (settings.normalizedHeight && !shader.vertexShader.includes('attribute float stElmoWindHeight;')) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        '#include <common>\nattribute float stElmoWindHeight;',
      );
    }
    const heightExpression = settings.normalizedHeight ? 'stElmoWindHeight' : 'position.y';
    
    // Use one phase per placed plant, not one phase per vertex. This keeps
    // separately batched trunk and foliage meshes moving together as one tree.
    const windCode = `
float stElmoHeightMask = smoothstep(${settings.low.toFixed(3)}, ${settings.high.toFixed(3)}, ${heightExpression});
vec3 stElmoInstanceOrigin = modelMatrix[3].xyz;
#ifdef USE_INSTANCING
stElmoInstanceOrigin = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
#endif

float stElmoInstancePhase = stElmoInstanceOrigin.x * 0.17 + stElmoInstanceOrigin.z * 0.13;
float stElmoGust = sin(uStElmoWindTime * 0.48 + stElmoInstancePhase * ${settings.phase.toFixed(2)}) * 0.72
                 + sin(uStElmoWindTime * 0.79 + stElmoInstancePhase * 0.43) * 0.28;
float stElmoSway = stElmoHeightMask * stElmoGust * ${settings.amplitude.toFixed(3)};

// Apply world-aligned wind direction vector (matching rain slant: +X, +Z)
transformed.x += stElmoSway * 0.62;
transformed.z += stElmoSway * 0.78;
`;
    if (shader.vertexShader.includes('#include <project_vertex>')) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <project_vertex>',
        `${windCode}\n#include <project_vertex>`,
      );
    }
  };
  material.userData.stElmoWindEnabled = true;
  material.customProgramCacheKey = () => `${previousKey()}-st-elmo-instanced-${profile}-world-wind-v6`;
  material.needsUpdate = true;
}

function updateInstancedTreeWind(_materials: THREE.Material[], time: number) {
  sharedWindTimeUniform.value = time;
}

function cloneMaterial(source: THREE.Material, isFoliage: boolean, mossMaps?: StElmoMossMaps) {
  const material = source.clone();

  material.userData.stElmoVegetationOwned = true;
  material.userData.isFoliage = isFoliage;

  if (material instanceof THREE.MeshStandardMaterial) {
    material.depthWrite = true;
    material.depthTest = true;
    if (isFoliage) {
      material.transparent = false;
      material.alphaTest = Math.max(material.alphaTest, 0.38);
      material.side = THREE.DoubleSide;
      material.roughness = 0.96;
      if (material.color) {
        material.color.setRGB(
          material.color.r * 0.68,
          material.color.g * 0.74,
          material.color.b * 0.64,
        );
      }
      applyFoliageTranslucencyShader(material);
      applyStElmoFoliageWetGlint(material);
      applyStElmoCoastalStormShader(material);
    } else {
      material.roughness = 0.95;
      material.metalness = 0.0;
      applyTrunkBaseMudShader(material);
      if (mossMaps) applyStElmoMossShader(material, mossMaps, { coverage: 0.38, scale: 0.12, vertical: 0.82 });
    }
    applyInstancedTreeWind(material, isFoliage ? "tree" : "trunk");
  }

  return material;
}

function createNormalizedPrototype(scene: THREE.Object3D, mapleMode = false, mossMaps?: StElmoMossMaps): TreePrototype | null {
  scene.updateMatrixWorld(true);
  const rawMeshes: THREE.Mesh[] = [];
  scene.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!(mesh.isMesh && mesh.geometry && mesh.material)) return;

    const meshName = (mesh.name || "").toLowerCase();
    const parentName = (mesh.parent?.name || "").toLowerCase();
    const isExcluded =
      meshName.includes("lod1") ||
      meshName.includes("lod2") ||
      meshName.includes("lod3") ||
      meshName.includes("lod4") ||
      meshName.includes("collider") ||
      meshName.includes("proxy") ||
      meshName.includes("hitbox") ||
      parentName.includes("lod1") ||
      parentName.includes("lod2") ||
      parentName.includes("lod3") ||
      parentName.includes("lod4") ||
      parentName.includes("collider") ||
      parentName.includes("proxy") ||
      parentName.includes("hitbox");

    if (isExcluded) return;

    rawMeshes.push(mesh);
  });
  if (!rawMeshes.length) return null;

  _stElmoBox3A.set(new THREE.Vector3(), new THREE.Vector3());
  _stElmoBox3B.set(new THREE.Vector3(), new THREE.Vector3());
  const bounds = _stElmoBox3A;
  const baseBounds = _stElmoBox3B;
  const detached: Array<{
    geometry: THREE.BufferGeometry;
    material: THREE.Material;
    materialKey: string;
    isFoliage: boolean;
  }> = [];
  const materials = new Map<string, { material: THREE.Material; isFoliage: boolean }>();

  for (const source of rawMeshes) {
    const sourceMaterial = Array.isArray(source.material) ? source.material[0] : source.material;
    const name = `${source.name} ${sourceMaterial.name}`.toLowerCase();
    const isFoliage =
      Boolean(sourceMaterial.userData?.isFoliage) ||
      name.includes("leaf") ||
      name.includes("needle") ||
      name.includes("foliage") ||
      (!name.includes("bark") && !name.includes("trunk") && !name.includes("wood") && !mapleMode);

    const key = `${sourceMaterial.uuid}:${isFoliage ? "foliage" : "wood"}`;
    let record = materials.get(key);
    if (!record) {
      record = { material: cloneMaterial(sourceMaterial, isFoliage, mossMaps), isFoliage };
      materials.set(key, record);
    }

    const geometry = source.geometry.clone();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (geometry as any).stElmoOwnedByVegetationManager = true;
    // Delete unused extra vertex attributes on dense maple trees to reduce GPU bandwidth
    if (mapleMode) {
      if (geometry.attributes.COLOR_0) geometry.deleteAttribute("COLOR_0");
      if (geometry.attributes.COLOR_1) geometry.deleteAttribute("COLOR_1");
      if (geometry.attributes.color) geometry.deleteAttribute("color");
      if (geometry.attributes.TEXCOORD_1) geometry.deleteAttribute("TEXCOORD_1");
      if (geometry.attributes.uv1) geometry.deleteAttribute("uv1");
      if (geometry.attributes.uv2) geometry.deleteAttribute("uv2");
    }

    geometry.applyMatrix4(source.matrixWorld);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    _stElmoTempMesh.geometry = geometry;
    _stElmoTempMesh.material = record.material;
    bounds.expandByObject(_stElmoTempMesh);
    if (!isFoliage) baseBounds.expandByObject(_stElmoTempMesh);
    detached.push({ geometry, material: record.material, materialKey: key, isFoliage });
  }

  const size = bounds.getSize(_stElmoSizeVec);
  if (size.y <= 0.0001) return null;
  const center = bounds.getCenter(_stElmoCenterVec);
  const baseY = baseBounds.isEmpty() ? bounds.min.y : baseBounds.min.y;
  const normalize = 1 / size.y;

  for (const entry of detached) {
    entry.geometry.translate(-center.x, -baseY, -center.z);
    entry.geometry.scale(normalize, normalize, normalize);
    entry.geometry.computeBoundingBox();
    entry.geometry.computeBoundingSphere();
  }

  const grouped = new Map<string, { geometries: THREE.BufferGeometry[]; material: THREE.Material; isFoliage: boolean }>();
  for (const entry of detached) {
    let group = grouped.get(entry.materialKey);
    if (!group) {
      group = { geometries: [], material: entry.material, isFoliage: entry.isFoliage };
      grouped.set(entry.materialKey, group);
    }
    group.geometries.push(entry.geometry);
  }

  const entries: PrototypeEntry[] = [];
  for (const group of grouped.values()) {
    const geometry = group.geometries.length === 1
      ? group.geometries[0]
      : mergeGeometries(group.geometries, false);
    if (!geometry) continue;
    geometry.computeBoundingBox();
    geometry.boundingBox!.expandByScalar(0.015);
    geometry.boundingSphere = geometry.boundingBox!.getBoundingSphere(new THREE.Sphere());
    entries.push({ geometry, material: group.material, isFoliage: group.isFoliage });
    if (group.geometries.length > 1) group.geometries.forEach((g) => g.dispose());
  }

  return {
    entries,
    footprintRadius: Math.max(size.x, size.z) * 0.5 * normalize,
  };
}

/**
 * Restores the complete four-bush compound prototype from foliage_bush_runtime.glb
 * preserving the exact original aggregate appearance, density, scale, orientation,
 * and multi-bush cluster distribution.
 *
 * Each bush GLB mesh carries authored transforms in its node hierarchy, including the -90° X
 * rotation from FBX Z-up coordinates to Y-up and the cluster offsets that compose the four
 * distinct bush models. Baking mesh.matrixWorld into each geometry before merging produces
 * the authentic upright bushes with their full leaf crowns and multi-bush clusters.
 */
function createBushCompoundPrototype(scene: THREE.Object3D): TreePrototype {
  scene.updateMatrixWorld(true);

  const materialGroups = new Map<string, { geometries: THREE.BufferGeometry[]; material: THREE.Material }>();

  scene.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!(mesh.isMesh && mesh.geometry && mesh.material)) return;
    const source = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const matKey = source.uuid || source.name;
    let group = materialGroups.get(matKey);
    if (!group) {
      const material = source.clone();
      if (material instanceof THREE.MeshStandardMaterial) {
        material.transparent = false;
        material.alphaTest = 0.35;
        material.depthWrite = true;
        material.depthTest = true;
        material.side = THREE.DoubleSide;
        material.roughness = 0.92;
        material.color.setRGB(0.36, 0.42, 0.30);
        material.userData.isFoliage = true;
        applyFoliageTranslucencyShader(material);
        applyStElmoFoliageWetGlint(material);
        applyInstancedTreeWind(material, "bush");
      }
      group = { geometries: [], material };
      materialGroups.set(matKey, group);
    }

    const geometry = mesh.geometry.clone();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (geometry as any).stElmoOwnedByVegetationManager = true;
    geometry.applyMatrix4(mesh.matrixWorld);
    geometry.computeBoundingBox();
    const bounds = geometry.boundingBox;
    if (bounds) {
      const minY = bounds.min.y;
      const rangeY = Math.max(bounds.max.y - minY, 1e-5);
      const positions = geometry.getAttribute("position") as THREE.BufferAttribute;
      const windHeight = new Float32Array(positions.count);
      const leafThickness = new Float32Array(positions.count);
      for (let i = 0; i < positions.count; i += 1) {
        const v = THREE.MathUtils.clamp((positions.getY(i) - minY) / rangeY, 0, 1);
        windHeight[i] = v;
        leafThickness[i] = v;
      }
      geometry.setAttribute("stElmoWindHeight", new THREE.BufferAttribute(windHeight, 1));
      geometry.setAttribute("stElmoLeafThickness", new THREE.BufferAttribute(leafThickness, 1));
    }
    group.geometries.push(geometry);
  });

  const entries: PrototypeEntry[] = [];
  for (const group of materialGroups.values()) {
    const geometry = group.geometries.length === 1
      ? group.geometries[0]
      : mergeGeometries(group.geometries, false);
    if (!geometry) continue;
    geometry.computeBoundingSphere();
    entries.push({ geometry, material: group.material, isFoliage: true });
    if (group.geometries.length > 1) {
      group.geometries.forEach((g) => g.dispose());
    }
  }

  return {
    entries,
    footprintRadius: 3.5,
  };
}

function applyStElmoCoastalStormShader(material: THREE.Material) {
  if (!(material instanceof THREE.MeshStandardMaterial)) return;
  if (material.userData.stElmoCoastalStormApplied) return;
  material.userData.stElmoCoastalStormApplied = true;

  const previousCompile = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    if (previousCompile) previousCompile(shader, renderer);

    shader.uniforms.uStElmoSSSg = { value: ST_ELMO_COASTAL_SSS_G };
    material.userData.uStElmoSSSg = shader.uniforms.uStElmoSSSg;

    if (!shader.vertexShader.includes("attribute float stElmoLeafThickness;")) {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <common>",
        "#include <common>\nattribute float stElmoLeafThickness;",
      );
    }

    // Whole-tree deformation is owned by applyInstancedTreeWind, identically
    // for bark, branches, foliage and shadow depth. The former foliage-only
    // translation reset transformed and detached entire crowns from the trunk.
    // Coastal translucency/wet-lighting uniforms above remain intact.
  };
  material.userData.stElmoCoastalStormApplied = true;
  material.customProgramCacheKey = () =>
    `${previousKey()}-st-elmo-coastal-lighting-v6`;
  material.needsUpdate = true;
}

function chunkKey(x: number, z: number) {
  return `${Math.floor(x / CHUNK_SIZE)}_${Math.floor(z / CHUNK_SIZE)}`;
}

function makeJettyBushPlacements(): UnderstoryPlacement[] {
  const lighthouseX = 13.1564;
  const lighthouseZ = 9.9946;
  const maxRadius = 49.2;
  const random = seededRandom(0x4A37793);
  const placements: UnderstoryPlacement[] = [];

  const rows = [
    { z: 18.9, spread: 1.05, scaleMin: 0.28, scaleMax: 0.48 },
    { z: 20.45, spread: 1.20, scaleMin: 0.24, scaleMax: 0.46 },
    { z: 22.05, spread: 1.35, scaleMin: 0.22, scaleMax: 0.42 },
  ];

  for (const row of rows) {
    let index = 0;
    for (let x = -37; x <= 65; x += 2.0, index += 1) {
      const xJitter = (random() - 0.5) * 1.35;
      const zJitter = (random() - 0.5) * row.spread;
      const px = x + xJitter + (index % 2 === 0 ? -0.35 : 0.35);
      const pz = row.z + zJitter;

      const dx = px - lighthouseX;
      const dz = pz - lighthouseZ;
      if (dx * dx + dz * dz > maxRadius * maxRadius) continue;
      if (!isUnderstoryPlacementValid(px, pz, true)) continue;

      const skipChance = row.z < 20 ? 0.12 : row.z < 21.5 ? 0.09 : 0.16;
      if (random() < skipChance) continue;

      const scale = THREE.MathUtils.lerp(row.scaleMin, row.scaleMax, random());
      placements.push({
        species: "bush",
        variant: 0 as const,
        x: px,
        z: pz,
        scaleX: scale,
        scaleY: scale * THREE.MathUtils.lerp(0.94, 1.08, random()),
        scaleZ: scale,
        rotation: random() * Math.PI * 2,
        yOffset: -0.08,
        jettyBoundary: true,
      });
    }
  }

  const pocketSeeds = [
    [-31, 25.0], [-27, 27.0], [-21, 29.0],
    [53, 25.2], [57, 27.3], [59, 29.5],
    [5, 24.0], [13, 25.5], [21, 24.2],
  ] as const;

  for (const [baseX, baseZ] of pocketSeeds) {
    for (let i = 0; i < 3; i += 1) {
      const px = baseX + (random() - 0.5) * 3.4;
      const pz = baseZ + (random() - 0.5) * 2.8;
      const dx = px - lighthouseX;
      const dz = pz - lighthouseZ;
      if (dx * dx + dz * dz > maxRadius * maxRadius) continue;
      if (!isUnderstoryPlacementValid(px, pz, true)) continue;

      const scale = THREE.MathUtils.lerp(0.24, 0.44, random());
      placements.push({
        species: "bush",
        variant: 0 as const,
        x: px,
        z: pz,
        scaleX: scale,
        scaleY: scale * THREE.MathUtils.lerp(0.95, 1.10, random()),
        scaleZ: scale,
        rotation: random() * Math.PI * 2,
        yOffset: -0.08,
        jettyBoundary: true,
      });
    }
  }

  return placements;
}

function makePerimeterLandmarkPlacements(species: UnderstorySpecies): UnderstoryPlacement[] {
  const placements: UnderstoryPlacement[] = [];
  const rand = seededRandom(species === "bush" ? 0x93FA11 : 0x7E3A94);

  const housePoints: [number, number][] = [];
  for (let x = -6.4; x <= 6.4; x += 0.85) {
    if (Math.abs(x) < 0.9) continue;
    housePoints.push([x, 0.65]);
    housePoints.push([x, -0.25]);
  }
  for (let z = -6.8; z <= 0.6; z += 0.9) {
    housePoints.push([6.65, z]);
    housePoints.push([-6.65, z]);
  }
  for (let x = -6.4; x <= 6.4; x += 1.0) {
    housePoints.push([x, -7.05]);
  }

  const lightPoints: [number, number][] = [];
  const lightRadius = 6.6;
  const lightCount = 28;
  for (let i = 0; i < lightCount; i++) {
    const ang = (i / lightCount) * Math.PI * 2;
    if (ang > 4.2 && ang < 5.2) continue;
    lightPoints.push([
      13.1564 + Math.cos(ang) * lightRadius,
      9.9946 + Math.sin(ang) * lightRadius,
    ]);
  }

  const shedPoints: [number, number][] = [];
  for (let x = 27.6; x <= 32.4; x += 0.8) {
    shedPoints.push([x, -28.9]);
    shedPoints.push([x, -33.1]);
  }
  for (let z = -32.8; z <= -29.2; z += 0.8) {
    shedPoints.push([27.5, z]);
    shedPoints.push([32.5, z]);
  }

  const allPoints = [...housePoints, ...lightPoints, ...shedPoints];

  for (const [bx, bz] of allPoints) {
    const x = bx + (rand() - 0.5) * 0.45;
    const z = bz + (rand() - 0.5) * 0.45;

    if (species === "bush") {
      const scale = THREE.MathUtils.lerp(0.26, 0.42, rand());
      placements.push({
        species: "bush",
        variant: 0 as const,
        x,
        z,
        scaleX: scale,
        scaleY: scale * THREE.MathUtils.lerp(0.95, 1.15, rand()),
        scaleZ: scale,
        rotation: rand() * Math.PI * 2,
        yOffset: -0.06,
        jettyBoundary: false,
      });
    } else {
      const scale = THREE.MathUtils.lerp(0.65, 0.95, rand());
      placements.push({
        species: "fern",
        variant: 0 as const,
        x: x + (rand() - 0.5) * 0.25,
        z: z + (rand() - 0.5) * 0.25,
        scaleX: scale,
        scaleY: scale * THREE.MathUtils.lerp(0.90, 1.10, rand()),
        scaleZ: scale,
        rotation: rand() * Math.PI * 2,
        yOffset: -0.08,
        jettyBoundary: false,
      });
    }
  }

  return placements;
}

function buildUnderstoryPlacements(target: number, species: UnderstorySpecies = "bush"): UnderstoryPlacement[] {
  const placements: UnderstoryPlacement[] = [];
  const step = species === "bush" ? 2.1 : 2.5;
  const minSpacing = species === "bush" ? 0.85 : 1.35;
  const seed = species === "bush" ? 0xB751 : 0xF3A7;
  const hash = (ix: number, iz: number, extra: number) => {
    let h = Math.imul(ix | 0, 374761393);
    h = Math.imul(h ^ Math.imul(iz | 0, 668265263), 1274126177);
    h = Math.imul(h ^ (h >>> 13), 2246822519);
    h ^= extra | 0;
    return (h >>> 0) / 4294967296;
  };

  const buckets = new Map<string, UnderstoryPlacement[]>();
  const cell = minSpacing * 1.4;
  for (let iz = Math.floor(WORLD_MIN_Z / step); iz <= Math.ceil(WORLD_MAX_Z / step) && placements.length < target; iz += 1) {
    for (let ix = Math.floor(WORLD_MIN_X / step); ix <= Math.ceil(WORLD_MAX_X / step) && placements.length < target; ix += 1) {
      const x = ix * step + (hash(ix, iz, seed + 17) - 0.5) * step * 0.9;
      const z = iz * step + (hash(ix, iz, seed + 31) - 0.5) * step * 0.9;
      if (!isUnderstoryPlacementValid(x, z, false)) continue;
      const baseDensity = species === "bush" ? 0.78 : 0.68;
      const localBoost = landmarkFocus(x, z) * (species === "bush" ? 0.28 : 0.24);
      const density = Math.min(0.96, baseDensity + 0.22 * hash(ix, iz, seed + 101) + localBoost);
      if (hash(ix, iz, seed + 131) > density) continue;

      const bx = Math.floor(x / cell);
      const bz = Math.floor(z / cell);
      let tooClose = false;
      for (let dx = -1; dx <= 1 && !tooClose; dx += 1) {
        for (let dz = -1; dz <= 1; dz += 1) {
          const list = buckets.get(`${bx + dx}_${bz + dz}`);
          if (!list) continue;
          for (const p of list) {
            const ddx = p.x - x;
            const ddz = p.z - z;
            if (ddx * ddx + ddz * ddz < minSpacing * minSpacing) {
              tooClose = true;
              break;
            }
          }
          if (tooClose) break;
        }
      }
      if (tooClose) continue;

      const size = hash(ix, iz, seed + 71);
      const scale = species === "bush"
        ? THREE.MathUtils.lerp(0.24, 0.46, size)
        : THREE.MathUtils.lerp(0.85, 1.45, size);
      const p: UnderstoryPlacement = {
        species,
        variant: 0 as const,
        x,
        z,
        scaleX: scale,
        scaleY: scale,
        scaleZ: scale,
        rotation: hash(ix, iz, seed + 53) * Math.PI * 2,
        yOffset: species === "bush" ? -0.08 : -0.12,
      };
      placements.push(p);
      const key = `${bx}_${bz}`;
      const list = buckets.get(key) ?? [];
      list.push(p);
      buckets.set(key, list);
    }
  }

  if (species === "bush") {
    const jetty = makeJettyBushPlacements();
    jetty.forEach((p) => {
      placements.push(p);
    });
  }

  const perimeter = makePerimeterLandmarkPlacements(species);
  perimeter.forEach((p) => {
    placements.push(p);
  });

  return placements;
}

/**
 * Prepares immutable geometry+material parts from the lump-grass GLB for instancing.
 *
 * Like createBushCompoundPrototype, we do NOT call geometry.applyMatrix4(object.matrixWorld):
 * the grass source meshes are authored in local +Y-up space, and baking the node's world
 * matrix would corrupt that orientation. The per-instance transform (which includes the
 * authored node's localMatrix) handles placement; the geometry remains in native local space.
 */
function prepareAuthoredGrassMaterials(scene: THREE.Object3D): Array<{
  geometry: THREE.BufferGeometry;
  material: THREE.MeshStandardMaterial;
  localMatrix: THREE.Matrix4;
}> {
  scene.updateMatrixWorld(true);

  const prepared: Array<{
    geometry: THREE.BufferGeometry;
    material: THREE.MeshStandardMaterial;
    localMatrix: THREE.Matrix4;
  }> = [];

  const materialCache = new Map<string, THREE.MeshStandardMaterial>();

  scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || !object.geometry || !object.material) return;

    const sourceMaterial = Array.isArray(object.material)
      ? object.material[0]
      : object.material;
    if (!(sourceMaterial instanceof THREE.MeshStandardMaterial)) return;

    let material = materialCache.get(sourceMaterial.uuid);
    if (!material) {
      material = sourceMaterial.clone();
      material.name = `st-elmo-lump-grass-${materialCache.size}`;
      material.side = THREE.DoubleSide;
      material.transparent = false;
      material.depthWrite = true;
      material.depthTest = true;
      material.color.setRGB(0.38, 0.44, 0.30);
      material.roughness = 0.92;
      applyFoliageTranslucencyShader(material);
      applyStElmoFoliageWetGlint(material);
      applyInstancedTreeWind(material, "grass");
      materialCache.set(sourceMaterial.uuid, material);
    }

    const geometry = object.geometry.clone();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (geometry as any).stElmoOwnedByVegetationManager = true;
    // Grass source meshes are authored in local space. Do NOT bake the node's world matrix
    // into the geometry — that corrupts the native +Y-up orientation used by the wind shader.
    // The localMatrix on the GrassPart entry preserves the authored node transform for instancing.
    geometry.computeBoundingBox();
    const bounds = geometry.boundingBox;
    if (bounds) {
      const minZ = bounds.min.z;
      const rangeZ = Math.max(bounds.max.z - minZ, 1e-5);
      const positions = geometry.getAttribute("position") as THREE.BufferAttribute;
      const heightsScratch = _stElmoHeightsScratchRef;
      if (heightsScratch.length < positions.count) {
        _stElmoHeightsScratchRef = new Float32Array(positions.count);
      }
      for (let i = 0; i < positions.count; i += 1) {
        heightsScratch[i] = THREE.MathUtils.clamp((positions.getZ(i) - minZ) / rangeZ, 0, 1);
      }
      _stElmoHeightAttr.array.set(heightsScratch.subarray(0, _stElmoHeightAttr.array.length));
      _stElmoHeightAttr.needsUpdate = true;
      _stElmoThicknessAttr.array.set(heightsScratch.subarray(0, _stElmoThicknessAttr.array.length));
      _stElmoThicknessAttr.needsUpdate = true;
      geometry.setAttribute("stElmoWindHeight", _stElmoHeightAttr);
      geometry.setAttribute("stElmoLeafThickness", _stElmoThicknessAttr);
    }

    prepared.push({
      geometry,
      material,
      localMatrix: object.matrix.clone(),
    });
  });

  return prepared;
}

function makeTreeBaseGrassPlacements(forestPlacements: Placement[]): GrassPlacement[] {
  const random = seededRandom(0x7A4C19);
  const placements: GrassPlacement[] = [];

  for (const tree of forestPlacements) {
    const focus = landmarkFocus(tree.x, tree.z);
    const count =
      GRASS_PER_TREE +
      (focus > 0.35
        ? Math.round(GRASS_EXTRA_NEAR_LANDMARK * focus)
        : 0);

    const maxRadius = GRASS_MAX_RADIUS + 0.55 * focus;

    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const radius = GRASS_MIN_RADIUS + random() * (maxRadius - GRASS_MIN_RADIUS);

      const x = tree.x + Math.cos(angle) * radius;
      const z = tree.z + Math.sin(angle) * radius;

      if (!isTreeGroundPlacementValid(x, z)) continue;

      const edgeFade = 1 - (radius - GRASS_MIN_RADIUS) / Math.max(maxRadius - GRASS_MIN_RADIUS, 0.0001);
      const baseHeight = THREE.MathUtils.lerp(0.85, 1.20, random());
      const scale = baseHeight * THREE.MathUtils.lerp(0.82, 1.08, Math.max(0, edgeFade));

      placements.push({
        x,
        z,
        rotation: random() * Math.PI * 2,
        scale,
        tiltX: (random() - 0.5) * (0.12 + edgeFade * 0.10),
        tiltZ: (random() - 0.5) * (0.12 + edgeFade * 0.10),
      });
    }
  }

  return placements;
}

export default function StElmoVegetationManager() {
  const { camera, scene } = useThree();
  const lastCameraPosition = useRef(new THREE.Vector3(Infinity, Infinity, Infinity));
  const windMaterials = useRef<THREE.Material[]>([]);


  const pine = useGLTF(PINE_PATH);
  const maple = useGLTF(MAPLE_PATH);
  const fir = useGLTF(FIR_PATH);
  const spruce = useGLTF(SPRUCE_PATH);
  const bush = useGLTF(BUSH_PATH);
  const grass = useGLTF(GRASS_PATH);
  const [mossColor, mossNormal, mossRoughness, mossHeight, mossAO] = useTexture([
    "/objects/case01/moss_01a/Moss01A_1K/Moss01A _Color_1K.png",
    "/objects/case01/moss_01a/Moss01A_1K/Moss01A _NM_1K.png",
    "/objects/case01/moss_01a/Moss01A_1K/Moss01A _Roughness_1K.png",
    "/objects/case01/moss_01a/Moss01A_1K/Moss01A _Height_1K.png",
    "/objects/case01/moss_01a/Moss01A_1K/Moss01A _AO_1K.png",
  ]);

  const mossMaps = useMemo<StElmoMossMaps>(() => {
    mossColor.colorSpace = THREE.SRGBColorSpace;
    for (const texture of [mossColor, mossNormal, mossRoughness, mossHeight, mossAO]) {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = 4;
      texture.needsUpdate = true;
    }
    return { color: mossColor, normal: mossNormal, roughness: mossRoughness, height: mossHeight, ao: mossAO };
  }, [mossColor, mossNormal, mossRoughness, mossHeight, mossAO]);

  const prototypes = useMemo(() => {
    const pineProto = createNormalizedPrototype(pine.scene, false, mossMaps);
    const mapleNodes: THREE.Object3D[] = [];
    maple.scene.traverse((node) => {
      if (node.name === "Maple" || node.name === "Maple001") mapleNodes.push(node);
    });
    if (mapleNodes.length < 2 && maple.scene.children.length >= 2) {
      mapleNodes.length = 0;
      mapleNodes.push(maple.scene.children[0], maple.scene.children[1]);
    }
    const mapleProtos = mapleNodes.length >= 2
      ? [createNormalizedPrototype(mapleNodes[0], true, mossMaps), createNormalizedPrototype(mapleNodes[1], true, mossMaps)]
      : [];
    const firProto = createNormalizedPrototype(fir.scene, false, mossMaps);
    const spruceProto = createNormalizedPrototype(spruce.scene, false, mossMaps);
    const bushProto = createBushCompoundPrototype(bush.scene);

    return { pine: pineProto, maple: mapleProtos, fir: firProto, spruce: spruceProto, bush: bushProto };
  }, [fir.scene, maple.scene, pine.scene, spruce.scene, bush.scene, mossMaps]);

  const forestPlacements = useMemo(() => {
    const nativeFirHeight = 18.3;
    const conifers = makeCoastalConiferPlacements(nativeFirHeight);
    const pines: Placement[] = makeForestTreePlacements().map((p) => ({
      ...p,
      species: "pine" as const,
      variant: 0 as const,
    }));
    const mapleFootprint = prototypes.maple.length >= 2
      ? ((prototypes.maple[0]?.footprintRadius ?? 0.25) + (prototypes.maple[1]?.footprintRadius ?? 0.25)) * 0.5
      : 0.25;
    const maples: Placement[] = prototypes.maple.length >= 2
      ? makeMapleTreePlacements(mapleFootprint).map((p) => ({
          ...p,
          species: "maple" as const,
          variant: (p.variant ?? 0) as 0 | 1,
          yOffset: p.yOffset === 0 || p.yOffset === undefined ? -0.22 : p.yOffset,
        }))
      : [];

    const base = [...conifers, ...pines, ...maples];
    const focused = makeFocusedTreePlacements(base);
    // Some legacy populations predate the landmark exclusion checks. Apply the
    // building footprint once after combining all sources, before grass/decals
    // and instanced trunk/crown batches are derived from these placements.
    return [...base, ...focused].filter((p) => !insideMaintenanceShed(p.x, p.z));
  }, [prototypes.maple]);

  const bushPlacements = useMemo(() => buildUnderstoryPlacements(20000, "bush"), []);
  const grassPlacements = useMemo(() => makeTreeBaseGrassPlacements(forestPlacements), [forestPlacements]);
  const grassSourceParts = useMemo(() => prepareAuthoredGrassMaterials(grass.scene), []); // [] deps: built once; never re-created by GLTF re-resolution

  const sceneData = useMemo(() => {
    const root = new THREE.Group();
    root.name = "st-elmo-vegetation-manager";
    const shadowByMaterial = new Map<THREE.Material, THREE.MeshDepthMaterial>();
    const getWindDepth = (source: THREE.Material) => {
      const cached = shadowByMaterial.get(source);
      if (cached) return cached;
      const surface = source as THREE.MeshStandardMaterial;
      const depth = new THREE.MeshDepthMaterial({
        map: surface.map ?? null, alphaMap: surface.alphaMap ?? null,
        alphaTest: surface.alphaTest, side: surface.side,
        displacementMap: surface.displacementMap ?? null,
        displacementScale: surface.displacementScale, displacementBias: surface.displacementBias,
      });
      // Exact same field, instance origin and shared clock as canopy beauty.
      applyInstancedTreeWind(depth, "tree");
      shadowByMaterial.set(source, depth);
      return depth;
    };

    const speciesPrototypes: Record<Exclude<VegetationSpecies, "maple">, TreePrototype | null> = {
      fir: prototypes.fir,
      spruce: prototypes.spruce,
      pine: prototypes.pine,
    };

    // 1. Group all placements by 75m spatial cell
    const cellTreePlacements = new Map<string, Placement[]>();
    for (let i = 0; i < forestPlacements.length; i++) {
      const p = forestPlacements[i];
      const key = chunkKey(p.x, p.z);
      const list = cellTreePlacements.get(key) ?? [];
      list.push(p);
      cellTreePlacements.set(key, list);
    }

    const cellBushPlacements = new Map<string, UnderstoryPlacement[]>();
    for (let i = 0; i < bushPlacements.length; i++) {
      const p = bushPlacements[i];
      const key = chunkKey(p.x, p.z);
      const list = cellBushPlacements.get(key) ?? [];
      list.push(p);
      cellBushPlacements.set(key, list);
    }

    const cellGrassPlacements = new Map<string, GrassPlacement[]>();
    for (let i = 0; i < grassPlacements.length; i++) {
      const p = grassPlacements[i];
      const key = chunkKey(p.x, p.z);
      const list = cellGrassPlacements.get(key) ?? [];
      list.push(p);
      cellGrassPlacements.set(key, list);
    }

    const allCellKeys = new Set([
      ...cellTreePlacements.keys(),
      ...cellBushPlacements.keys(),
      ...cellGrassPlacements.keys(),
    ]);

    const cells: SpatialCellData[] = [];
    const matrix = new THREE.Matrix4();
    const treeMatrix = new THREE.Matrix4();
    const authoredMatrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const axis = new THREE.Vector3(0, 1, 0);
    const euler = new THREE.Euler(0, 0, 0, "YXZ");

    const decalGeo = getTrunkContactDecalGeometry();
    const decalMat = getTrunkContactDecalMaterial();

    for (const cellKey of allCellKeys) {
      const [cx, cz] = cellKey.split("_").map(Number);
      const minX = cx * CHUNK_SIZE;
      const maxX = minX + CHUNK_SIZE;
      const minZ = cz * CHUNK_SIZE;
      const maxZ = minZ + CHUNK_SIZE;

      const cellGroup = new THREE.Group();
      cellGroup.name = `st-elmo-veg-cell-${cellKey}`;
      cellGroup.userData.stElmoVegetationChunk = true;

      const treesGroup = new THREE.Group();
      treesGroup.name = `st-elmo-trees-cell-${cellKey}`;
      cellGroup.add(treesGroup);

      const understoryGroup = new THREE.Group();
      understoryGroup.name = `st-elmo-understory-cell-${cellKey}`;
      understoryGroup.userData.stElmoUnderstoryChunk = true;
      cellGroup.add(understoryGroup);

      const grassGroup = new THREE.Group();
      grassGroup.name = `st-elmo-grass-cell-${cellKey}`;
      grassGroup.userData.stElmoTreeBaseGrassChunk = true;
      cellGroup.add(grassGroup);

      const shadowMeshes: SubbatchBounds[] = [];
      const grassSubbatches: SubbatchBounds[] = [];
      const bushSubbatches: SubbatchBounds[] = [];

      // A. Populate Trees in this cell
      const treeList = cellTreePlacements.get(cellKey) ?? [];
      if (treeList.length > 0) {
        // Group by species & variant
        const subSpecies = new Map<string, Placement[]>();
        for (let i = 0; i < treeList.length; i++) {
          const item = treeList[i];
          const k = `${item.species}_${item.variant}`;
          const list = subSpecies.get(k) ?? [];
          list.push(item);
          subSpecies.set(k, list);
        }

        for (const [k, groupItems] of subSpecies) {
          const sample = groupItems[0];
          const proto = sample.species === "maple"
            ? prototypes.maple[sample.variant]
            : speciesPrototypes[sample.species];
          if (!proto) continue;

          // Sub-batch this species/variant onto a tighter grid. Every instance is
          // kept exactly once with identical transform; only the draw batching
          // changes so each InstancedMesh has a tight bounding sphere.
          const treeBatches = new Map<string, Placement[]>();
          for (let i = 0; i < groupItems.length; i++) {
            const item = groupItems[i];
            const batchKey = `${Math.floor(item.x / TREE_SUBBATCH_SIZE)}_${Math.floor(item.z / TREE_SUBBATCH_SIZE)}`;
            const list = treeBatches.get(batchKey) ?? [];
            list.push(item);
            treeBatches.set(batchKey, list);
          }

          let treeBatchIndex = 0;
          for (const batchItems of treeBatches.values()) {
            let tMinX = Infinity, tMaxX = -Infinity, tMinZ = Infinity, tMaxZ = -Infinity;
            for (let i = 0; i < batchItems.length; i++) {
              const item = batchItems[i];
              if (item.x < tMinX) tMinX = item.x;
              if (item.x > tMaxX) tMaxX = item.x;
              if (item.z < tMinZ) tMinZ = item.z;
              if (item.z > tMaxZ) tMaxZ = item.z;
            }

            for (let eIdx = 0; eIdx < proto.entries.length; eIdx++) {
              const entry = proto.entries[eIdx];
              const mesh = new THREE.InstancedMesh(entry.geometry, entry.material, batchItems.length);
              mesh.name = `st-elmo-veg-${k}-cell-${cellKey}-e${eIdx}-b${treeBatchIndex}`;
              mesh.castShadow = false;
              mesh.receiveShadow = true;
              mesh.frustumCulled = true;
              mesh.userData.stElmoVegetationShadowCaster = entry.isFoliage;
              if (entry.isFoliage) mesh.customDepthMaterial = getWindDepth(entry.material);
              // Static instance matrix storage: matrices are written once at
              // placement and never updated per-frame (wind is a shader-side
              // vertex transform, not a CPU matrix update).
              mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);

              for (let i = 0; i < batchItems.length; i++) {
                const item = batchItems[i];
                position.set(
                  item.x,
                  stElmoTerrainHeight(item.x, item.z) + (item.yOffset ?? 0),
                  item.z,
                );
                quaternion.setFromAxisAngle(axis, item.rotation || 0);
                scale.set(item.scaleX, item.scaleY, item.scaleZ);
                matrix.compose(position, quaternion, scale);
                mesh.setMatrixAt(i, matrix);
              }

              mesh.instanceMatrix.needsUpdate = true;
              mesh.computeBoundingSphere();
              mesh.matrixAutoUpdate = false;
              mesh.updateMatrix();
              mesh.instanceMatrix.needsUpdate = false;
              treesGroup.add(mesh);

              if (entry.isFoliage) {
                shadowMeshes.push({ mesh, minX: tMinX, maxX: tMaxX, minZ: tMinZ, maxZ: tMaxZ });
              }
            }
            treeBatchIndex += 1;
          }
        }

        // Single coalesced contact decal mesh for all trees in this spatial cell
        if (decalMat && decalGeo) {
          const decalMesh = new THREE.InstancedMesh(decalGeo, decalMat, treeList.length);
          decalMesh.name = `st-elmo-veg-decals-cell-${cellKey}`;
          decalMesh.castShadow = false;
          decalMesh.receiveShadow = false;
          decalMesh.frustumCulled = true;

          for (let i = 0; i < treeList.length; i++) {
            const item = treeList[i];
            const gy = stElmoTerrainHeight(item.x, item.z);
            position.set(item.x, gy + 0.008, item.z);
            quaternion.setFromAxisAngle(axis, item.rotation || 0);

            const footprint = item.species === "maple"
              ? (item.variant === 1 ? prototypes.maple[1]?.footprintRadius ?? 0.25 : prototypes.maple[0]?.footprintRadius ?? 0.25)
              : (speciesPrototypes[item.species]?.footprintRadius ?? 0.6);
            const decalRadius = (footprint || 0.6) * Math.max(item.scaleX, item.scaleZ) * 1.22;
            scale.set(decalRadius, 1.0, decalRadius);
            matrix.compose(position, quaternion, scale);
            decalMesh.setMatrixAt(i, matrix);
          }

          decalMesh.instanceMatrix.needsUpdate = true;
          decalMesh.computeBoundingSphere();
          decalMesh.matrixAutoUpdate = false;
          decalMesh.updateMatrix();
          decalMesh.instanceMatrix.needsUpdate = false;
          treesGroup.add(decalMesh);
        }
      }

      // B. Populate Understory Bushes in this cell (restored four-bush compound prototype)
      const bushList = cellBushPlacements.get(cellKey) ?? [];
      if (bushList.length > 0 && prototypes.bush) {
        // Sub-batch bush instances onto a 25m spatial grid within the 75m cell so
        // Three.js frustum culling can reject sub-batches behind or beside the camera,
        // eliminating tens of millions of off-screen triangles while keeping all
        // on-screen bushes 100% visible with full detail and wind animation.
        const bushBatches = new Map<string, UnderstoryPlacement[]>();
        for (let i = 0; i < bushList.length; i++) {
          const p = bushList[i];
          const batchKey = `${Math.floor(p.x / BUSH_SUBBATCH_SIZE)}_${Math.floor(p.z / BUSH_SUBBATCH_SIZE)}`;
          const list = bushBatches.get(batchKey) ?? [];
          list.push(p);
          bushBatches.set(batchKey, list);
        }

        let bushBatchIndex = 0;
        for (const batchList of bushBatches.values()) {
          let bMinX = Infinity, bMaxX = -Infinity, bMinZ = Infinity, bMaxZ = -Infinity;
          for (let i = 0; i < batchList.length; i++) {
            const p = batchList[i];
            if (p.x < bMinX) bMinX = p.x;
            if (p.x > bMaxX) bMaxX = p.x;
            if (p.z < bMinZ) bMinZ = p.z;
            if (p.z > bMaxZ) bMaxZ = p.z;
          }

          for (let eIdx = 0; eIdx < prototypes.bush.entries.length; eIdx++) {
            const entry = prototypes.bush.entries[eIdx];
            const mesh = new THREE.InstancedMesh(entry.geometry, entry.material, batchList.length);
            mesh.name = `st-elmo-bush-cell-${cellKey}-e${eIdx}-b${bushBatchIndex}`;
            mesh.castShadow = false;
            mesh.receiveShadow = false;
            mesh.frustumCulled = true;
            mesh.userData.stElmoUnderstoryChunk = true;
            mesh.userData.stElmoVegetationShadowCaster = entry.isFoliage;
            // Bush instances are static after placement: pin to VRAM.
            mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);

            for (let i = 0; i < batchList.length; i++) {
              const p = batchList[i];
              position.set(p.x, stElmoTerrainHeight(p.x, p.z) + (p.yOffset ?? -0.08), p.z);
              quaternion.setFromAxisAngle(axis, p.rotation);
              scale.set(p.scaleX, p.scaleY, p.scaleZ);
              matrix.compose(position, quaternion, scale);
              mesh.setMatrixAt(i, matrix);
            }

            mesh.instanceMatrix.needsUpdate = true;
            mesh.computeBoundingSphere();
            mesh.matrixAutoUpdate = false;
            mesh.updateMatrix();
            mesh.instanceMatrix.needsUpdate = false;
            understoryGroup.add(mesh);
            bushSubbatches.push({ mesh, minX: bMinX, maxX: bMaxX, minZ: bMinZ, maxZ: bMaxZ });
          }
          bushBatchIndex += 1;
        }
      }

      // C. Populate Tree Base Grass in this cell
      const grassList = cellGrassPlacements.get(cellKey) ?? [];
      if (grassList.length > 0 && grassSourceParts.length > 0) {
        const grassBatches = new Map<string, GrassPlacement[]>();
        for (let i = 0; i < grassList.length; i++) {
          const p = grassList[i];
          const batchKey = `${Math.floor(p.x / GRASS_SUBBATCH_SIZE)}_${Math.floor(p.z / GRASS_SUBBATCH_SIZE)}`;
          const list = grassBatches.get(batchKey) ?? [];
          list.push(p);
          grassBatches.set(batchKey, list);
        }

        let grassBatchIndex = 0;
        for (const batchList of grassBatches.values()) {
          let gMinX = Infinity, gMaxX = -Infinity, gMinZ = Infinity, gMaxZ = -Infinity;
          for (let i = 0; i < batchList.length; i++) {
            const p = batchList[i];
            if (p.x < gMinX) gMinX = p.x;
            if (p.x > gMaxX) gMaxX = p.x;
            if (p.z < gMinZ) gMinZ = p.z;
            if (p.z > gMaxZ) gMaxZ = p.z;
          }

          for (let partIndex = 0; partIndex < grassSourceParts.length; partIndex++) {
            const source = grassSourceParts[partIndex];
            const mesh = new THREE.InstancedMesh(source.geometry, source.material, batchList.length);
            mesh.name = `st-elmo-grass-cell-${cellKey}-p${partIndex}-b${grassBatchIndex}`;
            mesh.castShadow = false;
            mesh.receiveShadow = false;
            mesh.frustumCulled = true;
            mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
            mesh.userData.stElmoUnderstoryChunk = true;
            mesh.userData.stElmoTreeBaseGrassChunk = true;

            for (let i = 0; i < batchList.length; i++) {
              const p = batchList[i];
              position.set(p.x, stElmoTerrainHeight(p.x, p.z) + 0.004, p.z);
              euler.set(p.tiltX, p.rotation, p.tiltZ, "YXZ");
              quaternion.setFromEuler(euler);
              scale.setScalar(p.scale * LUMP_GRASS_SOURCE_SCALE);
              treeMatrix.compose(position, quaternion, scale);

              authoredMatrix.copy(treeMatrix).multiply(source.localMatrix);
              matrix.copy(authoredMatrix);
              mesh.setMatrixAt(i, matrix);
            }

            mesh.instanceMatrix.needsUpdate = true;
            mesh.computeBoundingSphere();
            mesh.matrixAutoUpdate = false;
            mesh.updateMatrix();
            mesh.instanceMatrix.needsUpdate = false;
            grassGroup.add(mesh);
            grassSubbatches.push({ mesh, minX: gMinX, maxX: gMaxX, minZ: gMinZ, maxZ: gMaxZ });
          }
          grassBatchIndex += 1;
        }
      }

      root.add(cellGroup);

      cells.push({
        cellKey,
        minX,
        maxX,
        minZ,
        maxZ,
        group: cellGroup,
        treesGroup,
        understoryGroup,
        grassGroup,
        bushSubbatches,
        grassSubbatches,
        shadowMeshes,
        isJetty: bushList.some((item) => item.jettyBoundary === true),
      });
    }

    const runtimeData: VegetationRuntimeData = {
      root,
      cells,
      vegetationChunks: cells.map((c) => c.treesGroup),
      understoryRoot: root,
      understoryMeshes: [],
      grassChunks: cells.map((c) => c.grassGroup),
    };

    if (stElmoPerformanceDiagnosticsEnabled()) {
      (window as any).__stElmoVegetationRuntime = runtimeData;
      (window as any).__stElmoToggleUnderstory = (disable: boolean) => {
        cells.forEach((c) => {
          c.understoryGroup.visible = !disable;
          c.grassGroup.visible = !disable;
        });
      };
      (window as any).__stElmoToggleTrees = (disable: boolean) => {
        cells.forEach((c) => {
          c.treesGroup.visible = !disable;
        });
      };
    }

    return runtimeData;
  }, [
    bushPlacements,
    forestPlacements,
    grassPlacements,
    grassSourceParts,
    prototypes.bush,
    prototypes.fir,
    prototypes.maple,
    prototypes.pine,
    prototypes.spruce,
  ]);

  const sceneRoot = sceneData.root;
  useEffect(() => {
    scene.userData.dynamicShadowCasters = sceneRoot;
    return () => { if (scene.userData.dynamicShadowCasters === sceneRoot) delete scene.userData.dynamicShadowCasters; };
  }, [scene, sceneRoot]);
  const visibilityController = useMemo(
    () => new VegetationVisibilityController(sceneData.cells),
    [sceneData.cells],
  );

  useEffect(() => {
    if (!stElmoPerformanceDiagnosticsEnabled()) return;
    const applyDiagnosticVisibility = () => {
      visibilityController.update(camera.position.x, camera.position.z);
    };
    window.addEventListener("st-elmo:performanceToggle", applyDiagnosticVisibility);
    return () => window.removeEventListener("st-elmo:performanceToggle", applyDiagnosticVisibility);
  }, [camera, visibilityController]);

  // ------------------------------------------------------------------
  // Early-Z depth pre-pass for opaque foliage.
  //
  // Goal: let the GPU reject occluded canopy fragments before the heavy
  // per-fragment lighting/SSS/wet-glint shader runs. We do this by:
  //
  //  1. Rendering all opaque foliage instances once with a cheap
  //     depth-only shader (colorWrite=false, depthWrite=true) before
  //     the main beauty pass. This fills the depth buffer with the
  //     nearest canopy surface.
  //
  //  2. Rendering the beauty pass with depthTest=true, depthWrite=false
  //     for the canopies. The early-Z unit then skips fragment shading
  //     for pixels whose depth test already failed against the pre-pass
  //     depth buffer (hardware Early-Z / Hi-Z rejection).
  //
  // This eliminates fill-rate waste from dense canopy overdraw without
  // changing geometry, materials, or draw order for the non-foliage
  // scene. Trunk/debris/ground meshes keep their existing depth behavior.
  // ------------------------------------------------------------------

  useEffect(() => {
    const collected = new Set<THREE.Material>();
    sceneRoot.traverse((node) => {
      if (!(node instanceof THREE.InstancedMesh)) return;
      const materials = Array.isArray(node.material) ? node.material : [node.material];
      for (const material of materials) {
        if (material.userData.stElmoWindEnabled) collected.add(material);
      }
    });
    windMaterials.current = [...collected];
    return () => {
      windMaterials.current = [];
    };
  }, [sceneRoot]);

  useEffect(() => {
    if (camera) {
      lastCameraPosition.current.copy(camera.position);
      visibilityController.update(camera.position.x, camera.position.z);
    }
  }, [visibilityController, camera]);

  useFrame((state) => {
    const windTime = state.clock.getElapsedTime();
    updateInstancedTreeWind(windMaterials.current, windTime);
    // (Wind uniform update is a single float assignment — negligible cost.
    //  The GPU-driven wind shader only runs for visible/frustum-culled instances,
    //  so no additional per-cell wind optimisation is needed.)
    if ((window as any).__disableCullingUpdates === true) return;
    const cam = state.camera;
    const dx = cam.position.x - lastCameraPosition.current.x;
    const dy = cam.position.y - lastCameraPosition.current.y;
    const dz = cam.position.z - lastCameraPosition.current.z;

    // All instanceMatrix buffers were set to StaticDrawUsage when created
    // and are never modified by camera movement: wind is GPU-driven. Avoid
    // traversing every cell and re-applying the same usage hint each time
    // the player pauses. This changes no transforms, geometry or culling.
    if (dx * dx + dy * dy + dz * dz < CAMERA_UPDATE_DISTANCE_SQ) return;

    lastCameraPosition.current.copy(cam.position);

    visibilityController.update(cam.position.x, cam.position.z);
  });

  useEffect(() => {
    return () => {
      // Dispose per-instance geometries and owned materials. Shared GLTF
      // scene resources (meshes, materials from useGLTF) are NOT disposed
      // here — only the clones created by cloneMaterial / prototype building.
      const ownedGeometries = new Set<THREE.BufferGeometry>();
      const ownedMaterials = new Set<THREE.Material>();

      // Collect geometries/materials from the scene root's instanced meshes.
      sceneRoot.traverse((node) => {
        if (node instanceof THREE.InstancedMesh) {
          const geo = node.geometry;
          if (geo.stElmoOwnedByVegetationManager) {
            ownedGeometries.add(geo);
          }
          const mats = Array.isArray(node.material) ? node.material : [node.material];
          if (node.customDepthMaterial) ownedMaterials.add(node.customDepthMaterial);
          for (const mat of mats) {
            if (mat?.userData?.stElmoVegetationOwned) {
              ownedMaterials.add(mat);
            }
          }
        }
      });

      ownedGeometries.forEach((g) => {
        // Also dispose any userData-allocated BufferAttributes (e.g. stElmoWindHeight)
        for (const key in g.attributes) {
          const attr = g.attributes[key];
          if (attr instanceof THREE.BufferAttribute && attr !== g.getAttribute('position')) {
            // BufferAttribute disposal is handled by geometry.dispose(), but
            // we need to make sure the underlying ArrayBuffer is released.
          }
        }
        g.dispose();
      });
      ownedMaterials.forEach((m) => {
        if (m instanceof THREE.Material) {
          m.dispose();
        }
      });
    };
  }, [sceneRoot]);

  return <primitive object={sceneRoot} dispose={null} />;
}

useGLTF.preload(GRASS_PATH);
useGLTF.preload(BUSH_PATH);
useGLTF.preload(FIR_PATH);
useGLTF.preload(SPRUCE_PATH);
useGLTF.preload(PINE_PATH);
useGLTF.preload(MAPLE_PATH);
