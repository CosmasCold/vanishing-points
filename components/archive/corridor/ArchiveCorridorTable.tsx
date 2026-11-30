import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { optimizeArchivalMaterial } from '../room/ArchiveRoomShared';
import { neutralWoodSample } from './ArchiveCorridorMaterials';

export const CORRIDOR_TABLE_GLB_PATH = '/objects/corridor/console_table.glb';

// Desired table height (approx realistic side table)
export const CORRIDOR_TABLE_DEFAULT_HEIGHT = 0.88; // meters; approximately 88 cm to tabletop

let cachedTableTemplate: THREE.Group | null = null;

/**
 * Returns a cached, bottom‑aligned table Group.
 * The model is scaled so that its overall Y size matches `targetHeight`.
 * It is also translated so that its lowest point sits at Y = 0 (floor).
 */
export function getCorridorTableTemplate(
  sourceScene: THREE.Group,
  targetHeight = CORRIDOR_TABLE_DEFAULT_HEIGHT,
): THREE.Group {
  if (cachedTableTemplate) return cachedTableTemplate;

  // Ensure world matrices are up to date
  sourceScene.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(sourceScene);
  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);
  const rawCenter = new THREE.Vector3();
  rawBox.getCenter(rawCenter);

  // Scale to target height (Y axis)
  const scale = targetHeight / (rawSize.y || 1);

  // Translate so that the bottom (min Y) ends up at Y = 0 after scaling
  const bottomY = rawBox.min.y;
  const translation = new THREE.Matrix4().makeTranslation(
    -rawCenter.x,
    -bottomY, // bring bottom to origin before scaling
    -rawBox.min.z,
  );

  const group = new THREE.Group();
  sourceScene.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.updateMatrixWorld(true);

      // The raw geometry in console_table.glb has black vertex colors baked into the
      // tabletop and apron (0,0,0) while the legs are white (1,1,1).
      // Delete the color attribute and disable vertexColors so the diffuse wood texture
      // maps cleanly and uniformly across the entire piece.
      const geom = child.geometry.clone();
      if (geom.attributes.color) {
        geom.deleteAttribute("color");
      }

      const mats = (Array.isArray(child.material) ? child.material : [child.material]).map((m) => {
        const mat = m ? m.clone() : new THREE.MeshStandardMaterial();
        optimizeArchivalMaterial(mat, { anisotropy: 8 });
        const std = mat as THREE.MeshStandardMaterial;
        if (std.map) std.map.colorSpace = THREE.SRGBColorSpace;

        // Wood is a dielectric material: disable vertexColors so wood maps properly.
        std.vertexColors = false;
        std.color = new THREE.Color("#ffffff");

        // Keep authored metalness/roughness maps if present so brass drawer knobs stay metallic and wood stays satin
        if (std.metalnessMap) {
          std.metalness = 1.0;
        } else {
          std.metalness = 0.0;
        }
        if (std.roughnessMap) {
          std.roughness = 0.72;
        } else {
          std.roughness = 0.34;
        }

        // Retone the console table wood to a darker antique walnut (#42322A) while
        // preserving grain contrast, figure, and any metallic brass hardware.
        const previousCompile = std.onBeforeCompile;
        std.onBeforeCompile = (shader, renderer) => {
          previousCompile.call(std, shader, renderer);
          shader.fragmentShader = shader.fragmentShader.replace(
            "#include <metalnessmap_fragment>",
            `#include <metalnessmap_fragment>
            #ifdef USE_MAP
            float woodMask = 1.0;
            #ifdef USE_METALNESSMAP
            woodMask = 1.0 - smoothstep(0.25, 0.7, metalnessFactor);
            #endif
            vec4 tableSample = sampledDiffuseColor;
            ${neutralWoodSample("tableSample", "#42322A", 0.16, 0.62, 0.14)}
            diffuseColor.rgb = mix(diffuseColor.rgb, tableSample.rgb, woodMask);
            #endif`,
          );
        };
        const previousKey = typeof std.customProgramCacheKey === "function"
          ? std.customProgramCacheKey.bind(std)
          : () => "";
        std.customProgramCacheKey = () => `${previousKey()}:antique-walnut-table-v2`;

        return mat;
      });

      const meshMaterial = Array.isArray(child.material) ? mats : mats[0];
      const mesh = new THREE.Mesh(geom, meshMaterial);
      const combined = new THREE.Matrix4()
        .multiplyMatrices(translation, child.matrixWorld);
      mesh.applyMatrix4(combined);
      mesh.name = child.name;
      // Table should cast and receive shadows
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      group.add(mesh);
    }
  });

  // Apply uniform scaling after translation
  group.scale.setScalar(scale);

  cachedTableTemplate = group;
  return cachedTableTemplate;
}

export interface ArchiveCorridorTableProps {
  /** Position of the table’s floor‑aligned origin (X, Y=0, Z) */
  position?: [number, number, number];
  /** Rotation of the whole table */
  rotation?: [number, number, number];
  /** Desired final table height (meters) */
  targetHeight?: number;
}

export function ArchiveCorridorTable({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  targetHeight = CORRIDOR_TABLE_DEFAULT_HEIGHT,
}: ArchiveCorridorTableProps) {
  const { scene } = useGLTF(CORRIDOR_TABLE_GLB_PATH);

  const tableObject = useMemo(() => {
    return getCorridorTableTemplate(scene, targetHeight);
  }, [scene, targetHeight]);

  return (
    <group position={position} rotation={rotation} name="archive-corridor-side-table">
      <primitive object={tableObject} />
    </group>
  );
}

// Pre‑load the GLB so the cache is primed before the scene mounts
useGLTF.preload(CORRIDOR_TABLE_GLB_PATH);
