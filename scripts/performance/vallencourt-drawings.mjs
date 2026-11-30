import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { LEVELS, VALLENCOURT_LANDINGS, VALLENCOURT_STAIRS, VALLENCOURT_VOIDS } from "../../components/case08/vallencourtPlan.ts";
import { VALLENCOURT_DOORS, VALLENCOURT_FABRIC, VALLENCOURT_SLABS, VALLENCOURT_WALL_SPECS } from "../../components/case08/vallencourtDerive.ts";

const OUT = path.join(process.cwd(), "public", "case08", "drawings");
const PX = 12; // pixels per metre for plans

const CAT_COLOR = {
  public: "#cbb994",
  private: "#b6a486",
  guest: "#a8b0b8",
  service: "#8f9a92",
  hidden: "#9c6b62",
  underground: "#8b8b95",
  exterior: "#7d8a7a",
};

const LEVEL_ORDER = ["b2", "b1", "ground", "f2", "f3", "f4", "attic"];

function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function planFor(level) {
  const rooms = VALLENCOURT_FABRIC.filter((r) => r.level === level);
  const walls = VALLENCOURT_WALL_SPECS.filter((w) => w.level === level);
  const doors = VALLENCOURT_DOORS.filter((d) => d.level === level);
  const stairs = VALLENCOURT_STAIRS.filter((s) => s.fromLevel === level || s.toLevel === level);
  const voids = VALLENCOURT_VOIDS.filter((v) => v.level === level);
  const spec = LEVELS[level];

  const basement = level === "b1" || level === "b2";
  const minX = -64;
  const maxX = basement ? 82 : 74;
  const minZ = basement ? -50 : -32;
  const maxZ = basement ? 12 : 32;
  const w = (maxX - minX) * PX;
  const h = (maxZ - minZ) * PX;
  const X = (x) => (x - minX) * PX;
  const Z = (z) => (z - minZ) * PX;

  const parts = [];
  parts.push(`<rect x="0" y="0" width="${w}" height="${h}" fill="#14161a"/>`);

  for (const r of rooms) {
    const fill = CAT_COLOR[r.category] ?? "#9a9a9a";
    const op = r.auxiliary ? 0.18 : 0.32;
    parts.push(
      `<rect x="${X(r.rect[0]).toFixed(1)}" y="${Z(r.rect[1]).toFixed(1)}" width="${(r.rect[2] - r.rect[0]) * PX}" height="${(r.rect[3] - r.rect[1]) * PX}" fill="${fill}" fill-opacity="${op}" stroke="none"/>`,
    );
  }

  for (const v of voids) {
    const top = v.top;
    const bottom = LEVELS[v.level].floorY;
    const fromThisLevel = level !== v.level;
    parts.push(
      `<rect x="${X(v.rect[0]).toFixed(1)}" y="${Z(v.rect[1]).toFixed(1)}" width="${(v.rect[2] - v.rect[0]) * PX}" height="${(v.rect[3] - v.rect[1]) * PX}" fill="none" stroke="${fromThisLevel ? "#5f9ec4" : "#3d6a86"}" stroke-width="1.2" stroke-dasharray="6 4"/>`,
    );
    void top;
    void bottom;
  }

  for (const s of stairs) {
    const y0 = Math.min(s.yLow, s.yHigh);
    const y1 = Math.max(s.yLow, s.yHigh);
    const note = `${y0.toFixed(1)}–${y1.toFixed(1)} m`;
    parts.push(
      `<rect x="${X(s.rect[0]).toFixed(1)}" y="${Z(s.rect[1]).toFixed(1)}" width="${(s.rect[2] - s.rect[0]) * PX}" height="${(s.rect[3] - s.rect[1]) * PX}" fill="none" stroke="#d8b46e" stroke-width="1"/>`,
    );
    const along = s.rect[3] - s.rect[1] > s.rect[2] - s.rect[0];
    const count = 8;
    for (let i = 1; i < count; i++) {
      const t = i / count;
      if (along) {
        const z = s.rect[1] + t * (s.rect[3] - s.rect[1]);
        parts.push(`<line x1="${X(s.rect[0])}" y1="${Z(z)}" x2="${X(s.rect[2])}" y2="${Z(z)}" stroke="#d8b46e" stroke-width="0.5" stroke-opacity="0.8"/>`);
      } else {
        const x = s.rect[0] + t * (s.rect[2] - s.rect[0]);
        parts.push(`<line x1="${X(x)}" y1="${Z(s.rect[1])}" x2="${X(x)}" y2="${Z(s.rect[3])}" stroke="#d8b46e" stroke-width="0.5" stroke-opacity="0.8"/>`);
      }
    }
    parts.push(
      `<text x="${X((s.rect[0] + s.rect[2]) / 2)}" y="${Z((s.rect[1] + s.rect[3]) / 2) + 3}" fill="#f0d9a8" font-size="8" text-anchor="middle" font-family="ui-monospace, monospace">${note}</text>`,
    );
  }

  for (const wl of walls) {
    const t = Math.max(2, wl.thickness * PX);
    if (wl.axis === "x") {
      parts.push(
        `<rect x="${X(wl.from).toFixed(1)}" y="${(Z(wl.pos) - t / 2).toFixed(1)}" width="${((wl.to - wl.from) * PX).toFixed(1)}" height="${t.toFixed(1)}" fill="${wl.exterior ? "#e6dfcf" : "#c9c2b2"}"/>`,
      );
    } else {
      parts.push(
        `<rect x="${(X(wl.pos) - t / 2).toFixed(1)}" y="${Z(wl.from).toFixed(1)}" width="${t.toFixed(1)}" height="${((wl.to - wl.from) * PX).toFixed(1)}" fill="${wl.exterior ? "#e6dfcf" : "#c9c2b2"}"/>`,
      );
    }
  }

  for (const d of doors) {
    const wide = d.width >= 2.8;
    const col = d.gatedBy ? "#c46a5c" : wide ? "#8fd3b0" : "#7fa8c4";
    const half = (d.width / 2) * PX;
    const cx = d.axis === "x" ? X(d.at) : X(d.pos);
    const cz = d.axis === "x" ? Z(d.pos) : Z(d.at);
    parts.push(
      d.axis === "x"
        ? `<line x1="${cx - half}" y1="${cz}" x2="${cx + half}" y2="${cz}" stroke="${col}" stroke-width="3"/>`
        : `<line x1="${cx}" y1="${cz - half}" x2="${cx}" y2="${cz + half}" stroke="${col}" stroke-width="3"/>`,
    );
  }

  for (const r of rooms) {
    if (r.auxiliary) continue;
    const cx = X((r.rect[0] + r.rect[2]) / 2);
    const cz = Z((r.rect[1] + r.rect[3]) / 2);
    if ((r.rect[2] - r.rect[0]) * PX < 48 || (r.rect[3] - r.rect[1]) * PX < 26) continue;
    parts.push(
      `<text x="${cx.toFixed(1)}" y="${cz.toFixed(1)}" fill="#e8e2d4" font-size="9" text-anchor="middle" font-family="ui-sans-serif, system-ui">${esc(r.name)}</text>`,
      `<text x="${cx.toFixed(1)}" y="${(cz + 10).toFixed(1)}" fill="#9fb0bb" font-size="7" text-anchor="middle" font-family="ui-monospace, monospace">${(r.ceilingY - r.floorY).toFixed(2)} m clear</text>`,
    );
  }

  const area = rooms.reduce((sum, r) => sum + (r.rect[2] - r.rect[0]) * (r.rect[3] - r.rect[1]), 0);
  const header =
    `<text x="16" y="26" fill="#f2ece0" font-size="16" font-family="ui-sans-serif, system-ui">Vallencourt Estate — ${esc(level.toUpperCase())} plan · datum ${spec.floorY.toFixed(2)} m · ${rooms.length} volumes · ${Math.round(area)} m²</text>` +
    `<text x="16" y="44" fill="#9fb0bb" font-size="10" font-family="ui-monospace, monospace">green = formal threshold · blue = service threshold · red = concealed threshold · gold = stair · dashed = void</text>`;

  const scaleBar = `<g transform="translate(16 ${h - 46})"><rect x="0" y="0" width="${10 * PX}" height="4" fill="#e8e2d4"/><rect x="0" y="0" width="${5 * PX}" height="4" fill="#3a3f47"/><text x="0" y="-4" fill="#9fb0bb" font-size="9" font-family="ui-monospace, monospace">0</text><text x="${10 * PX}" y="-4" fill="#9fb0bb" font-size="9" text-anchor="end" font-family="ui-monospace, monospace">10 m</text></g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${parts.join("")}${header}${scaleBar}</svg>`;
}

