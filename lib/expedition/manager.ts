"use client";

/**
 * Authoritative expedition lifecycle and physical consequence manager.
 *
 * It consumes the shared locomotion event stream, the shared physical condition
 * model and the existing investigation store. No case controller is allowed to
 * start, finalise or terminate an expedition itself.
 */
import { canConcludeInvestigation, useGameStore } from "@/stores/gameStore";
import { subscribeLocomotionEvents, type LocomotionFallEvent } from "@/components/shared/LocomotionEvents";
import { inputManager } from "@/lib/input/InputManager";
import {
  applyInjury,
  getCondition,
  isCriticalCondition,
  markDrowning,
  resetPhysicalCondition,
  tickCondition,
} from "./condition";
import { nextExpeditionNumber, useExpeditionStore } from "./store";
import { getExpeditionSettings } from "./settings";
import { CONSEQUENCE_TUNING, classifyImpact } from "./consequences";
import { ROUTE_TUNING, routeBreak, simplifyRoute } from "./routes";

export { CONSEQUENCE_TUNING } from "./consequences";
export { classifyImpact } from "./consequences";
import {
  caseDisplayName,
  type ExpeditionIncident,
  type ExpeditionRecord,
  type IncidentClassification,
  type InjurySeverity,
} from "./types";

const state = {
  started: false,
  terminating: false,
  bootChecked: false,
  lastArea: "" as string,
  lastImpact: null as { caseId: string; time: number; x: number; y: number; z: number } | null,
};
let returnTimer: ReturnType<typeof setTimeout> | undefined;
let pendingReport: ExpeditionRecord | null = null;
let lastWaterPose: { x: number; y: number; z: number; floor?: number } | null = null;
let travelBuffer: Pick<ExpeditionRecord, "id" | "distance" | "route" | "lastSafe" | "areasVisited"> | null = null;
let travelCheckpoint: ReturnType<typeof setTimeout> | undefined;

/** Persist one coherent snapshot; ordinary travel samples never write storage. */
export function flushExpeditionTravel() {
  if (travelCheckpoint !== undefined) clearTimeout(travelCheckpoint);
  travelCheckpoint = undefined;
  const buffer = travelBuffer;
  travelBuffer = null;
  if (!buffer || useExpeditionStore.getState().active?.id !== buffer.id) return;
  const { distance, route, lastSafe, areasVisited } = buffer;
  useExpeditionStore.getState().updateActive({ distance, route, lastSafe, areasVisited });
}

