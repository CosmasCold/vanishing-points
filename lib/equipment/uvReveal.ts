"use client";

import { useUvLampStore } from "./uvLampStore";
import * as THREE from "three";

export interface UvRevealCondition {
  /** Evidence id from the investigation system */
  evidenceId: string;
  /** World-space position of the evidence */
  position: [number, number, number];
  /** Maximum distance (m) at which UV reveal works */
  maxDistance?: number;
  /** Minimum UV intensity required (0-1) */
  minIntensity?: number;
}

/**
 * Check whether UV reveal conditions are currently met for a given position.
 * Returns true only when:
 *  - UV lamp is equipped (carried)
 *  - UV-A mode is active
 *  - Investigator is within maxDistance of the evidence position
 */
export function isUvRevealActive(
  lampEquipped: boolean,
  lampMode: "uv" | "white",
  investigatorPos: THREE.Vector3,
  evidencePos: THREE.Vector3,
  maxDistance: number = 2.5,
): boolean {
  if (!lampEquipped) return false;
  if (lampMode !== "uv") return false;
  const dist = investigatorPos.distanceTo(evidencePos);
  return dist <= maxDistance;
}

/**
 * React hook that returns whether UV reveal is currently active.
 * Components can use this to conditionally render UV-revealable content.
 */
export function useUvRevealActive(): boolean {
  const stage = useUvLampStore((s) => s.stage);
  const mode = useUvLampStore((s) => s.mode);
  return stage === "carried" && mode === "uv";
}

/**
 * React hook that returns UV lamp state for conditional rendering.
 */
export function useUvLampState() {
  const stage = useUvLampStore((s) => s.stage);
  const mode = useUvLampStore((s) => s.mode);
  return {
    equipped: stage === "carried",
    uvMode: mode === "uv",
    whiteMode: mode === "white",
  };
}