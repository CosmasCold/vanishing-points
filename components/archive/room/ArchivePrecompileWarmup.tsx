"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { archiveLifecycle } from "./ArchiveLifecycleStore";
import { archiveInitScheduler } from "./ArchiveInitScheduler";
import {
  compileArchivePrograms,
  compileArchiveShadowPrograms,
  getArchiveRenderTarget,
  initializeArchiveTextures,
} from "./ArchiveShaderWarmup";

const TIER1_FULL_ROOT_NAMES = [
  "archive-architecture-root",
  "archive-carrel-zone-root",
  "archive-radiator-carrel",
  "archive-indirect-lighting",
  "archive-pocket-flashlight",
  "investigator-flashlight-holder",
  "investigator-flashlight-volumetric-beam",
] as const;

const TIER1_PROXIMITY_ROOT_NAMES = [
  "archive-repository-zone-root",
  "archive-radiator-repository",
] as const;

const TIER1_OPENING_CAMERA_POS = new THREE.Vector3(0.9, 1.7, 4.2);
const TIER1_REPOSITORY_CENTER_RANGE_M = 8.5;

const TIER2_ROOT_NAMES = [
  "archive-corridor-network-root",
  "archive-west-corridor-network-root",
  "archive-radiator-corridor",
  "archive-radiator-tjunction",
  "archive-radiator-records",
  "archive-radiator-stairwell",
  "archive-radiator-west-corridor",
  "archive-radiator-west-tjunction",
] as const;

function isRenderableObject(object: THREE.Object3D): boolean {
  return Boolean(
    (object as THREE.Mesh).isMesh ||
      (object as THREE.Points).isPoints ||
      (object as THREE.Line).isLine ||
      (object as THREE.Sprite).isSprite,
  );
}

const _tier1ScratchBox = new THREE.Box3();
const _tier1ScratchCenter = new THREE.Vector3();
const _tier1ScratchSize = new THREE.Vector3(0.5, 0.5, 0.5);
const _tier1FrustumMatrix = new THREE.Matrix4();
const _tier1OpeningFrustum = new THREE.Frustum();

