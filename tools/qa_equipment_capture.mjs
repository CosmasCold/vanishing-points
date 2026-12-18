import { ChromeMcpClient } from "../scripts/performance/chrome-mcp.mjs";
import fs from "node:fs/promises";

const OUT = "C:/Users/gfrei/OneDrive/Desktop/vanishing-points/docs/screenshots/equipment-loadout";
await fs.mkdir(OUT, { recursive: true });

const client = new ChromeMcpClient(["--isolated", "--headless", "--viewport=1280x720"]);
await client.init();
await client.newPage("http://localhost:3000/");
await new Promise((r) => setTimeout(r, 8000));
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

const seed = await evaluate(`() => {
  const now = new Date().toISOString();
  const defs = [
    ["hydrophone-kit", "H-28 Hydrophone Field Kit", "waders", "carried"],
    ["laser-prism-kit", "T-02 Laser Prism Field Instrument", "laser-prism", "carried"],
    ["uv-lamp", "VP-T03 UV Examination Lamp", "uv-lamp", "carried"],
    ["timing-calibrator", "VP-T07 Signal-Box Timing Calibrator", "timing-calibrator", "archive"],
  ];
  const items = defs.map(([id, name, tool, storage]) => ({
    instanceId: "equipment-" + id,
    itemId: "equipment:" + id,
    category: "equipment",
    name,
    description: "Acquired field instrument.",
    caseId: null,
    acquiredAt: now,
    storage,
    examined: false,
    metadata: { kind: "equipment", equipmentId: id, narrativeToolId: tool },
  }));
  localStorage.setItem("vanishing-points-investigation", JSON.stringify({
    state: {
      narrativeTools: ["waders", "laser-prism", "uv-lamp", "timing-calibrator"],
      session: { phase: "archive", currentAct: 1, currentCaseId: null, currentSceneId: null },
      caseProgress: {}, events: [], observations: [], hypotheses: {}, evidence: {},
      relationships: [], narrativeUnlocks: [], archiveRefsRevealed: [], archiveSurveyRevealed: [],
      wallMapEdges: {}, endingSelection: null,
    },
    version: 2,
  }));
  localStorage.setItem("vp.inventory.v1", JSON.stringify({ state: { items }, version: 1 }));
  location.reload();
  return "seeded";
}`);
console.log("SEED:", seed);
await sleep(9000);

const cont = await evaluate(`() => {
  const b = [...document.querySelectorAll("button")].find((el) => /^Continue/.test((el.textContent || "").trim()) && !el.disabled);
  if (!b) return { clicked: false, text: (document.body.innerText || "").slice(0, 300) };
  b.click();
  return { clicked: true };
}`);
console.log("CONTINUE:", JSON.stringify(cont));

// Wait for the Archive scene and pause menu to become usable.
let menuOpen = false;
for (let attempt = 0; attempt < 14 && !menuOpen; attempt++) {
  await sleep(5000);
  await evaluate(`() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true }));
    return "esc";
  }`);
  await sleep(1500);
  const state = await evaluate(`() => {
    const text = document.body.innerText || "";
    return { hasMenu: /Field Inventory|Resume Fieldwork|Equipment Loadout/.test(text), snippet: text.slice(0, 180) };
  }`);
  menuOpen = state.hasMenu;
  console.log("WAIT", attempt, JSON.stringify(state).slice(0, 220));
}

// 1. Archive Inventory → Equipment tab.
const inv = await evaluate(`() => {
  const nav = [...document.querySelectorAll("button")].find((b) => /Field pack & archive storage/.test(b.textContent || ""));
  if (nav) nav.click();
  return Boolean(nav);
}`);
await sleep(1200);
await evaluate(`() => {
  const tab = [...document.querySelectorAll("button")].find((b) => /^Equipment\s*0*[0-9]/.test((b.textContent || "").trim()));
  if (tab) tab.click();
  return Boolean(tab);
}`);
await sleep(1200);
const invState = await evaluate(`() => {
  const text = document.body.innerText || "";
  const rows = [...document.querySelectorAll("button")].map((b) => (b.textContent || "").trim()).filter((t) => /FIELD INVENTORY|CARRIED|ARCHIVE/i.test(t));
  return { text: text.slice(0, 900), rows: rows.slice(0, 12) };
}`);
console.log("INVENTORY:", JSON.stringify(invState).slice(0, 1400));
await client.takeScreenshot(OUT + "/01_archive_inventory_equipment.png", page);

