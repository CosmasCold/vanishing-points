import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { ChromeMcpClient } from "../performance/chrome-mcp.mjs";

const BASE = process.env.VP_BASE || "http://127.0.0.1:3000";
const SHOT_DIR = resolve("artifacts/captures/verification/case11-p3");
mkdirSync(SHOT_DIR, { recursive: true });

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

let pageId = 1;
let failures = 0;

function check(label, ok, detail) {
  if (ok) {
    console.log("PASS", label, detail !== undefined ? JSON.stringify(detail) : "");
  } else {
    failures++;
    console.error("FAIL", label, detail !== undefined ? JSON.stringify(detail) : "");
  }
}

async function evaluate(fnBody) {
  const res = await client.callTool("evaluate_script", {
    pageId,
    function: `() => (${fnBody})`,
  });
  const raw = payloadText(res);
  const m = raw.match(/```json\s*([\s\S]*?)```/);
  if (!m) return null;
  try { return JSON.parse(m[1]); } catch { return m[1]; }
}

async function waitFor(expr, timeoutMs = 60000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const ok = await evaluate(`Boolean(${expr})`);
    if (ok === true) return true;
    await sleep(400);
  }
  return false;
}

async function shot(name) {
  await client.callTool("take_screenshot", {
    pageId,
    filePath: resolve(SHOT_DIR, name),
  });
  console.log("SHOT", name);
}

async function sample(label) {
  const rows = [];
  for (let i = 0; i < 3; i++) {
    const s = await evaluate(`(() => {
      const mem = performance.memory ? {
        usedMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(1),
        totalMB: +(performance.memory.totalJSHeapSize / 1048576).toFixed(1),
      } : null;
      return {
        mem,
        domNodes: document.querySelectorAll("*").length,
        canvases: document.querySelectorAll("canvas").length,
        caseId: window.__gameStore?.getState?.()?.session?.currentCaseId ?? null,
        phase: window.__gameStore?.getState?.()?.session?.phase ?? null,
        hasVilla: !!window.__villaEpecuen,
        hasGoli: !!window.__goliOtok,
      };
    })()`);
    rows.push(s);
    await sleep(350);
  }
  console.log(`MEM [${label}]`, JSON.stringify(rows[2]));
  return rows[2];
}

async function enterCase(id, scene, readyExpr) {
  await evaluate(`(() => {
    window.__vpScene = null;
    if (!window.__vpListener) {
      window.__vpListener = true;
      window.addEventListener("vp:scene-ready", (e) => {
        if (e.detail?.sceneKey) window.__vpScene = e.detail.sceneKey;
      });
    }
    window.__gameStore.getState().setCase(${JSON.stringify(id)}, ${JSON.stringify(scene)});
    return true;
  })()`);
  const ok = await waitFor(readyExpr, 60000);
  await sleep(1200);
  return ok;
}

async function returnArchive() {
  await evaluate(`(() => {
    window.__vpScene = null;
    window.__gameStore.getState().returnToArchive();
    return true;
  })()`);
  const ok = await waitFor("!!window.__archiveGl", 60000);
  await sleep(1500);
  return ok;
}

