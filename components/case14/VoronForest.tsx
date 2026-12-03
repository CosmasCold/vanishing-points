"use client";

import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import * as BufferGeometryUtils from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useGLTF } from "@react-three/drei";
import { globalWindUniform } from "@/hooks/useGlobalWind";
import { vegetationCell } from "@/lib/vegetation/spatialCells";
import { COHERENT_WIND_GLSL } from "@/lib/cinematics/windField";
import {
  VORON_BUILDINGS,
  VORON_FENCE_LINES,
  VORON_GALLERY,
  VORON_ROADS,
  VORON_WORLD_BOUNDS,
  rectX0,
  rectX1,
  rectZ0,
  rectZ1,
  voronTerrainHeight,
} from "./voronLayout";
import { voronVegetationCleared } from "./VoronVegetation";
import { indexVoronPrototype } from "./voronExactIndex";

/**
 * VORON-2 forest, rebuilt from the new assets:
 *   fir_tree.glb              hero conifer, close range
 *   pine_tree.glb             supporting conifer, mid distance
 *   low_poly_trees_free.glb   three bare/broadleaf variants, background mass
 *
 * Placement is deterministic (single seeded RNG), layered in three density
 * zones measured from the site boundary: a heavy perimeter forest outside the
 * fence, a moderate belt inside it, and selective trees through the playable
 * core. Instances are chunked per prototype and part (bark / foliage) so the
 * renderer can frustum-cull whole woodland cells at once.
 */

export type ForestZone = "perimeter" | "belt" | "core";
type PrototypeId = "fir" | "pine" | "lowA" | "lowB" | "lowC";

interface TreeInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  tint: [number, number, number];
  prototype: PrototypeId;
  zone: ForestZone;
}

const MODELS = {
  fir: "/objects/case14/forest/fir_tree.glb",
  pine: "/objects/case14/forest/pine_tree.glb",
  low: "/objects/case14/forest/low_poly_trees_free.glb",
} as const;

/** Rendered terrain extents (see VoronTerrain grid). */
const TERRAIN = { minX: -455, maxX: 525, minZ: -435, maxZ: 485 };

const ZONE_QUOTA: Record<ForestZone, number> = {
  perimeter: 5800,
  belt: 1500,
  core: 470,
};

const MIN_SPACING = 3.7;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(ix: number, iz: number, seed: number) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth value noise, used only to shape woodland masses and clearings. */
function noise2(x: number, z: number, seed: number) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz, seed);
  const b = hash2(ix + 1, iz, seed);
  const c = hash2(ix, iz + 1, seed);
  const d = hash2(ix + 1, iz + 1, seed);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

