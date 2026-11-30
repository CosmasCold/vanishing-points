import type { B } from "./VoronBatched";
import type { Buckets } from "./VoronBuildings";
import { VORON_SIGNAL_CONSOLE_X, VORON_SIGNAL_CONSOLE_Z } from "./voronLayout";

const put = (bucket: B[], x: number, y: number, z: number, w: number, h: number, d: number) =>
  bucket.push([x, y, z, w, h, d, 0, 0, 0]);

/** S-1 has a lower service wing and an open processing volume, with clear
 * approaches from the south vestibule, maintenance door, and cable-head door. */
export function buildSignalHall(b: Buckets) {
  const floor = .15;

  // A restrained precast facade: load-bearing piers, a lintel band and a
  // shallow maintenance canopy. Nothing projects toward the fence at Z=-120.
  for (const x of [-46.6, -41.1, -35.7, -24.9, -19.4]) {
    put(b.exterior, x, 4.5, -103.64, .5, 8.7, .42);
    put(b.concreteDark, x, .43, -103.68, .82, .55, .6);
  }
  put(b.concreteDark, -33, 5.05, -103.63, 22, .19, .27);
  put(b.concrete, -32, 2.75, -103.25, 4.5, .24, 1.35);
  for (const x of [-34.1, -29.9])
    put(b.steel, x, 2.3, -102.7, .11, .9, .11);
  for (const x of [-47, -43, -39, -35, -31, -27, -23]) {
    put(b.steel, x, 6.1, -103.64, 1.35, .45, .08);
    for (const dx of [-.45, 0, .45])
      put(b.concreteDark, x + dx, 6.1, -103.58, .045, .32, .02);
  }

  // Four concrete pedestals tie the eight-metre hall frame into the roof beams.
  for (const x of [-43.4, -22.6]) for (const z of [-114.6, -105.4]) {
    put(b.concreteDark, x, floor + .22, z, .9, .44, .9);
    put(b.concrete, x, 4.2, z, .46, 7.8, .46);
    put(b.steel, x, 8.15, z, .75, .12, .75);
  }
  for (const x of [-42, -36, -30, -24]) {
    put(b.steel, x, 7.9, -110, .18, .25, 10.2);
    for (const z of [-114.5, -110, -105.5])
      put(b.steel, x, 8.1, z, .62, .14, .62);
  }

  // Eight compact filter consoles, arranged as two maintainable banks. Their
  // shared coordinates also define physical player collisions in voronLayout.
  for (const z of VORON_SIGNAL_CONSOLE_Z) for (const x of VORON_SIGNAL_CONSOLE_X) {
    put(b.concreteDark, x, floor + .1, z, 2.3, .2, 1.24);
    put(b.machine, x, floor + .9, z, 2.1, 1.4, 1.06);
    put(b.steel, x, floor + 1.65, z, 2.2, .1, 1.15);
    put(b.machine, x, floor + 1.1, z + .56, 1.95, .95, .05);
    for (const dx of [-.62, 0, .62]) {
      put(b.white, x + dx, floor + 1.35, z + .6, .38, .23, .02);
      put(b.concreteDark, x + dx, floor + 1.35, z + .615, .24, .025, .02);
      put(b.emissive, x + dx, floor + .93, z + .61, .12, .07, .025);
      put(b.steel, x + dx, floor + .69, z + .61, .11, .11, .04);
    }
    put(b.paper, x, floor + .42, z + .61, 1.72, .12, .025);
    put(b.steel, x, floor + 2.7, z - .42, .11, 2.0, .11);
    put(b.steel, x, floor + 3.73, z, .11, .11, .92);
    for (const dz of [-.48, .48])
      put(b.steel, x, floor + .11, z + dz, 2.18, .055, .045);
  }

  // Paired overhead ladders converge on the cable head through the west wall.
  for (const z of VORON_SIGNAL_CONSOLE_Z) {
    for (const dz of [-.48, .48])
      put(b.steel, -34.7, 4.05, z + dz, 20.4, .11, .08);
    for (let x = -44; x <= -24; x += .55)
      put(b.steel, x, 4.05, z, .065, .045, 1.05);
  }
  put(b.steel, -43.7, 4.05, -110, .1, .12, 7.2);
  for (const z of [-112, -108])
    put(b.steel, -43.7, 2.95, z, .1, 2.2, .12);

  // North-wall patch and recorder field stays clear of the door and aisles.
  put(b.machine, -33, 2.15, -115.64, 17.8, 3.35, .23);
  for (let x = -40.5; x <= -25.5; x += 2.5) {
    put(b.white, x, 2.93, -115.48, 1.42, .48, .04);
    put(b.concreteDark, x, 2.82, -115.44, 1.12, .035, .02);
    for (const dx of [-.48, 0, .48])
      put(b.emissive, x + dx, 1.55, -115.46, .11, .07, .025);
  }
  for (const x of [-40, -34, -28]) {
    put(b.timber, x, .96, -114.1, 2.7, .12, .75);
    for (const dx of [-1.17, 1.17])
      put(b.steel, x + dx, .57, -114.1, .07, .75, .07);
    put(b.paper, x, 1.04, -114, 1.9, .025, .42);
  }

  // Cable-head chamber: grounded feeder cabinets on the outer wall and a test
  // bench along the south face leave a clear diagonal route between both doors.
  for (const z of [-113.5, -110, -106.5]) {
    put(b.concrete, -51.5, floor + .15, z, .7, .3, 1.35);
    put(b.machine, -51.45, floor + 1.8, z, .58, 3.0, 1.15);
    for (const y of [1.15, 1.85, 2.55]) {
      put(b.steel, -51.12, y, z, .08, .1, .82);
      put(b.emissive, -51.06, y, z + .28, .025, .08, .08);
    }
    put(b.steel, -50.7, 4.0, z, 1.45, .1, .1);
  }
  put(b.timber, -47.5, .94, -104.9, 4.8, .12, .75);
  for (const x of [-49.6, -45.4])
    put(b.steel, x, .55, -104.9, .08, .7, .08);
  put(b.machine, -48.8, 1.25, -104.85, 1.2, .55, .55);

  // Signal supervision is a small side booth, reached from the service spine.
  put(b.machine, -14.65, 1.1, -113, .48, 1.25, 3.6);
  for (const z of [-114.2, -113, -111.8]) {
    put(b.white, -14.36, 1.45, z, .04, .28, .58);
    put(b.emissive, -14.33, .91, z, .03, .08, .1);
  }

  // Suspended task lamps and floor markings distinguish S-1 from R-1's rack hall.
  for (const x of [-40, -34, -28]) {
    put(b.steel, x, 7.25, -110, .07, 1.5, .07);
    put(b.white, x, 6.55, -110, 2.45, .13, .32);
    put(b.emissive, x, 6.46, -110, 2.15, .035, .18);
  }
  for (const z of [-113.7, -106.3])
    put(b.white, -33, floor + .02, z, 19.4, .025, .045);
  put(b.white, -32, floor + .02, -105, .045, .025, 1.45);
}
