import './resolve-ts.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

// Slices 4 vertical slice: Cases 02–15 wired from their shells'
// anchors/landmarks to the canonical Game Bible packets
// (data/case02–15Evidence.ts). The driver below mirrors every shell's
// RECORD path exactly: unlock the item's gate flags (derived from its
// own unlockCondition via collectConditionFlags — the same flags the
// shells hardcode), then recordEvidenceDiscovery. For each case the
// unconditional packet must flip canConcludeInvestigation('case-XX')
// and completeCase must grant its declared rewardTools/rewardFlags.
// Conditional backtrack items (BO-03 waders, AN-04 laser-prism) and
// the VO-04 compound gate get dedicated tests.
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

const { useGameStore, canConcludeInvestigation, narrativeSnapshot } =
  await import('../../stores/gameStore.ts');
const { recordEvidenceDiscovery } = await import('../../lib/investigation/physicalInteraction.ts');
const { isEvidenceUnlockedById, EVIDENCE_UNLOCK_CONDITIONS } =
  await import('../../data/evidenceRegistry.ts');
const {
  CASE_CONCLUSION_REQUIREMENTS,
  caseConclusionFlag,
  collectConditionFlags,
} = await import('../../data/caseConclusion.ts');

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

const snapshot = () => narrativeSnapshot(useGameStore.getState());

/** Mirror of every shell's RECORD: gate flags first, then discovery. */
function recordItem(caseId, evidenceId) {
  for (const flag of collectConditionFlags(EVIDENCE_UNLOCK_CONDITIONS[evidenceId])) {
    useGameStore.getState().unlockNarrativeFlag(flag);
  }
  recordEvidenceDiscovery(evidenceId, { caseId, targetId: evidenceId.toLowerCase() });
}

const CASES_02_15 = Array.from({ length: 14 }, (_, i) =>
  `case-${String(i + 2).padStart(2, '0')}`,
);

for (const caseId of CASES_02_15) {
  test(`${caseId}: unconditional packet concludes the case and grants declared rewards`, () => {
    const requirement = CASE_CONCLUSION_REQUIREMENTS[caseId];
    assert.ok(requirement, `${caseId} requirement declared`);
    resetStore();
    assert.equal(canConcludeInvestigation(caseId, useGameStore.getState()), false);

    for (const evidenceId of requirement.requiredEvidenceIds) {
      recordItem(caseId, evidenceId);
      assert.equal(
        useGameStore.getState().evidence[evidenceId]?.epistemicState,
        'OBSERVED',
        `${evidenceId} OBSERVED after its shell RECORD path`,
      );
    }

    if (caseId === 'case-15') {
      // Cross-case prerequisite (data/caseConclusion.ts): the typo-
      // benchmark hypothesis is supported by SK-05 + SE-03 + SE-05, so
      // St. Elmo's pin and receiver must already be observed — the
      // intended player order (Case 01 before St Kilda).
      recordItem('case-01', 'SE-02');
      recordItem('case-01', 'SE-03');
      recordItem('case-01', 'SE-05');
    }

    const state = useGameStore.getState();
    assert.equal(canConcludeInvestigation(caseId, state), true);

    state.completeCase(caseId);
    const after = useGameStore.getState();
    assert.equal(after.caseProgress[caseId]?.lifecycle, 'ARCHIVE');
    for (const tool of requirement.rewardTools) {
      assert.ok(after.narrativeTools.includes(tool), `${caseId} reward tool ${tool} granted`);
    }
    for (const flag of requirement.rewardFlags) {
      assert.ok(after.narrativeUnlocks.includes(flag), `${caseId} reward flag ${flag} granted`);
    }
    assert.ok(
      after.narrativeUnlocks.includes(caseConclusionFlag(caseId)),
      `${caseId} concluded flag stamped`,
    );
  });
}

test('BO-03 backtrack: locked until waders held AND pier2 flag read', () => {
  resetStore();
  assert.equal(isEvidenceUnlockedById('BO-03', snapshot()), false);

  // Flag alone is not enough — the compound gate also needs the tool.
  useGameStore.getState().unlockNarrativeFlag('case03.pier2-rivet-read');
  assert.equal(isEvidenceUnlockedById('BO-03', snapshot()), false);

  useGameStore.getState().grantNarrativeTool('waders');
  assert.equal(isEvidenceUnlockedById('BO-03', snapshot()), true);

  recordEvidenceDiscovery('BO-03', { caseId: 'case-03', targetId: 'bo-pier2' });
  assert.equal(useGameStore.getState().evidence['BO-03']?.epistemicState, 'OBSERVED');
});

test('AN-04 backtrack: locked until laser-prism held AND citadel flag shot', () => {
  resetStore();
  assert.equal(isEvidenceUnlockedById('AN-04', snapshot()), false);

  useGameStore.getState().unlockNarrativeFlag('case04.citadel-sightline-shot');
  assert.equal(isEvidenceUnlockedById('AN-04', snapshot()), false, 'flag alone insufficient');

  useGameStore.getState().grantNarrativeTool('laser-prism');
  assert.equal(isEvidenceUnlockedById('AN-04', snapshot()), true);

  recordEvidenceDiscovery('AN-04', { caseId: 'case-04', targetId: 'ani-citadel' });
  assert.equal(useGameStore.getState().evidence['AN-04']?.epistemicState, 'OBSERVED');
});

test('VO-04 compound gate: needs calibration AND azimuth flags', () => {
  resetStore();
  assert.equal(isEvidenceUnlockedById('VO-04', snapshot()), false);

  useGameStore.getState().unlockNarrativeFlag('case14.azimuth-residual-logged');
  assert.equal(isEvidenceUnlockedById('VO-04', snapshot()), false, 'azimuth alone insufficient');

  useGameStore.getState().unlockNarrativeFlag('case14.array-calibration-complete');
  assert.equal(isEvidenceUnlockedById('VO-04', snapshot()), true);

  recordEvidenceDiscovery('VO-04', { caseId: 'case-14', targetId: 'anchor-transmission-record' });
  assert.equal(useGameStore.getState().evidence['VO-04']?.epistemicState, 'OBSERVED');
});

test('case-15 conclusion stamps the Vault B.90 two-key release', () => {
  resetStore();
  for (const evidenceId of CASE_CONCLUSION_REQUIREMENTS['case-15'].requiredEvidenceIds) {
    recordItem('case-15', evidenceId);
  }
  // SE-03/SE-05 cross-case prerequisites (see loop test above).
  recordItem('case-01', 'SE-02');
  recordItem('case-01', 'SE-03');
  recordItem('case-01', 'SE-05');
  useGameStore.getState().completeCase('case-15');
  const state = useGameStore.getState();
  assert.ok(state.narrativeTools.includes('vault-b90'));
  assert.ok(state.narrativeTools.includes('observatory'));
  // archive.vault-b90-opened (NARRATIVE_FLAGS.vaultB90Opened) plus the
  // Helen/Tomasz two-key signatures, per requirement.rewardFlags.
  for (const flag of CASE_CONCLUSION_REQUIREMENTS['case-15'].rewardFlags) {
    assert.ok(state.narrativeUnlocks.includes(flag), `${flag} stamped`);
  }
});
