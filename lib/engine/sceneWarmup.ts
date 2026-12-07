"use client";

import { useEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import {
  beginEnvironmentGeneration,
  captureRendererState,
  createWarmupLifetime,
  isEnvironmentGenerationCurrent,
  isRendererAbandoned,
  registerEnvironmentRenderer,
  releaseEnvironmentRenderer,
  rendererIdentity,
  restoreRendererState,
  retireEnvironmentGeneration,
  type EnvironmentGeneration,
  type WarmupLifetime,
} from "./engineLifecycle";

/**
 * The single shared scene warmup implementation.
 *
 * Every environment (Archive, St Elmo, Borovsko and the generic shared gate)
 * prepares GPU state through this module. Environment-specific components only
 * describe *what* must be ready (which roots, which stages, which store); the
 * upload, compile, binding, cancellation and state-restoration rules live here.
 */

export type WarmProgram = {
  program?: WebGLProgram;
  isReady(): boolean;
  getUniforms(): unknown;
  getAttributes(): unknown;
};

export type ShaderReadinessState =
  | "discovered"
  | "queued"
  | "submitted"
  | "pending"
  | "completed"
  | "verified"
  | "failed";

export interface ShaderReadinessEntry {
  key: string;
  state: ShaderReadinessState;
  rendererId: number;
  materialVersions: string;
  updatedAt: number;
  error?: string;
}

export function getShaderReadinessSummary(
  registry: Map<string, ShaderReadinessEntry>,
) {
  const counts: Record<ShaderReadinessState, number> = {
    discovered: 0,
    queued: 0,
    submitted: 0,
    pending: 0,
    completed: 0,
    verified: 0,
    failed: 0,
  };
  for (const entry of registry.values()) counts[entry.state]++;
  return { total: registry.size, counts };
}

export function publishShaderReadiness(
  registry: Map<string, ShaderReadinessEntry>,
): void {
  if (typeof window === "undefined") return;
  (window as unknown as { __archiveShaderReadiness?: unknown }).__archiveShaderReadiness =
    {
      ...getShaderReadinessSummary(registry),
      entries: registry,
    };
}

/**
 * Cooperative yield. Prefer scheduler.yield / MessageChannel so background or
 * devtools-inspected tabs are not clamped to 1000 ms timer ticks.
 */
export async function yieldToBrowser(): Promise<void> {
  const scheduler = (
    globalThis as unknown as { scheduler?: { yield?: () => Promise<void> } }
  ).scheduler;
  if (scheduler?.yield) {
    await scheduler.yield();
    return;
  }
  if (typeof MessageChannel !== "undefined") {
    await new Promise<void>((resolve) => {
      const channel = new MessageChannel();
      channel.port1.onmessage = () => {
        channel.port1.close();
        resolve();
      };
      channel.port2.postMessage(null);
    });
    return;
  }
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
}

export function collectSceneMeshes(root: THREE.Object3D): THREE.Object3D[] {
  const renderables: THREE.Object3D[] = [];
  root.traverse((object) => {
    const candidate = object as THREE.Mesh;
    if (
      candidate.isMesh ||
      (object as THREE.Points).isPoints ||
      (object as THREE.Line).isLine ||
      (object as THREE.Sprite).isSprite
    ) {
      renderables.push(object);
    }
  });
  return renderables;
}

const TEXTURE_SLOTS = [
  "map",
  "normalMap",
  "roughnessMap",
  "metalnessMap",
  "aoMap",
  "bumpMap",
  "displacementMap",
  "emissiveMap",
  "alphaMap",
  "lightMap",
  "clearcoatMap",
  "clearcoatRoughnessMap",
  "clearcoatNormalMap",
  "specularIntensityMap",
  "specularColorMap",
  "envMap",
] as const;

export function collectSceneTextures(
  root: THREE.Object3D,
): Set<THREE.Texture> {
  const textures = new Set<THREE.Texture>();
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh && !(object as THREE.Points).isPoints) return;

    if (mesh.geometry && !mesh.geometry.boundingSphere) {
      mesh.geometry.computeBoundingSphere();
    }

    const materials = Array.isArray(mesh.material)
      ? mesh.material
      : [mesh.material];
    for (const material of materials) {
      if (!material) continue;
      for (const slot of TEXTURE_SLOTS) {
        const texture = (material as unknown as Record<string, unknown>)[slot];
        if (
          texture &&
          (texture as THREE.Texture).isTexture &&
          !(texture as THREE.Texture).isRenderTargetTexture
        ) {
          textures.add(texture as THREE.Texture);
        }
      }
    }
  });
  return textures;
}

export interface TextureUploadMetrics {
  count: number;
  failedCount: number;
  requiredFailedCount: number;
  optionalFailedCount: number;
  failedTextures: string[];
  maxUploadMs: number;
  uploadCpuMs: number;
  yieldMs: number;
}

export interface TextureUploadOptions {
  isOptionalTexture?: (texture: THREE.Texture) => boolean;
}

/**
 * Pre-uploads textures to the GPU in cooperative, frame-budgeted slices.
 * Each texture is uploaded at most once per pass. One failed upload never skips
 * subsequent textures, and required vs optional failures are tracked separately.
 */
