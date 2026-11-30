"use client";
import { useRef } from "react";
import {
  TerrainLocomotion,
  type TerrainWalkerHandle,
} from "../shared/TerrainLocomotion";
import {
  groundHeight,
  COLLIDERS,
  SPAWN,
  WALK_BOUNDS,
  LANDMARKS,
} from "./wittenoomLayout";
export const WITTENOOM_WALKER = {
  caseId: "case-04",
  height: groundHeight,
  colliders: COLLIDERS,
  spawn: SPAWN,
  bounds: WALK_BOUNDS,
};
export default function WittenoomCamera({
  blocked,
  onTarget,
  onInteract,
  diagnosticRef,
}: {
  blocked: boolean;
  onTarget: (id: string | null) => void;
  onInteract: (id: string) => void;
  diagnosticRef: React.RefObject<TerrainWalkerHandle | null>;
}) {
  const target = useRef<string | null>(null);
  return (
    <TerrainLocomotion
      config={WITTENOOM_WALKER}
      blocked={blocked}
      diagnosticRef={diagnosticRef}
      onUse={() => {
        if (target.current) onInteract(target.current);
      }}
      onPose={(x, z, yaw) => {
        let nearest: string | null = null,
          dist = 4;
        for (const l of LANDMARKS) {
          const dx = l.position[0] - x,
            dz = l.position[1] - z,
            d = Math.hypot(dx, dz);
          if (
            d < dist &&
            (d < 1.5 || (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / d > 0.25)
          ) {
            dist = d;
            nearest = l.id;
          }
        }
        if (nearest !== target.current) {
          target.current = nearest;
          onTarget(nearest);
        }
      }}
    />
  );
}
