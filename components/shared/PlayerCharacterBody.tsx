"use client";

import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  MaleCharacter,
  MALE_CHARACTER_CLIPS,
  type MaleCharacterHandle,
} from "@/components/MaleCharacter";
import { getPlayerSimulation } from "@/lib/framework/traversal/PlayerSimulation";
import { computePlayerBodyPose } from "@/lib/framework/traversal/PlayerBodyRig";
import type { PlayerSimulationSnapshot } from "@/lib/framework/traversal/PlayerSimulation";

/**
 * Full-body player character bound to the authoritative player simulation.
 *
 * This is the shared runtime mount for `MaleCharacter`: it reads the
 * `PlayerSimulation` record every frame (feet position, yaw, velocity,
 * grounded/crouched, traversal state), places the character's feet exactly
 * on the simulated ground point, yaws it with the simulated heading, and
 * selects animation clips from the traversal state + speed. It owns no
 * physics, no camera behaviour and no locomotion: `TerrainLocomotion` (or
 * the case controller) remains the only mover, and the camera remains the
 * authoritative viewpoint.
 *
 * First person: the head assembly is hidden via MaleCharacter's `hideHead`
 * facility so the skull can never intersect the near plane or block the
 * view when looking down. The body itself is never scaled or reshaped.
 *
 * At steep look-down pitch the eye point, which sits on the body's own
 * axis, enters the open neck cylinder of the headless torso (earlier
 * still when crouched, where the eye sits barely above the shoulders;
 * the camera-mounted flashlight also blows out any surface centimetres
 * from it). Partial-material fades were tried first and rejected by
 * capture evidence: fading only the torso/arm materials left the hollow
 * thigh tubes and floating fingernails visible, and fading only the
 * upper body still left crouched thigh/shorts interiors blown out.
 * The shipped solution fades the WHOLE character across a
 * pose-dependent pitch band (standing ≈ -52°..-66°, crouched
 * ≈ -29°..-46°, squared falloff) and back in when the view rises — the
 * standard first-person-body behaviour. The body also does not CAST
 * shadows (`castShadow={false}`, matching the previous arms renderer):
 * from the camera-mounted flashlight the body's own shadow is a large
 * black blob on the ground in steep look-down, which capture-verified
 * as an artifact even with the body fully faded. Receiving shadows is
 * kept, and no other light's shadow of the player is visible enough in
 * first person for this to register. At normal view angles
 * (including glancing down at ≤ ~50° standing) the body is fully
 * opaque. Tradeoff, deliberate: looking down steeply (e.g. crouch-
 * walking at -45°) shows the ground instead of the legs rather than a
 * clipped interior. Verified by capture at idle/walk/run/crouch/
 * crouch-walk/jump/max-look-down/forward.
 *
 * Animation mapping (clip names are the retargeted Mixamo clips baked into
 * the GLB; see artifacts/reports/retarget_report.json):
 *
 *   idle / interact        → Idle            (CrouchingIdle when crouched)
 *   crouch                 → CrouchingIdle, or CrouchedWalking when moving
 *   walk                   → Walking, Jogging above 2.2 m/s
 *   run                    → Jogging below 2.9 m/s, Running above
 *   jump                   → Jump (one-shot)
 *   fall                   → Falling (looped while airborne)
 *   land                   → FallingToLanding (one-shot)
 *   climb                  → Climbing (looped)
 *   ladder                 → ClimbingLadder (looped)
 *   ledge-hang             → BracedHangShimmy (looped; no static-hang clip)
 *   sidle / squeeze / wade → locomotion clips as speed fallback (no
 *                            dedicated sidle/squeeze/wade clips exist)
 *   stumble                → keeps the current clip (no stumble clip;
 *                            switching would pop worse than holding)
 *   swim-surface/dive      → Idle fallback (no swim clips were retargeted)
 *
 * Third person (Phase 7.13): with `thirdPerson` set, the head is shown,
 * the look-down fade is disabled (materials restored to authored state),
 * the body casts/receives shadows, and — while moving in walk/run/
 * crouch/wade states — the body turns to face its velocity direction
 * (damped shortest arc) instead of the camera yaw, settling back to the
 * sim yaw when stationary. Sidle/climb/ladder/ledge/swim keep the sim
 * yaw. First-person behaviour is byte-identical when the prop is unset.
 *
 * Walk/run/crouch speeds are the shared locomotion constants
 * (UNIFIED_LOCOMOTION: walk 1.65, run 3.6, crouch 0.85 m/s); clip timeScale
 * follows actual simulation speed so cadence tracks velocity. The clips are
 * in-place: the body root translates with the simulation, so residual foot
 * skating versus the authored stride is a known limitation, not hidden by
 * independent root animation.
 */

