import * as THREE from "three";
import { AdvancedLocomotionController, type LocomotionProbe } from "./AdvancedLocomotion";
import { emitLocomotionEvent } from "./LocomotionEvents";
import { emitLocomotionScrape, locomotionState, type BiomechanicalOffsets, type ResolvedLocomotionTarget } from "./UnifiedLocomotion";
import { recordTravel, updateCondition } from "@/lib/expedition/manager";
import { sampleTraversalSurface, type SurfaceSample } from "@/lib/physics/surfaceClassification";

/** Default classification: authored regions, else the neutral dry surface. */
const regionSurface = (x: number, z: number, feetY: number): SurfaceSample =>
  sampleTraversalSurface(x, z, feetY);

/** Adapts legacy case collision/floor samplers to the same physical controller. */
export class PhysicalTraversal {
  private controller = new AdvancedLocomotionController();
  private previous: { x: number; y: number; z: number } | null = null;
  private elapsed = 0;
  private distance = 0;
  private offsets = { y: 0, lateral: 0, pitch: 0, roll: 0, yaw: 0 };
  private speedLimit = Infinity;
  private airborne = false;
  prepareTarget(target: ResolvedLocomotionTarget, velocity: THREE.Vector2) {
    if (this.airborne) target.targetVelocity.copy(velocity);
    else target.targetVelocity.clampLength(0, this.speedLimit);
  }
  reset() { this.previous = null; this.speedLimit = Infinity; this.airborne = false; }

  present(out: BiomechanicalOffsets, yaw: number) {
    out.worldOffsetY += this.offsets.y;
    out.worldOffsetX += Math.cos(yaw) * this.offsets.lateral;
    out.worldOffsetZ -= Math.sin(yaw) * this.offsets.lateral;
    out.swayPitch += this.offsets.pitch;
    out.swayRoll += this.offsets.roll;
    out.swayYaw += this.offsets.yaw;
  }

  update(input: {
    caseId: string; dt: number; x: number; z: number; feetY: number; yaw: number;
    velocity: THREE.Vector2; target: ResolvedLocomotionTarget;
    probe: LocomotionProbe; traversalRequested: boolean; sidleRequested: boolean;
    /** Low-clearance crawl request (toggle); resolved against headroom by the shared controller. */
    crawling?: boolean;
    tick?: boolean; surface?: "ground" | "water"; waterDepth?: number;
    /** Physical surface classification; defaults to the authored-region lookup. */
    surfacePhysics?: (x: number, z: number, feetY: number) => SurfaceSample;
    /** 0..1 environmental wetness (rain, spray, groundwater). */
    wetness?: number;
    /** Feet elevation below which the fall is abandoned to recovery. */
    escapeFloor?: number;
  }) {
    const { x, z, feetY, yaw, dt, target, velocity } = input;
    const previous = this.previous;
    const displacement = previous ? Math.hypot(x - previous.x, z - previous.z) : 0;
    if (!previous || displacement > 1 || Math.abs(feetY - previous.y) > 1) {
      this.controller.reset(x, z, feetY, yaw);
      this.distance = 0;
    }
    const result = this.controller.update({
      dt, x, z, feetY, yaw, velocity, desiredVelocity: target.targetVelocity,
      localForward: target.localForward, localStrafe: target.localStrafe,
      crouched: target.mode === "crouch", crawling: input.crawling ?? target.mode === "crawl", sprinting: target.mode === "run",
      sidleRequested: input.sidleRequested, traversalRequested: input.traversalRequested,
      probe: input.probe, motionStrength: locomotionState.cameraMotionStrength,
      surface: input.surfacePhysics ?? regionSurface, wetness: input.wetness,
      escapeFloor: input.escapeFloor,
    });
    const safe = result.recovery;
    if (safe || result.events.fallStarted || result.events.impactSpeed > 0) {
      emitLocomotionEvent({
        kind: safe ? "world-boundary" : result.events.fallStarted ? "fall-start" :
          result.events.landing === "severe" ? "severe-impact" :
          result.events.landing === "heavy" ? "heavy-impact" : "landing",
        caseId: input.caseId, x, y: result.feetY, z,
        fallStartY: result.fallStartY,
        fallDistance: Math.max(0, result.fallStartY - result.feetY),
        fallDuration: result.fallDuration, impactSpeed: result.events.impactSpeed,
        surface: input.surface ?? "ground", surfaceSoftness: result.events.softness,
        safeX: safe?.x ?? x, safeY: safe?.feetY ?? result.feetY,
        waterDepth: input.surface === "water" && Number.isFinite(input.waterDepth)
          ? Math.max(0, input.waterDepth!) : undefined,
        safeZ: safe?.z ?? z,
      });
    }
    if (result.events.stumble) emitLocomotionScrape(velocity.length(), target.mode === "crouch" || target.mode === "crawl");
    locomotionState.state = result.state;
    locomotionState.grounded = result.grounded;
    locomotionState.verticalSpeed = result.verticalVelocity;
    locomotionState.stability = result.stability;
    if (input.tick !== false) updateCondition(dt, { speed: displacement / Math.max(dt, 0.001) });
    this.elapsed += dt;
    if (displacement < 1 && result.grounded) this.distance += displacement;
    if (this.elapsed >= 0.4) {
      const floor = input.probe.sample(x, z).height;
      recordTravel(this.distance, { x, y: floor, z, floor });
      this.elapsed = 0; this.distance = 0;
    }
    const grab = result.grab;
    const pose = safe ? { x: safe.x, y: safe.feetY, z: safe.z } :
      grab ?? { x: x + result.correction.x, y: result.feetY, z: z + result.correction.y };
    if (result.grounded && velocity.length() > result.targetVelocity.length()) {
      velocity.clampLength(0, result.targetVelocity.length());
    }
    if (safe || grab) velocity.set(0, 0);
    this.previous = pose;
    this.offsets = result.offsets;
    this.airborne = !result.grounded && result.state !== "ledge_hang";
    this.speedLimit = ["walk", "run", "crouch", "crawl", "squeeze", "idle"].includes(result.state)
      ? Infinity : result.targetVelocity.length();
    return { ...result, pose, previousFeetY: feetY };
  }
}
