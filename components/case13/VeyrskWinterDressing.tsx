"use client";

import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { VeyrskMaterials } from "./veyrskMaterials";

/**
 * Winter dressing for the exposed elevations of Veyrsk.
 *
 * The settlement masses were plain brick/plaster boxes at night: no punched
 * openings, no lit bays, no snow cornices or roof accumulation. This component
 * adds those layers without touching the collision or circulation plan.
 */

function WindowRow({
  materials,
  x,
  y,
  z,
  width,
  height = 3.0,
  bays,
  rotationY = 0,
}: {
  materials: VeyrskMaterials;
  x: number;
  y: number;
  z: number;
  width: number;
  height?: number;
  bays: number;
  rotationY?: number;
}) {
  const material = useMemo(() => {
    const mat = materials.windowPlate.clone();
    if (mat.map) {
      mat.map = mat.map.clone();
      mat.map.repeat.set(bays, 1);
      mat.map.needsUpdate = true;
    }
    return mat;
  }, [materials, bays]);

  return (
    <mesh position={[x, y, z]} rotation={[0, rotationY, 0]} renderOrder={2}>
      <planeGeometry args={[width, height]} />
      <primitive object={material} attach="material" />
    </mesh>
  );
}

/** Thin snow accumulation along a roof edge. */
function SnowCap({
  materials,
  x,
  y,
  z,
  w,
  d,
}: {
  materials: VeyrskMaterials;
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
}) {
  return (
    <mesh position={[x, y, z]} receiveShadow>
      <boxGeometry args={[w, 0.16, d]} />
      <primitive object={materials.snowDrift} attach="material" />
    </mesh>
  );
}

function SnowParapet({
  materials,
  x0,
  x1,
  z0,
  z1,
  y,
}: {
  materials: VeyrskMaterials;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  y: number;
}) {
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const w = x1 - x0;
  const d = z1 - z0;
  return (
    <group>
      <SnowCap materials={materials} x={cx} y={y} z={z0} w={w} d={0.55} />
      <SnowCap materials={materials} x={cx} y={y} z={z1} w={w} d={0.55} />
      <SnowCap materials={materials} x={x0} y={y} z={cz} w={0.55} d={d} />
      <SnowCap materials={materials} x={x1} y={y} z={cz} w={0.55} d={d} />
    </group>
  );
}

