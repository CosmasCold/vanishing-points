"use client";

import React, { useEffect, useRef, useSyncExternalStore } from "react";
import { useThree, addAfterEffect } from "@react-three/fiber";
import * as THREE from "three";

export interface ArchivePerfData {
  fps: number;
  frameMs: number;
  maxSpikeMs: number;
  slowFramesCount: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  programs: number;
  heap: string;
  zone: string;
  phaseState: string;
}

const INITIAL_ARCHIVE_PERF: ArchivePerfData = {
  fps: 0,
  frameMs: 0,
  maxSpikeMs: 0,
  slowFramesCount: 0,
  drawCalls: 0,
  triangles: 0,
  geometries: 0,
  textures: 0,
  programs: 0,
  heap: "N/A",
  zone: "Carrel 7-B",
  phaseState: "Steady State",
};

let currentPerfData = INITIAL_ARCHIVE_PERF;
const listeners = new Set<() => void>();

// Accumulation for the per-pass breakdown lives per renderer, not per effect
// closure: the effect re-subscribes whenever the active zone changes, and a
// stale wrapper/publisher pair would otherwise silently stop publishing.
type PassBucket = { calls: number; triangles: number; renders: number };
const passBucketsByRenderer = new WeakMap<THREE.WebGLRenderer, Map<string, PassBucket>>();

function passBuckets(renderer: THREE.WebGLRenderer): Map<string, PassBucket> {
  let buckets = passBucketsByRenderer.get(renderer);
  if (!buckets) {
    buckets = new Map<string, PassBucket>();
    passBucketsByRenderer.set(renderer, buckets);
  }
  return buckets;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): ArchivePerfData {
  return currentPerfData;
}

export function getArchivePerfSnapshot(): ArchivePerfData {
  return currentPerfData;
}

if (typeof window !== "undefined") {
  (window as unknown as { __archiveGetPerfSnapshot?: () => ArchivePerfData }).__archiveGetPerfSnapshot =
    getArchivePerfSnapshot;
}

function publish(update: Partial<ArchivePerfData>) {
  currentPerfData = { ...currentPerfData, ...update };
  listeners.forEach((l) => l());
}

export function useArchivePerfData(): ArchivePerfData {
  return useSyncExternalStore(subscribe, getSnapshot, () => INITIAL_ARCHIVE_PERF);
}

