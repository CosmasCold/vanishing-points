// Headless verification of the migrated environment adapters: each case must
// load on the shared player controller and respond to the shared bindings.
//
// Usage: node scripts/verification/verify-adapters.mjs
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
  (res?.content ?? []).map((c) => c.text ?? "").join("\n") || JSON.stringify(res ?? {});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let pageId = null;
let failures = 0;
let passes = 0;
let consoleChecked = false;

function check(name, ok, detail) {
  if (ok) {
    passes++;
    console.log(`PASS  ${name}`, detail === undefined ? "" : JSON.stringify(detail));
  } else {
    failures++;
    console.log(`FAIL  ${name}`, detail === undefined ? "" : JSON.stringify(detail));
  }
}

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
  try {
    return JSON.parse(body);
  } catch {
    // Older server responses can include prose before the JSON object.
  }
  const start = body.indexOf("{");
  if (start === -1) return body.trim();
  try {
    return JSON.parse(body.slice(start));
  } catch {
    return body.trim();
  }
}

async function waitFor(expr, timeoutMs = 20000, interval = 300) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const v = await evaluate(`(() => (${expr}))()`, "waitFor");
    if (v) return v;
    await sleep(interval);
  }
  return null;
}

async function verifyConsoleErrors() {
  const logs = await client.callTool("list_console_messages", { pageId, types: ["error"] });
  if (logs.isError) throw new Error(payloadText(logs));
  const text = payloadText(logs);
  check("no console errors during the run", !/error/i.test(text) || /0 error/i.test(text), text);
  consoleChecked = true;
  // The list contains summaries only. Fetch each message's complete details,
  // including available stack traces, before the isolated browser is closed.
  const ids = [...text.matchAll(/msgid=(\d+)\s+\[error\]/g)].map((match) => Number(match[1]));
  for (const msgid of ids) {
    const detail = await client.callTool("get_console_message", { pageId, msgid });
    if (detail.isError) throw new Error(`Console message ${msgid}: ${payloadText(detail)}`);
    console.log(`CONSOLE ERROR ${msgid}\n${payloadText(detail)}`);
  }
}

const CASES = [
  { id: "case-13", scene: "case-13-arrival", api: "__veyrskCamera", label: "Veyrsk" },
  { id: "case-12", scene: "case-12-arrival", api: "__kamenCamera", label: "Kamen" },
  { id: "case-15", scene: "case-15-arrival", api: "__kalyraCamera", label: "Kalyra" },
  { id: "case-06", scene: "case-06-arrival", api: "__canfrancCamera", label: "Canfranc" },
  { id: "case-02", scene: "case-02-arrival", api: "__falkenruhCamera", label: "Falkenruh" },
];

