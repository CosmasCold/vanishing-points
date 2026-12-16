"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { GamePhase, GameSession } from "@/types/game";
import type {
  CaseProgress,
  Evidence,
  EvidenceState,
  Hypothesis,
  InvestigationEvent,
  Observation,
  Relationship,
} from "@/types/investigation";
import { FRESH_SEEDED_EVIDENCE, FRESH_SEEDED_HYPOTHESES, unlockedNarrativeEvidence } from "@/data/evidenceRegistry";
import {
  CASE_CONCLUSION_REQUIREMENTS,
  canConcludeCase,
  caseConclusionView,
} from "@/data/caseConclusion";
import type { NarrativeEvidence } from "@/data/case01Evidence";
import {
  ENDING_SELECTIONS,
  WALL_MAP_EDGES,
  type EndingSelection,
  type NarrativeSnapshot,
  type NarrativeToolId,
  type WallMapEdgeState,
} from "@/data/narrativeTypes";
import { caseRoute, resolveLocationId } from "@/lib/caseRoutes";

export interface GameStore {
  session: GameSession;
  caseProgress: Record<string, CaseProgress>;
  evidence: Record<string, Evidence>;
  observations: Observation[];
  hypotheses: Record<string, Hypothesis>;
  relationships: Relationship[];
  events: InvestigationEvent[];
  archiveSurveyRevealed: string[];
  /** Pass 1 narrative trigger flags (see data/narrativeTypes NARRATIVE_FLAGS). */
  narrativeUnlocks: string[];
  /** Metroidvania tools/clearances granted to the investigator. */
  narrativeTools: NarrativeToolId[];
  /** Carrel wall-map edge verdicts by edge id; absent = definition default. */
  wallMapEdges: Record<string, WallMapEdgeState>;
  /** Act V custody disposition, stamped once in the Expedition Register. */
  endingSelection: EndingSelection | null;
  /** Designations, identifiers and file numbers found in the field; the
   * records terminal only retrieves holdings once they have been discovered. */
  archiveRefsRevealed: string[];
  hydrated: boolean;
  setHydrated: (hydrated: boolean) => void;
  setPhase: (phase: GamePhase) => void;
  setCase: (caseId: string, sceneId: string) => void;
  clearCase: () => void;
  returnToArchive: () => void;
  recordEvent: (event: InvestigationEvent) => void;
  openCase: (caseId: string) => void;
  selectLocation: (caseId: string, locationId: string) => void;
  initiateTravel: (caseId: string, locationId: string) => void;
  completeCase: (caseId: string) => void;
  setEvidenceState: (evidenceId: string, state: EvidenceState) => void;
  addObservation: (observation: Observation) => void;
  revealArchiveSurveyZones: (zoneIds: readonly string[]) => void;
  revealArchiveReferences: (references: readonly string[]) => void;
  unlockNarrativeFlag: (flag: string) => void;
  grantNarrativeTool: (tool: NarrativeToolId) => void;
  setWallMapEdge: (edgeId: string, state: WallMapEdgeState) => void;
  selectEnding: (ending: EndingSelection) => void;
}

/** Immutable progression view every narrative surface evaluates gates against. */
export function narrativeSnapshot(state: GameStore): NarrativeSnapshot {
  const completed = new Set<string>();
  for (const progress of Object.values(state.caseProgress)) {
    if (progress.lifecycle === "ARCHIVE") completed.add(progress.caseId);
  }
  for (const event of state.events) {
    if (event.type === "CASE_CONCLUDED") completed.add(event.caseId);
  }
  const evidenceStates: Record<string, EvidenceState> = {};
  for (const [id, ev] of Object.entries(state.evidence)) evidenceStates[id] = ev.epistemicState;
  return {
    flags: state.narrativeUnlocks,
    tools: state.narrativeTools,
    completedCases: [...completed],
    evidenceStates,
    endingSelection: state.endingSelection,
  };
}

/** Narrative evidence items whose unlock gate passes for this store state. */
export function unlockedEvidenceItems(state: GameStore): NarrativeEvidence[] {
  return unlockedNarrativeEvidence(narrativeSnapshot(state));
}

