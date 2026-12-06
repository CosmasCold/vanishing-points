import * as THREE from "three";
import { applyArchiveWoodFinish } from "../room/ArchiveWoodFinish";
import { getSharedTexture } from "@/lib/sharedTextureCache";

const linear = (hex: string) => {
  const c = new THREE.Color(hex);
  return `vec3(${c.r.toFixed(6)}, ${c.g.toFixed(6)}, ${c.b.toFixed(6)})`;
};
const walnutMaterials = new WeakSet<THREE.Material>();

/** Tone-map the scanned colour, not the lighting. Luminance retains grain,
 * stains and wear; the small original chroma contribution retains natural hue variation. */
export function neutralWoodSample(
  sample: string,
  target: string,
  lumaRef = 0.045,
  gamma = 0.48,
  chromaMix = 0.08,
): string {
  return `
    float woodLuma = max(dot(${sample}.rgb, vec3(0.2126, 0.7152, 0.0722)), 0.001);
    vec3 woodChroma = clamp(${sample}.rgb / woodLuma, vec3(0.70), vec3(1.30));
    ${sample}.rgb = ${linear(target)} * clamp(pow(woodLuma / ${lumaRef.toFixed(4)}, ${gamma.toFixed(2)}), 0.42, 1.48)
      * mix(vec3(1.0), woodChroma, ${chromaMix.toFixed(2)});
  `;
}

let sharedCorridorWainscotMaterial: THREE.MeshPhysicalMaterial | null = null;

/**
 * Shared world-space triplanar wainscoting material used identically by both the
 * Archive Corridor Network and the Records Room.
 */
export function getCorridorWainscotMaterial(
  tileWidth = 1.0,
  tileHeight = 1.2,
): THREE.MeshStandardMaterial {
  if (sharedCorridorWainscotMaterial) return sharedCorridorWainscotMaterial;

  const diff = getSharedTexture("/textures/archive/wooden-panels/wooden_panels_diff_1k.jpg", {
    colorSpace: THREE.SRGBColorSpace,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    anisotropy: 8,
  });
  const arm = getSharedTexture("/textures/archive/wooden-panels/wooden_panels_arm_1k.jpg", {
    colorSpace: THREE.NoColorSpace,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    anisotropy: 8,
  });
  const nor = getSharedTexture("/textures/archive/wooden-panels/wooden_panels_nor_gl_1k.jpg", {
    colorSpace: THREE.NoColorSpace,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    anisotropy: 8,
  });

  const material = new THREE.MeshPhysicalMaterial({
    map: diff,
    roughnessMap: arm,
    aoMap: arm,
    aoMapIntensity: 1.0,
    normalMap: nor,
    normalScale: new THREE.Vector2(0.48, 0.48),
    // Deep archival walnut: the scan supplies grain, wear and panel relief, the
    // shader retones its luminance into a quiet espresso-umber range.
    roughness: 0.42,
    metalness: 0.0,
    color: new THREE.Color("#ffffff"),
  });
  material.name = "archive-corridor-wainscot";
  material.userData = { isArchitecturalMaterial: true, preventSanitization: true };
  // Dry, old shellac on broad vertical fields: the sheen belongs to the moulded
  // edges, not to every square metre of panel.
  applyArchiveWoodFinish(material, "panel", "corridor-wainscot");
  sharedCorridorWainscotMaterial = material;
  return applyCorridorWainscotResponse(material, tileWidth, tileHeight);
}

