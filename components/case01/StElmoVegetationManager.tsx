"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useGLTF, useTexture } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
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
 * One renderer-facing vegetation system for Case 01.
 *
 * Runtime policy:
 *   0-28m   : original source geometry, instanced, shadows enabled
 *   28-70m  : original source geometry, instanced, shadows disabled
 *   70m+    : spatially culled
 */

const CHUNK_SIZE = 40;
const SHADOW_DISTANCE = 28;
const CULL_DISTANCE = 70;
const UNDERSTORY_DISTANCE = 56;
const JETTY_BUSH_DISTANCE = 65;
const CAMERA_UPDATE_DISTANCE_SQ = 0.9 * 0.9;

const PINE_PATH = "/objects/case01/pinetree/pine_tree.glb";
const MAPLE_PATH = "/objects/case01/maple_tree_variants.glb";
const FIR_PATH = "/objects/case01/tree_douglas_fir.glb";
const SPRUCE_PATH = "/objects/case01/tree_norway_spruce.glb";
const BUSH_PATH = "/objects/case01/foliage_bush.glb";
const FERN_PATH = "/objects/case01/foliage_fern.glb";
const GRASS_PATH = "/objects/case01/lump_grass.glb";

const GRASS_PER_TREE = 4;
const GRASS_EXTRA_NEAR_LANDMARK = 4;
const GRASS_MIN_RADIUS = 0.70;
const GRASS_MAX_RADIUS = 2.80;
const LUMP_GRASS_SOURCE_SCALE = 0.00034;
const TREE_BASE_GRASS_CULL_DISTANCE = 46;

const WORLD_MIN_X = -135;
const WORLD_MAX_X = 135;
const WORLD_MIN_Z = -142;
const WORLD_MAX_Z = 17;

