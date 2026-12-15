"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { GameRuntime } from "@/lib/framework/GameRuntime";
import { registerWorld, unregisterWorld } from "@/lib/framework/WorldRegistry";
import type { StreamingSnapshot } from "@/lib/framework/WorldStreamingManager";
import {
  VILLA_STREAMING,
  VILLA_WORLD_ID,
  allVillaSections,
} from "./VillaEpecuenStreamingSections";

export function villaStreamMode(search: string): "stream" | "all" | "off" {
  const params = new URLSearchParams(search);
  if (params.has("noStream")) return "off";
  if (params.has("streamAll")) return "all";
  return "stream";
}

export interface VillaStreamingHandle {
  runtime: GameRuntime;
  mode: "stream" | "all";
  snapshot: StreamingSnapshot | null;
  setSnapshot: (snapshot: StreamingSnapshot | null) => void;
}

export function useVillaEpecuenStreaming(): VillaStreamingHandle | null {
  const mode = useMemo(
    () => villaStreamMode(typeof location !== "undefined" ? location.search : ""),
    [],
  );
  const [snapshot, setSnapshot] = useState<StreamingSnapshot | null>(null);
  const handleRef = useRef<VillaStreamingHandle | null>(null);

  if (!handleRef.current && mode !== "off") {
    const runtime = new GameRuntime({
      streaming: {
        loadRadius: VILLA_STREAMING.loadRadius,
        unloadRadius: VILLA_STREAMING.unloadRadius,
        activationRadius: VILLA_STREAMING.activationRadius,
        maxConcurrentLoads: VILLA_STREAMING.maxConcurrentLoads,
        forceAllLoaded: mode === "all",
      },
    });
    const sections = allVillaSections();
    registerWorld({
      id: VILLA_WORLD_ID,
      label: "Villa Epecuén",
      sectionIds: sections.map((s) => s.id),
    });
    for (const section of sections) runtime.world.registerSection(section);
    handleRef.current = { runtime, mode, snapshot: null, setSnapshot };
  }

  const handle = handleRef.current;
  const registeredRef = useRef(Boolean(handle));

  useEffect(() => {
    if (!handle) return;
    const runtime = handle.runtime;
    runtime.start();
    if (runtime.world.getActiveWorldId() !== VILLA_WORLD_ID) {
      runtime.world.beginTransition(VILLA_WORLD_ID);
      runtime.world.activateWorld(VILLA_WORLD_ID);
    }
    if (!registeredRef.current) {
      const sections = allVillaSections();
      registerWorld({
        id: VILLA_WORLD_ID,
        label: "Villa Epecuén",
        sectionIds: sections.map((s) => s.id),
      });
      for (const section of sections) runtime.world.registerSection(section);
      registeredRef.current = true;
    }
    runtime.environment.setActiveWorld(VILLA_WORLD_ID);
    runtime.environment.setPhase("ready");
    runtime.interactions.setActiveWorld(VILLA_WORLD_ID);
    return () => {
      registeredRef.current = false;
      runtime.world.switchWorld(null);
      for (const section of allVillaSections()) {
        runtime.world.unregisterSection(section.id);
      }
      unregisterWorld(VILLA_WORLD_ID);
      runtime.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!handle) return null;
  return { ...handle, snapshot };
}