/** Wall-map edge verdict: investigator override, else the definition default. */
export function wallMapEdgeState(state: GameStore, edgeId: string): WallMapEdgeState | null {
  const overridden = state.wallMapEdges[edgeId];
  if (overridden) return overridden;
  return WALL_MAP_EDGES.find((edge) => edge.id === edgeId)?.defaultState ?? null;
}

// Fresh games seed the canonical Game Bible packets (FRESH_SEEDED_* in
// data/evidenceRegistry.ts). Legacy Vance-era definitions (E-01–E-06,
// hyp-physical-record-drift) are no longer seeded, but reconcileInvestigationSave
// below retains any saved copies verbatim, so older saves keep working.
const seededEvidence = Object.fromEntries(FRESH_SEEDED_EVIDENCE.map((e) => [e.id, e]));
const seededHypotheses = Object.fromEntries(FRESH_SEEDED_HYPOTHESES.map((h) => [h.id, h]));

/**
 * Real conclusion gate (Slice 1): evaluates the declarative per-case
 * criteria in data/caseConclusion.ts — required primary evidence observed,
 * required narrative flags set, and primary hypotheses verified (or
 * false hypotheses rejected) — against the store slice. Tool-gated
 * backtrack items (SE-06, BO-04, AN-04, …) are excluded unless the
 * gating tool is already held.
 */
export function canConcludeInvestigation(
  caseId: string,
  state: Pick<GameStore, "evidence" | "hypotheses" | "narrativeUnlocks" | "narrativeTools">,
): boolean {
  return canConcludeCase(caseId, caseConclusionView(state));
}

/** True once the case has been concluded (ARCHIVE lifecycle or CASE_CONCLUDED event). */
function hasConcludedCase(state: GameStore, caseId: string): boolean {
  return (
    state.caseProgress[caseId]?.lifecycle === "ARCHIVE" ||
    state.events.some((event) => event.type === "CASE_CONCLUDED" && event.caseId === caseId)
  );
}

/** Legacy saves may hold a list field as a record keyed by id; coerce it back
 * to a list so consumers can rely on the declared array shape. */
function asList<T>(value: unknown, fallback: T[]): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value && typeof value === "object") return Object.values(value as Record<string, T>);
  return fallback;
}

export function reconcileInvestigationSave(persisted: unknown, current: GameStore): GameStore {
  const saved = (persisted ?? {}) as Partial<GameStore>;
  const evidence = { ...current.evidence, ...saved.evidence };
  const hypotheses = { ...current.hypotheses, ...saved.hypotheses };
  for (const [id, definition] of Object.entries(current.evidence)) {
    if (saved.evidence?.[id]) evidence[id] = { ...definition, epistemicState: saved.evidence[id].epistemicState };
  }
  for (const [id, definition] of Object.entries(current.hypotheses)) {
    if (saved.hypotheses?.[id]) hypotheses[id] = { ...definition, status: saved.hypotheses[id].status };
  }
  return {
    ...current,
    ...saved,
    evidence,
    hypotheses,
    observations: asList(saved.observations, current.observations),
    relationships: asList(saved.relationships, current.relationships),
    events: asList(saved.events, current.events),
    archiveSurveyRevealed: asList(saved.archiveSurveyRevealed, current.archiveSurveyRevealed),
    archiveRefsRevealed: asList(saved.archiveRefsRevealed, current.archiveRefsRevealed),
    narrativeUnlocks: asList(saved.narrativeUnlocks, current.narrativeUnlocks),
    narrativeTools: asList(saved.narrativeTools, current.narrativeTools),
    wallMapEdges: { ...(saved.wallMapEdges ?? {}) },
    endingSelection:
      saved.endingSelection && ENDING_SELECTIONS.includes(saved.endingSelection)
        ? saved.endingSelection
        : current.endingSelection,
  };
}

