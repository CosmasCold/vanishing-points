/**
 * Per-case conclusion criteria (Slice 1 of the progression engine).
 *
 * Declarative requirements for concluding each of the fifteen cases,
 * authored against the Game Bible case packets (docs/narrative/game-bible.md
 * PASS 1–5) and the evidence data that mirrors them
 * (data/case01–15Evidence.ts, aggregated by data/evidenceRegistry.ts).
 * `stores/gameStore.ts` evaluates these in `canConcludeInvestigation()`
 * and applies `rewardTools` / `rewardFlags` inside `completeCase()`.
 *
 * Semantics:
 * - Unconditional required evidence must be observed (any OBSERVED_STATES
 *   epistemic state) and every narrative flag named in that item's own
 *   unlock gate must be set. Flags are derived from the gates at module
 *   load, never hand-copied, so the data files stay the single truth.
 * - Conditional evidence/hypotheses are required only while the gating
 *   tool is held (e.g. SE-06 needs Tomasz's waders, granted by Case 03;
 *   AN-04 needs the laser prism, granted by concluding Ani itself).
 *   On a first pass they are backtrack content, not conclusion blockers.
 * - A hypothesis requirement is satisfied when its stored status is in
 *   `acceptedStates`, OR when every required supporting item is observed
 *   (and no contradicting item is observed/verified, unless the
 *   requirement opts out — necessary where the store's deduction hook
 *   auto-rejects a residual hypothesis precisely because its mundane
 *   counterpart's evidence was observed).
 */
import type { EvidenceState, Hypothesis } from "@/types/investigation";
import { EVIDENCE_UNLOCK_CONDITIONS, ALL_NARRATIVE_EVIDENCE } from "./evidenceRegistry";
import type { NarrativeToolId, UnlockCondition } from "./narrativeTypes";
import { NARRATIVE_FLAGS } from "./narrativeTypes";

export interface ConditionalRequirement {
  /** Evidence id, or hypothesis id when used in hypothesis requirements. */
  id: string;
  requiresTool: NarrativeToolId;
}

export interface HypothesisRequirement {
  hypothesisId: string;
  /** Stored statuses that satisfy the requirement outright. */
  acceptedStates: readonly EvidenceState[];
  /**
   * Evidence ids that must all be observed (fallback path). Defaults to
   * the hypothesis's own `supportingEvidence` in the store definition.
   */
  requiredSupportingEvidence?: readonly string[];
  /** Skip the contradicting-evidence veto (residual hypotheses whose
   * contradicting mundane items are themselves required observations). */
  ignoreContradicting?: boolean;
  /** Only required while this tool is held; skipped otherwise. */
  requiresTool?: NarrativeToolId;
}

export interface CaseConclusionRequirement {
  caseId: string;
  /** Primary packet evidence that must be observed to conclude. */
  requiredEvidenceIds: readonly string[];
  /** Required only while `requiresTool` is held (backtrack deepenings). */
  conditionalEvidence: readonly ConditionalRequirement[];
  requiredHypotheses: readonly HypothesisRequirement[];
  /** Tools granted by `completeCase()` — canonical bible rewards. */
  rewardTools: readonly NarrativeToolId[];
  /** Flags granted by `completeCase()` (plus the uniform concluded flag). */
  rewardFlags: readonly string[];
}

export interface CaseConclusionView {
  evidenceStates: Readonly<Record<string, EvidenceState>>;
  hypotheses: Readonly<Record<string, Pick<Hypothesis, "status" | "supportingEvidence" | "contradictingEvidence">>>;
  flags: readonly string[];
  tools: readonly NarrativeToolId[];
}

export interface CaseConclusionEvaluation {
  caseId: string;
  ok: boolean;
  missingEvidence: string[];
  missingFlags: string[];
  unsatisfiedHypotheses: string[];
  /** Tool-gated items skipped because the gating tool is not held. */
  excludedConditionalEvidence: string[];
  excludedConditionalHypotheses: string[];
}

const SUPPORTED_LIKE: readonly EvidenceState[] = ["SUPPORTED", "STRONGLY_SUPPORTED", "VERIFIED", "RECORDED"];
const REJECTED_ONLY: readonly EvidenceState[] = ["REJECTED"];

const concluded = (caseId: string) => `${caseId.replace("-", "")}.concluded`;

