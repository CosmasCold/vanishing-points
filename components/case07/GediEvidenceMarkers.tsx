"use client";

/**
 * Grounded, non-colliding archaeological survey markers for Case 07 (Gedi).
 * Marks GE-01..GE-04 physical observation sites without obstructing movement.
 */

import { CASE07_EVIDENCE_PLACEMENTS } from "@/data/case07Evidence";
import { useGameStore } from "@/stores/gameStore";
import { groundHeight } from "./gediLayout";

export default function GediEvidenceMarkers() {
  const evidence = useGameStore((s) => s.evidence);

  return (
    <group name="gedi-evidence-markers">
      {CASE07_EVIDENCE_PLACEMENTS.map((p) => {
        const y = groundHeight(p.position[0], p.position[1]);
        const observed =
          evidence[p.evidenceId]?.epistemicState !== undefined &&
          evidence[p.evidenceId]?.epistemicState !== "UNKNOWN";
        return (
          <group
            key={p.id}
            name={p.id}
            position={[p.position[0], y, p.position[1]]}
          >
            {/* Low weathered coral-rag survey plinth */}
            <mesh position={[0, 0.14, 0]} receiveShadow>
              <cylinderGeometry args={[0.24, 0.28, 0.28, 8]} />
              <meshStandardMaterial color="#9c8e78" roughness={0.92} />
            </mesh>
            {/* Survey stake / pin */}
            <mesh position={[0, 0.52, 0]} castShadow>
              <cylinderGeometry args={[0.025, 0.03, 0.56, 6]} />
              <meshStandardMaterial
                color={observed ? "#6e7a64" : "#c79b54"}
                roughness={0.55}
                metalness={0.35}
              />
            </mesh>
            {/* Subtle survey cap */}
            <mesh position={[0, 0.82, 0]}>
              <octahedronGeometry args={[0.075, 0]} />
              <meshStandardMaterial
                color={observed ? "#859c7a" : "#e3ba68"}
                emissive={observed ? "#1f2e1c" : "#4a3310"}
                emissiveIntensity={observed ? 0.25 : 0.65}
                roughness={0.45}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
