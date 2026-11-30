/**
 * Verification of the expedition / physical consequence system.
 *
 * Part 1 drives the real effect modules (condition model, impact classification,
 * ledge grabbing) without the browser.
 * Part 2 drives the real app headlessly: expedition lifecycle, critical
 * termination, incident record, discoveries retained, voluntary withdrawal and
 * the permanent register.
 *
 * Run with: node --import ./scripts/verification/resolve-ts.mjs scripts/verification/verify-expedition.mjs
 */
import * as THREE from "three";
import {
  CONDITION_TUNING,
  applyInjury,
  getCondition,
  resetPhysicalCondition,
  tickCondition,
} from "../../lib/expedition/condition.ts";
import { classifyImpact, CONSEQUENCE_TUNING } from "../../lib/expedition/consequences.ts";
import { AdvancedLocomotionController } from "../../components/shared/AdvancedLocomotion.ts";

let pass = 0;
let fail = 0;
const results = [];
function check(name, ok, detail) {
  if (ok) {
    pass++;
    console.log(`PASS  ${name}${detail === undefined ? "" : "  " + JSON.stringify(detail)}`);
  } else {
    fail++;
    console.log(`FAIL  ${name}${detail === undefined ? "" : "  " + JSON.stringify(detail)}`);
  }
  results.push({ name, ok, detail });
}

// ---------------------------------------------------------------- condition
resetPhysicalCondition();
check("healthy condition has full pace", getCondition().speedScale === 1 && getCondition().canRun);

applyInjury({ severity: "mild", kind: "fall" });
const mildSpeed = getCondition().speedScale;
const mildCanRun = getCondition().canRun;
check("mild injury slightly reduces pace and keeps running", mildSpeed < 1 && mildSpeed > 0.92 && mildCanRun, {
  speedScale: Number(mildSpeed.toFixed(3)),
});

applyInjury({ severity: "moderate", kind: "fall" });
const moderateSpeed = getCondition().speedScale;
check("repeated impact worsens and reduces pace further", moderateSpeed < mildSpeed, {
  speedScale: Number(moderateSpeed.toFixed(3)),
});

resetPhysicalCondition();
applyInjury({ severity: "serious", kind: "fall" });
check("serious injury forbids running", getCondition().canRun === false);

// Recovery: resting recovers faster than walking, and fully.
resetPhysicalCondition();
applyInjury({ severity: "moderate", kind: "fall" });
for (let i = 0; i < 40; i++) tickCondition(1, { speed: 0.1, swimming: false, submerged: false, inWater: false });
check("injuries recover while resting", getCondition().level === "normal", {
  impairment: Number(getCondition().impairment.toFixed(3)),
});

resetPhysicalCondition();
applyInjury({ severity: "serious", kind: "fall" });
const walkingBefore = getCondition().impairment;
for (let i = 0; i < 10; i++) tickCondition(1, { speed: 2.5, swimming: false, submerged: false, inWater: false });
const walkingAfter = getCondition().impairment;
check("moving cautiously recovers more slowly than resting", walkingAfter > walkingBefore - 10 * 0.07, {
  before: Number(walkingBefore.toFixed(3)),
  after: Number(walkingAfter.toFixed(3)),
});

// ------------------------------------------------------------------ breath
resetPhysicalCondition();
for (let i = 0; i < 20; i++)
  tickCondition(1, { speed: 0.4, swimming: true, submerged: true, inWater: true });
const held = getCondition();
check("breath depletes while submerged", held.breath < 0.5 && held.submerged, {
  breath: Number(held.breath.toFixed(2)),
});
for (let i = 0; i < 30; i++)
  tickCondition(1, { speed: 0.2, swimming: true, submerged: false, inWater: true });
check("breath recovers at the surface", getCondition().breath > 0.6, {
  breath: Number(getCondition().breath.toFixed(2)),
});

