"use client";

/**
 * Gedi streaming runtime wiring (case-04 pattern): creates the framework
 * runtime for case-07, registers sections and the world, activates it.
 * `?streamAll` forces every section loaded; `?noStream` skips streaming
 * and the shell falls back to the legacy all-at-once environment.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { GameRuntime } from "@/lib/framework/GameRuntime";
import { registerWorld, unregisterWorld } from "@/lib/framework/WorldRegistry";
import type { StreamingSnapshot } from "@/lib/framework/WorldStreamingManager";
import {
  GEDI_STREAMING,
  GEDI_WORLD_ID,
  allGediSections,
} from "./GediStreamingSections";

export function gediStreamMode(search: string): "stream" | "all" | "off" {
  const params = new URLSearchParams(search);
  if (params.has("noStream")) return "off";
  if (params.has("streamAll")) return "all";
  return "stream";
}

export interface GediStreamingHandle {
  runtime: GameRuntime;
  mode: "stream" | "all";
  snapshot: StreamingSnapshot | null;
  setSnapshot: (snapshot: StreamingSnapshot | null) => void;
}

export function useGediStreaming(): GediStreamingHandle | null {
  const mode = useMemo(
    () => gediStreamMode(typeof location !== "undefined" ? location.search : ""),
    [],
  );
  const [snapshot, setSnapshot] = useState<StreamingSnapshot | null>(null);
  const handleRef = useRef<GediStreamingHandle | null>(null);

  if (!handleRef.current && mode !== "off") {
    const runtime = new GameRuntime({
      streaming: {
        loadRadius: GEDI_STREAMING.loadRadius,
        unloadRadius: GEDI_STREAMING.unloadRadius,
        activationRadius: GEDI_STREAMING.activationRadius,
        maxConcurrentLoads: GEDI_STREAMING.maxConcurrentLoads,
        forceAllLoaded: mode === "all",
      },
    });
    const sections = allGediSections();
    registerWorld({
      id: GEDI_WORLD_ID,
      label: "Gedi",
      sectionIds: sections.map((s) => s.id),
    });
    for (const section of sections) runtime.world.registerSection(section);
    handleRef.current = { runtime, mode, snapshot: null, setSnapshot };
  }

  const handle = handleRef.current;
  const registeredRef = useRef(handle ? true : false);

  useEffect(() => {
    if (!handle) return;
    const runtime = handle.runtime;
    runtime.start();
    if (runtime.world.getActiveWorldId() !== GEDI_WORLD_ID) {
      runtime.world.beginTransition(GEDI_WORLD_ID);
      runtime.world.activateWorld(GEDI_WORLD_ID);
    }
    if (!registeredRef.current) {
      const sections = allGediSections();
      registerWorld({
        id: GEDI_WORLD_ID,
        label: "Gedi",
        sectionIds: sections.map((s) => s.id),
      });
      for (const section of sections) runtime.world.registerSection(section);
      registeredRef.current = true;
    }
    runtime.environment.setActiveWorld(GEDI_WORLD_ID);
    runtime.environment.setPhase("ready");
    runtime.interactions.setActiveWorld(GEDI_WORLD_ID);
    return () => {
      registeredRef.current = false;
      runtime.world.switchWorld(null);
      for (const section of allGediSections()) {
        runtime.world.unregisterSection(section.id);
      }
      unregisterWorld(GEDI_WORLD_ID);
      runtime.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!handle) return null;
  return { ...handle, snapshot };
}
