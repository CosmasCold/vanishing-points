"use client";

import { create } from "zustand";
import { useGameStore } from "@/stores/gameStore";
import { recordEvidenceDiscovery } from "@/lib/investigation/physicalInteraction";
import { inputManager } from "@/lib/input/InputManager";
import type { SurfacePlacementCandidate } from "./hydrophonePlacement";

export type UvLampMode = "uv" | "white";

export interface UvLampState {
  worldId: string | null;
  stage: "stowed" | "carried";
  mode: UvLampMode;
  lastStatus: string | null;

  syncWorld: (worldId: string | null) => void;
  toggle: (worldId: string | null) => void;
  equipForSwitching: (worldId: string | null) => void;
  stowCarryForSwitching: () => void;
  setMode: (mode: UvLampMode) => void;
  toggleMode: () => void;
  reset: () => void;
}

export const useUvLampStore = create<UvLampState>((set, get) => ({
  worldId: null,
  stage: "stowed",
  mode: "uv",
  lastStatus: null,

  syncWorld: (worldId) => {
    const prev = get().worldId;
    if (prev === worldId) return;
    set({
      worldId,
      stage: "stowed",
      mode: "uv",
      lastStatus: null,
    });
  },

  equipForSwitching: (worldId) => {
    const st = get();
    if (st.worldId !== worldId) st.syncWorld(worldId);
    if (get().stage === "stowed") {
      set({ stage: "carried", lastStatus: "VP-T03 UV lamp in hand — mode preserved" });
    }
  },

  stowCarryForSwitching: () => {
    // Mode (UV-A / white) is preserved across switches.
    if (get().stage === "carried") {
      set({ stage: "stowed", lastStatus: "UV lamp stowed" });
    }
  },

  toggle: (worldId) => {
    const st = get();
    if (st.worldId !== worldId) st.syncWorld(worldId);
    const cur = get();
    if (cur.stage === "stowed") {
      set({ stage: "carried", lastStatus: "VP-T03 UV lamp in hand — [N] toggles UV/white" });
      return;
    }
    set({ stage: "stowed", lastStatus: "UV lamp stowed" });
  },

  setMode: (mode) => {
    set({ mode, lastStatus: mode === "uv" ? "UV-A mode (365 nm)" : "White-light mode" });
  },

  toggleMode: () => {
    const cur = get();
    const next: UvLampMode = cur.mode === "uv" ? "white" : "uv";
    set({ mode: next, lastStatus: next === "uv" ? "UV-A mode (365 nm)" : "White-light mode" });
  },

  reset: () => set({
    stage: "stowed",
    mode: "uv",
    lastStatus: null,
  }),
}));