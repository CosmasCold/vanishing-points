"use client";

import React, { useState } from "react";
import * as THREE from "three";
import { NARA_LAMP_POSITION } from "./naraLayout";

export interface NaraAnchor {
  id: string;
  label: string;
  category: "architecture" | "engineering" | "environment" | "portal";
  position: [number, number, number];
  description: string;
  type?: "inspection" | "portal";
}

export const NARA_ANCHORS: NaraAnchor[] = [
  {
    id: "anchor-arrival-lamp",
    label: "Victorian Street Lamp · Archive Portal",
    category: "portal",
    type: "portal",
    position: [NARA_LAMP_POSITION[0], 0.1, NARA_LAMP_POSITION[2]],
    description:
      "A cast-iron Victorian gas lamp identical to the fixture documented in the Institutional Repository. Press E nearby or click to return to the Archive.",
  },
  {
    id: "anchor-main-street",
    label: "Main Street Commercial Arcade (メインストリート)",
    category: "architecture",
    type: "inspection",
    position: [0.0, 0.2, 92.0],
    description:
      "Constructed in 1961 along an east–west axis from Dream Station to the Central Hub Fountain. Colonnaded Victorian facades with faded sage-green mansard roofs shelter accessible interiors of the Emporium, Bakery & Cafe, Souvenir Arcade, and Ice Cream Parlor.",
  },
  {
    id: "anchor-castle",
    label: "Dream Castle & Crescent Moat (夢のお城)",
    category: "architecture",
    type: "inspection",
    position: [0.0, 0.7, -36.0],
    description:
      "Nara Dreamland's signature Sleeping Beauty Castle replica: weathered cream-grey ashlar bastions, faded slate-blue spires, an arched timber drawbridge across the crescent moat, a vaulted walkthrough passage into Fantasyland, and an interior stone stair to the 2F lookout balcony.",
  },
  {
    id: "anchor-aska-coaster",
    label: "Aska Wooden Roller Coaster (木製コースター 飛鳥)",
    category: "engineering",
    type: "inspection",
    position: [122.0, 1.2, 112.0],
    description:
      "Opened in 1998 and modeled after the Coney Island Cyclone (1,081 m track, 30 m lift peak, 50° drop). Its weathered timber lattice towers over the northeastern terrace beside a traditional kawara-tiled loading pavilion with accessible platform and operator control booth.",
  },
  {
    id: "anchor-screw-coaster",
    label: "Screw Coaster Double Corkscrew (スクリューコースター)",
    category: "engineering",
    type: "inspection",
    position: [118.0, 0.3, 19.0],
    description:
      "Arrow Development double-corkscrew steel coaster (382 m length, 21.8 m lift peak, two consecutive 360° inversions), opened in 1978–1979 on the northern midway beside Aska and Bobsleigh.",
  },
  {
    id: "anchor-dreamhorn",
    label: "Bobsleigh & Artificial Alpine Mountain (ボブスレー)",
    category: "environment",
    type: "inspection",
    position: [45.0, 0.3, -43.0],
    description:
      "Original 1961 Sansei Yusoki Matterhorn replica rising 32 meters in sculpted concrete faux-rock and weathered snow-white ridges, pierced by dark steel-ribbed bobsled tunnels descending into a splash trough beside the Swiss-chalet station.",
  },
  {
    id: "anchor-fantasyland-arcade",
    label: "Fantasyland Carousel & Game Corner (メリーゴーランド・ゲームコーナー)",
    category: "architecture",
    type: "inspection",
    position: [72.0, 0.25, -101.0],
    description:
      "Behind the Dream Castle lie the scalloped 16-sided Fantasyland Carousel pavilion and the blue-roofed Game Corner hall, preserving rows of silent CRT arcade cabinets and a shuttered token counter.",
  },
];

interface NaraInvestigationAnchorsProps {
  onSelectAnchor?: (anchor: NaraAnchor) => void;
}

export function NaraDreamlandInvestigationAnchors({
  onSelectAnchor,
}: NaraInvestigationAnchorsProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  return (
    <group name="nara-dreamland-anchors">
      {NARA_ANCHORS.map((anchor) => {
        const isHovered = hoveredId === anchor.id;
        const isPortal = anchor.type === "portal";

        return (
          <group
            key={anchor.id}
            position={anchor.position}
            onClick={(e) => {
              e.stopPropagation();
              onSelectAnchor?.(anchor);
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHoveredId(anchor.id);
              document.body.style.cursor = "pointer";
            }}
            onPointerOut={() => {
              setHoveredId(null);
              document.body.style.cursor = "default";
            }}
          >
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
              <ringGeometry args={[0.52, 0.66, 24]} />
              <meshBasicMaterial
                color={isPortal ? "#ffd56b" : isHovered ? "#60c8ff" : "#e6e0d4"}
                transparent
                opacity={isHovered ? 0.92 : 0.4}
                side={THREE.DoubleSide}
              />
            </mesh>
            <mesh position={[0, 1.15, 0]}>
              <octahedronGeometry args={[isHovered ? 0.24 : 0.16, 0]} />
              <meshStandardMaterial
                color={isPortal ? "#ffba3b" : isHovered ? "#50b8ff" : "#e6e0d4"}
                emissive={isPortal ? "#d48812" : isHovered ? "#2878c0" : "#444038"}
                emissiveIntensity={isHovered ? 1.3 : 0.45}
                roughness={0.35}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
