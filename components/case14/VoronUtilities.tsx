"use client";

import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { VoronMaterials } from "./voronMaterials";
import { VoronBoxes, VoronCylinders, B, C } from "./VoronBatched";
import { VORON_LAMP_POSITION } from "./voronLayout";

/** Painted enamel site sign, drawn once on a canvas. */
function signTexture(title: string, sub: string): THREE.Texture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#d6d2c2";
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = "#35513f";
  ctx.fillRect(0, 0, 512, 26);
  ctx.fillRect(0, 230, 512, 26);
  ctx.fillStyle = "#243027";
  ctx.font = "bold 58px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(title, 256, 118);
  ctx.font = "22px monospace";
  ctx.fillText(sub, 256, 166);
  ctx.strokeStyle = "rgba(60,70,58,0.6)";
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 240);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildYard() {
  const concrete: B[] = [];
  const steel: B[] = [];
  const machine: B[] = [];
  const cylinders: C[] = [];

  // The former duplicate transformer yard lived here. The consolidated P-1
  // switchyard is authored in VoronSubstationYard; this utility pass now owns
  // only generator, pump, fuel, lighting and site-service infrastructure.

  // Elevated pipe rack from the pump house to the generator hall.
  for (let x = 120; x <= 172; x += 6.5) {
    steel.push([x, 2.6, 8, 0.26, 5.2, 0.26]);
    steel.push([x, 5.1, 8, 0.26, 0.18, 2.2]);
  }
  cylinders.push([146, 5.0, 7.5, 0.28, 54, 0, 0, Math.PI / 2]);
  cylinders.push([146, 5.55, 7.9, 0.2, 54, 0, 0, Math.PI / 2]);
  cylinders.push([146, 4.45, 8.3, 0.16, 54, 0, 0, Math.PI / 2]);
  for (let x = 122; x <= 170; x += 6.5) {
    cylinders.push([x, 5.0, 7.5, 0.31, 0.4, 0, 0, Math.PI / 2]);
  }

  // Settling tank on legs.
  for (const [dx, dz] of [[-3.6, -3.6], [3.6, -3.6], [3.6, 3.6], [-3.6, 3.6]] as const) {
    steel.push([168 + dx, 3.0, 12 + dz, 0.3, 6.0, 0.3]);
  }
  cylinders.push([168, 8.2, 12, 5.2, 4.4, 0, 0, 0]);
  cylinders.push([168, 10.5, 12, 5.4, 0.3, 0, 0, 0]);
  steel.push([168, 6.3, 12, 11, 0.24, 0.4]);
  for (let i = 0; i < 8; i++) steel.push([168 + Math.cos(i) * 5.1, 7.1, 12 + Math.sin(i) * 5.1, 0.1, 3.6, 0.1]);

  // Fuel depot: horizontal tanks on saddles.
  for (let i = 0; i < 3; i++) {
    const z = 24 + i * 5;
    concrete.push([158, 0.2, z, 9.4, 0.4, 2.6]);
    cylinders.push([158, 1.8, z, 1.35, 8.2, 0, 0, Math.PI / 2]);
    cylinders.push([158, 1.8, z, 1.36, 0.2, 0, 0, Math.PI / 2]);
    steel.push([154, 0.9, z, 0.5, 1.0, 2.4]);
    steel.push([162, 0.9, z, 0.5, 1.0, 2.4]);
  }
  concrete.push([158, 0.25, 28, 12.5, 0.5, 15.5]);

  // Floodlight masts.
  for (const [x, z] of [[-112, 30], [96, -40], [-52, -34], [96, 66]] as const) {
    steel.push([x, 6.0, z, 0.28, 12.0, 0.28]);
    steel.push([x, 12.0, z, 2.4, 0.2, 0.5]);
    machine.push([x, 12.35, z, 2.1, 0.5, 0.7]);
  }

  // Courtyard fixtures sit east of the frontage street and outside the garage.
  steel.push([-20, 4.0, 74, 0.16, 8.0, 0.16]);
  concrete.push([-20, 0.35, 74, 1.4, 0.7, 1.4]);
  concrete.push([-20, 0.45, 66, 1.8, 0.9, 1.8]);
  steel.push([-20, 0.95, 66, 1.5, 0.12, 1.5]);

  return { concrete, steel, machine, cylinders };
}

