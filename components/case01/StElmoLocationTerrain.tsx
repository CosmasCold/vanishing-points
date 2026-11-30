"use client";

import { installShedWindowGrime } from "./StElmoShedFinish";


import StElmoJettyBushRecovery from "./StElmoJettyBushRecovery";
import StElmoJettyBushLandwardFill from "./StElmoJettyBushLandwardFill";

import * as THREE from "three";
import { useEffect, useMemo, useRef, useState } from "react";
import { Html, useGLTF, useTexture } from "@react-three/drei";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { stElmoTerrainHeight as stElmoBaseTerrainHeight } from "./StElmoTerrainMath";
import StElmoPacificGerstnerOcean from "./StElmoOcean";
import StElmoForestFloorPatches from "./StElmoForestFloorPatches";
import StElmoExteriorDebrisScatter from "./StElmoExteriorDebris";
import {
  applyExteriorWindToMaterial,
  getSharedDepthMaterial,
  sharedStaticDepthMaterial,
} from "./StElmoExteriorWeathering";
import { initAssetLoadingManager } from "@/lib/case01/assetUrlResolver";
import ProximityGate from "./ProximityGate";

const ST_ELMO_GEAR_PATH = "/objects/case01/gear/cc0_gear.glb";
const ST_ELMO_SIMPLE_GEAR_PATH = "/objects/case01/gear/simple_gear.glb";
const ST_ELMO_CART_PATH = "/objects/case01/maintenance_cart/wooden_cart_01.glb";
const ST_ELMO_LITTLE_POST_PATH = "/objects/case01/trail/little_post_fbx.glb";

function StElmoLittlePost() {
  const { scene } = useGLTF(ST_ELMO_LITTLE_POST_PATH);

  const post = useMemo(() => {
    const root = scene.clone(true);
    const bounds = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    // Normalize the supplied little post to a believable trail-sign height.
    const targetHeight = 1.60;
    const scale = size.y > 0 ? targetHeight / size.y : 1;
    root.scale.setScalar(scale);

    const scaledBounds = new THREE.Box3().setFromObject(root);
    const center = new THREE.Vector3();
    scaledBounds.getCenter(center);
    root.position.x -= center.x;
    root.position.z -= center.z;
    root.position.y -= scaledBounds.min.y;

    root.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      // Give the supplied post a salt-weathered/lightened timber treatment while
      // preserving any texture maps authored into the asset.
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((sourceMaterial) => {
          const material = sourceMaterial.clone() as THREE.Material & {
            color?: THREE.Color;
            roughness?: number;
            metalness?: number;
          };
          if (material.color) material.color.setRGB(0.92, 0.90, 0.85);
          if (typeof material.roughness === "number") material.roughness = Math.max(material.roughness, 0.32);
          if (typeof material.metalness === "number") material.metalness = Math.min(material.metalness, 0.02);
          material.needsUpdate = true;
          return material;
        });
      } else {
        const material = mesh.material.clone() as THREE.Material & {
          color?: THREE.Color;
          roughness?: number;
          metalness?: number;
        };
        if (material.color) material.color.setRGB(0.92, 0.90, 0.85);
        if (typeof material.roughness === "number") material.roughness = Math.max(material.roughness, 0.32);
        if (typeof material.metalness === "number") material.metalness = Math.min(material.metalness, 0.02);
        material.needsUpdate = true;
        mesh.material = material;
      }

      mesh.userData.stElmoAssetKind = "trail_signpost";
    });

    return root;
  }, [scene]);

  useEffect(() => {
    return () => {
      const materials = new Set<THREE.Material>();
      post.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh) return;
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((material) => materials.add(material));
        } else if (mesh.material) {
          materials.add(mesh.material);
        }
      });
      materials.forEach((material) => material.dispose());
    };
  }, [post]);

  return <primitive object={post} dispose={null} />;
}

function StElmoSimpleGearFieldSpecimen() {
  const { scene } = useGLTF(ST_ELMO_SIMPLE_GEAR_PATH);

  const specimen = useMemo(() => {
    const sourceMesh = scene.getObjectByProperty("isMesh", true) as THREE.Mesh | null;
    if (!sourceMesh || !sourceMesh.geometry) return new THREE.Group();

    const geometry = sourceMesh.geometry.clone();
    geometry.computeBoundingBox();
    const bounds = geometry.boundingBox;
    if (!bounds) return new THREE.Group();

    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    bounds.getSize(size);
    bounds.getCenter(center);

    // The supplied simple gear is authored standing in the XY plane.
    // Rotate the raw geometry onto the ground so its face reads as a gear.
    geometry.translate(-center.x, -center.y, -center.z);
    geometry.rotateX(Math.PI / 2);
    geometry.computeBoundingBox();

    const rotatedBounds = geometry.boundingBox;
    if (!rotatedBounds) return new THREE.Group();

    const rotatedSize = new THREE.Vector3();
    rotatedBounds.getSize(rotatedSize);
    const diameter = Math.max(rotatedSize.x, rotatedSize.z);
    const targetDiameter = 0.18;
    const scale = diameter > 0 ? targetDiameter / diameter : 1;
    geometry.scale(scale, scale, scale);

    const material = Array.isArray(sourceMesh.material)
      ? sourceMesh.material.map((m) => m.clone())
      : sourceMesh.material.clone();

    const gear = new THREE.Mesh(geometry, material);
    gear.position.y = 0.012;
    gear.castShadow = true;
    gear.receiveShadow = true;
    gear.userData.stElmoEvidence = true;
    gear.userData.stElmoEvidenceId = "E-04B";
    gear.userData.stElmoEvidenceType = "field_specimen";

    return gear;
  }, [scene]);

  useEffect(() => {
    return () => {
      const materials = new Set<THREE.Material>();
      specimen.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh) return;
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((material) => materials.add(material));
        } else if (mesh.material) {
          materials.add(mesh.material);
        }
      });
      specimen.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (mesh.isMesh && mesh.geometry) mesh.geometry.dispose();
      });
      materials.forEach((material) => material.dispose());
    };
  }, [specimen]);

  return <primitive object={specimen} dispose={null} />;
}

function StElmoGearRustFieldSpecimen() {
  const { scene } = useGLTF(ST_ELMO_GEAR_PATH);

  const specimen = useMemo(() => {
    const sourceMesh = scene.getObjectByName("GearRust")?.getObjectByProperty("isMesh", true) as THREE.Mesh | null;
    if (!sourceMesh || !sourceMesh.geometry) return new THREE.Group();

    const geometry = sourceMesh.geometry.clone();
    geometry.computeBoundingBox();
    const bounds = geometry.boundingBox;
    if (!bounds) return new THREE.Group();

    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    bounds.getSize(size);
    bounds.getCenter(center);

    geometry.translate(-center.x, -center.y, -center.z);
    geometry.scale(0.18 / Math.max(size.x, size.z), 0.18 / Math.max(size.x, size.z), 0.18 / Math.max(size.x, size.z));

    const material = Array.isArray(sourceMesh.material)
      ? sourceMesh.material.map((m) => m.clone())
      : sourceMesh.material.clone();

    const gear = new THREE.Mesh(geometry, material);
    gear.position.y = 0.012;
    gear.castShadow = true;
    gear.receiveShadow = true;
    gear.userData.stElmoEvidence = true;
    gear.userData.stElmoEvidenceId = "E-04B";
    gear.userData.stElmoEvidenceType = "field_specimen";

    return gear;
  }, [scene]);

  useEffect(() => {
    return () => {
      const materials = new Set<THREE.Material>();
      specimen.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh) return;
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((material) => materials.add(material));
        } else if (mesh.material) {
          materials.add(mesh.material);
        }
      });
      specimen.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (mesh.isMesh && mesh.geometry) mesh.geometry.dispose();
      });
      materials.forEach((material) => material.dispose());
    };
  }, [specimen]);

  return <primitive object={specimen} dispose={null} />;
}

function StElmoMaintenanceCart() {
  const { scene } = useGLTF(ST_ELMO_CART_PATH);

  const cart = useMemo(() => {
    const root = scene.clone(true);
    const bounds = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    const targetHeight = 1.60;
    const scale = size.y > 0 ? targetHeight / size.y : 1;
    root.scale.setScalar(scale);

    const scaledBounds = new THREE.Box3().setFromObject(root);
    const scaledCenter = new THREE.Vector3();
    scaledBounds.getCenter(scaledCenter);
    root.position.x -= scaledCenter.x;
    root.position.z -= scaledCenter.z;
    root.position.y -= scaledBounds.min.y;

    root.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.stElmoAssetKind = "maintenance_cart";
      mesh.userData.stElmoCollision = true;
    });

    return root;
  }, [scene]);

  return <primitive object={cart} dispose={null} />;
}

// [OPTIMIZATION: On-demand load] 
// [OPTIMIZATION: On-demand load] 
// [OPTIMIZATION: On-demand load] 
// [OPTIMIZATION: On-demand load] 
import StElmoDeadwood from "./StElmoDeadwood";
import StElmoPuddles from "./StElmoPuddles";
import StElmoRockyShoreline from "./StElmoRockyShoreline";
import StElmoCoastalBoulderJetty from "./StElmoCoastalBoulderJetty";

// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// NATURAL MULTI-SCALE FOREST FLOOR RELIEF & MICROTOPOGRAPHY
// ---------------------------------------------------------------------------
// Accumulated, eroded, and disturbed coastal forest floor relief consisting of:
// - Multi-scale overlapping landforms (large structural, medium, small detritus)
// - Deterministic asymmetric features (skewed profiles: gentle slope + steeper drop)
// - Elongated curving ridges, drainage swales feeding existing puddles/damp areas
// - Hilltop secondary relief (shelves, gullies, rounded shoulders on the 3 hills)
// - Spatial density variation (quiet calm ground vs. heavily weathered zones)
// - Biotic ground collars around anchor boulders and mature tree flares
// - Smooth C2 continuous blending, zero sinusoidal repetition or procedural noise look
// ---------------------------------------------------------------------------
export const ST_ELMO_FOREST_RELIEF_STRENGTH = 1.0;

function reliefSmoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

const RELIEF_LANDMARK_ZONES = [
  { x: 13.1564, z: 9.9946, innerR: 12, outerR: 16 }, // Current lighthouse apron
  { x: -5, z: -10, innerR: 22, outerR: 28 },    // Keeper's house clearing
  { x: -18, z: 5, innerR: 15, outerR: 20 },     // West walkway
  { x: 18, z: 5, innerR: 15, outerR: 20 },      // East grounds
  { x: 72, z: -104, innerR: 10, outerR: 15 },   // Cemetery
  { x: -128, z: -91, innerR: 13, outerR: 18 },  // Ruins
  { x: 118, z: 27, innerR: 13, outerR: 18 },    // Cave
  { x: -104, z: -78, innerR: 11, outerR: 16 },  // Observation
  { x: 86, z: 10, innerR: 11, outerR: 16 },     // Landing
  { x: -52, z: -103, innerR: 10, outerR: 15 },  // Clearing
  { x: 30, z: -31, innerR: 9, outerR: 14 },     // Shed
];

interface AsymmetricLandform {
  x: number;
  z: number;
  ru: number;
  rv: number;
  cos: number;
  sin: number;
  amp: number;
  skewU: number;
  skewV: number;
  curve: number;
  maxR: number;
}

function makeLandform(
  x: number,
  z: number,
  ru: number,
  rv: number,
  angleDeg: number,
  amp: number,
  skewU = 0,
  skewV = 0,
  curve = 0
): AsymmetricLandform {
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const maxR = Math.max(ru, rv) * (1 + Math.max(Math.abs(skewU), Math.abs(skewV))) * 1.25;
  return { x, z, ru, rv, cos, sin, amp, skewU, skewV, curve, maxR };
}

// C2-continuous tri-cube asymmetric falloff
function evalAsymmetricLandform(x: number, z: number, f: AsymmetricLandform): number {
  const dx = x - f.x;
  const dz = z - f.z;
  if (Math.abs(dx) > f.maxR || Math.abs(dz) > f.maxR) return 0;

  const u = dx * f.cos - dz * f.sin;
  const v = dx * f.sin + dz * f.cos - (f.curve || 0) * (u / f.ru) ** 2;

  const skewU = f.skewU || 0;
  const skewV = f.skewV || 0;
  const denomU = f.ru * (1 + skewU * (u / (f.ru + Math.abs(u))));
  const denomV = f.rv * (1 + skewV * (v / (f.rv + Math.abs(v))));

  const d2 = (u / denomU) ** 2 + (v / denomV) ** 2;
  if (d2 >= 1.0) return 0;

  const falloff = 1 - d2;
  return f.amp * falloff * falloff * falloff;
}

const NATURAL_LANDFORMS: AsymmetricLandform[] = [
  // 1. Large-Scale Structural & Hill Secondary Relief (West Hill, East Hill, South Ridges, and forest basins)
  // West Hill: Mid-slope terraced shelf, erosion gully, shoulder knoll, north spur
  makeLandform(-74, -46, 20, 12, -20, 0.38, 0.45, 0.0),
  makeLandform(-90, -62, 24, 8, 45, -0.32, -0.3, 0.0, 0.25),
  makeLandform(-66, -68, 16, 10, 15, 0.35, 0.35, 0.0),
  makeLandform(-80, -28, 18, 9, -35, 0.30, 0.4, 0.0),

  // East Hill: Terraced shelf, drainage chute, crest shoulder, south spur
  makeLandform(76, -44, 18, 11, 22, 0.34, 0.42, 0.0),
  makeLandform(92, -58, 22, 7, -40, -0.28, -0.25, 0.0, -0.2),
  makeLandform(86, -30, 16, 9, -15, 0.32, 0.36, 0.0),
  makeLandform(78, -72, 19, 10, 30, 0.28, 0.3, 0.0),

  // South Ridges & Broad Basins
  makeLandform(-15, -104, 18, 11, 5, -0.22, -0.2, 0.0),
  makeLandform(42, -108, 19, 10, -25, 0.32, 0.32, 0.0),
  makeLandform(-45, -112, 26, 12, 32, 0.28, 0.35, 0.0),
  makeLandform(-32, -72, 25, 16, 20, -0.22, 0.4, 0.0),
  makeLandform(36, -84, 23, 15, -15, -0.20, -0.3, 0.0),
  makeLandform(-18, -126, 19, 13, 10, 0.18, 0.3, 0.0),
  makeLandform(28, -122, 21, 14, -25, -0.16, -0.25, 0.0),
  makeLandform(22, -55, 20, 13, 38, 0.22, 0.4, 0.0),

  // 2. Drainage Swales feeding naturally toward existing puddles & mud patches
  makeLandform(-2.6, -131, 8.5, 3.2, 28, -0.09, 0.3, 0.0, 0.15),
  makeLandform(4.0, -107, 9.0, 3.6, -24, -0.10, -0.3, 0.0, -0.15),
  makeLandform(-5.2, -86, 8.5, 3.5, 18, -0.11, 0.35, 0.0),
  makeLandform(4.6, -66, 9.5, 3.8, -15, -0.09, -0.25, 0.0),
  makeLandform(-3.6, -48, 8.5, 3.4, 20, -0.08, 0.2, 0.0),
  makeLandform(-39, -73, 13.0, 5.5, 32, -0.13, 0.3, 0.0),
  makeLandform(37, -65, 12.0, 5.0, -28, -0.12, -0.3, 0.0),

  // 3. Medium-Scale Asymmetric Mounds & Hollows (natural landscape rhythm)
  makeLandform(-14, -115, 9.0, 5.5, 42, 0.15, 0.4, 0.1),
  makeLandform(16, -110, 8.5, 5.0, -35, 0.14, -0.35, -0.1),
  makeLandform(-25, -100, 10.0, 6.0, 18, 0.16, 0.45, 0.0),
  makeLandform(12, -94, 7.5, 4.8, -20, 0.13, -0.3, 0.1),
  makeLandform(-16, -84, 8.0, 5.2, 55, 0.15, 0.35, 0.0),
  makeLandform(24, -78, 9.5, 5.8, -48, 0.17, -0.4, 0.0),
  makeLandform(-11, -68, 7.0, 4.5, 25, 0.12, 0.3, 0.0),
  makeLandform(18, -60, 8.5, 5.2, -15, 0.15, -0.35, 0.0),
  makeLandform(-26, -54, 9.0, 5.5, 60, 0.16, 0.4, 0.0),
  makeLandform(8, -44, 7.5, 4.5, -30, 0.12, -0.25, 0.0),
  makeLandform(-8, -130, 7.0, 4.2, 10, 0.11, 0.3, 0.0),
  makeLandform(15, -134, 8.0, 4.8, -40, 0.13, -0.35, 0.0),

  makeLandform(-21, -120, 8.5, 5.0, -25, -0.12, -0.3, 0.0),
  makeLandform(23, -117, 8.0, 4.8, 30, -0.11, 0.35, 0.0),
  makeLandform(-7, -110, 6.5, 4.0, -45, -0.09, -0.25, 0.0),
  makeLandform(17, -102, 7.5, 4.5, 20, -0.10, 0.3, 0.0),
  makeLandform(-27, -92, 9.0, 5.5, -35, -0.14, -0.4, 0.0),
  makeLandform(27, -89, 8.5, 5.2, 45, -0.13, 0.35, 0.0),
  makeLandform(-14, -78, 7.0, 4.2, -15, -0.10, -0.3, 0.0),
  makeLandform(19, -70, 7.5, 4.6, 35, -0.11, 0.3, 0.0),
  makeLandform(-23, -62, 8.0, 5.0, -50, -0.12, -0.35, 0.0),
  makeLandform(11, -52, 6.8, 4.0, 15, -0.09, 0.25, 0.0),
  makeLandform(-5, -40, 6.5, 3.8, -20, -0.08, -0.2, 0.0),
];

const ANCHOR_BOULDER_POSITIONS: [number, number][] = [
  [-8.8, -120.2],
  [9.4, -114.6],
  [-14.6, -98.4],
  [13.8, -91.2],
  [-9.2, -84.6],
  [15.4, -74.2],
  [-13.8, -63.6],
  [11.2, -54.8],
  [-7.6, -44.2],
  [-24.2, -78.4],
  [21.6, -68.8],
];

// 3. Tree root flare and buttress mound coordinates: [x, z, r, amp, angle, phi]
// Provides physical soil accumulation around conifer trunks and bare maples to eliminate flat cuts
const PROMINENT_TREE_COLLARS: [number, number, number, number, number, number][] = [
  [-25.6, -127.1, 2.2, 0.055, -0.6, 0.8],
  [-16.2, -126.8, 1.8, 0.048, -0.9, 1.4],
  [-6.97, -119.8, 1.9, 0.052, -0.4, 0.5],
  [19.2, -121.6, 1.8, 0.045, 0.7, 1.9],
  [28.1, -123.3, 2.0, 0.050, 0.9, 1.1],
  [-37.6, -117.9, 2.1, 0.052, -1.1, 2.3],
  [-20.1, -106.2, 2.2, 0.060, -0.5, 0.7],
  [17.5, -101.6, 2.4, 0.065, 0.4, 1.8],
  [23.0, -101.8, 2.0, 0.050, 0.8, 0.9],
  [-30.7, -98.8, 2.1, 0.054, -0.8, 1.6],
  [-15.4, -91.9, 2.3, 0.062, -0.6, 1.2],
  [16.8, -91.1, 2.3, 0.064, 0.5, 2.1],
  [-24.1, -87.1, 2.0, 0.050, -0.7, 0.4],
  [37.6, -80.2, 2.1, 0.052, 0.6, 1.5],
  [-13.2, -74.9, 2.2, 0.058, -0.5, 1.7],
  [-31.4, -70.5, 2.1, 0.052, -0.9, 0.8],
  [-13.3, -64.6, 2.3, 0.062, -0.4, 2.2],
  [-8.23, -62.3, 2.2, 0.058, -0.3, 0.9],
  [-29.4, -59.0, 2.1, 0.050, -0.8, 1.3],
  [-40.5, -58.1, 2.0, 0.048, -1.0, 2.0],
  [10.1, -42.3, 2.2, 0.056, 0.3, 1.1],
  [-33.6, -42.2, 2.5, 0.068, -0.7, 1.8],
  [-24.2, -39.4, 2.0, 0.050, -0.6, 0.5],
  [55.6, -24.1, 2.2, 0.055, 0.8, 1.4],
  [58.1, -22.1, 2.3, 0.058, 0.7, 2.0],
];

function evalBioticRelief(x: number, z: number): number {
  let bio = 0;
  // A. Anchor boulders
  for (let i = 0; i < ANCHOR_BOULDER_POSITIONS.length; i++) {
    const [bx, bz] = ANCHOR_BOULDER_POSITIONS[i];
    const dx = x - bx;
    const dz = z - bz;
    const d2 = dx * dx + dz * dz;
    if (d2 > 25.0) continue;
    const d = Math.sqrt(d2);
    if (d < 2.5) {
      const w = 1 - d / 2.5;
      bio += 0.08 * w * w;
    } else if (d < 4.5) {
      const w = Math.sin(((d - 2.5) / 2.0) * Math.PI);
      bio -= 0.035 * w;
    }
  }

  // B. Tree root buttress mounds (asymmetric ground buildup around trunks)
  for (let i = 0; i < PROMINENT_TREE_COLLARS.length; i++) {
    const [tx, tz, r, amp, angle, phi] = PROMINENT_TREE_COLLARS[i];
    const dx = x - tx;
    const dz = z - tz;
    const maxR = r * 1.35;
    if (Math.abs(dx) > maxR || Math.abs(dz) > maxR) continue;
    const d2 = dx * dx + dz * dz;
    if (d2 > maxR * maxR) continue;

    const d = Math.sqrt(d2);
    const theta = Math.atan2(dz, dx);
    const dirBias = 0.72 + 0.28 * Math.cos(theta - angle);
    const lobeR = r * (1.0 + 0.22 * Math.cos(3 * theta + phi));
    if (d >= lobeR) continue;

    const w = 1.0 - d / lobeR;
    bio += amp * dirBias * w * w;
  }

  return bio;
}

// Organic soil detritus field with domain warping and power-law flattening
function evalSoilDetritus(x: number, z: number): number {
  const xw = x + 1.25 * Math.sin(0.18 * z + 1.1) + 0.55 * Math.cos(0.38 * x - 0.7);
  const zw = z + 1.25 * Math.cos(0.16 * x - 0.9) - 0.55 * Math.sin(0.35 * z + 1.8);

  const t1 = 0.920 * xw + 0.391 * zw;
  const t2 = 0.615 * xw - 0.788 * zw;
  const t3 = 0.156 * xw + 0.988 * zw;

  const rawW =
    0.52 * Math.sin(t1 * 0.68 + 1.3) * Math.cos(t2 * 0.62 - 0.9) +
    0.32 * Math.sin(t2 * 1.18 + 2.1) * Math.cos(t3 * 1.08 + 0.4) +
    0.16 * Math.sin(t3 * 1.92 - 1.2) * Math.cos(t1 * 1.72 + 1.6);

  // Power transform flattens bottoms of hollows and rounds soil hummocks
  return Math.sign(rawW) * Math.pow(Math.abs(rawW), 1.42) * 0.052;
}

// Spatial terrain activity field controlling feature density across the landscape
function evalActivityField(x: number, z: number): number {
  const dNoise =
    0.54 +
    0.26 * Math.sin(0.042 * x + 0.028 * z + 1.5) * Math.cos(0.032 * x - 0.048 * z - 0.9) +
    0.18 * Math.sin(0.075 * x - 0.055 * z + 2.2);
  return Math.max(0.22, Math.min(0.96, dNoise));
}

export function stElmoForestFloorRelief(x: number, z: number): number {
  let landformSum = 0;
  for (let i = 0; i < NATURAL_LANDFORMS.length; i++) {
    landformSum += evalAsymmetricLandform(x, z, NATURAL_LANDFORMS[i]);
  }

  const bioSum = evalBioticRelief(x, z);
  const detritus = evalSoilDetritus(x, z);
  const activity = evalActivityField(x, z);

  const rawRelief = landformSum + (bioSum + detritus) * activity;

  // 1. Trail protection mask (trail center is completely flat/walkable)
  let trailFade = 1.0;
  if (z >= -144 && z <= 8) {
    const evalRes = evalTrailAt(x, z);
    if (evalRes.inCenter) {
      trailFade = 0.0;
    } else if (evalRes.inPath) {
      trailFade = reliefSmoothstep(0.52, 1.0, evalRes.normalizedDist) * 0.30;
    } else {
      const distOutside = -evalRes.signedDistToEdge;
      trailFade = reliefSmoothstep(0.0, 1.6, distOutside);
    }
  }

  // 2. Landmark clearings protection
  let landmarkFade = 1.0;
  for (const zone of RELIEF_LANDMARK_ZONES) {
    const d = Math.hypot(x - zone.x, z - zone.z);
    if (d < zone.outerR) {
      const fade = reliefSmoothstep(zone.innerR, zone.outerR, d);
      landmarkFade = Math.min(landmarkFade, fade);
    }
  }

  // 3. Coastal / cliff frontage & island perimeter protection
  const coastalFade = reliefSmoothstep(2.0, -6.0, z);
  const southFade = reliefSmoothstep(-140.0, -134.0, z);
  const edgeFade = reliefSmoothstep(132.0, 118.0, Math.abs(x));

  const totalMask = trailFade * landmarkFade * coastalFade * southFade * edgeFade;

  const clampedRelief = Math.max(-0.42, Math.min(0.48, rawRelief));
  return clampedRelief * totalMask * ST_ELMO_FOREST_RELIEF_STRENGTH;
}

export function stElmoTerrainHeight(x: number, z: number): number {
  const base = stElmoBaseTerrainHeight(x, z);
  const relief = stElmoForestFloorRelief(x, z);
  return base + relief;
}

export function stElmoTerrainSlope(x: number, z: number, eps = 0.5): { slope: number; dhdx: number; dhdz: number } {
  const dhdx = (stElmoTerrainHeight(x + eps, z) - stElmoTerrainHeight(x - eps, z)) / (2 * eps);
  const dhdz = (stElmoTerrainHeight(x, z + eps) - stElmoTerrainHeight(x, z - eps)) / (2 * eps);
  const slope = Math.sqrt(dhdx * dhdx + dhdz * dhdz);
  return { slope, dhdx, dhdz };
}

/**
 * GEOMETRY DEFORMATION FOR THE EXISTING GROUND PLANE
 * Deforms the vertices of `st-elmo-primary-ground` directly to create natural
 * multi-scale coastal rocky irregularity (broad undulations, shallow depressions,
 * rocky shelves, low ridges, and subtle surface breakup) without altering
 * stElmoTerrainHeight(), player collision, or hillside/coastal bluff topology.
 */
