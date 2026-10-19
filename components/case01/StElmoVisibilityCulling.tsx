
"use client";

import { useRef, useEffect } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { DEFAULT_FLASHLIGHT_CONFIG } from "./FlashlightRig";

interface TrackedCullableMesh {
  mesh: THREE.InstancedMesh | THREE.Mesh;
  center: THREE.Vector3;
  boundingRadius: number;
  boundingSphere: THREE.Sphere;
  initialCastShadow: boolean;
}

/**
 * ST. ELMO DYNAMIC SHADOW & VISIBILITY CULLING
 *
 * Runs inside the animate() / useFrame loop:
 * 1. FRUSTUM & DISTANCE CULLING:
 *    - Updates the player's camera frustum each frame.
 *    - Tests each foliage cluster/mesh against frustum AND enforces a strict 45-meter cutoff.
 *    - If outside frustum OR > 45 meters, sets mesh.visible = false so WebGL completely skips it.
 *
 * 2. SHADOW EXCLUSION FOR DARKNESS:
 *    - Calculates the angle between the camera forward vector and the vector to the foliage cluster.
 *    - If the cluster is outside the spotlight beam cone (angle > maxConeAngle) or > 38m,
 *      sets mesh.castShadow = false.
 *    - Only foliage clusters directly in the flashlight beam calculate shadow depth maps.
 */
declare global {
  interface Window {
    __stElmoCullingMetrics?: {
      totalTracked: number;
      visibleCount: number;
      culledCount: number;
      cullRatio: string;
      shadowCastingCount: number;
      cameraPosition: { x: number; y: number; z: number };
    };
  }
}

