import { getPlayerBodyProfile, type PlayerPosture } from "@/lib/physics/playerBodyProfile";
import type { PlayerSimulationSnapshot } from "./PlayerSimulation";

export interface PlayerBodyPose {
  posture: PlayerPosture;
  feet: { x: number; y: number; z: number };
  pelvis: { x: number; y: number; z: number };
  chest: { x: number; y: number; z: number };
  head: { x: number; y: number; z: number };
  leftHand: { x: number; y: number; z: number };
  rightHand: { x: number; y: number; z: number };
  yaw: number;
  pitch: number;
}

/**
 * Compute a minimal body pose from the authoritative simulation snapshot.
 * This is a data foundation for later rendering/IK. It does not render.
 */
export function computePlayerBodyPose(snapshot: PlayerSimulationSnapshot): PlayerBodyPose {
  const profile = getPlayerBodyProfile(snapshot.bodyProfile);
  const feet = { ...snapshot.pose };
  const pelvisY = feet.y + profile.height * (profile.posture === "crouched" ? 0.45 : 0.52);
  const chestY = feet.y + profile.height * (profile.posture === "crouched" ? 0.72 : 0.75);
  const headY = feet.y + profile.eyeHeight;
  const forwardX = Math.sin(snapshot.yaw);
  const forwardZ = -Math.cos(snapshot.yaw);
  const rightX = Math.cos(snapshot.yaw);
  const rightZ = Math.sin(snapshot.yaw);
  const handForward = 0.28;
  const handSide = 0.22;
  const handY = feet.y + profile.height * (profile.posture === "crouched" ? 0.58 : 0.62);

  return {
    posture: profile.posture,
    feet,
    pelvis: { x: feet.x, y: pelvisY, z: feet.z },
    chest: { x: feet.x + forwardX * 0.04, y: chestY, z: feet.z + forwardZ * 0.04 },
    head: { x: feet.x, y: headY, z: feet.z },
    leftHand: {
      x: feet.x + forwardX * handForward - rightX * handSide,
      y: handY,
      z: feet.z + forwardZ * handForward - rightZ * handSide,
    },
    rightHand: {
      x: feet.x + forwardX * handForward + rightX * handSide,
      y: handY,
      z: feet.z + forwardZ * handForward + rightZ * handSide,
    },
    yaw: snapshot.yaw,
    pitch: snapshot.pitch,
  };
}
