"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { optimizeArchivalMaterial } from "../room/ArchiveRoomShared";

export const CORRIDOR_PAINTING_GLB_PATH = "/objects/corridorpainting.glb";

// Default target height: 1.08m
// Original unscaled GLB: height = 5.047m, width = 3.911m, depth = 0.612m
// Scaled (0.214x): height = 1.08m, width = 0.837m, depth = 0.131m
// Sits with center at Y = 1.80m, bottom at Y = 1.26m (3.75cm above 1.2225m chair rail)
export const CORRIDOR_PAINTING_DEFAULT_HEIGHT = 1.08;

let cachedPaintingTemplate: THREE.Group | null = null;

export function getCorridorPaintingTemplate(
  sourceScene: THREE.Group,
  targetHeight = CORRIDOR_PAINTING_DEFAULT_HEIGHT
): THREE.Group {
  if (cachedPaintingTemplate) {
    return cachedPaintingTemplate;
  }

  sourceScene.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(sourceScene);
  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);
  const rawCenter = new THREE.Vector3();
  rawBox.getCenter(rawCenter);

  const scale = targetHeight / (rawSize.y || 1);
  const centeringMatrix = new THREE.Matrix4().makeTranslation(
    -rawCenter.x,
    -rawCenter.y,
    -rawBox.min.z
  );

  const group = new THREE.Group();
  group.name = "archive-tjunction-corridor-painting-template";

  sourceScene.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      // Omit protective glazing (Szyba_Glass_0) so the oil painting canvas is completely clear,
      // unclouded by milky glass reflections, and unobstructed.
      if (child.name.includes("Szyba") || child.name.includes("Glass")) {
        return;
      }

      child.updateMatrixWorld(true);
      const geom = child.geometry.clone();

      // For canvas mesh (Plotno), invert V texture coordinates so the painting is right-side up.
      // (Original mesh has V=0 at the bottom and V=1 at the top, rendering the artwork inverted).
      if (child.name.includes("Plotno") || child.name.includes("painting")) {
        const uv = geom.attributes.uv;
        if (uv) {
          for (let i = 0; i < uv.count; i++) {
            uv.setY(i, 1.0 - uv.getY(i));
          }
          uv.needsUpdate = true;
        }
      }

      const mats = (Array.isArray(child.material) ? child.material : [child.material]).map((m) => {
        const mat = m ? m.clone() : new THREE.MeshStandardMaterial();
        optimizeArchivalMaterial(mat, {
          anisotropy: 8,
        });
        const std = mat as THREE.MeshStandardMaterial;
        if (std.map) {
          std.map.colorSpace = THREE.SRGBColorSpace;
        }

        // Canvas: double-sided, satin oil-varnish roughness, no metalness
        if (child.name.includes("Plotno") || child.name.includes("painting")) {
          std.side = THREE.DoubleSide;
          std.roughness = 0.35;
          std.metalness = 0.0;
        }

        // Frame: preserve ornate gold and wood detailing
        if (child.name.includes("Rama") || child.name.includes("default")) {
          std.roughness = 0.45;
          std.metalness = 0.20;
        }

        return mat;
      });

      const meshMaterial = Array.isArray(child.material) ? mats : mats[0];
      const mesh = new THREE.Mesh(geom, meshMaterial);

      const combinedMatrix = new THREE.Matrix4().multiplyMatrices(
        centeringMatrix,
        child.matrixWorld
      );
      mesh.applyMatrix4(combinedMatrix);
      mesh.name = child.name;

      // Ensure explicit visibility
      mesh.visible = true;

      // Cast and receive shadows
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      group.add(mesh);
    }
  });

  group.scale.setScalar(scale);
  cachedPaintingTemplate = group;
  return cachedPaintingTemplate;
}

export interface ArchiveCorridorPaintingProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  targetHeight?: number;
}

export function ArchiveCorridorPainting({
  position = [18.398, 1.80, 0],
  rotation = [0, -Math.PI / 2, 0],
  targetHeight = CORRIDOR_PAINTING_DEFAULT_HEIGHT,
}: ArchiveCorridorPaintingProps) {
  const { scene } = useGLTF(CORRIDOR_PAINTING_GLB_PATH);

  const paintingObject = useMemo(() => {
    return getCorridorPaintingTemplate(scene, targetHeight);
  }, [scene, targetHeight]);

  return (
    <group position={position} rotation={rotation} name="archive-corridor-hero-painting">
      <primitive object={paintingObject} />
    </group>
  );
}

// Preload the GLB so Drei caches it before scene mount
useGLTF.preload(CORRIDOR_PAINTING_GLB_PATH);
