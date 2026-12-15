/**
 * AssetLifecycle — identification, ownership and readiness for world assets.
 *
 * This is not a second loader cache. The project already owns:
 *  - `lib/sharedTextureCache.ts` for decoded image, texture, geometry and
 *    material reference counts and disposal;
 *  - `@react-three/drei`'s `useGLTF` cache for GLB parse and reuse;
 *  - `lib/engine/engineLifecycle.ts` for environment asset leases.
 *
 * This module adds the missing layer above them: one identified descriptor per
 * asset, one world owner, an explicit load state with retries, leases per
 * consumer, eviction only when unreferenced, and memory accounting. Load work is
 * supplied by the caller, so a texture can be loaded through the shared cache and
 * a GLB can be observed through the existing GLTF cache without a second fetch.
 *
 * Pure TypeScript apart from optional asset metadata. No React, no DOM.
 */

export type AssetKind = "gltf" | "texture" | "hdri" | "audio" | "procedural";
export type AssetScope = "global" | "world";
export type AssetState = "declared" | "loading" | "ready" | "failed" | "evicted";

export interface AssetDescriptor {
  id: string;
  kind: AssetKind;
  /** Public URL for file-backed assets. Absent for procedural assets. */
  url?: string;
  /** `global` assets may be shared by every world. */
  scope: AssetScope;
  /** World id for world assets; `global` for global assets. */
  worldId: string;
  sectionId?: string;
  required: boolean;
  /** File size in bytes, when known. */
  bytes?: number;
  /** Existing asset id or path this asset is derived from (LOD tiers). */
  derivedFrom?: string;
  /** LOD tier for authored ladders. */
  lod?: "high" | "mid" | "far";
  tags?: readonly string[];
  notes?: string;
}

export interface AssetLoadResult<T = unknown> {
  value: T;
  /** Bytes actually held, when the loader can report them. */
  bytes?: number;
}

export type AssetLoader<T = unknown> = (descriptor: AssetDescriptor) => Promise<AssetLoadResult<T>>;
export type AssetDisposer<T = unknown> = (value: T, descriptor: AssetDescriptor) => void;

export interface AssetRecord {
  descriptor: AssetDescriptor;
  state: AssetState;
  value: unknown;
  bytes: number;
  refCount: number;
  owners: Set<string>;
  attempts: number;
  lastError?: string;
  loadPromise?: Promise<unknown>;
  disposer?: AssetDisposer;
}

export interface AssetFailure {
  assetId: string;
  worldId: string;
  attempts: number;
  message: string;
}

export interface AssetLifecycleSnapshot {
  worlds: string[];
  activeWorldId: string | null;
  registered: number;
  ready: number;
  loading: number;
  failed: number;
  declared: number;
  leases: number;
  cacheHits: number;
  loads: number;
  retries: number;
  bytes: number;
  byWorld: Record<string, { registered: number; ready: number; failed: number; bytes: number }>;
  failures: AssetFailure[];
  assets: Array<{
    id: string;
    kind: AssetKind;
    worldId: string;
    state: AssetState;
    bytes: number;
    refCount: number;
  }>;
}

export class AssetLifecycle {
  private records = new Map<string, AssetRecord>();
  private worlds = new Set<string>();
  private activeWorldId: string | null = null;
  private loaders = new Map<string, AssetLoader>();
  private cacheHits = 0;
  private loads = 0;
  private retries = 0;
  private maxAttempts: number;

  constructor({ maxAttempts = 3 }: { maxAttempts?: number } = {}) {
    this.maxAttempts = Math.max(1, maxAttempts);
  }

  registerWorld(worldId: string): void {
    this.worlds.add(worldId);
  }

  /**
   * Register one descriptor. Re-registering the same id and world is idempotent;
   * a conflicting id or a duplicate URL inside a world is rejected, because both
   * hide ownership mistakes.
   */
  register(descriptor: AssetDescriptor, loader?: AssetLoader, disposer?: AssetDisposer): AssetRecord {
    if (!descriptor.id) throw new Error("asset descriptor needs an id");
    if (descriptor.scope === "world" && descriptor.worldId !== "global") {
      this.worlds.add(descriptor.worldId);
    }
    const existing = this.records.get(descriptor.id);
    if (existing) {
      if (existing.descriptor.worldId !== descriptor.worldId) {
        throw new Error(
          `asset id "${descriptor.id}" is already owned by ${existing.descriptor.worldId}, not ${descriptor.worldId}`,
        );
      }
      return existing;
    }
    if (descriptor.url && descriptor.scope === "world") {
      for (const record of this.records.values()) {
        if (
          record.descriptor.worldId === descriptor.worldId &&
          record.descriptor.url === descriptor.url &&
          record.descriptor.id !== descriptor.id
        ) {
          throw new Error(
            `asset url "${descriptor.url}" is registered twice in ${descriptor.worldId}: "${record.descriptor.id}" and "${descriptor.id}"`,
          );
        }
      }
    }
    const record: AssetRecord = {
      descriptor: { ...descriptor },
      state: descriptor.kind === "procedural" ? "ready" : "declared",
      value: null,
      bytes: descriptor.bytes ?? 0,
      refCount: 0,
      owners: new Set(),
      attempts: 0,
      disposer,
    };
    this.records.set(descriptor.id, record);
    if (loader) this.loaders.set(descriptor.id, loader);
    return record;
  }

