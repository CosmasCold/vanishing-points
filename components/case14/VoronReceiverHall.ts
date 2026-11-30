import type { B } from "./VoronBatched";
import type { Buckets } from "./VoronBuildings";
import { VORON_RECEIVER_RACK_X, VORON_RECEIVER_RACK_Z } from "./voronLayout";

const put = (into: B[], x: number, y: number, z: number, w: number, h: number, d: number, rz = 0) =>
  into.push([x, y, z, w, h, d, 0, 0, rz]);

function web(into: B[], ax: number, ay: number, bx: number, by: number, z: number, width: number) {
  const dx = bx - ax, dy = by - ay;
  put(into, (ax + bx) / 2, (ay + by) / 2, z, Math.hypot(dx, dy), width, width,
    Math.atan2(dy, dx));
}

/** Dedicated geometry for R-1. Clear cross aisles link the west door, south vestibule, and log. */
export function buildReceiverHall(b: Buckets) {
  const floor = .15;
  const columnZ = [-98, -90, -82, -66, -58];
  for (const z of columnZ) for (const x of [-13.45, 7.45]) {
    put(b.concrete, x, .34, z, 1.1, .68, 1.1);
    put(b.concrete, x, 5.2, z, .62, 9.7, .62);
    put(b.steel, x, 10.15, z, .82, .14, .82);
  }
  // The repeating roof truss has an actual lower tie, upper chord and triangulated web.
  for (const z of columnZ) {
    put(b.steel, -3, 10.1, z, 20.9, .22, .22);
    put(b.steel, -3, 11.42, z, 20.9, .22, .22);
    for (let i = 0; i < 9; i++) {
      const x0 = -13.4 + i * 2.32, x1 = x0 + 2.32;
      web(b.steel, x0, 10.12, x1, 11.42, z, .14);
      web(b.steel, x0, 11.42, x1, 10.12, z, .14);
      put(b.steel, x0, 10.76, z, .13, 1.28, .13);
    }
    for (const x of [-10.8, -5.4, 0, 5.4]) {
      put(b.steel, x, 11.82, z, .12, .64, .12);
      put(b.steel, x, 12.12, z, .68, .08, .16);
    }
  }
  for (const x of [-13.45, 7.45]) {
    put(b.steel, x, 9.9, -78, .18, .18, 40);
    put(b.steel, x, 11.36, -78, .18, .18, 40);
  }

  // A sunken service trench is represented by separate removable steel gratings and edge angles.
  for (const x of [-11.7, -6.5, -1.3, 3.55]) {
    put(b.concreteDark, x, floor + .035, -81.1, .86, .06, 24.3);
    for (const edge of [-.45, .45])
      put(b.steel, x + edge, floor + .1, -81.1, .045, .1, 24.3);
    for (let z = -92.9; z < -69.2; z += .55)
      put(b.steel, x, floor + .09, z, .78, .035, .065);
  }
  for (const z of [-92.8, -69.3])
    put(b.steel, -4, floor + .11, z, 16.5, .06, .07);

  // Nineteen individual receiver cabinets in four banks, with service space on every side.
  for (let bank = 0; bank < 4; bank++) {
    const x = VORON_RECEIVER_RACK_X[bank];
    const count = bank === 0 ? 4 : 5;
    for (let i = 0; i < count; i++) {
      const z = VORON_RECEIVER_RACK_Z[i];
      put(b.concrete, x, floor + .12, z, 1.4, .22, 1.18);
      put(b.steel, x, floor + 1.32, z, 1.38, 2.18, 1.16);
      put(b.machine, x, floor + 1.35, z + .595, 1.23, 1.98, .055);
      put(b.steel, x, floor + 2.48, z, 1.46, .10, 1.25);
      for (const edge of [-.58, .58]) {
        put(b.steel, x + edge, floor + 1.36, z + .635, .055, 1.94, .035);
        for (let vent = 0; vent < 8; vent++)
          put(b.concreteDark, x + edge * .64, floor + .51 + vent * .095,
            z + .63, .4, .018, .02);
      }
      put(b.concreteDark, x, floor + 1.93, z + .64, 1.06, .018, .025);
      put(b.concreteDark, x, floor + 1.43, z + .64, 1.06, .018, .025);
      for (let gauge = 0; gauge < 3; gauge++) {
        const gx = x - .35 + gauge * .35;
        put(b.white, gx, floor + 2.17, z + .654, .24, .19, .025);
        put(b.concreteDark, gx, floor + 2.17, z + .671, .13, .025, .013);
        put(b.steel, gx, floor + 1.65, z + .666, .15, .15, .035);
        put(b.emissive, gx, floor + 1.28, z + .663, .09, .07, .025);
      }
      for (let knob = 0; knob < 4; knob++)
        put(b.steel, x - .39 + knob * .26, floor + .91, z + .675, .11, .11, .055);
      put(b.white, x, floor + .42, z + .668, .88, .11, .025);
      put(b.steel, x, floor + 1.83, z - .62, .78, .055, .065);
      // Cable from each cabinet rises into an overhead ladder tray.
      put(b.steel, x, floor + 3.65, z - .56, .12, 2.3, .13);
      put(b.steel, x, floor + 4.83, z, .12, .12, 1.2);
    }
    put(b.steel, x - .49, floor + 4.85, -81.1, .09, .18, 25.0);
    put(b.steel, x + .49, floor + 4.85, -81.1, .09, .18, 25.0);
    for (let z = -93.4; z <= -68.6; z += .55)
      put(b.steel, x, floor + 4.85, z, 1.05, .045, .07);
    for (const z of [-92, -84, -76, -69]) {
      put(b.steel, x, floor + 6.05, z, .12, 2.35, .12);
      put(b.steel, x, floor + 7.23, z, .55, .08, .55);
    }
  }

  // North-wall cable entry, patch field and cooling supply.
  put(b.concreteDark, -4, 3.3, -99.58, 15.4, 4.3, .23);
  for (let x = -11; x < 3.5; x += .84) {
    put(b.machine, x, 3.35, -99.39, .65, 3.55, .08);
    for (const y of [2.1, 2.6, 3.1, 3.6, 4.1, 4.6])
      put(b.white, x, y, -99.33, .36, .08, .045);
  }
  for (const y of [6.7, 7.25]) {
    put(b.steel, -4, y, -98.9, 17.8, .18, .2);
    for (const x of [-11, -5.5, 0, 5])
      put(b.steel, x, y - .3, -98.9, .08, .62, .08);
  }
  for (let x = -11; x <= 4; x += 3)
    put(b.machine, x, 1.0, -98.25, 1.35, 1.5, .8);
  // Rectangular ventilation trunk and its hangers follow the long east wall.
  put(b.steel, 6.8, 8.2, -78, 1.05, .92, 40.0);
  for (const z of [-92, -86, -80, -74, -68, -62]) {
    put(b.steel, 6.8, 9.65, z, .08, 2.0, .08);
    put(b.steel, 4.1, 8.2, z, 5.4, .55, .76);
    put(b.steel, 2.1, 7.8, z, .34, .25, .54);
  }

  // Work benches face the equipment, away from the main door and cross aisles.
  for (const x of [-9, -1.5, 3.4]) {
    put(b.timber, x, .95, -64.5, 3.05, .13, 1.08);
    for (const dx of [-1.36, 1.36]) for (const dz of [-.42, .42])
      put(b.steel, x + dx, .52, -64.5 + dz, .07, .76, .07);
    put(b.machine, x - .75, 1.22, -64.7, .75, .48, .57);
    put(b.paper, x + .5, 1.02, -64.4, .9, .02, .48);
  }
  // The upper analysis gallery overlooks the hall through an open steel balustrade.
  for (const y of [6.62, 7.17]) put(b.steel, -3, y, -60.05, 21.2, .07, .07);
  for (let x = -13.6; x <= 7.6; x += 1.35)
    put(b.steel, x, 6.63, -60.05, .07, 1.17, .07);
  put(b.steel, -3, 5.8, -60.2, 21.5, .24, .18);
  for (const x of [-12, -6, 0, 6])
    web(b.steel, x, 4.1, x + .75, 6.08, -58.3, .17);

  for (const z of [-91, -82, -73, -64]) {
    put(b.white, -4, 9.25, z, 2.2, .12, .28);
    put(b.emissive, -4, 9.13, z, 1.82, .035, .18);
    for (const x of [-4.8, -3.2]) put(b.steel, x, 10.0, z, .045, 1.45, .045);
  }
}

