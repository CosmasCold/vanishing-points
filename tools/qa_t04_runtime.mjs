import { ChromeMcpClient } from "../scripts/performance/chrome-mcp.mjs";
import fs from "node:fs/promises";

const OUT = "C:/Users/gfrei/OneDrive/Desktop/vanishing-points/docs/screenshots/t04-runtime";
await fs.mkdir(OUT, { recursive: true });

const client = new ChromeMcpClient(["--isolated", "--headless", "--viewport=1280x720"]);
await client.init();
await client.newPage("http://localhost:3000/");
const page = 2;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function parseResult(res) {
  const text = res?.content?.[0]?.text ?? "";
  const m = text.match(/```json\n([\s\S]*?)```/);
  if (!m) return text;
  try {
    const once = JSON.parse(m[1]);
    return typeof once === "string" ? JSON.parse(once) : once;
  } catch {
    return m[1];
  }
}
async function evaluate(fnSource) {
  const res = await client.evaluateScript(fnSource, page);
  if (res?.isError) throw new Error(JSON.stringify(res));
  return parseResult(res);
}

// Seed an Archive save that owns and carries the T-04 calibrator.
await evaluate(`() => {
  const now = new Date().toISOString();
  const items = [{
    instanceId: "equipment-timing-calibrator",
    itemId: "equipment:timing-calibrator",
    category: "equipment",
    name: "VP-T07 Signal-Box Timing Calibrator",
    description: "VP-T07 / Timing Calibrator — acquired field instrument.",
    caseId: null,
    acquiredAt: now,
    storage: "carried",
    examined: false,
    metadata: { kind: "equipment", equipmentId: "timing-calibrator", narrativeToolId: "timing-calibrator" },
  }];
  localStorage.setItem("vanishing-points-investigation", JSON.stringify({
    state: {
      narrativeTools: ["timing-calibrator"],
      session: { phase: "archive", currentAct: 1, currentCaseId: null, currentSceneId: null },
      caseProgress: {}, events: [], observations: [], hypotheses: {}, evidence: {},
      relationships: [], narrativeUnlocks: [], archiveRefsRevealed: [], archiveSurveyRevealed: [],
      wallMapEdges: {}, endingSelection: null,
    },
    version: 2,
  }));
  localStorage.setItem("vp.inventory.v1", JSON.stringify({ state: { items }, version: 1 }));
  location.reload();
  return "seeded-archive";
}`);
console.log("SEED ARCHIVE");

// Wait for Archive shell.
let ready = false;
for (let i = 0; i < 40 && !ready; i++) {
  await sleep(4000);
  const st = await evaluate(`() => {
    const t = document.body.innerText || "";
    return { loaded: !/FOLIO 07-B/.test(t), snippet: t.slice(0, 120) };
  }`);
  if (st.loaded) ready = true;
  console.log("ARCHIVE WAIT", i, JSON.stringify(st).slice(0, 160));
}
await evaluate(`() => { window.__vpInputManager?.setContext("EXPLORATION"); return "ctx"; }`);
await sleep(500);

// Network evidence after initial load.
const network = await client.callTool("list_network_requests", { pageId: page, resourceTypes: ["Other", "Fetch", "XHR"] });
let networkText = "";
try { networkText = JSON.stringify(network, null, 2); } catch { networkText = String(network); }
const glbRequests = [];
try {
  const parsed = JSON.parse(networkText.match(/```json\n([\s\S]*?)```/)?.[1] ?? "[]");
  // best effort: search raw text
} catch {}
const rawNet = networkText;
const glbLines = rawNet.split("\n").filter((l) => /timing_calibrator\.glb/i.test(l));
await fs.writeFile(OUT + "/network-requests-raw.txt", rawNet, "utf8");

// Console evidence.
const consoleMsgs = await client.callTool("list_console_messages", { pageId: page });
await fs.writeFile(OUT + "/console-messages-raw.txt", JSON.stringify(consoleMsgs, null, 2), "utf8");

