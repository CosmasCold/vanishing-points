/**
 * St Kilda (case-15) Phase 1 architectural blockout: Village Bay street
 * (roofless stone houses, three roofed at the eastern end, church, school,
 * manse, byres), the 1901 stone jetty, the head-dyke, and the Gleann Mor
 * ruined settlement. Simple geometry, honest colliders — finished
 * architecture is a later phase.
 */

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { VILLAGE_PADS, JETTY_DECK, type VillagePad } from "./stKildaLayout";
import { scaleBoxUVs } from "./StKildaTerrainGeometry";

export type StKildaFinish =
  | "croftStone"
  | "rubbleStone"
  | "turf"
  | "slate"
  | "timberDark"
  | "jettyStone"
  | "headDykeStone";

export const STKILDA_SECTIONS = [
  { key: "landing", bounds: { minX: -20, maxX: 48, minZ: 28, maxZ: 92 } },
  { key: "village", bounds: { minX: -195, maxX: 215, minZ: -38, maxZ: 28 } },
  { key: "head-dyke", bounds: { minX: -285, maxX: 285, minZ: -118, maxZ: -72 } },
  { key: "gleann-mor", bounds: { minX: 118, maxX: 262, minZ: -885, maxZ: -758 } },
] as const;

export type StKildaSectionKey = (typeof STKILDA_SECTIONS)[number]["key"];

interface BoxSpec {
  section: StKildaSectionKey;
  finish: StKildaFinish;
  x: number;
  z: number;
  w: number;
  d: number;
  bot: number;
  top: number;
  collide: boolean;
}

type Batch = Map<string, THREE.BufferGeometry[]>;

function pushBox(batches: Batch, s: BoxSpec) {
  const h = Math.max(0.05, s.top - s.bot);
  const g = new THREE.BoxGeometry(s.w, h, s.d);
  scaleBoxUVs(g, s.w, h, s.d);
  g.translate(s.x, s.bot + h / 2, s.z);
  const key = `${s.section}:${s.finish}`;
  (batches.get(key) ?? batches.set(key, []).get(key)!).push(g);
}

