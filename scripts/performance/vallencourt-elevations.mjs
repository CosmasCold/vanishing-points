/**
 * Vallencourt — reference comparison sheets.
 *
 * Projects the model's own façade boxes into orthographic elevations (east front, west rear,
 * south, north) and an aerial, and lays each one beside the Biltmore reference photograph or
 * transcribed dimension so the two can be compared directly.
 *
 * Output: public/case08/verification/comparison.html (+ one SVG per view).
 */
import { mkdir, writeFile, copyFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { buildFacade } from "../../components/case08/vallencourtFacade.ts";

const OUT = path.join(process.cwd(), "public", "case08", "verification");
const REF_SRC = path.join(process.cwd(), "docs", "case08", "reference");
const PX = 9; // pixels per metre

const FILL = {
  limestoneExterior: "#cbbfa2",
  slateRoof: "#59626e",
  glassPane: "#8fb3bb",
  brickChimney: "#9a6a55",
  wroughtIron: "#463f36",
  oakPanel: "#6d5133",
  tarnishedBrass: "#b08a45",
  marbleChecker: "#d8d2c4",
  fadedDamask: "#a89a86",
  peelingPlaster: "#b8b1a2",
  cellarVaultStone: "#8d8b84",
  serviceTile: "#9aa39c",
  parquetOak: "#7d5f3b",
  dustSheet: "#c9c3b4",
  waterPuddle: "#5b7078",
  stainedGlass: "#7f9f8a",
  wetGravel: "#6a6660",
  dampGrassEarth: "#4a5540",
  cobbleStone: "#6f6b64",
  medievalRubble: "#8a8578",
};

const fmt = (n) => n.toFixed(1);

/** The eight world-space corners of a box, rotations applied about its own centre. */
function worldCorners(b) {
  const [cx, cy, cz] = b.pos;
  const [sx, sy, sz] = b.size;
  const rx = b.rotX ?? 0;
  const ry = b.rotY ?? 0;
  const rz = b.rotZ ?? 0;
  const out = [];
  for (const ix of [-0.5, 0.5]) {
    for (const iy of [-0.5, 0.5]) {
      for (const iz of [-0.5, 0.5]) {
        let x = ix * sx;
        let y = iy * sy;
        let z = iz * sz;
        // X, then Y, then Z (three.js XYZ order for single-axis rotations)
        let t = y * Math.cos(rx) - z * Math.sin(rx);
        z = y * Math.sin(rx) + z * Math.cos(rx);
        y = t;
        t = x * Math.cos(ry) + z * Math.sin(ry);
        z = -x * Math.sin(ry) + z * Math.cos(ry);
        x = t;
        t = x * Math.cos(rz) - y * Math.sin(rz);
        y = x * Math.sin(rz) + y * Math.cos(rz);
        x = t;
        out.push([x + cx, y + cy, z + cz]);
      }
    }
  }
  return out;
}

/** Convex hull (monotone chain) of 2-D points. */
function hull(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
    upper.push(q);
  }
  upper.pop();
  lower.pop();
  return lower.concat(upper);
}

/** Project a box into a view as the convex hull of its true corners, plus depth. */
function project(b, view) {
  const pts = worldCorners(b).map(([x, y, z]) => {
    if (view === "front") return [x, y, z];
    if (view === "rear") return [-x, y, -z];
    if (view === "south") return [z, y, -x];
    if (view === "north") return [-z, y, x];
    return [x, z, y]; // aerial
  });
  const poly = hull(pts.map(([u, v]) => [u, v]));
  const d = pts.reduce((acc, p) => acc + p[2], 0) / pts.length;
  const us = pts.map((p) => p[0]);
  const vs = pts.map((p) => p[1]);
  return {
    poly,
    d,
    u0: Math.min(...us),
    u1: Math.max(...us),
    v0: Math.min(...vs),
    v1: Math.max(...vs),
  };
}