const smoothstep = (edge0: number, edge1: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

/** Distance outside the site boundary, and depth inside it (0 when outside). */
function depthInfo(x: number, z: number) {
  const outsideX = Math.max(0, VORON_WORLD_BOUNDS.minX - x, x - VORON_WORLD_BOUNDS.maxX);
  const outsideZ = Math.max(0, VORON_WORLD_BOUNDS.minZ - z, z - VORON_WORLD_BOUNDS.maxZ);
  const outside = Math.hypot(outsideX, outsideZ);
  const inside = Math.min(
    x - VORON_WORLD_BOUNDS.minX,
    VORON_WORLD_BOUNDS.maxX - x,
    z - VORON_WORLD_BOUNDS.minZ,
    VORON_WORLD_BOUNDS.maxZ - z,
  );
  return { outside, inside: outside > 0 ? 0 : inside };
}

function zoneOf(x: number, z: number): ForestZone {
  const { outside, inside } = depthInfo(x, z);
  if (outside > 0) return "perimeter";
  if (inside < 55) return "perimeter";
  if (inside < 140) return "belt";
  return "core";
}

/** Distance to the nearest asphalt edge (roadside trees are the hero firs). */
function distanceToRoad(x: number, z: number) {
  let best = Infinity;
  for (const r of VORON_ROADS) {
    if (r.id === "forest-approach") continue;
    const dx = Math.max(Math.abs(x - r.x) - r.w / 2, 0);
    const dz = Math.max(Math.abs(z - r.z) - r.d / 2, 0);
    const d = Math.hypot(dx, dz);
    if (d < best) best = d;
  }
  if (z >= 248) {
    const halfWidth = 4 - 0.8 * Math.min(1, Math.max(0, (z - 250) / 240));
    best = Math.min(best, Math.max(0, Math.abs(x) - halfWidth));
  }
  return best;
}

/** Crown radius in metres, used to keep canopies out of walls. */
function crownRadius(prototype: PrototypeId, scale: number) {
  if (prototype === "fir") return 1.2 * scale;
  if (prototype === "pine") return 0.38 * scale;
  return 0.42 * scale;
}

/** Foliage must not pierce walls, the gallery or mast foundations. */
function canopyClearsStructures(x: number, z: number, radius: number) {
  const reach = radius * 0.6;
  for (const b of VORON_BUILDINGS) {
    const dx = Math.max(rectX0(b.rect) - x, 0, x - rectX1(b.rect));
    const dz = Math.max(rectZ0(b.rect) - z, 0, z - rectZ1(b.rect));
    if (Math.hypot(dx, dz) < reach) return false;
  }
  for (const rect of [VORON_GALLERY.rect, VORON_GALLERY.stair]) {
    const dx = Math.max(rectX0(rect) - x, 0, x - rectX1(rect));
    const dz = Math.max(rectZ0(rect) - z, 0, z - rectZ1(rect));
    if (Math.hypot(dx, dz) < reach) return false;
  }
  return true;
}

function pickPrototype(
  zone: ForestZone,
  roadDistance: number,
  outsideDepth: number,
  insideDepth: number,
  rnd: () => number,
): PrototypeId {
  void insideDepth;

  // Inside the fence — the playable area — the hero fir carries the whole
  // canopy: it is the only asset that holds up at arm's length.
  if (zone !== "perimeter") return "fir";

  // Hero firs still frame the roadside right outside the checkpoint.
  if (roadDistance < 17 && rnd() < 0.8) return "fir";

  // Just beyond the fence line the player walks along: firs, never a pine.
  if (outsideDepth <= 14) return "fir";

  const lowRoll = rnd();
  const lowPick: PrototypeId = lowRoll < 0.36 ? "lowA" : lowRoll < 0.7 ? "lowB" : "lowC";

  // Mid woodland: the cheap broadleaf mass fills the body of the forest.
  if (outsideDepth <= 120) return lowPick;

  // Outer terrain perimeter only: pines read as the horizon silhouette and are
  // never used anywhere the player can approach.
  return rnd() < 0.58 ? "pine" : lowPick;
}

/** Base scale ranges: every prototype is authored at a different native height. */
function scaleFor(prototype: PrototypeId, rnd: () => number) {
  // fir_tree.glb is 4.39 m tall, pine_tree.glb 0.79 m, low-poly trees ~1.6 m.
  if (prototype === "fir") {
    const young = rnd() < 0.18;
    const scale = young ? 1.9 + rnd() * 0.9 : 2.7 + rnd() * 1.7;
    // Occasional dominant tree; never exaggerated.
    return rnd() < 0.05 ? scale * 1.18 : scale;
  }
  if (prototype === "pine") {
    // The asset's needle cards are long sprays: it only ever reads as a distant
    // silhouette, so it is scaled for the horizon line.
    const scale = 8.5 + rnd() * 4.5;
    return rnd() < 0.06 ? scale * 1.1 : scale;
  }
  const scale = 4.4 + rnd() * 4.4;
  return rnd() < 0.07 ? scale * 1.14 : scale;
}

function tintFor(rnd: () => number): [number, number, number] {
  const luminance = 0.86 + rnd() * 0.22;
  const warmth = (rnd() - 0.5) * 0.18;
  const cool = (rnd() - 0.5) * 0.12;
  let tint: [number, number, number] = [
    luminance * (1 + warmth),
    luminance * (1 + cool * 0.55),
    luminance * (1 - warmth * 0.85),
  ];
  // Occasional desaturated, late-season individual.
  if (rnd() < 0.16) {
    const desat = 0.12 + rnd() * 0.16;
    tint = [
      tint[0] + (luminance - tint[0]) * desat,
      tint[1] + (luminance - tint[1]) * desat,
      tint[2] + (luminance - tint[2]) * desat,
    ];
  }
  return tint;
}

function buildPlacements(): TreeInstance[] {
  const rnd = mulberry32(0x9a17c3);
  const out: TreeInstance[] = [];
  const counts: Record<ForestZone, number> = { perimeter: 0, belt: 0, core: 0 };
  const target = ZONE_QUOTA.perimeter + ZONE_QUOTA.belt + ZONE_QUOTA.core;

  // Spatial hash for minimum spacing.
  const cell = 6;
  const grid = new Map<number, number[]>();
  const cellKey = (x: number, z: number) => (Math.floor(x / cell) + 2048) * 8192 + (Math.floor(z / cell) + 2048);
  const tooClose = (x: number, z: number) => {
    const cx = Math.floor(x / cell);
    const cz = Math.floor(z / cell);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const list = grid.get((cx + dx + 2048) * 8192 + (cz + dz + 2048));
        if (!list) continue;
        for (let i = 0; i < list.length; i += 2) {
          const ddx = list[i] - x;
          const ddz = list[i + 1] - z;
          if (ddx * ddx + ddz * ddz < MIN_SPACING * MIN_SPACING) return true;
        }
      }
    }
    return false;
  };
  const remember = (x: number, z: number) => {
    const key = cellKey(x, z);
    const list = grid.get(key);
    if (list) list.push(x, z);
    else grid.set(key, [x, z]);
  };

  const width = TERRAIN.maxX - TERRAIN.minX;
  const depth = TERRAIN.maxZ - TERRAIN.minZ;

  for (let attempt = 0; attempt < 700000 && out.length < target; attempt++) {
    const x = TERRAIN.minX + rnd() * width;
    const z = TERRAIN.minZ + rnd() * depth;
    const zone = zoneOf(x, z);
    if (counts[zone] >= ZONE_QUOTA[zone]) continue;
    const { outside: outsideDepth, inside: insideDepth } = depthInfo(x, z);

    // Woodland masses, staggered edges and clearings.
    const field =
      0.55 * noise2(x * 0.011, z * 0.011, 11) +
      0.28 * noise2(x * 0.034 + 5.3, z * 0.034 - 3.1, 12) +
      0.17 * noise2(x * 0.093 - 7.7, z * 0.093 + 2.9, 13);
    const clusters = smoothstep(0.30, 0.76, field);
    const density = zone === "perimeter" ? 0.94 : zone === "belt" ? 0.52 : 0.13;
    if (rnd() > density * (0.22 + 0.95 * clusters)) continue;

    if (voronVegetationCleared(x, z, "tree")) continue;

    const eps = 1.3;
    const slopeX = (voronTerrainHeight(x + eps, z) - voronTerrainHeight(x - eps, z)) / (2 * eps);
    const slopeZ = (voronTerrainHeight(x, z + eps) - voronTerrainHeight(x, z - eps)) / (2 * eps);
    if (Math.hypot(slopeX, slopeZ) > 0.5) continue;

    if (tooClose(x, z)) continue;

    const prototype = pickPrototype(zone, distanceToRoad(x, z), outsideDepth, insideDepth, rnd);
    const scale = scaleFor(prototype, rnd);
    if (!canopyClearsStructures(x, z, crownRadius(prototype, scale))) continue;
    remember(x, z);
    counts[zone]++;
    out.push({
      x,
      // Sink the root collar a little so no trunk floats on a ridge.
      y: voronTerrainHeight(x, z) - 0.09,
      z,
      yaw: rnd() * Math.PI * 2,
      scale,
      tint: tintFor(rnd),
      prototype,
      zone,
    });
  }

  return out;
}

