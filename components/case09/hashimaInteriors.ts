import type { Point } from "./hashimaSurvey";
import {
  GALLERY_DECKS,
  GALLERY_RAIL_COLLIDERS,
  TOWER_COLLIDER,
  UPPER_DRUM_COLLIDER,
  DECK_WORLD_Y,
  SHELTER,
  isGalleryDeckPoint,
} from "./hashimaLighthousePlan";
import { SURVEY_BUILDINGS, inBuilding } from "./hashimaSurvey";
import { gsiHeight } from "./hashimaTopography";
import { expandLegacyInteriors } from "./hashimaInteriorExpansion";
import { insideLegacyShaft } from "./hashimaLegacyShafts";
import { RESERVOIR_STEPS, reservoirWallColliders } from "./hashimaReservoirPlan";
import {
  planHeight,
  planSurface,
  planPortal,
  planSegmentPortal,
  hasBuildingPlan,
} from "./hashimaBuildingPlans";

export const INTERIOR_FLOOR_H = 3.15;
export const LEVEL_Y = [
  4.0,
  4.0 + INTERIOR_FLOOR_H,
  4.0 + INTERIOR_FLOOR_H * 2,
] as const;

export interface InteriorDeck {
  id: string;
  buildingId: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  y: number;
  /** True for exterior balconies, skybridges, catwalks, or stair landings exposed to night sky */
  openSky?: boolean;
}

export interface InteriorStair {
  id: string;
  buildingId: string;
  a: Point;
  b: Point;
  y0: number;
  y1: number;
  width: number;
  /** Optional material hint: concrete (residential/school) or steel (industrial catwalk) */
  kind?: "concrete" | "steel";
  /** Render solid retaining side parapets for exterior rock stairs */
  exterior?: boolean;
}

export interface BuildingPortal {
  id: string;
  buildingId: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  floor: number; // 0 = 1F, 1 = 2F, 2 = 3F
}

export interface InteriorWallBox {
  buildingId: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
  mat:
    | "concrete"
    | "plaster"
    | "brick"
    | "wood"
    | "darkIron"
    | "rust"
    | "tile"
    | "chalkboard"
    | "rubble";
  /** If true, produces a gameplay collider box in COLLIDERS */
  solid?: boolean;
  /** If true, produces collision only without generating a visual mesh in HashimaInteriorsMesh */
  invisible?: boolean;
}

export interface InteriorZoneMeta {
  id: string;
  name: string;
  center: Point;
  cullRadius: number;
}

export const INTERIOR_ZONES: readonly InteriorZoneMeta[] = [
  { id: "30", name: "Building 30", center: [-4, 125], cullRadius: 95 },
  { id: "65", name: "Building 65", center: [-14, -152], cullRadius: 115 },
  {
    id: "school-70",
    name: "Building 70 School",
    center: [36, -161],
    cullRadius: 105,
  },
  {
    id: "canyon-17-18",
    name: "Buildings 17–18 Canyon",
    center: [-34, -61],
    cullRadius: 95,
  },
  {
    id: "winder",
    name: "Shaft 2 Winding House",
    center: [10, 155],
    cullRadius: 90,
  },
  {
    id: "jigokudan",
    name: "Jigokudan (Stairway to Hell)",
    center: [-26, -86],
    cullRadius: 140,
  },
  {
    id: "spine",
    name: "Central Ridge Spine",
    center: [0, 0],
    cullRadius: 180,
  },
  {
    id: "hospital",
    name: "Hashima Hospital & Isolation Ward (Blocks 68 & 69)",
    center: [-38, -209],
    cullRadius: 110,
  },
  {
    id: "blower",
    name: "Building 111: Coal-Washing Blower Machinery Room (水洗機ブロワー室)",
    center: [71.36, 60.52],
    cullRadius: 90,
  },
  {
    id: "dolphin-south",
    name: "Dolphin-South Coal Sorting Terrace & Pipe Yard (ドルフィン南選炭テラス・配管ヤード)",
    center: [63.52, 77.37],
    cullRadius: 90,
  },
  {
    id: "shaft2-bunker",
    name: "Shaft 2 Coal Bunker & Screening Hall (二坑口桟橋・石炭積込設備)",
    center: [65.10, 105.61],
    cullRadius: 90,
  },
  {
    id: "seawall-workshop",
    name: "South-East Seawall Workshop Ruins (南東岸壁作業場跡)",
    center: [78.33, 141.23],
    cullRadius: 90,
  },
  {
    id: "management",
    name: "General Colliery Management Building (総合事務所跡)",
    center: [44.0, 132.6],
    cullRadius: 90,
  },
  {
    id: "meeting",
    name: "Colliery Meeting Hall (鉱山会議室 · Facility 107)",
    center: [27.19, 161.97],
    cullRadius: 85,
  },
  {
    id: "prow-hall-507180774",
    name: "Southern Prow Service Hall & Workshop Ruins (南舳先サービスホール・製缶鍛冶工場跡)",
    center: [-27.90, 202.03],
    cullRadius: 85,
  },
  {
    id: "3",
    name: "Block 3 Senior Management Housing (3号棟・幹部職員社宅)",
    center: [7.00, -15.63],
    cullRadius: 95,
  },
  {
    id: "190946506",
    name: "Block 3 Senior Management Housing (3号棟・幹部職員社宅)",
    center: [7.00, -15.63],
    cullRadius: 95,
  },
  {
    id: "8",
    name: "Block 8 Upper Ridge Housing & Ueburo Bathhouse (8号棟・上風呂・職員社宅)",
    center: [-9.20, 33.75],
    cullRadius: 65,
  },
  {
    id: "507180736",
    name: "Block 8 Upper Ridge Housing & Ueburo Bathhouse (8号棟・上風呂・職員社宅)",
    center: [-9.20, 33.75],
    cullRadius: 65,
  },
];

const SPINE_TOP_Y = gsiHeight(0, 30.63);

/** Exterior facade & perimeter collider cutouts for real walk-in entrances & elevated skybridges */
export const BUILDING_PORTALS: BuildingPortal[] = [
  // Building 30: East Passage (1F) + South Lightwell Doorway (1F) + Lightwell Gallery Openings (2F & 3F)
  {
    id: "b30-east-passage",
    buildingId: "30",
    minX: -8.6,
    maxX: 12.0,
    minZ: 125.5,
    maxZ: 129.0,
    floor: 0,
  },
  {
    id: "b30-lightwell-south-1f",
    buildingId: "30",
    minX: -5.5,
    maxX: -2.5,
    minZ: 121.8,
    maxZ: 124.8,
    floor: 0,
  },
  {
    id: "b30-lightwell-west-1f",
    buildingId: "30",
    minX: -9.2,
    maxX: -6.4,
    minZ: 125.8,
    maxZ: 128.8,
    floor: 0,
  },
  {
    id: "b30-lightwell-south-2f",
    buildingId: "30",
    minX: -6.5,
    maxX: -1.5,
    minZ: 121.8,
    maxZ: 124.8,
    floor: 1,
  },
  {
    id: "b30-lightwell-south-3f",
    buildingId: "30",
    minX: -6.5,
    maxX: -1.5,
    minZ: 121.8,
    maxZ: 124.8,
    floor: 2,
  },

  // Building 65: Courtyard Ground Entrances (1F), Hillside Bridges (2F/4F/7F), and 3F School 70 Skybridge
  {
    id: "b65-east-entry-1f",
    buildingId: "65",
    minX: -9.5,
    maxX: -5.4,
    minZ: -155.0,
    maxZ: -150.5,
    floor: 0,
  },
  {
    id: "b65-south-entry-1f",
    buildingId: "65",
    minX: -26.5,
    maxX: -20.5,
    minZ: -141.0,
    maxZ: -136.5,
    floor: 0,
  },
  {
    id: "b65-north-courtyard-exit-1f",
    buildingId: "65",
    minX: -27.5,
    maxX: -22.5,
    minZ: -169.0,
    maxZ: -164.5,
    floor: 0,
  },
  {
    id: "b65-north-ne-courtyard-1f",
    buildingId: "65",
    minX: -9.5,
    maxX: -5.4,
    minZ: -166.0,
    maxZ: -161.5,
    floor: 0,
  },
  {
    id: "b65-school-bridge-3f",
    buildingId: "65",
    minX: 4.0,
    maxX: 13.5,
    minZ: -161.5,
    maxZ: -157.5,
    floor: 2,
  },
  {
    id: "b65-hillside-bridge-2f",
    buildingId: "65",
    minX: 9.0,
    maxX: 15.0,
    minZ: -149.5,
    maxZ: -146.5,
    floor: 1,
  },
  {
    id: "b65-hillside-bridge-4f",
    buildingId: "65",
    minX: 9.0,
    maxX: 16.0,
    minZ: -163.5,
    maxZ: -160.5,
    floor: 3,
  },
  {
    id: "b65-hillside-bridge-7f",
    buildingId: "65",
    minX: 9.0,
    maxX: 17.0,
    minZ: -156.5,
    maxZ: -153.5,
    floor: 6,
  },

  // School 70: Open Courtyard Entrance (1F, clear of Gym 71!) + 3F West Bridge Portal from Building 65
  {
    id: "s70-main-entry-1f",
    buildingId: "school-70",
    minX: 46.5,
    maxX: 50.5,
    minZ: -157.2,
    maxZ: -152.5,
    floor: 0,
  },
  {
    id: "s70-bridge-west-3f",
    buildingId: "school-70",
    minX: 9.0,
    maxX: 14.2,
    minZ: -161.5,
    maxZ: -157.5,
    floor: 2,
  },

  // Building 18: South Alley Entrance (1F) + North 3F Canyon Skybridge Portal
  {
    id: "b18-south-entry-1f",
    buildingId: "18",
    minX: -34.5,
    maxX: -30.5,
    minZ: -52.2,
    maxZ: -47.0,
    floor: 0,
  },
  {
    id: "b18-skybridge-3f",
    buildingId: "18",
    minX: -33.8,
    maxX: -29.2,
    minZ: -63.0,
    maxZ: -54.2,
    floor: 2,
  },

  // Building 17: South 3F Canyon Skybridge Portal + North Alley Exit (1F)
  {
    id: "b17-skybridge-3f",
    buildingId: "17",
    minX: -34.6,
    maxX: -29.4,
    minZ: -68.5,
    maxZ: -62.5,
    floor: 2,
  },
  {
    id: "b17-north-exit-1f",
    buildingId: "17",
    minX: -34.5,
    maxX: -30.5,
    minZ: -79.2,
    maxZ: -71.2,
    floor: 0,
  },

  // Shaft 2 Brick Winding House: North & South Brick Archway Entrances (1F)
  {
    id: "winder-north-entry",
    buildingId: "winder",
    minX: 9.5,
    maxX: 14.0,
    minZ: 143.5,
    maxZ: 150.5,
    floor: 0,
  },
  {
    id: "winder-south-entry",
    buildingId: "winder",
    minX: 9.5,
    maxX: 14.0,
    minZ: 159.5,
    maxZ: 168.5,
    floor: 0,
  },

  // Building 3 (Mitsubishi Senior Executive Residence): Main South Grand Entrance Portal
  // Direct walk-in access from the central staircase arrival plaza and south forecourt!
  {
    id: "b3-main-south-entry",
    buildingId: "3",
    minX: 5.6,
    maxX: 8.4,
    minZ: 3.5,
    maxZ: 4.8,
    floor: 0,
  },
  {
    id: "b3-main-south-entry-osm",
    buildingId: "190946506",
    minX: 5.6,
    maxX: 8.4,
    minZ: 3.5,
    maxZ: 4.8,
    floor: 0,
  },
  // Block 3 North Semi-Basement Ground Entry (access to utility tier from Block 2 terrace)
  {
    id: "b3-north-basement-entry",
    buildingId: "3",
    minX: 5.9,
    maxX: 8.1,
    minZ: -36.2,
    maxZ: -34.8,
    floor: 0,
  },
  {
    id: "b3-north-basement-entry-osm",
    buildingId: "190946506",
    minX: 5.9,
    maxX: 8.1,
    minZ: -36.2,
    maxZ: -34.8,
    floor: 0,
  },

  // Block 8 Upper Ridge Housing & Ueburo Bathhouse (8号棟・上風呂・職員社宅)
  // East approach walk-in entrance from Central Spine Promenade
  {
    id: "b8-main-east-entry",
    buildingId: "8",
    minX: -5.0,
    maxX: -4.2,
    minZ: 29.3,
    maxZ: 31.7,
    floor: 0,
  },
  {
    id: "b8-main-east-entry-osm",
    buildingId: "507180736",
    minX: -5.0,
    maxX: -4.2,
    minZ: 29.3,
    maxZ: 31.7,
    floor: 0,
  },
  // West skybridge portal connecting Block 8 to Block 12 upper tier
  {
    id: "b8-west-bridge-entry",
    buildingId: "8",
    minX: -14.2,
    maxX: -13.4,
    minZ: 27.5,
    maxZ: 29.5,
    floor: 0,
  },
  {
    id: "b8-west-bridge-entry-osm",
    buildingId: "507180736",
    minX: -14.2,
    maxX: -13.4,
    minZ: 27.5,
    maxZ: 29.5,
    floor: 0,
  },

  // Hashima Hospital Complex (Blocks 68 & 69)
  {
    id: "b69-south-main-entry",
    buildingId: "69",
    minX: -31.5,
    maxX: -25.5,
    minZ: -191.0,
    maxZ: -188.5,
    floor: 0,
  },
  {
    id: "b68-south-isolation-entry",
    buildingId: "68",
    minX: -55.5,
    maxX: -50.5,
    minZ: -200.0,
    maxZ: -198.0,
    floor: 0,
  },
  {
    id: "b69-bridge-1f",
    buildingId: "69",
    minX: -40.5,
    maxX: -38.5,
    minZ: -205.5,
    maxZ: -201.5,
    floor: 0,
  },
  {
    id: "b68-bridge-1f",
    buildingId: "68",
    minX: -42.5,
    maxX: -40.5,
    minZ: -205.5,
    maxZ: -201.5,
    floor: 0,
  },
  {
    id: "b69-bridge-2f",
    buildingId: "69",
    minX: -40.5,
    maxX: -38.5,
    minZ: -205.5,
    maxZ: -201.5,
    floor: 1,
  },
  {
    id: "b68-bridge-2f",
    buildingId: "68",
    minX: -42.5,
    maxX: -40.5,
    minZ: -205.5,
    maxZ: -201.5,
    floor: 1,
  },
  {
    id: "b69-roof-portal",
    buildingId: "69",
    minX: -30.0,
    maxX: -28.5,
    minZ: -197.5,
    maxZ: -193.5,
    floor: 3,
  },
  {
    id: "b68-roof-portal",
    buildingId: "68",
    minX: -46.5,
    maxX: -45.0,
    minZ: -206.5,
    maxZ: -204.5,
    floor: 1,
  },
  // Building 111: Coal-Washing Blower Machinery Room (507180749)
  {
    id: "blower-west-personnel-door",
    buildingId: "blower",
    minX: 68.0,
    maxX: 68.8,
    minZ: 57.0,
    maxZ: 59.3,
    floor: 0,
  },
  {
    id: "blower-west-equipment-door",
    buildingId: "blower",
    minX: 68.0,
    maxX: 68.8,
    minZ: 60.5,
    maxZ: 63.8,
    floor: 0,
  },
  {
    id: "blower-west-personnel-door-osm",
    buildingId: "507180749",
    minX: 68.0,
    maxX: 68.8,
    minZ: 57.0,
    maxZ: 59.3,
    floor: 0,
  },
  {
    id: "blower-west-equipment-door-osm",
    buildingId: "507180749",
    minX: 68.0,
    maxX: 68.8,
    minZ: 60.5,
    maxZ: 63.8,
    floor: 0,
  },
  // Dolphin-South Coal Sorting Terrace & Pipe Yard (507180772)
  {
    id: "dolphin-south-north-portal",
    buildingId: "dolphin-south",
    minX: 62.0,
    maxX: 65.2,
    minZ: 68.8,
    maxZ: 70.0,
    floor: 0,
  },
  {
    id: "dolphin-south-north-portal-osm",
    buildingId: "507180772",
    minX: 62.0,
    maxX: 65.2,
    minZ: 68.8,
    maxZ: 70.0,
    floor: 0,
  },
  {
    id: "dolphin-south-east-portal",
    buildingId: "dolphin-south",
    minX: 70.6,
    maxX: 71.6,
    minZ: 74.8,
    maxZ: 77.2,
    floor: 0,
  },
  {
    id: "dolphin-south-east-portal-osm",
    buildingId: "507180772",
    minX: 70.6,
    maxX: 71.6,
    minZ: 74.8,
    maxZ: 77.2,
    floor: 0,
  },
  {
    id: "dolphin-south-south-portal",
    buildingId: "dolphin-south",
    minX: 61.0,
    maxX: 66.0,
    minZ: 84.0,
    maxZ: 85.5,
    floor: 0,
  },
  {
    id: "dolphin-south-south-portal-osm",
    buildingId: "507180772",
    minX: 61.0,
    maxX: 66.0,
    minZ: 84.0,
    maxZ: 85.5,
    floor: 0,
  },
  // Shaft 2 Coal Bunker & Screening Hall (507180764)
  {
    id: "shaft2-north-portal",
    buildingId: "shaft2-bunker",
    minX: 60.0,
    maxX: 68.0,
    minZ: 95.5,
    maxZ: 98.5,
    floor: 0,
  },
  {
    id: "shaft2-north-portal-osm",
    buildingId: "507180764",
    minX: 60.0,
    maxX: 68.0,
    minZ: 95.5,
    maxZ: 98.5,
    floor: 0,
  },
  {
    id: "shaft2-south-portal",
    buildingId: "shaft2-bunker",
    minX: 52.0,
    maxX: 60.0,
    minZ: 98.0,
    maxZ: 104.5,
    floor: 0,
  },
  {
    id: "shaft2-south-portal-osm",
    buildingId: "507180764",
    minX: 52.0,
    maxX: 60.0,
    minZ: 98.0,
    maxZ: 104.5,
    floor: 0,
  },
  {
    id: "shaft2-east-portal",
    buildingId: "shaft2-bunker",
    minX: 72.0,
    maxX: 78.5,
    minZ: 106.0,
    maxZ: 114.5,
    floor: 0,
  },
  {
    id: "shaft2-east-portal-osm",
    buildingId: "507180764",
    minX: 72.0,
    maxX: 78.5,
    minZ: 106.0,
    maxZ: 114.5,
    floor: 0,
  },
  // South-East Seawall Workshop Ruins (507180773) Portals
  {
    id: "workshop-north-portal",
    buildingId: "seawall-workshop",
    minX: 79.2,
    maxX: 82.5,
    minZ: 128.5,
    maxZ: 131.2,
    floor: 0,
  },
  {
    id: "workshop-north-portal-osm",
    buildingId: "507180773",
    minX: 79.2,
    maxX: 82.5,
    minZ: 128.5,
    maxZ: 131.2,
    floor: 0,
  },
  {
    id: "workshop-west-portal",
    buildingId: "seawall-workshop",
    minX: 70.0,
    maxX: 75.5,
    minZ: 134.0,
    maxZ: 142.0,
    floor: 0,
  },
  {
    id: "workshop-west-portal-osm",
    buildingId: "507180773",
    minX: 70.0,
    maxX: 75.5,
    minZ: 134.0,
    maxZ: 142.0,
    floor: 0,
  },
  {
    id: "workshop-east-portal",
    buildingId: "seawall-workshop",
    minX: 78.8,
    maxX: 82.5,
    minZ: 136.0,
    maxZ: 144.0,
    floor: 0,
  },
  {
    id: "workshop-east-portal-osm",
    buildingId: "507180773",
    minX: 78.8,
    maxX: 82.5,
    minZ: 136.0,
    maxZ: 144.0,
    floor: 0,
  },
  {
    id: "workshop-south-portal",
    buildingId: "seawall-workshop",
    minX: 69.2,
    maxX: 79.8,
    minZ: 150.2,
    maxZ: 152.5,
    floor: 0,
  },
  {
    id: "workshop-south-portal-osm",
    buildingId: "507180773",
    minX: 69.2,
    maxX: 79.8,
    minZ: 150.2,
    maxZ: 152.5,
    floor: 0,
  },
  // General Colliery Management Building (507180766) Portals
  {
    id: "office-southwest-main-entry",
    buildingId: "management",
    minX: 27.2,
    maxX: 30.8,
    minZ: 144.2,
    maxZ: 147.2,
    floor: 0,
  },
  {
    id: "office-southwest-main-entry-osm",
    buildingId: "507180766",
    minX: 27.2,
    maxX: 30.8,
    minZ: 144.2,
    maxZ: 147.2,
    floor: 0,
  },
  {
    id: "office-north-arch-gateway",
    buildingId: "management",
    minX: 47.2,
    maxX: 51.8,
    minZ: 112.5,
    maxZ: 116.8,
    floor: 0,
  },
  {
    id: "office-north-arch-gateway-osm",
    buildingId: "507180766",
    minX: 47.2,
    maxX: 51.8,
    minZ: 112.5,
    maxZ: 116.8,
    floor: 0,
  },
  {
    id: "office-east-alley-portal",
    buildingId: "management",
    minX: 56.2,
    maxX: 60.5,
    minZ: 133.5,
    maxZ: 137.2,
    floor: 0,
  },
  {
    id: "office-east-alley-portal-osm",
    buildingId: "507180766",
    minX: 56.2,
    maxX: 60.5,
    minZ: 133.5,
    maxZ: 137.2,
    floor: 0,
  },
  {
    id: "office-west-shift-door",
    buildingId: "management",
    minX: 29.5,
    maxX: 32.5,
    minZ: 131.5,
    maxZ: 134.5,
    floor: 0,
  },
  {
    id: "office-west-shift-door-osm",
    buildingId: "507180766",
    minX: 29.5,
    maxX: 32.5,
    minZ: 131.5,
    maxZ: 134.5,
    floor: 0,
  },
  {
    id: "office-south-meeting-bridge",
    buildingId: "management",
    minX: 29.5,
    maxX: 33.2,
    minZ: 146.5,
    maxZ: 150.2,
    floor: 1,
  },
  {
    id: "office-south-meeting-bridge-osm",
    buildingId: "507180766",
    minX: 29.5,
    maxX: 33.2,
    minZ: 146.5,
    maxZ: 150.2,
    floor: 1,
  },
  // Colliery Meeting Hall (507180767 / Facility 107) Portals
  {
    id: "meeting-south-main-entrance",
    buildingId: "meeting",
    minX: 22.8,
    maxX: 26.2,
    minZ: 171.0,
    maxZ: 174.5,
    floor: 0,
  },
  {
    id: "meeting-south-main-entrance-osm",
    buildingId: "507180767",
    minX: 22.8,
    maxX: 26.2,
    minZ: 171.0,
    maxZ: 174.5,
    floor: 0,
  },
  {
    id: "meeting-west-service-entrance",
    buildingId: "meeting",
    minX: 22.0,
    maxX: 24.2,
    minZ: 150.8,
    maxZ: 153.8,
    floor: 0,
  },
  {
    id: "meeting-west-service-entrance-osm",
    buildingId: "507180767",
    minX: 22.0,
    maxX: 24.2,
    minZ: 150.8,
    maxZ: 153.8,
    floor: 0,
  },
  {
    id: "meeting-north-alley-portal",
    buildingId: "meeting",
    minX: 26.6,
    maxX: 29.5,
    minZ: 149.2,
    maxZ: 152.0,
    floor: 0,
  },
  {
    id: "meeting-north-alley-portal-osm",
    buildingId: "507180767",
    minX: 26.6,
    maxX: 29.5,
    minZ: 149.2,
    maxZ: 152.0,
    floor: 0,
  },
  {
    id: "meeting-north-bridge-threshold",
    buildingId: "meeting",
    minX: 26.6,
    maxX: 29.5,
    minZ: 149.2,
    maxZ: 152.0,
    floor: 1,
  },
  {
    id: "meeting-north-bridge-threshold-osm",
    buildingId: "507180767",
    minX: 26.6,
    maxX: 29.5,
    minZ: 149.2,
    maxZ: 152.0,
    floor: 1,
  },
  // Southern Prow Service Hall & Workshop Ruins (507180774 / Facilities 106 & 108) Portals
  {
    id: "prow-east-portal",
    buildingId: "prow-hall-507180774",
    minX: -24.5,
    maxX: -20.5,
    minZ: 199.5,
    maxZ: 205.5,
    floor: 0,
  },
  {
    id: "prow-east-portal-osm",
    buildingId: "507180774",
    minX: -24.5,
    maxX: -20.5,
    minZ: 199.5,
    maxZ: 205.5,
    floor: 0,
  },
  {
    id: "prow-north-portal",
    buildingId: "prow-hall-507180774",
    minX: -31.5,
    maxX: -26.5,
    minZ: 191.0,
    maxZ: 195.0,
    floor: 0,
  },
  {
    id: "prow-north-portal-osm",
    buildingId: "507180774",
    minX: -31.5,
    maxX: -26.5,
    minZ: 191.0,
    maxZ: 195.0,
    floor: 0,
  },
  {
    id: "prow-south-breach",
    buildingId: "prow-hall-507180774",
    minX: -34.5,
    maxX: -29.0,
    minZ: 208.5,
    maxZ: 212.5,
    floor: 0,
  },
  {
    id: "prow-south-breach-osm",
    buildingId: "507180774",
    minX: -34.5,
    maxX: -29.0,
    minZ: 208.5,
    maxZ: 212.5,
    floor: 0,
  },
  {
    id: "prow-mezzanine-threshold",
    buildingId: "prow-hall-507180774",
    minX: -28.5,
    maxX: -26.0,
    minZ: 193.0,
    maxZ: 196.5,
    floor: 1,
  },
  {
    id: "prow-mezzanine-threshold-osm",
    buildingId: "507180774",
    minX: -28.5,
    maxX: -26.0,
    minZ: 193.0,
    maxZ: 196.5,
    floor: 1,
  },
];

