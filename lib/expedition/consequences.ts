"use client";

import type { IncidentClassification } from "./types";

/** Shared impact consequence rules. Pure: no store, no DOM. */

/** Centralised consequence tuning. Gameplay values, not medical ones. */
export const CONSEQUENCE_TUNING = {
  /** Vertical impact speeds (m/s) that separate the bands. */
  ORDINARY_SPEED: 1.2,
  MODERATE_SPEED: 4.0,
  SERIOUS_SPEED: 7.5,
  CRITICAL_SPEED: 11.5,
  /** Fall distance (m) that alone makes an impact critical. */
  CRITICAL_FALL_DISTANCE: 8.5,
  /** A fall of at least this distance from an ordinary impact leaves a strain. */
  MILD_INJURY_FALL_DISTANCE: 2.6,
  /** Water landings soften one band when the water is deep enough. */
  WATER_CUSHION_DEPTH: 1.1,
  /** Flat landing surfaces sting more than soft terrain. */
  SURFACE_FACTORS: { ground: 1, water: 0.55, unknown: 1 } as const,
  /** A body already critical cannot survive another significant impact. */
  CRITICAL_SECOND_IMPACT_SPEED: 3.2,
} as const;

export interface ImpactContext {
  waterDepth?: number;
  impairment?: number;
  balanceForgiveness?: number;
  surfaceSoftness?: number;
}

export function classifyImpact(speed: number, fallDistance: number, surface: "ground" | "water" | "unknown", context: ImpactContext = {}): IncidentClassification {
  const T = CONSEQUENCE_TUNING;
  // Unknown or shallow water is not a verified safe landing.
  const factor = surface === "water" && (context.waterDepth ?? 0) >= T.WATER_CUSHION_DEPTH ? T.SURFACE_FACTORS.water : 1;
  const forgiveness = Math.max(0.5, Math.min(3, context.balanceForgiveness ?? 1));
  const injury = Math.max(0, Math.min(1, context.impairment ?? 0));
  const softness = surface === "ground" ? Math.max(0, Math.min(1, context.surfaceSoftness ?? 0)) : 0;
  const effective = Math.max(0, speed) * factor * (1 - softness * 0.15) * (1 + injury * 0.12) / Math.sqrt(forgiveness);
  if (fallDistance >= T.CRITICAL_FALL_DISTANCE || effective >= T.CRITICAL_SPEED) return "critical";
  if (effective >= T.SERIOUS_SPEED) return "serious";
  if (effective >= T.MODERATE_SPEED) return "heavy";
  if (fallDistance >= T.MILD_INJURY_FALL_DISTANCE) return "moderate";
  if (effective >= T.ORDINARY_SPEED) return "ordinary";
  return "minor";
}
