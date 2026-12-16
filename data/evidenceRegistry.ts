/**
 * Evidence registry (Pass 2): every case's seeded evidence and narrative
 * packet in one place, so the store, A.R.I.S./Carrel terminals and Survey
 * Tablet providers all read the same fifteen-case contents.
 *
 * Legacy seeded items (E-01…, E-201…, GE-…) are retained verbatim inside
 * their case modules for save compatibility; narrative items carry
 * three-layer text and explicit unlock gates. `EVIDENCE_UNLOCK_CONDITIONS`
 * maps every gated id to its condition; ungated legacy ids evaluate as
 * available, exactly as before Pass 1.
 */
import type { Evidence, Hypothesis } from "@/types/investigation";
import type { NarrativeSnapshot, UnlockCondition } from "./narrativeTypes";
import { evaluateUnlockCondition } from "./narrativeTypes";
import { case01Evidence, case01Hypotheses, case01NarrativeEvidence, CASE01_UNLOCK_CONDITIONS } from "./case01Evidence";
import { case02Evidence, case02Hypotheses, case02NarrativeEvidence, CASE02_UNLOCK_CONDITIONS } from "./case02Evidence";
import { case03Evidence, case03Hypotheses, case03NarrativeEvidence, CASE03_UNLOCK_CONDITIONS } from "./case03Evidence";
import { case04Evidence, case04Hypotheses, case04NarrativeEvidence, CASE04_UNLOCK_CONDITIONS } from "./case04Evidence";
import { case05Evidence, case05Hypotheses, case05NarrativeEvidence, CASE05_UNLOCK_CONDITIONS } from "./case05Evidence";
import { case06Evidence, case06Hypotheses, case06NarrativeEvidence, CASE06_UNLOCK_CONDITIONS } from "./case06Evidence";
import { case07Evidence, case07Hypotheses, case07NarrativeEvidence, CASE07_UNLOCK_CONDITIONS } from "./case07Evidence";
import { case08Evidence, case08Hypotheses, case08NarrativeEvidence, CASE08_UNLOCK_CONDITIONS } from "./case08Evidence";
import { case09Evidence, case09Hypotheses, case09NarrativeEvidence, CASE09_UNLOCK_CONDITIONS } from "./case09Evidence";
import { case10Evidence, case10Hypotheses, case10NarrativeEvidence, CASE10_UNLOCK_CONDITIONS } from "./case10Evidence";
import { case11Evidence, case11Hypotheses, case11NarrativeEvidence, CASE11_UNLOCK_CONDITIONS } from "./case11Evidence";
import { case12Evidence, case12Hypotheses, case12NarrativeEvidence, CASE12_UNLOCK_CONDITIONS } from "./case12Evidence";
import { case13Evidence, case13Hypotheses, case13NarrativeEvidence, CASE13_UNLOCK_CONDITIONS } from "./case13Evidence";
import { case14Evidence, case14Hypotheses, case14NarrativeEvidence, CASE14_UNLOCK_CONDITIONS } from "./case14Evidence";
import { case15Evidence, case15Hypotheses, case15NarrativeEvidence, CASE15_UNLOCK_CONDITIONS } from "./case15Evidence";
import type { NarrativeEvidence } from "./case01Evidence";

export const ALL_NARRATIVE_EVIDENCE: readonly NarrativeEvidence[] = [
  ...case01NarrativeEvidence,
  ...case02NarrativeEvidence,
  ...case03NarrativeEvidence,
  ...case04NarrativeEvidence,
  ...case05NarrativeEvidence,
  ...case06NarrativeEvidence,
  ...case07NarrativeEvidence,
  ...case08NarrativeEvidence,
  ...case09NarrativeEvidence,
  ...case10NarrativeEvidence,
  ...case11NarrativeEvidence,
  ...case12NarrativeEvidence,
  ...case13NarrativeEvidence,
  ...case14NarrativeEvidence,
  ...case15NarrativeEvidence,
];

export const ALL_SEEDED_EVIDENCE: readonly Evidence[] = [
  ...case01Evidence,
  ...case02Evidence,
  ...case03Evidence,
  ...case04Evidence,
  ...case05Evidence,
  ...case06Evidence,
  ...case07Evidence,
  ...case08Evidence,
  ...case09Evidence,
  ...case10Evidence,
  ...case11Evidence,
  ...case12Evidence,
  ...case13Evidence,
  ...case14Evidence,
  ...case15Evidence,
];