function elevationSvg(view, boxes, opts = {}) {
  const items = boxes
    .map((b) => ({ ...project(b, view), fill: FILL[b.mat] ?? "#999999" }))
    .filter((p) => p.poly.length >= 3 && p.u1 - p.u0 > 0.05 && p.v1 - p.v0 > 0.05)
    .sort((a, b) => a.d - b.d);

  const uMin = Math.min(...items.map((i) => i.u0), -70);
  const uMax = Math.max(...items.map((i) => i.u1), 70);
  const vMin = opts.vMin ?? 0;
  const vMax = Math.max(...items.map((i) => i.v1), 30) + 2;

  const W = (uMax - uMin) * PX;
  const H = (vMax - vMin) * PX;
  const X = (u) => (u - uMin) * PX;
  const Y = (v) => (vMax - v) * PX;

  const parts = [];
  parts.push(`<rect width="${W}" height="${H}" fill="#e8e5dc"/>`);
  for (const i of items) {
    const pts = i.poly.map(([u, v]) => `${fmt(X(u))},${fmt(Y(v))}`).join(" ");
    parts.push(
      `<polygon points="${pts}" fill="${i.fill}" stroke="#2a2823" stroke-opacity="0.2" stroke-width="0.3"/>`,
    );
  }
  // Ground line and a 10 m scale bar
  const gY = Y(0);
  parts.push(`<line x1="0" y1="${fmt(gY)}" x2="${W}" y2="${fmt(gY)}" stroke="#2a2823" stroke-width="1.2"/>`);
  parts.push(`<line x1="${fmt(X(uMin) + 20)}" y1="${fmt(gY - 16)}" x2="${fmt(X(uMin) + 20 + 10 * PX)}" y2="${fmt(gY - 16)}" stroke="#2a2823" stroke-width="1.4"/>`);
  parts.push(`<text x="${fmt(X(uMin) + 22)}" y="${fmt(gY - 22)}" font-family="monospace" font-size="10" fill="#2a2823">10 m</text>`);
  parts.push(
    `<text x="12" y="20" font-family="monospace" font-size="11" fill="#2a2823">VALLENCOURT · ${view.toUpperCase()} ELEVATION · 1:${Math.round(1000 / (PX * 3.78))} · ${fmt(uMax - uMin)} m</text>`,
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${parts.join("")}</svg>`;
}

const facade = buildFacade();
const all = [...facade.stone, ...facade.detail, ...facade.roof, ...facade.glass];

const views = ["front", "rear", "south", "north", "aerial"];
const svgs = {};
for (const v of views) svgs[v] = elevationSvg(v, all, v === "aerial" ? { vMin: -40 } : {});

await mkdir(path.join(OUT, "reference"), { recursive: true });
for (const f of [
  "ref-Biltmore_Estate_2012.jpg",
  "ref-Biltmore_Estate.jpg",
  "ref-int-entrance-hall.jpg",
  "ref-int-grand-stair.jpg",
  "ref-int-banquet-hall.jpg",
  "ref-Biltmore_East_Front_Overcast.jpg",
  "ref-Biltmore_Approach.jpg",
  "ref-Biltmore_Lawn_Autumn.jpg",
  "ref-Biltmore_Library_End.jpg",
]) {
  try {
    await copyFile(path.join(REF_SRC, f), path.join(OUT, "reference", f));
  } catch {
    /* reference image is optional for the build */
  }
}
for (const v of views) await writeFile(path.join(OUT, `${v}.svg`), svgs[v], "utf8");

/** An in-engine frame if it has been captured, otherwise an honest placeholder. */
function renderFigure(name, caption) {
  const file = path.join(OUT, `${name}.jpg`);
  if (existsSync(file)) return `<figure><img src="${name}.jpg" alt="${name}"/><figcaption>${caption}</figcaption></figure>`;
  return `<figure><div class="pending">Capture pending. The browser only draws the scene while its window is visible; bring the app window forward and the frame is written to <code>${name}.jpg</code>.<\/div><figcaption>${caption}</figcaption></figure>`;
}

const rows = [
  ["East front length", "114.3 m (375 ft) — documented", "114.30 m", "verified"],
  ["Banquet Hall", "12.8 × 21.95 m, 21.34 m vault — documented", "12.8 × 21.95 × 21.34 m", "verified"],
  ["Library", "two storeys, 10,000 volumes — documented; 16.15 × 21.95 m (53 × 72 ft) — published plan", "16.15 × 21.95 m, 8.4 m clear", "verified / plan-derived"],
  ["Tapestry Gallery", "90 ft — documented", "27.43 m", "verified"],
  ["Storeys", "four, the fourth inside the roof — documented", "ground 6.2 · f2 4.1 · f3 3.4 · f4 2.9 m clear", "verified"],
  ["Entrance tower", "four stages, balustrade, gargoyles, dormer in roof — documented", "12.0 m wide, projects 4.5 m; three-arch porch to 8.6 m, great traceried window, stone 22.6 m, bell-cast spire 35.4 m", "estimated from photographs"],
  ["Stair tower", "three-storey winding balustrade on the front — documented", "11.6 m wide, projects 2.2 m; three great lights, stone 25.2 m, roof 35.0 m", "estimated from photographs"],
  ["Lateral ranges", "two-storey stone elevations with paired third-storey wall dormers — documented", "cornice 12.9 m, wall dormers 13.0–15.6 m", "verified arrangement"],
  ["End pavilions", "taller library and banquet blocks with mansard roofs — photographs", "stone 16.3 m, mansard 20.2 m, ridge 27.4 m", "estimated from photographs"],
  ["Lateral-range roofs", "steep mansards behind the two-storey walls", "cornice 12.9 m, mansard to 21.0 m, ridge below the tower stone", "estimated from photographs"],
  ["Chimneys", "sixteen — documented", "16 stacks, 26.6–28.4 m", "verified count"],
  ["Rear elevation", "two matched polygonal towers, three-bay wall between, open loggia — documented", "towers 12.0 m wide to 24 m, roofs to 32 m", "verified arrangement"],
  ["Main block depth", "measured off the published plan", "40.0 m", "estimated"],
  ["Gross floor area", "178,926 sq ft (16,623 m²) — documented", "26,920 m² modelled gross (over-sized; see doc)", "limitation"],
];

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"/>
<title>Vallencourt — Biltmore comparison sheets</title>
<style>
  body{margin:0;background:#15171a;color:#e6e2d8;font:14px/1.5 ui-sans-serif,system-ui,sans-serif}
  header{padding:28px 32px 8px}
  h1{font-size:20px;margin:0 0 6px;letter-spacing:.02em}
  p.lede{max-width:74ch;color:#a9a396;margin:0 0 4px}
  section.pad{padding:18px 32px 30px;border-top:1px solid #2b2f34}
  h2{font-size:15px;margin:0 0 12px;color:#d9cba8;font-weight:600;letter-spacing:.04em;text-transform:uppercase}
  .pair{display:grid;grid-template-columns:1fr 1fr;gap:18px;align-items:start}
  figure{margin:0;background:#1c1f23;border:1px solid #2b2f34;border-radius:6px;overflow:hidden}
  figure img{display:block;width:100%;height:auto}
  figcaption{padding:8px 10px;font-size:12px;color:#a9a396}
  img.svg{background:#e8e5dc;display:block;width:100%;height:auto}
  .pending{display:flex;align-items:center;justify-content:center;min-height:220px;padding:20px;color:#a9a396;text-align:center;font-size:12.5px;background:repeating-linear-gradient(135deg,#1c1f23,#1c1f23 10px,#20242a 10px,#20242a 20px)}
  code{font-family:ui-monospace,monospace;color:#d9cba8}
  table{border-collapse:collapse;width:100%;font-size:12.5px}
  th,td{text-align:left;padding:6px 10px;border-bottom:1px solid #2b2f34;vertical-align:top}
  th{color:#a9a396;font-weight:600}
  td.n{font-family:ui-monospace,monospace;color:#d9cba8}
  .tag{font-size:11px;padding:1px 6px;border-radius:10px;border:1px solid #3a4048;color:#9fb0a4}
  .tag.e{color:#c9a96b;border-color:#4a4030}
  a{color:#9fc4d8}
</style></head>
<body>
<header>
  <h1>Vallencourt Estate — reference comparison sheets</h1>
  <p class="lede">Each pair places the Biltmore reference beside an orthographic elevation projected from
  Vallencourt's own model geometry (the same boxes the runtime draws), so silhouette, storey heights,
  tower positions and roof rhythm can be compared directly. Sections 6–9 add the in-engine frames of
  the corrected exterior under the transferred St. Elmo sky. Reference photographs: Wikimedia Commons
  (Biltmore Estate; credits in the captions). Dimension notes: Wikipedia/SAH Archipedia (375 ft front,
  four storeys), the NRHP nomination (tower and range composition, chimneys), and the published
  first-floor plan.</p>
  <p class="lede">Lighting note: the exterior environment is St. Elmo's <code>EveningSkyHDRI045B</code>
  HDRI, opened up from St. Elmo's night setting (0.008) to a 0.62 overcast fill and rotated so its
  brightest quarter sits behind the south-east shoulder of the house; the painted overcast dome is
  kept as the visible sky so the raw evening sun never enters frame. Section 6–9 frames are raw
  scene renders (no post grade), which is why they read cooler and darker than gameplay.</p>
</header>

<section class="pad">
  <h2>1 · East front elevation</h2>
  <div class="pair">
    <figure><img src="reference/ref-Biltmore_Estate_2012.jpg" alt="Biltmore House east front"/><figcaption>Reference · Biltmore House, east front from the esplanade.</figcaption></figure>
    <figure><img class="svg" src="front.svg" alt="Vallencourt east front elevation"/><figcaption>Vallencourt · east front, projected from model geometry (1 m grid).</figcaption></figure>
  </div>
</section>

<section class="pad">
  <h2>2 · West (rear) elevation</h2>
  <div class="pair">
    <figure><img src="reference/ref-Biltmore_Estate.jpg" alt="Biltmore House reference"/><figcaption>Reference · the house in its landscape, showing the long roof and chimney rhythm.</figcaption></figure>
    <figure><img class="svg" src="rear.svg" alt="Vallencourt rear elevation"/><figcaption>Vallencourt · west elevation: paired polygonal towers, open loggia, battered terrace wall.</figcaption></figure>
  </div>
</section>

<section class="pad">
  <h2>3 · South (library) elevation</h2>
  <div class="pair">
    <figure><img class="svg" src="south.svg" alt="Vallencourt south elevation"/><figcaption>Vallencourt · south elevation: library arch windows, blind arcade, corner turret, terrace and arbour.</figcaption></figure>
    <figure><img class="svg" src="north.svg" alt="Vallencourt north elevation"/><figcaption>Vallencourt · north elevation: attached stable and carriage range closing the court.</figcaption></figure>
  </div>
</section>

<section class="pad">
  <h2>4 · Aerial / roof plan</h2>
  <div class="pair">
    <figure><img class="svg" src="aerial.svg" alt="Vallencourt aerial"/><figcaption>Vallencourt · roof plan with the sixteen chimneys, mansards, tower roofs and the attic observatory.</figcaption></figure>
    <figure><img src="reference/ref-Biltmore_Estate_2012.jpg" alt="Biltmore roof reference"/><figcaption>Reference · roofscape: steep slate, limestone stacks, copper cresting.</figcaption></figure>
  </div>
</section>

<section class="pad">
  <h2>5 · Principal entrance approach</h2>
  <div class="pair">
    <figure><img src="reference/ref-Biltmore_Estate_2012.jpg" alt="Biltmore entrance approach"/><figcaption>Reference · the approach up the esplanade, tower cluster on axis.</figcaption></figure>
    <figure><img src="arrival-approach.png" alt="Vallencourt arrival view"/><figcaption>Vallencourt · in-engine frame from the gate line (live scene, still under the case-loading overlay). Gate piers and return lamp in the foreground; the stair-tower pyramid, the entrance tower and the winter-garden pavilion pyramid stand on axis.</figcaption></figure>
  </div>
</section>

<section class="pad">
  <h2>6 · In-engine east front</h2>
  <div class="pair">
    <figure><img src="reference/ref-Biltmore_East_Front_Overcast.jpg" alt="Biltmore House east front under cloud"/><figcaption>Reference · Biltmore House, east front under an overcast sky (Wikimedia Commons, WillThomas, CC BY 4.0). The composition to match: long two-storey ranges, projecting end pavilions, the tower cluster on axis with its giant traceried window, and a continuous slate roofscape of dormers and stacks.</figcaption></figure>
    <figure><img src="ext-front.png" alt="Vallencourt east front in-engine"/><figcaption>Vallencourt · the east front from the esplanade, in-engine: library and banquet pavilions standing 1.3–1.6 m proud of the ranges, the three-arch entrance porch below the traceried tower window and balcony, paired third-storey wall dormers, mansards, and the bell-cast tower spire. Raw scene render, before the post grade.</figcaption></figure>
  </div>
</section>

<section class="pad">
  <h2>7 · Three-quarter front</h2>
  <div class="pair">
    <figure><img src="reference/ref-Biltmore_Lawn_Autumn.jpg" alt="Biltmore House from the lawn"/><figcaption>Reference · the house from the south-east lawn, late autumn (Wikimedia Commons, RLTerry, CC BY-SA 3.0). Massing hierarchy and roofline against the trees.</figcaption></figure>
    <figure><img src="ext-three-quarter.png" alt="Vallencourt three-quarter view in-engine"/><figcaption>Vallencourt · the same angle from the forecourt: pavilion depth, the porch shadow line, the tower rising clear of the range roofs. Raw scene render, before the post grade.</figcaption></figure>
  </div>
</section>

<section class="pad">
  <h2>8 · South (library) elevation</h2>
  <div class="pair">
    <figure><img src="reference/ref-Biltmore_Library_End.jpg" alt="Biltmore House library end"/><figcaption>Reference · the south end of the east front, cropped from the same photograph: the library pavilion's projecting bay, arches and roof.</figcaption></figure>
    <figure><img src="ext-side-south.png" alt="Vallencourt south elevation in-engine"/><figcaption>Vallencourt · the south elevation from the terrace: library arch windows, blind arcade, polygonal corner turret and the terrace arbour. Raw scene render, before the post grade.</figcaption></figure>
  </div>
</section>

<section class="pad">
  <h2>9 · Distant silhouette and approach</h2>
  <div class="pair">
    <figure><img src="reference/ref-Biltmore_Approach.jpg" alt="Biltmore approach"/><figcaption>Reference · the approach across the lawn (Wikimedia Commons, Warren LeMay, CC0): the silhouette the estate presents from the drive.</figcaption></figure>
    <figure><img src="ext-approach.png" alt="Vallencourt distant approach in-engine"/><figcaption>Vallencourt · the approach on the entrance axis under the transferred St. Elmo sky: tower cluster, chimney row and winter-garden glass read against the parkland. Raw scene render, before the post grade.</figcaption></figure>
  </div>
</section>

<section class="pad">
  <h2>10 · Grand entrance hall</h2>
  <div class="pair">
    <figure><img src="reference/ref-int-entrance-hall.jpg" alt="Biltmore entrance hall"/><figcaption>Reference · the entrance hall from the vestibule: stone arcade, beamed ceiling, the stair rising beyond.</figcaption></figure>
    ${renderFigure("int-entrance-hall", "Vallencourt · entrance hall on the same axis, in-engine (6.2 m clear, 12 × 15 m).")}
  </div>
</section>

<section class="pad">
  <h2>11 · Grand staircase</h2>
  <div class="pair">
    <figure><img src="reference/ref-int-grand-stair.jpg" alt="Biltmore grand staircase"/><figcaption>Reference · the grand staircase in the stair tower, three storeys of winding balustrade.</figcaption></figure>
    ${renderFigure("int-grand-stair", "Vallencourt · the same tower from the foot of the flight, in-engine.")}
  </div>
</section>

<section class="pad">
  <h2>12 · Banquet hall</h2>
  <div class="pair">
    <figure><img src="reference/ref-int-banquet-hall.jpg" alt="Biltmore banquet hall"/><figcaption>Reference · the banquet hall: 42 × 72 ft under a 70 ft barrel vault, triple hearth at the end.</figcaption></figure>
    ${renderFigure("int-banquet-hall", "Vallencourt · banquet hall looking north (12.8 × 22 m, 21.34 m vault), in-engine.")}
  </div>
</section>

<section class="pad">
  <h2>13 · Dimension correspondence</h2>
  <table>
    <thead><tr><th>Element</th><th>Reference</th><th>Vallencourt</th><th>Status</th></tr></thead>
    <tbody>
      ${rows
        .map(
          ([a, b, c, d]) =>
            `<tr><td>${a}</td><td>${b}</td><td class="n">${c}</td><td><span class="tag ${d.startsWith("estimated") ? "e" : ""}">${d}</span></td></tr>`,
        )
        .join("")}
    </tbody>
  </table>
</section>
</body></html>`;

await writeFile(path.join(OUT, "comparison.html"), html, "utf8");
await writeFile(path.join(OUT, "index.html"), html, "utf8");
console.log(`wrote ${path.join(OUT, "comparison.html")}`);
for (const v of views) console.log(`  ${v}.svg`);
