import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register(new URL("./ts-resolve-hooks.mjs", import.meta.url));

const { computePlayerBodyPose } = await import("../../lib/framework/traversal/PlayerBodyRig.ts");

test("body pose uses feet origin and eye anchor", () => {
  const pose = computePlayerBodyPose({
    worldId: "case-04",
    epoch: 1,
    pose: { x: 1, y: 2, z: 3 },
    velocity: { x: 0, y: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    grounded: true,
    crouched: false,
    bodyProfile: "standing",
    state: "idle",
    support: "ground",
    water: { phase: "dry", depth: 0, surfaceY: 0, submerged: false },
    frames: 1,
    staleFrameRejections: 0,
    teleports: 0,
    worldEntries: 1,
    sectionTransitions: { opened: 0, closed: 0, inFlight: [] },
    resetsDuringTransition: 0,
    stateTransitions: 0,
    illegalStateTransitions: 0,
    stateHistory: [],
  });
  assert.equal(pose.feet.y, 2);
  assert.ok(pose.head.y > pose.chest.y);
  assert.ok(pose.chest.y > pose.pelvis.y);
  assert.ok(pose.pelvis.y > pose.feet.y);
});

test("crouched pose lowers anchors", () => {
  const base = {
    worldId: "case-04", epoch: 1, pose: { x: 0, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: 0 },
    yaw: 0, pitch: 0, grounded: true, crouched: false, bodyProfile: "standing", state: "idle", support: "ground",
    water: { phase: "dry", depth: 0, surfaceY: 0, submerged: false }, frames: 1, staleFrameRejections: 0,
    teleports: 0, worldEntries: 1, sectionTransitions: { opened: 0, closed: 0, inFlight: [] },
    resetsDuringTransition: 0, stateTransitions: 0, illegalStateTransitions: 0, stateHistory: [],
  };
  const stand = computePlayerBodyPose(base);
  const crouch = computePlayerBodyPose({ ...base, crouched: true, bodyProfile: "crouched", state: "crouch" });
  assert.ok(crouch.head.y < stand.head.y);
  assert.ok(crouch.pelvis.y < stand.pelvis.y);
});
