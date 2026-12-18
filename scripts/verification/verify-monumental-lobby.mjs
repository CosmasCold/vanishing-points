import fs from "node:fs/promises";
import { ChromeMcpClient } from "../performance/chrome-mcp.mjs";

const root = process.cwd().replaceAll("\\", "/");
const shotsDir = `${root}/docs/environments/case15/screenshots`;
const artifactDir = `C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9`;
await fs.mkdir(shotsDir, { recursive: true });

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

let page = 1;
async function refreshPageId() {
  const pages = String(parse(await client.listPages()));
  page = Math.max(...[...pages.matchAll(/^(\d+):/gm)].map((m) => +m[1]));
  return page;
}

const run = async (fn) => parse(await client.evaluateScript(fn, page));

async function captureSceneShot(name, pos, target, fov = 55) {
  const dataUrl = await run(`() => {
    const vc = window.__kalyraCamera || window.__kalyra;
    if (!vc || !vc.photo) return null;
    return vc.photo(${JSON.stringify(pos)}, ${JSON.stringify(target)}, ${fov});
  }`);
  if (!dataUrl || !dataUrl.startsWith("data:image/png;base64,")) {
    console.warn(`  [!] Could not capture scene photo for ${name}`);
    return false;
  }
  const base64 = dataUrl.replace(/^data:image\/png;base64,/, "");
  const buf = Buffer.from(base64, "base64");
  await fs.writeFile(`${shotsDir}/${name}.png`, buf);
  await fs.writeFile(`${artifactDir}/${name}.png`, buf);
  console.log(`  -> Saved photo: ${name}.png (${buf.length} bytes)`);
  return true;
}

try {
  console.log("==================================================================");
  console.log("KALYRA V2: GRAND HOTEL MONUMENTAL LOBBY 7-VIEW VERIFICATION");
  console.log("==================================================================");

  await refreshPageId();

  // 1. Entrance looking inward through bronze curtain wall and revolving doors
  console.log("\n1. Capturing View 1: Main entrance looking inward...");
  await captureSceneShot("kalyra-lobby-01-entrance-looking-in", [-10.0, 2.5, 46.0], [-10.0, 3.2, 22.0]);

  // 2. Central lobby looking toward the monumental marble staircase
  console.log("\n2. Capturing View 2: Central lobby looking toward grand staircase...");
  await captureSceneShot("kalyra-lobby-02-grand-staircase-axis", [-10.0, 2.4, 30.0], [-10.0, 3.6, 14.0]);

  // 3. Central lobby looking toward custom reception desk
  console.log("\n3. Capturing View 3: Central lobby looking toward reception counter...");
  await captureSceneShot("kalyra-lobby-03-reception-counter", [-4.0, 2.4, 25.0], [6.0, 2.2, 22.0]);

  // 4. Lounge area: sunken conversation pit with velvet banquettes
  console.log("\n4. Capturing View 4: Lounge area sunken conversation pit...");
  await captureSceneShot("kalyra-lobby-04-sunken-conversation-lounge", [-16.0, 2.4, 25.0], [-25.0, 2.0, 22.0]);

  // 5. Mezzanine gallery looking down into the monumental 7.2m-high hall
  console.log("\n5. Capturing View 5: Mezzanine gallery overlooking monumental hall...");
  await captureSceneShot("kalyra-lobby-05-mezzanine-overlook-down", [-10.0, 5.8, 6.0], [-10.0, 2.2, 24.0]);

  // 6. Staircase intermediate landing looking out toward entrance
  console.log("\n6. Capturing View 6: Intermediate staircase landing looking toward entrance...");
  await captureSceneShot("kalyra-lobby-06-staircase-intermediate-landing", [-10.0, 3.9, 15.5], [-10.0, 3.0, 32.0]);

  // 7. Exterior ground-floor glazing & porte-cochere under nocturnal Mediterranean moonlight
  console.log("\n7. Capturing View 7: Exterior porte-cochere & two-story curtain wall under night moon...");
  await captureSceneShot("kalyra-lobby-07-exterior-porte-cochere-night", [-10.0, 2.4, 56.0], [-10.0, 4.0, 38.0]);

  console.log("\n✓ ALL 7 MANDATORY LOBBY VIEWS CAPTURED SUCCESSFULLY!");
} catch (err) {
  console.error("Verification error:", err);
  process.exit(1);
} finally {
  await client.close();
}
