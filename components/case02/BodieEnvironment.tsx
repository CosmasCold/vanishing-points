"use client";
import { COHERENT_WIND_GLSL } from "@/lib/cinematics/windField";

import React, { useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { useFrame, useLoader } from "@react-three/fiber";
import { applyWorldSpaceSurfaceCoupler } from "@/components/shared/WorldSpaceSurfaceCoupler";

export function useBodieMaterials() {
  return useMemo(() => {
    const weatheredWood = new THREE.MeshStandardMaterial({ color: 0x7a7266, roughness: 0.88, metalness: 0.05 });
    const structuralWood = new THREE.MeshStandardMaterial({ color: 0x4f4940, roughness: 0.92, metalness: 0.08 });
    const sidingWood = new THREE.MeshStandardMaterial({ color: 0x8a7f70, roughness: 0.85, metalness: 0.04 });
    const dechambeauBrick = new THREE.MeshStandardMaterial({ color: 0x765046, roughness: 0.96, metalness: 0.0 });
    const dechambeauBrickTrim = new THREE.MeshStandardMaterial({ color: 0x573b35, roughness: 0.98, metalness: 0.0 });
    const rustedIron = new THREE.MeshStandardMaterial({ color: 0x7a4e32, roughness: 0.82, metalness: 0.34 });
    const millSiding = new THREE.MeshStandardMaterial({ color: 0x68716e, roughness: 0.92, metalness: 0.12 });
    const millRoof = new THREE.MeshStandardMaterial({ color: 0x707a77, roughness: 0.72, metalness: 0.38 });
    const desertSoil = new THREE.MeshStandardMaterial({ color: 0x9e8a71, roughness: 0.98, metalness: 0.0 });
    const terrainSurface = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 1.0, metalness: 0.0 });
    const tailings = new THREE.MeshStandardMaterial({ color: 0xc4b9a1, roughness: 1.0, metalness: 0.0 });
    const mineRock = new THREE.MeshStandardMaterial({ color: 0x817d70, roughness: 0.96, metalness: 0.0 });
    const slateMaterial = new THREE.MeshStandardMaterial({ color: 0x2d332e, roughness: 0.65, metalness: 0.1 });
    const castIron = new THREE.MeshStandardMaterial({ color: 0x242424, roughness: 0.72, metalness: 0.6 });
    const dustyGlass = new THREE.MeshStandardMaterial({ color: 0xc8d5d8, roughness: 0.35, metalness: 0.1, transparent: true, opacity: 0.55 });
    const fadedPaint = new THREE.MeshStandardMaterial({ color: 0xd2cbbd, roughness: 0.82, metalness: 0.05 });
    const sagebrush = new THREE.MeshStandardMaterial({ color: 0x89866f, roughness: 0.9, metalness: 0.0 });
    const sodomLakeWater = new THREE.MeshStandardMaterial({ color: 0x3d4a4d, roughness: 0.15, metalness: 0.8, transparent: true, opacity: 0.85 });

    // Roads use polygonOffset to hug the terrain seamlessly without z-fighting
    const roadSurface = new THREE.MeshStandardMaterial({ 
      color: 0x88765f, roughness: 1.0, metalness: 0.0, 
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 
    });
    const trailSurface = new THREE.MeshStandardMaterial({ 
      color: 0x796e5e, roughness: 1.0, metalness: 0.0,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 
    });

    // Apply world-space surface coupler for Bodie (alkali dust, ground skirt, specular occlusion)
    const bodieCouplerOpts = {
      macroScale1: 0.08,
      macroScale2: 0.35,
      macroAlbedoVar: 0.06,
      macroRoughnessVar: 0.05,
      groundSkirtHeight: 0.45,
      groundSkirtColor: "#7a6f5d",
      groundSkirtRoughness: 0.88,
      upwardDepositColor: "#7a6f5d",
      upwardDepositRoughness: 0.86,
      groundBounceColor: "#1c1813",
      enableGrazingOcclusion: 1.0,
    };
    [weatheredWood, structuralWood, sidingWood, rustedIron, dechambeauBrick, dechambeauBrickTrim, millSiding, millRoof, desertSoil, mineRock, slateMaterial, castIron, fadedPaint].forEach((m) => {
      try { applyWorldSpaceSurfaceCoupler(m, bodieCouplerOpts); } catch {}
    });

    return {
      weatheredWood, structuralWood, sidingWood, rustedIron, dechambeauBrick,
      dechambeauBrickTrim, millSiding, millRoof, desertSoil, roadSurface, trailSurface,
      terrainSurface, tailings, mineRock, slateMaterial, castIron, dustyGlass, fadedPaint, sagebrush, sodomLakeWater
    };
  }, []);
}

const gaussian = (value: number, center: number, width: number) => Math.exp(-Math.pow((value - center) / width, 2));
const smoothstep = (a: number, b: number, x: number) => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// One coherent scale factor is applied to complete structures, not just their walls.
// The terrain pads and collision bounds use the same factor so enlarged buildings stay grounded.
export const BODIE_BUILDING_SCALE = 1.5;
const BODIE_BUILDING_PAD_APRON = 1.8;
const BODIE_BUILDING_PAD_BLEND = 3.5;

interface BodieFoundationPad {
  x: number;
  z: number;
  halfWidth: number;
  halfDepth: number;
  yaw: number;
  cosYaw: number;
  sinYaw: number;
  boundsHalfX: number;
  boundsHalfZ: number;
  baseY: number;
}

const BODIE_FOUNDATION_PADS: BodieFoundationPad[] = [];

function tailingsHeight(x: number, z: number): number {
  // The pale tailings fans sit beyond the eastern edge of town, around the mill and old ponds.
  const fanA = 5.5 * gaussian(x, 218 + Math.sin(z * 0.035) * 4.0, 27.0) * gaussian(z, -78, 34.0);
  const fanB = 7.0 * gaussian(x, 242 + Math.sin(z * 0.025) * 6.0, 31.0) * gaussian(z, -118, 39.0);
  return fanA + fanB;
}

function terrainHash(ix: number, iz: number): number {
  const value = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return value - Math.floor(value);
}

function terrainValueNoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  let fx = x - ix;
  let fz = z - iz;
  fx = fx * fx * (3 - 2 * fx);
  fz = fz * fz * (3 - 2 * fz);

  const a = terrainHash(ix, iz);
  const b = terrainHash(ix + 1, iz);
  const c = terrainHash(ix, iz + 1);
  const d = terrainHash(ix + 1, iz + 1);
  const top = THREE.MathUtils.lerp(a, b, fx);
  const bottom = THREE.MathUtils.lerp(c, d, fx);
  return THREE.MathUtils.lerp(top, bottom, fz);
}

function getNaturalBodieGroundHeight(x: number, z: number): number {
  // Base rolling noise.
  let y = (terrainValueNoise(x * 0.04, z * 0.04) - 0.5) * 1.5;

  // Hills flank the mapped town; the mill and tailings remain on the eastern rise.
  y += 27.0 * gaussian(x, 318, 105) * gaussian(z, -42, 155); // East bluff above the mill
  y += 18.0 * gaussian(x, -245, 125) * gaussian(z, -34, 165); // West hills
  y += 13.0 * gaussian(x, 20, 175) * gaussian(z, 255, 125);   // South rise beyond the town
  y -= 4.0 * gaussian(x, -120, 60) * gaussian(z, -160, 60);   // Sodom Lake basin

  // Preserve the broad, irregular town plateau from the reference map.
  const townMaskX = 1.0 - smoothstep(145, 225, Math.abs(x));
  const townMaskZ = 1.0 - smoothstep(126, 190, Math.abs(z - 15));
  const townMask = townMaskX * townMaskZ;
  y = THREE.MathUtils.lerp(y, 0, townMask);

  // Pale mining tailings remain on the eastern slopes, masked out of town.
  y += tailingsHeight(x, z) * (1.0 - townMask);
  return y;
}

function makeBodieFoundationPad(
  x: number, z: number, width: number, depth: number, yaw: number,
): BodieFoundationPad {
  const halfWidth = width * BODIE_BUILDING_SCALE * 0.5 + BODIE_BUILDING_PAD_APRON;
  const halfDepth = depth * BODIE_BUILDING_SCALE * 0.5 + BODIE_BUILDING_PAD_APRON;
  const cosYaw = Math.cos(yaw);
  const sinYaw = Math.sin(yaw);
  return {
    x,
    z,
    halfWidth,
    halfDepth,
    yaw,
    cosYaw,
    sinYaw,
    // Precomputed world-aligned bounds avoid trigonometry for distant terrain samples.
    boundsHalfX: Math.abs(cosYaw) * halfWidth + Math.abs(sinYaw) * halfDepth,
    boundsHalfZ: Math.abs(sinYaw) * halfWidth + Math.abs(cosYaw) * halfDepth,
    // The building and the terrain pad share this exact center elevation.
    baseY: getNaturalBodieGroundHeight(x, z),
  };
}

export function getBodieGroundHeight(x: number, z: number): number {
  const naturalY = getNaturalBodieGroundHeight(x, z);
  let bestScore = 0;
  let chosenBaseY = naturalY;

  for (const pad of BODIE_FOUNDATION_PADS) {
    const dx = x - pad.x;
    const dz = z - pad.z;
    if (
      Math.abs(dx) > pad.boundsHalfX + BODIE_BUILDING_PAD_BLEND ||
      Math.abs(dz) > pad.boundsHalfZ + BODIE_BUILDING_PAD_BLEND
    ) continue;
    const localX = dx * pad.cosYaw - dz * pad.sinYaw;
    const localZ = dx * pad.sinYaw + dz * pad.cosYaw;
    const absX = Math.abs(localX);
    const absZ = Math.abs(localZ);
    const outsideDistance = Math.max(absX - pad.halfWidth, absZ - pad.halfDepth);

    let score = 0;
    if (outsideDistance <= 0) {
      // Inside overlapping pads, prefer the pad whose footprint contains this point
      // more deeply. This prevents nearby houses from pulling each other's center heights.
      const normalizedEdge = Math.max(absX / pad.halfWidth, absZ / pad.halfDepth);
      score = 1.001 + (1 - normalizedEdge) * 0.001;
    } else if (outsideDistance < BODIE_BUILDING_PAD_BLEND) {
      score = 1 - smoothstep(0, BODIE_BUILDING_PAD_BLEND, outsideDistance);
    }

    if (score > bestScore) {
      bestScore = score;
      chosenBaseY = pad.baseY;
    }
  }

  // Flatten the ground beneath the complete footprint, then blend smoothly back into
  // the surrounding slope. This avoids floating corners without leaving hard terrain steps.
  return THREE.MathUtils.lerp(naturalY, chosenBaseY, THREE.MathUtils.clamp(bestScore, 0, 1));
}

function groundColorAt(x: number, z: number, y: number): THREE.Color {
  // Multi-scale deterministic variation breaks up the broad, repeated texture tiles.
  const broad = terrainValueNoise(x * 0.021 + 17.3, z * 0.021 - 8.1) - 0.5;
  const medium = terrainValueNoise(x * 0.083 - 4.7, z * 0.083 + 21.2) - 0.5;
  const fine = terrainValueNoise(x * 0.31 + 3.9, z * 0.31 - 12.6) - 0.5;
  const noise = broad * 1.2 + medium * 0.75 + fine * 0.28
    + Math.sin(x * 0.14 + z * 0.09) * Math.cos(z * 0.105 - x * 0.07) * 0.12;
  const color = new THREE.Color('#b7a184');
  const coolUpland = new THREE.Color('#9b9989');
  const paleSoil = new THREE.Color('#c7b69a');
  
  color.lerp(coolUpland, THREE.MathUtils.clamp((y - 2.5) / 24, 0, 0.55));
  color.lerp(paleSoil, 0.13 + noise * 0.075);

  const fans = Math.max(
    gaussian(x, 218, 27.0) * gaussian(z, -78, 34.0),
    gaussian(x, 242, 31.0) * gaussian(z, -118, 39.0)
  );
  const tailingsColor = new THREE.Color('#c9c2ad');
  color.lerp(tailingsColor, THREE.MathUtils.clamp(fans * 0.94, 0, 0.9));

  const cemeteryClearing = gaussian(x, -60, 30) * gaussian(z, 160, 30);
  color.lerp(new THREE.Color('#a99b82'), cemeteryClearing * 0.42);
  
  return color;
}