export default function VoronUtilities({ materials: m }: { materials: VoronMaterials }) {
  const yard = useMemo(buildYard, []);
  const receiverSign = useMemo(() => signTexture("ПРИЁМНЫЙ КОРПУС Р-1", "РАДИОТЕХНИЧЕСКИЙ УЗЕЛ «ДУГА»"), []);

  useEffect(() => {
    return () => {
      receiverSign?.dispose();
    };
  }, [receiverSign]);

  return (
    <group name="voron-utilities-and-site-works">
      {/* Transformer yard, pipe rack, tanks, floodlights */}
      <VoronBoxes name="voron-yard-concrete" boxes={yard.concrete} material={m.concrete} receiveShadow />
      <VoronBoxes name="voron-yard-steel" boxes={yard.steel} material={m.steel} />
      <VoronBoxes name="voron-yard-machinery" boxes={yard.machine} material={m.machineGrey} />
      <VoronCylinders name="voron-yard-tanks-and-pipes" cylinders={yard.cylinders} material={m.rust} radialSegments={12} />

      {receiverSign && (
        <mesh position={[-13, 3.6, -48.1]} rotation={[0, 0, 0]} name="voron-receiver-sign">
          <planeGeometry args={[4.2, 2.1]} />
          <meshStandardMaterial map={receiverSign} roughness={0.72} metalness={0.08} />
        </mesh>
      )}

      {/* Victorian return lamp: the recurring shared landmark. */}
      <group position={VORON_LAMP_POSITION} name="voron-victorian-return-lamp">
        <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.42, 0.52, 0.36, 8]} />
          <primitive object={m.concreteDark} attach="material" />
        </mesh>
        <mesh position={[0, 2.05, 0]} castShadow>
          <cylinderGeometry args={[0.075, 0.11, 3.7, 8]} />
          <primitive object={m.rust} attach="material" />
        </mesh>
        <mesh position={[0, 2.55, 0]}>
          <cylinderGeometry args={[0.2, 0.2, 0.06, 8]} />
          <primitive object={m.rust} attach="material" />
        </mesh>
        <mesh position={[0, 3.9, 0]}>
          <boxGeometry args={[0.44, 0.66, 0.44]} />
          <primitive object={m.lampWarm} attach="material" />
        </mesh>
        <mesh position={[0, 3.9, 0]}>
          <boxGeometry args={[0.5, 0.08, 0.5]} />
          <primitive object={m.lamp} attach="material" />
        </mesh>
        <mesh position={[0, 4.28, 0]} rotation={[0, Math.PI / 4, 0]}>
          <coneGeometry args={[0.46, 0.34, 4]} />
          <primitive object={m.lamp} attach="material" />
        </mesh>
        <mesh position={[0, 4.48, 0]}>
          <sphereGeometry args={[0.1, 8, 6]} />
          <primitive object={m.rust} attach="material" />
        </mesh>
      </group>

      {/* Flush catch basins at the low edge of the main carriageway. */}
      {[[4.35, 170], [-4.35, 112], [4.35, 34], [-4.35, -8]].map(([x, z], i) => (
        <group key={`road-drain-${i}`} position={[x, 0, z]}>
          <mesh position={[0, 0.055, 0]} receiveShadow>
            <boxGeometry args={[0.72, 0.11, 1.1]} />
            <primitive object={m.concreteDark} attach="material" />
          </mesh>
          <mesh position={[0, 0.111, 0]}>
            <boxGeometry args={[0.53, 0.018, 0.86]} />
            <primitive object={m.steelDark} attach="material" />
          </mesh>
        </group>
      ))}
    </group>
  );
}
