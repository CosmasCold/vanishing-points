/**
 * Borovsko world definition and asset manifest.
 *
 * Adapter, not a rebuild: every value comes from the existing streaming data or
 * from assets the current components already load. The bridge and dam remain
 * authored in `BorovskoEnvironment`; they are not converted to declarative
 * geometry. Sections come from `allBorovskoSections`, the same list the runtime
 * registers.
 */

import {
  BOROVSKO_BOUNDS,
  BOROVSKO_WORLD_ID,
  BOROVSKO_VEGETATION_SECTION_SIZE,
  TERRAIN_TILE_COLS,
  TERRAIN_TILE_ROWS,
  borovskoVegetationGrid,
} from "./borovskoWorldData";
import { sectionId } from "@/lib/framework/WorldRegistry";
import { FLORA_ASSET_MODELS, FLORA_LOD_DISTANCES, floraAssetId } from "@/lib/assets/floraAssets";
import type { AssetDescriptor } from "@/lib/assets/AssetLifecycle";
import type {
  StreamingSectionRef,
  VegetationDef,
  WorldDefinition,
} from "@/lib/world/WorldDefinition";

/** Same level as `WATER_LEVEL` in BorovskoReservoirWater (metres). */
const BOROVSKO_WATER_SURFACE_Y = -6.5;

const BOROVSKO_TEXTURES = [
  "/objects/case03/textures/forest_leaves_02_diffuse_2k.jpg",
  "/objects/case03/textures/forest_leaves_02_nor_gl_2k.jpg",
  "/objects/case03/textures/forest_leaves_02_rough_2k.jpg",
  "/objects/case03/aerial_grass_rock_diff_2k.jpg",
  "/objects/case03/aerial_grass_rock_rough_2k.jpg",
  "/textures/case03/concrete_floor_damaged_01_diff_2k.jpg",
  "/textures/case03/concrete_floor_damaged_01_nor_gl_2k.jpg",
  "/textures/case03/concrete_floor_damaged_01_arm_2k.jpg",
  "/textures/case03/Concrete012_2K-JPG_Color.jpg",
  "/textures/case03/Concrete012_2K-JPG_NormalGL.jpg",
  "/textures/case03/Concrete012_2K-JPG_Displacement.jpg",
  "/textures/case03/patchy-meadow1_albedo.png",
  "/textures/case03/patchy-meadow1_normal-ogl.png",
] as const;

/** Shared art authored under case-01 but used by Borovsko's structure materials. */
const BOROVSKO_GLOBAL_TEXTURES = [
  "/textures/case01/mixedmoss/mixedmoss-albedo2.png",
  "/textures/case01/mixedmoss/mixedmoss-normal2.png",
  "/textures/case01/mixedmoss/mixedmoss-roughness.png",
] as const;

const BOROVSKO_HDRI = "/hdri/sunflowers_puresky_2k.hdr";

function textureId(url: string): string {
  return `case-03:texture:${url.split("/").pop()?.replace(/\W+/g, "-") ?? "unknown"}`;
}

export function borovskoAssetManifest(): AssetDescriptor[] {
  const assets: AssetDescriptor[] = [];
  for (const [key, lods] of Object.entries(FLORA_ASSET_MODELS)) {
    for (const tier of ["high", "mid", "far"] as const) {
      assets.push({
        id: floraAssetId(key as keyof typeof FLORA_ASSET_MODELS, tier),
        kind: "gltf",
        url: lods[tier],
        scope: "world",
        worldId: BOROVSKO_WORLD_ID,
        required: tier === "high",
        derivedFrom: `case-03:flora:${key}`,
        lod: tier,
        tags: ["vegetation", "instanced"],
      });
    }
  }
  for (const url of BOROVSKO_TEXTURES) {
    assets.push({
      id: textureId(url),
      kind: "texture",
      url,
      scope: "world",
      worldId: BOROVSKO_WORLD_ID,
      required: true,
      tags: ["terrain", "structure"],
    });
  }
  for (const url of BOROVSKO_GLOBAL_TEXTURES) {
    assets.push({
      id: `global:texture:${url.split("/").pop()?.replace(/\W+/g, "-") ?? "mixedmoss"}`,
      kind: "texture",
      url,
      scope: "global",
      worldId: "global",
      required: true,
      tags: ["shared", "structure"],
    });
  }
  assets.push({
    id: "case-03:hdri:sunflowers",
    kind: "hdri",
    url: BOROVSKO_HDRI,
    scope: "world",
    worldId: BOROVSKO_WORLD_ID,
    required: true,
    tags: ["sky", "environment"],
  });
  return assets;
}

function sectionKind(id: string): StreamingSectionRef["kind"] {
  if (id.endsWith(":core")) return "shared";
  if (id.includes(":veg-sect-")) return "vegetation";
  return "terrain";
}

