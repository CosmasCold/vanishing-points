"use client";

import { useTimingCalibratorStore } from "./timingCalibratorStore";
import * as THREE from "three";

export interface TimingCalibrationTarget {
  /** Identifier for the signal box / relay cabinet / junction */
  targetId: string;
  /** World-space position of the target */
  position: [number, number, number];
  /** Target cadence / frequency in Hz */
  frequencyHz: number;
  /** Maximum distance (m) at which calibration works */
  maxDistance?: number;
  /** Calibration tolerance in ms (default 2) */
  toleranceMs?: number;
}

/**
 * Check whether timing calibration conditions are currently met for a given position.
 * Returns true only when:
 *  - Calibrator is equipped (carried)
 *  - Investigator is within maxDistance of the target position
 */
export function isTimingCalibrationActive(
  calibratorEquipped: boolean,
  investigatorPos: THREE.Vector3,
  targetPos: THREE.Vector3,
  maxDistance: number = 3.0,
): boolean {
  if (!calibratorEquipped) return false;
  const dist = investigatorPos.distanceTo(targetPos);
  return dist <= maxDistance;
}

/**
 * React hook that returns whether the timing calibrator is currently active.
 * Components can use this to conditionally render calibration targets.
 */
export function useTimingCalibrationActive(): boolean {
  const stage = useTimingCalibratorStore((s) => s.stage);
  return stage === "carried";
}

/**
 * React hook that returns timing calibrator state for conditional rendering.
 */
export function useTimingCalibratorState() {
  const stage = useTimingCalibratorStore((s) => s.stage);
  const mode = useTimingCalibratorStore((s) => s.mode);
  const frequencyHz = useTimingCalibratorStore((s) => s.frequencyHz);
  const phaseOffsetMs = useTimingCalibratorStore((s) => s.phaseOffsetMs);
  const isLocked = useTimingCalibratorStore((s) => s.isLocked);
  return {
    equipped: stage === "carried",
    listenMode: mode === "listen",
    syncMode: mode === "sync",
    frequencyHz,
    phaseOffsetMs,
    isLocked,
  };
}