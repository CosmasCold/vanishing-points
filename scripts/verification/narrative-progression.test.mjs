import './resolve-ts.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

// Slice 1 progression engine: real per-case conclusion criteria
// (data/caseConclusion.ts), completion rewards in completeCase(), Act V
// ending gating, and canonical fresh-game seeding. The persisted store
// expects browser globals, same harness as gameplay-foundation.test.mjs.
const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: (key) => storage.delete(key),
};
// zustand/persist's default storage reads window.localStorage.
globalThis.window = globalThis.window ?? globalThis;

const {
  useGameStore, canConcludeInvestigation, narrativeSnapshot, reconcileInvestigationSave,
} = await import('../../stores/gameStore.ts');
const {
  CASE_CONCLUSION_REQUIREMENTS, evaluateCaseConclusion, caseConclusionView, caseConclusionFlag,
} = await import('../../data/caseConclusion.ts');
const { ALL_NARRATIVE_EVIDENCE, isEvidenceUnlockedById } = await import('../../data/evidenceRegistry.ts');
const { archiveRecordById, isArchiveRecordUnlocked, visibleRecordSections } = await import('../../data/archiveRecords.ts');
const { narrativeToolDefinition } = await import('../../data/narrativeTypes.ts');

const freshEvidence = () => JSON.parse(JSON.stringify(useGameStore.getState().evidence));
const freshHypotheses = () => JSON.parse(JSON.stringify(useGameStore.getState().hypotheses));
const PRISTINE_EVIDENCE = freshEvidence();
const PRISTINE_HYPOTHESES = freshHypotheses();

function resetStore() {
  useGameStore.setState({
    evidence: JSON.parse(JSON.stringify(PRISTINE_EVIDENCE)),
    hypotheses: JSON.parse(JSON.stringify(PRISTINE_HYPOTHESES)),
    observations: [],
    relationships: [],
    events: [],
    caseProgress: {},
    narrativeUnlocks: [],
    narrativeTools: [],
    wallMapEdges: {},
    endingSelection: null,
    session: { phase: 'boot', currentAct: 1, currentCaseId: null, currentSceneId: null },
  });
}

/**
 * Drive a case to its conclusion boundary the way Slice 2 interactables
 * will: set the narrative flags its evidence gates name, observe the
 * required evidence, and let the store's deduction hook (plus the
 * criteria evaluator's evidence fallback) verify the hypotheses.
 * Tool-gated backtrack items are left untouched unless the tool is held.
 */
function satisfyCase(caseId) {
  const store = useGameStore.getState();
  for (let iteration = 0; iteration < 20; iteration++) {
    const detailed = evaluateCaseConclusion(caseId, caseConclusionView(useGameStore.getState()));
    if (detailed.ok) return detailed;
    for (const flagId of detailed.missingFlags) store.unlockNarrativeFlag(flagId);
    for (const evidenceId of detailed.missingEvidence) store.setEvidenceState(evidenceId, 'OBSERVED');
    const excluded = new Set(detailed.excludedConditionalEvidence);
    for (const hypothesisId of detailed.unsatisfiedHypotheses) {
      const hypothesis = useGameStore.getState().hypotheses[hypothesisId];
      for (const evidenceId of hypothesis?.supportingEvidence ?? []) {
        if (!excluded.has(evidenceId)) store.setEvidenceState(evidenceId, 'OBSERVED');
      }
    }
  }
  throw new Error(`satisfyCase(${caseId}) did not converge`);
}

test('fresh game seeds canonical Game Bible packets, not the Vance-era overlap', () => {
  resetStore();
  const state = useGameStore.getState();
  assert.equal(state.evidence['E-01'], undefined);
  assert.equal(state.hypotheses['hyp-physical-record-drift'], undefined);
  assert.equal(state.evidence['SE-01']?.epistemicState, 'UNKNOWN');
  assert.ok(state.evidence['SE-06']);
  assert.ok(state.hypotheses['hyp-st-elmo-unclosed-bearing']);
  assert.equal(canConcludeInvestigation('case-01', state), false);
  const snapshot = narrativeSnapshot(state);
  assert.deepEqual(snapshot.completedCases, []);
  assert.deepEqual(snapshot.tools, []);
  assert.equal(snapshot.endingSelection, null);
});