export function evalGroundGeometryDeformation(x: number, z: number): number {
  // 1. Boundary and structural protection masks
  // Coastal bluff & cliff lip connection (exact 0.0 at z >= 18.2)
  if (z >= 18.2) return 0.0;
  const coastalMask = reliefSmoothstep(18.2, 15.5, z);

  // Outer perimeter limits
  const southMask = reliefSmoothstep(-140.0, -132.0, z);
  const eastWestMask = reliefSmoothstep(125.0, 105.0, Math.abs(x));

  // Structure clearings (foundations stay level and flush)
  // Keeper's house clearing
  const dHouse = Math.hypot(x - 0, z - (-1));
  const houseMask = reliefSmoothstep(8.5, 14.0, dHouse);

  // Lighthouse apron
  const dLight = Math.hypot(x - 13.1564, z - 9.9946);
  const lightMask = reliefSmoothstep(11.0, 16.0, dLight);

  // Shed clearing
  const dShed = Math.hypot(x - 30, z - (-31));
  const shedMask = reliefSmoothstep(5.0, 9.0, dShed);

  // Trail tread mask (smooth walkable path, rocky shoulders)
  let trailMask = 1.0;
  if (z >= -144 && z <= 8) {
    let centerX = 0;
    if (z >= -40) {
      const t = (z + 40) / 48;
      centerX = -Math.sin(t * Math.PI) * 1.5;
    } else if (z >= -80) {
      const t = (z + 80) / 40;
      centerX = Math.sin(t * Math.PI) * 2.0;
    }
    const dist = Math.abs(x - centerX);
    trailMask = reliefSmoothstep(1.2, 3.2, dist);
  }

  const combinedMask = coastalMask * southMask * eastWestMask * houseMask * lightMask * shedMask;
  if (combinedMask <= 0.0001) return 0.0;

  // 2. Geological Character & Spatial Activity Field (Domain Warping)
  const warpX = x + 2.8 * Math.sin(0.08 * z + 0.5) + 1.4 * Math.cos(0.14 * x - 0.8);
  const warpZ = z + 2.8 * Math.cos(0.07 * x + 1.2) - 1.4 * Math.sin(0.12 * z + 0.3);

  // Spatial character: quiet soil basins vs. rugged rocky shelves/outcrops
  const rockiness = Math.max(0.15, Math.min(0.95,
    0.52 +
    0.28 * Math.sin(0.038 * warpX + 0.024 * warpZ + 1.2) +
    0.20 * Math.cos(0.055 * warpX - 0.042 * warpZ - 0.7)
  ));

  // 3. Large-Scale Undulations & Shelves (15m - 40m scale)
  const u1 = 0.866 * warpX + 0.500 * warpZ;
  const v1 = -0.500 * warpX + 0.866 * warpZ;

  const broadSwell =
    0.22 * Math.sin(u1 * 0.045 + 0.4) * Math.cos(v1 * 0.038 - 0.6) +
    0.15 * Math.sin(warpX * 0.072 - warpZ * 0.051 + 2.1);

  const shelfPhase = Math.sin(u1 * 0.065 + 1.8);
  const rockyShelf = 0.16 * Math.tanh(shelfPhase * 2.5) * rockiness;
  const largeScale = broadSwell + rockyShelf;

  // 4. Distinct Rolling Small-to-Medium Forest Hills (4m - 15m scale mounds)
  const u2 = 0.707 * warpX - 0.707 * warpZ;
  const v2 = 0.707 * warpX + 0.707 * warpZ;

  const hill1 = Math.sin(u2 * 0.12 + 1.1) * Math.cos(v2 * 0.09 - 0.4);
  const hill2 = Math.sin(v2 * 0.15 + 0.7) * Math.cos(u2 * 0.11 + 1.8);
  
  // Substantial rolling forest mounds (amplitude 0.35m to 0.70m)
  const rollingHills = (hill1 * 0.45 + hill2 * 0.38) * (0.6 + 0.4 * rockiness);

  // 5. Fine Surface Breakup & Pitting
  const fine1 = Math.sin(x * 0.65 + z * 0.45 + 0.8) * Math.cos(x * 0.42 - z * 0.58);
  const fine2 = Math.sin(x * 1.15 - z * 0.85 + 2.3) * Math.cos(x * 0.78 + z * 1.05);
  const pitNoise = Math.sin(x * 2.1 + z * 1.8) * Math.cos(x * 1.5 - z * 2.2);
  const forestPitting = -Math.abs(pitNoise) * 0.05 + (fine1 * 0.03 + fine2 * 0.02);

  const effectiveHills = rollingHills * (0.3 + 0.7 * trailMask);
  const effectivePits = forestPitting * trailMask;

  return (largeScale + effectiveHills + effectivePits) * combinedMask;
}

function buildTerrainGeometry() {
  const width = 600;
  const depth = 320;
  const segmentsX = 480;
  const segmentsZ = 320;
  const positions: number[] = [];
  const indices: number[] = [];
  const uvs: number[] = [];

  // The primary ground must STOP inland of the new coastal rock apron.
  // Previously the rectangular ground mesh continued all the way to z=20,
  // so its outer portions projected past the rock transition toward the sea.
  // Keep a small, irregular inland lip so the apron owns the entire seaward
  // transition instead of having grass/soil sticking through it.
  const coastalCutZ = (x: number) => {
    const ax = Math.abs(x);
    if (ax >= 118) return 14.7;
    if (ax <= 102) {
      return 15.15 +
        0.22 * Math.sin(x * 0.052) +
        0.10 * Math.sin(x * 0.137 + 0.8);
    }
    const t = (ax - 102) / 16;
    const inner = 15.15 +
      0.22 * Math.sin(x * 0.052) +
      0.10 * Math.sin(x * 0.137 + 0.8);
    return THREE.MathUtils.lerp(inner, 14.7, THREE.MathUtils.smoothstep(t, 0, 1));
  };

  for (let iz = 0; iz <= segmentsZ; iz += 1) {
    const z = 20 - (depth * iz) / segmentsZ;
    const v = 1 - iz / segmentsZ;
    for (let ix = 0; ix <= segmentsX; ix += 1) {
      const x = -width / 2 + (width * ix) / segmentsX;
      const u = ix / segmentsX;
      const yDeform = evalGroundGeometryDeformation(x, z);
      positions.push(x, stElmoTerrainHeight(x, z) - 0.05 + yDeform, z);
      uvs.push(u, v);
    }
  }

  const stride = segmentsX + 1;
  for (let iz = 0; iz < segmentsZ; iz += 1) {
    for (let ix = 0; ix < segmentsX; ix += 1) {
      const a = iz * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;

      // Do not allow any coastal-facing triangle to cross the rock apron
      // boundary. This is intentionally a geometry cut, not a material fade.
      // Material blending cannot stop the physical ground from protruding.
      const ax = positions[a * 3];
      const bx = positions[b * 3];
      const cx = positions[c * 3];
      const dx = positions[d * 3];
      const az = positions[a * 3 + 2];
      const bz = positions[b * 3 + 2];
      const cz = positions[c * 3 + 2];
      const dz = positions[d * 3 + 2];
      const inside = (x: number, z: number) => z <= coastalCutZ(x) + 0.01;

      if (inside(ax, az) && inside(bx, bz) && inside(cx, cz)) {
        indices.push(a, b, c);
      }
      if (inside(bx, bz) && inside(dx, dz) && inside(cx, cz)) {
        indices.push(b, d, c);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function buildConformingPatchGeometry(
  centerX: number,
  centerZ: number,
  width: number,
  depth: number,
  rotation: number,
  segmentsX = 8,
  segmentsZ = 6,
  offset = 0.01,
) {
  const positions: number[] = [];
  const indices: number[] = [];
  const uvs: number[] = [];
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);

  for (let iz = 0; iz <= segmentsZ; iz += 1) {
    const vz = (iz / segmentsZ - 0.5) * depth;
    for (let ix = 0; ix <= segmentsX; ix += 1) {
      const vx = (ix / segmentsX - 0.5) * width;
      const x = centerX + vx * cos - vz * sin;
      const z = centerZ + vx * sin + vz * cos;
      positions.push(x, stElmoTerrainHeight(x, z) + offset, z);
      uvs.push(ix / segmentsX, 1 - iz / segmentsZ);
    }
  }

  const stride = segmentsX + 1;
  for (let iz = 0; iz < segmentsZ; iz += 1) {
    for (let ix = 0; ix < segmentsX; ix += 1) {
      const a = iz * stride + ix;
      const b = a + 1;
      const c = a + stride;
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

export function trailCenterlineX(z: number): number {
  const t = Math.max(0, Math.min(1, (z + 142) / 144));
  return Math.sin(t * Math.PI * 2.1) * 1.25 + Math.sin(t * Math.PI * 5.4) * 0.55;
}

/**
 * Nominal base trail width widened by ~18% (15-20% increase requested).
 * Base widened from 1.42 -> 1.68m.
 * Clamped between 1.24m and 2.30m (previously 1.05m and 1.95m).
 */
export function trailWidthAt(t: number): number {
  const base = 1.68;
  const wideSpots = 0.38 * (Math.sin(t * Math.PI * 2.6) ** 2);
  const narrowChoke = -0.29 * (Math.sin(t * Math.PI * 4.8) ** 2);
  const gentleNoise = 0.14 * Math.cos(t * Math.PI * 9.3);
  return Math.min(2.30, Math.max(1.24, base + wideSpots + narrowChoke + gentleNoise));
}

export type TrailBounds = {
  cx: number;
  nominalHalfWidth: number;
  leftHalfWidth: number;
  rightHalfWidth: number;
  leftEdgeX: number;
  rightEdgeX: number;
};

/**
 * Authoritative trail boundary function.
 * Computes deterministic independent left and right edge variation using
 * multi-frequency pseudo-random harmonics with different phase seeds per side,
 * plus occasional shallow bites into the path margin.
 */
export function getTrailBounds(z: number): TrailBounds {
  const t = Math.max(0, Math.min(1, (z + 142) / 144));
  const cx = trailCenterlineX(z);
  const nominalHalfWidth = trailWidthAt(t) * 0.5;

  // Independent LEFT edge variation (seed = 37.19)
  const leftNoise =
    Math.sin(z * 0.173 + 37.19) * 0.48 +
    Math.cos(z * 0.437 + 12.83) * 0.32 +
    Math.sin(z * 1.117 + 51.47) * 0.14 +
    Math.cos(z * 2.371 + 83.21) * 0.06;
  const leftBite = -Math.max(0, Math.sin(z * 0.281 + 19.34)) * 0.15;
  const leftDelta = leftNoise * 0.18 + leftBite;

  // Independent RIGHT edge variation (seed = 91.43)
  const rightNoise =
    Math.sin(z * 0.161 + 91.43) * 0.48 +
    Math.cos(z * 0.419 + 64.27) * 0.32 +
    Math.sin(z * 1.087 + 29.81) * 0.14 +
    Math.cos(z * 2.413 + 47.65) * 0.06;
  const rightBite = -Math.max(0, Math.sin(z * 0.317 + 73.12)) * 0.15;
  const rightDelta = rightNoise * 0.18 + rightBite;

  const leftHalfWidth = Math.max(0.48, nominalHalfWidth + leftDelta);
  const rightHalfWidth = Math.max(0.48, nominalHalfWidth + rightDelta);

  return {
    cx,
    nominalHalfWidth,
    leftHalfWidth,
    rightHalfWidth,
    leftEdgeX: cx - leftHalfWidth,
    rightEdgeX: cx + rightHalfWidth,
  };
}

export type TrailEvaluation = {
  inPath: boolean;
  inCenter: boolean;
  signedDistToEdge: number; // >0 inside path, <0 outside
  normalizedDist: number;   // 0 at center, 1.0 at edge
  bounds: TrailBounds;
};

export function evalTrailAt(x: number, z: number): TrailEvaluation {
  const bounds = getTrailBounds(z);
  if (z > 6 || z < -144) {
    return { inPath: false, inCenter: false, signedDistToEdge: -999, normalizedDist: 999, bounds };
  }
  const dx = x - bounds.cx;
  const halfWidth = dx < 0 ? bounds.leftHalfWidth : bounds.rightHalfWidth;
  const dist = Math.abs(dx);
  const normalizedDist = dist / halfWidth;

  return {
    inPath: dist < halfWidth,
    inCenter: dist < halfWidth * 0.52,
    signedDistToEdge: halfWidth - dist,
    normalizedDist,
    bounds,
  };
}



const ROCK_SINK = -0.15;

// Render repeated GLB geometry with InstancedMesh. The previous forest used a
// cloned Object3D hierarchy for every tree. Geometry/materials were shared, but
// hundreds of scene-graph objects still had to be maintained independently.
// Instancing keeps the same visual assets while collapsing each mesh type to a
// single draw object with per-instance transforms.
export type ForestInstancePlacement = {
  x: number;
  z: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  rotation: number;
  tiltX?: number;
  tiltZ?: number;
  yOffset?: number;
  variant?: 0 | 1;
};

export function buildForestInstancedMeshes(
  prototype: THREE.Object3D,
  placements: ForestInstancePlacement[],
  shadows = true,
): THREE.InstancedMesh[] {
  if (!placements.length) return [];
  const sourceMeshes: THREE.Mesh[] = [];
  prototype.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry && mesh.material) sourceMeshes.push(mesh);
  });

  const meshes: THREE.InstancedMesh[] = [];
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const treeColor = new THREE.Color();
  const CHUNK_SIZE = 40;

  // Partition placements into 40m x 40m spatial chunks
  const chunkMap = new Map<string, ForestInstancePlacement[]>();
  for (const p of placements) {
    const cx = Math.floor(p.x / CHUNK_SIZE);
    const cz = Math.floor(p.z / CHUNK_SIZE);
    const key = `${cx}_${cz}`;
    let chunkList = chunkMap.get(key);
    if (!chunkList) {
      chunkList = [];
      chunkMap.set(key, chunkList);
    }
    chunkList.push(p);
  }

  // Pre-prepare visual and depth materials once across all chunks
  const preparedMeshMaterials = sourceMeshes.map((source) => {
    let isFoliage = false;
    if (source.material) {
      if (Array.isArray(source.material)) {
        isFoliage = source.material.some((m) => Boolean(m.userData?.isFoliage));
      } else {
        isFoliage = Boolean(source.material.userData?.isFoliage);
      }
    }

    const mat = source.material;
    let depthMat: THREE.MeshDepthMaterial;

    if (isFoliage) {
      const primaryMat = Array.isArray(mat) ? mat[0] : mat;
      if (primaryMat) {
        primaryMat.userData.stElmoUnderstoryFoliage = false;
        applyExteriorWindToMaterial(primaryMat, 0.07);
        depthMat = getSharedDepthMaterial(primaryMat, {
          swayStrength: 0.07,
          isUnderstory: false,
          alphaTest: 0.38,
        });
      } else {
        depthMat = sharedStaticDepthMaterial;
      }
    } else {
      depthMat = sharedStaticDepthMaterial;
    }

    return { isFoliage, mat, depthMat };
  });

  for (const [chunkKey, chunkPlacements] of chunkMap.entries()) {
    for (let meshIdx = 0; meshIdx < sourceMeshes.length; meshIdx++) {
      const source = sourceMeshes[meshIdx];
      const { isFoliage, mat, depthMat } = preparedMeshMaterials[meshIdx];
      const instanced = new THREE.InstancedMesh(
        source.geometry,
        mat,
        chunkPlacements.length,
      );
      instanced.name = `${prototype.name || "forest-tree"}-m${meshIdx}-c${chunkKey}-${shadows ? "near" : "dist"}`;
      instanced.castShadow = shadows;
      instanced.receiveShadow = true;
      instanced.frustumCulled = true;
      instanced.layers.set(0);
      instanced.customDepthMaterial = depthMat;

      chunkPlacements.forEach((placement, index) => {
        quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), placement.rotation || 0);

        // The authoritative terrain mesh is generated at stElmoTerrainHeight(x, z) - 0.05
        // The prototypes have been prepared so their physical trunk base is exactly at Y=0 local.
        // Therefore, we plant Y=0 directly on the terrain surface.
        const actualTerrainSurfaceY = stElmoTerrainHeight(placement.x, placement.z) - 0.05;
        const treeWorldY = actualTerrainSurfaceY + (placement.yOffset || 0);

        position.set(placement.x, treeWorldY, placement.z);
        scale.set(placement.scaleX, placement.scaleY, placement.scaleZ);
        matrix.compose(position, quaternion, scale);
        instanced.setMatrixAt(index, matrix);

        // TINTING & DEPTH
        // In Three.js, instanced.setColorAt intrinsically multiplies the diffuse color.
        const s = Math.abs(placement.x * 12.345 + placement.z * 67.89) % 1.0;
        const s2 = Math.abs(placement.x * 45.67 + placement.z * 12.34) % 1.0;

        // Distance from arrival/trailhead for forest depth value separation
        const distFromArrival = Math.hypot(placement.x, placement.z - (-18));

        if (isFoliage) {
          let r = 1.0,
            g = 1.0,
            b = 1.0;

          // Coherent per-tree evergreen palette:
          if (s < 0.2) {
            r = 0.72;
            g = 0.98;
            b = 0.74;
          } else if (s < 0.38) {
            r = 0.64;
            g = 0.92;
            b = 0.94;
          } else if (s < 0.58) {
            r = 0.88;
            g = 1.04;
            b = 0.82;
          } else if (s < 0.76) {
            r = 0.94;
            g = 1.0;
            b = 0.68;
          } else if (s < 0.9) {
            r = 0.84;
            g = 0.92;
            b = 0.84;
          } else {
            r = 0.6;
            g = 0.78;
            b = 0.62;
          }

          // Per-tree brightness variation target: 0.85 to 1.10
          let brightness = 0.85 + s2 * 0.25;

          // FOREST DEPTH (Distance Value & Silhouette Separation)
          if (distFromArrival >= 80) {
            const depthFade = Math.min(0.22, (distFromArrival - 80) / 70);
            brightness *= 1.0 - depthFade * 0.7;
            r *= 0.88;
            b *= 1.04;
          } else if (distFromArrival < 38) {
            brightness = Math.min(1.02, brightness);
          }

          r *= brightness;
          g *= brightness;
          b *= brightness;

          treeColor.setRGB(r, g, b);
        } else {
          // Trunks / Bark: readable detail in foreground/midground, darker with distance
          let trunkBrightness = 0.88 + s2 * 0.2;
          if (distFromArrival >= 80) {
            trunkBrightness *= 0.82;
          }
          treeColor.setRGB(trunkBrightness, trunkBrightness, trunkBrightness);
        }

        instanced.setColorAt(index, treeColor);
      });

      instanced.instanceMatrix.needsUpdate = true;
      instanced.instanceMatrix.setUsage(THREE.StaticDrawUsage);
      if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;
      instanced.computeBoundingSphere();
      meshes.push(instanced);
    }

  }

  return meshes;
}




export const FOREST_TREE_PATH = "/objects/case01/pinetree/pine_tree.glb";
export const LARGE_FOREST_TREE_PATH = "/objects/case01/pinetree/pine_tree.glb";

export function prepareLargeForestTreePrototype(scene: THREE.Group, mossMaps?: StElmoMossMaps): { root: THREE.Group, footprintRadius: number } | null {
  const root = new THREE.Group();
  root.name = "st-elmo-tree-2243-prototype";

  const meshes: THREE.Mesh[] = [];
  scene.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry && mesh.material) meshes.push(mesh);
  });

  if (!meshes.length) return null;

  const bounds = new THREE.Box3();
  const trunkBaseBounds = new THREE.Box3();
  
  for (const originalMesh of meshes) {
    const mesh = new THREE.Mesh();
    originalMesh.updateMatrixWorld(true);
    mesh.geometry = originalMesh.geometry.clone();
    mesh.geometry.applyMatrix4(originalMesh.matrixWorld);
    
    // Copy and process materials
    const sourceMaterials = Array.isArray(originalMesh.material) ? originalMesh.material : [originalMesh.material];
    const clonedMaterials = sourceMaterials.map((sourceMaterial) => {
      const material = sourceMaterial.clone();
      const materialName = material.name.toLowerCase();
      const isBark = materialName.includes("bark") || materialName.includes("trunk") || materialName.includes("wood");
      const isFoliage = !isBark;
      
      // Store a flag directly on the material so the instancer can read it reliably
      material.userData.isFoliage = isFoliage;
      
      if (isFoliage) {
        material.transparent = false;
        material.alphaTest = 0.38;
        material.depthWrite = true;
        material.depthTest = true;
        material.side = THREE.DoubleSide;
        material.needsUpdate = true;
      }
      
      // WETNESS PASS for trees
      const stdMat = material as THREE.MeshStandardMaterial;
      if (stdMat.color && stdMat.roughness !== undefined) {
        const hsl = { h: 0, s: 0, l: 0 };
        stdMat.color.getHSL(hsl);
        if (isFoliage) {
          stdMat.color.setHSL(hsl.h, hsl.s * 1.05, hsl.l * 0.85);
          stdMat.roughness = Math.max(0.38, stdMat.roughness * 0.75);
        } else {
          stdMat.color.setHSL(hsl.h, hsl.s, hsl.l * 0.65);
          stdMat.roughness = Math.max(0.48, stdMat.roughness * 0.65);
        }
      }
      
      if (mossMaps && !isFoliage) {
        applyStElmoMossShader(stdMat, mossMaps, { coverage: 0.34, scale: 0.12, vertical: 0.24 });
      }
      return material;
    });
    mesh.material = Array.isArray(originalMesh.material) ? clonedMaterials : clonedMaterials[0];
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    
    mesh.geometry.computeBoundingBox();
    mesh.geometry.computeBoundingSphere();
    bounds.expandByObject(mesh);

    const mat = mesh.material;
    const isBark = Array.isArray(mat) 
      ? mat.some(m => m.name.toLowerCase().includes("bark") || m.name.toLowerCase().includes("trunk"))
      : (mat.name.toLowerCase().includes("bark") || mat.name.toLowerCase().includes("trunk"));
    
    if (isBark) {
      trunkBaseBounds.expandByObject(mesh);
    }
    
    root.add(mesh);
  }

  const size = new THREE.Vector3();
  bounds.getSize(size);
  const scale = 1 / size.y;

  const centerX = bounds.min.x + size.x / 2;
  const centerZ = bounds.min.z + size.z / 2;
  const baseY = trunkBaseBounds.isEmpty() ? bounds.min.y : trunkBaseBounds.min.y;

  for (const mesh of root.children as THREE.Mesh[]) {
    mesh.geometry.translate(-centerX, -baseY, -centerZ);
    mesh.geometry.scale(scale, scale, scale);
    mesh.geometry.computeBoundingBox();
    mesh.geometry.computeBoundingSphere();
  }

  const footprintRadius = Math.max(bounds.max.x - bounds.min.x, bounds.max.z - bounds.min.z) * 0.5 * scale;
  return { root, footprintRadius };
}

const LARGE_TREE_EXCLUSION_ZONES = [
  { x: 13.1564, z: 9.9946, radius: 16 }, // Lighthouse
  { x: 0, z: -1, radius: 14 },   // HOUSE
  { x: 30, z: -31, radius: 8 },  // shed
  { x: 72, z: -104, radius: 9 }, // cemetery
  { x: -128, z: -91, radius: 12 }, // ruins
  { x: 118, z: 27, radius: 12 },   // cave
  { x: -104, z: -78, radius: 10 }, // observation
  { x: 86, z: 10, radius: 10 },    // landing
  { x: -52, z: -103, radius: 9 },  // clearing
];

export function makeLargeForestTreePlacements(footprintRadius: number): ForestInstancePlacement[] {
  let seed = 0x8A4B2C;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const placements: ForestInstancePlacement[] = [];
  let rejectionSpacing = 0;
  let rejectionLandmark = 0;

  const insideWorld = (x: number, z: number) => {
    if (Math.abs(x) > 135) return false;
    if (z < -136) return false;
    if (z > 17) return false;
    // Don't clip ocean edge too hard for large trees since they sit back
    if (z > -2 && Math.abs(x) < 118) return false;
    return true;
  };

  const trailXAt = (z: number) => {
    const t = Math.max(0, Math.min(1, (z + 142) / 144));
    return Math.sin(t * Math.PI * 2.1) * 1.25 + Math.sin(t * Math.PI * 5.4) * 0.55;
  };

  const tooCloseToLandmark = (x: number, z: number, scale: number) => {
    const instanceFootprint = footprintRadius * scale;
    const safety = 1.0;
    for (const zone of LARGE_TREE_EXCLUSION_ZONES) {
      const dx = x - zone.x;
      const dz = z - zone.z;
      const distSq = dx*dx + dz*dz;
      const requiredDist = zone.radius + instanceFootprint + safety;
      if (distSq < requiredDist * requiredDist) return true;
    }
    return false;
  };

  const tooCloseToExisting = (x: number, z: number, scaleX: number, existing: ForestInstancePlacement[]) => {
    const instanceFootprint = footprintRadius * scaleX;
    // Allow much denser clustering (trees can overlap branches)
    const baseSafety = 0.35; 
    for (const p of existing) {
      const pFootprint = footprintRadius * p.scaleX;
      const minDist = (instanceFootprint + pFootprint) * baseSafety; 
      const dx = x - p.x;
      const dz = z - p.z;
      if (dx*dx + dz*dz < minDist * minDist) return true;
    }
    return false;
  };

  const count = 75; // Target up to 75, halved from 150
  let added = 0;
  const maxAttempts = count * 200;

  for (let i = 0; i < maxAttempts && added < count; i += 1) {
    // Expand the world sampling area slightly
    const x = (random() - 0.5) * 300;
    const z = -145 + random() * 160;
    
    // Height: 13m - 17m mature coastal pine range with natural conifer taper
    const height = 13.0 + random() * 4.0;
    const scaleY = height;
    const scaleXZ = height * (0.68 + random() * 0.08);

    if (!insideWorld(x, z)) continue;
    
    const trailClearance = (footprintRadius * scaleXZ * 0.4) + 1.6;
    if (Math.abs(x) < 4.2 && z > -28 && z < -12) continue;
    if (z <= 2 && z >= -144 && Math.abs(x - trailXAt(z)) < trailClearance) continue;

    if (tooCloseToLandmark(x, z, scaleXZ)) {
      rejectionLandmark++;
      continue;
    }
    if (tooCloseToExisting(x, z, scaleXZ, placements)) {
      rejectionSpacing++;
      continue;
    }

    placements.push({
      x,
      z,
      scaleX: scaleXZ,
      scaleY: scaleY,
      scaleZ: scaleXZ,
      rotation: random() * Math.PI * 2,
      tiltX: 0,
      tiltZ: 0,
      yOffset: -0.30, // Sunk 30cm so root flare is firmly planted into terrain and never floats on slopes
    });
    added++;
  }

  console.log(`TREE2243 Placements: ${added} added. Rejected ${rejectionSpacing} spacing, ${rejectionLandmark} landmarks.`);
  return placements;
}

