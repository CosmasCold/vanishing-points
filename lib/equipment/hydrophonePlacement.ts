/**
 * Grounded placement and water-deployment solvers for portable field equipment.
 *
 * Reads only the existing TraversalEnvironmentAdapter (`ground`, `blocked`,
 * `water`) and scene geometry raycasts so equipment never floats, clips into
 * walls, sits underwater, or deploys a sensor into dry ground / below the bed.
 */

import * as THREE from "three";
import { getTraversalManager } from "@/lib/framework/TraversalManager";
import type { TraversalEnvironmentAdapter } from "@/lib/framework/traversal/TraversalEnvironmentAdapter";

export interface SurfacePlacementCandidate {
  valid: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  surfaceLabel: string;
  reason: string;
}

export interface WaterDeploymentCandidate {
  valid: boolean;
  x: number;
  y: number;
  z: number;
  waterSurfaceY: number;
  bedY: number;
  depthM: number;
  cableLengthM: number;
  waypoints: [number, number, number][];
  reason: string;
}

const _camPos = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _horizDir = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _hits: THREE.Intersection[] = [];
const _worldNormal = new THREE.Vector3();
const _normalMat = new THREE.Matrix3();

function isIgnoredRaycastObject(object: THREE.Object3D): boolean {
  let cursor: THREE.Object3D | null = object;
  while (cursor) {
    const n = cursor.name || "";
    if (
      n.startsWith("vp-equipment-") ||
      n === "player-character-body" ||
      n.startsWith("investigator-flashlight-") ||
      n.startsWith("rain-") ||
      n.includes("Droplet") ||
      n.includes("volumetric") ||
      n.includes("Tyndall")
    ) {
      return true;
    }
    if (cursor.userData?.vpEquipmentIgnoreRaycast) return true;
    cursor = cursor.parent;
  }
  return false;
}

function activeAdapter(worldId: string | null): TraversalEnvironmentAdapter | null {
  if (!worldId) return null;
  return getTraversalManager().getEnvironment(worldId);
}

function sampleSupportHeight(
  x: number,
  z: number,
  fallbackY: number,
  adapter: TraversalEnvironmentAdapter | null,
): number {
  if (!adapter) return fallbackY;
  const g = adapter.ground(x, z);
  return Number.isFinite(g) ? g : fallbackY;
}

function waterDepthAt(
  x: number,
  z: number,
  adapter: TraversalEnvironmentAdapter | null,
): { hasWater: boolean; surfaceY: number; depthM: number; bedY: number } {
  const water = adapter?.water;
  if (!water) return { hasWater: false, surfaceY: 0, depthM: 0, bedY: 0 };
  const depthM = Math.max(0, water.depthAt(x, z));
  const bedY = water.bedAt ? water.bedAt(x, z) : water.surfaceY - depthM;
  return { hasWater: depthM > 0.01, surfaceY: water.surfaceY, depthM, bedY };
}

/**
 * Resolve a valid dry, level placement pose ahead of the investigator.
 */