export const ALL_SEEDED_HYPOTHESES: readonly Hypothesis[] = [
  ...case01Hypotheses,
  ...case02Hypotheses,
  ...case03Hypotheses,
  ...case04Hypotheses,
  ...case05Hypotheses,
  ...case06Hypotheses,
  ...case07Hypotheses,
  ...case08Hypotheses,
  ...case09Hypotheses,
  ...case10Hypotheses,
  ...case11Hypotheses,
  ...case12Hypotheses,
  ...case13Hypotheses,
  ...case14Hypotheses,
  ...case15Hypotheses,
];

/**
 * Legacy Vance-era Case 01 records (Foundation Pass 01 canon): seeded into
 * pre-canonical saves only. Fresh games seed the canonical Game Bible
 * packets (SE-01–SE-06 et al.) instead of duplicating the superseded
 * lamp-drift records alongside them. The definitions remain exported via
 * ALL_SEEDED_* above and reconcileInvestigationSave retains any saved
 * copies verbatim, so older saves neither crash nor lose state.
 */
export const LEGACY_VANCE_EVIDENCE_IDS: ReadonlySet<string> = new Set([
  "E-01", "E-02", "E-03", "E-04", "E-05", "E-06",
]);

export const LEGACY_VANCE_HYPOTHESIS_IDS: ReadonlySet<string> = new Set([
  "hyp-physical-record-drift",
]);

/** Fresh-game evidence seed: canonical packets only (Case 02's E-201–E-204
 * stay — they are Falkenruh's live anchor-discovery ids until the anchors
 * are rewired to FK-01–FK-04; see docs/architecture/gameplay-systems.md). */
export const FRESH_SEEDED_EVIDENCE: readonly Evidence[] = ALL_SEEDED_EVIDENCE.filter(
  (item) => !LEGACY_VANCE_EVIDENCE_IDS.has(item.id),
);

export const FRESH_SEEDED_HYPOTHESES: readonly Hypothesis[] = ALL_SEEDED_HYPOTHESES.filter(
  (item) => !LEGACY_VANCE_HYPOTHESIS_IDS.has(item.id),
);

export const EVIDENCE_UNLOCK_CONDITIONS: Readonly<Record<string, UnlockCondition>> = {
  ...CASE01_UNLOCK_CONDITIONS,
  ...CASE02_UNLOCK_CONDITIONS,
  ...CASE03_UNLOCK_CONDITIONS,
  ...CASE04_UNLOCK_CONDITIONS,
  ...CASE05_UNLOCK_CONDITIONS,
  ...CASE06_UNLOCK_CONDITIONS,
  ...CASE07_UNLOCK_CONDITIONS,
  ...CASE08_UNLOCK_CONDITIONS,
  ...CASE09_UNLOCK_CONDITIONS,
  ...CASE10_UNLOCK_CONDITIONS,
  ...CASE11_UNLOCK_CONDITIONS,
  ...CASE12_UNLOCK_CONDITIONS,
  ...CASE13_UNLOCK_CONDITIONS,
  ...CASE14_UNLOCK_CONDITIONS,
  ...CASE15_UNLOCK_CONDITIONS,
};

const NARRATIVE_BY_ID = new Map(ALL_NARRATIVE_EVIDENCE.map((item) => [item.id, item]));

export function narrativeEvidenceById(id: string): NarrativeEvidence | undefined {
  return NARRATIVE_BY_ID.get(id);
}

export function evidenceUnlockCondition(id: string): UnlockCondition | undefined {
  return EVIDENCE_UNLOCK_CONDITIONS[id];
}

/** Gate check for any evidence id; ungated legacy ids are available. */
export function isEvidenceUnlockedById(id: string, snapshot: NarrativeSnapshot): boolean {
  return evaluateUnlockCondition(EVIDENCE_UNLOCK_CONDITIONS[id] ?? null, snapshot);
}

/** All narrative items whose gate passes, ordered by case then packet order. */
export function unlockedNarrativeEvidence(snapshot: NarrativeSnapshot): NarrativeEvidence[] {
  return ALL_NARRATIVE_EVIDENCE.filter((item) => isEvidenceUnlockedById(item.id, snapshot));
}

/** Narrative items for one case whose gate passes. */
export function unlockedNarrativeEvidenceForCase(
  caseId: string,
  snapshot: NarrativeSnapshot,
): NarrativeEvidence[] {
  return unlockedNarrativeEvidence(snapshot).filter((item) => item.caseId === caseId);
}

/** Evidence the investigator has actually observed (state past UNKNOWN). */
export function observedNarrativeEvidence(snapshot: NarrativeSnapshot): NarrativeEvidence[] {
  return ALL_NARRATIVE_EVIDENCE.filter((item) => {
    const state = snapshot.evidenceStates[item.id];
    return state !== undefined && state !== "UNKNOWN" && state !== "REJECTED";
  });
}
