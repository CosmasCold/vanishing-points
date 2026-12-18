"use client";

import { create } from "zustand";
import { useGameStore } from "@/stores/gameStore";
import { recordEvidenceDiscovery, recordPhysicalInteraction } from "@/lib/investigation/physicalInteraction";
import { inputManager } from "@/lib/input/InputManager";
import type { EquipmentId, EquipmentLifecycleStage } from "./equipmentRegistry";
import {
  type SurfacePlacementCandidate,
  type WaterDeploymentCandidate,
} from "./hydrophonePlacement";
import { hydrophoneAudio, type HydrophoneMonitorParams } from "./hydrophoneAudio";
import { sampleHydrophoneSignals } from "./hydrophoneSignals";

export interface HydrophoneRecordingEntry {
  id: string;
  worldId: string;
  createdAt: string;
  durationSec: number;
  depthM: number;
  submerged: boolean;
  peakDbfs: number;
  gainDb: number;
  highPassHz: number;
  audioUrl: string | null;
  mimeType: string | null;
  sensorPos: [number, number, number] | null;
  authoredSignalLabels: string[];
}

export interface ActionFeedback {
  ok: boolean;
  reason: string;
}

interface EquipmentState {
  activeToolId: EquipmentId | null;
  worldId: string | null;
  stage: EquipmentLifecycleStage;
  placedTransform: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    surfaceLabel: string;
  } | null;
  sensorTarget: WaterDeploymentCandidate | null;
  deployProgress: number;

  aimPlacement: SurfacePlacementCandidate | null;
  aimWater: WaterDeploymentCandidate | null;
  kitFocused: boolean;
  playerNearKit: boolean;

  monitorOpen: boolean;
  monitoring: boolean;
  recording: boolean;
  recordStartedMs: number | null;
  recordElapsedSec: number;
  gainDb: number;
  highPassHz: 20 | 80 | 180;
  lastStatus: string | null;

  recordings: HydrophoneRecordingEntry[];
  playingRecordingId: string | null;

  /** Last instrument equipped through the universal switching controller. */
  lastEquippedId: EquipmentId | null;
  /** Transient feedback for the active-equipment HUD. */
  switchNotice: { id: number; message: string; tone: "info" | "ok" | "warn" } | null;

  syncWorld: (worldId: string | null) => void;
  equipForSwitching: (worldId: string | null) => void;
  stowCarryForSwitching: () => void;
  setActiveEquipment: (id: EquipmentId | null) => void;
  setSwitchNotice: (message: string, tone?: "info" | "ok" | "warn") => void;
  setLiveProbes: (probes: {
    aimPlacement?: SurfacePlacementCandidate | null;
    aimWater?: WaterDeploymentCandidate | null;
    kitFocused?: boolean;
    playerNearKit?: boolean;
    deployProgress?: number;
  }) => void;

  toggleEquipment: (worldId: string | null) => ActionFeedback;
  stowEquipment: () => ActionFeedback;
  placeKit: (candidate: SurfacePlacementCandidate, worldId: string | null) => ActionFeedback;
  deploySensor: (candidate: WaterDeploymentCandidate, worldId: string | null) => ActionFeedback;
  retrieveSensor: () => ActionFeedback;
  packKit: () => ActionFeedback;

  openMonitor: () => void;
  closeMonitor: (restorePointerLock?: boolean) => void;
  toggleMonitoring: () => boolean;
  setGainDb: (gainDb: number) => void;
  setHighPassHz: (hz: 20 | 80 | 180) => void;
  startRecording: () => ActionFeedback;
  stopRecording: () => Promise<HydrophoneRecordingEntry | null>;
  tickRecordingTimer: () => void;
  playRecording: (id: string) => void;
  stopPlayback: () => void;
  getMonitorParams: () => HydrophoneMonitorParams;
  resetAll: () => void;
}

const MAX_RECORDINGS = 16;
let playbackAudio: HTMLAudioElement | null = null;

function stopPlaybackElement(): void {
  if (!playbackAudio) return;
  try {
    playbackAudio.pause();
    playbackAudio.src = "";
  } catch {}
  playbackAudio = null;
}

