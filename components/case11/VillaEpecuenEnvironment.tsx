"use client";

/**
 * Villa Epecuén (case-11) streamed environment.
 *
 * Dark early morning over the lagoon: pale salt crust, weathered masonry and
 * a flat horizon. Light is low and broad so the salt and the shells read
 * without stage lighting. The sky is the shared sunflowers HDRI, graded to a
 * cold pre-dawn night (`VillaEpecuenNightHdri`). Streamed terrain, structures
 * and vegetation plus the shallow lake surface.
 */

import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import type { WorldManager } from "@/lib/framework/WorldManager";
import VillaEpecuenStreamedTerrain from "./VillaEpecuenStreamedTerrain";
import VillaEpecuenStreamedStructures from "./VillaEpecuenStreamedStructures";
import VillaEpecuenStreamedVegetation from "./VillaEpecuenStreamedVegetation";
import VillaEpecuenLake from "./VillaEpecuenLake";
import { VillaInteriorLights } from "./VillaEpecuenBuildings";
import { villaInteriorLights } from "./villaArchitecture";
import VillaEpecuenNightHdri from "./VillaEpecuenNightHdri";

function SaltMorningRig() {
  const light = useRef<THREE.DirectionalLight>(null);
  const { scene } = useThree();
  useFrame(({ camera }) => {
    const l = light.current;
    if (!l) return;
    const x = Math.round(camera.position.x / 30) * 30;
    const z = Math.round(camera.position.z / 30) * 30;
    if (!l.shadow.map || l.target.position.x !== x || l.target.position.z !== z) {
      l.position.set(x - 150, 52, z + 90);
      l.target.position.set(x, 0, z);
      l.target.updateMatrixWorld();
      l.shadow.needsUpdate = true;
    }
  });
  return (
    <>
      <directionalLight
        name="villa-morning-light"
        ref={light}
        args={["#c6d0d4", 1.4]}
        position={[-150, 52, 90]}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-130}
        shadow-camera-right={130}
        shadow-camera-top={130}
        shadow-camera-bottom={-130}
        shadow-camera-near={1}
        shadow-camera-far={460}
        shadow-normalBias={0.05}
        shadow-bias={-0.00016}
        onUpdate={(l) => {
          scene.add(l.target);
          l.shadow.autoUpdate = false;
          l.shadow.needsUpdate = true;
        }}
      />
      <hemisphereLight args={["#5a666c", "#474031", 1.35]} />
    </>
  );
}

/** Very low, wide horizon bands: the pampa and the far lake shore. */
function DistantPampa() {
  const geometry = useMemo(() => new THREE.PlaneGeometry(9000, 26), []);
  const farShore = useMemo(() => new THREE.PlaneGeometry(9000, 10), []);
  return (
    <group name="villa-distant-scenery">
      {/* Eastern pampa horizon, almost flat. */}
      <mesh position={[3000, 1.2, 0]} rotation={[0, -Math.PI / 2, 0]} geometry={geometry}>
        <meshStandardMaterial color="#3f4238" roughness={1} />
      </mesh>
      {/* Far western shore across the lagoon (beyond the playable bed). */}
      <mesh position={[-4200, 1.6, 0]} rotation={[0, Math.PI / 2, 0]} geometry={farShore}>
        <meshStandardMaterial color="#454b47" roughness={1} />
      </mesh>
      {/* Southern tree line of the pampa. */}
      <mesh position={[0, 1.4, 2600]} rotation={[0, Math.PI, 0]} geometry={geometry}>
        <meshStandardMaterial color="#3d4037" roughness={1} />
      </mesh>
    </group>
  );
}

export default function VillaEpecuenStreamedEnvironment({
  world,
}: {
  world: WorldManager;
}) {
  const interiorLights = useMemo(() => villaInteriorLights(), []);
  return (
    <>
      <fogExp2 attach="fog" args={["#2f363b", 0.0013]} />
      <SaltMorningRig />
      <VillaEpecuenNightHdri />
      <DistantPampa />
      <VillaInteriorLights lights={interiorLights} />
      <VillaEpecuenLake />
      <VillaEpecuenStreamedTerrain world={world} />
      <VillaEpecuenStreamedStructures world={world} />
      <VillaEpecuenStreamedVegetation world={world} />
    </>
  );
}
