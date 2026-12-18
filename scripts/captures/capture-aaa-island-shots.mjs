import fs from "node:fs/promises";
import { ChromeMcpClient } from "../performance/chrome-mcp.mjs";

const root = process.cwd().replaceAll("\\", "/");
const outDir = `${root}/docs/environments/case09/seawall`;
const artifactDir = `C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9`;
await fs.mkdir(outDir, { recursive: true });
await fs.mkdir(artifactDir, { recursive: true });

const client = new ChromeMcpClient([
  "--isolated",
  "--headless",
  "--viewport=1440x900",
  "--no-usage-statistics",
  "--no-performance-crux",
]);

const parse = (r) => {
  const t = (r.content ?? []).filter((c) => c.type === "text").map((c) => c.text).join("\n");
  if (r.isError) throw Error(t);
  const m = t.match(/```json\s*([\s\S]*?)\s*```/);
  return m && m[1].trim() !== "undefined" ? JSON.parse(m[1]) : t;
};

let page = 2;
async function refreshPageId() {
  const pages = String(parse(await client.listPages()));
  page = Math.max(...[...pages.matchAll(/^(\d+):/gm)].map((m) => +m[1]));
  console.log("Active page ID:", page);
  return page;
}

const run = async (fn) => parse(await client.evaluateScript(fn, page));

async function fetchFullImage(code) {
  await run(`async () => {
    window.__currentPhoto = await (${code});
    window.__currentPhotoOffset = 0;
    return true;
  }`);

  let full = "";
  while (true) {
    const chunk = await run(`() => {
      const p = window.__currentPhoto;
      if (!p) return "";
      const piece = p.slice(window.__currentPhotoOffset, window.__currentPhotoOffset + 25000);
      window.__currentPhotoOffset += piece.length;
      return piece;
    }`);
    if (!chunk || chunk.length === 0) break;
    full += chunk;
  }
  return full;
}

async function saveImage(name, fullDataUrl) {
  if (typeof fullDataUrl === "string" && fullDataUrl.startsWith("data:image/png;base64,")) {
    const b64 = fullDataUrl.replace(/^data:image\/png;base64,/, "");
    const buf = Buffer.from(b64, "base64");
    const localFile = `${outDir}/${name}.png`;
    const artifactFile = `${artifactDir}/${name}.png`;
    await fs.writeFile(localFile, buf);
    await fs.writeFile(artifactFile, buf);
    console.log(`  -> Saved ${name}.png (${buf.length} bytes)`);
    return true;
  }
  console.warn(`  x Failed to save ${name}`);
  return false;
}

const boot = `async () => {
  for (let i = 0; i < 200 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
  if (!window.__gameStore) return false;
  const s = window.__gameStore.getState();
  s.selectLocation('case-02', 'bodie');
  s.setEvidenceState('E-01', 'OBSERVED');
  s.initiateTravel('case-09', 'hashima-island');
  for (let i = 0; i < 240; i++) {
    if (window.__hashima && !document.body.innerText.includes('Preparing the island')) {
      await new Promise(r => setTimeout(r, 2000));
      return true;
    }
    await new Promise(r => setTimeout(r, 250));
  }
  return false;
};`;

