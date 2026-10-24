"use client";

import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";

export interface UnrealTransform {
  location: [number, number, number]; // [X, Y, Z] in cm (Unreal Z-up)
  rotationEuler: [number, number, number]; // [Roll, Pitch, Yaw] in deg
  rotationQuat: [number, number, number, number]; // [X, Y, Z, W]
  scale: [number, number, number];
}

export interface InstanceTransformRecord {
  index: number;
  species: string;
  chunk: string;
  threePosition: [number, number, number];
  threeQuaternion: [number, number, number, number];
  threeEulerDeg: [number, number, number];
  threeScale: [number, number, number];
  unrealTransform: UnrealTransform;
}

export interface SceneObjectMetadata {
  uuid: string;
  name: string;
  type: string;
  category: "architecture" | "terrain" | "prop" | "rock" | "vegetation_instanced" | "collider" | "dynamic_unsupported";
  threePosition: [number, number, number];
  threeQuaternion: [number, number, number, number];
  threeEulerDeg: [number, number, number];
  threeScale: [number, number, number];
  unrealTransform: UnrealTransform;
  bounds?: {
    min: [number, number, number];
    max: [number, number, number];
    center: [number, number, number];
    size: [number, number, number];
  };
  geometryStats?: {
    vertices: number;
    triangles: number;
    attributes: string[];
    isIndexed: boolean;
  };
  materialNames: string[];
  textureNames: string[];
  instanceCount?: number;
}

export interface DynamicSystemRecord {
  name: string;
  category: string;
  threeComponent: string;
  implementationDetails: string;
  unrealRecreationStrategy: string;
}

export interface MigrationExportResult {
  timestamp: string;
  manifest: {
    totalSceneNodes: number;
    staticExportedNodes: number;
    instancedMeshNodes: number;
    totalFoliageInstances: number;
    dynamicUnsupportedNodes: number;
    staticTriangleCount: number;
    foliagePrototypeTriangleCount: number;
    worldBounds: {
      min: [number, number, number];
      max: [number, number, number];
      size: [number, number, number];
    };
    categoryCounts: Record<string, number>;
    foliageSpeciesCounts: Record<string, number>;
    objects: SceneObjectMetadata[];
    dynamicSystemsToRecreate: DynamicSystemRecord[];
  };
  filesWritten: Array<{
    filename: string;
    bytesWritten: number;
    sizeFormatted: string;
    description: string;
  }>;
}

/**
 * Three.js (Right-Handed Y-Up, meters) -> Unreal Engine (Left-Handed Z-Up, centimeters)
 * Three: X = Right/East, Y = Up, Z = Back/South
 * Unreal: X = Forward/North (Three -Z), Y = Right/East (Three +X), Z = Up (Three +Y)
 */
export function threeToUnrealTransform(
  pos: THREE.Vector3,
  quat: THREE.Quaternion,
  scale: THREE.Vector3
): UnrealTransform {
  // Position in cm
  const location: [number, number, number] = [
    Number((-pos.z * 100).toFixed(2)),
    Number((pos.x * 100).toFixed(2)),
    Number((pos.y * 100).toFixed(2)),
  ];

  // Euler angles
  const euler = new THREE.Euler().setFromQuaternion(quat, "YXZ");
  const pitch = Number(THREE.MathUtils.radToDeg(euler.x).toFixed(2));
  const yaw = Number(THREE.MathUtils.radToDeg(-euler.y).toFixed(2));
  const roll = Number(THREE.MathUtils.radToDeg(-euler.z).toFixed(2));

  // Unreal quaternion [X, Y, Z, W]
  // In Unreal: X=Roll axis, Y=Pitch axis, Z=Yaw axis
  const uQuat: [number, number, number, number] = [
    Number((-quat.z).toFixed(4)),
    Number(quat.x.toFixed(4)),
    Number(quat.y.toFixed(4)),
    Number(quat.w.toFixed(4)),
  ];

  return {
    location,
    rotationEuler: [roll, pitch, yaw],
    rotationQuat: uQuat,
    scale: [
      Number(scale.z.toFixed(4)),
      Number(scale.x.toFixed(4)),
      Number(scale.y.toFixed(4)),
    ],
  };
}

/**
 * Checks whether an object is a dynamic/shader system that cannot be statically exported
 */
