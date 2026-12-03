// Headless verification of the shared input/control architecture.
// Drives the real app (Next dev server) through the project's chrome-devtools
// MCP client: trusted key/clicks for pointer lock and terminal interaction, plus
// in-page probes for context gating, listener accounting and Borovsko swimming.
//
// Usage: node scripts/verification/verify-input-architecture.mjs
import { ChromeMcpClient } from "../performance/chrome-mcp.mjs";

const BASE = process.env.VP_BASE || "http://127.0.0.1:3000";
const client = new ChromeMcpClient([
  "--isolated",
  "--headless",
  "--viewport=1280x720",
  "--no-usage-statistics",
  "--no-performance-crux",
]);

const payloadText = (res) =>
  (res.content ?? []).filter((i) => i.type === "text").map((i) => i.text).join("\n");

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: !!ok, detail });
  const extra = detail === undefined ? "" : `  ${JSON.stringify(detail).slice(0, 400)}`;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra}`);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  await client.init();
  const page = await client.newPage(`${BASE}/`);
  const pageText = payloadText(page);
  const ids = [...pageText.matchAll(/(\d+):/g)].map((m) => Number(m[1]));
  const pageId = ids.length ? Math.max(...ids) : 1;

  async function evaluate(fn, label = "eval") {
    // The tool evaluates a function source, so drop the invocation parentheses.
    const source = String(fn).trim().replace(/\)\s*\(\)$/, ")");
    const res = await client.callTool("evaluate_script", {
      function: source,
      pageId,
      waitForStableDom: false,
    });
    const raw = payloadText(res);
    if (res.isError) throw new Error(`${label}: ${raw.slice(0, 600)}`);
    // Results come back as a fenced json block.
    const fenced = raw.match(/```json\s*([\s\S]*?)```/);
    const body = fenced ? fenced[1] : raw;
    const start = body.indexOf("{");
    if (start === -1) return body.trim();
    try {
      return JSON.parse(body.slice(start));
    } catch {
      return body.trim();
    }
  }

  async function press(key) {
    await client.callTool("press_key", { pageId, key });
    await sleep(120);
  }

  /** Trusted gesture (keypress) followed immediately by a pointer-lock request. */
  async function acquireLock(attempts = 3) {
    let last = null;
    for (let i = 0; i < attempts; i++) {
      await client.callTool("press_key", { pageId, key: "Tab" });
      last = await evaluate(
        `(async () => {
          const canvas = document.querySelector("canvas");
          window.focus();
          try { await canvas.requestPointerLock(); } catch (err) { return { error: String(err) }; }
          await new Promise((r) => setTimeout(r, 400));
          return { locked: document.pointerLockElement === canvas };
        })()`,
        "acquireLock",
      );
      if (last?.locked) return last;
      await sleep(500);
    }
    return last;
  }

  /** Poll from Node until the terminal animates back to idle. */
  async function waitTerminalIdle(timeoutMs = 12000) {
    const t0 = Date.now();
    let state = null;
    while (Date.now() - t0 < timeoutMs) {
      state = await evaluate(
        `(() => ({ phase: window.__archiveCameraControls.getInteractionState().terminal, ctx: window.__vpInputManager.getContext(), locked: !!document.pointerLockElement }))()`,
        "terminalState",
      );
      if (state.phase === "idle") return state;
      await sleep(400);
    }
    return state;
  }

  // ---- boot ----------------------------------------------------------------
  const boot = await evaluate(
    `(async () => {
      for (let i = 0; i < 240 && !(window.__gameStore && window.__vpInputManager); i++) {
        await new Promise((r) => setTimeout(r, 100));
      }
      // Software-rendered headless frames can be slow to start; sample until the
      // loop has clearly ticked rather than grading the moment of first paint.
      let frames = 0;
      const t0 = performance.now();
      await new Promise((resolve) => {
        const tick = () => {
          frames++;
          frames > 6 || performance.now() - t0 > 3000 ? resolve() : requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        setTimeout(resolve, 3500);
      });
      return { store: !!window.__gameStore, im: !!window.__vpInputManager, frames, hidden: document.hidden };
    })()`,
    "boot",
  );
  check("app boots and renders frames headlessly", boot.store && boot.im && boot.frames > 5, boot);

  const entered = await evaluate(
    `(() => {
      const btn = [...document.querySelectorAll("button")].find((b) => /Enter Investigation/i.test(b.getAttribute("aria-label") || b.textContent || ""));
      btn?.click();
      return { clicked: !!btn };
    })()`,
    "enter",
  );
  check("enters the archive", entered.clicked, entered);

  // Poll from Node: a single multi-minute in-page wait trips the CDP timeout.
  const readyStart = Date.now();
  let ready = { ready: false };
  while (Date.now() - readyStart < 330000) {
    ready = await evaluate(
      `(() => ({ ready: window.__archiveReady === true, state: window.__archiveLifecycleState }))()`,
      "archiveReady",
    );
    if (ready.ready) break;
    await sleep(3000);
  }
  ready = { ...ready, ms: Date.now() - readyStart };
  check("archive becomes playable", ready.ready, ready);
  if (!ready.ready) {
    console.log(`\n0/${results.length} failed at archive load`);
    return;
  }

  // ---- position the player facing the CRT terminal --------------------------
  const placed = await evaluate(
    `(async () => {
      const c = window.__archiveCameraControls;
      const scene = window.__archiveScene;
      const terminal = scene?.getObjectByName?.("archive-terminal");
      if (!c || !terminal) return { ok: false, hasControls: !!c, hasTerminal: !!terminal };
      const p = new (terminal.position.constructor)();
      terminal.getWorldPosition(p);
      // The interaction proxy is a box centred above the terminal group origin.
      let proxy = null;
      terminal.traverse((o) => {
        if (!proxy && o.isMesh && o.geometry?.parameters?.height && o.userData?.interactable === "archive-terminal") proxy = o;
      });
      const center = new (terminal.position.constructor)();
      (proxy ?? terminal).getWorldPosition(center);
      const eye = 0.85;
      const radii = [1.2, 1.0, 1.5, 0.9, 1.9];
      for (const r of radii) {
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const x = center.x + Math.sin(a) * r;
          const z = center.z + Math.cos(a) * r;
          // Camera forward is (-sin yaw, -cos yaw); aim it at the proxy centre.
          const yaw = Math.atan2(x - center.x, z - center.z);
          const pitchMag = Math.atan2(center.y - eye, r);
          for (const pitch of [pitchMag, -pitchMag, 0]) {
            c.teleport(x, eye, z, yaw, pitch);
            await new Promise((res) => setTimeout(res, 140));
            if (c.getCurrentInteractable() === "archive-terminal") {
              return { ok: true, radius: r, yaw, pitch, pos: c.getPosition(), target: { x: center.x, y: center.y, z: center.z } };
            }
          }
        }
      }
      return { ok: false, target: { x: p.x, y: p.y, z: p.z }, interactable: c.getCurrentInteractable() };
    })()`,
    "placeAtTerminal",
  );
  check("player can stand at the terminal crosshair", placed.ok === true, placed);
  if (!placed.ok) return;

  const initial = await evaluate(
    `(() => {
      const c = window.__archiveCameraControls;
      return { terminal: c.getInteractionState().terminal, ctx: window.__vpInputManager.getContext(), locked: !!document.pointerLockElement };
    })()`,
    "initial",
  );

  // ---- TEST A: acquiring pointer lock must not open the terminal ------------
  const lock = await acquireLock();
  await sleep(500);
  const afterLock = await evaluate(
    `(() => {
      const c = window.__archiveCameraControls;
      return {
        locked: !!document.pointerLockElement,
        terminal: c.getInteractionState().terminal,
        ctx: window.__vpInputManager.getContext(),
        interactable: c.getCurrentInteractable(),
      };
    })()`,
    "afterLock",
  );
  check("pointer lock is granted", afterLock.locked === true, { lock, afterLock });
  check(
    "TEST A: acquiring lock facing the terminal does not open it",
    afterLock.terminal === "idle",
    afterLock,
  );

  // ---- TEST B: E opens, Escape closes, resume click keeps it closed --------
  const noLockOpen = initial.terminal === "idle";
  check("terminal starts closed", noLockOpen, initial);

  const openRes = await evaluate(
    `(async () => {
      const im = window.__vpInputManager;
      const before = im.getContext();
      // Trusted key arrives via the harness after this returns.
      return { contextBefore: before, locked: !!document.pointerLockElement };
    })()`,
    "preE",
  );
  await press("e");
  await sleep(700);
  const opened = await evaluate(
    `(() => {
      const c = window.__archiveCameraControls;
      return {
        terminal: c.getInteractionState().terminal,
        ctx: window.__vpInputManager.getContext(),
        locked: !!document.pointerLockElement,
        dialog: !!document.querySelector("[data-archive-terminal-controls]"),
      };
    })()`,
    "opened",
  );
  check("E opens the terminal from exploration", opened.terminal !== "idle", { openRes, opened });
  check("terminal sets the TERMINAL context and releases lock", opened.ctx === "TERMINAL" && opened.locked === false, opened);

  // ---- TEST C: terminal typing must not drive gameplay ---------------------
  const typing = await evaluate(
    `(async () => {
      const im = window.__vpInputManager;
      const c = window.__archiveCameraControls;
      const start = c.getPosition();
      const ctxBefore = im.getContext();
      return { start, ctxBefore };
    })()`,
    "typingStart",
  );
  for (const key of ["w", "a", "s", "d", "f", "m", "i", "Tab"]) await press(key);
  const afterTyping = await evaluate(
    `(() => {
      const im = window.__vpInputManager;
      const c = window.__archiveCameraControls;
      return {
        moved: (() => { const p = c.getPosition(); return Math.hypot(p.x - ${typing.start.x}, p.z - ${typing.start.z}); })(),
        ctx: im.getContext(),
        heldKeys: ["moveForward", "moveLeft", "flashlight", "survey"].filter((a) => im.isDown(a)),
        terminal: c.getInteractionState().terminal,
      };
    })()`,
    "afterTyping",
  );
  check(
    "TEST C: gameplay keys during terminal input do nothing",
    afterTyping.moved < 0.02 && afterTyping.heldKeys.length === 0 && afterTyping.ctx === "TERMINAL",
    afterTyping,
  );

  await press("Escape");
  const closed = await waitTerminalIdle();
  check(
    "Escape closes the terminal and awaits pointer lock",
    closed.phase === "idle" && closed.ctx === "AWAITING_POINTER_LOCK" && closed.locked === false,
    closed,
  );
  const closedGate = await evaluate(
    `(() => ({ canInteract: window.__vpInputManager.canDispatchGameplayInteraction(), interactable: window.__archiveCameraControls.getCurrentInteractable() }))()`,
    "closedGate",
  );
  check(
    "TEST B: closed terminal blocks interaction until lock is reacquired",
    closedGate.canInteract === false && closedGate.interactable === "archive-terminal",
    closedGate,
  );

  // The player is still looking straight at the terminal: resume by clicking.
  const resume = await acquireLock();
  await sleep(500);
  const afterResume = await evaluate(
    `(() => {
      const im = window.__vpInputManager;
      const c = window.__archiveCameraControls;
      return { terminal: c.getInteractionState().terminal, ctx: im.getContext(), locked: !!document.pointerLockElement, interactable: c.getCurrentInteractable() };
    })()`,
    "afterResume",
  );
  check(
    "TEST B: resuming lock while facing the terminal keeps it closed",
    afterResume.terminal === "idle" && afterResume.locked === true,
    { resume, afterResume },
  );

  // ---- TEST E: focus loss clears held input --------------------------------
  await acquireLock();
  const focus = await evaluate(
    `(async () => {
      const im = window.__vpInputManager;
      im.setContext("EXPLORATION");
      window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW", bubbles: true }));
      const held = im.isDown("moveForward");
      window.dispatchEvent(new Event("blur"));
      const afterBlur = im.isDown("moveForward");
      window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyW", bubbles: true }));
      return { held, afterBlur };
    })()`,
    "focus",
  );
  check("TEST E: held movement is cleared on focus loss", focus.held === true && focus.afterBlur === false, focus);

  // ---- TEST F: no listener accumulation -----------------------------------
  const listeners = await evaluate(
    `(async () => {
      const im = window.__vpInputManager;
      const base = im.listeners.size;
      for (let i = 0; i < 20; i++) {
        im.setContext("TERMINAL");
        im.clearAllInput();
        im.setContext("AWAITING_POINTER_LOCK");
        im.setContext("EXPLORATION");
      }
      return { base, after: im.listeners.size, pointerListeners: im.listeners.size };
    })()`,
    "listeners",
  );
  check("TEST F: repeated context transitions add no listeners", listeners.base === listeners.after, listeners);

  // ---- TEST G: settings persist across case travel ------------------------
  const travel = await evaluate(
    `(async () => {
      const im = window.__vpInputManager;
      im.saveSettings({ mouseSensitivity: 0.0037, invertY: true, cameraMotionStrength: 0.5 });
      const stored = JSON.parse(localStorage.getItem("vp.controls.v1") || "{}");
      window.__gameStore.getState().setCase("case-03", "case-03-arrival");
      const deadline = Date.now() + 60000;
      while (Date.now() < deadline && !window.__borovskoCameraControls) {
        await new Promise((r) => setTimeout(r, 200));
      }
      await new Promise((r) => setTimeout(r, 1500));
      return {
        storedSens: stored.mouseSensitivity,
        storedInvert: stored.invertY,
        readback: {
          sens: im.settings.mouseSensitivity,
          invert: im.settings.invertY,
          strength: im.settings.cameraMotionStrength,
        },
        locomotionStrength: window.__vpInputManager ? undefined : undefined,
        caseId: window.__gameStore.getState().session.currentCaseId,
        ctx: im.getContext(),
        interactionLabel: im.bindingLabel("interact"),
      };
    })()`,
    "travel",
  );
  check(
    "TEST G: settings survive case travel",
    travel.readback.sens === 0.0037 && travel.readback.invert === true && travel.readback.strength === 0.5 && travel.caseId === "case-03",
    travel,
  );

  // ---- TEST H: Borovsko swimming ------------------------------------------
  const swim = await evaluate(
    `(async () => {
      const api = window.__borovskoCameraControls;
      const im = window.__vpInputManager;
      const out = { hasApi: !!api };
      if (!api) return out;
      im.setContext("EXPLORATION");
      // Off-bridge mid-reservoir sample: water surface sits at -6.5 m.
      api.teleport(20, -6.2, 0, 0, 0);
      api.setKeys({});
      await new Promise((r) => setTimeout(r, 2500));
      out.surface = api.getPosition();
      api.setKeys({ ControlLeft: true });
      await new Promise((r) => setTimeout(r, 2000));
      out.dive = api.getPosition();
      api.setKeys({ ControlLeft: false });
      api.setKeys({ Space: true });
      await new Promise((r) => setTimeout(r, 2500));
      out.ascend = api.getPosition();
      api.setKeys({ Space: false });
      out.waterState = api.getWaterState();
      // Swim forward on the surface, then leave the water. Software-rendered
      // headless frames arrive slowly, so wait for displacement rather than a wall time.
      const start = api.getPosition();
      api.setKeys({ KeyW: true });
      for (let i = 0; i < 24 && Math.hypot(api.getPosition().x - start.x, api.getPosition().z - start.z) < 0.3; i++) {
        await new Promise((r) => setTimeout(r, 250));
      }
      api.setKeys({ KeyW: false });
      out.forward = api.getPosition();
      api.teleport(0, 2.4, 70, 0, 0);
      await new Promise((r) => setTimeout(r, 1500));
      out.land = api.getPosition();
      return out;
    })()`,
    "swim",
  );
  check("TEST H: borovsko exposes swim controls", swim.hasApi === true, swim);
  if (swim.hasApi && swim.surface && swim.dive && swim.ascend) {
    check("TEST H: diving descends below the surface", swim.dive.y < swim.surface.y - 0.15, {
      surface: swim.surface.y,
      dive: swim.dive.y,
    });
    check("TEST H: ascending returns upward", swim.ascend.y > swim.dive.y + 0.1, {
      dive: swim.dive.y,
      ascend: swim.ascend.y,
    });
    check("TEST H: swimming forward moves the player", Math.hypot(swim.forward.x - swim.ascend.x, swim.forward.z - swim.ascend.z) > 0.3, {
      from: swim.ascend,
      to: swim.forward,
    });
    check("TEST H: exits onto land above the water line", swim.land.y > swim.ascend.y - 0.5, {
      ascend: swim.ascend.y,
      land: swim.land.y,
    });
  }

  // ---- TEST D: survey context resume without activating the crosshair ------
  const survey = await evaluate(
    `(async () => {
      window.__vpSurveyScene = null;
      window.addEventListener("vp:scene-ready", (event) => {
        if (event.detail?.sceneKey) window.__vpSurveyScene = event.detail.sceneKey;
      });
      window.__gameStore.getState().setCase("case-12", "case-12-arrival");
      const deadline = Date.now() + 90000;
      while (Date.now() < deadline && (!window.__kamenCamera || window.__vpSurveyScene !== "case-12-arrival")) {
        await new Promise((r) => setTimeout(r, 250));
      }
      // Let the case shell attach its bindings after the fade has released input.
      await new Promise((r) => setTimeout(r, 600));
      const im = window.__vpInputManager;
      im.setContext("AWAITING_POINTER_LOCK");
      return { caseId: window.__gameStore.getState().currentCaseId, ctx: im.getContext(), camera: !!window.__kamenCamera, scene: window.__vpSurveyScene };
    })()`,
    "surveySetup",
  );
  await press("m");
  await sleep(900);
  const surveyOpen = await evaluate(
    `(() => {
      const im = window.__vpInputManager;
      return { ctx: im.getContext(), locked: !!document.pointerLockElement, hints: document.querySelector('[data-testid="control-hints"]')?.textContent };
    })()`,
    "surveyOpen",
  );
  await press("m");
  await sleep(700);
  const surveyClosed = await evaluate(
    `(() => {
      const im = window.__vpInputManager;
      return {
        ctx: im.getContext(),
        canInteract: im.canDispatchGameplayInteraction(),
        locked: !!document.pointerLockElement,
        hint: document.querySelector('[data-testid="control-hints"]')?.textContent ?? null,
      };
    })()`,
    "surveyClosed",
  );
  check("TEST D: survey sets SURVEY context", surveyOpen.ctx === "SURVEY", surveyOpen);
  check(
    "TEST D: closing survey returns to awaiting lock and blocks interaction",
    surveyClosed.ctx === "AWAITING_POINTER_LOCK" && surveyClosed.canInteract === false && surveyClosed.locked === false,
    surveyClosed,
  );
  check(
    "HUD hints are binding-derived",
    typeof surveyClosed.hint === "string" && /E /.test(surveyClosed.hint) && /M /.test(surveyClosed.hint),
    surveyClosed.hint,
  );

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length) {
    console.log("failed:", failed.map((f) => f.name).join(" | "));
    process.exitCode = 1;
  }
}

main()
  .catch((err) => {
    console.error("harness error:", err.message);
    process.exitCode = 1;
  })
  .finally(() => client.close());
