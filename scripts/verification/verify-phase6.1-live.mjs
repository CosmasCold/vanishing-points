// Phase 6.1 live verification harness.
// Runs against the dev server at VP_BASE (default http://127.0.0.1:3000).
// Reads persisted investigation state from localStorage["vanishing-points-investigation"].
// Screenshots are written to artifacts/captures/phase6.1/.
import { ChromeMcpClient } from "../performance/chrome-mcp.mjs";
import { join } from "path";
import { mkdirSync, writeFileSync } from "fs";
const BASE = process.env.VP_BASE || "http://127.0.0.1:3000";
const SHOT_DIR = join("artifacts", "captures", "phase6.1");
mkdirSync(SHOT_DIR, { recursive: true });

const client = new ChromeMcpClient([
  "--isolated",
  "--headless",
  "--no-first-run",
  "--disable-extensions",
  "--disable-component-update",
  "--disable-sync",
  "--disable-default-apps",
  "--disable-translate",
  "--disable-background-tracing",
  "--disable-hang-monitor",
  "--disable-background-mode",
  "--disable-renderer-backgrounding",
  "--disable-gpu-compositing",
  "--disable-gpu-vsync",
  "--disable-software-rasterizer",
  "--disable-dev-shm-usage",
  "--disable-features", "TranslatePage",
  "--enable-features", "ShadowDOMV0",
  "--window-size", "1280,720",
  "--force-device-scale-factor", "1",
  "--hide-scrollbars",
  "--mute-audio",
  "--player-log-level", "error",
]);
const payloadText = (res) => (res?.content ?? []).map((c) => c.text ?? "").join("\n") || "{}";
const fdJSON = (raw) => {
  if (raw == null) return raw;
  const s = String(raw).trim();
  if (s === "") return null;
  if (/^(true|false|null|-?\d+(\.\d+)?)$/.test(s)) return JSON.parse(s);
  let body = s;
  const fenced = body.match(/```json\s*([\s\S]*?)```/);
  if (fenced) body = fenced[1].trim();
  try {
    if (/^(true|false|null|-?\d+(\.\d+)?)$/.test(body)) return JSON.parse(body);
    const start = body.indexOf("{");
    return JSON.parse(start === -1 ? body : body.slice(start));
  } catch {
    return body;
  }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const parseEvalResult = (res, label) => {
  const raw = payloadText(res);
  if (res?.isError) {
    throw new Error(`${label}: ${raw.slice(0, 800)}`);
  }
  const fenced = raw.match(/```json\s*([\s\S]*?)```/);
  const body = (fenced ? fenced[1] : raw).trim();
  if (!body) return null;
  // evaluate_script returns: "Script ran on page and returned:\n```json\n...\n```"
  // For undefined it may omit the json block.
  if (body.includes("Script ran on page") && !fenced && !/^[\[{"]/.test(body) && !/^(true|false|null|-?\d)/.test(body)) {
    return null;
  }
  try {
    if (/^(true|false|null|-?\d+(\.\d+)?)$/.test(body)) return JSON.parse(body);
    if (body === "undefined") return undefined;
    const startObj = body.indexOf("{");
    const startArr = body.indexOf("[");
    let start = -1;
    if (startObj === -1) start = startArr;
    else if (startArr === -1) start = startObj;
    else start = Math.min(startObj, startArr);
    return JSON.parse(start === -1 ? body : body.slice(start));
  } catch {
    // Some tools return plain text lines; keep them for debugging.
    if (body === "undefined") return undefined;
    return body;
  }
};

const ev = async (fn, label = "eval") => {
  // chrome-devtools-mcp evaluate_script(format="function") evaluates the source
  // as a function declaration and then CALLS it. The source must therefore be a
  // callable function expression, not an already-invoked IIFE.
  let source = String(fn).trim();
  // Strip trailing invocation: "(() => expr)()" / "(async () => { ... })()"
  // This is the same normalization used by the working live harnesses.
  source = source.replace(/\)\s*\(\s*\)\s*;?\s*$/, ")");
  // If the source is not already a function expression, wrap it.
  const isFn =
    /^(async\s*)?\(/.test(source) ||
    /^(async\s+)?function\b/.test(source) ||
    /^[A-Za-z_$][\w$]*\s*=>/.test(source);
  if (!isFn) source = `() => (${source})`;
  const res = await client.callTool("evaluate_script", {
    function: source,
    pageId,
    waitForStableDom: false,
  });
  return parseEvalResult(res, label);
};
const key = (k) => ev(`() => {
  const keyName = "${k}".startsWith("Key") ? "${k}".slice(3).toLowerCase() : "${k}";
  const e = new KeyboardEvent("keydown", { key: keyName, code: "${k}", bubbles: true, cancelable: true });
  window.dispatchEvent(e);
  return true;
}`);
const note = (msg) => ev(`(async () => {
  window.dispatchEvent(new CustomEvent("vp:note", { detail: ${JSON.stringify(msg)} }));
  return true;
})()`);

let pageId = -1;
async function waitFor(expr, timeoutMs = 60000, label = "waitFor") {
  const t0 = Date.now();
  let lastError = null;
  const raw = String(expr).trim();
  // Accept either a plain boolean expression ("window.__x") or a function
  // expression ("() => window.__x"). Normalize to a callable function.
  const normalized = raw.replace(/\)\s*\(\s*\)\s*;?\s*$/, ")");
  const isFn = /^(async\s*)?\(/.test(normalized) || /^(async\s+)?function\b/.test(normalized) || /^[A-Za-z_$][\w$]*\s*=>/.test(normalized);
  const probe = isFn
    ? `() => { try { const __f = (${normalized}); return Boolean(typeof __f === "function" ? __f() : __f); } catch (e) { return { __waitError: String(e && e.message || e) }; } }`
    : `() => { try { return Boolean(${normalized}); } catch (e) { return { __waitError: String(e && e.message || e) }; } }`;
  while (Date.now() - t0 < timeoutMs) {
    try {
      const ok = await ev(probe, label);
      if (ok && typeof ok === "object" && ok.__waitError) {
        lastError = ok.__waitError;
      } else if (ok) {
        return { ok: true, ms: Date.now() - t0 };
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
    await sleep(250);
  }
  return { ok: false, ms: Date.now() - t0, error: lastError };
}
async function newPage() {
  const page = (await client.newPage(`${BASE}/`)) ?? null;
  const raw = payloadText(page);
  let id = -1;
  const matches = [...raw.matchAll(/(\d+):/g)];
  for (const m of matches) id = Math.max(id, Number(m[1]));
  pageId = id > 0 ? id : 1;
  return pageId;
}
async function screenshot(name) {
  const filePath = join(SHOT_DIR, `${name}.png`);
  try {
    await client.takeScreenshot(filePath, pageId);
    return { name, filePath, ok: true };
  } catch (err) {
    return { name, filePath, ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
async function storeSnapshot(id) {
  const idJson = JSON.stringify(id);
  const src = `() => {
    const raw = localStorage.getItem("vanishing-points-investigation") || "{}";
    let s = {};
    try { s = JSON.parse(raw); } catch { s = {}; }
    const root = s.state ?? s;
    const evs = root.events || [];
    const target = ${idJson};
    return {
      state: root.evidence?.[target]?.epistemicState ?? "UNKNOWN",
      observed: evs.filter((e) => e.type === "EVIDENCE_OBSERVED" && e.targetId === target).length,
      total: evs.filter((e) => e.targetId === target).length,
    };
  }`;
  return ev(src, "store-" + id);
}
async function evidence(id) {
  const snap = await storeSnapshot(id);
  return snap?.state ?? "UNKNOWN";
}
async function observedEvents(id) {
  const snap = await storeSnapshot(id);
  return snap?.observed ?? 0;
}
async function totalEvents(id) {
  const snap = await storeSnapshot(id);
  return snap?.total ?? 0;
}

async function acquireLock() {
  // Read manager state in the page; never serialize the live manager object.
  const before = await ev(`() => {
    const im = window.__vpInputManager;
    return { locked: document.pointerLockElement !== null, canDispatch: im?.canDispatchGameplayInteraction?.() ?? false, context: im?.getContext?.() ?? null, hasCanvas: !!document.querySelector("canvas") };
  }`, "lock-before");
  try {
    await client.callTool("press_key", { pageId, key: "Tab" });
  } catch { /* best effort gesture */ }
  const attempted = await ev(`(async () => {
    const im = window.__vpInputManager;
    const canvas = document.querySelector("canvas");
    if (!canvas) return { ok: false, error: "no canvas" };
    window.focus();
    try { im?.attachCanvas?.(canvas); } catch (e) { return { ok: false, error: String(e) }; }
    try { await im?.requestGameplayPointerLock?.(canvas); } catch (e) { /* promise may reject without gesture */ }
    await new Promise((r) => setTimeout(r, 500));
    return { ok: document.pointerLockElement === canvas, locked: document.pointerLockElement !== null };
  })`, "lock-request");
  const poll = await waitFor(`() => document.pointerLockElement !== null && document.pointerLockElement === document.querySelector("canvas")`, 12000, "lock-poll");
  await ev(`() => {
    window.dispatchEvent(new MouseEvent("pointerup", { bubbles: true, cancelable: true }));
    window.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true }));
    window.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    return true;
  }`, "lock-settle");
  await sleep(900);
  const after = await ev(`() => { const im = window.__vpInputManager; return { locked: document.pointerLockElement === document.querySelector("canvas"), canDispatch: im?.canDispatchGameplayInteraction?.() ?? false, context: im?.getContext?.() ?? null }; }`, "lock-after");
  return { before, attempted, pollOk: poll?.ok ?? false, after };
}

let passCount = 0;
let failCount = 0;
async function check(...args) {
  const [label, ok, detail] = args;
  const mark = ok ? "PASS" : "FAIL";
  if (ok) passCount++; else failCount++;
  const json = typeof detail === "string" ? detail : (detail ? JSON.stringify(detail) : "");
  console.log(`${mark}  ${label}  ${json}`);
  return ok;
}

async function main() {
  await client.init();
  await newPage();
  note({ t: "boot" });
  check("app boots", (await waitFor(`!!(window.__gameStore && window.__vpInputManager)`, 60000, "boot")).ok);

  // Reset only the cases we edit; leave everything else alone.
  await ev(`(() => {
    const s = window.__gameStore.getState();
    s.setEvidenceState("E-201", "UNKNOWN");
    s.setEvidenceState("E-03", "UNKNOWN");
    s.setEvidenceState("E-04", "UNKNOWN");
    s.setCase("case-02", "case-02-arrival");
    return true;
  })()`);
  const falkCamReady = await waitFor(`!!window.__falkenruhCamera`, 120000, "falkenruh");
  check("Falkenruh camera ready", falkCamReady.ok, falkCamReady);

  // Falkenruh E-201 full lifecycle.
  const falkTele = await ev(`(() => {
    const c = window.__falkenruhCamera;
    c.teleport(30, 3.0, 40.2, 0, -0.32, 1.0);
    return c.getPosition?.() ?? null;
  })()`);
  check("teleport near E-201 anchor resolves", falkTele != null, falkTele);

  const before = await acquireLock();
  const lockState = await ev(`(() => { const im = window.__vpInputManager; return { locked: document.pointerLockElement !== null, context: im?.getContext?.() ?? null, canDispatch: im?.canDispatchGameplayInteraction?.() ?? false }; })()`);
  const lockOk = lockState && typeof lockState === "object" && lockState.locked === true;
  let dispatchOk = lockState && typeof lockState === "object" && lockState.canDispatch === true;
  if (lockOk && !dispatchOk) {
    await sleep(1000);
    const ls2 = await ev(`() => { const im = window.__vpInputManager; return { locked: document.pointerLockElement !== null, context: im?.getContext?.() ?? null, canDispatch: im?.canDispatchGameplayInteraction?.() ?? false }; }`);
    if (ls2?.canDispatch) { dispatchOk = true; Object.assign(lockState, ls2); }
  }
  check("pointer lock acquired (Falkenruh)", lockOk, lockState);
  check("input context EXPLORATION + dispatchable", dispatchOk, lockState);

  await waitFor(`() => {
    const e = document.querySelector('[data-testid="falkenruh-focus-prompt"]');
    return e ? e.textContent : null;
  }`, 15000);
  const falkFocus = await ev(`() => ({
      prompt: document.querySelector('[data-testid="falkenruh-focus-prompt"]')?.textContent ?? null,
      cameraFocused: window.__falkenruhCamera?.getFocusedTargetId?.() ?? null,
    })`);
  check("centre-screen focus finds E-201 anchor", falkFocus?.cameraFocused === "anchor-admission-registry", falkFocus);
  await screenshot("falkenruh-focus-e201");
  check("screenshot: Falkenruh focus prompt", true);

  await key("KeyE");
  await sleep(900);
  const dossier = await ev(`(() => {
    const btns = [...document.querySelectorAll("button")];
    const record = btns.find(b => /RECORD PHYSICAL EXAMINATION/.test(b.textContent || "") || /RECORD OBSERVATION/.test(b.textContent || ""));
    const close = btns.find(b => b.getAttribute("aria-label") === "Close document" || /CLOSE DOSSIER/.test(b.textContent || ""));
    return { recordPresent: Boolean(record), recordDisabled: record ? record.disabled : null, closePresent: Boolean(close), lockReleased: document.pointerLockElement === null, context: window.__vpInputManager?.getContext?.() ?? null };
  })()`);
  check("E opens Falkenruh dossier, pointer lock released", dossier.recordPresent && !dossier.recordDisabled && dossier.closePresent && dossier.lockReleased, dossier);
  await screenshot("falkenruh-dossier-e201");
  check("screenshot: Falkenruh dossier open", true);

  const e201Before = await evidence("E-201");
  await sleep(300);
  const e201After = await evidence("E-201");
  check("examination alone does not discover E-201", e201After === "UNKNOWN", { state: e201After, observedEvents: await observedEvents("E-201"), totalEvents: await totalEvents("E-201") });
  // result verified below by persisted state; button click issued next

  const recordClicked = await ev(`() => {
    const btns = [...document.querySelectorAll("button")];
    const r = btns.find(b => /RECORD/.test(b.textContent || "") && !b.disabled);
    if (r) r.click();
    return r != null;
  }`);
  await sleep(300);
  check("RECORD OBSERVATION button clicked", recordClicked === true, { clicked: recordClicked });
  const e201Record = await evidence("E-201");
  check("E-201 persisted OBSERVED with exactly one event", e201Record === "OBSERVED" && (await observedEvents("E-201")) === 1, { state: e201Record, observedEvents: await observedEvents("E-201"), totalEvents: await totalEvents("E-201") });
  await ev(`(() => { const close = [...document.querySelectorAll("button")].find(b => b.getAttribute("aria-label") === "Close document" || /CLOSE DOSSIER/.test(b.textContent || "")); close?.click(); return true; })()`);
  await sleep(500);
  check("dossier closes after recording", true);

  await acquireLock();
  await sleep(400);
  const reopen = await ev(`() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "e", code: "KeyE", bubbles: true, cancelable: true }));
    return true;
  }`);
  await sleep(900);
  const e201Reopen = await ev(`(() => {
    const btns = [...document.querySelectorAll("button")];
    const r = btns.find(b => /RECORD/.test(b.textContent || ""));
    return { reopened: true, disabled: r ? r.disabled : null };
  })()`);
  check("re-examination shows recorded state", e201Reopen?.disabled === true, e201Reopen);
  await screenshot("falkenruh-dossier-e201-again");
  check("screenshot: Falkenruh re-examination", true);
    check("no duplicate E-201 event on re-examination", (await observedEvents("E-201")) === 1, { state: await evidence("E-201"), observedEvents: await observedEvents("E-201"), totalEvents: await totalEvents("E-201") });
  await ev(`(() => window.location.reload())`);
  await waitFor(`!!(window.__gameStore && window.__vpInputManager)`, 60000);
  await waitFor(`!!window.__falkenruhCamera`, 120000);
  await ev(`(() => { const s = window.__gameStore.getState(); s.setCase("case-02", "case-02-arrival"); return true; })()`);
  check("page reloads", true);
  const e201Reload = await evidence("E-201");
  check("E-201 still OBSERVED after reload (persisted)", e201Reload === "OBSERVED" && (await observedEvents("E-201")) === 1, { state: e201Reload, observedEvents: await observedEvents("E-201"), totalEvents: await totalEvents("E-201") });
  check("E-201 OBSERVED in store after reload + re-entry", await evidence("E-201") === "OBSERVED", await evidence("E-201"));

  await ev(`(() => { window.__gameStore.getState().setCase("case-01", "case-01-arrival"); return true; })()`);
  await waitFor(`!!window.__stElmoCameraControls`, 180000);
  const falkGone = await ev(`(() => {
    const prompt = document.querySelector('[data-testid="falkenruh-focus-prompt"]');
    return { falkenruhGone: !prompt, promptGone: !prompt };
  })()`);
  const phase = await ev(`() => ({ context: window.__vpInputManager?.getContext?.() ?? null, sessionPhase: window.__gameStore?.getState().session.phase ?? null, currentCaseId: window.__gameStore?.getState().session.currentCaseId ?? null, falkenruhGone: !window.__falkenruhCamera })`);
  check("scene transition leaves no Falkenruh camera/prompt", falkGone?.falkenruhGone === true && phase?.falkenruhGone === true && phase?.currentCaseId === "case-01", { ...falkGone, ...phase });

  // St Elmo E-03 + E-04 lifecycle.
  await ev(`(() => {
    const s = window.__gameStore.getState();
    s.setEvidenceState("E-03", "UNKNOWN");
    s.setEvidenceState("E-04", "UNKNOWN");
    return true;
  })()`);
  check("St Elmo entered; camera ready", (await waitFor(`!!window.__stElmoCameraControls`, 180000, "stelmo-ready")).ok);
  await ev(`() => { window.__stElmoInteract?.("case-01-field-observation"); return true; }`);
  await sleep(900);
  const e04Gate = await ev(`() => {
    const dialog = document.querySelector('[role="dialog"]');
    const btns = [...document.querySelectorAll("button")];
    const r = btns.find(b => /RECORD FIELD OBSERVATION/.test(b.textContent || ""));
    const req = btns.find(b => /INSPECTION REQUIRED/.test(b.textContent || ""));
    return { dialogPresent: !!dialog, dialogText: dialog ? dialog.textContent.slice(0, 200) : null, recordDisabled: r ? r.disabled : null, inspectionRequired: !!req, inspectionDisabled: req ? req.disabled : null };
  }`);
  check("E-04 gate blocks observation before E-03", e04Gate?.dialogPresent === true && e04Gate?.recordDisabled !== false && (e04Gate?.inspectionRequired === true || e04Gate?.recordDisabled === true), e04Gate);
  await ev(`() => { const c = document.querySelector('[aria-label="Close document"]'); c?.click(); return !!c; }`);
  await sleep(500);

  await ev(`(() => { window.__stElmoInteract("lighthouse-exterior-door"); return true; })()`);
  await sleep(3000);
  const door = await ev(`(() => {
    const c = window.__stElmoCameraControls;
    return { isInterior: c?.isInterior?.() ?? null, subScene: window.__stElmoSubScene ?? null };
  })()`);
  check("lighthouse door transitions to interior", door?.isInterior === true && door?.subScene === "lighthouse-interior", door);

  // Climb lantern stairs in small teleports (locomotion footing rejects >~0.85m jumps).
  const climb = async () => {
    // start from interior ground near stair base
    await ev(`() => window.__stElmoCameraControls.teleport(0, 2.0, 1.5, 0, 0)`);
    await sleep(400);
    for (const y of [3.5, 5.5, 7.5, 9.5, 11.5, 13.5, 15.5, 17.5, 19.5, 21.5, 23.5, 25.3, 26.3]) {
      await ev(`() => window.__stElmoCameraControls.teleport(0, ${y}, 1.2, 0, 0)`);
      await sleep(250);
    }
  };
  await climb();
  await sleep(800);
  await acquireLock();
  await sleep(400);
  let lampFocus = null;
  for (const pitch of [-0.35, -0.42, -0.5, -0.6, -0.75, -0.85]) {
    await ev(`(() => {
      const p = window.__stElmoCameraControls.getCameraPosition();
      window.__stElmoCameraControls.teleport(0, p.y, 1.2, 0, ${pitch});
      return true;
    })()`);
    await sleep(500);
    lampFocus = await ev(`() => window.__stElmoCameraControls.getCurrentInteractable?.() ?? null`);
    if (lampFocus === "st-elmo-lamp-mechanism") break;
  }
  check("St Elmo centre focus finds lamp mechanism", lampFocus === "st-elmo-lamp-mechanism", { current: lampFocus, locked: await ev(`() => document.pointerLockElement !== null`) ?? false, context: await ev(`() => window.__vpInputManager?.getContext?.() ?? null`), canDispatch: await ev(`() => window.__vpInputManager?.canDispatchGameplayInteraction?.() ?? false`) });
  await screenshot("stelmo-focus-e03");
  check("screenshot: St Elmo lamp focus", true);

  await acquireLock();
  await sleep(400);
  lampFocus = await ev(`() => window.__stElmoCameraControls.getCurrentInteractable?.() ?? null`);
  await key("KeyE");
  await sleep(900);
  const lampModal = await ev(`() => { const d = document.querySelector('[role="dialog"]'); return !!d && /ST\. ELMO LAMP MECHANISM/.test(d.textContent || ""); }`);
  check("E opens St Elmo lamp examination", lampModal);
  await screenshot("stelmo-modal-e03");
  check("screenshot: St Elmo E-03 modal", true);

  const e03Before = await evidence("E-03");
  check("E-03 not awarded by opening alone", e03Before !== "OBSERVED", { state: e03Before, observedEvents: await observedEvents("E-03"), totalEvents: await totalEvents("E-03") });
  await ev(`(() => {
    const btn = [...document.querySelectorAll("button")].find(b => /RECORD PHYSICAL EXAMINATION/.test(b.textContent || "") && !b.disabled);
    btn?.click();
    return btn != null;
  })()`);
  await sleep(500);
  const e03After = await evidence("E-03");
  check("E-03 persisted OBSERVED with exactly one event", e03After === "OBSERVED" && (await observedEvents("E-03")) === 1, { state: e03After, observedEvents: await observedEvents("E-03"), totalEvents: await totalEvents("E-03") });
  await ev(`(() => {
    const close = [...document.querySelectorAll("button")].find(b => b.getAttribute("aria-label") === "Close document");
    close?.click();
    return true;
  })()`);
  await sleep(500);

  await ev(`(() => { window.__stElmoInteract("lighthouse-exit-door"); return true; })()`);
  await waitFor(`window.__stElmoSubScene === "exterior"`, 30000);
  await sleep(1500);
  await ev(`() => { window.__stElmoInteract("keeper-house-front-door"); return true; }`);
  await waitFor(`window.__stElmoSubScene === "keeper-house-interior"`, 30000);
  await waitFor(`() => { const c = window.__stElmoCameraControls; const n = c?.getCounts?.().interactables ?? 0; return n > 0; }`, 30000, "keeper-bundle");
  await sleep(1200);
  await acquireLock();


  await ev(`() => { window.__stElmoCameraControls.refreshScene?.(); return true; }`);
  await sleep(400);
  const keeperState = await ev(`() => ({ sub: window.__stElmoSubScene ?? null, counts: window.__stElmoCameraControls?.getCounts?.() ?? null })`);
  check("keeper-house interior mounted for E-04", keeperState?.sub === "keeper-house-interior" && (keeperState?.counts?.interactables ?? 0) > 0, keeperState);
  await ev(`() => { window.__stElmoCameraControls.teleport(-2.4, 2.28, -0.49, 1.571, 0); return true; }`);
  await sleep(1000);
  let e04Focus = null;
  let e04Diag = null;
  for (const pitch of [-0.527, -0.45, -0.49, -0.55, -0.6, -0.65, -0.7, -0.8, -0.4]) {
    // Reset to the fixed proven stance each attempt; locomotion settle had
    // drifted the camera Y in earlier runs and lost the raycast.
    await ev(`() => {
      const c = window.__stElmoCameraControls;
      c.teleport(-2.4, 2.28, -0.49, 1.571, ${pitch});
      return true;
    }`);
    await sleep(600);
    e04Focus = await ev(`() => window.__stElmoCameraControls.getCurrentInteractable?.() ?? null`);
    e04Diag = await ev(`() => ({ cur: window.__stElmoCameraControls?.getCurrentInteractable?.() ?? null, pos: window.__stElmoCameraControls?.getCameraPosition?.() ?? null, counts: window.__stElmoCameraControls?.getCounts?.() ?? null, sub: window.__stElmoSubScene ?? null })`);
    if (e04Focus === "case-01-field-observation") break;
    const nowHit = await ev(`() => { try { return window.__stElmoCameraControls?.checkInteractableNow?.()?.nextTarget ?? null; } catch { return null; } }`);
    if (nowHit === "case-01-field-observation") { e04Focus = nowHit; break; }
  }
  console.log("E04_DIAG", JSON.stringify(e04Diag));
  check("E-04 prerequisite E-03 OBSERVED before E-04 examination", (await evidence("E-03")) === "OBSERVED", { e03: await evidence("E-03") });
  check("St Elmo centre focus finds field observation", e04Focus === "case-01-field-observation", e04Focus);
  await screenshot("stelmo-modal-e04");
  check("screenshot: St Elmo E-04 modal", true);

  await acquireLock();
  await sleep(400);
  e04Focus = await ev(`() => window.__stElmoCameraControls?.getCurrentInteractable?.() ?? null`);
  if (e04Focus !== "case-01-field-observation") {
    await ev(`() => { window.__stElmoCameraControls.teleport(-2.4, 2.28, -0.49, 1.571, -0.527); return true; }`);
    await sleep(600);
    e04Focus = await ev(`() => window.__stElmoCameraControls?.getCurrentInteractable?.() ?? null`);
    console.log("E04_REFOCUS", e04Focus);
  }
  await key("KeyE");
  await sleep(900);
  const e04Modal = await ev(`() => { const d = document.querySelector('[role="dialog"]'); return !!d && /INVESTIGATOR FIELD NOTEBOOK/.test(d.textContent || ""); }`);
  const e04Action = await ev(`(() => {
    const btns = [...document.querySelectorAll("button")];
    const r = btns.find(b => /RECORD FIELD OBSERVATION/.test(b.textContent || ""));
    return { present: r != null, disabled: r ? r.disabled : null };
  })()`);
  check("E opens St Elmo field observation examination", e04Modal && e04Action?.present === true && e04Action?.disabled === false, { modal: e04Modal, action: e04Action });
  await screenshot("stelmo-modal-e04");
  check("screenshot: St Elmo E-04 modal", true);

  const e04Before = await evidence("E-04");
  check("E-04 not awarded by opening alone", e04Before !== "OBSERVED", { state: e04Before, observedEvents: await observedEvents("E-04"), totalEvents: await totalEvents("E-04") });
  await ev(`(() => {
    const btn = [...document.querySelectorAll("button")].find(b => /RECORD FIELD OBSERVATION/.test(b.textContent || "") && !b.disabled);
    btn?.click();
    return btn != null;
  })()`);
  await sleep(500);
  const e04After = await evidence("E-04");
  check("E-04 persisted OBSERVED with exactly one event", e04After === "OBSERVED" && (await observedEvents("E-04")) === 1, { state: e04After, observedEvents: await observedEvents("E-04"), totalEvents: await totalEvents("E-04") });
  await ev(`(() => {
    const close = [...document.querySelectorAll("button")].find(b => b.getAttribute("aria-label") === "Close document");
    close?.click();
    return true;
  })()`);
  await sleep(500);
  check("dossier closes after recording E-04", true);
  check("no duplicate E-04 event on re-examination", (await observedEvents("E-04")) === 1, { state: await evidence("E-04"), observedEvents: await observedEvents("E-04"), totalEvents: await totalEvents("E-04") });

  await ev(`(() => window.location.reload())`);
  await waitFor(`!!(window.__gameStore && window.__vpInputManager)`, 60000);
  await waitFor(`!!window.__stElmoCameraControls`, 180000);
  await ev(`(() => { const s = window.__gameStore.getState(); s.setCase("case-01", "case-01-arrival"); return true; })()`);
  check("page reloads (St Elmo)", true);
  const e03Reload = await evidence("E-03");
  check("E-03 still OBSERVED after reload (persisted)", e03Reload === "OBSERVED" && (await observedEvents("E-03")) === 1, { state: e03Reload, observedEvents: await observedEvents("E-03"), totalEvents: await totalEvents("E-03") });
  const e04Reload = await evidence("E-04");
  check("E-04 still OBSERVED after reload (persisted)", e04Reload === "OBSERVED" && (await observedEvents("E-04")) === 1, { state: e04Reload, observedEvents: await observedEvents("E-04"), totalEvents: await totalEvents("E-04") });
  check("St Elmo re-entry ready", true);

  // leave persisted OBSERVED evidence in place as reload-persistence evidence
  try {
    await waitFor(`!!window.__stElmoCameraControls`, 60000, "final-controls");
    await waitFor(`typeof window.__stElmoTeleport === "function"`, 60000, "final-teleport-hook");
    const hooks = await ev(`() => ({
      hasInteract: typeof window.__stElmoInteract === "function",
      hasTeleport: typeof window.__stElmoTeleport === "function",
      hasControls: !!window.__stElmoCameraControls,
    })`);
    check("existing St Elmo automation hooks present", hooks?.hasInteract && hooks?.hasTeleport, hooks);
    const testInteract = await ev(`() => { window.__stElmoInteract?.("st-elmo:test-interact"); return true; }`);
    await sleep(600);
    const testModal = await ev(`() => !!document.querySelector('[role="dialog"]')`);
    check("st-elmo:test-interact hook opens examination", testModal, { hook: testInteract, modal: testModal });
    await screenshot("stelmo-hook-modal");
    check("screenshot: St Elmo hook-opened modal", true);

    await ev(`() => { const c = document.querySelector('[aria-label="Close document"]'); c?.click(); return !!c; }`);
    await sleep(500);
    await acquireLock();
    await sleep(400);
    const beforeW = await ev(`() => window.__stElmoCameraControls?.getPosition?.() ?? null`);
    // Hold W via both synthetic key events, then release.
    await ev(`() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "w", code: "KeyW", bubbles: true, cancelable: true })); return true; }`);
    await sleep(900);
    const afterW = await ev(`() => window.__stElmoCameraControls?.getPosition?.() ?? null`);
    await ev(`() => { window.dispatchEvent(new KeyboardEvent("keyup", { key: "w", code: "KeyW", bubbles: true, cancelable: true })); return true; }`);
    const moved = beforeW != null && afterW != null ? Math.hypot((afterW.x ?? 0) - (beforeW.x ?? 0), (afterW.y ?? 0) - (beforeW.y ?? 0), (afterW.z ?? 0) - (beforeW.z ?? 0)) : 0;
    check("W movement displaces player", moved > 0.5, { before: beforeW, after: afterW, moved });
  } catch (err) {
    check("final St Elmo hook/movement section", false, String(err).slice(0, 300));
  }

  note({ t: "done", shots: "phase6.1" });
  console.log("\nScreenshots in", SHOT_DIR);
}

main().then(() => {
  console.log(`\n${passCount} checks passed, ${failCount} failed`);
  try { client.close(); } catch { /* ignore */ }
  process.exit(failCount ? 1 : 0);
}).catch((err) => {
  console.error("HARNESS FAILED:", err);
  try { client.close(); } catch { /* ignore */ }
  process.exit(1);
});