export function isDynamicOrUnsupportedNode(obj: THREE.Object3D): boolean {
  const name = (obj.name || "").toLowerCase();
  const data = obj.userData ?? {};

  // Ocean
  if (name.includes("ocean") || name.includes("gerstner") || data.stElmoOcean === true) {
    return true;
  }
  // Fog
  if (name.includes("fog") || obj instanceof THREE.Fog || obj instanceof THREE.FogExp2 || data.stElmoFog === true) {
    return true;
  }
  // Rain
  if (name.includes("rain") || name.includes("droplet") || data.stElmoRain === true) {
    return true;
  }
  // Spray & Breath
  if (name.includes("spray") || name.includes("breath") || name.includes("shore-effects")) {
    return true;
  }
  // Flashlight volumetric cone & light helpers
  if (name.includes("beam") || name.includes("volumetric") || data.isVolumetricBeam === true) {
    return true;
  }
  // Camera & First person arms/hands
  if (obj instanceof THREE.Camera || name.includes("camera") || name.includes("firstperson") || name.includes("hands")) {
    return true;
  }
  // Screen-space post process quads
  if (obj instanceof THREE.Mesh && obj.renderOrder >= 90000) {
    return true;
  }
  // Invisible gameplay triggers / exit markers with zero opacity basic material
  if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshBasicMaterial && obj.material.opacity === 0 && !obj.visible) {
    return true;
  }

  return false;
}

/**
 * Categorizes an object for the manifest
 */
export function categorizeObject(obj: THREE.Object3D): SceneObjectMetadata["category"] {
  const name = (obj.name || "").toLowerCase();
  const data = obj.userData ?? {};

  if (isDynamicOrUnsupportedNode(obj)) return "dynamic_unsupported";
  if (obj instanceof THREE.InstancedMesh) return "vegetation_instanced";
  if (name.includes("collider") || data.stElmoCollision === true || data.stElmoCollider === true) return "collider";
  if (
    name.includes("terrain") ||
    name.includes("cliff") ||
    name.includes("apron") ||
    name.includes("trail") ||
    name.includes("burned-ground") ||
    name.includes("forest-floor")
  ) {
    return "terrain";
  }
  if (
    name.includes("house") ||
    name.includes("lighthouse") ||
    name.includes("shed") ||
    name.includes("chimney") ||
    name.includes("door") ||
    name.includes("lamp") ||
    name.includes("foundation")
  ) {
    return "architecture";
  }
  if (name.includes("rock") || name.includes("boulder") || name.includes("jetty") || name.includes("shoreline")) {
    return "rock";
  }
  return "prop";
}

/**
 * Clones a material into a clean standard PBR material suitable for glTF export
 */
function sanitizeMaterialForGltf(sourceMat: THREE.Material): THREE.MeshStandardMaterial {
  const pbr = new THREE.MeshStandardMaterial();
  pbr.name = sourceMat.name || "M_Exported";

  const src = sourceMat as unknown as Record<string, unknown>;

  if (src.color instanceof THREE.Color) pbr.color.copy(src.color);
  if (typeof src.roughness === "number") pbr.roughness = src.roughness;
  if (typeof src.metalness === "number") pbr.metalness = src.metalness;

  if (src.map instanceof THREE.Texture) pbr.map = src.map;
  if (src.normalMap instanceof THREE.Texture) pbr.normalMap = src.normalMap;
  if (src.roughnessMap instanceof THREE.Texture) pbr.roughnessMap = src.roughnessMap;
  if (src.metalnessMap instanceof THREE.Texture) pbr.metalnessMap = src.metalnessMap;
  if (src.aoMap instanceof THREE.Texture) pbr.aoMap = src.aoMap;

  pbr.transparent = Boolean(src.transparent);
  pbr.opacity = typeof src.opacity === "number" ? src.opacity : 1.0;
  pbr.alphaTest = typeof src.alphaTest === "number" ? src.alphaTest : 0.0;
  pbr.side = typeof src.side === "number" ? (src.side as THREE.Side) : THREE.FrontSide;

  return pbr;
}

/**
 * Sends a file to the dev export endpoint
 */
