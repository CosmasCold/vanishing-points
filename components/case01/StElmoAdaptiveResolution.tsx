"use client";

import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";

/**
 * Keeps the exterior renderer near its highest useful resolution while
 * automatically backing off only when the frame budget is under pressure.
 * The scene geometry, textures, lighting, and post-processing are untouched.
 */
export default function StElmoAdaptiveResolution({ enabled = true }: { enabled?: boolean }) {
  const { gl } = useThree();
  const elapsedRef = useRef(0);
  const frameCountRef = useRef(0);
  const smoothFrameMsRef = useRef(16.7);
  const lastAppliedDprRef = useRef(1);

  useFrame((_, delta) => {
    if (!enabled) return;
    elapsedRef.current += delta;
    frameCountRef.current += 1;
    const frameMs = Math.min(50, Math.max(8, delta * 1000));
    smoothFrameMsRef.current =
      smoothFrameMsRef.current * 0.90 + frameMs * 0.10;

    // Avoid renderer reconfiguration every frame. Re-evaluate twice per second.
    if (elapsedRef.current < 0.5) return;
    elapsedRef.current = 0;

    const ms = smoothFrameMsRef.current;
    const targetDpr =
      ms <= 18.0 ? 1.35 :
      ms <= 21.5 ? 1.25 :
      ms <= 26.0 ? 1.15 :
      1.0;

    if (Math.abs(targetDpr - lastAppliedDprRef.current) < 0.05) return;

    gl.setPixelRatio(targetDpr);
    lastAppliedDprRef.current = targetDpr;
  });

  return null;
}