export async function uploadSceneTextures(
  renderer: THREE.WebGLRenderer,
  textures: Iterable<THREE.Texture>,
  isCancelled: () => boolean,
  options?: TextureUploadOptions,
): Promise<TextureUploadMetrics> {
  const metrics: TextureUploadMetrics = {
    count: 0,
    failedCount: 0,
    requiredFailedCount: 0,
    optionalFailedCount: 0,
    failedTextures: [],
    maxUploadMs: 0,
    uploadCpuMs: 0,
    yieldMs: 0,
  };
  const isOptional =
    options?.isOptionalTexture ??
    ((texture: THREE.Texture) => Boolean(texture.userData?.optionalTexture));
  let sliceStart = performance.now();
  let sliceCount = 0;

  for (const texture of textures) {
    if (isCancelled()) break;
    if (!texture || !texture.image || texture.isRenderTargetTexture) continue;

    try {
      const started = performance.now();
      renderer.initTexture(texture);
      const durationMs = performance.now() - started;
      metrics.maxUploadMs = Math.max(metrics.maxUploadMs, durationMs);
      metrics.uploadCpuMs += durationMs;
      metrics.count++;
    } catch (error) {
      const label = texture.name || texture.uuid || "unnamed-texture";
      metrics.failedCount++;
      metrics.failedTextures.push(label);
      if (isOptional(texture)) {
        metrics.optionalFailedCount++;
        console.warn("[SceneWarmup] Optional texture upload failed (continuing):", label, error);
      } else {
        metrics.requiredFailedCount++;
        console.warn("[SceneWarmup] Required texture upload failed:", label, error);
      }
    }

    sliceCount++;
    if (sliceCount >= 4 || performance.now() - sliceStart >= 6) {
      const waiting = performance.now();
      await yieldToBrowser();
      metrics.yieldMs += performance.now() - waiting;
      sliceStart = performance.now();
      sliceCount = 0;
    }
  }

  return metrics;
}

export interface BindingPreparationMetrics {
  programs: number;
  bindingCpuMs: number;
  maxBindingInitMs: number;
  yieldMs: number;
}

const preparedBindings = new WeakSet<object>();

/**
 * Reflects uniform and attribute bindings for programs that have finished
 * linking. r186 resolves these lazily on first draw; reflecting them here keeps
 * that hitch out of the first frame of play.
 */
export async function prepareProgramBindings(
  renderer: THREE.WebGLRenderer,
  isCancelled: () => boolean,
  options?: { sliceBudgetMs?: number; skipQueryFlag?: string },
): Promise<BindingPreparationMetrics> {
  const metrics: BindingPreparationMetrics = {
    programs: 0,
    bindingCpuMs: 0,
    maxBindingInitMs: 0,
    yieldMs: 0,
  };
  if (
    options?.skipQueryFlag &&
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).has(options.skipQueryFlag)
  ) {
    return metrics;
  }

  const programs = [...(renderer.info?.programs ?? [])] as unknown as WarmProgram[];
  const context =
    typeof (renderer as unknown as { getContext?: () => WebGL2RenderingContext })
      .getContext === "function"
      ? (renderer as unknown as { getContext: () => WebGL2RenderingContext }).getContext()
      : null;
  const hasValidProgram = (program: WarmProgram) =>
    Boolean(
      program.program &&
        (!context ||
          typeof context.isProgram !== "function" ||
          context.isProgram(program.program)),
    );

  const pending: WarmProgram[] = [];
  for (const program of programs) {
    if (hasValidProgram(program) && !preparedBindings.has(program)) {
      pending.push(program);
    }
  }

  // Poll all linking programs together instead of waiting serially.
  let round = 0;
  while (pending.length > 0) {
    if (isCancelled()) break;
    if (round++ > 120) break;
    let remaining = 0;
    for (let i = 0; i < pending.length; i++) {
      const program = pending[i];
      if (!hasValidProgram(program) || program.isReady()) {
        if (hasValidProgram(program) && !preparedBindings.has(program)) {
          const bindingStart = performance.now();
          program.getUniforms();
          program.getAttributes();
          metrics.programs++;
          const bindingMs = performance.now() - bindingStart;
          metrics.bindingCpuMs += bindingMs;
          metrics.maxBindingInitMs = Math.max(metrics.maxBindingInitMs, bindingMs);
          preparedBindings.add(program);
        }
      } else {
        pending[remaining++] = program;
      }
    }
    pending.length = remaining;
    if (remaining > 0) {
      const waiting = performance.now();
      await yieldToBrowser();
      metrics.yieldMs += performance.now() - waiting;
    }
  }

  return metrics;
}

/**
 * Program signature for the upcoming draw: target, lighting/shadow state,
 * geometry attributes, material maps and material features.
 */
