"use client";

import React, { useState } from "react";
import { Html } from "@react-three/drei";
import { KamenMaterials } from "./kamenMaterials";
import { KAMEN_LAMP_POSITION } from "./kamenLayout";

export interface KamenAnchor {
  id: string;
  label: string;
  subtitle: string;
  description: string;
  position: [number, number, number];
  type?: "portal" | "evidence";
  cyrillicTitle?: string;
  documentExcerpt?: string;
}

export const KAMEN_ANCHORS: KamenAnchor[] = [
  {
    id: "anchor-arrival-lamp",
    label: "Victorian Return Lamp",
    subtitle: "Airfield Threshold · Approach Road",
    description:
      "The recurring Victorian street lamp at the airfield threshold. Its cast-iron column and warm filament stand against the limestone escarpment. Return to the Institutional Repository.",
    position: [KAMEN_LAMP_POSITION[0], 1.1, KAMEN_LAMP_POSITION[2]],
    type: "portal",
  },
  {
    id: "anchor-guardhouse",
    label: "Movement Control Log",
    subtitle: "Guardhouse · Vehicle Checkpoint",
    cyrillicTitle: "KNJIGA PROLAZA VOZILA — KAMEN-12",
    description:
      "The gate register records every vehicle movement through the main checkpoint. The final page carries a convoy entry from the 14th of November with no corresponding exit, and a marginal instruction to strike the entry from the daily return.",
    documentExcerpt:
      "14.11. — 03:40 — kolona od 4 vozila, pratnja Vojna policija, ulaz kroz portal C. Teret: 6 sanduka, oznaka ARHIV-2. Naredba: ne upisivati u dnevni izveštaj.",
    position: [-231, 1.25, 207],
    type: "evidence",
  },
  {
    id: "anchor-airfield-ops",
    label: "Aircraft Movement Register",
    subtitle: "Airfield Operations · Duty Controller",
    cyrillicTitle: "DNEVNIK LETENJA — AERODROM KAMEN-12",
    description:
      "The movement register kept by the duty controller. Two sorties are logged seventeen days after the airfield was declared non-operational, both listed as local circuits with no pilot names and no fuel issue recorded.",
    documentExcerpt:
      "02.12. — 09:15 — dva poletanja, tip nepoznat, pozivni znak bez evidencije. Trajanje 41 min. Gorivo: nije izdato. Napomena: sleteli u galeriju, ne na pistu.",
    position: [216, 1.3, 190],
    type: "evidence",
  },
  {
    id: "anchor-main-gallery",
    label: "Towing Clearance Board",
    subtitle: "Main Aircraft Gallery · Bay 3",
    description:
      "A laminated towing board left against the gallery springing wall. Handwritten amendments narrow the clearance at the north junction by 900 millimetres, yet every subsequent movement sheet still certifies the route for a fully fuelled airframe.",
    documentExcerpt:
      "PROLAZ SEVERNI ČVOR — slobodan profil smanjen na 4,1 m. Zabranjen prolaz sa spoljnim tankovima. Potpis: teh. rukovodilac, 19.11.",
    position: [-4, 1.35, -170],
    type: "evidence",
  },
  {
    id: "anchor-maintenance",
    label: "Engine Change Work Order",
    subtitle: "Engine & Hydraulic Workshop",
    cyrillicTitle: "RADNI NALOG — ZAMENA MOTORA",
    description:
      "A work order for an engine change that was opened but never closed. The airframe number does not appear in any storage manifest, and the workshop log shows the crane in use on three nights after the site was sealed.",
    documentExcerpt:
      "Nalog 44/2 — zamena motora R-11. Vazduhoplov br. 22734. Motor primljen iz magacina 3. Nalog nije zatvoren. Dizalica korišćena 21, 23, 26.11. u noćnoj smeni.",
    position: [242, 1.15, -262],
    type: "evidence",
  },
  {
    id: "anchor-command",
    label: "Operations Plot Sheet",
    subtitle: "Operations Room · Plotting Table",
    description:
      "A tracing sheet left on the plotting floor. It marks the four portals, the two runways, and a fifth approach corridor that does not exist on any construction drawing in the archive.",
    documentExcerpt:
      "Plan leta 12/4 — osmatrački sektor jugoistok. Napomena rukom: 'ulaz nije u upotrebi od 1979. Ne obeležavati na kartama.'",
    position: [-46, 1.2, -358],
    type: "evidence",
  },
  {
    id: "anchor-comms",
    label: "Relay Watch Record",
    subtitle: "Communications Centre · Cipher Room",
    cyrillicTitle: "DNEVNIK VEZE — KAMEN-12",
    description:
      "The signals watch record for the final quarter. A recurring nightly transmission to an unidentified station is logged and then overwritten, with each overwritten entry initialled by the same duty officer.",
    documentExcerpt:
      "23:50 — veza sa stanicom 14 (nepoznata lokacija). Prenos 6 min. Sadržaj izbrisan po naredbi. Dežurni: kap. M. Ristić. Ponovljeno 9 noći.",
    position: [12, 1.15, -360],
    type: "evidence",
  },
  {
    id: "anchor-quarters",
    label: "Billet Allocation Sheet",
    subtitle: "Dormitory Block · Room 4",
    description:
      "A billet allocation sheet pinned inside the dormitory door. Twelve beds remain allocated to a technical detachment two months after the withdrawal, and the drying room was still being heated according to the duty roster.",
    documentExcerpt:
      "Smeštaj — tehnički vod, 12 ležaja, soba 4. Rok: do daljeg. Grejanje sušare: svakodnevno 18–22 h. Potpis: starešina voda.",
    position: [100, 1.2, -374],
    type: "evidence",
  },
  {
    id: "anchor-archive",
    label: "Sealed Annex Inventory",
    subtitle: "Restricted Documentation Vault",
    cyrillicTitle: "POVERLJIVO — ARHIV 2",
    description:
      "The archive inventory for the restricted annex. It lists 411 sealed crates received from the airfield, of which 408 are recorded as destroyed during decommissioning. The remaining three are marked as transferred to a destination left blank.",
    documentExcerpt:
      "ARHIV 2 — ukupno 411 sanduka. Uništeno prilikom deaktivacije: 408. Preostala 3 sanduka: predata kuriru, odredište prazno. Deaktivacija zvanično završena 28.11.",
    position: [-140, -4.8, -378],
    type: "evidence",
  },
];

