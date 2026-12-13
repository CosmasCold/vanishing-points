// Phase 10.8.3 check: player-facing Case 04 display names in the running app.
// 1. Archive field-travel panel (case 04 destination entry).
// 2. Case 04 loading screen.
import { ChromeMcpClient } from "../../scripts/performance/chrome-mcp.mjs";

const BASE = process.env.VP_BASE || "http://127.0.0.1:3000";
const client = new ChromeMcpClient(["--isolated", "--headless", "--viewport=1440x900", "--no-usage-statistics", "--no-performance-crux"]);
const text = (r) => (r.content ?? []).filter((i) => i.type === "text").map((i) => i.text).join("\n");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function parse(r) {
  const t = text(r);
  if (r.isError) throw new Error(t.slice(0, 400));
  const f = t.match(/```json\s*([\s\S]*?)\s*```/);
  const body = (f ? f[1] : t).trim();
  try { return JSON.parse(body); } catch { const s = body.indexOf("{"); return s === -1 ? body : JSON.parse(body.slice(s)); }
}
let pageId = 1;
async function ev(fn) {
  return parse(await client.callTool("evaluate_script", { function: String(fn).trim().replace(/\)\s*\(\)$/, ")"), pageId, waitForStableDom: false }));
}
async function waitFor(expr, timeout = 180000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const v = await ev(`(() => (${expr}))()`);
    if (v?.ok) return v;
    await sleep(500);
  }
  throw new Error(`timeout: ${expr}`);
}

try {
  await client.init();
  const page = await client.newPage(`${BASE}/`);
  const ids = [...text(page).matchAll(/(\d+):/g)].map((m) => Number(m[1]));
  pageId = ids.length ? Math.max(...ids) : 1;
  await waitFor("(() => ({ ok: !!window.__gameStore }))()");
  // Entry screen: wait for ENTER, then enter the Archive.
  await waitFor("(() => ({ ok: [...document.querySelectorAll('button')].some(x => (x.textContent ?? '').trim().toUpperCase() === 'ENTER') }))()", 90000);
  const entered = await ev(`(() => {
    const b = [...document.querySelectorAll('button')].find(x => (x.textContent ?? '').trim().toUpperCase() === 'ENTER');
    b?.click();
    return { ok: !!b };
  })()`);
  console.log("entry", JSON.stringify(entered));
  await sleep(15000);

  // ---- 1. Archive field travel panel ---------------------------------------
  // The wall map opens the travel selector; retry until the Archive has
  // mounted its interaction listener.
  for (let i = 0; i < 20; i++) {
    await ev(`(() => {
      window.dispatchEvent(new CustomEvent("vp:investigation-event", { detail: { type: "PHYSICAL_INTERACTION", targetId: "archive-map" } }));
      return { ok: true };
    })()`);
    await sleep(700);
    const open = await ev(`(() => ({ ok: !!document.querySelector('[role="dialog"]') }))()`);
    if (open.ok) break;
  }
  await waitFor("(() => ({ ok: !!document.querySelector('[role=\"dialog\"]') }))()", 20000);
  await sleep(1200);
  const list = await ev(`(() => {
    const dialog = document.querySelector('[role="dialog"]');
    return { ok: true, list: (dialog?.innerText ?? "").split("\\n").slice(0, 60) };
  })()`);
  console.log("travel-list", JSON.stringify(list.list));

  // Select case 04 (the dossier updates) and read its panel.
  await ev(`(() => { document.querySelector('[data-case="case-04"]')?.click(); return { ok: true }; })()`);
  await sleep(900);
  const dossier = await ev(`(() => {
    const dialog = document.querySelector('[role="dialog"]');
    const t = dialog?.innerText ?? "";
    return {
      ok: true,
      hasWittenoom: /wittenoom/i.test(t),
      hasAni: /\\bAni\\b/.test(t),
      region: /Kars Province/.test(t),
      description: /medieval Armenian capital/i.test(t),
      removedBadge: /REMOVED/.test(t),
      administrative: /FIELD DOSSIER/.test(t) && /UNEXCAVATED/.test(t),
      article: (dialog?.querySelector('article')?.innerText ?? "").replace(/\\n+/g, " | "),
    };
  })()`);
  console.log("dossier", JSON.stringify(dossier));

  // ---- 2. Loading screen ---------------------------------------------------
  await ev(`(() => {
    const btns = [...document.querySelectorAll('button')];
    const begin = btns.find(b => /Begin field visit/i.test(b.textContent ?? ""));
    begin?.click();
    return { ok: !!begin };
  })()`);
  // Poll for the loading overlay text while the case compiles.
  const loading = await ev(`async () => {
    const seen = [];
    const t0 = performance.now();
    while (performance.now() - t0 < 60000) {
      const t = document.body.innerText;
      const small = [...document.querySelectorAll('small')].find(el => /ARCHIVE FIELD CONNECTION/i.test(el.textContent ?? ''));
      if (small) seen.push((small.parentElement?.innerText ?? small.textContent ?? '').replace(/\\n+/g, " | "));
      if (t.includes("CASE 04") && !/ARCHIVE FIELD CONNECTION/i.test(t) && seen.length) break;
      if (t.includes("ANI") && seen.length) break;
      await new Promise(r => setTimeout(r, 120));
    }
    return { ok: true, first: seen[0] ?? null, samples: seen.length };
  }`);
  console.log("loading", JSON.stringify(loading));
  const after = await ev(`(() => {
    const t = document.body.innerText;
    return { ok: true, hasWittenoom: /wittenoom/i.test(t), head: t.replace(/\\n+/g, " | ").slice(0, 320) };
  })()`);
  console.log("case-store", JSON.stringify(after));
} finally {
  client.close();
}
