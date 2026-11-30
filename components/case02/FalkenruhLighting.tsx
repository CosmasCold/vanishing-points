"use client";

import React from "react";

export default function FalkenruhLighting() {
  return (
    <group name="falkenruh-lighting">
      {/* 1. Diffuse Overcast Autumn Sun (Filtered through Brandenburg cloud layers) */}
      <directionalLight
        position={[45, 65, 45]}
        intensity={1.35}
        color="#eae4d6"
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

      {/* 2. Hemisphere Ambient: Overcast Slate Sky Zenith + Dark Damp Pine Earth Bounce */}
      <hemisphereLight
        args={["#a7b4c0", "#4a4034", 0.78]}
        position={[0, 50, 0]}
      />

      {/* 3. Base ambient fill so interior shadows remain completely legible */}
      <ambientLight intensity={0.5} color="#525d68" />

      {/* 4. Architectural Interior Lighting: Building A Entrance Portal & Monumental Hall */}
      <pointLight
        position={[0, 4.8, 44.0]}
        intensity={1.5}
        distance={14}
        decay={1.8}
        color="#ffddaa"
      />
      <pointLight
        position={[0, 6.2, 36.0]}
        intensity={3.2}
        distance={26}
        decay={1.7}
        color="#ffe2b8"
      />
      <pointLight
        position={[0, 4.6, 26.5]}
        intensity={2.8}
        distance={22}
        decay={1.7}
        color="#ffe2b8"
      />

      {/* 4b. Soft ceiling wash so the entrance-hall vault and chandelier read;
          point lights below cannot reach the plaster webbing directly. */}
      <pointLight position={[0, 7.4, 38.0]} intensity={1.6} distance={16} decay={1.6} color="#ffe6c4" />
      <pointLight position={[0, 7.2, 27.0]} intensity={1.1} distance={12} decay={1.7} color="#ffe0b8" />

      {/* 5. Building A Patient Wings Corridors & Sample Patient Room 102 */}
      <pointLight
        position={[-28.0, 3.4, 26.5]}
        intensity={2.4}
        distance={18}
        decay={1.8}
        color="#ffd49e"
      />
      <pointLight
        position={[-30.0, 3.2, 38.0]}
        intensity={2.8}
        distance={16}
        decay={1.8}
        color="#ffcc88"
      />
      {/* East Administrative / Doctor Wing Corridor */}
      <pointLight
        position={[28.0, 3.4, 26.5]}
        intensity={2.4}
        distance={18}
        decay={1.8}
        color="#ffd49e"
      />
      <pointLight
        position={[30.0, 3.2, 38.0]}
        intensity={2.6}
        distance={16}
        decay={1.8}
        color="#ffcc88"
      />

      {/* 6. Building B: Surgical Pavilion Operating Theater (Bright Shadowless Lamp) */}
      <pointLight
        position={[100.0, 4.8, 25.0]}
        intensity={4.2}
        distance={24}
        decay={1.6}
        color="#f2f8ff"
      />
      <pointLight
        position={[100.0, 3.5, 38.0]}
        intensity={2.2}
        distance={16}
        decay={1.8}
        color="#ffe4be"
      />

      {/* 7. Building C: Hydrotherapy & Bathhouse Hall Vault Pool Fixture */}
      <pointLight
        position={[-100.0, 5.2, 25.0]}
        intensity={3.4}
        distance={25}
        decay={1.7}
        color="#ffe0b2"
      />

      {/* 8. Building E: Administration & Records Vault */}
      <pointLight
        position={[85.0, 3.2, -35.0]}
        intensity={2.6}
        distance={18}
        decay={1.8}
        color="#ffcc88"
      />
      {/* Subterranean Archival Vault */}
      <pointLight
        position={[85.0, -1.8, -35.0]}
        intensity={2.4}
        distance={15}
        decay={1.8}
        color="#ffb355"
      />

      {/* 9. Building H: Powerhouse Boiler Hall */}
      <pointLight
        position={[0, 6.5, -92.0]}
        intensity={3.8}
        distance={28}
        decay={1.7}
        color="#ffaa55"
      />

      {/* 10. Subterranean Heating Tunnels (Fernwärmetunnel Caged Work Lights) */}
      <pointLight
        position={[0, -1.8, 15.0]}
        intensity={2.2}
        distance={14}
        decay={1.8}
        color="#ffb86c"
      />
      <pointLight
        position={[0, -1.8, -35.0]}
        intensity={2.2}
        distance={14}
        decay={1.8}
        color="#ffb86c"
      />
      <pointLight
        position={[35.0, -1.8, 24.0]}
        intensity={2.0}
        distance={14}
        decay={1.8}
        color="#ffb86c"
      />
      <pointLight
        position={[-35.0, -1.8, 24.0]}
        intensity={2.0}
        distance={14}
        decay={1.8}
        color="#ffb86c"
      />

      {/* 11. Victorian Return Lamp (Arrival Waypoint) */}
      <pointLight
        position={[8.0, 2.2, 62.0]}
        intensity={3.2}
        distance={18}
        decay={1.7}
        color="#ffaa33"
      />
    </group>
  );
}
