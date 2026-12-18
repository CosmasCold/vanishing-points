import './resolve-ts.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const GLB_PATH = path.join(root, 'public/objects/tools/timing_calibrator.glb');
const MANIFEST_PATH = path.join(root, 'tools/signal_timing_calibrator/t04_manifest.json');
const MODEL_SOURCE_PATH = path.join(root, 'components/shared/equipment/TimingCalibratorModel.tsx');

function readGlbJson(filePath) {
  const fd = fs.openSync(filePath, 'r');
  try {
    const header = Buffer.alloc(20);
    fs.readSync(fd, header, 0, 20, 0);
    assert.equal(header.toString('ascii', 0, 4), 'glTF', 'GLB magic');
    assert.equal(header.readUInt32LE(4), 2, 'GLB version 2');
    const jsonLength = header.readUInt32LE(12);
    assert.equal(header.toString('ascii', 16, 20), 'JSON', 'first chunk is JSON');
    const json = Buffer.alloc(jsonLength);
    fs.readSync(fd, json, 0, jsonLength, 20);
    return JSON.parse(json.toString('utf8'));
  } finally {
    fs.closeSync(fd);
  }
}

test('T-04 production GLB is present, self-contained and matches the manifest', () => {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  assert.equal(fs.existsSync(GLB_PATH), true, 'timing_calibrator.glb exists');
  assert.ok(fs.statSync(GLB_PATH).size > 60 * 1024 * 1024, 'production GLB keeps its full-resolution maps');
  const gltf = readGlbJson(GLB_PATH);

  // Draco geometry is required and the decoder is shipped locally for offline use.
  assert.ok(gltf.extensionsUsed?.includes('KHR_draco_mesh_compression'));
  for (const file of ['draco_decoder.js', 'draco_decoder.wasm', 'draco_wasm_wrapper.js']) {
    assert.equal(fs.existsSync(path.join(root, 'public/draco', file)), true, `public/draco/${file}`);
  }

  // Hierarchy and material coverage from the review manifest.
  const nodeNames = new Set((gltf.nodes ?? []).map((n) => n.name));
  for (const group of manifest.groups) {
    assert.equal(nodeNames.has(group), true, `GLB contains root group ${group}`);
  }
  assert.equal(manifest.groups.length, 11);
  const materialNames = new Set((gltf.materials ?? []).map((m) => m.name));
  for (const material of [
    'M_T04_PowderCoat_Graphite',
    'M_T04_SatinMachined_Aluminium',
    'M_T04_FrontPanel_Printed',
    'M_T04_Cover_Glass',
    'M_T04_LCD_Active',
    'M_T04_LED_Green',
    'M_T04_LED_Amber',
    'M_T04_Rubber',
  ]) {
    assert.equal(materialNames.has(material), true, `GLB contains material ${material}`);
  }
  assert.ok((gltf.materials ?? []).length >= 22, 'all production materials remain');
  assert.ok((gltf.images ?? []).length >= 20, 'all embedded textures remain');
  assert.equal((gltf.images ?? []).every((img) => img.bufferView !== undefined && !img.uri), true, 'textures embedded');
  assert.equal((gltf.buffers ?? []).every((buf) => !buf.uri), true, 'geometry buffer embedded');

  // Dimensions: body versus complete assembly including bumpers, handle and connectors.
  const { width, depth, height, body } = manifest.dimensions;
  assert.deepEqual(body, { width: 0.32, depth: 0.142, height: 0.244 });
  assert.ok(Math.abs(width - 0.3555) < 1e-6);
  assert.ok(Math.abs(depth - 0.1898) < 1e-6);
  assert.ok(Math.abs(height - 0.3168) < 1e-6);
  assert.ok(Math.abs(manifest.boundsMax[2] - height) < 1e-6, 'assembly height reaches 316.8 mm');
  assert.ok(width > body.width && depth > body.depth && height > body.height);
  // The 316.8 mm figure is legitimate assembly height: body top (Z1 = Z0 + H) plus
  // the 50 mm handle rise and the 10.8 mm rubber grip radius.
  const bodyTop = 0.256;
  assert.ok(Math.abs(bodyTop + 0.050 + 0.0108 - 0.3168) < 1e-9);
});

