/**
 * WorldStreamingManager — proximity-based loading, activation and safe disposal
 * of spatial world sections.
 *
 * This module owns *when* a section is loaded, visible and unloaded. It does
 * not own geometry, materials, lighting or collision: section content is built
 * by the registering environment (see `WorldSectionDef.load`) and disposed
 * through the exact `dispose` callback that content returned, exactly once.
 *
 * Invariants the rest of the framework relies on:
 * - One in-flight load per section. Repeated `update` calls while a section is
 *   queued or loading never start a second load.
 * - A load cancelled by an unload (or by a world switch / manager disposal)
 *   can never publish content. Late content is disposed immediately.
 * - Unload uses hysteresis (`unloadRadius` > `loadRadius`) so a section at the
 *   boundary does not thrash. A section containing the player (distance 0) and
 *   a `critical` section are never unloaded.
 * - Failed loads enter `failed` with exponential retry backoff and a recorded
 *   error; they retry automatically while still desired.
 * - Only sections of the active world stream. Switching worlds unloads the
 *   previous world's sections (disposing their content) immediately.
 *
 * The manager is renderer-agnostic and synchronous apart from section loads,
 * so it is unit-testable in Node (see scripts/verification/world-streaming.test.mjs).
 */

export interface SectionBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface PlayerPoseXZ {
  x: number;
  z: number;
}

export interface SectionLoadContext {
  sectionId: string;
  worldId: string;
  /** Shared token object; `cancelled` flips to true if the load is abandoned. */
  signal: { cancelled: boolean };
}

export interface SectionContent<T = unknown> {
  data: T;
  /** Releases resources owned only by this section. Called at most once. */
  dispose?: () => void;
}

export interface WorldSectionDef<T = unknown> {
  /** Stable, unique id. Prefix with the world/case id (e.g. `case-04-terrain:2:-1`). */
  id: string;
  /** World this section belongs to; streamed only while that world is active. */
  worldId: string;
  /** Axis-aligned footprint in metres (XZ). */
  bounds: SectionBounds;
  /** Start loading at this distance from `bounds`. Defaults to the manager config. */
  loadRadius?: number;
  /** Unload beyond this distance. Must exceed `loadRadius` (hysteresis). */
  unloadRadius?: number;
  /** Content is visible/active within this distance. Defaults to `loadRadius`. */
  activationRadius?: number;
  /**
   * Lifeline content (spawn area, horizon, global props): loads as soon as the
   * world activates and is never unloaded while the world is active.
   */
  critical?: boolean;
  /** Lower values load earlier at equal distance. Default 0. */
  priorityBias?: number;
  /** Build the section content. Must be safe to abandon: honour `signal.cancelled`. */
  load: (ctx: SectionLoadContext) => Promise<SectionContent<T>>;
}

export type SectionState = "unloaded" | "queued" | "loading" | "loaded" | "failed";

export type StreamingEventType =
  | "load-queued"
  | "load-start"
  | "load-complete"
  | "load-failed"
  | "unload"
  | "activated"
  | "deactivated";

export interface StreamingEvent {
  type: StreamingEventType;
  sectionId: string;
  worldId: string;
  time: number;
  durationMs?: number;
  error?: string;
}

export interface SectionSnapshot {
  id: string;
  worldId: string;
  state: SectionState;
  /** Distance from the player to the section bounds (0 when inside). */
  distance: number;
  active: boolean;
  critical: boolean;
  attempts: number;
  nextRetryInMs: number;
  lastLoadMs: number | null;
  error: string | null;
  loadCount: number;
}

export interface StreamingSnapshot {
  worldId: string | null;
  player: PlayerPoseXZ | null;
  sections: SectionSnapshot[];
  counts: Record<SectionState, number>;
  loadedCount: number;
  activeCount: number;
  queueLength: number;
  inFlight: number;
  /** Cumulative counters since the manager was created. */
  totals: {
    loadsCompleted: number;
    loadsFailed: number;
    unloads: number;
    totalLoadMs: number;
    lateDisposals: number;
  };
  /** Most recent streaming events, oldest first (bounded ring). */
  recentEvents: StreamingEvent[];
}

