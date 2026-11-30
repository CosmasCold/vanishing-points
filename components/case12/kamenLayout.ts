/**
 * KAMEN-12 — authoritative spatial system.
 *
 * One coordinate system is shared by the renderer, the collision solver, the
 * floor sampler and the interactive survey. Nothing in the survey may exist
 * here without matching navigable geometry.
 *
 * Conventions
 *  - +X east, -Z north (into the mountain), +Y up.
 *  - Airfield plateau datum y = 0 (z > -30).
 *  - The limestone escarpment stands at z = -34; four portal mouths are cut
 *    through it at x = -150, -50, +50, +150.
 *  - All aircraft galleries share floor y = 0. The archival vault is at -6.
 */

export type Vec3 = readonly [number, number, number];

export const KAMEN_SPAWN = {
  position: [10, 0, 214] as Vec3,
  yaw: 0,
  pitch: 0.075,
};

export const KAMEN_LAMP_POSITION: Vec3 = [20, 0, 206];

/* ------------------------------------------------------------------ */
/* Escarpment & mountain                                               */
/* ------------------------------------------------------------------ */

export const CLIFF_Z = -34;          // portal face plane
export const CLIFF_DEPTH = 12;       // rock thickness before the massif
export const CLIFF_HEIGHT = 32;      // quarried face height
export const MOUNTAIN_SUMMIT: Vec3 = [30, 232, -390];

export function mountainHeight(x: number, z: number): number {
  if (z > CLIFF_Z) return 0;
  const t = Math.min(1, (CLIFF_Z - z) / 300);
  // Two-shoulder limestone massif with a saddle over the aircraft galleries.
  const main = Math.exp(-(((x - 45) / 205) ** 2) - (((z + 300) / 185) ** 2));
  const west = Math.exp(-(((x + 210) / 150) ** 2) - (((z + 350) / 200) ** 2));
  const east = Math.exp(-(((x - 250) / 135) ** 2) - (((z + 250) / 160) ** 2));
  const ridge = 0.5 + 0.5 * Math.sin(x * 0.013 + z * 0.009);
  const base = 44 + t * 34;
  const relief =
    196 * main +
    108 * west +
    90 * east +
    16 * ridge * Math.sin(x * 0.031 - z * 0.019);
  return base + relief * Math.min(1, t * 2.1);
}

/** Raised radar bench on the eastern edge of the airfield, cut into the
 *  limestone shoulder and reached by a graded vehicle ramp. */
export const RADAR_TERRACE = {
  x: 300,
  z: 118,
  y: 18,
  width: 72,
  depth: 56,
};

export const RADAR_STAIR = {
  x: 300,
  z0: 210,
  z1: 146,
  y0: 0,
  y1: RADAR_TERRACE.y,
  width: 10,
};

/* ------------------------------------------------------------------ */
/* Airfield                                                            */
/* ------------------------------------------------------------------ */

export const AIRFIELD = {
  minX: -330,
  maxX: 330,
  minZ: -30,
  maxZ: 330,
};

export const RUNWAYS = [
  { id: "rw-09", name: "Runway 09/27 West", x: -150, z0: 62, z1: 320, width: 44 },
  { id: "rw-27", name: "Runway 09/27 East", x: 150, z0: 62, z1: 320, width: 44 },
] as const;

export const TAXIWAY = {
  /** East–west spine linking both runways and all four portal aprons. */
  spineZ: 40,
  spineWidth: 24,
  minX: -240,
  maxX: 240,
};

/* ------------------------------------------------------------------ */
/* Portal & tunnel system                                              */
/* ------------------------------------------------------------------ */

export const PORTAL_XS = [-150, -50, 50, 150] as const;

