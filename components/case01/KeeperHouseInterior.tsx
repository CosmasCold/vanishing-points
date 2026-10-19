


"use client";
import "@/lib/case01/assetUrlResolver";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Environment, RoundedBox, useFBX, useGLTF, useTexture } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ST_ELMO_HDRI_CONFIG, InvestigatorFlashlight } from "./StElmoEnvironment";
import {
  applyFloorWaterloggingShader,
  applyRugWaterloggingShader,
  applyWallOrganicDecayShader,
  applyPacificMoisturePass,
  applyWindowRainShader,
  applyWindowFrameWeatheringShader,
  applyFurnitureMoistureShader,
  applyStoveMoistureShader,
  KeeperAcoustics,
  KEEPER_CEILING_LEAKS,
} from "./KeeperWaterlogging";

const STAIRS_FBX_PATH = "/objects/case01/stairs.fbx";

const OLD_FIREPLACE_GLB_PATH = "/objects/case01/keeper_house_appliances/old_fireplace/old_fireplace.glb";

const FIREPLACE_ROCK_TEXTURES = {
  albedo: "/objects/case01/keeper_house_appliances/fireplace_rock/textures/rock_3_diff_1k.jpg",
  normal: "/objects/case01/keeper_house_appliances/fireplace_rock/textures/rock_3_nor_gl_1k.jpg",
  roughness: "/objects/case01/keeper_house_appliances/fireplace_rock/textures/rock_3_rough_1k.jpg",
};

const PARLOR_SOFA_GLB_PATH = "/objects/case01/keeper_house_furniture/parlor_sofa/torn_old_sofa.glb";

const PARLOR_RUG_FBX_PATH = "/objects/case01/keeper_house_furniture/parlor_rug/rug.FBX";
const PARLOR_RUG_TEXTURE_PATH = "/objects/case01/keeper_house_furniture/parlor_rug/RUS08_GRYBL.jpg";

const PARLOR_TABLE_CHAIR_FBX_PATH = "/objects/case01/keeper_house_furniture/parlor_table_chair/Table_and_Chair.fbx";

const PARLOR_TABLE_CHAIR_TEXTURES = {
  tableColor: "/objects/case01/keeper_house_furniture/parlor_table_chair/Table_BaseColor.png",
  tableNormal: "/objects/case01/keeper_house_furniture/parlor_table_chair/Table_Normal_GL.png",
  tableRoughness: "/objects/case01/keeper_house_furniture/parlor_table_chair/Table_Roughness.png",
  tableAO: "/objects/case01/keeper_house_furniture/parlor_table_chair/Table_AO.png",
  chairColor: "/objects/case01/keeper_house_furniture/parlor_table_chair/Chair_BaseColor.png",
  chairNormal: "/objects/case01/keeper_house_furniture/parlor_table_chair/Chair_Normal_GL.png",
  chairRoughness: "/objects/case01/keeper_house_furniture/parlor_table_chair/Chair_Roughness.png",
  chairAO: "/objects/case01/keeper_house_furniture/parlor_table_chair/Chair_AO.png",
};

const OLD_DRESSING_TABLE_FBX_PATH = "/objects/case01/keeper_house_furniture/old_dressing_table/ODT.fbx";

const SMALL_BEDROOM_DRESSER_FBX_PATH = "/objects/case01/keeper_house_furniture/small_bedroom_dresser/dresser.fbx";

const FOYER_SIDE_TABLE_FBX_PATH = "/objects/case01/keeper_house_furniture/foyer_side_table/old_table.FBX";

const FOYER_SIDE_TABLE_TEXTURES = {
  color1001: "/objects/case01/keeper_house_furniture/foyer_side_table/1_1001_BaseColor.png",
  normal1001: "/objects/case01/keeper_house_furniture/foyer_side_table/1_1001_Normal.jpg",
  roughness1001: "/objects/case01/keeper_house_furniture/foyer_side_table/1_1001_Roughness.jpg",
  color1002: "/objects/case01/keeper_house_furniture/foyer_side_table/1_1002_BaseColor.png",
  normal1002: "/objects/case01/keeper_house_furniture/foyer_side_table/1_1002_Normal.jpg",
  roughness1002: "/objects/case01/keeper_house_furniture/foyer_side_table/1_1002_Roughness.jpg",
};

const SMALL_BEDROOM_DRESSER_TEXTURES = {
  woodColor: "/objects/case01/keeper_house_furniture/small_bedroom_dresser/dresser_wood_BaseColor.png",
  woodHeight: "/objects/case01/keeper_house_furniture/small_bedroom_dresser/dresser_wood_Height.png",
  woodMetallic: "/objects/case01/keeper_house_furniture/small_bedroom_dresser/dresser_wood_Metallic.png",
  woodNormal: "/objects/case01/keeper_house_furniture/small_bedroom_dresser/dresser_wood_Normal.png",
  woodRoughness: "/objects/case01/keeper_house_furniture/small_bedroom_dresser/dresser_wood_Roughness.png",
  handlesColor: "/objects/case01/keeper_house_furniture/small_bedroom_dresser/dresser_handles_BaseColor.png",
  handlesHeight: "/objects/case01/keeper_house_furniture/small_bedroom_dresser/dresser_handles_Height.png",
  handlesMetallic: "/objects/case01/keeper_house_furniture/small_bedroom_dresser/dresser_handles_Metallic.png",
  handlesNormal: "/objects/case01/keeper_house_furniture/small_bedroom_dresser/dresser_handles_Normal.png",
  handlesRoughness: "/objects/case01/keeper_house_furniture/small_bedroom_dresser/dresser_handles_Roughness.png",
};

const OLD_DRESSING_TABLE_TEXTURES = {
  color: "/objects/case01/keeper_house_furniture/old_dressing_table/ODT_color.png",
  normal: "/objects/case01/keeper_house_furniture/old_dressing_table/ODT_nrm.png",
  ao: "/objects/case01/keeper_house_furniture/old_dressing_table/ODT_ao.png",
  gloss: "/objects/case01/keeper_house_furniture/old_dressing_table/ODT_gloss.png",
  specular: "/objects/case01/keeper_house_furniture/old_dressing_table/ODT_spec_color.png",
  mirrorColor: "/objects/case01/keeper_house_furniture/old_dressing_table/ODT_Mirror_color.png",
  mirrorGloss: "/objects/case01/keeper_house_furniture/old_dressing_table/ODT_Mirror_gloss.png",
  mirrorSpecular: "/objects/case01/keeper_house_furniture/old_dressing_table/ODT_Mirror_spec.png",
};

const OLD_BED_FBX_PATH = "/objects/case01/keeper_house_furniture/old_bed/Old_bed.fbx";

const OLD_BED_TEXTURES = {
  color: "/objects/case01/keeper_house_furniture/old_bed/Old_bed_Dif.png",
  normal: "/objects/case01/keeper_house_furniture/old_bed/Old_bed_Norm.png",
  gloss: "/objects/case01/keeper_house_furniture/old_bed/Old_bed_Gloss.png",
  specular: "/objects/case01/keeper_house_furniture/old_bed/Old_bed_Spec.png",
};

const OLD_REFRIGERATOR_FBX_PATH = "/objects/case01/keeper_house_appliances/old_refrigerator/O_R.fbx";

const SMALL_OLD_RUSTED_OVEN_GLB_PATH = "/objects/case01/keeper_house_appliances/old_rusted_oven/small_old_rusted_oven.glb";

const OLD_KITCHEN_CABINETS_GLB_PATH = "/objects/case01/keeper_house_furniture/old_kitchen_cabinets/old_kitchen_cabinets.glb";
const KITCHEN_SINK_GLB_PATH = "/objects/case01/keeper_house_furniture/old_kitchen_cabinets/sink.glb";

const FANGHUA_CABINET_FBX_PATH =
  "/objects/case01/keeper_house_furniture/fanghua_cabinet/FangHua_Cabinet.fbx";

const FANGHUA_CABINET_TEXTURES = {
  woodColor:
    "/objects/case01/keeper_house_furniture/fanghua_cabinet/M_OldWood_BaseColor.png",
  woodNormal:
    "/objects/case01/keeper_house_furniture/fanghua_cabinet/M_OldWood_Normal_OpenGL.png",
  woodRoughness:
    "/objects/case01/keeper_house_furniture/fanghua_cabinet/M_OldWood_Roughness.png",
  woodMetalness:
    "/objects/case01/keeper_house_furniture/fanghua_cabinet/M_OldWood_Metalness.png",
  glassColor:
    "/objects/case01/keeper_house_furniture/fanghua_cabinet/M_Glass_BaseColor.png",
  glassNormal:
    "/objects/case01/keeper_house_furniture/fanghua_cabinet/M_Glass_Normal_OpenGL.png",
  glassRoughness:
    "/objects/case01/keeper_house_furniture/fanghua_cabinet/M_Glass_Roughness.png",
  glassMetalness:
    "/objects/case01/keeper_house_furniture/fanghua_cabinet/M_Glass_Metalness.png",
  handleColor:
    "/objects/case01/keeper_house_furniture/fanghua_cabinet/M_Handle_BaseColor.png",
  handleNormal:
    "/objects/case01/keeper_house_furniture/fanghua_cabinet/M_Handle_Normal_OpenGL.png",
  handleRoughness:
    "/objects/case01/keeper_house_furniture/fanghua_cabinet/M_Handle_Roughness.png",
  handleMetalness:
    "/objects/case01/keeper_house_furniture/fanghua_cabinet/M_Handle_Metalness.png",
};

const KITCHEN_DOOR_GLB_PATH = "/objects/case01/keeper_house_doors/old_wooden_door.glb";

const DOUBLE_DOOR_FRAME_GLB_PATH = "/objects/case01/keeper_house_millwork/double_door_frame.glb";

const WALLPAPER_ALBEDO = "/objects/case01/keeper_house_wallpaper/wallpaper_6_diffuse.jpg";
const WALLPAPER_NORMAL = "/objects/case01/keeper_house_wallpaper/wallpaper_6_normal.jpg";
const WALLPAPER_ROUGHNESS = "/objects/case01/keeper_house_wallpaper/wallpaper_6_specular.jpg";
const WALLPAPER_AO = "/objects/case01/keeper_house_wallpaper/wallpaper_6_ao.jpg";
const KITCHEN_AGED_WALL_ALBEDO = "/objects/case01/keeper_house_wallpaper/kitchen_aged_wall_diffuse.jpg";
// One continuous glass surface texture for the entire window.
// Using a single source avoids each pane becoming its own stretched photograph.
const PARLOR_GLASS_TEXTURE =
  "/objects/case01/keeper_house_glass/Texturelabs_Glass_131M.jpg";
const PARLOR_GLASS_SOURCE_ASPECT = 1920 / 1281;
const DARK_WOOD_NORMAL = "/objects/case01/keeper_house_window_trim/1K-old_wood_2_normal.png";
const DARK_WOOD_ROUGHNESS = "/objects/case01/keeper_house_window_trim/1K-old_wood_2_roughness.png";
const DARK_WOOD_AO = "/objects/case01/keeper_house_window_trim/1K-old_wood_2_ambientocclusion.png";
const WINDOW_DOOR_WOOD_ALBEDO = "/objects/case01/keeper_house_window_trim/Texturelabs_Wood_148M.jpg";

const CEILING_ALBEDO = "/objects/case01/keeper_house_ceiling/AlbedoMap_2048x2048_ThiagoCarneiro.com.png";
const CEILING_NORMAL = "/objects/case01/keeper_house_ceiling/NormalMap_2048x2048_ThiagoCarneiro.com.png";
const CEILING_ROUGHNESS = "/objects/case01/keeper_house_ceiling/RoughnessMap_2048x2048_ThiagoCarneiro.com.png";
const CEILING_AO = "/objects/case01/keeper_house_ceiling/AOMap_2048x2048_ThiagoCarneiro.com.png";


// Shared physical-space wood material for the parlor window and door frames.
// Texturelabs Wood 148M is authored as a wide, horizontal-grain photograph.
// We map it in world space so every trim element uses the same real-world
// texture density instead of resetting the texture scale to each mesh's UVs.
// On vertical faces the grain runs vertically; on horizontal faces it runs
// along the surface length.
function makePhysicalWoodMaterial(
  albedoTexture: THREE.Texture,
  normalTexture: THREE.Texture,
  roughnessTexture: THREE.Texture,
  aoTexture: THREE.Texture,
) {
  const map = albedoTexture.clone();
  const normalMap = normalTexture.clone();
  const roughnessMap = roughnessTexture.clone();
  const aoMap = aoTexture.clone();

  [map, normalMap, roughnessMap, aoMap].forEach((tex) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
  });

  map.colorSpace = THREE.SRGBColorSpace;
  normalMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.colorSpace = THREE.NoColorSpace;
  aoMap.colorSpace = THREE.NoColorSpace;

  const material = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0.62, 0.58, 0.53),
    map,
    normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap,
    roughness: 0.99,
    aoMap,
    aoMapIntensity: 0.8,
    metalness: 0,
  });

  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "void main() {",
      `varying vec3 vPhysicalWoodWorldPos;
       varying vec3 vPhysicalWoodWorldNormal;
       void main() {`
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
       vPhysicalWoodWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
       vPhysicalWoodWorldNormal = normalize(mat3(modelMatrix) * normal);`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "void main() {",
      `varying vec3 vPhysicalWoodWorldPos;
       varying vec3 vPhysicalWoodWorldNormal;
       void main() {`
    );

    shader.vertexShader = shader.vertexShader.replace(
      "#include <uv_vertex>",
      `#include <uv_vertex>
       {
         vec3 _woodN = normalize(mat3(modelMatrix) * normal);
         vec3 _woodP = (modelMatrix * vec4(position, 1.0)).xyz;
         float _woodAx = abs(_woodN.x);
         float _woodAy = abs(_woodN.y);
         float _woodAz = abs(_woodN.z);
         vec2 _woodUvVertex;
         if (_woodAy >= max(_woodAx, _woodAz)) {
           _woodUvVertex = vec2(_woodP.x / 1.00, _woodP.z / 0.45);
         } else if (_woodAz >= _woodAx) {
           _woodUvVertex = vec2(_woodP.y / 1.00, _woodP.x / 0.45);
         } else {
           _woodUvVertex = vec2(_woodP.y / 1.00, _woodP.z / 0.45);
         }
         #ifdef USE_MAP
         vMapUv = _woodUvVertex;
         #endif
         #ifdef USE_NORMALMAP
         vNormalMapUv = _woodUvVertex;
         #endif
         #ifdef USE_ROUGHNESSMAP
         vRoughnessMapUv = _woodUvVertex;
         #endif
         #ifdef USE_AOMAP
         vAoMapUv = _woodUvVertex;
         #endif
       }`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `#include <map_fragment>
       float woodLuma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
       diffuseColor.rgb = mix(diffuseColor.rgb, vec3(woodLuma), 0.34);
       diffuseColor.rgb *= 0.78;`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
       roughnessFactor = 1.0;`
    );
  };

  return material;
}

const MAIN_FLOOR_ALBEDO = "/objects/case01/keeper_house_floor/woodplank_39_BaseColor-1K.png";
const MAIN_FLOOR_NORMAL = "/objects/case01/keeper_house_floor/woodplank_39_Normal-1K.png";
const MAIN_FLOOR_ROUGHNESS = "/objects/case01/keeper_house_floor/woodplank_39_Roughness-1K.png";
const MAIN_FLOOR_AO = "/objects/case01/keeper_house_floor/woodplank_39_AmbientOcclusion-1K.png";

const KITCHEN_FLOOR_ALBEDO = "/objects/case01/keeper_house_floor/worn_tile_floor/worn_tile_floor_diff_1k.jpg";
const KITCHEN_FLOOR_NORMAL = "/objects/case01/keeper_house_floor/worn_tile_floor/worn_tile_floor_nor_gl_1k.jpg";
const KITCHEN_FLOOR_ARM = "/objects/case01/keeper_house_floor/worn_tile_floor/worn_tile_floor_arm_1k.jpg";

const ATTIC_FLOOR_ALBEDO = "/objects/case01/keeper_house_floor/narrow-floorboards1-albedo.png";
const ATTIC_FLOOR_NORMAL = "/objects/case01/keeper_house_floor/narrow-floorboards1-normal-ogl.png";
const ATTIC_FLOOR_ROUGHNESS = "/objects/case01/keeper_house_floor/narrow-floorboards1-roughness.png";
const ATTIC_FLOOR_AO = "/objects/case01/keeper_house_floor/narrow-floorboards1-ao.png";



// ========================================================
// 1. MATERIAL PALETTE (Authentic Victorian Architectural Interior)
// ========================================================
const PALETTE = {
  // Stained & Finished Woodwork
  woodStairs: "#3c2a1a", // Rich stained dark walnut / mahogany
  woodHandrail: "#362416", // Deep polished mahogany handrail
  woodNewel: "#3d2b1c", // Turned newel posts & balusters
  woodTrimDark: "#422f1f", // Baseboards, door casings, window trim, mantels
  woodDoor: "#4a3523", // Paneled interior doors
  woodFrontDoor: "#322215", // Heavy exterior front entrance door
  woodRearDoor: "#4c3a2a", // Utilitarian service batten door
  woodThreshold: "#302216", // Beveled hardwood room thresholds
  woodFascia: "#3a281a", // Upper floor stairwell slab fascia trim

  // Flooring
  floorOak: "#3a2719", // Warm polished Victorian dark oak planks
  floorKitchen: "#413d38", // Utilitarian oiled flagstone / dark slate
  floorPine: "#3e2c1c", // Upper gallery & bedroom aged pine boards

  // Plaster Wall Tones (Subtle period-appropriate distinction per room)
  wallHall: "#ded6c6", // Warm antique linen plaster (Entrance & Stair Hall)
  wallParlor: "#6f7d6a", // Victorian muted sage wallpapered plaster (Great Parlor)
  wallDining: "#c6b39a", // Warm ochre plaster (Dining Room)
  wallKitchen: "#dad5cb", // Lime-washed utilitarian plaster (Kitchen & Scullery)
  wallMasterBed: "#bca496", // Victorian dusty rose plaster (Master Bedroom)
  wallNWBeds: "#bbc1ba", // Soft vintage celadon plaster (NW Bedroom)
  wallNEBeds: "#c7c0b3", // Warm aged parchment plaster (NE Bedroom)
  wallUpperGallery: "#dcd4c3", // Warm cream plaster (Upper Gallery)
  wallExteriorFacade: "#cfc7b8", // Weathered exterior backing plaster

  // Masonry & Fireplace
  brickChimney: "#5b3425", // Aged Victorian red-brown brick breast
  brickFirebox: "#231d1a", // Soot-stained refractory firebox lining
  slateHearth: "#282523", // Dark honed hearthstone slab
  ironGrate: "#1c1b1a", // Cast iron fireplace grate

  // Ceilings
  ceiling: "#eee9df", // Smooth antique off-white ceiling plaster

  // Accents & Glazing
  brassHardware: "#c8a248", // Polished brass doorknobs & escutcheons
  glassWindow: "#b8d0d8", // Translucent coastal window glass

  // Attic & Belvedere Architecture
  timberBeams: "#342316", // Aged dark walnut timber rafters, collar ties & king posts
  wallAtticPlaster: "#d2c9b8", // Antique lime plaster between timber knee walls & gables
  wallAtticBoard: "#4a3827", // Pine beadboard paneling on knee walls & partitions
  metalBrass: "#c29b38", // Brass telescope & instruments
};

// ========================================================
// 2. CORE ARCHITECTURAL GEOMETRY & COLLIDER PRIMITIVES
// ========================================================

interface ArchitecturalBoxProps {
  position: [number, number, number];
  size: [number, number, number];
  color?: string;
  roughness?: number;
  metalness?: number;
  transparent?: boolean;
  opacity?: number;
  isFloor?: boolean;
  isCollider?: boolean;
  stairStep?: boolean;
  visible?: boolean;
  castShadow?: boolean;
  receiveShadow?: boolean;
  side?: THREE.Side;
  material?: THREE.Material | THREE.Material[];
  floorTextures?: {
    albedo: THREE.Texture;
    normal: THREE.Texture;
    roughness: THREE.Texture;
    ao: THREE.Texture;
  };
  ceilingTextures?: {
    albedo: THREE.Texture;
    normal: THREE.Texture;
    roughness: THREE.Texture;
    ao: THREE.Texture;
  };
  userDataExtra?: Record<string, unknown>;
}

const SHARED_UNIT_BOX_GEO = new THREE.BoxGeometry(1, 1, 1);
const architecturalMaterialCache = new Map<string, THREE.Material>();
const architecturalFloorMaterialCache = new Map<string, THREE.MeshPhysicalMaterial>();
const architecturalCeilingMaterialCache = new Map<string, THREE.MeshStandardMaterial>();

function getArchitecturalMaterial(
  isFloor: boolean,
  color: THREE.ColorRepresentation,
  roughness: number,
  metalness: number,
  transparent: boolean,
  opacity: number,
  side: THREE.Side,
  isConcrete?: boolean,
): THREE.Material {
  const hex = typeof color === "number" ? color.toString(16) : String(color);
  const key = `${isFloor ? "floor" : "std"}|${hex}|${roughness}|${metalness}|${transparent}|${opacity}|${side}|${Boolean(isConcrete)}`;
  let mat = architecturalMaterialCache.get(key);
  if (!mat) {
    if (isFloor) {
      mat = new THREE.MeshPhysicalMaterial({
        color,
        roughness,
        metalness,
        clearcoat: 1.0,
        clearcoatRoughness: 0.1,
        ior: 1.333,
        transparent,
        opacity,
        side,
      });
      mat.userData.stElmoFloor = true;
      applyFloorWaterloggingShader(mat, {
        floorElevation: 0.60,
        isConcrete: Boolean(isConcrete),
      });
    } else {
      mat = new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        transparent,
        opacity,
        side,
      });
    }
    architecturalMaterialCache.set(key, mat);
  }
  return mat;
}

function ArchitecturalBox({
  position,
  size,
  color = "#d6cfc2",
  roughness = 0.85,
  metalness = 0.05,
  transparent = false,
  opacity = 1.0,
  isFloor = false,
  isCollider = true,
  stairStep = false,
  visible = true,
  castShadow = false,
  receiveShadow = true,
  side = THREE.FrontSide,
  material,
  floorTextures,
  ceilingTextures,
  userDataExtra,
}: ArchitecturalBoxProps) {
  const [sizeX, sizeY, sizeZ] = size;
  const halfX = sizeX / 2;
  const halfY = sizeY / 2;
  const halfZ = sizeZ / 2;

  const userData = useMemo(() => {
    const data: Record<string, unknown> = { ...userDataExtra };
    if (isFloor) {
      data.stElmoFloor = true;
      data.stElmoColliderFloor = true;
      data.stElmoHalfX = halfX;
      data.stElmoHalfY = halfY;
      data.stElmoHalfZ = halfZ;
      if (stairStep) {
        data.stElmoStairStep = true;
      }
    }
    if (isCollider && !isFloor) {
      data.stElmoCollider = true;
      data.stElmoCollision = true;
      data.stElmoColliderShape = "box";
      data.stElmoHalfX = halfX;
      data.stElmoHalfY = halfY;
      data.stElmoHalfZ = halfZ;
    }
    return data;
  }, [isFloor, isCollider, stairStep, halfX, halfY, halfZ, userDataExtra]);

  const floorMaterial = useMemo(() => {
    if (!floorTextures) return null;

    const tileX = Math.max(Math.round(sizeX / 2), 1);
    const tileZ = Math.max(Math.round(sizeZ / 2), 1);
    const isStone = Boolean(userDataExtra?.isKitchenStoneFloor);
    const usePOM = Boolean(userDataExtra?.useKeeperPOM);
    const key = `${floorTextures.albedo.uuid}_${tileX}_${tileZ}_${isStone}_${usePOM}_${roughness}_${transparent}_${opacity}_${side}`;
    const cached = architecturalFloorMaterialCache.get(key);
    if (cached) return cached;

    const makeMap = (source: THREE.Texture, colorSpace: THREE.ColorSpace) => {
      const map = source.clone();
      map.colorSpace = colorSpace;
      map.wrapS = THREE.RepeatWrapping;
      map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(tileX, tileZ);
      map.anisotropy = 8;
      map.needsUpdate = true;
      return map;
    };

    const albedo = makeMap(floorTextures.albedo, THREE.SRGBColorSpace);
    const normal = makeMap(floorTextures.normal, THREE.NoColorSpace);
    const roughnessMap = makeMap(floorTextures.roughness, THREE.NoColorSpace);
    const ao = makeMap(floorTextures.ao, THREE.NoColorSpace);

    const mat = new THREE.MeshPhysicalMaterial({
      map: albedo,
      normalMap: normal,
      roughnessMap: roughnessMap,
      aoMap: ao,
      aoMapIntensity: 0.96,
      color: 0xffffff,
      roughness: isStone ? Math.max(roughness, 0.82) : 0.45,
      metalness: 0,
      clearcoat: isStone ? 1.0 : 0.35,
      clearcoatRoughness: 0.1,
      ior: 1.333,
      transparent,
      opacity,
      side,
    });

    if (usePOM) {
      mat.userData.useKeeperPOM = true;
    }

    applyFloorWaterloggingShader(mat, {
      floorElevation: 0.60,
      isConcrete: isStone,
    });

    architecturalFloorMaterialCache.set(key, mat);
    return mat;
  }, [floorTextures, sizeX, sizeZ, roughness, transparent, opacity, side, userDataExtra]);

  const ceilingMaterial = useMemo(() => {
    if (!ceilingTextures) return null;

    const tileX = Math.round((sizeX / 2.75) * 2) / 2;
    const tileZ = Math.round((sizeZ / 2.75) * 2) / 2;
    const key = `${ceilingTextures.albedo.uuid}_${tileX}_${tileZ}_${transparent}_${opacity}_${side}`;
    const cached = architecturalCeilingMaterialCache.get(key);
    if (cached) return cached;

    const makeMap = (source: THREE.Texture, colorSpace: THREE.ColorSpace) => {
      const map = source.clone();
      map.colorSpace = colorSpace;
      map.wrapS = THREE.RepeatWrapping;
      map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(tileX, tileZ);
      map.anisotropy = 8;
      map.needsUpdate = true;
      return map;
    };

    const albedo = makeMap(ceilingTextures.albedo, THREE.SRGBColorSpace);
    const normal = makeMap(ceilingTextures.normal, THREE.NoColorSpace);
    const ao = makeMap(ceilingTextures.ao, THREE.NoColorSpace);

    const mat = new THREE.MeshStandardMaterial({
      map: albedo,
      normalMap: normal,
      normalScale: new THREE.Vector2(0.20, 0.20),
      aoMap: ao,
      aoMapIntensity: 0.45,
      color: 0xffffff,
      roughness: 0.99,
      metalness: 0,
      transparent,
      opacity,
      side,
    });

    architecturalCeilingMaterialCache.set(key, mat);
    return mat;
  }, [ceilingTextures, sizeX, sizeZ, transparent, opacity, side]);

  const defaultMaterial = useMemo(() => {
    if (floorMaterial || ceilingMaterial || material) return null;
    return getArchitecturalMaterial(
      Boolean(isFloor),
      color,
      roughness,
      metalness,
      transparent,
      opacity,
      side,
      Boolean(userDataExtra?.isKitchenStoneFloor),
    );
  }, [floorMaterial, ceilingMaterial, material, color, roughness, metalness, transparent, opacity, side, isFloor, userDataExtra?.isKitchenStoneFloor]);

  const finalMat = material || floorMaterial || ceilingMaterial || defaultMaterial;

  return (
    <mesh
      position={position}
      scale={size}
      geometry={SHARED_UNIT_BOX_GEO}
      userData={userData}
      visible={visible}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
      material={finalMat ?? undefined}
    />
  );
}

export interface OpeningDef {
  start: number; // coordinate along wall axis where opening begins
  end: number; // coordinate along wall axis where opening ends
  sillHeight?: number; // elevation from wall base to opening sill (0 for door)
  openingHeight?: number; // height of opening (default 2.4m for doors)
}

interface WallWithOpeningsProps {
  axis: "x" | "z";
  fixedCoord: number; // Z coordinate if axis === "x", X coordinate if axis === "z"
  start: number; // start along wall axis
  end: number; // end along wall axis
  yBottom: number; // floor elevation of wall base
  yTop: number; // top elevation of wall
  thickness?: number;
  color?: string;
  openings?: OpeningDef[];
}

/**
 * Generates an airtight, seamless wall segment along the X or Z axis with zero or more
 * door or window openings. Sills are collidable; headers have isCollider={false}.
 */
function WallWithOpenings({
  axis,
  fixedCoord,
  start,
  end,
  yBottom,
  yTop,
  thickness = 0.20,
  color = "#dfd7c8",
  openings = [],
}: WallWithOpeningsProps) {
  const minCoord = Math.min(start, end);
  const maxCoord = Math.max(start, end);

  // Sort openings along the axis
  const sortedOpenings = useMemo(() => {
    return [...openings].sort((a, b) => Math.min(a.start, a.end) - Math.min(b.start, b.end));
  }, [openings]);

  // Construct non-overlapping solid segments and openings
  const segments = useMemo(() => {
    const list: Array<{
      type: "solid" | "header" | "sill";
      sStart: number;
      sEnd: number;
      bY: number;
      tY: number;
      collider: boolean;
    }> = [];

    let current = minCoord;

    for (const op of sortedOpenings) {
      const oStart = Math.max(minCoord, Math.min(op.start, op.end));
      const oEnd = Math.min(maxCoord, Math.max(op.start, op.end));
      const oSill = Math.max(0, op.sillHeight ?? 0);
      const oHeight = Math.max(0.1, op.openingHeight ?? 2.4);

      // Solid wall before opening
      if (oStart > current + 0.005) {
        list.push({
          type: "solid",
          sStart: current,
          sEnd: oStart,
          bY: yBottom,
          tY: yTop,
          collider: true,
        });
      }

      // Opening Sill (for windows)
      if (oSill > 0.05) {
        list.push({
          type: "sill",
          sStart: oStart,
          sEnd: oEnd,
          bY: yBottom,
          tY: yBottom + oSill,
          collider: true,
        });
      }

      // Opening Header (above door/window, non-colliding to prevent blocking passages)
      const headerBottom = yBottom + oSill + oHeight;
      if (headerBottom < yTop - 0.05) {
        list.push({
          type: "header",
          sStart: oStart,
          sEnd: oEnd,
          bY: headerBottom,
          tY: yTop,
          collider: false,
        });
      }

      current = Math.max(current, oEnd);
    }

    // Solid wall after last opening
    if (current < maxCoord - 0.005) {
      list.push({
        type: "solid",
        sStart: current,
        sEnd: maxCoord,
        bY: yBottom,
        tY: yTop,
        collider: true,
      });
    }

    return list;
  }, [minCoord, maxCoord, sortedOpenings, yBottom, yTop]);

  return (
    <group>
      {segments.map((seg, idx) => {
        const segLen = seg.sEnd - seg.sStart;
        const segHeight = seg.tY - seg.bY;
        const segCenterAlong = (seg.sStart + seg.sEnd) / 2;
        const segCenterY = (seg.bY + seg.tY) / 2;

        const posX = axis === "x" ? segCenterAlong : fixedCoord;
        const posZ = axis === "z" ? segCenterAlong : fixedCoord;
        const sizeX = axis === "x" ? segLen : thickness;
        const sizeZ = axis === "z" ? segLen : thickness;

        return (
          <ArchitecturalBox
            key={`wall-seg-${axis}-${idx}`}
            position={[posX, segCenterY, posZ]}
            size={[sizeX, segHeight, sizeZ]}
            color={color}
            isCollider={seg.collider}
            userDataExtra={{ isWall: true, isPlaster: true }}
          />
        );
      })}
    </group>
  );
}

// ========================================================
// 3. ARCHITECTURAL DOOR ASSEMBLIES
// ========================================================

interface DoubleDoorFrameProps {
  axis: "x" | "z";
  wallCoord: number;
  start: number;
  end: number;
  yBase: number;
  height: number;
}

/**
 * Decorative doorway frame from the supplied double-door-frame GLB.
 * It is fitted to the actual doorway opening while preserving the
 * supplied frame geometry.
 */
function DoubleDoorFrame({
  axis,
  wallCoord,
  start,
  end,
  yBase,
  height,
}: DoubleDoorFrameProps) {
  const gltf = useGLTF(DOUBLE_DOOR_FRAME_GLB_PATH) as { scene: THREE.Group };
  const [doorWoodAlbedo, doorWoodNormal, doorWoodRoughness, doorWoodAO] = useTexture([
    WINDOW_DOOR_WOOD_ALBEDO,
    DARK_WOOD_NORMAL,
    DARK_WOOD_ROUGHNESS,
    DARK_WOOD_AO,
  ]);
  const length = Math.abs(end - start);
  const centerAlong = (start + end) / 2;

  const object = useMemo(() => {
    const clone = gltf.scene.clone(true);
    const sourceBox = new THREE.Box3().setFromObject(clone);
    const sourceSize = sourceBox.getSize(new THREE.Vector3());

    // The supplied GLB is authored in millimeter-scale units.
    const scaleX = length / sourceSize.x;
    const scaleY = height / sourceSize.y;
    const scaleZ = 0.41 / sourceSize.z;

    clone.scale.set(scaleX, scaleY, scaleZ);
    clone.rotation.set(0, axis === "z" ? Math.PI / 2 : 0, 0);

    clone.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        child.material = makePhysicalWoodMaterial(doorWoodAlbedo, doorWoodNormal, doorWoodRoughness, doorWoodAO);
      }
    });

    // Normalize the transformed asset so its bottom sits at local Y=0,
    // its doorway width is centered, and its depth is centered on the wall.
    const fittedBox = new THREE.Box3().setFromObject(clone);
    const fittedCenter = fittedBox.getCenter(new THREE.Vector3());

    clone.position.set(
      -fittedCenter.x,
      -fittedBox.min.y,
      -fittedCenter.z,
    );

    return clone;
  }, [gltf.scene, length, height, axis, doorWoodAlbedo, doorWoodNormal, doorWoodRoughness, doorWoodAO]);

  return (
    <primitive
      object={object}
      position={
        axis === "x"
          ? [centerAlong, yBase, wallCoord]
          : [wallCoord + 0.085, yBase, centerAlong]
      }
    />
  );
}


interface DoorAssemblyProps {
  axis: "x" | "z";
  wallCoord: number;
  start: number;
  end: number;
  yBase: number;
  height?: number;
  wallThickness?: number;
  style: "paneled" | "cased-opening" | "exterior-front" | "exterior-rear";
  openAngleRad?: number;
  interactableId?: string;
}

/**
 * Detailed Victorian door assembly:
 * - Left, right, and head jamb linings
 * - Molded architrave / casing on interior and exterior room faces
 * - Beveled hardwood threshold
 * - 4-panel Victorian wooden door slab with brass knob and backplate
 * - Transom window and heavy entrance details for front exit door (WITH COLLISION to prevent falling into oblivion)
 * - Batten beadboard slab with iron latch for rear service door (WITH COLLISION)
 */