/** Preserve the authored scan mapping/patina on derived material instances. */
export function applyCorridorWainscotResponse(material: THREE.MeshStandardMaterial, tileWidth = 1.0, tileHeight = 1.2) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
      varying vec3 vWainscotWorldPosition;
      varying vec3 vWainscotWorldNormal;`,
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <beginnormal_vertex>",
      `#include <beginnormal_vertex>
      vWainscotWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`,
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <worldpos_vertex>",
      `#include <worldpos_vertex>
      vWainscotWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
      varying vec3 vWainscotWorldPosition;
      varying vec3 vWainscotWorldNormal;
      vec2 computeWainscotWorldUv(vec3 worldPos, vec3 worldNorm, vec2 tileSize) {
        vec3 absNorm = abs(worldNorm);
        float u;
        float v;
        if (absNorm.y > 0.7) {
          if (worldPos.x < 20.44) {
            u = worldPos.x;
            v = worldPos.z;
          } else {
            u = worldPos.z;
            v = worldPos.x;
          }
        } else if (absNorm.x >= absNorm.z) {
          u = worldNorm.x > 0.0 ? worldPos.z : -worldPos.z;
          v = worldPos.y;
        } else {
          u = worldNorm.z > 0.0 ? -worldPos.x : worldPos.x;
          v = worldPos.y;
        }
        return vec2(u / tileSize.x, v / tileSize.y);
      }`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `#ifdef USE_MAP
      vec3 wNorm = normalize(vWainscotWorldNormal);
      vec2 wainscotUv = computeWainscotWorldUv(vWainscotWorldPosition, wNorm, vec2(${tileWidth.toFixed(2)}, ${tileHeight.toFixed(2)}));
      vec4 sampledDiffuseColor = texture2D( map, wainscotUv );
      #ifdef DECODE_VIDEO_TEXTURE
      sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
      #endif
      float floorDist = clamp(vWainscotWorldPosition.y, 0.0, 1.0);
      float baseScuffMask = (1.0 - smoothstep(0.02, 0.18, floorDist));
      float baseScuffNoise = sin(vWainscotWorldPosition.x * 14.3 + vWainscotWorldPosition.z * 11.7) * 0.5 + 0.5;
      vec3 scuffTint = mix(vec3(1.0), vec3(0.92, 0.90, 0.85), baseScuffMask * baseScuffNoise * 0.45);
      sampledDiffuseColor.rgb *= scuffTint;
      ${neutralWoodSample("sampledDiffuseColor", "#372820", 0.05, 0.5, 0.07)}
      diffuseColor *= sampledDiffuseColor;
      #endif`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_maps>",
      `#ifdef USE_NORMALMAP_TANGENTSPACE
      vec3 wNormN = normalize(vWainscotWorldNormal);
      vec2 wainscotNormUv = computeWainscotWorldUv(vWainscotWorldPosition, wNormN, vec2(${tileWidth.toFixed(2)}, ${tileHeight.toFixed(2)}));
      vec3 mapN = texture2D( normalMap, wainscotNormUv ).xyz * 2.0 - 1.0;
      #if defined( USE_PACKED_NORMALMAP )
      mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
      #endif
      mapN.xy *= normalScale;
      #ifndef USE_TANGENT
      tbn = getTangentFrame( - vViewPosition, normal, wainscotNormUv );
      #endif
      normal = normalize( tbn * mapN );
      #elif defined( USE_BUMPMAP )
      normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
      #endif`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `float roughnessFactor = roughness;
      #ifdef USE_ROUGHNESSMAP
      vec3 wNormR = normalize(vWainscotWorldNormal);
      vec2 wainscotRoughUv = computeWainscotWorldUv(vWainscotWorldPosition, wNormR, vec2(${tileWidth.toFixed(2)}, ${tileHeight.toFixed(2)}));
      vec4 texelRoughness = texture2D( roughnessMap, wainscotRoughUv );
      roughnessFactor *= texelRoughness.g;
      // Duller satin than the doors; never glossy.
      roughnessFactor = clamp( roughnessFactor, 0.36, 0.52 );
      #endif`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <aomap_fragment>",
      `#ifdef USE_AOMAP
      vec3 wNormAO = normalize(vWainscotWorldNormal);
      vec2 wainscotAoUv = computeWainscotWorldUv(vWainscotWorldPosition, wNormAO, vec2(${tileWidth.toFixed(2)}, ${tileHeight.toFixed(2)}));
      float ambientOcclusion = ( texture2D( aoMap, wainscotAoUv ).r - 1.0 ) * aoMapIntensity + 1.0;
      reflectedLight.indirectDiffuse *= ambientOcclusion;
      #endif`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "material.roughness += geometryRoughness;",
      `#if defined( USE_NORMALMAP ) || defined( USE_CLEARCOAT_NORMALMAP )
      vec3 dNdx = dFdx( normal );
      vec3 dNdy = dFdy( normal );
      geometryRoughness = max( geometryRoughness, clamp( 0.35 * sqrt( dot( dNdx, dNdx ) + dot( dNdy, dNdy ) ), 0.0, 0.22 ) );
      #endif
      material.roughness += geometryRoughness;`,
    );
  };
  material.customProgramCacheKey = () => "archive-corridor-wainscot-smoked-oak-v6";
  return material;
}

