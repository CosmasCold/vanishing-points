import fs from "node:fs/promises";
import path from "node:path";
import { ChromeMcpClient } from "./chrome-mcp.mjs";

const port = Number(process.argv[2] || 3002);
const root = path.join(process.cwd(), "docs", "case14", "textures4");
await fs.mkdir(root, { recursive: true });
const client = new ChromeMcpClient([
  "--isolated", "--headless", "--viewport=1920x1080",
  "--no-usage-statistics", "--no-performance-crux",
]);
function parse(result) {
  const text = (result.content ?? []).filter(item => item.type === "text")
    .map(item => item.text).join("\n");
  if (result.isError) throw new Error(text);
  const match = text.match(/```json\s*([\s\S]*?)\s*```/);
  return match ? JSON.parse(match[1]) : text;
}
const poses = [
  ["post-detail", [-20, 1.7, 221.6, 3.1416, 0.05]],
  ["pylon-detail", [4.8, 1.7, 219.4, 3.1416, 0.18]],
  ["array-post", [-33.5, 1.7, -134, 0.0, 0.35]],
];
try {
  await client.init();
  const pageText = parse(await client.newPage(`http://localhost:${port}/?voronPerf=1`));
  const pageId = Number([...String(pageText).matchAll(/^(\d+):/gm)].at(-1)?.[1] ?? 2);
  const evaluate = async fn => parse(await client.evaluateScript(fn, pageId));
  await evaluate(`async () => {
    for (let i = 0; i < 200 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore.getState().setCase("case-14", "case-14-arrival");
    for (let i = 0; i < 900 && !window.__voronCamera; i++) await new Promise(r => setTimeout(r, 100));
    await new Promise(r => setTimeout(r, 9000));
    if (!window.__voronGetPerfSnapshot().flashlightOn) {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "f", code: "KeyF", bubbles: true }));
      await new Promise(r => setTimeout(r, 60));
      window.dispatchEvent(new KeyboardEvent("keyup", { key: "f", code: "KeyF", bubbles: true }));
      await new Promise(r => setTimeout(r, 400));
    }
    return true;
  }`);
  for (const [name, pose] of poses) {
    const dataUrl = await evaluate(`async () => {
      window.__voronCamera.teleport(...${JSON.stringify(pose)});
      await new Promise(resolve => {
        let left = 30; const tick = () => --left <= 0 ? resolve() : requestAnimationFrame(tick);
        requestAnimationFrame(tick);
      });
      const source = window.__voronGl.domElement;
      const canvas = document.createElement("canvas");
      canvas.width = 900;
      canvas.height = Math.round(900 * source.height / source.width);
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL("image/jpeg", 0.82);
    }`);
    const base64 = String(dataUrl).split(",")[1] || "";
    await fs.writeFile(path.join(root, `${name}.jpg`), Buffer.from(base64, "base64"));
    console.log("captured", name, base64.length);
  }
} finally {
  client.close();
}
