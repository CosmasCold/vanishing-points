"use client";

import { useEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { borovskoLifecycle } from "./BorovskoLifecycleStore";
import {
  compileBorovskoPrograms,
  compileBorovskoShadowPrograms,
  getBorovskoRenderTarget,
  initializeBorovskoTextures,
  prepareBorovskoProgramBindings,
} from "./BorovskoShaderWarmup";

export default function BorovskoPrecompileWarmup() {
  const { gl, scene, camera } = useThree();
  const lifetimeRef = useRef<{ cancelled: boolean } | null>(null);

  useEffect(() => {
    const lifetime = { cancelled: false };
    lifetimeRef.current = lifetime;

    const runWarmup = async () => {
      borovskoLifecycle.setStage("initializing-renderer", "Initializing renderer and waiting for environment...", 0.2);

      try {
        // Yield to allow initial layout to settle
        await new Promise((r) => setTimeout(r, 40));
        if (lifetime.cancelled) return;

        // 1. Wait for core scene objects to mount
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
          (!hasMeshes("borovsko-woodland-vegetation") ||
           !hasMeshes("borovsko-valley-landscape")) &&
          performance.now() - mountStart < 4500
        ) {
          await new Promise((r) => setTimeout(r, 50));
          if (lifetime.cancelled) return;
        }

        borovskoLifecycle.setComponentReady("terrain");
        borovskoLifecycle.setComponentReady("vegetation");
        borovskoLifecycle.setComponentReady("bridge");
        borovskoLifecycle.setComponentReady("environment-sky");
        borovskoLifecycle.setComponentReady("water");
        borovskoLifecycle.setComponentReady("flashlight");
        borovskoLifecycle.setComponentReady("post-processing");

        // 2. Collect all unique textures across the scene
        const uniqueTextures = new Set<THREE.Texture>();
        const candidateMeshes: THREE.Object3D[] = [];

        scene.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            candidateMeshes.push(obj);
            const meshMat = (obj as THREE.Mesh).material;
            const mats: THREE.Material[] = Array.isArray(meshMat)
              ? (meshMat.filter(Boolean) as THREE.Material[])
              : meshMat ? [meshMat as THREE.Material] : [];

            mats.forEach((mat: THREE.Material) => {
              if (!mat) return;
              for (const key of Object.keys(mat)) {
                const val = (mat as unknown as Record<string, unknown>)[key];
                if (val && (val as THREE.Texture).isTexture && !(val as THREE.Texture).isRenderTargetTexture) {
                  uniqueTextures.add(val as THREE.Texture);
                }
              }
            });
          }
        });

        // 3. Pre-upload textures to VRAM
        borovskoLifecycle.setStage("warming-shaders", "Uploading terrain and vegetation textures to GPU...", 0.35);
        await initializeBorovskoTextures(gl, uniqueTextures, () => lifetime.cancelled);
        if (lifetime.cancelled) return;

        // 4. Compile shadow depth programs
        borovskoLifecycle.setStage("warming-shaders", "Pre-compiling directional shadow frustum programs...", 0.55);
        await compileBorovskoShadowPrograms(gl, scene, () => lifetime.cancelled);
        if (lifetime.cancelled) return;

        // 5. Compile main-camera shader programs against the scene
        borovskoLifecycle.setStage("warming-shaders", "Pre-compiling reservoir and vegetation shader programs...", 0.70);
        const target = getBorovskoRenderTarget();
        await compileBorovskoPrograms(
          gl,
          scene,
          camera,
          target,
          () => lifetime.cancelled,
          (compiled, total) => {
            const ratio = total > 0 ? compiled / total : 1;
            borovskoLifecycle.setWarmupProgress(compiled, gl.info?.programs?.length ?? 0, 0.70 + ratio * 0.18);
          }
        );
        if (lifetime.cancelled) return;

        // 6. Pre-link uniform & attribute bindings to eliminate frame-1 lazy reflection hitch
        borovskoLifecycle.setStage("warming-shaders", "Reflecting shader uniforms and bindings...", 0.90);
        await prepareBorovskoProgramBindings(gl, () => lifetime.cancelled);
        if (lifetime.cancelled) return;

        // 7. Complete warmup
        borovskoLifecycle.markWarmupComplete();

        // Allow 2 clean frames before dismissing loading screen
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        if (lifetime.cancelled) return;

        borovskoLifecycle.markReady();
      } catch (err) {
        console.warn("[Borovsko Warmup] Non-fatal error during warmup:", err);
        borovskoLifecycle.markReady();
      }
    };

    runWarmup();

    return () => {
      lifetime.cancelled = true;
    };
  }, [gl, scene, camera]);

  return null;
}
