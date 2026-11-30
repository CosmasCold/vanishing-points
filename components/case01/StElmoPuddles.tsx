"use client";

import { useMemo, useRef, useEffect } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  stElmoTerrainHeight,
  evalGroundGeometryDeformation,
  trailCenterlineX,
} from "./StElmoLocationTerrain";

interface PuddleDef {
  x: number;
  z: number;
  r: number;
  seed: number;
  yaw: number;
  depthPool: number;
  isRut?: boolean;
}

/**
 * Returns the exact elevation of the underlying terrain mesh surface.
 * The primary terrain mesh vertices in StElmoLocationTerrain are generated at:
 *   stElmoTerrainHeight(x, z) - 0.05 + evalGroundGeometryDeformation(x, z)
 */
function getGroundSurfaceY(x: number, z: number): number {
  return stElmoTerrainHeight(x, z) - 0.05 + evalGroundGeometryDeformation(x, z);
}

/**
 * Evaluates an organic, non-circular puddle perimeter radius with natural lobes,
 * indentations, and cart-rut elongation.
 */
function evalPuddleRadius(th: number, r: number, seed: number, isRut: boolean): number {
  // If along a wheel track, elongate significantly along the local road direction
  const stretch = isRut ? 1.0 + 0.72 * Math.cos(2.0 * th) : 1.0;

  // Multi-frequency organic lobes and shoreline variations
  const a1 = Math.sin(seed * 1.73) * 0.22;
  const a2 = Math.cos(seed * 3.19) * 0.16;
  const a3 = Math.sin(seed * 5.41) * 0.11;
  const a4 = Math.cos(seed * 7.89) * 0.07;
  const a5 = Math.sin(seed * 11.23 + th * 4.0) * 0.04;

  const harm =
    1.0 +
    a1 * Math.sin(2.0 * th + seed) +
    a2 * Math.cos(3.0 * th + seed * 1.5) +
    a3 * Math.sin(5.0 * th + seed * 2.2) +
    a4 * Math.cos(7.0 * th) +
    a5;

  return r * stretch * Math.max(0.38, harm);
}

/**
 * Generates conforming semi-transparent standing water geometry.
 * - 7 concentric rings (64 spokes) provide high-fidelity curvature.
 * - Conforms to the terrain mesh: sits strictly above the terrain surface (min clearance 2.5mm).
 * - Physical water depth calculation: where terrain rises to meet the water level,
 *   depth approaches 0 and alpha smoothly fades to 0.0.
 * - Seamlessly feathers into the terrain without hard geometric outlines or artificial apron decals.
 */