function buildMonitorParams(state: Pick<
  EquipmentState,
  "worldId" | "stage" | "sensorTarget" | "placedTransform" | "deployProgress" | "gainDb" | "highPassHz"
>): HydrophoneMonitorParams {
  const deployedSubmerged =
    state.stage === "deployed" && state.deployProgress >= 0.65 && state.sensorTarget !== null;
  const sensorPos: [number, number, number] | null = deployedSubmerged && state.sensorTarget
    ? [state.sensorTarget.x, state.sensorTarget.y, state.sensorTarget.z]
    : state.placedTransform
      ? [state.placedTransform.x, state.placedTransform.y + 0.05, state.placedTransform.z]
      : null;
  return {
    worldId: state.worldId,
    submerged: deployedSubmerged,
    depthM: deployedSubmerged && state.sensorTarget ? state.sensorTarget.depthM : 0,
    sensorPos,
    gainDb: state.gainDb,
    highPassHz: state.highPassHz,
  };
}

export const useEquipmentStore = create<EquipmentState>((set, get) => ({
  activeToolId: null,
  worldId: null,
  stage: "stowed",
  placedTransform: null,
  sensorTarget: null,
  deployProgress: 0,

  aimPlacement: null,
  aimWater: null,
  kitFocused: false,
  playerNearKit: false,

  monitorOpen: false,
  monitoring: false,
  recording: false,
  recordStartedMs: null,
  recordElapsedSec: 0,
  gainDb: 6,
  highPassHz: 80,
  lastStatus: null,

  recordings: [],
  playingRecordingId: null,
  lastEquippedId: null,
  switchNotice: null,

  equipForSwitching: (worldId) => {
    const st = get();
    if (st.worldId !== worldId) st.syncWorld(worldId);
    const cur = get();
    if (cur.stage === "stowed") {
      set({
        activeToolId: "hydrophone-kit",
        stage: "carried",
        lastStatus: "H-28 Hydrophone kit in hand — aim at dry ground and press [E] to set station",
      });
      recordPhysicalInteraction("hydrophone-kit:equip", worldId);
    } else {
      // A placed or deployed station stays in the world; selecting the kit again
      // keeps the deployment intact and makes the instrument the active tool.
      set({ activeToolId: "hydrophone-kit" });
    }
  },

  stowCarryForSwitching: () => {
    const cur = get();
    if (cur.stage === "carried") {
      set({
        activeToolId: null,
        stage: "stowed",
        aimPlacement: null,
        lastStatus: "Hydrophone field kit stowed",
      });
      recordPhysicalInteraction("hydrophone-kit:stow", cur.worldId);
    } else {
      // placed / deployed: never destroy the station or sensor when switching away.
      set({ activeToolId: null, aimPlacement: null });
    }
  },

  setActiveEquipment: (id) => set({ activeToolId: id }),

  setSwitchNotice: (message, tone = "info") =>
    set({ switchNotice: { id: Date.now() + Math.random(), message, tone } }),

  syncWorld: (worldId) => {
    const prev = get().worldId;
    if (prev === worldId) return;
    stopPlaybackElement();
    hydrophoneAudio.dispose();
    if (inputManager.getContext() === "EQUIPMENT") {
      inputManager.setContext("AWAITING_POINTER_LOCK");
    }
    set({
      worldId,
      activeToolId: null,
      stage: "stowed",
      placedTransform: null,
      sensorTarget: null,
      deployProgress: 0,
      aimPlacement: null,
      aimWater: null,
      kitFocused: false,
      playerNearKit: false,
      monitorOpen: false,
      monitoring: false,
      recording: false,
      recordStartedMs: null,
      recordElapsedSec: 0,
      playingRecordingId: null,
      lastStatus: null,
    });
  },

  setLiveProbes: (probes) => {
    const cur = get();
    const next: Partial<EquipmentState> = {};
    let changed = false;
    if (probes.aimPlacement !== undefined && probes.aimPlacement !== cur.aimPlacement) {
      next.aimPlacement = probes.aimPlacement;
      changed = true;
    }
    if (probes.aimWater !== undefined && probes.aimWater !== cur.aimWater) {
      next.aimWater = probes.aimWater;
      changed = true;
    }
    if (probes.kitFocused !== undefined && probes.kitFocused !== cur.kitFocused) {
      next.kitFocused = probes.kitFocused;
      changed = true;
    }
    if (probes.playerNearKit !== undefined && probes.playerNearKit !== cur.playerNearKit) {
      next.playerNearKit = probes.playerNearKit;
      changed = true;
    }
    if (
      probes.deployProgress !== undefined &&
      Math.abs(probes.deployProgress - cur.deployProgress) > 0.002
    ) {
      next.deployProgress = probes.deployProgress;
      changed = true;
    }
    if (changed) set(next);
  },

  toggleEquipment: (worldId) => {
    const st = get();
    if (st.worldId !== worldId) {
      st.syncWorld(worldId);
    }
    const cur = get();
    if (cur.stage === "stowed") {
      set({
        activeToolId: "hydrophone-kit",
        stage: "carried",
        lastStatus: "H-28 Hydrophone kit in hand — aim at dry ground and press [E] to set station",
      });
      recordPhysicalInteraction("hydrophone-kit:equip", worldId);
      return { ok: true, reason: "Equipped H-28 Hydrophone Field Kit" };
    }
    if (cur.stage === "carried") {
      set({
        activeToolId: null,
        stage: "stowed",
        aimPlacement: null,
        lastStatus: "Hydrophone field kit stowed",
      });
      recordPhysicalInteraction("hydrophone-kit:stow", worldId);
      return { ok: true, reason: "Stowed H-28 Hydrophone Field Kit" };
    }
    if (cur.monitorOpen) {
      cur.closeMonitor(true);
      return { ok: true, reason: "Closed VP-FR4 recorder console" };
    }
    if (cur.playerNearKit) {
      cur.openMonitor();
      return { ok: true, reason: "Opened VP-FR4 recorder console" };
    }
    const msg = "Approach the placed hydrophone station to operate or pack it";
    set({ lastStatus: msg });
    return { ok: false, reason: msg };
  },

  stowEquipment: () => {
    const st = get();
    if (st.stage === "deployed" || st.stage === "placed") {
      return { ok: false, reason: "Pack the placed station first before stowing" };
    }
    set({
      activeToolId: null,
      stage: "stowed",
      aimPlacement: null,
      lastStatus: "Hydrophone field kit stowed",
    });
    return { ok: true, reason: "Hydrophone stowed" };
  },

  placeKit: (candidate, worldId) => {
    const st = get();
    if (st.stage !== "carried") {
      return { ok: false, reason: "Equip the hydrophone kit first" };
    }
    if (!candidate.valid) {
      set({ lastStatus: candidate.reason });
      return { ok: false, reason: candidate.reason };
    }
    set({
      activeToolId: "hydrophone-kit",
      worldId,
      stage: "placed",
      placedTransform: {
        x: candidate.x,
        y: candidate.y,
        z: candidate.z,
        yaw: candidate.yaw,
        surfaceLabel: candidate.surfaceLabel,
      },
      sensorTarget: null,
      deployProgress: 0,
      aimPlacement: null,
      playerNearKit: true,
      lastStatus: `Station placed on ${candidate.surfaceLabel} — aim at water and press [E] to deploy sensor`,
    });
    recordPhysicalInteraction("hydrophone-kit:place", worldId);
    return { ok: true, reason: `Placed station on ${candidate.surfaceLabel}` };
  },

  deploySensor: (candidate, worldId) => {
    const st = get();
    if (st.stage !== "placed" || !st.placedTransform) {
      return { ok: false, reason: "Place the hydrophone station on shore first" };
    }
    if (!candidate.valid) {
      set({ lastStatus: candidate.reason });
      return { ok: false, reason: candidate.reason };
    }
    set({
      worldId,
      stage: "deployed",
      sensorTarget: candidate,
      lastStatus: `Deploying H-28 + 0.4 kg ballast to ${candidate.depthM.toFixed(2)} m depth`,
    });
    recordPhysicalInteraction("hydrophone-kit:deploy", worldId);
    return { ok: true, reason: candidate.reason };
  },

  retrieveSensor: () => {
    const st = get();
    if (st.stage !== "deployed") {
      return { ok: false, reason: "Sensor is not currently deployed" };
    }
    if (st.recording) {
      void st.stopRecording();
    }
    if (st.monitoring) {
      hydrophoneAudio.setMonitoring(false, buildMonitorParams(st));
    }
    set({
      stage: "placed",
      sensorTarget: null,
      monitoring: false,
      lastStatus: "Retrieving H-28 sensor onto reel — press [E] at station or [R] in console to pack",
    });
    recordPhysicalInteraction("hydrophone-kit:retrieve", st.worldId);
    return { ok: true, reason: "Sensor retrieved to reel" };
  },

  packKit: () => {
    const st = get();
    if (st.stage === "deployed") {
      const msg = "Retrieve the submerged sensor before packing the kit";
      set({ lastStatus: msg });
      return { ok: false, reason: msg };
    }
    if (st.stage !== "placed") {
      return { ok: false, reason: "Kit is not currently placed" };
    }
    if (st.monitoring) {
      hydrophoneAudio.setMonitoring(false, buildMonitorParams(st));
    }
    if (st.monitorOpen) {
      st.closeMonitor(true);
    }
    stopPlaybackElement();
    set({
      activeToolId: null,
      stage: "stowed",
      placedTransform: null,
      sensorTarget: null,
      deployProgress: 0,
      aimPlacement: null,
      aimWater: null,
      kitFocused: false,
      playerNearKit: false,
      monitoring: false,
      recording: false,
      recordStartedMs: null,
      recordElapsedSec: 0,
      playingRecordingId: null,
      lastStatus: "Hydrophone field kit packed and stowed",
    });
    recordPhysicalInteraction("hydrophone-kit:pack", st.worldId);
    return { ok: true, reason: "Packed hydrophone field kit" };
  },

  openMonitor: () => {
    const st = get();
    if (st.stage !== "placed" && st.stage !== "deployed") return;
    inputManager.clearAllInput();
    inputManager.setContext("EQUIPMENT");
    if (typeof document !== "undefined" && document.pointerLockElement) {
      document.exitPointerLock();
    }
    set({ monitorOpen: true });
  },

  closeMonitor: (restorePointerLock = true) => {
    set({ monitorOpen: false });
    if (inputManager.getContext() === "EQUIPMENT") {
      inputManager.setContext("AWAITING_POINTER_LOCK");
      if (restorePointerLock) {
        inputManager.requestGameplayPointerLock();
      }
    }
  },

  toggleMonitoring: () => {
    const st = get();
    if (st.stage !== "placed" && st.stage !== "deployed") return false;
    const next = !st.monitoring;
    const params = buildMonitorParams(st);
    hydrophoneAudio.setMonitoring(next, params);
    set({
      monitoring: next,
      lastStatus: next
        ? params.submerged
          ? `Monitoring submerged H-28 at ${params.depthM.toFixed(2)} m depth`
          : "Monitoring active (sensor currently dry on station)"
        : "Acoustic monitoring paused",
    });
    return next;
  },

  setGainDb: (gainDb) => {
    const clamped = Math.max(-12, Math.min(24, Math.round(gainDb)));
    set({ gainDb: clamped });
    const st = get();
    if (st.monitoring || st.recording) {
      hydrophoneAudio.setMonitoring(st.monitoring, buildMonitorParams(st));
    }
  },

  setHighPassHz: (highPassHz) => {
    set({ highPassHz });
    const st = get();
    if (st.monitoring || st.recording) {
      hydrophoneAudio.setMonitoring(st.monitoring, buildMonitorParams(st));
    }
  },

  startRecording: () => {
    const st = get();
    if (st.stage !== "placed" && st.stage !== "deployed") {
      return { ok: false, reason: "Place and deploy the hydrophone kit before recording" };
    }
    if (st.recording) {
      return { ok: false, reason: "Recording already in progress" };
    }
    const params = buildMonitorParams(st);
    if (!st.monitoring) {
      hydrophoneAudio.setMonitoring(true, params);
    }
    const ok = hydrophoneAudio.startRecording(params);
    if (!ok) {
      return { ok: false, reason: "Unable to start VP-FR4 recorder" };
    }
    set({
      monitoring: true,
      recording: true,
      recordStartedMs: performance.now(),
      recordElapsedSec: 0,
      lastStatus: params.submerged
        ? `VP-FR4 recording submerged hydrophone (${params.depthM.toFixed(2)} m)`
        : "VP-FR4 recording station input (dry bench check)",
    });
    return { ok: true, reason: "Recording started" };
  },

  stopRecording: async () => {
    const st = get();
    if (!st.recording) return null;
    const params = buildMonitorParams(st);
    const result = await hydrophoneAudio.stopRecording(params);
    const worldId = st.worldId ?? "archive";
    // Only a deployed, submerged sensor can discover an authored acoustic
    // signal. Surface/dry recordings never promote evidence.
    const sampledSignals =
      params.submerged && params.sensorPos
        ? sampleHydrophoneSignals(worldId, params.sensorPos[0], params.sensorPos[1], params.sensorPos[2])
        : [];
    const authoredLabels = sampledSignals
      .map((h) => h.source.label || h.source.id)
      .filter((v, idx, arr) => arr.indexOf(v) === idx);

    const id = `hydro-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const entry: HydrophoneRecordingEntry = {
      id,
      worldId,
      createdAt: new Date().toISOString(),
      durationSec: result.durationSec,
      depthM: params.depthM,
      submerged: params.submerged,
      peakDbfs: result.peakDbfs,
      gainDb: st.gainDb,
      highPassHz: st.highPassHz,
      audioUrl: result.audioUrl,
      mimeType: result.mimeType,
      sensorPos: params.sensorPos,
      authoredSignalLabels: authoredLabels,
    };

    const existing = get().recordings;
    const nextList = [entry, ...existing];
    while (nextList.length > MAX_RECORDINGS) {
      const evicted = nextList.pop();
      if (evicted?.audioUrl) URL.revokeObjectURL(evicted.audioUrl);
    }

    const summaryText = params.submerged
      ? `VP-FR4 hydrophone recording captured (${entry.durationSec.toFixed(1)} s, depth ${entry.depthM.toFixed(2)} m, peak ${entry.peakDbfs.toFixed(1)} dBFS)${authoredLabels.length > 0 ? ` — ${authoredLabels.join(", ")}` : ""}.`
      : `VP-FR4 surface check recording captured (${entry.durationSec.toFixed(1)} s, sensor out of water, peak ${entry.peakDbfs.toFixed(1)} dBFS).`;

    const gameStore = useGameStore.getState();
    const targetId = `hydrophone-kit:recording:${id}`;
    recordPhysicalInteraction(targetId, worldId);
    gameStore.addObservation({
      id: `obs-${id}`,
      caseId: worldId,
      text: summaryText,
      sourceInteractionId: targetId,
      createdAt: entry.createdAt,
    });

    for (const hit of sampledSignals) {
      const evId = hit.source.evidenceId;
      if (evId && gameStore.evidence[evId]) {
        recordEvidenceDiscovery(evId, {
          caseId: worldId,
          targetId,
          state: "RECORDED",
          observationText: summaryText,
        });
      }
    }

    set({
      recording: false,
      recordStartedMs: null,
      recordElapsedSec: entry.durationSec,
      recordings: nextList,
      lastStatus: `Saved take (${entry.durationSec.toFixed(1)} s, ${entry.peakDbfs.toFixed(1)} dBFS) to observation log`,
    });
    return entry;
  },

  tickRecordingTimer: () => {
    const st = get();
    if (!st.recording || st.recordStartedMs === null) return;
    const elapsed = Math.max(0, (performance.now() - st.recordStartedMs) / 1000);
    set({ recordElapsedSec: elapsed });
  },

  playRecording: (id) => {
    const st = get();
    if (st.playingRecordingId === id) {
      st.stopPlayback();
      return;
    }
    const target = st.recordings.find((r) => r.id === id);
    if (!target) return;
    stopPlaybackElement();
    if (!target.audioUrl || typeof Audio === "undefined") {
      set({ lastStatus: "Take metadata logged (headless environment did not capture audio stream)" });
      return;
    }
    const el = new Audio(target.audioUrl);
    playbackAudio = el;
    el.onended = () => {
      if (playbackAudio === el) {
        playbackAudio = null;
        set({ playingRecordingId: null });
      }
    };
    set({ playingRecordingId: id });
    void el.play().catch(() => {
      stopPlaybackElement();
      set({ playingRecordingId: null });
    });
  },

  stopPlayback: () => {
    stopPlaybackElement();
    set({ playingRecordingId: null });
  },

  getMonitorParams: () => buildMonitorParams(get()),

  resetAll: () => {
    stopPlaybackElement();
    hydrophoneAudio.dispose();
    for (const r of get().recordings) {
      if (r.audioUrl) URL.revokeObjectURL(r.audioUrl);
    }
    set({
      activeToolId: null,
      stage: "stowed",
      placedTransform: null,
      sensorTarget: null,
      deployProgress: 0,
      aimPlacement: null,
      aimWater: null,
      kitFocused: false,
      playerNearKit: false,
      monitorOpen: false,
      monitoring: false,
      recording: false,
      recordStartedMs: null,
      recordElapsedSec: 0,
      recordings: [],
      playingRecordingId: null,
      lastStatus: null,
    });
  },
}));
