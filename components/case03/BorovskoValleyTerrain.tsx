"use client";
import { useMemo, useRef, useEffect } from "react";
import * as THREE from "three";
import { useGLTF, useTexture } from "@react-three/drei";
import { BRIDGE_APPROACH_GLSL } from "./BorovskoBridgeApproach";
import { registerBorovskoShader } from "./BorovskoSharedUniforms";
import {
  FLORA_MODELS,
  FloraInstancedMesh,
  makeMatrixAttribute,
  makeTintAttribute,
  preloadBorovskoFlora,
} from "@/components/shared/FloraInstancedSystem";

export const WATER_LEVEL = -6.5;

export const BRIDGE_Y_OFFSET = -4.8;
export const ROAD_DECK_Y = 0.11 + BRIDGE_Y_OFFSET; // -4.69m
export const SLAB_DECK_Y = 0.04 + BRIDGE_Y_OFFSET; // -4.76m
export const borovskoTreeColliders: Array<{ x: number; z: number; radius: number }> = [];

function registerTreeColliders(
  matrices: THREE.InstancedBufferAttribute | null,
  radiusScale: number,
) {
  if (!matrices) return;
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  for (let index = 0; index < matrices.count; index++) {
    matrix.fromArray(matrices.array as ArrayLike<number>, index * 16);
    matrix.decompose(position, rotation, scale);
    borovskoTreeColliders.push({
      x: position.x,
      z: position.z,
      radius: Math.max(0.24, Math.max(scale.x, scale.z) * radiusScale),
    });
  }
}

const BRIDGE_START_Z = 50.0;
const BRIDGE_END_Z = -163.2;

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = THREE.MathUtils.clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function hash(x: number, z: number): number {
  const h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return h - Math.floor(h);
}

function valueNoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const a = hash(ix, iz);
  const b = hash(ix + 1, iz);
  const c = hash(ix, iz + 1);
  const d = hash(ix + 1, iz + 1);
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  return a * (1 - ux) * (1 - uz) + b * ux * (1 - uz) + c * (1 - ux) * uz + d * ux * uz;
}

function fbm(x: number, z: number, octaves = 5): number {
  let value = 0;
  let amplitude = 0.5;
  let frequency = 1;
  let total = 0;
  for (let i = 0; i < octaves; i++) {
    value += amplitude * valueNoise(x * frequency, z * frequency);
    total += amplitude;
    amplitude *= 0.5;
    frequency *= 2.0;
  }
  return value / total;
}

function gaussian(x: number, center: number, width: number, amplitude: number): number {
  const d = (x - center) / width;
  return amplitude * Math.exp(-d * d);
}

function smoothSigmoid(x: number, center: number, width: number, amplitude: number): number {
  const t = THREE.MathUtils.clamp((x - (center - width * 0.5)) / width, 0, 1);
  const s = t * t * (3 - 2 * t);
  return amplitude * s;
}

export function nearShorelineZ(x: number): number {
  let z = 48.8;
  z += gaussian(x, -85.0, 54.0, -34.8);
  z += gaussian(x, -45.0, 32.0, -9.2);
  z += smoothSigmoid(-x, 210.0, 140.0, 240.0);
  z += smoothSigmoid(x, 140.0, 220.0, 150.0);
  z += smoothSigmoid(x, 40.0, 52.0, 12.5);
  const tRoad = smoothstep(11.0, 24.0, Math.abs(x));
  const organic = (Math.sin(x * 0.042 + 0.4) * 0.85 + Math.cos(x * 0.018 - 0.7) * 0.55) * tRoad;
  return z + organic;
}

export function farShorelineZ(x: number): number {
  let z = -196.0;
  z += gaussian(x, 25.0, 36.0, 20.0);
  z += gaussian(x, -65.0, 38.0, -36.0);
  z += gaussian(x, -145.0, 42.0, 26.0);
  z += gaussian(x, -225.0, 46.0, -52.0);
  z += smoothSigmoid(-x, 290.0, 80.0, 44.0);
  z += smoothSigmoid(x, 140.0, 180.0, 75.0);
  const organic = Math.sin(x * 0.038 - 0.5) * 0.85 + Math.cos(x * 0.016 + 0.8) * 0.5;
  return z + organic;
}

export function getLandSignedDistance(x: number, z: number): {
  bank: "near" | "far" | "water";
  inlandDist: number;
  nearZ: number;
  farZ: number;
} {
  const nearZ = nearShorelineZ(x);
  const farZ = farShorelineZ(x);
  const backLakeCutoffZ = x < -60.0 ? 215.0 + smoothSigmoid(-x, 180.0, 120.0, 60.0) : 9999.0;
  const nearInland = Math.min(z - nearZ, backLakeCutoffZ - z);
  const farInland = farZ - z;

  if (nearInland >= 0) {
    return { bank: "near", inlandDist: nearInland, nearZ, farZ };
  }
  if (farInland >= 0) {
    return { bank: "far", inlandDist: farInland, nearZ, farZ };
  }
  return {
    bank: "water",
    inlandDist: -Math.min(Math.abs(z - nearZ), Math.abs(z - farZ)),
    nearZ,
    farZ,
  };
}

export function getFarmlandMask(x: number, z: number): number {
  const { bank, inlandDist } = getLandSignedDistance(x, z);
  if (bank === "far") {
    const beltWidth =
      62.0 +
      15.0 * Math.sin(x * 0.018 + 0.4) +
      10.0 * Math.cos(x * 0.045 - 0.9) +
      30.0 * smoothstep(20.0, 140.0, x);
    return smoothstep(beltWidth, beltWidth + 24.0, inlandDist);
  }
  return 0.0;
}

export function getNearClearingMask(x: number, z: number): number {
  const dx = (x + 72.0) / 42.0;
  const dz = (z - 118.0) / 48.0;
  const dist = Math.hypot(dx, dz);
  return 1.0 - smoothstep(0.55, 1.05, dist);
}

