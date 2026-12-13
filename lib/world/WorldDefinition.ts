/**
 * WorldDefinition — the structured description of one playable environment.
 *
 * This is metadata, not a builder. Existing environments keep their terrain,
 * vegetation, streaming, collision and rendering code. A definition records what
 * that code already produces, so validation, asset ownership, maps and future
 * worlds share one contract.
 *
 * One owner: `lib/framework/WorldRegistry.ts` stores definitions next to the
 * worlds and sections it already registers. There is no second world registry.
 *
 * Pure TypeScript. No React, no Three.js, no file access.
 */

export type WorldPoint = readonly [x: number, z: number];

export interface WorldIdentity {
  /** Serialized world key, matching CASE_ROUTES and the shell (e.g. `case-03`). */
  id: string;
  title: string;
  subtitle?: string;
  /** Real-world or fictional region, for the dossier. */
  region: string;
  coordinates?: { latitude: number; longitude: number };
  caseRoute: string;
  tags: readonly string[];
}

export interface WorldBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Vertical extent when known (metres). */
  minY?: number;
  maxY?: number;
}

export type CollisionSource = "terrain" | "mesh" | "authored" | "none";

export interface CollisionProviderDef {
  /** Existing provider id, e.g. `wittenoom-terrain` or `borovsko-valley`. */
  id: string;
  source: CollisionSource;
  /** Sections or components that supply colliders. */
  providers: readonly string[];
  notes?: string;
}

export interface TerrainDef {
  kind: "procedural" | "heightmap" | "mesh" | "none";
  /** Existing generator or asset id. Never a new generator. */
  generator: string;
  tileSize?: number;
  verticalRange?: readonly [number, number];
  collision: CollisionProviderDef;
  notes?: string;
}

export interface StructureDef {
  id: string;
  label: string;
  kind: "bridge" | "dam" | "house" | "civic" | "shed" | "postal" | "tower" | "pad" | "other";
  position: WorldPoint;
  rotationY?: number;
  /** Width, height, depth in metres. Pads may use height 0. */
  size: readonly [number, number, number];
  floorLabels?: readonly string[];
  interiorIds?: readonly string[];
  restricted?: boolean;
  notes?: string;
}

export interface InteriorSpaceDef {
  id: string;
  label: string;
  structureId?: string;
  floorLabel: string;
  /** Metres above the world datum. */
  elevation: number;
  footprint?: readonly WorldPoint[];
  accessible: boolean;
  notes?: string;
}

export interface UndergroundSpaceDef {
  id: string;
  label: string;
  elevation: number;
  footprint?: readonly WorldPoint[];
  accessible: boolean;
  notes?: string;
}

export interface EntranceExitDef {
  id: string;
  label: string;
  kind: "entrance" | "exit" | "both";
  position: WorldPoint;
  /** Section or structure this leads to. */
  connectsTo?: string;
  notes?: string;
}

export interface RoadDef {
  id: string;
  label: string;
  kind: "road" | "path" | "track";
  points: readonly WorldPoint[];
  width: number;
}

export interface WaterBodyDef {
  id: string;
  label: string;
  kind: "reservoir" | "lake" | "river" | "sea" | "stream";
  surfaceY: number;
  bounds: WorldBounds;
  boundary?: readonly WorldPoint[];
  swimDepth?: number;
  notes?: string;
}

export interface VegetationDef {
  id: string;
  label: string;
  kind: "conifer" | "elm" | "bush" | "grass" | "mixed";
  instanced: boolean;
  /** Existing LOD asset urls, in descending detail. */
  lod?: { high: string; mid: string; far: string };
  /** Existing switch distances in metres. */
  lodDistances?: readonly [mid: number, far: number];
  /** Streaming section family that gates instances. */
  sections?: readonly string[];
  notes?: string;
}

export interface LightingDef {
  /** Effective post preset owned by SharedPostProcessing. */
  postPreset: string;
  fog: { kind: "linear" | "exp2" | "none"; color: string; near?: number; far?: number; density?: number };
  sky: { kind: "hdri" | "shader" | "gradient" | "color"; reference: string };
  timeOfDay?: string;
  notes?: string;
}