export function applyCorridorWalnut(
  material: THREE.Material,
  targetHex = "#44362D",
  roughness = 0.9,
  roughnessFloor = 0.48,
  lumaRef = 0.045,
): void {
  if (!(material instanceof THREE.MeshStandardMaterial)) return;
  if (!material.map && material.metalness >= 0.5) return; // Untextured brass hardware is not wood.
  if (walnutMaterials.has(material)) return;
  walnutMaterials.add(material);
  material.color.set(material.map ? "#ffffff" : targetHex);
  material.roughness = roughness;
  material.userData = { ...material.userData, preventSanitization: true, isArchitecturalMaterial: true };
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <metalnessmap_fragment>",
      `#include <metalnessmap_fragment>
      #ifdef USE_MAP
      // Packed metalness distinguishes the hardware inside the same atlas.
      float woodMask = 1.0;
      #ifdef USE_METALNESSMAP
      woodMask = 1.0 - smoothstep(0.25, 0.7, metalnessFactor);
      #endif
      vec4 walnutSample = sampledDiffuseColor;
      ${neutralWoodSample("walnutSample", targetHex, lumaRef)}
      diffuseColor.rgb = mix(diffuseColor.rgb, walnutSample.rgb, woodMask);
      #endif`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
      roughnessFactor = max(roughnessFactor, ${roughnessFloor.toFixed(2)});`
    );
  };
  material.customProgramCacheKey = () => `archive-neutral-walnut-scan-v3:${targetHex}:${roughnessFloor.toFixed(2)}:${lumaRef.toFixed(3)}`;
  material.needsUpdate = true;
}

export const ARCHIVE_COOL_AMBIENT_COLOR = "#E8C58D";
export const ARCHIVE_COOL_AMBIENT_INTENSITY = 0.28;

const coolAmbientExcludedMaterials = new WeakSet<THREE.Material>();

/**
 * Cancels out the global archive-cool-readability-ambient contribution on
 * stairwell receivers so the stairwell remains unaffected without toggling lights.
 */
export function excludeArchiveCoolAmbient(
  material: THREE.Material,
  colorHex = ARCHIVE_COOL_AMBIENT_COLOR,
  intensity = ARCHIVE_COOL_AMBIENT_INTENSITY,
): void {
  if (coolAmbientExcludedMaterials.has(material)) return;
  coolAmbientExcludedMaterials.add(material);
  const c = new THREE.Color(colorHex);
  const r = (c.r * intensity).toFixed(6);
  const g = (c.g * intensity).toFixed(6);
  const b = (c.b * intensity).toFixed(6);
  const previousCompile = material.onBeforeCompile;
  const previousKey = typeof material.customProgramCacheKey === "function"
    ? material.customProgramCacheKey.bind(material)
    : () => "";
  material.onBeforeCompile = (shader, renderer) => {
    previousCompile.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <lights_fragment_maps>",
      `irradiance = max(vec3(0.0), irradiance - vec3(${r}, ${g}, ${b}));
      #include <lights_fragment_maps>`,
    );
  };
  material.customProgramCacheKey = () => `${previousKey()}:no-cool-ambient-v1`;
}