/** Accessible multi-level interior decks, corridors, rooms, balconies, skybridges & catwalks */
export const INTERIOR_DECKS: InteriorDeck[] = [
  // Rock-cut maintenance steps from the lighthouse terrace up to the summit
  // reservoir pad. Each tread is both geometry and a walkable surface.
  ...RESERVOIR_STEPS.map((s, i) => ({
    id: `reservoir-step-${i}`,
    buildingId: "water-reservoir",
    minX: s.x0,
    maxX: s.x1,
    minZ: s.z0,
    maxZ: s.z1,
    y: s.y,
    openSky: true,
  })),
  // 1998 lighthouse maintenance gallery: a 3.5 m ring deck around the upper
  // shaft, reached only by the seaward ladder.
  ...GALLERY_DECKS.map((d) => ({
    id: d.id,
    buildingId: "beacon",
    minX: d.minX,
    maxX: d.maxX,
    minZ: d.minZ,
    maxZ: d.maxZ,
    y: DECK_WORLD_Y,
    openSky: true,
  })),
  // ================= DOLPHIN PIER (ドルフィン桟橋 · OSM 192465234) =================
  // Main pier caisson concrete deck (y = 4.14m)
  {
    id: "dolphin-pier-deck",
    buildingId: "hashima-pier",
    minX: 105.7,
    maxX: 118.0,
    minZ: 44.7,
    maxZ: 70.1,
    y: 4.14,
    openSky: true,
  },
  // Steel truss gangway bridge crossing open ocean to seawall portal (y = 4.14m)
  {
    id: "dolphin-pier-gangway",
    buildingId: "hashima-pier",
    minX: 89.5,
    maxX: 106.0,
    minZ: 55.4,
    maxZ: 59.4,
    y: 4.14,
    openSky: true,
  },
  // Seaward tidal boarding stairs lower step / boat landing (y = 1.96m)
  {
    id: "dolphin-pier-boat-landing",
    buildingId: "hashima-pier",
    minX: 119.8,
    maxX: 120.8,
    minZ: 55.5,
    maxZ: 59.3,
    y: 1.96,
    openSky: true,
  },
  // ================= BUILDING 30 (3 Full Floors + Lightwell Galleries) =================
  // 1F (y = 4.0)
  {
    id: "b30-1f-south",
    buildingId: "30",
    minX: -12.4,
    maxX: 7.2,
    minZ: 114.6,
    maxZ: 123.6,
    y: LEVEL_Y[0],
  },
  {
    id: "b30-1f-west",
    buildingId: "30",
    minX: -14.0,
    maxX: -7.4,
    minZ: 122.6,
    maxZ: 135.5,
    y: LEVEL_Y[0],
  },
  // 2F (y = 7.15)
  {
    id: "b30-2f-south",
    buildingId: "30",
    minX: -12.4,
    maxX: 7.2,
    minZ: 114.6,
    maxZ: 123.2,
    y: LEVEL_Y[1],
  },
  {
    id: "b30-2f-gallery",
    buildingId: "30",
    minX: -7.4,
    maxX: -0.6,
    minZ: 123.0,
    maxZ: 124.8,
    y: LEVEL_Y[1],
    openSky: true,
  },
  {
    id: "b30-2f-west",
    buildingId: "30",
    minX: -14.0,
    maxX: -7.6,
    minZ: 122.6,
    maxZ: 135.5,
    y: LEVEL_Y[1],
  },
  // 3F (y = 10.30)
  {
    id: "b30-3f-south",
    buildingId: "30",
    minX: -12.4,
    maxX: 7.2,
    minZ: 114.6,
    maxZ: 123.2,
    y: LEVEL_Y[2],
  },
  {
    id: "b30-3f-gallery",
    buildingId: "30",
    minX: -7.4,
    maxX: -0.6,
    minZ: 123.0,
    maxZ: 124.8,
    y: LEVEL_Y[2],
    openSky: true,
  },
  {
    id: "b30-3f-west",
    buildingId: "30",
    minX: -14.0,
    maxX: -7.6,
    minZ: 122.6,
    maxZ: 135.5,
    y: LEVEL_Y[2],
  },
  // B30 Stair half-landings
  {
    id: "b30-land-1",
    buildingId: "30",
    minX: 4.8,
    maxX: 7.2,
    minZ: 115.0,
    maxZ: 121.8,
    y: 5.575,
  },
  {
    id: "b30-land-2",
    buildingId: "30",
    minX: 4.8,
    maxX: 7.2,
    minZ: 115.0,
    maxZ: 121.8,
    y: 8.725,
  },

  // ================= BUILDING 65 (10 Floors + Dual Dogleg Stair Cores + Rooftop Nursery) =================
  // Level 1F (y = 4)
  { id: "b65-n-0f", buildingId: "65", minX: -39.0, maxX: -8.0, minZ: -184.5, maxZ: -167.0, y: 4 },
  { id: "b65-s-0f", buildingId: "65", minX: -41.0, maxX: -8.0, minZ: -139.0, maxZ: -120.0, y: 4 },
  { id: "b65-e-w-0f", buildingId: "65", minX: -8.0, maxX: 0.05, minZ: -184.5, maxZ: -125.0, y: 4 },
  { id: "b65-e-e-0f", buildingId: "65", minX: 3.75, maxX: 9.5, minZ: -184.5, maxZ: -125.0, y: 4 },
  { id: "b65-e-mid-0f", buildingId: "65", minX: 0.05, maxX: 3.75, minZ: -174.72, maxZ: -135.28, y: 4 },
  { id: "b65-e-n-0f", buildingId: "65", minX: 0.05, maxX: 3.75, minZ: -184.5, maxZ: -179.28, y: 4 },
  { id: "b65-e-s-0f", buildingId: "65", minX: 0.05, maxX: 3.75, minZ: -130.72, maxZ: -125.0, y: 4 },
  // Stair Landings 1F -> 2F
  { id: "b65-c0-land-0", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -176.4, maxZ: -174.72, y: 5.575 },
  { id: "b65-c1-land-0", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -132.4, maxZ: -130.72, y: 5.575 },
  { id: "b65-c0-land-top-0", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -179.28, maxZ: -178.45, y: 7.15 },
  { id: "b65-c1-land-top-0", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -135.28, maxZ: -134.45, y: 7.15 },
  // Level 2F (y = 7.15)
  { id: "b65-n-1f", buildingId: "65", minX: -39.0, maxX: -8.0, minZ: -184.5, maxZ: -167.0, y: 7.15 },
  { id: "b65-s-1f", buildingId: "65", minX: -41.0, maxX: -8.0, minZ: -139.0, maxZ: -120.0, y: 7.15 },
  { id: "b65-e-w-1f", buildingId: "65", minX: -8.0, maxX: 0.05, minZ: -184.5, maxZ: -125.0, y: 7.15 },
  { id: "b65-e-e-1f", buildingId: "65", minX: 3.75, maxX: 9.5, minZ: -184.5, maxZ: -125.0, y: 7.15 },
  { id: "b65-e-mid-1f", buildingId: "65", minX: 0.05, maxX: 3.75, minZ: -174.72, maxZ: -135.28, y: 7.15 },
  { id: "b65-e-n-1f", buildingId: "65", minX: 0.05, maxX: 3.75, minZ: -184.5, maxZ: -179.28, y: 7.15 },
  { id: "b65-e-s-1f", buildingId: "65", minX: 0.05, maxX: 3.75, minZ: -130.72, maxZ: -125.0, y: 7.15 },
  // Stair Landings 2F -> 3F
  { id: "b65-c0-land-1", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -176.4, maxZ: -174.72, y: 8.725 },
  { id: "b65-c1-land-1", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -132.4, maxZ: -130.72, y: 8.725 },
  { id: "b65-c0-land-top-1", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -179.28, maxZ: -178.45, y: 10.3 },
  { id: "b65-c1-land-top-1", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -135.28, maxZ: -134.45, y: 10.3 },
  // Level 3F (y = 10.3)
  { id: "b65-n-2f", buildingId: "65", minX: -39.0, maxX: -8.0, minZ: -184.5, maxZ: -167.0, y: 10.3 },
  { id: "b65-s-2f", buildingId: "65", minX: -41.0, maxX: -8.0, minZ: -139.0, maxZ: -120.0, y: 10.3 },
  { id: "b65-e-w-2f", buildingId: "65", minX: -8.0, maxX: 0.05, minZ: -184.5, maxZ: -125.0, y: 10.3 },
  { id: "b65-e-e-2f", buildingId: "65", minX: 3.75, maxX: 9.5, minZ: -184.5, maxZ: -125.0, y: 10.3 },
  { id: "b65-e-mid-2f", buildingId: "65", minX: 0.05, maxX: 3.75, minZ: -174.72, maxZ: -135.28, y: 10.3 },
  { id: "b65-e-n-2f", buildingId: "65", minX: 0.05, maxX: 3.75, minZ: -184.5, maxZ: -179.28, y: 10.3 },
  { id: "b65-e-s-2f", buildingId: "65", minX: 0.05, maxX: 3.75, minZ: -130.72, maxZ: -125.0, y: 10.3 },
  // Stair Landings 3F -> 4F
  { id: "b65-c0-land-2", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -176.4, maxZ: -174.72, y: 11.875 },
  { id: "b65-c1-land-2", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -132.4, maxZ: -130.72, y: 11.875 },
  { id: "b65-c0-land-top-2", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -179.28, maxZ: -178.45, y: 13.45 },
  { id: "b65-c1-land-top-2", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -135.28, maxZ: -134.45, y: 13.45 },
  // Level 4F (y = 13.45)
  { id: "b65-n-3f", buildingId: "65", minX: -39.0, maxX: -8.0, minZ: -184.5, maxZ: -167.0, y: 13.45 },
  { id: "b65-s-3f", buildingId: "65", minX: -41.0, maxX: -8.0, minZ: -139.0, maxZ: -120.0, y: 13.45 },
  { id: "b65-e-w-3f", buildingId: "65", minX: -8.0, maxX: 0.05, minZ: -184.5, maxZ: -125.0, y: 13.45 },
  { id: "b65-e-e-3f", buildingId: "65", minX: 3.75, maxX: 9.5, minZ: -184.5, maxZ: -125.0, y: 13.45 },
  { id: "b65-e-mid-3f", buildingId: "65", minX: 0.05, maxX: 3.75, minZ: -174.72, maxZ: -135.28, y: 13.45 },
  { id: "b65-e-n-3f", buildingId: "65", minX: 0.05, maxX: 3.75, minZ: -184.5, maxZ: -179.28, y: 13.45 },
  { id: "b65-e-s-3f", buildingId: "65", minX: 0.05, maxX: 3.75, minZ: -130.72, maxZ: -125.0, y: 13.45 },
  // Stair Landings 4F -> 5F
  { id: "b65-c0-land-3", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -176.4, maxZ: -174.72, y: 15.025 },
  { id: "b65-c1-land-3", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -132.4, maxZ: -130.72, y: 15.025 },
  { id: "b65-c0-land-top-3", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -179.28, maxZ: -178.45, y: 16.6 },
  { id: "b65-c1-land-top-3", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -135.28, maxZ: -134.45, y: 16.6 },
  // Level 5F (y = 16.6)
  { id: "b65-n-4f", buildingId: "65", minX: -39.0, maxX: -8.0, minZ: -184.5, maxZ: -167.0, y: 16.6 },
  { id: "b65-s-4f", buildingId: "65", minX: -41.0, maxX: -8.0, minZ: -139.0, maxZ: -120.0, y: 16.6 },
  { id: "b65-e-w-4f", buildingId: "65", minX: -8.0, maxX: 0.05, minZ: -184.5, maxZ: -125.0, y: 16.6 },
  { id: "b65-e-e-4f", buildingId: "65", minX: 3.75, maxX: 9.5, minZ: -184.5, maxZ: -125.0, y: 16.6 },
  { id: "b65-e-mid-4f", buildingId: "65", minX: 0.05, maxX: 3.75, minZ: -174.72, maxZ: -135.28, y: 16.6 },
  { id: "b65-e-n-4f", buildingId: "65", minX: 0.05, maxX: 3.75, minZ: -184.5, maxZ: -179.28, y: 16.6 },
  { id: "b65-e-s-4f", buildingId: "65", minX: 0.05, maxX: 3.75, minZ: -130.72, maxZ: -125.0, y: 16.6 },
  // Stair Landings 5F -> 6F
  { id: "b65-c0-land-4", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -176.4, maxZ: -174.72, y: 18.175 },
  { id: "b65-c1-land-4", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -132.4, maxZ: -130.72, y: 18.175 },
  { id: "b65-c0-land-top-4", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -179.28, maxZ: -178.45, y: 19.75 },
  { id: "b65-c1-land-top-4", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -135.28, maxZ: -134.45, y: 19.75 },
  // Level 6F (y = 19.75)
  { id: "b65-n-5f", buildingId: "65", minX: -39.0, maxX: -8.0, minZ: -184.5, maxZ: -167.0, y: 19.75 },
  { id: "b65-s-5f", buildingId: "65", minX: -41.0, maxX: -8.0, minZ: -139.0, maxZ: -120.0, y: 19.75 },
  { id: "b65-e-w-5f", buildingId: "65", minX: -8.0, maxX: 0.05, minZ: -184.5, maxZ: -125.0, y: 19.75 },
  { id: "b65-e-e-5f", buildingId: "65", minX: 3.75, maxX: 9.5, minZ: -184.5, maxZ: -125.0, y: 19.75 },
  { id: "b65-e-mid-5f", buildingId: "65", minX: 0.05, maxX: 3.75, minZ: -174.72, maxZ: -135.28, y: 19.75 },
  { id: "b65-e-n-5f", buildingId: "65", minX: 0.05, maxX: 3.75, minZ: -184.5, maxZ: -179.28, y: 19.75 },
  { id: "b65-e-s-5f", buildingId: "65", minX: 0.05, maxX: 3.75, minZ: -130.72, maxZ: -125.0, y: 19.75 },
  // Stair Landings 6F -> 7F
  { id: "b65-c0-land-5", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -176.4, maxZ: -174.72, y: 21.325 },
  { id: "b65-c1-land-5", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -132.4, maxZ: -130.72, y: 21.325 },
  { id: "b65-c0-land-top-5", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -179.28, maxZ: -178.45, y: 22.9 },
  { id: "b65-c1-land-top-5", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -135.28, maxZ: -134.45, y: 22.9 },
  // Level 7F (y = 22.9)
  { id: "b65-n-6f", buildingId: "65", minX: -39.0, maxX: -8.0, minZ: -184.5, maxZ: -167.0, y: 22.9 },
  { id: "b65-s-6f", buildingId: "65", minX: -41.0, maxX: -8.0, minZ: -139.0, maxZ: -120.0, y: 22.9 },
  { id: "b65-e-w-6f", buildingId: "65", minX: -8.0, maxX: 0.05, minZ: -184.5, maxZ: -125.0, y: 22.9 },
  { id: "b65-e-e-6f", buildingId: "65", minX: 3.75, maxX: 9.5, minZ: -184.5, maxZ: -125.0, y: 22.9 },
  { id: "b65-e-mid-6f", buildingId: "65", minX: 0.05, maxX: 3.75, minZ: -174.72, maxZ: -135.28, y: 22.9 },
  { id: "b65-e-n-6f", buildingId: "65", minX: 0.05, maxX: 3.75, minZ: -184.5, maxZ: -179.28, y: 22.9 },
  { id: "b65-e-s-6f", buildingId: "65", minX: 0.05, maxX: 3.75, minZ: -130.72, maxZ: -125.0, y: 22.9 },
  // Stair Landings 7F -> 8F
  { id: "b65-c0-land-6", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -176.4, maxZ: -174.72, y: 24.475 },
  { id: "b65-c1-land-6", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -132.4, maxZ: -130.72, y: 24.475 },
  { id: "b65-c0-land-top-6", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -179.28, maxZ: -178.45, y: 26.05 },
  { id: "b65-c1-land-top-6", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -135.28, maxZ: -134.45, y: 26.05 },
  // Level 8F (y = 26.05)
  { id: "b65-n-7f", buildingId: "65", minX: -39.0, maxX: -8.0, minZ: -184.5, maxZ: -167.0, y: 26.05 },
  { id: "b65-s-7f", buildingId: "65", minX: -41.0, maxX: -8.0, minZ: -139.0, maxZ: -120.0, y: 26.05 },
  { id: "b65-e-w-7f", buildingId: "65", minX: -8.0, maxX: 0.05, minZ: -184.5, maxZ: -125.0, y: 26.05 },
  { id: "b65-e-e-7f", buildingId: "65", minX: 3.75, maxX: 9.5, minZ: -184.5, maxZ: -125.0, y: 26.05 },
  { id: "b65-e-mid-7f", buildingId: "65", minX: 0.05, maxX: 3.75, minZ: -174.72, maxZ: -135.28, y: 26.05 },
  { id: "b65-e-n-7f", buildingId: "65", minX: 0.05, maxX: 3.75, minZ: -184.5, maxZ: -179.28, y: 26.05 },
  { id: "b65-e-s-7f", buildingId: "65", minX: 0.05, maxX: 3.75, minZ: -130.72, maxZ: -125.0, y: 26.05 },
  // Stair Landings 8F -> 9F
  { id: "b65-c0-land-7", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -176.4, maxZ: -174.72, y: 27.625 },
  { id: "b65-c1-land-7", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -132.4, maxZ: -130.72, y: 27.625 },
  { id: "b65-c0-land-top-7", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -179.28, maxZ: -178.45, y: 29.2 },
  { id: "b65-c1-land-top-7", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -135.28, maxZ: -134.45, y: 29.2 },
  // Level 9F (y = 29.2)
  { id: "b65-n-8f", buildingId: "65", minX: -39.0, maxX: -8.0, minZ: -184.5, maxZ: -167.0, y: 29.2 },
  { id: "b65-s-8f", buildingId: "65", minX: -41.0, maxX: -8.0, minZ: -139.0, maxZ: -120.0, y: 29.2 },
  { id: "b65-e-w-8f", buildingId: "65", minX: -8.0, maxX: 0.05, minZ: -184.5, maxZ: -125.0, y: 29.2 },
  { id: "b65-e-e-8f", buildingId: "65", minX: 3.75, maxX: 9.5, minZ: -184.5, maxZ: -125.0, y: 29.2 },
  { id: "b65-e-mid-8f", buildingId: "65", minX: 0.05, maxX: 3.75, minZ: -174.72, maxZ: -135.28, y: 29.2 },
  { id: "b65-e-n-8f", buildingId: "65", minX: 0.05, maxX: 3.75, minZ: -184.5, maxZ: -179.28, y: 29.2 },
  { id: "b65-e-s-8f", buildingId: "65", minX: 0.05, maxX: 3.75, minZ: -130.72, maxZ: -125.0, y: 29.2 },
  // Stair Landings 9F -> 10F
  { id: "b65-c0-land-8", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -176.4, maxZ: -174.72, y: 30.775 },
  { id: "b65-c1-land-8", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -132.4, maxZ: -130.72, y: 30.775 },
  { id: "b65-c0-land-top-8", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -179.28, maxZ: -178.45, y: 32.35 },
  { id: "b65-c1-land-top-8", buildingId: "65", minX: 0.20, maxX: 3.60, minZ: -135.28, maxZ: -134.45, y: 32.35 },
  // Level 10F (y = 32.35)
  { id: "b65-n-9f", buildingId: "65", minX: -39.0, maxX: -8.0, minZ: -184.5, maxZ: -167.0, y: 32.35 },
  { id: "b65-s-9f", buildingId: "65", minX: -41.0, maxX: -8.0, minZ: -139.0, maxZ: -120.0, y: 32.35 },
  { id: "b65-e-w-9f", buildingId: "65", minX: -8.0, maxX: 0.05, minZ: -184.5, maxZ: -125.0, y: 32.35 },
  { id: "b65-e-e-9f", buildingId: "65", minX: 3.75, maxX: 9.5, minZ: -184.5, maxZ: -125.0, y: 32.35 },
  { id: "b65-e-mid-9f", buildingId: "65", minX: 0.05, maxX: 3.75, minZ: -174.72, maxZ: -135.28, y: 32.35 },
  { id: "b65-e-n-9f", buildingId: "65", minX: 0.05, maxX: 3.75, minZ: -184.5, maxZ: -179.28, y: 32.35 },
  { id: "b65-e-s-9f", buildingId: "65", minX: 0.05, maxX: 3.75, minZ: -130.72, maxZ: -125.0, y: 32.35 },
  // 10F Stepped South Wing & Rooftop Kindergarten / Nursery Pavilion / Slide Terrace
  { id: "b65-10f-stepped", buildingId: "65", minX: -38.5, maxX: -2.0, minZ: -136.0, maxZ: -123.0, y: 32.35 },
  { id: "b65-10f-roof-nursery", buildingId: "65", minX: -39.0, maxX: 9.5, minZ: -184.5, maxZ: -167.0, y: 32.35, openSky: true },

  // ================= ELEVATED 3F SKYBRIDGE: BUILDING 65 <-> SCHOOL 70 =================
  {
    id: "bridge-65-70-3f",
    buildingId: "65",
    minX: 5.2,
    maxX: 13.6,
    minZ: -161.2,
    maxZ: -157.8,
    y: LEVEL_Y[2],
    openSky: true,
  },

  // ================= BUILDING 70 SCHOOL (3 Floors: Classrooms + Hallways + Stairwell) =================
  // 1F (y = 4.0) + South-East Open Yard Entrance Vestibule (east of Gym 71!)
  {
    id: "s70-1f-main",
    buildingId: "school-70",
    minX: 13.0,
    maxX: 56.0,
    minZ: -166.0,
    maxZ: -154.2,
    y: LEVEL_Y[0],
  },
  {
    id: "s70-1f-vestibule",
    buildingId: "school-70",
    minX: 46.6,
    maxX: 50.4,
    minZ: -154.8,
    maxZ: -151.8,
    y: LEVEL_Y[0],
  },
  // 2F (y = 7.15)
  {
    id: "s70-2f-main",
    buildingId: "school-70",
    minX: 13.0,
    maxX: 44.0,
    minZ: -166.0,
    maxZ: -156.2,
    y: LEVEL_Y[1],
  },
  // 3F (y = 10.30)
  {
    id: "s70-3f-main",
    buildingId: "school-70",
    minX: 13.0,
    maxX: 36.0,
    minZ: -166.0,
    maxZ: -156.2,
    y: LEVEL_Y[2],
  },
  // School stair half-landings
  {
    id: "s70-land-1",
    buildingId: "school-70",
    minX: 13.0,
    maxX: 15.2,
    minZ: -165.8,
    maxZ: -160.2,
    y: 5.575,
  },
  {
    id: "s70-land-2",
    buildingId: "school-70",
    minX: 13.0,
    maxX: 15.2,
    minZ: -165.8,
    maxZ: -160.2,
    y: 8.725,
  },

  // ================= BUILDINGS 18 & 17 WESTERN CANYON + 3F SKYBRIDGE =================
  // Building 18 (1F, 2F, 3F)
  {
    id: "b18-1f-main",
    buildingId: "18",
    minX: -37.2,
    maxX: -26.6,
    minZ: -57.2,
    maxZ: -51.4,
    y: LEVEL_Y[0],
  },
  {
    id: "b18-1f-entry",
    buildingId: "18",
    minX: -34.2,
    maxX: -30.8,
    minZ: -51.8,
    maxZ: -47.8,
    y: LEVEL_Y[0],
  },
  {
    id: "b18-2f-main",
    buildingId: "18",
    minX: -37.2,
    maxX: -26.6,
    minZ: -57.2,
    maxZ: -52.2,
    y: LEVEL_Y[1],
  },
  {
    id: "b18-3f-main",
    buildingId: "18",
    minX: -37.2,
    maxX: -26.6,
    minZ: -57.2,
    maxZ: -52.2,
    y: LEVEL_Y[2],
  },
  {
    id: "b18-land-1",
    buildingId: "18",
    minX: -28.6,
    maxX: -26.6,
    minZ: -57.0,
    maxZ: -52.4,
    y: 5.575,
  },
  {
    id: "b18-land-2",
    buildingId: "18",
    minX: -28.6,
    maxX: -26.6,
    minZ: -57.0,
    maxZ: -52.4,
    y: 8.725,
  },

  // Walkable 3F Elevated Concrete Canyon Skybridge (Building 18 <-> Building 17)
  {
    id: "bridge-18-17-3f",
    buildingId: "canyon-17-18",
    minX: -33.2,
    maxX: -30.0,
    minZ: -69.6,
    maxZ: -56.6,
    y: LEVEL_Y[2],
    openSky: true,
  },

  // Building 17 (1F, 2F, 3F)
  {
    id: "b17-1f-main",
    buildingId: "17",
    minX: -39.2,
    maxX: -27.6,
    minZ: -73.0,
    maxZ: -68.4,
    y: LEVEL_Y[0],
  },
  {
    id: "b17-1f-exit",
    buildingId: "17",
    minX: -34.2,
    maxX: -30.8,
    minZ: -78.8,
    maxZ: -72.5,
    y: LEVEL_Y[0],
  },
  {
    id: "b17-2f-main",
    buildingId: "17",
    minX: -39.2,
    maxX: -27.6,
    minZ: -73.0,
    maxZ: -68.4,
    y: LEVEL_Y[1],
  },
  {
    id: "b17-3f-main",
    buildingId: "17",
    minX: -39.2,
    maxX: -27.6,
    minZ: -73.0,
    maxZ: -68.4,
    y: LEVEL_Y[2],
  },
  {
    id: "b17-land-1",
    buildingId: "17",
    minX: -39.2,
    maxX: -36.8,
    minZ: -72.8,
    maxZ: -68.6,
    y: 5.575,
  },
  {
    id: "b17-land-2",
    buildingId: "17",
    minX: -39.2,
    maxX: -36.8,
    minZ: -72.8,
    maxZ: -68.6,
    y: 8.725,
  },

  // ================= SHAFT 2 BRICK WINDING HOUSE + ELEVATED STEEL CATWALK =================
  {
    id: "winder-1f-hall",
    buildingId: "winder",
    minX: 2.8,
    maxX: 18.2,
    minZ: 145.0,
    maxZ: 165.5,
    y: LEVEL_Y[0],
    openSky: true,
  },
  {
    id: "winder-2f-catwalk",
    buildingId: "winder",
    minX: 4.5,
    maxX: 17.5,
    minZ: 149.2,
    maxZ: 151.6,
    y: 7.2,
    openSky: true,
  },


  // ================= UPPER RIDGE SPINE PROMENADE & OVERLOOK TERRACES =================
  // Connects the top of EAST_FLIGHTS ([5.57, 30.63]) seamlessly to Building 3,
  // Jigokudan West Stairway, Building 2, Hashima Shrine, and the South Peak Beacon!
  {
    id: "spine-plaza",
    buildingId: "spine",
    minX: -1.6,
    maxX: 5.85,
    minZ: 27.0,
    maxZ: 34.4,
    y: SPINE_TOP_Y,
    openSky: true,
  },
  {
    id: "spine-north-prom",
    buildingId: "spine",
    minX: -1.5,
    maxX: 1.7,
    minZ: -35.8,
    maxZ: 25.0,
    y: 27.6,
    openSky: true,
  },
  {
    id: "spine-b3-forecourt",
    buildingId: "spine",
    minX: 1.4,
    maxX: 15.6,
    minZ: 3.8,
    maxZ: 9.2,
    y: 27.6,
    openSky: true,
  },
  {
    id: "spine-b3-east-walk",
    buildingId: "spine",
    minX: 12.6,
    maxX: 15.6,
    minZ: -38.8,
    maxZ: 5.5,
    y: 27.6,
    openSky: true,
  },
  {
    id: "spine-b2-prom",
    buildingId: "spine",
    minX: 7.8,
    maxX: 11.4,
    minZ: -64.0,
    maxZ: -39.0,
    y: 25.1,
    openSky: true,
  },
  {
    id: "spine-b2-north-cross",
    buildingId: "spine",
    minX: -6.4,
    maxX: 11.4,
    minZ: -64.4,
    maxZ: -60.6,
    y: 25.1,
    openSky: true,
  },
  {
    id: "spine-shrine-plaza",
    buildingId: "spine",
    minX: -8.2,
    maxX: 0.4,
    minZ: -83.2,
    maxZ: -76.6,
    y: 28.4,
    openSky: true,
  },
  {
    id: "spine-south-mid",
    buildingId: "spine",
    minX: -0.6,
    maxX: 3.8,
    minZ: 55.8,
    maxZ: 60.4,
    y: 30.2,
    openSky: true,
  },
  {
    id: "spine-beacon-overlook",
    buildingId: "spine",
    minX: -9.5,
    maxX: 3.8,
    minZ: 75.6,
    maxZ: 89.0,
    y: 34.2,
    openSky: true,
  },
  // Thickener West Rim Landing Platform (y = 6.42m) and Central Pier Turnaround (y = 6.42m)
  {
    id: "thickener-west-rim",
    buildingId: "industrial",
    minX: 49.8,
    maxX: 51.5,
    minZ: 39.4,
    maxZ: 41.8,
    y: 6.42,
    openSky: true,
  },
  {
    id: "thickener-center-pier",
    buildingId: "industrial",
    minX: 59.2,
    maxX: 62.2,
    minZ: 39.2,
    maxZ: 42.0,
    y: 6.42,
    openSky: true,
  },
  // Oliver Rotary Vacuum Filter Plant (Ground Floor y = 4.0m and Upper Maintenance Gallery y = 7.2m)
  {
    id: "filter-plant-ground",
    buildingId: "filter",
    minX: 36.2,
    maxX: 47.2,
    minZ: -33.4,
    maxZ: 13.0,
    y: 4.0,
    openSky: true,
  },
  {
    id: "filter-plant-catwalk",
    buildingId: "filter",
    minX: 36.4,
    maxX: 38.8,
    minZ: -24.0,
    maxZ: 4.0,
    y: 7.2,
    openSky: false,
  },
  // Industrial Fire-Suppression & Slurry Tanks: Central Catwalk Walkway (y = 7.65m) and Lower Stair Landing (y = 4.0m)
  {
    id: "tank-catwalk",
    buildingId: "tanks",
    minX: 60.0,
    maxX: 61.2,
    minZ: -101.2,
    maxZ: -89.0,
    y: 7.65,
    openSky: true,
  },
  {
    id: "tank-stair-landing",
    buildingId: "tanks",
    minX: 59.8,
    maxX: 61.4,
    minZ: -86.0,
    maxZ: -84.0,
    y: 4.0,
    openSky: true,
  },
  // Shaft 4 Pithead & Collar Deck (y = 4.0m)
  {
    id: "shaft4-collar-deck",
    buildingId: "fourth-shaft",
    minX: 35.8,
    maxX: 45.2,
    minZ: -105.8,
    maxZ: -96.8,
    y: 4.0,
    openSky: true,
  },
  // Shaft 4 Wind Tunnel Interior Floor (y = 4.0m)
  {
    id: "shaft4-wind-tunnel-floor",
    buildingId: "fourth-shaft",
    minX: 31.8,
    maxX: 35.8,
    minZ: -98.0,
    maxZ: -82.0,
    y: 4.0,
    openSky: false,
  },
  // Main Ventilation Fan Room Floor (y = 4.0m)
  {
    id: "fan-room-floor",
    buildingId: "fan",
    minX: 23.5,
    maxX: 34.5,
    minZ: -93.0,
    maxZ: -73.0,
    y: 4.0,
    openSky: true,
  },
  // Underground Air Compressor House Floor (y = 4.0m)
  {
    id: "compressor-house-floor",
    buildingId: "compressor",
    minX: 39.0,
    maxX: 49.5,
    minZ: -96.0,
    maxZ: -78.5,
    y: 4.0,
    openSky: true,
  },
  // Coal Preparation & Baum Washer Floor (y = 4.0m)
  {
    id: "coal-prep-hall-floor",
    buildingId: "coal-washing-200928874",
    minX: 38.5,
    maxX: 56.5,
    minZ: -58.0,
    maxZ: -49.5,
    y: 4.0,
    openSky: true,
  },
  // Block 71 School Gymnasium 1F Ground Floor (y = 4.0m)
  {
    id: "gym71-1f-floor",
    buildingId: "gym-71",
    minX: 18.1,
    maxX: 43.9,
    minZ: -138.2,
    maxZ: -121.8,
    y: 4.0,
    openSky: false,
  },
  // Block 71 Stair Intermediate Landing (y = 5.75m)
  {
    id: "gym71-stair-landing",
    buildingId: "gym-71",
    minX: 18.4,
    maxX: 21.6,
    minZ: -126.8,
    maxZ: -123.8,
    y: 5.75,
    openSky: false,
  },
  // Block 71 School Gymnasium 2F Athletic Hall Floor (y = 7.5m)
  {
    id: "gym71-2f-floor",
    buildingId: "gym-71",
    minX: 21.6,
    maxX: 39.0,
    minZ: -138.2,
    maxZ: -121.8,
    y: 7.5,
    openSky: false,
  },
  // Block 71 2F West Arrival Corridor (y = 7.5m)
  {
    id: "gym71-2f-west-corridor",
    buildingId: "gym-71",
    minX: 18.1,
    maxX: 21.6,
    minZ: -138.2,
    maxZ: -129.5,
    y: 7.5,
    openSky: false,
  },
  // Block 71 2F East Assembly Stage Platform (y = 8.2m)
  {
    id: "gym71-stage-floor",
    buildingId: "gym-71",
    minX: 39.0,
    maxX: 43.6,
    minZ: -135.0,
    maxZ: -125.0,
    y: 8.2,
    openSky: false,
  },

  // ================= BLOCKS 68 & 69: HOSPITAL COMPLEX DECKS & BRIDGE =================
  // Inter-Building Covered Passageway (渡り廊下) 1F (y = 4.0m)
  {
    id: "hospital-bridge-deck-1f",
    buildingId: "69",
    minX: -42.2,
    maxX: -39.0,
    minZ: -205.0,
    maxZ: -202.0,
    y: 4.0,
    openSky: false,
  },
  // Inter-Building Covered Passageway (渡り廊下) 2F (y = 7.15m)
  {
    id: "hospital-bridge-deck-2f",
    buildingId: "69",
    minX: -42.2,
    maxX: -39.0,
    minZ: -205.0,
    maxZ: -202.0,
    y: 7.15,
    openSky: false,
  },
  // Block 69 Stair Half-Landings
  {
    id: "b69-stair-land-1",
    buildingId: "69",
    minX: -34.8,
    maxX: -30.2,
    minZ: -200.2,
    maxZ: -197.8,
    y: 5.575,
    openSky: false,
  },
  {
    id: "b69-stair-land-2",
    buildingId: "69",
    minX: -34.8,
    maxX: -30.2,
    minZ: -200.2,
    maxZ: -197.8,
    y: 8.725,
    openSky: false,
  },
  {
    id: "b69-stair-land-3",
    buildingId: "69",
    minX: -34.8,
    maxX: -30.2,
    minZ: -200.2,
    maxZ: -197.8,
    y: 11.875,
    openSky: false,
  },
  {
    id: "b69-stair-land-4",
    buildingId: "69",
    minX: -34.8,
    maxX: -30.2,
    minZ: -200.2,
    maxZ: -197.8,
    y: 15.025,
    openSky: false,
  },
  // Block 69 Rooftop Terrace (y = 16.60m)
  {
    id: "b69-roof-terrace",
    buildingId: "69",
    minX: -38.0,
    maxX: -16.5,
    minZ: -229.5,
    maxZ: -190.0,
    y: 16.6,
    openSky: true,
  },
  // Block 68 Stair Half-Landings
  {
    id: "b68-stair-land-1",
    buildingId: "68",
    minX: -49.2,
    maxX: -45.5,
    minZ: -209.2,
    maxZ: -207.2,
    y: 5.575,
    openSky: false,
  },
  {
    id: "b68-stair-land-2",
    buildingId: "68",
    minX: -49.2,
    maxX: -45.5,
    minZ: -209.2,
    maxZ: -207.2,
    y: 8.725,
    openSky: false,
  },
  // Block 68 Rooftop Terrace (y = 10.30m)
  {
    id: "b68-roof-terrace",
    buildingId: "68",
    minX: -65.5,
    maxX: -41.6,
    minZ: -210.0,
    maxZ: -199.0,
    y: 10.3,
    openSky: true,
  },
  // General Colliery Management Building (507180766) Decks
  // 1F Floor Slab (Y = 4.04m)
  {
    id: "office-1f-slab",
    buildingId: "management",
    minX: 25.6,
    maxX: 62.4,
    minZ: 110.5,
    maxZ: 154.7,
    y: 4.04,
    openSky: true,
  },
  // Stair Intermediate Landing (Y = 5.61m)
  {
    id: "office-stair-landing",
    buildingId: "management",
    minX: 40.9,
    maxX: 44.4,
    minZ: 133.0,
    maxZ: 136.5,
    y: 5.61,
    openSky: false,
  },
  // Surviving 2F South Wing & Gallery Slab (Y = 7.18m)
  {
    id: "office-2f-slab",
    buildingId: "management",
    minX: 25.5,
    maxX: 53.5,
    minZ: 126.0,
    maxZ: 154.5,
    y: 7.18,
    openSky: true,
  },
  // 2F Bridge Abutment & Threshold toward Meeting Hall (Y = 7.18m)
  {
    id: "office-2f-bridge-deck",
    buildingId: "management",
    minX: 28.0,
    maxX: 33.0,
    minZ: 145.0,
    maxZ: 151.5,
    y: 7.18,
    openSky: true,
  },
  // Colliery Meeting Hall (507180767 / Facility 107) Decks
  // 1F Floor Slab (Y = 4.04m)
  {
    id: "meeting-1f-slab",
    buildingId: "meeting",
    minX: 19.0,
    maxX: 35.5,
    minZ: 149.0,
    maxZ: 175.0,
    y: 4.04,
    openSky: true,
  },
  // Stair Intermediate Landing (Y = 5.61m)
  {
    id: "meeting-stair-landing",
    buildingId: "meeting",
    minX: 24.5,
    maxX: 28.0,
    minZ: 152.0,
    maxZ: 154.8,
    y: 5.61,
    openSky: false,
  },
  // Surviving 2F Slabs (Y = 7.18m)
  {
    id: "meeting-2f-slab",
    buildingId: "meeting",
    minX: 19.0,
    maxX: 35.5,
    minZ: 149.0,
    maxZ: 175.0,
    y: 7.18,
    openSky: true,
  },
  // 2F Elevated Skybridge Deck across Alleyway (Y = 7.18m)
  {
    id: "meeting-2f-bridge-deck",
    buildingId: "meeting",
    minX: 26.5,
    maxX: 30.5,
    minZ: 145.5,
    maxZ: 151.5,
    y: 7.18,
    openSky: true,
  },
  // Southern Prow Service Hall & Workshop Ruins (507180774 / Facilities 106 & 108) Decks
  // 1F Ground Floor Slab (Y = 4.04m)
  {
    id: "prow-1f-slab",
    buildingId: "prow-hall-507180774",
    minX: -35.5,
    maxX: -21.0,
    minZ: 192.0,
    maxZ: 212.0,
    y: 4.04,
    openSky: true,
  },
  // Dog-Leg Stair Intermediate Landing (Y = 5.61m)
  {
    id: "prow-stair-landing",
    buildingId: "prow-hall-507180774",
    minX: -28.2,
    maxX: -26.0,
    minZ: 194.5,
    maxZ: 196.8,
    y: 5.61,
    openSky: true,
  },
  // 2F Mezzanine Observation Platform (Y = 7.18m)
  {
    id: "prow-2f-mezzanine",
    buildingId: "prow-hall-507180774",
    minX: -32.0,
    maxX: -26.5,
    minZ: 192.5,
    maxZ: 197.5,
    y: 7.18,
    openSky: true,
  },
  // UNESCO Observation Deck 3 Promenade (Y = 4.15m)
  {
    id: "prow-deck3-promenade",
    buildingId: "prow-hall-507180774",
    minX: -24.5,
    maxX: -21.0,
    minZ: 195.0,
    maxZ: 212.0,
    y: 4.15,
    openSky: true,
  },

  // =========================================================================
  // 21. BLOCK 3: MITSUBISHI SENIOR MANAGEMENT HOUSING DECKS (3号棟・幹部職員社宅)
  // Reconstructing all 4 residential stories + semi-basement utility tier
  // =========================================================================
  // --- SEMI-BASEMENT (Y = 24.80m) ---
  {
    id: "b3-deck-basement-corridor",
    buildingId: "3",
    minX: 6.2,
    maxX: 7.8,
    minZ: -35.6,
    maxZ: -7.5,
    y: 24.80,
  },
  {
    id: "b3-deck-basement-west",
    buildingId: "3",
    minX: 2.1,
    maxX: 6.2,
    minZ: -35.6,
    maxZ: -7.5,
    y: 24.80,
  },
  {
    id: "b3-deck-basement-east",
    buildingId: "3",
    minX: 7.8,
    maxX: 11.9,
    minZ: -35.6,
    maxZ: -7.5,
    y: 24.80,
  },
  {
    id: "b3-deck-stairB-landing-bs",
    buildingId: "3",
    minX: 7.8,
    maxX: 11.5,
    minZ: -27.8,
    maxZ: -26.5,
    y: 26.20,
  },

  // --- FLOOR 1 (1F / Y = 27.60m) ---
  {
    id: "b3-deck-1f-foyer",
    buildingId: "3",
    minX: 5.6,
    maxX: 8.4,
    minZ: 1.2,
    maxZ: 4.3,
    y: 27.60,
  },
  {
    id: "b3-deck-1f-corridor",
    buildingId: "3",
    minX: 6.2,
    maxX: 7.8,
    minZ: -35.6,
    maxZ: 1.2,
    y: 27.60,
  },
  {
    id: "b3-deck-1f-west",
    buildingId: "3",
    minX: 2.1,
    maxX: 6.2,
    minZ: -35.6,
    maxZ: 4.2,
    y: 27.60,
  },
  {
    id: "b3-deck-1f-east",
    buildingId: "3",
    minX: 7.8,
    maxX: 11.9,
    minZ: -35.6,
    maxZ: 4.2,
    y: 27.60,
  },
  {
    id: "b3-deck-1f-balconies",
    buildingId: "3",
    minX: 11.9,
    maxX: 13.2,
    minZ: -35.6,
    maxZ: 4.2,
    y: 27.60,
    openSky: true,
  },
  {
    id: "b3-deck-stairA-landing-1f",
    buildingId: "3",
    minX: 7.8,
    maxX: 11.5,
    minZ: -7.9,
    maxZ: -6.6,
    y: 29.175,
  },
  {
    id: "b3-deck-stairB-landing-1f",
    buildingId: "3",
    minX: 7.8,
    maxX: 11.5,
    minZ: -27.8,
    maxZ: -26.5,
    y: 29.175,
  },

  // --- FLOOR 2 (2F / Y = 30.75m) ---
  {
    id: "b3-deck-2f-corridor",
    buildingId: "3",
    minX: 6.2,
    maxX: 7.8,
    minZ: -35.6,
    maxZ: 4.2,
    y: 30.75,
  },
  {
    id: "b3-deck-2f-west",
    buildingId: "3",
    minX: 2.1,
    maxX: 6.2,
    minZ: -35.6,
    maxZ: 4.2,
    y: 30.75,
  },
  {
    id: "b3-deck-2f-east",
    buildingId: "3",
    minX: 7.8,
    maxX: 11.9,
    minZ: -35.6,
    maxZ: 4.2,
    y: 30.75,
  },
  {
    id: "b3-deck-2f-balconies",
    buildingId: "3",
    minX: 11.9,
    maxX: 13.2,
    minZ: -35.6,
    maxZ: 4.2,
    y: 30.75,
    openSky: true,
  },
  {
    id: "b3-deck-stairA-landing-2f",
    buildingId: "3",
    minX: 7.8,
    maxX: 11.5,
    minZ: -7.9,
    maxZ: -6.6,
    y: 32.325,
  },
  {
    id: "b3-deck-stairB-landing-2f",
    buildingId: "3",
    minX: 7.8,
    maxX: 11.5,
    minZ: -27.8,
    maxZ: -26.5,
    y: 32.325,
  },

  // --- FLOOR 3 (3F / Y = 33.90m) ---
  {
    id: "b3-deck-3f-corridor",
    buildingId: "3",
    minX: 6.2,
    maxX: 7.8,
    minZ: -35.6,
    maxZ: 4.2,
    y: 33.90,
  },
  {
    id: "b3-deck-3f-west",
    buildingId: "3",
    minX: 2.1,
    maxX: 6.2,
    minZ: -35.6,
    maxZ: 4.2,
    y: 33.90,
  },
  {
    id: "b3-deck-3f-east",
    buildingId: "3",
    minX: 7.8,
    maxX: 11.9,
    minZ: -35.6,
    maxZ: 4.2,
    y: 33.90,
  },
  {
    id: "b3-deck-3f-balconies",
    buildingId: "3",
    minX: 11.9,
    maxX: 13.2,
    minZ: -35.6,
    maxZ: 4.2,
    y: 33.90,
    openSky: true,
  },
  {
    id: "b3-deck-stairA-landing-3f",
    buildingId: "3",
    minX: 7.8,
    maxX: 11.5,
    minZ: -7.9,
    maxZ: -6.6,
    y: 35.475,
  },
  {
    id: "b3-deck-stairB-landing-3f",
    buildingId: "3",
    minX: 7.8,
    maxX: 11.5,
    minZ: -27.8,
    maxZ: -26.5,
    y: 35.475,
  },

  // --- FLOOR 4 (4F / Y = 37.05m) ---
  {
    id: "b3-deck-4f-corridor",
    buildingId: "3",
    minX: 6.2,
    maxX: 7.8,
    minZ: -35.6,
    maxZ: 4.2,
    y: 37.05,
  },
  {
    id: "b3-deck-4f-west",
    buildingId: "3",
    minX: 2.1,
    maxX: 6.2,
    minZ: -35.6,
    maxZ: 4.2,
    y: 37.05,
  },
  {
    id: "b3-deck-4f-east",
    buildingId: "3",
    minX: 7.8,
    maxX: 11.9,
    minZ: -35.6,
    maxZ: 4.2,
    y: 37.05,
  },
  {
    id: "b3-deck-4f-balconies",
    buildingId: "3",
    minX: 11.9,
    maxX: 13.2,
    minZ: -35.6,
    maxZ: 4.2,
    y: 37.05,
    openSky: true,
  },
  {
    id: "b3-deck-stairA-landing-4f",
    buildingId: "3",
    minX: 7.8,
    maxX: 11.5,
    minZ: -7.9,
    maxZ: -6.6,
    y: 38.625,
  },

  // --- ROOF LEVEL (Y = 40.20m) ---
  {
    id: "b3-deck-roof",
    buildingId: "3",
    minX: 2.1,
    maxX: 11.9,
    minZ: -35.5,
    maxZ: 4.2,
    y: 40.20,
    openSky: true,
  },
  {
    id: "b3-deck-roof-penthouse",
    buildingId: "3",
    minX: 7.8,
    maxX: 11.5,
    minZ: -7.6,
    maxZ: -3.8,
    y: 40.20,
  },

  // =========================================================================
  // BLOCK 8: UPPER RIDGE HOUSING & UEBURO BATHHOUSE (8号棟・上風呂・職員社宅)
  // =========================================================================
  // Bathhouse Main Floor Level (Y = 25.40m datum, concrete slab & sunken pools)
  {
    id: "b8-deck-bathhouse-main",
    buildingId: "8",
    minX: -13.7,
    maxX: -4.7,
    minZ: 25.6,
    maxZ: 41.9,
    y: 25.40,
    openSky: true, // collapsed timber upper stories expose bathhouse floor to sky
  },
  {
    id: "b8-deck-bathhouse-main-osm",
    buildingId: "507180736",
    minX: -13.7,
    maxX: -4.7,
    minZ: 25.6,
    maxZ: 41.9,
    y: 25.40,
    openSky: true,
  },
  // West timber pedestrian bridge spanning across to Block 12 upper residential tier
  {
    id: "b8-deck-bridge-b12",
    buildingId: "8",
    minX: -19.7,
    maxX: -13.6,
    minZ: 27.6,
    maxZ: 29.4,
    y: 25.40,
    openSky: true,
  },
  {
    id: "b8-deck-bridge-b12-osm",
    buildingId: "507180736",
    minX: -19.7,
    maxX: -13.6,
    minZ: 27.6,
    maxZ: 29.4,
    y: 25.40,
    openSky: true,
  },
  // East approach entrance threshold landing
  {
    id: "b8-deck-east-entry-landing",
    buildingId: "8",
    minX: -4.8,
    maxX: -4.2,
    minZ: 29.2,
    maxZ: 31.8,
    y: 25.40,
    openSky: true,
  },
  {
    id: "b8-deck-east-entry-landing-osm",
    buildingId: "507180736",
    minX: -4.8,
    maxX: -4.2,
    minZ: 29.2,
    maxZ: 31.8,
    y: 25.40,
    openSky: true,
  },
];

