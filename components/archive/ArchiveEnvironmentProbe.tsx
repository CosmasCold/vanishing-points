
"use client";

import { useEffect } from "react";
import { useThree } from "@react-three/fiber";

interface ArchiveEnvironmentProbeProps {
  position?: [number, number, number];
  intensity?: number;
  triggerKey?: string | number | boolean;
}

const DEFAULT_POSITION: [number, number, number] = [0.0, 1.25, 0.0];

/**
 * Temporary diagnostic version of the archive environment probe.
 *
 * Reflection capture remains disabled while startup performance is tested.
 * This component intentionally does not allocate GPU resources or modify
 * scene.environment until an optimized capture implementation is ready.
 */
export default function ArchiveEnvironmentProbe({
  position = DEFAULT_POSITION,
  intensity = 0.18,
  triggerKey,
}: ArchiveEnvironmentProbeProps) {
  const { scene } = useThree();

  useEffect(() => {
    console.warn(
      "[VP-DIAG] Reflection capture disabled for startup performance testing.",
      {
        position,
        intensity,
        triggerKey,
      },
    );
  }, [scene, position, intensity, triggerKey]);

  return null;
}
