"use client";

import React, { useEffect, useState } from "react";
import { addAfterEffect, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { getArchivePerfSnapshot } from "./ArchivePerfCollector";
import { archiveZoneAt } from "@/lib/archive/archiveSurveyLayout";

const MAX_SAMPLES = 7200;
const MAX_TRANSITIONS = 256;

type Vec3 = { x: number; y: number; z: number };
type VisibilityState = { activeZones?: number; activeRooms?: string[]; occupiedRoom?: string; floor?: number; doors?: Record<string, boolean>; updatedAt?: number };
type Breakdown = { passes?: Array<{ name?: string; calls?: number; triangles?: number }> };
type ShadowStats = { lights?: number; activeLightIds?: string[]; prepareMs?: number; lastPrepareMs?: number; maxPrepareMs?: number; invalidations?: number; invalidationsByReason?: Record<string, number> };
type RepositoryPass = { name: string; calls: number; triangles: number };
type FrameSnapshot = { drawCalls?: number; triangles?: number; sceneDrawCalls?: number; sceneTriangles?: number; repositoryCalls?: number; repositoryTriangles?: number; repositoryUniqueTriangles?: number; repositoryPasses?: RepositoryPass[]; repositoryVisibleWallPartitions?: number; programs?: number; passes?: Array<{ name?: string; calls?: number; triangles?: number }> };

interface RecorderBuffers {
  timestamps: Float64Array;
  frameMs: Float32Array;
  fps: Float32Array;
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  yaw: Float32Array;
  pitch: Float32Array;
  doorMask: Uint8Array;
  floor: Int16Array;
  activeRooms: Int16Array;
  activeLights: Uint32Array;
  sceneCalls: Int32Array;
  sceneTriangles: Int32Array;
  repositoryCalls: Int32Array;
  repositoryTriangles: Int32Array;
  repositoryUniqueTriangles: Int32Array;
  repositoryPasses: Array<RepositoryPass[] | undefined>;
  repositoryVisibleWallPartitions: Int32Array;
  shadowCalls: Int32Array;
  shadowTriangles: Int32Array;
  drawCalls: Int32Array;
  drawTriangles: Int32Array;
  programs: Int16Array;
  heapBytes: Float64Array;
  visibilityMs: Float32Array;
  shadowPrepareMs: Float32Array;
  recorderOverheadMs: Float32Array;
  gpuMs: Float32Array;
  gpuValid: Uint8Array;
  traversalStall: Uint8Array;
  count: number;
  cursor: number;
}

interface RecorderState {
  recording: boolean;
  startedAt: number;
  elapsedMs: number;
  sampleCount: number;
}

const initialState: RecorderState = { recording: false, startedAt: 0, elapsedMs: 0, sampleCount: 0 };
let recorderState = initialState;
const stateListeners = new Set<() => void>();
let activeBuffers: RecorderBuffers | null = null;
let activeTransitions: Array<Record<string, unknown>> = [];
let activeEvents: Array<Record<string, unknown>> = [];
let activeContentSnapshots: Array<Record<string, unknown>> = [];
let activeLightIdentities: string[] = [];
let worstForegroundStalls: Array<Record<string, number>> = [];
let lastLightScanAt = -Infinity;
let activeScene: THREE.Scene | null = null;
let activeRenderer: THREE.WebGLRenderer | null = null;
let lastFrameAt = 0;
let lastRoom = "";
let lastFloor = 0;
let lastObservedSceneTriangles = 0;
let lastShadowPrepareTotal = 0;
let lastVisibilityAt = 0;
let lastGpuSequence = -1;
let lastNotifyAt = 0;
let lastSampleBackground = false;
let suspendedSinceSample = false;
let restoreTrace: (() => void) | null = null;

/** Install WebGL call tracing only while an explicitly requested recording runs. */
function traceWebGL(renderer: THREE.WebGLRenderer): () => void {
  const gl = renderer.getContext() as unknown as Record<string, (...args: unknown[]) => unknown>;
  const host = window as unknown as { __archiveResourceEvents?: unknown[]; __archiveShaderOperations?: unknown[] };
  const restorers: Array<() => void> = [];
  for (const name of ['bufferData', 'bufferSubData', 'texImage2D', 'texSubImage2D', 'compressedTexImage2D', 'compressedTexSubImage2D', 'compileShader', 'linkProgram']) {
    const original = gl[name];
    if (typeof original !== 'function') continue;
    const wrapped = function (this: unknown, ...args: unknown[]) {
      const start = performance.now();
      try { return original.apply(this, args); }
      finally {
        const shader = name === 'compileShader' || name === 'linkProgram';
        const events = shader ? (host.__archiveShaderOperations ??= []) : (host.__archiveResourceEvents ??= []);
        const data = args.find(value => ArrayBuffer.isView(value) || value instanceof ArrayBuffer);
        events.push({ t: start, operation: name, durationMs: performance.now() - start,
          bytes: ArrayBuffer.isView(data) ? data.byteLength : data instanceof ArrayBuffer ? data.byteLength : null });
        if (events.length > 2048) events.shift();
      }
    };
    gl[name] = wrapped;
    restorers.push(() => { if (gl[name] === wrapped) gl[name] = original; });
  }
  return () => restorers.forEach(restore => restore());
}

function notify() {
  stateListeners.forEach((listener) => listener());
}

function makeBuffers(): RecorderBuffers {
  return {
    timestamps: new Float64Array(MAX_SAMPLES), frameMs: new Float32Array(MAX_SAMPLES),
    fps: new Float32Array(MAX_SAMPLES), x: new Float32Array(MAX_SAMPLES),
    y: new Float32Array(MAX_SAMPLES), z: new Float32Array(MAX_SAMPLES),
    yaw: new Float32Array(MAX_SAMPLES), pitch: new Float32Array(MAX_SAMPLES),
    doorMask: new Uint8Array(MAX_SAMPLES),
    floor: new Int16Array(MAX_SAMPLES), activeRooms: new Int16Array(MAX_SAMPLES),
    activeLights: new Uint32Array(MAX_SAMPLES), sceneCalls: new Int32Array(MAX_SAMPLES),
    sceneTriangles: new Int32Array(MAX_SAMPLES), shadowCalls: new Int32Array(MAX_SAMPLES),
    repositoryCalls: new Int32Array(MAX_SAMPLES), repositoryTriangles: new Int32Array(MAX_SAMPLES), repositoryVisibleWallPartitions: new Int32Array(MAX_SAMPLES),
    repositoryUniqueTriangles: new Int32Array(MAX_SAMPLES), repositoryPasses: new Array(MAX_SAMPLES),
    shadowTriangles: new Int32Array(MAX_SAMPLES), drawCalls: new Int32Array(MAX_SAMPLES),
    drawTriangles: new Int32Array(MAX_SAMPLES), programs: new Int16Array(MAX_SAMPLES),
    heapBytes: new Float64Array(MAX_SAMPLES), visibilityMs: new Float32Array(MAX_SAMPLES),
    shadowPrepareMs: new Float32Array(MAX_SAMPLES), recorderOverheadMs: new Float32Array(MAX_SAMPLES),
    gpuMs: new Float32Array(MAX_SAMPLES),
    gpuValid: new Uint8Array(MAX_SAMPLES),
    traversalStall: new Uint8Array(MAX_SAMPLES), count: 0, cursor: 0,
  };
}

function diagnosticsEnabled(): boolean {
  return process.env.NODE_ENV !== "production" ||
    (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("archiveDiagnostics") === "1");
}

function controlsPosition(camera: THREE.Camera): Vec3 {
  const controls = (window as unknown as { __archiveCameraControls?: { getPosition?: () => Vec3 } }).__archiveCameraControls;
  return controls?.getPosition?.() ?? { x: camera.position.x, y: camera.position.y, z: camera.position.z };
}

function currentRoom(visibility: VisibilityState, perfZone: string, position: Vec3): string {
  return visibility.occupiedRoom ?? archiveZoneAt(position.x, position.z, `floor-${visibility.floor ?? 3}`)?.id ?? perfZone ?? "unknown";
}

function percentile(values: number[], p: number): number {
  if (!values.length) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p))];
}

