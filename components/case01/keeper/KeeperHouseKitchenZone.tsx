"use client";
import "@/lib/case01/assetUrlResolver";
import React, { useMemo, useState, useEffect, useRef } from "react";
import * as THREE from "three";
import { useGLTF, useFBX } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import {
  PALETTE,
  makePhysicalWoodMaterial,
  useCappedTexture,
  OLD_FIREPLACE_GLB_PATH,
  FANGHUA_CABINET_FBX_PATH,
  FANGHUA_CABINET_TEXTURES,
  OLD_REFRIGERATOR_FBX_PATH,
  OLD_KITCHEN_CABINETS_GLB_PATH,
  KITCHEN_SINK_GLB_PATH,
  SMALL_OLD_RUSTED_OVEN_GLB_PATH,
  KITCHEN_DOOR_GLB_PATH,
} from "./KeeperHouseShared";
import { applyStoveMoistureShader } from "../KeeperWaterlogging";

export function OldKitchenFireplaceStove() {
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

export function KitchenDoorModel({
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

  useFrame((_state: any, delta: number) => {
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


export function FangHuaCabinetKitchen() {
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
  ] = useCappedTexture([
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

    clone.traverse((object: any) => {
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

export function OldRefrigeratorKitchen() {
  const fbx = useFBX(OLD_REFRIGERATOR_FBX_PATH);
  const [doorOpen, setDoorOpen] = useState(false);

  useEffect(() => {
    const toggle = () => setDoorOpen((open) => !open);
    window.addEventListener("st-elmo:old-refrigerator-toggle", toggle);
    return () => {
      window.removeEventListener("st-elmo:old-refrigerator-toggle", toggle);
    };
  }, []);
  const [colorMap, normalMap, aoMap, glossMap, specularMap] = useCappedTexture([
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

    clone.traverse((object: any) => {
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

export function OldKitchenCabinetsKitchen() {
  const { scene } = useGLTF(OLD_KITCHEN_CABINETS_GLB_PATH);

  const model = useMemo(() => {
    const clone = scene.clone(true);
    clone.updateMatrixWorld(true);

    // Preserve the downloaded cabinet exactly. The GLB is authored in a
    // centimeter-style coordinate scale, so normalize only its origin here.
    const box = new THREE.Box3().setFromObject(clone);
    clone.position.set(-box.getCenter(new THREE.Vector3()).x, -box.min.y, -box.getCenter(new THREE.Vector3()).z);

    clone.traverse((object: any) => {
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

export function KitchenCabinetSink() {
  const { scene } = useGLTF(KITCHEN_SINK_GLB_PATH);

  const model = useMemo(() => {
    const clone = scene.clone(true);
    clone.updateMatrixWorld(true);

    // Keep the supplied sink geometry and materials. Normalize its bottom so
    // the placement group controls its height on the cabinet countertop.
    const box = new THREE.Box3().setFromObject(clone);
    clone.position.set(-box.getCenter(new THREE.Vector3()).x, -box.min.y, -box.getCenter(new THREE.Vector3()).z);

    clone.traverse((object: any) => {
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

export function SmallOldRustedOvenKitchen() {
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

    clone.traverse((object: any) => {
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


export default function KeeperHouseKitchenZone() {
  return (
    <group name="keeper-house-kitchen-zone">
      <OldKitchenCabinetsKitchen />
      <KitchenCabinetSink />
      <FangHuaCabinetKitchen />
      <OldRefrigeratorKitchen />
      <SmallOldRustedOvenKitchen />
      <OldKitchenFireplaceStove />
    </group>
  );
}