try {
  await client.init();
  const page = await client.newPage(`${BASE}/`);
  const pageText = payloadText(page);
  const ids = [...pageText.matchAll(/(\d+):/g)].map((m) => Number(m[1]));
  pageId = ids.length ? Math.max(...ids) : 1;

  const booted = await waitFor("!!window.__vpInputManager && !!window.__gameStore", 40000);
  check("app boots", Boolean(booted));

  for (const c of CASES) {
    await evaluate(
      `(async () => {
        window.__vpAdapterScene = null;
        window.addEventListener("vp:scene-ready", (event) => {
          if (event.detail?.sceneKey) window.__vpAdapterScene = event.detail.sceneKey;
        });
        window.__gameStore.getState().setCase(${JSON.stringify(c.id)}, ${JSON.stringify(c.scene)});
        for (let i = 0; i < 120; i++) {
          if (window[${JSON.stringify(c.api)}]) return true;
          await new Promise((r) => setTimeout(r, 250));
        }
        return false;
      })()`,
      `load ${c.id}`,
    );
    const ready = await waitFor(`!!window[${JSON.stringify(c.api)}]?.getPose`, 30000);
    check(`${c.label}: mounts on the shared player controller`, Boolean(ready));
    if (!ready) continue;
    // The case fade still blocks key events until SceneTransition reports the
    // destination ready; set context only after that, as a player would.
    const settled = await waitFor(
      `window.__vpAdapterScene === ${JSON.stringify(c.scene)}`,
      60000,
    );
    check(`${c.label}: scene transition completes`, Boolean(settled), settled);
    await sleep(400);

    const moved = await evaluate(
      `(async () => {
        const im = window.__vpInputManager;
        im.setContext("EXPLORATION");
        const api = window[${JSON.stringify(c.api)}];
        if (!api?.getPose) return { dist: 0, peak: 0 };
        const before = api.getPose();
        const down = (code) => window.dispatchEvent(new KeyboardEvent("keydown", { code, key: code, bubbles: true }));
        const up = (code) => window.dispatchEvent(new KeyboardEvent("keyup", { code, key: code, bubbles: true }));
        const run = async (code) => {
          const start = api.getPose();
          let peak = 0;
          down(code);
          for (let i = 0; i < 5; i++) {
            await new Promise((r) => setTimeout(r, 200));
            peak = Math.max(peak, api.getPose().speed);
          }
          up(code);
          await new Promise((r) => setTimeout(r, 250));
          const end = api.getPose();
          return { code, peak, end, dist: Math.hypot(end.x - start.x, end.z - start.z) };
        };
        // A spawn may face a wall; retry forward once the arrival has settled,
        // then verify the direction that actually has room to walk.
        let attempt = await run("KeyW");
        if (attempt.dist < 0.12) {
          await new Promise((r) => setTimeout(r, 900));
          attempt = await run("KeyW");
        }
        if (attempt.dist < 0.12) attempt = await run("KeyS");
        if (attempt.dist < 0.12) attempt = await run("KeyD");
        const after = api.getPose();
        return {
          before,
          after,
          key: attempt.code,
          dist: Math.hypot(after.x - before.x, after.z - before.z),
          peak: attempt.peak,
          feetBefore: before.feetY,
          feetAfter: after.feetY,
        };
      })()`,
      `move ${c.id}`,
    );
    // Backward (1.15) and lateral (1.00) keep the shared directional caps.
    const sharedPace = moved.key === "KeyW" ? 1.2 : moved.key === "KeyS" ? 1.05 : 0.9;
    check(
      `${c.label}: shared WASD moves the investigator at the shared walk pace`,
      moved.dist > 0.15 && moved.dist < 8 && moved.peak > sharedPace,
      { key: moved.key, dist: Number(moved.dist?.toFixed(3)), peak: Number(moved.peak?.toFixed(2)) },
    );

    const crouched = await evaluate(
      `(async () => {
        const api = window[${JSON.stringify(c.api)}];
        if (!api?.getPose) return { dist: 0, peak: 0 };
        const before = api.getPose();
        window.dispatchEvent(new KeyboardEvent("keydown", { code: "ControlLeft", key: "Control", bubbles: true }));
        window.dispatchEvent(new KeyboardEvent("keyup", { code: "ControlLeft", key: "Control", bubbles: true }));
        await new Promise((r) => setTimeout(r, 400));
        const during = api.getPose();
        window.dispatchEvent(new KeyboardEvent("keydown", { code: "ControlLeft", key: "Control", bubbles: true }));
        window.dispatchEvent(new KeyboardEvent("keyup", { code: "ControlLeft", key: "Control", bubbles: true }));
        await new Promise((r) => setTimeout(r, 400));
        return { before, during, after: api.getPose() };
      })()`,
      `crouch ${c.id}`,
    );
    check(
      `${c.label}: crouch toggles and clears`,
      crouched.during.crouched === true && crouched.after.crouched === false,
      { during: crouched.during.crouched, after: crouched.after.crouched },
    );
  }

  // Borovsko swimming must be unchanged by the shared controller work.
  await evaluate(
    `(async () => {
      window.__vpAdapterScene = null;
      window.__gameStore.getState().setCase("case-03", "case-03-arrival");
      for (let i = 0; i < 120; i++) {
        if (window.__borovskoCameraControls) return true;
        await new Promise((r) => setTimeout(r, 250));
      }
      return false;
    })()`,
    "load case-03",
  );
  const swim = await waitFor("!!window.__borovskoCameraControls", 30000);
  check("Borovsko: swimming controls still exposed", Boolean(swim));
  if (swim) {
    const borovskoSettled = await waitFor(`window.__vpAdapterScene === "case-03-arrival"`, 60000);
    check("Borovsko: scene transition completes", Boolean(borovskoSettled), borovskoSettled);
    await sleep(400);
    const res = await evaluate(
      `(async () => {
        const api = window.__borovskoCameraControls;
        const im = window.__vpInputManager;
        im.setContext("EXPLORATION");
        api.teleport(20, -6.2, 0, 0, 0);
        api.setKeys({ KeyW: true });
        // Headless software rendering advances far less sim-time per
        // wall-clock second; 900 ms lands within millimetres of the
        // 0.2 m threshold. Hold longer, thresholds unchanged.
        await new Promise((r) => setTimeout(r, 2200));
        const forward = api.getPosition();
        im.setContext("EXPLORATION");
        api.setKeys({ KeyW: false, ControlLeft: true });
        await new Promise((r) => setTimeout(r, 2200));
        const dive = api.getPosition();
        im.setContext("EXPLORATION");
        api.setKeys({ ControlLeft: false, Space: true });
        await new Promise((r) => setTimeout(r, 2200));
        const ascend = api.getPosition();
        api.setKeys({ Space: false });
        return { forward, dive, ascend, water: api.getWaterState(), context: im.getContext() };
      })()`,
      "swim",
    );
    check("Borovsko: swimming moves forward", Math.hypot(res.forward.x - 20, res.forward.z) > 0.2, res.forward);
    check("Borovsko: diving descends", res.dive.y < res.forward.y - 0.05, {
      from: res.forward.y,
      to: res.dive.y,
    });
    check("Borovsko: ascending rises", res.ascend.y > res.dive.y + 0.05, {
      from: res.dive.y,
      to: res.ascend.y,
    });

    // Breath belongs to the shared water condition: the airway above the
    // surface must not hold breath, submersion must deplete it, and running
    // out terminates through the single expedition authority.
    const breath = await evaluate(
      `(async () => {
        const api = window.__borovskoCameraControls;
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        window.__vpInputManager.setContext("EXPLORATION");
        api.teleport(20, -6.2, 0, 0, 0);
        api.setOxygen(4);
        api.setKeys({ KeyW: true });
        await wait(2200);
        const surface = api.getWaterState();
        // Airway clearance is measured from the actual body position: place the
        // investigator below the surface rather than wading at the waterline.
        api.setKeys({ KeyW: false });
        api.teleport(20, -9, 0, 0, 0);
        api.setOxygen(1.2);
        api.setKeys({ ControlLeft: true });
        let dive = api.getWaterState();
        for (let i = 0; i < 30; i++) {
          await wait(200);
          dive = api.getWaterState();
          if (dive.drowning) break;
        }
        api.setKeys({ ControlLeft: false });
        return {
          surface: { oxygen: +surface.oxygen.toFixed(2), underwater: surface.underwater, drowning: surface.drowning },
          dive: { oxygen: +dive.oxygen.toFixed(2), underwater: dive.underwater, drowning: dive.drowning },
          active: window.__vpExpedition.active(),
        };
      })()`,
      "breath",
    );
    check(
      "Borovsko: surface swimming keeps breath",
      breath.surface.oxygen >= 3.9 && breath.surface.underwater === false && breath.surface.drowning === false,
      breath.surface,
    );
    check(
      "Borovsko: submersion depletes breath and drowns",
      breath.dive.underwater === true && breath.dive.oxygen === 0 && breath.dive.drowning === true,
      breath.dive,
    );
    // Prolonged submersion auto-terminates at the configured critical window
    // (covered by the lifecycle suite). Here the real breath-exhausted drowning
    // state is finalised through the single expedition authority.
    const drowned = await evaluate(
      `(() => {
        const read = () => JSON.parse(localStorage.getItem("vp.expedition.v1") || "{}").state?.records || [];
        const before = read().length;
        window.__vpExpedition.terminate("drowning", "Loss of breath underwater");
        const records = read();
        const active = window.__vpExpedition.active();
        return {
          active,
          added: records.length - before,
          outcome: active === null ? records[records.length - 1]?.outcome : null,
        };
      })()`,
      "drown",
    );
    check(
      "Borovsko: drowning finalises one drowning record and clears the expedition",
      drowned.active === null && drowned.added === 1 && drowned.outcome === "drowning",
      drowned,
    );
  }

  await verifyConsoleErrors();
} catch (err) {
  failures++;
  console.log("harness error:", err instanceof Error ? err.message : err);
} finally {
  if (pageId && !consoleChecked) {
    try {
      await verifyConsoleErrors();
    } catch (error) {
      failures++;
      console.log("console diagnostic error:", error instanceof Error ? error.message : error);
    }
  }
  console.log(`\n${passes}/${passes + failures} checks passed`);
  client.close();
  process.exit(failures ? 1 : 0);
}
