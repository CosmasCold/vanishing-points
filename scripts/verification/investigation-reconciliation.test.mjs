import './resolve-ts.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

const storage = new Map();
globalThis.localStorage = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key) };
const { useGameStore, canConcludeInvestigation, reconcileInvestigationSave } = await import('../../stores/gameStore.ts');

test('opening a completed dossier preserves its lifecycle', () => {
  useGameStore.setState({ caseProgress: { 'case-01': { caseId: 'case-01', lifecycle: 'ARCHIVE', opened: true, locationSelected: true, travelInitiated: true } } });
  useGameStore.getState().openCase('case-01');
  assert.equal(useGameStore.getState().caseProgress['case-01'].lifecycle, 'ARCHIVE');
  assert.equal(canConcludeInvestigation('case-01', useGameStore.getState()), false);
});

test('saved progress reconciles with newly authored definitions and preserves legacy IDs', () => {
  const current = useGameStore.getState();
  const merge = reconcileInvestigationSave;
  const saved = { evidence: { 'E-01': { ...current.evidence['E-01'], claim: 'old definition', epistemicState: 'VERIFIED' },
    legacy: { id: 'legacy', epistemicState: 'OBSERVED' } }, hypotheses: {}, observations: [{ id: 'saved-note' }] };
  const merged = merge(saved, current);
  assert.equal(merged.evidence['E-01'].epistemicState, 'VERIFIED');
  assert.equal(merged.evidence['E-01'].claim, current.evidence['E-01'].claim);
  assert.ok(merged.evidence['E-02']);
  assert.equal(merged.evidence.legacy.epistemicState, 'OBSERVED');
  assert.deepEqual(merge(merged, current).evidence, merged.evidence);
  assert.equal(merged.observations[0].id, 'saved-note');
});