export function getValleyElevation(x: number, z: number): number {
  const absX = Math.abs(x);
  const { bank, inlandDist, nearZ, farZ } = getLandSignedDistance(x, z);
  const S = 0.068;

  if (bank === "near") {
    const tBeach = smoothstep(0, 14, inlandDist);
    const beachLinear = inlandDist * S * (1.0 - tBeach);
    const bankRise = smoothstep(0, 36, inlandDist) * (ROAD_DECK_Y - WATER_LEVEL);
    const inlandMask = smoothstep(3.5, 22.0, inlandDist);
    const inlandRise = smoothstep(35.0, 160.0, inlandDist) * 0.45;
    const gentleRoll = fbm(x * 0.006, z * 0.006, 3) * 0.35 * inlandMask;
    const micro = (valueNoise(x * 0.028, z * 0.024) - 0.5) * 0.18 * inlandMask;

    let y = WATER_LEVEL + beachLinear + bankRise + inlandRise + gentleRoll + micro;

    if (absX <= 16.0 && z >= 44.0 && z <= 140.0) {
      const roadElevation = THREE.MathUtils.lerp(SLAB_DECK_Y, ROAD_DECK_Y, smoothstep(47.8, 50.0, z));
      const roadBlend = smoothstep(44.0, 50.0, z) * (1.0 - smoothstep(11.0, 16.0, absX)) * (1.0 - smoothstep(95.0, 135.0, z));
      const targetY = Math.max(y, roadElevation);
      y = THREE.MathUtils.lerp(y, targetY, roadBlend);
    }
    return y;
  }

  if (bank === "far") {
    const tBeach = smoothstep(0, 14, inlandDist);
    const beachLinear = inlandDist * S * (1.0 - tBeach);
    const bankRise = smoothstep(0, 42, inlandDist) * 2.05;
    const inlandMask = smoothstep(3.5, 22.0, inlandDist);
    const uplandRise = smoothstep(45.0, 260.0, inlandDist) * 2.6;
    const broadRoll = fbm(x * 0.0045 + 12.0, z * 0.0045 - 18.0, 3) * 0.75 * inlandMask;
    const fieldSmoothing = 1.0 - 0.55 * getFarmlandMask(x, z);
    const micro =
      (valueNoise(x * 0.025 - 8.0, z * 0.022 + 19.0) - 0.5) *
      0.22 *
      fieldSmoothing *
      inlandMask;

    return WATER_LEVEL + beachLinear + bankRise + uplandRise + broadRoll + micro;
  }

  const distToNear = Math.max(0, nearZ - z);
  const distToFar = Math.max(0, z - farZ);
  const offshore = Math.min(distToNear, distToFar);
  const tShelf = smoothstep(0, 12, offshore);
  const shelfDrop = offshore * S * (1.0 - tShelf);
  const channelDrop = smoothstep(0, 32, offshore) * 8.2;
  const waterNoiseMask = smoothstep(6.0, 25.0, offshore);
  const bedNoise = (fbm(x * 0.012, z * 0.012, 3) - 0.5) * 1.5 * waterNoiseMask;

  return WATER_LEVEL - (shelfDrop + channelDrop + bedNoise);
}

export const nearShoreHeight = getValleyElevation;

export function makeValleyTerrainGeometry(): THREE.BufferGeometry {
  const xSegments = 360;
  const zSegments = 360;
  const xMin = -380;
  const xMax = 340;
  const zMin = -520;
  const zMax = 300;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const uvScale = 6.0; // increased to reduce texture tiling and visible seams
  // Retain the existing grid, adding rows at the ramp and exact deck join.
  const zRows = [...new Set([
    ...Array.from({ length: zSegments + 1 }, (_, i) => zMin + (zMax - zMin) * i / zSegments),
    44, 47.8, 50, 52,
  ])].sort((a, b) => a - b);

  for (let ix = 0; ix <= xSegments; ix++) {
    const u = ix / xSegments;
    const x = xMin + (xMax - xMin) * u;
    for (const z of zRows) {
      const y = getValleyElevation(x, z);
      positions.push(x, y, z);
      uvs.push((x - xMin) / uvScale, (z - zMin) / uvScale);
    }
  }

  const rowSize = zRows.length;
  for (let ix = 0; ix < xSegments; ix++) {
    for (let iz = 0; iz < rowSize - 1; iz++) {
      const a = ix * rowSize + iz;
      const b = a + 1;
      const c = a + rowSize;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function registerTreeCollidersExported(
  matrices: THREE.InstancedBufferAttribute | null,
  radiusScale: number,
) {
  registerTreeColliders(matrices, radiusScale);
}

/**
 * The original terrain grid coordinates, reproduced with the original
 * expressions so streamed tiles share edge vertices bit-for-bit with the
 * one-piece mesh (including the inserted ramp/deck rows at z 44/47.8/50/52).
 */
export function valleyGridCoordinates(): { xs: number[]; zs: number[] } {
  const xMin = -380;
  const xMax = 340;
  const zMin = -520;
  const zMax = 300;
  const xs = Array.from({ length: 361 }, (_, ix) => {
    const u = ix / 360;
    return xMin + (xMax - xMin) * u;
  });
  const zs = [
    ...new Set([
      ...Array.from({ length: 361 }, (_, i) => {
        const u = i / 360;
        return zMin + (zMax - zMin) * u;
      }),
      44, 47.8, 50, 52,
    ]),
  ].sort((a, b) => a - b);
  return { xs, zs };
}

export interface ValleyTerrainTileRange {
  ix0: number;
  ix1: number;
  iz0: number;
  iz1: number;
}

/**
 * Builds one spatial slice of the original valley terrain.
 *
 * Positions and UVs come from the original grid expressions and the original
 * `getValleyElevation`, so tiles coincide exactly at shared edges. Normals
 * are accumulated from the same triangles `computeVertexNormals` would see
 * in the one-piece mesh — including quads just outside this tile — so a
 * tile boundary is not visible in the terrain shader's slope terms.
 */
export function makeValleyTerrainTileGeometry(
  range: ValleyTerrainTileRange,
): THREE.BufferGeometry {
  const { xs, zs } = valleyGridCoordinates();
  const xMin = -380;
  const zMin = -520;
  const { ix0, ix1, iz0, iz1 } = range;
  const cols = ix1 - ix0 + 1;
  const rows = iz1 - iz0 + 1;
  const uvScale = 6.0;

  const positionAt = (ix: number, iz: number): [number, number, number] => {
    const x = xs[ix];
    const z = zs[iz];
    return [x, getValleyElevation(x, z), z];
  };
  const localIndex = (ix: number, iz: number) =>
    (ix - ix0) * rows + (iz - iz0);

  const positions = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);
  for (let ix = ix0; ix <= ix1; ix++) {
    for (let iz = iz0; iz <= iz1; iz++) {
      const [x, y, z] = positionAt(ix, iz);
      const li = localIndex(ix, iz);
      positions[li * 3] = x;
      positions[li * 3 + 1] = y;
      positions[li * 3 + 2] = z;
      uvs[li * 2] = (x - xMin) / uvScale;
      uvs[li * 2 + 1] = (z - zMin) / uvScale;
    }
  }

  const normals = new Float32Array(cols * rows * 3);
  const addTriangle = (
    a: [number, number],
    b: [number, number],
    c: [number, number],
  ) => {
    const pa = positionAt(a[0], a[1]);
    const pb = positionAt(b[0], b[1]);
    const pc = positionAt(c[0], c[1]);
    const cbx = pc[0] - pb[0];
    const cby = pc[1] - pb[1];
    const cbz = pc[2] - pb[2];
    const abx = pa[0] - pb[0];
    const aby = pa[1] - pb[1];
    const abz = pa[2] - pb[2];
    const nx = cby * abz - cbz * aby;
    const ny = cbz * abx - cbx * abz;
    const nz = cbx * aby - cby * abx;
    for (const [ix, iz] of [a, b, c]) {
      if (ix < ix0 || ix > ix1 || iz < iz0 || iz > iz1) continue;
      const li = localIndex(ix, iz) * 3;
      normals[li] += nx;
      normals[li + 1] += ny;
      normals[li + 2] += nz;
    }
  };

  for (let ix = ix0 - 1; ix <= ix1; ix++) {
    for (let iz = iz0 - 1; iz <= iz1; iz++) {
      if (ix < 0 || iz < 0 || ix >= xs.length - 1 || iz >= zs.length - 1) {
        continue;
      }
      const a: [number, number] = [ix, iz];
      const b: [number, number] = [ix, iz + 1];
      const c: [number, number] = [ix + 1, iz];
      const d: [number, number] = [ix + 1, iz + 1];
      addTriangle(a, b, c);
      addTriangle(b, d, c);
    }
  }
  for (let i = 0; i < cols * rows; i++) {
    const o = i * 3;
    const len = Math.hypot(normals[o], normals[o + 1], normals[o + 2]);
    if (len > 0) {
      normals[o] /= len;
      normals[o + 1] /= len;
      normals[o + 2] /= len;
    } else {
      normals[o + 1] = 1;
    }
  }

  const indices: number[] = [];
  for (let ix = ix0; ix < ix1; ix++) {
    for (let iz = iz0; iz < iz1; iz++) {
      const a = localIndex(ix, iz);
      const b = localIndex(ix, iz + 1);
      const c = localIndex(ix + 1, iz);
      const d = localIndex(ix + 1, iz + 1);
      indices.push(a, b, c, b, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

export function SubmergedAbutmentFoundations() {
  const [concreteColor, concreteNormal] = useTexture([
    "/textures/case03/Concrete012_2K-JPG_Color.jpg",
    "/textures/case03/Concrete012_2K-JPG_NormalGL.jpg",
  ]);

  useMemo(() => {
    concreteColor.wrapS = THREE.RepeatWrapping;
    concreteColor.wrapT = THREE.RepeatWrapping;
    concreteColor.repeat.set(1.5, 3.0);
    concreteColor.colorSpace = THREE.SRGBColorSpace;
    concreteNormal.wrapS = THREE.RepeatWrapping;
    concreteNormal.wrapT = THREE.RepeatWrapping;
    concreteNormal.repeat.set(1.5, 3.0);
  }, [concreteColor, concreteNormal]);

  const foundationMat = useMemo(() => {
    const mat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#75797b"),
      map: concreteColor,
      normalMap: concreteNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.22,
      metalness: 0.03,
      clearcoat: 0.85,
      clearcoatRoughness: 0.15,
    });

    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <common>",
        `#include <common>
        varying vec3 vFoundWorldPos;
        varying vec3 vFoundWorldNorm;`
      );
      shader.vertexShader = shader.vertexShader.replace(
        "#include <worldpos_vertex>",
        `#include <worldpos_vertex>
        vFoundWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vFoundWorldNorm = normalize((modelMatrix * vec4(normal, 0.0)).xyz);`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <common>",
        `#include <common>
        varying vec3 vFoundWorldPos;
        varying vec3 vFoundWorldNorm;`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        `#ifdef USE_MAP
          vec3 fBlend = abs(normalize(vFoundWorldNorm));
          fBlend = pow(fBlend, vec3(4.0));
          fBlend /= max(fBlend.x + fBlend.y + fBlend.z, 0.0001);

          float fScale = 0.28;
          vec4 fTexTop = texture2D(map, vFoundWorldPos.xz * fScale);
          vec4 fTexSideX = texture2D(map, vec2(vFoundWorldPos.z * sign(vFoundWorldNorm.x), vFoundWorldPos.y) * fScale);
          vec4 fTexSideZ = texture2D(map, vec2(vFoundWorldPos.x * -sign(vFoundWorldNorm.z), vFoundWorldPos.y) * fScale);
          vec4 fBlended = fTexSideX * fBlend.x + fTexTop * fBlend.y + fTexSideZ * fBlend.z;

          fBlended.rgb *= 0.58;
          diffuseColor *= fBlended;
        #endif`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float fWaterY = -6.50;
        float fDeltaY = vFoundWorldPos.y - fWaterY;
        float fTideRing = smoothstep(1.7, 0.9, fDeltaY) * smoothstep(0.1, 0.8, fDeltaY);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.48, 0.50, 0.46), fTideRing * 0.45);
        float fCapillaryWet = smoothstep(1.4, -0.4, fDeltaY);
        diffuseColor.rgb *= mix(1.0, 0.35, fCapillaryWet);
        float fAlgae = smoothstep(0.4, -0.3, fDeltaY);
        vec3 cBiofilm = vec3(0.015, 0.024, 0.012);
        diffuseColor.rgb = mix(diffuseColor.rgb, cBiofilm, fAlgae * 0.85);`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        float fRoughDeltaY = vFoundWorldPos.y - (-6.50);
        float fRoughWet = smoothstep(1.5, -0.4, fRoughDeltaY);
        roughnessFactor = mix(0.25, 0.08, fRoughWet);`
      );
    };
    return mat;
  }, [concreteColor, concreteNormal]);

  return (
    <group name="borovsko-submerged-far-foundations">
      {[-5.7, 5.7].map((xOffset, idx) => (
        <mesh
          key={`submerged-pier-wall-${idx}`}
          position={[xOffset, WATER_LEVEL + 0.08, -181.5]}
          receiveShadow
          castShadow
        >
          <boxGeometry args={[0.75, 1.4, 22.0]} />
          <primitive object={foundationMat} attach="material" />
        </mesh>
      ))}
    </group>
  );
}

