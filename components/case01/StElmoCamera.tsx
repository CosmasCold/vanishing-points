"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { PerspectiveCamera } from "@react-three/drei";
import {
  ST_ELMO_GROUND_BOUNDS,
  ST_ELMO_WATER_SURFACE_Y,
  createStElmoCoastalApronSampler,
  resolveStElmoSupport,
  stElmoGroundSurfaceAt,
  type StElmoCoastalApronSampler,
  type StElmoSupportSample,
} from "@/lib/case01/stElmoGroundSupport";
import * as THREE from "three";
import { usePhysicalPresentation } from "../shared/PhysicalPresentation";
import { PhysicalTraversal } from "../shared/PhysicalTraversal";

import {
  UNIFIED_LOCOMOTION,
  BiomechanicalLocomotionSolver,
  advanceLocomotionVelocity,
  locomotionState,
  resolveLocomotionTarget,
} from "../shared/UnifiedLocomotion";
import { updateCameraWithKeystone } from "../shared/ArchitecturalKeystoneProjection";
import { FirstPersonCameraModel } from "@/lib/firstPersonCamera/FirstPersonCameraModel";
import FootstepDecalTrail from "../shared/FootstepDecalTrail";
import { publishOpticalFocus } from "@/lib/cinematics/opticalFocus";
import { inputManager } from "@/lib/input/InputManager";
import { resolvePosture } from "../shared/AdvancedLocomotion";
import { createPlayerFrame } from "@/lib/framework/traversal/PlayerSimulation";
import { resolveTraversalState } from "@/lib/framework/traversal/TraversalStateModel";
import { getTraversalManager } from "@/lib/framework/TraversalManager";
import { playerEyeAnchor, type EyeAnchorPoint } from "@/lib/firstPersonCamera/PlayerEyeAnchor";

/** One reusable frame for the authoritative player record. */
const _playerFrame = createPlayerFrame();
/** Reusable eye-anchor world position (head bone + eye-bridge offset). */
const _eyeAnchorPos: EyeAnchorPoint = { x: 0, y: 0, z: 0 };

/**
 * Exact critically damped spring step. Unlike exponential damp(), this keeps
 * real velocity, so the lens rig has momentum and settles without overshoot.
 */
function criticallyDamped(
  current: number,
  target: number,
  velocityRef: { v: number },
  omega: number,
  dt: number,
): number {
  const f = 1 + 2 * dt * omega;
  const oo = omega * omega;
  const hoo = dt * oo;
  const hhoo = dt * hoo;
  const detInv = 1 / (f + hhoo);
  const nextValue = (current * f + velocityRef.v * dt + target * hhoo) * detInv;
  velocityRef.v = (velocityRef.v + (target - current) * hoo) * detInv;
  return nextValue;
}

interface StElmoCameraProps {
  onInteractableChange: (id: string | null) => void;
  onInteract: (id: string) => void;
  inputBlocked?: boolean;
  spawnPoint?: {
    position: [number, number, number];
    yaw: number;
    pitch?: number;
  } | null;
  onSpawnApplied?: () => void;
  isInterior?: boolean;
  activeSubScene?: string;
}

const PLAYER_RADIUS = 0.38;
const PLAYER_EYE_HEIGHT = UNIFIED_LOCOMOTION.EYE_HEIGHT_STANDING;
const PLAYER_CROUCH_EYE_HEIGHT = UNIFIED_LOCOMOTION.EYE_HEIGHT_CROUCHING;
const PLAYER_HEAD_OFFSET = UNIFIED_LOCOMOTION.HEAD_OFFSET;
const WALK_SPEED = UNIFIED_LOCOMOTION.WALK_SPEED;
const RUN_SPEED = UNIFIED_LOCOMOTION.RUN_SPEED;
const CROUCH_SPEED = UNIFIED_LOCOMOTION.CROUCH_SPEED;
const GROUND_MIN_X = ST_ELMO_GROUND_BOUNDS.minX;
const GROUND_MAX_X = ST_ELMO_GROUND_BOUNDS.maxX;
const GROUND_MIN_Z = ST_ELMO_GROUND_BOUNDS.minZ;
const CLIFF_BOUNDARY_Z = ST_ELMO_GROUND_BOUNDS.maxZ;

// Initial spawn orientation: face North (+Z) up the arrival trail toward the island and lighthouse
const INITIAL_YAW = Math.PI;
const INITIAL_PITCH = 0.035;

type ColliderMesh = THREE.Mesh & {
  userData: THREE.Mesh["userData"] & {
    stElmoColliderShape?: "box" | "cylinder" | "hollow-cylinder";
    stElmoHalfX?: number;
    stElmoHalfY?: number;
    stElmoHalfZ?: number;
    stElmoRadius?: number;
    stElmoStairStep?: boolean;
    stElmoStairTopY?: number;
    stElmoMinFeetY?: number;
    stElmoMaxFeetY?: number;
    stElmoDoorAngleMin?: number;
    stElmoDoorAngleMax?: number;
    stElmoCachedWorldCenter?: THREE.Vector3;
    stElmoCachedRotY?: number;
  };
};

function collectCollisionMeshes(scene: THREE.Scene): ColliderMesh[] {
  const meshes: ColliderMesh[] = [];
  const tempV = new THREE.Vector3();
  const tempQ = new THREE.Quaternion();
  const tempE = new THREE.Euler();

  scene.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    if (node.userData.stElmoCollider !== true) return;
    // Floors, including staircase treads, are handled by floor sampling.
    // Making horizontal stair treads physical wall colliders traps the player
    // against the next riser before the floor solver can step them upward.
    if (node.userData.stElmoColliderFloor === true) return;
    if (node.userData.stElmoCollision !== true) return;

    node.updateWorldMatrix(true, false);
    node.getWorldPosition(tempV);
    node.getWorldQuaternion(tempQ);
    tempE.setFromQuaternion(tempQ, "YXZ");

    node.userData.stElmoCachedWorldCenter = tempV.clone();
    node.userData.stElmoCachedRotY = tempE.y;

    meshes.push(node as ColliderMesh);
  });
  return meshes;
}

function collectFloorMeshes(scene: THREE.Scene): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  scene.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    if (node.userData.stElmoColliderFloor === true || node.userData.stElmoFloor === true) {
      meshes.push(node);
    }
  });
  return meshes;
}

const tempColliderCenter = new THREE.Vector3();
const tempColliderQuat = new THREE.Quaternion();
const tempEuler = new THREE.Euler();
const collisionResultScratch = { x: 0, z: 0 };
const overheadHitsScratch: THREE.Intersection[] = [];
const floorHitsScratch: THREE.Intersection[] = [];
function collectInteractableMeshes(scene: THREE.Scene): THREE.Object3D[] {
  const result: THREE.Object3D[] = [];
  scene.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;

    // Interaction IDs normally live on a logical parent group while the
    // visible hit geometry is one or more child meshes. Build that mapping
    // once when a sub-scene changes. This is intentionally NOT done during
    // the gameplay raycast loop.
    let cursor: THREE.Object3D | null = node;
    while (cursor) {
      if (typeof cursor.userData.interactable === "string") {
        result.push(node);
        break;
      }
      cursor = cursor.parent;
    }
  });
  return result;
}


function getColliderCenter(collider: ColliderMesh, target: THREE.Vector3) {
  if (collider.userData.stElmoCachedWorldCenter) {
    target.copy(collider.userData.stElmoCachedWorldCenter);
    return target;
  }
  collider.updateWorldMatrix(true, false);
  collider.getWorldPosition(target);
  return target;
}