export interface WorldStreamingConfig {
  /** Default load distance (m) from section bounds. */
  loadRadius: number;
  /** Default unload distance (m). Default: loadRadius * 1.6. */
  unloadRadius?: number;
  /** Default activation/visibility distance. Default: loadRadius. */
  activationRadius?: number;
  /** Max simultaneous section loads. Default 2. */
  maxConcurrentLoads?: number;
  /** First failure retry delay (ms). Default 500. */
  retryBaseDelayMs?: number;
  /** Retry delay cap (ms). Default 8000. */
  retryMaxDelayMs?: number;
  /** Seconds of velocity look-ahead used only for load priority. Default 2. */
  predictionSeconds?: number;
  /**
   * Safety/forcing switch for comparisons and fallbacks: when true every
   * section of the active world is loaded and active regardless of distance.
   */
  forceAllLoaded?: boolean;
  /** Injectable clock for tests. */
  now?: () => number;
}

export interface WorldStreamingCallbacks<T = unknown> {
  /** Content became available and may be mounted. Fired exactly once per load. */
  onLoaded?: (sectionId: string, content: SectionContent<T>) => void;
  /** Section was unloaded; its content has already been disposed. Remove it. */
  onUnloaded?: (sectionId: string) => void;
  onEvent?: (event: StreamingEvent) => void;
}

interface SectionRecord<T = unknown> {
  def: WorldSectionDef<T>;
  state: SectionState;
  content: SectionContent<T> | null;
  /** Monotonic per-section operation token; stale results are discarded. */
  opToken: number;
  signal: { cancelled: boolean } | null;
  distance: number;
  active: boolean;
  attempts: number;
  /** True while an abandoned load is still in flight (its result will be disposed). */
  loadPendingRelease: boolean;
  nextRetryAt: number;
  lastLoadMs: number | null;
  lastError: string | null;
  loadCount: number;
  startedAt: number;
}

const EVENT_RING_SIZE = 64;

export function distanceToBounds(bounds: SectionBounds, x: number, z: number): number {
  const dx = Math.max(bounds.minX - x, 0, x - bounds.maxX);
  const dz = Math.max(bounds.minZ - z, 0, z - bounds.maxZ);
  return Math.hypot(dx, dz);
}

export function playerInsideBounds(bounds: SectionBounds, x: number, z: number, margin = 0): boolean {
  return (
    x >= bounds.minX - margin &&
    x <= bounds.maxX + margin &&
    z >= bounds.minZ - margin &&
    z <= bounds.maxZ + margin
  );
}

export class WorldStreamingManager<T = unknown> {
  private readonly config: Required<Omit<WorldStreamingConfig, "now">> & { now: () => number };
  private readonly callbacks: WorldStreamingCallbacks<T>;
  private readonly sections = new Map<string, SectionRecord<T>>();
  private readonly listeners = new Set<(event: StreamingEvent) => void>();
  private activeWorldId: string | null = null;
  private player: PlayerPoseXZ | null = null;
  private velocity: PlayerPoseXZ = { x: 0, z: 0 };
  private disposed = false;
  private readonly totals = {
    loadsCompleted: 0,
    loadsFailed: 0,
    unloads: 0,
    totalLoadMs: 0,
    lateDisposals: 0,
  };
  private readonly eventRing: StreamingEvent[] = [];

  constructor(config: WorldStreamingConfig, callbacks: WorldStreamingCallbacks<T> = {}) {
    const loadRadius = config.loadRadius;
    this.config = {
      loadRadius,
      unloadRadius: config.unloadRadius ?? loadRadius * 1.6,
      activationRadius: config.activationRadius ?? loadRadius,
      maxConcurrentLoads: Math.max(1, Math.floor(config.maxConcurrentLoads ?? 2)),
      retryBaseDelayMs: config.retryBaseDelayMs ?? 500,
      retryMaxDelayMs: config.retryMaxDelayMs ?? 8000,
      predictionSeconds: config.predictionSeconds ?? 2,
      forceAllLoaded: config.forceAllLoaded ?? false,
      now: config.now ?? (() => Date.now()),
    };
    if (this.config.unloadRadius < this.config.loadRadius) {
      throw new Error(
        `[WorldStreaming] unloadRadius (${this.config.unloadRadius}) must be >= loadRadius (${this.config.loadRadius})`,
      );
    }
    this.callbacks = callbacks;
  }