/**
 * Yaw between simulation heading and the GLB model's forward axis.
 * Simulation forward at yaw 0 is -Z (three.js camera convention, see
 * computePlayerBodyPose); the scanned character model faces +Z, hence π.
 * Verified against in-game captures (Wittenoom spawn, walking forward).
 */
const MODEL_YAW_OFFSET = Math.PI;

const FADE_SECONDS = 0.25;

interface DesiredAnimation {
  clip: string;
  timeScale: number;
  loop: boolean;
}

const WALK_NOMINAL_SPEED = 1.65;
const JOG_NOMINAL_SPEED = 2.4;
const RUN_NOMINAL_SPEED = 3.6;
const CROUCH_NOMINAL_SPEED = 0.85;

function clampTimeScale(value: number): number {
  return THREE.MathUtils.clamp(value, 0.55, 1.6);
}

function selectAnimation(
  snapshot: PlayerSimulationSnapshot,
  horizontalSpeed: number,
): DesiredAnimation | null {
  const C = MALE_CHARACTER_CLIPS;
  switch (snapshot.state) {
    case "idle":
    case "interact":
      return snapshot.crouched
        ? { clip: C.CrouchingIdle, timeScale: 1, loop: true }
        : { clip: C.Idle, timeScale: 1, loop: true };
    case "crouch":
      return horizontalSpeed > 0.1
        ? {
            clip: C.CrouchedWalking,
            timeScale: clampTimeScale(horizontalSpeed / CROUCH_NOMINAL_SPEED),
            loop: true,
          }
        : { clip: C.CrouchingIdle, timeScale: 1, loop: true };
    case "walk":
      return horizontalSpeed >= 2.2
        ? {
            clip: C.Jogging,
            timeScale: clampTimeScale(horizontalSpeed / JOG_NOMINAL_SPEED),
            loop: true,
          }
        : {
            clip: C.Walking,
            timeScale: clampTimeScale(horizontalSpeed / WALK_NOMINAL_SPEED),
            loop: true,
          };
    case "run":
      return horizontalSpeed >= 2.9
        ? {
            clip: C.Running,
            timeScale: clampTimeScale(horizontalSpeed / RUN_NOMINAL_SPEED),
            loop: true,
          }
        : {
            clip: C.Jogging,
            timeScale: clampTimeScale(horizontalSpeed / JOG_NOMINAL_SPEED),
            loop: true,
          };
    case "sidle":
    case "squeeze":
    case "wade":
      // No dedicated clips exist; fall back to the speed-appropriate
      // locomotion clip rather than freezing mid-move.
      if (snapshot.crouched) {
        return {
          clip: C.CrouchedWalking,
          timeScale: clampTimeScale(horizontalSpeed / CROUCH_NOMINAL_SPEED),
          loop: true,
        };
      }
      return horizontalSpeed >= 2.2
        ? {
            clip: C.Jogging,
            timeScale: clampTimeScale(horizontalSpeed / JOG_NOMINAL_SPEED),
            loop: true,
          }
        : {
            clip: C.Walking,
            timeScale: clampTimeScale(horizontalSpeed / WALK_NOMINAL_SPEED),
            loop: true,
          };
    case "jump":
      return { clip: C.Jump, timeScale: 1, loop: false };
    case "fall":
      return { clip: C.Falling, timeScale: 1, loop: true };
    case "land":
      return { clip: C.FallingToLanding, timeScale: 1, loop: false };
    case "climb":
      return { clip: C.Climbing, timeScale: 1, loop: true };
    case "ladder":
      return { clip: C.ClimbingLadder, timeScale: 1, loop: true };
    case "ledge-hang":
      return { clip: C.BracedHangShimmy, timeScale: 1, loop: true };
    case "stumble":
      // No stumble clip was retargeted; holding the current clip avoids a
      // visible pop. The traversal state still owns the physics reaction.
      return null;
    case "swim-surface":
    case "swim-dive":
      // No swim clips exist in the retargeted set; idle is the least-wrong
      // fallback until swim retargeting is authored.
      return { clip: C.Idle, timeScale: 1, loop: true };
    default:
      return { clip: C.Idle, timeScale: 1, loop: true };
  }
}

