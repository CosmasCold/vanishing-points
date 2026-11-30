"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import { FalkenruhMaterials } from "./falkenruhMaterials";

/** One tiled row of tall casement windows applied to an exterior face.
 *  A single alpha-tested plate carries the whole row, so a 44 m elevation costs
 *  one draw call instead of ten window assemblies. */
function WindowRow({
  materials,
  x,
  y,
  z,
  width,
  bays,
  rotationY = 0,
}: {
  materials: FalkenruhMaterials;
  x: number;
  y: number;
  z: number;
  width: number;
  bays: number;
  rotationY?: number;
}) {
  const rowMaterial = useMemo(() => {
    const mat = materials.facadeWindow.clone();
    if (mat.map) {
      mat.map = mat.map.clone();
      mat.map.repeat.set(bays, 1);
      mat.map.needsUpdate = true;
    }
    return mat;
  }, [materials, bays]);

  return (
    <group position={[x, y, z]} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0, 0.06]} renderOrder={2}>
        <planeGeometry args={[width, 3.3]} />
        <primitive object={rowMaterial} attach="material" />
      </mesh>
      {/* Cut-stone sill course and relieving lintel band */}
    </group>
  );
}

export interface FalkenruhMainSanatoriumProps {
  materials: FalkenruhMaterials;
}

/**
 * Building A: Grand Main Sanatorium (Das Hauptsanatorium)
 * 
 * Case 02: Falkenruh Sanatorium - The Quiet Ward
 * Real-world inspiration: Beelitz-Heilstätten, Brandenburg
 * 
 * AAA Monumental Architectural Construction:
 * - Monumental yellow Brandenburg clinker brick exterior with red brick headers, cornices, and string courses.
 * - Symmetrical pavilion layout: Central monumental entrance block flanked by West & East patient wings.
 * - Carved limestone entrance portal (Z = 48.0) with arched pediment and paired heavy oak doors.
 * - Double-height Grand Reception Hall (Empfangshalle, Y = 1.2 to 8.5) with ribbed masonry groin vaults.
 * - Axial Grand Imperial Staircase: Flared lower step, central flight climbing to intermediate landing, twin branching upper flights, wrought-iron balusters and turned oak handrail.
 * - High-ceilinged longitudinal patient corridor with authentic wall thicknesses, doors, radiators, and pipework.
 * - Fully furnished Patient Room (Ward 102): Period iron hospital cot, enamel washstand, privacy screen, radiator, tall arched window.
 * - Doctor's Examination Office: Roll-top oak desk, brass lamp, examination daybed, medical cabinet, anatomical lung chart.
 * - Cantilevered 1.OG Open-Air Treatment Balcony (Liegehalle): Weathered timber decking, scrolled bracket trusses, resting chaises for fresh-air sun therapy.
 * - Basement stairwell connection descending to the subterranean Fernwärmetunnel (Y = -3.5m).
 * - Multi-tiered hipped clay tile roof with dormers, clock gable, and verdigris copper spirelet.
 */