function createPuddleWaterGeometry(
  cx: number,
  cz: number,
  r: number,
  yaw: number,
  seed: number,
  depthPool = 0.014,
  isRut = false,
): THREE.BufferGeometry {
  const spokes = 64;
  const numRings = 7;
  const positions: number[] = [];
  const uvs: number[] = [];
  const normals: number[] = [];
  const alphas: number[] = [];
  const indices: number[] = [];

  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);

  // Center ground elevation & standing pool level
  const centerGroundY = getGroundSurfaceY(cx, cz);
  const centerWaterLevel = centerGroundY + depthPool;

  // Center vertex (index 0)
  positions.push(cx, centerWaterLevel, cz);
  uvs.push(0.5, 0.5);
  normals.push(0, 1, 0);
  alphas.push(1.0); // Full center pool opacity weight

  // Ring vertices
  for (let ring = 1; ring <= numRings; ring++) {
    const ringFrac = ring / numRings;
    const rimFactor = Math.pow(1.0 - ringFrac, 1.8);

    for (let s = 0; s < spokes; s++) {
      const th = (s / spokes) * Math.PI * 2;
      const rad = evalPuddleRadius(th, r, seed, isRut) * ringFrac;

      const lx = rad * Math.cos(th);
      const lz = rad * Math.sin(th);
      const wx = cx + lx * cosY - lz * sinY;
      const wz = cz + lx * sinY + lz * cosY;

      const vertexGroundY = getGroundSurfaceY(wx, wz);
      // Guarantee the puddle vertex NEVER clips beneath the terrain (2.5mm safety clearance)
      const wy = Math.max(centerWaterLevel, vertexGroundY + 0.0025);

      // Physical water depth at this point:
      // In the hollow: depth > 0
      // If terrain rises above pool level: depth = 0
      const waterDepth = Math.max(0.0, centerWaterLevel - vertexGroundY);
      const depthFactor = THREE.MathUtils.smoothstep(waterDepth, 0.0005, 0.010);
      const vertexAlpha = depthFactor * rimFactor;

      positions.push(wx, wy, wz);
      uvs.push(0.5 + 0.5 * ringFrac * Math.cos(th), 0.5 + 0.5 * ringFrac * Math.sin(th));
      normals.push(0, 1, 0);
      alphas.push(vertexAlpha);
    }
  }

  // Triangles: Center to Ring 1
  for (let s = 0; s < spokes; s++) {
    const nextS = (s + 1) % spokes;
    indices.push(0, 1 + nextS, 1 + s);
  }

  // Triangles: Ring to Ring
  for (let ring = 1; ring < numRings; ring++) {
    const rCurr = (ring - 1) * spokes + 1;
    const rNext = ring * spokes + 1;
    for (let s = 0; s < spokes; s++) {
      const nextS = (s + 1) % spokes;
      const a = rCurr + s;
      const b = rCurr + nextS;
      const c = rNext + s;
      const d = rNext + nextS;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("puddleAlpha", new THREE.Float32BufferAttribute(alphas, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates natural puddle distribution across St. Elmo:
 * 1. Dual wheel ruts along cart path (especially near arrival spawn and trailhead)
 * 2. Trail hollows, low-spots, and rain drainage basins
 * 3. Clearing pools around Keeper's House grounds
 */
function generatePuddleDefinitions(): PuddleDef[] {
  const puddles: PuddleDef[] = [];

  // 1. Primary Low-Ground Standing Pools along the Main Approach Trail
  const majorLocations: [number, number, number, number][] = [
    // Immediate Arrival & Trailhead Area (Z: -30 to -18)
    // Left & Right Cart Wheel Ruts right at arrival spawn:
    [-0.65, -28.5, 0.48, 0.014],
    [0.68, -28.0, 0.44, 0.014],
    [-0.62, -25.2, 0.52, 0.015],
    [0.65, -24.8, 0.50, 0.015],
    // Natural basin directly in front of the trailhead Victorian lamp:
    [-0.15, -22.2, 0.88, 0.016],
    [-0.72, -21.0, 0.55, 0.015],
    [0.70, -20.6, 0.52, 0.014],
    // Trail towards Keeper's House (Z: -19 to -8)
    [0.10, -17.5, 0.95, 0.016],
    [-0.68, -15.2, 0.62, 0.015],
    [0.72, -14.4, 0.60, 0.014],
    [-0.20, -11.5, 0.85, 0.015],
    [-0.70, -8.8, 0.58, 0.014],
    [0.66, -8.2, 0.56, 0.014],
    // Keeper's House yard & cart path entrance (Z: -7 to 3)
    [-1.8, -5.5, 1.05, 0.016],
    [0.2, -4.2, 0.82, 0.015],
    [1.8, -2.5, 0.95, 0.015],
    [-2.2, 1.2, 1.10, 0.016],
    [2.4, 2.8, 0.90, 0.015],

    // Downhill Forest Trail towards Jetty (Z: -32 to -138)
    [-2.4, -36.5, 1.10, 0.016],
    [1.9, -44.2, 1.20, 0.016],
    [-2.8, -52.5, 1.05, 0.015],
    [2.1, -61.4, 1.15, 0.016],
    [-2.5, -70.8, 1.00, 0.015],
    [1.8, -80.2, 1.25, 0.016],
    [-2.9, -89.6, 1.10, 0.015],
    [2.0, -99.4, 1.20, 0.016],
    [-2.4, -109.2, 1.05, 0.015],
    [1.9, -119.5, 1.15, 0.016],
    [-2.2, -128.8, 1.10, 0.015],
    [1.8, -135.2, 1.05, 0.015],

    // 2. Lighthouse Knoll & Headland Plateau Grounds (X: -12 to 28, Z: 2 to 18)
    [7.2, 8.5, 1.15, 0.016],
    [8.8, 14.2, 1.30, 0.017],
    [11.5, 4.6, 0.95, 0.015],
    [15.8, 4.2, 1.10, 0.016],
    [18.4, 8.2, 1.25, 0.016],
    [19.2, 13.8, 1.40, 0.018],
    [14.6, 16.5, 1.20, 0.017],
    [9.8, 17.8, 1.05, 0.016],
    [4.5, 12.0, 1.35, 0.016],
    [3.2, 6.8, 0.88, 0.015],
    [22.5, 11.2, 1.50, 0.018],
    [25.0, 7.5, 1.15, 0.016],
    [23.8, 15.6, 1.30, 0.017],
    [-1.5, 8.5, 1.10, 0.015],
    [-4.8, 10.2, 1.25, 0.016],
    [-8.2, 12.4, 1.40, 0.017],
    [-12.5, 11.0, 1.30, 0.016],

    // 3. Keeper's House Grounds: North Bluff Lawn, West Yard, East Yard, Front Lawn Margins
    // North bluff lawn (coastal side of house)
    [-5.2, 7.8, 1.20, 0.016],
    [-2.0, 8.5, 1.35, 0.017],
    [1.8, 7.2, 1.10, 0.015],
    [4.5, 8.8, 1.25, 0.016],
    [-0.5, 11.2, 1.45, 0.018],
    [3.5, 11.8, 1.30, 0.017],
    [-4.0, 13.5, 1.15, 0.016],
    // West yard & garden
    [-8.5, -4.5, 1.20, 0.016],
    [-10.8, -1.8, 1.40, 0.017],
    [-13.2, 1.5, 1.25, 0.016],
    [-9.5, 2.8, 1.10, 0.015],
    [-12.0, -6.2, 1.35, 0.017],
    [-15.5, -2.5, 1.50, 0.018],
    [-7.8, -7.5, 1.05, 0.015],
    // East side yard between house and maintenance track
    [8.5, -4.8, 1.15, 0.016],
    [11.2, -2.2, 1.30, 0.016],
    [13.5, 1.8, 1.20, 0.015],
    [8.2, 2.5, 1.05, 0.015],
    [10.8, -7.5, 1.25, 0.016],
    [14.2, -5.5, 1.35, 0.017],
    [16.5, -1.8, 1.40, 0.017],
    // South approach lawn margins
    [-5.8, -11.5, 1.10, 0.015],
    [-9.2, -13.8, 1.30, 0.016],
    [-3.5, -14.2, 0.95, 0.015],
    [4.8, -12.5, 1.15, 0.016],
    [8.5, -14.0, 1.25, 0.016],
    [6.2, -9.8, 1.05, 0.015],

    // 4. South Arrival Meadow & Wide Trailhead Grounds (Z: -35 to -18)
    [-4.5, -22.5, 1.20, 0.016],
    [-8.2, -25.8, 1.45, 0.018],
    [-12.5, -22.0, 1.30, 0.016],
    [-15.8, -28.5, 1.55, 0.019],
    [-6.8, -31.2, 1.25, 0.016],
    [-11.2, -34.5, 1.40, 0.018],
    [4.8, -23.2, 1.15, 0.015],
    [9.5, -26.5, 1.35, 0.017],
    [13.8, -22.8, 1.25, 0.016],
    [16.2, -29.0, 1.45, 0.018],
    [7.5, -32.0, 1.20, 0.016],
    [12.8, -35.2, 1.35, 0.017],

    // 5. Maintenance Shed Yard & Equipment Approach Grounds
    [21.5, -26.8, 1.15, 0.016],
    [23.8, -24.2, 1.30, 0.017],
    [22.2, -31.5, 1.05, 0.015],
    [20.5, -36.8, 1.25, 0.016],
    [24.2, -38.5, 1.35, 0.017],
    [27.4, -33.2, 1.25, 0.016],
    [28.5, -38.0, 1.20, 0.016],
    [30.2, -29.8, 1.00, 0.015],
    [32.8, -34.5, 1.20, 0.016],
    [33.5, -38.8, 1.30, 0.017],
    [36.2, -31.5, 1.45, 0.018],
    [37.5, -26.8, 1.25, 0.016],
    [34.8, -22.5, 1.10, 0.015],
    [29.5, -21.8, 1.15, 0.015],
    [26.2, -20.5, 1.05, 0.015],

    // 6. Natural Forest Hollows & Deep Clearings Flanking the Main Route (Z: -138 to -35)
    [-6.5, -39.2, 1.30, 0.017],
    [6.8, -41.5, 1.25, 0.016],
    [-8.2, -48.5, 1.40, 0.018],
    [7.5, -50.2, 1.20, 0.016],
    [-7.8, -58.2, 1.35, 0.017],
    [8.4, -63.5, 1.45, 0.018],
    [-9.2, -67.8, 1.30, 0.017],
    [7.2, -73.2, 1.25, 0.016],
    [-8.5, -78.4, 1.40, 0.018],
    [8.8, -84.2, 1.35, 0.017],
    [-7.4, -92.5, 1.20, 0.016],
    [9.2, -96.8, 1.40, 0.018],
    [-8.8, -104.2, 1.30, 0.017],
    [7.6, -112.5, 1.25, 0.016],
    [-9.5, -116.8, 1.35, 0.017],
    [8.2, -124.2, 1.30, 0.016],
    [-7.2, -132.5, 1.20, 0.016],
    [7.8, -136.0, 1.25, 0.016],

    // 7. Coastal Bedrock Shelf & Overlook Depressions (X: -36 to 45, Z: 12 to 15)
    [-18.5, 14.2, 1.45, 0.018],
    [-24.2, 13.5, 1.60, 0.019],
    [-30.5, 12.8, 1.35, 0.017],
    [-36.2, 14.5, 1.50, 0.018],
    [28.5, 14.2, 1.40, 0.017],
    [33.8, 13.5, 1.55, 0.018],
    [39.2, 12.8, 1.45, 0.018],
    [44.5, 14.0, 1.60, 0.019],
  ];

  majorLocations.forEach(([x, z, r, depthPool], idx) => {
    puddles.push({
      x,
      z,
      r,
      seed: 512.4 + idx * 71.3,
      yaw: idx * 1.37,
      depthPool,
      isRut: r < 0.70,
    });
  });

  // 2. Dual Wheel Ruts Along Entire Length of Cart Trail
  let rutSeed = 0x8b42c;
  const rutRand = () => {
    rutSeed = (Math.imul(rutSeed, 1664525) + 1013904223) >>> 0;
    return rutSeed / 4294967296;
  };

  for (let z = -138; z <= 2; z += 3.8) {
    const cx = trailCenterlineX(z);
    const nextCx = trailCenterlineX(Math.min(2, z + 2.0));
    const yaw = Math.atan2(nextCx - cx, 2.0);

    const leftRutX = cx - 0.65 + (rutRand() - 0.5) * 0.12;
    const rightRutX = cx + 0.65 + (rutRand() - 0.5) * 0.12;

    // Left rut puddle
    puddles.push({
      x: leftRutX,
      z: z + (rutRand() - 0.5) * 0.35,
      r: 0.32 + rutRand() * 0.18,
      seed: 1100 + z * 11.3,
      yaw,
      depthPool: 0.013 + rutRand() * 0.003,
      isRut: true,
    });

    // Right rut puddle
    puddles.push({
      x: rightRutX,
      z: z + (rutRand() - 0.5) * 0.35,
      r: 0.32 + rutRand() * 0.18,
      seed: 2100 + z * 13.7,
      yaw,
      depthPool: 0.013 + rutRand() * 0.003,
      isRut: true,
    });
  }

  // Remove overlapping water discs to prevent Z-fighting seams
  const kept: PuddleDef[] = [];
  for (const candidate of puddles) {
    const overlapsExisting = kept.some((existing) => {
      const dx = candidate.x - existing.x;
      const dz = candidate.z - existing.z;
      const distance = Math.hypot(dx, dz);
      return distance < (candidate.r + existing.r) * 0.78;
    });
    if (!overlapsExisting) kept.push(candidate);
  }

  return kept;
}

export default function StElmoPuddles() {
  const puddleUniformsRef = useRef<{
    uTime: { value: number };
  }>({
    uTime: { value: 0 },
  });

  useFrame((state) => {
    puddleUniformsRef.current.uTime.value = state.clock.getElapsedTime();
  });

  const regionalGeometries = useMemo(() => {
    const defs = generatePuddleDefinitions();
    const southGeos: THREE.BufferGeometry[] = [];
    const midGeos: THREE.BufferGeometry[] = [];
    const northGeos: THREE.BufferGeometry[] = [];

    for (const p of defs) {
      const geo = createPuddleWaterGeometry(p.x, p.z, p.r, p.yaw, p.seed, p.depthPool, p.isRut);
      if (p.z < -50) {
        southGeos.push(geo);
      } else if (p.z < -10) {
        midGeos.push(geo);
      } else {
        northGeos.push(geo);
      }
    }

    const buildMerged = (geos: THREE.BufferGeometry[]) => {
      if (geos.length === 0) return null;
      const merged = mergeGeometries(geos, false);
      geos.forEach((g) => g.dispose());
      merged.computeBoundingSphere();
      merged.computeBoundingBox();
      return merged;
    };

    return {
      south: buildMerged(southGeos),
      mid: buildMerged(midGeos),
      north: buildMerged(northGeos),
    };
  }, []);

  useEffect(() => {
    return () => {
      regionalGeometries.south?.dispose();
      regionalGeometries.mid?.dispose();
      regionalGeometries.north?.dispose();
    };
  }, [regionalGeometries]);

  // Photorealistic Liquid Water Material with Dynamic Rain Ripples and Flashlight Specular Shine
  const waterMaterial = useMemo(() => {
    const mat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0x181e22),  // Dark cool peat water; terrain remains visible through alpha
      roughness: 0.14,                   // Natural standing water with restrained, physically sensible highlights
      metalness: 0.0,
      clearcoat: 0.45,
      clearcoatRoughness: 0.12,
      ior: 1.333,                        // Physical IOR of liquid water
      reflectivity: 0.5,
      envMapIntensity: 0.2,              // Restrained ambient/IBL response; avoids glowing in unlit shadows
      transparent: true,
      premultipliedAlpha: false,         // Shader outputs straight alpha for NormalBlending
      depthWrite: false,                 // Eliminates all depth conflicts with underlying terrain
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    mat.userData.isPuddle = true;
    mat.userData.stElmoPuddleWater = true;

    mat.customProgramCacheKey = () => "st-elmo-puddles-v25-natural-lighting";

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = puddleUniformsRef.current.uTime;

      shader.vertexShader = `
        attribute float puddleAlpha;
        varying float vPuddleAlpha;
        varying vec3 vPuddleWorldPos;
        ${shader.vertexShader}
      `.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         vPuddleWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
         vPuddleAlpha = puddleAlpha;`,
      );

      shader.fragmentShader = `
        uniform float uTime;
        varying vec3 vPuddleWorldPos;
        varying float vPuddleAlpha;
        ${shader.fragmentShader}
      `.replace(
        "#include <normal_fragment_begin>",
        `#include <normal_fragment_begin>

         // 1. Concentric expanding rain impact ripples in world space
         vec2 p = vPuddleWorldPos.xz;
         vec2 cell = floor(p / 0.85);
         vec2 rippleSlope = vec2(0.0);

         for (int dx = -1; dx <= 1; dx++) {
           for (int dz = -1; dz <= 1; dz++) {
             vec2 c = cell + vec2(float(dx), float(dz));
             float h1 = fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453);
             float h2 = fract(sin(dot(c, vec2(269.5, 183.3))) * 24634.6345);
             float h3 = fract(sin(dot(c, vec2(419.2, 371.9))) * 15731.7431);

             vec2 impactPos = (c + vec2(0.15 + 0.70 * h1, 0.15 + 0.70 * h2)) * 0.85;
             float dist = length(p - impactPos);

             // Raindrop impact cycle (period ~1.2s - 1.8s)
             float cycle = fract(uTime * (0.65 + h3 * 0.25) + h1 * 0.83 + h2 * 0.37);
             float waveRadius = cycle * (0.35 + h3 * 0.12);
             float delta = dist - waveRadius;

             // Crisp concentric rings (2 to 3 sharp circular waves per drop)
             float waveWidth = 0.024 + cycle * 0.016;
             float envelope = exp(-pow(delta / waveWidth, 2.0));
             float decay = pow(1.0 - cycle, 1.5);
             float waveVal = envelope * decay * sin(delta * 150.0);

             // Surface normal perturbation slope (calibrated so wave crests glint without destroying flat mirror body)
             float slopeVal = waveVal * (-2.0 * delta / (waveWidth * waveWidth));
             vec2 dir = dist > 0.001 ? (p - impactPos) / dist : vec2(0.0);
             rippleSlope += dir * slopeVal * 0.045;
           }
         }

         // 2. High-frequency micro-capillary wind ripples
         vec2 windSlope = vec2(
           18.0 * cos(dot(p, vec2(18.0, 10.0)) - uTime * 3.4) - 12.0 * sin(dot(p, vec2(-10.0, 18.0)) + uTime * 2.8),
           12.0 * cos(dot(p, vec2(18.0, 10.0)) - uTime * 3.4) + 20.0 * sin(dot(p, vec2(-10.0, 18.0)) + uTime * 2.8)
         ) * 0.0007 + vec2(26.0, -20.0) * cos(dot(p, vec2(26.0, -20.0)) - uTime * 4.2) * 0.0005;

         rippleSlope += windSlope;
         rippleSlope = clamp(rippleSlope, vec2(-0.16), vec2(0.16));

         // Transform world-space perturbation into view space normal
         vec3 rippleTangentView = mat3(viewMatrix) * vec3(rippleSlope.x, 0.0, rippleSlope.y);
         normal = normalize(normal + rippleTangentView);`
      );

      // Water diffuse is transparent peaty tone
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
         diffuseColor.rgb = vec3(0.04, 0.05, 0.06);`
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `#include <opaque_fragment>
         // Physical Schlick Fresnel reflectance for liquid water (F0 = 0.02)
         float NdotV = clamp(dot(normal, geometryViewDir), 0.001, 1.0);
         float fresnel = 0.02 + 0.98 * pow(1.0 - NdotV, 5.0);

         // Water layer absorption opacity:
         // 0.14 at normal incidence (lets underlying terrain mud/grass show through with wet saturation)
         // up to 0.42 at grazing angles, reflecting actual illuminated scene lights
         float waterAlpha = vPuddleAlpha * mix(0.14, 0.42, fresnel);

         // Straight-alpha output: NormalBlending applies waterAlpha once,
         // allowing the underlying ground to remain clearly visible and wet.
         // Final illumination strictly responds to actual scene lighting (flashlight, lanterns, direct lights)
         // without artificial emissive sky bounce or faked retro-reflections in pitch blackness.
         vec3 finalColor = outgoingLight;
         gl_FragColor = vec4(finalColor, clamp(waterAlpha, 0.0, 0.70));`,
      );
    };

    mat.needsUpdate = true;
    return mat;
  }, []);

  return (
    <group name="st-elmo-puddles-system">
      {regionalGeometries.south && (
        <mesh
          name="st-elmo-puddle-water-south"
          userData={{ isPuddle: true, stElmoPuddleWater: true }}
          geometry={regionalGeometries.south}
          material={waterMaterial}
          renderOrder={2}
          receiveShadow
        />
      )}
      {regionalGeometries.mid && (
        <mesh
          name="st-elmo-puddle-water-mid"
          userData={{ isPuddle: true, stElmoPuddleWater: true }}
          geometry={regionalGeometries.mid}
          material={waterMaterial}
          renderOrder={2}
          receiveShadow
        />
      )}
      {regionalGeometries.north && (
        <mesh
          name="st-elmo-puddle-water-north"
          userData={{ isPuddle: true, stElmoPuddleWater: true }}
          geometry={regionalGeometries.north}
          material={waterMaterial}
          renderOrder={2}
          receiveShadow
        />
      )}
    </group>
  );
}