export function evaluateSurfacePlacement(
  camera: THREE.Camera,
  scene: THREE.Scene,
  worldId: string | null,
  playerFeetY: number,
): SurfacePlacementCandidate {
  const adapter = activeAdapter(worldId);
  camera.getWorldPosition(_camPos);
  camera.getWorldDirection(_camDir);

  _horizDir.set(_camDir.x, 0, _camDir.z);
  if (_horizDir.lengthSq() < 1e-5) {
    _horizDir.set(0, 0, -1);
  } else {
    _horizDir.normalize();
  }
  const facingYaw = Math.atan2(_horizDir.x, _horizDir.z) + Math.PI;

  // Try direct scene raycast first (tabletops, masonry steps, decks, terrain).
  _raycaster.set(_camPos, _camDir);
  _raycaster.near = 0.35;
  _raycaster.far = 3.2;
  _hits.length = 0;
  _raycaster.intersectObjects(scene.children, true, _hits);

  let targetX = _camPos.x + _horizDir.x * 1.15;
  let targetY = sampleSupportHeight(targetX, _camPos.z + _horizDir.z * 1.15, playerFeetY, adapter);
  let targetZ = _camPos.z + _horizDir.z * 1.15;
  let surfaceLabel = "Ground surface";
  let slopeValid = true;
  let usedRaycast = false;

  for (const hit of _hits) {
    const mesh = hit.object as THREE.Mesh;
    if (!mesh.isMesh || !mesh.visible || isIgnoredRaycastObject(mesh)) continue;
    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (mat && mat.transparent && mat.opacity < 0.5) continue;
    if (hit.distance < 0.45 || hit.distance > 2.85) continue;

    if (hit.face) {
      _normalMat.getNormalMatrix(mesh.matrixWorld);
      _worldNormal.copy(hit.face.normal).applyMatrix3(_normalMat).normalize();
      if (_worldNormal.y < 0.86) {
        if (hit.distance < 2.2) {
          slopeValid = false;
        }
        continue;
      }
    }

    targetX = hit.point.x;
    targetY = hit.point.y;
    targetZ = hit.point.z;
    usedRaycast = true;
    surfaceLabel = hit.point.y > playerFeetY + 0.35 ? "Elevated surface" : "Ground surface";
    break;
  }

  // Fallback to ground height 1.15m ahead if raycast aimed toward horizon.
  if (!usedRaycast) {
    const groundY = sampleSupportHeight(targetX, targetZ, playerFeetY, adapter);
    // Guard against steep drop/wall immediately ahead
    if (Math.abs(groundY - playerFeetY) > 0.75) {
      return {
        valid: false,
        x: targetX,
        y: groundY,
        z: targetZ,
        yaw: facingYaw,
        surfaceLabel: "Uneven terrain",
        reason: "Aim at a level surface within reach",
      };
    }
    targetY = groundY;
  }

  if (!slopeValid && !usedRaycast) {
    return {
      valid: false,
      x: targetX,
      y: targetY,
      z: targetZ,
      yaw: facingYaw,
      surfaceLabel: "Steep slope",
      reason: "Surface is too steep for the field kit",
    };
  }

  // Bounds check
  if (adapter) {
    const b = adapter.bounds;
    if (targetX < b.minX + 0.3 || targetX > b.maxX - 0.3 || targetZ < b.minZ + 0.3 || targetZ > b.maxZ - 0.3) {
      return {
        valid: false,
        x: targetX,
        y: targetY,
        z: targetZ,
        yaw: facingYaw,
        surfaceLabel: "Boundary",
        reason: "Outside survey boundary",
      };
    }
  }

  // Check dry surface requirement (do not place recorder/headphones underwater)
  const w = waterDepthAt(targetX, targetZ, adapter);
  if (w.hasWater && targetY <= w.surfaceY + 0.03) {
    return {
      valid: false,
      x: targetX,
      y: targetY,
      z: targetZ,
      yaw: facingYaw,
      surfaceLabel: "Waterline",
      reason: "Place the recorder and reel on dry ground above the waterline",
    };
  }

  // Check blocker/wall clearance at footprint radius (0.28m)
  if (adapter?.blocked) {
    const blockedCenter = adapter.blocked(targetX, targetZ, targetY);
    const blockedRing =
      adapter.blocked(targetX + 0.28, targetZ, targetY) ||
      adapter.blocked(targetX - 0.28, targetZ, targetY) ||
      adapter.blocked(targetX, targetZ + 0.28, targetY) ||
      adapter.blocked(targetX, targetZ - 0.28, targetY);
    if (blockedCenter || blockedRing) {
      return {
        valid: false,
        x: targetX,
        y: targetY,
        z: targetZ,
        yaw: facingYaw,
        surfaceLabel: "Obstructed",
        reason: "Not enough clearance from nearby geometry",
      };
    }
  }

  // Check local flatness when using analytic terrain so kit never floats over cliff edges
  if (adapter && !usedRaycast) {
    const samples = [
      adapter.ground(targetX + 0.26, targetZ),
      adapter.ground(targetX - 0.26, targetZ),
      adapter.ground(targetX, targetZ + 0.26),
      adapter.ground(targetX, targetZ - 0.26),
    ];
    const maxDiff = Math.max(...samples.map((h) => Math.abs(h - targetY)));
    if (maxDiff > 0.16) {
      return {
        valid: false,
        x: targetX,
        y: targetY,
        z: targetZ,
        yaw: facingYaw,
        surfaceLabel: "Uneven ledge",
        reason: "Ground is too uneven to seat the kit safely",
      };
    }
  }

  return {
    valid: true,
    x: targetX,
    y: targetY,
    z: targetZ,
    yaw: facingYaw,
    surfaceLabel,
    reason: "Ready to place hydrophone field kit",
  };
}

/**
 * Evaluate a target underwater deployment point within cable reach of the placed reel.
 */
