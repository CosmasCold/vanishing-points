"use client";

import { useGLTF } from "@react-three/drei";
import {
  ThreeEvent,
  useFrame,
} from "@react-three/fiber";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import * as THREE from "three";

type ArchivalFolderProps = {
  selected: boolean;
  inspecting: boolean;
  onSelect: () => void;
  onInspect: () => void;
};

const REST_POSITION =
  new THREE.Vector3(
    0,
    -0.72,
    -0.15,
  );

const INSPECTION_POSITION =
  new THREE.Vector3(
    0,
    -0.30,
    0.48,
  );

const REST_ROTATION =
  new THREE.Euler(
    -Math.PI / 2,
    0.015,
    -0.035,
  );

const INSPECTION_ROTATION =
  new THREE.Euler(
    -Math.PI / 2,
    0,
    0,
  );

export default function ArchivalFolder({
  selected,
  inspecting,
  onSelect,
  onInspect,
}: ArchivalFolderProps) {
  const groupRef =
    useRef<THREE.Group>(null);

  const { scene } = useGLTF(
    "/assets/archive/archive-document-folder.glb",
  );

  const scratchScaleRef = useRef(new THREE.Vector3());

  const [hovered, setHovered] =
    useState(false);

  const object = useMemo(() => {
    const clone =
      scene.clone(true);

    clone.traverse((child) => {
      if (
        child instanceof THREE.Mesh
      ) {
        child.castShadow = true;
        child.receiveShadow = true;

        if (
          child.material instanceof
          THREE.MeshStandardMaterial
        ) {
          child.material =
            child.material.clone();

          child.material.roughness =
            Math.max(
              child.material.roughness,
              0.62,
            );

          child.material.metalness =
            Math.min(
              child.material.metalness,
              0.08,
            );

          child.material.envMapIntensity =
            0.35;
        } else if (
          child.material instanceof
          THREE.Material
        ) {
          child.material =
            child.material.clone();
        }
      }
    });

    return clone;
  }, [scene]);

  useEffect(() => {
    return () => {
      document.body.style.cursor =
        "default";

      const ownedMaterials = new Set<THREE.Material>();
      object.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        const materials = Array.isArray(child.material)
          ? child.material
          : [child.material];
        materials.forEach((material) => ownedMaterials.add(material));
      });
      ownedMaterials.forEach((material) => material.dispose());
    };
  }, [object]);

  useFrame(() => {
    const group = groupRef.current;

    if (!group) {
      return;
    }

    const targetPosition =
      inspecting
        ? INSPECTION_POSITION
        : REST_POSITION;

    const targetRotation =
      inspecting
        ? INSPECTION_ROTATION
        : REST_ROTATION;

    /*
     * The object should feel physically handled,
     * not selected by a videogame cursor.
     */
    const targetScale =
      inspecting
        ? 2.42
        : hovered
          ? 1.925
          : selected
            ? 1.915
            : 1.9;

    const posDiff = group.position.distanceToSquared(targetPosition);
    const scaleDiff = Math.abs(group.scale.x - targetScale);
    const rotDiff = Math.abs(group.rotation.x - targetRotation.x) +
                    Math.abs(group.rotation.y - targetRotation.y) +
                    Math.abs(group.rotation.z - targetRotation.z);

    if (posDiff < 0.00001 && scaleDiff < 0.0001 && rotDiff < 0.0001) {
      group.position.copy(targetPosition);
      group.scale.setScalar(targetScale);
      group.rotation.copy(targetRotation);
      return;
    }

    scratchScaleRef.current.set(targetScale, targetScale, targetScale);
    group.position.lerp(targetPosition, 0.075);
    group.scale.lerp(scratchScaleRef.current, 0.075);
    group.rotation.x += (targetRotation.x - group.rotation.x) * 0.075;
    group.rotation.y += (targetRotation.y - group.rotation.y) * 0.075;
    group.rotation.z += (targetRotation.z - group.rotation.z) * 0.075;
  });

  const handlePointerOver = (
    event: ThreeEvent<PointerEvent>,
  ) => {
    event.stopPropagation();

    setHovered(true);

    document.body.style.cursor =
      "pointer";
  };

  const handlePointerOut = (
    event: ThreeEvent<PointerEvent>,
  ) => {
    event.stopPropagation();

    setHovered(false);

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
      position={REST_POSITION}
      rotation={REST_ROTATION}
      scale={[
        1.9,
        1.9,
        1.9,
      ]}
      onPointerOver={
        handlePointerOver
      }
      onPointerOut={
        handlePointerOut
      }
      onClick={handleClick}
      onDoubleClick={
        handleDoubleClick
      }
    >
      <primitive
        object={object}
        dispose={null}
      />
    </group>
  );
}

useGLTF.preload(
  "/assets/archive/archive-document-folder.glb",
);