export function createDirtyCarpetMaterial(): THREE.MeshStandardMaterial {
  const load = (file: string, colorSpace: THREE.ColorSpace) => getSharedTexture(
    `/textures/archive/dirty-carpet/textures/${file}`, {
      colorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping,
      anisotropy: 8, minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter, generateMipmaps: true,
    }
  );
  const arm = load("dirty_carpet_arm_2k.jpg", THREE.NoColorSpace);
  // ARM: red AO, green roughness, blue metallic (unused: carpet is dielectric).
  const material = new THREE.MeshStandardMaterial({
    name: "archive-corridor-dirty-carpet",
    map: load("dirty_carpet_diff_2k.jpg", THREE.SRGBColorSpace),
    normalMap: load("dirty_carpet_nor_gl_2k.jpg", THREE.NoColorSpace),
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: arm, aoMap: arm, aoMapIntensity: 0.65,
    roughness: 1, metalness: 0, envMapIntensity: 0.35,
    color: "#ffffff",
  });
  material.userData = { isArchitecturalMaterial: true, preventSanitization: true, archiveTextile: true, archiveScannedWear: true };
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>
      attribute float crossDist;
      attribute float endDist;
      varying vec2 vCarpetEdge;
    `).replace("#include <begin_vertex>", `#include <begin_vertex>
      vCarpetEdge = vec2(crossDist, endDist);`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
      varying vec2 vCarpetEdge;`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
      #ifdef USE_MAP
      float yarn = max(dot(sampledDiffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)), 0.001);
      // Preserve photographic contrast instead of multiplying dark scan by dark paint.
      float yarnRelief = clamp(pow(yarn / 0.032, 0.85), 0.14, 2.4);
      float edgeDistance = min(0.68 - abs(vCarpetEdge.x), vCarpetEdge.y);
      // Boundary follows scanned fibers, so binding shares the same worn pile.
      float binding = 1.0 - smoothstep(0.035, 0.043, edgeDistance + (yarn - 0.032) * 0.012);
      vec3 field = mix(${linear("#1B1110")}, ${linear("#281816")}, clamp(yarn * 2.0, 0.0, 0.38));
      vec3 tobacco = mix(${linear("#4E331F")}, ${linear("#66472E")}, clamp(yarn - 0.1, 0.0, 0.18));
      diffuseColor.rgb = mix(field, tobacco, binding) * yarnRelief;
      #endif`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
      roughnessFactor = max(0.82, roughnessFactor);`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_maps>", `vec3 carpetBaseNormal = normal;
      #include <normal_fragment_maps>
      float traffic = 1.0 - smoothstep(0.12, 0.48, abs(vCarpetEdge.x));
      normal = normalize(mix(normal, carpetBaseNormal, traffic * 0.18));`);
  };
  material.customProgramCacheKey = () => "archive-dirty-carpet-pbr-binding-v1";
  return material;
}

export interface PlasteredWallMaterialOptions {
  name: string;
  targetHex: string;
  keySuffix: string;
  tileSize?: number;
  roughness?: number;
  normalScale?: number;
  doubleSide?: boolean;
}

/**
 * Creates a room-toned plastered wall material backed by the 2K
 * `plastered_wall_2k` PBR texture set with world-space triplanar UVs so
 * adjacent wall segments share consistent texel density without seams.
 */
export function createPlasteredWallMaterial({
  name,
  targetHex,
  keySuffix,
  tileSize = 1.6,
  roughness = 0.92,
  normalScale = 0.42,
  doubleSide = false,
}: PlasteredWallMaterialOptions): THREE.MeshStandardMaterial {
  const load = (file: string, colorSpace: THREE.ColorSpace) =>
    getSharedTexture(`/textures/archive/plastered-wall-2k/textures/${file}`, {
      colorSpace,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      anisotropy: 8,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      generateMipmaps: true,
    });

  const arm = load("plastered_wall_arm_2k.jpg", THREE.NoColorSpace);
  const material = new THREE.MeshStandardMaterial({
    name,
    map: load("plastered_wall_diff_2k.jpg", THREE.SRGBColorSpace),
    normalMap: load("plastered_wall_nor_gl_2k.jpg", THREE.NoColorSpace),
    normalScale: new THREE.Vector2(normalScale, normalScale),
    roughnessMap: arm,
    roughness,
    metalness: 0.0,
    envMapIntensity: 0.45,
    color: new THREE.Color("#ffffff"),
    ...(doubleSide ? { side: THREE.DoubleSide } : {}),
  });
  material.userData = { isArchitecturalMaterial: true, preventSanitization: true };

  return applyPlasteredWallResponse(material, { targetHex, keySuffix, tileSize });
}

/** Reapply the authored surface response to an exported native PBR material.
 * Texture ownership remains with the caller; production uses the same hook. */
export function applyPlasteredWallResponse(material: THREE.MeshStandardMaterial, {
  targetHex, keySuffix, tileSize = 1.6,
}: { targetHex: string; keySuffix: string; tileSize?: number }) {

  const tileLiteral = tileSize.toFixed(2);
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vPlasterWorldPosition;
        varying vec3 vPlasterWorldNormal;`,
      )
      .replace(
        "#include <beginnormal_vertex>",
        `#include <beginnormal_vertex>
        vPlasterWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`,
      )
      .replace(
        "#include <worldpos_vertex>",
        `#include <worldpos_vertex>
        vPlasterWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vPlasterWorldPosition;
        varying vec3 vPlasterWorldNormal;

        vec2 computePlasterWorldUv(vec3 worldPos, vec3 worldNorm, float tileSize) {
          vec3 absNorm = abs(worldNorm);
          if (absNorm.y > 0.7) {
            return worldPos.xz / tileSize;
          }
          float u = absNorm.x > absNorm.z
            ? (worldNorm.x > 0.0 ? -worldPos.z : worldPos.z)
            : (worldNorm.z > 0.0 ? worldPos.x : -worldPos.x);
          return vec2(u, worldPos.y) / tileSize;
        }

        float plasterHash(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        float plasterNoise(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(
              mix(plasterHash(i + vec3(0, 0, 0)), plasterHash(i + vec3(1, 0, 0)), f.x),
              mix(plasterHash(i + vec3(0, 1, 0)), plasterHash(i + vec3(1, 1, 0)), f.x),
              f.y
            ),
            mix(
              mix(plasterHash(i + vec3(0, 0, 1)), plasterHash(i + vec3(1, 0, 1)), f.x),
              mix(plasterHash(i + vec3(0, 1, 1)), plasterHash(i + vec3(1, 1, 1)), f.x),
              f.y
            ),
            f.z
          );
        }`,
      )
      .replace(
        "#include <map_fragment>",
        `#ifdef USE_MAP
        vec3 pNorm = normalize(vPlasterWorldNormal);
        vec2 pUv = computePlasterWorldUv(vPlasterWorldPosition, pNorm, ${tileLiteral});
        vec4 sampledDiffuseColor = texture2D(map, pUv);
        #ifdef DECODE_VIDEO_TEXTURE
        sampledDiffuseColor = sRGBTransferEOTF(sampledDiffuseColor);
        #endif
        float plasterLuma = max(dot(sampledDiffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)), 0.001);
        float plasterRelief = clamp(pow(plasterLuma / 0.36, 0.78), 0.55, 1.38);
        vec3 plasterChroma = clamp(sampledDiffuseColor.rgb / plasterLuma, vec3(0.84), vec3(1.16));
        float broadMottle = (plasterNoise(vPlasterWorldPosition * 0.45) - 0.5) * 0.10;
        float lowerWear = (1.0 - smoothstep(0.10, 0.85, vPlasterWorldPosition.y)) * 0.05;
        float patina = clamp(1.0 + broadMottle - lowerWear, 0.86, 1.08);
        #ifdef USE_ROUGHNESSMAP
        float microAo = mix(1.0, texture2D(roughnessMap, pUv).r, 0.30);
        #else
        float microAo = 1.0;
        #endif
        diffuseColor.rgb = ${linear(targetHex)} * plasterRelief * mix(vec3(1.0), plasterChroma, 0.18) * patina * microAo;
        #endif`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#ifdef USE_NORMALMAP_TANGENTSPACE
        vec3 pNormN = normalize(vPlasterWorldNormal);
        vec2 pNormUv = computePlasterWorldUv(vPlasterWorldPosition, pNormN, ${tileLiteral});
        vec3 mapN = texture2D(normalMap, pNormUv).xyz * 2.0 - 1.0;
        #if defined(USE_PACKED_NORMALMAP)
        mapN = vec3(mapN.xy, sqrt(saturate(1.0 - dot(mapN.xy, mapN.xy))));
        #endif
        mapN.xy *= normalScale;
        #ifndef USE_TANGENT
        tbn = getTangentFrame(-vViewPosition, normal, pNormUv);
        #endif
        normal = normalize(tbn * mapN);
        #elif defined(USE_BUMPMAP)
        normal = perturbNormalArb(-vViewPosition, normal, dHdxy_fwd(), faceDirection);
        #endif`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `float roughnessFactor = roughness;
        #ifdef USE_ROUGHNESSMAP
        vec3 pNormR = normalize(vPlasterWorldNormal);
        vec2 pRoughUv = computePlasterWorldUv(vPlasterWorldPosition, pNormR, ${tileLiteral});
        vec4 texelRoughness = texture2D(roughnessMap, pRoughUv);
        roughnessFactor *= texelRoughness.g;
        #endif`,
      );
  };
  material.customProgramCacheKey = () => `archive-plastered-wall-2k-v1:${keySuffix}`;
  return material;
}