const LANDMARK_EXCLUSIONS = [
  { x: 0, z: -1, r: 14.0 },           // Keeper's House
  { x: 13.1564, z: 9.9946, r: 18.0 }, // Lighthouse
  { x: 30, z: -31, r: 15.5 },          // Maintenance Shed (expanded from 8.5)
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

type VegetationRuntimeData = {
  vegetationChunks: THREE.Group[];
  understoryMeshes: THREE.InstancedMesh[];
  grassChunks: THREE.Group[];
};

class VegetationVisibilityController {
  private readonly vegetationChunks: THREE.Group[];
  private readonly understoryMeshes: THREE.InstancedMesh[];
  private readonly grassChunks: THREE.Group[];

  constructor(data: VegetationRuntimeData) {
    this.vegetationChunks = data.vegetationChunks;
    this.understoryMeshes = data.understoryMeshes;
    this.grassChunks = data.grassChunks;
  }

  update(cameraX: number, cameraZ: number) {
    const maxCullSq = CULL_DISTANCE * CULL_DISTANCE;
    const shadowSq = SHADOW_DISTANCE * SHADOW_DISTANCE;
    const understorySq = UNDERSTORY_DISTANCE * UNDERSTORY_DISTANCE;
    const jettyBushSq = JETTY_BUSH_DISTANCE * JETTY_BUSH_DISTANCE;
    const grassSq = TREE_BASE_GRASS_CULL_DISTANCE * TREE_BASE_GRASS_CULL_DISTANCE;

    for (const chunk of this.vegetationChunks) {
      const chunkX = Number(chunk.userData.stElmoChunkCenterX ?? chunk.position.x);
      const chunkZ = Number(chunk.userData.stElmoChunkCenterZ ?? chunk.position.z);
      const ddx = chunkX - cameraX;
      const ddz = chunkZ - cameraZ;
      const distanceSq = ddx * ddx + ddz * ddz;

      chunk.visible = distanceSq <= maxCullSq;
      if (!chunk.visible) continue;

      const castShadow = distanceSq <= shadowSq;
      for (const child of chunk.children) {
        if (child instanceof THREE.InstancedMesh && child.userData.stElmoVegetationShadowCaster === true) {
          child.castShadow = castShadow;
        }
      }
    }

    for (const mesh of this.understoryMeshes) {
      const chunkX = Number(mesh.userData.stElmoChunkCenterX ?? 0);
      const chunkZ = Number(mesh.userData.stElmoChunkCenterZ ?? 0);
      const ddx = chunkX - cameraX;
      const ddz = chunkZ - cameraZ;
      const visibilitySq = mesh.userData.stElmoJettyBushChunk === true ? jettyBushSq : understorySq;
      mesh.visible = ddx * ddx + ddz * ddz <= visibilitySq;
      // Ultra-dense understory instances (Bushes, Ferns) explicitly never cast shadows
      mesh.castShadow = false;
    }

    for (const chunk of this.grassChunks) {
      const chunkX = Number(chunk.userData.stElmoChunkCenterX ?? 0);
      const chunkZ = Number(chunk.userData.stElmoChunkCenterZ ?? 0);
      const ddx = chunkX - cameraX;
      const ddz = chunkZ - cameraZ;
      chunk.visible = ddx * ddx + ddz * ddz <= grassSq;
      // Grass instances explicitly never cast shadows
      for (const child of chunk.children) {
        if (child instanceof THREE.Mesh) {
          child.castShadow = false;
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

function isTreeGroundPlacementValid(x: number, z: number) {
  if (x < WORLD_MIN_X || x > WORLD_MAX_X || z < WORLD_MIN_Z || z > 14.2) return false;
  // Extra 2.2m clearance ensures tree foliage does not intersect structural volumes
  if (insideLandmarkExclusion(x, z, 2.2)) return false;

  const trail = evalTrailAt(x, z);
  if (trail.inPath || trail.normalizedDist < 1.35) return false;

  const y = stElmoTerrainHeight(x, z);
  if (y < -1.2) return false;

  const eps = 0.4;
  const hL = stElmoTerrainHeight(x - eps, z);
  const hR = stElmoTerrainHeight(x + eps, z);
  const hD = stElmoTerrainHeight(x, z - eps);
  const hU = stElmoTerrainHeight(x, z + eps);
  const normalY = new THREE.Vector3(hL - hR, 2 * eps, hD - hU).normalize().y;
  return normalY >= 0.58;
}

function isUnderstoryPlacementValid(x: number, z: number, allowShoreline = false): boolean {
  if (x < WORLD_MIN_X || x > WORLD_MAX_X || z < WORLD_MIN_Z) return false;
  const maxZ = allowShoreline ? 31.0 : 14.8;
  if (z > maxZ) return false;

  // Structural perimeter buffers: prevent bushes from clipping into building interiors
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

  // 1. Deep North & Inland Forest
  for (let i = 0; i < 650; i += 1) {
    tryAdd(-95 + random() * 190, -140 + random() * 58, 4.2);
  }
  // 2. West Hill & Coastal Ridge
  for (let i = 0; i < 400; i += 1) {
    tryAdd(-125 + random() * 95, -88 + random() * 95, 4.6);
  }
  // 3. East Hill & Flank
  for (let i = 0; i < 400; i += 1) {
    tryAdd(30 + random() * 95, -88 + random() * 95, 4.6);
  }
  // 4. Central Ridge & Rolling Grounds
  for (let i = 0; i < 300; i += 1) {
    tryAdd(-90 + random() * 180, -120 + random() * 115, 5.2);
  }
  // 5. Arrival Trail Enclosure (West and East flanks of approach trail z: -125 to -25)
  for (let i = 0; i < 220; i += 1) {
    tryAdd(-42 + random() * 34, -125 + random() * 98, 3.8);
  }
  for (let i = 0; i < 220; i += 1) {
    tryAdd(8 + random() * 34, -125 + random() * 98, 3.8);
  }
  // 6. South & Coastal Headland Ridges (Framing the ocean and bluffs)
  for (let i = 0; i < 220; i += 1) {
    tryAdd(-120 + random() * 88, -15 + random() * 28, 4.4);
  }
  for (let i = 0; i < 220; i += 1) {
    tryAdd(32 + random() * 88, -15 + random() * 28, 4.4);
  }
  for (let i = 0; i < 180; i += 1) {
    tryAdd(-28 + random() * 80, 2 + random() * 12, 4.4);
  }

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
    const distance = Math.sqrt(dx * dx + dz * dz);
    if (distance <= zone.inner) continue;
    if (distance >= zone.outer) continue;
    const t = 1 - (distance - zone.inner) / (zone.outer - zone.inner);
    best = Math.max(best, t * t);
  }
  return best;
}

function makeFocusedTreePlacements(existing: Placement[]): Placement[] {
  const random = seededRandom(0xE17E1A);
  const result: Placement[] = [];
  const occupied = existing.map((p) => ({ x: p.x, z: p.z }));

  const add = (
    centerX: number,
    centerZ: number,
    target: number,
    species: Exclude<VegetationSpecies, never>,
    minSpacing: number,
  ) => {
    let added = 0;
    for (let attempt = 0; attempt < target * 140 && added < target; attempt += 1) {
      const zone = FOCUSED_VEGETATION_ZONES[
        Math.abs(Math.floor(random() * FOCUSED_VEGETATION_ZONES.length))
      ];
      if (Math.abs(zone.x - centerX) > 0.01 || Math.abs(zone.z - centerZ) > 0.01) continue;

      const angle = random() * Math.PI * 2;
      const radius = zone.inner + Math.pow(random(), 2.15) * (zone.outer - zone.inner);
      const x = centerX + Math.cos(angle) * radius;
      const z = centerZ + Math.sin(angle) * radius;
      if (!isTreeGroundPlacementValid(x, z)) continue;

      let blocked = false;
      for (const p of occupied) {
        const dx = p.x - x;
        const dz = p.z - z;
        if (dx * dx + dz * dz < minSpacing * minSpacing) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      const heading = random() * Math.PI * 2;
      let scale = 1;
      let scaleX = 1;
      let scaleY = 1;
      let scaleZ = 1;
      let yOffset = -0.26;
      let variant: 0 | 1 = 0;

      switch (species) {
        case "fir":
        case "spruce": {
          const height = 12.0 + random() * 5.5;
          const width = height * (0.66 + random() * 0.08);
          scaleX = width;
          scaleY = height;
          scaleZ = width;
          break;
        }
        case "pine":
          scale = 6.4 + random() * 2.5;
          scaleX = scale * 0.72;
          scaleY = scale;
          scaleZ = scale * 0.72;
          yOffset = -0.26;
          break;
        case "maple":
          scale = 8.5 + random() * 3.2;
          scaleX = scale;
          scaleY = scale;
          scaleZ = scale;
          variant = random() < 0.5 ? 0 : 1;
          break;
      }

      occupied.push({ x, z });
      result.push({
        species,
        variant,
        x,
        z,
        scaleX,
        scaleY,
        scaleZ,
        rotation: heading,
        yOffset,
      });
      added += 1;
    }
  };

  add(0, -1, 68, "fir", 4.2);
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
  vec3 mossBaseColor = vec3(0.038, 0.046, 0.030);   // deep damp forest moss
  float groundFactor = 1.0 - smoothstep(0.08, 0.85, vTrunkHeightAboveRoot);
  vec3 targetBase = mix(mossBaseColor, dampGroundColor, groundFactor);
  diffuseColor.rgb = mix(diffuseColor.rgb, targetBase, groundFactor * 0.92);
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

function applyFoliageTranslucencyShader(material: THREE.Material) {
  if (!(material instanceof THREE.MeshStandardMaterial)) return;
  if (material.userData.stElmoFoliageTranslucencyApplied) return;
  material.userData.stElmoFoliageTranslucencyApplied = true;

  const previousCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (previousCompile) previousCompile(shader, renderer);

    // Inject two-sided foliage subsurface transmission / wrap backlighting
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `#include <opaque_fragment>
// Foliage two-sided subsurface wrap lighting: soft translucent transmission when backlit
float foliageBacklight = max(0.0, dot(-normal, geometryViewDir));
vec3 foliageTranslucency = diffuseColor.rgb * vec3(0.28, 0.44, 0.20) * pow(foliageBacklight, 2.2) * 0.42;
gl_FragColor.rgb += foliageTranslucency;
`,
    );
  };

  material.customProgramCacheKey = () => "st-elmo-foliage-translucency-v1";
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

  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0.0, "rgb(25, 20, 15)");
  gradient.addColorStop(0.40, "rgb(70, 60, 50)");
  gradient.addColorStop(0.80, "rgb(180, 175, 170)");
  gradient.addColorStop(1.0, "rgb(255, 255, 255)");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);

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

/** Adds gentle vertex displacement to the normalized, instanced tree prototypes.
 * Their source geometry is normalized to y=0..1 before instancing, so the wind
 * mask is reliable and the trunk base stays anchored. */
type WindProfile = "tree" | "trunk" | "bush" | "fern" | "grass";

function applyInstancedTreeWind(material: THREE.Material, profile: WindProfile = "tree") {
  const previousCompile = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    if (previousCompile) previousCompile(shader, renderer);

    const windUniform = { value: 0 };
    shader.uniforms.uStElmoWindTime = windUniform;
    // Keep the uniform itself, rather than the compiled shader object, for frame updates.
    material.userData.stElmoWindUniform = windUniform;

    if (!shader.vertexShader.includes('uniform float uStElmoWindTime;')) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>\nuniform float uStElmoWindTime;`,
      );
    }

    // Inject immediately before project_vertex, not begin_vertex. Other material
    // patches may already have replaced begin_vertex, but transformed is still in scope.
    // Each vegetation type gets its own conservative amplitude and height mask.
    // Grass assets often have a much shorter local Y range than tree prototypes.
    const profileSettings: Record<WindProfile, { low: number; high: number; amplitude: number; phase: number; normalizedHeight: boolean }> = {
      tree: { low: 0.008, high: 0.24, amplitude: 0.014, phase: 1.0, normalizedHeight: false },
      // Preserve the working tree look: trunks stay nearly fixed while branch/canopy vertices sway.
      trunk: { low: 0.06, high: 0.48, amplitude: 0.0018, phase: 0.65, normalizedHeight: false },
      // These profiles use a per-vertex 0..1 height attribute computed after the GLB node transforms.
      bush: { low: 0.02, high: 0.88, amplitude: 0.22, phase: 1.35, normalizedHeight: true },
      fern: { low: 0.015, high: 0.92, amplitude: 0.15, phase: 1.55, normalizedHeight: true },
      // lump_grass.glb is Z-up and uses very large source units; amplitude is in its source units.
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
    const windCode = `
// St Elmo coastal wind: preserve rooted bases and move foliage progressively toward its tips.
float stElmoHeightMask = smoothstep(${settings.low.toFixed(3)}, ${settings.high.toFixed(3)}, ${heightExpression});
float stElmoInstancePhase = position.x * 0.17 + position.z * 0.13;
#ifdef USE_INSTANCING
stElmoInstancePhase += instanceMatrix[3].x * 0.19 + instanceMatrix[3].z * 0.17;
#endif
float stElmoGust = sin(uStElmoWindTime * 0.48 + stElmoInstancePhase * ${settings.phase.toFixed(2)}) * 0.72
                 + sin(uStElmoWindTime * 0.79 + stElmoInstancePhase * 0.43) * 0.28;
float stElmoSway = stElmoHeightMask * stElmoGust * ${settings.amplitude.toFixed(3)};
transformed.x += stElmoSway;
transformed.z += stElmoSway * 0.32;
`;
    if (shader.vertexShader.includes('#include <project_vertex>')) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <project_vertex>',
        `${windCode}\n#include <project_vertex>`,
      );
    } else {
      console.warn('[StElmoVegetationManager] Wind shader injection point #include <project_vertex> was not found.');
    }
  };
  material.userData.stElmoWindEnabled = true;
  material.customProgramCacheKey = () => `${previousKey()}-st-elmo-instanced-${profile}-wind-v4`;
  material.needsUpdate = true;
}

function updateInstancedTreeWind(materials: THREE.Material[], time: number) {
  for (const material of materials) {
    const uniform = material.userData.stElmoWindUniform as { value: number } | undefined;
    if (uniform) uniform.value = time;
  }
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
      material.roughness = 0.65;
      // Shift foliage palette to restrained, natural dark coastal conifer/deciduous evergreen
      if (material.color) {
        material.color.setRGB(
          material.color.r * 0.68,
          material.color.g * 0.74,
          material.color.b * 0.64,
        );
      }
      applyFoliageTranslucencyShader(material);
    } else {
      applyTrunkBaseMudShader(material);
      // Patchy moss colonies on bark only. Foliage stays untouched.
      if (mossMaps) applyStElmoMossShader(material, mossMaps, { coverage: 0.38, scale: 0.12, vertical: 0.82 });
    }
    // This material is used by the normalized, instanced forest prototypes.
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

    // Strict mesh filter: ignore any mesh whose name or parent includes LOD1/2/3/4, collider, proxy, hitbox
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

  const bounds = new THREE.Box3();
  const baseBounds = new THREE.Box3();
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
    geometry.applyMatrix4(source.matrixWorld);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    const temp = new THREE.Mesh(geometry, record.material);
    bounds.expandByObject(temp);
    if (!isFoliage) baseBounds.expandByObject(temp);
    detached.push({ geometry, material: record.material, materialKey: key, isFoliage });
  }

  const size = bounds.getSize(new THREE.Vector3());
  if (size.y <= 0.0001) return null;
  const center = bounds.getCenter(new THREE.Vector3());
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
    geometry.computeBoundingSphere();
    entries.push({ geometry, material: group.material, isFoliage: group.isFoliage });
    if (group.geometries.length > 1) group.geometries.forEach((g) => g.dispose());
  }

  return {
    entries,
    footprintRadius: Math.max(size.x, size.z) * 0.5 * normalize,
  };
}

