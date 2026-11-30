/**
 * Universal Spatial Reconnaissance & Mapping System
 * Vanishing Points Architectural Survey Framework
 */

export type Point = readonly [number, number];

export interface SurveyBBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  width: number;
  height: number;
}

export type SurveyCategory =
  | "civic"
  | "residential"
  | "commercial"
  | "hotel"
  | "industrial"
  | "mining"
  | "sports"
  | "medical"
  | "education"
  | "harbor"
  | "infrastructure"
  | "circulation";

export interface SurveyPortal {
  id: string;
  name: string;
  x: number;
  z: number;
  floor?: number | string;
  type: "ground" | "stair" | "ramp" | "tunnel" | "skybridge" | "conveyor" | "blastdoor";
  accessible?: boolean;
}

export interface SurveyRoom {
  id: string;
  name: string;
  cyrillicName?: string;
  code?: string;
  bounds: readonly Point[];
  center: Point;
  purpose?: string;
  keyItems?: readonly string[];
  accessible: boolean;
  isSecret?: boolean;
}

export interface BuildingFloorPlan {
  floorNumber: number | string;
  floorLabel: string;
  elevationMsl: number;
  footprint: readonly Point[];
  rooms: readonly SurveyRoom[];
  portals: readonly SurveyPortal[];
  stairs?: readonly { id: string; label: string; x: number; z: number; connectsTo: string }[];
  notes?: string;
}

export interface CatalogBuilding {
  id: string;
  sourceId: string;
  numberLabel: string;
  title: string;
  cyrillicName?: string;
  historicalRole: string;
  category: SurveyCategory;
  structureType: string;
  yearBuilt?: string;
  floors: number;
  accessibleFloors: readonly (number | string)[];
  baseY: number;
  roofY: number;
  centroid: Point;
  width: number;
  depth: number;
  footprint: readonly Point[];
  holes?: readonly (readonly Point[])[];
  portals: readonly SurveyPortal[];
  connections: readonly string[];
  surveyCondition: string;
  hasAccessibleInterior: boolean;
  floorPlans?: readonly BuildingFloorPlan[];
  investigationAnchorId?: string;
}

export interface TopoContour {
  elevation: number;
  paths: readonly string[];
  label: string;
}

export interface CirculationRoute {
  id: string;
  name: string;
  type: "road" | "path" | "stair" | "boardwalk" | "pipeGantry" | "rail" | "conveyor" | "tunnel";
  from: Point;
  to: Point;
  y0: number;
  y1: number;
  width: number;
  steps?: number;
  description?: string;
}

export interface UndergroundGallery {
  id: string;
  name: string;
  cyrillicName?: string;
  level: number | string;
  levelLabel: string;
  depthY: number;
  type: "portalDecline" | "mainHaulageDrift" | "coalFace" | "substation" | "archivalVault" | "ventilationShaft";
  footprint: readonly Point[];
  center: Point;
  railLine?: readonly Point[];
  supportType: string;
  status: "active" | "flooded" | "caved" | "accessible" | "restricted";
  description: string;
  investigationAnchorId?: string;
  isSecret?: boolean;
}

export interface InvestigationSpot {
  id: string;
  name: string;
  cyrillicName?: string;
  x: number;
  z: number;
  y: number;
  type: "spawn" | "lamp" | "evidence" | "landmark";
  description: string;
  discovered?: boolean;
}

export interface PlayerPose {
  x: number;
  y: number;
  z: number;
  feetY: number;
  yaw: number; // in radians
  currentFloor?: string;
  currentLevel?: string;
}
