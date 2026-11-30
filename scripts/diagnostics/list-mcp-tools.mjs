import { ChromeMcpClient } from "../performance/chrome-mcp.mjs";
const c = new ChromeMcpClient(["--isolated", "--headless", "--no-usage-statistics"]);
await c.init();
const res = await c.send("tools/list", {});
const t = res.tools.find((x) => x.name === "evaluate_script");
console.log(JSON.stringify(t.inputSchema, null, 2));
c.close();