export const PORTALS = [
  {
    id: "portal-a",
    name: "Portal A — Western Aircraft Gallery",
    x: -150,
    width: 31,
    height: 21,
    doorState: "open" as const,
    doorOpenFraction: 0.62,
    note: "Leaf withdrawn into the northern recess; approach pavement heaved.",
  },
  {
    id: "portal-b",
    name: "Portal B — Western Personnel & Stores",
    x: -50,
    width: 29,
    height: 20,
    doorState: "damaged" as const,
    doorOpenFraction: 0.38,
    note: "Right leaf buckled off its bogie and jammed across the sill.",
  },
  {
    id: "portal-c",
    name: "Portal C — Eastern Aircraft Gallery",
    x: 50,
    width: 31,
    height: 21,
    doorState: "open" as const,
    doorOpenFraction: 0.85,
    note: "Both leaves retracted; sill drains silted.",
  },
  {
    id: "portal-d",
    name: "Portal D — Eastern Service & Fuel",
    x: 150,
    width: 29,
    height: 20,
    doorState: "closed" as const,
    doorOpenFraction: 0,
    note: "Sealed from the inside; technical access only through Portal C.",
  },
] as const;

export type PortalDef = (typeof PORTALS)[number];

export const TUNNEL_DEPTH = 126; // z -34 .. -160
export const TUNNEL_WALL = 1.4;

/** Rectangular-in-plan, vaulted-in-section aircraft passages. */
export const GALLERIES = [
  {
    id: "gallery-main",
    name: "Main Aircraft Gallery",
    cyrillicName: "GLAVNA GALERIJA",
    axis: "ew" as const,
    x0: -210,
    x1: 210,
    z0: -198,
    z1: -160,
    crown: 26,
    springing: 8.5,
    level: 0,
    levelLabel: "Aircraft Level · ±0.00",
    status: "accessible" as const,
    description:
      "The principal 420 m aircraft gallery. Two 31 m portals feed a 38 m span segmental vault on 8.5 m springing walls, sized for MiG-21 towing clearance with 6 m either side.",
  },
  {
    id: "gallery-north",
    name: "North Technical Gallery",
    cyrillicName: "SJEVERNA GALERIJA",
    axis: "ew" as const,
    x0: -150,
    x1: 150,
    z0: -326,
    z1: -300,
    crown: 18,
    springing: 6,
    level: 0,
    levelLabel: "Aircraft Level · ±0.00",
    status: "accessible" as const,
    description:
      "Secondary gallery serving command, personnel and archival annexes. 26 m span, 18 m crown, pedestrian and light-vehicle circulation only.",
  },
  {
    id: "gallery-link-west",
    name: "West Cross Gallery",
    axis: "ns" as const,
    x0: -112,
    x1: -88,
    z0: -300,
    z1: -198,
    crown: 18,
    springing: 6,
    level: 0,
    levelLabel: "Aircraft Level · ±0.00",
    status: "accessible" as const,
    description: "24 m span cross gallery joining the main and north galleries.",
  },
  {
    id: "gallery-link-east",
    name: "East Cross Gallery",
    axis: "ns" as const,
    x0: 88,
    x1: 112,
    z0: -300,
    z1: -198,
    crown: 18,
    springing: 6,
    level: 0,
    levelLabel: "Aircraft Level · ±0.00",
    status: "accessible" as const,
    description: "24 m span cross gallery joining the main and north galleries.",
  },
] as const;

export type GalleryDef = (typeof GALLERIES)[number];

/** Entry tunnels, one per portal. */
export const ENTRY_TUNNELS = PORTALS.map((p) => ({
  id: `tunnel-${p.id}`,
  portalId: p.id,
  x0: p.x - p.width / 2 + 1.5,
  x1: p.x + p.width / 2 - 1.5,
  z0: -160,
  z1: -33,
  crown: p.height,
  springing: 7.5,
  level: 0,
}));

/* ------------------------------------------------------------------ */
/* Rooms & annexes                                                     */
/* ------------------------------------------------------------------ */

export interface KamenRoom {
  id: string;
  name: string;
  cyrillicName?: string;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  floor: number;
  ceiling: number;
  category:
    | "maintenance"
    | "technical"
    | "command"
    | "personnel"
    | "archive"
    | "surface"
    | "circulation";
  door: { x: number; z: number; width: number } | null;
  description: string;
  investigationAnchorId?: string;
}

