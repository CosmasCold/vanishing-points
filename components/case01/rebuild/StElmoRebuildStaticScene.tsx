"use client";

import { Suspense } from "react";
import RebuildTerrain from "./RebuildTerrain";
import RebuildKeeperHouse from "./RebuildKeeperHouse";
import RebuildLighthouse from "./RebuildLighthouse";
import RebuildShed from "./RebuildShed";
import RebuildStaticProps from "./RebuildStaticProps";
import RebuildColliders from "./RebuildColliders";
import RebuildCamera, { type CameraPreset } from "./RebuildCamera";
import { DiagnosticsCollector, type DiagnosticsData } from "./RebuildDiagnostics";

export default function StElmoRebuildStaticScene({
  activeCameraPreset = "reference",
  onDiagnosticsUpdate,
}: {
  activeCameraPreset?: CameraPreset;
  onDiagnosticsUpdate?: (data: DiagnosticsData) => void;
}) {
  return (
    <>
      {/* 1. Neutral, clean lighting for Stage 1 evaluation */}
      <ambientLight color="#334155" intensity={0.9} />
      <directionalLight
        color="#e2e8f0"
        intensity={1.2}
        position={[45, 65, -35]}
        castShadow={false}
      />
      <directionalLight
        color="#64748b"
        intensity={0.5}
        position={[-35, 25, 25]}
        castShadow={false}
      />

      {/* 2. Interactive / Reference Camera */}
      <RebuildCamera activePreset={activeCameraPreset} />

      {/* 3. Static Environment Components & Diagnostics */}
      <Suspense fallback={null}>
        <RebuildTerrain />
        <RebuildKeeperHouse />
        <RebuildLighthouse />
        <RebuildShed />
        <RebuildStaticProps />
        <RebuildColliders />
        {onDiagnosticsUpdate && (
          <DiagnosticsCollector onUpdate={onDiagnosticsUpdate} />
        )}
      </Suspense>
    </>
  );
}
