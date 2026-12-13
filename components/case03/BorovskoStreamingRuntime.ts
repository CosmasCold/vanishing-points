"use client";

/**
 * Borovsko streaming runtime wiring (Phase 2).
 *
 * Mirrors `useWittenoomStreaming` exactly: one `GameRuntime` and one
 * registration per mount, activation before (re-)registration so a
 * StrictMode remount revives a disposed streaming manager, and full
 * unregistration on cleanup while keeping the handle ref alive for the
 * remount. `?streamAll` forces every section loaded; `?noStream` skips
 * streaming entirely and the shell falls back to the original
 * `BorovskoValleyTerrain`.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { GameRuntime } from "@/lib/framework/GameRuntime";
import { registerWorld, unregisterWorld } from "@/lib/framework/WorldRegistry";
import type { StreamingSnapshot } from "@/lib/framework/WorldStreamingManager";
import {
  BOROVSKO_STREAMING,
  BOROVSKO_WORLD_ID,
  allBorovskoSections,
} from "./BorovskoStreamingData";
import { borovskoStreamMode, type BorovskoStreamMode } from "./BorovskoStreamMode";

export type { BorovskoStreamMode };
export { borovskoStreamMode };

export interface BorovskoStreamingHandle {
  runtime: GameRuntime;
  mode: Exclude<BorovskoStreamMode, "off">;
  snapshot: StreamingSnapshot | null;
  setSnapshot: (snapshot: StreamingSnapshot | null) => void;
}

export function useBorovskoStreaming(): BorovskoStreamingHandle | null {
  const mode = useMemo(
    () => borovskoStreamMode(typeof location !== "undefined" ? location.search : ""),
    [],
  );
  const [snapshot, setSnapshot] = useState<StreamingSnapshot | null>(null);
  const handleRef = useRef<BorovskoStreamingHandle | null>(null);

  if (!handleRef.current && mode !== "off") {
    const runtime = new GameRuntime({
      streaming: {
        loadRadius: BOROVSKO_STREAMING.loadRadius,
        unloadRadius: BOROVSKO_STREAMING.unloadRadius,
        activationRadius: BOROVSKO_STREAMING.activationRadius,
        maxConcurrentLoads: BOROVSKO_STREAMING.maxConcurrentLoads,
        forceAllLoaded: mode === "all",
      },
    });
    const sections = allBorovskoSections();
    registerWorld({
      id: BOROVSKO_WORLD_ID,
      label: "Borovsko",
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
    // Activation revives a streaming manager disposed by a previous
    // cleanup (setWorld clears the disposed flag), so it must precede
    // (re-)registration — register() silently no-ops while disposed.
    if (runtime.world.getActiveWorldId() !== BOROVSKO_WORLD_ID) {
      runtime.world.beginTransition(BOROVSKO_WORLD_ID);
      runtime.world.activateWorld(BOROVSKO_WORLD_ID);
    }
    if (!registeredRef.current) {
      const sections = allBorovskoSections();
      registerWorld({
        id: BOROVSKO_WORLD_ID,
        label: "Borovsko",
        sectionIds: sections.map((s) => s.id),
      });
      for (const section of sections) runtime.world.registerSection(section);
      registeredRef.current = true;
    }
    runtime.environment.setActiveWorld(BOROVSKO_WORLD_ID);
    runtime.environment.setPhase("ready");
    runtime.interactions.setActiveWorld(BOROVSKO_WORLD_ID);
    return () => {
      registeredRef.current = false;
      runtime.world.switchWorld(null);
      for (const section of allBorovskoSections()) {
        runtime.world.unregisterSection(section.id);
      }
      unregisterWorld(BOROVSKO_WORLD_ID);
      runtime.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!handle) return null;
  return { ...handle, snapshot };
}
