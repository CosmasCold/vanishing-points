"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  stElmoTerrainHeight,
  evalGroundGeometryDeformation,
} from "./StElmoLocationTerrain";

interface PuddleDef {
  x: number;
  z: number;
  r: number;
  seed: number;
  yaw: number;
  depthOffset: number;
  apronWidth: number;
  isDampArea?: boolean;
}

/**
 * Creates an irregular, organic, HORIZONTAL water surface geometry.
 * All vertices strictly share the same world Y (Y = waterLevel) so
 * the puddle is level in world space and never tilted with terrain.
 */
function createPuddleWaterGeometry(
  cx: number,
  cz: number,
  r: number,
  yaw: number,
  seed: number,
  depthOffset: number,
): THREE.BufferGeometry {
  const spokes = 28;
  const positions: number[] = [];
  const uvs: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  const waterY = stElmoTerrainHeight(cx, cz) + depthOffset + evalGroundGeometryDeformation(cx, cz);

  // Center vertex
  positions.push(cx, waterY, cz);
  uvs.push(0.5, 0.5);
  normals.push(0, 1, 0);

  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);

  const a1 = Math.sin(seed * 1.73) * 0.26;
  const a2 = Math.cos(seed * 3.19) * 0.18;
  const a3 = Math.sin(seed * 5.41) * 0.12;

  // Inner ring (fraction 0.5) to give smoother specular highlight response
  for (let s = 0; s < spokes; s++) {
    const th = (s / spokes) * Math.PI * 2;
    const harm = 1.0 + a1 * Math.sin(2 * th + seed) + a2 * Math.cos(3 * th + seed * 1.5) + a3 * Math.sin(5 * th + seed * 2.2);
    const rad = 0.5 * r * Math.max(0.4, harm);
    const lx = rad * Math.cos(th);
    const lz = rad * Math.sin(th);
    const wx = cx + lx * cosY - lz * sinY;
    const wz = cz + lx * sinY + lz * cosY;

    positions.push(wx, waterY, wz);
    uvs.push(0.5 + 0.5 * Math.cos(th), 0.5 + 0.5 * Math.sin(th));
    normals.push(0, 1, 0);
  }

  // Outer perimeter ring
  for (let s = 0; s < spokes; s++) {
    const th = (s / spokes) * Math.PI * 2;
    const harm = 1.0 + a1 * Math.sin(2 * th + seed) + a2 * Math.cos(3 * th + seed * 1.5) + a3 * Math.sin(5 * th + seed * 2.2);
    const rad = r * Math.max(0.4, harm);
    const lx = rad * Math.cos(th);
    const lz = rad * Math.sin(th);
    const wx = cx + lx * cosY - lz * sinY;
    const wz = cz + lx * sinY + lz * cosY;

    positions.push(wx, waterY, wz);
    uvs.push(0.5 + Math.cos(th), 0.5 + Math.sin(th));
    normals.push(0, 1, 0);
  }

  // Center fan to inner ring
  for (let s = 0; s < spokes; s++) {
    const nextS = (s + 1) % spokes;
    indices.push(0, 1 + s, 1 + nextS);
  }

  // Inner ring to outer ring
  const innerOffset = 1;
  const outerOffset = 1 + spokes;
  for (let s = 0; s < spokes; s++) {
    const nextS = (s + 1) % spokes;
    const a = innerOffset + s;
    const b = innerOffset + nextS;
    const c = outerOffset + s;
    const d = outerOffset + nextS;
    indices.push(a, c, b);
    indices.push(b, c, d);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  return geo;
}

/**
 * Creates a conforming wet-ground transition skirt around a puddle.
 * Darkens the surrounding soil by 0.5-1.5 meters and fades naturally
 * into the surrounding forest floor.
 */
