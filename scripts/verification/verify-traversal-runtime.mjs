// Live verification of the Phase 3 unified traversal layer against the real
// running game (Phase 3.1).
//
// The earlier Phase 3 pass could not exercise hand-driven movement because the
// embedded browser refused pointer lock. This harness uses the project's
// Chrome DevTools MCP client instead: it drives the real keyboard listeners that
// TerrainLocomotion and BorovskoCamera install, so every state below comes from
// the actual controller update path and the real player record.
//
// Usage: node scripts/verification/verify-traversal-runtime.mjs
//        VP_BASE=http://127.0.0.1:3000 node ...
import { ChromeMcpClient } from "../performance/chrome-mcp.mjs";

const BASE = process.env.VP_BASE || "http://127.0.0.1:3000";
const QUERY = "?traversalDiagnostics=1&fieldDiagnostics=1&streamingDiagnostics=1";

const client = new ChromeMcpClient([
  "--isolated",
  "--headless",
  "--viewport=1280x720",
  "--no-usage-statistics",
  "--no-performance-crux",
]);

const payloadText = (res) =>
  (res.content ?? []).filter((i) => i.type === "text").map((i) => i.text).join("\n");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: !!ok, detail });
  const extra = detail === undefined ? "" : `  ${JSON.stringify(detail).slice(0, 500)}`;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra}`);
}

async function main() {
  await client.init();
  const page = await client.newPage(`${BASE}/${QUERY}`);
  const pageText = payloadText(page);
  const ids = [...pageText.matchAll(/(\d+):/g)].map((m) => Number(m[1]));
  const pageId = ids.length ? Math.max(...ids) : 1;

  async function evaluate(fn, label = "eval") {
    const source = String(fn).trim().replace(/\)\s*\(\)$/, ")");
    const res = await client.callTool("evaluate_script", {
      function: source,
      pageId,
      waitForStableDom: false,
    });
    const raw = payloadText(res);
    if (res.isError) throw new Error(`${label}: ${raw.slice(0, 600)}`);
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

  async function waitFor(source, label, timeoutMs = 120000) {
    const start = Date.now();
    let last = null;
    while (Date.now() - start < timeoutMs) {
      last = await evaluate(source, label);
      if (last?.ok) return { ...last, ms: Date.now() - start };
      await sleep(1000);
    }
    return { ...(last ?? { ok: false }), ms: Date.now() - start, timedOut: true };
  }

  /** Trusted gesture, then a pointer-lock request from that gesture. */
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
          return { ok: document.pointerLockElement === canvas, locked: document.pointerLockElement === canvas };
        })()`,
        "acquireLock",
      );
      if (last?.locked) return last;
      await sleep(500);
    }
    return last;
  }

  async function enterCase(caseId, locationId, waitSource) {
    await evaluate(
      `(() => {
        window.__gameStore.getState().initiateTravel(${JSON.stringify(caseId)}, ${JSON.stringify(locationId)});
        return { caseId: window.__gameStore.getState().session.currentCaseId };
      })()`,
      "travel",
    );
    return waitFor(waitSource, `wait-${caseId}`);
  }

  // ---- boot ---------------------------------------------------------------
  const boot = await waitFor(
    `(() => ({ ok: !!(window.__gameStore && window.__vpInputManager), store: !!window.__gameStore }))()`,
    "boot",
    120000,
  );
  check("app boots with store and input manager", boot.ok, boot);
  if (!boot.ok) return;

  // ---- Wittenoom: walk, run, crouch, interact -----------------------------
  const entered = await enterCase("case-04", "wittenoom", `(() => ({ ok: !!window.__wittenoom && !!window.__vpTraversal }))()`);
  check("Wittenoom boots and publishes the traversal view", entered.ok, entered);
  if (!entered.ok) return;

  const lock = await acquireLock();
  check("pointer lock is granted by the harness", lock?.locked === true, lock);

  const prepared = await evaluate(
    `(() => {
      const im = window.__vpInputManager;
      im.setContext("EXPLORATION");
      window.__wittenoom.pose(225, -220, 0);
      const p = window.__vpTraversal.player;
      return { worldId: window.__vpTraversal.worldId, pose: p.pose, state: p.state, frames: p.frames, ctx: im.getContext(), locked: !!document.pointerLockElement };
    })()`,
    "prepare",
  );
  check(
    "Wittenoom player record sits in case-04 at the field spawn",
    prepared.worldId === "case-04" && Math.abs(prepared.pose.x - 225) < 1 && Math.abs(prepared.pose.z + 220) < 1,
    prepared,
  );

  /**
   * Hold the given key codes while sampling the authoritative state.
   *
   * The whole hold runs inside one page evaluation: each CDP round trip can
   * steal focus and drop pointer lock, which clears held keys by design and
   * would reduce a long walk to a single frame of movement.
   */
  async function holdAndSample(codes, durationMs, label) {
    const result = await evaluate(
      `(async () => {
        window.__vpInputManager.setContext("EXPLORATION");
        for (const code of ${JSON.stringify(codes)}) window.dispatchEvent(new KeyboardEvent("keydown", { code, bubbles: true }));
        const seen = [];
        const sample = () => {
          const p = window.__vpTraversal.player;
          const s = {
            state: p.state, x: p.pose.x, y: p.pose.y, z: p.pose.z,
            speed: Math.hypot(p.velocity.x, p.velocity.z),
            grounded: p.grounded, crouched: p.crouched, frames: p.frames,
          };
          if (!seen.some((x) => x.state === s.state)) seen.push(s);
          return s;
        };
        const start = performance.now();
        while (performance.now() - start < ${durationMs}) {
          sample();
          await new Promise((r) => setTimeout(r, 120));
        }
        const last = sample();
        for (const code of ${JSON.stringify(codes)}) window.dispatchEvent(new KeyboardEvent("keyup", { code, bubbles: true }));
        return { seen, last };
      })()`,
      label,
    );
    return { ...result, states: [...new Set(result.seen.map((s) => s.state))] };
  }

  // Headless software rendering ticks at only a few frames per second and the
  // controller clamps dt to 0.05 s, so wall-clock time is not simulated time.
  // Hold long enough to accumulate real integrated movement.
  const walk = await holdAndSample(["KeyW"], 9000, "walk");
  const walkedDistance = Math.hypot(walk.last.x - prepared.pose.x, walk.last.z - prepared.pose.z);
  check(
    "real controller: walking publishes frames and a walk state",
    walk.last.frames > prepared.frames && (walk.states.includes("walk") || walk.states.includes("run")),
    { states: walk.states, frames: walk.last.frames, moved: walkedDistance },
  );
  check(
    "real controller: walking integrates displacement",
    walkedDistance > 0.15 && walk.last.speed > 0.2,
    { from: prepared.pose, to: walk.last, walkedDistance },
  );

  const run = await holdAndSample(["ShiftLeft", "KeyW"], 3500, "run");
  check("real controller: sprint input resolves run", run.states.includes("run"), { states: run.states });

  const crouch = await holdAndSample(["ControlLeft", "KeyW"], 2500, "crouch");
  check("real controller: crouch input resolves crouch", crouch.states.includes("crouch"), { states: crouch.states });

  // Interaction requires a real pointer lock and the gameplay interaction gate.
  let interact = null;
  const interactionLock = await acquireLock();
  if (interactionLock?.locked) {
    const beforeInteract = await evaluate(
      `(() => ({ canInteract: window.__vpInputManager.canDispatchGameplayInteraction(), transitions: window.__vpTraversal.transitions.total }))()`,
      "preInteract",
    );
    await evaluate(
      `(() => {
        for (const code of ["ControlLeft", "KeyW"]) window.dispatchEvent(new KeyboardEvent("keydown", { code, bubbles: true }));
        window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyE", bubbles: true }));
        setTimeout(() => {
          for (const code of ["ControlLeft", "KeyW"]) window.dispatchEvent(new KeyboardEvent("keyup", { code, bubbles: true }));
          window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyE", bubbles: true }));
        }, 400);
        return { dispatched: true };
      })()`,
      "interact",
    );
    await sleep(900);
    interact = await evaluate(
      `(() => {
        const t = window.__vpTraversal.transitions;
        return {
          canInteract: ${beforeInteract.canInteract},
          recent: t.recent.filter((c) => c.to === "interact"),
          totalBefore: ${beforeInteract.transitions}, totalAfter: t.total,
          state: window.__vpTraversal.player.state,
        };
      })()`,
      "postInteract",
    );
  }
  check(
    "real controller: interaction during walking/crouching is reported",
    interact?.recent?.length > 0,
    interact ?? { skipped: "pointer lock unavailable" },
  );

  // ---- Borovsko: world switch, fall/land, water ---------------------------
  const borovsko = await enterCase("case-03", "borovsko", `(() => ({ ok: window.__vpTraversal && window.__vpTraversal.worldId === "case-03" }))()`);
  check("world switch to Borovsko replaces the player record", borovsko.ok, borovsko);
  if (!borovsko.ok) return;

  const worldSwitch = await evaluate(
    `(() => {
      const p = window.__vpTraversal.player;
      return { worldId: p.worldId, epoch: p.epoch, state: p.state, water: p.water.phase, environments: window.__vpTraversal.environments.map((e) => e.caseId), illegal: p.illegalStateTransitions };
    })()`,
    "worldSwitch",
  );
  check(
    "world switch clears Wittenoom water/state data and keeps one case adapter",
    worldSwitch.worldId === "case-03" && worldSwitch.water === "dry" && worldSwitch.environments.length === 1,
    worldSwitch,
  );

  // Fall and land on the valley floor.
  const fall = await evaluate(
    `(async () => {
      const api = window.__borovskoCameraControls;
      window.__vpInputManager.setContext("EXPLORATION");
      const ground = window.__vpTraversal.environment.ground(0, 60);
      api.teleport(0, ground + 6, 60, 0, 0);
      const seen = [];
      let fell = false;
      let settled = false;
      const start = performance.now();
      while (performance.now() - start < 30000) {
        const p = window.__vpTraversal.player;
        if (!seen.some((s) => s.state === p.state)) seen.push({ state: p.state, frames: p.frames });
        if (p.state === "fall") fell = true;
        // Borovsko has no landing reaction animation, so its real exit from a
        // fall is idle/walk; TerrainLocomotion can also publish land.
        if (fell && (p.state === "land" || p.state === "idle" || p.state === "walk")) { settled = true; break; }
        await new Promise((r) => setTimeout(r, 80));
      }
      const p = window.__vpTraversal.player;
      return {
        seen, states: seen.map((s) => s.state), fell, settled, final: p.state, y: p.pose.y,
        recent: window.__vpTraversal.transitions.recent.filter((c) => c.from === "fall"),
      };
    })()`,
    "fall",
  );
  check(
    "real controller: falling then a supported exit state is reported",
    fall.fell && fall.settled && fall.recent.length > 0,
    fall,
  );

  const water = await evaluate(
    `(async () => {
      const api = window.__borovskoCameraControls;
      const env = window.__vpTraversal.environment;
      window.__vpInputManager.setContext("EXPLORATION");
      const sample = () => {
        const p = window.__vpTraversal.player;
        return { state: p.state, water: p.water.phase, y: p.pose.y, submerged: p.water.submerged, depth: p.water.depth };
      };
      const states = [];
      const note = () => { const s = sample(); if (!states.some((x) => x.state === s.state && x.water === s.water)) states.push(s); };
      api.teleport(20, -6.2, 0, 0, 0);
      for (let i = 0; i < 20; i++) { note(); await new Promise((r) => setTimeout(r, 150)); }
      const surface = sample();
      api.setKeys({ ControlLeft: true });
      for (let i = 0; i < 20; i++) { note(); await new Promise((r) => setTimeout(r, 150)); }
      const dive = sample();
      api.setKeys({ ControlLeft: false, Space: true });
      for (let i = 0; i < 20; i++) { note(); await new Promise((r) => setTimeout(r, 150)); }
      const ascend = sample();
      api.setKeys({ Space: false });
      api.teleport(0, 2.4, 70, 0, 0);
      for (let i = 0; i < 15; i++) { note(); await new Promise((r) => setTimeout(r, 150)); }
      const dry = sample();
      // Shallow wading point from the case's own adapter.
      let wadeSpot = null;
      for (let z = 200; z >= -270 && !wadeSpot; z -= 2) {
        const depth = env.water.depthAt(0, z);
        if (depth > 0.25 && depth < 0.85) wadeSpot = { x: 0, z, depth, ground: env.ground(0, z), surfaceY: env.water.surfaceY };
      }
      let wade = null;
      if (wadeSpot) {
        api.teleport(wadeSpot.x, wadeSpot.ground + 1.75, wadeSpot.z, 0, 0);
        for (let i = 0; i < 15; i++) { note(); await new Promise((r) => setTimeout(r, 150)); }
        wade = sample();
      }
      return { states, surface, dive, ascend, dry, wade, wadeSpot };
    })()`,
    "water",
  );
  check("real controller: entering water resolves a swim state", water.surface.water === "surface-swim" || water.surface.water === "dive", water.surface);
  check("real controller: diving under the surface resolves swim-dive", water.dive.state === "swim-dive", water.dive);
  check("real controller: ascending returns to surface swimming", water.ascend.state === "swim-surface", water.ascend);
  check("real controller: leaving water returns a dry state", water.dry.water === "dry", water.dry);
  check("real controller: shallow water resolves wading", water.wade?.state === "wade", water.wade ?? { wadeSpot: water.wadeSpot });

  // ---- lifecycle: repeated world switches ---------------------------------
  const cycle = [];
  for (const [caseId, locationId, expected] of [
    ["case-04", "wittenoom", "case-04"],
    ["case-03", "borovsko", "case-03"],
    ["case-04", "wittenoom", "case-04"],
    ["case-03", "borovsko", "case-03"],
  ]) {
    const entered = await enterCase(caseId, locationId, `(() => ({ ok: window.__vpTraversal && window.__vpTraversal.worldId === ${JSON.stringify(expected)} }))()`);
    if (!entered.ok) {
      cycle.push({ caseId, entered: false });
      break;
    }
    const snap = await evaluate(
      `(() => {
        const p = window.__vpTraversal.player;
        return {
          worldId: p.worldId, epoch: p.epoch, state: p.state, water: p.water.phase,
          environments: window.__vpTraversal.environments.map((e) => e.caseId),
          sections: p.sectionTransitions, resets: p.resetsDuringTransition,
          stale: p.staleFrameRejections, illegal: p.illegalStateTransitions,
          frames: p.frames,
        };
      })()`,
      `cycle-${caseId}`,
    );
    cycle.push({ caseId, entered: true, ...snap });
  }
  const cycleOk =
    cycle.length === 4 &&
    cycle.every((c) => c.entered && c.worldId === c.caseId && c.environments.length === 1 && c.resets === 0);
  check("repeated Wittenoom ↔ Borovsko travel leaves one adapter and no resets", cycleOk, cycle);
  check(
    "lifecycle: no illegal traversal transitions were observed",
    cycle.every((c) => c.illegal === 0),
    cycle.map((c) => ({ world: c.worldId, illegal: c.illegal, sections: c.sections })),
  );

  // ---- summary ------------------------------------------------------------
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length) {
    console.log("FAILED:", failed.map((f) => f.name).join("; "));
    process.exitCode = 1;
  }
}

main()
  .catch((error) => {
    console.error("verify-traversal-runtime failed:", error);
    process.exitCode = 1;
  })
  .finally(() => client.close());