export interface StreamingSectionRef {
  id: string;
  kind: "shared" | "terrain" | "vegetation" | "structure";
  critical: boolean;
  bounds?: WorldBounds;
  /** Other section ids that must be resident first. */
  dependsOn: readonly string[];
}

export interface SurveyLandmarkDef {
  id: string;
  label: string;
  kind: "arrival" | "viewpoint" | "structure" | "investigation" | "exit" | "other";
  position: WorldPoint;
  classification?: string;
}

export interface SurveyFloorDef {
  id: string;
  label: string;
  elevation: number;
  /** Structure ids on this level. */
  structureIds: readonly string[];
}

export interface SurveyRestrictedDef {
  id: string;
  label: string;
  reason: string;
  /** Structure or landmark ids. */
  targets: readonly string[];
}

/** Common map and survey contract. The Archive UI is not changed by this type. */
export interface WorldSurveyDef {
  origin: WorldPoint;
  /** Metres per map unit. */
  scale: number;
  buildings: readonly string[];
  roads: readonly string[];
  entrances: readonly string[];
  floors: readonly SurveyFloorDef[];
  underground: readonly string[];
  landmarks: readonly SurveyLandmarkDef[];
  restricted: readonly SurveyRestrictedDef[];
}

export interface WorldDefinition {
  identity: WorldIdentity;
  bounds: WorldBounds;
  terrain: TerrainDef;
  structures: readonly StructureDef[];
  interiors: readonly InteriorSpaceDef[];
  underground: readonly UndergroundSpaceDef[];
  entrances: readonly EntranceExitDef[];
  roads: readonly RoadDef[];
  water: readonly WaterBodyDef[];
  vegetation: readonly VegetationDef[];
  lighting: LightingDef;
  traversal: {
    adapterId: string;
    collision: CollisionProviderDef;
    surfaceRegions: readonly string[];
  };
  streaming: readonly StreamingSectionRef[];
  /** Asset ids from the world manifest. */
  assets: readonly string[];
  survey: WorldSurveyDef;
  notes: string;
}

/* ------------------------------------------------------------- validation -- */

export interface WorldDefinitionIssue {
  severity: "error" | "warning";
  code: string;
  path: string;
  message: string;
}

function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function halfExtent(value: number): number {
  return Math.abs(value) / 2;
}