export function renderableProgramSignature(
  object: THREE.Object3D,
  shadows: boolean,
  hasEnvironment: boolean,
): string {
  const mesh = object as THREE.Mesh;
  const geometry = mesh.geometry as THREE.BufferGeometry | undefined;
  const geometrySignature = geometry
    ? `n${geometry.attributes?.normal ? 1 : 0}u${geometry.attributes?.uv ? 1 : 0}u1${geometry.attributes?.uv1 ? 1 : 0}u2${geometry.attributes?.uv2 ? 1 : 0}u3${geometry.attributes?.uv3 ? 1 : 0}c${geometry.attributes?.color ? 1 : 0}t${geometry.attributes?.tangent ? 1 : 0}m${geometry.morphAttributes?.position?.length ? 1 : 0}`
    : "nogeo";
  const kind = (mesh as THREE.InstancedMesh).isInstancedMesh
    ? "I"
    : (mesh as THREE.BatchedMesh).isBatchedMesh
      ? "B"
      : (mesh as THREE.SkinnedMesh).isSkinnedMesh
        ? "S"
        : "M";

  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  const materialSignatures = materials
    .map((material) => {
      if (!material) return "null";
      const std = material as THREE.MeshPhysicalMaterial;
      let customKey = "";
      try {
        customKey =
          typeof material.customProgramCacheKey === "function"
            ? material.customProgramCacheKey()
            : "";
      } catch {
        customKey = "";
      }
      // Every native map feature participates. Omitting physical maps collapsed
      // specular-intensity and clearcoat variants into an already-verified key,
      // leaving their first real draw to compile synchronously during traversal.
      const slots = ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "emissiveMap", "alphaMap", "bumpMap", "envMap", "lightMap", "displacementMap",
        "clearcoatMap", "clearcoatNormalMap", "clearcoatRoughnessMap", "iridescenceMap", "iridescenceThicknessMap", "sheenColorMap", "sheenRoughnessMap",
        "specularMap", "specularColorMap", "specularIntensityMap", "transmissionMap", "thicknessMap", "anisotropyMap"] as const;
      const maps = slots.map(slot => Boolean((std as unknown as Record<string, unknown>)[slot]) ? "1" : "0").join("");
      const channels = slots.map(slot => ((std as unknown as Record<string, THREE.Texture | undefined>)[slot]?.channel ?? 0)).join(":");
      const hasFog = Boolean((material as { fog?: boolean }).fog);
      return `${material.type}:${customKey}:mb${maps}:ch${channels}:s${material.side}:tr${material.transparent ? 1 : 0}:at${material.alphaTest > 0 ? 1 : 0}:atc${material.alphaToCoverage ? 1 : 0}:vc${material.vertexColors ? 1 : 0}:fg${hasFog ? 1 : 0}:dt${material.dithering ? 1 : 0}:pa${material.premultipliedAlpha ? 1 : 0}:fs${std.flatShading ? 1 : 0}:nm${std.normalMapType}:cc${(std.clearcoat ?? 0) > 0 ? 1 : 0}:sh${(std.sheen ?? 0) > 0 ? 1 : 0}:ir${std.iridescence > 0 ? 1 : 0}:an${std.anisotropy > 0 ? 1 : 0}:tx${std.transmission > 0 ? 1 : 0}:di${std.dispersion > 0 ? 1 : 0}`;
    })
    .join("|");

  return `${kind}:${geometrySignature}:rs${mesh.receiveShadow && shadows ? 1 : 0}:e${hasEnvironment ? 1 : 0}:${materialSignatures}`;
}

function materialVersionsKey(object: THREE.Object3D): string {
  const material = (object as THREE.Mesh).material;
  if (!material) return "";
  if (Array.isArray(material)) {
    return material.map((m) => (m ? `${m.type}:${m.version}` : "0")).join(",");
  }
  return `${material.type}:${material.version}`;
}

export interface SceneProgramCompileOptions {
  target?: THREE.WebGLRenderTarget | null;
  shadows?: boolean;
  environment?: THREE.Texture | null;
  isCancelled?: () => boolean;
  root?: THREE.Object3D;
  registry?: Map<string, ShaderReadinessEntry>;
  sliceBudgetMs?: number;
  maxInFlight?: number;
  batchSize?: number;
}

export interface SceneProgramCompileMetrics {
  objects: number;
  meshes: number;
  programs: number;
  durationMs: number;
  yieldMs: number;
}

const MAX_IN_FLIGHT_COMPILES = 16;

/**
 * Compiles the shader variants for everything under `options.root` (default: the
 * whole scene) using the same render target, lighting and environment as the
 * upcoming draw. Temporary renderer state is restored before every await and on
 * cancellation, so an abandoned generation can never leak warmup state into play.
 */