let cachedPlacements: TreeInstance[] | null = null;
export function getVoronForestPlacements(): TreeInstance[] {
  if (!cachedPlacements) cachedPlacements = buildPlacements();
  return cachedPlacements;
}

/* ------------------------------------------------------------------ */
/* Geometry preparation                                               */
/* ------------------------------------------------------------------ */

interface Prototype {
  id: PrototypeId;
  bark: THREE.BufferGeometry;
  foliage: THREE.BufferGeometry | null;
  barkMaterial: THREE.Material;
  barkDepthMaterial: THREE.Material;
  foliageMaterial: THREE.Material | null;
  foliageDepthMaterial: THREE.Material | null;
  height: number;
  radius: number;
}

const voronWindScaleUniform = new THREE.Uniform(1.0);

function prepForMerge(mesh: THREE.Mesh) {
  const base = mesh.geometry;
  const source = base.index ? base.toNonIndexed() : base.clone();
  const geometry = new THREE.BufferGeometry();
  const position = source.getAttribute("position");
  const normal = source.getAttribute("normal");
  const uv = source.getAttribute("uv");
  geometry.setAttribute("position", position);
  if (normal) geometry.setAttribute("normal", normal);
  if (uv) geometry.setAttribute("uv", uv);
  geometry.applyMatrix4(mesh.matrixWorld);
  return geometry;
}

