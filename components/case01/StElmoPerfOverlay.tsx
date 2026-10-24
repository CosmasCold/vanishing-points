"use client";

import React from "react";
import { usePerfData } from "./StElmoPerfCollector";

/**
 * Displays St. Elmo performance metrics.
 * Must be rendered inside PerfProvider but outside the R3F Canvas.
 */
export default function StElmoPerfOverlay() {
  const {
    fps,
    frameMs,
    drawCalls,
    triangles,
    geometries,
    textures,
    heap,
    understoryMeshes,
    understoryInstances,
  } = usePerfData();

  return (
    <div
      style={{
        position: "fixed",
        top: 8,
        left: 8,
        bottom: "auto",
        background: "rgba(0, 0, 0, 0.8)",
        color: "#fff",
        padding: "6px 8px",
        fontSize: "11px",
        fontFamily: "Arial, sans-serif",
        lineHeight: 1.5,
        pointerEvents: "none",
        zIndex: 99999,
        borderRadius: "4px",
        whiteSpace: "pre-line",
      }}
    >
      FPS: {fps} ({frameMs.toFixed(1)} ms) | Calls: {drawCalls} | Tris:{" "}
      {triangles}
      {"\n"}Geom: {geometries} | Tex: {textures} | Heap: {heap}
      {"\n"}Understory: {understoryMeshes} meshes, {understoryInstances} instances
    </div>
  );
}
