"use client";

import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import * as BufferGeometryUtils from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { indexVoronPrototype } from "./voronExactIndex";
import { globalWindUniform } from "@/hooks/useGlobalWind";
import {
  VORON_ARRAY_FOUNDATIONS,
  VORON_BUILDINGS,
  VORON_FENCE_LINES,
  VORON_ROADS,
  VORON_WORLD_BOUNDS,
  rectX0,
  rectX1,
  rectZ0,
  rectZ1,
  voronTerrainHeight,
} from "./voronLayout";
import { voronVegetationCleared } from "./VoronVegetation";

/**
 * Dry grass population for VORON-2.
 *
 * `dry_grass.glb` is a scatter of seven tiny clumps (112 triangles in total,
 * one cutout material). Every clump is baked into one of two merged "patches"
 * so a single instance already reads as a loose tuft rather than one flat card,
 * and so the whole site costs two draw calls per grass cell instead of seven.
 *
 * Distribution is seeded and zone-driven: the compound interior is carpeted,
 * roadsides / building feet / fence line / radar foundations are boosted, and
 * the surrounding forest thins out gradually with no hard edge at the fence.
 */

const MODEL = "/objects/case14/forest/dry_grass.glb";

const SITE = VORON_WORLD_BOUNDS;
/** Width of the planted band outside the compound fence. */
const OUTER_BAND = 135;
const CELL_SIZE = 70;
/** Planted lattice step inside the compound (metres). */
const INNER_STEP = 1.05;
/** Grass this short is sub-pixel well before this; chunks beyond it are hidden. */
const VISIBLE_DISTANCE = 145;

interface Blade {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  tint: [number, number, number];
  variant: number;
}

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

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

function rectDistance(x: number, z: number, x0: number, z0: number, x1: number, z1: number) {
  return Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
}

function segmentDistance(x: number, z: number, x0: number, z0: number, x1: number, z1: number) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / l2));
  return Math.hypot(x - (x0 + t * dx), z - (z0 + t * dz));
}

/** Distance to the nearest asphalt edge, and to the forest approach ribbon. */
function roadClearance(x: number, z: number) {
  let best = Infinity;
  for (const r of VORON_ROADS) {
    if (r.id === "forest-approach") continue;
    best = Math.min(best, rectDistance(x, z, r.x - r.w / 2, r.z - r.d / 2, r.x + r.w / 2, r.z + r.d / 2));
  }
  if (z >= 248) {
    const half = 4 - 0.8 * Math.min(1, Math.max(0, (z - 250) / 240));
    best = Math.min(best, Math.max(0, Math.abs(x) - half));
  }
  return best;
}

function siteDepth(x: number, z: number) {
  const outsideX = Math.max(0, SITE.minX - x, x - SITE.maxX);
  const outsideZ = Math.max(0, SITE.minZ - z, z - SITE.maxZ);
  const outside = Math.hypot(outsideX, outsideZ);
  const inside = Math.min(x - SITE.minX, SITE.maxX - x, z - SITE.minZ, SITE.maxZ - z);
  return { outside, inside: outside > 0 ? 0 : inside };
}

/**
 * Probability that a candidate tuft survives at this point. Every term is a
 * real feature of the site: pavement edges, wall feet, fence line, mast
 * foundations, plus a low-frequency field that opens clearings.
 */