function mergeMeshes(meshes: THREE.Mesh[]): THREE.BufferGeometry | null {
  if (!meshes.length) return null;
  if (meshes.length === 1) return indexVoronPrototype(prepForMerge(meshes[0]));
  const merged = BufferGeometryUtils.mergeGeometries(meshes.map(prepForMerge), false);
  if (!merged) return null;
  return indexVoronPrototype(merged);
}

function injectForestWindShader(
  material: THREE.Material,
  id: string,
  part: "bark" | "foliage",
  height: number,
  radius: number,
  depthOnly: boolean,
) {
  const isFoliage = part === "foliage";
  // Gentle, restrained cold-forest breeze; shared trunk/crown sway keeps bark & foliage connected
  const swayAmp = 0.16;
  const leafFlutterAmp = isFoliage ? 0.034 : 0.0;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = globalWindUniform;
    shader.uniforms.uWindScale = voronWindScaleUniform;
    shader.uniforms.uTreeHeight = { value: height };
    shader.uniforms.uTreeRadius = { value: Math.max(0.25, radius) };
    shader.uniforms.uSwayAmp = { value: swayAmp };
    shader.uniforms.uLeafFlutterAmp = { value: leafFlutterAmp };

    shader.vertexShader = `
      uniform float uTime;
      uniform float uWindScale;
      uniform float uTreeHeight;
      uniform float uTreeRadius;
      uniform float uSwayAmp;
      uniform float uLeafFlutterAmp;
      attribute float aWindPhase;
      ${!depthOnly ? "attribute vec3 aFoliageTint; varying vec3 vForestTint; varying float vForestRootAO;" : ""}
      ${COHERENT_WIND_GLSL}
      ${shader.vertexShader}
    `;

    if (!depthOnly) {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vForestTint = aFoliageTint;
        float rootBand = smoothstep(0.0, max(0.35, uTreeHeight * 0.13), position.y);
        vForestRootAO = mix(0.58, 1.0, rootBand) * (0.94 + 0.06 * sin(aWindPhase * 3.1));`,
      );
    }

    shader.vertexShader = shader.vertexShader.replace(
      "#include <project_vertex>",
      `
      vec4 mvPosition = vec4( transformed, 1.0 );
      #ifdef USE_BATCHING
        mvPosition = batchingMatrix * mvPosition;
      #endif
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;

        vec3 worldOrigin = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float h = clamp(transformed.y / max(0.5, uTreeHeight), 0.0, 1.0);
        float rNorm = clamp(length(transformed.xz) / uTreeRadius, 0.0, 1.0);

        // Deterministic per-instance variation from stable world-hashed phase
        float instRandA = fract(sin(aWindPhase * 12.9898) * 43758.5453);
        float instRandB = fract(sin(aWindPhase * 78.233) * 19341.123);
        float instSpeed = 0.86 + 0.28 * instRandA;
        float instAmp = 0.78 + 0.42 * instRandB;

        float instRandC = fract(sin(aWindPhase * 39.425) * 28471.7);
        float dirJitter = (instRandC - 0.5) * 0.28;

        // Shared prevailing WNW->ESE breeze with subtle per-tree angle offset
        float cJ = cos(dirJitter);
        float sJ = sin(dirJitter);
        vec2 baseDir = vec2(-0.88, 0.475);
        vec2 windDir = vec2(baseDir.x * cJ - baseDir.y * sJ, baseDir.x * sJ + baseDir.y * cJ);
        vec2 windPerp = vec2(-windDir.y, windDir.x);

        // Coherent traveling gust field across the forest
        float gustFront = sin(dot(worldOrigin.xz, baseDir) * 0.019 - uTime * 0.75 + instRandA * 0.4);
        float gustStrength = (0.85 + 0.30 * smoothstep(0.30, 0.95, gustFront))
                           * photographicWindGust(worldOrigin.xz, uTime);

        float phase = aWindPhase + dot(worldOrigin.xz, vec2(0.06, 0.09));
        float freq = 0.56 * instSpeed;
        float swayInLine = (sin(uTime * freq + phase) * 0.72 + sin(uTime * freq * 1.47 + phase * 1.3) * 0.28) * gustStrength;
        float swayCross = sin(uTime * freq * 0.81 + phase * 1.5 + 0.8) * 0.30 * gustStrength;

        // Trunk base anchored (0 at root), progressive gentle bend up to crown
        float trunkBend = pow(h, 2.35);
        vec3 windOffset = vec3(
          windDir.x * swayInLine + windPerp.x * swayCross,
          -abs(swayInLine) * 0.022,
          windDir.y * swayInLine + windPerp.y * swayCross
        ) * (uSwayAmp * trunkBend * instAmp * uWindScale);

        ${isFoliage ? `
          // Branch tip & needle/leaf flutter increases toward outer crown
          float tipPhase = phase * 2.2 + transformed.x * 2.7 + transformed.z * 2.9;
          float tipFlutter = sin(uTime * (2.05 * instSpeed) + tipPhase) * uLeafFlutterAmp * rNorm * (0.20 + 0.80 * h) * gustStrength;
          windOffset += vec3(
            windDir.x * tipFlutter + windPerp.x * tipFlutter * 0.45,
            sin(uTime * (2.45 * instSpeed) + tipPhase * 1.3) * (uLeafFlutterAmp * 0.32) * rNorm * h,
            windDir.y * tipFlutter + windPerp.y * tipFlutter * 0.45
          ) * (instAmp * uWindScale);
        ` : ""}

        mvPosition.xyz += windOffset;
      #endif
      mvPosition = modelViewMatrix * mvPosition;
      gl_Position = projectionMatrix * mvPosition;
      `,
    );

    if (depthOnly) return;

    shader.fragmentShader = `
      varying vec3 vForestTint;
      varying float vForestRootAO;
      ${shader.fragmentShader}
    `;
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      diffuseColor.rgb *= vForestTint;
      diffuseColor.rgb *= vForestRootAO;`,
    );
  };

  material.customProgramCacheKey = () => `voron-forest-${id}-${part}-${depthOnly ? "depth" : "vis"}-v2`;
}

