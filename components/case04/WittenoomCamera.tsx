"use client";
import { useEffect, useRef } from "react";
import {
  TerrainLocomotion,
  type TerrainWalkerHandle,
} from "../shared/TerrainLocomotion";
import { getTraversalManager } from "@/lib/framework/TraversalManager";
import { WITTENOOM_TRAVERSAL, WITTENOOM_WALKER } from "./WittenoomTraversalAdapter";
import {
  LANDMARKS,
} from "./wittenoomLayout";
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

  // Declare this case's traversal descriptor once. TerrainLocomotion feeds the
  // shared player record; the descriptor lets diagnostics and the verification
  // suite read the same ground, obstruction and bounds the controller uses.
  useEffect(() => {
    const traversal = getTraversalManager();
    traversal.registerEnvironment(WITTENOOM_TRAVERSAL);
    // Publish the live diagnostics view even when Wittenoom boots first, so
    // `window.__vpTraversal` is not only created by Borovsko's camera.
    traversal.publishDiagnostics();
    // Drop this case's descriptor when the camera unmounts so a world switch
    // cannot leave a stale adapter behind. The player record is untouched.
    return () => {
      traversal.unregisterEnvironment(WITTENOOM_TRAVERSAL.caseId);
    };
  }, []);

  return (
    <>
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
      {/* Phase 8: first-person only. No visible character, arms or
          third-person rig is mounted; physical presence comes from the
          shared first-person camera model inside TerrainLocomotion.
          PlayerCharacterBody/MaleCharacter and PlayerBodyRenderer stay
          in the tree as reusable assets, unmounted. */}
    </>
  );
}
