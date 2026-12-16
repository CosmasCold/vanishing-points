"use client";

/**
 * /dev/hydrophone — temporary, dev-only in-game integration test for the H-28
 * hydrophone. Nothing on this page is wired into production cases, registries,
 * routes, manifests or gameplay systems.
 *
 * URL parameters:
 *   ?shot=<shot id>  selects a camera + lighting condition (see HydrophoneTestScene)
 *   ?hud=0           hides the inspector panel and Next dev portal for clean captures
 */

import { Suspense, useCallback, useEffect, useState, type CSSProperties } from "react";
import { Canvas } from "@react-three/fiber";
import { useSearchParams } from "next/navigation";
import * as THREE from "three";
import HydrophoneTestScene, {
  DEFAULT_HYDROPHONE_SHOT_ID,
  HYDROPHONE_SHOT_GROUPS,
  HYDROPHONE_SHOT_LIST,
  HYDROPHONE_SHOTS,
  type HydrophoneDiagnostics,
  type HydrophoneTestViewApi,
  type LightingMode,
} from "./HydrophoneTestScene";

const MONO =
  'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace';

const labelStyle: CSSProperties = {
  color: "#808f94",
  fontSize: 10,
  letterSpacing: "0.12em",
  textTransform: "uppercase",
};

const strongStyle: CSSProperties = {
  color: "#dfe7e8",
  fontWeight: 600,
};

function buttonStyle(active: boolean, accent = "#e0b56c"): CSSProperties {
  return {
    fontFamily: "inherit",
    fontSize: 11,
    lineHeight: 1.3,
    letterSpacing: "0.02em",
    padding: "4px 8px",
    borderRadius: 4,
    border: `1px solid ${active ? accent : "rgba(139, 154, 160, 0.35)"}`,
    background: active ? "rgba(224, 181, 108, 0.16)" : "rgba(255, 255, 255, 0.025)",
    color: active ? "#f0dfbd" : "#a4b0b4",
    cursor: "pointer",
    whiteSpace: "nowrap",
  };
}

