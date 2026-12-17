"use client";

import React, { useEffect, useRef, useState } from "react";
import { useGameStore } from "@/stores/gameStore";
import { inputManager } from "@/lib/input/InputManager";
import { useEquipmentStore } from "@/lib/equipment/equipmentStore";
import { hydrophoneAudio } from "@/lib/equipment/hydrophoneAudio";

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  const tenths = Math.floor((Math.max(0, sec) - s) * 10);
  return `${mm}:${ss}.${tenths}`;
}

/**
 * First-person field equipment HUD prompt and hardware-styled VP-FR4 monitor
 * console, following TabletOverlayHost / InputManager ownership conventions.
 */
export default function FieldEquipmentOverlayHost() {
  const stage = useEquipmentStore((s) => s.stage);
  const placedTransform = useEquipmentStore((s) => s.placedTransform);
  const sensorTarget = useEquipmentStore((s) => s.sensorTarget);
  const aimPlacement = useEquipmentStore((s) => s.aimPlacement);
  const aimWater = useEquipmentStore((s) => s.aimWater);
  const kitFocused = useEquipmentStore((s) => s.kitFocused);
  const playerNearKit = useEquipmentStore((s) => s.playerNearKit);
  const monitorOpen = useEquipmentStore((s) => s.monitorOpen);
  const monitoring = useEquipmentStore((s) => s.monitoring);
  const recording = useEquipmentStore((s) => s.recording);
  const recordElapsedSec = useEquipmentStore((s) => s.recordElapsedSec);
  const gainDb = useEquipmentStore((s) => s.gainDb);
  const highPassHz = useEquipmentStore((s) => s.highPassHz);
  const lastStatus = useEquipmentStore((s) => s.lastStatus);
  const recordings = useEquipmentStore((s) => s.recordings);
  const playingRecordingId = useEquipmentStore((s) => s.playingRecordingId);

  const sessionPhase = useGameStore((s) => s.session.phase);
  const currentCaseId = useGameStore((s) => s.session.currentCaseId);
  const worldId =
    sessionPhase === "case"
      ? currentCaseId
      : sessionPhase === "archive"
        ? "archive"
        : null;

  const [toastVisible, setToastVisible] = useState(false);
  const [liveDbfs, setLiveDbfs] = useState<{ rms: number; peak: number }>({
    rms: -60,
    peak: -60,
  });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Brief fade-out status toast when stage changes or action emits status
  useEffect(() => {
    if (!lastStatus) {
      setToastVisible(false);
      return;
    }
    setToastVisible(true);
    const id = window.setTimeout(() => setToastVisible(false), 3800);
    return () => window.clearTimeout(id);
  }, [lastStatus]);

  // Global [Tab] equipment toggle binding via InputManager
  useEffect(() => {
    const unsub = inputManager.subscribeAction("equipment", () => {
      const ctx = inputManager.getContext();
      if (ctx !== "EXPLORATION" && ctx !== "AWAITING_POINTER_LOCK" && ctx !== "EQUIPMENT") {
        return;
      }
      if (sessionPhase === "boot" || !worldId) return;
      useEquipmentStore.getState().toggleEquipment(worldId);
    });
    return () => unsub();
  }, [sessionPhase, worldId]);

  // [Escape] closes the VP-FR4 console cleanly without triggering pause underneath
  useEffect(() => {
    if (!monitorOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        useEquipmentStore.getState().closeMonitor(true);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [monitorOpen]);

  // Live waveform + dBFS meter animation while console is open
  useEffect(() => {
    if (!monitorOpen) return;
    let raf = 0;
    let frameCount = 0;
    const draw = () => {
      const eq = useEquipmentStore.getState();
      if (eq.recording) eq.tickRecordingTimer();
      const params = eq.getMonitorParams();
      const telem = hydrophoneAudio.sampleTelemetry(params);

      frameCount++;
      if (frameCount % 3 === 0) {
        setLiveDbfs({
          rms: Number(telem.rmsDbfs.toFixed(1)),
          peak: Number(telem.peakDbfs.toFixed(1)),
        });
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.fillStyle = "#070f11";
          ctx.fillRect(0, 0, w, h);

          // Subtle grid lines
          ctx.strokeStyle = "rgba(110, 175, 168, 0.12)";
          ctx.lineWidth = 1;
          for (let y = 24; y < h; y += 24) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.moveTo(0, h * 0.5);
          ctx.lineTo(w, h * 0.5);
          ctx.stroke();

          // Live signal waveform
          ctx.strokeStyle = eq.recording
            ? "#ff8b7d"
            : eq.monitoring
              ? "#6fdac8"
              : "#385656";
          ctx.lineWidth = 1.75;
          ctx.beginPath();
          const wf = telem.waveform;
          for (let i = 0; i < wf.length; i++) {
            const x = (i / Math.max(1, wf.length - 1)) * w;
            const y = h * 0.5 - Math.max(-1, Math.min(1, wf[i] * 4.0)) * (h * 0.42);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [monitorOpen]);

  // Development-only deterministic inspection handle for Playwright/MCP tests
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    const win = window as typeof window & {
      __vpEquipment?: {
        getState: typeof useEquipmentStore.getState;
      };
    };
    win.__vpEquipment = {
      getState: useEquipmentStore.getState,
    };
    return () => {
      delete win.__vpEquipment;
    };
  }, []);

  if (sessionPhase === "boot" || !worldId) return null;

  // Compact contextual HUD prompt when navigating 3D scene
  let hudPrompt: string | null = null;
  let hudTone: "ok" | "warn" | "info" = "info";
  if (!monitorOpen) {
    if (stage === "carried") {
      if (aimPlacement?.valid) {
        hudPrompt = `[E] Place H-28 station (${aimPlacement.surfaceLabel}) · [Tab] Stow`;
        hudTone = "ok";
      } else {
        hudPrompt = `${aimPlacement?.reason ?? "Find dry level ground"} · [Tab] Stow`;
        hudTone = "warn";
      }
    } else if (stage === "placed" && playerNearKit) {
      if (kitFocused) {
        hudPrompt = "[E / Tab] Open VP-FR4 Console · Pack kit";
        hudTone = "ok";
      } else if (aimWater?.valid) {
        hudPrompt = `[E] Deploy H-28 sensor (${aimWater.reason}) · [Tab] Console`;
        hudTone = "ok";
      } else {
        hudPrompt = `${aimWater?.reason ?? "Aim at water ≥ 0.25 m"} · Look at kit for [E] Console`;
        hudTone = "warn";
      }
    } else if (stage === "deployed" && playerNearKit) {
      hudPrompt = recording
        ? `REC ${formatClock(recordElapsedSec)} · [E / Tab] Open VP-FR4 Console`
        : `H-28 deployed (${sensorTarget?.depthM.toFixed(2) ?? "0.00"} m) · [E / Tab] VP-FR4 Console`;
      hudTone = recording ? "warn" : "ok";
    } else if (toastVisible && lastStatus) {
      hudPrompt = lastStatus;
      hudTone = "info";
    }
  }

  const meterRatio = Math.max(0, Math.min(1, (liveDbfs.peak + 60) / 60));

  return (
    <>
      {hudPrompt && !monitorOpen && (
        <div
          data-testid="vp-equipment-hud-prompt"
          style={{
            position: "fixed",
            bottom: 64,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 42,
            pointerEvents: "none",
            padding: "7px 14px",
            borderRadius: 6,
            background: "rgba(9, 14, 16, 0.84)",
            border:
              hudTone === "warn"
                ? "1px solid rgba(217, 114, 92, 0.45)"
                : hudTone === "ok"
                  ? "1px solid rgba(111, 218, 200, 0.42)"
                  : "1px solid rgba(154, 178, 176, 0.28)",
            color:
              hudTone === "warn"
                ? "#ebb3a5"
                : hudTone === "ok"
                  ? "#bcebe2"
                  : "#cad8d6",
            fontFamily: "var(--font-mono, ui-monospace, monospace)",
            fontSize: 12,
            letterSpacing: "0.03em",
            whiteSpace: "nowrap",
            backdropFilter: "blur(6px)",
          }}
        >
          {hudPrompt}
        </div>
      )}

      {monitorOpen && (
        <div
          data-testid="vp-equipment-console"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 62,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "rgba(4, 7, 9, 0.62)",
            backdropFilter: "blur(4px)",
            padding: 20,
          }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              useEquipmentStore.getState().closeMonitor(true);
            }
          }}
        >
          <div
            style={{
              width: "min(680px, 95vw)",
              maxHeight: "88vh",
              overflowY: "auto",
              background: "linear-gradient(180deg, #121a1d 0%, #0b1113 100%)",
              border: "1px solid rgba(126, 170, 168, 0.28)",
              borderRadius: 10,
              boxShadow: "0 22px 60px rgba(0, 0, 0, 0.72)",
              color: "#d4dfdf",
              padding: 18,
              fontFamily: "system-ui, -apple-system, sans-serif",
            }}
          >
            {/* Header Strip */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                borderBottom: "1px solid rgba(126, 170, 168, 0.16)",
                paddingBottom: 10,
                marginBottom: 14,
              }}
            >
              <div>
                <div
                  style={{
                    fontFamily: "var(--font-mono, ui-monospace, monospace)",
                    fontSize: 11,
                    letterSpacing: "0.12em",
                    color: "#80aca8",
                    textTransform: "uppercase",
                  }}
                >
                  VP-FR4 Acoustic Field Recorder · H-28 Hydrophone
                </div>
                <div style={{ fontSize: 13, color: "#9eb3b2", marginTop: 3 }}>
                  {stage === "deployed" && sensorTarget
                    ? `Sensor submerged at ${sensorTarget.depthM.toFixed(2)} m · Cable ${sensorTarget.cableLengthM.toFixed(1)} m`
                    : `Station seated on ${placedTransform?.surfaceLabel ?? "shore"} (sensor docked)`}
                </div>
              </div>
              <button
                type="button"
                onClick={() => useEquipmentStore.getState().closeMonitor(true)}
                style={{
                  background: "rgba(255, 255, 255, 0.05)",
                  border: "1px solid rgba(154, 180, 178, 0.25)",
                  borderRadius: 5,
                  color: "#c5d4d3",
                  padding: "6px 10px",
                  fontSize: 11,
                  fontFamily: "var(--font-mono, ui-monospace, monospace)",
                  cursor: "pointer",
                }}
              >
                CLOSE [ESC]
              </button>
            </div>

            {/* OLED Waveform & Telemetry Screen */}
            <div
              style={{
                background: "#060d0f",
                border: "1px solid rgba(90, 146, 140, 0.28)",
                borderRadius: 7,
                padding: 12,
                marginBottom: 14,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  fontFamily: "var(--font-mono, ui-monospace, monospace)",
                  fontSize: 12,
                  marginBottom: 8,
                }}
              >
                <span
                  style={{
                    color: recording ? "#ff887b" : monitoring ? "#6fdac8" : "#7e9997",
                    fontWeight: 700,
                  }}
                >
                  {recording
                    ? `● REC ${formatClock(recordElapsedSec)}`
                    : monitoring
                      ? "▶ MONITORING LIVE"
                      : "■ STANDBY"}
                </span>
                <span style={{ color: "#9eb8b6" }}>
                  PEAK {liveDbfs.peak.toFixed(1)} dBFS · RMS {liveDbfs.rms.toFixed(1)} dBFS
                </span>
              </div>

              <canvas
                ref={canvasRef}
                width={620}
                height={108}
                style={{
                  width: "100%",
                  height: 108,
                  display: "block",
                  borderRadius: 4,
                }}
              />

              {/* Level Meter Bar */}
              <div
                style={{
                  marginTop: 8,
                  height: 7,
                  borderRadius: 3,
                  background: "#102022",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: `${Math.round(meterRatio * 100)}%`,
                    height: "100%",
                    background:
                      liveDbfs.peak > -6
                        ? "#e07060"
                        : liveDbfs.peak > -18
                          ? "#d4be74"
                          : "#60cbb9",
                    transition: "width 70ms linear",
                  }}
                />
              </div>
            </div>

            {/* Hardware Controls Row */}
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 8,
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 14,
              }}
            >
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  data-testid="vp-equipment-monitor-btn"
                  onClick={() => useEquipmentStore.getState().toggleMonitoring()}
                  style={{
                    padding: "8px 13px",
                    borderRadius: 5,
                    border: monitoring
                      ? "1px solid rgba(111, 218, 200, 0.55)"
                      : "1px solid rgba(135, 165, 163, 0.25)",
                    background: monitoring ? "rgba(44, 118, 108, 0.28)" : "rgba(255,255,255,0.04)",
                    color: monitoring ? "#b8f4ea" : "#b8c7c6",
                    fontSize: 12,
                    fontFamily: "var(--font-mono, ui-monospace, monospace)",
                    cursor: "pointer",
                  }}
                >
                  {monitoring ? "MONITOR ON" : "MONITOR OFF"}
                </button>

                <button
                  type="button"
                  data-testid="vp-equipment-record-btn"
                  onClick={() => {
                    const st = useEquipmentStore.getState();
                    if (st.recording) {
                      void st.stopRecording();
                    } else {
                      st.startRecording();
                    }
                  }}
                  style={{
                    padding: "8px 13px",
                    borderRadius: 5,
                    border: recording
                      ? "1px solid rgba(235, 110, 96, 0.7)"
                      : "1px solid rgba(185, 92, 84, 0.42)",
                    background: recording ? "rgba(165, 45, 40, 0.42)" : "rgba(140, 46, 42, 0.18)",
                    color: recording ? "#ffd6d1" : "#e5ada6",
                    fontSize: 12,
                    fontFamily: "var(--font-mono, ui-monospace, monospace)",
                    cursor: "pointer",
                  }}
                >
                  {recording ? "■ STOP REC" : "● RECORD"}
                </button>
              </div>

              {/* Gain & HPF */}
              <div
                style={{
                  display: "flex",
                  gap: 10,
                  alignItems: "center",
                  fontFamily: "var(--font-mono, ui-monospace, monospace)",
                  fontSize: 11,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <span style={{ color: "#8ba6a4" }}>GAIN</span>
                  <button
                    type="button"
                    onClick={() => useEquipmentStore.getState().setGainDb(gainDb - 3)}
                    style={miniBtnStyle}
                  >
                    -
                  </button>
                  <span style={{ minWidth: 44, textAlign: "center" }}>
                    {gainDb >= 0 ? `+${gainDb}` : gainDb} dB
                  </span>
                  <button
                    type="button"
                    onClick={() => useEquipmentStore.getState().setGainDb(gainDb + 3)}
                    style={miniBtnStyle}
                  >
                    +
                  </button>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <span style={{ color: "#8ba6a4" }}>HPF</span>
                  {([20, 80, 180] as const).map((hz) => (
                    <button
                      key={hz}
                      type="button"
                      onClick={() => useEquipmentStore.getState().setHighPassHz(hz)}
                      style={{
                        ...miniBtnStyle,
                        borderColor:
                          highPassHz === hz
                            ? "rgba(111, 218, 200, 0.55)"
                            : "rgba(135, 165, 163, 0.22)",
                        color: highPassHz === hz ? "#a8ede2" : "#96abab",
                      }}
                    >
                      {hz}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Deployment / Retrieval / Packing Strip */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 10,
                paddingTop: 10,
                borderTop: "1px solid rgba(126, 170, 168, 0.14)",
                marginBottom: 14,
                fontSize: 12,
              }}
            >
              <span style={{ color: "#8da6a5" }}>
                {lastStatus ?? "Close console and aim at shoreline water to reposition sensor."}
              </span>
              <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
                {stage === "deployed" && (
                  <button
                    type="button"
                    data-testid="vp-equipment-retrieve-btn"
                    onClick={() => useEquipmentStore.getState().retrieveSensor()}
                    style={{
                      padding: "6px 11px",
                      borderRadius: 5,
                      border: "1px solid rgba(135, 165, 163, 0.34)",
                      background: "rgba(255,255,255,0.05)",
                      color: "#cfe0df",
                      fontSize: 11,
                      fontFamily: "var(--font-mono, ui-monospace, monospace)",
                      cursor: "pointer",
                    }}
                  >
                    RETRIEVE SENSOR
                  </button>
                )}
                <button
                  type="button"
                  data-testid="vp-equipment-pack-btn"
                  disabled={stage === "deployed"}
                  title={
                    stage === "deployed"
                      ? "Retrieve the submerged sensor before packing the kit"
                      : "Pack the hydrophone kit into inventory"
                  }
                  onClick={() => useEquipmentStore.getState().packKit()}
                  style={{
                    padding: "6px 11px",
                    borderRadius: 5,
                    border: "1px solid rgba(135, 165, 163, 0.28)",
                    background: "rgba(255,255,255,0.04)",
                    color: stage === "deployed" ? "#5f7070" : "#cfe0df",
                    fontSize: 11,
                    fontFamily: "var(--font-mono, ui-monospace, monospace)",
                    cursor: stage === "deployed" ? "not-allowed" : "pointer",
                  }}
                >
                  PACK KIT
                </button>
              </div>
            </div>

            {/* Recorded Takes Log */}
            <div>
              <div
                style={{
                  fontFamily: "var(--font-mono, ui-monospace, monospace)",
                  fontSize: 11,
                  letterSpacing: "0.08em",
                  color: "#7ea19f",
                  marginBottom: 8,
                  textTransform: "uppercase",
                }}
              >
                Session Recordings ({recordings.length})
              </div>
              {recordings.length === 0 ? (
                <div
                  style={{
                    fontSize: 12,
                    color: "#708685",
                    padding: "10px 12px",
                    background: "rgba(0,0,0,0.22)",
                    borderRadius: 5,
                  }}
                >
                  No takes recorded yet. Press RECORD to log acoustic telemetry to your investigation notes.
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {recordings.map((rec) => {
                    const isPlaying = playingRecordingId === rec.id;
                    return (
                      <div
                        key={rec.id}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 10,
                          padding: "8px 10px",
                          borderRadius: 5,
                          background: "rgba(7, 13, 15, 0.72)",
                          border: "1px solid rgba(126, 170, 168, 0.14)",
                          fontSize: 12,
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ color: "#d5e2e1", fontFamily: "var(--font-mono, ui-monospace, monospace)" }}>
                            {rec.submerged ? `SUB ${rec.depthM.toFixed(2)} m` : "DRY CHECK"} ·{" "}
                            {rec.durationSec.toFixed(1)} s · {rec.peakDbfs.toFixed(1)} dBFS
                          </div>
                          <div style={{ color: "#809998", fontSize: 11 }}>
                            {rec.worldId} · Gain {rec.gainDb >= 0 ? `+${rec.gainDb}` : rec.gainDb} dB · HPF{" "}
                            {rec.highPassHz} Hz
                            {rec.authoredSignalLabels.length > 0
                              ? ` · ${rec.authoredSignalLabels.join(", ")}`
                              : ""}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => useEquipmentStore.getState().playRecording(rec.id)}
                          style={{
                            ...miniBtnStyle,
                            padding: "5px 9px",
                            flexShrink: 0,
                          }}
                        >
                          {isPlaying ? "STOP" : "PLAY"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const miniBtnStyle: React.CSSProperties = {
  background: "rgba(255, 255, 255, 0.05)",
  border: "1px solid rgba(135, 165, 163, 0.25)",
  borderRadius: 4,
  color: "#c5d6d5",
  padding: "3px 7px",
  fontSize: 11,
  fontFamily: "var(--font-mono, ui-monospace, monospace)",
  cursor: "pointer",
};
