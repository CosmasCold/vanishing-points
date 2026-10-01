"use client";

import { useFBX, useTexture } from "@react-three/drei";
import { useMemo } from "react";
import * as THREE from "three";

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
    baseMetallic:
      "/objects/case01/lighthouse_textures/base_metallic.png",
    baseNormal:
      "/objects/case01/lighthouse_textures/base_normal.png",
    baseRoughness:
      "/objects/case01/lighthouse_textures/base_roughness.png",

    topColor:
      "/objects/case01/lighthouse_textures/top_basecolor.png",
    topMetallic:
      "/objects/case01/lighthouse_textures/top_metallic.png",
    topNormal:
      "/objects/case01/lighthouse_textures/top_normal.png",
    topRoughness:
      "/objects/case01/lighthouse_textures/top_roughness.png",
  });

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

    const colorTextures = [
      textures.baseColor,
      textures.topColor,
    ];

    const dataTextures = [
      textures.baseMetallic,
      textures.baseNormal,
      textures.baseRoughness,
      textures.topMetallic,
      textures.topNormal,
      textures.topRoughness,
    ];

    for (const texture of colorTextures) {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.wrapS = THREE.ClampToEdgeWrapping;
      texture.wrapT = THREE.ClampToEdgeWrapping;
      texture.needsUpdate = true;
    }

    for (const texture of dataTextures) {
      texture.colorSpace = THREE.NoColorSpace;
      texture.wrapS = THREE.ClampToEdgeWrapping;
      texture.wrapT = THREE.ClampToEdgeWrapping;
      texture.needsUpdate = true;
    }

    /*
     * ==========================================================
     * EXTERIOR MATERIALS
     * ==========================================================
     */

    const baseMaterial =
      new THREE.MeshStandardMaterial({
        map: textures.baseColor,
        metalness: 0,
        roughness: 0.82,
        normalMap: textures.baseNormal,
        roughnessMap: textures.baseRoughness,
        metalnessMap: textures.baseMetallic,
        normalScale: new THREE.Vector2(1, 1),
        side: THREE.DoubleSide,
      });

    const topMaterial =
      new THREE.MeshStandardMaterial({
        map: textures.topColor,
        metalness: 0,
        roughness: 0.72,
        normalMap: textures.topNormal,
        roughnessMap: textures.topRoughness,
        metalnessMap: textures.topMetallic,
        normalScale: new THREE.Vector2(1, 1),
        side: THREE.DoubleSide,
      });

    clone.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;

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

      return clone;
    }

    const normalizedScale =
      TARGET_HEIGHT / sourceHeight;

    clone.scale.setScalar(normalizedScale);

    clone.updateMatrixWorld(true);

    const scaledBounds =
      new THREE.Box3().setFromObject(clone);

    const scaledCenter = new THREE.Vector3();

    scaledBounds.getCenter(scaledCenter);

    clone.position.x = -scaledCenter.x;
    clone.position.y = -scaledBounds.min.y;
    clone.position.z = -scaledCenter.z;

    console.log(
      `[StElmo Lighthouse] source height: ${sourceHeight.toFixed(
        3
      )}`
    );

    console.log(
      `[StElmo Lighthouse] normalized scale: ${normalizedScale.toFixed(
        5
      )}`
    );

    console.log(
      `[StElmo Lighthouse] final height: ${TARGET_HEIGHT.toFixed(
        2
      )}m`
    );

    return clone;
  }, [fbx, textures]);

  /*
   * ============================================================
   * LIGHTHOUSE
   * ============================================================
   */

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
      <primitive object={preparedScene} />
    </group>
  );
}

useFBX.preload(LIGHTHOUSE_PATH);