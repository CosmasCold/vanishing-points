"use client";

import { useRef, useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";

export type CameraPreset = "reference" | "house" | "lighthouse" | "shed" | "apron";

export interface CameraPresetConfig {
  name: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const CAMERA_PRESETS: Record<CameraPreset, CameraPresetConfig> = {
  reference: {
    name: "Canonical Reference (Trailhead)",
    position: [0, 1.85, -21],
    target: [0, 1.85, 0],
  },
  house: {
    name: "Keeper's House",
    position: [0, 11.5, 14],
    target: [0, 9.5, -1],
  },
  lighthouse: {
    name: "Lighthouse Tower",
    position: [13.2, 4.0, 26],
    target: [13.2, 14, 10],
  },
  shed: {
    name: "Maintenance Shed",
    position: [24, 4.5, -22],
    target: [30, 2.5, -31],
  },
  apron: {
    name: "Coastal Rock Apron",
    position: [0, 4.0, 8],
    target: [0, -4.0, 32],
  },
};

export default function RebuildCamera({
  activePreset = "reference",
}: {
  activePreset?: CameraPreset;
}) {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);

  useEffect(() => {
    const config = CAMERA_PRESETS[activePreset] || CAMERA_PRESETS.reference;
    camera.position.set(...config.position);
    camera.lookAt(...config.target);

    if (controlsRef.current) {
      controlsRef.current.target.set(...config.target);
      controlsRef.current.update();
    }
  }, [activePreset, camera]);

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.08}
      maxPolarAngle={Math.PI / 2 - 0.01}
      minDistance={1}
      maxDistance={250}
    />
  );
}