/** Exterior masses belong to the same load-bearing rhythm as the hall frame. */
export function buildReceiverExterior(b: Buckets) {
  for (const z of [-94, -87, -80, -73, -66, -59]) {
    put(b.exterior, 8.31, 5.7, z, .5, 10.9, .72);
    put(b.concreteDark, 8.38, .38, z, .85, .76, 1.05);
    put(b.steel, 8.37, 10.72, z, .2, .1, .54);
  }
  for (const y of [4.1, 10.65])
    put(b.concreteDark, 8.33, y, -74, .16, .16, 49.5);
  for (const x of [-52, -31, -12, 8]) {
    put(b.steel, x, 6.2, -48.36, .11, 11.1, .11);
    put(b.steel, x, .52, -48.36, .4, .14, .4);
  }
  // A capped roof parapet, segmented membrane seams, and a drain at the low corner.
  for (const z of [-100, -48]) {
    put(b.steel, -22, 13.46, z, 61.2, .09, .62);
  }
  for (const x of [-52, 8]) {
    put(b.steel, x, 13.46, -74, .62, .09, 53.1);
  }
  for (let z = -96; z < -49; z += 4.6)
    put(b.steel, -22, 13.04, z, 57, .025, .04);
  put(b.steel, 7.7, 6.1, -49.2, .13, 12.2, .13);
  put(b.steel, 7.7, .34, -49.2, .65, .18, .65);
}