function makeGroundGrid(
  xMin: number, xMax: number, zMin: number, zMax: number,
  columns: number, rows: number, lift = 0, colorize = false,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  
  for (let row = 0; row <= rows; row++) {
    const z = zMin + ((zMax - zMin) * row) / rows;
    for (let col = 0; col <= columns; col++) {
      const x = xMin + ((xMax - xMin) * col) / columns;
      const y = getBodieGroundHeight(x, z) + lift;
      positions.push(x, y, z);
      // Gently warp world-aligned UVs with low-frequency noise so texture repeats
      // do not form a visible checkerboard across the enormous terrain mesh.
      const warpU = (terrainValueNoise(x * 0.018 + 9.1, z * 0.018 - 5.4) - 0.5) * 3.2
        + (terrainValueNoise(x * 0.047 - 12.7, z * 0.047 + 2.8) - 0.5) * 0.9;
      const warpV = (terrainValueNoise(x * 0.018 - 7.6, z * 0.018 + 13.2) - 0.5) * 3.2
        + (terrainValueNoise(x * 0.047 + 6.3, z * 0.047 - 10.5) - 0.5) * 0.9;
      uvs.push((x - xMin) / 1.5 + warpU, (z - zMin) / 1.5 + warpV);
      if (colorize) {
        const c = groundColorAt(x, z, y - lift);
        colors.push(c.r, c.g, c.b);
      }
    }
  }
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const a = row * (columns + 1) + col;
      const b = a + 1;
      const c = a + columns + 1;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (colorize) geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

export function BodieSky() {
  const geometry = useMemo(() => {
    const geo = new THREE.SphereGeometry(385, 48, 28);
    const position = geo.getAttribute('position') as THREE.BufferAttribute;
    const colors: number[] = [];
    const horizon = new THREE.Color('#555b61');
    const zenith = new THREE.Color('#172337');
    const lowerHaze = new THREE.Color('#39352f');
    for (let i = 0; i < position.count; i++) {
      const h = position.getY(i) / 385;
      const c = h >= 0
        ? horizon.clone().lerp(zenith, Math.pow(THREE.MathUtils.clamp(h, 0, 1), 0.62))
        : horizon.clone().lerp(lowerHaze, Math.pow(THREE.MathUtils.clamp(-h, 0, 1), 0.7));
      colors.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return geo;
  }, []);
  const material = useMemo(() => new THREE.MeshBasicMaterial({
    vertexColors: true, side: THREE.BackSide, depthWrite: true, depthTest: true, fog: false,
  }), []);
  React.useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);
  return <mesh geometry={geometry} material={material} renderOrder={-1000} frustumCulled={false} />;
}

function makeMapRoadGeometry(
  mapPoints: [number, number][], width: number, lift = 0.015, samplesPerSegment = 16,
): THREE.BufferGeometry {
  const anchors = mapPoints.map(([x, z]) => new THREE.Vector3(x, getBodieGroundHeight(x, z) + lift, z));
  const curve = new THREE.CatmullRomCurve3(anchors, false, 'centripetal', 0.25);
  const sampleCount = Math.max(anchors.length * samplesPerSegment, 16);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  
  const getUv = (x: number, z: number) => {
    // Match the UV scaling and warping of the terrain grid for seamless blending
    const warpU = (terrainValueNoise(x * 0.018 + 9.1, z * 0.018 - 5.4) - 0.5) * 3.2
      + (terrainValueNoise(x * 0.047 - 12.7, z * 0.047 + 2.8) - 0.5) * 0.9;
    const warpV = (terrainValueNoise(x * 0.018 - 7.6, z * 0.018 + 13.2) - 0.5) * 3.2
      + (terrainValueNoise(x * 0.047 + 6.3, z * 0.047 - 10.5) - 0.5) * 0.9;
    return [(x - -420) / 1.5 + warpU, (z - -450) / 1.5 + warpV];
  };

  for (let i = 0; i <= sampleCount; i++) {
    const t = i / sampleCount;
    const point = curve.getPoint(t);
    const tangent = curve.getTangent(t);
    const length = Math.max(Math.hypot(tangent.x, tangent.z), 1e-5);
    const nx = -tangent.z / length;
    const nz = tangent.x / length;
    
    const lx = point.x + nx * width * 0.5;
    const lz = point.z + nz * width * 0.5;
    const rx = point.x - nx * width * 0.5;
    const rz = point.z - nz * width * 0.5;
    
    positions.push(lx, getBodieGroundHeight(lx, lz) + lift, lz);
    positions.push(rx, getBodieGroundHeight(rx, rz) + lift, rz);
    
    const lUv = getUv(lx, lz);
    const rUv = getUv(rx, rz);
    uvs.push(lUv[0], lUv[1]);
    uvs.push(rUv[0], rUv[1]);

    if (i < sampleCount) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

// The map image supplied with this task is 1100 x 791.  This transform places its
// actual road/building footprints into world space.  The arrival lamp stays at (0, 15);
// the map point (370, 440) is calibrated to that existing anchor.
const BODIE_MAP_FRAME = { anchorU: 370, anchorV: 440, scale: 0.42 } as const;
function bodieMapToWorld(u: number, v: number): [number, number] {
  return [
    (u - BODIE_MAP_FRAME.anchorU) * BODIE_MAP_FRAME.scale,
    BODIE_ARRIVAL_POSITION.z + (v - BODIE_MAP_FRAME.anchorV) * BODIE_MAP_FRAME.scale,
  ];
}

export const BODIE_ARRIVAL_POSITION = { x: 0, y: 0, z: 15 };

type BodieMappedKind = 'house' | 'commercial' | 'hotel' | 'hall' | 'stable' | 'barn' | 'garage' | 'church' | 'industrial' | 'shed';
type BodieMapStatus = 'standing' | 'site' | 'ruins';

export interface TownBuildingSpec {
  name: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  kind: BodieMappedKind;
  status?: BodieMapStatus;
  yaw: number;
}

// Road centerlines traced from the supplied California State Parks map.
// Coordinates are source-map pixels, not invented town-grid coordinates.
const BODIE_MAP_ROAD_PIXELS = [
  { name: 'Bypass Road North', width: 4.2, points: [[72, 96], [119, 134], [165, 176], [187, 198], [211, 146], [256, 96], [310, 47], [369, -5]] as [number, number][] },
  { name: 'Bypass Road South', width: 4.2, points: [[187, 198], [164, 259], [137, 326], [105, 398], [78, 471], [53, 557], [40, 644], [42, 788]] as [number, number][] },
  { name: 'Park Road', width: 3.6, points: [[0, 444], [72, 424], [151, 397], [207, 393], [258, 404], [315, 419], [369, 433], [416, 449]] as [number, number][] },
  { name: 'Main Street', width: 6.1, points: [[734, -8], [731, 63], [728, 128], [722, 190], [703, 240], [673, 274], [647, 302], [636, 335], [620, 378], [600, 427], [585, 468], [564, 511], [542, 552], [510, 597], [480, 640], [451, 704], [446, 788]] as [number, number][] },
  { name: 'King Street', width: 3.8, points: [[575, 72], [616, 87], [658, 97], [709, 97]] as [number, number][] },
  { name: 'Union Street', width: 4.0, points: [[397, 243], [440, 251], [483, 263], [526, 276], [571, 291], [615, 307], [649, 320]] as [number, number][] },
  { name: 'Prospect Street', width: 3.5, points: [[570, 72], [552, 122], [533, 174], [515, 225], [494, 278], [470, 315], [443, 339], [413, 361], [386, 384], [355, 405], [321, 420]] as [number, number][] },
  { name: 'Fuller Street', width: 3.8, points: [[260, 586], [290, 509], [321, 433], [348, 369], [376, 304], [408, 236]] as [number, number][] },
  { name: 'Park Street', width: 3.5, points: [[389, 403], [410, 367], [434, 330], [456, 291], [481, 251]] as [number, number][] },
  { name: 'Green Street', width: 5.0, points: [[427, 456], [477, 480], [527, 505], [578, 529], [632, 554], [688, 579], [747, 604], [808, 631], [874, 660], [940, 686], [1007, 712], [1100, 744]] as [number, number][] },
  { name: 'Wood Street', width: 3.8, points: [[924, 680], [886, 653], [848, 630], [816, 610], [815, 590], [836, 555], [857, 510], [878, 457]] as [number, number][] },
  { name: 'Mill Access Road', width: 4.8, points: [[662, 290], [706, 312], [757, 335], [808, 359], [863, 382], [922, 401], [989, 414], [1080, 420]] as [number, number][] },
  { name: 'East Access Road', width: 3.2, points: [[800, 455], [778, 433], [752, 412], [724, 390], [696, 365], [672, 338], [650, 319]] as [number, number][] },
  { name: 'Bodie Trail', width: 1.7, trail: true, points: [[190, 279], [204, 312], [219, 345], [232, 378]] as [number, number][] },
] as const;

function bodieMapFacingVector(u: number, v: number): { x: number; z: number } {
  let bestDistanceSq = Number.POSITIVE_INFINITY;
  let bestX = u;
  let bestV = v;
  let fallbackDX = 1;
  let fallbackDV = 0;
  for (const road of BODIE_MAP_ROAD_PIXELS) {
    if ('trail' in road && road.trail) continue;
    for (let i = 1; i < road.points.length; i++) {
      const [ax, av] = road.points[i - 1];
      const [bx, bv] = road.points[i];
      const dx = bx - ax;
      const dv = bv - av;
      const lengthSq = dx * dx + dv * dv || 1;
      const t = THREE.MathUtils.clamp(((u - ax) * dx + (v - av) * dv) / lengthSq, 0, 1);
      const qx = ax + t * dx;
      const qv = av + t * dv;
      const ddx = qx - u;
      const ddv = qv - v;
      const distanceSq = ddx * ddx + ddv * ddv;
      if (distanceSq < bestDistanceSq) {
        bestDistanceSq = distanceSq;
        bestX = qx;
        bestV = qv;
        fallbackDX = dx;
        fallbackDV = dv;
      }
    }
  }
  let x = bestX - u;
  let z = bestV - v;
  // A mapped footprint occasionally sits on a road centerline. Use the road's normal
  // in that case instead of allowing an unstable zero-vector rotation.
  if (x * x + z * z < 1.0) {
    x = -fallbackDV;
    z = fallbackDX;
  }
  const length = Math.hypot(x, z) || 1;
  return { x: x / length, z: z / length };
}

function bodieMapYaw(u: number, v: number, localFront: 'positive-z' | 'positive-x' | 'negative-x' = 'positive-z'): number {
  const facing = bodieMapFacingVector(u, v);
  if (localFront === 'positive-x') return Math.atan2(-facing.z, facing.x);
  if (localFront === 'negative-x') return Math.atan2(facing.z, -facing.x);
  return Math.atan2(facing.x, facing.z);
}

function mapBuilding(
  name: string, u: number, v: number, width: number, depth: number, height: number,
  kind: BodieMappedKind, status: BodieMapStatus = 'standing', yaw?: number,
): TownBuildingSpec {
  const [x, z] = bodieMapToWorld(u, v);
  // The supplied map is schematic, so scale the modeled wall heights against the
  // 3.5 m return lamp and human-sized doors rather than treating map pixels as metres.
  // The Standard Stamp Mill and church remain intentionally taller landmarks.
  const heightScale = name === 'Standard Stamp Mill' || kind === 'church'
    ? 1.0
    : kind === 'hotel'
      ? 0.90
      : kind === 'hall'
        ? 0.84
        : kind === 'commercial'
          ? 0.82
          : kind === 'industrial'
            ? 0.80
            : kind === 'stable' || kind === 'barn'
              ? 0.80
              : 0.78;
  return { name, x, z, width, depth, height: height * heightScale, kind, status, yaw: yaw ?? bodieMapYaw(u, v) };
}

export const BODIE_SCHOOLHOUSE_MAP_POINT = { u: 731, v: 568 } as const;
export const BODIE_RESIDENCE_MAP_POINT = { u: 372, v: 410 } as const;
const [bodieSchoolhouseX, bodieSchoolhouseZ] = bodieMapToWorld(BODIE_SCHOOLHOUSE_MAP_POINT.u, BODIE_SCHOOLHOUSE_MAP_POINT.v);
const [bodieResidenceX, bodieResidenceZ] = bodieMapToWorld(BODIE_RESIDENCE_MAP_POINT.u, BODIE_RESIDENCE_MAP_POINT.v);
export const BODIE_SCHOOLHOUSE_POSITION = { x: bodieSchoolhouseX, y: 0.0, z: bodieSchoolhouseZ };
export const BODIE_RESIDENCE_POSITION = { x: bodieResidenceX, y: 0.0, z: bodieResidenceZ };
export const BODIE_SCHOOLHOUSE_YAW = bodieMapYaw(BODIE_SCHOOLHOUSE_MAP_POINT.u, BODIE_SCHOOLHOUSE_MAP_POINT.v, 'negative-x');
// J. S. Cain's entrance faces the adjacent Park Street edge, east/northeast on the map.
export const BODIE_RESIDENCE_YAW = 0.38;

export const BODIE_MAP_ROADS = BODIE_MAP_ROAD_PIXELS.map((road) => ({
  name: road.name,
  width: road.width,
  trail: 'trail' in road ? !!road.trail : false,
  points: road.points.map(([u, v]) => bodieMapToWorld(u, v)),
}));

export function BodieTerrain({ materials }: { materials: ReturnType<typeof useBodieMaterials> }) {
  const [groundColorMap, groundRoughnessMap, groundNormalMap] = useLoader(
    THREE.TextureLoader,
    [
      "/objects/case02/terrain/grass_path_2_diff_2k.jpg",
      "/objects/case02/terrain/grass_path_2_rough_2k.jpg",
      "/objects/case02/terrain/grass_path_2_nor_gl_2k.jpg",
    ],
  );

  const terrain = useMemo(
    () => makeGroundGrid(-420, 420, -450, 450, 336, 360, 0, true),
    [],
  );

  const roadGeometries = useMemo(() => BODIE_MAP_ROADS.map((road) => ({
    name: road.name,
    trail: road.trail,
    geometry: makeMapRoadGeometry(road.points, road.width, 0.015),
  })), []);

  React.useEffect(() => {
    for (const texture of [groundColorMap, groundRoughnessMap, groundNormalMap]) {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.generateMipmaps = true;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.anisotropy = 8;
      texture.needsUpdate = true;
    }

    groundColorMap.colorSpace = THREE.SRGBColorSpace;
    materials.terrainSurface.map = groundColorMap;
    materials.terrainSurface.roughnessMap = groundRoughnessMap;
    materials.terrainSurface.normalMap = groundNormalMap;
    materials.terrainSurface.normalScale.set(0.38, 0.38);
    materials.terrainSurface.color.set("#b9b09b");
    materials.terrainSurface.needsUpdate = true;

    // Use the same texture set on the road meshes so they blend into the terrain.
    materials.roadSurface.map = groundColorMap;
    materials.roadSurface.roughnessMap = groundRoughnessMap;
    materials.roadSurface.normalMap = groundNormalMap;
    materials.roadSurface.color.set("#a69882");
    materials.roadSurface.normalScale.set(0.25, 0.25);
    materials.roadSurface.needsUpdate = true;

    materials.trailSurface.map = groundColorMap;
    materials.trailSurface.roughnessMap = groundRoughnessMap;
    materials.trailSurface.normalMap = groundNormalMap;
    materials.trailSurface.color.set("#918775");
    materials.trailSurface.normalScale.set(0.25, 0.25);
    materials.trailSurface.needsUpdate = true;
    // INJECT SHADER MODIFICATION HERE
    const breakTiling = (material: THREE.MeshStandardMaterial) => {
      material.onBeforeCompile = (shader) => {
        // 1. Procedural blending mask helper
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <common>',
          `#include <common>
           float getTilingBlend(vec2 baseUv) {
             vec2 macroUv = mat2(0.5, -0.866, 0.866, 0.5) * (baseUv * 0.37);
             return smoothstep(-0.3, 0.3, sin(macroUv.x * 7.3 + macroUv.y * 4.7) * cos(macroUv.y * 5.1 - macroUv.x * 5.9));
           }`
        );

        // 2. Blend Albedo
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <map_fragment>',
          `#ifdef USE_MAP
           float blend = getTilingBlend(vMapUv);
           vec2 macroMapUv = mat2(0.5, -0.866, 0.866, 0.5) * (vMapUv * 0.37);
           vec4 texel1 = texture2D(map, vMapUv);
           vec4 texel2 = texture2D(map, macroMapUv);
           vec4 sampledDiffuseColor = mix(texel1, texel2, blend);
           #ifdef DECODE_VIDEO_TEXTURE
           sampledDiffuseColor = sRGBTransferEOTF(sampledDiffuseColor);
           #endif
           diffuseColor *= sampledDiffuseColor;
           #endif`
        );

        // 3. Blend Roughness
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <roughnessmap_fragment>',
          `float roughnessFactor = roughness;
           #ifdef USE_ROUGHNESSMAP
           float roughBlend = getTilingBlend(vRoughnessMapUv);
           vec2 macroRoughUv = mat2(0.5, -0.866, 0.866, 0.5) * (vRoughnessMapUv * 0.37);
           vec4 rough1 = texture2D(roughnessMap, vRoughnessMapUv);
           vec4 rough2 = texture2D(roughnessMap, macroRoughUv);
           roughnessFactor *= mix(rough1.g, rough2.g, roughBlend);
           #endif`
        );

        // 4. Blend Normals
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <normal_fragment_maps>',
          `#ifdef USE_NORMALMAP_TANGENTSPACE
           float normBlend = getTilingBlend(vNormalMapUv);
           vec2 macroNormUv = mat2(0.5, -0.866, 0.866, 0.5) * (vNormalMapUv * 0.37);
           vec3 mapN1 = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0;
           vec3 mapN2 = texture2D(normalMap, macroNormUv).xyz * 2.0 - 1.0;
           vec3 mapN = normalize(mix(mapN1, mapN2, normBlend));
           #ifdef USE_PACKED_NORMALMAP
           mapN = vec3(mapN.xy, sqrt(saturate(1.0 - dot(mapN.xy, mapN.xy))));
           #endif
           mapN.xy *= normalScale;
           #ifndef USE_TANGENT
           tbn = getTangentFrame(-vViewPosition, normal, vNormalMapUv);
           #endif
           normal = normalize(tbn * mapN);
           #elif defined(USE_BUMPMAP)
           normal = perturbNormalArb(-vViewPosition, normal, dHdxy_fwd(), faceDirection);
           #endif`
        );
      };
      
      material.customProgramCacheKey = () => 'bodie-terrain-tiling-breaker-v2';
    };

    breakTiling(materials.terrainSurface);
    breakTiling(materials.roadSurface);
    breakTiling(materials.trailSurface);

  }, [groundColorMap, groundRoughnessMap, groundNormalMap, materials]);

  React.useEffect(() => () => {
    terrain.dispose();
    roadGeometries.forEach((road) => road.geometry.dispose());
  }, [terrain, roadGeometries]);

  return (
    <group name="BodieTerrainAndMappedRoads">
      <mesh geometry={terrain} material={materials.terrainSurface} receiveShadow />
      {roadGeometries.map((road) => (
        <mesh
          key={road.name}
          geometry={road.geometry}
          material={road.trail ? materials.trailSurface : materials.roadSurface}
          receiveShadow={false}
          userData={{ bodieMappedAccess: road.name }}
        />
      ))}
      <mesh
        position={[-120, getBodieGroundHeight(-120, -160) + 0.2, -160]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <circleGeometry args={[25, 32]} />
        <primitive object={materials.sodomLakeWater} attach="material" />
      </mesh>
    </group>
  );
}

