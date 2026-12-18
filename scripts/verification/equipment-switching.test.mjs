import './resolve-ts.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

// Browser-ish globals expected by the persisted stores and InputManager.
const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: (key) => storage.delete(key),
};
globalThis.window = globalThis.window ?? globalThis;
if (typeof globalThis.window.dispatchEvent !== 'function') globalThis.window.dispatchEvent = () => {};
if (typeof globalThis.window.addEventListener !== 'function') globalThis.window.addEventListener = () => {};
if (typeof globalThis.window.removeEventListener !== 'function') globalThis.window.removeEventListener = () => {};
globalThis.document = {
  hidden: false,
  pointerLockElement: null,
  querySelector: () => null,
  addEventListener: () => {},
  removeEventListener: () => {},
};

const { inputManager, DEFAULT_BINDINGS } = await import('../../lib/input/InputManager.ts');
const { useGameStore } = await import('../../stores/gameStore.ts');
const { useInventoryStore } = await import('../../stores/inventoryStore.ts');
const { useEquipmentStore } = await import('../../lib/equipment/equipmentStore.ts');
const { useLaserPrismStore } = await import('../../lib/equipment/laserPrismStore.ts');
const { useUvLampStore } = await import('../../lib/equipment/uvLampStore.ts');
const { useTimingCalibratorStore } = await import('../../lib/equipment/timingCalibratorStore.ts');
const { FIELD_EQUIPMENT_IDS, FIELD_EQUIPMENT_REGISTRY } = await import('../../lib/equipment/equipmentRegistry.ts');
const {
  EQUIPMENT_SHORTCUT_IDS,
  activeEquipmentStatus,
  cycleEquipment,
  equipmentSwitchBlockReason,
  isEquipmentCarried,
  ownedEquipmentIds,
  stowActiveEquipment,
  switchToEquipment,
  syncEquipmentWorld,
  toggleActiveEquipment,
  toggleActiveEquipmentMode,
} = await import('../../lib/equipment/equipmentSwitching.ts');
const {
  cancelWheelSession,
  confirmWheelSession,
  moveWheelSelection,
  openWheelSession,
} = await import('../../lib/equipment/equipmentWheel.ts');

const ALL_TOOLS = ['waders', 'laser-prism', 'uv-lamp', 'timing-calibrator'];

function resetEquipment(worldId = 'case-04', tools = ALL_TOOLS) {
  useGameStore.setState({
    narrativeTools: [...tools],
    session: { phase: 'case', currentAct: 1, currentCaseId: worldId, currentSceneId: worldId },
  });
  useInventoryStore.setState({ items: [] });
  syncEquipmentWorld(null);
  syncEquipmentWorld(worldId);
  useEquipmentStore.setState({
    stage: 'stowed',
    placedTransform: null,
    sensorTarget: null,
    deployProgress: 0,
    aimPlacement: null,
    aimWater: null,
    monitorOpen: false,
    monitoring: false,
    recording: false,
    activeToolId: null,
    lastEquippedId: null,
    switchNotice: null,
    recordings: [],
  });
  useLaserPrismStore.getState().reset();
  useLaserPrismStore.setState({ worldId });
  useUvLampStore.getState().reset();
  useUvLampStore.setState({ worldId, mode: 'uv' });
  useTimingCalibratorStore.getState().reset();
  useTimingCalibratorStore.setState({ worldId });
  inputManager.setContext('EXPLORATION');
}

const memoryStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};
const previousStorage = localStorage;
function wheelContext() {
  // Node has no full DOM; InputManager only needs querySelector + event target.
  globalThis.document = {
    hidden: false,
    pointerLockElement: null,
    querySelector: () => null,
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  void memoryStorage;
  void previousStorage;
}

test('1. hydrophone to UV lamp switches atomically without two carried models', () => {
  resetEquipment();
  assert.equal(switchToEquipment('hydrophone-kit').ok, true);
  assert.equal(useEquipmentStore.getState().stage, 'carried');
  assert.equal(switchToEquipment('uv-lamp').ok, true);
  assert.equal(useEquipmentStore.getState().stage, 'stowed');
  assert.equal(useUvLampStore.getState().stage, 'carried');
  assert.equal(isEquipmentCarried('hydrophone-kit'), false);
  assert.equal(isEquipmentCarried('uv-lamp'), true);
  assert.equal(useEquipmentStore.getState().activeToolId, 'uv-lamp');
});

test('2. UV lamp to hydrophone keeps UV mode', () => {
  resetEquipment();
  switchToEquipment('uv-lamp');
  useUvLampStore.getState().setMode('white');
  switchToEquipment('hydrophone-kit');
  assert.equal(useEquipmentStore.getState().stage, 'carried');
  assert.equal(useUvLampStore.getState().stage, 'stowed');
  assert.equal(useUvLampStore.getState().mode, 'white');
  assert.equal(useEquipmentStore.getState().activeToolId, 'hydrophone-kit');
  toggleActiveEquipmentMode();
  assert.equal(useUvLampStore.getState().mode, 'white', 'mode toggle is ignored when UV lamp is not active');
  switchToEquipment('uv-lamp');
  assert.equal(useUvLampStore.getState().mode, 'white');
});

test('3. laser prism to UV lamp keeps laser deployment intact', () => {
  resetEquipment();
  switchToEquipment('laser-prism-kit');
  useLaserPrismStore.getState().placeInstrument({
    valid: true, x: 1, y: 2, z: 3, yaw: 0.4, surfaceLabel: 'rock', reason: 'ok',
  });
  assert.equal(useLaserPrismStore.getState().stage, 'placed');
  const placement = JSON.stringify(useLaserPrismStore.getState().instrumentTransform);
  switchToEquipment('uv-lamp');
  assert.equal(useLaserPrismStore.getState().stage, 'placed');
  assert.equal(JSON.stringify(useLaserPrismStore.getState().instrumentTransform), placement);
  assert.equal(isEquipmentCarried('laser-prism-kit'), false);
  assert.equal(isEquipmentCarried('uv-lamp'), true);
  assert.equal(activeEquipmentStatus('laser-prism-kit').status, 'Deployed');
});

test('4. UV lamp to laser prism and back restores each instrument state', () => {
  resetEquipment();
  switchToEquipment('uv-lamp');
  // UV lamp mode is stored independently of the active selection.
  useUvLampStore.getState().toggleMode();
  assert.equal(useUvLampStore.getState().mode, 'white');
  switchToEquipment('laser-prism-kit');
  assert.equal(useUvLampStore.getState().stage, 'stowed');
  assert.equal(useLaserPrismStore.getState().stage, 'carried');
  assert.equal(useEquipmentStore.getState().activeToolId, 'laser-prism-kit');
  switchToEquipment('uv-lamp');
  assert.equal(useUvLampStore.getState().stage, 'carried');
  assert.equal(useUvLampStore.getState().mode, 'white');
  assert.equal(useLaserPrismStore.getState().stage, 'stowed');
});

test('5. switching away from a deployed hydrophone preserves deployment and recordings', () => {
  resetEquipment();
  const placedTransform = { x: 4, y: 1.2, z: -3, yaw: 0.5, surfaceLabel: 'shore rock' };
  const sensorTarget = { x: 5, y: 0.4, z: -4, yaw: 0, surfaceLabel: 'river', reason: 'ok', depthM: 1.4, cableLengthM: 7 };
  const recording = {
    id: 'take-1', worldId: 'case-04', createdAt: new Date().toISOString(), durationSec: 3.2,
    depthM: 1.4, submerged: true, peakDbfs: -22, gainDb: 6, highPassHz: 80,
    audioUrl: null, mimeType: null, sensorPos: [5, 0.4, -4], authoredSignalLabels: ['Low pulse'],
  };
  useEquipmentStore.setState({
    stage: 'deployed', placedTransform, sensorTarget, deployProgress: 1, recordings: [recording],
  });
  switchToEquipment('hydrophone-kit');
  assert.equal(useEquipmentStore.getState().stage, 'deployed');
  let res = switchToEquipment('uv-lamp');
  assert.equal(res.ok, true);
  assert.equal(useEquipmentStore.getState().stage, 'deployed');
  assert.deepEqual(useEquipmentStore.getState().placedTransform, placedTransform);
  assert.deepEqual(useEquipmentStore.getState().sensorTarget, sensorTarget);
  assert.equal(useEquipmentStore.getState().recordings.length, 1);
  assert.equal(useEquipmentStore.getState().recordings[0].id, 'take-1');
  assert.equal(isEquipmentCarried('hydrophone-kit'), false);
  // Returning restores the deployed status without losing the sensor.
  res = switchToEquipment('hydrophone-kit');
  assert.equal(res.ok, true);
  assert.equal(useEquipmentStore.getState().stage, 'deployed');
  assert.equal(useEquipmentStore.getState().activeToolId, 'hydrophone-kit');
  assert.equal(activeEquipmentStatus('hydrophone-kit').status, 'Deployed');
  assert.deepEqual(useEquipmentStore.getState().sensorTarget, sensorTarget);
  assert.equal(useEquipmentStore.getState().recordings.length, 1);
});

test('6. switching away from a deployed laser prism preserves instrument, target and measurement', () => {
  resetEquipment();
  switchToEquipment('laser-prism-kit');
  useLaserPrismStore.getState().placeInstrument({
    valid: true, x: 1, y: 2, z: 3, yaw: 0.1, surfaceLabel: 'rock', reason: 'ok',
  });
  useLaserPrismStore.getState().placeTarget({
    valid: true, x: 9, y: 2, z: 3, yaw: 0.2, surfaceLabel: 'wall', reason: 'ok',
  });
  useLaserPrismStore.getState().measure('case-04', true, 8.4, 'standing rock');
  const measurement = JSON.stringify(useLaserPrismStore.getState().measurement);
  switchToEquipment('uv-lamp');
  const laser = useLaserPrismStore.getState();
  assert.equal(laser.stage, 'targeted');
  assert.ok(laser.instrumentTransform);
  assert.ok(laser.targetTransform);
  assert.equal(JSON.stringify(laser.measurement), measurement);
  assert.equal(activeEquipmentStatus('laser-prism-kit').status, 'Deployed');
});

test('7. switching back to previously used equipment restores its state', () => {
  resetEquipment();
  const res = switchToEquipment('timing-calibrator');
  assert.equal(res.ok, true);
  useTimingCalibratorStore.getState().setMode('sync');
  useTimingCalibratorStore.getState().setFrequency(60);
  useTimingCalibratorStore.getState().setPhaseOffset(12);
  switchToEquipment('hydrophone-kit');
  assert.equal(useTimingCalibratorStore.getState().stage, 'stowed');
  assert.equal(useTimingCalibratorStore.getState().mode, 'sync');
  assert.equal(useTimingCalibratorStore.getState().frequencyHz, 60);
  switchToEquipment('timing-calibrator');
  const timing = useTimingCalibratorStore.getState();
  assert.equal(timing.stage, 'carried');
  assert.equal(timing.mode, 'sync');
  assert.equal(timing.frequencyHz, 60);
  assert.equal(timing.phaseOffsetMs, 12);
  assert.equal(useEquipmentStore.getState().activeToolId, 'timing-calibrator');
});

test('8. direct shortcuts map to all four instruments and respect ownership', () => {
  resetEquipment();
  for (const [action, id] of Object.entries(EQUIPMENT_SHORTCUT_IDS)) {
    assert.ok(FIELD_EQUIPMENT_IDS.includes(id));
    resetEquipment();
    const res = switchToEquipment(id);
    assert.equal(res.ok, true, action);
    assert.equal(useEquipmentStore.getState().activeToolId, id);
    assert.equal(isEquipmentCarried(id), true);
  }
  // Shortcut for an unowned tool is rejected.
  resetEquipment('case-04', ['waders']);
  const rejected = switchToEquipment('uv-lamp');
  assert.equal(rejected.ok, false);
  assert.match(rejected.reason, /not acquired/i);
  assert.equal(useEquipmentStore.getState().activeToolId, null);
});

test('9. next/previous cycling skips unowned equipment', () => {
  resetEquipment('case-04', ['waders', 'uv-lamp']);
  assert.deepEqual(ownedEquipmentIds(), ['hydrophone-kit', 'uv-lamp']);
  switchToEquipment('hydrophone-kit');
  assert.equal(cycleEquipment(1).ok, true);
  assert.equal(useEquipmentStore.getState().activeToolId, 'uv-lamp');
  assert.equal(cycleEquipment(1).ok, true);
  assert.equal(useEquipmentStore.getState().activeToolId, 'hydrophone-kit');
  assert.equal(cycleEquipment(-1).ok, true);
  assert.equal(useEquipmentStore.getState().activeToolId, 'uv-lamp');
  // Never cycles into an instrument the investigator does not own.
  for (let i = 0; i < 6; i++) {
    cycleEquipment(1);
    assert.ok(['hydrophone-kit', 'uv-lamp'].includes(useEquipmentStore.getState().activeToolId));
  }
  resetEquipment('case-04', []);
  const none = cycleEquipment(1);
  assert.equal(none.ok, false);
  assert.equal(useEquipmentStore.getState().activeToolId, null);
});

test('10. radial selection confirms on release and cancels without switching', () => {
  resetEquipment();
  switchToEquipment('hydrophone-kit');
  const items = ownedEquipmentIds();
  let session = openWheelSession(items, useEquipmentStore.getState().activeToolId);
  assert.equal(session.open, true);
  assert.equal(session.selectedId, 'hydrophone-kit');
  session = moveWheelSelection(session, 1);
  assert.equal(session.selectedId, 'laser-prism-kit');
  session = moveWheelSelection(session, 1);
  assert.equal(session.selectedId, 'uv-lamp');
  assert.equal(confirmWheelSession(session), 'uv-lamp');
  // Cancel closes the wheel and confirms nothing.
  const cancelled = cancelWheelSession();
  assert.equal(cancelled.open, false);
  assert.equal(confirmWheelSession(cancelled), null);
  assert.equal(useEquipmentStore.getState().activeToolId, 'hydrophone-kit');
  // Holding the remappable wheel key emits down/up through InputManager.
  wheelContext();
  const phases = [];
  const unsub = inputManager.subscribeActionPhase('equipmentWheel', (phase) => phases.push(phase));
  const preventDefault = () => {};
  inputManager.onKeyDown({ code: 'KeyG', target: null, preventDefault });
  inputManager.onKeyUp({ code: 'KeyG' });
  unsub();
  assert.deepEqual(phases, ['down', 'up']);
});

test('11. pause menu and quick-select share one active selection and ownership view', () => {
  resetEquipment('case-04', ['waders', 'uv-lamp']);
  const owned = ownedEquipmentIds();
  assert.deepEqual(owned, ['hydrophone-kit', 'uv-lamp']);
  switchToEquipment('uv-lamp');
  // Pause menu reads useEquipmentStore.activeToolId directly.
  assert.equal(useEquipmentStore.getState().activeToolId, 'uv-lamp');
  assert.equal(FIELD_EQUIPMENT_REGISTRY[useEquipmentStore.getState().activeToolId].id, 'uv-lamp');
  stowActiveEquipment();
  assert.equal(useEquipmentStore.getState().activeToolId, null);
  assert.equal(isEquipmentCarried('uv-lamp'), false);
  // Inventory-tagged equipment also counts as owned; unavailable storage does not.
  useInventoryStore.setState({
    items: [{
      instanceId: 'inv-1', itemId: 'laser-kit', category: 'access', name: 'Laser prism',
      description: '', caseId: null, acquiredAt: new Date().toISOString(), storage: 'carried',
      examined: false, metadata: { equipmentId: 'laser-prism-kit' },
    }],
  });
  assert.ok(ownedEquipmentIds().includes('laser-prism-kit'));
  useInventoryStore.setState({
    items: [{
      instanceId: 'inv-1', itemId: 'laser-kit', category: 'access', name: 'Laser prism',
      description: '', caseId: null, acquiredAt: new Date().toISOString(), storage: 'unavailable',
      examined: false, metadata: { equipmentId: 'laser-prism-kit' },
    }],
  });
  assert.equal(ownedEquipmentIds().includes('laser-prism-kit'), false);
});

test('12. environment transitions reset active carry but keep ownership and recordings', () => {
  resetEquipment('case-04');
  useEquipmentStore.setState({
    stage: 'deployed', deployProgress: 1,
    placedTransform: { x: 0, y: 0, z: 0, yaw: 0, surfaceLabel: 'shore' },
    sensorTarget: { x: 1, y: 0, z: 1, yaw: 0, surfaceLabel: 'water', reason: 'ok', depthM: 1, cableLengthM: 4 },
    recordings: [{
      id: 'take-env', worldId: 'case-04', createdAt: new Date().toISOString(), durationSec: 2,
      depthM: 1, submerged: true, peakDbfs: -30, gainDb: 6, highPassHz: 80,
      audioUrl: null, mimeType: null, sensorPos: [1, 0, 1], authoredSignalLabels: [],
    }],
  });
  switchToEquipment('hydrophone-kit');
  assert.equal(useEquipmentStore.getState().activeToolId, 'hydrophone-kit');
  // Travel to another environment: stores re-sync and the transient carry clears.
  useGameStore.setState({
    session: { phase: 'case', currentAct: 1, currentCaseId: 'case-03', currentSceneId: 'case-03-arrival' },
  });
  syncEquipmentWorld('case-03');
  assert.equal(useEquipmentStore.getState().worldId, 'case-03');
  assert.equal(useEquipmentStore.getState().activeToolId, null);
  assert.equal(useEquipmentStore.getState().stage, 'stowed');
  assert.equal(useEquipmentStore.getState().recordings.length, 1);
  assert.equal(useEquipmentStore.getState().recordings[0].id, 'take-env');
  // Ownership persists and switching works in the new environment.
  assert.equal(ownedEquipmentIds().length, 4);
  assert.equal(switchToEquipment('uv-lamp').ok, true);
  assert.equal(useEquipmentStore.getState().activeToolId, 'uv-lamp');
  assert.equal(useUvLampStore.getState().worldId, 'case-03');
  assert.equal(useUvLampStore.getState().stage, 'carried');
});

test('13. unowned equipment cannot be selected, equipped or cycled to', () => {
  resetEquipment('case-04', []);
  assert.equal(ownedEquipmentIds().length, 0);
  for (const id of FIELD_EQUIPMENT_IDS) {
    const res = switchToEquipment(id);
    assert.equal(res.ok, false);
    assert.equal(useEquipmentStore.getState().activeToolId, null);
  }
  assert.equal(useEquipmentStore.getState().stage, 'stowed');
  assert.equal(useUvLampStore.getState().stage, 'stowed');
  assert.equal(toggleActiveEquipment().ok, false);
  assert.equal(cycleEquipment(1).ok, false);
});

test('14. input conflicts, typing gate, busy guard and focus loss behave safely', () => {
  // No default binding is assigned to two actions.
  const codes = new Map();
  for (const [action, list] of Object.entries(DEFAULT_BINDINGS)) {
    for (const code of list) {
      assert.equal(codes.has(code), false, `${code} duplicated by ${action} and ${codes.get(code)}`);
      codes.set(code, action);
    }
  }
  resetEquipment();
  wheelContext();
  const phases = [];
  const unsub = inputManager.subscribeActionPhase('equipmentWheel', (phase) => phases.push(phase));
  const preventDefault = () => {};
  // Typing in an input must not open the wheel.
  inputManager.onKeyDown({ code: 'KeyG', target: { tagName: 'INPUT' }, preventDefault });
  assert.deepEqual(phases, []);
  // Modal dialog open must not open the wheel.
  const baseQuery = globalThis.document.querySelector;
  globalThis.document.querySelector = () => ({});
  inputManager.onKeyDown({ code: 'KeyG', target: null, preventDefault });
  assert.deepEqual(phases, []);
  globalThis.document.querySelector = baseQuery;
  // Non-exploration context must not open the wheel.
  inputManager.setContext('PAUSED');
  inputManager.onKeyDown({ code: 'KeyG', target: null, preventDefault });
  assert.deepEqual(phases, []);
  inputManager.setContext('EXPLORATION');
  // Hold, then lose window focus: cancel fires, and the later keyup is inert.
  inputManager.onKeyDown({ code: 'KeyG', target: null, preventDefault });
  inputManager.onWindowBlur();
  inputManager.onKeyUp({ code: 'KeyG' });
  assert.deepEqual(phases, ['down', 'cancel']);
  phases.length = 0;
  // Hold, then open pause menu: context change cancels.
  inputManager.onKeyDown({ code: 'KeyG', target: null, preventDefault });
  inputManager.setContext('PAUSED');
  inputManager.onKeyUp({ code: 'KeyG' });
  assert.deepEqual(phases, ['down', 'cancel']);
  unsub();
  inputManager.setContext('EXPLORATION');
  // Recording or open console blocks switching.
  useEquipmentStore.setState({ recording: true });
  assert.ok(equipmentSwitchBlockReason());
  assert.equal(switchToEquipment('uv-lamp').ok, false);
  assert.equal(useEquipmentStore.getState().activeToolId, null);
  useEquipmentStore.setState({ recording: false, monitorOpen: true });
  assert.ok(equipmentSwitchBlockReason());
  assert.equal(switchToEquipment('uv-lamp').ok, false);
  useEquipmentStore.setState({ monitorOpen: false });
  assert.equal(switchToEquipment('uv-lamp').ok, true);
});