/** Connected interior & exterior staircases (all gradients <= 0.55 for silky TerrainLocomotion traversal) */
export const INTERIOR_STAIRS: InteriorStair[] = [
  // Dolphin Pier (192465234) Tidal Passenger Boarding Stairs (y = 4.14m -> y = 1.96m)
  {
    id: "dolphin-pier-boarding-stairs",
    buildingId: "hashima-pier",
    a: [117.56, 57.39],
    b: [120.21, 57.39],
    y0: 4.14,
    y1: 1.96,
    width: 3.27,
    kind: "concrete",
    exterior: true,
  },
  // Block 71 School Gymnasium Concrete Stairs (1F -> 2F)
  {
    id: "gym71-st-1",
    buildingId: "gym-71",
    a: [19.2, -131.5],
    b: [19.2, -126.8],
    y0: 4.0,
    y1: 5.75,
    width: 2.0,
  },
  {
    id: "gym71-st-2",
    buildingId: "gym-71",
    a: [20.8, -126.8],
    b: [20.8, -131.5],
    y0: 5.75,
    y1: 7.5,
    width: 2.0,
  },
  // Block 71 Stage Access Steps (2F Gym Court Y=7.5m -> Stage Platform Y=8.2m)
  {
    id: "gym71-stage-steps-south",
    buildingId: "gym-71",
    a: [39.0, -134.5],
    b: [41.0, -134.5],
    y0: 7.5,
    y1: 8.2,
    width: 1.4,
  },
  // Building 30 Dog-Leg Stairwell (1F -> 2F -> 3F)
  {
    id: "b30-st-1a",
    buildingId: "30",
    a: [1.6, 120.4],
    b: [5.1, 120.4],
    y0: 4.0,
    y1: 5.575,
    width: 2.0,
  },
  {
    id: "b30-st-1b",
    buildingId: "30",
    a: [5.1, 116.8],
    b: [1.6, 116.8],
    y0: 5.575,
    y1: 7.15,
    width: 2.0,
  },
  {
    id: "b30-st-2a",
    buildingId: "30",
    a: [1.6, 120.4],
    b: [5.1, 120.4],
    y0: 7.15,
    y1: 8.725,
    width: 2.0,
  },
  {
    id: "b30-st-2b",
    buildingId: "30",
    a: [5.1, 116.8],
    b: [1.6, 116.8],
    y0: 8.725,
    y1: 10.3,
    width: 2.0,
  },

  // Building 65 Continuous Dogleg Stair Cores (Floors 1F through 9F -> 10F Roof)
  {
    id: "b65-ne-0a",
    buildingId: "65",
    a: [0.98, -178.724],
    b: [0.98, -176.241],
    y0: 4,
    y1: 5.575,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-ne-0b",
    buildingId: "65",
    a: [2.78, -176.256],
    b: [2.78, -178.739],
    y0: 5.575,
    y1: 7.15,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-se-0a",
    buildingId: "65",
    a: [0.98, -134.724],
    b: [0.98, -132.241],
    y0: 4,
    y1: 5.575,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-se-0b",
    buildingId: "65",
    a: [2.78, -132.256],
    b: [2.78, -134.739],
    y0: 5.575,
    y1: 7.15,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-ne-1a",
    buildingId: "65",
    a: [0.98, -178.724],
    b: [0.98, -176.241],
    y0: 7.15,
    y1: 8.725,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-ne-1b",
    buildingId: "65",
    a: [2.78, -176.256],
    b: [2.78, -178.739],
    y0: 8.725,
    y1: 10.3,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-se-1a",
    buildingId: "65",
    a: [0.98, -134.724],
    b: [0.98, -132.241],
    y0: 7.15,
    y1: 8.725,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-se-1b",
    buildingId: "65",
    a: [2.78, -132.256],
    b: [2.78, -134.739],
    y0: 8.725,
    y1: 10.3,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-ne-2a",
    buildingId: "65",
    a: [0.98, -178.724],
    b: [0.98, -176.241],
    y0: 10.3,
    y1: 11.875,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-ne-2b",
    buildingId: "65",
    a: [2.78, -176.256],
    b: [2.78, -178.739],
    y0: 11.875,
    y1: 13.45,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-se-2a",
    buildingId: "65",
    a: [0.98, -134.724],
    b: [0.98, -132.241],
    y0: 10.3,
    y1: 11.875,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-se-2b",
    buildingId: "65",
    a: [2.78, -132.256],
    b: [2.78, -134.739],
    y0: 11.875,
    y1: 13.45,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-ne-3a",
    buildingId: "65",
    a: [0.98, -178.724],
    b: [0.98, -176.241],
    y0: 13.45,
    y1: 15.025,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-ne-3b",
    buildingId: "65",
    a: [2.78, -176.256],
    b: [2.78, -178.739],
    y0: 15.025,
    y1: 16.6,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-se-3a",
    buildingId: "65",
    a: [0.98, -134.724],
    b: [0.98, -132.241],
    y0: 13.45,
    y1: 15.025,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-se-3b",
    buildingId: "65",
    a: [2.78, -132.256],
    b: [2.78, -134.739],
    y0: 15.025,
    y1: 16.6,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-ne-4a",
    buildingId: "65",
    a: [0.98, -178.724],
    b: [0.98, -176.241],
    y0: 16.6,
    y1: 18.175,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-ne-4b",
    buildingId: "65",
    a: [2.78, -176.256],
    b: [2.78, -178.739],
    y0: 18.175,
    y1: 19.75,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-se-4a",
    buildingId: "65",
    a: [0.98, -134.724],
    b: [0.98, -132.241],
    y0: 16.6,
    y1: 18.175,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-se-4b",
    buildingId: "65",
    a: [2.78, -132.256],
    b: [2.78, -134.739],
    y0: 18.175,
    y1: 19.75,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-ne-5a",
    buildingId: "65",
    a: [0.98, -178.724],
    b: [0.98, -176.241],
    y0: 19.75,
    y1: 21.325,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-ne-5b",
    buildingId: "65",
    a: [2.78, -176.256],
    b: [2.78, -178.739],
    y0: 21.325,
    y1: 22.9,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-se-5a",
    buildingId: "65",
    a: [0.98, -134.724],
    b: [0.98, -132.241],
    y0: 19.75,
    y1: 21.325,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-se-5b",
    buildingId: "65",
    a: [2.78, -132.256],
    b: [2.78, -134.739],
    y0: 21.325,
    y1: 22.9,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-ne-6a",
    buildingId: "65",
    a: [0.98, -178.724],
    b: [0.98, -176.241],
    y0: 22.9,
    y1: 24.475,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-ne-6b",
    buildingId: "65",
    a: [2.78, -176.256],
    b: [2.78, -178.739],
    y0: 24.475,
    y1: 26.05,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-se-6a",
    buildingId: "65",
    a: [0.98, -134.724],
    b: [0.98, -132.241],
    y0: 22.9,
    y1: 24.475,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-se-6b",
    buildingId: "65",
    a: [2.78, -132.256],
    b: [2.78, -134.739],
    y0: 24.475,
    y1: 26.05,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-ne-7a",
    buildingId: "65",
    a: [0.98, -178.724],
    b: [0.98, -176.241],
    y0: 26.05,
    y1: 27.625,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-ne-7b",
    buildingId: "65",
    a: [2.78, -176.256],
    b: [2.78, -178.739],
    y0: 27.625,
    y1: 29.2,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-se-7a",
    buildingId: "65",
    a: [0.98, -134.724],
    b: [0.98, -132.241],
    y0: 26.05,
    y1: 27.625,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-se-7b",
    buildingId: "65",
    a: [2.78, -132.256],
    b: [2.78, -134.739],
    y0: 27.625,
    y1: 29.2,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-ne-8a",
    buildingId: "65",
    a: [0.98, -178.724],
    b: [0.98, -176.241],
    y0: 29.2,
    y1: 30.775,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-ne-8b",
    buildingId: "65",
    a: [2.78, -176.256],
    b: [2.78, -178.739],
    y0: 30.775,
    y1: 32.35,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-se-8a",
    buildingId: "65",
    a: [0.98, -134.724],
    b: [0.98, -132.241],
    y0: 29.2,
    y1: 30.775,
    width: 1.48,
    kind: "concrete",
  },
  {
    id: "b65-se-8b",
    buildingId: "65",
    a: [2.78, -132.256],
    b: [2.78, -134.739],
    y0: 30.775,
    y1: 32.35,
    width: 1.48,
    kind: "concrete",
  },

  // School 70 West Stairwell (1F -> 2F -> 3F)
  {
    id: "s70-st-1a",
    buildingId: "school-70",
    a: [18.6, -161.4],
    b: [15.0, -161.4],
    y0: 4.0,
    y1: 5.575,
    width: 2.1,
  },
  {
    id: "s70-st-1b",
    buildingId: "school-70",
    a: [15.0, -164.4],
    b: [18.6, -164.4],
    y0: 5.575,
    y1: 7.15,
    width: 2.1,
  },
  {
    id: "s70-st-2a",
    buildingId: "school-70",
    a: [18.6, -161.4],
    b: [15.0, -161.4],
    y0: 7.15,
    y1: 8.725,
    width: 2.1,
  },
  {
    id: "s70-st-2b",
    buildingId: "school-70",
    a: [15.0, -164.4],
    b: [18.6, -164.4],
    y0: 8.725,
    y1: 10.3,
    width: 2.1,
  },

  // Building 18 Canyon Stairwell (1F -> 2F -> 3F)
  {
    id: "b18-st-1a",
    buildingId: "18",
    a: [-31.8, -53.5],
    b: [-28.4, -53.5],
    y0: 4.0,
    y1: 5.575,
    width: 1.8,
  },
  {
    id: "b18-st-1b",
    buildingId: "18",
    a: [-28.4, -55.8],
    b: [-31.8, -55.8],
    y0: 5.575,
    y1: 7.15,
    width: 1.8,
  },
  {
    id: "b18-st-2a",
    buildingId: "18",
    a: [-31.8, -53.5],
    b: [-28.4, -53.5],
    y0: 7.15,
    y1: 8.725,
    width: 1.8,
  },
  {
    id: "b18-st-2b",
    buildingId: "18",
    a: [-28.4, -55.8],
    b: [-31.8, -55.8],
    y0: 8.725,
    y1: 10.3,
    width: 1.8,
  },

  // Building 17 Canyon Stairwell (3F -> 2F -> 1F)
  {
    id: "b17-st-1a",
    buildingId: "17",
    a: [-33.6, -69.6],
    b: [-37.0, -69.6],
    y0: 4.0,
    y1: 5.575,
    width: 1.8,
  },
  {
    id: "b17-st-1b",
    buildingId: "17",
    a: [-37.0, -71.8],
    b: [-33.6, -71.8],
    y0: 5.575,
    y1: 7.15,
    width: 1.8,
  },
  {
    id: "b17-st-2a",
    buildingId: "17",
    a: [-33.6, -69.6],
    b: [-37.0, -69.6],
    y0: 7.15,
    y1: 8.725,
    width: 1.8,
  },
  {
    id: "b17-st-2b",
    buildingId: "17",
    a: [-37.0, -71.8],
    b: [-33.6, -71.8],
    y0: 8.725,
    y1: 10.3,
    width: 1.8,
  },

  // Shaft 2 Winding House Industrial Steel Catwalk Stair (1F -> Catwalk 7.2m)
  {
    id: "winder-st-1",
    buildingId: "winder",
    a: [4.8, 158.0],
    b: [4.8, 151.4],
    y0: 4.0,
    y1: 7.2,
    width: 1.6,
    kind: "steel",
  },

  // Oliver Filter Plant Steel Maintenance Catwalk Stair (1F y = 4.0m -> Catwalk y = 7.2m)
  {
    id: "filter-stair-1",
    buildingId: "filter",
    a: [37.6, -28.0],
    b: [37.6, -23.8],
    y0: 4.0,
    y1: 7.2,
    width: 1.2,
    kind: "steel",
    exterior: true,
  },

  // Upper Ridge Spine Connecting Flights (gentle architectural grades <= 0.42!)
  {
    id: "spine-st-north0",
    buildingId: "spine",
    a: [0.1, 27.3],
    b: [0.1, 24.5],
    y0: SPINE_TOP_Y,
    y1: 27.6,
    width: 3.0,
    exterior: true,
  },
  {
    id: "spine-st-b2",
    buildingId: "spine",
    a: [13.8, -37.2],
    b: [9.6, -40.8],
    y0: 27.6,
    y1: 25.1,
    width: 2.8,
    exterior: true,
  },
  {
    id: "spine-st-shrine",
    buildingId: "spine",
    a: [-4.14, -63.4],
    b: [-4.14, -77.2],
    y0: 25.1,
    y1: 28.4,
    width: 3.0,
    exterior: true,
  },
  {
    id: "spine-st-south1",
    buildingId: "spine",
    a: [1.6, 33.8],
    b: [1.6, 56.5],
    y0: SPINE_TOP_Y,
    y1: 30.2,
    width: 2.8,
    exterior: true,
  },
  {
    id: "spine-st-south2",
    buildingId: "spine",
    a: [1.2, 59.8],
    b: [0.5, 76.2],
    y0: 30.2,
    y1: 34.2,
    width: 2.8,
    exterior: true,
  },
  // Industrial Fire-Suppression & Slurry Tanks Access Stair (Apron y=4.0m to Catwalk y=7.65m)
  {
    id: "tank-catwalk-stair",
    buildingId: "tanks",
    a: [60.59, -84.93],
    b: [60.59, -89.13],
    y0: 4.0,
    y1: 7.65,
    width: 1.4,
    exterior: true,
  },

  // ================= BLOCKS 68 & 69: HOSPITAL COMPLEX STAIRCASES =================
  // Block 69 Main Dog-Leg Staircase (1F -> 2F -> 3F -> 4F -> Roof)
  {
    id: "b69-st-1a",
    buildingId: "69",
    a: [-33.8, -195.0],
    b: [-33.8, -198.5],
    y0: 4.0,
    y1: 5.575,
    width: 1.35,
  },
  {
    id: "b69-st-1b",
    buildingId: "69",
    a: [-31.2, -198.5],
    b: [-31.2, -195.0],
    y0: 5.575,
    y1: 7.15,
    width: 1.35,
  },
  {
    id: "b69-st-2a",
    buildingId: "69",
    a: [-33.8, -195.0],
    b: [-33.8, -198.5],
    y0: 7.15,
    y1: 8.725,
    width: 1.35,
  },
  {
    id: "b69-st-2b",
    buildingId: "69",
    a: [-31.2, -198.5],
    b: [-31.2, -195.0],
    y0: 8.725,
    y1: 10.3,
    width: 1.35,
  },
  {
    id: "b69-st-3a",
    buildingId: "69",
    a: [-33.8, -195.0],
    b: [-33.8, -198.5],
    y0: 10.3,
    y1: 11.875,
    width: 1.35,
  },
  {
    id: "b69-st-3b",
    buildingId: "69",
    a: [-31.2, -198.5],
    b: [-31.2, -195.0],
    y0: 11.875,
    y1: 13.45,
    width: 1.35,
  },
  {
    id: "b69-st-4a",
    buildingId: "69",
    a: [-33.8, -195.0],
    b: [-33.8, -198.5],
    y0: 13.45,
    y1: 15.025,
    width: 1.35,
  },
  {
    id: "b69-st-4b",
    buildingId: "69",
    a: [-31.2, -198.5],
    b: [-31.2, -195.0],
    y0: 15.025,
    y1: 16.6,
    width: 1.35,
  },

  // Block 68 Isolation Ward Staircase (1F -> 2F -> Roof)
  {
    id: "b68-st-1a",
    buildingId: "68",
    a: [-48.0, -204.8],
    b: [-48.0, -208.0],
    y0: 4.0,
    y1: 5.575,
    width: 1.25,
  },
  {
    id: "b68-st-1b",
    buildingId: "68",
    a: [-46.5, -208.0],
    b: [-46.5, -204.8],
    y0: 5.575,
    y1: 7.15,
    width: 1.25,
  },
  {
    id: "b68-st-2a",
    buildingId: "68",
    a: [-48.0, -204.8],
    b: [-48.0, -208.0],
    y0: 7.15,
    y1: 8.725,
    width: 1.25,
  },
  {
    id: "b68-st-2b",
    buildingId: "68",
    a: [-46.5, -208.0],
    b: [-46.5, -204.8],
    y0: 8.725,
    y1: 10.3,
    width: 1.25,
  },
  // General Colliery Management Building Central Concrete Stairs (1F -> 2F)
  {
    id: "office-stair-lower",
    buildingId: "management",
    a: [43.46, 131.0],
    b: [41.98, 134.7],
    y0: 4.04,
    y1: 5.61,
    width: 1.20,
    kind: "concrete",
  },
  {
    id: "office-stair-upper",
    buildingId: "management",
    a: [43.19, 135.2],
    b: [44.67, 131.5],
    y0: 5.61,
    y1: 7.18,
    width: 1.20,
    kind: "concrete",
  },
  // Colliery Meeting Hall Dog-Leg Concrete Stairs (1F -> 2F)
  {
    id: "meeting-stair-lower",
    buildingId: "meeting",
    a: [24.59, 156.63],
    b: [25.43, 154.17],
    y0: 4.04,
    y1: 5.61,
    width: 1.20,
    kind: "concrete",
  },
  {
    id: "meeting-stair-upper",
    buildingId: "meeting",
    a: [26.66, 154.59],
    b: [25.82, 157.05],
    y0: 5.61,
    y1: 7.18,
    width: 1.20,
    kind: "concrete",
  },
  // Southern Prow Workshop Dog-Leg Concrete Stairs (1F -> 2F Mezzanine)
  {
    id: "prow-stair-lower",
    buildingId: "prow-hall-507180774",
    a: [-27.83, 198.82],
    b: [-27.46, 196.75],
    y0: 4.04,
    y1: 5.61,
    width: 1.10,
    kind: "concrete",
  },
  {
    id: "prow-stair-upper",
    buildingId: "prow-hall-507180774",
    a: [-27.28, 195.76],
    b: [-26.97, 193.99],
    y0: 5.61,
    y1: 7.18,
    width: 1.10,
    kind: "concrete",
  },

  // =========================================================================
  // 21. BLOCK 3: MITSUBISHI SENIOR MANAGEMENT HOUSING CONCRETE STAIRS (3号棟)
  // Dual reinforced-concrete dog-leg stairwells: Stair A (South) & Stair B (North)
  // =========================================================================
  // --- STAIR A (Bay 2: X in [8.0, 11.4], Z in [-7.4, -4.2]) ---
  // 1F -> 2F
  {
    id: "b3-stairA-1a",
    buildingId: "3",
    a: [8.85, -4.2],
    b: [8.85, -7.4],
    y0: 27.60,
    y1: 29.175,
    width: 1.20,
    kind: "concrete",
  },
  {
    id: "b3-stairA-1b",
    buildingId: "3",
    a: [10.55, -7.4],
    b: [10.55, -4.2],
    y0: 29.175,
    y1: 30.75,
    width: 1.20,
    kind: "concrete",
  },
  // 2F -> 3F
  {
    id: "b3-stairA-2a",
    buildingId: "3",
    a: [8.85, -4.2],
    b: [8.85, -7.4],
    y0: 30.75,
    y1: 32.325,
    width: 1.20,
    kind: "concrete",
  },
  {
    id: "b3-stairA-2b",
    buildingId: "3",
    a: [10.55, -7.4],
    b: [10.55, -4.2],
    y0: 32.325,
    y1: 33.90,
    width: 1.20,
    kind: "concrete",
  },
  // 3F -> 4F
  {
    id: "b3-stairA-3a",
    buildingId: "3",
    a: [8.85, -4.2],
    b: [8.85, -7.4],
    y0: 33.90,
    y1: 35.475,
    width: 1.20,
    kind: "concrete",
  },
  {
    id: "b3-stairA-3b",
    buildingId: "3",
    a: [10.55, -7.4],
    b: [10.55, -4.2],
    y0: 35.475,
    y1: 37.05,
    width: 1.20,
    kind: "concrete",
  },
  // 4F -> Roof Penthouse
  {
    id: "b3-stairA-4a",
    buildingId: "3",
    a: [8.85, -4.2],
    b: [8.85, -7.4],
    y0: 37.05,
    y1: 38.625,
    width: 1.20,
    kind: "concrete",
  },
  {
    id: "b3-stairA-4b",
    buildingId: "3",
    a: [10.55, -7.4],
    b: [10.55, -4.2],
    y0: 38.625,
    y1: 40.20,
    width: 1.20,
    kind: "concrete",
  },

  // --- STAIR B (Bay 4: X in [8.0, 11.4], Z in [-27.0, -23.8]) ---
  // Semi-Basement (y=24.80) -> 1F (y=27.60)
  {
    id: "b3-stairB-0a",
    buildingId: "3",
    a: [8.85, -23.8],
    b: [8.85, -27.0],
    y0: 24.80,
    y1: 26.20,
    width: 1.20,
    kind: "concrete",
  },
  {
    id: "b3-stairB-0b",
    buildingId: "3",
    a: [10.55, -27.0],
    b: [10.55, -23.8],
    y0: 26.20,
    y1: 27.60,
    width: 1.20,
    kind: "concrete",
  },
  // 1F -> 2F
  {
    id: "b3-stairB-1a",
    buildingId: "3",
    a: [8.85, -23.8],
    b: [8.85, -27.0],
    y0: 27.60,
    y1: 29.175,
    width: 1.20,
    kind: "concrete",
  },
  {
    id: "b3-stairB-1b",
    buildingId: "3",
    a: [10.55, -27.0],
    b: [10.55, -23.8],
    y0: 29.175,
    y1: 30.75,
    width: 1.20,
    kind: "concrete",
  },
  // 2F -> 3F
  {
    id: "b3-stairB-2a",
    buildingId: "3",
    a: [8.85, -23.8],
    b: [8.85, -27.0],
    y0: 30.75,
    y1: 32.325,
    width: 1.20,
    kind: "concrete",
  },
  {
    id: "b3-stairB-2b",
    buildingId: "3",
    a: [10.55, -27.0],
    b: [10.55, -23.8],
    y0: 32.325,
    y1: 33.90,
    width: 1.20,
    kind: "concrete",
  },
  // 3F -> 4F
  {
    id: "b3-stairB-3a",
    buildingId: "3",
    a: [8.85, -23.8],
    b: [8.85, -27.0],
    y0: 33.90,
    y1: 35.475,
    width: 1.20,
    kind: "concrete",
  },
  {
    id: "b3-stairB-3b",
    buildingId: "3",
    a: [10.55, -27.0],
    b: [10.55, -23.8],
    y0: 35.475,
    y1: 37.05,
    width: 1.20,
    kind: "concrete",
  },
  // Block 3 North Semi-Basement Threshold Steps: connects 24.80m basement slab to 25.45m terrace
  {
    id: "b3-north-exit-threshold",
    buildingId: "3",
    a: [7.0, -35.2],
    b: [7.0, -36.6],
    y0: 24.80,
    y1: 25.45,
    width: 2.20,
    kind: "concrete",
    exterior: true,
  },

  // Block 8 East Approach Flight: connects Central Spine Promenade (27.97m) down to Block 8 Entrance (25.40m)
  {
    id: "b8-stair-east-approach",
    buildingId: "8",
    a: [-1.6, 30.5],
    b: [-4.6, 30.5],
    y0: 27.97,
    y1: 25.40,
    width: 2.40,
    kind: "concrete",
    exterior: true,
  },
  {
    id: "b8-stair-east-approach-osm",
    buildingId: "507180736",
    a: [-1.6, 30.5],
    b: [-4.6, 30.5],
    y0: 27.97,
    y1: 25.40,
    width: 2.40,
    kind: "concrete",
    exterior: true,
  },
];

