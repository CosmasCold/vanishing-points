"use client";

import { useRef, useState, useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";

export interface DiagnosticsData {
  fps: number;
  frameTimeMs: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  heapMb: number | null;
}

declare global {
  interface Window {
    __ST_ELMO_REBUILD_PERF__?: DiagnosticsData;
    __stElmoRebuildGl?: THREE.WebGLRenderer;
  }
}

export function DiagnosticsCollector({
  onUpdate,
}: {
  onUpdate: (data: DiagnosticsData) => void;
}) {
  const { gl } = useThree();
  const lastTimeRef = useRef(performance.now());
  const framesCountRef = useRef(0);
  const accumTimeRef = useRef(0);
  const lastCallsRef = useRef(0);
  const lastTrianglesRef = useRef(0);

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.__stElmoRebuildGl = gl;
    }
  }, [gl]);

  useFrame(() => {
    const now = performance.now();
    const delta = now - lastTimeRef.current;
    lastTimeRef.current = now;

    accumTimeRef.current += delta;
    framesCountRef.current += 1;

    // Capture render calls and triangles from the completed frame
    if (gl.info.render.calls > 0) {
      lastCallsRef.current = gl.info.render.calls;
      lastTrianglesRef.current = gl.info.render.triangles;
    }

    // Update every ~250ms (4 times a second)
    if (accumTimeRef.current >= 250) {
      const avgFrameTime = accumTimeRef.current / framesCountRef.current;
      const calculatedFps = Math.round(1000 / avgFrameTime);

      let heapMb: number | null = null;
      if (typeof window !== "undefined" && (window.performance as unknown as { memory?: { usedJSHeapSize: number } })?.memory) {
        heapMb = Math.round(
          (window.performance as unknown as { memory: { usedJSHeapSize: number } }).memory.usedJSHeapSize /
            (1024 * 1024)
        );
      }

      const data: DiagnosticsData = {
        fps: calculatedFps,
        frameTimeMs: Number(avgFrameTime.toFixed(1)),
        drawCalls: lastCallsRef.current || gl.info.render.calls,
        triangles: lastTrianglesRef.current || gl.info.render.triangles,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
        heapMb,
      };

      if (typeof window !== "undefined") {
        window.__ST_ELMO_REBUILD_PERF__ = data;
      }

      onUpdate(data);

      accumTimeRef.current = 0;
      framesCountRef.current = 0;
    }
  });

  return null;
}

export function RebuildDiagnosticsOverlay({ data }: { data: DiagnosticsData | null }) {
  if (!data) return null;

  const fpsColor =
    data.fps >= 55 ? "#4ade80" : data.fps >= 30 ? "#facc15" : "#f87171";

  return (
    <div
      style={{
        position: "fixed",
        top: 60,
        right: 16,
        zIndex: 9999,
        background: "rgba(10, 15, 20, 0.85)",
        backdropFilter: "blur(12px)",
        border: "1px solid rgba(255, 255, 255, 0.12)",
        borderRadius: 8,
        padding: "12px 16px",
        color: "#e2e8f0",
        fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
        fontSize: "12px",
        minWidth: 220,
        boxShadow: "0 8px 32px rgba(0, 0, 0, 0.4)",
        pointerEvents: "none",
        userSelect: "none",
      }}
    >
      <div
        style={{
          fontSize: "11px",
          fontWeight: 700,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: "#94a3b8",
          marginBottom: 8,
          borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
          paddingBottom: 4,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <span>Stage 1 Foundation</span>
        <span style={{ color: "#38bdf8", fontSize: "10px" }}>CLEAN REBUILD</span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: "5px 12px" }}>
        <span>Frame Rate:</span>
        <span style={{ fontWeight: 700, color: fpsColor }}>
          {data.fps} FPS ({data.frameTimeMs} ms)
        </span>

        <span>Draw Calls:</span>
        <span style={{ fontWeight: 600, color: "#f1f5f9" }}>{data.drawCalls}</span>

        <span>Triangles:</span>
        <span style={{ fontWeight: 600, color: "#f1f5f9" }}>
          {data.triangles.toLocaleString()}
        </span>

        <span>Geometries:</span>
        <span style={{ color: "#cbd5e1" }}>{data.geometries}</span>

        <span>Textures:</span>
        <span style={{ color: "#cbd5e1" }}>{data.textures}</span>

        {data.heapMb !== null && (
          <>
            <span>JS Heap:</span>
            <span style={{ color: "#cbd5e1" }}>{data.heapMb} MB</span>
          </>
        )}
      </div>
    </div>
  );
}
