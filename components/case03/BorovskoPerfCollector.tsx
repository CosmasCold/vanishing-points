"use client";

import React, { useEffect, useRef, useSyncExternalStore } from "react";
import { useThree, addAfterEffect } from "@react-three/fiber";

export interface BorovskoPerfData {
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

const INITIAL_PERF: BorovskoPerfData = {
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
  zone: "Borovsko Bridge",
  phaseState: "Steady State",
};

let currentPerfData = INITIAL_PERF;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): BorovskoPerfData {
  return currentPerfData;
}

export function getBorovskoPerfSnapshot(): BorovskoPerfData {
  return currentPerfData;
}

if (typeof window !== "undefined") {
  (window as any).__borovskoGetPerfSnapshot = getBorovskoPerfSnapshot;
}

function publish(update: Partial<BorovskoPerfData>) {
  currentPerfData = { ...currentPerfData, ...update };
  listeners.forEach((l) => l());
}

export function useBorovskoPerfData(): BorovskoPerfData {
  return useSyncExternalStore(subscribe, getSnapshot, () => INITIAL_PERF);
}

export function BorovskoPerfCollector({ isTransitioning = false }: { isTransitioning?: boolean }) {
  const { gl, camera, scene } = useThree();
  const lastSampleTimeRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number | null>(null);
  const frameCountRef = useRef(0);
  const recentDtsRef = useRef<number[]>([]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      (window as any).__borovskoScene = scene;
      (window as any).__borovskoGl = gl;
    }
    return () => {
      delete (window as any).__borovskoScene;
      delete (window as any).__borovskoGl;
    };
  }, [gl, scene]);

  useEffect(() => {
    const originalAutoReset = gl.info.autoReset;
    gl.info.autoReset = false;

    const unsubscribe = addAfterEffect(() => {
      const now = performance.now();
      const calls = gl.info.render.calls;
      const triangles = gl.info.render.triangles;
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

      const heapSize = (performance as any).memory?.usedJSHeapSize;

      let detectedZone = "Borovsko Bridge";
      if (camera.position.z > 50) {
        detectedZone = "Shoreline Approach";
      } else if (camera.position.z < -100) {
        detectedZone = "Submerged Spans";
      }

      let state = "Steady State";
      if (isTransitioning) {
        state = "Zone Transition";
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
      gl.info.autoReset = originalAutoReset;
    };
  }, [gl, camera, isTransitioning]);

  return null;
}