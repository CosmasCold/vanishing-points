/**
 * Shared expedition data model.
 *
 * One expedition is one departure from the Greater Archive into a case. The
 * record is the permanent artifact: it survives termination, page reloads and
 * later expeditions, and it never holds temporary physical state.
 */

export type ExpeditionOutcome =
  | "active"
  | "voluntary-return"
  | "investigation-completed"
  | "critical-incident"
  | "drowning"
  | "environmental-hazard"
  | "emergency-withdrawal"
  | "interrupted"
  | "technical-recovery";

export type IncidentKind =
  | "fall"
  | "impact"
  | "water"
  | "hazard"
  | "boundary"
  | "technical";

/** Falls that are classified as gameplay events rather than technical faults. */
export type IncidentClassification =
  | "minor"
  | "ordinary"
  | "moderate"
  | "heavy"
  | "serious"
  | "critical";

export type InjurySeverity = "mild" | "moderate" | "serious" | "critical";

export type InjuryKind = "fall" | "impact" | "cold-water" | "exhaustion" | "respiratory";

export interface ExpeditionIncident {
  id: string;
  kind: IncidentKind;
  classification: IncidentClassification;
  /** Milliseconds since the expedition started. */
  at: number;
  x: number;
  y: number;
  z: number;
  /** Human-readable floor/level label when the case could supply one. */
  floor?: string;
  fallDistance: number;
  impactSpeed: number;
  surface: "ground" | "water" | "unknown";
  summary: string;
  /** False for technical out-of-world recovery, which is never a player death. */
  playerCaused: boolean;
}

export interface ExpeditionInjury {
  id: string;
  kind: InjuryKind;
  severity: InjurySeverity;
  at: number;
  x: number;
  y: number;
  z: number;
  /** Temporary impairment in seconds at the moment it was sustained. */
  durationMs: number;
}

export interface RouteSample {
  /** Milliseconds since the expedition started. */
  t: number;
  x: number;
  y: number;
  z: number;
  floor?: string;
  /** True: discontinuity. False: verified continuous compacted edge.
   * Undefined: legacy/raw samples use distance and floor continuity checks. */
  breakBefore?: boolean;
}

export interface ExpeditionRecord {
  id: string;
  caseId: string;
  caseName: string;
  /** Monotonic per-case expedition number, 1-based. */
  number: number;
  startedAt: string;
  endedAt: string | null;
  durationMs: number;
  distance: number;
  areasVisited: string[];
  discoveries: number;
  /** Investigation identities already known at departure, retained for reload recovery. */
  discoveryBaseline?: string[];
  documents: number;
  photographs: number;
  photographIds?: string[];
  surveys: number;
  incidents: ExpeditionIncident[];
  injuries: ExpeditionInjury[];
  maxFallDistance: number;
  outcome: ExpeditionOutcome;
  terminationReason: string | null;
  /** Sampled, simplified travelled route. Never every frame. */
  route: RouteSample[];
  /** Last recorded safe investigative position. */
  lastSafe: { x: number; y: number; z: number } | null;
}

export interface FieldAnnotation {
  id: string;
  caseId: string;
  /** Player-authored notes are distinguished from incident markers. */
  source: "player";
  kind:
    | "danger"
    | "route"
    | "locked"
    | "unexplored"
    | "feature"
    | "revisit"
    | "observation";
  title: string;
  note: string;
  x: number;
  y: number;
  z: number;
  floor?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExpeditionSettings {
  preset: "exploration" | "standard" | "immersive";
  injuryDurationScale: number;
  breathHoldSeconds: number;
  criticalSubmersionSeconds: number;
  balanceForgiveness: number;
  showConditionIndicator: boolean;
  injuryCameraEffects: boolean;
  distressAudioIntensity: number;
}

export const CASE_DISPLAY_NAMES: Record<string, string> = {
  "case-01": "St. Elmo Lighthouse",
  "case-02": "Falkenruh Sanatorium",
  "case-03": "Borovsko Reservoir",
  "case-04": "Ani",
  "case-05": "Sedlec Ossuary",
  "case-06": "Canfranc Station",
  "case-07": "Gedi",
  "case-08": "Vallencourt Estate",
  "case-09": "Hashima Island",
  "case-10": "Goli Otok",
  "case-11": "Villa Epecuén",
  "case-12": "Kamen-12",
  "case-13": "Veyrsk",
  "case-14": "Voron-2",
  "case-15": "St Kilda",
};

export function caseDisplayName(caseId: string | null | undefined): string {
  if (!caseId) return "Greater Archive";
  return CASE_DISPLAY_NAMES[caseId] ?? caseId;
}

export const OUTCOME_LABELS: Record<ExpeditionOutcome, string> = {
  active: "Active expedition",
  "voluntary-return": "Voluntary return",
  "investigation-completed": "Investigation completed",
  "critical-incident": "Critical physical incident",
  drowning: "Drowning",
  "environmental-hazard": "Environmental hazard",
  "emergency-withdrawal": "Emergency withdrawal",
  interrupted: "Interrupted",
  "technical-recovery": "Technical recovery",
};
