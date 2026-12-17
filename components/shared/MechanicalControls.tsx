"use client";

import { useRef, useState } from "react";
import { playTick } from "./investigatorAudio";

export function RotaryVernierDial({
  value,
  min,
  max,
  step,
  onChange,
  format = (v: number) => v.toFixed(3),
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
}) {
  const [dragging, setDragging] = useState(false);
  const start = useRef({ y: 0, v: value });

  const clampStep = (v: number) => {
    const stepped = Math.round((v - min) / step) * step + min;
    return Math.min(max, Math.max(min, stepped));
  };

  const onPointerDown = (e: React.PointerEvent) => {
    setDragging(true);
    start.current = { y: e.clientY, v: value };
    (e.target as any).setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging) return;
    const delta = (start.current.y - e.clientY) / 80;
    const range = max - min;
    const next = clampStep(start.current.v + delta * range);
    if (next !== value) {
      onChange(next);
      playTick();
    }
  };
  const onPointerUp = () => setDragging(false);
  const onWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const dir = e.deltaY < 0 ? 1 : -1;
    const next = clampStep(value + dir * step);
    if (next !== value) {
      onChange(next);
      playTick();
    }
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      const next = clampStep(value - step);
      if (next !== value) { onChange(next); playTick(); }
    } else if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      const next = clampStep(value + step);
      if (next !== value) { onChange(next); playTick(); }
    }
  };

  const pct = (value - min) / (max - min);
  const angle = -135 + pct * 270;

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <div
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onWheel={onWheel}
        onKeyDown={onKeyDown}
        style={{ width: 52, height: 52, position: "relative", cursor: "ns-resize", outline: "none" }}
      >
        <svg width="52" height="52" viewBox="0 0 52 52">
          <circle cx="26" cy="26" r="24" fill="rgba(18,20,24,0.95)" stroke="rgba(232,226,213,0.25)" strokeWidth="1" />
          {Array.from({ length: 24 }).map((_, i) => {
            const a = (-135 + i * (270 / 23)) * (Math.PI / 180);
            const x1 = 26 + Math.cos(a) * 19;
            const y1 = 26 + Math.sin(a) * 19;
            const x2 = 26 + Math.cos(a) * 23;
            const y2 = 26 + Math.sin(a) * 23;
            return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(232,226,213,0.35)" strokeWidth="0.8" />;
          })}
          <path
            d={`M 26 26 m 0 -19 A 19 19 0 ${pct > 0.5 ? 1 : 0} 1 ${26 + 19 * Math.cos((angle * Math.PI) / 180)} ${26 + 19 * Math.sin((angle * Math.PI) / 180)}`}
            stroke="#c99a45"
            strokeWidth="2"
            fill="none"
            opacity="0.85"
          />
          <g transform={`rotate(${angle} 26 26)`}>
            <line x1="26" y1="26" x2="26" y2="9" stroke="#dfb462" strokeWidth="1.6" />
            <circle cx="26" cy="9" r="2" fill="#dfb462" />
          </g>
          <circle cx="26" cy="26" r="6" fill="rgba(30,32,36,0.95)" stroke="rgba(232,226,213,0.2)" strokeWidth="0.8" />
        </svg>
      </div>
      <div style={{ fontFamily: "monospace", fontSize: 11, color: "#c99a45", minWidth: 64, textAlign: "right" }}>{format(value)}</div>
    </div>
  );
}

export function DetentSwitch({
  value,
  options,
  onChange,
}: {
  value: string;
  options: [string, string];
  onChange: (v: string) => void;
}) {
  const activeIndex = options.indexOf(value);
  const other = activeIndex === 0 ? options[1] : options[0];
  return (
    <button
      type="button"
      onClick={() => {
        onChange(other);
        playTick();
      }}
      style={{
        width: 92,
        height: 30,
        position: "relative",
        background: "rgba(18,20,24,0.9)",
        border: "none",
        borderRadius: 999,
        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.05), 0 4px 12px rgba(0,0,0,0.3)",
        cursor: "pointer",
        padding: 0,
      }}
    >
      <div style={{ position: "absolute", top: 4, bottom: 4, left: activeIndex === 0 ? 4 : 52, width: 36, borderRadius: 999, background: "rgba(201,154,69,0.28)", boxShadow: "0 2px 8px rgba(201,154,69,0.35), inset 0 1px 0 rgba(255,240,200,0.12)", transition: "left 160ms cubic-bezier(0.22,1,0.36,1)" }} />
      <span style={{ position: "absolute", left: 6, top: 7, fontFamily: "monospace", fontSize: 9, color: activeIndex === 0 ? "#f4ecdc" : "rgba(234,228,215,0.4)" }}>{options[0]}</span>
      <span style={{ position: "absolute", right: 6, top: 7, fontFamily: "monospace", fontSize: 9, color: activeIndex === 1 ? "#f4ecdc" : "rgba(234,228,215,0.4)" }}>{options[1]}</span>
    </button>
  );
}

export function PresetSelector({
  value,
  options,
  onChange,
}: {
  value: string;
  options: string[];
  onChange: (v: string) => void;
}) {
  return (
    <div style={{ display: "flex", gap: 4 }}>
      {options.map((opt) => (
        <button
          key={opt}
          type="button"
          onClick={() => {
            onChange(opt);
            playTick();
          }}
          style={{
            padding: "6px 12px",
            fontFamily: "monospace",
            fontSize: 9,
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            color: value === opt ? "#f4ecdc" : "rgba(234,228,215,0.55)",
            background: value === opt ? "rgba(201,154,69,0.20)" : "rgba(234,228,215,0.04)",
            border: "none",
            borderRadius: 999,
            boxShadow: value === opt ? "0 4px 12px rgba(201,154,69,0.2)" : "none",
            cursor: "pointer",
          }}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}
