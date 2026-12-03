"use client";

import { useSyncExternalStore } from "react";

export type ArchiveLifecycleStage =
  | "loading-assets"
  | "initializing-renderer"
  | "warming-shaders"
  | "initializing-postprocessing"
  | "validating-final-frame"
  | "ready"
  | "error";

export const CRITICAL_ARCHIVE_COMPONENTS = [
  "architecture",
  "carrel",
  "environment-probe",
  "post-processing",
] as const;

export const BACKGROUND_ARCHIVE_COMPONENTS = [
  "repository",
  "corridor",
  "stairwell",
  "records-room",
] as const;

export const ALL_ARCHIVE_COMPONENTS = [
  ...CRITICAL_ARCHIVE_COMPONENTS,
  ...BACKGROUND_ARCHIVE_COMPONENTS,
] as const;

export const REQUIRED_ARCHIVE_COMPONENTS = CRITICAL_ARCHIVE_COMPONENTS;

export type ArchiveComponentKey = (typeof ALL_ARCHIVE_COMPONENTS)[number];

export interface ArchiveLifecycleState {
  stage: ArchiveLifecycleStage;
  progress: number; // 0.0 to 1.0
  message: string;
  errorDetail?: string;
  warmedMeshes: number;
  totalPrograms: number;
  postProcessingReady: boolean;
  finalFrameValidated: boolean;
  readyComponents: Partial<Record<ArchiveComponentKey, boolean>>;
  warmupComplete: boolean;
  criticalWarmupComplete: boolean;
  isPlayableReady: boolean;
  backgroundComplete: boolean;
  backgroundProgress: number;
}

const INITIAL_STATE: ArchiveLifecycleState = {
  stage: "loading-assets",
  progress: 0.1,
  message: "Mounting Archive Carrel 7-B...",
  warmedMeshes: 0,
  totalPrograms: 0,
  postProcessingReady: false,
  finalFrameValidated: false,
  readyComponents: {},
  warmupComplete: false,
  criticalWarmupComplete: false,
  isPlayableReady: false,
  backgroundComplete: false,
  backgroundProgress: 0.0,
};

let currentState: ArchiveLifecycleState = INITIAL_STATE;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