export function prepareForestTreePrototype(scene: THREE.Group, mossMaps?: StElmoMossMaps): THREE.Group | null {
  const root = new THREE.Group();
  root.name = "st-elmo-forest-tree-prototype";

  const meshes: THREE.Mesh[] = [];
  scene.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry && mesh.material) meshes.push(mesh);
  });

  if (!meshes.length) return null;

  const bounds = new THREE.Box3();
  const trunkBaseBounds = new THREE.Box3();
  
  for (const originalMesh of meshes) {
    const mesh = new THREE.Mesh();
    originalMesh.updateMatrixWorld(true);
    mesh.geometry = originalMesh.geometry.clone();
    mesh.geometry.applyMatrix4(originalMesh.matrixWorld);
    
    // Copy materials
    const sourceMaterials = Array.isArray(originalMesh.material) ? originalMesh.material : [originalMesh.material];
    const clonedMaterials = sourceMaterials.map((sourceMaterial) => {
      const material = sourceMaterial.clone();
      const materialName = material.name.toLowerCase();
      const isBark = materialName.includes("bark") || materialName.includes("trunk") || materialName.includes("wood");
      const isFoliage = !isBark;
      
      material.userData.isFoliage = isFoliage;
      
      if (isFoliage) {
        material.transparent = false;
        material.alphaTest = 0.38;
        material.depthWrite = true;
        material.depthTest = true;
        material.side = THREE.DoubleSide;
        material.needsUpdate = true;
      }
      
      // WETNESS PASS for trees
      const stdMat = material as THREE.MeshStandardMaterial;
      if (stdMat.color && stdMat.roughness !== undefined) {
        const hsl = { h: 0, s: 0, l: 0 };
        stdMat.color.getHSL(hsl);
        if (isFoliage) {
          stdMat.color.setHSL(hsl.h, hsl.s * 1.05, hsl.l * 0.85);
          stdMat.roughness = Math.max(0.38, stdMat.roughness * 0.75);
        } else {
          // Trunk / Bark
          stdMat.color.setHSL(hsl.h, hsl.s, hsl.l * 0.65);
          stdMat.roughness = Math.max(0.48, stdMat.roughness * 0.65);
        }
      }
      
      if (mossMaps && !isFoliage) {
        applyStElmoMossShader(stdMat, mossMaps, { coverage: 0.34, scale: 0.12, vertical: 0.24 });
      }
      return material;
    });
    mesh.material = Array.isArray(originalMesh.material) ? clonedMaterials : clonedMaterials[0];
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    
    mesh.geometry.computeBoundingBox();
    mesh.geometry.computeBoundingSphere();
    bounds.expandByObject(mesh);

    const mat = mesh.material;
    const isBark = Array.isArray(mat) 
      ? mat.some(m => m.name.toLowerCase().includes("bark") || m.name.toLowerCase().includes("trunk"))
      : (mat.name.toLowerCase().includes("bark") || mat.name.toLowerCase().includes("trunk"));
    
    if (isBark) {
      trunkBaseBounds.expandByObject(mesh);
    }
    
    root.add(mesh);
  }

  const size = new THREE.Vector3();
  bounds.getSize(size);
  const scale = 1 / size.y;

  const centerX = bounds.min.x + size.x / 2;
  const centerZ = bounds.min.z + size.z / 2;
  const baseY = trunkBaseBounds.isEmpty() ? bounds.min.y : trunkBaseBounds.min.y;

  for (const mesh of root.children as THREE.Mesh[]) {
    mesh.geometry.translate(-centerX, -baseY, -centerZ);
    mesh.geometry.scale(scale, scale, scale);
    mesh.geometry.computeBoundingBox();
    mesh.geometry.computeBoundingSphere();
  }

  return root;
}

export function makeForestTreePlacements(): ForestInstancePlacement[] {
  // Deterministic blue-noise-like rejection sampling. The seed makes the
  // forest stable between renders while avoiding rows, grids, and obvious
  // repetition.
  let seed = 0xD061A5;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const placements: ForestInstancePlacement[] = [];

  const inFutureStationZone = (x: number, z: number) =>
    x > -30 && x < 30 && z > -18 && z < 22;

  const inFutureLighthouseApproach = (x: number, z: number) =>
    x > -20 && x < 20 && z > -42 && z < -8;

  const insideWorld = (x: number, z: number) =>
    x > -170 && x < 170 && z > -176 && z < 8;

  const nearOceanEdge = (x: number, z: number) => z > -2;

  const trailXAt = (z: number) => {
    const t = Math.max(0, Math.min(1, (z + 142) / 144));
    return (
      Math.sin(t * Math.PI * 2.1) * 1.25 +
      Math.sin(t * Math.PI * 5.4) * 0.55
    );
  };

  const tooCloseToTrail = (x: number, z: number) => {
    if (z > 2 || z < -144) return false;
    // Keep arrival spawn area (z: -26 to -14) clean and clear of trunks
    if (Math.abs(x) < 3.5 && z > -28 && z < -12) return true;
    return Math.abs(x - trailXAt(z)) < 2.5;
  };

  const tooCloseToExisting = (x: number, z: number, minDist: number) => {
    const minDistSq = minDist * minDist;
    for (const p of placements) {
      const dx = x - p.x;
      const dz = z - p.z;
      if (dx * dx + dz * dz < minDistSq) return true;
    }
    return false;
  };

  const addPopulation = (
    count: number,
    minDist: number,
    scaleMin: number,
    scaleMax: number,
    edgeWeight: number,
    allowTrailIntrusion: boolean,
  ) => {
    let added = 0;
    const maxAttempts = count * 180;

    for (let i = 0; i < maxAttempts && added < count; i += 1) {
      const favorEdge = random() < edgeWeight;
      let x = -164 + random() * 328;
      let z = -170 + random() * 176;

      if (favorEdge) {
        const side = random() < 0.5 ? -1 : 1;
        if (random() < 0.72) {
          x = side * (118 + random() * 44);
          z = -166 + random() * 168;
        } else {
          x = -158 + random() * 316;
          z = -164 - random() * 12;
        }
      }

      if (!insideWorld(x, z)) continue;
      if (inFutureStationZone(x, z) || inFutureLighthouseApproach(x, z)) continue;
      if (!allowTrailIntrusion && tooCloseToTrail(x, z)) continue;

      // Keep the ocean frontage readable. Trees can approach it, but don't
      // form a fourth wall across the coastal view.
      if (nearOceanEdge(x, z) && Math.abs(x) < 118) continue;

      if (tooCloseToExisting(x, z, minDist)) continue;

      const scaleJitter = 0.92 + random() * 0.16;
      const scale =
        (scaleMin + random() * (scaleMax - scaleMin)) * scaleJitter;

      // Keep trunks vertical. Natural variation comes from scale and heading;
      // removing per-instance lean prevents the tree base from lifting on
      // sloped terrain and keeps every trunk firmly planted.
      placements.push({
        x,
        z,
        scaleX: scale * 0.72,
        scaleY: scale,
        scaleZ: scale * 0.72,
        rotation: random() * Math.PI * 2,
        yOffset: -0.25, // Sunk 25cm to embed trunk base into soil
      });

      added += 1;
    }
  };

  // Intermediate pine canopy (7.0m - 11.5m), well-distributed
  // LOW density zone
  addPopulation(95, 10.0, 8.5, 11.5, 0.82, false);
  // MEDIUM density zone
  addPopulation(140, 6.5, 7.5, 10.0, 0.84, false);
  // HIGHER density zone
  addPopulation(180, 3.8, 7.0, 9.0, 0.88, false);

  console.log(`TREE243 Placements: ${placements.length} total added.`);
  return placements;
}

export const MAPLE_TREE_PATH = "/objects/case01/maple_tree_variants.glb";
// [OPTIMIZATION: On-demand load] 

type MaplePrototype = {
  root: THREE.Group;
  footprintRadius: number;
  nativeHeight: number;
  nativeWidth: number;
  nativeDepth: number;
  woodyMeshes: string[];
  foliageMeshes: string[];
};

export function prepareMapleTreePrototypes(
  scene: THREE.Group,
  mossMaps?: StElmoMossMaps,
): { prototypes: [MaplePrototype, MaplePrototype]; footprintRadius: number } | null {
  // Identify the two tree variants: "Maple" (Variant 0) and "Maple001" (Variant 1)
  const variantNodes: THREE.Object3D[] = [];
  scene.traverse((obj) => {
    if (obj.name === "Maple" || obj.name === "Maple001") {
      variantNodes.push(obj);
    }
  });

  if (variantNodes.length < 2 && scene.children.length >= 2) {
    variantNodes.length = 0;
    variantNodes.push(scene.children[0], scene.children[1]);
  }

  if (variantNodes.length < 2) return null;

  scene.updateMatrixWorld(true);

  const prototypes: MaplePrototype[] = [];

  for (let varIdx = 0; varIdx < 2; varIdx++) {
    const variantNode = variantNodes[varIdx];
    const root = new THREE.Group();
    root.name = `st-elmo-tree-maple-proto-v${varIdx}`;

    const rawMeshes: THREE.Mesh[] = [];
    variantNode.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh && m.geometry && m.material) rawMeshes.push(m);
    });

    const woodyMeshNames: string[] = [];
    const foliageMeshNames: string[] = [];

    for (const originalMesh of rawMeshes) {
      const sourceMaterials = Array.isArray(originalMesh.material)
        ? originalMesh.material
        : [originalMesh.material];
      const sourceMatNames = sourceMaterials.map((m) => (m.name || "").toLowerCase());
      const meshName = (originalMesh.name || "").toLowerCase();

      // BARE MAPLE REQUIREMENT: Strictly identify and EXCLUDE foliage/leaves
      const isFoliage =
        sourceMatNames.some((n) => n.includes("leaf") || n.includes("leaves") || n.includes("foliage")) ||
        meshName.includes("leaf") ||
        meshName.includes("foliage");

      if (isFoliage) {
        foliageMeshNames.push(originalMesh.name);
        continue;
      }

      woodyMeshNames.push(originalMesh.name);

      const mesh = new THREE.Mesh();
      mesh.name = originalMesh.name;
      mesh.geometry = originalMesh.geometry.clone();

      // Process woody materials (trunk bark, limbs, secondary branches, cut caps)
      const clonedMaterials = sourceMaterials.map((sourceMaterial) => {
        const material = sourceMaterial.clone();
        material.userData.isFoliage = false;

        // Damp weathered wood tone
        const stdMat = material as THREE.MeshStandardMaterial;
        if (stdMat.color && stdMat.roughness !== undefined) {
          const hsl = { h: 0, s: 0, l: 0 };
          stdMat.color.getHSL(hsl);
          stdMat.color.setHSL(hsl.h, hsl.s * 0.85, Math.max(0.22, hsl.l * 0.80));
          stdMat.roughness = Math.max(0.68, stdMat.roughness);
        }

        // FULL-MAPLE MOSS PASS: Apply existing Moss01A 3D triplanar shader
        // across all woody tree surfaces (trunk, major limbs, secondary branches,
        // branch junctions, and caps).
        if (mossMaps) {
          applyStElmoMossShader(stdMat, mossMaps, {
            coverage: 0.52,
            scale: 0.35,
            vertical: 0.85,
          });
        }
        return material;
      });

      mesh.material = Array.isArray(originalMesh.material) ? clonedMaterials : clonedMaterials[0];
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.isTrunk = true;
      mesh.geometry.computeBoundingBox();
      mesh.geometry.computeBoundingSphere();
      root.add(mesh);
    }

    // Determine exact bounding box of the woody structure alone
    let minY = Infinity;
    let maxY = -Infinity;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    root.children.forEach((c) => {
      const m = c as THREE.Mesh;
      const bb = m.geometry.boundingBox;
      if (bb) {
        if (bb.min.y < minY) minY = bb.min.y;
        if (bb.max.y > maxY) maxY = bb.max.y;
        if (bb.min.x < minX) minX = bb.min.x;
        if (bb.max.x > maxX) maxX = bb.max.x;
        if (bb.min.z < minZ) minZ = bb.min.z;
        if (bb.max.z > maxZ) maxZ = bb.max.z;
      }
    });

    const nativeHeight = maxY - minY;
    const nativeWidth = maxX - minX;
    const nativeDepth = maxZ - minZ;
    const normScale = 1 / nativeHeight;

    // Shift geometry so physical connected trunk base is at local Y = 0,
    // and normalize height to 1.0.
    root.children.forEach((c) => {
      const m = c as THREE.Mesh;
      m.geometry.translate(0, -minY, 0);
      m.geometry.scale(normScale, normScale, normScale);
      m.geometry.computeBoundingBox();
      m.geometry.computeBoundingSphere();
    });

    const protoFootprint = Math.max(nativeWidth, nativeDepth) * normScale * 0.5;

    prototypes.push({
      root,
      footprintRadius: protoFootprint,
      nativeHeight,
      nativeWidth,
      nativeDepth,
      woodyMeshes: woodyMeshNames,
      foliageMeshes: foliageMeshNames,
    });
  }

  const avgFootprint = (prototypes[0].footprintRadius + prototypes[1].footprintRadius) * 0.5;
  return { prototypes: [prototypes[0], prototypes[1]], footprintRadius: avgFootprint };
}

export function makeMapleTreePlacements(footprintRadius: number): ForestInstancePlacement[] {
  let seed = 0x9B5C3D;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const placements: ForestInstancePlacement[] = [];

  const insideWorld = (x: number, z: number) => {
    if (Math.abs(x) > 135) return false;
    if (z < -136) return false;
    if (z > 17) return false;
    if (z > -2 && Math.abs(x) < 118) return false;
    return true;
  };

  const trailXAt = (z: number) => {
    const t = Math.max(0, Math.min(1, (z + 142) / 144));
    return Math.sin(t * Math.PI * 2.1) * 1.25 + Math.sin(t * Math.PI * 5.4) * 0.55;
  };

  const tooCloseToLandmark = (x: number, z: number, scale: number) => {
    const instanceFootprint = footprintRadius * scale;
    const safety = 1.0;
    for (const zone of LARGE_TREE_EXCLUSION_ZONES) {
      const dx = x - zone.x;
      const dz = z - zone.z;
      const distSq = dx * dx + dz * dz;
      const requiredDist = zone.radius + instanceFootprint + safety;
      if (distSq < requiredDist * requiredDist) return true;
    }
    return false;
  };

  const tooCloseToExisting = (x: number, z: number, scaleX: number, existing: ForestInstancePlacement[]) => {
    const instanceFootprint = footprintRadius * scaleX;
    const baseSafety = 0.72;
    for (const p of existing) {
      const pFootprint = footprintRadius * p.scaleX;
      const minDist = (instanceFootprint + pFootprint) * baseSafety;
      const dx = x - p.x;
      const dz = z - p.z;
      if (dx * dx + dz * dz < minDist * minDist) return true;
    }
    return false;
  };

  // Phase 1: Dedicated clusters on the three side hills & rear ridges
  const hillTargets = [
    { name: "West Hill", cx: -82, cz: -52, rx: 24, rz: 26, count: 7 },
    { name: "East Hill", cx: 84, cz: -50, rx: 24, rz: 26, count: 7 },
    { name: "SW Rear Ridge", cx: -112, cz: -92, rx: 18, rz: 22, count: 4 },
    { name: "SE Rear Ridge", cx: 116, cz: -90, rx: 18, rz: 22, count: 4 },
  ];

  let added = 0;
  for (const h of hillTargets) {
    let addedH = 0;
    let attemptsH = 0;
    while (addedH < h.count && attemptsH < 300) {
      attemptsH++;
      const ang = random() * Math.PI * 2;
      const r = Math.sqrt(random());
      const x = h.cx + Math.cos(ang) * h.rx * r;
      const z = h.cz + Math.sin(ang) * h.rz * r;

      const height = 13.0 + random() * 4.0;
      const thicknessMult = 0.68 + random() * 0.08;
      const scaleY = height;
      const scaleXZ = height * thicknessMult;

      if (!insideWorld(x, z)) continue;
      if (tooCloseToLandmark(x, z, scaleXZ)) continue;
      if (tooCloseToExisting(x, z, scaleXZ, placements)) continue;

      const variant: 0 | 1 = added % 2 === 0 ? 0 : 1;
      placements.push({
        x,
        z,
        scaleX: scaleXZ,
        scaleY: scaleY,
        scaleZ: scaleXZ,
        rotation: random() * Math.PI * 2,
        tiltX: 0,
        tiltZ: 0,
        yOffset: -0.22,
        variant,
      });
      addedH++;
      added++;
    }
  }

  // Phase 2: Woodland fill across gaps to reach approximately 55-65 maples (target: 60)
  const targetTotal = 60;
  let attempts = 0;
  while (placements.length < targetTotal && attempts < 10000) {
    attempts++;
    const x = (random() - 0.5) * 270;
    const z = -142 + random() * 155;

    // Hillside pine height: 8.5m - 12.0m range
    const height = 8.5 + random() * 3.5;
    const scaleY = height;
    const scaleXZ = height * (0.68 + random() * 0.08);

    if (!insideWorld(x, z)) continue;

    const trailClearance = footprintRadius * scaleXZ * 0.4 + 1.2;
    if (z <= 2 && z >= -144 && Math.abs(x - trailXAt(z)) < trailClearance) continue;

    if (tooCloseToLandmark(x, z, scaleXZ)) continue;
    if (tooCloseToExisting(x, z, scaleXZ, placements)) continue;

    const variant: 0 | 1 = added % 2 === 0 ? 0 : 1;
    placements.push({
      x,
      z,
      scaleX: scaleXZ,
      scaleY: scaleY,
      scaleZ: scaleXZ,
      rotation: random() * Math.PI * 2,
      tiltX: 0,
      tiltZ: 0,
      yOffset: -0.25, // Sunk 25cm to embed trunk base into sloped ground
      variant,
    });
    added++;
  }

  return placements;
}

export function buildMapleInstancedMeshes(
  prototypes: [MaplePrototype, MaplePrototype],
  placements: ForestInstancePlacement[],
  shadows: boolean,
): THREE.InstancedMesh[] {
  if (!placements.length) return [];
  const result: THREE.InstancedMesh[] = [];
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const treeColor = new THREE.Color();
  const CHUNK_SIZE = 40;

  for (let varIdx = 0; varIdx < 2; varIdx++) {
    const proto = prototypes[varIdx];
    const variantPlacements = placements.filter((p) => (p.variant ?? 0) === varIdx);
    if (!variantPlacements.length) continue;

    const sourceMeshes: THREE.Mesh[] = [];
    proto.root.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        sourceMeshes.push(child as THREE.Mesh);
      }
    });

    // Partition variantPlacements into 40m x 40m spatial chunks
    const chunkMap = new Map<string, ForestInstancePlacement[]>();
    for (const p of variantPlacements) {
      const cx = Math.floor(p.x / CHUNK_SIZE);
      const cz = Math.floor(p.z / CHUNK_SIZE);
      const key = `${cx}_${cz}`;
      let chunkList = chunkMap.get(key);
      if (!chunkList) {
        chunkList = [];
        chunkMap.set(key, chunkList);
      }
      chunkList.push(p);
    }

    for (const [chunkKey, chunkPlacements] of chunkMap.entries()) {
      for (let meshIdx = 0; meshIdx < sourceMeshes.length; meshIdx++) {
        const source = sourceMeshes[meshIdx];
        const instanced = new THREE.InstancedMesh(
          source.geometry,
          source.material,
          chunkPlacements.length,
        );
        instanced.name = `st-elmo-maple-v${varIdx}-m${meshIdx}-c${chunkKey}-${shadows ? "near" : "dist"}`;
        instanced.castShadow = shadows;
        instanced.receiveShadow = shadows;
        instanced.frustumCulled = true;
        instanced.layers.set(0);

        chunkPlacements.forEach((placement, index) => {
          quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), placement.rotation || 0);

          // Grounding formula:
          // Prototype trunk base is normalized to local Y = 0.
          // World base meets stElmoTerrainHeight(x, z) - 0.05 (sunk 5cm into litter/soil).
          const terrainY = stElmoTerrainHeight(placement.x, placement.z) - 0.05;
          const finalGroupY = terrainY + (placement.yOffset || 0);

          position.set(placement.x, finalGroupY, placement.z);
          scale.set(placement.scaleX, placement.scaleY, placement.scaleZ);
          matrix.compose(position, quaternion, scale);
          instanced.setMatrixAt(index, matrix);

          // Bark depth and distance tinting
          const s2 = Math.abs(placement.x * 45.67 + placement.z * 12.34) % 1.0;
          const distFromArrival = Math.hypot(placement.x, placement.z - -18);
          let trunkBrightness = 0.88 + s2 * 0.2;
          if (distFromArrival >= 80) {
            trunkBrightness *= 0.82;
          }
          treeColor.setRGB(trunkBrightness, trunkBrightness, trunkBrightness);
          instanced.setColorAt(index, treeColor);
        });

        instanced.instanceMatrix.needsUpdate = true;
        instanced.instanceMatrix.setUsage(THREE.StaticDrawUsage);
        if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;
        instanced.computeBoundingSphere();
        result.push(instanced);
      }

    }
  }

  return result;
}


// ---------------------------------------------------------------------------
// FIR TREE 01 FOREST
// The previous walkable Douglas-fir block has been removed.
// ---------------------------------------------------------------------------

export type FernInstancePlacement = {
  x: number;
  z: number;
  scale: number;
  rotation: number;
  tiltX: number;
  tiltZ: number;
  variant: number;
};

const FERN_STRUCTURAL_EXCLUSIONS = [
  { name: "House", x: 0, z: -1, innerR: 9.0, outerR: 13.0 },
  { name: "Lighthouse", x: 13.1564, z: 9.9946, innerR: 12.0, outerR: 16.0 },
  { name: "Shed", x: 30, z: -31, innerR: 5.0, outerR: 8.5 },
  { name: "Observation", x: -104, z: -78, innerR: 5.5, outerR: 9.0 },
  { name: "Cemetery", x: 72, z: -104, innerR: 6.0, outerR: 10.0 },
  { name: "Ruins", x: -128, z: -91, innerR: 7.0, outerR: 11.0 },
  { name: "ArrivalSpot", x: 0, z: -18, innerR: 3.5, outerR: 5.5 },
  { name: "TrailheadMarker", x: 0, z: -21, innerR: 3.0, outerR: 5.0 },
];

let cachedFernPlacements: FernInstancePlacement[] | null = null;

export function makeFernPlacements(): FernInstancePlacement[] {
  if (cachedFernPlacements) return cachedFernPlacements;

  const random = seededPRNG(0xA83F19);
  const placements: FernInstancePlacement[] = [];

  function evalMacroFernDensity(x: number, z: number): number {
    if (z > 16.0 || z < -139.0) return 0;
    if (Math.abs(x) > 108.0) return 0;

    let coastalFade = 1.0;
    if (z > 13.0) {
      coastalFade = Math.max(0, 1.0 - (z - 13.0) / 3.0);
    }

    let borderFade = 1.0;
    const ax = Math.abs(x);
    if (ax > 85.0) {
      borderFade *= Math.max(0, 1.0 - (ax - 85.0) / 23.0);
    }
    if (z < -130.0) {
      borderFade *= Math.max(0, 1.0 - (-z - 130.0) / 9.0);
    }

    for (const ex of FERN_STRUCTURAL_EXCLUSIONS) {
      const d = Math.hypot(x - ex.x, z - ex.z);
      if (d < ex.innerR) return 0;
      if (d < ex.outerR) {
        const t = (d - ex.innerR) / (ex.outerR - ex.innerR);
        borderFade *= t * t;
      }
    }

    for (const [bx, bz] of ANCHOR_BOULDER_POSITIONS) {
      const d = Math.hypot(x - bx, z - bz);
      if (d < 1.4) return 0;
    }

    if (z >= -144 && z <= 8) {
      const trail = evalTrailAt(x, z);
      const edgeWiggle = 0.35 * Math.sin(z * 0.35 + 1.2) + 0.18 * Math.cos(z * 0.82);
      const effectiveDistToEdge = -trail.signedDistToEdge + edgeWiggle;

      if (trail.inCenter || effectiveDistToEdge < 0.25) return 0;

      if (effectiveDistToEdge < 2.2) {
        const t = (effectiveDistToEdge - 0.25) / 1.95;
        borderFade *= t * t * (3 - 2 * t);
      }
    }

    const warpX = x + 4.0 * Math.sin(0.06 * z + 0.4);
    const warpZ = z + 4.0 * Math.cos(0.05 * x + 0.9);

    const pattern =
      0.48 +
      0.28 * Math.sin(0.045 * warpX + 0.035 * warpZ + 0.8) +
      0.18 * Math.cos(0.082 * warpX - 0.065 * warpZ - 1.1) +
      0.12 * Math.sin(0.12 * warpX + 0.15 * warpZ + 2.3);

    const macroDensity = Math.max(0, Math.min(1, pattern * 1.3 - 0.25));
    return macroDensity * coastalFade * borderFade;
  }

  // Dense old-growth understory grid (doubled density, tighter cell size)
  const cellSize = 1.8;
  const xMin = -120, xMax = 120;
  const zMin = -142, zMax = 16;

  for (let cz = zMin; cz <= zMax; cz += cellSize) {
    for (let cx = xMin; cx <= xMax; cx += cellSize) {
      const ax = cx + (random() - 0.5) * cellSize * 0.9;
      const az = cz + (random() - 0.5) * cellSize * 0.9;

      const density = evalMacroFernDensity(ax, az);
      if (density < 0.12) continue;
      if (random() > density) continue;

      const colonyCount = Math.floor(1 + density * 3.8 + random() * 1.5);
      const colonyRadius = 0.6 + density * 1.4;

      for (let k = 0; k < colonyCount; k++) {
        let fx: number, fz: number;
        if (k === 0) {
          fx = ax;
          fz = az;
        } else {
          const theta = random() * Math.PI * 2;
          const r = 0.3 + Math.pow(random(), 0.7) * colonyRadius;
          fx = ax + Math.cos(theta) * r;
          fz = az + Math.sin(theta) * r;
        }

        const localDensity = evalMacroFernDensity(fx, fz);
        if (localDensity <= 0.02) continue;

        const tr = evalTrailAt(fx, fz);
        if (tr.inCenter || tr.signedDistToEdge > -0.2) continue;

        let scale: number;
        if (k === 0) {
          scale = 0.85 + random() * 0.35;
        } else {
          scale = 0.42 + random() * 0.45;
        }

        placements.push({
          x: fx,
          z: fz,
          scale,
          rotation: random() * Math.PI * 2,
          tiltX: (random() - 0.5) * 0.10,
          tiltZ: (random() - 0.5) * 0.10,
          variant: 0,
        });
      }
    }
  }

  cachedFernPlacements = placements;
  return placements;
}

