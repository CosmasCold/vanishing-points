"use client";

import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { LEVELS, type VallencourtSecretId } from "./vallencourtLayout";
import type { SectorVisibility } from "./vallencourtVisibility";

export interface VallencourtInvestigationAnchor {
  id: string;
  label: string;
  subtitle: string;
  roomId: string;
  position: readonly [number, number, number];
  description: string;
  documentExcerpt: string;
  category: "ledger" | "architectural" | "family" | "subterranean";
}

const G = LEVELS.ground.floorY;
const F2 = LEVELS.f2.floorY;
const F3 = LEVELS.f3.floorY;
const B1 = LEVELS.b1.floorY;
const B2 = LEVELS.b2.floorY;

export const VALLENCOURT_ANCHORS: readonly VallencourtInvestigationAnchor[] = [
  {
    id: "anchor_keeper_log",
    label: "Keeper's Gatehouse Daybook",
    subtitle: "November 14, 1936 · Gatehouse Lodge",
    roomId: "ext_approach",
    position: [-12.0, 1.25, 63.0],
    category: "ledger",
    description:
      "Water-swollen gate ledger left open beside an extinguished oil lamp on the porter's counter. Every entry after All Saints' Day records deliveries halting at the iron gates while masons worked indoors by night.",
    documentExcerpt:
      "\"Nov. 11 — Two cartloads of plaster lime and oak balks through the north service court. Madame instructs no carrier shall approach the entrance tower. The crypt grille locked twice at sundown.\"",
  },
  {
    id: "anchor_call_board",
    label: "Domestic Annunciator & Bell Panel",
    subtitle: "1895 Electric Installation · Servants' Hall",
    roomId: "servants_hall",
    position: [3.0, B1 + 1.6, 20.0],
    category: "architectural",
    description:
      "Brass-shuttered servant bell board for the entrance hall, banquet hall, music room and the tower apartment. Three pulls are stamped beneath the woodwork: behind-wall passages let staff cross the state floors unseen.",
    documentExcerpt:
      "\"Service Note: Use the jib panels beside the library and oak parlour. Never cross the entrance hall during reception hours; observe the banquet only through the wainscot louver.\"",
  },
  {
    id: "anchor_ballroom_peep",
    label: "Wainscot Observation Notebook",
    subtitle: "Morning Room · Ground Floor",
    roomId: "morning_room",
    position: [-20.0, G + 1.0, 12.0],
    category: "family",
    description:
      "Pencil-scratched tally notebook tucked into a narrow oak beam of the one-metre passage behind the reading room's panelling. It lists seating positions, whispered fragments and departure times.",
    documentExcerpt:
      "\"The notaries remained until 01:40 beside the library hearth. Monsieur stepped into the west gallery before the lamps were snuffed; his shadow never crossed back out into the entrance hall.\"",
  },
  {
    id: "anchor_library_plan",
    label: "Phasing Folio & Estate Plan",
    subtitle: "Four-Phase Architectural Record · Library",
    roomId: "library",
    position: [-49.0, G + 1.4, 8.0],
    category: "architectural",
    description:
      "Surveyor's folded elevation sheet of the 114-metre facade: foundations 1889, limestone shell 1892, state finishing 1895, and unlabelled red-ink revisions stamped around the library's west shelving.",
    documentExcerpt:
      "\"Annotation (unsigned): Shelf press IV-West retains a service-wall thickness. Release the brass cam beneath the third shelf to enter the study vestibule above the deep charter vault.\"",
  },
  {
    id: "anchor_study_deed",
    label: "Sealed Private Study Ledger",
    subtitle: "Notarial Draft · Concealed Private Study",
    roomId: "private_study",
    position: [-52.0, G + 1.4, -12.0],
    category: "ledger",
    description:
      "Undisturbed mahogany desk in the windowless study behind the library presses. Wax seals lie broken beside an unfinished inventory pointing down the twin flight beyond the charter cabinet.",
    documentExcerpt:
      "\"Should creditors distrain the state furnishings, remove the deed cases down the inner cabinet flight to level B2. The iron grille bolts solely from the archive side.\"",
  },
  {
    id: "anchor_banquet_crest",
    label: "Banquet Hall Chimney Register",
    subtitle: "The 70-Foot Hall · North End",
    roomId: "banquet_hall",
    position: [34.6, G + 2.0, 11.0],
    category: "architectural",
    description:
      "Carved heraldic panel above the triple hearth of the 42 × 72 ft hall, its flue gallery rising the full 21 metres and turning behind the butler's pantry.",
    documentExcerpt:
      "\"Furnace overhaul: the banquet flue is tied into the cellar coal bay. Turn the iron bracket and the whole fireback swings clear to the stair.\"",
  },
  {
    id: "anchor_chapel_missal",
    label: "Chaplain's Altar Memorandum",
    subtitle: "Smoking Room · Bachelors' Wing",
    roomId: "smoking_room",
    position: [52.0, G + 1.2, 17.0],
    category: "family",
    description:
      "Vellum bookmark pressed inside a damp Latin missal on the eastern ashlar shrine, referencing an older subterranean link behind the carved panel.",
    documentExcerpt:
      "\"When winter floods isolate the north court, descend behind the altar ashlar directly to the ancestors' vaults; the passage runs dry beneath the terrace gravel to the park mausoleum.\"",
  },
  {
    id: "anchor_nursery_letter",
    label: "Governess's Unposted Letter",
    subtitle: "Barred Wing · Sealed Nursery",
    roomId: "sealed_nursery",
    position: [4.0, F3 + 1.2, 19.5],
    category: "family",
    description:
      "Half-folded stationery on a dusty play table in the third-floor children's wing, reachable only by descending the attic hatch. Heavy oak bars seal the gallery doorway from within.",
    documentExcerpt:
      "\"We were instructed to bolt the corridor frame from this side while workmen plastered the gallery jambs. Only the attic hatch and the service hoist remain unsealed — come quietly after dark.\"",
  },
  {
    id: "anchor_tower_astrolabe",
    label: "Tower Sighting Register",
    subtitle: "Rear Tower Apartment · Second Floor",
    roomId: "master_bedroom",
    position: [-2.0, F2 + 1.0, -12.0],
    category: "architectural",
    description:
      "Brass tellurium instrument and a rolled estate map on the surveyor's table of the engaged rear tower, whose bay overlooks the deer park.",
    documentExcerpt:
      "\"Sighting check: the orangery cistern vent aligns directly with the B2 brick heading bearing N-64°E toward the detached mausoleum cenotaph.\"",
  },
  {
    id: "anchor_stables_dispatch",
    label: "Coachman's Stables Slate",
    subtitle: "North Court · Stables & Carriage House",
    roomId: "out_stables",
    position: [63.0, 1.35, 2.0],
    category: "ledger",
    description:
      "Chalk tally board beside the tack stalls, documenting the pre-dawn harnessing of the closed black landau while rain washed the limestone drive.",
    documentExcerpt:
      "\"Landau away 04:15 through the south gates. Four trunks loaded from the scullery yard; two small crates remained locked inside the orangery cistern stair.\"",
  },
  {
    id: "anchor_pool_valve",
    label: "Pool Plant & Valve Register",
    subtitle: "Swimming Pool Hall · Level B1",
    roomId: "pool_hall",
    position: [-48.0, B1 + 1.4, 13.0],
    category: "subterranean",
    description:
      "Brass valves of the seventy-thousand-gallon indoor pool, still holding a shallow cistern of black water under the tiled vault.",
    documentExcerpt:
      "\"Lines flushed 12 Nov. The west drain runs to the old foundation sump, which the masons bricked behind the foundation piers when the chapel stair was cut.\"",
  },
  {
    id: "anchor_b1_mortar",
    label: "Stonemason's Boiler Receipt",
    subtitle: "Boiler Room & Cistern · Level B1",
    roomId: "boiler_room",
    position: [17.0, B1 + 1.4, 17.0],
    category: "subterranean",
    description:
      "Charred clipboard wired to a boiler pressure cock, detailing brick partitioning built inside the cellar to conceal the study shaft.",
    documentExcerpt:
      "\"1892 Foundations: encased the study-to-vault descending shaft in triple-course brick behind the coal bay; draught flue tied upward into the great stack.\"",
  },
  {
    id: "anchor_b2_charter",
    label: "Vallencourt Family Charter Vault",
    subtitle: "Level B2 · Hidden Archive",
    roomId: "b2_archive",
    position: [-49.0, B2 + 1.6, -11.0],
    category: "subterranean",
    description:
      "Brass-riveted deed coffer in the bedrock chamber beneath the private study: centuries of land grants, boundary plans and sealed 1931 transfer protocols.",
    documentExcerpt:
      "\"Let every generation preserve the estate whole — never divide the parkland, nor dismantle the walls built over our predecessors. Where new masonry joins old limestone, keep quiet ways open.\"",
  },
  {
    id: "anchor_crypt_seal",
    label: "Crypt & Park Tunnel Plaque",
    subtitle: "Level B2 · Family Crypt & Mausoleum Passage",
    roomId: "b2_crypt",
    position: [-20.0, B2 + 1.6, -4.0],
    category: "subterranean",
    description:
      "Moss-stained Latin tablet beside the east vaulted threshold linking the burial chamber to the detached mausoleum and the orangery cistern.",
    documentExcerpt:
      "\"HIC SUB TERRA MANET DOMUS — Descend beneath the altar, pass beneath the frosted boxwoods, rise beneath the marble stone in the eastern grove.\"",
  },
];