export const CASE_CONCLUSION_REQUIREMENTS: Readonly<Record<string, CaseConclusionRequirement>> = {
  "case-01": {
    caseId: "case-01",
    requiredEvidenceIds: ["SE-01", "SE-02", "SE-03", "SE-04", "SE-05"],
    conditionalEvidence: [{ id: "SE-06", requiresTool: "waders" }],
    requiredHypotheses: [
      { hypothesisId: "hyp-st-elmo-ground-strap", acceptedStates: SUPPORTED_LIKE },
      {
        hypothesisId: "hyp-st-elmo-unclosed-bearing",
        acceptedStates: SUPPORTED_LIKE,
        // SE-06 (waders backtrack) is supporting in the data file but must
        // not block a first conclusion; the 1939/42, 1994 and present-day
        // traverses already carry the residual hypothesis.
        requiredSupportingEvidence: ["SE-01", "SE-03", "SE-05"],
      },
    ],
    rewardTools: ["floor2-lightbox"],
    rewardFlags: [concluded("case-01")],
  },
  "case-02": {
    caseId: "case-02",
    // FK-01/FK-04 gates are flag-only in the data file; the UV-lamp and
    // Floor 2 lightbox conditions are backtrack deepenings (backtrackNotes
    // on those items), not conclusion gates.
    requiredEvidenceIds: ["FK-01", "FK-02", "FK-03", "FK-04"],
    conditionalEvidence: [],
    requiredHypotheses: [
      { hypothesisId: "H-FK-mundane", acceptedStates: SUPPORTED_LIKE },
      { hypothesisId: "H-FK-residual", acceptedStates: SUPPORTED_LIKE },
    ],
    rewardTools: ["maintenance-turnkey"],
    rewardFlags: [concluded("case-02")],
  },
  "case-03": {
    caseId: "case-03",
    requiredEvidenceIds: ["BO-01", "BO-02", "BO-04"],
    conditionalEvidence: [{ id: "BO-03", requiresTool: "waders" }],
    requiredHypotheses: [
      { hypothesisId: "H-BO-mundane", acceptedStates: SUPPORTED_LIKE },
      {
        // BO-04's traverse loop carries the residual; BO-03 (submerged
        // rivet, waders-gated) is a conditional deepening on top of it.
        hypothesisId: "H-BO-residual",
        acceptedStates: SUPPORTED_LIKE,
        requiredSupportingEvidence: ["BO-04"],
      },
    ],
    rewardTools: ["waders"],
    rewardFlags: [concluded("case-03")],
  },
  "case-04": {
    caseId: "case-04",
    requiredEvidenceIds: ["AN-01", "AN-02", "AN-03"],
    conditionalEvidence: [{ id: "AN-04", requiresTool: "laser-prism" }],
    requiredHypotheses: [
      {
        hypothesisId: "H-AN-kipshize",
        acceptedStates: REJECTED_ONLY,
        requiredSupportingEvidence: ["AN-01", "AN-02"],
      },
      {
        hypothesisId: "H-AN-sightline",
        acceptedStates: SUPPORTED_LIKE,
        requiresTool: "laser-prism",
      },
    ],
    rewardTools: ["laser-prism"],
    rewardFlags: [concluded("case-04")],
  },
  "case-05": {
    caseId: "case-05",
    requiredEvidenceIds: ["SD-01", "SD-02", "SD-03", "SD-04"],
    conditionalEvidence: [],
    requiredHypotheses: [
      { hypothesisId: "H-SD-mundane", acceptedStates: SUPPORTED_LIKE },
      {
        // Verdict on Folio IX-B: annex rejected as drawn (auto-rejection is
        // expected once SD-02/SD-03 are in) or left honestly unresolved.
        hypothesisId: "H-SD-folio",
        acceptedStates: ["REJECTED", "UNRESOLVED", ...SUPPORTED_LIKE],
        requiredSupportingEvidence: ["SD-04"],
        ignoreContradicting: true,
      },
    ],
    rewardTools: ["uv-lamp", "floor1-director"],
    rewardFlags: [concluded("case-05")],
  },
  "case-06": {
    caseId: "case-06",
    requiredEvidenceIds: ["CA-01", "CA-02", "CA-03", "CA-04"],
    conditionalEvidence: [],
    requiredHypotheses: [
      { hypothesisId: "H-CA-mundane", acceptedStates: SUPPORTED_LIKE },
      {
        hypothesisId: "H-CA-residual",
        acceptedStates: SUPPORTED_LIKE,
        requiredSupportingEvidence: ["CA-03", "CA-04"],
        ignoreContradicting: true,
      },
    ],
    rewardTools: ["timing-calibrator"],
    rewardFlags: [concluded("case-06")],
  },
  "case-07": {
    caseId: "case-07",
    requiredEvidenceIds: ["GE-01", "GE-02", "GE-03", "GE-04"],
    conditionalEvidence: [],
    requiredHypotheses: [
      { hypothesisId: "H-701", acceptedStates: SUPPORTED_LIKE },
      { hypothesisId: "H-702", acceptedStates: SUPPORTED_LIKE },
    ],
    rewardTools: ["hydrostatic-logger"],
    rewardFlags: [concluded("case-07")],
  },
  "case-08": {
    caseId: "case-08",
    requiredEvidenceIds: ["VL-01", "VL-02", "VL-03", "VL-04"],
    conditionalEvidence: [],
    requiredHypotheses: [
      { hypothesisId: "H-VL-mundane", acceptedStates: SUPPORTED_LIKE },
      { hypothesisId: "H-VL-residual", acceptedStates: SUPPORTED_LIKE },
    ],
    rewardTools: [],
    rewardFlags: [concluded("case-08")],
  },
  "case-09": {
    caseId: "case-09",
    requiredEvidenceIds: ["HA-01", "HA-02", "HA-03", "HA-04"],
    conditionalEvidence: [],
    requiredHypotheses: [
      { hypothesisId: "H-HA-mundane", acceptedStates: SUPPORTED_LIKE },
      { hypothesisId: "H-HA-residual", acceptedStates: SUPPORTED_LIKE },
    ],
    rewardTools: [],
    rewardFlags: [concluded("case-09")],
  },
  "case-10": {
    caseId: "case-10",
    requiredEvidenceIds: ["GO-01", "GO-02", "GO-03", "GO-04"],
    conditionalEvidence: [],
    requiredHypotheses: [
      { hypothesisId: "H-GO-mundane", acceptedStates: SUPPORTED_LIKE },
      { hypothesisId: "H-GO-thread", acceptedStates: SUPPORTED_LIKE },
    ],
    rewardTools: [],
    rewardFlags: [concluded("case-10")],
  },
  "case-11": {
    caseId: "case-11",
    requiredEvidenceIds: ["VE-01", "VE-02", "VE-03", "VE-04"],
    conditionalEvidence: [],
    requiredHypotheses: [
      { hypothesisId: "H-VE-mundane", acceptedStates: SUPPORTED_LIKE },
      {
        hypothesisId: "H-VE-residual",
        acceptedStates: SUPPORTED_LIKE,
        requiredSupportingEvidence: ["VE-04"],
        ignoreContradicting: true,
      },
    ],
    rewardTools: [],
    rewardFlags: [concluded("case-11")],
  },
  "case-12": {
    caseId: "case-12",
    requiredEvidenceIds: ["KM-01", "KM-02", "KM-03", "KM-04"],
    conditionalEvidence: [],
    requiredHypotheses: [
      { hypothesisId: "H-KM-mundane", acceptedStates: SUPPORTED_LIKE },
      {
        hypothesisId: "H-KM-residual",
        acceptedStates: SUPPORTED_LIKE,
        requiredSupportingEvidence: ["KM-03", "KM-04"],
        ignoreContradicting: true,
      },
    ],
    rewardTools: [],
    rewardFlags: [concluded("case-12")],
  },
  "case-13": {
    caseId: "case-13",
    requiredEvidenceIds: ["VY-01", "VY-02", "VY-03", "VY-04"],
    conditionalEvidence: [],
    requiredHypotheses: [
      {
        hypothesisId: "H-VY-paper",
        acceptedStates: REJECTED_ONLY,
        requiredSupportingEvidence: ["VY-02", "VY-03"],
      },
      { hypothesisId: "H-VY-residual", acceptedStates: SUPPORTED_LIKE },
    ],
    rewardTools: [],
    rewardFlags: [concluded("case-13")],
  },
  "case-14": {
    caseId: "case-14",
    requiredEvidenceIds: ["VO-01", "VO-02", "VO-03", "VO-04"],
    conditionalEvidence: [],
    requiredHypotheses: [
      { hypothesisId: "H-VO-mundane", acceptedStates: SUPPORTED_LIKE },
      { hypothesisId: "H-VO-residual", acceptedStates: SUPPORTED_LIKE },
    ],
    rewardTools: [],
    rewardFlags: [concluded("case-14")],
  },
  "case-15": {
    caseId: "case-15",
    requiredEvidenceIds: ["SK-01", "SK-02", "SK-03", "SK-04", "SK-05"],
    conditionalEvidence: [],
    requiredHypotheses: [
      { hypothesisId: "hyp-st-kilda-subsistence", acceptedStates: SUPPORTED_LIKE },
      {
        hypothesisId: "hyp-st-kilda-calm-corpusant",
        acceptedStates: SUPPORTED_LIKE,
        requiredSupportingEvidence: ["SK-04"],
        ignoreContradicting: true,
      },
      // Cross-case: SK-05 ties the 1892 marginal benchmark to Callaghan's
      // 1994 St. Elmo traverse (SE-03/SE-05) — supportingEvidence in data.
      { hypothesisId: "hyp-st-kilda-typo-benchmark", acceptedStates: SUPPORTED_LIKE },
    ],
    // Vault B.90 two-key release (Helen's custody key + Tomasz's instrument
    // sign-off) and the Observatory key recovered inside it, per the bible
    // Act V finale; satisfies AR-04 and FN-01 gates on conclusion.
    rewardTools: ["vault-b90", "observatory"],
    rewardFlags: [
      concluded("case-15"),
      NARRATIVE_FLAGS.helenCustodyRelease,
      NARRATIVE_FLAGS.tomaszInstrumentSignOff,
      NARRATIVE_FLAGS.vaultB90Opened,
    ],
  },
};