export function StElmoVisibilityCulling() {
  const { scene, camera, size } = useThree();
  const trackedMeshesRef = useRef<TrackedCullableMesh[]>([]);
  const lastScanTimeRef = useRef(0);
  const metricsTimeRef = useRef(0);
  const cullDirtyRef = useRef(true);
  const lastViewportWidth = useRef(-1);
  const lastViewportHeight = useRef(-1);

  // Camera-state cache. The culler only needs to recompute when the camera actually changes.
  const lastCameraPosition = useRef(new THREE.Vector3(NaN, NaN, NaN));
  const lastCameraQuaternion = useRef(new THREE.Quaternion(NaN, NaN, NaN, NaN));

  // Scratch objects to avoid GC allocation during 60fps animate loop
  const projScreenMatrix = useRef(new THREE.Matrix4());
  const frustum = useRef(new THREE.Frustum());
  const camForward = useRef(new THREE.Vector3());
  const toCluster = useRef(new THREE.Vector3());

  // Scan and discover cullable meshes in the scene
  const scanCullableMeshes = () => {
    const list: TrackedCullableMesh[] = [];

    scene.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;

      const name = (node.name || "").toLowerCase();
      const isInstanced = node instanceof THREE.InstancedMesh;
      const isFoliage =
        Boolean(node.userData?.isFoliage) ||
        Boolean(node.userData?.stElmoCoastalTree) ||
        Boolean(node.userData?.stElmoUnderstoryFoliage) ||
        name.includes("tree") ||
        name.includes("bush") ||
        name.includes("fern") ||
        name.includes("weed") ||
        name.includes("grass") ||
        name.includes("litter") ||
        name.includes("debris") ||
        name.includes("branch");

      // InstancedMeshes span across the entire island and are drawn in 1 GPU call.
      // Never cull InstancedMeshes by an origin bounding sphere.
      if (isInstanced) return;
      if (!isFoliage) return;

      // Do NOT cull the player flashlight, architecture (house, lighthouse), or terrain ground plane
      if (
        name.includes("cone") ||
        name.includes("house") ||
        name.includes("lighthouse") ||
        name.includes("terrain-mesh") ||
        name.includes("collider") ||
        node.userData.stElmoCollision
      ) {
        return;
      }

      // Compute or retrieve world-space bounding center & radius
      node.updateWorldMatrix(true, false);
      const center = new THREE.Vector3();
      let radius = 8;

      if (node.geometry) {
        if (!node.geometry.boundingSphere) {
          node.geometry.computeBoundingSphere();
        }
        if (node.geometry.boundingSphere) {
          center.copy(node.geometry.boundingSphere.center).applyMatrix4(node.matrixWorld);
          // Expand geometry bounding sphere radius by 1.6 to prevent aggressive culling
          radius = node.geometry.boundingSphere.radius * Math.max(node.scale.x, node.scale.y, node.scale.z) * 1.6;
        }
      } else {
        node.getWorldPosition(center);
      }

      // Wind-swayed vegetation should not be prematurely culled by Three.js internal frustum culling
      node.frustumCulled = false;

      // Record initial shadow capability
      const initialCastShadow =
        node.userData.stElmoOriginalCastShadow !== undefined
          ? Boolean(node.userData.stElmoOriginalCastShadow)
          : Boolean(node.castShadow);

      if (node.userData.stElmoOriginalCastShadow === undefined) {
        node.userData.stElmoOriginalCastShadow = initialCastShadow;
      }

      list.push({
        mesh: node,
        center,
        boundingRadius: radius,
        boundingSphere: new THREE.Sphere(center, radius),
        initialCastShadow,
      });
    });

    trackedMeshesRef.current = list;
    // A scan can discover lazy-loaded foliage while the camera is stationary.
    cullDirtyRef.current = true;
  };

  useEffect(() => {
    scanCullableMeshes();
    const t1 = setTimeout(scanCullableMeshes, 1500);
    const t2 = setTimeout(scanCullableMeshes, 3500);
    const t3 = setTimeout(scanCullableMeshes, 6000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [scene]);

  useFrame(({ clock }) => {
    // Periodic rescan to pick up newly added chunks or instances.
    // This remains independent from the camera-driven cull pass.
    const now = clock.getElapsedTime();
    if (now - lastScanTimeRef.current > 3.0) {
      lastScanTimeRef.current = now;
      scanCullableMeshes();
    }

    const tracked = trackedMeshesRef.current;
    if (tracked.length === 0) return;

    const camPos = camera.position;

    // Bounds are static in world space. Wind animation happens in the vertex shader,
    // so changing camera pose is the normal reason to rerun these tests.
    const cameraChanged =
      lastCameraPosition.current.x !== camPos.x ||
      lastCameraPosition.current.y !== camPos.y ||
      lastCameraPosition.current.z !== camPos.z ||
      lastCameraQuaternion.current.x !== camera.quaternion.x ||
      lastCameraQuaternion.current.y !== camera.quaternion.y ||
      lastCameraQuaternion.current.z !== camera.quaternion.z ||
      lastCameraQuaternion.current.w !== camera.quaternion.w;

    const viewportChanged =
      lastViewportWidth.current !== size.width ||
      lastViewportHeight.current !== size.height;

    const needsCull = cameraChanged || viewportChanged || cullDirtyRef.current;
    if (!needsCull) return;

    lastCameraPosition.current.copy(camPos);
    lastCameraQuaternion.current.copy(camera.quaternion);
    lastViewportWidth.current = size.width;
    lastViewportHeight.current = size.height;
    cullDirtyRef.current = false;

    // 1. Update Camera Frustum for exact screen-space visibility test
    projScreenMatrix.current.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.current.setFromProjectionMatrix(projScreenMatrix.current);

    // 2. Get Camera Forward Vector for Spotlight Beam calculation
    camera.getWorldDirection(camForward.current);

    // Thresholds:
    // Comfortable 85-meter visibility limit with safety margin to prevent any pop-in
    const MAX_VISIBILITY_DISTANCE = 85.0;
    const MAX_SHADOW_DISTANCE = DEFAULT_FLASHLIGHT_CONFIG.shadowDistance;
    const beamHalfAngle = DEFAULT_FLASHLIGHT_CONFIG.angle;
    const beamCos = Math.cos(beamHalfAngle);
    const beamSin = Math.sin(beamHalfAngle);

    let visibleCount = 0;
    let shadowCount = 0;

    for (let i = 0; i < tracked.length; i++) {
      const item = tracked[i];
      const m = item.mesh;

      // Equivalent to edgeDist <= maxDistance, but without distanceTo()/sqrt().
      const dx = item.center.x - camPos.x;
      const dy = item.center.y - camPos.y;
      const dz = item.center.z - camPos.z;
      const centerDistSq = dx * dx + dy * dy + dz * dz;
      const visibilityReach = MAX_VISIBILITY_DISTANCE + item.boundingRadius;
      const withinDistance = centerDistSq <= visibilityReach * visibilityReach;

      // STEP 1: FRUSTUM & DISTANCE CULLING WITH SAFETY PADDING
      const inFrustum = frustum.current.intersectsSphere(item.boundingSphere);
      const isVisible = inFrustum && withinDistance;

      if (m.visible !== isVisible) {
        m.visible = isVisible;
      }
      if (isVisible) visibleCount++;

      // STEP 3: SHADOW EXCLUSION FOR DARKNESS
      // Equivalent to normalize() + angleTo() + atan2(), using a dot-product cone test.
      if (item.initialCastShadow) {
        const shadowReach = MAX_SHADOW_DISTANCE + item.boundingRadius;
        const withinShadowDistance = centerDistSq <= shadowReach * shadowReach;

        if (!isVisible || !withinShadowDistance) {
          if (m.castShadow) m.castShadow = false;
        } else {
          const centerDist = Math.sqrt(Math.max(centerDistSq, 0.000001));
          const invCenterDist = 1 / centerDist;
          const directionDot =
            (dx * camForward.current.x +
              dy * camForward.current.y +
              dz * camForward.current.z) *
            invCenterDist;

          // For angularRadius = atan2(radius, centerDist):
          // cos(beam + angularRadius) = cos(beam) * cos(angularRadius)
          //                              - sin(beam) * sin(angularRadius)
          const angularHypot = Math.sqrt(centerDistSq + item.boundingRadius * item.boundingRadius);
          const cosAngularRadius = centerDist / angularHypot;
          const sinAngularRadius = item.boundingRadius / angularHypot;
          const minDirectionDot =
            beamCos * cosAngularRadius - beamSin * sinAngularRadius;

          const inSpotlightCone = directionDot >= minDirectionDot;
          if (m.castShadow !== inSpotlightCone) {
            m.castShadow = inSpotlightCone;
          }
        }
      }
      if (m.castShadow) shadowCount++;
    }

    // Diagnostics are useful during tuning, but should not allocate a new object
    // every render frame. Update them at 4 Hz instead.
    if (typeof window !== "undefined" && now - metricsTimeRef.current >= 0.25) {
      metricsTimeRef.current = now;
      window.__stElmoCullingMetrics = {
        totalTracked: tracked.length,
        visibleCount,
        culledCount: tracked.length - visibleCount,
        cullRatio: tracked.length > 0 ? ((1 - visibleCount / tracked.length) * 100).toFixed(1) + "%" : "0%",
        shadowCastingCount: shadowCount,
        cameraPosition: { x: camPos.x, y: camPos.y, z: camPos.z },
      };
    }
  });

  return null;
}

export default StElmoVisibilityCulling;
