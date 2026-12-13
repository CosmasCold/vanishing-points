// Live verification of the Phase 4 shared rendering framework.
//
// Drives the real app through the Chrome DevTools MCP harness. Nothing here is a
// synthetic render: it reads the framework state that the mounted Borovsko and
// Wittenoom Canvases registered, plus the frame counters the renderer produced.
//
// Usage: node scripts/verification/verify-rendering-runtime.mjs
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
  const extra = detail === undefined ? "" : `  ${JSON.stringify(detail).slice(0, 500)}`;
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
  const r = window.__vpRendering;
  const s = r.snapshot;
  return {
    ok: !!s,
    caseId: s.caseId,
    profile: s.profile ? { caseId: s.profile.caseId, preset: s.profile.postPreset, label: s.profile.label, fog: s.profile.fog, shadows: s.profile.shadows, water: s.profile.water } : null,
    configuration: s.configuration,
    capabilities: s.capabilities,
    passes: s.passes.map((p) => p.id),
    problems: s.passProblems,
    targets: s.targets.map((t) => ({ id: t.id, kind: t.kind, caseId: t.caseId, width: t.width, height: t.height })),
    frame: s.frame,
    totals: s.totals,
    casesSeen: s.casesSeen,
  };
})()`;

try {
  await waitFor(
    "(() => ({ ok: !!(window.__gameStore && window.__vpInputManager) }))()",
    "boot",
  );

  // ---- Wittenoom ----------------------------------------------------------
  const wit = await travel("case-04", "wittenoom", "(() => ({ ok: !!window.__wittenoom && window.__vpRendering.caseId === 'case-04' }))()");
  check("Wittenoom registers the case with the framework", wit.ok, wit);
  await sleep(2500);
  const witSnap = await evaluate(readSnapshot, "wittenoom-snapshot");
  check(
    "Wittenoom profile keeps its own fog and sky identity",
    witSnap.profile?.preset === "wittenoom" &&
      witSnap.profile.fog.color === "#11161b" &&
      witSnap.profile.fog.kind === "exp2" &&
      witSnap.profile.water === undefined,
    { profile: witSnap.profile },
  );
  check(
    "Wittenoom declares scene and post passes with no problems",
    witSnap.passes.includes("scene:render:case-04") &&
      witSnap.passes.some((id) => id.endsWith(":grade")) &&
      witSnap.problems.length === 0,
    { passes: witSnap.passes, problems: witSnap.problems },
  );
  check(
    "Wittenoom has no water render targets",
    witSnap.targets.length === 0,
    { targets: witSnap.targets },
  );
  check(
    "renderer configuration is the shared effective contract",
    witSnap.configuration.toneMapping === 0 &&
      witSnap.configuration.toneMappingExposure === 1.08 &&
      witSnap.configuration.maxPixelRatio === 1.5,
    witSnap.configuration,
  );
  check(
    "real frames are counted (draw calls, triangles, programs)",
    witSnap.frame && witSnap.frame.drawCalls > 0 && witSnap.frame.triangles > 0 && witSnap.frame.programs > 0,
    witSnap.frame,
  );
  check(
    "session totals are cumulative and separate from the frame",
    witSnap.totals.frames > 1 && witSnap.totals.drawCalls >= witSnap.frame.drawCalls,
    { frame: witSnap.frame.drawCalls, totals: witSnap.totals },
  );

  // ---- Borovsko -----------------------------------------------------------
  const bor = await travel("case-03", "borovsko", "(() => ({ ok: !!window.__borovskoCameraControls && window.__vpRendering.caseId === 'case-03' }))()");
  check("Borovsko registers the case with the framework", bor.ok, bor);
  await evaluate(
    `(() => {
      window.__borovskoCameraControls.teleport(20, -6.18, 0, 0.4, -0.05);
      window.__vpInputManager.setContext("EXPLORATION");
      return { ok: true };
    })()`,
    "borovsko-water-pose",
  );
  await sleep(4000);
  const borSnap = await evaluate(readSnapshot, "borovsko-snapshot");
  check(
    "Borovsko profile keeps its own fog, sky and water identity",
    borSnap.profile?.preset === "borovsko" &&
      borSnap.profile.fog.kind === "linear" &&
      borSnap.profile.fog.color === "#263647" &&
      borSnap.profile.water?.reflection === true,
    { profile: borSnap.profile },
  );
  const targetKinds = borSnap.targets.map((target) => target.kind).sort();
  check(
    "water reflection, refraction and runoff targets are registered",
    borSnap.targets.length === 3 &&
      ["reflection", "refraction", "runoff"].every((kind) => targetKinds.includes(kind)),
    { targets: borSnap.targets },
  );
  const passIndex = (id) => borSnap.passes.indexOf(id);
  check(
    "water pass order is reflection → refraction → surface → underwater lens",
    passIndex("water:borovsko:reflection") >= 0 &&
      passIndex("water:borovsko:reflection") < passIndex("water:borovsko:refraction") &&
      passIndex("water:borovsko:refraction") < passIndex("water:borovsko:surface") &&
      passIndex("water:borovsko:surface") < passIndex("water:borovsko:underwater-lens"),
    { passes: borSnap.passes },
  );
  check(
    "Borovsko declares no pass problems",
    borSnap.problems.length === 0,
    borSnap.problems,
  );
  const waterPasses = (borSnap.frame?.passes ?? []).filter((pass) => pass.id.startsWith("water:"));
  check(
    "reflection and refraction passes report their own draw calls",
    waterPasses.some((pass) => pass.id.endsWith("reflection") && pass.drawCalls > 0) &&
      waterPasses.some((pass) => pass.id.endsWith("refraction") && pass.drawCalls > 0),
    { waterPasses },
  );
  check(
    "main frame draw calls exceed either water capture",
    borSnap.frame.drawCalls > Math.max(...waterPasses.map((pass) => pass.drawCalls), 0),
    { frame: borSnap.frame.drawCalls, waterPasses },
  );

  // ---- repeated switching -------------------------------------------------
  await travel("case-04", "wittenoom", "(() => ({ ok: window.__vpRendering.caseId === 'case-04' }))()");
  await sleep(1500);
  const back = await evaluate(readSnapshot, "wittenoom-back");
  await travel("case-03", "borovsko", "(() => ({ ok: window.__vpRendering.caseId === 'case-03' }))()");
  await sleep(2500);
  const again = await evaluate(readSnapshot, "borovsko-again");

  const unique = (list) => new Set(list).size === list.length;
  check(
    "case switching leaves no Wittenoom targets behind",
    back.targets.length === 0,
    { targets: back.targets },
  );
  check(
    "Borovsko re-registers exactly one copy of every pass",
    unique(again.passes) && again.targets.length === 3,
    { passes: again.passes, targets: again.targets.length },
  );
  check(
    "profiles are replaced, not accumulated",
    again.profile?.caseId === "case-03" && back.profile?.caseId === "case-04",
    { back: back.profile?.caseId, again: again.profile?.caseId },
  );
  check(
    "cases seen are limited to the integrated cases (Archive untouched)",
    again.casesSeen.every((caseId) => caseId === "case-03" || caseId === "case-04"),
    again.casesSeen,
  );

  const failed = results.filter((result) => !result.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length) {
    console.log("FAILED:", failed.map((failure) => failure.name).join("; "));
    process.exitCode = 1;
  }
} catch (error) {
  console.error("verify-rendering-runtime failed:", error);
  process.exitCode = 1;
} finally {
  client.close();
}