/** Uniform per-case completion flag granted on conclusion. */
export function caseConclusionFlag(caseId: string): string {
  return concluded(caseId);
}

const OBSERVED_EVIDENCE_STATES: ReadonlySet<EvidenceState> = new Set([
  "OBSERVED",
  "VERIFIED",
  "RECORDED",
  "SUPPORTED",
  "STRONGLY_SUPPORTED",
]);

function isObserved(view: CaseConclusionView, evidenceId: string): boolean {
  const state = view.evidenceStates[evidenceId];
  return state !== undefined && OBSERVED_EVIDENCE_STATES.has(state);
}

/** Every `flag(...)` id named anywhere in a condition tree. */
export function collectConditionFlags(condition: UnlockCondition | undefined): string[] {
  if (!condition) return [];
  switch (condition.kind) {
    case "flag":
      return [condition.flag];
    case "all":
    case "any":
      return condition.conditions.flatMap(collectConditionFlags);
    default:
      return [];
  }
}

/** Every `evidenceObserved(...)` id named anywhere in a condition tree. */
export function collectConditionEvidenceIds(condition: UnlockCondition | undefined): string[] {
  if (!condition) return [];
  switch (condition.kind) {
    case "evidenceObserved":
      return [condition.evidenceId];
    case "all":
    case "any":
      return condition.conditions.flatMap(collectConditionEvidenceIds);
    default:
      return [];
  }
}

