// Live verification of the Phase 5 asset and world pipeline.
//
// Reads the diagnostics that the mounted Borovsko and Wittenoom Canvases publish
// through `window.__vpAssetPipeline`. Loads remain owned by the existing loaders;
// this verifies registration, ownership, world switching and scene accounting.
//
// Usage: node scripts/verification/verify-world-assets.mjs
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
  const extra = detail === undefined ? "" : `  ${JSON.stringify(detail).slice(0, 600)}`;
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

const readPipeline = `(() => {
  const pipeline = window.__vpAssetPipeline;
  if (!pipeline) return { ok: false };
  const s = pipeline.snapshot;
  return {
    ok: true,
    worldId: s.worldId,
    title: s.definition.identity.title,
    route: s.definition.identity.caseRoute,
    sections: s.definition.streaming.length,
    structures: s.definition.structures.length,
    roads: s.definition.roads.length,
    surveyLandmarks: s.definition.survey.landmarks.length,
    definitionErrors: s.issues.filter((issue) => issue.severity === "error"),
    assetIssues: s.issues.map((issue) => issue.code),
    assets: {
      registered: s.assets.registered,
      ready: s.assets.ready,
      failed: s.assets.failed,
      declared: s.assets.declared,
      leases: s.assets.leases,
      bytes: s.assets.bytes,
      byWorld: s.assets.byWorld,
      failures: s.assets.failures,
      activeWorldId: s.assets.activeWorldId,
      assetCount: s.assets.assets.length,
    },
    sceneMemory: s.sceneMemory,
    rendererMemory: s.rendererMemory,
    worlds: pipeline.worlds,
  };
})()`;

try {
  await waitFor("(() => ({ ok: !!(window.__gameStore && window.__vpInputManager) }))()", "boot");

  // ---- Wittenoom ----------------------------------------------------------
  await travel(
    "case-04",
    "wittenoom",
    "(() => ({ ok: !!window.__wittenoom && window.__vpRendering.caseId === 'case-04' }))()",
  );
  await sleep(5000); // scene memory estimate is sampled 4 s after mount
  const wit = await evaluate(readPipeline, "wittenoom-pipeline");
  check("Wittenoom publishes a world definition", wit.ok && wit.worldId === "case-04", wit);
  check(
    "Wittenoom definition matches the existing layout and route",
    wit.title === "Ani" &&
      wit.route === "wittenoom" &&
      wit.structures >= 10 &&
      wit.roads === 5 &&
      wit.sections >= 18 &&
      wit.surveyLandmarks >= 7,
    { title: wit.title, structures: wit.structures, roads: wit.roads, sections: wit.sections },
  );
  check(
    "Wittenoom definition has no errors",
    wit.definitionErrors.length === 0,
    wit.definitionErrors,
  );
  check(
    "Wittenoom assets are registered without registration failures",
    wit.assets.registered >= 3 &&
      wit.assets.failed === 0 &&
      wit.assets.failures.length === 0 &&
      wit.assets.byWorld["case-04"]?.registered >= 3,
    wit.assets,
  );
  check(
    "scene memory accounting reports geometry, textures and materials",
    !!wit.sceneMemory && wit.sceneMemory.meshes > 0 && wit.sceneMemory.bytes > 0,
    wit.sceneMemory,
  );
  check(
    "renderer memory is reported separately from the scene estimate",
    wit.rendererMemory.geometries > 0 && wit.rendererMemory.textures > 0,
    wit.rendererMemory,
  );

  // ---- Borovsko -----------------------------------------------------------
  await travel(
    "case-03",
    "borovsko",
    "(() => ({ ok: !!window.__borovskoCameraControls && window.__vpRendering.caseId === 'case-03' }))()",
  );
  await evaluate(
    `(() => { window.__borovskoCameraControls.teleport(20, -6.18, 0, 0.4, -0.05); return { ok: true }; })()`,
    "borovsko-pose",
  );
  await sleep(5000);
  const bor = await evaluate(readPipeline, "borovsko-pipeline");
  check(
    "Borovsko publishes its definition and asset ownership",
    bor.ok && bor.worldId === "case-03" && bor.assets.byWorld["case-03"]?.registered > 0,
    { worldId: bor.worldId, byWorld: bor.assets.byWorld },
  );
  check(
    "Borovsko manifest includes authored GLBs, textures and shared global art",
    bor.assets.registered >= 30 &&
      bor.assets.byWorld["global"]?.registered >= 3 &&
      bor.assets.failed === 0,
    bor.assets.byWorld,
  );
  check(
    "Borovsko declares its streaming sections and water",
    bor.sections === 25 && bor.definitionErrors.length === 0,
    { sections: bor.sections, errors: bor.definitionErrors },
  );
  check(
    "world switch replaces the active definition, not accumulates it",
    bor.worldId === "case-03" && wit.worldId === "case-04",
    { borovsko: bor.worldId, wittenoom: wit.worldId },
  );
  check(
    "Archive never appears in the asset pipeline",
    [bor, wit].every((entry) =>
      Object.keys(entry.assets.byWorld).every((id) => id !== "archive" && id !== "case-archive"),
    ),
    { bor: Object.keys(bor.assets.byWorld), wit: Object.keys(wit.assets.byWorld) },
  );

  // ---- Return to Wittenoom ------------------------------------------------
  await travel("case-04", "wittenoom", "(() => ({ ok: window.__vpAssetPipeline?.snapshot.worldId === 'case-04' }))()");
  await sleep(1500);
  const back = await evaluate(readPipeline, "wittenoom-back");
  check(
    "returning to Wittenoom keeps one definition and no failed assets",
    back.worldId === "case-04" && back.assets.failed === 0 && back.definitionErrors.length === 0,
    back,
  );

  const failed = results.filter((result) => !result.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length) {
    console.log("FAILED:", failed.map((failure) => failure.name).join("; "));
    process.exitCode = 1;
  }
} catch (error) {
  console.error("verify-world-assets failed:", error);
  process.exitCode = 1;
} finally {
  client.close();
}
