"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { getCameraViewDirection } from "./ArchitecturalKeystoneProjection";

export interface EyeAccommodationOptions {
  enabled?: boolean;
  baseExposure?: number;
  minExposure?: number;
  maxExposure?: number;
  adaptationDuration?: number; // 0.4 - 0.8 seconds
  keyFactor?: number;
  onExposureChange?: (exposure: number) => void;
}

// Scratch vectors to prevent per-frame garbage collection
const _scratchCamDir = new THREE.Vector3();
const _scratchToLight = new THREE.Vector3();
const _scratchCamPos = new THREE.Vector3();

// Primary high-luminance environmental focal points in the Archive & Case scenes
const PRIMARY_LIGHT_SOURCES = [
  new THREE.Vector3(0.2, 1.65, -0.9), // Banker's lamp on Carrel 7-B desk
  new THREE.Vector3(-4.0, 2.5, 0.0),  // Western tall archival window shaft
  new THREE.Vector3(0.0, 2.2, 5.5),   // Institutional repository aisle sconce
];

/**
 * High-performance eye accommodation metering.
 * Analytically adapts exposure based on camera orientation and scene light vectors,
 * completely avoiding synchronous GPU-CPU readPixels pipeline stalls and preserving 60 FPS locked performance.
 */
export function useEyeAccommodation({
  enabled = true,
  baseExposure = 0.90,
  minExposure = 0.48,
  maxExposure = 1.95,
  adaptationDuration = 0.55,
  onExposureChange,
}: EyeAccommodationOptions = {}) {
  const { gl, camera } = useThree();

  const currentExposureRef = useRef(baseExposure);
  const targetExposureRef = useRef(baseExposure);

  useEffect(() => {
    currentExposureRef.current = baseExposure;
    targetExposureRef.current = baseExposure;
    gl.toneMappingExposure = baseExposure;
  }, [baseExposure, gl]);

  useFrame((_, delta) => {
    if (!enabled) return;

    // Vector-based luminance metering: evaluates gaze alignment towards practical lights & dark areas
    getCameraViewDirection(camera, _scratchCamDir);
    camera.getWorldPosition(_scratchCamPos);

    let maxLightAlignment = 0.0;
    for (let i = 0; i < PRIMARY_LIGHT_SOURCES.length; i++) {
      _scratchToLight.subVectors(PRIMARY_LIGHT_SOURCES[i], _scratchCamPos);
      const dist = _scratchToLight.length();
      if (dist < 12.0) {
        _scratchToLight.normalize();
        const align = Math.max(0, _scratchCamDir.dot(_scratchToLight));
        // Falloff with distance so proximity to practical lamp intensifies constriction
        const proximityWeight = 1.0 - Math.min(dist / 12.0, 1.0);
        const effect = align * align * (0.6 + 0.4 * proximityWeight);
        if (effect > maxLightAlignment) {
          maxLightAlignment = effect;
        }
      }
    }

    // When looking down into dark drawers, desk corners, or dark floor areas
    const downwardGaze = Math.max(0, -_scratchCamDir.y);
    const shadowDilation = Math.pow(downwardGaze, 1.4) * 0.45;

    // Pupil constriction from bright lights takes precedence over shadow dilation
    const constriction = maxLightAlignment * 0.40;

    const computedTarget =
      baseExposure * (1.0 - constriction + shadowDilation);

    targetExposureRef.current = THREE.MathUtils.clamp(
      computedTarget,
      minExposure,
      maxExposure,
    );

    // Smooth exponential decay adaptation over adaptationDuration (0.4 - 0.8s)
    const tau = Math.max(adaptationDuration, 0.2);
    const alpha = 1.0 - Math.exp(-delta / tau);
    currentExposureRef.current +=
      (targetExposureRef.current - currentExposureRef.current) * alpha;

    // Direct renderer tone mapping exposure update
    gl.toneMappingExposure = currentExposureRef.current;

    onExposureChange?.(currentExposureRef.current);
  });

  return currentExposureRef;
}

export default useEyeAccommodation;
