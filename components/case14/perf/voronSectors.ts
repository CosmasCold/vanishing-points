export interface VoronSectorSpec {
  id: string;
  label: string;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number; minY?: number; maxY?: number };
  entryPoints: readonly string[];
  exitPoints: readonly string[];
  resourceDependencies: readonly string[];
  /** Profiling-guided target budgets for RTX 4050 Laptop (4 GB VRAM, 1080p @ 60 FPS) */
  targetBudget: {
    maxDrawCalls: number;
    maxTriangles: number;
    maxEstimatedGpuMB: number;
  };
  streamingNotes: string;
}

export const VORON_SECTORS: readonly VoronSectorSpec[] = [
  {
    id: "checkpoint-approach",
    label: "Checkpoint & Approach Road",
    bounds: { minX: -36, maxX: 36, minZ: 204, maxZ: 262 },
    entryPoints: ["Spawn (0, 0, 238)", "Main Vehicle Gate / Wicket (z = 224)"],
    exitPoints: ["Main Avenue North (z = 204)", "Return Lamp (14, 0, 208)"],
    resourceDependencies: [
      "VoronPerimeter (G-0 guardhouse, gates, signage)",
      "VoronTerrain (asphalt-02, forest-floor-bl)",
      "VoronLighting (gantry & perimeter pools)",
      "VoronInvestigationAnchors (checkpoint duty register, return lamp)",
    ],
    targetBudget: { maxDrawCalls: 250, maxTriangles: 1_500_000, maxEstimatedGpuMB: 180 },
    streamingNotes: "Always resident at spawn; primary entry frame.",
  },
  {
    id: "outer-forest",
    label: "Outer Polissia Woodland",
    bounds: { minX: -430, maxX: 430, minZ: -390, maxZ: 490 },
    entryPoints: ["Perimeter boundary", "Approach road margins (z > 224)"],
    exitPoints: ["Checkpoint Approach", "Compound Perimeter"],
    resourceDependencies: [
      "VoronVegetation (bush, furGrass LODs)",
      "VoronTerrain (Voron forest floor mesh + stochastic shader)",
    ],
    targetBudget: { maxDrawCalls: 300, maxTriangles: 3_000_000, maxEstimatedGpuMB: 220 },
    streamingNotes: "Already spatially chunked (90m/150m/240m); candidate for distance culling & far-LOD impostors in Phase 2.",
  },
  {
    id: "residential-compound",
    label: "Residential & Garrison Compound (H-1..H-6, B-1..B-2)",
    bounds: { minX: -196, maxX: 196, minZ: 20, maxZ: 204 },
    entryPoints: ["Main Avenue (x = 0)", "Courtyard Lane (z = 88)"],
    exitPoints: ["Technical Compound North (z = 20)", "Checkpoint South (z = 204)"],
    resourceDependencies: [
      "VoronBuildings (H-1..H-6, B-1, B-2)",
      "VoronUtilities (overhead poles, lamps)",
      "VoronInvestigationAnchors (duty roster, barracks anchors)",
    ],
    targetBudget: { maxDrawCalls: 300, maxTriangles: 1_200_000, maxEstimatedGpuMB: 140 },
    streamingNotes: "High building interior detail; candidate for interior room culling when doors/windows are outside view.",
  },
  {
    id: "technical-buildings",
    label: "Technical District (R-1, S-1, P-1, P-2)",
    bounds: { minX: -196, maxX: 18, minZ: -120, maxZ: 20 },
    entryPoints: ["Technical Avenue (z = -30)", "Service Road (x = -60)"],
    exitPoints: ["Command Complex East (x = 18)", "Service Gate North (z = -120)", "R-1 Stair to B1"],
    resourceDependencies: [
      "VoronBuildings + VoronReceiverHall + VoronSignalHall (R-1, S-1, P-1, P-2)",
      "VoronUtilities (transformer yard, cable trays)",
    ],
    targetBudget: { maxDrawCalls: 350, maxTriangles: 1_500_000, maxEstimatedGpuMB: 160 },
    streamingNotes: "Contains dense interior equipment racks; strong candidate for portal/occlusion culling.",
  },
  {
    id: "command-facilities",
    label: "Command & Processing Complex (K-1)",
    bounds: { minX: 18, maxX: 196, minZ: -120, maxZ: 20 },
    entryPoints: ["Technical Avenue (z = -30)", "K-1 West Passage (x = 18)"],
    exitPoints: ["Technical District West (x = 18)", "K-1 Stair to B2"],
    resourceDependencies: [
      "VoronBuildings (K-1 command complex)",
      "VoronInvestigationAnchors (K-1 ops & cipher logs)",
    ],
    targetBudget: { maxDrawCalls: 250, maxTriangles: 1_000_000, maxEstimatedGpuMB: 130 },
    streamingNotes: "Shares surface/interior materials with Technical District.",
  },
  {
    id: "radar-array-a",
    label: "Radar Array A (ANT-1 Low-Band Curtain & Gallery)",
    bounds: { minX: -196, maxX: 112, minZ: -196, maxZ: -120 },
    entryPoints: ["Open Service Gate (x = -60, z = -120)", "West Gallery Stair (-151..-131)"],
    exitPoints: ["Technical District South (z = -120)", "Radar Array B East (x = 112)"],
    resourceDependencies: [
      "VoronEngineeredArray (array-low masts, trusses, dipoles, gallery)",
      "voronMaterials (metalPlate, rustyMetal, steel, galvanized, copper)",
    ],
    targetBudget: { maxDrawCalls: 250, maxTriangles: 1_200_000, maxEstimatedGpuMB: 160 },
    streamingNotes: "Always visible silhouette from compound; near-detail bolts/insulators/gallery can LOD by distance.",
  },
  {
    id: "radar-array-b",
    label: "Radar Array B (ANT-2 High-Band Curtain & C-1)",
    bounds: { minX: 112, maxX: 285, minZ: -196, maxZ: -120 },
    entryPoints: ["Array Reservation East (x = 112)"],
    exitPoints: ["Radar Array A West (x = 112)"],
    resourceDependencies: [
      "VoronEngineeredArray (array-high masts, trusses, dipoles)",
      "VoronBuildings (feeder-c1)",
    ],
    targetBudget: { maxDrawCalls: 180, maxTriangles: 800_000, maxEstimatedGpuMB: 120 },
    streamingNotes: "Secondary curtain; shares all PBR metal materials & geometries with Array A.",
  },
  {
    id: "underground-facilities",
    label: "Underground Complex (B1 Cable Gallery, B2 Corridor, B3 Archive)",
    bounds: { minX: -56, maxX: 112, minZ: -124, maxZ: -44, minY: -16, maxY: -0.5 },
    entryPoints: ["R-1 Protected Stair (-46, -80)", "K-1 Protected Stair (102, -64)"],
    exitPoints: ["R-1 Surface Vestibule", "K-1 Surface Command Post"],
    resourceDependencies: [
      "VoronUnderground (B1, B2, B3 slabs, walls, racks, tape vaults)",
      "VoronLighting (underground pointLights)",
    ],
    targetBudget: { maxDrawCalls: 220, maxTriangles: 900_000, maxEstimatedGpuMB: 110 },
    streamingNotes: "Fully enclosed underground; ideal Phase 2 occlusion/sector-gate candidate when player is above ground.",
  },
] as const;

export function classifyVoronSector(x: number, z: number, y = 0): string {
  if (y < -0.5) return "underground-facilities";
  if (z >= 204 && Math.abs(x) <= 36) return "checkpoint-approach";
  if (z <= -120) return x <= 112 ? "radar-array-a" : "radar-array-b";
  if (z > -120 && z <= 20 && x >= -196 && x <= 196) {
    return x <= 18 ? "technical-buildings" : "command-facilities";
  }
  if (z > 20 && z < 204 && x >= -196 && x <= 196) return "residential-compound";
  return "outer-forest";
}
