import './resolve-ts.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

// Slice 2: Archive interactables write the NARRATIVE_FLAGS beats that gate
// the PR/AR/FN records (data/archiveRecords.ts). These tests replay the
// exact flag writes the wired interactables perform — Basement B switchboard
// E-01 and Cage B.22, Carrel 7-B CRT, A.R.I.S. query, Schopenhauer portrait,
// reception radio, Floor 1 director desk + Kemp memo, Floor 4 ascension and
// telescope traverse, Expedition Register custody stamp — through the real
// store, then evaluate the record gates. Persist harness mirrors
// narrative-progression.test.mjs.
const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: (key) => storage.delete(key),
};
globalThis.window = globalThis.window ?? globalThis;

const { useGameStore, narrativeSnapshot } = await import('../../stores/gameStore.ts');
const { NARRATIVE_FLAGS: F } = await import('../../data/narrativeTypes.ts');
const { archiveRecordById, isArchiveRecordUnlocked, visibleRecordSections } = await import('../../data/archiveRecords.ts');

const PRISTINE = JSON.parse(JSON.stringify(useGameStore.getState().evidence));

function resetStore() {
  useGameStore.setState({
    evidence: JSON.parse(JSON.stringify(PRISTINE)),
    hypotheses: JSON.parse(JSON.stringify(useGameStore.getState().hypotheses)),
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

const unlocked = (id) => isArchiveRecordUnlocked(archiveRecordById(id), narrativeSnapshot(useGameStore.getState()));
const sectionsOf = (id) => visibleRecordSections(archiveRecordById(id), narrativeSnapshot(useGameStore.getState()));
const flag = (f) => useGameStore.getState().unlockNarrativeFlag(f);
const concludeCase = (caseId) =>
  useGameStore.setState((s) => ({
    caseProgress: { ...s.caseProgress, [caseId]: { caseId, lifecycle: 'ARCHIVE', locationSelected: true } },
  }));
const grantTool = (tool) =>
  useGameStore.setState((s) => ({ narrativeTools: [...new Set([...s.narrativeTools, tool])] }));

test('PR-01 needs both the E-01 switchboard and the reception radio beats', () => {
  resetStore();
  assert.equal(unlocked('PR-01'), false);
  flag(F.switchboardE01Engaged);
  assert.equal(unlocked('PR-01'), false, 'switchboard alone is not enough');
  flag(F.receptionRadioApproached);
  assert.equal(unlocked('PR-01'), true);
});

test('PR-02/PR-04 open from the Carrel CRT; PR-02 case section waits for Case 01', () => {
  resetStore();
  assert.equal(unlocked('PR-02'), false);
  assert.equal(unlocked('PR-04'), false);
  flag(F.carrelCrtAccessed);
  assert.equal(unlocked('PR-02'), true);
  assert.equal(unlocked('PR-04'), true);
  // The post-Case-01 section stays sealed until the case concludes.
  const sections = sectionsOf('PR-02');
  assert.equal(sections.some((s) => s.unlockCondition?.kind === 'caseCompleted'), false);
  concludeCase('case-01');
  const after = sectionsOf('PR-02');
  assert.equal(after.some((s) => s.unlockCondition?.kind === 'caseCompleted'), true);
});

test('PR-03 opens after an A.R.I.S. query is run', () => {
  resetStore();
  assert.equal(unlocked('PR-03'), false);
  flag(F.arisQueried);
  assert.equal(unlocked('PR-03'), true);
});

test('AR-01 opens from the portrait; Kemp-memo sections wait for the memo', () => {
  resetStore();
  assert.equal(unlocked('AR-01'), false);
  flag(F.schopenhauerInspected);
  assert.equal(unlocked('AR-01'), true);
  const before = sectionsOf('AR-01');
  assert.equal(before.some((s) => s.unlockCondition?.kind === 'flag'), false);
  flag(F.kempMemoRead);
  const after = sectionsOf('AR-01');
  assert.equal(after.some((s) => s.unlockCondition?.kind === 'flag'), true);
});

test('AR-02 accepts the director key OR the earlier desk inspection', () => {
  resetStore();
  concludeCase('case-05');
  assert.equal(unlocked('AR-02'), false, 'case alone is not enough');
  flag(F.directorDeskInspected);
  assert.equal(unlocked('AR-02'), true, 'desk inspection path');
  resetStore();
  concludeCase('case-05');
  grantTool('floor1-director');
  assert.equal(unlocked('AR-02'), true, 'director key path');
});

test('AR-03 opens from the Basement B audit choice before Case 12', () => {
  resetStore();
  assert.equal(unlocked('AR-03'), false);
  flag(F.cageB22Opened);
  flag(F.basementBAuditChosen);
  assert.equal(unlocked('AR-03'), true);
});

test('AR-04 needs Case 15, SK-05, the vault key and both custody releases', () => {
  resetStore();
  concludeCase('case-15');
  useGameStore.getState().setEvidenceState('SK-05', 'OBSERVED');
  grantTool('vault-b90');
  flag(F.helenCustodyRelease);
  assert.equal(unlocked('AR-04'), false, 'Tomasz sign-off still missing');
  flag(F.tomaszInstrumentSignOff);
  assert.equal(unlocked('AR-04'), true);
});

test('FN-01 needs both keys held and the B.90 door actually opened', () => {
  resetStore();
  grantTool('vault-b90');
  grantTool('observatory');
  assert.equal(unlocked('FN-01'), false);
  flag(F.vaultB90Opened);
  assert.equal(unlocked('FN-01'), true);
});

test('FN-02 needs the Observatory ascension plus memo or director key', () => {
  resetStore();
  grantTool('observatory');
  flag(F.kempMemoRead);
  assert.equal(unlocked('FN-02'), false, 'not yet ascended');
  flag(F.observatoryAscended);
  assert.equal(unlocked('FN-02'), true);
});

test('FN-03 needs the telescope traverse and a stamped ending', () => {
  resetStore();
  concludeCase('case-15');
  flag(F.finalTraverseRun);
  assert.equal(unlocked('FN-03'), false, 'no ending stamped yet');
  useGameStore.getState().selectEnding('open');
  assert.equal(useGameStore.getState().endingSelection, 'open');
  assert.equal(unlocked('FN-03'), true);
  // The stamp is permanent: a second selection is refused.
  useGameStore.getState().selectEnding('restricted');
  assert.equal(useGameStore.getState().endingSelection, 'open');
});

test('ending stamp stays refused until Case 15 concludes', () => {
  resetStore();
  useGameStore.getState().selectEnding('open');
  assert.equal(useGameStore.getState().endingSelection, null);
});