function chunkKey(x: number, z: number) {
  return `${Math.floor(x / CHUNK_SIZE)}_${Math.floor(z / CHUNK_SIZE)}`;
}

function buildTreeChunk(
  label: string,
  chunkPlacements: Placement[],
  prototype: TreePrototype,
  groupRoot: THREE.Group,
) {
  if (!chunkPlacements.length) return;

  const center = new THREE.Vector3();
  for (const p of chunkPlacements) {
    center.x += p.x;
    center.z += p.z;
  }
  center.x /= chunkPlacements.length;
  center.z /= chunkPlacements.length;
  center.y = stElmoTerrainHeight(center.x, center.z);

  const chunk = new THREE.Group();
  chunk.name = `st-elmo-veg-chunk-${label}-${chunkKey(center.x, center.z)}`;
  chunk.position.copy(center);
  chunk.userData.stElmoVegetationChunk = true;
  chunk.userData.stElmoChunkCenterX = center.x;
  chunk.userData.stElmoChunkCenterZ = center.z;

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const axis = new THREE.Vector3(0, 1, 0);

  for (const [entryIndex, entry] of prototype.entries.entries()) {
    const mesh = new THREE.InstancedMesh(entry.geometry, entry.material, chunkPlacements.length);
    mesh.name = `st-elmo-veg-${label}-hero-m${entryIndex}`;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.frustumCulled = true;
    mesh.userData.stElmoVegetationShadowCaster = entry.isFoliage;

    for (let i = 0; i < chunkPlacements.length; i += 1) {
      const item = chunkPlacements[i];
      position.set(
        item.x - center.x,
        stElmoTerrainHeight(item.x, item.z) + (item.yOffset ?? 0) - center.y,
        item.z - center.z,
      );
      quaternion.setFromAxisAngle(axis, item.rotation || 0);
      scale.set(item.scaleX, item.scaleY, item.scaleZ);
      matrix.compose(position, quaternion, scale);
      mesh.setMatrixAt(i, matrix);
    }

    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    chunk.add(mesh);
  }

  // Soft root-flare contact decals blending trunks into damp peat ground
  const decalGeo = getTrunkContactDecalGeometry();
  const decalMat = getTrunkContactDecalMaterial();
  if (decalMat) {
    const decalMesh = new THREE.InstancedMesh(decalGeo, decalMat, chunkPlacements.length);
    decalMesh.name = `st-elmo-veg-${label}-trunk-contact-decals`;
    decalMesh.castShadow = false;
    decalMesh.receiveShadow = false;
    decalMesh.frustumCulled = true;

    for (let i = 0; i < chunkPlacements.length; i += 1) {
      const item = chunkPlacements[i];
      const gy = stElmoTerrainHeight(item.x, item.z);
      position.set(
        item.x - center.x,
        gy + 0.014 - center.y,
        item.z - center.z,
      );
      quaternion.setFromAxisAngle(axis, item.rotation || 0);
      const decalRadius = (prototype.footprintRadius || 0.6) * Math.max(item.scaleX, item.scaleZ) * 1.85;
      scale.set(decalRadius, 1.0, decalRadius);
      matrix.compose(position, quaternion, scale);
      decalMesh.setMatrixAt(i, matrix);
    }

    decalMesh.instanceMatrix.needsUpdate = true;
    decalMesh.computeBoundingSphere();
    chunk.add(decalMesh);
  }

  groupRoot.add(chunk);
  return chunk;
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

/**
 * Builds ground-hugging perimeter vegetation rings around the three main landmarks:
 * 1. Keeper's House (entire rectangular perimeter, including porch)
 * 2. Lighthouse circular apron foundation
 * 3. Maintenance Shed rectangular footing
 */
function makePerimeterLandmarkPlacements(species: UnderstorySpecies): UnderstoryPlacement[] {
  const placements: UnderstoryPlacement[] = [];
  const rand = seededRandom(species === "bush" ? 0x93FA11 : 0x7E3A94);

  // 1. KEEPER'S HOUSE PERIMETER (Center [0, -1], Width ~13.2m, Depth ~12.6m)
  const housePoints: [number, number][] = [];
  for (let x = -6.4; x <= 6.4; x += 0.85) {
    if (Math.abs(x) < 0.9) continue; // Keep front door walkway clear
    housePoints.push([x, 0.65]);
    housePoints.push([x, -0.25]); // Front porch shadow seam
  }
  for (let z = -6.8; z <= 0.6; z += 0.9) {
    housePoints.push([6.65, z]);  // East side wall
    housePoints.push([-6.65, z]); // West side wall
  }
  for (let x = -6.4; x <= 6.4; x += 1.0) {
    housePoints.push([x, -7.05]); // Rear wall
  }

  // 2. LIGHTHOUSE APRON PERIMETER (Center [13.1564, 9.9946], Radius ~6.8m)
  const lightPoints: [number, number][] = [];
  const lightRadius = 6.6;
  const lightCount = 28;
  for (let i = 0; i < lightCount; i++) {
    const ang = (i / lightCount) * Math.PI * 2;
    if (ang > 4.2 && ang < 5.2) continue; // Keep entrance path clear
    lightPoints.push([
      13.1564 + Math.cos(ang) * lightRadius,
      9.9946 + Math.sin(ang) * lightRadius,
    ]);
  }

  // 3. MAINTENANCE SHED PERIMETER (Center [30, -31], Width ~4.8m, Depth ~4.0m)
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

function buildUnderstory(
  scene: THREE.Object3D,
  target: number,
  species: UnderstorySpecies,
  root: THREE.Group,
) {
  const sourceMaterials: PrototypeEntry[] = [];
  scene.updateMatrixWorld(true);
  scene.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!(mesh.isMesh && mesh.geometry && mesh.material)) return;
    const source = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const material = source.clone();
    if (material instanceof THREE.MeshStandardMaterial) {
      material.transparent = false;
      material.alphaTest = 0.35;
      material.depthWrite = true;
      material.depthTest = true;
      material.side = THREE.DoubleSide;
      if (species === "bush") {
        material.roughness = 0.62;
        // Natural muted olive coastal bush
        material.color.setRGB(0.36, 0.42, 0.30);
      } else {
        material.roughness = 0.58;
        // Subdued forest fern green
        material.color.setRGB(0.30, 0.40, 0.28);
      }
      applyFoliageTranslucencyShader(material);
      // Bushes and ferns are instanced separately from the main tree prototypes.
      // Give their cloned foliage materials the same GPU wind animation.
      applyInstancedTreeWind(material, species === "fern" ? "fern" : "bush");
    }
    const geometry = mesh.geometry.clone();
    geometry.applyMatrix4(mesh.matrixWorld);
    geometry.computeBoundingBox();
    // Normalize each transformed source mesh's actual Y height to 0..1. This avoids
    // using the tree shader's normalized coordinates on unrelated downloaded GLBs.
    const bounds = geometry.boundingBox;
    if (bounds) {
      const minY = bounds.min.y;
      const rangeY = Math.max(bounds.max.y - minY, 1e-5);
      const positions = geometry.getAttribute("position") as THREE.BufferAttribute;
      const heights = new Float32Array(positions.count);
      for (let i = 0; i < positions.count; i += 1) {
        heights[i] = THREE.MathUtils.clamp((positions.getY(i) - minY) / rangeY, 0, 1);
      }
      geometry.setAttribute("stElmoWindHeight", new THREE.BufferAttribute(heights, 1));
    }
    geometry.computeBoundingSphere();
    sourceMaterials.push({ geometry, material, isFoliage: true });
  });
  if (!sourceMaterials.length) return [];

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
    placements.push(...makeJettyBushPlacements());
  }

  // Add perimeter landscaping rings around House, Lighthouse, and Shed
  placements.push(...makePerimeterLandmarkPlacements(species));

  const chunks = new Map<string, UnderstoryPlacement[]>();
  for (const p of placements) {
    const key = chunkKey(p.x, p.z);
    const list = chunks.get(key) ?? [];
    list.push(p);
    chunks.set(key, list);
  }

  const meshes: THREE.InstancedMesh[] = [];
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const axis = new THREE.Vector3(0, 1, 0);

  for (const [key, list] of chunks) {
    for (const source of sourceMaterials) {
      const inst = new THREE.InstancedMesh(source.geometry, source.material, list.length);
      inst.name = `st-elmo-${species}-chunk-${key}`;
      inst.castShadow = false;
      inst.receiveShadow = false;
      inst.frustumCulled = true;
      inst.userData.stElmoUnderstoryChunk = true;
      inst.userData.stElmoJettyBushChunk = species === "bush" && list.some((item) => item.jettyBoundary === true);
      inst.userData.stElmoChunkCenterX = list.reduce((sum, item) => sum + item.x, 0) / list.length;
      inst.userData.stElmoChunkCenterZ = list.reduce((sum, item) => sum + item.z, 0) / list.length;
      for (let i = 0; i < list.length; i += 1) {
        const p = list[i];
        position.set(p.x, stElmoTerrainHeight(p.x, p.z) + (p.yOffset ?? 0), p.z);
        quaternion.setFromAxisAngle(axis, p.rotation);
        scale.set(p.scaleX, p.scaleY, p.scaleZ);
        matrix.compose(position, quaternion, scale);
        inst.setMatrixAt(i, matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      root.add(inst);
      meshes.push(inst);
    }
  }
  return meshes;
}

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
      // Muted olive green / damp coastal grass: eliminate neon lime green
      material.color.setRGB(0.38, 0.44, 0.30);
      material.roughness = 0.68;
      applyFoliageTranslucencyShader(material);
      // lump_grass.glb is authored Z-up and uses millimetre-like source units.
      // A normalized attribute is created below from its actual vertical Z range.
      applyInstancedTreeWind(material, "grass");
      materialCache.set(sourceMaterial.uuid, material);
    }

    // Bake the GLB node transform into the geometry so the shader height mask sees
    // the actual authored blade orientation/height, not untransformed source vertices.
    const geometry = object.geometry.clone();
    geometry.applyMatrix4(object.matrixWorld);
    geometry.computeBoundingBox();
    const bounds = geometry.boundingBox;
    if (bounds) {
      const minZ = bounds.min.z;
      const rangeZ = Math.max(bounds.max.z - minZ, 1e-5);
      const positions = geometry.getAttribute("position") as THREE.BufferAttribute;
      const heights = new Float32Array(positions.count);
      for (let i = 0; i < positions.count; i += 1) {
        heights[i] = THREE.MathUtils.clamp((positions.getZ(i) - minZ) / rangeZ, 0, 1);
      }
      geometry.setAttribute("stElmoWindHeight", new THREE.BufferAttribute(heights, 1));
    }
    geometry.computeBoundingSphere();
    prepared.push({
      geometry,
      material,
      localMatrix: new THREE.Matrix4(),
    });
  });

  return prepared;
}