function densityAt(x: number, z: number, outside: number, inside: number) {
  const broad = noise2(x * 0.021, z * 0.021, 23);
  const medium = noise2(x * 0.085 + 4.1, z * 0.085 - 7.3, 24);
  const fine = noise2(x * 0.27 - 2.2, z * 0.27 + 6.6, 25);
  const cluster = clamp01(0.42 + 0.58 * (broad * 0.5 + medium * 0.32 + fine * 0.18));
  // Deliberate bare pockets, as if scraped or shaded out decades ago.
  const clearing = clamp01(1 - Math.max(0, noise2(x * 0.033 + 11.7, z * 0.033 - 4.4, 26) - 0.72) * 3.1);

  if (outside > 0) {
    // Thin out with distance from the fence — no straight density seam.
    const falloff = clamp01(1 - outside / OUTER_BAND);
    const edge = 0.42 + 0.58 * falloff * falloff;
    // The approach road keeps a strong verge outside the gates.
    const verge = z > 240 ? clamp01(1 - roadClearance(x, z) / 9) : 0;
    return clamp01((0.16 + 0.26 * cluster) * edge * clearing + verge * 0.45);
  }

  const road = roadClearance(x, z);
  let p = 0.8 + 0.2 * cluster;

  // Shoulder bands: nearly solid right at the pavement, tapering out.
  if (road < 4.5) p += 0.28 * (1 - road / 4.5);
  else if (road < 12) p += 0.14 * (1 - (road - 4.5) / 7.5);

  let building = Infinity;
  for (const b of VORON_BUILDINGS) {
    building = Math.min(building, rectDistance(x, z, rectX0(b.rect), rectZ0(b.rect), rectX1(b.rect), rectZ1(b.rect)));
  }
  if (building < 10) p += 0.34 * (1 - building / 10);

  let foundation = Infinity;
  for (const f of VORON_ARRAY_FOUNDATIONS) {
    foundation = Math.min(foundation, rectDistance(x, z, f.x - f.w / 2, f.z - f.d / 2, f.x + f.w / 2, f.z + f.d / 2));
  }
  if (foundation < 16) p += 0.3 * (1 - foundation / 16);

  let fence = Infinity;
  for (const f of VORON_FENCE_LINES) {
    fence = Math.min(fence, segmentDistance(x, z, f.x0, f.z0, f.x1, f.z1));
  }
  if (fence < 9) p += 0.26 * (1 - fence / 9);

  // The neglected inner margins of the compound.
  if (inside < 30) p += 0.16 * (1 - inside / 30);

  return clamp01(p * (0.78 + 0.22 * clearing));
}

function tintFor(rnd: () => number): [number, number, number] {
  // Cold-season dead grass: muted tan through weathered olive-brown.
  const luminance = 0.66 + rnd() * 0.22;
  const warm = (rnd() - 0.5) * 0.18;
  const olive = (rnd() - 0.5) * 0.18;
  return [
    luminance * (1 + warm * 0.65),
    luminance * (1 + olive * 0.35),
    luminance * (1 - warm * 0.5 - olive * 0.25),
  ];
}

function scaleFor(rnd: () => number) {
  const roll = rnd();
  if (roll < 0.16) return 0.66 + rnd() * 0.22; // stunted
  if (roll < 0.74) return 0.9 + rnd() * 0.34; // typical
  if (roll < 0.94) return 1.24 + rnd() * 0.26; // tall
  return 1.5 + rnd() * 0.28; // occasional dominant clump
}