export async function compileScenePrograms(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  options: SceneProgramCompileOptions = {},
): Promise<SceneProgramCompileMetrics> {
  const isCancelled = options.isCancelled ?? (() => false);
  const metrics: SceneProgramCompileMetrics = {
    objects: 0,
    meshes: 0,
    programs: renderer.info?.programs?.length ?? 0,
    durationMs: 0,
    yieldMs: 0,
  };
  const root = options.root ?? scene;
  if (!root || typeof root.traverse !== "function") return metrics;

  const started = performance.now();
  const shadows = options.shadows ?? renderer.shadowMap.enabled;
  const environment = options.environment ?? scene.environment;
  const target = options.target ?? null;
  const hasEnvironment = Boolean(environment);
  const targetKey = target
    ? `${target.texture?.type ?? ""}:${target.texture?.colorSpace ?? ""}`
    : "screen";
  const rendererId = rendererIdentity(renderer);

  const registry =
    options.registry ??
    ((scene.userData as Record<string, unknown>)
      .__archiveShaderReadinessRegistry as
      | Map<string, ShaderReadinessEntry>
      | undefined);
  if (options.registry && !(scene.userData as Record<string, unknown>)
    .__archiveShaderReadinessRegistry) {
    (scene.userData as Record<string, unknown>).__archiveShaderReadinessRegistry =
      registry;
  }

  const objects: THREE.Object3D[] = [];
  const objectKeys: string[] = [];
  const seenThisPass = new Set<string>();

  const consider = (object: THREE.Object3D) => {
    const signature = `${renderableProgramSignature(object, shadows, hasEnvironment)}:${targetKey}`;
    if (seenThisPass.has(signature)) return;
    seenThisPass.add(signature);
    const versions = materialVersionsKey(object);
    if (registry) {
      const existing = registry.get(signature);
      if (
        existing &&
        existing.state === "verified" &&
        existing.rendererId === rendererId &&
        existing.materialVersions === versions
      ) {
        return;
      }
      registry.set(signature, {
        key: signature,
        state: "discovered",
        rendererId,
        materialVersions: versions,
        updatedAt: performance.now(),
      });
    }
    objects.push(object);
    objectKeys.push(signature);
  };

  for (const object of collectSceneMeshes(root)) consider(object);
  if (registry) publishShaderReadiness(registry);
  if (objects.length === 0) {
    metrics.durationMs = performance.now() - started;
    return metrics;
  }

  metrics.objects = objects.length;
  metrics.meshes = objects.length;

  const subset = new THREE.Group();
  subset.userData.archiveWarmupWorldMatricesCurrent = true;
  let currentBatch: THREE.Object3D[] = [];
  subset.traverse = (callback) => {
    for (const object of currentBatch) callback(object);
  };

  const queued = new Set(objects);
  const inFlight = new Set<Promise<unknown>>();
  const submissions: Promise<unknown>[] = [];
  const submittedKeys: string[] = [];
  const batchSize = Math.max(1, options.batchSize ?? 4);
  const maxInFlight = Math.max(1, options.maxInFlight ?? MAX_IN_FLIGHT_COMPILES);
  let sliceStarted = performance.now();

  let firstCompileFailure: unknown = null;
  try {
    for (let i = 0; i < objects.length; i += batchSize) {
      if (isCancelled()) break;
      const batch = objects.slice(i, i + batchSize);
      const batchKeys = objectKeys.slice(i, i + batchSize);
      currentBatch = batch;
      subset.children = batch;

      if (registry) {
        for (const key of batchKeys) {
          const entry = registry.get(key);
          if (entry) {
            entry.state = "queued";
            entry.updatedAt = performance.now();
          }
        }
      }

      // Capture before ANY mutation, restore before ANY await.
      const snapshot = captureRendererState(renderer, scene);
      const savedFrustumCulled = batch.map((object) => object.frustumCulled);
      let pending: Promise<unknown>;
      try {
        for (const object of batch) object.frustumCulled = false;
        renderer.setRenderTarget(target);
        renderer.shadowMap.enabled = shadows;
        scene.environment = environment;

        if (typeof renderer.compileAsync === "function") {
          if (registry) {
            for (const key of batchKeys) {
              const entry = registry.get(key);
              if (entry) {
                entry.state = "submitted";
                entry.updatedAt = performance.now();
              }
              submittedKeys.push(key);
            }
          }
          pending = renderer.compileAsync(subset, camera, scene).then(
            () => {
              if (registry) {
                for (const key of batchKeys) {
                  const entry = registry.get(key);
                  if (
                    entry &&
                    (entry.state === "submitted" || entry.state === "pending")
                  ) {
                    entry.state = "completed";
                    entry.updatedAt = performance.now();
                  }
                }
              }
            },
            (error: unknown) => {
              if (registry) {
                for (const key of batchKeys) {
                  const entry = registry.get(key);
                  if (entry) {
                    entry.state = "failed";
                    entry.error = String(error);
                    entry.updatedAt = performance.now();
                  }
                }
              }
              throw error;
            },
          );
          if (registry) {
            for (const key of batchKeys) {
              const entry = registry.get(key);
              if (entry && entry.state === "submitted") entry.state = "pending";
            }
          }
        } else if (typeof renderer.compile === "function") {
          renderer.compile(subset, camera, scene);
          if (registry) {
            for (const key of batchKeys) {
              const entry = registry.get(key);
              if (entry) {
                entry.state = "completed";
                entry.updatedAt = performance.now();
              }
              submittedKeys.push(key);
            }
          }
          pending = Promise.resolve();
        } else {
          pending = Promise.resolve();
        }
      } finally {
        subset.children = [];
        for (let k = 0; k < batch.length; k++) {
          batch[k].frustumCulled = savedFrustumCulled[k];
        }
        restoreRendererState(renderer, scene, snapshot);
      }

      // Keep ANGLE's parallel compiler busy without flooding the driver.
      const tracked = pending
        .catch((error: unknown) => {
          if (firstCompileFailure === null) firstCompileFailure = error;
        })
        .finally(() => {
          inFlight.delete(tracked);
        }) as Promise<unknown>;
      inFlight.add(tracked);
      submissions.push(tracked);
      if (inFlight.size >= maxInFlight) await Promise.race(inFlight);

      // Absorb renderables that mounted inside the batch while it linked.
      for (const object of batch) {
        object.traverse((child) => {
          if (queued.has(child)) return;
          const renderable = child as THREE.Mesh;
          if (
            !renderable.isMesh &&
            !(child as THREE.Points).isPoints &&
            !(child as THREE.Line).isLine &&
            !(child as THREE.Sprite).isSprite
          ) {
            return;
          }
          const signature = `${renderableProgramSignature(child, shadows, hasEnvironment)}:${targetKey}`;
          const versions = materialVersionsKey(child);
          const existing = registry?.get(signature);
          if (
            seenThisPass.has(signature) ||
            (existing &&
              existing.state === "verified" &&
              existing.rendererId === rendererId &&
              existing.materialVersions === versions)
          ) {
            return;
          }
          seenThisPass.add(signature);
          if (registry) {
            registry.set(signature, {
              key: signature,
              state: "discovered",
              rendererId,
              materialVersions: versions,
              updatedAt: performance.now(),
            });
          }
          queued.add(child);
          objects.push(child);
          objectKeys.push(signature);
        });
      }

      if (registry && (i % 5 === 0 || i + batchSize >= objects.length)) {
        publishShaderReadiness(registry);
      }

      if (i + batchSize < objects.length &&
        (options.sliceBudgetMs === undefined || performance.now() - sliceStarted >= options.sliceBudgetMs)) {
        const waiting = performance.now();
        await yieldToBrowser();
        metrics.yieldMs += performance.now() - waiting;
        sliceStarted = performance.now();
      }
    }

    await Promise.all(submissions);
    if (firstCompileFailure !== null && !isCancelled()) {
      if (registry) publishShaderReadiness(registry);
      throw firstCompileFailure;
    }
    if (registry && !isCancelled()) {
      for (const key of submittedKeys) {
        const entry = registry.get(key);
        if (entry && (entry.state === "pending" || entry.state === "submitted")) {
          entry.state = "completed";
          entry.updatedAt = performance.now();
        }
      }
      publishShaderReadiness(registry);
    }
  } finally {
    currentBatch = [];
    subset.children = [];
    inFlight.clear();
    metrics.programs = renderer.info?.programs?.length ?? metrics.programs;
    metrics.durationMs = performance.now() - started;
  }

  return metrics;
}

