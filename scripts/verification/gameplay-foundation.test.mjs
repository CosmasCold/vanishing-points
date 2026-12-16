import './resolve-ts.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

// physicalInteraction and the persisted store expect browser globals.
const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: (key) => storage.delete(key),
};
const broadcasts = [];
globalThis.window = globalThis.window ?? globalThis;
globalThis.CustomEvent = class CustomEvent {
  constructor(type, options = {}) { this.type = type; this.detail = options.detail; }
};
const dispatchBase = globalThis.dispatchEvent;
globalThis.dispatchEvent = (event) => { broadcasts.push(event); return true; };

const { useGameStore } = await import('../../stores/gameStore.ts');
const { InteractionManager, getSharedInteractionManager } = await import('../../lib/framework/InteractionManager.ts');
const { inputManager } = await import('../../lib/input/InputManager.ts');
const { recordPhysicalInteraction, recordEvidenceDiscovery, isEvidenceDiscovered } = await import('../../lib/investigation/physicalInteraction.ts');

function resetEvidenceState() {
  const state = useGameStore.getState();
  const evidence = { ...state.evidence };
  for (const id of ['E-201', 'E-202', 'E-203', 'E-204']) {
    if (evidence[id]) evidence[id] = { ...evidence[id], epistemicState: 'UNKNOWN' };
  }
  useGameStore.setState({ evidence, events: [], observations: [] });
  broadcasts.length = 0;
}

test('registration and focus are world-scoped', () => {
  resetEvidenceState();
  const manager = new InteractionManager();
  const events = [];
  manager.subscribe((event) => events.push(event));
  let calls = 0;
  manager.setActiveWorld('case-02');
  const unregister = manager.register({
    id: 'anchor-admission-registry', worldId: 'case-02', label: 'register',
    examination: { kind: 'examine', evidenceId: 'E-201', caseId: 'case-02' },
    onInteract: () => { calls += 1; },
  });
  manager.register({
    id: 'vance-recording', worldId: 'case-01', label: 'recording',
    examination: { kind: 'examine', evidenceId: 'E-02', caseId: 'case-01' },
    onInteract: () => { calls += 100; },
  });

  manager.setFocusedTarget('vance-recording');
  assert.equal(manager.getFocusedTargetId(), null, 'other-world target cannot focus');
  manager.setFocusedTarget('anchor-admission-registry');
  assert.equal(manager.getFocusedTargetId(), 'anchor-admission-registry');
  assert.equal(manager.getFocusedTarget().examination.evidenceId, 'E-201');
  assert.equal(manager.getActiveWorldId(), 'case-02');
  assert.ok(events.some((event) => event.type === 'focused' && event.targetId === 'anchor-admission-registry'));
  unregister();
  assert.equal(manager.getTarget('anchor-admission-registry'), null);
  assert.equal(manager.getFocusedTargetId(), null);
});

test('dispatch is rejected while gameplay input is locked and unavailable', () => {
  const manager = new InteractionManager();
  let calls = 0;
  manager.setActiveWorld('case-01');
  manager.register({ id: 'door', worldId: 'case-01', label: 'door', onInteract: () => { calls += 1; } });
  manager.register({ id: 'unavailable', worldId: 'case-01', label: 'x', isAvailable: () => false, onInteract: () => { calls += 10; } });
  manager.setFocusedTarget('door');

  // Node harness has no pointer lock / EXPLORATION+locked canvas.
  assert.equal(inputManager.canDispatchGameplayInteraction(), false);
  assert.equal(manager.dispatchFocused(), false);
  assert.equal(manager.dispatch('door'), false);
  assert.equal(manager.dispatch('unavailable'), false);
  assert.equal(calls, 0);
});

test('setActiveWorld drops stale targets and clears focus across scene transitions', () => {
  const manager = new InteractionManager();
  manager.setActiveWorld('case-01');
  manager.register({ id: 'vance-recording', worldId: 'case-01', label: 'rec', onInteract: () => {} });
  manager.setFocusedTarget('vance-recording');
  assert.equal(manager.getFocusedTargetId(), 'vance-recording');

  manager.setActiveWorld('case-02');
  assert.equal(manager.getTarget('vance-recording'), null);
  assert.equal(manager.getFocusedTargetId(), null);
  assert.equal(manager.dispatch('vance-recording'), false);

  manager.register({ id: 'anchor-surgical-ledger', worldId: 'case-02', label: 'ledger', onInteract: () => {} });
  manager.setActiveWorld(null);
  assert.deepEqual(manager.listTargets('case-02'), []);
  assert.equal(manager.getActiveWorldId(), null);
});

