// Live verification of Phase 4.1 orchestration, ownership and telemetry.
//
// Drives the real app through the Chrome DevTools MCP harness and reads the
// framework state of the mounted Canvases. No synthetic renderer.
//
// Usage: node scripts/verification/verify-rendering-orchestration.mjs
//        VP_BASE=http://127.0.0.1:3000 node ...
import { ChromeMcpClient } from "../performance/chrome-mcp.mjs";

const BASE = process.env.VP_BASE || "http://127.0.0.1:3000";
const QUERY = "?renderingDiagnostics=1&fieldDiagnostics=1";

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
  const extra = detail === undefined ? "" : `  ${JSON.stringify(detail).slice(0, 700)}`;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra}`);
}

await client.init();
const page = await client.newPage(`${BASE}/${QUERY}`);
const ids = [...payloadText(page).matchAll(/(\d+):/g)].map((m) => Number(m[1]));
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

async function waitFor(source, label, timeoutMs = 180000) {
  const start = Date.now();
  let last = null;
  while (Date.now() - start < timeoutMs) {
    last = await evaluate(source, label);
    if (last?.ok) return { ...last, ms: Date.now() - start };
    await sleep(1000);
  }
  throw new Error(`${label} timed out: ${JSON.stringify(last).slice(0, 300)}`);
}

async function travel(caseId, locationId, ready) {
  await evaluate(
    `(() => { window.__gameStore.getState().initiateTravel(${JSON.stringify(caseId)}, ${JSON.stringify(locationId)}); return { ok: true }; })()`,
    `travel-${caseId}`,
  );
  return waitFor(ready, `ready-${caseId}`);
}

const readSnapshot = `(() => {
  const s = window.__vpRendering.snapshot;
  return {
    ok: !!s,
    caseId: s.caseId,
    passes: s.passes.map((p) => ({ id: p.id, stage: p.stage, execution: p.execution, maySkip: p.maySkip })),
    problems: s.passProblems,
    schedule: s.schedule,
    targets: s.targets.map((t) => ({ id: t.id, kind: t.kind, caseId: t.caseId, width: t.width, height: t.height, refCount: t.refCount })),
    targetCount: s.targetCount,
    targetFailures: s.targetFailures,
    frame: s.frame,
    totals: s.totals,
    casesSeen: s.casesSeen,
    canvas: (() => { const c = document.querySelector("canvas"); return c ? { width: c.width, height: c.height, cssWidth: c.clientWidth, cssHeight: c.clientHeight } : null; })(),
  };
})()`;

const passById = (snap, id) => (snap.frame?.passes ?? []).find((pass) => pass.id === id);
const bucketSum = (snap) =>
  (snap.frame?.passes ?? []).reduce((total, pass) => total + pass.drawCalls, 0);

try {
  await waitFor(
    "(() => ({ ok: !!(window.__gameStore && window.__vpInputManager) }))()",
    "boot",
  );

  // ---- Wittenoom: composite contract, no water capture ---------------------
  await travel("case-04", "wittenoom", "(() => ({ ok: !!window.__wittenoom && window.__vpRendering.caseId === 'case-04' }))()");
  await sleep(3000);
  const wit = await evaluate(readSnapshot, "wittenoom-snapshot");
  check(
    "Wittenoom frame claims the local composite and closes cleanly",
    wit.schedule?.compositeClaimed === true &&
      wit.schedule.violations.length === 0 &&
      wit.schedule.executed.length === 1 &&
      wit.schedule.executed[0] === "composite",
    wit.schedule,
  );
  check(
    "Wittenoom composite telemetry is attributed, nothing unattributed",
    (passById(wit, "composite")?.drawCalls ?? 0) > 0 &&
      wit.frame.unattributed.drawCalls === 0 &&
      bucketSum(wit) === wit.frame.drawCalls,
    { frame: wit.frame.drawCalls, buckets: bucketSum(wit), unattributed: wit.frame.unattributed },
  );
  check(
    "Wittenoom has no water targets and no target failures",
    wit.targetCount === 0 && wit.targetFailures === 0,
    { targetCount: wit.targetCount, targetFailures: wit.targetFailures },
  );
  check(
    "cumulative pass totals stay separate from frame totals",
    wit.totals.passes.composite.drawCalls > wit.frame.drawCalls &&
      wit.totals.passes.composite.frames > 1,
    { frame: wit.frame.drawCalls, cumulative: wit.totals.passes.composite },
  );

  // ---- Borovsko: framework-scheduled captures ------------------------------
  await travel("case-03", "borovsko", "(() => ({ ok: !!window.__borovskoCameraControls && window.__vpRendering.caseId === 'case-03' }))()");
  await evaluate(
    `(() => {
      window.__borovskoCameraControls.teleport(20, -6.18, 0, 0.4, -0.05);
      window.__vpInputManager.setContext("EXPLORATION");
      return { ok: true };
    })()`,
    "borovsko-water-pose",
  );
  await sleep(4000);
  const bor = await evaluate(readSnapshot, "borovsko-snapshot");

  const captures = bor.passes.find((pass) => pass.id === "water:borovsko:captures");
  check(
    "captures is a framework-executed, skippable pass in the environment stage",
    captures?.execution === "framework" && captures.maySkip === true && captures.stage === "environment",
    captures,
  );
  check(
    "Borovsko schedule executes captures before the composite",
    bor.schedule?.compositeClaimed === true &&
      bor.schedule.violations.length === 0 &&
      bor.schedule.executed.includes("water:borovsko:captures") &&
      bor.schedule.executed.indexOf("water:borovsko:captures") < bor.schedule.executed.indexOf("composite"),
    bor.schedule,
  );
  const reflection = passById(bor, "water:borovsko:reflection");
  const refraction = passById(bor, "water:borovsko:refraction");
  check(
    "reflection and refraction telemetry are separate",
    reflection?.drawCalls > 0 && refraction?.drawCalls > 0 && reflection.drawCalls !== refraction.drawCalls,
    { reflection, refraction },
  );
  check(
    "frame telemetry has one bucket per render operation",
    bucketSum(bor) === bor.frame.drawCalls && bor.frame.unattributed.drawCalls === 0,
    { frame: bor.frame.drawCalls, buckets: bucketSum(bor), unattributed: bor.frame.unattributed },
  );

  const reflectionTarget = bor.targets.find((target) => target.id === "water:borovsko:reflection");
  check(
    "reflection target is framework-owned and registered once",
    reflectionTarget?.caseId === "case-03" &&
      reflectionTarget.refCount >= 1 &&
      bor.targets.filter((target) => target.id === "water:borovsko:reflection").length === 1,
    { targets: bor.targets },
  );

  // ---- Window resize ------------------------------------------------------
  let resizeTool = true;
  try {
    await client.callTool("resize_page", { width: 1000, height: 640, pageId });
  } catch (error) {
    resizeTool = false;
    check("resize_page tool is available", false, String(error).slice(0, 300));
  }
  if (resizeTool) {
    await sleep(2500);
    const resized = await evaluate(readSnapshot, "borovsko-resized");
    const resizedReflection = resized.targets.find((target) => target.id === "water:borovsko:reflection");
    check(
      "resize reallocates the reflection target at the new size",
      resized.canvas?.width === 1000 &&
        resizedReflection?.width === 800 &&
        resized.targetCount === 3 &&
        new Set(resized.targets.map((target) => target.id)).size === resized.targets.length,
      { canvas: resized.canvas, reflection: resizedReflection, targets: resized.targets },
    );
    check(
      "resize leaves no schedule violations or target failures",
      resized.schedule?.violations.length === 0 && resized.targetFailures === 0,
      { schedule: resized.schedule, targetFailures: resized.targetFailures },
    );
    await client.callTool("resize_page", { width: 1280, height: 720, pageId });
    await sleep(2000);
    const restored = await evaluate(readSnapshot, "borovsko-restored");
    const restoredReflection = restored.targets.find((target) => target.id === "water:borovsko:reflection");
    check(
      "restoring the size restores the reflection allocation without duplicates",
      restoredReflection?.width === 1024 && restored.targetCount === 3,
      { reflection: restoredReflection, targets: restored.targets },
    );
  }

  // ---- Underwater view ----------------------------------------------------
  await evaluate(
    `(() => { window.__borovskoCameraControls.teleport(-30, -8.4, -112, 0, 0); return { ok: true }; })()`,
    "borovsko-underwater",
  );
  await sleep(3000);
  const underwater = await evaluate(readSnapshot, "borovsko-underwater-snapshot");
  check(
    "underwater rendering still schedules captures with no violations",
    underwater.frame.drawCalls > 0 &&
      underwater.schedule?.compositeClaimed === true &&
      underwater.schedule.violations.length === 0,
    { frame: underwater.frame.drawCalls, schedule: underwater.schedule },
  );

  // ---- Camera movement ----------------------------------------------------
  await evaluate(
    `(() => { window.__borovskoCameraControls.teleport(20, -6.18, 0, 0.4, -0.05); return { ok: true }; })()`,
    "borovsko-return",
  );
  await sleep(2500);
  const moved = await evaluate(readSnapshot, "borovsko-moved");
  check(
    "camera movement keeps the schedule clean and frames advancing",
    moved.frame.drawCalls > 0 && moved.schedule?.violations.length === 0 && moved.totals.frames > bor.totals.frames,
    { frame: moved.frame.drawCalls, frames: moved.totals.frames },
  );

  // ---- Case switching / remount ------------------------------------------
  for (let cycle = 0; cycle < 2; cycle += 1) {
    await travel("case-04", "wittenoom", "(() => ({ ok: window.__vpRendering.caseId === 'case-04' }))()");
    await sleep(1200);
    await travel("case-03", "borovsko", "(() => ({ ok: window.__vpRendering.caseId === 'case-03' }))()");
    await sleep(1800);
  }
  const remounted = await evaluate(readSnapshot, "borovsko-remounted");
  check(
    "repeated mount and unmount leaves exactly three targets and one pass copy",
    remounted.targetCount === 3 &&
      new Set(remounted.targets.map((target) => target.id)).size === 3 &&
      new Set(remounted.passes.map((pass) => pass.id)).size === remounted.passes.length,
    { targets: remounted.targets, passes: remounted.passes.map((pass) => pass.id) },
  );
  check(
    "repeated mounting keeps the schedule clean and cumulative telemetry finite",
    remounted.schedule?.violations.length === 0 &&
      Number.isFinite(remounted.totals.passes.composite.drawCalls) &&
      remounted.totals.passes.composite.drawCalls > 0,
    { schedule: remounted.schedule, composite: remounted.totals.passes.composite },
  );
  check(
    "Archive is still not registered",
    remounted.casesSeen.every((caseId) => caseId === "case-03" || caseId === "case-04"),
    remounted.casesSeen,
  );

  const failed = results.filter((result) => !result.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length) {
    console.log("FAILED:", failed.map((failure) => failure.name).join("; "));
    process.exitCode = 1;
  }
} catch (error) {
  console.error("verify-rendering-orchestration failed:", error);
  process.exitCode = 1;
} finally {
  client.close();
}
