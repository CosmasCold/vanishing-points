"use client";

import React, { useMemo } from "react";

/**
 * Realistic Moonlit Nighttime Atmosphere for Nara Dreamland (c. 2013–2014):
 * - Cool silvery-blue directional moonlight casting architectural & wooden-coaster shadows
 * - Balanced nocturnal sky hemisphere bounce so faded pastel park colors & monumental
 *   timber lattices stay legible in moonlight without turning flat black
 * - Genuinely dark interior spaces where the shared FlashlightRig reveals multi-room decay
 * - Zero invented operational park lighting (only the canonical Victorian return lamp glows)
 * - Supports `?daylightInspect=1` neutral architectural verification mode
 */
export function NaraDreamlandLighting() {
  const neutralInspect = useMemo(() => {
    if (typeof window === "undefined") return false;
    return new URLSearchParams(window.location.search).get("daylightInspect") === "1";
  }, []);

  if (neutralInspect) {
    return (
      <group name="nara-dreamland-lighting">
        <hemisphereLight args={["#dfe6ee", "#6d6a62", 1.15]} position={[0, 80, 0]} />
        <directionalLight
          color="#fffaf0"
          intensity={1.55}
          position={[-95, 110, 120]}
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-camera-near={10}
          shadow-camera-far={440}
          shadow-camera-left={-180}
          shadow-camera-right={180}
          shadow-camera-top={180}
          shadow-camera-bottom={-180}
          shadow-bias={-0.0004}
          shadow-normalBias={0.04}
        />
        <directionalLight color="#c4d2e0" intensity={0.45} position={[120, 60, -90]} />
        <fogExp2 attach="fog" args={["#aeb7c0", 0.0014]} />
      </group>
    );
  }

  return (
    <group name="nara-dreamland-lighting">
      {/* Cool moonlit sky dome ambient + dark damp earth bounce */}
      <hemisphereLight args={["#526d92", "#141815", 0.48]} position={[0, 90, 0]} />

      {/* Crisp silvery-blue directional moonlight from SW night sky */}
      <directionalLight
        color="#bed5f2"
        intensity={1.18}
        position={[-115, 74, 130]}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={15}
        shadow-camera-far={440}
        shadow-camera-left={-180}
        shadow-camera-right={180}
        shadow-camera-top={180}
        shadow-camera-bottom={-180}
        shadow-bias={-0.00045}
        shadow-normalBias={0.04}
      />

      {/* Restrained cool opposite-azimuth night sky rim so Aska & Castle towers read against the dark sky */}
      <directionalLight color="#567298" intensity={0.3} position={[135, 55, -100]} />

      {/* Atmospheric nocturnal Nara valley mist */}
      <fogExp2 attach="fog" args={["#0e1724", 0.0031]} />
    </group>
  );
}