function DoorAssembly({
  axis,
  wallCoord,
  start,
  end,
  yBase,
  height = 2.46,
  wallThickness = 0.14,
  style,
  openAngleRad = 0,
  interactableId,
}: DoorAssemblyProps) {
  const oStart = Math.min(start, end);
  const oEnd = Math.max(start, end);
  const width = oEnd - oStart;
  const centerAlong = (oStart + oEnd) / 2;
  const jambThick = 0.025;
  const activeInteractableId =
    interactableId ??
    (style === "exterior-front"
      ? "keeper-house-exit-door"
      : style === "exterior-rear"
        ? "keeper-house-rear-exit-door"
        : undefined);

  const isXAxis = axis === "x";

  // Casing & Jamb Positions
  const jambLeftPos: [number, number, number] = isXAxis
    ? [oStart + jambThick / 2, yBase + height / 2, wallCoord]
    : [wallCoord, yBase + height / 2, oStart + jambThick / 2];
  const jambRightPos: [number, number, number] = isXAxis
    ? [oEnd - jambThick / 2, yBase + height / 2, wallCoord]
    : [wallCoord, yBase + height / 2, oEnd - jambThick / 2];
  const jambHeadPos: [number, number, number] = isXAxis
    ? [centerAlong, yBase + height - jambThick / 2, wallCoord]
    : [wallCoord, yBase + height - jambThick / 2, centerAlong];

  const jambSideSize: [number, number, number] = isXAxis
    ? [jambThick, height, wallThickness + 0.005]
    : [wallThickness + 0.005, height, jambThick];
  const jambHeadSize: [number, number, number] = isXAxis
    ? [width - jambThick * 2, jambThick, wallThickness + 0.005]
    : [wallThickness + 0.005, jambThick, width - jambThick * 2];

  // Threshold
  const threshPos: [number, number, number] = isXAxis
    ? [centerAlong, yBase + 0.012, wallCoord]
    : [wallCoord, yBase + 0.012, centerAlong];
  const threshSize: [number, number, number] = isXAxis
    ? [width, 0.024, wallThickness + 0.04]
    : [wallThickness + 0.04, 0.024, width];

  // Door Slab dimensions
  const slabWidth = width - jambThick * 2 - 0.01;
  const slabHeight = height - jambThick - 0.02;
  const slabThick = 0.05;

  return (
    <group name={`door-assembly-${axis}-${centerAlong.toFixed(2)}`}>
      {/* Wooden Jamb Linings */}
      <ArchitecturalBox
        position={jambLeftPos}
        size={jambSideSize}
        color={PALETTE.woodTrimDark}
        roughness={0.65}
        isCollider={false}
        userDataExtra={{ isTimber: true }}
      />
      <ArchitecturalBox
        position={jambRightPos}
        size={jambSideSize}
        color={PALETTE.woodTrimDark}
        roughness={0.65}
        isCollider={false}
        userDataExtra={{ isTimber: true }}
      />
      <ArchitecturalBox
        position={jambHeadPos}
        size={jambHeadSize}
        color={PALETTE.woodTrimDark}
        roughness={0.65}
        isCollider={false}
        userDataExtra={{ isTimber: true }}
      />

      {/* Beveled Hardwood Threshold */}
      <ArchitecturalBox
        position={threshPos}
        size={threshSize}
        color={style === "exterior-rear" ? PALETTE.slateHearth : PALETTE.woodThreshold}
        roughness={0.55}
        isFloor={true}
        isCollider={false}
      />

      {/* Doorway casing removed: the opening keeps only its structural jamb linings and threshold. */}

      {/* Victorian Interior Door Slabs (Ajar) */}
      {style === "paneled" && (
        <group
          position={
            isXAxis
              ? [oStart + jambThick + 0.01, yBase + jambThick, wallCoord]
              : [wallCoord, yBase + jambThick, oStart + jambThick + 0.01]
          }
          rotation={[0, openAngleRad, 0]}
        >
          {/* Main Door Slab */}
          <ArchitecturalBox
            position={
              isXAxis
                ? [slabWidth / 2, slabHeight / 2, 0]
                : [0, slabHeight / 2, slabWidth / 2]
            }
            size={isXAxis ? [slabWidth, slabHeight, slabThick] : [slabThick, slabHeight, slabWidth]}
            color={PALETTE.woodDoor}
            roughness={0.55}
            isCollider={false}
          />
          {/* 4 Recessed Panels */}
          {[-1, 1].map((panelX) => (
            <group key={`door-panels-${panelX}`}>
              {/* Lower Panel */}
              <ArchitecturalBox
                position={
                  isXAxis
                    ? [slabWidth / 2 + panelX * (slabWidth * 0.22), slabHeight * 0.28, 0]
                    : [0, slabHeight * 0.28, slabWidth / 2 + panelX * (slabWidth * 0.22)]
                }
                size={
                  isXAxis
                    ? [slabWidth * 0.32, slabHeight * 0.38, slabThick + 0.01]
                    : [slabThick + 0.01, slabHeight * 0.38, slabWidth * 0.32]
                }
                color={PALETTE.woodTrimDark}
                roughness={0.6}
                isCollider={false}
              />
              {/* Upper Panel */}
              <ArchitecturalBox
                position={
                  isXAxis
                    ? [slabWidth / 2 + panelX * (slabWidth * 0.22), slabHeight * 0.72, 0]
                    : [0, slabHeight * 0.72, slabWidth / 2 + panelX * (slabWidth * 0.22)]
                }
                size={
                  isXAxis
                    ? [slabWidth * 0.32, slabHeight * 0.42, slabThick + 0.01]
                    : [slabThick + 0.01, slabHeight * 0.42, slabWidth * 0.32]
                }
                color={PALETTE.woodTrimDark}
                roughness={0.6}
                isCollider={false}
              />
            </group>
          ))}
          {/* Brass Knob and Escutcheon */}
          <ArchitecturalBox
            position={
              isXAxis
                ? [slabWidth - 0.08, slabHeight * 0.45, 0]
                : [0, slabHeight * 0.45, slabWidth - 0.08]
            }
            size={isXAxis ? [0.05, 0.16, slabThick + 0.025] : [slabThick + 0.025, 0.16, 0.05]}
            color={PALETTE.brassHardware}
            roughness={0.3}
            metalness={0.85}
            isCollider={false}
          />
        </group>
      )}

      {/* Exterior Front Entrance Door (Closed, WITH COLLIDER & INTERACTION) */}
      {style === "exterior-front" && (
        <group name="keeper-house-front-exit-group" userData={{ interactable: activeInteractableId }}>
          {/* Front Entrance Door Slab (2.36m tall) - PHYSICAL COLLIDER prevents walking into oblivion */}
          <ArchitecturalBox
            position={[centerAlong, yBase + 1.18, wallCoord]}
            size={[slabWidth, 2.36, 0.08]}
            color={PALETTE.woodFrontDoor}
            roughness={0.5}
            isCollider={true}
            userDataExtra={{ interactable: activeInteractableId }}
          />
          {/* Transom Transverse Rail */}
          <ArchitecturalBox
            position={[centerAlong, yBase + 2.37, wallCoord]}
            size={[slabWidth, 0.03, 0.09]}
            color={PALETTE.woodTrimDark}
            roughness={0.6}
            isCollider={false}
          />
          {/* Glazed Transom Window Above Front Door */}
          <ArchitecturalBox
            position={[centerAlong, yBase + 2.52, wallCoord]}
            size={[slabWidth, 0.26, 0.03]}
            color={PALETTE.glassWindow}
            roughness={0.15}
            transparent={true}
            opacity={0.4}
            isCollider={false}
          />
          {/* Transom Mullion Grids */}
          {[-0.26, 0.26].map((tx) => (
            <ArchitecturalBox
              key={`transom-muntin-${tx}`}
              position={[centerAlong + tx, yBase + 2.52, wallCoord]}
              size={[0.02, 0.26, 0.04]}
              color={PALETTE.woodTrimDark}
              isCollider={false}
            />
          ))}
          {/* Polished Brass Knob & Rim Lock Plate */}
          <ArchitecturalBox
            position={[centerAlong + 0.40, yBase + 1.05, wallCoord - 0.055]}
            size={[0.07, 0.22, 0.03]}
            color={PALETTE.brassHardware}
            roughness={0.3}
            metalness={0.85}
            isCollider={false}
          />
          {/* Dedicated Raycast Hitbox for Front Door Exit */}
          <mesh position={[centerAlong, yBase + 1.35, wallCoord - 0.15]} userData={{ interactable: activeInteractableId }}>
            <boxGeometry args={[1.40, 2.70, 0.50]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
          </mesh>
        </group>
      )}

      {/* Exterior Rear Service Door (Closed, WITH COLLIDER & INTERACTION) */}
      {style === "exterior-rear" && (
        <group name="keeper-house-rear-exit-group" userData={{ interactable: activeInteractableId }}>
          {/* Vertical-Batten Service Door Slab - PHYSICAL COLLIDER prevents walking into oblivion */}
          <ArchitecturalBox
            position={[centerAlong, yBase + height / 2, wallCoord]}
            size={[slabWidth, slabHeight, 0.08]}
            color={PALETTE.woodRearDoor}
            roughness={0.75}
            isCollider={true}
            userDataExtra={{ interactable: activeInteractableId }}
          />
          {/* Black Cast Iron Strap Hinges & Thumb Latch */}
          <ArchitecturalBox
            position={[centerAlong - 0.35, yBase + height * 0.75, wallCoord + 0.05]}
            size={[0.32, 0.06, 0.015]}
            color={PALETTE.ironGrate}
            roughness={0.5}
            metalness={0.8}
            isCollider={false}
          />
          <ArchitecturalBox
            position={[centerAlong - 0.35, yBase + height * 0.25, wallCoord + 0.05]}
            size={[0.32, 0.06, 0.015]}
            color={PALETTE.ironGrate}
            roughness={0.5}
            metalness={0.8}
            isCollider={false}
          />
          <ArchitecturalBox
            position={[centerAlong + 0.35, yBase + height * 0.45, wallCoord + 0.05]}
            size={[0.05, 0.20, 0.03]}
            color={PALETTE.ironGrate}
            roughness={0.5}
            metalness={0.8}
            isCollider={false}
          />
          {/* Dedicated Raycast Hitbox for Rear Service Exit */}
          <mesh position={[centerAlong, yBase + 1.20, wallCoord + 0.15]} userData={{ interactable: activeInteractableId }}>
            <boxGeometry args={[1.30, 2.50, 0.50]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
          </mesh>
        </group>
      )}
    </group>
  );
}

// ========================================================
// 4. ARCHITECTURAL WINDOW ASSEMBLIES
// ========================================================

interface WindowAssemblyProps {
  axis: "x" | "z";
  wallCoord: number;
  start: number;
  end: number;
  yBase: number;
  sillHeight: number;
  height: number;
  wallThickness?: number;
  panesX?: number;
  panesY?: number;
  interiorNormal?: number; // +1 or -1 facing into the room
}

/**
 * Authentic Victorian multi-pane sash window:
 * - Recessed wooden jamb liner lining the wall opening
 * - Projecting interior window sill (stool) extending past wall and jambs
 * - Apron molding directly beneath the sill
 * - Molded side and head casing framing the interior opening
 * - Double-hung sash frame with meeting rail
 * - Muntin bars dividing glass panes
 * - Semi-translucent glass pane
 */
function WindowAssembly({
  axis,
  wallCoord,
  start,
  end,
  yBase,
  sillHeight,
  height,
  wallThickness = 0.20,
  panesX = 2,
  panesY = 3,
  interiorNormal = 1,
}: WindowAssemblyProps) {
  const oStart = Math.min(start, end);
  const oEnd = Math.max(start, end);
  const width = oEnd - oStart;
  const centerAlong = (oStart + oEnd) / 2;
  const isXAxis = axis === "x";

  const sillElevY = yBase + sillHeight;
  const sillThick = 0.04;
  const sillProjection = 0.05;
  const sillHorn = 0.04; // extra length extending past casing

  const jambThick = 0.03;
  const casingWidth = 0.09;
  const casingProj = 0.02;

  // Interior face coordinate along thickness axis
  const interiorFaceCoord = wallCoord + (wallThickness / 2) * interiorNormal;

  // Window Sill (Stool)
  const sillPosZ = isXAxis
    ? interiorFaceCoord + (sillProjection / 2) * interiorNormal
    : centerAlong;
  const sillPosX = isXAxis
    ? centerAlong
    : interiorFaceCoord + (sillProjection / 2) * interiorNormal;

  const sillSize: [number, number, number] = isXAxis
    ? [width + (casingWidth + sillHorn) * 2, sillThick, wallThickness + sillProjection]
    : [wallThickness + sillProjection, sillThick, width + (casingWidth + sillHorn) * 2];

  // Apron trim under sill
  const apronPosZ = isXAxis ? interiorFaceCoord + (casingProj / 2) * interiorNormal : centerAlong;
  const apronPosX = isXAxis ? centerAlong : interiorFaceCoord + (casingProj / 2) * interiorNormal;
  const apronSize: [number, number, number] = isXAxis
    ? [width + casingWidth * 2, 0.07, casingProj]
    : [casingProj, 0.07, width + casingWidth * 2];

  // Side casing trim
  const lCasingPos: [number, number, number] = isXAxis
    ? [oStart - casingWidth / 2, sillElevY + height / 2, apronPosZ]
    : [apronPosX, sillElevY + height / 2, oStart - casingWidth / 2];
  const rCasingPos: [number, number, number] = isXAxis
    ? [oEnd + casingWidth / 2, sillElevY + height / 2, apronPosZ]
    : [apronPosX, sillElevY + height / 2, oEnd + casingWidth / 2];
  const headCasingPos: [number, number, number] = isXAxis
    ? [centerAlong, sillElevY + height + 0.05, apronPosZ]
    : [apronPosX, sillElevY + height + 0.05, centerAlong];

  const sideCasingSize: [number, number, number] = isXAxis
    ? [casingWidth, height + 0.04, casingProj]
    : [casingProj, height + 0.04, casingWidth];
  const headCasingSize: [number, number, number] = isXAxis
    ? [width + casingWidth * 2 + 0.06, 0.10, casingProj * 1.3]
    : [casingProj * 1.3, 0.10, width + casingWidth * 2 + 0.06];

  // Window Sash Frame
  const sashWidth = width - jambThick * 2;
  const sashHeight = height - jambThick * 2;
  const glassPosZ = isXAxis ? wallCoord : centerAlong;
  const glassPosX = isXAxis ? centerAlong : wallCoord;

  // Shared weathered window trim and authentic wet glass materials
  const windowTrimMat = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      color: PALETTE.woodTrimDark,
      roughness: 0.65,
      metalness: 0.05,
    });
    applyWindowFrameWeatheringShader(mat);
    return mat;
  }, []);

  const windowGlassMat = useMemo(() => {
    const mat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#3d3b32"),
      transmission: 0.15,
      roughness: 0.72,
      ior: 1.48,
      thickness: 0.015,
      clearcoat: 0.0,
      clearcoatRoughness: 0.6,
      specularIntensity: 0.25,
      transparent: true,
      opacity: 1.0,
      depthWrite: true,
      side: THREE.DoubleSide,
    });
    applyWindowRainShader(mat);
    return mat;
  }, []);

  const mergedTrimGeo = useMemo(() => {
    const geos: THREE.BufferGeometry[] = [];
    const addBox = (pos: [number, number, number], sz: [number, number, number]) => {
      const geo = new THREE.BoxGeometry(...sz);
      geo.translate(...pos);
      geos.push(geo);
    };

    addBox([sillPosX, sillElevY + sillThick / 2, sillPosZ], sillSize);
    addBox([apronPosX, sillElevY - 0.035, apronPosZ], apronSize);
    addBox(lCasingPos, sideCasingSize);
    addBox(rCasingPos, sideCasingSize);
    addBox(headCasingPos, headCasingSize);
    addBox(
      isXAxis
        ? [oStart + jambThick / 2, sillElevY + height / 2, wallCoord]
        : [wallCoord, sillElevY + height / 2, oStart + jambThick / 2],
      isXAxis
        ? [jambThick, height, wallThickness + 0.01]
        : [wallThickness + 0.01, height, jambThick]
    );
    addBox(
      isXAxis
        ? [oEnd - jambThick / 2, sillElevY + height / 2, wallCoord]
        : [wallCoord, sillElevY + height / 2, oEnd - jambThick / 2],
      isXAxis
        ? [jambThick, height, wallThickness + 0.01]
        : [wallThickness + 0.01, height, jambThick]
    );
    addBox(
      isXAxis
        ? [centerAlong, sillElevY + height - jambThick / 2, wallCoord]
        : [wallCoord, sillElevY + height - jambThick / 2, centerAlong],
      isXAxis
        ? [width - jambThick * 2, jambThick, wallThickness + 0.01]
        : [wallThickness + 0.01, jambThick, width - jambThick * 2]
    );
    addBox(
      [glassPosX, sillElevY + height / 2, glassPosZ],
      isXAxis ? [sashWidth, 0.04, 0.035] : [0.035, 0.04, sashWidth]
    );

    if (panesX > 1) {
      for (let i = 0; i < panesX - 1; i++) {
        const mFraction = (i + 1) / panesX;
        const mCoord = oStart + jambThick + sashWidth * mFraction;
        addBox(
          isXAxis
            ? [mCoord, sillElevY + height / 2, glassPosZ]
            : [glassPosX, sillElevY + height / 2, mCoord],
          isXAxis ? [0.02, sashHeight, 0.025] : [0.025, sashHeight, 0.02]
        );
      }
    }

    if (panesY > 1) {
      for (let j = 0; j < panesY - 1; j++) {
        const mFraction = (j + 1) / panesY;
        const mElev = sillElevY + jambThick + sashHeight * mFraction;
        addBox(
          [glassPosX, mElev, glassPosZ],
          isXAxis ? [sashWidth, 0.02, 0.025] : [0.025, 0.02, sashWidth]
        );
      }
    }

    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    return merged;
  }, [
    sillPosX, sillElevY, sillThick, sillPosZ, sillSize,
    apronPosX, apronPosZ, apronSize,
    lCasingPos, rCasingPos, headCasingPos, sideCasingSize, headCasingSize,
    isXAxis, oStart, oEnd, jambThick, height, wallCoord, wallThickness, centerAlong, width,
    glassPosX, glassPosZ, sashWidth, sashHeight, panesX, panesY
  ]);

  return (
    <group name={`window-assembly-${axis}-${centerAlong.toFixed(2)}`}>
      {mergedTrimGeo && (
        <mesh geometry={mergedTrimGeo} material={windowTrimMat} castShadow receiveShadow />
      )}
      {/* Realistic Wet Window Glass with Raindrops & Rivulets */}
      <mesh
        position={[glassPosX, sillElevY + height / 2, glassPosZ]}
        rotation={isXAxis ? [0, 0, 0] : [0, Math.PI / 2, 0]}
        material={windowGlassMat}
      >
        <planeGeometry args={[sashWidth, sashHeight]} />
      </mesh>
    </group>
  );
}


// ========================================================
// 4B. PARLOR WALLPAPER GEOMETRY & SHADER DEFINITIONS
// ========================================================

const PARLOR_WALLPAPER_TILE_SIZE = 0.65; // Authentic historical Victorian damask roll repeat (~65cm)

function getParlorWallS(worldX: number, worldZ: number, axis: "x" | "z", fixedCoord: number): number {
  if (axis === "x") {
    if (Math.abs(fixedCoord - 5.50) < 0.1) {
      // South Wall (running from X = -5.40 to X = -1.30)
      return worldX + 13.43;
    } else if (Math.abs(fixedCoord - 3.05) < 0.1) {
      // Corner Jog Wall (running from X = -1.30 to X = -0.89)
      return worldX + 15.88;
    } else {
      // Kitchen Partition Wall (running from X = -0.89 to X = -5.40 at Z = -2.53)
      return 19.68 - worldX;
    }
  } else {
    if (Math.abs(fixedCoord - (-5.40)) < 0.1) {
      // West Wall (running from Z = -2.53 to Z = 5.50)
      return worldZ + 2.53;
    } else if (Math.abs(fixedCoord - (-1.30)) < 0.1) {
      // Facade Return Wall (running from Z = 5.50 to Z = 3.05)
      return 17.63 - worldZ;
    } else {
      // Central Spine Wall (running from Z = 3.05 to Z = -2.53 at X = -0.89)
      return 18.04 - worldZ;
    }
  }
}

function applyParlorWallpaperShader(shader: THREE.WebGLProgramParametersWithUniforms) {
  shader.vertexShader = shader.vertexShader.replace(
    "void main() {",
    `
    varying vec3 vWallpaperWorldPos;
    varying vec3 vWallpaperWorldNormal;
    void main() {
    `
  );
  shader.vertexShader = shader.vertexShader.replace(
    "#include <uv_vertex>",
    `
    #include <uv_vertex>
    vWallpaperWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
    vWallpaperWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
    `
  );

  shader.fragmentShader = shader.fragmentShader.replace(
    "void main() {",
    `
    varying vec3 vWallpaperWorldPos;
    varying vec3 vWallpaperWorldNormal;

    float pwHash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float pwNoise2D(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = pwHash21(i);
      float b = pwHash21(i + vec2(1.0, 0.0));
      float c = pwHash21(i + vec2(0.0, 1.0));
      float d = pwHash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    float pwFbm2D(vec2 p) {
      float v = 0.0;
      v += 0.500 * pwNoise2D(p);
      v += 0.250 * pwNoise2D(p * 2.02 + vec2(1.7, 3.2));
      v += 0.125 * pwNoise2D(p * 4.05 + vec2(5.1, 7.8));
      v += 0.0625 * pwNoise2D(p * 8.11 + vec2(9.3, 11.4));
      return v / 0.9375;
    }

    void main() {
    `
  );

  // Roughness: Dry wallpaper has high matte roughness (0.88 - 0.95).
  // Active water trickles drop to 0.14, black mold is light-trapping 0.99.
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <roughnessmap_fragment>",
    `#include <roughnessmap_fragment>
    {
      float floorY = 0.60;
      float heightAboveFloor = max(0.0, vWallpaperWorldPos.y - floorY);
      float wallHoriz = abs(vWallpaperWorldNormal.x) > 0.5 ? vWallpaperWorldPos.z : vWallpaperWorldPos.x;

      roughnessFactor = clamp(roughnessFactor, 0.88, 0.95);

      // Water runoff trickles: active glistening moisture (0.14 - 0.22)
      float meander = pwNoise2D(vec2(heightAboveFloor * 2.2, wallHoriz * 1.1)) * 0.16;
      float streamField = pwFbm2D(vec2((wallHoriz + meander) * 3.8, heightAboveFloor * 0.45 + 14.2));
      float isLeakCluster = smoothstep(0.44, 0.72, pwNoise2D(vec2(wallHoriz * 0.65, 31.4)));
      float waterStream = smoothstep(0.66, 0.88, streamField) * isLeakCluster;
      roughnessFactor = mix(roughnessFactor, 0.14, waterStream * 0.88);

      // Saturated damp wallpaper along capillary wicking up to 1.25m
      float tideFbm = pwFbm2D(vec2(wallHoriz * 1.8, 8.4)) * 0.40 +
                      pwNoise2D(vec2(wallHoriz * 5.2, 19.1)) * 0.18;
      float wickingHeight = 0.65 + tideFbm;
      float dampGradient = 1.0 - smoothstep(0.0, wickingHeight, heightAboveFloor);
      roughnessFactor = mix(roughnessFactor, 0.30, dampGradient * 0.80);

      // Velvety black mold is high matte light-trapping (0.99)
      float moldFbm = pwFbm2D(vec2(wallHoriz * 3.2, heightAboveFloor * 2.0 + 23.5));
      float cornerDarkness = (1.0 - smoothstep(0.0, 0.75, heightAboveFloor)) * 0.85 + waterStream * 0.65;
      float blackMoldMask = smoothstep(0.38, 0.68, moldFbm * (cornerDarkness + 0.38));
      roughnessFactor = mix(roughnessFactor, 0.99, blackMoldMask);
    }`
  );

  // Diffuse: Capillary rising damp, water damage tide lines, non-uniform water streams,
  // velvety black mold, and olive-green/mustard mildew blooms.
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <map_fragment>",
    `
    #include <map_fragment>
    {
      vec3 wPos = vWallpaperWorldPos;
      float floorY = 0.60;
      float heightAboveFloor = max(0.0, wPos.y - floorY);
      float wallHoriz = abs(vWallpaperWorldNormal.x) > 0.5 ? wPos.z : wPos.x;

      // 1. Capillary rising damp with organic jagged tide lines up to 1.25m
      float tideFbm = pwFbm2D(vec2(wallHoriz * 1.8, 8.4)) * 0.40 +
                      pwNoise2D(vec2(wallHoriz * 5.2, 19.1)) * 0.18;
      float wickingHeight = 0.65 + tideFbm;
      float dampGradient = 1.0 - smoothstep(0.0, wickingHeight, heightAboveFloor);

      // Deep water stain absorption (diffuse drops by up to 75%)
      vec3 dampSoak = vec3(0.24, 0.20, 0.15);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * dampSoak, dampGradient * 0.90);

      // Rusty tea-colored water damage tide rings (two distinct evaporation tide halos)
      float tideRingDist1 = abs(heightAboveFloor - wickingHeight);
      float tideRingDist2 = abs(heightAboveFloor - (wickingHeight * 0.65));
      float tideHalo1 = smoothstep(0.10, 0.01, tideRingDist1) * smoothstep(0.15, 0.45, wickingHeight);
      float tideHalo2 = smoothstep(0.08, 0.01, tideRingDist2) * 0.55;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.28, 0.16, 0.08), (tideHalo1 + tideHalo2) * 0.75);

      // 2. Natural, Non-Uniform Water Runoff Channels (sparse, clustered, meandering)
      float isLeakCluster = smoothstep(0.44, 0.72, pwNoise2D(vec2(wallHoriz * 0.65, 31.4)));
      float meander = pwNoise2D(vec2(heightAboveFloor * 2.2, wallHoriz * 1.1)) * 0.16;
      float streamField = pwFbm2D(vec2((wallHoriz + meander) * 3.8, heightAboveFloor * 0.45 + 14.2));
      float waterStream = smoothstep(0.66, 0.88, streamField) * isLeakCluster;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.20, 0.16, 0.12), waterStream * 0.92);

      // 3. Substantial Mold, Mildew & Fungal Colonization
      // A. Velvety black mold (Stachybotrys) crawling up baseboard seams and corners
      float moldFbm = pwFbm2D(vec2(wallHoriz * 3.2, heightAboveFloor * 2.0 + 23.5));
      float cornerDarkness = (1.0 - smoothstep(0.0, 0.75, heightAboveFloor)) * 0.85 + waterStream * 0.65;
      float blackMoldMask = smoothstep(0.38, 0.68, moldFbm * (cornerDarkness + 0.38));
      vec3 blackMoldColor = vec3(0.025, 0.028, 0.020);
      diffuseColor.rgb = mix(diffuseColor.rgb, blackMoldColor, blackMoldMask * 0.96);

      // B. Olive-green / mustard mildew blooms (Cladosporium) spreading mid-wall up to 2.4m
      float mildewNoise = pwFbm2D(vec2(wallHoriz * 2.2 + 7.8, heightAboveFloor * 1.5 + 11.2));
      float mildewZone = smoothstep(0.20, 0.65, heightAboveFloor) * (1.0 - smoothstep(2.0, 3.1, heightAboveFloor));
      float mildewMask = smoothstep(0.46, 0.76, mildewNoise) * mildewZone;
      vec3 mildewColor = mix(vec3(0.10, 0.15, 0.06), vec3(0.18, 0.16, 0.05), mildewNoise);
      diffuseColor.rgb = mix(diffuseColor.rgb, mildewColor, mildewMask * 0.88);

      // C. Crusty pale salt efflorescence deposits along drying margins
      float saltNoise = pwNoise2D(vec2(wallHoriz * 18.0, heightAboveFloor * 12.0));
      float saltMask = smoothstep(0.52, 0.82, saltNoise) * smoothstep(0.02, 0.14, tideRingDist1) * (1.0 - smoothstep(0.14, 0.26, tideRingDist1));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.68, 0.65, 0.60), saltMask * 0.55);
    }
    `
  );

  // Suppress specular reflections on velvety black mold along baseboard seam
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <lights_fragment_end>",
    `#include <lights_fragment_end>
    {
      float floorY = 0.60;
      float heightAboveFloor = max(0.0, vWallpaperWorldPos.y - floorY);
      if (heightAboveFloor <= 0.65) {
        float baseSeam = 1.0 - smoothstep(0.0, 0.45, heightAboveFloor);
        #if defined( RE_IndirectSpecular )
          reflectedLight.directSpecular *= (1.0 - baseSeam * 0.85);
        #endif
      }
    }`
  );
}

// ========================================================
// 4C. PARLOR ARCHED SASH WINDOW
// ========================================================

function ParlorArchedWindowAssembly({
  wallCoord,
  start,
  end,
  yBase,
  sillHeight,
  height,
  wallThickness = 0.20,
  interiorNormal = -1,
}: {
  wallCoord: number;
  start: number;
  end: number;
  yBase: number;
  sillHeight: number;
  height: number;
  wallThickness?: number;
  interiorNormal?: number;
}) {
  const oStart = Math.min(start, end);
  const oEnd = Math.max(start, end);
  const width = oEnd - oStart;
  const center = (oStart + oEnd) / 2;
  const sillY = yBase + sillHeight;
  const innerFace = wallCoord + (wallThickness / 2) * interiorNormal;

  // The exterior reference is a broad, shallow segmental arch.
  // Keep the rectangular lower sash tall and let only the upper portion curve.
  const archRise = Math.min(0.62, width * 0.27);
  const springHeight = height - archRise;
  const halfChord = width / 2;
  const radius = (halfChord * halfChord + archRise * archRise) / (2 * archRise);
  const chordOffset = Math.sqrt(Math.max(0, radius * radius - halfChord * halfChord));
  // Keep the glazing nearly flush with the complete side frame so no wallpaper
  // slivers appear between the glass and the jambs.
  const sashInset = 0.026;
  const sashBottom = 0.055;
  // Pull the complete window assembly into the room so the interior casing
  // sits visibly proud of the wall instead of disappearing into the opening.
  const windowPull = 0.08;
  const glassZ = wallCoord + interiorNormal * (0.003 + windowPull);
  const frameZ = wallCoord + interiorNormal * (0.038 + windowPull);

  // Correct segmental-arch equation: the crown rises above the spring line.
  const archY = useCallback(
    (x: number) =>
      springHeight + Math.sqrt(Math.max(0, radius * radius - x * x)) - chordOffset,
    [springHeight, radius, chordOffset],
  );

  const glassPaneGeometries = useMemo(() => {
    const panes: THREE.ShapeGeometry[] = [];
    const left = -halfChord + sashInset;
    const right = halfChord - sashInset;
    const paneWidth = (right - left) / 6;

    // Six lower rectangular lights.
    for (let i = 0; i < 6; i += 1) {
      const x0 = left + i * paneWidth;
      const x1 = x0 + paneWidth;
      const shape = new THREE.Shape();
      shape.moveTo(x0, sashBottom);
      shape.lineTo(x1, sashBottom);
      shape.lineTo(x1, springHeight);
      shape.lineTo(x0, springHeight);
      shape.closePath();
      panes.push(new THREE.ShapeGeometry(shape));
    }

    // Six upper lights. Their top edges follow the same shallow exterior arch.
    for (let i = 0; i < 6; i += 1) {
      const x0 = left + i * paneWidth;
      const x1 = x0 + paneWidth;
      const shape = new THREE.Shape();
      shape.moveTo(x0, springHeight);
      shape.lineTo(x1, springHeight);
      for (let j = 0; j <= 10; j += 1) {
        const x = x1 - (j / 10) * (x1 - x0);
        shape.lineTo(x, archY(x));
      }
      shape.closePath();
      panes.push(new THREE.ShapeGeometry(shape));
    }

    // Give every pane UVs in the same window-wide coordinate system. The glass
    // texture therefore continues across the muntins instead of restarting at
    // 0..1 for every individual pane.
    const windowHeight = Math.max(0.001, height - sashBottom);
    const positionToUv = (geometry: THREE.BufferGeometry) => {
      const position = geometry.getAttribute("position") as THREE.BufferAttribute;
      const uv = new Float32Array(position.count * 2);
      for (let i = 0; i < position.count; i += 1) {
        const x = position.getX(i);
        const y = position.getY(i);
        uv[i * 2] = (x + halfChord) / width;
        uv[i * 2 + 1] = (y - sashBottom) / windowHeight;
      }
      geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      geometry.attributes.uv.needsUpdate = true;
    };
    panes.forEach(positionToUv);

    return panes;
  }, [halfChord, sashInset, sashBottom, springHeight, width, height, archY]);

  const wallInfillGeometry = useMemo(() => {
    // Fill the entire original rectangular wall opening except for the actual
    // arched window aperture. This lets the wallpaper continue seamlessly
    // around the new arch instead of exposing the old wall color.
    const outer = new THREE.Shape();
    outer.moveTo(-halfChord, 0);
    outer.lineTo(halfChord, 0);
    outer.lineTo(halfChord, height);
    outer.lineTo(-halfChord, height);
    outer.closePath();

    const aperture = new THREE.Path();
    const left = -halfChord + sashInset;
    const right = halfChord - sashInset;
    // Reverse winding so Three.js treats this as a hole in the wallpaper.
    aperture.moveTo(left, sashBottom);
    for (let i = 0; i <= 40; i += 1) {
      const x = left + (i / 40) * (right - left);
      aperture.lineTo(x, archY(x));
    }
    aperture.lineTo(right, sashBottom);
    aperture.closePath();
    outer.holes.push(aperture);

    const geo = new THREE.ShapeGeometry(outer);
    const pos = geo.getAttribute("position");
    const uv = geo.getAttribute("uv");

    for (let i = 0; i < pos.count; i += 1) {
      const lx = pos.getX(i);
      const ly = pos.getY(i);
      const worldX = interiorNormal === -1 ? center - lx : center + lx;
      const worldY = sillY + ly;
      const worldZ = 5.50; // South Wall

      const s = getParlorWallS(worldX, worldZ, "x", 5.50);
      uv.setXY(
        i,
        s / PARLOR_WALLPAPER_TILE_SIZE,
        (worldY - 0.60) / PARLOR_WALLPAPER_TILE_SIZE,
      );
    }
    uv.needsUpdate = true;
    return geo;
  }, [halfChord, sashInset, sashBottom, height, interiorNormal, center, sillY, archY]);


  const frameGeometry = useMemo(() => {
    // Refined interior casing: narrower and smoother than the previous heavy arc.
    // The glazing aperture itself remains unchanged.
    const outerHalf = halfChord + 0.045;
    const innerHalf = halfChord - 0.022;
    const bottom = 0.018;
    const innerBottom = sashBottom - 0.010;
    const outerRise = archRise + 0.045;
    const outerSpring = springHeight;
    const outerRadius = (outerHalf * outerHalf + outerRise * outerRise) / (2 * outerRise);
    const outerOffset = Math.sqrt(Math.max(0, outerRadius * outerRadius - outerHalf * outerHalf));
    const outerArchY = (x: number) =>
      outerSpring + Math.sqrt(Math.max(0, outerRadius * outerRadius - x * x)) - outerOffset;

    const shape = new THREE.Shape();
    shape.moveTo(-outerHalf, bottom);
    shape.lineTo(outerHalf, bottom);
    shape.lineTo(outerHalf, outerSpring);
    for (let i = 40; i >= 0; i -= 1) {
      const x = (i / 40) * outerHalf * 2 - outerHalf;
      shape.lineTo(x, outerArchY(x));
    }
    shape.closePath();

    const hole = new THREE.Path();
    hole.moveTo(-innerHalf, innerBottom);
    hole.lineTo(innerHalf, innerBottom);
    hole.lineTo(innerHalf, springHeight);
    for (let i = 40; i >= 0; i -= 1) {
      const x = (i / 40) * innerHalf * 2 - innerHalf;
      hole.lineTo(x, archY(x));
    }
    hole.closePath();
    shape.holes.push(hole);

    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: 0.055,
      bevelEnabled: true,
      bevelThickness: 0.0035,
      bevelSize: 0.0035,
      bevelSegments: 2,
      curveSegments: 32,
      steps: 1,
    });
    geometry.translate(0, 0, -0.0275);
    geometry.computeVertexNormals();
    return geometry;
  }, [halfChord, archRise, springHeight, sashBottom, archY]);

  const [wallpaperAlbedo, wallpaperNormal, wallpaperRoughness, wallpaperAO] = useTexture([
    WALLPAPER_ALBEDO,
    WALLPAPER_NORMAL,
    WALLPAPER_ROUGHNESS,
    WALLPAPER_AO,
  ]);

  const glassSourceTexture = useTexture(PARLOR_GLASS_TEXTURE);
  const glassMaterial = useMemo(() => {
    const map = glassSourceTexture.clone();
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.ClampToEdgeWrapping;
    map.wrapT = THREE.ClampToEdgeWrapping;
    map.anisotropy = 8;

    // The image is mapped once across the full window. Preserve its native
    // aspect ratio by cropping vertically to the window's wider aspect rather
    // than squeezing it into the window or restarting it in each pane.
    const windowAspect = width / Math.max(0.001, height - sashBottom);
    const repeatY = Math.min(1, PARLOR_GLASS_SOURCE_ASPECT / windowAspect);
    map.repeat.set(1, repeatY);
    map.offset.set(0, (1 - repeatY) * 0.5);
    map.needsUpdate = true;

    const mat = new THREE.MeshPhysicalMaterial({
      map,
      color: new THREE.Color("#3d3b32"),
      roughness: 0.72,
      metalness: 0,
      transmission: 0.15,
      ior: 1.48,
      thickness: 0.015,
      clearcoat: 0.0,
      clearcoatRoughness: 0.6,
      specularIntensity: 0.25,
      transparent: true,
      opacity: 1.0,
      depthWrite: true,
      side: THREE.DoubleSide,
    });
    applyWindowRainShader(mat);
    return mat;
  }, [glassSourceTexture, width, height, sashBottom]);

  const [windowWoodAlbedo, windowWoodNormal, windowWoodRoughness, windowWoodAO] = useTexture([
    WINDOW_DOOR_WOOD_ALBEDO,
    DARK_WOOD_NORMAL,
    DARK_WOOD_ROUGHNESS,
    DARK_WOOD_AO,
  ]);

  // One shared physical-space material keeps the grain direction and scale identical
  // across the arched casing, sill, sash bars, and all matching door frames.
  const windowWoodMaterial = useMemo(
    () => makePhysicalWoodMaterial(windowWoodAlbedo, windowWoodNormal, windowWoodRoughness, windowWoodAO),
    [windowWoodAlbedo, windowWoodNormal, windowWoodRoughness, windowWoodAO],
  );

  const windowInfillMaterial = useMemo(() => {
    const albedo = wallpaperAlbedo.clone();
    const normal = wallpaperNormal.clone();
    const roughness = wallpaperRoughness.clone();
    const ao = wallpaperAO.clone();
    [albedo, normal, roughness, ao].forEach((tex) => {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 8;
    });
    albedo.colorSpace = THREE.SRGBColorSpace;

    const material = new THREE.MeshStandardMaterial({
      map: albedo,
      normalMap: normal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughnessMap: roughness,
      roughness: 1.0,
      metalness: 0,
      aoMap: ao,
      aoMapIntensity: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      side: THREE.DoubleSide,
    });

    material.customProgramCacheKey = () => "parlor-aged-wallpaper-finish-v4";
    material.userData.isParlorWallpaper = true;
    material.onBeforeCompile = applyParlorWallpaperShader;

    return material;
  }, [wallpaperAlbedo, wallpaperNormal, wallpaperRoughness, wallpaperAO]);

  return (
    <group name="keeper-house-parlor-arched-window">
      {/* Fill the unused rectangular corners above the actual shallow arch. */}
      <mesh
        position={[center, sillY, innerFace + interiorNormal * 0.003]}
        geometry={wallInfillGeometry}
        rotation={[0, interiorNormal === -1 ? Math.PI : 0, 0]}
      >
        <primitive object={windowInfillMaterial} attach="material" />
      </mesh>

      {/* Individual dirty-glass lights. The supplied Texturelabs photographs are
          used directly as subtle surface/color variation so the abandoned window
          reads as old, imperfect glass instead of a flat gray pane. */}
      {glassPaneGeometries.map((geometry, index) => (
        <mesh
          key={`parlor-glass-pane-${index}`}
          position={[center, sillY, glassZ]}
          geometry={geometry}
          rotation={[0, interiorNormal === -1 ? Math.PI : 0, 0]}
        >
          <primitive object={glassMaterial} attach="material" />
        </mesh>
      ))}

      {/* Continuous interior sill, with a slight overlap into the wall so the
          junction reads as one built-in window assembly rather than a floating slab. */}
      <ArchitecturalBox
        position={[center, sillY + 0.042, innerFace + interiorNormal * (0.030 + windowPull)]}
        size={[width + 0.22, 0.055, wallThickness + 0.14]}
        material={windowWoodMaterial}
        isCollider={false}
      />
      <ArchitecturalBox
        position={[center, sillY - 0.025, innerFace + interiorNormal * (0.026 + windowPull)]}
        size={[width + 0.14, 0.085, 0.060]}
        material={windowWoodMaterial}
        isCollider={false}
      />

      {/* One continuous arched casing. The jambs and crescent are generated as a
          single beveled ring so there is no hard tube-to-jamb seam at the spring line. */}
      <mesh
        position={[center, sillY, frameZ]}
        geometry={frameGeometry}
        rotation={[0, interiorNormal === -1 ? Math.PI : 0, 0]}
        material={windowWoodMaterial}
        castShadow
        receiveShadow
      />

      {/* Meeting rail at the spring line, matching the exterior's lower sash. */}
      <ArchitecturalBox
        position={[center, sillY + springHeight, frameZ]}
        size={[width - 0.052, 0.055, 0.05]}
        material={windowWoodMaterial}
        isCollider={false}
      />

      {/* Six vertical lights. Each upper bar terminates naturally at the arch. */}
      {Array.from({ length: 5 }).map((_, i) => {
        const x = -halfChord + (width * (i + 1)) / 6;
        const top = archY(x);
        const barHeight = Math.max(0.12, top - sashBottom);
        return (
          <ArchitecturalBox
            key={`parlor-arch-vert-${i}`}
            position={[center + x, sillY + sashBottom + barHeight / 2, frameZ]}
            size={[0.028, barHeight, 0.045]}
            material={windowWoodMaterial}
            isCollider={false}
          />
        );
      })}

      {/* Lower sash divisions remain horizontal and rectangular. */}
      {[0.34, 0.67].map((fraction) => (
        <ArchitecturalBox
          key={`parlor-arch-horizontal-${fraction}`}
          position={[center, sillY + springHeight * fraction, frameZ]}
          size={[width - 0.052, 0.028, 0.045]}
          material={windowWoodMaterial}
          isCollider={false}
        />
      ))}

      {/* No separate rectangular head trim: the arched surround is the window's only upper casing. */}
    </group>
  );
}

