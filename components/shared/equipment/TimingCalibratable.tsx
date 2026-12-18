"use client";

import React, { useEffect, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useTimingCalibrationActive } from "@/lib/equipment/timingCalibration";
import { useTimingCalibratorStore } from "@/lib/equipment/timingCalibratorStore";

interface TimingCalibratableProps {
  /** Identifier for the target */
  targetId: string;
  /** World-space position of the target */
  position: [number, number, number];
  /** Target cadence / frequency in Hz */
  frequencyHz: number;
  /** Maximum distance for calibration (default 3.0m) */
  maxDistance?: number;
  /** Calibration tolerance in ms (default 2) */
  toleranceMs?: number;
  /** Children rendered when within range */
  children: React.ReactNode;
  /** Optional: callback when calibration completes */
  onCalibrated?: () => void;
}

/**
 * Renders children and feeds live phaseOffsetMs to the store when the player
 * is within range with the calibrator equipped.
 */
export function TimingCalibratable({
  targetId,
  position,
  frequencyHz,
  maxDistance = 3.0,
  toleranceMs = 2,
  children,
  onCalibrated,
}: TimingCalibratableProps) {
  const { camera } = useThree();
  const calActive = useTimingCalibrationActive();
  const [inRange, setInRange] = useState(false);
  const targetPos = useRef(new THREE.Vector3(...position));
  const calibratedRef = useRef(false);

  useEffect(() => {
    targetPos.current.set(...position);
  }, [position]);

  useFrame(() => {
    if (!calActive) {
      if (inRange) setInRange(false);
      return;
    }
    const camPos = new THREE.Vector3();
    camera.getWorldPosition(camPos);
    const dist = camPos.distanceTo(targetPos.current);
    const shouldRange = dist <= maxDistance;
    if (shouldRange !== inRange) setInRange(shouldRange);

    if (shouldRange) {
      // Feed live phase drift to store based on distance
      const store = useTimingCalibratorStore.getState();
      // Simulate phase drift: distance contributes to drift
      const driftMs = (dist / maxDistance) * 8 + Math.sin(Date.now() * 0.001) * 1.5;
      store.setFrequency(frequencyHz);
      store.setPhaseOffset(driftMs);

      // Check if sync triggered within tolerance
      if (store.mode === "sync" && Math.abs(driftMs) < toleranceMs && !calibratedRef.current) {
        calibratedRef.current = true;
        onCalibrated?.();
      }
      if (Math.abs(driftMs) >= toleranceMs) {
        calibratedRef.current = false;
      }
    }
  });

  if (!inRange) return null;
  return <group position={position}>{children}</group>;
}