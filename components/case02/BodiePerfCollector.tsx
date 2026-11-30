"use client";

import React, { useEffect, useRef, useSyncExternalStore } from "react";
import { useThree, addAfterEffect } from "@react-three/fiber";

export interface BodiePerfData {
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

const INITIAL_BODIE_PERF: BodiePerfData = {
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
  zone: "Main Street Approach",
  phaseState: "Steady State",
};

let currentPerfData = INITIAL_BODIE_PERF;
if (typeof window !== "undefined") {
  (window as any).__getBodiePerfData = () => currentPerfData;
}
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): BodiePerfData {
  return currentPerfData;
}

export function getBodiePerfSnapshot(): BodiePerfData {
  return currentPerfData;
}

export function useBodiePerfData(): BodiePerfData {
  return useSyncExternalStore(subscribe, getSnapshot, () => INITIAL_BODIE_PERF);
}

export function BodiePerfCollector({ activeZone = "Main Street Approach" }: { activeZone?: string }) {
  const { gl, scene } = useThree();
  const lastTimeRef = useRef(0);
  const framesRef = useRef(0);
  const frameTimesRef = useRef<number[]>([]);
  const slowFramesCountRef = useRef(0);
  const rollingSpikeRef = useRef(0);
  const lastMetricsEmitRef = useRef(0);

  useEffect(() => {
    if (typeof window !== "undefined") {
      (window as any).__bodieScene = scene;
      (window as any).__bodieGl = gl;
    }
    return () => {
      delete (window as any).__bodieScene;
      delete (window as any).__bodieGl;
    };
  }, [gl, scene]);

  // Initialize timestamps on first mount
  useEffect(() => {
    const now = performance.now();
    lastTimeRef.current = now;
    lastMetricsEmitRef.current = now;
  }, []);

  useEffect(() => {
    const unsub = addAfterEffect(() => {
      if (typeof window !== "undefined" && !(window as any).__threeScene) {
        (window as any).__threeScene = gl.domElement ? (gl as any).__r3f?.root?.current?.scene || null : null;
      }
      const now = performance.now();
      const delta = now - lastTimeRef.current;
      lastTimeRef.current = now;

      framesRef.current++;
      frameTimesRef.current.push(delta);
      if (frameTimesRef.current.length > 120) {
        frameTimesRef.current.shift();
      }

      if (delta > 33.33) {
        slowFramesCountRef.current++;
      }
      if (delta > rollingSpikeRef.current) {
        rollingSpikeRef.current = delta;
      }

      if (now - lastMetricsEmitRef.current >= 250) {
        const elapsed = (now - lastMetricsEmitRef.current) / 1000;
        const currentFps = Math.round(framesRef.current / elapsed);
        const avgFrameMs =
          frameTimesRef.current.reduce((a, b) => a + b, 0) /
          (frameTimesRef.current.length || 1);

        let heapStr = "N/A";
        if (
          typeof window !== "undefined" &&
          (window.performance as unknown as { memory?: { usedJSHeapSize: number } })?.memory
        ) {
          const used = (window.performance as unknown as { memory: { usedJSHeapSize: number } })
            .memory.usedJSHeapSize;
          heapStr = `${(used / 1048576).toFixed(1)} MB`;
        }

        const info = gl.info;
        const drawCalls = info.render.calls;
        const triangles = info.render.triangles;
        const geometries = info.memory.geometries;
        const textures = info.memory.textures;
        const programs = info.programs ? info.programs.length : 0;

        currentPerfData = {
          fps: currentFps,
          frameMs: avgFrameMs,
          maxSpikeMs: rollingSpikeRef.current,
          slowFramesCount: slowFramesCountRef.current,
          drawCalls,
          triangles,
          geometries,
          textures,
          programs,
          heap: heapStr,
          zone: activeZone,
          phaseState: "Steady State",
        };

        framesRef.current = 0;
        lastMetricsEmitRef.current = now;
        listeners.forEach((l) => l());
      }
    });

    return () => {
      unsub();
    };
  }, [gl, activeZone]);

  return null;
}

