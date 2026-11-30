"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { stElmoPerformanceDiagnosticsEnabled } from "./StElmoPerformanceDiagnostics";

/**
 * Development‑only toggle to globally disable shadow map rendering.
 *
 * Usage:
 *   window.__disableShadows = true; // disables shadows
 *   window.dispatchEvent(new Event('st-elmo:performanceToggle'));
 *   // ... later
 *   window.__disableShadows = false; // restores original setting
 *   window.dispatchEvent(new Event('st-elmo:performanceToggle'));
 */
export function StElmoShadowToggle() {
  const { gl, scene } = useThree();
  const originalEnabled = useRef<boolean | undefined>(undefined);
  const originalLightsShadow = useRef<Map<THREE.Light, boolean>>(new Map());

  // Apply the current flag on mount and whenever the custom event fires.
  useEffect(() => {
    if (!stElmoPerformanceDiagnosticsEnabled()) return;

    const apply = () => {
      // Capture the original value only once.
      if (originalEnabled.current === undefined) {
        originalEnabled.current = gl.shadowMap.enabled;
      }
      const disable = (window as any).__disableShadows === true;
      gl.shadowMap.enabled = disable ? false : (originalEnabled.current ?? false);
      // A disabled shadow pass may leave cached maps stale after restoration.
      if (!disable) gl.shadowMap.needsUpdate = true;

      scene.traverse((obj) => {
        if (obj instanceof THREE.Light) {
          if (!originalLightsShadow.current.has(obj)) {
            originalLightsShadow.current.set(obj, obj.castShadow);
          }
          const orig = originalLightsShadow.current.get(obj) ?? false;
          obj.castShadow = disable ? false : orig;
        }
      });
    };

    apply();
    window.addEventListener("st-elmo:performanceToggle", apply);
    return () => {
      window.removeEventListener("st-elmo:performanceToggle", apply);
      // Restore the saved original value when the component unmounts.
      if (originalEnabled.current !== undefined) {
        gl.shadowMap.enabled = originalEnabled.current;
      }
      for (const [light, cast] of originalLightsShadow.current.entries()) {
        light.castShadow = cast;
      }
    };
  }, [gl, scene]);

  return null;
}