test('Case 01 concludes on SE-01..SE-05 without the SE-06 waders backtrack, and grants the Floor 2 lightbox', () => {
  resetStore();
  const store = useGameStore.getState();
  const detailed = satisfyCase('case-01');
  assert.equal(detailed.ok, true);
  assert.ok(detailed.excludedConditionalEvidence.includes('SE-06'));
  assert.equal(useGameStore.getState().evidence['SE-06'].epistemicState, 'UNKNOWN');
  assert.equal(canConcludeInvestigation('case-01', useGameStore.getState()), true);

  store.completeCase('case-01');
  const state = useGameStore.getState();
  const snapshot = narrativeSnapshot(state);
  assert.ok(snapshot.completedCases.includes('case-01'));
  assert.ok(snapshot.tools.includes('floor2-lightbox'));
  assert.ok(snapshot.flags.includes('case01.concluded'));
  // Archive gates that key off the conclusion itself unlock automatically:
  // PR-02's record gate is the CRT-access flag, but its Post-Case-01 live
  // comparison section is gated on caseCompleted(case-01).
  assert.equal(isArchiveRecordUnlocked(archiveRecordById('PR-02'), snapshot), false);
  store.unlockNarrativeFlag('prologue.carrel-crt-accessed');
  const withCrt = narrativeSnapshot(useGameStore.getState());
  assert.equal(isArchiveRecordUnlocked(archiveRecordById('PR-02'), withCrt), true);
  const headings = visibleRecordSections(archiveRecordById('PR-02'), withCrt).map((s) => s.heading);
  assert.ok(headings.includes('Post-Case-01 live comparison'));
  // FK-04's own gate is its collection flag; the Floor 2 lightbox reward
  // opens its backtrack deepening on the next Falkenruh visit (Slice 2).
  assert.equal(isEvidenceUnlockedById('FK-04', withCrt), false);
  store.unlockNarrativeFlag('case02.glass-plate-collected');
  assert.equal(isEvidenceUnlockedById('FK-04', narrativeSnapshot(useGameStore.getState())), true);
  // Conclusion is stamped exactly once.
  store.completeCase('case-01');
  assert.equal(useGameStore.getState().events.filter((e) => e.type === 'CASE_CONCLUDED').length, 1);
});

test('SE-06 unlocks only after Case 03 grants waders and the log-tube flag is set', () => {
  resetStore();
  const store = useGameStore.getState();
  satisfyCase('case-01');
  store.completeCase('case-01');
  assert.equal(isEvidenceUnlockedById('SE-06', narrativeSnapshot(useGameStore.getState())), false);

  satisfyCase('case-03');
  store.completeCase('case-03');
  const afterBorovsko = narrativeSnapshot(useGameStore.getState());
  assert.ok(afterBorovsko.tools.includes('waders'));
  assert.ok(afterBorovsko.completedCases.includes('case-03'));
  assert.equal(isEvidenceUnlockedById('SE-06', afterBorovsko), false); // log-tube flag still missing

  store.unlockNarrativeFlag('case01.log-tube-recovered');
  assert.equal(isEvidenceUnlockedById('SE-06', narrativeSnapshot(useGameStore.getState())), true);
});

test('Case 04 concludes with the Kipshize hypothesis rejected and the sightline left conditional', () => {
  resetStore();
  const detailed = satisfyCase('case-04');
  assert.equal(detailed.ok, true);
  assert.ok(detailed.excludedConditionalEvidence.includes('AN-04'));
  assert.equal(useGameStore.getState().hypotheses['H-AN-kipshize'].status, 'REJECTED');
  useGameStore.getState().completeCase('case-04');
  const snapshot = narrativeSnapshot(useGameStore.getState());
  assert.ok(snapshot.completedCases.includes('case-04'));
  assert.ok(snapshot.tools.includes('laser-prism'));
});

