"use client";

import { Suspense, useCallback, useEffect, useState, type CSSProperties } from "react";
import { Canvas } from "@react-three/fiber";
import { useSearchParams } from "next/navigation";
import * as THREE from "three";
import FieldKitTestScene, {
  DEFAULT_FIELD_KIT_SHOT_ID,
  FIELD_KIT_SHOTS,
  type FieldKitDiagnostics,
  type FieldKitTestViewApi,
  type FieldKitLightingMode,
} from "../FieldKitTestScene";
import { useEquipmentStore } from "@/lib/equipment/equipmentStore";
import type { SurfacePlacementCandidate, WaterDeploymentCandidate } from "@/lib/equipment/hydrophonePlacement";

const MONO =
  'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace';

function buttonStyle(active: boolean): CSSProperties {
  return {
    fontFamily: "inherit",
    fontSize: 11,
    lineHeight: 1.3,
    letterSpacing: "0.02em",
    padding: "4px 8px",
    borderRadius: 4,
    border: `1px solid ${active ? "#7fb0b0" : "rgba(139, 154, 160, 0.35)"}`,
    background: active ? "rgba(127, 176, 176, 0.16)" : "rgba(255, 255, 255, 0.025)",
    color: active ? "#e4f2f1" : "#a4b0b4",
    cursor: "pointer",
    whiteSpace: "nowrap",
  };
}

