"use client";

import React from "react";
import type { EquipmentId } from "@/lib/equipment/equipmentRegistry";

interface IconProps {
  id: EquipmentId;
  size?: number;
  color?: string;
  strokeWidth?: number;
}

/** Line-drawn instrument icons (no emoji) shared by the wheel, HUD and loadout. */
export function EquipmentIcon({ id, size = 24, color = "currentColor", strokeWidth = 1.4 }: IconProps) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 32 32",
    fill: "none",
    stroke: color,
    strokeWidth,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (id) {
    case "hydrophone-kit":
      return (
        <svg {...common}>
          <path d="M16 4v8" />
          <rect x="12" y="12" width="8" height="13" rx="4" />
          <path d="M16 25v3" />
          <path d="M6 15c1.5 2 1.5 4 0 6" />
          <path d="M26 15c-1.5 2-1.5 4 0 6" />
          <path d="M9 12.5c1.2 3.4 1.2 7.6 0 11" />
          <path d="M23 12.5c-1.2 3.4-1.2 7.6 0 11" />
        </svg>
      );
    case "laser-prism-kit":
      return (
        <svg {...common}>
          <path d="M16 5l10 17H6L16 5z" />
          <path d="M16 12v10" />
          <path d="M3 16h4" />
          <path d="M25 16h4" />
          <circle cx="16" cy="22" r="1" fill={color} stroke="none" />
        </svg>
      );
    case "uv-lamp":
      return (
        <svg {...common}>
          <path d="M12 14l6-6 6 6-6 6H12v-6z" />
          <path d="M6 8l4 4" />
          <path d="M6 16l4 0" />
          <path d="M8 22l3.5-3.2" />
          <path d="M12 8l2 2" />
        </svg>
      );
    case "timing-calibrator":
      return (
        <svg {...common}>
          <rect x="5" y="7" width="22" height="18" rx="2.5" />
          <circle cx="13" cy="16" r="4.5" />
          <path d="M13 16l2.6-2.6" />
          <path d="M22 12v8" />
          <path d="M20 16h4" />
        </svg>
      );
  }
}
