"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { Canvas } from "@react-three/fiber";
import StElmoRebuildStaticScene from "@/components/case01/rebuild/StElmoRebuildStaticScene";
import {
  RebuildDiagnosticsOverlay,
  type DiagnosticsData,
} from "@/components/case01/rebuild/RebuildDiagnostics";
import {
  CAMERA_PRESETS,
  type CameraPreset,
} from "@/components/case01/rebuild/RebuildCamera";

export default function StElmoRebuildPage() {
  const [activePreset, setActivePreset] = useState<CameraPreset>("reference");
  const [diagnostics, setDiagnostics] = useState<DiagnosticsData | null>(null);

  return (
    <main
      style={{
        position: "relative",
        width: "100vw",
        height: "100vh",
        overflow: "hidden",
        backgroundColor: "#070b10",
      }}
    >
      {/* 1. Header Toolbar */}
      <header
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 48,
          zIndex: 9000,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 16px",
          background: "rgba(10, 15, 20, 0.88)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid rgba(255, 255, 255, 0.12)",
          color: "#f8fafc",
          fontFamily: "system-ui, -apple-system, sans-serif",
          fontSize: "13px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <Link
            href="/"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "5px 12px",
              background: "rgba(255, 255, 255, 0.08)",
              border: "1px solid rgba(255, 255, 255, 0.16)",
              borderRadius: 6,
              color: "#e2e8f0",
              textDecoration: "none",
              fontSize: "12px",
              fontWeight: 600,
              transition: "all 0.15s ease",
            }}
          >
            ← Return to Main Game
          </Link>

          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: "#22c55e",
                boxShadow: "0 0 8px #22c55e",
              }}
            />
            <span style={{ fontWeight: 700, color: "#f8fafc" }}>
              Case 01: St. Elmo Lighthouse
            </span>
            <span
              style={{
                background: "rgba(56, 189, 248, 0.16)",
                border: "1px solid rgba(56, 189, 248, 0.35)",
                color: "#38bdf8",
                padding: "2px 7px",
                borderRadius: 4,
                fontSize: "10px",
                fontWeight: 700,
                letterSpacing: "0.06em",
              }}
            >
              STAGE 1 REBUILD
            </span>
          </div>
        </div>

        {/* Camera Preset Buttons */}
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ color: "#94a3b8", fontSize: "11px", marginRight: 4 }}>
            Camera:
          </span>
          {(
            [
              ["reference", "📍 Trailhead (Ref)"],
              ["house", "🏠 House"],
              ["lighthouse", "🗼 Tower"],
              ["shed", "🏚️ Shed"],
              ["apron", "🌊 Coast"],
            ] as const
          ).map(([key, label]) => {
            const isActive = activePreset === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActivePreset(key)}
                style={{
                  padding: "4px 10px",
                  borderRadius: 5,
                  fontSize: "11px",
                  fontWeight: 600,
                  cursor: "pointer",
                  border: isActive
                    ? "1px solid #38bdf8"
                    : "1px solid rgba(255, 255, 255, 0.1)",
                  background: isActive
                    ? "rgba(56, 189, 248, 0.22)"
                    : "rgba(255, 255, 255, 0.04)",
                  color: isActive ? "#38bdf8" : "#cbd5e1",
                  transition: "all 0.15s ease",
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
      </header>

      {/* 2. Real-time Diagnostics HUD */}
      <RebuildDiagnosticsOverlay data={diagnostics} />

      {/* 3. 3D WebGL Canvas */}
      <Canvas
        camera={{ position: [0, 1.85, -21], fov: 60, near: 0.1, far: 500 }}
        gl={{
          antialias: true,
          powerPreference: "high-performance",
        }}
        dpr={[1, 2]}
        style={{ width: "100%", height: "100%" }}
      >
        <Suspense fallback={null}>
          <StElmoRebuildStaticScene
            activeCameraPreset={activePreset}
            onDiagnosticsUpdate={setDiagnostics}
          />
        </Suspense>
      </Canvas>
    </main>
  );
}

