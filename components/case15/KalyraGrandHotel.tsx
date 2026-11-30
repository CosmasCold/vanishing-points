"use client";

import React from "react";
import * as THREE from "three";
import { KalyraMaterials } from "./kalyraMaterials";

export interface KalyraGrandHotelProps {
  materials: KalyraMaterials;
}

/**
 * Grand Hotel Kalyra (Flagship Explorable Modernist Landmark)
 * Coordinates: X in [-45, 25], Z in [-10, 42.5]
 * 
 * AAA Monumental Architectural Reconstruction:
 * - Monumental double-height grand lobby volume (Y = 1.2m to 8.4m, 7.2m clear height).
 * - Full exterior perimeter enclosure with thick walls, physical reveals, and zero sky leaks.
 * - Two-story bronze-and-glass curtain wall entrance (Z = 39.5) with revolving brass door apparatus.
 * - Monumental fluted Verde Antico serpentine marble structural columns with stepped bases and brass capitals.
 * - Deep coffered decorative ceiling with recessed downlight canisters and bespoke 1970s brass chandeliers.
 * - Sculptural monumental central marble staircase with wide lower flight, intermediate landing, and twin branching upper flights.
 * - Floating cantilevered Mezzanine Gallery (Y = 5.0m) with continuous bronze and glass balustrade overlooking the grand hall.
 * - Custom recessed reception desk with fluted tambour walnut facing, green marble top, 120 key pigeonholes, and world clocks.
 * - Sunken mid-century conversation pit with terracotta and moss-velvet seating, teak/marble tables, and Kentia palms.
 * - Semicircular cocktail lounge in West wing; Oceanview dining hall in East wing.
 * - Continuous Northwest stairwell core connecting Basement (Y = -3.5m) -> Ground -> Mezzanine -> 2F -> Rooftop (Y = 28.5m).
 * - Fully furnished 2F luxury oceanview suite (Suite 204), Rooftop observation terrace, and Basement records vault.
 */
