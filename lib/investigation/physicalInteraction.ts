"use client";

/**
 * Physical-interaction evidence bridge (Phase 6).
 *
 * `recordPhysicalInteraction` is the existing event writer used by St Elmo
 * shells/modals and the Archive-adjacent flows: it appends a
 * `PHYSICAL_INTERACTION` event to the persisted investigation store and
 * broadcasts `vp:investigation-event`. It is unchanged.
 *
 * `recordEvidenceDiscovery` is the one place where *examination* becomes
 * *knowledge*: the player's completion of a specialized examination marks
 * the evidence OBSERVED exactly once (persisted via the store's
 * `partialize`), appends one `EVIDENCE_OBSERVED` event, and — for
 * investigator-authored observations — one `Observation` record. World
 * evidence existence (`Evidence` definition in the case data, `sourceRef`
 * on the interaction target) stays separate from this player-knowledge
 * state (`epistemicState` in the store).
 *
 * Duplicate discovery is prevented by the store itself: if the evidence is
 * already OBSERVED/VERIFIED/RECORDED or an `EVIDENCE_OBSERVED` event for
 * the id already exists, nothing is written and `null` is returned. The
 * modal button is therefore safe to click again, and re-examination after
 * a reload is read-only.
 */

import type { EvidenceState, InvestigationEvent, Observation } from "@/types/investigation";
import { useGameStore } from "@/stores/gameStore";

export function recordPhysicalInteraction(
  targetId: string,
  caseId: string | null = null,
) {
  const store = useGameStore.getState();
  const resolvedCaseId = caseId ?? store.session.currentCaseId ?? "archive";
  const event: InvestigationEvent = {
    id: crypto.randomUUID(),
    type: "PHYSICAL_INTERACTION",
    caseId: resolvedCaseId,
    targetId,
    createdAt: new Date().toISOString(),
  };
  store.recordEvent(event);
  window.dispatchEvent(
    new CustomEvent("vp:investigation-event", { detail: event }),
  );
  return event;
}

/** States in which the investigator already knows the evidence. */
const KNOWN_EVIDENCE_STATES: ReadonlySet<EvidenceState> = new Set([
  "OBSERVED",
  "VERIFIED",
  "RECORDED",
  "SUPPORTED",
  "STRONGLY_SUPPORTED",
]);

export interface EvidenceDiscovery {
  evidenceId: string;
  interaction: InvestigationEvent;
  observation?: Observation;
}

export interface RecordEvidenceDiscoveryOptions {
  caseId: string;
  /** Physical target that was examined (world-side identity). */
  targetId: string;
  /** Optional evidence state written on discovery; defaults to OBSERVED. */
  state?: EvidenceState;
  /** Investigator-authored observation text; omitted for source evidence. */
  observationText?: string;
}

/**
 * Marks `evidenceId` as discovered through examination, exactly once.
 * Returns the discovery (with its freshly written events) on first
 * discovery, or `null` when the evidence was already known — in which case
 * nothing is appended to the persisted store.
 *
 * An optional physical-interaction record is *not* written here: the
 * examination interface is responsible for `recordPhysicalInteraction`
 * (St Elmo) or relies on the dispatch record (Bodie/Falkenruh). This
 * helper owns only the discovery transition.
 */
export function recordEvidenceDiscovery(
  evidenceId: string,
  options: RecordEvidenceDiscoveryOptions,
): EvidenceDiscovery | null {
  const store = useGameStore.getState();
  const evidence = store.evidence[evidenceId];
  if (!evidence) return null;
  if (KNOWN_EVIDENCE_STATES.has(evidence.epistemicState)) return null;
  const alreadyObserved = store.events.some(
    (event) => event.type === "EVIDENCE_OBSERVED" && event.targetId === evidenceId,
  );
  if (alreadyObserved) return null;

  store.setEvidenceState(evidenceId, options.state ?? "OBSERVED");
  const event: InvestigationEvent = {
    id: crypto.randomUUID(),
    type: "EVIDENCE_OBSERVED",
    caseId: options.caseId,
    targetId: evidenceId,
    payload: { sourceTargetId: options.targetId },
    createdAt: new Date().toISOString(),
  };
  store.recordEvent(event);

  let observation: Observation | undefined;
  if (options.observationText) {
    observation = {
      id: crypto.randomUUID(),
      caseId: options.caseId,
      evidenceId,
      text: options.observationText,
      sourceInteractionId: options.targetId,
      createdAt: new Date().toISOString(),
    };
    store.addObservation(observation);
  }

  window.dispatchEvent(
    new CustomEvent("vp:investigation-event", { detail: event }),
  );
  return { evidenceId, interaction: event, observation };
}

/** True when the player already knows this evidence (discovery complete). */
export function isEvidenceDiscovered(evidenceId: string): boolean {
  const evidence = useGameStore.getState().evidence[evidenceId];
  return Boolean(evidence && KNOWN_EVIDENCE_STATES.has(evidence.epistemicState));
}
