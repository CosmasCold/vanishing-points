"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";

interface ArchiveEnvironmentProbeProps {
  position?: [number, number, number];
  intensity?: number;
  triggerKey?: string | number | boolean;
}

/**
 * Local Environment Probe for Carrel 7-B and the Repository.
 *
 * Captures a low-resolution static cubemap (128x128 per face) on-demand
 * so that metallic brass, polished mahogany, glass dials, and calipers receive
 * accurate local room reflections rather than appearing pitch-black in indirect areas.
 *
 * Rules:
 * - On-demand capture only (never per-frame)
 * - Captures once on mount and upon lighting state changes
 * - Safe disposal without leaking GPU resources
 * - Subdued environment intensity to preserve the dark archival mood
 */
export default function ArchiveEnvironmentProbe({
  position = [0.0, 1.25, 0.0],
  intensity = 0.18,
  triggerKey,
}: ArchiveEnvironmentProbeProps) {
  const { gl, scene } = useThree();
  const probeGroupRef = useRef<THREE.Group>(null);
  const hasCapturedRef = useRef(false);

  const cubeRenderTarget = useMemo(() => {
    const target = new THREE.WebGLCubeRenderTarget(128, {
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      colorSpace: THREE.SRGBColorSpace,
    });
    return target;
  }, []);

  const cubeCamera = useMemo(() => {
    return new THREE.CubeCamera(0.1, 25.0, cubeRenderTarget);
  }, [cubeRenderTarget]);

  useEffect(() => {
    cubeCamera.position.set(position[0], position[1], position[2]);
  }, [cubeCamera, position]);

  useEffect(() => {
    const performCapture = () => {
      if (!probeGroupRef.current) return;

      // Temporarily hide probe group to prevent self-reflection
      probeGroupRef.current.visible = false;

      // Capture static room cubemap with shadows and environment temporarily disabled
      // to avoid texture image unit exhaustion (MAX_TEXTURE_IMAGE_UNITS 16) and feedback loops
      const prevShadowMap = gl.shadowMap.enabled;
      const prevEnv = scene.environment;
      gl.shadowMap.enabled = false;
      scene.environment = null;

      try {
        cubeCamera.position.set(position[0], position[1], position[2]);
        cubeCamera.update(gl, scene);
      } finally {
        gl.shadowMap.enabled = prevShadowMap;
      }

      probeGroupRef.current.visible = true;

      // Assign to scene environment if not already overridden by an active outdoor HDRI
      if (!prevEnv || prevEnv === cubeRenderTarget.texture) {
        scene.environment = cubeRenderTarget.texture;
        scene.environmentIntensity = intensity;
      }

      hasCapturedRef.current = true;
    };

    // Slight delay (2 frames) to ensure static geometry, materials, and lighting have loaded
    const timeoutId = window.setTimeout(performCapture, 120);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [gl, scene, cubeCamera, cubeRenderTarget, position, intensity, triggerKey]);

  useEffect(() => {
    return () => {
      if (scene.environment === cubeRenderTarget.texture) {
        scene.environment = null;
      }
      cubeRenderTarget.dispose();
    };
  }, [scene, cubeRenderTarget]);

  return (
    <group ref={probeGroupRef} name="archive-environment-probe">
      <primitive object={cubeCamera} />
    </group>
  );
}