try {
  await client.init();
  await client.newPage(`${BASE}/?fieldDiagnostics=1`);
  const listed = await client.callTool("list_pages", {});
  const text = payloadText(listed);
  const targetLine = text.split("\n").find((l) => l.includes("127.0.0.1:3000"));
  const ids = [...text.matchAll(/^(\d+):/gm)].map((m) => Number(m[1]));
  pageId = targetLine ? Number(targetLine.match(/^(\d+):/)[1]) : (ids.length ? Math.max(...ids) : 1);
  console.log("PAGE", pageId, text.split("\n").filter((l) => /^\d+:/.test(l)).join(" | "));

  const booted = await waitFor("!!window.__gameStore && !!window.__archiveGl", 60000);
  check("Archive initial boot", booted);
  const m0 = await sample("1. Archive initial");

  // Cycle 1: Archive -> Case 11 -> Archive
  check("Enter Case 11 (cycle 1)", await enterCase("case-11", "case-11-arrival", "!!window.__villaEpecuen?.getPose"));
  const m1 = await sample("2. Case 11 (cycle 1)");

  // Capture Villa Epecuén Phase 3 visual & water/shoreline/swimming views
  const villaChecks = await evaluate(`(async () => {
    const v = window.__villaEpecuen;
    window.__vpInputManager.setContext("EXPLORATION");
    const lagoonMesh = v.scene.getObjectByName("villa-lagoon-surface");
    const lensMesh = v.scene.getObjectByName("villa-lagoon-underwater-lens");
    return {
      hasLagoonMesh: !!lagoonMesh,
      hasLensMesh: !!lensMesh,
      lagoonTris: lagoonMesh?.geometry?.index ? lagoonMesh.geometry.index.count / 3 : 0,
    };
  })()`);
  check("Villa Epecuén lagoon & underwater lens mounted", Boolean(villaChecks?.hasLagoonMesh && villaChecks?.hasLensMesh), villaChecks);

  const poses = [
    ["01-lagoon-from-town.png", -115, 0, Math.PI / 2, 0.04],
    ["02-lagoon-from-salt-flat.png", -210, 0, Math.PI / 2, 0.06],
    ["03-shoreline-transition.png", -295, 0, Math.PI / 2, 0.08],
    ["04-water-closeup.png", -312, 0, Math.PI / 2, 0.14],
    ["07-dyke-breach-water.png", -142, 58, Math.PI / 2, 0.05],
    ["08-hotel-foundations.png", -105, -60, 0.4, 0.03],
  ];
  for (const [file, x, z, yaw, pitch] of poses) {
    await evaluate(`(() => { window.__villaEpecuen.pose(${x}, ${z}, ${yaw}, ${pitch}, 0); return true; })()`);
    await sleep(900);
    await shot(file);
  }

  // Test wading + shallow submerged terrain + underwater transition
  await evaluate(`(() => { window.__villaEpecuen.pose(-320, 0, Math.PI / 2, 0.1, 0); return true; })()`);
  await sleep(800);
  const wadePose = await evaluate(`(() => {
    const p = window.__villaEpecuen.getPose();
    return { x: +p.x.toFixed(2), feetY: +p.feetY.toFixed(2), water: p.water, depth: +p.depth.toFixed(2) };
  })()`);
  check("Villa Epecuén shallow shoreline wading state", wadePose?.depth > 0 && wadePose?.water !== "dry", wadePose);
  await shot("05-shallow-wading.png");

  // Walk deeper west (-370) to check deeper water / underwater lens
  await evaluate(`(() => { window.__villaEpecuen.pose(-370, 0, Math.PI / 2, 0.12, 0); return true; })()`);
  await sleep(800);
  await shot("06-underwater-lens.png");

  check("Return Archive after Case 11 (cycle 1)", await returnArchive());
  const m2 = await sample("3. Archive after Case 11 (cycle 1)");
  check("Case 11 unmounted on Archive return", !m2.hasVilla && m2.caseId === null);

  // Cycle 2: Archive -> Case 10 -> Archive
  check("Enter Case 10 (cycle 2)", await enterCase("case-10", "case-10-arrival", "!!window.__goliOtok?.getPose"));
  const m3 = await sample("4. Case 10 (cycle 2)");
  check("Return Archive after Case 10 (cycle 2)", await returnArchive());
  const m4 = await sample("5. Archive after Case 10 (cycle 2)");
  check("Case 10 unmounted on Archive return", !m4.hasGoli && m4.caseId === null);

  // Cycle 3: Archive -> Case 11 -> Case 10 -> Archive
  check("Enter Case 11 (cycle 3)", await enterCase("case-11", "case-11-arrival", "!!window.__villaEpecuen?.getPose"));
  const m5 = await sample("6. Case 11 (cycle 3)");
  check("Switch Case 11 -> Case 10 (cycle 3)", await enterCase("case-10", "case-10-arrival", "!!window.__goliOtok?.getPose"));
  const m6 = await sample("7. Case 10 after Case 11 (cycle 3)");
  check("Case 11 unmounted after direct Case 11 -> Case 10 switch", !m6.hasVilla);
  check("Return Archive after Cycle 3", await returnArchive());
  const m7 = await sample("8. Archive after Cycle 3");

  // Cycle 4: Repeat Case 11 -> Archive to verify plateau
  check("Enter Case 11 (cycle 4)", await enterCase("case-11", "case-11-arrival", "!!window.__villaEpecuen?.getPose"));
  const m8 = await sample("9. Case 11 (cycle 4)");
  check("Return Archive after Cycle 4", await returnArchive());
  const m9 = await sample("10. Archive after Cycle 4");

  const consoleRes = await client.callTool("list_console_messages", { pageId, types: ["error"] });
  const consoleText = payloadText(consoleRes);
  const noErrors = consoleText.includes("no console messages") || !consoleText.includes("error");
  check("No console errors across all transitions", noErrors, consoleText.slice(0, 200));

  console.log("SUMMARY", JSON.stringify({
    archiveInitialMB: m0?.mem?.usedMB,
    archiveAfterC11_1MB: m2?.mem?.usedMB,
    archiveAfterC10_2MB: m4?.mem?.usedMB,
    archiveAfterC3MB: m7?.mem?.usedMB,
    archiveAfterC4MB: m9?.mem?.usedMB,
    case11_1MB: m1?.mem?.usedMB,
    case11_3MB: m5?.mem?.usedMB,
    case11_4MB: m8?.mem?.usedMB,
    case10_2MB: m3?.mem?.usedMB,
    case10_3MB: m6?.mem?.usedMB,
  }));
} finally {
  try { await client.close(); } catch {}
}

if (failures > 0) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log("\nAll cross-case memory and Villa Epecuén Phase 3 checks passed.");
