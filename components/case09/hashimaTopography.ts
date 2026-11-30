import elevation from "./hashimaElevation.json";
import { SURVEY_BUILDINGS, BEACON, SHRINE, inBuilding } from "./hashimaSurvey";

// Existing gameplay deck is y=4; independent reconstruction puts Block 30 ground
// at ~6.3m. This registration offset is an estimate, NOT a new vertical survey.
export const ELEVATION_OFFSET = -2.3;
const clamp = (n: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

// Deterministic smooth 2D geological noise for natural Paleogene sandstone spurs,
// erosion gullies, and discontinuous shoulder ledges (never periodic horizontal tiers).
function h2(ix: number, iz: number) {
  let n = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function vNoise(x: number, z: number) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = h2(ix, iz);
  const b = h2(ix + 1, iz);
  const c = h2(ix, iz + 1);
  const d = h2(ix + 1, iz + 1);
  return (a * (1 - ux) + b * ux) * (1 - uz) + (c * (1 - ux) + d * ux) * uz;
}
function fbm(x: number, z: number) {
  return (
    vNoise(x, z) * 0.54 +
    vNoise(x * 2.07 + 7.3, z * 2.07 - 4.1) * 0.30 +
    vNoise(x * 4.31 - 11.2, z * 4.31 + 8.7) * 0.16
  );
}
function ridged(x: number, z: number) {
  const n = 1 - Math.abs(vNoise(x, z) * 2 - 1);
  return n * n;
}

export function gsiHeight(x: number, z: number) {
  const fx = Math.max(
    0,
    Math.min(elevation.rows[0].length - 1, (x - elevation.x0) / elevation.step),
  );
  const fz = Math.max(
    0,
    Math.min(elevation.rows.length - 1, (z - elevation.z0) / elevation.step),
  );
  const ix = Math.floor(fx),
    iz = Math.floor(fz);
  const nx = Math.min(ix + 1, elevation.rows[0].length - 1),
    nz = Math.min(iz + 1, elevation.rows.length - 1);
  const a =
    elevation.rows[iz][ix] * (1 - (fx - ix)) +
    elevation.rows[iz][nx] * (fx - ix);
  const b =
    elevation.rows[nz][ix] * (1 - (fx - ix)) +
    elevation.rows[nz][nx] * (fx - ix);
  return a * (1 - (fz - iz)) + b * (fz - iz) + ELEVATION_OFFSET;
}

// Piecewise linear interpolation helper for verified longitudinal profiles.
function interpTable(
  z: number,
  pts: readonly (readonly [number, number])[],
): number {
  if (z <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (z <= pts[i][0]) {
      const a = pts[i - 1];
      const b = pts[i];
      const t = (z - a[0]) / (b[0] - a[0]);
      // Smooth cubic hermite-like ease between survey stations avoids hard polygonal kinks
      const s = t * t * (3 - 2 * t);
      return a[1] + (b[1] - a[1]) * s;
    }
  }
  return pts[pts.length - 1][1];
}

// OSM natural=cliff top edge polyline (kept exported for reference/compat).
export const CLIFF_EDGE: readonly (readonly [number, number])[] = [
  [-104.65, 5.75],
  [-80, 14.2],
  [-47.04, 25.14],
  [-13.68, 30.54],
  [18.84, 25.72],
  [37.47, 25.32],
  [59.76, 28.65],
  [70.27, 30.79],
  [84.9, 28.43],
  [100.58, 23.46],
  [104.92, 20.62],
];
export function cliffEdgeX(z: number) {
  for (let i = 1; i < CLIFF_EDGE.length; i++)
    if (z <= CLIFF_EDGE[i][0]) {
      const a = CLIFF_EDGE[i - 1],
        b = CLIFF_EDGE[i];
      return a[1] + (b[1] - a[1]) * clamp((z - a[0]) / (b[0] - a[0]));
    }
  return CLIFF_EDGE[CLIFF_EDGE.length - 1][1];
}

export const cliffRun = (z: number) => 5.5 + 1.2 * Math.sin(z * 0.071);

// Longitudinal bedrock spine crest X coordinate (from 2D GSI DEM5B + aerial photos):
// Narrow craggy shrine knoll at north (x≈-3), central spine under B2/B3 (x≈5..9),
// central-south saddle (x≈4..6), and iconic southern reservoir/beacon peak (x≈4..10).
const CREST_X: readonly (readonly [number, number])[] = [
  [-114, -4.0],
  [-84, -2.5],
  [-52, 3.0],
  [-18, 7.5],
  [12, 6.0],
  [32, 4.5],
  [52, 6.5],
  [74, 8.5],
  [88, 5.5],
  [102, 4.0],
  [112, 2.0],
];

// Longitudinal geological bedrock crest ceiling (GSI DEM5B cross-checked against
// verified building foundations & 2012/2017 east sea-level profiles so DEM roof
// smear east of Building 3 never bulges above Building 3's base).
const SPINE_CAP: readonly (readonly [number, number])[] = [
  [-114, 5.0],
  [-102, 16.5],
  [-84, 29.0], // Northern Shrine knoll
  [-64, 26.2],
  [-46, 25.6], // Building 2 (base 25.1)
  [-18, 27.6], // Building 3 (base 27.6)
  [14, 24.4],  // Natural central-south saddle dip (visible in east elevation photos)
  [31, 27.9],  // Upper landing of mapped eastern stairs
  [48, 25.8],  // Saddle notch below southern peak
  [68, 36.2],  // Southern peak under Water Reservoir (base 35.8)
  [84, 35.2],  // Beacon summit shoulder (base 34.2)
  [97, 23.5],  // Steep southern craggy taper
  [106, 12.2],
  [112, 4.2],
];

// Eastern natural rock toe X (where exposed rock / talus meets the y=4 industrial apron).
// Follows real 2D GSI DEM5B toe + keeps [26, 49] (EAST_FLIGHTS foot) and coal thickener clear.
const EAST_TOE: readonly (readonly [number, number])[] = [
  [-114, 8.0],
  [-96, 16.5],
  [-80, 22.5],
  [-60, 28.5],
  [-36, 33.5],
  [-10, 34.5],
  [16, 32.0],
  [36, 29.5],
  [49, 26.2], // Tight notch right beside EAST_FLIGHTS foot [25.65, 48.06]
  [64, 35.5], // Southern peak eastern buttress spur
  [80, 35.0],
  [96, 28.5],
  [106, 21.0],
  [112, 12.0],
];

// Western natural rock toe X (keeps western residential canyon at y=4 and frees B16–B20, B14, B13, B12, B25).
const WEST_TOE: readonly (readonly [number, number])[] = [
  [-114, -18.0],
  [-92, -21.0],
  [-70, -21.5],
  [-45, -22.0],
  [-20, -23.5],
  [5, -24.5],
  [28, -28.0],
  [55, -29.5],
  [78, -28.5],
  [92, -22.0], // Recedes sharply behind Building 25 (x=[-25.7,-5], z=[88.8,109.3], base=10.8)!
  [104, -14.0],
  [112, -8.0],
];

// Ridge buildings that sit directly on / against the central rocky core.
const RIDGE_BUILDING_IDS = new Set([
  "1",
  "2",
  "3",
  "8",
  "12",
  "13",
  "14",
  "25",
  "water-reservoir",
]);
const ridgePads = SURVEY_BUILDINGS.filter((b) => RIDGE_BUILDING_IDS.has(b.id));
// Flat ground-level buildings adjacent to the rock edge that must never be buried by rock toe.
const LOW_BORDER_IDS = new Set(["16", "17", "18", "19", "20", "30", "31"]);
const lowBorderPads = SURVEY_BUILDINGS.filter((b) => LOW_BORDER_IDS.has(b.id));

function distToFootprint(x: number, z: number, b: (typeof SURVEY_BUILDINGS)[number]) {
  if (inBuilding(x, z, b)) return 0;
  let minD = Infinity;
  const ring = b.footprint;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const c = ring[(i + 1) % ring.length];
    const dx = c[0] - a[0];
    const dz = c[1] - a[1];
    const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1));
    const d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
    if (d < minD) minD = d;
  }
  return minD;
}

