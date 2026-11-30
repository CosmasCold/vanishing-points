import fs from "node:fs/promises";
import path from "node:path";
import { ChromeMcpClient } from "./chrome-mcp.mjs";

const port = Number(process.argv[2] || 3002);
const root = path.join(process.cwd(), "docs", "case14", "textures7");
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
  ["fence-east", [-120, 2.4, 214, 3.1416, 0.02]],
  ["fence-corner", [-193, 2.4, 216, 2.4, 0.02]],
  ["gate", [0, 2.2, 208, 3.1416, 0.06]],
  ["array-wide", [-148, 2.6, -128, 0.51, 0.16]]
];

try {
  await client.init();
  const pageText = parse(await client.newPage(`http://localhost:${port}/?voronPerf=1`));
  const pageId = Number([...String(pageText).matchAll(/^(\d+):/gm)].at(-1)?.[1] ?? 2);
  const evaluate = async fn => parse(await client.evaluateScript(fn, pageId));

  // Hook diagnostics before the case (and its materials) is created.
  await evaluate(`() => {
    window.__voronErrors = [];
    const err = console.error.bind(console);
    console.error = (...a) => { window.__voronErrors.push(a.map(String).join(" ").slice(0, 400)); err(...a); };
    window.addEventListener("error", e => window.__voronErrors.push("onerror: " + String(e.message).slice(0, 400)));
    return true;
  }`);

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

  const report = await evaluate(`() => {
    const gl = window.__voronGl;
    const programs = (gl.info.programs || []).map(p => ({
      name: p.name,
      failed: !!(p.diagnostics && p.diagnostics.runnable === false),
      diag: p.diagnostics ? String(p.diagnostics.programLog || p.diagnostics.vertexShader?.log || "").slice(0, 300) : "",
    }));
    const byMat = {};
    let missing = 0;
    window.__voronScene.traverse(o => {
      if (!o.isMesh && !o.isInstancedMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m || !/voron-(metal-plate-02|rusty-metal-04)/.test(m.name || "")) continue;
        byMat[m.name] = (byMat[m.name] || 0) + 1;
        if (!m.map || !m.map.image) missing++;
      }
    });
    return {
      errors: window.__voronErrors.slice(0, 20),
      errorCount: window.__voronErrors.length,
      failedPrograms: programs.filter(p => p.failed),
      programCount: programs.length,
      calls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
      drawMeshesByMaterial: byMat,
      meshesMissingMap: missing,
    };
  }`);
  console.log(JSON.stringify(report, null, 2));

  for (const [name, pose] of poses) {
    const dataUrl = await evaluate(`async () => {
      window.__voronCamera.teleport(...${JSON.stringify(pose)});
      await new Promise(resolve => {
        let left = 30; const tick = () => --left <= 0 ? resolve() : requestAnimationFrame(tick);
        requestAnimationFrame(tick);
      });
      const source = window.__voronGl.domElement;
      const canvas = document.createElement("canvas");
      canvas.width = 960;
      canvas.height = Math.round(960 * source.height / source.width);
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL("image/jpeg", 0.82);
    }`);
    const base64 = String(dataUrl).split(",")[1] || "";
    await fs.writeFile(path.join(root, `${name}.jpg`), Buffer.from(base64, "base64"));
    console.log("captured", name);
  }
} finally {
  client.close();
}
