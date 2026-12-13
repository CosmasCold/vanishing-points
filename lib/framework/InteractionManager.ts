/**
 * InteractionManager — centralized coordination over the existing input system.
 *
 * Input capture, bindings and pointer lock stay in
 * `lib/input/InputManager.ts` + `components/shared/InputSystemOverlay.tsx`
 * (AGENTS.md: extend, never duplicate). This manager adds the coordination
 * the framework needs on top of it:
 *
 * - a registry of named interaction targets per world,
 * - one dispatch path that respects gameplay lock state and input context,
 * - subscriptions so HUD/survey code reacts without polling the input manager.
 *
 * Registering a target never captures input by itself; the locomotion
 * controller still owns `onUse` timing. The manager only routes the call.
 *
 * Phase 6 (gameplay systems foundation): the manager is additive over the
 * Phase 1 dispatch contract. A target may now declare an optional
 * *examination* (what happens when it is physically used: opening a
 * specialized examination interface, operating a mechanism, travelling) and
 * optional *evidence* provenance. The centre-screen raycast that finds the
 * focused target stays in the case camera (StElmoCamera / BodieCamera /
 * FalkenruhCamera); the camera reports the focused id here via
 * `setFocusedTarget`, and dispatch goes through `dispatchFocused`. A
 * non-streaming world (St Elmo, Falkenruh, the orphaned Bodie) adopts the
 * process-wide `getSharedInteractionManager()` exactly as the streaming
 * worlds already use `GameRuntime.interactions`; `setActiveWorld(null)`
 * clears focus and drops that world's targets so stale targets can never
 * dispatch after a scene transition.
 */

import { inputManager, type ActionId } from "@/lib/input/InputManager";

/**
 * What a physically-used target initiates. `examine` opens the case's
 * specialized examination interface; `operate` runs a mechanism in the
 * world; `travel` changes the active world/sub-scene; `exit` returns to the
 * Archive; `inspectable` is a document/photograph that is picked up and
 * read. A target with no examination keeps the legacy bare behaviour.
 */
export type InteractionExaminationKind =
  | "examine"
  | "operate"
  | "travel"
  | "exit"
  | "inspectable";

export interface InteractionExamination {
  kind: InteractionExaminationKind;
  /** Evidence this examination can discover (world identity, not knowledge). */
  evidenceId?: string;
  /** World-side source reference; matches `Evidence.sourceRef` where set. */
  sourceRef?: string;
  caseId?: string;
}

/**
 * One examination point on a world object. An object may expose several
 * inspection points (e.g. the lamp mechanism's drive assembly and its
 * inspection panel); each point is its own registered target.
 */
export interface InteractionTarget {
  id: string;
  worldId: string;
  label: string;
  /** Called only when gameplay input is dispatchable (see InputManager). */
  onInteract: () => void;
  /** Optional extra guard evaluated at dispatch time. */
  isAvailable?: () => boolean;
  /** Phase 6: what physical use initiates (examination/operation/travel). */
  examination?: InteractionExamination;
}

export type InteractionEvent =
  | { type: "registered"; targetId: string; worldId: string }
  | { type: "unregistered"; targetId: string; worldId: string }
  | { type: "dispatched"; targetId: string; worldId: string }
  | { type: "rejected"; targetId: string; worldId: string; reason: string }
  | { type: "focused"; targetId: string | null; worldId: string | null };

type Listener = (event: InteractionEvent) => void;

export class InteractionManager {
  private readonly targets = new Map<string, InteractionTarget>();
  private readonly listeners = new Set<Listener>();
  private activeWorldId: string | null = null;
  private focusedTargetId: string | null = null;

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  setActiveWorld(worldId: string | null): void {
    this.activeWorldId = worldId;
    this.focusedTargetId = null;
    // Targets from other worlds stop dispatching immediately on a switch.
    for (const target of this.targets.values()) {
      if (target.worldId !== worldId) {
        this.emit({ type: "unregistered", targetId: target.id, worldId: target.worldId });
      }
    }
    for (const [id, target] of this.targets) {
      if (target.worldId !== worldId) this.targets.delete(id);
    }
    this.emit({ type: "focused", targetId: null, worldId });
  }

  /** The currently active world, if any has been adopted. */
  getActiveWorldId(): string | null {
    return this.activeWorldId;
  }

