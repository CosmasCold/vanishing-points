/** Nonbrowser handler harness: actual survey hook, InputManager and persisted
 * store; only React scheduling, DOM focus and portal mounting are simulated.
 * This checks handlers and suspension, not browser layout or pointer lock.
 * node --import ./scripts/verification/resolve-ts.mjs scripts/verification/verify-survey-ui.mjs
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const ts = require("typescript");
const jsx = require("react/jsx-runtime");
const memory = new Map();
// CSS modules are a build-time concern; resolve any class name to itself so the
// hook's own handlers and markup stay under test.
const cssModule = new Proxy({}, { get: (_, name) => String(name) });
globalThis.window = Object.assign(new EventTarget(), { localStorage: { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v), removeItem: (k) => memory.delete(k) } });
globalThis.localStorage = window.localStorage;
class FakeElement {
  constructor(tag = "div") { this.tag = tag; this.isConnected = true; }
  matches(selector) { return selector.split(", ").includes(this.tag); }
  focus() { document.activeElement = this; }
}
globalThis.HTMLElement = FakeElement;
globalThis.document = { body: new FakeElement(), activeElement: new FakeElement("button"), pointerLockElement: {}, exitPointerLock() { this.pointerLockElement = null; } };
const storeModule = await import("../../lib/expedition/store.ts");
const mapping = await import("../../lib/expedition/surveyMapping.ts");
function compile(relative, mocks) {
  const source = fs.readFileSync(new URL(relative, import.meta.url), "utf8");
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
  const mod = { exports: {} };
  new Function("require", "module", "exports", output)((id) => id in mocks ? mocks[id] : id.endsWith(".css") ? { __esModule: true, default: cssModule } : require(id), mod, mod.exports);
  return mod.exports;
}
const { inputManager } = compile("../../lib/input/InputManager.ts", { "@/components/shared/UnifiedLocomotion": { locomotionState: {} } });
let slots = [], cursor = 0, pending = [];
const react = {
  useCallback(callback, deps) {
    const index = cursor++, previous = slots[index];
    if (!previous || deps.some((value, i) => !Object.is(value, previous.deps[i]))) slots[index] = { value: callback, deps };
    return slots[index].value;
  },
  useState(initial) {
    const index = cursor++;
    if (!(index in slots)) slots[index] = { value: typeof initial === "function" ? initial() : initial };
    return [slots[index].value, (next) => { slots[index].value = typeof next === "function" ? next(slots[index].value) : next; }];
  },
  useRef(initial) {
    const index = cursor++;
    slots[index] ??= { value: { current: initial } };
    return slots[index].value;
  },
  useEffect(callback, deps) {
    const index = cursor++, previous = slots[index];
    if (!previous || deps.some((value, i) => !Object.is(value, previous.deps[i]))) {
      pending.push(() => { previous?.cleanup?.(); slots[index] = { deps, cleanup: callback() }; });
    }
  },
};
function Report() { return null; }
const { useExpeditionSurvey } = compile("../../components/shared/survey/useExpeditionSurvey.tsx", {
  react,
  "react-dom": { createPortal: (children) => jsx.jsx("portal", { children }) },
  "@/lib/expedition/store": { ...storeModule, useExpeditionStore: Object.assign((selector) => selector(storeModule.useExpeditionStore.getState()), storeModule.useExpeditionStore) },
  "@/lib/expedition/surveyMapping": mapping,
  "@/lib/input/InputManager": { inputManager },
});
const { default: ExpeditionOverlay } = compile("../../components/shared/ExpeditionOverlay.tsx", {
  react,
  "@/components/archive/ExpeditionIncidentRecord": { __esModule: true, default: Report },
  "./ArchiveRecoverySequence": { __esModule: true, default: () => null },
  "@/lib/input/InputManager": { inputManager },
  "@/lib/expedition/condition": { getCondition: () => ({ level: "normal", breath: 1 }), subscribeCondition: () => () => {}, conditionLabel: () => "Normal" },
  "@/lib/expedition/settings": { getExpeditionSettings: () => ({ showConditionIndicator: false }), subscribeExpeditionSettings: () => () => {} },
});
function walk(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value.flatMap(walk);
  return typeof value === "object" && value.props ? [value, ...walk(value.props.children)] : [];
}
function text(value) {
  if (Array.isArray(value)) return value.map(text).join("");
  return value?.props ? text(value.props.children) : typeof value === "string" || typeof value === "number" ? String(value) : "";
}
function event(key = "m", target = new FakeElement("input")) {
  return { key, code: key === "Escape" ? "Escape" : "KeyM", target, stopped: false, prevented: false, stopPropagation() { this.stopped = true; }, preventDefault() { this.prevented = true; } };
}
const { SurveyPlayerMarker } = compile("../../components/shared/survey/SurveyWidgets.tsx", { react });
assert(text(SurveyPlayerMarker({ pose: { x: 0, y: -8.1, feetY: -9.8, z: 0, yaw: 0, currentFloor: "B2 Crypt" } })).includes("B2 Crypt"), "basement marker must retain its actual floor label");
assert(!text(SurveyPlayerMarker({ pose: { x: 0, y: -8.1, feetY: -9.8, z: 0, yaw: 0 } })).includes("MINE"), "negative world Y alone must not invent a mine floor");
const sheets = {
  "case-02": "case02/sheet/FalkenruhSanatoriumSurvey.tsx",
  "case-08": "case08/sheet/VallencourtEstateSurvey.tsx",
  "case-09": "case09/sheet/HashimaIslandSheet.tsx",
  "case-12": "case12/sheet/KamenSurvey.tsx",
  "case-13": "case13/sheet/VeyrskSettlementSurvey.tsx",
  "case-14": "case14/sheet/VoronSiteSurvey.tsx",
  "case-15": "case15/sheet/KalyraSettlementSurvey.tsx",
};
for (const [caseId, sheet] of Object.entries(sheets)) {
  slots = []; cursor = 0; pending = [];
  inputManager.setContext("EXPLORATION"); document.pointerLockElement = {};
  const incident = { id: `${caseId}-incident`, x: 4.25, y: -6, z: -3.75, summary: "Recorded fall", classification: "moderate" };
  const historicalRoute = [{ t: 0, x: 1, y: -6, z: 1, floor: "-6" }, { t: 2000, x: 2, y: -6, z: 1, floor: "-6" }, { t: 4000, x: 2, y: 0, z: 1, floor: "0" }];
  const historical = { id: `${caseId}-expedition`, caseId, number: 2, startedAt: "2026-11-30", endedAt: "2026-11-30", route: historicalRoute, incidents: [incident] };
  const active = { ...historical, id: `${caseId}-active`, number: 3, endedAt: null, route: historicalRoute.slice(0, 2), incidents: [] };
  storeModule.useExpeditionStore.setState({ annotations: [], active, records: [historical] });
  const pose = { x: 4.25, y: -4.3, feetY: -6, z: -3.75, yaw: 0 };
  let result, overlay;
  function render() {
    // This test deliberately supplies its own deterministic hook scheduler.
    // eslint-disable-next-line react-hooks/rules-of-hooks
    cursor = 0; result = useExpeditionSurvey(caseId, pose, { elevation: -6 });
    overlay = ExpeditionOverlay();
    for (const element of walk([result.controls, overlay])) {
      if (typeof element.props.ref === "function") element.props.ref(new FakeElement());
      else if (element.props.ref) element.props.ref.current = new FakeElement();
    }
    const effects = pending; pending = []; effects.forEach((fn) => fn());
    return result;
  }
  function find(predicate) { const found = walk([result.controls, overlay]).find(predicate); assert(found, "control missing"); return found; }
  function button(label) { return find((e) => e.type === "button" && text(e) === label); }
  render(); render();
  assert.equal(inputManager.getContext(), "SURVEY"); assert.equal(document.pointerLockElement, null);
  assert.equal(inputManager.canGameplayInput(), false); assert.equal(inputManager.isDown("moveForward"), false);
  const source = fs.readFileSync(new URL(`../../components/${sheet}`, import.meta.url), "utf8");
  assert(source.includes(`useExpeditionSurvey("${caseId}", playerPose`));
  assert(source.includes("{expeditionSurvey.layer}")); assert(source.includes("{expeditionSurvey.controls}"));

  assert(walk(result.layer).some((e) => e.props["aria-label"] === "Expedition 3 route"));
  assert(!walk(result.layer).some((e) => e.props["aria-label"] === "Expedition 2 route"));
  find((e) => e.type === "label" && text(e).includes("Expedition 2")).props.children[0].props.onChange({ target: { checked: true } }); render();
  assert(walk(result.layer).some((e) => e.props["aria-label"] === "Expedition 2 route"));
  assert(walk(result.layer).some((e) => e.type === "title" && text(e) === "Expedition 2 start"));
  assert(!walk(result.layer).some((e) => e.type === "title" && text(e) === "Expedition 2 end"), "end marker on another floor leaked");
  find((e) => e.type === "label" && text(e).includes("Current route")).props.children[0].props.onChange({ target: { checked: false } }); render();
  assert(!walk(result.layer).some((e) => e.props["aria-label"] === "Expedition 3 route"));
  const floorOptions = walk(find((e) => e.props["aria-label"] === "Recorded elevation")).filter((e) => e.type === "option");
  assert.deepEqual(floorOptions.map((e) => e.props.value), ["", -6], "floor choices disclosed other architecture");

  button("Annotate current position").props.onClick(); render();
  find((e) => e.props["aria-label"] === "Annotation title").props.onChange({ target: { value: "Mark M stair" } });
  find((e) => e.props["aria-label"] === "Annotation text").props.onChange({ target: { value: "Optional field text" } });
  render(); find((e) => e.type === "form").props.onSubmit(event()); render();
  let annotation = storeModule.annotationsForCase(caseId)[0];
  assert.equal(annotation.title, "Mark M stair"); assert.equal(annotation.y, pose.feetY); assert.equal(annotation.z, pose.z);
  const typing = event(); find((e) => e.props["data-testid"] === "survey-expedition-controls").props.onKeyDownCapture(typing);
  assert(typing.stopped, "M typed in an annotation must not close the survey");
  assert.equal(inputManager.getContext(), "SURVEY");
  assert.equal(inputManager.canGameplayInput(), false);
  button("Edit note").props.onClick(); render();
  find((e) => e.props["aria-label"] === "Annotation title").props.onChange({ target: { value: "Edited stair" } });
  render(); find((e) => e.type === "form").props.onSubmit(event()); render();
  assert.equal(storeModule.annotationsForCase(caseId)[0].title, "Edited stair");
  button("Edit note").props.onClick(); render(); button("Cancel").props.onClick(); render();
  button("Delete note").props.onClick(); render(); assert.equal(storeModule.annotationsForCase(caseId).length, 0);
  const incidentMarker = walk(result.layer).find((e) => e.props.role === "button");
  incidentMarker.props.onClick(event()); render();
  const returnFocus = document.activeElement = new FakeElement("button");
  button("Open expedition report").props.onClick(); render();
  assert.equal(find((e) => e.type === Report).props.record, historical); assert.equal(inputManager.getContext(), "DOSSIER");
  assert.equal(inputManager.canGameplayInput(), false);
  const escape = new Event("keydown", { cancelable: true }); Object.assign(escape, { key: "Escape", code: "Escape" });
  window.dispatchEvent(escape); render();
  assert(escape.defaultPrevented); assert(!walk(overlay).some((e) => e.type === Report));
  assert.equal(document.activeElement, returnFocus); assert.equal(inputManager.getContext(), "SURVEY");
  button("Open expedition report").props.onClick(); render(); find((e) => e.type === Report).props.onClose(); render();
  assert.equal(inputManager.getContext(), "SURVEY");
  slots.forEach((slot) => slot?.cleanup?.());
  assert.equal(inputManager.getContext(), "AWAITING_POINTER_LOCK");
  assert.equal(inputManager.canGameplayInput(), false);
  console.log(`PASS ${caseId}: wiring, mount suspension, exact feet annotation CRUD, text-key isolation, report open/Escape/button close, safe unmount`);
}
console.log("7 survey UI handler harness cases passed (browser rendering not exercised)");