export const useGameStore = create<GameStore>()(
  persist(
    (set) => ({
      session: {
        phase: "boot",
        currentAct: 1,
        currentCaseId: null,
        currentSceneId: null,
      },
      caseProgress: {},
      evidence: seededEvidence,
      observations: [],
      hypotheses: seededHypotheses,
      relationships: [],
      events: [],
      archiveSurveyRevealed: [],
      archiveRefsRevealed: [],
      narrativeUnlocks: [],
      narrativeTools: [],
      wallMapEdges: {},
      endingSelection: null,
      hydrated: false,
      setHydrated: (hydrated) => set({ hydrated }),
      setPhase: (phase) => set((state) => ({ session: { ...state.session, phase } })),
      setCase: (caseId, sceneId) => set((state) => ({
        session: { ...state.session, phase: "case", currentCaseId: caseId, currentSceneId: sceneId },
      })),
      clearCase: () => set((state) => ({
        session: { ...state.session, currentCaseId: null, currentSceneId: null },
      })),
      returnToArchive: () => set((state) => ({
        session: { ...state.session, phase: "archive", currentCaseId: null, currentSceneId: null },
      })),
      recordEvent: (event) => set((state) => ({ events: [...state.events, event] })),
      openCase: (caseId) => set((state) => ({
        caseProgress: {
          ...state.caseProgress,
          [caseId]: {
            caseId,
            lifecycle: state.caseProgress[caseId]?.lifecycle ?? "OPEN",
            opened: true,
            locationSelected: state.caseProgress[caseId]?.locationSelected ?? false,
            travelInitiated: state.caseProgress[caseId]?.travelInitiated ?? false,
          },
        },
      })),
      selectLocation: (caseId, locationId) => set((state) => {
        const current = state.caseProgress[caseId] ?? {
          caseId, lifecycle: "OPEN", opened: true, locationSelected: false, travelInitiated: false,
        };
        const event: InvestigationEvent = {
          id: crypto.randomUUID(), type: "LOCATION_SELECTED", caseId,
          // New writes always store the canonical location id.
          targetId: resolveLocationId(locationId) ?? locationId, createdAt: new Date().toISOString(),
        };
        return {
          caseProgress: { ...state.caseProgress, [caseId]: { ...current, lifecycle: "CONNECT", locationSelected: true } },
          events: [...state.events, event],
        };
      }),
      initiateTravel: (caseId, locationId) => set((state) => {
        const route = caseRoute(caseId);
        // Legacy location ids (e.g. "wittenoom", "kalyra") resolve to their
        // canonical case; new events below are written with route.location.
        if (!route || route.location !== resolveLocationId(locationId)) return state;
        const current = state.caseProgress[caseId] ?? {
          caseId, lifecycle: "CONNECT", opened: true, locationSelected: true, travelInitiated: false,
        };
        const event: InvestigationEvent = {
          id: crypto.randomUUID(), type: "TRAVEL_INITIATED", caseId,
          targetId: route.location, createdAt: new Date().toISOString(),
        };
        return {
          session: {
            ...state.session,
            phase: "case",
            currentCaseId: caseId,
            currentSceneId: route.scene,
          },
          caseProgress: { ...state.caseProgress, [caseId]: { ...current, travelInitiated: true } },
          events: [...state.events, event],
        };
      }),
      completeCase: (caseId) => set((state) => {
        // Slice 1: conclusion is earned, not viewed — the declarative
        // criteria in data/caseConclusion.ts must all hold, and a case
        // concludes exactly once (rewards are granted with the stamp).
        if (hasConcludedCase(state, caseId)) return state;
        if (!canConcludeInvestigation(caseId, state)) return state;
        const rewards = CASE_CONCLUSION_REQUIREMENTS[caseId];
        const current = state.caseProgress[caseId] ?? {
          caseId, lifecycle: "CONNECT", opened: true, locationSelected: true, travelInitiated: true,
        };
        const event: InvestigationEvent = {
          id: crypto.randomUUID(), type: "CASE_CONCLUDED", caseId,
          createdAt: new Date().toISOString(),
        };
        return {
          session: { ...state.session, phase: "archive", currentCaseId: null, currentSceneId: null },
          caseProgress: { ...state.caseProgress, [caseId]: { ...current, lifecycle: "ARCHIVE" } },
          events: [...state.events, event],
          narrativeTools: [...new Set([...state.narrativeTools, ...(rewards?.rewardTools ?? [])])],
          narrativeUnlocks: [...new Set([...state.narrativeUnlocks, ...(rewards?.rewardFlags ?? [])])],
        };
      }),
      setEvidenceState: (evidenceId, stateValue) => set((state) => {
        if (!state.evidence[evidenceId]) return state;
        const updatedEvidence = {
          ...state.evidence,
          [evidenceId]: { ...state.evidence[evidenceId], epistemicState: stateValue },
        };

        // Deduction Engine: auto-evaluate hypotheses based on supporting and contradicting evidence
        const updatedHypotheses = { ...state.hypotheses };
        Object.values(updatedHypotheses).forEach((hyp) => {
          if (hyp.supportingEvidence.length > 0) {
            const hasContradiction = hyp.contradictingEvidence.some(
              (id) => updatedEvidence[id]?.epistemicState === "OBSERVED" || updatedEvidence[id]?.epistemicState === "VERIFIED"
            );
            if (hasContradiction) {
              updatedHypotheses[hyp.id] = { ...hyp, status: "REJECTED" };
              return;
            }

            const allObservedOrBetter = hyp.supportingEvidence.every((id) => {
              const s = updatedEvidence[id]?.epistemicState;
              return s === "OBSERVED" || s === "VERIFIED" || s === "RECORDED" || s === "SUPPORTED" || s === "STRONGLY_SUPPORTED";
            });

            if (allObservedOrBetter) {
              const allVerified = hyp.supportingEvidence.every((id) => updatedEvidence[id]?.epistemicState === "VERIFIED");
              updatedHypotheses[hyp.id] = {
                ...hyp,
                status: allVerified ? "STRONGLY_SUPPORTED" : "SUPPORTED",
              };
            }
          }
        });

        return {
          evidence: updatedEvidence,
          hypotheses: updatedHypotheses,
        };
      }),
      addObservation: (observation) => set((state) => ({ observations: [...state.observations, observation] })),
      revealArchiveSurveyZones: (zoneIds) => set((state) => {
        const known = new Set(state.archiveSurveyRevealed);
        const additions = zoneIds.filter((id) => !known.has(id));
        return additions.length ? { archiveSurveyRevealed: [...state.archiveSurveyRevealed, ...additions] } : state;
      }),
      unlockNarrativeFlag: (flagValue) => set((state) => {
        const flagId = flagValue.trim();
        if (!flagId || state.narrativeUnlocks.includes(flagId)) return state;
        return { narrativeUnlocks: [...state.narrativeUnlocks, flagId] };
      }),
      grantNarrativeTool: (toolId) => set((state) => {
        if (state.narrativeTools.includes(toolId)) return state;
        return { narrativeTools: [...state.narrativeTools, toolId] };
      }),
      setWallMapEdge: (edgeId, edgeState) => set((state) => (
        state.wallMapEdges[edgeId] === edgeState
          ? state
          : { wallMapEdges: { ...state.wallMapEdges, [edgeId]: edgeState } }
      )),
      selectEnding: (ending) => set((state) => {
        // The Register stamp is permanent: first selection wins. Act V
        // wiring (Slice 1): the custody choice can only be stamped after
        // Case 15 (St Kilda) has been concluded — the Vault B.90 release
        // and Final Comparative Traverse sit behind that stamp (FN-03).
        if (state.endingSelection) return state;
        if (!hasConcludedCase(state, "case-15")) return state;
        return { endingSelection: ending };
      }),
      revealArchiveReferences: (references) => set((state) => {
        const known = new Set(state.archiveRefsRevealed.map((reference) => reference.toUpperCase()));
        const additions = references
          .map((reference) => reference.trim().toUpperCase())
          .filter((reference) => reference.length > 0 && !known.has(reference));
        return additions.length ? { archiveRefsRevealed: [...state.archiveRefsRevealed, ...additions] } : state;
      }),
    }),
    {
      name: "vanishing-points-investigation",
      version: 2,
      merge: reconcileInvestigationSave,
      partialize: (state) => ({
        caseProgress: state.caseProgress,
        evidence: state.evidence,
        observations: state.observations,
        hypotheses: state.hypotheses,
        relationships: state.relationships,
        events: state.events,
        archiveSurveyRevealed: state.archiveSurveyRevealed,
        archiveRefsRevealed: state.archiveRefsRevealed,
        narrativeUnlocks: state.narrativeUnlocks,
        narrativeTools: state.narrativeTools,
        wallMapEdges: state.wallMapEdges,
        endingSelection: state.endingSelection,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
      },
    },
  ),
);
