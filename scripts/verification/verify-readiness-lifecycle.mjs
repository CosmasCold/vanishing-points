// Headless verification of loading-overlay dismissal and destination readiness.
//
// Usage: VP_BASE=http://127.0.0.1:3127 node scripts/verification/verify-readiness-lifecycle.mjs
//
// Each destination must release its overlay only after the lifecycle store
// reports genuine preparation, and the released frame must not be black. A
// second visit to the same destination reuses the module-level store, which is
// the case that previously left the overlay up and the main scene gated.
import { inflateSync } from "node:zlib";
import { ChromeMcpClient } from "../performance/chrome-mcp.mjs";

const BASE = process.env.VP_BASE || "http://127.0.0.1:3000";
const client = new ChromeMcpClient([
  "--isolated",
  "--headless",
  "--viewport=1280x720",
  "--no-usage-statistics",
  "--no-performance-crux",
]);

const payloadText = (res) =>
  (res?.content ?? []).map((c) => c.text ?? "").join("\n") || JSON.stringify(res ?? {});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let pageId = null;
let passes = 0;
let failures = 0;

function check(name, ok, detail) {
  if (ok) {
    passes++;
    console.log(`PASS  ${name}`, detail === undefined ? "" : JSON.stringify(detail));
  } else {
    failures++;
    console.log(`FAIL  ${name}`, detail === undefined ? "" : JSON.stringify(detail));
  }
}