/** Helper to check if a point lies on an interior/exterior stair flight */
export function onInteriorStair(
  x: number,
  z: number,
  s: InteriorStair,
  margin = 0.08,
): number | null {
  const dx = s.b[0] - s.a[0];
  const dz = s.b[1] - s.a[1];
  const len = Math.hypot(dx, dz);
  if (len < 0.01) return null;
  const t = ((x - s.a[0]) * dx + (z - s.a[1]) * dz) / (len * len);
  const dist = Math.abs((x - s.a[0]) * dz - (z - s.a[1]) * dx) / len;
  if (t >= -0.05 && t <= 1.05 && dist <= s.width / 2 + margin) {
    return Math.max(0, Math.min(1, t));
  }
  return null;
}

/** Check if a building facade point falls inside a cut exterior doorway or skybridge portal */
export function isBuildingPortal(
  buildingId: string,
  x: number,
  z: number,
  floor: number,
): boolean {
  if (planPortal(buildingId, x, z, floor)) return true;
  for (const p of BUILDING_PORTALS) {
    if (
      p.buildingId === buildingId &&
      p.floor === floor &&
      x >= p.minX &&
      x <= p.maxX &&
      z >= p.minZ &&
      z <= p.maxZ
    ) {
      return true;
    }
  }
  return false;
}