export default function VeyrskWinterDressing({ materials: m }: { materials: VeyrskMaterials }) {
  // Icicles under a few deep eaves, kept on the shaded north sides.
  const icicles = useMemo(() => {
    const out: [number, number, number][] = [];
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 26; i++) {
      out.push([-24 + rnd() * 48, 17.5 - rnd() * 0.7, 14.6 + rnd() * 0.3]);
    }
    return out;
  }, []);

  return (
    <group name="veyrsk-winter-dressing">
      {/* --- Cultural Palace: three storeys of windows and a snowy parapet --- */}
      {[3.8, 7.4, 11.0].map((wy) => (
        <WindowRow key={`pal-s-${wy}`} materials={m} x={-8.75} y={wy} z={14.36} width={7.6} height={3.0} bays={2} />
      ))}
      {[3.8, 7.4, 11.0].map((wy) => (
        <WindowRow key={`pal-s2-${wy}`} materials={m} x={8.75} y={wy} z={14.36} width={7.6} height={3.0} bays={2} />
      ))}
      <WindowRow materials={m} x={-19} y={4.0} z={14.36} width={10.6} height={3.0} bays={3} />
      <WindowRow materials={m} x={19} y={4.0} z={14.36} width={10.6} height={3.0} bays={3} />
      <WindowRow materials={m} x={-19} y={8.0} z={14.36} width={10.6} height={3.0} bays={3} />
      <WindowRow materials={m} x={19} y={8.0} z={14.36} width={10.6} height={3.0} bays={3} />
      <WindowRow materials={m} x={-25.86} y={4.2} z={-8} width={38} height={3.0} bays={9} rotationY={-Math.PI / 2} />
      <WindowRow materials={m} x={-25.86} y={8.2} z={-8} width={38} height={3.0} bays={9} rotationY={-Math.PI / 2} />
      <WindowRow materials={m} x={25.86} y={4.2} z={-8} width={38} height={3.0} bays={9} rotationY={Math.PI / 2} />
      <WindowRow materials={m} x={25.86} y={8.2} z={-8} width={38} height={3.0} bays={9} rotationY={Math.PI / 2} />
      <SnowParapet materials={m} x0={-25} x1={25} z0={-30} z1={15} y={18.12} />
      <SnowCap materials={m} x={0} y={17.55} z={14.5} w={23.4} d={1.6} />
      <SnowCap materials={m} x={0} y={15.55} z={14.5} w={31.4} d={2.0} />

      {icicles.map(([ix, iy, iz], i) => (
        <mesh key={`icicle-${i}`} position={[ix, iy, iz]}>
          <coneGeometry args={[0.05, 0.55 + (i % 5) * 0.18, 5]} />
          <meshStandardMaterial color="#cfe4f0" roughness={0.25} metalness={0.05} transparent opacity={0.8} />
        </mesh>
      ))}

      {/* --- Gorispolkom: east (town square) and south elevations --- */}
      <WindowRow materials={m} x={-20.69} y={3.1} z={58} width={25} height={2.8} bays={6} rotationY={Math.PI / 2} />
      <WindowRow materials={m} x={-20.69} y={6.9} z={58} width={25} height={2.8} bays={6} rotationY={Math.PI / 2} />
      <WindowRow materials={m} x={-33} y={3.1} z={71.81} width={23} height={2.8} bays={5} />
      <WindowRow materials={m} x={-33} y={6.9} z={71.81} width={23} height={2.8} bays={5} />
      <SnowParapet materials={m} x0={-45} x1={-21} z0={44.5} z1={71.5} y={9.86} />

      {/* --- Residential Block 4 (two storeys) --- */}
      <WindowRow materials={m} x={-60} y={2.8} z={95.81} width={30} height={1.8} bays={8} />
      <WindowRow materials={m} x={-60} y={5.8} z={95.81} width={30} height={1.8} bays={8} />
      <WindowRow materials={m} x={-60} y={2.8} z={74.19} width={30} height={1.8} bays={8} rotationY={Math.PI} />
      <WindowRow materials={m} x={-60} y={5.8} z={74.19} width={30} height={1.8} bays={8} rotationY={Math.PI} />
      <WindowRow materials={m} x={-75.76} y={4.2} z={85} width={19} height={2.4} bays={5} rotationY={-Math.PI / 2} />
      <WindowRow materials={m} x={-44.24} y={4.2} z={85} width={19} height={2.4} bays={5} rotationY={Math.PI / 2} />
      <SnowParapet materials={m} x0={-75.3} x1={-44.7} z0={74.7} z1={95.3} y={8.66} />

      {/* --- Block 7 (solid four-storey shell) --- */}
      {[2.8, 6.4, 10.0].map((wy) => (
        <WindowRow key={`b7-s-${wy}`} materials={m} x={-60} y={wy} z={47.81} width={29} height={2.2} bays={8} />
      ))}
      {[2.8, 6.4, 10.0].map((wy) => (
        <WindowRow key={`b7-n-${wy}`} materials={m} x={-60} y={wy} z={26.19} width={29} height={2.2} bays={8} rotationY={Math.PI} />
      ))}
      <SnowParapet materials={m} x0={-75.3} x1={-44.7} z0={26.7} z1={47.3} y={13.96} />

      {/* --- School and clinic --- */}
      <WindowRow materials={m} x={-70} y={2.9} z={18.81} width={29} height={2.4} bays={7} />
      <WindowRow materials={m} x={-70} y={6.3} z={18.81} width={29} height={2.4} bays={7} />
      <WindowRow materials={m} x={-70} y={2.9} z={-10.19} width={29} height={2.4} bays={7} rotationY={Math.PI} />
      <SnowParapet materials={m} x0={-85.3} x1={-54.7} z0={-10.9} z1={17.9} y={9.66} />

      {/* --- Power plant: tall industrial glazing on the south face --- */}
      <WindowRow materials={m} x={61} y={4.6} z={4.86} width={50} height={3.6} bays={9} />
      <WindowRow materials={m} x={61} y={9.2} z={4.86} width={50} height={3.6} bays={9} />
      <SnowParapet materials={m} x0={34.3} x1={87.7} z0={-35.7} z1={4.7} y={14.86} />

      {/* --- Harbor warehouse east frontage --- */}
      <WindowRow materials={m} x={-14.94} y={3.2} z={133.5} width={16} height={2.2} bays={4} rotationY={Math.PI / 2} />

      {/* --- District heating pipe rack: snow on top, hangers and valves --- */}
      <SnowCap materials={m} x={12.6} y={4.3} z={62.5} w={1.7} d={95} />
      <SnowCap materials={m} x={0} y={5.78} z={70} w={15.8} d={1.4} />
      {[26, 44, 62, 80, 98].map((pz) => (
        <group key={`pipe-valve-${pz}`}>
          <mesh position={[12.6, 3.36, pz]}>
            <cylinderGeometry args={[0.11, 0.11, 0.7, 8]} />
            <primitive object={m.ironRusted} attach="material" />
          </mesh>
          <mesh position={[12.6, 3.72, pz]}>
            <torusGeometry args={[0.2, 0.035, 6, 12]} />
            <primitive object={m.ironRusted} attach="material" />
          </mesh>
        </group>
      ))}

      {/* --- Monument: snow on the stepped granite tiers --- */}
      <SnowCap materials={m} x={0} y={0.72} z={60} w={5.8} d={5.8} />
      <SnowCap materials={m} x={0} y={1.66} z={60} w={4.2} d={4.2} />
      <SnowCap materials={m} x={0} y={2.9} z={60} w={2.8} d={2.8} />

      {/* --- Snow banks drifted against the principal walls --- */}
      <SnowCap materials={m} x={-33} y={0.95} z={44.1} w={24} d={1.2} />
      <SnowCap materials={m} x={-25.2} y={0.9} z={-8} w={1.2} d={44} />
      <SnowCap materials={m} x={61} y={0.75} z={5.3} w={50} d={1.1} />
    </group>
  );
}
