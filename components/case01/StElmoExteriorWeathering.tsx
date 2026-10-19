

"use client";

import { useEffect, useRef, useCallback } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";

/**
 * ST. ELMO GLOBAL DOWNPOUR & WEATHERING PASS
 *
 * Implements the Oregon downpour condensation pass:
 * - Traverses all exterior meshes across the station grounds
 * - Applies hard, wet reflections (roughness: 0.10 - 0.18)
 * - Imparts organic oily sheen (metalness: 0.12 - 0.16)
 * - Deep absorptive water saturation & darkening (color multiplier: 0.40 - 0.45)
 * - Drenches Keeper's House timber siding & shingles, Lighthouse plaster tower, and forest shed
 * - Sea-salt rust override for railings, pipes, and metal hardware (matte rust contrasting against wet glossy metal)
 * - Vertex wind sway displacement for foliage and canopies
 * - Strict exclusions: interior rooms, parlor wallpaper, flashlight cone, sky, and ocean.
 */

const WIND_LAYER_MARKER = "ST_ELMO_EXTERIOR_WIND_LAYER";

/**
 * Shared uniform dictionary synchronized across all visual materials
 * and customDepthMaterials in the scene.
 */
export const sharedWindUniforms = {
  uTime: { value: 0 },
  uWindSpeed: { value: 0.85 },
  uWindStrength: { value: 0.15 },
  uExteriorWindTime: { value: 0 },
};

export function applyExteriorWindToMaterial(
  material: THREE.Material,
  swayStrength = 0.08
) {
  if (material.userData.stElmoWindApplied) return;
  material.userData.stElmoWindApplied = true;

  const isUnderstory = Boolean(material.userData.stElmoUnderstoryFoliage);
  const isDepthMaterial = material instanceof THREE.MeshDepthMaterial;
  const originalOnBeforeCompile = material.onBeforeCompile;
  const originalCacheKey = material.customProgramCacheKey;

  material.customProgramCacheKey = () => {
    const prev = originalCacheKey ? originalCacheKey.call(material) : "";
    return `${prev}|${WIND_LAYER_MARKER}|${isDepthMaterial ? "depth" : "beauty"}|${isUnderstory ? "understory" : "canopy"}|s${swayStrength.toFixed(2)}`;
  };

  material.onBeforeCompile = (shader, renderer) => {
    if (originalOnBeforeCompile) originalOnBeforeCompile.call(material, shader, renderer);
    if (shader.vertexShader.includes(WIND_LAYER_MARKER)) return;

    // UNIFORM SYNCHRONIZATION: Share exact same uniform references
    shader.uniforms.uTime = sharedWindUniforms.uTime;
    shader.uniforms.uExteriorWindTime = sharedWindUniforms.uTime;
    shader.uniforms.uWindSpeed = sharedWindUniforms.uWindSpeed;
    shader.uniforms.uWindStrength = { value: swayStrength };

    shader.vertexShader = shader.vertexShader.replace(
      "void main() {",
      `
      // ${WIND_LAYER_MARKER}
      #ifndef ST_ELMO_TIME_UNIFORM
      #define ST_ELMO_TIME_UNIFORM
      uniform float uTime;
      #endif
      #ifndef ST_ELMO_WINDSPEED_UNIFORM
      #define ST_ELMO_WINDSPEED_UNIFORM
      uniform float uWindSpeed;
      #endif
      #ifndef ST_ELMO_EXTERIOR_WIND_UNIFORMS
      #define ST_ELMO_EXTERIOR_WIND_UNIFORMS
      uniform float uExteriorWindTime;
      uniform float uWindStrength;
      #endif
      void main() {
      `
    );

    const windSnippet = isUnderstory
      ? `
        // Ferns & Understory Bushes: Strong directional lean with subtle flutter, firmly anchored base
        #ifdef USE_UV
          float baseAnchor = pow(clamp(uv.y, 0.0, 1.0), 2.0);
        #else
          float frondHeight = clamp(position.y, 0.0, 1.4);
          float baseAnchor = pow(smoothstep(0.08, 1.10, frondHeight), 2.0);
        #endif

        // Constant directional lean in the storm wind direction
        float staticLean = 0.062 * baseAnchor;

        // Subtle, low-frequency flutter at frond tips (amplitude 0.05 - 0.08m max)
        float tipFlutter = sin(uTime * 1.5 + dot(wp, vec2(0.08, 0.06)) + position.y * 0.4) * 0.038
                         + sin(uTime * 2.2 + dot(position.xz, vec2(0.7, 0.5))) * 0.022;
        float dynamicDisp = tipFlutter * baseAnchor * clamp(uWindStrength * 2.0, 0.0, 1.0);

        float totalDisp = (staticLean + dynamicDisp) * clamp(uWindStrength * 2.0, 0.4, 1.1);

        transformed.x += stElmoWindDir.x * totalDisp;
        transformed.z += stElmoWindDir.y * totalDisp;
        transformed.y -= abs(totalDisp) * 0.09 * baseAnchor;
      `
      : `
        // Douglas Fir Canopies: Cut amplitude in half (amplitude *= 0.4) and slow frequency (uTime * 0.65)
        float branchHeight = clamp((position.y - 1.8) / 14.0, 0.0, 1.0);
        float branchWeight = pow(branchHeight, 1.4);

        // Deep, heavy storm groan: frequency slowed to uTime * 0.65
        float heavyGroan = sin(uTime * 0.65 + position.y * 0.15 + dot(wp, vec2(0.03, 0.02))) * 0.28;
        // Subtle high-frequency flutter
        float tipFlutter = sin(uTime * 2.0 + dot(position.xyz, vec3(0.4, 0.8, 0.3))) * 0.06;

        float totalDisp = (heavyGroan + tipFlutter) * (uWindStrength * 0.4) * branchWeight;

        transformed.x += stElmoWindDir.x * totalDisp;
        transformed.z += stElmoWindDir.y * totalDisp;
        transformed.y -= abs(totalDisp) * 0.06 * branchWeight;
      `;

    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `
      #include <begin_vertex>
      {
        #if defined( USE_INSTANCING )
          vec4 stElmoWorldInit = modelMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vec4 stElmoWorldInit = modelMatrix * vec4(position, 1.0);
        #endif

        // Dominant stormy coastal gale from the ocean/NW
        vec2 stElmoWindDir = normalize(vec2(-0.707, -0.707));
        vec2 wp = stElmoWorldInit.xz;

        ${windSnippet}
      }
      `
    );

    material.userData.stElmoWindShader = shader;
  };

  material.needsUpdate = true;
}