  registerAll(
    descriptors: readonly AssetDescriptor[],
    loader?: (descriptor: AssetDescriptor) => AssetLoader | undefined,
    disposer?: AssetDisposer,
  ): { registered: number; errors: string[] } {
    const errors: string[] = [];
    let registered = 0;
    for (const descriptor of descriptors) {
      try {
        this.register(descriptor, loader?.(descriptor), disposer);
        registered += 1;
      } catch (error) {
        errors.push(error instanceof Error ? error.message : String(error));
      }
    }
    return { registered, errors };
  }

  get(id: string): AssetRecord | null {
    return this.records.get(id) ?? null;
  }

  /** Load or join an in-flight load. Retries up to `maxAttempts`. */
  async load<T = unknown>(id: string): Promise<T> {
    const record = this.records.get(id);
    if (!record) throw new Error(`unknown asset "${id}"`);
    if (record.state === "ready") {
      this.cacheHits += 1;
      return record.value as T;
    }
    if (record.loadPromise) {
      this.cacheHits += 1;
      return record.loadPromise as Promise<T>;
    }
    const loader = this.loaders.get(id) as AssetLoader<T> | undefined;
    if (!loader) {
      record.state = "failed";
      record.lastError = "no loader and no observed value";
      throw new Error(`asset "${id}" has no loader`);
    }
    record.state = "loading";
    this.loads += 1;
    const promise = (async () => {
      let lastError: unknown;
      while (record.attempts < this.maxAttempts) {
        record.attempts += 1;
        if (record.attempts > 1) this.retries += 1;
        try {
          const result = await loader(record.descriptor);
          record.value = result?.value ?? null;
          if (result?.bytes !== undefined) record.bytes = Math.max(0, result.bytes);
          record.state = "ready";
          record.lastError = undefined;
          return record.value as T;
        } catch (error) {
          lastError = error;
          record.lastError = error instanceof Error ? error.message : String(error);
        }
      }
      record.state = "failed";
      throw lastError ?? new Error(`asset "${id}" failed`);
    })();
    record.loadPromise = promise;
    try {
      return (await promise) as T;
    } finally {
      record.loadPromise = undefined;
    }
  }

  /**
   * Record a value loaded by an existing owner (for example a GLB already parsed
   * by `useGLTF`). No fetch, no second parse.
   */
  observe<T>(id: string, value: T, bytes?: number): void {
    const record = this.records.get(id);
    if (!record) throw new Error(`unknown asset "${id}"`);
    record.value = value;
    if (bytes !== undefined) record.bytes = Math.max(0, bytes);
    record.state = "ready";
    record.lastError = undefined;
  }

  /** Record that an existing loader failed. Keeps the failure for the report. */
  observeFailure(id: string, error: unknown): void {
    const record = this.records.get(id);
    if (!record) return;
    record.state = "failed";
    record.attempts += 1;
    record.lastError = error instanceof Error ? error.message : String(error);
  }

  /** Clear failure state and load again. */
  async retry<T = unknown>(id: string): Promise<T> {
    const record = this.records.get(id);
    if (!record) throw new Error(`unknown asset "${id}"`);
    record.state = "declared";
    record.attempts = 0;
    delete record.lastError;
    return this.load<T>(id);
  }

  /**
   * Take a lease. Returns the cached value when ready. Repeated acquisition by
   * the same owner is idempotent, so a StrictMode mount does not leak a count.
   */
  acquire<T = unknown>(id: string, ownerId: string): T | null {
    const record = this.records.get(id);
    if (!record) throw new Error(`unknown asset "${id}"`);
    if (!record.owners.has(ownerId)) {
      record.owners.add(ownerId);
      record.refCount += 1;
    }
    return record.state === "ready" ? (record.value as T) : null;
  }

