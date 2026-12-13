/**
 * GameRuntime — lifecycle coordination for the framework layer.
 *
 * The runtime owns *order*, not behaviour: which manager starts first, which
 * one stops first, and which one reports when something fails. The systems it
 * coordinates already exist and keep their own state:
 *
 *   GameShell (React) ── mounts ──▶ GameRuntime
 *                                    ├─ WorldManager ──▶ WorldStreamingManager
 *                                    ├─ EnvironmentManager (state only, today)
 *                                    ├─ PhysicsManager (facade over shared physics)
 *                                    └─ InteractionManager (facade over input)
 *
 * Expedition lifecycle stays in `lib/expedition/manager` (the only authority
 * for starting/resolving expeditions). The runtime never starts, resolves or
 * fails an expedition.
 */

import { WorldManager } from "./WorldManager";
import { EnvironmentManager } from "./EnvironmentManager";
import { PhysicsManager } from "./PhysicsManager";
import { getSharedInteractionManager, InteractionManager } from "./InteractionManager";
import { getTraversalManager, type TraversalManager } from "./TraversalManager";
import type { WorldStreamingConfig } from "./WorldStreamingManager";

export interface FrameworkSubsystem {
  readonly name: string;
  start?: () => void;
  stop?: () => void;
}

export interface GameRuntimeOptions {
  streaming: WorldStreamingConfig;
}

export class GameRuntime {
  readonly world: WorldManager;
  readonly environment = new EnvironmentManager();
  readonly physics = new PhysicsManager();
  /**
   * Phase 6: the process-wide shared manager. Streaming worlds (Borovsko,
   * Wittenoom) and non-streaming shells (St Elmo, Falkenruh) all route
   * through the one registry/focus record; `setActiveWorld` on scene entry
   * drops the previous world's targets. There is no per-runtime copy.
   */
  readonly interactions: InteractionManager = getSharedInteractionManager();
  /**
   * Authoritative player physics record + registered case descriptors.
   * Process-wide: the same record survives shell unmount/remount and visual
   * section transitions (see lib/framework/traversal/PlayerSimulation.ts).
   */
  readonly traversal: TraversalManager = getTraversalManager();
  private started = false;
  private readonly listeners = new Set<(event: string) => void>();

  constructor(options: GameRuntimeOptions) {
    this.world = new WorldManager(options.streaming);
  }

  onEvent(listener: (event: string) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  start(): void {
    if (this.started) return;
    this.started = true;
    this.environment.start();
    this.world.start();
    this.emit("runtime-started");
  }

  /** Stops subsystems in reverse order. Safe to call twice. */
  stop(): void {
    if (!this.started) return;
    this.world.stop();
    this.environment.stop();
    this.started = false;
    this.emit("runtime-stopped");
  }

  /**
   * Reports a subsystem failure from one place. The runtime does not swallow
   * the error silently: it records it on the environment snapshot and emits
   * `vp:framework-error` so the shell can surface it if it chooses.
   */
  reportError(subsystem: string, error: unknown): void {
    const detail = error instanceof Error ? error.message : String(error);
    this.environment.recordDiagnostic(`error:${subsystem}`, detail);
    this.emit(`error:${subsystem}:${detail}`);
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("vp:framework-error", { detail: { subsystem, error: detail } }),
      );
    }
  }

  private emit(event: string): void {
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch {
        // Observers must never break lifecycle.
      }
    }
  }
}

/**
 * Process-wide runtime used by the shell. Created lazily so server rendering
 * never touches browser-only subsystems.
 */
let sharedRuntime: GameRuntime | null = null;

export function getGameRuntime(options?: GameRuntimeOptions): GameRuntime {
  if (!sharedRuntime) {
    if (!options) {
      throw new Error("[Framework] getGameRuntime requires streaming config on first call");
    }
    sharedRuntime = new GameRuntime(options);
  }
  return sharedRuntime;
}

export function resetGameRuntimeForTests(): void {
  sharedRuntime?.stop();
  sharedRuntime = null;
}
