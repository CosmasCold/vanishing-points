import { ChromeMcpClient } from "../scripts/performance/chrome-mcp.mjs";

const OUT = "C:/Users/gfrei/OneDrive/Desktop/vanishing-points/docs/screenshots/equipment-loadout";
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
await sleep(8000);

await evaluate(`() => {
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

// Archive loading: wait until the 3D shell is interactive.
let ready = false;
for (let i = 0; i < 30 && !ready; i++) {
  await sleep(4000);
  const st = await evaluate(`() => {
    const t = document.body.innerText || "";
    return { t: t.slice(0, 200), loaded: !/FOLIO 07-B/.test(t) || /Field Inventory|Resume Fieldwork/.test(t) };
  }`);
  if (st.loaded) ready = true;
  console.log("READY?", i, JSON.stringify(st).slice(0, 200));
}
await evaluate(`() => {
  window.__vpInputManager?.setContext("EXPLORATION");
  return "ctx";
}`);
await sleep(500);
await evaluate(`() => {
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true }));
  return "esc";
}`);
await sleep(1500);
const openState = await evaluate(`() => {
  const t = document.body.innerText || "";
  return { ctx: window.__vpInputManager?.getContext?.(), open: window.__vpInputManager?.getContext?.() === "PAUSED", t: t.slice(0, 400) };
}`);
console.log("MENU:", JSON.stringify(openState).slice(0, 800));

// 1. Inventory → Equipment tab
await evaluate(`() => {
  const nav = [...document.querySelectorAll("button")].find((b) => /Field pack & archive storage/.test(b.textContent || ""));
  if (nav) nav.click();
  return Boolean(nav);
}`);
await sleep(1200);
await evaluate(`() => {
  const tab = [...document.querySelectorAll("button")].find((b) => /^Equipment\\s*0*[0-9]/.test((b.textContent || "").trim()));
  if (tab) tab.click();
  return Boolean(tab);
}`);
await sleep(1200);
const invState = await evaluate(`() => {
  const t = document.body.innerText || "";
  return { snippet: t.slice(0, 1000) };
}`);
console.log("INVENTORY:", JSON.stringify(invState).slice(0, 1200));
await client.takeScreenshot(OUT + "/01_archive_inventory_equipment.png", page);

// 2. Equipment loadout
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
await sleep(1200);
const loadout = await evaluate(`() => {
  const t = document.body.innerText || "";
  const tray = [...document.querySelectorAll("button[data-owned]")].map((b) => ({
    text: (b.textContent || "").trim().slice(0, 50),
    owned: b.getAttribute("data-owned"),
    storage: b.getAttribute("data-storage"),
  }));
  return { snippet: t.slice(0, 1200), tray };
}`);
console.log("LOADOUT:", JSON.stringify(loadout).slice(0, 1800));
await client.takeScreenshot(OUT + "/02_archive_loadout_carried_vs_stored.png", page);
await client.close();