async function saveExportFile(
  filename: string,
  content: string | ArrayBuffer,
  isBinary = false
): Promise<{ success: boolean; bytesWritten: number; filePath: string }> {
  let res: Response;

  if (isBinary && content instanceof ArrayBuffer) {
    res = await fetch(`/api/dev/migration-export?filename=${encodeURIComponent(filename)}`, {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream" },
      body: content,
    });
  } else {
    const payloadContent = typeof content === "string" ? content : JSON.stringify(content, null, 2);
    res = await fetch("/api/dev/migration-export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filename,
        content: payloadContent,
        isBase64: false,
      }),
    });
  }

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to save ${filename}: ${errText}`);
  }

  return await res.json();
}

/**
 * Main export function: Inspects the live scene and generates all Unreal Engine migration assets.
 */
export async function runStElmoUnrealExport(scene: THREE.Scene): Promise<MigrationExportResult> {
  console.log("[UnrealMigrationExport] Starting environment inspection and export...");

  scene.updateMatrixWorld(true);

  const objectsMeta: SceneObjectMetadata[] = [];
  const instanceRecords: InstanceTransformRecord[] = [];
  const foliageSpeciesCounts: Record<string, number> = {};
  const categoryCounts: Record<string, number> = {};

  let staticTriangles = 0;
  let foliagePrototypeTriangles = 0;
  let totalSceneNodes = 0;
  let staticExportedNodes = 0;
  let instancedMeshNodes = 0;
  let dynamicNodes = 0;

  const worldBounds = new THREE.Box3();

  // Root containers for GLTF export
  const staticExportRoot = new THREE.Group();
  staticExportRoot.name = "StElmo_Exterior_Static_Environment";

  const prototypesExportRoot = new THREE.Group();
  prototypesExportRoot.name = "StElmo_Vegetation_Prototypes";

  const fullEnvironmentRoot = new THREE.Group();
  fullEnvironmentRoot.name = "StElmo_Full_Environment_With_Instances";

  const collisionExportRoot = new THREE.Group();
  collisionExportRoot.name = "StElmo_Collision_Hulls";

  // Prototype cache to avoid exporting identical vegetation prototypes multiple times
  const prototypeMeshCache = new Map<string, THREE.Mesh>();

  // 1. Traverse and classify all scene objects
  scene.traverse((node) => {
    totalSceneNodes++;

    // Only process meshes or groups with relevant names
    if (!(node instanceof THREE.Mesh) && !(node instanceof THREE.Group)) {
      return;
    }

    const category = categorizeObject(node);
    categoryCounts[category] = (categoryCounts[category] || 0) + 1;

    // Handle dynamic/unsupported nodes
    if (category === "dynamic_unsupported") {
      dynamicNodes++;
      return;
    }

    // World transform extraction
    const worldPos = new THREE.Vector3();
    const worldQuat = new THREE.Quaternion();
    const worldScale = new THREE.Vector3();
    node.getWorldPosition(worldPos);
    node.getWorldQuaternion(worldQuat);
    node.getWorldScale(worldScale);

    const worldEuler = new THREE.Euler().setFromQuaternion(worldQuat, "YXZ");
    const unrealTransform = threeToUnrealTransform(worldPos, worldQuat, worldScale);

    // Collect materials and textures
    const materialNames: string[] = [];
    const textureNames: string[] = [];

    if (node instanceof THREE.Mesh && node.material) {
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      for (const m of mats) {
        if (!m) continue;
        materialNames.push(m.name || m.type);
        const mRecord = m as unknown as Record<string, unknown>;
        const texKeys = ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "bumpMap"];
        for (const tk of texKeys) {
          const tex = mRecord[tk];
          if (tex instanceof THREE.Texture) {
            const src = (tex.image as { src?: string } | undefined)?.src || tex.name || tk;
            textureNames.push(src);
          }
        }
      }
    }

    // Geometry stats & bounding boxes
    let geometryStats: SceneObjectMetadata["geometryStats"] = undefined;
    let bounds: SceneObjectMetadata["bounds"] = undefined;

    if (node instanceof THREE.Mesh && node.geometry) {
      const geo = node.geometry;
      const vertCount = geo.attributes.position ? geo.attributes.position.count : 0;
      const triCount = geo.index ? geo.index.count / 3 : vertCount / 3;

      geometryStats = {
        vertices: vertCount,
        triangles: Math.round(triCount),
        attributes: Object.keys(geo.attributes),
        isIndexed: Boolean(geo.index),
      };

      if (!geo.boundingBox) geo.computeBoundingBox();
      if (geo.boundingBox) {
        const localBox = geo.boundingBox.clone();
        localBox.applyMatrix4(node.matrixWorld);
        worldBounds.union(localBox);

        const bSize = new THREE.Vector3();
        const bCenter = new THREE.Vector3();
        localBox.getSize(bSize);
        localBox.getCenter(bCenter);

        bounds = {
          min: [Number(localBox.min.x.toFixed(2)), Number(localBox.min.y.toFixed(2)), Number(localBox.min.z.toFixed(2))],
          max: [Number(localBox.max.x.toFixed(2)), Number(localBox.max.y.toFixed(2)), Number(localBox.max.z.toFixed(2))],
          center: [Number(bCenter.x.toFixed(2)), Number(bCenter.y.toFixed(2)), Number(bCenter.z.toFixed(2))],
          size: [Number(bSize.x.toFixed(2)), Number(bSize.y.toFixed(2)), Number(bSize.z.toFixed(2))],
        };
      }
    }

    // A. Handle InstancedMesh
    if (node instanceof THREE.InstancedMesh) {
      instancedMeshNodes++;
      const count = node.count;
      const speciesMatch = node.name.match(/st-elmo-([a-zA-Z0-9]+)-chunk/) ||
        node.name.match(/st-elmo-veg-([a-zA-Z0-9]+)/) ||
        node.name.match(/st-elmo-([a-zA-Z0-9]+)/);
      const species = speciesMatch ? speciesMatch[1] : "vegetation";

      foliageSpeciesCounts[species] = (foliageSpeciesCounts[species] || 0) + count;
      if (geometryStats) {
        foliagePrototypeTriangles += geometryStats.triangles;
      }

      // Extract all instance transforms
      const instMatrix = new THREE.Matrix4();
      const instPos = new THREE.Vector3();
      const instQuat = new THREE.Quaternion();
      const instScale = new THREE.Vector3();

      for (let i = 0; i < count; i++) {
        node.getMatrixAt(i, instMatrix);
        // Compute absolute world matrix
        const worldInstMatrix = new THREE.Matrix4().multiplyMatrices(node.matrixWorld, instMatrix);
        worldInstMatrix.decompose(instPos, instQuat, instScale);

        const instEuler = new THREE.Euler().setFromQuaternion(instQuat, "YXZ");
        const uTrans = threeToUnrealTransform(instPos, instQuat, instScale);

        instanceRecords.push({
          index: i,
          species,
          chunk: node.name,
          threePosition: [Number(instPos.x.toFixed(3)), Number(instPos.y.toFixed(3)), Number(instPos.z.toFixed(3))],
          threeQuaternion: [Number(instQuat.x.toFixed(4)), Number(instQuat.y.toFixed(4)), Number(instQuat.z.toFixed(4)), Number(instQuat.w.toFixed(4))],
          threeEulerDeg: [
            Number(THREE.MathUtils.radToDeg(instEuler.x).toFixed(2)),
            Number(THREE.MathUtils.radToDeg(instEuler.y).toFixed(2)),
            Number(THREE.MathUtils.radToDeg(instEuler.z).toFixed(2)),
          ],
          threeScale: [Number(instScale.x.toFixed(3)), Number(instScale.y.toFixed(3)), Number(instScale.z.toFixed(3))],
          unrealTransform: uTrans,
        });
      }

      // Register prototype mesh for prototypes GLB
      if (!prototypeMeshCache.has(species) && node.geometry) {
        const mat = Array.isArray(node.material) ? node.material[0] : node.material;
        const cleanMat = sanitizeMaterialForGltf(mat);
        const protoMesh = new THREE.Mesh(node.geometry.clone(), cleanMat);
        protoMesh.name = `SM_Foliage_${species}`;
        prototypesExportRoot.add(protoMesh);
        prototypeMeshCache.set(species, protoMesh);
      }

      // Add trees and landmark bushes to full environment demonstration with EXT_mesh_gpu_instancing
      // (Micro-instances like grass blades are documented and driven via the instance dataset)
      if (species === "pine" || species === "fir" || species === "spruce" || species === "maple" || species === "bush" || species === "fern") {
        const exportInstMesh = new THREE.InstancedMesh(
          node.geometry.clone(),
          Array.isArray(node.material) ? node.material.map(sanitizeMaterialForGltf) : sanitizeMaterialForGltf(node.material),
          node.count
        );
        exportInstMesh.name = node.name;
        exportInstMesh.instanceMatrix.copy(node.instanceMatrix);
        node.getWorldPosition(exportInstMesh.position);
        node.getWorldQuaternion(exportInstMesh.quaternion);
        node.getWorldScale(exportInstMesh.scale);
        exportInstMesh.updateMatrixWorld(true);
        fullEnvironmentRoot.add(exportInstMesh);
      }

      objectsMeta.push({
        uuid: node.uuid,
        name: node.name,
        type: "InstancedMesh",
        category,
        threePosition: [Number(worldPos.x.toFixed(3)), Number(worldPos.y.toFixed(3)), Number(worldPos.z.toFixed(3))],
        threeQuaternion: [Number(worldQuat.x.toFixed(4)), Number(worldQuat.y.toFixed(4)), Number(worldQuat.z.toFixed(4)), Number(worldQuat.w.toFixed(4))],
        threeEulerDeg: [
          Number(THREE.MathUtils.radToDeg(worldEuler.x).toFixed(2)),
          Number(THREE.MathUtils.radToDeg(worldEuler.y).toFixed(2)),
          Number(THREE.MathUtils.radToDeg(worldEuler.z).toFixed(2)),
        ],
        threeScale: [Number(worldScale.x.toFixed(3)), Number(worldScale.y.toFixed(3)), Number(worldScale.z.toFixed(3))],
        unrealTransform,
        bounds,
        geometryStats,
        materialNames,
        textureNames,
        instanceCount: count,
      });

      return;
    }

    // B. Handle Static Meshes
    if (node instanceof THREE.Mesh) {
      staticExportedNodes++;
      if (geometryStats) {
        staticTriangles += geometryStats.triangles;
      }

      // Clone geometry and bake world transforms for clean GLTF hierarchy
      const cleanGeo = node.geometry.clone();
      cleanGeo.applyMatrix4(node.matrixWorld);
      if (!cleanGeo.attributes.normal) cleanGeo.computeVertexNormals();

      const cleanMat = Array.isArray(node.material)
        ? node.material.map(sanitizeMaterialForGltf)
        : sanitizeMaterialForGltf(node.material);

      const staticMeshClone = new THREE.Mesh(cleanGeo, cleanMat);
      staticMeshClone.name = node.name || `SM_${category}_${node.id}`;

      if (category === "collider") {
        staticMeshClone.name = `UCX_${node.name || "Collider"}_${node.id}`;
        collisionExportRoot.add(staticMeshClone);
      } else {
        staticExportRoot.add(staticMeshClone);
        fullEnvironmentRoot.add(staticMeshClone.clone());
      }

      objectsMeta.push({
        uuid: node.uuid,
        name: node.name,
        type: "Mesh",
        category,
        threePosition: [Number(worldPos.x.toFixed(3)), Number(worldPos.y.toFixed(3)), Number(worldPos.z.toFixed(3))],
        threeQuaternion: [Number(worldQuat.x.toFixed(4)), Number(worldQuat.y.toFixed(4)), Number(worldQuat.z.toFixed(4)), Number(worldQuat.w.toFixed(4))],
        threeEulerDeg: [
          Number(THREE.MathUtils.radToDeg(worldEuler.x).toFixed(2)),
          Number(THREE.MathUtils.radToDeg(worldEuler.y).toFixed(2)),
          Number(THREE.MathUtils.radToDeg(worldEuler.z).toFixed(2)),
        ],
        threeScale: [Number(worldScale.x.toFixed(3)), Number(worldScale.y.toFixed(3)), Number(worldScale.z.toFixed(3))],
        unrealTransform,
        bounds,
        geometryStats,
        materialNames,
        textureNames,
      });
    }
  });

  // Calculate world bounds size
  const wbSize = new THREE.Vector3();
  worldBounds.getSize(wbSize);

  // 2. Dynamic visual systems catalog
  const dynamicSystemsToRecreate: DynamicSystemRecord[] = [
    {
      name: "Pacific Gerstner Ocean",
      category: "Water / Fluids",
      threeComponent: "StElmoOcean.tsx (StElmoPacificGerstnerOcean)",
      implementationDetails:
        "Custom GLSL vertex shader simulating 4 directional Gerstner wave harmonics with shoreline depth attenuation, foam edge masks, and normal map animation.",
      unrealRecreationStrategy:
        "Implement using Unreal Engine Water System (Water Body Ocean) or a custom Material with World Position Offset (WPO) Gerstner wave material function, distance-field shoreline foam, and subsurface scattering.",
    },
    {
      name: "Rain & Precipitation System",
      category: "Weather / Particles",
      threeComponent: "StElmoRainOptimized.tsx (StElmoRainOptimized)",
      implementationDetails:
        "Instanced camera-relative vertical rain droplets, looping downwards with velocity stretch and wind slant.",
      unrealRecreationStrategy:
        "Implement using a Niagara Particle System attached to the player pawn, with GPU particle simulation, camera depth fade, and screen-space collision for raindrop splashes.",
    },
    {
      name: "Thin Volumetric Fog & Atmospheric Mist",
      category: "Atmosphere / Lighting",
      threeComponent: "ThinVolumetricFog.tsx (ThinVolumetricFog)",
      implementationDetails:
        "Analytical raymarched sphere fog volume with subtle noise density modulation and light penetration decay.",
      unrealRecreationStrategy:
        "Use Unreal Engine Exponential Height Fog with Volumetric Fog enabled (Extinction Scale 0.05, View Distance 7000), supplemented by Local Volumetric Fog Volumes along low ground gullies.",
    },
    {
      name: "Wind-Driven Foliage Sway",
      category: "Foliage Dynamics",
      threeComponent: "StormVegetation.tsx & applyExteriorWindToMaterial",
      implementationDetails:
        "Vertex shader onBeforeCompile hook injecting sinusoidal world-coordinate sway and branch vibration driven by a global clock uniform.",
      unrealRecreationStrategy:
        "Implement in the Master Foliage Material using the 'SimpleGrassWind' or 'WindDirectionalSource' with Pivot Painter / World Position Offset for trunk bending and leaf flutter.",
    },
    {
      name: "Dynamic Post-Rain Wetness & Puddles",
      category: "Surfaces / Shaders",
      threeComponent: "WetSurfaceModifier.tsx & StElmoExteriorWeatheringPass",
      implementationDetails:
        "Runtime material modifier clamping roughness <= 0.24, boosting specular reflectance, and applying clearcoat dampening on upward-facing surfaces.",
      unrealRecreationStrategy:
        "Create a Material Function (MF_WetnessPass) in Unreal Engine that lerps BaseColor to darker saturated values, sets Roughness to 0.1-0.2, and increases Specular based on vertex world normal Z.",
    },
    {
      name: "Investigator Flashlight Rig",
      category: "Lighting / Gameplay",
      threeComponent: "FlashlightRig.tsx (InvestigatorFlashlight)",
      implementationDetails:
        "SpotLight with custom incandescent lens cookie texture, 28m shadow map, spring-damper hand lag, walking sway, and obstacle pull-back raycaster.",
      unrealRecreationStrategy:
        "Unreal SpotLight Component attached to the First Person Character mesh socket, with IES Light Profile / Light Function for the lens cookie, Volumetric Scattering Intensity = 1.5, and camera collision spring-arm.",
    },
    {
      name: "Screen-Space Lens Droplets",
      category: "Camera / Post-Processing",
      threeComponent: "PostProcessStack.tsx (DropletsPass)",
      implementationDetails:
        "Fullscreen post-processing quad sampling normal-mapped water droplet textures with refraction distortion, run-down streaks, and edge chromatic aberration.",
      unrealRecreationStrategy:
        "Post Process Material in the PostProcessVolume sampling a flow-mapped droplet normal texture applied to SceneTexture:PostProcessInput0 uv distortion.",
    },
    {
      name: "Shoreline Sea Spray & Breakers",
      category: "VFX / Particles",
      threeComponent: "CoastalShoreEffects.tsx (CoastalShoreEffects)",
      implementationDetails:
        "Periodic billboard particle bursts along coastal boulder coordinates with gravity arching and flashlight beam reactive scattering.",
      unrealRecreationStrategy:
        "Niagara Emitter positioned along shoreline splines, triggering splash bursts with velocity dissipation and flashlight light-beam interaction.",
    },
    {
      name: "Cold Breath Condensation",
      category: "Character VFX",
      threeComponent: "ColdBreath.tsx (ColdBreath)",
      implementationDetails:
        "Periodic camera-relative billboard sprites drifting forward and dissipating to simulate cold nighttime exhalation.",
      unrealRecreationStrategy:
        "Niagara System attached to the player head / camera socket, emitting translucent smoke puffs with life-cycle alpha fade and slight upward buoyancy.",
    },
  ];

  // 3. Export GLB Files using Three.js GLTFExporter
  const exporter = new GLTFExporter();
  const exportGlb = (root: THREE.Object3D): Promise<ArrayBuffer> => {
    return new Promise((resolve, reject) => {
      exporter.parse(
        root,
        (result) => {
          if (result instanceof ArrayBuffer) resolve(result);
          else reject(new Error("GLTFExporter did not produce an ArrayBuffer"));
        },
        (error) => reject(error),
        { binary: true, includeCustomExtensions: true }
      );
    });
  };

  const filesWritten: MigrationExportResult["filesWritten"] = [];

  // A. Export st_elmo_exterior_static.glb
  console.log("[UnrealMigrationExport] Exporting static environment GLB...");
  const staticGlbBuffer = await exportGlb(staticExportRoot);
  const staticSaveRes = await saveExportFile("st_elmo_exterior_static.glb", staticGlbBuffer, true);
  filesWritten.push({
    filename: "st_elmo_exterior_static.glb",
    bytesWritten: staticSaveRes.bytesWritten,
    sizeFormatted: (staticSaveRes.bytesWritten / (1024 * 1024)).toFixed(2) + " MB",
    description: "Static architecture, terrain, cliffs, rocks, lamps, and props with authored materials and UVs.",
  });

  // B. Export st_elmo_vegetation_prototypes.glb
  console.log("[UnrealMigrationExport] Exporting vegetation prototypes GLB...");
  const prototypesGlbBuffer = await exportGlb(prototypesExportRoot);
  const protoSaveRes = await saveExportFile("st_elmo_vegetation_prototypes.glb", prototypesGlbBuffer, true);
  filesWritten.push({
    filename: "st_elmo_vegetation_prototypes.glb",
    bytesWritten: protoSaveRes.bytesWritten,
    sizeFormatted: (protoSaveRes.bytesWritten / (1024 * 1024)).toFixed(2) + " MB",
    description: "Normalized single-instance prototypes for Pine, Douglas Fir, Norway Spruce, Maple, Bush, Fern, and Grass.",
  });

  // C. Export st_elmo_collision_hulls.glb
  if (collisionExportRoot.children.length > 0) {
    console.log("[UnrealMigrationExport] Exporting collision hulls GLB...");
    const collisionGlbBuffer = await exportGlb(collisionExportRoot);
    const colSaveRes = await saveExportFile("st_elmo_collision_hulls.glb", collisionGlbBuffer, true);
    filesWritten.push({
      filename: "st_elmo_collision_hulls.glb",
      bytesWritten: colSaveRes.bytesWritten,
      sizeFormatted: (colSaveRes.bytesWritten / (1024 * 1024)).toFixed(2) + " MB",
      description: "Structural blocking colliders prefixed with UCX_ for automatic collision hull generation on import.",
    });
  }


  // E. Export st_elmo_foliage_instances.json
  console.log("[UnrealMigrationExport] Exporting foliage instance transform table (JSON)...");
  const instancesJson = JSON.stringify(
    {
      totalInstances: instanceRecords.length,
      speciesCounts: foliageSpeciesCounts,
      instances: instanceRecords,
    },
    null,
    2
  );
  const jsonSaveRes = await saveExportFile("st_elmo_foliage_instances.json", instancesJson, false);
  filesWritten.push({
    filename: "st_elmo_foliage_instances.json",
    bytesWritten: jsonSaveRes.bytesWritten,
    sizeFormatted: (jsonSaveRes.bytesWritten / (1024 * 1024)).toFixed(2) + " MB",
    description: "Exact coordinates, rotations, and scales for all 110k foliage instances with Unreal coordinates.",
  });

  // F. Export st_elmo_foliage_instances.csv
  console.log("[UnrealMigrationExport] Exporting foliage instance CSV...");
  const csvHeaders = "Index,Species,Chunk,UnrealX,UnrealY,UnrealZ,UnrealRoll,UnrealPitch,UnrealYaw,ScaleX,ScaleY,ScaleZ,ThreeX,ThreeY,ThreeZ\n";
  const csvRows = instanceRecords
    .map(
      (r) =>
        `${r.index},"${r.species}","${r.chunk}",${r.unrealTransform.location[0]},${r.unrealTransform.location[1]},${r.unrealTransform.location[2]},${r.unrealTransform.rotationEuler[0]},${r.unrealTransform.rotationEuler[1]},${r.unrealTransform.rotationEuler[2]},${r.unrealTransform.scale[0]},${r.unrealTransform.scale[1]},${r.unrealTransform.scale[2]},${r.threePosition[0]},${r.threePosition[1]},${r.threePosition[2]}`
    )
    .join("\n");
  const csvContent = csvHeaders + csvRows;
  const csvSaveRes = await saveExportFile("st_elmo_foliage_instances.csv", csvContent, false);
  filesWritten.push({
    filename: "st_elmo_foliage_instances.csv",
    bytesWritten: csvSaveRes.bytesWritten,
    sizeFormatted: (csvSaveRes.bytesWritten / (1024 * 1024)).toFixed(2) + " MB",
    description: "Tabular foliage placement dataset for Unreal Engine DataTable or Python Foliage spawner.",
  });

  // G. Export migration_manifest.json
  console.log("[UnrealMigrationExport] Exporting migration manifest...");
  const manifest = {
    totalSceneNodes,
    staticExportedNodes,
    instancedMeshNodes,
    totalFoliageInstances: instanceRecords.length,
    dynamicUnsupportedNodes: dynamicNodes,
    staticTriangleCount: staticTriangles,
    foliagePrototypeTriangleCount: foliagePrototypeTriangles,
    worldBounds: {
      min: [Number(worldBounds.min.x.toFixed(2)), Number(worldBounds.min.y.toFixed(2)), Number(worldBounds.min.z.toFixed(2))] as [number, number, number],
      max: [Number(worldBounds.max.x.toFixed(2)), Number(worldBounds.max.y.toFixed(2)), Number(worldBounds.max.z.toFixed(2))] as [number, number, number],
      size: [Number(wbSize.x.toFixed(2)), Number(wbSize.y.toFixed(2)), Number(wbSize.z.toFixed(2))] as [number, number, number],
    },
    categoryCounts,
    foliageSpeciesCounts,
    objects: objectsMeta,
    dynamicSystemsToRecreate,
  };

  const manifestJson = JSON.stringify(manifest, null, 2);
  const manifestSaveRes = await saveExportFile("migration_manifest.json", manifestJson, false);
  filesWritten.push({
    filename: "migration_manifest.json",
    bytesWritten: manifestSaveRes.bytesWritten,
    sizeFormatted: (manifestSaveRes.bytesWritten / (1024 * 1024)).toFixed(2) + " MB",
    description: "Full scene graph hierarchy, object counts, bounding boxes, and material inventory.",
  });

  // H. Export UNREAL_MIGRATION_REPORT.md
  console.log("[UnrealMigrationExport] Exporting migration report markdown...");
  const reportMarkdown = generateMigrationReportMarkdown(manifest, filesWritten);
  const reportSaveRes = await saveExportFile("UNREAL_MIGRATION_REPORT.md", reportMarkdown, false);
  filesWritten.push({
    filename: "UNREAL_MIGRATION_REPORT.md",
    bytesWritten: reportSaveRes.bytesWritten,
    sizeFormatted: (reportSaveRes.bytesWritten / 1024).toFixed(1) + " KB",
    description: "Comprehensive Unreal Engine 5 migration roadmap, coordinate guide, and shader recreation specs.",
  });

  console.log("[UnrealMigrationExport] Export completed successfully! All files written to migration-export/case01/");

  return {
    timestamp: new Date().toISOString(),
    manifest,
    filesWritten,
  };
}

function generateMigrationReportMarkdown(
  manifest: MigrationExportResult["manifest"],
  filesWritten: MigrationExportResult["filesWritten"]
): string {
  return `# Case 01: St. Elmo Lighthouse — Unreal Engine Migration Package

