"use client";

import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import BorovskoEnvironment from "@/components/case03/BorovskoEnvironment";
import BorovskoVignetteBlur from "@/components/case03/BorovskoVignetteBlur";
import { BorovskoPerfCollector } from "@/components/case03/BorovskoPerfCollector";
import { EffectComposer, SMAA } from "@react-three/postprocessing";
import { SMAAPreset, EdgeDetectionMode } from "postprocessing";

function Rig() {
  const { camera } = useThree();
  const controlsRef = useRef<any>(null);
  const q = new URLSearchParams(typeof window !== "undefined" ? window.location.search : "");
  const n = (key: string, fallback: number) => {
    const raw = q.get(key);
    const value = raw === null ? NaN : Number(raw);
    return Number.isFinite(value) ? value : fallback;
  };
  const pos: [number, number, number] = [n("px", 0), n("py", 12), n("pz", 70)];
  const target: [number, number, number] = [n("tx", 0), n("ty", -2), n("tz", -20)];

  useLayoutEffect(() => {
    camera.layers.enable(1);
    camera.position.set(...pos);
    camera.lookAt(new THREE.Vector3(...target));
  }, [camera, pos[0], pos[1], pos[2], target[0], target[1], target[2]]);

  useLayoutEffect(() => {
    (window as any).__setCam = (
      px: number,
      py: number,
      pz: number,
      tx: number,
      ty: number,
      tz: number
    ) => {
      camera.position.set(px, py, pz);
      if (controlsRef.current) {
        controlsRef.current.target.set(tx, ty, tz);
        controlsRef.current.update();
      } else {
        camera.lookAt(new THREE.Vector3(tx, ty, tz));
      }
    };
  }, [camera]);

  return <OrbitControls ref={controlsRef} target={target} enablePan={false} />;
}

export default function DevBridgePage() {
  return (
    <div style={{ position: "fixed", inset: 0, background: "#000" }}>
      <Canvas
        camera={{ fov: 55, near: 0.1, far: 500 }}
        shadows={{ enabled: true, type: THREE.PCFShadowMap }}
        gl={{
          antialias: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 0.82,
        }}
        dpr={[1, 2]}>
        <BorovskoPerfCollector />
        <Rig />
        <BorovskoEnvironment />
        <EffectComposer multisampling={8}>
          <SMAA preset={SMAAPreset.ULTRA} edgeDetectionMode={EdgeDetectionMode.COLOR} />
          <BorovskoVignetteBlur />
        </EffectComposer>
      </Canvas>
    </div>
  );
}