function normalizeExternalEvents(value: unknown): unknown[] {
  if (!Array.isArray(value)) return [];
  return value.map((event) => {
    if (!event || typeof event !== "object") return event;
    const copy = { ...(event as Record<string, unknown>) };
    if (typeof copy.t === "number") {
      copy.t = +(copy.t - recorderState.startedAt).toFixed(2);
    }
    return copy;
  });
}

function captureContentSnapshot() {
  if (!activeScene) return;
  const roots: Array<Record<string, unknown>> = [];
  activeScene.children.forEach((root) => {
    let meshes = 0;
    let triangles = 0;
    let visibleMeshes = 0;
    root.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh || !mesh.geometry) return;
      meshes++;
      if (mesh.visible) visibleMeshes++;
      const index = mesh.geometry.index;
      const count = index?.count ?? mesh.geometry.getAttribute("position")?.count ?? 0;
      triangles += Math.floor(count / 3) * ((mesh as THREE.InstancedMesh).isInstancedMesh ? (mesh as THREE.InstancedMesh).count : 1);
    });
    if (meshes) roots.push({ name: root.name || root.type, meshes, visibleMeshes, triangles, visible: root.visible });
  });
  activeContentSnapshots.push({ t: +(performance.now() - recorderState.startedAt).toFixed(2), roots });
  if (activeContentSnapshots.length > 64) activeContentSnapshots.shift();
}