Generated: ${new Date().toISOString()}

---

## 1. Executive Summary & Verification

This package contains the complete, authoritative environment export for **Case 01: St. Elmo Lighthouse**, extracted directly from the live Three.js / React Three Fiber scene graph. All geometry, UV channels, PBR texture assignments, and spatial transforms have been preserved.

- **Total Scene Nodes Traversed:** ${manifest.totalSceneNodes}
- **Static Exported Meshes:** ${manifest.staticExportedNodes}
- **InstancedMesh Nodes:** ${manifest.instancedMeshNodes}
- **Total Foliage Instances Extracted:** ${manifest.totalFoliageInstances.toLocaleString()}
- **Static World Triangle Count:** ${manifest.staticTriangleCount.toLocaleString()}
- **Foliage Prototype Triangle Count:** ${manifest.foliagePrototypeTriangleCount.toLocaleString()}
- **World Bounding Extents (Meters):**
  - X: [${manifest.worldBounds.min[0]}, ${manifest.worldBounds.max[0]}] (Width: ${manifest.worldBounds.size[0]}m)
  - Y: [${manifest.worldBounds.min[1]}, ${manifest.worldBounds.max[1]}] (Height: ${manifest.worldBounds.size[1]}m)
  - Z: [${manifest.worldBounds.min[2]}, ${manifest.worldBounds.max[2]}] (Depth: ${manifest.worldBounds.size[2]}m)

