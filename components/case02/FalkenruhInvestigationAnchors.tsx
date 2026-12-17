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
    evidenceId: "FK-01",
    title: "Main Sanatorium Patient Ward B-3 Register",
    dossierSummary: "Bound institutional folio containing patient admissions for the pulmonary wards. Entries cease abruptly on 14 November 1938, with all subsequent lines left blank and no relocation receipts attached.",
    transcription: "Station 1 · Lungenheilkunde · Verlegungsliste geschlossen. Keine weiteren Zugänge vermerkt.",
  },
  {
    id: "anchor-surgical-ledger",
    name: "Surgical Theater 1 Glass Plate Negative",
    position: [100.0, 2.05, 23.5],
    type: "document",
    evidenceId: "FK-04",
    title: "Surgical Pavilion Glass Plate Negative (1941)",
    dossierSummary: "A glass plate negative recovered from the surgical pavilion preparation bench. Its emulsion exposure sequence crosses the official surface photographs — the plate was shot from inside the tunnel line, not from the ward.",
    transcription: "Eingriff Nr. 41/88 · Thorakoplastik beidseitig · Operateur unkenntlich · Patientencode: K-09-Q.",
  },
  {
    id: "anchor-heating-manifest",
    name: "Heizkraftwerk Service Tunnel",
    position: [26.0, 2.8, -91.0],
    type: "document",
    evidenceId: "FK-03",
    title: "Fernwärmetunnel Traverse — Bathhouse to Surgical Pavilion",
    dossierSummary: "The pumped service tunnel between bathhouse and surgical pavilion, walked end to end. The traverse is logged complete when the full underground route has been covered on foot.",
    transcription: "Dampfverteilung Strang E · 4.2 Bar Dauerüberdruck · Ventil blockiert gemäss Sonderanweisung.",
  },
  {
    id: "anchor-director-vault",
    name: "Director's Vault — Sanatorium Blueprints",
    position: [91.0, -2.6, -35.0],
    type: "document",
    evidenceId: "FK-02",
    title: "Main Sanatorium Blueprints — Director's Vault",
    dossierSummary: "The original sanatorium plans held in the director's vault. The 1909 annex drawings show a service tunnel the official survey omits, running beneath the west wing.",
    transcription: "Anweisung: Archivbestand Abt. IV im Tiefkeller einmauern. Zugangsgitter verschweissen.",
  },
  {
    id: "anchor-arrival-lamp",
    name: "Victorian Return Lamp",
    position: [8.0, 2.65, 62.0],
    type: "portal",
    title: "Gateway to the Meridian Trust Archive",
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