export default function FalkenruhMainSanatorium({ materials }: FalkenruhMainSanatoriumProps) {
  // Wing column coordinates for structural framing
  const wingColX = [-48, -36, -24, -12, 12, 24, 36, 48];
  const dormerX = [-42, -30, -18, 18, 30, 42];

  // Hipped roof: eaves follow the 102 x 38 m block exactly, with a ridge running
  // along the long axis. Replaces the oversized four-sided cone that buried the
  // dormers and read as a black pyramid from the approach avenue.
  const roofGeometry = useMemo(() => {
    const h = 6.4;
    const g = new THREE.BufferGeometry();
    const positions: number[] = [];
    const uvs: number[] = [];
    const tri = (a: number[], b: number[], c: number[]) => {
      positions.push(...a, ...b, ...c);
      for (const p of [a, b, c]) uvs.push(p[0] / 4.5, (p[2] + 19) / 4.5);
    };
    const NW = [-51, 0, -19];
    const NE = [51, 0, -19];
    const SE = [51, 0, 19];
    const SW = [-51, 0, 19];
    const RW = [-27, h, 0];
    const RE = [27, h, 0];
    tri(SW, SE, RE); tri(SW, RE, RW); // south slope
    tri(NE, NW, RW); tri(NE, RW, RE); // north slope
    tri(SE, NE, RE);                  // east hip
    tri(NW, SW, RW);                  // west hip
    g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    g.computeVertexNormals();
    return g;
  }, []);

  return (
    <group name="falkenruh-main-sanatorium">
      {/* =========================================================================
          1. FOUNDATION & PLINTH BASE (Rusticated Fieldstone & Dark Clinker Plinth)
         ========================================================================= */}
      {/* Heavy Plinth running Y = 0.0 to 1.2 */}
      <group position={[0, 0.6, 29.0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[102.0, 1.2, 38.0]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>
        {/* Chamfered Limestone Water Table Belt / String Course at Y = 1.2 */}
        <mesh position={[0, 0.62, 0]}>
          <boxGeometry args={[103.0, 0.14, 39.0]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>
      </group>

      {/* =========================================================================
          2. EXTERIOR WALLS (Yellow Brandenburg Brick with Red Brick Decorative Relief)
         ========================================================================= */}
      
      {/* North Exterior Wall (Z = 10.0, Y = 1.2 to 13.2) */}
      <group position={[0, 7.2, 10.0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[100.0, 12.0, 0.8]} />
          <primitive object={materials.yellowBrick} attach="material" />
        </mesh>
        {/* Horizontal Red Brick Accent Bands */}
        {[-3.2, 0.8, 4.8].map((by) => (
          <mesh key={`n-band-${by}`} position={[0, by, 0.42]}>
            <boxGeometry args={[100.2, 0.35, 0.08]} />
            <primitive object={materials.redAccentBrick} attach="material" />
          </mesh>
        ))}
      </group>

      {/* West Exterior Gable End Wall (X = -50.0, Y = 1.2 to 13.2) */}
      <group position={[-50.0, 7.2, 29.0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.8, 12.0, 38.0]} />
          <primitive object={materials.yellowBrick} attach="material" />
        </mesh>
        {/* Stepped Brick Gable Finial */}
        <mesh position={[0, 7.2, 0]}>
          <boxGeometry args={[0.9, 2.4, 20.0]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>
      </group>

      {/* East Exterior Gable End Wall (X = 50.0, Y = 1.2 to 13.2) */}
      <group position={[50.0, 7.2, 29.0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.8, 12.0, 38.0]} />
          <primitive object={materials.yellowBrick} attach="material" />
        </mesh>
        <mesh position={[0, 7.2, 0]}>
          <boxGeometry args={[0.9, 2.4, 20.0]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>
      </group>

      {/* South Exterior Façade - West & East Wing Sections (Y = 1.2 to 13.2, Z = 48.0) */}
      {/* West Wing South Wall */}
      <group position={[-28.0, 7.2, 48.0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[44.0, 12.0, 0.8]} />
          <primitive object={materials.yellowBrick} attach="material" />
        </mesh>
        {/* Horizontal Red Brick Belt Courses */}
        {[-3.2, 0.8, 4.8].map((by) => (
          <mesh key={`sw-band-${by}`} position={[0, by, 0.42]}>
            <boxGeometry args={[44.2, 0.35, 0.08]} />
            <primitive object={materials.redAccentBrick} attach="material" />
          </mesh>
        ))}
      </group>

      {/* East Wing South Wall */}
      <group position={[28.0, 7.2, 48.0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[44.0, 12.0, 0.8]} />
          <primitive object={materials.yellowBrick} attach="material" />
        </mesh>
        {[-3.2, 0.8, 4.8].map((by) => (
          <mesh key={`se-band-${by}`} position={[0, by, 0.42]}>
            <boxGeometry args={[44.2, 0.35, 0.08]} />
            <primitive object={materials.redAccentBrick} attach="material" />
          </mesh>
        ))}
      </group>

      {/* South Elevation Window Bays: two storeys of tall casements behind stone sills,
          matching the regular Beelitz treatment of the patient wings. */}
      <WindowRow materials={materials} x={-28} y={3.05} z={48.44} width={44} bays={8} />
      <WindowRow materials={materials} x={-28} y={7.15} z={48.44} width={44} bays={8} />
      <WindowRow materials={materials} x={28} y={3.05} z={48.44} width={44} bays={8} />
      <WindowRow materials={materials} x={28} y={7.15} z={48.44} width={44} bays={8} />

      {/* North Elevation Window Bays (Z = 10.0) */}
      <WindowRow materials={materials} x={-28} y={3.05} z={9.56} width={44} bays={8} rotationY={Math.PI} />
      <WindowRow materials={materials} x={-28} y={7.15} z={9.56} width={44} bays={8} rotationY={Math.PI} />
      <WindowRow materials={materials} x={28} y={3.05} z={9.56} width={44} bays={8} rotationY={Math.PI} />
      <WindowRow materials={materials} x={28} y={7.15} z={9.56} width={44} bays={8} rotationY={Math.PI} />

      {/* Gable End Window Bays (X = ±50.0) */}
      <WindowRow materials={materials} x={50.44} y={3.05} z={29} width={36} bays={8} rotationY={Math.PI / 2} />
      <WindowRow materials={materials} x={50.44} y={7.15} z={29} width={36} bays={8} rotationY={Math.PI / 2} />
      <WindowRow materials={materials} x={-50.44} y={3.05} z={29} width={36} bays={8} rotationY={-Math.PI / 2} />
      <WindowRow materials={materials} x={-50.44} y={7.15} z={29} width={36} bays={8} rotationY={-Math.PI / 2} />

      {/* Central Entrance Pavilion South Wall (Framing the Monumental Portal, X in [-6, 6]) */}
      <group position={[-5.2, 7.2, 48.0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[2.4, 12.0, 0.8]} />
          <primitive object={materials.yellowBrick} attach="material" />
        </mesh>
      </group>
      <group position={[5.2, 7.2, 48.0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[2.4, 12.0, 0.8]} />
          <primitive object={materials.yellowBrick} attach="material" />
        </mesh>
      </group>
      {/* Portal Header Lintel Wall (Y = 5.2 to 13.2 above the entrance doors) */}
      <group position={[0, 9.2, 48.0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[8.0, 8.0, 0.8]} />
          <primitive object={materials.yellowBrick} attach="material" />
        </mesh>
      </group>

      {/* =========================================================================
          3. MONUMENTAL ENTRANCE PORTAL & TIMBER DOORS (Z = 48.0, X = 0)
         ========================================================================= */}
      <group position={[0, 1.2, 48.4]}>
        {/* Weathered entrance steps and threshold */}
        {[0, 1, 2].map((s) => (
          <mesh key={`portal-step-${s}`} position={[0, -0.52 + s * 0.11, 0.55 + s * 0.26]} receiveShadow castShadow>
            <boxGeometry args={[6.4 - s * 0.3, 0.16, 1.5 - s * 0.22]} />
            <primitive object={materials.weatheredLimestone} attach="material" />
          </mesh>
        ))}

        {/* Carved Limestone Entrance Archway Jambs & Pediment */}
        <mesh position={[-2.4, 2.0, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.7, 4.0, 0.5]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>
        <mesh position={[2.4, 2.0, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.7, 4.0, 0.5]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>
        {/* Segmental Arch Header & Carved Keystones */}
        <mesh position={[0, 4.2, 0]} castShadow receiveShadow>
          <boxGeometry args={[5.5, 0.6, 0.55]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>
        {/* Stone soffit and stepped keystone give the opening real depth */}
        <mesh position={[0, 3.92, -0.15]} castShadow>
          <boxGeometry args={[4.6, 0.22, 0.9]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>
        <mesh position={[0, 4.5, 0.06]} castShadow>
          <boxGeometry args={[0.6, 0.9, 0.62]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>
        {/* Shallow pediment cap */}
        <mesh position={[0, 5.55, 0.02]} rotation={[0, Math.PI / 4, 0]} scale={[1, 1, 0.22]} castShadow>
          <coneGeometry args={[3.5, 1.35, 4]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>
        {/* Historic German Inscription Cartouche */}
        <mesh position={[0, 4.8, 0.05]}>
          <boxGeometry args={[4.2, 0.55, 0.15]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>

        {/* Heavy Paired Panelled Oak Entrance Doors (Ajar for Exploration) */}
        {/* Left Door */}
        <mesh position={[-1.1, 1.8, -0.2]} rotation={[0, 0.45, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.9, 3.6, 0.12]} />
          <primitive object={materials.herringboneParquet} attach="material" />
        </mesh>
        {/* Right Door */}
        <mesh position={[1.1, 1.8, -0.2]} rotation={[0, -0.55, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.9, 3.6, 0.12]} />
          <primitive object={materials.herringboneParquet} attach="material" />
        </mesh>
        {/* Wrought Iron Door Pull Handles & Brass Escutcheon */}
        <mesh position={[-0.35, 1.7, -0.1]}>
          <boxGeometry args={[0.08, 0.35, 0.08]} />
          <primitive object={materials.vintageBrass} attach="material" />
        </mesh>
        <mesh position={[0.35, 1.7, -0.1]}>
          <boxGeometry args={[0.08, 0.35, 0.08]} />
          <primitive object={materials.vintageBrass} attach="material" />
        </mesh>
        {/* Arched Fanlight Transom Glazing above doors */}
        <mesh position={[0, 3.8, -0.15]}>
          <planeGeometry args={[3.8, 0.8]} />
          <primitive object={materials.clinicalGlass} attach="material" />
        </mesh>

        {/* Plank joints, iron strap hinges and ring pulls on the oak leaves */}
        {([-1.1, 1.1] as const).map((leafX, i) => (
          <group key={`leaf-detail-${i}`} position={[leafX, 1.8, -0.12]} rotation={[0, i === 0 ? 0.45 : -0.55, 0]}>
            {[-0.55, 0, 0.55].map((px) => (
              <mesh key={`plank-${px}`} position={[px, 0, 0.03]}>
                <boxGeometry args={[0.035, 3.45, 0.02]} />
                <primitive object={materials.scotsPineBark} attach="material" />
              </mesh>
            ))}
            {[-0.95, 0.95].map((py) => (
              <mesh key={`strap-${py}`} position={[0, py, 0.08]}>
                <boxGeometry args={[1.75, 0.09, 0.03]} />
                <primitive object={materials.castIron} attach="material" />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {/* =========================================================================
          4. MONUMENTAL ENTRANCE HALL (EMPFANGSHALLE, Y = 1.2 to 8.5)
         ========================================================================= */}
      {/* Terrazzo Floor with Mosaic Inlay */}
      <group position={[0, 1.21, 38.0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[24.0, 18.0]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>
        {/* Decorative Mosaic Border Ring */}
        <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[5.2, 5.6, 32]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>
      </group>

      {/* Double-Height Ribbed Groin Vault Arches & Columns */}
      {[-8.0, 8.0].map((colX) =>
        [32.0, 44.0].map((colZ) => (
          <group key={`hall-col-${colX}-${colZ}`} position={[colX, 4.8, colZ]}>
            {/* Square Brick Pier with Limestone Base and Capital */}
            <mesh position={[0, -3.2, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.1, 0.6, 1.1]} />
              <primitive object={materials.weatheredLimestone} attach="material" />
            </mesh>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[0.85, 5.8, 0.85]} />
              <primitive object={materials.yellowBrick} attach="material" />
            </mesh>
            <mesh position={[0, 3.2, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.15, 0.6, 1.15]} />
              <primitive object={materials.weatheredLimestone} attach="material" />
            </mesh>
          </group>
        ))
      )}

      {/* Ribbed Vault Diagonal Groin Arches */}
      <group position={[0, 8.2, 38.0]}>
        <mesh castShadow>
          <boxGeometry args={[20.0, 0.45, 0.5]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>
        <mesh position={[0, 0, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
          <boxGeometry args={[16.0, 0.45, 0.5]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>
        {/* High Ceiling Plaster Vault Webbing (faces down into the hall) */}
        <mesh position={[0, 0.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[22.0, 18.0]} />
          <primitive object={materials.agedPlaster} attach="material" />
        </mesh>
        {/* Transverse plaster vault ribs and a central boss */}
        {[32.0, 38.0, 44.0].map((rz) => (
          <mesh key={`vault-rib-${rz}`} position={[0, -0.05, rz - 38.0]} castShadow>
            <boxGeometry args={[20.0, 0.3, 0.42]} />
            <primitive object={materials.agedPlaster} attach="material" />
          </mesh>
        ))}
        <mesh position={[0, -0.2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.4, 24]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>

        {/* Tiered wrought-iron chandelier: chain, brass hoop, candle cups and
            warm flames. Previously a bare oversized ring that bloomed out. */}
        <group position={[0, -3.35, 0]}>
          <mesh position={[0, 1.2, 0]}>
            <cylinderGeometry args={[0.018, 0.018, 2.4]} />
            <primitive object={materials.castIron} attach="material" />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.62, 0.035, 8, 24]} />
            <primitive object={materials.vintageBrass} attach="material" />
          </mesh>
          {Array.from({ length: 8 }).map((_, ci) => {
            const a = (ci / 8) * Math.PI * 2;
            const cx = Math.cos(a) * 0.62;
            const cz = Math.sin(a) * 0.62;
            return (
              <group key={`candle-${ci}`} position={[cx, 0, cz]}>
                <mesh position={[0, 0.11, 0]}>
                  <cylinderGeometry args={[0.035, 0.045, 0.22, 8]} />
                  <primitive object={materials.medicalEnamel} attach="material" />
                </mesh>
                <mesh position={[0, 0.26, 0]}>
                  <sphereGeometry args={[0.045, 8, 6]} />
                  <meshBasicMaterial color="#ffd9a0" />
                </mesh>
              </group>
            );
          })}
          <mesh position={[0, -0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.2, 0.02, 6, 16]} />
            <primitive object={materials.castIron} attach="material" />
          </mesh>
        </group>
      </group>

      {/* =========================================================================
          5. MONUMENTAL IMPERIAL GRAND STAIRCASE (X = 0, Z in [24.0, 37.0])
         ========================================================================= */}
      <group position={[0, 0, 0]}>
        {/* Lower Central Flight: 16 Limestone Steps climbing from Z = 37.0 (Y = 1.2) to Z = 27.0 (Y = 3.2) */}
        {Array.from({ length: 16 }).map((_, stepIdx) => {
          const t = stepIdx / 15;
          const stepZ = 37.0 - t * 10.0;
          const stepY = 1.2 + t * 2.0;
          const stepW = 4.4 + (1 - t) * 0.8; // Flared lower treads
          return (
            <mesh key={`stair-low-${stepIdx}`} position={[0, stepY - 0.06, stepZ]} castShadow receiveShadow>
              <boxGeometry args={[stepW, 0.14, 0.7]} />
              <primitive object={materials.weatheredLimestone} attach="material" />
            </mesh>
          );
        })}

        {/* Intermediate Landing at Y = 3.2 (X in [-5.0, 5.0], Z in [24.0, 27.0]) */}
        <mesh position={[0, 3.14, 25.5]} receiveShadow>
          <boxGeometry args={[10.2, 0.22, 3.2]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>

        {/* Monumental Arched North Stained-Glass Window above the Landing (Z = 24.0, Y = 3.5 to 8.5) */}
        <group position={[0, 5.8, 24.1]}>
          {/* Stone frame rather than a solid block, so the glazing is visible */}
          {[-1.95, 1.95].map((jx) => (
            <mesh key={`win-jamb-${jx}`} position={[jx, 0, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.4, 5.0, 0.34]} />
              <primitive object={materials.weatheredLimestone} attach="material" />
            </mesh>
          ))}
          <mesh position={[0, 2.35, 0]} castShadow receiveShadow>
            <boxGeometry args={[4.3, 0.55, 0.34]} />
            <primitive object={materials.weatheredLimestone} attach="material" />
          </mesh>
          <mesh position={[0, -2.4, 0]} castShadow receiveShadow>
            <boxGeometry args={[4.3, 0.3, 0.42]} />
            <primitive object={materials.weatheredLimestone} attach="material" />
          </mesh>
          {/* Leaded Stained Glass Panes with Forest Green and Amber Tints */}
          <mesh position={[0, 0, -0.04]}>
            <planeGeometry args={[3.5, 4.5]} />
            <primitive object={materials.stainedGlass} attach="material" />
          </mesh>
          {/* Cast Iron Window Mullion Grid */}
          {[-1.2, 0, 1.2].map((wx) => (
            <mesh key={`win-mul-${wx}`} position={[wx, 0, 0.02]}>
              <boxGeometry args={[0.06, 4.5, 0.04]} />
              <primitive object={materials.castIron} attach="material" />
            </mesh>
          ))}
          {[-1.5, 0, 1.5].map((wy) => (
            <mesh key={`win-transom-${wy}`} position={[0, wy, 0.02]}>
              <boxGeometry args={[3.5, 0.06, 0.04]} />
              <primitive object={materials.castIron} attach="material" />
            </mesh>
          ))}
        </group>

        {/* Branching Upper Flights: land on the 1.OG gallery beyond the hall void */}
        {Array.from({ length: 16 }).map((_, stepIdx) => {
          const t = stepIdx / 15;
          const stepX = -3.0 - t * 9.4;
          const stepY = 3.2 + t * 2.0;
          return (
            <mesh key={`stair-w-${stepIdx}`} position={[stepX, stepY - 0.06, 25.5]} castShadow receiveShadow>
              <boxGeometry args={[0.7, 0.16, 2.6]} />
              <primitive object={materials.weatheredLimestone} attach="material" />
            </mesh>
          );
        })}
        {Array.from({ length: 16 }).map((_, stepIdx) => {
          const t = stepIdx / 15;
          const stepX = 3.0 + t * 9.4;
          const stepY = 3.2 + t * 2.0;
          return (
            <mesh key={`stair-e-${stepIdx}`} position={[stepX, stepY - 0.06, 25.5]} castShadow receiveShadow>
              <boxGeometry args={[0.7, 0.16, 2.6]} />
              <primitive object={materials.weatheredLimestone} attach="material" />
            </mesh>
          );
        })}

        {/* Enclosed stringers under the twin upper flights */}
        {[-5.5, 5.5].map((sx) => (
                      <mesh key={`upper-stringer-${sx}`} position={[sx * 1.4, 4.05, 25.5]} rotation={[0, 0, sx > 0 ? 0.21 : -0.21]} castShadow receiveShadow>
            <boxGeometry args={[9.8, 0.28, 2.7]} />
            <primitive object={materials.weatheredLimestone} attach="material" />
          </mesh>
        ))}

        {/* Wrought Iron Balustrades: open palisade of balusters under a polished
            oak handrail, following the lower flight. */}
        {[-2.45, 2.45].map((bx) => (
          <group key={`balustrade-${bx}`}>
            {Array.from({ length: 27 }).map((_, bi) => {
              const t = bi / 26;
              const bz = 27.2 + t * 9.6;
              const by = 1.35 + (1 - t) * 2.0;
              return (
                <mesh key={`baluster-${bi}`} position={[bx, by + 0.35, bz]} castShadow>
                  <boxGeometry args={[0.035, 0.85, 0.035]} />
                  <primitive object={materials.castIron} attach="material" />
                </mesh>
              );
            })}
            <mesh position={[bx, 2.95, 32.0]} rotation={[0.203, 0, 0]} castShadow>
              <boxGeometry args={[0.13, 0.09, 10.2]} />
              <primitive object={materials.herringboneParquet} attach="material" />
            </mesh>
            <mesh position={[bx, 1.44, 27.3]} castShadow>
              <boxGeometry args={[0.16, 1.0, 0.16]} />
              <primitive object={materials.castIron} attach="material" />
            </mesh>
          </group>
        ))}
      </group>

      {/* =========================================================================
          6. LONGITUDINAL MEDICAL CORRIDORS (GROUND FLOOR Y = 1.2 & 1.OG Y = 5.2)
         ========================================================================= */}
      {/* Ground Floor Corridor Floor (Z in [24.0, 28.5], X in [-48.0, 48.0]) */}
      <mesh position={[0, 1.205, 26.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[96.0, 4.5]} />
        <primitive object={materials.weatheredLimestone} attach="material" />
      </mesh>

      {/* Upper Floor (1.OG) Slab, opened over the double-height hall so the
          vault stays visible and the gallery reads as a gallery. */}
      <mesh position={[-30.5, 5.14, 29.0]} receiveShadow>
        <boxGeometry args={[37.0, 0.28, 36.0]} />
        <primitive object={materials.agedPlaster} attach="material" />
      </mesh>
      <mesh position={[30.5, 5.14, 29.0]} receiveShadow>
        <boxGeometry args={[37.0, 0.28, 36.0]} />
        <primitive object={materials.agedPlaster} attach="material" />
      </mesh>
      <mesh position={[0, 5.14, 17.0]} receiveShadow>
        <boxGeometry args={[24.0, 0.28, 14.0]} />
        <primitive object={materials.agedPlaster} attach="material" />
      </mesh>
      {/* 2.OG Slab (Y = 9.2) */}
      <mesh position={[0, 9.14, 29.0]} receiveShadow>
        <boxGeometry args={[98.0, 0.28, 36.0]} />
        <primitive object={materials.agedPlaster} attach="material" />
      </mesh>
      {/* Attic Slab (Y = 13.2) */}
      <mesh position={[0, 13.14, 29.0]} receiveShadow>
        <boxGeometry args={[98.0, 0.28, 36.0]} />
        <primitive object={materials.agedPlaster} attach="material" />
      </mesh>

      {/* Corridor Partition Walls with Doorways */}
      {/* South Wall of Corridor (Z = 28.5) */}
      <group position={[-28.0, 3.2, 28.5]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[40.0, 3.8, 0.4]} />
          <primitive object={materials.agedPlaster} attach="material" />
        </mesh>
        {/* Doorway Cutout into Patient Room 102 (X = -30.0) */}
        <mesh position={[-2.0, -0.6, 0]}>
          <boxGeometry args={[1.4, 2.6, 0.45]} />
          <primitive object={materials.herringboneParquet} attach="material" />
        </mesh>
      </group>
      <group position={[28.0, 3.2, 28.5]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[40.0, 3.8, 0.4]} />
          <primitive object={materials.agedPlaster} attach="material" />
        </mesh>
        {/* Doorway Cutout into Doctor Office (X = 30.0) */}
        <mesh position={[2.0, -0.6, 0]}>
          <boxGeometry args={[1.4, 2.6, 0.45]} />
          <primitive object={materials.herringboneParquet} attach="material" />
        </mesh>
      </group>

      {/* Cast Iron Hospital Radiators along Corridor Walls */}
      {[-38, -20, 20, 38].map((rx) => (
        <group key={`rad-${rx}`} position={[rx, 1.8, 24.4]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[1.4, 0.9, 0.25]} />
            <primitive object={materials.castIron} attach="material" />
          </mesh>
          {/* Vertical steam valve & connecting pipes */}
          <mesh position={[0.72, 0.2, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 1.2]} />
            <primitive object={materials.vintageBrass} attach="material" />
          </mesh>
        </group>
      ))}

      {/* =========================================================================
          7. FURNISHED PATIENT ROOM: WARD 102 (West Wing, X in [-36, -24], Z in [29, 42])
         ========================================================================= */}
      <group position={[-30.0, 1.2, 35.5]}>
        {/* Herringbone Oak Parquet Floor */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[11.5, 12.0]} />
          <primitive object={materials.herringboneParquet} attach="material" />
        </mesh>

        {/* 1. Period Hospital Iron Bed Cot (Bettgestell) */}
        <group position={[-3.2, 0, 1.8]}>
          {/* Tubular Headboard with Arched Rail */}
          <mesh position={[0, 0.7, -1.1]} castShadow>
            <boxGeometry args={[1.1, 1.2, 0.06]} />
            <primitive object={materials.castIron} attach="material" />
          </mesh>
          {/* Footboard */}
          <mesh position={[0, 0.5, 1.1]} castShadow>
            <boxGeometry args={[1.1, 0.8, 0.06]} />
            <primitive object={materials.castIron} attach="material" />
          </mesh>
          {/* Bed Frame & White Enamel Mattress */}
          <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.05, 0.22, 2.1]} />
            <primitive object={materials.medicalEnamel} attach="material" />
          </mesh>
          {/* Folded Wool Blanket */}
          <mesh position={[0, 0.58, 0.4]}>
            <boxGeometry args={[0.95, 0.08, 1.2]} />
            <primitive object={materials.greenGlazedBrick} attach="material" />
          </mesh>
        </group>

        {/* 2. White Enamel Bedside Cabinet & Chart Table */}
        <group position={[-1.8, 0, 2.0]}>
          <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.45, 0.75, 0.45]} />
            <primitive object={materials.medicalEnamel} attach="material" />
          </mesh>
          {/* Clinical Patient Temperature Chart Board */}
          <mesh position={[0, 0.8, 0]}>
            <boxGeometry args={[0.3, 0.02, 0.22]} />
            <primitive object={materials.herringboneParquet} attach="material" />
          </mesh>
        </group>

        {/* 3. Freestanding Tri-Fold Clinical Privacy Screen */}
        <group position={[-0.2, 0, 1.0]} rotation={[0, 0.35, 0]}>
          <mesh position={[0, 0.9, 0]} castShadow>
            <boxGeometry args={[1.6, 1.7, 0.05]} />
            <primitive object={materials.agedPlaster} attach="material" />
          </mesh>
          <mesh position={[0, 0.9, 0]}>
            <boxGeometry args={[1.65, 1.75, 0.03]} />
            <primitive object={materials.medicalEnamel} attach="material" />
          </mesh>
        </group>

        {/* 4. White Porcelain Washstand & Brass Basin */}
        <group position={[4.2, 0, -2.5]}>
          <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.9, 0.85, 0.6]} />
            <primitive object={materials.medicalEnamel} attach="material" />
          </mesh>
          {/* Ceramic Basin */}
          <mesh position={[0, 0.88, 0]}>
            <cylinderGeometry args={[0.22, 0.16, 0.14, 16]} />
            <primitive object={materials.clinicalWhiteTile} attach="material" />
          </mesh>
          {/* Brass Goose-Neck Faucet */}
          <mesh position={[0, 1.05, -0.15]}>
            <cylinderGeometry args={[0.015, 0.015, 0.25]} />
            <primitive object={materials.vintageBrass} attach="material" />
          </mesh>
          {/* Beveled Oval Vanity Mirror */}
          <mesh position={[0, 1.6, -0.28]}>
            <planeGeometry args={[0.6, 0.85]} />
            <primitive object={materials.clinicalGlass} attach="material" />
          </mesh>
        </group>

        {/* 5. Tall Arched South Window looking out into Brandenburg Pine Forest */}
        <group position={[0, 1.8, 5.9]}>
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[2.2, 3.2, 0.2]} />
            <primitive object={materials.weatheredLimestone} attach="material" />
          </mesh>
          <mesh position={[0, 0, 0.05]}>
            <planeGeometry args={[1.9, 2.8]} />
            <primitive object={materials.clinicalGlass} attach="material" />
          </mesh>
          {/* Cast Iron Window Frame Grid */}
          <mesh position={[0, 0, 0.06]}>
            <boxGeometry args={[0.04, 2.8, 0.04]} />
            <primitive object={materials.castIron} attach="material" />
          </mesh>
          {/* Radiator below window */}
          <mesh position={[0, -1.2, -0.3]} castShadow>
            <boxGeometry args={[1.5, 0.8, 0.25]} />
            <primitive object={materials.castIron} attach="material" />
          </mesh>
        </group>
      </group>

      {/* =========================================================================
          8. DOCTOR'S EXAMINATION OFFICE (East Wing, X in [24, 36], Z in [29, 42])
         ========================================================================= */}
      <group position={[30.0, 1.2, 35.5]}>
        {/* Polished Parquet Floor */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[11.5, 12.0]} />
          <primitive object={materials.herringboneParquet} attach="material" />
        </mesh>

        {/* 1. Roll-Top Dark Oak Doctor's Desk */}
        <group position={[2.5, 0, -1.5]}>
          <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.8, 0.82, 0.95]} />
            <primitive object={materials.herringboneParquet} attach="material" />
          </mesh>
          <mesh position={[0, 0.95, -0.2]}>
            <boxGeometry args={[1.75, 0.35, 0.5]} />
            <primitive object={materials.herringboneParquet} attach="material" />
          </mesh>
          {/* Vintage Green Glass Banker's Lamp */}
          <mesh position={[0.5, 0.92, -0.1]}>
            <cylinderGeometry args={[0.04, 0.06, 0.12]} />
            <primitive object={materials.vintageBrass} attach="material" />
          </mesh>
          <mesh position={[0.5, 1.05, -0.1]}>
            <boxGeometry args={[0.22, 0.08, 0.12]} />
            <primitive object={materials.greenGlazedBrick} attach="material" />
          </mesh>
        </group>

        {/* 2. Leatherette Examination Daybed */}
        <group position={[-2.8, 0, 1.5]}>
          <mesh position={[0, 0.32, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.85, 0.6, 2.0]} />
            <primitive object={materials.castIron} attach="material" />
          </mesh>
          <mesh position={[0, 0.65, 0]}>
            <boxGeometry args={[0.8, 0.1, 1.95]} />
            <primitive object={materials.castIron} attach="material" />
          </mesh>
          <mesh position={[0, 0.75, -0.7]}>
            <boxGeometry args={[0.75, 0.14, 0.45]} />
            <primitive object={materials.castIron} attach="material" />
          </mesh>
        </group>

        {/* 3. Glass-Fronted Clinical Apothecary & Medicine Cabinet */}
        <group position={[-4.5, 0, -2.5]}>
          <mesh position={[0, 1.1, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.4, 2.1, 0.45]} />
            <primitive object={materials.medicalEnamel} attach="material" />
          </mesh>
          {/* Glass Doors & Shelving */}
          <mesh position={[0, 1.1, 0.23]}>
            <planeGeometry args={[1.25, 1.9]} />
            <primitive object={materials.clinicalGlass} attach="material" />
          </mesh>
        </group>

        {/* 4. Wall-Mounted Anatomical Chart (Human Respiratory System) */}
        <mesh position={[0, 1.9, -5.8]}>
          <planeGeometry args={[1.1, 1.6]} />
          <primitive object={materials.stainedGlass} attach="material" />
        </mesh>
      </group>

      {/* =========================================================================
          9. OPEN-AIR FRESH-AIR TREATMENT BALCONY (LIEGEHALLE, 1.OG Y = 5.2)
         ========================================================================= */}
      {/* South-Facing Cantilevered Timber Balcony Terrace (X in [-46, -16], Z in [48.0, 52.5]) */}
      <group position={[-31.0, 5.2, 50.2]}>
        {/* Timber Plank Decking */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[29.0, 4.4]} />
          <primitive object={materials.herringboneParquet} attach="material" />
        </mesh>
        {/* Structural Timber Cantilever Brackets beneath Balcony */}
        {[-12, -6, 0, 6, 12].map((bx) => (
          <mesh key={`liege-brk-${bx}`} position={[bx, -0.6, -1.0]} castShadow>
            <boxGeometry args={[0.3, 1.2, 2.2]} />
            <primitive object={materials.herringboneParquet} attach="material" />
          </mesh>
        ))}
        {/* Decorative Scrolled Timber Guardrail / Balustrade */}
        <mesh position={[0, 0.55, 2.1]} castShadow>
          <boxGeometry args={[29.0, 1.1, 0.12]} />
          <primitive object={materials.herringboneParquet} attach="material" />
        </mesh>
        <mesh position={[-14.4, 0.55, 0]}>
          <boxGeometry args={[0.12, 1.1, 4.3]} />
          <primitive object={materials.herringboneParquet} attach="material" />
        </mesh>
        <mesh position={[14.4, 0.55, 0]}>
          <boxGeometry args={[0.12, 1.1, 4.3]} />
          <primitive object={materials.herringboneParquet} attach="material" />
        </mesh>

        {/* Historic Sanatorium Reclining Chaises (Liegestühle) for Fresh-Air Therapy */}
        {[-9, -3, 3, 9].map((cx) => (
          <group key={`chaise-${cx}`} position={[cx, 0.35, 0.2]} rotation={[0, 0.1, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[0.75, 0.22, 1.8]} />
              <primitive object={materials.herringboneParquet} attach="material" />
            </mesh>
            <mesh position={[0, 0.35, -0.65]} rotation={[-0.45, 0, 0]} castShadow>
              <boxGeometry args={[0.75, 0.12, 0.7]} />
              <primitive object={materials.herringboneParquet} attach="material" />
            </mesh>
          </group>
        ))}
      </group>

      {/* =========================================================================
          10. BASEMENT STAIRS TO FERNWÄRMETUNNEL (X = -12.0, Z in [18.0, 24.0])
         ========================================================================= */}
      <group position={[-12.0, 0, 21.0]}>
        {/* Stone Service Stairs descending Y = 1.2 down to Y = -3.5 */}
        {Array.from({ length: 18 }).map((_, stepIdx) => {
          const t = stepIdx / 17;
          const stepZ = 24.0 - t * 5.0;
          const stepY = 1.2 - t * 4.7;
          return (
            <mesh key={`base-step-${stepIdx}`} position={[0, stepY, stepZ]} castShadow receiveShadow>
              <boxGeometry args={[1.8, 0.25, 0.35]} />
              <primitive object={materials.weatheredLimestone} attach="material" />
            </mesh>
          );
        })}
        {/* Tunnel Entry Archway at Y = -3.5 */}
        <mesh position={[0, -2.1, 18.0]}>
          <boxGeometry args={[2.2, 2.8, 0.4]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>
      </group>

      {/* =========================================================================
          11. HIPPED CLAY TILE ROOF, GABLES, CLOCK TOWER & COPPER SPIRELET
         ========================================================================= */}
      {/* Main Hipped Roof Structure (Eaves Y = 13.2, Ridge Y = 19.6) */}
      <group position={[0, 13.2, 29.0]}>
        <mesh geometry={roofGeometry} castShadow receiveShadow>
          <primitive object={materials.clayRoofTile} attach="material" />
        </mesh>

        {/* Ridge capping and hip irons */}
        <mesh position={[0, 6.42, 0]} castShadow>
          <boxGeometry args={[54.6, 0.34, 0.8]} />
          <primitive object={materials.clayRoofTile} attach="material" />
        </mesh>
        {[-27, 27].map((rx) => (
          <mesh key={`hip-${rx}`} position={[rx * 0.5, 3.2, 0]} rotation={[0, 0, rx > 0 ? -0.24 : 0.24]}>
            <boxGeometry args={[31.0, 0.3, 0.62]} />
            <primitive object={materials.clayRoofTile} attach="material" />
          </mesh>
        ))}

        {/* Weathered eaves fascia, gutters and downpipes break the silhouette */}
        {[-19.4, 19.4].map((ez) => (
          <mesh key={`fascia-${ez}`} position={[0, -0.12, ez]} castShadow>
            <boxGeometry args={[103.0, 0.34, 0.24]} />
            <primitive object={materials.scotsPineBark} attach="material" />
          </mesh>
        ))}
        {[-19.55, 19.55].map((ez) => (
          <mesh key={`gutter-${ez}`} position={[0, 0.06, ez]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.13, 0.13, 102.0, 10, 1, true]} />
            <primitive object={materials.rustedSteel} attach="material" />
          </mesh>
        ))}
        {[-49, -17, 17, 49].map((dx) => (
          <mesh key={`downpipe-${dx}`} position={[dx, -7.0, 19.5]} castShadow>
            <cylinderGeometry args={[0.09, 0.09, 13.0, 8]} />
            <primitive object={materials.rustedSteel} attach="material" />
          </mesh>
        ))}

        {/* Brick chimney stacks on the ridge line */}
        {[-20, 20].map((cx) => (
          <group key={`chimney-${cx}`} position={[cx, 5.2, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[1.5, 4.2, 1.5]} />
              <primitive object={materials.redAccentBrick} attach="material" />
            </mesh>
            <mesh position={[0, 2.25, 0]} castShadow>
              <boxGeometry args={[1.85, 0.24, 1.85]} />
              <primitive object={materials.weatheredLimestone} attach="material" />
            </mesh>
            <mesh position={[0, 2.6, 0]} castShadow>
              <cylinderGeometry args={[0.3, 0.3, 0.8, 8]} />
              <primitive object={materials.castIron} attach="material" />
            </mesh>
          </group>
        ))}
      </group>

      {/* Roof Dormers with Arched Windows */}
      {dormerX.map((dx) => (
        <group key={`dormer-${dx}`} position={[dx, 15.2, 44.5]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[2.2, 2.4, 2.5]} />
            <primitive object={materials.yellowBrick} attach="material" />
          </mesh>
          <mesh position={[0, 0.2, 1.26]}>
            <planeGeometry args={[1.4, 1.8]} />
            <primitive object={materials.clinicalGlass} attach="material" />
          </mesh>
          {/* Copper Dormer Hood */}
          <mesh position={[0, 1.35, 0]}>
            <boxGeometry args={[2.4, 0.3, 2.7]} />
            <primitive object={materials.verdigrisCopper} attach="material" />
          </mesh>
        </group>
      ))}

      {/* Central Monumental Clock Gable & Spirelet (X = 0, Y = 13.2 to 24.0, Z = 47.0) */}
      <group position={[0, 17.5, 47.0]}>
        {/* Stepped Brick Clock Gable, framed with limestone quoins and cornice so it
            reads as masonry rising out of the roof rather than a flat billboard. */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[7.6, 6.4, 1.4]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>
        {[-3.55, 3.55].map((qx) => (
          <mesh key={`quoin-${qx}`} position={[qx, 0, 0.78]} castShadow>
            <boxGeometry args={[0.5, 6.2, 0.18]} />
            <primitive object={materials.weatheredLimestone} attach="material" />
          </mesh>
        ))}
        <mesh position={[0, 3.35, 0.1]} castShadow>
          <boxGeometry args={[8.2, 0.42, 1.75]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>
        {/* Narrow louvred bell opening under the dial */}
        <mesh position={[0, -1.9, 0.72]}>
          <planeGeometry args={[1.5, 1.7]} />
          <primitive object={materials.windowVoid} attach="material" />
        </mesh>
        {[-0.4, 0, 0.4].map((lx) => (
          <mesh key={`louvre-${lx}`} position={[lx, -1.9, 0.76]}>
            <boxGeometry args={[0.1, 1.7, 0.06]} />
            <primitive object={materials.weatheredLimestone} attach="material" />
          </mesh>
        ))}
        {/* Historic Sanatorium Dial Clock (face must be rotated upright to +Z) */}
        <mesh position={[0, 1.8, 0.66]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[1.15, 1.15, 0.1, 28]} />
          <primitive object={materials.medicalEnamel} attach="material" />
        </mesh>
        <mesh position={[0, 1.8, 0.72]}>
          <ringGeometry args={[1.02, 1.15, 28]} />
          <primitive object={materials.castIron} attach="material" />
        </mesh>
        {/* Hour and minute hands set at ten past four */}
        <mesh position={[0.02, 1.72, 0.74]} rotation={[0, 0, -0.52]}>
          <boxGeometry args={[0.07, 0.72, 0.03]} />
          <primitive object={materials.castIron} attach="material" />
        </mesh>
        <mesh position={[0.24, 1.9, 0.74]} rotation={[0, 0, -0.05]}>
          <boxGeometry args={[0.06, 0.95, 0.03]} />
          <primitive object={materials.castIron} attach="material" />
        </mesh>
        {/* Verdigris Copper Octagonal Bell Turret & Spirelet (Y = 21.0 to 26.5) */}
        <mesh position={[0, 5.2, 0]} castShadow>
          <cylinderGeometry args={[1.2, 1.8, 3.5, 8]} />
          <primitive object={materials.verdigrisCopper} attach="material" />
        </mesh>
        <mesh position={[0, 8.2, 0]} castShadow>
          <coneGeometry args={[1.1, 3.5, 8]} />
          <primitive object={materials.verdigrisCopper} attach="material" />
        </mesh>
        {/* Ornamental Wrought Iron Weather Vane */}
        <mesh position={[0, 10.2, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 1.4]} />
          <primitive object={materials.castIron} attach="material" />
        </mesh>
      </group>
    </group>
  );
}