function buildBlades(): Blade[] {
  const rnd = mulberry32(0x5a17d3);
  const blades: Blade[] = [];

  for (let gx = SITE.minX - OUTER_BAND; gx <= SITE.maxX + OUTER_BAND; gx += INNER_STEP) {
    for (let gz = SITE.minZ - OUTER_BAND; gz <= SITE.maxZ + OUTER_BAND; gz += INNER_STEP) {
      const x = gx + (rnd() - 0.5) * INNER_STEP * 0.95;
      const z = gz + (rnd() - 0.5) * INNER_STEP * 0.95;
      const { outside, inside } = siteDepth(x, z);
      if (outside > OUTER_BAND) continue;
      // Outside the compound the tufts are spaced further apart.
      if (outside > 0 && rnd() > 0.6) continue;

      if (voronVegetationCleared(x, z, "grass")) continue;

      const p = densityAt(x, z, outside, inside);
      if (rnd() > p) continue;

      // Keep the pavement clear: trunk/root never on intact asphalt.
      if (roadClearance(x, z) < 0.6) continue;

      // Never inside building footprints or their concrete aprons.
      let blocked = false;
      for (const b of VORON_BUILDINGS) {
        if (rectDistance(x, z, rectX0(b.rect), rectZ0(b.rect), rectX1(b.rect), rectZ1(b.rect)) < 2.25) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      const eps = 1.1;
      const slope = Math.hypot(
        (voronTerrainHeight(x + eps, z) - voronTerrainHeight(x - eps, z)) / (2 * eps),
        (voronTerrainHeight(x, z + eps) - voronTerrainHeight(x, z - eps)) / (2 * eps),
      );
      if (slope > 0.52) continue;

      blades.push({
        x,
        y: voronTerrainHeight(x, z) - 0.02,
        z,
        yaw: rnd() * Math.PI * 2,
        scale: scaleFor(rnd),
        tint: tintFor(rnd),
        variant: rnd() < 0.32 ? 1 : 0,
      });
    }
  }
  return blades;
}

let cachedBlades: Blade[] | null = null;
function getBlades() {
  if (!cachedBlades) cachedBlades = buildBlades();
  return cachedBlades;
}

/* ------------------------------------------------------------------ */
/* Geometry                                                           */
/* ------------------------------------------------------------------ */

function mergePatch(meshes: THREE.Mesh[]) {
  const geometries: THREE.BufferGeometry[] = [];
  meshes.forEach((mesh, index) => {
    const source = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", source.getAttribute("position"));
    const normal = source.getAttribute("normal");
    if (normal) geometry.setAttribute("normal", normal);
    const uv = source.getAttribute("uv");
    if (uv) geometry.setAttribute("uv", uv);
    geometry.applyMatrix4(mesh.matrixWorld);
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    // Centre each clump on its own base, give it a hi/lo turn and scatter it
    // inside the patch. Seeded so a patch never reshuffles between loads, and
    // irregular so no ring of clumps can read as a pattern.
    const angle = hash2(index, 13, 92) * Math.PI * 2;
    const radius = 0.18 + hash2(index, 7, 91) * 0.52;
    geometry.translate(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
    geometry.rotateY(hash2(index, 17, 93) * Math.PI * 2);
    geometry.translate(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
    // The source clumps are transformed and reoriented after import. Rebuild
    // normals after those transforms so rotated/back-facing blades do not
    // retain stale directions and shade as black patches under the flashlight.
    geometry.deleteAttribute("normal");
    geometry.computeVertexNormals();
    geometry.normalizeNormals();
    geometries.push(geometry);
  });
  const merged = BufferGeometryUtils.mergeGeometries(geometries, false);
  if (!merged) throw new Error("Voron dry grass: failed to merge clumps");
  merged.computeVertexNormals();
  merged.normalizeNormals();
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return indexVoronPrototype(merged);
}

function makeGrassMaterial(source: THREE.Material | undefined, height: number) {
  const material = source && (source as THREE.MeshStandardMaterial).isMeshStandardMaterial
    ? (source as THREE.MeshStandardMaterial).clone()
    : new THREE.MeshStandardMaterial({ color: 0xa89a72 });
  material.name = "voron-dry-grass";
  material.transparent = false;
  material.depthWrite = true;
  material.alphaTest = Math.max(material.alphaTest ?? 0, 0.42);
  material.side = THREE.DoubleSide;
  // The imported cards are merged and reoriented below, so preserve no stale
  // normal/AO/roughness/metalness maps from the source material.
  material.normalMap = null;
  material.aoMap = null;
  material.roughnessMap = null;
  material.metalnessMap = null;
  material.flatShading = false;
  material.metalness = 0;
  material.roughness = 0.94;
  material.envMapIntensity = 0.12;
  // Strictly non-emissive: dry grass must recede naturally into darkness
  // outside the flashlight beam rather than glowing at night.
  material.emissive.setHex(0x000000);
  material.emissiveMap = null;
  material.emissiveIntensity = 0;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = globalWindUniform;
    shader.uniforms.uGrassHeight = { value: height };
    shader.uniforms.uGrassAmp = { value: height * 0.13 };

    shader.vertexShader = `
      uniform float uTime;
      uniform float uGrassHeight;
      uniform float uGrassAmp;
      attribute float aGrassPhase;
      attribute vec3 aGrassTint;
      varying vec3 vGrassTint;
      varying float vGrassH;
      varying vec3 vGrassUpView;
      ${shader.vertexShader}
    `;

    shader.vertexShader = shader.vertexShader.replace(
      "#include <beginnormal_vertex>",
      `#include <beginnormal_vertex>
      objectNormal = normalize(vec3(normal.x * 0.5, abs(normal.y) * 0.45 + 0.85, normal.z * 0.5));`,
    );

    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      vGrassTint = aGrassTint;
      vec4 upLocal = vec4(0.0, 1.0, 0.0, 0.0);
      #ifdef USE_INSTANCING
        upLocal = instanceMatrix * upLocal;
      #endif
      vGrassUpView = normalize((modelViewMatrix * upLocal).xyz);
      // Anchored root, moving tips: only the upper blades travel.
      float bladeH = clamp(position.y / max(0.2, uGrassHeight), 0.0, 1.0);
      vGrassH = bladeH;
      float bladeWeight = pow(bladeH, 1.9);
      float gust = 0.78 + 0.22 * sin(uTime * 0.21 + aGrassPhase * 0.7)
                       + 0.12 * sin(uTime * 0.07 + position.z * 0.15);
      float swayA = sin(uTime * 1.05 + aGrassPhase + position.x * 1.7);
      float swayB = cos(uTime * 0.84 + aGrassPhase * 1.4 + position.z * 1.3);
      transformed.x += (swayA * 0.72 + swayB * 0.28) * bladeWeight * uGrassAmp * gust;
      transformed.z += (swayB * 0.6 - swayA * 0.25) * bladeWeight * uGrassAmp * gust;`,
    );

    shader.fragmentShader = `
      varying vec3 vGrassTint;
      varying float vGrassH;
      varying vec3 vGrassUpView;
      ${shader.fragmentShader}
    `.replace(
      "#include <normal_fragment_maps>",
      `#include <normal_fragment_maps>
      // Two-sided foliage shading: blend the view-space card normal toward
      // world-up in view space and keep it in the front-facing flashlight
      // hemisphere so back-facing or grazing blades never turn black.
      vec3 upView = normalize(vGrassUpView);
      normal = normalize(mix(normal, upView, 0.72));
      if (normal.z < 0.22) {
        normal = normalize(vec3(normal.x * 0.65, normal.y, 0.28));
      }`,
    ).replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      float rootAO = mix(0.52, 1.0, smoothstep(0.0, 0.5, vGrassH));
      diffuseColor.rgb *= vGrassTint * rootAO;`,
    );
  };
  // One variant for the whole population: a unique key per material would
  // multiply programs for no visual gain.
  material.customProgramCacheKey = () => "voron-dry-grass-v3";
  return material;
}

function collectMeshes(scene: THREE.Object3D) {
  const meshes: THREE.Mesh[] = [];
  scene.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry && mesh.material) meshes.push(mesh);
  });
  return meshes;
}

