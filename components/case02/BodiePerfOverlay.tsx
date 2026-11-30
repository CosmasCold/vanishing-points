"use client";

import React, { useState, useEffect } from "react";
import { useBodiePerfData } from "./BodiePerfCollector";

/**
 * Top-left Live Performance HUD for Bodie Ghost Town.
 * Modelled directly on St. Elmo and Greater Archive live performance overlays.
 */
export default function BodiePerfOverlay() {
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
  } = useBodiePerfData();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F3") {
        e.preventDefault();
        setVisible((v) => !v);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      id="bodie-perf-overlay"
      data-testid="bodie-perf-overlay"
      style={{
        position: "fixed",
        top: 10,
        left: 10,
        zIndex: 99999,
        background: "rgba(18, 14, 10, 0.82)",
        border: "1px solid rgba(212, 185, 140, 0.25)",
        borderRadius: 4,
        padding: "7px 11px",
        fontFamily: "'Courier New', Courier, monospace",
        fontSize: "11px",
        color: "#f2ebd9",
        lineHeight: 1.45,
        pointerEvents: "auto",
        userSelect: "none",
        boxShadow: "0 4px 16px rgba(0,0,0,0.55)",
        backdropFilter: "blur(4px)",
        maxWidth: 290,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          borderBottom: "1px solid rgba(212, 185, 140, 0.2)",
          paddingBottom: 4,
          marginBottom: 5,
        }}
      >
        <span style={{ fontWeight: 700, color: "#e4c278", letterSpacing: "0.06em" }}>
          CASE 02 · BODIE [ACT I]
        </span>
        <button
          onClick={() => setMinimized(!minimized)}
          style={{
            background: "none",
            border: "none",
            color: "#a4947c",
            cursor: "pointer",
            fontSize: "10px",
            padding: "0 2px",
          }}
          title="Minimize HUD"
        >
          {minimized ? "[+]" : "[-]"}
        </button>
      </div>

      <div>
        <span style={{ color: fps >= 55 ? "#69d27a" : fps >= 30 ? "#e5c05d" : "#e05353", fontWeight: 700 }}>
          {fps} FPS
        </span>
        <span style={{ color: "#a4947c" }}> | </span>
        <span>{frameMs.toFixed(1)} ms</span>
        <span style={{ color: "#a4947c" }}> | Max: </span>
        <span style={{ color: maxSpikeMs > 33.3 ? "#e5c05d" : "#69d27a" }}>
          {maxSpikeMs.toFixed(1)} ms
        </span>
      </div>

      {!minimized && (
        <div style={{ marginTop: 5, fontSize: "10.5px", color: "#c8beaa" }}>
          <div>
            Calls: <strong style={{ color: "#fff" }}>{drawCalls}</strong> | Tris:{" "}
            <strong style={{ color: "#fff" }}>{triangles.toLocaleString()}</strong>
          </div>
          <div>
            Geom: <strong style={{ color: "#fff" }}>{geometries}</strong> | Tex:{" "}
            <strong style={{ color: "#fff" }}>{textures}</strong> | Shaders:{" "}
            <strong style={{ color: "#fff" }}>{programs}</strong>
          </div>
          <div>
            Heap: <strong style={{ color: "#fff" }}>{heap}</strong> | Drops:{" "}
            <strong style={{ color: slowFramesCount > 0 ? "#e5c05d" : "#fff" }}>
              {slowFramesCount}
            </strong>
          </div>
          <div
            style={{
              marginTop: 4,
              paddingTop: 4,
              borderTop: "1px dashed rgba(212, 185, 140, 0.2)",
              color: "#a6957b",
              fontSize: "10px",
            }}
          >
            Zone: <strong style={{ color: "#e4c278" }}>{zone}</strong>
            <br />
            Status: <strong style={{ color: "#bda888" }}>{phaseState}</strong>
          </div>
        </div>
      )}
    </div>
  );
}

