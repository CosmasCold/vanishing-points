/** A bounded transient change in bokeh only; never modifies camera projection. */
export interface FocusBreathingState { previousDistance: number; response: number; }
export function stepFocusBreathing(state: FocusBreathingState, distance: number, delta: number, intensity: number, response: number, intentional: boolean) {
  const dt = Math.min(Math.max(Number.isFinite(delta) ? delta : 0, 0), 0.05);
  const valid = Number.isFinite(distance) && distance > 0;
  const change = valid && state.previousDistance > 0 ? Math.log(distance / state.previousDistance) : 0;
  if (valid) state.previousDistance = distance;
  const target = intentional && Math.abs(change) > 0.002 ? Math.max(-1, Math.min(1, change * 4)) : 0;
  state.response += (target - state.response) * (1 - Math.exp(-Math.max(response, 0) * dt));
  return 1 + Math.max(0, Math.min(intensity, 0.02)) * state.response;
}