function makeForestMaterial(
  source: THREE.Material | undefined,
  id: string,
  part: "bark" | "foliage",
  height: number,
  radius: number,
) {
  const material = source && (source as THREE.MeshStandardMaterial).isMeshStandardMaterial
    ? (source as THREE.MeshStandardMaterial).clone()
    : new THREE.MeshStandardMaterial({ color: 0x4a453a });

  material.name = `voron-forest-${id}-${part}`;
  material.metalness = 0;
  material.roughness = part === "foliage" ? 0.88 : 0.94;
  material.envMapIntensity = 0.2;
  material.side = part === "foliage" ? THREE.DoubleSide : THREE.FrontSide;

  if (part === "foliage") {
    material.transparent = false;
    material.depthWrite = true;
    material.alphaTest = Math.max(material.alphaTest ?? 0, 0.38);
  } else {
    material.alphaTest = 0;
    material.transparent = false;
  }

  injectForestWindShader(material, id, part, height, radius, false);

  const depthMaterial = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: part === "foliage" ? material.map : null,
    alphaMap: part === "foliage" ? material.alphaMap : null,
    alphaTest: part === "foliage" ? material.alphaTest : 0,
    side: material.side,
  });
  injectForestWindShader(depthMaterial, id, part, height, radius, true);

  return { material, depthMaterial };
}

