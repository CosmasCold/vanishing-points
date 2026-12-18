import { ChromeMcpClient } from "../scripts/performance/chrome-mcp.mjs";
const client = new ChromeMcpClient(["--isolated","--headless","--viewport=1280x720"]);
await client.init();
const res = await client.send("tools/list", {});
const names = (res.tools || res.result?.tools || []).map(t=>t.name);
console.log(JSON.stringify(names));
client.close();
