"use client";

import React, { useEffect, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useUvRevealActive } from "@/lib/equipment/uvReveal";
import { useUvLampStore } from "@/lib/equipment/uvLampStore";

interface UvRevealableProps {
  /** World-space position of the evidence */
  position: [number, number, number];
  /** Maximum distance for reveal (default 2.5m) */
  maxDistance?: number;
  /** Children rendered only when UV conditions are met */
  children: React.ReactNode;
  /** Optional: callback when reveal state changes */
  onRevealChange?: (revealed: boolean) => void;
}

/**
 * Renders children only when UV lamp is equipped, in UV mode,
 * and investigator is within maxDistance of the evidence position.
 *
 * Use this to wrap UV-revealable evidence annotations in 3D scenes.
 */
export function UvRevealable({
  position,
  maxDistance = 2.5,
  children,
  onRevealChange,
}: UvRevealableProps) {
  const { camera } = useThree();
  const uvActive = useUvRevealActive();
  const [revealed, setRevealed] = useState(false);
  const evidencePos = useRef(new THREE.Vector3(...position));

  useEffect(() => {
    evidencePos.current.set(...position);
  }, [position]);

  useFrame(() => {
    if (!uvActive) {
      if (revealed) {
        setRevealed(false);
        onRevealChange?.(false);
      }
      return;
    }
    const camPos = new THREE.Vector3();
    camera.getWorldPosition(camPos);
    const dist = camPos.distanceTo(evidencePos.current);
    const shouldReveal = dist <= maxDistance;
    if (shouldReveal !== revealed) {
      setRevealed(shouldReveal);
      onRevealChange?.(shouldReveal);
    }
  });

  if (!revealed) return null;
  return <group position={position}>{children}</group>;
}

/**
 * Hook for checking if a specific evidence is currently UV-revealed.
 * Useful for non-3D contexts (HUD, terminal displays).
 */
export function useUvEvidenceRevealed(
  evidencePosition: [number, number, number],
  maxDistance: number = 2.5,
): boolean {
  const uvActive = useUvRevealActive();
  const { camera } = useThree();
  const [revealed, setRevealed] = useState(false);

  useFrame(() => {
    if (!uvActive) {
      if (revealed) setRevealed(false);
      return;
    }
    const camPos = new THREE.Vector3();
    camera.getWorldPosition(camPos);
    const dist = camPos.distanceTo(new THREE.Vector3(...evidencePosition));
    setRevealed(dist <= maxDistance);
  });

  return revealed;
}