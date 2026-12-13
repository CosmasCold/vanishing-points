"use client";

/**
 * WorldStreamingDriver — the per-frame bridge between R3F and the framework.
 *
 * Lives inside the Canvas of a streamed environment. Reads the camera pose
 * every frame (cheap: one position read, one manager update) and feeds it to
 * the WorldManager, so section load/unload decisions follow the player.
 *
 * Velocity look-ahead is estimated from successive camera positions, heavily
 * smoothed, and used only for load priority — never for gameplay.
 */

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import type { WorldManager } from "@/lib/framework/WorldManager";
import type {
  StreamingEvent,
  StreamingSnapshot,
} from "@/lib/framework/WorldStreamingManager";
import {
  getTraversalManager,
  type TraversalManager,
} from "@/lib/framework/TraversalManager";

export function usePlayerPose(): {
  positionRef: React.MutableRefObject<{ x: number; y: number; z: number }>;
  velocityRef: React.MutableRefObject<{ x: number; z: number }>;
} {
  const { camera } = useThree();
  const positionRef = useRef({ x: camera.position.x, y: camera.position.y, z: camera.position.z });
  const velocityRef = useRef({ x: 0, z: 0 });
  const previousRef = useRef<{ x: number; z: number; t: number } | null>(null);

  useFrame(({ camera: frameCamera }, delta) => {
    const p = frameCamera.position;
    positionRef.current.x = p.x;
    positionRef.current.y = p.y;
    positionRef.current.z = p.z;
    const now = performance.now();
    const prev = previousRef.current;
    if (prev && delta > 0) {
      const elapsed = Math.max(0.001, (now - prev.t) / 1000);
      const vx = (p.x - prev.x) / elapsed;
      const vz = (p.z - prev.z) / elapsed;
      // Smooth aggressively: priority hints must never jitter.
      velocityRef.current.x += (vx - velocityRef.current.x) * 0.08;
      velocityRef.current.z += (vz - velocityRef.current.z) * 0.08;
    }
    previousRef.current = { x: p.x, z: p.z, t: now };
  });
  return { positionRef, velocityRef };
}

export default function WorldStreamingDriver({
  world,
  traversal,
  onSnapshot,
  snapshotIntervalMs = 250,
}: {
  world: WorldManager;
  /**
   * Traversal manager that receives section lifecycle observations. The shell
   * passes its own instance so the same player record the case camera writes
   * is the one that counts transitions (avoids a second module instance).
   */
  traversal?: TraversalManager;
  /** Optional diagnostics sink; called at most every `snapshotIntervalMs`. */
  onSnapshot?: (snapshot: StreamingSnapshot) => void;
  snapshotIntervalMs?: number;
}) {
  const { positionRef, velocityRef } = usePlayerPose();
  const lastSnapshotRef = useRef(0);
  const onSnapshotRef = useRef(onSnapshot);
  onSnapshotRef.current = onSnapshot;

  useEffect(() => {
    const win = window as unknown as { __worldStreaming?: unknown };
    const snapshot = () => world.getSnapshot();
    win.__worldStreaming = {
      world,
      snapshot,
      getActiveWorldId: () => world.getActiveWorldId(),
      getSnapshot: snapshot,
      subscribe: (listener: (event: import("@/lib/framework/WorldStreamingManager").StreamingEvent) => void) =>
        world.subscribe(listener),
    };
    // Section lifecycle is forwarded to the authoritative player record as an
    // observation: a load/unload must never reset pose, velocity, grounded
    // state or traversal state. The traversal manager only counts it.
    const binding = traversal ?? getTraversalManager();
    const unsubscribe = world.subscribe((event: StreamingEvent) => {
      const sectionId = (event as { sectionId?: string }).sectionId;
      const type = (event as { type?: string }).type;
      if (!sectionId || !type) return;
      binding.noteStreamingEvent(type, sectionId);
    });
    return () => {
      unsubscribe();
      if (win.__worldStreaming && (win.__worldStreaming as { world?: unknown }).world === world) {
        delete win.__worldStreaming;
      }
    };
  }, [world, traversal]);

  useFrame(() => {
    const pose = positionRef.current;
    world.update({ x: pose.x, z: pose.z }, velocityRef.current);
    if (onSnapshotRef.current) {
      const now = performance.now();
      if (now - lastSnapshotRef.current >= snapshotIntervalMs) {
        lastSnapshotRef.current = now;
        onSnapshotRef.current(world.getSnapshot());
      }
    }
  });
  return null;
}
