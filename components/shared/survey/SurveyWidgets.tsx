"use client";

import React from "react";
import { PlayerPose } from "./surveyTypes";

export interface CompassProps {
  angle?: number; // degrees clockwise from North
  label?: string;
  className?: string;
}

export function SurveyCompassRose({
  angle = 0,
  label = "NORTH",
  className,
}: CompassProps) {
  return (
    <div
      className={className}
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        pointerEvents: "none",
      }}
      aria-label={`Compass rose pointing North with ${angle}° offset`}
    >
      <svg viewBox="-25 -25 50 50" width="46" height="46">
        <g transform={`rotate(${angle})`}>
          {/* North needle */}
          <polygon points="0,-22 4.5,0 0,-4 -4.5,0" fill="#ef4444" stroke="#7f1d1d" strokeWidth="0.5" />
          {/* South needle */}
          <polygon points="0,22 4.5,0 0,4 -4.5,0" fill="#64748b" stroke="#334155" strokeWidth="0.5" />
          <circle cx="0" cy="0" r="2.5" fill="#0f172a" stroke="#cbd5e1" strokeWidth="0.6" />
          <text
            x="0"
            y="-23"
            textAnchor="middle"
            fill="#ef4444"
            fontSize="8"
            fontWeight="bold"
            fontFamily="monospace"
          >
            N
          </text>
        </g>
      </svg>
      {label && (
        <span
          style={{
            font: "700 8px/1 monospace",
            letterSpacing: "0.12em",
            color: "#94a3b8",
            marginTop: "2px",
          }}
        >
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
}

export function SurveyScaleBar({
  meters = 100,
  className,
}: ScaleBarProps) {
  return (
    <div
      className={className}
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        pointerEvents: "none",
        background: "rgba(13, 21, 28, 0.85)",
        padding: "4px 8px",
        borderRadius: "3px",
        border: "1px solid #283e4a",
      }}
      aria-label={`Scale bar: 0 to ${meters} meters`}
    >
      <span
        style={{
          font: "700 8px/1 monospace",
          letterSpacing: "0.1em",
          color: "#94a3b8",
          marginBottom: "3px",
        }}
      >
        0 — {meters / 4} — {meters / 2} — {meters} METERS
      </span>
      <svg viewBox="0 0 100 10" width="100" height="10">
        <rect x="0" y="2" width="25" height="4" fill="#cbd5e1" stroke="#334155" strokeWidth="0.5" />
        <rect x="25" y="2" width="25" height="4" fill="#475569" stroke="#334155" strokeWidth="0.5" />
        <rect x="50" y="2" width="25" height="4" fill="#cbd5e1" stroke="#334155" strokeWidth="0.5" />
        <rect x="75" y="2" width="25" height="4" fill="#475569" stroke="#334155" strokeWidth="0.5" />
        <line x1="0" y1="0" x2="0" y2="8" stroke="#cbd5e1" strokeWidth="0.8" />
        <line x1="25" y1="0" x2="25" y2="8" stroke="#cbd5e1" strokeWidth="0.8" />
        <line x1="50" y1="0" x2="50" y2="8" stroke="#cbd5e1" strokeWidth="0.8" />
        <line x1="100" y1="0" x2="100" y2="8" stroke="#cbd5e1" strokeWidth="0.8" />
      </svg>
    </div>
  );
}

export interface PlayerMarkerProps {
  pose: PlayerPose;
  showLabel?: boolean;
}

export function SurveyPlayerMarker({ pose, showLabel = true }: PlayerMarkerProps) {
  // Convert Three.js yaw (radians) into SVG degrees.
  // In Three.js: yaw 0 is looking -Z (North in top-down SVG).
  // SVG top-down coordinates: +X is right, +Z is down.
  // A heading of 0 rad (facing -Z) means pointing up.
  // In SVG, pointing up is angle 0° if we draw an arrow pointing up.
  // When yaw turns right (clockwise, looking +X in 3D: yaw = -PI/2 in Three.js or standard math),
  // Three.js forward vector is: [-sin(yaw), 0, -cos(yaw)].
  // So angleInDegrees = (yaw in radians) * (180 / PI).
  // Notice: forward.x = -sin(yaw), forward.z = -cos(yaw).
  // Angle with North (dx, dz = 0, -1): atan2(dx, -dz) = atan2(-sin(yaw), cos(yaw)) = -yaw.
  const angleDeg = (-pose.yaw * 180) / Math.PI;

  return (
    <g
      id="survey-player-marker"
      transform={`translate(${pose.x}, ${pose.z})`}
      pointerEvents="none"
    >
      <defs>
        <filter id="playerRadarGlow" x="-50%" y="-50%" width="200%" height="200%">
          <feDropShadow dx="0" dy="0" stdDeviation="1.8" floodColor="#38bdf8" floodOpacity="0.9" />
        </filter>
      </defs>

      {/* Pulsing radar radius rings */}
      <circle r="6.0" fill="none" stroke="#38bdf8" strokeWidth="0.4" strokeDasharray="1.5 1.5" opacity="0.6">
        <animate attributeName="r" values="4;8;4" dur="2.4s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.7;0.2;0.7" dur="2.4s" repeatCount="indefinite" />
      </circle>

      {/* Direction Cone / Field of view */}
      <g transform={`rotate(${angleDeg})`}>
        <polygon
          points="0,0 -8,-16 8,-16"
          fill="rgba(56, 189, 248, 0.22)"
          stroke="#38bdf8"
          strokeWidth="0.5"
          strokeDasharray="1 1"
        />
        {/* Direction Arrow */}
        <polygon
          points="0,-6.5 3.5,2.5 0,1.0 -3.5,2.5"
          fill="#38bdf8"
          stroke="#0f172a"
          strokeWidth="0.7"
          filter="url(#playerRadarGlow)"
        />
      </g>

      {/* Core center dot */}
      <circle r="2.2" fill="#ffffff" stroke="#0284c7" strokeWidth="1.0" />

      {/* Coordinates / Floor badge */}
      {showLabel && (
        <g transform="translate(0, 7.5)">
          <rect
            x="-22"
            y="0"
            width="44"
            height="9"
            rx="2"
            fill="rgba(15, 23, 42, 0.88)"
            stroke="#38bdf8"
            strokeWidth="0.5"
          />
          <text
            x="0"
            y="6.2"
            textAnchor="middle"
            fill="#bae6fd"
            fontSize="4.8"
            fontFamily="monospace"
            fontWeight="bold"
          >
            {pose.currentFloor
              ? pose.currentFloor
              : `DATUM ${pose.feetY >= 0 ? "+" : ""}${pose.feetY.toFixed(1)}m`}
          </text>
        </g>
      )}
    </g>
  );
}
