
import "@/lib/case01/assetUrlResolver";
import { useFBX, useTexture } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { stElmoTerrainHeight } from "./StElmoTerrainMath";
import { applyStElmoMossShader, type StElmoMossMaps } from "./StElmoLocationTerrain";

const LIGHTHOUSE_PATH = "/objects/case01/lighthouse_FBX.fbx";

const BASE_TARGET_HEIGHT = 20.0;
const SCALE_MULTIPLIER = 1.5;
const TARGET_HEIGHT = BASE_TARGET_HEIGHT * SCALE_MULTIPLIER;

const LIGHTHOUSE_POSITION = {
  x: 13.1564,
  z: 9.9946,
};

const LIGHTHOUSE_ROTATION_Y = Math.PI;

// The procedural interior is aligned to the actual model door.
const DOOR_ANGLE = Math.PI / 2;

const INTERIOR_RADIUS_BOTTOM = 3.15;
const INTERIOR_RADIUS_TOP = 1.95;

/*
 * ============================================================
 * STAIRCASE
 * ============================================================
 *
 * 80 steps over approximately 17.9 meters.
 * Approximately 22.3 cm rise per step.
 * 6 complete rotations.
 */

const STAIR_COUNT = 80;
const STAIR_START_Y = 0.28;
const STAIR_TOP_Y = 18.15;

const STAIR_INNER_RADIUS = 0.72;
const STAIR_OUTER_MARGIN = 0.22;

const CENTRAL_COLUMN_RADIUS = 0.42;

