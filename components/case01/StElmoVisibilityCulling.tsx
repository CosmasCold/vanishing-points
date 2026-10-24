"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";

interface TrackedCullableMesh {
  mesh: THREE.Mesh;
  boundingSphere: THREE.Sphere;
  initialVisible: boolean;
  initialCastShadow: boolean;
}

const MAX_VISIBILITY_DISTANCE = 85;
const DISTANCE_PADDING = 1.6;
const SCAN_DELAYS_MS = [0, 1500, 3500, 6000] as const;
const METRICS_INTERVAL_SECONDS = 0.25;

function isFoliageMesh(node: THREE.Object3D): node is THREE.Mesh {
  if (!(node instanceof THREE.Mesh) || node instanceof THREE.InstancedMesh) {
    return false;
  }

  const name = node.name.toLowerCase();
  const data = node.userData ?? {};

  return (
    data.isFoliage === true ||
    data.stElmoCoastalTree === true ||
    data.stElmoUnderstoryFoliage === true ||
    name.includes("tree") ||
    name.includes("bush") ||
    name.includes("fern") ||
    name.includes("weed") ||
    name.includes("grass") ||
    name.includes("litter") ||
    name.includes("debris") ||
    name.includes("branch")
  );
}

function isExcludedNode(node: THREE.Object3D): boolean {
  const name = node.name.toLowerCase();
  const data = node.userData ?? {};

  return (
    name.includes("cone") ||
    name.includes("house") ||
    name.includes("lighthouse") ||
    name.includes("terrain-mesh") ||
    name.includes("collider") ||
    data.stElmoCollision === true ||
    data.stElmoCollider === true ||
    data.stElmoVegetationChunk === true ||
    data.stElmoUnderstoryChunk === true ||
    data.stElmoTreeBaseGrassChunk === true
  );
}

function getWorldBoundingSphere(mesh: THREE.Mesh): THREE.Sphere | null {
  const geometry = mesh.geometry;
  if (!geometry) return null;

  if (!geometry.boundingSphere) {
    geometry.computeBoundingSphere();
  }

  const localSphere = geometry.boundingSphere;
  if (!localSphere || !Number.isFinite(localSphere.radius)) return null;

  mesh.updateWorldMatrix(true, false);

  const center = localSphere.center.clone().applyMatrix4(mesh.matrixWorld);
  const scale = new THREE.Vector3().setFromMatrixScale(mesh.matrixWorld);
  const maxScale = Math.max(Math.abs(scale.x), Math.abs(scale.y), Math.abs(scale.z));

  return new THREE.Sphere(
    center,
    Math.max(0, localSphere.radius * maxScale * DISTANCE_PADDING),
  );
}

