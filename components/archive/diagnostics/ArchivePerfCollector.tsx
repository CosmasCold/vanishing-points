"use client";

import React, { useEffect, useRef, useSyncExternalStore } from "react";
import { useThree, addAfterEffect } from "@react-three/fiber";
import type * as THREE from "three";
import { archiveRendererInstrumentation, type AfterDrawEvent } from "./ArchiveRendererInstrumentation";
import { classifyArchiveZoneLabel } from "@/lib/archive/spatialHierarchy";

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

type PassBucket = { calls: number; triangles: number; renders: number };
type RepositoryPass = { name: string; calls: number; triangles: number };

/** Use the actual draw camera/material, not render-target dimensions. Native
 * transmission draws opaque meshes again inside the same renderer.render. */
export function archiveDrawPass(event: AfterDrawEvent, camera: THREE.Camera): string {
  const material = event.args[3] as THREE.MeshDepthMaterial & THREE.MeshDistanceMaterial & THREE.MeshNormalMaterial;
  const depth = material?.isMeshDepthMaterial || material?.isMeshDistanceMaterial;
  if (event.args[0] !== camera) return depth ? 'shadow' : 'reflection';
  if (material?.isMeshNormalMaterial) return 'main-normal';
  if (depth) return 'main-depth';
  if (event.render?.target && event.target !== event.render.target) return 'main-transmission';
  return 'main-color';
}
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

type TimerQueryExt = {
  TIME_ELAPSED_EXT: number;
  GPU_DISJOINT_EXT: number;
};

type TimerContext = {
  CURRENT_QUERY?: number;
  QUERY_RESULT_AVAILABLE?: number;
  QUERY_RESULT?: number;
  getExtension?: (name: string) => TimerQueryExt | null;
  createQuery?: () => WebGLQuery | null;
  getQuery?: (target: number, pname: number) => WebGLQuery | null;
  beginQuery?: (target: number, query: WebGLQuery) => void;
  endQuery?: (target: number) => void;
  getQueryParameter?: (query: WebGLQuery, pname: number) => unknown;
  getParameter?: (pname: number) => unknown;
  deleteQuery?: (query: WebGLQuery) => void;
};

type RenderTargetLike = (THREE.WebGLRenderTarget & {
  isWebGLCubeRenderTarget?: boolean;
  depthTexture?: THREE.DepthTexture & { isDepthTexture?: boolean; format?: unknown };
  samples?: number;
}) | null;

