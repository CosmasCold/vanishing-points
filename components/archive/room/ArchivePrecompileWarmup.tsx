"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { archiveLifecycle } from "./ArchiveLifecycleStore";
import { archiveInitScheduler } from "./ArchiveInitScheduler";
import { sanitizeScenePropMaterials } from "../ArchiveRoomBlockout";
import { ARCHIVE_ZONES } from "./ArchiveLocalShadows";
import {
  compileArchivePrograms,
  compileArchiveShadowPrograms,
  getArchiveRenderTarget,
  initializeArchiveTextures,
} from "./ArchiveShaderWarmup";

interface MaterialProgramSignature {
  key: string;
  representativeMesh: THREE.Mesh;
  isCritical: boolean;
}

function getMaterialShaderSignature(mat: THREE.Material, mesh: THREE.Mesh): string {
  let customKey = "";
  if (
    Object.prototype.hasOwnProperty.call(mat, "customProgramCacheKey") &&
    typeof (mat as any).customProgramCacheKey === "function"
  ) {
    try {
      customKey = (mat as any).customProgramCacheKey.call(mat) || "";
    } catch {}
  }

  const std = mat as THREE.MeshStandardMaterial;
  const phys = mat as THREE.MeshPhysicalMaterial;

  const hasMap = Boolean(std.map) ? "1" : "0";
  const hasRough = Boolean(std.roughnessMap) ? "1" : "0";
  const hasMetal = Boolean(std.metalnessMap) ? "1" : "0";
  const hasNorm = Boolean(std.normalMap) ? "1" : "0";
  const hasAo = Boolean(std.aoMap) ? "1" : "0";
  const hasEmiss = Boolean(std.emissiveMap) ? "1" : "0";
  const hasAlpha = Boolean(std.alphaMap) ? "1" : "0";
  const hasEnv = Boolean(std.envMap) ? "1" : "0";
  const hasLightMap = Boolean((std as any).lightMap) ? "1" : "0";
  const hasBump = Boolean(std.bumpMap) ? "1" : "0";
  const isTrans = mat.transparent ? "1" : "0";
  const hasAlphaTest = mat.alphaTest > 0 ? "1" : "0";
  const isFlat = Boolean((std as any).flatShading) ? "1" : "0";
  const isWire = Boolean((std as any).wireframe) ? "1" : "0";
  const isDoubleSide = mat.side === THREE.DoubleSide ? "1" : "0";
  const isInstanced = Boolean((mesh as any).isInstancedMesh) ? "1" : "0";
  const isSkinned = Boolean((mesh as any).isSkinnedMesh) ? "1" : "0";

  // Physical material specific attributes
  let physSig = "";
  if (phys.isMeshPhysicalMaterial) {
    const hasClearcoat = (phys.clearcoat ?? 0) > 0 || Boolean(phys.clearcoatMap) ? "1" : "0";
    const hasTransmission = (phys.transmission ?? 0) > 0 || Boolean(phys.transmissionMap) ? "1" : "0";
    const hasSheen = (phys.sheen ?? 0) > 0 ? "1" : "0";
    const hasIor = phys.ior !== 1.5 ? "1" : "0";
    physSig = `|cc:${hasClearcoat}|tr:${hasTransmission}|sh:${hasSheen}|ior:${hasIor}`;
  }

  // Material defines
  let definesSig = "";
  if (mat.defines && Object.keys(mat.defines).length > 0) {
    definesSig = `|def:${Object.keys(mat.defines).sort().join(",")}`;
  }

  return `${mat.type}|k:${customKey}|m:${hasMap}|r:${hasRough}|met:${hasMetal}|n:${hasNorm}|ao:${hasAo}|e:${hasEmiss}|a:${hasAlpha}|env:${hasEnv}|lm:${hasLightMap}|bmp:${hasBump}|t:${isTrans}|at:${hasAlphaTest}|fl:${isFlat}|wf:${isWire}|ds:${isDoubleSide}|inst:${isInstanced}|skin:${isSkinned}${physSig}${definesSig}`;
}

