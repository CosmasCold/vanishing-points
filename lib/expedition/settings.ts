import type { ExpeditionSettings } from "./types";

const STORAGE_KEY = "vp.expedition.settings.v1";

export const EXPEDITION_PRESETS: Record<
  ExpeditionSettings["preset"],
  Omit<ExpeditionSettings, "preset" | "showConditionIndicator" | "injuryCameraEffects" | "distressAudioIntensity">
> = {
  exploration: {
    injuryDurationScale: 0.6,
    breathHoldSeconds: 45,
    criticalSubmersionSeconds: 60,
    balanceForgiveness: 1.35,
  },
  standard: {
    injuryDurationScale: 1,
    breathHoldSeconds: 30,
    criticalSubmersionSeconds: 42,
    balanceForgiveness: 1,
  },
  immersive: {
    injuryDurationScale: 1.45,
    breathHoldSeconds: 22,
    criticalSubmersionSeconds: 32,
    balanceForgiveness: 0.85,
  },
};

export const DEFAULT_EXPEDITION_SETTINGS: ExpeditionSettings = {
  preset: "standard",
  ...EXPEDITION_PRESETS.standard,
  showConditionIndicator: false,
  injuryCameraEffects: true,
  distressAudioIntensity: 1,
};

let current: ExpeditionSettings = { ...DEFAULT_EXPEDITION_SETTINGS };
let loaded = false;
const listeners = new Set<(settings: ExpeditionSettings) => void>();

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

function normalize(settings: ExpeditionSettings): ExpeditionSettings {
  const finite = (value: number, fallback: number, min: number, max: number) =>
    Number.isFinite(value) ? clamp(value, min, max) : fallback;
  const breath = finite(settings.breathHoldSeconds, 30, 8, 120);
  return {
    ...settings,
    injuryDurationScale: finite(settings.injuryDurationScale, 1, 0.25, 3),
    breathHoldSeconds: breath,
    criticalSubmersionSeconds: Math.max(breath + 2, finite(settings.criticalSubmersionSeconds, 42, 10, 240)),
    balanceForgiveness: finite(settings.balanceForgiveness, 1, 0.5, 3),
    distressAudioIntensity: finite(settings.distressAudioIntensity, 1, 0, 1),
  };
}

export function loadExpeditionSettings(): ExpeditionSettings {
  if (loaded || typeof window === "undefined") return current;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return current;
    const parsed = JSON.parse(raw) as Partial<ExpeditionSettings>;
    const preset =
      parsed.preset === "exploration" || parsed.preset === "immersive" ? parsed.preset : "standard";
    const base = EXPEDITION_PRESETS[preset];
    current = {
      preset,
      injuryDurationScale:
        typeof parsed.injuryDurationScale === "number"
          ? clamp(parsed.injuryDurationScale, 0.25, 3)
          : base.injuryDurationScale,
      breathHoldSeconds:
        typeof parsed.breathHoldSeconds === "number"
          ? clamp(parsed.breathHoldSeconds, 8, 120)
          : base.breathHoldSeconds,
      criticalSubmersionSeconds:
        typeof parsed.criticalSubmersionSeconds === "number"
          ? clamp(parsed.criticalSubmersionSeconds, 10, 240)
          : base.criticalSubmersionSeconds,
      balanceForgiveness:
        typeof parsed.balanceForgiveness === "number"
          ? clamp(parsed.balanceForgiveness, 0.5, 3)
          : base.balanceForgiveness,
      showConditionIndicator: parsed.showConditionIndicator === true,
      injuryCameraEffects: parsed.injuryCameraEffects !== false,
      distressAudioIntensity:
        typeof parsed.distressAudioIntensity === "number"
          ? clamp(parsed.distressAudioIntensity, 0, 1)
          : 1,
    };
  } catch {
    // Corrupt or unavailable storage must never block a session.
  }
  current = normalize(current);
  return current;
}

export function getExpeditionSettings(): ExpeditionSettings {
  return loadExpeditionSettings();
}

export function subscribeExpeditionSettings(listener: (settings: ExpeditionSettings) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function saveExpeditionSettings(patch: Partial<ExpeditionSettings>) {
  let next = { ...getExpeditionSettings(), ...patch };
  if (patch.preset && patch.preset in EXPEDITION_PRESETS) {
    Object.assign(next, EXPEDITION_PRESETS[patch.preset]);
  }
  next = normalize(next);
  current = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage may be full or blocked; settings still apply for this session.
    }
  }
  listeners.forEach((listener) => listener(next));
}