function resolveGameplayColliders(
  x: number,
  z: number,
  colliders: ColliderMesh[],
  playerFeetY?: number,
  playerHeadY?: number,
) {
  let px = x;
  let pz = z;

  // Resolve against the collider shapes in WORLD space. Movement is split into
  // small X/Z steps so the player cannot tunnel through a wall between frames.
  for (const collider of colliders) {
    getColliderCenter(collider, tempColliderCenter);
    const cx = tempColliderCenter.x;
    const cz = tempColliderCenter.z;
    const cy = tempColliderCenter.y;

    const halfX = collider.userData.stElmoHalfX;
    const halfZ = collider.userData.stElmoHalfZ;
    const rad = collider.userData.stElmoRadius;
    const reachX = (typeof halfX === "number" ? halfX : (typeof rad === "number" ? rad : 2.0)) + PLAYER_RADIUS;
    const reachZ = (typeof halfZ === "number" ? halfZ : (typeof rad === "number" ? rad : 2.0)) + PLAYER_RADIUS;

    const dx = px - cx;
    if (dx > reachX || dx < -reachX) continue;
    const dz = pz - cz;
    if (dz > reachZ || dz < -reachZ) continue;

    const halfY = collider.userData.stElmoHalfY;
    const resolvedHalfY = typeof halfY === "number" ? halfY : 0.1;
    const shape = collider.userData.stElmoColliderShape;

    // Guardrails or upper-floor barriers only affect players whose feet have reached that floor
    const minFeetY = collider.userData.stElmoMinFeetY;
    if (typeof minFeetY === "number" && playerFeetY !== undefined && playerFeetY < minFeetY) {
      continue;
    }
    const maxFeetY = collider.userData.stElmoMaxFeetY;
    if (typeof maxFeetY === "number" && playerFeetY !== undefined && playerFeetY > maxFeetY) {
      continue;
    }

    // Stair treads are physical navigation surfaces, not ordinary walls.
    // Allow the player to cross a tread when their current feet are within one
    // step rise of its top. If they are materially below it, the riser blocks
    // the player until the floor solver can legitimately raise them.
    if (collider.userData.stElmoStairStep === true && playerFeetY !== undefined) {
      const stairTopY = collider.userData.stElmoStairTopY;
      if (typeof stairTopY === "number") {
        const stairRise = resolvedHalfY * 2;
        if (playerFeetY >= stairTopY - stairRise - 0.04) {
          continue;
        }
      } else {
        const stairRise = resolvedHalfY * 2;
        const stairCenterY = cy + resolvedHalfY;
        if (playerFeetY >= stairCenterY - stairRise - 0.04) {
          continue;
        }
      }
    } else if (playerFeetY !== undefined && playerHeadY !== undefined) {
      const minY = cy - resolvedHalfY;
      const maxY = cy + resolvedHalfY;
      if (playerFeetY >= maxY - 0.05 || playerHeadY <= minY + 0.05) {
        continue;
      }
    }

    if (shape === "cylinder") {
      const radius = collider.userData.stElmoRadius ?? 0;
      const dx = px - cx;
      const dz = pz - cz;
      const minDistance = radius + PLAYER_RADIUS;
      const distanceSq = dx * dx + dz * dz;

      if (distanceSq < minDistance * minDistance) {
        const distance = Math.sqrt(distanceSq);
        if (distance > 0.0001) {
          const push = (minDistance - distance) / distance;
          px += dx * push;
          pz += dz * push;
        } else {
          px += minDistance;
        }
      }
      continue;
    }

    if (shape === "hollow-cylinder") {
      const radius = collider.userData.stElmoRadius ?? 0;
      const maxDistance = Math.max(0.1, radius - PLAYER_RADIUS);
      const dx = px - cx;
      const dz = pz - cz;
      const distanceSq = dx * dx + dz * dz;

      if (collider.userData.stElmoHasExteriorWalkway === true) {
        // Two-way barrier: inside player stays inside (R <= radius - PLAYER_RADIUS),
        // outside player stays outside (R >= radius + PLAYER_RADIUS), except through doorway angle opening.
        let inOpening = false;
        if (collider.userData.stElmoDoorAngleMin !== undefined && collider.userData.stElmoDoorAngleMax !== undefined) {
          const angleDeg = (Math.atan2(dx, -dz) * (180 / Math.PI) + 360) % 360;
          const minA = collider.userData.stElmoDoorAngleMin;
          const maxA = collider.userData.stElmoDoorAngleMax;
          inOpening = minA <= maxA
            ? angleDeg >= minA && angleDeg <= maxA
            : angleDeg >= minA || angleDeg <= maxA;
        }

        if (!inOpening) {
          const distance = Math.sqrt(distanceSq);
          if (distance > 0.0001) {
            if (distance >= radius) {
              const minExtDistance = radius + PLAYER_RADIUS;
              if (distance < minExtDistance) {
                px = cx + (dx / distance) * minExtDistance;
                pz = cz + (dz / distance) * minExtDistance;
              }
            } else {
              if (distance > maxDistance) {
                px = cx + (dx / distance) * maxDistance;
                pz = cz + (dz / distance) * maxDistance;
              }
            }
          }
        }
        continue;
      }

      if (distanceSq > maxDistance * maxDistance) {
        if (collider.userData.stElmoDoorAngleMin !== undefined && collider.userData.stElmoDoorAngleMax !== undefined) {
          const angleDeg = (Math.atan2(dx, -dz) * (180 / Math.PI) + 360) % 360;
          const minA = collider.userData.stElmoDoorAngleMin;
          const maxA = collider.userData.stElmoDoorAngleMax;
          const inOpening = minA <= maxA
            ? angleDeg >= minA && angleDeg <= maxA
            : angleDeg >= minA || angleDeg <= maxA;
          if (inOpening) {
            continue;
          }
        }
        const distance = Math.sqrt(distanceSq);
        if (distance > 0.0001) {
          px = cx + (dx / distance) * maxDistance;
          pz = cz + (dz / distance) * maxDistance;
        }
      }
      continue;
    }

    if (shape === "box") {
      const halfX = collider.userData.stElmoHalfX ?? 0;
      const halfZ = collider.userData.stElmoHalfZ ?? 0;

      let rotY = collider.userData.stElmoCachedRotY;
      if (rotY === undefined) {
        collider.getWorldQuaternion(tempColliderQuat);
        tempEuler.setFromQuaternion(tempColliderQuat, "YXZ");
        rotY = tempEuler.y;
      }

      if (Math.abs(rotY) < 0.001) {
        // Fast path: Axis-Aligned Bounding Box
        const minX = cx - halfX - PLAYER_RADIUS;
        const maxX = cx + halfX + PLAYER_RADIUS;
        const minZ = cz - halfZ - PLAYER_RADIUS;
        const maxZ = cz + halfZ + PLAYER_RADIUS;

        if (px > minX && px < maxX && pz > minZ && pz < maxZ) {
          const pushLeft = px - minX;
          const pushRight = maxX - px;
          const pushBack = pz - minZ;
          const pushFront = maxZ - pz;
          const smallest = Math.min(pushLeft, pushRight, pushBack, pushFront);

          if (smallest === pushLeft) px = minX;
          else if (smallest === pushRight) px = maxX;
          else if (smallest === pushBack) pz = minZ;
          else pz = maxZ;
        }
      } else {
        // Oriented Bounding Box (OBB)
        const cos = Math.cos(rotY);
        const sin = Math.sin(rotY);
        const dx = px - cx;
        const dz = pz - cz;

        // Transform into box local frame
        const lx = dx * cos - dz * sin;
        const lz = dx * sin + dz * cos;

        const boundX = halfX + PLAYER_RADIUS;
        const boundZ = halfZ + PLAYER_RADIUS;

        if (Math.abs(lx) < boundX && Math.abs(lz) < boundZ) {
          const pushLeft = lx - (-boundX);
          const pushRight = boundX - lx;
          const pushBack = lz - (-boundZ);
          const pushFront = boundZ - lz;
          const smallest = Math.min(pushLeft, pushRight, pushBack, pushFront);

          let localDeltaX = 0;
          let localDeltaZ = 0;

          if (smallest === pushLeft) localDeltaX = -pushLeft;
          else if (smallest === pushRight) localDeltaX = pushRight;
          else if (smallest === pushBack) localDeltaZ = -pushBack;
          else localDeltaZ = pushFront;

          // Transform local push back into world space
          const worldDeltaX = localDeltaX * cos + localDeltaZ * sin;
          const worldDeltaZ = -localDeltaX * sin + localDeltaZ * cos;

          px += worldDeltaX;
          pz += worldDeltaZ;
        }
      }
    }
  }

  collisionResultScratch.x = px;
  collisionResultScratch.z = pz;
  return collisionResultScratch;
}