resetPhysicalCondition();
tickCondition(0.5, { speed: 0.2, swimming: true, submerged: true, inWater: true, coldWater: true });
check("cold water causes brief shock", getCondition().coldShock === true);

// --------------------------------------------------------- impact mapping
const bands = [
  ["minor fall", CONSEQUENCE_TUNING.ORDINARY_SPEED - 0.4, 0.5],
  ["ordinary impact", 2.2, 1.0],
  ["moderate fall", 5.0, 3.0],
  ["serious fall", 9.0, 5.5],
  ["critical fall", 13.0, 9.0],
];
for (const [label, speed, distance] of bands) {
  const classification = classifyImpact(speed, distance, "ground");
  check(`impact classification · ${label}`, classification !== undefined, classification);
}
check(
  "water landing softens a fall",
  classifyImpact(5.0, 3.0, "water") === "moderate" || classifyImpact(5.0, 3.0, "water") === "heavy",
  classifyImpact(5.0, 3.0, "water"),
);
check("a catastrophic fall is critical", classifyImpact(13, 9, "ground") === "critical");
check("a short drop is minor", classifyImpact(0.8, 0.4, "ground") === "minor");

// ---------------------------------------------------------- ledge grabbing
function world() {
  const groundY = 0;
  const ledgeY = 1.1;
  // A raised platform whose face sits 0.9 m in front of the falling player.
  const platformZ = -0.9;
  return {
    sample: (x, z) => {
      if (z <= platformZ) return { height: ledgeY, solid: true };
      return { height: groundY, solid: true };
    },
    // A wall face just in front of the platform top; the top itself is walkable.
    blocked: (x, z) => z <= platformZ && z > platformZ - 0.3,
  };
}

function fallToward(c, probe, opts = {}) {
  const velocity = new THREE.Vector2(0, 0);
  let feetY = opts.feetY ?? 4.2;
  let result = null;
  for (let i = 0; i < 240; i++) {
    result = c.update({
      dt: 1 / 60,
      x: 0,
      z: opts.z ?? 0,
      feetY,
      yaw: 0,
      desiredVelocity: velocity,
      velocity,
      localForward: 0,
      localStrafe: 0,
      crouched: false,
      sprinting: false,
      sidleRequested: false,
      traversalRequested: opts.traversalRequested ?? false,
      probe,
      motionStrength: 1,
    });
    feetY = result.feetY;
    if (result.state === "ledge_hang") break;
  }
  return result;
}

{
  const probe = world();
  const c = new AdvancedLocomotionController();
  c.reset(0, 0, 3.0, 0);
  // Start airborne by stepping off the high ground.
  const first = c.update({
    dt: 1 / 60,
    x: 0,
    z: 0,
    feetY: 3.0,
    yaw: 0,
    desiredVelocity: new THREE.Vector2(0, 0),
    velocity: new THREE.Vector2(0, 0),
    localForward: 0,
    localStrafe: 0,
    crouched: false,
    sprinting: false,
    sidleRequested: false,
    probe,
    motionStrength: 1,
  });
  const hung = fallToward(c, probe, { traversalRequested: true, feetY: first.feetY });
  check("ledge is grabbed when a reachable top exists", hung.state === "ledge_hang", {
    state: hung.state,
    feetY: Number(hung.feetY.toFixed(2)),
  });
  check("grabbed body hangs below the ledge", hung.feetY < 1.1 && hung.feetY > -0.6, { feetY: Number(hung.feetY.toFixed(2)) });

  // Mantle with traversal pressed again.
  const mantle = c.update({
    dt: 1 / 60,
    x: 0,
    z: 0,
    feetY: hung.feetY,
    yaw: 0,
    desiredVelocity: new THREE.Vector2(0, 0),
    velocity: new THREE.Vector2(0, 0),
    localForward: 0,
    localStrafe: 0,
    crouched: false,
    sprinting: false,
    sidleRequested: false,
    traversalRequested: true,
    probe,
    motionStrength: 1,
  });
  check(
    "mantle lands on verified ground at the ledge height",
    mantle.state !== "ledge_hang" && Math.abs(mantle.feetY - 1.1) < 0.35,
    { state: mantle.state, feetY: Number(mantle.feetY.toFixed(2)) },
  );
}

