"use client";

import React from "react";
import * as THREE from "three";
import { KalyraMaterials } from "./kalyraMaterials";
import StElmoRecurringVictorianLamp from "../case01/StElmoRecurringVictorianLamp";
import { KALYRA_LAMP_POSITION } from "./kalyraLayout";

export interface KalyraAnchor {
  id: string;
  title: string;
  location: string;
  date: string;
  description: string;
  dossierText: string;
  type: "document" | "object" | "portal" | "log";
  position: [number, number, number];
}

export const KALYRA_ANCHORS: KalyraAnchor[] = [
  {
    id: "anchor-arrival-lamp",
    title: "Victorian Field Return Lamp",
    location: "Leoforos Poseidonos Promenade Plaza",
    date: "Universal Temporal Marker",
    description: "The recurring Victorian street lamp standing on the Mediterranean promenade. Its gas mantle glows steadily under the golden sun.",
    dossierText: "Activating the lamp will conclude the current reconnaissance survey and return the investigator to the Institutional Repository.",
    type: "portal",
    position: KALYRA_LAMP_POSITION,
  },
  {
    id: "anchor-hotel-register",
    title: "Golden Sands Guest Register",
    location: "Grand Hotel Kalyra · Grand Reception Desk",
    date: "20 July 1974 / 14 September 1979",
    description: "A heavy Moroccan-leather guest ledger bound in gold leaf, resting on the curved marble reception desk.",
    dossierText: "The final guest entries terminate abruptly at 11:45 AM on 20 July 1974. However, five years later, an official municipal inspection stamp in blue indelible ink appears on page 248, countersigned by a 'District 4 Maintenance Engineer' noting: 'Water circulation valves tested and secured. All suites sealed.'",
    type: "document",
    position: [6.0, 2.4, 22.0],
  },
  {
    id: "anchor-municipal-records",
    title: "Municipal Evacuation Census & Secret Maintenance Log",
    location: "Town Hall · Public Records Office",
    date: "August 1974 · Ongoing to 1989",
    description: "A steel municipal ledger labeled 'MUNICIPALITY OF KALYRA - INFRASTRUCTURE RETENTION ARCHIVE'.",
    dossierText: "Contains systematic inventories of all 16 major city districts following the evacuation. A handwritten ledger annex documents bi-monthly power and stormwater pumping audits carried out through the late 1980s, long after the city was supposedly forbidden territory.",
    type: "document",
    position: [87.5, 1.8, -43.5],
  },
  {
    id: "anchor-cinema-marquee",
    title: "Cinema Rex July 1974 Screen Schedule",
    location: "Cinema Rex · Ticket Kiosk",
    date: "19 July 1974",
    description: "A printed theater schedule placard framed under glass inside the brass ticket kiosk.",
    dossierText: "Lists double feature screenings for the final weekend of July 1974. A stack of uncut ticket rolls sits on the wooden ledge beside an empty brass money changer.",
    type: "document",
    position: [38.5, 1.8, -21.8],
  },
  {
    id: "anchor-apartment-letters",
    title: "Seaside Correspondence & Family Photograph",
    location: "Sunset Court · Apartment 3B Credenza",
    date: "June 1974",
    description: "Airmail envelopes with colorful Cypriot postage stamps and a faded black-and-white family photograph taken on the beachfront.",
    dossierText: "The letter describes a peaceful Mediterranean summer: 'The children spent all morning swimming by the Sandy Beach Hotel reef. The bougainvillea along our balcony is in full bloom. We intend to stay until October.'",
    type: "document",
    position: [-79.5, 8.2, -34.5],
  },
  {
    id: "anchor-bank-vault",
    title: "Commercial Bank Sealed Municipal Safe Box",
    location: "Bank of Kalyra · Subterranean Safe Deposit Vault",
    date: "14 August 1974",
    description: "A heavy steel lockbox stamped 'MUNICIPAL DEPOSIT 04 - EMERGENCY UTILITY KEYS'.",
    dossierText: "Contains brass master keys for the subterranean stormwater drainage culvert, the electrical substation, and the Grand Hotel service basement.",
    type: "object",
    position: [-32.0, 1.8, -63.0],
  },
  {
    id: "anchor-construction-blueprint",
    title: "Golden Sands Phase II Structural Blueprints",
    location: "Marina Tower Site Office Shack",
    date: "12 May 1974",
    description: "Large diazo blueline prints pinned to the timber drawing board, depicting the 12-story high-rise reinforced concrete framing plan.",
    dossierText: "Contract notes specify the delivery of 4,000 bags of Portland cement scheduled for the first week of August 1974—deliveries that were never made.",
    type: "document",
    position: [-80.5, 1.8, -125.5],
  },
  {
    id: "anchor-underground-sluice",
    title: "Subterranean Sluice Inspection Register",
    location: "Central Storm Drainage Culvert · Sluice Chamber",
    date: "4 November 1988",
    description: "A water-resistant canvas field notebook hanging from the bronze valve handwheel.",
    dossierText: "Chalk notations on the damp concrete wall read: 'Channel 3 cleared of sand blockage. Outfall to Mediterranean open. Tidal flap functional. Return in 90 days.'",
    type: "log",
    position: [5.0, -3.0, 10.0],
  },
];

export interface KalyraInvestigationAnchorsProps {
  materials: KalyraMaterials;
  onSelectAnchor: (anchor: KalyraAnchor) => void;
}

export default function KalyraInvestigationAnchors({
  materials,
  onSelectAnchor,
}: KalyraInvestigationAnchorsProps) {
  return (
    <group name="kalyra-investigation-anchors">
      {/* 1. Victorian Return Lamp (Coastal Promenade) */}
      <group position={KALYRA_LAMP_POSITION}>
        <StElmoRecurringVictorianLamp />
        {/* Click / Hover Trigger mesh */}
        <mesh
          position={[0, 1.5, 0]}
          onClick={(e) => {
            e.stopPropagation();
            onSelectAnchor(KALYRA_ANCHORS[0]);
          }}
        >
          <cylinderGeometry args={[0.9, 0.9, 3.2, 8]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      </group>

      {/* 2 - 8. Archival Evidence Investigation Anchors */}
      {KALYRA_ANCHORS.slice(1).map((anchor) => (
        <group
          key={anchor.id}
          position={anchor.position}
          onClick={(e) => {
            e.stopPropagation();
            onSelectAnchor(anchor);
          }}
        >
          {/* Glowing Archival Marker Indicator Ring */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
            <ringGeometry args={[0.35, 0.45, 24]} />
            <meshBasicMaterial color={0xffe28a} side={THREE.DoubleSide} />
          </mesh>
          {/* Subtle Golden Hover Beacon */}
          <mesh position={[0, 0.35, 0]}>
            <sphereGeometry args={[0.12, 12, 12]} />
            <meshStandardMaterial
              color={0xffd700}
              emissive={0xffaa00}
              emissiveIntensity={1.2}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}