/** Natural 2D GSI-calibrated rock elevation of Hashima's central rocky core.
 * Uses true 2D GSI DEM5B cross-sections (never extruding centerline height flat
 * across the island), corrected for DEM building-roof smear east of Building 3,
 * with organic Paleogene sandstone spurs, erosion gullies, and smooth local
 * foundation pads so Buildings 25, 14, 13, 12, 2, 3, Shrine & Reservoir stand
 * at their true dominant relative heights. */
export function rockHeight(x: number, z: number) {
  if (z < -115 || z > 112.5 || x < -36 || x > 39) return 4;

  const crestX = interpTable(z, CREST_X);
  const spineCap = interpTable(z, SPINE_CAP);
  const eastToe = interpTable(z, EAST_TOE);
  const westToe = interpTable(z, WEST_TOE);

  if (x >= eastToe + 1.8 || x <= westToe - 1.5) return 4;

  // Longitudinal north & south natural nose taper
  const northTaper = smoothstep(-115, -104, z);
  const southTaper = smoothstep(112.2, 99.5, z);
  const endMask = Math.min(northTaper, southTaper);
  if (endMask <= 0.001) return 4;

  // True 2D GSI height at (x, z), capped smoothly by the geological spine ceiling
  // so 5m photogrammetry building-roof smear doesn't create false 34m walls east of B3.
  const rawGsi = Math.max(4, gsiHeight(x, z));
  const cappedGsi = Math.min(rawGsi, spineCap + 1.1);

  // Asymmetric cross-sectional natural sea-stack slope profile
  let slopeBase: number;
  if (x >= crestX) {
    // Eastern flank: natural ~40–55° irregular rocky hillside (steeper crags on south peak
    // & north shrine knoll, slightly broader shrub-clad slope below B2/B3 and along EAST_FLIGHTS)
    const span = Math.max(6, eastToe - crestX);
    // Subtle organic coastline/toe meandering (±2.2m) so toe is never a straight ruler line
    const toeJitter = (fbm(z * 0.065 + 3.1, x * 0.04) - 0.5) * 4.2;
    const u = clamp((eastToe + toeJitter - x) / span);
    // Slightly fuller upper shoulder on the craggy south peak (z > 50), natural convex-concave
    // erosional hillside elsewhere — NO regular horizontal steps!
    const peakness = smoothstep(42, 70, z) * smoothstep(106, 86, z);
    const gamma = 0.92 - peakness * 0.24; // ~0.92 gentle hillside -> ~0.68 craggy south peak
    const profile = Math.pow(u, gamma);
    const analytical = 4 + (spineCap - 4) * profile;
    // Blend analytical natural profile with true 2D GSI cross-section (keeps real DEM humps/dips!)
    const gsiWeight = 0.42 * smoothstep(0.05, 0.45, u);
    slopeBase = analytical * (1 - gsiWeight) + Math.min(cappedGsi, analytical + 2.8) * gsiWeight;
  } else {
    // Western flank: faithfully tracks the true 2D GSI drop-off down to B14, B13, B12, B25
    // and the y=4 western residential alley!
    const span = Math.max(6, crestX - westToe);
    const toeJitter = (fbm(z * 0.07 - 5.4, x * 0.05) - 0.5) * 3.0;
    const u = clamp((x - (westToe + toeJitter)) / span);
    const analytical = 4 + (spineCap - 4) * Math.pow(u, 0.88);
    // Strong 2D GSI adherence on the western flank so B14/B13/B12/B25 slopes match real DEM!
    const gsiWeight = 0.65 * smoothstep(0.05, 0.35, u);
    slopeBase = analytical * (1 - gsiWeight) + cappedGsi * gsiWeight;
  }

  let h = 4 + (slopeBase - 4) * endMask;

  // Multi-scale natural geological cragginess: eroded sandstone buttress ribs,
  // shallow drainage gullies, and discontinuous rocky shoulders (tilted ~18° strike,
  // zero regular horizontal tiers!).
  const rockMask = smoothstep(5.0, 11.5, h);
  if (rockMask > 0.001) {
    // Coordinates rotated along the Takashima/Hashima structural strike (~20°)
    const sx = x * 0.94 + z * 0.34;
    const sz = -x * 0.34 + z * 0.94;
    // Broad buttress ribs & gullies (~14m wavelength)
    const broadRibs = (fbm(sx * 0.085, sz * 0.065) - 0.5) * 3.4;
    // Sharp angular sandstone crag spurs (~6m wavelength, stronger on south peak!)
    const southCrag = 0.65 + 0.65 * smoothstep(40, 75, z);
    const cragSpurs = (ridged(sx * 0.17 + 4.2, sz * 0.14 - 2.1) - 0.42) * 2.1 * southCrag;
    // Fine discontinuous rock shelf micro-undulations (~3m wavelength)
    const fineBreak = (fbm(sx * 0.36 - 8.1, sz * 0.32 + 5.3) - 0.5) * 1.1;
    // Attenuate geological displacement near the summit ridge crest so peak stays crisp
    const crestFade = 1 - 0.35 * smoothstep(26, 36, h);
    h += (broadRibs + cragSpurs + fineBreak) * rockMask * crestFade;
  }

  // Smoothly respect ground-level border buildings (B30, B31, B16–B20) so rock toe
  // never buries their walls or cuts through courtyards.
  for (const b of lowBorderPads) {
    if (
      x < b.x - b.width / 2 - 4 ||
      x > b.x + b.width / 2 + 4 ||
      z < b.z - b.depth / 2 - 4 ||
      z > b.z + b.depth / 2 + 4
    )
      continue;
    const d = distToFootprint(x, z, b);
    if (d < 3.6) {
      const w = smoothstep(0.4, 3.6, d);
      h = 4 + (h - 4) * w;
    }
  }

  // Smooth local foundation grading around ridge buildings (B25, B14, B13, B12, B8, B2, B3, Shrine, Reservoir):
  // - Inside the footprint: sits at b.base (or slightly below on downslope side so foundation plinth grounds cleanly).
  // - Within 0.8..5.5m outside: smoothly lowers any overhanging rock that would bury the building's
  //   ground-floor windows (especially B25 at base=10.8 and B14/B13/B12 on the stepped hillside!).
  for (const b of ridgePads) {
    const padRadius = b.id === "25" ? 8.5 : b.id === "14" || b.id === "13" || b.id === "12" ? 5.5 : 4.2;
    if (
      x < b.x - b.width / 2 - padRadius ||
      x > b.x + b.width / 2 + padRadius ||
      z < b.z - b.depth / 2 - padRadius ||
      z > b.z + b.depth / 2 + padRadius
    )
      continue;
    const d = distToFootprint(x, z, b);
    if (d === 0) {
      return b.base;
    }
    if (d < padRadius) {
      const blend = 1 - smoothstep(0.6, padRadius, d);
      // For Building 25 (sitting proudly on the lower SW slope) & B14/B13/B12:
      // pull surrounding rock smoothly down toward b.base so lower floors aren't swallowed!
      if (b.id === "25" || b.id === "14" || b.id === "13" || b.id === "12") {
        const target = Math.min(h, b.base + 0.35 + (d / padRadius) * 4.5);
        h = h * (1 - blend) + target * blend;
      } else {
        // Upper crest buildings (B2, B3, B8, Shrine, Water Reservoir): blend gently to foundation pad
        h = h * (1 - blend * 0.85) + b.base * (blend * 0.85);
      }
    }
  }

  // Smooth summit pads for verified landmarks & stair landings (no box cutouts!)
  const dBeacon = Math.hypot(x - BEACON.x, z - BEACON.z);
  if (dBeacon < 5.5) {
    const w = 1 - smoothstep(1.6, 5.5, dBeacon);
    h = h * (1 - w) + BEACON.base * w;
  }
  const dShrine = Math.hypot(x - SHRINE.x, z - SHRINE.z);
  if (dShrine < 7.5) {
    const w = 1 - smoothstep(2.5, 7.5, dShrine);
    h = h * (1 - w) + SHRINE.base * w;
  }
  // Continuous level summit approach terrace between Flight 2 arrival and Shrine dais
  if (x >= -8.5 && x <= -2.0 && z >= -88.0 && z <= -74.0) {
    const dEdge = Math.min(
      Math.abs(x - -8.5),
      Math.abs(x - -2.0),
      Math.abs(z - -88.0),
      Math.abs(z - -74.0),
    );
    const w = smoothstep(0.4, 2.0, dEdge);
    h = h * (1 - w) + SHRINE.base * w;
  }

  // Historically surveyed Stairway to Hell (Jigokudan 地獄段, OSM 507180727):
  // Smoothly grade the bedrock slope between Building 16, 59, 56 and Hashima Shrine knoll
  // so the staircase foundation and waist slab seat solidly into rock with zero vertical spikes or voids
  for (const [ax, az, bx, bz, y0, y1] of [
    [-48.00, -93.00, -33.60, -96.00, 4.0, 12.0],
    [-33.60, -96.00, -21.20, -83.50, 12.0, 20.2],
    [-21.20, -83.50, -6.00, -75.50, 20.2, 28.4],
  ]) {
    const dx = bx - ax, dz = bz - az;
    const lenSq = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / lenSq));
    const dist = Math.hypot(x - (ax + dx * t), z - (az + dz * t));
    if (dist < 4.8) {
      const stairY = y0 + (y1 - y0) * t;
      const w = 1 - smoothstep(1.3, 4.8, dist);
      const targetY = Math.min(h, stairY - 0.22 + Math.max(0, dist - 1.2) * 0.75);
      h = h * (1 - w * 0.85) + targetY * (w * 0.85);
    }
  }

  // Smooth intermediate Jigokudan landing bedrock foundation pads
  const dJigo1 = Math.hypot(x - -33.0, z - -96.0);
  if (dJigo1 < 3.2) {
    const w = 1 - smoothstep(1.0, 3.2, dJigo1);
    h = h * (1 - w) + Math.min(h, 11.65) * w;
  }
  const dJigo2 = Math.hypot(x - -20.0, z - -81.5);
  if (dJigo2 < 3.2) {
    const w = 1 - smoothstep(1.0, 3.2, dJigo2);
    h = h * (1 - w) + Math.min(h, 19.85) * w;
  }

  // Mapped eastern stair upper landing ([5.57, 30.63] -> exact gsiHeight(0, 30.63))
  const dEastTop = Math.hypot(x - 5.57, z - 30.63);
  const eastTopY = gsiHeight(0, 30.63);
  if (dEastTop < 6.0) {
    const w = 1 - smoothstep(2.0, 6.0, dEastTop);
    h = h * (1 - w) + eastTopY * w;
  }

  // Central Eastern Residential Stair & Terrace Network (OSM 507180731):
  // Smoothly grade the bedrock envelope beneath Flight 0, 1, 2 and terrace landings
  // so the bedrock is always recessed 0.22..0.45m BELOW treads & landing slabs!
  for (const [ax, az, bx, bz, y0, y1] of [
    // Flight 0A: Ground entry apron -> Mid-rest terrace
    [25.65, 48.06, 21.975, 38.03, 4.0, 10.75],
    // Flight 0B: Mid-rest terrace -> Lower switchback terrace
    [21.975, 38.03, 18.30, 28.00, 10.75, 17.50],
    // Flight 1: Lower switchback terrace -> Mid-saddle terrace
    [16.00, 28.00, 16.00, 34.00, 17.50, 21.20],
    // Flight 2: Mid-saddle terrace -> Upper Ridge Arrival Plaza
    [14.80, 34.00, 5.57, 30.63, 21.20, eastTopY],
  ]) {
    const dx = bx - ax,
      dz = bz - az;
    const lenSq = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / lenSq));
    const dist = Math.hypot(x - (ax + dx * t), z - (az + dz * t));
    if (dist < 5.2) {
      const stairY = y0 + (y1 - y0) * t;
      const w = 1 - smoothstep(1.35, 5.2, dist);
      // Directly under the stair corridor (dist < 1.35), bedrock is strictly capped at stairY - 0.24m (below waist slab).
      // Outside the corridor, bedrock slopes up naturally against outer retaining foundation walls.
      const targetY = Math.min(
        h,
        stairY - 0.24 + Math.max(0, dist - 1.25) * 0.75,
      );
      h = h * (1 - w * 0.85) + targetY * (w * 0.85);
    }
  }

  // Summit approach corridor (spine-south flights 1 & 2, the mid-terrace connector,
  // and the beacon terrace threshold). The geological spine cap rises to 36.2 m here
  // to carry the reservoir pad. Cut a crisp rock-cut passage whose floor stays 0.28 m
  // cleanly beneath the stair treads across the full carriage width, then
  // smoothly blends up into the mountain ridge over 1.8 to 5.0 m.
  // Local only: the reservoir, its pad and the ridge silhouette outside
  // the corridor are unaffected.
  for (const [ax, az, bx, bz, y0, y1] of [
    [1.6, 33.8, 1.6, 56.5, 27.6, 30.2],
    [1.6, 56.5, 1.2, 59.8, 30.2, 30.2],
    [1.2, 59.8, 0.5, 76.2, 30.2, 34.2],
    [0.5, 76.2, -0.6, 78.2, 34.2, 34.2],
  ]) {
    const dx = bx - ax;
    const dz = bz - az;
    const lenSq = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / lenSq));
    const dist = Math.hypot(x - (ax + dx * t), z - (az + dz * t));
    if (dist < 5.0) {
      const stairY = y0 + (y1 - y0) * t;
      const w = 1 - smoothstep(1.8, 5.0, dist);
      const rockFloor = stairY - 0.28;
      const targetY = Math.min(h, rockFloor + Math.max(0, dist - 1.8) * 1.15);
      h = h * (1 - w) + targetY * w;
    }
  }

  // Smooth intermediate landing bedrock foundations (recessed cleanly beneath concrete paving slabs)
  // 1. Lower Switchback Terrace ([17.15, 26.40] at y = 17.50m -> rock foundation pad at 17.15m)
  const dLowerSwitch = Math.hypot((x - 17.15) / 3.4, (z - 26.40) / 2.6);
  if (dLowerSwitch < 1.4) {
    const w = 1 - smoothstep(0.4, 1.4, dLowerSwitch);
    h = h * (1 - w) + Math.min(h, 17.15) * w;
  }
  // 2. Mid-Saddle Terrace ([15.40, 35.50] at y = 21.20m -> rock foundation pad at 20.80m)
  const dMidSaddle = Math.hypot((x - 15.40) / 2.6, (z - 35.50) / 2.2);
  if (dMidSaddle < 1.4) {
    const w = 1 - smoothstep(0.4, 1.4, dMidSaddle);
    h = h * (1 - w) + Math.min(h, 20.80) * w;
  }
  // 3. Flight 0 Mid-Rest Landing ([21.975, 38.03] at y = 10.75m -> rock foundation pad at 10.45m)
  const dMidRest = Math.hypot(x - 21.975, z - 38.03);
  if (dMidRest < 2.8) {
    const w = 1 - smoothstep(0.6, 2.8, dMidRest);
    h = h * (1 - w) + Math.min(h, 10.45) * w;
  }
  // 4. Lower entry apron at EAST_FLIGHTS foot ([25.65, 48.06] at y = 4.0m)
  const dEastFoot = Math.hypot((x - 26.5) / 4.2, (z - 48.2) / 3.8);
  if (dEastFoot < 1.8) {
    const w = 1 - smoothstep(0.6, 1.8, dEastFoot);
    h = h * (1 - w) + 4.0 * w;
  }

  // Northern switchback upper landing ([-6.04, -108.21] at 12.2m)
  const dNorthTop = Math.hypot(x + 6.04, z + 108.21);
  if (dNorthTop < 5.0) {
    const w = 1 - smoothstep(1.6, 5.0, dNorthTop);
    h = h * (1 - w) + 12.2 * w;
  }

  return Math.max(4, h);
}