export function validateWorldDefinition(definition: WorldDefinition): WorldDefinitionIssue[] {
  const issues: WorldDefinitionIssue[] = [];
  const error = (code: string, path: string, message: string) =>
    issues.push({ severity: "error", code, path, message });
  const warn = (code: string, path: string, message: string) =>
    issues.push({ severity: "warning", code, path, message });

  const { identity, bounds } = definition;
  if (!identity.id) error("world.id.missing", "identity.id", "World id is empty.");
  if (!identity.title) error("world.title.missing", "identity.title", "World title is empty.");
  if (!identity.caseRoute) error("world.route.missing", "identity.caseRoute", "World has no case route.");
  if (definition.assets.length === 0 && definition.assets.length !== identity.tags.length) {
    // Empty asset lists are valid for fully procedural worlds; no warning.
  }

  if (!(finite(bounds.minX) && finite(bounds.maxX) && finite(bounds.minZ) && finite(bounds.maxZ))) {
    error("world.bounds.invalid", "bounds", "World bounds must be finite numbers.");
  } else if (bounds.minX >= bounds.maxX || bounds.minZ >= bounds.maxZ) {
    error("world.bounds.inverted", "bounds", "World bounds must have positive width and depth.");
  }
  if (bounds.minY !== undefined && bounds.maxY !== undefined && bounds.minY > bounds.maxY) {
    error("world.bounds.vertical", "bounds", "minY must not exceed maxY.");
  }

  if (definition.terrain.kind === "none" && definition.traversal.collision.source !== "none") {
    error("terrain.collision", "terrain", "A world without terrain needs an explicit non-terrain collider.");
  }
  if (!definition.traversal.adapterId) {
    error("traversal.adapter.missing", "traversal.adapterId", "No traversal adapter is declared.");
  }
  if (definition.traversal.collision.providers.length === 0) {
    error("collision.providers.missing", "traversal.collision.providers", "Collision provider list is empty.");
  }

  const ids = new Map<string, string>();
  const claim = (id: string, path: string) => {
    if (!id) {
      error("id.missing", path, "Identifier is empty.");
      return;
    }
    const previous = ids.get(id);
    if (previous) error("id.duplicate", path, `Identifier "${id}" is already used at ${previous}.`);
    else ids.set(id, path);
  };

  const sectionIds = new Set(definition.streaming.map((section) => section.id));
  for (const [index, section] of definition.streaming.entries()) {
    const path = `streaming[${index}]`;
    claim(section.id, path);
    if (section.bounds) {
      if (!(finite(section.bounds.minX) && finite(section.bounds.maxX))) {
        error("section.bounds.invalid", `${path}.bounds`, "Section bounds must be finite.");
      }
    }
    for (const dependency of section.dependsOn) {
      if (!sectionIds.has(dependency)) {
        error(
          "section.dependency.missing",
          `${path}.dependsOn`,
          `Section "${section.id}" depends on unknown section "${dependency}".`,
        );
      }
      if (dependency === section.id) {
        error("section.dependency.self", `${path}.dependsOn`, `Section "${section.id}" depends on itself.`);
      }
    }
  }

  for (const [index, structure] of definition.structures.entries()) {
    const path = `structures[${index}]`;
    claim(structure.id, path);
    if (!(finite(structure.position[0]) && finite(structure.position[1]))) {
      error("structure.position.invalid", `${path}.position`, "Structure position must be finite.");
    }
    if (!(finite(structure.size[0]) && finite(structure.size[1]) && finite(structure.size[2]))) {
      error("structure.size.invalid", `${path}.size`, "Structure size must be finite.");
    } else if (structure.kind !== "pad" && structure.size[0] <= 0) {
      error("structure.size.zero", `${path}.size`, "Structure width must be positive.");
    } else if (structure.kind !== "pad" && structure.size[1] <= 0) {
      error("structure.height.zero", `${path}.size`, "Structure height must be positive.");
    }
    if (structure.rotationY !== undefined && !finite(structure.rotationY)) {
      error("structure.rotation.invalid", `${path}.rotationY`, "Rotation must be finite.");
    }
    for (const interiorId of structure.interiorIds ?? []) {
      if (!definition.interiors.some((interior) => interior.id === interiorId)) {
        error("structure.interior.missing", `${path}.interiorIds`, `Unknown interior "${interiorId}".`);
      }
    }
  }

  for (const [index, interior] of definition.interiors.entries()) {
    const path = `interiors[${index}]`;
    claim(interior.id, path);
    if (!finite(interior.elevation)) error("interior.elevation.invalid", path, "Elevation must be finite.");
    if (interior.structureId && !definition.structures.some((structure) => structure.id === interior.structureId)) {
      error("interior.structure.missing", `${path}.structureId`, `Unknown structure "${interior.structureId}".`);
    }
  }
  for (const [index, space] of definition.underground.entries()) {
    claim(space.id, `underground[${index}]`);
  }
  for (const [index, entrance] of definition.entrances.entries()) {
    const path = `entrances[${index}]`;
    claim(entrance.id, path);
    if (!(finite(entrance.position[0]) && finite(entrance.position[1]))) {
      error("entrance.position.invalid", `${path}.position`, "Entrance position must be finite.");
    }
  }
  for (const [index, road] of definition.roads.entries()) {
    const path = `roads[${index}]`;
    claim(road.id, path);
    if (road.points.length < 2) error("road.points.short", `${path}.points`, "Road needs at least two points.");
    if (!(finite(road.width) && road.width > 0)) error("road.width.invalid", `${path}.width`, "Road width must be positive.");
    for (const [pointIndex, point] of road.points.entries()) {
      if (!(finite(point[0]) && finite(point[1]))) {
        error("road.point.invalid", `${path}.points[${pointIndex}]`, "Road point must be finite.");
      }
    }
  }
  for (const [index, water] of definition.water.entries()) {
    const path = `water[${index}]`;
    claim(water.id, path);
    if (!finite(water.surfaceY)) error("water.level.invalid", `${path}.surfaceY`, "Water level must be finite.");
    if (water.bounds.minX >= water.bounds.maxX || water.bounds.minZ >= water.bounds.maxZ) {
      error("water.bounds.inverted", `${path}.bounds`, "Water bounds must be positive.");
    }
    if (water.swimDepth !== undefined && !(finite(water.swimDepth) && water.swimDepth > 0)) {
      error("water.depth.invalid", `${path}.swimDepth`, "Swim depth must be positive.");
    }
  }
  for (const [index, vegetation] of definition.vegetation.entries()) {
    const path = `vegetation[${index}]`;
    claim(vegetation.id, path);
    if (vegetation.instanced && !vegetation.lod) {
      warn("vegetation.lod.missing", `${path}.lod`, "Instanced vegetation has no LOD ladder.");
    }
    if (vegetation.lod) {
      for (const tier of ["high", "mid", "far"] as const) {
        if (!vegetation.lod[tier]) error("vegetation.lod.tier", `${path}.lod.${tier}`, `Missing ${tier} LOD asset.`);
      }
    }
    if (vegetation.lodDistances) {
      const [mid, far] = vegetation.lodDistances;
      if (!(finite(mid) && finite(far) && mid > 0 && far > mid)) {
        error("vegetation.lod.distance", `${path}.lodDistances`, "LOD distances must be positive and increasing.");
      }
    }
  }

  const survey = definition.survey;
  for (const structureId of survey.buildings) {
    if (!definition.structures.some((structure) => structure.id === structureId)) {
      error("survey.building.missing", "survey.buildings", `Survey lists unknown structure "${structureId}".`);
    }
  }
  for (const roadId of survey.roads) {
    if (!definition.roads.some((road) => road.id === roadId)) {
      error("survey.road.missing", "survey.roads", `Survey lists unknown road "${roadId}".`);
    }
  }
  for (const entranceId of survey.entrances) {
    if (!definition.entrances.some((entrance) => entrance.id === entranceId)) {
      error("survey.entrance.missing", "survey.entrances", `Survey lists unknown entrance "${entranceId}".`);
    }
  }
  for (const floor of survey.floors) {
    if (!finite(floor.elevation)) error("survey.floor.elevation", "survey.floors", "Floor elevation must be finite.");
    for (const structureId of floor.structureIds) {
      if (!definition.structures.some((structure) => structure.id === structureId)) {
        error("survey.floor.structure", "survey.floors", `Floor lists unknown structure "${structureId}".`);
      }
    }
  }
  if (!survey.origin.every(finite)) error("survey.origin.invalid", "survey.origin", "Survey origin must be finite.");
  if (!(finite(survey.scale) && survey.scale > 0)) error("survey.scale.invalid", "survey.scale", "Survey scale must be positive.");

  return issues;
}

export function isWorldDefinitionValid(issues: readonly WorldDefinitionIssue[]): boolean {
  return issues.every((issue) => issue.severity !== "error");
}

export function formatWorldIssues(worldId: string, issues: readonly WorldDefinitionIssue[]): string {
  if (issues.length === 0) return `${worldId}: no issues`;
  return issues
    .map((issue) => `${worldId} ${issue.severity.toUpperCase()} ${issue.code} at ${issue.path}: ${issue.message}`)
    .join("\n");
}

/** Small helper so callers do not hard-code half extents by hand. */
export function structureFromCentre(
  base: Omit<StructureDef, "position"> & { centre: WorldPoint },
): StructureDef {
  const { centre, ...rest } = base;
  return { ...rest, position: [centre[0], centre[1]] };
}

export function structureSize(width: number, height: number, depth: number): readonly [number, number, number] {
  return [Math.abs(width), Math.abs(height), Math.abs(depth)];
}

export function structureHalfExtents(structure: StructureDef): readonly [number, number] {
  return [halfExtent(structure.size[0]), halfExtent(structure.size[2])];
}