// Shared static depth material for all rigid meshes (trunks, branches, debris, stumps)
export const sharedStaticDepthMaterial = new THREE.MeshDepthMaterial({
  depthPacking: THREE.RGBADepthPacking,
});

const sharedDepthMaterialCache = new WeakMap<THREE.Material, THREE.MeshDepthMaterial>();

/**
 * Releases the custom depth material owned by a primary visual material.
 * The primary material itself remains the caller's responsibility.
 */
export function releaseSharedDepthMaterial(primaryMat: THREE.Material): void {
  const depthMaterial = sharedDepthMaterialCache.get(primaryMat);
  if (!depthMaterial) return;

  depthMaterial.dispose();
  sharedDepthMaterialCache.delete(primaryMat);
}

/**
 * Retrieves or lazily creates a shared customDepthMaterial for a given visual material.
 * Ensures that hundreds of tree chunks/variants never duplicate shadow depth materials or shader programs.
 */
export function getSharedDepthMaterial(
  primaryMat: THREE.Material,
  options: {
    swayStrength?: number;
    isUnderstory?: boolean;
    alphaTest?: number;
  } = {}
): THREE.MeshDepthMaterial {
  const cached = sharedDepthMaterialCache.get(primaryMat);
  if (cached) return cached;

  const stdMat = primaryMat as THREE.MeshStandardMaterial;
  const mapTexture = stdMat.map ?? null;
  const isAlphaFoliage = Boolean(
    mapTexture &&
      (stdMat.transparent ||
        (stdMat.alphaTest !== undefined && stdMat.alphaTest > 0) ||
        options.alphaTest !== undefined)
  );
  const effectiveAlphaTest = isAlphaFoliage
    ? stdMat.alphaTest > 0
      ? stdMat.alphaTest
      : (options.alphaTest ?? 0.35)
    : 0.0;

  const depthMaterial = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    alphaTest: effectiveAlphaTest,
    map: mapTexture,
    alphaMap: stdMat?.alphaMap ?? null,
    side: stdMat?.side ?? THREE.DoubleSide,
  });

  if (options.isUnderstory) {
    depthMaterial.userData.stElmoUnderstoryFoliage = true;
  }

  // Duplicate wind shader on the shared depth material using the shared uniforms
  applyExteriorWindToMaterial(depthMaterial, options.swayStrength ?? 0.45);

  sharedDepthMaterialCache.set(primaryMat, depthMaterial);
  return depthMaterial;
}

