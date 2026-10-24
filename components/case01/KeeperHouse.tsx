"use client";

import { useGLTF, useTexture } from "@react-three/drei";
import { useMemo } from "react";
import * as THREE from "three";
import { applyStElmoMossShader, type StElmoMossMaps } from "./StElmoLocationTerrain";

const KEEPER_HOUSE_PATH = "/objects/case01/OldHouse.glb";
const KEEPER_HOUSE_POSITION: [number, number, number] = [0, 0, -1];
const TARGET_WIDTH = 13.2;
const FOUNDATION_LIFT = 0.03;

// Lowered by 3 ft (0.9144 m) to correct the house's excessive elevation.
const HOUSE_Y_OFFSET = FOUNDATION_LIFT + 8.9916;

useGLTF.preload(KEEPER_HOUSE_PATH);

function applyHouseFoundationMudShader(material: THREE.Material) {
  if (!(material instanceof THREE.MeshStandardMaterial)) return;
  const previousCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (previousCompile) previousCompile(shader, renderer);

    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
varying vec3 vHouseWorldPos;`,
    );

    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
vHouseWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
varying vec3 vHouseWorldPos;`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `#include <map_fragment>
float heightAboveTerrain = vHouseWorldPos.y - 9.02;
if (heightAboveTerrain < 0.45 && heightAboveTerrain > -0.5) {
  float groundFactor = 1.0 - smoothstep(0.02, 0.45, heightAboveTerrain);
  vec3 dampGroundColor = vec3(0.0392, 0.0314, 0.0235); // #0a0806
  diffuseColor.rgb = mix(diffuseColor.rgb, dampGroundColor, groundFactor * 0.88);
}`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
float heightAboveTerrainR = vHouseWorldPos.y - 9.02;
if (heightAboveTerrainR < 0.45 && heightAboveTerrainR > -0.5) {
  float groundFactor = 1.0 - smoothstep(0.02, 0.45, heightAboveTerrainR);
  roughnessFactor = mix(roughnessFactor, 0.92, groundFactor * 0.88);
}`,
    );
  };
  material.customProgramCacheKey = () => "st-elmo-house-foundation-mud-v1";
  material.needsUpdate = true;
}

export default function KeeperHouse() {
  const { scene } = useGLTF(KEEPER_HOUSE_PATH);
  const [mossColor, mossNormal, mossRoughness, mossHeight, mossAO, windowGrimeTexture] = useTexture([
    "/objects/case01/moss_01a/Moss01A_1K/Moss01A _Color_1K.png",
    "/objects/case01/moss_01a/Moss01A_1K/Moss01A _NM_1K.png",
    "/objects/case01/moss_01a/Moss01A_1K/Moss01A _Roughness_1K.png",
    "/objects/case01/moss_01a/Moss01A_1K/Moss01A _Height_1K.png",
    "/objects/case01/moss_01a/Moss01A_1K/Moss01A _AO_1K.png",
    "/objects/case01/keeper-window-grime.png",
  ]);
  const mossMaps = useMemo<StElmoMossMaps>(() => {
    mossColor.colorSpace = THREE.SRGBColorSpace;
    windowGrimeTexture.colorSpace = THREE.SRGBColorSpace;
    windowGrimeTexture.wrapS = THREE.RepeatWrapping;
    windowGrimeTexture.wrapT = THREE.RepeatWrapping;
    windowGrimeTexture.anisotropy = 4;
    windowGrimeTexture.needsUpdate = true;
    for (const texture of [mossColor, mossNormal, mossRoughness, mossHeight, mossAO]) {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = 4;
      texture.needsUpdate = true;
    }
    return { color: mossColor, normal: mossNormal, roughness: mossRoughness, height: mossHeight, ao: mossAO };
  }, [mossColor, mossNormal, mossRoughness, mossHeight, mossAO, windowGrimeTexture]);

  const preparedScene = useMemo(() => {
    const clone = scene.clone(true);
    const unwanted: THREE.Object3D[] = [];
    clone.traverse((node) => {
      if (node instanceof THREE.Light || node instanceof THREE.Camera) unwanted.push(node);
    });
    unwanted.forEach((node) => node.parent?.remove(node));

    clone.position.set(0, 0, 0);
    clone.rotation.set(0, 0, 0);
    clone.scale.setScalar(1);
    clone.updateWorldMatrix(true, true);

    const sourceBounds = new THREE.Box3().setFromObject(clone, true);
    const sourceSize = sourceBounds.getSize(new THREE.Vector3());
    const sourceCenter = sourceBounds.getCenter(new THREE.Vector3());

    if (sourceSize.x <= 0 || sourceSize.y <= 0 || sourceSize.z <= 0) {
      throw new Error("St. Elmo Keeper's House GLB has invalid geometry bounds.");
    }

    const scale = TARGET_WIDTH / sourceSize.x;
    clone.position.set(-sourceCenter.x, -sourceBounds.min.y, -sourceCenter.z);
    clone.scale.setScalar(scale);
    clone.updateWorldMatrix(true, true);

    clone.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      node.castShadow = true;
      node.receiveShadow = true;
      node.userData.stElmoAssetKind = "house";
      node.userData.stElmoCollision = true;

      // Only ground-floor and porch surfaces should act as walkable floors.
      // Meshes that extend into the second story, attic, or roof must NEVER
      // be tagged as floors, preventing the floor solver from snapping the player upward.
      const meshBounds = new THREE.Box3().setFromObject(node);
      const isGroundLevel = meshBounds.min.y <= 2.2 && meshBounds.max.y <= 3.2;
      if (isGroundLevel) {
        node.userData.stElmoFloor = true;
        node.userData.stElmoColliderFloor = true;
      }

      const materials = Array.isArray(node.material) ? node.material : [node.material];
      const clonedMaterials = materials.map((material) => {
        if (!material) return material;
        const mat = material.clone();
        mat.side = THREE.DoubleSide;
        const materialName = (mat.name || "").toLowerCase();
        const isGlassPane = /glass|glazing|windowpane|window_pane|pane/.test(materialName);
        const isHardware = /metal|iron|brass|hinge|handle|hardware/.test(materialName);
        const isExcluded = isGlassPane || isHardware;

        // The exterior GLB contains the visible window panes. Their authored
        // albedo is warm brown, which reads as cardboard under the night HDRI.
        // Keep the panes nearly black so the house reads as unlit behind glass,
        // while retaining a restrained specular response and any existing maps.
        // These panes own this look and must be excluded from delayed global
        // weathering/wetness scans, which otherwise tint them again after mount.
        if (isGlassPane) {
          // Fully opaque, grime-covered panes: use the supplied dirty-glass
          // image directly as the albedo, with no transparency or original warm
          // glass map showing through. This deliberately hides the interior.
          mat.map = windowGrimeTexture;
          mat.color.set("#ffffff");
          mat.transparent = false;
          mat.opacity = 1.0;
          mat.depthWrite = true;
          mat.blending = THREE.NormalBlending;
          if (mat instanceof THREE.MeshStandardMaterial) {
            mat.roughness = 1.0;
            mat.metalness = 0.0;
            mat.normalMap = null;
            mat.roughnessMap = null;
            mat.aoMap = null;
          }
          if (mat instanceof THREE.MeshPhysicalMaterial) {
            mat.roughness = 1.0;
            mat.metalness = 0.0;
            mat.normalMap = null;
            mat.roughnessMap = null;
            mat.aoMap = null;
            mat.clearcoat = 0.0;
            mat.clearcoatRoughness = 1.0;
            mat.specularIntensity = 0.0;
          }
          mat.userData.stElmoExteriorWindowGlass = true;
          mat.userData.stElmoSkipGlobalWeathering = true;
          mat.userData.stElmoSkipGlobalWetPass = true;
        }

        // Material tint alone is multiplied by the GLB's albedo map, so it often
        // barely changes the visible siding. Apply the coastal fade in the shader
        // AFTER map + moss color have been composed, leaving maps and geometry intact.
        if (mat instanceof THREE.MeshStandardMaterial && !isExcluded) {
          const n = materialName;
          const isTrim = /trim|frame|window|fascia|gutter|column|support|railing|baluster|white|porch/.test(n);
          const isWoodSiding = /siding|wood|plank|wall|exterior|paint|board/.test(n);
          const fadeTint = isTrim ? new THREE.Color("#55564f") : new THREE.Color("#8f9585");
          const fadeStrength = isTrim ? 0.82 : (isWoodSiding ? 0.66 : 0.48);
          mat.color.lerp(fadeTint, isTrim ? 0.72 : 0.28);
          mat.roughness = Math.min(0.82, Math.max(mat.roughness, 0.68));
          mat.metalness = Math.min(mat.metalness, 0.08);

          if (meshBounds.min.y <= 1.2) applyHouseFoundationMudShader(mat);
          applyStElmoMossShader(mat, mossMaps, {
            coverage: isTrim ? 0.42 : 0.68,
            scale: 0.075,
            vertical: 1.0,
          });

          const previousCompile = mat.onBeforeCompile;
          mat.onBeforeCompile = (shader, renderer) => {
            if (previousCompile) previousCompile(shader, renderer);
            shader.vertexShader = shader.vertexShader.replace(
              "#include <common>",
              `#include <common>\nvarying vec3 vKeeperHouseDampWorldPos;`,
            );
            shader.vertexShader = shader.vertexShader.replace(
              "#include <begin_vertex>",
              `#include <begin_vertex>\nvKeeperHouseDampWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
            );
            shader.fragmentShader = shader.fragmentShader.replace(
              "#include <common>",
              `#include <common>\nvarying vec3 vKeeperHouseDampWorldPos;`,
            );
            shader.fragmentShader = shader.fragmentShader.replace(
              "#include <roughnessmap_fragment>",
              `#include <roughnessmap_fragment>
` +
              `float keeperFadeLuma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));\n` +
              `vec3 keeperFadeGray = vec3(keeperFadeLuma) * ${isTrim ? "0.78" : "0.82"};\n` +
              `vec3 keeperFadeTint = ${isTrim ? "vec3(0.25, 0.25, 0.22)" : "vec3(0.31, 0.37, 0.28)"};\n` +
              `vec3 keeperFadedSurface = mix(diffuseColor.rgb, keeperFadeGray * 0.38 + keeperFadeTint * 0.62, ${fadeStrength.toFixed(2)});\n` +
              `float keeperMossPreserve = stElmoMossMask;\n` +
              `diffuseColor.rgb = mix(keeperFadedSurface * 0.84, diffuseColor.rgb, clamp(keeperMossPreserve * 0.92, 0.0, 0.92));\n` +
              `float keeperDampNoise = sin(vKeeperHouseDampWorldPos.x * 2.7 + sin(vKeeperHouseDampWorldPos.z * 1.9)) * cos(vKeeperHouseDampWorldPos.y * 3.4);\n` +
              `float keeperDampMask = smoothstep(-0.35, 0.78, keeperDampNoise) * (0.30 + 0.70 * smoothstep(0.0, 3.0, vKeeperHouseDampWorldPos.y));\n` +
              `diffuseColor.rgb *= mix(1.0, 0.68, keeperDampMask * 0.42);\n` +
              `roughnessFactor = mix(roughnessFactor, 0.24, keeperDampMask * 0.76);`,
            );
          };
          const priorCacheKey = mat.customProgramCacheKey.bind(mat);
          mat.customProgramCacheKey = () => `${priorCacheKey()}|keeper-coastal-damp-moss-v2-${isTrim ? "trim" : "siding"}-${fadeStrength}`;

          // The house already has a composed coastal-fade + moss + damp shader.
          // Prevent later scene-wide passes from layering another darkening/wetness
          // shader over it after the first frame.
          mat.userData.stElmoSkipGlobalWeathering = true;
          mat.userData.stElmoSkipGlobalWetPass = true;
        } else if (meshBounds.min.y <= 1.2) {
          applyHouseFoundationMudShader(mat);
        }
        mat.needsUpdate = true;
        return mat;
      });
      node.material = Array.isArray(node.material) ? clonedMaterials : clonedMaterials[0];
    });

    return clone;
  }, [scene, mossMaps, windowGrimeTexture]);

  return (
    <group
      name="st-elmo-keeper-house-exterior"
      position={[KEEPER_HOUSE_POSITION[0], HOUSE_Y_OFFSET, KEEPER_HOUSE_POSITION[2]]}
      rotation={[0, 0, 0]}
    >
      <primitive name="st-elmo-keeper-house" object={preparedScene} />
    </group>
  );
}
