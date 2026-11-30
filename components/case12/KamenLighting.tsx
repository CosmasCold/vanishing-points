"use client";

import React from "react";

/**
 * Exterior key light is a low winter sun; the underground complex relies on the
 * surviving emergency lighting and the shared flashlight, never on global fill.
 */
export default function KamenLighting() {
  return (
    <group name="kamen-lighting">
      <ambientLight color="#84929a" intensity={0.38} />
      <hemisphereLight args={["#b9c9d3", "#4a4a42", 0.95]} />
      <directionalLight
        position={[210, 330, 380]}
        color="#e6dcc8"
        intensity={2.6}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-360}
        shadow-camera-right={360}
        shadow-camera-top={360}
        shadow-camera-bottom={-360}
        shadow-camera-near={1}
        shadow-camera-far={1200}
        shadow-bias={-0.0006}
        shadow-normalBias={0.7}
      />
      {/* cool bounce from the snowfield, and unshadowed fill on the escarpment */}
      <directionalLight position={[-180, 60, 120]} color="#9db6c4" intensity={0.45} />
      <directionalLight position={[0, 90, 520]} color="#b8c6cf" intensity={0.55} />
    </group>
  );
}
