"use client";
import { useEffect, useMemo, useRef } from "react";
import {
  TerrainLocomotion,
  type TerrainWalkerHandle,
} from "../shared/TerrainLocomotion";
import { getTraversalManager } from "@/lib/framework/TraversalManager";
import { CASE07_EVIDENCE_PLACEMENTS } from "@/data/case07Evidence";
import { useGameStore } from "@/stores/gameStore";
import { GEDI_TRAVERSAL, GEDI_WALKER } from "./GediTraversalAdapter";
import { gediFeaturesWithinReach } from "./gediTabletData";
import {
  COLLIDERS,
  COLLIDERS_WELL_OPEN,
  LANDMARKS,
  LONG_CONDUIT_CLIMB,
} from "./gediLayout";
import { LONG_CONDUIT_WELL } from "./gediP5AWellDiscovery";
import { WELL_OPEN_REF_ID } from "./GediWellCoverAndSubterranean";

export default function GediCamera({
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
  const revealedRef = useRef(new Set<string>());
  const wellOpen = useGameStore((s) =>
    s.archiveRefsRevealed.includes(WELL_OPEN_REF_ID),
  );
  const walkerConfig = useMemo(
    () => ({
      ...GEDI_WALKER,
      colliders: wellOpen ? COLLIDERS_WELL_OPEN : COLLIDERS,
      climb: wellOpen ? LONG_CONDUIT_CLIMB : undefined,
    }),
    [wellOpen],
  );

  // Declare this case's traversal descriptor once (case-04 pattern).
  useEffect(() => {
    const traversal = getTraversalManager();
    traversal.registerEnvironment(GEDI_TRAVERSAL);
    traversal.publishDiagnostics();
    return () => {
      traversal.unregisterEnvironment(GEDI_TRAVERSAL.caseId);
    };
  }, []);

  return (
    <TerrainLocomotion
      config={walkerConfig}
      blocked={blocked}
      diagnosticRef={diagnosticRef}
      onUse={() => {
        if (target.current && target.current !== "gedi-well-shaft-climb") {
          onInteract(target.current);
        }
      }}
      onPose={(x, z, yaw) => {
        let nearest: string | null = null,
          dist = 4;
        if (
          wellOpen &&
          Math.hypot(x - LONG_CONDUIT_WELL.x, z - LONG_CONDUIT_WELL.z) < 1.9
        ) {
          nearest = "gedi-well-shaft-climb";
        } else {
          const candidates = [
            ...LANDMARKS.filter(
              (l) => !(wellOpen && l.id === "gedi-mlc-well-cover"),
            ).map((l) => ({ id: l.id, position: l.position })),
            ...CASE07_EVIDENCE_PLACEMENTS.map((e) => ({
              id: e.id,
              position: e.position,
            })),
          ];
          for (const l of candidates) {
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
        }
        const nearbyIds = gediFeaturesWithinReach(x, z).filter(
          (id) => !revealedRef.current.has(id),
        );
        if (nearbyIds.length > 0) {
          for (const id of nearbyIds) revealedRef.current.add(id);
          useGameStore.getState().revealArchiveSurveyZones(nearbyIds);
        }
        if (nearest !== target.current) {
          target.current = nearest;
          onTarget(nearest);
        }
      }}
    />
  );
}
