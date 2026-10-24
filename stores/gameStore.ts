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
import { case01Evidence, case01Hypotheses } from "@/data/case01Evidence";

export interface GameStore {
  session: GameSession;
  caseProgress: Record<string, CaseProgress>;
  evidence: Record<string, Evidence>;
  observations: Observation[];
  hypotheses: Record<string, Hypothesis>;
  relationships: Relationship[];
  events: InvestigationEvent[];
  hydrated: boolean;
  setHydrated: (hydrated: boolean) => void;
  setPhase: (phase: GamePhase) => void;
  setCase: (caseId: string, sceneId: string) => void;
  clearCase: () => void;
  recordEvent: (event: InvestigationEvent) => void;
  openCase: (caseId: string) => void;
  selectLocation: (caseId: string, locationId: string) => void;
  initiateTravel: (caseId: string, locationId: string) => void;
  completeCase: (caseId: string) => void;
  setEvidenceState: (evidenceId: string, state: EvidenceState) => void;
  addObservation: (observation: Observation) => void;
}

const seededEvidence = Object.fromEntries(case01Evidence.map((e) => [e.id, e]));
const seededHypotheses = Object.fromEntries(case01Hypotheses.map((h) => [h.id, h]));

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
      hydrated: false,
      setHydrated: (hydrated) => set({ hydrated }),
      setPhase: (phase) => set((state) => ({ session: { ...state.session, phase } })),
      setCase: (caseId, sceneId) => set((state) => ({
        session: { ...state.session, phase: "case", currentCaseId: caseId, currentSceneId: sceneId },
      })),
      clearCase: () => set((state) => ({
        session: { ...state.session, currentCaseId: null, currentSceneId: null },
      })),
      recordEvent: (event) => set((state) => ({ events: [...state.events, event] })),
      openCase: (caseId) => set((state) => ({
        caseProgress: {
          ...state.caseProgress,
          [caseId]: {
            caseId,
            lifecycle: "OPEN",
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
          targetId: locationId, createdAt: new Date().toISOString(),
        };
        return {
          caseProgress: { ...state.caseProgress, [caseId]: { ...current, lifecycle: "CONNECT", locationSelected: true } },
          events: [...state.events, event],
        };
      }),
      initiateTravel: (caseId, locationId) => set((state) => {
        const current = state.caseProgress[caseId] ?? {
          caseId, lifecycle: "CONNECT", opened: true, locationSelected: true, travelInitiated: false,
        };
        const event: InvestigationEvent = {
          id: crypto.randomUUID(), type: "TRAVEL_INITIATED", caseId,
          targetId: locationId, createdAt: new Date().toISOString(),
        };
        return {
          session: { ...state.session, phase: "case", currentCaseId: caseId, currentSceneId: "case-01-arrival" },
          caseProgress: { ...state.caseProgress, [caseId]: { ...current, travelInitiated: true } },
          events: [...state.events, event],
        };
      }),
      completeCase: (caseId) => set((state) => {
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
    }),
    {
      name: "vanishing-points-investigation",
      version: 2,
      partialize: (state) => ({
        caseProgress: state.caseProgress,
        evidence: state.evidence,
        observations: state.observations,
        hypotheses: state.hypotheses,
        relationships: state.relationships,
        events: state.events,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setPhase("boot");
        if (state && !state.caseProgress["case-01"]?.travelInitiated) {
          state.caseProgress = {};
        }
        state?.setHydrated(true);
      },
    },
  ),
);