// 2. Archive Equipment Loadout (carried vs stored).
await evaluate(`() => {
  const nav = [...document.querySelectorAll("button")].find((b) => /Survey & optical instruments/.test(b.textContent || ""));
  if (nav) nav.click();
  return Boolean(nav);
}`);
await sleep(1500);
// Inspect the stored timing calibrator to show archive storage custody.
await evaluate(`() => {
  const tray = [...document.querySelectorAll("button")].find((b) => /VP-T07/.test(b.textContent || ""));
  if (tray) tray.click();
  return Boolean(tray);
}`);
await sleep(1200);
const loadoutState = await evaluate(`() => {
  const text = document.body.innerText || "";
  const tray = [...document.querySelectorAll("button[data-owned]")].map((b) => ({
    label: (b.textContent || "").trim().slice(0, 60),
    owned: b.getAttribute("data-owned"),
    storage: b.getAttribute("data-storage"),
  }));
  return { text: text.slice(0, 1100), tray };
}`);
console.log("LOADOUT:", JSON.stringify(loadoutState).slice(0, 1800));
await client.takeScreenshot(OUT + "/02_archive_loadout_carried_vs_stored.png", page);

// 3. Populated radial wheel in exploration.
await evaluate(`() => {
  const resume = [...document.querySelectorAll("button")].find((b) => /Resume Fieldwork/.test(b.textContent || ""));
  if (resume) resume.click();
  window.__vpInputManager?.setContext("EXPLORATION");
  return "resumed";
}`);
await sleep(2000);
await evaluate(`() => {
  window.__vpInputManager?.setContext("EXPLORATION");
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "g", code: "KeyG", bubbles: true }));
  return "keydown";
}`);
await sleep(1000);
const wheelState = await evaluate(`() => {
  const wheel = document.querySelector('[data-testid="vp-equipment-wheel"]');
  const items = [...document.querySelectorAll("[data-wheel-item]")].map((el) => ({
    id: el.getAttribute("data-wheel-item"),
    selected: el.getAttribute("data-selected"),
    text: (el.textContent || "").trim().slice(0, 30),
  }));
  return { open: wheel?.getAttribute("data-open"), items, text: (wheel?.textContent || "").slice(0, 300) };
}`);
console.log("WHEEL:", JSON.stringify(wheelState).slice(0, 1200));
await client.takeScreenshot(OUT + "/03_radial_wheel_populated.png", page);

// 4. Confirm selection by releasing G → HUD shows equipped tool.
await evaluate(`() => {
  window.dispatchEvent(new KeyboardEvent("keyup", { key: "g", code: "KeyG", bubbles: true }));
  return "keyup";
}`);
await sleep(1600);
const hudState = await evaluate(`() => {
  const hud = document.querySelector('[data-testid="vp-equipment-indicator"]');
  const notice = document.querySelector('[data-testid="vp-equipment-notice"]');
  return { hud: hud?.textContent ?? null, notice: notice?.textContent ?? null };
}`);
console.log("HUD_AFTER_WHEEL:", JSON.stringify(hudState));
await client.takeScreenshot(OUT + "/04_hud_equipped_tool.png", page);

// 5. Switch to a different instrument with direct selection (Digit3 → UV lamp).
const before = hudState.hud;
await evaluate(`() => {
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "3", code: "Digit3", bubbles: true }));
  return "digit3";
}`);
await sleep(1800);
const hudAfter = await evaluate(`() => {
  const hud = document.querySelector('[data-testid="vp-equipment-indicator"]');
  const notice = document.querySelector('[data-testid="vp-equipment-notice"]');
  return { hud: hud?.textContent ?? null, notice: notice?.textContent ?? null };
}`);
console.log("SWITCH:", JSON.stringify({ before, after: hudAfter }));
await client.takeScreenshot(OUT + "/05_equipment_switching.png", page);

await client.close();