async function evaluate(fn, label = "eval") {
  const source = String(fn).trim().replace(/\)\s*\(\)$/, ")");
  const res = await client.callTool("evaluate_script", {
    function: source,
    pageId,
    waitForStableDom: false,
  });
  const raw = payloadText(res);
  if (res.isError) throw new Error(`${label}: ${raw.slice(0, 600)}`);
  const fenced = raw.match(/```json\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1] : raw;
  try {
    return JSON.parse(body);
  } catch {
    const start = body.indexOf("{");
    if (start === -1) return body.trim();
    try {
      return JSON.parse(body.slice(start));
    } catch {
      return body.trim();
    }
  }
}

async function waitFor(expr, timeoutMs = 30000, interval = 250) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const value = await evaluate(`(() => (${expr}))()`, "waitFor");
    if (value) return value;
    await sleep(interval);
  }
  return null;
}

/**
 * Decodes the screenshot's 8-bit PNG and returns luma statistics for a centre
 * crop, which excludes the perf HUD and every screen-edge UI element.
 */
function decodeLuma(png) {
  let offset = 8;
  let width = 0;
  let height = 0;
  let colorType = 6;
  let bitDepth = 8;
  const idat = [];
  while (offset < png.length) {
    const length = png.readUInt32BE(offset);
    const type = png.toString("ascii", offset + 4, offset + 8);
    const data = png.subarray(offset + 8, offset + 8 + length);
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      if (data[12] !== 0) throw new Error("interlaced PNG unsupported");
    } else if (type === "IDAT") {
      idat.push(data);
    } else if (type === "IEND") {
      break;
    }
    offset += 12 + length;
  }
  if (bitDepth !== 8) throw new Error(`unsupported PNG bit depth ${bitDepth}`);
  const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 0 ? 1 : 0;
  if (!channels) throw new Error(`unsupported PNG color type ${colorType}`);
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const pixels = Buffer.alloc(stride * height);
  let pos = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[pos++];
    const row = raw.subarray(pos, pos + stride);
    pos += stride;
    const out = pixels.subarray(y * stride, (y + 1) * stride);
    const prior = y > 0 ? pixels.subarray((y - 1) * stride, y * stride) : null;
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? out[x - channels] : 0;
      const b = prior ? prior[x] : 0;
      const c = prior && x >= channels ? prior[x - channels] : 0;
      let value = row[x];
      if (filter === 1) value += a;
      else if (filter === 2) value += b;
      else if (filter === 3) value += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        value += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      out[x] = value & 0xff;
    }
  }
  const x0 = Math.floor(width * 0.25), x1 = Math.floor(width * 0.95);
  const y0 = Math.floor(height * 0.4), y1 = Math.floor(height * 0.9);
  let sum = 0, max = 0, lit = 0, count = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = y * stride + x * channels;
      const luma = 0.2126 * pixels[i] + 0.7152 * pixels[i + (channels > 2 ? 1 : 0)] + 0.0722 * pixels[i + (channels > 2 ? 2 : 0)];
      sum += luma;
      if (luma > max) max = luma;
      if (luma > 8) lit++;
      count++;
    }
  }
  return { mean: +(sum / count).toFixed(2), max: +max.toFixed(1), litRatio: +(lit / count).toFixed(3), width, height };
}

async function frameLuma(label) {
  const res = await client.callTool("take_screenshot", { pageId });
  const image = (res?.content ?? []).find((entry) => entry.type === "image");
  if (!image?.data) return { error: "no screenshot image", content: (res?.content ?? []).map((c) => c.type) };
  try {
    const stats = decodeLuma(Buffer.from(image.data, "base64"));
    console.log(`   ${label} luma`, JSON.stringify(stats));
    return stats;
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

// Walks ancestors so an overlay whose parent has opacity 0 is dismissed even
// though its own computed opacity is 1 and its text is still in the DOM.
const overlayState = `(() => {
  const phrases = ["PREPARING", "CATALOGUE", "CHECKSUMS", "LIGHTHOUSE LOG", "RESERVOIR"];
  const matches = [...document.querySelectorAll("div")].filter((el) => {
    const text = (el.textContent || "").toUpperCase();
    return phrases.some((phrase) => text.includes(phrase));
  });
  const label = matches.sort((a, b) => (a.textContent || "").length - (b.textContent || "").length)[0];
  if (!label) return { present: false, dismissed: true };
  let effectiveOpacity = 1;
  let pointer = "auto";
  for (let el = label; el; el = el.parentElement) {
    const style = getComputedStyle(el);
    effectiveOpacity *= Number(style.opacity);
    if (style.pointerEvents === "none") pointer = "none";
  }
  return {
    present: true,
    effectiveOpacity: +effectiveOpacity.toFixed(3),
    pointerEvents: pointer,
    dismissed: effectiveOpacity < 0.02 || pointer === "none",
  };
})()`;

async function consoleErrors() {
  const logs = await client.callTool("list_console_messages", { pageId, types: ["error"] });
  return payloadText(logs);
}

try {
  await client.init();
  const page = await client.newPage(`${BASE}/`);
  const ids = [...payloadText(page).matchAll(/(\d+):/g)].map((m) => Number(m[1]));
  pageId = ids.length ? Math.max(...ids) : 1;

  const enterReady = await waitFor(
    `(() => { const b = [...document.querySelectorAll("button")].find((el) => /enter/i.test(el.textContent || "")); return Boolean(b && !b.disabled); })()`,
    120000,
    400,
  );
  check("boot: ENTER becomes available", Boolean(enterReady));

  await evaluate(
    `(() => { const b = [...document.querySelectorAll("button")].find((el) => /enter/i.test(el.textContent || "")); b?.click(); return Boolean(b); })()`,
    "enter",
  );

  const archiveReady = await waitFor("window.__archiveReady === true", 180000, 500);
  check("archive: lifecycle reports ready", Boolean(archiveReady));
  await sleep(1500);
  const archiveOverlay = await evaluate(overlayState, "archive overlay");
  check("archive: loading overlay dismissed after readiness", archiveOverlay.dismissed, archiveOverlay);
  const archiveFrame = await frameLuma("archive");
  check("archive: released frame is not black", archiveFrame.mean > 2 && archiveFrame.litRatio > 0.02, archiveFrame);

  async function travel(caseId, route, readyExpr) {
    await evaluate(
      `(() => { window.__vpTravelAt = performance.now(); window.__gameStore.getState().initiateTravel(${JSON.stringify(caseId)}, ${JSON.stringify(route)}); return window.__gameStore.getState().session.phase; })()`,
      `travel ${caseId}`,
    );
    // A repeat visit must first observe the destination's reset. Otherwise the
    // module-level store still reports the previous visit as ready and the
    // probe would accept a scene that has not been prepared at all.
    await waitFor(`(() => !(${readyExpr}))()`, 30000, 200);
    const ready = await waitFor(readyExpr, 180000, 500);
    const elapsed = await evaluate("(() => Math.round(performance.now() - (window.__vpTravelAt || performance.now())))()");
    return { ready, elapsed };
  }

  async function returnToArchive() {
    await evaluate(
      "(() => { window.__gameStore.getState().returnToArchive(); return window.__gameStore.getState().session.phase; })()",
      "return",
    );
    return waitFor("window.__archiveReady === true", 180000, 500);
  }

  const stElmo = await travel(
    "case-01",
    "st-elmo-lighthouse",
    "Boolean(window.__stElmoLifecycle && window.__stElmoLifecycle.isPlayableReady())",
  );
  check("case-01: lifecycle reports ready", Boolean(stElmo.ready), stElmo);
  await sleep(1600);
  const stElmoState = await evaluate(
    `(() => { const s = window.__stElmoLifecycle.getSnapshot(); return { stage: s.stage, warmedMeshes: s.warmedMeshes, totalPrograms: s.totalPrograms, components: Object.values(s.readyComponents || {}).filter(Boolean).length }; })()`,
  );
  check(
    "case-01: real preparation before readiness",
    stElmoState.warmedMeshes > 0 && stElmoState.totalPrograms > 0 && stElmoState.components >= 5,
    stElmoState,
  );
  const stElmoOverlay = await evaluate(overlayState, "st elmo overlay");
  check("case-01: loading overlay dismissed after readiness", stElmoOverlay.dismissed, stElmoOverlay);
  const stElmoFrame = await frameLuma("case-01");
  check("case-01: released frame is not black", stElmoFrame.mean > 2 && stElmoFrame.litRatio > 0.02, stElmoFrame);

  check("archive: ready after returning from case-01", Boolean(await returnToArchive()));

  async function borovskoRound(label) {
    const visit = await travel(
      "case-03",
      "borovsko",
      "Boolean(window.__borovskoLifecycle && window.__borovskoLifecycle.isPlayableReady())",
    );
    check(`${label}: lifecycle reports ready`, Boolean(visit.ready), visit);
    await sleep(1800);
    const state = await evaluate(
      `(() => { const s = window.__borovskoLifecycle.getSnapshot(); return { stage: s.stage, warmedMeshes: s.warmedMeshes, totalPrograms: s.totalPrograms, components: Object.values(s.readyComponents || {}).filter(Boolean).length }; })()`,
    );
    check(
      `${label}: real preparation before readiness`,
      state.warmedMeshes > 0 && state.totalPrograms > 0 && state.components >= 5,
      state,
    );
    const overlay = await evaluate(overlayState, `${label} overlay`);
    check(`${label}: loading overlay dismissed after readiness`, overlay.dismissed, overlay);
    const frame = await frameLuma(label);
    check(`${label}: released frame is not black`, frame.mean > 2 && frame.litRatio > 0.02, frame);
    const diagnostics = await evaluate(
      `(() => {
        const gl = window.__borovskoGl, scene = window.__borovskoScene;
        const camera = scene ? (() => { let found = null; scene.traverse((o) => { if (!found && o.isPerspectiveCamera) found = o; }); return found; })() : null;
        const target = gl?.getRenderTarget?.() ?? null;
        const ctx = gl?.getContext?.() ?? null;
        return {
          renderTarget: target ? { width: target.width, height: target.height } : null,
          glViewport: ctx ? Array.from(ctx.getParameter(ctx.VIEWPORT)) : null,
          glScissorBox: ctx ? Array.from(ctx.getParameter(ctx.SCISSOR_BOX)) : null,
          glScissorEnabled: ctx ? ctx.isEnabled(ctx.SCISSOR_TEST) : null,
          scissorTest: gl?.getScissorTest?.() ?? null,
          autoClear: gl?.autoClear ?? null,
          shadows: gl?.shadowMap?.enabled ?? null,
          camera: camera ? { position: camera.position.toArray().map((v) => +v.toFixed(2)), rotation: [camera.rotation.x, camera.rotation.y, camera.rotation.z].map((v) => +v.toFixed(3)) } : null,
        };
      })()`,
      `${label} diagnostics`,
    );
    return { overlay, frame, diagnostics };
  }

  const first = await borovskoRound("case-03 (first visit)");
  check("archive: ready after returning from case-03", Boolean(await returnToArchive()));
  const repeat = await borovskoRound("case-03 (repeat visit)");
  check("case-03: repeat visit keeps the overlay dismissed", repeat.overlay.dismissed, repeat.overlay);

  const errors = await consoleErrors();
  const scissorErrors = (errors.match(/glScissor[^\n]*width\s*<\s*0/g) || []).length;
  check("console: no negative glScissor dimensions", scissorErrors === 0, { scissorErrors });
  const errorCount = (errors.match(/\[error\]/g) || []).length;
  check("console: no console errors during readiness run", errorCount === 0, { errorCount, sample: errors.slice(0, 1200) });
  console.log("diagnostics", JSON.stringify({ first: first.diagnostics, repeat: repeat.diagnostics }, null, 2));
} catch (error) {
  failures++;
  console.log("harness error:", error instanceof Error ? error.message : error);
} finally {
  console.log(`\n${passes}/${passes + failures} checks passed`);
  client.close();
  process.exit(failures ? 1 : 0);
}
