"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { PerspectiveCamera } from "@react-three/drei";
import * as THREE from "three";
import { ST_ELMO_SITE, TOWER } from "./StElmoEnvironment";

interface StElmoCameraProps {
  onInteractableChange: (id: string | null) => void;
  onInteract: (id: string) => void;
  inputBlocked?: boolean;
}

const PLAYER_RADIUS = 0.38;
const PLAYER_EYE_HEIGHT = 2.85;
const PLAYER_CROUCH_HEIGHT = 1.60;
const MOVE_SPEED = 4.5;

// Match the actual 60 x 80 site plane. The north limit is the headland edge,
// while the east/west/south limits simply keep the player on the physical site.
const GROUND_MIN_X = -29;
const GROUND_MAX_X = 29;
const GROUND_MIN_Z = -39;
const GROUND_MAX_Z = 18;

function collectHouseMeshes(scene: THREE.Scene, kind: "wall" | "floor"): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];

  scene.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;

    const isHouseAsset =
      node.userData.stElmoAssetKind === "house" ||
      node.userData?.extras?.stElmoAssetKind === "house";
    if (!isHouseAsset) return;

    const collidable =
      node.userData.stElmoCollision === true ||
      node.userData?.extras?.stElmoCollision === true;
    if (!collidable) return;

    const isFloor =
      node.userData.stElmoFloor === true ||
      node.userData?.extras?.stElmoFloor === true;

    if (kind === "floor") {
      // Use the complete cottage collision geometry for vertical floor
      // sampling. Upward-facing faces are filtered by floorFromAssetMeshes.
      meshes.push(node);
    } else {
      // Use ALL cottage geometry for horizontal blocking. The ray is cast at
      // chest height, so normal floor surfaces are below it. This also catches
      // doors and interior partitions whose donor names are inconsistent.
      meshes.push(node);
    }

    void isFloor;
  });

  return meshes;
}

function horizontalAssetCollision(
  origin: THREE.Vector3,
  delta: THREE.Vector3,
  colliders: THREE.Mesh[],
) {
  if (!colliders.length || delta.lengthSq() < 0.000001) return null;

  const distance = delta.length();
  const direction = delta.clone().normalize();
  const right = new THREE.Vector3(-direction.z, 0, direction.x);
  const forward = direction.clone();
  const raycaster = new THREE.Raycaster();
  const hitDistances: number[] = [];

  // Sweep the player's body vertically rather than trusting one waist-height
  // ray. The donor has inconsistent object naming, and several walls/doors
  // have openings or geometry that does not intersect exactly at one height.
  const bodyHeights = [0.18, 0.55, 0.95, 1.35, 1.75, 2.15];
  const lateralOffsets = [0, PLAYER_RADIUS * 0.7, -PLAYER_RADIUS * 0.7];

  for (const height of bodyHeights) {
    for (const lateral of lateralOffsets) {
      const rayOrigin = origin.clone()
        .setY(origin.y - 0.65 + height)
        .addScaledVector(right, lateral);
      raycaster.set(rayOrigin, forward);
      raycaster.near = 0;
      raycaster.far = distance + PLAYER_RADIUS + 0.08;

      const hits = raycaster.intersectObjects(colliders, true);
      for (const hit of hits) {
        if (hit.distance < 0) continue;
        hitDistances.push(hit.distance);
      }
    }
  }

  if (!hitDistances.length) return null;
  return Math.min(...hitDistances);
}