  /**
   * Reports the target the case camera's centre raycast currently finds
   * (or `null` when nothing is in range). Focus is world-scoped: a target
   * from another world is never recorded as focused. Dispatch is the only
   * path that may invoke `onInteract`.
   */
  setFocusedTarget(targetId: string | null): void {
    if (targetId !== null) {
      const target = this.targets.get(targetId);
      if (!target) return;
      if (this.activeWorldId && target.worldId !== this.activeWorldId) return;
    }
    if (this.focusedTargetId === targetId) return;
    this.focusedTargetId = targetId;
    this.emit({ type: "focused", targetId, worldId: this.activeWorldId });
  }

  getFocusedTargetId(): string | null {
    return this.focusedTargetId;
  }

  getFocusedTarget(): InteractionTarget | null {
    return this.focusedTargetId ? this.getTarget(this.focusedTargetId) : null;
  }

  register(target: InteractionTarget): () => void {
    this.targets.set(target.id, target);
    this.emit({ type: "registered", targetId: target.id, worldId: target.worldId });
    // Guarded unregister: a stale cleanup must not remove a newer
    // registration of the same id (StrictMode remount ordering).
    return () => {
      if (this.targets.get(target.id) === target) this.unregister(target.id);
    };
  }

  unregister(targetId: string): void {
    const target = this.targets.get(targetId);
    if (!target) return;
    this.targets.delete(targetId);
    if (this.focusedTargetId === targetId) this.focusedTargetId = null;
    this.emit({ type: "unregistered", targetId, worldId: target.worldId });
  }

  getTarget(targetId: string): InteractionTarget | null {
    return this.targets.get(targetId) ?? null;
  }

  listTargets(worldId?: string): InteractionTarget[] {
    const all = [...this.targets.values()];
    return worldId ? all.filter((t) => t.worldId === worldId) : all;
  }

  /**
   * Dispatches an interaction if the shared input system allows gameplay
   * interaction right now. Returns false (and does not call the handler) when
   * input is locked, the target belongs to another world, or the target's own
   * guard rejects it.
   */
  dispatch(targetId: string): boolean {
    const target = this.targets.get(targetId);
    if (!target) return false;
    if (this.activeWorldId && target.worldId !== this.activeWorldId) {
      this.emit({ type: "rejected", targetId, worldId: target.worldId, reason: "inactive-world" });
      return false;
    }
    if (!inputManager.canDispatchGameplayInteraction()) {
      this.emit({ type: "rejected", targetId, worldId: target.worldId, reason: "input-locked" });
      return false;
    }
    if (target.isAvailable && !target.isAvailable()) {
      this.emit({ type: "rejected", targetId, worldId: target.worldId, reason: "unavailable" });
      return false;
    }
    target.onInteract();
    this.emit({ type: "dispatched", targetId, worldId: target.worldId });
    return true;
  }

  /** Dispatches the camera-focused target, e.g. on `E` / pointer-locked click. */
  dispatchFocused(): boolean {
    return this.focusedTargetId ? this.dispatch(this.focusedTargetId) : false;
  }

  /** Subscribes to a shared input action and routes it to `dispatch`. */
  bindAction(action: ActionId, targetId: string): () => void {
    return inputManager.subscribeAction(action, () => {
      this.dispatch(targetId);
    });
  }

  private emit(event: InteractionEvent): void {
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch {
        // Observers must never break input dispatch.
      }
    }
  }
}

/**
 * Process-wide manager for worlds that do not own a streaming
 * `GameRuntime` (St Elmo `case-01`, Falkenruh/Bodie `case-02`). Streaming
 * worlds keep using their runtime-owned instance and its
 * `setActiveWorld` calls. One shared instance means one registry, one
 * focus record and one set of listeners across remounts.
 */
const SHARED_KEY = Symbol.for("vp.sharedInteractionManager.v1");
type SharedSlot = { manager: InteractionManager | null };

function sharedSlot(): SharedSlot {
  const holder = globalThis as unknown as Record<symbol, SharedSlot | undefined>;
  let slot = holder[SHARED_KEY];
  if (!slot) {
    slot = { manager: null };
    holder[SHARED_KEY] = slot;
  }
  return slot;
}

export function getSharedInteractionManager(): InteractionManager {
  const slot = sharedSlot();
  if (!slot.manager) slot.manager = new InteractionManager();
  return slot.manager;
}
