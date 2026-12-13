"use client";

import React from "react";
import * as THREE from "three";
import { FalkenruhMaterials } from "./falkenruhMaterials";

export interface FalkenruhAnchor {
  id: string;
  name: string;
  position: [number, number, number];
  type: "document" | "material" | "audio" | "portal";
  evidenceId?: string;
  title: string;
  dossierSummary: string;
  transcription?: string;
}

export const FALKENRUH_ANCHORS: FalkenruhAnchor[] = [
  {
    id: "anchor-admission-registry",
    name: "1938 Clinical Admission Register",
    position: [30.0, 2.05, 38.0],
    type: "document",
    evidenceId: "E-201",
    title: "Main Sanatorium Patient Ward B-3 Register",
    dossierSummary: "Bound institutional folio containing patient admissions for the pulmonary wards. Entries cease abruptly on 14 November 1938, with all subsequent lines left blank and no relocation receipts attached.",
    transcription: "Station 1 · Lungenheilkunde · Verlegungsliste geschlossen. Keine weiteren Zugänge vermerkt.",
  },
  {
    id: "anchor-surgical-ledger",
    name: "Surgical Theater 1 Protocol Log",
    position: [100.0, 2.05, 23.5],
    type: "document",
    evidenceId: "E-202",
    title: "Surgical Pavilion Operation Ledger (1941)",
    dossierSummary: "Clinical surgical ledger located near Operating Theater 1 console. Records emergency pulmonary interventions conducted with masked patient identification codes.",
    transcription: "Eingriff Nr. 41/88 · Thorakoplastik beidseitig · Operateur unkenntlich · Patientencode: K-09-Q.",
  },
  {
    id: "anchor-heating-manifest",
    name: "Heizkraftwerk Steam Manifold Log",
    position: [26.0, 2.8, -91.0],
    type: "document",
    evidenceId: "E-203",
    title: "Fernwärmetunnel Pressure & Distribution Log",
    dossierSummary: "Engineering distribution log from the Central Powerhouse. Demonstrates continuous pressurized steam feed through the subterranean tunnel to Sector E throughout winter 1944.",
    transcription: "Dampfverteilung Strang E · 4.2 Bar Dauerüberdruck · Ventil blockiert gemäss Sonderanweisung.",
  },
  {
    id: "anchor-director-vault",
    name: "Director's Archival Memorandum",
    position: [91.0, -2.6, -35.0],
    type: "document",
    evidenceId: "E-204",
    title: "Sealed Subterranean Vault Directorial Order",
    dossierSummary: "Official dispatch instructing the immediate immurement of experimental medical case files in the lower bedrock vault beneath the Administration Building.",
    transcription: "Anweisung: Archivbestand Abt. IV im Tiefkeller einmauern. Zugangsgitter verschweissen.",
  },
  {
    id: "anchor-arrival-lamp",
    name: "Victorian Return Lamp",
    position: [8.0, 2.65, 62.0],
    type: "portal",
    title: "Gateway to the Greater Archive",
    dossierSummary: "The brass and cast-iron return lamp burns with steady amber illumination, bridging Falkenruh Sanatorium back to Carrel 7-B.",
  },
];

export interface FalkenruhInvestigationAnchorsProps {
  materials: FalkenruhMaterials;
  onSelectAnchor?: (anchor: FalkenruhAnchor) => void;
}

export default function FalkenruhInvestigationAnchors({
  materials,
  onSelectAnchor,
}: FalkenruhInvestigationAnchorsProps) {
  return (
    <group name="falkenruh-investigation-anchors">
      {FALKENRUH_ANCHORS.map((anchor) => (
        <group
          key={anchor.id}
          position={anchor.position}
          // Phase 6.1: same tagging St Elmo uses. The Falkenruh focus
          // tracker walks ancestors for this id instead of raycasting the
          // whole scene, so the visible meshes stay the hit geometry.
          userData={{ interactable: anchor.id }}
          onClick={(e) => {
            e.stopPropagation();
            onSelectAnchor?.(anchor);
          }}
          onPointerOver={() => {
            document.body.style.cursor = "pointer";
          }}
          onPointerOut={() => {
            document.body.style.cursor = "auto";
          }}
        >
          {anchor.type === "portal" ? (
            // Return Lamp Interactive Beacon Halo
            <mesh>
              <sphereGeometry args={[0.35, 16, 16]} />
              <meshBasicMaterial color="#ffbb44" transparent opacity={0.25} wireframe />
            </mesh>
          ) : (
            // Physical Document / Archive Ledger Model
            <group>
              <mesh castShadow receiveShadow>
                <boxGeometry args={[0.42, 0.08, 0.32]} />
                <primitive object={materials.herringboneParquet} attach="material" />
              </mesh>
              <mesh position={[0, 0.05, 0]}>
                <boxGeometry args={[0.38, 0.02, 0.28]} />
                <primitive object={materials.agedPlaster} attach="material" />
              </mesh>
              {/* Subtle pulsing interaction indicator */}
              <mesh position={[0, 0.18, 0]}>
                <sphereGeometry args={[0.06, 12, 12]} />
                <meshBasicMaterial color="#38bdf8" transparent opacity={0.7} />
              </mesh>
            </group>
          )}
        </group>
      ))}
    </group>
  );
}
