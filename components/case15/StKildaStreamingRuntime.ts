"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { GameRuntime } from "@/lib/framework/GameRuntime";
import { registerWorld, unregisterWorld } from "@/lib/framework/WorldRegistry";
import type { StreamingSnapshot } from "@/lib/framework/WorldStreamingManager";
import {
  STKILDA_STREAMING,
  STKILDA_WORLD_ID,
  allStKildaSections,
} from "./StKildaStreamingSections";

export function stkildaStreamMode(search: string): "stream" | "all" | "off" {
  const params = new URLSearchParams(search);
  if (params.has("noStream")) return "off";
  if (params.has("streamAll")) return "all";
  return "stream";
}

export interface StKildaStreamingHandle {
  runtime: GameRuntime;
  mode: "stream" | "all";
  snapshot: StreamingSnapshot | null;
  setSnapshot: (snapshot: StreamingSnapshot | null) => void;
}

export function useStKildaStreaming(): StKildaStreamingHandle | null {
  const mode = useMemo(
    () => stkildaStreamMode(typeof location !== "undefined" ? location.search : ""),
    [],
  );
  const [snapshot, setSnapshot] = useState<StreamingSnapshot | null>(null);
  const handleRef = useRef<StKildaStreamingHandle | null>(null);

  if (!handleRef.current && mode !== "off") {
    const runtime = new GameRuntime({
      streaming: {
        loadRadius: STKILDA_STREAMING.loadRadius,
        unloadRadius: STKILDA_STREAMING.unloadRadius,
        activationRadius: STKILDA_STREAMING.activationRadius,
        maxConcurrentLoads: STKILDA_STREAMING.maxConcurrentLoads,
        forceAllLoaded: mode === "all",
      },
    });
    const sections = allStKildaSections();
    registerWorld({
      id: STKILDA_WORLD_ID,
      label: "St Kilda",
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
    if (runtime.world.getActiveWorldId() !== STKILDA_WORLD_ID) {
      runtime.world.beginTransition(STKILDA_WORLD_ID);
      runtime.world.activateWorld(STKILDA_WORLD_ID);
    }
    if (!registeredRef.current) {
      const sections = allStKildaSections();
      registerWorld({
        id: STKILDA_WORLD_ID,
        label: "St Kilda",
        sectionIds: sections.map((s) => s.id),
      });
      for (const section of sections) runtime.world.registerSection(section);
      registeredRef.current = true;
    }
    runtime.environment.setActiveWorld(STKILDA_WORLD_ID);
    runtime.environment.setPhase("ready");
    runtime.interactions.setActiveWorld(STKILDA_WORLD_ID);
    return () => {
      registeredRef.current = false;
      runtime.world.switchWorld(null);
      for (const section of allStKildaSections()) {
        runtime.world.unregisterSection(section.id);
      }
      unregisterWorld(STKILDA_WORLD_ID);
      runtime.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!handle) return null;
  return { ...handle, snapshot };
}