function resolveWalls(
  x: number,
  z: number,
  colliders: ColliderMesh[],
  originX: number,
  originZ: number,
  playerFeetY?: number,
  playerHeadY?: number,
  isInterior: boolean = false,
) {
  let currentX = originX;
  let currentZ = originZ;

  if (!isInterior) {
    // Terrain/world bounds are applied before collision resolution for exterior.
    x = THREE.MathUtils.clamp(x, GROUND_MIN_X, GROUND_MAX_X);
    z = Math.max(GROUND_MIN_Z, Math.min(z, CLIFF_BOUNDARY_Z));
  }

  const totalDx = x - originX;
  const totalDz = z - originZ;
  const distance = Math.hypot(totalDx, totalDz);
  const steps = Math.max(1, Math.ceil(distance / 0.05));
  const stepX = totalDx / steps;
  const stepZ = totalDz / steps;

  for (let i = 0; i < steps; i += 1) {
    // Resolve X independently first. This produces reliable wall sliding and
    // prevents diagonal movement from slipping through a corner.
    const nextX = !isInterior
      ? THREE.MathUtils.clamp(currentX + stepX, GROUND_MIN_X, GROUND_MAX_X)
      : currentX + stepX;
    const xResolved = resolveGameplayColliders(
      nextX,
      currentZ,
      colliders,
      playerFeetY,
      playerHeadY,
    );

    currentX = xResolved.x;
    currentZ = xResolved.z;

    const nextZ = !isInterior
      ? Math.max(GROUND_MIN_Z, Math.min(currentZ + stepZ, CLIFF_BOUNDARY_Z))
      : currentZ + stepZ;
    const zResolved = resolveGameplayColliders(
      currentX,
      nextZ,
      colliders,
      playerFeetY,
      playerHeadY,
    );

    currentX = zResolved.x;
    currentZ = zResolved.z;
  }

  collisionResultScratch.x = currentX;
  collisionResultScratch.z = currentZ;
  return collisionResultScratch;
}

const floorRaycaster = new THREE.Raycaster();
floorRaycaster.near = 0;
floorRaycaster.far = 42;
const floorRayOrigin = new THREE.Vector3();
const floorRayDir = new THREE.Vector3(0, -1, 0);
const tempHitNormal = new THREE.Vector3();

const overheadRaycaster = new THREE.Raycaster();
overheadRaycaster.near = 0.05;
overheadRaycaster.far = PLAYER_EYE_HEIGHT + PLAYER_HEAD_OFFSET + 0.15;
const overheadRayOrigin = new THREE.Vector3();
const overheadRayDir = new THREE.Vector3(0, 1, 0);

function overheadClearanceAt(
  x: number,
  feetY: number,
  z: number,
  colliders: ColliderMesh[],
): number {
  let clearanceFound = Infinity;
  overheadRayOrigin.set(x, feetY + 0.15, z);
  overheadRaycaster.set(overheadRayOrigin, overheadRayDir);
  overheadHitsScratch.length = 0;
  overheadRaycaster.intersectObjects(colliders, false, overheadHitsScratch);
  for (let i = 0; i < overheadHitsScratch.length; i++) {
    const hit = overheadHitsScratch[i];
    if (!hit.point) continue;
    // Stair treads and step colliders are ascending walking surfaces, not overhead ceilings
    if (hit.object.userData.stElmoStairStep === true) continue;
    // Vertical cylinder and hollow-cylinder colliders are perimeter walls or columns, not ceilings
    const shape = hit.object.userData.stElmoColliderShape;
    if (shape === "hollow-cylinder" || shape === "cylinder") continue;

    // Only downward-facing ceiling/underside surfaces block standing (upward normals are walkable floor tops)
    if (hit.face && hit.face.normal) {
      tempHitNormal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
      if (tempHitNormal.y > 0.2) continue;
    }

    const clearance = hit.point.y - feetY;
    // Standing head is at feetY + (PLAYER_EYE_HEIGHT + PLAYER_HEAD_OFFSET) = 2.17m.
    // If any ceiling, header, beam, or upper floor underside is below 2.17m, uncrouching is blocked.
    if (clearance > 0.4 && clearance < (PLAYER_EYE_HEIGHT + PLAYER_HEAD_OFFSET)) {
      clearanceFound = Math.min(clearanceFound, clearance);
    }
  }
  return clearanceFound;
}

function checkOverheadClearance(
  x: number,
  feetY: number,
  z: number,
  colliders: ColliderMesh[],
): boolean {
  return overheadClearanceAt(x, feetY, z, colliders) === Infinity;
}

interface FloorSurfaceSample {
  height: number;
  /** True only when a structural floor mesh produced the height. */
  fromFloor: boolean;
  stair: boolean;
}

function sampleFloorSurface(
  x: number,
  z: number,
  assetFloors: THREE.Mesh[],
  currentFloor?: number,
  isInterior: boolean = false,
  apron: StElmoCoastalApronSampler | null = null,
): FloorSurfaceSample {
  const terrainFloor = isInterior
    ? 0.0
    : stElmoGroundSurfaceAt(x, z, apron).height;
  const terrainFallback: FloorSurfaceSample = { height: terrainFloor, fromFloor: false, stair: false };

  if (!assetFloors.length) return terrainFallback;

  const nearLighthouse = x > 7 && x < 19 && z > 3 && z < 17;
  const nearHouse = x > -10 && x < 10 && z > -12 && z < 9 && !nearLighthouse;
  const nearShed = x > 24 && x < 36 && z > -36 && z < -24;
  if (!isInterior && !nearHouse && !nearShed && !nearLighthouse) return terrainFallback;

  floorRayOrigin.set(x, isInterior ? 32 : 25, z);
  floorRaycaster.set(floorRayOrigin, floorRayDir);

  floorHitsScratch.length = 0;
  floorRaycaster.intersectObjects(assetFloors, false, floorHitsScratch);
  const hits = floorHitsScratch;

  // Bound acceptable floor height relative to player's current floor or local terrain floor
  const referenceFloor = typeof currentFloor === "number" ? currentFloor : terrainFloor;
  const isElevatedBalcony = !isInterior && nearLighthouse && referenceFloor > 3.0;
  const maxReachableFloor = (isInterior || isElevatedBalcony) ? referenceFloor + 0.85 : Math.max(referenceFloor, terrainFloor) + 0.85;
  // Lower support must remain visible to gravity when walking off a gallery.
  const minReachableFloor = Math.min(referenceFloor, terrainFloor) - 42;

  let bestAsset: number | null = null;
  let bestDiff = Infinity;
  let bestStairAsset: number | null = null;
  let bestStairDiff = Infinity;

  for (const hit of hits) {
    if (!hit.face) continue;
    tempHitNormal.copy(hit.face.normal);
    tempHitNormal.transformDirection(hit.object.matrixWorld);
    if (tempHitNormal.y < 0.55) continue;

    const hitY = hit.point.y;
    if (hitY < -0.15) continue;
    // Prevent snapping onto roofs, awnings, or upper floors
    if (hitY > maxReachableFloor || hitY < minReachableFloor) continue;
    if (!isInterior && !isElevatedBalcony && nearHouse && hitY > 2.5) continue;

    const isStair = hit.object.userData.stElmoStairStep === true;
    const diff = Math.abs(hitY - referenceFloor);

    // If this is a walkable stair tread or ramp within stepping range (+/- 0.35m),
    // prioritize it so the player ascends/descends stairs instead of sticking to
    // foundation or crawlspace slabs beneath the staircase.
    if (isStair && hitY >= referenceFloor - 0.35 && hitY <= referenceFloor + 0.35) {
      if (diff < bestStairDiff) {
        bestStairDiff = diff;
        bestStairAsset = hitY;
      }
    }

    if (diff < bestDiff) {
      bestDiff = diff;
      bestAsset = hitY;
    }
  }

  if (bestStairAsset !== null) {
    // If there is a solid floor directly above or at the stair step (e.g. catwalk floor deck over lower stair),
    // the floor takes precedence so the player does not drop into the underlying tread.
    if (bestAsset !== null && bestAsset >= bestStairAsset - 0.02) {
      return { height: bestAsset, fromFloor: true, stair: false };
    }
    return { height: bestStairAsset, fromFloor: true, stair: true };
  }
  if (bestAsset !== null) {
    return { height: bestAsset, fromFloor: true, stair: false };
  }
  return terrainFallback;
}

