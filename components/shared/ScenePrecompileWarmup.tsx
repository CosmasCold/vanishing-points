"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";

export interface ScenePrecompileWarmupProps {
  onWarmupComplete?: () => void;
  freezeStaticMatrices?: boolean;
}

/**
 * Universal Scene Precompile & Warmup Component
 * 
 * 1. Runs gl.compile(scene, camera) during loading overlays so WebGL shader programs
 *    are compiled and linked upfront, eliminating camera-turn frame drops.
 * 2. Pre-uploads textures asynchronously using requestIdleCallback / sliced batches.
 * 3. Enforces frustumCulled = true on all static prop meshes and particle systems.
 * 4. Freezes matrixAutoUpdate = false on static meshes to eliminate redundant CPU matrix updates.
 */
export function ScenePrecompileWarmup({
  onWarmupComplete,
  freezeStaticMatrices = true,
}: ScenePrecompileWarmupProps) {
  const { gl, scene, camera } = useThree();
  const warmedRef = useRef(false);

  useEffect(() => {
    if (warmedRef.current) return;
    warmedRef.current = true;

    const runWarmup = async () => {
      try {
        // 1. Upfront Shader Program Compilation
        // Compiles all active materials in the scene against the current camera frustum and lights
        // Utilizing KHR_parallel_shader_compile non-blocking asynchronous compilation when available.
        const hasAsync = typeof (gl as any).compileAsync === "function";
        if (hasAsync) {
          try {
            await (gl as any).compileAsync(scene, camera);
          } catch (e) {
            console.warn("[ScenePrecompileWarmup] gl.compileAsync warning:", e);
          }
        } else if (gl.compile) {
          try {
            gl.compile(scene, camera);
          } catch (e) {
            console.warn("[ScenePrecompileWarmup] gl.compile warning:", e);
          }
        }

        // 2. Frustum Culling & Static Matrix Freezing
        const uniqueTextures = new Set<THREE.Texture>();

        scene.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            // Preserve deliberate culling policy for shader-displaced meshes.

            // Compute bounding sphere once for accurate, zero-cost culling
            if (mesh.geometry && !mesh.geometry.boundingSphere) {
              mesh.geometry.computeBoundingSphere();
            }

            // Freeze static matrix updates on non-animated props
            if (
              freezeStaticMatrices &&
              mesh.matrixAutoUpdate &&
              !mesh.userData?.isDynamic &&
              !mesh.userData?.isInteractive &&
              !mesh.userData?.isAnimated
            ) {
              // Baked GLTF meshes already have matrixAutoUpdate=false and an
              // authored matrix. updateMatrix() would replace it with identity
              // TRS and collapse unrelated parts onto their parent's origin.
              mesh.updateMatrix();
              mesh.updateMatrixWorld();
              mesh.matrixAutoUpdate = false;
            }

            // Collect textures for asynchronous GPU pre-upload
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const m of mats) {
              if (!m) continue;
              const slots = [
                "map", "normalMap", "roughnessMap", "metalnessMap",
                "aoMap", "emissiveMap", "alphaMap", "lightMap"
              ] as const;
              for (const slot of slots) {
                const tex = (m as unknown as Record<string, unknown>)[slot];
                if (tex && (tex as THREE.Texture).isTexture) {
                  uniqueTextures.add(tex as THREE.Texture);
                }
              }
            }
          }
        });

        // 3. Frame-Paced Asynchronous Texture Uploads
        const textures = Array.from(uniqueTextures);
        const batchSize = 6;

        const uploadBatch = (startIndex: number) => {
          return new Promise<void>((resolve) => {
            const schedule =
              typeof requestIdleCallback !== "undefined"
                ? (cb: () => void) => requestIdleCallback(cb, { timeout: 30 })
                : (cb: () => void) => setTimeout(cb, 16);

            schedule(() => {
              const end = Math.min(startIndex + batchSize, textures.length);
              for (let i = startIndex; i < end; i++) {
                try {
                  gl.initTexture(textures[i]);
                } catch {}
              }
              resolve();
            });
          });
        };

        for (let i = 0; i < textures.length; i += batchSize) {
          await uploadBatch(i);
        }

        onWarmupComplete?.();
      } catch (err) {
        console.warn("[ScenePrecompileWarmup] Non-fatal error during warmup:", err);
        onWarmupComplete?.();
      }
    };

    void runWarmup();
  }, [gl, scene, camera, freezeStaticMatrices, onWarmupComplete]);

  return null;
}

export default ScenePrecompileWarmup;
