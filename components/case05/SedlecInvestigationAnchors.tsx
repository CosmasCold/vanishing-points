import React from "react";
import { CREST, PYRAMIDS, RETURN_LAMP } from './sedlecLayout';

/**
 * Stable Investigation Anchors for Case 05: Sedlec Ossuary
 * Complies with narrative canon (OBSERVE -> MEASURE -> REPEAT -> RECORD)
 * Pre-defines world transforms for:
 * - Chandelier Inspection & Log Verification
 * - Geophone 110 Hz Acoustic Transducer Deployments
 * - UV Examination Targets (Chandelier calcite residue, Schwarzenberg crest)
 * - Travel Return Portal
 */

export interface SedlecAnchor {
  id: string;
  label: string;
  position: [number, number, number];
  type: "document" | "geophone" | "uv" | "inspect" | "portal";
  description: string;
}

export const SEDLEC_INVESTIGATION_ANCHORS: SedlecAnchor[] = [
  {
    id: "anchor-chandelier-inspect",
    label: "Central Chandelier Assembly",
    position: [0.0, 1.3, 1.9],
    type: "inspect",
    description: "Inspect the spindle, four structural tiers, radial supports and skeletal pendants. Stable component positions support later comparison and measurement.",
  },
  {
    id: "anchor-chandelier-log",
    label: "Chandelier Assembly Logs",
    position: [-.6, .3, .6],
    type: "document",
    description: "Reserved archival-comparison location for the chandelier assembly. Historical documentation and evidence content will be supplied by the investigation sequence.",
  },
  {
    id: "anchor-geophone-primary",
    label: "Geophone Array (110 Hz Node Alpha)",
    position: [0, 0, 0],
    type: "geophone",
    description: "Central stone-floor coupling point reserved for the recurring approximately 110 Hz investigation. No measurement outcome has been assigned.",
  },
  {
    id: "anchor-geophone-pyramid-nw",
    label: "Geophone Sensor (NW Pyramid)",
    position: [PYRAMIDS[0].x+2.2, 0, PYRAMIDS[0].z],
    type: "geophone",
    description: "Perimeter transducer measuring acoustic conduction through stacked cranial base tiers.",
  },
  {
    id: "anchor-geophone-control-stone",
    label: "Geophone Sensor (Control Limestone)",
    position: [3.48, 0, -2.3],
    type: "geophone",
    description: "Baseline control transducer coupled to solid bedrock/limestone pier.",
  },
  {
    id: "anchor-uv-chandelier-spindle",
    label: "UV Target: Chandelier Spindle",
    position: [.4, 1.8, .3],
    type: "uv",
    description: "Stable spindle inspection target reserved for future UV comparison. Surface findings remain unassigned.",
  },
  {
    id: "anchor-uv-schwarzenberg-shield",
    label: "UV Target: Schwarzenberg Crest",
    position: [CREST.x, CREST.y, CREST.z+0.4],
    type: "uv",
    description: "Surface trace analysis on the Rint bone escutcheon shield.",
  },
  {
    id: "anchor-exterior-portal",
    label: "Return to the Archive",
    position: RETURN_LAMP,
    type: "portal",
    description: "The recurring Victorian street lamp standing on the cemetery ground. Return to the Institutional Repository.",
  },
];

export function SedlecInvestigationAnchors({
  onSelectAnchor,
}: {
  onSelectAnchor?: (anchor: SedlecAnchor) => void;
}) {
  return (
    <group name="sedlec-investigation-anchors">
      {SEDLEC_INVESTIGATION_ANCHORS.map((anchor) => (
        <group
          key={anchor.id}
          position={anchor.position}
          name={anchor.id}
          onClick={(e) => {
            e.stopPropagation();
            onSelectAnchor?.(anchor);
          }}
        >
          {/* Subtle archival marker indicator */}
          <mesh>
            <sphereGeometry args={[0.06, 8, 8]} />
            <meshBasicMaterial
              color={
                anchor.type === "geophone"
                  ? "#ffaa33"
                  : anchor.type === "uv"
                  ? "#a366ff"
                  : anchor.type === "document"
                  ? "#eedd88"
                  : "#55ccff"
              }
              wireframe
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}