export default function KalyraGrandHotel({ materials }: KalyraGrandHotelProps) {
  // Upper floor structural elevations (Y in meters)
  const upperFloorLevels = [
    { y: 8.5, name: "2F Suites" },
    { y: 11.8, name: "3F Suites" },
    { y: 15.1, name: "4F Suites" },
    { y: 18.4, name: "5F Suites" },
    { y: 21.7, name: "6F Suites" },
    { y: 25.0, name: "7F Suites" },
    { y: 28.5, name: "Rooftop" },
  ];

  // Column grid coordinates (X and Z) for upper floors
  const upperColX = [-44.0, -30.0, -16.0, -2.0, 12.0, 24.0];
  const upperColZ = [-9.0, 6.0, 21.0, 39.0];

  // Monumental Lobby Column coordinates (flanking the grand central sightline)
  const lobbyColX = [-30.0, -16.0, -2.0, 12.0];
  const lobbyColZ = [24.0, 37.5];

  return (
    <group name="kalyra-grand-hotel">
      {/* =========================================================================
          1. REINFORCED CONCRETE STRUCTURAL FRAME (UPPER FLOORS & ROOF)
         ========================================================================= */}
      
      {/* Modular Concrete Columns Grid (Upper Floors: Y = 8.5 to 28.5) */}
      {upperColX.map((colX) =>
        upperColZ.map((colZ) => (
          <group key={`col-up-${colX}-${colZ}`} position={[colX, 18.5, colZ]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[1.1, 20.0, 1.1]} />
              <primitive object={materials.agedConcrete} attach="material" />
            </mesh>
          </group>
        ))
      )}

      {/* Horizontal Structural Concrete Slabs (2F through 7F + Roof) */}
      {upperFloorLevels.map((lvl, idx) => (
        <group key={`slab-up-${idx}`} position={[-10.0, lvl.y - 0.18, 15.0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[68.0, 0.36, 48.0]} />
            <primitive object={materials.agedConcrete} attach="material" />
          </mesh>
        </group>
      ))}

      {/* West Exterior Shear Wall (Y = 1.2 to 28.5) with vertical relief grooves */}
      <group position={[-44.5, 14.85, 15.0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.4, 27.0, 48.0]} />
          <primitive object={materials.whiteStucco} attach="material" />
        </mesh>
        {[-16, -8, 0, 8, 16].map((zOff) => (
          <mesh key={`w-flute-${zOff}`} position={[-0.22, 0, zOff]}>
            <boxGeometry args={[0.08, 26.5, 0.35]} />
            <primitive object={materials.terracottaStucco} attach="material" />
          </mesh>
        ))}
      </group>

      {/* East Exterior Shear Wall (Y = 1.2 to 28.5) with vertical relief grooves */}
      <group position={[24.5, 14.85, 15.0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.4, 27.0, 48.0]} />
          <primitive object={materials.whiteStucco} attach="material" />
        </mesh>
        {[-16, -8, 0, 8, 16].map((zOff) => (
          <mesh key={`e-flute-${zOff}`} position={[0.22, 0, zOff]}>
            <boxGeometry args={[0.08, 26.5, 0.35]} />
            <primitive object={materials.terracottaStucco} attach="material" />
          </mesh>
        ))}
      </group>

      {/* North Facade (Courtyard & Service Road) with Ribbon Windows */}
      <group position={[-10.0, 14.85, -9.5]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[68.0, 27.0, 0.4]} />
          <primitive object={materials.whiteStucco} attach="material" />
        </mesh>
        {[8.5, 11.8, 15.1, 18.4, 21.7, 25.0].map((wY) => (
          <group key={`n-ribbon-${wY}`} position={[0, wY - 14.85 + 1.0, -0.22]}>
            <mesh>
              <boxGeometry args={[62.0, 1.3, 0.08]} />
              <primitive object={materials.seaSaltGlass} attach="material" />
            </mesh>
            <mesh position={[0, 0, -0.02]}>
              <boxGeometry args={[62.2, 1.35, 0.04]} />
              <primitive object={materials.aluminumFrame} attach="material" />
            </mesh>
          </group>
        ))}
      </group>

      {/* South Facade Spandrel Beams & Structural Mullions (Floors 2F through 7F) */}
      <group position={[-10.0, 18.5, 39.0]}>
        {[8.5, 11.8, 15.1, 18.4, 21.7, 25.0].map((sY) => (
          <mesh key={`s-spandrel-${sY}`} position={[0, sY - 18.5 - 0.3, 0]} castShadow receiveShadow>
            <boxGeometry args={[68.0, 0.65, 0.35]} />
            <primitive object={materials.whiteStucco} attach="material" />
          </mesh>
        ))}
        {[-34, -20, -6, 8, 22, 34].map((pX) => (
          <mesh key={`s-pier-${pX}`} position={[pX, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.7, 20.0, 0.4]} />
            <primitive object={materials.whiteStucco} attach="material" />
          </mesh>
        ))}
      </group>

      {/* =========================================================================
          2. OCEAN-FACING BALCONIES & BRISE-SOLEIL SUN LOUVERS (Floors 2F to 7F)
         ========================================================================= */}
      {[8.5, 11.8, 15.1, 18.4, 21.7, 25.0].map((balcY, fIdx) => (
        <group key={`balcony-level-${fIdx}`} position={[-10.0, balcY, 41.5]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[68.0, 0.36, 4.2]} />
            <primitive object={materials.agedConcrete} attach="material" />
          </mesh>
          <mesh position={[0, 0.55, 2.05]} castShadow>
            <boxGeometry args={[67.6, 0.9, 0.08]} />
            <primitive object={materials.oxidizedBrass} attach="material" />
          </mesh>
          <mesh position={[0, 0.45, 2.02]}>
            <boxGeometry args={[67.0, 0.7, 0.02]} />
            <primitive object={materials.seaSaltGlass} attach="material" />
          </mesh>
          {[-32, -24, -16, -8, 0, 8, 16, 24, 32].map((bx) => (
            <mesh key={`post-${bx}`} position={[bx, 0.5, 2.05]} castShadow>
              <cylinderGeometry args={[0.025, 0.025, 0.9, 8]} />
              <primitive object={materials.oxidizedBrass} attach="material" />
            </mesh>
          ))}
          {[-28, -14, 0, 14, 28].map((divX) => (
            <mesh key={`div-${divX}`} position={[divX, 1.2, 0]} castShadow>
              <boxGeometry args={[0.25, 2.4, 4.0]} />
              <primitive object={materials.terracottaStucco} attach="material" />
            </mesh>
          ))}
          {[-31, -25, -17, -11, -3, 3, 11, 17, 25, 31].map((briseX) => (
            <mesh key={`brise-${briseX}`} position={[briseX, 1.5, 1.8]} rotation={[0, 0.35, 0]} castShadow>
              <boxGeometry args={[0.12, 2.6, 0.9]} />
              <primitive object={materials.whiteStucco} attach="material" />
            </mesh>
          ))}
          <mesh position={[0, 1.5, -2.0]}>
            <boxGeometry args={[67.0, 2.5, 0.06]} />
            <primitive object={materials.seaSaltGlass} attach="material" />
          </mesh>
        </group>
      ))}

      {/* =========================================================================
          3. MONUMENTAL PORTE-COCHÈRE & ENTRANCE APPARATUS (Y = 1.0 to 5.2)
         ========================================================================= */}
      
      {/* 12m Cantilevered Folded-Plate Concrete Canopy */}
      <group position={[-10.0, 4.8, 44.5]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[34.0, 0.7, 13.0]} />
          <primitive object={materials.agedConcrete} attach="material" />
        </mesh>

        {/* Underside Ceiling Coffering with Recessed Downlight Canisters */}
        {[-12, -6, 0, 6, 12].map((cx) =>
          [-3, 0, 3].map((cz) => (
            <group key={`canopy-coffer-${cx}-${cz}`} position={[cx, -0.36, cz]}>
              <mesh>
                <boxGeometry args={[4.2, 0.1, 2.2]} />
                <primitive object={materials.whiteStucco} attach="material" />
              </mesh>
              <mesh position={[0, -0.06, 0]}>
                <cylinderGeometry args={[0.28, 0.28, 0.08, 16]} />
                <primitive object={materials.oxidizedBrass} attach="material" />
              </mesh>
              <mesh position={[0, -0.11, 0]}>
                <sphereGeometry args={[0.16, 16, 8]} />
                <meshStandardMaterial
                  color="#fff0d0"
                  emissive="#ffcc77"
                  emissiveIntensity={1.8}
                  roughness={0.2}
                />
              </mesh>
            </group>
          ))
        )}

        {/* Sculptural Angled Concrete V-Pillars (Pilotis) */}
        <mesh position={[-13.5, -2.2, 5.2]} rotation={[0, 0, 0.18]} castShadow>
          <boxGeometry args={[0.95, 4.6, 0.95]} />
          <primitive object={materials.agedConcrete} attach="material" />
        </mesh>
        <mesh position={[13.5, -2.2, 5.2]} rotation={[0, 0, -0.18]} castShadow>
          <boxGeometry args={[0.95, 4.6, 0.95]} />
          <primitive object={materials.agedConcrete} attach="material" />
        </mesh>

        {/* 3D Dimensional Architectural Signage Fascia */}
        <group position={[0, 0.65, 6.6]}>
          <mesh castShadow>
            <boxGeometry args={[26.0, 0.85, 0.18]} />
            <primitive object={materials.limestoneSeawall} attach="material" />
          </mesh>
          {[-11.0, -9.5, -8.0, -6.5, -5.0, -2.0, -0.5, 1.0, 2.5, 3.5, 6.0, 7.5, 9.0, 10.5].map((lx, i) => (
            <mesh key={`hotel-letter-${i}`} position={[lx, 0, 0.12]} castShadow>
              <boxGeometry args={[0.85, 0.52, 0.10]} />
              <primitive object={materials.oxidizedBrass} attach="material" />
            </mesh>
          ))}
        </group>

        {/* Polished Terrazzo Entrance Apron with Inlaid Circular Medallion */}
        <mesh position={[0, -3.6, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[34.0, 13.0]} />
          <primitive object={materials.terrazzoFloor} attach="material" />
        </mesh>
        <mesh position={[0, -3.59, 1.0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <ringGeometry args={[1.8, 2.2, 32]} />
          <primitive object={materials.oxidizedBrass} attach="material" />
        </mesh>
      </group>

      {/* =========================================================================
          4. TWO-STORY MONUMENTAL ENTRANCE CURTAIN WALL (Z = 39.5, Y = 1.2 to 8.4)
         ========================================================================= */}
      
      <group position={[-10.0, 1.2, 39.5]}>
        {/* Full-Height Two-Story Glazed Curtain Wall (Y = 1.2 to 8.4, 7.2m height) */}
        {/* Lower Tier Glazing (Y = 1.2 to 4.8) */}
        <mesh position={[0, 1.8, 0]}>
          <boxGeometry args={[66.0, 3.6, 0.08]} />
          <primitive object={materials.seaSaltGlass} attach="material" />
        </mesh>
        {/* Upper Tier Glazing (Y = 4.8 to 8.4) */}
        <mesh position={[0, 5.4, 0]}>
          <boxGeometry args={[66.0, 3.6, 0.08]} />
          <primitive object={materials.seaSaltGlass} attach="material" />
        </mesh>

        {/* Heavy Horizontal Bronze Transom Beam at Y = 4.8m */}
        <mesh position={[0, 3.6, 0]} castShadow>
          <boxGeometry args={[66.2, 0.28, 0.32]} />
          <primitive object={materials.oxidizedBrass} attach="material" />
        </mesh>
        {/* Top Ceiling Header Bronze Trim at Y = 8.4m */}
        <mesh position={[0, 7.2, 0]} castShadow>
          <boxGeometry args={[66.2, 0.28, 0.32]} />
          <primitive object={materials.oxidizedBrass} attach="material" />
        </mesh>
        {/* Bottom Sill Bronze Threshold at Y = 1.2m */}
        <mesh position={[0, 0.08, 0]} castShadow>
          <boxGeometry args={[66.2, 0.16, 0.32]} />
          <primitive object={materials.oxidizedBrass} attach="material" />
        </mesh>

        {/* Monumental Vertical Bronze Structural Mullions (0.24m wide x 0.36m deep x 7.2m tall) */}
        {[-30, -26, -22, -18, -14, -6, -2, 2, 6, 14, 18, 22, 26, 30].map((mx) => (
          <mesh key={`mullion-2story-${mx}`} position={[mx, 3.6, 0]} castShadow>
            <boxGeometry args={[0.24, 7.2, 0.36]} />
            <primitive object={materials.oxidizedBrass} attach="material" />
          </mesh>
        ))}

        {/* Central Entrance Gateway Travertine Portal Jambs framing the doors */}
        <mesh position={[-6.2, 1.9, 0.1]} castShadow receiveShadow>
          <boxGeometry args={[0.65, 3.8, 0.45]} />
          <primitive object={materials.whiteStucco} attach="material" />
        </mesh>
        <mesh position={[6.2, 1.9, 0.1]} castShadow receiveShadow>
          <boxGeometry args={[0.65, 3.8, 0.45]} />
          <primitive object={materials.whiteStucco} attach="material" />
        </mesh>
        <mesh position={[0, 3.75, 0.1]} castShadow receiveShadow>
          <boxGeometry args={[13.0, 0.45, 0.45]} />
          <primitive object={materials.whiteStucco} attach="material" />
        </mesh>

        {/* Central Revolving Brass Door Apparatus */}
        <group position={[0, 0, 0]}>
          <mesh position={[0, 1.65, 0]} castShadow>
            <cylinderGeometry args={[2.0, 2.0, 3.3, 32, 1, true]} />
            <primitive object={materials.seaSaltGlass} attach="material" />
          </mesh>
          <mesh position={[0, 3.32, 0]} castShadow>
            <cylinderGeometry args={[2.05, 2.05, 0.15, 32]} />
            <primitive object={materials.oxidizedBrass} attach="material" />
          </mesh>
          <mesh position={[0, 1.65, 0]}>
            <boxGeometry args={[0.08, 3.2, 3.9]} />
            <primitive object={materials.oxidizedBrass} attach="material" />
          </mesh>
          <mesh position={[0, 1.65, 0]} rotation={[0, Math.PI / 2, 0]}>
            <boxGeometry args={[0.08, 3.2, 3.9]} />
            <primitive object={materials.oxidizedBrass} attach="material" />
          </mesh>
          <mesh position={[0, 1.65, 0]}>
            <cylinderGeometry args={[0.12, 0.12, 3.3, 16]} />
            <primitive object={materials.oxidizedBrass} attach="material" />
          </mesh>
        </group>

        {/* Flanking Heavy Bronze Double Entry Doors */}
        <group position={[-4.2, 0, 0]}>
          <mesh position={[0, 1.65, 0]} castShadow>
            <boxGeometry args={[2.6, 3.3, 0.14]} />
            <primitive object={materials.oxidizedBrass} attach="material" />
          </mesh>
          <mesh position={[0.5, 1.45, 0.1]}>
            <cylinderGeometry args={[0.035, 0.035, 1.1, 10]} />
            <primitive object={materials.weatheredTeak} attach="material" />
          </mesh>
        </group>
        <group position={[4.2, 0, 0]}>
          <mesh position={[0, 1.65, 0]} castShadow>
            <boxGeometry args={[2.6, 3.3, 0.14]} />
            <primitive object={materials.oxidizedBrass} attach="material" />
          </mesh>
          <mesh position={[-0.5, 1.45, 0.1]}>
            <cylinderGeometry args={[0.035, 0.035, 1.1, 10]} />
            <primitive object={materials.weatheredTeak} attach="material" />
          </mesh>
        </group>

        {/* Bellman Brass Luggage Carts */}
        {[-8.5, 8.5].map((cartX, i) => (
          <group key={`cart-${i}`} position={[cartX, 0, 1.8]}>
            <mesh position={[0, 0.22, 0]} castShadow>
              <boxGeometry args={[1.6, 0.16, 0.95]} />
              <primitive object={materials.terracottaVelvet} attach="material" />
            </mesh>
            <mesh position={[0, 1.05, 0]} castShadow>
              <boxGeometry args={[1.5, 1.5, 0.08]} />
              <primitive object={materials.oxidizedBrass} attach="material" />
            </mesh>
          </group>
        ))}

        {/* Large Ribbed Concrete Planters with Mediterranean Palms at Entrance */}
        {[-14.0, 14.0].map((plantX, i) => (
          <group key={`ent-planter-${i}`} position={[plantX, 0, 2.2]}>
            <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.85, 0.65, 1.1, 20]} />
              <primitive object={materials.agedConcrete} attach="material" />
            </mesh>
            {/* Trunk */}
            <mesh position={[0, 1.5, 0]} castShadow>
              <cylinderGeometry args={[0.16, 0.22, 1.2, 12]} />
              <primitive object={materials.palmTrunk} attach="material" />
            </mesh>
            {/* Arched Palm Fronds */}
            {[0, 0.9, 1.8, 2.7, 3.6, 4.5, 5.4].map((fa, fi) => (
              <mesh
                key={`pfrond-${fi}`}
                position={[Math.cos(fa) * 0.7, 2.05 + (fi % 2) * 0.2, Math.sin(fa) * 0.7]}
                rotation={[0.45, fa, -0.4]}
                castShadow
              >
                <boxGeometry args={[0.32, 0.02, 1.6]} />
                <primitive object={materials.palmFrond} attach="material" />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {/* =========================================================================
          5. FULL ENCLOSING PERIMETER WALLS (GROUND FLOOR: Y = 1.2 to 8.4)
         ========================================================================= */}
      
      {/* North Perimeter Wall (Z = -9.5, Y = 1.2 to 8.4) with Wainscoting & Wood Slats */}
      <group position={[-10.0, 4.8, -9.5]}>
        {/* Solid Core Wall */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[68.0, 7.2, 0.5]} />
          <primitive object={materials.whiteStucco} attach="material" />
        </mesh>
        {/* Lower Walnut Wainscoting (Y = 1.2 to 3.8) */}
        <mesh position={[0, -2.1, 0.28]} castShadow receiveShadow>
          <boxGeometry args={[67.6, 2.8, 0.1]} />
          <primitive object={materials.weatheredTeak} attach="material" />
        </mesh>
        {/* Polished Brass Dado Rail */}
        <mesh position={[0, -0.68, 0.34]} castShadow>
          <boxGeometry args={[67.8, 0.08, 0.08]} />
          <primitive object={materials.oxidizedBrass} attach="material" />
        </mesh>
        {/* Vertical Acoustic Walnut Slats */}
        {Array.from({ length: 48 }).map((_, si) => (
          <mesh key={`n-slat-${si}`} position={[-32.0 + si * 1.35, -2.1, 0.35]}>
            <boxGeometry args={[0.08, 2.7, 0.04]} />
            <primitive object={materials.weatheredTeak} attach="material" />
          </mesh>
        ))}
      </group>

      {/* West Perimeter Wall (X = -44.5, Y = 1.2 to 8.4) Interior Wood Paneling */}
      <group position={[-44.25, 4.8, 15.0]}>
        <mesh position={[0.12, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.1, 7.2, 47.5]} />
          <primitive object={materials.weatheredTeak} attach="material" />
        </mesh>
        {/* Illuminated Warm Wall Sconces */}
        {[-14, -6, 2, 10, 18].map((sZ) => (
          <group key={`w-sconce-${sZ}`} position={[0.22, 0.4, sZ]}>
            <mesh castShadow>
              <boxGeometry args={[0.08, 0.7, 0.18]} />
              <primitive object={materials.oxidizedBrass} attach="material" />
            </mesh>
            <mesh position={[0.06, 0, 0]}>
              <sphereGeometry args={[0.12, 16, 8]} />
              <meshStandardMaterial
                color="#ffe6b0"
                emissive="#ffbe66"
                emissiveIntensity={2.2}
                roughness={0.2}
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* East Perimeter Wall (X = 24.5, Y = 1.2 to 8.4) Oceanview Glazed Bays & Drapery */}
      <group position={[24.25, 4.8, 15.0]}>
        {/* Three Monumental Ocean-Facing Double-Height Glazed Bays */}
        {[-10, 5, 20].map((bayZ) => (
          <group key={`e-bay-${bayZ}`} position={[0, 0, bayZ]}>
            {/* Bronze Outer Frame */}
            <mesh position={[-0.1, 0, 0]} castShadow>
              <boxGeometry args={[0.3, 6.8, 9.6]} />
              <primitive object={materials.oxidizedBrass} attach="material" />
            </mesh>
            {/* Clear Double-Pane Glass looking out onto nocturnal Mediterranean sea */}
            <mesh position={[0, 0, 0]}>
              <boxGeometry args={[0.06, 6.6, 9.2]} />
              <primitive object={materials.seaSaltGlass} attach="material" />
            </mesh>
            {/* Heavy Terracotta Velvet Drapery Panels framing each bay */}
            <mesh position={[-0.22, 0, -4.8]} castShadow>
              <boxGeometry args={[0.25, 6.8, 0.8]} />
              <primitive object={materials.terracottaVelvet} attach="material" />
            </mesh>
            <mesh position={[-0.22, 0, 4.8]} castShadow>
              <boxGeometry args={[0.25, 6.8, 0.8]} />
              <primitive object={materials.terracottaVelvet} attach="material" />
            </mesh>
            {/* Pelmet Header Box */}
            <mesh position={[-0.22, 3.4, 0]} castShadow>
              <boxGeometry args={[0.35, 0.35, 10.8]} />
              <primitive object={materials.weatheredTeak} attach="material" />
            </mesh>
          </group>
        ))}
      </group>

      {/* =========================================================================
          6. MONUMENTAL LOBBY FLOOR & MARBLE BORDERS (Y = 1.2m)
         ========================================================================= */}
      
      {/* Structural Ground Floor Base Slab (Y = 1.02) */}
      <group position={[-10.0, 1.02, 15.0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[68.0, 0.36, 48.0]} />
          <primitive object={materials.agedConcrete} attach="material" />
        </mesh>
      </group>

      {/* Polished Terrazzo Lobby Flooring (Y = 1.21) */}
      <mesh position={[-10.0, 1.21, 15.0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[66.0, 46.0]} />
        <primitive object={materials.terrazzoFloor} attach="material" />
      </mesh>

      {/* Verde Antico Green Serpentine Marble Perimeter Border Band (1.2m wide) */}
      {/* North Border */}
      <mesh position={[-10.0, 1.215, -8.3]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[65.8, 1.4]} />
        <primitive object={materials.greenMarble} attach="material" />
      </mesh>
      {/* South Border */}
      <mesh position={[-10.0, 1.215, 38.3]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[65.8, 1.4]} />
        <primitive object={materials.greenMarble} attach="material" />
      </mesh>
      {/* West Border */}
      <mesh position={[-43.3, 1.215, 15.0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[1.4, 45.2]} />
        <primitive object={materials.greenMarble} attach="material" />
      </mesh>
      {/* East Border */}
      <mesh position={[23.3, 1.215, 15.0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[1.4, 45.2]} />
        <primitive object={materials.greenMarble} attach="material" />
      </mesh>

      {/* Inlaid Brass Grid Divider Strips */}
      {[-32, -22, -12, -2, 8, 18].map((gx) => (
        <mesh key={`grid-strip-x-${gx}`} position={[gx, 1.22, 15.0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.04, 44.0]} />
          <primitive object={materials.oxidizedBrass} attach="material" />
        </mesh>
      ))}
      {[-2, 8, 18, 28].map((gz) => (
        <mesh key={`grid-strip-z-${gz}`} position={[-10.0, 1.22, gz]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[64.0, 0.04]} />
          <primitive object={materials.oxidizedBrass} attach="material" />
        </mesh>
      ))}

      {/* Monumental Inlaid Starburst Marble Medallion in Front of Grand Staircase (X = -10, Z = 28) */}
      <group position={[-10.0, 1.222, 28.0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <ringGeometry args={[0.4, 3.2, 32]} />
          <primitive object={materials.greenMarble} attach="material" />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <ringGeometry args={[3.2, 3.35, 32]} />
          <primitive object={materials.oxidizedBrass} attach="material" />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[0.38, 32]} />
          <primitive object={materials.oxidizedBrass} attach="material" />
        </mesh>
        {[0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4].map((ang, i) => (
          <mesh key={`star-ray-${i}`} rotation={[-Math.PI / 2, 0, ang]}>
            <planeGeometry args={[0.06, 6.2]} />
            <primitive object={materials.oxidizedBrass} attach="material" />
          </mesh>
        ))}
      </group>

      {/* =========================================================================
          7. MONUMENTAL STRUCTURAL COLUMNS (GROUND FLOOR: Y = 1.2m to 8.4m, 7.2m tall)
         ========================================================================= */}
      
      {lobbyColX.map((colX) =>
        lobbyColZ.map((colZ) => (
          <group key={`monumental-col-${colX}-${colZ}`} position={[colX, 1.2, colZ]}>
            {/* Tier 1 Stepped Plinth Base (Green Serpentine Marble) */}
            <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.5, 0.24, 1.5]} />
              <primitive object={materials.greenMarble} attach="material" />
            </mesh>
            {/* Tier 2 Stepped Plinth Base (Green Serpentine Marble) */}
            <mesh position={[0, 0.32, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.32, 0.18, 1.32]} />
              <primitive object={materials.greenMarble} attach="material" />
            </mesh>
            {/* Tier 3 Stepped Brass Shoe Ring */}
            <mesh position={[0, 0.44, 0]} castShadow>
              <boxGeometry args={[1.2, 0.08, 1.2]} />
              <primitive object={materials.oxidizedBrass} attach="material" />
            </mesh>

            {/* Main Fluted Column Shaft (1.0m diameter, 6.3m height) */}
            <mesh position={[0, 3.65, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.50, 0.52, 6.3, 24]} />
              <primitive object={materials.greenMarble} attach="material" />
            </mesh>

            {/* Vertical Oxidized Brass Flute Inlay Strips */}
            {[0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((fa, fi) => (
              <mesh
                key={`col-strip-${fi}`}
                position={[Math.cos(fa) * 0.51, 3.65, Math.sin(fa) * 0.51]}
                rotation={[0, -fa, 0]}
              >
                <boxGeometry args={[0.04, 6.2, 0.02]} />
                <primitive object={materials.oxidizedBrass} attach="material" />
              </mesh>
            ))}

            {/* Flared Modernist Geometric Bronze Capital (Y = 6.8 to 7.2) */}
            <mesh position={[0, 6.85, 0]} castShadow>
              <cylinderGeometry args={[0.68, 0.52, 0.25, 24]} />
              <primitive object={materials.oxidizedBrass} attach="material" />
            </mesh>
            <mesh position={[0, 7.05, 0]} castShadow>
              <boxGeometry args={[1.4, 0.25, 1.4]} />
              <primitive object={materials.greenMarble} attach="material" />
            </mesh>
          </group>
        ))
      )}

      {/* =========================================================================
          8. MONUMENTAL COFFERED DECORATIVE CEILING (Y = 8.4m) & CHANDELIERS
         ========================================================================= */}
      
      <group position={[-10.0, 8.4, 15.0]}>
        {/* Underside Ceiling Plane */}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[66.0, 46.0]} />
          <primitive object={materials.whiteStucco} attach="material" />
        </mesh>

        {/* Primary Structural Concrete Cross-Beams (0.55m wide x 0.65m deep) */}
        {[-30, -16, -2, 12].map((bx) => (
          <mesh key={`c-beam-x-${bx}`} position={[bx, -0.32, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.6, 0.65, 45.8]} />
            <primitive object={materials.whiteStucco} attach="material" />
          </mesh>
        ))}
        {[-4, 8, 20].map((bz) => (
          <mesh key={`c-beam-z-${bz}`} position={[0, -0.32, bz]} castShadow receiveShadow>
            <boxGeometry args={[65.8, 0.65, 0.6]} />
            <primitive object={materials.whiteStucco} attach="material" />
          </mesh>
        ))}

        {/* Deep Recessed Geometric Coffers with Stepped Cornices */}
        {[-23, -9, 5].map((cx) =>
          [2, 14, 26].map((cz) => (
            <group key={`coffer-${cx}-${cz}`} position={[cx, -0.15, cz]}>
              <mesh receiveShadow>
                <boxGeometry args={[6.8, 0.25, 5.2]} />
                <primitive object={materials.agedConcrete} attach="material" />
              </mesh>
              {/* Stepped Moulding Border */}
              <mesh position={[0, -0.12, 0]}>
                <boxGeometry args={[6.4, 0.08, 4.8]} />
                <primitive object={materials.whiteStucco} attach="material" />
              </mesh>
              {/* Recessed Oxidized Brass Canister Downlight */}
              <mesh position={[0, 0.05, 0]}>
                <cylinderGeometry args={[0.3, 0.3, 0.12, 16]} />
                <primitive object={materials.oxidizedBrass} attach="material" />
              </mesh>
              <mesh position={[0, -0.02, 0]}>
                <sphereGeometry args={[0.18, 16, 8]} />
                <meshStandardMaterial
                  color="#fff0cc"
                  emissive="#ffbe55"
                  emissiveIntensity={2.5}
                  roughness={0.2}
                />
              </mesh>
            </group>
          ))
        )}

        {/* Bespoke 1970s Cascading Brass Chandeliers */}
        {[-16, -4].map((chX) =>
          [14, 26].map((chZ) => (
            <group key={`chandelier-70s-${chX}-${chZ}`} position={[chX, -2.4, chZ]}>
              {/* Central Suspension Brass Drop Rod */}
              <mesh position={[0, 1.2, 0]}>
                <cylinderGeometry args={[0.025, 0.025, 2.4, 12]} />
                <primitive object={materials.oxidizedBrass} attach="material" />
              </mesh>
              {/* Multi-Tiered Geometric Brass Core Body */}
              <mesh castShadow>
                <cylinderGeometry args={[0.75, 0.55, 0.5, 16]} />
                <primitive object={materials.oxidizedBrass} attach="material" />
              </mesh>
              <mesh position={[0, -0.35, 0]} castShadow>
                <cylinderGeometry args={[0.45, 0.65, 0.35, 16]} />
                <primitive object={materials.oxidizedBrass} attach="material" />
              </mesh>
              {/* Branching Radial Arms with Sculpted Frosted Glass Globes */}
              {[0, 0.8, 1.6, 2.4, 3.2, 4.0, 4.8, 5.6].map((ra, ri) => (
                <group key={`arm-ring-${ri}`} position={[Math.cos(ra) * 0.95, -0.15, Math.sin(ra) * 0.95]}>
                  <mesh>
                    <sphereGeometry args={[0.22, 16, 12]} />
                    <meshStandardMaterial
                      color="#fff4dd"
                      emissive="#ffcc77"
                      emissiveIntensity={2.8}
                      roughness={0.25}
                    />
                  </mesh>
                  {/* Brass Collar Trim */}
                  <mesh position={[0, 0.18, 0]}>
                    <cylinderGeometry args={[0.08, 0.08, 0.08, 12]} />
                    <primitive object={materials.oxidizedBrass} attach="material" />
                  </mesh>
                </group>
              ))}
            </group>
          ))
        )}
      </group>

      {/* =========================================================================
          9. MONUMENTAL SCULPTURAL CENTRAL MARBLE STAIRCASE
             (Axis X = -10.0m, Direct Entrance Sightline)
         ========================================================================= */}
      
      <group position={[-10.0, 0, 0]}>
        {/* ---------------- LOWER CENTRAL FLIGHT (Z in [18.0, 26.0], climbing Y = 1.2 to 3.1) ---------------- */}
        {/* Flared Monumental Entrance Bottom Step (Z = 26.2, Y = 1.2) */}
        <mesh position={[0, 1.26, 26.2]} castShadow receiveShadow>
          <boxGeometry args={[7.2, 0.12, 0.7]} />
          <primitive object={materials.terrazzoFloor} attach="material" />
        </mesh>
        <mesh position={[0, 1.33, 26.55]}>
          <boxGeometry args={[7.2, 0.03, 0.03]} />
          <primitive object={materials.oxidizedBrass} attach="material" />
        </mesh>

        {/* 14 Solid Thassos Marble Treads (6.2m wide, 0.14m rise x 0.55m tread) */}
        {Array.from({ length: 14 }).map((_, stepIdx) => (
          <group key={`stair-low-step-${stepIdx}`} position={[0, 1.32 + stepIdx * 0.13, 25.5 - stepIdx * 0.55]}>
            {/* Solid Marble Tread */}
            <mesh castShadow receiveShadow>
              <boxGeometry args={[6.2, 0.13, 0.58]} />
              <primitive object={materials.terrazzoFloor} attach="material" />
            </mesh>
            {/* Polished Brass Bullnose Nosing */}
            <mesh position={[0, 0.065, 0.28]}>
              <boxGeometry args={[6.2, 0.03, 0.03]} />
              <primitive object={materials.oxidizedBrass} attach="material" />
            </mesh>
          </group>
        ))}

        {/* Solid Marble Outer Stringer Walls (Lower Flight) */}
        <mesh position={[-3.25, 2.15, 21.8]} rotation={[-0.23, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.3, 0.75, 8.8]} />
          <primitive object={materials.greenMarble} attach="material" />
        </mesh>
        <mesh position={[3.25, 2.15, 21.8]} rotation={[-0.23, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.3, 0.75, 8.8]} />
          <primitive object={materials.greenMarble} attach="material" />
        </mesh>
        {/* Polished Teak Capping Handrail (Lower Flight) */}
        <mesh position={[-3.25, 2.65, 21.8]} rotation={[-0.23, 0, 0]}>
          <boxGeometry args={[0.16, 0.08, 8.8]} />
          <primitive object={materials.weatheredTeak} attach="material" />
        </mesh>
        <mesh position={[3.25, 2.65, 21.8]} rotation={[-0.23, 0, 0]}>
          <boxGeometry args={[0.16, 0.08, 8.8]} />
          <primitive object={materials.weatheredTeak} attach="material" />
        </mesh>

        {/* ---------------- INTERMEDIATE GRAND LANDING (Z in [13.0, 18.0], Resting at Y = 3.1m) ---------------- */}
        <group position={[0, 3.1, 15.5]}>
          {/* Main Landing Slab (14m wide x 5m deep) */}
          <mesh castShadow receiveShadow>
            <boxGeometry args={[14.0, 0.25, 5.0]} />
            <primitive object={materials.terrazzoFloor} attach="material" />
          </mesh>
          {/* Verde Antico Marble Edge Trim */}
          <mesh position={[0, 0.13, 0]} receiveShadow>
            <boxGeometry args={[13.9, 0.02, 4.9]} />
            <primitive object={materials.greenMarble} attach="material" />
          </mesh>
          {/* Central Inlaid Circular Brass Medallion */}
          <mesh position={[0, 0.145, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[1.2, 1.35, 32]} />
            <primitive object={materials.oxidizedBrass} attach="material" />
          </mesh>
          {/* South Guardrail across landing opening */}
          <mesh position={[-5.2, 0.55, 2.45]} castShadow>
            <boxGeometry args={[3.6, 0.9, 0.08]} />
            <primitive object={materials.oxidizedBrass} attach="material" />
          </mesh>
          <mesh position={[5.2, 0.55, 2.45]} castShadow>
            <boxGeometry args={[3.6, 0.9, 0.08]} />
            <primitive object={materials.oxidizedBrass} attach="material" />
          </mesh>
        </group>

        {/* ---------------- TWIN BRANCHING UPPER FLIGHTS (Z in [7.5, 13.0], climbing Y = 3.1 to 5.0m) ---------------- */}
        {/* WEST UPPER FLIGHT (X in [-17.0, -10.5], ascending North) */}
        {Array.from({ length: 14 }).map((_, stepIdx) => (
          <group key={`stair-west-up-${stepIdx}`} position={[-4.0, 3.22 + stepIdx * 0.13, 12.8 - stepIdx * 0.40]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[3.4, 0.13, 0.42]} />
              <primitive object={materials.terrazzoFloor} attach="material" />
            </mesh>
            <mesh position={[0, 0.065, 0.20]}>
              <boxGeometry args={[3.4, 0.03, 0.03]} />
              <primitive object={materials.oxidizedBrass} attach="material" />
            </mesh>
          </group>
        ))}

        {/* EAST UPPER FLIGHT (X in [-9.5, -3.0], ascending North) */}
        {Array.from({ length: 14 }).map((_, stepIdx) => (
          <group key={`stair-east-up-${stepIdx}`} position={[4.0, 3.22 + stepIdx * 0.13, 12.8 - stepIdx * 0.40]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[3.4, 0.13, 0.42]} />
              <primitive object={materials.terrazzoFloor} attach="material" />
            </mesh>
            <mesh position={[0, 0.065, 0.20]}>
              <boxGeometry args={[3.4, 0.03, 0.03]} />
              <primitive object={materials.oxidizedBrass} attach="material" />
            </mesh>
          </group>
        ))}

        {/* Outer Balustrades for Upper Flights */}
        <mesh position={[-5.8, 4.6, 10.2]} rotation={[-0.32, 0, 0]} castShadow>
          <boxGeometry args={[0.08, 0.95, 6.2]} />
          <primitive object={materials.oxidizedBrass} attach="material" />
        </mesh>
        <mesh position={[5.8, 4.6, 10.2]} rotation={[-0.32, 0, 0]} castShadow>
          <boxGeometry args={[0.08, 0.95, 6.2]} />
          <primitive object={materials.oxidizedBrass} attach="material" />
        </mesh>
        {/* Inner Well Balustrades between twin flights */}
        <mesh position={[-2.2, 4.6, 10.2]} rotation={[-0.32, 0, 0]} castShadow>
          <boxGeometry args={[0.08, 0.95, 6.2]} />
          <primitive object={materials.oxidizedBrass} attach="material" />
        </mesh>
        <mesh position={[2.2, 4.6, 10.2]} rotation={[-0.32, 0, 0]} castShadow>
          <boxGeometry args={[0.08, 0.95, 6.2]} />
          <primitive object={materials.oxidizedBrass} attach="material" />
        </mesh>

        {/* Sculptural Under-Stair Marble Arch Soffits */}
        <mesh position={[0, 2.0, 21.0]} rotation={[-0.23, 0, 0]}>
          <boxGeometry args={[6.1, 0.15, 8.4]} />
          <primitive object={materials.agedConcrete} attach="material" />
        </mesh>
      </group>

      {/* =========================================================================
          10. MEZZANINE GALLERY OVERLOOK (Y = 5.0m, Z in [-9.0, 8.0])
         ========================================================================= */}
      
      <group position={[-10.0, 5.0, -0.5]}>
        {/* Mezzanine Walkway Slab (spans Z in [-9.0, 8.0], 17m deep) */}
        <mesh position={[0, -0.15, 0]} receiveShadow>
          <boxGeometry args={[66.0, 0.30, 17.0]} />
          <primitive object={materials.agedConcrete} attach="material" />
        </mesh>
        {/* Polished Terrazzo Flooring */}
        <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[65.8, 16.8]} />
          <primitive object={materials.terrazzoFloor} attach="material" />
        </mesh>

        {/* Continuous Cantilevered Overlook Balustrade (Z = 8.0, overlooking 7.2m grand hall) */}
        <group position={[0, 0, 8.4]}>
          {/* Top Sculpted Brass Handrail */}
          <mesh position={[0, 0.95, 0]} castShadow>
            <boxGeometry args={[65.6, 0.10, 0.12]} />
            <primitive object={materials.oxidizedBrass} attach="material" />
          </mesh>
          {/* Tempered Safety Glass Balustrade Panels */}
          <mesh position={[0, 0.50, 0]}>
            <boxGeometry args={[65.0, 0.82, 0.04]} />
            <primitive object={materials.seaSaltGlass} attach="material" />
          </mesh>
          {/* Vertical Bronze Baluster Posts every 3m */}
          {Array.from({ length: 22 }).map((_, pi) => (
            <mesh key={`mezz-post-${pi}`} position={[-31.5 + pi * 3.0, 0.5, 0]} castShadow>
              <cylinderGeometry args={[0.035, 0.035, 0.92, 10]} />
              <primitive object={materials.oxidizedBrass} attach="material" />
            </mesh>
          ))}
        </group>
      </group>

      {/* =========================================================================
          11. RECESSED CUSTOM RECEPTION COUNTER & BACK-OF-HOUSE JOINERY
         ========================================================================= */}
      
      <group position={[6.0, 1.2, 22.0]}>
        {/* Fluted Tambour Walnut Base with Soft Curved Return */}
        <mesh position={[0, 0.58, 0]} castShadow receiveShadow>
          <boxGeometry args={[10.5, 1.16, 1.8]} />
          <primitive object={materials.weatheredTeak} attach="material" />
        </mesh>
        {/* Heavy Verde Antico Green Serpentine Marble Countertop with Bullnose Edge */}
        <mesh position={[0, 1.19, 0]} castShadow>
          <boxGeometry args={[11.2, 0.10, 2.1]} />
          <primitive object={materials.greenMarble} attach="material" />
        </mesh>
        {/* Recessed Dark Bronze Toe-Kick Plinth */}
        <mesh position={[0, 0.06, 0.88]}>
          <boxGeometry args={[10.4, 0.12, 0.04]} />
          <primitive object={materials.oxidizedBrass} attach="material" />
        </mesh>

        {/* Back-Wall Casework: 120-Slot Numbered Key Pigeonhole Cabinet */}
        <group position={[0, 2.1, -3.2]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[9.5, 2.6, 0.45]} />
            <primitive object={materials.weatheredTeak} attach="material" />
          </mesh>
          {/* Individual Miniature Pigeonhole Key Compartments */}
          {[-4.0, -3.2, -2.4, -1.6, -0.8, 0, 0.8, 1.6, 2.4, 3.2, 4.0].map((kx) =>
            [-0.8, -0.4, 0, 0.4, 0.8].map((ky) => (
              <group key={`pigeonhole-${kx}-${ky}`} position={[kx, ky, 0.24]}>
                <mesh>
                  <boxGeometry args={[0.65, 0.32, 0.06]} />
                  <primitive object={materials.weatheredTeak} attach="material" />
                </mesh>
                {/* Hanging Miniature Brass Key Tag */}
                <mesh position={[0, -0.06, 0.04]}>
                  <boxGeometry args={[0.06, 0.12, 0.02]} />
                  <primitive object={materials.oxidizedBrass} attach="material" />
                </mesh>
              </group>
            ))
          )}
        </group>

        {/* Five 1970s World Clocks (Athens, Beirut, London, Nicosia, New York) */}
        {[-3.6, -1.8, 0, 1.8, 3.6].map((clockX, ci) => (
          <group key={`clock-70s-${ci}`} position={[clockX, 3.9, -3.1]}>
            <mesh rotation={[0, 0, 0]}>
              <cylinderGeometry args={[0.34, 0.34, 0.08, 24]} />
              <primitive object={materials.oxidizedBrass} attach="material" />
            </mesh>
            <mesh position={[0, 0, 0.05]}>
              <cylinderGeometry args={[0.29, 0.29, 0.02, 24]} />
              <meshStandardMaterial color="#fffbee" roughness={0.3} />
            </mesh>
          </group>
        ))}

        {/* Reception Desk Props: Polished Brass Bell, Archival Ledger, Rotary Phone */}
        <mesh position={[-2.4, 1.30, 0.4]}>
          <cylinderGeometry args={[0.08, 0.16, 0.12, 16]} />
          <primitive object={materials.oxidizedBrass} attach="material" />
        </mesh>
        <mesh position={[0, 1.27, 0.4]} rotation={[0, 0.08, 0]}>
          <boxGeometry args={[0.8, 0.06, 0.6]} />
          <primitive object={materials.archivePaper} attach="material" />
        </mesh>
        <mesh position={[2.4, 1.30, 0.4]}>
          <boxGeometry args={[0.28, 0.16, 0.26]} />
          <primitive object={materials.vintageLeather} attach="material" />
        </mesh>
      </group>

      {/* =========================================================================
          12. SUNKEN CONVERSATION PIT & MID-CENTURY LOUNGE (WEST WING)
         ========================================================================= */}
      
      <group position={[-25.0, 1.2, 22.0]}>
        {/* Stepped Sunken Floor Zone with Retro Geometric Carpet */}
        <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[11.5, 9.5]} />
          <primitive object={materials.retroCarpet} attach="material" />
        </mesh>

        {/* Custom Mid-Century Curved Velvet Banquette Seating (Terracotta & Olive) */}
        {[-3.2, 0, 3.2].map((cx) => (
          <group key={`lounge-sofa-n-${cx}`} position={[cx, 0, -3.0]}>
            {/* Walnut Plinth Base */}
            <mesh position={[0, 0.15, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.6, 0.30, 1.2]} />
              <primitive object={materials.weatheredTeak} attach="material" />
            </mesh>
            {/* Contoured Velvet Cushion */}
            <mesh position={[0, 0.45, 0.1]} castShadow>
              <boxGeometry args={[1.55, 0.35, 1.0]} />
              <primitive object={materials.terracottaVelvet} attach="material" />
            </mesh>
            {/* Curved Padded Backrest */}
            <mesh position={[0, 0.85, -0.42]} castShadow>
              <boxGeometry args={[1.55, 0.55, 0.32]} />
              <primitive object={materials.vintageFabric} attach="material" />
            </mesh>
          </group>
        ))}

        {[-3.2, 0, 3.2].map((cx) => (
          <group key={`lounge-sofa-s-${cx}`} position={[cx, 0, 3.0]} rotation={[0, Math.PI, 0]}>
            <mesh position={[0, 0.15, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.6, 0.30, 1.2]} />
              <primitive object={materials.weatheredTeak} attach="material" />
            </mesh>
            <mesh position={[0, 0.45, 0.1]} castShadow>
              <boxGeometry args={[1.55, 0.35, 1.0]} />
              <primitive object={materials.terracottaVelvet} attach="material" />
            </mesh>
            <mesh position={[0, 0.85, -0.42]} castShadow>
              <boxGeometry args={[1.55, 0.55, 0.32]} />
              <primitive object={materials.vintageFabric} attach="material" />
            </mesh>
          </group>
        ))}

        {/* Low Teak Slatted Coffee Table with Carrara White Marble Inset Top */}
        <group position={[0, 0, 0]}>
          <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
            <boxGeometry args={[4.2, 0.44, 2.0]} />
            <primitive object={materials.weatheredTeak} attach="material" />
          </mesh>
          <mesh position={[0, 0.46, 0]} castShadow>
            <boxGeometry args={[4.0, 0.06, 1.8]} />
            <primitive object={materials.whiteStucco} attach="material" />
          </mesh>
          {/* Smoked Glass Ashtray */}
          <mesh position={[-0.8, 0.53, 0]}>
            <cylinderGeometry args={[0.15, 0.15, 0.06, 16]} />
            <primitive object={materials.seaSaltGlass} attach="material" />
          </mesh>
          {/* Period July 1974 Magazine Stack */}
          <mesh position={[0.8, 0.51, 0]} rotation={[0, 0.12, 0]}>
            <boxGeometry args={[0.42, 0.04, 0.55]} />
            <primitive object={materials.archivePaper} attach="material" />
          </mesh>
        </group>

        {/* Potted Kentia Palms in Ribbed Terracotta Urns */}
        {[-5.2, 5.2].map((px, pi) => (
          <group key={`lounge-palm-urn-${pi}`} position={[px, 0, 0]}>
            <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.55, 0.42, 1.1, 20]} />
              <primitive object={materials.terracottaTiles} attach="material" />
            </mesh>
            <mesh position={[0, 1.4, 0]} castShadow>
              <cylinderGeometry args={[0.12, 0.16, 0.9, 10]} />
              <primitive object={materials.palmTrunk} attach="material" />
            </mesh>
            {[0, 1.0, 2.1, 3.1, 4.2, 5.2].map((fa, fi) => (
              <mesh
                key={`palm-frond-${fi}`}
                position={[Math.cos(fa) * 0.55, 1.7 + (fi % 2) * 0.18, Math.sin(fa) * 0.55]}
                rotation={[0.35, fa, -0.45]}
                castShadow
              >
                <boxGeometry args={[0.26, 0.02, 1.35]} />
                <primitive object={materials.palmFrond} attach="material" />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {/* =========================================================================
          13. COCKTAIL LOUNGE BAR (FAR WEST WING) & DINING SALON (FAR EAST WING)
         ========================================================================= */}
      
      {/* Semicircular Retro Cocktail Bar (X = -36.0, Z = 26.0) */}
      <group position={[-36.0, 1.2, 26.0]}>
        <mesh position={[0, 0.58, 0]} castShadow receiveShadow>
          <boxGeometry args={[9.8, 1.16, 2.4]} />
          <primitive object={materials.weatheredTeak} attach="material" />
        </mesh>
        <mesh position={[0, 1.18, 0]} castShadow>
          <boxGeometry args={[10.2, 0.08, 2.6]} />
          <primitive object={materials.oxidizedBrass} attach="material" />
        </mesh>
        {/* Tiered Smoked Glass Back-Bar Shelving */}
        <group position={[0, 2.2, -2.4]}>
          <mesh castShadow>
            <boxGeometry args={[9.2, 2.4, 0.35]} />
            <primitive object={materials.clearGlass} attach="material" />
          </mesh>
          {[-3.2, -1.6, 0, 1.6, 3.2].map((bx) => (
            <mesh key={`bot-${bx}`} position={[bx, 0.25, 0.2]}>
              <cylinderGeometry args={[0.08, 0.08, 0.42, 12]} />
              <primitive object={materials.seaSaltGlass} attach="material" />
            </mesh>
          ))}
        </group>
        {/* Brass Swivel Barstools with Terracotta Velvet Pads */}
        {[-3.2, -1.6, 0, 1.6, 3.2].map((stoolX, si) => (
          <group key={`barstool-70s-${si}`} position={[stoolX, 0, 1.8]}>
            <mesh position={[0, 0.42, 0]} castShadow>
              <cylinderGeometry args={[0.04, 0.04, 0.84, 8]} />
              <primitive object={materials.aluminumFrame} attach="material" />
            </mesh>
            <mesh position={[0, 0.86, 0]} castShadow>
              <cylinderGeometry args={[0.34, 0.34, 0.10, 16]} />
              <primitive object={materials.terracottaVelvet} attach="material" />
            </mesh>
          </group>
        ))}
      </group>

      {/* Oceanview Dining Salon (Far East Wing, X = 16.0, Z = 25.0) */}
      <group position={[16.0, 1.2, 25.0]}>
        {[-4, 2].map((tx) =>
          [-3, 3].map((tz) => (
            <group key={`d-table-70s-${tx}-${tz}`} position={[tx, 0, tz]}>
              <mesh position={[0, 0.38, 0]} castShadow>
                <cylinderGeometry args={[0.06, 0.06, 0.76, 8]} />
                <primitive object={materials.aluminumFrame} attach="material" />
              </mesh>
              <mesh position={[0, 0.78, 0]} castShadow>
                <cylinderGeometry args={[1.2, 1.2, 0.06, 24]} />
                <primitive object={materials.whiteStucco} attach="material" />
              </mesh>
              {[0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((ca, ci) => (
                <group key={`chair-70s-${ci}`} position={[Math.cos(ca) * 1.2, 0, Math.sin(ca) * 1.2]} rotation={[0, -ca + Math.PI / 2, 0]}>
                  <mesh position={[0, 0.42, 0]} castShadow>
                    <boxGeometry args={[0.48, 0.06, 0.48]} />
                    <primitive object={materials.weatheredTeak} attach="material" />
                  </mesh>
                  <mesh position={[0, 0.78, -0.22]} castShadow>
                    <boxGeometry args={[0.48, 0.65, 0.05]} />
                    <primitive object={materials.weatheredTeak} attach="material" />
                  </mesh>
                </group>
              ))}
            </group>
          ))
        )}
      </group>

      {/* =========================================================================
          14. NORTHWEST STAIRWELL CORE & ELEVATOR SPINE (Connecting All Levels)
         ========================================================================= */}
      
      {/* Northwest Stair Core (X in [-38, -32], Z in [10, 18]) */}
      <group position={[-35.0, 12.5, 14.0]}>
        <mesh position={[-3.0, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.3, 33.0, 8.0]} />
          <primitive object={materials.agedConcrete} attach="material" />
        </mesh>
        <mesh position={[3.0, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.3, 33.0, 8.0]} />
          <primitive object={materials.agedConcrete} attach="material" />
        </mesh>
        <mesh position={[0, 0, -4.0]} castShadow receiveShadow>
          <boxGeometry args={[6.0, 33.0, 0.3]} />
          <primitive object={materials.agedConcrete} attach="material" />
        </mesh>
        <mesh position={[0, 0, 4.0]} castShadow receiveShadow>
          <boxGeometry args={[6.0, 33.0, 0.3]} />
          <primitive object={materials.agedConcrete} attach="material" />
        </mesh>

        {upperFloorLevels.map((fl, fIdx) => (
          <group key={`core-stair-${fIdx}`} position={[0, fl.y - 12.5, 0]}>
            <mesh position={[0, -0.1, -2.5]} receiveShadow>
              <boxGeometry args={[5.5, 0.2, 2.5]} />
              <primitive object={materials.agedConcrete} attach="material" />
            </mesh>
            <mesh position={[1.5, 0.8, 0]} rotation={[0.45, 0, 0]} castShadow receiveShadow>
              <boxGeometry args={[2.4, 0.2, 4.5]} />
              <primitive object={materials.agedConcrete} attach="material" />
            </mesh>
            <mesh position={[-1.5, 2.4, 0]} rotation={[-0.45, 0, 0]} castShadow receiveShadow>
              <boxGeometry args={[2.4, 0.2, 4.5]} />
              <primitive object={materials.agedConcrete} attach="material" />
            </mesh>
            <mesh position={[0, 1.6, 0]}>
              <boxGeometry args={[0.08, 0.9, 5.0]} />
              <primitive object={materials.aluminumFrame} attach="material" />
            </mesh>
          </group>
        ))}
      </group>

      {/* Twin Central Elevator Core (Central Spine) */}
      <group position={[12.0, 12.5, 12.0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[7.0, 33.0, 7.0]} />
          <primitive object={materials.agedConcrete} attach="material" />
        </mesh>
        {upperFloorLevels.map((fl, fIdx) => (
          <group key={`core-elev-${fIdx}`} position={[0, fl.y - 12.5 + 1.2, 3.55]}>
            <mesh castShadow>
              <boxGeometry args={[2.4, 2.4, 0.1]} />
              <primitive object={materials.oxidizedBrass} attach="material" />
            </mesh>
            <mesh position={[0, 1.45, 0]}>
              <cylinderGeometry args={[0.08, 0.08, 0.04, 12]} />
              <primitive object={materials.oxidizedBrass} attach="material" />
            </mesh>
          </group>
        ))}
      </group>

      {/* =========================================================================
          15. SECOND FLOOR: SUITE 204 EXPLORABLE GUEST SUITE & CORRIDOR (Y = 8.5m)
         ========================================================================= */}
      
      {/* 2F Corridor Floor & Geometric Carpet Runner */}
      <group position={[-10.0, 8.5, 15.0]}>
        <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[66.0, 4.0]} />
          <primitive object={materials.retroCarpet} attach="material" />
        </mesh>
        {[-30, -22, -14, -6, 2, 10, 18, 26].map((doorX, di) => (
          <group key={`suite-door-${di}`} position={[doorX, 1.15, 2.05]}>
            <mesh castShadow>
              <boxGeometry args={[1.3, 2.3, 0.1]} />
              <primitive object={materials.weatheredTeak} attach="material" />
            </mesh>
            <mesh position={[0, 0.45, 0.06]}>
              <boxGeometry args={[0.18, 0.08, 0.02]} />
              <primitive object={materials.oxidizedBrass} attach="material" />
            </mesh>
            <mesh position={[0.45, 0, 0.08]}>
              <cylinderGeometry args={[0.02, 0.02, 0.14, 8]} />
              <primitive object={materials.oxidizedBrass} attach="material" />
            </mesh>
          </group>
        ))}
      </group>

      {/* SUITE 204 INTERIOR (X in [-28, -8], Z in [19, 41.5], Y = 8.5m) */}
      <group position={[-18.0, 8.5, 29.0]}>
        <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[18.0, 20.0]} />
          <primitive object={materials.retroCarpet} attach="material" />
        </mesh>

        {/* Interior Dividing Walls Enclosing Suite 204 */}
        <mesh position={[-9.0, 1.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.3, 3.0, 20.0]} />
          <primitive object={materials.whiteStucco} attach="material" />
        </mesh>
        <mesh position={[9.0, 1.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.3, 3.0, 20.0]} />
          <primitive object={materials.whiteStucco} attach="material" />
        </mesh>
        <mesh position={[-5.0, 1.5, -9.9]} castShadow>
          <boxGeometry args={[8.0, 3.0, 0.25]} />
          <primitive object={materials.whiteStucco} attach="material" />
        </mesh>
        <mesh position={[5.0, 1.5, -9.9]} castShadow>
          <boxGeometry args={[8.0, 3.0, 0.25]} />
          <primitive object={materials.whiteStucco} attach="material" />
        </mesh>

        {/* Master Bedroom Mid-Century Teak King Bed */}
        <group position={[-3.5, 0, 2.0]}>
          <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.5, 0.45, 2.6]} />
            <primitive object={materials.weatheredTeak} attach="material" />
          </mesh>
          <mesh position={[0, 0.55, 0]} castShadow>
            <boxGeometry args={[2.3, 0.25, 2.4]} />
            <primitive object={materials.whiteStucco} attach="material" />
          </mesh>
          <mesh position={[0, 0.95, -1.25]} castShadow>
            <boxGeometry args={[2.5, 0.85, 0.15]} />
            <primitive object={materials.terracottaVelvet} attach="material" />
          </mesh>
          {[-1.55, 1.55].map((nx, ni) => (
            <group key={`nightstand-${ni}`} position={[nx, 0.25, -1.0]}>
              <mesh castShadow>
                <boxGeometry args={[0.55, 0.45, 0.55]} />
                <primitive object={materials.weatheredTeak} attach="material" />
              </mesh>
              <mesh position={[0, 0.35, 0]} castShadow>
                <cylinderGeometry args={[0.08, 0.12, 0.25, 12]} />
                <primitive object={materials.terracottaTiles} attach="material" />
              </mesh>
              <mesh position={[0, 0.55, 0]} castShadow>
                <cylinderGeometry args={[0.18, 0.24, 0.25, 16]} />
                <primitive object={materials.whiteStucco} attach="material" />
              </mesh>
            </group>
          ))}
        </group>

        {/* Teak Dressing Vanity Desk with Circular Mirror & 1974 Rotary Phone */}
        <group position={[4.5, 0, -2.0]}>
          <mesh position={[0, 0.4, 0]} castShadow>
            <boxGeometry args={[2.2, 0.78, 0.85]} />
            <primitive object={materials.weatheredTeak} attach="material" />
          </mesh>
          <mesh position={[0, 1.25, 0.38]} rotation={[0, 0, 0]}>
            <cylinderGeometry args={[0.6, 0.6, 0.04, 24]} />
            <primitive object={materials.clearGlass} attach="material" />
          </mesh>
          <mesh position={[0.55, 0.85, 0]}>
            <boxGeometry args={[0.26, 0.12, 0.26]} />
            <primitive object={materials.formicaCounter} attach="material" />
          </mesh>
          <mesh position={[-0.4, 0.81, 0.1]} rotation={[0, 0.2, 0]}>
            <boxGeometry args={[0.22, 0.01, 0.15]} />
            <primitive object={materials.archivePaper} attach="material" />
          </mesh>
        </group>

        {/* Retro Mustard / Avocado Glazed Mosaic Bathroom Enclosure */}
        <group position={[4.5, 0, 4.5]}>
          <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[6.5, 6.0]} />
            <primitive object={materials.mustardTile} attach="material" />
          </mesh>
          <mesh position={[-1.2, 0.35, 0]} castShadow>
            <boxGeometry args={[1.9, 0.68, 0.9]} />
            <primitive object={materials.whiteStucco} attach="material" />
          </mesh>
          <mesh position={[1.4, 0.85, 0.8]} castShadow>
            <boxGeometry args={[0.7, 0.25, 0.55]} />
            <primitive object={materials.whiteStucco} attach="material" />
          </mesh>
          <mesh position={[1.4, 1.2, 1.1]}>
            <boxGeometry args={[0.6, 0.04, 0.08]} />
            <primitive object={materials.aluminumFrame} attach="material" />
          </mesh>
        </group>

        {/* Sliding Balcony Glass Doors leading to Oceanview Balcony */}
        <group position={[0, 0, 10.0]}>
          <mesh position={[-4.5, 1.5, 0]}>
            <boxGeometry args={[8.0, 3.0, 0.06]} />
            <primitive object={materials.seaSaltGlass} attach="material" />
          </mesh>
          <mesh position={[4.5, 1.5, 0]}>
            <boxGeometry args={[8.0, 3.0, 0.06]} />
            <primitive object={materials.seaSaltGlass} attach="material" />
          </mesh>
          <mesh position={[0, 1.5, 0]}>
            <boxGeometry args={[0.12, 3.0, 0.12]} />
            <primitive object={materials.aluminumFrame} attach="material" />
          </mesh>
        </group>

        {/* Suite 204 Private Oceanview Balcony */}
        <group position={[0, 0, 11.5]}>
          <mesh position={[0, -0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[17.5, 3.0]} />
            <primitive object={materials.promenadePaving} attach="material" />
          </mesh>
          <mesh position={[0, 0.55, 1.45]} castShadow>
            <boxGeometry args={[17.4, 0.95, 0.08]} />
            <primitive object={materials.oxidizedBrass} attach="material" />
          </mesh>
          <mesh position={[0, 0.45, 1.42]}>
            <boxGeometry args={[17.0, 0.75, 0.02]} />
            <primitive object={materials.seaSaltGlass} attach="material" />
          </mesh>
          <group position={[-3.5, 0.22, 0]} rotation={[0.08, 0, 0]}>
            <mesh castShadow>
              <boxGeometry args={[0.75, 0.45, 1.5]} />
              <primitive object={materials.whiteStucco} attach="material" />
            </mesh>
            <mesh position={[0, 0.15, 0]}>
              <boxGeometry args={[0.7, 0.1, 1.4]} />
              <primitive object={materials.seaSaltGlass} attach="material" />
            </mesh>
          </group>
          <group position={[3.5, 0.22, 0]} rotation={[0.08, 0, 0]}>
            <mesh castShadow>
              <boxGeometry args={[0.75, 0.45, 1.5]} />
              <primitive object={materials.whiteStucco} attach="material" />
            </mesh>
            <mesh position={[0, 0.15, 0]}>
              <boxGeometry args={[0.7, 0.1, 1.4]} />
              <primitive object={materials.seaSaltGlass} attach="material" />
            </mesh>
          </group>
          <mesh position={[0, 0.25, 0]} castShadow>
            <cylinderGeometry args={[0.3, 0.3, 0.5, 16]} />
            <primitive object={materials.aluminumFrame} attach="material" />
          </mesh>
        </group>
      </group>

      {/* =========================================================================
          16. ROOFTOP OBSERVATION TERRACE & INFRASTRUCTURE (Y = 28.5m to 40.5m)
         ========================================================================= */}
      
      <group position={[-10.0, 28.5, 15.0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[67.0, 47.0]} />
          <primitive object={materials.promenadePaving} attach="material" />
        </mesh>

        {/* Solid Perimeter Concrete Safety Parapet */}
        <mesh position={[0, 0.6, 23.4]} castShadow>
          <boxGeometry args={[67.0, 1.2, 0.4]} />
          <primitive object={materials.agedConcrete} attach="material" />
        </mesh>
        <mesh position={[0, 1.25, 23.4]}>
          <boxGeometry args={[67.0, 0.08, 0.12]} />
          <primitive object={materials.oxidizedBrass} attach="material" />
        </mesh>
        <mesh position={[0, 0.6, -23.4]} castShadow>
          <boxGeometry args={[67.0, 1.2, 0.4]} />
          <primitive object={materials.agedConcrete} attach="material" />
        </mesh>
        <mesh position={[0, 1.25, -23.4]}>
          <boxGeometry args={[67.0, 0.08, 0.12]} />
          <primitive object={materials.oxidizedBrass} attach="material" />
        </mesh>
        <mesh position={[33.4, 0.6, 0]} castShadow>
          <boxGeometry args={[0.4, 1.2, 47.0]} />
          <primitive object={materials.agedConcrete} attach="material" />
        </mesh>
        <mesh position={[-33.4, 0.6, 0]} castShadow>
          <boxGeometry args={[0.4, 1.2, 47.0]} />
          <primitive object={materials.agedConcrete} attach="material" />
        </mesh>

        {/* Rooftop Modernist Steel Pergolas */}
        {[-20, 0, 20].map((pergX) => (
          <group key={`perg-${pergX}`} position={[pergX, 0, 12.0]}>
            {[-3.5, 3.5].map((lx) =>
              [-2.5, 2.5].map((lz) => (
                <mesh key={`pleg-${lx}-${lz}`} position={[lx, 1.5, lz]} castShadow>
                  <cylinderGeometry args={[0.06, 0.06, 3.0, 8]} />
                  <primitive object={materials.aluminumFrame} attach="material" />
                </mesh>
              ))
            )}
            <mesh position={[0, 3.0, 0]} castShadow>
              <boxGeometry args={[7.5, 0.12, 5.5]} />
              <primitive object={materials.weatheredTeak} attach="material" />
            </mesh>
          </group>
        ))}

        {/* Elevator Motor Penthouse & Air Chillers (Y = 28.5 to 34.5) */}
        <group position={[12.0, 0, 0]}>
          <mesh position={[0, 3.0, 0]} castShadow receiveShadow>
            <boxGeometry args={[14.0, 6.0, 16.0]} />
            <primitive object={materials.agedConcrete} attach="material" />
          </mesh>
          <mesh position={[0, 3.5, 8.05]} castShadow>
            <boxGeometry args={[8.0, 3.2, 0.1]} />
            <primitive object={materials.rustedSteel} attach="material" />
          </mesh>
          <mesh position={[-4.5, 1.5, 8.05]} castShadow>
            <boxGeometry args={[1.5, 2.8, 0.1]} />
            <primitive object={materials.rustedSteel} attach="material" />
          </mesh>

          {/* Dual Industrial Cylindrical Water Cisterns on Steel Cradles */}
          <group position={[-3.5, 6.8, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[2.2, 2.2, 2.8, 16]} />
              <primitive object={materials.stainlessSteel} attach="material" />
            </mesh>
            <mesh position={[0, -1.6, 0]} castShadow>
              <boxGeometry args={[4.8, 0.5, 3.0]} />
              <primitive object={materials.rustedSteel} attach="material" />
            </mesh>
          </group>
          <group position={[3.5, 6.8, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[2.2, 2.2, 2.8, 16]} />
              <primitive object={materials.stainlessSteel} attach="material" />
            </mesh>
            <mesh position={[0, -1.6, 0]} castShadow>
              <boxGeometry args={[4.8, 0.5, 3.0]} />
              <primitive object={materials.rustedSteel} attach="material" />
            </mesh>
          </group>

          {/* 12m Communications Lattice Mast with Red Aviation Warning Beacon */}
          <group position={[4.5, 6.0, 5.0]}>
            <mesh position={[0, 6.0, 0]} castShadow>
              <cylinderGeometry args={[0.08, 0.16, 12.0, 8]} />
              <primitive object={materials.aluminumFrame} attach="material" />
            </mesh>
            {[2.5, 5.5, 8.5].map((sY) => (
              <mesh key={`strut-${sY}`} position={[0, sY, 0]}>
                <boxGeometry args={[1.4, 0.05, 1.4]} />
                <primitive object={materials.aluminumFrame} attach="material" />
              </mesh>
            ))}
            <mesh position={[0, 12.2, 0]}>
              <sphereGeometry args={[0.25, 16, 12]} />
              <meshBasicMaterial color="#ff2211" />
            </mesh>
          </group>
        </group>
      </group>

      {/* =========================================================================
          17. FULLY ENCLOSED BASEMENT SERVICE LEVEL & RECORDS VAULT (Y = -3.5m)
         ========================================================================= */}
      
      <group position={[-10.0, -3.5, 15.0]}>
        {/* Damp Concrete Basement Floor */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[66.0, 46.0]} />
          <primitive object={materials.culvertConcrete} attach="material" />
        </mesh>

        {/* Concrete Basement Perimeter Walls */}
        <mesh position={[0, 2.35, -23.0]} castShadow receiveShadow>
          <boxGeometry args={[66.0, 4.7, 0.4]} />
          <primitive object={materials.culvertConcrete} attach="material" />
        </mesh>
        <mesh position={[0, 2.35, 23.0]} castShadow receiveShadow>
          <boxGeometry args={[66.0, 4.7, 0.4]} />
          <primitive object={materials.culvertConcrete} attach="material" />
        </mesh>
        <mesh position={[-33.0, 2.35, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.4, 4.7, 46.0]} />
          <primitive object={materials.culvertConcrete} attach="material" />
        </mesh>
        <mesh position={[33.0, 2.35, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.4, 4.7, 46.0]} />
          <primitive object={materials.culvertConcrete} attach="material" />
        </mesh>

        {/* Commercial Hotel Kitchen (Stainless Steel Prep Tables & Hoods) */}
        <group position={[-18.0, 0, -8.0]}>
          <mesh position={[0, 0.45, 0]} castShadow>
            <boxGeometry args={[7.5, 0.9, 2.0]} />
            <primitive object={materials.stainlessSteel} attach="material" />
          </mesh>
          <mesh position={[0, 2.4, 0]} castShadow>
            <boxGeometry args={[6.5, 0.9, 1.6]} />
            <primitive object={materials.stainlessSteel} attach="material" />
          </mesh>
          {[-2, 0, 2].map((bx) => (
            <mesh key={`pot-${bx}`} position={[bx, 0.95, 0]} castShadow>
              <cylinderGeometry args={[0.22, 0.22, 0.35, 12]} />
              <primitive object={materials.stainlessSteel} attach="material" />
            </mesh>
          ))}
        </group>

        {/* Industrial Laundry with Cylindrical Washers & Canvas Linen Hampers */}
        <group position={[-18.0, 0, 10.0]}>
          {[-2.4, 0, 2.4].map((wX, i) => (
            <group key={`washer-${i}`} position={[wX, 0, 0]}>
              <mesh position={[0, 0.9, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.8, 0.8, 1.4, 16]} />
                <primitive object={materials.stainlessSteel} attach="material" />
              </mesh>
              <mesh position={[0, 0.9, 0.72]}>
                <cylinderGeometry args={[0.42, 0.42, 0.05, 16]} />
                <primitive object={materials.clearGlass} attach="material" />
              </mesh>
            </group>
          ))}
          {[-1.2, 1.2].map((hx, i) => (
            <mesh key={`hamper-${i}`} position={[hx, 0.45, 2.0]} castShadow>
              <boxGeometry args={[0.8, 0.9, 0.8]} />
              <primitive object={materials.whiteStucco} attach="material" />
            </mesh>
          ))}
        </group>

        {/* Restricted Records Vault with Heavy Steel Blast Door */}
        <group position={[12.0, 0, 0]}>
          <pointLight position={[0, 2.4, 0]} intensity={1.8} distance={12} color="#ffe4b5" />
          <mesh position={[0, 1.6, 0]} castShadow receiveShadow>
            <boxGeometry args={[11.0, 3.2, 9.0]} />
            <primitive object={materials.agedConcrete} attach="material" />
          </mesh>
          <mesh position={[-1.2, 1.4, 4.55]} rotation={[0, 0.85, 0]} castShadow>
            <boxGeometry args={[2.2, 2.6, 0.2]} />
            <primitive object={materials.rustedSteel} attach="material" />
          </mesh>
          <mesh position={[-0.8, 1.4, 4.7]} rotation={[0, 0.85, 0]}>
            <torusGeometry args={[0.2, 0.04, 8, 16]} />
            <primitive object={materials.oxidizedBrass} attach="material" />
          </mesh>
          {[-3.5, 0, 3.5].map((sx) => (
            <group key={`shelf-${sx}`} position={[sx, 0, 0]}>
              <mesh position={[0, 1.2, 0]} castShadow>
                <boxGeometry args={[0.8, 2.4, 5.0]} />
                <primitive object={materials.rustedSteel} attach="material" />
              </mesh>
              {[-1.5, 0, 1.5].map((bz) => (
                <mesh key={`box-${bz}`} position={[0, 1.5, bz]} castShadow>
                  <boxGeometry args={[0.65, 0.35, 0.9]} />
                  <primitive object={materials.archivePaper} attach="material" />
                </mesh>
              ))}
            </group>
          ))}
        </group>
      </group>
    </group>
  );
}