function floorFromAssetMeshes(
  origin: THREE.Vector3,
  colliders: THREE.Mesh[],
  currentFloor: number,
) {
  if (!colliders.length) return currentFloor;

  // Only accept surfaces whose world-space normal points upward. The previous
  // version treated every ray hit as a floor, so the underside of the cottage
  // floor and other architectural faces could become the player's Y plane.
  // That is what produced the sinking effect.
  const raycaster = new THREE.Raycaster(
    new THREE.Vector3(origin.x, Math.max(origin.y + 3.0, 12), origin.z),
    new THREE.Vector3(0, -1, 0),
  );
  raycaster.near = 0;
  raycaster.far = 20;

  const hits = raycaster.intersectObjects(colliders, true);
  // Sample a walkable surface on either side of the player's current level.
  // The previous implementation used Math.max(), which made the floor
  // effectively one-way: once the player was upstairs, a lower stair tread
  // could never become the selected floor. That is why descending required
  // crouching.
  const minReachableFloor = currentFloor - 1.25;
  const maxReachableFloor = currentFloor + 1.25;
  let highestAbove = currentFloor;
  let lowestBelow = currentFloor;
  let foundAbove = false;
  let foundBelow = false;

  for (const hit of hits) {
    if (!hit.face) continue;

    const normal = hit.face.normal.clone();
    normal.transformDirection(hit.object.matrixWorld);
    if (normal.y < 0.55) continue;

    const y = hit.point.y;
    if (y < -0.15 || y < minReachableFloor || y > maxReachableFloor) continue;

    if (y > currentFloor + 0.035) {
      if (!foundAbove || y > highestAbove) highestAbove = y;
      foundAbove = true;
    } else if (y < currentFloor - 0.035) {
      if (!foundBelow || y > lowestBelow) lowestBelow = y;
      foundBelow = true;
    }
  }

  if (foundAbove) return highestAbove;
  if (foundBelow) return lowestBelow;
  return currentFloor;
}

function resolveWalls(
  scene: THREE.Scene,
  x: number,
  z: number,
  currentFloor: number,
  targetFloor: number,
  assetWalls: THREE.Mesh[],
) {
  let nx = THREE.MathUtils.clamp(x, GROUND_MIN_X, GROUND_MAX_X);
  let nz = THREE.MathUtils.clamp(z, GROUND_MIN_Z, GROUND_MAX_Z);

  const dxTower = nx - TOWER.centerX;
  const dzTower = nz - TOWER.centerZ;
  const towerDist = Math.hypot(dxTower, dzTower);
  const towerInteriorRadius = TOWER.shaftRadius - PLAYER_RADIUS - 0.05;

  if (towerDist < TOWER.shaftRadius + PLAYER_RADIUS) {
    const enteringFromSouth = nz < TOWER.centerZ - 2.5 && Math.abs(nx) < 1.5;
    if (towerDist > towerInteriorRadius && !enteringFromSouth) {
      const d = towerDist || 1;
      nx = TOWER.centerX + (dxTower / d) * towerInteriorRadius;
      nz = TOWER.centerZ + (dzTower / d) * towerInteriorRadius;
    }
  }

  const movement = new THREE.Vector3(nx - x, 0, nz - z);
  if (movement.lengthSq() > 0.000001) {
    const origin = new THREE.Vector3(x, currentFloor + 0.65, z);
    const hitDistance = horizontalAssetCollision(origin, movement, assetWalls);

    if (hitDistance !== null) {
      const stepUp = targetFloor - currentFloor;

      // A stair riser is allowed to be crossed when the destination has a
      // legitimate walkable surface above the current one. Ordinary walls,
      // doors and partitions remain solid.
      const climbingStairs = stepUp > 0.035 && stepUp <= 0.42;

      if (!climbingStairs) {
        const safe = Math.max(0, hitDistance - PLAYER_RADIUS - 0.025);
        const direction = movement.clone().normalize();
        nx = x + direction.x * safe;
        nz = z + direction.z * safe;
      }
    }
  }

  return { x: nx, z: nz };
}

function floorForPosition(x: number, z: number, currentY = 0, assetFloors: THREE.Mesh[] = []): number {
  const towerDx = x - TOWER.centerX;
  const towerDz = z - TOWER.centerZ;
  const towerDist = Math.hypot(towerDx, towerDz);
  if (towerDist < TOWER.shaftRadius - 0.35) {
    if (towerDist < 0.75) return Math.max(0.05, currentY);
    let angle = Math.atan2(towerDx, -towerDz);
    if (angle < 0) angle += Math.PI * 2;
    const currentProgress = THREE.MathUtils.clamp((currentY - 0.12) / (TOWER.galleryY - 0.35), 0, 1);
    const expectedAngle = currentProgress * Math.PI * 2;
    const candidates = [angle - Math.PI * 2, angle, angle + Math.PI * 2];
    let bestAngle = candidates[0];
    let bestDistance = Math.abs(candidates[0] - expectedAngle);
    for (let i = 1; i < candidates.length; i += 1) {
      const candidateDistance = Math.abs(candidates[i] - expectedAngle);
      if (candidateDistance < bestDistance) {
        bestAngle = candidates[i];
        bestDistance = candidateDistance;
      }
    }
    const progress = THREE.MathUtils.clamp(bestAngle / (Math.PI * 2), 0, 1);
    return 0.12 + progress * (TOWER.galleryY - 0.35);
  }

  // For the donor house, use the actual floor/stair meshes exported with the
  // model. This makes the staircase define the floor transition instead of a
  // guessed rectangle in world space.
  if (x > -22 && x < 22 && z > -23 && z < 13) {
    return floorFromAssetMeshes(new THREE.Vector3(x, Math.max(currentY + 2, 6), z), assetFloors, currentY);
  }

  return 0;
}