const BODIE_ROAD_SEGMENTS = BODIE_MAP_ROADS.flatMap((road) => road.points.slice(1).map((point, index) => {
  const a = road.points[index];
  const b = point;
  return { ax: a[0], az: a[1], bx: b[0], bz: b[1], halfWidth: road.width * 0.5 };
}));

function isNearBodieRoad(x: number, z: number, padding: number): boolean {
  return BODIE_ROAD_SEGMENTS.some((segment) => {
    const dx = segment.bx - segment.ax;
    const dz = segment.bz - segment.az;
    const lengthSq = dx * dx + dz * dz || 1;
    const t = THREE.MathUtils.clamp(((x - segment.ax) * dx + (z - segment.az) * dz) / lengthSq, 0, 1);
    const nearestX = segment.ax + t * dx;
    const nearestZ = segment.az + t * dz;
    const r = segment.halfWidth + padding;
    return (x - nearestX) * (x - nearestX) + (z - nearestZ) * (z - nearestZ) < r * r;
  });
}

// Named structures/sites are transcribed from the supplied site map. Dimensions stay
// human-scale: ordinary houses are generally 3-4 m high; the mill is the outlier.
// Unlabelled speculative storefronts and placeholder duplicate houses have been removed.
export const BODIE_BACKGROUND_BUILDINGS: TownBuildingSpec[] = [
  // North / Chinatown and the old access route.
  mapBuilding('O’Brian Station & Warehouse', 209, 95, 7.0, 9.0, 3.8, 'shed'),
  mapBuilding('Tom Miller Stable & Ice House', 426, 135, 7.0, 9.5, 4.0, 'stable'),
  mapBuilding('Kirkwood Barn', 466, 171, 7.0, 9.0, 4.1, 'barn'),
  mapBuilding('Kirkwood House', 522, 171, 5.6, 7.0, 3.6, 'house'),
  mapBuilding('Kirkwood Stable', 707, 76, 6.2, 8.0, 3.8, 'stable'),
  mapBuilding('The Jail', 672, 67, 4.4, 4.7, 2.8, 'commercial'),
  mapBuilding('Metzger House', 368, 221, 6.0, 7.5, 3.5, 'house'),
    mapBuilding('Bell Assay Shop', 504, 203, 5.0, 6.5, 3.5, 'industrial'),
  mapBuilding('Bob Bell’s Machine Shop', 545, 219, 5.8, 7.0, 3.7, 'industrial'),
  mapBuilding('Moyle House (North)', 596, 174, 5.8, 7.5, 3.7, 'house'),
  mapBuilding('Moyle Warehouse (ruins)', 697, 132, 7.0, 9.0, 4.0, 'shed', 'ruins'),
  mapBuilding('Bodie Bank (site)', 677, 181, 5.5, 6.5, 3.4, 'commercial', 'site'),
  mapBuilding('Murphy House', 596, 218, 5.5, 7.0, 3.6, 'house'),
  mapBuilding('Reddy House', 469, 247, 5.3, 7.0, 3.5, 'house'),
  mapBuilding('L.E. Bell House', 397, 270, 6.0, 7.8, 3.8, 'house'),
  mapBuilding('Mendocini House', 479, 307, 5.5, 7.0, 3.5, 'house'),
  mapBuilding('J.C. Wallace House', 529, 296, 6.0, 7.5, 3.8, 'house'),
  mapBuilding('Sawdust Corner Saloon (site)', 618, 314, 6.0, 8.0, 4.2, 'commercial', 'site'),
  mapBuilding('Cody House', 564, 330, 5.5, 7.0, 3.6, 'house'),
  mapBuilding('Soldering Assay Office (site)', 623, 336, 5.5, 6.8, 3.5, 'industrial', 'site'),
  mapBuilding('Barber Shop', 617, 375, 4.8, 6.2, 3.2, 'commercial'),
  mapBuilding('Sam Leon Bar', 665, 514, 6.5, 8.0, 3.5, 'commercial'),
  mapBuilding('McMillan House (West)', 526, 351, 5.4, 7.0, 3.5, 'house'),
  mapBuilding('Occidental Hotel (site)', 674, 375, 8.0, 10.0, 4.8, 'hotel', 'site'),
  mapBuilding('Masonic Hall (site)', 724, 237, 6.0, 7.5, 3.8, 'hall', 'site'),
  mapBuilding('U.S. Hotel (site)', 724, 277, 8.5, 10.0, 5.0, 'hotel', 'site'),

  // Central residential and civic cluster.
  mapBuilding('Cameron House', 394, 299, 5.8, 7.5, 3.7, 'house'),
  mapBuilding('Seiler House', 415, 327, 5.3, 6.8, 3.5, 'house'),
  mapBuilding('Donnelly House', 384, 340, 5.5, 7.0, 3.5, 'house'),
  mapBuilding('Johl Barn', 343, 376, 6.0, 8.0, 3.7, 'barn'),
  mapBuilding('Miller House', 347, 405, 5.6, 7.0, 3.5, 'house'),
  mapBuilding('Methodist Church', 284, 378, 7.0, 10.0, 5.8, 'church'),
  mapBuilding('D.V. Cain House', 283, 413, 6.0, 7.5, 3.8, 'house'),
  mapBuilding('Dolan House', 253, 336, 5.5, 7.0, 3.5, 'house'),
  mapBuilding('McDonald House', 300, 294, 5.5, 7.0, 3.5, 'house'),
  mapBuilding('Sawmill', 380, 375, 6.8, 9.0, 4.0, 'industrial'),
  mapBuilding('Park Office', 420, 426, 7.0, 8.5, 3.7, 'commercial'),
  mapBuilding('Storage (Park Office)', 476, 455, 5.0, 6.5, 3.0, 'shed'),
  mapBuilding('Red Barn', 328, 466, 7.0, 9.0, 4.0, 'barn'),
  mapBuilding('Saddle Room', 387, 474, 5.2, 6.8, 3.2, 'shed'),
  mapBuilding('Fultons Stable', 531, 452, 6.6, 8.6, 3.8, 'stable'),
  mapBuilding('L. Johl House', 542, 443, 5.2, 6.8, 3.5, 'house'),
  mapBuilding('Carpenter Shop Ruins', 606, 431, 6.5, 8.0, 3.6, 'shed', 'ruins'),
  mapBuilding('Firehouse', 659, 437, 6.4, 8.2, 3.8, 'industrial'),
  mapBuilding('Stone Ruins', 733, 405, 6.5, 8.0, 3.6, 'house', 'ruins'),
  mapBuilding('Occidental Barn', 803, 452, 7.2, 9.0, 3.8, 'barn'),
  mapBuilding('Wheaton & Hollis Hotel', 638, 532, 13.0, 10.5, 5.0, 'hotel'),
  mapBuilding('Hydro Building', 680, 524, 6.0, 8.0, 3.8, 'industrial'),
  mapBuilding('Surrey Shed', 481, 529, 4.5, 5.8, 2.8, 'shed'),
  mapBuilding('Morgue', 510, 539, 5.0, 6.5, 3.0, 'shed'),
  mapBuilding('Miners Union Hall', 477, 544, 7.5, 9.5, 3.4, 'hall'),
  mapBuilding('Boone Store & Warehouse', 528, 480, 12.5, 9.0, 3.7, 'commercial'),
  mapBuilding('Dechambeau Hotel', 475, 614, 10.8, 11.8, 5.8, 'hotel'),
  mapBuilding('I.O.O.F. Hall', 515, 605, 7.4, 9.0, 4.5, 'hall'),
  mapBuilding('Swayze Hotel', 583, 584, 7.2, 9.2, 4.7, 'hotel'),
  mapBuilding('Kelley', 650, 632, 5.4, 7.0, 3.5, 'house'),
  mapBuilding('Old Barn', 575, 648, 7.0, 9.0, 3.8, 'barn'),
  mapBuilding('Tracey Garage', 694, 626, 5.0, 6.0, 3.0, 'garage'),
  mapBuilding('Gregory Garage', 696, 664, 5.0, 6.0, 3.0, 'garage'),
  mapBuilding('Gregory House', 750, 666, 5.0, 6.7, 3.4, 'house'),
  mapBuilding('Fouke House', 708, 716, 5.6, 7.0, 3.6, 'house'),
  mapBuilding('County Barn', 421, 700, 7.0, 9.0, 3.9, 'barn'),
  mapBuilding('Bottle Works (site)', 526, 740, 6.5, 8.0, 3.8, 'industrial', 'site'),
  
  // West and south edge houses shown on the map.
    mapBuilding('Forsythe', 100, 511, 4.6, 6.0, 3.1, 'house'),
  mapBuilding('Major', 132, 528, 4.2, 5.6, 3.0, 'house'),
  mapBuilding('Sturgeon House', 232, 508, 5.5, 7.0, 3.5, 'house'),
  mapBuilding('Brown House', 166, 614, 5.0, 6.5, 3.3, 'house'),
  mapBuilding('Moyle House (South)', 171, 670, 5.5, 7.0, 3.5, 'house'),
  mapBuilding('Moyle Storage', 165, 699, 4.6, 5.5, 2.8, 'shed'),

  // Eastern industrial area and the tailings-side buildings.
  mapBuilding('Tailings Plant #2', 968, 228, 8.0, 11.0, 5.0, 'industrial'),
  mapBuilding('Blacksmith Shop', 936, 267, 7.0, 8.5, 4.0, 'industrial'),
  mapBuilding('Standard Stamp Mill', 1000, 312, 20.0, 26.0, 9.5, 'industrial'),
  mapBuilding('Office (Mill Area)', 1058, 321, 4.5, 5.8, 3.0, 'commercial'),
  mapBuilding('Retort', 906, 313, 4.6, 5.8, 2.8, 'industrial'),
  mapBuilding('Smelter', 886, 352, 5.8, 7.2, 3.5, 'industrial'),
  mapBuilding('Assay Office', 926, 367, 5.0, 6.4, 3.2, 'industrial'),
  mapBuilding('Storage (Mill Area)', 902, 394, 5.8, 7.5, 3.2, 'shed'),
  mapBuilding('Charcoal House', 975, 382, 5.5, 7.0, 3.2, 'shed'),
  mapBuilding('Residence (Mill Area)', 952, 394, 5.2, 6.5, 3.5, 'house'),
  mapBuilding('Transformer Building', 1060, 357, 5.0, 7.0, 3.4, 'industrial'),
  mapBuilding('Wagon Shed & Stables', 1082, 398, 7.0, 10.0, 3.8, 'stable'),
  mapBuilding('Hose Shed', 959, 438, 4.0, 5.4, 2.8, 'shed'),
  mapBuilding('Hoover House', 1005, 445, 5.5, 7.0, 3.5, 'house'),
  mapBuilding('Klipstein House', 915, 488, 5.5, 7.0, 3.5, 'house'),
  mapBuilding('Dolan House (East)', 984, 481, 5.2, 6.8, 3.4, 'house'),
  mapBuilding('Burkham House', 1018, 515, 5.2, 6.8, 3.4, 'house'),
  mapBuilding('Durham House', 1060, 516, 5.2, 6.8, 3.4, 'house'),
  mapBuilding('Quinnville House', 866, 590, 5.5, 7.0, 3.5, 'house'),
  mapBuilding('Dr. Street’s House', 836, 615, 5.5, 7.0, 3.5, 'house'),
  mapBuilding('Miller Rooming House', 910, 621, 6.0, 8.0, 3.8, 'hotel'),
  mapBuilding('Conway House', 924, 647, 5.5, 7.0, 3.5, 'house'),
  mapBuilding('McMillan House (South)', 791, 660, 5.3, 6.8, 3.4, 'house'),
  mapBuilding('Selhorn House', 997, 686, 5.5, 7.0, 3.5, 'house'),
  mapBuilding('Miller Boarding House', 834, 714, 5.6, 7.0, 3.6, 'hotel'),
  mapBuilding('Todd House', 879, 704, 5.0, 6.5, 3.3, 'house'),
  mapBuilding('Garraty House', 922, 737, 5.0, 6.5, 3.3, 'house'),
  mapBuilding('Gordon House (map edge)', 1080, 783, 5.5, 7.0, 3.5, 'house'),
];