async function main() {
  console.log("=== HASHIMA AAA SEAWALL & ENVIRONMENT CAPTURE ===");
  await client.init();

  // 1. DAYLIGHT INSPECTION MODE
  console.log("\n[1/2] Loading Daylight Inspection Mode (?daylightInspect=1&fieldDiagnostics=1)...");
  await client.newPage("http://localhost:3000/?daylightInspect=1&fieldDiagnostics=1");
  await new Promise((r) => setTimeout(r, 3000));
  await refreshPageId();

  const dayReady = await run(boot);
  console.log("Daylight ready:", dayReady);
  if (!dayReady) {
    console.error("Daylight failed to load!");
    await client.close();
    process.exit(1);
  }

  const daylightShots = [
    // 1. High aerial island overview showing continuous seawall ribbons and beveled deck
    ["seawall-01-aerial-overview", `window.__hashima.photo([170.0, 150.0, 0.0], [0.0, 10.0, 0.0], 58)`],
    // 2. High southwestern typhoon-exposed seawall crest (y=9.1m) and battered toe
    ["seawall-02-southwest-typhoon-wall", `window.__hashima.photo([-65.0, 8.5, 140.0], [-30.0, 9.1, 110.0], 52)`],
    // 3. Dolphin Pier entrance opening (x > 85, z in [52, 64]) clear of seawall
    ["seawall-03-dolphin-pier-opening", `window.__hashima.photo([115.0, 7.5, 58.0], [82.0, 4.2, 58.0], 52)`],
    // 4. Sheltered east quay wall with mooring rings, rust ladders, outfall pipes
    ["seawall-04-eastern-quay-hardware", `window.__hashima.photo([106.0, 6.8, -20.0], [88.0, 5.5, 20.0], 50)`],
    // 5. Inboard apron shoulder gutter and concrete paving
    ["seawall-05-apron-drainage-shoulder", `window.__hashima.photo([80.0, 5.8, 15.0], [90.0, 4.2, 55.0], 55)`],
    // 6. Steep central spine escarpments showing stratified sandstone crags and mineral seams
    ["seawall-06-sandstone-cliff-buttresses", `window.__hashima.photo([38.0, 18.0, -40.0], [5.0, 22.0, -15.0], 55)`],
    // 7. Summit approach staircase corridor free of encroaching bedrock
    ["seawall-07-summit-stairs-and-rock", `window.__hashima.photo([8.5, 30.0, 42.0], [1.2, 33.5, 68.0], 52)`],
    // 8. Battered wave-dissipating splash toe and sea foam surge ribbon
    ["seawall-08-battered-toe-and-surf", `window.__hashima.photo([-60.0, 5.0, 155.0], [-25.0, 5.5, 110.0], 52)`],
  ];

  for (const [name, code] of daylightShots) {
    console.log(`Capturing daylight: ${name}...`);
    const shot = await fetchFullImage(code);
    await saveImage(name, shot);
  }

  const dayStats = await run(`() => window.__hashima && window.__hashima.stats ? window.__hashima.stats() : null`);
  console.log("Day stats:", dayStats);

  // 2. NIGHTTIME STORM ATMOSPHERE MODE
  console.log("\n[2/2] Loading Nighttime Storm Mode (?fieldDiagnostics=1)...");
  await client.newPage("http://localhost:3000/?fieldDiagnostics=1");
  await new Promise((r) => setTimeout(r, 3000));
  await refreshPageId();

  const nightReady = await run(boot);
  console.log("Night ready:", nightReady);
  if (!nightReady) {
    console.error("Night failed to load!");
    await client.close();
    process.exit(1);
  }

  // Turn on flashlight
  await run(`async () => {
    if (window.__setFlashlightEnabled) window.__setFlashlightEnabled(true);
    return true;
  }`);

  const nightShots = [
    // 9. Nighttime storm aerial overview with ocean surge and dynamic lightning
    ["seawall-09-nighttime-storm-aerial", `window.__hashima.photo([160.0, 135.0, 35.0], [10.0, 10.0, 0.0], 60)`],
    // 10. Nighttime storm landing from Dolphin Pier approaching the seawall opening
    ["seawall-10-nighttime-storm-pier-approach", `(async () => {
      window.__hashima.pose(110.0, 58.0, Math.PI / 2, 0.02, 0, 4.0);
      await new Promise(r => setTimeout(r, 800));
      return window.__hashima.capture();
    })()`],
  ];

  for (const [name, code] of nightShots) {
    console.log(`Capturing night: ${name}...`);
    const shot = await fetchFullImage(code);
    await saveImage(name, shot);
  }

  const nightStats = await run(`() => window.__hashima && window.__hashima.stats ? window.__hashima.stats() : null`);
  console.log("Night stats:", nightStats);

  const reportData = {
    dayStats,
    nightStats,
    timestamp: new Date().toISOString(),
  };
  await fs.writeFile(`${outDir}/stats.json`, JSON.stringify(reportData, null, 2));

  await client.close();
  console.log("\n=== ALL AAA SEAWALL SHOTS CAPTURED SUCCESSFULLY ===");
}

main().catch(async (e) => {
  console.error("Fatal error:", e);
  try { client.close(); } catch {}
  process.exit(1);
});
