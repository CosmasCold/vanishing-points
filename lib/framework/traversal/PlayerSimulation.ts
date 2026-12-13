/**
 * PlayerSimulation — the authoritative player physics record.
 *
 * Physics must not depend on which visual sections are loaded. This module is
 * the one place that holds position, velocity, grounded state, traversal state
 * and the water frame across frames, section load/unload and React remounts.
 * It never reads a mesh, a scene graph or a section.
 *
 * What it owns:
 *  - the current pose (feet position), velocity, yaw/pitch, crouch flag
 *  - the authoritative `TraversalStateId` and water phase
 *  - the world it belongs to, and therefore whether incoming data is stale
 *
 * What it does not own (deliberately):
 *  - the physics integration itself — `AdvancedLocomotion`,
 *    `PhysicalTraversal` and the two case controllers keep their solvers
 *  - the condition/expedition state (`lib/expedition/`), collision geometry,
 *    surface classification and rendering
 *
 * Continuity contract:
 *  - Section transitions never reset, clamp or rewrite the record. They are
 *    counted and observed only (`beginSectionTransition`/`endSectionTransition`).
 *  - Entering the *same* world keeps the record. Entering a *different* world
 *    replaces it with that world's spawn, so a case switch cannot inherit the
 *    previous case's position, velocity, fall or swim state.
 *  - Frames tagged with another world id are rejected and counted, so a
 *    late frame from a disposed controller cannot move the player.
 *
 * Pure TypeScript: no three, no React, no DOM.
 */

import {
  transitionTraversalState,
  type TraversalStateId,
  type TraversalWaterPhase,
} from "./TraversalStateModel";
import type { PlayerPosture } from "@/lib/physics/playerBodyProfile";

export type PlayerSupport = "ground" | "water" | "bridge" | "ladder" | "unknown";

export interface PlayerWaterFrame {
  phase: TraversalWaterPhase;
  /** Water column under the body, metres. 0 when dry. */
  depth: number;
  /** World-space water surface elevation. */
  surfaceY: number;
  /** Eye below the surface. */
  submerged: boolean;
}

export interface PlayerFrame {
  /** Owning world id (case id). Frames for another world are rejected. */
  worldId?: string;
  /** Feet position, metres. */
  pose: { x: number; y: number; z: number };
  /** Horizontal velocity (x, z) and vertical velocity (y), m/s. */
  velocity: { x: number; y: number; z: number };
  yaw: number;
  pitch: number;
  grounded: boolean;
  crouched: boolean;
  /** Active shared body profile id, when supplied by the controller. */
  bodyProfile?: PlayerPosture;
  state: TraversalStateId;
  support: PlayerSupport;
  water: PlayerWaterFrame;
}

export interface PlayerSpawn {
  x: number;
  z: number;
  /** Feet elevation; defaults to 0 and is corrected by the first frame. */
  y?: number;
  yaw: number;
  pitch?: number;
}

export interface PlayerStateChange {
  /** Frame number at which the change was observed. */
  frame: number;
  from: TraversalStateId;
  to: TraversalStateId;
  /** False when the shared table does not allow this change. */
  legal: boolean;
}

/** Number of recent state changes kept for diagnostics and tests. */
export const PLAYER_STATE_HISTORY_LIMIT = 32;

export type PlayerTraversalSnapshot = PlayerSimulationSnapshot;
export type PlayerTraversalState = TraversalStateId;

export interface PlayerSimulationSnapshot {
  worldId: string | null;
  epoch: number;
  pose: { x: number; y: number; z: number };
  velocity: { x: number; y: number; z: number };
  yaw: number;
  pitch: number;
  grounded: boolean;
  crouched: boolean;
  /** Active shared body profile id. */
  bodyProfile: PlayerPosture;
  state: TraversalStateId;
  support: PlayerSupport;
  water: PlayerWaterFrame;
  frames: number;
  staleFrameRejections: number;
  teleports: number;
  worldEntries: number;
  sectionTransitions: { opened: number; closed: number; inFlight: string[] };
  resetsDuringTransition: number;
  stateTransitions: number;
  /** Changes refused by `TRAVERSAL_TRANSITIONS`; should stay zero. */
  illegalStateTransitions: number;
  stateHistory: PlayerStateChange[];
}