function createPuddleApronGeometry(
  cx: number,
  cz: number,
  r: number,
  yaw: number,
  seed: number,
  apronWidth: number,
): THREE.BufferGeometry {
  const spokes = 28;
  const rings = 3; // 0 = inner water edge, 1 = mid wet, 2 = outer fade
  const positions: number[] = [];
  const uvs: number[] = [];
  const alphas: number[] = [];
  const indices: number[] = [];

  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);

  const a1 = Math.sin(seed * 1.73) * 0.26;
  const a2 = Math.cos(seed * 3.19) * 0.18;
  const a3 = Math.sin(seed * 5.41) * 0.12;

  for (let ring = 0; ring <= rings; ring++) {
    const f = ring / rings;
    const extraR = f * apronWidth;
    const ringAlpha = f === 0 ? 0.75 : f === 0.5 ? 0.40 : 0.0;

    for (let s = 0; s < spokes; s++) {
      const th = (s / spokes) * Math.PI * 2;
      const harm = 1.0 + a1 * Math.sin(2 * th + seed) + a2 * Math.cos(3 * th + seed * 1.5) + a3 * Math.sin(5 * th + seed * 2.2);
      const rad = r * Math.max(0.4, harm) + extraR;
      const lx = rad * Math.cos(th);
      const lz = rad * Math.sin(th);
      const wx = cx + lx * cosY - lz * sinY;
      const wz = cz + lx * sinY + lz * cosY;
      const wy = stElmoTerrainHeight(wx, wz) + 0.012 + evalGroundGeometryDeformation(wx, wz);

      positions.push(wx, wy, wz);
      uvs.push(wx * 0.25, wz * 0.25);
      alphas.push(ringAlpha);
    }
  }

  for (let ring = 0; ring < rings; ring++) {
    const rCurr = ring * spokes;
    const rNext = (ring + 1) * spokes;
    for (let s = 0; s < spokes; s++) {
      const nextS = (s + 1) % spokes;
      const a = rCurr + s;
      const b = rCurr + nextS;
      const c = rNext + s;
      const d = rNext + nextS;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute("alpha", new THREE.Float32BufferAttribute(alphas, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates:
 * - 7 Large puddles (r = 1.6m - 2.5m, diameter 3.2m - 5.0m)
 * - 15 Medium puddles (r = 0.8m - 1.4m, diameter 1.6m - 2.8m)
 * - 10 Tiny puddles (r = 0.35m - 0.65m, diameter 0.7m - 1.3m)
 * - 6 Subtle damp areas (wet sheen in shallow depressions)
 * Total: 32 puddles + 6 damp areas.
 */
function generatePuddleDefinitions(): PuddleDef[] {
  const puddles: PuddleDef[] = [];

  // =========================================================================
  // 1. LARGE PUDDLES (7 total: 5-8 requested)
  // Positioned along trail margins and within major muddy depressions
  // where flashlight catches prominent reflections.
  // =========================================================================
  const largeLocations: [number, number, number, number][] = [
    // Near arrival trailhead verge (flashlight beam directly strikes this on arrival)
    [-1.6, -128, 2.1, 1.2],
    // Widened trail margin at bend z = -105 (collapsed cart clearing vicinity)
    [2.4, -104, 2.3, 1.4],
    // Low depression off trail margin at z = -84 (overgrown fork)
    [-3.2, -83, 2.0, 1.3],
    // Natural depression in deep woods z = -65
    [2.8, -63, 2.4, 1.5],
    // Old service trace wet depression z = -45
    [-2.2, -45, 1.9, 1.2],
    // Inside major mud/leaf patch near west hill foot
    [-34, -76, 2.2, 1.4],
    // Inside major mud/leaf patch near east hill foot
    [32, -68, 2.1, 1.3],
  ];

  largeLocations.forEach(([x, z, r, apronWidth], idx) => {
    puddles.push({
      x,
      z,
      r,
      seed: 512.4 + idx * 71.3,
      yaw: idx * 1.2,
      depthOffset: 0.016,
      apronWidth,
    });
  });

  // =========================================================================
  // 2. MEDIUM PUDDLES (15 total: 12-18 requested)
  // Along trail margins, near deadwood, boulders, and hollows
  // =========================================================================
  const mediumLocations: [number, number, number][] = [
    // Trail margins
    [1.8, -136, 1.1],
    [-2.2, -118, 1.2],
    [2.5, -94, 1.3],
    [-2.6, -72, 1.2],
    [2.1, -54, 1.1],
    [-2.5, -34, 1.3],
    [1.9, -21, 1.0],
    // Near deadwood trunks & snags
    [-18, -110, 1.2],
    [16, -102, 1.1],
    [-24, -88, 1.3],
    [22, -80, 1.2],
    [-14, -62, 1.0],
    [15, -48, 1.1],
    // In boulder hollows & hill transitions
    [-42, -52, 1.3],
    [40, -42, 1.2],
  ];

  mediumLocations.forEach(([x, z, r], idx) => {
    puddles.push({
      x,
      z,
      r,
      seed: 681.9 + idx * 49.7,
      yaw: idx * 0.85,
      depthOffset: 0.012,
      apronWidth: 0.85,
    });
  });

  // =========================================================================
  // 3. TINY PUDDLES (10 total: 8-12 requested)
  // Small puddles in vehicle ruts, deadwood bases, and rock crevices
  // =========================================================
  const tinyLocations: [number, number, number][] = [
    [0.75, -52, 0.45],  // in cart rut trace
    [-0.75, -51, 0.48], // in cart rut trace
    [-1.2, -122, 0.55],
    [1.4, -112, 0.52],
    [-1.6, -91, 0.60],
    [1.5, -78, 0.50],
    [-1.8, -66, 0.58],
    [-28, -96, 0.62],
    [26, -92, 0.55],
    [-38, -64, 0.58],
  ];

  tinyLocations.forEach(([x, z, r], idx) => {
    puddles.push({
      x,
      z,
      r,
      seed: 833.2 + idx * 37.1,
      yaw: idx * 1.4,
      depthOffset: 0.008,
      apronWidth: 0.55,
    });
  });

  // =========================================================================
  // 4. SUBTLE DAMP / WET AREAS (6 total)
  // Very low profile wet soil sheen with zero deep standing water
  // =========================================================================
  const dampLocations: [number, number, number][] = [
    [-6, -115, 1.8],
    [7, -98, 2.0],
    [-8, -75, 2.2],
    [8, -58, 1.9],
    [-48, -72, 2.5],
    [46, -64, 2.4],
  ];

  dampLocations.forEach(([x, z, r], idx) => {
    puddles.push({
      x,
      z,
      r,
      seed: 941.6 + idx * 53.2,
      yaw: idx * 0.9,
      depthOffset: 0.005,
      apronWidth: 1.2,
      isDampArea: true,
    });
  });

  return puddles;
}

export default function StElmoPuddles() {
  const { waterGeometry, apronGeometry } = useMemo(() => {
    const defs = generatePuddleDefinitions();
    const waterGeos: THREE.BufferGeometry[] = [];
    const apronGeos: THREE.BufferGeometry[] = [];

    for (const p of defs) {
      // Water disc only for actual puddles (not pure damp areas)
      if (!p.isDampArea) {
        waterGeos.push(createPuddleWaterGeometry(p.x, p.z, p.r, p.yaw, p.seed, p.depthOffset));
      }
      // Wet soil transition apron around all puddles & damp areas
      apronGeos.push(createPuddleApronGeometry(p.x, p.z, p.r, p.yaw, p.seed, p.apronWidth));
    }

    const waterMerged = mergeGeometries(waterGeos, false);
    const apronMerged = mergeGeometries(apronGeos, false);

    waterGeos.forEach((g) => g.dispose());
    apronGeos.forEach((g) => g.dispose());

    return { waterGeometry: waterMerged, apronGeometry: apronMerged };
  }, []);

  // Water Material: very dark natural wet earth/water, highly reflective, roughness ~0.08
  const waterMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#0c0b09"), // very dark natural wet earth, no blue tint
      roughness: 0.08,                   // highly reflective, in 0.05-0.15 range
      metalness: 0.0,                    // pure dielectric liquid
      transparent: true,
      opacity: 0.88,
      depthWrite: true,
    });

    // Organic micro-wave perturbation in shader so reflections avoid synthetic mirror-flatness
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = `
        varying vec3 vPuddleWorldPos;
        ${shader.vertexShader}
      `.replace(
        "#include <worldpos_vertex>",
        `#include <worldpos_vertex>
         vPuddleWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );

      shader.fragmentShader = `
        varying vec3 vPuddleWorldPos;
        ${shader.fragmentShader}
      `.replace(
        "#include <normal_fragment_begin>",
        `#include <normal_fragment_begin>
         // Subtle organic wave perturbation
         float wx1 = sin(vPuddleWorldPos.x * 5.2 + vPuddleWorldPos.z * 3.8);
         float wz1 = cos(vPuddleWorldPos.z * 4.9 + vPuddleWorldPos.x * 3.4);
         normal = normalize(normal + vec3(wx1 * 0.025, 0.0, wz1 * 0.025));`,
      );

    };

    return mat;
  }, []);

  // Wet Ground Apron Material: dark damp soil, roughness ~0.32, smooth outward opacity fade
  const apronMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#161410"), // dark soaked mud/soil
      roughness: 0.32,                   // damp, low roughness sheen
      metalness: 0.0,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = `
        attribute float alpha;
        varying float vApronAlpha;
        ${shader.vertexShader}
      `.replace(
        "#include <uv_vertex>",
        `#include <uv_vertex>
         vApronAlpha = alpha;`,
      );

      shader.fragmentShader = `
        varying float vApronAlpha;
        ${shader.fragmentShader}
      `.replace(
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
         gl_FragColor.a *= vApronAlpha;`,
      );
    };

    return mat;
  }, []);

  return (
    <group name="st-elmo-puddles-system">
      {/* Wet soil transition margin */}
      <mesh
        geometry={apronGeometry}
        material={apronMaterial}
        receiveShadow
      />
      {/* Horizontal reflective water surfaces */}
      <mesh
        geometry={waterGeometry}
        material={waterMaterial}
        receiveShadow
      />
    </group>
  );
}