function sampleArrays(buffers: RecorderBuffers) {
  const result: Array<Record<string, unknown>> = [];
  const first = buffers.count === MAX_SAMPLES ? buffers.cursor : 0;
  const length = Math.min(buffers.count, MAX_SAMPLES);
  for (let offset = 0; offset < length; offset++) {
    const i = (first + offset) % MAX_SAMPLES;
    result.push({
      t: +buffers.timestamps[i].toFixed(2), frameMs: +buffers.frameMs[i].toFixed(3),
      fps: +buffers.fps[i].toFixed(2), x: +buffers.x[i].toFixed(3),
      y: +buffers.y[i].toFixed(3), z: +buffers.z[i].toFixed(3), floor: buffers.floor[i],
      yaw: +buffers.yaw[i].toFixed(4), pitch: +buffers.pitch[i].toFixed(4), doorMask: buffers.doorMask[i],
      activeRooms: buffers.activeRooms[i], activeLights: buffers.activeLights[i],
      sceneCalls: buffers.sceneCalls[i], sceneTriangles: buffers.sceneTriangles[i],
      repositoryCalls: buffers.repositoryCalls[i], repositoryTriangles: buffers.repositoryTriangles[i], repositoryVisibleWallPartitions: buffers.repositoryVisibleWallPartitions[i],
      repositoryUniqueTriangles: buffers.repositoryUniqueTriangles[i], repositoryPasses: buffers.repositoryPasses[i],
      shadowCalls: buffers.shadowCalls[i], shadowTriangles: buffers.shadowTriangles[i],
      drawCalls: buffers.drawCalls[i], drawTriangles: buffers.drawTriangles[i],
      programs: buffers.programs[i], heapBytes: buffers.heapBytes[i],
      visibilityMs: +buffers.visibilityMs[i].toFixed(3), shadowPrepareMs: +buffers.shadowPrepareMs[i].toFixed(3),
      recorderOverheadMs: +buffers.recorderOverheadMs[i].toFixed(3),
      gpuMs: buffers.gpuValid[i] ? +buffers.gpuMs[i].toFixed(3) : null,
      traversalStall: buffers.traversalStall[i],
    });
  }
  return result;
}

