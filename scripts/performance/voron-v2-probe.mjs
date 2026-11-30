import { ChromeMcpClient } from "./chrome-mcp.mjs";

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
  console.log("newPage", JSON.stringify(parse(await client.newPage("http://localhost:3002/?voronPerf=1"))));
  console.log("pages", JSON.stringify(parse(await client.listPages())));
  console.log("state", JSON.stringify(parse(await client.evaluateScript(`() => ({
    title: document.title,
    url: location.href,
    viewport: [innerWidth, innerHeight],
    dpr: devicePixelRatio,
    gameStore: Boolean(window.__gameStore),
    body: document.body.innerText.slice(0, 400)
  })`, 2))));
  console.log("enter", JSON.stringify(parse(await client.evaluateScript(`async () => {
    for (let i = 0; i < 100 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore?.getState().setCase("case-14", "case-14-arrival");
    for (let i = 0; i < 300 && !window.__voronCamera; i++) await new Promise(r => setTimeout(r, 100));
    return { camera: Boolean(window.__voronCamera), perf: Boolean(window.__voronPerf),
      phase: window.__gameStore?.getState().session.phase,
      snapshot: window.__voronGetPerfSnapshot?.() };
  }`, 2))));
  console.log("renderer", JSON.stringify(parse(await client.evaluateScript(`async () => {
    await new Promise(r => setTimeout(r, 4000));
    const gl = window.__voronGl;
    const ctx = gl.getContext();
    const debug = ctx.getExtension("WEBGL_debug_renderer_info");
    return {
      webglVersion: ctx.getParameter(ctx.VERSION),
      vendor: ctx.getParameter(ctx.VENDOR),
      renderer: ctx.getParameter(ctx.RENDERER),
      unmaskedVendor: debug ? ctx.getParameter(debug.UNMASKED_VENDOR_WEBGL) : null,
      unmaskedRenderer: debug ? ctx.getParameter(debug.UNMASKED_RENDERER_WEBGL) : null,
      timerQuery: Boolean(ctx.getExtension("EXT_disjoint_timer_query_webgl2")),
      viewport: [innerWidth, innerHeight], dpr: devicePixelRatio,
      drawingBuffer: [ctx.drawingBufferWidth, ctx.drawingBufferHeight],
      snapshot: window.__voronGetPerfSnapshot?.(),
      camera: window.__voronCamera?.stats(),
      groups: window.__voronScene?.getObjectByName("voron-case14-master-environment")
        ?.children.map(c => ({ name: c.name, type: c.type, children: c.children.length }))
    };
  }`, 2))));
} finally {
  client.close();
}
