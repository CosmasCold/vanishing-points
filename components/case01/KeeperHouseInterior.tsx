"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { RoundedBox, useFBX, useGLTF, useTexture } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { InvestigatorFlashlight } from "./StElmoEnvironment";

const STAIRS_FBX_PATH = "/objects/case01/stairs.fbx";
useFBX.preload(STAIRS_FBX_PATH);

const OLD_FIREPLACE_GLB_PATH = "/objects/case01/keeper_house_appliances/old_fireplace/old_fireplace.glb";
useGLTF.preload(OLD_FIREPLACE_GLB_PATH);

const CHIMNEY_BRICK_GLB_PATH = "/objects/case01/keeper_house_appliances/chimney_brick/brick_wall_001_1k.gltf";
useGLTF.preload(CHIMNEY_BRICK_GLB_PATH);

const FIREPLACE_ROCK_TEXTURES = {
  albedo: "/objects/case01/keeper_house_appliances/fireplace_rock/textures/rock_3_diff_1k.jpg",
  normal: "/objects/case01/keeper_house_appliances/fireplace_rock/textures/rock_3_nor_gl_1k.jpg",
  roughness: "/objects/case01/keeper_house_appliances/fireplace_rock/textures/rock_3_rough_1k.jpg",
};
useTexture.preload(Object.values(FIREPLACE_ROCK_TEXTURES));

const PARLOR_SOFA_GLB_PATH = "/objects/case01/keeper_house_furniture/parlor_sofa/torn_old_sofa.glb";
useGLTF.preload(PARLOR_SOFA_GLB_PATH);

const PARLOR_RUG_FBX_PATH = "/objects/case01/keeper_house_furniture/parlor_rug/rug.FBX";
const PARLOR_RUG_TEXTURE_PATH = "/objects/case01/keeper_house_furniture/parlor_rug/RUS08_GRYBL.jpg";
useFBX.preload(PARLOR_RUG_FBX_PATH);
useTexture.preload(PARLOR_RUG_TEXTURE_PATH);

const PARLOR_TABLE_CHAIR_FBX_PATH = "/objects/case01/keeper_house_furniture/parlor_table_chair/Table_and_Chair.fbx";
useFBX.preload(PARLOR_TABLE_CHAIR_FBX_PATH);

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
useTexture.preload(Object.values(PARLOR_TABLE_CHAIR_TEXTURES));


const OLD_DRESSING_TABLE_FBX_PATH = "/objects/case01/keeper_house_furniture/old_dressing_table/ODT.fbx";
useFBX.preload(OLD_DRESSING_TABLE_FBX_PATH);

const SMALL_BEDROOM_DRESSER_FBX_PATH = "/objects/case01/keeper_house_furniture/small_bedroom_dresser/dresser.fbx";
useFBX.preload(SMALL_BEDROOM_DRESSER_FBX_PATH);

const FOYER_SIDE_TABLE_FBX_PATH = "/objects/case01/keeper_house_furniture/foyer_side_table/old_table.FBX";
useFBX.preload(FOYER_SIDE_TABLE_FBX_PATH);

const FOYER_SIDE_TABLE_TEXTURES = {
  color1001: "/objects/case01/keeper_house_furniture/foyer_side_table/1_1001_BaseColor.png",
  normal1001: "/objects/case01/keeper_house_furniture/foyer_side_table/1_1001_Normal.jpg",
  roughness1001: "/objects/case01/keeper_house_furniture/foyer_side_table/1_1001_Roughness.jpg",
  color1002: "/objects/case01/keeper_house_furniture/foyer_side_table/1_1002_BaseColor.png",
  normal1002: "/objects/case01/keeper_house_furniture/foyer_side_table/1_1002_Normal.jpg",
  roughness1002: "/objects/case01/keeper_house_furniture/foyer_side_table/1_1002_Roughness.jpg",
};
useTexture.preload(Object.values(FOYER_SIDE_TABLE_TEXTURES));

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

useTexture.preload(Object.values(SMALL_BEDROOM_DRESSER_TEXTURES));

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

useTexture.preload(Object.values(OLD_DRESSING_TABLE_TEXTURES));

const OLD_BED_FBX_PATH = "/objects/case01/keeper_house_furniture/old_bed/Old_bed.fbx";
useFBX.preload(OLD_BED_FBX_PATH);

const OLD_BED_TEXTURES = {
  color: "/objects/case01/keeper_house_furniture/old_bed/Old_bed_Dif.png",
  normal: "/objects/case01/keeper_house_furniture/old_bed/Old_bed_Norm.png",
  gloss: "/objects/case01/keeper_house_furniture/old_bed/Old_bed_Gloss.png",
  specular: "/objects/case01/keeper_house_furniture/old_bed/Old_bed_Spec.png",
};

useTexture.preload(Object.values(OLD_BED_TEXTURES));

const OLD_REFRIGERATOR_FBX_PATH = "/objects/case01/keeper_house_appliances/old_refrigerator/O_R.fbx";
useFBX.preload(OLD_REFRIGERATOR_FBX_PATH);

const SMALL_OLD_RUSTED_OVEN_GLB_PATH = "/objects/case01/keeper_house_appliances/old_rusted_oven/small_old_rusted_oven.glb";
useGLTF.preload(SMALL_OLD_RUSTED_OVEN_GLB_PATH);

const OLD_KITCHEN_CABINETS_GLB_PATH = "/objects/case01/keeper_house_furniture/old_kitchen_cabinets/old_kitchen_cabinets.glb";
const KITCHEN_SINK_GLB_PATH = "/objects/case01/keeper_house_furniture/old_kitchen_cabinets/sink.glb";
useGLTF.preload(OLD_KITCHEN_CABINETS_GLB_PATH);
useGLTF.preload(KITCHEN_SINK_GLB_PATH);

const FANGHUA_CABINET_FBX_PATH =
  "/objects/case01/keeper_house_furniture/fanghua_cabinet/FangHua_Cabinet.fbx";
useFBX.preload(FANGHUA_CABINET_FBX_PATH);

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

useTexture.preload(Object.values(FANGHUA_CABINET_TEXTURES));

const KITCHEN_DOOR_GLB_PATH = "/objects/case01/keeper_house_doors/old_wooden_door.glb";
useGLTF.preload(KITCHEN_DOOR_GLB_PATH);


const DOUBLE_DOOR_FRAME_GLB_PATH = "/objects/case01/keeper_house_millwork/double_door_frame.glb";
useGLTF.preload(DOUBLE_DOOR_FRAME_GLB_PATH);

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
const DARK_WOOD_ALBEDO = "/objects/case01/keeper_house_window_trim/1K-old_wood_2_basecolor.png";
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

const ATTIC_FLOOR_ALBEDO = "/objects/case01/keeper_house_floor/narrow-floorboards1-albedo.png";
const ATTIC_FLOOR_NORMAL = "/objects/case01/keeper_house_floor/narrow-floorboards1-normal-ogl.png";
const ATTIC_FLOOR_ROUGHNESS = "/objects/case01/keeper_house_floor/narrow-floorboards1-roughness.png";
const ATTIC_FLOOR_AO = "/objects/case01/keeper_house_floor/narrow-floorboards1-ao.png";

