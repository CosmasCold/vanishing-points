/**
 * Browser-free lifecycle regression checks.
 * Run: node --test scripts/verification/verify-expedition-lifecycle.test.mjs
 *
 * As in verify-register.test.mjs, transpile the actual modules into an isolated
 * VM graph per test. Manager/store/condition/input/settings/locomotion events
 * are real. Only gameStore is a fake application module; DOM, storage and time
 * are explicit test environments. No browser, rendering or real timers run.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { webcrypto } from "node:crypto";
import vm from "node:vm";
import test from "node:test";
import ts from "typescript";

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL("../../", import.meta.url));
const epoch = Date.parse("2026-11-30T12:00:00Z");

function fixture() {
  return {
    id: "interrupted-fixture", caseId: "case-01", caseName: "St. Elmo Lighthouse", number: 1,
    startedAt: new Date(epoch - 120000).toISOString(), endedAt: null, durationMs: 0,
    distance: 45, areasVisited: ["Lantern room"], discoveries: 3, documents: 1,
    photographs: 2, surveys: 1, incidents: [], injuries: [], maxFallDistance: 0,
    outcome: "active", terminationReason: null, route: [], lastSafe: null,
  };
}

function harness({ interrupted = null } = {}) {
  let now = epoch, timerId = 0, archiveReturns = 0;
  const timers = new Map();
  const clock = {
    setTimeout(fn, delay = 0) {
      const id = ++timerId;
      timers.set(id, { at: now + delay, fn });
      return id;
    },
    clearTimeout(id) { timers.delete(id); },
    advance(ms) {
      const end = now + ms;
      for (;;) {
        const next = [...timers.entries()].filter(([, timer]) => timer.at <= end)
          .sort(([aId, a], [bId, b]) => a.at - b.at || aId - bId)[0];
        if (!next) break;
        now = next[1].at;
        timers.delete(next[0]);
        next[1].fn();
      }
      now = end;
    },
    get pending() { return timers.size; },
  };
  class ManualDate extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  }
  const storage = new Map();
  let writes = 0;
  const localStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => { writes++; storage.set(key, value); },
    removeItem: (key) => storage.delete(key),
  };
  if (interrupted) localStorage.setItem("vp.expedition.v1", JSON.stringify({
    version: 1, state: { records: [], active: interrupted, annotations: [] },
  }));
  const window = Object.assign(new EventTarget(), { localStorage });
  const document = Object.assign(new EventTarget(), {
    pointerLockElement: null, hidden: false,
    exitPointerLock() {
      this.pointerLockElement = null;
      this.dispatchEvent(new Event("pointerlockchange"));
    },
  });
  const game = {
    session: { phase: "archive", currentCaseId: null, currentSceneId: null },
    evidence: {
      retained: { id: "retained", epistemicState: "OBSERVED", note: "Permanent discovery" },
      unknown: { id: "unknown", epistemicState: "UNKNOWN" },
    },
    observations: [{ id: "observation", text: "Permanent field note" }],
    caseProgress: { "case-01": { opened: true } },
    returnToArchive() {
      archiveReturns++;
      game.session = { phase: "archive", currentCaseId: null, currentSceneId: null };
    },
    completeCase(caseId) {
      game.caseProgress[caseId].lifecycle = 'ARCHIVE';
      game.returnToArchive();
    },
    setCase(caseId) {
      game.session = { phase: "case", currentCaseId: caseId, currentSceneId: `${caseId}-arrival` };
    },
  };
  const middleware = require("zustand/middleware");
  const overrides = {
    "@/stores/gameStore": { useGameStore: { getState: () => game }, canConcludeInvestigation: () => game.resolutionValid === true },
    "zustand/middleware": {
      ...middleware,
      // Keep the real Zustand persistence middleware with VM-local storage.
      persist: (initializer, options) => middleware.persist(initializer, {
        ...options, storage: middleware.createJSONStorage(() => localStorage),
      }),
    },
  };
  const cache = new Map();
  function load(path) {
    const absolute = resolve(root, extname(path) ? path : `${path}.ts`);
    if (cache.has(absolute)) return cache.get(absolute);
    const exports = {};
    cache.set(absolute, exports);
    const code = ts.transpileModule(readFileSync(absolute, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    vm.runInNewContext(code, {
      exports, window, document, localStorage, Event, CustomEvent, crypto: webcrypto,
      Date: ManualDate, setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout,
      require(id) {
        if (Object.hasOwn(overrides, id)) return overrides[id];
        if (id.startsWith("@/")) return load(id.slice(2));
        if (id.startsWith(".")) return load(resolve(dirname(absolute), id));
        return require(id);
      },
    }, { filename: absolute });
    return exports;
  }
  const { useExpeditionStore: store } = load("lib/expedition/store.ts");
  const condition = load("lib/expedition/condition.ts");
  const { inputManager: input } = load("lib/input/InputManager.ts");
  const manager = load("lib/expedition/manager.ts");
  const events = load("components/shared/LocomotionEvents.ts");
  const settings = load("lib/expedition/settings.ts");
  const canvas = new EventTarget();
  input.attachCanvas(canvas);
  const captured = [];
  for (const type of ["vp:expedition-started", "vp:expedition-finalized", "vp:expedition-terminated", "vp:expedition-report", "vp:physical-injury"]) {
    window.addEventListener(type, (event) => captured.push({ type, detail: event.detail }));
  }
  const fire = (type, detail) => window.dispatchEvent(new CustomEvent(type, { detail }));
  const seen = (type) => captured.filter((event) => event.type === type);
  const key = (code) => window.dispatchEvent(Object.assign(new Event("keydown", { cancelable: true }), { code }));
  const enter = (caseId = "case-01") => {
    game.setCase(caseId);
    const record = manager.beginExpedition(caseId);
    document.pointerLockElement = canvas;
    input.setContext("EXPLORATION");
    return record;
  };
  const persisted = () => JSON.parse(localStorage.getItem("vp.expedition.v1")).state;
  manager.installExpeditionRuntime();
  return { manager, store, condition, settings, input, game, events, clock, document, fire, seen, key, enter, persisted,
    get archiveReturns() { return archiveReturns; }, get writes() { return writes; } };
}

function contact(patch = {}) {
  return {
    kind: "landing", caseId: "case-01", x: 3, y: -2, z: 8,
    fallStartY: 2, fallDistance: 4, fallDuration: 1, impactSpeed: 5,
    surface: "ground", safeX: 1, safeY: 2, safeZ: 6, time: epoch, ...patch,
  };
}
function critical(h) {
  h.manager.handleLocomotionEvent(contact({ kind: "severe-impact", fallDistance: 12, impactSpeed: 14 }));
}

test("interrupted persisted expedition is finalized once at boot without losing progress", () => {
  const h = harness({ interrupted: fixture() });
  assert.equal(h.store.getState().hydrated, true);
  assert.equal(h.store.getState().active, null);
  const record = h.store.getState().records[0];
  assert.equal(record.outcome, "interrupted");
  assert.equal(record.distance, 45);
  assert.equal(record.discoveries, 3);
  assert.equal(record.documents, 1);
  assert.equal(record.photographs, 2);
  assert.equal(record.surveys, 1);
  assert.equal(record.durationMs, 120000);
  h.manager.installExpeditionRuntime();
  assert.equal(h.seen("vp:expedition-finalized").length, 1);
  assert.equal(h.persisted().records.length, 1);
  assert.equal(h.seen("vp:expedition-report").length, 0);
  assert.equal(h.condition.getCondition().impairment, 0);
  assert.equal(h.enter().number, 2);
});

test("events from stale cases cannot alter the active record or physical condition", () => {
  const h = harness(); h.enter("case-02");
  const before = JSON.stringify(h.store.getState().active);
  for (const kind of ["landing", "severe-impact", "world-boundary"]) {
    h.events.emitLocomotionEvent(contact({ kind, fallDistance: 15, impactSpeed: 16 }));
  }
  h.manager.updateWaterCondition(100, {
    inWater: true, submerged: true, swimming: true, speed: 1, airwayY: -2, surfaceY: 0,
    pose: { caseId: "case-01", x: 10, y: -3, z: 8, floor: -3 },
  });
  assert.equal(JSON.stringify(h.store.getState().active), before);
  assert.equal(h.condition.getCondition().impairment, 0);
  assert.equal(h.condition.getCondition().breath, 1);
  assert.equal(h.store.getState().records.length, 0);
  assert.equal(h.clock.pending, 0);
});

test("landing and severity for one physical contact cause exactly one incident and injury", () => {
  const h = harness(); h.enter();
  h.events.emitLocomotionEvent(contact());
  h.events.emitLocomotionEvent(contact({ kind: "heavy-impact" }));
  assert.equal(h.store.getState().active.incidents.length, 1);
  assert.equal(h.store.getState().active.injuries.length, 1);
  assert.equal(h.seen("vp:physical-injury").length, 1);
  assert.equal(h.condition.getCondition().impairment, 0.3);
  h.clock.advance(100);
  h.events.emitLocomotionEvent(contact());
  assert.equal(h.store.getState().active.incidents.length, 2, "a later contact still counts");
  assert.equal(h.store.getState().active.injuries.length, 2);
});

test("critical impact persists once immediately, suspends input, returns at 300ms and gates report on Archive scene-ready", () => {
  const h = harness(); const active = h.enter();
  h.key("KeyW"); assert.equal(h.input.isDown("moveForward"), true);
  critical(h);
  assert.equal(h.store.getState().active, null);
  assert.equal(h.persisted().records.length, 1);
  assert.equal(h.persisted().records[0].id, active.id);
  assert.equal(h.persisted().records[0].outcome, "critical-incident");
  assert.equal(h.persisted().records[0].incidents.length, 1);
  assert.equal(h.input.getContext(), "PAUSED");
  assert.equal(h.input.canGameplayInput(), false);
  assert.equal(h.input.consumePressedRaw("moveForward"), false);
  assert.equal(h.document.pointerLockElement, null);
  assert.equal(h.game.session.phase, "case");
  critical(h);
  h.manager.terminateExpedition("critical-incident", "duplicate");
  assert.equal(h.manager.withdrawExpedition(), null);
  assert.equal(h.seen("vp:expedition-finalized").length, 1);
  assert.equal(h.seen("vp:expedition-terminated").length, 1);
  assert.equal(h.clock.pending, 1);
  h.fire("vp:scene-ready", { sceneKey: "archive" });
  assert.equal(h.seen("vp:expedition-report").length, 0, "stale Archive event while still in case ignored");
  h.clock.advance(299);
  assert.equal(h.archiveReturns, 0);
  h.clock.advance(1);
  assert.equal(h.archiveReturns, 1);
  assert.equal(h.game.session.phase, "archive");
  assert.equal(h.seen("vp:expedition-report").length, 0);
  h.fire("vp:scene-ready", { sceneKey: "case-01-arrival" });
  assert.equal(h.seen("vp:expedition-report").length, 0);
  h.fire("vp:scene-ready", { sceneKey: "archive" });
  const reports = h.seen("vp:expedition-report");
  assert.equal(reports.length, 1);
  assert.equal(reports[0].detail, h.store.getState().records[0]);
  assert.equal(h.input.getContext(), "AWAITING_POINTER_LOCK");
  h.fire("vp:scene-ready", { sceneKey: "archive" }); h.clock.advance(1000);
  assert.equal(h.seen("vp:expedition-report").length, 1);
  assert.equal(h.archiveReturns, 1);
  assert.equal(h.persisted().records.length, 1);
});

for (const mode of ["begin", "session-change"]) {
  test(`new case cancels delayed critical return (${mode})`, () => {
    const h = harness(); h.enter(); critical(h); h.clock.advance(100);
    if (mode === "begin") h.enter("case-02"); else h.game.setCase("case-02");
    h.clock.advance(1000);
    assert.equal(h.archiveReturns, 0);
    assert.equal(h.game.session.currentCaseId, "case-02");
    assert.equal(h.clock.pending, 0);
    h.fire("vp:scene-ready", { sceneKey: "archive" });
    assert.equal(h.seen("vp:expedition-report").length, 0);
    assert.equal(h.persisted().records.length, 1);
    if (mode === "begin") assert.equal(h.store.getState().active.caseId, "case-02");
  });
}

test("drowning records latest actual body pose rather than last safe or route position", () => {
  const h = harness(); h.enter("case-03");
  h.manager.recordTravel(1, { x: 90, y: 0, z: 91, floor: 0 });
  const seconds = h.settings.getExpeditionSettings().criticalSubmersionSeconds;
  for (let i = 1; i <= seconds; i++) {
    h.manager.updateWaterCondition(1, {
      submerged: false, inWater: true, swimming: true, speed: 0.5,
      airwayY: -2, surfaceY: 0,
      pose: { caseId: "case-03", x: -i, y: -4.2, z: 17, floor: -5 },
    });
  }
  const record = h.store.getState().records[0];
  assert.equal(record.outcome, "drowning");
  assert.equal(record.incidents.length, 1);
  assert.equal(record.incidents[0].kind, "water");
  assert.equal(record.incidents[0].x, -seconds);
  assert.equal(record.incidents[0].y, -4.2);
  assert.equal(record.incidents[0].z, 17);
  assert.equal(h.input.getContext(), "PAUSED");
  assert.equal(h.persisted().records.length, 1);
  h.clock.advance(300);
  assert.equal(h.archiveReturns, 1);
  assert.equal(h.condition.getCondition().drowning, false);
});

for (const [label, inWater, airwayY] of [["shallow dry contact", false, -1], ["surface airway", true, 0], ["surface tolerance", true, -0.02]]) {
  test(`${label} cannot drain breath or trigger drowning`, () => {
    const h = harness(); h.enter("case-03");
    for (let i = 0; i < 65; i++) h.manager.updateWaterCondition(1, {
      submerged: true, inWater, swimming: false, speed: 0,
      airwayY, surfaceY: 0, pose: { caseId: "case-03", x: 5, y: -0.4, z: 8, floor: 0 },
    });
    assert.equal(h.condition.getCondition().breath, 1);
    assert.equal(h.condition.getCondition().submersionSeconds, 0);
    assert.equal(h.condition.getCondition().submerged, false);
    assert.equal(h.condition.getCondition().drowning, false);
    assert.equal(h.store.getState().records.length, 0);
    assert.ok(h.store.getState().active);
    assert.equal(h.clock.pending, 0);
  });
}

for (const injured of [false, true]) {
  test(`${injured ? "emergency" : "ordinary"} return preserves evidence and cannot duplicate finalized records`, () => {
    const h = harness(); const original = h.enter();
    const evidence = h.game.evidence, observations = h.game.observations;
    const progress = JSON.stringify({ evidence, observations, caseProgress: h.game.caseProgress });
    h.manager.recordTravel(1.5, { x: 4, y: 2, z: 6, floor: "Upper gallery" });
    h.manager.recordPhotograph(original.id, 'photo-1'); h.manager.recordSurveyDiscovery();
    h.store.getState().addAnnotation({ id: "retained-note", caseId: "case-01", source: "player", kind: "route", title: "Safe route", note: "Keep this", x: 4, y: 2, z: 6, createdAt: "2026-11-30", updatedAt: "2026-11-30" });
    if (injured) h.condition.applyInjury({ severity: "serious", kind: "fall" });
    const record = h.manager.withdrawExpedition();
    assert.equal(record.id, original.id);
    assert.equal(record.outcome, injured ? "emergency-withdrawal" : "voluntary-return");
    assert.equal(record.distance, 1.5);
    assert.equal(record.photographs, 1);
    assert.equal(record.surveys, 1);
    assert.equal(record.discoveries, 0, 'prior discoveries are not attributed again');
    assert.equal(record.areasVisited[0], "Upper gallery");
    assert.equal(h.game.evidence, evidence);
    assert.equal(h.game.observations, observations);
    assert.equal(JSON.stringify({ evidence: h.game.evidence, observations: h.game.observations, caseProgress: h.game.caseProgress }), progress);
    h.manager.withdrawExpedition();
    h.manager.terminateExpedition("critical-incident", "late stale termination");
    h.fire("vp:scene-ready", { sceneKey: "archive" });
    h.clock.advance(1000);
    assert.equal(h.store.getState().active, null);
    assert.equal(h.persisted().records.length, 1);
    assert.equal(h.persisted().annotations[0].id, "retained-note");
    assert.equal(h.seen("vp:expedition-finalized").length, 1);
    assert.equal(h.seen("vp:expedition-report").length, 1);
    assert.equal(h.condition.getCondition().impairment, 0);
    assert.equal(h.condition.getCondition().breath, 1);
  });
}

test('only new case-specific identities count once in each expedition', () => {
  const h = harness();
  h.game.evidence.retained.caseId = 'case-01';
  h.enter();
  h.game.evidence.found = { id: 'found', caseId: 'case-01', epistemicState: 'OBSERVED' };
  h.game.evidence.other = { id: 'other', caseId: 'case-02', epistemicState: 'OBSERVED' };
  h.game.observations.push({ id: 'note', caseId: 'case-01' });
  h.manager.recordDiscovery(); h.manager.recordDiscovery();
  assert.equal(h.manager.getActiveExpedition().discoveries, 2);
  const first = h.manager.withdrawExpedition();
  assert.equal(first.discoveries, 2);
  h.fire('vp:scene-ready', { sceneKey: 'archive' });
  h.enter();
  h.manager.recordDiscovery();
  assert.equal(h.manager.getActiveExpedition().discoveries, 0);
});

test('investigation completion requires conclusion and delivers one report', () => {
  const h = harness();
  h.enter();
  assert.equal(h.manager.markInvestigationComplete('case-01'), null);
  h.game.caseProgress['case-01'].lifecycle = 'CONCLUDE';
  assert.equal(h.manager.markInvestigationComplete('case-01'), null);
  h.game.resolutionValid = true;
  const record = h.manager.markInvestigationComplete('case-01');
  assert.equal(record.outcome, 'investigation-completed');
  assert.equal(h.manager.markInvestigationComplete('case-01'), null);
  h.fire('vp:scene-ready', { sceneKey: 'archive' });
  h.fire('vp:scene-ready', { sceneKey: 'archive' });
  assert.equal(h.seen('vp:expedition-report').length, 1);
});

test('continuous travel checkpoints bounded writes and flushes on pagehide and withdrawal', () => {
  const h = harness();
  h.enter();
  const before = h.writes;
  for (let i = 0; i < 100; i++) h.manager.recordTravel(0.1, { x: i / 10, y: 0, z: 0, floor: 'ground' });
  assert.equal(h.writes, before, 'movement stays in memory');
  h.clock.advance(5000);
  assert.equal(h.writes, before + 1, 'one coherent timed checkpoint');
  assert.ok(Math.abs(h.persisted().active.distance - 10) < 1e-8);
  h.manager.recordTravel(1, { x: 11, y: 0, z: 0 });
  h.fire('pagehide');
  assert.ok(Math.abs(h.persisted().active.distance - 11) < 1e-8);
  const restored = harness({ interrupted: h.persisted().active });
  assert.ok(Math.abs(restored.persisted().records[0].distance - 11) < 1e-8, 'checkpoint survives reload and interruption recovery');
  h.manager.recordTravel(1, { x: 12, y: 0, z: 0 });
  h.manager.withdrawExpedition();
  assert.ok(Math.abs(h.persisted().records[0].distance - 12) < 1e-8);
});

test('newly discovered documents are attributed once and not on a later visit', () => {
  const h = harness(); h.enter();
  h.game.evidence.doc = { id: 'doc', caseId: 'case-01', sourceType: 'PHYSICAL_DOCUMENT', epistemicState: 'OBSERVED' };
  h.manager.recordDiscovery(); h.manager.recordDiscovery();
  assert.equal(h.manager.getActiveExpedition().documents, 1);
  h.manager.withdrawExpedition(); h.fire('vp:scene-ready', { sceneKey: 'archive' }); h.enter();
  h.manager.recordDiscovery();
  assert.equal(h.manager.getActiveExpedition().documents, 0);
});

test('late and duplicate photograph events cannot affect another expedition', () => {
  const h = harness(); const first = h.enter();
  h.manager.recordPhotograph(first.id, 'plate'); h.manager.recordPhotograph(first.id, 'plate');
  assert.equal(h.manager.getActiveExpedition().photographs, 1);
  h.manager.withdrawExpedition(); h.fire('vp:scene-ready', { sceneKey: 'archive' });
  h.enter(); h.manager.recordPhotograph(first.id, 'late');
  assert.equal(h.manager.getActiveExpedition().photographs, 0);
});

test('continuous elevations do not become floor identities', () => {
  const h = harness(); h.enter();
  for (let i = 0; i < 10; i++) h.manager.recordTravel(1, { x: i, y: i / 10, z: 0, floor: i / 10 });
  h.manager.flushExpeditionTravel();
  assert.deepEqual(Array.from(h.manager.getActiveExpedition().areasVisited), []);
  assert.ok(h.manager.getActiveExpedition().route.every(sample => sample.floor === undefined));
  h.manager.recordTravel(1, { x: 11, y: 1, z: 0, floor: 'platform' });
  h.manager.flushExpeditionTravel();
  assert.deepEqual(Array.from(h.manager.getActiveExpedition().areasVisited), ['platform']);
});