// ========================================================
// 6. UPPER LANDING VICTORIAN BALUSTRADE & SLAB FASCIA
// ========================================================

function VictorianBalustrade() {
  const balusterSpacing = 0.14;

  // Balusters along South rail: X in [-0.75, 0.70] at Z = 0.00m
  const southBalusters = useMemo(() => {
    const list: number[] = [];
    for (let x = -0.68; x <= 0.63; x += balusterSpacing) {
      list.push(x);
    }
    return list;
  }, []);

  // Balusters along East rail: Z in [-4.06, 0.00] at X = 0.70m
  const eastBalusters = useMemo(() => {
    const list: number[] = [];
    for (let z = -3.95; z <= -0.10; z += balusterSpacing) {
      list.push(z);
    }
    return list;
  }, []);

  const balusterGeo = useMemo(() => {
    const geos: THREE.BufferGeometry[] = [];
    const addBaluster = (pos: [number, number, number]) => {
      const g = new THREE.BoxGeometry(0.038, 0.86, 0.038);
      g.translate(...pos);
      geos.push(g);
    };
    southBalusters.forEach((bx) => addBaluster([bx, 4.29, 0.00]));
    eastBalusters.forEach((bz) => addBaluster([0.70, 4.29, bz]));
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    return merged;
  }, [southBalusters, eastBalusters]);

  const balusterMat = useMemo(() => {
    return getArchitecturalMaterial(false, PALETTE.woodNewel, 0.55, 0, false, 1.0, THREE.FrontSide);
  }, []);

  return (
    <group name="victorian-upper-balustrade">
      {/* Landing Corner Post at [0.70, 4.325, 0.00] */}
      <ArchitecturalBox
        position={[0.70, 4.325, 0.00]}
        size={[0.12, 1.05, 0.12]}
        color={PALETTE.woodNewel}
        roughness={0.5}
        isCollider={true}
      />
      <ArchitecturalBox
        position={[0.70, 4.88, 0.00]}
        size={[0.15, 0.06, 0.15]}
        color={PALETTE.woodNewel}
        roughness={0.5}
        isCollider={false}
      />

      {/* Wall Termination Post at [-0.75, 4.325, 0.00] */}
      <ArchitecturalBox
        position={[-0.75, 4.325, 0.00]}
        size={[0.12, 1.05, 0.12]}
        color={PALETTE.woodNewel}
        roughness={0.5}
        isCollider={true}
      />

      {/* North Landing Post at [0.70, 4.325, -4.06] */}
      <ArchitecturalBox
        position={[0.70, 4.325, -4.06]}
        size={[0.12, 1.05, 0.12]}
        color={PALETTE.woodNewel}
        roughness={0.5}
        isCollider={true}
      />
      <ArchitecturalBox
        position={[0.70, 4.88, -4.06]}
        size={[0.15, 0.06, 0.15]}
        color={PALETTE.woodNewel}
        roughness={0.5}
        isCollider={false}
      />

      {/* Molded South Handrail (X in [-0.75, 0.70], center = -0.025) */}
      <ArchitecturalBox
        position={[-0.025, 4.75, 0.00]}
        size={[1.45, 0.06, 0.08]}
        color={PALETTE.woodHandrail}
        roughness={0.45}
        isCollider={false}
      />

      {/* Molded East Handrail (Z in [-4.06, 0.00], center = -2.03) */}
      <ArchitecturalBox
        position={[0.70, 4.75, -2.03]}
        size={[0.08, 0.06, 4.06]}
        color={PALETTE.woodHandrail}
        roughness={0.45}
        isCollider={false}
      />

      {/* Bottom Shoe Rails */}
      <ArchitecturalBox
        position={[-0.025, 3.83, 0.00]}
        size={[1.45, 0.04, 0.06]}
        color={PALETTE.woodNewel}
        roughness={0.55}
        isCollider={false}
      />
      <ArchitecturalBox
        position={[0.70, 3.83, -2.03]}
        size={[0.06, 0.04, 4.06]}
        color={PALETTE.woodNewel}
        roughness={0.55}
        isCollider={false}
      />

      {/* Turned Balusters */}
      {balusterGeo && (
        <mesh geometry={balusterGeo} material={balusterMat} castShadow={false} receiveShadow />
      )}

      {/* Second Floor Slab Edge Fascia Trim */}
      <ArchitecturalBox
        position={[-0.025, 3.725, -0.015]}
        size={[1.45, 0.15, 0.03]}
        color={PALETTE.woodFascia}
        roughness={0.55}
        isCollider={false}
      />
      <ArchitecturalBox
        position={[0.685, 3.725, -2.03]}
        size={[0.03, 0.15, 4.06]}
        color={PALETTE.woodFascia}
        roughness={0.55}
        isCollider={false}
      />

      {/* Invisible Safety Fall Colliders */}
      <mesh
        position={[-0.025, 4.275, 0.00]}
        userData={{
          stElmoCollider: true,
          stElmoCollision: true,
          stElmoColliderShape: "box",
          stElmoHalfX: 0.725,
          stElmoHalfY: 0.475,
          stElmoHalfZ: 0.05,
        }}
      >
        <boxGeometry args={[1.45, 0.95, 0.10]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>

      <mesh
        position={[0.70, 4.275, -2.03]}
        userData={{
          stElmoCollider: true,
          stElmoCollision: true,
          stElmoColliderShape: "box",
          stElmoHalfX: 0.05,
          stElmoHalfY: 0.475,
          stElmoHalfZ: 2.03,
        }}
      >
        <boxGeometry args={[0.10, 0.95, 4.06]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
    </group>
  );
}

// ========================================================
// 7. UNDER-STAIR FULLY-ENCLOSED ARCHITECTURAL CLOSET
// ========================================================

/**
 * Authentic Victorian fully-enclosed under-stairs closet:
 * - On the West: Sealed by the full-height solid spine wall (X = -0.82m)
 * - On the North: Sealed by the transverse wall at Z = -2.60m
 * - On the East (Hallway side): Beadboard wainscoting paneling from floor up to the stair stringer/soffit
 * - On the South: Sloped enclosed front spandrel wall with a paneled under-stair closet door
 * - Ceiling: Continuous finished wooden soffit beneath the treads sealing the underside
 * Zero floating slabs; all surfaces meet their bounding walls, floors, and ceilings!
 */
function UnderStairEnclosure() {
  return (
    <group name="under-stair-enclosure">
      {/* North Transverse Wall under Stairs at Z = -2.60m (non-colliding under-stair crawlspace wall) */}
      <ArchitecturalBox
        position={[-0.025, 1.64, -2.60]}
        size={[1.45, 2.08, 0.10]}
        color={PALETTE.wallHall}
        roughness={0.7}
        isCollider={false}
      />
    </group>
  );
}

// ========================================================
// 8. VICTORIAN FIREPLACE & CHIMNEY BREAST SURROUNDS
// ========================================================

function OldKitchenFireplaceStove() {
  const { scene } = useGLTF(OLD_FIREPLACE_GLB_PATH);
  const model = useMemo(() => scene.clone(true), [scene]);

  const sootGlassMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    color: "#12100d",
    roughness: 0.45,
    metalness: 0.1,
    transparent: true,
    opacity: 0.92,
    depthWrite: true,
    side: THREE.DoubleSide,
  }), []);

  useEffect(() => {
    model.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
        materials.forEach((material) => {
          if (material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshPhysicalMaterial) {
            material.transparent = false;
            material.opacity = 1;
            material.depthWrite = true;
            material.alphaTest = 0;
            applyStoveMoistureShader(material, { floorElevation: 0.60 });
          }
        });
      }
    });
  }, [model]);

  return (
    <group name="keeper-house-kitchen-old-fireplace-stove-group" position={[-4.7548, 1.08, -3.65]}>
      <primitive
        name="keeper-house-kitchen-old-fireplace-stove"
        object={model}
        position={[0, 0, 0]}
        rotation={[0, 0, 0]}
        scale={[0.48, 0.48, 0.48]}
      />
      {/* Solid matte black interior backplate completely sealing the firebox cavity */}
      <mesh position={[-0.10, 0.0, 0.0]}>
        <boxGeometry args={[0.08, 0.65, 0.72]} />
        <meshBasicMaterial color="#050505" />
      </mesh>
      {/* Soot-blackened, fire-grimed glass door */}
      <mesh position={[0.42, 0.02, 0.0]} rotation={[0, Math.PI / 2, 0]} material={sootGlassMaterial}>
        <planeGeometry args={[0.54, 0.44]} />
      </mesh>
    </group>
  );
}

function VictorianFireplaceSurround() {
  // Use the supplied brick maps directly instead of the GLTF's single UV set.
  // The chimney breast has very different face dimensions, so one 0-1 UV layout
  // stretches badly across the narrow side faces. Each box face gets its own
  // physically scaled material while using the exact supplied texture maps.
  const brickMaps = useTexture({
    diffuse: "/objects/case01/keeper_house_appliances/chimney_brick/textures/brick_wall_001_diffuse_1k.jpg",
    normal: "/objects/case01/keeper_house_appliances/chimney_brick/textures/brick_wall_001_nor_gl_1k.jpg",
    roughness: "/objects/case01/keeper_house_appliances/chimney_brick/textures/brick_wall_001_rough_1k.jpg",
  });

  const chimneyBrickMaterials = useMemo(() => {
    const makeMap = (source: THREE.Texture, repeatX: number, repeatY: number, colorSpace: THREE.ColorSpace) => {
      const map = source.clone();
      map.colorSpace = colorSpace;
      map.wrapS = THREE.RepeatWrapping;
      map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(Math.max(repeatX, 0.001), Math.max(repeatY, 0.001));
      map.anisotropy = 8;
      map.needsUpdate = true;
      return map;
    };

    const width = 0.50;
    const height = 3.05;
    const depth = 1.80;
    const tileSize = 2.0;

    // BoxGeometry material order: +X, -X, +Y, -Y, +Z, -Z.
    const faces: Array<[number, number]> = [
      [depth / tileSize, height / tileSize],
      [depth / tileSize, height / tileSize],
      [width / tileSize, depth / tileSize],
      [width / tileSize, depth / tileSize],
      [width / tileSize, height / tileSize],
      [width / tileSize, height / tileSize],
    ];

    return faces.map(([repeatX, repeatY]) => {
      const mat = new THREE.MeshStandardMaterial({
        map: makeMap(brickMaps.diffuse, repeatX, repeatY, THREE.SRGBColorSpace),
        normalMap: makeMap(brickMaps.normal, repeatX, repeatY, THREE.NoColorSpace),
        roughnessMap: makeMap(brickMaps.roughness, repeatX, repeatY, THREE.NoColorSpace),
        color: 0xffffff,
        roughness: 0.9,
        metalness: 0,
        transparent: false,
        opacity: 1,
        depthWrite: true,
        side: THREE.FrontSide,
      });
      mat.userData.useKeeperPOM = true;
      applyWallOrganicDecayShader(mat, { floorElevation: 0.60, isStone: true });
      return mat;
    });
  }, [brickMaps]);

  const rockMaps = useTexture(FIREPLACE_ROCK_TEXTURES);

  // Use the supplied rock material with face-by-face physical tiling so the
  // narrow mantel and hearth edges do not stretch the texture.
  const rockMaterial = useMemo(() => {
    // Keep the supplied rock texture, but repeat it consistently across every
    // mantel/hearth piece so the long faces do not stretch the texture.
    const configure = (source: THREE.Texture, colorSpace: THREE.ColorSpace) => {
      const map = source.clone();
      map.colorSpace = colorSpace;
      map.wrapS = THREE.RepeatWrapping;
      map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(3.0, 3.0);
      map.anisotropy = 8;
      map.needsUpdate = true;
      return map;
    };

    const mat = new THREE.MeshStandardMaterial({
      map: configure(rockMaps.albedo, THREE.SRGBColorSpace),
      normalMap: configure(rockMaps.normal, THREE.NoColorSpace),
      roughnessMap: configure(rockMaps.roughness, THREE.NoColorSpace),
      // Darken the supplied rock without replacing its texture.
      color: new THREE.Color(0x686158),
      roughness: 0.92,
      metalness: 0,
      transparent: false,
      opacity: 1,
      depthWrite: true,
      side: THREE.FrontSide,
    });
    mat.userData.useKeeperPOM = true;
    applyFloorWaterloggingShader(mat, { floorElevation: 0.60, isConcrete: true });
    return mat;
  }, [rockMaps]);


  return (
    <group name="victorian-fireplace-surround">
      {/* Ground Floor Chimney Breast Projection into Parlor */}
      <ArchitecturalBox
        position={[-5.15, 2.125, -3.65]}
        size={[0.50, 3.05, 1.80]}
        color={PALETTE.brickChimney}
        roughness={0.9}
        material={chimneyBrickMaterials}
        isCollider={true}
      />

      {/* Rounded stone hearth: physically separate from the stove and chimney to avoid z-fighting. */}
      <RoundedBox
        name="keeper-house-kitchen-fireplace-hearth-rock"
        args={[0.74, 0.08, 1.64]}
        radius={0.035}
        smoothness={4}
        position={[-4.75, 0.64, -3.65]}
        castShadow
        receiveShadow
      >
        <primitive object={rockMaterial} attach="material" />
      </RoundedBox>

      {/* Second Floor Bedroom Fireplace */}
      <ArchitecturalBox
        position={[-5.15, 5.35, -3.65]}
        size={[0.50, 3.10, 1.80]}
        color={PALETTE.brickChimney}
        roughness={0.9}
        isCollider={true}
      />
      <ArchitecturalBox
        position={[-4.75, 3.815, -3.65]}
        size={[0.60, 0.03, 1.30]}
        color={PALETTE.slateHearth}
        roughness={0.4}
        isCollider={false}
      />
      <ArchitecturalBox
        position={[-5.25, 4.30, -3.65]}
        size={[0.25, 0.85, 0.75]}
        color={PALETTE.brickFirebox}
        roughness={0.95}
        isCollider={false}
      />
      <ArchitecturalBox
        position={[-4.86, 4.88, -3.65]}
        size={[0.14, 0.05, 1.45]}
        color={PALETTE.woodTrimDark}
        roughness={0.55}
        isCollider={false}
      />
    </group>
  );
}

// ========================================================
// 9. AUTHORITATIVE GRAND STAIRCASE (wooden_stairs_5_mb.glb)
// ========================================================

/**
 * Victorian residential wooden staircase loaded from wooden_stairs_5_mb.glb.
 * - Width: 1.40m (centered at X = 0.00, spans X in [-0.70, 0.70])
 * - Rise: Ground Floor (Y = 0.60m) to Second Floor (Y = 3.80m) = 3.20m
 * - Run: Z = 0.80m (bottom) to Z = -4.06m (top) = 4.86m
 *
 * Left wall clearance:
 *   Spine wall placed at X = -0.82m (face at X = -0.75m), leaving 5cm of clean
 *   clearance for the left stringer, balusters, and newel posts!
 *
 * Smooth walking collision:
 *   18 individual discrete step floor colliders + continuous inclined collision floor ramp.
 */
