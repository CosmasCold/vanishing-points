/** Metres; X along the ESE street grid (~22° south of east), Z SSW.
 * Local origin near 22°14′26″S, 118°20′12″E.
 * Map-derived street topology; building sites are explicitly reconstructions,
 * not cadastral coordinates. See the research dossier before moving landmarks. */
export type Point = readonly [number, number];
export interface Road {
  name: string;
  points: readonly Point[];
  width: number;
}
export const ROADS: readonly Road[] = [
  {
    name: "Munjina Road · arrival",
    points: [
      [620, -160],
      [460, -220],
      [240, -220],
      [0, -220],
    ],
    width: 8,
  },
  {
    name: "Town centre cross street",
    points: [
      [-240, 0],
      [260, 0],
    ],
    width: 8,
  },
  {
    name: "Beasley Street",
    points: [
      [-240, -110],
      [240, -110],
    ],
    width: 7,
  },
  {
    name: "Carey Street",
    points: [
      [-240, -220],
      [0, -220],
    ],
    width: 7,
  },
  {
    name: "Second Avenue",
    points: [
      [0, -285],
      [0, 160],
    ],
    width: 8,
  },
  {
    name: "Bolitho Road · gorge approach",
    points: [
      [0, 160],
      [65, 280],
      [100, 480],
      [90, 740],
    ],
    width: 6,
  },
  {
    name: "Third Avenue",
    points: [
      [-145, -240],
      [-145, 100],
    ],
    width: 6,
  },
  {
    name: "First Avenue",
    points: [
      [145, -220],
      [145, 90],
    ],
    width: 6,
  },
];
export function segmentDistance(x: number, z: number, a: Point, b: Point) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1];
  const t = Math.max(
    0,
    Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)),
  );
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
}
export function roadDistance(x: number, z: number) {
  let d = Infinity;
  for (const r of ROADS)
    for (let i = 1; i < r.points.length; i++)
      d = Math.min(
        d,
        segmentDistance(x, z, r.points[i - 1], r.points[i]) - r.width / 2,
      );
  return d;
}
export interface Structure {
  id: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  kind: "house" | "postal" | "civic" | "shed" | "pad";
}
export const STRUCTURES: readonly Structure[] = [
  {
    id: "postal",
    x: 42,
    z: -27,
    width: 11,
    depth: 9,
    height: 2.8,
    kind: "postal",
  },
  {
    id: "civic",
    x: -47,
    z: 30,
    width: 15,
    depth: 10,
    height: 2.9,
    kind: "civic",
  },
  ...[-205, -100, -45, 55, 205].map((x, i) => ({
    id: `house-${i}`,
    x,
    z: i % 2 ? -143 : -76,
    width: 9 + (i % 3),
    depth: 10,
    height: 2.7,
    kind: "house" as const,
  })),
  {
    id: "house-5",
    x: 202,
    z: 35,
    width: 11,
    depth: 10,
    height: 2.7,
    kind: "house",
  },
  {
    id: "workshop",
    x: -210,
    z: 73,
    width: 15,
    depth: 24,
    height: 4.5,
    kind: "shed",
  },
  ...[-205, -95, -40, 50, 105, 205].map((x, i) => ({
    id: `foundation-${i}`,
    x,
    z: i % 2 ? -190 : 70,
    width: 11,
    depth: 13,
    height: 0,
    kind: "pad" as const,
  })),
];
export interface Landmark {
  id: string;
  letter: string;
  name: string;
  position: Point;
  classification: string;
  description: string;
}
export const LANDMARKS: readonly Landmark[] = [
  {
    id: "wit-arrival",
    letter: "A",
    name: "Arrival road",
    position: [225, -220],
    classification: "Reconstructed arrival",
    description:
      "Munjina Road approaches the northern edge of the former grid from the east. The local road network is simplified from the published town plan; this field arrival is a game placement.",
  },
  {
    id: "wit-erased-sign",
    letter: "B",
    name: "Painted town sign",
    position: [190, -210],
    classification: "Fictional investigative surface",
    description:
      "Multiple paint layers obscure a former place name. EXAMINE → RECOVER → RECONSTRUCT → INTERPRET. Recovery is reserved for the later investigation.",
  },
  {
    id: "wit-postal-remnant",
    letter: "C",
    name: "Postal fixture",
    position: [42, -20.8],
    classification: "Plausible reconstruction",
    description:
      "Postal service is historically documented. This closed fixture and its exact placement are reconstructed; the erased identifier is fictional.",
  },
  {
    id: "wit-civic-remnant",
    letter: "D",
    name: "Civic remnant",
    position: [-47, 22.8],
    classification: "Plausible reconstruction",
    description:
      "A surviving wall and foundation represent the former civic fabric. This footprint is not a verified municipal office site.",
  },
  {
    id: "wit-uv-surface",
    letter: "E",
    name: "Seal examination surface",
    position: [-42, 24.7],
    classification: "Fictional investigation placeholder",
    description:
      "An unlit, overpainted panel reserved for future ultraviolet examination of the municipal seal. No evidence has been recovered yet.",
  },
  {
    id: "wit-mine-view",
    letter: "F",
    name: "Gorge / mining viewpoint",
    position: [92, 455],
    classification: "Geographic reconstruction",
    description:
      "View south toward the former mining landscape in Wittenoom Gorge. Mining ended in 1966. Distant shed and spoil massing indicate its former scale, not an operating mine. The controlled field route ends here.",
  },
  {
    id: "wit-return",
    letter: "G",
    name: "Return to the Archive",
    position: [220, -226],
    classification: "Archive field connection",
    description:
      "Close the field connection and return to the Archive. Case progress is retained.",
  },
];
const smooth = (a: number, b: number, t: number) => {
  const q = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return q * q * (3 - 2 * q);
};
export function baseHeight(x: number, z: number) {
  const drainage =
    -1.7 * Math.exp(-Math.pow((x - 300 - 35 * Math.sin(z * 0.006)) / 24, 2));
  const plain =
    0.0009 * z +
    1.3 * Math.sin(x * 0.003) * Math.sin(z * 0.004) +
    0.16 * Math.sin(x * 0.047) * Math.sin(z * 0.036);
  // Broad Hamersley escarpment, ~244m relief; gorge incises it south of town.
  const front = 850 + 85 * Math.sin(x * 0.0017) + 28 * Math.sin(x * 0.007);
  const ramp = smooth(front, front + 520, z);
  const shelves =
    165 * ramp +
    52 * smooth(front + 100, front + 180, z) +
    27 * smooth(front + 350, front + 420, z);
  const gorgeX = 110 + 35 * Math.sin(z * 0.0014);
  const gorge = 1 - 0.91 * Math.exp(-Math.pow((x - gorgeX) / 145, 4));
  const summit = (12 * Math.sin(x * 0.006) + 8 * Math.sin(z * 0.009)) * ramp;
  const viewpointRise =
    18 * Math.exp(-Math.pow((x - 100) / 95, 2) - Math.pow((z - 455) / 110, 2));
  return plain + drainage + (shelves + summit) * gorge + viewpointRise;
}
export function groundHeight(x: number, z: number) {
  let h = baseHeight(x, z);
  // Smoothly grade each site into its surroundings; foundations meet the terrain.
  for (const s of STRUCTURES) {
    const d = Math.max(
      Math.abs(x - s.x) - s.width / 2 - 1,
      Math.abs(z - s.z) - s.depth / 2 - 2,
    );
    if (d < 5) h += (baseHeight(s.x, s.z) - h) * (1 - smooth(0, 5, d));
  }
  const road = roadDistance(x, z);
  if (road < 2)
    h +=
      (Math.round(baseHeight(x, z) * 4) / 4 - h) *
      0.5 *
      (1 - smooth(0, 2, road));
  return h;
}
export interface GroundCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}
/** Indicative disused industrial massing, not surveyed original footprints. */
export const MINE_BUILDINGS = [
  [120, 2450],
  [135, 2500],
] as const;
export const COLLIDERS: GroundCollider[] = STRUCTURES.filter(
  (s) => s.kind !== "pad",
).flatMap((s) => {
  const a = s.x - s.width / 2,
    b = s.x + s.width / 2,
    c = s.z - s.depth / 2,
    d = s.z + s.depth / 2;
  if (s.kind === "civic")
    return [
      { minX: a, maxX: b, minZ: d - 0.25, maxZ: d },
      { minX: a, maxX: a + 0.25, minZ: c, maxZ: d },
    ];
  return [{ minX: a, maxX: b, minZ: c, maxZ: d }];
});
// Physical barriers at the controlled gorge viewpoint, not an invisible wall.
COLLIDERS.push({ minX: 76, maxX: 113, minZ: 473, maxZ: 473.35 });
for (const s of STRUCTURES.filter(
  (s) => s.kind !== "pad" && s.kind !== "civic",
))
  for (const dx of [-s.width / 2, 0, s.width / 2])
    COLLIDERS.push({
      minX: s.x + dx - 0.05,
      maxX: s.x + dx + 0.05,
      minZ: s.z - s.depth / 2 - 2.35,
      maxZ: s.z - s.depth / 2 - 2.25,
    });
COLLIDERS.push(
  { minX: 41.67, maxX: 42.33, minZ: -21, maxZ: -20.6 },
  { minX: -42.43, maxX: -41.57, minZ: 24.6, maxZ: 24.8 },
);
export const SPAWN = { x: 225, z: -220, yaw: Math.PI / 2, pitch: 0 };
export const WALK_BOUNDS = { minX: -650, maxX: 650, minZ: -600, maxZ: 475 };
