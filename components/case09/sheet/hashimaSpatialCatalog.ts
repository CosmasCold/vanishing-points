// Centralized Spatial Reconnaissance Catalog for Hashima Island (Case 09)
// Grounded strictly in actual scene geometry, SURVEY_BUILDINGS, and reconstructed colliery structures.

export type Point = readonly [number, number];

export interface CatalogBuilding {
  id: string;
  sourceId: string;
  numberLabel: string;
  title: string;
  japaneseName: string;
  yearBuilt: string;
  category: "residential" | "industrial" | "civic" | "administrative" | "service";
  structureType: string;
  floors: number;
  accessibleFloors: readonly number[];
  baseY: number;
  roofY: number;
  portals: readonly { id: string; name: string; x: number; z: number; floor: number; type: "ground" | "skybridge" | "gallery" }[];
  connections: readonly string[];
  historicalRole: string;
  surveyCondition: string;
  centroid: Point;
  width: number;
  depth: number;
  isRuined: boolean;
  hasAccessibleInterior: boolean;
  footprint: readonly Point[];
  holes: readonly (readonly Point[])[];
}

export interface ReconstructedCoastalFeature {
  id: string;
  sourceId: string;
  label: string;
  japaneseName: string;
  category: "industrial" | "dock" | "conveyor" | "defence";
  baseY: number;
  height: number;
  footprint: readonly Point[];
  description: string;
  accessible: boolean;
}

export interface CirculationRoute {
  id: string;
  name: string;
  japaneseName: string;
  type: "flight" | "landing" | "skybridge" | "promenade" | "rubble";
  from: Point;
  to: Point;
  y0: number;
  y1: number;
  width: number;
  steps?: number;
  connectedBuildings?: readonly string[];
  description: string;
}

export interface RetainingWallFeature {
  id: string;
  x: number;
  z: number;
  sx: number;
  sz: number;
  bottom: number;
  top: number;
  material: "ishigaki" | "concrete";
  label: string;
}

export interface TopoContour {
  elevation: number;
  paths: readonly string[];
  label: string;
}

export interface InvestigationSpot {
  id: string;
  name: string;
  x: number;
  z: number;
  y: number;
  type: "spawn" | "lamp" | "landmark";
  description: string;
}

// 1. TOPOGRAPHIC CONTOUR VECTORS (Calculated directly from rockHeight)
export const TOPO_CONTOURS: readonly TopoContour[] = [
  {
    "elevation": 8,
    "paths": [
      "M7.5,106.2 L5.0,106.1 L2.5,106.1 L0.0,106.4 L-2.5,105.9 L-4.1,105.0 L-5.0,104.5 L-7.5,104.0 L-10.0,106.1 L-11.4,107.5 L-12.5,108.5 L-15.0,106.0 L-16.0,102.5 L-17.5,101.0 L-18.5,97.5 L-20.0,96.0 L-21.0,92.5 L-20.0,91.0 L-20.0,87.5 L-22.2,85.0 L-23.8,82.5 L-24.6,80.0 L-24.9,77.5 L-25.6,75.0 L-26.0,72.5 L-26.2,70.0 L-26.2,67.5 L-26.4,65.0 L-26.2,62.5 L-26.3,60.0 L-26.2,57.5 L-26.0,55.0 L-25.4,52.5 L-25.4,50.0 L-25.0,48.4 L-24.7,45.0 L-24.6,42.5 L-24.8,40.0 L-25.1,37.5 L-25.1,35.0 L-25.0,34.6 L-24.6,32.5 L-27.5,31.7 L-29.0,30.0 L-29.0,27.5 L-29.0,25.0 L-27.5,23.5 L-25.0,23.1 L-23.1,22.5 L-22.7,20.0 L-22.5,19.1 L-22.3,15.0 L-21.7,12.5 L-21.5,10.0 L-21.4,7.5 L-21.5,5.0 L-21.0,2.5 L-20.9,0.0 L-20.6,-2.5 L-20.2,-5.0 L-20.2,-7.5 L-20.6,-10.0 L-20.4,-12.5 L-20.0,-14.2 L-19.2,-17.5 L-17.5,-19.1 L-17.2,-22.5 L-19.4,-25.0 L-19.5,-27.5 L-21.8,-30.0 L-20.0,-32.1 L-17.5,-34.9 L-15.5,-35.0 L-15.1,-37.5 L-15.0,-37.5 L-12.5,-39.2 L-10.0,-41.5 L-7.5,-43.4 L-6.4,-47.5 L-6.7,-50.0 L-6.9,-52.5 L-7.5,-54.4 L-10.0,-55.9 L-12.5,-55.9 L-13.9,-57.5 L-14.3,-60.0 L-15.0,-62.3 L-16.6,-65.0 L-16.9,-67.5 L-18.3,-70.0 L-17.5,-70.9 L-16.9,-75.0 L-17.4,-77.5 L-18.8,-80.0 L-19.1,-82.5 L-19.5,-85.0 L-19.5,-87.5 L-19.3,-90.0 L-18.6,-92.5 L-17.5,-94.2 L-15.0,-96.2 L-14.5,-100.0 L-14.2,-102.5 L-12.8,-105.0 L-12.5,-105.3 L-10.9,-107.5 L-10.0,-108.3 L-9.1,-110.0 L-7.5,-111.3 L-5.0,-111.4 L-2.9,-110.0 L-2.5,-109.4 L0.0,-108.1 L2.0,-107.5 L2.5,-107.4 L5.0,-106.2 L7.2,-105.0 L7.5,-104.7 L9.5,-102.5 L10.0,-101.1 L10.5,-100.0 L11.5,-97.5 L12.2,-95.0 L12.5,-94.6 L13.7,-92.5 L15.0,-90.4 L15.2,-90.0 L16.8,-87.5 L17.5,-85.6 L17.7,-85.0 L18.2,-82.5 L19.0,-80.0 L19.1,-77.5 L19.6,-75.0 L20.0,-74.2 L21.1,-72.5 L22.2,-70.0 L22.5,-69.3 L23.4,-67.5 L24.6,-65.0 L25.0,-63.6 L25.3,-62.5 L25.8,-60.0 L26.1,-57.5 L26.6,-55.0 L26.4,-52.5 L26.6,-50.0 L27.0,-47.5 L27.5,-45.3 L27.6,-45.0 L27.9,-42.5 L28.5,-40.0 L29.0,-37.5 L28.6,-35.0 L28.4,-32.5 L29.0,-30.0 L29.1,-27.5 L29.5,-25.0 L29.6,-22.5 L29.8,-20.0 L30.0,-17.7 L30.0,-17.5 L30.1,-15.0 L30.5,-12.5 L30.5,-10.0 L30.0,-7.7 L29.9,-7.5 L29.6,-5.0 L29.6,-2.5 L29.6,0.0 L29.5,2.5 L29.3,5.0 L29.5,7.5 L28.9,10.0 L28.5,12.5 L28.4,15.0 L28.1,17.5 L27.7,20.0 L27.1,22.5 L26.6,25.0 L26.1,27.5 L25.4,30.0 L25.3,32.5 L25.4,35.0 L26.0,37.5 L25.9,40.0 L25.0,41.9 L24.3,42.5 L22.5,43.5 L21.9,45.0 L21.5,47.5 L21.7,50.0 L22.5,51.2 L24.0,52.5 L25.0,53.3 L27.5,54.3 L28.1,55.0 L30.0,57.2 L30.3,57.5 L32.0,60.0 L32.5,61.0 L33.3,62.5 L33.7,65.0 L33.4,67.5 L33.3,70.0 L33.0,72.5 L33.3,75.0 L33.3,77.5 L32.5,80.0 L32.2,82.5 L31.4,85.0 L30.0,87.2 L29.8,87.5 L28.4,90.0 L27.5,91.7 L27.1,92.5 L25.8,95.0 L25.1,97.5 L22.5,99.7 L22.0,100.0 L20.0,101.2 L18.1,102.5 L15.0,103.9 L12.5,104.7 L11.6,105.0 L7.5,106.2",
      "M-10.0,-41.5 L-8.6,-42.5 L-6.5,-45.0",
      "M-16.9,-67.5 L-17.5,-69.1 L-17.0,-72.5",
      "M-17.5,-94.2 L-15.9,-95.0 L-14.8,-97.5"
    ],
    "label": "+8m Sea Slopes & Retaining Toe"
  },
  {
    "elevation": 14,
    "paths": [
      "M-9.0,-40.0 L-9.0,-37.5 L-8.9,-35.0 L-10.0,-32.1 L-13.5,-32.5 L-13.5,-32.5 L-15.0,-33.7 L-18.5,-32.5 L-18.5,-32.5 L-20.0,-31.0 L-20.0,-29.1 L-18.4,-27.5 L-17.5,-24.0 L-16.0,-22.5 L-16.1,-20.0 L-16.3,-17.5 L-13.8,-15.0 L-15.0,-11.6 L-16.7,-10.0 L-17.0,-7.5 L-16.2,-5.0 L-15.2,-2.5 L-15.9,0.0 L-15.8,2.5 L-16.6,5.0 L-16.8,7.5 L-16.9,10.0 L-17.5,12.7 L-20.7,15.0 L-20.7,15.0 L-20.7,17.5 L-20.8,20.0 L-20.8,22.5 L-20.0,25.6 L-21.9,27.5 L-22.1,30.0 L-20.5,32.5 L-21.2,35.0 L-21.1,37.5 L-20.9,40.0 L-20.9,42.5 L-21.2,45.0 L-21.2,47.5 L-21.6,50.0 L-21.2,52.5 L-21.6,55.0 L-22.1,57.5 L-22.5,60.3 L-22.6,62.5 L-22.8,65.0 L-22.2,67.5 L-21.7,70.0 L-21.4,72.5 L-21.0,75.0 L-21.5,77.5 L-21.4,80.0 L-20.0,83.2 L-17.5,85.7 L-14.9,87.5 L-12.1,90.0 L-10.0,91.7 L-7.5,93.4 L-4.9,95.0 L-3.2,97.5 L-2.1,100.0 L-1.9,102.5 L0.0,102.9 L2.5,103.0 L5.0,103.2 L8.9,102.5 L7.5,103.0 L10.0,102.1 L12.5,101.1 L15.0,100.4 L17.5,99.0 L19.0,97.5 L19.0,97.5 L21.5,95.0 L22.0,92.5 L22.0,92.5 L24.4,90.0 L24.4,90.0 L26.4,87.5 L27.5,85.3 L28.7,82.5 L29.1,80.0 L29.1,80.0 L30.5,77.5 L30.0,75.6 L29.6,72.5 L30.0,70.0 L30.6,67.5 L30.4,65.0 L30.0,62.6 L28.7,60.0 L27.5,57.7 L25.0,56.2 L23.6,55.0 L21.0,52.5 L20.0,50.7 L19.1,47.5 L19.5,45.0 L19.1,42.5 L19.1,40.0 L20.0,38.1 L22.0,35.0 L22.5,32.9 L22.9,30.0 L23.2,27.5 L23.2,25.0 L22.6,22.5 L22.6,20.0 L22.5,17.5 L22.7,15.0 L22.1,12.5 L20.9,10.0 L20.9,7.5 L22.2,5.0 L22.2,5.0 L23.9,2.5 L24.0,0.0 L24.4,-2.5 L24.8,-5.0 L24.7,-7.5 L25.0,-9.9 L24.8,-12.5 L24.9,-15.0 L24.9,-15.0 L25.4,-17.5 L25.2,-20.0 L25.4,-22.5 L25.0,-24.6 L24.3,-27.5 L23.9,-30.0 L23.2,-32.5 L22.5,-34.5 L21.7,-37.5 L22.1,-40.0 L22.5,-41.9 L22.0,-45.0 L21.6,-47.5 L21.2,-50.0 L21.0,-52.5 L20.6,-55.0 L20.6,-57.5 L20.0,-59.8 L19.7,-62.5 L18.3,-65.0 L16.7,-67.5 L16.2,-70.0 L15.5,-72.5 L14.8,-75.0 L13.7,-77.5 L13.5,-80.0 L12.7,-82.5 L11.2,-85.0 L11.0,-87.5 L10.1,-90.0 L8.0,-92.5 L6.2,-95.0 L5.1,-97.5 L3.4,-100.0 L2.5,-102.5 L0.0,-104.6 L-2.5,-105.6 L-4.5,-105.0 L-7.5,-103.9 L-8.8,-102.5 L-10.0,-100.8 L-10.0,-100.8 L-11.4,-97.5 L-12.0,-95.0 L-12.5,-93.0 L-12.5,-93.0 L-13.3,-90.0 L-14.9,-87.5 L-17.0,-85.0 L-17.3,-82.5 L-17.0,-80.0 L-16.2,-77.5 L-15.9,-75.0 L-15.7,-72.5 L-15.6,-70.0 L-15.5,-67.5 L-15.2,-65.0 L-15.2,-65.0 L-13.8,-62.5 L-13.1,-60.0 L-12.5,-58.2 L-12.5,-58.2 L-10.0,-57.2 L-7.5,-56.1 L-7.5,-56.1 L-6.0,-52.5 L-5.5,-50.0 L-5.5,-50.0 L-4.7,-47.5 L-5.0,-45.0 L-6.7,-42.5 L-9.0,-40.0 L-6.7,-42.5",
      "M-20.0,25.6 L-19.9,25.0 L-20.0,24.9",
      "M-9.4,-2.5 L-10.0,-1.8 L-9.4,-2.5 L-12.5,-2.6 L-14.2,-2.5 L-12.5,-2.0 L-10.0,-1.8",
      "M25.0,-10.0 L25.0,-9.9 L25.0,-10.0",
      "M22.6,-42.5 L22.5,-41.9 L22.6,-42.5"
    ],
    "label": "+14m Lower Residential Terrace"
  },
  {
    "elevation": 20,
    "paths": [
      "M-12.5,22.7 L-10.0,22.0 L-10.0,22.0 L-12.5,22.7 L-15.4,25.0 L-15.4,25.0 L-16.1,27.5 L-16.5,30.0 L-16.8,32.5 L-17.2,35.0 L-17.6,37.5 L-17.6,37.5 L-17.5,40.0 L-17.5,42.9 L-16.2,45.0 L-16.3,47.5 L-17.7,50.0 L-17.7,50.0 L-17.9,52.5 L-17.9,55.0 L-16.6,57.5 L-17.1,60.0 L-17.8,62.5 L-17.8,62.5 L-18.9,65.0 L-18.8,67.5 L-18.5,70.0 L-18.3,72.5 L-17.5,75.3 L-17.0,77.5 L-17.5,80.0 L-16.6,82.5 L-14.0,85.0 L-12.5,86.3 L-10.0,88.5 L-7.5,90.4 L-5.0,91.7 L-2.5,93.6 L-1.0,95.0 L0.4,97.5 L2.5,100.4 L5.0,100.8 L7.6,100.0 L7.5,100.0 L10.0,98.6 L12.5,95.9 L15.0,93.9 L16.8,92.5 L16.8,92.5 L19.8,90.0 L19.8,90.0 L22.5,87.7 L24.0,85.0 L24.4,82.5 L24.3,80.0 L24.3,80.0 L25.4,77.5 L26.2,75.0 L26.1,72.5 L26.7,70.0 L26.2,67.5 L26.9,65.0 L26.7,62.5 L25.0,60.4 L22.5,58.2 L20.0,56.1 L17.5,54.2 L16.0,52.5 L15.1,50.0 L14.3,47.5 L13.7,45.0 L13.5,42.5 L14.0,40.0 L14.6,37.5 L12.5,35.1 L12.3,32.5 L12.3,32.5 L13.2,30.0 L13.4,27.5 L13.6,25.0 L14.1,22.5 L14.6,20.0 L15.0,17.9 L13.6,15.0 L13.3,12.5 L13.2,10.0 L14.0,7.5 L14.0,7.5 L15.8,5.0 L16.5,2.5 L16.2,0.0 L16.4,-2.5 L17.3,-5.0 L17.3,-5.0 L18.1,-7.5 L19.7,-10.0 L19.3,-12.5 L20.0,-15.0 L19.0,-17.5 L19.1,-20.0 L18.3,-22.5 L18.0,-25.0 L16.9,-27.5 L16.8,-30.0 L16.6,-32.5 L15.8,-35.0 L15.5,-37.5 L15.1,-40.0 L14.4,-42.5 L12.8,-45.0 L12.0,-47.5 L11.7,-50.0 L11.6,-52.5 L11.4,-55.0 L11.4,-57.5 L11.5,-60.0 L10.0,-62.2 L9.0,-65.0 L9.8,-67.5 L9.6,-70.0 L9.1,-72.5 L8.7,-75.0 L8.3,-77.5 L8.2,-80.0 L7.1,-82.5 L6.9,-85.0 L6.2,-87.5 L5.0,-89.5 L3.0,-92.5 L0.0,-95.0 L-2.5,-97.3 L-4.5,-97.5 L-5.0,-97.6 L-4.5,-97.5 L-7.5,-96.2 L-7.5,-96.2 L-9.1,-92.5 L-10.4,-90.0 L-9.1,-92.5",
      "M-8.3,22.5 L-7.5,22.6 L-6.2,22.5 L-5.0,22.2 L-3.6,20.0 L-2.5,17.5 L-2.5,17.4 L-2.1,15.0 L-2.0,12.5 L-1.2,10.0 L-0.7,7.5 L-0.3,5.0 L-2.1,2.5 L-3.8,0.0 L-2.9,-2.5 L-2.5,-4.8 L-2.5,-7.5 L-2.2,-10.0 L-2.2,-12.5 L-1.9,-15.0 L-2.4,-17.5 L-2.5,-20.0 L-4.0,-22.5 L-6.2,-25.0 L-6.1,-27.5 L-6.5,-30.0 L-6.3,-32.5 L-6.3,-35.0 L-6.2,-37.5 L-6.1,-40.0 L-5.3,-42.5 L-5.0,-43.0 L-3.6,-45.0 L-3.5,-47.5 L-3.9,-50.0 L-5.0,-51.9 L-5.5,-55.0 L-7.5,-57.5 L-10.0,-59.1 L-12.5,-62.2 L-13.2,-65.0 L-12.7,-67.5 L-12.5,-69.0 L-13.2,-72.5 L-14.5,-75.0 L-14.7,-77.5 L-14.8,-80.0 L-13.8,-82.5 L-12.7,-85.0 L-12.5,-85.2 L-11.5,-87.5 L-10.4,-90.0",
      "M15.0,17.5 L15.0,17.9 L15.0,17.5",
      "M-11.8,-5.0 L-12.5,-4.6 L-15.0,-5.7 L-16.0,-7.5 L-15.3,-10.0 L-15.0,-10.3 L-12.5,-12.2 L-10.3,-10.0 L-10.3,-7.5 L-11.8,-5.0 L-13.4,-5.0",
      "M-12.5,-69.0 L-12.4,-70.0 L-12.5,-70.4"
    ],
    "label": "+20m Mid Hillside Terrace"
  },
  {
    "elevation": 26,
    "paths": [
      "M7.5,93.7 L5.6,95.0 L5.0,96.1 L2.5,93.7 L0.3,92.5 L-2.5,90.3 L-5.0,89.0 L-7.5,87.6 L-9.9,85.0 L-9.7,82.5 L-9.0,80.0 L-9.5,77.5 L-9.7,75.0 L-11.0,75.0 L-12.5,74.4 L-10.9,72.5 L-11.6,70.0 L-12.1,67.5 L-11.0,65.0 L-10.4,62.5 L-10.4,60.0 L-10.2,57.5 L-10.0,56.5 L-7.5,54.2 L-6.0,52.5 L-5.0,51.4 L-2.5,51.8 L-1.8,50.0 L0.0,49.3 L2.0,47.5 L2.5,46.1 L2.5,42.6 L0.6,40.0 L-1.2,37.5 L-2.1,35.0 L-1.5,32.5 L-0.7,30.0 L0.0,27.8 L0.5,25.0 L2.5,22.6 L5.0,21.8 L5.5,22.5 L6.4,25.0 L7.5,26.0 L8.1,27.5 L9.1,30.0 L8.5,32.5 L7.5,34.9 L7.4,35.0 L7.0,37.5 L7.5,40.0 L7.5,40.3 L7.7,42.5 L8.0,45.0 L8.1,47.5 L8.2,50.0 L9.3,52.5 L10.0,53.6 L11.2,55.0 L12.5,55.4 L15.0,56.1 L16.7,57.5 L17.5,58.9 L18.4,60.0 L19.5,62.5 L20.0,63.9 L20.4,65.0 L20.6,67.5 L20.6,70.0 L21.2,72.5 L22.4,75.0 L20.3,77.5 L19.4,80.0 L18.3,82.5 L17.5,85.0 L16.1,87.5 L14.0,90.0 L12.5,91.9 L10.2,92.5 L7.5,93.7",
      "M-9.7,75.0 L-11.0,75.0 L-12.5,75.3 L-12.6,75.0",
      "M-0.7,-32.5 L-0.9,-30.0 L-0.8,-27.5 L-0.6,-25.0 L-0.2,-22.5 L0.4,-20.0 L1.2,-17.5 L1.7,-15.0 L1.5,-12.5 L1.1,-10.0 L1.1,-7.5 L0.9,-5.0 L0.6,-2.5 L0.3,0.0 L1.6,2.5 L2.5,5.8 L5.0,6.6 L7.5,6.1 L10.0,5.7 L12.8,5.0 L12.5,5.3 L12.9,2.5 L12.9,0.0 L12.9,-2.5 L13.1,-5.0 L13.3,-7.5 L13.5,-10.0 L13.5,-12.5 L13.2,-15.0 L13.2,-17.5 L13.2,-20.0 L13.2,-22.5 L12.9,-25.0 L12.9,-27.5 L12.9,-30.0 L12.9,-32.5 L12.9,-35.0 L10.0,-37.3 L7.5,-36.8 L5.0,-36.6 L2.5,-36.6 L0.7,-35.0 L-0.7,-32.5 L0.7,-35.0",
      "M-12.5,-7.5 L-12.5,-7.5 L-12.5,-7.5 L-12.5,-7.5 L-12.5,-7.5",
      "M2.8,-62.5 L2.5,-62.0 L3.2,-65.0 L5.0,-66.5 L7.5,-69.1 L6.4,-72.5 L5.6,-75.0 L5.0,-77.5 L3.7,-80.0 L3.2,-82.5 L2.8,-85.0 L1.7,-87.5 L0.7,-90.0 L-2.5,-92.2 L-5.0,-91.3 L-7.5,-90.3 L-7.5,-90.3 L-8.9,-87.5 L-8.9,-85.0 L-10.0,-82.7 L-10.0,-82.7 L-12.0,-80.0 L-11.8,-77.5 L-11.0,-75.0 L-10.2,-72.5 L-10.2,-72.5 L-8.7,-70.0 L-7.6,-67.5 L-7.6,-67.5 L-5.8,-65.0 L-5.0,-63.1 L-2.8,-62.5 L-2.8,-62.5 L0.0,-62.3 L2.5,-62.0",
      "M7.7,-70.0 L7.5,-69.1 L7.7,-70.0"
    ],
    "label": "+26m Upper Ridge Plateau"
  },
  {
    "elevation": 30,
    "paths": [
      "M7.5,90.9 L5.0,91.7 L2.5,90.9 L1.1,90.0 L0.0,88.6 L-1.3,87.5 L-2.5,87.0 L-5.0,87.1 L-7.5,85.6 L-8.1,85.0 L-8.1,82.5 L-7.5,81.6 L-5.7,80.0 L-3.9,77.5 L-5.0,75.1 L-5.0,75.0 L-5.0,74.4 L-4.6,72.5 L-5.0,72.1 L-5.5,70.0 L-6.8,67.5 L-7.2,65.0 L-5.0,64.2 L-3.2,62.5 L-2.5,61.8 L-1.5,60.0 L-1.2,57.5 L0.0,56.0 L2.5,57.3 L5.0,55.7 L7.5,55.4 L10.0,56.5 L12.5,56.6 L15.0,57.8 L16.5,60.0 L16.9,62.5 L17.5,65.2 L18.4,67.5 L18.3,70.0 L18.2,72.5 L18.1,75.0 L17.5,77.1 L17.4,77.5 L16.6,80.0 L15.7,82.5 L15.0,85.1 L14.0,87.5 L12.5,89.7 L11.8,90.0 L10.0,90.7 L7.5,90.9"
    ],
    "label": "+30m High Spine & Shrine Approach"
  },
  {
    "elevation": 34,
    "paths": [
      "M12.6,87.5 L12.5,87.7 L13.0,85.0 L13.2,82.5 L13.9,80.0 L15.0,77.6 L15.5,75.0 L15.7,72.5 L15.9,70.0 L15.9,67.5 L15.3,65.0 L15.3,62.5 L15.2,60.0 L12.5,58.6 L10.0,59.4 L10.0,59.4 L7.5,61.1 L5.0,60.4 L3.9,62.5 L2.5,64.7 L2.5,64.7 L2.5,67.5 L2.5,67.5 L4.0,70.0 L3.1,72.5 L3.5,75.0 L3.6,77.5 L2.5,79.5 L2.5,79.5 L1.8,82.5 L1.6,85.0 L2.4,87.5 L2.4,87.5 L5.0,88.7 L7.5,88.4 L10.0,88.3 L12.5,87.7",
      "M-4.1,85.0 L-5.0,85.1 L-5.2,82.5 L-5.0,82.3 L-3.4,82.5 L-4.1,85.0 L-5.2,85.0"
    ],
    "label": "+34m South Peak Beacon Crest"
  }
];

