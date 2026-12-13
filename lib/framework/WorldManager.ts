/**
 * WorldManager — active-world ownership and transitions.
 *
 * The shell (`GameShell` + `SceneTransition`) already owns *mounting*: which
 * Canvas exists, fade timing and renderer teardown. The WorldManager owns the
 * framework view of the same transition: which world is active, when its
 * sections may stream, and the unload of the previous world's sections.
 *
 * Transition order (driven by the shell):
 *   1. `beginTransition(worldId)` — marks the incoming world pending. Nothing
 *      unloads yet; the outgoing world keeps streaming.
 *   2. The shell mounts the incoming scene and reports ready.
 *   3. `activateWorld(worldId)` — the outgoing world's sections unload and
 *      dispose, then the incoming world becomes the streaming target.
 *   4. `endTransition()` — clears the pending state.
 *
 * `abortTransition()` returns to the current world without changes.
 */

import {
  WorldStreamingManager,
  type PlayerPoseXZ,
  type SectionContent,
  type StreamingEvent,
  type StreamingSnapshot,
  type WorldSectionDef,
  type WorldStreamingCallbacks,
  type WorldStreamingConfig,
} from "./WorldStreamingManager";
import { getWorld } from "./WorldRegistry";

export type WorldTransitionState = "idle" | "pending";

export class WorldManager {
  readonly streaming: WorldStreamingManager;
  private activeWorldId: string | null = null;
  private pendingWorldId: string | null = null;
  private transitionState: WorldTransitionState = "idle";

  constructor(
    config: WorldStreamingConfig,
    callbacks: WorldStreamingCallbacks = {},
  ) {
    this.streaming = new WorldStreamingManager(config, callbacks);
  }

  getActiveWorldId(): string | null {
    return this.activeWorldId;
  }

  getPendingWorldId(): string | null {
    return this.pendingWorldId;
  }

  getTransitionState(): WorldTransitionState {
    return this.transitionState;
  }

  start(): void {
    // Streaming is driven by update() calls from the mounted scene; there is
    // no background timer to start. Kept explicit for lifecycle symmetry.
  }

  stop(): void {
    this.streaming.disposeAll();
    this.activeWorldId = null;
    this.pendingWorldId = null;
    this.transitionState = "idle";
  }

  registerSection<T>(def: WorldSectionDef<T>): void {
    this.streaming.register(def as WorldSectionDef<unknown>);
  }

  unregisterSection(sectionId: string): void {
    this.streaming.unregister(sectionId);
  }

  beginTransition(worldId: string): void {
    if (worldId === this.activeWorldId) return;
    this.pendingWorldId = worldId;
    this.transitionState = "pending";
  }

  /**
   * Makes `worldId` the streaming target. Unloads the previous world's
   * sections first (disposing their content), then activates the new world.
   * Call only after the incoming scene is mounted (shell ready signal).
   */
  activateWorld(worldId: string): void {
    if (worldId === this.activeWorldId) {
      this.pendingWorldId = null;
      this.transitionState = "idle";
      return;
    }
    // Unload happens inside the streaming manager when the world switches.
    this.streaming.setWorld(worldId);
    this.activeWorldId = worldId;
    this.pendingWorldId = null;
    this.transitionState = "idle";
  }

  abortTransition(): void {
    this.pendingWorldId = null;
    this.transitionState = "idle";
  }

  /** Convenience for a direct switch without a fading transition. */
  switchWorld(worldId: string | null): void {
    this.streaming.setWorld(worldId);
    this.activeWorldId = worldId;
    this.pendingWorldId = null;
    this.transitionState = "idle";
  }

  /**
   * Frame driver. The mounted scene calls this every frame with the player
   * pose; velocity (m/s, XZ) only influences load priority.
   */
  update(pose: PlayerPoseXZ, velocity?: PlayerPoseXZ): void {
    this.streaming.update(pose, velocity);
  }

  getWorldLabel(): string {
    return getWorld(this.activeWorldId)?.label ?? this.activeWorldId ?? "none";
  }

  getSnapshot(): StreamingSnapshot {
    return this.streaming.getSnapshot();
  }

  subscribe(listener: (event: StreamingEvent) => void): () => void {
    return this.streaming.subscribe(listener);
  }

  /** Content accessor used by section renderers. */
  getSectionContent<T>(sectionId: string): SectionContent<T> | null {
    return this.streaming.getContent(sectionId) as SectionContent<T> | null;
  }
}