export const ROOMS: KamenRoom[] = [
  // Aircraft maintenance complex (east of the main gallery)
  {
    id: "maint-hall",
    name: "Aircraft Maintenance Hall",
    cyrillicName: "HANGAR ZA ODRŽAVANJE",
    x0: 214, x1: 300, z0: -238, z1: -176,
    floor: 0, ceiling: 17, category: "maintenance",
    door: { x: 212, z: -207, width: 18 },
    description:
      "Two-bay servicing hall with overhead crane rails, engine change stands and a full-width inspection pit.",
    investigationAnchorId: "anchor-maintenance",
  },
  {
    id: "maint-engine",
    name: "Engine & Hydraulic Workshop",
    x0: 214, x1: 268, z0: -282, z1: -244,
    floor: 0, ceiling: 7.5, category: "maintenance",
    door: { x: 240, z: -240, width: 5 },
    description: "Engine teardown benches, hydraulic test rig and parts racks.",
  },
  {
    id: "maint-avionics",
    name: "Avionics & Electrical Workshop",
    x0: 274, x1: 316, z0: -282, z1: -244,
    floor: 0, ceiling: 7.5, category: "maintenance",
    door: { x: 296, z: -240, width: 5 },
    description: "Avionics benches, oscilloscopes, cable spools and a screened test cage.",
  },
  {
    id: "maint-store",
    name: "Spare Parts & Tool Store",
    x0: 214, x1: 300, z0: -320, z1: -288,
    floor: 0, ceiling: 6.5, category: "maintenance",
    door: { x: 256, z: -286, width: 6 },
    description: "Shelving, crated assemblies and a controlled tool issue counter.",
  },

  // Ventilation / plant (west of the main gallery)
  {
    id: "vent-plant",
    name: "Main Ventilation Plant",
    cyrillicName: "VENTILACIONI POSTROJENJE",
    x0: -316, x1: -246, z0: -226, z1: -160,
    floor: 0, ceiling: 12, category: "technical",
    door: { x: -214, z: -192, width: 12 },
    description:
      "Four axial fans on concrete plinths, inlet silencers and the two 3.2 m ventilation shafts rising to the surface.",
    investigationAnchorId: "anchor-ventilation",
  },
  {
    id: "power-room",
    name: "Emergency Generator Hall",
    x0: -316, x1: -246, z0: -286, z1: -236,
    floor: 0, ceiling: 8.5, category: "technical",
    door: { x: -280, z: -234, width: 6 },
    description: "Three diesel alternator sets, day tanks, switchgear and exhaust silencers.",
  },
  {
    id: "water-plant",
    name: "Water & Pumping Plant",
    x0: -240, x1: -180, z0: -286, z1: -236,
    floor: 0, ceiling: 7, category: "technical",
    door: { x: -210, z: -234, width: 5 },
    description: "Potable water storage, booster pumps and fire main connection.",
  },

  // Command complex
  {
    id: "command-ops",
    name: "Operations Room",
    cyrillicName: "OPERATIVNI CENTAR",
    x0: -66, x1: -18, z0: -381, z1: -340.6,
    floor: 0, ceiling: 8, category: "command",
    door: { x: -52, z: -340.6, width: 4 },
    description:
      "Sunken plotting floor, eight analog console positions, wall map and a glassed controller's gallery.",
    investigationAnchorId: "anchor-command",
  },
  {
    id: "command-comms",
    name: "Communications Centre",
    x0: -10, x1: 34, z0: -381, z1: -340.6,
    floor: 0, ceiling: 6.5, category: "command",
    door: { x: 12, z: -340.6, width: 4 },
    description: "Radio racks, cipher room, teleprinter bay and a screened equipment cage.",
    investigationAnchorId: "anchor-comms",
  },
  {
    id: "command-vestibule",
    name: "Command Vestibule & Briefing",
    x0: -66, x1: 34, z0: -340.6, z1: -326.6,
    floor: 0, ceiling: 5.2, category: "command",
    door: { x: -20, z: -326.6, width: 6 },
    description: "Secure lobby, duty desk and a 24-seat briefing room.",
  },

  // Personnel
  {
    id: "pers-corridor",
    name: "Personnel Access Corridor",
    x0: 88, x1: 150, z0: -352, z1: -326.6,
    floor: 0, ceiling: 4.6, category: "personnel",
    door: { x: 96, z: -326.6, width: 5 },
    description: "Pedestrian spine with cable trays, fire points and dormitory doors.",
  },
  {
    id: "pers-dorm",
    name: "Dormitory Block",
    x0: 88, x1: 118, z0: -394, z1: -352.6,
    floor: 0, ceiling: 4.2, category: "personnel",
    door: { x: 100, z: -352.6, width: 3.2 },
    description: "Six four-bunk rooms, ablutions and a drying room.",
    investigationAnchorId: "anchor-quarters",
  },
  {
    id: "pers-mess",
    name: "Other Ranks' Mess",
    x0: 124, x1: 150, z0: -394, z1: -352.6,
    floor: 0, ceiling: 4.6, category: "personnel",
    door: { x: 136, z: -352.6, width: 3.2 },
    description: "Galley, servery, two hundred seats and a serving counter.",
  },
  {
    id: "pers-medical",
    name: "Medical Station",
    x0: 88, x1: 118, z0: -424, z1: -394.6,
    floor: 0, ceiling: 4.0, category: "personnel",
    door: { x: 100, z: -394.6, width: 3 },
    description: "Two-bed ward, treatment room and a small pharmacy store.",
  },
  {
    id: "pers-training",
    name: "Training & Briefing Room",
    x0: 124, x1: 150, z0: -424, z1: -394.6,
    floor: 0, ceiling: 5.2, category: "personnel",
    door: { x: 136, z: -394.6, width: 3.6 },
    description: "Tiered instruction room, blackboard wall and film projector cabinet.",
  },

  // Restricted archive (fictional)
  {
    id: "archive-ramp",
    name: "Archive Incline",
    x0: -140, x1: -110, z0: -354, z1: -326.6,
    floor: -6, ceiling: 5, category: "archive",
    door: { x: -125, z: -326.6, width: 5 },
    description: "Reinforced inclined passage descending to the vault level.",
  },
  {
    id: "archive-hall",
    name: "Restricted Documentation Vault",
    cyrillicName: "ARHIV",
    x0: -178, x1: -96, z0: -402, z1: -354.6,
    floor: -6, ceiling: 5.6, category: "archive",
    door: { x: -140, z: -354.6, width: 4 },
    description:
      "Fictional classified records annex: steel shelving, film canisters and a decommissioned signals monitoring suite.",
    investigationAnchorId: "anchor-archive",
  },
  {
    id: "archive-control",
    name: "Monitored Control Room",
    x0: -96, x1: -54, z0: -400, z1: -362,
    floor: -6, ceiling: 4.4, category: "archive",
    door: { x: -96, z: -382, width: 3 },
    description: "Small control room overlooking the vault through a glazed partition.",
  },

  // Surface compound
  {
    id: "guardhouse",
    name: "Guardhouse",
    x0: -244, x1: -218, z0: 196, z1: 220,
    floor: 0, ceiling: 4.2, category: "surface",
    door: { x: -231, z: 194, width: 3 },
    description: "Vehicle checkpoint, pass desk and a two-cell detention room.",
    investigationAnchorId: "anchor-guardhouse",
  },
  {
    id: "barracks-admin",
    name: "Compound Administration",
    x0: -212, x1: -176, z0: 200, z1: 232,
    floor: 0, ceiling: 4.4, category: "surface",
    door: { x: -194, z: 234, width: 3 },
    description: "Orderly room, pay office and battalion stores.",
  },
  {
    id: "barracks-block",
    name: "Barracks Block 1",
    x0: -168, x1: -124, z0: 200, z1: 236,
    floor: 0, ceiling: 4.2, category: "surface",
    door: { x: -146, z: 238, width: 3.4 },
    description: "Two-storey accommodation block, external stair and drying rooms.",
  },
  {
    id: "vehicle-workshop",
    name: "Vehicle Workshop",
    x0: -212, x1: -170, z0: 148, z1: 182,
    floor: 0, ceiling: 6, category: "surface",
    door: { x: -191, z: 184, width: 7 },
    description: "Two inspection pits, gantry, tyre press and a parts counter.",
  },
  {
    id: "airfield-ops",
    name: "Airfield Operations Office",
    x0: 196, x1: 236, z0: 176, z1: 204,
    floor: 0, ceiling: 4.4, category: "surface",
    door: { x: 216, z: 206, width: 3 },
    description: "Flight planning, met office, duty controller and a movement register.",
    investigationAnchorId: "anchor-airfield-ops",
  },
  {
    id: "radar-tech",
    name: "Radar Control Building",
    x0: 286, x1: 326, z0: 94, z1: 126,
    floor: 18, ceiling: 22.5, category: "surface",
    door: { x: 306, z: 128, width: 3 },
    description: "Plotting room, transmitter hall and a roof-mounted search radar.",
  },
];