/** Check if an exterior wall segment overlaps a cut portal (for COLLIDERS exclusion) */
export function segmentInPortal(
  buildingId: string,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  floor: number,
): boolean {
  if (planSegmentPortal(buildingId, x0, z0, x1, z1, floor)) return true;
  const minX = Math.min(x0, x1);
  const maxX = Math.max(x0, x1);
  const minZ = Math.min(z0, z1);
  const maxZ = Math.max(z0, z1);
  for (const p of BUILDING_PORTALS) {
    if (
      p.buildingId === buildingId &&
      p.floor === floor &&
      maxX >= p.minX &&
      minX <= p.maxX &&
      maxZ >= p.minZ &&
      minZ <= p.maxZ
    ) {
      return true;
    }
  }
  return false;
}

/** True if (x, z, floor) belongs to an accessible interior wing so HashimaArchitecture
 * skips the opaque dark interior backing wall and reveals real 3D interior rooms through windows! */
export function isAccessibleInteriorZone(
  buildingId: string,
  x: number,
  z: number,
  floor: number,
): boolean {
  if (hasBuildingPlan(buildingId)) return true;
  const building = SURVEY_BUILDINGS.find((b) => b.id === buildingId);
  if (
    !building ||
    floor < 0 ||
    floor >= building.floors + (buildingId === "65" ? 1 : 0)
  )
    return false;
  const targetY = building.base + floor * INTERIOR_FLOOR_H;
  if (["30", "65", "school-70", "17", "18"].includes(buildingId)) return true;
  for (const d of INTERIOR_DECKS) {
    if (
      d.buildingId === buildingId &&
      Math.abs(d.y - targetY) < 0.25 &&
      x >= d.minX - 1.8 &&
      x <= d.maxX + 1.8 &&
      z >= d.minZ - 1.8 &&
      z <= d.maxZ + 1.8
    ) {
      return true;
    }
  }
  return false;
}

