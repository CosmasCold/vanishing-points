import { SEDLEC_SITE } from './sedlecSurveyData';

/** Metres. Lower ossuary floor is Y=0; +X is liturgical east, -Z north.
 * Horizontal extents are derived from the registered outline and the published
 * lower-chapel plan. Heights remain photographic estimates, not survey values.
 */
const outline = SEDLEC_SITE.churchOutline;
const west = Math.min(...outline.map(([x]) => x));
const east = Math.max(...outline.map(([x]) => x));
const north = Math.min(...outline.map(([, z]) => z));
const south = Math.max(...outline.map(([, z]) => z));

export const SEDLEC_CANON = {
  outer: { west: -12.1, east: 11.9, north: -11.9, south: 11.9 },
  inner: { west: -10.45, east: 10.45, north: -10.35, south: 10.35 },
  vestibule: { west: -19.7, east: -12.1, north: -3.1, south: 3.1 },
  bayCenters: [-6.95, 0, 6.95] as const,
  pierCenters: [-3.48, 3.48] as const,
  lowerFloor: 0,
  cemeteryGround: 2.89,
  lowerSpring: 2.85,
  lowerApex: 5.28,
  upperFloor: 5.65,
  upperEave: 13.98,
  roofRidge: 18.15,
  westTowerTip: 22.1,
  // A 2013 entrance descent. The 2025 temporary wooden stairs are excluded.
  descent: { west: -19.35, east: -10.7, steps: 17, rise: 0.17, tread: 0.51, width: 2.5 },
  // Both historic flank stairs: nineteen risers are documented; their run and
  // elevations are fitted to the existing shared datum, not measured survey data.
  upperStair: { west: -19.7, east: -13.43, base: 2.96, steps: 19, rise: (5.65-2.96)/19, tread: 0.33 },
  surveyBounds: { west, east, north, south },
} as const;

/** Disjoint finish patches at the same upper floor datum. Stone stair landings
 * replace, rather than cover, the vestibule brick floor in their footprint. */
export const SEDLEC_UPPER_FLOOR_PATCHES:{minX:number;maxX:number;minZ:number;maxZ:number;finish:'floor'|'ashlar'}[]=[
  {minX:-13.35,maxX:-7.15,minZ:-3.06,maxZ:3.06,finish:'floor'},
  {minX:-8.94,maxX:-7.15,minZ:-4.80,maxZ:-3.06,finish:'floor'},
  {minX:-8.94,maxX:-7.15,minZ:3.06,maxZ:4.80,finish:'floor'},
  {minX:SEDLEC_CANON.upperStair.east,maxX:-8.94,minZ:-5.22,maxZ:-3.06,finish:'ashlar'},
  {minX:SEDLEC_CANON.upperStair.east,maxX:-8.94,minZ:3.06,maxZ:5.22,finish:'ashlar'},
  {minX:-7.15,maxX:4.35,minZ:-4.5,maxZ:4.5,finish:'floor'},
  {minX:4.35,maxX:11.35,minZ:-3.9,maxZ:3.9,finish:'floor'},
];

export const SEDLEC_REFERENCE_VIEWS = {
  front: { position: [-29, 7.4, 0] as const, target: [-3, 9, 0] as const, fov: 48 },
  frontQuarter: { position: [-31, 10, 25] as const, target: [0, 10, 0] as const, fov: 52 },
  side: { position: [0, 10, 36] as const, target: [0, 10, 0] as const, fov: 49 },
  rear: { position: [33, 9, 0] as const, target: [0, 9, 0] as const, fov: 49 },
  cemetery: { position: [-39, 11, 32] as const, target: [0, 9, 0] as const, fov: 55 },
} as const;