function cancelPendingReturn() {
  if (returnTimer !== undefined) clearTimeout(returnTimer);
  returnTimer = undefined;
  pendingReport = null;
  state.terminating = false;
}

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `exp-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function dispatch(name: string, detail: unknown) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(name, { detail }));
}

function investigativeIdentities(caseId: string) {
  const store = useGameStore.getState();
  return [
    ...Object.values(store.evidence ?? {}).filter(e => e.caseId === caseId && e.epistemicState && e.epistemicState !== "UNKNOWN").map(e => `e:${e.id}`),
    ...(store.observations ?? []).filter(o => o.caseId === caseId).map(o => `o:${o.id}`),
  ];
}

export function beginExpedition(caseId: string): ExpeditionRecord | null {
  if (!caseId) return null;
  ensureBootCheck();
  const store = useExpeditionStore.getState();
  if (store.active && store.active.caseId === caseId) return store.active;
  cancelPendingReturn();
  state.lastArea = "";
  state.lastImpact = null;
  lastWaterPose = null;
  if (store.active && store.active.caseId !== caseId) {
    // Travel to another case finalises the previous field record honestly.
    finalizeExpedition(store.active, "interrupted", "Case travel interrupted the expedition");
  }
  const discoveryBaseline = investigativeIdentities(caseId);
  const record: ExpeditionRecord = {
    id: newId(),
    caseId,
    caseName: caseDisplayName(caseId),
    number: nextExpeditionNumber(caseId),
    startedAt: new Date().toISOString(),
    endedAt: null,
    durationMs: 0,
    distance: 0,
    areasVisited: [],
    discoveries: 0,
    discoveryBaseline,
    documents: 0,
    photographs: 0,
    surveys: 0,
    incidents: [],
    injuries: [],
    maxFallDistance: 0,
    outcome: "active",
    terminationReason: null,
    route: [],
    lastSafe: null,
  };
  store.begin(record);
  resetPhysicalCondition();
  dispatch("vp:expedition-started", record);
  return record;
}

export function getActiveExpedition(): ExpeditionRecord | null {
  return useExpeditionStore.getState().active;
}

function finalizeExpedition(
  record: ExpeditionRecord,
  outcome: ExpeditionRecord["outcome"],
  reason: string | null,
) {
  flushExpeditionTravel();
  record = useExpeditionStore.getState().active?.id === record.id ? useExpeditionStore.getState().active! : record;
  const endedAt = new Date();
  const finalized: ExpeditionRecord = {
    ...record,
    endedAt: endedAt.toISOString(),
    durationMs: Math.max(0, endedAt.getTime() - new Date(record.startedAt).getTime()),
    outcome,
    terminationReason: reason,
  };
  useExpeditionStore.getState().finalize(finalized);
  dispatch("vp:expedition-finalized", finalized);
  return finalized;
}

/** Travel distance, sampled by the shared controller. */
export function recordTravel(distanceDelta: number, pose: { x: number; y: number; z: number; floor?: string | number }) {
  const store = useExpeditionStore.getState();
  const active = store.active;
  if (!active || state.terminating || !Number.isFinite(distanceDelta) || distanceDelta < 0 || ![pose.x, pose.y, pose.z].every(Number.isFinite)) return;
  // Ignore teleports and depenetration pops.
  const increment = distribution(distanceDelta);
  // A measured elevation is not a floor identity. Keep it in `y` and leave
  // the route floor unknown until the environment supplies an authored ID.
  const floor = typeof pose.floor === "string" && pose.floor.trim() ? pose.floor : undefined;
  const buffer = travelBuffer?.id === active.id ? travelBuffer : (travelBuffer = {
    id: active.id, distance: active.distance, route: active.route.slice(), lastSafe: active.lastSafe, areasVisited: active.areasVisited.slice(),
  });
  buffer.distance += increment;
  if (distanceDelta <= 3) buffer.lastSafe = { x: pose.x, y: pose.y, z: pose.z };
  const sample = {
      t: Date.now() - new Date(active.startedAt).getTime(),
      x: pose.x,
      y: pose.y,
      z: pose.z,
      floor,
      breakBefore: distanceDelta > 3 || undefined,
    };
  const last = buffer.route.at(-1);
  if (!last || routeBreak(last, sample) || Math.hypot(sample.x - last.x, sample.z - last.z) >= ROUTE_TUNING.minDistance || sample.t - last.t >= ROUTE_TUNING.intervalMs) {
    if (buffer.route.length >= ROUTE_TUNING.maxSamples) buffer.route = simplifyRoute(buffer.route, active.incidents);
    buffer.route.push(sample);
  }
  if (floor !== undefined && floor !== state.lastArea) {
    state.lastArea = floor;
    if (!buffer.areasVisited.includes(floor)) buffer.areasVisited.push(floor);
  }
  if (travelCheckpoint === undefined) travelCheckpoint = setTimeout(flushExpeditionTravel, 5000);
}

function distribution(delta: number) {
  if (delta > 3) return 0; // teleport / recovery, not travel
  return delta;
}

export function recordSurveyDiscovery() {
  flushExpeditionTravel();
  const active = useExpeditionStore.getState().active;
  if (!active || state.terminating) return;
  useExpeditionStore.getState().updateActive({ surveys: active.surveys + 1 });
}

export function recordPhotograph(expeditionId: string, photographId: string) {
  const active = useExpeditionStore.getState().active;
  if (!active || state.terminating || active.id !== expeditionId || !photographId || active.photographIds?.includes(photographId)) return;
  flushExpeditionTravel();
  useExpeditionStore.getState().updateActive({ photographs: active.photographs + 1, photographIds: [...(active.photographIds ?? []), photographId] });
}

/** Persist investigative progress immediately when a discovery is earned. */
export function recordDiscovery() {
  flushExpeditionTravel();
  const active = useExpeditionStore.getState().active;
  if (!active || state.terminating || !active.discoveryBaseline) return;
  const baseline = new Set(active.discoveryBaseline);
  const discoveries = new Set(investigativeIdentities(active.caseId).filter(id => !baseline.has(id))).size;
  const newEvidence = Object.values(useGameStore.getState().evidence ?? {}).filter(e =>
    e.caseId === active.caseId && e.epistemicState && e.epistemicState !== "UNKNOWN" && !baseline.has(`e:${e.id}`));
  const documents = newEvidence.filter(e => e.sourceType === "PHYSICAL_DOCUMENT").length;
  if (discoveries > active.discoveries || documents > active.documents) useExpeditionStore.getState().updateActive({
    discoveries: Math.max(discoveries, active.discoveries), documents: Math.max(documents, active.documents),
  });
}

const SEVERITY_FOR: Record<IncidentClassification, InjurySeverity | null> = {
  minor: null,
  ordinary: null,
  moderate: "mild",
  heavy: "moderate",
  serious: "serious",
  critical: "critical",
};

const SUMMARY_FOR: Record<IncidentClassification, string> = {
  minor: "Minor fall",
  ordinary: "Ordinary fall",
  moderate: "Moderate fall",
  heavy: "Heavy impact",
  serious: "Serious fall",
  critical: "Critical fall",
};

/** Map shared locomotion events onto incidents, injuries and termination. */
export function handleLocomotionEvent(event: LocomotionFallEvent) {
  ensureBootCheck();
  const active = useExpeditionStore.getState().active;
  if (!active || state.terminating || active.caseId !== event.caseId) return;
  flushExpeditionTravel();

  if (event.kind === "world-boundary") {
    // Technical out-of-world recovery: never a player death, never an injury.
    const incident: ExpeditionIncident = {
      id: newId(),
      kind: "technical",
      classification: "ordinary",
      at: Date.now() - new Date(active.startedAt).getTime(),
      x: event.x,
      y: event.y,
      z: event.z,
      fallDistance: event.fallDistance,
      impactSpeed: event.impactSpeed,
      surface: event.surface,
      summary: "Technical world-boundary recovery",
      playerCaused: false,
    };
    useExpeditionStore.getState().pushIncident(active, incident);
    return;
  }

  if (event.kind === "fall-start") return;
  // Controllers may emit landing and a severity event for the same contact.
  // Consume the physical contact once, including ordinary low falls.
  const previous = state.lastImpact;
  if (previous && previous.caseId === event.caseId && Math.abs(event.time - previous.time) < 80 &&
      Math.hypot(event.x - previous.x, event.y - previous.y, event.z - previous.z) < 0.1) return;
  state.lastImpact = { caseId: event.caseId, time: event.time, x: event.x, y: event.y, z: event.z };

  const fallDistance = Math.max(0, event.fallDistance);
  if (fallDistance > active.maxFallDistance) {
    useExpeditionStore.getState().updateActive({ maxFallDistance: fallDistance });
  }

  const classification = classifyImpact(event.impactSpeed, fallDistance, event.surface, {
    waterDepth: (event as LocomotionFallEvent & { waterDepth?: number }).waterDepth,
    impairment: getCondition().impairment,
    balanceForgiveness: getExpeditionSettings().balanceForgiveness,
    // Physical impact hardness of the surface that was hit (shared traversal
    // surface classification): stone hurts more than peat or moss.
    surfaceSoftness: event.surfaceSoftness,
  });
  if (classification === "minor" && fallDistance < 0.8) return;

  const incident: ExpeditionIncident = {
    id: newId(),
    kind: "impact",
    classification,
    at: Date.now() - new Date(active.startedAt).getTime(),
    x: event.x,
    y: event.y,
    z: event.z,
    floor: String(Math.round(event.y * 2) / 2),
    fallDistance,
    impactSpeed: event.impactSpeed,
    surface: event.surface,
    summary: SUMMARY_FOR[classification],
    playerCaused: true,
  };
  useExpeditionStore.getState().pushIncident(active, incident);

  const severity = SEVERITY_FOR[classification];
  const isAlreadyCritical = isCriticalCondition();

  if (classification === "critical") {
    applyInjury({ severity: "critical", kind: "fall" });
    terminateExpedition("critical-incident", `${SUMMARY_FOR[classification]} — ${fallDistance.toFixed(1)} m`);
    return;
  }

  if (isAlreadyCritical && event.impactSpeed >= CONSEQUENCE_TUNING.CRITICAL_SECOND_IMPACT_SPEED) {
    terminateExpedition("critical-incident", "Secondary impact while critically injured");
    return;
  }

  if (severity) {
    const result = applyInjury({ severity, kind: "fall" });
    useExpeditionStore.getState().pushInjury(active, {
      id: newId(),
      kind: "fall",
      severity: result.severity,
      at: Date.now() - new Date(active.startedAt).getTime(),
      x: event.x,
      y: event.y,
      z: event.z,
      durationMs: result.durationMs,
    });
    window.dispatchEvent(
      new CustomEvent("vp:physical-injury", {
        detail: { severity: result.severity, durationMs: result.durationMs, incident },
      }),
    );
  }
}

let unsubscribers: Array<() => void> = [];

/** Idempotent runtime installation; safe under React StrictMode. */
export function installExpeditionRuntime() {
  if (state.started || typeof window === "undefined") return;
  state.started = true;
  unsubscribers = [subscribeLocomotionEvents(handleLocomotionEvent)];
  if (typeof useGameStore.subscribe === "function") {
    unsubscribers.push(useGameStore.subscribe((next, previous) => {
      if (next.evidence !== previous.evidence || next.observations !== previous.observations) recordDiscovery();
    }));
  }
  const onSceneReady = (event: Event) => {
    if ((event as CustomEvent<{ sceneKey: string }>).detail?.sceneKey !== "archive" ||
        useGameStore.getState().session.phase !== "archive") return;
    const report = pendingReport;
    pendingReport = null;
    state.terminating = false;
    if (report) {
      inputManager.clearAllInput();
      inputManager.setContext("AWAITING_POINTER_LOCK");
      dispatch("vp:expedition-report", report);
    }
  };
  window.addEventListener("vp:scene-ready", onSceneReady);
  unsubscribers.push(() => window.removeEventListener("vp:scene-ready", onSceneReady));
  const onPageHide = () => flushExpeditionTravel();
  const onVisibility = () => { if (document.hidden) flushExpeditionTravel(); };
  window.addEventListener("pagehide", onPageHide);
  document.addEventListener("visibilitychange", onVisibility);
  unsubscribers.push(() => { window.removeEventListener("pagehide", onPageHide); document.removeEventListener("visibilitychange", onVisibility); });
  ensureBootCheck();
  // Development/diagnostic bridge, matching the other case-specific bridges.
  (window as unknown as Record<string, unknown>).__vpExpedition = {
    begin: beginExpedition,
    active: getActiveExpedition,
    handleEvent: handleLocomotionEvent,
    terminate: terminateExpedition,
    withdraw: withdrawExpedition,
    classify: classifyImpact,
  };
}

function ensureBootCheck() {
  if (state.bootChecked) return;
  if (!useExpeditionStore.getState().hydrated && typeof window !== "undefined") return;
  state.bootChecked = true;
  const active = useExpeditionStore.getState().active;
  // A record left "active" across a reload means the browser session ended
  // unexpectedly. Preserve its data and classify it honestly.
  if (active) {
    finalizeExpedition(active, "interrupted", "Session interrupted before return");
    resetPhysicalCondition();
  }
}

/** Called by water systems: advancing breath and detecting drowning. */
export function updateWaterCondition(
  dt: number,
  info: {
    submerged: boolean; inWater: boolean; swimming: boolean; coldWater?: boolean; speed: number;
    pose?: { caseId: string; x: number; y: number; z: number; floor: number };
    airwayY?: number; surfaceY?: number;
  },
) {
  const active = getActiveExpedition();
  if (state.terminating || !active || (info.pose && info.pose.caseId !== active.caseId)) return;
  if (info.pose && [info.pose.x, info.pose.y, info.pose.z].every(Number.isFinite)) lastWaterPose = info.pose;
  const submerged = info.inWater && (Number.isFinite(info.airwayY) && Number.isFinite(info.surfaceY)
    ? info.airwayY! < info.surfaceY! - 0.035 : info.submerged);
  const settings = getExpeditionSettings();
  tickCondition(dt, {
    speed: info.speed,
    swimming: info.swimming,
    submerged,
    inWater: info.inWater,
    coldWater: info.coldWater,
  });
  const condition = getCondition();
  if (submerged && condition.submersionSeconds >= settings.criticalSubmersionSeconds) {
    markDrowning();
    terminateExpedition("drowning", "Loss of breath underwater");
  }
}

export function updateCondition(dt: number, info: { speed: number; swimming?: boolean }) {
  if (state.terminating || !getActiveExpedition()) return;
  tickCondition(dt, {
    speed: info.speed,
    swimming: Boolean(info.swimming),
    submerged: false,
    inWater: false,
  });
}

/**
 * End the field record. Idempotent: repeated calls are ignored and can never
 * create a second record or a second scene transition.
 */
export function terminateExpedition(
  outcome: "critical-incident" | "drowning" | "environmental-hazard",
  reason: string,
) {
  ensureBootCheck();
  const store = useExpeditionStore.getState();
  const active = store.active;
  if (!active || state.terminating) return;

  state.terminating = true;
  try {
    // 1. Stop gameplay input immediately.
    inputManager.clearAllInput();
    inputManager.setContext("PAUSED");
    if (typeof document !== "undefined" && document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    // 2. Save investigative progress (the investigation store persists on set).
    recordDiscovery();
    if (outcome !== "critical-incident") {
      const pose = (outcome === "drowning" ? lastWaterPose : null) ?? active.route.at(-1) ?? active.lastSafe ?? { x: 0, y: 0, z: 0 };
      store.pushIncident(active, {
        id: newId(), kind: outcome === "drowning" ? "water" : "hazard", classification: "critical",
        at: Date.now() - new Date(active.startedAt).getTime(),
        x: pose.x, y: pose.y, z: pose.z, floor: String(Math.round(pose.y * 2) / 2),
        fallDistance: 0, impactSpeed: 0,
        surface: outcome === "drowning" ? "water" : "unknown", summary: reason, playerCaused: true,
      });
    }
    // Persist immediately; the outgoing scene remains suspended during the fade.
    const finalized = finalizeExpedition(useExpeditionStore.getState().active ?? active, outcome, reason);
    pendingReport = finalized;
    // Terminal voice reaction lands before the return transition; the voice
    // engine itself refuses to use the dry-land groan for a drowning.
    dispatch("vp:physical-death", { outcome });
    dispatch("vp:expedition-terminated", finalized);
    returnTimer = setTimeout(() => {
      returnTimer = undefined;
      const session = useGameStore.getState().session;
      if (pendingReport?.id !== finalized.id || session.phase !== "case" || session.currentCaseId !== finalized.caseId) {
        cancelPendingReturn();
        return;
      }
      resetPhysicalCondition();
      useGameStore.getState().returnToArchive();
    }, 300);
  } catch (error) {
    cancelPendingReturn();
    throw error;
  }
}

/** Voluntary return from the pause interface. */
export function withdrawExpedition(reason = "Investigator returned to the Archive") {
  ensureBootCheck();
  const store = useExpeditionStore.getState();
  const active = store.active;
  if (state.terminating) return null;
  if (!active) {
    useGameStore.getState().returnToArchive();
    return null;
  }
  const condition = getCondition();
  const outcome =
    condition.impairment >= 0.22 || condition.exhausted || condition.respiratoryDistress
      ? "emergency-withdrawal"
      : "voluntary-return";
  inputManager.clearAllInput();
  recordDiscovery();
  state.terminating = true;
  const finalized = finalizeExpedition(useExpeditionStore.getState().active ?? active, outcome, reason);
  pendingReport = finalized;
  resetPhysicalCondition();
  useGameStore.getState().returnToArchive();
  return finalized;
}

export function markInvestigationComplete(caseId: string) {
  const active = useExpeditionStore.getState().active;
  // Slice 1: the store's declarative conclusion criteria are the single
  // gate. (The former lifecycle === "CONCLUDE" pre-check was removed: no
  // writer ever assigned that lifecycle, so the expedition completion
  // path was unreachable; completeCase re-checks canConcludeInvestigation
  // and applies the case's canonical tool/flag rewards exactly once.)
  if (!active || state.terminating || active.caseId !== caseId || !canConcludeInvestigation(caseId, useGameStore.getState())) return null;
  recordDiscovery();
  state.terminating = true;
  const finalized = finalizeExpedition(useExpeditionStore.getState().active ?? active, "investigation-completed", "Case concluded");
  pendingReport = finalized;
  resetPhysicalCondition();
  useGameStore.getState().completeCase(caseId);
  return finalized;
}

/** Archive return: clear temporary state, keep every earned discovery. */
export function resetForArchiveReturn() {
  const active = getActiveExpedition();
  if (active && useGameStore.getState().session.phase === "archive") {
    finalizeExpedition(active, "voluntary-return", "Investigator returned to the Archive");
  }
  resetPhysicalCondition();
  inputManager.clearAllInput();
  const ctx = inputManager.getContext();
  if (ctx === "EXPLORATION" || ctx === "TRANSITION" || ctx === "PAUSED") {
    inputManager.setContext("AWAITING_POINTER_LOCK");
  }
}

export function getExpeditionCount(caseId?: string) {
  const records = useExpeditionStore.getState().records;
  return caseId ? records.filter((r) => r.caseId === caseId).length : records.length;
}