/** Vertical section through x = const (looking east), showing every level and datum. */
function sectionAlongX(xCut) {
  const px = 9;
  const zMin = -40;
  const zMax = 30;
  const yMin = -11;
  const yMax = 29;
  const w = (zMax - zMin) * px;
  const h = (yMax - yMin) * px;
  const Z = (z) => (z - zMin) * px;
  const Y = (y) => (yMax - y) * px;
  const parts = [`<rect x="0" y="0" width="${w}" height="${h}" fill="#14161a"/>`];

  for (const level of LEVEL_ORDER) {
    const spec = LEVELS[level];
    const rooms = VALLENCOURT_FABRIC.filter(
      (r) => r.level === level && r.rect[0] <= xCut && r.rect[2] >= xCut,
    );
    for (const r of rooms) {
      parts.push(
        `<rect x="${Z(r.rect[1]).toFixed(1)}" y="${Y(r.ceilingY).toFixed(1)}" width="${((r.rect[3] - r.rect[1]) * px).toFixed(1)}" height="${((r.ceilingY - r.floorY) * px).toFixed(1)}" fill="${CAT_COLOR[r.category] ?? "#999"}" fill-opacity="0.28" stroke="#6b7280" stroke-width="0.6"/>`,
      );
    }
    parts.push(
      `<line x1="0" y1="${Y(spec.floorY).toFixed(1)}" x2="${w}" y2="${Y(spec.floorY).toFixed(1)}" stroke="#5f9ec4" stroke-width="1" stroke-dasharray="10 6" stroke-opacity="0.55"/>`,
      `<text x="6" y="${(Y(spec.floorY) - 4).toFixed(1)}" fill="#7fb6d8" font-size="9" font-family="ui-monospace, monospace">${level.toUpperCase()} ${spec.floorY.toFixed(2)}</text>`,
    );
  }

  for (const s of VALLENCOURT_SLABS) {
    if (s.level === "grounds") continue;
    if (xCut < s.rect[0] || xCut > s.rect[2]) continue;
    parts.push(
      `<rect x="${Z(s.rect[1]).toFixed(1)}" y="${(Y(s.y) - 0.4 * px).toFixed(1)}" width="${((s.rect[3] - s.rect[1]) * px).toFixed(1)}" height="${(0.4 * px).toFixed(1)}" fill="#e6dfcf" fill-opacity="0.72"/>`,
    );
  }

  for (const st of VALLENCOURT_STAIRS) {
    if (st.axis !== "z") continue;
    if (xCut < st.rect[0] || xCut > st.rect[2]) continue;
    parts.push(
      `<line x1="${Z(st.rect[1]).toFixed(1)}" y1="${Y(st.yLow).toFixed(1)}" x2="${Z(st.rect[3]).toFixed(1)}" y2="${Y(st.yHigh).toFixed(1)}" stroke="#d8b46e" stroke-width="2.2"/>`,
    );
  }
  for (const l of VALLENCOURT_LANDINGS) {
    if (xCut < l.rect[0] || xCut > l.rect[2]) continue;
    parts.push(
      `<rect x="${Z(l.rect[1]).toFixed(1)}" y="${Y(l.y).toFixed(1)}" width="${((l.rect[3] - l.rect[1]) * px).toFixed(1)}" height="${(0.42 * px).toFixed(1)}" fill="#d8b46e" fill-opacity="0.8"/>`,
    );
  }

  parts.push(
    `<text x="16" y="24" fill="#f2ece0" font-size="15" font-family="ui-sans-serif, system-ui">Section A–A · cut at x = ${xCut} m · looking east</text>`,
    `<text x="16" y="40" fill="#9fb0bb" font-size="9" font-family="ui-monospace, monospace">blue dashed = floor datums · white = structural slabs · gold = stair line and half-landings</text>`,
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${parts.join("")}</svg>`;
}

/** Vertical section through z = const (looking north) across the principal facade rooms. */
function sectionAlongZ(zCut) {
  const px = 9;
  const xMin = -60;
  const xMax = 60;
  const yMin = -11;
  const yMax = 29;
  const w = (xMax - xMin) * px;
  const h = (yMax - yMin) * px;
  const X = (x) => (x - xMin) * px;
  const Y = (y) => (yMax - y) * px;
  const parts = [`<rect x="0" y="0" width="${w}" height="${h}" fill="#14161a"/>`];

  for (const level of LEVEL_ORDER) {
    const spec = LEVELS[level];
    const rooms = VALLENCOURT_FABRIC.filter((r) => r.level === level && r.rect[1] <= zCut && r.rect[3] >= zCut);
    for (const r of rooms) {
      parts.push(
        `<rect x="${X(r.rect[0]).toFixed(1)}" y="${Y(r.ceilingY).toFixed(1)}" width="${((r.rect[2] - r.rect[0]) * px).toFixed(1)}" height="${((r.ceilingY - r.floorY) * px).toFixed(1)}" fill="${CAT_COLOR[r.category] ?? "#999"}" fill-opacity="0.28" stroke="#6b7280" stroke-width="0.6"/>`,
        `<text x="${X((r.rect[0] + r.rect[2]) / 2).toFixed(1)}" y="${(Y(r.floorY) - 4).toFixed(1)}" fill="#cfd8de" font-size="7.5" text-anchor="middle" font-family="ui-sans-serif, system-ui">${esc(r.name)}</text>`,
      );
    }
    parts.push(
      `<line x1="0" y1="${Y(spec.floorY).toFixed(1)}" x2="${w}" y2="${Y(spec.floorY).toFixed(1)}" stroke="#5f9ec4" stroke-width="1" stroke-dasharray="10 6" stroke-opacity="0.5"/>`,
      `<text x="6" y="${(Y(spec.floorY) - 4).toFixed(1)}" fill="#7fb6d8" font-size="9" font-family="ui-monospace, monospace">${level.toUpperCase()} ${spec.floorY.toFixed(2)}</text>`,
    );
  }

  parts.push(
    `<text x="16" y="24" fill="#f2ece0" font-size="15" font-family="ui-sans-serif, system-ui">Section B–B · cut at z = ${zCut} m · looking north · 114 m facade</text>`,
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${parts.join("")}</svg>`;
}

const files = [];
for (const level of LEVEL_ORDER) files.push([`plan-${level}.svg`, planFor(level)]);
files.push(["section-A-A.svg", sectionAlongX(-6.4)]);
files.push(["section-B-B.svg", sectionAlongZ(-2)]);

await mkdir(OUT, { recursive: true });
for (const [name, svg] of files) await writeFile(path.join(OUT, name), svg, "utf8");

const index = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Vallencourt Estate — architectural drawings</title>
<style>
  body{margin:0;background:#0d0f12;color:#e8e2d4;font:14px/1.5 ui-sans-serif,system-ui}
  header{padding:28px 32px 8px}
  h1{font-size:22px;margin:0 0 6px;font-weight:600}
  p{max-width:80ch;color:#9fb0bb;margin:0 0 6px}
  main{padding:16px 32px 48px;display:grid;gap:26px}
  figure{margin:0}
  figcaption{color:#9fb0bb;font-size:12px;margin-bottom:6px;font-family:ui-monospace,monospace}
  img{max-width:100%;display:block;border:1px solid #2a2f36}
</style></head>
<body>
<header>
  <h1>Vallencourt Estate — architectural verification set</h1>
  <p>Generated directly from the authoritative plan (vallencourtPlan.ts) and its derivation
  (vallencourtDerive.ts), so every wall, threshold, stair and void below is the same data the game
  builds. Datums: B2 -9.80, B1 -4.40, ground 1.20, L1 8.00, L2 12.70, L3 16.60, attic 20.00.</p>
</header>
<main>
${files
  .map(
    ([name, svg]) =>
      `<figure><figcaption>${name}${
        name.startsWith("section") ? "" : ` · ${svg.match(/datum [-\d.]+ m/)?.[0] ?? ""}`
      }</figcaption><img src="${name}" alt="${name}"></figure>`,
  )
  .join("\n")}
</main></body></html>`;
await writeFile(path.join(OUT, "index.html"), index, "utf8");

console.log(`wrote ${files.length + 1} files to public/case08/drawings`);
for (const [name, svg] of files) console.log(" ", name, `${Math.round(svg.length / 1024)} KB`);