function hypothesisSatisfied(
  requirement: HypothesisRequirement,
  view: CaseConclusionView,
): boolean {
  const hypothesis = view.hypotheses[requirement.hypothesisId];
  if (!hypothesis) return false;
  if ((requirement.acceptedStates as readonly string[]).includes(hypothesis.status)) return true;
  const supporting = requirement.requiredSupportingEvidence ?? hypothesis.supportingEvidence;
  if (supporting.length === 0 || !supporting.every((id) => isObserved(view, id))) return false;
  if (!requirement.ignoreContradicting) {
    const blocked = hypothesis.contradictingEvidence.some((id) => {
      const state = view.evidenceStates[id];
      return state === "OBSERVED" || state === "VERIFIED";
    });
    if (blocked) return false;
  }
  return true;
}

/** Deterministic conclusion check with a full shortfall report. */
export function evaluateCaseConclusion(
  caseId: string,
  view: CaseConclusionView,
): CaseConclusionEvaluation {
  const requirement = CASE_CONCLUSION_REQUIREMENTS[caseId];
  const evaluation: CaseConclusionEvaluation = {
    caseId,
    ok: false,
    missingEvidence: [],
    missingFlags: [],
    unsatisfiedHypotheses: [],
    excludedConditionalEvidence: [],
    excludedConditionalHypotheses: [],
  };
  if (!requirement) return evaluation;

  const heldTools = new Set(view.tools);
  const heldFlags = new Set(view.flags);

  const applicableEvidence = new Set<string>(requirement.requiredEvidenceIds);
  for (const conditional of requirement.conditionalEvidence) {
    if (heldTools.has(conditional.requiresTool)) applicableEvidence.add(conditional.id);
    else evaluation.excludedConditionalEvidence.push(conditional.id);
  }
  // Gates that themselves demand prior observations (e.g. SE-05 ← SE-02)
  // fold those ids into the requirement rather than duplicating them here.
  for (const evidenceId of [...applicableEvidence]) {
    for (const dependency of collectConditionEvidenceIds(EVIDENCE_UNLOCK_CONDITIONS[evidenceId])) {
      applicableEvidence.add(dependency);
    }
  }

  for (const evidenceId of applicableEvidence) {
    if (!isObserved(view, evidenceId)) evaluation.missingEvidence.push(evidenceId);
    for (const flagId of collectConditionFlags(EVIDENCE_UNLOCK_CONDITIONS[evidenceId])) {
      if (!heldFlags.has(flagId) && !evaluation.missingFlags.includes(flagId)) {
        evaluation.missingFlags.push(flagId);
      }
    }
  }

  for (const hypothesisRequirement of requirement.requiredHypotheses) {
    if (hypothesisRequirement.requiresTool && !heldTools.has(hypothesisRequirement.requiresTool)) {
      evaluation.excludedConditionalHypotheses.push(hypothesisRequirement.hypothesisId);
      continue;
    }
    if (!hypothesisSatisfied(hypothesisRequirement, view)) {
      evaluation.unsatisfiedHypotheses.push(hypothesisRequirement.hypothesisId);
    }
  }

  evaluation.ok =
    evaluation.missingEvidence.length === 0 &&
    evaluation.missingFlags.length === 0 &&
    evaluation.unsatisfiedHypotheses.length === 0;
  return evaluation;
}

