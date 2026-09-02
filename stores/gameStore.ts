"use client";

import { create } from "zustand";
import type { GameSession, GamePhase } from "../types/game";

interface GameStore {
  session: GameSession;

  setPhase: (phase: GamePhase) => void;

  setCase: (
    caseId: string,
    sceneId: string,
  ) => void;

  clearCase: () => void;
}

export const useGameStore = create<GameStore>((set) => ({
  session: {
    phase: "boot",
    currentAct: 1,
    currentCaseId: null,
    currentSceneId: null,
  },

  setPhase: (phase) =>
    set((state) => ({
      session: {
        ...state.session,
        phase,
      },
    })),

  setCase: (caseId, sceneId) =>
    set((state) => ({
      session: {
        ...state.session,
        phase: "case",
        currentCaseId: caseId,
        currentSceneId: sceneId,
      },
    })),

  clearCase: () =>
    set((state) => ({
      session: {
        ...state.session,
        currentCaseId: null,
        currentSceneId: null,
      },
    })),
}));