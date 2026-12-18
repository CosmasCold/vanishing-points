import fs from "node:fs/promises";
import { ChromeMcpClient } from "../performance/chrome-mcp.mjs";

const root = process.cwd().replaceAll("\\", "/");
const outDir = `${root}/docs/environments/case13`;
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
    const vc = window.__veyrskCamera;
    if (!vc) {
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

    // Copy to public/images for the field atlas if view 1
    if (name === "veyrsk-01-panoramic-arrival-vista") {
      await fs.writeFile(`${root}/public/images/veyrsk-field-atlas.png`, buf);
      console.log(`  -> Updated public/images/veyrsk-field-atlas.png`);
    }
    return true;
  }
  console.warn(`  x Failed to save ${name}`);
  return false;
}

const bootVeyrsk = `async () => {
  for (let i = 0; i < 200 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
  if (!window.__gameStore) return false;
  const s = window.__gameStore.getState();
  s.setCase("case-13", "case-13-arrival");
  for (let i = 0; i < 240; i++) {
    if (window.__veyrskCamera) {
      await new Promise(r => setTimeout(r, 2000));
      return true;
    }
    await new Promise(r => setTimeout(r, 100));
  }
  return false;
}`;

try {
  console.log("Navigating to http://localhost:3000...");
  await client.navigatePage("http://localhost:3000");
  await refreshPageId();

  console.log("Booting Veyrsk Case 13...");
  const booted = await run(bootVeyrsk);
  console.log("Boot status:", booted);

  if (!booted) {
    throw new Error("Veyrsk failed to mount within timeout.");
  }

  // Measure performance stats with active 20-frame render loop
  console.log("\nMeasuring Real-Time Performance Profile...");
  const perfStats = await run(`async () => {
    const vc = window.__veyrskCamera;
    if (!vc) return null;

    const times = [];
    for (let i = 0; i < 20; i++) {
      const t0 = performance.now();
      vc.gl.render(vc.scene, vc.camera);
      const dt = performance.now() - t0;
      if (i >= 5) times.push(dt);
      await new Promise(r => requestAnimationFrame(r));
    }
    times.sort((a, b) => a - b);
    const median = times[Math.floor(times.length / 2)] || 0;
    const p95 = times[Math.floor(times.length * 0.95)] || 0;
    const s = vc.stats();

    return {
      drawCalls: s.calls,
      triangles: s.triangles,
      programs: s.programs,
      geometries: s.geometries,
      textures: s.textures,
      medianFrameTimeMs: Math.round(median * 10) / 10,
      p95FrameTimeMs: Math.round(p95 * 10) / 10,
      estimatedFps: median > 0 ? Math.round(1000 / median) : 60
    };
  }`);
  console.log("\n[PERFORMANCE PROFILE - VEYRSK CASE 13]");
  console.log(JSON.stringify(perfStats, null, 2));

  // Photographic viewpoints across all districts
  const views = [
    {
      name: "veyrsk-01-panoramic-arrival-vista",
      pos: [-6.0, 3.2, 142.0],
      target: [0.0, 14.0, 0.0],
      fov: 55,
      desc: "Panoramic arrival reveal looking north from coastal pier toward Veyrsk and Mount Veyrsk in Arctic twilight.",
    },
    {
      name: "veyrsk-02-coastal-harbor-crane",
      pos: [-2.0, 2.2, 144.0],
      target: [8.0, 9.0, 152.0],
      fov: 52,
      desc: "Rusted 14m portal jib crane and coal hopper over the frozen fjord shoreline.",
    },
    {
      name: "veyrsk-03-victorian-return-lamp",
      pos: [-10.0, 1.6, 126.0],
      target: [-12.0, 2.2, 122.0],
      fov: 48,
      desc: "The canonical Victorian return street lamp glowing against the Arctic sea mist.",
    },
    {
      name: "veyrsk-04-harbor-warehouse-interior",
      pos: [-19.0, 1.8, 133.0],
      target: [-22.0, 1.4, 133.0],
      fov: 55,
      desc: "Inside Morskoy Sklad warehouse: dockmaster's desk with Arrival Shipping Register (Evidence #1).",
    },
    {
      name: "veyrsk-05-central-boulevard-axial",
      pos: [0.0, 1.85, 95.0],
      target: [0.0, 6.0, 20.0],
      fov: 54,
      desc: "Standing along the central boulevard looking north past gooseneck streetlights and elevated pipe duct.",
    },
    {
      name: "veyrsk-06-monument-square-statue",
      pos: [0.0, 1.85, 50.0],
      target: [0.0, 4.5, 60.0],
      fov: 50,
      desc: "Central Monument Square: stepped red granite pedestal and monumental bronze statue of the Arctic Miner.",
    },
    {
      name: "veyrsk-07-gorispolkom-facade",
      pos: [-14.0, 1.85, 58.0],
      target: [-21.0, 5.0, 58.0],
      fov: 52,
      desc: "Neoclassical entrance portico and pilastered facade of the Town Administration (Gorispolkom).",
    },
    {
      name: "veyrsk-08-gorispolkom-council-chamber",
      pos: [-29.0, 2.2, 54.0],
      target: [-32.0, 1.5, 54.0],
      fov: 54,
      desc: "Gorispolkom Council Chamber: long conference table with Administrative Closure Notice (Evidence #2).",
    },
    {
      name: "veyrsk-09-residential-block-exterior",
      pos: [-38.0, 1.85, 84.0],
      target: [-45.0, 4.5, 84.0],
      fov: 55,
      desc: "Block 4 'Polar Star' raised on permafrost concrete stilts with snowdrifts and storm porch.",
    },
    {
      name: "veyrsk-10-apartment-102-interior",
      pos: [-53.0, 2.65, 89.0],
      target: [-55.5, 2.3, 87.5],
      fov: 55,
      desc: "Apartment 102 bedroom writing desk with Abandoned Correspondence (Evidence #4) and radiator.",
    },
    {
      name: "veyrsk-11-cultural-palace-portico",
      pos: [0.0, 1.85, 26.0],
      target: [0.0, 8.0, 14.5],
      fov: 55,
      desc: "Monumental colonnade, grand granite steps, and relief pediment of the Cultural Palace (Dom Kultury).",
    },
    {
      name: "veyrsk-12-cultural-palace-grand-foyer",
      pos: [0.0, 2.2, 12.0],
      target: [0.0, 3.8, 3.0],
      fov: 56,
      desc: "Monumental entrance foyer with terrazzo floor, plaster moldings, and bifurcated grand staircase.",
    },
    {
      name: "veyrsk-13-grand-auditorium-stage",
      pos: [0.0, 2.2, -6.0],
      target: [0.0, 4.0, -24.0],
      fov: 55,
      desc: "Hero view of the 180-seat Grand Auditorium, proscenium stage, Krasny Oktyabr grand piano, and velvet curtains.",
    },
    {
      name: "veyrsk-14-cultural-palace-library",
      pos: [10.0, 5.8, 7.0],
      target: [18.0, 6.2, 7.0],
      fov: 55,
      desc: "Upper mezzanine library with oak book presses, reading tables, and green banker lamps.",
    },
    {
      name: "veyrsk-15-swimming-pool-natatorium",
      pos: [40.0, 2.2, 33.5],
      target: [56.0, 0.5, 33.5],
      fov: 58,
      desc: "25m tiled swimming pool basin, elevated spectator gallery, and arched timber roof trusses.",
    },
    {
      name: "veyrsk-16-school-classroom",
      pos: [-60.0, 1.85, -4.0],
      target: [-82.0, 2.2, -4.0],
      fov: 55,
      desc: "Arctic school classroom with rows of wooden desks, Cyrillic cursive blackboard, and teacher's desk.",
    },
    {
      name: "veyrsk-17-hospital-examination-room",
      pos: [-57.0, 1.85, -26.5],
      target: [-66.0, 1.8, -26.5],
      fov: 54,
      desc: "Medical clinic examination room with surgical gurney, medicine cabinets, and vintage examination lamp.",
    },
    {
      name: "veyrsk-18-power-plant-boiler-hall",
      pos: [38.0, 1.85, -20.0],
      target: [54.0, 5.0, -20.0],
      fov: 56,
      desc: "District Heating Plant (TETs) with immense coal-fired boilers, catwalks, and supervisor's desk (Evidence #5).",
    },
    {
      name: "veyrsk-19-mountain-mine-portal",
      pos: [0.0, 5.8, -58.0],
      target: [0.0, 9.0, -75.0],
      fov: 55,
      desc: "Main Mine Portal (Shtolnya No. 1) concrete archway and narrow-gauge rail tracks.",
    },
    {
      name: "veyrsk-20-inclined-conveyor-mountain",
      pos: [0.0, 12.0, -78.0],
      target: [0.0, 22.0, -100.0],
      fov: 55,
      desc: "Inside the inclined conveyor gallery climbing the 30° mountain scree slope with belt rollers and stairs.",
    },
    {
      name: "veyrsk-21-subterranean-haulage-drift",
      pos: [0.0, -5.2, -98.0],
      target: [0.0, -4.5, -125.0],
      fov: 55,
      desc: "Deep subterranean haulage drift with arched steel sets (arkovaya krep), mine cars, rails, and water puddles.",
    },
    {
      name: "veyrsk-22-coal-extraction-face",
      pos: [4.0, -5.2, -102.0],
      target: [12.0, -4.5, -102.0],
      fov: 56,
      desc: "Underground coal extraction working face (Lava) with timber packs, props, and raw black coal seam.",
    },
    {
      name: "veyrsk-23-secret-archival-vault",
      pos: [0.0, -7.1, -124.5],
      target: [0.0, -6.8, -130.0],
      fov: 55,
      desc: "The Secret Archival Vault (Spetsarkhiv): concrete bunker, filing cabinets, and Sealed Dossier (Evidence #7).",
    },
  ];

  console.log(`\nCapturing ${views.length} high-resolution photographic views...`);
  for (let i = 0; i < views.length; i++) {
    const v = views[i];
    console.log(`[${i + 1}/${views.length}] Capturing ${v.name}...`);
    const code = `vc.photo([${v.pos.join(",")}], [${v.target.join(",")}], ${v.fov})`;
    const dataUrl = await fetchFullImage(code);
    await saveImage(v.name, dataUrl);
  }

  // Traversal & Elevation Quantitative Check
  const traversalCheck = await run(`() => {
    const vc = window.__veyrskCamera;
    if (!vc) return null;

    const testWaypoints = [
      { name: "Coastal Arrival Pier", pos: [-6.0, 2.45, 138.0], expectedFloorY: 0.8 },
      { name: "Pier Approach & Return Lamp", pos: [-12.0, 1.65, 122.0], expectedFloorY: 0.0 },
      { name: "Morskoy Sklad Warehouse Interior", pos: [-22.0, 2.45, 133.0], expectedFloorY: 0.8 },
      { name: "Central Boulevard Axis", pos: [0.0, 2.05, 90.0], expectedFloorY: 0.25 },
      { name: "Central Monument Square", pos: [0.0, 2.05, 52.0], expectedFloorY: 0.45 },
      { name: "Gorispolkom Council Chamber", pos: [-32.0, 2.65, 54.0], expectedFloorY: 1.0 },
      { name: "Residential Block 4 Apt 102", pos: [-55.5, 3.35, 87.5], expectedFloorY: 1.7 },
      { name: "Cultural Palace Grand Foyer", pos: [0.0, 3.15, 8.0], expectedFloorY: 1.5 },
      { name: "Grand Auditorium Stage", pos: [0.0, 3.25, -24.0], expectedFloorY: 1.6 },
      { name: "Sports Complex Pool Concourse", pos: [55.0, 2.45, 18.0], expectedFloorY: 0.8 },
      { name: "Mine Administration Lamp Room", pos: [-13.0, 4.15, -57.0], expectedFloorY: 2.5 },
      { name: "Subterranean Archival Vault", pos: [0.0, -6.35, -128.0], expectedFloorY: -8.0 }
    ];

    return testWaypoints.map(wp => {
      vc.teleport(wp.pos[0], wp.pos[1], wp.pos[2], 0, 0);
      const stats = vc.stats();
      const floorDiff = Math.abs(stats.feetY - wp.expectedFloorY);
      return {
        point: wp.name,
        targetPos: wp.pos,
        feetY: Math.round(stats.feetY * 100) / 100,
        expectedFloorY: wp.expectedFloorY,
        matchesExpected: floorDiff < 0.4
      };
    });
  }`);
  console.log("\n[QUANTITATIVE TRAVERSAL CHECK RESULTS]");
  console.log(JSON.stringify(traversalCheck, null, 2));

  // Test Return to Archive Egress & Clean Re-entry
  console.log("\nTesting Return to Archive via Victorian Return Lamp...");
  const egressTest = await run(`async () => {
    const s = window.__gameStore.getState();
    s.returnToArchive();
    await new Promise(r => setTimeout(r, 600));
    const archivePhase = window.__gameStore.getState().session.phase === "archive";

    // Test re-entry into Case 13
    s.setCase("case-13", "case-13-arrival");
    for (let i = 0; i < 100; i++) {
      if (window.__veyrskCamera) break;
      await new Promise(r => setTimeout(r, 100));
    }
    const reentered = Boolean(window.__veyrskCamera);

    return {
      archivePhase,
      reenteredSuccessfully: reentered
    };
  }`);
  console.log("[EGRESS & RE-ENTRY TEST RESULTS]:", egressTest);

  // Write stats.json
  const statsRecord = {
    perfStats,
    traversalCheck,
    egressTest,
    timestamp: new Date().toISOString()
  };
  await fs.writeFile(`${outDir}/stats.json`, JSON.stringify(statsRecord, null, 2));
  console.log(`\nWritten ${outDir}/stats.json successfully.`);

} catch (err) {
  console.error("Execution failed:", err);
  process.exit(1);
} finally {
  client.process.kill();
  console.log("Completed Veyrsk verification run.");
}