function downloadReport() {
  if (!activeBuffers) return;
  const samples = sampleArrays(activeBuffers);
  const zeroRenderFrames = samples.filter((sample) => Number(sample.sceneCalls) === 0);
  const renderedSamples = samples.filter((sample) => Number(sample.sceneCalls) > 0 && Number(sample.frameMs) > 0 && Number(sample.traversalStall) !== 2);
  const frameTimes = renderedSamples.map((sample) => Number(sample.frameMs));
  const stalls = samples.filter((sample) => Number(sample.traversalStall) === 1).length;
  const backgroundStalls = samples.filter((sample) => Number(sample.traversalStall) === 2).length;
  const referencePrograms = (activeRenderer?.info.programs ?? []).filter(program =>
    program.cacheKey.includes('archive-corridor-wainscot') && program.cacheKey.includes('data-texture'));
  const context = activeRenderer?.getContext();
  const referenceProgramStatus = referencePrograms.map(program => {
    try {
      const linked = context?.getProgramParameter(program.program as WebGLProgram, context.LINK_STATUS);
      return { id: program.id, linked: typeof linked === 'boolean' ? linked : null,
        infoLog: linked === false ? context?.getProgramInfoLog(program.program as WebGLProgram) : undefined };
    } catch (error) { return { id: program.id, linked: null, error: String(error) }; }
  });
  const report = {
    schema: "archive-steady-state-performance/v2",
    timingBasis: "completed-render-cycle; foreground nonzero main-scene frames for successful gameplay statistics",
    triangleAccounting: {
      contentSnapshots: 'Resident geometry counted once per mesh/instance, including concealed meshes. Not a submitted-work counter.',
      repositoryTriangles: 'Actual main-camera draws, including transmission, normal/depth and double-sided passes. Excludes other cameras.',
      repositoryUniqueTriangles: 'Main-camera mesh/geometry/material-group submissions counted once across those passes. Full authored triangles are preserved.',
      repositoryPasses: 'Actual submitted work split by draw camera, depth/normal material and native transmission render target; includes shadow/reflection cameras.',
    },
    doorMaskBits: { carrel: 1, corridor: 2, westCorridor: 4, records: 8, stairwell: 16 },
    capturedAt: new Date().toISOString(),
    durationMs: recorderState.elapsedMs,
    diagnosticImplementation: 'archive-wainscot-selection-v1',
    buildId: document.documentElement.innerHTML.match(/\\"b\\":\\"([^"\\]+)\\"/)?.[1] ?? null,
    lightingConfiguration: activeScene?.userData.archiveLightingMode ?? 'unknown',
    lightTextureStats: (window as unknown as { __archiveLightTextureStats?: unknown }).__archiveLightTextureStats ?? {},
    pageUrl: window.location.href,
    wainscotTextureSelections: activeScene?.userData.archiveWainscotTextureSelections ?? [],
    wainscotTexturePrograms: referenceProgramStatus,
    performanceTimeOriginMs: recorderState.startedAt,
    boundedSampleCapacity: MAX_SAMPLES,
    summary: {
      samples: samples.length,
      renderedSamples: renderedSamples.length,
      zeroRenderFrames: zeroRenderFrames.length,
      meanFrameMs: frameTimes.length ? frameTimes.reduce((sum, value) => sum + value, 0) / frameTimes.length : 0,
      p50FrameMs: percentile(frameTimes, 0.5), p95FrameMs: percentile(frameTimes, 0.95),
      p99FrameMs: percentile(frameTimes, 0.99), maxFrameMs: frameTimes.length ? Math.max(...frameTimes) : 0,
      meanFps: frameTimes.length ? 1000 / (frameTimes.reduce((sum, value) => sum + value, 0) / frameTimes.length) : 0,
      traversalStalls: stalls,
      backgroundSuspensionStalls: backgroundStalls,
      gpuSamples: samples.filter((sample) => sample.gpuMs !== null).length,
      shadowInvalidations: (window as unknown as { __archiveLocalShadowStats?: { invalidations?: number } }).__archiveLocalShadowStats?.invalidations ?? 0,
      gpuTiming: (window as unknown as { __archiveGpuTiming?: unknown }).__archiveGpuTiming ?? { supported: false },
      activeLightIdentities,
      shadowInvalidationsByReason: (window as unknown as { __archiveLocalShadowStats?: ShadowStats }).__archiveLocalShadowStats?.invalidationsByReason ?? {},
    },
    transitions: activeTransitions,
    worstForegroundStalls,
    events: activeEvents,
    visibilityEvents: normalizeExternalEvents((window as unknown as { __archiveVisibilityEvents?: unknown }).__archiveVisibilityEvents),
    resourceEvents: normalizeExternalEvents((window as unknown as { __archiveResourceEvents?: unknown }).__archiveResourceEvents),
    programTrace: (window as unknown as { __archiveProgramTrace?: unknown[] }).__archiveProgramTrace ?? [],
    repositorySubmissions: Object.values((window as unknown as { __archiveRepositorySubmissions?: Record<string, { triangles: number }> }).__archiveRepositorySubmissions ?? {})
      .sort((a, b) => b.triangles - a.triangles).slice(0, 100),
    shaderOperations: normalizeExternalEvents((window as unknown as { __archiveShaderOperations?: unknown }).__archiveShaderOperations),
    contentSnapshots: activeContentSnapshots,
    samples,
  };
  const blob = new Blob([JSON.stringify(report)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `archive-steady-state-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

function toggleRecording(renderer: THREE.WebGLRenderer) {
  if (recorderState.recording) {
    restoreTrace?.();
    restoreTrace = null;
    recorderState = { ...recorderState, recording: false, elapsedMs: performance.now() - recorderState.startedAt };
    (window as unknown as { __archivePerfRecorderActive?: boolean }).__archivePerfRecorderActive = false;
    (window as unknown as { __archivePerfBreakdownEnabled?: boolean }).__archivePerfBreakdownEnabled = false;
    downloadReport();
    notify();
    return;
  }
  activeBuffers = makeBuffers();
  activeTransitions = [];
  activeEvents = [];
  activeContentSnapshots = [];
  (window as unknown as { __archiveVisibilityEvents?: unknown[] }).__archiveVisibilityEvents = [];
  (window as unknown as { __archiveResourceEvents?: unknown[] }).__archiveResourceEvents = [];
  (window as unknown as { __archiveProgramTrace?: unknown[] }).__archiveProgramTrace = [];
  (window as unknown as { __archiveShaderOperations?: unknown[] }).__archiveShaderOperations = [];
  (window as unknown as { __archiveLightTextureStats?: unknown }).__archiveLightTextureStats = {};
  activeLightIdentities = [];
  worstForegroundStalls = [];
  lastLightScanAt = -Infinity;
  lastFrameAt = 0;
  lastRoom = "";
  lastFloor = 0;
  lastObservedSceneTriangles = 0;
  lastShadowPrepareTotal = (window as unknown as { __archiveLocalShadowStats?: ShadowStats }).__archiveLocalShadowStats?.prepareMs ?? 0;
  lastVisibilityAt = 0;
  lastGpuSequence = -1;
  lastNotifyAt = 0;
  lastSampleBackground = document.visibilityState !== "visible" || !document.hasFocus();
  suspendedSinceSample = lastSampleBackground;
  const startedAt = performance.now();
  recorderState = { recording: true, startedAt, elapsedMs: 0, sampleCount: 0 };
  restoreTrace = traceWebGL(renderer);
  const win = window as unknown as { __archivePerfRecorderActive?: boolean; __archiveRepositorySubmissions?: Record<string, never> };
  win.__archiveRepositorySubmissions = {};
  win.__archivePerfRecorderActive = true;
  (window as unknown as { __archivePerfBreakdownEnabled?: boolean }).__archivePerfBreakdownEnabled = true;
  captureContentSnapshot();
  notify();
}

export function ArchiveSteadyStateRecorder() {
  const { scene, camera, gl } = useThree();
  activeRenderer = gl;
  const directionScratch = React.useRef(new THREE.Vector3());
  activeScene = scene;
  const sceneRef = React.useRef(scene);
  sceneRef.current = scene;
  useEffect(() => {
    if (!diagnosticsEnabled()) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === "F10" && !event.repeat) {
        event.preventDefault();
        toggleRecording(gl);
      }
    };
    const recordEvent = (kind: string) => {
      if (!recorderState.recording) return;
      activeEvents.push({ t: +(performance.now() - recorderState.startedAt).toFixed(2), kind });
      if (activeEvents.length > 512) activeEvents.shift();
    };
    const onVisibility = () => {
      if (document.visibilityState !== "visible") suspendedSinceSample = true;
      recordEvent(`visibility:${document.visibilityState}`);
    };
    const onFocus = () => recordEvent("window:focus");
    const onBlur = () => { suspendedSinceSample = true; recordEvent("window:blur"); };
    const onPointerLock = () => recordEvent(document.pointerLockElement ? "pointerlock:acquired" : "pointerlock:released");
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onFocus);
    window.addEventListener("blur", onBlur);
    document.addEventListener("pointerlockchange", onPointerLock);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("pointerlockchange", onPointerLock);
      (window as unknown as { __archivePerfRecorderActive?: boolean }).__archivePerfRecorderActive = false;
      (window as unknown as { __archivePerfBreakdownEnabled?: boolean }).__archivePerfBreakdownEnabled = false;
      restoreTrace?.();
      restoreTrace = null;
      recorderState = initialState;
      if (activeRenderer === gl) activeRenderer = null;
    };
  }, [gl]);

  useEffect(() => {
    if (!diagnosticsEnabled()) return;
    return addAfterEffect(() => {
    if (!recorderState.recording || !activeBuffers) return;
    const sampleStart = performance.now();
    const now = sampleStart;
    const frameMs = lastFrameAt ? now - lastFrameAt : 0;
    lastFrameAt = now;
    const perf = getArchivePerfSnapshot();
    const visibility = (window as unknown as { __archiveVisibilityState?: VisibilityState }).__archiveVisibilityState ?? {};
    const frameSnapshot = (window as unknown as { __archivePerfFrame?: FrameSnapshot }).__archivePerfFrame;
    const breakdown = frameSnapshot?.passes ? { passes: frameSnapshot.passes } : (window as unknown as { __archivePerfBreakdown?: Breakdown }).__archivePerfBreakdown;
    const shadow = (window as unknown as { __archiveLocalShadowStats?: ShadowStats }).__archiveLocalShadowStats;
    const cpu = (window as unknown as { __archiveCpuSubsystemTimings?: { visibilityMs?: number } }).__archiveCpuSubsystemTimings;
    const position = controlsPosition(camera);
    const direction = directionScratch.current;
    camera.getWorldDirection(direction);
    const yaw = Math.atan2(direction.x, -direction.z);
    const pitch = Math.asin(THREE.MathUtils.clamp(direction.y, -1, 1));
    const doors = visibility.doors ?? {};
    const doorMask = (doors.carrel ? 1 : 0) | (doors.corridor ? 2 : 0) | (doors.westCorridor ? 4 : 0) | (doors.records ? 8 : 0) | (doors.stairwell ? 16 : 0);
    const room = currentRoom(visibility, perf.zone, position);
    const floor = visibility.floor ?? 0;
    if (room !== lastRoom || floor !== lastFloor) {
      activeTransitions.push({ t: +(now - recorderState.startedAt).toFixed(2), from: lastRoom || null, to: room, floor, position: { ...position } });
      if (activeTransitions.length > MAX_TRANSITIONS) activeTransitions.shift();
      lastRoom = room;
      lastFloor = floor;
      captureContentSnapshot();
    }
    // The proven perf collector publishes whole-frame totals; scene-vs-post
    // attribution is derived at capture time (F9), never on the sampling path.
    const sceneTriangles = frameSnapshot?.sceneTriangles ?? perf.triangles;
    const frameDrawCalls = frameSnapshot?.drawCalls ?? perf.drawCalls;
    if (lastObservedSceneTriangles > 0 && sceneTriangles > lastObservedSceneTriangles * 1.5) {
      activeEvents.push({ t: +(now - recorderState.startedAt).toFixed(2), kind: "scene-triangle-expansion", from: lastObservedSceneTriangles, to: sceneTriangles, room, floor, position: { ...position } });
      captureContentSnapshot();
      if (activeEvents.length > 512) activeEvents.shift();
    }
    lastObservedSceneTriangles = sceneTriangles;
    let shadowCalls = 0;
    let shadowTriangles = 0;
    for (const pass of breakdown?.passes ?? []) {
      if (pass.name?.includes("shadow")) {
        shadowCalls += pass.calls ?? 0;
        shadowTriangles += pass.triangles ?? 0;
      }
    }
    const i = activeBuffers.cursor;
    activeBuffers.timestamps[i] = now - recorderState.startedAt;
    activeBuffers.frameMs[i] = frameMs;
    activeBuffers.fps[i] = frameMs > 0 ? 1000 / frameMs : 0;
    activeBuffers.x[i] = position.x; activeBuffers.y[i] = position.y; activeBuffers.z[i] = position.z;
    activeBuffers.yaw[i] = yaw; activeBuffers.pitch[i] = pitch; activeBuffers.doorMask[i] = doorMask;
    activeBuffers.floor[i] = floor; activeBuffers.activeRooms[i] = visibility.activeZones ?? visibility.activeRooms?.length ?? 0;
    // `shadow.lights` is a cumulative scan counter, not a live light count.
    if (now - lastLightScanAt >= 1000) {
      const ids: string[] = [];
      sceneRef.current.traverseVisible(object => {
        const light = object as THREE.Light;
        if (light.isLight && light.intensity > 0 && camera.layers.test(light.layers)) ids.push(light.name || light.uuid);
      });
      activeLightIdentities = ids;
      lastLightScanAt = now;
    }
    activeBuffers.activeLights[i] = activeLightIdentities.length;
    activeBuffers.sceneCalls[i] = frameSnapshot?.sceneDrawCalls ?? perf.drawCalls; activeBuffers.sceneTriangles[i] = sceneTriangles;
    activeBuffers.repositoryCalls[i] = frameSnapshot?.repositoryCalls ?? 0;
    activeBuffers.repositoryTriangles[i] = frameSnapshot?.repositoryTriangles ?? 0;
    activeBuffers.repositoryUniqueTriangles[i] = frameSnapshot?.repositoryUniqueTriangles ?? 0;
    activeBuffers.repositoryPasses[i] = frameSnapshot?.repositoryPasses;
    activeBuffers.repositoryVisibleWallPartitions[i] = frameSnapshot?.repositoryVisibleWallPartitions ?? 0;
    activeBuffers.shadowCalls[i] = shadowCalls; activeBuffers.shadowTriangles[i] = shadowTriangles;
    activeBuffers.drawCalls[i] = frameDrawCalls; activeBuffers.drawTriangles[i] = frameSnapshot?.triangles ?? perf.triangles;
    activeBuffers.programs[i] = frameSnapshot?.programs ?? perf.programs;
    const heap = (performance as Performance & { memory?: { usedJSHeapSize?: number } }).memory?.usedJSHeapSize ?? 0;
    activeBuffers.heapBytes[i] = heap;
    activeBuffers.visibilityMs[i] = visibility.updatedAt !== lastVisibilityAt ? cpu?.visibilityMs ?? 0 : 0;
    lastVisibilityAt = visibility.updatedAt ?? 0;
    const prepareTotal = shadow?.prepareMs ?? lastShadowPrepareTotal;
    activeBuffers.shadowPrepareMs[i] = prepareTotal >= lastShadowPrepareTotal ? prepareTotal - lastShadowPrepareTotal : prepareTotal;
    lastShadowPrepareTotal = prepareTotal;
    activeBuffers.recorderOverheadMs[i] = performance.now() - sampleStart;
    const gpu = (window as unknown as { __archiveGpuTiming?: { lastMs?: number | null; fresh?: boolean; sequence?: number } }).__archiveGpuTiming;
    activeBuffers.gpuValid[i] = gpu?.fresh === true && gpu.sequence !== lastGpuSequence && typeof gpu.lastMs === "number" && Number.isFinite(gpu.lastMs) ? 1 : 0;
    if (activeBuffers.gpuValid[i]) lastGpuSequence = gpu?.sequence ?? lastGpuSequence;
    activeBuffers.gpuMs[i] = activeBuffers.gpuValid[i] ? gpu?.lastMs ?? 0 : 0;
    const currentlyBackground = document.visibilityState !== "visible" || !document.hasFocus();
    const backgroundSuspended = currentlyBackground || lastSampleBackground || suspendedSinceSample;
    lastSampleBackground = currentlyBackground;
    suspendedSinceSample = false;
    activeBuffers.traversalStall[i] = frameMs > 50 ? (backgroundSuspended ? 2 : 1) : 0;
    if (activeBuffers.traversalStall[i] === 1) {
      worstForegroundStalls.push({ t: now - recorderState.startedAt, frameMs, x: position.x, y: position.y, z: position.z,
        floor, programs: activeBuffers.programs[i], shadowTriangles });
      worstForegroundStalls.sort((a, b) => b.frameMs - a.frameMs);
      if (worstForegroundStalls.length > 20) worstForegroundStalls.pop();
    }
    const programTrace = (window as unknown as { __archiveProgramTrace?: unknown[] }).__archiveProgramTrace;
    if (programTrace?.length) {
      const lastProgram = programTrace[programTrace.length - 1] as { atMs?: number; materialName?: unknown; pass?: string };
      if (lastProgram.atMs && lastProgram.atMs >= now - 2) {
        activeEvents.push({ t: +(now - recorderState.startedAt).toFixed(2), kind: "shader-compiled", material: lastProgram.materialName, pass: lastProgram.pass });
        if (activeEvents.length > 512) activeEvents.shift();
      }
    }
    activeBuffers.cursor = (i + 1) % MAX_SAMPLES;
    activeBuffers.count = Math.min(MAX_SAMPLES, activeBuffers.count + 1);
    recorderState = { ...recorderState, elapsedMs: now - recorderState.startedAt, sampleCount: activeBuffers.count };
    if (now - lastNotifyAt >= 250) { lastNotifyAt = now; notify(); }
    });
  }, [camera]);

  return null;
}

export function ArchiveSteadyStateRecorderOverlay() {
  const [, forceUpdate] = useState(0);
  useEffect(() => {
    const listener = () => forceUpdate((value) => value + 1);
    stateListeners.add(listener);
    return () => { stateListeners.delete(listener); };
  }, []);
  if (!recorderState.recording) return null;
  return (
    <div style={{ position: "fixed", top: 8, right: 8, zIndex: 100000, padding: "5px 9px", borderRadius: 4, color: "#fecaca", background: "rgba(80, 15, 15, .9)", border: "1px solid rgba(248,113,113,.65)", font: "11px ui-monospace, SFMono-Regular, Menlo, monospace", pointerEvents: "none" }}>
      ● REC {((recorderState.elapsedMs || performance.now() - recorderState.startedAt) / 1000).toFixed(1)}s · {recorderState.sampleCount} samples · F10 stop/download
    </div>
  );
}
