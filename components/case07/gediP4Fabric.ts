/**
 * Gedi (case-07) — P4: Residential Fabric and Subsidiary Architecture.
 *
 * Implements:
 * 1. Six named courtyard houses (Class A-relative, p6/p7):
 *    - House of the Venetian Bead (-92, 101)
 *    - House of the Chinese Cash (-94, 119)
 *    - House of the Iron Lamp (-88, 90)
 *    - House of the Ivory Box (-88, 81)
 *    - House of the Scissors (-77, 61) + sunken court (-84, 66)
 *    - House of the Porcelain Bowl (-90, 130)
 * 2. Subsidiary mosques (p6 & p2):
 *    - Mosque of the Long Conduit (-27, 81, Class A)
 *    - Mosque Between the Walls (243, 207, p2 #26)
 *    - Mosque of the Three Aisles (136, 224, p2 #27)
 *    - Small Mosque (10, 297, p2 #30)
 *    - Mosque of the Sarcophagi (-100, 271, p2 #32)
 * 3. Pillar tombs & monumental features:
 *    - Tomb of the Fluted Pillar (-14, 132, p2 #12 / p6)
 *    - Northern Palace Pillar Tomb (-116, 98, p7)
 *    - Dated Tomb (46, 65, p2 #1)
 * 4. Between-walls residential fabric & central Tier-3 courtyard plot shells.
 */

import type * as THREE from "three";
import {
  addWallWithOpenings,
  buildCollidersFromSpecs,
  buildGeometriesFromSpecs,
  type ArchBoxSpec,
  type ArchCylinderSpec,
  type ArchDiscSpec,
  type ArchFinish,
  type CentralCollider,
} from "./gediCentralCore";

export type P4SectionKey =
  | "structures-p4-west-houses"
  | "structures-p4-central-east"
  | "structures-p4-south-mosques"
  | "structures-p4-east-band";