/** Multi-level surface height resolver: picks the closest reachable stair tread
 * (stairs take priority over flat floor slabs directly underneath them when within step range!),
 * or the closest walkable deck / terrain elevation relative to previousY. */
export function resolveMultiLevelHeight(
  x: number,
  z: number,
  baseTerrainY: number,
  previousY = 4.0,
): number {
  // 1. Check reachable interior/exterior stair treads FIRST so walking onto a stair
  // smoothly ascends/descends instead of sticking to the flat 1F slab underneath!
  let bestStair: number | null = null;
  let bestStairDiff = Infinity;
  for (const s of localSurfaces(x, z).stairs) {
    const t = onInteriorStair(x, z, s, 0.08);
    if (t !== null) {
      const sy = s.y0 + (s.y1 - s.y0) * t;
      const diff = Math.abs(sy - previousY);
      if (diff <= 0.48 && diff < bestStairDiff) {
        bestStairDiff = diff;
        bestStair = sy;
      }
    }
  }
  if (bestStair !== null) return bestStair;

  const planned = planHeight(x, z, previousY);
  if (planned !== null) return planned;

  // The original slab mesh is a complete clipped footprint, while the older
  // gameplay decks were narrow strips for the first three demo floors. Use
  // that same real slab footprint for full-height collision, excluding shafts.
  const legacyFloor=legacySlabAt(x,z,previousY);
  if(legacyFloor!==null) return legacyFloor;

  // The lighthouse gallery deck is a circular continuous ring
  if (Math.abs(previousY - DECK_WORLD_Y) <= 0.55 && isGalleryDeckPoint(x, z, 0.12)) {
    return DECK_WORLD_Y;
  }

  // 2. Otherwise pick the closest walkable deck or base terrain elevation
  const candidates: number[] = [];
  for (const d of localSurfaces(x, z).decks) {
    // The clipped legacy floor strips intentionally meet with sub-decimetre
    // seams. Use the same support tolerance as canOccupy so a walkable room
    // cannot abruptly resolve to terrain between neighbouring strips.
    if (deckContains(d, x, z, 0.1)) {
      candidates.push(d.y);
    }
  }
  candidates.push(baseTerrainY);

  let best = candidates[0];
  let bestDiff = Math.abs(best - previousY);
  for (let i = 1; i < candidates.length; i++) {
    const diff = Math.abs(candidates[i] - previousY);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = candidates[i];
    }
  }
  return best;
}

/** Returns true if (x, z) at player feetY is supported by an accessible interior deck or stair */
export function isOnAccessibleInteriorSurface(
  x: number,
  z: number,
  feetY: number,
): boolean {
  if (Math.abs(feetY - DECK_WORLD_Y) <= 0.65 && isGalleryDeckPoint(x, z, 0.12)) return true;
  if (planSurface(x, z, feetY)) return true;
  if(legacySlabAt(x,z,feetY)!==null) return true;
  for (const s of localSurfaces(x, z).stairs) {
    const t = onInteriorStair(x, z, s, 0.15);
    if (t !== null) {
      const sy = s.y0 + (s.y1 - s.y0) * t;
      if (Math.abs(sy - feetY) <= 0.65) return true;
    }
  }
  for (const d of localSurfaces(x, z).decks) {
    if (deckContains(d, x, z, 0.1) && Math.abs(d.y - feetY) <= 0.55) {
      return true;
    }
  }
  return false;
}

/** Build helper: emit a solid wall with an optional framed doorway opening along X or Z */
function addPartitionWall(
  out: InteriorWallBox[],
  buildingId: string,
  floorY: number,
  axis: "x" | "z",
  fixedCoord: number,
  start: number,
  end: number,
  doorCenter: number | null,
  doorWidth = 1.65,
  mat: InteriorWallBox["mat"] = "plaster",
) {
  const halfT = 0.1;
  const topY = floorY + INTERIOR_FLOOR_H;
  const doorH = 2.32;

  const pushSeg = (
    s0: number,
    s1: number,
    y0: number,
    y1: number,
    solid = true,
  ) => {
    if (s1 - s0 < 0.08) return;
    if (axis === "x") {
      out.push({
        buildingId,
        minX: s0,
        maxX: s1,
        minZ: fixedCoord - halfT,
        maxZ: fixedCoord + halfT,
        minY: y0,
        maxY: y1,
        mat,
        solid,
      });
    } else {
      out.push({
        buildingId,
        minX: fixedCoord - halfT,
        maxX: fixedCoord + halfT,
        minZ: s0,
        maxZ: s1,
        minY: y0,
        maxY: y1,
        mat,
        solid,
      });
    }
  };

  if (doorCenter === null) {
    pushSeg(start, end, floorY, topY, true);
    return;
  }

  const d0 = Math.max(start, doorCenter - doorWidth / 2);
  const d1 = Math.min(end, doorCenter + doorWidth / 2);
  pushSeg(start, d0, floorY, topY, true);
  pushSeg(d1, end, floorY, topY, true);
  // Overhead doorway lintel wall (above 2.32m so player passes cleanly underneath!)
  pushSeg(d0, d1, floorY + doorH, topY, false);

  // Wooden door jambs & lintel frame
  const fHalf = 0.12;
  const pushFrame = (s0: number, s1: number, y0: number, y1: number) => {
    if (axis === "x") {
      out.push({
        buildingId,
        minX: s0,
        maxX: s1,
        minZ: fixedCoord - fHalf,
        maxZ: fixedCoord + fHalf,
        minY: y0,
        maxY: y1,
        mat: "wood",
        solid: false,
      });
    } else {
      out.push({
        buildingId,
        minX: fixedCoord - fHalf,
        maxX: fixedCoord + fHalf,
        minZ: s0,
        maxZ: s1,
        minY: y0,
        maxY: y1,
        mat: "wood",
        solid: false,
      });
    }
  };
  pushFrame(d0 - 0.04, d0 + 0.08, floorY, floorY + doorH);
  pushFrame(d1 - 0.08, d1 + 0.04, floorY, floorY + doorH);
  pushFrame(d0 - 0.04, d1 + 0.04, floorY + doorH - 0.08, floorY + doorH + 0.04);
}

/** Generate ALL architectural interior partition walls, stairwell guardrails,
 * safety parapets on balconies/skybridges, and historically plausible rubble blockades
 * beyond accessible upper stairs. Used by BOTH 3D rendering AND COLLIDERS! */