export const ROOM_BY_ID: Record<string, KamenRoom> = Object.fromEntries(
  ROOMS.map((r) => [r.id, r]),
);

/* ------------------------------------------------------------------ */
/* Ground sampling                                                     */
/* ------------------------------------------------------------------ */

function inRect(x: number, x0: number, x1: number, z: number, z0: number, z1: number) {
  return x >= x0 && x <= x1 && z >= z0 && z <= z1;
}

/** Archive incline profile: z -354 (-6) .. -330 (0). */
export function archiveRampHeight(z: number): number {
  const t = Math.max(0, Math.min(1, (z + 354) / 24));
  return -6 + t * 6;
}

/** Radar access ramp: z 210 (0) .. 146 (18). */
export function radarStairHeight(z: number): number {
  const t = Math.max(0, Math.min(1, (210 - z) / 64));
  return t * RADAR_TERRACE.y;
}

export function kamenFloorHeight(x: number, z: number, _fromY?: number): number {
  // Archive level & its incline
  if (inRect(x, -178, -96, z, -402, -354)) return -6;
  if (inRect(x, -140, -110, z, -354, -326.6)) return archiveRampHeight(z);
  if (inRect(x, -96, -54, z, -400, -362)) return -6;

  // Radar terrace and rock-cut stair
  if (
    inRect(x, RADAR_TERRACE.x - RADAR_TERRACE.width / 2, RADAR_TERRACE.x + RADAR_TERRACE.width / 2,
      z, RADAR_TERRACE.z - RADAR_TERRACE.depth / 2, RADAR_TERRACE.z + RADAR_TERRACE.depth / 2)
  ) return RADAR_TERRACE.y;
  if (inRect(x, RADAR_STAIR.x - RADAR_STAIR.width / 2, RADAR_STAIR.x + RADAR_STAIR.width / 2,
    z, RADAR_STAIR.z1, RADAR_STAIR.z0)) return radarStairHeight(z);

  return 0;
}