function configureGroundTexture(texture: THREE.Texture, repeatX: number, repeatY: number) {
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}


export type StElmoMossMaps = { color: THREE.Texture; normal: THREE.Texture; roughness: THREE.Texture; height: THREE.Texture; ao: THREE.Texture };

export function applyStElmoMossShader(
  material: THREE.MeshStandardMaterial,
  mossMaps: StElmoMossMaps,
  options: { coverage?: number; scale?: number; vertical?: number; greenVariation?: number; mossRoughnessMin?: number; mossRoughnessMax?: number } = {},
) {
  const coverage = options.coverage ?? 0.22;
  const scale = options.scale ?? 0.10;
  const vertical = options.vertical ?? 0.35;
  const greenVariation = options.greenVariation ?? 0.0;
  const mossRoughnessMin = options.mossRoughnessMin ?? 0.24;
  const mossRoughnessMax = options.mossRoughnessMax ?? 0.36;

  const previousCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (previousCompile) previousCompile(shader, renderer);

    shader.uniforms.uStElmoMossColor = { value: mossMaps.color };
    shader.uniforms.uStElmoMossNormal = { value: mossMaps.normal };
    shader.uniforms.uStElmoMossRoughness = { value: mossMaps.roughness };
    shader.uniforms.uStElmoMossHeight = { value: mossMaps.height };
    shader.uniforms.uStElmoMossAO = { value: mossMaps.ao };
    shader.uniforms.uStElmoMossCoverage = { value: coverage };
    shader.uniforms.uStElmoMossScale = { value: scale };
    shader.uniforms.uStElmoMossVertical = { value: vertical };
    shader.uniforms.uStElmoMossGreenVariation = { value: greenVariation };
    shader.uniforms.uStElmoMossRoughnessMin = { value: mossRoughnessMin };
    shader.uniforms.uStElmoMossRoughnessMax = { value: mossRoughnessMax };

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
varying vec3 vStElmoMossWorldPosition;\n` +
      `varying vec3 vStElmoMossWorldNormal;`,
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <worldpos_vertex>',
      `#include <worldpos_vertex>
#if defined( USE_INSTANCING )
vStElmoMossWorldPosition = (modelMatrix * (instanceMatrix * vec4(transformed, 1.0))).xyz;
vStElmoMossWorldNormal = normalize(mat3(modelMatrix * instanceMatrix) * objectNormal);
#else
vStElmoMossWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;
vStElmoMossWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
#endif`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
varying vec3 vStElmoMossWorldPosition;
varying vec3 vStElmoMossWorldNormal;
uniform sampler2D uStElmoMossColor;
uniform sampler2D uStElmoMossNormal;
uniform sampler2D uStElmoMossRoughness;
uniform sampler2D uStElmoMossHeight;
uniform sampler2D uStElmoMossAO;
uniform float uStElmoMossCoverage;
uniform float uStElmoMossScale;
uniform float uStElmoMossVertical;
uniform float uStElmoMossGreenVariation;
uniform float uStElmoMossRoughnessMin;
uniform float uStElmoMossRoughnessMax;

float stElmoMossHash(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.5);
  return fract(p.x * p.y);
}
float stElmoMossNoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = stElmoMossHash(i);
  float b = stElmoMossHash(i + vec2(1.0,0.0));
  float c = stElmoMossHash(i + vec2(0.0,1.0));
  float d = stElmoMossHash(i + vec2(1.0,1.0));
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
}
float stElmoMossFbm(vec2 p) {
  float n = 0.0; float a = 0.55;
  for (int i=0;i<4;i++) { n += stElmoMossNoise(p)*a; p*=2.03; a*=0.5; }
  return n;
}`,
    );

    // Inject moss at color_fragment, after map_fragment and any earlier
    // weathering shader that replaces map_fragment. This keeps moss composable
    // with lighthouse base-mud and boulder ground-contact shaders.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `vec3 stElmoMossNorm = normalize(vStElmoMossWorldNormal);
vec3 stElmoMossBlend = abs(stElmoMossNorm);
stElmoMossBlend = pow(stElmoMossBlend, vec3(3.0));
stElmoMossBlend /= max(0.0001, stElmoMossBlend.x + stElmoMossBlend.y + stElmoMossBlend.z);

vec2 stElmoMossUvX = vStElmoMossWorldPosition.zy * uStElmoMossScale;
vec2 stElmoMossUvY = vStElmoMossWorldPosition.xz * uStElmoMossScale;
vec2 stElmoMossUvZ = vStElmoMossWorldPosition.xy * uStElmoMossScale;

vec3 stElmoMossTex = texture2D(uStElmoMossColor, fract(stElmoMossUvX)).rgb * stElmoMossBlend.x +
                     texture2D(uStElmoMossColor, fract(stElmoMossUvY)).rgb * stElmoMossBlend.y +
                     texture2D(uStElmoMossColor, fract(stElmoMossUvZ)).rgb * stElmoMossBlend.z;

float stElmoMossH = texture2D(uStElmoMossHeight, fract(stElmoMossUvX)).r * stElmoMossBlend.x +
                    texture2D(uStElmoMossHeight, fract(stElmoMossUvY)).r * stElmoMossBlend.y +
                    texture2D(uStElmoMossHeight, fract(stElmoMossUvZ)).r * stElmoMossBlend.z;

float stElmoMossN = stElmoMossFbm(vStElmoMossWorldPosition.xz * 0.075 + vec2(vStElmoMossWorldPosition.y * 0.08, 0.0));
float stElmoMossN2 = stElmoMossFbm(vStElmoMossWorldPosition.xz * 0.024 + vec2(vStElmoMossWorldPosition.y * 0.04, 0.0) + vec2(19.0, 7.0));
float stElmoMossColony = smoothstep(0.48 - uStElmoMossCoverage * 0.58, 0.58, stElmoMossN * 0.70 + stElmoMossN2 * 0.30);
float stElmoMossHeightMask = smoothstep(0.18, 0.65, stElmoMossH);
float stElmoMossUp = clamp(dot(stElmoMossNorm, vec3(0.0, 1.0, 0.0)), 0.0, 1.0);
float stElmoMossSurface = mix(uStElmoMossVertical, 1.15, smoothstep(0.0, 0.75, stElmoMossUp));
float stElmoMossMask = clamp(stElmoMossColony * stElmoMossHeightMask * stElmoMossSurface, 0.0, 1.0);

// Rain-saturated damp coastal moss grading (rich emerald/olive tones with natural moisture shadows):
vec3 stElmoMossDamp = stElmoMossTex * vec3(0.15, 0.22, 0.16); // Desaturated dark rain-soaked moss
float stElmoMossLuma = dot(stElmoMossTex, vec3(0.299, 0.587, 0.114));
vec3 stElmoMossOlive = vec3(0.06, 0.13, 0.08) * (stElmoMossLuma * 1.8 + 0.38);
stElmoMossDamp = mix(stElmoMossDamp, stElmoMossOlive, 0.45);
float stElmoMossShelter = mix(1.08, 0.92, stElmoMossUp) * mix(1.06, 0.90, stElmoMossH);
stElmoMossDamp = clamp(stElmoMossDamp * stElmoMossShelter, 0.0, 1.0);
// Optional house-only colony variation: irregular cool greens and muted olive patches.
float stElmoMossGreenNoise = stElmoMossFbm(vStElmoMossWorldPosition.xz * 0.19 + vec2(7.3, 21.7));
vec3 stElmoMossDeepGreen = vec3(0.12, 0.25, 0.13);
vec3 stElmoMossMidGreen = vec3(0.25, 0.39, 0.19);
vec3 stElmoMossLightGreen = vec3(0.39, 0.48, 0.23);
vec3 stElmoMossVariedGreen = mix(stElmoMossDeepGreen, stElmoMossMidGreen, smoothstep(0.22, 0.56, stElmoMossGreenNoise));
stElmoMossVariedGreen = mix(stElmoMossVariedGreen, stElmoMossLightGreen, smoothstep(0.62, 0.84, stElmoMossGreenNoise));
stElmoMossDamp = mix(stElmoMossDamp, stElmoMossVariedGreen, uStElmoMossGreenVariation);

// Organic blend into underlying stone, wood, or terrain:
float stElmoMossEdge = smoothstep(0.02, 0.88, stElmoMossMask);
vec3 stElmoMossRainDark = stElmoMossDamp * vec3(0.90, 0.96, 0.91);
diffuseColor.rgb = mix(diffuseColor.rgb, stElmoMossRainDark, stElmoMossEdge * 0.86);\n#include <color_fragment>`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      `#include <roughnessmap_fragment>
float stElmoMossR = texture2D(uStElmoMossRoughness, fract(stElmoMossUvX)).r * stElmoMossBlend.x +
                    texture2D(uStElmoMossRoughness, fract(stElmoMossUvY)).r * stElmoMossBlend.y +
                    texture2D(uStElmoMossRoughness, fract(stElmoMossUvZ)).r * stElmoMossBlend.z;
// Wet moss: keep the authored roughness texture detail, but compress it
// into a wetter range so small flashlight highlights catch on the moss itself.
float stElmoDampMossRoughness = mix(uStElmoMossRoughnessMin, uStElmoMossRoughnessMax, stElmoMossR);
roughnessFactor = mix(roughnessFactor, stElmoDampMossRoughness, stElmoMossMask * 0.88);`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
#if defined( USE_NORMALMAP_TANGENTSPACE )
if (stElmoMossMask > 0.01) {
  vec3 mossNormX = texture2D(uStElmoMossNormal, fract(stElmoMossUvX)).xyz * 2.0 - 1.0;
  vec3 mossNormY = texture2D(uStElmoMossNormal, fract(stElmoMossUvY)).xyz * 2.0 - 1.0;
  vec3 mossNormZ = texture2D(uStElmoMossNormal, fract(stElmoMossUvZ)).xyz * 2.0 - 1.0;
  vec3 stElmoMossNrm = mossNormX * stElmoMossBlend.x + mossNormY * stElmoMossBlend.y + mossNormZ * stElmoMossBlend.z;
  stElmoMossNrm.xy *= normalScale;
  normal = normalize(mix(normal, normalize(tbn * stElmoMossNrm), stElmoMossMask * 0.42));
}
#endif`,
    );
  };
  material.userData.stElmoHasMossShader = true;
  material.userData.stElmoSkipGlobalWeathering = true;
  material.userData.stElmoSkipGlobalWetPass = true;
  material.userData.stElmoGlobalDownpourApplied = true;
  material.userData.stElmoWetPbrApplied = true;

  const previousCacheKey = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${previousCacheKey()}|st-elmo-moss-triplanar-v7-green-roughness-${coverage}-${scale}-${vertical}-${greenVariation}-${mossRoughnessMin}-${mossRoughnessMax}`;
  material.needsUpdate = true;
  return material;
}

function configureTerrainMaterialWithTrail(
  material: THREE.MeshStandardMaterial,
  pathMaps: { diff: THREE.Texture; nor: THREE.Texture; rough: THREE.Texture },
  mossMaps?: { color: THREE.Texture; normal: THREE.Texture; roughness: THREE.Texture; height: THREE.Texture; ao: THREE.Texture },
) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPathDiff = { value: pathMaps.diff };
    shader.uniforms.uPathNor = { value: pathMaps.nor };
    shader.uniforms.uPathRough = { value: pathMaps.rough };
    shader.uniforms.uPathUvScale = { value: 0.45 };

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
varying vec3 vStElmoWorldPosition;`,
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
vStElmoWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
varying vec3 vStElmoWorldPosition;

uniform sampler2D uPathDiff;
uniform sampler2D uPathNor;
uniform sampler2D uPathRough;
uniform float uPathUvScale;

float stElmoPathMask = 0.0;
vec2 stElmoPathUv = vec2(0.0);
float stElmoUplandMask = 0.0;

float stElmoNoiseHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float stElmoNoise2D(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = stElmoNoiseHash(i);
  float b = stElmoNoiseHash(i + vec2(1.0, 0.0));
  float c = stElmoNoiseHash(i + vec2(0.0, 1.0));
  float d = stElmoNoiseHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float stElmoFbm2D(vec2 p) {
  float v = 0.0;
  v += 0.5000 * stElmoNoise2D(p); p *= 2.02;
  v += 0.2500 * stElmoNoise2D(p); p *= 2.03;
  v += 0.1250 * stElmoNoise2D(p);
  return v * 1.1428;
}

float getTrailCenterlineX(float z) {
  float t = clamp((z + 142.0) / 144.0, 0.0, 1.0);
  return sin(t * 6.59734457) * 1.25 + sin(t * 16.96460033) * 0.55;
}

float getTrailWidth(float z) {
  float t = clamp((z + 142.0) / 144.0, 0.0, 1.0);
  float base = 1.68;
  float wide = 0.38 * pow(sin(t * 8.16814089), 2.0);
  float narrow = -0.29 * pow(sin(t * 15.0796447), 2.0);
  float noise = 0.14 * cos(t * 29.2168117);
  return clamp(base + wide + narrow + noise, 1.24, 2.30);
}`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>

	vec2 worldPos = vStElmoWorldPosition.xz;
	
	// Non-repeating stochastic texture sampling to completely eliminate visible tile repetition
	vec2 uvA = vStElmoWorldPosition.xz * 0.25;
	vec2 uvB = vStElmoWorldPosition.xz * 0.08 + vec2(17.3, 41.2);
	vec4 colA = texture2D(map, uvA);
	vec4 colB = texture2D(map, uvB);
	float blendWeight = smoothstep(0.2, 0.8, stElmoNoise2D(worldPos * 0.08));
	vec3 nonRepeatingTex = mix(colA.rgb, colB.rgb, blendWeight);
	
	// Blend non-repeating texture variation with original map while retaining lighting/shadows
	float tileBreakup = stElmoFbm2D(worldPos * 0.15) * 0.4 + stElmoNoise2D(worldPos * 0.5) * 0.2;
	diffuseColor.rgb = mix(diffuseColor.rgb, nonRepeatingTex * (0.85 + tileBreakup), 0.75);
	float trailZ = worldPos.y;
	float trailX = worldPos.x;

	stElmoPathMask = 0.0;
	stElmoPathUv = worldPos * uPathUvScale;

	if (trailZ >= -143.0 && trailZ <= 6.0) {
		float cx = getTrailCenterlineX(trailZ);
		float nominalHalfWidth = getTrailWidth(trailZ) * 0.5;

		float sideSign = sign(trailX - cx);
		float edgeDelta = 0.0;
		if (sideSign < 0.0) {
			float leftNoise = 
				sin(trailZ * 0.173 + 37.19) * 0.48 +
				cos(trailZ * 0.437 + 12.83) * 0.32 +
				sin(trailZ * 1.117 + 51.47) * 0.14 +
				cos(trailZ * 2.371 + 83.21) * 0.06;
			float leftBite = -max(0.0, sin(trailZ * 0.281 + 19.34)) * 0.15;
			edgeDelta = leftNoise * 0.18 + leftBite;
		} else {
			float rightNoise = 
				sin(trailZ * 0.161 + 91.43) * 0.48 +
				cos(trailZ * 0.419 + 64.27) * 0.32 +
				sin(trailZ * 1.087 + 29.81) * 0.14 +
				cos(trailZ * 2.413 + 47.65) * 0.06;
			float rightBite = -max(0.0, sin(trailZ * 0.317 + 73.12)) * 0.15;
			edgeDelta = rightNoise * 0.18 + rightBite;
		}

		float halfWidth = max(0.48, nominalHalfWidth + edgeDelta);

		float reclaim1 = stElmoNoise2D(vec2(trailZ * 0.16, trailX * 0.35));
		float reclaim2 = stElmoNoise2D(vec2(trailZ * 0.44, 23.0));
		float reclaimFactor = smoothstep(0.12, 0.78, reclaim1 * 0.65 + reclaim2 * 0.35);

		float dist = abs(trailX - cx);
		float u = dist / max(halfWidth, 0.15);

		float rawCore = 1.0 - smoothstep(0.30, 0.95, u);
		stElmoPathMask = rawCore * mix(0.40, 1.0, reclaimFactor);

		float endFade = smoothstep(-143.0, -137.0, trailZ) * (1.0 - smoothstep(2.0, 5.5, trailZ));
		stElmoPathMask *= endFade;
	}

	// Progressive southern upland / beyond-fence ground treatment:
	// Transitions the forest floor into disturbed/worn forest soil, then into exposed
	// weathered upland granite bedrock and mineral grit leading into the existing GLB rock field.
	float uplandEdgeNoise = 
		sin(worldPos.x * 0.083 + 12.4) * 3.8 +
		cos(worldPos.x * 0.177 + 45.1) * 2.2 +
		sin(worldPos.x * 0.381 + 89.2) * 1.1 +
		stElmoNoise2D(worldPos * 0.045) * 4.5;

	float effUplandZ = trailZ + uplandEdgeNoise;

	// Gradual non-linear ramp:
	// Begins around Z -128 to -132, ramping steadily to full strength by Z -154
	stElmoUplandMask = 1.0 - smoothstep(-154.0, -128.0, effUplandZ);

	if (stElmoUplandMask > 0.001) {
		float fbmA = stElmoFbm2D(worldPos * 0.065);
		float fbmB = stElmoFbm2D(worldPos * 0.22 + vec2(31.4, 73.8));
		float fbmC = stElmoNoise2D(worldPos * 0.85 + vec2(104.2, 19.7));

		// Inland upland forest geology color palette (weathered granite, mineral grit, dry loam):
		// 1. Weathered inland granite/bedrock tone (cool earthy gray)
		vec3 weatheredGranite = vec3(0.31, 0.32, 0.30);
		// 2. Muted mineral feldspar / dry stone dust
		vec3 mineralStone = vec3(0.36, 0.35, 0.32);
		// 3. Compacted mineral loam and gritty subsoil
		vec3 uplandSubsoil = vec3(0.24, 0.22, 0.19);

		vec3 uplandRockColor = mix(weatheredGranite, mineralStone, fbmA);
		uplandRockColor = mix(uplandRockColor, uplandSubsoil, fbmB * 0.55);
		// Fine mineral grit speckle
		uplandRockColor *= (0.90 + fbmC * 0.20);

		// Multi-stage natural progression:
		// Phase 1 (Z -128 to -138): Forest floor -> disturbed, worn forest loam and compacted soil
		float disturbT = smoothstep(0.0, 0.35, stElmoUplandMask);
		vec3 stage1 = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.68, 0.62, 0.54), disturbT);

		// Phase 2 (Z -138 to -154 and beyond): Worn soil -> exposed rocky upland granite & bedrock
		float rockT = smoothstep(0.18, 0.85, stElmoUplandMask);
		float terrainLuma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
		vec3 finalGround = mix(stage1, uplandRockColor * (0.80 + terrainLuma * 0.60), rockT);

		diffuseColor.rgb = finalGround;
	}

	if (stElmoPathMask > 0.001) {
		vec4 pathDiffColor = texture2D(uPathDiff, stElmoPathUv);
		vec3 weatheredSoil = pathDiffColor.rgb * vec3(1.15, 1.05, 0.92);
		vec3 darkCompactedCenter = mix(diffuseColor.rgb * vec3(0.58, 0.52, 0.44), weatheredSoil, 0.78);
		diffuseColor.rgb = mix(diffuseColor.rgb, darkCompactedCenter, stElmoPathMask * 0.90);
	}`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      `#include <roughnessmap_fragment>
// Rain-soaked wet ground water sheen:
// Reduces baseline roughness so rainwater gleams across forest floor and soil
roughnessFactor = min(roughnessFactor * 0.30, 0.22);

if (stElmoPathMask > 0.001) {
	float pathRoughSample = texture2D(uPathRough, stElmoPathUv).g;
	float dampNoise = stElmoNoise2D(vStElmoWorldPosition.xz * 0.85 + vec2(4.3, 11.7));
	float wetFactor = smoothstep(0.25, 0.70, dampNoise);
	float targetRoughness = mix(0.10, 0.22, 1.0 - wetFactor);
	roughnessFactor = mix(roughnessFactor, targetRoughness, stElmoPathMask * 0.92);
}
if (stElmoUplandMask > 0.001) {
	float rockRoughNoise = stElmoNoise2D(vStElmoWorldPosition.xz * 0.35 + vec2(8.1, 14.3));
	float uplandRoughness = mix(0.18, 0.32, rockRoughNoise);
	roughnessFactor = mix(roughnessFactor, uplandRoughness, stElmoUplandMask * 0.85);
}`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
#if defined( USE_NORMALMAP_TANGENTSPACE )
if (stElmoPathMask > 0.001) {
	vec3 pathN = texture2D( uPathNor, stElmoPathUv ).xyz * 2.0 - 1.0;
	pathN.xy *= normalScale;
	vec3 pathWorldNormal = normalize( tbn * pathN );
	normal = normalize( mix( normal, pathWorldNormal, stElmoPathMask * 0.85 ) );
}
if (stElmoUplandMask > 0.001) {
	vec2 uplandPos = vStElmoWorldPosition.xz;
	float nScale = 0.40;
	float e = 0.12;
	float nC = stElmoNoise2D(uplandPos * nScale);
	float nR = stElmoNoise2D((uplandPos + vec2(e, 0.0)) * nScale);
	float nU = stElmoNoise2D((uplandPos + vec2(0.0, e)) * nScale);
	vec3 rockN = normalize(vec3((nR - nC) / e * 0.38, (nU - nC) / e * 0.38, 1.0));
	vec3 rockWorldNormal = normalize( tbn * rockN );
	normal = normalize( mix( normal, rockWorldNormal, stElmoUplandMask * 0.75 ) );
}
#endif`,
    );

    if (mossMaps) {
      shader.uniforms.uStElmoMossColor = { value: mossMaps.color };
      shader.uniforms.uStElmoMossNormal = { value: mossMaps.normal };
      shader.uniforms.uStElmoMossRoughness = { value: mossMaps.roughness };
      shader.uniforms.uStElmoMossHeight = { value: mossMaps.height };
      shader.uniforms.uStElmoMossCoverage = { value: 0.35 };
      shader.uniforms.uStElmoMossScale = { value: 0.085 };

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `#include <common>
uniform sampler2D uStElmoMossColor;
uniform sampler2D uStElmoMossNormal;
uniform sampler2D uStElmoMossRoughness;
uniform sampler2D uStElmoMossHeight;
uniform float uStElmoMossCoverage;
uniform float uStElmoMossScale;
`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `vec2 stElmoMossUv = vStElmoWorldPosition.xz * uStElmoMossScale;
float stElmoMossH = texture2D(uStElmoMossHeight, fract(stElmoMossUv)).r;
vec3 stElmoMossTex = texture2D(uStElmoMossColor, fract(stElmoMossUv)).rgb;
float mossN = stElmoNoise2D(vStElmoWorldPosition.xz * 0.075);
float mossN2 = stElmoNoise2D(vStElmoWorldPosition.xz * 0.025 + vec2(17.0, 5.0));
float mossColony = smoothstep(0.48 - uStElmoMossCoverage * 0.58, 0.58, mossN * 0.70 + mossN2 * 0.30);
float mossHeightMask = smoothstep(0.18, 0.65, stElmoMossH);
float mossMask = clamp(mossColony * mossHeightMask, 0.0, 1.0) * (1.0 - stElmoPathMask * 0.85);
// Rain-saturated damp coastal moss grading for terrain:
vec3 terrainMossDamp = stElmoMossTex * vec3(0.38, 0.60, 1.15);
float terrainMossLuma = dot(stElmoMossTex, vec3(0.299, 0.587, 0.114));
vec3 terrainMossOlive = vec3(0.09, 0.18, 0.11) * (terrainMossLuma * 1.8 + 0.38);
terrainMossDamp = mix(terrainMossDamp, terrainMossOlive, 0.45);
float terrainMossShelter = mix(1.05, 0.90, stElmoMossH);
terrainMossDamp = clamp(terrainMossDamp * terrainMossShelter, 0.0, 1.0);

float terrainMossEdge = smoothstep(0.02, 0.88, mossMask);
diffuseColor.rgb = mix(diffuseColor.rgb, terrainMossDamp, terrainMossEdge * 0.86);
#include <color_fragment>`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
float mossR = texture2D(uStElmoMossRoughness, fract(stElmoMossUv)).r;
float terrainDampMossRoughness = mix(0.44, 0.54, mossR);
roughnessFactor = mix(roughnessFactor, terrainDampMossRoughness, mossMask * 0.72);`,
      );
    }
  };

  material.userData.stElmoHasMossShader = true;
  material.userData.stElmoSkipGlobalWeathering = true;
  material.userData.stElmoSkipGlobalWetPass = true;
  material.userData.stElmoGlobalDownpourApplied = true;
  material.userData.stElmoWetPbrApplied = true;

  material.customProgramCacheKey = () => "st-elmo-terrain-with-abandoned-trail-v5";
  material.needsUpdate = true;
  return material;
}

function configureSeasideRockBluffMaterial(
  material: THREE.MeshStandardMaterial,
  seasideRockMaps: { diff: THREE.Texture; nor: THREE.Texture; arm: THREE.Texture },
  mossMaps?: StElmoMossMaps,
) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRockDiff = { value: seasideRockMaps.diff };
    shader.uniforms.uRockNor = { value: seasideRockMaps.nor };
    shader.uniforms.uRockArm = { value: seasideRockMaps.arm };
    shader.uniforms.uRockScale = { value: 0.15 };
    if (mossMaps) {
      shader.uniforms.uMossColor = { value: mossMaps.color };
    }

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
varying vec3 vStElmoBluffWorldPos;
varying vec3 vStElmoBluffWorldNorm;`,
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
vStElmoBluffWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
vStElmoBluffWorldNorm = normalize(mat3(modelMatrix) * normal);`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
varying vec3 vStElmoBluffWorldPos;
varying vec3 vStElmoBluffWorldNorm;

uniform sampler2D uRockDiff;
uniform sampler2D uRockNor;
uniform sampler2D uRockArm;
uniform float uRockScale;
${mossMaps ? 'uniform sampler2D uMossColor;' : ''}
`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
{
	vec3 wp = vStElmoBluffWorldPos;
	vec3 wn = normalize(vStElmoBluffWorldNorm);

	// Triplanar projection weights (power 4 gives clean blends on rock edges)
	vec3 blend = abs(wn);
	blend = pow(blend, vec3(4.0));
	blend /= max(0.0001, blend.x + blend.y + blend.z);

	vec2 uvX = wp.zy * uRockScale;
	vec2 uvY = wp.xz * uRockScale;
	vec2 uvZ = wp.xy * uRockScale;

	// Sample diffuse from real seaside_rock PBR texture
	vec3 diffX = texture2D(uRockDiff, uvX).rgb;
	vec3 diffY = texture2D(uRockDiff, uvY).rgb;
	vec3 diffZ = texture2D(uRockDiff, uvZ).rgb;
	vec3 rockBase = diffX * blend.x + diffY * blend.y + diffZ * blend.z;

	// Sample ARM (R: AO, G: Roughness, B: Metalness)
	vec3 armX = texture2D(uRockArm, uvX).rgb;
	vec3 armY = texture2D(uRockArm, uvY).rgb;
	vec3 armZ = texture2D(uRockArm, uvZ).rgb;
	vec3 rockArm = armX * blend.x + armY * blend.y + armZ * blend.z;

	// Apply baked Ambient Occlusion to crevices and cavities
	rockBase *= mix(0.72, 1.0, rockArm.r);

	// Upper shoulder transition: the cliff is buried beneath the meadow and
	// should emerge with a damp mossy/weathered edge rather than a hard seam.
	float topEdge = smoothstep(-2.8, -0.35, wp.y) * smoothstep(23.0, 15.5, wp.z);
	float upperShelf = smoothstep(0.18, 0.72, wn.y) * topEdge;
	vec3 mossTex = texture2D(uMossColor, wp.xz * 0.10).rgb;
	rockBase = mix(rockBase, mossTex * 0.82, upperShelf * 0.72);

	// Lower portion near ocean waterline: water is at Y = -6.48, toe is at Y ~ -6.6
	// Natural damp/darkening without glossy plastic
	float wetT = 1.0 - smoothstep(-6.6, -4.8, wp.y);
	rockBase = mix(rockBase, rockBase * vec3(0.55, 0.58, 0.56), wetT * 0.85);

	diffuseColor.rgb = rockBase;
}`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      `#include <roughnessmap_fragment>
{
	vec3 wp = vStElmoBluffWorldPos;
	vec3 wn = normalize(vStElmoBluffWorldNorm);

	vec3 blend = abs(wn);
	blend = pow(blend, vec3(4.0));
	blend /= max(0.0001, blend.x + blend.y + blend.z);

	vec2 uvX = wp.zy * uRockScale;
	vec2 uvY = wp.xz * uRockScale;
	vec2 uvZ = wp.xy * uRockScale;

	vec3 armX = texture2D(uRockArm, uvX).rgb;
	vec3 armY = texture2D(uRockArm, uvY).rgb;
	vec3 armZ = texture2D(uRockArm, uvZ).rgb;
	vec3 rockArm = armX * blend.x + armY * blend.y + armZ * blend.z;

	float baseRough = rockArm.g; // Real roughness from seaside_rock ARM map

	// Intertidal dampening: lower roughness near water, but clamped to avoid plastic sheen
	float wetT = 1.0 - smoothstep(-6.6, -4.8, wp.y);
	float wetRough = clamp(baseRough * 0.50, 0.36, 0.58);
	roughnessFactor = mix(baseRough, wetRough, wetT * 0.85);
}`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <metalnessmap_fragment>',
      `#include <metalnessmap_fragment>
{
	vec3 wp = vStElmoBluffWorldPos;
	vec3 wn = normalize(vStElmoBluffWorldNorm);

	vec3 blend = abs(wn);
	blend = pow(blend, vec3(4.0));
	blend /= max(0.0001, blend.x + blend.y + blend.z);

	vec2 uvX = wp.zy * uRockScale;
	vec2 uvY = wp.xz * uRockScale;
	vec2 uvZ = wp.xy * uRockScale;

	vec3 armX = texture2D(uRockArm, uvX).rgb;
	vec3 armY = texture2D(uRockArm, uvY).rgb;
	vec3 armZ = texture2D(uRockArm, uvZ).rgb;
	vec3 rockArm = armX * blend.x + armY * blend.y + armZ * blend.z;

	metalnessFactor = rockArm.b; // Real metalness from seaside_rock ARM map (close to 0)
}`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
{
	vec3 wp = vStElmoBluffWorldPos;
	vec3 wn = normalize(vStElmoBluffWorldNorm);

	vec3 blend = abs(wn);
	blend = pow(blend, vec3(4.0));
	blend /= max(0.0001, blend.x + blend.y + blend.z);

	vec2 uvX = wp.zy * uRockScale;
	vec2 uvY = wp.xz * uRockScale;
	vec2 uvZ = wp.xy * uRockScale;

	vec3 norX = texture2D(uRockNor, uvX).xyz * 2.0 - 1.0;
	vec3 norY = texture2D(uRockNor, uvY).xyz * 2.0 - 1.0;
	vec3 norZ = texture2D(uRockNor, uvZ).xyz * 2.0 - 1.0;

	// Triplanar tangent space projection into world space
	vec3 worldNorX = vec3(norX.z * sign(wn.x + 0.0001), norX.y, norX.x);
	vec3 worldNorY = vec3(norY.x, norY.z * sign(wn.y + 0.0001), norY.y);
	vec3 worldNorZ = vec3(norZ.x, norZ.y, norZ.z * sign(wn.z + 0.0001));

	vec3 worldTriNormal = normalize(worldNorX * blend.x + worldNorY * blend.y + worldNorZ * blend.z);
	vec3 worldFinalNormal = normalize(mix(wn, worldTriNormal, 0.65));

	normal = normalize((viewMatrix * vec4(worldFinalNormal, 0.0)).xyz);
}`,
    );
  };

  material.customProgramCacheKey = () => "st-elmo-seaside-rock-bluff-v1";
  material.needsUpdate = true;
  return material;
}

