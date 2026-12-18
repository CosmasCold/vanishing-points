import { ChromeMcpClient } from "../../scripts/performance/chrome-mcp.mjs";
import fs from "node:fs/promises";

const client = new ChromeMcpClient(["--isolated","--headless","--viewport=1280x720"]);
await client.init();
await client.newPage("http://localhost:3000/");
await new Promise(r=>setTimeout(r,8000));
const pages = await client.listPages();
console.log("LISTPAGES:", JSON.stringify(pages).slice(0,800));
const page = 2;
console.log("page",page);
// dispatch Escape to open pause menu
await client.evaluateScript(()=>{ window.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",code:"Escape",bubbles:true})); return true; }, page);
await new Promise(r=>setTimeout(r,6000));
await client.takeScreenshot("C:/Users/gfrei/OneDrive/Desktop/vanishing-points/tools/signal_timing_calibrator/QA/screenshots/stc_inspector.png", page);
console.log("screenshot taken");
await new Promise(r=>setTimeout(r,1000));
await client.close();