function ReturnLamp({ materials: m }: { materials: KamenMaterials }) {
  return (
    <group position={[KAMEN_LAMP_POSITION[0], 0, KAMEN_LAMP_POSITION[2]]} name="kamen-return-lamp">
      <mesh position={[0, 0.22, 0]} material={m.concreteWet} castShadow receiveShadow>
        <cylinderGeometry args={[0.42, 0.5, 0.44, 12]} />
      </mesh>
      <mesh position={[0, 2.35, 0]} material={m.steelDark} castShadow>
        <cylinderGeometry args={[0.09, 0.14, 4.4, 12]} />
      </mesh>
      <mesh position={[0, 4.5, 0]} material={m.steelDark}>
        <cylinderGeometry args={[0.16, 0.1, 0.3, 10]} />
      </mesh>
      <mesh position={[0, 4.85, 0]} material={m.steelDark} castShadow>
        <coneGeometry args={[0.46, 0.42, 6]} />
      </mesh>
      <mesh position={[0, 4.62, 0]} material={m.lamp}>
        <sphereGeometry args={[0.28, 14, 12]} />
      </mesh>
      <mesh position={[0, 4.44, 0]} material={m.steelDark}>
        <cylinderGeometry args={[0.3, 0.3, 0.08, 8]} />
      </mesh>
      <pointLight position={[0, 4.5, 0]} color="#ffcb8a" intensity={3.4} distance={18} decay={2} />
    </group>
  );
}

export default function KamenInvestigationAnchors({
  onSelectAnchor,
  materials: m,
}: {
  onSelectAnchor: (anchor: KamenAnchor) => void;
  materials: KamenMaterials;
}) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  return (
    <group name="kamen-investigation-anchors">
      <ReturnLamp materials={m} />
      {KAMEN_ANCHORS.filter((a) => a.type !== "portal").map((anchor) => (
        <group key={anchor.id} position={anchor.position}>
          <mesh
            onPointerOver={(e) => {
              e.stopPropagation();
              setHoveredId(anchor.id);
            }}
            onPointerOut={(e) => {
              e.stopPropagation();
              setHoveredId(null);
            }}
            onClick={(e) => {
              e.stopPropagation();
              onSelectAnchor(anchor);
            }}
          >
            <sphereGeometry args={[0.6, 10, 8]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
          <mesh position={[0, -0.02, 0]}>
            <sphereGeometry args={[0.055, 10, 8]} />
            <meshStandardMaterial color="#cfd6d2" roughness={0.4} metalness={0.3} />
          </mesh>
          {hoveredId === anchor.id && (
            <Html center distanceFactor={12} position={[0, 0.5, 0]}>
              <div
                style={{
                  background: "rgba(12,16,18,0.88)",
                  border: "1px solid #6f7a76",
                  color: "#dfe6e2",
                  padding: "6px 9px",
                  font: "600 11px/1.35 ui-monospace, monospace",
                  letterSpacing: "0.05em",
                  whiteSpace: "nowrap",
                  pointerEvents: "none",
                  textTransform: "uppercase",
                }}
              >
                {anchor.label}
              </div>
            </Html>
          )}
        </group>
      ))}
      <Html position={[KAMEN_LAMP_POSITION[0] + 1.6, 3.4, KAMEN_LAMP_POSITION[2]]} distanceFactor={18} center>
        <div
          style={{
            background: "rgba(10,13,14,0.82)",
            border: "1px solid #7a6a4a",
            color: "#e9d6ac",
            padding: "5px 10px",
            font: "600 10px/1.4 ui-monospace, monospace",
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            whiteSpace: "nowrap",
            pointerEvents: "none",
          }}
        >
          ← Return to Archive
        </div>
      </Html>
    </group>
  );
}
