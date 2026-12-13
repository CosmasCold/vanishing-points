import { ChromeMcpClient } from "../../scripts/performance/chrome-mcp.mjs";

const base = process.env.CASE_URL || "http://127.0.0.1:3200/?fieldDiagnostics";
const client = new ChromeMcpClient(["--viewport=1280x720", "--no-usage-statistics"]);

function parse(result) {
  const text = (result.content ?? []).filter((i) => i.type === "text").map((i) => i.text).join("\n");
  if (result.isError) throw new Error(text);
  const m = text.match(/```json\s*([\s\S]*?)\s*```/);
  return m ? JSON.parse(m[1]) : text;
}

try {
  await client.init();
  parse(await client.newPage(base));
  await new Promise((r) => setTimeout(r, 4000));
  parse(await client.evaluateScript(`async () => {
    for (let i = 0; i < 200 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore?.getState?.().setCase?.("case-04", "case-04-arrival");
    return true;
  }`, 2));
  for (let i = 0; i < 70; i++) {
    await new Promise((r) => setTimeout(r, 5000));
    const info = parse(await client.evaluateScript(`async () => {
      let stats = null;
      try { stats = window.__wittenoom?.stats?.() ?? null; } catch (e) { stats = String(e).slice(0, 100); }
      const overlay = Array.from(document.querySelectorAll("div")).find(d => /CATALOGUING|Preparing|wittenoom-loading/i.test(d.className || "") || /CATALOGUING/i.test(d.textContent || ""));
      return {
        stats,
        body: Boolean(window.__vpPlayerBody),
        canvas: document.querySelector("canvas") ? [document.querySelector("canvas").width, document.querySelector("canvas").height] : null,
        text: (document.body.innerText || "").replace(/\\s+/g, " ").slice(0, 140),
        overlay: overlay ? String(overlay.className).slice(0, 80) : null,
      };
    }`, 2));
    console.log("tick", i, JSON.stringify(info));
    if (info.stats && info.stats.triangles > 2000) break;
  }
  parse(await client.takeScreenshot("artifacts/captures/phase7.11.1/dom-state.png", 2));
  const logs = await client.callTool("list_console_messages", { pageId: 2 });
  console.log("console", JSON.stringify(logs).slice(0, 3000));
} finally {
  client.close();
}
