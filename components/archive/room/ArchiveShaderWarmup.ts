import * as THREE from "three";

// Three r186 resolves compileAsync using each material's *current* program.
// A shared material can switch programs (instanced/plain, front/back) while
// earlier submissions are still linking. Check the actual programs as well.
type WarmProgram = { program?: WebGLProgram; isReady(): boolean; getUniforms(): unknown; getAttributes(): unknown };
const preparedBindings = new WeakSet<object>();

async function yieldArchiveInitialization() {
  // scheduler.yield preserves cooperative yielding without nested timer clamp.
  const scheduler = (globalThis as unknown as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
  if (scheduler?.yield) await scheduler.yield();
  else await new Promise<void>(resolve => setTimeout(resolve, 0));
}

export async function initializeArchiveTextures(renderer: THREE.WebGLRenderer, textures: Iterable<THREE.Texture>,
  isCancelled: () => boolean) {
  let count = 0, maxUploadMs = 0, sliceCount = 0, uploadCpuMs = 0, yieldMs = 0;
  const uploads: { uuid: string; durationMs: number }[] = [];
  let sliceStart = performance.now();
  const seenTextures = new Set<THREE.Texture>();
  for (const texture of textures) {
    if (isCancelled()) break;
    if (!texture || !texture.image || texture.isRenderTargetTexture) continue;
    if (seenTextures.has(texture)) continue;
    seenTextures.add(texture);

    const started = performance.now();
    renderer.initTexture(texture);
    const durationMs = performance.now() - started;
    maxUploadMs = Math.max(maxUploadMs, durationMs);
    uploadCpuMs += durationMs;
    uploads.push({ uuid: texture.uuid, durationMs });
    count++; sliceCount++;
    if (sliceCount >= 4 || performance.now() - sliceStart >= 6) {
      const waiting = performance.now();
      await yieldArchiveInitialization();
      yieldMs += performance.now() - waiting;
      sliceStart = performance.now(); sliceCount = 0;
    }
  }
  return { count, maxUploadMs, uploadCpuMs, yieldMs, uploads };
}

export async function prepareArchiveProgramBindings(renderer: THREE.WebGLRenderer, isCancelled: () => boolean) {
  const programs = [...(renderer.info?.programs ?? [])] as unknown as WarmProgram[];
  const metrics = { programs: 0, maxBindingInitMs: 0, bindingCpuMs: 0, readinessCpuMs: 0, yieldMs: 0, linkWaitMs: 0 };
  let sliceStart = performance.now();
  for (const program of programs) {
    if (isCancelled()) return metrics;
    if (!program.program || preparedBindings.has(program)) continue;
    const ready = () => {
      const start = performance.now();
      const result = program.isReady();
      metrics.readinessCpuMs += performance.now() - start;
      return result;
    };
    while (program.program && !ready()) {
      const waitStart = performance.now();
      await new Promise<void>(resolve => setTimeout(resolve, 10));
      metrics.linkWaitMs += performance.now() - waitStart;
      if (isCancelled()) return metrics;
      sliceStart = performance.now();
    }
    // PMREM helpers/effect replay may release a program while another variant
    // is linking. Three clears this handle on destruction. Never poll/reflect
    // the deleted GL program or wait forever for its completion status.
    if (!program.program) continue;
    // Reflection is lazy in Three. Move it behind readiness and into bounded
    // loading slices rather than doing all uniform/attribute queries on draw 1.
    const bindingStart = performance.now();
    program.getUniforms();
    program.getAttributes();
    metrics.programs++;
    const bindingMs = performance.now() - bindingStart;
    metrics.bindingCpuMs += bindingMs;
    metrics.maxBindingInitMs = Math.max(metrics.maxBindingInitMs, bindingMs);
    preparedBindings.add(program);
    if (performance.now() - sliceStart >= 6) {
      const waiting = performance.now();
      await yieldArchiveInitialization();
      metrics.yieldMs += performance.now() - waiting;
      sliceStart = performance.now();
    }
  }
  return metrics;
}

/** Submit using the same target, lighting and environment as the upcoming draw.
 * Restore state before yielding; async compilation must not affect other frames.
 */
export function compileArchivePrograms(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  target: THREE.WebGLRenderTarget | null,
  shadows = renderer.shadowMap.enabled,
  environment = scene.environment,
  isCancelled: () => boolean = () => false,
  rootToCompile?: THREE.Object3D,
): Promise<unknown> {
  // compileAsync still constructs/unrolls every shader synchronously before
  // polling KHR_parallel_shader_compile. Submit the real renderables in bounded
  // slices, with the original scene as lighting/fog/environment context. Never
  // reparent them or replace their instancing/batching/geometry identities.
  const root = rootToCompile ?? scene;
  if (root && typeof root.traverse === "function") {
    const objects: THREE.Object3D[] = [];
    root.traverse(object => {
      const renderable = object as THREE.Mesh;
      if (renderable.isMesh || (object as THREE.Points).isPoints || (object as THREE.Line).isLine || (object as THREE.Sprite).isSprite) objects.push(object);
    });
    const subset = new THREE.Group();
    subset.userData.archiveWarmupWorldMatricesCurrent = true;
    subset.userData.archiveWarmupContextVersion = 0;
    let current: THREE.Object3D;
    subset.traverse = callback => callback(current);
    return (async () => {
      const submissions: Promise<unknown>[] = [];
      let submissionFailure: unknown;
      const queued = new Set(objects);
      const started = performance.now();
      let maxSubmissionMs = 0;
      let submissionCpuMs = 0;
      let addedRenderables = 0;
      let slices = 0;
      let yieldMs = 0;
      let matrixCpuMs = 0;
      let sliceStart = performance.now();
      scene.updateWorldMatrix(true, true);
      for (let i = 0; i < objects.length; i++) {
        if (isCancelled()) return;
        current = objects[i];
        subset.children[0] = current;
        const previousTarget = renderer.getRenderTarget();
        const previousFace = renderer.getActiveCubeFace();
        const previousMip = renderer.getActiveMipmapLevel();
        const previousShadows = renderer.shadowMap.enabled;
        const previousEnvironment = scene.environment;
        const previousFrustumCulled = current.frustumCulled;
        let pending: Promise<unknown>;
        const submissionStart = performance.now();
        try {
          current.frustumCulled = false;
          renderer.setRenderTarget(target);
          renderer.shadowMap.enabled = shadows;
          scene.environment = environment;
          // In installed r186 compile submits/links without querying uniforms.
          // compileAsync additionally starts a timer loop for this material set.
          // A loop per mesh caused thousands of overlapping 10ms poll timers.
          // Submit here; join actual program readiness once below instead.
          if (typeof renderer.compile === 'function') {
            renderer.compile(subset, camera, scene);
            pending = Promise.resolve();
          } else {
            pending = renderer.compileAsync(subset, camera, scene);
          }
        } finally {
          subset.children.length = 0;
          current.frustumCulled = previousFrustumCulled;
          renderer.setRenderTarget(previousTarget, previousFace, previousMip);
          renderer.shadowMap.enabled = previousShadows;
          scene.environment = previousEnvironment;
        }
        const submissionMs = performance.now() - submissionStart;
        submissionCpuMs += submissionMs;
        maxSubmissionMs = Math.max(maxSubmissionMs, submissionMs);
        // Local-shadow preparation may partition this mesh during compileAsync.
        // The original snapshot does not contain those children. Submit their
        // exact geometry/materials before any cube/main-view draw can use them.
        current.traverse(child => {
          if (queued.has(child)) return;
          const mesh = child as THREE.Mesh;
          if (mesh.isMesh || (child as THREE.Points).isPoints || (child as THREE.Line).isLine || (child as THREE.Sprite).isSprite) {
            queued.add(child); objects.push(child); addedRenderables++;
          }
        });
        // Preserve parallel driver compilation. Waiting for each individual
        // material here would serialize the entire warmup across hundreds of
        // objects. Yield submission work, then join all completion promises.
        // Attach the rejection handler immediately, including cancellation paths
        // that stop before the final join.
        submissions.push(pending.catch(error => { submissionFailure ??= error; }));
        await Promise.resolve();
        if (performance.now() - sliceStart >= 6 || i % 16 === 15) {
          const waiting = performance.now();
          await yieldArchiveInitialization();
          yieldMs += performance.now() - waiting;
          slices++;
          sliceStart = performance.now();
          const matrixStart = performance.now();
          scene.updateWorldMatrix(true, true);
          subset.userData.archiveWarmupContextVersion++;
          matrixCpuMs += performance.now() - matrixStart;
        }
      }
      await Promise.all(submissions);
      if (submissionFailure !== undefined) throw submissionFailure;
      if (isCancelled()) return;
      const bindings = await prepareArchiveProgramBindings(renderer, isCancelled);
      if (typeof window !== 'undefined' && !isCancelled()) {
        const debug = window as unknown as { __archiveCompileMeasurements?: unknown[] };
        const measurements = debug.__archiveCompileMeasurements ??= [];
        measurements.push({ startedAt: started, endedAt: performance.now(), totalMs: performance.now() - started, submissionCpuMs, maxSubmissionMs, yieldMs, matrixCpuMs, bindings,
          objects: objects.length, addedRenderables, slices, programs: renderer.info?.programs?.length ?? 0,
          target: target instanceof THREE.WebGLCubeRenderTarget ? 'cube' : target ? 'offscreen' : 'screen' });
        if (measurements.length > 16) measurements.shift();
      }
    })();
  }
  const previousTarget = renderer.getRenderTarget();
  const previousFace = renderer.getActiveCubeFace();
  const previousMip = renderer.getActiveMipmapLevel();
  const previousShadows = renderer.shadowMap.enabled;
  const previousEnvironment = scene.environment;
  try {
    renderer.setRenderTarget(target);
    renderer.shadowMap.enabled = shadows;
    scene.environment = environment;
    return renderer.compileAsync(scene, camera);
  } finally {
    renderer.setRenderTarget(previousTarget, previousFace, previousMip);
    renderer.shadowMap.enabled = previousShadows;
    scene.environment = previousEnvironment;
  }
}

export function getArchiveRenderTarget(): THREE.WebGLRenderTarget | null {
  return (window as unknown as {
    __archiveEffectComposer?: { inputBuffer: THREE.WebGLRenderTarget };
  }).__archiveEffectComposer?.inputBuffer ?? null;
}

const shadowSpotCamera = new THREE.PerspectiveCamera(60, 1, 0.1, 50);
const shadowPointCamera = new THREE.PerspectiveCamera(90, 1, 0.1, 50);

const shadowDepthMatCache = new Map<string, THREE.MeshDepthMaterial>();
const shadowDistMatCache = new Map<string, THREE.MeshDistanceMaterial>();

export function getArchiveShadowDepthMaterial(mesh: THREE.Mesh, srcMat: THREE.Material): THREE.Material {
  if (mesh.customDepthMaterial) return mesh.customDepthMaterial;
  const std = srcMat as THREE.MeshStandardMaterial;
  const hasTexture = Boolean(
    std.map || std.alphaMap || (std.displacementMap && std.displacementScale !== 0) || std.alphaToCoverage
  );
  const side = std.shadowSide !== null ? std.shadowSide : (std.side === THREE.FrontSide ? THREE.BackSide : (std.side === THREE.BackSide ? THREE.FrontSide : THREE.DoubleSide));
  const key = `${hasTexture ? (std.map?.uuid ?? "tex") : "none"}:${side}:${Boolean(std.wireframe)}`;
  let mat = shadowDepthMatCache.get(key);
  if (!mat) {
    mat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    if (hasTexture) {
      mat.map = std.map;
      mat.alphaMap = std.alphaMap;
      mat.alphaTest = std.alphaToCoverage ? 0.5 : (std.alphaTest || 0.001);
      mat.displacementMap = std.displacementMap;
      mat.displacementScale = std.displacementScale;
      mat.displacementBias = std.displacementBias;
    }
    mat.side = side;
    shadowDepthMatCache.set(key, mat);
  }
  return mat;
}

export function getArchiveShadowDistanceMaterial(mesh: THREE.Mesh, srcMat: THREE.Material): THREE.Material {
  if (mesh.customDistanceMaterial) return mesh.customDistanceMaterial;
  const std = srcMat as THREE.MeshStandardMaterial;
  const hasTexture = Boolean(
    std.map || std.alphaMap || (std.displacementMap && std.displacementScale !== 0) || std.alphaToCoverage
  );
  const side = std.shadowSide !== null ? std.shadowSide : (std.side === THREE.FrontSide ? THREE.BackSide : (std.side === THREE.BackSide ? THREE.FrontSide : THREE.DoubleSide));
  const key = `${hasTexture ? (std.map?.uuid ?? "tex") : "none"}:${side}:${Boolean(std.wireframe)}`;
  let mat = shadowDistMatCache.get(key);
  if (!mat) {
    mat = new THREE.MeshDistanceMaterial();
    if (hasTexture) {
      mat.map = std.map;
      mat.alphaMap = std.alphaMap;
      mat.alphaTest = std.alphaToCoverage ? 0.5 : (std.alphaTest || 0.001);
      mat.displacementMap = std.displacementMap;
      mat.displacementScale = std.displacementScale;
      mat.displacementBias = std.displacementBias;
    }
    mat.side = side;
    shadowDistMatCache.set(key, mat);
  }
  return mat;
}

/** Precompile shadow depth (spot/directional) and distance (point) shader variants
 * for all meshes that cast shadows or receive lighting, ensuring zero runtime shader
 * stalls when the flashlight or room lights render their shadow maps.
 */
export async function compileArchiveShadowPrograms(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  isCancelled: () => boolean = () => false,
  rootToCompile?: THREE.Object3D,
): Promise<void> {
  const root = rootToCompile ?? scene;
  if (!root || typeof root.traverse !== "function") return;

  const meshes: THREE.Mesh[] = [];
  root.traverse(object => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry) meshes.push(mesh);
  });

  const subset = new THREE.Group();
  subset.userData.archiveWarmupWorldMatricesCurrent = true;
  subset.userData.archiveWarmupContextVersion = 0;
  let current: THREE.Mesh;
  subset.traverse = callback => callback(current);

  const prevTarget = renderer.getRenderTarget();
  const prevFace = renderer.getActiveCubeFace();
  const prevMip = renderer.getActiveMipmapLevel();
  const prevShadows = renderer.shadowMap?.enabled;

  let sliceStart = performance.now();
  const submissions: Promise<unknown>[] = [];

  try {
    renderer.setRenderTarget(null);
    if (renderer.shadowMap) renderer.shadowMap.enabled = false;

    for (let i = 0; i < meshes.length; i++) {
      if (isCancelled()) return;
      current = meshes[i];
      if (!current.material) continue;
      subset.children[0] = current;
      const originalMaterial = current.material;
      const materials = Array.isArray(originalMaterial) ? originalMaterial : [originalMaterial];

      for (let m = 0; m < materials.length; m++) {
        const mat = materials[m];
        if (!mat) continue;

        // 1. Spot/Directional light depth pass (used by flashlight and spot fixtures)
        const depthMat = getArchiveShadowDepthMaterial(current, mat);
        current.material = depthMat;
        if (typeof renderer.compile === 'function') {
          renderer.compile(subset, shadowSpotCamera, scene);
        } else if (typeof renderer.compileAsync === 'function') {
          submissions.push(renderer.compileAsync(subset, shadowSpotCamera, scene));
        }

        // 2. Point light distance pass (used by ceiling lamps and wall sconces)
        const distMat = getArchiveShadowDistanceMaterial(current, mat);
        current.material = distMat;
        if (typeof renderer.compile === 'function') {
          renderer.compile(subset, shadowPointCamera, scene);
        } else if (typeof renderer.compileAsync === 'function') {
          submissions.push(renderer.compileAsync(subset, shadowPointCamera, scene));
        }
      }

      current.material = originalMaterial;
      subset.children.length = 0;

      if (performance.now() - sliceStart >= 6 || i % 16 === 15) {
        await yieldArchiveInitialization();
        sliceStart = performance.now();
      }
    }

    if (submissions.length > 0) {
      await Promise.all(submissions);
    }
    if (!isCancelled()) {
      await prepareArchiveProgramBindings(renderer, isCancelled);
    }
  } finally {
    renderer.setRenderTarget(prevTarget, prevFace, prevMip);
    if (renderer.shadowMap && prevShadows !== undefined) renderer.shadowMap.enabled = prevShadows;
  }
}