/** Mount this inside the R3F Canvas in ArchiveRoomBlockout. */
export function ArchivePerfCollector({
  activeZone = "Carrel 7-B",
  isTransitioning = false,
}: {
  activeZone?: string;
  isTransitioning?: boolean;
}) {
  const { gl, camera } = useThree();
  const lastSampleTimeRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number | null>(null);
  const frameCountRef = useRef(0);
  const recentDtsRef = useRef<number[]>([]);

  useEffect(() => {
    const originalAutoReset = gl.info.autoReset;
    gl.info.autoReset = false;

    // Scoped per-pass breakdown (enabled via window.__archivePerfBreakdownEnabled).
    // Categorizes render calls by active render target to attribute draw/triangle
    // submissions to main/composer, shadow maps, and other offscreen passes.
    const w = window as unknown as {
      __archivePerfBreakdownEnabled?: boolean;
      __archivePerfBreakdown?: unknown;
      __archivePerfBreakdownRaw?: unknown;
    };
    const originalRender = gl.render;
    const originalRenderBufferDirect = gl.renderBufferDirect;
    const passState = {
      get byPass() {
        return passBuckets(gl);
      },
    };
    const categorizeTarget = () => {
      const target = gl.getRenderTarget() as THREE.WebGLRenderTarget & {
        isWebGLCubeRenderTarget?: boolean;
        depthTexture?: THREE.DepthTexture;
      } | null;
      if (!target) return "screen/default";
      if ((target as any).isWebGLCubeRenderTarget) {
        return target.depthTexture ? "cube-shadow/pass" : "cube-capture/pass";
      }
      const depth = (target as any).depthTexture as THREE.DepthTexture | undefined;
      if (depth && ((depth as any).isDepthTexture || (depth as any).format)) {
        // Directional/spot shadow maps render into depth textures.
        // Heuristic: shadow map sizes are power-of-two and often square.
        const w = target.width, h = target.height;
        if (w === h && (w === 256 || w === 512 || w === 1024 || w === 2048 || w === 4096)) {
          return `shadow-map/${w}`;
        }
      }
      if ((target as any).samples > 1 || target.width === gl.domElement.width || target.height === gl.domElement.height) {
        return `color-rt/${target.width}x${target.height}`;
      }
      return `offscreen-rt/${target.width}x${target.height}`;
    };
    const winObj = typeof window !== "undefined" ? (window as unknown as Record<string, unknown>) : {};
    if (!winObj.__archiveProgramTrace) {
      winObj.__archiveProgramTrace = [];
    }

    // Attribute every actual draw submission to the render target bound at that
    // moment. renderer.info is updated inside renderBufferDirect, so this is the
    // only place where shadow-map, cube-capture and composer submissions can be
    // separated from the main colour pass without nesting ambiguity.
    const wrappedRenderBufferDirect = function (
      this: THREE.WebGLRenderer,
      ...args: Parameters<THREE.WebGLRenderer["renderBufferDirect"]>
    ) {
      const beforePrograms = gl.info.programs?.length ?? 0;
      const t0 = performance.now();
      let result: unknown;
      if (!w.__archivePerfBreakdownEnabled) {
        result = originalRenderBufferDirect.apply(this, args);
      } else {
        const key = categorizeTarget();
        const beforeCalls = gl.info.render.calls;
        const beforeTriangles = gl.info.render.triangles;
        result = originalRenderBufferDirect.apply(this, args);
        let bucket = passState.byPass.get(key);
        if (!bucket) {
          bucket = { calls: 0, triangles: 0, renders: 0 };
          passState.byPass.set(key, bucket);
        }
        bucket.calls += gl.info.render.calls - beforeCalls;
        bucket.triangles += gl.info.render.triangles - beforeTriangles;
      }
      const afterPrograms = gl.info.programs?.length ?? 0;
      if (afterPrograms > beforePrograms && (winObj.__archiveReady || winObj.__archiveWarmupComplete)) {
        const trace = ((winObj.__archiveProgramTrace as unknown[]) ??= []);
        const newProg = gl.info.programs?.[afterPrograms - 1] as {
          id?: number;
          cacheKey?: string;
          program?: { cacheKey?: string };
        } | undefined;
        const mat = args[3] as THREE.Material | undefined;
        const obj = args[4] as THREE.Object3D | undefined;
        const customKey = typeof (mat as { customProgramCacheKey?: () => string })?.customProgramCacheKey === "function"
          ? (mat as { customProgramCacheKey: () => string }).customProgramCacheKey()
          : (mat as unknown as { customProgramCacheKey?: string })?.customProgramCacheKey;
        let hier = obj?.name || "unnamed";
        let p = obj?.parent;
        while (p) {
          hier = `${p.name || p.type} > ${hier}`;
          p = p.parent;
        }
        trace.push({
          timestamp: +performance.now().toFixed(2),
          programId: newProg?.id,
          cacheKey: newProg?.program?.cacheKey ?? newProg?.cacheKey ?? "",
          material: {
            uuid: mat?.uuid,
            id: (mat as unknown as { id?: number })?.id,
            name: mat?.name,
            type: mat?.type,
            customProgramCacheKey: customKey,
            defines: mat?.defines ? { ...mat.defines } : undefined,
          },
          mesh: {
            name: obj?.name,
            uuid: obj?.uuid,
            hierarchy: hier,
          },
          zone: currentPerfData.zone,
          pass: categorizeTarget(),
          callstack: new Error().stack || "",
          blockingMs: +(performance.now() - t0).toFixed(2),
        });
      }
      return result;
    };
    gl.renderBufferDirect = wrappedRenderBufferDirect;
    // Count scene-level render entries per target so a pass's render count (e.g.
    // how many cube faces or composer stages ran) is visible alongside its draws.
    const wrappedRender = function (this: THREE.WebGLRenderer, scene: THREE.Object3D, camera: THREE.Camera) {
      if (!w.__archivePerfBreakdownEnabled) {
        return originalRender.call(this, scene, camera);
      }
      const key = categorizeTarget();
      let bucket = passState.byPass.get(key);
      if (!bucket) {
        bucket = { calls: 0, triangles: 0, renders: 0 };
        passState.byPass.set(key, bucket);
      }
      bucket.renders += 1;
      return originalRender.call(this, scene, camera);
    };
    gl.render = wrappedRender;

    const unsubscribe = addAfterEffect(() => {
      const now = performance.now();
      const calls = gl.info.render.calls;
      const triangles = gl.info.render.triangles;
      if (w.__archivePerfBreakdownEnabled && passState.byPass.size) {
        const passes = Array.from(passState.byPass.entries())
          .map(([name, v]) => ({ name, ...v }))
          .sort((a, b) => b.calls - a.calls);
        w.__archivePerfBreakdown = {
          frame: gl.info.render.frame,
          totalCalls: calls,
          totalTriangles: triangles,
          passes,
        };
        // Publication consumed the accumulation window for this frame cycle.
        passState.byPass.clear();
      }
      gl.info.reset();

      if (lastFrameTimeRef.current === null) {
        lastFrameTimeRef.current = now;
        lastSampleTimeRef.current = now;
        frameCountRef.current = 0;
        recentDtsRef.current = [];
        return;
      }

      const frameDt = now - lastFrameTimeRef.current;
      lastFrameTimeRef.current = now;
      frameCountRef.current += 1;

      recentDtsRef.current.push(frameDt);
      if (recentDtsRef.current.length > 60) {
        recentDtsRef.current.shift();
      }

      const elapsed = now - (lastSampleTimeRef.current ?? now);
      if (elapsed < 200) return; // 5Hz UI update rate keeps CPU cost under 0.05ms

      const recentDts = recentDtsRef.current;
      let maxSpike = 0;
      let slowFrames = 0;
      let sumDts = 0;
      for (let i = 0; i < recentDts.length; i++) {
        const dt = recentDts[i];
        sumDts += dt;
        if (dt > maxSpike) maxSpike = dt;
        if (dt > 25.0) slowFrames++;
      }
      const rollingAvgMs = recentDts.length > 0 ? sumDts / recentDts.length : 16.6;
      const liveFps = Math.round((frameCountRef.current / elapsed) * 1000);

      const heapSize = (performance as Performance & {
        memory?: { usedJSHeapSize?: number };
      }).memory?.usedJSHeapSize;

      // Determine zone from camera position if available
      let detectedZone = activeZone;
      const cPos = camera.position;
      if (cPos.x > 20.0 && cPos.z > 19.20) {
        detectedZone = "Stairwell";
      } else if (cPos.x > 18.0 && cPos.z < 2.0) {
        detectedZone = "Records Annex";
      } else if (cPos.x > 18.0) {
        detectedZone = "T-Junction";
      } else if (cPos.x > 4.40) {
        detectedZone = "Corridor East";
      } else if (cPos.z >= 5.85) {
        detectedZone = "Central Repository";
      } else {
        detectedZone = "Carrel 7-B";
      }

      let state = "Steady State";
      if (isTransitioning) {
        state = "Zone Transition";
      } else if ((window as unknown as { __archiveWarmingUp?: boolean }).__archiveWarmingUp) {
        state = "Shader Warmup";
      }

      publish({
        fps: liveFps,
        frameMs: +rollingAvgMs.toFixed(1),
        maxSpikeMs: +maxSpike.toFixed(1),
        slowFramesCount: slowFrames,
        drawCalls: calls,
        triangles: triangles,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
        programs: gl.info.programs?.length ?? 0,
        heap: heapSize ? `${(heapSize / (1024 * 1024)).toFixed(1)} MB` : "N/A",
        zone: detectedZone,
        phaseState: state,
      });

      lastSampleTimeRef.current = now;
      frameCountRef.current = 0;
    });

    return () => {
      unsubscribe();
      if (gl.render === wrappedRender) gl.render = originalRender;
      if (gl.renderBufferDirect === wrappedRenderBufferDirect) {
        gl.renderBufferDirect = originalRenderBufferDirect;
      }
      gl.info.autoReset = originalAutoReset;
    };
  }, [gl, camera, activeZone, isTransitioning]);

  return null;
}