useTexture.preload([
  WALLPAPER_ALBEDO,
  WALLPAPER_NORMAL,
  WALLPAPER_ROUGHNESS,
  WALLPAPER_AO,
  MAIN_FLOOR_ALBEDO,
  MAIN_FLOOR_NORMAL,
  MAIN_FLOOR_ROUGHNESS,
  MAIN_FLOOR_AO,
  ATTIC_FLOOR_ALBEDO,
  ATTIC_FLOOR_NORMAL,
  ATTIC_FLOOR_ROUGHNESS,
  ATTIC_FLOOR_AO,
  DARK_WOOD_ALBEDO,
  DARK_WOOD_NORMAL,
  DARK_WOOD_ROUGHNESS,
  DARK_WOOD_AO,
  WINDOW_DOOR_WOOD_ALBEDO,
  CEILING_ALBEDO,
  CEILING_NORMAL,
  CEILING_ROUGHNESS,
  CEILING_AO,
]);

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
  const halfX = size[0] / 2;
  const halfY = size[1] / 2;
  const halfZ = size[2] / 2;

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

    const makeMap = (source: THREE.Texture, colorSpace: THREE.ColorSpace) => {
      const map = source.clone();
      map.colorSpace = colorSpace;
      map.wrapS = THREE.RepeatWrapping;
      map.wrapT = THREE.RepeatWrapping;
      // Use the source material at its authored 2m x 2m scale.
      // This is ordinary box UV mapping, not world-space UV projection.
      map.repeat.set(Math.max(size[0] / 2, 1), Math.max(size[2] / 2, 1));
      map.anisotropy = 8;
      map.needsUpdate = true;
      return map;
    };

    const albedo = makeMap(floorTextures.albedo, THREE.SRGBColorSpace);
    const normal = makeMap(floorTextures.normal, THREE.NoColorSpace);
    const roughnessMap = makeMap(floorTextures.roughness, THREE.NoColorSpace);
    const ao = makeMap(floorTextures.ao, THREE.NoColorSpace);

    const mat = new THREE.MeshStandardMaterial({
      map: albedo,
      normalMap: normal,
      // The supplied plaster roughness map contains dark regions that make the ceiling
      // read glossy under the interior lights. Keep the surface uniformly matte instead.
      aoMap: ao,
      aoMapIntensity: 0.96,
      color: 0xffffff,
      roughness: Math.max(roughness, 0.94),
      metalness: 0,
      transparent,
      opacity,
      side,
    });

    // Light, localized scuffing only. The supplied texture remains the visual source.
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        'void main() {',
        `
        varying vec3 vFloorScuffWorldPos;
        void main() {
        `
      );
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vFloorScuffWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
        `
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        'void main() {',
        `
        varying vec3 vFloorScuffWorldPos;
        float scuffHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float scuffNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = scuffHash(i);
          float b = scuffHash(i + vec2(1.0, 0.0));
          float c = scuffHash(i + vec2(0.0, 1.0));
          float d = scuffHash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }
        void main() {
        `
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
        #include <map_fragment>
        {
          vec2 p = vFloorScuffWorldPos.xz;
          float broad = scuffNoise(p * 0.34 + vec2(11.3, 7.7));
          float medium = scuffNoise(p * 0.95 + vec2(23.1, 41.7));
          float fine = scuffNoise(p * vec2(5.0, 18.0) + vec2(31.0, 17.0));
          float streak = scuffNoise(p * vec2(1.8, 11.0) + vec2(19.0, 43.0));
          float stain = scuffNoise(p * 0.18 + vec2(71.0, 19.0));
          float boardVariation = scuffNoise(floor(p * vec2(0.95, 0.42)) + vec2(7.0, 13.0));

          float lane = smoothstep(0.40, 0.72, broad);
          float patches = smoothstep(0.34, 0.70, medium);
          float scratches = smoothstep(0.52, 0.80, fine);
          float streaks = smoothstep(0.42, 0.68, streak);
          float oldStain = smoothstep(0.30, 0.72, stain);
          float scuff = clamp(lane * 0.70 + patches * 0.34 + scratches * 0.34 + lane * streaks * 0.55, 0.0, 1.0);

          // The floor is abandoned, not freshly refinished: introduce uneven age, dirt, and
          // faded patches while leaving the supplied plank texture visible underneath.
          float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          vec3 aged = diffuseColor.rgb * mix(0.82, 0.94, medium);
          vec3 faded = mix(aged, vec3(lum * 1.02), 0.34);
          vec3 dirty = faded * mix(0.78, 1.0, oldStain);
          vec3 scuffed = mix(dirty, vec3(lum * 0.96), 0.52);
          diffuseColor.rgb = mix(dirty, scuffed, scuff * 0.72);

          // Small per-board tonal differences keep the planks from looking factory-uniform.
          diffuseColor.rgb *= mix(0.84, 1.05, boardVariation);

          // A few broad darkened zones suggest old moisture/tannin staining.
          float damp = smoothstep(0.62, 0.88, scuffNoise(p * 0.11 + vec2(91.0, 37.0)));
          diffuseColor.rgb *= mix(1.0, 0.82, damp * 0.42);
        }
        `
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        `
        #include <roughnessmap_fragment>
        {
          vec2 p = vFloorScuffWorldPos.xz;
          float wear = smoothstep(0.36, 0.74, scuffNoise(p * 0.34 + vec2(11.3, 7.7)));
          float microWear = smoothstep(0.50, 0.80, scuffNoise(p * vec2(5.0, 18.0) + vec2(31.0, 17.0)));
          float oldDirt = smoothstep(0.30, 0.76, scuffNoise(p * 0.18 + vec2(71.0, 19.0)));
          // Old unfinished wood should read matte and absorbent, with extra roughness in
          // abraded and dirtier patches rather than a uniformly polished finish.
          roughnessFactor = clamp(0.84 + roughnessFactor * 0.16, 0.84, 1.0);
          roughnessFactor = clamp(roughnessFactor + wear * 0.12 + microWear * 0.12 + oldDirt * 0.08, 0.84, 1.0);
        }
        `
      );
    };

    return mat;
  }, [floorTextures, size[0], size[2], roughness, metalness, transparent, opacity, side]);

  const ceilingMaterial = useMemo(() => {
    if (!ceilingTextures) return null;

    const makeMap = (source: THREE.Texture, colorSpace: THREE.ColorSpace) => {
      const map = source.clone();
      map.colorSpace = colorSpace;
      map.wrapS = THREE.RepeatWrapping;
      map.wrapT = THREE.RepeatWrapping;
      // One texture tile represents 2.75m x 2.75m of real ceiling.
      // Use the actual box dimensions so every ceiling slab keeps identical
      // physical texture density instead of forcing each slab to one full tile.
      map.repeat.set(size[0] / 2.75, size[2] / 2.75);
      map.anisotropy = 8;
      map.needsUpdate = true;
      return map;
    };

    const albedo = makeMap(ceilingTextures.albedo, THREE.SRGBColorSpace);
    const normal = makeMap(ceilingTextures.normal, THREE.NoColorSpace);
    const roughnessMap = makeMap(ceilingTextures.roughness, THREE.NoColorSpace);
    const ao = makeMap(ceilingTextures.ao, THREE.NoColorSpace);

    return new THREE.MeshStandardMaterial({
      map: albedo,
      normalMap: normal,
      normalScale: new THREE.Vector2(0.20, 0.20),
      // The supplied plaster roughness map contains dark regions that make the ceiling
      // read glossy under the interior lights. Keep the surface uniformly matte instead.
      aoMap: ao,
      aoMapIntensity: 0.45,
      color: 0xffffff,
      roughness: 0.99,
      metalness: 0,
      transparent,
      opacity,
      side,
    });
  }, [ceilingTextures, size[0], size[2], transparent, opacity, side]);

  if (material) {
    return (
      <mesh
        position={position}
        userData={userData}
        visible={visible}
        castShadow={castShadow}
        receiveShadow={receiveShadow}
        material={material}
      >
        <boxGeometry args={size} />
      </mesh>
    );
  }

  return (
    <mesh
      position={position}
      userData={userData}
      visible={visible}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    >
      <boxGeometry args={size} />
      {floorMaterial ? (
        <primitive object={floorMaterial} attach='material' />
      ) : ceilingMaterial ? (
        <primitive object={ceilingMaterial} attach='material' />
      ) : (
        <meshStandardMaterial
          color={color}
          roughness={roughness}
          metalness={metalness}
          transparent={transparent}
          opacity={opacity}
          side={side}
        />
      )}
    </mesh>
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
  const trimWidth = 0.09;
  const trimProj = 0.02;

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
      />
      <ArchitecturalBox
        position={jambRightPos}
        size={jambSideSize}
        color={PALETTE.woodTrimDark}
        roughness={0.65}
        isCollider={false}
      />
      <ArchitecturalBox
        position={jambHeadPos}
        size={jambHeadSize}
        color={PALETTE.woodTrimDark}
        roughness={0.65}
        isCollider={false}
      />

      {/* Beveled Hardwood Threshold */}
      <ArchitecturalBox
        position={threshPos}
        size={threshSize}
        color={style === "exterior-rear" ? PALETTE.slateHearth : PALETTE.woodThreshold}
        roughness={0.55}
        isFloor={false}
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
        <group name="keeper-house-front-exit-group" userData={{ interactable: "keeper-house-exit-door" }}>
          {/* Front Entrance Door Slab (2.36m tall) - PHYSICAL COLLIDER prevents walking into oblivion */}
          <ArchitecturalBox
            position={[centerAlong, yBase + 1.18, wallCoord]}
            size={[slabWidth, 2.36, 0.08]}
            color={PALETTE.woodFrontDoor}
            roughness={0.5}
            isCollider={true}
            userDataExtra={{ interactable: "keeper-house-exit-door" }}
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
          <mesh position={[centerAlong, yBase + 1.35, wallCoord - 0.15]} userData={{ interactable: "keeper-house-exit-door" }}>
            <boxGeometry args={[1.40, 2.70, 0.50]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
          </mesh>
        </group>
      )}

      {/* Exterior Rear Service Door (Closed, WITH COLLIDER & INTERACTION) */}
      {style === "exterior-rear" && (
        <group name="keeper-house-rear-exit-group" userData={{ interactable: "keeper-house-rear-exit-door" }}>
          {/* Vertical-Batten Service Door Slab - PHYSICAL COLLIDER prevents walking into oblivion */}
          <ArchitecturalBox
            position={[centerAlong, yBase + height / 2, wallCoord]}
            size={[slabWidth, slabHeight, 0.08]}
            color={PALETTE.woodRearDoor}
            roughness={0.75}
            isCollider={true}
            userDataExtra={{ interactable: "keeper-house-rear-exit-door" }}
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
          <mesh position={[centerAlong, yBase + 1.20, wallCoord + 0.15]} userData={{ interactable: "keeper-house-rear-exit-door" }}>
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

  return (
    <group name={`window-assembly-${axis}-${centerAlong.toFixed(2)}`}>
      {/* Projecting Window Sill (Stool) */}
      <ArchitecturalBox
        position={[sillPosX, sillElevY + sillThick / 2, sillPosZ]}
        size={sillSize}
        color={PALETTE.woodTrimDark}
        roughness={0.55}
        isCollider={false}
      />

      {/* Apron Trim beneath sill */}
      <ArchitecturalBox
        position={[apronPosX, sillElevY - 0.035, apronPosZ]}
        size={apronSize}
        color={PALETTE.woodTrimDark}
        roughness={0.6}
        isCollider={false}
      />

      {/* Interior Molded Casing / Architraves */}
      <ArchitecturalBox
        position={lCasingPos}
        size={sideCasingSize}
        color={PALETTE.woodTrimDark}
        roughness={0.6}
        isCollider={false}
      />
      <ArchitecturalBox
        position={rCasingPos}
        size={sideCasingSize}
        color={PALETTE.woodTrimDark}
        roughness={0.6}
        isCollider={false}
      />
      <ArchitecturalBox
        position={headCasingPos}
        size={headCasingSize}
        color={PALETTE.woodTrimDark}
        roughness={0.6}
        isCollider={false}
      />

      {/* Recessed Wooden Jamb Liner Box */}
      <ArchitecturalBox
        position={
          isXAxis
            ? [oStart + jambThick / 2, sillElevY + height / 2, wallCoord]
            : [wallCoord, sillElevY + height / 2, oStart + jambThick / 2]
        }
        size={
          isXAxis
            ? [jambThick, height, wallThickness + 0.01]
            : [wallThickness + 0.01, height, jambThick]
        }
        color={PALETTE.woodTrimDark}
        roughness={0.65}
        isCollider={false}
      />
      <ArchitecturalBox
        position={
          isXAxis
            ? [oEnd - jambThick / 2, sillElevY + height / 2, wallCoord]
            : [wallCoord, sillElevY + height / 2, oEnd - jambThick / 2]
        }
        size={
          isXAxis
            ? [jambThick, height, wallThickness + 0.01]
            : [wallThickness + 0.01, height, jambThick]
        }
        color={PALETTE.woodTrimDark}
        roughness={0.65}
        isCollider={false}
      />
      <ArchitecturalBox
        position={
          isXAxis
            ? [centerAlong, sillElevY + height - jambThick / 2, wallCoord]
            : [wallCoord, sillElevY + height - jambThick / 2, centerAlong]
        }
        size={
          isXAxis
            ? [width - jambThick * 2, jambThick, wallThickness + 0.01]
            : [wallThickness + 0.01, jambThick, width - jambThick * 2]
        }
        color={PALETTE.woodTrimDark}
        roughness={0.65}
        isCollider={false}
      />

      {/* Meeting Rail & Sash Perimeter Frame */}
      <ArchitecturalBox
        position={[glassPosX, sillElevY + height / 2, glassPosZ]}
        size={isXAxis ? [sashWidth, 0.04, 0.035] : [0.035, 0.04, sashWidth]}
        color={PALETTE.woodTrimDark}
        roughness={0.65}
        isCollider={false}
      />

      {/* Muntin Bars */}
      {panesX > 1 &&
        Array.from({ length: panesX - 1 }).map((_, i) => {
          const mFraction = (i + 1) / panesX;
          const mCoord = oStart + jambThick + sashWidth * mFraction;
          return (
            <ArchitecturalBox
              key={`muntin-vert-${i}`}
              position={
                isXAxis
                  ? [mCoord, sillElevY + height / 2, glassPosZ]
                  : [glassPosX, sillElevY + height / 2, mCoord]
              }
              size={isXAxis ? [0.02, sashHeight, 0.025] : [0.025, sashHeight, 0.02]}
              color={PALETTE.woodTrimDark}
              roughness={0.65}
              isCollider={false}
            />
          );
        })}

      {panesY > 1 &&
        Array.from({ length: panesY - 1 }).map((_, j) => {
          const mFraction = (j + 1) / panesY;
          const mElev = sillElevY + jambThick + sashHeight * mFraction;
          return (
            <ArchitecturalBox
              key={`muntin-horiz-${j}`}
              position={[glassPosX, mElev, glassPosZ]}
              size={isXAxis ? [sashWidth, 0.02, 0.025] : [0.025, 0.02, sashWidth]}
              color={PALETTE.woodTrimDark}
              roughness={0.65}
              isCollider={false}
            />
          );
        })}

      {/* Semi-Translucent Glass Pane */}
      <ArchitecturalBox
        position={[glassPosX, sillElevY + height / 2, glassPosZ]}
        size={isXAxis ? [sashWidth, sashHeight, 0.01] : [0.01, sashHeight, sashWidth]}
        color={PALETTE.glassWindow}
        roughness={0.1}
        metalness={0.1}
        transparent={true}
        opacity={0.35}
        isCollider={false}
      />
    </group>
  );
}


// ========================================================
// 4B. PARLOR ARCHED SASH WINDOW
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
  const archY = (x: number) =>
    springHeight + Math.sqrt(Math.max(0, radius * radius - x * x)) - chordOffset;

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
  }, [halfChord, sashInset, sashBottom, springHeight, radius, chordOffset, width, height]);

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

    return new THREE.ShapeGeometry(outer);
  }, [halfChord, sashInset, sashBottom, height, springHeight, width, radius, chordOffset]);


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
  }, [halfChord, archRise, springHeight, sashBottom, width, radius, chordOffset]);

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

    return new THREE.MeshPhysicalMaterial({
      map,
      color: new THREE.Color(0.78, 0.82, 0.82),
      roughness: 0.22,
      metalness: 0,
      transmission: 0.02,
      ior: 1.5,
      thickness: 0.012,
      clearcoat: 0.18,
      clearcoatRoughness: 0.10,
      specularIntensity: 0.9,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    });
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
    });
    albedo.colorSpace = THREE.SRGBColorSpace;

    // Match the room wallpaper exactly with world-space UVs at the same
    // authored 1.25m physical scale. This avoids ShapeGeometry's normalized
    // UVs making the infill wallpaper appear at a different scale.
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

    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        "void main() {",
        `
        varying vec3 vWindowWallpaperWorldPos;
        varying vec3 vWindowWallpaperWorldNormal;
        void main() {
        `
      );
      shader.vertexShader = shader.vertexShader.replace(
        "#include <uv_vertex>",
        `
        #include <uv_vertex>
        {
          vec3 _wp = (modelMatrix * vec4(position, 1.0)).xyz;
          vec3 _wn = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
          vWindowWallpaperWorldPos = _wp;
          vWindowWallpaperWorldNormal = _wn;
          float _S = 1.25;
          float _u = abs(_wn.z) > 0.5 ? _wp.x / _S : _wp.z / _S;
          float _v = (_wp.y - 0.60) / _S;
          vec2 _worldUv = vec2(_u, _v);
          #ifdef USE_MAP
          vMapUv = _worldUv;
          #endif
          #ifdef USE_NORMALMAP
          vNormalMapUv = _worldUv;
          #endif
          #ifdef USE_ROUGHNESSMAP
          vRoughnessMapUv = _worldUv;
          #endif
          #ifdef USE_AOMAP
          vAoMapUv = _worldUv;
          #endif
        }
        `
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "void main() {",
        `
        varying vec3 vWindowWallpaperWorldPos;
        varying vec3 vWindowWallpaperWorldNormal;

        float wpHash3Window(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23));
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        float wpNoise3Window(vec3 p) {
          vec3 i = floor(p);
          vec3 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float n000 = wpHash3Window(i);
          float n100 = wpHash3Window(i + vec3(1.0, 0.0, 0.0));
          float n010 = wpHash3Window(i + vec3(0.0, 1.0, 0.0));
          float n110 = wpHash3Window(i + vec3(1.0, 1.0, 0.0));
          float n001 = wpHash3Window(i + vec3(0.0, 0.0, 1.0));
          float n101 = wpHash3Window(i + vec3(1.0, 0.0, 1.0));
          float n011 = wpHash3Window(i + vec3(0.0, 1.0, 1.0));
          float n111 = wpHash3Window(i + vec3(1.0, 1.0, 1.0));
          return mix(
            mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
            mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
            f.z
          );
        }

        float wpFbm3Window(vec3 p) {
          float v = 0.0;
          v += 0.500 * wpNoise3Window(p);
          v += 0.250 * wpNoise3Window(p * 2.03 + vec3(1.2, 3.4, 5.6));
          v += 0.125 * wpNoise3Window(p * 4.07 + vec3(7.8, 9.1, 2.3));
          v += 0.0625 * wpNoise3Window(p * 8.15 + vec3(4.5, 6.7, 8.9));
          return v / 0.9375;
        }

        void main() {
        `
      );
            shader.fragmentShader = shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor = max(roughnessFactor, 0.97);`
      );

shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
        #include <map_fragment>
        vec3 wPos = vWindowWallpaperWorldPos;
        float heightAboveFloor = clamp((wPos.y - 0.60) / 3.05, 0.0, 1.0);
        float dampGradient = 1.0 - smoothstep(0.0, 0.38, heightAboveFloor);
        float dampNoise = wpFbm3Window(vec3(wPos.x * 2.5, wPos.y * 0.8, wPos.z * 2.5) + vec3(12.3, 4.5, 6.7));
        float dampness = clamp(dampGradient * (0.55 + 0.75 * dampNoise), 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.58 + vec3(0.02, 0.02, 0.015), dampness * 0.75);

        float broadMottle = wpFbm3Window(wPos * 0.32 + vec3(33.1, 19.4, 52.8));
        diffuseColor.rgb *= (0.84 + 0.28 * broadMottle);

        float runNoise = wpFbm3Window(vec3(wPos.x * 1.5, wPos.y * 0.35, wPos.z * 1.5) + vec3(7.1, 41.2, 13.9));
        float waterStain = smoothstep(0.55, 0.68, runNoise);
        float waterStainEdge = max(0.0, smoothstep(0.66, 0.69, runNoise) - smoothstep(0.69, 0.72, runNoise));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.68, 0.58), waterStain * 0.45);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.22, 0.19, 0.15), waterStainEdge * 0.45);

        float decayZone = smoothstep(0.52, 0.70, wpFbm3Window(wPos * 0.45 + vec3(17.4, 62.1, 33.7)));
        float peelBase = wpFbm3Window(wPos * 1.4 + vec3(45.1, 12.8, 89.3));
        float tearNoise = wpNoise3Window(wPos * 7.5);
        float peelMetric = peelBase + (tearNoise - 0.5) * 0.14;
        float peelThreshold = 0.22 + 0.16 * decayZone + 0.10 * dampness;
        float isPeeled = smoothstep(peelThreshold, peelThreshold - 0.03, peelMetric);
        float peelEdge = max(0.0, smoothstep(peelThreshold + 0.02, peelThreshold, peelMetric) - smoothstep(peelThreshold - 0.03, peelThreshold - 0.05, peelMetric));
        vec3 plasterColor = vec3(0.44, 0.41, 0.36) + (wpNoise3Window(wPos * 12.0) - 0.5) * 0.05;
        diffuseColor.rgb = mix(diffuseColor.rgb, plasterColor, isPeeled);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.10, 0.08), peelEdge * 0.75);
        `
      );
    };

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
      {southBalusters.map((bx, i) => (
        <ArchitecturalBox
          key={`s-baluster-${i}`}
          position={[bx, 4.29, 0.00]}
          size={[0.038, 0.86, 0.038]}
          color={PALETTE.woodNewel}
          roughness={0.55}
          isCollider={false}
        />
      ))}
      {eastBalusters.map((bz, i) => (
        <ArchitecturalBox
          key={`e-baluster-${i}`}
          position={[0.70, 4.29, bz]}
          size={[0.038, 0.86, 0.038]}
          color={PALETTE.woodNewel}
          roughness={0.55}
          isCollider={false}
        />
      ))}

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
          }
        });
      }
    });
  }, [model]);

  return (
    <primitive
      name="keeper-house-kitchen-old-fireplace-stove"
      object={model}
      position={[-4.7548, 1.08, -3.65]}
      rotation={[0, 0, 0]}
      scale={[0.48, 0.48, 0.48]}
    />
  );
}