// Localized, contour-hugging Nagasaki Amakawa stone & concrete retaining wall segments
// grounded at the base of the eastern escarpment and southern crag toe (matching 2012
// east-apron photos — discontinuous, varied height, battered, and completely clear of
// stairways and walkways). Single source for rendered walls AND solid colliders.
export interface RetainingPatch {
  x: number;
  z: number;
  sx: number;
  sz: number;
  bottom: number;
  top: number;
  capOffsetZ: number;
  material: "ishigaki" | "concrete";
}

export const RETAINING_PATCHES: readonly RetainingPatch[] = (() => {
  const patches: RetainingPatch[] = [];
  const explicit: readonly [
    number,
    number,
    number,
    number,
    number,
    number,
    "ishigaki" | "concrete",
  ][] = [
    // Mid-east lower toe retaining buttresses (north of EAST_FLIGHTS foot)
    [31.0, 17.5, 2.2, 4.4, 8.4, 0, "ishigaki"],
    [30.3, 22.1, 2.2, 4.8, 9.2, 0, "ishigaki"],
    [29.6, 26.9, 2.2, 4.8, 8.6, 0, "concrete"],
    [29.0, 31.7, 2.2, 4.6, 7.4, 0, "concrete"],
    // South-east lower Nagasaki ishigaki masonry at base of southern peak (behind thickener)
    [33.4, 61.5, 2.2, 4.8, 8.8, 0, "ishigaki"],
    [34.1, 66.5, 2.4, 5.2, 9.6, 0, "ishigaki"],
    [34.4, 71.8, 2.4, 5.2, 8.9, 0, "ishigaki"],
    [33.8, 76.8, 2.2, 4.8, 7.6, 0, "concrete"],
    // Localized lower concrete retaining wall along the northern industrial toe
    [28.2, -52.0, 2.0, 5.0, 7.2, 0, "concrete"],
    [29.8, -46.8, 2.0, 5.2, 8.0, 0, "concrete"],
    // Short southern masonry cut behind Building 30 courtyard
    [-3.5, 108.5, 4.8, 2.0, 8.2, -0.15, "ishigaki"],
    [1.6, 108.4, 5.0, 2.0, 8.8, -0.15, "ishigaki"],
    [6.6, 108.0, 4.6, 2.0, 7.8, -0.15, "concrete"],
  ];

  for (const [x, z, sx, sz, top, capOffsetZ, material] of explicit) {
    patches.push({ x, z, sx, sz, bottom: 3.6, top, capOffsetZ, material });
  }
  return patches;
})();
