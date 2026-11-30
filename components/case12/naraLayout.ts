/**
 * Case 12: Nara Dreamland (奈良ドリームランド, c. 2013–2014)
 * Georeferenced Single Source of Truth for:
 *  - GSI 2008 Orthophoto & 5m LiDAR DEM Terrain Elevation Field
 *  - Complete Multi-Floor, Multi-Room Walkable Interior Surfaces, Bridges, Ramps & Stairs
 *  - Complete Solid Architectural, Interior Partition & Fixture AABB Colliders + Smooth Sliding Solver
 *
 * Coordinate System (Rigid Euclidean Metric Transform from GSI 2008 z=17, 0.9819 m/px):
 *  - Origin (0, 0, 0) = Central Hub Oval Fountain (34.69944° N, 135.82250° E, 116.3 m ASL)
 *  - -Z = Park Forward Axis (260.2° True WSW: Dream Station -> Main Street -> Hub -> Castle -> Carousel)
 *  - +Z = Park Entrance Axis (80.2° True ENE: Main Street -> Entrance Oval -> Dream Station)
 *  - +X = Park Right Axis (350.2° True NNW: Maintenance Workshop, Aska, Bobsleigh, Screw Coaster, Go-Karts)
 *  - -X = Park Left Axis (170.2° True SSE: Capri Pool, Fantasy Coaster, Jungle Cruise Lagoon)
 */

export interface NaraCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
}

