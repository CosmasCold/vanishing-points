import React from "react";

export interface CanfrancAnchor {
  id: string;
  label: string;
  position: [number, number, number];
  type: "document" | "inspect" | "portal" | "evidence" | "infrastructure";
  description: string;
}

export const CANFRANC_INVESTIGATION_ANCHORS: CanfrancAnchor[] = [
  {
    id: "anchor-arrival-lamp",
    label: "Return to the Archive",
    position: [-18.0, 0.0, 10.0],
    type: "portal",
    description: "The recurring Victorian street lamp standing on the station forecourt. Return to the Institutional Repository.",
  },
  {
    id: "anchor-station-entrance",
    label: "Grand West Façade Entrance",
    position: [-6.8, 0.9, 0.0],
    type: "inspect",
    description: "Monumental Beaux-Arts three-portal archway and stone staircase leading into the central passenger hall.",
  },
  {
    id: "anchor-ticket-hall",
    label: "The Great Ticket Hall",
    position: [0.0, 0.0, 0.0],
    type: "inspect",
    description: "Gran Vestíbulo de Pasajeros. Soaring coffered barrel vault, dark-oak ticket booths, and terrazzo floor.",
  },
  {
    id: "anchor-manifest-desk",
    label: "Primary Document: 1943 Freight Manifest",
    position: [-1.8, 0.88, -21.0],
    type: "document",
    description: "Wartime railway manifest dated November 14, 1943. Timestamp field contains the anomalous notation: '2047'.",
  },
  {
    id: "anchor-archive-filing",
    label: "Archival Records Shelving",
    position: [3.8, 1.2, -21.0],
    type: "evidence",
    description: "Ledger racks housing historical movement registers and customs inspection dockets.",
  },
  {
    id: "anchor-platform-main",
    label: "East Passenger Platform",
    position: [9.5, 0.3, 0.0],
    type: "inspect",
    description: "240-meter covered platform beneath the monumental cast-iron and glass canopy.",
  },
  {
    id: "anchor-platform-plaque",
    label: "Station Nameplate Plaque",
    position: [6.38, 2.8, 0.0],
    type: "inspect",
    description: "Historical enamelled cast-iron plaque: 'CANFRANC - ADUANA INTERNACIONAL'.",
  },
  {
    id: "anchor-station-clock",
    label: "Mechanical Station Clock",
    position: [0.0, 5.8, 0.0],
    type: "evidence",
    description: "Dual-face brass station clock suspended from the central vault ribs, frozen at 11:42.",
  },
  {
    id: "anchor-siding-movement",
    label: "International Siding Track 3",
    position: [19.5, -0.15, -15.0],
    type: "infrastructure",
    description: "Physical track location corresponding to the recorded 1943 carriage movement associated with '2047'.",
  },
  {
    id: "anchor-customs-checkpoint",
    label: "Customs Partition Barrier",
    position: [0.0, 0.0, 7.0],
    type: "inspect",
    description: "Historical iron railing marking the division between Spanish and French border control zones.",
  },
  {
    id: "anchor-photo-comparison",
    label: "Historical Photograph Viewpoint",
    position: [-22.0, 0.0, -12.0],
    type: "evidence",
    description: "Forecourt alignment matching a 1943 archival photograph. Reveals subtle structural shifts over time.",
  },
  {
    id: "anchor-signal-box",
    label: "Track Switch & Semaphore Signal",
    position: [15.0, 0.3, 85.0],
    type: "infrastructure",
    description: "Mechanical track switch levers and tall semaphore signal arm controlling southern line departures.",
  },
  {
    id: "anchor-freight-scale",
    label: "Platform Freight Scale",
    position: [10.5, 0.3, -42.0],
    type: "infrastructure",
    description: "Heavy-duty cast-iron railway luggage and cargo platform scale with circular brass dial.",
  },
  {
    id: "anchor-passenger-records",
    label: "Passenger Movement Ledger",
    position: [-1.8, 0.88, -22.5],
    type: "document",
    description: "1943 transit register recording cross-border passenger identity attached to the anomalous carriage transit.",
  },
  {
    id: "anchor-valley-vista",
    label: "Valley of Los Arañones Vista",
    position: [-25.0, 0.0, 0.0],
    type: "inspect",
    description: "Panoramic view of the narrow Pyrenean alpine valley flanked by Monte Larraca and Peña Collarada.",
  },
];

export function CanfrancInvestigationAnchors({
  onSelectAnchor,
}: {
  onSelectAnchor?: (anchor: CanfrancAnchor) => void;
}) {
  return (
    <group name="canfranc-investigation-anchors">
      {CANFRANC_INVESTIGATION_ANCHORS.map((anchor) => (
        <group
          key={anchor.id}
          position={anchor.position}
          name={anchor.id}
          onClick={(e) => {
            e.stopPropagation();
            onSelectAnchor?.(anchor);
          }}
        >
          {/* Unobtrusive Archival Indicator Sphere */}
          <mesh>
            <sphereGeometry args={[0.07, 8, 8]} />
            <meshBasicMaterial
              color={
                anchor.type === "portal"
                  ? "#ffdd55"
                  : anchor.type === "document"
                  ? "#eedd88"
                  : anchor.type === "evidence"
                  ? "#ff9955"
                  : "#66ccff"
              }
              wireframe
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}