function computeWorldBounds(object: THREE.Object3D, out: THREE.Box3): THREE.Box3 {
  const batched = object as THREE.BatchedMesh;
  if (batched.isBatchedMesh || (object as THREE.InstancedMesh).isInstancedMesh) {
    if (!batched.boundingBox) batched.computeBoundingBox();
    if (batched.boundingBox) {
      return out.copy(batched.boundingBox).applyMatrix4(object.matrixWorld);
    }
  }
  const mesh = object as THREE.Mesh;
  if (mesh.geometry) {
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    if (mesh.geometry.boundingBox) {
      return out.copy(mesh.geometry.boundingBox).applyMatrix4(object.matrixWorld);
    }
  }
  object.getWorldPosition(_tier1ScratchCenter);
  return out.setFromCenterAndSize(_tier1ScratchCenter, _tier1ScratchSize);
}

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
  const deferredRepoObjsRef = useRef<THREE.Object3D[]>([]);
  const uploadedTexturesRef = useRef<Set<THREE.Texture>>(new Set());

  useEffect(() => {
    const lifetime = { cancelled: false };
    lifetimeRef.current = lifetime;
    archiveInitScheduler.reset();
    repoWarmedRef.current = false;
    corridorWarmedRef.current = false;
    isBoostingRef.current = false;
    deferredRepoObjsRef.current = [];
    uploadedTexturesRef.current = new Set();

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

        // Wait strictly for starting playable roots (Carrel 7-B, Repository, Architecture,
        // starting radiators, and pocket flashlight) — never block on corridor/stairwell/records subscenes.
        if (isArchiveScene) {
          const mountWaitStart = typeof performance !== "undefined" ? performance.now() : Date.now();
          while (
            (!hasMeshes(scene.getObjectByName("archive-architecture-root")) ||
             !hasMeshes(scene.getObjectByName("archive-carrel-zone-root")) ||
             !hasMeshes(scene.getObjectByName("archive-repository-zone-root")) ||
             !hasMeshes(scene.getObjectByName("archive-radiator-carrel")) ||
             !hasMeshes(scene.getObjectByName("archive-radiator-repository")) ||
             !(scene.getObjectByName("archive-pocket-flashlight") || scene.getObjectByName("investigator-flashlight-holder"))) &&
            (typeof performance !== "undefined" ? performance.now() : Date.now()) - mountWaitStart < 3500
          ) {
            await new Promise((r) => setTimeout(r, 40));
            if (lifetime.cancelled) return;
          }
        }

        mark("zoneMountWaitEnd");

        // Keep the light-settle wait short (~120ms stability window, 600ms cap)
        // so Tier 1 does not stall waiting on slow background mounts.
        const visibleSceneLightCount = () => {
          let count = 0;
          scene.traverseVisible((object) => {
            if ((object as THREE.PointLight).isPointLight || (object as THREE.SpotLight).isSpotLight) count++;
          });
          return count;
        };
        const settleStart = performance.now();
        let furthestChange = settleStart;
        let previousLightCount = visibleSceneLightCount();
        while (previousLightCount > 0 && performance.now() - settleStart < 600) {
          await new Promise((r) => setTimeout(r, 40));
          if (lifetime.cancelled) return;
          const nextLightCount = visibleSceneLightCount();
          if (nextLightCount !== previousLightCount) {
            previousLightCount = nextLightCount;
            furthestChange = performance.now();
          } else if (performance.now() - furthestChange > 120) break;
        }
        mark("lightSettleEnd");

        // 2. Ensure all scene prop materials have specular AA and final cache keys applied
        mark("sanitizeEnd");

        // 3. Collect Tier 1 starting playable roots + opening-frustum / ~10m Repository subset
        scene.updateWorldMatrix(true, true);
        camera.updateMatrixWorld(true);
        const persp = camera as THREE.PerspectiveCamera;
        const aspect = persp.aspect > 0 ? persp.aspect : 16 / 9;
        const openingCam = new THREE.PerspectiveCamera(55, aspect, 0.01, 30);
        openingCam.position.copy(TIER1_OPENING_CAMERA_POS);
        openingCam.quaternion.copy(camera.quaternion);
        openingCam.updateMatrixWorld(true);
        openingCam.updateProjectionMatrix();
        _tier1FrustumMatrix.multiplyMatrices(openingCam.projectionMatrix, openingCam.matrixWorldInverse);
        _tier1OpeningFrustum.setFromProjectionMatrix(_tier1FrustumMatrix);

        const tier1Root = new THREE.Group();
        tier1Root.userData.archiveWarmupWorldMatricesCurrent = true;
        const tier1Objs: THREE.Object3D[] = [];
        const deferredObjs: THREE.Object3D[] = [];
        const seenObjs = new Set<THREE.Object3D>();
        const seenDeferred = new Set<THREE.Object3D>();

        for (const rootName of TIER1_FULL_ROOT_NAMES) {
          const rootObj = scene.getObjectByName(rootName);
          if (!rootObj) continue;
          rootObj.traverse((o) => {
            if (isRenderableObject(o) && !seenObjs.has(o)) {
              seenObjs.add(o);
              tier1Objs.push(o);
            }
          });
        }

        for (const rootName of TIER1_PROXIMITY_ROOT_NAMES) {
          const rootObj = scene.getObjectByName(rootName);
          if (!rootObj) continue;
          rootObj.traverse((o) => {
            if (!isRenderableObject(o) || seenObjs.has(o)) return;
            const box = computeWorldBounds(o, _tier1ScratchBox);
            box.getCenter(_tier1ScratchCenter);
            const withinRange =
              _tier1ScratchCenter.distanceTo(TIER1_OPENING_CAMERA_POS) <= TIER1_REPOSITORY_CENTER_RANGE_M ||
              _tier1OpeningFrustum.intersectsBox(box);
            if (withinRange) {
              seenObjs.add(o);
              tier1Objs.push(o);
            } else if (!seenDeferred.has(o)) {
              seenDeferred.add(o);
              deferredObjs.push(o);
            }
          });
        }
        deferredRepoObjsRef.current = deferredObjs;
        tier1Root.traverse = (cb) => { tier1Objs.forEach(cb); };
        tier1Root.userData.archiveTier1ObjectCount = tier1Objs.length;
        tier1Root.userData.archiveTier1DeferredRepoCount = deferredObjs.length;

        const prepareLocalShadows = (scene.userData as Record<string, unknown>).archiveLocalShadowsPrepare as
          | ((root?: THREE.Object3D, cam?: THREE.Camera) => void)
          | undefined;
        if (typeof prepareLocalShadows === "function") {
          prepareLocalShadows(tier1Root, camera);
        }
        mark("localShadowsPrepareEnd");

        // 4. Progressive Readiness Tiers:
        // Compile shaders for Tier 1 starting playable roots only (Carrel 7-B,
        // Architecture, opening Repository subset, and active flashlight rig).
        archiveLifecycle.setStage(
          "warming-shaders",
          "Precompiling Archive shaders & shadow passes...",
          0.60,
        );

        await compileArchivePrograms(gl, scene, camera, getArchiveRenderTarget(), gl.shadowMap.enabled, scene.environment, () => lifetime.cancelled, tier1Root);
        if (lifetime.cancelled) return;
        if (typeof compileArchiveShadowPrograms === "function") {
          await compileArchiveShadowPrograms(gl, scene, () => lifetime.cancelled, tier1Root);
        }
        if (lifetime.cancelled) return;
        mark("tier1CompileEnd");

        // Collect textures and program signatures across Tier 1 compiled objects only;
        // textures unique to deferred Repository / Corridor objects upload in Tier 2.
        const tier1Textures = new Set<THREE.Texture>();

        tier1Root.traverse((obj) => {
          if (!isRenderableObject(obj)) return;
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
              if (tex && (tex as THREE.Texture).isTexture && !(tex as THREE.Texture).isRenderTargetTexture) {
                tier1Textures.add(tex as THREE.Texture);
                uploadedTexturesRef.current.add(tex as THREE.Texture);
              }
            }
          }
        });

        // Initialize Tier 1 Archive textures on the GPU before releasing gameplay readiness
        archiveLifecycle.setStage(
          "warming-shaders",
          `Initializing ${tier1Textures.size} Archive textures...`,
          0.85,
        );

        mark("textureCollectEnd");
        const uploadMetrics = await initializeArchiveTextures(gl, tier1Textures, () => lifetime.cancelled);
        if (lifetime.cancelled) return;
        mark("textureUploadEnd");

        // Release readiness gate once starting playable zones, textures, and passes are compiled
        const tier1Programs = gl.info.programs?.length ?? compiledProgramKeys.size;
        archiveLifecycle.reportCriticalWarmupComplete(tier1Programs, tier1Programs);
        archiveLifecycle.reportWarmupComplete(tier1Programs, tier1Programs);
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
        win.__archiveWarmupInstrumentation.criticalTextures = tier1Textures.size;
        win.__archiveWarmupInstrumentation.totalTextures = tier1Textures.size;
        win.__archiveWarmupInstrumentation.textureUploads = uploadMetrics;
        win.__archiveWarmupInstrumentation.phases = phases;
        win.__archiveWarmupInstrumentation.tier1Objects = (tier1Root as unknown as { userData?: { archiveTier1ObjectCount?: number } })?.userData?.archiveTier1ObjectCount ?? null;
        win.__archiveWarmupInstrumentation.tier1DeferredRepoObjects = deferredObjs.length;

        console.log(
          `[ArchivePrecompileWarmup] Tier 1 Critical Warmup complete in ${warmupDuration}ms (${tier1Programs} programs, ${tier1Textures.size} textures, ${deferredObjs.length} deferred repo objects). Loading screen released.`,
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

  // Tier 2: Progressive background warmup for East & West Corridor networks and remaining radiators
  useFrame(({ camera }) => {
    // Dynamic locomotion priority boost when approaching either corridor
    if ((Math.abs(camera.position.x) > 3.5 || camera.position.z > 7.5) && !isBoostingRef.current) {
      isBoostingRef.current = true;
      archiveInitScheduler.boostPriority("archive-tier2-corridor", "critical");
    }

    if (corridorWarmedRef.current || !archiveLifecycle.isWarmupComplete() || archiveLifecycle.getSnapshot().stage !== "ready") {
      return;
    }

    const corridorRoot =
      scene.getObjectByName("archive-corridor-network-root") ||
      scene.getObjectByName("archive-corridor-network");
    const westCorridorRoot = scene.getObjectByName("archive-west-corridor-network-root");

    if (corridorRoot || westCorridorRoot || deferredRepoObjsRef.current.length > 0) {
      const lifetime = lifetimeRef.current;
      if (!lifetime || lifetime.cancelled) return;
      corridorWarmedRef.current = true;

      void archiveInitScheduler.schedule(
        "archive-tier2-corridor",
        "Compile Deferred Repository & Corridor Shaders & Textures",
        isBoostingRef.current ? "critical" : "normal",
        async () => {
          if (lifetime.cancelled) return;
          const t0 = performance.now();

          const tier2Objs: THREE.Object3D[] = [];
          const seenTier2 = new Set<THREE.Object3D>();
          for (const deferred of deferredRepoObjsRef.current) {
            if (!seenTier2.has(deferred)) {
              seenTier2.add(deferred);
              tier2Objs.push(deferred);
            }
          }
          for (const rootName of TIER2_ROOT_NAMES) {
            const rootObj = scene.getObjectByName(rootName);
            if (!rootObj) continue;
            rootObj.traverse((o) => {
              if (isRenderableObject(o) && !seenTier2.has(o)) {
                seenTier2.add(o);
                tier2Objs.push(o);
              }
            });
          }
          if (tier2Objs.length === 0) return;

          const tier2Root = new THREE.Group();
          tier2Root.userData.archiveWarmupWorldMatricesCurrent = true;
          tier2Root.traverse = (cb) => { tier2Objs.forEach(cb); };

          await compileArchivePrograms(gl, scene, camera, getArchiveRenderTarget(), gl.shadowMap.enabled, scene.environment, () => lifetime.cancelled, tier2Root);
          if (lifetime.cancelled) return;
          if (typeof compileArchiveShadowPrograms === "function") {
            await compileArchiveShadowPrograms(gl, scene, () => lifetime.cancelled, tier2Root);
          }
          if (lifetime.cancelled) return;

          const tier2Textures = new Set<THREE.Texture>();
          tier2Root.traverse((obj) => {
            if (isRenderableObject(obj)) {
              const m = (obj as THREE.Mesh).material;
              const mats = Array.isArray(m) ? m : [m];
              mats.forEach((mat) => {
                if (!mat) return;
                Object.values(mat).forEach((t) => {
                  const tex = t as THREE.Texture | undefined;
                  if (tex?.isTexture && !tex.isRenderTargetTexture && !uploadedTexturesRef.current.has(tex)) {
                    uploadedTexturesRef.current.add(tex);
                    tier2Textures.add(tex);
                  }
                });
              });
            }
          });

          await initializeArchiveTextures(gl, tier2Textures, () => lifetime.cancelled);
          if (lifetime.cancelled) return;

          const totalPrograms = gl.info.programs?.length || 0;
          archiveLifecycle.updateWarmup(totalPrograms, totalPrograms);

          const win = typeof window !== "undefined" ? (window as unknown as any) : {};
          if (win.__archiveWarmupInstrumentation) {
            win.__archiveWarmupInstrumentation.totalPrograms = totalPrograms;
            win.__archiveWarmupInstrumentation.tier2DurationMs = +(performance.now() - t0).toFixed(1);
            win.__archiveWarmupInstrumentation.tier2Objects = tier2Objs.length;
            win.__archiveWarmupInstrumentation.tier2Textures = tier2Textures.size;
          }

          console.log(
            `[ArchivePrecompileWarmup] Tier 2 Corridors compiled in ${+(performance.now() - t0).toFixed(1)}ms (${tier2Objs.length} objects, ${totalPrograms} programs total)`,
          );
        },
      ).catch((error) => {
        if (!lifetime.cancelled) archiveLifecycle.setError('Corridor warmup failed', String(error));
      });
    }
  });

  return null;
}
