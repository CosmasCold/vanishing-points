import './resolve-ts.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

// Slice 3 vertical slice: Case 01 (St. Elmo) wired to the canonical
// Game Bible packet SE-01..SE-06 (data/case01Evidence.ts). The helpers
// below mirror StElmoInspectionModal exactly: gate flag first
// (recordEvidenceDiscovery does not evaluate unlock gates), then the
// OBSERVED write. Completing SE-01..SE-05 + traverse-run must flip
// canConcludeInvestigation('case-01'), and completeCase must grant the
// floor2-lightbox reward + case01.concluded flag, opening PR-02's
// Post-Case-01 section. SE-06 stays locked until waders + Case 03.
const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: (key) => storage.delete(key),
};
globalThis.window = globalThis.window ?? globalThis;
// Node's globalThis has no EventTarget instance methods; physicalInteraction
// broadcasts via window.dispatchEvent, so bind a real EventTarget's methods.
const eventShim = new EventTarget();
globalThis.dispatchEvent = eventShim.dispatchEvent.bind(eventShim);
globalThis.addEventListener = globalThis.addEventListener ?? eventShim.addEventListener.bind(eventShim);
globalThis.removeEventListener = globalThis.removeEventListener ?? eventShim.removeEventListener.bind(eventShim);

const {
  useGameStore, canConcludeInvestigation, narrativeSnapshot,
} = await import('../../stores/gameStore.ts');
const { recordEvidenceDiscovery, recordPhysicalInteraction } = await import('../../lib/investigation/physicalInteraction.ts');
const { isEvidenceUnlockedById } = await import('../../data/evidenceRegistry.ts');
const { archiveRecordById, visibleRecordSections } = await import('../../data/archiveRecords.ts');
const { caseConclusionFlag } = await import('../../data/caseConclusion.ts');

const PRISTINE_EVIDENCE = JSON.parse(JSON.stringify(useGameStore.getState().evidence));
const PRISTINE_HYPOTHESES = JSON.parse(JSON.stringify(useGameStore.getState().hypotheses));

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

/** Mirror of StElmoInspectionModal.examine(): flag first, then discovery. */
function examine(targetId, evidenceId, flag) {
  useGameStore.getState().unlockNarrativeFlag(flag);
  recordPhysicalInteraction(targetId, 'case-01');
  recordEvidenceDiscovery(evidenceId, { caseId: 'case-01', targetId });
}

const snapshot = () => narrativeSnapshot(useGameStore.getState());
const pr02Headings = () => visibleRecordSections(archiveRecordById('PR-02'), snapshot()).map((s) => s.heading);

test('Case 01 loop: SE-01..SE-05 + traverse-run concludes the case, grants floor2-lightbox, opens PR-02 post-case section', () => {
  resetStore();
  assert.equal(canConcludeInvestigation('case-01', useGameStore.getState()), false);

  examine('keeper-log', 'SE-01', 'case01.keeper-log-inspected');
  examine('cellar-breaker', 'SE-02', 'case01.cellar-breaker-inspected');

  // SE-05's gate (traverse-run flag + SE-02) is unsatisfied until the
  // pin's traverse action writes the flag — this is why the modal
  // sequences pin → traverse → receiver instead of discovering blind.
  assert.equal(isEvidenceUnlockedById('SE-05', snapshot()), false);
  assert.equal(canConcludeInvestigation('case-01', useGameStore.getState()), false);

  examine('callaghan-pin', 'SE-03', 'case01.callaghan-pin-inspected');
  examine('weather-ledger', 'SE-04', 'case01.weather-ledger-inspected');

  // Traverse action at the pin (second stage of the pin modal).
  useGameStore.getState().unlockNarrativeFlag('case01.traverse-run');
  recordPhysicalInteraction('callaghan-pin', 'case-01');
  assert.equal(isEvidenceUnlockedById('SE-05', snapshot()), true);
  assert.equal(canConcludeInvestigation('case-01', useGameStore.getState()), false, 'SE-05 itself still missing');

  // Receiver read: gate already satisfied, modal files the discovery.
  recordPhysicalInteraction('lantern-receiver', 'case-01');
  recordEvidenceDiscovery('SE-05', { caseId: 'case-01', targetId: 'lantern-receiver' });

  const state = useGameStore.getState();
  for (const id of ['SE-01', 'SE-02', 'SE-03', 'SE-04', 'SE-05']) {
    assert.equal(state.evidence[id]?.epistemicState, 'OBSERVED', `${id} OBSERVED`);
  }
  // Deduction hook + evaluator evidence fallback verify both hypotheses.
  assert.equal(canConcludeInvestigation('case-01', state), true);
  assert.equal(pr02Headings().includes('Post-Case-01 live comparison'), false, 'section hidden before conclusion');

  state.completeCase('case-01');
  const after = useGameStore.getState();
  assert.equal(after.caseProgress['case-01']?.lifecycle, 'ARCHIVE');
  assert.ok(after.narrativeTools.includes('floor2-lightbox'), 'lightbox reward granted');
  assert.ok(after.narrativeUnlocks.includes(caseConclusionFlag('case-01')), 'case01.concluded flag stamped');
  assert.ok(pr02Headings().includes('Post-Case-01 live comparison'), 'PR-02 section opens after Case 01');
});

test('SE-06 backtrack: locked without waders + Case 03 + recovery flag; unlocks and discovers on the deep-sump path', () => {
  resetStore();
  assert.equal(isEvidenceUnlockedById('SE-06', snapshot()), false);

  // Waders alone are not enough (Case 03 + recovery flag still missing).
  useGameStore.getState().grantNarrativeTool('waders');
  assert.equal(isEvidenceUnlockedById('SE-06', snapshot()), false);

  // Conclude Case 03 (lifecycle ARCHIVE) and recover the tube.
  useGameStore.setState({
    caseProgress: { 'case-03': { caseId: 'case-03', lifecycle: 'ARCHIVE', locationSelected: true, locationConfirmed: true } },
  });
  assert.equal(isEvidenceUnlockedById('SE-06', snapshot()), false, 'recovery flag still missing');

  examine('sealed-log-tube', 'SE-06', 'case01.log-tube-recovered');
  const state = useGameStore.getState();
  assert.equal(state.evidence['SE-06']?.epistemicState, 'OBSERVED');
  assert.equal(isEvidenceUnlockedById('SE-06', snapshot()), true);
});

test('discovery is idempotent: re-examining a landmark writes no duplicate OBSERVED event', () => {
  resetStore();
  examine('keeper-log', 'SE-01', 'case01.keeper-log-inspected');
  examine('keeper-log', 'SE-01', 'case01.keeper-log-inspected');
  // EVIDENCE_OBSERVED events key the evidence id on targetId
  // (payload.sourceTargetId carries the world target).
  const observed = useGameStore.getState().events.filter(
    (e) => e.type === 'EVIDENCE_OBSERVED' && e.targetId === 'SE-01',
  );
  assert.equal(observed.length, 1);
});