// ---------------------------------------------------------------------------
// Shadow depth / distance program compilation
// ---------------------------------------------------------------------------

const shadowDepthMaterialCache = new Map<string, THREE.MeshDepthMaterial>();
const shadowDistanceMaterialCache = new Map<string, THREE.MeshDistanceMaterial>();
const rendererShadowResources = new WeakMap<THREE.WebGLRenderer, {
  depth: Map<string, THREE.MeshDepthMaterial>;
  distance: Map<string, THREE.MeshDistanceMaterial>;
  target: THREE.WebGLRenderTarget | null;
}>();
function shadowResources(renderer: THREE.WebGLRenderer) {
  let resources = rendererShadowResources.get(renderer);
  if (!resources) {
    resources = { depth: new Map(), distance: new Map(), target: null };
    rendererShadowResources.set(renderer, resources);
  }
  return resources;
}

export function disposeShadowWarmupResources(renderer: THREE.WebGLRenderer): void {
  const resources = rendererShadowResources.get(renderer); if (!resources) return;
  for (const material of resources.depth.values()) material.dispose();
  for (const material of resources.distance.values()) material.dispose();
  resources.target?.dispose(); rendererShadowResources.delete(renderer);
}

function getShadowWarmupTarget(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const resources = shadowResources(renderer);
  if (!resources.target) {
    resources.target = new THREE.WebGLRenderTarget(16, 16, {
      colorSpace: THREE.LinearSRGBColorSpace,
    });
  }
  return resources.target;
}

export function getShadowDepthMaterial(
  mesh: THREE.Mesh,
  source: THREE.Material,
  renderer?: THREE.WebGLRenderer,
): THREE.Material {
  if (mesh.customDepthMaterial) return mesh.customDepthMaterial;
  const std = source as THREE.MeshStandardMaterial;
  const alphaTest = std.alphaToCoverage ? 0.5 : (std.alphaTest ?? 0);
  const hasDisplacement = Boolean(std.displacementMap && std.displacementScale !== 0);
  const side =
    std.shadowSide != null
      ? std.shadowSide
      : std.side === THREE.FrontSide
        ? THREE.BackSide
        : std.side === THREE.BackSide
          ? THREE.FrontSide
          : THREE.DoubleSide;
  const mapKey = std.map ? `${std.map.uuid}:${std.map.channel ?? 0}` : "";
  const alphaMapKey = std.alphaMap
    ? `${std.alphaMap.uuid}:${std.alphaMap.channel ?? 0}`
    : "";
  const displacementKey =
    hasDisplacement && std.displacementMap
      ? `${std.displacementMap.uuid}:${std.displacementScale}:${std.displacementBias}`
      : "";
  const key = `${mapKey}:${alphaMapKey}:${alphaTest}:${displacementKey}:${side}:${Boolean(std.wireframe)}`;
  const cache = renderer ? shadowResources(renderer).depth : shadowDepthMaterialCache;
  let material = cache.get(key);
  if (!material) {
    material = new THREE.MeshDepthMaterial();
    material.map = std.map ?? null;
    material.alphaMap = std.alphaMap ?? null;
    material.alphaTest = alphaTest;
    material.displacementMap = hasDisplacement ? std.displacementMap : null;
    material.displacementScale = std.displacementScale ?? 1;
    material.displacementBias = std.displacementBias ?? 0;
    material.wireframe = Boolean(std.wireframe);
    material.side = side;
    cache.set(key, material);
  }
  return material;
}

