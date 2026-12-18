import './resolve-ts.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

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

const { useGameStore } = await import('../../stores/gameStore.ts');
const { useInventoryStore } = await import('../../stores/inventoryStore.ts');
const { useEquipmentStore } = await import('../../lib/equipment/equipmentStore.ts');
const { useLaserPrismStore } = await import('../../lib/equipment/laserPrismStore.ts');
const { useUvLampStore } = await import('../../lib/equipment/uvLampStore.ts');
const { useTimingCalibratorStore } = await import('../../lib/equipment/timingCalibratorStore.ts');
const {
  ownedEquipmentIds,
  fieldAvailableEquipmentIds,
  equipmentStorageState,
  setEquipmentStorage,
  switchToEquipment,
  stowActiveEquipment,
  cycleEquipment,
  syncEquipmentWorld,
} = await import('../../lib/equipment/equipmentSwitching.ts');
const { syncEquipmentInventory } = await import('../../lib/equipment/equipmentCustody.ts');

const ALL_TOOLS = ['waders', 'laser-prism', 'uv-lamp', 'timing-calibrator'];

function reset(tools = ALL_TOOLS, worldId = 'archive') {
  useGameStore.setState({
    narrativeTools: [...tools],
    session: { phase: 'archive', currentAct: 1, currentCaseId: null, currentSceneId: null },
  });
  useInventoryStore.setState({ items: [] });
  syncEquipmentWorld(null);
  syncEquipmentWorld(worldId);
  useEquipmentStore.setState({
    activeToolId: null,
    stage: 'stowed',
    placedTransform: null,
    sensorTarget: null,
    deployProgress: 0,
    monitorOpen: false,
    monitoring: false,
    recording: false,
    lastEquippedId: null,
    switchNotice: null,
  });
  useLaserPrismStore.getState().reset();
  useUvLampStore.getState().reset();
  useTimingCalibratorStore.getState().reset();
}

test('only narrative tool grants create equipment inventory records', () => {
  reset([]);
  syncEquipmentInventory();
  assert.equal(useInventoryStore.getState().items.length, 0);
  assert.deepEqual(ownedEquipmentIds(), []);

  useGameStore.setState({ narrativeTools: ['waders'] });
  syncEquipmentInventory();
  const items = useInventoryStore.getState().items;
  assert.equal(items.length, 1);
  assert.equal(items[0].category, 'equipment');
  assert.equal(items[0].metadata.equipmentId, 'hydrophone-kit');
  assert.equal(items[0].storage, 'carried');
  assert.deepEqual(ownedEquipmentIds(), ['hydrophone-kit']);
  assert.deepEqual(fieldAvailableEquipmentIds(), ['hydrophone-kit']);
  assert.equal(switchToEquipment('uv-lamp').ok, false);
});

test('archive storage removes a tool from the field wheel and taking it back restores it', () => {
  reset();
  syncEquipmentInventory();
  assert.equal(useInventoryStore.getState().items.length, 4);
  assert.equal(fieldAvailableEquipmentIds().length, 4);

  const moved = setEquipmentStorage('uv-lamp', 'archive');
  assert.equal(moved.ok, true);
  assert.equal(equipmentStorageState('uv-lamp'), 'archive');
  assert.ok(ownedEquipmentIds().includes('uv-lamp'), 'still owned while in Archive storage');
  assert.equal(fieldAvailableEquipmentIds().includes('uv-lamp'), false);
  assert.equal(switchToEquipment('uv-lamp').ok, false);
  assert.match(switchToEquipment('uv-lamp').reason, /archive/i);

  // Cycling never selects an archived instrument.
  switchToEquipment('laser-prism-kit');
  for (let i = 0; i < 6; i++) {
    cycleEquipment(1);
    assert.notEqual(useEquipmentStore.getState().activeToolId, 'uv-lamp');
  }

  const back = setEquipmentStorage('uv-lamp', 'carried');
  assert.equal(back.ok, true);
  assert.equal(fieldAvailableEquipmentIds().includes('uv-lamp'), true);
  assert.equal(switchToEquipment('uv-lamp').ok, true);
});

test('an equipped instrument must be stowed before it returns to Archive storage', () => {
  reset();
  syncEquipmentInventory();
  assert.equal(switchToEquipment('hydrophone-kit').ok, true);
  const blocked = setEquipmentStorage('hydrophone-kit', 'archive');
  assert.equal(blocked.ok, false);
  assert.match(blocked.reason, /stow/i);
  assert.equal(stowActiveEquipment().ok, true);
  assert.equal(setEquipmentStorage('hydrophone-kit', 'archive').ok, true);
  assert.equal(equipmentStorageState('hydrophone-kit'), 'archive');
});

test('sync is idempotent and preserves the storage choice', () => {
  reset();
  syncEquipmentInventory();
  setEquipmentStorage('timing-calibrator', 'archive');
  syncEquipmentInventory();
  syncEquipmentInventory();
  const items = useInventoryStore.getState().items;
  assert.equal(items.length, 4);
  assert.equal(equipmentStorageState('timing-calibrator'), 'archive');
});

test('carried equipment stays carried across environment transitions without duplication', () => {
  reset();
  syncEquipmentInventory();
  setEquipmentStorage('laser-prism-kit', 'archive');
  switchToEquipment('hydrophone-kit');
  syncEquipmentWorld('case-04');
  syncEquipmentWorld('archive');
  syncEquipmentWorld('case-04');
  assert.equal(useInventoryStore.getState().items.length, 4);
  assert.equal(equipmentStorageState('laser-prism-kit'), 'archive');
  const available = fieldAvailableEquipmentIds();
  assert.ok(available.includes('hydrophone-kit'));
  assert.ok(available.includes('timing-calibrator'));
  assert.equal(available.includes('laser-prism-kit'), false);
});
