import * as THREE from "three";

/**
 * Authoritative environment lifecycle contract.
 *
 * Every environment owns exactly one generation while it is mounted. Asynchronous
 * preparation (asset upload, shader compilation, bindings) captures the generation
 * it started under and must stop publishing work as soon as that generation is no
 * longer current. This prevents abandoned scenes from retaining renderers, mutating
 * a successor's renderer state, or reporting readiness for a scene the player has
 * already left.
 *
 * Nothing else in the project should keep its own "is this still the active scene"
 * flag or its own WebGL state snapshot. Extend this module instead.
 */

export interface WarmupLifetime {
  cancelled: boolean;
}

export function createWarmupLifetime(): WarmupLifetime {
  return { cancelled: false };
}

export interface EnvironmentGeneration {
  readonly key: string;
  readonly generation: number;
  isCurrent(): boolean;
  retire(): void;
}

interface ActiveGeneration {
  generation: number;
}

const generations = new Map<string, number>();
const activeGenerations = new Map<string, ActiveGeneration>();

class EnvironmentGenerationHandle implements EnvironmentGeneration {
  readonly key: string;
  readonly generation: number;
  private retired = false;

  constructor(key: string, generation: number) {
    this.key = key;
    this.generation = generation;
  }

  isCurrent(): boolean {
    if (this.retired) return false;
    return activeGenerations.get(this.key)?.generation === this.generation;
  }

  retire(): void {
    // Marks only this handle; the module function also clears the active slot.
    this.retired = true;
  }
}

/** Starts a new environment generation, superseding any previous mount. */
export function beginEnvironmentGeneration(key: string): EnvironmentGeneration {
  const generation = (generations.get(key) ?? 0) + 1;
  generations.set(key, generation);
  const handle = new EnvironmentGenerationHandle(key, generation);
  activeGenerations.set(key, { generation });
  return handle;
}

export function isEnvironmentGenerationCurrent(
  handle: EnvironmentGeneration | null | undefined,
): boolean {
  return Boolean(handle && handle.isCurrent());
}

export function retireEnvironmentGeneration(
  handle: EnvironmentGeneration | null | undefined,
): void {
  if (!handle) return;
  handle.retire();
  if (activeGenerations.get(handle.key)?.generation !== handle.generation) return;
  activeGenerations.delete(handle.key);
}

export function currentEnvironmentGeneration(key: string): number {
  return generations.get(key) ?? 0;
}

// ---------------------------------------------------------------------------
// Renderer ownership
// ---------------------------------------------------------------------------

const rendererIds = new WeakMap<THREE.WebGLRenderer, number>();
let nextRendererId = 1;

export function rendererIdentity(renderer: THREE.WebGLRenderer): number {
  let id = rendererIds.get(renderer);
  if (!id) {
    id = nextRendererId++;
    rendererIds.set(renderer, id);
  }
  return id;
}

const rendererOwners = new Map<number, string>();

function generationRegistryKey(handle: EnvironmentGeneration): string {
  return `${handle.key}#${handle.generation}`;
}

/** Binds a renderer to the generation that is allowed to use it. */
export function registerEnvironmentRenderer(
  handle: EnvironmentGeneration,
  renderer: THREE.WebGLRenderer,
): void {
  rendererOwners.set(rendererIdentity(renderer), generationRegistryKey(handle));
}

export function releaseEnvironmentRenderer(
  handle: EnvironmentGeneration,
  renderer: THREE.WebGLRenderer,
): void {
  const id = rendererIdentity(renderer);
  if (rendererOwners.get(id) !== generationRegistryKey(handle)) return;
  rendererOwners.delete(id);
}

export function isRendererOwnedBy(
  handle: EnvironmentGeneration,
  renderer: THREE.WebGLRenderer,
): boolean {
  return (
    rendererOwners.get(rendererIdentity(renderer)) === generationRegistryKey(handle)
  );
}

/** A renderer that no mounted generation owns must not accept new GPU work. */
export function isRendererAbandoned(renderer: THREE.WebGLRenderer): boolean {
  return !rendererOwners.has(rendererIdentity(renderer));
}

// ---------------------------------------------------------------------------
// Temporary renderer state
// ---------------------------------------------------------------------------

export interface RendererStateSnapshot {
  renderTarget: THREE.WebGLRenderTarget | null;
  activeCubeFace: number;
  activeMipmapLevel: number;
  shadowsEnabled: boolean;
  environment: THREE.Texture | null;
  autoClear: boolean;
  clearColor: THREE.Color;
  clearAlpha: number;
  viewport: THREE.Vector4;
  scissor: THREE.Vector4;
  scissorTest: boolean;
}

/**
 * Captures everything a temporary render pass may mutate. Compilation and
 * inspection passes must restore this snapshot before every await so gameplay
 * never observes a renderer prepared for a different target or environment.
 */