function makeTreeBaseGrassPlacements(
  trees: Placement[],
): GrassPlacement[] {
  const random = seededRandom(0x6A551A);
  const placements: GrassPlacement[] = [];

  for (const tree of trees) {
    // 1. Root collar dressing: 2 to 3 micro-instances clustered tightly against trunk perimeter (0.2m - 0.5m)
    const collarCount = 2 + (random() < 0.65 ? 1 : 0);
    for (let c = 0; c < collarCount; c += 1) {
      const collarAngle = random() * Math.PI * 2;
      const collarRadius = 0.20 + random() * 0.30;
      const cx = tree.x + Math.cos(collarAngle) * collarRadius;
      const cz = tree.z + Math.sin(collarAngle) * collarRadius;

      const y = stElmoTerrainHeight(cx, cz);
      if (y < -1.5) continue;

      const collarScale = THREE.MathUtils.lerp(0.55, 0.85, random());
      placements.push({
        x: cx,
        z: cz,
        rotation: random() * Math.PI * 2,
        scale: collarScale,
        tiltX: (random() - 0.5) * 0.18,
        tiltZ: (random() - 0.5) * 0.18,
      });
    }

    const focus = landmarkFocus(tree.x, tree.z);
    const count = GRASS_PER_TREE + Math.round(GRASS_EXTRA_NEAR_LANDMARK * focus);
    const maxRadius = GRASS_MAX_RADIUS + 0.55 * focus;

    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;

      const radius =
        GRASS_MIN_RADIUS +
        random() * (maxRadius - GRASS_MIN_RADIUS);

      const x = tree.x + Math.cos(angle) * radius;
      const z = tree.z + Math.sin(angle) * radius;

      if (!isTreeGroundPlacementValid(x, z)) continue;

      const edgeFade =
        1 - (radius - GRASS_MIN_RADIUS) /
        Math.max(maxRadius - GRASS_MIN_RADIUS, 0.0001);

      const baseHeight = THREE.MathUtils.lerp(0.85, 1.20, random());
      const scale =
        baseHeight *
        THREE.MathUtils.lerp(0.82, 1.08, Math.max(0, edgeFade));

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

function buildTreeBaseGrassChunks(
  grassScene: THREE.Object3D,
  placements: GrassPlacement[],
  root: THREE.Group,
): THREE.Group[] {
  if (!placements.length) return [];

  const sourceParts = prepareAuthoredGrassMaterials(grassScene);
  if (!sourceParts.length) return [];

  const createdChunks: THREE.Group[] = [];
  const chunkMap = new Map<string, GrassPlacement[]>();
  for (const placement of placements) {
    const key = chunkKey(placement.x, placement.z);
    const list = chunkMap.get(key) ?? [];
    list.push(placement);
    chunkMap.set(key, list);
  }

  const matrix = new THREE.Matrix4();
  const treeMatrix = new THREE.Matrix4();
  const authoredMatrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const euler = new THREE.Euler(0, 0, 0, "YXZ");

  for (const [key, list] of chunkMap) {
    const chunk = new THREE.Group();
    chunk.name = `st-elmo-authored-tree-base-grass-chunk-${key}`;
    chunk.userData.stElmoVegetationChunk = true;
    chunk.userData.stElmoUnderstoryChunk = true;
    chunk.userData.stElmoTreeBaseGrass = true;
    chunk.userData.stElmoTreeBaseGrassChunk = true;
    chunk.userData.stElmoAuthoredGLBGrass = true;
    chunk.userData.stElmoChunkCenterX = list.reduce((sum, item) => sum + item.x, 0) / list.length;
    chunk.userData.stElmoChunkCenterZ = list.reduce((sum, item) => sum + item.z, 0) / list.length;

    for (let partIndex = 0; partIndex < sourceParts.length; partIndex += 1) {
      const source = sourceParts[partIndex];
      const mesh = new THREE.InstancedMesh(source.geometry, source.material, list.length);
      mesh.name = `st-elmo-authored-grass-${key}-part-${partIndex}`;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.frustumCulled = true;
      mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
      mesh.userData.stElmoUnderstoryChunk = true;
      mesh.userData.stElmoTreeBaseGrass = true;
      mesh.userData.stElmoTreeBaseGrassChunk = true;
      mesh.userData.stElmoAuthoredGLBGrass = true;

      for (let i = 0; i < list.length; i += 1) {
        const p = list[i];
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
      chunk.add(mesh);
    }

    root.add(chunk);
    createdChunks.push(chunk);
  }

  return createdChunks;
}

export default function StElmoVegetationManager() {
  const { camera } = useThree();
  const lastCameraPosition = useRef(new THREE.Vector3(Infinity, Infinity, Infinity));
  const windMaterials = useRef<THREE.Material[]>([]);

  const pine = useGLTF(PINE_PATH);
  const maple = useGLTF(MAPLE_PATH);
  const fir = useGLTF(FIR_PATH);
  const spruce = useGLTF(SPRUCE_PATH);
  const bush = useGLTF(BUSH_PATH);
  const fern = useGLTF(FERN_PATH);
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
    return { pine: pineProto, maple: mapleProtos, fir: firProto, spruce: spruceProto };
  }, [fir.scene, maple.scene, pine.scene, spruce.scene, mossMaps]);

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
    return [...base, ...focused];
  }, [prototypes.maple]);

  const grassPlacements = useMemo(
    () => makeTreeBaseGrassPlacements(forestPlacements),
    [forestPlacements],
  );

  const sceneData = useMemo(() => {
    const root = new THREE.Group();
    root.name = "st-elmo-vegetation-manager";

    const speciesPrototypes: Record<Exclude<VegetationSpecies, "maple">, TreePrototype | null> = {
      fir: prototypes.fir,
      spruce: prototypes.spruce,
      pine: prototypes.pine,
    };

    const chunkGroups = new Map<string, Placement[]>();
    for (const placement of forestPlacements) {
      const key = `${placement.species}_${placement.variant}_${chunkKey(placement.x, placement.z)}`;
      const list = chunkGroups.get(key) ?? [];
      list.push(placement);
      chunkGroups.set(key, list);
    }

    const vegetationChunks: THREE.Group[] = [];
    for (const [key, list] of chunkGroups) {
      const sample = list[0];
      const proto = sample.species === "maple"
        ? prototypes.maple[sample.variant]
        : speciesPrototypes[sample.species];
      if (!proto) continue;
      const chunk = buildTreeChunk(key, list, proto, root);
      if (chunk) vegetationChunks.push(chunk);
    }

    const understoryRoot = new THREE.Group();
    understoryRoot.name = "st-elmo-understory-managed";
    const bushMeshes = buildUnderstory(bush.scene, 3400, "bush", understoryRoot);
    const fernMeshes = buildUnderstory(fern.scene, 2800, "fern", understoryRoot);
    root.add(understoryRoot);

    const grassChunks = buildTreeBaseGrassChunks(grass.scene, grassPlacements, root);

    const runtimeData = {
      root,
      vegetationChunks,
      understoryRoot,
      understoryMeshes: [...bushMeshes, ...fernMeshes],
      grassChunks: grassChunks ?? [],
    };

    if (process.env.NODE_ENV !== "production") {
      (window as any).__stElmoVegetationRuntime = runtimeData;
      (window as any).__stElmoToggleUnderstory = (disable: boolean) => {
        understoryRoot.visible = !disable;
        (grassChunks ?? []).forEach((c) => { c.visible = !disable; });
      };
      (window as any).__stElmoToggleTrees = (disable: boolean) => {
        vegetationChunks.forEach((c) => { c.visible = !disable; });
      };
    }

    return runtimeData;
  }, [
    bush.scene,
    fern.scene,
    forestPlacements,
    grass.scene,
    grassPlacements,
    prototypes.fir,
    prototypes.maple,
    prototypes.pine,
    prototypes.spruce,
  ]);

  const sceneRoot = sceneData.root;
  const visibilityController = useMemo(
    () => new VegetationVisibilityController(sceneData),
    [sceneData],
  );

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

  useFrame((state) => {
    // Update only the ref-held material list, not the memoized sceneData.
    const windTime = state.clock.getElapsedTime();
    updateInstancedTreeWind(windMaterials.current, windTime);
    if ((window as any).__disableCullingUpdates === true) return;
    const dx = camera.position.x - lastCameraPosition.current.x;
    const dy = camera.position.y - lastCameraPosition.current.y;
    const dz = camera.position.z - lastCameraPosition.current.z;
    if (dx * dx + dy * dy + dz * dz < CAMERA_UPDATE_DISTANCE_SQ) return;
    lastCameraPosition.current.copy(camera.position);

    visibilityController.update(camera.position.x, camera.position.z);
  });

  useEffect(() => {
    return () => {
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      sceneRoot.traverse((node) => {
        if (node instanceof THREE.InstancedMesh) {
          geometries.add(node.geometry);
          const mats = Array.isArray(node.material) ? node.material : [node.material];
          mats.forEach((material) => materials.add(material));
        }
      });
      geometries.forEach((geometry) => geometry.dispose());
      materials.forEach((material) => material.dispose());
    };
  }, [sceneRoot]);

  return <primitive object={sceneRoot} dispose={null} />;
}

useGLTF.preload(GRASS_PATH);