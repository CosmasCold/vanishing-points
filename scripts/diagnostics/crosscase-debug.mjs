import { ChromeMcpClient } from "../performance/chrome-mcp.mjs";

const c = new ChromeMcpClient(["--isolated", "--headless", "--viewport=900x600", "--no-usage-statistics", "--no-performance-crux"]);

async function main() {
  try {
    await c.init();
    const pageResult = await c.newPage("http://localhost:3002/?voronPerf=1");
    const txt = (pageResult.content ?? []).filter(i => i.type === "text").map(i => i.text).join("\n");
    const m = txt.match(/(\d+):\s*.*\[selected\]/);
    const pageId = m ? parseInt(m[1], 10) : 1;
    console.log("pageId:", pageId);
    await new Promise(r => setTimeout(r, 6000));

    const fn = `(async () => {
      for (let i = 0; i < 120 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
      if (!window.__gameStore) return { _error: "no store" };
      window.__gameStore.getState().setCase("case-01", "case-01-arrival");
      const deadline = Date.now() + 60000;
      while (Date.now() < deadline) {
        if (typeof window.__stElmoEffectComposer !== "undefined") return null;
        await new Promise(r => setTimeout(r, 100));
      }
      return { _error: "timed out" };
    })()`;
    console.log("sending script length:", fn.length);
    const res = await c.evaluateScript(fn, pageId);
    console.log("res keys:", Object.keys(res));
    console.log("res.isError:", res.isError);
    console.log("res:", JSON.stringify(res).slice(0, 1500));
  } catch (e) {
    console.error("caught:", e.message);
  } finally {
    c.close();
  }
}
main();
