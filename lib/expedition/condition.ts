/**
 * Shared physical condition and breath state.
 *
 * Pure runtime state mutated once per frame by the authoritative locomotion
 * controller (and by Borovsko's water loop). It never allocates per frame, never
 * touches React state, and never stores investigative progress.
 *
 * Impairment is expressed as a 0..1 factor plus a run permission, both read by
 * the shared controller so there is no second injured movement controller.
 */
import { getExpeditionSettings } from "./settings";
import type { InjuryKind, InjurySeverity } from "./types";

export type ConditionLevel =
  | "normal"
  | "mild"
  | "moderate"
  | "serious"
  | "critical"
  | "exhausted"
  | "cold-shock"
  | "respiratory-distress";

interface ConditionInjury {
  severity: InjurySeverity;
  kind: InjuryKind;
  /** Remaining seconds of impairment. */
  remaining: number;
  duration: number;
}

export const CONDITION_TUNING = {
  /** Impairment contributed by each severity (0..1 additively clamped). */
  IMPAIRMENT: { mild: 0.16, moderate: 0.3, serious: 0.5, critical: 1 } as Record<InjurySeverity, number>,
  /** Seconds of impairment per severity, before the difficulty scale. */
  DURATION_SECONDS: { mild: 22, moderate: 45, serious: 90, critical: 0 } as Record<InjurySeverity, number>,
  /** Seconds to recover 1 second of impairment when resting (not moving fast). */
  REST_RECOVERY_MULTIPLIER: 1.6,
  /** Repeated impacts inside this window worsen the condition. */
  WORSENING_WINDOW_SECONDS: 75,
  /** Below this speed the investigator is considered to be resting. */
  REST_SPEED: 0.4,
  /** Swimming effort drains this much stamina per second of swimming. */
  SWIM_STAMINA_DRAIN: 0.055,
  STAMINA_RECOVERY_PER_SECOND: 0.14,
  /** Exhaustion flips on below this stamina, and clears above the second value. */
  EXHAUSTION_OFF: 0.2,
  EXHAUSTION_ON: 0.55,
  /** Cold shock: seconds of disruption when entering cold water. */
  COLD_SHOCK_SECONDS: 3.2,
} as const;

export interface ConditionSnapshot {
  level: ConditionLevel;
  impairment: number;
  speedScale: number;
  canRun: boolean;
  gaitAsymmetry: number;
  breath: number;
  submerged: boolean;
  submersionSeconds: number;
  drowning: boolean;
  exhausted: boolean;
  coldShock: boolean;
  respiratoryDistress: boolean;
  stamina: number;
}

const state = {
  injuries: [] as ConditionInjury[],
  impairment: 0,
  stamina: 1,
  exhausted: false,
  coldShockRemaining: 0,
  breath: 1,
  submersionSeconds: 0,
  breathingSeconds: 0,
  submerged: false,
  drowning: false,
  inColdWater: false,
  lastImpactAt: -Infinity,
  impacts: 0,
  elapsed: 0,
};

const snapshot: ConditionSnapshot = {
  level: "normal",
  impairment: 0,
  speedScale: 1,
  canRun: true,
  gaitAsymmetry: 0,
  breath: 1,
  submerged: false,
  submersionSeconds: 0,
  drowning: false,
  exhausted: false,
  coldShock: false,
  respiratoryDistress: false,
  stamina: 1,
};

const listeners = new Set<(snapshot: ConditionSnapshot) => void>();

