"use client";

import React from "react";
import * as THREE from "three";

export default function VeyrskLighting() {
  return (
    <group name="veyrsk-lighting-system">
      {/* 1. Ambient Arctic Twilight Fill (Cold Blue-Cyan Sky Reflection) */}
      <ambientLight color="#6d8ba6" intensity={0.64} />

      {/* 2. Hemisphere Skylight: Arctic Sky Zenith (#7090b0) to Snow Ground Bounce (#303c46) */}
      <hemisphereLight
        args={["#7e9cba", "#2b3640", 0.74]}
      />

      {/* 3. Low-Angle Arctic Twilight Sun / Moon from South (Grazing Mountains) */}
      <directionalLight
        name="arctic-twilight-sun"
        position={[38, 88, 120]}
        color="#bdd2e6"
        intensity={1.15}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-near={1.0}
        shadow-camera-far={450}
        shadow-camera-left={-120}
        shadow-camera-right={120}
        shadow-camera-top={120}
        shadow-camera-bottom={-120}
        shadow-bias={-0.0005}
      />

      {/* 4. Secondary Soft Sky Bounce Fill from North (Mount Veyrsk) */}
      <directionalLight
        position={[-15, 25, -160]}
        color="#385268"
        intensity={0.35}
      />

      {/* 5. Key Point & Spot Lights in Landmark Interiors */}
      {/* Victorian Return Lamp warm beacon glow */}
      <pointLight
        position={[-12.0, 3.2, 122.0]}
        color="#ffbf63"
        intensity={1.7}
        distance={13}
        decay={2}
      />

      {/* Boulevard street lamps (the luminaires themselves are emissive) */}
      {[[-7.5, 24], [7.5, 40], [-7.5, 56], [7.5, 88], [-7.5, 104]].map(([lx, lz]) => (
        <pointLight
          key={`boulevard-lamp-${lx}-${lz}`}
          position={[lx, 4.9, lz]}
          color="#ffd08a"
          intensity={1.15}
          distance={11}
          decay={2}
        />
      ))}

      {/* Harbor Warehouse Desk Lamp */}
      <pointLight
        position={[-22.0, 2.6, 133.0]}
        color="#ffe2a0"
        intensity={1.8}
        distance={12}
        decay={2}
      />

      {/* Gorispolkom Council Chamber Chandelier */}
      <pointLight
        position={[-32.0, 3.8, 54.0]}
        color="#ffdfa4"
        intensity={2.2}
        distance={16}
        decay={2}
      />

      {/* Cultural Palace Grand Foyer Chandelier */}
      <pointLight
        position={[0, 6.5, 8.0]}
        color="#fff0cc"
        intensity={3.2}
        distance={25}
        decay={2}
      />

      {/* Cultural Palace Auditorium Stage Footlights */}
      <spotLight
        position={[0, 8.5, -16.0]}
        target-position={[0, 1.6, -24.0]}
        color="#ffddb0"
        intensity={4.5}
        angle={0.65}
        penumbra={0.5}
        distance={30}
      />

      {/* Director's Office Desk Lamp */}
      <pointLight
        position={[-16.0, 2.6, -1.0]}
        color="#ffd288"
        intensity={1.6}
        distance={10}
        decay={2}
      />

      {/* Apartment 102 Desk Lamp */}
      <pointLight
        position={[-55.5, 2.7, 87.5]}
        color="#ffc878"
        intensity={1.8}
        distance={10}
        decay={2}
      />

      {/* Power Plant Boiler Room Glow */}
      <pointLight
        position={[59.0, 6.5, -20.0]}
        color="#ffaa44"
        intensity={3.0}
        distance={30}
        decay={2}
      />

      {/* Mine Lamp Room Charging Rack Lights */}
      <pointLight
        position={[-13.0, 4.5, -57.0]}
        color="#ffbe68"
        intensity={2.4}
        distance={18}
        decay={2}
      />

      {/* Subterranean Archival Vault Inspection Lamp */}
      <pointLight
        position={[0, -5.5, -128.0]}
        color="#e8f4fc"
        intensity={2.6}
        distance={16}
        decay={2}
      />
    </group>
  );
}