export interface NaraWalkSurface {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  y0: number;
  y1?: number;
  slopeAxis?: "x" | "z";
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

export const NARA_SPAWN = {
  position: [0.0, 0.0, 158.0] as [number, number, number],
  yaw: 0.0,
  pitch: 0.02,
};

export const NARA_LAMP_POSITION: [number, number, number] = [-6.8, 0.0, 152.5];

export const NARA_BOUNDS = {
  minX: -145,
  maxX: 192,
  minZ: -158,
  maxZ: 204,
};

/** Continuous GSI DEM5A-calibrated terrain elevation (meters relative to Central Hub 116.3 m ASL). */
export function naraTerrainHeight(x: number, z: number): number {
  let h = 0.0;

  // 1. Gentle NE Aska & Go-Kart Terrace rise (+0.0 -> +1.15 m)
  const askaTerrace = smoothstep(32, 115, x) * smoothstep(20, 150, z);
  h += askaTerrace * 1.15;

  // Gentle northern ridge behind Screw Coaster & Go-Karts
  const northRidge = smoothstep(145, 220, x);
  h += northRidge * 2.4;

  // 2. Gentle Fantasyland / Carousel basin slope (-0.85 m)
  const fantasyDip = smoothstep(-62, -98, z) * (1 - smoothstep(45, 95, x));
  h -= fantasyDip * 0.85;

  // 3. Southwest Jungle Cruise Lagoon depression (-1.45 m) & wooded hillock (+5.2 m)
  const lagoonDist = Math.hypot((x + 96) / 36, (z + 148) / 32);
  if (lagoonDist < 1.35) {
    h -= (1 - smoothstep(0.55, 1.35, lagoonDist)) * 1.45;
  }
  const swHill = smoothstep(-105, -175, x) * smoothstep(-65, -145, z);
  h += swHill * 5.2;

  // 4. Outer East Entrance & West Valley drop-offs
  h -= smoothstep(206, 265, z) * 7.5;
  h -= smoothstep(-172, -235, z) * 6.5;

  // 5. Dream Castle Crescent Moat Basin & Raised Castle Island (+0.55 m)
  const moatInner = Math.hypot(x / 20.5, (z + 50) / 14.5);
  const moatOuter = Math.hypot(x / 29.0, (z + 50) / 22.5);
  if (moatInner > 0.92 && moatOuter < 1.08) {
    const inFactor = smoothstep(0.92, 1.04, moatInner);
    const outFactor = 1 - smoothstep(0.96, 1.08, moatOuter);
    h -= inFactor * outFactor * 1.35;
  }
  if (moatInner <= 1.02) {
    h += (1 - smoothstep(0.88, 1.02, moatInner)) * 0.55;
  }

  // 6. Main Street elevated sidewalks (+0.14 m)
  if (z >= 40 && z <= 138) {
    const swRamp =
      smoothstep(7.4, 8.2, Math.abs(x)) * (1 - smoothstep(14.8, 15.8, Math.abs(x)));
    h += swRamp * 0.14;
  }

  // 7. Aqua Parco Capri Pool drained basin depression
  const capriX = smoothstep(-86, -92, x) * (1 - smoothstep(-150, -158, x));
  const capriZ = smoothstep(-14, -8, z) * (1 - smoothstep(48, 54, z));
  h -= capriX * capriZ * 1.15;

  return h;
}

/**
 * Multi-level walkable floors, stairs, ramps, bridges & balconies across all 12 accessible structures.
 */
export const NARA_WALK_SURFACES: readonly NaraWalkSurface[] = [
  // --- 1. DREAM CASTLE (1F Vault + East Stair Hall + West Pump Room + Interior Stair + 2F Gallery & Balcony) ---
  { id: "castle-approach-bridge", minX: -4.2, maxX: 4.2, minZ: -37.5, maxZ: -24.0, y0: 0.55, y1: 0.02, slopeAxis: "z" },
  { id: "castle-rear-bridge", minX: -4.0, maxX: 4.0, minZ: -74.5, maxZ: -62.5, y0: -0.35, y1: 0.55, slopeAxis: "z" },
  { id: "castle-1f-floor", minX: -14.5, maxX: 14.5, minZ: -60.5, maxZ: -39.5, y0: 0.58 },
  { id: "castle-interior-stair", minX: 5.4, maxX: 9.2, minZ: -55.2, maxZ: -44.8, y0: 4.6, y1: 0.58, slopeAxis: "z" },
  { id: "castle-2f-gallery", minX: -10.5, maxX: 10.5, minZ: -56.5, maxZ: -40.5, y0: 4.6 },

  // --- 2. DREAM STATION (1F Concourse + West Ticket/Admin Offices + East Utility Room + Stair + 2F Platform) ---
  { id: "dream-station-1f", minX: -22.0, maxX: 22.0, minZ: 189.0, maxZ: 202.0, y0: 0.08 },
  { id: "dream-station-north-stair", minX: 12.2, maxX: 15.8, minZ: 182.0, maxZ: 192.5, y0: 0.08, y1: 4.15, slopeAxis: "z" },
  { id: "dream-station-2f-platform", minX: -22.0, maxX: 22.0, minZ: 191.5, maxZ: 201.5, y0: 4.15 },

  // --- 3. MAIN STREET: NORTH EMPORIUM (1F Retail + Stockroom + Alcove + Stair + 2F Mezzanine & Manager Office) ---
  { id: "shop-emporium-1f", minX: 13.5, maxX: 26.8, minZ: 98.5, maxZ: 133.5, y0: 0.18 },
  { id: "shop-emporium-stair", minX: 22.0, maxX: 25.8, minZ: 106.0, maxZ: 116.0, y0: 3.85, y1: 0.18, slopeAxis: "z" },
  { id: "shop-emporium-2f", minX: 14.2, maxX: 26.2, minZ: 99.0, maxZ: 112.0, y0: 3.85 },

  // --- 4. MAIN STREET: NORTH CAFE, BAKERY & COMMERCIAL KITCHEN (1F Dining + Kitchen + Pantry + Stair + 2F Staff Loft) ---
  { id: "shop-cafe-1f", minX: 13.5, maxX: 26.8, minZ: 48.5, maxZ: 85.5, y0: 0.18 },
  { id: "shop-cafe-stair", minX: 22.0, maxX: 25.8, minZ: 49.5, maxZ: 58.5, y0: 0.18, y1: 3.85, slopeAxis: "z" },
  { id: "shop-cafe-2f", minX: 14.2, maxX: 26.2, minZ: 56.5, maxZ: 70.0, y0: 3.85 },

  // --- 5. MAIN STREET: SOUTH SOUVENIR ARCADE & PHOTO STUDIO (1F Retail + Photo Studio + Darkroom + Stair + 2F Archive Loft) ---
  { id: "shop-souvenir-1f", minX: -26.8, maxX: -13.5, minZ: 98.5, maxZ: 133.5, y0: 0.18 },
  { id: "shop-souvenir-stair", minX: -25.8, maxX: -22.0, minZ: 119.0, maxZ: 129.0, y0: 0.18, y1: 3.85, slopeAxis: "z" },
  { id: "shop-souvenir-2f", minX: -26.2, maxX: -14.2, minZ: 126.0, maxZ: 133.2, y0: 3.85 },

  // --- 6. MAIN STREET: SOUTH ICE CREAM PARLOR, PREP ROOM & PUBLIC RESTROOM ANNEX ---
  { id: "shop-parlor-1f", minX: -26.8, maxX: -13.5, minZ: 48.5, maxZ: 85.5, y0: 0.18 },

  // --- 7. ASKA STATION (Ground Mechanical Room + Accessible Queue Ramp + Boarding Platform + Operator Control Room) ---
  { id: "aska-mech-room-1f", minX: 128.0, maxX: 139.0, minZ: 118.0, maxZ: 129.0, y0: 0.85 },
  { id: "aska-station-ramp", minX: 118.0, maxX: 129.0, minZ: 109.5, maxZ: 115.5, y0: 0.72, y1: 2.85, slopeAxis: "x" },
  { id: "aska-station-platform", minX: 128.2, maxX: 145.5, minZ: 103.5, maxZ: 129.5, y0: 2.85 },

  // --- 8. SCREW COASTER STATION (Concrete Access Stair + Boarding Platform + Accessible Operator Control Booth) ---
  { id: "screw-station-stair", minX: 114.5, maxX: 121.0, minZ: 16.0, maxZ: 21.5, y0: 0.12, y1: 1.95, slopeAxis: "x" },
  { id: "screw-station-platform", minX: 120.4, maxX: 132.5, minZ: 10.5, maxZ: 27.5, y0: 1.95 },

  // --- 9. BOBSLEIGH SWISS-CHALET STATION (Access Ramp + Timber Boarding Platform + Accessible Operator Cabin) ---
  { id: "bobsleigh-station-ramp", minX: 43.0, maxX: 49.0, minZ: -46.0, maxZ: -40.5, y0: 0.08, y1: 1.45, slopeAxis: "x" },
  { id: "bobsleigh-station-platform", minX: 48.5, maxX: 62.5, minZ: -51.5, maxZ: -35.5, y0: 1.45 },

  // --- 10. FANTASYLAND ARCADE / GAME CORNER (Main CRT Hall + Token Booth + Machine Repair Room) ---
  { id: "fantasyland-arcade-1f", minX: 59.5, maxX: 84.5, minZ: -117.5, maxZ: -102.5, y0: 0.15 },

  // --- 11. PARK MAINTENANCE & RIDE ENGINEERING WORKSHOP (Workshop Bay + Electrical Room + Supervisor Office, x ∈ [92, 114], z ∈ [38, 56]) ---
  { id: "maintenance-workshop-1f", minX: 91.5, maxX: 114.5, minZ: 37.5, maxZ: 56.5, y0: 0.35 },

  // --- 12. FANTASYLAND CAROUSEL DECK & JUNGLE CRUISE TIMBER BOATHOUSE DOCK ---
  { id: "fantasyland-carousel-ramp", minX: -3.2, maxX: 1.2, minZ: -80.5, maxZ: -76.5, y0: -0.22, y1: -0.62, slopeAxis: "z" },
  { id: "fantasyland-carousel-deck", minX: -9.5, maxX: 7.5, minZ: -95.5, maxZ: -79.5, y0: -0.22 },
  { id: "jungle-dock-deck", minX: -72.0, maxX: -58.0, minZ: -133.5, maxZ: -118.5, y0: -0.55 },
];

function evalSurface(s: NaraWalkSurface, x: number, z: number): number | null {
  if (x < s.minX || x > s.maxX || z < s.minZ || z > s.maxZ) return null;
  if (s.y1 === undefined || s.y1 === s.y0) return s.y0;
  const t =
    s.slopeAxis === "x"
      ? clamp01((x - s.minX) / Math.max(0.01, s.maxX - s.minX))
      : clamp01((z - s.minZ) / Math.max(0.01, s.maxZ - s.minZ));
  return s.y0 + (s.y1 - s.y0) * t;
}

/** Multi-level floor height resolver with deterministic sloped-stair priority. */
export function naraFloorHeight(x: number, z: number, previousY?: number): number {
  const terrainY = naraTerrainHeight(x, z);
  const flatCandidates: number[] = [terrainY];
  const slopedCandidates: number[] = [];

  for (const s of NARA_WALK_SURFACES) {
    const sy = evalSurface(s, x, z);
    if (sy === null) continue;
    if (s.y1 !== undefined && s.y1 !== s.y0) slopedCandidates.push(sy);
    else flatCandidates.push(sy);
  }

  if (previousY === undefined) {
    let best = terrainY;
    for (const c of [...slopedCandidates, ...flatCandidates]) {
      if (c <= terrainY + 1.8 && c > best) best = c;
    }
    return best;
  }

  let bestSlope: number | null = null;
  let minSlopeDiff = Infinity;
  for (const sy of slopedCandidates) {
    const diff = Math.abs(sy - previousY);
    if (diff <= 0.72 && diff < minSlopeDiff) {
      minSlopeDiff = diff;
      bestSlope = sy;
    }
  }
  if (bestSlope !== null) return bestSlope;

  let chosen: number | null = null;
  let minDiff = Infinity;
  for (const c of flatCandidates) {
    if (c <= previousY + 0.68) {
      const diff = Math.abs(c - previousY);
      if (diff < minDiff) {
        minDiff = diff;
        chosen = c;
      }
    }
  }
  return chosen !== null ? chosen : terrainY;
}

function wallBox(
  id: string,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  minY = -2,
  maxY = 12,
): NaraCollider {
  return { id, minX, maxX, minZ, maxZ, minY, maxY };
}

/**
 * Complete Exterior, Interior Partition & Fixture AABB Colliders.
 * Every doorway is verified >= 2.4 m wide with clean player clearance.
 */
export const NARA_COLLIDERS: readonly NaraCollider[] = [
  // --- PLAZA FOUNTAINS ---
  wallBox("hub-fountain-basin", -9.2, 9.2, -6.5, 6.5, -1, 3.5),
  wallBox("entrance-oval-planter", -6.5, 6.5, 160.2, 167.8, -1, 2.5),

  // --- 1. DREAM STATION (1F Hollow Accessible West Ticket/Admin Wing + East Utility Wing + 2F Guardrail) ---
  // West Wing Perimeter (x ∈ [-22, -6.8], z ∈ [190.5, 201.5], open door off concourse at x=-6.8, z ∈ [194..197.5]!)
  wallBox("st-w-front", -22.2, -6.8, 190.3, 190.9, -1, 4.0),
  wallBox("st-w-back", -22.2, -6.8, 201.1, 201.7, -1, 4.0),
  wallBox("st-w-outer", -22.4, -21.8, 190.3, 201.7, -1, 4.0),
  wallBox("st-w-concourse-s", -7.2, -6.6, 190.3, 193.8, -1, 4.0),
  wallBox("st-w-concourse-n", -7.2, -6.6, 197.6, 201.7, -1, 4.0),
  // West Wing Interior Partition splitting Ticket Office (-14..-6.8) & Admin Office (-22..-14), open door z ∈ [195..198]!
  wallBox("st-w-part-s", -14.3, -13.8, 190.5, 194.8, -1, 4.0),
  wallBox("st-w-part-n", -14.3, -13.8, 198.2, 201.5, -1, 4.0),
  // East Utility Room (x ∈ [6.8, 12.0], z ∈ [190.5, 201.5], open door off concourse at x=6.8, z ∈ [194..197.5]!)
  wallBox("st-e-front", 6.8, 12.2, 190.3, 190.9, -1, 4.0),
  wallBox("st-e-back", 6.8, 12.2, 201.1, 201.7, -1, 4.0),
  wallBox("st-e-outer", 11.8, 12.4, 190.3, 201.7, -1, 4.0),
  wallBox("st-e-concourse-s", 6.6, 7.2, 190.3, 193.8, -1, 4.0),
  wallBox("st-e-concourse-n", 6.6, 7.2, 197.6, 201.7, -1, 4.0),
  wallBox("station-far-east", 16.0, 22.5, 190.5, 201.5, -1, 4.0),
  wallBox("station-rear-rail", -22.5, 22.5, 201.2, 202.2, 3.5, 8.0),

  // --- 2. MAIN STREET: NORTH EMPORIUM (x ∈ [14, 26.5], z ∈ [99, 133]) ---
  wallBox("emp-front-s", 13.8, 14.5, 126.2, 133.5, 0, 9),
  wallBox("emp-front-mid", 13.8, 14.5, 108.2, 121.8, 0, 9),
  wallBox("emp-front-n", 13.8, 14.5, 99.0, 103.8, 0, 9),
  wallBox("emp-back", 26.2, 27.0, 99.0, 133.5, 0, 9),
  wallBox("emp-south", 13.8, 27.0, 133.0, 133.8, 0, 9),
  wallBox("emp-north", 13.8, 27.0, 98.5, 99.3, 0, 9),
  // 1F Stockroom Partition (x=20.4, z=99..111.5, open doorway z ∈ [103.5..107.2]!)
  wallBox("emp-stock-w1", 20.2, 20.6, 99.0, 103.4, 0, 3.7),
  wallBox("emp-stock-w2", 20.2, 20.6, 107.4, 111.8, 0, 3.7),
  wallBox("emp-counter", 18.2, 20.0, 115.0, 122.5, 0, 1.3),
  // 2F Manager's Office Partition (x=20.4, z=99..111.5, y=3.8..8.2, open door z ∈ [103..106.5]!)
  wallBox("emp-2f-part1", 20.2, 20.6, 99.0, 102.8, 3.8, 8.2),
  wallBox("emp-2f-part2", 20.2, 20.6, 106.8, 111.8, 3.8, 8.2),
  // 2F Front Balcony Safety Railing (z=111.8, leaving stair landing x ∈ [22..26] open!)
  wallBox("emp-2f-rail", 14.2, 21.8, 111.7, 112.2, 3.8, 5.2),

  // --- 3. MAIN STREET: NORTH CAFE, BAKERY & COMMERCIAL KITCHEN (x ∈ [14, 26.5], z ∈ [49, 85]) ---
  wallBox("cafe-front-s", 13.8, 14.5, 69.2, 85.5, 0, 9),
  wallBox("cafe-front-n", 13.8, 14.5, 49.0, 63.8, 0, 9),
  wallBox("cafe-back", 26.2, 27.0, 49.0, 85.5, 0, 9),
  wallBox("cafe-south", 13.8, 27.0, 85.0, 85.8, 0, 9),
  wallBox("cafe-north", 13.8, 27.0, 48.5, 49.3, 0, 9),
  // 1F Kitchen Partition (x=21.4, z=58..85, open kitchen door z ∈ [78..81.8]!)
  wallBox("cafe-kit-w1", 21.2, 21.6, 58.2, 77.8, 0, 3.7),
  wallBox("cafe-kit-w2", 21.2, 21.6, 82.0, 85.2, 0, 3.7),
  // 1F Pantry/Stair Hall Partition (z=58.2, open door x ∈ [16.5..20.2]!)
  wallBox("cafe-pan-w1", 14.2, 16.3, 58.0, 58.4, 0, 3.7),
  wallBox("cafe-pan-w2", 20.4, 21.6, 58.0, 58.4, 0, 3.7),
  // 2F Cafe Loft Balcony Rail (z=69.8)
  wallBox("cafe-2f-rail", 14.2, 26.2, 69.6, 70.1, 3.8, 5.2),

  // --- 4. MAIN STREET: SOUTH SOUVENIR ARCADE & PHOTO STUDIO (x ∈ [-26.5, -14], z ∈ [99, 133]) ---
  wallBox("souv-front-s", -14.5, -13.8, 118.2, 133.5, 0, 9),
  wallBox("souv-front-n", -14.5, -13.8, 99.0, 112.8, 0, 9),
  wallBox("souv-back", -27.0, -26.2, 99.0, 133.5, 0, 9),
  wallBox("souv-south", -27.0, -13.8, 133.0, 133.8, 0, 9),
  wallBox("souv-north", -27.0, -13.8, 98.5, 99.3, 0, 9),
  // Photo Studio Partition (z=112.0, open door x ∈ [-19.2..-15.5]!)
  wallBox("souv-photo-w1", -26.5, -19.4, 111.8, 112.2, 0, 3.7),
  wallBox("souv-photo-w2", -15.3, -14.2, 111.8, 112.2, 0, 3.7),
  // Darkroom Inner Partition inside Photo Studio (x=-21.4, z=99..112, open door z ∈ [104..107.5]!)
  wallBox("souv-dark-w1", -21.6, -21.2, 99.0, 103.8, 0, 3.7),
  wallBox("souv-dark-w2", -21.6, -21.2, 107.7, 112.0, 0, 3.7),
  wallBox("souv-shelf", -20.5, -18.8, 115.0, 123.0, 0, 1.5),
  wallBox("souv-2f-rail", -21.8, -14.2, 125.8, 126.3, 3.8, 5.2),

  // --- 5. MAIN STREET: SOUTH ICE CREAM PARLOR, PREP ROOM & PUBLIC RESTROOM ANNEX (x ∈ [-26.5, -14], z ∈ [49, 85]) ---
  // Open parlor door z ∈ [64..69] AND open restroom door z ∈ [51.5..55.0]!
  wallBox("parl-front-s", -14.5, -13.8, 69.2, 85.5, 0, 9),
  wallBox("parl-front-mid", -14.5, -13.8, 55.2, 63.8, 0, 9),
  wallBox("parl-front-n", -14.5, -13.8, 49.0, 51.3, 0, 9),
  wallBox("parl-back", -27.0, -26.2, 49.0, 85.5, 0, 9),
  wallBox("parl-south", -27.0, -13.8, 85.0, 85.8, 0, 9),
  wallBox("parl-north", -27.0, -13.8, 48.5, 49.3, 0, 9),
  // Restroom separation wall (z=58.0, full solid separating parlor from public restrooms!)
  wallBox("parl-wc-sep", -26.5, -14.2, 57.8, 58.3, 0, 3.7),
  // Parlor Prep Partition (x=-21.5, z=58..85, open door z ∈ [77.5..81.5]!)
  wallBox("parl-prep-w1", -21.7, -21.3, 58.2, 77.3, 0, 3.7),
  wallBox("parl-prep-w2", -21.7, -21.3, 81.7, 85.2, 0, 3.7),

  // --- 6. DREAM CASTLE (1F Vault + East Stair Hall + West Pump Room + 2F Balcony & Keep Chamber) ---
  wallBox("castle-front-w", -15.0, -3.7, -42.5, -39.5, 0, 14),
  wallBox("castle-front-e", 3.7, 15.0, -42.5, -39.5, 0, 14),
  wallBox("castle-rear-w", -15.0, -3.7, -60.5, -57.5, 0, 14),
  wallBox("castle-rear-e", 3.7, 15.0, -60.5, -57.5, 0, 14),
  wallBox("castle-west-wall", -15.5, -13.8, -60.5, -39.5, 0, 18),
  wallBox("castle-east-wall", 13.8, 15.5, -60.5, -39.5, 0, 18),
  // Inner Walkthrough Vault Pier Walls: BOTH West Pump Room & East Stair Hall have open archways at z ∈ [-48..-43.8]!
  wallBox("castle-vault-w-rear", -4.6, -3.7, -57.5, -48.2, 0, 4.2),
  wallBox("castle-vault-e-rear", 3.7, 4.6, -57.5, -48.2, 0, 4.2),
  // Castle 2F Perimeter Parapets & Interior Keep Divider (z=-46.5, wide archway x ∈ [-3..+3]!)
  wallBox("castle-2f-parapet-front", -10.5, 10.5, -41.0, -40.2, 4.5, 6.2),
  wallBox("castle-2f-parapet-rear", -10.5, 10.5, -56.8, -56.0, 4.5, 6.2),
  wallBox("castle-2f-keep-w", -10.5, -3.2, -46.8, -46.2, 4.5, 8.2),
  wallBox("castle-2f-keep-e", 3.2, 10.5, -46.8, -46.2, 4.5, 8.2),

  // --- 7. FANTASYLAND ARCADE / GAME CORNER (Main Hall + Token Booth + Machine Repair Room) ---
  wallBox("arc-front-w", 60.0, 68.8, -103.4, -102.6, 0, 6),
  wallBox("arc-front-e", 75.2, 84.0, -103.4, -102.6, 0, 6),
  wallBox("arc-rear", 60.0, 84.0, -117.5, -116.7, 0, 6),
  wallBox("arc-west", 59.8, 60.6, -117.5, -102.6, 0, 6),
  wallBox("arc-east", 83.4, 84.2, -117.5, -102.6, 0, 6),
  // Interior Partition splitting East Repair Room & Token Booth (x=78.0, open door z ∈ [-115.8..-112.2]!)
  wallBox("arc-part-s", 77.8, 78.2, -112.0, -103.0, 0, 4.8),
  wallBox("arc-part-n", 77.8, 78.2, -117.0, -116.0, 0, 4.8),
  // Partition between Token Booth & Repair Room (z=-111.0, open staff door x ∈ [79.0..82.5]!)
  wallBox("arc-booth-div", 82.6, 83.8, -111.2, -110.8, 0, 4.8),
  wallBox("arc-cab-row", 65.5, 74.5, -111.2, -109.2, 0, 2.0),

  // --- 8. PARK MAINTENANCE & RIDE ENGINEERING WORKSHOP (x ∈ [92, 114], z ∈ [38, 56]) ---
  // Open garage roll-up bay door along z=38 at x ∈ [96..104]!
  wallBox("wk-front-w", 92.0, 95.8, 37.7, 38.3, 0, 6),
  wallBox("wk-front-e", 104.2, 114.0, 37.7, 38.3, 0, 6),
  wallBox("wk-back", 92.0, 114.0, 55.7, 56.3, 0, 6),
  wallBox("wk-west", 91.7, 92.3, 37.7, 56.3, 0, 6),
  wallBox("wk-east", 113.7, 114.3, 37.7, 56.3, 0, 6),
  // Interior Partition splitting Workshop Bay (92..106) from Electrical Room & Office (106..114): open door z ∈ [44..47.5]!
  wallBox("wk-part-n", 105.8, 106.2, 38.0, 43.8, 0, 5.2),
  wallBox("wk-part-s", 105.8, 106.2, 47.7, 56.0, 0, 5.2),
  // Partition between Electrical Room (z=38..48) and Office (z=48..56): open door x ∈ [107.2..110.5]!
  wallBox("wk-off-div", 110.7, 114.0, 48.0, 48.4, 0, 5.2),
  wallBox("wk-bench", 92.5, 94.2, 42.0, 53.0, 0, 1.3),

  // --- 9. RIDE STATIONS & ATTRACTIONS ---
  wallBox("bobsleigh-mountain-core", 71.0, 104.0, -80.0, -48.0, -1, 30),
  // Aska Station Operator Booth (2F platform y=2.85, open north door) + Ground Mechanical Room (1F y=0.85, open west door z=122..126!)
  wallBox("aska-booth-w", 129.0, 129.6, 121.0, 128.5, 2.8, 6.0),
  wallBox("aska-booth-s", 129.0, 134.5, 128.0, 128.6, 2.8, 6.0),
  wallBox("aska-booth-e", 134.0, 134.6, 123.2, 128.5, 2.8, 6.0),
  wallBox("aska-track-guard", 139.2, 140.0, 104.0, 129.0, 2.8, 5.2),
  wallBox("aska-mech-s", 128.0, 139.0, 128.6, 129.2, 0, 2.6),
  wallBox("aska-mech-n", 128.0, 139.0, 117.6, 118.2, 0, 2.6),
  wallBox("aska-mech-e", 138.6, 139.2, 118.0, 129.0, 0, 2.6),
  // Screw Coaster Operator Booth (open north doorway) + track guardrail
  wallBox("screw-booth-w", 121.2, 121.7, 22.8, 26.8, 1.8, 4.8),
  wallBox("screw-booth-s", 121.2, 125.4, 26.4, 26.9, 1.8, 4.8),
  wallBox("screw-booth-e", 125.0, 125.5, 23.2, 26.8, 1.8, 4.8),
  wallBox("screw-track-guard", 127.8, 128.5, 11.0, 27.0, 1.5, 4.2),
  // Bobsleigh Operator Cabin (open north doorway)
  wallBox("bobs-booth-w", 49.6, 50.1, -40.8, -36.6, 1.2, 4.2),
  wallBox("bobs-booth-s", 49.6, 54.0, -37.0, -36.5, 1.2, 4.2),
  wallBox("bobs-booth-e", 53.6, 54.1, -40.4, -36.6, 1.2, 4.2),
  // Carousel & Capri Kiosk cores
  wallBox("carousel-core", -2.8, 0.8, -88.8, -85.2, -1, 5.5),
  wallBox("capri-kiosk-core", -66.0, -58.5, 10.5, 18.0, -1, 5.0),
];

export function resolveNaraCollision(
  x: number,
  z: number,
  feetY: number,
  radius = 0.38,
): { x: number; z: number } {
  let rx = Math.max(NARA_BOUNDS.minX, Math.min(NARA_BOUNDS.maxX, x));
  let rz = Math.max(NARA_BOUNDS.minZ, Math.min(NARA_BOUNDS.maxZ, z));

  for (let pass = 0; pass < 2; pass++) {
    for (const c of NARA_COLLIDERS) {
      if (feetY + 1.65 < c.minY || feetY + 0.15 > c.maxY) continue;
      const closestX = Math.max(c.minX, Math.min(rx, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(rz, c.maxZ));
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const d2 = dx * dx + dz * dz;
      if (d2 < radius * radius) {
        if (d2 > 1e-6) {
          const d = Math.sqrt(d2);
          const push = radius - d;
          rx += (dx / d) * push;
          rz += (dz / d) * push;
        } else {
          const penL = Math.abs(rx - c.minX);
          const penR = Math.abs(c.maxX - rx);
          const penT = Math.abs(rz - c.minZ);
          const penB = Math.abs(c.maxZ - rz);
          const m = Math.min(penL, penR, penT, penB);
          if (m === penL) rx = c.minX - radius;
          else if (m === penR) rx = c.maxX + radius;
          else if (m === penT) rz = c.minZ - radius;
          else rz = c.maxZ + radius;
        }
      }
    }
  }

  return { x: rx, z: rz };
}

export function isNaraPositionBlocked(
  x: number,
  z: number,
  feetY: number,
  radius = 0.34,
): boolean {
  if (
    x < NARA_BOUNDS.minX ||
    x > NARA_BOUNDS.maxX ||
    z < NARA_BOUNDS.minZ ||
    z > NARA_BOUNDS.maxZ
  ) {
    return true;
  }
  for (const c of NARA_COLLIDERS) {
    if (feetY + 1.65 < c.minY || feetY + 0.15 > c.maxY) continue;
    const closestX = Math.max(c.minX, Math.min(x, c.maxX));
    const closestZ = Math.max(c.minZ, Math.min(z, c.maxZ));
    const dx = x - closestX;
    const dz = z - closestZ;
    if (dx * dx + dz * dz < radius * radius) return true;
  }
  return false;
}