// Each mapped building gets a level, softly blended terrain pad. The apron extends beyond
// the 1.5x footprint so nearby terrain vertices also sample the level portion of the pad.
BODIE_FOUNDATION_PADS.push(
  ...BODIE_BACKGROUND_BUILDINGS.map((b) => makeBodieFoundationPad(b.x, b.z, b.width, b.depth, b.yaw)),
  makeBodieFoundationPad(BODIE_SCHOOLHOUSE_POSITION.x, BODIE_SCHOOLHOUSE_POSITION.z, 6.5, 9.2, BODIE_SCHOOLHOUSE_YAW),
  makeBodieFoundationPad(BODIE_RESIDENCE_POSITION.x, BODIE_RESIDENCE_POSITION.z, 10.8, 6.2, BODIE_RESIDENCE_YAW),
);

export interface BodieBuildingCollisionFootprint {
  name: string;
  centerX: number;
  centerZ: number;
  halfWidth: number;
  halfDepth: number;
  yaw: number;
}

function makeOrientedFootprint(
  name: string,
  x: number,
  z: number,
  width: number,
  depth: number,
  yaw: number,
  frontExtension = 0,
): BodieBuildingCollisionFootprint {
  // Keep collision footprints aligned with each building's local frontage.
  // The positive local Z direction is the facade/front in this scene.
  const frontShift = frontExtension * 0.5;
  return {
    name,
    centerX: x + Math.sin(yaw) * frontShift,
    centerZ: z + Math.cos(yaw) * frontShift,
    halfWidth: width * 0.5 + 0.08,
    halfDepth: depth * 0.5 + frontShift + 0.08,
    yaw,
  };
}

export const BODIE_BACKGROUND_BUILDING_BOUNDS: BodieBuildingCollisionFootprint[] = [
  ...BODIE_BACKGROUND_BUILDINGS
    .filter((b) => !b.status || b.status === 'standing')
    .map((b) => {
      const frontExtension = b.kind === 'house' && b.width > 4.4 ? 0.98 * BODIE_BUILDING_SCALE : 0;
      return makeOrientedFootprint(
        b.name, b.x, b.z,
        b.width * BODIE_BUILDING_SCALE,
        b.depth * BODIE_BUILDING_SCALE,
        b.yaw,
        frontExtension,
      );
    }),
  makeOrientedFootprint('Schoolhouse', BODIE_SCHOOLHOUSE_POSITION.x, BODIE_SCHOOLHOUSE_POSITION.z, 6.5 * BODIE_BUILDING_SCALE, 9.2 * BODIE_BUILDING_SCALE, BODIE_SCHOOLHOUSE_YAW, 0.0),
  makeOrientedFootprint('J.S. Cain Residence', BODIE_RESIDENCE_POSITION.x, BODIE_RESIDENCE_POSITION.z, 10.8 * BODIE_BUILDING_SCALE, 6.2 * BODIE_BUILDING_SCALE, BODIE_RESIDENCE_YAW, 0.0),
];

interface TownBoxInstance { name: string; x: number; y: number; z: number; sx: number; sy: number; sz: number; yaw: number; roll: number; }
interface TownGableInstance { name: string; x: number; y: number; z: number; width: number; height: number; yaw: number; }

function BodieBuildingSigns({ materials }: { materials: ReturnType<typeof useBodieMaterials> }) {
  const signs = useMemo(() => {
    if (typeof document === "undefined") return [];
    return BODIE_BACKGROUND_BUILDINGS.map((building) => {
      const canvas = document.createElement("canvas");
      canvas.width = 1024;
      canvas.height = 256;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#4b3525";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = "#b69a70";
        ctx.lineWidth = 12;
        ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);
        ctx.fillStyle = "#f0e3c8";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        let fontSize = 82;
        ctx.font = `bold ${fontSize}px Georgia, serif`;
        while (ctx.measureText(building.name).width > 900 && fontSize > 34) {
          fontSize -= 4;
          ctx.font = `bold ${fontSize}px Georgia, serif`;
        }
        ctx.fillText(building.name, canvas.width / 2, canvas.height / 2, 900);
      }
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      return { building, texture };
    });
  }, []);

  React.useEffect(() => () => signs.forEach(({ texture }) => texture.dispose()), [signs]);

  return (
    <group name="BodieHistoricBuildingNameSigns">
      {signs.map(({ building: b, texture }) => {
        const boardWidth = THREE.MathUtils.clamp(1.65 + b.name.length * 0.105, 2.1, 5.2);
        const boardHeight = 0.72;
        const signZ = (b.depth * BODIE_BUILDING_SCALE) / 2 + 2.0;
        const y = getBodieGroundHeight(b.x, b.z);
        return (
          <group key={`sign-${b.name}`} position={[b.x, y, b.z]} rotation={[0, b.yaw, 0]}>
            <group position={[0, 0, signZ]}>
              <mesh material={materials.structuralWood} position={[0, 1.42, 0]} castShadow receiveShadow>
                <boxGeometry args={[boardWidth, boardHeight, 0.14]} />
              </mesh>
              <mesh position={[0, 1.42, 0.076]}>
                <planeGeometry args={[boardWidth - 0.12, boardHeight - 0.12]} />
                <meshBasicMaterial map={texture} toneMapped={false} />
              </mesh>
              {[-1, 1].map((side) => (
                <mesh key={side} material={materials.weatheredWood} position={[side * boardWidth * 0.36, 0.72, 0]} castShadow receiveShadow>
                  <boxGeometry args={[0.13, 1.45, 0.13]} />
                </mesh>
              ))}
            </group>
          </group>
        );
      })}
    </group>
  );
}