export default function ArchivePrecompileWarmup() {
  const { gl, scene, camera } = useThree();
  const lifetimeRef = useRef<{ cancelled: boolean } | null>(null);
  const repoWarmedRef = useRef(false);
  const corridorWarmedRef = useRef(false);
  const isBoostingRef = useRef(false);

  useEffect(() => {
    const lifetime = { cancelled: false };
    lifetimeRef.current = lifetime;
    archiveInitScheduler.reset();
    repoWarmedRef.current = false;
    corridorWarmedRef.current = false;
    isBoostingRef.current = false;

    const runProgressiveWarmup = async () => {
      const warmupStart = typeof performance !== "undefined" ? performance.now() : Date.now();
      const compiledProgramKeys = new Set<string>();
      // Internal phase marks. Without these the stage stream shows a gap between
      // "post-processing ready" and "Precompiling shaders" that no stage owns.
      const phases: Record<string, number> = {};
      const mark = (name: string) => {
        phases[name] = +(performance.now() - warmupStart).toFixed(1);
        phases[`${name}At`] = +performance.now().toFixed(1);
      };
      mark("start");

      try {
        // Yield to allow initial layout and React hydration to breathe
        await new Promise((resolve) => setTimeout(resolve, 32));
        if (lifetime.cancelled) return;

        // 1. Wait for environment probe to capture and apply scene.environment (up to 4.5s)
        const probeWaitStart = typeof performance !== "undefined" ? performance.now() : Date.now();
        while (
          !scene.environment &&
          !archiveLifecycle.getSnapshot().readyComponents["environment-probe"] &&
          (typeof performance !== "undefined" ? performance.now() : Date.now()) - probeWaitStart < 4500
        ) {
          await new Promise((r) => setTimeout(r, 40));
          if (lifetime.cancelled) return;
        }

        mark("environmentWaitEnd");

        const isArchiveScene = Boolean(
          scene.getObjectByName("archive-architecture-root") ||
          scene.getObjectByName("archive-carrel-zone-root") ||
          scene.getObjectByName("archive-repository-zone-root") ||
          scene.getObjectByName("archive-corridor-network-root")
        );

        // Wait for EffectComposer inputBuffer render target so shaders compile to the true MSAA half-float target format
        if (isArchiveScene) {
          const composerWaitStart = performance.now();
          while (!getArchiveRenderTarget() && performance.now() - composerWaitStart < 3000) {
            await new Promise((r) => setTimeout(r, 40));
            if (lifetime.cancelled) return;
          }
        }

        const hasMeshes = (root: THREE.Object3D | undefined | null) => {
          if (!root) return false;
          let count = 0;
          root.traverse((o) => { if ((o as THREE.Mesh).isMesh) count++; });
          return count > 0;
        };

        // Wait for all zone components to finish loading and mounting models, including distant subscenes and radiators
        if (isArchiveScene) {
          const mountWaitStart = typeof performance !== "undefined" ? performance.now() : Date.now();
          while (
            (!hasMeshes(scene.getObjectByName("archive-architecture-root")) ||
             !hasMeshes(scene.getObjectByName("archive-carrel-zone-root")) ||
             !hasMeshes(scene.getObjectByName("archive-repository-zone-root")) ||
             !hasMeshes(scene.getObjectByName("archive-corridor-network-root")) ||
             !hasMeshes(scene.getObjectByName("archive-radiator-layout")) ||
             !hasMeshes(scene.getObjectByName("stairwell-subscene-group")) ||
             !hasMeshes(scene.getObjectByName("records-room-subscene-group"))) &&
            (typeof performance !== "undefined" ? performance.now() : Date.now()) - mountWaitStart < 6000
          ) {
            await new Promise((r) => setTimeout(r, 50));
            if (lifetime.cancelled) return;
          }
        }

        mark("zoneMountWaitEnd");

        // Practical lights mount with their zone assets. Local-shadow
        // specialization is keyed by the live light registry, so compiling
        // before it settles leaves final variants to link on the first draw
        // during play (measured: +169 programs and a multi-second stall at the
        // corridor threshold). Wait for the visible light count to hold still.
        const visibleLightCount = () => {
          let count = 0;
          scene.traverseVisible((object) => {
            if ((object as THREE.PointLight).isPointLight || (object as THREE.SpotLight).isSpotLight) count++;
          });
          return count;
        };
        const settleStart = performance.now();
        let furthestChange = settleStart;
        let previousLightCount = visibleLightCount();
        while (previousLightCount > 0 && performance.now() - settleStart < 5000) {
          await new Promise((r) => setTimeout(r, 80));
          if (lifetime.cancelled) return;
          const nextLightCount = visibleLightCount();
          if (nextLightCount !== previousLightCount) {
            previousLightCount = nextLightCount;
            furthestChange = performance.now();
          } else if (performance.now() - furthestChange > 480) break;
        }
        mark("lightSettleEnd");

        // 2. Ensure all scene prop materials have specular AA and final cache keys applied
        sanitizeScenePropMaterials(scene);
        mark("sanitizeEnd");

        // 3. Prepare local shadow zone variants for all meshes across the entire scene
        // so every object has its final zone variant assigned before precompilation
        const prepareLocalShadows = (scene.userData as Record<string, unknown>).archiveLocalShadowsPrepare as
          | ((root?: THREE.Object3D, cam?: THREE.Camera) => void)
          | undefined;
        if (typeof prepareLocalShadows === "function") {
          prepareLocalShadows(scene, camera);
        }
        scene.updateWorldMatrix(true, true);
        mark("localShadowsPrepareEnd");

        // 4. Progressive Readiness Tiers:
        // Compile shaders for all scene renderables: Architecture, Carrel 7-B, Repository,
        // Corridor Network, Stairwell, Records Room, Flashlight, Doors, and Drawers concurrently.
        const tier1Root = new THREE.Group();
        tier1Root.userData.archiveWarmupWorldMatricesCurrent = true;
        const tier1Objs: THREE.Object3D[] = [];
        const seenObjs = new Set<THREE.Object3D>();

        scene.traverse((o) => {
          if (((o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints) && !seenObjs.has(o)) {
            seenObjs.add(o);
            tier1Objs.push(o);
          }
        });
        tier1Root.traverse = (cb) => { tier1Objs.forEach(cb); };
        tier1Root.userData.archiveTier1ObjectCount = tier1Objs.length;

        const hasAsync = typeof (gl as any).compileAsync === "function";

        archiveLifecycle.setStage(
          "warming-shaders",
          "Precompiling Archive shaders & shadow passes...",
          0.60,
        );

        if (hasAsync) {
          await compileArchivePrograms(gl, scene, camera, getArchiveRenderTarget(), gl.shadowMap.enabled, scene.environment, () => lifetime.cancelled, tier1Root);
          if (lifetime.cancelled) return;
          if (typeof compileArchiveShadowPrograms === "function") {
            await compileArchiveShadowPrograms(gl, scene, () => lifetime.cancelled, tier1Root);
          }
        } else if (gl.compile) {
          gl.compile(tier1Root, camera, scene);
          if (typeof compileArchiveShadowPrograms === "function") {
            await compileArchiveShadowPrograms(gl, scene, () => lifetime.cancelled, tier1Root);
          }
        }
        if (lifetime.cancelled) return;

        // Precompile dynamic handheld objects (flashlight) across all 9 spatial zones
        // so moving between zones never triggers on-the-fly shader compilation during play
        const flashlight = scene.getObjectByName("archive-pocket-flashlight");
        if (flashlight && Array.isArray(ARCHIVE_ZONES) && ARCHIVE_ZONES.length > 0) {
          const origPos = flashlight.position.clone();
          const zoneCenter = new THREE.Vector3();
          for (let z = 0; z < ARCHIVE_ZONES.length; z++) {
            ARCHIVE_ZONES[z].box.getCenter(zoneCenter);
            flashlight.position.copy(zoneCenter);
            flashlight.updateWorldMatrix(true, true);
            if (hasAsync) {
              await compileArchivePrograms(gl, scene, camera, getArchiveRenderTarget(), gl.shadowMap.enabled, scene.environment, () => lifetime.cancelled, flashlight);
            } else if (gl.compile) {
              gl.compile(flashlight, camera, scene);
            }
            if (lifetime.cancelled) return;
          }
          flashlight.position.copy(origPos);
          flashlight.updateWorldMatrix(true, true);
        }
        if (lifetime.cancelled) return;
        mark("tier1CompileEnd");

        // Collect textures and program signatures across initial playable area
        const allTextures = new Set<THREE.Texture>();

        tier1Root.traverse((obj) => {
          if (!(obj as THREE.Mesh).isMesh) return;
          const mesh = obj as THREE.Mesh;
          if (!mesh.geometry) return;

          if (!mesh.geometry.boundingSphere) {
            mesh.geometry.computeBoundingSphere();
          }

          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const mat of mats) {
            if (!mat) continue;

            const progKey = getMaterialShaderSignature(mat, mesh);
            compiledProgramKeys.add(progKey);

            // Include bump/displacement, light maps and physical-layer maps too.
            for (const tex of Object.values(mat)) {
              if (tex && (tex as THREE.Texture).isTexture) {
                allTextures.add(tex as THREE.Texture);
              }
            }
          }
        });

        // Initialize Archive textures on the GPU before releasing gameplay readiness
        archiveLifecycle.setStage(
          "warming-shaders",
          `Initializing ${allTextures.size} Archive textures...`,
          0.85,
        );

        mark("textureCollectEnd");
        const uploadMetrics = await initializeArchiveTextures(gl, allTextures, () => lifetime.cancelled);
        if (lifetime.cancelled) return;
        mark("textureUploadEnd");

        // Release readiness gate once all zones, textures, and passes are fully compiled!
        const tier1Programs = gl.info.programs?.length ?? compiledProgramKeys.size;
        archiveLifecycle.reportCriticalWarmupComplete(tier1Programs, tier1Programs);
        archiveLifecycle.reportWarmupComplete(tier1Programs, tier1Programs);
        corridorWarmedRef.current = true;
        repoWarmedRef.current = true;

        const warmupEnd = typeof performance !== "undefined" ? performance.now() : Date.now();
        const warmupDuration = +(warmupEnd - warmupStart).toFixed(2);

        const win = typeof window !== "undefined" ? (window as unknown as any) : {};
        if (!win.__archiveWarmupInstrumentation) {
          win.__archiveWarmupInstrumentation = {};
        }
        win.__archiveWarmupInstrumentation.criticalDurationMs = warmupDuration;
        win.__archiveWarmupInstrumentation.totalDurationMs = warmupDuration;
        win.__archiveWarmupInstrumentation.criticalPrograms = tier1Programs;
        win.__archiveWarmupInstrumentation.totalPrograms = tier1Programs;
        win.__archiveWarmupInstrumentation.criticalTextures = allTextures.size;
        win.__archiveWarmupInstrumentation.totalTextures = allTextures.size;
        win.__archiveWarmupInstrumentation.textureUploads = uploadMetrics;
        win.__archiveWarmupInstrumentation.phases = phases;
        win.__archiveWarmupInstrumentation.tier1Objects = (tier1Root as unknown as { userData?: { archiveTier1ObjectCount?: number } })?.userData?.archiveTier1ObjectCount ?? null;

        console.log(
          `[ArchivePrecompileWarmup] Tier 1 Critical Warmup complete in ${warmupDuration}ms (${tier1Programs} programs, ${allTextures.size} textures). Loading screen released.`,
        );
      } catch (err) {
        if (lifetime.cancelled) return;
        console.warn("[ArchivePrecompileWarmup] Critical warmup notice:", err);
        archiveLifecycle.setError('Archive shader or texture warmup failed', String(err));
      }
    };

    void runProgressiveWarmup();
    return () => {
      lifetime.cancelled = true;
      archiveInitScheduler.cancel("archive-tier2-repository");
      archiveInitScheduler.cancel("archive-tier2-corridor");
    };
  }, [gl, scene, camera]);

  // Tier 2: Progressive Corridor Network Compilation fallback (already covered in Tier 1)
  useFrame(({ camera }) => {
    if (corridorWarmedRef.current) {
      return;
    }

    const corridorRoot =
      scene.getObjectByName("archive-corridor-network-root") ||
      scene.getObjectByName("archive-corridor-network");

    if (corridorRoot && !corridorWarmedRef.current && archiveLifecycle.isWarmupComplete()) {
      const lifetime = lifetimeRef.current;
      if (!lifetime || lifetime.cancelled) return;
      corridorWarmedRef.current = true;
      const hasAsync = typeof (gl as any).compileAsync === "function";

      void archiveInitScheduler.schedule(
        "archive-tier2-corridor",
        "Compile Corridor Network Shaders & Textures",
        isBoostingRef.current ? "critical" : "normal",
        async () => {
          if (lifetime.cancelled) return;
          const t0 = performance.now();
          sanitizeScenePropMaterials(corridorRoot);
          if (hasAsync) {
            await compileArchivePrograms(gl, scene, camera, getArchiveRenderTarget(), gl.shadowMap.enabled, scene.environment, () => lifetime.cancelled, corridorRoot);
          } else if (gl.compile) {
            gl.compile(corridorRoot, camera, scene);
          }
          if (lifetime.cancelled) return;

          const corridorTextures = new Set<THREE.Texture>();
          corridorRoot.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              const m = (obj as THREE.Mesh).material;
              const mats = Array.isArray(m) ? m : [m];
              mats.forEach((mat) => {
                if (!mat) return;
                Object.values(mat).forEach(t => {
                  if ((t as THREE.Texture)?.isTexture) corridorTextures.add(t as THREE.Texture);
                });
              });
            }
          });

          await initializeArchiveTextures(gl, corridorTextures, () => lifetime.cancelled);
          if (lifetime.cancelled) return;

          const totalPrograms = gl.info.programs?.length || 0;
          archiveLifecycle.updateWarmup(totalPrograms, totalPrograms);

          const win = typeof window !== "undefined" ? (window as unknown as any) : {};
          if (win.__archiveWarmupInstrumentation) {
            win.__archiveWarmupInstrumentation.totalPrograms = totalPrograms;
          }

          console.log(
            `[ArchivePrecompileWarmup] Tier 2 Corridor compiled in ${+(performance.now() - t0).toFixed(1)}ms (${totalPrograms} programs total)`,
          );
        },
      ).catch(error => {
        if (!lifetime.cancelled) archiveLifecycle.setError('Corridor warmup failed', String(error));
      });
    }

    // Dynamic locomotion priority boost when approaching corridor
    const zPos = camera.position.z;
    const xPos = camera.position.x;
    if ((xPos > 4.0 || zPos > 8.0) && !isBoostingRef.current) {
      isBoostingRef.current = true;
      archiveInitScheduler.boostPriority("archive-tier2-corridor", "critical");
    }
  });

  return null;
}
