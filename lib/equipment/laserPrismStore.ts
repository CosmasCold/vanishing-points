"use client";

import { create } from "zustand";
import { useGameStore } from "@/stores/gameStore";
import { recordEvidenceDiscovery } from "@/lib/investigation/physicalInteraction";
import { inputManager } from "@/lib/input/InputManager";
import type { SurfacePlacementCandidate } from "./hydrophonePlacement";

export interface LaserPrismMeasurement {
  horizontalM: number;
  verticalM: number;
  distanceM: number;
  blocked: boolean;
  hitLabel: string;
  createdAt: string;
}

interface LaserPrismState {
  worldId: string | null;
  stage: "stowed" | "carried" | "placed" | "targeted";
  instrumentTransform: { x: number; y: number; z: number; yaw: number } | null;
  targetTransform: { x: number; y: number; z: number; yaw: number } | null;
  aimInstrument: SurfacePlacementCandidate | null;
  aimTarget: SurfacePlacementCandidate | null;
  measurement: LaserPrismMeasurement | null;
  lastStatus: string | null;

  syncWorld: (worldId: string | null) => void;
  toggle: (worldId: string | null) => void;
  equipForSwitching: (worldId: string | null) => void;
  stowCarryForSwitching: () => void;
  setLiveProbes: (p: { aimInstrument?: SurfacePlacementCandidate | null; aimTarget?: SurfacePlacementCandidate | null }) => void;
  placeInstrument: (c: SurfacePlacementCandidate) => void;
  placeTarget: (c: SurfacePlacementCandidate) => void;
  measure: (worldId: string, blocked: boolean, distanceM: number, hitLabel: string) => void;
  reset: () => void;
}

export const useLaserPrismStore = create<LaserPrismState>((set, get) => ({
  worldId: null,
  stage: "stowed",
  instrumentTransform: null,
  targetTransform: null,
  aimInstrument: null,
  aimTarget: null,
  measurement: null,
  lastStatus: null,

  syncWorld: (worldId) => {
    const prev = get().worldId;
    if (prev === worldId) return;
    set({
      worldId,
      stage: "stowed",
      instrumentTransform: null,
      targetTransform: null,
      aimInstrument: null,
      aimTarget: null,
      measurement: null,
      lastStatus: null,
    });
  },

  equipForSwitching: (worldId) => {
    const st = get();
    if (st.worldId !== worldId) st.syncWorld(worldId);
    const cur = get();
    if (cur.stage === "stowed") {
      set({ stage: "carried", lastStatus: "T-02 laser prism in hand — aim at a level surface and press [E]" });
    }
  },

  stowCarryForSwitching: () => {
    const cur = get();
    // Deployed instrument and prism target remain in the world.
    if (cur.stage === "carried") {
      set({ stage: "stowed", aimInstrument: null, lastStatus: "Laser prism stowed" });
    } else if (cur.aimInstrument) {
      set({ aimInstrument: null });
    }
  },

  toggle: (worldId) => {
    const st = get();
    if (st.worldId !== worldId) st.syncWorld(worldId);
    const cur = get();
    if (cur.stage === "stowed") {
      set({ stage: "carried", lastStatus: "T-02 laser prism in hand — aim at a level surface and press [E]" });
      return;
    }
    if (cur.stage === "carried") {
      set({ stage: "stowed", aimInstrument: null, lastStatus: "Laser prism stowed" });
      return;
    }
    // placed/targeted: stow requires packing target first
    if (cur.stage === "targeted") {
      set({ stage: "placed", targetTransform: null, lastStatus: "Prism target retrieved" });
      return;
    }
    set({ stage: "stowed", instrumentTransform: null, targetTransform: null, aimInstrument: null, aimTarget: null, lastStatus: "Laser prism stowed" });
  },

  setLiveProbes: (p) => {
    const cur = get();
    const next: Partial<LaserPrismState> = {};
    let changed = false;
    if (p.aimInstrument !== undefined && p.aimInstrument !== cur.aimInstrument) {
      next.aimInstrument = p.aimInstrument;
      changed = true;
    }
    if (p.aimTarget !== undefined && p.aimTarget !== cur.aimTarget) {
      next.aimTarget = p.aimTarget;
      changed = true;
    }
    if (changed) set(next);
  },

  placeInstrument: (c) => {
    if (!c.valid) {
      set({ lastStatus: c.reason });
      return;
    }
    set({
      stage: "placed",
      instrumentTransform: { x: c.x, y: c.y, z: c.z, yaw: c.yaw },
      aimInstrument: null,
      lastStatus: "Instrument placed — place prism target on a fixed point and press [E]",
    });
  },

  placeTarget: (c) => {
    if (!c.valid) {
      set({ lastStatus: c.reason });
      return;
    }
    set({
      stage: "targeted",
      targetTransform: { x: c.x, y: c.y, z: c.z, yaw: c.yaw },
      aimTarget: null,
      lastStatus: "Prism target set — aim instrument and press [E] to measure",
    });
  },

  measure: (worldId, blocked, distanceM, hitLabel) => {
    const st = get();
    if (!st.instrumentTransform || !st.targetTransform) return;
    const inst = st.instrumentTransform;
    const tgt = st.targetTransform;
    const dx = tgt.x - inst.x;
    const dz = tgt.z - inst.z;
    const horizontalM = Math.hypot(dx, dz);
    const verticalM = tgt.y - inst.y;
    const m: LaserPrismMeasurement = {
      horizontalM,
      verticalM,
      distanceM,
      blocked,
      hitLabel,
      createdAt: new Date().toISOString(),
    };
    set({ measurement: m, lastStatus: blocked ? `Sightline blocked at ${distanceM.toFixed(1)} m` : `Sightline clear: ${horizontalM.toFixed(1)} m horizontal, ${verticalM.toFixed(2)} m vertical` });

    // Evidence integration for AN-04 (blocked sightline through standing rock)
    if (blocked) {
      const gameStore = useGameStore.getState();
      const ev = gameStore.evidence["AN-04"];
      if (ev && ev.epistemicState !== "OBSERVED" && ev.epistemicState !== "VERIFIED" && ev.epistemicState !== "RECORDED") {
        useGameStore.getState().unlockNarrativeFlag("case04.citadel-sightline-shot");
        recordEvidenceDiscovery("AN-04", { caseId: worldId, targetId: "laser-prism-sightline" });
      }
    }
  },

  reset: () => set({
    stage: "stowed",
    instrumentTransform: null,
    targetTransform: null,
    aimInstrument: null,
    aimTarget: null,
    measurement: null,
    lastStatus: null,
  }),
}));
