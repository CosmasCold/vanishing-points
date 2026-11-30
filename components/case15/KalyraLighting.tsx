"use client";

import React from "react";

export default function KalyraLighting() {
  return (
    <group name="kalyra-lighting">
      {/* 1. Mediterranean Nocturnal Silver Moon (South-Southwest shining across facades & sea) */}
      <directionalLight
        position={[65, 75, 80]}
        intensity={0.48}
        color="#a4ccf0"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={1.0}
        shadow-camera-far={260}
        shadow-camera-left={-90}
        shadow-camera-right={90}
        shadow-camera-top={90}
        shadow-camera-bottom={-90}
        shadow-bias={-0.0004}
      />

      {/* 2. Hemisphere Ambient: Deep Midnight Indigo Sky Zenith + Dark Coastal Ground Bounce */}
      <hemisphereLight
        args={["#0c1a2e", "#050a12", 0.35]}
        position={[0, 50, 0]}
      />

      {/* 3. Subtle Sea Moonlight Specular Glint Light from Mediterranean horizon */}
      <directionalLight
        position={[0, 12, 140]}
        intensity={0.22}
        color="#7ca4d0"
      />

      {/* 4. Base ambient fill so interior shadows remain legible without pitch-black crush */}
      <ambientLight intensity={0.28} color="#182236" />

      {/* 5. Architectural Interior Lighting: Grand Hotel Porte-Cochere & Entrance Canister Downlights */}
      <pointLight
        position={[-10.0, 4.4, 44.5]}
        intensity={2.8}
        distance={22}
        decay={1.8}
        color="#ffcc88"
      />
      <pointLight
        position={[-10.0, 4.4, 39.5]}
        intensity={2.4}
        distance={18}
        decay={1.8}
        color="#ffcc88"
      />

      {/* 6. Architectural Interior Lighting: Grand Hotel Lobby Monumental Hall Fixtures */}
      {/* Main Central Staircase Axis Light */}
      <pointLight
        position={[-10.0, 6.5, 20.0]}
        intensity={3.2}
        distance={28}
        decay={1.7}
        color="#ffe2b0"
      />
      <pointLight
        position={[-10.0, 7.5, 12.0]}
        intensity={3.0}
        distance={25}
        decay={1.7}
        color="#ffe2b0"
      />

      {/* Reception Counter Glow */}
      <pointLight
        position={[6.0, 3.2, 22.0]}
        intensity={2.6}
        distance={16}
        decay={1.8}
        color="#ffbe70"
      />

      {/* West Lounge & Conversation Pit Warm Ambient Sconces */}
      <pointLight
        position={[-25.0, 3.2, 22.0]}
        intensity={2.5}
        distance={18}
        decay={1.8}
        color="#ffbe70"
      />

      {/* East Dining Pavilion Ambient Pools */}
      <pointLight
        position={[16.0, 3.2, 24.0]}
        intensity={2.2}
        distance={18}
        decay={1.8}
        color="#ffd490"
      />
    </group>
  );
}
