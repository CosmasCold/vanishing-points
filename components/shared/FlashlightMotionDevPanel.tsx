"use client";

import { useEffect, useState } from "react";
import {
  DEFAULT_FLASHLIGHT_MOTION_TUNING,
  FlashlightMotionTuning,
  getFlashlightMotionTuning,
  resetFlashlightMotionTuning,
  setFlashlightMotionTuning,
} from "@/lib/cinematics/flashlightMotion";

type SliderSpec = {
  key: keyof FlashlightMotionTuning;
  label: string;
  min: number;
  max: number;
  step: number;
  unit?: string;
};

const SLIDERS: SliderSpec[] = [
  { key: "idleBreathAmpDeg", label: "Idle Breathing", min: 0, max: 2.0, step: 0.02, unit: "°" },
  { key: "breathFrequency", label: "Breathing Freq", min: 0.12, max: 0.45, step: 0.01, unit: "Hz" },
  { key: "idleHandDriftDeg", label: "Idle Hand Drift", min: 0, max: 1.2, step: 0.02, unit: "°" },
  { key: "walkSwayAmpDeg", label: "Walk Sway", min: 0, max: 3.5, step: 0.05, unit: "°" },
  { key: "walkVerticalAmp", label: "Walk Vertical", min: 0, max: 0.08, step: 0.002, unit: "m" },
  { key: "runSwayAmpDeg", label: "Run Sway", min: 0, max: 6.0, step: 0.05, unit: "°" },
  { key: "runVerticalAmp", label: "Run Vertical", min: 0, max: 0.12, step: 0.002, unit: "m" },
  { key: "turnLagStrength", label: "Turn-Lag Strength", min: 0, max: 2.5, step: 0.05 },
  { key: "springDamping", label: "Spring Damping ζ", min: 0.45, max: 1.3, step: 0.02 },
  { key: "settlingTime", label: "Settling Time", min: 0.2, max: 1.2, step: 0.02, unit: "s" },
  { key: "maxAngularDeg", label: "Max Angular Disp", min: 1.0, max: 8.0, step: 0.1, unit: "°" },
  { key: "positionalSwayAmp", label: "Positional Sway", min: 0, max: 2.0, step: 0.05, unit: "×" },
];

export default function FlashlightMotionDevPanel() {
  const [open, setOpen] = useState(false);
  const [tuning, setTuning] = useState<FlashlightMotionTuning>(() => ({ ...getFlashlightMotionTuning() }));

  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "F8" && !e.repeat) {
        e.preventDefault();
        setTuning({ ...getFlashlightMotionTuning() });
        setOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  if (process.env.NODE_ENV !== "development") return null;

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          setTuning({ ...getFlashlightMotionTuning() });
          setOpen(true);
        }}
        title="Open Flashlight Motion Tuner (F8)"
        style={{
          position: "fixed",
          right: 12,
          bottom: 12,
          zIndex: 9999,
          fontSize: 11,
          fontFamily: "monospace",
          padding: "4px 8px",
          background: "rgba(10, 14, 18, 0.72)",
          color: "#cbd5e1",
          border: "1px solid rgba(148, 163, 184, 0.25)",
          borderRadius: 4,
          cursor: "pointer",
        }}
      >
        TORCH [F8]
      </button>
    );
  }

  return (
    <div
      style={{
        position: "fixed",
        right: 12,
        bottom: 12,
        zIndex: 9999,
        width: 280,
        maxHeight: "80vh",
        overflowY: "auto",
        padding: 12,
        background: "rgba(10, 14, 18, 0.88)",
        color: "#e2e8f0",
        border: "1px solid rgba(148, 163, 184, 0.3)",
        borderRadius: 6,
        fontFamily: "monospace",
        fontSize: 11,
        backdropFilter: "blur(6px)",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <span style={{ fontWeight: 700, letterSpacing: "0.06em" }}>FLASHLIGHT MOTION [F8]</span>
        <div style={{ display: "flex", gap: 6 }}>
          <button
            type="button"
            onClick={() => setTuning({ ...resetFlashlightMotionTuning() })}
            style={{
              padding: "2px 6px",
              background: "rgba(51, 65, 85, 0.7)",
              color: "#e2e8f0",
              border: "1px solid rgba(148, 163, 184, 0.3)",
              borderRadius: 3,
              cursor: "pointer",
            }}
          >
            Reset
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            style={{
              padding: "2px 6px",
              background: "rgba(51, 65, 85, 0.7)",
              color: "#e2e8f0",
              border: "1px solid rgba(148, 163, 184, 0.3)",
              borderRadius: 3,
              cursor: "pointer",
            }}
          >
            ×
          </button>
        </div>
      </div>

      {SLIDERS.map((s) => {
        const val = tuning[s.key] ?? DEFAULT_FLASHLIGHT_MOTION_TUNING[s.key];
        return (
          <label key={s.key} style={{ display: "block", marginBottom: 7 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 2 }}>
              <span style={{ color: "#94a3b8" }}>{s.label}</span>
              <span>
                {val.toFixed(s.step < 0.01 ? 3 : 2)}
                {s.unit ?? ""}
              </span>
            </div>
            <input
              type="range"
              min={s.min}
              max={s.max}
              step={s.step}
              value={val}
              onChange={(e) => {
                const next = parseFloat(e.target.value);
                setFlashlightMotionTuning({ [s.key]: next });
                setTuning((prev) => ({ ...prev, [s.key]: next }));
              }}
              style={{ width: "100%", accentColor: "#f59e0b" }}
            />
          </label>
        );
      })}
    </div>
  );
}
