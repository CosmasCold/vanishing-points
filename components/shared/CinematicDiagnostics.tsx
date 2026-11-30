"use client";
import { useEffect, useContext } from "react";
import { useThree } from "@react-three/fiber";
import { EffectComposerContext } from "@react-three/postprocessing";
import { cinematicDiagnostics, type CinematicScene, type CinematicSettings } from "@/lib/cinematics/cinematicSettings";

/** No production global, subscriptions, GPU resources or frame callback. */
export default function CinematicDiagnostics({ preset, settings }: { preset: CinematicScene; settings: CinematicSettings }) {
  const { gl: renderer, scene, camera } = useThree();
  const context = useContext(EffectComposerContext);
  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    const runtime = { renderer, scene, camera, composer: context?.composer, preset, settings, ...cinematicDiagnostics };
    const target = window as typeof window & { __cinematics?: typeof runtime };
    target.__cinematics = runtime;
    return () => { if (target.__cinematics === runtime) delete target.__cinematics; };
  }, [renderer, scene, camera, context, preset, settings]);
  return null;
}