function classifyRenderTarget(renderer: THREE.WebGLRenderer, target: RenderTargetLike): {
  key: string;
  isShadow: boolean;
  isCube: boolean;
} {
  if (!target) {
    return { key: "screen/default", isShadow: false, isCube: false };
  }
  if (target.isWebGLCubeRenderTarget) {
    const isCubeShadow = Boolean(target.depthTexture);
    return {
      key: isCubeShadow ? "cube-shadow/pass" : "cube-capture/pass",
      isShadow: isCubeShadow,
      isCube: true,
    };
  }
  const depth = target.depthTexture;
  if (depth && (depth.isDepthTexture || depth.format)) {
    const w = target.width;
    const h = target.height;
    if (w === h && (w === 256 || w === 512 || w === 1024 || w === 2048 || w === 4096)) {
      return { key: `shadow-map/${w}`, isShadow: true, isCube: false };
    }
  }
  const domW = renderer.domElement?.width ?? 0;
  const domH = renderer.domElement?.height ?? 0;
  if ((target.samples ?? 0) > 1 || target.width === domW || target.height === domH) {
    return { key: `color-rt/${target.width}x${target.height}`, isShadow: false, isCube: false };
  }
  return { key: `offscreen-rt/${target.width}x${target.height}`, isShadow: false, isCube: false };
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
    const win = (typeof window !== "undefined" ? window : {}) as unknown as {
      __archivePerfBreakdownEnabled?: boolean;
      __archivePerfRecorderActive?: boolean;
      __archiveRepositorySubmissions?: Record<string, { name: string; path: string; calls: number; triangles: number; instances: number; maxTrianglesPerDraw: number; passes: Record<string, { calls: number; triangles: number }> }>;
      __archiveGpuTimingEnabled?: boolean;
      __archivePerfBreakdown?: unknown;
      __archivePerfFrame?: unknown;
      __archiveGpuTiming?: {
        supported: boolean;
        lastMs: number | null;
        fresh: boolean;
        sequence: number;
      };
      __archiveProgramTrace?: unknown[];
      __archiveReady?: boolean;
      __archiveWarmupComplete?: boolean;
      __archiveWarmingUp?: boolean;
    };

    if (!win.__archiveProgramTrace) {
      win.__archiveProgramTrace = [];
    }

    const byPass = passBuckets(gl);
    let frameSceneCalls = 0;
    let frameSceneTriangles = 0;
    let repositoryCalls = 0, repositoryTriangles = 0;
    let repositoryUniqueTriangles = 0;
    const repositoryPasses = new Map<string, RepositoryPass>();
    const repositoryUniqueDraws = new Set<string>();
    const drawnReceivers = new WeakMap<THREE.Object3D, THREE.Material | THREE.Material[]>();
    const drawnMaterials = new WeakSet<THREE.Material>();
    const repositoryPartitions = new Set<THREE.Object3D>();

    const context = (typeof gl.getContext === "function" ? gl.getContext() : null) as TimerContext | null;
    const ext = context?.getExtension?.("EXT_disjoint_timer_query_webgl2") ?? null;
    const timerSupported = Boolean(
      context &&
        ext &&
        typeof context.createQuery === "function" &&
        typeof context.beginQuery === "function" &&
        typeof context.endQuery === "function" &&
        typeof context.deleteQuery === "function" &&
        context.QUERY_RESULT_AVAILABLE !== undefined &&
        context.QUERY_RESULT !== undefined,
    );

    let activeGpuQuery: WebGLQuery | null = null;
    let pendingGpuQuery: WebGLQuery | null = null;
    let gpuSequence = 0;
    let lastGpuMs: number | null = null;

    if (typeof window !== "undefined") {
      win.__archiveGpuTiming = {
        supported: timerSupported,
        lastMs: null,
        fresh: false,
        sequence: 0,
      };
    }

    const wantDetailedPassStats = () =>
      Boolean(win.__archivePerfBreakdownEnabled || win.__archivePerfRecorderActive);

    const wantGpuQuery = () =>
      Boolean(
        win.__archivePerfRecorderActive ||
          win.__archivePerfBreakdownEnabled ||
          win.__archiveGpuTimingEnabled,
      );

    const resolvePendingGpuQuery = () => {
      if (!pendingGpuQuery || !timerSupported || !context || !ext) return;
      const available = Boolean(
        context.getQueryParameter?.(pendingGpuQuery, context.QUERY_RESULT_AVAILABLE!),
      );
      if (!available) return;
      const disjoint = Boolean(context.getParameter?.(ext.GPU_DISJOINT_EXT));
      const elapsedNs = Number(
        context.getQueryParameter?.(pendingGpuQuery, context.QUERY_RESULT!),
      );
      context.deleteQuery!(pendingGpuQuery);
      pendingGpuQuery = null;
      if (!disjoint && Number.isFinite(elapsedNs)) {
        gpuSequence += 1;
        lastGpuMs = +(elapsedNs / 1_000_000).toFixed(3);
        if (typeof window !== "undefined") {
          win.__archiveGpuTiming = {
            supported: true,
            lastMs: lastGpuMs,
            fresh: true,
            sequence: gpuSequence,
          };
        }
      }
    };

    const broker = archiveRendererInstrumentation(gl);
    const unsubscribeBroker = broker.subscribe({
      beforeRender(event) {
        if (wantDetailedPassStats()) {
          const { key } = classifyRenderTarget(gl, event.target as RenderTargetLike);
          let bucket = byPass.get(key);
          if (!bucket) {
            bucket = { calls: 0, triangles: 0, renders: 0 };
            byPass.set(key, bucket);
          }
          bucket.renders += 1;
        }
        if (
          event.depth === 0 &&
          event.args[1] === camera &&
          timerSupported &&
          context &&
          ext &&
          wantGpuQuery() &&
          !activeGpuQuery &&
          !pendingGpuQuery
        ) {
          const current =
            context.CURRENT_QUERY !== undefined
              ? context.getQuery?.(ext.TIME_ELAPSED_EXT, context.CURRENT_QUERY)
              : null;
          if (!current) {
            const query = context.createQuery!();
            if (query) {
              context.beginQuery!(ext.TIME_ELAPSED_EXT, query);
              activeGpuQuery = query;
            }
          }
        }
      },
      afterDraw(event) {
        const { key } = classifyRenderTarget(gl, event.target as RenderTargetLike);
        const pass = archiveDrawPass(event, camera);
        const mainView = event.render?.depth === 0 && event.render.args[1] === camera && event.args[0] === camera;
        if (mainView) {
          frameSceneCalls += event.calls;
          frameSceneTriangles += event.triangles;
        }
        if (win.__archivePerfRecorderActive) {
            const object = event.args[4] as THREE.Object3D | undefined;
            let parent = object;
            while (parent && parent.name !== 'archive-repository-zone-root') parent = parent.parent ?? undefined;
            if (parent) {
              const bucket = repositoryPasses.get(pass) ?? { name: pass, calls: 0, triangles: 0 };
              bucket.calls += event.calls; bucket.triangles += event.triangles;
              repositoryPasses.set(pass, bucket);
              if (mainView) {
                repositoryCalls += event.calls;
                repositoryTriangles += event.triangles;
                const geometry = event.args[2] as THREE.BufferGeometry | undefined;
                const group = event.args[5] as { start?: number; count?: number } | null;
                const drawKey = `${object?.uuid}:${geometry?.uuid}:${group?.start ?? 0}:${group?.count ?? 'all'}`;
                if (event.calls > 0 && !repositoryUniqueDraws.has(drawKey)) {
                  repositoryUniqueDraws.add(drawKey); repositoryUniqueTriangles += event.triangles;
                }
              }
              if (mainView && object?.name.startsWith('repository-wall-partition-')) repositoryPartitions.add(object);
              if (object && event.calls > 0) {
                const submissions = (win.__archiveRepositorySubmissions ??= {});
                let entry = submissions[object.uuid];
                if (!entry) {
                  const names: string[] = [];
                  let node: THREE.Object3D | null = object;
                  while (node && node.name !== 'archive-repository-zone-root') {
                    names.push(node.name || node.type);
                    node = node.parent;
                  }
                  entry = submissions[object.uuid] = {
                    name: object.name || object.type, path: names.reverse().join('/'),
                    calls: 0, triangles: 0, instances: 1, maxTrianglesPerDraw: 0, passes: {},
                  };
                }
                if (mainView) { entry.calls += event.calls; entry.triangles += event.triangles; }
                const perPass = (entry.passes[pass] ??= { calls: 0, triangles: 0 });
                perPass.calls += event.calls; perPass.triangles += event.triangles;
                entry.maxTrianglesPerDraw = Math.max(entry.maxTrianglesPerDraw, event.triangles);
                entry.instances = (object as THREE.InstancedMesh).isInstancedMesh
                  ? (object as THREE.InstancedMesh).count : 1;
              }
            }
        }
        if (wantDetailedPassStats()) {
          let bucket = byPass.get(key);
          if (!bucket) {
            bucket = { calls: 0, triangles: 0, renders: 0 };
            byPass.set(key, bucket);
          }
          bucket.calls += event.calls;
          bucket.triangles += event.triangles;
        }
        const drawnObject = event.args[4] as THREE.Object3D | undefined;
        const drawnMaterial = event.args[3] as THREE.Material | undefined;
        const previousMaterial = drawnObject ? drawnReceivers.get(drawnObject) : undefined;
        const receiverMaterial = (drawnObject as THREE.Mesh | undefined)?.material;
        const materialFirstUse = drawnMaterial ? !drawnMaterials.has(drawnMaterial) : true;
        if (event.programsDelta > 0 && (win.__archiveReady || win.__archiveWarmupComplete)) {
          const trace = (win.__archiveProgramTrace ??= []);
          const programs = gl.info.programs ?? [];
          const newProg = programs[programs.length - 1] as
            | { id?: number; cacheKey?: string; program?: { cacheKey?: string } }
            | undefined;
          const mat = event.args[3] as THREE.Material | undefined;
          const obj = event.args[4] as THREE.Object3D | undefined;
          const customKey =
            typeof (mat as { customProgramCacheKey?: () => string })?.customProgramCacheKey === "function"
              ? (mat as { customProgramCacheKey: () => string }).customProgramCacheKey()
              : undefined;
          trace.push({
            atMs: Math.round(performance.now()),
            frame: gl.info.render.frame,
            totalPrograms: programs.length,
            added: event.programsDelta,
            programId: newProg?.id,
            cacheKey: newProg?.cacheKey ?? newProg?.program?.cacheKey,
            materialName: mat?.name,
            materialType: mat?.type,
            materialCustomKey: customKey,
            objectName: obj?.name,
            objectType: obj?.type,
            receiverFirstUse: previousMaterial === undefined,
            materialFirstUse,
            receiverMaterialChanged: previousMaterial !== undefined && previousMaterial !== receiverMaterial,
            materialVersion: mat?.version,
            pass: `${pass}/${key}`,
            blockingMs: +event.durationMs.toFixed(2),
          });
        }
        if (mainView && (pass === 'main-color' || pass === 'main-transmission') && drawnObject && drawnMaterial) {
          if (receiverMaterial) drawnReceivers.set(drawnObject, receiverMaterial);
          drawnMaterials.add(drawnMaterial);
        }
      },
      afterRender(event) {
        if (event.depth === 0 && activeGpuQuery && timerSupported && context && ext) {
          try {
            context.endQuery!(ext.TIME_ELAPSED_EXT);
            pendingGpuQuery = activeGpuQuery;
          } finally {
            activeGpuQuery = null;
          }
        }
      },
    });

    const unsubscribeAfterEffect = addAfterEffect(() => {
      if (typeof window !== "undefined" && win.__archiveGpuTiming && win.__archiveGpuTiming.fresh) {
        win.__archiveGpuTiming.fresh = false;
      }
      if (wantGpuQuery()) resolvePendingGpuQuery();

      const now = performance.now();
      const calls = gl.info.render.calls;
      const triangles = gl.info.render.triangles;
      const programs = gl.info.programs?.length ?? 0;

      const passes =
        wantDetailedPassStats() && byPass.size > 0
          ? Array.from(byPass.entries())
              .map(([name, v]) => ({ name, ...v }))
              .sort((a, b) => b.calls - a.calls)
          : undefined;

      win.__archivePerfFrame = {
        drawCalls: calls,
        triangles,
        sceneDrawCalls: frameSceneCalls,
        sceneTriangles: frameSceneTriangles,
        repositoryCalls, repositoryTriangles, repositoryVisibleWallPartitions: repositoryPartitions.size,
        repositoryUniqueTriangles, repositoryPasses: Array.from(repositoryPasses.values()),
        programs,
        passes,
      };

      if (win.__archivePerfBreakdownEnabled && passes) {
        win.__archivePerfBreakdown = {
          frame: gl.info.render.frame,
          totalCalls: calls,
          totalTriangles: triangles,
          passes,
        };
      }

      frameSceneCalls = 0;
      frameSceneTriangles = 0;
      repositoryCalls = 0; repositoryTriangles = 0; repositoryPartitions.clear();
      repositoryUniqueTriangles = 0; repositoryPasses.clear(); repositoryUniqueDraws.clear();
      byPass.clear();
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
      if (elapsed < 200) return;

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

      const detectedZone = classifyArchiveZoneLabel(camera.position);

      let state = "Steady State";
      if (isTransitioning) {
        state = "Zone Transition";
      } else if (win.__archiveWarmingUp) {
        state = "Shader Warmup";
      }

      publish({
        fps: liveFps,
        frameMs: +rollingAvgMs.toFixed(1),
        maxSpikeMs: +maxSpike.toFixed(1),
        slowFramesCount: slowFrames,
        drawCalls: calls,
        triangles,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
        programs,
        heap: heapSize ? `${(heapSize / (1024 * 1024)).toFixed(1)} MB` : "N/A",
        zone: detectedZone,
        phaseState: state,
      });

      lastSampleTimeRef.current = now;
      frameCountRef.current = 0;
    });

    return () => {
      unsubscribeAfterEffect();
      unsubscribeBroker();
      if (activeGpuQuery && context && ext) {
        try {
          context.endQuery?.(ext.TIME_ELAPSED_EXT);
        } catch {
          // Ignore teardown query errors.
        }
        context.deleteQuery?.(activeGpuQuery);
        activeGpuQuery = null;
      }
      if (pendingGpuQuery && context) {
        context.deleteQuery?.(pendingGpuQuery);
        pendingGpuQuery = null;
      }
      if (typeof window !== "undefined") {
        delete win.__archiveGpuTiming;
      }
    };
  }, [gl, camera, activeZone, isTransitioning]);

  return null;
}
