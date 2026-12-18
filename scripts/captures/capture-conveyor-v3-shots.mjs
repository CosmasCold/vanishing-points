import fs from "node:fs/promises";
import { ChromeMcpClient } from "../performance/chrome-mcp.mjs";

const tag = process.argv[2] === "before" ? "before" : "after";
const root = process.cwd().replaceAll("\\", "/");
const outDir = `${root}/docs/environments/case09/conveyor/${tag}`;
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
    const artifactFile = `${artifactDir}/${tag}-${name}.png`;
    await fs.writeFile(localFile, buf);
    await fs.writeFile(artifactFile, buf);
    console.log(`  -> Saved ${tag}-${name}.png (${buf.length} bytes)`);
    return true;
  }
  console.warn(`  x Failed to save ${tag}-${name}`);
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
  console.log(`=== HASHIMA CONVEYOR CAPTURE [${tag.toUpperCase()}] ===`);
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
    // 1. Full industrial district in neutral daylight
    ["conveyor-01-full-industrial-daylight", `window.__hashima.photo([38.0, 32.0, -78.0], [70.0, 8.0, 0.0], 60)`],
    // 2. Eastern conveyor from historical photographic viewpoint (Wikimedia File:Hashima_Island_16.jpg)
    ["conveyor-02-historical-wikimedia-16", `window.__hashima.photo([71.5, 5.6, -64.0], [75.0, 7.2, -10.0], 55)`],
    // 3. Close-ups of individual concrete portal supports
    ["conveyor-03-concrete-portal-supports-closeup", `window.__hashima.photo([71.2, 5.5, -12.0], [74.8, 6.8, -10.0], 45)`],
    // 4. Broken structural connections and exposed rebar
    ["conveyor-04-broken-connections-exposed-rebar", `window.__hashima.photo([73.2, 9.6, -2.0], [74.8, 10.4, -0.4], 42)`],
    // 5. Ground-level rubble and fallen steel
    ["conveyor-05-ground-rubble-and-fallen-steel", `window.__hashima.photo([77.8, 4.8, 16.0], [75.5, 4.1, 19.5], 50)`],
    // 6. The former transfer area
    ["conveyor-06-former-transfer-ruins", `window.__hashima.photo([68.5, 8.2, 38.0], [75.5, 5.5, 48.5], 55)`],
    // 7. Player-height views beneath the conveyor supports
    ["conveyor-07-player-height-under-portals", `(async () => {
      window.__hashima.pose(74.8, -30.0, 0.0, 0.02, 0, 4.0);
      await new Promise(r => setTimeout(r, 600));
      return window.__hashima.capture();
    })()`],
    // 8. Reverse angle looking north from south apron
    ["conveyor-08-south-approach-reverse-angle", `window.__hashima.photo([77.5, 6.0, 56.0], [74.8, 8.0, 0.0], 55)`],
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
    // 9. Final nighttime storm appearance from historical viewpoint
    ["conveyor-09-nighttime-storm-historical-hero", `(async () => {
      window.__hashima.pose(71.5, -64.0, 0.12, 0.03, 0, 4.0);
      await new Promise(r => setTimeout(r, 800));
      return window.__hashima.capture();
    })()`],
    // 10. Nighttime storm view of the former transfer ruins
    ["conveyor-10-nighttime-storm-transfer-ruins", `(async () => {
      window.__hashima.pose(69.0, 42.0, -0.45, 0.02, 0, 4.0);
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
    tag,
    dayStats,
    nightStats,
    timestamp: new Date().toISOString(),
  };
  await fs.writeFile(`${outDir}/stats.json`, JSON.stringify(reportData, null, 2));

  await client.close();
  console.log(`\n=== ALL CONVEYOR [${tag.toUpperCase()}] SHOTS CAPTURED SUCCESSFULLY ===`);
}

main().catch(async (e) => {
  console.error("Fatal error:", e);
  try { client.close(); } catch {}
  process.exit(1);
});