const BOULDER_PATHS = {
  boulder: "/objects/case01/forest_boulder.glb",
  mossy: "/objects/case01/round_mossy_rock.glb",
} as const;

function buildGroundedBoulderInstance(
  sourceScene: THREE.Group,
  targetSize: number,
  x: number,
  z: number,
  yaw: number,
  name: string,
  mossMaps?: StElmoMossMaps,
) {
  // 1. Clone the actual GLB scene
  const instance = sourceScene.clone(true);
  instance.name = name;

  // Measure raw model to calculate uniform target scale
  instance.position.set(0, 0, 0);
  instance.rotation.set(0, 0, 0);
  instance.scale.set(1, 1, 1);
  instance.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(instance);
  const rawSize = rawBox.getSize(new THREE.Vector3());
  const rawMaxDim = Math.max(rawSize.x, rawSize.y, rawSize.z, 0.001);
  const scale = targetSize / rawMaxDim;

  // 2. Apply final scale and rotation first, place horizontally at (x, 0, z)
  instance.scale.setScalar(scale);
  instance.rotation.set(0, yaw, 0);
  instance.position.set(x, 0, z);

  // Convert materials, enable shadows, enable frustum culling
  instance.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.frustumCulled = true;
    mesh.layers.set(0);

    const material = mesh.material;
    const mats = Array.isArray(material) ? material : [material];
    const convertedMats = mats.map((mat) => {
      let stdMat: THREE.MeshStandardMaterial;
      if ((mat as THREE.Material & { isMeshBasicMaterial?: boolean }).isMeshBasicMaterial) {
        const basic = mat as THREE.MeshBasicMaterial;
        stdMat = new THREE.MeshStandardMaterial({
          map: basic.map ?? null,
          color: basic.color ? basic.color.clone() : new THREE.Color(0xffffff),
          alphaMap: basic.alphaMap ?? null,
          transparent: basic.transparent,
          opacity: basic.opacity,
          alphaTest: basic.alphaTest,
          side: basic.side,
          vertexColors: basic.vertexColors,
          roughness: 0.96,
          metalness: 0.0,
        });
      } else if ((mat as THREE.Material & { isMeshStandardMaterial?: boolean }).isMeshStandardMaterial) {
        stdMat = (mat as THREE.MeshStandardMaterial).clone();
        stdMat.roughness = 0.96;
        stdMat.metalness = 0.0;
      } else {
        stdMat = new THREE.MeshStandardMaterial({ color: 0x55534d, roughness: 0.95, metalness: 0.05 });
      }

      if (stdMat.color) {
        stdMat.color.multiplyScalar(0.42); // Darken raw boulder/rock albedo so it does not reflect white plastic glare
      }

      if (mossMaps) {
        applyStElmoMossShader(stdMat, mossMaps, {
          coverage: 0.42,
          scale: 0.09,
          vertical: 0.65,
        });
      }
      // Add a subtle ground-contact darkening / damp soil transition at the base of boulders
      stdMat.roughness = Math.max(0.92, stdMat.roughness);

      return stdMat;
    });
    mesh.material = Array.isArray(material) ? convertedMats : convertedMats[0];
  });

  // 3. Update world matrix AFTER rotation and scale
  instance.updateMatrixWorld(true);

  // 4. Calculate a THREE.Box3 from the actual transformed object
  const bounds = new THREE.Box3().setFromObject(instance);
  const actualBottomY = bounds.min.y;
  const actualTopY = bounds.max.y;
  const boulderHeight = actualTopY - actualBottomY;

  // 5. Determine the terrain height beneath the boulder's footprint
  const minX = bounds.min.x;
  const maxX = bounds.max.x;
  const minZ = bounds.min.z;
  const maxZ = bounds.max.z;
  const midX = (minX + maxX) * 0.5;
  const midZ = (minZ + maxZ) * 0.5;
  const spanX = (maxX - minX) * 0.5;
  const spanZ = (maxZ - minZ) * 0.5;

  const footprintSamples = [
    stElmoTerrainHeight(midX, midZ),
    stElmoTerrainHeight(midX + spanX * 0.6, midZ),
    stElmoTerrainHeight(midX - spanX * 0.6, midZ),
    stElmoTerrainHeight(midX, midZ + spanZ * 0.6),
    stElmoTerrainHeight(midX, midZ - spanZ * 0.6),
    stElmoTerrainHeight(midX + spanX * 0.45, midZ + spanZ * 0.45),
    stElmoTerrainHeight(midX - spanX * 0.45, midZ + spanZ * 0.45),
    stElmoTerrainHeight(midX + spanX * 0.45, midZ - spanZ * 0.45),
    stElmoTerrainHeight(midX - spanX * 0.45, midZ - spanZ * 0.45),
  ];

  // Highest and lowest relevant terrain contact points beneath footprint
  const highestTerrainContact = Math.max(...footprintSamples);
  const lowestTerrainContact = Math.min(...footprintSamples);

  // Conservative bury-first grounding:
  // - Position lowest visible geometry at least 12-20 cm below terrain surface
  // - Lower 10-20% of boulder disappears into soil/grass
  // - Uphill edge and downhill edge both firmly embedded (zero floating)
  const buryAtHighest = Math.max(0.25, boulderHeight * 0.15);
  const targetBottomY = Math.min(
    highestTerrainContact - buryAtHighest,
    lowestTerrainContact - 0.12
  );

  // 6. Calculate required Y correction from actual bounds.min.y
  const yCorrection = targetBottomY - actualBottomY;
  const BOULDER_Y_DROP = -0.6096; // exactly 2 feet
  instance.position.y = yCorrection + BOULDER_Y_DROP;

  instance.updateMatrixWorld(true);

  return instance;
}

interface GroundedBoulderConfig {
  x: number;
  z: number;
  targetSize: number;
  kind: "boulder" | "mossy";
  yaw: number;
}

const ST_ELMO_BOULDER_CONFIGS: GroundedBoulderConfig[] = [
  { x: -11.5, z: -122, targetSize: 5.5, kind: "boulder", yaw: -2.947 },
  { x: 29.5, z: -115.5, targetSize: 6.2, kind: "mossy", yaw: -3.761 },
  { x: 45, z: -93.5, targetSize: 6.5, kind: "boulder", yaw: -2.941 },
  { x: 8.5, z: -102.5, targetSize: 5.4, kind: "mossy", yaw: -3.527 },
  { x: -44, z: -76.5, targetSize: 6.6, kind: "boulder", yaw: -2.077 },
  { x: 7, z: -85, targetSize: 5.6, kind: "mossy", yaw: -0.126 },
  { x: 16, z: -70, targetSize: 5.7, kind: "boulder", yaw: -3.173 },
  { x: -31.5, z: -59.5, targetSize: 6.4, kind: "mossy", yaw: -0.242 },
  { x: -44, z: -52.5, targetSize: 6.1, kind: "boulder", yaw: -2.375 },
  { x: 8.5, z: -51.5, targetSize: 5.8, kind: "mossy", yaw: -2.589 },
  { x: 15, z: -36, targetSize: 5.9, kind: "boulder", yaw: -2.753 },
];

export interface ProceduralRockPlacement {
  x: number;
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
  mossTier: number; // 0: bare, 1: moderate, 2: heavy
  zone: string;
}

function seededPRNG(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function makeProceduralRockPlacements(): ProceduralRockPlacement[] {
  const random = seededPRNG(0x7A892F);
  const placements: ProceduralRockPlacement[] = [];

  const zones = [
    // 1. WEST HILL (Climbing the western slope & ridge toward ruins)
    { name: "West Hill High Ridge", count: 48, xMin: -130, xMax: -92, zMin: -125, zMax: -45 },
    { name: "West Hill Mid Slope", count: 42, xMin: -92, xMax: -65, zMin: -95, zMax: -10 },
    { name: "West Hill Lower Woods", count: 20, xMin: -65, xMax: -50, zMin: -65, zMax: 5 },
    // 2. EAST HILL (Climbing the eastern slope & ridge toward cemetery/landing)
    { name: "East Hill High Ridge", count: 48, xMin: 92, xMax: 130, zMin: -125, zMax: -45 },
    { name: "East Hill Mid Slope", count: 42, xMin: 65, xMax: 92, zMin: -95, zMax: -10 },
    { name: "East Hill Lower Woods", count: 20, xMin: 50, xMax: 65, zMin: -65, zMax: 5 },
    // 3. SOUTH / REAR RIDGES (the rocky country immediately beyond the arrival fence)
    { name: "South High Ridge", count: 55, xMin: -65, xMax: 65, zMin: -138, zMax: -105 },
    { name: "South Mid Terraces", count: 45, xMin: -55, xMax: 55, zMin: -105, zMax: -60 },
    // 4. BEYOND THE ARRIVAL FENCE: the main rocky field. These are the real
    // forest_boulder / round_mossy_rock assets, not generated rock geometry.
    // Keep this region visually dominant from the trailhead looking south.
    { name: "Beyond Fence West", count: 95, xMin: -125, xMax: -38, zMin: -196, zMax: -137.5 },
    { name: "Beyond Fence Center", count: 115, xMin: -42, xMax: 42, zMin: -196, zMax: -137.5 },
    { name: "Beyond Fence East", count: 95, xMin: 38, xMax: 125, zMin: -196, zMax: -137.5 },
    // 5. CENTRAL FOREST WOODS (stones remain here, but are no longer the focus)
    { name: "Central Forest Woods", count: 55, xMin: -45, xMax: 45, zMin: -60, zMax: 0 },
  ];

  zones.forEach((zone) => {
    let added = 0;
    for (let attempt = 0; attempt < zone.count * 3 && added < zone.count; attempt++) {
      const x = zone.xMin + random() * (zone.xMax - zone.xMin);
      const z = zone.zMin + random() * (zone.zMax - zone.zMin);

      // Trail clearance: respect active walking trail with generous buffer
      const trail = evalTrailAt(x, z);
      if (trail.inPath || trail.signedDistToEdge > -0.65) continue;

      // Landmark exclusion clearings
      if (x > -14 && x < 14 && z > -18 && z < 8) continue; // House
      if ((x - 13.1564) ** 2 + (z - 9.9946) ** 2 < 16 * 16) continue; // Lighthouse
      if ((x - 30) ** 2 + (z + 31) ** 2 < 8 * 8) continue; // Shed
      if ((x - 72) ** 2 + (z + 104) ** 2 < 9 * 9) continue; // Cemetery
      if ((x + 128) ** 2 + (z + 91) ** 2 < 12 * 12) continue; // Ruins
      if (z > 16 || (z > -2 && Math.abs(x) < 118)) continue; // Cliff edge / ocean

      // Size distribution. The rear field needs visible geological mass, not
      // a carpet of tiny pebbles. Keep the original distribution elsewhere,
      // but bias the beyond-fence field toward medium/large real rock assets.
      const rearField = z < -136.5;
      const roll = random();
      let scale = 1.0;
      let buryFrac = 0.40;
      let sizeClass: "tiny" | "small" | "medium" | "large" = "small";

      if (roll < 0.35) {
        sizeClass = "tiny";
        scale = 0.35 + random() * 0.35; // 0.35m - 0.70m
        buryFrac = 0.42 + random() * 0.16; // deeply embedded
      } else if (roll < 0.70) {
        sizeClass = "small";
        scale = 0.75 + random() * 0.65; // 0.75m - 1.40m
        buryFrac = 0.36 + random() * 0.18;
      } else if (roll < 0.90) {
        sizeClass = "medium";
        scale = 1.55 + random() * 1.15; // 1.55m - 2.70m
        buryFrac = 0.34 + random() * 0.18;
      } else {
        sizeClass = "large";
        scale = 2.85 + random() * 1.45; // 2.85m - 4.30m
        buryFrac = 0.38 + random() * 0.20;
      }

      if (rearField) {
        const rearRoll = random();
        if (rearRoll < 0.18) {
          sizeClass = "small";
          scale = 0.80 + random() * 0.55;
          buryFrac = 0.30 + random() * 0.12;
        } else if (rearRoll < 0.68) {
          sizeClass = "medium";
          scale = 1.45 + random() * 1.25;
          buryFrac = 0.28 + random() * 0.12;
        } else {
          sizeClass = "large";
          scale = 2.60 + random() * 1.65;
          buryFrac = 0.30 + random() * 0.14;
        }
      }

      // Subtle anisotropic variation
      const scaleX = scale * (0.88 + random() * 0.24);
      const scaleY = scale * (0.82 + random() * 0.28);
      const scaleZ = scale * (0.88 + random() * 0.24);

      // Upright orientation with believable slope alignment
      const { slope, dhdx, dhdz } = stElmoTerrainSlope(x, z);
      const yaw = random() * Math.PI * 2;
      const pitch = -dhdz * 0.35 + (random() - 0.5) * 0.10;
      const rollAngle = dhdx * 0.35 + (random() - 0.5) * 0.10;

      // Natural burial depth: embedded into terrain, extra depth on slopes to prevent hovering downhill
      const buryDepth = (scaleY * 0.65) * buryFrac + (slope * scale * 0.25) + 0.12;

      // Asset kind selection: tiny stones use lightweight boulder mesh; medium/large use boulder or mossy
      const kind: "boulder" | "mossy" = sizeClass === "tiny" ? "boulder" : (random() < 0.72 ? "boulder" : "mossy");

      // Shadow casting: large rocks and visible medium rocks cast shadows; tiny/small/distant do not
      const castShadow = rearField
        ? sizeClass === "large"
        : (sizeClass === "large") || (sizeClass === "medium" && z > -80);

      // Moss tier: 0 (bare), 1 (moderate), 2 (heavy)
      const mossRoll = random();
      const mossTier = mossRoll < 0.30 ? 0 : mossRoll < 0.70 ? 1 : 2;

      placements.push({
        x,
        z,
        scaleX,
        scaleY,
        scaleZ,
        scale,
        pitch,
        yaw,
        roll: rollAngle,
        buryDepth,
        kind,
        castShadow,
        mossTier,
        zone: zone.name,
      });
      added++;
    }
  });

  return placements;
}

export function makeLowEmbeddedRockPlacements(): ProceduralRockPlacement[] {
  const random = seededPRNG(0x4B91A7);
  const placements: ProceduralRockPlacement[] = [];

  const clusterDefs = [
    // 1. WEST HILL & RIDGES (~109 rocks across 14 clusters)
    { cx: -115, cz: -110, r: 8, count: 10, region: "West Hill" },
    { cx: -105, cz: -85, r: 7, count: 9, region: "West Hill" },
    { cx: -120, cz: -65, r: 9, count: 11, region: "West Hill" },
    { cx: -95, cz: -50, r: 6, count: 8, region: "West Hill" },
    { cx: -80, cz: -75, r: 7, count: 8, region: "West Hill" },
    { cx: -70, cz: -90, r: 8, count: 9, region: "West Hill" },
    { cx: -85, cz: -30, r: 7, count: 8, region: "West Hill" },
    { cx: -75, cz: -15, r: 6, count: 7, region: "West Hill" },
    { cx: -110, cz: -40, r: 8, count: 9, region: "West Hill" },
    { cx: -125, cz: -90, r: 7, count: 8, region: "West Hill" },
    { cx: -60, cz: -60, r: 6, count: 7, region: "West Hill" },
    { cx: -62, cz: -35, r: 6, count: 6, region: "West Hill" },
    { cx: -90, cz: -105, r: 8, count: 9, region: "West Hill" },
    { cx: -100, cz: -20, r: 7, count: 8, region: "West Hill" },

    // 2. EAST HILL & RIDGES (~117 rocks across 14 clusters)
    { cx: 115, cz: -110, r: 8, count: 10, region: "East Hill" },
    { cx: 105, cz: -85, r: 7, count: 9, region: "East Hill" },
    { cx: 120, cz: -65, r: 9, count: 11, region: "East Hill" },
    { cx: 95, cz: -50, r: 6, count: 8, region: "East Hill" },
    { cx: 80, cz: -75, r: 7, count: 8, region: "East Hill" },
    { cx: 70, cz: -90, r: 8, count: 9, region: "East Hill" },
    { cx: 85, cz: -30, r: 7, count: 8, region: "East Hill" },
    { cx: 75, cz: -15, r: 6, count: 7, region: "East Hill" },
    { cx: 110, cz: -40, r: 8, count: 9, region: "East Hill" },
    { cx: 125, cz: -90, r: 7, count: 8, region: "East Hill" },
    { cx: 60, cz: -60, r: 6, count: 7, region: "East Hill" },
    { cx: 62, cz: -35, r: 6, count: 6, region: "East Hill" },
    { cx: 90, cz: -105, r: 8, count: 9, region: "East Hill" },
    { cx: 100, cz: -20, r: 7, count: 8, region: "East Hill" },

    // 3. SOUTH / REAR RIDGES (~107 rocks across 13 clusters)
    { cx: -45, cz: -125, r: 7, count: 9, region: "South Ridges" },
    { cx: -25, cz: -130, r: 8, count: 10, region: "South Ridges" },
    { cx: 0, cz: -128, r: 7, count: 8, region: "South Ridges" },
    { cx: 25, cz: -130, r: 8, count: 10, region: "South Ridges" },
    { cx: 45, cz: -125, r: 7, count: 9, region: "South Ridges" },
    { cx: -35, cz: -112, r: 7, count: 8, region: "South Ridges" },
    { cx: -15, cz: -115, r: 6, count: 7, region: "South Ridges" },
    { cx: 18, cz: -115, r: 7, count: 8, region: "South Ridges" },
    { cx: 38, cz: -112, r: 7, count: 8, region: "South Ridges" },
    { cx: -50, cz: -95, r: 6, count: 7, region: "South Ridges" },
    { cx: 50, cz: -95, r: 6, count: 7, region: "South Ridges" },
    { cx: -20, cz: -95, r: 7, count: 8, region: "South Ridges" },
    { cx: 20, cz: -95, r: 7, count: 8, region: "South Ridges" },

    // 4. CENTRAL FOREST WOODS & TRANSITIONAL CLEARINGS (~74 rocks across 11 clusters)
    { cx: -35, cz: -70, r: 6, count: 7, region: "Central Forest" },
    { cx: 35, cz: -70, r: 6, count: 7, region: "Central Forest" },
    { cx: -25, cz: -50, r: 6, count: 7, region: "Central Forest" },
    { cx: 25, cz: -50, r: 6, count: 7, region: "Central Forest" },
    { cx: -38, cz: -35, r: 7, count: 8, region: "Central Forest" },
    { cx: 38, cz: -35, r: 7, count: 8, region: "Central Forest" },
    { cx: -18, cz: -35, r: 5, count: 6, region: "Central Forest" },
    { cx: 18, cz: -35, r: 5, count: 6, region: "Central Forest" },
    { cx: -22, cz: -20, r: 5, count: 6, region: "Central Forest" },
    { cx: 22, cz: -20, r: 5, count: 6, region: "Central Forest" },
    { cx: -32, cz: -10, r: 5, count: 6, region: "Central Forest" },

    // 5. BEYOND THE ARRIVAL FENCE: dense natural rock accumulations.
    // These clusters deliberately occupy the broad rear terrain from the fence
    // (roughly Z=-136.5) southward. Use the existing GLB rock assets only.
    { cx: -108, cz: -150, r: 12, count: 14, region: "Beyond Fence West" },
    { cx: -82, cz: -151, r: 13, count: 15, region: "Beyond Fence West" },
    { cx: -55, cz: -148, r: 11, count: 13, region: "Beyond Fence West" },
    { cx: -116, cz: -170, r: 14, count: 16, region: "Beyond Fence West" },
    { cx: -88, cz: -177, r: 13, count: 15, region: "Beyond Fence West" },
    { cx: -58, cz: -174, r: 12, count: 14, region: "Beyond Fence West" },
    { cx: -105, cz: -192, r: 12, count: 13, region: "Beyond Fence West" },
    { cx: -72, cz: -193, r: 11, count: 12, region: "Beyond Fence West" },

    { cx: -35, cz: -151, r: 12, count: 14, region: "Beyond Fence Center" },
    { cx: -8, cz: -149, r: 13, count: 15, region: "Beyond Fence Center" },
    { cx: 22, cz: -151, r: 12, count: 14, region: "Beyond Fence Center" },
    { cx: 45, cz: -158, r: 13, count: 15, region: "Beyond Fence Center" },
    { cx: -30, cz: -173, r: 13, count: 15, region: "Beyond Fence Center" },
    { cx: 0, cz: -177, r: 14, count: 16, region: "Beyond Fence Center" },
    { cx: 31, cz: -175, r: 13, count: 15, region: "Beyond Fence Center" },
    { cx: -20, cz: -194, r: 12, count: 13, region: "Beyond Fence Center" },
    { cx: 14, cz: -193, r: 12, count: 13, region: "Beyond Fence Center" },
    { cx: 40, cz: -194, r: 11, count: 12, region: "Beyond Fence Center" },

    { cx: 58, cz: -148, r: 11, count: 13, region: "Beyond Fence East" },
    { cx: 84, cz: -151, r: 13, count: 15, region: "Beyond Fence East" },
    { cx: 111, cz: -153, r: 12, count: 14, region: "Beyond Fence East" },
    { cx: 61, cz: -172, r: 13, count: 15, region: "Beyond Fence East" },
    { cx: 91, cz: -176, r: 14, count: 16, region: "Beyond Fence East" },
    { cx: 117, cz: -174, r: 12, count: 13, region: "Beyond Fence East" },
    { cx: 69, cz: -194, r: 12, count: 13, region: "Beyond Fence East" },
    { cx: 101, cz: -193, r: 13, count: 14, region: "Beyond Fence East" },
  ];

  clusterDefs.forEach((c) => {
    let added = 0;
    for (let attempt = 0; attempt < c.count * 3 && added < c.count; attempt++) {
      const r = c.r * Math.sqrt(random());
      const angle = random() * Math.PI * 2;
      const x = c.cx + r * Math.cos(angle);
      const z = c.cz + r * Math.sin(angle);

      // Trail clearance: respect active walking trail with 0.50m buffer
      const trail = evalTrailAt(x, z);
      if (trail.inPath || trail.signedDistToEdge > -0.50) continue;

      // Landmark exclusion clearings
      if (x > -14 && x < 14 && z > -18 && z < 8) continue; // House
      if ((x - 13.1564) ** 2 + (z - 9.9946) ** 2 < 16 * 16) continue; // Lighthouse
      if ((x - 30) ** 2 + (z + 31) ** 2 < 8 * 8) continue; // Shed
      if ((x - 72) ** 2 + (z + 104) ** 2 < 9 * 9) continue; // Cemetery
      if ((x + 128) ** 2 + (z + 91) ** 2 < 12 * 12) continue; // Ruins
      if (z > 16 || (z > -2 && Math.abs(x) < 118)) continue; // Cliff edge / ocean

      // Scale: small-to-medium stones that sink deeply into the terrain
      const roll = random();
      let scale = 0.50;
      let exposedHeight = 0.08; // ~8cm exposed above ground on average

      if (roll < 0.40) {
        // Tiny embedded stone (0.35m - 0.65m), exposing roughly 4 to 8 cm
        scale = 0.35 + random() * 0.30;
        exposedHeight = 0.04 + random() * 0.04;
      } else if (roll < 0.75) {
        // Small embedded slab/crest (0.65m - 1.15m), exposing roughly 6 to 12 cm
        scale = 0.65 + random() * 0.50;
        exposedHeight = 0.06 + random() * 0.06;
      } else if (roll < 0.93) {
        // Medium embedded outcrop (1.15m - 1.70m), exposing roughly 8 to 15 cm
        scale = 1.15 + random() * 0.55;
        exposedHeight = 0.08 + random() * 0.07;
      } else {
        // Occasional flat bedrock shelf (1.70m - 2.40m), exposing roughly 10 to 18 cm
        scale = 1.70 + random() * 0.70;
        exposedHeight = 0.10 + random() * 0.08;
      }

      // Slightly flat anisotropic scaling (broad stones emerging horizontally)
      const scaleX = scale * (0.90 + random() * 0.25);
      const scaleY = scale * (0.65 + random() * 0.25);
      const scaleZ = scale * (0.90 + random() * 0.25);

      const { slope, dhdx, dhdz } = stElmoTerrainSlope(x, z);
      const yaw = random() * Math.PI * 2;
      const pitch = -dhdz * 0.35 + (random() - 0.5) * 0.08;
      const rollAngle = dhdx * 0.35 + (random() - 0.5) * 0.08;

      // Model height is scaleY * 0.68. Sink most of the rock below terrain, leaving only exposedHeight
      const modelH = scaleY * 0.68;
      const slopeOffset = slope * scale * 0.20;
      const buryDepth = Math.max(0.10, modelH - exposedHeight + slopeOffset);

      // Asset kind: mostly boulder (clean 25k), some mossy
      const kind: "boulder" | "mossy" = random() < 0.75 ? "boulder" : "mossy";

      // Shadow casting: only larger embedded rocks in player-visible zone cast shadows
      const castShadow = (scale > 1.25) && (z > -80);

      // Moss tier: embedded stones tend to gather moss on their tops and edges
      const mossRoll = random();
      const mossTier = mossRoll < 0.25 ? 0 : mossRoll < 0.65 ? 1 : 2;

      placements.push({
        x,
        z,
        scaleX,
        scaleY,
        scaleZ,
        scale,
        pitch,
        yaw,
        roll: rollAngle,
        buryDepth,
        kind,
        castShadow,
        mossTier,
        zone: c.region,
      });
      added++;
    }
  });

  return placements;
}

interface RockPrototypeMesh {
  geometry: THREE.BufferGeometry;
  materials: THREE.MeshStandardMaterial[]; // [tier0, tier1, tier2]
}

function extractNormalizedPrototypes(
  scene: THREE.Group,
  mossMaps?: StElmoMossMaps,
): RockPrototypeMesh[] {
  scene.position.set(0, 0, 0);
  scene.rotation.set(0, 0, 0);
  scene.scale.set(1, 1, 1);
  scene.updateMatrixWorld(true);

  const rawBox = new THREE.Box3().setFromObject(scene);
  const rawSize = rawBox.getSize(new THREE.Vector3());
  const rawMaxDim = Math.max(rawSize.x, rawSize.y, rawSize.z, 0.001);
  const rawCenter = rawBox.getCenter(new THREE.Vector3());
  const rawBottomY = rawBox.min.y;

  const results: RockPrototypeMesh[] = [];

  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    if (mesh.geometry.attributes.position && mesh.geometry.attributes.position.count < 10) return;

    const geom = mesh.geometry.clone();
    if (mesh.matrixWorld) {
      geom.applyMatrix4(mesh.matrixWorld);
    }
    // Normalize: center horizontally, place bottom at Y = 0, scale so max dimension = 1.0
    geom.translate(-rawCenter.x, -rawBottomY, -rawCenter.z);
    geom.scale(1.0 / rawMaxDim, 1.0 / rawMaxDim, 1.0 / rawMaxDim);
    geom.computeVertexNormals();
    geom.computeBoundingBox();
    geom.computeBoundingSphere();

    const rawMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    let stdMat: THREE.MeshStandardMaterial;
    if (rawMat && (rawMat as THREE.Material & { isMeshBasicMaterial?: boolean }).isMeshBasicMaterial) {
      const basic = rawMat as THREE.MeshBasicMaterial;
      stdMat = new THREE.MeshStandardMaterial({
        map: basic.map ?? null,
        color: basic.color ? basic.color.clone() : new THREE.Color(0xffffff),
        alphaMap: basic.alphaMap ?? null,
        transparent: basic.transparent,
        opacity: basic.opacity,
        alphaTest: basic.alphaTest,
        side: basic.side,
        vertexColors: basic.vertexColors,
        roughness: 0.96,
        metalness: 0.0,
      });
    } else if (rawMat && (rawMat as THREE.Material & { isMeshStandardMaterial?: boolean }).isMeshStandardMaterial) {
      stdMat = (rawMat as THREE.MeshStandardMaterial).clone();
      stdMat.roughness = 0.96;
      stdMat.metalness = 0.0;
    } else {
      stdMat = new THREE.MeshStandardMaterial({ color: 0x55534d, roughness: 0.92, metalness: 0.04 });
    }

    if (stdMat.color) {
      stdMat.color.multiplyScalar(0.42); // Darken raw boulder/rock albedo so it does not reflect white plastic glare
    }

    // 3 Moss Tiers
    const tierConfigs = [
      { coverage: 0.12, scale: 0.10, vertical: 0.35 },
      { coverage: 0.38, scale: 0.09, vertical: 0.65 },
      { coverage: 0.65, scale: 0.08, vertical: 0.85 },
    ];

    const materials = tierConfigs.map((cfg) => {
      const mat = stdMat.clone();
      if (mossMaps) {
        applyStElmoMossShader(mat, mossMaps, cfg);
      }
      return mat;
    });

    results.push({ geometry: geom, materials });
  });

  return results;
}