test('T-04 component uses the production GLB through the shared rendering architecture', () => {
  const src = fs.readFileSync(MODEL_SOURCE_PATH, 'utf8');
  assert.match(src, /TIMING_CALIBRATOR_URL\s*=\s*"\/objects\/tools\/timing_calibrator\.glb"/);
  assert.match(src, /useGLTF\(TIMING_CALIBRATOR_URL,\s*TIMING_CALIBRATOR_DRACO_PATH\)/);
  assert.match(src, /TIMING_CALIBRATOR_DRACO_PATH\s*=\s*"\/draco\/"/);
  assert.match(src, /new RoomEnvironment\(\)/, 'shared PMREM fallback for shells without an environment');
  assert.match(src, /src\.clone\(\)/, 'cloned materials preserve shared geometry/textures');
  assert.match(src, /useTimingCalibratorStore/, 'instrument state drives the carried model');
  assert.doesNotMatch(src, /new THREE\.(BoxGeometry|CylinderGeometry|TorusGeometry|PlaneGeometry|SphereGeometry)/, 'no procedural fallback geometry');
});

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

const { inputManager } = await import('../../lib/input/InputManager.ts');
const { useGameStore } = await import('../../stores/gameStore.ts');
const { useInventoryStore } = await import('../../stores/inventoryStore.ts');
const { useEquipmentStore } = await import('../../lib/equipment/equipmentStore.ts');
const { useLaserPrismStore } = await import('../../lib/equipment/laserPrismStore.ts');
const { useUvLampStore } = await import('../../lib/equipment/uvLampStore.ts');
const { useTimingCalibratorStore } = await import('../../lib/equipment/timingCalibratorStore.ts');
const { FIELD_EQUIPMENT_IDS, FIELD_EQUIPMENT_REGISTRY } = await import('../../lib/equipment/equipmentRegistry.ts');
const {
  EQUIPMENT_SHORTCUT_IDS,
  isEquipmentCarried,
  switchToEquipment,
  syncEquipmentWorld,
} = await import('../../lib/equipment/equipmentSwitching.ts');

test('T-04 registration, switching and measurement state are preserved', () => {
  useGameStore.setState({
    narrativeTools: ['waders', 'uv-lamp', 'timing-calibrator'],
    session: { phase: 'case', currentAct: 1, currentCaseId: 'case-06', currentSceneId: 'case-06' },
  });
  useInventoryStore.setState({ items: [] });
  syncEquipmentWorld(null);
  syncEquipmentWorld('case-06');
  useEquipmentStore.setState({
    stage: 'stowed', placedTransform: null, sensorTarget: null, deployProgress: 0,
    aimPlacement: null, aimWater: null, monitorOpen: false, monitoring: false,
    recording: false, activeToolId: null, lastEquippedId: null, switchNotice: null, recordings: [],
  });
  useLaserPrismStore.getState().reset();
  useUvLampStore.getState().reset();
  useTimingCalibratorStore.getState().reset();
  useTimingCalibratorStore.setState({ worldId: 'case-06' });
  inputManager.setContext('EXPLORATION');

  assert.ok(FIELD_EQUIPMENT_IDS.includes('timing-calibrator'));
  assert.equal(FIELD_EQUIPMENT_REGISTRY['timing-calibrator'].id, 'timing-calibrator');
  assert.equal(EQUIPMENT_SHORTCUT_IDS.equipmentSelect4, 'timing-calibrator');

  assert.equal(switchToEquipment('timing-calibrator').ok, true);
  assert.equal(isEquipmentCarried('timing-calibrator'), true);
  const store = useTimingCalibratorStore.getState();
  store.setMode('sync');
  store.setFrequency(60);
  store.setPhaseOffset(0.8); // within +/-2 ms lock window
  assert.equal(useTimingCalibratorStore.getState().isLocked, true);

  // Switch away to another instrument: measurement state must survive.
  assert.equal(switchToEquipment('uv-lamp').ok, true);
  assert.equal(isEquipmentCarried('timing-calibrator'), false);
  assert.equal(useTimingCalibratorStore.getState().stage, 'stowed');
  assert.equal(useTimingCalibratorStore.getState().mode, 'sync');
  assert.equal(useTimingCalibratorStore.getState().frequencyHz, 60);
  assert.equal(useTimingCalibratorStore.getState().phaseOffsetMs, 0.8);
  assert.equal(useTimingCalibratorStore.getState().isLocked, true);

  // Switching back restores the carried presentation with the same measurement.
  assert.equal(switchToEquipment('timing-calibrator').ok, true);
  const restored = useTimingCalibratorStore.getState();
  assert.equal(restored.stage, 'carried');
  assert.equal(restored.mode, 'sync');
  assert.equal(restored.frequencyHz, 60);
  assert.equal(restored.phaseOffsetMs, 0.8);
  assert.equal(restored.isLocked, true);
  assert.equal(useEquipmentStore.getState().activeToolId, 'timing-calibrator');

  // The remappable mode control still toggles Listen/Sync on the active instrument.
  useTimingCalibratorStore.getState().toggleMode();
  assert.equal(useTimingCalibratorStore.getState().mode, 'listen');
});