// 2. RETAINING WALLS
export const RETAINING_WALLS: readonly RetainingWallFeature[] = [
  {
    "id": "rw-toe-1",
    "x": 31,
    "z": 17.5,
    "sx": 2.2,
    "sz": 4.4,
    "bottom": 3.6,
    "top": 8.4,
    "material": "ishigaki",
    "label": "Mid-East Lower Ishigaki Buttress"
  },
  {
    "id": "rw-toe-2",
    "x": 30.3,
    "z": 22.1,
    "sx": 2.2,
    "sz": 4.8,
    "bottom": 3.6,
    "top": 9.2,
    "material": "ishigaki",
    "label": "Mid-East Nagasaki Ishigaki Revetment"
  },
  {
    "id": "rw-toe-3",
    "x": 29.6,
    "z": 26.9,
    "sx": 2.2,
    "sz": 4.8,
    "bottom": 3.6,
    "top": 8.6,
    "material": "concrete",
    "label": "Central Switchback Concrete Retaining Wall"
  },
  {
    "id": "rw-toe-4",
    "x": 29,
    "z": 31.7,
    "sx": 2.2,
    "sz": 4.6,
    "bottom": 3.6,
    "top": 7.4,
    "material": "concrete",
    "label": "South Flight Lower Concrete Wall"
  },
  {
    "id": "rw-south-1",
    "x": 33.4,
    "z": 61.5,
    "sx": 2.2,
    "sz": 4.8,
    "bottom": 3.6,
    "top": 8.8,
    "material": "ishigaki",
    "label": "Thickener Rear Ishigaki Masonry"
  },
  {
    "id": "rw-south-2",
    "x": 34.1,
    "z": 66.5,
    "sx": 2.4,
    "sz": 5.2,
    "bottom": 3.6,
    "top": 9.6,
    "material": "ishigaki",
    "label": "South Peak Bedrock Ishigaki Wall"
  },
  {
    "id": "rw-south-3",
    "x": 34.4,
    "z": 71.8,
    "sx": 2.4,
    "sz": 5.2,
    "bottom": 3.6,
    "top": 8.9,
    "material": "ishigaki",
    "label": "Beacon Cliffside Nagasaki Masonry"
  },
  {
    "id": "rw-south-4",
    "x": 33.8,
    "z": 76.8,
    "sx": 2.2,
    "sz": 4.8,
    "bottom": 3.6,
    "top": 7.6,
    "material": "concrete",
    "label": "South Peak Foot Concrete Buttress"
  },
  {
    "id": "rw-north-1",
    "x": 28.2,
    "z": -52,
    "sx": 2,
    "sz": 5,
    "bottom": 3.6,
    "top": 7.2,
    "material": "concrete",
    "label": "North Industrial Toe Concrete Wall"
  },
  {
    "id": "rw-north-2",
    "x": 29.8,
    "z": -46.8,
    "sx": 2,
    "sz": 5.2,
    "bottom": 3.6,
    "top": 8,
    "material": "concrete",
    "label": "Shaft 4 Yard Concrete Revetment"
  },
  {
    "id": "rw-b30-1",
    "x": -3.5,
    "z": 108.5,
    "sx": 4.8,
    "sz": 2,
    "bottom": 3.6,
    "top": 8.2,
    "material": "ishigaki",
    "label": "Block 30 Courtyard Ishigaki Cut"
  },
  {
    "id": "rw-b30-2",
    "x": 1.6,
    "z": 108.4,
    "sx": 5,
    "sz": 2,
    "bottom": 3.6,
    "top": 8.8,
    "material": "ishigaki",
    "label": "Block 30 East Terrace Masonry"
  },
  {
    "id": "rw-b30-3",
    "x": 6.6,
    "z": 108,
    "sx": 4.6,
    "sz": 2,
    "bottom": 3.6,
    "top": 7.8,
    "material": "concrete",
    "label": "Block 30 Hillside Retaining Concrete"
  }
];

// 3. RECONSTRUCTED COASTAL INFRASTRUCTURE
export const COASTAL_FEATURES: readonly ReconstructedCoastalFeature[] = [
  {
    "id": "thickener",
    "sourceId": "507180768",
    "label": "Circular Coal Thickener (20.8m Dia)",
    "japaneseName": "ドルシックナー (沈殿池)",
    "category": "industrial",
    "baseY": 4,
    "height": 3.5,
    "footprint": [
      [
        50.5,
        40.6
      ],
      [
        53.5,
        47.8
      ],
      [
        60.7,
        50.8
      ],
      [
        67.9,
        47.8
      ],
      [
        70.9,
        40.6
      ],
      [
        67.9,
        33.4
      ],
      [
        60.7,
        30.4
      ],
      [
        53.5,
        33.4
      ]
    ],
    "description": "20.8-meter diameter cylindrical reinforced concrete settling basin (ドルシックナー). Equipped with 16 external pilasters, central cylindrical pier with motorized bull-gear drive, submerged dual scraper rakes, traversable steel catwalk bridge, perimeter slurry supply gantry, and west rim access stair.",
    "accessible": true
  },
  {
    "id": "conveyor-gantry",
    "sourceId": "507180742",
    "label": "Overhead Coal Conveyor Gantry & Transfer Tower",
    "japaneseName": "ベルトコンベアー・乗換塔",
    "category": "conveyor",
    "baseY": 4,
    "height": 10.2,
    "footprint": [
      [
        73.5,
        -58
      ],
      [
        76.5,
        -58
      ],
      [
        76.5,
        48
      ],
      [
        73.5,
        48
      ]
    ],
    "description": "Monumental reinforced concrete portal bents (門型コンクリート橋脚) and 2-story Transfer Tower (乗換塔) running 106 meters along the eastern colliery apron. Features tapered bents with haunched crossbeams, exposed weathered rebar stubs, bearing sole plates, and an inclined steel discharge chute with turnbuckle suspension rods.",
    "accessible": false
  },
  {
    "id": "coal-bunker-507180764",
    "sourceId": "507180764",
    "label": "Shaft 2 Coal Bunker & Screening Hall",
    "japaneseName": "二坑口桟橋・石炭積込設備",
    "category": "industrial",
    "baseY": 4,
    "height": 8.5,
    "footprint": [
      [
        52.03,
        103.69
      ],
      [
        59.37,
        107.15
      ],
      [
        57.12,
        111.93
      ],
      [
        61.72,
        114.11
      ],
      [
        63.87,
        109.32
      ],
      [
        74.89,
        114.56
      ],
      [
        78.16,
        107.43
      ],
      [
        55.35,
        96.66
      ]
    ],
    "description": "Massive concrete coal bunker and screening facility directly fronting the eastern seawall. Features heavy hopper discharge bays, loading chutes, and traversable ramp apron.",
    "accessible": true
  },
  {
    "id": "prow-hall-507180774",
    "sourceId": "507180774",
    "label": "Southern Prow Service Hall & Maintenance Ruins",
    "japaneseName": "南舳先サービスホール・製缶鍛冶工場跡",
    "category": "industrial",
    "baseY": 4.04,
    "height": 7.2,
    "footprint": [
      [
        -34.78,
        209.52
      ],
      [
        -24.05,
        211.44
      ],
      [
        -23.79,
        210.02
      ],
      [
        -23.61,
        208.96
      ],
      [
        -21.46,
        196.93
      ],
      [
        -26.52,
        196.03
      ],
      [
        -26.09,
        193.64
      ],
      [
        -31.75,
        192.63
      ],
      [
        -34.52,
        208.08
      ]
    ],
    "description": "Historical southern colliery workshop complex housing Facility 108 (Blacksmith & Forge Shop) and Facility 106 (Canister, Platework & Seawall Utility Station), integrated with UNESCO Observation Deck 3 (第3見学場). Features 2-bay reinforced-concrete frame, 3-ton overhead crane runway, heavy drop-hammer and anvil plinths, coke forge hearth, plate roller bed, seawater intake header manifold, internal dog-leg staircase, and elevated 2F mezzanine catwalk.",
    "accessible": true
  },
  {
    "id": "sorting-terrace-507180772",
    "sourceId": "507180772",
    "label": "Dolphin-South Sorting Terrace & Pipe Yard",
    "japaneseName": "ドルフィン南選炭テラス・配管ヤード",
    "category": "industrial",
    "baseY": 4,
    "height": 3.8,
    "footprint": [
      [
        53,
        68
      ],
      [
        74,
        68
      ],
      [
        74,
        86
      ],
      [
        53,
        86
      ]
    ],
    "description": "Industrial concrete staging platform with elevated pipe racks, high-pressure slurry manifolds, and sorted coal reserves.",
    "accessible": true
  },
  {
    "id": "seawall-workshop-507180773",
    "sourceId": "507180773",
    "label": "South-East Seawall Workshop Ruins",
    "japaneseName": "南東岸壁作業場跡",
    "category": "industrial",
    "baseY": 4,
    "height": 4.8,
    "footprint": [
      [
        81.96,
        130.06
      ],
      [
        80.35,
        129.31
      ],
      [
        69.44,
        151.38
      ],
      [
        79.68,
        151.57
      ],
      [
        79.10,
        146.99
      ],
      [
        79.47,
        138.10
      ]
    ],
    "description": "Historically authentic coastal equipment & mine tub maintenance workshop (南東沿岸機器・炭車整備詰所). Features 6 reinforced-concrete portal bents, recessed inspection & repair pit, heavy engine lathe and hydraulic wheel press plinths, 610mm narrow-gauge rail tracks, overhead hoist monorail I-beam girder, and seawall storm drainage scuppers.",
    "accessible": true
  },
  {
    "id": "general-management-office-507180766",
    "sourceId": "507180766",
    "label": "General Colliery Management Building",
    "japaneseName": "総合事務所跡 (第三竪坑巻立場・鉱員共同浴場)",
    "category": "industrial",
    "baseY": 4,
    "height": 6.32,
    "footprint": [
      [
        25.6,
        145.61
      ],
      [
        45.06,
        154.65
      ],
      [
        50.64,
        140.91
      ],
      [
        55.24,
        142.82
      ],
      [
        62.41,
        124.37
      ],
      [
        58.02,
        122.58
      ],
      [
        59.49,
        119.03
      ],
      [
        39.51,
        110.58
      ]
    ],
    "description": "Administrative headquarters of Mitsubishi Mining Company on Hashima. Integrates the 1896 Third Shaft red-brick winding engine house with monumental roman brick arches, 2-storey reinforced-concrete frame with rounded entrance corner, tiered miners' communal saltwater bathhouse pools, warehouse staging, central concrete dog-leg staircase, surviving 2F office gallery, and cantilevered 2F bridge threshold toward the Colliery Union Meeting Hall.",
    "accessible": true
  },
  {
    "id": "coal-washing-200928874",
    "sourceId": "200928874",
    "label": "Shaft 4 Wind Tunnel & Coal Preparation Complex",
    "japaneseName": "第四竪坑風洞・選炭場跡",
    "category": "industrial",
    "baseY": 4,
    "height": 7.2,
    "footprint": [
      [
        36,
        -82
      ],
      [
        56,
        -82
      ],
      [
        56,
        -50
      ],
      [
        36,
        -50
      ]
    ],
    "description": "Deep subterranean ventilation aircourse and coal washing facility remnants north of the central thickener.",
    "accessible": true
  },
  {
    "id": "fire-tanks-507180754",
    "sourceId": "507180754",
    "label": "Industrial Fire-Suppression & Slurry Tanks",
    "japaneseName": "消火タンク・スラリー槽",
    "category": "industrial",
    "baseY": 4,
    "height": 4.5,
    "footprint": [
      [
        52.2,
        -101.1
      ],
      [
        69.0,
        -101.1
      ],
      [
        69.0,
        -89.1
      ],
      [
        52.2,
        -89.1
      ]
    ],
    "description": "Monolithic dual-cell reinforced concrete reservoir and conical slurry clarifier. Features an elevated central catwalk and southern access flight spanning between the emergency fire cistern and coal slurry settling basin.",
    "accessible": true
  },
  {
    "id": "silo-base-507180740",
    "sourceId": "507180740",
    "label": "Coastal Concrete Coal Silo Base",
    "japaneseName": "沿岸コンクリート石炭サイロ台座",
    "category": "industrial",
    "baseY": 4,
    "height": 5.2,
    "footprint": [
      [
        87,
        105
      ],
      [
        98,
        105
      ],
      [
        98,
        117
      ],
      [
        87,
        117
      ]
    ],
    "description": "11-meter diameter reinforced concrete base of the coastal coal storage silo directly anchoring the eastern ship loader.",
    "accessible": true
  },
  {
    "id": "dolphin-pier",
    "sourceId": "192465234",
    "label": "Dolphin Pier & Passenger Boarding Gantry",
    "japaneseName": "ドルフィン桟橋 (調査員上陸地点)",
    "category": "dock",
    "baseY": 4,
    "height": 1.8,
    "footprint": [
      [
        98,
        48
      ],
      [
        118,
        48
      ],
      [
        118,
        68
      ],
      [
        98,
        68
      ]
    ],
    "description": "Primary deep-water passenger and supply boarding pier extending into the eastern channel. Official level spawn point.",
    "accessible": true
  },
  {
    "id": "pier-crane-1",
    "sourceId": "507180733",
    "label": "Coal Loading Pier No. 1 & Crane Pedestal",
    "japaneseName": "第1石炭積込起重機台座",
    "category": "dock",
    "baseY": 4,
    "height": 3.2,
    "footprint": [
      [
        86.5,
        85
      ],
      [
        91,
        85
      ],
      [
        91,
        89.5
      ],
      [
        86.5,
        89.5
      ]
    ],
    "description": "Heavy reinforced concrete gantry crane pedestal and mooring dolphin along the eastern seawall.",
    "accessible": false
  },
  {
    "id": "pier-crane-2",
    "sourceId": "507180745",
    "label": "Coal Loading Pier No. 2 & Crane Pedestal",
    "japaneseName": "第2石炭積込起重機台座",
    "category": "dock",
    "baseY": 4,
    "height": 3.2,
    "footprint": [
      [
        85,
        -73.5
      ],
      [
        89.5,
        -73.5
      ],
      [
        89.5,
        -69
      ],
      [
        85,
        -69
      ]
    ],
    "description": "Northern colliery loading quay with reinforced bollards and concrete conveyor discharge footings.",
    "accessible": false
  }
];