/* ------------------------------------------------------------------ */
/* Chunks                                                             */
/* ------------------------------------------------------------------ */

interface GrassChunk {
  key: string;
  variant: number;
  matrices: Float32Array;
  tints: Float32Array;
  phases: Float32Array;
  count: number;
  center: [number, number, number];
  radius: number;
}

function planChunks(blades: Blade[]): GrassChunk[] {
  const buckets = new Map<string, Blade[]>();
  for (const blade of blades) {
    const cx = Math.floor(blade.x / CELL_SIZE);
    const cz = Math.floor(blade.z / CELL_SIZE);
    const key = `${blade.variant}|${cx}|${cz}`;
    const list = buckets.get(key);
    if (list) list.push(blade);
    else buckets.set(key, [blade]);
  }

  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const scaleVec = new THREE.Vector3();
  const positionVec = new THREE.Vector3();

  const chunks: GrassChunk[] = [];
  for (const [key, list] of buckets) {
    const count = list.length;
    const matrices = new Float32Array(count * 16);
    const tints = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, minY = Infinity, maxY = -Infinity;

    list.forEach((blade, index) => {
      quaternion.setFromAxisAngle(up, blade.yaw);
      scaleVec.set(blade.scale, blade.scale * (0.92 + (blade.tint[0] % 0.1) * 0.8), blade.scale);
      positionVec.set(blade.x, blade.y, blade.z);
      matrix.compose(positionVec, quaternion, scaleVec);
      matrix.toArray(matrices, index * 16);
      tints[index * 3] = blade.tint[0];
      tints[index * 3 + 1] = blade.tint[1];
      tints[index * 3 + 2] = blade.tint[2];
      phases[index] = hash2(Math.round(blade.x * 3), Math.round(blade.z * 3), 31) * Math.PI * 2;
      minX = Math.min(minX, blade.x); maxX = Math.max(maxX, blade.x);
      minZ = Math.min(minZ, blade.z); maxZ = Math.max(maxZ, blade.z);
      minY = Math.min(minY, blade.y); maxY = Math.max(maxY, blade.y);
    });

    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const radius = Math.hypot(maxX - cx, maxZ - cz) + 2.5;
    chunks.push({
      key,
      variant: Number(key.split("|")[0]),
      matrices,
      tints,
      phases,
      count,
      center: [cx, (minY + maxY) / 2, cz],
      radius,
    });
  }
  return chunks;
}

