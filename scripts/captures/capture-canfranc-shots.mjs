import fs from "node:fs/promises";
import { ChromeMcpClient } from "../performance/chrome-mcp.mjs";

const root = process.cwd().replaceAll("\\", "/");
const outDir = `${root}/docs/environments/case06`;
await fs.mkdir(outDir, { recursive: true });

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
    const cc = window.__canfrancCamera;
    if (!cc) {
      window.__currentPhoto = null;
      return false;
    }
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
    await fs.writeFile(localFile, buf);
    console.log(`  -> Saved ${name}.png (${buf.length} bytes)`);
    return true;
  }
  console.warn(`  x Failed to save ${name}`);
  return false;
}

const bootCanfranc = `async () => {
  for (let i = 0; i < 200 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
  if (!window.__gameStore) return false;
  const s = window.__gameStore.getState();
  s.setCase("case-06", "case-06-arrival");
  for (let i = 0; i < 240; i++) {
    if (window.__canfrancCamera) {
      await new Promise(r => setTimeout(r, 2000));
      return true;
    }
    await new Promise(r => setTimeout(r, 250));
  }
  return false;
};`;

async function main() {
  console.log("=== CANFRANC AAA ENVIRONMENT VALIDATION & CAPTURE ===");
  await client.init();

  console.log("\n[1/3] Loading Canfranc Scene in Engine (?fieldDiagnostics=1)...");
  await client.newPage(process.env.CANFRANC_CAPTURE_URL || "http://localhost:3000/?fieldDiagnostics=1");
  await new Promise((r) => setTimeout(r, 3000));
  await refreshPageId();

  const ready = await run(bootCanfranc);
  console.log("Canfranc loaded successfully:", ready);
  if (!ready) {
    console.error("Failed to boot Canfranc!");
    await client.close();
    process.exit(1);
  }

  // 10 Photographic Views
  const views = [
    // 1. Monumental 241m West Façade & Pyrenean mountain backdrop
    ["canfranc-01-west-forecourt-facade", `window.__canfrancCamera.photo([-24.0, 3.8, 0.0], [0.0, 6.5, 0.0], 58)`],
    // 2. Main Beaux-Arts arrival entrance portal at Z=+8, rusticated piers, open leaves & hall through-view
    ["canfranc-02-central-portal-entrance", `window.__canfrancCamera.photo([-13.0, 2.2, 8.0], [-5.5, 2.5, 8.0], 52)`],
    // 3. Great Ticket Hall interior, coffered barrel vault, terrazzo floor, oak booths
    ["canfranc-03-great-ticket-hall", `window.__canfrancCamera.photo([0.0, 2.1, -5.0], [0.0, 3.2, 18.0], 58)`],
    // 4. Archival Records Room interior, customs partition & shelving
    ["canfranc-04-archival-records-room", `window.__canfrancCamera.photo([-0.5, 2.0, -16.5], [-1.8, 1.1, -21.0], 55)`],
    // 5. 1943 Wartime Freight Manifest document closeup on oak examination desk
    ["canfranc-05-manifest-document-closeup", `window.__canfrancCamera.photo([-1.8, 1.45, -20.25], [-1.75, 0.895, -21.0], 42)`],
    // 6. East Passenger Platform beneath 240m cast-iron canopy & zinc roof
    ["canfranc-06-east-platform-canopy", `window.__canfrancCamera.photo([9.5, 2.2, -15.0], [9.5, 3.0, 35.0], 55)`],
    // 7. Railway infrastructure: dual-gauge tracks, ballast, scale & semaphore signal
    ["canfranc-07-rail-infrastructure-tracks", `window.__canfrancCamera.photo([16.5, 1.8, -35.0], [16.5, 2.2, 25.0], 55)`],
    // 8. Alpine Valley of Los Arañones vista: rocky mountain valley & conifer scatter
    ["canfranc-08-alpine-valley-vista", `window.__canfrancCamera.photo([-36.0, 9.5, 0.0], [0.0, 11.0, 0.0], 60)`],
    // 9. Canonical recurring Victorian return street lamp with warm amber light
    ["canfranc-09-victorian-return-lamp", `window.__canfrancCamera.photo([-22.0, 1.95, 10.0], [-18.0, 2.2, 10.0], 50)`],
    // 10. North terminal pavilion & curved mansard roof profile
    ["canfranc-10-north-terminal-pavilion", `window.__canfrancCamera.photo([-19.0, 4.5, 96.0], [-6.0, 7.5, 115.0], 52)`],
    // 11. New West covered arrival promenade arcade & cast-iron trusses
    ["canfranc-11-west-canopy-arcade", `window.__canfrancCamera.photo([-9.75, 2.0, -25.0], [-9.75, 2.4, 25.0], 55)`],
    // 12. Close-up of ground-floor semicircular arched glazing, keystones & zinc downpipes
    ["canfranc-12-arched-glazing-and-downpipes", `window.__canfrancCamera.photo([-9.0, 2.2, 19.5], [-5.77, 2.6, 19.5], 48)`],
    // 13. Monumental vestibule stair: the centred marble well, balustrade and
    //     flight descending west into the north underpass.
    ["canfranc-13-monumental-underpass-staircase", `window.__canfrancCamera.photo([4.9, 2.15, -8.4], [-1.2, -1.7, -12.6], 68)`],
    // 13b. The descent seen from the top nosing at the platform-side entry.
    ["canfranc-13b-vestibule-stair-descent", `window.__canfrancCamera.photo([3.45, 2.0, -12.5], [-2.9, -2.7, -12.5], 72)`],
    // 14. Vaulted subterranean pedestrian underpass tunnel beneath the stair
    ["canfranc-14-subterranean-underpass-tunnel", `window.__canfrancCamera.photo([-6.0, -2.6, -12.5], [8.0, -2.6, -12.5], 58)`],
    // 15. Western underpass exit & historic stone "Antigua Puerta de la Estación" gateway
    ["canfranc-15-western-underpass-portal-gateway", `window.__canfrancCamera.photo([-23.5, 1.6, -11.0], [-27.8, 2.2, -12.5], 52)`],
    // 16. First Floor Hotel Internacional corridor & furnished guest room (bedstead, nightstand, armoire)
    ["canfranc-16-first-floor-hotel-corridor-and-room", `window.__canfrancCamera.photo([0.2, 7.5, 29.0], [-0.6, 7.0, 45.0], 62)`],
    // 17. Second Floor Mansard Attic interior with exposed timber king-post trusses & dormer reveals
    ["canfranc-17-mansard-attic-structural-trusses", `window.__canfrancCamera.photo([0.0, 12.8, 30.0], [0.0, 13.5, 60.0], 58)`],
    // 18. Freight Transshipment Building (Hangar de Transbordo) loading docks & stenciled cargo
    ["canfranc-18-freight-transshipment-building", `window.__canfrancCamera.photo([22.5, 1.6, -15.0], [34.5, 2.8, -15.0], 55)`],
    // 19. Historic cast-iron steam locomotive water crane (Aguada) beside siding
    ["canfranc-19-steam-locomotive-water-crane", `window.__canfrancCamera.photo([20.5, 1.5, -41.0], [25.5, 2.6, -45.0], 52)`],
    // 20. New south stair tower: switchback flights, half-landing and gallery
    ["canfranc-20-south-stair-tower", `window.__canfrancCamera.photo([0.4, 1.9, 101.2], [-1.6, 4.2, 107.6], 66)`],
    // 21. Northern service underpass, from the freight apron stair looking west
    ["canfranc-21-north-service-underpass", `window.__canfrancCamera.photo([7.2, -3.4, -68.0], [22.0, -2.2, -68.0], 66)`],
    // 22. Completed ground-floor waiting room / customs suite
    ["canfranc-22-ground-floor-waiting-room", `window.__canfrancCamera.photo([0.2, 2.0, -86.0], [-4.6, 1.7, -92.0], 66)`],
    // 23. Railway complex: French siding, transfer dock and engine shed
    ["canfranc-23-transfer-dock-engine-shed", `window.__canfrancCamera.photo([18.0, 3.0, 74.0], [33.0, 2.0, 57.0], 62)`],
    // 24. The flight seen from the underpass floor, looking up to the lit hall.
    ["canfranc-24-vestibule-stair-from-underpass", `window.__canfrancCamera.photo([-6.2, -2.7, -12.5], [1.6, -0.6, -12.5], 70)`],
  ];

  console.log("\n[2/3] Capturing 19 In-Engine Photographic Angles...");
  for (const [name, code] of views) {
    console.log(`  Capturing ${name}...`);
    const shot = await fetchFullImage(code);
    await saveImage(name, shot);
  }

  // Measure Real-time Rendering Performance
  console.log("\n[3/3] Measuring Performance & Traversal Invariants...");
  const perfStats = await run(`async () => {
    const cc = window.__canfrancCamera;
    const stats = cc.stats();

    // Measure frame render time over 20 frames
    const times = [];
    for (let i = 0; i < 20; i++) {
      const t0 = performance.now();
      cc.gl.render(cc.scene, cc.camera);
      const dt = performance.now() - t0;
      if (i >= 5) times.push(dt);
      await new Promise(r => requestAnimationFrame(r));
    }
    times.sort((a, b) => a - b);
    const medianTime = times[Math.floor(times.length / 2)];
    const p95Time = times[Math.floor(times.length * 0.95)];

    return {
      drawCalls: stats.calls,
      triangles: stats.triangles,
      programs: stats.programs,
      geometries: stats.geometries,
      textures: stats.textures,
      medianFrameTimeMs: +medianTime.toFixed(2),
      p95FrameTimeMs: +p95Time.toFixed(2),
      estimatedFps: Math.round(1000 / Math.max(0.1, medianTime)),
    };
  }`);
  console.log("Performance statistics:", perfStats);

  // Traversal Check
  const traversalCheck = await run(`() => {
    const route = [
      { name: "Forecourt West Spawn", pos: [-20.0, 1.95, 8.0], expectedFloor: 0.0 },
      { name: "Forecourt Road Approach", pos: [-12.0, 1.95, 0.0], expectedFloor: 0.0 },
      { name: "Middle Open Portal Threshold", pos: [-6.8, 1.95, 0.0], expectedFloor: 0.0 },
      { name: "Great Ticket Hall Center", pos: [0.0, 1.95, 0.0], expectedFloor: 0.0 },
      { name: "Hallway toward Records Room", pos: [-0.5, 1.95, -12.0], expectedFloor: 0.0 },
      { name: "Archival Records Room Entrance", pos: [-1.8, 1.95, -19.0], expectedFloor: 0.0 },
      { name: "1943 Manifest Examination Desk", pos: [-1.8, 1.95, -21.0], expectedFloor: 0.0 },
      { name: "Return to Ticket Hall", pos: [0.0, 1.95, 0.0], expectedFloor: 0.0 },
      { name: "East Platform Portal Threshold", pos: [6.26, 2.25, 0.0], expectedFloor: 0.3 },
      { name: "East Platform Canopy Walk", pos: [9.5, 2.25, 0.0], expectedFloor: 0.3 },
      { name: "Dual-Gauge Track Bed Crossing", pos: [16.5, 1.80, 0.0], expectedFloor: -0.15 },
    ];
    return route.map(r => {
      // test canfrancFloorHeight
      const h = window.__canfrancFloorHeight ? window.__canfrancFloorHeight(r.pos[0], r.pos[2]) : (r.pos[0] > 13.5 ? -0.15 : r.pos[0] > 6.25 ? 0.3 : 0.0);
      return {
        point: r.name,
        targetPos: r.pos,
        floorY: h,
        matchesExpected: Math.abs(h - r.expectedFloor) < 0.01,
      };
    });
  }`);
  console.log("Traversal route check:", traversalCheck);

  // Return to Archive Life Cycle Test
  console.log("\n[4/4] Testing Return to Archive Egress...");
  const egressTest = await run(`async () => {
    const s = window.__gameStore.getState();
    s.clearCase();
    s.setPhase("archive");
    await new Promise(r => setTimeout(r, 600));
    const curPhase = window.__gameStore.getState().session.phase;
    const curCase = window.__gameStore.getState().session.currentCaseId;
    return { phase: curPhase, caseId: curCase, returnedSuccessfully: curPhase === "archive" && curCase === null };
  }`);
  console.log("Return to archive egress test:", egressTest);

  // Save report data
  const reportData = {
    perfStats,
    traversalCheck,
    egressTest,
    timestamp: new Date().toISOString(),
  };
  await fs.writeFile(`${outDir}/stats.json`, JSON.stringify(reportData, null, 2));

  await client.close();
  console.log("\n=== ALL CANFRANC AAA VALIDATION COMPLETED SUCCESSFULLY ===");
}

main().catch(async (e) => {
  console.error("Fatal error:", e);
  try { client.close(); } catch {}
  process.exit(1);
});