export default function StElmoCamera({ onInteractableChange, onInteract, inputBlocked = false }: StElmoCameraProps) {
  const cameraRef = useRef<THREE.PerspectiveCamera>(null);
  const raycasterRef = useRef(new THREE.Raycaster());
  const currentInteractableRef = useRef<string | null>(null);
  const interactRef = useRef(onInteract);
  const interactionClockRef = useRef(0);
  const keysRef = useRef<Record<string, boolean>>({});
  const yawRef = useRef(0);
  const pitchRef = useRef(0.035);
  const mouseDeltaRef = useRef({ x: 0, y: 0 });
  const velocityRef = useRef(new THREE.Vector2());
  const { gl, scene } = useThree();
  const assetWallsRef = useRef<THREE.Mesh[]>([]);
  const assetFloorsRef = useRef<THREE.Mesh[]>([]);
  const colliderScanClockRef = useRef(0);

  useEffect(() => { interactRef.current = onInteract; }, [onInteract]);

  useEffect(() => {
    const keys = keysRef.current;
    const canvas = gl.domElement;
    const onMouseDown = (event: MouseEvent) => {
      if (inputBlocked || event.button !== 0) return;
      if (document.pointerLockElement === canvas) {
        const target = currentInteractableRef.current;
        if (target) { event.preventDefault(); interactRef.current(target); }
        return;
      }
      void canvas.requestPointerLock();
    };
    const onContextMenu = (event: MouseEvent) => {
      if (document.pointerLockElement === canvas) { event.preventDefault(); document.exitPointerLock(); }
    };
    const onMouseMove = (event: MouseEvent) => {
      if (inputBlocked || document.pointerLockElement !== canvas) return;
      mouseDeltaRef.current.x += event.movementX;
      mouseDeltaRef.current.y += event.movementY;
    };
    const onKeyDown = (event: KeyboardEvent) => { if (!inputBlocked) keys[event.code] = true; };
    const onKeyUp = (event: KeyboardEvent) => { keys[event.code] = false; };
    const clearKeys = () => Object.keys(keys).forEach((key) => { keys[key] = false; });

    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("contextmenu", onContextMenu);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", clearKeys);
    return () => {
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("contextmenu", onContextMenu);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clearKeys);
      if (document.pointerLockElement === canvas) document.exitPointerLock();
    };
  }, [gl, inputBlocked]);

  useFrame((_, delta) => {
    const cam = cameraRef.current;
    if (!cam) return;
    const frameDelta = Math.min(delta, 0.05);

    colliderScanClockRef.current -= frameDelta;
    if (colliderScanClockRef.current <= 0) {
      assetWallsRef.current = collectHouseMeshes(scene, "wall");
      assetFloorsRef.current = collectHouseMeshes(scene, "floor");
      colliderScanClockRef.current = 0.5;
    }

    if (!inputBlocked) {
      const mouseDelta = mouseDeltaRef.current;
      if (mouseDelta.x || mouseDelta.y) {
        yawRef.current -= mouseDelta.x * 0.0022;
        pitchRef.current -= mouseDelta.y * 0.0022;
        pitchRef.current = THREE.MathUtils.clamp(pitchRef.current, -THREE.MathUtils.degToRad(84), THREE.MathUtils.degToRad(84));
        mouseDelta.x = 0;
        mouseDelta.y = 0;
      }

      const keys = keysRef.current;
      const forward = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
      const strafe = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
      let targetForward = forward;
      let targetStrafe = strafe;
      const inputLength = Math.hypot(targetForward, targetStrafe) || 1;
      targetForward /= inputLength;
      targetStrafe /= inputLength;

      const velocity = velocityRef.current;
      const acceleration = forward || strafe ? 16 : 20;
      const smoothing = 1 - Math.exp(-acceleration * frameDelta);
      velocity.x = THREE.MathUtils.lerp(velocity.x, targetStrafe * MOVE_SPEED, smoothing);
      velocity.y = THREE.MathUtils.lerp(velocity.y, targetForward * MOVE_SPEED, smoothing);
      if (!forward && !strafe && velocity.lengthSq() < 0.0004) velocity.set(0, 0);

      if (velocity.lengthSq() > 0.000001) {
        const yaw = yawRef.current;
        const dx = (-Math.sin(yaw) * velocity.y + Math.cos(yaw) * velocity.x) * frameDelta;
        const dz = (-Math.cos(yaw) * velocity.y - Math.sin(yaw) * velocity.x) * frameDelta;
        const targetX = cam.position.x + dx;
        const targetZ = cam.position.z + dz;
        const oldFloor = floorForPosition(cam.position.x, cam.position.z, cam.position.y - PLAYER_EYE_HEIGHT, assetFloorsRef.current);
        const targetFloor = floorForPosition(targetX, targetZ, cam.position.y - PLAYER_EYE_HEIGHT, assetFloorsRef.current);
        const resolved = resolveWalls(
          scene,
          targetX,
          targetZ,
          oldFloor,
          targetFloor,
          assetWallsRef.current,
        );
        cam.position.x = resolved.x;
        cam.position.z = resolved.z;
        const floorY = floorForPosition(cam.position.x, cam.position.z, cam.position.y - PLAYER_EYE_HEIGHT, assetFloorsRef.current);
        const crouching = keys.ShiftLeft || keys.ShiftRight;
        const eyeHeight = floorY + (crouching ? PLAYER_CROUCH_HEIGHT : PLAYER_EYE_HEIGHT);
        const blend = 1 - Math.exp(-18 * frameDelta);
        cam.position.y = THREE.MathUtils.lerp(cam.position.y, eyeHeight, blend);
      } else {
        const floorY = floorForPosition(cam.position.x, cam.position.z, cam.position.y - PLAYER_EYE_HEIGHT, assetFloorsRef.current);
        const crouching = keys.ShiftLeft || keys.ShiftRight;
        const eyeHeight = floorY + (crouching ? PLAYER_CROUCH_HEIGHT : PLAYER_EYE_HEIGHT);
        cam.position.y = THREE.MathUtils.lerp(cam.position.y, eyeHeight, 1 - Math.exp(-18 * frameDelta));
      }
    }

    cam.rotation.order = "YXZ";
    cam.rotation.y = yawRef.current;
    cam.rotation.x = pitchRef.current;
    cam.rotation.z = 0;

    interactionClockRef.current += delta;
    if (interactionClockRef.current >= 0.1) {
      interactionClockRef.current = 0;
      const raycaster = raycasterRef.current;
      raycaster.setFromCamera(new THREE.Vector2(0, 0), cam);
      const roots: THREE.Object3D[] = [];
      scene.traverse((node) => { if (typeof node.userData.interactable === "string") roots.push(node); });
      const hits = raycaster.intersectObjects(roots, true);
      let nextTarget: string | null = null;
      for (const hit of hits) {
        if (hit.distance > 3.5) continue;
        let node: THREE.Object3D | null = hit.object;
        while (node) {
          const id = node.userData.interactable;
          if (typeof id === "string") { nextTarget = id; break; }
          node = node.parent;
        }
        if (nextTarget) break;
      }
      if (nextTarget !== currentInteractableRef.current) {
        currentInteractableRef.current = nextTarget;
        onInteractableChange(nextTarget);
      }
    }
  });

  return <PerspectiveCamera ref={cameraRef} makeDefault fov={52} near={0.1} far={150} position={[ST_ELMO_SITE.arrival[0], PLAYER_EYE_HEIGHT, ST_ELMO_SITE.arrival[2]]} />;
}
