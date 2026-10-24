"use client";

import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";

/**
 * Development‑only component that logs how many vegetation InstancedMesh objects
 * are currently casting shadows. It runs once per frame after the render pass.
 * The component renders nothing – it only produces console output when the
 * global flag `window.__disableUnderstoryShadows` changes or on the first
 * mount. This helps verify that the toggle correctly flips `castShadow` on the
 * relevant meshes.
 */
export default function StElmoShadowDebug() {
  const { scene } = useThree();

  // Helper to count shadow‑casting InstancedMesh objects that belong to the
  // understory vegetation system.
  const countShadowCasting = () => {
    let casting = 0;
    let total = 0;
    scene.traverse((obj) => {
      if (
        obj instanceof THREE.InstancedMesh &&
        (obj.userData?.stElmoVegetationShadowCaster === true ||
          obj.userData?.stElmoUnderstoryChunk === true)
      ) {
        total += 1;
        if (obj.castShadow) casting += 1;
      }
    });
    return { casting, total };
  };

  // Log on mount and whenever the global flag changes.
  useEffect(() => {
    const log = () => {
      const { casting, total } = countShadowCasting();
      console.log(
        "%c[Understory Shadow Debug]",
        "color: #8cf; font-weight: bold",
        `InstancedMesh count: ${total}, castShadow true: ${casting}`
      );
    };

    // Initial log.
    log();

    // Listen for explicit flag toggles via a custom event (if developers wish).
    const handler = () => log();
    window.addEventListener("vp:understory-shadow-toggle", handler);

    // Also poll the flag each animation frame – cheap because we only log when
    // the value changes.
    let prev = (window as any).__disableUnderstoryShadows;
    const tick = () => {
      const cur = (window as any).__disableUnderstoryShadows;
      if (cur !== prev) {
        prev = cur;
        log();
      }
      requestAnimationFrame(tick);
    };
    tick();

    return () => {
      window.removeEventListener("vp:understory-shadow-toggle", handler);
    };
  }, [scene]);

  return null;
}

