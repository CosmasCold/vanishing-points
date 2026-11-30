"use client";

import { useEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { stElmoLifecycle } from "./StElmoLifecycleStore";
import {
  compileStElmoPrograms,
  compileStElmoShadowPrograms,
  getStElmoRenderTarget,
  initializeStElmoTextures,
  prepareStElmoProgramBindings,
} from "./StElmoShaderWarmup";

export default function StElmoPrecompileWarmup() {
  const { gl, scene, camera } = useThree();
  const lifetimeRef = useRef<{ cancelled: boolean } | null>(null);

  useEffect(() => {
    const lifetime = { cancelled: false };
    lifetimeRef.current = lifetime;

    const runWarmup = async () => {
      stElmoLifecycle.setStage("initializing-renderer", "Initializing renderer and waiting for environment...", 0.2);

      try {
        // Yield to allow initial layout to settle
        await new Promise((r) => setTimeout(r, 40));
        if (lifetime.cancelled) return;

        // 1. Wait for environment map from <Environment files={...} /> (up to 4.5s)
        const envStart = performance.now();
        while (!scene.environment && performance.now() - envStart < 4500) {
          await new Promise((r) => setTimeout(r, 40));
          if (lifetime.cancelled) return;
        }
        if (scene.environment) {
          stElmoLifecycle.setComponentReady("environment-sky");
        }

        // 2. Wait for core scene objects to mount
        const hasMeshes = (name: string) => {
          const root = scene.getObjectByName(name);
          if (!root) return false;
          let found = false;
          root.traverse((o) => {
            if ((o as THREE.Mesh).isMesh) found = true;
          });
          return found;
        };

        const mountStart = performance.now();
        while (
          (!hasMeshes("st-elmo-vegetation-manager") ||
           !hasMeshes("st-elmo-keeper-house-exterior") ||
           !hasMeshes("st-elmo-lighthouse-exterior")) &&
          performance.now() - mountStart < 4500
        ) {
          await new Promise((r) => setTimeout(r, 50));
          if (lifetime.cancelled) return;
        }

        stElmoLifecycle.setComponentReady("terrain");
        stElmoLifecycle.setComponentReady("vegetation");
        stElmoLifecycle.setComponentReady("keeper-house");
        stElmoLifecycle.setComponentReady("lighthouse");

        // 3. Wait for post-processing render target
        const ppStart = performance.now();
        while (!getStElmoRenderTarget() && performance.now() - ppStart < 2500) {
          await new Promise((r) => setTimeout(r, 40));
          if (lifetime.cancelled) return;
        }
        stElmoLifecycle.setComponentReady("post-processing");

        // 4. Collect all unique textures across the scene
        const uniqueTextures = new Set<THREE.Texture>();
        const candidateMeshes: THREE.Object3D[] = [];

        scene.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.isMesh || (obj as THREE.Points).isPoints) {
            candidateMeshes.push(obj);

            if (mesh.geometry && !mesh.geometry.boundingSphere) {
              mesh.geometry.computeBoundingSphere();
            }

            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const m of mats) {
              if (!m) continue;
              const slots = [
                "map", "normalMap", "roughnessMap", "metalnessMap",
                "aoMap", "emissiveMap", "alphaMap", "lightMap", "bumpMap",
                "clearcoatMap", "clearcoatNormalMap"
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

        // 5. Pre-upload textures in frame-budgeted slices
        stElmoLifecycle.setStage("loading-assets", "Pre-uploading textures to GPU VRAM...", 0.4);
        await initializeStElmoTextures(gl, uniqueTextures, () => lifetime.cancelled);
        if (lifetime.cancelled) return;

        // 6. Upfront Shader Variant Precompilation
        stElmoLifecycle.setStage("warming-shaders", "Precompiling St. Elmo shaders & shadow variants...", 0.65);
        const renderTarget = getStElmoRenderTarget();

        // Compile main beauty shaders
        await compileStElmoPrograms(
          gl,
          scene,
          camera,
          renderTarget,
          gl.shadowMap.enabled,
          scene.environment,
          () => lifetime.cancelled
        );
        if (lifetime.cancelled) return;

        // Compile flashlight shadow passes and depth materials
        await compileStElmoShadowPrograms(gl, scene, () => lifetime.cancelled);
        if (lifetime.cancelled) return;

        // 7. Reflect program uniforms & attributes in bounded slices
        stElmoLifecycle.setStage("initializing-postprocessing", "Preparing shader program bindings...", 0.85);
        await prepareStElmoProgramBindings(gl, () => lifetime.cancelled);
        if (lifetime.cancelled) return;

        // 8. Mark playable and complete warmup
        const totalPrograms = gl.info?.programs?.length ?? 0;
        stElmoLifecycle.setWarmupMetrics(candidateMeshes.length, totalPrograms);
        stElmoLifecycle.markPlayableReady();
        console.log(`[StElmoPrecompileWarmup] Complete: ${candidateMeshes.length} meshes, ${totalPrograms} programs, ${uniqueTextures.size} textures.`);
      } catch (err) {
        console.warn("[StElmoPrecompileWarmup] Non-fatal warmup notice:", err);
        stElmoLifecycle.markPlayableReady();
      }
    };

    void runWarmup();

    return () => {
      lifetime.cancelled = true;
    };
  }, [gl, scene, camera]);

  return null;
}