function recenter(geometries: (THREE.BufferGeometry | null)[]) {
  const box = new THREE.Box3();
  for (const geometry of geometries) {
    if (!geometry) continue;
    geometry.computeBoundingBox();
    box.union(geometry.boundingBox!);
  }
  const center = box.getCenter(new THREE.Vector3());
  for (const geometry of geometries) {
    if (!geometry) continue;
    geometry.translate(-center.x, -box.min.y, -center.z);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
  }
  return { height: box.max.y - box.min.y, width: Math.max(box.max.x - box.min.x, box.max.z - box.min.z) };
}

function collectMeshes(scene: THREE.Object3D) {
  const meshes: THREE.Mesh[] = [];
  scene.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry && mesh.material) meshes.push(mesh);
  });
  return meshes;
}

function buildPrototypes(fir: THREE.Object3D, pine: THREE.Object3D, low: THREE.Object3D): Record<PrototypeId, Prototype> {
  for (const scene of [fir, pine, low]) scene.updateMatrixWorld(true);

  const make = (
    id: PrototypeId,
    barkMeshes: THREE.Mesh[],
    foliageMeshes: THREE.Mesh[],
    barkSource: THREE.Material | undefined,
    foliageSource: THREE.Material | undefined,
  ): Prototype => {
    const bark = mergeMeshes(barkMeshes);
    const foliage = mergeMeshes(foliageMeshes);
    if (!bark || !foliage) throw new Error(`Voron forest asset ${id} is missing a bark or foliage mesh`);
    const { height, width } = recenter([bark, foliage]);
    const radius = width * 0.5;
    const barkMats = makeForestMaterial(barkSource, id, "bark", height, radius);
    const foliageMats = makeForestMaterial(foliageSource, id, "foliage", height, radius);
    return {
      id,
      bark,
      foliage,
      barkMaterial: barkMats.material,
      barkDepthMaterial: barkMats.depthMaterial,
      foliageMaterial: foliageMats.material,
      foliageDepthMaterial: foliageMats.depthMaterial,
      height,
      radius,
    };
  };

  const firMeshes = collectMeshes(fir);
  const firBark = firMeshes.filter((m) => (m.material as THREE.Material).name === "Tree_0Mat");
  const firFoliage = firMeshes.filter((m) => (m.material as THREE.Material).name === "Tree_1Mat");

  const pineMeshes = collectMeshes(pine);
  const pineBark = pineMeshes.filter((m) => (m.material as THREE.Material).name === "lambert1");
  const pineFoliage = pineMeshes.filter((m) => (m.material as THREE.Material).name === "M_Pine_Branch");

  // low_poly_trees_free.glb holds three separate trees side by side.
  const lowMeshes = collectMeshes(low);
  const groups = new Map<number, THREE.Mesh[]>();
  for (const mesh of lowMeshes) {
    const box = new THREE.Box3().setFromObject(mesh);
    const slot = Math.round(box.getCenter(new THREE.Vector3()).x);
    const list = groups.get(slot) ?? [];
    list.push(mesh);
    groups.set(slot, list);
  }
  const slots = [...groups.keys()].sort((a, b) => a - b);

  const result: Record<string, Prototype> = {
    fir: make("fir", firBark, firFoliage, firBark[0]?.material as THREE.Material, firFoliage[0]?.material as THREE.Material),
    pine: make("pine", pineBark, pineFoliage, pineBark[0]?.material as THREE.Material, pineFoliage[0]?.material as THREE.Material),
  };
  const lowIds: PrototypeId[] = ["lowA", "lowB", "lowC"];
  slots.forEach((slot, index) => {
    const meshes = groups.get(slot) ?? [];
    const bark = meshes.filter((m) => (m.material as THREE.Material).name === "Bark");
    const foliage = meshes.filter((m) => (m.material as THREE.Material).name === "Leaf");
    result[lowIds[index] ?? "lowC"] = make(
      lowIds[index] ?? "lowC",
      bark,
      foliage,
      bark[0]?.material as THREE.Material,
      foliage[0]?.material as THREE.Material,
    );
  });

  return result as Record<PrototypeId, Prototype>;
}

