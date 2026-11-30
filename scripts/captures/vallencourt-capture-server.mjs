/**
 * Capture sink for the Vallencourt verification sheet.
 *
 * The game page can render a frame off the animation loop (window.vallencourtCamera.snapshot) but
 * it cannot write to disk. This tiny local server accepts the data URL from the page and saves it
 * under public/case08/verification/, so interior captures can be taken while the browser window is
 * not being drawn.
 *
 *   node scripts/performance/vallencourt-capture-server.mjs
 *   (page) fetch("http://127.0.0.1:8791/save?name=entrance-hall", { method: "POST", body: dataUrl })
 */
import { createServer } from "node:http";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const PORT = Number(process.env.VALLENCOURT_CAPTURE_PORT ?? 8791);
const OUT = path.join(process.cwd(), "public", "case08", "verification");

await mkdir(OUT, { recursive: true });

const server = createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "content-type");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  if (req.method === "OPTIONS") {
    res.writeHead(204).end();
    return;
  }
  const url = new URL(req.url ?? "/", "http://127.0.0.1");
  if (req.method !== "POST" || url.pathname !== "/save") {
    res.writeHead(404).end("not found");
    return;
  }
  const name = (url.searchParams.get("name") ?? "capture").replace(/[^a-z0-9-]/gi, "-");
  const chunks = [];
  req.on("data", (c) => chunks.push(c));
  req.on("end", async () => {
    const body = Buffer.concat(chunks).toString("utf8");
    const m = /^data:image\/(png|jpeg);base64,(.+)$/s.exec(body.trim());
    if (!m) {
      res.writeHead(400).end("expected a data URL");
      return;
    }
    const ext = m[1] === "png" ? "png" : "jpg";
    const file = path.join(OUT, `${name}.${ext}`);
    await writeFile(file, Buffer.from(m[2], "base64"));
    res.writeHead(200, { "content-type": "text/plain" }).end(path.basename(file));
    console.log(`saved ${file}`);
  });
});

server.listen(PORT, "127.0.0.1", () => console.log(`capture sink on http://127.0.0.1:${PORT}`));
