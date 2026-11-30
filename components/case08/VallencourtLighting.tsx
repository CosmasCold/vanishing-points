"use client";

import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { LEVELS, type FloorLevelId } from "./vallencourtLayout";

export interface VallencourtLightingProps {
  playerYRef: React.MutableRefObject<number>;
}

function activeTier(y: number): FloorLevelId {
  if (y < LEVELS.b2.floorY + 2.6) return "b2";
  if (y < LEVELS.b1.floorY + 2.6) return "b1";
  if (y < LEVELS.f2.floorY - 1.0) return "ground";
  if (y < LEVELS.f3.floorY - 1.0) return "f2";
  if (y < LEVELS.f4.floorY - 1.0) return "f3";
  if (y < LEVELS.attic.floorY - 1.0) return "f4";
  return "attic";
}

/**
 * Overcast late-November daylight through the reconstructed house, with a strictly budgeted
 * per-floor set of fill lights. The interior of a 114 m château is lit by tall window bays on
 * the south and north facades plus the two glass roofs (winter garden, stair lantern).
 */
export default function VallencourtLighting({ playerYRef }: VallencourtLightingProps) {
  const gateLampRef = useRef<THREE.PointLight>(null);
  const groundRef = useRef<THREE.Group>(null);
  const f2Ref = useRef<THREE.Group>(null);
  const f3Ref = useRef<THREE.Group>(null);
  const atticRef = useRef<THREE.Group>(null);
  const b1Ref = useRef<THREE.Group>(null);
  const b2Ref = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (gateLampRef.current) {
      gateLampRef.current.intensity = 11 + Math.sin(t * 2.1) * 0.45 + Math.cos(t * 5.7) * 0.2;
    }
    const tier = activeTier(playerYRef.current);
    if (groundRef.current) groundRef.current.visible = tier === "ground" || tier === "grounds";
    if (f2Ref.current) f2Ref.current.visible = tier === "f2";
    if (f3Ref.current) f3Ref.current.visible = tier === "f3";
    if (atticRef.current) atticRef.current.visible = tier === "f4" || tier === "attic";
    if (b1Ref.current) b1Ref.current.visible = tier === "b1";
    if (b2Ref.current) b2Ref.current.visible = tier === "b2";
  });

  const targetObj = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(0, 6, -6);
    return o;
  }, []);

  return (
    <group name="vallencourt-lighting">
      <primitive object={targetObj} />
      {/* A low, cold sun from the south-east: the east front is raked rather than flattened, so
          the pavilions, bays and dormers read as separate planes in silhouette. */}
      <directionalLight
        position={[-88, 64, 116]}
        intensity={1.35}
        color="#d3d3c9"
        castShadow
        target={targetObj}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-near={18}
        shadow-camera-far={320}
        shadow-camera-left={-96}
        shadow-camera-right={96}
        shadow-camera-top={96}
        shadow-camera-bottom={-96}
        shadow-bias={-0.0004}
        shadow-normalBias={0.035}
      />
      <directionalLight position={[74, 46, -86]} intensity={0.4} color="#93a6b8" />
      <hemisphereLight args={["#93a3b2", "#37392e", 0.5]} />

      <pointLight ref={gateLampRef} position={[4.0, 3.1, 62.5]} color="#ffba66" intensity={11} distance={28} decay={1.8} />
      {/* The entrance porch is the one place on the east front with a live interior light: it
          keeps the arched loggia from reading as a black hole in the daylight. */}
      <pointLight position={[4, 4.6, 23.4]} color="#ffd29d" intensity={5.5} distance={15} decay={1.9} />
      <pointLight position={[4, 9.8, 23.0]} color="#d7e2ec" intensity={2.6} distance={16} decay={2} />

      <group ref={groundRef}>
        {/* Entrance hall, stair tower, banquet hall, winter garden, library, music room */}
        <pointLight position={[4, 5.2, 9]} color="#c9dcf0" intensity={16} distance={36} decay={1.7} />
        <pointLight position={[-8, 12.0, 10]} color="#d2e2f2" intensity={14} distance={38} decay={1.7} />
        <pointLight position={[30, 12.0, 11]} color="#d8caae" intensity={12} distance={40} decay={1.8} />
        <pointLight position={[17, 8.0, 14]} color="#c3d8e8" intensity={8} distance={26} decay={1.8} />
        <pointLight position={[-49, 6.0, 10]} color="#d9c9a6" intensity={7} distance={28} decay={1.8} />
        <pointLight position={[-2, 5.0, -10]} color="#cdbfa4" intensity={5} distance={26} decay={1.9} />
      </group>

      <group ref={f2Ref} visible={false}>
        <pointLight position={[-8, 9.5, 12]} color="#cbdcec" intensity={11} distance={34} decay={1.7} />
        <pointLight position={[4, 9.6, 9]} color="#c8d8e8" intensity={9} distance={30} decay={1.8} />
        <pointLight position={[-27, 9.5, 18]} color="#cfc2a8" intensity={6} distance={26} decay={1.8} />
        <pointLight position={[46, 9.4, 6]} color="#bfcfdd" intensity={5} distance={26} decay={1.8} />
      </group>

      <group ref={f3Ref} visible={false}>
        <pointLight position={[-8, 14.2, 10]} color="#cbdcec" intensity={8} distance={28} decay={1.8} />
        <pointLight position={[-27, 14.2, 8]} color="#c6d4e2" intensity={6} distance={26} decay={1.8} />
        <pointLight position={[30, 14.2, -8]} color="#cfc2a8" intensity={5} distance={24} decay={1.8} />
      </group>

      <group ref={atticRef} visible={false}>
        <pointLight position={[0, 21.4, 4]} color="#a9b8c6" intensity={4} distance={26} decay={1.9} />
        <pointLight position={[-20, 21.4, 0]} color="#a2b0be" intensity={3} distance={22} decay={1.9} />
        <pointLight position={[45, 21.4, -6]} color="#a2b0be" intensity={3} distance={22} decay={1.9} />
      </group>

      <group ref={b1Ref} visible={false}>
        <pointLight position={[-47, -1.2, 13]} color="#9fc4d6" intensity={7} distance={24} decay={1.8} />
        <pointLight position={[-23, -1.2, 5]} color="#c89058" intensity={4} distance={22} decay={1.9} />
        <pointLight position={[17, -1.2, 16]} color="#9fb0bd" intensity={3} distance={20} decay={1.9} />
      </group>

      <group ref={b2Ref} visible={false}>
        <pointLight position={[-20, -6.2, -6]} color="#b8986d" intensity={3.4} distance={26} decay={2} />
        <pointLight position={[-49, -6.2, -11]} color="#a08a6a" intensity={2.6} distance={22} decay={2} />
        <pointLight position={[38, -6.2, -4]} color="#899ca8" intensity={2.2} distance={26} decay={2} />
      </group>
    </group>
  );
}
