export const DROWNING_DURATION = 8.5;

const smooth = (a: number, b: number, value: number) => {
  const t = Math.max(0, Math.min(1, (value - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const releasePulse = (time: number, start: number) => Math.exp(-Math.pow((time - start) / 0.18, 2));

/** One timeline for controls, camera, sound and presentation; no independent timers. */
export function drowningPresentation(oxygen: number, submerged: boolean, elapsed: number) {
  const settings = getExpeditionSettings();
  const distress = submerged ? 1 - smooth(0, settings.breathHoldSeconds * 0.45, oxygen) : 0;
  const active = submerged && oxygen <= 0;
  const grace = Math.max(0.1, settings.criticalSubmersionSeconds - settings.breathHoldSeconds);
  const t = active ? Math.max(0, elapsed) * DROWNING_DURATION / grace : 0;
  const struggleEnvelope = active ? smooth(0, 0.3, t) * (1 - smooth(2.7, 4.0, t)) : 0;
  const struggle = (Math.sin(t * 8.2) + 0.35 * Math.sin(t * 13.7)) * struggleEnvelope;
  return {
    distress,
    control: active ? 1 - smooth(0.25, 2.4, t) : 1,
    sink: active ? smooth(1.2, 4.5, t) * 0.48 - struggle * 0.18 : 0,
    roll: active ? smooth(1.8, 5.5, t) * 0.28 + struggle * 0.075 : 0,
    pitch: active ? smooth(2.5, 5.8, t) * 0.30 + struggle * 0.10 : 0,
    yaw: struggle * 0.055,
    heave: struggle * 0.055,
    airRelease: active ? Math.max(releasePulse(t,0.2),releasePulse(t,0.95),releasePulse(t,1.9),releasePulse(t,2.9)) : 0,
    tunnel: distress * 0.40 + (active ? smooth(0, 3.5, t) * 0.60 : 0),
    blackout: active ? smooth(3.8, 6.3, t) : 0,
    heartbeat: distress * (active ? 1 - smooth(3.5, 6.5, t) : 1),
    complete: active && t >= DROWNING_DURATION,
  };
}
import { getExpeditionSettings } from "../../lib/expedition/settings";