export function StElmoDirectBoulderField({ mossMaps }: { mossMaps?: StElmoMossMaps }) {
  const boulderScene = useGLTF(BOULDER_PATHS.boulder).scene as THREE.Group;
  const mossyScene = useGLTF(BOULDER_PATHS.mossy).scene as THREE.Group;

  // 1. The 11 anchor boulders (preserving exact positions, sizes, yaws, and BOULDER_Y_DROP)
  const anchorInstances = useMemo(() => {
    return ST_ELMO_BOULDER_CONFIGS.map((p, idx) => {
      const source = p.kind === "mossy" ? mossyScene : boulderScene;
      return buildGroundedBoulderInstance(
        source,
        p.targetSize,
        p.x,
        p.z,
        p.yaw,
        `st-elmo-boulder-${idx + 1}-${p.kind}`,
        mossMaps,
      );
    });
  }, [boulderScene, mossyScene, mossMaps]);

  // 2. Procedural rock placements (both exposed rocks and low embedded stones)
  const proceduralPlacements = useMemo(() => {
    const rocks = makeProceduralRockPlacements();
    const lowRocks = makeLowEmbeddedRockPlacements();
    return [...rocks, ...lowRocks];
  }, []);

  // 3. Extract normalized prototypes
  const boulderPrototypes = useMemo(
    () => extractNormalizedPrototypes(boulderScene, mossMaps),
    [boulderScene, mossMaps],
  );
  const mossyPrototypes = useMemo(
    () => extractNormalizedPrototypes(mossyScene, mossMaps),
    [mossyScene, mossMaps],
  );

  // 4. Build InstancedMeshes
  const instancedMeshes = useMemo(() => {
    const meshes: THREE.InstancedMesh[] = [];
    const mat4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const sca = new THREE.Vector3();
    const euler = new THREE.Euler(0, 0, 0, "YXZ");

    const kinds: ("boulder" | "mossy")[] = ["boulder", "mossy"];
    const tiers = [0, 1, 2];

    kinds.forEach((kind) => {
      const prototypes = kind === "boulder" ? boulderPrototypes : mossyPrototypes;
      if (!prototypes.length) return;

      tiers.forEach((tier) => {
        const groupPlacements = proceduralPlacements.filter(
          (p) => p.kind === kind && p.mossTier === tier,
        );
        if (!groupPlacements.length) return;

        // Partition groupPlacements into 40m x 40m spatial chunks
        const CHUNK_SIZE = 40;
        const chunkMap = new Map<string, typeof groupPlacements>();
        groupPlacements.forEach((p) => {
          const cx = Math.floor(p.x / CHUNK_SIZE);
          const cz = Math.floor(p.z / CHUNK_SIZE);
          const key = `${cx}_${cz}`;
          let chunkList = chunkMap.get(key);
          if (!chunkList) {
            chunkList = [];
            chunkMap.set(key, chunkList);
          }
          chunkList.push(p);
        });

        chunkMap.forEach((chunkPlacements, chunkKey) => {
          const chunkCenterX = chunkPlacements.reduce((sum, p) => sum + p.x, 0) / chunkPlacements.length;
          const chunkCenterZ = chunkPlacements.reduce((sum, p) => sum + p.z, 0) / chunkPlacements.length;

          prototypes.forEach((proto, protoIdx) => {
            const inst = new THREE.InstancedMesh(
              proto.geometry,
              proto.materials[tier],
              chunkPlacements.length,
            );
            inst.name = `st-elmo-proc-rock-${kind}-${protoIdx}-tier${tier}-c${chunkKey}`;
            inst.castShadow = false;
            inst.receiveShadow = true;
            inst.frustumCulled = true;
            inst.layers.set(0);
            inst.userData.stElmoChunkCenterX = chunkCenterX;
            inst.userData.stElmoChunkCenterZ = chunkCenterZ;

            chunkPlacements.forEach((p, idx) => {
              const terrainY = stElmoTerrainHeight(p.x, p.z);
              pos.set(p.x, terrainY - p.buryDepth, p.z);
              euler.set(p.pitch, p.yaw, p.roll, "YXZ");
              quat.setFromEuler(euler);
              sca.set(p.scaleX, p.scaleY, p.scaleZ);
              mat4.compose(pos, quat, sca);
              inst.setMatrixAt(idx, mat4);
            });

            inst.instanceMatrix.needsUpdate = true;
            inst.instanceMatrix.setUsage(THREE.StaticDrawUsage);
            inst.computeBoundingSphere();
            meshes.push(inst);

          });
        });
      });
    });

    return meshes;
  }, [proceduralPlacements, boulderPrototypes, mossyPrototypes]);

  const lastCameraPositionRef = useRef(new THREE.Vector3(Infinity, Infinity, Infinity));
  useFrame((state) => {
    const cam = state.camera;
    const dx = cam.position.x - lastCameraPositionRef.current.x;
    const dz = cam.position.z - lastCameraPositionRef.current.z;
    if (dx * dx + dz * dz < 1.0) return;
    lastCameraPositionRef.current.copy(cam.position);

    const maxDistSq = 85 * 85;
    for (let i = 0; i < instancedMeshes.length; i++) {
      const mesh = instancedMeshes[i];
      const cx = mesh.userData.stElmoChunkCenterX;
      const cz = mesh.userData.stElmoChunkCenterZ;
      if (typeof cx === "number" && typeof cz === "number") {
        const ddx = cx - cam.position.x;
        const ddz = cz - cam.position.z;
        mesh.visible = ddx * ddx + ddz * ddz <= maxDistSq;
      }
    }
  });

  return (
    <group name="st-elmo-direct-boulder-field">
      {/* 11 Anchor Boulders */}
      {anchorInstances.map((object) => (
        <primitive key={object.name} object={object} dispose={null} />
      ))}
      {/* Existing GLB asset-rock field. The majority of the rock coverage is beyond the arrival fence. */}
      {instancedMeshes.map((mesh) => (
        <primitive key={mesh.name} object={mesh} dispose={null} />
      ))}
    </group>
  );
}

// [OPTIMIZATION: On-demand load] 
// [OPTIMIZATION: On-demand load] 

function StElmoCoordinateDebug({ enabled = false }: { enabled?: boolean }) {
  const { camera } = useThree();
  const [visible, setVisible] = useState(enabled);
  const [picked, setPicked] = useState<THREE.Vector3 | null>(null);
  const [cursor, setCursor] = useState<THREE.Vector3 | null>(null);
  const [cameraPos, setCameraPos] = useState(() => camera.position.clone());

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // F3 is a browser-reserved shortcut in some environments. Capture it
      // before the browser gets a chance to handle it, then toggle the debug HUD.
      if (event.key === "F3" || event.code === "F3" || event.keyCode === 114) {
        event.preventDefault();
        event.stopPropagation();
        setVisible((value) => !value);
      }
    };
    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", onKeyDown, { capture: true });
  }, []);

  useFrame(() => {
    if (!visible) return;
    setCameraPos((previous: THREE.Vector3) => {
      if (previous.distanceToSquared(camera.position) < 0.0001) return previous;
      return camera.position.clone();
    });
  });

  if (!visible) return null;

  return (
    <>
      <gridHelper
        name="st-elmo-coordinate-grid"
        args={[360, 36, 0x6d7669, 0x343b35]}
        position={[0, 0.12, -50]}
      />
      <axesHelper args={[8]} position={[0, 0.16, -50]} />
      <mesh
        name="st-elmo-coordinate-pick-surface"
        position={[0, 0.08, -50]}
        rotation={[-Math.PI / 2, 0, 0]}
        onPointerMove={(event) => {
          setCursor(event.point.clone());
        }}
        onPointerLeave={() => setCursor(null)}
        onClick={(event) => {
          event.stopPropagation();
          setPicked(event.point.clone());
        }}
      >
        <planeGeometry args={[360, 220]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <Html fullscreen pointerEvents="none" zIndexRange={[100, 0]}>
        <div style={{
          position: "fixed", top: 14, left: 14, padding: "10px 12px",
          background: "rgba(10,14,12,0.86)", color: "#d8e0d5",
          fontFamily: "monospace", fontSize: 12, lineHeight: 1.5,
          border: "1px solid rgba(170,190,170,0.35)", borderRadius: 6,
          minWidth: 250, userSelect: "none", pointerEvents: "none",
        }}>
          <div style={{ fontWeight: 700, marginBottom: 4 }}>ST. ELMO WORLD COORDINATES</div>
          <div>CAM X {cameraPos.x.toFixed(2)} &nbsp; Y {cameraPos.y.toFixed(2)} &nbsp; Z {cameraPos.z.toFixed(2)}</div>
          {cursor && <div>CURSOR X {cursor.x.toFixed(2)} &nbsp; Z {cursor.z.toFixed(2)}</div>}
          {picked && <div style={{ marginTop: 4, color: "#f0d98a" }}>PIN X {picked.x.toFixed(2)} &nbsp; Z {picked.z.toFixed(2)}</div>}
          <div style={{ marginTop: 5, opacity: 0.7 }}>F3 = toggle &nbsp; | &nbsp; click = pin</div>
        </div>
      </Html>
    </>
  );
}



// [OPTIMIZATION: On-demand load] Removed preloads to reduce startup VRAM
// useTexture.preload([
//   "/objects/case01/textures/burned_ground_01_diff_1k.jpg",
//   "/objects/case01/textures/burned_ground_01_nor_gl_1k.jpg",
//   "/objects/case01/textures/burned_ground_01_rough_1k.jpg",
// ]);


initAssetLoadingManager();



const SHED_PATH = "/objects/case01/worn_shed_pbr_game-ready.glb";
const HEADSTONE_FBX_PATH = "/objects/case01/headstone/Headstone.fbx";
const HEADSTONE_DIFFUSE_PATH = "/objects/case01/headstone/textures/headstone_diff.png";
const HEADSTONE_NORMAL_PATH = "/objects/case01/headstone/textures/headstone_norm.jpg";
const HEADSTONE_SPECULAR_PATH = "/objects/case01/headstone/textures/headstone_spec.jpg";

function StElmoHeadstone({
  position,
  rotation,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
}) {
  const source = useLoader(FBXLoader, HEADSTONE_FBX_PATH);
  const textures = useTexture({
    map: HEADSTONE_DIFFUSE_PATH,
    normalMap: HEADSTONE_NORMAL_PATH,
    specularMap: HEADSTONE_SPECULAR_PATH,
  });

  const model = useMemo(() => {
    const root = source.clone(true);

    root.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;

      mesh.castShadow = false;
      mesh.receiveShadow = true;

      const material = new THREE.MeshPhongMaterial({
        color: new THREE.Color(0x5a554b),
        map: textures.map,
        normalMap: textures.normalMap,
        specularMap: textures.specularMap,
        specular: new THREE.Color(0x1c1b18),
        shininess: 5,
      });

      material.color.multiplyScalar(0.82);
      mesh.material = material;
    });

    const bounds = new THREE.Box3().setFromObject(root);
    const size = bounds.getSize(new THREE.Vector3());

    if (size.y > 0.0001) {
      const scale = 1.65 / size.y;
      root.scale.setScalar(scale);
    }

    const scaledBounds = new THREE.Box3().setFromObject(root);
    const scaledCenter = scaledBounds.getCenter(new THREE.Vector3());

    root.position.set(
      -scaledCenter.x,
      -scaledBounds.min.y,
      -scaledCenter.z,
    );

    root.traverse((object) => {
      object.userData.stElmoAssetKind = "headstone";
      object.userData.stElmoCollision = false;
    });

    return root;
  }, [source, textures.map, textures.normalMap, textures.specularMap]);

  return (
    <group position={position} rotation={rotation}>
      <primitive object={model} />
    </group>
  );
}



// [OPTIMIZATION: On-demand load] 

function installShedWeatheringShader(
  material: THREE.MeshStandardMaterial,
  terrainY: number
) {
  const previousCompile = material.onBeforeCompile;

  material.onBeforeCompile = (shader, renderer) => {
    if (previousCompile) previousCompile.call(material, shader, renderer);

    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
varying vec3 vShedWorldPos;
varying vec3 vShedWorldNorm;`
    );

    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
vShedWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
vShedWorldNorm = normalize(mat3(modelMatrix) * normal);`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
varying vec3 vShedWorldPos;
varying vec3 vShedWorldNorm;

float stElmoShedPeelingMask = 0.0;
float stElmoShedMoldMask = 0.0;
float stElmoShedRainMask = 0.0;

float shedHash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453123);
}

float shedNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);

  float a = shedHash(i);
  float b = shedHash(i + vec2(1.0, 0.0));
  float c = shedHash(i + vec2(0.0, 1.0));
  float d = shedHash(i + vec2(1.0, 1.0));

  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float shedFbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;

  for (int i = 0; i < 5; i++) {
    v += a * shedNoise(p);
    p = p * 2.0 + vec2(17.3, 31.1);
    a *= 0.5;
  }

  return v;
}`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `#include <map_fragment>

vec3 shedAbsN = abs(normalize(vShedWorldNorm));

vec2 shedUv;
if (shedAbsN.y > 0.65) {
  shedUv = vShedWorldPos.xz;
} else if (shedAbsN.z > shedAbsN.x) {
  shedUv = vShedWorldPos.xy;
} else {
  shedUv = vShedWorldPos.zy;
}

float shedY = vShedWorldPos.y - (${terrainY.toFixed(3)});

float broadNoise = shedFbm(vShedWorldPos.xz * 0.85);
float mediumNoise = shedFbm(shedUv * vec2(3.2, 5.0));
float fineNoise = shedFbm(shedUv * vec2(14.0, 19.0));
float microNoise = shedNoise(shedUv * vec2(41.0, 47.0));

float heightVariation =
  (broadNoise - 0.5) * 1.1 +
  (mediumNoise - 0.5) * 0.55;

float contactHeight = 0.55 + heightVariation;

float contactBand = 1.0 - smoothstep(
  contactHeight - 0.20,
  contactHeight + 0.35,
  shedY
);

float groundPattern =
  broadNoise * 0.35 +
  mediumNoise * 0.35 +
  fineNoise * 0.20 +
  microNoise * 0.10;

float groundGrowth = smoothstep(0.38, 0.65, groundPattern);

float filamentField = shedFbm(vec2(
  shedUv.x * 16.0 + mediumNoise * 2.5,
  shedUv.y * 2.0
));

float filaments = smoothstep(0.55, 0.78, filamentField);
filaments *= 1.0 - smoothstep(0.3, 2.5, shedY);
filaments *= smoothstep(-0.25, 0.10, shedY);

float groundMold = contactBand * groundGrowth;

groundMold = clamp(
  groundMold * 1.1 +
  filaments * 0.35 * contactBand,
  0.0,
  1.0
);

float rainWarp = shedNoise(vec2(
  shedUv.x * 3.8 + broadNoise * 2.0,
  shedUv.y * 0.8
));

float rainField = shedFbm(vec2(
  shedUv.x * 8.0 + rainWarp * 1.5,
  shedUv.y * 1.1
));

float rainTracks = smoothstep(0.50, 0.80, rainField);
rainTracks *= 1.0 - smoothstep(0.15, 4.0, shedY);
rainTracks *= smoothstep(-0.35, 0.30, shedY);

float upperDamp = smoothstep(
  0.22,
  0.65,
  mediumNoise * 0.6 + broadNoise * 0.4
);

float wallStain = rainTracks *
  smoothstep(0.10, 0.55, upperDamp) *
  (0.5 + 0.5 * fineNoise);

float lowerDamp = 1.0 - smoothstep(0.20, 1.5, shedY);

float generalMold = smoothstep(
  0.55,
  0.82,
  mediumNoise * 0.6 + fineNoise * 0.25 + broadNoise * 0.15
) * lowerDamp;

float peelNoise =
  shedFbm(shedUv * vec2(6.0, 9.0)) * 0.75 +
  shedNoise(shedUv * vec2(25.0, 31.0)) * 0.25;

float peelThreshold = mix(
  0.68,
  0.45,
  1.0 - smoothstep(-0.1, 3.0, shedY)
);

float peeling = smoothstep(
  peelThreshold - 0.07,
  peelThreshold + 0.07,
  peelNoise
);

float exposureWear = mix(
  0.5,
  0.95,
  1.0 - smoothstep(0.4, 3.5, shedY)
);

float verticalSurface =
  1.0 - smoothstep(0.5, 0.82, shedAbsN.y);

stElmoShedPeelingMask =
  peeling * exposureWear * verticalSurface * 0.88;

stElmoShedMoldMask = clamp(
  groundMold * 1.0 +
  generalMold * 0.4 +
  wallStain * 0.45,
  0.0,
  0.98
) * verticalSurface;

stElmoShedRainMask = wallStain * verticalSurface;

// Weathered wood underneath shed paint
vec3 shedBareWood = vec3(0.32, 0.35, 0.36) * (0.8 + 0.2 * shedNoise(shedUv * 18.0));
float exposedTimber = stElmoShedPeelingMask * (0.75 + 0.25 * fineNoise);

diffuseColor.rgb = mix(
  diffuseColor.rgb,
  shedBareWood,
  exposedTimber
);

// Dark mold on shed
vec3 moldDeep = vec3(0.015, 0.02, 0.012);
vec3 moldSurface = vec3(0.06, 0.08, 0.06);

vec3 moldVariation = mix(
  moldDeep,
  moldSurface,
  smoothstep(0.3, 0.75, fineNoise)
);

diffuseColor.rgb = mix(
  diffuseColor.rgb,
  moldVariation,
  stElmoShedMoldMask * 0.95
);

diffuseColor.rgb *= 1.0 - clamp(
  stElmoShedRainMask * 0.30,
  0.0,
  0.30
);
`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>

roughnessFactor = mix(
  roughnessFactor,
  0.95,
  stElmoShedPeelingMask * 0.90
);

float dampness = clamp(stElmoShedMoldMask * 0.5, 0.0, 0.5);

roughnessFactor = mix(
  roughnessFactor,
  0.68,
  dampness
);

roughnessFactor = clamp(roughnessFactor, 0.12, 1.0);
`
    );
  };

  material.customProgramCacheKey = () =>
    "st-elmo-shed-heavy-weathering-v3";

  material.needsUpdate = true;
}

