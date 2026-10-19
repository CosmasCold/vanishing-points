export type EvidenceState =
  | "OBSERVED"
  | "VERIFIED"
  | "RECORDED"
  | "PROVISIONAL"
  | "SUPPORTED"
  | "STRONGLY_SUPPORTED"
  | "UNRESOLVED"
  | "UNKNOWN"
  | "REJECTED";

export type CaseLifecycle =
  | "OPEN"
  | "OBSERVE"
  | "COLLECT"
  | "EXAMINE"
  | "CORROBORATE"
  | "CONNECT"
  | "HYPOTHESIZE"
  | "CONTRADICT"
  | "CONCLUDE"
  | "ARCHIVE";

export type InvestigationEventType =
  | "PHYSICAL_INTERACTION"
  | "EVIDENCE_OBSERVED"
  | "EVIDENCE_VERIFIED"
  | "CASE_OPENED"
  | "LOCATION_SELECTED"
  | "TRAVEL_INITIATED"
  | "CASE_CONCLUDED";

export interface Evidence {
  id: string;
  caseId: string;
  sourceType: string;
  sourceRef: string;
  claim: string;
  observedBy: "INVESTIGATOR" | "ARCHIVE" | "SOURCE";
  provenance: string;
  epistemicState: EvidenceState;
  tags: string[];
}

export interface Observation {
  id: string;
  caseId: string;
  evidenceId?: string;
  text: string;
  sourceInteractionId: string;
  createdAt: string;
}

export interface Hypothesis {
  id: string;
  caseId: string;
  label: string;
  description: string;
  status: EvidenceState;
  supportingEvidence: string[];
  contradictingEvidence: string[];
}

export interface Relationship {
  id: string;
  fromId: string;
  toId: string;
  type: string;
  strength: "WEAK" | "MODERATE" | "STRONG";
  evidenceIds: string[];
  status: EvidenceState;
}

export interface InvestigationEvent {
  id: string;
  type: InvestigationEventType;
  caseId: string;
  interactionId?: string;
  targetId?: string;
  payload?: Record<string, unknown>;
  createdAt: string;
}

export interface CaseProgress {
  caseId: string;
  lifecycle: CaseLifecycle;
  opened: boolean;
  locationSelected: boolean;
  travelInitiated: boolean;
}
