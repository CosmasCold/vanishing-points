"use client";

import React, { useEffect, useRef, useSyncExternalStore } from "react";
import { useThree, addAfterEffect } from "@react-three/fiber";
import * as THREE from "three";

// Track number of mounted collectors and preserve original autoReset state.
let collectorCount = 0;
let originalAutoReset: boolean | undefined;

export interface PerfData {
  fps: number;
  frameMs: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  heap: string;
  understoryMeshes: number;
  understoryInstances: number;
}

const INITIAL_PERF_DATA: PerfData = {
  fps: 0,
  frameMs: 0,
  drawCalls: 0,
  triangles: 0,
  geometries: 0,
  textures: 0,
  heap: "N/A",
  understoryMeshes: 0,
  understoryInstances: 0,
};

let currentData = INITIAL_PERF_DATA;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return currentData;
}

export function getPerfSnapshot(): PerfData {
  return currentData;
}

if (typeof window !== "undefined") {
  (window as unknown as { __stElmoGetPerfSnapshot?: () => PerfData }).__stElmoGetPerfSnapshot = getPerfSnapshot;
}

function publish(update: Partial<PerfData>) {
  currentData = { ...currentData, ...update };
  listeners.forEach((listener) => listener());
}

/** Compatibility wrapper; context is no longer required. */
export function PerfProvider({ children }: React.PropsWithChildren) {
  return <>{children}</>;
}

export function usePerfData(): PerfData {
  return useSyncExternalStore(subscribe, getSnapshot, () => INITIAL_PERF_DATA);
}

/** Mount this component inside the R3F Canvas. */
export function StElmoPerfCollector() {
  const { gl, scene } = useThree();
  const lastSampleTimeRef = useRef<number | null>(null);
  const frameCountRef = useRef(0);

  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      let meshes = 0;
      let instances = 0;

      scene.traverse((object) => {
        const candidate = object as THREE.InstancedMesh;
        if (
          candidate.isInstancedMesh &&
          candidate.userData?.stElmoUnderstoryChunk === true
        ) {
          meshes += 1;
          instances += candidate.count;
        }
      });

      publish({
        understoryMeshes: meshes,
        understoryInstances: instances,
      });
    });

    return () => cancelAnimationFrame(rafId);
  }, [scene]);

  useEffect(() => {
    // Guard against multiple collectors manipulating autoReset.
    let isPrimary = false;
    if (collectorCount === 0) {
      // Capture the original autoReset value on first mount.
      originalAutoReset = gl.info.autoReset;
      gl.info.autoReset = false;
      isPrimary = true;
    }
    collectorCount++;

    // addAfterEffect runs after all renders and post‑processing passes.
    const unsubscribe = addAfterEffect(() => {
      const now = performance.now();
      const calls = gl.info.render.calls;
      const triangles = gl.info.render.triangles;

      // Reset after sampling so next frame starts from zero.
      gl.info.reset();

      if (lastSampleTimeRef.current === null) {
        lastSampleTimeRef.current = now;
        frameCountRef.current = 0;
        return;
      }

      frameCountRef.current += 1;
      const elapsed = now - lastSampleTimeRef.current;
      if (elapsed < 250) return;

      const heapSize = (performance as Performance & {
        memory?: { usedJSHeapSize?: number };
      }).memory?.usedJSHeapSize;

      publish({
        fps: Math.round((frameCountRef.current / elapsed) * 1000),
        frameMs: elapsed / Math.max(1, frameCountRef.current),
        drawCalls: calls,
        triangles: triangles,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
        heap: heapSize ? `${(heapSize / (1024 * 1024)).toFixed(1)} MB` : "N/A",
      });

      lastSampleTimeRef.current = now;
      frameCountRef.current = 0;
    });

    return () => {
      // Cleanup: unsubscribe and restore original autoReset if this was the primary collector.
      unsubscribe();
      collectorCount--;
      if (isPrimary && originalAutoReset !== undefined) {
        gl.info.autoReset = originalAutoReset;
      }
    };
  }, [gl]);

  return null;
}

export default PerfProvider;