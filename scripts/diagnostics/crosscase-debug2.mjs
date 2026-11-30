import { ChromeMcpClient } from "../performance/chrome-mcp.mjs";

const c = new ChromeMcpClient(["--isolated", "--headless", "--viewport=900x600", "--no-usage-statistics", "--no-performance-crux"]);

async function main() {
  try {
    await c.init();
    const pageResult = await c.newPage("http://localhost:3002/?voronPerf=1");
    const txt = (pageResult.content ?? []).filter(i => i.type === "text").map(i => i.text).join("\n");
    const pm = txt.match(/(\d+):\s*.*\[selected\]/);
    const pageId = pm ? parseInt(pm[1], 10) : 1;
    console.log("pageId:", pageId);
    await new Promise(r => setTimeout(r, 6000));

    // long but trivial
    const long = `(async () => {
      ${Array.from({length: 40}, (_, i) => `const v${i} = ${i};`).join("\n      ")}
      return { ok: true, n: 40 };
    })()`;
    console.log("long length:", long.length);
    const r1 = await c.evaluateScript(long, pageId);
    console.log("r1.isError:", r1.isError, "text:", (r1.content??[]).map(i=>i.text).join("\n").slice(0,300));

    // the setCase script but as a named async function (not IIFE)
    const sc = `(async () => {
      for (let i = 0; i < 120 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
      if (!window.__gameStore) return { _error: "no store" };
      window.__gameStore.getState().setCase("case-01", "case-01-arrival");
      return { ok: true };
    })()`;
    console.log("sc length:", sc.length);
    const r2 = await c.evaluateScript(sc, pageId);
    console.log("r2.isError:", r2.isError, "text:", (r2.content??[]).map(i=>i.text).join("\n").slice(0,300));
  } catch (e) { console.error("caught:", e.message); } finally { c.close(); }
}
main();