test('Act V ending is gated on Case 15, stamps permanently, and persists', () => {
  resetStore();
  const store = useGameStore.getState();
  store.selectEnding('open');
  assert.equal(useGameStore.getState().endingSelection, null);

  satisfyCase('case-15');
  store.completeCase('case-15');
  const concluded = narrativeSnapshot(useGameStore.getState());
  assert.ok(concluded.completedCases.includes('case-15'));
  assert.ok(concluded.tools.includes('vault-b90'));
  assert.ok(concluded.tools.includes('observatory'));
  assert.ok(concluded.flags.includes('archive.helen-custody-release'));
  assert.ok(concluded.flags.includes('archive.tomasz-instrument-signoff'));
  // AR-04 (Vault B.90 ledger) and FN-01 (Final Comparative Traverse) open
  // on the two-key release; FN-03 still waits for the traverse + stamp.
  assert.equal(isArchiveRecordUnlocked(archiveRecordById('AR-04'), concluded), true);
  assert.equal(isArchiveRecordUnlocked(archiveRecordById('FN-01'), concluded), true);
  assert.equal(isArchiveRecordUnlocked(archiveRecordById('FN-03'), concluded), false);

  store.selectEnding('distributed');
  const stamped = narrativeSnapshot(useGameStore.getState());
  assert.equal(stamped.endingSelection, 'distributed');
  store.unlockNarrativeFlag('archive.final-traverse-run');
  assert.equal(isArchiveRecordUnlocked(archiveRecordById('FN-03'), narrativeSnapshot(useGameStore.getState())), true);
  // The Register stamp is permanent: first selection wins.
  store.selectEnding('open');
  assert.equal(useGameStore.getState().endingSelection, 'distributed');
  // Persisted through the real persist middleware into shimmed storage.
  const persisted = storage.get('vanishing-points-investigation');
  assert.ok(persisted?.includes('distributed'));
});

test('legacy saves reconcile without crashing and keep Vance-era state', () => {
  resetStore();
  const current = useGameStore.getState();
  const saved = {
    evidence: {
      'E-01': { id: 'E-01', caseId: 'case-01', claim: 'legacy', epistemicState: 'VERIFIED' },
      'E-201': { id: 'E-201', caseId: 'case-02', claim: 'legacy', epistemicState: 'OBSERVED' },
    },
    hypotheses: { 'hyp-physical-record-drift': { id: 'hyp-physical-record-drift', status: 'SUPPORTED' } },
    narrativeTools: ['waders'],
    narrativeUnlocks: ['case01.concluded'],
    endingSelection: null,
  };
  const merged = reconcileInvestigationSave(saved, current);
  assert.equal(merged.evidence['E-01'].epistemicState, 'VERIFIED');
  assert.equal(merged.evidence['E-201'].epistemicState, 'OBSERVED');
  assert.equal(merged.hypotheses['hyp-physical-record-drift'].status, 'SUPPORTED');
  const snapshot = narrativeSnapshot(merged);
  assert.equal(snapshot.evidenceStates['E-01'], 'VERIFIED');
  assert.ok(snapshot.tools.includes('waders'));
});

test('conclusion criteria cover all fifteen cases against the canonical packets', () => {
  const narrativeIds = new Set(ALL_NARRATIVE_EVIDENCE.map((item) => item.id));
  const caseIds = Object.keys(CASE_CONCLUSION_REQUIREMENTS);
  assert.equal(caseIds.length, 15);
  for (const caseId of caseIds) {
    const requirement = CASE_CONCLUSION_REQUIREMENTS[caseId];
    assert.equal(requirement.caseId, caseId);
    for (const evidenceId of [...requirement.requiredEvidenceIds, ...requirement.conditionalEvidence.map((c) => c.id)]) {
      assert.ok(narrativeIds.has(evidenceId), `${caseId} references unknown evidence ${evidenceId}`);
    }
    for (const toolId of requirement.rewardTools) {
      assert.ok(narrativeToolDefinition(toolId), `${caseId} rewards unknown tool ${toolId}`);
    }
    assert.ok(requirement.rewardFlags.includes(caseConclusionFlag(caseId)));
    // Fresh state can never conclude any case.
    resetStore();
    assert.equal(canConcludeInvestigation(caseId, useGameStore.getState()), false);
  }
});
