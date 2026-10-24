"use client";

/**
 * Development‑only toggle to hide or show vegetation via the manager's root group.
 *
 * Usage:
 *   window.__hideVegetation = true; // hides vegetation
 *   window.dispatchEvent(new Event('st-elmo:performanceToggle'));
 *   // later
 *   window.__hideVegetation = false;
 *   window.dispatchEvent(new Event('st-elmo:performanceToggle'));
 */

import * as THREE from "three";
import { useEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";

export function StElmoVegetationToggle() {
  if (process.env.NODE_ENV === "production") return null;

  const { gl } = useThree();
  const originalRootVisibility = useRef<boolean | null>(null);

  const applyVisibility = () => {
    const hide = (window as any).__hideVegetation === true;
    const runtime = (window as any).__stElmoVegetationRuntime as {
      root?: THREE.Group;
    } | undefined;

    if (!runtime?.root) {
      return;
    }

    if (originalRootVisibility.current === null) {
      originalRootVisibility.current = runtime.root.visible;
    }

    runtime.root.visible = hide ? false : (originalRootVisibility.current ?? true);
  };

  useEffect(() => {
    applyVisibility();
    const listener = () => applyVisibility();
    window.addEventListener("st-elmo:performanceToggle", listener);
    return () => {
      window.removeEventListener("st-elmo:performanceToggle", listener);
      const runtime = (window as any).__stElmoVegetationRuntime as {
        root?: THREE.Group;
      } | undefined;
      if (runtime?.root && originalRootVisibility.current !== null) {
        runtime.root.visible = originalRootVisibility.current;
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl]);

  return null;
}