// 1. Archive inspection: pause menu -> Equipment Loadout -> inspect T-04.
await evaluate(`() => {
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true }));
  return "esc";
}`);
await sleep(1500);
await evaluate(`() => {
  const nav = [...document.querySelectorAll("button")].find((b) => /Survey & optical instruments/.test(b.textContent || ""));
  if (nav) nav.click();
  return Boolean(nav);
}`);
await sleep(1500);
await evaluate(`() => {
  const tray = [...document.querySelectorAll("button")].find((b) => /VP-T07/.test(b.textContent || ""));
  if (tray) tray.click();
  return Boolean(tray);
}`);
await sleep(2000);
const inspectState = await evaluate(`() => {
  const t = document.body.innerText || "";
  return { snippet: t.slice(0, 1200) };
}`);
console.log("INSPECT:", JSON.stringify(inspectState).slice(0, 1000));
await client.takeScreenshot(OUT + "/01_archive_inspection_t04.png", page);

// 2. First-person view in Archive: close menu, equip T-04.
await evaluate(`() => {
  const resume = [...document.querySelectorAll("button")].find((b) => /Resume Fieldwork/.test(b.textContent || ""));
  if (resume) resume.click();
  window.__vpInputManager?.setContext("EXPLORATION");
  return "resumed";
}`);
await sleep(1500);
await evaluate(`() => {
  window.__vpInputManager?.setContext("EXPLORATION");
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "4", code: "Digit4", bubbles: true }));
  return "digit4";
}`);
await sleep(2500);
const firstPersonState = await evaluate(`() => {
  const hud = document.querySelector('[data-testid="vp-equipment-indicator"]');
  const notice = document.querySelector('[data-testid="vp-equipment-notice"]');
  return { hud: hud?.textContent ?? null, notice: notice?.textContent ?? null };
}`);
console.log("FIRSTPERSON:", JSON.stringify(firstPersonState));
await client.takeScreenshot(OUT + "/02_first_person_t04_archive.png", page);

// 3. Field screenshot in a dark environment: Wittenoom (case-04).
// Update saved session to case-04 and reload.
await evaluate(`() => {
  const raw = localStorage.getItem("vanishing-points-investigation");
  const parsed = JSON.parse(raw);
  parsed.state.session = { phase: "case", currentAct: 1, currentCaseId: "case-04", currentSceneId: "case-04-arrival" };
  localStorage.setItem("vanishing-points-investigation", JSON.stringify(parsed));
  location.reload();
  return "reload-case04";
}`);
console.log("RELOAD CASE04");
let caseReady = false;
for (let i = 0; i < 60 && !caseReady; i++) {
  await sleep(4000);
  const st = await evaluate(`() => {
    const t = document.body.innerText || "";
    return { loaded: /WITTENOOM|Case 04|AN-/i.test(t) || !/FOLIO 07-B/.test(t), snippet: t.slice(0, 160) };
  }`);
  if (st.loaded && i > 5) caseReady = true;
  console.log("CASE04 WAIT", i, JSON.stringify(st).slice(0, 180));
}
await evaluate(`() => { window.__vpInputManager?.setContext("EXPLORATION"); return "ctx"; }`);
await sleep(1000);
// Equip T-04 in field.
await evaluate(`() => {
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "4", code: "Digit4", bubbles: true }));
  return "digit4";
}`);
await sleep(3000);
const fieldState = await evaluate(`() => {
  const hud = document.querySelector('[data-testid="vp-equipment-indicator"]');
  return { hud: hud?.textContent ?? null };
}`);
console.log("FIELD:", JSON.stringify(fieldState));
await client.takeScreenshot(OUT + "/03_field_t04_wittenoom.png", page);

// Save a small evidence summary.
const summary = {
  generatedAt: new Date().toISOString(),
  archiveReady: ready,
  caseReady,
  firstPerson: firstPersonState,
  field: fieldState,
  inspectSnippet: inspectState?.snippet?.slice(0, 500),
  glbRequestLines: glbLines,
};
await fs.writeFile(OUT + "/t04-evidence.json", JSON.stringify(summary, null, 2), "utf8");

await client.close();
console.log("DONE");