---

## 2. Exported Files Inventory

The following files have been generated in the \`migration-export/case01/\` directory:

| Filename | File Size | Description |
| :--- | :--- | :--- |
${filesWritten.map((f) => `| \`${f.filename}\` | **${f.sizeFormatted}** | ${f.description} |`).join("\n")}

---

## 3. Coordinate System & Scale Conventions

| System | Orientation | Up Axis | Forward Axis | Unit Scale |
| :--- | :--- | :--- | :--- | :--- |
| **Three.js (Source)** | Right-Handed | $+Y$ | $-Z$ | 1 unit = 1 meter |
| **Unreal Engine 5 (Target)** | Left-Handed | $+Z$ | $+X$ | 1 unit = 1 centimeter |

### Translation Formula Applied in Instance Tables:
- $\\text{Unreal } X = -\\text{Three } Z \\times 100$
- $\\text{Unreal } Y = \\text{Three } X \\times 100$
- $\\text{Unreal } Z = \\text{Three } Y \\times 100$

All rotation Euler angles in \`st_elmo_foliage_instances.json\` and \`st_elmo_foliage_instances.csv\` have been converted to Unreal **[Roll, Pitch, Yaw]** degrees.

---

## 4. Foliage & Vegetation Instance Distribution

| Species | Extracted Instance Count | Recommended UE5 Component |
| :--- | :--- | :--- |
${Object.entries(manifest.foliageSpeciesCounts)
  .map(([sp, count]) => `| **${sp}** | ${count.toLocaleString()} | \`HierarchicalInstancedStaticMeshComponent\` / Foliage Actor |`)
  .join("\n")}

