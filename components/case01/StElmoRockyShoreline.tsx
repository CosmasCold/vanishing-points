"use client";

import * as THREE from "three";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import {
  stElmoTerrainHeight,
  stElmoTerrainSlope,
  applyStElmoMossShader,
  evalTrailAt,
  type StElmoMossMaps,
} from "./StElmoLocationTerrain";

export const SHORELINE_BOULDER_PATHS = {
  boulder: "/objects/case01/forest_boulder_runtime.glb",
  mossy: "/objects/case01/forest_boulder_runtime.glb",
} as const;

// [OPTIMIZATION: On-demand load] 
// Mossy shoreline rocks intentionally use the same stable boulder geometry.
// Moss is supplied by the material/shader, not a separate malformed GLB.

export const OCEAN_SURFACE_Y = -6.48;

export interface ShorelineRockPlacement {
  x: number;
  baseY: number;
  z: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  scale: number;
  pitch: number;
  yaw: number;
  roll: number;
  buryDepth: number;
  kind: "boulder" | "mossy";
  castShadow: boolean;
  wetnessTier: "dry" | "damp" | "wet";
  mossTier: number;
  typology: "bedrock" | "ridge" | "shelf" | "cliff" | "breaker" | "talus";
  sector: string;
}

function seededPRNG(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Matches the CURRENT St. Elmo coastal bluff geometry rather than inventing a
 * short generic shoreline band. The cliff toe varies along X in the terrain
 * source, so the rock system uses the same measured section points.
 */
const CURRENT_CLIFF_SECTIONS = [
  { x: -110, topY: 0.00, topZ: 19.55, toeY: -6.58, toeZ: 31.8 },
  { x: -82, topY: 0.08, topZ: 19.78, toeY: -6.62, toeZ: 34.0 },
  { x: -54, topY: -0.03, topZ: 19.62, toeY: -6.57, toeZ: 32.4 },
  { x: -27, topY: 0.05, topZ: 19.72, toeY: -6.63, toeZ: 34.6 },
  { x: 0, topY: 0.00, topZ: 19.58, toeY: -6.60, toeZ: 33.0 },
  { x: 27, topY: 0.06, topZ: 19.76, toeY: -6.64, toeZ: 35.0 },
  { x: 54, topY: -0.02, topZ: 19.60, toeY: -6.59, toeZ: 32.6 },
  { x: 82, topY: 0.07, topZ: 19.80, toeY: -6.63, toeZ: 34.3 },
  { x: 110, topY: 0.00, topZ: 19.55, toeY: -6.57, toeZ: 31.7 },
];

function currentCliffSectionAtX(x: number) {
  if (x <= CURRENT_CLIFF_SECTIONS[0].x) return CURRENT_CLIFF_SECTIONS[0];
  if (x >= CURRENT_CLIFF_SECTIONS[CURRENT_CLIFF_SECTIONS.length - 1].x) {
    return CURRENT_CLIFF_SECTIONS[CURRENT_CLIFF_SECTIONS.length - 1];
  }

  for (let i = 0; i < CURRENT_CLIFF_SECTIONS.length - 1; i += 1) {
    const a = CURRENT_CLIFF_SECTIONS[i];
    const b = CURRENT_CLIFF_SECTIONS[i + 1];
    if (x >= a.x && x <= b.x) {
      const t = (x - a.x) / (b.x - a.x);
      return {
        x,
        topY: THREE.MathUtils.lerp(a.topY, b.topY, t),
        topZ: THREE.MathUtils.lerp(a.topZ, b.topZ, t),
        toeY: THREE.MathUtils.lerp(a.toeY, b.toeY, t),
        toeZ: THREE.MathUtils.lerp(a.toeZ, b.toeZ, t),
      };
    }
  }

  return CURRENT_CLIFF_SECTIONS[4];
}

export function getCoastalSurfaceInfo(x: number, z: number): {
  surfaceY: number;
  slope: number;
  pitch: number;
  roll: number;
  zone: "inland" | "cliff_lip" | "cliff_face" | "shelf" | "ocean";
} {
  const section = currentCliffSectionAtX(x);
  const lipY = stElmoTerrainHeight(x, 19.2) - 0.05;

  if (z <= 19.5) {
    const y = stElmoTerrainHeight(x, z) - 0.05;
    const { slope, dhdx, dhdz } = stElmoTerrainSlope(x, z);
    const pitch = -dhdz * 0.40;
    const roll = dhdx * 0.40;
    const zone = z > 18.0 ? "cliff_lip" : "inland";
    return { surfaceY: y, slope, pitch, roll, zone };
  }

  // The CURRENT cliff continues all the way to its irregular toe at ~32–35m Z.
  // This is the key correction that keeps shoreline rocks on the actual landform.
  if (z <= section.toeZ) {
    const t = Math.max(0, Math.min(1, (z - 19.5) / (section.toeZ - 19.5)));
    const y = lipY * (1.0 - t) + section.toeY * t;
    const pitch = Math.atan2(section.toeY - lipY, section.toeZ - 19.5);
    const roll = Math.sin(x * 0.08) * 0.08;
    const zone = t < 0.10 ? "cliff_lip" : "cliff_face";
    return { surfaceY: y, slope: Math.abs(Math.tan(pitch)), pitch, roll, zone };
  }

  // Beyond the actual cliff toe, rocks sit at the ocean surface and are only
  // exposed where their own low-profile geometry rises above it.
  return { surfaceY: OCEAN_SURFACE_Y, slope: 0.0, pitch: 0.0, roll: 0.0, zone: "ocean" };
}

/**
 * Builds the dense, cohesive rocky coastal landscape across the 280-meter ocean frontage.
 * Engineered as COMPOUND GEOLOGICAL FORMATIONS (multi-instance interlocking bedrock masses,
 * stepped rock shelves, talus chutes, cliff face crags, and emergent ocean breakers).
 */
export function makeDenseShorelinePlacements(): ShorelineRockPlacement[] {
  const random = seededPRNG(0x4B9E21);
  const placements: ShorelineRockPlacement[] = [];

  function isValidPlacement(x: number, z: number): boolean {
    const trail = evalTrailAt(x, z);
    if (trail.inPath || trail.signedDistToEdge > -0.50) return false;
    // Current lighthouse apron clearing. The tower has moved inland to
    // [13.1564, 3.8986], so do not preserve the old lighthouse void at [0, 10.5].
    if ((x - 13.1564) ** 2 + (z - 3.8986) ** 2 < 8.5 * 8.5) return false;
    // House clearing
    if (x > -13.5 && x < 13.5 && z > -18 && z < 6) return false;
    // Shed clearing
    if ((x - 30) ** 2 + (z + 31) ** 2 < 7.5 * 7.5) return false;
    return true;
  }

  // Definition of 38 Compound Geological Formations across the 5 coastal sectors
  const formationSpecs: {
    name: string;
    type: "bedrock_mass" | "stepped_shelf" | "talus_chute" | "cliff_cascade" | "sea_breaker_stack";
    cx: number;
    cz: number;
    rx: number;
    rz: number;
    strikeAngle: number;
    sector: string;
  }[] = [
    // -------------------------------------------------------------------------
    // 1. WEST HEADLAND & WEST HILL CHUTES (x: -140 to -65)
    // -------------------------------------------------------------------------
    { name: "West Hill Upper Chute", type: "talus_chute", cx: -115, cz: -3, rx: 16, rz: 12, strikeAngle: -0.65, sector: "West Headland" },
    { name: "West Hill Mid Ribs", type: "bedrock_mass", cx: -98, cz: 2, rx: 14, rz: 10, strikeAngle: -0.45, sector: "West Headland" },
    { name: "West Headland High Ridge", type: "bedrock_mass", cx: -132, cz: 12, rx: 18, rz: 11, strikeAngle: -0.85, sector: "West Headland" },
    { name: "West Headland Lower Ridge", type: "bedrock_mass", cx: -108, cz: 14, rx: 16, rz: 10, strikeAngle: -0.60, sector: "West Headland" },
    { name: "West Headland Stepped Shelf", type: "stepped_shelf", cx: -120, cz: 17, rx: 16, rz: 8, strikeAngle: -0.50, sector: "West Headland" },
    { name: "West Cliff Face Cascade A", type: "cliff_cascade", cx: -126, cz: 21.5, rx: 14, rz: 6, strikeAngle: -0.70, sector: "West Headland" },
    { name: "West Cliff Face Cascade B", type: "cliff_cascade", cx: -106, cz: 21.8, rx: 14, rz: 6, strikeAngle: -0.55, sector: "West Headland" },
    { name: "West Shoreline Breaker Stack A", type: "sea_breaker_stack", cx: -128, cz: 30, rx: 14, rz: 8, strikeAngle: -0.60, sector: "West Headland" },
    { name: "West Shoreline Breaker Stack B", type: "sea_breaker_stack", cx: -110, cz: 31, rx: 14, rz: 8, strikeAngle: -0.50, sector: "West Headland" },

    // -------------------------------------------------------------------------
    // 2. WESTERN COVE & SLOPE (x: -65 to -20)
    // -------------------------------------------------------------------------
    { name: "Western Cove Upper Slabs", type: "bedrock_mass", cx: -54, cz: 4, rx: 15, rz: 9, strikeAngle: 0.40, sector: "Western Cove" },
    { name: "Western Cove Mid Shelf", type: "stepped_shelf", cx: -38, cz: 7, rx: 14, rz: 8, strikeAngle: 0.30, sector: "Western Cove" },
    { name: "Western Cove Rim Bedrock", type: "bedrock_mass", cx: -58, cz: 15, rx: 16, rz: 10, strikeAngle: 0.35, sector: "Western Cove" },
    { name: "Western Cove Cliff Lip Shelf", type: "stepped_shelf", cx: -42, cz: 16.5, rx: 15, rz: 7, strikeAngle: 0.25, sector: "Western Cove" },
    { name: "Western Cove Cliff Cascade", type: "cliff_cascade", cx: -50, cz: 21.6, rx: 13, rz: 6, strikeAngle: 0.30, sector: "Western Cove" },
    { name: "Western Cove Shelf Crags", type: "stepped_shelf", cx: -44, cz: 25.0, rx: 14, rz: 6, strikeAngle: 0.25, sector: "Western Cove" },
    { name: "Western Cove Breakers", type: "sea_breaker_stack", cx: -46, cz: 30.5, rx: 15, rz: 8, strikeAngle: 0.35, sector: "Western Cove" },
    { name: "Western Cove Skerries", type: "sea_breaker_stack", cx: -32, cz: 32.0, rx: 12, rz: 7, strikeAngle: 0.20, sector: "Western Cove" },

    // -------------------------------------------------------------------------
    // 3. CENTRAL LOOKOUT, BLUFF & RAILING LEDGES (x: -20 to 25)
    // -------------------------------------------------------------------------
    { name: "Central Lookout West Flank", type: "bedrock_mass", cx: -17, cz: 13.5, rx: 12, rz: 9, strikeAngle: 0.15, sector: "Central Lookout" },
    { name: "Central Lookout East Flank", type: "bedrock_mass", cx: 18, cz: 13.5, rx: 12, rz: 9, strikeAngle: -0.15, sector: "Central Lookout" },
    { name: "Central Cliff Rail Lip Slabs", type: "stepped_shelf", cx: -3, cz: 19.2, rx: 18, rz: 5, strikeAngle: 0.0, sector: "Central Lookout" },
    { name: "Central Cliff Face Cascade", type: "cliff_cascade", cx: 0, cz: 21.8, rx: 16, rz: 6, strikeAngle: 0.05, sector: "Central Lookout" },
    { name: "Central Shoreline Shelf", type: "stepped_shelf", cx: 2, cz: 25.2, rx: 16, rz: 6, strikeAngle: 0.0, sector: "Central Lookout" },
    { name: "Central Lookout Breaker Reef A", type: "sea_breaker_stack", cx: -12, cz: 31, rx: 16, rz: 8, strikeAngle: 0.10, sector: "Central Lookout" },
    { name: "Central Lookout Breaker Reef B", type: "sea_breaker_stack", cx: 15, cz: 31.5, rx: 15, rz: 8, strikeAngle: -0.10, sector: "Central Lookout" },

    // -------------------------------------------------------------------------
    // 4. EAST-CENTRAL TERRACE & SLOPE (x: 25 to 80)
    // -------------------------------------------------------------------------
    { name: "East-Central Upper Ribs", type: "bedrock_mass", cx: 36, cz: 5, rx: 14, rz: 9, strikeAngle: -0.30, sector: "East-Central" },
    { name: "East-Central Mid Shelf", type: "stepped_shelf", cx: 52, cz: 6, rx: 15, rz: 8, strikeAngle: -0.25, sector: "East-Central" },
    { name: "East-Central Rim Bedrock", type: "bedrock_mass", cx: 40, cz: 15, rx: 16, rz: 10, strikeAngle: -0.35, sector: "East-Central" },
    { name: "East-Central Cliff Lip Shelf", type: "stepped_shelf", cx: 58, cz: 16.5, rx: 15, rz: 7, strikeAngle: -0.30, sector: "East-Central" },
    { name: "East-Central Cliff Cascade", type: "cliff_cascade", cx: 48, cz: 21.6, rx: 14, rz: 6, strikeAngle: -0.30, sector: "East-Central" },
    { name: "East-Central Shore Shelf", type: "stepped_shelf", cx: 54, cz: 25.0, rx: 15, rz: 6, strikeAngle: -0.25, sector: "East-Central" },
    { name: "East-Central Breakers", type: "sea_breaker_stack", cx: 56, cz: 31, rx: 16, rz: 8, strikeAngle: -0.35, sector: "East-Central" },

    // -------------------------------------------------------------------------
    // 5. EAST HEADLAND & EAST HILL CHUTES (x: 80 to 140)
    // -------------------------------------------------------------------------
    { name: "East Hill Upper Chute", type: "talus_chute", cx: 105, cz: -3, rx: 16, rz: 12, strikeAngle: 0.70, sector: "East Headland" },
    { name: "East Hill Mid Ribs", type: "bedrock_mass", cx: 88, cz: 3, rx: 15, rz: 10, strikeAngle: 0.55, sector: "East Headland" },
    { name: "East Headland Bedrock Ridge", type: "bedrock_mass", cx: 86, cz: 14, rx: 17, rz: 11, strikeAngle: 0.75, sector: "East Headland" },
    { name: "East Headland Stepped Shelf", type: "stepped_shelf", cx: 104, cz: 16, rx: 15, rz: 8, strikeAngle: 0.65, sector: "East Headland" },
    { name: "East Headland Cliff Cascade", type: "cliff_cascade", cx: 94, cz: 21.6, rx: 14, rz: 6, strikeAngle: 0.70, sector: "East Headland" },
    { name: "East Headland Breaker Stack A", type: "sea_breaker_stack", cx: 96, cz: 30.5, rx: 16, rz: 8, strikeAngle: 0.75, sector: "East Headland" },
    { name: "East Headland Breaker Stack B", type: "sea_breaker_stack", cx: 114, cz: 31.0, rx: 14, rz: 8, strikeAngle: 0.85, sector: "East Headland" },

    // -------------------------------------------------------------------------
    // 6. FAR EAST & SEA ARCH APPROACH (x: 115 to 140)
    // -------------------------------------------------------------------------
    { name: "Far East Bluff Bedrock", type: "bedrock_mass", cx: 128, cz: 12, rx: 15, rz: 10, strikeAngle: 1.05, sector: "Far East" },
    { name: "Sea Arch Approach Shelf", type: "stepped_shelf", cx: 126, cz: 17, rx: 14, rz: 7, strikeAngle: 0.95, sector: "Far East" },
    { name: "Sea Arch Cliff Cascade", type: "cliff_cascade", cx: 124, cz: 21.5, rx: 12, rz: 5, strikeAngle: 1.00, sector: "Far East" },
    { name: "Sea Arch Ocean Reef", type: "sea_breaker_stack", cx: 130, cz: 29.5, rx: 15, rz: 8, strikeAngle: 1.10, sector: "Far East" },
  ];

  formationSpecs.forEach((spec) => {
    const cosS = Math.cos(spec.strikeAngle);
    const sinS = Math.sin(spec.strikeAngle);

    if (spec.type === "bedrock_mass") {
      // 1. Large Interlocking Core Bedrock Slabs
      const slabOffsets = [
        { u: -0.38, v: -0.15, s: 4.8, rot: 0.1 },
        { u: 0.05, v: 0.12, s: 5.2, rot: -0.05 },
        { u: 0.42, v: -0.08, s: 4.6, rot: 0.15 },
        { u: -0.10, v: -0.35, s: 4.2, rot: -0.12 },
      ];

      slabOffsets.forEach((off) => {
        const lx = off.u * spec.rx + (random() - 0.5) * 1.5;
        const lz = off.v * spec.rz + (random() - 0.5) * 1.2;
        const x = spec.cx + lx * cosS - lz * sinS;
        const z = spec.cz + lx * sinS + lz * cosS;

        if (!isValidPlacement(x, z)) return;

        const info = getCoastalSurfaceInfo(x, z);
        const scale = off.s * (0.92 + random() * 0.18);
        const scaleX = scale * (1.15 + random() * 0.25);
        const scaleY = scale;
        const scaleZ = scale * (1.10 + random() * 0.20);
        const modelH = scaleY * 0.70;

        // Buried 45% - 62% so the mass emerges from the ground as true bedrock
        const buryFrac = 0.48 + random() * 0.14;
        const buryDepth = modelH * buryFrac;
        const baseY = info.surfaceY - buryDepth;

        const wetTier: "dry" | "damp" | "wet" =
          info.zone === "ocean" ? "wet" : z > 15 ? "damp" : "dry";
        const kind: "boulder" | "mossy" = random() < 0.15 ? "mossy" : "boulder";

        placements.push({
          x, baseY, z,
          scaleX, scaleY, scaleZ, scale,
          pitch: info.pitch + (random() - 0.5) * 0.08,
          yaw: spec.strikeAngle + off.rot + (random() - 0.5) * 0.2,
          roll: info.roll + (random() - 0.5) * 0.08,
          buryDepth, kind,
          castShadow: true,
          wetnessTier: wetTier,
          mossTier: wetTier === "wet" ? 0 : wetTier === "damp" ? 2 : 1,
          typology: "bedrock",
          sector: spec.sector,
        });
      });

      // 2. Overlapping Ridge & Shoulder Boulders
      const ridgeCount = 5 + Math.floor(random() * 3);
      for (let j = 0; j < ridgeCount; j++) {
        const ang = (j / ridgeCount) * Math.PI * 2 + (random() - 0.5) * 0.4;
        const radU = (0.50 + random() * 0.35) * spec.rx;
        const radV = (0.45 + random() * 0.35) * spec.rz;
        const lx = Math.cos(ang) * radU;
        const lz = Math.sin(ang) * radV;
        const x = spec.cx + lx * cosS - lz * sinS;
        const z = spec.cz + lx * sinS + lz * cosS;

        if (!isValidPlacement(x, z)) return;

        const info = getCoastalSurfaceInfo(x, z);
        const scale = 2.0 + random() * 1.3; // 2.0m - 3.3m
        const scaleX = scale * (0.95 + random() * 0.25);
        const scaleY = scale;
        const scaleZ = scale * (0.95 + random() * 0.25);
        const modelH = scaleY * 0.70;

        const buryFrac = 0.38 + random() * 0.18;
        const buryDepth = modelH * buryFrac;
        const baseY = info.surfaceY - buryDepth;

        const wetTier: "dry" | "damp" | "wet" =
          info.zone === "ocean" ? "wet" : z > 15 ? "damp" : "dry";

        placements.push({
          x, baseY, z,
          scaleX, scaleY, scaleZ, scale,
          pitch: info.pitch + (random() - 0.5) * 0.10,
          yaw: random() * Math.PI * 2,
          roll: info.roll + (random() - 0.5) * 0.10,
          buryDepth,
          kind: random() < 0.15 ? "mossy" : "boulder",
          castShadow: true,
          wetnessTier: wetTier,
          mossTier: wetTier === "wet" ? 0 : wetTier === "damp" ? 2 : 1,
          typology: "ridge",
          sector: spec.sector,
        });
      }

      // 3. Broken Talus Stones in Crevices and Bases
      const talusCount = 8 + Math.floor(random() * 7);
      for (let k = 0; k < talusCount; k++) {
        const lx = (random() - 0.5) * spec.rx * 1.25;
        const lz = (random() - 0.5) * spec.rz * 1.25;
        const x = spec.cx + lx * cosS - lz * sinS;
        const z = spec.cz + lx * sinS + lz * cosS;

        if (!isValidPlacement(x, z)) continue;

        const info = getCoastalSurfaceInfo(x, z);
        const scale = 0.65 + random() * 0.75; // 0.65m - 1.40m
        const scaleX = scale * (0.90 + random() * 0.25);
        const scaleY = scale;
        const scaleZ = scale * (0.90 + random() * 0.25);
        const modelH = scaleY * 0.70;

        const buryDepth = Math.max(0.12, modelH * (0.35 + random() * 0.25));
        const baseY = info.surfaceY - buryDepth;
        const wetTier: "dry" | "damp" | "wet" =
          info.zone === "ocean" ? "wet" : z > 15 ? "damp" : "dry";

        placements.push({
          x, baseY, z,
          scaleX, scaleY, scaleZ, scale,
          pitch: info.pitch + (random() - 0.5) * 0.15,
          yaw: random() * Math.PI * 2,
          roll: info.roll + (random() - 0.5) * 0.15,
          buryDepth,
          kind: "boulder",
          castShadow: false,
          wetnessTier: wetTier,
          mossTier: wetTier === "wet" ? 0 : 1,
          typology: "talus",
          sector: spec.sector,
        });
      }

    } else if (spec.type === "stepped_shelf") {
      // Broad Stepped Rock Slabs
      const stepCount = 5;
      for (let s = 0; s < stepCount; s++) {
        const frac = s / (stepCount - 1);
        const u = (frac - 0.5) * 0.85;
        const v = (frac - 0.5) * 0.70;
        const lx = u * spec.rx + (random() - 0.5) * 2.0;
        const lz = v * spec.rz + (random() - 0.5) * 1.5;
        const x = spec.cx + lx * cosS - lz * sinS;
        const z = spec.cz + lx * sinS + lz * cosS;

        if (!isValidPlacement(x, z)) continue;

        const info = getCoastalSurfaceInfo(x, z);
        const scale = 3.2 + random() * 1.4; // 3.2m - 4.6m broad slab
        const scaleX = scale * (1.25 + random() * 0.30);
        const scaleY = scale;
        const scaleZ = scale * (1.20 + random() * 0.25);
        const modelH = scaleY * 0.70;

        const buryFrac = 0.52 + frac * 0.16;
        const buryDepth = modelH * buryFrac;
        const baseY = info.surfaceY - buryDepth;

        const wetTier: "dry" | "damp" | "wet" =
          info.zone === "ocean" ? "wet" : z > 15 ? "damp" : "dry";

        placements.push({
          x, baseY, z,
          scaleX, scaleY, scaleZ, scale,
          pitch: info.pitch + (random() - 0.5) * 0.06,
          yaw: spec.strikeAngle + (random() - 0.5) * 0.25,
          roll: info.roll + (random() - 0.5) * 0.06,
          buryDepth,
          kind: random() < 0.15 ? "mossy" : "boulder",
          castShadow: false,
          wetnessTier: wetTier,
          mossTier: wetTier === "wet" ? 0 : 2,
          typology: "shelf",
          sector: spec.sector,
        });
      }

      // Edge & Crack Talus Stones
      for (let k = 0; k < 8; k++) {
        const lx = (random() - 0.5) * spec.rx;
        const lz = (random() - 0.5) * spec.rz;
        const x = spec.cx + lx * cosS - lz * sinS;
        const z = spec.cz + lx * sinS + lz * cosS;

        if (!isValidPlacement(x, z)) continue;

        const info = getCoastalSurfaceInfo(x, z);
        const scale = 0.70 + random() * 0.65;
        const scaleX = scale * (1.0 + random() * 0.3);
        const scaleY = scale;
        const scaleZ = scale * (1.0 + random() * 0.3);
        const modelH = scaleY * 0.70;
        const buryDepth = Math.max(0.12, modelH * 0.50);
        const baseY = info.surfaceY - buryDepth;
        const wetTier: "dry" | "damp" | "wet" =
          info.zone === "ocean" ? "wet" : z > 15 ? "damp" : "dry";

        placements.push({
          x, baseY, z,
          scaleX, scaleY, scaleZ, scale,
          pitch: info.pitch,
          yaw: random() * Math.PI * 2,
          roll: info.roll,
          buryDepth,
          kind: "boulder",
          castShadow: false,
          wetnessTier: wetTier,
          mossTier: wetTier === "wet" ? 0 : 1,
          typology: "talus",
          sector: spec.sector,
        });
      }

    } else if (spec.type === "cliff_cascade") {
      // Anchored along cliff lip & face (z: 19.5 to 23.5)
      // 1. Lip Anchor Crags (breaking the bluff rim)
      for (let i = 0; i < 3; i++) {
        const lx = (i - 1) * (spec.rx * 0.35) + (random() - 0.5) * 1.5;
        const lz = (random() - 0.5) * 1.0;
        const x = spec.cx + lx * cosS - lz * sinS;
        const z = Math.min(20.2, Math.max(19.3, spec.cz - 1.0 + lz));

        if (!isValidPlacement(x, z)) continue;

        const info = getCoastalSurfaceInfo(x, z);
        const scale = 3.5 + random() * 1.5; // 3.5m - 5.0m
        const scaleX = scale * (1.05 + random() * 0.25);
        const scaleY = scale;
        const scaleZ = scale * (1.05 + random() * 0.25);
        const modelH = scaleY * 0.70;

        const buryDepth = modelH * (0.42 + random() * 0.15);
        const baseY = info.surfaceY - buryDepth;

        placements.push({
          x, baseY, z,
          scaleX, scaleY, scaleZ, scale,
          pitch: info.pitch + 0.12,
          yaw: spec.strikeAngle + (random() - 0.5) * 0.3,
          roll: info.roll + (random() - 0.5) * 0.10,
          buryDepth,
          kind: random() < 0.15 ? "mossy" : "boulder",
          castShadow: true,
          wetnessTier: "damp",
          mossTier: 1,
          typology: "cliff",
          sector: spec.sector,
        });
      }

      // 2. Descending Cliff Face Crags (clinging to the rock wall)
      for (let j = 0; j < 5; j++) {
        const lx = (random() - 0.5) * spec.rx * 0.8;
        const z = 20.8 + (j / 5) * 2.2 + (random() - 0.5) * 0.4;
        const x = spec.cx + lx;

        if (!isValidPlacement(x, z)) continue;

        const info = getCoastalSurfaceInfo(x, z);
        const scale = 2.4 + random() * 1.6; // 2.4m - 4.0m
        const scaleX = scale * (1.0 + random() * 0.25);
        const scaleY = scale;
        const scaleZ = scale * (1.0 + random() * 0.25);
        const modelH = scaleY * 0.70;

        const buryDepth = modelH * (0.38 + random() * 0.15);
        const baseY = info.surfaceY - buryDepth;

        placements.push({
          x, baseY, z,
          scaleX, scaleY, scaleZ, scale,
          pitch: info.pitch + (random() - 0.5) * 0.12,
          yaw: random() * Math.PI * 2,
          roll: info.roll + (random() - 0.5) * 0.12,
          buryDepth,
          kind: "boulder",
          castShadow: false,
          wetnessTier: "damp",
          mossTier: 1,
          typology: "cliff",
          sector: spec.sector,
        });
      }

      // 3. Base Talus Stones where cliff meets shelf
      for (let k = 0; k < 5; k++) {
        const x = spec.cx + (random() - 0.5) * spec.rx * 0.9;
        const z = 23.2 + random() * 1.5;

        const info = getCoastalSurfaceInfo(x, z);
        const scale = 0.85 + random() * 0.85;
        const scaleX = scale * (0.95 + random() * 0.25);
        const scaleY = scale;
        const scaleZ = scale * (0.95 + random() * 0.25);
        const modelH = scaleY * 0.70;
        const buryDepth = Math.max(0.15, modelH * 0.45);
        const baseY = info.surfaceY - buryDepth;

        placements.push({
          x, baseY, z,
          scaleX, scaleY, scaleZ, scale,
          pitch: 0.1, yaw: random() * Math.PI * 2, roll: 0.05,
          buryDepth,
          kind: "boulder",
          castShadow: false,
          wetnessTier: "wet",
          mossTier: 0,
          typology: "talus",
          sector: spec.sector,
        });
      }

    } else if (spec.type === "sea_breaker_stack") {
      // 1. Massive Breaker Crags standing proudly in the ocean
      for (let b = 0; b < 2; b++) {
        const lx = (b === 0 ? -1 : 1) * (spec.rx * 0.22) + (random() - 0.5) * 1.5;
        const lz = (random() - 0.5) * 1.5;
        const x = spec.cx + lx * cosS - lz * sinS;
        const z = Math.max(27.5, spec.cz + lx * sinS + lz * cosS);

        const scale = 4.2 + random() * 1.6; // 4.2m - 5.8m massive sea stack
        const scaleX = scale * (0.95 + random() * 0.25);
        const scaleY = scale;
        const scaleZ = scale * (0.95 + random() * 0.25);
        const modelH = scaleY * 0.70;

        // Summit rises 1.4m to 2.8m PROUDLY ABOVE the ocean surface (Y = -6.48)
        const exposedHeight = modelH * (0.48 + random() * 0.18);
        const submergedDepth = modelH - exposedHeight;
        const baseY = OCEAN_SURFACE_Y - submergedDepth;

        placements.push({
          x, baseY, z,
          scaleX, scaleY, scaleZ, scale,
          pitch: (random() - 0.5) * 0.14,
          yaw: spec.strikeAngle + b * 1.2 + (random() - 0.5) * 0.3,
          roll: (random() - 0.5) * 0.14,
          buryDepth: submergedDepth,
          kind: random() < 0.15 ? "mossy" : "boulder",
          castShadow: false,
          wetnessTier: "wet",
          mossTier: 0,
          typology: "breaker",
          sector: spec.sector,
        });
      }

      // 2. Secondary Reef Rocks in the surf
      for (let r = 0; r < 4; r++) {
        const ang = (r / 4) * Math.PI * 2 + (random() - 0.5) * 0.5;
        const dist = (0.45 + random() * 0.40) * spec.rx;
        const lx = Math.cos(ang) * dist;
        const lz = Math.sin(ang) * dist * 0.6;
        const x = spec.cx + lx * cosS - lz * sinS;
        const z = Math.max(26.5, spec.cz + lx * sinS + lz * cosS);

        const scale = 2.2 + random() * 1.4; // 2.2m - 3.6m
        const scaleX = scale * (1.05 + random() * 0.25);
        const scaleY = scale;
        const scaleZ = scale * (1.05 + random() * 0.25);
        const modelH = scaleY * 0.70;

        // Exposed 0.6m - 1.5m above water
        const exposedHeight = modelH * (0.35 + random() * 0.20);
        const submergedDepth = modelH - exposedHeight;
        const baseY = OCEAN_SURFACE_Y - submergedDepth;

        placements.push({
          x, baseY, z,
          scaleX, scaleY, scaleZ, scale,
          pitch: (random() - 0.5) * 0.16,
          yaw: random() * Math.PI * 2,
          roll: (random() - 0.5) * 0.16,
          buryDepth: submergedDepth,
          kind: "boulder",
          castShadow: false,
          wetnessTier: "wet",
          mossTier: 0,
          typology: "breaker",
          sector: spec.sector,
        });
      }

    } else if (spec.type === "talus_chute") {
      // 1. Upper Bedrock Ribs anchoring the head of the chute
      for (let u = 0; u < 2; u++) {
        const lx = (u - 0.5) * spec.rx * 0.5;
        const lz = -spec.rz * 0.35;
        const x = spec.cx + lx * cosS - lz * sinS;
        const z = spec.cz + lx * sinS + lz * cosS;

        if (!isValidPlacement(x, z)) continue;

        const info = getCoastalSurfaceInfo(x, z);
        const scale = 3.6 + random() * 1.2;
        const scaleX = scale * 1.2;
        const scaleY = scale;
        const scaleZ = scale * 1.1;
        const modelH = scaleY * 0.70;
        const buryDepth = modelH * 0.50;
        const baseY = info.surfaceY - buryDepth;

        placements.push({
          x, baseY, z,
          scaleX, scaleY, scaleZ, scale,
          pitch: info.pitch, yaw: spec.strikeAngle, roll: info.roll,
          buryDepth,
          kind: random() < 0.15 ? "mossy" : "boulder",
          castShadow: true,
          wetnessTier: "dry",
          mossTier: 1,
          typology: "bedrock",
          sector: spec.sector,
        });
      }

      // 2. Cascading Chute Stones descending down the slope
      for (let c = 0; c < 12; c++) {
        const t = c / 11;
        const lx = (random() - 0.5) * spec.rx * (0.35 + t * 0.45);
        const lz = (t - 0.5) * spec.rz;
        const x = spec.cx + lx * cosS - lz * sinS;
        const z = spec.cz + lx * sinS + lz * cosS;

        if (!isValidPlacement(x, z)) continue;

        const info = getCoastalSurfaceInfo(x, z);
        const scale = 0.90 + random() * 1.10; // 0.9m - 2.0m
        const scaleX = scale * (0.92 + random() * 0.25);
        const scaleY = scale;
        const scaleZ = scale * (0.92 + random() * 0.25);
        const modelH = scaleY * 0.70;
        const buryDepth = Math.max(0.15, modelH * (0.35 + random() * 0.20));
        const baseY = info.surfaceY - buryDepth;

        placements.push({
          x, baseY, z,
          scaleX, scaleY, scaleZ, scale,
          pitch: info.pitch + (random() - 0.5) * 0.12,
          yaw: random() * Math.PI * 2,
          roll: info.roll + (random() - 0.5) * 0.12,
          buryDepth,
          kind: random() < 0.15 ? "mossy" : "boulder",
          castShadow: scale > 1.4,
          wetnessTier: z > 15 ? "damp" : "dry",
          mossTier: 1,
          typology: "talus",
          sector: spec.sector,
        });
      }
    }
  });

  // -------------------------------------------------------------------------
  // TRANSITION BELT: exposed boulders continuing inland from the cliff lip.
  // These use the same forest_boulder prototype as the rest of the shoreline.
  // They are deliberately smaller than the compound bedrock anchors so the
  // transition reads as broken natural rock rather than another slab system.
  // -------------------------------------------------------------------------
  for (let i = 0; i < 72; i += 1) {
    const t = i / 71;
    const x = -126 + t * 252 + (random() - 0.5) * 3.2;
    const z = 17.0 + random() * 3.0;

    if (!isValidPlacement(x, z)) continue;

    const info = getCoastalSurfaceInfo(x, z);
    const scale = 1.15 + random() * 1.55;
    const scaleX = scale * (0.95 + random() * 0.28);
    const scaleY = scale * (0.82 + random() * 0.24);
    const scaleZ = scale * (0.95 + random() * 0.28);
    const modelH = scaleY * 0.70;
    const buryDepth = modelH * (0.38 + random() * 0.12);
    const baseY = info.surfaceY - buryDepth;

    const wetTier: "dry" | "damp" | "wet" =
      info.zone === "ocean" ? "wet" : z > 15 ? "damp" : "dry";

    placements.push({
      x, baseY, z,
      scaleX, scaleY, scaleZ, scale,
      pitch: info.pitch + (random() - 0.5) * 0.10,
      yaw: random() * Math.PI * 2,
      roll: info.roll + (random() - 0.5) * 0.10,
      buryDepth,
      kind: "boulder",
      castShadow: scale > 1.65,
      wetnessTier: wetTier,
      mossTier: wetTier === "wet" ? 0 : wetTier === "damp" ? 2 : 1,
      typology: "ridge",
      sector: "Inland Transition Belt",
    });
  }

  return placements;
}


/**
 * Builds the continuous low-profile bedrock that is missing from a prop-only
 * shoreline.  These are deliberately merged into a handful of BufferGeometry
 * draw calls so the coastline reads as geology without adding hundreds of
 * React meshes.
 */
function buildCoastalBedrockGeometry(
  seed: number,
  xMin: number,
  xMax: number,
  zMin: number,
  zMax: number,
  patchCount: number,
  surface: (x: number, z: number) => number,
  maxHeight: number,
  wetStartZ: number,
): {
  dry: THREE.BufferGeometry;
  damp: THREE.BufferGeometry;
  wet: THREE.BufferGeometry;
} {
  const random = seededPRNG(seed);
  const buckets = {
    dry: { positions: [] as number[], normals: [] as number[], uvs: [] as number[], indices: [] as number[] },
    damp: { positions: [] as number[], normals: [] as number[], uvs: [] as number[], indices: [] as number[] },
    wet: { positions: [] as number[], normals: [] as number[], uvs: [] as number[], indices: [] as number[] },
  };

  const addOutcrop = (
    bucket: typeof buckets.dry,
    cx: number,
    cz: number,
    rx: number,
    rz: number,
    rotation: number,
    height: number,
    sides: number,
  ) => {
    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);
    const start = bucket.positions.length / 3;
    const bottom: [number, number, number][] = [];
    const top: [number, number, number][] = [];

    // Irregular asymmetric perimeter.  This is intentionally not a circle.
    for (let i = 0; i < sides; i += 1) {
      const a = (i / sides) * Math.PI * 2;
      const radial =
        0.78 +
        random() * 0.30 +
        0.08 * Math.sin(a * 3 + rotation * 2.0) +
        0.05 * Math.cos(a * 5 - rotation);
      const localX = Math.cos(a) * rx * radial;
      const localZ = Math.sin(a) * rz * radial;
      const x = cx + localX * cos - localZ * sin;
      const z = cz + localX * sin + localZ * cos;
      const groundY = surface(x, z);
      const topY =
        groundY +
        height *
          (0.62 +
            0.22 * Math.sin(a * 2 + rotation) +
            0.12 * random());
      bottom.push([x, groundY - 0.10, z]);
      top.push([x, topY, z]);
    }

    const centerX = cx + (random() - 0.5) * rx * 0.12;
    const centerZ = cz + (random() - 0.5) * rz * 0.12;
    const centerY = surface(centerX, centerZ) + height * (0.68 + random() * 0.12);

    // Top center plus perimeter gives broad faceted rock, rather than a
    // flattened boulder silhouette.
    bucket.positions.push(centerX, centerY, centerZ);
    bucket.uvs.push(0.5, 0.5);

    for (let i = 0; i < sides; i += 1) {
      bucket.positions.push(...top[i]);
      bucket.uvs.push(
        0.5 + (top[i][0] - cx) / Math.max(0.001, rx * 2.0),
        0.5 + (top[i][2] - cz) / Math.max(0.001, rz * 2.0),
      );
    }

    for (let i = 0; i < sides; i += 1) {
      bucket.positions.push(...bottom[i]);
      bucket.uvs.push(0.5, 0.5);
    }

    // Top facets.
    for (let i = 0; i < sides; i += 1) {
      const next = (i + 1) % sides;
      bucket.indices.push(start, start + 1 + i, start + 1 + next);
    }

    // Vertical sides.
    const bottomStart = start + 1 + sides;
    for (let i = 0; i < sides; i += 1) {
      const next = (i + 1) % sides;
      const ti = start + 1 + i;
      const tn = start + 1 + next;
      const bi = bottomStart + i;
      const bn = bottomStart + next;
      bucket.indices.push(ti, bi, tn, tn, bi, bn);
    }

    // Normals are recomputed after all outcrops are merged.
  };

  for (let i = 0; i < patchCount; i += 1) {
    const x = xMin + random() * (xMax - xMin);
    const z = zMin + random() * (zMax - zMin);

    // Large organic gaps are intentional.  This makes the coastline read as
    // alternating exposed bedrock, soil, and vegetation rather than a blanket.
    const coastalRhythm =
      0.58 +
      0.22 * Math.sin(x * 0.045 + 1.7) * Math.cos(z * 0.12 - 0.8) +
      0.16 * Math.sin(x * 0.093 - z * 0.055 + 2.1);
    if (random() > Math.max(0.28, coastalRhythm)) continue;

    const rx = 2.8 + random() * 5.8;
    const rz = 1.5 + random() * 3.8;
    const rotation = random() * Math.PI;
    const height = maxHeight * (0.45 + random() * 0.55);

    // Keep the center out of the cleared lighthouse apron while allowing
    // formations to approach it naturally.
    if (Math.hypot(x - 13.1564, z - 3.8986) < 16.0) continue;

    const wet =
    z >= wetStartZ - 1.0
      ? "wet"
      : z >= wetStartZ - 6.0
        ? "damp"
        : "dry";

    addOutcrop(buckets[wet], x, z, rx, rz, rotation, height, 7 + Math.floor(random() * 3));
  }

  const makeGeometry = (bucket: typeof buckets.dry) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(bucket.positions, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(bucket.uvs, 2));
    geometry.setIndex(bucket.indices);
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    return geometry;
  };

  return {
    dry: makeGeometry(buckets.dry),
    damp: makeGeometry(buckets.damp),
    wet: makeGeometry(buckets.wet),
  };
}

