/**
 * Central gameplay events for the shared player controller.
 *
 * Falling and impact are not modelled here; this module only publishes what
 * physically happened so a future consequence system (injury, death, checkpoints)
 * can subscribe without touching locomotion physics. No health, injury or death
 * state is stored or applied anywhere in this project.
 */
export type LandingSurface = "ground" | "water" | "unknown";

export interface LocomotionFallEvent {
  kind: "fall-start" | "landing" | "heavy-impact" | "severe-impact" | "world-boundary";
  caseId: string;
  /** Player body (feet) position at the moment of the event. */
  x: number;
  y: number;
  z: number;
  /** Elevation the fall started from (feet). Equal to y for non-fall events. */
  fallStartY: number;
  /** Downward distance travelled during the fall (m). */
  fallDistance: number;
  /** Seconds spent falling. */
  fallDuration: number;
  /** Vertical speed at impact (m/s, positive magnitude). */
  impactSpeed: number;
  surface: LandingSurface;
  /**
   * 0..1 softness of the physical surface that was hit (from the shared surface
   * classification). Fed to the shared impact classifier, so the same fall hurts
   * more on stone than on peat.
   */
  surfaceSoftness?: number;
  /** Measured water column at contact; omitted when depth is unknown or dry. */
  waterDepth?: number;
  /** Last verified safe support position, before the fall. */
  safeX: number;
  safeY: number;
  safeZ: number;
  /** Wall-clock milliseconds, for ordering against other systems. */
  time: number;
}

type Listener = (event: LocomotionFallEvent) => void;

const listeners = new Set<Listener>();

export function subscribeLocomotionEvents(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function emitLocomotionEvent(event: Omit<LocomotionFallEvent, "time">): void {
  const payload: LocomotionFallEvent = { ...event, time: Date.now() };
  listeners.forEach((listener) => {
    try {
      listener(payload);
    } catch {
      // A misbehaving consequence listener must never interrupt locomotion.
    }
  });
}