/**
 * Injects wind vertex displacement into both the visual material(s) and creates
 * or binds a synchronized shared customDepthMaterial on the mesh.
 */
export function applyWindAndShadowDepthToMesh(
  mesh: THREE.Mesh | THREE.InstancedMesh,
  options: {
    swayStrength?: number;
    isUnderstory?: boolean;
    alphaTest?: number;
    castShadow?: boolean;
  } = {}
) {
  const {
    swayStrength = 0.45,
    isUnderstory = false,
    castShadow = !isUnderstory,
  } = options;

  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];

  // 1. Apply wind to visual materials
  for (const mat of materials) {
    if (!mat) continue;
    if (isUnderstory) mat.userData.stElmoUnderstoryFoliage = true;
    applyExteriorWindToMaterial(mat, swayStrength);
  }

  // 2. DEPTH MATERIAL INJECTION: Bind cached shared depth material for shadows if castShadow is true
  if (castShadow) {
    const primaryMat = materials[0];
    if (primaryMat) {
      mesh.customDepthMaterial = getSharedDepthMaterial(primaryMat, options);
    } else {
      mesh.customDepthMaterial = sharedStaticDepthMaterial;
    }
    mesh.castShadow = true;
  } else {
    mesh.castShadow = false;
    mesh.customDepthMaterial = undefined;
  }

  return mesh.customDepthMaterial;
}

