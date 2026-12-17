"use client";

/**
 * /dev/hydrophone/field-kit — temporary, dev-only in-game integration test for
 * the H-28 field kit. Nothing on this page is wired into production cases,
 * registries, routes, manifests or gameplay systems.
 *
 * URL parameters:
 *   ?shot=<shot id>  selects a camera + lighting condition (see FieldKitTestScene)
 *   ?hud=0           hides the inspector panel and Next dev portal for clean captures
 */

import { Suspense, useCallback, useEffect, useState, type CSSProperties } from "react";
import { Canvas } from "@react-three/fiber";
import { useSearchParams } from "next/navigation";
import * as THREE from "three";
import FieldKitTestScene, {
  DEFAULT_FIELD_KIT_SHOT_ID,
  FIELD_KIT_SHOT_GROUPS,
  FIELD_KIT_SHOTS,
  type FieldKitDiagnostics,
  type FieldKitTestViewApi,
  type FieldKitLightingMode,
} from "./FieldKitTestScene";
const _fptifa: FieldKitTestViewApi = null as unknown as FieldKitTestViewApi;
void _fptifa;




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

function buttonStyle(
  active: boolean,
  accent = "#7fb0b0",
): CSSProperties {
  return {
    fontFamily: "inherit",
    fontSize: 11,
    lineHeight: 1.3,
    letterSpacing: "0.02em",
    padding: "4px 8px",
    borderRadius: 4,
    border: `1px solid ${
      active ? accent : "rgba(139, 154, 160, 0.35)"
    }`,
    background: active
      ? "rgba(127, 176, 176, 0.16)"
      : "rgba(255, 255, 255, 0.025)",
    color: active ? "#e4f2f1" : "#a4b0b4",
    cursor: "pointer",
    whiteSpace: "nowrap",
  };
}

