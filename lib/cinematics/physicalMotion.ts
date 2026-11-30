import type { Object3D } from "three";

/** Exact critically damped scalar spring. Values are in the caller's units. */
export interface PhysicalMotionState { value: number; velocity: number; }
export function stepPhysicalMotion(state: PhysicalMotionState, target: number, delta: number, response = 9) {
  const dt = Math.min(Math.max(Number.isFinite(delta) ? delta : 0, 0), 0.1);
  const omega = Math.max(response, 0.01);
  const error = state.value - target;
  const impulse = state.velocity + omega * error;
  const decay = Math.exp(-omega * dt);
  state.value = target + (error + impulse * dt) * decay;
  state.velocity = (state.velocity - omega * impulse * dt) * decay;
  if (Math.abs(state.value - target) < 0.00001 && Math.abs(state.velocity) < 0.0001) {
    state.value = target; state.velocity = 0;
  }
  return state.value;
}

/** Small aperiodic output variation; average intensity remains unchanged. */
export function practicalOutput(time: number, phase: number) {
  return 1 + 0.007 * Math.sin(time * 1.31 + phase)
    + 0.004 * Math.sin(time * 2.17 + phase * 1.73)
    + 0.003 * Math.sin(time * 0.37 + phase * 0.61);
}

const objectMotion = new WeakMap<Object3D, Map<string, PhysicalMotionState>>();
export function springObjectAxis(object: Object3D, kind: "rotation" | "position", axis: "x" | "y" | "z", target: number, delta: number, response = 6) {
  let channels = objectMotion.get(object);
  if (!channels) { channels = new Map(); objectMotion.set(object, channels); }
  const key = `${kind}.${axis}`;
  let state = channels.get(key);
  if (!state || Math.abs(object[kind][axis] - state.value) > 0.0001) {
    state = { value: object[kind][axis], velocity: 0 }; channels.set(key, state);
  }
  object[kind][axis] = stepPhysicalMotion(state, target, delta, response);
}