export function subscribeCondition(listener: (snapshot: ConditionSnapshot) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function publish() {
  listeners.forEach((listener) => listener(snapshot));
}

/** Reset every temporary physical state. Called on Archive return and case travel. */
export function resetPhysicalCondition() {
  state.injuries.length = 0;
  state.impairment = 0;
  state.stamina = 1;
  state.exhausted = false;
  state.coldShockRemaining = 0;
  state.breath = 1;
  state.submersionSeconds = 0;
  state.breathingSeconds = 0;
  state.submerged = false;
  state.drowning = false;
  state.inColdWater = false;
  state.lastImpactAt = -Infinity;
  state.impacts = 0;
  state.elapsed = 0;
  updateSnapshot();
  publish();
}

/**
 * Apply a physical injury. Returns the effective severity after repeated-impact
 * worsening, which the expedition manager records on the expedition.
 */
export function applyInjury(input: {
  severity: InjurySeverity;
  kind: InjuryKind;
  /** Multiplier applied to the configured duration. */
  durationScale?: number;
}): { severity: InjurySeverity; durationMs: number; worsened: boolean } {
  const settings = getExpeditionSettings();
  const now = state.elapsed;
  const worsened =
    now - state.lastImpactAt < CONDITION_TUNING.WORSENING_WINDOW_SECONDS && state.impairment > 0.05;
  let severity = input.severity;
  if (worsened) {
    severity =
      severity === "mild" ? "moderate" : severity === "moderate" ? "serious" : severity;
  }
  const base = CONDITION_TUNING.DURATION_SECONDS[severity];
  const duration = base * settings.injuryDurationScale * (input.durationScale ?? 1);
  if (duration > 0) {
    state.injuries.push({ severity, kind: input.kind, remaining: duration, duration });
  }
  state.lastImpactAt = now;
  state.impacts += 1;
  updateSnapshot();
  publish();
  return { severity, durationMs: Math.round(duration * 1000), worsened };
}

/** True when the accumulated impairment is catastrophic. */
export function isCriticalCondition() {
  return state.impairment >= 0.999;
}

export function markDrowning() {
  state.drowning = true;
  state.impairment = 1;
  updateSnapshot();
  publish();
}

/**
 * Advance condition timers. Called exactly once per simulated frame by the
 * authoritative locomotion controller, or by the Borovsko water loop.
 */
export function tickCondition(
  dt: number,
  context: {
    speed: number;
    swimming: boolean;
    submerged: boolean;
    inWater: boolean;
    coldWater?: boolean;
    drowning?: boolean;
  },
) {
  const previousLevel = snapshot.level;
  const previouslySubmerged = snapshot.submerged;
  state.elapsed += dt;
  const settings = getExpeditionSettings();

  // Injuries recover, faster when the investigator is resting.
  const restMultiplier =
    context.speed < CONDITION_TUNING.REST_SPEED ? CONDITION_TUNING.REST_RECOVERY_MULTIPLIER : 1;
  for (let i = state.injuries.length - 1; i >= 0; i--) {
    const injury = state.injuries[i];
    injury.remaining -= dt * restMultiplier;
    if (injury.remaining <= 0) state.injuries.splice(i, 1);
  }

  // Stamina: swimming and running cost effort, standing still restores it.
  if (context.swimming) {
    state.stamina = Math.max(0, state.stamina - CONDITION_TUNING.SWIM_STAMINA_DRAIN * dt);
  } else if (context.speed < CONDITION_TUNING.REST_SPEED) {
    state.stamina = Math.min(1, state.stamina + CONDITION_TUNING.STAMINA_RECOVERY_PER_SECOND * dt);
  }
  if (state.stamina < CONDITION_TUNING.EXHAUSTION_OFF) state.exhausted = true;
  else if (state.stamina > CONDITION_TUNING.EXHAUSTION_ON) state.exhausted = false;

  // Cold-water shock and respiratory demand.
  const cold = Boolean(context.coldWater && context.inWater);
  if (cold && !state.inColdWater) {
    state.coldShockRemaining = CONDITION_TUNING.COLD_SHOCK_SECONDS;
  }
  state.inColdWater = cold;
  if (state.coldShockRemaining > 0) state.coldShockRemaining = Math.max(0, state.coldShockRemaining - dt);

  const breathBudget = settings.breathHoldSeconds;
  if (context.submerged) {
    state.submersionSeconds += dt;
    state.breathingSeconds = 0;
    state.breath = Math.max(0, state.breath - dt / breathBudget);
  } else {
    state.submersionSeconds = 0;
    state.breathingSeconds += dt;
    state.breath = Math.min(1, state.breath + dt / Math.max(4, breathBudget * 0.35));
  }
  state.submerged = context.submerged;

  const distress =
    context.submerged && state.submersionSeconds > breathBudget * 0.55;
  if (context.drowning) {
    state.drowning = true;
    state.impairment = 1;
  }
  updateSnapshot(distress);
  if (distress || context.submerged || state.exhausted || state.coldShockRemaining > 0 ||
      previousLevel !== snapshot.level || previouslySubmerged !== snapshot.submerged) publish();
}

function updateSnapshot(distress = false) {
  let impairment = 0;
  for (const injury of state.injuries) {
    impairment += CONDITION_TUNING.IMPAIRMENT[injury.severity];
  }
  if (state.exhausted) impairment = Math.max(impairment, 0.34);
  if (state.coldShockRemaining > 0) impairment = Math.max(impairment, 0.22);
  if (distress) impairment = Math.max(impairment, 0.28);
  state.impairment = state.drowning ? 1 : Math.min(1, impairment);

  const settings = getExpeditionSettings();
  snapshot.impairment = state.impairment;
  snapshot.stamina = state.stamina;
  snapshot.breath = state.breath;
  snapshot.submerged = state.submerged;
  snapshot.submersionSeconds = state.submersionSeconds;
  snapshot.drowning = state.drowning;
  snapshot.exhausted = state.exhausted;
  snapshot.coldShock = state.coldShockRemaining > 0;
  snapshot.respiratoryDistress = distress;
  snapshot.canRun = state.impairment < 0.42 && !state.exhausted;
  // Impairment costs up to 42% of walking pace: serious but never trapping.
  snapshot.speedScale = 1 - Math.min(0.42, state.impairment * 0.42);
  snapshot.gaitAsymmetry = Math.min(1, state.impairment * 1.15);
  if (state.drowning) snapshot.level = "critical";
  else if (distress) snapshot.level = "respiratory-distress";
  else if (state.coldShockRemaining > 0) snapshot.level = "cold-shock";
  else if (state.exhausted) snapshot.level = "exhausted";
  else if (state.impairment >= 0.999) snapshot.level = "critical";
  else if (state.impairment >= 0.45) snapshot.level = "serious";
  else if (state.impairment >= 0.22) snapshot.level = "moderate";
  else if (state.impairment > 0.02) snapshot.level = "mild";
  else snapshot.level = "normal";
  if (settings.showConditionIndicator) {
    // Accessibility indicator is read by the overlay from the same snapshot.
  }
}

export function getCondition(): Readonly<ConditionSnapshot> {
  return snapshot;
}

/** Development controls set the shared airway budget, never a second timer. */
export function setBreathForDiagnostics(seconds: number) {
  const budget = getExpeditionSettings().breathHoldSeconds;
  state.breath = Math.max(0, Math.min(1, seconds / budget));
  state.submersionSeconds = (1 - state.breath) * budget;
  updateSnapshot(state.submerged && state.breath < 0.45);
  publish();
}

/** Testing / terminology helpers. */
export function conditionLabel(level: ConditionLevel): string {
  switch (level) {
    case "normal":
      return "Normal condition";
    case "mild":
      return "Mild injury";
    case "moderate":
      return "Moderate injury";
    case "serious":
      return "Serious injury";
    case "critical":
      return "Critical condition";
    case "exhausted":
      return "Temporary exhaustion";
    case "cold-shock":
      return "Cold-water shock";
    case "respiratory-distress":
      return "Respiratory distress";
  }
}