/** Reusable frame object; `applyFrame` copies out of it. */
export function createPlayerFrame(): PlayerFrame {
  return {
    pose: { x: 0, y: 0, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    grounded: true,
    crouched: false,
    bodyProfile: "standing",
    state: "idle",
    support: "unknown",
    water: { phase: "dry", depth: 0, surfaceY: 0, submerged: false },
  };
}

/** A single-frame horizontal move above this is a teleport, not a step. */
export const PLAYER_TELEPORT_DISTANCE = 1.0;

const finite = (value: number, fallback = 0) =>
  Number.isFinite(value) ? value : fallback;

export class PlayerSimulation {
  private worldId: string | null = null;
  private epoch = 0;
  private pose = { x: 0, y: 0, z: 0 };
  private velocity = { x: 0, y: 0, z: 0 };
  private yaw = 0;
  private pitch = 0;
  private grounded = true;
  private crouched = false;
  private bodyProfile: PlayerPosture = "standing";
  private state: TraversalStateId = "idle";
  private support: PlayerSupport = "unknown";
  private water: PlayerWaterFrame = {
    phase: "dry",
    depth: 0,
    surfaceY: 0,
    submerged: false,
  };
  private frames = 0;
  private staleFrameRejections = 0;
  private teleports = 0;
  private worldEntries = 0;
  private transitions = { opened: 0, closed: 0, inFlight: new Set<string>() };
  private resetsDuringTransition = 0;
  private stateTransitions = 0;
  private illegalStateTransitions = 0;
  private stateHistory: PlayerStateChange[] = [];

  getWorldId(): string | null {
    return this.worldId;
  }

  /**
   * Announce the world the player is in.
   *
   * First entry, or entry into a different world, places the body at the
   * given spawn and clears every kinematic value. Re-entry into the same
   * world is a no-op (a StrictMode remount or a section reload must not move
   * the player), and during an open section transition it is counted as an
   * error.
   */
  enterWorld(worldId: string, spawn: PlayerSpawn): void {
    if (this.worldId === worldId) {
      if (this.transitions.inFlight.size > 0) this.resetsDuringTransition += 1;
      return;
    }
    this.worldId = worldId;
    this.epoch += 1;
    this.worldEntries += 1;
    this.pose.x = finite(spawn.x);
    this.pose.z = finite(spawn.z);
    this.pose.y = finite(spawn.y ?? 0);
    this.velocity.x = 0;
    this.velocity.y = 0;
    this.velocity.z = 0;
    this.yaw = finite(spawn.yaw);
    this.pitch = finite(spawn.pitch ?? 0);
    this.grounded = true;
    this.crouched = false;
  this.bodyProfile = "standing";
    this.state = "idle";
    this.support = "unknown";
    this.water.phase = "dry";
    this.water.depth = 0;
    this.water.surfaceY = 0;
    this.water.submerged = false;
    this.frames = 0;
    this.teleports = 0;
    this.stateTransitions = 0;
    this.illegalStateTransitions = 0;
    this.stateHistory = [];
  }

  /**
   * Copy one controller frame into the record. Returns false when the frame
   * was rejected (non-finite, or tagged with a different world).
   */
  applyFrame(frame: PlayerFrame): boolean {
    if (!this.worldId) return false;
    if (frame.worldId !== undefined && frame.worldId !== this.worldId) {
      this.staleFrameRejections += 1;
      return false;
    }
    const x = frame.pose.x;
    const y = frame.pose.y;
    const z = frame.pose.z;
    if (![x, y, z, frame.velocity.x, frame.velocity.y, frame.velocity.z, frame.yaw, frame.pitch].every(Number.isFinite)) {
      this.staleFrameRejections += 1;
      return false;
    }
    const moved = Math.hypot(x - this.pose.x, z - this.pose.z);
    if (this.frames > 0 && moved > PLAYER_TELEPORT_DISTANCE) this.teleports += 1;
    this.pose.x = x;
    this.pose.y = y;
    this.pose.z = z;
    this.velocity.x = frame.velocity.x;
    this.velocity.y = frame.velocity.y;
    this.velocity.z = frame.velocity.z;
    // Audit the change against the one shared table. The frame is still
    // accepted: the controller's physics is authoritative, so an out-of-table
    // change is a table defect to report, never a reason to drop a frame.
    if (this.frames > 0 && frame.state !== this.state) {
      const change = transitionTraversalState(this.state, frame.state);
      this.stateTransitions += 1;
      if (!change.ok) this.illegalStateTransitions += 1;
      this.stateHistory.push({
        frame: this.frames,
        from: this.state,
        to: frame.state,
        legal: change.ok,
      });
      if (this.stateHistory.length > PLAYER_STATE_HISTORY_LIMIT) {
        this.stateHistory.splice(0, this.stateHistory.length - PLAYER_STATE_HISTORY_LIMIT);
      }
    }
    this.yaw = frame.yaw;
    this.pitch = frame.pitch;
    this.grounded = frame.grounded;
    this.crouched = frame.crouched;
  this.bodyProfile = frame.bodyProfile ?? this.bodyProfile;
    this.state = frame.state;
    this.support = frame.support;
    this.water.phase = frame.water.phase;
    this.water.depth = finite(frame.water.depth);
    this.water.surfaceY = finite(frame.water.surfaceY);
    this.water.submerged = frame.water.submerged;
    this.frames += 1;
    return true;
  }

  /** A section has started loading or unloading. Observation only. */
  beginSectionTransition(sectionId: string): void {
    if (this.transitions.inFlight.has(sectionId)) return;
    this.transitions.inFlight.add(sectionId);
    this.transitions.opened += 1;
  }

  /** A section transition finished. Observation only. */
  endSectionTransition(sectionId: string): void {
    if (!this.transitions.inFlight.delete(sectionId)) return;
    this.transitions.closed += 1;
  }

  isTransitioning(): boolean {
    return this.transitions.inFlight.size > 0;
  }

  snapshot(): PlayerSimulationSnapshot {
    return {
      worldId: this.worldId,
      epoch: this.epoch,
      pose: { ...this.pose },
      velocity: { ...this.velocity },
      yaw: this.yaw,
      pitch: this.pitch,
      grounded: this.grounded,
      crouched: this.crouched,
      bodyProfile: this.bodyProfile,
      state: this.state,
      support: this.support,
      water: { ...this.water },
      frames: this.frames,
      staleFrameRejections: this.staleFrameRejections,
      teleports: this.teleports,
      worldEntries: this.worldEntries,
      sectionTransitions: {
        opened: this.transitions.opened,
        closed: this.transitions.closed,
        inFlight: [...this.transitions.inFlight],
      },
      resetsDuringTransition: this.resetsDuringTransition,
      stateTransitions: this.stateTransitions,
      illegalStateTransitions: this.illegalStateTransitions,
      stateHistory: [...this.stateHistory],
    };
  }

  /** Test/tooling reset only; the game never calls this while playing. */
  resetForTests(): void {
    this.worldId = null;
    this.epoch = 0;
    this.pose = { x: 0, y: 0, z: 0 };
    this.velocity = { x: 0, y: 0, z: 0 };
    this.yaw = 0;
    this.pitch = 0;
    this.grounded = true;
    this.crouched = false;
  this.bodyProfile = "standing";
    this.state = "idle";
    this.support = "unknown";
    this.water = { phase: "dry", depth: 0, surfaceY: 0, submerged: false };
    this.frames = 0;
    this.staleFrameRejections = 0;
    this.teleports = 0;
    this.worldEntries = 0;
    this.transitions = { opened: 0, closed: 0, inFlight: new Set<string>() };
    this.resetsDuringTransition = 0;
    this.stateTransitions = 0;
    this.illegalStateTransitions = 0;
    this.stateHistory = [];
  }
}

/**
 * Process-wide record shared by both environments' player controllers.
 *
 * Stored on `globalThis` under a registered symbol, not in a module variable:
 * the bundler can evaluate this module more than once (separate client chunks
 * for shared and case code), and a module-local singleton would then be two
 * records that silently disagree. One realm, one record.
 */
const SHARED_KEY = Symbol.for("vp.playerSimulation.v1");

type SharedSlot = { simulation: PlayerSimulation | null };

function sharedSlot(): SharedSlot {
  const holder = globalThis as unknown as Record<symbol, SharedSlot | undefined>;
  let slot = holder[SHARED_KEY];
  if (!slot) {
    slot = { simulation: null };
    holder[SHARED_KEY] = slot;
  }
  return slot;
}

export function getPlayerTraversalSnapshot(): PlayerSimulationSnapshot {
  return getPlayerSimulation().snapshot();
}

export function getPlayerSimulation(): PlayerSimulation {
  const slot = sharedSlot();
  if (!slot.simulation) slot.simulation = new PlayerSimulation();
  return slot.simulation;
}

/** Test-only: drop the shared record so each test starts clean. */
export function resetPlayerSimulationForTests(): void {
  const slot = sharedSlot();
  slot.simulation?.resetForTests();
  slot.simulation = null;
}