export function BodieTownFabric({ materials }: { materials: ReturnType<typeof useBodieMaterials> }) {
  const batches = useMemo(() => {
    const entries = new Map<string, { material: THREE.Material; casts: boolean; receives: boolean; boxes: TownBoxInstance[] }>();
    const gableEntries = new Map<string, { material: THREE.Material; instances: TownGableInstance[] }>();
    const up = new THREE.Vector3(0, 1, 0);
    const localOffset = new THREE.Vector3();

    const addBox = (
      b: TownBuildingSpec, key: string, material: THREE.Material,
      localPosition: [number, number, number], dimensions: [number, number, number], roll = 0, casts = true, receives = true,
    ) => {
      let batch = entries.get(key);
      if (!batch) { batch = { material, casts, receives, boxes: [] }; entries.set(key, batch); }
      const yawQ = new THREE.Quaternion().setFromAxisAngle(up, b.yaw);
      localOffset.set(
        localPosition[0] * BODIE_BUILDING_SCALE,
        0,
        localPosition[2] * BODIE_BUILDING_SCALE,
      ).applyQuaternion(yawQ);

      // Enlarge the architecture while preserving human-scale doors and windows.
      // Upper-floor openings move with the enlarged wall, but their actual opening size stays plausible.
      const humanScaleOpening = /door|window|glass|frame|mullion/i.test(key) || key === 'dechambeau-entry';
      const openingY = humanScaleOpening
        ? localPosition[1] < 2.1
          ? localPosition[1]
          : localPosition[1] > b.height
            ? b.height * BODIE_BUILDING_SCALE + (localPosition[1] - b.height)
            : localPosition[1] * BODIE_BUILDING_SCALE
        : localPosition[1] * BODIE_BUILDING_SCALE;
      const detailScale = humanScaleOpening ? 1 : BODIE_BUILDING_SCALE;

      batch.boxes.push({
        name: b.name,
        x: b.x + localOffset.x,
        y: getBodieGroundHeight(b.x, b.z) + openingY,
        z: b.z + localOffset.z,
        sx: dimensions[0] * detailScale,
        sy: dimensions[1] * detailScale,
        sz: dimensions[2] * detailScale,
        yaw: b.yaw,
        roll,
      });
    };

    const addGable = (b: TownBuildingSpec, key: string, material: THREE.Material, localZ: number, width: number, height: number) => {
      let batch = gableEntries.get(key);
      if (!batch) { batch = { material, instances: [] }; gableEntries.set(key, batch); }
      const yawQ = new THREE.Quaternion().setFromAxisAngle(up, b.yaw);
      localOffset.set(0, 0, localZ * BODIE_BUILDING_SCALE).applyQuaternion(yawQ);
      batch.instances.push({
        name: b.name,
        x: b.x + localOffset.x,
        y: getBodieGroundHeight(b.x, b.z) + (b.height + 0.25) * BODIE_BUILDING_SCALE,
        z: b.z + localOffset.z,
        width: width * BODIE_BUILDING_SCALE,
        height: height * BODIE_BUILDING_SCALE,
        yaw: b.yaw,
      });
    };

    const addWindow = (b: TownBuildingSpec, key: string, x: number, y: number, z: number, width: number, height: number) => {
      addBox(b, `${key}-recess`, materials.structuralWood, [x, y, z], [width, height, 0.055], 0, false, true);
      addBox(b, `${key}-glass`, materials.dustyGlass, [x, y, z + 0.035], [width * 0.78, height * 0.78, 0.025], 0, false, true);
      addBox(b, `${key}-frame-vertical`, materials.fadedPaint, [x - width * 0.46, y, z + 0.055], [0.055, height + 0.08, 0.045], 0, false, true);
      addBox(b, `${key}-frame-vertical`, materials.fadedPaint, [x + width * 0.46, y, z + 0.055], [0.055, height + 0.08, 0.045], 0, false, true);
      addBox(b, `${key}-frame-horizontal`, materials.fadedPaint, [x, y - height * 0.46, z + 0.055], [width, 0.055, 0.045], 0, false, true);
      addBox(b, `${key}-frame-horizontal`, materials.fadedPaint, [x, y + height * 0.46, z + 0.055], [width, 0.055, 0.045], 0, false, true);
      addBox(b, `${key}-mullion`, materials.structuralWood, [x, y, z + 0.075], [0.035, height * 0.78, 0.025], 0, false, true);
    };

    const built: { key: string; mesh: THREE.InstancedMesh; ownedMaterial?: THREE.Material }[] = [];

    for (const b of BODIE_BACKGROUND_BUILDINGS) {
      if (b.name === "Miners Union Hall" || b.name === "Boone Store & Warehouse" || b.name === "Standard Stamp Mill") {
        continue;
      }

      const dechambeau = b.name === 'Dechambeau Hotel';
      const ioof = b.name === 'I.O.O.F. Hall';
      const site = b.status === 'site';
      const ruins = b.status === 'ruins';
      const jail = b.name === 'The Jail';
      const church = b.kind === 'church';
      const storeLike = !jail && !dechambeau && ['commercial', 'hotel', 'hall'].includes(b.kind);
      const utility = ['stable', 'barn', 'garage', 'shed', 'industrial'].includes(b.kind);
      
      const bodyMaterial = dechambeau ? materials.dechambeauBrick : b.kind === 'industrial' ? materials.rustedIron : b.kind === 'barn' ? materials.sidingWood : materials.weatheredWood;
      const roofMaterial = ['industrial', 'shed', 'garage'].includes(b.kind) ? materials.rustedIron : materials.weatheredWood;
      const wallH = site ? 0.18 : ruins ? Math.min(0.85, b.height * 0.32) : b.height;
      const roofRise = church ? 1.25 : storeLike ? 0.82 : b.kind === 'shed' ? 0.25 : 0.72;
      const roofH = wallH + roofRise;
      const frontDepth = b.depth / 2 + 0.045;

      if (site || ruins) {
        addBox(b, site ? 'site-low-ground' : 'ruin-low-ground', materials.mineRock, [0, 0.075, 0], [b.width * 0.82, 0.15, b.depth * 0.80], 0, false, true);
        if (ruins) {
          addBox(b, 'ruin-short-wall-a', materials.weatheredWood, [-b.width * 0.22, wallH * 0.52, -b.depth * 0.12], [Math.max(0.55, b.width * 0.36), wallH, 0.18], 0.045, false, true);
        }
        continue;
      }

      addBox(b, 'standing-foundation', materials.structuralWood, [0, 0.10, 0], [b.width + 0.12, 0.20, b.depth + 0.12], 0, false, true);
      addBox(b, 'wood-bodies', bodyMaterial, [0, b.height / 2 + 0.20, 0], [b.width, b.height, b.depth], 0, true, true);

      if (dechambeau) {
        addBox(b, 'dechambeau-front-parapet', materials.dechambeauBrick, [0, b.height + 0.39, frontDepth], [b.width + 0.18, 0.78, 0.14], 0, true, true);
        addBox(b, 'dechambeau-cornice', materials.dechambeauBrickTrim, [0, b.height + 0.81, frontDepth + 0.06], [b.width + 0.34, 0.12, 0.18], 0, false, true);
        addBox(b, 'dechambeau-roof-deck', materials.structuralWood, [0, b.height + 0.08, 0], [b.width + 0.18, 0.14, b.depth + 0.22], 0, true, true);
        const addBrickArchWindow = (windowX: number, windowY: number, windowWidth: number, windowHeight: number, key: string) => {
          addBox(b, `${key}-recess`, materials.structuralWood, [windowX, windowY, frontDepth + 0.055], [windowWidth, windowHeight, 0.055], 0, false, true);
          addBox(b, `${key}-glass`, materials.dustyGlass, [windowX, windowY - 0.015, frontDepth + 0.092], [windowWidth * 0.70, windowHeight * 0.78, 0.025], 0, false, true);
        };
        addBox(b, 'dechambeau-entry', materials.structuralWood, [0, 1.10, frontDepth + 0.065], [0.86, 2.05, 0.075], 0, false, true);
        addBrickArchWindow(-b.width * 0.29, 1.47, 0.78, 1.42, 'dechambeau-ground-window-left');
        addBrickArchWindow(b.width * 0.29, 1.47, 0.78, 1.42, 'dechambeau-ground-window-right');
        [-0.30, 0, 0.30].forEach((fraction, index) => addBrickArchWindow(fraction * b.width, 3.05, 0.70, 1.10, `dechambeau-upper-window-${index}`));
        continue;
      }

      if (jail) {
        const jRoofH = b.height + 0.62;
        const rise = 0.55 + b.width * 0.11;
        addGable(b, 'jail-gable', materials.weatheredWood, frontDepth, b.width, rise);
        addGable(b, 'jail-gable', materials.weatheredWood, -frontDepth, b.width, rise);
        addBox(b, 'jail-roof', materials.weatheredWood, [-b.width * 0.235, jRoofH, 0], [b.width * 0.60, 0.14, b.depth + 0.25], 0.43, true, true);
        addBox(b, 'jail-roof', materials.weatheredWood, [b.width * 0.235, jRoofH, 0], [b.width * 0.60, 0.14, b.depth + 0.25], -0.43, true, true);
        addBox(b, 'jail-door', materials.structuralWood, [0, 0.92, frontDepth + 0.035], [0.72, 1.72, 0.06], 0, false, true);
        for (const x of [-0.72, 0.72]) {
          addBox(b, 'jail-window-opening', materials.structuralWood, [x, 1.62, frontDepth + 0.035], [0.42, 0.32, 0.045], 0, false, true);
        }
        continue;
      }

      if (storeLike) {
        const facadeHeight = b.kind === 'hotel' ? 1.55 : ioof ? 1.35 : 1.12;
        addBox(b, 'false-front-facade', materials.sidingWood, [0, b.height + facadeHeight * 0.48, frontDepth], [b.width + 0.18, facadeHeight, 0.12], 0, true, true);
        addBox(b, 'false-front-cornice', materials.structuralWood, [0, b.height + facadeHeight * 0.96, frontDepth + 0.025], [b.width + 0.28, 0.12, 0.16], 0, false, true);
        addBox(b, 'false-front-door', materials.structuralWood, [0, 1.02, frontDepth + 0.075], [Math.min(0.95, b.width * 0.21), 1.92, 0.07], 0, false, true);
        if (b.kind === 'hotel') {
          [-0.28, 0.28].forEach((f) => addWindow(b, 'hotel-upper-window', f * b.width, b.height + 0.94, frontDepth + 0.13, Math.min(0.68, b.width * 0.13), 0.48));
        }
      }

      if (!utility) {
        const windowY = Math.min(b.height - 0.52, 1.50);
        [-0.28, 0.28].forEach((f) => addWindow(b, 'front-window', f * b.width, windowY, frontDepth + 0.025, Math.min(0.78, b.width * 0.17), b.kind === 'church' ? 1.0 : 0.68));
        if (b.kind === 'house') {
          addBox(b, 'house-front-door', materials.structuralWood, [0, 0.92, frontDepth + 0.065], [Math.min(0.78, b.width * 0.20), 1.76, 0.075], 0, false, true);
        }
      } else {
        const doorWidth = Math.min(2.0, b.width * 0.60);
        const doorHeight = b.kind === 'shed' ? 1.28 : b.kind === 'industrial' ? 2.0 : 1.72;
        addBox(b, 'utility-doors', materials.structuralWood, [0, doorHeight * 0.5, frontDepth + 0.045], [doorWidth, doorHeight, 0.07], 0, false, true);
      }

      if ((b.kind === 'house' || church) && b.width > 4.1) {
        const porchDepth = church ? 0.92 : 0.78;
        const porchWidth = church ? Math.min(b.width * 0.50, 2.8) : b.width * 0.78;
        addBox(b, church ? 'church-entry-step' : 'house-porch-deck', materials.weatheredWood, [0, 0.26, frontDepth + porchDepth * 0.48], [porchWidth, 0.12, porchDepth], 0, false, true);
        [-1, 1].forEach((side) => addBox(b, church ? 'church-porch-post' : 'house-porch-posts', materials.structuralWood, [side * porchWidth * 0.42, church ? 1.17 : 1.02, frontDepth + porchDepth * 0.82], [0.10, church ? 1.75 : 1.38, 0.10], 0, true, true));
        if (b.kind === 'house') addBox(b, 'house-porch-roof', materials.weatheredWood, [0, 1.86, frontDepth + porchDepth * 0.68], [porchWidth + 0.18, 0.11, porchDepth + 0.16], 0.02, true, true);
      }

      if (b.kind === 'shed') {
        addBox(b, 'shed-lean-to-roof', roofMaterial, [0, roofH, 0], [b.width + 0.18, 0.14, b.depth + 0.22], -0.12, true, true);
      } else {
        const roofSlope = church ? 0.58 : storeLike ? 0.36 : 0.43;
        addBox(b, 'wood-roof-panels', roofMaterial, [-b.width * 0.235, roofH, 0], [b.width * 0.60, 0.15, b.depth + 0.24], roofSlope, true, true);
        addBox(b, 'wood-roof-panels', roofMaterial, [b.width * 0.235, roofH, 0], [b.width * 0.60, 0.15, b.depth + 0.24], -roofSlope, true, true);
        addBox(b, 'roof-ridge-beams', materials.structuralWood, [0, roofH + b.width * 0.105, 0], [0.12, 0.14, b.depth + 0.30], 0, true, true);
        const gableRise = roofRise + b.width * 0.10;
        if (!storeLike) addGable(b, 'wood-gable', bodyMaterial, frontDepth, b.width + 0.015, gableRise);
        addGable(b, 'wood-gable', bodyMaterial, -frontDepth, b.width + 0.015, gableRise);
      }
      
      if (church) {
        addBox(b, 'church-belfry-body', materials.sidingWood, [0, b.height + 1.20, 0], [0.88, 1.30, 0.88], 0, true, true);
        addBox(b, 'church-belfry-opening', materials.structuralWood, [0, b.height + 1.24, frontDepth * 0.18 + 0.48], [0.32, 0.40, 0.055], 0, false, true);
      }
    }

    const dummy = new THREE.Object3D();
    const groupQuaternion = new THREE.Quaternion();
    const localQuaternion = new THREE.Quaternion();
    const worldQuaternion = new THREE.Quaternion();
    const zAxis = new THREE.Vector3(0, 0, 1);
    
    for (const [key, data] of entries) {
      if (!data.boxes.length) continue;
      const geometry = new THREE.BoxGeometry(1, 1, 1);
      const mesh = new THREE.InstancedMesh(geometry, data.material, data.boxes.length);
      mesh.name = `BodieTown:${key}`;
      mesh.castShadow = data.casts;
      mesh.receiveShadow = data.receives;
      mesh.frustumCulled = true;
      data.boxes.forEach((box, i) => {
        dummy.position.set(box.x, box.y, box.z);
        groupQuaternion.setFromAxisAngle(up, box.yaw);
        localQuaternion.setFromAxisAngle(zAxis, box.roll);
        worldQuaternion.copy(groupQuaternion).multiply(localQuaternion);
        dummy.quaternion.copy(worldQuaternion);
        dummy.scale.set(box.sx, box.sy, box.sz);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      built.push({ key, mesh });
    }

    const gableShape = new THREE.Shape();
    gableShape.moveTo(-0.5, 0); gableShape.lineTo(0.5, 0); gableShape.lineTo(0, 1); gableShape.closePath();
    
    for (const [key, data] of gableEntries) {
      if (!data.instances.length) continue;
      const geometry = new THREE.ShapeGeometry(gableShape);
      const material = data.material.clone();
      material.side = THREE.DoubleSide;
      const mesh = new THREE.InstancedMesh(geometry, material, data.instances.length);
      mesh.name = `BodieTown:${key}`;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = true;
      data.instances.forEach((gable, index) => {
        dummy.position.set(gable.x, gable.y, gable.z);
        dummy.rotation.set(0, gable.yaw, 0);
        dummy.scale.set(gable.width, gable.height, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(index, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      built.push({ key, mesh, ownedMaterial: material });
    }

    return built;
  }, [materials]);

  React.useEffect(() => () => {
    batches.forEach(({ mesh, ownedMaterial }) => {
      mesh.geometry.dispose();
      ownedMaterial?.dispose();
    });
  }, [batches]);

  return (
    <group name="BodieMapLockedTownFabric">
      {batches.map(({ key, mesh }, index) => <primitive key={`${key}-${index}`} object={mesh} dispose={null} />)}
      {(() => {
        const church = BODIE_BACKGROUND_BUILDINGS.find((b) => b.kind === 'church');
        if (!church) return null;
        return (
          <group position={[church.x, getBodieGroundHeight(church.x, church.z), church.z]} rotation={[0, church.yaw, 0]}>
            <mesh material={materials.weatheredWood} position={[0, church.height + 2.05, 0]} castShadow>
              <coneGeometry args={[0.52, 0.85, 4]} />
            </mesh>
          </group>
        );
      })()}
      <BodieBuildingSigns materials={materials} />
      <BodieMachinerySite materials={materials} />
      <BodieRedCloudMiningEquipment materials={materials} />
    </group>
  );
}

export function BodieRedCloudMiningEquipment({ materials }: { materials: ReturnType<typeof useBodieMaterials> }) {
  const [mapX, mapZ] = bodieMapToWorld(278, 198); // Head Frame & Machinery annotation
  const p = { x: mapX, z: mapZ };
  const y = getBodieGroundHeight(p.x, p.z);
  return (
    <group position={[p.x, y, p.z]}>
      <mesh material={materials.mineRock} position={[0, 0.08, 0]} receiveShadow>
        <boxGeometry args={[3.0, 0.16, 2.2]} />
      </mesh>
      <mesh material={materials.structuralWood} position={[-0.65, 0.35, -0.12]} rotation={[0, 0.18, 0]} receiveShadow>
        <boxGeometry args={[1.05, 0.34, 0.5]} />
      </mesh>
      <mesh material={materials.rustedIron} position={[0.45, 0.28, 0.32]} rotation={[0, -0.13, 0]} receiveShadow>
        <boxGeometry args={[0.82, 0.28, 0.6]} />
      </mesh>
      <mesh material={materials.castIron} position={[0.9, 0.22, -0.48]} receiveShadow>
        <boxGeometry args={[0.5, 0.22, 0.34]} />
      </mesh>
    </group>
  );
}

export function BodieMachinerySite({ materials }: { materials: ReturnType<typeof useBodieMaterials> }) {
  const [mapX, mapZ] = bodieMapToWorld(191, 393); // Machinery annotation on the western park road
  const p = { x: mapX, z: mapZ };
  const y = getBodieGroundHeight(p.x, p.z);
  return (
    <group position={[p.x, y, p.z]}>
      <mesh material={materials.mineRock} position={[0, 0.11, 0]} receiveShadow>
        <boxGeometry args={[4.2, 0.22, 3.0]} />
      </mesh>
      <mesh material={materials.structuralWood} position={[-0.95, 0.34, 0.05]} rotation={[0, 0, -0.08]} receiveShadow>
        <boxGeometry args={[1.65, 0.42, 0.52]} />
      </mesh>
      <mesh material={materials.castIron} position={[0.15, 0.32, 0.18]} rotation={[0, 0.15, 0]} receiveShadow>
        <boxGeometry args={[1.35, 0.38, 0.65]} />
      </mesh>
      <mesh material={materials.rustedIron} position={[1.08, 0.28, -0.38]} rotation={[0, -0.2, 0]} receiveShadow>
        <boxGeometry args={[0.68, 0.3, 0.42]} />
      </mesh>
    </group>
  );
}

export function BodieSchoolhouse({ materials }: { materials: ReturnType<typeof useBodieMaterials> }) {
  return (
    <group position={[BODIE_SCHOOLHOUSE_POSITION.x, getBodieGroundHeight(BODIE_SCHOOLHOUSE_POSITION.x, BODIE_SCHOOLHOUSE_POSITION.z), BODIE_SCHOOLHOUSE_POSITION.z]} rotation={[0, BODIE_SCHOOLHOUSE_YAW, 0]} scale={0.86 * BODIE_BUILDING_SCALE}>
      <mesh material={materials.structuralWood} position={[0, 0.1, 0]} receiveShadow><boxGeometry args={[7.2, 0.2, 10.2]} /></mesh>
      <mesh material={materials.weatheredWood} position={[0, 0.21, 0]} receiveShadow><boxGeometry args={[7.0, 0.02, 10.0]} /></mesh>
      <mesh material={materials.sidingWood} position={[3.5, 3.0, 0]} castShadow receiveShadow><boxGeometry args={[0.2, 5.6, 10.0]} /></mesh>
      <group position={[0, 3.0, -5.0]}>
        <mesh material={materials.sidingWood} position={[-2.2, 0, 0]} castShadow receiveShadow><boxGeometry args={[2.6, 5.6, 0.2]} /></mesh>
        <mesh material={materials.sidingWood} position={[2.2, 0, 0]} castShadow receiveShadow><boxGeometry args={[2.6, 5.6, 0.2]} /></mesh>
        <mesh material={materials.sidingWood} position={[0, 2.35, 0]} castShadow receiveShadow><boxGeometry args={[1.8, 1.5, 0.2]} /></mesh>
        <mesh material={materials.sidingWood} position={[0, -1.25, 0]} castShadow receiveShadow><boxGeometry args={[1.8, 1.35, 0.2]} /></mesh>
        <mesh material={materials.dustyGlass} position={[0, 0.2, 0]}><planeGeometry args={[1.6, 1.8]} /></mesh>
      </group>
      <mesh material={materials.sidingWood} position={[0, 3.0, 5.0]} castShadow receiveShadow><boxGeometry args={[7.0, 5.6, 0.2]} /></mesh>
      <group position={[-3.5, 3.0, 0]}>
        <mesh material={materials.sidingWood} position={[0, 0, 2.8]} castShadow receiveShadow><boxGeometry args={[0.2, 5.6, 4.4]} /></mesh>
        <mesh material={materials.sidingWood} position={[0, 0, -2.8]} castShadow receiveShadow><boxGeometry args={[0.2, 5.6, 4.4]} /></mesh>
        <mesh material={materials.sidingWood} position={[0, 0.7, 0]} castShadow receiveShadow><boxGeometry args={[0.2, 1.4, 1.2]} /></mesh>
        <mesh material={materials.fadedPaint} position={[0, -1.5, -0.65]}><boxGeometry args={[0.25, 2.6, 0.1]} /></mesh>
        <mesh material={materials.fadedPaint} position={[0, -1.5, 0.65]}><boxGeometry args={[0.25, 2.6, 0.1]} /></mesh>
        <mesh material={materials.fadedPaint} position={[0, 0.75, 0]}><boxGeometry args={[0.25, 0.1, 1.4]} /></mesh>
      </group>
      <group position={[0, 6.25, 0]}>
        <mesh material={materials.sidingWood} position={[0, 0.5, 5.0]}><coneGeometry args={[4.2, 1.6, 4]} /></mesh>
        <mesh material={materials.weatheredWood} position={[-1.9, 0.45, 0]} rotation={[0, 0, 0.45]} castShadow receiveShadow><boxGeometry args={[4.2, 0.15, 10.6]} /></mesh>
        <mesh material={materials.weatheredWood} position={[1.9, 0.45, 0]} rotation={[0, 0, -0.45]} castShadow receiveShadow><boxGeometry args={[4.2, 0.15, 10.6]} /></mesh>
      </group>
      {[-3.4, -1.15, 1.15, 3.4].map((z) => <mesh key={`s-${z}`} material={materials.fadedPaint} position={[-3.63, 4.55, z]}><boxGeometry args={[0.06, 0.86, 0.72]} /></mesh>)}
      {[-3.0, 0, 3.0].map((x) => (
        <React.Fragment key={`w-${x}`}>
          <mesh material={materials.fadedPaint} position={[x, 2.0, -5.13]}><boxGeometry args={[0.78, 0.95, 0.06]} /></mesh>
          <mesh material={materials.fadedPaint} position={[x, 4.35, -5.13]}><boxGeometry args={[0.78, 0.95, 0.06]} /></mesh>
          <mesh material={materials.fadedPaint} position={[x, 2.0, 5.13]}><boxGeometry args={[0.78, 0.95, 0.06]} /></mesh>
          <mesh material={materials.fadedPaint} position={[x, 4.35, 5.13]}><boxGeometry args={[0.78, 0.95, 0.06]} /></mesh>
        </React.Fragment>
      ))}
      <group position={[-2.8, 7.25, 0]}>
        <mesh material={materials.structuralWood} position={[-0.6, 0.8, -0.6]}><boxGeometry args={[0.15, 1.8, 0.15]} /></mesh>
        <mesh material={materials.structuralWood} position={[0.6, 0.8, -0.6]}><boxGeometry args={[0.15, 1.8, 0.15]} /></mesh>
        <mesh material={materials.structuralWood} position={[-0.6, 0.8, 0.6]}><boxGeometry args={[0.15, 1.8, 0.15]} /></mesh>
        <mesh material={materials.structuralWood} position={[0.6, 0.8, 0.6]}><boxGeometry args={[0.15, 1.8, 0.15]} /></mesh>
        <mesh material={materials.rustedIron} position={[0, 1.9, 0]} rotation={[0, 0.785, 0]}><coneGeometry args={[1.2, 0.9, 4]} /></mesh>
        <mesh material={materials.castIron} position={[0, 0.9, 0]}><cylinderGeometry args={[0.15, 0.35, 0.45, 12]} /></mesh>
      </group>
      <group position={[0, 0.2, -4.85]}>
        <mesh material={materials.slateMaterial} position={[0, 1.8, 0]} receiveShadow><boxGeometry args={[4.5, 1.4, 0.06]} /></mesh>
        <mesh material={materials.structuralWood} position={[0, 1.07, 0.05]}><boxGeometry args={[4.6, 0.06, 0.12]} /></mesh>
        <mesh material={materials.structuralWood} position={[0, 0.55, 1.2]} castShadow receiveShadow><boxGeometry args={[1.6, 0.9, 0.8]} /></mesh>
        <mesh material={materials.fadedPaint} position={[0.3, 1.02, 1.2]} userData={{ interactableId: "bodie-schoolhouse-slate" }}><boxGeometry args={[0.35, 0.05, 0.28]} /></mesh>
        <mesh material={materials.castIron} position={[-0.35, 1.05, 1.2]} castShadow userData={{ interactableId: "bodie-surveyor-recording" }}><boxGeometry args={[0.32, 0.12, 0.22]} /></mesh>
      </group>
      <group position={[0, 0.2, 0]}>
        <mesh material={materials.castIron} position={[0, 0.5, 0]} castShadow><cylinderGeometry args={[0.32, 0.4, 0.85, 14]} /></mesh>
        <mesh material={materials.castIron} position={[0, 2.3, 0]}><cylinderGeometry args={[0.09, 0.09, 2.8, 10]} /></mesh>
      </group>
      {[-1.8, 0, 1.8].map((x, colIdx) => [1.8, 3.2, 4.4].map((z, rowIdx) => (
        <group key={`desk-${colIdx}-${rowIdx}`} position={[x, 0.2, z]}>
          <mesh material={materials.weatheredWood} position={[0, 0.68, 0]} castShadow><boxGeometry args={[0.75, 0.04, 0.55]} /></mesh>
          <mesh material={materials.castIron} position={[-0.3, 0.34, 0]}><boxGeometry args={[0.05, 0.68, 0.45]} /></mesh>
          <mesh material={materials.castIron} position={[0.3, 0.34, 0]}><boxGeometry args={[0.05, 0.68, 0.45]} /></mesh>
          <mesh material={materials.weatheredWood} position={[0, 0.42, 0.45]} castShadow><boxGeometry args={[0.7, 0.04, 0.3]} /></mesh>
          {rowIdx === 1 && colIdx === 0 && <mesh material={materials.slateMaterial} position={[0, 0.72, 0]} userData={{ interactableId: "bodie-schoolhouse-slate" }}><boxGeometry args={[0.26, 0.02, 0.2]} /></mesh>}
        </group>
      )))}
    </group>
  );
}

export function BodieResidence({ materials }: { materials: ReturnType<typeof useBodieMaterials> }) {
  return (
    <group position={[BODIE_RESIDENCE_POSITION.x, getBodieGroundHeight(BODIE_RESIDENCE_POSITION.x, BODIE_RESIDENCE_POSITION.z), BODIE_RESIDENCE_POSITION.z]} rotation={[0, BODIE_RESIDENCE_YAW, 0]} scale={BODIE_BUILDING_SCALE}>
      <mesh material={materials.structuralWood} position={[0, 0.15, 0]} receiveShadow><boxGeometry args={[7.2, 0.3, 6.2]} /></mesh>
      <mesh material={materials.weatheredWood} position={[0, 0.31, 0]} receiveShadow><boxGeometry args={[7.0, 0.02, 6.0]} /></mesh>
      <mesh material={materials.sidingWood} position={[-3.5, 1.8, 0]} castShadow receiveShadow><boxGeometry args={[0.2, 3.2, 6.0]} /></mesh>
      <mesh material={materials.sidingWood} position={[0, 1.8, 3.0]} castShadow receiveShadow><boxGeometry args={[7.0, 3.2, 0.2]} /></mesh>
      <mesh material={materials.sidingWood} position={[0, 1.8, -3.0]} castShadow receiveShadow><boxGeometry args={[7.0, 3.2, 0.2]} /></mesh>
      <group position={[3.5, 1.8, 0]}>
        <mesh material={materials.sidingWood} position={[0, 0, 1.8]} castShadow receiveShadow><boxGeometry args={[0.2, 3.2, 2.4]} /></mesh>
        <mesh material={materials.sidingWood} position={[0, 0, -1.8]} castShadow receiveShadow><boxGeometry args={[0.2, 3.2, 2.4]} /></mesh>
        <mesh material={materials.sidingWood} position={[0, 1.2, 0]} castShadow receiveShadow><boxGeometry args={[0.2, 0.8, 1.2]} /></mesh>
      </group>
      <group position={[4.5, 0, 0]}>
        <mesh material={materials.weatheredWood} position={[0, 0.2, 0]} receiveShadow><boxGeometry args={[1.8, 0.1, 6.0]} /></mesh>
        <mesh material={materials.structuralWood} position={[0.8, 1.5, -2.6]}><boxGeometry args={[0.12, 2.6, 0.12]} /></mesh>
        <mesh material={materials.structuralWood} position={[0.8, 1.5, 2.6]}><boxGeometry args={[0.12, 2.6, 0.12]} /></mesh>
        <mesh material={materials.weatheredWood} position={[0, 2.8, 0]} rotation={[0, 0, -0.15]}><boxGeometry args={[2.0, 0.1, 6.2]} /></mesh>
      </group>
      <group position={[0, 3.9, 0]}>
        <mesh material={materials.weatheredWood} position={[0, 0.4, -1.6]} rotation={[0.42, 0, 0]} castShadow receiveShadow><boxGeometry args={[7.4, 0.12, 3.6]} /></mesh>
        <mesh material={materials.weatheredWood} position={[0, 0.4, 1.6]} rotation={[-0.42, 0, 0]} castShadow receiveShadow><boxGeometry args={[7.4, 0.12, 3.6]} /></mesh>
      </group>
      <group position={[-0.5, 0.31, 0]}>
        <mesh material={materials.structuralWood} position={[0, 0.72, 0]} castShadow receiveShadow><cylinderGeometry args={[1.1, 1.1, 0.05, 24]} /></mesh>
        <mesh material={materials.structuralWood} position={[0, 0.36, 0]}><cylinderGeometry args={[0.12, 0.24, 0.72, 12]} /></mesh>
        {[0, 2.09, 4.18].map((angle, idx) => (
          <group key={`chair-${idx}`} position={[Math.cos(angle) * 1.5, 0, Math.sin(angle) * 1.5]} rotation={[0, -angle + Math.PI, 0]}>
            <mesh material={materials.weatheredWood} position={[0, 0.45, 0]} castShadow><boxGeometry args={[0.42, 0.04, 0.42]} /></mesh>
            <mesh material={materials.structuralWood} position={[0, 0.85, 0.18]} castShadow><boxGeometry args={[0.38, 0.75, 0.04]} /></mesh>
          </group>
        ))}
        <mesh material={materials.fadedPaint} position={[-0.35, 0.77, 0]} userData={{ interactableId: "bodie-closure-survey-1943" }}><cylinderGeometry args={[0.16, 0.14, 0.02, 16]} /></mesh>
        <mesh material={materials.fadedPaint} position={[0.35, 0.77, 0]} userData={{ interactableId: "bodie-closure-survey-1943" }}><cylinderGeometry args={[0.16, 0.14, 0.02, 16]} /></mesh>
        <mesh material={materials.structuralWood} position={[-2.8, 0.85, 1.2]} castShadow userData={{ interactableId: "bodie-internal-weathering-sample" }}><boxGeometry args={[0.4, 0.1, 0.28]} /></mesh>
      </group>
    </group>
  );
}

export function BodieMainStreetBuildings({ materials }: { materials: ReturnType<typeof useBodieMaterials> }) {
  const union = BODIE_BACKGROUND_BUILDINGS.find((b) => b.name === 'Miners Union Hall')!;
  const boone = BODIE_BACKGROUND_BUILDINGS.find((b) => b.name === 'Boone Store & Warehouse')!;
  const S = BODIE_BUILDING_SCALE;
  const unionFront = union.depth * S / 2;
  const booneFront = boone.depth * S / 2;

  return (
    <group name="BodieMappedMainStreetLandmarks">
      <group position={[union.x, getBodieGroundHeight(union.x, union.z), union.z]} rotation={[0, union.yaw, 0]}>
        <mesh material={materials.structuralWood} position={[0, 0.12 * S, 0]} receiveShadow>
          <boxGeometry args={[(union.width + 0.12) * S, 0.24 * S, (union.depth + 0.12) * S]} />
        </mesh>
        <mesh material={materials.weatheredWood} position={[0, union.height * S / 2 + 0.20 * S, 0]} castShadow receiveShadow>
          <boxGeometry args={[union.width * S, union.height * S, union.depth * S]} />
        </mesh>
        <mesh material={materials.sidingWood} position={[0, union.height * S + 0.58 * S, unionFront]} castShadow receiveShadow>
          <boxGeometry args={[(union.width + 0.16) * S, 1.15 * S, 0.14 * S]} />
        </mesh>
        <mesh material={materials.structuralWood} position={[0, union.height * S + 1.16 * S, unionFront + 0.025 * S]}>
          <boxGeometry args={[(union.width + 0.28) * S, 0.12 * S, 0.16 * S]} />
        </mesh>
        {/* Keep door/window dimensions human-sized while moving them to the enlarged facade. */}
        <mesh material={materials.structuralWood} position={[0, 0.97, unionFront + 0.055]}>
          <boxGeometry args={[0.82, 1.82, 0.07]} />
        </mesh>
        {[-0.30, 0.30].map((f) => (
          <mesh key={`union-window-${f}`} material={materials.fadedPaint} position={[f * union.width * S, 1.55, unionFront + 0.06]}>
            <boxGeometry args={[0.62, 0.72, 0.045]} />
          </mesh>
        ))}
        <mesh material={materials.rustedIron} position={[0, (union.height + 0.03) * S, 0]} castShadow>
          <boxGeometry args={[(union.width + 0.16) * S, 0.14 * S, (union.depth + 0.2) * S]} />
        </mesh>
      </group>

      <group position={[boone.x, getBodieGroundHeight(boone.x, boone.z), boone.z]} rotation={[0, boone.yaw, 0]}>
        <mesh material={materials.structuralWood} position={[0, 0.12 * S, 0]} receiveShadow>
          <boxGeometry args={[(boone.width + 0.12) * S, 0.24 * S, (boone.depth + 0.12) * S]} />
        </mesh>
        <mesh material={materials.weatheredWood} position={[0, boone.height * S / 2 + 0.20 * S, 0]} castShadow receiveShadow>
          <boxGeometry args={[boone.width * S, boone.height * S, boone.depth * S]} />
        </mesh>
        <mesh material={materials.sidingWood} position={[0, boone.height * S + 0.55 * S, booneFront]} castShadow>
          <boxGeometry args={[(boone.width + 0.18) * S, 1.08 * S, 0.14 * S]} />
        </mesh>
        <mesh material={materials.structuralWood} position={[0, boone.height * S + 1.10 * S, booneFront + 0.025 * S]}>
          <boxGeometry args={[(boone.width + 0.30) * S, 0.12 * S, 0.16 * S]} />
        </mesh>
        <mesh material={materials.structuralWood} position={[0, 0.94, booneFront + 0.055]}>
          <boxGeometry args={[0.82, 1.78, 0.07]} />
        </mesh>
        {[-0.28, 0.28].map((f) => (
          <mesh key={`boone-window-${f}`} material={materials.dustyGlass} position={[f * boone.width * S, 1.45, booneFront + 0.045]}>
            <boxGeometry args={[0.72, 0.66, 0.035]} />
          </mesh>
        ))}
        <mesh material={materials.rustedIron} position={[0, (boone.height + 0.03) * S, 0]} castShadow>
          <boxGeometry args={[(boone.width + 0.18) * S, 0.13 * S, (boone.depth + 0.2) * S]} />
        </mesh>
      </group>
    </group>
  );
}

export function BodieMiningSilhouette({ materials }: { materials: ReturnType<typeof useBodieMaterials> }) {
  const mill = BODIE_BACKGROUND_BUILDINGS.find((b) => b.name === 'Standard Stamp Mill')!;
  const { x, z, width, depth, height, yaw } = mill;
  const baseY = getBodieGroundHeight(x, z);
  return (
    <group position={[x, baseY, z]} rotation={[0, yaw, 0]} scale={BODIE_BUILDING_SCALE} name="BodieStandardStampMill">
      <mesh material={materials.millSiding} position={[0, height * 0.39, 0]} castShadow receiveShadow><boxGeometry args={[width, height * 0.78, depth]} /></mesh>
      <mesh material={materials.millRoof} position={[-width * 0.18, height * 0.88, 0]} rotation={[0, 0, 0.40]} castShadow><boxGeometry args={[width * 0.58, 0.18, depth + 0.5]} /></mesh>
      <mesh material={materials.millRoof} position={[width * 0.18, height * 0.88, 0]} rotation={[0, 0, -0.40]} castShadow><boxGeometry args={[width * 0.58, 0.18, depth + 0.5]} /></mesh>
      <mesh material={materials.millSiding} position={[-width * 0.59, height * 0.18, depth * 0.12]} castShadow receiveShadow><boxGeometry args={[width * 0.38, height * 0.43, depth * 0.32]} /></mesh>
      <mesh material={materials.millRoof} position={[-width * 0.59, height * 0.40, depth * 0.12]} rotation={[0, 0, 0.15]} castShadow><boxGeometry args={[width * 0.41, 0.14, depth * 0.34]} /></mesh>
      <mesh material={materials.millSiding} position={[width * 0.59, height * 0.15, -depth * 0.12]} castShadow receiveShadow><boxGeometry args={[width * 0.32, height * 0.35, depth * 0.28]} /></mesh>
      <mesh material={materials.millRoof} position={[width * 0.59, height * 0.33, -depth * 0.12]} castShadow><boxGeometry args={[width * 0.35, 0.14, depth * 0.3]} /></mesh>
      <mesh material={materials.castIron} position={[0, height * 0.98, 0]}><cylinderGeometry args={[0.45, 0.62, 2.5, 10]} /></mesh>
      <mesh material={materials.rustedIron} position={[-width * 0.52, height * 0.70, -depth * 0.12]} castShadow><cylinderGeometry args={[0.48, 0.64, height * 1.25, 10]} /></mesh>
    </group>
  );
}

type BodieVegetationKind = "grassWide" | "sagebrush" | "grassLod";
type BodieVegetationInstance = { x: number; y: number; z: number; yaw: number; scale: number; heightStretch: number; tint: number; };

const BODIE_VEGETATION_ASSETS: Record<BodieVegetationKind, string> = {
  grassWide: "/objects/case02/vegetation/realistics_grass_06.glb",
  sagebrush: "/objects/case02/vegetation/realistic_hd_rosemary_willow_1499.glb",
  grassLod: "/objects/case02/vegetation/dry_realistic_grass_lods_1.glb",
};

function makeBodieVegetationInstances(): Record<BodieVegetationKind, BodieVegetationInstance[]> {
  const output: Record<BodieVegetationKind, BodieVegetationInstance[]> = { grassWide: [], sagebrush: [], grassLod: [] };
  let seed = 0x71b0d1e;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  
  const buildings = [
    ...BODIE_BACKGROUND_BUILDINGS.map((b) => ({
      x: b.x, z: b.z, width: b.width * BODIE_BUILDING_SCALE, depth: b.depth * BODIE_BUILDING_SCALE, turn: b.yaw
    })),
    { x: BODIE_SCHOOLHOUSE_POSITION.x, z: BODIE_SCHOOLHOUSE_POSITION.z, width: 6.5 * BODIE_BUILDING_SCALE, depth: 9.2 * BODIE_BUILDING_SCALE, turn: BODIE_SCHOOLHOUSE_YAW },
    { x: BODIE_RESIDENCE_POSITION.x, z: BODIE_RESIDENCE_POSITION.z, width: 10.8 * BODIE_BUILDING_SCALE, depth: 6.2 * BODIE_BUILDING_SCALE, turn: BODIE_RESIDENCE_YAW },
  ];

  const insideBuildingClearance = (x: number, z: number, extra = 0.42) => buildings.some((b) => {
    const dx = x - b.x; const dz = z - b.z;
    const c = Math.cos(b.turn); const s = Math.sin(b.turn);
    const localX = dx * c - dz * s; const localZ = dx * s + dz * c;
    return Math.abs(localX) < b.width / 2 + extra && Math.abs(localZ) < b.depth / 2 + extra;
  });

  const add = (kind: BodieVegetationKind, x: number, z: number, scale: number) => {
    if (isNearBodieRoad(x, z, 1.35)) return false;
    if (insideBuildingClearance(x, z)) return false;
    if (Math.abs(x - BODIE_ARRIVAL_POSITION.x) < 5.0 && Math.abs(z - BODIE_ARRIVAL_POSITION.z) < 6.0) return false;
    output[kind].push({ x, y: getBodieGroundHeight(x, z), z, yaw: rnd() * Math.PI * 2, scale, heightStretch: 0.6 + rnd() * 1.2, tint: 0.88 + rnd() * 0.22 });
    return true;
  };

  const broadTargets: Record<BodieVegetationKind, number> = { grassWide: 1800, sagebrush: 450, grassLod: 2200 };
  const edgeTargets: Record<BodieVegetationKind, number> = { grassWide: 800, sagebrush: 200, grassLod: 900 };
  const scaleRange: Record<BodieVegetationKind, [number, number]> = {
    grassWide: [0.015, 0.045], sagebrush: [0.45, 1.15], grassLod: [0.10, 0.32],
  };
  const kinds: BodieVegetationKind[] = ["grassWide", "sagebrush", "grassLod"];

  for (const kind of kinds) {
    let attempts = 0;
    while (output[kind].length < broadTargets[kind] && attempts < broadTargets[kind] * 18) {
      attempts++;
      const [minScale, maxScale] = scaleRange[kind];
      add(kind, -165 + rnd() * 330, -190 + rnd() * 340, minScale + rnd() * (maxScale - minScale));
    }
  }

  for (const kind of kinds) {
    let accepted = 0; let attempts = 0;
    while (accepted < edgeTargets[kind] && attempts < edgeTargets[kind] * 35) {
      attempts++;
      const b = buildings[Math.floor(rnd() * buildings.length)];
      const side = Math.floor(rnd() * 4);
      const gap = 0.65 + rnd() * 2.2;
      const alongX = (rnd() - 0.5) * Math.max(0.8, b.width - 1.0);
      const alongZ = (rnd() - 0.5) * Math.max(0.8, b.depth - 1.0);
      let localX = alongX; let localZ = alongZ;
      if (side === 0) localX = -b.width / 2 - gap;
      else if (side === 1) localX = b.width / 2 + gap;
      else if (side === 2) localZ = -b.depth / 2 - gap;
      else localZ = b.depth / 2 + gap;
      const c = Math.cos(b.turn); const s = Math.sin(b.turn);
      const x = b.x + localX * c + localZ * s;
      const z = b.z - localX * s + localZ * c;
      const [minScale, maxScale] = scaleRange[kind];
      if (add(kind, x, z, minScale + rnd() * (maxScale - minScale))) accepted++;
    }
  }
  return output;
}

function addBodieWindToMaterial(material: THREE.Material, localPlantHeight: number) {
  const safeHeight = Math.max(localPlantHeight, 0.001);
  const originalOnBeforeCompile = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    originalOnBeforeCompile(shader, renderer);
    shader.uniforms.uBodieWindTime = { value: 0 };
    material.userData.bodieWindTimeUniform = shader.uniforms.uBodieWindTime;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uBodieWindTime;\n' + COHERENT_WIND_GLSL);
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
       float bodiePlantHeight = ${safeHeight.toFixed(4)};
       float bodieLocalHeight = clamp(transformed.y / bodiePlantHeight, 0.0, 1.0);
       float bodieTipWeight = pow(smoothstep(0.04, 0.92, bodieLocalHeight), 1.65);
       float bodieInstanceScale = length(instanceMatrix[1].xyz);
       float bodiePhase = instanceMatrix[3].x * 0.173 + instanceMatrix[3].z * 0.119 + bodiePlantHeight * 0.37;
       float bodieGustA = sin(uBodieWindTime * 0.76 + bodiePhase);
       float bodieGustB = sin(uBodieWindTime * 1.13 + bodiePhase * 1.71);
       float bodieGustC = sin(uBodieWindTime * 0.39 + bodiePhase * 0.63);
       float bodieWindAmplitude = bodiePlantHeight * bodieInstanceScale * 0.115 * bodieTipWeight * photographicWindGust((modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz, uBodieWindTime);
       vec3 bodieWindWorldOffset = vec3(
         bodieWindAmplitude * (0.72 * bodieGustA + 0.20 * bodieGustB),
         0.0,
         bodieWindAmplitude * (0.42 * bodieGustA + 0.24 * bodieGustC)
       );
       vec3 bodieWindViewOffset = mat3(viewMatrix) * bodieWindWorldOffset;
       gl_Position = projectionMatrix * (mvPosition + vec4(bodieWindViewOffset, 0.0));`
    );
  };
  material.customProgramCacheKey = () => `bodie-instanced-wind-v2-${safeHeight.toFixed(3)}`;
}

function addBodieAridFloraShader(material: THREE.Material, plantHeight: number) {
  if (!(material instanceof THREE.MeshStandardMaterial)) return;
  if (material.userData.bodieAridFloraApplied) return;
  material.userData.bodieAridFloraApplied = true;

  const safeHeight = Math.max(plantHeight, 0.001);
  const previousCompile = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    if (previousCompile) previousCompile(shader, renderer);

    shader.uniforms.uBodiePlantHeight = { value: safeHeight };
    if (!shader.fragmentShader.includes('varying float vBodieRootY;')) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>', '#include <common>\nvarying float vBodieRootY;',
      );
    }

    if (!shader.vertexShader.includes('uniform float uBodiePlantHeight')) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>
        uniform float uBodiePlantHeight;
        varying float vBodieRootY;`,
      );
      (material as any).userData.uBodiePlantHeight = shader.uniforms.uBodiePlantHeight;
    }

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vBodieRootY = clamp(transformed.y / uBodiePlantHeight, 0.0, 1.0);
      {
        float tip = pow(vBodieRootY, 6.0);
        float jitter = sin(uBodieWindTime * 9.0 + position.x * 11.0 + position.z * 5.2 + instanceMatrix[3].x * 7.0) * 0.5
                    + cos(uBodieWindTime * 7.5 + position.z * 9.0 - position.x * 6.0 + instanceMatrix[3].z * 8.0) * 0.5;
        transformed += objectNormal * tip * (jitter * 0.005 + 0.002);
      }
      `,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float rootSkirt = 1.0 - smoothstep(0.0, 0.25, vBodieRootY);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.478, 0.435, 0.365), rootSkirt * 0.95);
      `,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
      {
        vec3 N = normalize(normal);
        float graze = 1.0 - clamp(dot(N, geometryViewDir), 0.0, 1.0);
        vec3 sheen = pow(graze, 2.8) * vec3(0.78, 0.82, 0.72) * 0.24;
        float directLum = max(reflectedLight.directDiffuse.r, max(reflectedLight.directDiffuse.g, reflectedLight.directDiffuse.b));
        if (directLum > 0.02) {
          reflectedLight.directDiffuse += sheen * directLum * 0.18;
        }
      }
      `,
    );
  };

  material.customProgramCacheKey = () => `bodie-arid-flora-v1-${safeHeight.toFixed(3)}`;
  material.needsUpdate = true;
}

function useBodieVegetationBatch(kind: BodieVegetationKind, instances: BodieVegetationInstance[]) {
  const gltf = useGLTF(BODIE_VEGETATION_ASSETS[kind]);
  return useMemo(() => {
    const sourceMeshes: THREE.Mesh[] = [];
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((object) => {
      if (object instanceof THREE.Mesh && object.geometry && !Array.isArray(object.material)) {
        sourceMeshes.push(object);
      }
    });
    if (sourceMeshes.length === 0 || instances.length === 0) return [] as THREE.InstancedMesh[];

    const CELL_SIZE = 64;
    const cells = new Map<string, BodieVegetationInstance[]>();
    for (const item of instances) {
      const cellX = Math.floor(item.x / CELL_SIZE);
      const cellZ = Math.floor(item.z / CELL_SIZE);
      const key = `${cellX}:${cellZ}`;
      const cell = cells.get(key) ?? [];
      cell.push(item);
      cells.set(key, cell);
    }

    const result: THREE.InstancedMesh[] = [];
    for (const source of sourceMeshes) {
      const geometry = source.geometry.clone();
      geometry.applyMatrix4(source.matrixWorld);
      geometry.computeBoundingBox();
      const bounds = geometry.boundingBox;
      if (bounds) {
        const centerX = (bounds.min.x + bounds.max.x) * 0.5;
        const centerZ = (bounds.min.z + bounds.max.z) * 0.5;
        geometry.translate(-centerX, -bounds.min.y, -centerZ);
      }
      geometry.computeBoundingSphere();
      const plantHeight = Math.max(geometry.boundingBox?.max.y ?? 1, 0.001);
      const material = Array.isArray(source.material)
        ? source.material.map((sourceMaterial) => {
            const clonedMaterial = sourceMaterial.clone();
            clonedMaterial.side = THREE.DoubleSide;
            addBodieWindToMaterial(clonedMaterial, plantHeight);
            addBodieAridFloraShader(clonedMaterial, plantHeight);
            return clonedMaterial;
          })
        : source.material.clone();
      if (!Array.isArray(material)) {
        material.side = THREE.DoubleSide;
        addBodieWindToMaterial(material, plantHeight);
        addBodieAridFloraShader(material, plantHeight);
      }
      const dummy = new THREE.Object3D();
      const color = new THREE.Color();

      for (const [cellKey, cellInstances] of cells) {
        const batch = new THREE.InstancedMesh(geometry, material, cellInstances.length);
        batch.name = `BodieVegetation_${kind}_${cellKey}`;
        batch.castShadow = false;
        batch.receiveShadow = false;
        batch.frustumCulled = true;
        batch.instanceMatrix.setUsage(THREE.StaticDrawUsage);
        cellInstances.forEach((item, index) => {
          dummy.position.set(item.x, item.y, item.z);
          dummy.rotation.set(0, item.yaw, 0);
          dummy.scale.set(item.scale, item.scale * item.heightStretch, item.scale);
          dummy.updateMatrix();
          batch.setMatrixAt(index, dummy.matrix);
          if (kind === "sagebrush") {
            color.setRGB(0.42, 0.45, 0.39).multiplyScalar(item.tint * 0.78);
          } else if (kind === "grassWide" || kind === "grassLod") {
            color.setRGB(0.34, 0.31, 0.24).multiplyScalar(item.tint * 0.62);
          } else {
            color.setScalar(item.tint);
          }
          batch.setColorAt(index, color);
        });
        batch.instanceMatrix.needsUpdate = true;
        if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
        batch.computeBoundingBox();
        batch.computeBoundingSphere();
        result.push(batch);
      }
    }
    return result;
  }, [gltf.scene, instances, kind]);
}

export function BodieSagebrushScatter({ materials: _materials }: { materials: ReturnType<typeof useBodieMaterials> }) {
  const instances = useMemo(() => makeBodieVegetationInstances(), []);
  const grassWide = useBodieVegetationBatch("grassWide", instances.grassWide);
  const sagebrush = useBodieVegetationBatch("sagebrush", instances.sagebrush);
  const grassLod = useBodieVegetationBatch("grassLod", instances.grassLod);
  const batches = useMemo(() => [...grassWide, ...sagebrush, ...grassLod], [grassWide, sagebrush, grassLod]);
  const windMaterials = useMemo(() => {
    const unique = new Set<THREE.Material>();
    batches.forEach((batch) => {
      const list = Array.isArray(batch.material) ? batch.material : [batch.material];
      list.forEach((material) => unique.add(material));
    });
    return Array.from(unique);
  }, [batches]);

  useFrame((state) => {
    const time = state.clock.elapsedTime;
    for (const material of windMaterials) {
      const uniform = material.userData.bodieWindTimeUniform as { value: number } | undefined;
      if (uniform) uniform.value = time;
    }
  });

  React.useEffect(() => () => {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    batches.forEach((batch) => {
      geometries.add(batch.geometry);
      const list = Array.isArray(batch.material) ? batch.material : [batch.material];
      list.forEach((material) => materials.add(material));
      try {
        (batch as unknown as { dispose?: () => void }).dispose?.();
      } catch {}
    });
    geometries.forEach((geometry) => {
      try { geometry.dispose(); } catch {}
    });
    materials.forEach((material) => {
      try { material.dispose(); } catch {}
    });
    batches.length = 0;
    grassWide.length = 0;
    sagebrush.length = 0;
    grassLod.length = 0;
    instances.grassWide.length = 0;
    instances.sagebrush.length = 0;
    instances.grassLod.length = 0;
  }, [batches, grassWide, sagebrush, grassLod, instances]);

  return <group name="BodieVegetationScatter">{batches.map((batch, index) => <primitive key={`${batch.name}-${index}`} object={batch} dispose={null} />)}</group>;
}

useGLTF.preload(BODIE_VEGETATION_ASSETS.grassWide);
useGLTF.preload(BODIE_VEGETATION_ASSETS.sagebrush);
useGLTF.preload(BODIE_VEGETATION_ASSETS.grassLod);

export function BodieReturnVehicle({ materials: _materials, onReturn }: { materials: ReturnType<typeof useBodieMaterials>; onReturn: () => void; }) {
  const { scene } = useGLTF("/objects/case01/victorian_street_lamp.glb");
  const lampScene = useMemo(() => {
    const clone = scene.clone(true);
    clone.userData.isSharedAsset = true;
    clone.userData.sharedAssetPath = "/objects/case01/victorian_street_lamp.glb";
    clone.traverse((child) => {
      child.userData.isSharedAsset = true;
      child.userData.sharedAssetPath = "/objects/case01/victorian_street_lamp.glb";
    });
    return clone;
  }, [scene]);
  const bounds = useMemo(() => {
    lampScene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(lampScene);
    const center = box.getCenter(new THREE.Vector3());
    return {
      minY: Number.isFinite(box.min.y) ? box.min.y : 0,
      maxY: Number.isFinite(box.max.y) ? box.max.y : 0,
      centerX: Number.isFinite(center.x) ? center.x : 0,
      centerZ: Number.isFinite(center.z) ? center.z : 0,
    };
  }, [lampScene]);

  const sourceHeight = Math.max(bounds.maxY - bounds.minY, 0.001);
  const scale = 3.5 / sourceHeight;

  React.useEffect(() => {
    if (scene) {
      scene.userData.isSharedAsset = true;
      scene.userData.sharedAssetPath = "/objects/case01/victorian_street_lamp.glb";
      scene.traverse((child) => {
        child.userData.isSharedAsset = true;
        child.userData.sharedAssetPath = "/objects/case01/victorian_street_lamp.glb";
      });
    }
  }, [scene]);

  React.useEffect(() => {
    lampScene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.castShadow = true;
      object.receiveShadow = true;
    });
  }, [lampScene]);

  const x = BODIE_ARRIVAL_POSITION.x;
  const z = BODIE_ARRIVAL_POSITION.z;

  return (
    <group name="bodie-victorian-return-lamp" position={[x, getBodieGroundHeight(x, z), z]} userData={{ interactableId: "bodie-return-vehicle", bodieSpawnLandmark: true }}>
      <group position={[-bounds.centerX * scale, -bounds.minY * scale, -bounds.centerZ * scale]} scale={scale}>
        <primitive object={lampScene} dispose={null} />
      </group>
      <pointLight position={[0, 2.65, 0]} color="#ffbf72" intensity={8} distance={22} decay={2} castShadow={false} />
      <mesh position={[0, 2.68, 0]}><sphereGeometry args={[0.075, 12, 8]} /><meshBasicMaterial color="#ffe0a0" toneMapped={false} /></mesh>
      <mesh position={[0, 1.65, 0]} onClick={onReturn} userData={{ interactableId: "bodie-return-vehicle" }}><cylinderGeometry args={[0.85, 0.85, 3.3, 12]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
    </group>
  );
}

useGLTF.preload("/objects/case01/victorian_street_lamp.glb");