  subscribe(listener: (event: StreamingEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  getConfig(): Readonly<Required<Omit<WorldStreamingConfig, "now">>> {
    return this.config;
  }

  getActiveWorldId(): string | null {
    return this.activeWorldId;
  }

  register(def: WorldSectionDef<T>): void {
    if (this.disposed) return;
    if (this.sections.has(def.id)) {
      // Re-registration replaces the definition only while unloaded; a live
      // section must be unregistered first so content ownership stays clear.
      const existing = this.sections.get(def.id)!;
      if (existing.state !== "unloaded" && existing.state !== "failed") {
        throw new Error(`[WorldStreaming] section ${def.id} is ${existing.state}; unregister before re-registering`);
      }
      this.unloadRecord(existing, true);
    }
    this.sections.set(def.id, {
      def,
      state: "unloaded",
      content: null,
      opToken: 0,
      signal: null,
      distance: Infinity,
      active: false,
      attempts: 0,
      loadPendingRelease: false,
      nextRetryAt: 0,
      lastLoadMs: null,
      lastError: null,
      loadCount: 0,
      startedAt: 0,
    });
    // A newly registered section of the active world (or a critical one) is
    // considered on the next update tick, which the driver runs every frame.
  }

  unregister(sectionId: string): void {
    const record = this.sections.get(sectionId);
    if (!record) return;
    this.unloadRecord(record, false);
    this.sections.delete(sectionId);
  }

  /** Switch the streamed world. Previous-world sections unload immediately. */
  setWorld(worldId: string | null): void {
    if (this.disposed) {
      // React StrictMode (and remount-after-teardown in dev) reuses a mount
      // whose previous instance was disposed. Revive so activation works;
      // a genuinely torn-down manager is replaced by its owner instead.
      this.disposed = false;
    }
    if (worldId === this.activeWorldId) return;
    for (const record of this.sections.values()) {
      if (record.def.worldId !== worldId) this.unloadRecord(record, false);
    }
    this.activeWorldId = worldId;
  }

  /**
   * Advance streaming for one frame. Cheap: one distance computation per
   * section, no allocation-heavy work, intended to be called every frame
   * with the player pose (and optional XZ velocity for load priority).
   */
  update(player: PlayerPoseXZ, velocity?: PlayerPoseXZ): void {
    if (this.disposed || !this.activeWorldId) return;
    this.player = { x: player.x, z: player.z };
    if (velocity) this.velocity = { x: velocity.x, z: velocity.z };
    const cfg = this.config;
    const now = cfg.now();
    const predictedX = player.x + this.velocity.x * cfg.predictionSeconds;
    const predictedZ = player.z + this.velocity.z * cfg.predictionSeconds;

    for (const record of this.sections.values()) {
      if (record.def.worldId !== this.activeWorldId) continue;
      const def = record.def;
      const loadRadius = def.loadRadius ?? cfg.loadRadius;
      const unloadRadius = Math.max(def.unloadRadius ?? cfg.unloadRadius, loadRadius);
      const activationRadius = def.activationRadius ?? cfg.activationRadius;
      record.distance = distanceToBounds(def.bounds, player.x, player.z);
      const inside = record.distance === 0;
      const wasActive = record.active;
      record.active =
        cfg.forceAllLoaded ||
        Boolean(def.critical) ||
        inside ||
        record.distance <= activationRadius ||
        record.state === "loaded";
      // `loaded` sections stay active until unloaded: visibility follows the
      // unload hysteresis, not the tighter activation radius, so content
      // loaded ahead of the player never pops in at the activation edge.
      if (wasActive !== record.active) {
        this.emit({
          type: record.active ? "activated" : "deactivated",
          sectionId: def.id,
          worldId: def.worldId,
          time: now,
        });
      }

      const desired =
        cfg.forceAllLoaded || Boolean(def.critical) || inside || record.distance <= loadRadius;

      if (desired && record.loadPendingRelease) {
        // The abandoned builder is still running. Queue a fresh load to start
        // as soon as it settles; never run two builders for one section.
        if (record.state === "unloaded") {
          record.state = "queued";
          this.emit({ type: "load-queued", sectionId: def.id, worldId: def.worldId, time: now });
        }
      } else if (desired) {
        if (record.state === "unloaded") this.enqueue(record, now);
        else if (record.state === "failed" && now >= record.nextRetryAt) this.enqueue(record, now);
      } else if (
        !def.critical &&
        !inside &&
        record.distance > unloadRadius &&
        record.state !== "unloaded"
      ) {
        this.unloadRecord(record, false);
      }
    }
    this.processQueue(predictedX, predictedZ);
  }

  isActive(sectionId: string): boolean {
    return this.sections.get(sectionId)?.active ?? false;
  }

  isLoaded(sectionId: string): boolean {
    return this.sections.get(sectionId)?.state === "loaded";
  }

  getContent(sectionId: string): SectionContent<T> | null {
    return this.sections.get(sectionId)?.content ?? null;
  }

  getSnapshot(): StreamingSnapshot {
    const counts: Record<SectionState, number> = {
      unloaded: 0,
      queued: 0,
      loading: 0,
      loaded: 0,
      failed: 0,
    };
    const sections: SectionSnapshot[] = [];
    let activeCount = 0;
    const now = this.config.now();
    for (const record of this.sections.values()) {
      counts[record.state] += 1;
      if (record.active && record.state === "loaded") activeCount += 1;
      sections.push({
        id: record.def.id,
        worldId: record.def.worldId,
        state: record.state,
        distance: Number.isFinite(record.distance) ? record.distance : -1,
        active: record.active,
        critical: Boolean(record.def.critical),
        attempts: record.attempts,
        nextRetryInMs: Math.max(0, record.nextRetryAt - now),
        lastLoadMs: record.lastLoadMs,
        error: record.lastError,
        loadCount: record.loadCount,
      });
    }
    let queueLength = 0;
    for (const record of this.sections.values()) if (record.state === "queued") queueLength += 1;
    return {
      worldId: this.activeWorldId,
      player: this.player ? { ...this.player } : null,
      sections,
      counts,
      loadedCount: counts.loaded,
      activeCount,
      queueLength,
      inFlight: counts.loading,
      totals: { ...this.totals },
      recentEvents: [...this.eventRing],
    };
  }

  /** Unloads every section and ignores all future work. Safe to call twice. */
  disposeAll(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const record of this.sections.values()) this.unloadRecord(record, true);
    this.activeWorldId = null;
  }

  // -------------------------------------------------------------------------

  private emit(event: StreamingEvent): void {
    this.eventRing.push(event);
    if (this.eventRing.length > EVENT_RING_SIZE) this.eventRing.shift();
    this.callbacks.onEvent?.(event);
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch {
        // A misbehaving observer must never interrupt streaming.
      }
    }
  }