/** True when the point lies inside the constructed interior volume. */
export function isUnderground(x: number, z: number): boolean {
  if (z > -30) return false;
  for (const t of ENTRY_TUNNELS) {
    if (inRect(x, t.x0, t.x1, z, t.z0, t.z1)) return true;
  }
  for (const g of GALLERIES) {
    if (inRect(x, g.x0, g.x1, z, g.z0, g.z1)) return true;
  }
  for (const r of ROOMS) {
    if (r.category === "surface") continue;
    if (inRect(x, r.x0, r.x1, z, r.z0, r.z1)) return true;
  }
  return false;
}

export function zoneLabel(x: number, z: number, y: number): string {
  if (y < -3) return "Archive Vault · −6.00";
  const room = ROOMS.find(
    (r) => r.category !== "surface" && inRect(x, r.x0, r.x1, z, r.z0, r.z1),
  );
  if (room) return room.name;
  for (const g of GALLERIES) {
    if (inRect(x, g.x0, g.x1, z, g.z0, g.z1)) return g.name;
  }
  for (const t of ENTRY_TUNNELS) {
    if (inRect(x, t.x0, t.x1, z, t.z0, t.z1)) {
      const p = PORTALS.find((p) => `tunnel-${p.id}` === t.id);
      return p ? p.name : "Aircraft Tunnel";
    }
  }
  if (y > 12) return "Radar Installation · +18.00";
  if (x < -100 && z > 140) return "Barracks Compound";
  return "Airfield Apron";
}

