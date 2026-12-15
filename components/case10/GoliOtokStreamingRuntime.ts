"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { GameRuntime } from "@/lib/framework/GameRuntime";
import { registerWorld, unregisterWorld } from "@/lib/framework/WorldRegistry";
import type { StreamingSnapshot } from "@/lib/framework/WorldStreamingManager";
import {
  GOLI_STREAMING,
  GOLI_WORLD_ID,
  allGediLikeSections,
} from "./GoliOtokStreamingSections";

export function goliStreamMode(search: string): "stream" | "all" | "off" {
  const params = new URLSearchParams(search);
  if (params.has("noStream")) return "off";
  if (params.has("streamAll")) return "all";
  return "stream";
}

export interface GoliStreamingHandle {
  runtime: GameRuntime;
  mode: "stream" | "all";
  snapshot: StreamingSnapshot | null;
  setSnapshot: (snapshot: StreamingSnapshot | null) => void;
}

export function useGoliOtokStreaming(): GoliStreamingHandle | null {
  const mode = useMemo(
    () => goliStreamMode(typeof location !== "undefined" ? location.search : ""),
    [],
  );
  const [snapshot, setSnapshot] = useState<StreamingSnapshot | null>(null);
  const handleRef = useRef<GoliStreamingHandle | null>(null);

  if (!handleRef.current && mode !== "off") {
    const runtime = new GameRuntime({
      streaming: {
        loadRadius: GOLI_STREAMING.loadRadius,
        unloadRadius: GOLI_STREAMING.unloadRadius,
        activationRadius: GOLI_STREAMING.activationRadius,
        maxConcurrentLoads: GOLI_STREAMING.maxConcurrentLoads,
        forceAllLoaded: mode === "all",
      },
    });
    const sections = allGediLikeSections();
    registerWorld({
      id: GOLI_WORLD_ID,
      label: "Goli Otok",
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
    if (runtime.world.getActiveWorldId() !== GOLI_WORLD_ID) {
      runtime.world.beginTransition(GOLI_WORLD_ID);
      runtime.world.activateWorld(GOLI_WORLD_ID);
    }
    if (!registeredRef.current) {
      const sections = allGediLikeSections();
      registerWorld({
        id: GOLI_WORLD_ID,
        label: "Goli Otok",
        sectionIds: sections.map((s) => s.id),
      });
      for (const section of sections) runtime.world.registerSection(section);
      registeredRef.current = true;
    }
    runtime.environment.setActiveWorld(GOLI_WORLD_ID);
    runtime.environment.setPhase("ready");
    runtime.interactions.setActiveWorld(GOLI_WORLD_ID);
    return () => {
      registeredRef.current = false;
      runtime.world.switchWorld(null);
      for (const section of allGediLikeSections()) {
        runtime.world.unregisterSection(section.id);
      }
      unregisterWorld(GOLI_WORLD_ID);
      runtime.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!handle) return null;
  return { ...handle, snapshot };
}