function StElmoMaintenanceShed({
  x,
  z,
  mossMaps,
}: {
  x: number;
  z: number;
  mossMaps: StElmoMossMaps;
}) {
  const terrainY = stElmoTerrainHeight(x, z);
  const shedScene = useGLTF(SHED_PATH).scene as THREE.Group;

  const shedResources = useMemo(() => {
    const root = shedScene.clone(true);
    const ownedMaterials = new Set<THREE.Material>();

    root.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(root);
    const center = new THREE.Vector3();
    bounds.getCenter(center);

    const normalizationScale = 0.015;
    root.position.set(
      -center.x * normalizationScale,
      -bounds.min.y * normalizationScale,
      -center.z * normalizationScale,
    );
    root.scale.setScalar(normalizationScale);

    const interiorShedNodes: THREE.Object3D[] = [];
    root.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        if (materials.some((m) => m && (m.name.includes("Interior") || child.name.includes("Interior")))) {
          interiorShedNodes.push(child);
        }
      }
    });
    interiorShedNodes.forEach((node) => node.parent?.remove(node));

    let sharedShedNormal: THREE.Texture | null = null;
    root.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        materials.forEach((m) => {
          if (m && !m.name.includes("Glass") && m.normalMap && !sharedShedNormal) {
            sharedShedNormal = m.normalMap;
          }
        });
      }
    });

    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;

      child.castShadow = child.name === "Main_Exterior4_0" || child.name.includes("Main_Exterior4");
      child.receiveShadow = true;
      child.userData.stElmoAssetKind = "shed";

      const sourceMaterials = Array.isArray(child.material)
        ? child.material
        : [child.material];
      const clonedMaterials = sourceMaterials.map((sourceMaterial: THREE.Material) => {
        const material = sourceMaterial.clone();
        ownedMaterials.add(material);
        material.side = THREE.FrontSide;
        
        if (material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshPhysicalMaterial) {
          const isGlass = material.name.includes("Glass") || child.name.includes("Glass");
          
          if (isGlass) {
            installShedWindowGrime(material);
            material.userData.stElmoSkipGlobalWeathering = true;
            material.userData.stElmoSkipGlobalWetPass = true;
          } else {
            if (sharedShedNormal && !(material as any).normalMap) {
              (material as any).normalMap = sharedShedNormal;
            }

            if (material.color) {
              material.color.multiplyScalar(0.75);
            }

            installShedWeatheringShader(material, terrainY);

            material.userData.stElmoSkipGlobalWeathering = true;
            material.userData.stElmoSkipGlobalWetPass = true;
          }
        }
        material.needsUpdate = true;
        return material;
      });
      child.material = Array.isArray(child.material)
        ? clonedMaterials
        : clonedMaterials[0];
    });

    return { root, ownedMaterials };
  }, [shedScene, terrainY]);

  useEffect(() => {
    return () => {
      shedResources.ownedMaterials.forEach((material) => material.dispose());
      shedResources.ownedMaterials.clear();
    };
  }, [shedResources]);

  return (
    <group
      name="st-elmo-maintenance-shed"
      position={[
        x,
        stElmoTerrainHeight(x, z) - 0.3048,
        z,
      ]}
    >
      <primitive object={shedResources.root} dispose={null} />
    </group>
  );
}


