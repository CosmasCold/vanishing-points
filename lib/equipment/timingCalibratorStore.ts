"use client";

import { create } from "zustand";
import { useGameStore } from "@/stores/gameStore";
import { inputManager } from "@/lib/input/InputManager";

export type TimingCalibratorMode = "listen" | "sync";

export interface TimingCalibratorState {
  worldId: string | null;
  stage: "stowed" | "carried";
  mode: TimingCalibratorMode;
  frequencyHz: number;
  phaseOffsetMs: number;
  isLocked: boolean;
  lastStatus: string | null;

  syncWorld: (worldId: string | null) => void;
  toggle: (worldId: string | null) => void;
  equipForSwitching: (worldId: string | null) => void;
  stowCarryForSwitching: () => void;
  setMode: (mode: TimingCalibratorMode) => void;
  toggleMode: () => void;
  setFrequency: (hz: number) => void;
  setPhaseOffset: (ms: number) => void;
  setLocked: (locked: boolean) => void;
  reset: () => void;
}

export const useTimingCalibratorStore = create<TimingCalibratorState>((set, get) => ({
  worldId: null,
  stage: "stowed",
  mode: "listen",
  frequencyHz: 50.0,
  phaseOffsetMs: 0,
  isLocked: false,
  lastStatus: null,

  syncWorld: (worldId) => {
    const prev = get().worldId;
    if (prev === worldId) return;
    set({
      worldId,
      stage: "stowed",
      mode: "listen",
      frequencyHz: 50.0,
      phaseOffsetMs: 0,
      isLocked: false,
      lastStatus: null,
    });
  },

  equipForSwitching: (worldId) => {
    const st = get();
    if (st.worldId !== worldId) st.syncWorld(worldId);
    if (get().stage === "stowed") {
      set({ stage: "carried", lastStatus: "VP-T07 Signal-Box Timing Calibrator in hand" });
    }
  },

  stowCarryForSwitching: () => {
    // Mode, frequency and phase offset are preserved across switches.
    if (get().stage === "carried") {
      set({ stage: "stowed", lastStatus: "Timing calibrator stowed" });
    }
  },

  toggle: (worldId) => {
    const st = get();
    if (st.worldId !== worldId) st.syncWorld(worldId);
    const cur = get();
    if (cur.stage === "stowed") {
      set({ stage: "carried", lastStatus: "VP-T07 Signal-Box Timing Calibrator in hand — [N] toggles Listen/Sync" });
      return;
    }
    set({ stage: "stowed", lastStatus: "Timing calibrator stowed" });
  },

  setMode: (mode) => {
    set({ mode, lastStatus: mode === "listen" ? "Listen mode (passive relay-pulse read)" : "Sync mode (active calibration pulse)" });
  },

  toggleMode: () => {
    const cur = get();
    const next: TimingCalibratorMode = cur.mode === "listen" ? "sync" : "listen";
    set({ mode: next, lastStatus: next === "listen" ? "Listen mode (passive relay-pulse read)" : "Sync mode (active calibration pulse)" });
  },

  setFrequency: (hz) => set({ frequencyHz: hz }),

  setPhaseOffset: (ms) => {
    const locked = Math.abs(ms) < 2;
    set({ phaseOffsetMs: ms, isLocked: locked });
  },

  setLocked: (locked) => set({ isLocked: locked }),

  reset: () => set({
    stage: "stowed",
    mode: "listen",
    frequencyHz: 50.0,
    phaseOffsetMs: 0,
    isLocked: false,
    lastStatus: null,
  }),
}));