export interface VallencourtPropsAndAnchorsProps {
  visibility: SectorVisibility;
  openSecrets: ReadonlySet<VallencourtSecretId>;
  discoveredAnchors: ReadonlySet<string>;
}

/**
 * Investigation anchors and the handful of loose documents that mark them. Furniture is
 * generated procedurally with the interiors so no imported model can drift out of scale.
 */
export default function VallencourtPropsAndAnchors({ discoveredAnchors }: VallencourtPropsAndAnchorsProps) {
  const markerMat = useMemo(
    () => ({
      active: new THREE.MeshStandardMaterial({
        color: 0xe9c988,
        emissive: 0xc2933f,
        emissiveIntensity: 0.72,
        roughness: 0.35,
        metalness: 0.4,
      }),
      done: new THREE.MeshStandardMaterial({
        color: 0x6f9874,
        emissive: 0x396144,
        emissiveIntensity: 0.35,
        roughness: 0.5,
      }),
      paper: new THREE.MeshStandardMaterial({ color: 0xcfc6ac, roughness: 0.92 }),
    }),
    [],
  );

  useEffect(
    () => () => {
      markerMat.active.dispose();
      markerMat.done.dispose();
      markerMat.paper.dispose();
    },
    [markerMat],
  );

  return (
    <group name="vallencourt-anchors">
      {VALLENCOURT_ANCHORS.map((a) => {
        const done = discoveredAnchors.has(a.id);
        return (
          <group key={a.id} position={[a.position[0], a.position[1], a.position[2]]}>
            <mesh material={done ? markerMat.done : markerMat.active}>
              <octahedronGeometry args={[0.14, 0]} />
            </mesh>
            <mesh position={[0, -0.62, 0]} rotation={[-Math.PI / 2, 0, 0.3]} material={markerMat.paper}>
              <planeGeometry args={[0.34, 0.46]} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
