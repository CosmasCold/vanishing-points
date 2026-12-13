"use client";

/**
 * Wittenoom streaming runtime wiring.
 *
 * Creates the framework runtime for case-04, registers the world's sections
 * and the world itself, and activates the world. The shell owns the lifecycle:
 * create on mount, activate after the scene mounts, dispose on unmount.
 *
 * `?streamAll` forces every section loaded (before/after comparison and
 * fallback). `?noStream` skips streaming registration entirely and the shell
 * falls back to the original all-at-once environment.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { GameRuntime } from "@/lib/framework/GameRuntime";
import { registerWorld, unregisterWorld } from "@/lib/framework/WorldRegistry";
import type { StreamingSnapshot } from "@/lib/framework/WorldStreamingManager";
import {
  WITTENOOM_STREAMING,
  WITTENOOM_WORLD_ID,
  allWittenoomSections,
} from "./WittenoomStreamingSections";

export function wittenoomStreamMode(search: string): "stream" | "all" | "off" {
  const params = new URLSearchParams(search);
  if (params.has("noStream")) return "off";
  if (params.has("streamAll")) return "all";
  return "stream";
}

export interface WittenoomStreamingHandle {
  runtime: GameRuntime;
  mode: "stream" | "all";
  snapshot: StreamingSnapshot | null;
  setSnapshot: (snapshot: StreamingSnapshot | null) => void;
}

/**
 * Creates and registers the Wittenoom streaming runtime exactly once per mount.
 * Activation happens in an effect so section loads only start after the
 * Canvas exists. Disposal unregisters everything and stops the runtime;
 * in-flight loads are cancelled by the streaming manager itself.
 */
export function useWittenoomStreaming(): WittenoomStreamingHandle | null {
  const mode = useMemo(
    () => wittenoomStreamMode(typeof location !== "undefined" ? location.search : ""),
    [],
  );
  const [snapshot, setSnapshot] = useState<StreamingSnapshot | null>(null);
  const handleRef = useRef<WittenoomStreamingHandle | null>(null);

  if (!handleRef.current && mode !== "off") {
    const runtime = new GameRuntime({
      streaming: {
        loadRadius: WITTENOOM_STREAMING.loadRadius,
        unloadRadius: WITTENOOM_STREAMING.unloadRadius,
        activationRadius: WITTENOOM_STREAMING.activationRadius,
        maxConcurrentLoads: WITTENOOM_STREAMING.maxConcurrentLoads,
        forceAllLoaded: mode === "all",
      },
    });
    const sections = allWittenoomSections();
    registerWorld({
      id: WITTENOOM_WORLD_ID,
      label: "Wittenoom",
      sectionIds: sections.map((s) => s.id),
    });
    for (const section of sections) runtime.world.registerSection(section);
    handleRef.current = { runtime, mode, snapshot: null, setSnapshot };
  }

  const handle = handleRef.current;
  // Registration during render (above) sets this; the effect cleanup clears
  // it so a StrictMode remount re-registers on the *same* handle. The ref
  // must not be nulled on cleanup: React preserves refs across the simulated
  // remount, and a fresh handle created by a re-render would never be
  // activated by this mount-once effect.
  const registeredRef = useRef(handle ? true : false);

  useEffect(() => {
    if (!handle) return;
    const runtime = handle.runtime;
    runtime.start();
    // Activation also revives a streaming manager disposed by a previous
    // cleanup (setWorld clears the disposed flag), so it must precede
    // (re-)registration — register() silently no-ops while disposed.
    if (runtime.world.getActiveWorldId() !== WITTENOOM_WORLD_ID) {
      runtime.world.beginTransition(WITTENOOM_WORLD_ID);
      runtime.world.activateWorld(WITTENOOM_WORLD_ID);
    }
    if (!registeredRef.current) {
      const sections = allWittenoomSections();
      registerWorld({
        id: WITTENOOM_WORLD_ID,
        label: "Wittenoom",
        sectionIds: sections.map((s) => s.id),
      });
      for (const section of sections) runtime.world.registerSection(section);
      registeredRef.current = true;
    }
    runtime.environment.setActiveWorld(WITTENOOM_WORLD_ID);
    runtime.environment.setPhase("ready");
    runtime.interactions.setActiveWorld(WITTENOOM_WORLD_ID);
    return () => {
      registeredRef.current = false;
      runtime.world.switchWorld(null);
      for (const section of allWittenoomSections()) {
        runtime.world.unregisterSection(section.id);
      }
      unregisterWorld(WITTENOOM_WORLD_ID);
      runtime.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!handle) return null;
  return { ...handle, snapshot };
}
