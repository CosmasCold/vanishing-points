import React from "react";

/**
 * Canfranc High-Altitude Pyrenean Lighting Configuration
 * - Crisp alpine daylight entering through mountain passes
 * - Directional sunlight casting dramatic shadows through the platform canopy trusses
 * - Balanced ambient skylight fill
 * - Warm interior accent fixtures in the central ticket hall and archival desk
 */

export function CanfrancLighting() {
  return (
    <group name="canfranc-lighting">
      {/* 1. Key Alpine Morning Sun (Directional Light with High-Resolution Shadow Map) */}
      <directionalLight
        position={[50, 75, 35]}
        intensity={1.35}
        color="#f6eedb"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={5}
        shadow-camera-far={180}
        shadow-camera-left={-70}
        shadow-camera-right={70}
        shadow-camera-top={130}
        shadow-camera-bottom={-130}
        shadow-bias={-0.0003}
        shadow-normalBias={0.03}
      />

      {/* 2. Alpine Sky Ambient Fill Light */}
      <ambientLight intensity={0.42} color="#cddde8" />

      {/* 3. Central Ticket Hall (Gran Vestíbulo) Warm Ambient Sconce Fixtures */}
      <pointLight
        position={[0, 5.5, 0]}
        intensity={18.0}
        distance={22.0}
        decay={2.0}
        color="#ffe2b0"
      />
      <pointLight
        position={[0, 4.5, -8.0]}
        intensity={12.0}
        distance={16.0}
        decay={2.0}
        color="#ffe2b0"
      />
      <pointLight
        position={[0, 4.5, 8.0]}
        intensity={12.0}
        distance={16.0}
        decay={2.0}
        color="#ffe2b0"
      />

      {/* 4. Archival Records Room Light */}
      <pointLight
        position={[0, 3.8, -21.0]}
        intensity={14.0}
        distance={14.0}
        decay={2.0}
        color="#ffeed0"
      />
    </group>
  );
}