export interface ShorelineRockPrototypes {
  geometry: THREE.BufferGeometry;
  materials: {
    dry: THREE.MeshStandardMaterial[];
    damp: THREE.MeshStandardMaterial[];
    wet: THREE.MeshStandardMaterial;
  };
}

function extractShorelinePrototypes(
  scene: THREE.Group,
  mossMaps?: StElmoMossMaps,
): ShorelineRockPrototypes[] {
  scene.position.set(0, 0, 0);
  scene.rotation.set(0, 0, 0);
  scene.scale.set(1, 1, 1);
  scene.updateMatrixWorld(true);

  const rawBox = new THREE.Box3().setFromObject(scene);
  const rawCenter = rawBox.getCenter(new THREE.Vector3());
  const rawSize = rawBox.getSize(new THREE.Vector3());
  const rawMaxDim = Math.max(rawSize.x, rawSize.y, rawSize.z, 0.001);
  const rawBottomY = rawBox.min.y;

  const results: ShorelineRockPrototypes[] = [];

  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    if (mesh.geometry.attributes.position && mesh.geometry.attributes.position.count < 10) return;

    const geom = mesh.geometry.clone();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (geom as any).stElmoOwnedByRockyShoreline = true;
    if (mesh.matrixWorld) {
      geom.applyMatrix4(mesh.matrixWorld);
    }
    // Base at Y = 0, centered horizontally, normalized to 1.0 unit bounding size
    // IMPORTANT: placement scaleY is intentionally no longer compressed.
    // The geological rocks should retain their source-model vertical proportions.
    geom.translate(-rawCenter.x, -rawBottomY, -rawCenter.z);
    geom.scale(1.0 / rawMaxDim, 1.0 / rawMaxDim, 1.0 / rawMaxDim);
    geom.computeVertexNormals();
    geom.computeBoundingBox();
    geom.computeBoundingSphere();

    const rawMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    let baseMat: THREE.MeshStandardMaterial;

    if (rawMat && (rawMat as THREE.Material & { isMeshBasicMaterial?: boolean }).isMeshBasicMaterial) {
      const basic = rawMat as THREE.MeshBasicMaterial;
      baseMat = new THREE.MeshStandardMaterial({
        map: basic.map ?? null,
        color: basic.color ? basic.color.clone() : new THREE.Color(0xffffff),
        alphaMap: basic.alphaMap ?? null,
        transparent: basic.transparent,
        opacity: basic.opacity,
        alphaTest: basic.alphaTest,
        roughness: 0.92,
        metalness: 0.04,
      });
    } else if (rawMat && (rawMat as THREE.Material & { isMeshStandardMaterial?: boolean }).isMeshStandardMaterial) {
      baseMat = (rawMat as THREE.MeshStandardMaterial).clone();
      baseMat.roughness = 0.92;
      baseMat.metalness = 0.04;
    } else {
      baseMat = new THREE.MeshStandardMaterial({ color: 0x55534d, roughness: 0.92, metalness: 0.04 });
    }

    function applyRockBaseContactShader(mat: THREE.MeshStandardMaterial) {
      const prev = mat.onBeforeCompile;
      const prevCacheKey = mat.customProgramCacheKey;
      mat.customProgramCacheKey = () => {
        const k = prevCacheKey ? prevCacheKey.call(mat) : "";
        return `${k}|st-elmo-rock-base-contact-world-v4`;
      };
      mat.onBeforeCompile = (shader, renderer) => {
        if (prev) prev(shader, renderer);
        shader.vertexShader = shader.vertexShader.replace(
          "#include <common>",
          `#include <common>
varying vec3 vRockWorldPos;`,
        );
        shader.vertexShader = shader.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
#ifdef USE_INSTANCING
vRockWorldPos = (modelMatrix * (instanceMatrix * vec4(transformed, 1.0))).xyz;
#else
vRockWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
#endif`,
        );
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <common>",
          `#include <common>
varying vec3 vRockWorldPos;

float stElmoSmoothstep(float edge0, float edge1, float x) {
  float t = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

float getStElmoTerrainHeight(float x, float z) {
  float leftHill = 7.5 * exp(-(((x + 82.0) * (x + 82.0)) / 1568.0 + ((z + 52.0) * (z + 52.0)) / 2312.0));
  float rightHill = 7.0 * exp(-(((x - 84.0) * (x - 84.0)) / 1682.0 + ((z + 50.0) * (z + 50.0)) / 2178.0));
  float leftRearHill = 5.2 * exp(-(((x + 126.0) * (x + 126.0)) / 1800.0 + ((z + 94.0) * (z + 94.0)) / 2592.0));
  float rightRearHill = 5.0 * exp(-(((x - 128.0) * (x - 128.0)) / 1922.0 + ((z + 92.0) * (z + 92.0)) / 2450.0));
  float leftRidge = 2.2 * exp(-(((x + 55.0) * (x + 55.0)) / 648.0 + ((z + 102.0) * (z + 102.0)) / 1458.0));
  float rightRidge = 2.4 * exp(-(((x - 58.0) * (x - 58.0)) / 722.0 + ((z + 106.0) * (z + 106.0)) / 1568.0));
  float rolling = 0.42 * sin(x * 0.075 + z * 0.031) + 0.30 * cos(x * 0.041 - z * 0.068) + 0.16 * sin(x * 0.17 - z * 0.11);
  float clearingMask = 1.0 - 0.82 * exp(-((x * x) / 1250.0 + ((z + 1.0) * (z + 1.0)) / 2312.0));
  float arrivalMask = 1.0 - 0.60 * exp(-((x * x) / 242.0 + ((z + 43.0) * (z + 43.0)) / 578.0));
  float centralCliffFade = clamp((16.0 - z) / 8.0, 0.0, 1.0);
  centralCliffFade = centralCliffFade * centralCliffFade * (3.0 - 2.0 * centralCliffFade);
  float shaped = (leftHill + rightHill + leftRearHill + rightRearHill + leftRidge + rightRidge) * clearingMask * arrivalMask + rolling * 0.72;
  float westEdge = stElmoSmoothstep(0.0, 1.0, max(0.0, (-150.0 - x) / 38.0));
  float eastEdge = stElmoSmoothstep(0.0, 1.0, max(0.0, (x - 150.0) / 38.0));
  float southEdge = stElmoSmoothstep(0.0, 1.0, max(0.0, (-108.0 - z) / 48.0));
  float perimeterRise = westEdge * 3.8 + eastEdge * 4.0 + southEdge * 3.2;
  float base = shaped * centralCliffFade + perimeterRise * (1.0 - centralCliffFade);
  float absX = abs(x);
  float lateralWeight = stElmoSmoothstep(42.0, 80.0, absX);
  float coastalT = clamp((z - (-25.0)) / 45.0, 0.0, 1.0);
  float shoulderRoll = coastalT * coastalT * (3.0 - 2.0 * coastalT);
  float southDistance = max(0.0, -138.0 - z);
  float eastWestDistance = max(0.0, absX - 62.0);
  float coastalCurtainFade = 1.0 - lateralWeight * shoulderRoll;
  float edgeDistance = max(eastWestDistance * coastalCurtainFade, southDistance);
  float curtainRise = min(10.5, edgeDistance * 0.30);
  float currentHeight = base + curtainRise;
  return currentHeight - currentHeight * shoulderRoll * lateralWeight;
}`,
        );
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <map_fragment>",
          `#include <map_fragment>
float groundY = getStElmoTerrainHeight(vRockWorldPos.x, vRockWorldPos.z);
float heightAboveTerrain = vRockWorldPos.y - groundY;
if (heightAboveTerrain < 0.38) {
  float contactNoise = sin(vRockWorldPos.x * 2.8 + vRockWorldPos.z * 3.1) * 0.035
                     + cos(vRockWorldPos.x * 5.6 - vRockWorldPos.z * 5.2) * 0.015;
  float contactFactor = 1.0 - smoothstep(-0.02 + contactNoise, 0.30 + contactNoise, heightAboveTerrain);
  vec3 dampGroundSoil = vec3(0.048, 0.040, 0.030); // damp coastal peat / soil
  diffuseColor.rgb = mix(diffuseColor.rgb, dampGroundSoil, contactFactor * 0.88);
}`,
        );
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
float groundYR = getStElmoTerrainHeight(vRockWorldPos.x, vRockWorldPos.z);
float heightAboveTerrainR = vRockWorldPos.y - groundYR;
if (heightAboveTerrainR < 0.38) {
  float contactNoiseR = sin(vRockWorldPos.x * 2.8 + vRockWorldPos.z * 3.1) * 0.035;
  float contactFactor = 1.0 - smoothstep(-0.02 + contactNoiseR, 0.30 + contactNoiseR, heightAboveTerrainR);
  roughnessFactor = mix(roughnessFactor, 0.94, contactFactor * 0.90);
}`,
        );
      };
      mat.needsUpdate = true;
    }

    // 1. Dry weathered materials across 3 moss tiers
    const dryTierConfigs = [
      { coverage: 0.10, scale: 0.10, vertical: 0.35 },
      { coverage: 0.35, scale: 0.09, vertical: 0.65 },
      { coverage: 0.60, scale: 0.08, vertical: 0.85 },
    ];
    const dryMaterials = dryTierConfigs.map((cfg) => {
      const mat = baseMat.clone();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (mat as any).stElmoOwnedByRockyShoreline = true;
      if (mat.color) mat.color.multiplyScalar(0.72);
      mat.roughness = 0.92;
      mat.metalness = 0.04;
      if (mossMaps) applyStElmoMossShader(mat, mossMaps, cfg);
      applyRockBaseContactShader(mat);
      return mat;
    });

    // 2. Damp lower shelf materials (slightly darkened, reduced roughness)
    const dampTierConfigs = [
      { coverage: 0.15, scale: 0.10, vertical: 0.40 },
      { coverage: 0.45, scale: 0.09, vertical: 0.70 },
      { coverage: 0.70, scale: 0.08, vertical: 0.90 },
    ];
    const dampMaterials = dampTierConfigs.map((cfg) => {
      const mat = baseMat.clone();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (mat as any).stElmoOwnedByRockyShoreline = true;
      if (mat.color) mat.color.multiplyScalar(0.58);
      mat.roughness = 0.60;
      mat.metalness = 0.08;
      if (mossMaps) applyStElmoMossShader(mat, mossMaps, cfg);
      applyRockBaseContactShader(mat);
      return mat;
    });

    // 3. Wet submerged/wave-washed material (dark, slick specular finish)
    const wetMaterial = baseMat.clone();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (wetMaterial as any).stElmoOwnedByRockyShoreline = true;
    if (wetMaterial.color) wetMaterial.color.multiplyScalar(0.44);
    wetMaterial.roughness = 0.24;
    wetMaterial.metalness = 0.10;
    applyRockBaseContactShader(wetMaterial);

    // baseMat is only an intermediate prototype source. Its texture maps remain
    // shared/cache-owned, so disposing the material itself is safe and prevents
    // one leaked material per shoreline prototype.
    baseMat.dispose();

    results.push({
      geometry: geom,
      materials: {
        dry: dryMaterials,
        damp: dampMaterials,
        wet: wetMaterial,
      },
    });
  });

  return results;
}

export default function StElmoRockyShoreline({
  mossMaps,
}: {
  mossMaps?: StElmoMossMaps;
} = {}) {
  const boulderScene = useGLTF(SHORELINE_BOULDER_PATHS.boulder).scene as THREE.Group;
  const mossyScene = useGLTF(SHORELINE_BOULDER_PATHS.mossy).scene as THREE.Group;

  const placements = useMemo(() => makeDenseShorelinePlacements(), []);

  const boulderPrototypes = useMemo(
    () => extractShorelinePrototypes(boulderScene, mossMaps),
    [boulderScene, mossMaps],
  );
  const mossyPrototypes = useMemo(
    () => extractShorelinePrototypes(mossyScene, mossMaps),
    [mossyScene, mossMaps],
  );

  // DISABLED: procedural coastal outcrop layer.
  // The faceted/generated slabs were producing the unwanted flat formations.
  const coastalBedrock = null;


  const bedrockMaterials = null;

  const SHORELINE_CHUNK_SIZE = 40;
  const MAX_SHORELINE_CULL_DIST_SQ = 55 * 55;
  const lastCameraPosition = useRef(new THREE.Vector3(Infinity, Infinity, Infinity));

  const containerRef = useRef<THREE.Group>(null);
  const chunksRef = useRef<{
    key: string;
    center: THREE.Vector3;
    group: THREE.Group;
    meshes: THREE.InstancedMesh[];
  }[]>([]);

  const chunks = useMemo(() => {
    const chunkMap = new Map<string, ShorelineRockPlacement[]>();
    for (const p of placements) {
      const cX = Math.floor(p.x / SHORELINE_CHUNK_SIZE);
      const key = `${cX}`;
      let list = chunkMap.get(key);
      if (!list) {
        list = [];
        chunkMap.set(key, list);
      }
      list.push(p);
    }

    const mat4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const sca = new THREE.Vector3();
    const euler = new THREE.Euler(0, 0, 0, "YXZ");

    const kinds: ("boulder" | "mossy")[] = ["boulder", "mossy"];
    const wetnessTiers: ("dry" | "damp" | "wet")[] = ["dry", "damp", "wet"];
    const mossTiers = [0, 1, 2];

    const chunkList: {
      key: string;
      center: THREE.Vector3;
      group: THREE.Group;
      meshes: THREE.InstancedMesh[];
    }[] = [];

    for (const [key, items] of chunkMap.entries()) {
      if (!items.length) continue;

      const center = new THREE.Vector3();
      for (const item of items) {
        center.x += item.x;
        center.z += item.z;
        center.y += item.baseY;
      }
      center.x /= items.length;
      center.z /= items.length;
      center.y /= items.length;

      const chunkGroup = new THREE.Group();
      chunkGroup.name = `st-elmo-coastal-boulder-chunk-${key}`;
      chunkGroup.position.copy(center);
      const chunkMeshes: THREE.InstancedMesh[] = [];

      kinds.forEach((kind) => {
        const prototypes = kind === "boulder" ? boulderPrototypes : mossyPrototypes;
        if (!prototypes.length) return;

        wetnessTiers.forEach((wTier) => {
          const mossList = wTier === "wet" ? [0] : mossTiers;

          mossList.forEach((mTier) => {
            const groupPlacements = items.filter(
              (p) =>
                p.kind === kind &&
                p.wetnessTier === wTier &&
                (wTier === "wet" || p.mossTier === mTier),
            );
            if (!groupPlacements.length) return;

            prototypes.forEach((proto, protoIdx) => {
              const material =
                wTier === "wet"
                  ? proto.materials.wet
                  : wTier === "damp"
                    ? proto.materials.damp[mTier]
                    : proto.materials.dry[mTier];

              const inst = new THREE.InstancedMesh(
                proto.geometry,
                material,
                groupPlacements.length,
              );
              inst.name = `st-elmo-coastal-${kind}-${protoIdx}-${wTier}-moss${mTier}-c${key}`;
              inst.castShadow = false;
              inst.receiveShadow = true;
              inst.frustumCulled = true;

              groupPlacements.forEach((p, idx) => {
                euler.set(p.pitch, p.yaw, p.roll, "YXZ");
                quat.setFromEuler(euler);
                sca.set(p.scaleX, p.scaleY, p.scaleZ);

                const localBox = proto.geometry.boundingBox;
                let minWorldY = Infinity;
                if (localBox) {
                  const min = localBox.min;
                  const max = localBox.max;
                  const corners = [
                    [min.x, min.y, min.z], [min.x, min.y, max.z],
                    [min.x, max.y, min.z], [min.x, max.y, max.z],
                    [max.x, min.y, min.z], [max.x, min.y, max.z],
                    [max.x, max.y, min.z], [max.x, max.y, max.z],
                  ];
                  const v = new THREE.Vector3();
                  for (const corner of corners) {
                    v.set(corner[0], corner[1], corner[2]);
                    v.multiply(sca).applyQuaternion(quat);
                    minWorldY = Math.min(minWorldY, v.y);
                  }
                }

                const extraEmbed = Math.min(1.10, Math.max(0.35, p.scaleY * 0.70 * 0.18));
                const groundedY = Number.isFinite(minWorldY)
                  ? p.baseY - minWorldY - extraEmbed
                  : p.baseY - extraEmbed;

                pos.set(p.x - center.x, groundedY - center.y, p.z - center.z);
                mat4.compose(pos, quat, sca);
                inst.setMatrixAt(idx, mat4);
              });

              inst.instanceMatrix.needsUpdate = true;
              inst.instanceMatrix.setUsage(THREE.StaticDrawUsage);
              inst.computeBoundingSphere();
              chunkGroup.add(inst);
              chunkMeshes.push(inst);
            });
          });
        });
      });

      chunkList.push({
        key,
        center,
        group: chunkGroup,
        meshes: chunkMeshes,
      });
    }

    return chunkList;
  }, [placements, boulderPrototypes, mossyPrototypes]);

  // This useEffect disposes cloned geometries/materials on unmount.
  useEffect(() => {
    chunksRef.current = chunks;
    const container = containerRef.current;
    if (!container) return;

    while (container.children.length > 0) {
      container.remove(container.children[0]);
    }
    for (const chunk of chunks) {
      container.add(chunk.group);
    }

    return () => {
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();

      for (const chunk of chunks) {
        for (const mesh of chunk.meshes) {
          geometries.add(mesh.geometry);
          const meshMaterials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          meshMaterials.forEach((material) => materials.add(material));
        }
      }

      geometries.forEach((geometry) => geometry.dispose());
      materials.forEach((material) => material.dispose());
    };
  }, [chunks]);

  useFrame((state) => {
    const cam = state.camera;
    const dxCam = cam.position.x - lastCameraPosition.current.x;
    const dzCam = cam.position.z - lastCameraPosition.current.z;
    if (dxCam * dxCam + dzCam * dzCam < 0.64) return;
    lastCameraPosition.current.copy(cam.position);

    const camX = cam.position.x;
    const camZ = cam.position.z;
    for (const chunk of chunksRef.current) {
      const dx = chunk.center.x - camX;
      const dz = chunk.center.z - camZ;
      chunk.group.visible = dx * dx + dz * dz < MAX_SHORELINE_CULL_DIST_SQ;
    }
  });

  return (
    <group ref={containerRef} name="st-elmo-coastal-rocky-landscape" />
  );
}