  private enqueue(record: SectionRecord<T>, now: number): void {
    record.state = "queued";
    this.emit({ type: "load-queued", sectionId: record.def.id, worldId: record.def.worldId, time: now });
  }

  private priorityScore(record: SectionRecord<T>, predictedX: number, predictedZ: number): number {
    const predictedDistance = distanceToBounds(record.def.bounds, predictedX, predictedZ);
    return predictedDistance - (record.def.priorityBias ?? 0);
  }

  private processQueue(predictedX: number, predictedZ: number): void {
    if (this.disposed) return;
    let inFlight = 0;
    for (const record of this.sections.values()) if (record.state === "loading") inFlight += 1;
    if (inFlight >= this.config.maxConcurrentLoads) return;

    const queued: SectionRecord<T>[] = [];
    for (const record of this.sections.values()) {
      if (record.state === "queued" && record.def.worldId === this.activeWorldId) queued.push(record);
    }
    queued.sort((a, b) => this.priorityScore(a, predictedX, predictedZ) - this.priorityScore(b, predictedX, predictedZ));

    for (const record of queued) {
      if (inFlight >= this.config.maxConcurrentLoads) break;
      // A section with an abandoned builder still in flight waits. Its queued
      // entry stays queued and starts the moment the old builder settles.
      if (record.loadPendingRelease) continue;
      inFlight += 1;
      this.startLoad(record);
    }
  }

  /** Re-runs queue processing after an abandoned load settles. */
  private processQueueFromSettle(): void {
    if (!this.player) return;
    const predictedX =
      this.player.x + this.velocity.x * this.config.predictionSeconds;
    const predictedZ =
      this.player.z + this.velocity.z * this.config.predictionSeconds;
    this.processQueue(predictedX, predictedZ);
  }

  private startLoad(record: SectionRecord<T>): void {
    const token = ++record.opToken;
    record.signal = { cancelled: false };
    record.state = "loading";
    record.startedAt = this.config.now();
    const startedAt = record.startedAt;
    this.emit({
      type: "load-start",
      sectionId: record.def.id,
      worldId: record.def.worldId,
      time: startedAt,
    });

    let pending: Promise<SectionContent<T>>;
    try {
      pending = record.def.load({
        sectionId: record.def.id,
        worldId: record.def.worldId,
        signal: record.signal,
      });
    } catch (err) {
      this.handleLoadFailure(record, token, err);
      return;
    }
    pending.then(
      (content) => this.handleLoadSuccess(record, token, startedAt, content),
      (err) => this.handleLoadFailure(record, token, err),
    );
  }