export function borovskiSectionRefs(): StreamingSectionRef[] {
  const refs: StreamingSectionRef[] = [
    {
      id: sectionId(BOROVSKO_WORLD_ID, "core"),
      kind: "shared",
      critical: true,
      bounds: {
        minX: BOROVSKO_BOUNDS.xMin,
        maxX: BOROVSKO_BOUNDS.xMax,
        minZ: BOROVSKO_BOUNDS.zMin,
        maxZ: BOROVSKO_BOUNDS.zMax,
      },
      dependsOn: [],
    },
  ];
  for (let row = 0; row < TERRAIN_TILE_ROWS; row += 1) {
    for (let col = 0; col < TERRAIN_TILE_COLS; col += 1) {
      const name = `terrain-c${col}r${row}`;
      refs.push({
        id: sectionId(BOROVSKO_WORLD_ID, name),
        kind: "terrain",
        critical: name === "terrain-c1r3",
        // Exact tile bounds come from the grid in BorovskoValleyTerrain. The
        // streaming manager owns them at runtime; this is a declaration only.
        dependsOn: [],
      });
    }
  }
  const vegetation = borovskoVegetationGrid();
  for (let row = 0; row < vegetation.rows; row += 1) {
    for (let col = 0; col < vegetation.cols; col += 1) {
      const name = `veg-sect-c${col}r${row}`;
      const minX = BOROVSKO_BOUNDS.xMin + col * BOROVSKO_VEGETATION_SECTION_SIZE;
      const minZ = BOROVSKO_BOUNDS.zMin + row * BOROVSKO_VEGETATION_SECTION_SIZE;
      refs.push({
        id: sectionId(BOROVSKO_WORLD_ID, name),
        kind: "vegetation",
        critical: name === "veg-sect-c1r3",
        bounds: {
          minX,
          maxX: Math.min(BOROVSKO_BOUNDS.xMax, minX + BOROVSKO_VEGETATION_SECTION_SIZE),
          minZ,
          maxZ: Math.min(BOROVSKO_BOUNDS.zMax, minZ + BOROVSKO_VEGETATION_SECTION_SIZE),
        },
        dependsOn: [],
      });
    }
  }
  return refs;
}

export function borovskoVegetationDefinitions(): VegetationDef[] {
  return (Object.keys(FLORA_ASSET_MODELS) as Array<keyof typeof FLORA_ASSET_MODELS>).map((key) => ({
    id: `case-03:vegetation:${key}`,
    label: key,
    kind: key === "furGrass" ? "grass" : key === "bush" ? "bush" : key === "elm" ? "elm" : "conifer",
    instanced: true,
    lod: FLORA_ASSET_MODELS[key],
    lodDistances: FLORA_LOD_DISTANCES,
    sections: ["case-03:vegetation"],
  }));
}

export function createBorovskoWorld(): {
  definition: WorldDefinition;
  assets: AssetDescriptor[];
} {
  return { definition: borovskoWorldDefinition(), assets: borovskoAssetManifest() };
}

export function borovskoWorldDefinition(): WorldDefinition {
  const assets = borovskoAssetManifest();
  return {
    identity: {
      id: BOROVSKO_WORLD_ID,
      title: "Borovsko Bridge",
      subtitle: "Submerged crossing of the Švihov reservoir",
      region: "Vysočina, Czechia",
      caseRoute: "borovsko",
      tags: ["bridge", "reservoir", "forest", "underwater"],
    },
    bounds: {
      minX: BOROVSKO_BOUNDS.xMin,
      maxX: BOROVSKO_BOUNDS.xMax,
      minZ: BOROVSKO_BOUNDS.zMin,
      maxZ: BOROVSKO_BOUNDS.zMax,
    },
    terrain: {
      kind: "procedural",
      generator: "borovsko-valley",
      notes: "Existing valley terrain tiles; no replacement generator.",
      collision: {
        id: "borovsko-terrain",
        source: "terrain",
        providers: ["BorovskoValleyTerrain", "BorovskoEnvironment"],
      },
    },
    structures: [],
    interiors: [],
    underground: [],
    entrances: [
      {
        id: "case-03:entrance:bridge-approach",
        label: "Bridge approach (spawn)",
        kind: "both",
        position: [0, 55],
        notes: "Documented spawn pose in BorovskoCamera; the bridge deck continues across the reservoir.",
      },
    ],
    roads: [],
    water: [
      {
        id: "case-03:water:reservoir",
        label: "Švihov reservoir",
        kind: "reservoir",
        surfaceY: BOROVSKO_WATER_SURFACE_Y,
        bounds: {
          minX: BOROVSKO_BOUNDS.xMin,
          maxX: BOROVSKO_BOUNDS.xMax,
          minZ: BOROVSKO_BOUNDS.zMin,
          maxZ: BOROVSKO_BOUNDS.zMax,
        },
        notes: "Reflection, refraction and underwater lens are owned by BorovskoReservoirWater.",
      },
    ],
    vegetation: borovskoVegetationDefinitions(),
    lighting: {
      postPreset: "borovsko",
      fog: { kind: "linear", color: "#263647", density: 0.0036 },
      sky: { kind: "hdri", reference: BOROVSKO_HDRI },
      timeOfDay: "overcast afternoon",
      notes: "Effective values come from the case profile and SharedPostProcessing.",
    },
    traversal: {
      adapterId: "case-03",
      collision: {
        id: "borovsko-terrain",
        source: "terrain",
        providers: ["BorovskoValleyTerrain", "PhysicalTraversal"],
      },
      surfaceRegions: [],
    },
    streaming: borovskiSectionRefs(),
    assets: assets.map((asset) => asset.id),
    survey: {
      origin: [0, 0],
      scale: 1,
      buildings: [],
      roads: [],
      entrances: ["case-03:entrance:bridge-approach"],
      floors: [],
      underground: [],
      landmarks: [
        {
          id: "case-03:landmark:reservoir",
          label: "Submerged reservoir crossing",
          kind: "viewpoint",
          position: [0, -110],
          classification: "Reservoir crossing",
        },
      ],
      restricted: [],
    },
    notes:
      "Bridge deck, piers and dam remain authored meshes in BorovskoEnvironment. No surveyed footprints were invented for this phase.",
  };
}