function FieldKitPlayInner() {
  const searchParams = useSearchParams();
  const requestedShot = searchParams.get("shot");
  const initialShot =
    requestedShot && FIELD_KIT_SHOTS[requestedShot]
      ? requestedShot
      : DEFAULT_FIELD_KIT_SHOT_ID;
  const [shotId, setShotId] = useState(initialShot);
  const [lightingOverride, setLightingOverride] = useState<FieldKitLightingMode | null>(null);
  const [diagnostics, setDiagnostics] = useState<FieldKitDiagnostics | null>(null);
  const hudVisible = searchParams.get("hud") !== "0";

  const stage = useEquipmentStore((s) => s.stage);
  const lastStatus = useEquipmentStore((s) => s.lastStatus);
  const recordings = useEquipmentStore((s) => s.recordings);
  const monitoring = useEquipmentStore((s) => s.monitoring);
  const recording = useEquipmentStore((s) => s.recording);
  const toggleEquipment = useEquipmentStore((s) => s.toggleEquipment);
  const placeKit = useEquipmentStore((s) => s.placeKit);
  const deploySensor = useEquipmentStore((s) => s.deploySensor);
  const retrieveSensor = useEquipmentStore((s) => s.retrieveSensor);
  const packKit = useEquipmentStore((s) => s.packKit);
  const startRecording = useEquipmentStore((s) => s.startRecording);
  const stopRecording = useEquipmentStore((s) => s.stopRecording);
  const toggleMonitoring = useEquipmentStore((s) => s.toggleMonitoring);

  const shot = FIELD_KIT_SHOTS[shotId] ?? FIELD_KIT_SHOTS[DEFAULT_FIELD_KIT_SHOT_ID];
  const effectiveLighting: FieldKitLightingMode = lightingOverride ?? shot.lighting;

  const selectShot = useCallback((id: string) => {
    if (!FIELD_KIT_SHOTS[id]) return;
    setShotId(id);
    setLightingOverride(null);
  }, []);

  useEffect(() => {
    const testWindow = window as unknown as { __fieldKitTestView?: FieldKitTestViewApi };
    const viewApi: FieldKitTestViewApi = {
      setShot: selectShot,
      setLightingOverride: (mode) => setLightingOverride(mode),
    };
    testWindow.__fieldKitTestView = viewApi;
    return () => {
      if (testWindow.__fieldKitTestView === viewApi) delete testWindow.__fieldKitTestView;
    };
  }, [selectShot]);

  const worldId = "dev-field-kit";

  const takeOut = () => toggleEquipment(worldId);
  const place = () => {
    const cand: SurfacePlacementCandidate = {
      valid: true,
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      surfaceLabel: "test bay floor",
      reason: "ok",
    };
    placeKit(cand, worldId);
  };
  const deploy = () => {
    const cand: WaterDeploymentCandidate = {
      valid: true,
      x: 0,
      y: -0.5,
      z: 0.5,
      waterSurfaceY: 0,
      bedY: -1,
      depthM: 0.5,
      cableLengthM: 1,
      waypoints: [[0, 0, 0]],
      reason: "ok",
    };
    deploySensor(cand, worldId);
  };

  const passedChecks = diagnostics ? diagnostics.passed : 0;
  const totalChecks = diagnostics ? diagnostics.total : 0;

  return (
    <main
      style={{
        position: "fixed",
        inset: 0,
        overflow: "hidden",
        background: "#05090b",
        color: "#d5dfe1",
      }}
    >
      <Canvas
        shadows={{ enabled: true, type: THREE.PCFSoftShadowMap }}
        camera={{ fov: 55, near: 0.02, far: 60, position: shot.cameraPosition }}
        gl={{ antialias: true, powerPreference: "high-performance", toneMapping: THREE.NoToneMapping, toneMappingExposure: 1.0 }}
        dpr={[1, 1.5]}
        onCreated={({ gl }) => {
          gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
          gl.toneMapping = THREE.NoToneMapping;
          gl.toneMappingExposure = 1.0;
        }}
        style={{ position: "absolute", inset: 0 }}
      >
        <FieldKitTestScene shotId={shot.id} lightingOverride={lightingOverride} onDiagnostics={setDiagnostics} />
      </Canvas>

      {hudVisible && (
        <aside
          aria-label="H-28 field kit play inspector"
          style={{
            position: "absolute",
            left: 18,
            bottom: 18,
            zIndex: 20,
            width: "min(980px, calc(100vw - 36px))",
            maxHeight: "46vh",
            overflowY: "auto",
            padding: "12px 14px",
            border: "1px solid rgba(139, 154, 160, 0.35)",
            borderRadius: 8,
            background: "rgba(6, 11, 13, 0.86)",
            fontFamily: MONO,
            fontSize: 11,
            lineHeight: 1.55,
            color: "#b9c5c8",
            pointerEvents: "auto",
          }}
        >
          <div style={{ color: "#eadfc8", fontSize: 12, letterSpacing: "0.16em" }}>
            H-28 FIELD KIT - EQUIPMENT WORKFLOW (DEV)
          </div>
          <div style={{ color: "#728186", marginTop: 3 }}>
            /dev/hydrophone/field-kit/play - stage: {stage} - {lastStatus ?? ""}
          </div>

          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
            <button style={buttonStyle(stage === "stowed" || stage === "carried")} onClick={takeOut}>Take out / stow kit</button>
            <button style={buttonStyle(stage === "carried")} onClick={place} disabled={stage !== "carried"}>Place kit</button>
            <button style={buttonStyle(stage === "placed")} onClick={deploy} disabled={stage !== "placed"}>Deploy sensor</button>
            <button style={buttonStyle(monitoring)} onClick={() => toggleMonitoring()} disabled={stage !== "deployed" && stage !== "placed"}>Connect and monitor</button>
            <button style={buttonStyle(recording)} onClick={() => { const r = startRecording(); void r; }} disabled={stage !== "deployed" && stage !== "placed"}>Start recording</button>
            <button style={buttonStyle(false)} onClick={() => { void stopRecording(); }} disabled={!recording}>Stop recording</button>
            <button style={buttonStyle(false)} onClick={() => retrieveSensor()} disabled={stage !== "deployed"}>Retrieve sensor</button>
            <button style={buttonStyle(false)} onClick={() => packKit()} disabled={stage !== "placed"}>Pack away</button>
          </div>

          <div style={{ marginTop: 10, color: "#808f94" }}>
            Recordings stored: {recordings.length === 0 ? "none" : recordings.map((r) => r.id).join(", ")}
          </div>

          <div style={{ marginTop: 8, color: "#728186" }}>
            Runtime checks: {diagnostics ? `${passedChecks}/${totalChecks} ${diagnostics.pass ? "PASS" : "FAIL"}` : "loading..."}
          </div>

          <div style={{ marginTop: 6, display: "flex", gap: 6, flexWrap: "wrap" }}>
            {Object.keys(FIELD_KIT_SHOTS).slice(0, 6).map((id) => (
              <button key={id} style={buttonStyle(shotId === id)} onClick={() => selectShot(id)}>{id}</button>
            ))}
          </div>
        </aside>
      )}
    </main>
  );
}

export default function FieldKitPlayPage() {
  return (
    <Suspense fallback={<main style={{ background: "#05090b" }} />}>
      <FieldKitPlayInner />
    </Suspense>
  );
}