/* ------------------------------------------------------------------ */
/* Collision                                                           */
/* ------------------------------------------------------------------ */

export interface WallBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
}

const walls: WallBox[] = [];
const pushWall = (minX: number, maxX: number, minZ: number, maxZ: number, maxY = 30) =>
  walls.push({ minX, maxX, minZ, maxZ, minY: -20, maxY });

/** Escarpment: solid rock between and above the portal mouths. */
{
  const edges: number[] = [];
  const sorted = [...PORTALS].sort((a, b) => a.x - b.x);
  let cursor: number = -480;
  for (const p of sorted) {
    edges.push(cursor, p.x - p.width / 2);
    cursor = p.x + p.width / 2;
  }
  edges.push(cursor, 480);
  // Rock piers between portals, full height; the doorway gap stays open.
  for (let i = 0; i < edges.length; i += 2) {
    pushWall(edges[i], edges[i + 1], -46, -30, 60);
  }
}

// Portal D was sealed from the inside: its blast doors are a real barrier.
{
  const sealed = PORTALS.find((p) => p.doorState === "closed");
  if (sealed) {
    pushWall(
      sealed.x - sealed.width / 2,
      sealed.x + sealed.width / 2,
      -39.4,
      -37.4,
      sealed.height,
    );
  }
}

/** Tunnel side walls. */
for (const t of ENTRY_TUNNELS) {
  pushWall(t.x0 - 2.2, t.x0, t.z0, t.z1, t.crown);
  pushWall(t.x1, t.x1 + 2.2, t.z0, t.z1, t.crown);
}
/** Close the north end of each tunnel where it meets the main gallery. */
for (const t of ENTRY_TUNNELS) {
  const g = GALLERIES[0];
  pushWall(t.x0, t.x0, -160, -159);
  // openings into the main gallery are handled by the gallery walls below
  void g;
}

/** Gallery side walls, with openings left at each junction. */
{
  const openingsFor = (g: GalleryDef): Array<[number, number]> => {
    const list: Array<[number, number]> = [];
    if (g.id === "gallery-main") {
      for (const t of ENTRY_TUNNELS) list.push([t.x0, t.x1]);
      list.push([82, 118]); // east cross gallery
      list.push([-118, -82]); // west cross gallery
      list.push([-214, -208]); // factory access
      list.push([208, 214]); // maintenance access
    }
    if (g.id === "gallery-north") {
      list.push([-112, -88]);
      list.push([88, 112]);
      list.push([-64, -20]); // command
      list.push([44, 148]); // personnel corridor
      list.push([-140, -110]); // archive incline
    }
    return list;
  };

  for (const g of GALLERIES) {
    const openings = openingsFor(g);
    const segments: Array<[number, number]> = [];
    if (g.axis === "ew") {
      let cursor: number = g.x0;
      const sorted = openings.sort((a, b) => a[0] - b[0]);
      for (const [o0, o1] of sorted) {
        if (o0 > cursor) segments.push([cursor, o0]);
        cursor = Math.max(cursor, o1);
      }
      if (cursor < g.x1) segments.push([cursor, g.x1]);
      for (const [s0, s1] of segments) {
        pushWall(s0, s1, g.z0 - 2.2, g.z0, g.crown);
        pushWall(s0, s1, g.z1, g.z1 + 2.2, g.crown);
      }
      // End walls, except where a cross gallery joins
      if (g.id === "gallery-main") {
        pushWall(g.x0 - 2.4, g.x0, g.z0, g.z1, g.crown);
        pushWall(g.x1, g.x1 + 2.4, g.z0, g.z1, g.crown);
      }
    } else {
      let cursor: number = g.z0;
      const sorted = openings.sort((a, b) => a[0] - b[0]);
      for (const [o0, o1] of sorted) {
        if (o0 > cursor) segments.push([cursor, o0]);
        cursor = Math.max(cursor, o1);
      }
      if (cursor < g.z1) segments.push([cursor, g.z1]);
      for (const [s0, s1] of segments) {
        pushWall(g.x0 - 2.2, g.x0, s0, s1, g.crown);
        pushWall(g.x1, g.x1 + 2.2, s0, s1, g.crown);
      }
    }
  }
}