function configureTerrainTexture(texture: THREE.Texture, repeat: number = 1) {
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 16;
  texture.needsUpdate = true;
  return texture;
}

export function useValleyTerrainMaterial() {
  const [
    forestLeavesAlbedo,
    forestLeavesNormal,
    forestLeavesRoughness,
    meadowAlbedo,
    meadowNormal,
    rockAlbedo,
    rockRoughness,
  ] = useTexture([
    "/objects/case03/textures/forest_leaves_02_diffuse_2k.jpg",
    "/objects/case03/textures/forest_leaves_02_nor_gl_2k.jpg",
    "/objects/case03/textures/forest_leaves_02_rough_2k.jpg",
    "/textures/case03/patchy-meadow1_albedo.png",
    "/textures/case03/patchy-meadow1_normal-ogl.png",
    "/objects/case03/aerial_grass_rock_diff_2k.jpg",
    "/objects/case03/aerial_grass_rock_rough_2k.jpg",
  ]);

  useMemo(() => {
    forestLeavesAlbedo.colorSpace = THREE.SRGBColorSpace;
    meadowAlbedo.colorSpace = THREE.SRGBColorSpace;
    rockAlbedo.colorSpace = THREE.SRGBColorSpace;
    forestLeavesNormal.colorSpace = THREE.NoColorSpace;
    meadowNormal.colorSpace = THREE.NoColorSpace;
    forestLeavesRoughness.colorSpace = THREE.NoColorSpace;
    rockRoughness.colorSpace = THREE.NoColorSpace;

    configureTerrainTexture(forestLeavesAlbedo, 1);
    configureTerrainTexture(forestLeavesNormal, 1);
    configureTerrainTexture(forestLeavesRoughness, 1);
    configureTerrainTexture(meadowAlbedo, 1);
    configureTerrainTexture(meadowNormal, 1);
    configureTerrainTexture(rockAlbedo, 1);
    configureTerrainTexture(rockRoughness, 1);
  }, [
    forestLeavesAlbedo,
    forestLeavesNormal,
    forestLeavesRoughness,
    meadowAlbedo,
    meadowNormal,
    rockAlbedo,
    rockRoughness,
  ]);

  const material = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      map: forestLeavesAlbedo,
      normalMap: forestLeavesNormal,
      normalScale: new THREE.Vector2(1.45, 1.45),
      roughnessMap: forestLeavesRoughness,
      roughness: 0.88,
      metalness: 0.0,
      color: new THREE.Color("#ffffff"),
      side: THREE.DoubleSide,
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uMeadowMap = { value: meadowAlbedo };
      shader.uniforms.uApproachSoil = { value: forestLeavesAlbedo };
      shader.uniforms.uMeadowNormal = { value: meadowNormal };
      shader.uniforms.uRockMap = { value: rockAlbedo };
      shader.uniforms.uRockRoughness = { value: rockRoughness };
      shader.uniforms.uWaterLevel = { value: WATER_LEVEL };
      shader.uniforms.uCameraUnderwater = { value: 0 };
      shader.uniforms.uCameraPosition = { value: new THREE.Vector3() };
      registerBorovskoShader(shader);
      mat.userData.shader = shader;

      shader.vertexShader = shader.vertexShader.replace(
        "#include <common>",
        `#include <common>
        varying vec3 vWorldPosition;
        varying vec3 vWorldNormal;`
      );

      shader.vertexShader = shader.vertexShader.replace(
        "#include <worldpos_vertex>",
        `#include <worldpos_vertex>
        vWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);`
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <common>",
        `#include <common>
        ${BRIDGE_APPROACH_GLSL}
        uniform sampler2D uMeadowMap;
        uniform sampler2D uMeadowNormal;
        uniform sampler2D uRockMap;
        uniform sampler2D uRockRoughness;
        uniform float uWaterLevel;
        uniform float uCameraUnderwater;
        uniform vec3 uCameraPosition;

        varying vec3 vWorldPosition;
        varying vec3 vWorldNormal;

        vec3 gBlendedNormalTex;
        float gBlendedRoughnessTex;
        float gDistWater;
        float gPuddleMask;
        float gCanopyShadowMask;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        vec2 hash22(vec2 p) {
          float n = sin(dot(p, vec2(41.0, 289.0)));
          return fract(vec2(262144.0, 32768.0) * n);
        }

        float noise2D(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        float fbm2D(vec2 p) {
          return noise2D(p) * 0.54 + noise2D(p * 2.13 + vec2(4.7, -3.1)) * 0.28 + noise2D(p * 4.41 + vec2(-2.9, 8.3)) * 0.18;
        }

        mat2 rotate2D(float angle) {
          float s = sin(angle);
          float c = cos(angle);
          return mat2(c, -s, s, c);
        }

        float heightBlend(float hA, float hB, float weight, float sharpness) {
          float a = hA + (1.0 - weight);
          float b = hB + weight;
          return clamp((b - a) * sharpness + 0.5, 0.0, 1.0);
        }`
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        vec2 worldXZ = vWorldPosition.xz;
        float distWater = vWorldPosition.y - uWaterLevel;
        gDistWater = distWater;
        float slope = 1.0 - clamp(vWorldNormal.y, 0.0, 1.0);

        vec2 baseCoord = worldXZ / 2.2;

        // Continuous rotated layers avoid the previous randomly rotated
        // cells, whose texture/normal jumps exposed a regular patch grid.
        float rotAngle1 = 0.37;
        mat2 rotMat1 = rotate2D(rotAngle1);
        vec2 offset1 = vec2(2.71, 5.93);
        vec2 uvFrame1 = rotMat1 * baseCoord + offset1;

        vec2 shiftedCoord = baseCoord + vec2(17.38, 31.72);
        float rotAngle2 = -0.83;
        mat2 rotMat2 = rotate2D(rotAngle2);
        vec2 offset2 = vec2(7.13, 1.87);
        vec2 uvFrame2 = rotMat2 * shiftedCoord + offset2;

        float blendNoise = noise2D(worldXZ * 0.12) * 0.65 + noise2D(worldXZ * 0.28) * 0.35;
        float frameBlend = smoothstep(0.28, 0.72, blendNoise);

        vec4 albedo1 = texture2D(map, uvFrame1);
        vec3 norm1 = texture2D(normalMap, uvFrame1).xyz * 2.0 - 1.0;
        norm1.xy = vec2(dot(rotMat1[0], norm1.xy), dot(rotMat1[1], norm1.xy));
        float rough1 = texture2D(roughnessMap, uvFrame1).g;

        vec4 albedo2 = texture2D(map, uvFrame2);
        vec3 norm2 = texture2D(normalMap, uvFrame2).xyz * 2.0 - 1.0;
        norm2.xy = vec2(dot(rotMat2[0], norm2.xy), dot(rotMat2[1], norm2.xy));
        float rough2 = texture2D(roughnessMap, uvFrame2).g;

        float hLeaf1 = dot(albedo1.rgb, vec3(0.333)) + (1.0 - rough1) * 0.35;
        float hLeaf2 = dot(albedo2.rgb, vec3(0.333)) + (1.0 - rough2) * 0.35;
        float hFrameMix = heightBlend(hLeaf1, hLeaf2, frameBlend, 3.2);

        vec3 forestFloor = mix(albedo1.rgb, albedo2.rgb, hFrameMix);
        vec3 leafNormal = normalize(mix(norm1, norm2, hFrameMix));
        float leafRoughness = mix(rough1, rough2, hFrameMix);

        float microCavity = clamp(leafNormal.z * 0.65 + (1.0 - leafRoughness) * 0.35, 0.45, 1.12);
        forestFloor *= mix(0.68, 1.08, smoothstep(0.52, 0.96, microCavity));

        float macro1 = fbm2D(worldXZ * 0.025);
        float macro2 = noise2D(worldXZ * 0.008);
        float macroVar = macro1 * 0.65 + macro2 * 0.35;
        vec3 darkHumus = forestFloor * vec3(0.58, 0.54, 0.48);
        vec3 warmLitter = forestFloor * vec3(1.12, 1.04, 0.90);
        forestFloor = mix(darkHumus, warmLitter, smoothstep(0.25, 0.78, macroVar));

        vec2 meadowUV = worldXZ * 0.14;
        vec4 meadowTex = texture2D(uMeadowMap, meadowUV);
        vec3 meadowNorm = texture2D(uMeadowNormal, meadowUV).xyz * 2.0 - 1.0;
        float clearingNoise = fbm2D(worldXZ * 0.018);
        float clearingWeight = smoothstep(0.42, 0.76, clearingNoise) * smoothstep(1.0, 5.0, distWater) * 0.55;
        float hMeadow = meadowTex.g * 1.15;
        float hLeaves = dot(forestFloor, vec3(0.333));
        float meadowSplat = heightBlend(hLeaves, hMeadow, clearingWeight, 4.0);

        vec3 meadowGrass = meadowTex.rgb * vec3(0.76, 0.88, 0.58);
        vec3 landColor = mix(forestFloor, meadowGrass, meadowSplat);
        vec3 combinedNormal = normalize(mix(leafNormal, meadowNorm, meadowSplat));
        float combinedRoughness = mix(leafRoughness, 0.78, meadowSplat);

        vec2 rockUV = worldXZ * 0.16;
        vec4 rockTex = texture2D(uRockMap, rockUV);
        float rockRough = texture2D(uRockRoughness, rockUV).g;
        float rockSlopeWeight = (smoothstep(0.34, 0.70, slope) + smoothstep(0.70, 0.92, fbm2D(worldXZ * 0.09)) * 0.25) * smoothstep(1.5, 4.0, distWater);
        float hRock = dot(rockTex.rgb, vec3(0.333)) + (1.0 - rockRough) * 0.4;
        float rockSplat = heightBlend(hLeaves, hRock, clamp(rockSlopeWeight, 0.0, 0.92), 4.5);

        vec3 wetSlateRock = rockTex.rgb * vec3(0.68, 0.70, 0.72);
        landColor = mix(landColor, wetSlateRock, rockSplat);
        combinedRoughness = mix(combinedRoughness, rockRough * 0.72, rockSplat);

        float woodlandBand = smoothstep(1.8, 6.5, distWater) * (1.0 - smoothstep(14.0, 26.0, distWater));
        float roadClearance = 1.0 - (1.0 - smoothstep(9.5, 15.0, abs(worldXZ.x))) * smoothstep(46.0, 55.0, worldXZ.y);
        float treeClumpAO = fbm2D(worldXZ * 0.19) * woodlandBand * roadClearance;
        gCanopyShadowMask = smoothstep(0.38, 0.78, treeClumpAO);
        landColor *= mix(1.0, 0.56, gCanopyShadowMask * 0.75);

        float approachNoise = fbm2D(worldXZ * 0.32);
        float approachEdge = smoothstep(64.0, 47.0, worldXZ.y + (approachNoise - 0.5) * 3.2);
        float widthMask = 1.0 - smoothstep(8.0, 14.5, abs(worldXZ.x));
        vec3 troddenEarth = vec3(0.14, 0.105, 0.075) * (0.78 + approachNoise * 0.38);
        float apronMask = approachEdge * widthMask;
        landColor = mix(landColor, troddenEarth, apronMask * 0.68);

        float fieldRegion = smoothstep(-215.0, -265.0, worldXZ.y) * smoothstep(2.5, 6.0, distWater);
        if (fieldRegion > 0.01) {
          float curveWarp = sin(worldXZ.x * 0.012 + worldXZ.y * 0.008) * 14.0;
          float plowCoord = (worldXZ.x * 0.82 - worldXZ.y * 0.57 + curveWarp);
          float furrow = sin(plowCoord * 1.85) * 0.5 + 0.5;
          float tractorTrack = smoothstep(0.82, 0.96, sin(plowCoord * 0.38));

          float parcelSplit = smoothstep(-45.0, -15.0, worldXZ.x + worldXZ.y * 0.22);
          vec3 harvestedStraw = mix(vec3(0.58, 0.54, 0.42), vec3(0.44, 0.40, 0.31), furrow * 0.45 + tractorTrack * 0.35);
          vec3 goldenPasture = mix(vec3(0.52, 0.62, 0.26), vec3(0.42, 0.52, 0.20), furrow * 0.3);

          vec3 fieldColor = mix(harvestedStraw, goldenPasture, parcelSplit);
          fieldColor = mix(fieldColor, fieldColor * (0.88 + 0.24 * meadowTex.r), 0.35);
          landColor = mix(landColor, fieldColor, fieldRegion);
        }

        // --- NATURAL FOREST SOIL & MUD RIGHT TO THE WATER'S EDGE (NO SANDY SHORE) ---
        float wetFringe = smoothstep(0.55, -0.25, distWater);
        // Enhanced damp effect: darker and more pronounced near water
        landColor *= (1.0 - wetFringe * 0.38);
        // Additional subtle darkening for low-lying areas
        float lowDamp = smoothstep(2.0, 0.0, distWater);
        landColor *= (1.0 - lowDamp * 0.15);

        float groundDampColorNoise = fbm2D(worldXZ * 0.14);
        float lowGroundDamp = smoothstep(2.2, 0.0, distWater);
        float shadedSlopeDamp = smoothstep(0.18, 0.72, slope) * 0.24;
        float groundDampColor = clamp((0.36 + lowGroundDamp * 0.58 + shadedSlopeDamp) *
          (0.62 + groundDampColorNoise * 0.52), 0.0, 0.92);
        landColor = mix(landColor, landColor * vec3(0.50, 0.55, 0.53), groundDampColor);

        float puddleField = fbm2D(worldXZ * 0.24 + vec2(3.7, -9.2));
        gPuddleMask = smoothstep(0.68, 0.79, puddleField) *
          smoothstep(0.16, 0.04, slope) *
          smoothstep(0.25, 1.2, distWater) *
          (1.0 - fieldRegion);
        landColor = mix(landColor, landColor * 0.32, gPuddleMask * 0.85);

        float bridgeSpan = smoothstep(-165.0, -163.0, worldXZ.y) *
          (1.0 - smoothstep(49.0, 51.0, worldXZ.y));
        float shoulderBand = smoothstep(10.65, 12.0, abs(worldXZ.x)) *
          (1.0 - smoothstep(12.0, 15.5, abs(worldXZ.x))) *
          bridgeSpan;
        float shoulderNoise = fbm2D(worldXZ * 0.35);
        vec3 shoulderSoil = mix(vec3(0.105, 0.080, 0.058), vec3(0.19, 0.16, 0.12), shoulderNoise);
        landColor = mix(landColor, shoulderSoil, shoulderBand * 0.72);
        landColor = mix(landColor, bridgeApproachSoil(worldXZ),
          bridgeApproachCoverage(worldXZ) * (1.0 - gPuddleMask));

        // Leaf litter gives way to deposited sediment beneath the reservoir.
        // Keep a rough, muted bed rather than a submerged bronze leaf carpet.
        float siltCover = smoothstep(0.10, 1.8, -distWater);
        float siltNoise = fbm2D(worldXZ * 0.65);
        vec3 siltColor = mix(vec3(0.035, 0.031, 0.023), vec3(0.075, 0.068, 0.048), siltNoise);
        landColor = mix(landColor, siltColor, siltCover * 0.88);
        float soilLuminance = dot(landColor, vec3(0.2126, 0.7152, 0.0722));
        landColor = mix(vec3(soilLuminance), landColor, 0.72);
        combinedNormal.xy *= mix(1.0, 0.38, siltCover);
        combinedNormal = normalize(combinedNormal);

        gBlendedNormalTex = combinedNormal;
        gBlendedRoughnessTex = combinedRoughness;
        diffuseColor.rgb = landColor;`
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        `#ifdef USE_NORMALMAP
          vec3 geomN = normalize(vWorldNormal);
          vec3 worldTangent = normalize(cross(geomN, vec3(0.0, 0.0, 1.0)));
          vec3 worldBitangent = normalize(cross(worldTangent, geomN));
          vec3 perturbedWorldNormal = normalize(
            worldTangent * (gBlendedNormalTex.x * 0.48) +
            worldBitangent * (gBlendedNormalTex.y * 0.48) +
            geomN * max(0.2, gBlendedNormalTex.z)
          );
          perturbedWorldNormal = normalize(mix(perturbedWorldNormal, vec3(0.0, 1.0, 0.0), gPuddleMask * 0.88));
          normal = normalize((viewMatrix * vec4(perturbedWorldNormal, 0.0)).xyz);
        #endif`
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `float roughnessFactor = clamp(0.72 + gBlendedRoughnessTex * 0.24, 0.72, 0.96);
        float wetGloss = smoothstep(0.55, -0.25, gDistWater);
        float groundDampRoughNoise = fbm2D(vWorldPosition.xz * 0.14);
        float groundDampRoughness = clamp((0.34 + smoothstep(1.8, 0.0, gDistWater) * 0.58 +
          smoothstep(0.18, 0.72, 1.0 - vWorldNormal.y) * 0.24) *
          (0.62 + groundDampRoughNoise * 0.50), 0.0, 0.92);
        float creviceWet = smoothstep(0.62, 0.28, gBlendedRoughnessTex);
        roughnessFactor = mix(roughnessFactor, 0.56, groundDampRoughness * (0.45 + 0.55 * creviceWet));
        // Keep rain-darkened soil reflective without turning the whole
        // shoreline into a polished floor under the flashlight.
        roughnessFactor = mix(roughnessFactor, 0.48, wetGloss * 0.65);
        roughnessFactor = mix(roughnessFactor, 0.22, gPuddleMask);
        roughnessFactor = mix(roughnessFactor, 0.88, smoothstep(0.05, 0.8, -gDistWater));
        // Specular AA
        {
          vec3 nAA = normalize(vWorldNormal);
          #ifdef USE_NORMALMAP
            // normal might be in view space, try to use it if available
          #endif
          vec3 dndu_aa = dFdx(nAA);
          vec3 dndv_aa = dFdy(nAA);
          float normalVariance_aa = dot(dndu_aa, dndu_aa) + dot(dndv_aa, dndv_aa);
          float kernelRoughness2_aa = min(2.0 * normalVariance_aa, 0.18);
          roughnessFactor = clamp(sqrt(max(roughnessFactor * roughnessFactor + kernelRoughness2_aa, 0.0016)), 0.04, 1.0);
        }
        // Continuous natural lakebed roughness`
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <metalnessmap_fragment>",
        `#include <metalnessmap_fragment>
        // Metalness unchanged`
      );

      // Water absorption is integrated once by the water/lens pass using the
      // actual submerged ray length, including during partial immersion.
    };

    mat.customProgramCacheKey = () => "borovsko-valley-terrain-v10-silt";
    return mat;
  }, [
    forestLeavesAlbedo,
    forestLeavesNormal,
    forestLeavesRoughness,
    meadowAlbedo,
    meadowNormal,
    rockAlbedo,
    rockRoughness,
  ]);

  return material;
}