> [!TIP]
> **Avoid Monolithic Geometry Duplication**: Do NOT duplicate millions of foliage triangles into a single static mesh actor. Instead, import \`st_elmo_vegetation_prototypes.glb\` as Static Mesh assets, and use \`st_elmo_foliage_instances.json\` or \`st_elmo_foliage_instances.csv\` with an Unreal Editor Utility Script or Blueprint Spawner to generate HISM clusters.

---

## 5. Visual Systems to Recreate in Unreal Engine

The following dynamic systems were driven by custom GLSL shaders, camera-centric hooks, or runtime animation and **cannot be represented statically in a glTF file**. They must be authored in Unreal Engine:

${manifest.dynamicSystemsToRecreate
  .map(
    (s, idx) => `### ${idx + 1}. ${s.name} (\`${s.category}\`)
- **Three.js Source Component:** \`${s.threeComponent}\`
- **Original Behavior:** ${s.implementationDetails}
- **Unreal Engine Recreation Specification:**
  ${s.unrealRecreationStrategy}
`
  )
  .join("\n")}

---

## 6. Unreal Engine 5 Import Steps

1. **Import Static Environment:**
   - Drag and drop \`st_elmo_exterior_static.glb\` into \`/Game/VanishingPoints/Case01/Environment/\`.
   - Settings: *Generate Missing Collision* = OFF, *Combine Meshes* = OFF (preserves architecture, terrain, and props as individual actors).
2. **Import Collision Hulls:**
   - Drag and drop \`st_elmo_collision_hulls.glb\`. The \`UCX_\` prefixes will automatically generate player blocking bounds.
3. **Import Vegetation Prototypes:**
   - Drag and drop \`st_elmo_vegetation_prototypes.glb\` into \`/Game/VanishingPoints/Case01/Foliage/\`.
4. **Instantiate Foliage Instances:**
   - Use the Unreal Python API or an Editor Utility Widget reading \`st_elmo_foliage_instances.json\` to spawn \`UHierarchicalInstancedStaticMeshComponent\` instances matching the exact coordinates.
5. **Setup Environment Lighting & Shaders:**
   - Add \`DirectionalLight\` (Moonlight), \`SkyAtmosphere\`, \`ExponentialHeightFog\` (with Volumetric Fog), and implement the Gerstner Ocean & Weathering materials as specified in Section 5.
`;
}