function HydrophoneTestInner() {
  const searchParams = useSearchParams();
  const requestedShot = searchParams.get("shot");
  const initialShot =
    requestedShot && HYDROPHONE_SHOTS[requestedShot]
      ? requestedShot
      : DEFAULT_HYDROPHONE_SHOT_ID;
  const [shotId, setShotId] = useState(initialShot);
  const [lightingOverride, setLightingOverride] = useState<LightingMode | null>(null);
  const [diagnostics, setDiagnostics] = useState<HydrophoneDiagnostics | null>(null);
  const hudVisible = searchParams.get("hud") !== "0";

  const shot = HYDROPHONE_SHOTS[shotId] ?? HYDROPHONE_SHOTS[DEFAULT_HYDROPHONE_SHOT_ID];
  const effectiveLighting: LightingMode = lightingOverride ?? shot.lighting;

  const selectShot = useCallback((id: string) => {
    if (!HYDROPHONE_SHOTS[id]) return;
    setShotId(id);
    setLightingOverride(null);
  }, []);

  useEffect(() => {
    const testWindow = window as unknown as {
      __hydrophoneTestView?: HydrophoneTestViewApi;
    };
    const viewApi: HydrophoneTestViewApi = {
      setShot: selectShot,
      setLightingOverride: (mode) => setLightingOverride(mode),
    };
    testWindow.__hydrophoneTestView = viewApi;
    return () => {
      if (testWindow.__hydrophoneTestView === viewApi) {
        delete testWindow.__hydrophoneTestView;
      }
    };
  }, [selectShot]);

  const passedChecks = diagnostics ? diagnostics.passed : 0;
  const totalChecks = diagnostics ? diagnostics.total : 0;
  const dims = diagnostics?.dimensions;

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
      {!hudVisible && (
        <style>{`
          nextjs-portal { display: none !important; }
          button[title^="Open Flashlight Motion Tuner"] { display: none !important; }
        `}</style>
      )}

      <Canvas
        shadows={{ enabled: true, type: THREE.PCFSoftShadowMap }}
        camera={{
          fov: 55,
          near: 0.02,
          far: 60,
          position: shot.cameraPosition,
        }}
        gl={{
          antialias: true,
          powerPreference: "high-performance",
          toneMapping: THREE.NoToneMapping,
          toneMappingExposure: 1.0,
        }}
        dpr={[1, 1.5]}
        onCreated={({ gl }) => {
          // Same renderer authority values as the case shells.
          gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
          gl.toneMapping = THREE.NoToneMapping;
          gl.toneMappingExposure = 1.0;
          gl.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
        }}
        style={{ position: "absolute", inset: 0 }}
      >
        <HydrophoneTestScene
          shotId={shot.id}
          lightingOverride={lightingOverride}
          onDiagnostics={setDiagnostics}
        />
      </Canvas>

      {hudVisible && (
        <aside
          aria-label="H-28 hydrophone test inspector"
          style={{
            position: "absolute",
            left: 18,
            bottom: 18,
            zIndex: 20,
            width: "min(1040px, calc(100vw - 36px))",
            maxHeight: "52vh",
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
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: 12,
              flexWrap: "wrap",
            }}
          >
            <div>
              <div style={{ color: "#eadfc8", fontSize: 12, letterSpacing: "0.16em" }}>
                H-28 HYDROPHONE · IN-GAME INTEGRATION TEST
              </div>
              <div style={{ color: "#728186", marginTop: 3 }}>
                /dev/hydrophone · isolated test bay · not wired into gameplay or registries
              </div>
            </div>
            <div
              data-runtime-checks
              style={{
                padding: "4px 8px",
                borderRadius: 4,
                border: `1px solid ${
                  diagnostics
                    ? diagnostics.pass
                      ? "rgba(139, 204, 164, 0.55)"
                      : "rgba(232, 136, 112, 0.65)"
                    : "rgba(216, 183, 117, 0.45)"
                }`,
                color: diagnostics
                  ? diagnostics.pass
                    ? "#a9dab8"
                    : "#f0a38c"
                  : "#d8b775",
                whiteSpace: "nowrap",
              }}
            >
              {diagnostics
                ? `RUNTIME CHECKS ${passedChecks}/${totalChecks} ${diagnostics.pass ? "PASS" : "FAIL"}`
                : "LOADING GLB…"}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              gap: 6,
              flexWrap: "wrap",
              alignItems: "center",
              marginTop: 10,
            }}
          >
            <span style={labelStyle}>Lighting</span>
            {(["environment", "flashlight"] as LightingMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                data-lighting={mode}
                aria-pressed={effectiveLighting === mode}
                onClick={() => setLightingOverride(mode)}
                style={buttonStyle(
                  effectiveLighting === mode,
                  mode === "flashlight" ? "#f0b75f" : "#8fc3d6",
                )}
              >
                {mode === "environment" ? "Environment (work lamp)" : "Flashlight (shared rig)"}
              </button>
            ))}
            {lightingOverride && (
              <button
                type="button"
                data-lighting-reset
                onClick={() => setLightingOverride(null)}
                style={buttonStyle(false)}
              >
                Reset to shot default
              </button>
            )}
            <span style={{ color: "#728186" }}>
              shot default: {shot.lighting} · active: {effectiveLighting}
            </span>
          </div>

          {HYDROPHONE_SHOT_GROUPS.map((group) => {
            const shots = HYDROPHONE_SHOT_LIST.filter((entry) => entry.group === group.id);
            if (shots.length === 0) return null;
            return (
              <div key={group.id} style={{ marginTop: 9 }}>
                <div style={labelStyle}>{group.label}</div>
                <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginTop: 4 }}>
                  {shots.map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      data-shot={entry.id}
                      aria-pressed={entry.id === shot.id}
                      title={entry.note}
                      onClick={() => selectShot(entry.id)}
                      style={buttonStyle(entry.id === shot.id)}
                    >
                      {entry.short}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}

          <div style={{ marginTop: 9, color: "#95a3a7" }}>
            <span style={strongStyle}>{shot.label}.</span> {shot.note}
          </div>

          <div
            style={{
              marginTop: 9,
              paddingTop: 8,
              borderTop: "1px solid rgba(139, 154, 160, 0.22)",
              display: "flex",
              flexWrap: "wrap",
              gap: "4px 16px",
              color: "#8e9da1",
            }}
          >
            {diagnostics && dims ? (
              <>
                <span>
                  textures{" "}
                  <b style={strongStyle}>{diagnostics.counts.textures}/9</b>
                </span>
                <span>
                  materials{" "}
                  <b style={strongStyle}>
                    {diagnostics.counts.materials}/{diagnostics.expectedCounts.materials}
                  </b>
                </span>
                <span>
                  mesh nodes{" "}
                  <b style={strongStyle}>
                    {diagnostics.counts.assetNodes}/{diagnostics.expectedCounts.assetNodes}
                  </b>{" "}
                  · primitives <b style={strongStyle}>{diagnostics.counts.runtimeMeshes}</b>
                </span>
                <span>
                  triangles <b style={strongStyle}>{diagnostics.counts.triangles.toLocaleString()}</b>
                </span>
                <span>
                  sensor <b style={strongStyle}>{dims.sensorLengthMm.toFixed(2)} mm</b>
                </span>
                <span>
                  housing{" "}
                  <b style={strongStyle}>
                    {dims.housingDiameterYMm.toFixed(2)} × {dims.housingDiameterZMm.toFixed(2)} mm
                  </b>
                </span>
                <span>
                  cable <b style={strongStyle}>{dims.cableDiameterMm.toFixed(3)} mm</b>
                </span>
              </>
            ) : (
              <span>Reading loaded materials, embedded textures, bounds and cable geometry…</span>
            )}
          </div>
        </aside>
      )}
    </main>
  );
}

export default function HydrophoneTestPage() {
  return (
    <Suspense
      fallback={
        <main
          style={{
            position: "fixed",
            inset: 0,
            background: "#05090b",
            color: "#8e9da1",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: MONO,
            fontSize: 12,
            letterSpacing: "0.12em",
          }}
        >
          LOADING H-28 TEST BAY…
        </main>
      }
    >
      <HydrophoneTestInner />
    </Suspense>
  );
}
