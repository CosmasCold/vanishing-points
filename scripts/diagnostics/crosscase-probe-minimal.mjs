import { ChromeMcpClient } from "../performance/chrome-mcp.mjs";

const c = new ChromeMcpClient(["--isolated", "--headless", "--viewport=900x600", "--no-usage-statistics", "--no-performance-crux"]);

async function main() {
  try {
    await c.init();
    const np = await c.newPage("http://localhost:3002/?voronPerf=1");
    console.log("newPage keys:", Object.keys(np));
    console.log("newPage:", JSON.stringify(np).slice(0, 600));
    const ev = await c.evaluateScript("async () => ({ ok: true, store: !!window.__gameStore })", 2);
    console.log("eval keys:", Object.keys(ev));
    console.log("eval:", JSON.stringify(ev).slice(0, 800));
  } catch (e) {
    console.error("ERROR:", e.message);
  } finally {
    c.close();
  }
}
main();