// 4. CIRCULATION & VERTICAL TRAVERSAL ROUTES
export const CIRCULATION_ROUTES: readonly CirculationRoute[] = [
  {
    "id": "east-flight-0",
    "name": "Southern Residential Stair · Flight 0 (Lower)",
    "japaneseName": "東側本設大階段 (下段・第0工区)",
    "type": "flight",
    "from": [
      25.65,
      48.06
    ],
    "to": [
      18.30,
      28.00
    ],
    "y0": 4,
    "y1": 17.50,
    "width": 1.9,
    "steps": 74,
    "connectedBuildings": [
      "30",
      "25",
      "14"
    ],
    "description": "Primary authentic 1.9m-wide concrete ascent from colliery apron (y=4.0m) to lower switchback landing (y=17.50m) with intermediate rest terrace at y=10.75m. Supported by continuous monolithic 0.22m reinforced concrete waist slabs anchored firmly into Paleogene bedrock with zero voiding, solid retaining foundation bays, and monolithic chamfered concrete coping parapets."
  },
  {
    "id": "east-landing-mid-rest",
    "name": "Stair Rest Landing (y=10.75m)",
    "japaneseName": "階段中間踊場 (標高10.75m)",
    "type": "landing",
    "from": [
      21.975,
      38.03
    ],
    "to": [
      21.975,
      38.03
    ],
    "y0": 10.75,
    "y1": 10.75,
    "width": 2.4,
    "connectedBuildings": [
      "25"
    ],
    "description": "Intermediate resting terrace aligned with Flight 0 slope, offering panoramic views of the Thickener and eastern seawall."
  },
  {
    "id": "east-flight-1",
    "name": "Southern Residential Stair · Flight 1 (Switchback)",
    "japaneseName": "東側本設大階段 (中段スイッチバック)",
    "type": "flight",
    "from": [
      16.00,
      28.00
    ],
    "to": [
      16.00,
      34.00
    ],
    "y0": 17.50,
    "y1": 21.20,
    "width": 1.9,
    "steps": 20,
    "connectedBuildings": [
      "14",
      "13"
    ],
    "description": "Traversable 20-step switchback flight connecting lower terrace landing (y=17.50m) to upper terrace landing (y=21.20m). Built with continuous inclined waist slab, non-intersecting landings, and monolithic concrete stringer parapets."
  },
  {
    "id": "east-flight-2",
    "name": "Southern Residential Stair · Flight 2 (Upper)",
    "japaneseName": "東側本設大階段 (上段・中央尾根直結)",
    "type": "flight",
    "from": [
      14.80,
      34.00
    ],
    "to": [
      5.57,
      30.63
    ],
    "y0": 21.20,
    "y1": 27.97,
    "width": 2.0,
    "steps": 37,
    "connectedBuildings": [
      "3",
      "2",
      "8"
    ],
    "description": "Final steep climb cutting directly through exposed Paleogene rock to the Upper Ridge Plaza at y=27.97m with monolithic waist slabs and bedrock-anchored retaining walls."

  },
  {
    "id": "east-landing-upper-plaza",
    "name": "Upper Ridge Arrival Plaza (y=27.97m)",
    "japaneseName": "中央尾根上部広場 (標高28m)",
    "type": "landing",
    "from": [
      4.8,
      30.63
    ],
    "to": [
      4.8,
      30.63
    ],
    "y0": 27.97,
    "y1": 27.97,
    "width": 5.2,
    "connectedBuildings": [
      "3",
      "2"
    ],
    "description": "Central high-elevation crossroads connecting East Stairs, Upper-Spine Promenade, Block 3 (Governor's Residence), and Beacon trail."
  },
  {
    "id": "north-flight-lower",
    "name": "Fifty Steps (五十段) · Lower Flight",
    "japaneseName": "五十段 (下段階段)",
    "type": "flight",
    "from": [
      -12.77,
      -113.09
    ],
    "to": [
      -21.97,
      -114.68
    ],
    "y0": 4,
    "y1": 4.4,
    "width": 2.6,
    "steps": 4,
    "connectedBuildings": [
      "56",
      "57"
    ],
    "description": "Northern residential approach stair foot near Block 56/57."
  },
  {
    "id": "north-flight-upper",
    "name": "Fifty Steps (五十段) · Main Switchback",
    "japaneseName": "五十段 (本段スイッチバック)",
    "type": "flight",
    "from": [
      -21.97,
      -114.68
    ],
    "to": [
      -6.04,
      -108.21
    ],
    "y0": 4.4,
    "y1": 12.2,
    "width": 2.6,
    "steps": 38,
    "connectedBuildings": [
      "57",
      "1"
    ],
    "description": "Famous historical 50-step concrete switchback climbing the northern bedrock knoll toward Hashima Shrine."
  },
  {
    "id": "jigokudan-flight-0",
    "name": "Jigokudan (地獄段) · Flight 0 (Lower Canyon Entrance)",
    "japaneseName": "地獄段 (最下段・第16棟/第59棟峡谷口)",
    "type": "flight",
    "from": [
      -48.00,
      -93.00
    ],
    "to": [
      -33.40,
      -96.00
    ],
    "y0": 4,
    "y1": 12,
    "width": 1.5,
    "steps": 44,
    "connectedBuildings": [
      "16",
      "59",
      "57"
    ],
    "description": "Monumental lower flight of the real Stairway to Hell (Jigokudan, OSM 507180727), ascending between Building 16 (Nikkyu) and Building 59 (Miyanoshita) across the collapsed Building 57 foundation terrace to Intermediate Landing 1."
  },
  {
    "id": "jigokudan-flight-1",
    "name": "Jigokudan (地獄段) · Flight 1 (Cliff Face Ascent)",
    "japaneseName": "地獄段 (中段・第56棟脇崖壁面)",
    "type": "flight",
    "from": [
      -33.40,
      -96.00
    ],
    "to": [
      -21.00,
      -83.50
    ],
    "y0": 12,
    "y1": 20.2,
    "width": 1.5,
    "steps": 45,
    "connectedBuildings": [
      "16",
      "56"
    ],
    "description": "Middle flight carved into the sheer western rock face, connecting Intermediate Landing 1 (Bidamaba terrace) cleanly between Building 16 and Building 56 up to the Intermediate Landing 2 cliff terrace."
  },
  {
    "id": "jigokudan-flight-2",
    "name": "Jigokudan (地獄段) · Flight 2 (Shrine Sanctuary Ascent)",
    "japaneseName": "地獄段 (上段・端島神社参道)",
    "type": "flight",
    "from": [
      -21.00,
      -83.50
    ],
    "to": [
      -6.00,
      -75.50
    ],
    "y0": 20.2,
    "y1": 28.4,
    "width": 1.5,
    "steps": 45,
    "connectedBuildings": [
      "1"
    ],
    "description": "Final monumental climb of Jigokudan ascending past the upper rock face directly to the Hashima Shrine (端島神社, Building 1) arrival terrace and Torii gate approach at y=28.4m."
  },
  {
    "id": "skybridge-65-70",
    "name": "3F Elevated Skybridge · Block 65 ↔ School 70",
    "japaneseName": "3階連絡空中渡り廊下 (65号棟〜70号校舎)",
    "type": "skybridge",
    "from": [
      -1,
      -153.5
    ],
    "to": [
      16.5,
      -153.5
    ],
    "y0": 10.3,
    "y1": 10.3,
    "width": 2.4,
    "connectedBuildings": [
      "65",
      "school-70"
    ],
    "description": "Traversable concrete aerial bridge connecting the 3rd floor residential gallery of Block 65 to the 3rd floor classroom corridor of School 70 at y=10.3m. Features safety railings and concrete expansion joint."
  },
  {
    "id": "skybridge-18-17",
    "name": "3F Canyon Skybridge · Block 18 ↔ Block 17",
    "japaneseName": "3階キャニオン渡り廊下 (18号棟〜17号棟)",
    "type": "skybridge",
    "from": [
      -34.8,
      -63.5
    ],
    "to": [
      -26.2,
      -63.5
    ],
    "y0": 10.3,
    "y1": 10.3,
    "width": 2.2,
    "connectedBuildings": [
      "18",
      "17"
    ],
    "description": "Traversable concrete canyon bridge spanning the dark alley between Blocks 18 and 17 at 3rd-floor level."
  },
  {
    "id": "catwalk-winder",
    "name": "Shaft 2 Winder · 2F Steel Maintenance Catwalk",
    "japaneseName": "第2竪坑巻揚機室 2階点検キャットウォーク",
    "type": "skybridge",
    "from": [
      6.5,
      150
    ],
    "to": [
      15.5,
      161
    ],
    "y0": 7.15,
    "y1": 7.15,
    "width": 1.4,
    "connectedBuildings": [
      "winder"
    ],
    "description": "Suspended steel industrial catwalk overlooking the massive concrete winding engine drum pedestals."
  },
  {
    "id": "spine-promenade-shrine",
    "name": "Upper-Spine Promenade · Shrine Approach Deck",
    "japaneseName": "中央尾根遊歩デッキ (神社参道区間)",
    "type": "promenade",
    "from": [
      -6.5,
      -82
    ],
    "to": [
      -2.5,
      -70
    ],
    "y0": 28.4,
    "y1": 28.4,
    "width": 3.5,
    "connectedBuildings": [
      "1"
    ],
    "description": "Elevated bedrock wooden-and-concrete promenade linking Hashima Shrine terrace to the central ridge."
  },
  {
    "id": "spine-promenade-b3",
    "name": "Upper-Spine Promenade · Block 3 Plaza Deck",
    "japaneseName": "中央尾根遊歩デッキ (3号棟広場区間)",
    "type": "promenade",
    "from": [
      -3,
      -45
    ],
    "to": [
      2.5,
      -25
    ],
    "y0": 27.6,
    "y1": 27.6,
    "width": 4.2,
    "connectedBuildings": [
      "3"
    ],
    "description": "Spacious promenade terrace surrounding Senior Executives' Block 3, providing views of both the western sea and eastern colliery."
  },
  {
    "id": "spine-promenade-central",
    "name": "Upper-Spine Promenade · Central Link Deck",
    "japaneseName": "中央尾根遊歩デッキ (地獄段〜大階段連絡区間)",
    "type": "promenade",
    "from": [
      -2,
      -10
    ],
    "to": [
      4,
      15
    ],
    "y0": 26.5,
    "y1": 26.5,
    "width": 3.2,
    "connectedBuildings": [
      "3",
      "2",
      "8"
    ],
    "description": "Traversable high-level walkway along the central rock spine linking the Hashima Shrine northern approach and the East Stairs arrival plaza."
  },
  {
    "id": "spine-promenade-reservoir",
    "name": "Upper-Spine Promenade · Reservoir Overlook Deck",
    "japaneseName": "中央尾根遊歩デッキ (貯水槽展望区間)",
    "type": "promenade",
    "from": [
      0,
      20
    ],
    "to": [
      6,
      45
    ],
    "y0": 28,
    "y1": 28,
    "width": 3.8,
    "connectedBuildings": [
      "water-reservoir"
    ],
    "description": "High scenic overlook deck wrapped around the massive concrete water tanks with direct line-of-sight down to the Thickener."
  },
  {
    "id": "spine-promenade-beacon",
    "name": "Upper-Spine Promenade · South Peak Beacon Trail",
    "japaneseName": "中央尾根遊歩デッキ (南峰灯台区間)",
    "type": "promenade",
    "from": [
      -3.5,
      65
    ],
    "to": [
      2.5,
      83.5
    ],
    "y0": 30.5,
    "y1": 34.2,
    "width": 3,
    "description": "Summit trail rising to Hashima's highest geological point at the Lighthouse Beacon Overlook (y=34.2m)."
  },
  {
    "id": "rubble-shortcut-1",
    "name": "Traversable Rubble Scramble · SW Building 25 Ascent",
    "japaneseName": "瓦礫ショートカット1 (25号棟北西斜面)",
    "type": "rubble",
    "from": [
      -24,
      94
    ],
    "to": [
      -22,
      82
    ],
    "y0": 4,
    "y1": 11,
    "width": 2.8,
    "connectedBuildings": [
      "25",
      "30"
    ],
    "description": "Traversable masonry scree and weathered bedrock route allowing steep ascent from coastal datum (y=4m) directly to Building 25 NW terrace (y=11m)."
  },
  {
    "id": "rubble-shortcut-2",
    "name": "Traversable Rubble Scramble · Filter to Switchback Ascent",
    "japaneseName": "瓦礫ショートカット2 (フィルター室〜階段中段)",
    "type": "rubble",
    "from": [
      35,
      4
    ],
    "to": [
      18.3,
      24.0
    ],
    "y0": 4,
    "y1": 17.50,
    "width": 2.8,
    "connectedBuildings": [
      "filter"
    ],
    "description": "Scramble route ascending from the Oliver Filter yard across collapsed stone scree onto the East Stairs lower switchback landing (y=17.50m)."
  },
  {
    "id": "rubble-shortcut-3",
    "name": "Traversable Rubble Scramble · Fifty Steps to Shrine Rock Climb",
    "japaneseName": "瓦礫ショートカット3 (五十段上部〜神社本殿岩場)",
    "type": "rubble",
    "from": [
      -6.04,
      -108.21
    ],
    "to": [
      -5.2,
      -83
    ],
    "y0": 12.2,
    "y1": 28.4,
    "width": 2.8,
    "connectedBuildings": [
      "1"
    ],
    "description": "Rugged rock-and-rubble scramble climbing directly from the Fifty Steps switchback landing onto the high Hashima Shrine terrace (y=28.4m)."
  }
];

// 5. GAMEPLAY & INVESTIGATION LANDMARKS
export const GAMEPLAY_POINTS: readonly InvestigationSpot[] = [
  {
    "id": "spawn",
    "name": "Investigator Ingress / Spawn Point",
    "x": 110,
    "z": 58,
    "y": 4,
    "type": "spawn",
    "description": "Arrival pontoon on Dolphin Pier overlooking the eastern colliery ruins. Level start position."
  },
  {
    "id": "hashima-lamp",
    "name": "St. Elmo Victorian Return Lamp",
    "x": 0,
    "z": 169,
    "y": 4,
    "type": "lamp",
    "description": "Warm brass Victorian streetlamp situated beside the southern residential approach. Interact (E / Click) to safely return to Archive."
  },
  {
    "id": "hashima-30",
    "name": "Block 30 · Lightwell & Apartments",
    "x": -4,
    "z": 127,
    "y": 4,
    "type": "landmark",
    "description": "Historic lightwell courtyard inside Japan's oldest RC apartment complex."
  },
  {
    "id": "hashima-65",
    "name": "Block 65 · U-Courtyard & Residential Wings",
    "x": -23,
    "z": -153,
    "y": 4,
    "type": "landmark",
    "description": "Colossal central courtyard of Hashima's largest residential complex."
  },
  {
    "id": "hashima-terrace",
    "name": "Southern Residential Stair · Upper Spine",
    "x": 5.57,
    "z": 30.63,
    "y": 27.97,
    "type": "landmark",
    "description": "Summit landing of the grand staircase overlooking the entire eastern mine."
  },
  {
    "id": "hashima-pier",
    "name": "Dolphin Pier",
    "x": 110,
    "z": 58,
    "y": 4,
    "type": "landmark",
    "description": "Eastern deep-water arrival pier and mooring pylons."
  },
  {
    "id": "hashima-school70",
    "name": "Block 70 · Hashima School Classrooms",
    "x": 27.5,
    "z": -157,
    "y": 4,
    "type": "landmark",
    "description": "Ground entrance and lower classrooms of Hashima Elementary & Junior High School."
  },
  {
    "id": "hashima-bridge65",
    "name": "3F Skybridge · Block 65 ↔ School 70",
    "x": 9.2,
    "z": -159.5,
    "y": 10.3,
    "type": "landmark",
    "description": "Elevated aerial walkway connecting residential complex Block 65 to School 70."
  },
  {
    "id": "hashima-canyon",
    "name": "3F Canyon Skybridge · Blocks 18 ↔ 17",
    "x": -31.6,
    "z": -63,
    "y": 10.3,
    "type": "landmark",
    "description": "Dizzying residential walkway spanning the narrow gorge between Blocks 18 and 17."
  },
  {
    "id": "hashima-jigokudan",
    "name": "Jigokudan (地獄段) · Stairway to Hell",
    "x": -48.00,
    "z": -93.00,
    "y": 4.0,
    "type": "landmark",
    "description": "Monumental lower canyon entrance of the historically surveyed Stairway to Hell between Building 16 and Building 59."
  },
  {
    "id": "hashima-jigokudan-mid",
    "name": "Jigokudan · Cliff Terrace (B16 / B56 Link)",
    "x": -33.40,
    "z": -96.00,
    "y": 12.0,
    "type": "landmark",
    "description": "Intermediate cliffside rest terrace on the Stairway to Hell on the collapsed Building 57 foundation site."
  },
  {
    "id": "hashima-winder",
    "name": "Shaft 2 · Brick Winding Hall",
    "x": 11.5,
    "z": 155.5,
    "y": 4,
    "type": "landmark",
    "description": "Historic 1925 red brick steam winding engine hall with concrete motor plinths."
  },
  {
    "id": "hashima-shrine",
    "name": "Hashima Shrine · Upper Ridge Sanctuary",
    "x": -6.00,
    "z": -75.50,
    "y": 28.4,
    "type": "landmark",
    "description": "Sacred Shinto mountain sanctuary and Torii gate crowning the northern rock knoll."
  },
  {
    "id": "hashima-beacon",
    "name": "South Peak · Lighthouse Beacon Overlook",
    "x": 0.5,
    "z": 81,
    "y": 34.2,
    "type": "landmark",
    "description": "Highest summit on Hashima Island (y = 34.2m MSL) featuring the 1975 cylindrical white lighthouse beacon, expansive reinforced concrete viewing terrace with perimeter safety guardrails, orientation azimuth compass rose, and panoramic 360° views across the island and ocean."
  }
];