export const INTERIOR_WALLS: InteriorWallBox[] = (() => {
  const w: InteriorWallBox[] = [];

  // ===========================================================================
  // 1. BUILDING 30 INTERIORS (3 Floors: Corridors, 8 Residential Units, Galleries)
  // ===========================================================================
  for (let fl = 0; fl < 3; fl++) {
    const y = LEVEL_Y[fl];
    // South Corridor wall separating corridor (z=119.8..123.0) from south apartments (z=114.6..119.8)
    // Leaves stairwell landing foyer (x=-0.3..1.5) cleanly open into the corridor!
    addPartitionWall(w, "30", y, "x", 119.6, -12.4, -6.2, -9.2, 1.7, "plaster");
    addPartitionWall(w, "30", y, "x", 119.6, -6.2, -0.3, -3.2, 1.7, "plaster");
    // Demising wall between Unit X01 (west) and Unit X02 (center)
    addPartitionWall(
      w,
      "30",
      y,
      "z",
      -6.2,
      114.6,
      119.6,
      fl === 1 ? 117.2 : null,
      1.6,
      "concrete",
    );
    // Stairwell core separation wall with full open exit doorway on all floors (z = 116.8)!
    addPartitionWall(
      w,
      "30",
      y,
      "z",
      1.4,
      114.6,
      119.2,
      116.8,
      2.2,
      "concrete",
    );
    // Central stairwell spine divider between flights (z = 118.6, x = 1.6..4.8)
    w.push({
      buildingId: "30",
      minX: 1.8,
      maxX: 4.8,
      minZ: 118.45,
      maxZ: 118.75,
      minY: y,
      maxY: y + INTERIOR_FLOOR_H,
      mat: "concrete",
      solid: true,
    });
    // West Wing apartment partition (x = -14.0..-7.6, z = 129.2)
    addPartitionWall(
      w,
      "30",
      y,
      "x",
      129.2,
      -14.0,
      -7.8,
      -10.8,
      1.7,
      "plaster",
    );
    // Closed end cap at north end of accessible west wing (z = 135.4)
    w.push({
      buildingId: "30",
      minX: -14.0,
      maxX: -7.6,
      minZ: 135.3,
      maxZ: 135.6,
      minY: y,
      maxY: y + INTERIOR_FLOOR_H,
      mat: "concrete",
      solid: true,
    });
    // Open Lightwell Gallery safety parapet on 2F & 3F (z = 124.7)
    if (fl >= 1) {
      w.push({
        buildingId: "30",
        minX: -7.4,
        maxX: -0.6,
        minZ: 124.65,
        maxZ: 124.9,
        minY: y,
        maxY: y + 1.05,
        mat: "concrete",
        solid: true,
      });
    }
  }
  // Plausible structural collapse rubble blocking stairwell ascent ABOVE 3F (clears 2F->3F headroom!)
  w.push({
    buildingId: "30",
    minX: 2.2,
    maxX: 6.8,
    minZ: 119.4,
    maxZ: 121.8,
    minY: LEVEL_Y[2] + 0.85,
    maxY: LEVEL_Y[2] + 2.35,
    mat: "rubble",
    solid: true,
  });

  // ===========================================================================
  // 2. BUILDING 65 INTERIORS (Stair Core Center Rails & School 70 Skybridge)
  // ===========================================================================
  // Stairwell longitudinal divider rails (Level 1F -> 2F)
  w.push({
    buildingId: "65",
    minX: 1.76,
    maxX: 1.98,
    minZ: -178.40,
    maxZ: -176.30,
    minY: 4,
    maxY: 7.15,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "65",
    minX: 1.76,
    maxX: 1.98,
    minZ: -134.40,
    maxZ: -132.30,
    minY: 4,
    maxY: 7.15,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Stairwell longitudinal divider rails (Level 2F -> 3F)
  w.push({
    buildingId: "65",
    minX: 1.76,
    maxX: 1.98,
    minZ: -178.40,
    maxZ: -176.30,
    minY: 7.15,
    maxY: 10.30,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "65",
    minX: 1.76,
    maxX: 1.98,
    minZ: -134.40,
    maxZ: -132.30,
    minY: 7.15,
    maxY: 10.30,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Stairwell longitudinal divider rails (Level 3F -> 4F)
  w.push({
    buildingId: "65",
    minX: 1.76,
    maxX: 1.98,
    minZ: -178.40,
    maxZ: -176.30,
    minY: 10.3,
    maxY: 13.45,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "65",
    minX: 1.76,
    maxX: 1.98,
    minZ: -134.40,
    maxZ: -132.30,
    minY: 10.3,
    maxY: 13.45,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Stairwell longitudinal divider rails (Level 4F -> 5F)
  w.push({
    buildingId: "65",
    minX: 1.76,
    maxX: 1.98,
    minZ: -178.40,
    maxZ: -176.30,
    minY: 13.45,
    maxY: 16.60,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "65",
    minX: 1.76,
    maxX: 1.98,
    minZ: -134.40,
    maxZ: -132.30,
    minY: 13.45,
    maxY: 16.60,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Stairwell longitudinal divider rails (Level 5F -> 6F)
  w.push({
    buildingId: "65",
    minX: 1.76,
    maxX: 1.98,
    minZ: -178.40,
    maxZ: -176.30,
    minY: 16.6,
    maxY: 19.75,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "65",
    minX: 1.76,
    maxX: 1.98,
    minZ: -134.40,
    maxZ: -132.30,
    minY: 16.6,
    maxY: 19.75,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Stairwell longitudinal divider rails (Level 6F -> 7F)
  w.push({
    buildingId: "65",
    minX: 1.76,
    maxX: 1.98,
    minZ: -178.40,
    maxZ: -176.30,
    minY: 19.75,
    maxY: 22.90,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "65",
    minX: 1.76,
    maxX: 1.98,
    minZ: -134.40,
    maxZ: -132.30,
    minY: 19.75,
    maxY: 22.90,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Stairwell longitudinal divider rails (Level 7F -> 8F)
  w.push({
    buildingId: "65",
    minX: 1.76,
    maxX: 1.98,
    minZ: -178.40,
    maxZ: -176.30,
    minY: 22.9,
    maxY: 26.05,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "65",
    minX: 1.76,
    maxX: 1.98,
    minZ: -134.40,
    maxZ: -132.30,
    minY: 22.9,
    maxY: 26.05,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Stairwell longitudinal divider rails (Level 8F -> 9F)
  w.push({
    buildingId: "65",
    minX: 1.76,
    maxX: 1.98,
    minZ: -178.40,
    maxZ: -176.30,
    minY: 26.05,
    maxY: 29.20,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "65",
    minX: 1.76,
    maxX: 1.98,
    minZ: -134.40,
    maxZ: -132.30,
    minY: 26.05,
    maxY: 29.20,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Stairwell longitudinal divider rails (Level 9F -> 10F)
  w.push({
    buildingId: "65",
    minX: 1.76,
    maxX: 1.98,
    minZ: -178.40,
    maxZ: -176.30,
    minY: 29.2,
    maxY: 32.35,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "65",
    minX: 1.76,
    maxX: 1.98,
    minZ: -134.40,
    maxZ: -132.30,
    minY: 29.2,
    maxY: 32.35,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Skybridge 65 <-> School 70 side parapet walls at 3F (y = 10.30)
  for (const bz of [-161.3, -157.7]) {
    w.push({
      buildingId: "65",
      minX: 9.4,
      maxX: 13.2,
      minZ: bz - 0.14,
      maxZ: bz + 0.14,
      minY: LEVEL_Y[2],
      maxY: LEVEL_Y[2] + 1.12,
      mat: "concrete",
      solid: true,
      invisible: true,
    });
  }

  // ===========================================================================
  // 3. SCHOOL 70 INTERIORS (3 Floors: Hallways, 5 Classrooms, Stairwell)
  // ===========================================================================
  for (let fl = 0; fl < 3; fl++) {
    const y = LEVEL_Y[fl];
    const maxX = fl === 0 ? 55.6 : fl === 1 ? 43.6 : 35.6;
    // Main classroom corridor wall (z = -159.4) with wide twin classroom doorways
    addPartitionWall(
      w,
      "school-70",
      y,
      "x",
      -159.4,
      19.2,
      32.0,
      25.5,
      1.9,
      "plaster",
    );
    if (maxX > 36) {
      addPartitionWall(
        w,
        "school-70",
        y,
        "x",
        -159.4,
        32.0,
        Math.min(44.0, maxX),
        38.0,
        1.9,
        "plaster",
      );
    }
    if (maxX > 46) {
      addPartitionWall(
        w,
        "school-70",
        y,
        "x",
        -159.4,
        44.0,
        maxX,
        50.0,
        1.9,
        "plaster",
      );
    }
    // Classroom dividing walls (z = -166.0..-159.4)
    addPartitionWall(
      w,
      "school-70",
      y,
      "z",
      19.2,
      -166.0,
      -159.4,
      null,
      1.8,
      "concrete",
    );
    if (maxX > 34) {
      addPartitionWall(
        w,
        "school-70",
        y,
        "z",
        32.0,
        -166.0,
        -159.4,
        null,
        1.8,
        "plaster",
      );
    }
    if (maxX > 46) {
      addPartitionWall(
        w,
        "school-70",
        y,
        "z",
        44.0,
        -166.0,
        -159.4,
        null,
        1.8,
        "plaster",
      );
    }
    // End barrier wall at accessible wing termination
    w.push({
      buildingId: "school-70",
      minX: maxX - 0.15,
      maxX: maxX + 0.15,
      minZ: -166.0,
      maxZ: -156.2,
      minY: y,
      maxY: y + INTERIOR_FLOOR_H,
      mat: "concrete",
      solid: true,
    });
    // School stairwell central divider wall (trimmed to maxX=18.0 for clean 1.1m turnaround clearance!)
    w.push({
      buildingId: "school-70",
      minX: 15.2,
      maxX: 18.0,
      minZ: -163.05,
      maxZ: -162.75,
      minY: y,
      maxY: y + INTERIOR_FLOOR_H,
      mat: "concrete",
      solid: true,
    });
  }

  // ===========================================================================
  // 4. BUILDINGS 18 & 17 WESTERN CANYON + 3F SKYBRIDGE
  // ===========================================================================
  for (let fl = 0; fl < 3; fl++) {
    const y = LEVEL_Y[fl];
    // Building 18 central stair spine & room partition
    w.push({
      buildingId: "18",
      minX: -31.6,
      maxX: -28.6,
      minZ: -54.8,
      maxZ: -54.5,
      minY: y,
      maxY: y + INTERIOR_FLOOR_H,
      mat: "concrete",
      solid: true,
    });
    addPartitionWall(
      w,
      "18",
      y,
      "z",
      -34.2,
      -57.2,
      -52.2,
      -54.6,
      1.6,
      "plaster",
    );

    // Building 17 central stair spine & room partition
    w.push({
      buildingId: "17",
      minX: -36.8,
      maxX: -33.8,
      minZ: -70.85,
      maxZ: -70.55,
      minY: y,
      maxY: y + INTERIOR_FLOOR_H,
      mat: "concrete",
      solid: true,
    });
    addPartitionWall(
      w,
      "17",
      y,
      "z",
      -30.8,
      -73.0,
      -68.4,
      -70.7,
      1.55,
      "plaster",
    );
  }
  // Canyon 3F Skybridge concrete parapet walls (x = -33.2 & -30.0, z = -69.2..-56.8, y = 10.30)
  for (const bx of [-33.2, -30.0]) {
    w.push({
      buildingId: "canyon-17-18",
      minX: bx - 0.14,
      maxX: bx + 0.14,
      minZ: -69.2,
      maxZ: -56.8,
      minY: LEVEL_Y[2],
      maxY: LEVEL_Y[2] + 1.15,
      mat: "concrete",
      solid: true,
    });
  }

  // ===========================================================================
  // 5. SHAFT 2 WINDING HOUSE CATWALK GUARDRAIL (y = 7.2)
  // ===========================================================================
  w.push({
    buildingId: "winder",
    minX: 5.8,
    maxX: 17.5,
    minZ: 151.5,
    maxZ: 151.7,
    minY: 7.2,
    maxY: 8.25,
    mat: "darkIron",
    solid: true,
  });
  w.push({
    buildingId: "winder",
    minX: 4.5,
    maxX: 17.5,
    minZ: 149.1,
    maxZ: 149.3,
    minY: 7.2,
    maxY: 8.25,
    mat: "darkIron",
    solid: true,
  });

  // ===========================================================================
  // 6. OLIVER ROTARY VACUUM FILTER PLANT (Ground Plinths & Catwalk Guardrail)
  // ===========================================================================
  // Catwalk east safety railing (y = 7.2 to 8.3)
  w.push({
    buildingId: "filter",
    minX: 38.7,
    maxX: 38.9,
    minZ: -24.0,
    maxZ: 4.0,
    minY: 7.2,
    maxY: 8.3,
    mat: "darkIron",
    solid: true,
    invisible: true,
  });
  // Machine Plinth 1 (Unit 1 at z = -2.0)
  w.push({
    buildingId: "filter",
    minX: 39.4,
    maxX: 44.0,
    minZ: -4.2,
    maxZ: 0.2,
    minY: 4.0,
    maxY: 7.2,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Machine Plinth 2 (Unit 2 at z = -18.0)
  w.push({
    buildingId: "filter",
    minX: 39.4,
    maxX: 44.0,
    minZ: -20.2,
    maxZ: -15.8,
    minY: 4.0,
    maxY: 7.2,
    mat: "concrete",
    solid: true,
    invisible: true,
  });

  // 12 Concrete portal frame columns (0.6m x 0.6m)
  for (const bz of [-33.2, -24.0, -14.8, -5.6, 3.6, 12.8]) {
    for (const cx of [36.4, 47.0]) {
      w.push({
        buildingId: "filter",
        minX: cx - 0.3,
        maxX: cx + 0.3,
        minZ: bz - 0.3,
        maxZ: bz + 0.3,
        minY: 4.0,
        maxY: 10.3,
        mat: "concrete",
        solid: true,
        invisible: true,
      });
    }
  }

  // ===========================================================================
  // 12. INDUSTRIAL FIRE-SUPPRESSION & SLURRY TANKS PERIMETER & BASIN COLLIDERS
  // ===========================================================================
  // North concrete basin wall (z = -101.13)
  w.push({
    buildingId: "tanks",
    minX: 52.19,
    maxX: 68.99,
    minZ: -101.35,
    maxZ: -100.9,
    minY: 4.0,
    maxY: 7.6,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // South concrete basin wall (z = -89.13, leaving central catwalk opening at x = 60.05..61.13)
  w.push({
    buildingId: "tanks",
    minX: 52.19,
    maxX: 60.05,
    minZ: -89.35,
    maxZ: -88.9,
    minY: 4.0,
    maxY: 7.6,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "tanks",
    minX: 61.13,
    maxX: 68.99,
    minZ: -89.35,
    maxZ: -88.9,
    minY: 4.0,
    maxY: 7.6,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // West concrete basin wall (x = 52.19)
  w.push({
    buildingId: "tanks",
    minX: 51.95,
    maxX: 52.42,
    minZ: -101.13,
    maxZ: -89.13,
    minY: 4.0,
    maxY: 7.6,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // East concrete basin wall (x = 68.99)
  w.push({
    buildingId: "tanks",
    minX: 68.75,
    maxX: 69.22,
    minZ: -101.13,
    maxZ: -89.13,
    minY: 4.0,
    maxY: 7.6,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Catwalk outer handrail boundary colliders on top of dividing wall to prevent falling into cells
  w.push({
    buildingId: "tanks",
    minX: 59.95,
    maxX: 60.05,
    minZ: -101.13,
    maxZ: -89.13,
    minY: 7.65,
    maxY: 8.85,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "tanks",
    minX: 61.13,
    maxX: 61.23,
    minZ: -101.13,
    maxZ: -89.13,
    minY: 7.65,
    maxY: 8.85,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Conical Slurry Tank 4 Leg Posts
  for (const lx of [-1.45, 1.45]) {
    for (const lz of [-1.45, 1.45]) {
      w.push({
        buildingId: "tanks",
        minX: 64.5 + lx - 0.2,
        maxX: 64.5 + lx + 0.2,
        minZ: -83.5 + lz - 0.2,
        maxZ: -83.5 + lz + 0.2,
        minY: 4.0,
        maxY: 7.2,
        mat: "concrete",
        solid: true,
        invisible: true,
      });
    }
  }
  // Booster pump equipment pad solid base
  w.push({
    buildingId: "tanks",
    minX: 49.4,
    maxX: 52.2,
    minZ: -93.9,
    maxZ: -89.1,
    minY: 4.0,
    maxY: 5.2,
    mat: "concrete",
    solid: true,
    invisible: true,
  });

  // ===========================================================================
  // 13. SHAFT 4, WIND TUNNEL, FAN ROOM & COAL PREPARATION COLLIDERS
  // ===========================================================================
  // Shaft 4 circular bore safety barrier (centered at 40.55, -101.37, radius 3.0m)
  // Prevents falling down the unexplorable 1,000m pit while permitting approach to curb rim
  w.push({
    buildingId: "fourth-shaft",
    minX: 37.6,
    maxX: 43.5,
    minZ: -104.5,
    maxZ: -104.0,
    minY: 4.0,
    maxY: 5.5,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "fourth-shaft",
    minX: 37.6,
    maxX: 43.5,
    minZ: -98.7,
    maxZ: -98.2,
    minY: 4.0,
    maxY: 5.5,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "fourth-shaft",
    minX: 43.3,
    maxX: 43.8,
    minZ: -104.3,
    maxZ: -98.4,
    minY: 4.0,
    maxY: 5.5,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "fourth-shaft",
    minX: 37.3,
    maxX: 37.8,
    minZ: -104.3,
    maxZ: -98.4,
    minY: 4.0,
    maxY: 5.5,
    mat: "concrete",
    solid: true,
    invisible: true,
  });

  // 4 Headframe Footing Piers
  for (const [dx, dz] of [
    [-3.4, -3.4],
    [3.4, -3.4],
    [-3.4, 3.4],
    [3.4, 3.4],
  ]) {
    w.push({
      buildingId: "fourth-shaft",
      minX: 40.55 + dx - 0.7,
      maxX: 40.55 + dx + 0.7,
      minZ: -101.37 + dz - 0.7,
      maxZ: -101.37 + dz + 0.7,
      minY: 4.0,
      maxY: 5.5,
      mat: "concrete",
      solid: true,
      invisible: true,
    });
  }

  // Winding Engine Bed Pedestals
  w.push({
    buildingId: "fourth-shaft",
    minX: 37.9,
    maxX: 43.2,
    minZ: -109.0,
    maxZ: -106.5,
    minY: 4.0,
    maxY: 5.5,
    mat: "concrete",
    solid: true,
    invisible: true,
  });

  // Wind Tunnel Walls (X ≈ 33.8, Z ∈ [-98.0, -82.5])
  // West tunnel wall
  w.push({
    buildingId: "fourth-shaft",
    minX: 31.6,
    maxX: 32.2,
    minZ: -98.0,
    maxZ: -82.5,
    minY: 4.0,
    maxY: 7.0,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // East tunnel wall (leaves doorway at Z = -91.5..-89.5)
  w.push({
    buildingId: "fourth-shaft",
    minX: 35.4,
    maxX: 36.0,
    minZ: -98.0,
    maxZ: -91.5,
    minY: 4.0,
    maxY: 7.0,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "fourth-shaft",
    minX: 35.4,
    maxX: 36.0,
    minZ: -89.5,
    maxZ: -82.5,
    minY: 4.0,
    maxY: 7.0,
    mat: "concrete",
    solid: true,
    invisible: true,
  });

  // Main Fan Room: Evasee Chimney & Scroll Casing base
  w.push({
    buildingId: "fan",
    minX: 27.2,
    maxX: 30.4,
    minZ: -84.8,
    maxZ: -82.0,
    minY: 4.0,
    maxY: 9.5,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Fan Room Motor Plinth
  w.push({
    buildingId: "fan",
    minX: 23.8,
    maxX: 26.6,
    minZ: -84.6,
    maxZ: -82.2,
    minY: 4.0,
    maxY: 5.2,
    mat: "concrete",
    solid: true,
    invisible: true,
  });

  // Compressor House Plinths & Air Receivers
  w.push({
    buildingId: "compressor",
    minX: 41.0,
    maxX: 43.2,
    minZ: -90.5,
    maxZ: -83.8,
    minY: 4.0,
    maxY: 5.2,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "compressor",
    minX: 45.2,
    maxX: 47.4,
    minZ: -90.5,
    maxZ: -83.8,
    minY: 4.0,
    maxY: 5.2,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "compressor",
    minX: 39.5,
    maxX: 41.5,
    minZ: -92.2,
    maxZ: -90.0,
    minY: 4.0,
    maxY: 8.8,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "compressor",
    minX: 47.0,
    maxX: 49.0,
    minZ: -92.2,
    maxZ: -90.0,
    minY: 4.0,
    maxY: 8.8,
    mat: "concrete",
    solid: true,
    invisible: true,
  });

  // Baum Jig Coal Washer Tank & Elevators (X = 48.0, Z = -54.0)
  w.push({
    buildingId: "coal-washing-200928874",
    minX: 46.0,
    maxX: 50.0,
    minZ: -57.8,
    maxZ: -50.2,
    minY: 4.0,
    maxY: 6.8,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "coal-washing-200928874",
    minX: 50.0,
    maxX: 51.5,
    minZ: -57.2,
    maxZ: -55.6,
    minY: 4.0,
    maxY: 9.0,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "coal-washing-200928874",
    minX: 50.0,
    maxX: 51.5,
    minZ: -52.4,
    maxZ: -50.8,
    minY: 4.0,
    maxY: 9.0,
    mat: "concrete",
    solid: true,
    invisible: true,
  });

  // ===========================================================================
  // 14. BLOCK 71 SCHOOL GYMNASIUM COLLIDERS (端島小中学校体育館 · 71号棟)
  // ===========================================================================
  // South Wall (facing School 70 with 15m open school courtyard clearance, Z in [-138.5, -137.9])
  // Doorway 1: Main Entrance Portal at X in [19.2, 21.6] (clear!)
  // Doorway 2: Kitchen Service Door at X in [36.0, 37.4] (clear!)
  w.push({
    buildingId: "gym-71",
    minX: 18.1,
    maxX: 19.2,
    minZ: -138.5,
    maxZ: -137.9,
    minY: 4.0,
    maxY: 12.0,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "gym-71",
    minX: 21.6,
    maxX: 36.0,
    minZ: -138.5,
    maxZ: -137.9,
    minY: 4.0,
    maxY: 12.0,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "gym-71",
    minX: 37.4,
    maxX: 43.9,
    minZ: -138.5,
    maxZ: -137.9,
    minY: 4.0,
    maxY: 12.0,
    mat: "concrete",
    solid: true,
    invisible: true,
  });

  // North Wall (Z in [-122.1, -121.5])
  // Doorway: North martial arts entrance at X in [30.2, 31.8] (clear!)
  w.push({
    buildingId: "gym-71",
    minX: 18.1,
    maxX: 30.2,
    minZ: -122.1,
    maxZ: -121.5,
    minY: 4.0,
    maxY: 12.0,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "gym-71",
    minX: 31.8,
    maxX: 43.9,
    minZ: -122.1,
    maxZ: -121.5,
    minY: 4.0,
    maxY: 12.0,
    mat: "concrete",
    solid: true,
    invisible: true,
  });

  // West Wall (X in [17.8, 18.4], Z in [-138.2, -121.8])
  // Doorway: West courtyard portal at Z in [-131.5, -128.5] (clear!)
  w.push({
    buildingId: "gym-71",
    minX: 17.8,
    maxX: 18.4,
    minZ: -138.2,
    maxZ: -131.5,
    minY: 4.0,
    maxY: 12.0,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "gym-71",
    minX: 17.8,
    maxX: 18.4,
    minZ: -128.5,
    maxZ: -121.8,
    minY: 4.0,
    maxY: 12.0,
    mat: "concrete",
    solid: true,
    invisible: true,
  });

  // East Wall (X in [43.6, 44.2])
  // Doorway: Emergency Exit Door at Z in [-131.5, -130.0] (clear!)
  w.push({
    buildingId: "gym-71",
    minX: 43.6,
    maxX: 44.2,
    minZ: -138.2,
    maxZ: -131.5,
    minY: 4.0,
    maxY: 12.0,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "gym-71",
    minX: 43.6,
    maxX: 44.2,
    minZ: -130.0,
    maxZ: -121.8,
    minY: 4.0,
    maxY: 12.0,
    mat: "concrete",
    solid: true,
    invisible: true,
  });

  // 1F Central Corridor Wall (Z in [-130.4, -130.2], Y = 4.0 to 7.5m)
  // Doorway 1: Judo Dojo double-door at X in [25.5, 27.5] (clear!)
  // Doorway 2: Kendo Dojo double-door at X in [36.0, 38.0] (clear!)
  // Pass-through Serving Hatch: X in [29.5, 32.5]
  w.push({
    buildingId: "gym-71",
    minX: 21.6,
    maxX: 25.5,
    minZ: -130.4,
    maxZ: -130.2,
    minY: 4.0,
    maxY: 7.5,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "gym-71",
    minX: 27.5,
    maxX: 29.5,
    minZ: -130.4,
    maxZ: -130.2,
    minY: 4.0,
    maxY: 7.5,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "gym-71",
    minX: 32.5,
    maxX: 36.0,
    minZ: -130.4,
    maxZ: -130.2,
    minY: 4.0,
    maxY: 7.5,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "gym-71",
    minX: 38.0,
    maxX: 43.6,
    minZ: -130.4,
    maxZ: -130.2,
    minY: 4.0,
    maxY: 7.5,
    mat: "concrete",
    solid: true,
    invisible: true,
  });

  // 1F Dojo Dividing Wall (X in [32.5, 33.1], Z in [-130.2, -121.8], Y = 4.0 to 7.5m)
  // Connecting doorway at Z in [-127.0, -125.5] (clear!)
  w.push({
    buildingId: "gym-71",
    minX: 32.5,
    maxX: 33.1,
    minZ: -130.2,
    maxZ: -127.0,
    minY: 4.0,
    maxY: 7.5,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "gym-71",
    minX: 32.5,
    maxX: 33.1,
    minZ: -125.5,
    maxZ: -121.8,
    minY: 4.0,
    maxY: 7.5,
    mat: "concrete",
    solid: true,
    invisible: true,
  });

  // 1F Stairwell Enclosure Wall (X in [21.5, 21.9], Z in [-138.2, -121.8], Y = 4.0 to 7.5m)
  // Entrance opening from corridor at Z in [-131.8, -129.8] (clear!)
  w.push({
    buildingId: "gym-71",
    minX: 21.5,
    maxX: 21.9,
    minZ: -138.2,
    maxZ: -131.8,
    minY: 4.0,
    maxY: 7.5,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "gym-71",
    minX: 21.5,
    maxX: 21.9,
    minZ: -129.8,
    maxZ: -121.8,
    minY: 4.0,
    maxY: 7.5,
    mat: "concrete",
    solid: true,
    invisible: true,
  });

  // 1F Kitchen Pantry Wall (X in [35.3, 35.9], Z in [-138.2, -132.0], Y = 4.0 to 7.5m)
  // Doorway at Z in [-135.5, -134.0] (clear!)
  w.push({
    buildingId: "gym-71",
    minX: 35.3,
    maxX: 35.9,
    minZ: -138.2,
    maxZ: -135.5,
    minY: 4.0,
    maxY: 7.5,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "gym-71",
    minX: 35.3,
    maxX: 35.9,
    minZ: -134.0,
    maxZ: -132.0,
    minY: 4.0,
    maxY: 7.5,
    mat: "concrete",
    solid: true,
    invisible: true,
  });

  // 2F Stair Guard Railing (Y = 7.5 to 8.6m, open north of Z = -133.0 for exit onto gym floor)
  w.push({
    buildingId: "gym-71",
    minX: 21.3,
    maxX: 21.9,
    minZ: -138.2,
    maxZ: -133.0,
    minY: 7.5,
    maxY: 8.6,
    mat: "darkIron",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "gym-71",
    minX: 18.1,
    maxX: 21.9,
    minZ: -138.2,
    maxZ: -137.6,
    minY: 7.5,
    maxY: 8.6,
    mat: "darkIron",
    solid: true,
    invisible: true,
  });

  // 15. BUILDING 111: COAL-WASHING BLOWER MACHINERY ROOM COLLIDERS (水洗機ブロワー室)
  // Equipment Plinth 1 (West Blower Skid & Motor: X in [69.15, 70.85], Z in [57.30, 61.70])
  w.push({
    buildingId: "blower",
    minX: 69.15,
    maxX: 70.85,
    minZ: 57.30,
    maxZ: 61.70,
    minY: 4.0,
    maxY: 6.5,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Equipment Plinth 2 (East Blower Skid & Motor: X in [71.85, 73.55], Z in [57.30, 61.70])
  w.push({
    buildingId: "blower",
    minX: 71.85,
    maxX: 73.55,
    minZ: 57.30,
    maxZ: 61.70,
    minY: 4.0,
    maxY: 6.5,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // South Wall Switchgear Cubicles & Transformer Pad (Z in [63.8, 65.4])
  w.push({
    buildingId: "blower",
    minX: 69.1,
    maxX: 74.1,
    minZ: 64.3,
    maxZ: 65.4,
    minY: 4.0,
    maxY: 6.8,
    mat: "darkIron",
    solid: true,
    invisible: true,
  });
  // North Wall Filter Intake Housing (Z in [55.3, 56.1])
  w.push({
    buildingId: "blower",
    minX: 69.4,
    maxX: 73.2,
    minZ: 55.3,
    maxZ: 56.1,
    minY: 4.0,
    maxY: 6.8,
    mat: "concrete",
    solid: true,
    invisible: true,
  });

  // 16. DOLPHIN-SOUTH COAL SORTING TERRACE & PIPE YARD COLLIDERS (507180772)
  // Froth Flotation Cell Battery Plinth (X in [55.0, 58.6], Z in [71.2, 76.8])
  w.push({
    buildingId: "dolphin-south",
    minX: 55.0,
    maxX: 58.6,
    minZ: 71.2,
    maxZ: 76.8,
    minY: 4.35,
    maxY: 5.8,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Vibrating Dewatering Screen Plinth (X in [55.2, 58.8], Z in [78.6, 83.4])
  w.push({
    buildingId: "dolphin-south",
    minX: 55.2,
    maxX: 58.8,
    minZ: 78.6,
    maxZ: 83.4,
    minY: 4.35,
    maxY: 5.6,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Sump Pit Surround Curb (X in [61.6, 63.2], Z in [76.8, 78.4])
  w.push({
    buildingId: "dolphin-south",
    minX: 61.6,
    maxX: 63.2,
    minZ: 76.8,
    maxZ: 78.4,
    minY: 4.0,
    maxY: 4.4,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Eastern Retaining Wall (North of Portal: Z in [73.0, 74.8])
  w.push({
    buildingId: "dolphin-south",
    minX: 71.0,
    maxX: 71.45,
    minZ: 73.0,
    maxZ: 74.8,
    minY: 4.0,
    maxY: 4.8,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Eastern Retaining Wall (South of Portal: Z in [77.2, 83.8])
  w.push({
    buildingId: "dolphin-south",
    minX: 70.8,
    maxX: 71.25,
    minZ: 77.2,
    maxZ: 83.8,
    minY: 4.0,
    maxY: 4.8,
    mat: "concrete",
    solid: true,
    invisible: true,
  });

  // 17. SHAFT 2 COAL BUNKER & SCREENING HALL COLLIDERS (507180764)
  // Hopper Bunker West Retaining Wall (X in [57.0, 62.5], Z in [111.5, 114.6])
  w.push({
    buildingId: "shaft2-bunker",
    minX: 57.0,
    maxX: 62.5,
    minZ: 111.5,
    maxZ: 114.6,
    minY: 4.0,
    maxY: 8.6,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Hopper Bunker South Wall (X in [52.0, 57.5], Z in [103.5, 112.2])
  w.push({
    buildingId: "shaft2-bunker",
    minX: 52.0,
    maxX: 57.5,
    minZ: 103.5,
    maxZ: 112.2,
    minY: 4.0,
    maxY: 8.6,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Hopper Funnel Throat Core (X in [62.2, 66.2], Z in [104.2, 108.2])
  w.push({
    buildingId: "shaft2-bunker",
    minX: 62.2,
    maxX: 66.2,
    minZ: 104.2,
    maxZ: 108.2,
    minY: 5.2,
    maxY: 8.6,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Under-bunker Conveyor Drive Motor Plinth (X in [66.7, 69.4], Z in [105.4, 107.7])
  w.push({
    buildingId: "shaft2-bunker",
    minX: 66.7,
    maxX: 69.4,
    minZ: 105.4,
    maxZ: 107.7,
    minY: 4.04,
    maxY: 5.2,
    mat: "concrete",
    solid: true,
    invisible: true,
  });

  // 18. SOUTH-EAST SEAWALL WORKSHOP RUINS COLLIDERS (507180773)
  // Heavy Lathe Bed Plinth (X in [77.4, 79.8], Z in [141.0, 144.2])
  w.push({
    buildingId: "seawall-workshop",
    minX: 77.4,
    maxX: 79.8,
    minZ: 141.0,
    maxZ: 144.2,
    minY: 4.04,
    maxY: 5.3,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Hydraulic Wheel Press Plinth (X in [76.8, 79.2], Z in [146.4, 149.2])
  w.push({
    buildingId: "seawall-workshop",
    minX: 76.8,
    maxX: 79.2,
    minZ: 146.4,
    maxZ: 149.2,
    minY: 4.04,
    maxY: 5.3,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Blacksmith Forge Hearth & Anvil (X in [75.6, 78.5], Z in [150.7, 153.7])
  w.push({
    buildingId: "seawall-workshop",
    minX: 75.6,
    maxX: 78.5,
    minZ: 150.7,
    maxZ: 153.7,
    minY: 4.04,
    maxY: 5.5,
    mat: "concrete",
    solid: true,
    invisible: true,
  });

  // 18B. EASTERN COAL CONVEYOR RUINS V3 (507180742) — SURVIVING CONCRETE PORTAL BENTS & END RUINS
  // 12 Transverse Portal Bents with dual reinforced concrete legs (West and East legs)
  const convX = (z: number) => 74.8 + Math.sin(z * 0.025) * 0.8;
  const convY = (z: number) => 9.0 + Math.max(0, Math.min(1, (48 - z) / 106)) * 3.8;
  const portalZStops = [-58.0, -48.4, -38.8, -29.2, -19.6, -10.0, -0.4, 9.2, 18.8, 28.4, 38.0, 47.6];
  for (const pz of portalZStops) {
    const px = convX(pz);
    const py = convY(pz);
    // West column leg (pedestal ~1.04m, column ~0.67m)
    w.push({
      buildingId: "507180742",
      minX: px - 1.45 - 0.45,
      maxX: px - 1.45 + 0.45,
      minZ: pz - 0.45,
      maxZ: pz + 0.45,
      minY: 4.0,
      maxY: py,
      mat: "concrete",
      solid: true,
      invisible: true,
    });
    // East column leg
    w.push({
      buildingId: "507180742",
      minX: px + 1.45 - 0.45,
      maxX: px + 1.45 + 0.45,
      minZ: pz - 0.45,
      maxZ: pz + 0.45,
      minY: 4.0,
      maxY: py,
      mat: "concrete",
      solid: true,
      invisible: true,
    });
  }
  // Ruined handling end sheared foundation stumps (trX ≈ 75.55, trZ = 48.5)
  const trX = convX(48.0);
  const trZ = 48.5;
  for (const sx of [-2.3, 2.3]) {
    for (const sz of [-2.3, 2.3]) {
      w.push({
        buildingId: "507180742",
        minX: trX + sx - 0.55,
        maxX: trX + sx + 0.55,
        minZ: trZ + sz - 0.55,
        maxZ: trZ + sz + 0.55,
        minY: 4.0,
        maxY: 7.5,
        mat: "concrete",
        solid: true,
        invisible: true,
      });
    }
  }

  // 19. GENERAL COLLIERY MANAGEMENT BUILDING COLLIDERS (507180766)
  // Winding Engine Pedestal 1 (X in [38.4, 43.6], Z in [115.0, 122.5])
  w.push({
    buildingId: "management",
    minX: 38.4,
    maxX: 43.6,
    minZ: 115.0,
    maxZ: 122.5,
    minY: 4.04,
    maxY: 5.8,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Winding Engine Pedestal 2 (X in [43.2, 48.5], Z in [116.8, 124.4])
  w.push({
    buildingId: "management",
    minX: 43.2,
    maxX: 48.5,
    minZ: 116.8,
    maxZ: 124.4,
    minY: 4.04,
    maxY: 5.8,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Reception Counter Plinth (X in [34.0, 37.0], Z in [143.0, 145.0])
  w.push({
    buildingId: "management",
    minX: 34.0,
    maxX: 37.0,
    minZ: 143.0,
    maxZ: 145.0,
    minY: 4.04,
    maxY: 5.2,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Finance Safe Vault Plinth (X in [33.5, 36.0], Z in [148.5, 151.0])
  w.push({
    buildingId: "management",
    minX: 33.5,
    maxX: 36.0,
    minZ: 148.5,
    maxZ: 151.0,
    minY: 4.04,
    maxY: 4.8,
    mat: "concrete",
    solid: true,
    invisible: true,
  });

  // 20. SOUTHERN PROW SERVICE HALL & WORKSHOP RUINS COLLIDERS (507180774 / FACILITY 106 & 108)
  // Drop-Hammer Inertia Plinth & Anvil Block (X in [-31.6, -29.3], Z in [200.2, 202.8])
  w.push({
    buildingId: "prow-hall-507180774",
    minX: -31.6,
    maxX: -29.3,
    minZ: 200.2,
    maxZ: 202.8,
    minY: 4.04,
    maxY: 5.8,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Coke Forge Hearth & Firepot Plinth (X in [-31.2, -29.3], Z in [205.4, 207.6])
  w.push({
    buildingId: "prow-hall-507180774",
    minX: -31.2,
    maxX: -29.3,
    minZ: 205.4,
    maxZ: 207.6,
    minY: 4.04,
    maxY: 5.4,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Canister Shop Plate Bending Roller Bed (X in [-26.3, -23.6], Z in [200.1, 202.2])
  w.push({
    buildingId: "prow-hall-507180774",
    minX: -26.3,
    maxX: -23.6,
    minZ: 200.1,
    maxZ: 202.2,
    minY: 4.04,
    maxY: 5.4,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Southern Seawall Booster Pump Skid (X in [-27.4, -24.6], Z in [206.0, 208.7])
  w.push({
    buildingId: "prow-hall-507180774",
    minX: -27.4,
    maxX: -24.6,
    minZ: 206.0,
    maxZ: 208.7,
    minY: 4.04,
    maxY: 5.2,
    mat: "concrete",
    solid: true,
    invisible: true,
  });

  // =========================================================================
  // 21. BLOCK 3: MITSUBISHI SENIOR MANAGEMENT HOUSING COLLIDERS (3号棟)
  // Perimeter walls with grand south portal and north basement access
  // =========================================================================
  // Exterior West Wall (X in [1.85, 2.15], Z in [-35.6, 4.3])
  w.push({
    buildingId: "3",
    minX: 1.85,
    maxX: 2.15,
    minZ: -35.6,
    maxZ: 4.3,
    minY: 24.8,
    maxY: 40.0,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Exterior East Wall at Stairwells (X in [11.85, 12.15])
  w.push({
    buildingId: "3",
    minX: 11.85,
    maxX: 12.15,
    minZ: -7.65,
    maxZ: -4.00,
    minY: 24.8,
    maxY: 41.5,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "3",
    minX: 11.85,
    maxX: 12.15,
    minZ: -27.20,
    maxZ: -23.55,
    minY: 24.8,
    maxY: 41.5,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Exterior South Wall West Section (leaving X in [5.6, 8.4] open for Grand South Portal!)
  w.push({
    buildingId: "3",
    minX: 2.0,
    maxX: 5.6,
    minZ: 4.10,
    maxZ: 4.40,
    minY: 27.6,
    maxY: 40.0,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Exterior South Wall East Section
  w.push({
    buildingId: "3",
    minX: 8.4,
    maxX: 12.0,
    minZ: 4.10,
    maxZ: 4.40,
    minY: 27.6,
    maxY: 40.0,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Exterior North Wall West Section (leaving X in [5.9, 8.1] open for North Basement Portal!)
  w.push({
    buildingId: "3",
    minX: 2.0,
    maxX: 5.9,
    minZ: -35.65,
    maxZ: -35.35,
    minY: 24.8,
    maxY: 40.0,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Exterior North Wall East Section
  w.push({
    buildingId: "3",
    minX: 8.1,
    maxX: 12.0,
    minZ: -35.65,
    maxZ: -35.35,
    minY: 24.8,
    maxY: 40.0,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Balcony Outer Parapet Wall (X in [13.05, 13.25], Z in [-35.6, 4.3])
  w.push({
    buildingId: "3",
    minX: 13.05,
    maxX: 13.25,
    minZ: -35.6,
    maxZ: 4.3,
    minY: 27.6,
    maxY: 40.0,
    mat: "concrete",
    solid: true,
    invisible: true,
  });

  // Summit reservoir (貯水槽): colliders matching the rendered tank walls keep
  // the sealed water cells sealed while leaving the 1.2 m perimeter walkway open.
  for (const c of reservoirWallColliders()) {
    w.push({
      buildingId: "water-reservoir",
      ...c,
      mat: "concrete",
      solid: true,
      invisible: true,
    });
  }

  // =========================================================================
  // BLOCK 8: UPPER RIDGE HOUSING & UEBURO BATHHOUSE (8号棟・上風呂・職員社宅)
  // =========================================================================
  // Central Reinforced-Concrete Firewall: West section
  w.push({
    buildingId: "8",
    minX: -13.80,
    maxX: -7.50,
    minZ: 33.30,
    maxZ: 33.70,
    minY: 25.40,
    maxY: 34.50,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "507180736",
    minX: -13.80,
    maxX: -7.50,
    minZ: 33.30,
    maxZ: 33.70,
    minY: 25.40,
    maxY: 34.50,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // Central Reinforced-Concrete Firewall: East section (leaving X in [-7.50, -5.90] open for throughway!)
  w.push({
    buildingId: "8",
    minX: -5.90,
    maxX: -4.60,
    minZ: 33.30,
    maxZ: 33.70,
    minY: 25.40,
    maxY: 34.50,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "507180736",
    minX: -5.90,
    maxX: -4.60,
    minZ: 33.30,
    maxZ: 33.70,
    minY: 25.40,
    maxY: 34.50,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // South exterior/retaining wall
  w.push({
    buildingId: "8",
    minX: -13.80,
    maxX: -4.60,
    minZ: 25.35,
    maxZ: 25.65,
    minY: 25.40,
    maxY: 28.70,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "507180736",
    minX: -13.80,
    maxX: -4.60,
    minZ: 25.35,
    maxZ: 25.65,
    minY: 25.40,
    maxY: 28.70,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // North exterior wall
  w.push({
    buildingId: "8",
    minX: -13.80,
    maxX: -4.60,
    minZ: 41.85,
    maxZ: 42.15,
    minY: 25.40,
    maxY: 28.70,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "507180736",
    minX: -13.80,
    maxX: -4.60,
    minZ: 41.85,
    maxZ: 42.15,
    minY: 25.40,
    maxY: 28.70,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // East exterior wall: South section
  w.push({
    buildingId: "8",
    minX: -4.75,
    maxX: -4.45,
    minZ: 25.50,
    maxZ: 29.40,
    minY: 25.40,
    maxY: 28.70,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "507180736",
    minX: -4.75,
    maxX: -4.45,
    minZ: 25.50,
    maxZ: 29.40,
    minY: 25.40,
    maxY: 28.70,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // East exterior wall: North section (leaving Z in [29.40, 31.60] open for East Entrance Portal!)
  w.push({
    buildingId: "8",
    minX: -4.75,
    maxX: -4.45,
    minZ: 31.60,
    maxZ: 42.00,
    minY: 25.40,
    maxY: 28.70,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "507180736",
    minX: -4.75,
    maxX: -4.45,
    minZ: 31.60,
    maxZ: 42.00,
    minY: 25.40,
    maxY: 28.70,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // West exterior wall: South section
  w.push({
    buildingId: "8",
    minX: -13.95,
    maxX: -13.65,
    minZ: 25.50,
    maxZ: 27.60,
    minY: 25.40,
    maxY: 28.70,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "507180736",
    minX: -13.95,
    maxX: -13.65,
    minZ: 25.50,
    maxZ: 27.60,
    minY: 25.40,
    maxY: 28.70,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // West exterior wall: North section (leaving Z in [27.60, 29.40] open for Block 12 Bridge Portal!)
  w.push({
    buildingId: "8",
    minX: -13.95,
    maxX: -13.65,
    minZ: 29.40,
    maxZ: 42.00,
    minY: 25.40,
    maxY: 28.70,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "507180736",
    minX: -13.95,
    maxX: -13.65,
    minZ: 29.40,
    maxZ: 42.00,
    minY: 25.40,
    maxY: 28.70,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  // West pedestrian bridge railings
  w.push({
    buildingId: "8",
    minX: -19.70,
    maxX: -13.80,
    minZ: 27.50,
    maxZ: 27.70,
    minY: 25.40,
    maxY: 26.50,
    mat: "wood",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "8",
    minX: -19.70,
    maxX: -13.80,
    minZ: 29.30,
    maxZ: 29.50,
    minY: 25.40,
    maxY: 26.50,
    mat: "wood",
    solid: true,
    invisible: true,
  });
  // East approach flight cheek walls
  w.push({
    buildingId: "8",
    minX: -4.60,
    maxX: -1.60,
    minZ: 29.15,
    maxZ: 29.35,
    minY: 25.00,
    maxY: 28.50,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  w.push({
    buildingId: "8",
    minX: -4.60,
    maxX: -1.60,
    minZ: 31.65,
    maxZ: 31.85,
    minY: 25.00,
    maxY: 28.50,
    mat: "concrete",
    solid: true,
    invisible: true,
  });


  // ---------------------------------------------------------------------------
  // 1998 lighthouse: solid shaft below the gallery, lantern drum above it, and
  // the guard railing with its ladder opening. Collision only (visual geometry
  // is built by createLighthouseGeometries).
  // ---------------------------------------------------------------------------
  for (const c of [TOWER_COLLIDER, UPPER_DRUM_COLLIDER]) {
    w.push({ buildingId: "beacon", ...c, mat: "concrete", solid: true, invisible: true });
  }
  w.push({
    buildingId: "beacon",
    minX: SHELTER.minX,
    maxX: SHELTER.maxX,
    minZ: SHELTER.minZ,
    maxZ: SHELTER.maxZ,
    minY: SHELTER.baseY,
    maxY: SHELTER.baseY + SHELTER.height + 0.3,
    mat: "concrete",
    solid: true,
    invisible: true,
  });
  for (const r of GALLERY_RAIL_COLLIDERS) {
    w.push({
      buildingId: "beacon",
      ...r,
      minY: DECK_WORLD_Y,
      maxY: DECK_WORLD_Y + 1.12,
      mat: "darkIron",
      solid: true,
      invisible: true,
    });
  }

  return w;
})();

expandLegacyInteriors(
  INTERIOR_DECKS,
  INTERIOR_STAIRS,
  INTERIOR_WALLS,
  BUILDING_PORTALS,
);

// Neighbourhood lookup keeps a full island of floors out of the locomotion
// inner loop. Definitions are static and shared by render and collision.
type SurfaceCell = { decks: InteriorDeck[]; stairs: InteriorStair[] };
const surfaceCells = new Map<string, SurfaceCell>();
function cellKey(x: number, z: number) {
  return `${Math.floor(x / 8)},${Math.floor(z / 8)}`;
}
function addToCells<T extends InteriorDeck | InteriorStair>(
  item: T,
  kind: "decks" | "stairs",
  x0: number,
  x1: number,
  z0: number,
  z1: number,
) {
  for (let x = Math.floor(x0 / 8); x <= Math.floor(x1 / 8); x++)
    for (let z = Math.floor(z0 / 8); z <= Math.floor(z1 / 8); z++) {
      const key = `${x},${z}`;
      let cell = surfaceCells.get(key);
      if (!cell) {
        cell = { decks: [], stairs: [] };
        surfaceCells.set(key, cell);
      }
      if (kind === "decks") cell.decks.push(item as InteriorDeck);
      else cell.stairs.push(item as InteriorStair);
    }
}
for (const d of INTERIOR_DECKS)
  addToCells(
    d,
    "decks",
    d.minX - 0.1,
    d.maxX + 0.1,
    d.minZ - 0.1,
    d.maxZ + 0.1,
  );
for (const s of INTERIOR_STAIRS) {
  const pad = s.width / 2 + 0.5;
  addToCells(
    s,
    "stairs",
    Math.min(s.a[0], s.b[0]) - pad,
    Math.max(s.a[0], s.b[0]) + pad,
    Math.min(s.a[1], s.b[1]) - pad,
    Math.max(s.a[1], s.b[1]) + pad,
  );
}
const emptyCell: SurfaceCell = { decks: [], stairs: [] };
function localSurfaces(x: number, z: number) {
  return surfaceCells.get(cellKey(x, z)) ?? emptyCell;
}

function deckContains(d: InteriorDeck, x: number, z: number, margin = 0) {
  if (
    x < d.minX - margin ||
    x > d.maxX + margin ||
    z < d.minZ - margin ||
    z > d.maxZ + margin
  )
    return false;
  if (d.openSky || d.id.includes("-land-")) return true;
  const floor = Math.round((d.y - 4) / INTERIOR_FLOOR_H);
  const building = SURVEY_BUILDINGS.find((b) => b.id === d.buildingId);
  if (floor > 0 && building && !inBuilding(x, z, building)) return false;
  return !insideLegacyShaft(d.buildingId, x, z, floor);
}

const fullLegacySlabs = SURVEY_BUILDINGS.filter(b=>["30","65","school-70","17","18","68","69","blower","507180749","dolphin-south","507180772","shaft2-bunker","507180764","seawall-workshop","507180773","management","507180766","meeting","507180767","prow-hall-507180774","507180774","3","190946506","8","507180736"].includes(b.id));
function legacySlabAt(x:number,z:number,previous:number):number|null {
  for(const b of fullLegacySlabs) {
    if(x<b.x-b.width/2||x>b.x+b.width/2||z<b.z-b.depth/2||z>b.z+b.depth/2||!inBuilding(x,z,b))continue;
    const floor=Math.round((previous-b.base)/INTERIOR_FLOOR_H);
    if(floor<0||floor>=b.floors+(b.id==="65"?1:0))continue;
    if(insideLegacyShaft(b.id,x,z,floor))continue;
    const y=b.base+floor*INTERIOR_FLOOR_H;
    if(Math.abs(y-previous)<=.48)return y;
  }
  return null;
}
