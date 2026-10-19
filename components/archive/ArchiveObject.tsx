"use client";

import { useGLTF } from "@react-three/drei";
import { ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import {
  useEffect,
  useMemo,
  useRef,
} from "react";
import * as THREE from "three";

type ArchiveObjectProps = {
  assetPath: string;

  position: THREE.Vector3;
  rotation: THREE.Euler;
  scale: number;

  inspectionPosition: THREE.Vector3;
  inspectionRotation: THREE.Euler;
  inspectionScaleMultiplier?: number;

  inspecting: boolean;
  selected: boolean;

  hideNodes?: RegExp;
  groundToY?: number;

  /*
   * Tray textures are loaded once by the object layer and shared
   * with the tray instance. Camera instances do not load them.
   */
  trayTextures?: {
    diffuse: THREE.Texture;
    normal: THREE.Texture;
  };

  onSelect: () => void;
  onInspect: () => void;
};

const TRAY_ASSET =
  "/objects/scene.gltf";

function isTrayAsset(assetPath: string) {
  return (
    assetPath === TRAY_ASSET ||
    assetPath.endsWith("/objects/scene.gltf")
  );
}

function prepareColorTexture(
  texture: THREE.Texture,
) {
  const clone = texture.clone();
  clone.colorSpace = THREE.SRGBColorSpace;
  clone.anisotropy = 8;
  clone.wrapS = THREE.RepeatWrapping;
  clone.wrapT = THREE.RepeatWrapping;
  clone.needsUpdate = true;
  return clone;
}

function prepareDataTexture(
  texture: THREE.Texture,
) {
  const clone = texture.clone();
  clone.colorSpace = THREE.NoColorSpace;
  clone.anisotropy = 8;
  clone.wrapS = THREE.RepeatWrapping;
  clone.wrapT = THREE.RepeatWrapping;
  clone.needsUpdate = true;
  return clone;
}

export default function ArchiveObject({
  assetPath,
  position,
  rotation,
  scale,

  inspectionPosition,
  inspectionRotation,
  inspectionScaleMultiplier = 2.05,

  inspecting,
  selected,

  hideNodes,
  groundToY,
  trayTextures,

  onSelect,
  onInspect,
}: ArchiveObjectProps) {
  const groupRef =
    useRef<THREE.Group>(null);

  const { invalidate } = useThree();

  const hoveredRef =
    useRef(false);

  const targetScale =
    useRef(new THREE.Vector3());

  const targetPosition =
    useRef(new THREE.Vector3());

  /*
   * Store the calculated physical Y offset
   * separately from the authored position.
   */
  const groundOffsetY =
    useRef(0);

  const groundedRef =
    useRef(false);

  const {
    scene,
    scenes,
  } = useGLTF(assetPath);

  const sourceScene =
    scene ?? scenes?.[0];

  const trayAsset =
    isTrayAsset(assetPath);

  // Depend on the actual texture resources, not the trayTextures object
  // itself. Drei can return a fresh object wrapper across React renders.
  const trayDiffuseTexture =
    trayTextures?.diffuse ?? null;
  const trayNormalTexture =
    trayTextures?.normal ?? null;
  const hideNodesKey =
    hideNodes
      ? `${hideNodes.source}/${hideNodes.flags}`
      : "";

  const object = useMemo(() => {
    if (!sourceScene) {
      return null;
    }

    /*
     * The Drei GLTF scene is cache-owned. Clone the hierarchy so visibility,
     * shadow flags, raycast overrides, transforms, and tray material swaps
     * never mutate the cached source scene. Geometry and ordinary materials
     * remain shared unless the tray explicitly needs replacement materials.
     */
    const object = sourceScene.clone(true);

    const trayDiffuse =
      trayAsset && trayDiffuseTexture
        ? prepareColorTexture(trayDiffuseTexture)
        : null;

    const trayNormal =
      trayAsset && trayNormalTexture
        ? prepareDataTexture(trayNormalTexture)
        : null;

    object.traverse((child) => {
      /*
       * Hide asset-specific nodes.
       *
       * This is particularly used to remove the
       * camera strap without modifying the source
       * GLTF on disk.
       */
      if (
        hideNodes &&
        hideNodes.test(child.name)
      ) {
        child.visible = false;
        return;
      }

      if (
        !(child instanceof THREE.Mesh)
      ) {
        return;
      }

      // The detailed asset must never participate in pointer raycasting.
      // Interaction is handled by one lightweight proxy hitbox below.
      child.raycast = () => {};

      child.castShadow = true;
      child.receiveShadow = true;

      if (trayAsset && trayDiffuse && trayNormal) {
        const trayMaterial =
          new THREE.MeshStandardMaterial({
            map: trayDiffuse,
            normalMap: trayNormal,
            metalness: 0,
            roughness: 0.68,
            envMapIntensity: 0.85,
            side: THREE.FrontSide,
          });

        trayMaterial.normalScale.set(1, 1);
        trayMaterial.userData.archiveObjectTrayOwned = true;

        // The cloned hierarchy no longer references the source materials.
        // Leave those cache-owned materials untouched and own only the new
        // tray material plus its private texture clones.
        child.material = trayMaterial;
      }

    });

    return object;
  }, [
    sourceScene,
    hideNodesKey,
    trayDiffuseTexture,
    trayNormalTexture,
    trayAsset,
  ]);

  useEffect(() => {
    return () => {
      if (!object) return;

      const ownedMaterials = new Set<THREE.Material>();
      const ownedTextures = new Set<THREE.Texture>();

      if (trayAsset) {
        object.traverse((child) => {
          if (!(child instanceof THREE.Mesh)) return;
          const materials = Array.isArray(child.material)
            ? child.material
            : [child.material];
          materials.forEach((material) => {
            if (material?.userData?.archiveObjectTrayOwned) {
              ownedMaterials.add(material);
              if (material instanceof THREE.MeshStandardMaterial) {
                if (material.map) ownedTextures.add(material.map);
                if (material.normalMap) ownedTextures.add(material.normalMap);
              }
            }
          });
        });
      }

      ownedMaterials.forEach((material) => material.dispose());
      ownedTextures.forEach((texture) => texture.dispose());
    };
  }, [object, trayAsset]);

  // One simple proxy volume handles all pointer interaction. This avoids
  // raycasting against every triangle/mesh in the authored GLTF hierarchy.
  const interactionBounds = useMemo(() => {
    if (!object) {
      return null;
    }

    const bounds = new THREE.Box3().setFromObject(object);

    if (bounds.isEmpty()) {
      return null;
    }

    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    bounds.getSize(size);
    bounds.getCenter(center);

    // Prevent a degenerate raycast volume on unusually thin assets.
    size.x = Math.max(size.x, 0.01);
    size.y = Math.max(size.y, 0.01);
    size.z = Math.max(size.z, 0.01);

    return { size, center };
  }, [object]);

  /*
   * Reset grounding whenever the asset or
   * its authored transform changes.
   */
  useEffect(() => {
    groundedRef.current = false;
    groundOffsetY.current = 0;
    invalidate();
  }, [
    assetPath,
    position.x,
    position.y,
    position.z,
    rotation.x,
    rotation.y,
    rotation.z,
    scale,
    invalidate,
  ]);

  useEffect(() => {
    invalidate();
  }, [inspecting, selected, invalidate]);

  useEffect(() => {
    return () => {
      document.body.style.cursor =
        "default";
    };
  }, []);

  useFrame(() => {
    const group =
      groupRef.current;

    if (!group) {
      return;
    }

    /*
     * Calculate the amount needed to place the
     * actual lowest mesh point on the desk.
     */
    if (
      groundToY !== undefined &&
      !groundedRef.current &&
      object
    ) {
      /*
       * Make sure the object is represented
       * using its current authored transform.
       */
      group.updateWorldMatrix(
        true,
        true,
      );

      const bounds =
        new THREE.Box3();

      let foundMesh = false;

      object.traverse(
        (child) => {
          if (
            hideNodes &&
            hideNodes.test(
              child.name,
            )
          ) {
            return;
          }

          if (
            !(child instanceof
              THREE.Mesh)
          ) {
            return;
          }

          if (
            !child.geometry
          ) {
            return;
          }

          child.geometry.computeBoundingBox();

          if (
            !child.geometry
              .boundingBox
          ) {
            return;
          }

          const worldBounds =
            child.geometry.boundingBox
              .clone()
              .applyMatrix4(
                child.matrixWorld,
              );

          bounds.union(
            worldBounds,
          );

          foundMesh = true;
        },
      );

      if (
        foundMesh &&
        Number.isFinite(
          bounds.min.y,
        )
      ) {
        /*
         * Store the correction instead of directly
         * modifying group.position.y every frame.
         */
        groundOffsetY.current =
          groundToY -
          bounds.min.y;

        groundedRef.current =
          true;
      }
    }

    /*
     * Calculate the actual target position.
     *
     * Grounding affects Y only.
     */
    const basePosition =
      inspecting
        ? inspectionPosition
        : position;

    targetPosition.current.set(
      basePosition.x,
      basePosition.y +
        (
          inspecting
            ? 0
            : groundOffsetY.current
        ),
      basePosition.z,
    );

    const targetRotation =
      inspecting
        ? inspectionRotation
        : rotation;

    const desiredScale =
      inspecting
        ? scale *
          inspectionScaleMultiplier
        : hoveredRef.current
          ? scale * 1.025
          : selected
            ? scale * 1.01
            : scale;

    group.position.lerp(
      targetPosition.current,
      0.075,
    );

    targetScale.current.set(
      desiredScale,
      desiredScale,
      desiredScale,
    );

    group.scale.lerp(
      targetScale.current,
      0.075,
    );

    group.rotation.x +=
      (
        targetRotation.x -
        group.rotation.x
      ) * 0.075;

    group.rotation.y +=
      (
        targetRotation.y -
        group.rotation.y
      ) * 0.075;

    group.rotation.z +=
      (
        targetRotation.z -
        group.rotation.z
      ) * 0.075;

    const positionSettled =
      group.position.distanceToSquared(
        targetPosition.current,
      ) < 0.0000005;

    const scaleSettled =
      Math.abs(
        group.scale.x -
          desiredScale,
      ) < 0.0005;

    const rotationSettled =
      Math.abs(
        group.rotation.x -
          targetRotation.x,
      ) < 0.0005 &&
      Math.abs(
        group.rotation.y -
          targetRotation.y,
      ) < 0.0005 &&
      Math.abs(
        group.rotation.z -
          targetRotation.z,
      ) < 0.0005;

    if (
      !positionSettled ||
      !scaleSettled ||
      !rotationSettled
    ) {
      invalidate();
    }
  });

  const handlePointerOver = (
    event: ThreeEvent<PointerEvent>,
  ) => {
    event.stopPropagation();

    hoveredRef.current = true;
    invalidate();

    document.body.style.cursor =
      "pointer";
  };

  const handlePointerOut = (
    event: ThreeEvent<PointerEvent>,
  ) => {
    event.stopPropagation();

    hoveredRef.current = false;
    invalidate();

    document.body.style.cursor =
      "default";
  };

  const handleClick = (
    event: ThreeEvent<MouseEvent>,
  ) => {
    event.stopPropagation();

    if (inspecting) {
      return;
    }

    onSelect();
  };

  const handleDoubleClick = (
    event: ThreeEvent<MouseEvent>,
  ) => {
    event.stopPropagation();

    onInspect();
  };

  return (
    <group
      ref={groupRef}
      position={position}
      rotation={rotation}
      scale={scale}
    >
      {object && (
        <primitive
          object={object}
          dispose={null}
        />
      )}

      {interactionBounds && (
        <mesh
          position={interactionBounds.center}
          onPointerOver={handlePointerOver}
          onPointerOut={handlePointerOut}
          onClick={handleClick}
          onDoubleClick={handleDoubleClick}
        >
          <boxGeometry
            args={[
              interactionBounds.size.x,
              interactionBounds.size.y,
              interactionBounds.size.z,
            ]}
          />
          <meshBasicMaterial
            transparent
            opacity={0}
            depthWrite={false}
            colorWrite={false}
          />
        </mesh>
      )}
    </group>
  );
}

useGLTF.preload(
  "/objects/Camera_01_4k.gltf",
);

useGLTF.preload(
  "/objects/scene.gltf",
);