function GrassChunkMesh({
  geometry,
  material,
  chunk,
  register,
}: {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  chunk: GrassChunk;
  register: (mesh: THREE.InstancedMesh | null, center: THREE.Vector3, radius: number) => void;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  const chunkGeometry = useMemo(() => {
    const geometryCopy = new THREE.BufferGeometry();
    for (const name in geometry.attributes) {
      geometryCopy.setAttribute(name, geometry.attributes[name]);
    }
    if (geometry.index) geometryCopy.setIndex(geometry.index);
    geometryCopy.boundingBox = geometry.boundingBox?.clone() ?? null;
    geometryCopy.boundingSphere = geometry.boundingSphere?.clone() ?? null;
    geometryCopy.setAttribute("aGrassPhase", new THREE.InstancedBufferAttribute(chunk.phases, 1));
    geometryCopy.setAttribute("aGrassTint", new THREE.InstancedBufferAttribute(chunk.tints, 3));
    return geometryCopy;
  }, [geometry, chunk]);

  const instanceMatrix = useMemo(
    () => new THREE.InstancedBufferAttribute(chunk.matrices, 16),
    [chunk],
  );

  const center = useMemo(() => new THREE.Vector3(...chunk.center), [chunk]);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    mesh.computeBoundingSphere();
    if (mesh.boundingSphere) mesh.boundingSphere.radius += 1.2;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    if (mesh.instanceMatrix) mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    register(mesh, center, chunk.radius);
    return () => register(null, center, chunk.radius);
  }, [chunkGeometry, chunk, center, register]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[chunkGeometry, material, chunk.count]}
      castShadow={false}
      receiveShadow={false}
      frustumCulled
    >
      <primitive object={instanceMatrix} attach="instanceMatrix" />
    </instancedMesh>
  );
}

export default function VoronDryGrass() {
  const gltf = useGLTF(MODEL);
  const blades = useMemo(() => getBlades(), []);

  const prototypes = useMemo(() => {
    gltf.scene.updateMatrixWorld(true);
    const meshes = collectMeshes(gltf.scene);
    // 0: the whole clump scatter as one full patch. 1: a lighter three-clump
    // tuft for pavement cracks, paving edges and scattered singles.
    const first = mergePatch(meshes);
    const second = mergePatch(meshes.slice(0, 3));
    const height = Math.max(
      first.boundingBox!.max.y - first.boundingBox!.min.y,
      second.boundingBox!.max.y - second.boundingBox!.min.y,
    );
    const source = (meshes[0]?.material as THREE.Material) ?? undefined;
    return {
      geometries: [first, second],
      material: makeGrassMaterial(source, height),
    };
  }, [gltf]);

  const chunks = useMemo(() => planChunks(blades), [blades]);

  // One throttled pass hides grass cells that are too small to resolve, so the
  // renderer never submits thousands of distant tufts.
  const visible = useRef<{ mesh: THREE.InstancedMesh; center: THREE.Vector3; radius: number }[]>([]);
  const register = useRef((mesh: THREE.InstancedMesh | null, center: THREE.Vector3, radius: number) => {
    const list = visible.current;
    if (!mesh) {
      const index = list.findIndex((entry) => entry.center.equals(center));
      if (index >= 0) list.splice(index, 1);
      return;
    }
    list.push({ mesh, center, radius });
  }).current;

  const lastPass = useRef(0);
  useFrame(({ camera }) => {
    const now = performance.now();
    if (now - lastPass.current < 300) return;
    lastPass.current = now;
    const limit = VISIBLE_DISTANCE;
    for (const entry of visible.current) {
      const distance = Math.hypot(camera.position.x - entry.center.x, camera.position.z - entry.center.z);
      const next = distance - entry.radius < limit;
      if (entry.mesh.visible !== next) entry.mesh.visible = next;
    }
  });

  const stats = useMemo(() => {
    let interior = 0;
    let exterior = 0;
    for (const blade of blades) {
      if (blade.x >= SITE.minX && blade.x <= SITE.maxX && blade.z >= SITE.minZ && blade.z <= SITE.maxZ) interior++;
      else exterior++;
    }
    const triangles = blades.reduce((sum, blade) => {
      const geometry = prototypes.geometries[blade.variant];
      return sum + ((geometry.index?.count ?? geometry.getAttribute("position").count) / 3);
    }, 0);
    return { blades: blades.length, interior, exterior, chunks: chunks.length, triangles: Math.round(triangles) };
  }, [blades, chunks, prototypes]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const w = window as unknown as Record<string, unknown>;
    w.__voronDryGrass = { ...stats, blades: () => blades };
    return () => { delete w.__voronDryGrass; };
  }, [stats, blades]);

  return (
    <group name="voron-dry-grass">
      {chunks.map((chunk) => (
        <GrassChunkMesh
          key={chunk.key}
          geometry={prototypes.geometries[chunk.variant] ?? prototypes.geometries[0]}
          material={prototypes.material}
          chunk={chunk}
          register={register}
        />
      ))}
    </group>
  );
}

useGLTF.preload(MODEL);