function floorForPosition(
  x: number,
  z: number,
  assetFloors: THREE.Mesh[],
  currentFloor?: number,
  isInterior: boolean = false,
  apron: StElmoCoastalApronSampler | null = null,
): number {
  return sampleFloorSurface(x, z, assetFloors, currentFloor, isInterior, apron).height;
}

function supportForPosition(
  x: number,
  z: number,
  assetFloors: THREE.Mesh[],
  currentFloor: number | undefined,
  isInterior: boolean,
  apron: StElmoCoastalApronSampler | null,
): StElmoSupportSample {
  const floor = sampleFloorSurface(x, z, assetFloors, currentFloor, isInterior, apron);
  return resolveStElmoSupport({
    x,
    z,
    isInterior,
    floor: floor.fromFloor ? { height: floor.height, stair: floor.stair } : null,
    apron,
  });
}

const CENTER_SCREEN_UV = new THREE.Vector2(0, 0);

declare global {
  interface Window {
    __stElmoTeleport?: (x: number, y: number, z: number, yaw?: number, pitch?: number) => void;
  }
}

export default function StElmoCamera({
  onInteractableChange,
  onInteract,
  inputBlocked = false,
  spawnPoint = null,
  onSpawnApplied,
  isInterior = false,
  activeSubScene = "exterior",
}: StElmoCameraProps) {
  const cameraRef = useRef<THREE.PerspectiveCamera>(null);
  const raycasterRef = useRef(new THREE.Raycaster());
  const interactableRootsRef = useRef<THREE.Object3D[]>([]);
  const currentInteractableRef = useRef<string | null>(null);
  const interactRef = useRef(onInteract);
  const interactionClockRef = useRef(0);
  const watchdogClockRef = useRef(0);
  usePhysicalPresentation();
  const physical = useRef(new PhysicalTraversal());
  const keysRef = useRef<Record<string, boolean>>({});
  const yawRef = useRef(INITIAL_YAW);
  const pitchRef = useRef(INITIAL_PITCH);
  const basePositionRef = useRef(new THREE.Vector3(0, PLAYER_EYE_HEIGHT, -29.5));
  const biomechanicalSolverRef = useRef(new BiomechanicalLocomotionSolver(INITIAL_YAW));
  const fpCameraRef = useRef(new FirstPersonCameraModel());
  const mouseDeltaRef = useRef({ x: 0, y: 0 });
  const velocityRef = useRef(new THREE.Vector2());
  const { gl, scene } = useThree();
  const collidersRef = useRef<ColliderMesh[]>([]);
  const floorsRef = useRef<THREE.Mesh[]>([]);
  const coastalApronRef = useRef<StElmoCoastalApronSampler | null>(null);
  const isCrouchedRef = useRef(false);
  const crouchToggledRef = useRef(false);
  const isCrawlingRef = useRef(false);
  const crawlToggledRef = useRef(false);
  const currentEyeHeightRef = useRef<number>(PLAYER_EYE_HEIGHT);

  // Kinetic lens rig state
  const springPositionRef = useRef(new THREE.Vector3());
  const springVelocityRef = useRef({ x: { v: 0 }, y: { v: 0 }, z: { v: 0 } });
  const springReadyRef = useRef(false);
  const rumbleRef = useRef(0);
  const figure8PhaseRef = useRef(0);
  const autofocusRaycasterRef = useRef(new THREE.Raycaster());
  const autofocusClockRef = useRef(0);
  const autofocusTargetsRef = useRef<THREE.Object3D[]>([]);

  useEffect(() => {
    getTraversalManager().player.enterWorld("case-01", {
      x: basePositionRef.current.x,
      z: basePositionRef.current.z,
      y: basePositionRef.current.y - PLAYER_EYE_HEIGHT,
      yaw: INITIAL_YAW,
      pitch: INITIAL_PITCH,
    });
  }, []);

  useEffect(() => {
    if (!spawnPoint) return;
    basePositionRef.current.set(spawnPoint.position[0], spawnPoint.position[1], spawnPoint.position[2]);
    yawRef.current = spawnPoint.yaw;
    pitchRef.current = spawnPoint.pitch ?? 0;
    velocityRef.current.set(0, 0);
    springReadyRef.current = false;
    biomechanicalSolverRef.current.reset(spawnPoint.yaw);
    currentEyeHeightRef.current = PLAYER_EYE_HEIGHT;
    crouchToggledRef.current = false;
    isCrouchedRef.current = false;
    crawlToggledRef.current = false;
    isCrawlingRef.current = false;
    getTraversalManager().player.enterWorld("case-01", {
      x: spawnPoint.position[0],
      z: spawnPoint.position[2],
      y: spawnPoint.position[1] - PLAYER_EYE_HEIGHT,
      yaw: spawnPoint.yaw,
      pitch: spawnPoint.pitch ?? 0,
    });
    if (cameraRef.current) {
      cameraRef.current.position.set(spawnPoint.position[0], spawnPoint.position[1], spawnPoint.position[2]);
      cameraRef.current.rotation.y = spawnPoint.yaw;
      cameraRef.current.rotation.x = spawnPoint.pitch ?? 0;
      cameraRef.current.rotation.z = 0;
    }
    onSpawnApplied?.();
  }, [spawnPoint, onSpawnApplied]);

  useEffect(() => {
    if (!inputBlocked) return;
    velocityRef.current.set(0, 0);
    biomechanicalSolverRef.current.reset(yawRef.current);
    springVelocityRef.current.x.v = 0;
    springVelocityRef.current.y.v = 0;
    springVelocityRef.current.z.v = 0;
    springReadyRef.current = false;
  }, [inputBlocked]);

  useEffect(() => {
    interactRef.current = onInteract;
  }, [onInteract]);

  useEffect(() => {
    window.__stElmoTeleport = (x: number, y: number, z: number, yaw = 0, pitch = 0) => {
      basePositionRef.current.set(x, y, z);
      yawRef.current = yaw;
      pitchRef.current = pitch;
      springReadyRef.current = false;
      biomechanicalSolverRef.current.reset(yaw);
      if (cameraRef.current) {
        cameraRef.current.position.set(x, y, z);
        cameraRef.current.rotation.y = yaw;
        cameraRef.current.rotation.x = pitch;
        cameraRef.current.rotation.z = 0;
      }
    };
    return () => {
      delete window.__stElmoTeleport;
    };
  }, []);

  useEffect(() => {
    (window as unknown as { __threeRenderer?: THREE.WebGLRenderer }).__threeRenderer = gl;
    return () => {
      delete (window as unknown as { __threeRenderer?: THREE.WebGLRenderer }).__threeRenderer;
    };
  }, [gl]);

  useEffect(() => {
    // Interior/exterior sub-scenes replace their physical colliders in the same
    // Three.js scene. Drop the previous scene's collider/floor cache immediately
    // so an interior transition cannot inherit exterior boulders or walls.
    collidersRef.current = [];
    floorsRef.current = [];
    coastalApronRef.current = null;
    interactableRootsRef.current = [];

    // Interaction targets, collision meshes, and floor meshes are static scene geometry.
    // Build the lists when the active sub-scene changes or loads instead of traversing
    // the entire scene during gameplay. This removes the stutter caused by repeated
    // scene-wide traversal during useFrame.
    const refresh = () => {
      interactableRootsRef.current = collectInteractableMeshes(scene);
      collidersRef.current = collectCollisionMeshes(scene);
      floorsRef.current = collectFloorMeshes(scene);
      coastalApronRef.current = createStElmoCoastalApronSampler(
        scene.getObjectByName("st-elmo-coastal-rock-apron") ?? null,
      );
    };

    const firstFrame = requestAnimationFrame(refresh);
    const timeouts = [
      window.setTimeout(refresh, 80),
      window.setTimeout(refresh, 250),
      window.setTimeout(refresh, 600),
      window.setTimeout(refresh, 1200),
      window.setTimeout(refresh, 2200),
      window.setTimeout(refresh, 3500),
      window.setTimeout(refresh, 5000),
    ];

    const onSceneUpdated = () => {
      refresh();
      timeouts.push(window.setTimeout(refresh, 200));
      timeouts.push(window.setTimeout(refresh, 800));
    };

    window.addEventListener("st-elmo:scene-updated", onSceneUpdated);

    return () => {
      cancelAnimationFrame(firstFrame);
      timeouts.forEach((t) => window.clearTimeout(t));
      window.removeEventListener("st-elmo:scene-updated", onSceneUpdated);
    };
  }, [scene, isInterior, activeSubScene]);

  useEffect(() => {
    (window as unknown as { __stElmoCameraControls?: unknown }).__stElmoCameraControls = {
      teleport: (x: number, y: number, z: number, yaw: number = 0, pitch: number = 0) => {
        basePositionRef.current.set(x, y, z);
        yawRef.current = yaw;
        pitchRef.current = pitch;
        velocityRef.current.set(0, 0);
        springReadyRef.current = false;
        biomechanicalSolverRef.current.reset(yaw);
        if (cameraRef.current) {
          cameraRef.current.position.set(x, y, z);
          cameraRef.current.rotation.order = "YXZ";
          cameraRef.current.rotation.y = yaw;
          cameraRef.current.rotation.x = pitch;
          cameraRef.current.rotation.z = 0;
          cameraRef.current.updateMatrixWorld(true);

          const raycaster = raycasterRef.current;
          raycaster.setFromCamera(CENTER_SCREEN_UV, cameraRef.current);
          const hits = raycaster.intersectObjects(interactableRootsRef.current, true);
          let nextTarget: string | null = null;
          for (const hit of hits) {
            if (hit.distance > 3.5) continue;
            let node: THREE.Object3D | null = hit.object;
            while (node) {
              const id = node.userData.interactable;
              if (typeof id === "string") {
                nextTarget = id;
                break;
              }
              node = node.parent;
            }
            if (nextTarget) break;
          }
          currentInteractableRef.current = nextTarget;
          onInteractableChange(nextTarget);
        }
      },
      getCurrentInteractable: () => currentInteractableRef.current,
      getPosition: () => ({
        x: basePositionRef.current.x,
        y: basePositionRef.current.y,
        z: basePositionRef.current.z,
      }),
      getCameraPosition: () => ({
        x: cameraRef.current?.position.x ?? basePositionRef.current.x,
        y: cameraRef.current?.position.y ?? basePositionRef.current.y,
        z: cameraRef.current?.position.z ?? basePositionRef.current.z,
      }),
      triggerInteract: () => {
        const target = currentInteractableRef.current;
        if (target) interactRef.current(target);
      },
      interactWith: (id: string) => {
        interactRef.current(id);
      },
      isCrouched: () => isCrouchedRef.current,
      getPitch: () => pitchRef.current,
      getYaw: () => yawRef.current,
      isInterior: () => Boolean(isInterior),
      setCrouch: (c: boolean) => {
        crouchToggledRef.current = c;
      },
      setKeys: (k: Record<string, boolean>) => {
        Object.assign(keysRef.current, k);
      },
      getCounts: () => ({
        colliders: collidersRef.current.length,
        floors: floorsRef.current.length,
        interactables: interactableRootsRef.current.length,
      }),
      getRoots: () => interactableRootsRef.current,
      checkInteractableNow: () => {
        const cam = cameraRef.current;
        if (!cam) return null;
        cam.updateMatrixWorld();
        const raycaster = raycasterRef.current;
        raycaster.setFromCamera(CENTER_SCREEN_UV, cam);
        const hits = raycaster.intersectObjects(interactableRootsRef.current, true);
        let nextTarget: string | null = null;
        for (const hit of hits) {
          if (hit.distance > 3.5) continue;
          let node: THREE.Object3D | null = hit.object;
          while (node) {
            const id = node.userData.interactable;
            if (typeof id === "string") {
              nextTarget = id;
              break;
            }
            node = node.parent;
          }
          if (nextTarget) break;
        }
        return {
          hits: hits.map(h => ({
            name: h.object.name,
            distance: h.distance,
            point: [h.point.x, h.point.y, h.point.z],
            userData: h.object.userData,
            parentId: h.object.parent?.userData?.interactable,
          })),
          nextTarget,
          camPos: [cam.position.x, cam.position.y, cam.position.z],
          camRot: [cam.rotation.x, cam.rotation.y, cam.rotation.z],
          rayDir: [raycaster.ray.direction.x, raycaster.ray.direction.y, raycaster.ray.direction.z],
        };
      },
      refreshScene: () => {
        interactableRootsRef.current = collectInteractableMeshes(scene);
        collidersRef.current = collectCollisionMeshes(scene);
        floorsRef.current = collectFloorMeshes(scene);
        return {
          colliders: collidersRef.current.length,
          floors: floorsRef.current.length,
          interactables: interactableRootsRef.current.length,
        };
      },
      diagnoseFloor: (x: number, z: number) => {
        floorRayOrigin.set(x, isInterior ? 32 : 25, z);
        floorRaycaster.set(floorRayOrigin, floorRayDir);
        const hits = floorRaycaster.intersectObjects(floorsRef.current, true);
        return hits.map((h) => ({
          y: h.point.y,
          normalY: h.face ? h.face.normal.y : 0,
          name: h.object.name || h.object.parent?.name || "unnamed",
          isStair: h.object.userData.stElmoStairStep === true,
          halfY: h.object.userData.stElmoHalfY,
        }));
      },
      diagnoseOverhead: (x: number, feetY: number, z: number) => {
        overheadRayOrigin.set(x, feetY + 0.15, z);
        overheadRaycaster.set(overheadRayOrigin, overheadRayDir);
        const targets = [...collidersRef.current, ...floorsRef.current];
        const hits = overheadRaycaster.intersectObjects(targets, true);
        return hits.map((h) => ({
          pointY: h.point.y,
          distance: h.distance,
          normalY: h.face ? h.face.normal.y : 0,
          name: h.object.name || h.object.parent?.name || "unnamed",
          isStair: h.object.userData.stElmoStairStep === true,
          isCollider: h.object.userData.stElmoCollider === true,
          halfY: h.object.userData.stElmoHalfY,
        }));
      },
      resolveMovement: (fromX: number, fromZ: number, toX: number, toZ: number, feetY: number = 4.752) => {
        return resolveWalls(
          toX,
          toZ,
          collidersRef.current,
          fromX,
          fromZ,
          feetY,
          feetY + (isCrouchedRef.current ? PLAYER_CROUCH_EYE_HEIGHT : PLAYER_EYE_HEIGHT) + PLAYER_HEAD_OFFSET,
          isInterior,
        );
      },
    };
    return () => {
      delete (window as unknown as { __stElmoCameraControls?: unknown }).__stElmoCameraControls;
    };
  }, [isInterior, onInteractableChange, scene]);

  useEffect(() => {
    const keys = keysRef.current;
    const canvas = gl.domElement;
    inputManager.attachCanvas(canvas);
    inputManager.syncContextFromPointerLock();
    const onMouseDown = (event: MouseEvent) => {
      if (inputBlocked || event.button !== 0) return;
      if (document.pointerLockElement !== canvas) {
        // Pointer-lock acquisition gesture: acquire lock only, never interact.
        event.preventDefault();
        inputManager.requestGameplayPointerLock(canvas);
        return;
      }
      if (!inputManager.canDispatchGameplayInteraction()) return;
      const target = currentInteractableRef.current;
      if (target) {
        event.preventDefault();
        interactRef.current(target);
      }
    };
    const onContextMenu = (event: MouseEvent) => {
      if (document.pointerLockElement === canvas) {
        event.preventDefault();
        document.exitPointerLock();
      }
    };
    const onMouseMove = (event: MouseEvent) => {
      if (inputBlocked || document.pointerLockElement !== canvas) return;
      mouseDeltaRef.current.x += event.movementX;
      mouseDeltaRef.current.y += event.movementY;
    };
    const unsubscribeInteract = inputManager.subscribeAction("interact", () => {
      const target = currentInteractableRef.current;
      if (!inputBlocked && target && inputManager.canDispatchGameplayInteraction()) interactRef.current(target);
    });
    const toggleCrouch = () => {
      if (!inputBlocked && inputManager.settings.crouchMode === "toggle") crouchToggledRef.current = !crouchToggledRef.current;
    };
    const unsubscribeCrouch = inputManager.subscribeAction("crouch", toggleCrouch);
    const unsubscribeCrouchToggle = inputManager.subscribeAction("crouchToggle", toggleCrouch);
    const toggleCrawl = () => {
      if (!inputBlocked) crawlToggledRef.current = !crawlToggledRef.current;
    };
    const unsubscribeCrawl = inputManager.subscribeAction("crawl", toggleCrawl);
    const resetLocomotionState = () => {
      Object.keys(keys).forEach((key) => { keys[key] = false; });
      velocityRef.current.set(0, 0);
      biomechanicalSolverRef.current.reset(yawRef.current);
      springVelocityRef.current.x.v = 0;
      springVelocityRef.current.y.v = 0;
      springVelocityRef.current.z.v = 0;
      springReadyRef.current = false;
    };
    const clearKeys = () => resetLocomotionState();
    const onPointerLockChange = () => {
      if (document.pointerLockElement !== canvas) resetLocomotionState();
    };
    const onVisibilityChange = () => {
      if (document.hidden) resetLocomotionState();
    };

    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("contextmenu", onContextMenu);
    window.addEventListener("blur", clearKeys);
    document.addEventListener("pointerlockchange", onPointerLockChange);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("contextmenu", onContextMenu);
      unsubscribeInteract();
      unsubscribeCrouch();
      unsubscribeCrouchToggle();
      unsubscribeCrawl();
      window.removeEventListener("blur", clearKeys);
      document.removeEventListener("pointerlockchange", onPointerLockChange);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      inputManager.attachCanvas(null);
      inputManager.clearAllInput();
      if (document.pointerLockElement === canvas) document.exitPointerLock();
    };
  }, [gl, inputBlocked]);

  useFrame((_, delta) => {
    const cam = cameraRef.current;
    if (!cam) return;
    const frameDelta = Math.min(delta, 0.05);

    const basePos = basePositionRef.current;

    if (!inputBlocked) {
      const mouseDelta = mouseDeltaRef.current;
      if (mouseDelta.x || mouseDelta.y) {
        const sens = inputManager.settings.mouseSensitivity;
        const pitchSign = inputManager.settings.invertY ? 1 : -1;
        yawRef.current -= mouseDelta.x * sens;
        pitchRef.current += pitchSign * mouseDelta.y * sens;
        pitchRef.current = THREE.MathUtils.clamp(
          pitchRef.current,
          -THREE.MathUtils.degToRad(84),
          THREE.MathUtils.degToRad(84)
        );
        mouseDelta.x = 0;
        mouseDelta.y = 0;
      }

      const keys = keysRef.current;
      const isShift = inputManager.isDown("run") || Boolean(keys.ShiftLeft || keys.ShiftRight);
      const isHoldingCrouch = inputManager.settings.crouchMode === "hold" && (inputManager.isDown("crouch") || inputManager.isDown("crouchToggle"));
      const wantCrouch = (inputManager.settings.crouchMode === "toggle" && crouchToggledRef.current) || isHoldingCrouch;

      // Shared posture resolution (Phase 8.1): requested crouch/crawl against
      // measured overhead clearance from the one standard. A crawl the space
      // cannot admit falls back to crouch; a ceiling below crouch clearance
      // forces the crawl posture even unrequested.
      const currentFloor = basePos.y - currentEyeHeightRef.current;
      const headroomNow = overheadClearanceAt(
        basePos.x,
        currentFloor,
        basePos.z,
        collidersRef.current
      );
      const posture = resolvePosture({
        crouched: wantCrouch,
        crawling: crawlToggledRef.current,
        headroom: headroomNow,
      });
      const isCrawling = posture === "crawl";
      const isCrouched = posture !== "stand";
      isCrouchedRef.current = isCrouched;
      isCrawlingRef.current = isCrawling;

      // Smoothly interpolate eye height (spec: stand->crouch 0.32s, crouch->stand 0.38s)
      const targetEyeHeight = isCrawling
        ? UNIFIED_LOCOMOTION.EYE_HEIGHT_CRAWLING
        : isCrouched
          ? PLAYER_CROUCH_EYE_HEIGHT
          : PLAYER_EYE_HEIGHT;
      const eyeDiff = targetEyeHeight - currentEyeHeightRef.current;
      if (Math.abs(eyeDiff) > 0.0001) {
        const crouchDuration = eyeDiff < 0 ? 0.32 : 0.38;
        const eyeSpeed = Math.abs(PLAYER_EYE_HEIGHT - PLAYER_CROUCH_EYE_HEIGHT) / crouchDuration;
        const maxStep = eyeSpeed * frameDelta;
        currentEyeHeightRef.current += Math.sign(eyeDiff) * Math.min(Math.abs(eyeDiff), maxStep);
      } else {
        currentEyeHeightRef.current = targetEyeHeight;
      }
      const currentEyeH = currentEyeHeightRef.current;

      const forward = (inputManager.isDown("moveForward") || keys.KeyW ? 1 : 0) - (inputManager.isDown("moveBackward") || keys.KeyS ? 1 : 0);
      const strafe = (inputManager.isDown("moveRight") || keys.KeyD ? 1 : 0) - (inputManager.isDown("moveLeft") || keys.KeyA ? 1 : 0);
      
      // Directional target velocity (yaw-relative, spec speed caps, no sprint backward/lateral)
      const moveInputLen = Math.hypot(forward, strafe);
      const normForward = moveInputLen > 1 ? forward / moveInputLen : forward;
      const normStrafe = moveInputLen > 1 ? strafe / moveInputLen : strafe;
      const locomotionTarget = resolveLocomotionTarget(
        { forward: normForward, strafe: normStrafe, sprint: isShift, crouch: isCrouched, crawl: isCrawling },
        yawRef.current,
      );
      const isMovingBackward = locomotionTarget.isMovingBackward;

      // Physical acceleration / braking / reversal (persistent world velocity: x=worldX, y=worldZ)
      const velocity = velocityRef.current;
      physical.current.prepareTarget(locomotionTarget, velocity);
      advanceLocomotionVelocity(velocity, locomotionTarget.targetVelocity, locomotionTarget.mode, frameDelta, velocity);

      // 1. Authoritative horizontal movement resolved against world collision
      let actualDisplacement = 0;
      if (velocity.lengthSq() > 0.000001) {
        const dx = velocity.x * frameDelta;
        const dz = velocity.y * frameDelta;
        const playerFeetY = basePos.y - currentEyeH;

        // Look up the floor at the intended destination before resolving walls.
        // For stair treads this gives the collision resolver the prospective
        // stepped-up feet height, so a small riser is treated as a walkable step
        // instead of a vertical wall. Other colliders retain the current height.
        const candidateFloor = floorForPosition(
          basePos.x + dx,
          basePos.z + dz,
          floorsRef.current,
          playerFeetY,
          isInterior,
          coastalApronRef.current,
        );
        const prospectiveFeetY =
          candidateFloor > playerFeetY && candidateFloor - playerFeetY <= 0.35
            ? candidateFloor
            : playerFeetY;

        const startX = basePos.x;
        const startZ = basePos.z;
        const resolved = resolveWalls(
          basePos.x + dx,
          basePos.z + dz,
          collidersRef.current,
          basePos.x,
          basePos.z,
          prospectiveFeetY,
          prospectiveFeetY + (isCrawling ? (UNIFIED_LOCOMOTION.EYE_HEIGHT_CRAWLING + PLAYER_HEAD_OFFSET) : isCrouched ? (PLAYER_CROUCH_EYE_HEIGHT + PLAYER_HEAD_OFFSET) : (PLAYER_EYE_HEIGHT + PLAYER_HEAD_OFFSET)),
          isInterior,
        );
        basePos.x = resolved.x;
        basePos.z = resolved.z;

        actualDisplacement = Math.hypot(basePos.x - startX, basePos.z - startZ);
        // If collision blocked movement, kill velocity into the wall to avoid sticky sliding accumulation.
        if (actualDisplacement < Math.hypot(dx, dz) * 0.1 && Math.hypot(dx, dz) > 0.0001) {
          const movedX = basePos.x - startX;
          const movedZ = basePos.z - startZ;
          const movedLen = Math.hypot(movedX, movedZ);
          if (movedLen > 0.00001) {
            const dot = (velocity.x * movedX + velocity.y * movedZ) / (movedLen * movedLen);
            velocity.x = movedX * dot;
            velocity.y = movedZ * dot;
          } else {
            velocity.set(0, 0);
          }
        }
      }

      // 2. Authoritative vertical floor resolution (unaffected by visual head bob)
      const resolvedFloor = basePos.y - currentEyeH;
      const physicalStep = physical.current.update({
        caseId: "case-01", dt: frameDelta, x: basePos.x, z: basePos.z, feetY: currentFloor, yaw: yawRef.current,
        velocity, target: locomotionTarget,
        traversalRequested: inputManager.isDown("jumpOrAscend") || inputManager.settings.bindings.jumpOrAscend.some(code => keys[code]),
        sidleRequested: inputManager.isDown("sidle") || inputManager.settings.bindings.sidle.some(code => keys[code]),
        crawling: isCrawling,
        probe: {
          sample: (x, z) => supportForPosition(x, z, floorsRef.current, resolvedFloor, isInterior, coastalApronRef.current),
          blocked: (x,z,feetY = resolvedFloor) => { const r = resolveGameplayColliders(x,z,collidersRef.current,feetY,feetY+currentEyeH+PLAYER_HEAD_OFFSET); return Math.hypot(r.x-x,r.z-z) > 0.02; },
          headroom: (x, z, feetY) => overheadClearanceAt(x, feetY, z, collidersRef.current),
        },
        // The Pacific surface ends a fall: the shared controller recovers the
        // body at the last verified footing instead of dropping endlessly.
        escapeFloor: ST_ELMO_WATER_SURFACE_Y - 0.2,
      });
      basePos.set(physicalStep.pose.x, physicalStep.pose.y + currentEyeH, physicalStep.pose.z);

      // Shared authoritative player record (Phase 8.1): same frame every
      // environment publishes, resolved by the one traversal state model.
      {
        const frame = _playerFrame;
        frame.worldId = "case-01";
        frame.pose.x = physicalStep.pose.x;
        frame.pose.y = physicalStep.pose.y;
        frame.pose.z = physicalStep.pose.z;
        frame.velocity.x = velocity.x;
        frame.velocity.y = physicalStep.verticalVelocity;
        frame.velocity.z = velocity.y;
        frame.yaw = yawRef.current;
        frame.pitch = pitchRef.current;
        frame.grounded = physicalStep.grounded;
        frame.crouched = isCrouchedRef.current;
        frame.state = resolveTraversalState({
          grounded: physicalStep.grounded,
          water: "dry",
          crouched: isCrouchedRef.current,
          crawling: physicalStep.state === "crawl",
          sidling: physicalStep.state === "sidle",
          squeezing: physicalStep.state === "squeeze",
          speed: velocity.length(),
          verticalVelocity: physicalStep.verticalVelocity,
          landing: physicalStep.state === "landing",
          jumping: physicalStep.state === "jump",
          ledgeHang: physicalStep.state === "ledge_hang",
          stumbling: physicalStep.state === "stumble",
          wantsRun: locomotionTarget.mode === "run",
        });
        frame.support = "ground";
        frame.water.phase = "dry";
        frame.water.depth = 0;
        frame.water.surfaceY = ST_ELMO_WATER_SURFACE_Y;
        frame.water.submerged = false;
        getTraversalManager().applyFrame(frame);
      }

      // 3. Gait-driven camera movement (driven by actual collision-resolved displacement)
      const horizontalSpeed = velocity.length();
      const crouchDamping = isCrouchedRef.current ? 0.45 : 1.0;
      const mudResistanceFactor = THREE.MathUtils.clamp(horizontalSpeed / WALK_SPEED, 0, 1.25);
      const mudSwayRoll = Math.sin(biomechanicalSolverRef.current.getWalkPhase()) * mudResistanceFactor * 0.0024 * crouchDamping;
      const mudSwayLateral = Math.sin(biomechanicalSolverRef.current.getWalkPhase()) * mudResistanceFactor * 0.006 * crouchDamping;

      // Local-space lateral velocity for subtle momentum lean
      const localLateralVel = velocity.x * Math.cos(yawRef.current) - velocity.y * Math.sin(yawRef.current);
      const strafeMomentumRoll = localLateralVel * 0.008;
      
      const prevGroundY = (window as any).__lastStElmoGroundY ?? basePos.y;
      (window as any).__lastStElmoGroundY = basePos.y;
      const verticalVelocity = (basePos.y - prevGroundY) / Math.max(frameDelta, 0.001);

      const motionStrength = locomotionState.cameraMotionStrength;
      biomechanicalSolverRef.current.update(
        physicalStep.gaitActive ? actualDisplacement : 0,
        physicalStep.gaitActive ? horizontalSpeed : 0,
        yawRef.current,
        pitchRef.current,
        isCrouchedRef.current,
        frameDelta,
        1.0,
        mudSwayLateral,
        mudSwayRoll + strafeMomentumRoll,
        verticalVelocity,
        isMovingBackward,
        locomotionTarget.localStrafe,
        locomotionTarget.localForward,
        locomotionTarget.mode === "run",
        motionStrength,
      );

      // Phase 8: the shared FP model owns gait/breathing/landing offsets;
      // the lens spring below only smooths the resulting position. The
      // solver call above still advances gait phase + footstep audio state.
      const fp = fpCameraRef.current.update({
        dt: frameDelta,
        speed: physicalStep.gaitActive ? horizontalSpeed : 0,
        verticalVelocity: physicalStep.verticalVelocity,
        grounded: physicalStep.grounded,
        lateralVelocity: localLateralVel,
        crouched: isCrouchedRef.current,
        state:
          physicalStep.state === "ledge_hang"
            ? "ledge-hang"
            : physicalStep.state === "landing"
              ? "land"
              : physicalStep.state === "falling"
                ? "fall"
                : physicalStep.state,
        yaw: yawRef.current,
        localStrafe: locomotionTarget.localStrafe,
        forwardSpeed: locomotionTarget.localForward * horizontalSpeed,
        impactVelocity: physicalStep.events.impactSpeed,
      });
      const rightX = Math.cos(yawRef.current);
      const rightZ = -Math.sin(yawRef.current);
      const fwdX = -Math.sin(yawRef.current);
      const fwdZ = -Math.cos(yawRef.current);
      // State-aware eye anchor: follow the animated head bone plus the
      // eye-bridge / look-down clearance offset when the first-person body is
      // live; otherwise fall back to the logical eye position.
      const anchored = playerEyeAnchor.follow(
        frameDelta,
        yawRef.current,
        pitchRef.current + fp.pitch,
        _eyeAnchorPos,
      );
      const eyeBaseX = anchored ? _eyeAnchorPos.x : basePos.x;
      const eyeBaseY = anchored ? _eyeAnchorPos.y : basePos.y;
      const eyeBaseZ = anchored ? _eyeAnchorPos.z : basePos.z;
      const desiredX = eyeBaseX + rightX * fp.offsetX + fwdX * fp.offsetZ;
      const desiredY = eyeBaseY + fp.offsetY * (anchored ? 0.35 : 1);
      const desiredZ = eyeBaseZ + rightZ * fp.offsetX + fwdZ * fp.offsetZ;

      // 5. Critically damped lens spring: heavy enough to feel like a body,
      // stiff enough that control never lags behind the reticle.
      if (!springReadyRef.current) {
        springPositionRef.current.set(desiredX, desiredY, desiredZ);
        springVelocityRef.current.x.v = 0;
        springVelocityRef.current.y.v = 0;
        springVelocityRef.current.z.v = 0;
        springReadyRef.current = true;
      } else {
        const springOmega = isCrouchedRef.current ? 15.0 : 11.5;
        springPositionRef.current.x = criticallyDamped(
          springPositionRef.current.x,
          desiredX,
          springVelocityRef.current.x,
          springOmega,
          frameDelta,
        );
        springPositionRef.current.y = criticallyDamped(
          springPositionRef.current.y,
          desiredY,
          springVelocityRef.current.y,
          springOmega * 1.18,
          frameDelta,
        );
        springPositionRef.current.z = criticallyDamped(
          springPositionRef.current.z,
          desiredZ,
          springVelocityRef.current.z,
          springOmega,
          frameDelta,
        );
      }

      cam.position.copy(springPositionRef.current);

      // 6. High-frequency micro-jitter on rotation only. Vertical motion and
      // machinery rumble feed a decaying noise floor; position stays solid.
      const impactEnergy = THREE.MathUtils.clamp(Math.abs(verticalVelocity) / 3.2, 0, 1);
      rumbleRef.current = THREE.MathUtils.damp(
        rumbleRef.current,
        impactEnergy,
        7.5,
        frameDelta,
      );
      const jitterTime = typeof performance !== "undefined" ? performance.now() * 0.001 : 0;
      const rumble = rumbleRef.current;
      const jitterPitch = (Math.sin(jitterTime * 57.3) + Math.sin(jitterTime * 91.7 + 1.3) * 0.55) * 0.00055 * rumble;
      const jitterYaw = (Math.sin(jitterTime * 63.1 + 2.1) + Math.cos(jitterTime * 83.9) * 0.5) * 0.00050 * rumble;
      const jitterRoll = (Math.cos(jitterTime * 71.7 + 0.7) + Math.sin(jitterTime * 103.1) * 0.45) * 0.00045 * rumble;

      updateCameraWithKeystone(
        cam,
        yawRef.current + fp.yaw + jitterYaw,
        pitchRef.current + fp.pitch + jitterPitch,
        fp.roll + jitterRoll,
        undefined,
        frameDelta,
      );
      const persp = cam as THREE.PerspectiveCamera;
      const fov = 55 + fp.fovDelta;
      if (Math.abs(persp.fov - fov) > 0.01) {
        persp.fov = fov;
        persp.updateProjectionMatrix();
      }
    }

    interactionClockRef.current += delta;
    if (interactionClockRef.current >= 0.1) {
      interactionClockRef.current = 0;
      cam.updateMatrixWorld();
      const raycaster = raycasterRef.current;
      raycaster.setFromCamera(CENTER_SCREEN_UV, cam);
      const hits = raycaster.intersectObjects(interactableRootsRef.current, true);
      let nextTarget: string | null = null;
      for (const hit of hits) {
        if (hit.distance > 3.5) continue;
        let node: THREE.Object3D | null = hit.object;
        while (node) {
          const id = node.userData.interactable;
          if (typeof id === "string") {
            nextTarget = id;
            break;
          }
          node = node.parent;
        }
        if (nextTarget) break;
      }
      if (nextTarget !== currentInteractableRef.current) {
        currentInteractableRef.current = nextTarget;
        onInteractableChange(nextTarget);
      }
    }

    // Low-frequency centre-screen autofocus tracker. Runs at 5 Hz against a
    // curated target list (interactables, colliders, floors) instead of the
    // whole scene graph, then publishes the distance to the shared lens signal
    // consumed by the depth-of-field pass.
    autofocusClockRef.current += delta;
    if (autofocusClockRef.current >= 0.2) {
      autofocusClockRef.current = 0;
      const focusRaycaster = autofocusRaycasterRef.current;
      cam.updateMatrixWorld();
      focusRaycaster.setFromCamera(CENTER_SCREEN_UV, cam);
      focusRaycaster.far = 90;

      const focusTargets = autofocusTargetsRef.current;
      focusTargets.length = 0;
      for (let i = 0; i < interactableRootsRef.current.length; i += 1) {
        focusTargets.push(interactableRootsRef.current[i]);
      }
      for (let i = 0; i < collidersRef.current.length; i += 1) {
        focusTargets.push(collidersRef.current[i]);
      }
      const focusFloorLimit = Math.min(floorsRef.current.length, 32);
      for (let i = 0; i < focusFloorLimit; i += 1) {
        focusTargets.push(floorsRef.current[i]);
      }

      let focusDistance = 0;
      if (focusTargets.length > 0) {
        const focusHits = focusRaycaster.intersectObjects(focusTargets, true);
        for (let i = 0; i < focusHits.length; i += 1) {
          if (focusHits[i].distance > 0.25) {
            focusDistance = focusHits[i].distance;
            break;
          }
        }
      }

      if (focusDistance > 0) {
        publishOpticalFocus(focusDistance, true);
      } else {
        publishOpticalFocus(34, false);
      }
    }

    watchdogClockRef.current += delta;
    if (watchdogClockRef.current >= 0.25) {
      watchdogClockRef.current = 0;
      if (
        (collidersRef.current.length === 0 || floorsRef.current.length === 0 || interactableRootsRef.current.length === 0) &&
        scene.children.length > 2
      ) {
        interactableRootsRef.current = collectInteractableMeshes(scene);
        collidersRef.current = collectCollisionMeshes(scene);
        floorsRef.current = collectFloorMeshes(scene);
      }
    }
  });

  return (
    <>
      <PerspectiveCamera
        ref={cameraRef}
        makeDefault
        fov={55}
        near={0.1}
        far={300}
        position={[0, PLAYER_EYE_HEIGHT, -29.5]}
        rotation={[INITIAL_PITCH, INITIAL_YAW, 0]}
      />
      <FootstepDecalTrail
        heightAt={(x, z) =>
          floorForPosition(
            x,
            z,
            floorsRef.current,
            basePositionRef.current.y - currentEyeHeightRef.current,
            isInterior,
            coastalApronRef.current,
          )
        }
      />
    </>
  );
}
