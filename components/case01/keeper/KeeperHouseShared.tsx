"use client";
import "@/lib/case01/assetUrlResolver";
import React, { useMemo } from "react";
import * as THREE from "three";
import { getSharedTexture, SharedTextureOptions } from "@/lib/sharedTextureCache";
import { applyFloorWaterloggingShader } from "../KeeperWaterlogging";


export function getCappedTexture(
  url: string,
  options?: SharedTextureOptions
): THREE.Texture {
  return getSharedTexture(url, {
    maxDimension: 1024,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    ...options,
  });
}

export function useCappedTexture<T extends string | string[] | Record<string, string>>(
  input: T,
  onLoad?: (textures: any) => void
): any {
  return useMemo(() => {
    if (typeof input === "string") {
      const tex = getCappedTexture(input);
      if (onLoad) onLoad(tex);
      return tex;
    }
    if (Array.isArray(input)) {
      const list = input.map((url) => getCappedTexture(url));
      if (onLoad) onLoad(list);
      return list;
    }
    const result: Record<string, THREE.Texture> = {};
    for (const [key, url] of Object.entries(input)) {
      result[key] = getCappedTexture(url);
    }
    if (onLoad) onLoad(result);
    return result;
  }, [input, onLoad]);
}

export const STAIRS_FBX_PATH = "/objects/case01/stairs.fbx";

export const OLD_FIREPLACE_GLB_PATH = "/objects/case01/keeper_house_appliances/old_fireplace/old_fireplace.glb";

export const FIREPLACE_ROCK_TEXTURES = {
  albedo: "/objects/case01/keeper_house_appliances/fireplace_rock/textures/rock_3_diff_1k.jpg",
  normal: "/objects/case01/keeper_house_appliances/fireplace_rock/textures/rock_3_nor_gl_1k.jpg",
  roughness: "/objects/case01/keeper_house_appliances/fireplace_rock/textures/rock_3_rough_1k.jpg",
};

export const PARLOR_SOFA_GLB_PATH = "/objects/case01/keeper_house_furniture/parlor_sofa/torn_old_sofa.glb";

export const PARLOR_RUG_FBX_PATH = "/objects/case01/keeper_house_furniture/parlor_rug/rug.FBX";
export const PARLOR_RUG_TEXTURE_PATH = "/objects/case01/keeper_house_furniture/parlor_rug/RUS08_GRYBL.jpg";

export const PARLOR_TABLE_CHAIR_FBX_PATH = "/objects/case01/keeper_house_furniture/parlor_table_chair/Table_and_Chair.fbx";

export const PARLOR_TABLE_CHAIR_TEXTURES = {
  tableColor: "/objects/case01/keeper_house_furniture/parlor_table_chair/Table_BaseColor.png",
  tableNormal: "/objects/case01/keeper_house_furniture/parlor_table_chair/Table_Normal_GL.png",
  tableRoughness: "/objects/case01/keeper_house_furniture/parlor_table_chair/Table_Roughness.png",
  tableAO: "/objects/case01/keeper_house_furniture/parlor_table_chair/Table_AO.png",
  chairColor: "/objects/case01/keeper_house_furniture/parlor_table_chair/Chair_BaseColor.png",
  chairNormal: "/objects/case01/keeper_house_furniture/parlor_table_chair/Chair_Normal_GL.png",
  chairRoughness: "/objects/case01/keeper_house_furniture/parlor_table_chair/Chair_Roughness.png",
  chairAO: "/objects/case01/keeper_house_furniture/parlor_table_chair/Chair_AO.png",
};

export const OLD_DRESSING_TABLE_FBX_PATH = "/objects/case01/keeper_house_furniture/old_dressing_table/ODT.fbx";

export const SMALL_BEDROOM_DRESSER_FBX_PATH = "/objects/case01/keeper_house_furniture/small_bedroom_dresser/dresser.fbx";

export const FOYER_SIDE_TABLE_FBX_PATH = "/objects/case01/keeper_house_furniture/foyer_side_table/old_table.FBX";

