"use client";
import "@/lib/case01/assetUrlResolver";
import React, { useMemo } from "react";
import * as THREE from "three";
import { useFBX } from "@react-three/drei";
import {
  useCappedTexture,
  SMALL_BEDROOM_DRESSER_FBX_PATH,
  SMALL_BEDROOM_DRESSER_TEXTURES,
  OLD_DRESSING_TABLE_FBX_PATH,
  OLD_DRESSING_TABLE_TEXTURES,
  OLD_BED_FBX_PATH,
  OLD_BED_TEXTURES,
} from "./KeeperHouseShared";
import { applyFurnitureMoistureShader } from "../KeeperWaterlogging";

export function SmallBedroomDresser() {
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
  ] = useCappedTexture(Object.values(SMALL_BEDROOM_DRESSER_TEXTURES) as string[]);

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
    clone.traverse((object: any) => {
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

export function OldDressingTableSecondFloor() {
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
  ] = useCappedTexture([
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

    clone.traverse((object: any) => {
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

export function OldBedSecondFloor() {
  const fbx = useFBX(OLD_BED_FBX_PATH);
  const [colorMap, normalMap, glossMap, specularMap] = useCappedTexture([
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

    clone.traverse((object: any) => {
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



export default function KeeperHouseUpstairsZone() {
  return (
    <group name="keeper-house-upstairs-zone">
      <OldBedSecondFloor />
      <SmallBedroomDresser />
      <OldDressingTableSecondFloor />
    </group>
  );
}
