/**
 * Browser-free register checks using the real store, InputManager and component
 * handlers. Only DOM/React hook scheduling and storage are simulated; this does
 * not verify browser rendering, focus, pointer-lock acquisition or raycasting.
 * Run: node --test scripts/verification/verify-register.test.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import test from "node:test";
import ts from "typescript";

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL("../../", import.meta.url));
const source = (path) => readFileSync(resolve(root, path), "utf8");
const registerPath = "components/archive/ExpeditionRegister.tsx";

function fixture(number) {
  return {
    id: `fixture-${number}`, caseId: "case-01", caseName: "St. Elmo Lighthouse", number,
    startedAt: "2026-11-30T10:00:00Z", endedAt: "2026-11-30T10:02:00Z",
    durationMs: 120000, distance: 45, areasVisited: ["Lantern room"], discoveries: 3,
    documents: 1, photographs: 2, surveys: 1, incidents: [], injuries: [],
    maxFallDistance: 0, outcome: "voluntary-return", terminationReason: null,
    route: [], lastSafe: null,
  };
}

function harness() {
  const storage = new Map();
  const localStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key),
  };
  const window = new EventTarget();
  const document = Object.assign(new EventTarget(), {
    pointerLockElement: null, activeElement: null, hidden: false,
    exitPointerLock() {
      this.pointerLockElement = null;
      this.dispatchEvent(new Event("pointerlockchange"));
    },
  });
  const slots = [], effects = [], pending = [];
  let cursor = 0;
  const react = {
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = initial;
      return [slots[index], (next) => { slots[index] = next; }];
    },
    useRef(initial) {
      const index = cursor++;
      return slots[index] ??= { current: initial };
    },
    useEffect(setup, deps) {
      const index = cursor++, previous = effects[index];
      if (!previous || deps.some((value, i) => value !== previous.deps[i])) {
        pending.push(() => {
          previous?.cleanup?.();
          effects[index] = { deps, cleanup: setup() };
        });
      }
    },
  };
  const middleware = require("zustand/middleware");
  const cache = new Map();
  const overrides = {
    react,
    "@/components/shared/UnifiedLocomotion": { locomotionState: {} },
    "zustand/middleware": {
      ...middleware,
      persist: (initializer, options) => middleware.persist(initializer, {
        ...options, storage: middleware.createJSONStorage(() => localStorage),
      }),
    },
  };
  function load(path) {
    const absolute = resolve(root, path);
    if (cache.has(absolute)) return cache.get(absolute);
    const exports = {};
    cache.set(absolute, exports);
    const code = ts.transpileModule(readFileSync(absolute, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX },
    }).outputText;
    vm.runInNewContext(code, {
      exports, window, document, localStorage, Event, CustomEvent, HTMLElement: class {},
      setTimeout, clearTimeout,
      require(id) {
        if (Object.hasOwn(overrides, id)) return overrides[id];
        if (id.endsWith(".module.css")) return { default: {} };
        if (id.startsWith("@/")) return load(id.slice(2) + ".ts");
        if (id.startsWith(".")) return load(resolve(dirname(absolute), id + ".ts"));
        return require(id);
      },
    }, { filename: absolute });
    return exports;
  }
  const { useExpeditionStore } = load("lib/expedition/store.ts");
  const { inputManager } = load("lib/input/InputManager.ts");
  // Use the actual store singleton; substitute only React's subscription hook.
  overrides["@/lib/expedition/store"] = { useExpeditionStore: (selector) => selector(useExpeditionStore.getState()) };
  const Component = load(registerPath).default;
  const canvas = new EventTarget();
  inputManager.attachCanvas(canvas);
  document.pointerLockElement = canvas;
  inputManager.setContext("EXPLORATION");
  const render = () => {
    cursor = 0;
    const tree = Component();
    pending.splice(0).forEach((run) => run());
    return tree;
  };
  const fire = (type, detail) => window.dispatchEvent(new CustomEvent(type, { detail }));
  const key = (code) => window.dispatchEvent(Object.assign(new Event("keydown", { cancelable: true }), { code }));
  const unmount = () => {
    effects.forEach((effect) => effect?.cleanup?.());
    inputManager.attachCanvas(null);
  };
  render();
  const listen = (type, callback) => window.addEventListener(type, callback);
  return { store: useExpeditionStore, input: inputManager, storage, document, canvas, render, fire, key, unmount, listen };
}

function nodes(tree) {
  if (!tree || typeof tree !== "object") return [];
  return [tree, ...[tree.props?.children].flat(Infinity).flatMap(nodes)];
}
function button(tree, label) {
  const result = nodes(tree).find((node) => node.type === "button" && (
    node.props["aria-label"] === label || node.props.children === label
  ));
  assert.ok(result, `button exists: ${label}`);
  return result.props.onClick;
}

test("CRT and physical register import the same store; physical interaction is mounted", () => {
  for (const path of [registerPath, "components/archive/room/ArchiveCrtTerminal.tsx"]) {
    assert.match(source(path), /import\s*\{\s*useExpeditionStore\s*\}\s*from\s*["']@\/lib\/expedition\/store["']/);
  }
  assert.match(source("components/archive/ArchiveShell.tsx"), /<ExpeditionRegister\s*\/>/);
  assert.match(source("components/archive/corridor/ArchiveRecordsRoom.tsx"), /useRegisterInteractable\(registerRef, "archive-expedition-register"\)/);
  assert.match(source("components/archive/corridor/ArchiveRecordsRoom.tsx"), /new CustomEvent\("archive:expedition-register-open"\)/);
});

test("persisted finalized records drive selection and report detail by identity", (t) => {
  const h = harness(); t.after(h.unmount);
  h.store.getState().finalize(fixture(1));
  h.store.getState().finalize(fixture(2));
  h.store.getState().finalize(fixture(2));
  const persisted = JSON.parse(h.storage.get("vp.expedition.v1"));
  assert.equal(persisted.state.records.length, 2, "same record cannot duplicate in permanent collection");
  h.store.setState({ records: [] });
  h.storage.set("vp.expedition.v1", JSON.stringify(persisted));
  h.store.persist.rehydrate();
  assert.equal(h.store.getState().records.length, 2, "records survive persistence roundtrip");
  h.fire("archive:expedition-register-open");
  let tree = h.render();
  const entries = nodes(tree).filter((node) => node.type === "button" && "aria-pressed" in node.props);
  assert.equal(entries.length, 2);
  assert.equal(entries[0].props["aria-pressed"], true, "newest record selected initially");
  entries[1].props.onClick(); tree = h.render();
  const selected = nodes(tree).find((node) => typeof node.type === "function").props.record;
  assert.equal(selected, h.store.getState().records[0]);
  let report;
  h.listen("vp:open-expedition-record", (event) => { report = event.detail; });
  button(tree, "Review filed report")();
  assert.equal(report, selected, "report receives the exact selected persistent record");
});

test("opening suspends real gameplay input; close and Escape await a fresh lock", (t) => {
  const h = harness(); t.after(h.unmount);
  h.key("KeyW"); assert.equal(h.input.isDown("moveForward"), true);
  h.fire("archive:expedition-register-open");
  const tree = h.render();
  assert.equal(h.input.getContext(), "DOSSIER");
  assert.equal(h.document.pointerLockElement, null);
  assert.equal(h.input.canGameplayInput(), false);
  assert.equal(h.input.consumePressedRaw("moveForward"), false);
  button(tree, "Close expedition register")();
  assert.equal(h.render(), null);
  assert.equal(h.input.getContext(), "AWAITING_POINTER_LOCK");
  h.fire("archive:expedition-register-open"); h.render(); h.key("Escape");
  assert.equal(h.render(), null);
  assert.equal(h.input.getContext(), "AWAITING_POINTER_LOCK");
});

test("report handoff, external reports and stale callbacks cannot release report input", (t) => {
  const h = harness(); t.after(h.unmount);
  h.store.getState().finalize(fixture(1));
  h.fire("archive:expedition-register-open");
  const tree = h.render();
  const staleClose = button(tree, "Close expedition register");
  button(tree, "Review filed report")();
  staleClose(); h.key("Escape");
  assert.equal(h.input.getContext(), "DOSSIER");
  assert.equal(h.render(), null);
  for (const type of ["vp:open-expedition-record", "vp:expedition-report"]) {
    h.input.setContext("AWAITING_POINTER_LOCK");
    h.fire("archive:expedition-register-open"); h.render();
    h.fire(type, h.store.getState().records[0]);
    assert.equal(h.render(), null);
    assert.equal(h.input.getContext(), "DOSSIER");
  }
});

test("navigation and unmount clean up without overriding another input owner", () => {
  const h = harness();
  h.fire("archive:expedition-register-open"); h.render();
  h.input.setContext("TRANSITION"); assert.equal(h.render(), null);
  h.unmount(); assert.equal(h.input.getContext(), "TRANSITION");
  h.fire("archive:expedition-register-open"); assert.equal(h.render(), null);
  const owned = harness();
  owned.fire("archive:expedition-register-open"); owned.render(); owned.unmount();
  assert.equal(owned.input.getContext(), "AWAITING_POINTER_LOCK");
});