/** Indexed triangular gable roof slopes (local frame, ridge along X). */
function gablePrismGeometry(lenX: number, widZ: number, peakH: number): THREE.BufferGeometry {
  const hx = lenX / 2;
  const hz = widZ / 2;
  const pos = [
    // slope +Z
    -hx, 0, hz, hx, 0, hz, hx, peakH, 0, -hx, peakH, 0,
    // slope -Z
    hx, 0, -hz, -hx, 0, -hz, -hx, peakH, 0, hx, peakH, 0,
  ];
  const uv = [
    0, 0, lenX / 3.5, 0, lenX / 3.5, widZ / 3.5, 0, widZ / 3.5,
    0, 0, lenX / 3.5, 0, lenX / 3.5, widZ / 3.5, 0, widZ / 3.5,
  ];
  const idx = [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7];
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Indexed stone gable-end wall infill (compatible with BoxGeometry mergeGeometries). */
function gableTriangleGeometry(widZ: number, peakH: number, thick = 0.6): THREE.BufferGeometry {
  const hz = widZ / 2;
  const ht = thick / 2;
  const pos = [
    // +X face
    ht, 0, -hz, ht, 0, hz, ht, peakH, 0,
    // -X face
    -ht, 0, hz, -ht, 0, -hz, -ht, peakH, 0,
  ];
  const norm = [
    1, 0, 0, 1, 0, 0, 1, 0, 0,
    -1, 0, 0, -1, 0, 0, -1, 0, 0,
  ];
  const uv = [
    0, 0, widZ / 3.5, 0, widZ / 7, peakH / 3.5,
    0, 0, widZ / 3.5, 0, widZ / 7, peakH / 3.5,
  ];
  const idx = [0, 2, 1, 3, 5, 4];
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

interface Opening {
  center: number; // along-wall coordinate (world x for X-walls, world z for Z-walls)
  width: number;
  sill: number; // absolute Y (bot for doors)
  lintelTop: number; // absolute Y
}

function pushWall(
  batches: Batch,
  specs: BoxSpec[],
  opts: {
    section: StKildaSectionKey;
    finish: StKildaFinish;
    axis: "x" | "z";
    at: number; // fixed z (axis x) or fixed x (axis z)
    from: number;
    to: number;
    bot: number;
    top: number;
    thick: number;
    openings: Opening[];
    collide: boolean;
  },
) {
  const { axis, at, from, to, bot, top, thick, openings, finish, section, collide } = opts;
  const sorted = [...openings].sort((a, b) => a.center - b.center);
  const spans: Array<[number, number]> = [];
  let cur = from;
  for (const o of sorted) {
    spans.push([cur, o.center - o.width / 2]);
    cur = o.center + o.width / 2;
  }
  spans.push([cur, to]);
  const seg = (c0: number, c1: number, b0: number, t0: number) => {
    if (c1 - c0 <= 0.01 || t0 - b0 <= 0.01) return;
    const mid = (c0 + c1) / 2;
    const len = c1 - c0;
    const spec: BoxSpec =
      axis === "x"
        ? { section, finish, x: mid, z: at, w: len, d: thick, bot: b0, top: t0, collide }
        : { section, finish, x: at, z: mid, w: thick, d: len, bot: b0, top: t0, collide };
    specs.push(spec);
    pushBox(batches, spec);
  };
  for (const [c0, c1] of spans) seg(c0, c1, bot, top);
  for (const o of sorted) {
    const c0 = o.center - o.width / 2;
    const c1 = o.center + o.width / 2;
    if (o.sill > bot + 0.01) seg(c0, c1, bot, o.sill);
    if (o.lintelTop < top - 0.01) seg(c0, c1, o.lintelTop, top);
  }
}

function buildHouse(
  batches: Batch,
  specs: BoxSpec[],
  pad: VillagePad,
  opts: {
    roofed: boolean;
    wallH: number;
    section: StKildaSectionKey;
    frontSign?: 1 | -1;
    wallThick?: number;
    kailyard?: boolean;
  },
) {
  const { datum, x, z, w, d } = pad;
  const frontSign = opts.frontSign ?? 1;
  const thick = opts.wallThick ?? 0.6;
  const halfT = thick / 2;
  {
    const top0 = datum + opts.wallH;
    const bot = datum - 0.7;
    const doorX = x - w * 0.14;
    // Flagstone/rubble interior floor slab (matches walking datum).
    const slab: BoxSpec = {
      section: opts.section, finish: "rubbleStone", x, z, w: w + 0.35, d: d + 0.35,
      bot: datum - 0.4, top: datum + 0.1, collide: false,
    };
    specs.push(slab);
    pushBox(batches, slab);

    // Street-facing wall (frontSign side): 1.05 m door + two deep-reveal windows.
    pushWall(batches, specs, {
      section: opts.section, finish: "croftStone", axis: "x", at: z + (frontSign * d) / 2 - frontSign * halfT,
      from: x - w / 2, to: x + w / 2, bot, top: top0, thick, collide: true,
      openings: [
        { center: doorX, width: 1.05, sill: datum, lintelTop: datum + 2.08 },
        { center: x - w * 0.34, width: 0.85, sill: datum + 0.9, lintelTop: datum + 1.95 },
        { center: x + w * 0.28, width: 0.85, sill: datum + 0.9, lintelTop: datum + 1.95 },
      ],
    });
    // Back wall: one window.
    pushWall(batches, specs, {
      section: opts.section, finish: "croftStone", axis: "x", at: z - (frontSign * d) / 2 + frontSign * halfT,
      from: x - w / 2, to: x + w / 2, bot, top: top0, thick, collide: true,
      openings: [{ center: x + w * 0.1, width: 0.85, sill: datum + 0.9, lintelTop: datum + 1.95 }],
    });
    // Gable ends.
    for (const sgn of [-1, 1]) {
      pushWall(batches, specs, {
        section: opts.section, finish: "croftStone", axis: "z", at: x + (sgn * w) / 2 - sgn * halfT,
        from: z - d / 2, to: z + d / 2, bot, top: top0, thick, collide: true,
        openings: [{ center: z, width: 0.72, sill: datum + 1.35, lintelTop: datum + 2.08 }],
      });
    }
    // Internal two-room stone partition ("but and ben") with 1.05 m doorway.
    if (w >= 9.0) {
      pushWall(batches, specs, {
        section: opts.section, finish: "croftStone", axis: "z", at: x + w * 0.04,
        from: z - d / 2 + thick, to: z + d / 2 - thick, bot, top: top0 - 0.1, thick: 0.42, collide: true,
        openings: [{ center: z, width: 1.05, sill: datum, lintelTop: datum + 2.05 }],
      });
    }
    // Low drystone kailyard wall along street front (grounds house into village row).
    if (opts.kailyard) {
      const yardZ = z + frontSign * (d / 2 + 1.45);
      pushWall(batches, specs, {
        section: opts.section, finish: "rubbleStone", axis: "x", at: yardZ,
        from: x - w / 2 - 0.8, to: x + w / 2 + 0.8, bot: datum - 0.4, top: datum + 0.9, thick: 0.42, collide: true,
        openings: [{ center: doorX, width: 1.6, sill: datum, lintelTop: datum + 0.9 }],
      });
    }
    if (opts.roofed) {
      const peakH = 2.1;
      const roof = gablePrismGeometry(w + 0.75, d + 0.75, peakH);
      roof.translate(x, top0, z);
      const rk = `${opts.section}:slate`;
      (batches.get(rk) ?? batches.set(rk, []).get(rk)!).push(roof);
      for (const sgn of [-1, 1]) {
        const tri = gableTriangleGeometry(d, peakH, thick);
        tri.translate(x + (sgn * w) / 2 - sgn * halfT, top0, z);
        const tk = `${opts.section}:croftStone`;
        (batches.get(tk) ?? batches.set(tk, []).get(tk)!).push(tri);
      }
      // Twin gable-end stone chimneys.
      for (const sgn of [-1, 1]) {
        const chim: BoxSpec = {
          section: opts.section, finish: "croftStone",
          x: x + sgn * (w / 2 - halfT), z,
          w: 0.72, d: 0.72, bot: top0 + peakH - 0.4, top: top0 + peakH + 0.95, collide: false,
        };
        specs.push(chim);
        pushBox(batches, chim);
      }
    }
  }
}

function buildByre(batches: Batch, specs: BoxSpec[], pad: VillagePad) {
  const { datum, x, z, w, d } = pad;
  const top = datum + 1.6;
  const bot = datum - 0.6;
  pushWall(batches, specs, {
    section: "village", finish: "rubbleStone", axis: "x", at: z + d / 2 - 0.2,
    from: x - w / 2, to: x + w / 2, bot, top, thick: 0.4, collide: true, openings: [],
  });
  pushWall(batches, specs, {
    section: "village", finish: "rubbleStone", axis: "x", at: z - d / 2 + 0.2,
    from: x - w / 2, to: x + w / 2, bot, top, thick: 0.4, collide: true, openings: [],
  });
  pushWall(batches, specs, {
    section: "village", finish: "rubbleStone", axis: "z", at: x - w / 2 + 0.2,
    from: z - d / 2, to: z + d / 2, bot, top, thick: 0.4, collide: true,
    openings: [{ center: z, width: 1.6, sill: bot, lintelTop: top }],
  });
}

function buildChurch(batches: Batch, specs: BoxSpec[], pad: VillagePad) {
  // Long axis along Z (~15.6 m), width X (~9.6 m), walls 4.4 m, roofless ruin.
  const { datum, x, z, w: widX, d: lenZ } = pad;
  const bot = datum - 0.7;
  const top = datum + 4.4;
  // Street-facing short end (+Z) with door.
  pushWall(batches, specs, {
    section: "village", finish: "croftStone", axis: "x", at: z + lenZ / 2 - 0.3,
    from: x - widX / 2, to: x + widX / 2, bot, top, thick: 0.6, collide: true,
    openings: [{ center: x, width: 1.6, sill: datum, lintelTop: datum + 2.6 }],
  });
  pushWall(batches, specs, {
    section: "village", finish: "croftStone", axis: "x", at: z - lenZ / 2 + 0.3,
    from: x - widX / 2, to: x + widX / 2, bot, top, thick: 0.6, collide: true,
    openings: [{ center: x, width: 1.2, sill: datum + 1.2, lintelTop: datum + 3.2 }],
  });
  for (const sgn of [-1, 1]) {
    pushWall(batches, specs, {
      section: "village", finish: "croftStone", axis: "z", at: x + (sgn * widX) / 2 - sgn * 0.3,
      from: z - lenZ / 2, to: z + lenZ / 2, bot, top, thick: 0.6, collide: true,
      openings: [
        { center: z - 3.5, width: 1.0, sill: datum + 1.1, lintelTop: datum + 3.1 },
        { center: z + 3.5, width: 1.0, sill: datum + 1.1, lintelTop: datum + 3.1 },
      ],
    });
  }
  // Bellcote remains on the street gable.
  const bell: BoxSpec = {
    section: "village", finish: "croftStone", x, z: z + lenZ / 2 - 0.3,
    w: 1.4, d: 0.6, bot: top - 0.2, top: top + 1.3, collide: false,
  };
  specs.push(bell);
  pushBox(batches, bell);
}

function buildAll(heightFn: (x: number, z: number) => number) {
  const batches: Batch = new Map();
  const specs: BoxSpec[] = [];

  // Village houses (roofless shells except the three eastern roofed houses).
  const houses = VILLAGE_PADS.filter((p) => p.id.startsWith("house-"));
  houses.forEach((pad, i) => {
    buildHouse(batches, specs, pad, {
      roofed: i >= houses.length - 3,
      wallH: 2.7,
      section: "village",
      wallThick: 0.6,
      kailyard: true,
    });
  });
  const byId = (id: string) => VILLAGE_PADS.find((p) => p.id === id)!;
  buildChurch(batches, specs, byId("church"));
  // School + manse stand on the seaward side: doors face the street (-Z).
  buildHouse(batches, specs, byId("school"), { roofed: true, wallH: 3.0, section: "village", frontSign: -1, wallThick: 0.6 });
  buildHouse(batches, specs, byId("manse"), { roofed: true, wallH: 3.0, section: "village", frontSign: -1, wallThick: 0.6 });
  for (const p of VILLAGE_PADS.filter((entry) => entry.id.startsWith("byre-"))) {
    buildByre(batches, specs, p);
  }

  // Gleann Mor ruined houses (roofless, lower walls).
  for (const p of VILLAGE_PADS.filter((entry) => entry.id.startsWith("gleann-house-"))) {
    buildHouse(batches, specs, p, { roofed: false, wallH: 2.1, section: "gleann-mor" });
  }

  // Jetty stonework (landing section). Deck slab matches the terrain-raised pier.
  const deck: BoxSpec = {
    section: "landing", finish: "jettyStone", x: 16, z: 66,
    w: 6.4, d: 34, bot: -2.6, top: JETTY_DECK, collide: false,
  };
  specs.push(deck);
  pushBox(batches, deck);
  // Bollards at the deck edges + return cairn (visual; colliders in layout).
  for (const bz of [56, 66, 76]) {
    for (const bx of [13.9, 18.1]) {
      const bol: BoxSpec = {
        section: "landing", finish: "jettyStone", x: bx, z: bz,
        w: 0.8, d: 0.8, bot: JETTY_DECK - 0.3, top: JETTY_DECK + 0.75, collide: false,
      };
      specs.push(bol);
      pushBox(batches, bol);
    }
  }
  const cairn1: BoxSpec = {
    section: "landing", finish: "headDykeStone", x: 9.5, z: 47,
    w: 1.3, d: 1.3, bot: 0.1, top: 1.1, collide: true,
  };
  const cairn2: BoxSpec = {
    section: "landing", finish: "headDykeStone", x: 9.5, z: 47,
    w: 0.9, d: 0.9, bot: 1.0, top: 1.9, collide: false,
  };
  specs.push(cairn1, cairn2);
  pushBox(batches, cairn1);
  pushBox(batches, cairn2);

  // Head-dyke: stepped drystone wall along the contour behind the village.
  let prev: { x: number; z: number } | null = null;
  for (let hx = -260; hx <= 260; hx += 20) {
    const hz = -95 + Math.sin(hx * 0.02) * 7;
    if (prev) {
      const midX = (prev.x + hx) / 2;
      const midZ = (prev.z + hz) / 2;
      const gy = heightFn(midX, midZ);
      const seg: BoxSpec = {
        section: "head-dyke", finish: "headDykeStone", x: midX, z: midZ,
        w: Math.abs(hx - prev.x) + 0.9, d: 0.6,
        bot: gy - 0.8, top: gy + 1.05, collide: true,
      };
      specs.push(seg);
      pushBox(batches, seg);
    }
    prev = { x: hx, z: hz };
  }

  return { batches, specs };
}

export type StKildaStructureData = Partial<Record<StKildaFinish, THREE.BufferGeometry>>;

export function buildStKildaSectionGeometries(
  sectionKey: StKildaSectionKey,
  heightFn: (x: number, z: number) => number,
): StKildaStructureData {
  const { batches } = buildAll(heightFn);
  const out: StKildaStructureData = {};
  for (const [key, geos] of batches.entries()) {
    const [sec, finish] = key.split(":") as [StKildaSectionKey, StKildaFinish];
    if (sec !== sectionKey) continue;
    const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos)!;
    merged.computeBoundingSphere();
    if (geos.length > 1) for (const g of geos) g.dispose();
    out[finish] = merged;
  }
  return out;
}

export interface StKildaCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
}

export function buildStKildaColliders(
  heightFn: (x: number, z: number) => number,
): StKildaCollider[] {
  const { specs } = buildAll(heightFn);
  return specs
    .filter((s) => s.collide)
    .map((s) => ({
      minX: s.x - s.w / 2,
      maxX: s.x + s.w / 2,
      minZ: s.z - s.d / 2,
      maxZ: s.z + s.d / 2,
      minY: s.bot,
      maxY: s.top,
    }));
}
