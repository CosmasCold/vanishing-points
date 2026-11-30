import { ChromeMcpClient } from "./chrome-mcp.mjs";

const port = Number(process.argv[2] || 3002);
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
try {
  await client.init();
  const pageText = parse(await client.newPage(`http://localhost:${port}/?voronPerf=1`));
  const pageId = Number([...String(pageText).matchAll(/^(\d+):/gm)].at(-1)?.[1] ?? 2);
  const evaluate = async fn => parse(await client.evaluateScript(fn, pageId));
  await evaluate(`async () => {
    for (let i = 0; i < 200 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore.getState().setCase("case-14", "case-14-arrival");
    for (let i = 0; i < 900 && !window.__voronCamera; i++) await new Promise(r => setTimeout(r, 100));
    return true;
  }`);
  const result = await evaluate(`async () => {
    const frames = count => new Promise(resolve => {
      let left = count; const tick = () => --left <= 0 ? resolve() : requestAnimationFrame(tick);
      requestAnimationFrame(tick);
    });
    const marker = () => [...document.querySelectorAll("svg [transform]")]
      .map(el => el.getAttribute("transform")).filter(t => t && t.includes("translate")).slice(0, 6);
    const pressEarly = async (key, code) => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key, code, bubbles: true }));
      await frames(4);
      window.dispatchEvent(new KeyboardEvent("keyup", { key, code, bubbles: true }));
      await frames(14);
    };
    window.__voronCamera.teleport(0, 1.7, 238, 0, 0.02);
    await frames(20);
    const before = window.__voronGetPerfSnapshot().flashlightOn;
    await pressEarly("f", "KeyF");
    const toggled = window.__voronGetPerfSnapshot().flashlightOn;
    const offCalls = window.__voronGetPerfSnapshot().drawCalls;
    await pressEarly("f", "KeyF");
    const restored = window.__voronGetPerfSnapshot().flashlightOn;
    window.__voronCamera.teleport(-60, 1.7, -50, 0, 0.02);
    await frames(20);
    if (!document.body.innerText.toUpperCase().includes("FACILITY SURVEY")) {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "m", code: "KeyM", bubbles: true }));
      window.dispatchEvent(new KeyboardEvent("keyup", { key: "m", code: "KeyM", bubbles: true }));
    }
    await new Promise(r => setTimeout(r, 600));
    const openText = document.body.innerText.toUpperCase();
    const first = marker();
    window.__voronCamera.teleport(-32, 1.7, -160, 0, 0.02);
    await new Promise(r => setTimeout(r, 600));
    const second = marker();
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "m", code: "KeyM", bubbles: true }));
    window.dispatchEvent(new KeyboardEvent("keyup", { key: "m", code: "KeyM", bubbles: true }));
    await new Promise(r => setTimeout(r, 800));


    document.querySelector('button[aria-label="Return to the Archive"]')?.click();
    await new Promise(r => setTimeout(r, 1200));
    const returned = !window.__voronCamera && window.__gameStore.getState().session.phase === "archive";
    window.__gameStore.getState().setCase("case-14", "case-14-arrival");
    for (let i = 0; i < 900 && !window.__voronCamera; i++) await new Promise(r => setTimeout(r, 100));
    await frames(20);
    return {
      surveyOpen: openText.includes("FACILITY SURVEY"),
      firstMarker: first,
      secondMarker: second,
      flashlight: { before, toggled, restored, offCalls },
      archive: { returned, reentered: Boolean(window.__voronCamera),
        phase: window.__gameStore.getState().session.phase },
    };
  }`);
  console.log(JSON.stringify(result, null, 2));
} finally {
  client.close();
}