// 6. ALL 51 SURVEYED BUILDINGS IN THE CURRENT PLAYABLE LEVEL
export const SURVEYED_BUILDINGS_CATALOG: readonly CatalogBuilding[] = [
  {
    "id": "30",
    "sourceId": "r2576326",
    "numberLabel": "30",
    "title": "Block 30 · Pioneer Concrete Apartments",
    "japaneseName": "30号棟 (日本最古の7階建RCアパート)",
    "yearBuilt": "1916",
    "category": "residential",
    "structureType": "Reinforced concrete skeleton, 7 storeys, central lightwell",
    "floors": 7,
    "accessibleFloors": [
      1,
      2,
      3
    ],
    "baseY": 4,
    "roofY": 26.05,
    "portals": [
      {
        "id": "b30-p1",
        "name": "East Arcade Portal (1F)",
        "x": 4.1,
        "z": 127.2,
        "floor": 1,
        "type": "ground"
      },
      {
        "id": "b30-p2",
        "name": "South Lightwell Doorway (1F)",
        "x": -4,
        "z": 123.3,
        "floor": 1,
        "type": "ground"
      },
      {
        "id": "b30-p3",
        "name": "West Lightwell Exit (1F)",
        "x": -7.8,
        "z": 127.3,
        "floor": 1,
        "type": "ground"
      },
      {
        "id": "b30-p4",
        "name": "2F Lightwell Perimeter Gallery",
        "x": -4,
        "z": 123.3,
        "floor": 2,
        "type": "gallery"
      },
      {
        "id": "b30-p5",
        "name": "3F Lightwell Perimeter Gallery",
        "x": -4,
        "z": 123.3,
        "floor": 3,
        "type": "gallery"
      }
    ],
    "connections": [
      "Ground east passage opens to colliery apron",
      "Southwest rubble scramble to Building 25 terrace",
      "Internal concrete stair connecting 1F, 2F, and 3F galleries"
    ],
    "historicalRole": "Completed in 1916 as Japan's earliest multi-storey reinforced concrete apartment building. Designed to withstand catastrophic typhoon storm-surges and severe housing shortages for coal miner families. Featured communal kitchens, washrooms on each landing, and basement general supplies distribution.",
    "surveyCondition": "Extreme marine concrete degradation. Outer spandrel beams show major section loss with heavily oxidized, exposed rebar cages. Central lightwell is open to the elements; ground arcade passage remains structurally stable and traversable.",
    "centroid": [
      -3.88,
      126.28
    ],
    "width": 25.71,
    "depth": 29.35,
    "isRuined": false,
    "hasAccessibleInterior": true,
    "footprint": [
      [
        -16.74,
        138.17
      ],
      [
        5.82,
        140.96
      ],
      [
        8.97,
        114.2
      ],
      [
        -13.56,
        111.61
      ]
    ],
    "holes": [
      [
        [
          -7.6,
          131
        ],
        [
          -6.42,
          123.36
        ],
        [
          -0.4,
          124.09
        ],
        [
          -1.39,
          131.73
        ]
      ]
    ]
  },
  {
    "id": "31",
    "sourceId": "163051374",
    "numberLabel": "31",
    "title": "Block 31 · Coastal Seawall Apartments & Post Office",
    "japaneseName": "31号棟 (郵便局・西側防波堤アパート)",
    "yearBuilt": "1957",
    "category": "residential",
    "structureType": "Reinforced concrete, 6 storeys, seawall integration",
    "floors": 7,
    "accessibleFloors": [],
    "baseY": 4,
    "roofY": 26.05,
    "portals": [],
    "connections": [
      "Flanks the western seawall promenade",
      "Connected via ground alleyway to Block 30 and Block 48"
    ],
    "historicalRole": "Constructed directly behind the western sea wall. Ground floor housed the island's central Post Office and telephone exchange, handling telegrams, letters, and miner remittances. Upper floors provided modern residential apartments with reinforced storm shutters facing the open East China Sea.",
    "surveyCondition": "Heavily eroded seawall-facing facade with window frames lost to wave impact. Main concrete superstructure stands upright.",
    "centroid": [
      -35.8,
      88.58
    ],
    "width": 34.47,
    "depth": 65.92,
    "isRuined": false,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        -23.59,
        121.54
      ],
      [
        -18.57,
        117.39
      ],
      [
        -20.59,
        114.75
      ],
      [
        -19.44,
        113.83
      ],
      [
        -33.11,
        96.87
      ],
      [
        -45.66,
        55.62
      ],
      [
        -51.82,
        57.59
      ],
      [
        -51.67,
        58.49
      ],
      [
        -53.04,
        58.88
      ],
      [
        -40.57,
        100.41
      ]
    ],
    "holes": []
  },
  {
    "id": "25",
    "sourceId": "190946522",
    "numberLabel": "25",
    "title": "Block 25 · Bedrock Terrace Apartments",
    "japaneseName": "25号棟 (斜面住宅・標高11m)",
    "yearBuilt": "1931",
    "category": "residential",
    "structureType": "Stepped reinforced concrete on rock foundations, 5 storeys",
    "floors": 5,
    "accessibleFloors": [],
    "baseY": 10.8,
    "roofY": 26.55,
    "portals": [],
    "connections": [
      "Northwest bedrock terrace accessible via Rubble Scramble 1",
      "Overlooks Southern Residential Stair Flight 0"
    ],
    "historicalRole": "Multi-level residential terrace constructed directly upon the steep southern sandstone bedrock shelf. Bridged the elevation difference between the low ground and the upper executive ridge.",
    "surveyCondition": "Stepped foundation anchored firmly into bedrock; upper balconies show concrete delamination.",
    "centroid": [
      -15.38,
      99.04
    ],
    "width": 20.66,
    "depth": 20.44,
    "isRuined": false,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        -13.04,
        109.26
      ],
      [
        -25.71,
        98.2
      ],
      [
        -17.65,
        88.82
      ],
      [
        -5.05,
        99.97
      ]
    ],
    "holes": []
  },
  {
    "id": "3",
    "sourceId": "190946506",
    "numberLabel": "3",
    "title": "Block 3 · Mitsubishi Senior Management Housing",
    "japaneseName": "3号棟 (幹部職員社宅・標高27.6m)",
    "yearBuilt": "1959",
    "category": "residential",
    "structureType": "Reinforced concrete, 4 storeys + semi-basement, 20 apartments",
    "floors": 4,
    "accessibleFloors": [
      -1,
      0,
      1,
      2,
      3
    ],
    "baseY": 27.6,
    "roofY": 40.0,
    "portals": [
      {
        "id": "b3-main-south-entry",
        "name": "Grand South Portico Entrance (1F)",
        "x": 6.95,
        "z": 4.15,
        "floor": 0,
        "type": "ground"
      },
      {
        "id": "b3-north-basement-entry",
        "name": "North Semi-Basement Utility Entrance (B1)",
        "x": 7.00,
        "z": -35.50,
        "floor": -1,
        "type": "ground"
      }
    ],
    "connections": [
      "Connected directly to Upper-Spine Promenade Block 3 Plaza Deck & South Forecourt",
      "Links northward to Block 2 terrace and eastward to Upper-Spine Promenade East Walk",
      "Grand south portico entrance from south forecourt via concrete hisashi canopy",
      "North exterior semi-basement utility doorway to lower bedrock terrace"
    ],
    "historicalRole": "Completed in 1959 atop Hashima's central ridge as prestigious multi-unit housing for senior Mitsubishi engineers and executives (not the mine manager's detached mansion, which was Block 5). Contained 20 spacious 3DK apartments across 4 stories, each uniquely equipped with private en-suite soaking bathtubs, flush toilets, telephone wiring mounts, and entrance chimes.",
    "surveyCondition": "Reinforced concrete 4-storey + semi-basement executive housing. Fully reconstructed with 20 individual 3DK apartments across all 4 floors, semi-basement storage lockers and booster pumps, dual dog-leg stairwells (Stairs A & B), private bathrooms, and ocean-facing balconies.",
    "centroid": [
      6.99,
      -15.68
    ],
    "width": 10.03,
    "depth": 39.86,
    "isRuined": false,
    "hasAccessibleInterior": true,
    "footprint": [
      [
        1.97,
        4.08
      ],
      [
        2.19,
        -35.46
      ],
      [
        6.37,
        -35.61
      ],
      [
        12,
        -35.49
      ],
      [
        11.93,
        4.25
      ]
    ],
    "holes": []
  },
  {
    "id": "14",
    "sourceId": "190946528",
    "numberLabel": "14",
    "title": "Block 14 · Mid-Hillside Residential Terrace",
    "japaneseName": "14号棟 (斜面住宅・標高19m)",
    "yearBuilt": "1939",
    "category": "residential",
    "structureType": "Reinforced concrete, 5 storeys, bedrock foundation",
    "floors": 5,
    "accessibleFloors": [],
    "baseY": 19.2,
    "roofY": 34.95,
    "portals": [],
    "connections": [
      "Immediately adjacent to Southern Residential Stair Flight 1 switchback landing"
    ],
    "historicalRole": "Built on a cut bedrock shelf at y=19.2m to house colliery foremen and technicians. Overlooked the central coal preparation plants.",
    "surveyCondition": "Concrete walls intact; window frames rotted; cantilevered balconies damaged by typhoons.",
    "centroid": [
      -11.75,
      -20.78
    ],
    "width": 19.18,
    "depth": 28.46,
    "isRuined": false,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        -10.5,
        -6.55
      ],
      [
        -21.34,
        -31.75
      ],
      [
        -13.75,
        -35.01
      ],
      [
        -12.25,
        -31.52
      ],
      [
        -10.01,
        -32.49
      ],
      [
        -2.16,
        -14.23
      ],
      [
        -5.04,
        -12.99
      ],
      [
        -3.55,
        -9.54
      ]
    ],
    "holes": []
  },
  {
    "id": "13",
    "sourceId": "190946529",
    "numberLabel": "13",
    "title": "Block 13 · Hillside Terraced Apartments",
    "japaneseName": "13号棟 (斜面住宅・標高16.5m)",
    "yearBuilt": "1931",
    "category": "residential",
    "structureType": "Reinforced concrete, 4 storeys",
    "floors": 4,
    "accessibleFloors": [],
    "baseY": 16.5,
    "roofY": 29.1,
    "portals": [],
    "connections": [
      "Bordered by Southern Residential Stair switchback"
    ],
    "historicalRole": "Compact hillside apartment terrace built into the natural slope above the winder yard.",
    "surveyCondition": "Stable concrete frame; facade weathered grey.",
    "centroid": [
      -12.37,
      12.61
    ],
    "width": 20.26,
    "depth": 22.34,
    "isRuined": false,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        -22.5,
        22.04
      ],
      [
        -17.9,
        23.17
      ],
      [
        -17.71,
        22.5
      ],
      [
        -13.3,
        23.78
      ],
      [
        -11.98,
        19.02
      ],
      [
        -6.8,
        20.74
      ],
      [
        -4.25,
        15.85
      ],
      [
        -5.26,
        15.52
      ],
      [
        -2.24,
        5.08
      ],
      [
        -5.46,
        4.1
      ],
      [
        -5.21,
        3.07
      ],
      [
        -10.53,
        1.44
      ],
      [
        -12.45,
        8.19
      ],
      [
        -15.48,
        7.24
      ],
      [
        -17.67,
        14.45
      ],
      [
        -20.11,
        13.91
      ]
    ],
    "holes": []
  },
  {
    "id": "2",
    "sourceId": "507180771",
    "numberLabel": "2",
    "title": "Block 2 · Cliffside Executives' Residence",
    "japaneseName": "2号棟 (幹部社宅・東側断崖)",
    "yearBuilt": "1950",
    "category": "residential",
    "structureType": "Reinforced concrete, 3 storeys, cliff foundation",
    "floors": 3,
    "accessibleFloors": [],
    "baseY": 25.1,
    "roofY": 34.55,
    "portals": [],
    "connections": [
      "Connected to Upper Ridge Arrival Plaza (y=28m) and East Stairs head"
    ],
    "historicalRole": "High-ranking Mitsubishi mining executives' residence commanding spectacular unobstructed views over the eastern ocean.",
    "surveyCondition": "Solid concrete perimeter with sea-facing balcony spalling.",
    "centroid": [
      2,
      -47.72
    ],
    "width": 9.95,
    "depth": 24.52,
    "isRuined": false,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        -2.97,
        -35.54
      ],
      [
        2.19,
        -35.46
      ],
      [
        6.37,
        -35.61
      ],
      [
        6.98,
        -59.56
      ],
      [
        -2.12,
        -59.98
      ]
    ],
    "holes": []
  },
  {
    "id": "1",
    "sourceId": "190946526",
    "numberLabel": "Shrine",
    "title": "Hashima Shrine · Mountain Sanctuary",
    "japaneseName": "端島神社 (1号棟・山頂神殿・標高28.4m)",
    "yearBuilt": "1936",
    "category": "civic",
    "structureType": "Stone masonry terrace, wooden Shinto shrine, Torii gate",
    "floors": 1,
    "accessibleFloors": [
      1
    ],
    "baseY": 28.4,
    "roofY": 31.55,
    "portals": [
      {
        "id": "shr-p1",
        "name": "Shinto Torii Gate & Approach Stairs",
        "x": -4.1,
        "z": -84.8,
        "floor": 1,
        "type": "ground"
      }
    ],
    "connections": [
      "Accessed via the Fifty Steps (五十段) stone switchback stair",
      "Traversable Rubble Scramble 3 allows direct rock climb from Fifty Steps switchback",
      "Connected via Upper-Spine Promenade Shrine Approach Deck to central ridge"
    ],
    "historicalRole": "Sacred mountain sanctuary crowning Hashima's northern sandstone knoll. Mineworkers and their families climbed the Fifty Steps to pray for safety in the hazardous submarine coal galleries. Dedicated to Shinto deities protecting the colliery.",
    "surveyCondition": "Open-air sanctuary platform; stone Torii gate and bedrock steps stand proudly above the northern ruins.",
    "centroid": [
      -2.02,
      -77.65
    ],
    "width": 16.79,
    "depth": 24.64,
    "isRuined": false,
    "hasAccessibleInterior": true,
    "footprint": [
      [
        -10.42,
        -79.18
      ],
      [
        -6.36,
        -69.95
      ],
      [
        -3.24,
        -65.33
      ],
      [
        2.83,
        -67.89
      ],
      [
        6.37,
        -69.45
      ],
      [
        -2.67,
        -89.97
      ],
      [
        -7.46,
        -87.87
      ],
      [
        -4.73,
        -81.69
      ]
    ],
    "holes": []
  },
  {
    "id": "8",
    "sourceId": "507180736",
    "numberLabel": "8",
    "title": "Block 8 · Upper Ridge Housing & Ueburo Bathhouse",
    "japaneseName": "8号棟・上風呂・職員社宅",
    "yearBuilt": "1919",
    "category": "residential",
    "structureType": "Composite: reinforced concrete bathhouse base (1F) with upper timber staff housing (2F-3F) and central RC firewall",
    "floors": 3,
    "accessibleFloors": [
      0
    ],
    "baseY": 25.4,
    "roofY": 34.50,
    "portals": [
      {
        "id": "b8-main-east-entry",
        "name": "East Approach Main Bathhouse Entrance (1F)",
        "x": -4.60,
        "z": 30.50,
        "floor": 0,
        "type": "ground"
      },
      {
        "id": "b8-west-bridge-entry",
        "name": "West Pedestrian Skybridge to Block 12",
        "x": -13.80,
        "z": 28.50,
        "floor": 0,
        "type": "skybridge"
      }
    ],
    "connections": [
      "East concrete approach flight from Central Spine Promenade (27.97m to 25.40m)",
      "West elevated timber pedestrian bridge to Block 12 upper residential tier (25.40m)",
      "Central firewall doorway connecting Men's and Women's bathhouse halls"
    ],
    "historicalRole": "Built in 1919 (Taisho 8) as an essential communal facility, Block 8 housed the Ueburo (上風呂 / Upper Bathhouse) on its reinforced-concrete ground floor, serving senior staff and families residing on the upper ridge. The upper stories were timber-framed staff apartments. Water was supplied from the nearby summit freshwater reservoir tanks.",
    "surveyCondition": "Circa 2013 survey state: The upper timber residential stories have completely collapsed, leaving fractured post stumps, weathered sill plates (dodai), and roof tile rubble. The ground-floor reinforced-concrete Ueburo bathhouse survives intact with tiled soaking pools (Men's and Women's), rinse basins, and plumbing manifolds. The central reinforced-concrete firewall (防火壁) stands proudly to 34.50m with exposed rebar and beam mortises.",
    "centroid": [
      -8.82,
      33.94
    ],
    "width": 10.66,
    "depth": 17.27,
    "isRuined": true,
    "hasAccessibleInterior": true,
    "footprint": [
      [
        -12.41,
        25.3
      ],
      [
        -14.15,
        41.61
      ],
      [
        -5.24,
        42.57
      ],
      [
        -3.49,
        26.26
      ]
    ],
    "holes": []
  },
  {
    "id": "12",
    "sourceId": "507180735",
    "numberLabel": "12",
    "title": "Block 12 · Ruined Hillside Quarters",
    "japaneseName": "12号棟 (半倒壊斜面住宅)",
    "yearBuilt": "1931",
    "category": "residential",
    "structureType": "Reinforced concrete, 3 storeys, partially collapsed",
    "floors": 3,
    "accessibleFloors": [],
    "baseY": 13.9,
    "roofY": 23.35,
    "portals": [],
    "connections": [
      "Connected to lower hillside path"
    ],
    "historicalRole": "Hillside apartment block heavily battered by successive typhoons after the 1974 abandonment.",
    "surveyCondition": "Ruined open concrete frame with partial roof slab collapse.",
    "centroid": [
      -24.02,
      27.53
    ],
    "width": 8.63,
    "depth": 10.09,
    "isRuined": true,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        -27.42,
        22.49
      ],
      [
        -28.33,
        31.82
      ],
      [
        -20.61,
        32.58
      ],
      [
        -19.7,
        23.25
      ]
    ],
    "holes": []
  },
  {
    "id": "16",
    "sourceId": "507180760",
    "numberLabel": "16",
    "title": "Block 16 · Canyon High-Rise Apartments",
    "japaneseName": "16号棟 (日給社宅・9階建)",
    "yearBuilt": "1918",
    "category": "residential",
    "structureType": "Reinforced concrete, 9 storeys, narrow canyon profile",
    "floors": 9,
    "accessibleFloors": [],
    "baseY": 4,
    "roofY": 32.35,
    "portals": [],
    "connections": [
      "High skybridge link to Block 17 at 7F level",
      "Ground alley opens to Jigokudan foot"
    ],
    "historicalRole": "Part of the monumental 'Nikkyu' high-density canyon housing complex. Built into the western gorge to house hundreds of contract miner households in soaring 9-storey concrete stacks.",
    "surveyCondition": "Massive towering facade; dark and imposing canyon shadows.",
    "centroid": [
      -44.44,
      -82.05
    ],
    "width": 35.24,
    "depth": 23.12,
    "isRuined": false,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        -26.82,
        -85.19
      ],
      [
        -28.86,
        -89.78
      ],
      [
        -30.59,
        -88.91
      ],
      [
        -32.91,
        -93.61
      ],
      [
        -62.06,
        -79.98
      ],
      [
        -57.61,
        -70.49
      ],
      [
        -53.73,
        -72.43
      ]
    ],
    "holes": []
  },
  {
    "id": "17",
    "sourceId": "507180761",
    "numberLabel": "17",
    "title": "Block 17 · Canyon Apartments & Skybridge Link",
    "japaneseName": "17号棟 (進入可能・3階キャニオン渡り廊下)",
    "yearBuilt": "1918",
    "category": "residential",
    "structureType": "Reinforced concrete, 9 storeys, accessible multi-level interior",
    "floors": 9,
    "accessibleFloors": [
      1,
      2,
      3
    ],
    "baseY": 4,
    "roofY": 32.35,
    "portals": [
      {
        "id": "b17-p1",
        "name": "3F Canyon Skybridge Portal (from B18)",
        "x": -30.5,
        "z": -63.5,
        "floor": 3,
        "type": "skybridge"
      },
      {
        "id": "b17-p2",
        "name": "North Alley Ground Exit (1F)",
        "x": -32.5,
        "z": -75,
        "floor": 1,
        "type": "ground"
      }
    ],
    "connections": [
      "3F Elevated Canyon Skybridge to Block 18 (y=10.3m)",
      "Ground alleyway connection to northern residential corridor",
      "Interior concrete stairwell serving 1F, 2F, and 3F"
    ],
    "historicalRole": "Central high-rise of the canyon block. Featured ground-level workshops, interior laundry balconies, and multi-storey aerial bridge links to neighboring blocks.",
    "surveyCondition": "Fully traversable interior on floors 1F through 3F. Historic tatami room frame remnants, corridor doors, and traversable skybridge.",
    "centroid": [
      -36.76,
      -70.22
    ],
    "width": 37.83,
    "depth": 24.33,
    "isRuined": false,
    "hasAccessibleInterior": true,
    "footprint": [
      [
        -17.84,
        -73.87
      ],
      [
        -21.74,
        -82.38
      ],
      [
        -51.8,
        -68.23
      ],
      [
        -55.67,
        -66.43
      ],
      [
        -51.72,
        -58.05
      ],
      [
        -47.74,
        -59.94
      ]
    ],
    "holes": []
  },
  {
    "id": "18",
    "sourceId": "507180762",
    "numberLabel": "18",
    "title": "Block 18 · Canyon Apartments & Skybridge Anchor",
    "japaneseName": "18号棟 (進入可能・3階空中回廊起点)",
    "yearBuilt": "1918",
    "category": "residential",
    "structureType": "Reinforced concrete, 9 storeys, accessible multi-level interior",
    "floors": 9,
    "accessibleFloors": [
      1,
      2,
      3
    ],
    "baseY": 4,
    "roofY": 32.35,
    "portals": [
      {
        "id": "b18-p1",
        "name": "South Alley Ground Entrance (1F)",
        "x": -32.5,
        "z": -49.5,
        "floor": 1,
        "type": "ground"
      },
      {
        "id": "b18-p2",
        "name": "3F Canyon Skybridge Portal (to B17)",
        "x": -31.5,
        "z": -58.6,
        "floor": 3,
        "type": "skybridge"
      }
    ],
    "connections": [
      "South entrance accessible from western alleyway near Jigokudan",
      "3F Elevated Canyon Skybridge across the gorge to Block 17",
      "Interior concrete stairwell connecting 1F, 2F, and 3F"
    ],
    "historicalRole": "Southern pillar of the Canyon blocks, providing living quarters for underground coal extraction crews.",
    "surveyCondition": "Accessible 1F–3F interior with intact concrete floors, ceiling joists, and skybridge departure portal.",
    "centroid": [
      -32.12,
      -55.38
    ],
    "width": 34.48,
    "depth": 23.77,
    "isRuined": false,
    "hasAccessibleInterior": true,
    "footprint": [
      [
        -14.88,
        -58.14
      ],
      [
        -18.96,
        -67.26
      ],
      [
        -45.42,
        -54.83
      ],
      [
        -49.36,
        -53.05
      ],
      [
        -44.96,
        -43.49
      ],
      [
        -40.87,
        -45.57
      ]
    ],
    "holes": []
  },
  {
    "id": "19",
    "sourceId": "507180763",
    "numberLabel": "19",
    "title": "Block 19 · Canyon High-Rise Apartments",
    "japaneseName": "19号棟 (日給社宅・9階建)",
    "yearBuilt": "1918",
    "category": "residential",
    "structureType": "Reinforced concrete, 9 storeys",
    "floors": 9,
    "accessibleFloors": [],
    "baseY": 4,
    "roofY": 32.35,
    "portals": [],
    "connections": [
      "Adjacent to Block 18 and Block 20 along western chasm"
    ],
    "historicalRole": "High-density miner apartments forming the western wall of the residential canyon.",
    "surveyCondition": "Imposing weathered concrete facade with vertical stair towers.",
    "centroid": [
      -23.94,
      -42.66
    ],
    "width": 37.91,
    "depth": 24.98,
    "isRuined": false,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        -4.98,
        -46.06
      ],
      [
        -9.38,
        -55.15
      ],
      [
        -38.96,
        -41.22
      ],
      [
        -42.89,
        -39.34
      ],
      [
        -38.6,
        -30.17
      ],
      [
        -34.63,
        -32.02
      ]
    ],
    "holes": []
  },
  {
    "id": "20",
    "sourceId": "190947084",
    "numberLabel": "20",
    "title": "Block 20 · Canyon High-Rise Apartments",
    "japaneseName": "20号棟 (日給社宅・9階建)",
    "yearBuilt": "1918",
    "category": "residential",
    "structureType": "Reinforced concrete, 9 storeys",
    "floors": 9,
    "accessibleFloors": [],
    "baseY": 4,
    "roofY": 32.35,
    "portals": [],
    "connections": [
      "Linked to canyon stair head towers and southern alley"
    ],
    "historicalRole": "Southern anchor of the Nikkyu residential block.",
    "surveyCondition": "Intact concrete frame with deep window reveals.",
    "centroid": [
      -30.88,
      -21.84
    ],
    "width": 22.96,
    "depth": 18.77,
    "isRuined": false,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        -37.8,
        -12.45
      ],
      [
        -42.36,
        -22.49
      ],
      [
        -32.44,
        -27.37
      ],
      [
        -24.25,
        -31.22
      ],
      [
        -19.4,
        -21.45
      ]
    ],
    "holes": []
  },
  {
    "id": "stair-head-A",
    "sourceId": "507180757",
    "numberLabel": "Stair A",
    "title": "Canyon Stair Tower A",
    "japaneseName": "キャニオン階段室 A",
    "yearBuilt": "1920s",
    "category": "residential",
    "structureType": "Reinforced concrete stairwell tower",
    "floors": 9,
    "accessibleFloors": [],
    "baseY": 4,
    "roofY": 32.35,
    "portals": [],
    "connections": [
      "Integrated into canyon residential complex"
    ],
    "historicalRole": "Vertical stairwell core serving high-rise canyon apartments.",
    "surveyCondition": "Intact concrete core.",
    "centroid": [
      -54.7,
      -69.43
    ],
    "width": 5.81,
    "depth": 6,
    "isRuined": false,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        -57.61,
        -70.49
      ],
      [
        -53.73,
        -72.43
      ],
      [
        -51.8,
        -68.23
      ],
      [
        -55.67,
        -66.43
      ],
      [
        -56.54,
        -68.24
      ]
    ],
    "holes": []
  },
  {
    "id": "stair-head-B",
    "sourceId": "507180758",
    "numberLabel": "Stair B",
    "title": "Canyon Stair Tower B",
    "japaneseName": "キャニオン階段室 B",
    "yearBuilt": "1920s",
    "category": "residential",
    "structureType": "Reinforced concrete stairwell tower",
    "floors": 9,
    "accessibleFloors": [],
    "baseY": 4,
    "roofY": 32.35,
    "portals": [],
    "connections": [
      "Integrated into canyon residential complex"
    ],
    "historicalRole": "Vertical stairwell core serving high-rise canyon apartments.",
    "surveyCondition": "Intact concrete core.",
    "centroid": [
      -48.57,
      -56.49
    ],
    "width": 6.3,
    "depth": 6.89,
    "isRuined": false,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        -49.36,
        -53.05
      ],
      [
        -51.72,
        -58.05
      ],
      [
        -47.74,
        -59.94
      ],
      [
        -45.42,
        -54.83
      ]
    ],
    "holes": []
  },
  {
    "id": "stair-head-C",
    "sourceId": "507180759",
    "numberLabel": "Stair C",
    "title": "Canyon Stair Tower C",
    "japaneseName": "キャニオン階段室 C",
    "yearBuilt": "1920s",
    "category": "residential",
    "structureType": "Reinforced concrete stairwell tower",
    "floors": 9,
    "accessibleFloors": [],
    "baseY": 4,
    "roofY": 32.35,
    "portals": [],
    "connections": [
      "Integrated into canyon residential complex"
    ],
    "historicalRole": "Vertical stairwell core serving high-rise canyon apartments.",
    "surveyCondition": "Intact concrete core.",
    "centroid": [
      -41.96,
      -42.45
    ],
    "width": 6,
    "depth": 6.23,
    "isRuined": false,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        -44.96,
        -43.49
      ],
      [
        -40.87,
        -45.57
      ],
      [
        -38.96,
        -41.22
      ],
      [
        -42.89,
        -39.34
      ]
    ],
    "holes": []
  },
  {
    "id": "stair-head-D",
    "sourceId": "932129934",
    "numberLabel": "Stair D",
    "title": "Canyon Stair Tower D",
    "japaneseName": "キャニオン階段室 D",
    "yearBuilt": "1920s",
    "category": "residential",
    "structureType": "Reinforced concrete stairwell tower",
    "floors": 9,
    "accessibleFloors": [],
    "baseY": 4,
    "roofY": 32.35,
    "portals": [],
    "connections": [
      "Integrated into canyon residential complex"
    ],
    "historicalRole": "Vertical stairwell core serving high-rise canyon apartments.",
    "surveyCondition": "Intact concrete core.",
    "centroid": [
      -35.52,
      -28.77
    ],
    "width": 6.16,
    "depth": 6.51,
    "isRuined": false,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        -36.38,
        -25.51
      ],
      [
        -38.6,
        -30.17
      ],
      [
        -34.63,
        -32.02
      ],
      [
        -32.44,
        -27.37
      ]
    ],
    "holes": []
  },
  {
    "id": "21",
    "sourceId": "191502694",
    "numberLabel": "21",
    "title": "Block 21 · Mid-Canyon Housing",
    "japaneseName": "21号棟 (住宅・6階建)",
    "yearBuilt": "1923",
    "category": "residential",
    "structureType": "Reinforced concrete, 6 storeys",
    "floors": 6,
    "accessibleFloors": [],
    "baseY": 4,
    "roofY": 22.9,
    "portals": [],
    "connections": [
      "West canyon corridor"
    ],
    "historicalRole": "Residential apartment block accommodating coal sorting personnel.",
    "surveyCondition": "Solid structural frame.",
    "centroid": [
      -30.8,
      -0.93
    ],
    "width": 21.2,
    "depth": 12.75,
    "isRuined": false,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        -41.4,
        4.19
      ],
      [
        -40.76,
        -4.96
      ],
      [
        -23.69,
        -3.96
      ],
      [
        -23.69,
        -7.31
      ],
      [
        -20.31,
        -7.3
      ],
      [
        -20.2,
        -3.96
      ],
      [
        -22.07,
        5.44
      ]
    ],
    "holes": []
  },
  {
    "id": "22",
    "sourceId": "190947080",
    "numberLabel": "22",
    "title": "Block 22 · Southern Canyon Flats",
    "japaneseName": "22号棟 (住宅・7階建)",
    "yearBuilt": "1920",
    "category": "residential",
    "structureType": "Reinforced concrete, 7 storeys",
    "floors": 7,
    "accessibleFloors": [],
    "baseY": 4,
    "roofY": 26.05,
    "portals": [],
    "connections": [
      "Links western seawall alley to southern plaza"
    ],
    "historicalRole": "Flats housing mechanical workshop workers and longshoremen.",
    "surveyCondition": "Intact concrete skeleton.",
    "centroid": [
      -34.27,
      16.91
    ],
    "width": 17.42,
    "depth": 10.59,
    "isRuined": false,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        -42.76,
        21.46
      ],
      [
        -42.39,
        14.64
      ],
      [
        -42.98,
        14.46
      ],
      [
        -42.78,
        11.62
      ],
      [
        -35.68,
        11.98
      ],
      [
        -35.69,
        12.86
      ],
      [
        -25.56,
        13.41
      ],
      [
        -25.91,
        17.59
      ],
      [
        -27.63,
        22.21
      ]
    ],
    "holes": []
  },
  {
    "id": "39",
    "sourceId": "190947083",
    "numberLabel": "39",
    "title": "Block 39 · Western Residential Block",
    "japaneseName": "39号棟 (住宅・4階建)",
    "yearBuilt": "1930",
    "category": "residential",
    "structureType": "Reinforced concrete, 4 storeys",
    "floors": 4,
    "accessibleFloors": [],
    "baseY": 4,
    "roofY": 16.6,
    "portals": [],
    "connections": [
      "Near Block 31 and Block 48"
    ],
    "historicalRole": "Four-storey residential block built along the western inner street.",
    "surveyCondition": "Typical coastal concrete wear.",
    "centroid": [
      -53.7,
      6.61
    ],
    "width": 16.71,
    "depth": 12.3,
    "isRuined": false,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        -62.06,
        12.38
      ],
      [
        -62.02,
        7.52
      ],
      [
        -60.6,
        3.9
      ],
      [
        -60.35,
        0.46
      ],
      [
        -54.62,
        0.58
      ],
      [
        -54.76,
        3.41
      ],
      [
        -45.35,
        3.65
      ],
      [
        -45.76,
        12.76
      ]
    ],
    "holes": []
  },
  {
    "id": "48",
    "sourceId": "191502691",
    "numberLabel": "48",
    "title": "Block 48 · Mid-Rise Residential Complex",
    "japaneseName": "48号棟 (住宅)",
    "yearBuilt": "1955",
    "category": "residential",
    "structureType": "Reinforced concrete, 5 storeys",
    "floors": 6,
    "accessibleFloors": [],
    "baseY": 4,
    "roofY": 22.9,
    "portals": [],
    "connections": [
      "Western courtyard adjacent to Block 31 and Block 39"
    ],
    "historicalRole": "Postwar residential housing built during the colliery's peak modernization period to replace aging wooden tenements with fireproof concrete.",
    "surveyCondition": "Facade spalling with rust staining along window lintels; structural columns intact.",
    "centroid": [
      -52.66,
      -18.93
    ],
    "width": 10.95,
    "depth": 33.93,
    "isRuined": false,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        -54.73,
        -1.96
      ],
      [
        -56.37,
        -18.02
      ],
      [
        -57.1,
        -17.98
      ],
      [
        -57.34,
        -20.77
      ],
      [
        -56.65,
        -20.77
      ],
      [
        -58.14,
        -35.36
      ],
      [
        -52.91,
        -35.89
      ],
      [
        -52.71,
        -33.91
      ],
      [
        -50.05,
        -34.19
      ],
      [
        -47.19,
        -6.22
      ],
      [
        -49.85,
        -5.95
      ],
      [
        -49.5,
        -2.5
      ]
    ],
    "holes": []
  },
  {
    "id": "51",
    "sourceId": "190947081",
    "numberLabel": "51",
    "title": "Block 51 · High-Rise Modern Housing",
    "japaneseName": "51号棟 (高層住宅・8階建)",
    "yearBuilt": "1961",
    "category": "residential",
    "structureType": "Reinforced concrete, 8 storeys",
    "floors": 8,
    "accessibleFloors": [],
    "baseY": 4,
    "roofY": 29.2,
    "portals": [],
    "connections": [
      "Northern residential sector main avenue"
    ],
    "historicalRole": "One of the final residential towers erected on Hashima, featuring modern compact apartment layouts with built-in kitchen sinks and refuse chutes.",
    "surveyCondition": "Good structural stability; window frames missing.",
    "centroid": [
      -60.02,
      -55.41
    ],
    "width": 22.21,
    "depth": 30.67,
    "isRuined": false,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        -58.74,
        -41.51
      ],
      [
        -71.12,
        -67.36
      ],
      [
        -64.07,
        -70.74
      ],
      [
        -62.3,
        -67.05
      ],
      [
        -61.01,
        -67.67
      ],
      [
        -60.34,
        -66.33
      ],
      [
        -59.47,
        -64.45
      ],
      [
        -48.91,
        -42.43
      ],
      [
        -53.86,
        -40.07
      ],
      [
        -55.33,
        -43.15
      ]
    ],
    "holes": []
  },
  {
    "id": "56",
    "sourceId": "190946519",
    "numberLabel": "56",
    "title": "Block 56 · Northern Residential Quarters",
    "japaneseName": "56号棟 (住宅・3階建)",
    "yearBuilt": "1927",
    "category": "residential",
    "structureType": "Reinforced concrete, 3 storeys",
    "floors": 3,
    "accessibleFloors": [],
    "baseY": 4,
    "roofY": 13.45,
    "portals": [],
    "connections": [
      "Flanked by Fifty Steps (五十段) entrance to the north and Jigokudan (地獄段) Intermediate Landing 1 to the south"
    ],
    "historicalRole": "Low-rise family housing near the foot of the northern shrine stairs.",
    "surveyCondition": "Intact low-rise frame.",
    "centroid": [
      -17.48,
      -99.13
    ],
    "width": 18.52,
    "depth": 25.08,
    "isRuined": false,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        -26.74,
        -90.61
      ],
      [
        -14.06,
        -86.59
      ],
      [
        -13.27,
        -89.07
      ],
      [
        -14.11,
        -89.34
      ],
      [
        -8.22,
        -107.91
      ],
      [
        -20.07,
        -111.67
      ]
    ],
    "holes": []
  },
  {
    "id": "57",
    "sourceId": "191502695",
    "numberLabel": "57",
    "title": "Block 57 · Miyanoshita Residential & Commercial Ruins",
    "japaneseName": "57号棟 (1939年築・宮ノ下社宅・店舗跡・RC造遺構)",
    "yearBuilt": "1939",
    "category": "residential",
    "structureType": "Reinforced concrete 4-storey residential ruin, ground pilotis shops, standing RC frame, cantilever balconies, collapse slabs",
    "floors": 3,
    "accessibleFloors": [],
    "baseY": 4,
    "roofY": 13.45,
    "portals": [],
    "connections": [
      "Fronts the western street canyon between Block 57 and Block 59 (width 3.2m)",
      "Adjacent to the Bidamaba terrace (Intermediate Landing 1) with 1.2m pedestrian margin",
      "Flanked by the eastern cliff-base terrace leading to Block 56 and Jigokudan Flight 1"
    ],
    "historicalRole": "Built in 1939 as company staff housing with ground-floor pilotis shops. In circa 2013, the reinforced-concrete structural frame, ground pilotis, cantilevered balcony fragments with historic tubular steel pipe shoring, and floor slabs survive, with partial upper-floor slab failure on the southwest quadrant.",
    "surveyCondition": "Standing 3-storey reinforced-concrete skeletal ruin with ground pilotis commercial bays, cantilevered balconies, steel pipe shoring, and collapsed floor slabs with zero intersection to Jigokudan.",
    "centroid": [
      -37.50,
      -108.30
    ],
    "width": 9.40,
    "depth": 19.00,
    "isRuined": true,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        -42.20,
        -117.80
      ],
      [
        -32.80,
        -117.80
      ],
      [
        -32.80,
        -98.80
      ],
      [
        -42.20,
        -98.80
      ]
    ],
    "holes": []
  },
  {
    "id": "59",
    "sourceId": "190946520",
    "numberLabel": "59",
    "title": "Block 59 · Northern Residential Flats",
    "japaneseName": "59号棟 (住宅・5階建)",
    "yearBuilt": "1953",
    "category": "residential",
    "structureType": "Reinforced concrete, 5 storeys",
    "floors": 5,
    "accessibleFloors": [],
    "baseY": 4,
    "roofY": 19.75,
    "portals": [],
    "connections": [
      "Northern street connecting to hospital courtyard"
    ],
    "historicalRole": "Postwar family apartments.",
    "surveyCondition": "Solid concrete condition.",
    "centroid": [
      -56.07,
      -99.44
    ],
    "width": 21.27,
    "depth": 8.46,
    "isRuined": false,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        -65.12,
        -95.21
      ],
      [
        -65.35,
        -100.25
      ],
      [
        -66.56,
        -100.19
      ],
      [
        -66.71,
        -103.24
      ],
      [
        -57.97,
        -103.67
      ],
      [
        -57.85,
        -101.54
      ],
      [
        -45.74,
        -102.13
      ],
      [
        -45.44,
        -96.16
      ]
    ],
    "holes": []
  },
  {
    "id": "60",
    "sourceId": "507180770",
    "numberLabel": "60",
    "title": "Block 60 · Northern Housing Wing",
    "japaneseName": "60号棟 (住宅・5階建)",
    "yearBuilt": "1953",
    "category": "residential",
    "structureType": "Reinforced concrete, 5 storeys",
    "floors": 5,
    "accessibleFloors": [],
    "baseY": 4,
    "roofY": 19.75,
    "portals": [],
    "connections": [
      "Adjacent to Block 61 and northern hospital courtyard"
    ],
    "historicalRole": "Postwar five-storey reinforced concrete residential block constructed in 1953 as twin apartments alongside Block 61 to accommodate growing colliery families.",
    "surveyCondition": "Reinforced concrete facade standing upright with extensive marine salt crusting, window frames rotted away, and internal partition collapse.",
    "centroid": [
      -56.58,
      -115.22
    ],
    "width": 21.72,
    "depth": 9.52,
    "isRuined": false,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        -65.09,
        -110.46
      ],
      [
        -65.24,
        -116.81
      ],
      [
        -67.37,
        -116.77
      ],
      [
        -67.44,
        -119.75
      ],
      [
        -57.68,
        -119.98
      ],
      [
        -57.62,
        -117.41
      ],
      [
        -45.87,
        -117.68
      ],
      [
        -45.72,
        -110.9
      ]
    ],
    "holes": []
  },
  {
    "id": "61",
    "sourceId": "507180769",
    "numberLabel": "61",
    "title": "Block 61 · Northern Housing Wing",
    "japaneseName": "61号棟 (住宅・5階建)",
    "yearBuilt": "1953",
    "category": "residential",
    "structureType": "Reinforced concrete, 5 storeys",
    "floors": 5,
    "accessibleFloors": [],
    "baseY": 4,
    "roofY": 19.75,
    "portals": [],
    "connections": [
      "Northern residential complex alley"
    ],
    "historicalRole": "Modern postwar five-storey miner apartments erected in 1953. Formed the western wing of the northern domestic housing quarter near the hospital.",
    "surveyCondition": "Structurally stable exterior concrete envelope showing characteristic seawall-facing spalling and surface oxidation.",
    "centroid": [
      -57.27,
      -131.25
    ],
    "width": 21.82,
    "depth": 8.96,
    "isRuined": false,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        -66.21,
        -126.77
      ],
      [
        -66.38,
        -132.5
      ],
      [
        -68.08,
        -132.45
      ],
      [
        -68.18,
        -135.43
      ],
      [
        -58.89,
        -135.73
      ],
      [
        -58.83,
        -133.68
      ],
      [
        -46.57,
        -134.06
      ],
      [
        -46.36,
        -127.38
      ]
    ],
    "holes": []
  },
  {
    "id": "65",
    "sourceId": "190946508",
    "numberLabel": "65",
    "title": "Block 65 · U-Shaped Megastructure Complex",
    "japaneseName": "65号棟 (端島最大・U字型9階建マンモスアパート)",
    "yearBuilt": "1945–1958",
    "category": "residential",
    "structureType": "Reinforced concrete U-plan megastructure, 9–10 storeys, accessible 1F–3F",
    "floors": 9,
    "accessibleFloors": [
      1,
      2,
      3
    ],
    "baseY": 4,
    "roofY": 32.35,
    "portals": [
      {
        "id": "b65-p1",
        "name": "East Courtyard Ground Entrance (1F)",
        "x": -7.5,
        "z": -153,
        "floor": 1,
        "type": "ground"
      },
      {
        "id": "b65-p2",
        "name": "South Courtyard Ground Entrance (1F)",
        "x": -22.5,
        "z": -138.8,
        "floor": 1,
        "type": "ground"
      },
      {
        "id": "b65-p3",
        "name": "North Courtyard Ground Exit (1F)",
        "x": -7.5,
        "z": -163.2,
        "floor": 1,
        "type": "ground"
      },
      {
        "id": "b65-p4",
        "name": "3F Elevated Skybridge Portal (to School 70)",
        "x": 8.8,
        "z": -159.5,
        "floor": 3,
        "type": "skybridge"
      }
    ],
    "connections": [
      "Traversable 3F Elevated Skybridge connecting East Wing to School 70 (y=10.3m)",
      "Vast inner U-shaped courtyard with drainage curbs and ground entrances",
      "Internal concrete stairwells providing seamless access to 1F, 2F, and 3F galleries and flats"
    ],
    "historicalRole": "The largest and most iconic building on Hashima Island. A monumental reinforced concrete megastructure containing 317 apartments housing over 1,500 people. Featured a rooftop kindergarten and play area, nursery school, rooftop garden plots, barber shop, clinic branch, and post office. It stands as the symbol of Gunkanjima's extraordinary urban density.",
    "surveyCondition": "Fully traversable 1F through 3F interior galleries, residential units, and courtyard. Structural skeleton remains colossal; rooftop kindergarten fence stands on the upper crest (y=32.35m).",
    "centroid": [
      -15.11,
      -151.95
    ],
    "width": 51.65,
    "depth": 68.67,
    "isRuined": false,
    "hasAccessibleInterior": true,
    "footprint": [
      [
        -4.21,
        -117.62
      ],
      [
        -4.79,
        -129.65
      ],
      [
        -8.76,
        -129.45
      ],
      [
        -8.56,
        -125.36
      ],
      [
        -40.55,
        -123.82
      ],
      [
        -40.94,
        -131.91
      ],
      [
        -38.25,
        -132.03
      ],
      [
        -38.56,
        -138.5
      ],
      [
        -7.23,
        -140.02
      ],
      [
        -8.55,
        -167.19
      ],
      [
        -35.91,
        -165.87
      ],
      [
        -36.19,
        -171.69
      ],
      [
        -38.69,
        -171.58
      ],
      [
        -38.98,
        -177.43
      ],
      [
        -36.3,
        -177.56
      ],
      [
        -36.52,
        -182.11
      ],
      [
        -7.89,
        -183.51
      ],
      [
        -8.01,
        -185.84
      ],
      [
        1.1,
        -186.29
      ],
      [
        1.23,
        -183.77
      ],
      [
        5.9,
        -183.99
      ],
      [
        6.4,
        -173.61
      ],
      [
        8.03,
        -173.68
      ],
      [
        10.71,
        -118.34
      ],
      [
        2.1,
        -117.93
      ]
    ],
    "holes": []
  },
  {
    "id": "66",
    "sourceId": "190946525",
    "numberLabel": "66",
    "title": "Block 66 · Northern Staff Apartments",
    "japaneseName": "66号棟 (住宅・4階建)",
    "yearBuilt": "1940",
    "category": "residential",
    "structureType": "Reinforced concrete, 4 storeys",
    "floors": 4,
    "accessibleFloors": [],
    "baseY": 4,
    "roofY": 16.6,
    "portals": [],
    "connections": [
      "Northern promenade"
    ],
    "historicalRole": "Staff apartments situated northwest of Block 65.",
    "surveyCondition": "Weathered concrete frame.",
    "centroid": [
      -58.43,
      -154.51
    ],
    "width": 26.05,
    "depth": 28.57,
    "isRuined": false,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        -69.31,
        -140.23
      ],
      [
        -69.55,
        -145.92
      ],
      [
        -71.11,
        -145.84
      ],
      [
        -71.46,
        -153.95
      ],
      [
        -70.25,
        -154.01
      ],
      [
        -70.83,
        -167.74
      ],
      [
        -45.92,
        -168.8
      ],
      [
        -45.41,
        -156.69
      ],
      [
        -64.93,
        -155.87
      ],
      [
        -64.55,
        -146.96
      ],
      [
        -46.62,
        -147.71
      ],
      [
        -46.35,
        -141.2
      ]
    ],
    "holes": []
  },
  {
    "id": "67",
    "sourceId": "r2576328",
    "numberLabel": "67",
    "title": "Block 67 · Northern Periphery Flats",
    "japaneseName": "67号棟 (住宅・4階建)",
    "yearBuilt": "1950",
    "category": "residential",
    "structureType": "Reinforced concrete, 4 storeys",
    "floors": 4,
    "accessibleFloors": [],
    "baseY": 4,
    "roofY": 16.6,
    "portals": [],
    "connections": [
      "Northern seawall road"
    ],
    "historicalRole": "Residential block on the northernmost seawall edge.",
    "surveyCondition": "Severe salt spray weathering.",
    "centroid": [
      -58.69,
      -182.52
    ],
    "width": 23.12,
    "depth": 20.68,
    "isRuined": false,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        -68.3,
        -172.18
      ],
      [
        -68.74,
        -183.85
      ],
      [
        -70.09,
        -183.8
      ],
      [
        -70.25,
        -187.97
      ],
      [
        -68.8,
        -188.02
      ],
      [
        -68.96,
        -192.04
      ],
      [
        -47.9,
        -192.86
      ],
      [
        -47.13,
        -172.99
      ]
    ],
    "holes": [
      [
        [
          -59.45,
          -180.02
        ],
        [
          -59.59,
          -184.97
        ],
        [
          -48.92,
          -185.26
        ],
        [
          -48.79,
          -180.32
        ]
      ]
    ]
  },
  {
    "id": "68",
    "sourceId": "190946518",
    "numberLabel": "68",
    "title": "Block 68 · Hashima Hospital Annex & Isolation Ward",
    "japaneseName": "68号棟 (病院別館・隔離病棟・霊安室)",
    "yearBuilt": "1958",
    "category": "civic",
    "structureType": "Reinforced concrete, 2 storeys, isolation hospital & morgue",
    "floors": 2,
    "accessibleFloors": [
      1,
      2
    ],
    "baseY": 4,
    "roofY": 10.3,
    "portals": [
      {
        "id": "b68-ground-entry",
        "name": "Block 68 Ground Isolation Entrance (1F)",
        "x": -45.45,
        "z": -200.2,
        "floor": 1,
        "type": "ground"
      },
      {
        "id": "b68-p-bridge-1f",
        "name": "Block 68 Connector Bridge Portal (1F)",
        "x": -41.8,
        "z": -203.25,
        "floor": 1,
        "type": "skybridge"
      },
      {
        "id": "b68-p-bridge-2f",
        "name": "Block 68 Connector Bridge Portal (2F)",
        "x": -41.8,
        "z": -203.25,
        "floor": 2,
        "type": "skybridge"
      },
      {
        "id": "b68-roof-exit",
        "name": "Block 68 Rooftop Access Portal",
        "x": -61.2,
        "z": -207.2,
        "floor": 2,
        "type": "gallery"
      }
    ],
    "connections": [
      "Two-story covered connector walkway (渡り廊下) linking to Block 69 at 1F (y=4.0m) and 2F (y=7.15m)",
      "Ground-level courtyard access adjacent to northern seawall and Block 65 north wing",
      "Enclosed medical transfer corridor connecting isolation quarantine wards to central hospital surgery/X-ray suites"
    ],
    "historicalRole": "Dedicated isolation wing for infectious disease containment and post-mortem morgue. Provided critical quarantine during epidemics on the crowded island.",
    "surveyCondition": "Solid 2-storey concrete structure.",
    "centroid": [
      -53.67,
      -204.53
    ],
    "width": 24.09,
    "depth": 11.17,
    "isRuined": false,
    "hasAccessibleInterior": true,
    "footprint": [
      [
        -65.09,
        -198.96
      ],
      [
        -65.72,
        -208.83
      ],
      [
        -45.62,
        -210.12
      ],
      [
        -45.34,
        -205.68
      ],
      [
        -42.06,
        -205.88
      ],
      [
        -41.63,
        -199.19
      ],
      [
        -45.39,
        -198.95
      ],
      [
        -45.48,
        -200.21
      ]
    ],
    "holes": []
  },
  {
    "id": "69",
    "sourceId": "190946515",
    "numberLabel": "69",
    "title": "Block 69 · Hashima Island Central Hospital",
    "japaneseName": "69号棟 (端島病院本館・4階建)",
    "yearBuilt": "1958",
    "category": "civic",
    "structureType": "Reinforced concrete, 4 storeys, hospital complex",
    "floors": 4,
    "accessibleFloors": [
      1,
      2,
      3,
      4
    ],
    "baseY": 4,
    "roofY": 16.6,
    "portals": [
      {
        "id": "b69-south-main-entry",
        "name": "Block 69 South Main Entrance Portico (1F)",
        "x": -30.8,
        "z": -189.9,
        "floor": 1,
        "type": "ground"
      },
      {
        "id": "b69-p-bridge-1f",
        "name": "Block 69 Connector Bridge Portal (1F)",
        "x": -39.3,
        "z": -203.25,
        "floor": 1,
        "type": "skybridge"
      },
      {
        "id": "b69-p-bridge-2f",
        "name": "Block 69 Connector Bridge Portal (2F)",
        "x": -39.3,
        "z": -203.25,
        "floor": 2,
        "type": "skybridge"
      },
      {
        "id": "b69-roof-portal",
        "name": "Block 69 Rooftop Terrace Exit Portal",
        "x": -33.5,
        "z": -201.2,
        "floor": 4,
        "type": "gallery"
      }
    ],
    "connections": [
      "Two-story enclosed covered walkway (渡り廊下) connecting to Block 68 Isolation Ward at 1F and 2F",
      "South public hospital avenue connecting to Block 65 North wing and northern seawall",
      "Interior dog-leg concrete staircase linking 1F Clinic/Surgery, 2F Maternity, 3F Inpatient, 4F Staff Quarters, and Rooftop Terrace"
    ],
    "historicalRole": "Comprehensive medical center equipped with advanced surgical operating suites, X-ray machinery, dental clinics, internal medicine wards, and an emergency trauma triage unit for injured miners.",
    "surveyCondition": "Prominent concrete facade with tile cladding fragments and rooftop terrace.",
    "centroid": [
      -28.06,
      -209.47
    ],
    "width": 23.04,
    "depth": 39.57,
    "isRuined": false,
    "hasAccessibleInterior": true,
    "footprint": [
      [
        -36.74,
        -189.68
      ],
      [
        -37.32,
        -201.11
      ],
      [
        -39.37,
        -201
      ],
      [
        -39.58,
        -205.16
      ],
      [
        -37.07,
        -205.28
      ],
      [
        -37.99,
        -223.21
      ],
      [
        -30.77,
        -223.57
      ],
      [
        -31.02,
        -228.55
      ],
      [
        -17.14,
        -229.25
      ],
      [
        -16.54,
        -217.64
      ],
      [
        -26.17,
        -217.16
      ],
      [
        -24.81,
        -190.27
      ]
    ],
    "holes": []
  },
  {
    "id": "school-70",
    "sourceId": "191502692",
    "numberLabel": "70",
    "title": "Block 70 · Hashima Elementary & Junior High School",
    "japaneseName": "端島小中学校 (70号棟・進入可能・3階空中渡り廊下)",
    "yearBuilt": "1958",
    "category": "civic",
    "structureType": "Modern reinforced concrete school, 7 storeys, accessible 1F–3F",
    "floors": 7,
    "accessibleFloors": [
      1,
      2,
      3
    ],
    "baseY": 4,
    "roofY": 26.05,
    "portals": [
      {
        "id": "s70-p1",
        "name": "Main Courtyard Entrance (1F)",
        "x": 48.5,
        "z": -154.8,
        "floor": 1,
        "type": "ground"
      },
      {
        "id": "s70-p2",
        "name": "3F Elevated Skybridge Portal (from B65)",
        "x": 11.6,
        "z": -159.5,
        "floor": 3,
        "type": "skybridge"
      }
    ],
    "connections": [
      "3F Elevated Skybridge connecting western corridor directly to Block 65 (y=10.3m)",
      "Ground courtyard faces Gymnasium / Auditorium (Block 71)",
      "Interior concrete central stairwell serving classrooms across 1F, 2F, and 3F"
    ],
    "historicalRole": "Seven-storey modern educational complex. Floors 1F–4F served elementary school pupils; floors 5F–7F housed junior high school students, specialized science laboratories, music rooms, and library. Boasted Japan's first modern rooftop school swimming pool.",
    "surveyCondition": "Accessible 1F–3F interior featuring wide classroom corridors, blackboards, teacher desks, and skybridge access to Block 65.",
    "centroid": [
      38.16,
      -160.84
    ],
    "width": 55.55,
    "depth": 19.43,
    "isRuined": false,
    "hasAccessibleInterior": true,
    "footprint": [
      [
        10.38,
        -166.21
      ],
      [
        65.12,
        -170.56
      ],
      [
        65.93,
        -160.42
      ],
      [
        62.28,
        -160.13
      ],
      [
        62.62,
        -155.82
      ],
      [
        39.73,
        -154
      ],
      [
        39.57,
        -156.06
      ],
      [
        30.47,
        -155.35
      ],
      [
        30.76,
        -151.63
      ],
      [
        24.48,
        -151.13
      ],
      [
        24.35,
        -152.81
      ],
      [
        15.17,
        -152.09
      ],
      [
        14.98,
        -154.46
      ],
      [
        11.34,
        -154.18
      ]
    ],
    "holes": []
  },
  {
    "id": "gym-71",
    "sourceId": "190946507",
    "numberLabel": "71",
    "title": "Block 71 · School Gymnasium & Civic Auditorium",
    "japaneseName": "端島小中学校体育館 (71号棟・鉄骨トラス屋根)",
    "yearBuilt": "1970",
    "category": "civic",
    "structureType": "Reinforced concrete lower walls, ruined steel pitched roof trusses",
    "floors": 2,
    "accessibleFloors": [
      1
    ],
    "baseY": 4,
    "roofY": 10.3,
    "portals": [
      {
        "id": "g71-p1",
        "name": "Main South Court Entrance (1F)",
        "x": 20.4,
        "z": -138.2,
        "floor": 1,
        "type": "ground"
      },
      {
        "id": "g71-p2",
        "name": "Open West Court Entrance (1F)",
        "x": 18.1,
        "z": -130.0,
        "floor": 1,
        "type": "ground"
      }
    ],
    "connections": [
      "Faces School 70 across open central school playground with generous 15m clearance"
    ],
    "historicalRole": "Combined school gymnasium and island civic auditorium used for badminton, basketball, cultural ceremonies, and film screenings. The final permanent building constructed before mine closure.",
    "surveyCondition": "Traversable 2-story interior with 1F Judo/Kendo dojos and school-meal cauldrons, concrete stairwell, and 2F hardwood athletic hall under 7 steel roof trusses with skyward breach.",
    "centroid": [
      31.0,
      -130.0
    ],
    "width": 25.8,
    "depth": 16.4,
    "isRuined": true,
    "hasAccessibleInterior": true,
    "footprint": [
      [
        43.9,
        -121.8
      ],
      [
        18.1,
        -121.8
      ],
      [
        18.1,
        -138.2
      ],
      [
        43.9,
        -138.2
      ]
    ],
    "holes": []
  },
  {
    "id": "fitter",
    "sourceId": "190946524",
    "numberLabel": "Fitter",
    "title": "Mechanical Fitter & Machine Workshop",
    "japaneseName": "仕上工場 (工作修理工場)",
    "yearBuilt": "1925",
    "category": "industrial",
    "structureType": "Reinforced concrete & steel frame, 2 storeys",
    "floors": 2,
    "accessibleFloors": [],
    "baseY": 4,
    "roofY": 10.3,
    "portals": [],
    "connections": [
      "Southern industrial perimeter road"
    ],
    "historicalRole": "High-capacity machine shop repairing underground coal drills, locomotives, mine carts, and slurry pumps.",
    "surveyCondition": "Ruined open industrial frame with machine foundation beds.",
    "centroid": [
      -10.67,
      187.57
    ],
    "width": 14.94,
    "depth": 16.63,
    "isRuined": true,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        -18.14,
        193.67
      ],
      [
        -15.03,
        179.26
      ],
      [
        -3.2,
        181.88
      ],
      [
        -5.66,
        193.25
      ],
      [
        -7.33,
        192.99
      ],
      [
        -8.03,
        195.89
      ]
    ],
    "holes": []
  },
  {
    "id": "office",
    "sourceId": "507180765",
    "numberLabel": "Office",
    "title": "Colliery Administrative Office Ruins",
    "japaneseName": "会社事務所跡",
    "yearBuilt": "1928",
    "category": "administrative",
    "structureType": "Reinforced concrete, 2 storeys, ruined",
    "floors": 2,
    "accessibleFloors": [],
    "baseY": 4,
    "roofY": 10.3,
    "portals": [],
    "connections": [
      "Colliery main entrance apron"
    ],
    "historicalRole": "Housed mine operations administration, shift log distribution, and accounting offices.",
    "surveyCondition": "Partially collapsed concrete frame and floor slabs.",
    "centroid": [
      23.51,
      132.05
    ],
    "width": 21.41,
    "depth": 29.29,
    "isRuined": true,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        12.8,
        141.79
      ],
      [
        24.58,
        146.69
      ],
      [
        34.21,
        122.83
      ],
      [
        22.94,
        117.4
      ]
    ],
    "holes": []
  },
  {
    "id": "management",
    "sourceId": "507180766",
    "numberLabel": "Mgmt",
    "title": "General Colliery Management Building",
    "japaneseName": "総合事務所跡",
    "yearBuilt": "1896 (Third Shaft Winder) / 1932 (RC Office Extension)",
    "category": "administrative",
    "structureType": "Combined Meiji red-brick masonry & reinforced-concrete 2-storey frame with communal bathhouse, warehouse & 2F meeting bridge",
    "floors": 2,
    "accessibleFloors": [
      1,
      2
    ],
    "baseY": 4,
    "roofY": 10.3,
    "portals": [
      {
        "id": "mgmt-p1",
        "name": "Southwest Main Entrance Portal (1F)",
        "x": 28.8,
        "z": 145.6,
        "floor": 1,
        "type": "ground"
      },
      {
        "id": "mgmt-p2",
        "name": "North Monumental Meiji Brick Arch Gateway (1F)",
        "x": 49.5,
        "z": 114.8,
        "floor": 1,
        "type": "ground"
      },
      {
        "id": "mgmt-p3",
        "name": "East Service Alley Portal (1F)",
        "x": 58.1,
        "z": 135.2,
        "floor": 1,
        "type": "ground"
      },
      {
        "id": "mgmt-p4",
        "name": "West Miner Shift Entrance Doorway (1F)",
        "x": 30.8,
        "z": 133.0,
        "floor": 1,
        "type": "ground"
      },
      {
        "id": "mgmt-p5",
        "name": "2F Elevated Bridge Abutment Threshold (2F)",
        "x": 31.1,
        "z": 148.1,
        "floor": 2,
        "type": "skybridge"
      }
    ],
    "connections": [
      "North brick archway connects directly to Shaft 2 Pit-Mouth Trestle and Colliery Apron",
      "East service portal connects across alley to South-East Seawall Workshop (OSM 507180773)",
      "West doorway opens onto colliery thoroughfare facing Company Office (OSM 507180765)",
      "Southwest entrance faces Southern Colliery Yard and Shaft 2 Winding House (OSM 191468789)",
      "2F elevated bridge passage connects south across the alley to Colliery Union & Meeting Hall (OSM 507180767)"
    ],
    "historicalRole": "The administrative headquarters and nerve center of Mitsubishi Mining Company operations on Hashima. Incorporated the surviving 1896 (Meiji 29) red-brick winding engine house of the Third Shaft with monumental roman brick arches, later expanded with a 2-story reinforced concrete office structure. Housed mine management, labor administration, clerical bullpen, shift token boards ('出勤札掛'), miners' communal saltwater bathhouse ('鉱員用共同浴場' featuring tiered washdown, deep soaking, and freshwater 'agari-yu' rinse pools), colliery warehouse, and executive conference rooms linked by a 2F covered bridge to the Colliery Union Meeting Hall.",
    "surveyCondition": "Weathered circa-2013 ruin. The monumental northern Meiji red-brick wall and roman arches stand intact with weathered parapet profiles. Reinforced concrete columns, tie beams, and ground-floor slab survive along with the three miners' bathhouse pools, tile wainscot, and winding engine pedestals. The central and northern 2F slabs suffered structural collapse, leaving surviving southern 2F office galleries, central dog-leg concrete stairs, and the cantilevered bridge threshold facing the Meeting Hall.",
    "centroid": [
      44,
      132.62
    ],
    "width": 36.81,
    "depth": 44.07,
    "isRuined": true,
    "hasAccessibleInterior": true,
    "footprint": [
      [
        25.6,
        145.61
      ],
      [
        45.06,
        154.65
      ],
      [
        50.64,
        140.91
      ],
      [
        55.24,
        142.82
      ],
      [
        62.41,
        124.37
      ],
      [
        58.02,
        122.58
      ],
      [
        59.49,
        119.03
      ],
      [
        39.51,
        110.58
      ]
    ],
    "holes": []
  },
  {
    "id": "meeting",
    "sourceId": "507180767",
    "numberLabel": "Meeting",
    "title": "Colliery Meeting Hall (Facility 107)",
    "japaneseName": "鉱山会議室 (107号施設)",
    "yearBuilt": "1935",
    "category": "administrative",
    "structureType": "Reinforced-concrete 2-storey frame with 1F assembly hall, supervisor office & 2F elevated skybridge",
    "floors": 2,
    "accessibleFloors": [1, 2],
    "baseY": 4.04,
    "roofY": 10.32,
    "portals": [
      {
        "id": "meeting-south-main-entrance",
        "name": "South Main Entrance Portal (Southern Apron)",
        "x": 24.24,
        "z": 172.9,
        "floor": 1,
        "type": "ground"
      },
      {
        "id": "meeting-west-service-entrance",
        "name": "West Service Entrance (Winding House Alleyway)",
        "x": 23.14,
        "z": 152.22,
        "floor": 1,
        "type": "ground"
      },
      {
        "id": "meeting-north-bridge-threshold",
        "name": "2F Elevated Skybridge to General Colliery Management Building",
        "x": 27.83,
        "z": 150.87,
        "floor": 2,
        "type": "skybridge"
      }
    ],
    "connections": [
      "Southern colliery apron and Shaft 2 pit apron via south entrance",
      "Western alleyway facing Shaft 2 Winding House (OSM 191468789)",
      "2F elevated skybridge (渡り廊下) connecting north across alleyway to General Colliery Management Building (OSM 507180766)"
    ],
    "historicalRole": "Facility 107 (会議室): Colliery conference and assembly facility constructed circa 1935–1940. Hosted mining management meetings, engineering assemblies, safety briefings, and joint labor-management council sessions (労使協議会). Connected to the General Management Building via a 2F covered skybridge. The official Hashima Coal Mine Labor Union (端島炭鉱労働組合) headquarters was located in Block 65.",
    "surveyCondition": "Weathered circa-2013 2-storey ruin. Monolithic foundation slab, 2-storey RC columns, and 1F perimeter walls survive. The central roof and 2F floor slab suffered structural collapse, creating an open lightwell over the 1F main assembly hall. The 2F elevated skybridge across the northern alleyway survives with cantilever corbel supports, steel I-beams, and pipe handrails connecting to the General Office 2F threshold.",
    "centroid": [
      27.19,
      161.97
    ],
    "width": 15.47,
    "depth": 24.8,
    "isRuined": true,
    "hasAccessibleInterior": true,
    "footprint": [
      [
        20.98,
        164.02
      ],
      [
        19.45,
        172.2
      ],
      [
        29.17,
        174.37
      ],
      [
        30.84,
        165.65
      ],
      [
        34.92,
        153.3
      ],
      [
        24.05,
        149.57
      ],
      [
        22.3,
        154.71
      ],
      [
        23.94,
        155.13
      ]
    ],
    "holes": []
  },
  {
    "id": "winder",
    "sourceId": "191468789",
    "numberLabel": "Winder",
    "title": "Shaft No. 2 Brick Winding Engine House",
    "japaneseName": "第二坑巻揚機室 (赤煉瓦造・進入可能・2階キャットウォーク)",
    "yearBuilt": "1925",
    "category": "industrial",
    "structureType": "English-bond red brick masonry, reinforced concrete pedestals, steel catwalk",
    "floors": 2,
    "accessibleFloors": [
      1,
      2
    ],
    "baseY": 4,
    "roofY": 10.3,
    "portals": [
      {
        "id": "win-p1",
        "name": "North Brick Archway Portal (1F)",
        "x": 11.8,
        "z": 147,
        "floor": 1,
        "type": "ground"
      },
      {
        "id": "win-p2",
        "name": "South Brick Archway Portal (1F)",
        "x": 11.8,
        "z": 164,
        "floor": 1,
        "type": "ground"
      }
    ],
    "connections": [
      "Ground south archway steps out directly beside the St. Elmo Victorian Return Lamp (x=0, z=169)",
      "North archway opens to eastern industrial rail yard and Shaft 2 Coal Bunker",
      "Internal steel staircase rises to the 2F elevated maintenance catwalk at y=7.15m"
    ],
    "historicalRole": "The beating mechanical heart of Hashima Colliery. Housed colossal twin steam and electric winding drums that hoisted miners and coal cars 600+ meters up and down Shaft No. 2 at speeds up to 40 km/h.",
    "surveyCondition": "Fully traversable interior with historic red brick archways, massive concrete engine plinths, and elevated steel catwalk overlooking the machinery floor.",
    "centroid": [
      10.01,
      155.97
    ],
    "width": 26.45,
    "depth": 22.98,
    "isRuined": true,
    "hasAccessibleInterior": true,
    "footprint": [
      [
        3.14,
        144.48
      ],
      [
        -3.21,
        159.49
      ],
      [
        16,
        167.46
      ],
      [
        23.24,
        149.34
      ],
      [
        11.68,
        144.49
      ],
      [
        10.35,
        147.66
      ]
    ],
    "holes": []
  },
  {
    "id": "filter",
    "sourceId": "191468790",
    "numberLabel": "Filter",
    "title": "Oliver Rotary Vacuum Filter Plant",
    "japaneseName": "オリバーフィルター室 (脱水処理場)",
    "yearBuilt": "1938",
    "category": "industrial",
    "structureType": "Reinforced concrete, 2 storeys",
    "floors": 2,
    "accessibleFloors": [
      1,
      2
    ],
    "baseY": 4,
    "roofY": 10.3,
    "portals": [
      {
        "id": "filter-portal-south",
        "name": "South Colliery Yard Main Entrance",
        "floor": 1,
        "x": 41.7,
        "z": -33.2,
        "type": "ground"
      },
      {
        "id": "filter-portal-east-1",
        "name": "East Coal Apron Logistics Portal",
        "floor": 1,
        "x": 47.0,
        "z": -10.0,
        "type": "ground"
      },
      {
        "id": "filter-portal-east-2",
        "name": "East Coal Apron Thickener Access",
        "floor": 1,
        "x": 47.0,
        "z": 3.0,
        "type": "ground"
      },
      {
        "id": "filter-portal-north",
        "name": "North Flotation Plant Transfer Portal",
        "floor": 1,
        "x": 41.7,
        "z": 12.8,
        "type": "ground"
      }
    ],
    "connections": [
      "Slurry pipelines from Thickener basin; adjacent to Rubble Scramble 2"
    ],
    "historicalRole": "Housed continuous rotary drum vacuum filters that dehydrated coal slurry into solid coking coal cake ready for transport.",
    "surveyCondition": "Concrete frame and twin horizontal pressurized steel storage tanks standing in yard.",
    "centroid": [
      41.69,
      -10.36
    ],
    "width": 11.81,
    "depth": 46.97,
    "isRuined": true,
    "hasAccessibleInterior": true,
    "footprint": [
      [
        47.59,
        12.92
      ],
      [
        36.71,
        13.13
      ],
      [
        35.78,
        -33.63
      ],
      [
        46.65,
        -33.84
      ]
    ],
    "holes": []
  },
  {
    "id": "substation",
    "sourceId": "191468792",
    "numberLabel": "Substation",
    "title": "Hashima Central Electrical Substation",
    "japaneseName": "中央変電所",
    "yearBuilt": "1925",
    "category": "industrial",
    "structureType": "Heavy reinforced concrete blast-resistant vault",
    "floors": 1,
    "accessibleFloors": [],
    "baseY": 4,
    "roofY": 7.15,
    "portals": [],
    "connections": [
      "Adjacent to Shaft 4 and northern industrial yard"
    ],
    "historicalRole": "Received undersea 6,600V electrical power cables laid across the seabed from mainland Kyushu, stepping down voltage for underground pumps and winders.",
    "surveyCondition": "Blast-resistant concrete walls stand fully intact.",
    "centroid": [
      27.23,
      -101.79
    ],
    "width": 12.5,
    "depth": 14.28,
    "isRuined": true,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        32.78,
        -108.93
      ],
      [
        20.98,
        -108.67
      ],
      [
        21.61,
        -94.77
      ],
      [
        22.66,
        -94.65
      ],
      [
        33.48,
        -95.31
      ],
      [
        33.02,
        -107.06
      ]
    ],
    "holes": []
  },
  {
    "id": "blower",
    "sourceId": "507180749",
    "numberLabel": "Blower",
    "title": "Main Ventilation Blower House",
    "japaneseName": "主扇風機室 (ブロワー室)",
    "yearBuilt": "1935",
    "category": "industrial",
    "structureType": "Heavy concrete ventilation housing",
    "floors": 1,
    "accessibleFloors": [],
    "baseY": 4,
    "roofY": 7.15,
    "portals": [],
    "connections": [
      "Air shaft duct to subterranean colliery"
    ],
    "historicalRole": "Continuous forced-air ventilation facility crucial to prevent methane gas buildup in the ultra-deep, humid undersea galleries.",
    "surveyCondition": "Concrete aircourse tunnels and fan housing intact.",
    "centroid": [
      71.36,
      60.52
    ],
    "width": 6.31,
    "depth": 10.78,
    "isRuined": true,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        68.21,
        55.51
      ],
      [
        68.56,
        65.91
      ],
      [
        74.52,
        65.71
      ],
      [
        74.2,
        55.13
      ]
    ],
    "holes": []
  },
  {
    "id": "dolphin-south",
    "sourceId": "507180772",
    "numberLabel": "Dolphin-South",
    "title": "Coal Preparation South Sorting Terrace & Pipe Yard",
    "japaneseName": "ドルフィン南選炭テラス・配管ヤード (選炭工場南側テラス)",
    "yearBuilt": "1940–1955",
    "category": "industrial",
    "structureType": "Reinforced concrete sorting terrace, stepped equipment foundations, and 5-bent steel utility pipe trestle",
    "floors": 1,
    "accessibleFloors": [
      1
    ],
    "baseY": 4.04,
    "roofY": 8.10,
    "portals": [
      {
        "id": "dolphin-south-north-portal",
        "name": "North Gateway to Blower House Alley",
        "x": 63.5,
        "z": 69.4,
        "floor": 1,
        "type": "ground"
      },
      {
        "id": "dolphin-south-east-portal",
        "name": "East Breach Portal to Coastal Apron & Dolphin Pier",
        "x": 71.1,
        "z": 76.0,
        "floor": 1,
        "type": "ground"
      },
      {
        "id": "dolphin-south-south-portal",
        "name": "South Yard Transit to Coal Bunker",
        "x": 63.5,
        "z": 84.8,
        "floor": 1,
        "type": "ground"
      }
    ],
    "connections": [
      "North gateway connects directly to Blower House (OSM 507180749) southern access alley",
      "Overhead 450mm compressed air main connects directly to Blower House discharge manifold at Z = 66.2m",
      "East portal connects to eastern coastal seawall apron and Dolphin Pier visitor route",
      "South corridor and utility pipe bridge connect directly to Shaft 2 Coal Bunker (OSM 507180764)"
    ],
    "historicalRole": "Served as the primary outdoor processing and utility junction south of the main coal washing plant. Supported froth flotation separation cells, vibrating dewatering screens, slurry collection trenches, and the main 5-bent steel utility pipe bridge carrying high-pressure wash-water, slurry transfer lines, and 450mm pulsating compressed air from the Blower House.",
    "surveyCondition": "Surviving reinforced concrete polygonal terrace slab with tiered machinery deck, column stumps with exposed rebar cages, retaining walls, drainage gutters, and restored 5-bent steel pipe bridge.",
    "centroid": [
      63.52,
      77.37
    ],
    "width": 20.61,
    "depth": 17.66,
    "isRuined": true,
    "hasAccessibleInterior": true,
    "footprint": [
      [
        73.82,
        73.04
      ],
      [
        63.11,
        70.52
      ],
      [
        54.68,
        68.54
      ],
      [
        53.21,
        78.26
      ],
      [
        68.42,
        86.2
      ],
      [
        69.02,
        84.73
      ],
      [
        69.46,
        83.64
      ]
    ],
    "holes": []
  },
  {
    "id": "shaft2-bunker",
    "sourceId": "507180764",
    "numberLabel": "Shaft 2 Trestle",
    "title": "No. 2 Pit-Mouth Trestle & Raw-Coal Bunker",
    "japaneseName": "二坑口桟橋・原炭ポケット貯炭ホッパー",
    "yearBuilt": "1953",
    "category": "industrial",
    "structureType": "Reinforced concrete bents & hopper with steel rail trestle, 2 storeys",
    "floors": 2,
    "accessibleFloors": [
      1,
      2
    ],
    "baseY": 4,
    "roofY": 8.82,
    "portals": [
      {
        "id": "shaft2-north-portal",
        "name": "North Apron Gateway to Dolphin-South",
        "x": 64.0,
        "z": 97.0,
        "floor": 1,
        "type": "ground"
      },
      {
        "id": "shaft2-south-portal",
        "name": "South Approach from Winder & General Office",
        "x": 56.0,
        "z": 101.0,
        "floor": 1,
        "type": "ground"
      },
      {
        "id": "shaft2-east-portal",
        "name": "East Portal to Seawall Boardwalk",
        "x": 75.0,
        "z": 110.0,
        "floor": 1,
        "type": "ground"
      }
    ],
    "connections": [
      "North yard connects directly to Dolphin-South Coal Sorting Terrace & Pipe Yard (OSM 507180772)",
      "South rail approach connects to Shaft 2 Winding House (OSM 191468789) and General Office (OSM 507180766)",
      "East corridor opens directly to Eastern Seawall Boardwalk (OSM 163051375) and surviving coastal crane (OSM 507180740)",
      "Under-bunker transfer conveyor gallery heads northwest towards Coal Preparation Plant",
      "Steel access staircase rises along Bent 1 to 2F elevated trestle deck at Y = 8.52m"
    ],
    "historicalRole": "The primary surface raw-coal reception trestle of Hashima Colliery. Underground mine tubs hoisted through Shaft No. 2 were trammed onto the elevated trestle deck, inverted in rotary wagon tipplers, and dumped into the massive reinforced-concrete raw-coal pocket bunker before transfer to the Baum jig coal washer.",
    "surveyCondition": "Surviving reinforced-concrete 7-bent portal trestle, monolithic stepped hopper bunker walls with 45-degree valley slopes, discharge chute throat, dual 610mm narrow-gauge rail tracks with timber sleepers, rotary wagon tippler skeleton, grizzly screen deck, under-bunker conveyor frame, derailed 1-ton mining tub, and anthracite slack mounds.",
    "centroid": [
      65.10,
      105.61
    ],
    "width": 26.13,
    "depth": 17.90,
    "isRuined": true,
    "hasAccessibleInterior": true,
    "footprint": [
      [
        52.03,
        103.69
      ],
      [
        59.37,
        107.15
      ],
      [
        57.12,
        111.93
      ],
      [
        61.72,
        114.11
      ],
      [
        63.87,
        109.32
      ],
      [
        74.89,
        114.56
      ],
      [
        78.16,
        107.43
      ],
      [
        55.35,
        96.66
      ]
    ],
    "holes": []
  },
  {
    "id": "seawall-workshop",
    "sourceId": "507180773",
    "numberLabel": "Workshop",
    "title": "South-East Seawall Workshop Ruins",
    "japaneseName": "南東岸壁作業場跡 (沿岸機器・炭車整備詰所)",
    "yearBuilt": "1936",
    "category": "industrial",
    "structureType": "Reinforced concrete portal bents, monolithic foundation slab, steel monorail girder",
    "floors": 1,
    "accessibleFloors": [
      1
    ],
    "baseY": 4,
    "roofY": 8.5,
    "portals": [
      {
        "id": "ws-p1",
        "name": "North Throat Approach Portal (1F)",
        "x": 81.1,
        "z": 129.8,
        "floor": 1,
        "type": "ground"
      },
      {
        "id": "ws-p2",
        "name": "West General Office Alley Threshold (1F)",
        "x": 73.5,
        "z": 138.5,
        "floor": 1,
        "type": "ground"
      },
      {
        "id": "ws-p3",
        "name": "East Seawall Boardwalk Passage (1F)",
        "x": 80.5,
        "z": 140.2,
        "floor": 1,
        "type": "ground"
      },
      {
        "id": "ws-p4",
        "name": "South Coastal Yard Threshold (1F)",
        "x": 74.5,
        "z": 151.4,
        "floor": 1,
        "type": "ground"
      }
    ],
    "connections": [
      "North throat lane connects directly to Shaft 2 Coal Bunker (OSM 507180764) south yard",
      "West doorway threshold opens into General Management Office (OSM 507180766) eastern courtyard",
      "East ramp links seamlessly onto Eastern Seawall Boardwalk (OSM 163051375) and coal loading quays",
      "South threshold opens into southern coastal colliery apron and Meeting Hall (OSM 507180767)"
    ],
    "historicalRole": "Coastal mechanical service and mine tub repair facility of Hashima Colliery. Underground mine tubs, haulage winch cable blocks, electric pit locomotives, and seawall crane rigging were maintained, repaired, and recalibrated here directly between the General Office yard and the eastern coal loading quays.",
    "surveyCondition": "Surviving monolithic reinforced-concrete foundation slab (Y = 4.04m), 6 structural portal bents with fractured spalled columns, recessed inspection pit (Y = 3.44m), heavy lathe bed plinth, hydraulic wheel press plinth, forge hearth, 610mm narrow-gauge rail tracks with timber sleepers, overhead hoist monorail I-beam, and seawall storm drainage scuppers.",
    "centroid": [
      78.33,
      141.23
    ],
    "width": 12.52,
    "depth": 22.26,
    "isRuined": true,
    "hasAccessibleInterior": true,
    "footprint": [
      [
        81.96,
        130.06
      ],
      [
        80.35,
        129.31
      ],
      [
        69.44,
        151.38
      ],
      [
        79.68,
        151.57
      ],
      [
        79.10,
        146.99
      ],
      [
        79.47,
        138.10
      ]
    ],
    "holes": []
  },
  {
    "id": "flotation",
    "sourceId": "507180750",
    "numberLabel": "Flotation",
    "title": "Coal Froth Flotation Separation Plant",
    "japaneseName": "浮選機室 (微粉炭選別施設)",
    "yearBuilt": "1940",
    "category": "industrial",
    "structureType": "Reinforced concrete, 1 storey",
    "floors": 1,
    "accessibleFloors": [],
    "baseY": 4,
    "roofY": 7.15,
    "portals": [],
    "connections": [
      "Slurry launders connecting to Thickener basin and Filter plant"
    ],
    "historicalRole": "Processed microscopic coal fines using chemical froth flotation cells, recovering premium metallurgical coking coal from wastewater.",
    "surveyCondition": "Open foundation channels and drainage launders.",
    "centroid": [
      37.13,
      19.49
    ],
    "width": 14.36,
    "depth": 11.54,
    "isRuined": true,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        29.95,
        14.12
      ],
      [
        30.42,
        25.26
      ],
      [
        44.31,
        24.77
      ],
      [
        43.96,
        17.22
      ],
      [
        40,
        17.41
      ],
      [
        39.76,
        13.72
      ]
    ],
    "holes": []
  },
  {
    "id": "compressor",
    "sourceId": "507180751",
    "numberLabel": "Compressor",
    "title": "Underground Air Compressor House",
    "japaneseName": "圧気機室",
    "yearBuilt": "1930s",
    "category": "industrial",
    "structureType": "Reinforced concrete, 1 storey",
    "floors": 1,
    "accessibleFloors": [],
    "baseY": 4,
    "roofY": 7.15,
    "portals": [],
    "connections": [
      "Pneumatic pipe trench header to Shaft 4 pithead"
    ],
    "historicalRole": "Generated massive volumes of high-pressure compressed air piped deep into the submarine coalfaces to power pneumatic rock drills and mechanical picks.",
    "surveyCondition": "Concrete roof slab and machine bed recesses intact.",
    "centroid": [
      44.2,
      -87.19
    ],
    "width": 10.23,
    "depth": 17.84,
    "isRuined": true,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        48.07,
        -96.11
      ],
      [
        49.31,
        -78.85
      ],
      [
        40.31,
        -78.27
      ],
      [
        39.08,
        -95.53
      ]
    ],
    "holes": []
  },
  {
    "id": "fourth-shaft",
    "sourceId": "507180752",
    "numberLabel": "Shaft 4",
    "title": "Shaft No. 4 Pithead Headframe & Hoist Enclosure",
    "japaneseName": "第四竪坑上家 (四坑坑口・主要入気坑)",
    "yearBuilt": "1940s",
    "category": "industrial",
    "structureType": "Steel headframe structural remnants, concrete hoist housing",
    "floors": 1,
    "accessibleFloors": [
      1
    ],
    "baseY": 4,
    "roofY": 7.15,
    "portals": [],
    "connections": [
      "Northern industrial rail yard and coal washing complex"
    ],
    "historicalRole": "Primary intake shaft providing ventilation down to the deep subsea mining galleries. Anchored the northern coal extraction rail lines.",
    "surveyCondition": "Steel headframe lower bents and concrete pit mouth slab preserved.",
    "centroid": [
      40.55,
      -101.37
    ],
    "width": 15.05,
    "depth": 12.11,
    "isRuined": true,
    "hasAccessibleInterior": true,
    "footprint": [
      [
        33.48,
        -95.31
      ],
      [
        39.08,
        -95.53
      ],
      [
        48.07,
        -96.11
      ],
      [
        47.64,
        -107.42
      ],
      [
        33.02,
        -107.06
      ]
    ],
    "holes": []
  },
  {
    "id": "fan",
    "sourceId": "507180753",
    "numberLabel": "Fan",
    "title": "North Auxiliary Exhaust Fan House",
    "japaneseName": "扇風機圧気機室",
    "yearBuilt": "1935",
    "category": "industrial",
    "structureType": "Concrete blast bunker, 1 storey",
    "floors": 1,
    "accessibleFloors": [],
    "baseY": 4,
    "roofY": 7.15,
    "portals": [],
    "connections": [
      "North sea wall utility corridor"
    ],
    "historicalRole": "Secondary ventilation exhaust house.",
    "surveyCondition": "Concrete shell intact.",
    "centroid": [
      28.78,
      -83.41
    ],
    "width": 12.25,
    "depth": 23.81,
    "isRuined": true,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        33.48,
        -95.31
      ],
      [
        34.91,
        -72.16
      ],
      [
        24.08,
        -71.5
      ],
      [
        22.66,
        -94.65
      ]
    ],
    "holes": []
  },
  {
    "id": "east-store",
    "sourceId": "190946527",
    "numberLabel": "East Store",
    "title": "Eastern Colliery Materials Storehouse",
    "japaneseName": "資材倉庫 (東側重機材庫)",
    "yearBuilt": "1930",
    "category": "service",
    "structureType": "Reinforced concrete, 1 storey",
    "floors": 1,
    "accessibleFloors": [],
    "baseY": 4,
    "roofY": 7.15,
    "portals": [],
    "connections": [
      "East rail siding"
    ],
    "historicalRole": "Stored heavy replacement steel cables, rail ties, and mechanical spares.",
    "surveyCondition": "Solid concrete perimeter walls.",
    "centroid": [
      70.17,
      -123.97
    ],
    "width": 20.48,
    "depth": 31.55,
    "isRuined": true,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        65.51,
        -108.2
      ],
      [
        59.93,
        -137.94
      ],
      [
        69.11,
        -139.75
      ],
      [
        71.94,
        -124.52
      ],
      [
        77.49,
        -125.42
      ],
      [
        80.41,
        -109.55
      ],
      [
        74.69,
        -109.87
      ]
    ],
    "holes": []
  },
  {
    "id": "north-store",
    "sourceId": "507180746",
    "numberLabel": "North Store",
    "title": "Northern Timber & Equipment Storehouse",
    "japaneseName": "資材倉庫 (北側坑木・資材庫)",
    "yearBuilt": "1930",
    "category": "service",
    "structureType": "Reinforced concrete, 1 storey",
    "floors": 1,
    "accessibleFloors": [],
    "baseY": 4,
    "roofY": 7.15,
    "portals": [],
    "connections": [
      "North mine apron"
    ],
    "historicalRole": "Timber yard and storage facility for underground roof support props.",
    "surveyCondition": "Ruined concrete storage bay.",
    "centroid": [
      73.47,
      -144.71
    ],
    "width": 7.74,
    "depth": 8.88,
    "isRuined": true,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        69.6,
        -148.05
      ],
      [
        71.07,
        -140.27
      ],
      [
        77.34,
        -141.54
      ],
      [
        75.62,
        -149.15
      ]
    ],
    "holes": []
  },
  {
    "id": "water-reservoir",
    "sourceId": "507180756",
    "numberLabel": "Reservoir",
    "title": "High-Spine Concrete Water Reservoirs",
    "japaneseName": "貯水槽 (山頂淡水配水槽・標高36m)",
    "yearBuilt": "1957",
    "category": "service",
    "structureType": "Open-top reinforced-concrete reservoir: Taishō-era main tank with seawater and fresh-water cells, plus a narrow post-war receiving annex (1957)",
    "floors": 1,
    "accessibleFloors": [],
    "baseY": 35.8,
    "roofY": 38.95,
    "portals": [],
    "connections": [
      "Wrapped by Upper-Spine Promenade Reservoir Overlook Deck"
    ],
    "historicalRole": "Summit storage tank on Hashima's highest ridge, beside the later lighthouse. Before the 1957 submarine main it held seawater pumped from the harbour for flushing and washing (marked 海水タンク on late-1940s maps); by closure it held both seawater and fresh water, the fresh fraction estimated by former islanders at about one third. From 1957 the siphoned 6.5 km main from Nomo Peninsula discharged here, and the tank fed the apartment blocks downhill by gravity. The seaward end is post-war work; the rest is late-Taishō construction. Capacity is not reliably documented — the cited 450 t and 25 m3 figures conflict, so no figure is asserted.",
    "surveyCondition": "Open-top reinforced-concrete tank, structurally sound but weathered: spalled wall faces, exposed reinforcement at the north-east coping, silted floors and no standing water by 2013. The compartments are sealed storage and are not walkable.",
    "centroid": [
      10.27,
      73.27
    ],
    "width": 9.65,
    "depth": 28.38,
    "isRuined": false,
    "hasAccessibleInterior": false,
    "footprint": [
      [
        5.44,
        86.09
      ],
      [
        11.05,
        87.46
      ],
      [
        15.09,
        68.02
      ],
      [
        13.21,
        64.93
      ],
      [
        14.27,
        60.65
      ],
      [
        12.87,
        60.36
      ],
      [
        13.06,
        59.41
      ],
      [
        11.61,
        59.08
      ]
    ],
    "holes": []
  }
];

// Lookup helper
export const BUILDING_BY_ID: Record<string, CatalogBuilding> = Object.fromEntries(SURVEYED_BUILDINGS_CATALOG.map(b => [b.id, b]));