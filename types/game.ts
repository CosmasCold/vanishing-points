export type GamePhase =
  | "boot"
  | "archive"
  | "case"
  | "inspection"
  | "paused";

export type ActNumber = 1 | 2 | 3 | 4 | 5;

export interface GameSession {
  phase: GamePhase;
  currentAct: ActNumber;
  currentCaseId: string | null;
  currentSceneId: string | null;
}