function FieldKitTestInner() {
  const searchParams = useSearchParams();
  const requestedShot = searchParams.get("shot");
  const initialShot =
    requestedShot && FIELD_KIT_SHOTS[requestedShot]
      ? requestedShot
      : DEFAULT_FIELD_KIT_SHOT_ID;
  const [shotId, setShotId] = useState(initialShot);
  const [lightingOverride, setLightingOverride] =
    useState<FieldKitLightingMode | null>(null);
  const [diagnostics, setDiagnostics] = useState<
    FieldKitDiagnostics | null
  >(null);
  const hudVisible = searchParams.get("hud") !== "0";

  const shot = FIELD_KIT_SHOTS[shotId] ?? FIELD_KIT_SHOTS[DEFAULT_FIELD_KIT_SHOT_ID];
  const effectiveLighting: FieldKitLightingMode =
    lightingOverride ?? shot.lighting;

  const selectShot = useCallback((id: string) => {
    if (!FIELD_KIT_SHOTS[id]) return;
    setShotId(id);
    setLightingOverride(null);
  }, []);

  useEffect(() => {
    const testWindow = window as unknown as {
      __fieldKitTestView?: FieldKitTestViewApi;
    };
    const viewApi: FieldKitTestViewApi = {
      setShot: selectShot,
      setLightingOverride: (mode) => setLightingOverride(mode),
    };
    testWindow.__fieldKitTestView = viewApi;
    return () => {
      if (testWindow.__fieldKitTestView === viewApi) {
        delete testWindow.__fieldKitTestView;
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
        <style>{`{
          nextjs-portal { display: none !important; }
          button[title^="Open Flashlight Motion Tuner"] { display: none !important; }
        }`}</style>
      )}

      <Canvas
        shadows={{
          enabled: true,
          type: THREE.PCFSoftShadowMap,
        }}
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
          gl.setPixelRatio(
            Math.min(window.devicePixelRatio || 1, 1.5),
          );
          gl.toneMapping = THREE.NoToneMapping;
          gl.toneMappingExposure = 1.0;
          gl.debug.checkShaderErrors =
            process.env.NODE_ENV !== "production";
        }}
        style={{ position: "absolute", inset: 0 }}
      >
        <FieldKitTestScene
          shotId={shot.id}
          lightingOverride={lightingOverride}
          onDiagnostics={setDiagnostics}
        />
      </Canvas>

      {hudVisible && (
        <aside
          aria-label="H-28 field kit test inspector"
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
              <div
                style={{
                  color: "#eadfc8",
                  fontSize: 12,
                  letterSpacing: "0.16em",
                }}
              >
                H-28 FIELD KIT · IN-GAME INTEGRATION TEST
              </div>
              <div style={{ color: "#728186", marginTop: 3 }}>
                /dev/hydrophone/field-kit · isolated test bay · not wired
                into gameplay or registries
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
                ? `RUNTIME CHECKS ${passedChecks}/${totalChecks} ${
                    diagnostics.pass ? "PASS" : "FAIL"
                  }`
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
            {FIELD_KIT_SHOT_GROUPS.map((group) => (
              <div
                key={group.id}
                style={{
                  display: "flex",
                  gap: 4,
                  flexWrap: "wrap",
                  alignItems: "center",
                  paddingRight: 10,
                  borderRight: "1px solid rgba(139, 154, 160, 0.28)",
                  marginRight: 10,
                }}
              >
                <div style={{ ...labelStyle, marginRight: 4 }}>
                  {group.label}
                </div>
                {FIELD_KIT_SHOTS &&
                  Object.values(FIELD_KIT_SHOTS)
                    .filter((s) => s.group === group.id)
                    .map((s) => {
                      const on = shot.id === s.id;
                      const torch = s.lighting === "flashlight";
                      return (
                        <button
                          key={s.id}
                          style={buttonStyle(on, torch ? "#e0b56c" : "#7fb0b0")}
                          onClick={() => selectShot(s.id)}
                          title={`${s.label}${torch ? " · flashlight" : ""}`}
                        >
                          {s.short.replace(" · ", "\n")}
                        </button>
                      );
                    })}
              </div>
            ))}
          </div>

          <div
            style={{
              marginTop: 10,
              paddingTop: 8,
              borderTop: "1px solid rgba(139, 154, 160, 0.28)",
            }}
          >
            <div style={{ ...labelStyle, marginBottom: 4 }}>SHOOTING</div>
            <div
              style={{
                ...strongStyle,
                marginBottom: 6,
              }}
            >
              {shot.label}
            </div>
            <div style={{ color: "#9aa7ab", marginBottom: 8 }}>
              {shot.note}
            </div>

            <div
              style={{
                display: "flex",
                gap: 6,
                flexWrap: "wrap",
                alignItems: "center",
              }}
            >
              <button
                style={buttonStyle(
                  effectiveLighting === "flashlight",
                  "#e0b56c",
                )}
                onClick={() =>
                  setLightingOverride(
                    effectiveLighting === "flashlight"
                      ? null
                      : "flashlight",
                  )
                }
              >
                {effectiveLighting === "flashlight"
                  ? "◐ Flashlight on"
                  : "○ Environment"}
              </button>
              <button
                style={buttonStyle(effectiveLighting === "environment")}
                onClick={() =>
                  setLightingOverride(
                    effectiveLighting === "environment"
                      ? null
                      : "environment",
                  )
                }
              >
                {effectiveLighting === "environment"
                  ? "● Environment on"
                  : "○ Environment off"}
              </button>
            </div>

            {dims && (
              <div
                style={{
                  marginTop: 10,
                  paddingTop: 8,
                  borderTop: "1px solid rgba(139, 154, 160, 0.28)",
                }}
              >
                <div style={{ ...labelStyle, marginBottom: 4 }}>
                  DIMENSIONS (manifest)
                </div>
                <table
                  style={{
                    width: "100%",
                    fontSize: 10,
                    borderCollapse: "collapse",
                    color: "#cdd9dd",
                  }}
                >
                  <tbody>
                    <tr>
                      <td style={{ padding: "2px 0" }}>Kit footprint</td>
                      <td style={{ textAlign: "right" }}>
                        {dims.kitOverallMm[0].toFixed(1)} ×
                        {dims.kitOverallMm[1].toFixed(1)} ×
                        {dims.kitOverallMm[2].toFixed(1)} mm
                      </td>
                    </tr>
                    <tr>
                      <td style={{ padding: "2px 0" }}>Reel drum</td>
                      <td style={{ textAlign: "right" }}>
                        {dims.reelDrumMm.toFixed(0)} mm
                      </td>
                    </tr>
                    <tr>
                      <td style={{ padding: "2px 0" }}>Reel frame</td>
                      <td style={{ textAlign: "right" }}>
                        {dims.reelFrameMm[0].toFixed(0)} ×
                        {dims.reelFrameMm[1].toFixed(0)} ×
                        {dims.reelFrameMm[2].toFixed(1)} mm
                      </td>
                    </tr>
                    <tr>
                      <td style={{ padding: "2px 0" }}>Recorder</td>
                      <td style={{ textAlign: "right" }}>
                        {dims.recorderMm[0].toFixed(0)} ×
                        {dims.recorderMm[1].toFixed(0)} ×
                        {dims.recorderMm[2].toFixed(0)} mm
                      </td>
                    </tr>
                    <tr>
                      <td style={{ padding: "2px 0" }}>Headphones</td>
                      <td style={{ textAlign: "right" }}>
                        {dims.headphonesMm[0].toFixed(0)} ×
                        {dims.headphonesMm[1].toFixed(1)} ×
                        {dims.headphonesMm[2].toFixed(0)} mm
                      </td>
                    </tr>
                    <tr>
                      <td style={{ padding: "2px 0" }}>Weight</td>
                      <td style={{ textAlign: "right" }}>
                        {dims.weightMm[0].toFixed(0)} ×
                        {dims.weightMm[1].toFixed(0)} ×
                        {dims.weightMm[2].toFixed(0)} mm
                      </td>
                    </tr>
                    <tr>
                      <td style={{ padding: "2px 0" }}>Inline connector</td>
                      <td style={{ textAlign: "right" }}>
                        {dims.inlineConnectorMm[0].toFixed(1)} ×
                        {dims.inlineConnectorMm[1].toFixed(1)} ×
                        {dims.inlineConnectorMm[2].toFixed(1)} mm
                      </td>
                    </tr>
                    <tr>
                      <td style={{ padding: "2px 0" }}>Main cable</td>
                      <td style={{ textAlign: "right" }}>
                        {dims.mainCableLengthM.toFixed(2)} m
                      </td>
                    </tr>
                    <tr>
                      <td style={{ padding: "2px 0" }}>Headphone cable</td>
                      <td style={{ textAlign: "right" }}>
                        {dims.headphoneCableLengthM.toFixed(3)} m
                      </td>
                    </tr>
                    <tr>
                      <td style={{ padding: "2px 0" }}>Sensor (H-28)</td>
                      <td style={{ textAlign: "right" }}>
                        {dims.hydrophoneSensorLengthMm.toFixed(0)} mm
                      </td>
                    </tr>
                    <tr>
                      <td style={{ padding: "2px 0" }}>Housing Ø (H-28)</td>
                      <td style={{ textAlign: "right" }}>
                        {dims.hydrophoneHousingDiameterMm.toFixed(0)} mm
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}

            {diagnostics && (
              <div
                style={{
                  marginTop: 10,
                  paddingTop: 8,
                  borderTop: "1px solid rgba(139, 154, 160, 0.28)",
                }}
              >
                <div style={{ ...labelStyle, marginBottom: 4 }}>
                  COUNTS
                </div>
                <div style={{ color: "#cdd9dd" }}>
                  nodes {diagnostics.counts.assetNodes} ·
                  meshes {diagnostics.counts.runtimeMeshes} ·
                  triangles{" "}
                  {diagnostics.counts.triangles.toLocaleString()} ·
                  vertices {diagnostics.counts.vertices} ·
                  materials {diagnostics.counts.materials} ·
                  textures {diagnostics.counts.textures}
                </div>
                <div
                  style={{
                    color: "#9aa7ab",
                    marginTop: 2,
                    fontSize: 10,
                  }}
                >
                  expected nodes {diagnostics.expectedCounts.assetNodes} ·
                  meshes {diagnostics.expectedCounts.runtimeMeshes} ·
                  triangles{" "}
                  {diagnostics.expectedCounts.triangles.toLocaleString()} ·
                  materials {diagnostics.expectedCounts.materials} ·
                  textures {diagnostics.expectedCounts.textures}
                </div>
              </div>
            )}
          </div>
        </aside>
      )}
    </main>
  );
}

export type { FieldKitTestViewApi } from "./FieldKitTestScene";

export default function FieldKitPage() {
  return (
    <Suspense fallback={<main style={{ background: "#05090b" }} />}>
      <FieldKitTestInner />
    </Suspense>
  );
}