export const FOYER_SIDE_TABLE_TEXTURES = {
  color1001: "/objects/case01/keeper_house_furniture/foyer_side_table/1_1001_BaseColor.png",
  normal1001: "/objects/case01/keeper_house_furniture/foyer_side_table/1_1001_Normal.jpg",
  roughness1001: "/objects/case01/keeper_house_furniture/foyer_side_table/1_1001_Roughness.jpg",
  color1002: "/objects/case01/keeper_house_furniture/foyer_side_table/1_1002_BaseColor.png",
  normal1002: "/objects/case01/keeper_house_furniture/foyer_side_table/1_1002_Normal.jpg",
  roughness1002: "/objects/case01/keeper_house_furniture/foyer_side_table/1_1002_Roughness.jpg",
};

export const SMALL_BEDROOM_DRESSER_TEXTURES = {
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

export const OLD_DRESSING_TABLE_TEXTURES = {
  color: "/objects/case01/keeper_house_furniture/old_dressing_table/ODT_color.png",
  normal: "/objects/case01/keeper_house_furniture/old_dressing_table/ODT_nrm.png",
  ao: "/objects/case01/keeper_house_furniture/old_dressing_table/ODT_ao.png",
  gloss: "/objects/case01/keeper_house_furniture/old_dressing_table/ODT_gloss.png",
  specular: "/objects/case01/keeper_house_furniture/old_dressing_table/ODT_spec_color.png",
  mirrorColor: "/objects/case01/keeper_house_furniture/old_dressing_table/ODT_Mirror_color.png",
  mirrorGloss: "/objects/case01/keeper_house_furniture/old_dressing_table/ODT_Mirror_gloss.png",
  mirrorSpecular: "/objects/case01/keeper_house_furniture/old_dressing_table/ODT_Mirror_spec.png",
};

export const OLD_BED_FBX_PATH = "/objects/case01/keeper_house_furniture/old_bed/Old_bed.fbx";

export const OLD_BED_TEXTURES = {
  color: "/objects/case01/keeper_house_furniture/old_bed/Old_bed_Dif.png",
  normal: "/objects/case01/keeper_house_furniture/old_bed/Old_bed_Norm.png",
  gloss: "/objects/case01/keeper_house_furniture/old_bed/Old_bed_Gloss.png",
  specular: "/objects/case01/keeper_house_furniture/old_bed/Old_bed_Spec.png",
};

export const OLD_REFRIGERATOR_FBX_PATH = "/objects/case01/keeper_house_appliances/old_refrigerator/O_R.fbx";

export const SMALL_OLD_RUSTED_OVEN_GLB_PATH = "/objects/case01/keeper_house_appliances/old_rusted_oven/small_old_rusted_oven.glb";

export const OLD_KITCHEN_CABINETS_GLB_PATH = "/objects/case01/keeper_house_furniture/old_kitchen_cabinets/old_kitchen_cabinets.glb";
export const KITCHEN_SINK_GLB_PATH = "/objects/case01/keeper_house_furniture/old_kitchen_cabinets/sink.glb";

export const FANGHUA_CABINET_FBX_PATH =
  "/objects/case01/keeper_house_furniture/fanghua_cabinet/FangHua_Cabinet.fbx";

export const FANGHUA_CABINET_TEXTURES = {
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

export const KITCHEN_DOOR_GLB_PATH = "/objects/case01/keeper_house_doors/old_wooden_door.glb";

export const DOUBLE_DOOR_FRAME_GLB_PATH = "/objects/case01/keeper_house_millwork/double_door_frame.glb";

export const WALLPAPER_ALBEDO = "/objects/case01/keeper_house_wallpaper/wallpaper_6_diffuse.jpg";
export const WALLPAPER_NORMAL = "/objects/case01/keeper_house_wallpaper/wallpaper_6_normal.jpg";
export const WALLPAPER_ROUGHNESS = "/objects/case01/keeper_house_wallpaper/wallpaper_6_specular.jpg";
export const WALLPAPER_AO = "/objects/case01/keeper_house_wallpaper/wallpaper_6_ao.jpg";
export const KITCHEN_AGED_WALL_ALBEDO = "/objects/case01/keeper_house_wallpaper/kitchen_aged_wall_diffuse.jpg";
// One continuous glass surface texture for the entire window.
// Using a single source avoids each pane becoming its own stretched photograph.
export const PARLOR_GLASS_TEXTURE =
  "/objects/case01/keeper_house_glass/Texturelabs_Glass_131M.jpg";
export const PARLOR_GLASS_SOURCE_ASPECT = 1920 / 1281;
export const DARK_WOOD_NORMAL = "/objects/case01/keeper_house_window_trim/1K-old_wood_2_normal.png";
export const DARK_WOOD_ROUGHNESS = "/objects/case01/keeper_house_window_trim/1K-old_wood_2_roughness.png";
export const DARK_WOOD_AO = "/objects/case01/keeper_house_window_trim/1K-old_wood_2_ambientocclusion.png";
export const WINDOW_DOOR_WOOD_ALBEDO = "/objects/case01/keeper_house_window_trim/Texturelabs_Wood_148M.jpg";

export const CEILING_ALBEDO = "/objects/case01/keeper_house_ceiling/AlbedoMap_2048x2048_ThiagoCarneiro.com.png";
export const CEILING_NORMAL = "/objects/case01/keeper_house_ceiling/NormalMap_2048x2048_ThiagoCarneiro.com.png";
export const CEILING_ROUGHNESS = "/objects/case01/keeper_house_ceiling/RoughnessMap_2048x2048_ThiagoCarneiro.com.png";
export const CEILING_AO = "/objects/case01/keeper_house_ceiling/AOMap_2048x2048_ThiagoCarneiro.com.png";


// Shared physical-space wood material for the parlor window and door frames.
// Texturelabs Wood 148M is authored as a wide, horizontal-grain photograph.
// We map it in world space so every trim element uses the same real-world
// texture density instead of resetting the texture scale to each mesh's UVs.
// On vertical faces the grain runs vertically; on horizontal faces it runs
// along the surface length.
export function makePhysicalWoodMaterial(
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

export const MAIN_FLOOR_ALBEDO = "/objects/case01/keeper_house_floor/woodplank_39_BaseColor-1K.png";
export const MAIN_FLOOR_NORMAL = "/objects/case01/keeper_house_floor/woodplank_39_Normal-1K.png";
export const MAIN_FLOOR_ROUGHNESS = "/objects/case01/keeper_house_floor/woodplank_39_Roughness-1K.png";
export const MAIN_FLOOR_AO = "/objects/case01/keeper_house_floor/woodplank_39_AmbientOcclusion-1K.png";

export const KITCHEN_FLOOR_ALBEDO = "/objects/case01/keeper_house_floor/worn_tile_floor/worn_tile_floor_diff_1k.jpg";
export const KITCHEN_FLOOR_NORMAL = "/objects/case01/keeper_house_floor/worn_tile_floor/worn_tile_floor_nor_gl_1k.jpg";
export const KITCHEN_FLOOR_ARM = "/objects/case01/keeper_house_floor/worn_tile_floor/worn_tile_floor_arm_1k.jpg";

export const ATTIC_FLOOR_ALBEDO = "/objects/case01/keeper_house_floor/narrow-floorboards1-albedo.png";
export const ATTIC_FLOOR_NORMAL = "/objects/case01/keeper_house_floor/narrow-floorboards1-normal-ogl.png";
export const ATTIC_FLOOR_ROUGHNESS = "/objects/case01/keeper_house_floor/narrow-floorboards1-roughness.png";
export const ATTIC_FLOOR_AO = "/objects/case01/keeper_house_floor/narrow-floorboards1-ao.png";



// ========================================================
// 1. MATERIAL PALETTE (Authentic Victorian Architectural Interior)
// ========================================================
export const PALETTE = {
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

export interface ArchitecturalBoxProps {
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

export const SHARED_UNIT_BOX_GEO = new THREE.BoxGeometry(1, 1, 1);
export const architecturalMaterialCache = new Map<string, THREE.Material>();
export const architecturalFloorMaterialCache = new Map<string, THREE.MeshPhysicalMaterial>();
export const architecturalCeilingMaterialCache = new Map<string, THREE.MeshStandardMaterial>();

export function getArchitecturalMaterial(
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

export function applyKeeperPOMToMaterial(material: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial) {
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
