import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ChromeMcpClient } from "./chrome-mcp.mjs";

/** Verifies that interaction states introduce no blur in the Archive:
 *  - the composer has no active depth-of-field pass at any point,
 *  - no rendered element carries a backdrop filter while an interface is open,
 *  - the state returns to the exploration baseline on exit.
 */
const base = process.env.ARCHIVE_URL || "http://127.0.0.1:3000/";
const client = new ChromeMcpClient([
  "--isolated", "--headless", "--viewport=1280x720",
  "--no-usage-statistics", "--no-performance-crux",
]);

function parse(result) {
  const text = (result.content ?? []).filter((i) => i.type === "text").map((i) => i.text).join("\n");
  if (result.isError) throw new Error(text);
  const m = text.match(/```json\s*([\s\S]*?)\s*```/);
  return m ? JSON.parse(m[1]) : text;
}

const capture = `async () => {
  const frame = await new Promise((resolve) => requestAnimationFrame(() => {
    const gl = window.__archiveGl;
    const ctx = gl.getContext();
    const w = gl.domElement.width, h = gl.domElement.height;
    const buf = new Uint8Array(w * h * 4);
    ctx.readPixels(0, 0, w, h, ctx.RGBA, ctx.UNSIGNED_BYTE, buf);
    const out = document.createElement("canvas"); out.width = w; out.height = h;
    const octx = out.getContext("2d");
    const img = octx.createImageData(w, h);
    for (let y = 0; y < h; y++) img.data.set(buf.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    octx.putImageData(img, 0, 0);
    resolve(out.toDataURL("image/png").split(",")[1]);
  }));
  return { png: frame };
}`;

const probe = `async () => {
  const composer = window.__archiveEffectComposer;
  // Depth-of-field is an effect *inside* an EffectPass, not its own pass, so
  // enumerate both levels; otherwise this probe could never see bokeh.
  const effects = [];
  for (const pass of composer?.passes ?? []) {
    for (const effect of pass.effects ?? []) {
      effects.push({
        name: effect.constructor?.name ?? "?",
        enabled: effect.enabled !== false && pass.enabled !== false,
        bokeh: typeof effect.bokehScale === "number" ? effect.bokehScale : null,
        focus: typeof effect.focusDistance === "number" ? effect.focusDistance : null,
      });
    }
  }
  const passes = effects;
  const blurs = [];
  document.querySelectorAll("*").forEach((el) => {
    const s = getComputedStyle(el);
    const v = s.backdropFilter || s.webkitBackdropFilter || "none";
    if (v && v !== "none") blurs.push({ tag: el.tagName, cls: (el.className || "").toString().slice(0, 60), v });
    const f = s.filter;
    if (f && f.includes("blur(") && !f.includes("blur(0px)")) {
      blurs.push({ tag: el.tagName, cls: (el.className || "").toString().slice(0, 60), v: f });
    }
  });
  return { passes, blurCount: blurs.length, blurs: blurs.slice(0, 6) };
}`;

try {
  await client.init();
  await client.newPage(base);
  await new Promise((r) => setTimeout(r, 3000));
  parse(await client.evaluateScript(`async () => {
    for (let i = 0; i < 150 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore.getState().returnToArchive?.();
    return true;
  }`, 2));
  for (let i = 0; i < 150; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    if (parse(await client.evaluateScript(`async () => Boolean(window.__archiveReady)`, 2))) break;
  }
  await new Promise((r) => setTimeout(r, 4000));

  const outDir = "artifacts/captures/verification/verify-interaction-blur";
  mkdirSync(outDir, { recursive: true });
  const report = {};
  writeFileSync(join(outDir, "exploring.png"), Buffer.from(parse(await client.evaluateScript(capture, 2)).png, "base64"));
  report.exploring = parse(await client.evaluateScript(probe, 2));

  // Sitting at the desk / examining a dossier dispatch inspection-start.
  parse(await client.evaluateScript(`async () => {
    window.dispatchEvent(new CustomEvent("archive:inspection-start", { detail: { distance: 0.62 } }));
    return true;
  }`, 2));
  await new Promise((r) => setTimeout(r, 1200));
  writeFileSync(join(outDir, "inspecting.png"), Buffer.from(parse(await client.evaluateScript(capture, 2)).png, "base64"));
  report.inspecting = parse(await client.evaluateScript(probe, 2));

  // CRT terminal: its own interface path.
  parse(await client.evaluateScript(`async () => {
    window.dispatchEvent(new CustomEvent("archive:inspection-start", { detail: { distance: 0.55, lockInput: false } }));
    return true;
  }`, 2));
  await new Promise((r) => setTimeout(r, 1200));
  report.terminal = parse(await client.evaluateScript(probe, 2));

  const dofDuring = report.inspecting.passes.filter((p) => p.bokeh !== null);
  const dofTerminal = report.terminal.passes.filter((p) => p.bokeh !== null);

  parse(await client.evaluateScript(`async () => {
    window.dispatchEvent(new CustomEvent("archive:inspection-end"));
    return true;
  }`, 2));
  await new Promise((r) => setTimeout(r, 1500));
  writeFileSync(join(outDir, "after-exit.png"), Buffer.from(parse(await client.evaluateScript(capture, 2)).png, "base64"));
  report.afterExit = parse(await client.evaluateScript(probe, 2));

  const statements = [
    ["exploration has no depth-of-field pass active", report.exploring.passes.every((p) => !(p.bokeh > 0 && p.enabled))],
    ["examining a dossier adds no bokeh", dofDuring.every((p) => !(p.bokeh > 0 && p.enabled))],
    ["the CRT terminal adds no bokeh", dofTerminal.every((p) => !(p.bokeh > 0 && p.enabled))],
    ["no element blurs the scene while exploring", report.exploring.blurCount === 0],
    ["no element blurs the scene while inspecting", report.inspecting.blurCount === 0],
    ["no element blurs the scene in the terminal", report.terminal.blurCount === 0],
    ["no residual blur after exit", report.afterExit.blurCount === 0 && report.afterExit.passes.every((p) => !(p.bokeh > 0 && p.enabled))],
  ];
  let failed = 0;
  for (const [label, ok] of statements) {
    console.log(ok ? "PASS" : "FAIL", label);
    if (!ok) failed++;
  }
  console.log("effects", JSON.stringify(report.exploring.passes.map((p) => p.name)));
  console.log("dof-effects", JSON.stringify(report.exploring.passes.filter((p) => p.bokeh !== null)));
  console.log("dof-during-inspection", JSON.stringify(report.inspecting.passes.filter((p) => p.bokeh !== null)));
  console.log("blurs", JSON.stringify({ exploring: report.exploring.blurs, inspecting: report.inspecting.blurs, afterExit: report.afterExit.blurs }));
  console.log(`${statements.length - failed}/${statements.length} checks passed`);
  process.exitCode = failed ? 1 : 0;
} finally {
  client.close();
}
