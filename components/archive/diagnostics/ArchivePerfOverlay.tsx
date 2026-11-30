"use client";

import React, { useState, useEffect } from "react";
import { useArchivePerfData } from "./ArchivePerfCollector";

/**
 * Top-left Live Performance HUD for the Greater Archive.
 * Modelled on the St. Elmo performance overlay with enhanced rolling spike metrics,
 * renderer resource counts, shader program tracking, and active zone detection.
 *
 * Must be mounted outside the R3F Canvas in ArchiveRoomBlockout.
 */
export default function ArchivePerfOverlay() {
  const [visible, setVisible] = useState(true);
  const [minimized, setMinimized] = useState(false);

  const {
    fps,
    frameMs,
    maxSpikeMs,
    slowFramesCount,
    drawCalls,
    triangles,
    geometries,
    textures,
    programs,
    heap,
    zone,
    phaseState,
  } = useArchivePerfData();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F3") {
        e.preventDefault();
        setVisible((v) => !v);
      }
    };
    const handleToggle = () => setVisible((v) => !v);

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("archive:toggle-perf-hud", handleToggle);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("archive:toggle-perf-hud", handleToggle);
    };
  }, []);

  if (!visible) return null;

  const fpsColor = fps >= 60 ? "#4ade80" : fps >= 30 ? "#facc15" : "#f87171";
  const spikeColor = maxSpikeMs <= 25.0 ? "#4ade80" : maxSpikeMs <= 50.0 ? "#facc15" : "#f87171";

  return (
    <div
      onClick={() => setMinimized((m) => !m)}
      title="Click or press F3 to toggle/minimize Archive Performance HUD"
      style={{
        position: "fixed",
        top: 8,
        left: 8,
        background: "rgba(9, 11, 15, 0.88)",
        color: "#e2e8f0",
        padding: "6px 10px",
        fontSize: "11px",
        fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
        lineHeight: 1.45,
        zIndex: 99999,
        borderRadius: "5px",
        border: "1px solid rgba(255, 255, 255, 0.12)",
        boxShadow: "0 4px 12px rgba(0, 0, 0, 0.4)",
        cursor: "pointer",
        userSelect: "none",
        whiteSpace: "pre-line",
      }}
    >
      <div style={{ fontWeight: 600, color: "#93c5fd", marginBottom: 2 }}>
        ARCHIVE PERF HUD <span style={{ opacity: 0.6, fontSize: "10px" }}>[F3 / CLICK]</span>
      </div>

      <div>
        <span style={{ color: fpsColor, fontWeight: 700 }}>{fps} FPS</span>
        {" ("}
        <span style={{ color: fpsColor }}>{frameMs.toFixed(1)} ms</span>
        {") | Peak Spike: "}
        <span style={{ color: spikeColor, fontWeight: 600 }}>{maxSpikeMs.toFixed(1)} ms</span>
        {slowFramesCount > 0 ? ` (${slowFramesCount} >25ms)` : ""}
      </div>

      {!minimized && (
        <>
          <div style={{ color: "#cbd5e1" }}>
            Draw Calls: <strong style={{ color: "#f8fafc" }}>{drawCalls}</strong> | Triangles:{" "}
            <strong style={{ color: "#f8fafc" }}>{triangles.toLocaleString()}</strong>
          </div>

          <div style={{ color: "#94a3b8", fontSize: "10px" }}>
            Geom Count: {geometries} | Tex Count: {textures} | Shaders: {programs}
          </div>

          <div style={{ color: "#94a3b8", fontSize: "10px" }}>
            JS Heap: {heap} | Zone: <span style={{ color: "#fde047" }}>{zone}</span>
          </div>

          <div style={{ color: "#64748b", fontSize: "9.5px", marginTop: 2 }}>
            Status: <span style={{ color: "#a5f3fc" }}>{phaseState}</span>
          </div>
        </>
      )}
    </div>
  );
}

