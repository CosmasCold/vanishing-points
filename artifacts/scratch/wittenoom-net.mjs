import { ChromeMcpClient } from "../../scripts/performance/chrome-mcp.mjs";

const base = process.env.CASE_URL || "http://127.0.0.1:3200/?fieldDiagnostics&noStream";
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
  await new Promise((r) => setTimeout(r, 25000));
  const net = await client.callTool("list_network_requests", { pageId: 2 });
  const text = (net.content ?? []).map((c) => c.text).join("\n");
  const failed = text.split("\n").filter((l) => /failed|error|404|500/i.test(l));
  console.log("failed", failed.slice(0, 25).join("\n"));
  const logs = await client.callTool("list_console_messages", { pageId: 2 });
  console.log("console", JSON.stringify(logs).slice(0, 4000));
  const info = parse(await client.evaluateScript(`async () => ({
    stats: window.__wittenoom?.stats?.() ?? null,
    assets: window.__vpAssetPipeline?.snapshot ?? null,
    sceneChildren: (() => { const c = window.__vpAssetPipeline; return null; })(),
  })`, 2));
  console.log("info", JSON.stringify(info).slice(0, 2500));
} finally {
  client.close();
}