export function StElmoExteriorWeatheringPass() {
  const { scene } = useThree();
  const timeRef = useRef(0);
  const lastProcessedMeshCount = useRef(0);
  const ownedWeatheringMaterials = useRef(new Map<THREE.Mesh, {
    original: THREE.Material | THREE.Material[];
    owned: THREE.Material | THREE.Material[];
  }>());

  const cloneWeatheringMaterial = (source: THREE.Material): THREE.Material => {
    const clone = source.clone();

    // Material.clone() intentionally shares texture objects. This pass changes
    // texture sampling flags, so clone the standard PBR maps before configuring them.
    if (
      clone instanceof THREE.MeshStandardMaterial ||
      clone instanceof THREE.MeshPhysicalMaterial
    ) {
      const textureSlots = [
        "map",
        "normalMap",
        "roughnessMap",
        "metalnessMap",
      ] as const;

      for (const slot of textureSlots) {
        const texture = clone[slot];
        if (texture) {
          clone[slot] = texture.clone();
          clone[slot].needsUpdate = true;
        }
      }
    }

    return clone;
  };

  const applyDownpourCondensation = useCallback(() => {
    let meshCount = 0;

    scene.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      meshCount++;

      // 1. Strict interior and UI exclusions
      if (
        node.name.includes("keeper-house-interior") ||
        node.name.includes("cellar") ||
        node.name.includes("parlor") ||
        node.name.includes("foyer") ||
        node.name.includes("kitchen") ||
        node.name.includes("attic") ||
        node.name.includes("stair") ||
        node.userData.isInterior ||
        node.userData.stElmoInterior
      ) {
        return;
      }

      const nodeName = (node.name || "").toLowerCase();
      // Exclude UI, particles, flashlight cone, ocean, and skies
      if (
        nodeName.includes("cone") ||
        nodeName.includes("ocean") ||
        nodeName.includes("sky") ||
        nodeName.includes("rain") ||
        nodeName.includes("particle")
      ) {
        return;
      }

      const originalMaterials = Array.isArray(node.material)
        ? node.material
        : [node.material];

      // The scene can contain useGLTF-cached materials. Weathering mutates many
      // material fields, so work exclusively on component-owned clones.
      let ownedRecord = ownedWeatheringMaterials.current.get(node);
      if (!ownedRecord) {
        const ownedMaterials = originalMaterials.map(cloneWeatheringMaterial);
        const ownedMaterialValue = Array.isArray(node.material)
          ? ownedMaterials
          : ownedMaterials[0];
        ownedRecord = {
          original: node.material,
          owned: ownedMaterialValue,
        };
        ownedWeatheringMaterials.current.set(node, ownedRecord);
        node.material = ownedMaterialValue;
      }

      const materials = Array.isArray(ownedRecord.owned)
        ? ownedRecord.owned
        : [ownedRecord.owned];

      for (const mat of materials) {
        if (!mat) continue;
        if (mat.userData.stElmoGlobalDownpourApplied) continue;
        if (mat.userData.isParlorWallpaper) continue;

        const matName = (mat.name || "").toLowerCase();
        if (
          matName.includes("beam") ||
          matName.includes("cone") ||
          matName.includes("flashlight") ||
          matName.includes("ocean") ||
          matName.includes("sky")
        ) {
          continue;
        }

        const isStd = mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshPhysicalMaterial;
        if (!isStd) continue;

        // Check ancestor hierarchy for architecture grouping
        let currentObj: THREE.Object3D | null = node;
        let isHouseHierarchy = false;
        let isShedHierarchy = false;
        let isLighthouseHierarchy = false;
        while (currentObj) {
          const curName = (currentObj.name || "").toLowerCase();
          const kind = (currentObj.userData?.stElmoAssetKind || "").toString().toLowerCase();
          if (curName.includes("house") || kind === "house") isHouseHierarchy = true;
          if (curName.includes("shed") || kind === "shed") isShedHierarchy = true;
          if (curName.includes("lighthouse") || kind === "lighthouse") isLighthouseHierarchy = true;
          currentObj = currentObj.parent;
        }

        // Classify architecture (House, Lighthouse, Shed)
        const isHouseExterior =
          isHouseHierarchy ||
          nodeName.includes("house") ||
          nodeName.includes("siding") ||
          nodeName.includes("shingle") ||
          nodeName.includes("roof") ||
          nodeName.includes("porch") ||
          nodeName.includes("window") ||
          nodeName.includes("door") ||
          matName.includes("siding") ||
          matName.includes("roof") ||
          matName.includes("plank") ||
          matName.includes("porche") ||
          matName.includes("outerwall") ||
          matName.includes("corniche");

        const isLighthouse =
          isLighthouseHierarchy ||
          nodeName.includes("lighthouse") ||
          matName.includes("lighthouse") ||
          nodeName.includes("tower") ||
          nodeName.includes("balcony") ||
          nodeName.includes("lantern") ||
          matName.includes("plaster") ||
          matName.includes("brick");

        const isShed =
          isShedHierarchy ||
          nodeName.includes("shed") ||
          nodeName.includes("cart") ||
          nodeName.includes("observation") ||
          nodeName.includes("hut");

        const isFoliage =
          mat.userData.isFoliage ||
          matName.includes("leaf") ||
          matName.includes("foliage") ||
          matName.includes("needle") ||
          matName.includes("fern") ||
          matName.includes("frond") ||
          matName.includes("bush") ||
          nodeName.includes("bush") ||
          nodeName.includes("fern");

        const isTreeTrunk =
          (matName.includes("bark") ||
          matName.includes("trunk") ||
          nodeName.includes("trunk") ||
          (nodeName.includes("tree") && !isFoliage)) &&
          !isFoliage;

        const isRock =
          mat.userData.stElmoExteriorRock ||
          matName.includes("rock") ||
          matName.includes("cliff") ||
          matName.includes("boulder") ||
          matName.includes("basalt") ||
          matName.includes("stone") ||
          nodeName.includes("rock") ||
          nodeName.includes("cliff") ||
          nodeName.includes("boulder");

        const isMetal =
          matName.includes("metal") ||
          matName.includes("iron") ||
          matName.includes("gear") ||
          matName.includes("rust") ||
          nodeName.includes("gear") ||
          nodeName.includes("rail");

        const isGround =
          nodeName.includes("terrain") ||
          nodeName.includes("ground") ||
          nodeName.includes("soil") ||
          nodeName.includes("trail") ||
          nodeName.includes("path") ||
          nodeName.includes("dirt") ||
          nodeName.includes("grass") ||
          nodeName.includes("litter") ||
          nodeName.includes("mud") ||
          matName.includes("terrain") ||
          matName.includes("ground") ||
          matName.includes("grass") ||
          matName.includes("soil") ||
          matName.includes("trail") ||
          matName.includes("path");

        // Check for puddles & damp margins
        const isPuddle =
          mat.userData.isPuddle ||
          mat.userData.stElmoPuddleWater ||
          mat.userData.isPuddleApron ||
          matName.includes("puddle") ||
          nodeName.includes("puddle") ||
          (node.parent && (node.parent.name || "").includes("puddle"));

        if (isPuddle) {
          if (mat.userData.isPuddleApron) {
            mat.roughness = 0.12;
            mat.metalness = 0.08;
            if (mat instanceof THREE.MeshPhysicalMaterial) {
              mat.clearcoat = 0.75;
              mat.clearcoatRoughness = 0.10;
              mat.ior = 1.333;
            }
          } else {
            // Puddle water pool: mirror-reflective standing rainwater
            mat.roughness = 0.02;
            mat.metalness = 0.02;
            if (mat instanceof THREE.MeshPhysicalMaterial) {
              mat.clearcoat = 1.0;
              mat.clearcoatRoughness = 0.01;
              mat.ior = 1.333;
              mat.reflectivity = 1.0;
            }
          }
          mat.userData.stElmoGlobalDownpourApplied = true;
          mat.needsUpdate = true;
          continue;
        }

        // Apply Oregon downpour condensation & weathering (roughness strictly >= 0.22 with clearcoat 0.90 / clearcoatRoughness 0.18)
        if (isLighthouse) {
          // Lighthouse tower and lantern: wet rain downpour reflections across entire 30m structure
          mat.roughness = 0.34;
          mat.metalness = 0.02;
          if (mat instanceof THREE.MeshPhysicalMaterial) {
            mat.clearcoat = 0.42;
            mat.clearcoatRoughness = 0.34;
            mat.ior = 1.333;
            mat.reflectivity = 0.48;
          }
          if (mat.color) mat.color.multiplyScalar(0.70);
        } else if (isHouseExterior || isShed) {
          // Architecture: thoroughly drenched in downpour (broad rain sheen, wet wood & masonry)
          mat.roughness = 0.34;
          mat.metalness = 0.02;
          if (mat instanceof THREE.MeshPhysicalMaterial) {
            mat.clearcoat = 0.42;
            mat.clearcoatRoughness = 0.34;
            mat.ior = 1.333;
            mat.reflectivity = 0.48;
          }
          if (mat.color) mat.color.multiplyScalar(0.48); // Water saturates and darkens wood & masonry
        } else if (isGround) {
          // Ground and forest floor: rain-soaked wet mud, soil & grass with broad specular water gleam
          mat.roughness = 0.26;
          mat.metalness = 0.10;
          if (mat.normalScale) mat.normalScale.set(0.50, 0.50);
          if (mat instanceof THREE.MeshPhysicalMaterial) {
            mat.clearcoat = 0.80;
            mat.clearcoatRoughness = 0.20;
            mat.ior = 1.333;
            mat.reflectivity = 0.88;
          }
          if (mat.color) mat.color.multiplyScalar(0.70);
        } else if (isRock) {
          // Rock: dark glistening wet basalt & coastal cliffs
          mat.roughness = 0.26;
          mat.metalness = 0.14;
          if (mat.normalScale) mat.normalScale.set(0.50, 0.50);
          if (mat instanceof THREE.MeshPhysicalMaterial) {
            mat.clearcoat = 0.80;
            mat.clearcoatRoughness = 0.20;
            mat.ior = 1.333;
            mat.reflectivity = 0.88;
          }
          if (mat.color) mat.color.multiplyScalar(0.40);
        } else if (isMetal) {
          // Railings / pipes / hardware: contrasting rust override
          const isRusted = matName.includes("rust") || nodeName.includes("rust");
          if (isRusted) {
            mat.roughness = 0.85; // Rough sea-salt corrosion
            mat.metalness = 0.05;
          } else {
            mat.roughness = 0.24; // Wet glossy metal
            mat.metalness = 0.70;
            if (mat instanceof THREE.MeshPhysicalMaterial) {
              mat.clearcoat = 0.80;
              mat.clearcoatRoughness = 0.20;
            }
          }
          if (mat.color) mat.color.multiplyScalar(0.48);
        } else if (isFoliage) {
          // Foliage: distinct treatment for evergreen fir needles vs leafy ferns/shrubs
          const isCanopyNeedle =
            Boolean(mat.userData.stElmoCoastalTree) ||
            matName.includes("needle") ||
            matName.includes("leave") ||
            nodeName.includes("leave") ||
            nodeName.includes("canopy");

          if (isCanopyNeedle) {
            // Evergreen needles: matte rain-soaked foliage (roughness 0.55 - 0.65, zero metalness, zero clearcoat)
            mat.roughness = 0.60;
            mat.metalness = 0.0;
            if (mat instanceof THREE.MeshPhysicalMaterial) {
              mat.clearcoat = 0.0;
            }
            if (mat.color) {
              mat.color.set("#142417");
            }
          } else {
            // Understory ferns and salal bushes: broad specular clearcoat
            mat.roughness = 0.26;
            mat.metalness = 0.04;
            if (mat.normalScale) mat.normalScale.set(0.40, 0.40);
            if (mat instanceof THREE.MeshPhysicalMaterial) {
              mat.clearcoat = 0.80;
              mat.clearcoatRoughness = 0.20;
              mat.ior = 1.333;
              mat.reflectivity = 0.85;
            }
            if (!mat.userData.stElmoUnderstoryFoliage && mat.color) {
              mat.color.multiplyScalar(0.78);
            }
          }
          applyExteriorWindToMaterial(mat, 0.08);
        } else if (isTreeTrunk) {
          // Tree trunks: rain-soaked wet bark - dark saturated absorptive peat, porous wood (roughness 0.42, clearcoat 0.12)
          mat.roughness = 0.42;
          mat.metalness = 0.02;
          if (mat.normalScale) mat.normalScale.set(0.65, 0.65);
          if (mat instanceof THREE.MeshPhysicalMaterial) {
            mat.clearcoat = 0.12;
            mat.clearcoatRoughness = 0.45;
            mat.ior = 1.333;
            mat.reflectivity = 0.50;
          }
          if (mat.color) {
            mat.color.setHex(0x18100a);
          }
          mat.userData.stElmoWindApplied = true; // Trunks stay 100% still
        } else {
          // General exterior surfaces
          mat.roughness = 0.26;
          mat.metalness = 0.08;
          if (mat.normalScale) mat.normalScale.set(0.50, 0.50);
          if (mat instanceof THREE.MeshPhysicalMaterial) {
            mat.clearcoat = 0.80;
            mat.clearcoatRoughness = 0.20;
          }
          if (mat.color) mat.color.multiplyScalar(0.55);
        }

        // Enforce trilinear mipmapping & linear filtering across all textures
        const standardMaterial =
          mat.type === "MeshStandardMaterial" || mat.type === "MeshPhysicalMaterial"
            ? (mat as THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial)
            : null;
        const allTextures = standardMaterial
          ? [
              standardMaterial.map,
              standardMaterial.normalMap,
              standardMaterial.roughnessMap,
              standardMaterial.metalnessMap,
            ]
          : [];
        for (const tex of allTextures) {
          if (tex && tex.isTexture) {
            tex.generateMipmaps = true;
            tex.minFilter = THREE.LinearMipmapLinearFilter;
            tex.magFilter = THREE.LinearFilter;
            tex.needsUpdate = true;
          }
        }

        mat.userData.stElmoGlobalDownpourApplied = true;
        mat.needsUpdate = true;

      }
    });

    lastProcessedMeshCount.current = meshCount;
  }, [scene]);

  useEffect(() => {
    applyDownpourCondensation();
    // Re-check after 500ms, 1.5s, 3.5s, and 5.5s for asynchronously loaded FBX/GLTF assets
    const t0 = setTimeout(applyDownpourCondensation, 500);
    const t1 = setTimeout(applyDownpourCondensation, 1500);
    const t2 = setTimeout(applyDownpourCondensation, 3500);
    const t3 = setTimeout(applyDownpourCondensation, 5500);
    const ownedMaterialsMap = ownedWeatheringMaterials.current;
    return () => {
      clearTimeout(t0);
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);

      ownedMaterialsMap.forEach(({ original, owned }, mesh) => {
        // Restore only if another system has not intentionally replaced the mesh
        // material after this pass ran.
        if (mesh.material === owned) {
          mesh.material = original;
        }

        const ownedMaterials = Array.isArray(owned) ? owned : [owned];
        const ownedTextures = new Set<THREE.Texture>();
        for (const material of ownedMaterials) {
          if (
            material instanceof THREE.MeshStandardMaterial ||
            material instanceof THREE.MeshPhysicalMaterial
          ) {
            const textures = [
              material.map,
              material.normalMap,
              material.roughnessMap,
              material.metalnessMap,
            ];
            textures.forEach((texture) => {
              if (texture) ownedTextures.add(texture);
            });
          }
          material.dispose();
        }
        ownedTextures.forEach((texture) => texture.dispose());
      });

      ownedMaterialsMap.clear();
    };
  }, [applyDownpourCondensation]);

  // Constant-time O(1) uniform update: all materials and customDepthMaterials reference sharedWindUniforms directly
  useFrame((_, delta) => {
    timeRef.current += delta;
    sharedWindUniforms.uTime.value = timeRef.current;
    sharedWindUniforms.uExteriorWindTime.value = timeRef.current;
  });

  return null;
}
