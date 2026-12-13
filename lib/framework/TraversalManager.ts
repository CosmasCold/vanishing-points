/**
 * TraversalManager — framework binding for the shared traversal model.
 *
 * Holds:
 *  - the process-wide `PlayerSimulation` record (authoritative physics state)
 *  - the registered environment adapters, keyed by case id
 *  - streaming-transition accounting, so section loads can be proven not to
 *    reset the player
 *
 * It does not integrate physics and does not own collision. Cases keep their
 * controllers (`TerrainLocomotion`, `BorovskoCamera`) and their geometry.
 */

import {
  PlayerSimulation,
  getPlayerSimulation,
  type PlayerFrame,
  type PlayerSpawn,
} from "./traversal/PlayerSimulation";
import {
  validateTraversalAdapter,
  type TraversalEnvironmentAdapter,
} from "./traversal/TraversalEnvironmentAdapter";
import {
  TRAVERSAL_MODEL_VERSION,
  TRAVERSAL_STATE_TEXT,
  type TraversalStateId,
} from "./traversal/TraversalStateModel";

export interface RegisteredEnvironment {
  adapter: TraversalEnvironmentAdapter;
  problems: string[];
}

export class TraversalManager {
  readonly modelVersion = TRAVERSAL_MODEL_VERSION;
  private readonly environments = new Map<string, RegisteredEnvironment>();

  /** The authoritative player physics record. */
  get player(): PlayerSimulation {
    return getPlayerSimulation();
  }

  /** Read-only snapshot of the authoritative player traversal state. */
  getPlayerSnapshot(): ReturnType<PlayerSimulation["snapshot"]> {
    return this.player.snapshot();
  }

  /**
   * Register a case's traversal descriptor. Validation problems are recorded
   * rather than thrown: a geometry authoring mistake must not stop the game.
   */
  registerEnvironment(adapter: TraversalEnvironmentAdapter): RegisteredEnvironment {
    const problems = validateTraversalAdapter(adapter);
    const entry = { adapter, problems };
    this.environments.set(adapter.caseId, entry);
    return entry;
  }

  /**
   * Drop a case's descriptor when its camera unmounts. Keeps the process-wide
   * manager free of adapters from cases that are no longer mounted.
   */
  unregisterEnvironment(caseId: string): boolean {
    return this.environments.delete(caseId);
  }

  getEnvironment(caseId: string): TraversalEnvironmentAdapter | null {
    return this.environments.get(caseId)?.adapter ?? null;
  }

  environmentProblems(): Array<{ caseId: string; problems: string[] }> {
    return [...this.environments.values()]
      .filter((entry) => entry.problems.length > 0)
      .map((entry) => ({ caseId: entry.adapter.caseId, problems: entry.problems }));
  }

  /**
   * Enter an environment. Same world keeps the record (section reload must not
   * move the player); a different world is placed at the spawn given here.
   */
  enterEnvironment(caseId: string, spawn?: PlayerSpawn): void {
    const adapter = this.environments.get(caseId)?.adapter;
    const at =
      spawn ??
      (adapter
        ? {
            x: adapter.spawn.x,
            z: adapter.spawn.z,
            y: adapter.ground(adapter.spawn.x, adapter.spawn.z),
            yaw: adapter.spawn.yaw,
            pitch: adapter.spawn.pitch,
          }
        : { x: 0, z: 0, yaw: 0 });
    this.player.enterWorld(caseId, at);
    this.publishDiagnostics();
  }

  /** Forward one controller frame to the record. */
  applyFrame(frame: PlayerFrame): boolean {
    return this.player.applyFrame(frame);
  }

  /** Streaming events: observation only, never a reset. */
  noteStreamingEvent(type: string, sectionId: string): void {
    if (type === "load-start") {
      this.player.beginSectionTransition(sectionId);
      return;
    }
    if (type === "load-complete" || type === "load-failed") {
      this.player.endSectionTransition(sectionId);
      return;
    }
    if (type === "unload") {
      // Unload is atomic: count it without opening a window.
      this.player.beginSectionTransition(sectionId);
      this.player.endSectionTransition(sectionId);
    }
  }

  /** Diagnostic snapshot: state, water frame, continuity counters. */
  snapshot() {
    const player = this.player.snapshot();
    return {
      modelVersion: this.modelVersion,
      worldId: player.worldId,
      state: player.state,
      stateLabel: TRAVERSAL_STATE_TEXT[player.state as TraversalStateId] ?? player.state,
      player,
      transitions: {
        total: player.stateTransitions,
        illegal: player.illegalStateTransitions,
        recent: player.stateHistory,
        sections: player.sectionTransitions,
      },
      environments: [...this.environments.values()].map((entry) => ({
        caseId: entry.adapter.caseId,
        streams: Boolean(entry.adapter.notes?.includes("streams")),
        water: entry.adapter.water ? entry.adapter.water.kind ?? "water" : null,
        climbs: entry.adapter.climbs?.length ?? 0,
        hazards: entry.adapter.hazards?.length ?? 0,
        problems: entry.problems,
      })),
    };
  }

  /** Clear every registered environment (test/tooling only). */
  clearEnvironments(): void {
    this.environments.clear();
  }

  /** Publishes `window.__vpTraversal` when diagnostics are enabled. */
  publishDiagnostics(): void {
    if (typeof window === "undefined") return;
    const enabled =
      process.env.NODE_ENV !== "production" ||
      new URLSearchParams(window.location.search).has("traversalDiagnostics");
    if (!enabled) return;
    const target = window as unknown as { __vpTraversal?: unknown };
    const manager = this;
    // A live view, not a copy: the record changes every frame, and a frozen
    // snapshot would report stale pose and transition counters.
    target.__vpTraversal = {
      get snapshot() {
        return manager.snapshot();
      },
      get player() {
        return manager.player.snapshot();
      },
      get worldId() {
        return manager.player.getWorldId();
      },
      get state() {
        return manager.player.snapshot().state;
      },
      get environments() {
        return manager.snapshot().environments;
      },
      get environment() {
        const worldId = manager.player.getWorldId();
        return worldId ? manager.getEnvironment(worldId) : null;
      },
      get problems() {
        return manager.environmentProblems();
      },
      get transitions() {
        return manager.snapshot().transitions;
      },
    };
  }
}

/**
 * Process-wide instance. GameRuntime, both case cameras and diagnostics read
 * this one object, so there is exactly one player record and one adapter list
 * regardless of which shell is mounted.
 */
const SHARED_KEY = Symbol.for("vp.traversalManager.v1");

type SharedSlot = { manager: TraversalManager | null };

function sharedSlot(): SharedSlot {
  const holder = globalThis as unknown as Record<symbol, SharedSlot | undefined>;
  let slot = holder[SHARED_KEY];
  if (!slot) {
    slot = { manager: null };
    holder[SHARED_KEY] = slot;
  }
  return slot;
}

export function getTraversalManager(): TraversalManager {
  const slot = sharedSlot();
  if (!slot.manager) slot.manager = new TraversalManager();
  return slot.manager;
}

export function resetTraversalManagerForTests(): void {
  const slot = sharedSlot();
  slot.manager?.clearEnvironments();
  slot.manager = null;
}
