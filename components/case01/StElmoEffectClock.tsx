"use client";

import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

/**
 * Keeps St. Elmo's shader-driven effects synchronized with one scene clock.
 *
 * Some vegetation materials are created by separate scene systems, so updating
 * only StElmoVegetationManager's private material list leaves a subset frozen.
 * This small coordinator periodically discovers all marked wind materials and
 * the player-centered rain material, then updates their live uniforms together.
 * It owns no geometry, materials, or textures and therefore performs no cleanup.
 */
export default function StElmoEffectClock() {
  const { scene, camera } = useThree();
  const lastScanTime = useRef(Number.NEGATIVE_INFINITY);
  const windMaterials = useRef<THREE.Material[]>([]);
  const rainMaterials = useRef<THREE.ShaderMaterial[]>([]);
  const lastReportedCounts = useRef({ wind: -1, rain: -1 });
  const cameraWorldPosition = useRef(new THREE.Vector3());
  const cameraWorldDirection = useRef(new THREE.Vector3());

  useFrame((state) => {
    const time = state.clock.getElapsedTime();

    // The environment streams in asynchronously. Rescan at a low rate so late
    // mounted vegetation and rain objects are picked up without traversing the
    // entire scene on every rendered frame.
    if (time - lastScanTime.current >= 1.0) {
      const nextWind = new Set<THREE.Material>();
      const nextRain = new Set<THREE.ShaderMaterial>();

      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh || !mesh.geometry) return;

        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];

        for (const material of materials) {
          const userData = material.userData as {
            stElmoWindEnabled?: boolean;
            stElmoWindUniform?: { value: number };
          };
          if (userData.stElmoWindEnabled && userData.stElmoWindUniform) {
            nextWind.add(material);
          }
        }

        // The optimized, player-following rain uses aOffset for GPU particles
        // and these three uniforms. Ignore the small sea-spray particle mesh.
        const offsets = mesh.geometry.getAttribute("aOffset");
        if (offsets && offsets.count >= 4000) {
          for (const material of materials) {
            if (!(material instanceof THREE.ShaderMaterial)) continue;
            const uniforms = material.uniforms;
            if (uniforms?.uTime && uniforms?.uCameraPos && uniforms?.uCameraDir) {
              nextRain.add(material);
            }
          }
        }
      });

      windMaterials.current = [...nextWind];
      rainMaterials.current = [...nextRain];
      lastScanTime.current = time;

      if (
        process.env.NODE_ENV !== "production" &&
        (lastReportedCounts.current.wind !== nextWind.size ||
          lastReportedCounts.current.rain !== nextRain.size)
      ) {
        console.info(
          `[ST ELMO EFFECT CLOCK] Wind materials: ${nextWind.size}; player-following rain materials: ${nextRain.size}`,
        );
        lastReportedCounts.current = { wind: nextWind.size, rain: nextRain.size };
      }
    }

    // Write through each material's shared userData uniform object. The wind
    // shader's onBeforeCompile hook uses that same object as uStElmoWindTime.
    for (const material of windMaterials.current) {
      const userData = material.userData as {
        stElmoWindUniform?: { value: number };
      };
      if (userData.stElmoWindUniform) userData.stElmoWindUniform.value = time;
    }

    // Keep the rain's time and player-relative camera uniforms in sync even if
    // a component-local effect/ref was reset during development remounting.
    camera.getWorldPosition(cameraWorldPosition.current);
    camera.getWorldDirection(cameraWorldDirection.current);

    for (const material of rainMaterials.current) {
      const uniforms = material.uniforms;
      if (uniforms.uTime) uniforms.uTime.value = time;
      if (uniforms.uCameraPos?.value?.copy) {
        uniforms.uCameraPos.value.copy(cameraWorldPosition.current);
      }
      if (uniforms.uCameraDir?.value?.copy) {
        uniforms.uCameraDir.value.copy(cameraWorldDirection.current);
      }
    }
  });

  return null;
}