  private handleLoadSuccess(
    record: SectionRecord<T>,
    token: number,
    startedAt: number,
    content: SectionContent<T>,
  ): void {
    const isStale =
      this.disposed ||
      record.opToken !== token ||
      record.signal?.cancelled ||
      record.state !== "loading" ||
      !this.sections.has(record.def.id);
    if (isStale) {
      // The section was unloaded, replaced or abandoned while loading. The
      // content was never published, so dispose it now — exactly once.
      record.loadPendingRelease = false;
      this.totals.lateDisposals += 1;
      safeDispose(content);
      // A re-entry queued while this builder ran: start it now.
      if (!this.disposed && record.state === "queued") this.processQueueFromSettle();
      return;
    }
    const durationMs = Math.max(0, this.config.now() - startedAt);
    record.state = "loaded";
    record.content = content;
    record.attempts = 0;
    record.lastError = null;
    record.lastLoadMs = durationMs;
    record.loadCount += 1;
    this.totals.loadsCompleted += 1;
    this.totals.totalLoadMs += durationMs;
    this.emit({
      type: "load-complete",
      sectionId: record.def.id,
      worldId: record.def.worldId,
      time: this.config.now(),
      durationMs,
    });
    try {
      this.callbacks.onLoaded?.(record.def.id, content);
    } catch {
      // Mounting is the driver's concern; a driver error must not corrupt state.
    }
    // Freed capacity: start the next queued section immediately.
    this.processQueueFromSettle();
  }

  private handleLoadFailure(record: SectionRecord<T>, token: number, err: unknown): void {
    const isStale =
      this.disposed ||
      record.opToken !== token ||
      record.signal?.cancelled ||
      record.state !== "loading" ||
      !this.sections.has(record.def.id);
    if (isStale) {
      // Abandoned load: nothing was published, nothing to clean. Unblock any
      // queued re-entry load.
      record.loadPendingRelease = false;
      if (!this.disposed && record.state === "queued") this.processQueueFromSettle();
      return;
    }
    const message = err instanceof Error ? err.message : String(err);
    record.attempts += 1;
    record.lastError = message;
    record.state = "failed";
    const delay = Math.min(
      this.config.retryBaseDelayMs * 2 ** (record.attempts - 1),
      this.config.retryMaxDelayMs,
    );
    record.nextRetryAt = this.config.now() + delay;
    this.totals.loadsFailed += 1;
    this.emit({
      type: "load-failed",
      sectionId: record.def.id,
      worldId: record.def.worldId,
      time: this.config.now(),
      error: message,
    });
    this.processQueueFromSettle();
  }

  /**
   * Transitions a section to `unloaded`, cancelling any in-flight load and
   * disposing loaded content exactly once. `silent` suppresses the unload
   * event during manager disposal / re-registration.
   */
  private unloadRecord(record: SectionRecord<T>, silent: boolean): void {
    const wasLoaded = record.state === "loaded";
    const wasInFlight =
      record.state === "loading" || record.loadPendingRelease === true;
    const hadContent = record.content;
    record.opToken += 1;
    if (record.signal) record.signal.cancelled = true;
    record.signal = null;
    record.state = "unloaded";
    record.content = null;
    record.active = false;
    // A cancelled load is still physically in flight. Remember that so a
    // re-entry queues a *fresh* load instead of starting a second one while
    // the abandoned builder is still running.
    if (wasInFlight) record.loadPendingRelease = true;
    if (wasLoaded) {
      this.totals.unloads += 1;
      if (hadContent) safeDispose(hadContent);
      try {
        this.callbacks.onUnloaded?.(record.def.id);
      } catch {
        // Driver errors must not corrupt streaming state.
      }
      if (!silent) {
        this.emit({
          type: "unload",
          sectionId: record.def.id,
          worldId: record.def.worldId,
          time: this.config.now(),
        });
      }
    }
  }
}

function safeDispose(content: SectionContent<unknown>): void {
  try {
    content.dispose?.();
  } catch {
    // Disposal errors must never break streaming or unmount.
  }
}