const SPRUCE_NORWAY_HIGH = FLORA_MODELS.spruceNorway.high;
const SPRUCE_NORWAY_MID = FLORA_MODELS.spruceNorway.mid;
const SPRUCE_NORWAY_FAR = FLORA_MODELS.spruceNorway.far;

const SPRUCE_BLACK_HIGH = FLORA_MODELS.spruceBlack.high;
const SPRUCE_BLACK_MID = FLORA_MODELS.spruceBlack.mid;
const SPRUCE_BLACK_FAR = FLORA_MODELS.spruceBlack.far;

const BUSH_HIGH = FLORA_MODELS.bush.high;
const BUSH_MID = FLORA_MODELS.bush.mid;
const BUSH_FAR = FLORA_MODELS.bush.far;

const FUR_GRASS_HIGH = FLORA_MODELS.furGrass.high;
const FUR_GRASS_MID = FLORA_MODELS.furGrass.mid;
const FUR_GRASS_FAR = FLORA_MODELS.furGrass.far;

const ELM_HIGH = FLORA_MODELS.elm.high;
const ELM_MID = FLORA_MODELS.elm.mid;
const ELM_FAR = FLORA_MODELS.elm.far;

function seededPRNG(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function makeValleyVegetationInstances() {
  const random = seededPRNG(0x738a5f);
  type TransformEntry = {
    position: THREE.Vector3;
    scale: THREE.Vector3;
    rotation: THREE.Quaternion;
    tint?: THREE.Vector3;
  };

  const norwayNear: TransformEntry[] = [];
  const norwayMid: TransformEntry[] = [];
  const norwayFar: TransformEntry[] = [];
  const pineNear: TransformEntry[] = [];
  const pineMid: TransformEntry[] = [];
  const pineFar: TransformEntry[] = [];
  const bushNear: TransformEntry[] = [];
  const bushMid: TransformEntry[] = [];
  const bushFar: TransformEntry[] = [];
  const candidateCount = 5800;

  for (let i = 0; i < candidateCount; i++) {
    let x: number, z: number;
    const isNearBank = random() < 0.52;

    if (isNearBank) {
      x = -270 + random() * 540;
      const baseZ = nearShorelineZ(x);
      const shoreOffset = 2.5 + random() * 57.5;
      z = baseZ + shoreOffset;
    } else {
      x = -320 + random() * 600;
      const baseZ = farShorelineZ(x);
      const shoreOffset = 2.5 + random() * 57.5;
      z = baseZ - shoreOffset;
    }

    const { bank, inlandDist } = getLandSignedDistance(x, z);
    if (bank === "water" || inlandDist < 2.5 || inlandDist > 60.0) continue;

    const y = getValleyElevation(x, z);
    if (y < WATER_LEVEL + 0.4) continue;
    if (z >= -164.0 && z <= 50.0 && Math.abs(x) <= 11.2) continue;
    if (Math.abs(x - (-4.0)) < 1.75 && z > 49.8 && z <= 95.0) continue;
    if (Math.hypot(x - (-8.0), z - 58.0) < 1.4) continue;

    const farmMask = getFarmlandMask(x, z);
    if (farmMask > 0.35) {
      const hedgerowLine = Math.abs(Math.sin(x * 0.022 + z * 0.015));
      if (hedgerowLine > 0.08 || random() > 0.22) continue;
    }

    const clearingMask = getNearClearingMask(x, z);
    if (clearingMask > 0.45 && inlandDist > 16.0) {
      if (random() > 0.15) continue;
    }

    const dxCorridor = Math.max(0, Math.abs(x) - 12.0);
    const dzCorridor = z > 80.0 ? z - 80.0 : z < -165.0 ? -165.0 - z : 0.0;
    const distCorridor = Math.hypot(dxCorridor, dzCorridor);

    const rotY = random() * Math.PI * 2;
    const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
    const pos = new THREE.Vector3(x, y - 0.25, z);

    const speciesRoll = random();
    const firShadeRoll = random();
    let firTint: THREE.Vector3;

    if (firShadeRoll < 0.28) {
      const v = 0.65 + random() * 0.08;
      firTint = new THREE.Vector3(v * 0.72, v * 1.02, v * 0.68);
    } else if (firShadeRoll < 0.55) {
      const v = 0.72 + random() * 0.09;
      firTint = new THREE.Vector3(v * 0.75, v * 1.06, v * 0.72);
    } else if (firShadeRoll < 0.80) {
      const v = 0.70 + random() * 0.08;
      firTint = new THREE.Vector3(v * 0.70, v * 1.04, v * 0.78);
    } else {
      const v = 0.74 + random() * 0.08;
      firTint = new THREE.Vector3(v * 0.78, v * 1.05, v * 0.64);
    }

    if (speciesRoll < 0.42) {
      const scaleBase = 1.22 + random() * 0.58;
      const heightScale = scaleBase * (1.25 + random() * 0.40);
      const scale = new THREE.Vector3(scaleBase, heightScale, scaleBase);
      const entry: TransformEntry = { position: pos, scale, rotation, tint: firTint };
      if (distCorridor < 7.0) norwayNear.push(entry);
      else if (distCorridor < 55.0) norwayMid.push(entry);
      else norwayFar.push(entry);
    } else if (speciesRoll < 0.68) {
      const scaleBase = 1.15 + random() * 0.52;
      const heightScale = scaleBase * (1.20 + random() * 0.35);
      const scale = new THREE.Vector3(scaleBase, heightScale, scaleBase);
      const entry: TransformEntry = { position: pos, scale, rotation, tint: firTint };
      if (distCorridor < 7.0) pineNear.push(entry);
      else if (distCorridor < 55.0) pineMid.push(entry);
      else pineFar.push(entry);
    } else {
      const scaleBase = 0.85 + random() * 1.15;
      const scale = new THREE.Vector3(scaleBase, scaleBase * (0.75 + random() * 0.4), scaleBase);
      const entry: TransformEntry = { position: pos, scale, rotation };
      if (distCorridor < 8.0) bushNear.push(entry);
      else if (distCorridor < 50.0) bushMid.push(entry);
      else bushFar.push(entry);
    }
  }

  const grassNear: TransformEntry[] = [];
  const grassMid: TransformEntry[] = [];
  const grassFar: TransformEntry[] = [];
  const grassCandidateCount = 9000;
  const grassRandom = seededPRNG(0x4a82b9);

  const alignQuat = new THREE.Quaternion();
  const yawQuat = new THREE.Quaternion();
  const upVec = new THREE.Vector3(0, 1, 0);
  const blendedNormal = new THREE.Vector3();

  for (let i = 0; i < grassCandidateCount; i++) {
    let x: number, z: number;
    const isNearBank = grassRandom() < 0.50;
    if (isNearBank) {
      x = -260 + grassRandom() * 520;
      const baseZ = nearShorelineZ(x);
      const shoreOffset = 1.8 + grassRandom() * 58.0;
      z = baseZ + shoreOffset;
    } else {
      x = -300 + grassRandom() * 600;
      const baseZ = farShorelineZ(x);
      const shoreOffset = 1.8 + grassRandom() * 58.0;
      z = baseZ - shoreOffset;
    }

    const { bank, inlandDist } = getLandSignedDistance(x, z);
    if (bank === "water" || inlandDist < 1.8 || inlandDist > 60.0) continue;

    const y = getValleyElevation(x, z);
    if (y <= WATER_LEVEL + 0.35) continue;
    if (z >= -164.0 && z <= 50.0 && Math.abs(x) <= 11.2) continue;
    if (Math.abs(x - (-4.0)) < 1.35 && z > 49.8 && z <= 95.0) continue;

    const dxCorridor = Math.max(0, Math.abs(x) - 12.0);
    const dzCorridor = z > 80.0 ? z - 80.0 : z < -165.0 ? -165.0 - z : 0.0;
    const distCorridor = Math.hypot(dxCorridor, dzCorridor);

    const eps = 0.4;
    const hL = getValleyElevation(x - eps, z);
    const hR = getValleyElevation(x + eps, z);
    const hD = getValleyElevation(x, z - eps);
    const hU = getValleyElevation(x, z + eps);
    const nx = -(hR - hL) / (2 * eps);
    const ny = 1.0;
    const nz = -(hU - hD) / (2 * eps);
    const slope = Math.hypot(nx, nz);

    if (slope > 0.42) continue;

    const farmMask = getFarmlandMask(x, z);
    if (farmMask > 0.35 && grassRandom() > 0.25) continue;

    const invLen = 1.0 / Math.hypot(nx, ny, nz);
    blendedNormal.set(nx * invLen, ny * invLen, nz * invLen);
    blendedNormal.lerp(upVec, 0.65).normalize();

    alignQuat.setFromUnitVectors(upVec, blendedNormal);
    yawQuat.setFromAxisAngle(upVec, grassRandom() * Math.PI * 2);
    const rotation = alignQuat.clone().multiply(yawQuat);

    const baseScale = 0.72 + grassRandom() * 0.72;
    const heightScale = baseScale * (0.55 + grassRandom() * 0.95);
    const scale = new THREE.Vector3(baseScale, heightScale, baseScale);
    const pos = new THREE.Vector3(x, y - 0.02, z);
    const entry: TransformEntry = { position: pos, scale, rotation };

    if (distCorridor < 12.0) grassNear.push(entry);
    else if (distCorridor < 45.0) grassMid.push(entry);
    else grassFar.push(entry);
  }

  type ElmEntry = {
    position: THREE.Vector3;
    scale: THREE.Vector3;
    rotation: THREE.Quaternion;
    tint: THREE.Vector3;
  };

  const elmNear: ElmEntry[] = [];
  const elmMid: ElmEntry[] = [];
  const elmFar: ElmEntry[] = [];
  const elmCandidateCount = 1100;
  const elmRandom = seededPRNG(0x92f41b);

  for (let i = 0; i < elmCandidateCount; i++) {
    let x: number, z: number;
    const isNearBank = elmRandom() < 0.54;
    const isForeground = elmRandom() < 0.78;
    const shoreOffset = isForeground
      ? 1.8 + Math.pow(elmRandom(), 1.3) * 12.2
      : 14.0 + elmRandom() * 14.0;

    if (isNearBank) {
      x = -260 + elmRandom() * 520;
      const baseZ = nearShorelineZ(x);
      z = baseZ + shoreOffset;
    } else {
      x = -320 + elmRandom() * 600;
      const baseZ = farShorelineZ(x);
      z = baseZ - shoreOffset;
    }

    const { bank, inlandDist } = getLandSignedDistance(x, z);
    if (bank === "water" || inlandDist < 1.8 || inlandDist > 28.0) continue;

    const y = getValleyElevation(x, z);
    if (y < WATER_LEVEL + 0.32) continue;
    if (z >= -164.0 && z <= 50.0 && Math.abs(x) <= 11.2) continue;
    if (Math.abs(x - (-4.0)) < 1.75 && z > 49.8 && z <= 95.0) continue;
    if (Math.hypot(x - (-8.0), z - 58.0) < 1.4) continue;

    const farmMask = getFarmlandMask(x, z);
    if (farmMask > 0.32) continue;

    const clusterScore =
      Math.sin(x * 0.048 + z * 0.032) * 0.55 +
      Math.cos(x * 0.022 - z * 0.042) * 0.45;

    if (clusterScore < -0.25) {
      if (elmRandom() > 0.25) continue;
    } else if (clusterScore < 0.10) {
      if (elmRandom() > 0.50) continue;
    }

    const sizeRoll = elmRandom();
    let s: number;
    if (sizeRoll < 0.50) s = 0.85 + elmRandom() * 0.35;
    else if (sizeRoll < 0.82) s = 1.20 + elmRandom() * 0.40;
    else s = 1.60 + elmRandom() * 0.50;

    const scale = new THREE.Vector3(s, s, s);
    const rotY = elmRandom() * Math.PI * 2;
    const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
    const pos = new THREE.Vector3(x, y - 0.10, z);

    const colorRoll = elmRandom();
    let tint: THREE.Vector3;
    if (colorRoll < 0.20) tint = new THREE.Vector3(1.0, 1.0, 1.0);
    else if (colorRoll < 0.38) tint = new THREE.Vector3(0.76, 0.88, 0.22);
    else if (colorRoll < 0.58) tint = new THREE.Vector3(0.88, 0.76, 0.24);
    else if (colorRoll < 0.76) tint = new THREE.Vector3(0.98, 0.76, 0.14);
    else if (colorRoll < 0.90) tint = new THREE.Vector3(1.02, 0.68, 0.08);
    else tint = new THREE.Vector3(1.08, 0.86, 0.16);

    const entry: ElmEntry = { position: pos, scale, rotation, tint };
    const dxCorridor = Math.max(0, Math.abs(x) - 12.0);
    const dzCorridor = z > 80.0 ? z - 80.0 : z < -165.0 ? -165.0 - z : 0.0;
    const distCorridor = Math.hypot(dxCorridor, dzCorridor);

    if (distCorridor < 8.0) elmNear.push(entry);
    else if (distCorridor < 50.0) elmMid.push(entry);
    else elmFar.push(entry);
  }

  const makeVegetationGroup = (entries: TransformEntry[]) => ({
    matrices: makeMatrixAttribute(entries),
    tints: makeTintAttribute(entries),
  });

  return {
    norwayNear: makeVegetationGroup(norwayNear),
    norwayMid: makeVegetationGroup(norwayMid),
    norwayFar: makeVegetationGroup(norwayFar),
    pineNear: makeVegetationGroup(pineNear),
    pineMid: makeVegetationGroup(pineMid),
    pineFar: makeVegetationGroup(pineFar),
    bushNear: makeMatrixAttribute(bushNear),
    bushMid: makeMatrixAttribute(bushMid),
    bushFar: makeMatrixAttribute(bushFar),
    grassNear: makeMatrixAttribute(grassNear),
    grassMid: makeMatrixAttribute(grassMid),
    grassFar: makeMatrixAttribute(grassFar),
    elmNear: { matrices: makeMatrixAttribute(elmNear), tints: makeTintAttribute(elmNear) },
    elmMid: { matrices: makeMatrixAttribute(elmMid), tints: makeTintAttribute(elmMid) },
    elmFar: { matrices: makeMatrixAttribute(elmFar), tints: makeTintAttribute(elmFar) },
  };
}


export default function BorovskoValleyTerrain() {
  const terrainGeometry = useMemo(() => makeValleyTerrainGeometry(), []);
  const terrainMaterial = useValleyTerrainMaterial();
  const vegetation = useMemo(() => makeValleyVegetationInstances(), []);

  useEffect(() => {
    borovskoTreeColliders.length = 0;
    registerTreeColliders(vegetation.norwayNear.matrices, 0.42);
    registerTreeColliders(vegetation.norwayMid.matrices, 0.42);
    registerTreeColliders(vegetation.pineNear.matrices, 0.42);
    registerTreeColliders(vegetation.pineMid.matrices, 0.42);
    registerTreeColliders(vegetation.elmNear.matrices, 0.30);
    registerTreeColliders(vegetation.elmMid.matrices, 0.30);
    return () => {
      borovskoTreeColliders.length = 0;
    };
  }, [vegetation]);

  return (
    <group name="borovsko-valley-landscape">
      <mesh geometry={terrainGeometry} material={terrainMaterial} receiveShadow castShadow={false} />
      <SubmergedAbutmentFoundations />
      <group name="borovsko-woodland-vegetation">
        {vegetation.norwayNear.matrices.count > 0 && (
          <FloraInstancedMesh gltfPath={SPRUCE_NORWAY_HIGH} matrices={vegetation.norwayNear.matrices} foliageTints={vegetation.norwayNear.tints} castShadow={true} receiveShadow={true} />
        )}
        {vegetation.norwayMid.matrices.count > 0 && (            <FloraInstancedMesh gltfPath={SPRUCE_NORWAY_MID} matrices={vegetation.norwayMid.matrices} foliageTints={vegetation.norwayMid.tints} castShadow={true} receiveShadow={true} />
          )}
          {vegetation.pineNear.matrices.count > 0 && (
            <FloraInstancedMesh gltfPath={SPRUCE_BLACK_HIGH} matrices={vegetation.pineNear.matrices} foliageTints={vegetation.pineNear.tints} castShadow={true} receiveShadow={true} />
          )}
          {vegetation.pineMid.matrices.count > 0 && (
            <FloraInstancedMesh gltfPath={SPRUCE_BLACK_MID} matrices={vegetation.pineMid.matrices} foliageTints={vegetation.pineMid.tints} castShadow={true} receiveShadow={true} />
        )}
        {vegetation.bushNear && vegetation.bushNear.count > 0 && (
          <FloraInstancedMesh gltfPath={BUSH_HIGH} matrices={vegetation.bushNear} castShadow={true} receiveShadow={true} />
        )}
        {vegetation.bushMid && vegetation.bushMid.count > 0 && (
          <FloraInstancedMesh gltfPath={BUSH_MID} matrices={vegetation.bushMid} castShadow={false} receiveShadow={true} />
        )}
        {vegetation.elmNear.matrices.count > 0 && (            <FloraInstancedMesh gltfPath={ELM_HIGH} matrices={vegetation.elmNear.matrices} foliageTints={vegetation.elmNear.tints} castShadow={true} receiveShadow={true} />
          )}
          {vegetation.elmMid.matrices.count > 0 && (
            <FloraInstancedMesh gltfPath={ELM_MID} matrices={vegetation.elmMid.matrices} foliageTints={vegetation.elmMid.tints} castShadow={true} receiveShadow={true} />
        )}
        <group name="borovsko-far-vegetation">
          {vegetation.norwayFar.matrices.count > 0 && (
            <FloraInstancedMesh gltfPath={SPRUCE_NORWAY_FAR} matrices={vegetation.norwayFar.matrices} foliageTints={vegetation.norwayFar.tints} castShadow={false} receiveShadow={false} />
          )}
          {vegetation.pineFar.matrices.count > 0 && (
            <FloraInstancedMesh gltfPath={SPRUCE_BLACK_FAR} matrices={vegetation.pineFar.matrices} foliageTints={vegetation.pineFar.tints} castShadow={false} receiveShadow={false} />
          )}
          {vegetation.bushFar && vegetation.bushFar.count > 0 && (
            <FloraInstancedMesh gltfPath={BUSH_FAR} matrices={vegetation.bushFar} castShadow={false} receiveShadow={false} />
          )}
          {vegetation.elmFar.matrices.count > 0 && (
            <FloraInstancedMesh gltfPath={ELM_FAR} matrices={vegetation.elmFar.matrices} foliageTints={vegetation.elmFar.tints} castShadow={false} receiveShadow={false} />
          )}
        </group>
        <group name="borovsko-grass-cover">
          {vegetation.grassNear && vegetation.grassNear.count > 0 && (
            <FloraInstancedMesh gltfPath={FUR_GRASS_HIGH} matrices={vegetation.grassNear} receiveShadow={true} castShadow={false} />
          )}
          {vegetation.grassMid && vegetation.grassMid.count > 0 && (
            <FloraInstancedMesh gltfPath={FUR_GRASS_MID} matrices={vegetation.grassMid} receiveShadow={true} castShadow={false} />
          )}
          {vegetation.grassFar && vegetation.grassFar.count > 0 && (
            <FloraInstancedMesh gltfPath={FUR_GRASS_FAR} matrices={vegetation.grassFar} receiveShadow={false} castShadow={false} />
          )}
        </group>
      </group>
    </group>
  );
}

useGLTF.preload(SPRUCE_NORWAY_HIGH);
useGLTF.preload(SPRUCE_NORWAY_MID);
useGLTF.preload(SPRUCE_NORWAY_FAR);
useGLTF.preload(SPRUCE_BLACK_HIGH);
useGLTF.preload(SPRUCE_BLACK_MID);
useGLTF.preload(SPRUCE_BLACK_FAR);
useGLTF.preload(BUSH_HIGH);
useGLTF.preload(BUSH_MID);
useGLTF.preload(BUSH_FAR);
useGLTF.preload(FUR_GRASS_HIGH);
useGLTF.preload(FUR_GRASS_MID);
useGLTF.preload(FUR_GRASS_FAR);
useGLTF.preload(ELM_HIGH);
useGLTF.preload(ELM_MID);
useGLTF.preload(ELM_FAR);
useGLTF.preload("/objects/case03/tree_elm.glb");
