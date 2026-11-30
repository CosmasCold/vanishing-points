"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useThree, addAfterEffect } from "@react-three/fiber";
import * as THREE from "three";
import { voronRegionName } from "./voronLayout";
import { isVoronPerfEnabled, voronProfiler, VoronProfilerSnapshot } from "./perf/voronProfiler";
import { VORON_SECTORS } from "./perf/voronSectors";

export type VoronPerfData = VoronProfilerSnapshot;

const INITIAL_PERF: VoronPerfData = {
  enabled: false,
  fps: 0,
  frameMs: 0,
  avgFps: 0,
  avgFrameMs: 0,
  medianMs: 0,
  p95Ms: 0,
  p99Ms: 0,
  worstStallMs: 0,
  maxSpikeMs: 0,
  slowFramesCount: 0,
  sampleCount: 0,
  drawCalls: 0,
  triangles: 0,
  geometries: 0,
  textures: 0,
  programs: 0,
  baselinePrograms: 0,
  programGrowth: 0,
  estimatedGpuMB: null,
  heap: "N/A",
  zone: "Checkpoint Approach",
  phaseState: "Steady State",
  sceneLoadMs: null,
  initCosts: {},
  flashlightOn: null,
  flashlightCompare: { on: null, off: null },
};

let currentPerfData = INITIAL_PERF;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): VoronPerfData {
  return currentPerfData;
}

export function getVoronPerfSnapshot(): VoronPerfData {
  return currentPerfData;
}

if (typeof window !== "undefined") {
  (window as unknown as Record<string, unknown>).__voronGetPerfSnapshot = getVoronPerfSnapshot;
}

function publish(update: Partial<VoronPerfData>) {
  currentPerfData = { ...currentPerfData, ...update };
  listeners.forEach((l) => l());
}

export function useVoronPerfData(): VoronPerfData {
  return useSyncExternalStore(subscribe, getSnapshot, () => INITIAL_PERF);
}

export function VoronPerfCollector({ isTransitioning = false }: { isTransitioning?: boolean }) {
  const { gl, camera, scene } = useThree();
  const lastFrameTimeRef = useRef<number | null>(null);
  const lastPublishTimeRef = useRef<number | null>(null);
  const totalFramesRef = useRef(0);
  const flashlightRef = useRef<THREE.SpotLight | null>(null);

  useEffect(() => {
    if (!isVoronPerfEnabled()) return;
    if (typeof window !== "undefined") {
      const w = window as unknown as Record<string, unknown>;
      w.__voronScene = scene;
      w.__voronGl = gl;
      w.__voronActiveCamera = camera;
      w.__voronThree = THREE;
      w.__voronPerf = {
        snapshot: getVoronPerfSnapshot,
        audit: () => voronProfiler.runAudit(scene, gl),
        reset: () => voronProfiler.resetStats(),
        sectors: VORON_SECTORS,
      };
    }
    return () => {
      const w = window as unknown as Record<string, unknown>;
      delete w.__voronScene;
      delete w.__voronGl;
      delete w.__voronActiveCamera;
      delete w.__voronThree;
      delete w.__voronPerf;
    };
  }, [gl, scene]);

  useEffect(() => {
    if (!isVoronPerfEnabled()) return;
    const originalAutoReset = gl.info.autoReset;
    gl.info.autoReset = false;
    let audited = false;

    const unsubscribe = addAfterEffect(() => {
      const now = performance.now();
      // WebGLInfo accumulates every renderer pass since reset: shadow maps,
      // the main scene, and composer draws. These are submission totals, not
      // main-scene-only geometry or GPU time.
      const calls = gl.info.render.calls;
      const triangles = gl.info.render.triangles;
      const programs = gl.info.programs?.length ?? 0;
      gl.info.reset();

      if (lastFrameTimeRef.current === null) {
        lastFrameTimeRef.current = now;
        lastPublishTimeRef.current = now;
        return;
      }

      const frameDt = now - lastFrameTimeRef.current;
      lastFrameTimeRef.current = now;
      totalFramesRef.current += 1;

      let flashlightOn: boolean | null = null;
      const spot = flashlightRef.current ??
        (scene.getObjectByProperty("isSpotLight", true) as THREE.SpotLight | undefined);
      if (spot) flashlightRef.current = spot;
      if (spot) flashlightOn = spot.visible && spot.intensity > 0.05;

      voronProfiler.recordFrame(frameDt, programs, flashlightOn, calls, triangles);
      if (!audited && totalFramesRef.current >= 10) {
        audited = true;
        voronProfiler.runAudit(scene, gl);
      }

      const elapsed = now - (lastPublishTimeRef.current ?? now);
      if (elapsed < 200) return;

      const perfWithMem = performance as Performance & { memory?: { usedJSHeapSize?: number } };
      const heapSize = perfWithMem.memory?.usedJSHeapSize;
      const detectedZone = voronRegionName(camera.position.x, camera.position.z, camera.position.y - 1.7);
      const stats = voronProfiler.computePercentiles(programs);

      publish({
        enabled: true,
        fps: Math.round(stats.avgFps),
        frameMs: stats.avgFrameMs,
        maxSpikeMs: stats.worstStallMs,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
        programs,
        heap: heapSize ? `${(heapSize / (1024 * 1024)).toFixed(1)} MB` : "N/A",
        zone: detectedZone,
        phaseState: isTransitioning ? "Zone Transition" : "Steady State",
        flashlightOn,
        ...stats,
      });

      lastPublishTimeRef.current = now;
    });

    return () => {
      unsubscribe();
      gl.info.autoReset = originalAutoReset;
    };
  }, [gl, camera, scene, isTransitioning]);

  return null;
}
