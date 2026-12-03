"use client";

import React from "react";
import { PlayerPose } from "./surveyTypes";

export interface CompassProps {
  angle?: number; // degrees clockwise from North
  label?: string;
  className?: string;
  size?: number;
  tone?: "dark" | "paper";
}

const ROSE = {
  dark: { ring: "rgba(196,176,136,0.35)", tick: "rgba(196,176,136,0.35)", text: "rgba(236,228,210,0.55)", north: "#c9a45c", south: "rgba(236,228,210,0.28)", hub: "#0c1013", hubEdge: "rgba(127,212,216,0.5)" },
  paper: { ring: "rgba(60,48,32,0.35)", tick: "rgba(60,48,32,0.3)", text: "rgba(52,42,28,0.6)", north: "#8f3f2e", south: "rgba(52,42,28,0.4)", hub: "#d9cfb1", hubEdge: "rgba(60,48,32,0.5)" },
};

export function SurveyCompassRose({
  angle = 0,
  label = "NORTH",
  className,
  size = 58,
  tone = "dark",
}: CompassProps) {
  const c = ROSE[tone];
  return (
    <div
      className={className}
      style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3, pointerEvents: "none" }}
      aria-label={`Compass rose pointing North${angle ? ` with ${angle}° offset` : ""}`}
    >
      <svg viewBox="-30 -30 60 60" width={size} height={size} aria-hidden>
        <circle r="27" fill="none" stroke={c.ring} strokeWidth="0.8" />
        <circle r="21.5" fill="none" stroke={c.tick} strokeWidth="0.35" strokeDasharray="0.8 3" />
        <g transform={`rotate(${angle})`}>
          {Array.from({ length: 12 }).map((_, i) => (
            <line key={i} x1="0" y1="-27" x2="0" y2={i % 3 === 0 ? "-23.5" : "-25.5"} stroke={c.tick} strokeWidth={i % 3 === 0 ? 0.9 : 0.5} transform={`rotate(${i * 30})`} />
          ))}
          <polygon points="0,-19 3.6,0 0,-2.6 -3.6,0" fill={c.north} />
          <polygon points="0,19 3.6,0 0,2.6 -3.6,0" fill={c.south} />
          <circle r="2.4" fill={c.hub} stroke={c.hubEdge} strokeWidth="0.8" />
        </g>
        <text x="0" y="-24.5" textAnchor="middle" fill={c.north} fontSize="4.6" fontFamily="ui-monospace, monospace" letterSpacing="0.5">N</text>
      </svg>
      {label && (
        <span style={{ font: "500 7px/1 ui-monospace, SFMono-Regular, Menlo, monospace", letterSpacing: "0.22em", color: c.text, textTransform: "uppercase", whiteSpace: "nowrap" }}>
          {label}
        </span>
      )}
    </div>
  );
}

export interface ScaleBarProps {
  meters?: number;
  widthPx?: number;
  className?: string;
  tone?: "dark" | "paper";
}

export function SurveyScaleBar({
  meters = 100,
  className,
  tone = "dark",
}: ScaleBarProps) {
  const dark = tone === "dark";
  const fg = dark ? "rgba(236,228,210,0.55)" : "rgba(52,42,28,0.62)";
  const bg = dark ? "rgba(8,12,15,0.55)" : "rgba(217,207,177,0.8)";
  const edge = dark ? "rgba(127,212,216,0.18)" : "rgba(60,48,32,0.25)";
  return (
    <div className={className} style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 4, pointerEvents: "none", padding: "6px 9px", background: bg, border: `1px solid ${edge}` }} aria-label={`Scale bar: 0 to ${meters} meters`}>
      <span style={{ font: "500 7px/1 ui-monospace, monospace", letterSpacing: "0.16em", color: fg, textTransform: "uppercase" }}>
        0 — {meters / 2} — {meters} m
      </span>
      <svg viewBox="0 0 100 8" width="96" height="8" aria-hidden>
        <rect x="0" y="2.5" width="50" height="3" fill={fg} opacity="0.9" />
        <rect x="50" y="2.5" width="50" height="3" fill="none" stroke={fg} strokeWidth="1" />
        {[0, 50, 100].map((x) => <line key={x} x1={x} y1="0" x2={x} y2="8" stroke={fg} strokeWidth="1" />)}
      </svg>
    </div>
  );
}

export interface PlayerMarkerProps {
  pose: PlayerPose;
  showLabel?: boolean;
  /** Relative scale for the whole marker. Defaults to a survey-sheet-friendly 1. */
  scale?: number;
  tone?: "dark" | "paper";
  /** Ambient locator pulse; disabled for reduced-motion preferences. */
  pulse?: boolean;
}

export function SurveyPlayerMarker({ pose, showLabel = true, scale = 1, tone = "dark", pulse = true }: PlayerMarkerProps) {
  // Convert Three.js yaw (radians) into SVG degrees.
  // Three.js forward is [-sin(yaw), 0, -cos(yaw)]; SVG +Z is down.
  const angleDeg = (-pose.yaw * 180) / Math.PI;
  const s = scale;
  const accent = tone === "dark" ? "#7fd4d8" : "#2f6f78";
  const plate = tone === "dark" ? "rgba(8, 14, 17, 0.9)" : "rgba(217, 207, 177, 0.94)";
  const ink = tone === "dark" ? "#cdeef0" : "#2b2a22";
  const floorLabel = pose.currentFloor ? pose.currentFloor : `DATUM ${pose.feetY >= 0 ? "+" : ""}${pose.feetY.toFixed(1)}m`;

  return (
    <g id="survey-player-marker" transform={`translate(${pose.x}, ${pose.z})`} pointerEvents="none">
      <g transform={`scale(${s})`}>
        {/* Locator reticle */}
        <circle r="5.2" fill="none" stroke={accent} strokeWidth="0.35" strokeDasharray="1 2.2" opacity="0.55">
          {pulse && <animate attributeName="opacity" values="0.55;0.18;0.55" dur="3.2s" repeatCount="indefinite" />}
        </circle>
        <circle r="2.6" fill="none" stroke={accent} strokeWidth="0.25" opacity="0.5" />
        {/* Facing cone */}
        <g transform={`rotate(${angleDeg})`}>
          <path d="M 0 0 L -2.9 -6.6 A 7.1 7.1 0 0 1 2.9 -6.6 Z" fill={accent} opacity="0.16" />
          <path d="M 0 -3.6 L 2 -0.4 L 0 -1.1 L -2 -0.4 Z" fill={accent} stroke={tone === "dark" ? "#0b1114" : "#d9cfb1"} strokeWidth="0.3" />
        </g>
        <circle r="1.05" fill={tone === "dark" ? "#f2fbfb" : "#2b2a22"} stroke={accent} strokeWidth="0.4" />
        {showLabel && (
          <g transform="translate(0, 6.6)">
            <rect x={-(Math.max(floorLabel.length, 4) * 0.86 + 1.6) / 2} y="0" width={Math.max(floorLabel.length, 4) * 0.86 + 1.6} height="3.5" rx="0.35" fill={plate} stroke={accent} strokeWidth="0.22" opacity="0.96" />
            <text x="0" y="2.55" textAnchor="middle" fill={ink} fontSize="1.85" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" letterSpacing="0.12">
              {floorLabel}
            </text>
          </g>
        )}
      </g>
    </g>
  );
}
