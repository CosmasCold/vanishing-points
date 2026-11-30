import { useMemo, useEffect } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";

const BLOCK65_MODEL_PATH = "/objects/hashima_block65_full_v1.glb";

/**
 * Hashima Block 65 Rebuild V1 (65号棟・端島公園)
 *
 * Dedicated AAA reconstruction of Hashima's monumental U-shaped residential megastructure:
 * - 317 individual human-scale apartment layouts with genkan entries, tatami living spaces,
 *   kitchenettes, and storage closets.
 * - 9 residential levels plus stepped 10th floor on the south wing.
 * - Two continuous 9-floor dogleg stair cores (North-East Core 0 and South-East Core 1).
 * - Rooftop kindergarten / nursery pavilion and iconic concrete water slide.
 * - Hashima Park courtyard with concrete paving, curbs, sandbox, benches, and pioneer weeds.
 * - Hillside connecting bridge stubs at 2F, 4F, and 7F.
 *
 * Coordinates are pre-baked in Hashima world-space:
 * X: [-41.18, 16.50], Y: [2.79, 36.45], Z: [-186.43, -118.29].
 * Renders at canvas root with identity transform (zero double-translation).
 */
export function HashimaBlock65FullV1() {
  const { scene } = useGLTF(BLOCK65_MODEL_PATH);

  const model = useMemo(() => {
    const clone = scene.clone(true);
    clone.name = "hashima-block65-full-v1-worldspace";

    clone.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.frustumCulled = true;
      child.geometry.computeBoundingBox();
      child.geometry.computeBoundingSphere();
      child.receiveShadow = true;

      const name = child.name.toLowerCase();
      // Only cast shadows from primary concrete structural elements and roofs to maintain 60 FPS
      child.castShadow =
        (name.includes("concrete") || name.includes("plaster") || name.includes("roof")) &&
        !name.includes("vegetation") &&
        !name.includes("stain") &&
        !name.includes("decal") &&
        !name.includes("rubble") &&
        !name.includes("soil");

      if (child.material) {
        // Support either single material or material arrays
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const mat of mats) {
          if (mat instanceof THREE.MeshStandardMaterial) {
            // Authentic weathered concrete and mineral plaster roughness
            if (name.includes("concrete") || name.includes("plaster")) {
              mat.roughness = Math.max(0.68, mat.roughness ?? 0.8);
              mat.metalness = Math.min(0.15, mat.metalness ?? 0.05);
            } else if (name.includes("tatami")) {
              mat.roughness = Math.max(0.75, mat.roughness ?? 0.85);
            } else if (name.includes("wood")) {
              mat.roughness = Math.max(0.65, mat.roughness ?? 0.75);
            } else if (name.includes("metal") || name.includes("rust")) {
              mat.roughness = Math.max(0.45, mat.roughness ?? 0.6);
            } else if (name.includes("glass")) {
              mat.transparent = true;
              mat.opacity = 0.45;
              mat.roughness = 0.15;
            }

            if (name.includes("stain") || name.includes("decal")) {
              mat.transparent = true;
              mat.depthWrite = false;
            }
          }
        }
      }
    });

    return clone;
  }, [scene]);

  return <primitive object={model} dispose={null} />;
}

export default HashimaBlock65FullV1;

useGLTF.preload(BLOCK65_MODEL_PATH);
