"use client";

import { useEffect } from "react";
import { useThree, addEffect } from "@react-three/fiber";
import * as THREE from "three";

/**
 * Temporary diagnostic component that logs shadow‑casting lights and their types.
 * It runs once on mount and then on every frame, printing a summary to the console.
 * No visual output – safe to leave in the scene while gathering data.
 */
export default function StElmoLightReporter() {
  const { scene } = useThree();

  useEffect(() => {
    const report = () => {
      const lights: { type: string; castShadow: boolean }[] = [];
      scene.traverse((obj) => {
        if (obj instanceof THREE.Light) {
          lights.push({ type: obj.type, castShadow: !!(obj as any).castShadow });
        }
      });
      const total = lights.length;
      const shadowCasters = lights.filter((l) => l.castShadow).length;
      console.log("[GPU DIAGNOSTIC] Light summary", { total, shadowCasters, details: lights });
    };
    // Initial report
    report();
    // Also report each frame (light configuration rarely changes, but useful for debugging)
    const unsubscribe = addEffect(() => {
      report();
    });
    return () => {
      unsubscribe();
    };
  }, [scene]);

  return null;
}