function GrandStaircase() {
  const fbx = useFBX(STAIRS_FBX_PATH);
  const { clonedScene } = useMemo(() => {
    const clone = fbx.clone(true);
    const box = new THREE.Box3().setFromObject(fbx);
    const size = new THREE.Vector3();
    box.getSize(size);
    // Authentic Victorian dark walnut & mahogany finishes for stairs.fbx
    const treadMat = new THREE.MeshStandardMaterial({
      color: PALETTE.woodStairs, // #3c2a1a
      roughness: 0.60,
      metalness: 0.05,
    });
    applyFloorWaterloggingShader(treadMat, { floorElevation: 0.60 });

    const railMat = new THREE.MeshStandardMaterial({
      color: PALETTE.woodHandrail, // #2e1f13
      roughness: 0.35,
      metalness: 0.08,
    });
    applyPacificMoisturePass(railMat, { absorption: 0.88, sheenRoughness: 0.60 });

    const newelMat = new THREE.MeshStandardMaterial({
      color: PALETTE.woodNewel, // #3d2b1c
      roughness: 0.38,
      metalness: 0.06,
    });
    applyWallOrganicDecayShader(newelMat, { floorElevation: 0.60, isWoodTimber: true });

    const balusterMat = new THREE.MeshStandardMaterial({
      color: "#463323",
      roughness: 0.55,
      metalness: 0.04,
    });
    applyWallOrganicDecayShader(balusterMat, { floorElevation: 0.60, isWoodTimber: true });

    const stringerMat = new THREE.MeshStandardMaterial({
      color: PALETTE.woodStairs, // #3c2a1a
      roughness: 0.65,
      metalness: 0.04,
    });
    applyWallOrganicDecayShader(stringerMat, { floorElevation: 0.60, isWoodTimber: true });

    clone.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        node.castShadow = true;
        node.receiveShadow = true;
        const name = (node.name || "").toLowerCase();
        if (
          name.includes("outershell_002") ||
          name.includes("difference_002") ||
          name.includes("difference_003") ||
          name.includes("lathed_form_001") ||
          name.includes("newel") ||
          name.includes("-b-a_002") ||
          name.includes("-b-a_003")
        ) {
          node.material = newelMat;
        } else if (
          name.includes("handrail") ||
          name.includes("-b-a") ||
          name.includes("lathed") ||
          name.includes("difference_01") ||
          name.includes("difference_02")
        ) {
          node.material = railMat;
        } else if (name.includes("group70") || name.includes("group61") || name.includes("baluster")) {
          node.material = balusterMat;
          // Thin interior baluster rods are occluded by the massive continuous handrail directly above them.
          // Disabling castShadow here saves ~80 shadow map draw calls every frame without perceptible visual difference.
          node.castShadow = false;
        } else if (
          name.includes("tread") ||
          name.includes("group_0") ||
          name.includes("difference_001") ||
          name.includes("-b_001") ||
          name.includes("-a_001")
        ) {
          node.material = treadMat;
        } else {
          node.material = stringerMat;
        }
      }
    });
    return { clonedScene: clone };
  }, [fbx]);

  const stepsCount = 18;
  const startZ = 0.80;
  const endZ = -4.06;
  const startY = 0.60;
  const endY = 3.80;
  const treadWidth = 1.45;
  const treadCenterX = -0.025;

  const totalRun = startZ - endZ; // 4.86m
  const totalRise = endY - startY; // 3.20m
  const stepRun = totalRun / stepsCount; // 0.27m
  const stepRise = totalRise / stepsCount; // 0.1778m

  const steps = useMemo(() => {
    const list = [];
    for (let i = 0; i < stepsCount; i++) {
      const stepTopY = startY + (i + 1) * stepRise;
      const stepCenterZ = startZ - (i + 0.5) * stepRun;
      const boxCenterY = stepTopY - stepRise / 2;
      list.push({ boxCenterY, stepCenterZ, index: i });
    }
    return list;
  }, [startY, startZ, stepsCount, stepRise, stepRun]);

  // stairs.fbx exact alignment & scaling:
  // - Width: raw span from left edge (-650.67mm) to inner right stringer (+338.35mm) is 989.02mm.
  //   Target span = 1.45m (from spine wall X = -0.75m to separating wall X = +0.70m).
  //   scaleWidth = 1.45 / 989.02 = 0.0014660978
  //   stairModelX = -0.75 - (-650.67283) * scaleWidth = 0.203945m
  //   Result: Left edge is exactly at X = -0.75m; inner right stringer is exactly at X = +0.70m!
  // - Rise: raw lowest vertex is at +82.9575mm; raw top landing tread is at +2708.8174mm.
  //   Raw rise span = 2625.8598mm.
  //   Target rise = 3.20m (from ground floor Y = 0.60m to upper floor Y = 3.80m).
  //   scaleRise = 3.20 / 2625.8598 = 0.0012186485
  //   stairModelY = 0.60 - 82.9575 * scaleRise = 0.498904m
  //   Result: Bottom step touches floor at Y = 0.60m; top landing tread is flush at Y = 3.80m!
  // - Run: raw Z run = 3282.5355mm -> target 4.86m => scaleRun = 4.86 / 3282.5355 = 0.00148056
  const scaleWidth = 1.45 / 989.02;     // 0.00146610
  const scaleRise = 3.20 / 2625.8598;   // 0.00121865
  const scaleRun = 4.86 / 3282.5355;    // 0.00148056
  const stairModelX = 0.203945;
  const stairModelY = 0.498904;
  const stairModelZ = -1.63;

  return (
    <group name="keeper-house-grand-staircase">
      {/* Authored Victorian wooden staircase FBX model */}
      <group
        position={[stairModelX, stairModelY, stairModelZ]}
        rotation={[0, 0, 0]}
        scale={[scaleWidth, scaleRise, scaleRun]}
      >
        <primitive object={clonedScene} />
      </group>

      {/* Discrete physical floor collision steps */}
      {steps.map((s) => {
        const stepTopY = startY + (s.index + 1) * stepRise;
        return (
          <mesh
            key={`stair-step-floor-${s.index}`}
            position={[treadCenterX, s.boxCenterY, s.stepCenterZ]}
            userData={{
              stElmoFloor: true,
              stElmoColliderFloor: true,
              stElmoStairStep: true,
              stElmoStairTopY: stepTopY,
              stElmoHalfX: treadWidth / 2,
              stElmoHalfY: stepRise / 2,
              stElmoHalfZ: (stepRun + 0.04) / 2,
            }}
          >
            <boxGeometry args={[treadWidth, stepRise, stepRun + 0.04]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
          </mesh>
        );
      })}

      {/* Continuous inclined collision ramp under/aligned with treads for butter-smooth slope walking */}
      <group position={[treadCenterX, (startY + endY) / 2, (startZ + endZ) / 2]} rotation={[0.582, 0, 0]}>
        <mesh
          userData={{
            stElmoFloor: true,
            stElmoColliderFloor: true,
            stElmoStairStep: true,
            stElmoStairTopY: startY + 0.42,
            stElmoHalfX: treadWidth / 2,
            stElmoHalfY: 0.05,
            stElmoHalfZ: 5.82 / 2,
          }}
        >
          <boxGeometry args={[treadWidth, 0.10, 5.82]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      </group>
    </group>
  );
}

// ========================================================
// 9B. ATTIC STOREY & CENTRAL BELVEDERE (THIRD FLOOR, Y = 7.00m)
// ========================================================

/**
 * Authentic Victorian Attic & Belvedere Storey matching OldHouse.glb exterior:
 * - Direct walkable access via the Attic Staircase (X in [0.75, 1.65], Z from -4.30 to -0.90)
 * - Walkable floor elevation: Y = 7.00m (top of second-floor ceiling slab)
 * - Central Belvedere / Lantern Tower Room (X in [-0.75, 2.20], Z in [-1.20, 3.05]):
 *     360-degree observation windows (Y = 8.70 to 9.90m), pyramidal vaulted ceiling
 *     peaking at Y = 11.20m, brass telescope on mahogany tripod, hanging storm lantern
 * - West Attic Wing (X in [-5.50, -0.75], Z in [-7.10, 5.60]):
 *     South Studio with south gable window & easel; North Trunk Room with north gable window,
 *     steamer trunks, maritime crates, and continuing brick chimney
 *     Gable roof ridge at X = -3.125m (Y = 10.20m) with exposed timber rafters & collar ties
 * - East Attic Wing (X in [2.20, 4.60], Z in [-7.10, -2.60]):
 *     Keeper's Workshop & Chart Loft with east gable window, carpentry bench, navigation charts
 *     Transverse gable roof ridge at Z = -4.85m (Y = 9.80m)
 */
function AtticAndBelvedereStorey({ floorTextures }: { floorTextures?: { albedo: THREE.Texture; normal: THREE.Texture; roughness: THREE.Texture; ao: THREE.Texture } } = {}) {
  // --------------------------------------------------------
  // A. ATTIC HATCH & LOWERED LADDER PARAMETERS
  // --------------------------------------------------------
  // Located in the room behind the grand staircase (X in [0.80, 1.70], Z in [-5.15, -4.25])
  // Ladder top at hatch south rim: [1.25, 6.96, -4.30]
  // Ladder base on 2nd floor: [1.25, 3.80, -5.10]
  // Rise = 3.16m, Run = 0.80m, Angle ~ 75.8 deg
  const ladderRungs = useMemo(() => {
    const numRungs = 14;
    return Array.from({ length: numRungs }, (_, i) => {
      const t = (i + 0.5) / numRungs;
      const y = 3.80 + t * 3.16;
      const z = -5.10 + t * 0.80;
      return { index: i, y, z };
    });
  }, []);

  // West Attic Timber Collar Ties (spaced cleanly away from all doorways and portals)
  const westCollarTieZ = [-5.5, -2.0, 2.3, 4.5];
  const { camera } = useThree();
  const atticRef = useRef<THREE.Group>(null);

  useFrame(() => {
    if (atticRef.current) {
      // Third storey & belvedere are above Y=6.90m, completely occluded by the 2nd floor ceiling
      // when the player is exploring the ground floor (Y < 3.15m).
      const isAtticVisible = camera.position.y >= 3.15;
      if (atticRef.current.visible !== isAtticVisible) {
        atticRef.current.visible = isAtticVisible;
      }
    }
  });

  return (
    <group ref={atticRef} name="keeper-house-attic-and-belvedere">
      {/* ====================================================
          1. ATTIC CEILING HATCH & LOWERED LADDER ASSEMBLY
             Hatch cutout: X in [0.75, 1.75], Z in [-5.25, -4.15]
             Ladder: From [1.25, 3.80, -5.10] to [1.25, 6.96, -4.30]
          ==================================================== */}
      <group name="attic-hatch-and-ladder">
        {/* --- 2nd Floor Ceiling Molded Casing around Hatch (Y = 6.90m) --- */}
        <ArchitecturalBox position={[1.25, 6.90, -5.25]} size={[1.08, 0.06, 0.08]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
        <ArchitecturalBox position={[1.25, 6.90, -4.15]} size={[1.08, 0.06, 0.08]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
        <ArchitecturalBox position={[0.75, 6.90, -4.70]} size={[0.08, 0.06, 1.18]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
        <ArchitecturalBox position={[1.75, 6.90, -4.70]} size={[0.08, 0.06, 1.18]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />

        {/* --- Attic Floor Raised Curb / Coaming (Elevation Y = 7.00 to 7.06m) --- */}
        <ArchitecturalBox position={[1.25, 7.03, -5.25]} size={[1.06, 0.06, 0.06]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
        <ArchitecturalBox position={[0.75, 7.03, -4.70]} size={[0.06, 0.06, 1.16]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
        <ArchitecturalBox position={[1.75, 7.03, -4.70]} size={[0.06, 0.06, 1.16]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />

        {/* --- Hinged Beadboard Trapdoor propped open against North wall --- */}
        <group position={[1.25, 7.02, -5.25]} rotation={[-1.25, 0, 0]}>
          <ArchitecturalBox position={[0, 0.44, 0.02]} size={[0.88, 0.88, 0.035]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={false} />
          {/* Iron Strap Hinges */}
          <ArchitecturalBox position={[-0.28, 0.35, 0.04]} size={[0.06, 0.65, 0.01]} color={PALETTE.ironGrate} roughness={0.5} isCollider={false} />
          <ArchitecturalBox position={[0.28, 0.35, 0.04]} size={[0.06, 0.65, 0.01]} color={PALETTE.ironGrate} roughness={0.5} isCollider={false} />
          {/* Brass Latch Ring */}
          <ArchitecturalBox position={[0, 0.80, 0.045]} size={[0.08, 0.08, 0.02]} color={PALETTE.metalBrass} roughness={0.35} metalness={0.7} isCollider={false} />
        </group>

        {/* --- Lowered Sturdy Wooden Loft Ladder --- */}
        {/* Left Stringer (X = 0.995m) */}
        <group position={[0.995, 5.38, -4.70]} rotation={[-1.322, 0, 0]}>
          <ArchitecturalBox position={[0, 0, 0]} size={[0.05, 0.10, 3.26]} color={PALETTE.woodStairs} roughness={0.6} isCollider={false} />
        </group>
        {/* Right Stringer (X = 1.505m) */}
        <group position={[1.505, 5.38, -4.70]} rotation={[-1.322, 0, 0]}>
          <ArchitecturalBox position={[0, 0, 0]} size={[0.05, 0.10, 3.26]} color={PALETTE.woodStairs} roughness={0.6} isCollider={false} />
        </group>

        {/* 14 Turned Oak Rungs & Step Colliders */}
        {ladderRungs.map((r) => (
          <group key={`attic-ladder-rung-${r.index}`}>
            {/* Visual Oak Rung */}
            <ArchitecturalBox
              position={[1.25, r.y, r.z]}
              size={[0.46, 0.036, 0.055]}
              color={PALETTE.woodStairs}
              roughness={0.55}
              isCollider={false}
            />
            {/* Discrete Walkable Floor Collider for climbing */}
            <mesh
              position={[1.25, r.y - 0.02, r.z]}
              userData={{
                stElmoFloor: true,
                stElmoColliderFloor: true,
                stElmoStairStep: true,
                stElmoHalfX: 0.28,
                stElmoHalfY: 0.113,
                stElmoHalfZ: 0.10,
              }}
            >
              <boxGeometry args={[0.56, 0.226, 0.20]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
            </mesh>
          </group>
        ))}

        {/* Continuous inclined ramp collider for seamless slope climbing */}
        <group position={[1.25, 5.38, -4.70]} rotation={[-1.322, 0, 0]}>
          <mesh
            userData={{
              stElmoFloor: true,
              stElmoColliderFloor: true,
              stElmoStairStep: true,
              stElmoHalfX: 0.28,
              stElmoHalfY: 0.04,
              stElmoHalfZ: 3.26 / 2,
            }}
          >
            <boxGeometry args={[0.56, 0.08, 3.26]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
          </mesh>
        </group>

        {/* Dual Upper Polished Brass Boarding / Grab Rails extending into Attic (to Y = 7.95m) */}
        <ArchitecturalBox position={[0.995, 7.45, -4.30]} size={[0.04, 0.90, 0.04]} color={PALETTE.metalBrass} roughness={0.3} metalness={0.8} isCollider={false} />
        <ArchitecturalBox position={[1.505, 7.45, -4.30]} size={[0.04, 0.90, 0.04]} color={PALETTE.metalBrass} roughness={0.3} metalness={0.8} isCollider={false} />
        {/* Curved brass grab arches */}
        <ArchitecturalBox position={[0.995, 7.92, -4.35]} size={[0.04, 0.04, 0.14]} color={PALETTE.metalBrass} roughness={0.3} metalness={0.8} isCollider={false} />
        <ArchitecturalBox position={[1.505, 7.92, -4.35]} size={[0.04, 0.04, 0.14]} color={PALETTE.metalBrass} roughness={0.3} metalness={0.8} isCollider={false} />

        {/* --- 2nd Floor Interactable Prompt Box ("[E] Climb to Attic") --- */}
        <mesh
          position={[1.25, 4.80, -4.70]}
          userData={{
            interactable: "attic-ladder-ascend",
            stElmoRaycastInteractive: true,
            stElmoInteractable: "attic-ladder-ascend",
          }}
        >
          <boxGeometry args={[1.00, 2.20, 1.10]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>

        {/* --- Attic Floor Interactable Prompt Box ("[E] Descend to 2nd Floor") --- */}
        <mesh
          position={[1.25, 7.30, -4.40]}
          userData={{
            interactable: "attic-ladder-descend",
            stElmoRaycastInteractive: true,
            stElmoInteractable: "attic-ladder-descend",
          }}
        >
          <boxGeometry args={[1.00, 1.00, 0.80]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      </group>

      {/* Ladder area on second floor and attic landing */}

      {/* ====================================================
          2. THIRD FLOOR WALKABLE FLOOR SLABS (Top Y = 7.00m, Thickness = 0.06m: Y in [6.94, 7.00m])
             Cleanly separated from 2nd floor ceiling (Y in [6.90, 6.94m]) -> ZERO Z-FIGHTING!
          ==================================================== */}
      {/* West Attic Floor (Studio & Trunk Room): X in [-5.50, -0.75], Z in [-7.10, 5.60] */}
      <ArchitecturalBox position={[-3.125, 6.97, -0.75]} size={[4.75, 0.06, 12.70]} color={PALETTE.floorPine} roughness={0.65} floorTextures={floorTextures} isFloor={true} />
      {/* West Attic Bow Alcove Floor Extension: X in [-4.80, -2.20], Z in [5.60, 6.30] */}
      <ArchitecturalBox position={[-3.50, 6.97, 5.95]} size={[2.60, 0.06, 0.70]} color={PALETTE.floorPine} roughness={0.65} floorTextures={floorTextures} isFloor={true} />
      {/* East Attic Workshop Floor: X in [2.20, 4.50], Z in [-7.10, -2.60] */}
      <ArchitecturalBox position={[3.35, 6.97, -4.85]} size={[2.30, 0.06, 4.50]} color={PALETTE.floorPine} roughness={0.65} floorTextures={floorTextures} isFloor={true} />
      {/* Central Belvedere Floor: X in [-0.75, 2.20], Z in [-0.90, 3.05] */}
      <ArchitecturalBox position={[0.725, 6.97, 1.075]} size={[2.95, 0.06, 3.95]} color={PALETTE.floorPine} roughness={0.65} floorTextures={floorTextures} isFloor={true} />

      {/* FULL-HEIGHT WEST ENTRANCE THRESHOLD (Connecting Belvedere into Painting Room): X in [-0.95, -0.55], Z in [0.25, 1.55] */}
      <ArchitecturalBox position={[-0.75, 6.97, 0.90]} size={[0.40, 0.06, 1.30]} color={PALETTE.woodThreshold} roughness={0.65} isFloor={true} />

      {/* EAST WORKSHOP ENTRANCE THRESHOLD: X in [2.10, 2.30], Z in [-4.00, -2.85] */}
      <ArchitecturalBox position={[2.20, 6.97, -3.425]} size={[0.20, 0.06, 1.15]} color={PALETTE.woodThreshold} roughness={0.65} isFloor={true} />

      {/* TRUNK ROOM ENTRANCE THRESHOLD: X in [-0.85, -0.65], Z in [-4.00, -2.80] */}
      <ArchitecturalBox position={[-0.75, 6.97, -3.40]} size={[0.20, 0.06, 1.20]} color={PALETTE.woodThreshold} roughness={0.65} isFloor={true} />

      {/* CENTRAL ATTIC LANDING & HALLWAY FLOOR (Surrounding Hatch Opening at X in [0.75, 1.75], Z in [-5.25, -4.15]) */}
      {/* Slab 1 (West of hatch, full corridor length): X in [-0.75, 0.75], Z in [-7.10, -0.90] */}
      <ArchitecturalBox position={[0.00, 6.97, -4.00]} size={[1.50, 0.06, 6.20]} color={PALETTE.floorPine} roughness={0.65} floorTextures={floorTextures} isFloor={true} />
      {/* Slab 2 (South of hatch): X in [0.75, 2.20], Z in [-4.15, -0.90] */}
      <ArchitecturalBox position={[1.475, 6.97, -2.525]} size={[1.45, 0.06, 3.25]} color={PALETTE.floorPine} roughness={0.65} floorTextures={floorTextures} isFloor={true} />
      {/* Slab 3 (East of hatch): X in [1.75, 2.20], Z in [-5.25, -4.15] */}
      <ArchitecturalBox position={[1.975, 6.97, -4.70]} size={[0.45, 0.06, 1.10]} color={PALETTE.floorPine} roughness={0.65} floorTextures={floorTextures} isFloor={true} />
      {/* Slab 4 (North of hatch to exterior wall): X in [0.75, 2.20], Z in [-7.10, -5.25] */}
      <ArchitecturalBox position={[1.475, 6.97, -6.175]} size={[1.45, 0.06, 1.85]} color={PALETTE.floorPine} roughness={0.65} floorTextures={floorTextures} isFloor={true} />

      {/* ====================================================
          3. WEST ATTIC WING (Studio & Maritime Trunk Room)
          ==================================================== */}
      {/* West Knee Wall (Y = 7.00 to 7.80m, full length along west side: Z in [-7.10, 5.50]) */}
      <ArchitecturalBox position={[-5.40, 7.40, -0.80]} size={[0.18, 0.80, 12.65]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={true} />
      {/* West Knee Wall Eaves Top Plate (Seals knee wall cleanly into roof underside, zero gap!) */}
      <ArchitecturalBox position={[-5.38, 7.80, -0.80]} size={[0.18, 0.12, 12.65]} color={PALETTE.timberBeams} roughness={0.7} isCollider={false} />

      {/* East Wall Top Plate along X = -0.75m (Seals East roof pitch cleanly into East wall, zero gap!) */}
      <ArchitecturalBox position={[-0.75, 9.53, -0.80]} size={[0.18, 0.10, 12.65]} color={PALETTE.timberBeams} roughness={0.7} isCollider={false} />

      {/* East Solid Wall in Painting Studio (South of Belvedere: Z in [3.05, 5.50], Y = 7.00 to 9.55m) */}
      <ArchitecturalBox position={[-0.75, 8.275, 4.275]} size={[0.18, 2.55, 2.45]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={true} />
      <ArchitecturalBox position={[-0.73, 7.09, 4.275]} size={[0.04, 0.18, 2.45]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      <ArchitecturalBox position={[-0.73, 9.50, 4.275]} size={[0.04, 0.08, 2.45]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />

      {/* Partition Wall separating South Studio and North Trunk Room (Z = -0.80m, X in [-5.40, -0.75]) */}
      {/* West of doorway: X in [-5.40, -3.65] (Y = 7.00 to 9.60m) */}
      <ArchitecturalBox position={[-4.525, 8.20, -0.80]} size={[1.75, 2.40, 0.18]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={true} />
      <ArchitecturalBox position={[-4.525, 9.50, -0.80]} size={[1.75, 0.20, 0.18]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={false} />
      {/* Angled timber trim sealing partition wall to West roof pitch */}
      <group position={[-4.525, 8.705, -0.80]} rotation={[0, 0, 0.8016]}>
        <ArchitecturalBox position={[0, 0, 0]} size={[2.45, 0.14, 0.22]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      </group>

      {/* East of doorway: X in [-2.60, -0.75] (Y = 7.00 to 9.60m) */}
      <ArchitecturalBox position={[-1.675, 8.20, -0.80]} size={[1.85, 2.40, 0.18]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={true} />
      <ArchitecturalBox position={[-1.675, 9.50, -0.80]} size={[1.85, 0.20, 0.18]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={false} />
      {/* East angled infill wall completely sealing partition to East roof pitch */}
      <group position={[-1.675, 9.77, -0.80]} rotation={[0, 0, -0.2475]}>
        <ArchitecturalBox position={[-0.10, -0.22, 0]} size={[2.20, 0.55, 0.18]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={false} />
        <ArchitecturalBox position={[-0.05, 0, 0]} size={[2.10, 0.14, 0.22]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      </group>

      {/* Doorway Header Lintel at Y = 9.43m (Opening is 1.05m wide x 2.36m high: X in [-3.65, -2.60]) */}
      <ArchitecturalBox position={[-3.125, 9.43, -0.80]} size={[1.15, 0.14, 0.18]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={false} />
      {/* Upper Gable Partition Wall up to Ridge (Y = 9.50 to 10.35m) sealing the two rooms completely */}
      <ArchitecturalBox position={[-3.125, 9.925, -0.80]} size={[1.20, 0.85, 0.18]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={false} />
      {/* Door Casing Trim (2.36m opening height, comfortably accommodating player) */}
      <ArchitecturalBox position={[-3.65, 8.18, -0.80]} size={[0.08, 2.36, 0.22]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      <ArchitecturalBox position={[-2.60, 8.18, -0.80]} size={[0.08, 2.36, 0.22]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      <ArchitecturalBox position={[-3.125, 9.40, -0.80]} size={[1.25, 0.08, 0.22]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      {/* Door Hardwood Threshold */}
      <ArchitecturalBox position={[-3.125, 6.97, -0.80]} size={[1.05, 0.06, 0.22]} color={PALETTE.woodThreshold} roughness={0.65} isFloor={true} />

      {/* South Gable End Wall (Z = 5.50m) - 100% Watertight Gable Construction */}
      {/* Full width lower wall below knee line (Y = 7.00 to 7.80m) */}
      <ArchitecturalBox position={[-3.075, 7.40, 5.50]} size={[4.65, 0.80, 0.20]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      {/* Flanking wall West of window (Y = 7.80 to 9.60m) */}
      <ArchitecturalBox position={[-4.525, 8.70, 5.50]} size={[1.75, 1.80, 0.20]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      {/* Flanking wall East of window (Y = 7.80 to 9.60m) */}
      <ArchitecturalBox position={[-1.675, 8.70, 5.50]} size={[1.85, 1.80, 0.20]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      {/* East gable angled infill wall completely sealing to East roof pitch */}
      <group position={[-1.675, 9.77, 5.50]} rotation={[0, 0, -0.2475]}>
        <ArchitecturalBox position={[-0.10, -0.22, 0]} size={[2.20, 0.55, 0.20]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      </group>
      {/* Above window lintel up to gable apex (Y = 9.15 to 10.35m) */}
      <ArchitecturalBox position={[-3.125, 9.65, 5.50]} size={[1.15, 1.00, 0.20]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      <ArchitecturalBox position={[-3.125, 10.22, 5.50]} size={[1.30, 0.30, 0.22]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      {/* Interior Gable Verge Boards sealing walls to roof pitches completely */}
      <group position={[-4.2625, 8.975, 5.50]} rotation={[0, 0, 0.8016]}>
        <ArchitecturalBox position={[0, 0, 0]} size={[3.32, 0.16, 0.22]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      </group>
      <group position={[-1.9375, 9.825, 5.50]} rotation={[0, 0, -0.2475]}>
        <ArchitecturalBox position={[-0.05, 0, 0]} size={[2.60, 0.16, 0.22]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      </group>
      {/* South Gable Window (Centered at X = -3.125m, Y = 8.45m) */}
      <ArchitecturalBox position={[-3.125, 7.80, 5.50]} size={[1.15, 0.04, 0.24]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <ArchitecturalBox position={[-3.65, 8.45, 5.50]} size={[0.06, 1.30, 0.22]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <ArchitecturalBox position={[-2.60, 8.45, 5.50]} size={[0.06, 1.30, 0.22]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <ArchitecturalBox position={[-3.125, 9.12, 5.50]} size={[1.15, 0.06, 0.22]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <mesh position={[-3.125, 8.45, 5.50]}>
        <boxGeometry args={[1.00, 1.30, 0.02]} />
        <meshStandardMaterial color={PALETTE.glassWindow} transparent opacity={0.4} roughness={0.15} />
      </mesh>

      {/* North Gable End Wall (Z = -7.10m) - 100% Watertight Gable Construction */}
      {/* Full width lower wall below knee line (Y = 7.00 to 7.80m) */}
      <ArchitecturalBox position={[-3.075, 7.40, -7.10]} size={[4.65, 0.80, 0.20]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      {/* Flanking wall West of window (Y = 7.80 to 9.60m) */}
      <ArchitecturalBox position={[-4.525, 8.70, -7.10]} size={[1.75, 1.80, 0.20]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      {/* Flanking wall East of window (Y = 7.80 to 9.60m) */}
      <ArchitecturalBox position={[-1.675, 8.70, -7.10]} size={[1.85, 1.80, 0.20]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      {/* East gable angled infill wall completely sealing to East roof pitch */}
      <group position={[-1.675, 9.77, -7.10]} rotation={[0, 0, -0.2475]}>
        <ArchitecturalBox position={[-0.10, -0.22, 0]} size={[2.20, 0.55, 0.20]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      </group>
      {/* Above window lintel up to gable apex (Y = 9.15 to 10.35m) */}
      <ArchitecturalBox position={[-3.125, 9.65, -7.10]} size={[1.15, 1.00, 0.20]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      <ArchitecturalBox position={[-3.125, 10.22, -7.10]} size={[1.30, 0.30, 0.22]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      {/* Interior Gable Verge Boards sealing walls to roof pitches completely */}
      <group position={[-4.2625, 8.975, -7.10]} rotation={[0, 0, 0.8016]}>
        <ArchitecturalBox position={[0, 0, 0]} size={[3.32, 0.16, 0.22]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      </group>
      <group position={[-1.9375, 9.825, -7.10]} rotation={[0, 0, -0.2475]}>
        <ArchitecturalBox position={[-0.05, 0, 0]} size={[2.60, 0.16, 0.22]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      </group>
      {/* North Gable Window (Centered at X = -3.125m, Y = 8.45m) */}
      <ArchitecturalBox position={[-3.125, 7.80, -7.10]} size={[1.15, 0.04, 0.24]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <ArchitecturalBox position={[-3.65, 8.45, -7.10]} size={[0.06, 1.30, 0.22]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <ArchitecturalBox position={[-2.60, 8.45, -7.10]} size={[0.06, 1.30, 0.22]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <ArchitecturalBox position={[-3.125, 9.12, -7.10]} size={[1.15, 0.06, 0.22]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <mesh position={[-3.125, 8.45, -7.10]}>
        <boxGeometry args={[1.00, 1.30, 0.02]} />
        <meshStandardMaterial color={PALETTE.glassWindow} transparent opacity={0.4} roughness={0.15} />
      </mesh>

      {/* Sloping Ceiling Pitches (West Wing Gable Roof - Seamless connection to walls & zero doorway obstructions) */}
      {/* West Pitch: spans from knee wall at X = -5.40 (Y = 7.80m) to ridge at X = -3.125 (Y = 10.15m) */}
      <group position={[-4.2625, 8.975, -0.80]} rotation={[0, 0, 0.8016]}>
        <mesh>
          <boxGeometry args={[3.30, 0.10, 12.65]} />
          <meshStandardMaterial color={PALETTE.ceiling} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* East Pitch: spans from ridge at X = -3.125 (Y = 10.15m) to East wall at X = -0.75 (Y = 9.50m) */}
      {/* Meets East wall at Y = 9.50m, completely above all doorway headers (Y = 9.20m) and casings (Y = 9.45m)! */}
      <group position={[-1.9375, 9.825, -0.80]} rotation={[0, 0, -0.2475]}>
        <mesh>
          <boxGeometry args={[2.48, 0.10, 12.65]} />
          <meshStandardMaterial color={PALETTE.ceiling} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* Heavy Timber Framing (Longitudinal Ridge Beam, Collar Ties & King Posts) */}
      <ArchitecturalBox position={[-3.125, 10.12, -0.80]} size={[0.22, 0.22, 12.65]} color={PALETTE.timberBeams} roughness={0.7} isCollider={false} />
      {westCollarTieZ.map((cz, i) => (
        <group key={`west-truss-${i}`}>
          {/* Sloping West Rafter running down to West knee wall */}
          <group position={[-4.2625, 8.975, cz]} rotation={[0, 0, 0.8016]}>
            <ArchitecturalBox position={[0, 0, 0]} size={[3.32, 0.12, 0.12]} color={PALETTE.timberBeams} roughness={0.7} isCollider={false} />
          </group>
          {/* Sloping East Rafter running down to East wall plate */}
          <group position={[-1.9375, 9.825, cz]} rotation={[0, 0, -0.2475]}>
            <ArchitecturalBox position={[0, 0, 0]} size={[2.50, 0.12, 0.12]} color={PALETTE.timberBeams} roughness={0.7} isCollider={false} />
          </group>
          {/* Horizontal Collar Tie spanning from West pitch into East wall (reaches both sides!) */}
          <ArchitecturalBox position={[-2.25, 9.65, cz]} size={[3.10, 0.12, 0.12]} color={PALETTE.timberBeams} roughness={0.7} isCollider={false} />
          {/* Vertical King Post to Ridge */}
          <ArchitecturalBox position={[-3.125, 9.89, cz]} size={[0.12, 0.38, 0.12]} color={PALETTE.timberBeams} roughness={0.7} isCollider={false} />
        </group>
      ))}

      {/* Continuing Brick Chimney Breast through Attic */}
      <ArchitecturalBox position={[-5.15, 8.75, -3.65]} size={[0.50, 3.50, 1.80]} color={PALETTE.brickChimney} roughness={0.9} isCollider={true} />

      {/* West Attic Furnishings & Narrative Props */}
      {/* Studio: Artist's Easel & Canvas facing north */}
      <group position={[-3.125, 7.00, 3.80]}>
        <ArchitecturalBox position={[0, 0.90, 0]} size={[0.06, 1.80, 0.06]} color={PALETTE.woodNewel} roughness={0.6} isCollider={false} />
        <ArchitecturalBox position={[-0.30, 0.80, 0.15]} size={[0.04, 1.60, 0.04]} color={PALETTE.woodNewel} roughness={0.6} isCollider={false} />
        <ArchitecturalBox position={[0.30, 0.80, 0.15]} size={[0.04, 1.60, 0.04]} color={PALETTE.woodNewel} roughness={0.6} isCollider={false} />
        {/* Canvas on Easel */}
        <ArchitecturalBox position={[0, 1.15, 0.18]} size={[0.90, 0.70, 0.03]} color="#e5dec9" roughness={0.9} isCollider={false} />
      </group>
      {/* Studio: Drafting / Work Table */}
      <ArchitecturalBox position={[-4.40, 7.36, 2.20]} size={[0.80, 0.72, 1.40]} color={PALETTE.woodDoor} roughness={0.6} isCollider={true} />
      {/* Warm Oil Desk Lamp on Studio Table */}
      <ArchitecturalBox position={[-4.40, 7.76, 2.20]} size={[0.12, 0.18, 0.12]} color={PALETTE.metalBrass} roughness={0.4} isCollider={false} />

      {/* Trunk Room: Vintage Sea Chests & Steamer Trunks */}
      <ArchitecturalBox position={[-2.20, 7.25, -5.20]} size={[0.60, 0.50, 1.10]} color="#4a3625" roughness={0.6} isCollider={true} />
      <ArchitecturalBox position={[-4.20, 7.25, -6.00]} size={[0.65, 0.50, 1.20]} color="#36281e" roughness={0.6} isCollider={true} />
      {/* Maritime Shipping Crates Stacked */}
      <ArchitecturalBox position={[-2.00, 7.30, -3.20]} size={[0.70, 0.60, 0.70]} color="#68553f" roughness={0.8} isCollider={true} />
      <ArchitecturalBox position={[-2.00, 7.80, -3.20]} size={[0.55, 0.40, 0.55]} color="#5a4835" roughness={0.8} isCollider={false} />

      {/* ====================================================
          4. EAST ATTIC WING (Keeper's Workshop & Chart Loft)
             X in [2.20, 4.50], Z in [-7.00, -2.70]
          ==================================================== */}
      {/* Exterior North Wall (Z = -7.00m, Y = 7.00 to 9.50m - Watertight connection to ceiling) */}
      <ArchitecturalBox position={[3.35, 8.25, -7.00]} size={[2.30, 2.50, 0.18]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={true} />
      <ArchitecturalBox position={[3.35, 9.45, -7.00]} size={[2.30, 0.10, 0.22]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      <ArchitecturalBox position={[3.35, 7.09, -6.98]} size={[2.30, 0.18, 0.04]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />

      {/* Exterior South Wall (Z = -2.70m, Y = 7.00 to 9.50m - Watertight connection to ceiling) */}
      <ArchitecturalBox position={[3.35, 8.25, -2.70]} size={[2.30, 2.50, 0.18]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={true} />
      <ArchitecturalBox position={[3.35, 9.45, -2.70]} size={[2.30, 0.10, 0.22]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      <ArchitecturalBox position={[3.35, 7.09, -2.72]} size={[2.30, 0.18, 0.04]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />

      {/* West Partition Wall with Central Hallway (X = 2.20m, Z in [-7.10, -0.90]) */}
      {/* North section: Z in [-7.10, -4.00] (Y = 7.00 to 9.50m) */}
      <ArchitecturalBox position={[2.20, 8.25, -5.55]} size={[0.18, 2.50, 3.10]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={true} />
      {/* Doorway Header Lintel at Y = 9.43m (Opening is 1.15m wide x 2.36m high: Z in [-4.00, -2.85]) */}
      <ArchitecturalBox position={[2.20, 9.43, -3.425]} size={[0.18, 0.14, 1.15]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={false} />
      {/* South section: Z in [-2.85, -0.90] (Y = 7.00 to 9.50m) */}
      <ArchitecturalBox position={[2.20, 8.25, -1.875]} size={[0.18, 2.50, 1.95]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      <ArchitecturalBox position={[2.18, 7.50, -1.875]} size={[0.04, 1.00, 1.95]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={false} />
      <ArchitecturalBox position={[2.18, 7.09, -1.875]} size={[0.04, 0.18, 1.95]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />

      {/* Molded Casing Trim around Workshop Doorway (2.36m opening height, comfortably accommodating player) */}
      <ArchitecturalBox position={[2.20, 8.18, -4.00]} size={[0.22, 2.36, 0.08]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      <ArchitecturalBox position={[2.20, 8.18, -2.85]} size={[0.22, 2.36, 0.08]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      <ArchitecturalBox position={[2.20, 9.40, -3.425]} size={[0.22, 0.08, 1.25]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />

      {/* East Gable Wall (X = 4.50m, Z in [-7.00, -2.70]) - 100% Solid & Airtight */}
      {/* Below window sill (Y = 7.00 to 7.80m) */}
      <ArchitecturalBox position={[4.50, 7.40, -4.85]} size={[0.20, 0.80, 4.30]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      {/* Flanking walls North and South of window (Y = 7.80 to 9.50m) */}
      <ArchitecturalBox position={[4.50, 8.65, -6.2125]} size={[0.20, 1.70, 1.575]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      <ArchitecturalBox position={[4.50, 8.65, -3.4875]} size={[0.20, 1.70, 1.575]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      {/* Lintel infill above window casing up to ceiling (Y = 9.18 to 9.50m) */}
      <ArchitecturalBox position={[4.50, 9.34, -4.85]} size={[0.20, 0.32, 1.15]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      {/* Above ceiling up into gable apex (Y = 9.50 to 9.80m) */}
      <ArchitecturalBox position={[4.50, 9.65, -4.85]} size={[0.20, 0.30, 2.00]} color={PALETTE.wallAtticPlaster} roughness={0.85} isCollider={true} />
      {/* East Gable Window (Centered at Z = -4.85m, Y = 8.45m) */}
      <ArchitecturalBox position={[4.50, 7.80, -4.85]} size={[0.24, 0.04, 1.15]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <ArchitecturalBox position={[4.50, 8.45, -5.38]} size={[0.22, 1.30, 0.06]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <ArchitecturalBox position={[4.50, 8.45, -4.32]} size={[0.22, 1.30, 0.06]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <ArchitecturalBox position={[4.50, 9.12, -4.85]} size={[0.22, 0.06, 1.15]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <mesh position={[4.50, 8.45, -4.85]}>
        <boxGeometry args={[0.02, 1.30, 1.00]} />
        <meshStandardMaterial color={PALETTE.glassWindow} transparent opacity={0.4} roughness={0.15} />
      </mesh>


      {/* Workshop Continuous Flat Timbered Ceiling at Y = 9.50m (Seamlessly flush with hallway ceiling, 100% airtight!) */}
      <group position={[3.35, 9.50, -4.85]}>
        <mesh>
          <boxGeometry args={[2.30, 0.10, 4.30]} />
          <meshStandardMaterial color={PALETTE.ceiling} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* Exposed Heavy Timber Ceiling Cross-Ties (Y = 9.43m - spanning from West wall to East wall) */}
      {[-6.30, -5.40, -4.50, -3.60, -2.85].map((bz, i) => (
        <ArchitecturalBox key={`east-ceiling-beam-${i}`} position={[3.35, 9.43, bz]} size={[2.28, 0.12, 0.12]} color={PALETTE.timberBeams} roughness={0.7} isCollider={false} />
      ))}
      {/* Central Longitudinal Ridge Tie Beam (reaches North and South walls) */}
      <ArchitecturalBox position={[3.35, 9.42, -4.85]} size={[0.12, 0.12, 4.30]} color={PALETTE.timberBeams} roughness={0.7} isCollider={false} />

      {/* Workshop Furnishings */}
      {/* Heavy Carpenter's Workbench with Vise against North Wall */}
      <ArchitecturalBox position={[3.35, 7.42, -6.60]} size={[1.80, 0.74, 0.60]} color="#503d2b" roughness={0.7} isCollider={true} />
      <ArchitecturalBox position={[2.65, 7.82, -6.60]} size={[0.14, 0.12, 0.22]} color={PALETTE.ironGrate} roughness={0.6} isCollider={false} />
      {/* Navigation Chart Drafting Table against South Wall (walkway completely unobstructed!) */}
      <ArchitecturalBox position={[3.80, 7.42, -3.05]} size={[1.10, 0.74, 0.50]} color="#584430" roughness={0.7} isCollider={true} />
      {/* Rolled Coastal Navigation Charts */}
      <ArchitecturalBox position={[3.80, 7.81, -3.05]} size={[0.75, 0.04, 0.35]} color="#ded5be" roughness={0.8} isCollider={false} />

      {/* ====================================================
          5. FULLY ENCLOSED CENTRAL ATTIC LANDING & HALLWAY
             Spans X in [-0.75, 2.20], Z in [-7.10, -0.90]
             Authentic Victorian timbered corridor connecting ladder hatch,
             Belvedere, East Workshop, and North Trunk Room.
             Full solid exterior wall at North end (Z = -7.10m) with north sea-view window!
          ==================================================== */}
      {/* North End Exterior Wall at Z = -7.10m (Seals corridor to the exterior of the house all the way to ceiling Y = 9.50m!) */}
      <ArchitecturalBox position={[0.725, 8.25, -7.10]} size={[2.95, 2.50, 0.20]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={true} />
      <ArchitecturalBox position={[0.725, 7.09, -7.08]} size={[2.95, 0.18, 0.04]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      <ArchitecturalBox position={[0.725, 9.45, -7.08]} size={[2.95, 0.10, 0.06]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      {/* North Hallway Window (Centered at X = 0.725m, Y = 8.45m) */}
      <ArchitecturalBox position={[0.725, 7.80, -7.10]} size={[1.15, 0.04, 0.24]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <ArchitecturalBox position={[0.15, 8.45, -7.10]} size={[0.06, 1.30, 0.22]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <ArchitecturalBox position={[1.30, 8.45, -7.10]} size={[0.06, 1.30, 0.22]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <ArchitecturalBox position={[0.725, 9.12, -7.10]} size={[1.15, 0.06, 0.22]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <mesh position={[0.725, 8.45, -7.10]}>
        <boxGeometry args={[1.00, 1.30, 0.02]} />
        <meshStandardMaterial color={PALETTE.glassWindow} transparent opacity={0.4} roughness={0.15} />
      </mesh>

      {/* West Partition Wall & Doorway into Maritime Trunk Room: X = -0.75m, Z in [-0.90, -7.10] */}
      {/* South wall section: Z in [-0.90, -2.80] (Y = 7.00 to 9.50m) */}
      <ArchitecturalBox position={[-0.75, 8.25, -1.85]} size={[0.18, 2.50, 1.90]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={true} />
      {/* North wall section: Z in [-4.00, -7.10] (Y = 7.00 to 9.50m) */}
      <ArchitecturalBox position={[-0.75, 8.25, -5.55]} size={[0.18, 2.50, 3.10]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={true} />
      {/* Doorway Header Lintel at Y = 9.43m (Opening is 1.20m wide x 2.36m high: Z in [-4.00, -2.80]!) */}
      <ArchitecturalBox position={[-0.75, 9.43, -3.40]} size={[0.18, 0.14, 1.20]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={false} />
      {/* Molded Casing Trim around Trunk Room Doorway (2.36m opening height, comfortably accommodating player) */}
      <ArchitecturalBox position={[-0.75, 8.18, -4.00]} size={[0.22, 2.36, 0.08]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      <ArchitecturalBox position={[-0.75, 8.18, -2.80]} size={[0.22, 2.36, 0.08]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      <ArchitecturalBox position={[-0.75, 9.40, -3.40]} size={[0.22, 0.08, 1.36]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />

      {/* Continuous Hallway Ceiling at Y = 9.50m (Seals from Z = -0.90 all the way to -7.10m, perfectly flush with Workshop ceiling!) */}
      <group position={[0.725, 9.50, -4.00]}>
        <mesh>
          <boxGeometry args={[2.95, 0.10, 6.20]} />
          <meshStandardMaterial color={PALETTE.ceiling} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      </group>
      {/* Exposed Ceiling Timber Cross-Ties (Y = 9.43m - spanning from West wall to East wall) */}
      {[-1.60, -2.50, -3.40, -4.30, -5.20, -6.10, -7.00].map((bz, i) => (
        <ArchitecturalBox key={`landing-beam-${i}`} position={[0.725, 9.43, bz]} size={[2.93, 0.12, 0.12]} color={PALETTE.timberBeams} roughness={0.7} isCollider={false} />
      ))}
      {/* Central Longitudinal Corridor Tie Beam */}
      <ArchitecturalBox position={[0.725, 9.42, -4.00]} size={[0.12, 0.12, 6.20]} color={PALETTE.timberBeams} roughness={0.7} isCollider={false} />

      {/* Hallway Sconces (unlit fixtures preserved) */}
      <ArchitecturalBox position={[2.14, 8.35, -2.10]} size={[0.10, 0.18, 0.10]} color={PALETTE.metalBrass} roughness={0.35} metalness={0.7} isCollider={false} />
      <ArchitecturalBox position={[-0.69, 8.35, -4.70]} size={[0.10, 0.18, 0.10]} color={PALETTE.metalBrass} roughness={0.35} metalness={0.7} isCollider={false} />
      <ArchitecturalBox position={[0.725, 8.80, -6.90]} size={[0.18, 0.10, 0.10]} color={PALETTE.metalBrass} roughness={0.35} metalness={0.7} isCollider={false} />

      {/* ====================================================
          6. CENTRAL BELVEDERE / LANTERN TOWER ROOM (Cupola)
          ==================================================== */}
      {/* Lower Wainscot Walls (Y = 7.00 to 7.85m, height = 0.85m) */}
      <ArchitecturalBox position={[0.725, 7.425, 3.05]} size={[2.95, 0.85, 0.18]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={true} />
      <ArchitecturalBox position={[2.20, 7.425, 1.075]} size={[0.18, 0.85, 3.95]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={true} />

      {/* North Wall: West section (X in [-0.75, 0.05]): FULL-HEIGHT SOLID WALL (Y = 7.00 to 10.30m!) */}
      <ArchitecturalBox position={[-0.35, 8.65, -0.90]} size={[0.80, 3.30, 0.18]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={true} />
      {/* Wainscot chair rail trim at Y = 7.85m */}
      <ArchitecturalBox position={[-0.35, 7.85, -0.90]} size={[0.80, 0.05, 0.22]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />

      {/* North Wall: East section (X in [0.05, 2.20]) is the GRAND OPEN PORTAL into Central Hallway */}
      <ArchitecturalBox position={[1.125, 9.50, -0.90]} size={[2.15, 0.14, 0.18]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      {/* Wall infill above header lintel up to tower ceiling: Y = 9.57 to 10.30m */}
      <ArchitecturalBox position={[1.125, 9.935, -0.90]} size={[2.15, 0.73, 0.18]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={false} />
      <ArchitecturalBox position={[0.05, 8.25, -0.90]} size={[0.14, 2.50, 0.14]} color={PALETTE.timberBeams} roughness={0.6} isCollider={false} />
      <ArchitecturalBox position={[2.20, 8.25, -0.90]} size={[0.14, 2.50, 0.14]} color={PALETTE.timberBeams} roughness={0.6} isCollider={false} />

      {/* West Wall Flanking the GRAND FULL-HEIGHT ENTRANCE into the Painting Room */}
      {/* South section: Z in [1.55, 3.05]: FULL-HEIGHT SOLID WALL (Y = 7.00 to 10.30m) */}
      <ArchitecturalBox position={[-0.75, 8.65, 2.30]} size={[0.18, 3.30, 1.50]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={true} />
      <ArchitecturalBox position={[-0.75, 7.85, 2.30]} size={[0.22, 0.05, 1.50]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      {/* Vintage Brass Maritime Barometer on Paneled Wall */}
      <ArchitecturalBox position={[-0.64, 8.85, 2.30]} size={[0.06, 0.35, 0.35]} color={PALETTE.metalBrass} roughness={0.3} metalness={0.7} isCollider={false} />
      {/* North section: Z in [-0.90, 0.25]: FULL-HEIGHT SOLID WALL (Y = 7.00 to 10.30m!) */}
      <ArchitecturalBox position={[-0.75, 8.65, -0.325]} size={[0.18, 3.30, 1.15]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={true} />
      {/* Chair rail trim at Y = 7.85m */}
      <ArchitecturalBox position={[-0.75, 7.85, -0.325]} size={[0.22, 0.05, 1.15]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />

      {/* GRAND VICTORIAN PORTAL into Painting Room (Width = 1.30m, Height = 2.36m, Y = 7.00 to 9.36m clear opening) */}
      {/* Left & Right Fluted Walnut Pilaster Casings (2.36m height, comfortably accommodating player) */}
      <ArchitecturalBox position={[-0.75, 8.18, 0.25]} size={[0.22, 2.36, 0.12]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <ArchitecturalBox position={[-0.75, 8.18, 1.55]} size={[0.22, 2.36, 0.12]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      {/* Projecting Molded Architrave Header above Doorway at Y = 9.42m */}
      <ArchitecturalBox position={[-0.75, 9.42, 0.90]} size={[0.24, 0.12, 1.55]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      {/* Wall infill above header lintel up to tower ceiling: Y = 9.48 to 10.30m */}
      <ArchitecturalBox position={[-0.75, 9.89, 0.90]} size={[0.18, 0.82, 1.30]} color={PALETTE.wallAtticBoard} roughness={0.7} isCollider={false} />

      {/* 4 Heavy Timber Belvedere Tower Cornerposts (Y = 7.85 to 10.30m) */}
      <ArchitecturalBox position={[-0.75, 9.075, -0.90]} size={[0.20, 2.45, 0.20]} color={PALETTE.timberBeams} roughness={0.6} isCollider={true} />
      <ArchitecturalBox position={[-0.75, 9.075, 3.05]} size={[0.20, 2.45, 0.20]} color={PALETTE.timberBeams} roughness={0.6} isCollider={true} />
      <ArchitecturalBox position={[2.20, 9.075, 3.05]} size={[0.20, 2.45, 0.20]} color={PALETTE.timberBeams} roughness={0.6} isCollider={true} />
      <ArchitecturalBox position={[2.20, 9.075, -0.90]} size={[0.20, 2.45, 0.20]} color={PALETTE.timberBeams} roughness={0.6} isCollider={true} />

      {/* Observation Windows (Y = 7.85 to 9.70m) */}
      {/* South Observation Window (facing front lawns & entrance path) */}
      <ArchitecturalBox position={[0.725, 7.85, 3.05]} size={[2.75, 0.05, 0.22]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <ArchitecturalBox position={[0.725, 9.70, 3.05]} size={[2.75, 0.06, 0.22]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <mesh position={[0.725, 8.775, 3.05]}>
        <boxGeometry args={[2.75, 1.80, 0.02]} />
        <meshStandardMaterial color={PALETTE.glassWindow} transparent opacity={0.35} roughness={0.15} />
      </mesh>
      {[-0.2, 0.725, 1.65].map((mx, i) => (
        <ArchitecturalBox key={`belv-muntin-s-${i}`} position={[mx, 8.775, 3.05]} size={[0.04, 1.80, 0.06]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      ))}

      {/* East Observation Window (facing Atlantic Ocean & Rocky Shoreline) */}
      <ArchitecturalBox position={[2.20, 7.85, 1.075]} size={[0.22, 0.05, 3.95]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <ArchitecturalBox position={[2.20, 9.70, 1.075]} size={[0.22, 0.06, 3.95]} color={PALETTE.woodTrimDark} roughness={0.55} isCollider={false} />
      <mesh position={[2.20, 8.775, 1.075]}>
        <boxGeometry args={[0.02, 1.80, 3.95]} />
        <meshStandardMaterial color={PALETTE.glassWindow} transparent opacity={0.35} roughness={0.15} />
      </mesh>
      {[-0.1, 1.075, 2.25].map((mz, i) => (
        <ArchitecturalBox key={`belv-muntin-e-${i}`} position={[2.20, 8.775, mz]} size={[0.06, 1.80, 0.04]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      ))}

      {/* Upper Entablature / Frieze (Y = 9.70 to 10.30m) */}
      <ArchitecturalBox position={[0.725, 10.00, 3.05]} size={[3.15, 0.60, 0.22]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      <ArchitecturalBox position={[0.725, 10.00, -0.90]} size={[3.15, 0.60, 0.22]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      <ArchitecturalBox position={[2.20, 10.00, 1.075]} size={[0.22, 0.60, 4.15]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />
      <ArchitecturalBox position={[-0.75, 10.00, 1.075]} size={[0.22, 0.60, 4.15]} color={PALETTE.woodTrimDark} roughness={0.6} isCollider={false} />

      {/* Pyramidal Vaulted Hipped Ceiling (Y = 10.30 to apex Y = 11.20m at [0.725, 11.20, 0.925]) */}
      {/* South Hipped Pitch */}
      <group position={[0.725, 10.75, 1.9875]} rotation={[0.689, 0, 0]}>
        <mesh>
          <boxGeometry args={[2.95, 0.06, 2.35]} />
          <meshStandardMaterial color={PALETTE.ceiling} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      </group>
      {/* North Hipped Pitch */}
      <group position={[0.725, 10.75, -0.1375]} rotation={[-0.689, 0, 0]}>
        <mesh>
          <boxGeometry args={[2.95, 0.06, 2.35]} />
          <meshStandardMaterial color={PALETTE.ceiling} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      </group>
      {/* West Hipped Pitch */}
      <group position={[-0.0125, 10.75, 0.925]} rotation={[0, 0, 0.548]}>
        <mesh>
          <boxGeometry args={[1.75, 0.06, 4.25]} />
          <meshStandardMaterial color={PALETTE.ceiling} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      </group>
      {/* East Hipped Pitch */}
      <group position={[1.4625, 10.75, 0.925]} rotation={[0, 0, -0.548]}>
        <mesh>
          <boxGeometry args={[1.75, 0.06, 4.25]} />
          <meshStandardMaterial color={PALETTE.ceiling} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* Belvedere Centerpiece: Brass Refractor Telescope on Mahogany Tripod */}
      <group position={[1.35, 7.00, 1.80]}>
        {/* Mahogany Splayed Tripod Legs */}
        <ArchitecturalBox position={[-0.25, 0.60, -0.20]} size={[0.05, 1.20, 0.05]} color={PALETTE.woodStairs} roughness={0.5} isCollider={false} />
        <ArchitecturalBox position={[0.25, 0.60, -0.20]} size={[0.05, 1.20, 0.05]} color={PALETTE.woodStairs} roughness={0.5} isCollider={false} />
        <ArchitecturalBox position={[0.00, 0.60, 0.30]} size={[0.05, 1.20, 0.05]} color={PALETTE.woodStairs} roughness={0.5} isCollider={false} />
        {/* Brass Mount & Altitude Pivot */}
        <ArchitecturalBox position={[0, 1.25, 0]} size={[0.14, 0.12, 0.14]} color={PALETTE.metalBrass} roughness={0.3} metalness={0.7} isCollider={false} />
        {/* Brass Telescope Optical Barrel (pointed out toward Atlantic) */}
        <group position={[0, 1.32, 0]} rotation={[0.20, 0.95, 0]}>
          <ArchitecturalBox position={[0, 0, 0]} size={[0.09, 0.09, 1.45]} color={PALETTE.metalBrass} roughness={0.25} metalness={0.8} isCollider={false} />
          {/* Eyepiece */}
          <ArchitecturalBox position={[0, 0, -0.78]} size={[0.05, 0.05, 0.12]} color={PALETTE.metalBrass} roughness={0.3} metalness={0.7} isCollider={false} />
          {/* Objective Lens Hood */}
          <ArchitecturalBox position={[0, 0, 0.76]} size={[0.12, 0.12, 0.10]} color={PALETTE.metalBrass} roughness={0.25} metalness={0.8} isCollider={false} />
        </group>
      </group>

      {/* Belvedere Centerpiece: Hanging Ship's Brass Storm Lantern */}
      <group position={[0.725, 9.55, 0.925]}>
        {/* Hanging Chain */}
        <ArchitecturalBox position={[0, 0.85, 0]} size={[0.02, 1.60, 0.02]} color={PALETTE.metalBrass} roughness={0.4} metalness={0.6} isCollider={false} />
        {/* Brass Lantern Frame & Chimney */}
        <ArchitecturalBox position={[0, 0, 0]} size={[0.22, 0.35, 0.22]} color={PALETTE.metalBrass} roughness={0.35} metalness={0.7} isCollider={false} />
      </group>

      {/* Belvedere: Captain's Leather Reading Chair & Mahogany Side Table */}
      <ArchitecturalBox position={[0.10, 7.35, 2.30]} size={[0.75, 0.70, 0.75]} color="#4a2e1d" roughness={0.6} isCollider={true} />
      <ArchitecturalBox position={[-0.45, 7.30, 2.30]} size={[0.45, 0.60, 0.45]} color={PALETTE.woodStairs} roughness={0.55} isCollider={true} />
      {/* Brass Marine Chronometer & Journal on Table */}
      <ArchitecturalBox position={[-0.45, 7.64, 2.30]} size={[0.14, 0.08, 0.14]} color={PALETTE.metalBrass} roughness={0.3} metalness={0.7} isCollider={false} />
    </group>
  );
}

// ========================================================
// 9C. PARLOR WALLPAPER FINISH (Authentic Severely Aged Victorian Paper)
// ========================================================

function WallpaperPlane({
  axis,
  facing,
  fixedCoord,
  start,
  end,
  yBottom,
  yTop,
  material,
  offset = 0.003,
}: {
  axis: "x" | "z";
  facing: 1 | -1;
  fixedCoord: number;
  start: number;
  end: number;
  yBottom: number;
  yTop: number;
  material: THREE.Material;
  offset?: number;
}) {
  const minCoord = Math.min(start, end);
  const maxCoord = Math.max(start, end);
  const width = maxCoord - minCoord;
  const height = yTop - yBottom;
  const centerAlong = (minCoord + maxCoord) / 2;
  const centerY = (yBottom + yTop) / 2;

  const posX = axis === "x" ? centerAlong : fixedCoord + facing * offset;
  const posZ = axis === "z" ? centerAlong : fixedCoord + facing * offset;
  const rotY =
    axis === "x"
      ? facing === 1
        ? 0
        : Math.PI
      : facing === 1
        ? Math.PI / 2
        : -Math.PI / 2;

  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(width, height, 1, 1);
    const uv = geo.getAttribute("uv");

    for (let i = 0; i < uv.count; i += 1) {
      const localX = geo.attributes.position.getX(i);
      const localY = geo.attributes.position.getY(i);
      const worldY = centerY + localY;
      let worldX = fixedCoord;
      let worldZ = fixedCoord;

      if (axis === "x") {
        worldX = facing === 1 ? centerAlong + localX : centerAlong - localX;
        worldZ = fixedCoord;
      } else {
        worldX = fixedCoord;
        worldZ = facing === 1 ? centerAlong - localX : centerAlong + localX;
      }

      const s = getParlorWallS(worldX, worldZ, axis, fixedCoord);
      uv.setXY(
        i,
        s / PARLOR_WALLPAPER_TILE_SIZE,
        (worldY - 0.60) / PARLOR_WALLPAPER_TILE_SIZE,
      );
    }
    uv.needsUpdate = true;
    return geo;
  }, [axis, facing, fixedCoord, centerAlong, width, height, centerY]);

  return (
    <mesh
      position={[posX, centerY, posZ]}
      rotation={[0, rotY, 0]}
      geometry={geometry}
      material={material}
      castShadow={false}
      receiveShadow={true}
    />
  );
}

function ParlorWallpaperFinish() {
  const [albedoMap, normalMap, roughnessMap, aoMap] = useTexture([
    WALLPAPER_ALBEDO,
    WALLPAPER_NORMAL,
    WALLPAPER_ROUGHNESS,
    WALLPAPER_AO,
  ]);

  const wallpaperTextures = useMemo(() => {
    const albedo = albedoMap.clone();
    const normal = normalMap.clone();
    const roughness = roughnessMap.clone();
    const ao = aoMap.clone();

    [albedo, normal, roughness, ao].forEach((tex) => {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 8;
    });
    albedo.colorSpace = THREE.SRGBColorSpace;

    return { albedo, normal, roughness, ao };
  }, [albedoMap, normalMap, roughnessMap, aoMap]);

  const wallpaperMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      map: wallpaperTextures.albedo,
      normalMap: wallpaperTextures.normal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughnessMap: wallpaperTextures.roughness,
      roughness: 1.0,
      metalness: 0.0,
      aoMap: wallpaperTextures.ao,
      aoMapIntensity: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      side: THREE.DoubleSide,
    });

    mat.customProgramCacheKey = () => "parlor-aged-wallpaper-finish-v4";
    mat.userData.isParlorWallpaper = true;
    mat.onBeforeCompile = applyParlorWallpaperShader;

    return mat;
  }, [wallpaperTextures]);

  const Y_GND = 0.60;
  const Y_GND_TOP = 3.65;
  const Y_WIN_SILL = 1.40;
  const Y_WIN_HEAD = 3.15;
  const Y_DOOR_HEAD_HALL = 3.30;
  const Y_DOOR_HEAD_KITCHEN = 3.06;

  return (
    <group name="parlor-wallpaper-finish">
      {/* 1. South Wall (Z = 5.50m, facing -Z into room) */}
      <WallpaperPlane axis="x" facing={-1} fixedCoord={5.50} start={-5.40} end={-4.70} yBottom={Y_GND} yTop={Y_GND_TOP} material={wallpaperMaterial} />
      <WallpaperPlane axis="x" facing={-1} fixedCoord={5.50} start={-2.38} end={-1.30} yBottom={Y_GND} yTop={Y_GND_TOP} material={wallpaperMaterial} />
      <WallpaperPlane axis="x" facing={-1} fixedCoord={5.50} start={-4.70} end={-2.38} yBottom={Y_GND} yTop={Y_WIN_SILL} material={wallpaperMaterial} />
      <WallpaperPlane axis="x" facing={-1} fixedCoord={5.50} start={-4.70} end={-2.38} yBottom={Y_WIN_HEAD} yTop={Y_GND_TOP} material={wallpaperMaterial} />

      {/* 2. West Wall (X = -5.40m, facing +X into room, parlor range: Z in [-2.53, 5.50]) */}
      <WallpaperPlane axis="z" facing={1} fixedCoord={-5.40} start={-2.53} end={5.50} yBottom={Y_GND} yTop={Y_GND_TOP} material={wallpaperMaterial} />

      {/* 3. Central Spine Wall (X = -0.89m, facing -X into room) */}
      <WallpaperPlane axis="z" facing={-1} fixedCoord={-0.89} start={-2.53} end={0.85} yBottom={Y_GND} yTop={Y_GND_TOP} material={wallpaperMaterial} />
      <WallpaperPlane axis="z" facing={-1} fixedCoord={-0.89} start={2.65} end={3.05} yBottom={Y_GND} yTop={Y_GND_TOP} material={wallpaperMaterial} />
      <WallpaperPlane axis="z" facing={-1} fixedCoord={-0.89} start={0.85} end={2.65} yBottom={Y_DOOR_HEAD_HALL} yTop={Y_GND_TOP} material={wallpaperMaterial} />

      {/* 4. Parlor / Kitchen Partition Wall (Z = -2.53m, facing +Z into room) */}
      <WallpaperPlane axis="x" facing={1} fixedCoord={-2.53} start={-5.40} end={-3.80} yBottom={Y_GND} yTop={Y_GND_TOP} material={wallpaperMaterial} />
      <WallpaperPlane axis="x" facing={1} fixedCoord={-2.53} start={-2.60} end={-0.89} yBottom={Y_GND} yTop={Y_GND_TOP} material={wallpaperMaterial} />
      <WallpaperPlane axis="x" facing={1} fixedCoord={-2.53} start={-3.80} end={-2.60} yBottom={Y_DOOR_HEAD_KITCHEN} yTop={Y_GND_TOP} material={wallpaperMaterial} />

      {/* 5. Facade Return Wall & Corner Jog (Southeast parlor corner) */}
      <WallpaperPlane axis="z" facing={-1} fixedCoord={-1.30} start={3.05} end={5.50} yBottom={Y_GND} yTop={Y_GND_TOP} material={wallpaperMaterial} />
      <WallpaperPlane axis="x" facing={-1} fixedCoord={3.05} start={-1.30} end={-0.89} yBottom={Y_GND} yTop={Y_GND_TOP} material={wallpaperMaterial} />
    </group>
  );
}

// ========================================================
// 9D. KITCHEN AGED PLASTER / PEELING PAINT FINISH
// ========================================================
// Uses the supplied 2000x1335 wall photograph as a world-space albedo so
// adjacent wall segments share one continuous texture scale instead of each
// segment restarting the texture. The 3:2 source is mapped at roughly
// 3.20m x 2.13m per tile and mirrored at boundaries to keep repetition subtle.
function KitchenAgedWallFinish() {
  const [albedoMap] = useTexture([KITCHEN_AGED_WALL_ALBEDO]);

  const kitchenWallMaterial = useMemo(() => {
    const albedo = albedoMap.clone();
    albedo.wrapS = THREE.MirroredRepeatWrapping;
    albedo.wrapT = THREE.MirroredRepeatWrapping;
    albedo.colorSpace = THREE.SRGBColorSpace;
    albedo.anisotropy = 8;
    albedo.needsUpdate = true;

    const mat = new THREE.MeshStandardMaterial({
      map: albedo,
      color: 0xffffff,
      roughness: 0.985,
      metalness: 0,
      side: THREE.FrontSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    applyWallOrganicDecayShader(mat, { floorElevation: 0.60, isPlaster: true });
    return mat;
  }, [albedoMap]);

  const Y_GND = 0.60;
  const Y_GND_TOP = 3.65;
  const Y_DOOR_HEAD = 3.06;

  return (
    <group name="kitchen-aged-wall-finish">
      {/* The supplied wall photo is mapped through each plane's UVs in real-world
          metres. This avoids relying on shader-injected UV varyings, which can be
          stripped by Three's material compilation. */}
      <KitchenAgedWallPlane
        axis="z"
        facing={1}
        fixedCoord={-5.50}
        start={-7.10}
        end={-2.60}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        material={kitchenWallMaterial}
      />

      <KitchenAgedWallPlane
        axis="z"
        facing={-1}
        fixedCoord={-0.82}
        start={-7.10}
        end={-2.60}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        material={kitchenWallMaterial}
      />

      {/* South kitchen wall, preserving the kitchen doorway opening. */}
      <KitchenAgedWallPlane
        axis="x"
        facing={-1}
        fixedCoord={-2.60}
        start={-5.50}
        end={-3.80}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        material={kitchenWallMaterial}
      />
      <KitchenAgedWallPlane
        axis="x"
        facing={-1}
        fixedCoord={-2.60}
        start={-3.80}
        end={-2.60}
        yBottom={Y_DOOR_HEAD}
        yTop={Y_GND_TOP}
        material={kitchenWallMaterial}
      />
      <KitchenAgedWallPlane
        axis="x"
        facing={-1}
        fixedCoord={-2.60}
        start={-2.60}
        end={-0.75}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        material={kitchenWallMaterial}
      />

      {/* North kitchen wall, preserving the rear door and window openings. */}
      <KitchenAgedWallPlane
        axis="x"
        facing={1}
        fixedCoord={-7.10}
        start={-5.50}
        end={-4.95}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        material={kitchenWallMaterial}
      />
      <KitchenAgedWallPlane
        axis="x"
        facing={1}
        fixedCoord={-7.10}
        start={-4.95}
        end={-3.83}
        yBottom={Y_DOOR_HEAD}
        yTop={Y_GND_TOP}
        material={kitchenWallMaterial}
      />
      <KitchenAgedWallPlane
        axis="x"
        facing={1}
        fixedCoord={-7.10}
        start={-3.83}
        end={-0.75}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        material={kitchenWallMaterial}
      />
    </group>
  );
}

function KitchenAgedWallPlane({
  axis,
  facing,
  fixedCoord,
  start,
  end,
  yBottom,
  yTop,
  material,
}: {
  axis: "x" | "z";
  facing: 1 | -1;
  fixedCoord: number;
  start: number;
  end: number;
  yBottom: number;
  yTop: number;
  material: THREE.Material;
}) {
  const TILE_W = 3.20;
  const TILE_H = 2.1333333;
  const OFFSET = 0.103; // 0.10m to the interior face of the 0.20m wall + 3mm clearance
  const minCoord = Math.min(start, end);
  const maxCoord = Math.max(start, end);
  const width = maxCoord - minCoord;
  const height = yTop - yBottom;
  const centerAlong = (minCoord + maxCoord) / 2;
  const centerY = (yBottom + yTop) / 2;

  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(width, height, 1, 1);
    const uv = geo.getAttribute("uv");

    // Plane vertices are ordered bottom-left, bottom-right, top-left, top-right.
    // Calculate the actual world X/Z position of each vertex so all kitchen
    // wall sections share one continuous coordinate system.
    for (let i = 0; i < uv.count; i += 1) {
      const localX = geo.attributes.position.getX(i);
      const localY = geo.attributes.position.getY(i);
      let worldX = fixedCoord;
      let worldZ = centerAlong;

      if (axis === "x") {
        worldX = centerAlong + localX * (facing === 1 ? 1 : -1);
        worldZ = fixedCoord;
      } else {
        worldX = fixedCoord;
        worldZ = centerAlong + localX * (facing === 1 ? 1 : -1);
      }

      const alongWall = axis === "x" ? worldX : worldZ;
      uv.setXY(
        i,
        alongWall / TILE_W,
        (yBottom + (localY + height / 2)) / TILE_H,
      );
    }
    uv.needsUpdate = true;
    return geo;
  }, [axis, facing, fixedCoord, centerAlong, width, height, yBottom]);

  const posX = axis === "x" ? centerAlong : fixedCoord + facing * OFFSET;
  const posZ = axis === "z" ? centerAlong : fixedCoord + facing * OFFSET;
  const rotY =
    axis === "x"
      ? facing === 1
        ? 0
        : Math.PI
      : facing === 1
        ? Math.PI / 2
        : -Math.PI / 2;

  return (
    <mesh
      geometry={geometry}
      position={[posX, centerY, posZ]}
      rotation={[0, rotY, 0]}
      material={material}
      castShadow={false}
      receiveShadow={true}
    />
  );
}

// ========================================================
// 10. WOOD PLANK FLOOR + AGED PLASTER CEILING MATERIALS
// ========================================================

// ========================================================
// 10. FLOOR MATERIALS
// ========================================================
// First- and second-storey wood floors use the supplied Woodplank 39 PBR maps
// directly through ArchitecturalBox. Texture UVs remain ordinary box UVs, with
// light scuffing added in the material shader without altering the source appearance.
// The attic intentionally retains the existing Narrow Floorboards 1 maps.

// ========================================================
// 11. MAIN EXPORT: KEEPER HOUSE INTERIOR
// ========================================================

function KitchenDoorModel({
  start,
  yBase,
  wallCoord,
  width = 1.20,
  height = 2.46,
}: {
  start: number;
  yBase: number;
  wallCoord: number;
  width?: number;
  height?: number;
}) {
  const { scene } = useGLTF(KITCHEN_DOOR_GLB_PATH);
  const [doorOpen, setDoorOpen] = useState(false);

  const MODEL_MIN_X = 1.50545142;
  const MODEL_MIN_Y = 0;
  const MODEL_WIDTH = 108.12113571;
  const MODEL_HEIGHT = 210.25720231;

  const scaleX = width / MODEL_WIDTH;
  const scaleY = height / MODEL_HEIGHT;
  const scaleZ = 0.01;

  useEffect(() => {
    const toggle = () => setDoorOpen((open) => !open);
    window.addEventListener("st-elmo:kitchen-door-toggle", toggle);
    return () => window.removeEventListener("st-elmo:kitchen-door-toggle", toggle);
  }, []);

  const model = useMemo(() => {
    const clone = scene.clone(true);
    clone.updateMatrixWorld(true);

    const leaf = clone.getObjectByName("D__rr_1");
    const handle = clone.getObjectByName("Handtag");
    const commonParent = leaf?.parent;

    if (!leaf || !handle || !commonParent) {
      console.warn(
        "KitchenDoorModel: expected D__rr_1 leaf and Handtag nodes were not found.",
      );
      return clone;
    }

    // Keep the supplied D__rrkarm_1 frame exactly where it was authored.
    // Only the real door leaf and handle are attached to the hinge pivot.
    const parentInverse = commonParent.matrixWorld.clone().invert();
    const leafBoxWorld = new THREE.Box3().setFromObject(leaf);
    const leafMin = leafBoxWorld.min.clone().applyMatrix4(parentInverse);
    const leafMax = leafBoxWorld.max.clone().applyMatrix4(parentInverse);
    const leafCenter = leafBoxWorld.getCenter(new THREE.Vector3()).applyMatrix4(parentInverse);
    const handlePos = new THREE.Vector3();
    handle.getWorldPosition(handlePos).applyMatrix4(parentInverse);

    // Put the hinge on the vertical edge opposite the handle.
    const hingeX = handlePos.x >= leafCenter.x ? leafMin.x : leafMax.x;
    const hinge = new THREE.Group();
    hinge.name = "KitchenDoorHinge";
    hinge.position.set(hingeX, (leafMin.y + leafMax.y) * 0.5, leafCenter.z);
    commonParent.add(hinge);

    // attach() preserves the authored closed-door transform exactly.
    hinge.attach(leaf);
    hinge.attach(handle);

    leaf.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.castShadow = true;
      object.receiveShadow = true;

      const materials = Array.isArray(object.material)
        ? object.material
        : [object.material];
      for (const material of materials) {
        if (!(material instanceof THREE.MeshStandardMaterial)) continue;
        material.roughness = Math.max(material.roughness, 0.72);
      }
    });

    return clone;
  }, [scene]);

  useFrame((_state, delta) => {
    const hinge = model.getObjectByName("KitchenDoorHinge");
    if (!hinge) return;

    // Slow, deliberate swing from the actual hinge while the supplied frame
    // remains stationary. A 75° opening gives the player useful clearance.
    const target = doorOpen ? THREE.MathUtils.degToRad(75) : 0;
    const blend = 1 - Math.exp(-2.5 * delta);
    hinge.rotation.y = THREE.MathUtils.lerp(hinge.rotation.y, target, blend);
  });

  useEffect(() => {
    window.dispatchEvent(new CustomEvent("st-elmo:scene-updated"));
  }, [doorOpen]);

  return (
    <group
      name="keeper-house-kitchen-door-model"
      position={[start, yBase, wallCoord]}
      userData={{ interactable: "keeper-house-kitchen-door" }}
    >
      <group
        position={[-MODEL_MIN_X * scaleX, -MODEL_MIN_Y * scaleY, 0]}
        scale={[scaleX, scaleY, scaleZ]}
      >
        <primitive object={model} />
      </group>
      {/* Dedicated Raycast Hitbox for Kitchen Door (interactable open or closed) */}
      <mesh
        position={[width / 2, height / 2, 0]}
        userData={{ interactable: "keeper-house-kitchen-door" }}
      >
        <boxGeometry args={[width, height, 0.40]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
      {/* Physical doorway blocker when closed */}
      {!doorOpen && (
        <mesh
          position={[width / 2, height / 2, 0]}
          userData={{
            stElmoCollider: true,
            stElmoCollision: true,
            stElmoColliderShape: "box",
            stElmoHalfX: width / 2,
            stElmoHalfY: height / 2,
            stElmoHalfZ: 0.08,
          }}
        >
          <boxGeometry args={[width, height, 0.16]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      )}
    </group>
  );
}


const OLD_REFRIGERATOR_TEXTURES = {
  color: "/objects/case01/keeper_house_appliances/old_refrigerator/O_R_color.png",
  normal: "/objects/case01/keeper_house_appliances/old_refrigerator/O_R_nrm.png",
  ao: "/objects/case01/keeper_house_appliances/old_refrigerator/O_R_ao.png",
  gloss: "/objects/case01/keeper_house_appliances/old_refrigerator/O_R_gloss.png",
  specular: "/objects/case01/keeper_house_appliances/old_refrigerator/O_R_spec.png",
};


function FangHuaCabinetKitchen() {
  const fbx = useFBX(FANGHUA_CABINET_FBX_PATH);
  const [
    woodColorMap,
    woodNormalMap,
    woodRoughnessMap,
    woodMetalnessMap,
    glassColorMap,
    glassNormalMap,
    glassRoughnessMap,
    glassMetalnessMap,
    handleColorMap,
    handleNormalMap,
    handleRoughnessMap,
    handleMetalnessMap,
  ] = useTexture([
    FANGHUA_CABINET_TEXTURES.woodColor,
    FANGHUA_CABINET_TEXTURES.woodNormal,
    FANGHUA_CABINET_TEXTURES.woodRoughness,
    FANGHUA_CABINET_TEXTURES.woodMetalness,
    FANGHUA_CABINET_TEXTURES.glassColor,
    FANGHUA_CABINET_TEXTURES.glassNormal,
    FANGHUA_CABINET_TEXTURES.glassRoughness,
    FANGHUA_CABINET_TEXTURES.glassMetalness,
    FANGHUA_CABINET_TEXTURES.handleColor,
    FANGHUA_CABINET_TEXTURES.handleNormal,
    FANGHUA_CABINET_TEXTURES.handleRoughness,
    FANGHUA_CABINET_TEXTURES.handleMetalness,
  ]);

  const preparedMaps = useMemo(() => {
    const cloneMap = (map: THREE.Texture, colorSpace: THREE.ColorSpace) => {
      const clone = map.clone();
      clone.colorSpace = colorSpace;
      clone.wrapS = THREE.ClampToEdgeWrapping;
      clone.wrapT = THREE.ClampToEdgeWrapping;
      clone.anisotropy = 8;
      clone.needsUpdate = true;
      return clone;
    };

    return {
      woodColor: cloneMap(woodColorMap, THREE.SRGBColorSpace),
      woodNormal: cloneMap(woodNormalMap, THREE.NoColorSpace),
      woodRoughness: cloneMap(woodRoughnessMap, THREE.NoColorSpace),
      woodMetalness: cloneMap(woodMetalnessMap, THREE.NoColorSpace),
      glassColor: cloneMap(glassColorMap, THREE.SRGBColorSpace),
      glassNormal: cloneMap(glassNormalMap, THREE.NoColorSpace),
      glassRoughness: cloneMap(glassRoughnessMap, THREE.NoColorSpace),
      glassMetalness: cloneMap(glassMetalnessMap, THREE.NoColorSpace),
      handleColor: cloneMap(handleColorMap, THREE.SRGBColorSpace),
      handleNormal: cloneMap(handleNormalMap, THREE.NoColorSpace),
      handleRoughness: cloneMap(handleRoughnessMap, THREE.NoColorSpace),
      handleMetalness: cloneMap(handleMetalnessMap, THREE.NoColorSpace),
    };
  }, [
    woodColorMap,
    woodNormalMap,
    woodRoughnessMap,
    woodMetalnessMap,
    glassColorMap,
    glassNormalMap,
    glassRoughnessMap,
    glassMetalnessMap,
    handleColorMap,
    handleNormalMap,
    handleRoughnessMap,
    handleMetalnessMap,
  ]);

  const model = useMemo(() => {
    const clone = fbx.clone(true);

    clone.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;

      const materialName = Array.isArray(object.material)
        ? object.material[0]?.name ?? ""
        : object.material?.name ?? "";
      const objectName = object.name ?? "";
      const key = `${materialName} ${objectName}`.toLowerCase();

      let material: THREE.MeshStandardMaterial;

      if (key.includes("glass")) {
        material = new THREE.MeshStandardMaterial({
          map: preparedMaps.glassColor,
          normalMap: preparedMaps.glassNormal,
          roughnessMap: preparedMaps.glassRoughness,
          metalnessMap: preparedMaps.glassMetalness,
          metalness: 0.0,
          roughness: 0.28,
          transparent: true,
          opacity: 0.38,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
      } else if (key.includes("handle")) {
        material = new THREE.MeshStandardMaterial({
          map: preparedMaps.handleColor,
          normalMap: preparedMaps.handleNormal,
          roughnessMap: preparedMaps.handleRoughness,
          metalnessMap: preparedMaps.handleMetalness,
          metalness: 0.75,
          roughness: 0.35,
          side: THREE.FrontSide,
        });
      } else {
        material = new THREE.MeshStandardMaterial({
          map: preparedMaps.woodColor,
          normalMap: preparedMaps.woodNormal,
          roughnessMap: preparedMaps.woodRoughness,
          metalnessMap: preparedMaps.woodMetalness,
          metalness: 0.0,
          roughness: 0.58,
          side: THREE.FrontSide,
        });
      }

      object.castShadow = true;
      object.receiveShadow = true;
      object.material = material;
    });

    // Preserve the supplied cabinet geometry. Only normalize its origin so the
    // group below controls placement in the kitchen.
    const box = new THREE.Box3().setFromObject(clone);
    const center = box.getCenter(new THREE.Vector3());
    clone.position.set(-center.x, -box.min.y, -center.z);

    return clone;
  }, [fbx, preparedMaps]);

  // Shorten the supplied cabinet by exactly 6 inches (0.1524 m) in world-space Y,
  // without changing its width, depth, position, rotation, or supplied geometry.
  const cabinetScaleY = useMemo(() => {
    const box = new THREE.Box3().setFromObject(model);
    const sourceHeight = box.max.y - box.min.y;
    if (sourceHeight <= 0.0001) return 1.28;
    const currentWorldHeight = sourceHeight * 1.28;
    return Math.max(0.01, (currentWorldHeight - 0.1524) / sourceHeight);
  }, [model]);

  return (
    <group
      name="keeper-house-kitchen-fanghua-cabinet"
      position={[-5.15, 0.60, -5.41]}
      rotation={[0, Math.PI / 2, 0]}
      scale={[1.50, cabinetScaleY, 1.50]}
    >
      <primitive object={model} />
    </group>
  );
}

function OldRefrigeratorKitchen() {
  const fbx = useFBX(OLD_REFRIGERATOR_FBX_PATH);
  const [doorOpen, setDoorOpen] = useState(false);

  useEffect(() => {
    const toggle = () => setDoorOpen((open) => !open);
    window.addEventListener("st-elmo:old-refrigerator-toggle", toggle);
    return () => {
      window.removeEventListener("st-elmo:old-refrigerator-toggle", toggle);
    };
  }, []);
  const [colorMap, normalMap, aoMap, glossMap, specularMap] = useTexture([
    OLD_REFRIGERATOR_TEXTURES.color,
    OLD_REFRIGERATOR_TEXTURES.normal,
    OLD_REFRIGERATOR_TEXTURES.ao,
    OLD_REFRIGERATOR_TEXTURES.gloss,
    OLD_REFRIGERATOR_TEXTURES.specular,
  ]);

  const preparedMaps = useMemo(() => {
    // useTexture returns shared cached textures, so configure clones instead of
    // mutating the hook-returned values directly.
    const color = colorMap.clone();
    const normal = normalMap.clone();
    const ao = aoMap.clone();
    const gloss = glossMap.clone();
    const specular = specularMap.clone();
    color.colorSpace = THREE.SRGBColorSpace;
    for (const texture of [normal, ao, gloss, specular]) {
      texture.colorSpace = THREE.NoColorSpace;
    }
    for (const texture of [color, normal, ao, gloss, specular]) {
      texture.anisotropy = 8;
      texture.wrapS = THREE.ClampToEdgeWrapping;
      texture.wrapT = THREE.ClampToEdgeWrapping;
      texture.needsUpdate = true;
    }

    return { color, normal, ao, gloss, specular };
  }, [colorMap, normalMap, aoMap, glossMap, specularMap]);

  const model = useMemo(() => {
    const clone = fbx.clone(true);

    clone.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;

      object.castShadow = true;
      object.receiveShadow = true;

      const material = new THREE.MeshStandardMaterial({
        map: preparedMaps.color,
        normalMap: preparedMaps.normal,
        normalScale: new THREE.Vector2(0.8, 0.8),
        aoMap: preparedMaps.ao,
        aoMapIntensity: 0.75,
        metalness: 0.0,
        roughness: 0.62,
        side: THREE.FrontSide,
      });

      material.onBeforeCompile = (shader) => {
        shader.uniforms.refrigeratorGlossMap = { value: preparedMaps.gloss };
        shader.uniforms.refrigeratorSpecularMap = { value: preparedMaps.specular };

        shader.fragmentShader = shader.fragmentShader.replace(
          "void main() {",
          `
          uniform sampler2D refrigeratorGlossMap;
          uniform sampler2D refrigeratorSpecularMap;
          void main() {
          `,
        );

        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <roughnessmap_fragment>",
          `
          #include <roughnessmap_fragment>
          {
            float gloss = texture2D(refrigeratorGlossMap, vMapUv).r;
            float specular = texture2D(refrigeratorSpecularMap, vMapUv).r;
            roughnessFactor = clamp(1.0 - gloss * 0.82, 0.18, 0.92);
            diffuseColor.rgb *= mix(0.88, 1.02, specular);
          }
          `,
        );
      };

      material.customProgramCacheKey = () =>
        "keeper-house-old-refrigerator-authored-maps-v1";
      material.needsUpdate = true;
      object.material = material;
    });

    // The downloaded Maya scene stores the refrigerator door's hinge pivot in
    // the source scene, but the imported FBX does not expose that pivot as a
    // usable Three.js rotation origin. Recreate the authored hinge explicitly.
    // Do not alter the supplied door geometry or its placement relative to the
    // refrigerator body.
    const door = clone.getObjectByName("Door");
    if (door?.parent) {
      const parent = door.parent;
      const hinge = new THREE.Group();
      hinge.name = "OldRefrigeratorDoorHinge";
      hinge.position.set(50.390804290773445, 110, 39.500129699707088);
      parent.add(hinge);
      hinge.add(door);

      // Door geometry is authored in refrigerator-local coordinates, so move
      // the existing Door transform back by the same hinge coordinate. This
      // preserves the closed position while making the hinge the rotation origin.
      door.position.set(-50.390804290773445, -110, -39.500129699707088);
      door.rotation.set(0, 0, 0);
    }

    return clone;
  }, [fbx, preparedMaps]);

  useFrame((_state, delta: number) => {
    const hinge = model.getObjectByName("OldRefrigeratorDoorHinge");
    if (!hinge) return;

    // The supplied refrigerator hinges on its right side. Positive Y rotation
    // swings the door outward from the cabinet instead of rotating it into the
    // refrigerator body.
    const target = doorOpen ? Math.PI * 0.36 : 0;
    const blend = 1 - Math.exp(-3 * delta);
    hinge.rotation.y = THREE.MathUtils.lerp(hinge.rotation.y, target, blend);
  });

  return (
    <group
      name="keeper-house-kitchen-old-refrigerator"
      userData={{ interactable: "keeper-house-refrigerator" }}
      position={[-1.65, 0.60, -6.50]}
      rotation={[0, 0, 0]}
      scale={[0.01, 0.01, 0.01]}
    >
      <primitive object={model} />
      <mesh
        position={[0, 48.5, 0]}
        userData={{
          stElmoCollider: true,
          stElmoCollision: true,
          stElmoColliderShape: "box",
          // Collision metadata is consumed in WORLD space by the gameplay solver.
          // This mesh lives inside the refrigerator's 0.01-scaled group, so these
          // values must describe the refrigerator's actual world-space half-extents.
          stElmoHalfX: 0.26,
          stElmoHalfY: 0.485,
          stElmoHalfZ: 0.20,
        }}
      >
        <boxGeometry args={[52, 97, 40]} />
        <meshBasicMaterial
          transparent
          opacity={0}
          depthWrite={false}
          colorWrite={false}
        />
      </mesh>
    </group>
  );
}

function OldKitchenCabinetsKitchen() {
  const { scene } = useGLTF(OLD_KITCHEN_CABINETS_GLB_PATH);

  const model = useMemo(() => {
    const clone = scene.clone(true);
    clone.updateMatrixWorld(true);

    // Preserve the downloaded cabinet exactly. The GLB is authored in a
    // centimeter-style coordinate scale, so normalize only its origin here.
    const box = new THREE.Box3().setFromObject(clone);
    clone.position.set(-box.getCenter(new THREE.Vector3()).x, -box.min.y, -box.getCenter(new THREE.Vector3()).z);

    clone.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.castShadow = true;
      object.receiveShadow = true;
    });

    return clone;
  }, [scene]);

  return (
    <group
      name="keeper-house-kitchen-old-cabinets"
      // Against the east kitchen wall, in the empty wall span between the refrigerator side and the kitchen-door side.
      // The cabinet runs north-south along the wall, with its front facing into the kitchen.
      position={[-1.5056, 0.60, -3.9048]}
      rotation={[0, 0, 0]}
      // The supplied GLB carries a 100x authored node scale. At 0.001 the
      // actual counter resolves to roughly 0.90m deep x 0.87m tall x 1.86m long.
      scale={[0.001265, 0.001265, 0.001265]}
    >
      <primitive object={model} />
    </group>
  );
}

function KitchenCabinetSink() {
  const { scene } = useGLTF(KITCHEN_SINK_GLB_PATH);

  const model = useMemo(() => {
    const clone = scene.clone(true);
    clone.updateMatrixWorld(true);

    // Keep the supplied sink geometry and materials. Normalize its bottom so
    // the placement group controls its height on the cabinet countertop.
    const box = new THREE.Box3().setFromObject(clone);
    clone.position.set(-box.getCenter(new THREE.Vector3()).x, -box.min.y, -box.getCenter(new THREE.Vector3()).z);

    clone.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.castShadow = true;
      object.receiveShadow = true;
    });

    return clone;
  }, [scene]);

  return (
    <group
      name="keeper-house-kitchen-sink"
      // Left/north end of the counter when viewed from the kitchen work area.
      // Positioned on the east wall with the basin seated upright on the countertop.
      position={[-1.5564, 0.9048, -4.5248]}
      // The supplied sink is already upright. Keep its authored orientation so
      // the basin is horizontal and visible from the kitchen.
      rotation={[0, Math.PI, 0]}
      scale={[1.6171875, 0.69, 1.6171875]}
    >
      <primitive object={model} />
    </group>
  );
}

function SmallOldRustedOvenKitchen() {
  const { scene } = useGLTF(SMALL_OLD_RUSTED_OVEN_GLB_PATH);

  const model = useMemo(() => {
    const clone = scene.clone(true);
    clone.updateMatrixWorld(true);

    // Preserve the supplied oven geometry exactly. The downloaded GLB is
    // authored in centimeter-scale coordinates, so normalize only its origin
    // here and apply the real-world scale at the placement group.
    const box = new THREE.Box3().setFromObject(clone);
    const center = box.getCenter(new THREE.Vector3());
    clone.position.set(-center.x, -box.min.y, -center.z);

    clone.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.castShadow = true;
      object.receiveShadow = true;

      // The downloaded Sketchfab GLB is authored with alphaMode=BLEND even
      // though this oven is an opaque solid appliance. Keep its supplied
      // textures, but force the material back to opaque so the oven cannot
      // render semi-transparent.
      const materials = Array.isArray(object.material)
        ? object.material
        : [object.material];
      for (const material of materials) {
        if (!material) continue;
        material.transparent = false;
        material.opacity = 1;
        material.depthWrite = true;
        material.alphaTest = 0;
        material.needsUpdate = true;
      }
    });

    return clone;
  }, [scene]);

  return (
    <group
      name="keeper-house-kitchen-small-old-rusted-oven"
      // Larger real-world appliance scale, with a clear working gap from the refrigerator.
      position={[-3.15, 0.60, -6.45]}
      // The supplied GLB arrives facing the wall; turn it 180 degrees so its
      // front faces into the kitchen.
      rotation={[0, Math.PI, 0]}
      scale={[0.0085, 0.0085, 0.0085]}
    >
      <primitive object={model} />
    </group>
  );
}

function SmallBedroomDresser() {
  const fbx = useFBX(SMALL_BEDROOM_DRESSER_FBX_PATH);
  const [
    woodColorMap,
    woodHeightMap,
    woodMetallicMap,
    woodNormalMap,
    woodRoughnessMap,
    handlesColorMap,
    handlesHeightMap,
    handlesMetallicMap,
    handlesNormalMap,
    handlesRoughnessMap,
  ] = useTexture(Object.values(SMALL_BEDROOM_DRESSER_TEXTURES));

  const model = useMemo(() => {
    const clone = fbx.clone(true);

    const maps = {
      wood: {
        color: woodColorMap.clone(),
        height: woodHeightMap.clone(),
        metallic: woodMetallicMap.clone(),
        normal: woodNormalMap.clone(),
        roughness: woodRoughnessMap.clone(),
      },
      handles: {
        color: handlesColorMap.clone(),
        height: handlesHeightMap.clone(),
        metallic: handlesMetallicMap.clone(),
        normal: handlesNormalMap.clone(),
        roughness: handlesRoughnessMap.clone(),
      },
    };

    for (const set of Object.values(maps)) {
      set.color.colorSpace = THREE.SRGBColorSpace;
      for (const texture of [set.height, set.metallic, set.normal, set.roughness]) {
        texture.colorSpace = THREE.NoColorSpace;
        texture.anisotropy = 8;
      }
      set.color.anisotropy = 8;
    }

    // Keep the supplied dresser geometry. Replace only its two authored
    // materials with the exact PBR maps supplied for the asset.
    clone.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;

      const materialName = Array.isArray(object.material)
        ? object.material[0]?.name ?? ""
        : object.material?.name ?? "";
      const key = `${object.name ?? ""} ${materialName}`.toLowerCase();
      const isHandles = key.includes("handle");
      const set = isHandles ? maps.handles : maps.wood;

      object.material = new THREE.MeshStandardMaterial({
        map: set.color,
        normalMap: set.normal,
        roughnessMap: set.roughness,
        metalnessMap: set.metallic,
        bumpMap: set.height,
        bumpScale: isHandles ? 0.025 : 0.018,
        metalness: isHandles ? 0.65 : 0.0,
        roughness: isHandles ? 0.32 : 0.62,
        side: THREE.FrontSide,
      });

      object.castShadow = true;
      object.receiveShadow = true;
    });

    // Normalize the supplied model origin only. No geometry is recreated.
    const box = new THREE.Box3().setFromObject(clone);
    const center = box.getCenter(new THREE.Vector3());
    clone.position.set(-center.x, -box.min.y, -center.z);

    return clone;
  }, [
    fbx,
    woodColorMap,
    woodHeightMap,
    woodMetallicMap,
    woodNormalMap,
    woodRoughnessMap,
    handlesColorMap,
    handlesHeightMap,
    handlesMetallicMap,
    handlesNormalMap,
    handlesRoughnessMap,
  ]);

  return (
    <group
      name="keeper-house-second-floor-small-bedroom-dresser"
      position={[-3.15, 3.80, -2.82]}
      rotation={[0, Math.PI, 0]}
      scale={[0.0032, 0.0032, 0.0032]}
    >
      <primitive object={model} />
    </group>
  );
}

function OldDressingTableSecondFloor() {
  const fbx = useFBX(OLD_DRESSING_TABLE_FBX_PATH);
  const [
    colorMap,
    normalMap,
    aoMap,
    glossMap,
    specularMap,
    mirrorColorMap,
    mirrorGlossMap,
    mirrorSpecularMap,
  ] = useTexture([
    OLD_DRESSING_TABLE_TEXTURES.color,
    OLD_DRESSING_TABLE_TEXTURES.normal,
    OLD_DRESSING_TABLE_TEXTURES.ao,
    OLD_DRESSING_TABLE_TEXTURES.gloss,
    OLD_DRESSING_TABLE_TEXTURES.specular,
    OLD_DRESSING_TABLE_TEXTURES.mirrorColor,
    OLD_DRESSING_TABLE_TEXTURES.mirrorGloss,
    OLD_DRESSING_TABLE_TEXTURES.mirrorSpecular,
  ]);

  const preparedMaps = useMemo(() => {
    const color = colorMap.clone();
    const normal = normalMap.clone();
    const ao = aoMap.clone();
    const gloss = glossMap.clone();
    const specular = specularMap.clone();
    const mirrorColor = mirrorColorMap.clone();
    const mirrorGloss = mirrorGlossMap.clone();
    const mirrorSpecular = mirrorSpecularMap.clone();

    color.colorSpace = THREE.SRGBColorSpace;
    mirrorColor.colorSpace = THREE.SRGBColorSpace;
    for (const texture of [normal, ao, gloss, specular, mirrorGloss, mirrorSpecular]) {
      texture.colorSpace = THREE.NoColorSpace;
    }
    for (const texture of [
      color,
      normal,
      ao,
      gloss,
      specular,
      mirrorColor,
      mirrorGloss,
      mirrorSpecular,
    ]) {
      texture.anisotropy = 8;
      texture.wrapS = THREE.ClampToEdgeWrapping;
      texture.wrapT = THREE.ClampToEdgeWrapping;
      texture.needsUpdate = true;
    }

    return {
      color,
      normal,
      ao,
      gloss,
      specular,
      mirrorColor,
      mirrorGloss,
      mirrorSpecular,
    };
  }, [
    colorMap,
    normalMap,
    aoMap,
    glossMap,
    specularMap,
    mirrorColorMap,
    mirrorGlossMap,
    mirrorSpecularMap,
  ]);

  const model = useMemo(() => {
    const clone = fbx.clone(true);

    clone.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;

      object.castShadow = true;
      object.receiveShadow = true;

      // The supplied Maya scene has a separate MirrorShape with its own
      // mirror color/gloss/specular maps. FBX import can rename/flatten the
      // transform hierarchy, so identify it by the imported node name OR the
      // authored material name. Do not put the wood map on the mirror.
      const sourceMaterials = Array.isArray(object.material)
        ? object.material
        : [object.material];
      const hasMirrorMaterial = sourceMaterials.some((sourceMaterial) =>
        sourceMaterial?.name?.toLowerCase().includes("mirror"),
      );
      const isMirror =
        object.name.toLowerCase().includes("mirror") ||
        object.parent?.name?.toLowerCase().includes("mirror") ||
        hasMirrorMaterial;
      const material = new THREE.MeshStandardMaterial({
        map: isMirror ? preparedMaps.mirrorColor : preparedMaps.color,
        normalMap: isMirror ? null : preparedMaps.normal,
        normalScale: new THREE.Vector2(0.8, 0.8),
        aoMap: isMirror ? null : preparedMaps.ao,
        aoMapIntensity: 0.75,
        metalness: isMirror ? 0.05 : 0.0,
        roughness: isMirror ? 0.22 : 0.55,
        side: THREE.FrontSide,
      });

      material.onBeforeCompile = (shader) => {
        shader.uniforms.dressingTableGlossMap = {
          value: isMirror ? preparedMaps.mirrorGloss : preparedMaps.gloss,
        };
        shader.uniforms.dressingTableSpecularMap = {
          value: isMirror ? preparedMaps.mirrorSpecular : preparedMaps.specular,
        };
        shader.fragmentShader = shader.fragmentShader.replace(
          "void main() {",
          `
          uniform sampler2D dressingTableGlossMap;
          uniform sampler2D dressingTableSpecularMap;
          void main() {
          `,
        );
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <roughnessmap_fragment>",
          `
          #include <roughnessmap_fragment>
          {
            float gloss = texture2D(dressingTableGlossMap, vMapUv).r;
            float specular = texture2D(dressingTableSpecularMap, vMapUv).r;
            roughnessFactor = clamp(1.0 - gloss * 0.78, 0.20, 0.92);
            diffuseColor.rgb *= mix(0.90, 1.03, specular);
          }
          `,
        );
      };
      material.customProgramCacheKey = () =>
        isMirror
          ? "keeper-house-old-dressing-table-mirror-maps-v1"
          : "keeper-house-old-dressing-table-authored-maps-v1";
      material.needsUpdate = true;
      object.material = material;
    });

    // Normalize the supplied FBX around its own geometry so placement is
    // controlled by the group below without changing the authored geometry.
    const box = new THREE.Box3().setFromObject(clone);
    const center = box.getCenter(new THREE.Vector3());
    clone.position.set(-center.x, -box.min.y, -center.z);

    return clone;
  }, [fbx, preparedMaps]);

  return (
    <group
      name="keeper-house-second-floor-old-dressing-table"
      position={[-4.72, 3.80, 2.82]}
      rotation={[0, Math.PI / 2, 0]}
      scale={[0.0085, 0.0085, 0.0085]}
    >
      <primitive object={model} />
    </group>
  );
}

function OldBedSecondFloor() {
  const fbx = useFBX(OLD_BED_FBX_PATH);
  const [colorMap, normalMap, glossMap, specularMap] = useTexture([
    OLD_BED_TEXTURES.color,
    OLD_BED_TEXTURES.normal,
    OLD_BED_TEXTURES.gloss,
    OLD_BED_TEXTURES.specular,
  ]);

  const preparedMaps = useMemo(() => {
    const color = colorMap.clone();
    const normal = normalMap.clone();
    const gloss = glossMap.clone();
    const specular = specularMap.clone();

    color.colorSpace = THREE.SRGBColorSpace;
    for (const texture of [normal, gloss, specular]) {
      texture.colorSpace = THREE.NoColorSpace;
    }
    for (const texture of [color, normal, gloss, specular]) {
      texture.anisotropy = 8;
      texture.wrapS = THREE.ClampToEdgeWrapping;
      texture.wrapT = THREE.ClampToEdgeWrapping;
      texture.needsUpdate = true;
    }

    return { color, normal, gloss, specular };
  }, [colorMap, normalMap, glossMap, specularMap]);

  const model = useMemo(() => {
    const clone = fbx.clone(true);

    clone.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;

      object.castShadow = true;
      object.receiveShadow = true;

      const material = new THREE.MeshStandardMaterial({
        map: preparedMaps.color,
        normalMap: preparedMaps.normal,
        normalScale: new THREE.Vector2(0.8, 0.8),
        metalness: 0.0,
        roughness: 0.58,
        side: THREE.FrontSide,
      });

      material.onBeforeCompile = (shader) => {
        shader.uniforms.oldBedGlossMap = { value: preparedMaps.gloss };
        shader.uniforms.oldBedSpecularMap = { value: preparedMaps.specular };
        shader.fragmentShader = shader.fragmentShader.replace(
          "void main() {",
          `
          uniform sampler2D oldBedGlossMap;
          uniform sampler2D oldBedSpecularMap;
          void main() {
          `,
        );
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <roughnessmap_fragment>",
          `
          #include <roughnessmap_fragment>
          {
            float gloss = texture2D(oldBedGlossMap, vMapUv).r;
            float specular = texture2D(oldBedSpecularMap, vMapUv).r;
            roughnessFactor = clamp(1.0 - gloss * 0.78, 0.25, 0.94);
            diffuseColor.rgb *= mix(0.90, 1.03, specular);
          }
          `,
        );
      };
      material.customProgramCacheKey = () =>
        "keeper-house-old-bed-authored-maps-v1";
      material.needsUpdate = true;
      object.material = material;
    });

    // Preserve the supplied bed geometry and normalize only its origin so the
    // group below controls placement cleanly. The source model is scaled 0.01
    // to match the other supplied keeper-house furniture.
    const box = new THREE.Box3().setFromObject(clone);
    const center = box.getCenter(new THREE.Vector3());
    clone.position.set(-center.x, -box.min.y, -center.z);

    return clone;
  }, [fbx, preparedMaps]);

  return (
    <group
      name="keeper-house-second-floor-old-bed"
      position={[-4.14, 3.80, -5.87]}
      rotation={[0, 0, 0]}
      scale={[0.0125, 0.0125, 0.0125]}
    >
      <primitive object={model} />
    </group>
  );
}


function FoyerSideTable() {
  const fbx = useFBX(FOYER_SIDE_TABLE_FBX_PATH);
  const maps = useTexture(FOYER_SIDE_TABLE_TEXTURES);

  const model = useMemo(() => {
    const clone = fbx.clone(true);

    // Clone hook-owned textures before changing their properties. React Hooks immutability
    // rules forbid mutating the objects returned directly by useTexture.
    const color1001 = maps.color1001.clone();
    const color1002 = maps.color1002.clone();
    const normal1001 = maps.normal1001.clone();
    const normal1002 = maps.normal1002.clone();
    const roughness1001 = maps.roughness1001.clone();
    const roughness1002 = maps.roughness1002.clone();

    color1001.colorSpace = THREE.SRGBColorSpace;
    color1002.colorSpace = THREE.SRGBColorSpace;
    normal1001.colorSpace = THREE.NoColorSpace;
    normal1002.colorSpace = THREE.NoColorSpace;
    roughness1001.colorSpace = THREE.NoColorSpace;
    roughness1002.colorSpace = THREE.NoColorSpace;

    for (const tex of [color1001, color1002, normal1001, normal1002, roughness1001, roughness1002]) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 8;
      tex.needsUpdate = true;
    }

    const mat1001 = new THREE.MeshStandardMaterial({
      map: color1001,
      normalMap: normal1001,
      normalScale: new THREE.Vector2(1, 1),
      roughnessMap: roughness1001,
      roughness: 0.9,
      metalness: 0.05,
      side: THREE.FrontSide,
    });
    applyPacificMoisturePass(mat1001, { absorption: 0.88, sheenRoughness: 0.60 });

    const mat1002 = new THREE.MeshStandardMaterial({
      map: color1002,
      normalMap: normal1002,
      normalScale: new THREE.Vector2(1, 1),
      roughnessMap: roughness1002,
      roughness: 0.85,
      metalness: 0.05,
      side: THREE.FrontSide,
    });
    applyPacificMoisturePass(mat1002, { absorption: 0.88, sheenRoughness: 0.60 });

    const meshesToReplace: THREE.Mesh[] = [];
    clone.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        meshesToReplace.push(object);
      }
    });

    for (const oldMesh of meshesToReplace) {
      const geom = oldMesh.geometry;
      const pos = geom.attributes.position;
      const norm = geom.attributes.normal;
      const uv = geom.attributes.uv;

      if (!uv || !pos) continue;

      const totalTris = pos.count / 3;

      const pos1001: number[] = [];
      const norm1001: number[] = [];
      const uv1001: number[] = [];

      const pos1002: number[] = [];
      const norm1002: number[] = [];
      const uv1002: number[] = [];

      for (let t = 0; t < totalTris; t++) {
        const i0 = t * 3;
        const u = uv.getX(i0);
        const targetPos = u < 1.0 ? pos1001 : pos1002;
        const targetNorm = u < 1.0 ? norm1001 : norm1002;
        const targetUv = u < 1.0 ? uv1001 : uv1002;
        const uOffset = u < 1.0 ? 0.0 : 1.0;

        for (let k = 0; k < 3; k++) {
          const idx = i0 + k;
          targetPos.push(pos.getX(idx), pos.getY(idx), pos.getZ(idx));
          if (norm) targetNorm.push(norm.getX(idx), norm.getY(idx), norm.getZ(idx));
          targetUv.push(uv.getX(idx) - uOffset, uv.getY(idx));
        }
      }

      const geom1001 = new THREE.BufferGeometry();
      geom1001.setAttribute("position", new THREE.Float32BufferAttribute(pos1001, 3));
      if (norm) geom1001.setAttribute("normal", new THREE.Float32BufferAttribute(norm1001, 3));
      geom1001.setAttribute("uv", new THREE.Float32BufferAttribute(uv1001, 2));

      const geom1002 = new THREE.BufferGeometry();
      geom1002.setAttribute("position", new THREE.Float32BufferAttribute(pos1002, 3));
      if (norm) geom1002.setAttribute("normal", new THREE.Float32BufferAttribute(norm1002, 3));
      geom1002.setAttribute("uv", new THREE.Float32BufferAttribute(uv1002, 2));

      const mesh1001 = new THREE.Mesh(geom1001, mat1001);
      const mesh1002 = new THREE.Mesh(geom1002, mat1002);

      mesh1001.castShadow = true;
      mesh1001.receiveShadow = true;
      mesh1002.castShadow = true;
      mesh1002.receiveShadow = true;

      const parent = oldMesh.parent;
      const splitGroup = new THREE.Group();
      splitGroup.name = `${oldMesh.name}-split-udim`;
      splitGroup.position.copy(oldMesh.position);
      splitGroup.rotation.copy(oldMesh.rotation);
      splitGroup.scale.copy(oldMesh.scale);
      splitGroup.add(mesh1001, mesh1002);

      if (parent) {
        parent.remove(oldMesh);
        parent.add(splitGroup);
      }
    }

    clone.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(clone);
    const center = box.getCenter(new THREE.Vector3());
    clone.position.set(-center.x, -box.min.y, -center.z);
    return clone;
  }, [fbx, maps]);

  return (
    <group
      name="keeper-house-foyer-old-side-table"
      position={[2.70, 0.60, -0.31]}
      rotation={[0, -Math.PI / 2, 0]}
      scale={[0.03, 0.03, 0.03]}
    >
      <primitive object={model} />
    </group>
  );
}

function ParlorTableAndChair() {
  const fbx = useFBX(PARLOR_TABLE_CHAIR_FBX_PATH);
  const [tableColor, tableNormal, tableRoughness, tableAO, chairColor, chairNormal, chairRoughness, chairAO] = useTexture(
    Object.values(PARLOR_TABLE_CHAIR_TEXTURES),
  );

  const maps = useMemo(() => {
    const next = {
      tableColor: tableColor.clone(),
      tableNormal: tableNormal.clone(),
      tableRoughness: tableRoughness.clone(),
      tableAO: tableAO.clone(),
      chairColor: chairColor.clone(),
      chairNormal: chairNormal.clone(),
      chairRoughness: chairRoughness.clone(),
      chairAO: chairAO.clone(),
    };
    next.tableColor.colorSpace = THREE.SRGBColorSpace;
    next.chairColor.colorSpace = THREE.SRGBColorSpace;
    next.tableNormal.colorSpace = THREE.NoColorSpace;
    next.tableRoughness.colorSpace = THREE.NoColorSpace;
    next.tableAO.colorSpace = THREE.NoColorSpace;
    next.chairNormal.colorSpace = THREE.NoColorSpace;
    next.chairRoughness.colorSpace = THREE.NoColorSpace;
    next.chairAO.colorSpace = THREE.NoColorSpace;
    return next;
  }, [tableColor, tableNormal, tableRoughness, tableAO, chairColor, chairNormal, chairRoughness, chairAO]);

  const model = useMemo(() => {
    const clone = fbx.clone(true);
    clone.updateMatrixWorld(true);
    clone.scale.setScalar(0.01);
    clone.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(clone);
    const center = box.getCenter(new THREE.Vector3());
    clone.position.set(-center.x, -box.min.y, -center.z);
    clone.updateMatrixWorld(true);

    clone.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;

      const isChair = /chair/i.test(`${object.name} ${object.material?.name ?? ""}`);
      const colorMap = isChair ? maps.chairColor : maps.tableColor;
      const normalMap = isChair ? maps.chairNormal : maps.tableNormal;
      const roughnessMap = isChair ? maps.chairRoughness : maps.tableRoughness;
      const aoMap = isChair ? maps.chairAO : maps.tableAO;

      // The supplied FBX comes in with Blender/FBX materials that do not
      // reliably expose the PBR slots through Three's FBXLoader. Replace
      // those materials with Standard materials and bind the supplied maps
      // explicitly. No geometry or authored textures are substituted.
      const sourceMaterials = Array.isArray(object.material) ? object.material : [object.material];
      const nextMaterials = sourceMaterials.map((source) => {
        const m = new THREE.MeshStandardMaterial({
          color: source.color ? source.color.clone().multiplyScalar(0.62) : new THREE.Color(0x6f675a),
          map: colorMap,
          normalMap,
          roughnessMap,
          aoMap,
          roughness: 0.97,
          metalness: 0,
          side: source.side,
          transparent: source.transparent,
          opacity: source.opacity,
          alphaTest: source.alphaTest,
          depthWrite: source.depthWrite,
        });
        if (object.geometry.getAttribute("uv") && !object.geometry.getAttribute("uv2")) {
          object.geometry.setAttribute("uv2", object.geometry.getAttribute("uv"));
        }
        applyPacificMoisturePass(m, { absorption: 0.88, sheenRoughness: 0.58 });
        applyFurnitureMoistureShader(m, { floorElevation: 0.60 });
        return m;
      });

      object.material = Array.isArray(object.material) ? nextMaterials : nextMaterials[0];
      object.castShadow = true;
      object.receiveShadow = true;
    });

    return clone;
  }, [fbx, maps]);

  return (
    <group
      name="keeper-house-parlor-table-and-chair"
      position={[-4.00, 0.60, -0.49]}
      rotation={[0, Math.PI / 2, 0]}
      scale={[1.45, 1.15, 1.45]}
    >
      <primitive object={model} />
    </group>
  );
}

function ParlorRug() {
  const fbx = useFBX(PARLOR_RUG_FBX_PATH);
  const rugTexture = useTexture(PARLOR_RUG_TEXTURE_PATH);

  const model = useMemo(() => {
    const clone = fbx.clone(true);
    clone.updateMatrixWorld(true);

    // Normalize only the supplied rug model. Its authored geometry is retained.
    clone.scale.setScalar(0.01);
    clone.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(clone);
    const center = box.getCenter(new THREE.Vector3());
    clone.position.set(-center.x, -box.min.y, -center.z);
    clone.updateMatrixWorld(true);

    // The FBX's material type is not reliable in the loader, so replace the
    // imported material with a real PBR material and bind a private clone of
    // the supplied rug map. This avoids mutating the object returned by useTexture.
    const rugMap = rugTexture.clone();
    rugMap.colorSpace = THREE.SRGBColorSpace;
    rugMap.wrapS = THREE.ClampToEdgeWrapping;
    rugMap.wrapT = THREE.ClampToEdgeWrapping;
    rugMap.needsUpdate = true;

    clone.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.castShadow = true;
      object.receiveShadow = true;

      const oldMaterials = Array.isArray(object.material) ? object.material : [object.material];
      const nextMaterials = oldMaterials.map((oldMaterial) => {
        const material = new THREE.MeshStandardMaterial({
          map: rugMap,
          color: 0xffffff,
          roughness: 0.92,
          metalness: 0,
          side: oldMaterial.side,
        });
        material.name = `ParlorRug_${oldMaterial.name || "Material"}`;
        applyRugWaterloggingShader(material, { floorElevation: 0.60 });
        return material;
      });

      object.material = Array.isArray(object.material) ? nextMaterials : nextMaterials[0];
    });

    return clone;
  }, [fbx, rugTexture]);

  return (
    <group
      name="keeper-house-parlor-rug"
      position={[-3.10, 0.605, 3.00]}
      rotation={[0, Math.PI / 2, 0]}
    >
      <primitive object={model} />
    </group>
  );
}

function ParlorSofa() {
  const { scene } = useGLTF(PARLOR_SOFA_GLB_PATH);

  const model = useMemo(() => {
    const clone = scene.clone(true);
    clone.updateMatrixWorld(true);

    // Preserve the supplied GLB hierarchy, embedded PBR materials, and authored
    // transforms. Only normalize its placement around the visible geometry.
    const box = new THREE.Box3().setFromObject(clone);
    const center = box.getCenter(new THREE.Vector3());
    clone.position.set(-center.x, -box.min.y, -center.z);
    clone.updateMatrixWorld(true);

    clone.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.castShadow = true;
      object.receiveShadow = true;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((mat) => {
        if (mat) {
          applyPacificMoisturePass(mat, { absorption: 0.85, sheenRoughness: 0.65 });
        }
      });
    });

    return clone;
  }, [scene]);

  return (
    <group
      name="keeper-house-parlor-sofa"
      position={[-3.54, 0.60, 4.40]}
      rotation={[0, Math.PI + THREE.MathUtils.degToRad(10), 0]}
      scale={[1.125, 1.125, 1.125]}
    >
      <primitive object={model} />
    </group>
  );
}


// ========================================================
// COASTAL MOISTURE + WATER DETAIL
// Shared ownership bridge for the global Keeper-house shader passes.
// The first pass that touches a material creates one owned clone; subsequent
// passes borrow that same clone and register themselves as owners. Cleanup only
// restores/disposes the clone after the last pass releases it.
type KeeperPassOwnedMaterialState = {
  original: THREE.Material;
  owners: Set<string>;
};

const KEEPER_PASS_OWNERS_KEY = "keeperPassOwnedMaterialState";

function acquireKeeperPassMaterial(
  mesh: THREE.Mesh,
  materialIndex: number,
  owner: string,
): { material: THREE.Material; original: THREE.Material } {
  const currentMaterials = Array.isArray(mesh.material)
    ? mesh.material
    : [mesh.material];
  const current = currentMaterials[materialIndex];

  const existingState = current?.userData?.[KEEPER_PASS_OWNERS_KEY] as
    | KeeperPassOwnedMaterialState
    | undefined;

  if (existingState) {
    existingState.owners.add(owner);
    return { material: current, original: existingState.original };
  }

  const clone = current.clone();
  const state: KeeperPassOwnedMaterialState = {
    original: current,
    owners: new Set([owner]),
  };
  clone.userData[KEEPER_PASS_OWNERS_KEY] = state;

  if (Array.isArray(mesh.material)) {
    const nextMaterials = mesh.material.slice();
    nextMaterials[materialIndex] = clone;
    mesh.material = nextMaterials;
  } else {
    mesh.material = clone;
  }

  return { material: clone, original: current };
}

function releaseKeeperPassMaterial(
  mesh: THREE.Mesh,
  material: THREE.Material,
  owner: string,
  original: THREE.Material,
  materialIndex: number,
): void {
  const state = material.userData?.[KEEPER_PASS_OWNERS_KEY] as
    | KeeperPassOwnedMaterialState
    | undefined;
  if (!state) return;

  state.owners.delete(owner);
  if (state.owners.size > 0) return;

  if (Array.isArray(mesh.material)) {
    const currentMaterials = mesh.material.slice();
    if (currentMaterials[materialIndex] === material) {
      currentMaterials[materialIndex] = original;
      mesh.material = currentMaterials;
    }
  } else if (mesh.material === material) {
    mesh.material = original;
  }

  delete material.userData[KEEPER_PASS_OWNERS_KEY];
  material.dispose();
}

// One idempotent surface wrapper plus separate overlay geometry.
// ========================================================

function isKeeperInteriorObject(object: THREE.Object3D): boolean {
  let current: THREE.Object3D | null = object;
  while (current) {
    if ((current.name || '').toLowerCase().includes('st-elmo-keeper-house-interior')) return true;
    current = current.parent;
  }
  return false;
}

function CoastalMoistureSurfacePass() {
  return <fogExp2 attach="fog" args={[0x87949a, 0.018]} />;
}

// ========================================================
// LOCALIZED COASTAL WEATHERING & MOISTURE PASS V3
// Consolidated, idempotent surface pass for architecture-grounded moisture,
// gravity-aligned rivulets from real leaks, and restrained corner decay.
// ========================================================

function CoastalWeatheringSurfacePass() {
  const { scene } = useThree();

  useEffect(() => {
    const wrappedMeshEntries: Array<{
      mesh: THREE.Mesh;
      materialIndex: number;
      original: THREE.Material;
      wrapped: THREE.Material;
    }> = [];

    const materialCache = new Map<THREE.Material, THREE.Material>();

    const isExcludedObject = (obj: THREE.Object3D): boolean => {
      let curr: THREE.Object3D | null = obj;
      while (curr) {
        const name = (curr.name || '').toLowerCase();
        if (
          name.includes('exit-group') ||
          name.includes('collider') ||
          name.includes('trigger') ||
          name.includes('particles') ||
          name.includes('debris') ||
          name.includes('rain') ||
          name.includes('audio') ||
          name.includes('sound')
        ) return true;
        if (curr.userData?.stElmoColliderFloor || curr.userData?.isCollisionOnly) return true;
        curr = curr.parent;
      }
      return false;
    };

    const scan = () => {
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        if (!isKeeperInteriorObject(object)) return;
        if (isExcludedObject(object)) return;

        const materials = Array.isArray(object.material)
          ? object.material
          : [object.material];

        let materialsChanged = false;
        const nextMaterials = materials.slice();

        for (let materialIndex = 0; materialIndex < materials.length; materialIndex++) {
          const sourceMaterial = materials[materialIndex];
          if (
            !(
              sourceMaterial instanceof THREE.MeshStandardMaterial ||
              sourceMaterial instanceof THREE.MeshPhysicalMaterial
            )
          ) continue;
          if (sourceMaterial.userData.isParlorWallpaper) continue;
          if (sourceMaterial.userData.stElmoFloor) continue;
          if (sourceMaterial.userData.coastalWeatheringWrapped) continue;

          let targetMaterial = materialCache.get(sourceMaterial);
          if (!targetMaterial) {
            targetMaterial = sourceMaterial.clone();
            const originalOnBeforeCompile = targetMaterial.onBeforeCompile;
            const originalCacheKey = targetMaterial.customProgramCacheKey;

            targetMaterial.userData.coastalWeatheringWrapped = true;

            targetMaterial.onBeforeCompile = (shader, renderer) => {
              if (originalOnBeforeCompile) {
                originalOnBeforeCompile.call(targetMaterial, shader, renderer);
              }

              if (!shader.vertexShader.includes('KEEPER_COASTAL_WEATHERING_VARYINGS')) {
                shader.vertexShader = shader.vertexShader.replace(
                  'void main() {',
                  `
                  // KEEPER_COASTAL_WEATHERING_VARYINGS
                  varying vec3 vKeeperCoastalWeatherWorldPos;
                  varying vec3 vKeeperCoastalWeatherWorldNormal;
                  void main() {
                  `,
                );

                shader.vertexShader = shader.vertexShader.replace(
                  '#include <beginnormal_vertex>',
                  `
                  #include <beginnormal_vertex>
                  vKeeperCoastalWeatherWorldNormal =
                    normalize(mat3(modelMatrix) * objectNormal);
                  `,
                );

                shader.vertexShader = shader.vertexShader.replace(
                  '#include <begin_vertex>',
                  `
                  #include <begin_vertex>
                  vKeeperCoastalWeatherWorldPos =
                    (modelMatrix * vec4(transformed, 1.0)).xyz;
                  `,
                );
              }

              if (!shader.fragmentShader.includes('KEEPER_COASTAL_WEATHERING_DECLS')) {
                shader.fragmentShader = shader.fragmentShader.replace(
                  'void main() {',
                  `
                  // KEEPER_COASTAL_WEATHERING_DECLS
                  varying vec3 vKeeperCoastalWeatherWorldPos;
                  varying vec3 vKeeperCoastalWeatherWorldNormal;

                  float keeperWeatherHash(vec3 p) {
                    p = fract(p * 0.1031);
                    p += dot(p, p.yzx + 33.33);
                    return fract((p.x + p.y) * p.z);
                  }

                  float keeperWeatherNoise(vec3 p) {
                    vec3 i = floor(p);
                    vec3 f = fract(p);
                    f = f * f * (3.0 - 2.0 * f);

                    float n000 = keeperWeatherHash(i + vec3(0.0, 0.0, 0.0));
                    float n100 = keeperWeatherHash(i + vec3(1.0, 0.0, 0.0));
                    float n010 = keeperWeatherHash(i + vec3(0.0, 1.0, 0.0));
                    float n110 = keeperWeatherHash(i + vec3(1.0, 1.0, 0.0));
                    float n001 = keeperWeatherHash(i + vec3(0.0, 0.0, 1.0));
                    float n101 = keeperWeatherHash(i + vec3(1.0, 0.0, 1.0));
                    float n011 = keeperWeatherHash(i + vec3(0.0, 1.0, 1.0));
                    float n111 = keeperWeatherHash(i + vec3(1.0, 1.0, 1.0));

                    float nx00 = mix(n000, n100, f.x);
                    float nx10 = mix(n010, n110, f.x);
                    float nx01 = mix(n001, n101, f.x);
                    float nx11 = mix(n011, n111, f.x);
                    float nxy0 = mix(nx00, nx10, f.y);
                    float nxy1 = mix(nx01, nx11, f.y);
                    return mix(nxy0, nxy1, f.z);
                  }

                  float keeperWeatherFbm2(vec3 p) {
                    return keeperWeatherNoise(p) * 0.65 + keeperWeatherNoise(p * 2.08 + vec3(11.3, 5.7, 19.1)) * 0.35;
                  }

                  void main() {
                  `,
                );
              }

              if (!shader.fragmentShader.includes('KEEPER_COASTAL_WEATHERING_LAYER')) {
                shader.fragmentShader = shader.fragmentShader.replace(
                  '#include <metalnessmap_fragment>',
                  `
                  #include <metalnessmap_fragment>

                  // KEEPER_COASTAL_WEATHERING_LAYER
                  vec3 kwPos = vKeeperCoastalWeatherWorldPos;
                  vec3 kwNorm = normalize(vKeeperCoastalWeatherWorldNormal);

                  float kwVert = 1.0 - smoothstep(0.18, 0.72, abs(kwNorm.y));
                  float kwUp = smoothstep(0.35, 0.85, kwNorm.y);

                  float kwFloorY = kwPos.y < 3.70 ? 0.60 : (kwPos.y < 6.85 ? 3.75 : 6.90);
                  float kwCeilY = kwPos.y < 3.70 ? 3.65 : (kwPos.y < 6.85 ? 6.90 : 9.50);
                  float kwDistAboveFloor = max(0.0, kwPos.y - kwFloorY);
                  float kwDistBelowCeil = max(0.0, kwCeilY - kwPos.y);

                  float kwDistWest = abs(kwPos.x - (-5.50));
                  float kwDistEast = abs(kwPos.x - 4.60);
                  float kwDistNorth = abs(kwPos.z - (-7.10));
                  float kwDistSouth = abs(kwPos.z - 5.60);
                  float kwDistOuter = min(min(kwDistWest, kwDistEast), min(kwDistNorth, kwDistSouth));

                  float kwOuterEnvelope = 1.0 - smoothstep(0.10, 2.80, kwDistOuter);
                  float kwExposure = clamp(kwOuterEnvelope * 0.85 + 0.15, 0.08, 1.0);

                  float kwSortedDist1 = min(kwDistWest, kwDistEast);
                  float kwSortedDist2 = min(kwDistNorth, kwDistSouth);
                  float kwCornerProx = (1.0 - smoothstep(0.05, 0.60, kwSortedDist1)) * (1.0 - smoothstep(0.05, 0.60, kwSortedDist2));

                  bool alongX = abs(kwNorm.x) > 0.5;
                  float wallT = alongX ? kwPos.z : kwPos.x;

                  float kwBroadNoise = keeperWeatherFbm2(kwPos * vec3(0.45, 0.30, 0.45) + vec3(5.2, 1.8, 9.3));
                  float kwFineNoise = keeperWeatherNoise(kwPos * 2.2 + vec3(14.1, 8.4, 3.2));

                  // 1. ARCHITECTURAL DAMP & CAPILLARY RISE (Darkens porous surfaces, increases specular sheen)
                  float kwRiseHeight = mix(0.20, 0.65, kwBroadNoise);
                  float kwBaseDamp = (1.0 - smoothstep(kwRiseHeight * 0.25, kwRiseHeight, kwDistAboveFloor)) * kwVert;
                  float kwCeilDamp = (1.0 - smoothstep(0.05, 0.40, kwDistBelowCeil)) * (0.35 + 0.65 * kwCornerProx) * kwVert;
                  float kwDampMask = clamp(kwBaseDamp * 0.85 + kwCeilDamp * 0.55, 0.0, 1.0) * mix(0.70, 1.0, kwFineNoise);

                  // Water absorption darkens base albedo
                  diffuseColor.rgb *= mix(1.0, 0.74, kwDampMask * 0.70);
                  // Damp surfaces have higher specular / lower roughness
                  roughnessFactor = mix(roughnessFactor, 0.28, kwDampMask * 0.55);

                  // 2. GRAVITY-ALIGNED RIVULETS FROM ARCHITECTURAL LEAKS (Window sills and ceiling penetrations)
                  float kwLeakRivulet = 0.0;
                  vec3 kwWindows[9];
                  kwWindows[0] = vec3(-3.54, 1.40, 5.55);
                  kwWindows[1] = vec3(-5.45, 1.65, -5.10);
                  kwWindows[2] = vec3(-3.80, 1.65, -7.05);
                  kwWindows[3] = vec3(2.40, 1.65, -7.05);
                  kwWindows[4] = vec3(-5.45, 4.90, -5.87);
                  kwWindows[5] = vec3(-2.49, 4.90, -7.05);
                  kwWindows[6] = vec3(0.89, 4.90, -7.05);
                  kwWindows[7] = vec3(3.40, 4.90, -7.05);
                  kwWindows[8] = vec3(4.55, 4.90, -4.00);

                  for (int j = 0; j < 9; j++) {
                    vec3 w = kwWindows[j];
                    float dy = w.y - kwPos.y;
                    if (dy > -0.05 && dy < 1.40) {
                      float winT = alongX ? w.z : w.x;
                      float wallDist = alongX ? abs(kwPos.x - w.x) : abs(kwPos.z - w.z);
                      if (wallDist < 0.30 && abs(wallT - winT) < 0.65) {
                        float wobble = (keeperWeatherNoise(vec3(kwPos.y * 3.5, winT, 11.2)) - 0.5) * 0.035;
                        float dHoriz = abs(wallT - winT + wobble);
                        float stream = 1.0 - smoothstep(0.012, 0.038, dHoriz);
                        float vFade = smoothstep(1.35, 0.0, dy) * smoothstep(-0.04, 0.04, dy);
                        kwLeakRivulet += stream * vFade * 0.75;
                      }
                    }
                  }

                  vec3 kwCeilLeaks[3];
                  kwCeilLeaks[0] = vec3(-2.85, 3.65, 2.45);
                  kwCeilLeaks[1] = vec3(-3.20, 3.65, -4.50);
                  kwCeilLeaks[2] = vec3(1.25, 3.65, -0.45);

                  for (int k = 0; k < 3; k++) {
                    vec3 cl = kwCeilLeaks[k];
                    float dy = cl.y - kwPos.y;
                    if (dy > 0.0 && dy < 3.0) {
                      float clT = alongX ? cl.z : cl.x;
                      float wallDist = alongX ? abs(kwPos.x - cl.x) : abs(kwPos.z - cl.z);
                      if (wallDist < 0.75) {
                        float wobble = (keeperWeatherNoise(vec3(kwPos.y * 2.8, clT, 42.1)) - 0.5) * 0.04;
                        float dHoriz = abs(wallT - clT + wobble);
                        float stream = 1.0 - smoothstep(0.015, 0.045, dHoriz);
                        float vFade = smoothstep(3.0, 0.0, dy);
                        kwLeakRivulet += stream * vFade * (1.0 - wallDist / 0.75) * 0.65;
                      }
                    }
                  }

                  kwLeakRivulet = clamp(kwLeakRivulet, 0.0, 0.85) * kwVert;
                  diffuseColor.rgb *= mix(1.0, 0.64, kwLeakRivulet);
                  roughnessFactor = mix(roughnessFactor, 0.20, kwLeakRivulet * 0.85);

                  // 3. RESTRAINED CREVICE MOLD IN LOW CORNERS (Muted charcoal green-black, no bright tint)
                  float kwBaseCorner = (1.0 - smoothstep(0.02, 0.20, kwDistAboveFloor)) * smoothstep(0.25, 0.65, kwCornerProx);
                  float kwMoldNoise = keeperWeatherNoise(kwPos * 4.2 + vec3(31.2, 9.4, 18.7));
                  float kwMoldMask = smoothstep(0.48, 0.80, kwMoldNoise) * kwBaseCorner * kwVert * 0.70;
                  vec3 kwMoldColor = vec3(0.055, 0.065, 0.045);
                  diffuseColor.rgb = mix(diffuseColor.rgb, kwMoldColor, kwMoldMask);

                  // 4. MINERAL SALT CRUST ON DRYING BOUNDARIES (Desaturated pale crust)
                  float kwSaltBand = smoothstep(0.20, 0.38, kwDistAboveFloor) * (1.0 - smoothstep(0.40, 0.62, kwDistAboveFloor));
                  float kwSaltNoise = keeperWeatherNoise(kwPos * 3.8 + vec3(7.4, 23.1, 14.8));
                  float kwSaltMask = smoothstep(0.55, 0.82, kwSaltNoise) * kwSaltBand * kwVert * mix(0.3, 0.8, kwExposure) * 0.40;
                  vec3 kwSaltColor = vec3(0.70, 0.68, 0.64);
                  diffuseColor.rgb = mix(diffuseColor.rgb, kwSaltColor, kwSaltMask * 0.50);
                  roughnessFactor = mix(roughnessFactor, 0.88, kwSaltMask * 0.60);

                  // 5. HARDWARE RUST AT MAJOR DOOR/WINDOW HINGE ANCHORS
                  vec3 kwRustAnchors[4];
                  kwRustAnchors[0] = vec3(-5.45, 2.40, -1.20);
                  kwRustAnchors[1] = vec3(-3.50, 3.20, 5.55);
                  kwRustAnchors[2] = vec3(1.80, 3.20, 3.10);
                  kwRustAnchors[3] = vec3(4.55, 3.30, -4.80);

                  float kwRustAccum = 0.0;
                  for (int i = 0; i < 4; i++) {
                    vec3 a = kwRustAnchors[i];
                    float dy = a.y - kwPos.y;
                    if (dy > -0.05 && dy < 1.20) {
                      float anchorT = alongX ? a.z : a.x;
                      float wallDist = alongX ? abs(kwPos.x - a.x) : abs(kwPos.z - a.z);
                      if (wallDist < 0.25) {
                        float lateralDist = abs(wallT - anchorT);
                        float stream = 1.0 - smoothstep(0.015, 0.038, lateralDist);
                        float vertFade = smoothstep(1.20, 0.0, dy) * smoothstep(-0.04, 0.04, dy);
                        float pin = 1.0 - smoothstep(0.01, 0.06, length(kwPos - a));
                        kwRustAccum += stream * vertFade * 0.70 + pin * 1.2;
                      }
                    }
                  }
                  float kwRustMask = clamp(kwRustAccum, 0.0, 0.85) * kwVert;
                  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.10, 0.05), kwRustMask * 0.75);
                  roughnessFactor = mix(roughnessFactor, 0.85, kwRustMask * 0.50);
                  `,
                );
              }
            };

            targetMaterial.customProgramCacheKey = () =>
              `${originalCacheKey ? originalCacheKey.call(targetMaterial) : ""}|keeper-coastal-weathering-v3`;

            targetMaterial.needsUpdate = true;
            materialCache.set(sourceMaterial, targetMaterial);
          }

          nextMaterials[materialIndex] = targetMaterial;
          materialsChanged = true;

          wrappedMeshEntries.push({
            mesh: object,
            materialIndex,
            original: sourceMaterial,
            wrapped: targetMaterial,
          });
        }

        if (materialsChanged) {
          object.material = Array.isArray(object.material) ? nextMaterials : nextMaterials[0];
        }
      });
    };

    scan();

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const handleUpdate = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(scan, 200);
    };

    window.addEventListener("st-elmo:scene-updated", handleUpdate);

    return () => {
      window.removeEventListener("st-elmo:scene-updated", handleUpdate);
      if (debounceTimer) clearTimeout(debounceTimer);

      for (const entry of wrappedMeshEntries) {
        if (Array.isArray(entry.mesh.material)) {
          entry.mesh.material[entry.materialIndex] = entry.original;
        } else {
          entry.mesh.material = entry.original;
        }
      }

      for (const wrapped of materialCache.values()) {
        delete wrapped.userData.coastalWeatheringWrapped;
        wrapped.dispose();
      }
      materialCache.clear();
    };
  }, [scene]);

  return null;
}

const particleFlashlightPosScratch = new THREE.Vector3();
const particleFlashlightDirScratch = new THREE.Vector3();

function CoastalAtmosphereParticles() {
  const pointsRef = useRef<THREE.Points>(null);

  const geometry = useMemo(() => {
    // Fewer, finer motes keep the atmosphere quiet instead of snowy.
    const count = 280;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const seeds = new Float32Array(count);
    const drifts = new Float32Array(count);

    const random01 = (n: number) => {
      const value = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return value - Math.floor(value);
    };

    for (let i = 0; i < count; i += 1) {
      const x = random01(i * 4 + 1);
      const y = random01(i * 4 + 2);
      const z = random01(i * 4 + 3);
      const seed = random01(i * 4 + 4);

      positions[i * 3] = -5.35 + x * 9.80;
      positions[i * 3 + 1] = 0.72 + y * 6.00;
      positions[i * 3 + 2] = -7.00 + z * 12.48;

      sizes[i] = THREE.MathUtils.lerp(0.018, 0.045, seed);
      phases[i] = random01(i + 91) * Math.PI * 2;
      seeds[i] = seed;
      drifts[i] = THREE.MathUtils.lerp(0.035, 0.10, y);
    }

    const buffer = new THREE.BufferGeometry();
    buffer.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    buffer.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    buffer.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
    buffer.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
    buffer.setAttribute("aDrift", new THREE.BufferAttribute(drifts, 1));
    return buffer;
  }, []);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uFlashlightPos: { value: new THREE.Vector3(0.25, -0.35, 0.0) },
          uFlashlightDir: { value: new THREE.Vector3(0, 0, -1) },
        },
        vertexShader: `
          uniform float uTime;
          attribute float aSize;
          attribute float aPhase;
          attribute float aSeed;
          attribute float aDrift;
          varying float vDustSeed;
          varying vec3 vDustWorldPos;

          void main() {
            vec3 p = position;
            float t = uTime * aDrift;

            p.x += sin(t + aPhase * 1.7) * 0.12;
            p.y += sin(t * 0.72 + aPhase * 0.9) * 0.075;
            p.z += cos(t * 0.83 + aPhase * 1.3) * 0.12;

            if (p.x > 4.45) p.x = -5.35;
            if (p.x < -5.35) p.x = 4.45;
            if (p.y > 6.72) p.y = 0.72;
            if (p.y < 0.72) p.y = 6.72;
            if (p.z > 5.48) p.z = -7.00;
            if (p.z < -7.00) p.z = 5.48;

            vDustWorldPos = p;
            vDustSeed = aSeed;

            vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mvPosition;
            gl_PointSize = clamp(
              aSize * (180.0 / max(0.5, -mvPosition.z)),
              1.0,
              3.5
            );
          }
        `,
        fragmentShader: `
          uniform vec3 uFlashlightPos;
          uniform vec3 uFlashlightDir;
          varying float vDustSeed;
          varying vec3 vDustWorldPos;

          void main() {
            vec2 uv = gl_PointCoord - vec2(0.5);
            float r = length(uv);
            if (r > 0.5) discard;

            // A soft, faint body with a tiny central glint.
            float body = 1.0 - smoothstep(0.08, 0.5, r);
            vec3 toDust = vDustWorldPos - uFlashlightPos;
            float distanceToLight = length(toDust);
            vec3 dustDirection = normalize(toDust);
            float cone = dot(dustDirection, normalize(uFlashlightDir));

            float coneFade = smoothstep(
              cos(radians(24.0)),
              cos(radians(13.0)),
              cone
            );
            float distanceFade = 1.0 - smoothstep(1.0, 7.0, distanceToLight);
            float beam = coneFade * distanceFade;

            float core = 1.0 - smoothstep(0.015, 0.15, r);
            float glint = core * beam * mix(0.30, 1.0, vDustSeed);
            float bodyAlpha = body * mix(0.025, 0.065, vDustSeed);
            float glintAlpha = glint * 0.58;

            vec3 dustColor = vec3(0.58, 0.64, 0.64);
            vec3 glintColor = vec3(0.94, 0.91, 0.78);
            vec3 color = mix(dustColor, glintColor, glint);
            float alpha = clamp(bodyAlpha + glintAlpha, 0.0, 0.72);
            gl_FragColor = vec4(color, alpha);
          }
        `,
        toneMapped: false,
      }),
    [],
  );

  useFrame(({ clock, camera }) => {
    const points = pointsRef.current;
    if (!points) return;

    const pointsMaterial = points.material;
    if (!(pointsMaterial instanceof THREE.ShaderMaterial)) return;

    pointsMaterial.uniforms.uTime.value = clock.elapsedTime;
    camera.getWorldPosition(particleFlashlightPosScratch);
    camera.getWorldDirection(particleFlashlightDirScratch);
    pointsMaterial.uniforms.uFlashlightPos.value.copy(particleFlashlightPosScratch);
    pointsMaterial.uniforms.uFlashlightDir.value.copy(particleFlashlightDirScratch);
    points.frustumCulled = false;
  });

  return (
    <points ref={pointsRef} geometry={geometry} material={material} renderOrder={3} />
  );
}

// ========================================================
// KEEPER HOUSE REALISM PASS: MICRO-GEOMETRY / POM LAYER
// ========================================================
function applyKeeperPOMToMaterial(material: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial) {
  if (material.userData.keeperPOMWrapped) return;
  if (material.userData.isParlorWallpaper) return;
  if (!material.userData.useKeeperPOM) return;

  material.userData.keeperPOMWrapped = true;
  const originalOnBeforeCompile = material.onBeforeCompile;
  const originalCacheKey = material.customProgramCacheKey;

  material.customProgramCacheKey = () => {
    const prev = originalCacheKey ? originalCacheKey.call(material) : "";
    return `${prev}|keeper-pom-relief-v1`;
  };

  material.onBeforeCompile = (shader, renderer) => {
    originalOnBeforeCompile.call(material, shader, renderer);

    if (shader.fragmentShader.includes("KEEPER_COASTAL_POM_LAYER")) return;

    if (!shader.vertexShader.includes("vKeeperPomWorldPos")) {
      shader.vertexShader = shader.vertexShader.replace(
        "void main() {",
        `
        varying vec3 vKeeperPomWorldPos;
        varying vec3 vKeeperPomWorldNormal;
        void main() {
        `
      );
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
        #include <begin_vertex>
        vKeeperPomWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vKeeperPomWorldNormal = normalize(mat3(modelMatrix) * normal);
        `
      );
    }

    shader.fragmentShader = shader.fragmentShader.replace(
      "void main() {",
      `
      // KEEPER_COASTAL_POM_LAYER
      varying vec3 vKeeperPomWorldPos;
      varying vec3 vKeeperPomWorldNormal;

      #if defined(texture2DLodEXT) || defined(GL_EXT_shader_texture_lod)
      #define vp_sample2D(tex, coord) texture2DLodEXT(tex, coord, 0.0)
      #elif __VERSION__ >= 300
      #define vp_sample2D(tex, coord) textureLod(tex, coord, 0.0)
      #else
      #define vp_sample2D(tex, coord) texture2D(tex, coord)
      #endif

      float keeperPomSampleHeight(vec2 uv) {
        float h = 0.5;
        #ifdef USE_NORMALMAP
        h = vp_sample2D(normalMap, uv).b;
        #endif
        #ifdef USE_ROUGHNESSMAP
        h *= (1.0 - vp_sample2D(roughnessMap, uv).g * 0.38);
        #endif
        #ifdef USE_AOMAP
        h *= mix(0.45, 1.0, vp_sample2D(aoMap, uv).r);
        #endif
        return clamp(h, 0.0, 1.0);
      }

      void main() {
      `
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `
      #ifdef USE_MAP
      vec2 keeperFinalPomUv = vMapUv;
      float keeperPomOcclusion = 1.0;
      {
        vec3 pV = normalize(cameraPosition - vKeeperPomWorldPos);
        vec3 pN = normalize(vKeeperPomWorldNormal);
        float pNdotV = clamp(dot(pN, pV), 0.0, 1.0);

        // Distance attenuation: fade out smoothly between 1.5m and 5.0m
        float pDist = length(cameraPosition - vKeeperPomWorldPos);
        float pDistFade = 1.0 - smoothstep(1.5, 5.0, pDist);

        // Angle modulation: stronger at grazing angles, smooth fade at extreme grazing
        float pAngleFade = smoothstep(0.06, 0.35, pNdotV) * (1.0 - 0.40 * pNdotV);
        float pScale = 0.015 * pDistFade * pAngleFade;

        if (pScale > 0.0002) {
          vec3 pT, pB;
          if (abs(pN.y) > 0.7) {
            pT = vec3(1.0, 0.0, 0.0);
            pB = vec3(0.0, 0.0, 1.0);
          } else if (abs(pN.x) > 0.7) {
            pT = vec3(0.0, 0.0, -sign(pN.x));
            pB = vec3(0.0, 1.0, 0.0);
          } else {
            pT = vec3(sign(pN.z), 0.0, 0.0);
            pB = vec3(0.0, 1.0, 0.0);
          }
          vec3 tsV = vec3(dot(pV, pT), dot(pV, pB), dot(pV, pN));
          vec2 pStep = (tsV.xy / max(abs(tsV.z), 0.20)) * pScale;

          const int POM_STEPS = 8;
          float stepFrac = 1.0 / float(POM_STEPS);
          vec2 deltaUv = pStep * stepFrac;
          vec2 curUv = vMapUv;
          float curLayerH = 1.0;
          float curH = keeperPomSampleHeight(curUv);

          for (int pi = 0; pi < POM_STEPS; pi++) {
            if (curH >= curLayerH) break;
            curUv -= deltaUv;
            curLayerH -= stepFrac;
            curH = keeperPomSampleHeight(curUv);
          }

          vec2 prevUv = curUv + deltaUv;
          float nextDist = curH - curLayerH;
          float prevDist = keeperPomSampleHeight(prevUv) - (curLayerH + stepFrac);
          float w = nextDist / (nextDist - prevDist + 1e-5);
          keeperFinalPomUv = mix(curUv, prevUv, clamp(w, 0.0, 1.0));
          keeperPomOcclusion = clamp(0.72 + 0.28 * curH, 0.65, 1.0);
        }
      }

      vec4 sampledDiffuseColor = texture2D( map, keeperFinalPomUv );
      diffuseColor *= sampledDiffuseColor;
      diffuseColor.rgb *= keeperPomOcclusion;
      #endif
      `
    );

    material.needsUpdate = true;
  };
}

export function KeeperMicroGeometryPass() {
  const { scene } = useThree();

  useEffect(() => {
    const pomEntries: Array<{
      mesh: THREE.Mesh;
      materialIndex: number;
      material: THREE.Material;
      original: THREE.Material;
      originalOnBeforeCompile: NonNullable<THREE.Material["onBeforeCompile"]>;
      originalCacheKey: THREE.Material["customProgramCacheKey"];
    }> = [];

    const scan = () => {
      scene.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (let materialIndex = 0; materialIndex < materials.length; materialIndex++) {
          const sourceMaterial = materials[materialIndex];
          if (
            !(
              sourceMaterial instanceof THREE.MeshStandardMaterial ||
              sourceMaterial instanceof THREE.MeshPhysicalMaterial
            ) ||
            !sourceMaterial.userData.useKeeperPOM ||
            sourceMaterial.userData.isParlorWallpaper ||
            sourceMaterial.userData.keeperPOMWrapped
          ) {
            continue;
          }

          const { material, original } = acquireKeeperPassMaterial(
            obj,
            materialIndex,
            "keeperPOM",
          );
          if (
            !(
              material instanceof THREE.MeshStandardMaterial ||
              material instanceof THREE.MeshPhysicalMaterial
            ) ||
            material.userData.keeperPOMWrapped
          ) {
            continue;
          }

          const originalOnBeforeCompile = material.onBeforeCompile;
          const originalCacheKey = material.customProgramCacheKey;
          applyKeeperPOMToMaterial(material);

          pomEntries.push({
            mesh: obj,
            materialIndex,
            material,
            original,
            originalOnBeforeCompile,
            originalCacheKey,
          });
        }
      });
    };

    scan();
    const timer = setTimeout(scan, 250);
    return () => {
      clearTimeout(timer);
      for (const entry of pomEntries) {
        if (entry.material.userData.keeperPOMWrapped) {
          entry.material.onBeforeCompile = entry.originalOnBeforeCompile;
          entry.material.customProgramCacheKey = entry.originalCacheKey;
          delete entry.material.userData.keeperPOMWrapped;
          entry.material.needsUpdate = true;
        }
        releaseKeeperPassMaterial(
          entry.mesh,
          entry.material,
          "keeperPOM",
          entry.original,
          entry.materialIndex,
        );
      }
    };
  }, [scene]);

  return null;
}

// ========================================================
// KEEPER HOUSE REALISM PASS: DETERMINISTIC ENVIRONMENTAL DEBRIS SCATTER
// ========================================================
function createKeeperLCG(seed: number) {
  let s = seed >>> 0;
  return function() {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function KeeperHouseDebrisScatter() {
  const woodMeshRef = useRef<THREE.InstancedMesh>(null);
  const pebbleMeshRef = useRef<THREE.InstancedMesh>(null);
  const organicMeshRef = useRef<THREE.InstancedMesh>(null);
  const mortarMeshRef = useRef<THREE.InstancedMesh>(null);

  const debrisData = useMemo(() => {
    const rng = createKeeperLCG(1888042);
    const randRange = (min: number, max: number) => min + rng() * (max - min);

    interface Item {
      type: 0 | 1 | 2 | 3;
      pos: [number, number, number];
      rot: [number, number, number];
      scale: [number, number, number];
      isDamp: boolean;
    }

    const items: Item[] = [];

    const checkDamp = (x: number, y: number, z: number) => {
      if (y > 2.0) return false;
      const d1 = Math.hypot(x - (-5.45), z - (-5.10));
      const d2 = Math.hypot(x - (-1.0), z - (-7.05));
      const d3 = Math.hypot(x - 0.0, z - 3.4);
      return d1 < 1.4 || d2 < 1.3 || d3 < 1.2;
    };

    // 1. Kitchen Zone (Floor Y = 0.603)
    for (let i = 0; i < 48; i++) {
      let x = 0, z = 0;
      const pick = rng();
      if (pick < 0.35) {
        x = randRange(-5.2, -1.0);
        z = randRange(-7.0, -6.55);
      } else if (pick < 0.65) {
        x = randRange(-5.35, -4.85);
        z = randRange(-6.8, -3.0);
      } else if (pick < 0.85) {
        x = randRange(-2.2, -1.0);
        z = randRange(-3.8, -2.8);
      } else {
        x = randRange(-4.9, -4.4);
        z = randRange(-3.6, -3.0);
      }

      const y = 0.603;
      const isDamp = checkDamp(x, y, z);
      const type = (i % 4) as 0 | 1 | 2 | 3;
      items.push({
        type,
        pos: [x, y, z],
        rot: [randRange(-0.04, 0.04), randRange(0, Math.PI * 2), randRange(-0.04, 0.04)],
        scale: [randRange(0.7, 1.3), randRange(0.7, 1.2), randRange(0.7, 1.3)],
        isDamp,
      });
    }

    // 2. Parlor Zone (Floor Y = 0.603)
    for (let i = 0; i < 22; i++) {
      let x = 0, z = 0;
      const pick = rng();
      if (pick < 0.45) {
        x = randRange(-5.2, -1.2);
        z = randRange(4.95, 5.35);
      } else if (pick < 0.75) {
        x = randRange(-5.35, -4.95);
        z = randRange(0.5, 4.5);
      } else {
        x = randRange(-1.4, -1.0);
        z = randRange(-2.3, -1.2);
      }

      const y = 0.603;
      const type = (i % 4) as 0 | 1 | 2 | 3;
      items.push({
        type,
        pos: [x, y, z],
        rot: [randRange(-0.02, 0.02), randRange(0, Math.PI * 2), randRange(-0.02, 0.02)],
        scale: [randRange(0.6, 1.0), randRange(0.6, 1.0), randRange(0.6, 1.0)],
        isDamp: false,
      });
    }

    // 3. Foyer / Hallway Zone (Floor Y = 0.603)
    for (let i = 0; i < 36; i++) {
      let x = 0, z = 0;
      const pick = rng();
      if (pick < 0.40) {
        x = randRange(3.95, 4.35);
        z = randRange(-6.8, 3.0);
      } else if (pick < 0.70) {
        x = randRange(-0.55, 0.55);
        z = randRange(2.8, 3.25);
      } else {
        x = randRange(-0.65, -0.35);
        z = randRange(0.5, 2.2);
      }

      const y = 0.603;
      const isDamp = checkDamp(x, y, z);
      const type = (i % 4) as 0 | 1 | 2 | 3;
      items.push({
        type,
        pos: [x, y, z],
        rot: [randRange(-0.03, 0.03), randRange(0, Math.PI * 2), randRange(-0.03, 0.03)],
        scale: [randRange(0.7, 1.2), randRange(0.7, 1.1), randRange(0.7, 1.2)],
        isDamp,
      });
    }

    // 4. Stairs: Treads clear, only stringer nook
    for (let i = 0; i < 4; i++) {
      items.push({
        type: 0,
        pos: [-0.08 + randRange(-0.05, 0.05), 0.603, 0.72 + randRange(-0.05, 0.05)],
        rot: [0, randRange(0, Math.PI), 0],
        scale: [0.6, 0.6, 0.6],
        isDamp: false,
      });
    }

    // 5. Upper Floor Rooms & Gallery (Floor Y = 3.803)
    for (let i = 0; i < 52; i++) {
      let x = 0, z = 0;
      const pick = rng();
      if (pick < 0.35) {
        x = randRange(-5.2, -3.2);
        z = randRange(-2.4, 2.5);
      } else if (pick < 0.70) {
        x = randRange(-5.2, -1.2);
        z = randRange(-6.8, -3.2);
      } else {
        x = randRange(2.4, 4.2);
        z = randRange(-6.8, -2.8);
      }

      const y = 3.803;
      const type = (i % 4) as 0 | 1 | 2 | 3;
      items.push({
        type,
        pos: [x, y, z],
        rot: [randRange(-0.03, 0.03), randRange(0, Math.PI * 2), randRange(-0.03, 0.03)],
        scale: [randRange(0.7, 1.25), randRange(0.7, 1.1), randRange(0.7, 1.25)],
        isDamp: false,
      });
    }

    // 6. Attic & Belvedere (Floor Y = 6.903)
    for (let i = 0; i < 80; i++) {
      let x = 0, z = 0;
      const pick = rng();
      if (pick < 0.35) {
        x = randRange(-5.15, -4.5);
        z = randRange(-6.7, 2.8);
      } else if (pick < 0.65) {
        x = randRange(-5.2, -4.7);
        z = randRange(-4.2, -3.2);
      } else {
        x = randRange(3.4, 4.15);
        z = randRange(-6.7, 2.8);
      }

      const y = 6.903;
      const type = (i % 4) as 0 | 1 | 2 | 3;
      items.push({
        type,
        pos: [x, y, z],
        rot: [randRange(-0.05, 0.05), randRange(0, Math.PI * 2), randRange(-0.05, 0.05)],
        scale: [randRange(0.8, 1.4), randRange(0.8, 1.2), randRange(0.8, 1.4)],
        isDamp: false,
      });
    }

    return items;
  }, []);

  const woodItems = useMemo(() => debrisData.filter((d) => d.type === 0), [debrisData]);
  const pebbleItems = useMemo(() => debrisData.filter((d) => d.type === 1), [debrisData]);
  const organicItems = useMemo(() => debrisData.filter((d) => d.type === 2), [debrisData]);
  const mortarItems = useMemo(() => debrisData.filter((d) => d.type === 3), [debrisData]);

  useEffect(() => {
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const rotation = new THREE.Euler();
    const scale = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const color = new THREE.Color();

    const setupInstances = (
      mesh: THREE.InstancedMesh | null,
      items: typeof debrisData,
      baseColorHex: string,
      dampColorHex: string
    ) => {
      if (!mesh) return;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        position.set(...item.pos);
        rotation.set(...item.rot);
        quaternion.setFromEuler(rotation);
        scale.set(...item.scale);
        matrix.compose(position, quaternion, scale);
        mesh.setMatrixAt(i, matrix);

        color.set(item.isDamp ? dampColorHex : baseColorHex);
        mesh.setColorAt(i, color);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };

    setupInstances(woodMeshRef.current, woodItems, "#463626", "#261c14");
    setupInstances(pebbleMeshRef.current, pebbleItems, "#4c4842", "#2d2a26");
    setupInstances(organicMeshRef.current, organicItems, "#2e3422", "#191e12");
    setupInstances(mortarMeshRef.current, mortarItems, "#8a8477", "#524e46");
  }, [woodItems, pebbleItems, organicItems, mortarItems, debrisData]);

  const woodGeom = useMemo(() => new THREE.BoxGeometry(0.08, 0.007, 0.022), []);
  const pebbleGeom = useMemo(() => new THREE.IcosahedronGeometry(0.016, 0), []);
  const organicGeom = useMemo(() => new THREE.BoxGeometry(0.05, 0.003, 0.016), []);
  const mortarGeom = useMemo(() => new THREE.BoxGeometry(0.022, 0.012, 0.018), []);

  const woodMat = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0.02 }), []);
  const pebbleMat = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0.04 }), []);
  const organicMat = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.80, metalness: 0.0 }), []);
  const mortarMat = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.96, metalness: 0.0 }), []);

  return (
    <group name="keeper-house-environmental-debris" userData={{ noCollision: true, stElmoDebris: true }}>
      {/* Contact AO Darkening Planes beneath furniture feet & leak debris so nothing floats */}
      {/* Sofa Feet Contact AO */}
      <mesh position={[-4.50, 0.603, 4.70]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.16, 16]} />
        <meshBasicMaterial color="#040404" transparent opacity={0.65} depthWrite={false} />
      </mesh>
      <mesh position={[-2.58, 0.603, 4.35]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.16, 16]} />
        <meshBasicMaterial color="#040404" transparent opacity={0.65} depthWrite={false} />
      </mesh>
      <mesh position={[-4.40, 0.603, 3.90]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.14, 16]} />
        <meshBasicMaterial color="#040404" transparent opacity={0.60} depthWrite={false} />
      </mesh>
      <mesh position={[-2.65, 0.603, 3.65]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.14, 16]} />
        <meshBasicMaterial color="#040404" transparent opacity={0.60} depthWrite={false} />
      </mesh>
      <instancedMesh ref={woodMeshRef} args={[woodGeom, woodMat, woodItems.length]} receiveShadow />
      <instancedMesh ref={pebbleMeshRef} args={[pebbleGeom, pebbleMat, pebbleItems.length]} receiveShadow />
      <instancedMesh ref={organicMeshRef} args={[organicGeom, organicMat, organicItems.length]} receiveShadow />
      <instancedMesh ref={mortarMeshRef} args={[mortarGeom, mortarMat, mortarItems.length]} receiveShadow />
    </group>
  );
}

// ========================================================
// KEEPER HOUSE REALISM PASS: SCREEN-SPACE POST-PROCESSING
// ========================================================
export function KeeperHousePostProcessing({
  vignetteIntensity = 0.28,
  chromaticAberration = 0.0016,
  grainIntensity = 0.022,
}: {
  vignetteIntensity?: number;
  chromaticAberration?: number;
  grainIntensity?: number;
}) {
  const { size } = useThree();
  const materialRef = useRef<THREE.ShaderMaterial | null>(null);

  const material = useMemo(() => {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uVignetteIntensity: { value: vignetteIntensity },
        uChromaticAberration: { value: chromaticAberration },
        uGrainIntensity: { value: grainIntensity },
        uTime: { value: 0.0 },
        uAspect: { value: size.width / Math.max(1, size.height) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uVignetteIntensity;
        uniform float uChromaticAberration;
        uniform float uGrainIntensity;
        uniform float uTime;
        uniform float uAspect;
        varying vec2 vUv;

        float keeperPostHash(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * 0.1031);
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.x + p3.y) * p3.z);
        }

        void main() {
          vec2 uv = vUv;
          vec2 centered = (uv - 0.5) * vec2(1.0, 1.0 / max(0.1, uAspect));
          float dist = length(centered) * 1.4142;

          // 1. Photographic Vignette (corner darkening)
          float vig = smoothstep(0.48, 1.25, dist) * uVignetteIntensity;

          // 2. Optical Edge Dispersion / Chromatic fringe
          float edgeDispersion = smoothstep(0.65, 1.35, dist);
          float angle = atan(centered.y, centered.x);
          vec3 fringe = mix(
            vec3(0.015, 0.035, 0.08), // cool blue/cyan tint at edge
            vec3(0.08, 0.025, 0.01),  // warm red/amber tint opposite
            sin(angle * 2.0) * 0.5 + 0.5
          ) * edgeDispersion * (uChromaticAberration * 40.0);

          // 3. Fine Animated Film Grain
          vec2 grainCoord = gl_FragCoord.xy * 0.5 + vec2(fract(uTime * 43.123), fract(uTime * 89.456));
          float grain = keeperPostHash(grainCoord);
          float grainDither = (grain - 0.5) * uGrainIntensity;

          // Base overlay: vignette darkens to black, fringe tints edges, grain breaks up banding
          vec3 overlayColor = clamp(fringe + vec3(grainDither), 0.0, 1.0);
          float overlayAlpha = clamp(vig + abs(grainDither) * 0.85 + edgeDispersion * 0.05, 0.0, 0.95);

          gl_FragColor = vec4(overlayColor, overlayAlpha);
        }
      `,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    return mat;
  }, [vignetteIntensity, chromaticAberration, grainIntensity, size.width, size.height]);

  useEffect(() => {
    materialRef.current = material;
    const activeMaterial = materialRef.current;
    activeMaterial.uniforms.uVignetteIntensity.value = vignetteIntensity;
    activeMaterial.uniforms.uChromaticAberration.value = chromaticAberration;
    activeMaterial.uniforms.uGrainIntensity.value = grainIntensity;
    activeMaterial.uniforms.uAspect.value = size.width / Math.max(1, size.height);
  }, [vignetteIntensity, chromaticAberration, grainIntensity, size.width, size.height, material]);

  useFrame((_, delta) => {
    if (materialRef.current) {
      materialRef.current.uniforms.uTime.value += delta;
    }
  });

  return (
    <mesh
      renderOrder={99999}
      frustumCulled={false}
      material={material}
    >
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}

function KeeperHouseInterior() {
  const Y_GND = 0.60;
  const Y_GND_TOP = 3.65;
  const Y_UPP = 3.80;
  const Y_CEIL = 6.90;

  const [mainFloorAlbedo, mainFloorNormal, mainFloorRoughness, mainFloorAO] = useTexture(
    [MAIN_FLOOR_ALBEDO, MAIN_FLOOR_NORMAL, MAIN_FLOOR_ROUGHNESS, MAIN_FLOOR_AO],
    ([albedo, normal, roughnessMap, ao]) => {
      albedo.colorSpace = THREE.SRGBColorSpace;
      ao.channel = 0;
      for (const texture of [albedo, normal, roughnessMap, ao]) {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.anisotropy = 8;
      }
    },
  );

  const [kitchenFloorAlbedo, kitchenFloorNormal, kitchenFloorArm] = useTexture(
    [KITCHEN_FLOOR_ALBEDO, KITCHEN_FLOOR_NORMAL, KITCHEN_FLOOR_ARM],
    ([albedo, normal, arm]) => {
      albedo.colorSpace = THREE.SRGBColorSpace;
      arm.channel = 0;
      for (const texture of [albedo, normal, arm]) {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.anisotropy = 8;
      }
    },
  );

  const [atticFloorAlbedo, atticFloorNormal, atticFloorRoughness, atticFloorAO] = useTexture(
    [ATTIC_FLOOR_ALBEDO, ATTIC_FLOOR_NORMAL, ATTIC_FLOOR_ROUGHNESS, ATTIC_FLOOR_AO],
    ([albedo, normal, roughnessMap, ao]) => {
      albedo.colorSpace = THREE.SRGBColorSpace;
      ao.channel = 0;
      for (const texture of [albedo, normal, roughnessMap, ao]) {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.anisotropy = 8;
      }
    },
  );

  const mainFloorTextures = useMemo(() => ({
    albedo: mainFloorAlbedo,
    normal: mainFloorNormal,
    roughness: mainFloorRoughness,
    ao: mainFloorAO,
  }), [mainFloorAlbedo, mainFloorNormal, mainFloorRoughness, mainFloorAO]);

  const kitchenFloorTextures = useMemo(() => ({
    albedo: kitchenFloorAlbedo,
    normal: kitchenFloorNormal,
    roughness: kitchenFloorArm,
    ao: kitchenFloorArm,
  }), [kitchenFloorAlbedo, kitchenFloorNormal, kitchenFloorArm]);

  const atticFloorTextures = useMemo(() => ({
    albedo: atticFloorAlbedo,
    normal: atticFloorNormal,
    roughness: atticFloorRoughness,
    ao: atticFloorAO,
  }), [atticFloorAlbedo, atticFloorNormal, atticFloorRoughness, atticFloorAO]);

  const [ceilingAlbedo, ceilingNormal, ceilingRoughness, ceilingAO] = useTexture(
    [CEILING_ALBEDO, CEILING_NORMAL, CEILING_ROUGHNESS, CEILING_AO],
    ([albedo, normal, roughnessMap, ao]) => {
      albedo.colorSpace = THREE.SRGBColorSpace;
      ao.channel = 0;
      for (const texture of [albedo, normal, roughnessMap, ao]) {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.anisotropy = 8;
      }
    },
  );

  const ceilingTextures = useMemo(() => ({
    albedo: ceilingAlbedo,
    normal: ceilingNormal,
    roughness: ceilingRoughness,
    ao: ceilingAO,
  }), [ceilingAlbedo, ceilingNormal, ceilingRoughness, ceilingAO]);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent("st-elmo:scene-updated"));
  }, []);

  return (
    <group name="st-elmo-keeper-house-interior">
      {/* Established HDRI environment matching St. Elmo exterior sky and settings */}
      <Environment
        files={ST_ELMO_HDRI_CONFIG.file}
        background
        environmentIntensity={ST_ELMO_HDRI_CONFIG.environmentIntensity}
        backgroundIntensity={ST_ELMO_HDRI_CONFIG.backgroundIntensity}
      />

      <ParlorRug />
      <ParlorSofa />
      <ParlorTableAndChair />

      {/* Living Room: 1 warm practical lamp with castShadow={true} */}
      <group position={[-4.00, 1.48, -0.49]}>
        <pointLight
          color="#ffaa44"
          intensity={2.8}
          distance={8.5}
          decay={2}
          castShadow={true}
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-bias={-0.0001}
        />
        {/* Vintage brass kerosene table lamp body */}
        <mesh position={[0, -0.15, 0]} castShadow={false} receiveShadow>
          <cylinderGeometry args={[0.07, 0.09, 0.18, 12]} />
          <meshStandardMaterial color="#8a6c38" roughness={0.35} metalness={0.75} />
        </mesh>
        {/* Frosted lamp glass chimney */}
        <mesh position={[0, 0.02, 0]} castShadow={false} receiveShadow>
          <cylinderGeometry args={[0.04, 0.06, 0.22, 12]} />
          <meshPhysicalMaterial color="#fffae8" roughness={0.2} transmission={0.85} transparent opacity={0.7} />
        </mesh>
      </group>

      {/* Material-aware coastal damp, grime, mineral bloom, mildew, and corrosion.
          Both passes are scoped to this interior and deliberately avoid standing-water pools. */}
      <CoastalMoistureSurfacePass />
      <CoastalWeatheringSurfacePass />
      <CoastalAtmosphereParticles />
      <KeeperHouseDebrisScatter />

      {/* Environmental Acoustics, Waterlogged Foley & Visual Ceiling Drip Leaks */}
      <KeeperAcoustics leaks={KEEPER_CEILING_LEAKS} floorElevation={0.60} />

      <InvestigatorFlashlight />

      {/* ========================================================
          A. FLOOR SURFACES & SLABS
          ======================================================== */}
      {/* Ground Floor (Y = 0.60m) - Extended past doors to prevent any void falls */}
      {/* West Wing (Parlor): X in [-5.50, -0.75], Z in [-2.60, 5.60] */}
      <ArchitecturalBox
        position={[-3.125, 0.55, 1.50]}
        size={[4.75, 0.10, 8.20]}
        color={PALETTE.floorOak}
        floorTextures={mainFloorTextures}
        roughness={0.45}
        isFloor={true}
      />
      {/* West Wing (Kitchen): X in [-5.50, -0.75], Z in [-7.20, -2.60] */}
      <ArchitecturalBox
        position={[-3.125, 0.55, -4.90]}
        size={[4.75, 0.10, 4.60]}
        color={PALETTE.floorKitchen}
        floorTextures={kitchenFloorTextures}
        roughness={0.88}
        isFloor={true}
        userDataExtra={{ useKeeperPOM: true, isKitchenStoneFloor: true }}
      />
      {/* East Wing (Hallway East, Dining, Scullery): X in [0.70, 4.60], Z in [-7.30, 3.40] */}
      <ArchitecturalBox
        position={[2.65, 0.55, -1.95]}
        size={[3.90, 0.10, 10.70]}
        color={PALETTE.floorOak}
        floorTextures={mainFloorTextures}
        roughness={0.5}
        isFloor={true}
      />
      {/* Center Foyer Floor in front of stairs: X in [-0.75, 0.70], Z in [0.80, 3.40] */}
      <ArchitecturalBox
        position={[-0.025, 0.55, 2.10]}
        size={[1.45, 0.10, 2.60]}
        color={PALETTE.floorOak}
        floorTextures={mainFloorTextures}
        roughness={0.5}
        isFloor={true}
      />
      {/* Center Scullery / Pantry Floor behind stairs: X in [-0.75, 0.70], Z in [-7.30, -4.06] */}
      <ArchitecturalBox
        position={[-0.025, 0.55, -5.68]}
        size={[1.45, 0.10, 3.24]}
        color={PALETTE.floorOak}
        floorTextures={mainFloorTextures}
        roughness={0.5}
        isFloor={true}
      />
      {/* Visual Subfloor under stairs: X in [-0.75, 0.70], Z in [-4.06, 0.80] (non-floor so stair treads take collision) */}
      <ArchitecturalBox
        position={[-0.025, 0.55, -1.63]}
        size={[1.45, 0.10, 4.86]}
        color={PALETTE.floorOak}
        floorTextures={mainFloorTextures}
        roughness={0.5}
        isFloor={false}
        isCollider={false}
      />

      {/* Second Floor Slabs (Thickness = 0.12m, Y: 3.68 to 3.80m, top Y = 3.80m) */}
      {/* West Slab (Master Bedroom & NW Bedroom): X in [-5.50, -0.75], Z in [-7.10, 5.60] */}
      <ArchitecturalBox
        position={[-3.125, 3.74, -0.75]}
        size={[4.75, 0.12, 12.70]}
        color={PALETTE.floorPine}
        floorTextures={mainFloorTextures}
        roughness={0.55}
        isFloor={true}
      />
      {/* Upper Bow Window Alcove Extension: X in [-4.80, -2.20], Z in [5.60, 6.30] */}
      <ArchitecturalBox
        position={[-3.50, 3.74, 5.95]}
        size={[2.60, 0.12, 0.70]}
        color={PALETTE.floorPine}
        floorTextures={mainFloorTextures}
        roughness={0.55}
        isFloor={true}
      />
      {/* East Slab (Upper Gallery East & NE Bedroom): X in [0.70, 4.60], Z in [-7.10, 3.15] */}
      <ArchitecturalBox
        position={[2.65, 3.74, -1.975]}
        size={[3.90, 0.12, 10.25]}
        color={PALETTE.floorPine}
        floorTextures={mainFloorTextures}
        roughness={0.55}
        isFloor={true}
      />
      {/* Upper South Gallery Slab (overlooking stairs): X in [-0.75, 0.70], Z in [0.00, 3.15] */}
      <ArchitecturalBox
        position={[-0.025, 3.74, 1.575]}
        size={[1.45, 0.12, 3.15]}
        color={PALETTE.floorPine}
        floorTextures={mainFloorTextures}
        roughness={0.55}
        isFloor={true}
      />
      {/* Upper North Landing Slab (behind stairwell): X in [-0.75, 0.70], Z in [-7.10, -4.06] */}
      <ArchitecturalBox
        position={[-0.025, 3.74, -5.58]}
        size={[1.45, 0.12, 3.04]}
        color={PALETTE.floorPine}
        floorTextures={mainFloorTextures}
        roughness={0.55}
        isFloor={true}
      />

      {/* Supplied old bed from Old_bed_CGT, placed in the former workdesk room. */}
      <OldBedSecondFloor />

      {/* Supplied desk, placed directly in front of the Master Bedroom bow window. */}

      {/* Supplied dresser, placed against the north wall of the small NW bedroom. */}
      <SmallBedroomDresser />

      {/* Supplied old dressing table from ODT_CGT, kept in the large Master Bedroom. */}
      <OldDressingTableSecondFloor />
      <FoyerSideTable />

      {/* Supplied old kitchen counter/cabinet, using the downloaded GLB directly. */}
      <OldKitchenCabinetsKitchen />

      {/* Supplied sink, seated on the left side of the downloaded counter. */}
      <KitchenCabinetSink />

      {/* Supplied FangHua cabinet, using its original geometry and supplied PBR maps. */}
      <FangHuaCabinetKitchen />

      {/* Supplied old refrigerator, using its original geometry and authored texture maps. */}
      <OldRefrigeratorKitchen />

      {/* Supplied small old rusted oven, using the downloaded GLB geometry directly. */}
      <SmallOldRustedOvenKitchen />

      {/* ========================================================
          B. CEILING SLABS (SEPARATED TO ELIMINATE ALL Z-FIGHTING)
          ======================================================== */}
      {/* Ground Floor Ceilings / 2nd Floor Underside (Y: 3.64 to 3.68m) */}
      <ArchitecturalBox
        position={[-3.125, 3.66, -0.75]}
        size={[4.75, 0.04, 12.70]}
        color={PALETTE.ceiling}
        roughness={0.9}
        isCollider={false}
        ceilingTextures={ceilingTextures}
      />
      <ArchitecturalBox
        position={[2.65, 3.66, -1.975]}
        size={[3.90, 0.04, 10.25]}
        color={PALETTE.ceiling}
        roughness={0.9}
        isCollider={false}
        ceilingTextures={ceilingTextures}
      />
      <ArchitecturalBox
        position={[-0.025, 3.66, 1.575]}
        size={[1.45, 0.04, 3.15]}
        color={PALETTE.ceiling}
        roughness={0.9}
        isCollider={false}
        ceilingTextures={ceilingTextures}
      />
      <ArchitecturalBox
        position={[-0.025, 3.66, -5.58]}
        size={[1.45, 0.04, 3.04]}
        color={PALETTE.ceiling}
        roughness={0.9}
        isCollider={false}
        ceilingTextures={ceilingTextures}
      />

      {/* Second Floor Upper Ceilings (Elevation Y: 6.90 to 6.94m) with Attic Hatch Opening at X in [0.75, 1.75], Z in [-5.25, -4.15] */}
      {/* West Wing ceiling (Master Bedroom & NW Bedroom) */}
      <ArchitecturalBox position={[-3.125, 6.92, -0.75]} size={[4.75, 0.04, 12.70]} color={PALETTE.ceiling} roughness={0.9} isCollider={false} ceilingTextures={ceilingTextures} />
      {/* Bow Alcove ceiling */}
      <ArchitecturalBox position={[-3.50, 6.92, 5.95]} size={[2.60, 0.04, 0.70]} color={PALETTE.ceiling} roughness={0.9} isCollider={false} ceilingTextures={ceilingTextures} />
      {/* East Wing ceiling (East of attic hatch: X in [1.75, 4.60]) */}
      <ArchitecturalBox position={[3.175, 6.92, -1.975]} size={[2.85, 0.04, 10.25]} color={PALETTE.ceiling} roughness={0.9} isCollider={false} ceilingTextures={ceilingTextures} />
      {/* Central Hall & Gallery ceiling (South of attic hatch: Z in [-4.15, 3.15], X in [-0.75, 1.75]) */}
      <ArchitecturalBox position={[0.50, 6.92, -0.50]} size={[2.50, 0.04, 7.30]} color={PALETTE.ceiling} roughness={0.9} isCollider={false} ceilingTextures={ceilingTextures} />
      {/* Room behind stairs ceiling (North of attic hatch: Z in [-7.10, -5.25], X in [0.75, 1.75]) */}
      <ArchitecturalBox position={[1.25, 6.92, -6.175]} size={[1.00, 0.04, 1.85]} color={PALETTE.ceiling} roughness={0.9} isCollider={false} ceilingTextures={ceilingTextures} />
      {/* Room behind stairs ceiling (West of attic hatch: Z in [-7.10, -4.15], X in [-0.75, 0.75]) */}
      <ArchitecturalBox position={[0.00, 6.92, -5.625]} size={[1.50, 0.04, 2.95]} color={PALETTE.ceiling} roughness={0.9} isCollider={false} ceilingTextures={ceilingTextures} />

      {/* ========================================================
          C. GRAND STAIRCASE, BALUSTRADE & UNDER-STAIRS
          ======================================================== */}
      <GrandStaircase />
      <VictorianBalustrade />
      <UnderStairEnclosure />
      <VictorianFireplaceSurround />
      <OldKitchenFireplaceStove />

      {/* Architectural Pilaster at the Stair/Dining Wall Junction (X = 0.70m, Z = -2.60m) */}
      <ArchitecturalBox
        position={[0.70, 2.125, -2.60]}
        size={[0.14, 3.05, 0.14]}
        color={PALETTE.woodTrimDark}
        roughness={0.6}
        isCollider={false}
      />

      {/* ========================================================
          D. GROUND FLOOR EXTERIOR WALLS & OPENINGS (Y: 0.60 to 3.65m)
          ======================================================== */}
      {/* 1. South Facade - West Wing (Parlor Bay Window: Z = 5.60m, X in [-5.50, -1.10]) */}
      <WallWithOpenings
        axis="x"
        fixedCoord={5.60}
        start={-5.50}
        end={-1.10}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        thickness={0.20}
        color={PALETTE.wallParlor}
        openings={[
          {
            start: -4.70,
            end: -2.38,
            sillHeight: 0.80,
            openingHeight: 1.75,
          },
        ]}
      />
      <ParlorArchedWindowAssembly
        wallCoord={5.60}
        start={-4.70}
        end={-2.38}
        yBase={Y_GND}
        sillHeight={0.80}
        height={1.75}
        wallThickness={0.20}
        interiorNormal={-1}
      />

      {/* 2. Facade Return between Wings (X = -1.20m, Z in [3.05, 5.60]) - Meets flush with Front Wall & Parlor Wall */}
      <WallWithOpenings
        axis="z"
        fixedCoord={-1.20}
        start={3.05}
        end={5.60}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        thickness={0.20}
        color={PALETTE.wallHall}
      />

      {/* 3. South Facade - East Wing (Entrance & Porch Window: Z = 3.15m, X in [-1.10, 3.15]) */}
      {/* Meets flush at inside corner X = -1.10, Z = 3.05 */}
      <WallWithOpenings
        axis="x"
        fixedCoord={3.15}
        start={-1.10}
        end={3.15}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        thickness={0.20}
        color={PALETTE.wallHall}
        openings={[
          {
            start: -0.55,
            end: 0.15,
            sillHeight: 0.90,
            openingHeight: 1.60,
          },
          {
            start: 0.38,
            end: 1.58,
            sillHeight: 0.0,
            openingHeight: 2.70,
          },
        ]}
      />
      <WindowAssembly
        axis="x"
        wallCoord={3.15}
        start={-0.55}
        end={0.15}
        yBase={Y_GND}
        sillHeight={0.90}
        height={1.60}
        wallThickness={0.20}
        panesX={2}
        panesY={3}
        interiorNormal={-1}
      />
      <DoorAssembly
        axis="x"
        wallCoord={3.15}
        start={0.38}
        end={1.58}
        yBase={Y_GND}
        height={2.70}
        wallThickness={0.20}
        style="exterior-front"
        interactableId="keeper-house-exit-door"
      />

      {/* 4. Front East Facade (Dining Room Windows: X = 3.15m, Z in [-2.60, 3.15]) */}
      <WallWithOpenings
        axis="z"
        fixedCoord={3.15}
        start={-2.60}
        end={3.15}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        thickness={0.20}
        color={PALETTE.wallDining}
        openings={[
          {
            start: -2.06,
            end: -1.02,
            sillHeight: 1.00,
            openingHeight: 1.60,
          },
          {
            start: 0.40,
            end: 1.44,
            sillHeight: 1.00,
            openingHeight: 1.60,
          },
        ]}
      />
      <WindowAssembly
        axis="z"
        wallCoord={3.15}
        start={-2.06}
        end={-1.02}
        yBase={Y_GND}
        sillHeight={1.00}
        height={1.60}
        wallThickness={0.20}
        panesX={2}
        panesY={3}
        interiorNormal={-1}
      />
      <WindowAssembly
        axis="z"
        wallCoord={3.15}
        start={0.40}
        end={1.44}
        yBase={Y_GND}
        sillHeight={1.00}
        height={1.60}
        wallThickness={0.20}
        panesX={2}
        panesY={3}
        interiorNormal={-1}
      />

      {/* 5. East Facade Offset Return (Z = -2.60m, X in [3.15, 4.60]) */}
      <WallWithOpenings
        axis="x"
        fixedCoord={-2.60}
        start={3.15}
        end={4.60}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        thickness={0.20}
        color={PALETTE.wallDining}
      />

      {/* 6. Rear East Facade (Scullery East Wall: X = 4.60m, Z in [-7.10, -2.60]) */}
      <WallWithOpenings
        axis="z"
        fixedCoord={4.60}
        start={-7.10}
        end={-2.60}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        thickness={0.20}
        color={PALETTE.wallKitchen}
      />

      {/* 7. North Facade - Rear Wing (Rear Exit Door & Scullery Centered Window: Z = -7.10m, X in [-5.50, 4.60]) */}
      {/* Scullery window centered in room (X in [0.70, 4.60], center = 2.65m) - NO LONGER IN CORNER */}
      <WallWithOpenings
        axis="x"
        fixedCoord={-7.10}
        start={-5.50}
        end={4.60}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        thickness={0.20}
        color={PALETTE.wallKitchen}
        openings={[
          {
            start: -4.95,
            end: -3.83,
            sillHeight: 0.0,
            openingHeight: 2.46,
          },
          {
            start: 2.10,
            end: 3.20,
            sillHeight: 1.10,
            openingHeight: 1.50,
          },
        ]}
      />
      <DoorAssembly
        axis="x"
        wallCoord={-7.10}
        start={-4.95}
        end={-3.83}
        yBase={Y_GND}
        height={2.46}
        wallThickness={0.20}
        style="exterior-rear"
        interactableId="keeper-house-rear-exit-door"
      />
      <WindowAssembly
        axis="x"
        wallCoord={-7.10}
        start={2.10}
        end={3.20}
        yBase={Y_GND}
        sillHeight={1.10}
        height={1.50}
        wallThickness={0.20}
        panesX={2}
        panesY={2}
        interiorNormal={1}
      />

      {/* 8. West Exterior Facade (X = -5.50m, Z in [-7.10, 5.60]) */}
      <WallWithOpenings
        axis="z"
        fixedCoord={-5.50}
        start={-7.10}
        end={5.60}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        thickness={0.20}
        color={PALETTE.wallParlor}
      />

      {/* ========================================================
          E. GROUND FLOOR INTERIOR PARTITIONS (Y: 0.60 to 3.65m)
          ======================================================== */}
      {/* 1. Central Spine Wall (Hall / Parlor & Staircase: X = -0.82m, Z in [-2.60, 3.15]) */}
      {/* Placed at X = -0.82m so interior face is at X = -0.75m, giving 5cm clearance for stair balustrade! */}
      <WallWithOpenings
        axis="z"
        fixedCoord={-0.82}
        start={-2.60}
        end={3.15}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        thickness={0.14}
        color={PALETTE.wallHall}
        openings={[
          {
            start: 0.825,
            end: 2.675,
            sillHeight: 0.0,
            openingHeight: 2.88,
          },
        ]}
      />
      <DoorAssembly
        axis="z"
        wallCoord={-0.82}
        start={0.825}
        end={2.675}
        yBase={Y_GND}
        height={2.88}
        wallThickness={0.14}
        style="cased-opening"
      />
      <DoubleDoorFrame
        axis="z"
        wallCoord={-0.82}
        start={0.725}
        end={2.775}
        yBase={Y_GND}
        height={3.00}
      />

      {/* 2. Kitchen / Stairwell Solid Partition Wall (X = -0.82m, Z in [-7.10, -2.60]) */}
      {/* FULL-HEIGHT SOLID WALL from floor (Y = 0.60) to ceiling (Y = 3.65), sealing the kitchen and stairs completely */}
      <WallWithOpenings
        axis="z"
        fixedCoord={-0.82}
        start={-7.10}
        end={-2.60}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        thickness={0.14}
        color={PALETTE.wallKitchen}
      />

      {/* 3. Parlor / Kitchen Partition Wall (Z = -2.60m, X in [-5.50, -0.75]) */}
      <WallWithOpenings
        axis="x"
        fixedCoord={-2.60}
        start={-5.50}
        end={-0.75}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        thickness={0.14}
        color={PALETTE.wallParlor}
        openings={[
          {
            start: -3.80,
            end: -2.60,
            sillHeight: 0.0,
            openingHeight: 2.46,
          },
        ]}
      />
      <KitchenDoorModel
        start={-3.80}
        yBase={Y_GND}
        wallCoord={-2.60}
        width={1.20}
        height={2.46}
      />

      {/* 4. Hall / Scullery Partition Wall (Z = -2.60m, X in [0.70, 3.15]) */}
      <WallWithOpenings
        axis="x"
        fixedCoord={-2.60}
        start={0.70}
        end={3.15}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        thickness={0.14}
        color={PALETTE.wallDining}
        openings={[
          {
            start: 1.10,
            end: 2.30,
            sillHeight: 0.0,
            openingHeight: 2.46,
          },
        ]}
      />
      <DoorAssembly
        axis="x"
        wallCoord={-2.60}
        start={1.10}
        end={2.30}
        yBase={Y_GND}
        height={2.46}
        wallThickness={0.14}
        style="paneled"
        openAngleRad={-0.45}
      />

      {/* 5. Kitchen / Scullery Partition Wall (X = 0.70m, Z in [-7.10, -2.60]) */}
      <WallWithOpenings
        axis="z"
        fixedCoord={0.70}
        start={-7.10}
        end={-2.60}
        yBottom={Y_GND}
        yTop={Y_GND_TOP}
        thickness={0.14}
        color={PALETTE.wallKitchen}
        openings={[
          {
            start: -5.40,
            end: -4.20,
            sillHeight: 0.0,
            openingHeight: 2.46,
          },
        ]}
      />
      <DoorAssembly
        axis="z"
        wallCoord={0.70}
        start={-5.40}
        end={-4.20}
        yBase={Y_GND}
        height={2.46}
        wallThickness={0.14}
        style="paneled"
        openAngleRad={0.4}
      />

      {/* Parlor Wallpaper Visual Finish (Applied to interior faces of all 4 parlor walls) */}
      <ParlorWallpaperFinish />

      {/* Supplied aged wall photograph applied only to the kitchen interior walls. */}
      <KitchenAgedWallFinish />

      {/* ========================================================
          F. GROUND FLOOR BASEBOARDS & CROWN MOLDINGS (ALL ROOMS)
          ======================================================== */}
      {/* 1. Great Parlor: no automatic baseboard/crown trim. */}

      {/* 2. Entrance Hall & Dining Room: no automatic baseboard/crown trim. */}

      {/* 3. Kitchen & Scullery Baseboards & Crown Molding */}

      {/* ========================================================
          G. SECOND FLOOR EXTERIOR WALLS & OPENINGS (Y: 3.80 to 6.90m)
          ======================================================== */}
      {/* 1. South Facade - Master Bedroom Projecting Bow Window (Z = 6.30m, X in [-4.80, -2.20]) */}
      <WallWithOpenings
        axis="x"
        fixedCoord={6.30}
        start={-4.80}
        end={-2.20}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.20}
        color={PALETTE.wallMasterBed}
        openings={[
          {
            start: -4.40,
            end: -2.60,
            sillHeight: 1.10,
            openingHeight: 1.70,
          },
        ]}
      />
      <WindowAssembly
        axis="x"
        wallCoord={6.30}
        start={-4.40}
        end={-2.60}
        yBase={Y_UPP}
        sillHeight={1.10}
        height={1.70}
        wallThickness={0.20}
        panesX={3}
        panesY={3}
        interiorNormal={-1}
      />
      {/* Bow Window Return Side Walls */}
      <WallWithOpenings
        axis="z"
        fixedCoord={-4.80}
        start={5.60}
        end={6.30}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.20}
        color={PALETTE.wallMasterBed}
      />
      <WallWithOpenings
        axis="z"
        fixedCoord={-2.20}
        start={5.60}
        end={6.30}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.20}
        color={PALETTE.wallMasterBed}
      />
      <WallWithOpenings
        axis="x"
        fixedCoord={5.60}
        start={-5.50}
        end={-4.80}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.20}
        color={PALETTE.wallMasterBed}
      />
      <WallWithOpenings
        axis="x"
        fixedCoord={5.60}
        start={-2.20}
        end={-1.10}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.20}
        color={PALETTE.wallMasterBed}
      />

      {/* 2. Facade Return between Wings (X = -1.20m, Z in [3.05, 5.60]) */}
      <WallWithOpenings
        axis="z"
        fixedCoord={-1.20}
        start={3.05}
        end={5.60}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.20}
        color={PALETTE.wallUpperGallery}
      />

      {/* 3. South Facade - Upper Gallery Grand Windows (Z = 3.15m, X in [-1.10, 3.15]) */}
      <WallWithOpenings
        axis="x"
        fixedCoord={3.15}
        start={-1.10}
        end={3.15}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.20}
        color={PALETTE.wallUpperGallery}
        openings={[
          {
            start: -0.55,
            end: 0.61,
            sillHeight: 1.20,
            openingHeight: 1.70,
          },
          {
            start: 1.31,
            end: 2.47,
            sillHeight: 1.20,
            openingHeight: 1.70,
          },
        ]}
      />
      <WindowAssembly
        axis="x"
        wallCoord={3.15}
        start={-0.55}
        end={0.61}
        yBase={Y_UPP}
        sillHeight={1.20}
        height={1.70}
        wallThickness={0.20}
        panesX={2}
        panesY={3}
        interiorNormal={-1}
      />
      <WindowAssembly
        axis="x"
        wallCoord={3.15}
        start={1.31}
        end={2.47}
        yBase={Y_UPP}
        sillHeight={1.20}
        height={1.70}
        wallThickness={0.20}
        panesX={2}
        panesY={3}
        interiorNormal={-1}
      />

      {/* 4. East Facade Upper Floor (X = 3.15m, Z in [-2.60, 3.15]) */}
      <WallWithOpenings
        axis="z"
        fixedCoord={3.15}
        start={-2.60}
        end={3.15}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.20}
        color={PALETTE.wallUpperGallery}
      />

      {/* 5. East Facade Return (Z = -2.60m, X in [3.15, 4.60]) */}
      <WallWithOpenings
        axis="x"
        fixedCoord={-2.60}
        start={3.15}
        end={4.60}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.20}
        color={PALETTE.wallNEBeds}
      />

      {/* 6. Rear East Facade Upper Floor (NE Bedroom Window: X = 4.60m, Z in [-7.10, -2.60]) */}
      <WallWithOpenings
        axis="z"
        fixedCoord={4.60}
        start={-7.10}
        end={-2.60}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.20}
        color={PALETTE.wallNEBeds}
        openings={[
          {
            start: -4.55,
            end: -3.45,
            sillHeight: 1.10,
            openingHeight: 1.60,
          },
        ]}
      />
      <WindowAssembly
        axis="z"
        wallCoord={4.60}
        start={-4.55}
        end={-3.45}
        yBase={Y_UPP}
        sillHeight={1.10}
        height={1.60}
        wallThickness={0.20}
        panesX={2}
        panesY={3}
        interiorNormal={-1}
      />

      {/* 7. North Facade Upper Windows (Z = -7.10m, X in [-5.50, 4.60]) */}
      {/* NE Bedroom Window centered at X = 3.40m (NO LONGER IN CORNER) */}
      <WallWithOpenings
        axis="x"
        fixedCoord={-7.10}
        start={-5.50}
        end={4.60}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.20}
        color={PALETTE.wallNWBeds}
        openings={[
          {
            start: -3.00,
            end: -1.98,
            sillHeight: 1.10,
            openingHeight: 1.60,
          },
          {
            start: 0.38,
            end: 1.40,
            sillHeight: 1.10,
            openingHeight: 1.60,
          },
          {
            start: 2.85,
            end: 3.95,
            sillHeight: 1.10,
            openingHeight: 1.60,
          },
        ]}
      />
      <WindowAssembly
        axis="x"
        wallCoord={-7.10}
        start={-3.00}
        end={-1.98}
        yBase={Y_UPP}
        sillHeight={1.10}
        height={1.60}
        wallThickness={0.20}
        panesX={2}
        panesY={3}
        interiorNormal={1}
      />
      <WindowAssembly
        axis="x"
        wallCoord={-7.10}
        start={0.38}
        end={1.40}
        yBase={Y_UPP}
        sillHeight={1.10}
        height={1.60}
        wallThickness={0.20}
        panesX={2}
        panesY={3}
        interiorNormal={1}
      />
      <WindowAssembly
        axis="x"
        wallCoord={-7.10}
        start={2.85}
        end={3.95}
        yBase={Y_UPP}
        sillHeight={1.10}
        height={1.60}
        wallThickness={0.20}
        panesX={2}
        panesY={3}
        interiorNormal={1}
      />

      {/* 8. West Exterior Facade Upper Floor (X = -5.50m, Z in [-7.10, 5.60]) */}
      <WallWithOpenings
        axis="z"
        fixedCoord={-5.50}
        start={-7.10}
        end={5.60}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.20}
        color={PALETTE.wallMasterBed}
        openings={[
          {
            start: -6.37,
            end: -5.37,
            sillHeight: 1.10,
            openingHeight: 1.60,
          },
        ]}
      />
      <WindowAssembly
        axis="z"
        wallCoord={-5.50}
        start={-6.37}
        end={-5.37}
        yBase={Y_UPP}
        sillHeight={1.10}
        height={1.60}
        wallThickness={0.20}
        panesX={2}
        panesY={3}
        interiorNormal={1}
      />

      {/* ========================================================
          H. SECOND FLOOR INTERIOR PARTITIONS (Y: 3.80 to 6.90m)
          ======================================================== */}
      {/* 1. Spine Wall: Master Bedroom / Upper Gallery (X = -0.82m, Z in [-2.60, 3.15]) */}
      <WallWithOpenings
        axis="z"
        fixedCoord={-0.82}
        start={-2.60}
        end={3.15}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.14}
        color={PALETTE.wallMasterBed}
        openings={[
          {
            start: 0.90,
            end: 2.10,
            sillHeight: 0.0,
            openingHeight: 2.46,
          },
        ]}
      />
      <DoorAssembly
        axis="z"
        wallCoord={-0.82}
        start={0.90}
        end={2.10}
        yBase={Y_UPP}
        height={2.46}
        wallThickness={0.14}
        style="paneled"
        openAngleRad={0.4}
      />

      {/* 2. Master Bedroom / NW Bedroom Partition Wall (Z = -2.60m, X in [-5.50, -0.75]) */}
      <WallWithOpenings
        axis="x"
        fixedCoord={-2.60}
        start={-5.50}
        end={-0.75}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.14}
        color={PALETTE.wallMasterBed}
      />

      {/* 3. Landing / NW Bedroom Partition Wall (X = -0.82m, Z in [-7.10, -2.60]) */}
      <WallWithOpenings
        axis="z"
        fixedCoord={-0.82}
        start={-7.10}
        end={-2.60}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.14}
        color={PALETTE.wallNWBeds}
        openings={[
          {
            start: -6.20,
            end: -4.80,
            sillHeight: 0.0,
            openingHeight: 2.46,
          },
        ]}
      />
      <DoorAssembly
        axis="z"
        wallCoord={-0.82}
        start={-6.20}
        end={-4.80}
        yBase={Y_UPP}
        height={2.46}
        wallThickness={0.14}
        style="paneled"
        openAngleRad={-0.45}
      />

      {/* 4. Landing / NE Bedroom Partition Wall (X = 2.20m, Z in [-7.10, -2.60]) */}
      <WallWithOpenings
        axis="z"
        fixedCoord={2.20}
        start={-7.10}
        end={-2.60}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.14}
        color={PALETTE.wallNEBeds}
        openings={[
          {
            start: -5.70,
            end: -4.30,
            sillHeight: 0.0,
            openingHeight: 2.46,
          },
        ]}
      />
      <DoorAssembly
        axis="z"
        wallCoord={2.20}
        start={-5.70}
        end={-4.30}
        yBase={Y_UPP}
        height={2.46}
        wallThickness={0.14}
        style="paneled"
        openAngleRad={0.45}
      />

      {/* 5. NE Bedroom / East Wing Partition Wall (Z = -2.60m, X in [2.20, 4.60]) */}
      <WallWithOpenings
        axis="x"
        fixedCoord={-2.60}
        start={2.20}
        end={4.60}
        yBottom={Y_UPP}
        yTop={Y_CEIL}
        thickness={0.14}
        color={PALETTE.wallNEBeds}
      />

      {/* ========================================================
          I. SECOND FLOOR BASEBOARDS & CROWN MOLDINGS (ALL ROOMS)
          ======================================================== */}
      {/* Upper Floor Baseboards */}

      {/* Upper Floor Crown Moldings along Ceiling (Y = 6.78 to 6.90m) */}

      {/* ========================================================
          J. THIRD STOREY & CENTRAL BELVEDERE (ATTIC ROOMS & ACCESS)
          ======================================================== */}
      <AtticAndBelvedereStorey floorTextures={atticFloorTextures} />
    </group>
  );
}

export default KeeperHouseInterior;