  /** Drop one owner lease. Disposes only when the last lease is gone. */
  release(id: string, ownerId: string, { dispose = true }: { dispose?: boolean } = {}): boolean {
    const record = this.records.get(id);
    if (!record || !record.owners.has(ownerId)) return false;
    record.owners.delete(ownerId);
    record.refCount = Math.max(0, record.refCount - 1);
    if (record.refCount > 0) return false;
    if (dispose && record.value !== null) {
      try {
        record.disposer?.(record.value, record.descriptor);
      } catch {
        // Disposal must never break teardown.
      }
    }
    return true;
  }

  /** Evict an unleased asset. Leased assets are refused. */
  evict(id: string): boolean {
    const record = this.records.get(id);
    if (!record || record.refCount > 0) return false;
    if (record.value !== null) {
      try {
        record.disposer?.(record.value, record.descriptor);
      } catch {}
    }
    record.value = null;
    record.state = "evicted";
    record.bytes = 0;
    this.loaders.delete(id);
    return true;
  }

  activateWorld(worldId: string): void {
    this.activeWorldId = worldId;
    this.worlds.add(worldId);
  }

  deactivateWorld(worldId: string): number {
    if (this.activeWorldId === worldId) {
      this.activeWorldId = null;
    }
    return this.evictInactiveWorlds();
  }

  /** Evict every unleased asset that does not belong to the active world. */
  evictInactiveWorlds(): number {
    let evicted = 0;
    for (const record of this.records.values()) {
      if (record.descriptor.scope === "global") continue;
      if (record.descriptor.worldId === this.activeWorldId) continue;
      if (record.refCount > 0) continue;
      if (this.evict(record.descriptor.id)) evicted += 1;
    }
    return evicted;
  }

  snapshot(): AssetLifecycleSnapshot {
    const byWorld: Record<string, { registered: number; ready: number; failed: number; bytes: number }> = {};
    const failures: AssetFailure[] = [];
    const assets: AssetLifecycleSnapshot["assets"] = [];
    let ready = 0;
    let loading = 0;
    let failed = 0;
    let declared = 0;
    let leases = 0;
    let bytes = 0;
    for (const record of this.records.values()) {
      const { descriptor } = record;
      const bucket = (byWorld[descriptor.worldId] ??= { registered: 0, ready: 0, failed: 0, bytes: 0 });
      bucket.registered += 1;
      bucket.bytes += record.bytes;
      bytes += record.bytes;
      leases += record.refCount;
      if (record.state === "ready") {
        ready += 1;
        bucket.ready += 1;
      } else if (record.state === "loading") loading += 1;
      else if (record.state === "failed") {
        failed += 1;
        bucket.failed += 1;
        failures.push({
          assetId: descriptor.id,
          worldId: descriptor.worldId,
          attempts: record.attempts,
          message: record.lastError ?? "unknown failure",
        });
      } else declared += 1;
      assets.push({
        id: descriptor.id,
        kind: descriptor.kind,
        worldId: descriptor.worldId,
        state: record.state,
        bytes: record.bytes,
        refCount: record.refCount,
      });
    }
    return {
      worlds: [...this.worlds],
      activeWorldId: this.activeWorldId,
      registered: this.records.size,
      ready,
      loading,
      failed,
      declared,
      leases,
      cacheHits: this.cacheHits,
      loads: this.loads,
      retries: this.retries,
      bytes,
      byWorld,
      failures,
      assets,
    };
  }

  reset(): void {
    for (const record of this.records.values()) {
      if (record.value !== null) {
        try {
          record.disposer?.(record.value, record.descriptor);
        } catch {}
      }
    }
    this.records.clear();
    this.worlds.clear();
    this.loaders.clear();
    this.activeWorldId = null;
    this.cacheHits = 0;
    this.loads = 0;
    this.retries = 0;
  }
}

/* --------------------------------------------------------------- singleton -- */

const GLOBAL_KEY = Symbol.for("vp.assetLifecycle.v1");

export function getAssetLifecycle(): AssetLifecycle {
  const holder = globalThis as unknown as Record<symbol, AssetLifecycle | undefined>;
  let lifecycle = holder[GLOBAL_KEY];
  if (!lifecycle) {
    lifecycle = new AssetLifecycle();
    holder[GLOBAL_KEY] = lifecycle;
  }
  return lifecycle;
}

export function resetAssetLifecycleForTests(): void {
  const holder = globalThis as unknown as Record<symbol, AssetLifecycle | undefined>;
  holder[GLOBAL_KEY]?.reset();
  holder[GLOBAL_KEY] = undefined;
}