/** Room walls with a single doorway. */
for (const r of ROOMS) {
  if (!r.door) {
    pushWall(r.x0 - 1, r.x0, r.z0, r.z1, r.ceiling);
    pushWall(r.x1, r.x1 + 1, r.z0, r.z1, r.ceiling);
    pushWall(r.x0, r.x1, r.z0 - 1, r.z0, r.ceiling);
    pushWall(r.x0, r.x1, r.z1, r.z1 + 1, r.ceiling);
    continue;
  }
  pushWall(r.x0 - 1, r.x0, r.z0, r.z1, r.ceiling);
  pushWall(r.x1, r.x1 + 1, r.z0, r.z1, r.ceiling);
  // doors sit on the z0 or z1 face
  const onNorthFace = Math.abs(r.door.z - r.z0) < Math.abs(r.door.z - r.z1);
  const faceZ = onNorthFace ? r.z0 : r.z1;
  const half = r.door.width / 2;
  const doorX0 = r.door.x - half;
  const doorX1 = r.door.x + half;
  if (onNorthFace) {
    pushWall(r.x0, doorX0, faceZ - 1, faceZ, r.ceiling);
    pushWall(doorX1, r.x1, faceZ - 1, faceZ, r.ceiling);
    pushWall(r.x0, r.x1, r.z1, r.z1 + 1, r.ceiling);
  } else {
    pushWall(r.x0, doorX0, faceZ, faceZ + 1, r.ceiling);
    pushWall(doorX1, r.x1, faceZ, faceZ + 1, r.ceiling);
    pushWall(r.x0, r.x1, r.z0 - 1, r.z0, r.ceiling);
  }
}

/** Radar ramp retaining walls and terrace parapets. */
{
  const s = RADAR_STAIR;
  pushWall(s.x - s.width / 2 - 1.8, s.x - s.width / 2, s.z1, s.z0, 22);
  pushWall(s.x + s.width / 2, s.x + s.width / 2 + 1.8, s.z1, s.z0, 22);
  const t = RADAR_TERRACE;
  pushWall(t.x - t.width / 2 - 1, t.x - t.width / 2, t.z - t.depth / 2, t.z + t.depth / 2, 23);
  pushWall(t.x + t.width / 2, t.x + t.width / 2 + 1, t.z - t.depth / 2, t.z + t.depth / 2, 23);
  pushWall(t.x - t.width / 2, t.x + t.width / 2, t.z - t.depth / 2 - 1, t.z - t.depth / 2, 23);
}

export const KAMEN_WALLS: readonly WallBox[] = walls;

export function resolveKamenCollision(
  x: number,
  z: number,
  feetY: number,
  radius = 0.38,
): { x: number; z: number } {
  let px = x;
  let pz = z;
  for (let pass = 0; pass < 2; pass++) {
    for (const w of KAMEN_WALLS) {
      if (feetY < w.minY || feetY > w.maxY - 0.4) continue;
      const nearestX = Math.max(w.minX, Math.min(px, w.maxX));
      const nearestZ = Math.max(w.minZ, Math.min(pz, w.maxZ));
      const dx = px - nearestX;
      const dz = pz - nearestZ;
      const d2 = dx * dx + dz * dz;
      if (d2 >= radius * radius) continue;
      if (d2 > 1e-6) {
        const d = Math.sqrt(d2);
        px = nearestX + (dx / d) * radius;
        pz = nearestZ + (dz / d) * radius;
      } else {
        // centre inside the box: push out along the shallowest face
        const toLeft = px - w.minX;
        const toRight = w.maxX - px;
        const toFront = pz - w.minZ;
        const toBack = w.maxZ - pz;
        const m = Math.min(toLeft, toRight, toFront, toBack);
        if (m === toLeft) px = w.minX - radius;
        else if (m === toRight) px = w.maxX + radius;
        else if (m === toFront) pz = w.minZ - radius;
        else pz = w.maxZ + radius;
      }
    }
  }
  return { x: px, z: pz };
}
