"use client";

/**
 * Development-only character preview for the InvOne investigator.
 *
 * Nothing here is wired into gameplay: it is an isolated stage for inspecting
 * the exported GLB (materials, skin shading, scale, rig, animation clips) on the
 * real target renderer. Route: /dev/character
 */

import { useCallback, useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import InvestigatorModel, { INVONE_URL } from "@/components/character/InvestigatorModel";

function StudioLights() {
  return (
    <>
      <ambientLight intensity={0.35} />
      <directionalLight
        position={[2.5, 4.2, 3.2]}
        intensity={2.6}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
      />
      <directionalLight position={[-3.2, 2.6, -1.8]} intensity={0.7} color="#b9d2ff" />
      <spotLight position={[0, 3.4, -2.4]} angle={0.7} penumbra={0.9} intensity={9} color="#ffd9b0" />
    </>
  );
}

function Stage() {
  const [clips, setClips] = useState<THREE.AnimationClip[]>([]);
  const onReady = useCallback((_model: THREE.Object3D, list: THREE.AnimationClip[]) => {
    setClips(list);
  }, []);

  const clipNames = useMemo(() => clips.map((c) => c.name), [clips]);

  return (
    <>
      <color attach="background" args={["#0d0f11"]} />
      <fog attach="fog" args={["#0d0f11", 6, 16]} />
      <StudioLights />
      <InvestigatorModel position={[0, 0, 0]} rotationY={0} onReady={onReady} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[3.2, 64]} />
        <meshStandardMaterial color="#2a2d30" roughness={0.95} metalness={0} />
      </mesh>
      <ContactShadows position={[0, 0.005, 0]} opacity={0.55} scale={6} blur={2.4} far={2.6} />
      <OrbitControls
        makeDefault
        target={[0, 1.05, 0]}
        minDistance={0.5}
        maxDistance={6}
        maxPolarAngle={Math.PI / 2 + 0.08}
      />
      <mesh position={[2.35, 1.5, -1.6]}>
        <boxGeometry args={[0.02, 0.02, 0.02]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      <group name="clip-report" userData={{ clips: clipNames }} />
    </>
  );
}

export default function CharacterPreviewPage() {
  return (
    <div style={{ position: "fixed", inset: 0, background: "#0d0f11" }}>
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ fov: 34, near: 0.05, far: 60, position: [0.9, 1.45, 3.1] }}
        gl={{
          antialias: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.0,
        }}>
        <Stage />
      </Canvas>
      <div
        style={{
          position: "absolute",
          top: 16,
          left: 18,
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          fontSize: 11,
          letterSpacing: "0.08em",
          color: "#8b949e",
          lineHeight: 1.7,
          pointerEvents: "none",
        }}>
        <div style={{ color: "#c9d1d9", fontSize: 13, letterSpacing: "0.16em" }}>INVONE · CHARACTER TEST</div>
        <div>/models/invone/invone.glb</div>
        <div>drag to orbit · scroll to dolly</div>
        <div style={{ color: "#5b636b" }}>no facial rig or clips exported from the FBX — see docs/invone/REPORT.md</div>
      </div>
    </div>
  );
}
