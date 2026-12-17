import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register(new URL("./ts-resolve-hooks.mjs", import.meta.url));

const {
  PLAYER_BODY_PROFILE_CONTRACT,
  getPlayerBodyProfile,
  getPlayerBodyProfileForCrouch,
  isValidPlayerBodyProfile,
} = await import("../../lib/physics/playerBodyProfile.ts");
const { terrainPositionBlocked } = await import("../../components/shared/terrainCollision.ts");
const simModule = await import("../../lib/framework/traversal/PlayerSimulation.ts");

test("standing profile has expected dimensions", () => {
  const p = getPlayerBodyProfile("standing");
  assert.equal(p.height, 1.80);
  assert.equal(p.radius, 0.32);
  assert.equal(p.eyeHeight, 1.70);
  assert.equal(p.standingClearance, 1.80);
});

test("crouched profile has expected dimensions", () => {
  const p = getPlayerBodyProfile("crouched");
  assert.equal(p.height, 1.18);
  assert.equal(p.radius, 0.32);
  assert.equal(p.eyeHeight, 1.08);
  assert.equal(p.standingClearance, 1.80);
});

test("sidling profile has narrow radius and realistic eye height", () => {
  const p = getPlayerBodyProfile("sidling");
  assert.equal(p.radius, 0.26);
  assert.equal(p.eyeHeight, 1.66);
  assert.ok(p.radius < getPlayerBodyProfile("standing").radius);
});

test("profile switching does not change feet position concept", () => {
  const standing = getPlayerBodyProfile("standing");
  const crouched = getPlayerBodyProfile("crouched");
  assert.notEqual(standing.height, crouched.height);
  assert.equal(standing.radius, crouched.radius);
});

test("standing clearance rejects low ceiling", () => {
  const config = {
    bounds: { minX: -10, maxX: 10, minZ: -10, maxZ: 10 },
    colliders: [{ minX: -1, maxX: 1, minZ: -1, maxZ: 1, minY: 1.2, maxY: 1.8 }],
    canOccupy: () => true,
  };
  const standingHeight = getPlayerBodyProfile("standing").height;
  assert.equal(terrainPositionBlocked(0, 0, config, 0.32, 0, standingHeight), true);
});

test("crouched occupancy accepts the same passage", () => {
  const config = {
    bounds: { minX: -10, maxX: 10, minZ: -10, maxZ: 10 },
    colliders: [{ minX: -1, maxX: 1, minZ: -1, maxZ: 1, minY: 1.2, maxY: 1.8 }],
    canOccupy: () => true,
  };
  const crouchedHeight = getPlayerBodyProfile("crouched").height;
  assert.equal(terrainPositionBlocked(0, 0, config, 0.32, 0, crouchedHeight), false);
});

test("standing up requires standing clearance", () => {
  const profile = getPlayerBodyProfile("standing");
  assert.ok(profile.standingClearance >= profile.height);
});

test("eye anchor is within body height", () => {
  assert.ok(getPlayerBodyProfile("standing").eyeHeight <= getPlayerBodyProfile("standing").height);
  assert.ok(getPlayerBodyProfile("crouched").eyeHeight <= getPlayerBodyProfile("crouched").height);
});

test("invalid profile data is rejected", () => {
  assert.equal(isValidPlayerBodyProfile({ posture: "standing", id: "standing", height: 1.95, radius: 0.32, eyeHeight: 1.68, standingClearance: 1.95 }), true);
  assert.equal(isValidPlayerBodyProfile({ posture: "standing", id: "standing", height: 0, radius: 0.32, eyeHeight: 1.68, standingClearance: 1.95 }), false);
  assert.equal(isValidPlayerBodyProfile(null), false);
});

test("snapshot exposes body profile", () => {
  simModule.resetPlayerSimulationForTests();
  simModule.getPlayerSimulation().enterWorld("case-04", { x: 0, z: 0, y: 0, yaw: 0 });
  const frame = simModule.createPlayerFrame();
  frame.state = "crouch";
  frame.crouched = true;
  frame.bodyProfile = "crouched";
  simModule.getPlayerSimulation().applyFrame(frame);
  const snap = simModule.getPlayerSimulation().snapshot();
  assert.equal(snap.bodyProfile, "crouched");
  assert.equal(snap.crouched, true);
});

test("profile contract has feet origin", () => {
  assert.equal(PLAYER_BODY_PROFILE_CONTRACT.origin, "feet");
});