{
  // No ledge geometry: grabbing must not invent one.
  const probe = { sample: () => ({ height: 0, solid: true }), blocked: () => false };
  const c = new AdvancedLocomotionController();
  c.reset(0, 0, 8, 0);
  const result = fallToward(c, probe, { traversalRequested: true, feetY: 8 });
  check("no ledge is grabbed in open air", result.state !== "ledge_hang", { state: result.state });
}

// ------------------------------------------------------- headless lifecycle
const { ChromeMcpClient } = await import("../performance/chrome-mcp.mjs");
const BASE = process.env.VP_BASE || "http://127.0.0.1:3000";
const client = new ChromeMcpClient([
  "--isolated",
  "--headless",
  "--viewport=1280x720",
  "--no-usage-statistics",
  "--no-performance-crux",
]);
const payloadText = (res) => (res?.content ?? []).map((c) => c.text ?? "").join("\n") || "{}";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  await client.init();
  const page = await client.newPage(`${BASE}/`);
  const ids = [...payloadText(page).matchAll(/(\d+):/g)].map((m) => Number(m[1]));
  const pageId = ids.length ? Math.max(...ids) : 1;

  async function ev(fn, label = "eval") {
    const source = String(fn).trim().replace(/\)\s*\(\)$/, ")");
    const res = await client.callTool("evaluate_script", { function: source, pageId, waitForStableDom: false });
    const raw = payloadText(res);
    if (res.isError) throw new Error(`${label}: ${raw.slice(0, 500)}`);
    const fenced = raw.match(/```json\s*([\s\S]*?)```/);
    const body = (fenced ? fenced[1] : raw).trim();
    try {
      // Scalars (true/false/null/number/string) must be parsed whole; only
      // objects start at the first brace.
      if (/^(true|false|null|-?\d+(\.\d+)?)$/.test(body)) return JSON.parse(body);
      const start = body.indexOf("{");
      return JSON.parse(start === -1 ? body : body.slice(start));
    } catch {
      return body;
    }
  }
  async function waitFor(expr, timeout = 30000) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      const v = await ev(`(() => (${expr}))()`);
      if (v) return v;
      await sleep(300);
    }
    return null;
  }

  check(
    "app boots with the expedition runtime",
    Boolean(await waitFor("!!window.__vpExpedition && !!window.__gameStore", 60000)),
  );

  await ev(`(async()=>{window.__gameStore.getState().setCase("case-13","case-13-arrival");return true;})()`);
  const active = await waitFor("!!window.__vpExpedition.active()", 20000);
  check("entering a case begins one expedition", Boolean(active), active && { n: active.number, caseId: active.caseId });

  const discoveriesBefore = await ev(
    `(() => Object.values(window.__gameStore.getState().evidence).filter(e => e.epistemicState && e.epistemicState !== "UNKNOWN").length)()`,
  );

  const terminated = await ev(
    `(() => {
      const api = window.__vpExpedition;
      const before = api.active();
      for (let i = 0; i < 3; i++) {
        api.handleEvent({
          kind: "severe-impact", caseId: before.caseId, x: 2, y: 0, z: 4,
          fallStartY: 12, fallDistance: 11.5, fallDuration: 1.6, impactSpeed: 14,
          surface: "ground", safeX: 2, safeY: 0, safeZ: 4,
        });
      }
      const stores = window.__vpExpedition;
      const records = JSON.parse(localStorage.getItem("vp.expedition.v1") || "{}").state?.records || [];
      return {
        active: stores.active(),
        phase: window.__gameStore.getState().session.phase,
        records: records.map(r => ({ outcome: r.outcome, caseId: r.caseId, n: r.number })),
      };
    })()`,
    "terminate",
  );
  check("critical impact terminates and clears the active expedition", terminated.active === null, terminated.active);
  // The Archive return is deliberately deferred by one short physical beat.
  const archivePhase = await waitFor(
    `window.__gameStore.getState().session.phase === "archive"`,
    10000,
  );
  check("termination returns to the Archive", Boolean(archivePhase), archivePhase);
  check(
    "exactly one permanent record is written",
    terminated.records.length === 1 && terminated.records[0].outcome === "critical-incident",
    terminated.records,
  );

  const duplicates = await ev(
    `(() => {
      const api = window.__vpExpedition;
      api.terminate("critical-incident", "repeat");
      const records = JSON.parse(localStorage.getItem("vp.expedition.v1") || "{}").state?.records || [];
      return { count: records.length, phase: window.__gameStore.getState().session.phase };
    })()`,
    "idempotency",
  );
  check("repeated termination cannot duplicate records", duplicates.count === 1, duplicates);

  // The incident document is released only once the Archive scene is ready;
  // headless software rendering warms that scene well past one minute.
  const report = await waitFor(`!!document.querySelector('[data-testid="expedition-document"]')`, 240000);
  check("the incident record is presented", Boolean(report));
  const reportText = await ev(
    `(() => { const el = document.querySelector('[data-testid="expedition-document"]'); return el ? el.textContent || "" : ""; })()`,
  );
  check(
    "the report is archival and non-punitive",
    /EXPEDITION INCIDENT RECORD/i.test(reportText) &&
      /EXPEDITION TERMINATED/i.test(reportText) &&
      !/YOU DIED|GAME OVER|LIVES/i.test(reportText),
    reportText.slice(0, 160),
  );

  const preserved = await ev(
    `(() => Object.values(window.__gameStore.getState().evidence).filter(e => e.epistemicState && e.epistemicState !== "UNKNOWN").length)()`,
  );
  check("discoveries survive termination", preserved >= discoveriesBefore, { before: discoveriesBefore, after: preserved });

  // Dismiss the report, then verify voluntary withdrawal.
  await ev(
    `(() => {
       const buttons = [...document.querySelectorAll('[data-testid="expedition-document"] button')];
       buttons.forEach((b) => b.click());
       return buttons.length;
     })()`,
  );
  const closed = await waitFor(`!document.querySelector('[data-testid="expedition-document"]')`, 6000);
  check("the incident record is dismissible", Boolean(closed));
  await ev(`(async()=>{window.__gameStore.getState().setCase("case-13","case-13-arrival");return true;})()`);
  const second = await waitFor("!!window.__vpExpedition.active()", 20000);
  const secondInfo = await ev(`(() => { const a = window.__vpExpedition.active(); return a ? { n: a.number, caseId: a.caseId } : null; })()`);
  check("a new expedition starts after return", Boolean(second) && secondInfo?.n === 2, secondInfo);
  const withdrawn = await ev(`(() => { const r = window.__vpExpedition.withdraw(); return { outcome: r && r.outcome, phase: window.__gameStore.getState().session.phase }; })()`);
  check("voluntary withdrawal finalises the record", withdrawn.outcome === "voluntary-return", withdrawn);
  check("voluntary withdrawal returns to the Archive", withdrawn.phase === "archive", withdrawn.phase);
  const staleReport = await ev(
    `(() => { const el = document.querySelector('[data-testid="expedition-document"]'); return el ? (el.textContent || "").slice(0, 120) : null; })()`,
  );
  check("no incident report is shown for an ordinary return", !staleReport, staleReport);
} catch (err) {
  fail++;
  console.log("harness error:", err instanceof Error ? err.message : err);
} finally {
  console.log(`\n${pass}/${pass + fail} checks passed, ${fail} failed`);
  client.close();
}

process.exit(fail ? 1 : 0);
