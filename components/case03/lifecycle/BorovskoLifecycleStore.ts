"use client";

import { useSyncExternalStore } from "react";

export type BorovskoLifecycleStage =
  | "loading-assets"
  | "initializing-renderer"
  | "warming-shaders"
  | "initializing-postprocessing"
  | "validating-final-frame"
  | "ready"
  | "error";

export const CRITICAL_BOROVSKO_COMPONENTS = [
  "environment-sky",
  "terrain",
  "vegetation",
  "bridge",
  "water",
  "post-processing",
  "flashlight",
] as const;

export type BorovskoComponentKey = (typeof CRITICAL_BOROVSKO_COMPONENTS)[number];

export interface BorovskoLifecycleState {
  stage: BorovskoLifecycleStage;
  progress: number;
  message: string;
  errorDetail?: string;
  warmedMeshes: number;
  totalPrograms: number;
  postProcessingReady: boolean;
  readyComponents: Partial<Record<BorovskoComponentKey, boolean>>;
  warmupComplete: boolean;
  isPlayableReady: boolean;
}

const INITIAL_STATE: BorovskoLifecycleState = {
  stage: "loading-assets",
  progress: 0.1,
  message: "Entering Borovsko Reservoir...",
  warmedMeshes: 0,
  totalPrograms: 0,
  postProcessingReady: false,
  readyComponents: {},
  warmupComplete: false,
  isPlayableReady: false,
};

type Listener = () => void;

class BorovskoLifecycleStore {
  private state: BorovskoLifecycleState = { ...INITIAL_STATE };
  private listeners = new Set<Listener>();

  constructor() {
    if (typeof window !== "undefined") {
      (window as any).__borovskoLifecycle = this;
    }
  }

  getSnapshot = (): BorovskoLifecycleState => {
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

  setStage(stage: BorovskoLifecycleStage, message?: string, progress?: number) {
    this.state = {
      ...this.state,
      stage,
      message: message ?? this.state.message,
      progress: progress !== undefined ? progress : this.state.progress,
      isPlayableReady: stage === "ready" || this.state.isPlayableReady,
    };
    this.notify();
  }

  setComponentReady(key: BorovskoComponentKey) {
    const readyComponents = { ...this.state.readyComponents, [key]: true };
    this.state = {
      ...this.state,
      readyComponents,
    };
    this.notify();
  }

  areCriticalComponentsReady(): boolean {
    return CRITICAL_BOROVSKO_COMPONENTS.every(
      (comp) => this.state.readyComponents[comp] === true
    );
  }

  setWarmupProgress(warmedMeshes: number, totalPrograms: number, progress: number) {
    this.state = {
      ...this.state,
      warmedMeshes,
      totalPrograms,
      progress,
    };
    this.notify();
  }

  setPostProcessingReady(ready = true) {
    this.state = {
      ...this.state,
      postProcessingReady: ready,
    };
    this.notify();
  }

  markWarmupComplete() {
    this.state = {
      ...this.state,
      stage: "validating-final-frame",
      warmupComplete: true,
      progress: 0.95,
      message: "Finalizing reservoir atmospheric rendering...",
    };
    this.notify();
  }

  markReady() {
    this.state = {
      ...this.state,
      stage: "ready",
      progress: 1.0,
      message: "Ready",
      isPlayableReady: true,
    };
    this.notify();
  }

  setError(errorDetail: string) {
    this.state = {
      ...this.state,
      stage: "error",
      errorDetail,
      message: "Error loading Borovsko Bridge",
    };
    this.notify();
  }

  reset() {
    this.state = { ...INITIAL_STATE, readyComponents: {} };
    this.notify();
  }

  isPlayableReady(): boolean {
    return this.state.isPlayableReady;
  }
}

export const borovskoLifecycle = new BorovskoLifecycleStore();

export function useBorovskoLifecycle(): BorovskoLifecycleState {
  return useSyncExternalStore(
    borovskoLifecycle.subscribe,
    borovskoLifecycle.getSnapshot,
    borovskoLifecycle.getSnapshot
  );
}