/* ------------------------------------------------------------------ */
/* Rendering                                                          */
/* ------------------------------------------------------------------ */

interface ChunkPlan {
  key: string;
  prototype: PrototypeId;
  part: "bark" | "foliage";
  matrices: Float32Array;
  tints: Float32Array;
  phases: Float32Array;
  count: number;
  castShadow: boolean;
}

function planChunks(placements: TreeInstance[]): ChunkPlan[] {
  const buckets = new Map<string, { instances: TreeInstance[]; zone: ForestZone }>();

  for (const tree of placements) {
    // Small cells where the player walks (tight culling, tighter shadow pass),
    // very large cells for the background mass (fewer draw calls).
    const chunkSize = tree.zone === "core" ? 90 : tree.zone === "belt" ? 120 : 150;
    const [cx, cz] = vegetationCell(tree.x, tree.z, chunkSize);
    // Always include both bark and foliage so no visible tree ever renders without a trunk.
    const parts = ["bark", "foliage"] as const;
    for (const part of parts) {
      const key = `${tree.prototype}|${cx}|${cz}|${part}`;
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = { instances: [], zone: tree.zone };
        buckets.set(key, bucket);
      }
      bucket.instances.push(tree);
    }
  }

  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const scaleVec = new THREE.Vector3();
  const positionVec = new THREE.Vector3();
  const plans: ChunkPlan[] = [];
  for (const [key, bucket] of buckets) {
    const [prototype, , , part] = key.split("|") as [PrototypeId, string, string, "bark" | "foliage"];
    const count = bucket.instances.length;
    const matrices = new Float32Array(count * 16);
    const tints = new Float32Array(count * 3);
    const phases = new Float32Array(count);

    bucket.instances.forEach((tree, index) => {
      quaternion.setFromAxisAngle(up, tree.yaw);
      scaleVec.set(tree.scale, tree.scale, tree.scale);
      positionVec.set(tree.x, tree.y, tree.z);
      matrix.compose(positionVec, quaternion, scaleVec);
      matrix.toArray(matrices, index * 16);
      if (part === "foliage") {
        tints[index * 3] = tree.tint[0];
        tints[index * 3 + 1] = tree.tint[1];
        tints[index * 3 + 2] = tree.tint[2];
      } else {
        tints[index * 3] = 1;
        tints[index * 3 + 1] = 1;
        tints[index * 3 + 2] = 1;
      }
      phases[index] = hash2(Math.round(tree.x * 4), Math.round(tree.z * 4), 7) * Math.PI * 2;
    });

    plans.push({
      key,
      prototype,
      part,
      matrices,
      tints,
      phases,
      count,
      castShadow: bucket.zone === "core",
    });
  }
  return plans;
}