/** Concrete tile size shared by every stairwell wall; the geometry bakes
 * staircase-local planar UVs in metres against this tile. */
export const STAIR_CONCRETE_TILE_METRES = 2.4;

let sharedStairwellConcreteMaterial: THREE.MeshStandardMaterial | null = null;

/**
 * The single concrete material for the whole vertical stairwell system: shaft
 * walls, storey closures and the stairwell face of the corridor separating
 * wall all sample the same damaged-concrete set. Geometry is responsible for
 * planarity (see `applyStairConcreteWorldUVs`), so the material transform stays
 * 1:1 and every wall shares one texel density and one shader program.
 */
export function getStairwellConcreteMaterial(): THREE.MeshStandardMaterial {
  if (sharedStairwellConcreteMaterial) return sharedStairwellConcreteMaterial;

  const load = (file: string, colorSpace: THREE.ColorSpace) =>
    getSharedTexture(`/textures/case03/${file}`, {
      colorSpace,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      anisotropy: 8,
    });
  // ARM map: R ambient occlusion, G roughness, B metalness. One texture feeds
  // all three slots so each channel is read by the shader slot that owns it.
  const albedo = load("concrete_floor_damaged_01_diff_2k.jpg", THREE.SRGBColorSpace);
  const albedoNormal = load("concrete_floor_damaged_01_nor_gl_2k.jpg", THREE.NoColorSpace);
  const arm = load("concrete_floor_damaged_01_arm_2k.jpg", THREE.NoColorSpace);

  const material = new THREE.MeshStandardMaterial({
    color: "#a2a4a0",
    map: albedo,
    normalMap: albedoNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: arm,
    metalnessMap: arm,
    aoMap: arm,
    aoMapIntensity: 0.65,
    roughness: 1.0,
    metalness: 0.0,
    envMapIntensity: 0.4,
  });
  material.name = "archive-stairwell-concrete";
  material.userData = { isArchitecturalMaterial: true, preventSanitization: true };
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
      varying vec3 vStairPlasterWorldPos;`,
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <worldpos_vertex>",
      `#include <worldpos_vertex>
      vStairPlasterWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
      varying vec3 vStairPlasterWorldPos;`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      // Sheltered shaft corners collect damp grime and lose light; keep this
      // subtle so the concrete relief and albedo stay readable.
      float cornerMaskX = smoothstep(0.85, 1.10, abs(vStairPlasterWorldPos.x));
      float cornerMaskZ = max(smoothstep(0.40, 0.05, vStairPlasterWorldPos.z), smoothstep(5.08, 5.48, vStairPlasterWorldPos.z));
      float inCorner = cornerMaskX * cornerMaskZ;
      float striation = sin(vStairPlasterWorldPos.y * 6.28318) * 0.5 + 0.5;
      striation = striation * 0.6 + sin(vStairPlasterWorldPos.y * 24.0) * 0.4;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.62, 0.60, 0.56), inCorner * striation * 0.30);`,
    );
  };
  material.customProgramCacheKey = () => "archive-stairwell-concrete-damaged-v1";
  excludeArchiveCoolAmbient(material);

  sharedStairwellConcreteMaterial = material;
  return material;
}