export function getShadowDistanceMaterial(
  mesh: THREE.Mesh,
  source: THREE.Material,
  renderer?: THREE.WebGLRenderer,
): THREE.Material {
  if (mesh.customDistanceMaterial) return mesh.customDistanceMaterial;
  const std = source as THREE.MeshStandardMaterial;
  const alphaTest = std.alphaToCoverage ? 0.5 : (std.alphaTest ?? 0);
  const hasDisplacement = Boolean(std.displacementMap && std.displacementScale !== 0);
  const side =
    std.shadowSide != null
      ? std.shadowSide
      : std.side === THREE.FrontSide
        ? THREE.BackSide
        : std.side === THREE.BackSide
          ? THREE.FrontSide
          : THREE.DoubleSide;
  const mapKey = std.map ? `${std.map.uuid}:${std.map.channel ?? 0}` : "";
  const alphaMapKey = std.alphaMap
    ? `${std.alphaMap.uuid}:${std.alphaMap.channel ?? 0}`
    : "";
  const displacementKey =
    hasDisplacement && std.displacementMap
      ? `${std.displacementMap.uuid}:${std.displacementScale}:${std.displacementBias}`
      : "";
  const key = `${mapKey}:${alphaMapKey}:${alphaTest}:${displacementKey}:${side}:${Boolean(std.wireframe)}`;
  const cache = renderer ? shadowResources(renderer).distance : shadowDistanceMaterialCache;
  let material = cache.get(key);
  if (!material) {
    material = new THREE.MeshDistanceMaterial();
    material.map = std.map ?? null;
    material.alphaMap = std.alphaMap ?? null;
    material.alphaTest = alphaTest;
    material.displacementMap = hasDisplacement ? std.displacementMap : null;
    material.displacementScale = std.displacementScale ?? 1;
    material.displacementBias = std.displacementBias ?? 0;
    (material as THREE.Material & { wireframe?: boolean }).wireframe =
      Boolean(std.wireframe);
    material.side = side;
    cache.set(key, material);
  }
  return material;
}

export function visibleLightSignature(scene: THREE.Scene): string {
  let points = 0;
  let spots = 0;
  let pointShadows = 0;
  let spotShadows = 0;
  scene.traverseVisible((object) => {
    if ((object as THREE.PointLight).isPointLight) {
      points++;
      if (object.castShadow) pointShadows++;
    } else if ((object as THREE.SpotLight).isSpotLight) {
      spots++;
      if (object.castShadow) spotShadows++;
    }
  });
  return `${points}:${spots}:${pointShadows}:${spotShadows}`;
}

export interface ShadowProgramCompileOptions {
  isCancelled?: () => boolean;
  root?: THREE.Object3D;
  depthKeys?: Set<string>;
  distKeys?: Set<string>;
}

const shadowSpotCamera = new THREE.PerspectiveCamera(60, 1, 0.1, 50);
const shadowPointCamera = new THREE.PerspectiveCamera(90, 1, 0.1, 50);

/**
 * Compiles the shadow depth (spot/directional) and distance (point) variants for
 * every shadow-casting mesh. Each submission restores the renderer and mesh state
 * before yielding.
 */