function ForestChunk({
  geometry,
  material,
  depthMaterial,
  matrices,
  tints,
  phases,
  count,
  castShadow,
}: {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  depthMaterial: THREE.Material;
  matrices: Float32Array;
  tints: Float32Array;
  phases: Float32Array;
  count: number;
  castShadow: boolean;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  const chunkGeometry = useMemo(() => {
    // Share vertex buffers with the prototype geometry; only the per-instance
    // attributes are unique to this woodland cell.
    const geometryCopy = new THREE.BufferGeometry();
    for (const name in geometry.attributes) {
      geometryCopy.setAttribute(name, geometry.attributes[name]);
    }
    if (geometry.index) geometryCopy.setIndex(geometry.index);
    geometryCopy.boundingBox = geometry.boundingBox?.clone() ?? null;
    geometryCopy.boundingSphere = geometry.boundingSphere?.clone() ?? null;
    geometryCopy.setAttribute("aWindPhase", new THREE.InstancedBufferAttribute(phases, 1));
    geometryCopy.setAttribute("aFoliageTint", new THREE.InstancedBufferAttribute(tints, 3));
    return geometryCopy;
  }, [geometry, tints, phases]);

  const instanceMatrix = useMemo(
    () => new THREE.InstancedBufferAttribute(matrices, 16),
    [matrices],
  );

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    mesh.computeBoundingSphere();
    if (mesh.boundingSphere) {
      // Wind displacement plus foliage width; a fixed margin keeps culling safe.
      mesh.boundingSphere.radius += 3;
    }
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    if (mesh.instanceMatrix) mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  }, [chunkGeometry, count]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[chunkGeometry, material, count]}
      customDepthMaterial={depthMaterial}
      castShadow={castShadow}
      receiveShadow
      frustumCulled
    >
      <primitive object={instanceMatrix} attach="instanceMatrix" />
    </instancedMesh>
  );
}

export default function VoronForest() {
  const fir = useGLTF(MODELS.fir);
  const pine = useGLTF(MODELS.pine);
  const low = useGLTF(MODELS.low);

  const prototypes = useMemo(
    () => buildPrototypes(fir.scene, pine.scene, low.scene),
    [fir, pine, low],
  );

  const placements = useMemo(() => getVoronForestPlacements(), []);
  const plans = useMemo(() => planChunks(placements), [placements]);

  const stats = useMemo(() => {
    const byZone: Record<ForestZone, number> = { perimeter: 0, belt: 0, core: 0 };
    const byPrototype: Record<string, number> = {};
    let triangles = 0;
    for (const tree of placements) {
      byZone[tree.zone]++;
      byPrototype[tree.prototype] = (byPrototype[tree.prototype] ?? 0) + 1;
      const prototype = prototypes[tree.prototype];
      if (!prototype) continue;
      const barkTris = (prototype.bark.index?.count ?? prototype.bark.getAttribute("position")?.count ?? 0) / 3;
      const foliageTris = (prototype.foliage?.index?.count ?? prototype.foliage?.getAttribute("position")?.count ?? 0) / 3;
      triangles += barkTris + foliageTris;
    }
    return { trees: placements.length, byZone, byPrototype, triangles: Math.round(triangles), chunks: plans.length };
  }, [placements, prototypes, plans]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const w = window as unknown as Record<string, unknown>;
    w.__voronForest = {
      ...stats,
      setWindEnabled: (enabled: boolean) => {
        voronWindScaleUniform.value = enabled ? 1.0 : 0.0;
      },
      placements: () => placements,
      terrainHeight: voronTerrainHeight,
      layout: {
        roads: VORON_ROADS,
        buildings: VORON_BUILDINGS.map((b) => b.rect),
        fences: VORON_FENCE_LINES,
        bounds: VORON_WORLD_BOUNDS,
      },
    };
    return () => { delete w.__voronForest; };
  }, [stats, placements]);

  return (
    <group name="voron-forest">
      {plans.map((plan) => {
        const prototype = prototypes[plan.prototype];
        if (!prototype) return null;
        const geometry = plan.part === "foliage" ? prototype.foliage : prototype.bark;
        const material = plan.part === "foliage" ? prototype.foliageMaterial : prototype.barkMaterial;
        const depthMaterial = plan.part === "foliage" ? prototype.foliageDepthMaterial : prototype.barkDepthMaterial;
        if (!geometry || !material || !depthMaterial) return null;
        return (
          <ForestChunk
            key={plan.key}
            geometry={geometry}
            material={material}
            depthMaterial={depthMaterial}
            matrices={plan.matrices}
            tints={plan.tints}
            phases={plan.phases}
            count={plan.count}
            castShadow={plan.castShadow}
          />
        );
      })}
    </group>
  );
}

useGLTF.preload(MODELS.fir);
useGLTF.preload(MODELS.pine);
useGLTF.preload(MODELS.low);