export function evaluateWaterDeployment(
  camera: THREE.Camera,
  worldId: string | null,
  stationPos: { x: number; y: number; z: number; yaw: number },
  maxReachM = 12.0,
  minWaterDepthM = 0.25,
): WaterDeploymentCandidate {
  const adapter = activeAdapter(worldId);
  if (!adapter?.water) {
    return {
      valid: false,
      x: stationPos.x,
      y: stationPos.y,
      z: stationPos.z,
      waterSurfaceY: 0,
      bedY: 0,
      depthM: 0,
      cableLengthM: 0,
      waypoints: [],
      reason: "This environment has no deployable water volume",
    };
  }

  camera.getWorldPosition(_camPos);
  camera.getWorldDirection(_camDir);

  const water = adapter.water;
  let chosen: { x: number; z: number; depth: number; bed: number } | null = null;

  // 1. Intersect camera ray with still water plane (if looking down toward water)
  if (_camDir.y < -0.04) {
    const tPlane = (water.surfaceY - _camPos.y) / _camDir.y;
    if (tPlane > 0.4 && tPlane < maxReachM + 3.0) {
      const hx = _camPos.x + _camDir.x * tPlane;
      const hz = _camPos.z + _camDir.z * tPlane;
      const distFromStation = Math.hypot(hx - stationPos.x, hz - stationPos.z);
      const d = water.depthAt(hx, hz);
      if (distFromStation >= 0.45 && distFromStation <= maxReachM && d >= minWaterDepthM) {
        chosen = {
          x: hx,
          z: hz,
          depth: d,
          bed: water.bedAt ? water.bedAt(hx, hz) : water.surfaceY - d,
        };
      }
    }
  }

  // 2. Fallback sweep in camera horizontal direction from the placed station
  if (!chosen) {
    _horizDir.set(_camDir.x, 0, _camDir.z);
    if (_horizDir.lengthSq() < 1e-5) {
      _horizDir.set(-Math.sin(stationPos.yaw), 0, -Math.cos(stationPos.yaw));
    } else {
      _horizDir.normalize();
    }
    const angles = [0, 0.25, -0.25, 0.5, -0.5, 0.85, -0.85];
    for (let dist = 1.0; dist <= maxReachM && !chosen; dist += 0.65) {
      for (const a of angles) {
        const cosA = Math.cos(a);
        const sinA = Math.sin(a);
        const dx = _horizDir.x * cosA - _horizDir.z * sinA;
        const dz = _horizDir.x * sinA + _horizDir.z * cosA;
        const px = stationPos.x + dx * dist;
        const pz = stationPos.z + dz * dist;
        const d = water.depthAt(px, pz);
        if (d >= minWaterDepthM) {
          chosen = {
            x: px,
            z: pz,
            depth: d,
            bed: water.bedAt ? water.bedAt(px, pz) : water.surfaceY - d,
          };
          break;
        }
      }
    }
  }

  if (!chosen) {
    return {
      valid: false,
      x: stationPos.x,
      y: stationPos.y,
      z: stationPos.z,
      waterSurfaceY: water.surfaceY,
      bedY: stationPos.y,
      depthM: 0,
      cableLengthM: 0,
      waypoints: [],
      reason: `No water ≥ ${minWaterDepthM.toFixed(2)} m deep within ${maxReachM.toFixed(0)} m cable reach`,
    };
  }

  // Submerge sensor cleanly: at least 0.16m below water surface and >= 0.14m above bed
  const targetSubmerge = Math.min(Math.max(0.35, chosen.depth * 0.55), 3.2);
  const sensorY = THREE.MathUtils.clamp(
    water.surfaceY - targetSubmerge,
    chosen.bed + 0.14,
    water.surfaceY - 0.16,
  );
  const submergedDepthM = Math.max(0.12, water.surfaceY - sensorY);

  // Build collision-cleared, shore-draping cable waypoints from reel exit to sensor boot
  const horizSpan = Math.hypot(chosen.x - stationPos.x, chosen.z - stationPos.z);
  const steps = Math.max(4, Math.ceil(horizSpan / 0.45));
  const waypoints: [number, number, number][] = [];
  let waterEntryIdx = -1;

  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const wx = THREE.MathUtils.lerp(stationPos.x, chosen.x, t);
    const wz = THREE.MathUtils.lerp(stationPos.z, chosen.z, t);
    const groundY = adapter.ground(wx, wz);
    const d = water.depthAt(wx, wz);
    if (waterEntryIdx === -1 && d > 0.08) {
      waterEntryIdx = i;
    }
    let wy: number;
    if (waterEntryIdx === -1) {
      // Over shore/quay: stay strictly above ground without clipping into rock/masonry
      wy = Math.max(groundY + 0.014, THREE.MathUtils.lerp(stationPos.y + 0.08, water.surfaceY + 0.02, t));
    } else {
      const subT = (i - waterEntryIdx + 1) / Math.max(1, steps - waterEntryIdx + 1);
      const sagY = THREE.MathUtils.lerp(water.surfaceY - 0.03, sensorY + 0.11, subT);
      wy = Math.max(groundY + 0.04, sagY);
    }
    waypoints.push([wx, wy, wz]);
  }

  let cableLengthM = 0;
  let prev: [number, number, number] = [stationPos.x, stationPos.y + 0.12, stationPos.z];
  for (const wp of waypoints) {
    cableLengthM += Math.hypot(wp[0] - prev[0], wp[1] - prev[1], wp[2] - prev[2]);
    prev = wp;
  }
  cableLengthM += Math.abs(prev[1] - (sensorY + 0.09));

  return {
    valid: true,
    x: chosen.x,
    y: sensorY,
    z: chosen.z,
    waterSurfaceY: water.surfaceY,
    bedY: chosen.bed,
    depthM: Number(submergedDepthM.toFixed(2)),
    cableLengthM: Number(cableLengthM.toFixed(2)),
    waypoints,
    reason: `Water depth ${chosen.depth.toFixed(2)} m · cable ${cableLengthM.toFixed(1)} m`,
  };
}