function createRockFaceMaterials(
  maps: { albedo: THREE.Texture; normal: THREE.Texture; roughness: THREE.Texture },
  width: number,
  height: number,
  depth: number,
  tileSize = 1.0
) {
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

  // BoxGeometry material order: +X, -X, +Y, -Y, +Z, -Z.
  const faces: Array<[number, number]> = [
    [depth / tileSize, height / tileSize],
    [depth / tileSize, height / tileSize],
    [width / tileSize, depth / tileSize],
    [width / tileSize, depth / tileSize],
    [width / tileSize, height / tileSize],
    [width / tileSize, height / tileSize],
  ];

  return faces.map(([repeatX, repeatY]) =>
    new THREE.MeshStandardMaterial({
      map: makeMap(maps.albedo, repeatX, repeatY, THREE.SRGBColorSpace),
      normalMap: makeMap(maps.normal, repeatX, repeatY, THREE.NoColorSpace),
      roughnessMap: makeMap(maps.roughness, repeatX, repeatY, THREE.NoColorSpace),
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0,
      transparent: false,
      opacity: 1,
      depthWrite: true,
      side: THREE.FrontSide,
    })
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

    return faces.map(([repeatX, repeatY]) =>
      new THREE.MeshStandardMaterial({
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
      })
    );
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

    return new THREE.MeshStandardMaterial({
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
    const railMat = new THREE.MeshStandardMaterial({
      color: PALETTE.woodHandrail, // #2e1f13
      roughness: 0.35,
      metalness: 0.08,
    });
    const newelMat = new THREE.MeshStandardMaterial({
      color: PALETTE.woodNewel, // #3d2b1c
      roughness: 0.38,
      metalness: 0.06,
    });
    const balusterMat = new THREE.MeshStandardMaterial({
      color: "#463323",
      roughness: 0.55,
      metalness: 0.04,
    });
    const stringerMat = new THREE.MeshStandardMaterial({
      color: PALETTE.woodStairs, // #3c2a1a
      roughness: 0.65,
      metalness: 0.04,
    });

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
  }, [startY, endY, startZ, endZ, stepsCount, stepRise, stepRun]);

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
      {steps.map((s) => (
        <mesh
          key={`stair-step-floor-${s.index}`}
          position={[treadCenterX, s.boxCenterY, s.stepCenterZ]}
          userData={{
            stElmoFloor: true,
            stElmoColliderFloor: true,
            stElmoStairStep: true,
            stElmoHalfX: treadWidth / 2,
            stElmoHalfY: stepRise / 2,
            stElmoHalfZ: (stepRun + 0.04) / 2,
          }}
        >
          <boxGeometry args={[treadWidth, stepRise, stepRun + 0.04]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      ))}

      {/* Continuous inclined collision ramp under/aligned with treads for butter-smooth slope walking */}
      <group position={[treadCenterX, (startY + endY) / 2, (startZ + endZ) / 2]} rotation={[0.582, 0, 0]}>
        <mesh
          userData={{
            stElmoFloor: true,
            stElmoColliderFloor: true,
            stElmoStairStep: true,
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

  return (
    <group name="keeper-house-attic-and-belvedere">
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

      {/* Sconce lighting on the ladder area on second floor */}
      <pointLight position={[1.25, 5.80, -4.70]} color="#ffaa55" intensity={3.2} distance={10} decay={2} />
      {/* Attic Landing Lantern illuminating hatch, safety rails, and landing */}
      <pointLight position={[1.25, 8.80, -4.70]} color="#ffaa55" intensity={3.5} distance={11} decay={2} />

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
      <pointLight position={[-4.40, 8.00, 2.20]} color="#ffa447" intensity={3.5} distance={10} decay={2} />
      {/* Studio Ambient Lantern illuminating roof rafters & easel */}
      <pointLight position={[-3.125, 8.80, 2.50]} color="#ffb066" intensity={3.8} distance={12} decay={2} />

      {/* Trunk Room: Vintage Sea Chests & Steamer Trunks */}
      <ArchitecturalBox position={[-2.20, 7.25, -5.20]} size={[0.60, 0.50, 1.10]} color="#4a3625" roughness={0.6} isCollider={true} />
      <ArchitecturalBox position={[-4.20, 7.25, -6.00]} size={[0.65, 0.50, 1.20]} color="#36281e" roughness={0.6} isCollider={true} />
      {/* Maritime Shipping Crates Stacked */}
      <ArchitecturalBox position={[-2.00, 7.30, -3.20]} size={[0.70, 0.60, 0.70]} color="#68553f" roughness={0.8} isCollider={true} />
      <ArchitecturalBox position={[-2.00, 7.80, -3.20]} size={[0.55, 0.40, 0.55]} color="#5a4835" roughness={0.8} isCollider={false} />
      {/* Hanging Trunk Room Lantern */}
      <pointLight position={[-3.125, 8.60, -4.70]} color="#ff9a35" intensity={3.0} distance={10} decay={2} />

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
      {/* Amber Workshop Lantern illuminating the workbench and charts */}
      <pointLight position={[3.35, 8.60, -4.85]} color="#ffaa40" intensity={3.6} distance={10} decay={2} />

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

      {/* Hallway Sconce Lights */}
      <ArchitecturalBox position={[2.14, 8.35, -2.10]} size={[0.10, 0.18, 0.10]} color={PALETTE.metalBrass} roughness={0.35} metalness={0.7} isCollider={false} />
      <pointLight position={[2.00, 8.35, -2.10]} color="#ffb866" intensity={3.2} distance={10} decay={2} />
      <ArchitecturalBox position={[-0.69, 8.35, -4.70]} size={[0.10, 0.18, 0.10]} color={PALETTE.metalBrass} roughness={0.35} metalness={0.7} isCollider={false} />
      <pointLight position={[-0.55, 8.35, -4.70]} color="#ffb866" intensity={3.2} distance={10} decay={2} />
      <ArchitecturalBox position={[0.725, 8.80, -6.90]} size={[0.18, 0.10, 0.10]} color={PALETTE.metalBrass} roughness={0.35} metalness={0.7} isCollider={false} />
      <pointLight position={[0.725, 8.80, -6.70]} color="#ffb866" intensity={2.8} distance={8} decay={2} />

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
        <mesh position={[0, 0, 0]}>
          <sphereGeometry args={[0.09, 16, 16]} />
          <meshBasicMaterial color="#ffba55" />
        </mesh>
        <pointLight color="#ffaa44" intensity={4.5} distance={15} decay={2} />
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

  return (
    <mesh
      position={[posX, centerY, posZ]}
      rotation={[0, rotY, 0]}
      material={material}
      castShadow={false}
      receiveShadow={true}
    >
      <planeGeometry args={[width, height]} />
    </mesh>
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

    mat.onBeforeCompile = (shader) => {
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
        {
          vec3 _wp = (modelMatrix * vec4(position, 1.0)).xyz;
          vec3 _wn = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
          vWallpaperWorldPos = _wp;
          vWallpaperWorldNormal = _wn;
          float _S = 1.25;
          float _u = abs(_wn.z) > 0.5 ? _wp.x / _S : _wp.z / _S;
          float _v = (_wp.y - 0.60) / _S;
          vec2 _worldUv = vec2(_u, _v);
          #ifdef USE_MAP
          vMapUv = _worldUv;
          #endif
          #ifdef USE_NORMALMAP
          vNormalMapUv = _worldUv;
          #endif
          #ifdef USE_ROUGHNESSMAP
          vRoughnessMapUv = _worldUv;
          #endif
          #ifdef USE_AOMAP
          vAoMapUv = _worldUv;
          #endif
        }
        `
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        "void main() {",
        `
        varying vec3 vWallpaperWorldPos;
        varying vec3 vWallpaperWorldNormal;

        float wpHash3(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23));
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        float wpNoise3(vec3 p) {
          vec3 i = floor(p);
          vec3 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float n000 = wpHash3(i + vec3(0.0, 0.0, 0.0));
          float n100 = wpHash3(i + vec3(1.0, 0.0, 0.0));
          float n010 = wpHash3(i + vec3(0.0, 1.0, 0.0));
          float n110 = wpHash3(i + vec3(1.0, 1.0, 0.0));
          float n001 = wpHash3(i + vec3(0.0, 0.0, 1.0));
          float n101 = wpHash3(i + vec3(1.0, 0.0, 1.0));
          float n011 = wpHash3(i + vec3(0.0, 1.0, 1.0));
          float n111 = wpHash3(i + vec3(1.0, 1.0, 1.0));
          return mix(
            mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
            mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
            f.z
          );
        }

        float wpFbm3(vec3 p) {
          float v = 0.0;
          v += 0.500 * wpNoise3(p);
          v += 0.250 * wpNoise3(p * 2.03 + vec3(1.2, 3.4, 5.6));
          v += 0.125 * wpNoise3(p * 4.07 + vec3(7.8, 9.1, 2.3));
          v += 0.0625 * wpNoise3(p * 8.15 + vec3(4.5, 6.7, 8.9));
          return v / 0.9375;
        }

        void main() {
        `
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor = max(roughnessFactor, 0.97);`
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
        #include <map_fragment>
        vec3 wPos = vWallpaperWorldPos;
        float heightAboveFloor = clamp((wPos.y - 0.60) / 3.05, 0.0, 1.0);

        // 1. Lower-wall capillary moisture & dark grime
        float dampGradient = 1.0 - smoothstep(0.0, 0.38, heightAboveFloor);
        float dampNoise = wpFbm3(vec3(wPos.x * 2.5, wPos.y * 0.8, wPos.z * 2.5) + vec3(12.3, 4.5, 6.7));
        float dampness = clamp(dampGradient * (0.55 + 0.75 * dampNoise), 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.58 + vec3(0.02, 0.02, 0.015), dampness * 0.75);

        // 2. Broad atmospheric daylight fading & aging mottling
        float broadMottle = wpFbm3(wPos * 0.32 + vec3(33.1, 19.4, 52.8));
        diffuseColor.rgb *= (0.84 + 0.28 * broadMottle);

        // 3. Water leaks & vertical tide-mark stains from ceiling
        float runNoise = wpFbm3(vec3(wPos.x * 1.5, wPos.y * 0.35, wPos.z * 1.5) + vec3(7.1, 41.2, 13.9));
        float waterStain = smoothstep(0.55, 0.68, runNoise);
        float waterStainEdge = max(0.0, smoothstep(0.66, 0.69, runNoise) - smoothstep(0.69, 0.72, runNoise));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.68, 0.58), waterStain * 0.45);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.22, 0.19, 0.15), waterStainEdge * 0.45);

        // 4. Peeling paper patches exposing rough antique lime plaster substrate
        float decayZone = smoothstep(0.52, 0.70, wpFbm3(wPos * 0.45 + vec3(17.4, 62.1, 33.7)));
        float peelBase = wpFbm3(wPos * 1.4 + vec3(45.1, 12.8, 89.3));
        float tearNoise = wpNoise3(wPos * 7.5);
        float peelMetric = peelBase + (tearNoise - 0.5) * 0.14;
        float peelThreshold = 0.22 + 0.16 * decayZone + 0.10 * dampness;
        float isPeeled = smoothstep(peelThreshold, peelThreshold - 0.03, peelMetric);
        float peelEdge = max(0.0, smoothstep(peelThreshold + 0.02, peelThreshold, peelMetric) - smoothstep(peelThreshold - 0.03, peelThreshold - 0.05, peelMetric));

        // Antique sand-lime plaster substrate: deliberately aged, dirty, and irregular.
        // The exposed substrate should not read as a clean patch of fresh drywall.
        float plasterBroad = wpFbm3(wPos * 0.75 + vec3(8.4, 27.1, 51.6));
        float plasterMedium = wpFbm3(wPos * 2.4 + vec3(61.2, 14.8, 39.5));
        float plasterFine = wpFbm3(wPos * 8.5 + vec3(17.9, 72.4, 26.3));

        // Old plaster base: warm gray-beige with broad uneven discoloration.
        vec3 plasterColor = vec3(0.39, 0.37, 0.33);
        plasterColor *= 0.78 + plasterBroad * 0.34;
        plasterColor += (plasterMedium - 0.5) * vec3(0.085, 0.075, 0.060);
        plasterColor += (plasterFine - 0.5) * vec3(0.035, 0.032, 0.027);

        // Ground-in grime and old soot/dirt accumulation.
        float grime = smoothstep(0.38, 0.72, wpFbm3(wPos * 1.35 + vec3(91.0, 22.0, 47.0)));
        float grimeStreak = smoothstep(0.52, 0.74, wpFbm3(vec3(wPos.x * 2.2, wPos.y * 0.55, wPos.z * 2.2) + vec3(34.0, 18.0, 77.0)));
        plasterColor = mix(plasterColor, plasterColor * vec3(0.66, 0.64, 0.60), grime * 0.34);
        plasterColor = mix(plasterColor, plasterColor * vec3(0.72, 0.69, 0.63), grimeStreak * 0.28);

        // Damp/dirty vertical staining, strongest toward the lower portions of exposed plaster.
        float exposedHeight = clamp((wPos.y - 0.60) / 3.05, 0.0, 1.0);
        float oldDamp = (1.0 - smoothstep(0.10, 0.88, exposedHeight)) *
          smoothstep(0.43, 0.70, wpFbm3(vec3(wPos.x * 1.7, wPos.y * 0.42, wPos.z * 1.7) + vec3(14.0, 55.0, 31.0)));
        plasterColor = mix(plasterColor, plasterColor * vec3(0.60, 0.58, 0.54), oldDamp * 0.42);

        // A few faint mineral/water blooms, kept soft so they read as age rather than decals.
        float bloom = smoothstep(0.63, 0.78, wpFbm3(vec3(wPos.x * 3.0, wPos.y * 0.30, wPos.z * 3.0) + vec3(42.0, 9.0, 68.0)));
        plasterColor = mix(plasterColor, plasterColor * vec3(0.78, 0.75, 0.69), bloom * 0.24);

        diffuseColor.rgb = mix(diffuseColor.rgb, plasterColor, isPeeled);

        // Dark, dirty edge immediately beneath the lifted paper, plus a softer halo.
        float peelProximity = 1.0 - smoothstep(0.0, 0.20, abs(peelMetric - peelThreshold));
        float peelGrime = smoothstep(0.0, 0.11, peelEdge) + peelProximity * 0.45;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.52, 0.49, 0.44), clamp(peelGrime, 0.0, 1.0) * 0.28);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.10, 0.08), peelEdge * 0.55);
        `
      );
    };

    return mat;
  }, [albedoMap, normalMap, roughnessMap, aoMap]);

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

    return new THREE.MeshStandardMaterial({
      map: albedo,
      color: 0xffffff,
      roughness: 0.985,
      metalness: 0,
      side: THREE.FrontSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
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
    const blend = 1 - Math.exp(-1.25 * delta);
    hinge.rotation.y = THREE.MathUtils.lerp(hinge.rotation.y, target, blend);
  });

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

useTexture.preload(Object.values(OLD_REFRIGERATOR_TEXTURES));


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
        normalMap: isMirror ? undefined : preparedMaps.normal,
        normalScale: new THREE.Vector2(0.8, 0.8),
        aoMap: isMirror ? undefined : preparedMaps.ao,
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

    const mat1002 = new THREE.MeshStandardMaterial({
      map: color1002,
      normalMap: normal1002,
      normalScale: new THREE.Vector2(1, 1),
      roughnessMap: roughness1002,
      roughness: 0.85,
      metalness: 0.05,
      side: THREE.FrontSide,
    });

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
// One idempotent surface wrapper plus separate overlay geometry.
// ========================================================

function CoastalMoistureSurfacePass() {
  const { scene } = useThree();

  useEffect(() => {
    const wrappedMaterials: Array<{
      material: THREE.Material;
      originalOnBeforeCompile: NonNullable<THREE.Material["onBeforeCompile"]>;
      originalCacheKey: THREE.Material["customProgramCacheKey"];
    }> = [];

    const scan = () => {
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;

        const materials = Array.isArray(object.material)
          ? object.material
          : [object.material];

        for (const material of materials) {
          if (
            !(
              material instanceof THREE.MeshStandardMaterial ||
              material instanceof THREE.MeshPhysicalMaterial
            )
          ) continue;
          if (material.userData.isParlorWallpaper) continue;
          if (material.userData.coastalMoistureWrapped) continue;

          const originalOnBeforeCompile = material.onBeforeCompile;
          const originalCacheKey = material.customProgramCacheKey;

          material.userData.coastalMoistureWrapped = true;
          material.userData.coastalMoistureOriginalOnBeforeCompile =
            originalOnBeforeCompile;
          material.userData.coastalMoistureOriginalCacheKey = originalCacheKey;

          material.onBeforeCompile = (shader, renderer) => {
            originalOnBeforeCompile.call(material, shader, renderer);

            if (!shader.vertexShader.includes("KEEPER_COASTAL_MOISTURE_VARYINGS")) {
              shader.vertexShader = shader.vertexShader.replace(
                "void main() {",
                `
                // KEEPER_COASTAL_MOISTURE_VARYINGS
                varying vec3 vKeeperCoastalMoistureWorldPos;
                varying vec3 vKeeperCoastalMoistureWorldNormal;
                void main() {
                `,
              );

              shader.vertexShader = shader.vertexShader.replace(
                "#include <beginnormal_vertex>",
                `
                #include <beginnormal_vertex>
                vKeeperCoastalMoistureWorldNormal =
                  normalize(mat3(modelMatrix) * objectNormal);
                `,
              );

              shader.vertexShader = shader.vertexShader.replace(
                "#include <begin_vertex>",
                `
                #include <begin_vertex>
                vKeeperCoastalMoistureWorldPos =
                  (modelMatrix * vec4(transformed, 1.0)).xyz;
                `,
              );
            }

            if (!shader.fragmentShader.includes("KEEPER_COASTAL_MOISTURE_LAYER")) {
              shader.fragmentShader = shader.fragmentShader.replace(
                "void main() {",
                `
                // KEEPER_COASTAL_MOISTURE_LAYER
                varying vec3 vKeeperCoastalMoistureWorldPos;
                varying vec3 vKeeperCoastalMoistureWorldNormal;

                float keeperCoastalHash(vec3 p) {
                  p = fract(p * 0.1031);
                  p += dot(p, p.yzx + 33.33);
                  return fract((p.x + p.y) * p.z);
                }

                float keeperCoastalNoise(vec3 p) {
                  vec3 i = floor(p);
                  vec3 f = fract(p);
                  f = f * f * (3.0 - 2.0 * f);

                  float n000 = keeperCoastalHash(i + vec3(0.0, 0.0, 0.0));
                  float n100 = keeperCoastalHash(i + vec3(1.0, 0.0, 0.0));
                  float n010 = keeperCoastalHash(i + vec3(0.0, 1.0, 0.0));
                  float n110 = keeperCoastalHash(i + vec3(1.0, 1.0, 0.0));
                  float n001 = keeperCoastalHash(i + vec3(0.0, 0.0, 1.0));
                  float n101 = keeperCoastalHash(i + vec3(1.0, 0.0, 1.0));
                  float n011 = keeperCoastalHash(i + vec3(0.0, 1.0, 1.0));
                  float n111 = keeperCoastalHash(i + vec3(1.0, 1.0, 1.0));

                  float nx00 = mix(n000, n100, f.x);
                  float nx10 = mix(n010, n110, f.x);
                  float nx01 = mix(n001, n101, f.x);
                  float nx11 = mix(n011, n111, f.x);
                  float nxy0 = mix(nx00, nx10, f.y);
                  float nxy1 = mix(nx01, nx11, f.y);
                  return mix(nxy0, nxy1, f.z);
                }

                float keeperCoastalFbm(vec3 p) {
                  float value = 0.0;
                  float amplitude = 0.5;
                  for (int i = 0; i < 4; i++) {
                    value += keeperCoastalNoise(p) * amplitude;
                    p = p * 2.03 + vec3(17.0, 5.0, 11.0);
                    amplitude *= 0.5;
                  }
                  return value;
                }

                void main() {
                `,
              );
            }

            if (!shader.fragmentShader.includes("KEEPER_COASTAL_MOISTURE_SURFACE")) {
              shader.fragmentShader = shader.fragmentShader.replace(
                "#include <roughnessmap_fragment>",
                `
                #include <roughnessmap_fragment>

                // KEEPER_COASTAL_MOISTURE_SURFACE
                vec3 keeperMoistP = vKeeperCoastalMoistureWorldPos;
                vec3 keeperMoistN = normalize(vKeeperCoastalMoistureWorldNormal);

                float keeperUp = smoothstep(
                  0.32,
                  0.90,
                  abs(keeperMoistN.y)
                );

                float keeperVertical = 1.0 - smoothstep(
                  0.14,
                  0.76,
                  abs(keeperMoistN.y)
                );

                float keeperPatchNoise = keeperCoastalFbm(
                  keeperMoistP * vec3(0.32, 0.18, 0.32)
                );

                float keeperPatch = smoothstep(
                  0.20,
                  0.62,
                  keeperPatchNoise
                );

                float keeperFloorNoise = keeperCoastalFbm(
                  keeperMoistP * 0.58
                );

                float keeperPuddle = keeperUp * smoothstep(
                  0.48,
                  0.73,
                  keeperFloorNoise
                );

                // Surface-bound vertical rivulets. These are shader marks on the
                // existing asset material, never separate planes in front of it.
                float keeperWallAxis =
                  abs(keeperMoistN.z) > abs(keeperMoistN.x)
                    ? keeperMoistP.x
                    : keeperMoistP.z;

                // Warp the wall axis before building cells so the rivulets do
                // not read as evenly spaced picket-fence stripes. Each stream
                // gets its own spacing, lateral offset, width, and waviness.
                float keeperAxisWarp = keeperCoastalNoise(
                  vec3(keeperWallAxis * 0.62, 13.7, 29.1)
                ) - 0.5;
                float keeperAxisWarpFine = keeperCoastalNoise(
                  vec3(keeperWallAxis * 1.75, 51.2, 7.4)
                ) - 0.5;

                float keeperRivuletCoord =
                  keeperWallAxis * 2.55 +
                  keeperAxisWarp * 0.95 +
                  keeperAxisWarpFine * 0.22;
                float keeperRivuletCell = floor(keeperRivuletCoord);
                float keeperRivuletLocal = fract(keeperRivuletCoord) - 0.5;

                float keeperRivuletSeed = keeperCoastalHash(
                  vec3(keeperRivuletCell, 41.7, 13.2)
                );
                float keeperRivuletSeed2 = keeperCoastalHash(
                  vec3(keeperRivuletCell, 7.3, 61.9)
                );
                float keeperRivuletSeed3 = keeperCoastalHash(
                  vec3(keeperRivuletCell, 29.4, 88.1)
                );

                float keeperRivuletPresence = smoothstep(
                  0.60,
                  0.82,
                  keeperRivuletSeed
                );

                float keeperRivuletCenterOffset =
                  (keeperRivuletSeed2 - 0.5) * 0.34;

                float keeperRivuletWobble =
                  sin(keeperMoistP.y * mix(1.7, 3.8, keeperRivuletSeed2) + keeperRivuletSeed * 6.2831) *
                    mix(0.018, 0.050, keeperRivuletSeed3) +
                  sin(keeperMoistP.y * mix(5.0, 10.5, keeperRivuletSeed3) + keeperRivuletSeed2 * 4.7) *
                    mix(0.006, 0.020, keeperRivuletSeed);

                float keeperRivuletWidth = mix(0.022, 0.055, keeperRivuletSeed3);
                float keeperRivuletLine = 1.0 - smoothstep(
                  keeperRivuletWidth,
                  keeperRivuletWidth * 2.15,
                  abs(keeperRivuletLocal + keeperRivuletCenterOffset + keeperRivuletWobble)
                );

                float keeperRivuletFlow = keeperCoastalFbm(
                  vec3(
                    keeperMoistP.x * 0.75,
                    keeperMoistP.y * 0.42,
                    keeperMoistP.z * 0.75
                  ) + vec3(8.0 + keeperRivuletSeed2 * 9.0, 3.0, 17.0 + keeperRivuletSeed3 * 11.0)
                );

                // Let individual streams fade in and out vertically. This makes
                // them look like water paths that start at a leak and break up
                // as the surface dries, rather than lines painted from ceiling
                // to floor.
                float keeperRivuletVerticalBreak = keeperCoastalNoise(
                  vec3(
                    keeperWallAxis * 1.15 + keeperRivuletSeed * 8.0,
                    keeperMoistP.y * 0.68,
                    73.0 + keeperRivuletSeed2 * 5.0
                  )
                );

                float keeperRivuletBreakup = smoothstep(
                  0.30,
                  0.66,
                  keeperRivuletFlow
                );

                keeperRivuletBreakup *= mix(
                  0.55,
                  1.0,
                  smoothstep(0.20, 0.78, keeperRivuletVerticalBreak)
                );

                float keeperRivulet = keeperVertical *
                  keeperRivuletPresence *
                  keeperRivuletLine *
                  keeperRivuletBreakup;

                // A thin darker wet core plus a softer damp halo keeps the
                // effect readable without producing a painted-on stripe.
                float keeperRivuletHalo = keeperVertical *
                  keeperRivuletPresence *
                  (1.0 - smoothstep(
                    keeperRivuletWidth * 1.6,
                    keeperRivuletWidth * 4.4,
                    abs(keeperRivuletLocal + keeperRivuletCenterOffset + keeperRivuletWobble)
                  )) *
                  keeperRivuletBreakup;

                float keeperVerticalWet = keeperVertical * clamp(
                  keeperPatch * 0.92 +
                  keeperRivuletHalo * 0.34,
                  0.0,
                  1.0
                );

                float keeperWetMask = clamp(
                  keeperVerticalWet * 0.92 +
                  keeperPuddle * 0.98 +
                  keeperRivulet * 0.72,
                  0.0,
                  1.0
                );

                diffuseColor.rgb *= mix(
                  1.0,
                  0.70,
                  keeperWetMask
                );

                // Rivulet cores get a restrained cool wet sheen instead of a
                // separate overlay material.
                diffuseColor.rgb = mix(
                  diffuseColor.rgb,
                  diffuseColor.rgb * vec3(0.82, 0.88, 0.89),
                  keeperRivulet * 0.42
                );

                roughnessFactor = clamp(
                  mix(
                    roughnessFactor,
                    0.16,
                    keeperWetMask
                  ),
                  0.08,
                  1.0
                );

                roughnessFactor = mix(
                  roughnessFactor,
                  0.10,
                  keeperRivulet * 0.48
                );

                float keeperSaltNoise = keeperCoastalFbm(
                  keeperMoistP * 0.92 + vec3(19.0, 4.0, 11.0)
                );

                float keeperSaltEdge = smoothstep(
                  0.50,
                  0.74,
                  keeperSaltNoise
                );

                float keeperSaltMask =
                  keeperVertical *
                  keeperSaltEdge *
                  (1.0 - smoothstep(0.36, 0.74, keeperVerticalWet));

                diffuseColor.rgb = mix(
                  diffuseColor.rgb,
                  mix(
                    diffuseColor.rgb,
                    vec3(0.73, 0.71, 0.66),
                    0.38
                  ),
                  keeperSaltMask * 0.62
                );

                roughnessFactor = mix(
                  roughnessFactor,
                  max(roughnessFactor, 0.76),
                  keeperSaltMask * 0.55
                );
                `,
              );
            }
          };

          material.customProgramCacheKey = () =>
            `${originalCacheKey.call(material)}|keeper-coastal-moisture-v5`;

          material.needsUpdate = true;
          wrappedMaterials.push({
            material,
            originalOnBeforeCompile,
            originalCacheKey,
          });
        }
      });
    };

    scan();
    const rescanId = window.setInterval(scan, 250);

    return () => {
      window.clearInterval(rescanId);
      for (const entry of wrappedMaterials) {
        if (!entry.material.userData.coastalMoistureWrapped) continue;
        entry.material.onBeforeCompile = entry.originalOnBeforeCompile;
        entry.material.customProgramCacheKey = entry.originalCacheKey;
        delete entry.material.userData.coastalMoistureWrapped;
        delete entry.material.userData.coastalMoistureOriginalOnBeforeCompile;
        delete entry.material.userData.coastalMoistureOriginalCacheKey;
        entry.material.needsUpdate = true;
      }
    };
  }, [scene]);

  return <fogExp2 attach="fog" args={[0x87949a, 0.018]} />;
}

function CoastalAtmosphereParticles() {
  const pointsRef = useRef<THREE.Points>(null);

  const geometry = useMemo(() => {
    const count = 12000;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const seeds = new Float32Array(count);
    const drifts = new Float32Array(count);

    for (let i = 0; i < count; i += 1) {
      const a = (i + 0.5) / count;
      const r1 = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const r2 = (Math.sin(i * 78.233) * 19341.113) % 1;
      const r3 = (Math.sin(i * 39.425) * 9182.171) % 1;
      const r4 = (Math.sin(i * 17.719) * 5412.773) % 1;

      const u1 = r1 < 0 ? r1 + 1 : r1;
      const u2 = r2 < 0 ? r2 + 1 : r2;
      const u3 = r3 < 0 ? r3 + 1 : r3;
      const u4 = r4 < 0 ? r4 + 1 : r4;

      positions[i * 3 + 0] = -5.35 + u1 * 9.80;
      positions[i * 3 + 1] = 0.72 + u2 * 6.00;
      positions[i * 3 + 2] = -7.00 + u3 * 12.48;

      sizes[i] = THREE.MathUtils.lerp(0.075, 0.125, u3);
      phases[i] = a * Math.PI * 2.0;
      seeds[i] = u4;
      drifts[i] = THREE.MathUtils.lerp(0.035, 0.11, u2);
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
          varying float vKeeperParticleAlpha;
          varying vec3 vKeeperParticleWorldPos;

          void main() {
            vec3 p = position;
            float t = uTime * aDrift;

            p.x += sin(t + aPhase * 1.7) * 0.16;
            p.y += sin(t * 0.72 + aPhase * 0.9) * 0.11;
            p.z += cos(t * 0.83 + aPhase * 1.3) * 0.16;

            if (p.x > 4.45) p.x = -5.35;
            if (p.x < -5.35) p.x = 4.45;
            if (p.y > 6.72) p.y = 0.72;
            if (p.y < 0.72) p.y = 6.72;
            if (p.z > 5.48) p.z = -7.00;
            if (p.z < -7.00) p.z = 5.48;

            vKeeperParticleWorldPos = p;
            vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mvPosition;

            float sizeScale = 80.0 / max(1.0, -mvPosition.z);
            gl_PointSize = max(1.0, aSize * sizeScale);
            vKeeperParticleAlpha = 0.34 + 0.34 * aSeed;
          }
        `,
        fragmentShader: `
          uniform vec3 uFlashlightPos;
          uniform vec3 uFlashlightDir;
          varying float vKeeperParticleAlpha;
          varying vec3 vKeeperParticleWorldPos;

          void main() {
            vec2 centered = gl_PointCoord - vec2(0.5);
            float dist2 = dot(centered, centered);
            float soft = 1.0 - smoothstep(0.02, 0.25, dist2);
            if (soft <= 0.01) discard;

            vec3 toParticle = vKeeperParticleWorldPos - uFlashlightPos;
            float distanceToFlashlight = length(toParticle);
            float cone = dot(normalize(toParticle), normalize(uFlashlightDir));
            float coneResponse = smoothstep(
              cos(radians(25.0)),
              1.0,
              cone
            );
            float distanceResponse = 1.0 - smoothstep(
              1.0,
              8.0,
              distanceToFlashlight
            );

            float flashlightBoost =
              coneResponse * distanceResponse * 1.65;

            gl_FragColor = vec4(
              0.84,
              0.90,
              0.88,
              soft * vKeeperParticleAlpha * (0.34 + flashlightBoost)
            );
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

    const flashlightPos = camera.getWorldPosition(new THREE.Vector3());
    const flashlightDir = camera.getWorldDirection(new THREE.Vector3());

    pointsMaterial.uniforms.uFlashlightPos.value.copy(flashlightPos);
    pointsMaterial.uniforms.uFlashlightDir.value.copy(flashlightDir);

    points.frustumCulled = false;
  });

  return (
    <points ref={pointsRef} geometry={geometry} material={material} renderOrder={3} />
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

  return (
    <group name="st-elmo-keeper-house-interior">
      <ParlorRug />
      <ParlorSofa />
      <ParlorTableAndChair />
      {/* Interior Atmospheric Lighting */}
      <ambientLight color="#364559" intensity={0.58} />
      <directionalLight position={[10, 20, 15]} color="#ffeedd" intensity={0.25} />

      {/* Hanging Lanterns & Sconces */}
      <group position={[0.98, 2.7, 1.8]}>
        <pointLight color="#ffba66" intensity={3.8} distance={12} decay={2} />
        <mesh><sphereGeometry args={[0.08, 12, 12]} /><meshBasicMaterial color="#ffba66" /></mesh>
      </group>
      <group position={[-3.1, 2.7, 1.5]}>
        <pointLight color="#ffa84d" intensity={4.2} distance={14} decay={2} />
        <mesh><sphereGeometry args={[0.09, 12, 12]} /><meshBasicMaterial color="#ffa84d" /></mesh>
      </group>
      <group position={[2.0, 2.7, -0.8]}>
        <pointLight color="#ffbe73" intensity={3.5} distance={11} decay={2} />
        <mesh><sphereGeometry args={[0.08, 12, 12]} /><meshBasicMaterial color="#ffbe73" /></mesh>
      </group>
      <group position={[0.0, 4.8, -1.8]}>
        <pointLight color="#ffba66" intensity={3.8} distance={12} decay={2} />
        <mesh><sphereGeometry args={[0.08, 12, 12]} /><meshBasicMaterial color="#ffba66" /></mesh>
      </group>
      <group position={[1.8, 5.8, 1.0]}>
        <pointLight color="#ffba66" intensity={3.4} distance={11} decay={2} />
        <mesh><sphereGeometry args={[0.08, 12, 12]} /><meshBasicMaterial color="#ffba66" /></mesh>
      </group>
      <group position={[-3.1, 5.8, 1.5]}>
        <pointLight color="#ffa84d" intensity={4.0} distance={13} decay={2} />
        <mesh><sphereGeometry args={[0.08, 12, 12]} /><meshBasicMaterial color="#ffa84d" /></mesh>
      </group>

      <CoastalMoistureSurfacePass />
      <CoastalAtmosphereParticles />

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
        floorTextures={mainFloorTextures}
        roughness={0.8}
        isFloor={true}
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