export default function StElmoLocationTerrain() {
  // Ground source: mat0 from the supplied "Grass, Mud, and Puddles" asset.
  // mat1 is the separate grass-card material. The burned_ground_01 maps below
  // are reserved for the trail and are not used as the terrain texture.
  const [groundAlbedo, groundNormal, groundRoughness] = useTexture(
    [
      "/objects/case01/mat0_c.jpg",
      "/objects/case01/mat0_n.jpg",
      "/objects/case01/mat0_g.comb.png",
    ],
    ([albedo, normal, roughness]) => {
      albedo.colorSpace = THREE.SRGBColorSpace;
      normal.colorSpace = THREE.NoColorSpace;
      roughness.colorSpace = THREE.NoColorSpace;
      // 3x UV tiling frequency (216, 108): reduces ground repeat from 6.11m down to 2.04m,
      // resolving oversized grass blades into realistic, fine ground cover while keeping maps aligned.
      configureGroundTexture(albedo, 216, 108);
      configureGroundTexture(normal, 216, 108);
      configureGroundTexture(roughness, 216, 108);
    },
  );

  const [pathDiff, pathNor, pathRough] = useTexture(
    [
      "/objects/case01/textures/burned_ground_01_diff_1k.jpg",
      "/objects/case01/textures/burned_ground_01_nor_gl_1k.jpg",
      "/objects/case01/textures/burned_ground_01_rough_1k.jpg",
    ],
    ([diff, nor, rough]) => {
      diff.colorSpace = THREE.SRGBColorSpace;
      for (const texture of [diff, nor, rough]) {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(1, 1);
        texture.generateMipmaps = true;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.anisotropy = 4;
        texture.needsUpdate = true;
      }
    },
  );

  const [mossColor, mossNormal, mossRoughness, mossHeight, mossAO] = useTexture(
    [
      "/objects/case01/moss_01a/Moss01A_1K/Moss01A _Color_1K.png",
      "/objects/case01/moss_01a/Moss01A_1K/Moss01A _NM_1K.png",
      "/objects/case01/moss_01a/Moss01A_1K/Moss01A _Roughness_1K.png",
      "/objects/case01/moss_01a/Moss01A_1K/Moss01A _Height_1K.png",
      "/objects/case01/moss_01a/Moss01A_1K/Moss01A _AO_1K.png",
    ],
    ([color, normal, roughness, height, ao]) => {
      color.colorSpace = THREE.SRGBColorSpace;
      for (const texture of [color, normal, roughness, height, ao]) {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.generateMipmaps = true;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.anisotropy = 4;
        texture.needsUpdate = true;
      }
    },
  );

  const mossMaps = useMemo(() => ({
    color: mossColor,
    normal: mossNormal,
    roughness: mossRoughness,
    height: mossHeight,
    ao: mossAO,
  }), [mossColor, mossNormal, mossRoughness, mossHeight, mossAO]);

  const pathMaps = useMemo(() => ({
    diff: pathDiff,
    nor: pathNor,
    rough: pathRough,
  }), [pathDiff, pathNor, pathRough]);

  const [seasideRockDiff, seasideRockNor, seasideRockArm] = useTexture(
    [
      "/objects/case01/seaside_rock/textures/seaside_rock_diff_1k.jpg",
      "/objects/case01/seaside_rock/textures/seaside_rock_nor_gl_1k.jpg",
      "/objects/case01/seaside_rock/textures/seaside_rock_arm_1k.jpg",
    ],
    ([diff, nor, arm]) => {
      diff.colorSpace = THREE.SRGBColorSpace;
      nor.colorSpace = THREE.NoColorSpace;
      arm.colorSpace = THREE.NoColorSpace;
      for (const texture of [diff, nor, arm]) {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.generateMipmaps = true;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.anisotropy = 4;
        texture.needsUpdate = true;
      }
    },
  );

  const seasideRockMaps = useMemo(() => ({
    diff: seasideRockDiff,
    nor: seasideRockNor,
    arm: seasideRockArm,
  }), [seasideRockDiff, seasideRockNor, seasideRockArm]);

  const groundMaps = useMemo(() => ({
    albedo: groundAlbedo,
    normal: groundNormal,
    roughness: groundRoughness,
  }), [groundAlbedo, groundNormal, groundRoughness]);


  const materials = useMemo(() => {
    const mats: Record<string, THREE.MeshStandardMaterial> = {
    grass: configureTerrainMaterialWithTrail(
      new THREE.MeshStandardMaterial({
        map: groundMaps.albedo,
        normalMap: groundMaps.normal,
        color: new THREE.Color("#ffffff"),
        roughnessMap: groundMaps.roughness,
        roughness: 1,
        metalness: 0,
      }),
      pathMaps,
      mossMaps,
    ),
    forestFloor: new THREE.MeshStandardMaterial({
      color: "#394536",
      roughness: 0.99,
      metalness: 0,
    }),
    soil: new THREE.MeshStandardMaterial({ color: "#4a3e31", roughness: 0.99, metalness: 0 }),
    cliff: configureSeasideRockBluffMaterial(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color("#ffffff"),
        roughness: 0.95,
        metalness: 0.0,
        side: THREE.DoubleSide,
      }),
      seasideRockMaps,
      mossMaps,
    ),
    ocean: new THREE.MeshStandardMaterial({ color: "#1d3446", roughness: 0.62, metalness: 0.08 }),
    trunk: new THREE.MeshStandardMaterial({ color: "#3d3025", roughness: 0.97, metalness: 0 }),
    conifer: new THREE.MeshStandardMaterial({ color: "#26382f", roughness: 0.98, metalness: 0 }),
    coniferAlt: new THREE.MeshStandardMaterial({ color: "#304338", roughness: 0.98, metalness: 0 }),
    broadleaf: new THREE.MeshStandardMaterial({ color: "#344735", roughness: 0.99, metalness: 0 }),
    broadleafAlt: new THREE.MeshStandardMaterial({ color: "#40513a", roughness: 0.99, metalness: 0 }),
    fern: new THREE.MeshStandardMaterial({ color: "#3f553b", roughness: 1, metalness: 0, side: THREE.DoubleSide }),
    moss: new THREE.MeshStandardMaterial({
      map: mossMaps.color,
      normalMap: mossMaps.normal,
      roughnessMap: mossMaps.roughness,
      aoMap: mossMaps.ao,
      aoMapIntensity: 0.72,
      bumpMap: mossMaps.height,
      bumpScale: 0.045,
      roughness: 0.92,
      metalness: 0,
    }),
    barkLight: new THREE.MeshStandardMaterial({ color: "#554333", roughness: 0.99, metalness: 0 }),
    root: new THREE.MeshStandardMaterial({ color: "#49392c", roughness: 1, metalness: 0 }),
    mossDeep: new THREE.MeshStandardMaterial({ color: "#46563d", roughness: 1, metalness: 0 }),
    mossBright: new THREE.MeshStandardMaterial({ color: "#657552", roughness: 1, metalness: 0 }),
    rock: new THREE.MeshStandardMaterial({ color: "#55534d", roughness: 0.96, metalness: 0 }),
    rockDark: new THREE.MeshStandardMaterial({ color: "#41413d", roughness: 0.98, metalness: 0 }),
    rockMoss: new THREE.MeshStandardMaterial({ color: "#53604a", roughness: 1, metalness: 0 }),
    coastalRock: new THREE.MeshStandardMaterial({ color: "#4b514d", roughness: 0.99, metalness: 0, flatShading: true }),
    coastalRockDark: new THREE.MeshStandardMaterial({ color: "#343b39", roughness: 1, metalness: 0, flatShading: true }),
    coastalMoss: new THREE.MeshStandardMaterial({ color: "#52634a", roughness: 1, metalness: 0, flatShading: true }),
    coastalSoil: new THREE.MeshStandardMaterial({ color: "#3f352c", roughness: 1, metalness: 0 }),
    rail: new THREE.MeshStandardMaterial({ color: "#4a3c2c", roughness: 0.92, metalness: 0 }),
    weatheredWood: new THREE.MeshStandardMaterial({ color: "#3b3027", roughness: 0.98, metalness: 0 }),
    oldMetal: new THREE.MeshStandardMaterial({ color: "#3f4743", roughness: 0.82, metalness: 0.35 }),
    graveStone: new THREE.MeshStandardMaterial({ color: "#575752", roughness: 1, metalness: 0 }),
    ruinStone: new THREE.MeshStandardMaterial({ color: "#4c4d48", roughness: 1, metalness: 0 }),
  };

    // JUST-RAINED WETNESS PASS
    // This systematically dampens albedo and lowers roughness to create a plausible 
    // post-rain environment. Uses existing maps and colors as the baseline.
    const WETNESS_ACTIVE = true;
    if (WETNESS_ACTIVE) {
      Object.entries(mats).forEach(([key, mat]) => {
        if (!mat || key === "ocean" || key === "cliff") return; // Ocean and cliff are handled natively or skipped
        
        const name = key.toLowerCase();
        const isMetal = name.includes("metal");
        const isFoliage = name.includes("leaf") || name.includes("fern") || name.includes("moss") || name.includes("grass") || name.includes("conifer") || name.includes("broadleaf");
        
        const hsl = { h: 0, s: 0, l: 0 };
        mat.color.getHSL(hsl);
        
        if (key === "grass") {
          // Recover readable dark wet mossy forest floor without artificial specular sheen
          mat.color.setRGB(1.22, 1.28, 1.15);
          mat.roughness = Math.max(0.85, mat.roughness * 0.95);
        } else if (isFoliage) {
          mat.color.setHSL(hsl.h, hsl.s * 1.05, hsl.l * 0.82);
          mat.roughness = Math.max(0.45, mat.roughness * 0.75);
        } else if (isMetal) {
          mat.color.setHSL(hsl.h, hsl.s, hsl.l * 0.80);
          mat.roughness = Math.max(0.30, mat.roughness * 0.60);
        } else {
          // Soil, wood, stone, bark
          const isGroundSoil = name.includes("soil") || name.includes("floor");
          mat.color.setHSL(hsl.h, hsl.s, hsl.l * 0.65);
          mat.roughness = isGroundSoil ? Math.max(0.86, mat.roughness * 0.95) : Math.max(0.50, mat.roughness * 0.65);
        }
      });
    }

    // MOSS01A secondary material layer. This does not replace the base materials.
    // It is intentionally restrained so moss reads as environmental growth, not a decal carpet.
    const mossTargets: Record<string, [number, number, number]> = {
      forestFloor: [0.28, 0.085, 0.22],
      soil: [0.22, 0.075, 0.30],
      trunk: [0.34, 0.12, 0.78],
      barkLight: [0.36, 0.12, 0.82],
      root: [0.38, 0.11, 0.84],
      weatheredWood: [0.34, 0.10, 0.78],
      rock: [0.28, 0.10, 0.70],
      rockDark: [0.26, 0.10, 0.72],
      coastalRock: [0.28, 0.09, 0.72],
      coastalRockDark: [0.24, 0.09, 0.74],
      ruinStone: [0.32, 0.08, 0.76],
      graveStone: [0.20, 0.08, 0.62],
    };
    Object.entries(mossTargets).forEach(([key, values]) => {
      const mat = mats[key];
      if (mat) applyStElmoMossShader(mat, mossMaps, { coverage: values[0], scale: values[1], vertical: values[2] });
    });

    return mats;
  }, [
    mossMaps,
    groundMaps.albedo,
    groundMaps.normal,
    groundMaps.roughness,
    pathMaps,
    seasideRockMaps,
  ]);


  const terrainGeometry = useMemo(() => buildTerrainGeometry(), []);

  const cliffGeometry = useMemo(() => {
    // LOW COASTAL ROCK APRON
    // This is intentionally a broad, shallow geological transition rather than
    // a vertical cliff. The inland ground rolls into exposed rock, then the
    // rock apron descends gradually toward the waterline. Keep the footprint
    // wide enough that the grass/soil/rock transition is never a hard seam.
    // Match the exact inland edge used by buildTerrainGeometry().
    // The primary ground ends around z=15.15, so the rock apron must begin
    // there. The previous apron began at z=17-18m, leaving a physical void
    // between the two meshes.
    const coastalApronTopZ = (x: number) => {
      const ax = Math.abs(x);
      if (ax >= 118) return 14.7;
      if (ax <= 102) {
        return 15.15 +
          0.22 * Math.sin(x * 0.052) +
          0.10 * Math.sin(x * 0.137 + 0.8);
      }
      const t = (ax - 102) / 16;
      const inner =
        15.15 +
        0.22 * Math.sin(x * 0.052) +
        0.10 * Math.sin(x * 0.137 + 0.8);
      return THREE.MathUtils.lerp(inner, 14.7, THREE.MathUtils.smoothstep(t, 0, 1));
    };

    const sections = [
      { x: -110, topY: stElmoTerrainHeight(-110, coastalApronTopZ(-110)) - 0.055, topZ: coastalApronTopZ(-110), toeY: -5.72, toeZ: 29.6 },
      { x: -82,  topY: stElmoTerrainHeight(-82, coastalApronTopZ(-82)) - 0.055,  topZ: coastalApronTopZ(-82),  toeY: -5.76, toeZ: 31.1 },
      { x: -54,  topY: stElmoTerrainHeight(-54, coastalApronTopZ(-54)) - 0.055,  topZ: coastalApronTopZ(-54),  toeY: -5.70, toeZ: 29.8 },
      { x: -27,  topY: stElmoTerrainHeight(-27, coastalApronTopZ(-27)) - 0.055,  topZ: coastalApronTopZ(-27),  toeY: -5.79, toeZ: 31.8 },
      { x: 0,    topY: stElmoTerrainHeight(0, coastalApronTopZ(0)) - 0.055,      topZ: coastalApronTopZ(0),    toeY: -5.74, toeZ: 30.7 },
      { x: 27,   topY: stElmoTerrainHeight(27, coastalApronTopZ(27)) - 0.055,     topZ: coastalApronTopZ(27),   toeY: -5.80, toeZ: 31.9 },
      { x: 54,   topY: stElmoTerrainHeight(54, coastalApronTopZ(54)) - 0.055,     topZ: coastalApronTopZ(54),   toeY: -5.71, toeZ: 30.0 },
      { x: 82,   topY: stElmoTerrainHeight(82, coastalApronTopZ(82)) - 0.055,     topZ: coastalApronTopZ(82),   toeY: -5.77, toeZ: 31.4 },
      { x: 110,  topY: stElmoTerrainHeight(110, coastalApronTopZ(110)) - 0.055,    topZ: coastalApronTopZ(110),  toeY: -5.70, toeZ: 29.5 },
    ];

    function sectionAtX(x: number) {
      if (x <= sections[0].x) return sections[0];
      if (x >= sections[sections.length - 1].x) return sections[sections.length - 1];
      for (let i = 0; i < sections.length - 1; i += 1) {
        const a = sections[i];
        const b = sections[i + 1];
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
      return sections[4];
    }

    const numCols = 112;
    const numRows = 30;
    const inlandOverlap = 3.5;
    const totalRows = numRows + 3;
    const positions: number[] = [];
    const indices: number[] = [];

    for (let r = 0; r < totalRows; r += 1) {
      for (let c = 0; c <= numCols; c += 1) {
        const u = c / numCols;
        const x = -110 + u * 220;
        const s = sectionAtX(x);

        if (r === 0) {
          // Bury the apron underneath the primary terrain. This overlap is
          // deliberate: it removes any possibility of a visible ocean void
          // where the two independently generated surfaces meet.
          const overlapZ = s.topZ - inlandOverlap;
          const overlapY = stElmoTerrainHeight(x, overlapZ) - 0.08;
          positions.push(x, overlapY, overlapZ);
          continue;
        }

        if (r === 1) {
          // Exact shared edge with the primary terrain.
          const joinZ = s.topZ;
          const joinY = stElmoTerrainHeight(x, joinZ) - 0.055;
          positions.push(x, joinY, joinZ);
          continue;
        }

        if (r === totalRows - 1) {
          // Extend beneath the ocean so there is no visible underside.
          positions.push(x, -6.65, s.toeZ + 1.15);
          continue;
        }

        // Nonlinear profile: gentle inland shoulder, broader middle apron,
        // then a slightly steeper final descent into the surf zone.
        const t = (r - 2) / (numRows - 1);
        const eased = THREE.MathUtils.smoothstep(t, 0, 1);
        const s2 = sectionAtX(x);
        let y = THREE.MathUtils.lerp(s2.topY, s2.toeY, eased);
        let z = THREE.MathUtils.lerp(s2.topZ, s2.toeZ, eased);

        // Broad geological shelves, deliberately low amplitude. These break
        // the apron into believable rock masses without recreating a cliff.
        const shelfA = Math.sin(t * Math.PI * 3.0 + x * 0.031) * 0.20;
        const shelfB = Math.sin(t * Math.PI * 6.0 + x * 0.071 + 1.4) * 0.08;
        const lateral =
          Math.sin(x * 0.050 + t * 2.2) * 0.42 +
          Math.cos(x * 0.093 - t * 3.1) * 0.22;

        const broadRock =
          0.24 * Math.sin(x * 0.046 + 0.8) * Math.sin(t * Math.PI) +
          0.13 * Math.cos(x * 0.081 - 0.5) * Math.sin(t * Math.PI * 0.8);

        y += shelfA + shelfB + broadRock;
        z += lateral * Math.sin(t * Math.PI) +
          0.55 * Math.sin(t * Math.PI * 2.0 + x * 0.038) * Math.sin(t * Math.PI);

        // Keep the upper edge tied into the ground and the lower edge tucked
        // safely below the water surface.
        const edgeFade = Math.sin(t * Math.PI);
        y += edgeFade * (0.10 * Math.sin(x * 0.16 + t * 4.0));

        positions.push(x, y, z);
      }
    }

    for (let r = 0; r < totalRows - 1; r += 1) {
      for (let c = 0; c < numCols; c += 1) {
        const p00 = r * (numCols + 1) + c;
        const p10 = p00 + 1;
        const p01 = (r + 1) * (numCols + 1) + c;
        const p11 = p01 + 1;
        indices.push(p00, p01, p11);
        indices.push(p00, p11, p10);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }, []);


  const forestFloorPatches = useMemo(() => [
    [-52, -20, 22, 18, 0.15], [52, -28, 26, 20, -0.12],
    [-60, 8, 28, 18, 0.08], [60, 5, 30, 20, -0.06],
    [-34, -70, 30, 24, 0.10], [38, -82, 34, 25, -0.08],
  ] as [number, number, number, number, number][], []);

  const groundsLandmarks = {
    observation: [-104, -78],
    shed: [30, -31],
    landing: [86, 10],
    clearing: [-52, -103],
    cemetery: [72, -104],
    ruins: [-128, -91],
    cave: [118, 27],
  } as const;

  {/* ================================================================== */}
  {/* SECONDARY GROUNDS DISCOVERIES                                      */}
  {/* These are environmental story locations. They are deliberately   */}
  {/* sparse and have no gameplay collision of their own.               */}
  {/* ================================================================== */}



  const observationPointMeshes = useMemo(() => {
    const mat4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const sca = new THREE.Vector3(1, 1, 1);
    const rot = new THREE.Quaternion();
    const euler = new THREE.Euler(0, 0, 0);

    const woodGeoms: THREE.BufferGeometry[] = [];
    const addWoodBox = (w: number, h: number, d: number, px: number, py: number, pz: number, rx = 0, ry = 0, rz = 0) => {
      const g = new THREE.BoxGeometry(w, h, d);
      pos.set(px, py, pz);
      euler.set(rx, ry, rz);
      rot.setFromEuler(euler);
      mat4.compose(pos, rot, sca);
      g.applyMatrix4(mat4);
      woodGeoms.push(g);
    };

    addWoodBox(7.0, 0.34, 4.2, 0, 0.55, 0, 0, 0.08, 0);
    [-2.5, 2.5].forEach((x) => addWoodBox(0.22, 1.1, 0.22, x, 0.05, -1.2));
    [-2.5, 2.5].forEach((x) => addWoodBox(0.18, 1.5, 0.18, x, 1.0, 1.35));
    addWoodBox(5.2, 0.14, 0.14, 0, 1.35, 1.35);
    addWoodBox(0.55, 0.8, 0.45, -1.7, 0.72, 0.1, 0.04, -0.25, 0);
    [-2.45, -1.15, 0.15, 1.45].forEach((x, i) => addWoodBox(0.12, 0.9, 0.12, x, 1.02, 1.48, 0, 0, i === 3 ? -0.22 : 0));
    addWoodBox(3.0, 0.14, 0.18, -0.35, 0.83, 1.48, 0, 0, -0.04);
    addWoodBox(3.0, 0.11, 0.11, -0.35, 1.38, 1.48, 0, 0, -0.04);
    addWoodBox(0.8, 0.55, 0.65, 2.0, 0.72, -0.15, 0.02, -0.18, 0.03);

    const mergedWood = mergeGeometries(woodGeoms, false);
    woodGeoms.forEach((geometry) => geometry.dispose());

    const metalGeoms: THREE.BufferGeometry[] = [];
    const g1 = new THREE.CylinderGeometry(0.16, 0.22, 1.65, 8);
    pos.set(0.65, 1.05, -0.2);
    euler.set(0.05, 0.2, -0.08);
    rot.setFromEuler(euler);
    mat4.compose(pos, rot, sca);
    g1.applyMatrix4(mat4);
    metalGeoms.push(g1);

    const g2 = new THREE.CylinderGeometry(0.07, 0.07, 0.8, 7);
    const groupM = new THREE.Matrix4().compose(
      new THREE.Vector3(0.65, 1.05, -0.2),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0.05, 0.2, -0.08)),
      new THREE.Vector3(1, 1, 1),
    );
    const childM = new THREE.Matrix4().compose(
      new THREE.Vector3(0, -0.55, 0),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2)),
      new THREE.Vector3(1, 1, 1),
    );
    g2.applyMatrix4(groupM.multiply(childM));
    metalGeoms.push(g2);

    const mergedMetal = mergeGeometries(metalGeoms, false);
    metalGeoms.forEach((geometry) => geometry.dispose());

    const woodMesh = new THREE.Mesh(mergedWood, materials.weatheredWood);
    woodMesh.name = "st-elmo-observation-point-wood";
    woodMesh.receiveShadow = true;
    woodMesh.castShadow = false;

    const metalMesh = new THREE.Mesh(mergedMetal, materials.oldMetal);
    metalMesh.name = "st-elmo-observation-point-metal";
    metalMesh.receiveShadow = true;
    metalMesh.castShadow = false;

    return [woodMesh, metalMesh];
  }, [materials.weatheredWood, materials.oldMetal]);

  const boatLandingMeshes = useMemo(() => {
    const mat4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const sca = new THREE.Vector3(1, 1, 1);
    const rot = new THREE.Quaternion();
    const euler = new THREE.Euler(0, 0, 0);

    const woodGeoms: THREE.BufferGeometry[] = [];
    [-2.2, -0.75, 0.75, 2.2].forEach((x) => {
      const g = new THREE.BoxGeometry(1.25, 0.16, 3.8);
      pos.set(x, -0.02, 0);
      euler.set(0.02, 0, 0);
      rot.setFromEuler(euler);
      mat4.compose(pos, rot, sca);
      g.applyMatrix4(mat4);
      woodGeoms.push(g);
    });
    const gBox = new THREE.BoxGeometry(1.0, 0.55, 0.75);
    pos.set(1.7, 0.34, -0.8);
    euler.set(0.02, -0.35, 0.08);
    rot.setFromEuler(euler);
    mat4.compose(pos, rot, sca);
    gBox.applyMatrix4(mat4);
    woodGeoms.push(gBox);

    const mergedWood = mergeGeometries(woodGeoms, false);

    const metalGeoms: THREE.BufferGeometry[] = [];
    const cyl1 = new THREE.CylinderGeometry(0.1, 0.1, 3.0, 8);
    pos.set(0, 0.45, 1.65);
    euler.set(0, 0, 0);
    rot.setFromEuler(euler);
    mat4.compose(pos, rot, sca);
    cyl1.applyMatrix4(mat4);
    metalGeoms.push(cyl1);

    const cyl2 = new THREE.CylinderGeometry(0.08, 0.08, 2.2, 8);
    pos.set(0, 0.12, 1.15);
    euler.set(0, 0, Math.PI / 2);
    rot.setFromEuler(euler);
    mat4.compose(pos, rot, sca);
    cyl2.applyMatrix4(mat4);
    metalGeoms.push(cyl2);

    const cyl3 = new THREE.CylinderGeometry(0.08, 0.08, 2.7, 8);
    pos.set(-1.6, 0.45, -1.1);
    euler.set(0, 0.1, Math.PI / 2);
    rot.setFromEuler(euler);
    mat4.compose(pos, rot, sca);
    cyl3.applyMatrix4(mat4);
    metalGeoms.push(cyl3);

    const mergedMetal = mergeGeometries(metalGeoms, false);

    const woodMesh = new THREE.Mesh(mergedWood, materials.weatheredWood);
    woodMesh.name = "st-elmo-boat-landing-wood";
    woodMesh.receiveShadow = true;
    woodMesh.castShadow = false;

    const metalMesh = new THREE.Mesh(mergedMetal, materials.oldMetal);
    metalMesh.name = "st-elmo-boat-landing-metal";
    metalMesh.receiveShadow = true;
    metalMesh.castShadow = false;

    return [woodMesh, metalMesh];
  }, [materials.weatheredWood, materials.oldMetal]);

  const clearingStonesMesh = useMemo(() => {
    const geom = new THREE.DodecahedronGeometry(1, 0);
    const inst = new THREE.InstancedMesh(geom, materials.rockDark, 7);
    inst.name = "st-elmo-clearing-stones";
    inst.receiveShadow = true;
    inst.castShadow = false;
    const mat4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const sca = new THREE.Vector3(0.45, 0.28, 0.38);
    const rot = new THREE.Quaternion();

    for (let i = 0; i < 7; i++) {
      const a = (i * Math.PI * 2) / 7;
      pos.set(Math.cos(a) * 1.35, 0.18, Math.sin(a) * 1.35);
      mat4.compose(pos, rot, sca);
      inst.setMatrixAt(i, mat4);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    inst.computeBoundingSphere();
    return inst;
  }, [materials.rockDark]);

  const oldRuinsMesh = useMemo(() => {
    const stoneData = [
      [-2.0, 0.55, 0, 3.8, 0.8, 0.65],
      [1.6, 0.45, -1.1, 2.8, 0.65, 0.55],
      [0.0, 0.38, 1.3, 3.0, 0.6, 0.55],
    ];
    const stoneGeoms: THREE.BufferGeometry[] = [];
    const mat4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const sca = new THREE.Vector3();
    const rot = new THREE.Quaternion();
    const euler = new THREE.Euler(0, 0, 0);

    stoneData.forEach(([x, h, z, sx, sy, sz], i) => {
      const g = new THREE.DodecahedronGeometry(1.25, 1);
      pos.set(x, h, z);
      euler.set(0.02 * i, 0.12 * i, -0.05 * i);
      rot.setFromEuler(euler);
      sca.set(sx, sy, sz);
      mat4.compose(pos, rot, sca);
      g.applyMatrix4(mat4);
      stoneGeoms.push(g);
    });
    const mergedStone = mergeGeometries(stoneGeoms, false);
    stoneGeoms.forEach((geometry) => geometry.dispose());
    const stoneMesh = new THREE.Mesh(mergedStone, materials.ruinStone);
    stoneMesh.name = "st-elmo-ruins-stones";
    stoneMesh.receiveShadow = true;
    stoneMesh.castShadow = false;
    return stoneMesh;
  }, [materials.ruinStone]);

  const discoveryTracesMeshes = useMemo(() => {
    const coords = [
      [-103, -74], [-99, -70], [26, -29], [34, -34], [83, 7],
      [-49, -100], [-126, -88], [116, 24],
    ];
    const boxGeom = new THREE.BoxGeometry(1, 1, 1);
    const rockGeom = new THREE.DodecahedronGeometry(1, 0);

    const boxInst = new THREE.InstancedMesh(boxGeom, materials.weatheredWood, coords.length);
    boxInst.name = "st-elmo-traces-boxes";
    boxInst.receiveShadow = true;
    boxInst.castShadow = false;

    const rockInst = new THREE.InstancedMesh(rockGeom, materials.rockDark, coords.length);
    rockInst.name = "st-elmo-traces-rocks";
    rockInst.receiveShadow = true;
    rockInst.castShadow = false;

    const mat4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const sca = new THREE.Vector3();
    const rot = new THREE.Quaternion();
    const euler = new THREE.Euler(0, 0, 0);

    coords.forEach(([x, z], i) => {
      const y = stElmoTerrainHeight(x, z);

      pos.set(x, y + 0.18, z);
      euler.set(0.1, i * 0.6, 0.05);
      rot.setFromEuler(euler);
      sca.set(0.55 + (i % 3) * 0.18, 0.22, 0.38);
      mat4.compose(pos, rot, sca);
      boxInst.setMatrixAt(i, mat4);

      pos.set(x + 0.32, y + 0.10, z + 0.18);
      euler.set(0, 0, 0);
      rot.setFromEuler(euler);
      sca.set(0.24, 0.16, 0.18);
      mat4.compose(pos, rot, sca);
      rockInst.setMatrixAt(i, mat4);
    });

    boxInst.instanceMatrix.needsUpdate = true;
    boxInst.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    boxInst.computeBoundingSphere();
    rockInst.instanceMatrix.needsUpdate = true;
    rockInst.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    rockInst.computeBoundingSphere();

    return [boxInst, rockInst];
  }, [materials.weatheredWood, materials.rockDark]);

  const discoverySignalsMeshes = useMemo(() => {
    const m1 = new THREE.CylinderGeometry(0.09, 0.12, 1.5, 8);
    m1.applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0.75, 0));
    const m2 = new THREE.CylinderGeometry(0.24, 0.20, 0.42, 10);
    m2.applyMatrix4(new THREE.Matrix4().makeTranslation(0, 1.48, 0));
    const mergedMetal = mergeGeometries([m1, m2], false);
    m1.dispose();
    m2.dispose();
    const metalMesh = new THREE.Mesh(mergedMetal, materials.oldMetal);
    metalMesh.name = "st-elmo-signals-metal";
    metalMesh.receiveShadow = true;
    metalMesh.castShadow = false;

    const w1 = new THREE.BoxGeometry(0.16, 1.7, 0.16);
    w1.applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0.85, 0));
    const w2 = new THREE.BoxGeometry(1.2, 0.18, 0.08);
    const rotM = new THREE.Matrix4().makeRotationZ(-0.12);
    const transM = new THREE.Matrix4().makeTranslation(0.42, 1.15, 0);
    w2.applyMatrix4(transM.multiply(rotM));
    const mergedWood = mergeGeometries([w1, w2], false);
    w1.dispose();
    w2.dispose();
    const woodMesh = new THREE.Mesh(mergedWood, materials.weatheredWood);
    woodMesh.name = "st-elmo-signals-wood";
    woodMesh.receiveShadow = true;
    woodMesh.castShadow = false;

    return { metalMesh, woodMesh };
  }, [materials.oldMetal, materials.weatheredWood]);

  const coastalStonesMesh = useMemo(() => {
    const geom = new THREE.DodecahedronGeometry(1, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: "#4a4842",
      roughness: 0.97,
      flatShading: true,
    });
    const inst = new THREE.InstancedMesh(geom, mat, 8);
    inst.name = "st-elmo-coastal-stones-instanced";
    inst.receiveShadow = true;
    inst.castShadow = false;
    const stones = [
      [-78, 7, 0.75, 0.48, 0.55],
      [-51, -5, 0.55, 0.34, 0.7],
      [-33, 8, 0.45, 0.3, 0.5],
      [31, 9, 0.62, 0.38, 0.75],
      [53, -2, 0.8, 0.5, 0.6],
      [76, 8, 0.48, 0.32, 0.45],
      [-104, -31, 0.7, 0.42, 0.8],
      [108, -26, 0.62, 0.38, 0.55],
    ];
    const mat4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const sca = new THREE.Vector3();
    const rot = new THREE.Quaternion();
    const euler = new THREE.Euler(0, 0, 0);

    stones.forEach(([x, z, sx, sy, sz], i) => {
      pos.set(x, stElmoTerrainHeight(x, z) + sy * 0.45 + ROCK_SINK, z);
      euler.set(0, (i * 1.17) % Math.PI, 0);
      rot.setFromEuler(euler);
      sca.set(sx, sy, sz);
      mat4.compose(pos, rot, sca);
      inst.setMatrixAt(i, mat4);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    inst.computeBoundingSphere();
    return inst;
  }, []);

  const fallenTimberMesh = useMemo(() => {
    const logs = [
      [-112, -56, 4.6, 0.28, -0.42],
      [102, -62, 3.8, 0.25, 0.3],
      [-74, -76, 3.2, 0.22, 0.72],
      [76, -82, 4.2, 0.24, -0.55],
    ];
    const geoms: THREE.BufferGeometry[] = [];
    const mat4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const rot = new THREE.Quaternion();
    const sca = new THREE.Vector3(1, 1, 1);
    const euler = new THREE.Euler(0, 0, 0);

    logs.forEach(([x, z, length, radius, yaw]) => {
      const g = new THREE.CylinderGeometry(radius, radius * 1.12, length, 7);
      const y = stElmoTerrainHeight(x, z) + 0.28;
      pos.set(x, y, z);
      euler.set(0, yaw, Math.PI / 2);
      rot.setFromEuler(euler);
      mat4.compose(pos, rot, sca);
      g.applyMatrix4(mat4);
      geoms.push(g);
    });

    const merged = mergeGeometries(geoms, false);
    geoms.forEach((geometry) => geometry.dispose());
    const mat = new THREE.MeshStandardMaterial({
      color: "#3e3026",
      roughness: 0.98,
    });
    const mesh = new THREE.Mesh(merged, mat);
    mesh.name = "st-elmo-fallen-timber-merged";
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    return mesh;
  }, []);

  const combinedForestFloorPatchGeometry = useMemo(() => {
    const patches = [
      [-174, -40, 42, 120, 0.10],
      [174, -42, 42, 118, -0.08],
      [-166, -126, 68, 34, 0.04],
      [166, -126, 68, 34, -0.06],
      ...forestFloorPatches,
    ];
    const geoms: THREE.BufferGeometry[] = [];
    patches.forEach(([x, z, sx, sz, rot], i) => {
      const yOffset = i < 4 ? -0.005 : -0.004;
      const g = buildConformingPatchGeometry(x, z, sx, sz, rot, 10, 8, yOffset);
      geoms.push(g);
    });
    return mergeGeometries(geoms, false);
  }, [forestFloorPatches]);

  const serviceTraceMeshes = useMemo(() => {
    const g1 = new THREE.BoxGeometry(0.22, 0.035, 3.8);
    g1.applyMatrix4(new THREE.Matrix4().makeRotationY(0.05).premultiply(new THREE.Matrix4().makeTranslation(-0.78, 0.018, 0)));

    const g2 = new THREE.BoxGeometry(0.22, 0.035, 3.8);
    g2.applyMatrix4(new THREE.Matrix4().makeRotationY(0.05).premultiply(new THREE.Matrix4().makeTranslation(0.78, 0.018, 0)));

    const mergedRuts = mergeGeometries([g1, g2], false);
    g1.dispose();
    g2.dispose();
    const rutMat = new THREE.MeshStandardMaterial({ color: "#3b3932", roughness: 1 });
    const rutMesh = new THREE.Mesh(mergedRuts, rutMat);
    rutMesh.name = "st-elmo-service-trace-ruts";
    rutMesh.receiveShadow = true;

    const w1 = new THREE.BoxGeometry(2.0, 0.16, 0.32);
    const euler1 = new THREE.Euler(0.05, 0.28, -0.14);
    const matW1 = new THREE.Matrix4().compose(new THREE.Vector3(2.15, 0.18, -0.8), new THREE.Quaternion().setFromEuler(euler1), new THREE.Vector3(1, 1, 1));
    w1.applyMatrix4(matW1);

    const w2 = new THREE.CylinderGeometry(0.10, 0.13, 1.55, 8);
    const euler2 = new THREE.Euler(0.08, -0.35, 0.22);
    const matW2 = new THREE.Matrix4().compose(new THREE.Vector3(2.82, 0.22, -1.05), new THREE.Quaternion().setFromEuler(euler2), new THREE.Vector3(1, 1, 1));
    w2.applyMatrix4(matW2);

    const mergedWood = mergeGeometries([w1, w2], false);
    const woodMesh = new THREE.Mesh(mergedWood, materials.weatheredWood);
    woodMesh.name = "st-elmo-service-trace-wood";
    woodMesh.receiveShadow = true;

    return [rutMesh, woodMesh];
  }, [materials.weatheredWood]);

  const abandonedToolMeshes = useMemo(() => {
    const m1 = new THREE.BoxGeometry(1.15, 0.12, 0.32);
    const euler1 = new THREE.Euler(0.04, 0.12, 0.08);
    const matM1 = new THREE.Matrix4().compose(new THREE.Vector3(0, 0.08, 0), new THREE.Quaternion().setFromEuler(euler1), new THREE.Vector3(1, 1, 1));
    m1.applyMatrix4(matM1);

    const m2 = new THREE.CylinderGeometry(0.16, 0.16, 0.10, 10);
    const euler2 = new THREE.Euler(Math.PI / 2, 0.12, 0);
    const matM2 = new THREE.Matrix4().compose(new THREE.Vector3(-0.42, 0.10, 0.03), new THREE.Quaternion().setFromEuler(euler2), new THREE.Vector3(1, 1, 1));
    m2.applyMatrix4(matM2);

    const mergedMetal = mergeGeometries([m1, m2], false);
    const metalMesh = new THREE.Mesh(mergedMetal, materials.oldMetal);
    metalMesh.name = "st-elmo-tool-remnant-metal";
    metalMesh.receiveShadow = true;

    const w = new THREE.BoxGeometry(0.18, 0.45, 0.18);
    const eulerW = new THREE.Euler(0.1, 0.05, -0.1);
    const matW = new THREE.Matrix4().compose(new THREE.Vector3(0.48, 0.23, 0), new THREE.Quaternion().setFromEuler(eulerW), new THREE.Vector3(1, 1, 1));
    w.applyMatrix4(matW);
    const woodMesh = new THREE.Mesh(w, materials.weatheredWood);
    woodMesh.name = "st-elmo-tool-remnant-wood";
    woodMesh.receiveShadow = true;

    return [metalMesh, woodMesh];
  }, [materials.oldMetal, materials.weatheredWood]);

  useEffect(() => {
    return () => {
      // These resources are created by this component and are rendered through
      // <primitive>, so R3F cannot rely on declarative disposal for them.
      // Shared materials from `materials` remain cache/component-managed elsewhere.
      const ownedGeometries = new Set<THREE.BufferGeometry>();
      const ownedMaterials = new Set<THREE.Material>();

      const collect = (object: THREE.Object3D | null | undefined) => {
        if (!object) return;
        object.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (!mesh.isMesh) return;
          if (mesh.geometry) ownedGeometries.add(mesh.geometry);
          // Only collect materials that are uniquely created by these
          // procedural meshes. Shared `materials.*` are intentionally excluded.
          if (mesh.material) {
            const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            list.forEach((material) => {
              if (material === (materials.weatheredWood as THREE.Material)) return;
              if (material === (materials.oldMetal as THREE.Material)) return;
              if (material === (materials.rockDark as THREE.Material)) return;
              ownedMaterials.add(material);
            });
          }
        });
      };

      collect(clearingStonesMesh);
      collect(observationPointMeshes[0]);
      collect(observationPointMeshes[1]);
      collect(boatLandingMeshes[0]);
      collect(boatLandingMeshes[1]);
      collect(oldRuinsMesh);
      collect(discoveryTracesMeshes[0]);
      collect(discoveryTracesMeshes[1]);
      collect(discoverySignalsMeshes.metalMesh);
      collect(discoverySignalsMeshes.woodMesh);
      collect(coastalStonesMesh);
      collect(fallenTimberMesh);
      collect(serviceTraceMeshes[0]);
      collect(serviceTraceMeshes[1]);
      collect(abandonedToolMeshes[0]);
      collect(abandonedToolMeshes[1]);

      ownedMaterials.forEach((material) => material.dispose());
      ownedGeometries.forEach((geometry) => geometry.dispose());
    };
  }, [
    clearingStonesMesh,
    observationPointMeshes,
    boatLandingMeshes,
    oldRuinsMesh,
    discoveryTracesMeshes,
    discoverySignalsMeshes,
    coastalStonesMesh,
    fallenTimberMesh,
    serviceTraceMeshes,
    abandonedToolMeshes,
    materials.weatheredWood,
    materials.oldMetal,
    materials.rockDark,
  ]);

  return (
    <group name="st-elmo-clean-terrain">
      <StElmoCoordinateDebug />
      <mesh name="st-elmo-primary-ground" userData={{ stElmoTerrainSurface: true }} geometry={terrainGeometry} receiveShadow>
        <primitive object={materials.grass} attach="material" />
      </mesh>
      <StElmoJettyBushRecovery />
      <StElmoJettyBushLandwardFill />
      {/* Understory vegetation handled via instanced forest scatter */}


  <group name="st-elmo-secondary-discoveries">

    {/* 1. Hidden coastal observation point */}
    <group name="st-elmo-observation-point" position={[
      groundsLandmarks.observation[0],
      stElmoTerrainHeight(groundsLandmarks.observation[0], groundsLandmarks.observation[1]),
      groundsLandmarks.observation[1]
    ]}>
      <primitive object={observationPointMeshes[0]} />
      <primitive object={observationPointMeshes[1]} />
    </group>

    {/* 2. Small generator / maintenance shed */}
    <StElmoMaintenanceShed
      x={groundsLandmarks.shed[0]}
      z={groundsLandmarks.shed[1]}
      mossMaps={mossMaps}
    />

    {/* 3. Difficult old boat landing */}
    <group name="st-elmo-old-boat-landing" position={[
      groundsLandmarks.landing[0],
      stElmoTerrainHeight(groundsLandmarks.landing[0], groundsLandmarks.landing[1]),
      groundsLandmarks.landing[1]
    ]} rotation={[0, -0.16, 0]}>
      <primitive object={boatLandingMeshes[0]} />
      <primitive object={boatLandingMeshes[1]} />
    </group>

    {/* 4. Forest clearing with the remains of a fire */}
    <group name="st-elmo-strange-clearing" position={[
      groundsLandmarks.clearing[0],
      stElmoTerrainHeight(groundsLandmarks.clearing[0], groundsLandmarks.clearing[1]) + 0.03,
      groundsLandmarks.clearing[1]
    ]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[4.8, 18]} />
        <meshStandardMaterial color="#332d27" roughness={1} />
      </mesh>
      <primitive object={clearingStonesMesh} />
      <mesh position={[0.1, 0.22, 0.1]} rotation={[0, 0.3, Math.PI / 2]} receiveShadow>
        <cylinderGeometry args={[0.16, 0.20, 1.8, 7]} />
        <primitive object={materials.oldMetal} attach="material" />
      </mesh>
    </group>

    {/* 5. Two old graves, partly reclaimed by the forest */}
    <group name="st-elmo-old-cemetery" position={[
      groundsLandmarks.cemetery[0],
      stElmoTerrainHeight(groundsLandmarks.cemetery[0], groundsLandmarks.cemetery[1]),
      groundsLandmarks.cemetery[1]
    ]} rotation={[0, -0.18 + Math.PI / 2, 0]}>
      {[-1.25, 1.25].map((x, i) => (
        <group key={`grave-${i}`} position={[x, 0, i * 0.3]}>
          <StElmoHeadstone
            position={[0, 0, 0]}
            rotation={[0, i ? -0.10 : 0.06, i ? 0.04 : -0.03]}
          />
        </group>
      ))}
    </group>

    {/* 6. Remains of an older structure */}
    <group name="st-elmo-old-ruins" position={[
      groundsLandmarks.ruins[0],
      stElmoTerrainHeight(groundsLandmarks.ruins[0], groundsLandmarks.ruins[1]),
      groundsLandmarks.ruins[1]
    ]} rotation={[0, 0.24, 0]}>
      <primitive object={oldRuinsMesh} />
      <mesh position={[0, 0.18, 0]} rotation={[-0.02, 0.4, 0.03]} receiveShadow>
        <boxGeometry args={[2.6, 0.25, 0.8]} />
        <primitive object={materials.weatheredWood} attach="material" />
      </mesh>
    </group>

    {/* 7. Shallow sea cave / recess at the coastal rocks */}
    <group name="st-elmo-coastal-cave" position={[
      groundsLandmarks.cave[0],
      -5.85,
      groundsLandmarks.cave[1] + 1.5
    ]}>
      <mesh scale={[4.8, 3.8, 2.2]} receiveShadow>
        <dodecahedronGeometry args={[1, 1]} />
        <primitive object={materials.coastalRockDark} attach="material" />
      </mesh>
      <mesh position={[0, -0.1, -1.9]} scale={[2.6, 2.0, 0.35]}>
        <sphereGeometry args={[1, 12, 8]} />
        <meshStandardMaterial color="#121917" roughness={1} />
      </mesh>
      <mesh position={[0, -1.05, -1.45]} scale={[1.6, 0.18, 1.2]} receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <primitive object={materials.weatheredWood} attach="material" />
      </mesh>
    </group>

    {/* Small environmental traces around the discoveries. */}
    <group name="st-elmo-discovery-traces">
      <primitive object={discoveryTracesMeshes[0]} />
      <primitive object={discoveryTracesMeshes[1]} />
    </group>

  </group>


      <group name="st-elmo-discovery-signals">
        <group position={[
          groundsLandmarks.observation[0] - 2.2,
          stElmoTerrainHeight(groundsLandmarks.observation[0] - 2.2, groundsLandmarks.observation[1] + 1.8),
          groundsLandmarks.observation[1] + 1.8
        ]} rotation={[0, 0.2, 0]}>
          <primitive object={discoverySignalsMeshes.metalMesh} />
        </group>
        <group position={[-6.5, stElmoTerrainHeight(-6.5, -47), -47]} rotation={[0, -0.25, -0.08]}>
          <primitive object={discoverySignalsMeshes.woodMesh} />
        </group>
      </group>

      <StElmoDeadwood mossMaps={mossMaps} forestFloorMaterial={materials.forestFloor} />

      {/* ================================================================== */}
      {/* ENVIRONMENTAL DRESSING                                            */}
      {/* ================================================================== */}

      {/* Small weathered coastal stones. These provide scale and break up the
          large uninterrupted ground surfaces without becoming landmarks. */}
      <group name="st-elmo-coastal-stones">
        <primitive object={coastalStonesMesh} />
      </group>

      {/* Fallen timber. Very low-profile environmental dressing, never used
          as a gameplay boundary. */}
      <group name="st-elmo-fallen-timber">
        <primitive object={fallenTimberMesh} />
      </group>

      {/* Irregular forest-floor brown mud/leaves patches & procedural puddle system */}
      <StElmoPuddles />


      {/* Fern clusters. Rendered via InstancedMesh for optimal performance */}

      {/* Visual buffer beyond the playable boundary. The terrain continues
          beyond the invisible gameplay limit so no raw ground edge is visible. */}
      <mesh
        name="st-elmo-combined-forest-floor-patches"
        geometry={combinedForestFloorPatchGeometry}
        receiveShadow
      >
        <primitive object={materials.forestFloor} attach="material" />
      </mesh>

      {/* Rocky Forest Floor & Hill Geology System.
          High-performance InstancedMesh system with 415 rocks climbing the three hills,
          natural terrain burial, moss shader tiers, and 11 preserved anchor boulders. */}
      <StElmoDirectBoulderField mossMaps={mossMaps} />

      {/* Old-growth trunks and exposed root flare. The roots hug the ground and
          are decorative only, giving the forest the tangled, ancient character
          of the reference without introducing gameplay obstacles. */}



      {/* ================================================================== */}
      {/* ROCKY PACIFIC COAST — AUTHORITATIVE INSTANCED SHORELINE SYSTEM     */}
      {/* ================================================================== */}
      <StElmoRockyShoreline mossMaps={mossMaps} />
      <StElmoCoastalBoulderJetty mossMaps={mossMaps} />



      <mesh name="st-elmo-coastal-rock-apron" geometry={cliffGeometry} receiveShadow>
        <primitive object={materials.cliff} attach="material" />
      </mesh>



      {/* Physical Churning Pacific Ocean with Gerstner Waves & Shoreline Surf */}
      <StElmoPacificGerstnerOcean />

      {/* Ground-conforming organic forest floor patches and detritus */}
      <StElmoForestFloorPatches />

      {/* Pine needles, coastal pebbles, and fallen leaves ground scatter */}
      <StElmoExteriorDebrisScatter />



      {/* ================================================================== */}
      {/* ARRIVAL + TRAIL STORY BEATS                                       */}
      {/* The player enters at the remote end of the island. These small,   */}
      {/* non-interactive details establish why the trail still exists and */}
      {/* gradually make the station feel less abandoned by accident.      */}
      {/* ================================================================== */}

      {/* Beat 3: a subtle fork marker. */}
      <ProximityGate name="little-post" position={[-2.6, 0, -88]} range={25} hysteresis={10}>
        <group
          name="st-elmo-overgrown-fork"
          position={[
            -2.6,
            stElmoTerrainHeight(-2.6, -88) + evalGroundGeometryDeformation(-2.6, -88),
            -88,
          ]}
          rotation={[0.035, 0.08, -0.07]}
        >
          <StElmoLittlePost />
        </group>
      </ProximityGate>

      {/* Beat 4: two small field specimens */}
      <ProximityGate name="gear-specimens" position={[1.8, 0, -66]} range={25} hysteresis={10}>
        <group name="st-elmo-recent-disturbance" position={[1.8, stElmoTerrainHeight(1.8, -66), -66]}>
          <group
            name="st-elmo-gear-field-specimen"
            position={[0, 0.01, 0]}
            userData={{
              stElmoEvidence: true,
              stElmoEvidenceId: "E-04B",
              stElmoEvidenceType: "field_specimen",
              stElmoCollectible: true,
            }}
          >
            <group name="st-elmo-clean-gear" position={[-0.14, 0, 0]}>
              <StElmoSimpleGearFieldSpecimen />
            </group>
            <group name="st-elmo-rust-gear" position={[0.14, 0, 0]}>
              <StElmoGearRustFieldSpecimen />
            </group>
          </group>
        </group>
      </ProximityGate>

      {/* Beat 2: the real wooden maintenance cart restored to the trail. */}
      <ProximityGate name="maintenance-cart" position={[-3.4, 0, -105]} range={30} hysteresis={12}>
        <group
          name="st-elmo-maintenance-cart"
          position={[-3.4, stElmoTerrainHeight(-3.4, -105), -105]}
          rotation={[0, 0.22, 0]}
        >
          <StElmoMaintenanceCart />
        </group>
      </ProximityGate>

      {/* Beat 5: the trail begins to show a history of practical use. A pair of
          old handcart ruts, a broken drainage board, and a fallen marker make
          the route feel maintained for decades rather than freshly authored. */}
      <group name="st-elmo-old-service-trace" position={[0, stElmoTerrainHeight(0, -52), -52]}>
        <primitive object={serviceTraceMeshes[0]} />
        <primitive object={serviceTraceMeshes[1]} />
      </group>

      {/* Beat 6: a tiny, non-interactive remnant of a keeper's working life.
          It is intentionally easy to miss from the main trail. */}
      <group name="st-elmo-abandoned-tool-remnant" position={[-4.0, stElmoTerrainHeight(-4.0, -39) + 0.06, -39]} rotation={[0.04, -0.42, 0.02]}>
        <primitive object={abandonedToolMeshes[0]} />
        <primitive object={abandonedToolMeshes[1]} />
      </group>


    </group>
  );
}