export interface P4SectionDef {
  key: P4SectionKey;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export const P4_SECTIONS: readonly P4SectionDef[] = [
  { key: "structures-p4-west-houses", bounds: { minX: -140, maxX: -55, minZ: 45, maxZ: 145 } },
  { key: "structures-p4-central-east", bounds: { minX: -85, maxX: 60, minZ: 50, maxZ: 155 } },
  { key: "structures-p4-south-mosques", bounds: { minX: -120, maxX: 30, minZ: 245, maxZ: 315 } },
  { key: "structures-p4-east-band", bounds: { minX: 90, maxX: 265, minZ: 150, maxZ: 245 } },
];

export const P4_BUILT_PADS = new Set([
  "gedi-pad-venetian-bead",
  "gedi-pad-chinese-cash",
  "gedi-pad-iron-lamp",
  "gedi-pad-ivory-box",
  "gedi-pad-scissors",
  "gedi-pad-porcelaine",
  "gedi-pad-long-conduit",
  "gedi-pad-mosque-between-walls",
  "gedi-pad-long-court",
  "gedi-pad-cistern",
  "gedi-pad-panelled",
  "gedi-pad-sunken-court-house",
  "gedi-pad-cowries",
  "gedi-pad-unnamed",
  "gedi-pad-northern-palace",
  "gedi-pad-house-in-the-wall",
]);

function addDropToilet(
  boxes: ArchBoxSpec[],
  section: P4SectionKey,
  id: string,
  cx: number,
  cz: number,
  doorSide: "n" | "s" | "e" | "w",
) {
  const hw = 1.15;
  const hd = 1.15;
  const h = 2.45;
  if (doorSide === "s") {
    addWallWithOpenings(boxes, { id: `${id}-s`, complex: section, finish: "coralDark", perp: cz + hd, axis: "x", start: cx - hw, end: cx + hw, thick: 0.34, height: h, openings: [{ center: cx, width: 1.1, lintelBot: 2.1 }] });
  } else {
    addWallWithOpenings(boxes, { id: `${id}-s`, complex: section, finish: "coralDark", perp: cz + hd, axis: "x", start: cx - hw, end: cx + hw, thick: 0.34, height: h });
  }
  if (doorSide === "n") {
    addWallWithOpenings(boxes, { id: `${id}-n`, complex: section, finish: "coralDark", perp: cz - hd, axis: "x", start: cx - hw, end: cx + hw, thick: 0.34, height: h, openings: [{ center: cx, width: 1.1, lintelBot: 2.1 }] });
  } else {
    addWallWithOpenings(boxes, { id: `${id}-n`, complex: section, finish: "coralDark", perp: cz - hd, axis: "x", start: cx - hw, end: cx + hw, thick: 0.34, height: h });
  }
  if (doorSide === "w") {
    addWallWithOpenings(boxes, { id: `${id}-w`, complex: section, finish: "coralDark", perp: cx - hw, axis: "z", start: cz - hd, end: cz + hd, thick: 0.34, height: h, openings: [{ center: cz, width: 1.1, lintelBot: 2.1 }] });
  } else {
    addWallWithOpenings(boxes, { id: `${id}-w`, complex: section, finish: "coralDark", perp: cx - hw, axis: "z", start: cz - hd, end: cz + hd, thick: 0.34, height: h });
  }
  if (doorSide === "e") {
    addWallWithOpenings(boxes, { id: `${id}-e`, complex: section, finish: "coralDark", perp: cx + hw, axis: "z", start: cz - hd, end: cz + hd, thick: 0.34, height: h, openings: [{ center: cz, width: 1.1, lintelBot: 2.1 }] });
  } else {
    addWallWithOpenings(boxes, { id: `${id}-e`, complex: section, finish: "coralDark", perp: cx + hw, axis: "z", start: cz - hd, end: cz + hd, thick: 0.34, height: h });
  }
  boxes.push({
    id: `${id}-plinth`,
    complex: section,
    finish: "padStone",
    x: cx + (doorSide === "w" ? 0.55 : doorSide === "e" ? -0.55 : 0),
    z: cz + (doorSide === "n" ? 0.55 : doorSide === "s" ? -0.55 : 0),
    w: 0.85,
    d: 0.65,
    botOffset: -0.1,
    topOffset: 0.38,
    collide: true,
  });
}

function addWell(
  cylinders: ArchCylinderSpec[],
  section: P4SectionKey,
  id: string,
  x: number,
  z: number,
  radius = 0.95,
  height = 0.85,
) {
  cylinders.push({
    id,
    complex: section,
    finish: "trim",
    x,
    z,
    radiusTop: radius,
    radiusBot: radius + 0.1,
    height,
    openEnded: false,
    collide: true,
  });
}

function buildP4Specs(): {
  boxes: ArchBoxSpec[];
  cylinders: ArchCylinderSpec[];
  discs: ArchDiscSpec[];
} {
  const boxes: ArchBoxSpec[] = [];
  const cylinders: ArchCylinderSpec[] = [];
  const discs: ArchDiscSpec[] = [];

  // =========================================================================
  // 1. SIX NAMED COURTYARD HOUSES (Section: structures-p4-west-houses)
  // =========================================================================
  const sWest: P4SectionKey = "structures-p4-west-houses";

  // 1A. House of the Venetian Bead (-92, 101, 20 × 12 m -> x: -102..-82, z: 95..107)
  // East street-facing entry, central court, west rooms, east drop-toilet.
  addWallWithOpenings(boxes, { id: "hvb-n", complex: sWest, finish: "coralInner", perp: 95.3, axis: "x", start: -101.5, end: -82.5, thick: 0.52, height: 3.1, plasterSide: 1 });
  addWallWithOpenings(boxes, { id: "hvb-s", complex: sWest, finish: "coralInner", perp: 106.7, axis: "x", start: -101.5, end: -82.5, thick: 0.52, height: 2.9, openings: [{ center: -91.0, width: 1.8, lintelBot: 2.35 }] });
  addWallWithOpenings(boxes, { id: "hvb-w", complex: sWest, finish: "coralInner", perp: -101.5, axis: "z", start: 95.3, end: 106.7, thick: 0.52, height: 3.0 });
  addWallWithOpenings(boxes, { id: "hvb-e", complex: sWest, finish: "coralInner", perp: -82.5, axis: "z", start: 95.3, end: 106.7, thick: 0.52, height: 2.9, openings: [{ center: 101.0, width: 1.9, lintelBot: 2.35 }] });
  addWallWithOpenings(boxes, { id: "hvb-div", complex: sWest, finish: "coralOuterAlt", perp: -94.0, axis: "z", start: 95.3, end: 106.7, thick: 0.44, height: 2.8, openings: [{ center: 101.0, width: 1.8, lintelBot: 2.35 }] });
  addDropToilet(boxes, sWest, "hvb-toilet", -84.2, 97.2, "s");
  boxes.push({ id: "hvb-court-pave", complex: sWest, finish: "padStone", x: -88.2, z: 101.5, w: 9.0, d: 8.5, botOffset: -0.15, topOffset: 0.04, collide: false });

  // 1B. House of the Chinese Cash (-94, 119, 24 × 16 m -> x: -106..-82, z: 111..127)
  // East street-facing entry, large courtyard with NW well, south & west rooms, SE drop-toilet.
  addWallWithOpenings(boxes, { id: "hcc-n", complex: sWest, finish: "coralInner", perp: 111.3, axis: "x", start: -105.5, end: -82.5, thick: 0.55, height: 3.2 });
  addWallWithOpenings(boxes, { id: "hcc-s", complex: sWest, finish: "coralInner", perp: 126.7, axis: "x", start: -105.5, end: -82.5, thick: 0.55, height: 3.0, openings: [{ center: -94.0, width: 1.9, lintelBot: 2.35 }] });
  addWallWithOpenings(boxes, { id: "hcc-w", complex: sWest, finish: "coralInner", perp: -105.5, axis: "z", start: 111.3, end: 126.7, thick: 0.55, height: 3.1 });
  addWallWithOpenings(boxes, { id: "hcc-e", complex: sWest, finish: "coralInner", perp: -82.5, axis: "z", start: 111.3, end: 126.7, thick: 0.55, height: 3.0, openings: [{ center: 119.0, width: 2.1, lintelBot: 2.4 }] });
  addWallWithOpenings(boxes, { id: "hcc-div-w", complex: sWest, finish: "coralInner", perp: -97.0, axis: "z", start: 111.3, end: 126.7, thick: 0.45, height: 2.8, openings: [{ center: 118.5, width: 1.8, lintelBot: 2.35 }] });
  addWallWithOpenings(boxes, { id: "hcc-div-s", complex: sWest, finish: "coralOuterAlt", perp: 121.5, axis: "x", start: -97.0, end: -82.5, thick: 0.44, height: 2.7, openings: [{ center: -90.0, width: 1.8, lintelBot: 2.35 }] });
  addWell(cylinders, sWest, "hcc-well", -93.5, 114.8, 0.95, 0.88);
  addDropToilet(boxes, sWest, "hcc-toilet", -84.3, 124.8, "n");
  boxes.push({ id: "hcc-court-pave", complex: sWest, finish: "padStone", x: -90.0, z: 116.5, w: 12.0, d: 8.5, botOffset: -0.15, topOffset: 0.04, collide: false });

  // 1C. House of the Iron Lamp (-88, 90, 20 × 13 m -> x: -98..-78, z: 83.5..96.5? Avoid overlap with Venetian Bead z=95.3 -> cap south at 94.3)
  // Layout: x: -98..-78, z: 84.0..94.3
  addWallWithOpenings(boxes, { id: "hil-n", complex: sWest, finish: "coralOuter", perp: 84.2, axis: "x", start: -97.5, end: -78.5, thick: 0.5, height: 3.0 });
  addWallWithOpenings(boxes, { id: "hil-s", complex: sWest, finish: "coralOuter", perp: 94.1, axis: "x", start: -97.5, end: -78.5, thick: 0.5, height: 2.9, openings: [{ center: -88.0, width: 1.8, lintelBot: 2.35 }] });
  addWallWithOpenings(boxes, { id: "hil-w", complex: sWest, finish: "coralOuter", perp: -97.5, axis: "z", start: 84.2, end: 94.1, thick: 0.5, height: 2.9 });
  addWallWithOpenings(boxes, { id: "hil-e", complex: sWest, finish: "coralOuter", perp: -78.5, axis: "z", start: 84.2, end: 94.1, thick: 0.5, height: 3.0, openings: [{ center: 89.2, width: 1.9, lintelBot: 2.35 }] });
  addWallWithOpenings(boxes, { id: "hil-div", complex: sWest, finish: "coralInner", perp: -88.5, axis: "z", start: 84.2, end: 94.1, thick: 0.44, height: 2.8, openings: [{ center: 89.2, width: 1.7, lintelBot: 2.35 }] });
  addDropToilet(boxes, sWest, "hil-toilet", -95.7, 86.0, "e");

  // 1D. House of the Ivory Box (-88, 81, 22 × 14 m -> keep north of Iron Lamp z <= 83.2 -> z: 71.0..83.2)
  addWallWithOpenings(boxes, { id: "hib-n", complex: sWest, finish: "coralInner", perp: 71.2, axis: "x", start: -98.5, end: -77.5, thick: 0.52, height: 3.2 });
  addWallWithOpenings(boxes, { id: "hib-s", complex: sWest, finish: "coralInner", perp: 83.0, axis: "x", start: -98.5, end: -77.5, thick: 0.52, height: 3.0, openings: [{ center: -88.0, width: 1.9, lintelBot: 2.35 }] });
  addWallWithOpenings(boxes, { id: "hib-w", complex: sWest, finish: "coralInner", perp: -98.5, axis: "z", start: 71.2, end: 83.0, thick: 0.52, height: 3.1 });
  addWallWithOpenings(boxes, { id: "hib-e", complex: sWest, finish: "coralInner", perp: -77.5, axis: "z", start: 71.2, end: 83.0, thick: 0.52, height: 3.0, openings: [{ center: 77.0, width: 2.0, lintelBot: 2.35 }] });
  addWallWithOpenings(boxes, { id: "hib-div", complex: sWest, finish: "coralOuterAlt", perp: -87.0, axis: "z", start: 71.2, end: 83.0, thick: 0.44, height: 2.8, openings: [{ center: 77.5, width: 1.7, lintelBot: 2.35 }] });
  addDropToilet(boxes, sWest, "hib-toilet", -79.3, 73.0, "s");

  // 1E. House of the Scissors (-77, 61, 26 × 15 m -> x: -90..-64, z: 53.5..68.5)
  // Includes documented sunken court (-84, 66, 9 × 7 m, drop 0.9), NW well, trough & conduit, and drop-toilet.
  addWallWithOpenings(boxes, { id: "hsc-n", complex: sWest, finish: "coralInner", perp: 53.7, axis: "x", start: -89.5, end: -64.5, thick: 0.55, height: 3.3, plasterSide: 1 });
  addWallWithOpenings(boxes, { id: "hsc-s", complex: sWest, finish: "coralInner", perp: 68.3, axis: "x", start: -89.5, end: -64.5, thick: 0.55, height: 3.1, openings: [{ center: -74.0, width: 2.0, lintelBot: 2.4 }] });
  addWallWithOpenings(boxes, { id: "hsc-w", complex: sWest, finish: "coralInner", perp: -89.5, axis: "z", start: 53.7, end: 68.3, thick: 0.55, height: 3.2 });
  addWallWithOpenings(boxes, { id: "hsc-e", complex: sWest, finish: "coralInner", perp: -64.5, axis: "z", start: 53.7, end: 68.3, thick: 0.55, height: 3.0, openings: [{ center: 60.5, width: 2.0, lintelBot: 2.4 }] });
  addWallWithOpenings(boxes, { id: "hsc-div", complex: sWest, finish: "coralInner", perp: -77.5, axis: "z", start: 53.7, end: 68.3, thick: 0.45, height: 2.9, openings: [{ center: 60.5, width: 2.1, lintelBot: 2.35 }] });
  // Sunken court visual kerb & steps (gedi-sunken-scissors at -84, 66)
  addWallWithOpenings(boxes, { id: "hsc-sunken-n", complex: sWest, finish: "coralDark", perp: 62.5, axis: "x", start: -88.2, end: -79.8, thick: 0.42, height: 1.2, openings: [{ center: -84.0, width: 2.0 }] });
  addWell(cylinders, sWest, "hsc-well", -87.2, 56.5, 0.95, 0.9);
  boxes.push({ id: "hsc-trough", complex: sWest, finish: "padStone", x: -84.8, z: 56.5, w: 2.4, d: 0.85, botOffset: -0.1, topOffset: 0.55, collide: true });
  addDropToilet(boxes, sWest, "hsc-toilet", -66.3, 55.6, "s");

  // 1F. House of the Porcelain Bowl (-90, 130, 22 × 14 m -> keep south of Chinese Cash z >= 127.6 -> x: -101..-79, z: 127.6..136.5)
  addWallWithOpenings(boxes, { id: "hpb-n", complex: sWest, finish: "coralInner", perp: 127.7, axis: "x", start: -100.5, end: -79.5, thick: 0.5, height: 3.1 });
  addWallWithOpenings(boxes, { id: "hpb-s", complex: sWest, finish: "coralInner", perp: 136.3, axis: "x", start: -100.5, end: -79.5, thick: 0.52, height: 3.2, openings: [{ center: -90.0, width: 2.1, lintelBot: 2.4 }] });
  addWallWithOpenings(boxes, { id: "hpb-w", complex: sWest, finish: "coralInner", perp: -100.5, axis: "z", start: 127.7, end: 136.3, thick: 0.5, height: 3.0 });
  addWallWithOpenings(boxes, { id: "hpb-e", complex: sWest, finish: "coralInner", perp: -79.5, axis: "z", start: 127.7, end: 136.3, thick: 0.5, height: 3.0, openings: [{ center: 132.0, width: 1.8, lintelBot: 2.35 }] });
  addWallWithOpenings(boxes, { id: "hpb-div", complex: sWest, finish: "coralOuterAlt", perp: -93.0, axis: "z", start: 127.7, end: 136.3, thick: 0.44, height: 2.8, openings: [{ center: 132.0, width: 1.8, lintelBot: 2.35 }] });
  addDropToilet(boxes, sWest, "hpb-toilet", -81.3, 129.6, "s");

  // Northern Palace Complex Tier-3 shell + Northern Palace Pillar Tomb (p7, x: -125..-89, z: 92..106.5)
  addWallWithOpenings(boxes, { id: "npc-n", complex: sWest, finish: "coralOuter", perp: 92.2, axis: "x", start: -125.0, end: -104.0, thick: 0.6, height: 2.9, openings: [{ center: -114.0, width: 2.4 }] });
  addWallWithOpenings(boxes, { id: "npc-w", complex: sWest, finish: "coralOuter", perp: -125.0, axis: "z", start: 92.2, end: 106.2, thick: 0.6, height: 2.8, openings: [{ center: 99.0, width: 2.2 }] });
  addWallWithOpenings(boxes, { id: "npc-e", complex: sWest, finish: "coralOuter", perp: -104.0, axis: "z", start: 92.2, end: 106.2, thick: 0.55, height: 2.7, openings: [{ center: 99.0, width: 2.2 }] });
  // Northern Palace Pillar Tomb (-116, 98): square enclosure + stepped-crest square pillar (4.6 m)
  addWallWithOpenings(boxes, { id: "tomb-np-n", complex: sWest, finish: "trim", perp: 95.2, axis: "x", start: -119.0, end: -113.0, thick: 0.45, height: 2.1 });
  addWallWithOpenings(boxes, { id: "tomb-np-s", complex: sWest, finish: "trim", perp: 100.8, axis: "x", start: -119.0, end: -113.0, thick: 0.45, height: 2.1 });
  addWallWithOpenings(boxes, { id: "tomb-np-w", complex: sWest, finish: "trim", perp: -119.0, axis: "z", start: 95.2, end: 100.8, thick: 0.45, height: 2.1 });
  addWallWithOpenings(boxes, { id: "tomb-np-e", complex: sWest, finish: "trim", perp: -113.0, axis: "z", start: 95.2, end: 100.8, thick: 0.45, height: 2.1, openings: [{ center: 98.0, width: 1.5 }] });
  boxes.push({ id: "tomb-np-pillar-base", complex: sWest, finish: "padStone", x: -116.2, z: 98.0, w: 1.5, d: 1.5, botOffset: -0.1, topOffset: 0.45, collide: true });
  boxes.push({ id: "tomb-np-pillar-shaft", complex: sWest, finish: "trim", x: -116.2, z: 98.0, w: 0.85, d: 0.85, botOffset: 0.4, topOffset: 4.6, collide: true });
  boxes.push({ id: "tomb-np-pillar-cap", complex: sWest, finish: "coralInner", x: -116.2, z: 98.0, w: 1.05, d: 1.05, botOffset: 4.55, topOffset: 4.9, collide: true });

  // =========================================================================
  // 2. CENTRAL-EAST: MOSQUE OF THE LONG CONDUIT, FLUTED PILLAR TOMB, DATED TOMB
  //    (Section: structures-p4-central-east)
  // =========================================================================
  const sCE: P4SectionKey = "structures-p4-central-east";

  // 2A. Mosque of the Long Conduit (-27, 81, 30 × 20 m -> x: -42..-12, z: 71..91, p6 #2)
  // Prayer hall (west: x -41..-24, z 72..90), 4 pillars, north Mihrab, eastern courtyard (x -24..-13),
  // eastern well (-10.5, 81) + 2 raised water conduits + trough + drop toilet.
  addWallWithOpenings(boxes, { id: "mlc-n", complex: sCE, finish: "coralInner", perp: 72.0, axis: "x", start: -41.0, end: -24.0, thick: 0.65, height: 3.9, openings: [{ center: -32.5, width: 2.2, lintelBot: 2.8, lintelTop: 4.0 }], plasterSide: 1 });
  // Mihrab projection
  addWallWithOpenings(boxes, { id: "mlc-mihrab-b", complex: sCE, finish: "trim", perp: 70.1, axis: "x", start: -33.9, end: -31.1, thick: 0.55, height: 4.1, plasterSide: 1 });
  addWallWithOpenings(boxes, { id: "mlc-mihrab-w", complex: sCE, finish: "trim", perp: -33.8, axis: "z", start: 70.1, end: 72.0, thick: 0.48, height: 4.0 });
  addWallWithOpenings(boxes, { id: "mlc-mihrab-e", complex: sCE, finish: "trim", perp: -31.2, axis: "z", start: 70.1, end: 72.0, thick: 0.48, height: 4.0 });
  for (const [dx, dy] of [[-1.1, 2.75], [0, 3.25], [1.1, 2.75]]) {
    discs.push({ id: `mlc-porcelain-${dx}`, complex: sCE, finish: "porcelainInset", x: -32.5 + dx, yOffset: dy, z: 72.34, radius: 0.09, rotY: 0 });
  }
  addWallWithOpenings(boxes, { id: "mlc-s", complex: sCE, finish: "coralInner", perp: 90.0, axis: "x", start: -41.0, end: -24.0, thick: 0.65, height: 3.5, openings: [{ center: -32.5, width: 2.0, lintelBot: 2.5 }] });
  addWallWithOpenings(boxes, { id: "mlc-w", complex: sCE, finish: "coralInner", perp: -41.0, axis: "z", start: 72.0, end: 90.0, thick: 0.65, height: 3.6, openings: [{ center: 81.0, width: 2.0, lintelBot: 2.5 }] });
  addWallWithOpenings(boxes, { id: "mlc-e", complex: sCE, finish: "coralInner", perp: -24.0, axis: "z", start: 72.0, end: 90.0, thick: 0.65, height: 3.7, openings: [{ center: 77.5, width: 2.1, lintelBot: 2.6 }, { center: 84.5, width: 2.0, lintelBot: 2.5 }] });
  // 4 square pillars (2 × 2)
  for (const px of [-36.0, -29.0]) {
    for (const pz of [77.5, 84.5]) {
      boxes.push({ id: `mlc-pillar-${px}-${pz}`, complex: sCE, finish: "trim", x: px, z: pz, w: 0.85, d: 0.85, botOffset: -0.2, topOffset: 3.4, collide: true });
    }
  }
  boxes.push({ id: "mlc-floor", complex: sCE, finish: "padStone", x: -32.5, z: 81.0, w: 16.4, d: 17.4, botOffset: -0.15, topOffset: 0.04, collide: false });
  // Eastern courtyard + drop toilet + well + twin conduits + trough (p6)
  addWallWithOpenings(boxes, { id: "mlc-ct-n", complex: sCE, finish: "coralOuter", perp: 72.5, axis: "x", start: -24.0, end: -13.5, thick: 0.55, height: 2.9, openings: [{ center: -18.5, width: 2.2, lintelBot: 2.4 }] });
  addWallWithOpenings(boxes, { id: "mlc-ct-e", complex: sCE, finish: "coralOuter", perp: -13.5, axis: "z", start: 72.5, end: 89.5, thick: 0.55, height: 2.8, openings: [{ center: 81.0, width: 2.2 }] });
  addWallWithOpenings(boxes, { id: "mlc-ct-s", complex: sCE, finish: "coralOuter", perp: 89.5, axis: "x", start: -24.0, end: -13.5, thick: 0.55, height: 2.8 });
  addDropToilet(boxes, sCE, "mlc-toilet", -15.4, 87.6, "n");
  // mlc-well at (-10.8, 81.0) is owned by gediP5AWellDiscovery.ts (operable well + shaft)
  boxes.push({ id: "mlc-conduit-1", complex: sCE, finish: "trim", x: -12.1, z: 78.2, w: 0.55, d: 4.5, botOffset: -0.1, topOffset: 0.52, collide: true });
  boxes.push({ id: "mlc-conduit-2", complex: sCE, finish: "trim", x: -12.1, z: 83.8, w: 0.55, d: 4.2, botOffset: -0.1, topOffset: 0.52, collide: true });
  boxes.push({ id: "mlc-trough", complex: sCE, finish: "padStone", x: -12.7, z: 75.5, w: 0.95, d: 2.4, botOffset: -0.1, topOffset: 0.62, collide: true });

  // 2B. Tomb of the Fluted Pillar (-14, 132, p2 #12 / p6 photo)
  boxes.push({ id: "tfp-plinth", complex: sCE, finish: "padStone", x: -14.0, z: 132.0, w: 5.6, d: 5.6, botOffset: -0.2, topOffset: 0.45, collide: true });
  addWallWithOpenings(boxes, { id: "tfp-facade-w", complex: sCE, finish: "trim", perp: -16.4, axis: "z", start: 129.5, end: 134.5, thick: 0.55, height: 2.6 });
  addWallWithOpenings(boxes, { id: "tfp-facade-n", complex: sCE, finish: "trim", perp: 129.5, axis: "x", start: -16.4, end: -11.6, thick: 0.5, height: 2.2 });
  addWallWithOpenings(boxes, { id: "tfp-facade-s", complex: sCE, finish: "trim", perp: 134.5, axis: "x", start: -16.4, end: -11.6, thick: 0.5, height: 2.2 });
  discs.push({ id: "tfp-porcelain-1", complex: sCE, finish: "porcelainInset", x: -16.7, yOffset: 1.9, z: 132.0, radius: 0.12, rotY: Math.PI / 2 });
  cylinders.push({ id: "tfp-fluted-pillar", complex: sCE, finish: "trim", x: -15.4, z: 132.0, radiusTop: 0.42, radiusBot: 0.48, height: 5.1, yOffset: 0.4, radialSegments: 12, collide: true });

  // 2C. Dated Tomb (46, 65, p2 #1, outside NE inner wall)
  boxes.push({ id: "tdt-plinth", complex: sCE, finish: "padStone", x: 46.0, z: 65.0, w: 7.2, d: 6.0, botOffset: -0.15, topOffset: 0.3, collide: true });
  addWallWithOpenings(boxes, { id: "tdt-n", complex: sCE, finish: "coralDark", perp: 62.2, axis: "x", start: 42.6, end: 49.4, thick: 0.48, height: 2.0 });
  addWallWithOpenings(boxes, { id: "tdt-s", complex: sCE, finish: "coralDark", perp: 67.8, axis: "x", start: 42.6, end: 49.4, thick: 0.48, height: 2.0 });
  addWallWithOpenings(boxes, { id: "tdt-w", complex: sCE, finish: "coralDark", perp: 42.6, axis: "z", start: 62.2, end: 67.8, thick: 0.48, height: 2.3 });
  addWallWithOpenings(boxes, { id: "tdt-e", complex: sCE, finish: "coralDark", perp: 49.4, axis: "z", start: 62.2, end: 67.8, thick: 0.48, height: 2.0, openings: [{ center: 65.0, width: 1.8 }] });
  boxes.push({ id: "tdt-stele", complex: sCE, finish: "trim", x: 43.3, z: 65.0, w: 0.4, d: 1.4, botOffset: 0.25, topOffset: 2.75, collide: true });

  // 2D. Central-area Tier-3 courtyard plot shells (Long Court, Cistern, Panelled Walls, Sunken Court House, Cowries)
  const tier3Central: Array<{ id: string; x: number; z: number; w: number; d: number; doorX: number }> = [
    { id: "shell-long-court", x: -41, z: 128, w: 30, d: 16, doorX: -41 },
    { id: "shell-cistern", x: -72, z: 118, w: 13, d: 12, doorX: -72 },
    { id: "shell-panelled", x: -70, z: 105, w: 15, d: 11, doorX: -70 },
    { id: "shell-sunken-house", x: -64, z: 79, w: 18, d: 12, doorX: -64 },
    { id: "shell-cowries", x: -57, z: 63, w: 20, d: 12, doorX: -57 },
  ];
  for (const sh of tier3Central) {
    const x0 = sh.x - sh.w / 2;
    const x1 = sh.x + sh.w / 2;
    const z0 = sh.z - sh.d / 2;
    const z1 = sh.z + sh.d / 2;
    addWallWithOpenings(boxes, { id: `${sh.id}-n`, complex: sCE, finish: "coralOuterAlt", perp: z0, axis: "x", start: x0, end: x1, thick: 0.45, height: 2.2, openings: [{ center: sh.doorX, width: 2.4 }] });
    addWallWithOpenings(boxes, { id: `${sh.id}-s`, complex: sCE, finish: "coralOuterAlt", perp: z1, axis: "x", start: x0, end: x1, thick: 0.45, height: 2.1, openings: [{ center: sh.doorX, width: 2.4 }] });
    addWallWithOpenings(boxes, { id: `${sh.id}-w`, complex: sCE, finish: "coralOuterAlt", perp: x0, axis: "z", start: z0, end: z1, thick: 0.45, height: 2.0 });
    addWallWithOpenings(boxes, { id: `${sh.id}-e`, complex: sCE, finish: "coralOuterAlt", perp: x1, axis: "z", start: z0, end: z1, thick: 0.45, height: 2.2, openings: [{ center: sh.z, width: 2.2 }] });
  }

  // =========================================================================
  // 3. SOUTH INNER CITY: SMALL MOSQUE (30), MOSQUE OF THE SARCOPHAGI (32), LARGE HOUSE (29)
  //    (Section: structures-p4-south-mosques)
  // =========================================================================
  const sSouth: P4SectionKey = "structures-p4-south-mosques";

  // 3A. Small Mosque (10, 297, 12 × 10 m, p2 #30)
  addWallWithOpenings(boxes, { id: "smq-n", complex: sSouth, finish: "coralInner", perp: 292.2, axis: "x", start: 4.5, end: 15.5, thick: 0.55, height: 3.1, openings: [{ center: 10.0, width: 1.8, lintelBot: 2.4 }], plasterSide: 1 });
  addWallWithOpenings(boxes, { id: "smq-mihrab-b", complex: sSouth, finish: "trim", perp: 290.8, axis: "x", start: 8.8, end: 11.2, thick: 0.45, height: 3.3 });
  addWallWithOpenings(boxes, { id: "smq-mihrab-w", complex: sSouth, finish: "trim", perp: 8.9, axis: "z", start: 290.8, end: 292.2, thick: 0.42, height: 3.2 });
  addWallWithOpenings(boxes, { id: "smq-mihrab-e", complex: sSouth, finish: "trim", perp: 11.1, axis: "z", start: 290.8, end: 292.2, thick: 0.42, height: 3.2 });
  addWallWithOpenings(boxes, { id: "smq-s", complex: sSouth, finish: "coralInner", perp: 301.8, axis: "x", start: 4.5, end: 15.5, thick: 0.55, height: 2.8, openings: [{ center: 10.0, width: 2.0, lintelBot: 2.35 }] });
  addWallWithOpenings(boxes, { id: "smq-w", complex: sSouth, finish: "coralInner", perp: 4.5, axis: "z", start: 292.2, end: 301.8, thick: 0.55, height: 2.9 });
  addWallWithOpenings(boxes, { id: "smq-e", complex: sSouth, finish: "coralInner", perp: 15.5, axis: "z", start: 292.2, end: 301.8, thick: 0.55, height: 2.9 });
  addWell(cylinders, sSouth, "smq-well", 17.5, 297.0, 0.9, 0.85);

  // 3B. Mosque of the Sarcophagi (-100, 271, 14 × 11 m, p2 #32)
  addWallWithOpenings(boxes, { id: "msq-sarc-n", complex: sSouth, finish: "coralInner", perp: 265.8, axis: "x", start: -106.5, end: -93.5, thick: 0.58, height: 3.2, openings: [{ center: -100.0, width: 1.9, lintelBot: 2.45 }] });
  addWallWithOpenings(boxes, { id: "msq-sarc-mihrab-b", complex: sSouth, finish: "trim", perp: 264.2, axis: "x", start: -101.2, end: -98.8, thick: 0.45, height: 3.4 });
  addWallWithOpenings(boxes, { id: "msq-sarc-s", complex: sSouth, finish: "coralInner", perp: 276.2, axis: "x", start: -106.5, end: -93.5, thick: 0.58, height: 2.9 });
  addWallWithOpenings(boxes, { id: "msq-sarc-w", complex: sSouth, finish: "coralInner", perp: -106.5, axis: "z", start: 265.8, end: 276.2, thick: 0.58, height: 3.0 });
  addWallWithOpenings(boxes, { id: "msq-sarc-e", complex: sSouth, finish: "coralInner", perp: -93.5, axis: "z", start: 265.8, end: 276.2, thick: 0.58, height: 3.0, openings: [{ center: 271.0, width: 2.1, lintelBot: 2.4 }] });
  // Documented stone sarcophagi slabs east of the mosque
  boxes.push({ id: "msq-sarc-slab-1", complex: sSouth, finish: "padStone", x: -91.0, z: 269.5, w: 1.1, d: 2.2, botOffset: -0.1, topOffset: 0.55, collide: true });
  boxes.push({ id: "msq-sarc-slab-2", complex: sSouth, finish: "padStone", x: -89.3, z: 270.0, w: 1.1, d: 2.2, botOffset: -0.1, topOffset: 0.5, collide: true });

  // 3C. Large House (3, 267, 16 × 14 m, p2 #29)
  addWallWithOpenings(boxes, { id: "lh-n", complex: sSouth, finish: "coralOuterAlt", perp: 260.2, axis: "x", start: -5.0, end: 11.0, thick: 0.52, height: 2.5, openings: [{ center: 3.0, width: 2.2 }] });
  addWallWithOpenings(boxes, { id: "lh-s", complex: sSouth, finish: "coralOuterAlt", perp: 273.8, axis: "x", start: -5.0, end: 11.0, thick: 0.52, height: 2.4, openings: [{ center: 3.0, width: 2.2 }] });
  addWallWithOpenings(boxes, { id: "lh-w", complex: sSouth, finish: "coralOuterAlt", perp: -5.0, axis: "z", start: 260.2, end: 273.8, thick: 0.52, height: 2.4 });
  addWallWithOpenings(boxes, { id: "lh-e", complex: sSouth, finish: "coralOuterAlt", perp: 11.0, axis: "z", start: 260.2, end: 273.8, thick: 0.52, height: 2.4, openings: [{ center: 267.0, width: 2.0 }] });

  // =========================================================================
  // 4. EAST BAND: MOSQUE BETWEEN WALLS (26), THREE AISLES (27), DHOW (23), DOUBLE COURT (24)
  //    (Section: structures-p4-east-band)
  // =========================================================================
  const sEast: P4SectionKey = "structures-p4-east-band";

  // 4A. Mosque Between the Walls (243, 207, 16 × 12 m, p2 #26)
  // Prayer hall (x: 235.5..244.5, z: 201.5..212.5), north Mihrab, 2 pillars, eastern courtyard (x: 244.5..250.5), well.
  addWallWithOpenings(boxes, { id: "mbw-n", complex: sEast, finish: "coralInner", perp: 201.5, axis: "x", start: 235.5, end: 244.5, thick: 0.58, height: 3.4, openings: [{ center: 240.0, width: 1.9, lintelBot: 2.5 }], plasterSide: 1 });
  addWallWithOpenings(boxes, { id: "mbw-mihrab-b", complex: sEast, finish: "trim", perp: 200.0, axis: "x", start: 238.8, end: 241.2, thick: 0.45, height: 3.6 });
  addWallWithOpenings(boxes, { id: "mbw-mihrab-w", complex: sEast, finish: "trim", perp: 238.9, axis: "z", start: 200.0, end: 201.5, thick: 0.42, height: 3.5 });
  addWallWithOpenings(boxes, { id: "mbw-mihrab-e", complex: sEast, finish: "trim", perp: 241.1, axis: "z", start: 200.0, end: 201.5, thick: 0.42, height: 3.5 });
  addWallWithOpenings(boxes, { id: "mbw-s", complex: sEast, finish: "coralInner", perp: 212.5, axis: "x", start: 235.5, end: 244.5, thick: 0.58, height: 3.0 });
  addWallWithOpenings(boxes, { id: "mbw-w", complex: sEast, finish: "coralInner", perp: 235.5, axis: "z", start: 201.5, end: 212.5, thick: 0.58, height: 3.1 });
  addWallWithOpenings(boxes, { id: "mbw-e", complex: sEast, finish: "coralInner", perp: 244.5, axis: "z", start: 201.5, end: 212.5, thick: 0.58, height: 3.2, openings: [{ center: 207.0, width: 2.1, lintelBot: 2.45 }] });
  boxes.push({ id: "mbw-pillar-n", complex: sEast, finish: "trim", x: 240.0, z: 205.2, w: 0.78, d: 0.78, botOffset: -0.15, topOffset: 3.1, collide: true });
  boxes.push({ id: "mbw-pillar-s", complex: sEast, finish: "trim", x: 240.0, z: 209.2, w: 0.78, d: 0.78, botOffset: -0.15, topOffset: 3.1, collide: true });
  addWallWithOpenings(boxes, { id: "mbw-ct-n", complex: sEast, finish: "coralOuter", perp: 202.0, axis: "x", start: 244.5, end: 250.5, thick: 0.5, height: 2.6, openings: [{ center: 247.5, width: 2.1 }] });
  addWallWithOpenings(boxes, { id: "mbw-ct-e", complex: sEast, finish: "coralOuter", perp: 250.5, axis: "z", start: 202.0, end: 212.0, thick: 0.5, height: 2.5, openings: [{ center: 207.0, width: 2.0 }] });
  addWallWithOpenings(boxes, { id: "mbw-ct-s", complex: sEast, finish: "coralOuter", perp: 212.0, axis: "x", start: 244.5, end: 250.5, thick: 0.5, height: 2.5 });
  addWell(cylinders, sEast, "mbw-well", 252.8, 204.5, 0.9, 0.85);

  // 4B. Mosque of the Three Aisles (136, 224, 16 × 13 m, p2 #27, inside inner wall north of East Gate)
  addWallWithOpenings(boxes, { id: "mta-n", complex: sEast, finish: "coralInner", perp: 217.5, axis: "x", start: 128.5, end: 141.5, thick: 0.58, height: 3.5, openings: [{ center: 135.0, width: 1.9, lintelBot: 2.5 }], plasterSide: 1 });
  addWallWithOpenings(boxes, { id: "mta-mihrab-b", complex: sEast, finish: "trim", perp: 216.0, axis: "x", start: 133.8, end: 136.2, thick: 0.45, height: 3.7 });
  addWallWithOpenings(boxes, { id: "mta-s", complex: sEast, finish: "coralInner", perp: 230.5, axis: "x", start: 128.5, end: 141.5, thick: 0.58, height: 3.1 });
  addWallWithOpenings(boxes, { id: "mta-w", complex: sEast, finish: "coralInner", perp: 128.5, axis: "z", start: 217.5, end: 230.5, thick: 0.58, height: 3.1 });
  addWallWithOpenings(boxes, { id: "mta-e", complex: sEast, finish: "coralInner", perp: 141.5, axis: "z", start: 217.5, end: 230.5, thick: 0.58, height: 3.2, openings: [{ center: 224.0, width: 2.1, lintelBot: 2.45 }] });
  for (const px of [132.5, 137.5]) {
    for (const pz of [221.5, 226.5]) {
      boxes.push({ id: `mta-pillar-${px}-${pz}`, complex: sEast, finish: "trim", x: px, z: pz, w: 0.75, d: 0.75, botOffset: -0.15, topOffset: 3.2, collide: true });
    }
  }
  addWell(cylinders, sEast, "mta-well", 144.2, 220.5, 0.95, 0.85);

  // 4C. House of the Dhow (106, 164, p2 #23), House of the Double Court (116, 184, p2 #24), & Between-Walls plots
  const eastBandPlots: Array<{ id: string; x: number; z: number; w: number; d: number }> = [
    { id: "house-dhow", x: 106, z: 164, w: 18, d: 13 },
    { id: "house-double-court", x: 116, z: 184, w: 20, d: 14 },
    { id: "bw-plot-1", x: 212, z: 184, w: 16, d: 12 },
    { id: "bw-plot-2", x: 216, z: 218, w: 18, d: 12 },
    { id: "bw-plot-3", x: 184, z: 174, w: 14, d: 11 },
  ];
  for (const pl of eastBandPlots) {
    const x0 = pl.x - pl.w / 2;
    const x1 = pl.x + pl.w / 2;
    const z0 = pl.z - pl.d / 2;
    const z1 = pl.z + pl.d / 2;
    addWallWithOpenings(boxes, { id: `${pl.id}-n`, complex: sEast, finish: "coralOuterAlt", perp: z0, axis: "x", start: x0, end: x1, thick: 0.48, height: 2.3, openings: [{ center: pl.x, width: 2.2 }] });
    addWallWithOpenings(boxes, { id: `${pl.id}-s`, complex: sEast, finish: "coralOuterAlt", perp: z1, axis: "x", start: x0, end: x1, thick: 0.48, height: 2.1, openings: [{ center: pl.x, width: 2.2 }] });
    addWallWithOpenings(boxes, { id: `${pl.id}-w`, complex: sEast, finish: "coralOuterAlt", perp: x0, axis: "z", start: z0, end: z1, thick: 0.48, height: 2.2, openings: [{ center: pl.z, width: 2.0 }] });
    addWallWithOpenings(boxes, { id: `${pl.id}-e`, complex: sEast, finish: "coralOuterAlt", perp: x1, axis: "z", start: z0, end: z1, thick: 0.48, height: 2.0 });
  }
  addWell(cylinders, sEast, "bw-lane-well", 201.0, 200.0, 0.85, 0.8);

  return { boxes, cylinders, discs };
}

const P4_SPECS = buildP4Specs();
export const P4_BOXES: readonly ArchBoxSpec[] = P4_SPECS.boxes;
export const P4_CYLINDERS: readonly ArchCylinderSpec[] = P4_SPECS.cylinders;
export const P4_DISCS: readonly ArchDiscSpec[] = P4_SPECS.discs;

export function buildP4Colliders(
  groundHeightFn: (x: number, z: number) => number,
): CentralCollider[] {
  return buildCollidersFromSpecs(P4_BOXES, P4_CYLINDERS, groundHeightFn);
}

export function buildP4SectionGeometries(
  sectionKey: P4SectionKey,
  groundHeightFn: (x: number, z: number) => number,
): Partial<Record<ArchFinish, THREE.BufferGeometry>> {
  return buildGeometriesFromSpecs(
    P4_BOXES.filter((b) => b.complex === sectionKey),
    P4_CYLINDERS.filter((c) => c.complex === sectionKey),
    P4_DISCS.filter((d) => d.complex === sectionKey),
    groundHeightFn,
  );
}