export async function compileShadowPrograms(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  options: ShadowProgramCompileOptions = {},
): Promise<void> {
  const isCancelled = options.isCancelled ?? (() => false);
  const root = options.root ?? scene;
  if (!root || typeof root.traverse !== "function") return;

  const meshes: THREE.Mesh[] = [];
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (
      mesh.isMesh &&
      mesh.geometry &&
      mesh.material &&
      mesh.castShadow
    ) {
      meshes.push(mesh);
    }
  });
  if (meshes.length === 0) return;

  const subset = new THREE.Group();
  subset.userData.archiveWarmupWorldMatricesCurrent = true;
  let currentMesh: THREE.Mesh | null = null;
  subset.traverse = (callback) => {
    if (currentMesh) callback(currentMesh);
  };

  const depthKeys = options.depthKeys ?? new Set<string>();
  const distKeys = options.distKeys ?? new Set<string>();
  const lightSignature = visibleLightSignature(scene);

  const compileVariant = async (
    mesh: THREE.Mesh,
    shadowMaterial: THREE.Material,
    shadowCamera: THREE.Camera,
  ): Promise<void> => {
    if (isCancelled()) return;
    currentMesh = mesh;
    subset.children = [mesh];

    const originalMaterial = mesh.material;
    const snapshot = captureRendererState(renderer, scene);
    let pending: Promise<unknown> | null = null;
    try {
      mesh.material = shadowMaterial;
      renderer.setRenderTarget(getShadowWarmupTarget(renderer));
      renderer.shadowMap.enabled = true;
      if (typeof renderer.compileAsync === "function") {
        pending = renderer.compileAsync(subset, shadowCamera, scene);
      } else if (typeof renderer.compile === "function") {
        renderer.compile(subset, shadowCamera, scene);
      }
    } finally {
      mesh.material = originalMaterial;
      subset.children = [];
      restoreRendererState(renderer, scene, snapshot);
    }

    if (pending) await pending.catch(() => undefined);
    if (!isCancelled()) await yieldToBrowser();
  };

  for (const mesh of meshes) {
    if (isCancelled()) break;
    const materials = Array.isArray(mesh.material)
      ? mesh.material
      : [mesh.material];
    const geometryFlavor = (mesh as THREE.InstancedMesh).isInstancedMesh
      ? "I"
      : (mesh as THREE.BatchedMesh).isBatchedMesh
        ? "B"
        : (mesh as THREE.SkinnedMesh).isSkinnedMesh
          ? "S"
          : mesh.geometry?.morphAttributes?.position?.length
            ? "M"
            : "R";
    const uvSignature = `${mesh.geometry?.attributes?.uv ? 1 : 0}:${mesh.geometry?.attributes?.uv1 ? 1 : 0}`;

    for (const material of materials) {
      if (isCancelled()) break;
      if (!material) continue;

      const depthMaterial = getShadowDepthMaterial(mesh, material, renderer);
      const depthStd = depthMaterial as THREE.MeshDepthMaterial;
      const depthKey = `${lightSignature}:${geometryFlavor}:${uvSignature}:${depthMaterial.type}:${typeof depthMaterial.customProgramCacheKey === "function" ? depthMaterial.customProgramCacheKey() : ""}:${depthMaterial.side}:${depthStd.depthPacking}:${depthStd.alphaMap ? 1 : 0}:${depthStd.map ? `1@${depthStd.map.channel ?? 0}` : 0}:${depthMaterial.alphaTest > 0 ? 1 : 0}:${depthStd.displacementMap ? 1 : 0}:${Boolean(depthStd.wireframe)}`;
      if (!depthKeys.has(depthKey)) {
        depthKeys.add(depthKey);
        await compileVariant(mesh, depthMaterial, shadowSpotCamera);
      }

      if (isCancelled()) break;
      const distanceMaterial = getShadowDistanceMaterial(mesh, material, renderer);
      const distanceStd = distanceMaterial as THREE.MeshDistanceMaterial & {
        wireframe?: boolean;
      };
      const distanceKey = `${lightSignature}:${geometryFlavor}:${uvSignature}:${distanceMaterial.type}:${typeof distanceMaterial.customProgramCacheKey === "function" ? distanceMaterial.customProgramCacheKey() : ""}:${distanceMaterial.side}:${distanceStd.alphaMap ? 1 : 0}:${distanceStd.map ? `1@${distanceStd.map.channel ?? 0}` : 0}:${distanceMaterial.alphaTest > 0 ? 1 : 0}:${distanceStd.displacementMap ? 1 : 0}:${Boolean(distanceStd.wireframe)}`;
      if (!distKeys.has(distanceKey)) {
        distKeys.add(distanceKey);
        await compileVariant(mesh, distanceMaterial, shadowPointCamera);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Environment warmup orchestration
// ---------------------------------------------------------------------------

export interface EnvironmentWarmupStages {
  textures: string;
  programs: string;
  bindings?: string;
}

export interface EnvironmentWarmupLifecycle {
  setStage(stage: string, message: string, progress: number): void;
  reportComplete?(warmedMeshes: number, totalPrograms: number): void;
  markReady(): void;
  markError?(message: string, detail: string): void;
}

export interface EnvironmentWarmupConfig {
  /** Stable environment key, e.g. "archive", "st-elmo", "borovsko". */
  key: string;
  lifecycle: EnvironmentWarmupLifecycle;
  stages: EnvironmentWarmupStages;
  /** Resolves once the environment's scene roots and lighting have mounted. */
  waitForScene?: (isCancelled: () => boolean) => Promise<void>;
  collectRoot?: (scene: THREE.Scene, camera: THREE.Camera) => THREE.Object3D;
  compileRoot?: (scene: THREE.Scene, camera: THREE.Camera) => THREE.Object3D;
  target?: (scene: THREE.Scene) => THREE.WebGLRenderTarget | null;
  readinessRegistry?: (
    scene: THREE.Scene,
  ) => Map<string, ShaderReadinessEntry>;
  shadowDepthKeys?: (scene: THREE.Scene) => Set<string>;
  shadowDistKeys?: (scene: THREE.Scene) => Set<string>;
  includeShadowPrograms?: boolean;
  includeProgramBindings?: boolean;
  /** Refuse to release readiness while the environment has no mounted geometry. */
  requireSceneContent?: boolean;
  /** Optional predicate verifying all required environment subtrees have mounted. */
  hasRequiredContent?: (scene: THREE.Scene) => boolean;
  /** Minimum mesh count required before content is considered mounted (default 1). */
  minRequiredMeshes?: number;
  onComplete?: (metrics: EnvironmentWarmupMetrics) => void;
}

export interface EnvironmentWarmupMetrics {
  durationMs: number;
  textures: number;
  objects: number;
  programs: number;
  uploadCpuMs: number;
  compileCpuMs: number;
}

/**
 * Runs an environment's preparation under the shared lifecycle contract.
 * Mounting a new generation supersedes any older run; every await is guarded by
 * `isCurrent`, and the renderer's state is restored before each boundary.
 */
export function useEnvironmentWarmup(config: EnvironmentWarmupConfig): void {
  const { gl, scene, camera } = useThree();
  const configRef = useRef(config);
  configRef.current = config;
  const key = config.key;

  useEffect(() => {
    const current = configRef.current;
    const lifetime: WarmupLifetime = createWarmupLifetime();
    const generation: EnvironmentGeneration = beginEnvironmentGeneration(
      current.key,
    );
    registerEnvironmentRenderer(generation, gl);

    const isCancelled = () =>
      lifetime.cancelled || !isEnvironmentGenerationCurrent(generation);

    const run = async () => {
      const started = performance.now();
      try {
        await yieldToBrowser();
        if (isCancelled()) return;
        await current.waitForScene?.(isCancelled);
        if (isCancelled()) return;

        let collectRoot = current.collectRoot?.(scene, camera) ?? scene;
        let compileRoot = current.compileRoot?.(scene, camera) ?? collectRoot;

        // Readiness is never released for an environment whose required geometry
        // has not mounted. Wait before collecting textures or compiling shaders so
        // late-mounting subtrees are never skipped.
        const isContentMounted = (): boolean => {
          if (current.hasRequiredContent && !current.hasRequiredContent(scene)) {
            return false;
          }
          const minMeshes = current.minRequiredMeshes ?? 1;
          return collectSceneMeshes(compileRoot).length >= minMeshes;
        };

        if (current.requireSceneContent !== false) {
          const contentDeadline = performance.now() + 30000;
          let emptyChecks = 0;
          while (!isContentMounted()) {
            if (isCancelled()) return;
            if (performance.now() > contentDeadline) {
              current.lifecycle.markError?.(
                "Environment geometry never mounted",
                "Warmup refused to release readiness for a scene without required geometry.",
              );
              return;
            }
            emptyChecks += 1;
            if (typeof window !== "undefined") {
              (window as unknown as { __engineWarmupEmptySceneChecks?: number })
                .__engineWarmupEmptySceneChecks = emptyChecks;
            }
            await new Promise((resolve) => setTimeout(resolve, 200));
            collectRoot = current.collectRoot?.(scene, camera) ?? scene;
            compileRoot = current.compileRoot?.(scene, camera) ?? collectRoot;
          }
        }

        collectRoot.updateWorldMatrix?.(true, true);
        const textures = collectSceneTextures(collectRoot);
        current.lifecycle.setStage(
          current.stages.textures,
          `Uploading ${textures.size} environment textures...`,
          0.4,
        );
        const uploadMetrics = await uploadSceneTextures(gl, textures, isCancelled);
        if (isCancelled()) return;
        if (uploadMetrics.requiredFailedCount > 0) {
          current.lifecycle.markError?.(
            "Required environment textures failed to upload",
            `Failed textures: ${uploadMetrics.failedTextures.join(", ")}`,
          );
          return;
        }

        const target = current.target?.(scene) ?? null;

        if (current.includeShadowPrograms) {
          await compileShadowPrograms(gl, scene, {
            isCancelled,
            root: compileRoot,
            depthKeys: current.shadowDepthKeys?.(scene),
            distKeys: current.shadowDistKeys?.(scene),
          });
        }
        if (isCancelled()) return;

        current.lifecycle.setStage(
          current.stages.programs,
          "Precompiling environment shader programs...",
          0.65,
        );
        const compileMetrics = await compileScenePrograms(gl, scene, camera, {
          target,
          root: compileRoot,
          registry: current.readinessRegistry?.(scene),
          isCancelled,
        });
        if (isCancelled()) return;

        if (current.includeProgramBindings) {
          current.lifecycle.setStage(
            current.stages.bindings ?? current.stages.programs,
            "Reflecting shader uniforms and attributes...",
            0.88,
          );
          try {
            await prepareProgramBindings(gl, isCancelled);
          } catch (bindingError) {
            console.warn("[SceneWarmup] Optional program binding preparation failed:", bindingError);
          }
          if (isCancelled()) return;
        }

        if (isRendererAbandoned(gl) && !isEnvironmentGenerationCurrent(generation)) {
          return;
        }

        const totalPrograms = gl.info?.programs?.length ?? compileMetrics.programs;
        current.lifecycle.reportComplete?.(
          compileMetrics.meshes,
          totalPrograms,
        );
        current.onComplete?.({
          durationMs: performance.now() - started,
          textures: uploadMetrics.count,
          objects: compileMetrics.objects,
          programs: totalPrograms,
          uploadCpuMs: uploadMetrics.uploadCpuMs,
          compileCpuMs: compileMetrics.durationMs - compileMetrics.yieldMs,
        });
        if (isCancelled()) return;
        current.lifecycle.markReady();
      } catch (error) {
        if (isCancelled()) return;
        current.lifecycle.markError?.(
          "Environment preparation failed",
          String(error),
        );
      }
    };

    void run();

    return () => {
      lifetime.cancelled = true;
      retireEnvironmentGeneration(generation);
      releaseEnvironmentRenderer(generation, gl);
    };
  }, [gl, scene, camera, key]);
}