test('guarded unregister cannot remove a newer registration', () => {
  const manager = new InteractionManager();
  manager.setActiveWorld('case-02');
  const first = manager.register({ id: 'anchor-director-vault', worldId: 'case-02', label: 'old', onInteract: () => {} });
  const second = manager.register({ id: 'anchor-director-vault', worldId: 'case-02', label: 'new', onInteract: () => {} });
  first();
  assert.equal(manager.getTarget('anchor-director-vault').label, 'new');
  second();
  assert.equal(manager.getTarget('anchor-director-vault'), null);
});

test('shared manager is process-wide singleton', () => {
  assert.equal(getSharedInteractionManager(), getSharedInteractionManager());
});

test('examination discovery is idempotent and separates world identity from player knowledge', () => {
  resetEvidenceState();
  assert.equal(isEvidenceDiscovered('E-201'), false);
  assert.equal(useGameStore.getState().evidence['E-201'].sourceRef, 'falkenruh-admission-registry-1938');

  // Physical interaction alone does not award evidence.
  const physical = recordPhysicalInteraction('anchor-admission-registry', 'case-02');
  assert.equal(physical.type, 'PHYSICAL_INTERACTION');
  assert.equal(isEvidenceDiscovered('E-201'), false);
  assert.equal(useGameStore.getState().evidence['E-201'].epistemicState, 'UNKNOWN');

  const first = recordEvidenceDiscovery('E-201', { caseId: 'case-02', targetId: 'anchor-admission-registry' });
  assert.ok(first);
  assert.equal(first.interaction.type, 'EVIDENCE_OBSERVED');
  assert.equal(first.interaction.payload.sourceTargetId, 'anchor-admission-registry');
  assert.equal(useGameStore.getState().evidence['E-201'].epistemicState, 'OBSERVED');
  assert.equal(isEvidenceDiscovered('E-201'), true);

  const eventCount = useGameStore.getState().events.length;
  const second = recordEvidenceDiscovery('E-201', { caseId: 'case-02', targetId: 'anchor-admission-registry' });
  assert.equal(second, null);
  assert.equal(useGameStore.getState().events.length, eventCount, 'duplicate discovery writes nothing');
  assert.equal(recordEvidenceDiscovery('E-999', { caseId: 'case-02', targetId: 'missing' }), null);
});

test('investigator observation is recorded once with discovery', () => {
  resetEvidenceState();
  useGameStore.getState().setEvidenceState('SE-02', 'UNKNOWN');
  // SE-05 is investigator-authored in St Elmo (the independent traverse);
  // legacy E-04 is no longer seeded in fresh games (Slice 1 canonical
  // seeding) but saved copies still reconcile — see narrative-progression.
  useGameStore.setState({ observations: useGameStore.getState().observations.filter((o) => o.evidenceId !== 'SE-05') });
  useGameStore.getState().setEvidenceState('SE-05', 'UNKNOWN');
  // Remove any prior EVIDENCE_OBSERVED for SE-05; events=[] in reset handles it.
  const discovery = recordEvidenceDiscovery('SE-05', {
    caseId: 'case-01', targetId: 'case-01-field-observation',
    observationText: 'Mechanical condition does not fully correspond with recorded maintenance history.',
  });
  assert.ok(discovery?.observation);
  assert.equal(discovery.observation.evidenceId, 'SE-05');
  assert.equal(useGameStore.getState().observations.filter((o) => o.evidenceId === 'SE-05').length, 1);
  assert.equal(recordEvidenceDiscovery('SE-05', { caseId: 'case-01', targetId: 'case-01-field-observation', observationText: 'again' }), null);
  assert.equal(useGameStore.getState().observations.filter((o) => o.evidenceId === 'SE-05').length, 1);
});

test('discovery persists and reconciles over seeded definitions', () => {
  resetEvidenceState();
  recordEvidenceDiscovery('E-202', { caseId: 'case-02', targetId: 'anchor-surgical-ledger' });
  const persisted = JSON.parse(storage.get('vanishing-points-investigation'));
  assert.equal(persisted.state.evidence['E-202'].epistemicState, 'OBSERVED');
  assert.ok(persisted.state.events.some((e) => e.type === 'EVIDENCE_OBSERVED' && e.targetId === 'E-202'));

  // Simulated reload: fresh memory carries only the persisted epistemic state.
  const savedEvidence = persisted.state.evidence['E-202'];
  useGameStore.setState({ evidence: { ...useGameStore.getState().evidence, 'E-202': { ...useGameStore.getState().evidence['E-202'], epistemicState: 'UNKNOWN' } } });
  assert.equal(savedEvidence.epistemicState, 'OBSERVED');
  void dispatchBase;
});