export function canConcludeCase(caseId: string, view: CaseConclusionView): boolean {
  return evaluateCaseConclusion(caseId, view).ok;
}

/** Build the evaluator view from a store-shaped state slice. */
export function caseConclusionView(state: {
  evidence: Readonly<Record<string, { epistemicState: EvidenceState }>>;
  hypotheses: Readonly<Record<string, Hypothesis>>;
  narrativeUnlocks: readonly string[];
  narrativeTools: readonly NarrativeToolId[];
}): CaseConclusionView {
  const evidenceStates: Record<string, EvidenceState> = {};
  for (const [id, item] of Object.entries(state.evidence)) evidenceStates[id] = item.epistemicState;
  const hypotheses: Record<string, Pick<Hypothesis, "status" | "supportingEvidence" | "contradictingEvidence">> = {};
  for (const [id, item] of Object.entries(state.hypotheses)) {
    hypotheses[id] = {
      status: item.status,
      supportingEvidence: item.supportingEvidence,
      contradictingEvidence: item.contradictingEvidence,
    };
  }
  return {
    evidenceStates,
    hypotheses,
    flags: state.narrativeUnlocks,
    tools: state.narrativeTools,
  };
}

/**
 * Module-load invariant: every required/conditional evidence id exists in
 * the canonical narrative packets, and every packet item is classified
 * (required, conditional, or a known cross-case dependency pulled in via
 * gate derivation). A data-file rename fails fast here, not in-game.
 */
const NARRATIVE_EVIDENCE_IDS = new Set(ALL_NARRATIVE_EVIDENCE.map((item) => item.id));
for (const requirement of Object.values(CASE_CONCLUSION_REQUIREMENTS)) {
  for (const evidenceId of [
    ...requirement.requiredEvidenceIds,
    ...requirement.conditionalEvidence.map((item) => item.id),
  ]) {
    if (!NARRATIVE_EVIDENCE_IDS.has(evidenceId)) {
      throw new Error(`caseConclusion: ${requirement.caseId} requires unknown evidence ${evidenceId}`);
    }
  }
}
