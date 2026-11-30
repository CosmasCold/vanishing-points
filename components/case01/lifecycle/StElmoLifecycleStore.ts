"use client";

import { useSyncExternalStore } from "react";

export type StElmoLifecycleStage =
  | "loading-assets"
  | "initializing-renderer"
  | "warming-shaders"
  | "initializing-postprocessing"
  | "validating-final-frame"
  | "ready"
  | "error";

export const CRITICAL_ST_ELMO_COMPONENTS = [
  "environment-sky",
  "terrain",
  "vegetation",
  "keeper-house",
  "lighthouse",
  "post-processing",
  "flashlight",
] as const;

export type StElmoComponentKey = (typeof CRITICAL_ST_ELMO_COMPONENTS)[number];

export interface StElmoLifecycleState {
  stage: StElmoLifecycleStage;
  progress: number;
  message: string;
  errorDetail?: string;
  warmedMeshes: number;
  totalPrograms: number;
  postProcessingReady: boolean;
  readyComponents: Partial<Record<StElmoComponentKey, boolean>>;
  warmupComplete: boolean;
  isPlayableReady: boolean;
}

const INITIAL_STATE: StElmoLifecycleState = {
  stage: "loading-assets",
  progress: 0.1,
  message: "Entering St. Elmo Lighthouse...",
  warmedMeshes: 0,
  totalPrograms: 0,
  postProcessingReady: false,
  readyComponents: {},
  warmupComplete: false,
  isPlayableReady: false,
};

type Listener = () => void;

class StElmoLifecycleStore {
  private state: StElmoLifecycleState = { ...INITIAL_STATE };
  private listeners = new Set<Listener>();

  constructor() {
    if (typeof window !== "undefined") {
      (window as any).__stElmoLifecycle = this;
    }
  }

  getSnapshot = (): StElmoLifecycleState => {
    return this.state;
  };

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private notify() {
    this.listeners.forEach((l) => l());
  }

  setStage(stage: StElmoLifecycleStage, message?: string, progress?: number) {
    this.state = {
      ...this.state,
      stage,
      message: message ?? this.state.message,
      progress: progress !== undefined ? progress : this.state.progress,
      isPlayableReady: stage === "ready" || this.state.isPlayableReady,
    };
    this.notify();
  }

  setComponentReady(key: StElmoComponentKey) {
    const readyComponents = { ...this.state.readyComponents, [key]: true };
    this.state = {
      ...this.state,
      readyComponents,
    };
    this.notify();
  }

  areCriticalComponentsReady(): boolean {
    return CRITICAL_ST_ELMO_COMPONENTS.every(
      (comp) => this.state.readyComponents[comp] === true
    );
  }

  setWarmupMetrics(warmedMeshes: number, totalPrograms: number) {
    this.state = {
      ...this.state,
      warmedMeshes,
      totalPrograms,
      warmupComplete: true,
    };
    this.notify();
  }

  setPostProcessingReady(ready = true) {
    this.state = {
      ...this.state,
      postProcessingReady: ready,
      readyComponents: { ...this.state.readyComponents, "post-processing": ready },
    };
    this.notify();
  }

  markPlayableReady() {
    if (typeof window !== "undefined") {
      (window as any).__stElmoLifecycleReady = true;
    }
    this.state = {
      ...this.state,
      stage: "ready",
      progress: 1.0,
      message: "Ready",
      isPlayableReady: true,
      warmupComplete: true,
    };
    this.notify();
  }

  setError(errorDetail: string) {
    this.state = {
      ...this.state,
      stage: "error",
      errorDetail,
      message: `Initialization error: ${errorDetail}`,
    };
    this.notify();
  }

  isWarmupComplete(): boolean {
    return this.state.warmupComplete;
  }

  isPlayableReady(): boolean {
    return this.state.isPlayableReady;
  }

  reset() {
    this.state = { ...INITIAL_STATE, readyComponents: {} };
    this.notify();
  }
}

export const stElmoLifecycle = new StElmoLifecycleStore();

export function useStElmoLifecycle(): StElmoLifecycleState {
  return useSyncExternalStore(
    stElmoLifecycle.subscribe,
    stElmoLifecycle.getSnapshot,
    stElmoLifecycle.getSnapshot
  );
}
