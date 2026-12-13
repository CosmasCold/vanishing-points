// Captures fixed camera poses for Phase 4 before/after rendering comparison.
//
// Usage:
//   node scripts/verification/capture-rendering-poses.mjs <output-directory>
//
// The same script, poses, viewport and dev server are used before and after the
// rendering-framework integration. Screenshots are evidence, not source.
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { ChromeMcpClient } from "../performance/chrome-mcp.mjs";

const BASE = process.env.VP_BASE || "http://127.0.0.1:3000";
const OUT = resolve(process.argv[2] || "artifacts/captures/phase4");
mkdirSync(OUT, { recursive: true });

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

await client.init();
const page = await client.newPage(`${BASE}/?fieldDiagnostics=1`);
const ids = [...payloadText(page).matchAll(/(\d+):/g)].map((m) => Number(m[1]));
const pageId = ids.length ? Math.max(...ids) : 1;

async function evaluate(fn, label) {
  const source = String(fn).trim().replace(/\)\s*\(\)$/, ")");
  const res = await client.callTool("evaluate_script", {
    function: source,
    pageId,
    waitForStableDom: false,
  });
  const raw = payloadText(res);
  if (res.isError) throw new Error(`${label}: ${raw.slice(0, 500)}`);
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
    `(() => {
      window.__gameStore.getState().initiateTravel(${JSON.stringify(caseId)}, ${JSON.stringify(locationId)});
      return { ok: true };
    })()`,
    `travel-${caseId}`,
  );
  return waitFor(ready, `ready-${caseId}`);
}

async function shoot(name) {
  // Let animated targets settle at the fixed pose, then capture the composited
  // viewport exactly as the player sees it.
  await sleep(2500);
  const stats = await evaluate(
    `(() => {
      const canvas = document.querySelector("canvas");
      const gl = canvas?.getContext("webgl2") || canvas?.getContext("webgl");
      return {
        ok: !!canvas,
        drawingBuffer: gl ? [gl.drawingBufferWidth, gl.drawingBufferHeight] : null,
        rendering: window.__vpRendering?.snapshot ?? null,
      };
    })()`,
    `stats-${name}`,
  );
  const file = resolve(OUT, `${name}.png`);
  await client.takeScreenshot(file, pageId);
  console.log(`captured ${name}`, JSON.stringify(stats).slice(0, 300));
}

try {
  await waitFor("(() => ({ ok: !!(window.__gameStore && window.__vpInputManager) }))()", "boot");

  await travel("case-04", "wittenoom", "(() => ({ ok: !!window.__wittenoom }))()");
  await evaluate(
    `(() => { window.__wittenoom.pose(225, -220, 0); window.__vpInputManager.setContext("EXPLORATION"); return { ok: true }; })()`,
    "wittenoom-arrival",
  );
  await shoot("wittenoom-arrival");
  await evaluate(
    `(() => { window.__wittenoom.pose(0, 0, 1.2); return { ok: true }; })()`,
    "wittenoom-town",
  );
  await shoot("wittenoom-town");

  await travel("case-03", "borovsko", "(() => ({ ok: !!window.__borovskoCameraControls }))()");
  // The bridge-approach teleport used during development put the camera inside
  // the deck and produced a black frame, so it is not a valid comparison pose.
  // The reservoir pose below is the Borovsko comparison.
  await evaluate(
    `(() => { window.__borovskoCameraControls.teleport(20, -6.18, 0, 0.4, -0.05); return { ok: true }; })()`,
    "borovsko-reservoir",
  );
  await shoot("borovsko-reservoir");

  console.log(`wrote ${OUT}`);
} finally {
  client.close();
}