/** Pitch (radians, negative = looking down) where the body starts to fade. */
const FADE_START_PITCH_STANDING = -0.9;
const FADE_END_PITCH_STANDING = -1.15;
const FADE_START_PITCH_CROUCHED = -0.5;
const FADE_END_PITCH_CROUCHED = -0.8;

export function PlayerCharacterBody({
  thirdPerson = false,
}: {
  /** Over-the-shoulder mode: show head, no look-down fade, cast shadows,
   *  face velocity while moving. Default false = first person. */
  thirdPerson?: boolean;
} = {}) {
  const groupRef = useRef<THREE.Group>(null);
  const handleRef = useRef<MaleCharacterHandle | null>(null);
  const currentClipRef = useRef<string | null>(null);
  const timeScaleRef = useRef(1);
  const castAppliedRef = useRef<boolean | null>(null);
  const facingYawRef = useRef<number | null>(null);
  const fadeMaterialsRef = useRef<
    Array<{
      material: THREE.Material;
      authoredTransparent: boolean;
      authoredDepthWrite: boolean;
    }> | null
  >(null);
  const fadeAppliedRef = useRef(1);

  // Collect every rig material for the whole-body look-down fade (see
  // header for why partial fades were rejected). Collection is lazy
  // (first useFrame that finds meshes) because MaleCharacter suspends on
  // the GLB: an effect that ran under the Suspense fallback would traverse
  // an empty group and cache an empty list forever.
  const collectFadeMaterials = () => {
    const group = groupRef.current;
    if (!group) return;
    const seen = new Map<
      THREE.Material,
      { authoredTransparent: boolean; authoredDepthWrite: boolean }
    >();
    group.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      const materials = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];
      for (const material of materials) {
        if (!seen.has(material)) {
          seen.set(material, {
            authoredTransparent: material.transparent,
            authoredDepthWrite: material.depthWrite,
          });
        }
      }
    });
    if (seen.size > 0) {
      fadeMaterialsRef.current = [...seen.entries()].map(
        ([material, authored]) => ({
          material,
          authoredTransparent: authored.authoredTransparent,
          authoredDepthWrite: authored.authoredDepthWrite,
        }),
      );
    }
  };

  useEffect(() => {
    return () => {
      // Restore authored transparency/opacity so a cached shared material
      // can never be left faded by an unmounted body.
      for (const {
        material,
        authoredTransparent,
        authoredDepthWrite,
      } of fadeMaterialsRef.current ?? []) {
        material.transparent = authoredTransparent;
        material.depthWrite = authoredDepthWrite;
        material.opacity = 1;
      }
      fadeMaterialsRef.current = null;
      fadeAppliedRef.current = 1;
    };
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") {
      const win = window as unknown as {
        __vpPlayerBody?: unknown;
      };
      win.__vpPlayerBody = {
        group: groupRef.current,
        handle: () => handleRef.current,
        snapshot: () => getPlayerSimulation().snapshot(),
        fade: () => ({
          materials: fadeMaterialsRef.current?.length ?? 0,
          applied: fadeAppliedRef.current,
        }),
      };
      return () => {
        delete win.__vpPlayerBody;
      };
    }
  }, []);

  useFrame((_, rawDelta) => {
    const group = groupRef.current;
    if (!group) return;
    const delta = Math.min(rawDelta, 0.05);
    const snapshot = getPlayerSimulation().snapshot();
    if (!snapshot.worldId) {
      // No environment has claimed the player yet; stay hidden rather than
      // standing at the origin.
      if (group.visible) group.visible = false;
      return;
    }
    if (!group.visible) group.visible = true;

    const pose = computePlayerBodyPose(snapshot);
    group.position.set(pose.feet.x, pose.feet.y, pose.feet.z);

    // Third-person shadow casting: applied by direct mesh flags (not the
    // MaleCharacter prop, whose effect would reset the mixer on toggle).
    if (castAppliedRef.current !== thirdPerson) {
      castAppliedRef.current = thirdPerson;
      group.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (mesh.isMesh) mesh.castShadow = thirdPerson;
      });
    }

    // Look-down torso fade (see header). Pitch comes from the simulation
    // record, which is the pre-sway camera pitch the body is aligned to.
    // Disabled in third person: restore authored material state once.
    if (!fadeMaterialsRef.current?.length) collectFadeMaterials();
    const materials = fadeMaterialsRef.current;
    if (thirdPerson) {
      if (materials && materials.length > 0 && fadeAppliedRef.current < 0.999) {
        fadeAppliedRef.current = 1;
        for (const { material, authoredTransparent, authoredDepthWrite } of materials) {
          material.opacity = 1;
          material.transparent = authoredTransparent;
          material.depthWrite = authoredDepthWrite;
        }
      }
    } else if (materials && materials.length > 0) {
      const fadeStart = snapshot.crouched
        ? FADE_START_PITCH_CROUCHED
        : FADE_START_PITCH_STANDING;
      const fadeEnd = snapshot.crouched
        ? FADE_END_PITCH_CROUCHED
        : FADE_END_PITCH_STANDING;
      const t = THREE.MathUtils.clamp(
        (snapshot.pitch - fadeStart) / (fadeEnd - fadeStart),
        0,
        1,
      );
      // Squared falloff: surfaces centimetres from the flashlight are
      // blown far past white, so a linear fade stays visibly blown until
      // it is nearly zero. Squaring reaches effective zero much sooner.
      // Snap the tail to exact zero: at centimetre range from the light,
      // even 0.1% opacity still blows out (capture-verified residual foot).
      const fadeRaw = (1 - t) * (1 - t);
      const fade = fadeRaw < 0.005 ? 0 : fadeRaw;
      if (
        Math.abs(fade - fadeAppliedRef.current) > 0.002 ||
        fade === 0 ||
        fade >= 0.999
      ) {
        fadeAppliedRef.current = fade;
        for (const {
          material,
          authoredTransparent,
          authoredDepthWrite,
        } of materials) {
          if (fade >= 0.999) {
            material.opacity = 1;
            material.transparent = authoredTransparent;
            material.depthWrite = authoredDepthWrite;
          } else {
            material.opacity = fade;
            material.transparent = true;
            material.depthWrite = fade > 0.6;
          }
        }
      }
    }
    // Upright always: pitch/roll belong to the camera, not the body root.
    // The pivot is the feet, so crouch/land/jump displacements come from
    // the clips themselves, never from root offsets. In third person the
    // yaw damps toward the velocity heading while moving (walk/run/
    // crouch/wade), otherwise toward the sim yaw — see header.
    const simGroupYaw = snapshot.yaw + MODEL_YAW_OFFSET;
    if (thirdPerson) {
      const hs = Math.hypot(snapshot.velocity.x, snapshot.velocity.z);
      const faceVelocity =
        hs > 0.25 &&
        (snapshot.state === "walk" ||
          snapshot.state === "run" ||
          snapshot.state === "crouch" ||
          snapshot.state === "wade");
      const targetGroupYaw = faceVelocity
        ? Math.atan2(snapshot.velocity.x, -snapshot.velocity.z) +
          MODEL_YAW_OFFSET
        : simGroupYaw;
      if (facingYawRef.current === null) facingYawRef.current = group.rotation.y;
      const arc =
        ((targetGroupYaw - facingYawRef.current + Math.PI * 3) %
          (Math.PI * 2)) -
        Math.PI;
      facingYawRef.current += arc * (1 - Math.exp(-8 * delta));
      group.rotation.set(0, facingYawRef.current, 0);
    } else {
      facingYawRef.current = null;
      group.rotation.set(0, simGroupYaw, 0);
    }

    const handle = handleRef.current;
    if (!handle) return;
    const horizontalSpeed = Math.hypot(
      snapshot.velocity.x,
      snapshot.velocity.z,
    );
    const desired = selectAnimation(snapshot, horizontalSpeed);
    if (!desired) return;
    if (desired.clip !== currentClipRef.current) {
      handle.play(desired.clip, FADE_SECONDS, { loop: desired.loop });
      currentClipRef.current = desired.clip;
      timeScaleRef.current = desired.timeScale;
      handle.setTimeScale(desired.timeScale);
    } else if (Math.abs(desired.timeScale - timeScaleRef.current) > 0.02) {
      timeScaleRef.current = desired.timeScale;
      handle.setTimeScale(desired.timeScale);
    }
  });

  return (
    <group ref={groupRef} visible={false}>
      <MaleCharacter ref={handleRef} hideHead={!thirdPerson} castShadow={false} />
    </group>
  );
}