export default function Lighthouse() {
  const fbx = useFBX(LIGHTHOUSE_PATH);

  const textures = useTexture({
    baseColor:
      "/objects/case01/lighthouse_textures/base_basecolor.png",
    baseNormal:
      "/objects/case01/lighthouse_textures/base_normal.png",
    baseRoughness:
      "/objects/case01/lighthouse_textures/base_roughness.png",

    topColor:
      "/objects/case01/lighthouse_textures/top_basecolor.png",
    topNormal:
      "/objects/case01/lighthouse_textures/top_normal.png",
    topRoughness:
      "/objects/case01/lighthouse_textures/top_roughness.png",
    mossColor: "/objects/case01/moss_01a/Moss01A_1K/Moss01A _Color_1K.png",
    mossNormal: "/objects/case01/moss_01a/Moss01A_1K/Moss01A _NM_1K.png",
    mossRoughness: "/objects/case01/moss_01a/Moss01A_1K/Moss01A _Roughness_1K.png",
    mossHeight: "/objects/case01/moss_01a/Moss01A_1K/Moss01A _Height_1K.png",
    mossAO: "/objects/case01/moss_01a/Moss01A_1K/Moss01A _AO_1K.png",
  });

  // useTexture returns cache-owned textures. Clone them before changing
  // sampler/color-space state or binding them to component-owned materials.
  const ownedTextures = useMemo(() => {
    const clones = {
      baseColor: textures.baseColor.clone(),
      baseNormal: textures.baseNormal.clone(),
      baseRoughness: textures.baseRoughness.clone(),
      topColor: textures.topColor.clone(),
      topNormal: textures.topNormal.clone(),
      topRoughness: textures.topRoughness.clone(),
      mossColor: textures.mossColor.clone(),
      mossNormal: textures.mossNormal.clone(),
      mossRoughness: textures.mossRoughness.clone(),
      mossHeight: textures.mossHeight.clone(),
      mossAO: textures.mossAO.clone(),
    };

    for (const texture of [clones.baseColor, clones.topColor]) {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.wrapS = THREE.ClampToEdgeWrapping;
      texture.wrapT = THREE.ClampToEdgeWrapping;
      texture.needsUpdate = true;
    }

    clones.mossColor.colorSpace = THREE.SRGBColorSpace;
    for (const texture of [clones.mossColor, clones.mossNormal, clones.mossRoughness, clones.mossHeight, clones.mossAO]) {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = 4;
      texture.needsUpdate = true;
    }

    for (const texture of [
      clones.baseNormal,
      clones.baseRoughness,
      clones.topNormal,
      clones.topRoughness,
      clones.mossNormal,
      clones.mossRoughness,
      clones.mossHeight,
      clones.mossAO,
    ]) {
      texture.colorSpace = THREE.NoColorSpace;
      texture.wrapS = THREE.ClampToEdgeWrapping;
      texture.wrapT = THREE.ClampToEdgeWrapping;
      texture.needsUpdate = true;
    }

    return clones;
  }, [textures]);

  useEffect(() => {
    return () => {
      Object.values(ownedTextures).forEach((texture) => texture.dispose());
    };
  }, [ownedTextures]);

  const preparedScene = useMemo(() => {
    const clone = fbx.clone(true);

    /*
     * ==========================================================
     * TEMPORARY FBX HIERARCHY INSPECTOR
     * ==========================================================
     *
     * This prints every object in the FBX so we can identify
     * the actual modeled door before adding the opening animation.
     *
     * Check the browser console for:
     *
     * [StElmo Lighthouse] FBX hierarchy
     *
     * Remove this block after the door object has been identified.
     */

    console.group("[StElmo Lighthouse] FBX hierarchy");

    clone.traverse((node) => {
      const meshInfo =
        node instanceof THREE.Mesh
          ? ` | MESH | geometry=${node.geometry?.type ?? "unknown"}`
          : "";

      console.log(
        `${node.type}: "${node.name}"${meshInfo}`
      );
    });

    console.groupEnd();

    /*
     * ==========================================================
     * REMOVE FBX LIGHTS / CAMERAS
     * ==========================================================
     */

    const unwantedObjects: THREE.Object3D[] = [];

    clone.traverse((node) => {
      if (
        node instanceof THREE.Light ||
        node instanceof THREE.Camera
      ) {
        unwantedObjects.push(node);
      }
    });

    for (const object of unwantedObjects) {
      object.parent?.remove(object);
    }

    /*
     * ==========================================================
     * TEXTURE COLOR SPACE
     * ==========================================================
     */

    /*
     * ==========================================================
     * EXTERIOR MATERIALS
     * ==========================================================
     */

    // St. Elmo lighthouse exterior is painted masonry with a wooden door:
    // rain should deepen the surface, not turn the tower into polished stone.
    // Keep a restrained wet response while preserving the authored PBR maps.
    const baseMaterial =
      new THREE.MeshPhysicalMaterial({
        name: "lighthouse_base",
        map: ownedTextures.baseColor,
        metalness: 0.0,
        roughness: 0.64,
        normalMap: ownedTextures.baseNormal,
        roughnessMap: ownedTextures.baseRoughness,
        normalScale: new THREE.Vector2(1, 1),
        clearcoat: 0.04,
        clearcoatRoughness: 0.45,
        ior: 1.333,
        reflectivity: 0.28,
        side: THREE.FrontSide,
      });

    const mossMaps: StElmoMossMaps = {
      color: ownedTextures.mossColor,
      normal: ownedTextures.mossNormal,
      roughness: ownedTextures.mossRoughness,
      height: ownedTextures.mossHeight,
      ao: ownedTextures.mossAO,
    };

    const topMaterial =
      new THREE.MeshPhysicalMaterial({
        name: "lighthouse_top",
        map: ownedTextures.topColor,
        metalness: 0.18,
        roughness: 0.48,
        normalMap: ownedTextures.topNormal,
        roughnessMap: ownedTextures.topRoughness,
        normalScale: new THREE.Vector2(1, 1),
        clearcoat: 0.06,
        clearcoatRoughness: 0.38,
        ior: 1.333,
        reflectivity: 0.42,
        side: THREE.FrontSide,
      });

    // The global downpour pass intentionally boosts exterior reflectivity.
    // These materials already have their own restrained rain response, so mark
    // them as complete to prevent a second wetness pass from making the
    // masonry or wooden door unnaturally glossy.
    baseMaterial.userData.stElmoGlobalDownpourApplied = true;
    baseMaterial.userData.stElmoWetPbrApplied = true;
    topMaterial.userData.stElmoGlobalDownpourApplied = true;
    topMaterial.userData.stElmoWetPbrApplied = true;

    const enforceLighthouseRoughnessFloor = (material: THREE.MeshPhysicalMaterial, minimum: number) => {
      const originalOnBeforeCompile = material.onBeforeCompile;
      const originalCacheKey = material.customProgramCacheKey;
      material.customProgramCacheKey = () => {
        const prev = originalCacheKey ? originalCacheKey.call(material) : "";
        return `${prev}|ST_ELMO_LIGHTHOUSE_MATTE_WET_V1_${minimum.toFixed(2)}`;
      };
      material.onBeforeCompile = (shader, renderer) => {
        if (originalOnBeforeCompile) originalOnBeforeCompile.call(material, shader, renderer);
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>\n          roughnessFactor = max(roughnessFactor, ${minimum.toFixed(3)});`,
        );
      };
      material.needsUpdate = true;
    };

    const applyLighthouseBaseMudShader = (material: THREE.MeshPhysicalMaterial) => {
      const originalOnBeforeCompile = material.onBeforeCompile;
      const originalCacheKey = material.customProgramCacheKey;
      material.customProgramCacheKey = () => {
        const prev = originalCacheKey ? originalCacheKey.call(material) : "";
        return `${prev}|ST_ELMO_LIGHTHOUSE_BASE_MUD_V2`;
      };
      material.onBeforeCompile = (shader, renderer) => {
        if (originalOnBeforeCompile) originalOnBeforeCompile.call(material, shader, renderer);
        shader.vertexShader = shader.vertexShader.replace(
          '#include <common>',
          '#include <common>\nvarying float vLighthouseLocalY;',
        );
        shader.vertexShader = shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvLighthouseLocalY = (modelMatrix * vec4(transformed, 1.0)).y;',
        );
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <common>',
          '#include <common>\nvarying float vLighthouseLocalY;',
        );
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <map_fragment>',
          `#include <map_fragment>
float distAboveGround = vLighthouseLocalY - 0.50;
if (distAboveGround < 0.95 && distAboveGround > -0.6) {
  float groundFactor = 1.0 - smoothstep(0.04, 0.95, distAboveGround);
  vec3 dampGroundColor = vec3(0.0392, 0.0314, 0.0235); // #0a0806
  diffuseColor.rgb = mix(diffuseColor.rgb, dampGroundColor, groundFactor * 0.90);
}`,
        );
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
float distAboveGroundRoughness = vLighthouseLocalY - 0.50;
if (distAboveGroundRoughness < 0.95 && distAboveGroundRoughness > -0.6) {
  float groundRoughnessFactor = 1.0 - smoothstep(0.04, 0.95, distAboveGroundRoughness);
  roughnessFactor = mix(roughnessFactor, 0.94, groundRoughnessFactor * 0.90);
}`,
        );
      };
      material.needsUpdate = true;
    };

    enforceLighthouseRoughnessFloor(baseMaterial, 0.54);
    applyLighthouseBaseMudShader(baseMaterial);
    enforceLighthouseRoughnessFloor(topMaterial, 0.42);
    // Subtle colonies on damp masonry and painted exterior surfaces, including vertical faces.
    applyStElmoMossShader(baseMaterial, mossMaps, { coverage: 0.40, scale: 0.10, vertical: 0.82 });
    applyStElmoMossShader(topMaterial, mossMaps, { coverage: 0.24, scale: 0.11, vertical: 0.54 });

    clone.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;

      node.userData.stElmoAssetKind = "lighthouse";
      node.castShadow = true;
      node.receiveShadow = true;

      const existingMaterials =
        Array.isArray(node.material)
          ? node.material
          : [node.material];

      if (existingMaterials.length === 0) {
        node.material = baseMaterial;
        return;
      }

      const replacementMaterials =
        existingMaterials.map((material, index) => {
          const name =
            material?.name?.toLowerCase?.() ?? "";

          if (name.includes("top")) {
            return topMaterial;
          }

          if (name.includes("base")) {
            return baseMaterial;
          }

          return index === 1
            ? topMaterial
            : baseMaterial;
        });

      node.material =
        replacementMaterials.length === 1
          ? replacementMaterials[0]
          : replacementMaterials;
    });

    /*
     * ==========================================================
     * NORMALIZE FBX TO 30 METERS
     * ==========================================================
     */

    clone.updateMatrixWorld(true);

    const bounds =
      new THREE.Box3().setFromObject(clone);

    const size = new THREE.Vector3();

    bounds.getSize(size);

    const sourceHeight = size.y;

    if (sourceHeight <= 0) {
      console.warn(
        "[StElmo Lighthouse] Invalid source height:",
        sourceHeight
      );
    }

    const normalizedScale =
      sourceHeight > 0
        ? TARGET_HEIGHT / sourceHeight
        : 1;

    clone.scale.setScalar(normalizedScale);

    clone.updateMatrixWorld(true);

    const scaledBounds =
      new THREE.Box3().setFromObject(clone);

    const scaledCenter = new THREE.Vector3();

    scaledBounds.getCenter(scaledCenter);

    clone.position.x = -scaledCenter.x;
    clone.position.y = -scaledBounds.min.y;
    clone.position.z = -scaledCenter.z;

    clone.updateMatrixWorld(true);

    // Consolidate 205+ loose sub-meshes into 2 single meshes (base and top materials)
    const baseGeos: THREE.BufferGeometry[] = [];
    const topGeos: THREE.BufferGeometry[] = [];

    clone.traverse((node) => {
      if (!(node instanceof THREE.Mesh) || !node.geometry) return;
      const geom = node.geometry.clone();
      geom.applyMatrix4(node.matrixWorld);

      const mat = Array.isArray(node.material) ? node.material[0] : node.material;
      if (mat === topMaterial) {
        topGeos.push(geom);
      } else {
        baseGeos.push(geom);
      }
    });

    const consolidatedGroup = new THREE.Group();
    consolidatedGroup.name = "st-elmo-lighthouse-consolidated";

    if (baseGeos.length > 0) {
      const mergedBase = mergeGeometries(baseGeos, false);
      baseGeos.forEach((g) => g.dispose());
      if (mergedBase) {
        const baseMesh = new THREE.Mesh(mergedBase, baseMaterial);
        baseMesh.name = "lighthouse-base-merged";
        baseMesh.castShadow = true;
        baseMesh.receiveShadow = true;
        baseMesh.userData.stElmoAssetKind = "lighthouse";
        consolidatedGroup.add(baseMesh);
      }
    }

    if (topGeos.length > 0) {
      const mergedTop = mergeGeometries(topGeos, false);
      topGeos.forEach((g) => g.dispose());
      if (mergedTop) {
        const topMesh = new THREE.Mesh(mergedTop, topMaterial);
        topMesh.name = "lighthouse-top-merged";
        topMesh.castShadow = true;
        topMesh.receiveShadow = true;
        topMesh.userData.stElmoAssetKind = "lighthouse";
        consolidatedGroup.add(topMesh);
      }
    }

    // Conforming Bedrock Foundation Collar / Skirt around Lighthouse Base (Radius: 3.50m to 4.25m)
    // Conforms directly to the local terrain height stElmoTerrainHeight(worldX, worldZ)
    // eliminating any hard polygon clipping or ground penetration seams.
    const skirtSegments = 64;
    const skirtInnerR = 3.48;
    const skirtOuterR = 4.25;
    const skirtPositions: number[] = [];
    const skirtUvs: number[] = [];
    const skirtNormals: number[] = [];
    const skirtIndices: number[] = [];

    for (let i = 0; i <= skirtSegments; i++) {
      const angle = (i / skirtSegments) * Math.PI * 2;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);

      const lxIn = cosA * skirtInnerR;
      const lzIn = sinA * skirtInnerR;
      const lxOut = cosA * skirtOuterR;
      const lzOut = sinA * skirtOuterR;

      // Group rotation is Math.PI, so worldX = pos.x - lx, worldZ = pos.z - lz
      const wxIn = LIGHTHOUSE_POSITION.x - lxIn;
      const wzIn = LIGHTHOUSE_POSITION.z - lzIn;
      const wxOut = LIGHTHOUSE_POSITION.x - lxOut;
      const wzOut = LIGHTHOUSE_POSITION.z - lzOut;

      const gyIn = stElmoTerrainHeight(wxIn, wzIn);
      const gyOut = stElmoTerrainHeight(wxOut, wzOut);

      // Inner vertex slightly elevated to hug the base of the white masonry
      skirtPositions.push(lxIn, Math.max(gyIn + 0.12, 0.54), lzIn);
      skirtUvs.push(i / skirtSegments, 0);
      skirtNormals.push(cosA * 0.35, 0.94, sinA * 0.35);

      // Outer vertex conforms to terrain surface
      skirtPositions.push(lxOut, gyOut + 0.008, lzOut);
      skirtUvs.push(i / skirtSegments, 1);
      skirtNormals.push(cosA * 0.20, 0.98, sinA * 0.20);
    }

    for (let i = 0; i < skirtSegments; i++) {
      const v0 = i * 2;
      const v1 = v0 + 1;
      const v2 = (i + 1) * 2;
      const v3 = v2 + 1;
      skirtIndices.push(v0, v2, v1);
      skirtIndices.push(v1, v2, v3);
    }

    const skirtGeo = new THREE.BufferGeometry();
    skirtGeo.setAttribute("position", new THREE.Float32BufferAttribute(skirtPositions, 3));
    skirtGeo.setAttribute("uv", new THREE.Float32BufferAttribute(skirtUvs, 2));
    skirtGeo.setAttribute("normal", new THREE.Float32BufferAttribute(skirtNormals, 3));
    skirtGeo.setIndex(skirtIndices);
    skirtGeo.computeVertexNormals();

    const skirtMat = new THREE.MeshStandardMaterial({
      name: "lighthouse-foundation-skirt",
      color: new THREE.Color(0x28231e), // Dark weathered coastal bedrock/granite
      roughness: 0.94,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
    skirtMesh.name = "lighthouse-foundation-skirt-mesh";
    skirtMesh.receiveShadow = true;
    consolidatedGroup.add(skirtMesh);

    console.log(
      `[StElmo Lighthouse] source height: ${sourceHeight.toFixed(
        3
      )} | normalized scale: ${normalizedScale.toFixed(5)} | merged meshes: ${consolidatedGroup.children.length}`
    );

    return consolidatedGroup;
  }, [fbx, ownedTextures]);

  /*
   * ============================================================
   * LIGHTHOUSE
   * ============================================================
   */

  useEffect(() => {
    return () => {
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();

      preparedScene.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return;
        geometries.add(node.geometry);
        const mats = Array.isArray(node.material) ? node.material : [node.material];
        mats.forEach((material) => materials.add(material));
      });

      geometries.forEach((geometry) => geometry.dispose());
      materials.forEach((material) => material.dispose());
    };
  }, [preparedScene]);

  return (
    <group
      name="st-elmo-lighthouse"
      position={[
        LIGHTHOUSE_POSITION.x,
        0,
        LIGHTHOUSE_POSITION.z,
      ]}
      rotation={[
        0,
        LIGHTHOUSE_ROTATION_Y,
        0,
      ]}
    >
      <primitive object={preparedScene} dispose={null} />
    </group>
  );
}

// [OPTIMIZATION: On-demand load]