export function captureRendererState(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
): RendererStateSnapshot {
  // Three's viewport and scissor setters use logical pixels. Reading the GL
  // values here gives physical pixels and multiplies by devicePixelRatio again
  // on restore, growing the viewport on every warmup pass.
  return {
    renderTarget: renderer.getRenderTarget(),
    activeCubeFace: renderer.getActiveCubeFace(),
    activeMipmapLevel: renderer.getActiveMipmapLevel(),
    shadowsEnabled: renderer.shadowMap.enabled,
    environment: scene.environment,
    autoClear: renderer.autoClear,
    clearColor: renderer.getClearColor(new THREE.Color()),
    clearAlpha: renderer.getClearAlpha(),
    viewport: renderer.getViewport(new THREE.Vector4()),
    scissor: renderer.getScissor(new THREE.Vector4()),
    scissorTest: renderer.getScissorTest(),
  };
}

export function restoreRendererState(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  snapshot: RendererStateSnapshot,
): void {
  renderer.shadowMap.enabled = snapshot.shadowsEnabled;
  scene.environment = snapshot.environment;
  renderer.autoClear = snapshot.autoClear;
  renderer.setClearColor(snapshot.clearColor, snapshot.clearAlpha);
  renderer.setViewport(snapshot.viewport);
  renderer.setScissor(snapshot.scissor);
  renderer.setScissorTest(snapshot.scissorTest);
  // Binding the target last restores its own viewport and scissor when the
  // caller was rendering offscreen, or the logical canvas state otherwise.
  renderer.setRenderTarget(
    snapshot.renderTarget,
    snapshot.activeCubeFace,
    snapshot.activeMipmapLevel,
  );
}

/** Runs a synchronous renderer mutation and always restores the prior state. */
export function withRendererState<T>(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  run: () => T,
): T {
  const snapshot = captureRendererState(renderer, scene);
  try {
    return run();
  } finally {
    restoreRendererState(renderer, scene, snapshot);
  }
}

// ---------------------------------------------------------------------------
// Immutable static transforms
// ---------------------------------------------------------------------------

/**
 * Marks a subtree as authored, immutable static geometry. Only marked subtrees
 * may have their transforms frozen; the absence of a dynamic flag is not
 * evidence that an object is static.
 */
export function markImmutableStaticTransform(object: THREE.Object3D): void {
  object.userData = object.userData || {};
  object.userData.immutableStaticTransform = true;
}

export function isImmutableStaticTransform(object: THREE.Object3D): boolean {
  let current: THREE.Object3D | null = object;
  while (current) {
    if (current.userData?.immutableStaticTransform === true) return true;
    current = current.parent;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Environment asset leases
// ---------------------------------------------------------------------------

const environmentAssets = new Map<string, Set<string>>();
const assetOwners = new Map<string, Set<string>>();

/**
 * Records that the mounted environment still uses a shared asset (typically a GLTF
 * path). Disposal may only release an asset once every mounted environment has
 * released it, so environment transitions never tear down a cache the incoming
 * environment needs.
 */
export function retainEnvironmentAsset(environmentKey: string, path: string): void {
  if (!path) return;
  let lease = environmentAssets.get(environmentKey);
  if (!lease) {
    lease = new Set<string>();
    environmentAssets.set(environmentKey, lease);
  }
  lease.add(path);

  let owners = assetOwners.get(path);
  if (!owners) {
    owners = new Set<string>();
    assetOwners.set(path, owners);
  }
  owners.add(environmentKey);
}

export function releaseEnvironmentAsset(
  environmentKey: string,
  path: string,
): boolean {
  environmentAssets.get(environmentKey)?.delete(path);
  const owners = assetOwners.get(path);
  if (!owners) return true;
  owners.delete(environmentKey);
  if (owners.size > 0) return true;
  assetOwners.delete(path);
  return true;
}

export function pruneEnvironmentAssets(environmentKey: string): void {
  const lease = environmentAssets.get(environmentKey);
  if (!lease) return;
  for (const path of lease) releaseEnvironmentAsset(environmentKey, path);
  environmentAssets.delete(environmentKey);
}

export function isEnvironmentAssetLeased(path: string): boolean {
  return (assetOwners.get(path)?.size ?? 0) > 0;
}

export function getEnvironmentAssetLeaseCount(path: string): number {
  return assetOwners.get(path)?.size ?? 0;
}

// ---------------------------------------------------------------------------
// Environment transition window
// ---------------------------------------------------------------------------

let transitionDepth = 0;

/**
 * During a transition both environments are mounted. Resources shared between
 * them must stay alive until the outgoing environment has fully unmounted.
 */
export function beginEnvironmentTransition(): void {
  transitionDepth += 1;
}

export function endEnvironmentTransition(): void {
  transitionDepth = Math.max(0, transitionDepth - 1);
}

export function isEnvironmentTransitionInFlight(): boolean {
  return transitionDepth > 0;
}

export function getEnvironmentTransitionDepth(): number {
  return transitionDepth;
}