export const archiveLifecycle = {
  getSnapshot(): ArchiveLifecycleState {
    return currentState;
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  setStage(stage: ArchiveLifecycleStage, message?: string, progress?: number) {
    if (currentState.stage === "ready" && stage !== "ready" && stage !== "error") {
      return;
    }
    currentState = {
      ...currentState,
      stage,
      message: message ?? currentState.message,
      progress: progress !== undefined ? progress : currentState.progress,
    };
    if (typeof window !== "undefined") {
      (window as unknown as { __archiveLifecycleState?: ArchiveLifecycleState }).__archiveLifecycleState = currentState;
    }
    notify();
  },

  reportComponentReady(component: ArchiveComponentKey) {
    if (currentState.readyComponents[component]) return;
    const readyComponents: Partial<Record<ArchiveComponentKey, boolean>> = {
      ...currentState.readyComponents,
      [component]: true,
    };

    const isCritical = (CRITICAL_ARCHIVE_COMPONENTS as readonly string[]).includes(component);
    const criticalCount = CRITICAL_ARCHIVE_COMPONENTS.filter((k) => readyComponents[k]).length;
    const criticalTotal = CRITICAL_ARCHIVE_COMPONENTS.length;
    
    const bgCount = BACKGROUND_ARCHIVE_COMPONENTS.filter((k) => readyComponents[k]).length;
    const bgTotal = BACKGROUND_ARCHIVE_COMPONENTS.length;
    const bgProgress = bgTotal > 0 ? bgCount / bgTotal : 1.0;

    // Fast-track critical playable progress to 0.70 while critical components mount
    const criticalProgress = Math.min(0.72, 0.12 + (criticalCount / criticalTotal) * 0.60);

    currentState = {
      ...currentState,
      readyComponents,
      progress:
        currentState.stage === "ready"
          ? 1.0
          : currentState.stage === "loading-assets" || currentState.stage === "initializing-renderer"
          ? criticalProgress
          : currentState.progress,
      message:
        currentState.stage === "ready"
          ? currentState.message
          : `Loading Archive: ${component} ready (${criticalCount}/${criticalTotal} critical)...`,
      backgroundProgress: bgProgress,
      backgroundComplete: bgCount === bgTotal,
    };
    if (typeof window !== "undefined") {
      (window as unknown as { __archiveLifecycleState?: ArchiveLifecycleState }).__archiveLifecycleState = currentState;
    }
    notify();
  },

  isReadyToWarm(): boolean {
    return CRITICAL_ARCHIVE_COMPONENTS.every(
      (comp) => currentState.readyComponents[comp] === true,
    );
  },

  isCriticalReady(): boolean {
    return CRITICAL_ARCHIVE_COMPONENTS.every(
      (comp) => currentState.readyComponents[comp] === true,
    );
  },

  reportWarmupComplete(warmedMeshes: number, totalPrograms: number) {
    currentState = {
      ...currentState,
      warmupComplete: true,
      criticalWarmupComplete: true,
      warmedMeshes,
      totalPrograms,
      progress: currentState.stage === "ready" ? 1.0 : 0.90,
      stage: currentState.stage === "ready" ? "ready" : "warming-shaders",
      message:
        currentState.stage === "ready"
          ? currentState.message
          : `Compiled ${totalPrograms} essential shader programs (${warmedMeshes} meshes)...`,
    };
    if (typeof window !== "undefined") {
      (window as unknown as { __archiveLifecycleState?: ArchiveLifecycleState }).__archiveLifecycleState = currentState;
      (window as unknown as { __archiveWarmupComplete?: boolean }).__archiveWarmupComplete = true;
    }
    notify();
  },

  reportCriticalWarmupComplete(warmedMeshes: number, totalPrograms: number) {
    currentState = {
      ...currentState,
      criticalWarmupComplete: true,
      warmupComplete: true,
      warmedMeshes,
      totalPrograms,
      progress: currentState.stage === "ready" ? 1.0 : 0.92,
      stage: currentState.stage === "ready" ? "ready" : "warming-shaders",
      message:
        currentState.stage === "ready"
          ? currentState.message
          : `Critical view ready: ${totalPrograms} programs compiled...`,
    };
    if (typeof window !== "undefined") {
      (window as unknown as { __archiveLifecycleState?: ArchiveLifecycleState }).__archiveLifecycleState = currentState;
      (window as unknown as { __archiveWarmupComplete?: boolean }).__archiveWarmupComplete = true;
    }
    notify();
  },

  isWarmupComplete(): boolean {
    return currentState.criticalWarmupComplete || currentState.warmupComplete;
  },

  updateWarmup(warmedMeshes: number, totalPrograms: number) {
    currentState = {
      ...currentState,
      warmedMeshes,
      totalPrograms,
      progress: currentState.stage === "ready" ? 1.0 : Math.max(currentState.progress, 0.85),
      stage: currentState.stage === "ready" ? "ready" : "warming-shaders",
      message:
        currentState.stage === "ready"
          ? currentState.message
          : `Background compiled ${totalPrograms} shader programs (${warmedMeshes} meshes)...`,
    };
    if (typeof window !== "undefined") {
      (window as unknown as { __archiveLifecycleState?: ArchiveLifecycleState }).__archiveLifecycleState = currentState;
    }
    notify();
  },

  setPostProcessingReady() {
    currentState = {
      ...currentState,
      postProcessingReady: true,
      progress: 0.96,
      stage: "validating-final-frame",
      message: "Validating post-processing pipeline...",
    };
    if (typeof window !== "undefined") {
      (window as unknown as { __archiveLifecycleState?: ArchiveLifecycleState }).__archiveLifecycleState = currentState;
    }
    notify();
  },

  setReady() {
    currentState = {
      ...currentState,
      stage: "ready",
      progress: 1.0,
      isPlayableReady: true,
      finalFrameValidated: true,
      message: "Archive Carrel 7-B Ready.",
    };
    if (typeof window !== "undefined") {
      (window as unknown as { __archiveLifecycleState?: ArchiveLifecycleState }).__archiveLifecycleState = currentState;
      (window as unknown as { __archiveReady?: boolean }).__archiveReady = true;
    }
    notify();
  },

  setError(errorMessage: string, errorDetail?: string) {
    currentState = {
      ...currentState,
      stage: "error",
      message: errorMessage,
      errorDetail,
    };
    if (typeof window !== "undefined") {
      (window as unknown as { __archiveLifecycleState?: ArchiveLifecycleState }).__archiveLifecycleState = currentState;
    }
    notify();
  },

  reset() {
    currentState = {
      ...INITIAL_STATE,
      readyComponents: {},
      warmupComplete: false,
      criticalWarmupComplete: false,
      isPlayableReady: false,
      backgroundComplete: false,
      backgroundProgress: 0.0,
    };
    if (typeof window !== "undefined") {
      (window as unknown as { __archiveLifecycleState?: ArchiveLifecycleState }).__archiveLifecycleState = currentState;
      (window as unknown as { __archiveReady?: boolean }).__archiveReady = false;
      (window as unknown as { __archiveWarmupComplete?: boolean }).__archiveWarmupComplete = false;
    }
    notify();
  },

  getTransitionOverlayActive(): boolean {
    return transitionOverlayActive;
  },

  setTransitionOverlayActive(active: boolean) {
    transitionOverlayActive = active;
    if (typeof window !== "undefined") {
      (window as unknown as { __archiveTransitionOverlayActive?: boolean }).__archiveTransitionOverlayActive = active;
    }
    notify();
  },
};

let transitionOverlayActive = false;

export function useArchiveLifecycle(): ArchiveLifecycleState {
  return useSyncExternalStore(
    archiveLifecycle.subscribe,
    archiveLifecycle.getSnapshot,
    archiveLifecycle.getSnapshot
  );
}