export function StElmoVisibilityCulling() {
  const { scene, camera } = useThree();

  const trackedRef = useRef<TrackedCullableMesh[]>([]);
  const dirtyRef = useRef(true);
  const lastCameraPositionRef = useRef(new THREE.Vector3(Number.POSITIVE_INFINITY, 0, 0));
  const cameraWorldPositionRef = useRef(new THREE.Vector3());
  const metricsTimerRef = useRef(0);
  const scanTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  // Store the most‑recent metric snapshot for early‑exit updates.
  const lastMetricsRef = useRef({
    tracked: 0,
    visible: 0,
    culled: 0,
    ratio: 1,
    shadowCasters: 0,
    lastUpdate: 0,
  });

  useEffect(() => {
    let disposed = false;

    const scan = () => {
      if (disposed) return;

      scene.updateMatrixWorld(true);

      const previous = new Map(
        trackedRef.current.map((item) => [item.mesh.uuid, item]),
      );
      const next: TrackedCullableMesh[] = [];

      scene.traverse((node) => {
        if (node instanceof THREE.InstancedMesh) {
          node.frustumCulled = true;
          if (!node.geometry.boundingSphere) {
            node.geometry.computeBoundingSphere();
          }
          if (!node.boundingSphere) {
            node.computeBoundingSphere();
          }
        }

        if (!isFoliageMesh(node) || isExcludedNode(node)) return;

        node.frustumCulled = true;
        const prior = previous.get(node.uuid);
        const boundingSphere = getWorldBoundingSphere(node);
        if (!boundingSphere) return;

        next.push({
          mesh: node,
          boundingSphere,
          initialVisible: prior?.initialVisible ?? node.visible,
          initialCastShadow: prior?.initialCastShadow ?? node.castShadow,
        });
      });

      // Restore objects that are no longer managed by this culler.
      const nextIds = new Set(next.map((item) => item.mesh.uuid));
      for (const old of trackedRef.current) {
        if (!nextIds.has(old.mesh.uuid)) {
          old.mesh.visible = old.initialVisible;
          old.mesh.castShadow = old.initialCastShadow;
        }
      }

      trackedRef.current = next;
      dirtyRef.current = true;
    };

    SCAN_DELAYS_MS.forEach((delay) => {
      const timer = setTimeout(scan, delay);
      scanTimersRef.current.push(timer);
    });

    return () => {
      disposed = true;
      for (const timer of scanTimersRef.current) clearTimeout(timer);
      scanTimersRef.current = [];

      for (const item of trackedRef.current) {
        item.mesh.visible = item.initialVisible;
        item.mesh.castShadow = item.initialCastShadow;
      }
      trackedRef.current = [];
    };
  }, [scene]);

  useFrame((_, delta) => {
    if (typeof window !== "undefined" && (window as any).__disableCullingUpdates === true) return;
    const tracked = trackedRef.current;
    if (tracked.length === 0) return;

    camera.updateWorldMatrix(true, false);
    const cameraPosition = cameraWorldPositionRef.current.setFromMatrixPosition(
      camera.matrixWorld,
    );

    const cameraMoved =
      cameraPosition.distanceToSquared(lastCameraPositionRef.current) > 0.01;

    // Skip visibility calculations when nothing changed to save CPU.
    if (!dirtyRef.current && !cameraMoved) {
      metricsTimerRef.current += delta;
      // Emit metrics periodically even when skipping.
      if (metricsTimerRef.current >= METRICS_INTERVAL_SECONDS) {
        // Update metrics using the last stored snapshot.
        if (typeof window !== "undefined") {
          const target = window as Window & {
            __stElmoCullingMetrics?: Record<string, unknown>;
          };
          target.__stElmoCullingMetrics = {
            ...(target.__stElmoCullingMetrics ?? {}),
            tracked: lastMetricsRef.current.tracked,
            visible: lastMetricsRef.current.visible,
            culled: lastMetricsRef.current.culled,
            ratio: lastMetricsRef.current.ratio,
            shadowCasters: lastMetricsRef.current.shadowCasters,
            maxVisibilityDistance: MAX_VISIBILITY_DISTANCE,
            lastUpdate: Date.now(),
          };
        }
        metricsTimerRef.current = 0;
      }
      return;
    }


    let visibleCount = 0;
    let culledCount = 0;
    let shadowCasterCount = 0;

    for (const item of tracked) {
      const { mesh, boundingSphere } = item;
      const distanceSq = cameraPosition.distanceToSquared(boundingSphere.center);
      const maxDistance = MAX_VISIBILITY_DISTANCE + boundingSphere.radius;
      const withinDistance = distanceSq <= maxDistance * maxDistance;
      const shouldBeVisible = item.initialVisible && withinDistance;

      mesh.visible = shouldBeVisible;
      // The vegetation manager owns instanced-vegetation shadow policy.
      // Standalone meshes retain their authored shadow-casting state.
      mesh.castShadow = item.initialCastShadow;

      if (shouldBeVisible) visibleCount += 1;
      else culledCount += 1;
      if (shouldBeVisible && mesh.castShadow) shadowCasterCount += 1;
    }

    lastCameraPositionRef.current.copy(cameraPosition);
    dirtyRef.current = false;
    metricsTimerRef.current = 0;
// Store snapshot for early‑exit metric emission
lastMetricsRef.current = {
  tracked: tracked.length,
  visible: visibleCount,
  culled: culledCount,
  ratio: tracked.length > 0 ? visibleCount / tracked.length : 1,
  shadowCasters: shadowCasterCount,
  lastUpdate: Date.now(),
};
    if (typeof window !== "undefined") {
      const target = window as Window & {
        __stElmoCullingMetrics?: Record<string, unknown>;
      };
      target.__stElmoCullingMetrics = {
        ...(target.__stElmoCullingMetrics ?? {}),
        tracked: tracked.length,
        visible: visibleCount,
        culled: culledCount,
        ratio: tracked.length > 0 ? visibleCount / tracked.length : 1,
        shadowCasters: shadowCasterCount,
        cameraPosition: {
          x: Number(cameraPosition.x.toFixed(2)),
          y: Number(cameraPosition.y.toFixed(2)),
          z: Number(cameraPosition.z.toFixed(2)),
        },
        maxVisibilityDistance: MAX_VISIBILITY_DISTANCE,
      };
    }
  });

  return null;
}
