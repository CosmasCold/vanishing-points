"use client";

import { useEffect, useRef } from "react";
import { useGameStore } from "@/stores/gameStore";
import { inputManager } from "@/lib/input/InputManager";
import { vpTheme } from "./investigatorTheme";

const CASE_SITE_NAMES: Record<string, string> = {
  "case-01": "St. Elmo Lighthouse",
  "case-02": "Falkenruh Sanatorium",
  "case-03": "Borovsko",
  "case-04": "Ani",
  "case-05": "Sedlec Ossuary",
  "case-06": "Canfranc Station",
  "case-07": "Gedi",
  "case-08": "Vallencourt Estate",
  "case-09": "Hashima Island",
  "case-10": "Goli Otok",
  "case-11": "Villa Epecuén",
  "case-12": "Kamen-12",
  "case-13": "Veyrsk",
  "case-14": "Voron-2",
  "case-15": "St Kilda",
};

const THROTTLE_MS = 66; // ~15 Hz

export default function FieldCameraOverlay() {
  const phase = useGameStore((state) => state.session.phase);
  const currentCaseId = useGameStore((state) => state.session.currentCaseId);

  const rootRef = useRef<HTMLDivElement>(null);
  const recDotRef = useRef<HTMLSpanElement>(null);
  const timecodeRef = useRef<HTMLSpanElement>(null);
  const siteNameRef = useRef<HTMLSpanElement>(null);
  const audioLRef = useRef<HTMLDivElement>(null);
  const audioRRef = useRef<HTMLDivElement>(null);
  const isoRef = useRef<HTMLSpanElement>(null);

  const visibleRef = useRef(false);
  const lastUpdateRef = useRef(0);
  const startTimeRef = useRef(0);
  const frameCountRef = useRef(0);

  const siteName = currentCaseId ? (CASE_SITE_NAMES[currentCaseId] ?? currentCaseId) : "";

  // Update site name via ref (not state) to avoid re-render
  useEffect(() => {
    if (siteNameRef.current) {
      siteNameRef.current.textContent = siteName;
    }
  }, [siteName]);

  useEffect(() => {
    if (phase !== "case") {
      visibleRef.current = false;
      if (rootRef.current) {
        rootRef.current.style.opacity = "0";
        rootRef.current.style.pointerEvents = "none";
      }
      return;
    }

    visibleRef.current = true;
    startTimeRef.current = performance.now();
    frameCountRef.current = 0;

    let rafId = 0;

    const update = (now: number) => {
      rafId = requestAnimationFrame(update);

      // Check if any overlay is open
      const ctx = inputManager.getContext();
      const paused = ctx === "PAUSED";
      const survey = ctx === "SURVEY";
      const crtOpen = !!document.querySelector("[data-archive-terminal-controls]");
      const mapOpen = !!document.querySelector("[data-archive-map-open]");

      const shouldShow = !paused && !survey && !crtOpen && !mapOpen;

      if (rootRef.current) {
        const targetOpacity = shouldShow ? "1" : "0";
        if (rootRef.current.style.opacity !== targetOpacity) {
          rootRef.current.style.opacity = targetOpacity;
        }
      }

      if (!shouldShow) return;

      // Throttle DOM updates to ~15 Hz
      if (now - lastUpdateRef.current < THROTTLE_MS) return;
      lastUpdateRef.current = now;

      // Timecode SMPTE HH:MM:SS:FF (frames at 24fps)
      const elapsed = now - startTimeRef.current;
      const totalFrames = Math.floor((elapsed / 1000) * 24);
      const ff = totalFrames % 24;
      const ss = Math.floor(totalFrames / 24) % 60;
      const mm = Math.floor(totalFrames / (24 * 60)) % 60;
      const hh = Math.floor(totalFrames / (24 * 60 * 60)) % 24;

      if (timecodeRef.current) {
        timecodeRef.current.textContent =
          `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}:${String(ff).padStart(2, "0")}`;
      }

      // Audio level meter — subtle reaction to movement/ambient
      const t = now / 1000;
      const baseLevel = 0.35 + 0.15 * Math.sin(t * 0.7);
      const lLevel = Math.min(1, baseLevel + 0.1 * Math.sin(t * 1.3));
      const rLevel = Math.min(1, baseLevel + 0.08 * Math.sin(t * 1.7 + 0.5));

      if (audioLRef.current) {
        audioLRef.current.style.width = `${lLevel * 100}%`;
      }
      if (audioRRef.current) {
        audioRRef.current.style.width = `${rLevel * 100}%`;
      }

      // ISO readout based on flashlight state
      const flashlightOn = typeof window !== "undefined"
        ? (window as unknown as { __stElmoFlashlightOn?: boolean }).__stElmoFlashlightOn !== false
        : true;
      const iso = flashlightOn ? "400" : "1600";

      if (isoRef.current) {
        isoRef.current.textContent = `ISO ${iso}`;
      }
    };

    rafId = requestAnimationFrame(update);

    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [phase]);

  if (phase !== "case") return null;

  return (
    <div
      ref={rootRef}
      style={{
        position: "fixed",
        inset: 0,
        pointerEvents: "none",
        zIndex: 25,
        opacity: 0,
        transition: "opacity 300ms ease",
        willChange: "opacity",
      }}
    >
      {/* Lens vignette */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "radial-gradient(ellipse at center, transparent 85%, rgba(0,0,0,0.35) 100%)",
          pointerEvents: "none",
        }}
      />

      {/* CMOS sensor grain */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity: 0.025,
          mixBlendMode: "overlay",
          pointerEvents: "none",
          backgroundImage: `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%25' height='100%25' filter='url(%23n)' opacity='0.9'/></svg>")`,
          backgroundSize: "120px 120px",
        }}
      />

      {/* Corner framing brackets (L-shaped, SVG) */}
      <svg
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          pointerEvents: "none",
        }}
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        {/* Top-left */}
        <path d="M 4 12 L 4 4 L 12 4" fill="none" stroke="rgba(234,228,215,0.32)" strokeWidth="0.15" />
        {/* Top-right */}
        <path d="M 88 4 L 96 4 L 96 12" fill="none" stroke="rgba(234,228,215,0.32)" strokeWidth="0.15" />
        {/* Bottom-left */}
        <path d="M 4 88 L 4 96 L 12 96" fill="none" stroke="rgba(234,228,215,0.32)" strokeWidth="0.15" />
        {/* Bottom-right */}
        <path d="M 88 96 L 96 96 L 96 88" fill="none" stroke="rgba(234,228,215,0.32)" strokeWidth="0.15" />
      </svg>

      {/* Top-left camera header */}
      <div
        style={{
          position: "absolute",
          top: 16,
          left: 20,
          display: "flex",
          alignItems: "center",
          gap: 10,
          pointerEvents: "none",
        }}
      >
        {/* REC dot */}
        <span
          ref={recDotRef}
          style={{
            width: 8,
            height: 8,
            borderRadius: "50%",
            background: "rgba(212, 80, 80, 0.85)",
            boxShadow: "0 0 6px rgba(212, 80, 80, 0.5)",
            animation: "vpFieldRecPulse 1.6s ease-in-out infinite",
          }}
        />
        {/* Timecode */}
        <span
          ref={timecodeRef}
          style={{
            fontFamily: vpTheme.font.mono,
            fontSize: 12,
            fontWeight: 500,
            letterSpacing: "0.08em",
            color: "rgba(234, 228, 215, 0.7)",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          00:00:00:00
        </span>
        {/* Site name */}
        <span
          ref={siteNameRef}
          style={{
            fontFamily: vpTheme.font.mono,
            fontSize: 10,
            fontWeight: 400,
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            color: "rgba(234, 228, 215, 0.45)",
            marginLeft: 8,
          }}
        >
          {siteName}
        </span>
      </div>

      {/* Top-right audio level meter */}
      <div
        style={{
          position: "absolute",
          top: 16,
          right: 20,
          display: "flex",
          flexDirection: "column",
          gap: 3,
          pointerEvents: "none",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span
            style={{
              fontFamily: vpTheme.font.mono,
              fontSize: 8,
              letterSpacing: "0.12em",
              color: "rgba(234, 228, 215, 0.35)",
              width: 10,
            }}
          >
            L
          </span>
          <div
            style={{
              width: 60,
              height: 4,
              background: "rgba(234, 228, 215, 0.06)",
              borderRadius: 1,
              overflow: "hidden",
            }}
          >
            <div
              ref={audioLRef}
              style={{
                height: "100%",
                width: "35%",
                background: "rgba(201, 154, 69, 0.55)",
                borderRadius: 1,
                transition: "width 100ms linear",
              }}
            />
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span
            style={{
              fontFamily: vpTheme.font.mono,
              fontSize: 8,
              letterSpacing: "0.12em",
              color: "rgba(234, 228, 215, 0.35)",
              width: 10,
            }}
          >
            R
          </span>
          <div
            style={{
              width: 60,
              height: 4,
              background: "rgba(234, 228, 215, 0.06)",
              borderRadius: 1,
              overflow: "hidden",
            }}
          >
            <div
              ref={audioRRef}
              style={{
                height: "100%",
                width: "35%",
                background: "rgba(201, 154, 69, 0.55)",
                borderRadius: 1,
                transition: "width 100ms linear",
              }}
            />
          </div>
        </div>
      </div>

      {/* Bottom-edge exposure readout */}
      <div
        style={{
          position: "absolute",
          bottom: 16,
          left: "50%",
          transform: "translateX(-50%)",
          display: "flex",
          alignItems: "center",
          gap: 8,
          pointerEvents: "none",
        }}
      >
        <span
          style={{
            fontFamily: vpTheme.font.mono,
            fontSize: 10,
            fontWeight: 400,
            letterSpacing: "0.12em",
            color: "rgba(234, 228, 215, 0.35)",
          }}
        >
          24mm · F2.8 · 1/60 ·
        </span>
        <span
          ref={isoRef}
          style={{
            fontFamily: vpTheme.font.mono,
            fontSize: 10,
            fontWeight: 500,
            letterSpacing: "0.12em",
            color: "rgba(201, 154, 69, 0.6)",
          }}
        >
          ISO 400
        </span>
      </div>

      <style>{`
        @keyframes vpFieldRecPulse {
          0%, 100% { opacity: 0.85; transform: scale(1); }
          50% { opacity: 0.4; transform: scale(0.85); }
        }
      `}</style>
    </div>
  );
}
