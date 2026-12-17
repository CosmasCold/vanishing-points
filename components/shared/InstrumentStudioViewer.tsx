"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, useGLTF, Center } from "@react-three/drei";
import * as THREE from "three";
import { InstrumentSchematic } from "./InstrumentSchematics";
import { playTick } from "./investigatorAudio";

type Pin = { name: string; x: number; y: number; visible: boolean };

function Model({ url, wireframe }: { url: string; wireframe: boolean }) {
  const { scene } = useGLTF(url);
  const cloned = useMemo(() => scene.clone(true), [scene]);
  useEffect(() => {
    cloned.traverse((obj: any) => {
      if (obj.isMesh && obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m: any) => {
          m.wireframe = wireframe;
        });
      }
    });
  }, [cloned, wireframe]);
  return (
    <Center>
      <primitive object={cloned} />
    </Center>
  );
}

function PinTracker({ onPins }: { onPins: (pins: Pin[]) => void }) {
  const { camera, scene, size } = useThree();
  const namedMeshes = useRef<THREE.Mesh[]>([]);
  useEffect(() => {
    const meshes: THREE.Mesh[] = [];
    scene.traverse((obj: any) => {
      if (obj.isMesh && obj.name) meshes.push(obj);
    });
    if (meshes.length === 0) {
      scene.traverse((obj: any) => {
        if (obj.isMesh) meshes.push(obj);
      });
    }
    namedMeshes.current = meshes.slice(0, 3);
  }, [scene]);

  useFrame(() => {
    const pins: Pin[] = namedMeshes.current.map((mesh) => {
      const world = new THREE.Vector3();
      mesh.getWorldPosition(world);
      const projected = world.clone().project(camera);
      const x = (projected.x * 0.5 + 0.5) * size.width;
      const y = (-projected.y * 0.5 + 0.5) * size.height;
      const visible = projected.z < 1 && projected.z > -1;
      return { name: mesh.name || "PART", x, y, visible };
    });
    onPins(pins);
  });

  return null;
}

export function InstrumentStudioViewer({ modelUrl, active = true, schematicId = "generic" }: { modelUrl?: string; active?: boolean; schematicId?: string }) {
  const [pins, setPins] = useState<Pin[]>([]);
  const [wireframe, setWireframe] = useState(false);
  const controlsRef = useRef<any>(null);
  const [azimuth, setAzimuth] = useState(0);

  useEffect(() => {
    if (!modelUrl || !active) return;
    let raf = 0;
    const loop = () => {
      const controls = controlsRef.current;
      if (controls?.getAzimuthalAngle) {
        setAzimuth(controls.getAzimuthalAngle());
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [modelUrl, active]);

  if (!modelUrl || !active) {
    return <InstrumentSchematic id={schematicId} active size="inspect" />;
  }

  return (
    <div style={{ position: "relative", width: "100%", height: "100%", minHeight: 220, borderRadius: "50%", overflow: "hidden" }}>
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, 2.6], fov: 36 }}
        gl={{ antialias: true, alpha: true }}
        style={{ background: "radial-gradient(circle at 50% 40%, #1a1d22, #050607)" }}
      >
        <ambientLight intensity={0.35} />
        <directionalLight position={[3, 4, 5]} intensity={0.9} />
        <directionalLight position={[-4, 2, -3]} intensity={0.45} color="#dfb462" />
        <pointLight position={[0, -2, 2]} intensity={0.25} color="#c99a45" />
        <Center>
          <Model url={modelUrl} wireframe={wireframe} />
        </Center>
        <PinTracker onPins={setPins} />
        <OrbitControls ref={controlsRef} enableDamping dampingFactor={0.08} minDistance={1.2} maxDistance={5} />
      </Canvas>

      {/* Degree dial ring */}
      <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}>
        <g transform={`rotate(${(azimuth * 180) / Math.PI} 50 50)`}>
          {Array.from({ length: 72 }).map((_, i) => {
            const a = (i * 5 * Math.PI) / 180;
            const r1 = 46;
            const r2 = i % 6 === 0 ? 41 : 44;
            const x1 = 50 + Math.cos(a - Math.PI / 2) * r1;
            const y1 = 50 + Math.sin(a - Math.PI / 2) * r1;
            const x2 = 50 + Math.cos(a - Math.PI / 2) * r2;
            const y2 = 50 + Math.sin(a - Math.PI / 2) * r2;
            return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={i % 6 === 0 ? "rgba(201,154,69,0.55)" : "rgba(232,226,213,0.22)"} strokeWidth="0.6" />;
          })}
        </g>
      </svg>

      <svg
        aria-hidden="true"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
      >
        {pins.map((pin, i) =>
          pin.visible ? (
            <g key={i}>
              <path d={`M ${pin.x} ${pin.y} Q ${pin.x + 16} ${pin.y - 12} ${pin.x + 28} ${pin.y - 18}`} fill="none" stroke="rgba(201,154,69,0.7)" strokeWidth="0.8" />
              <circle cx={pin.x} cy={pin.y} r="2" fill="#c99a45" />
              <text x={pin.x + 32} y={pin.y - 14} fill="rgba(234,228,215,0.85)" fontSize="9" fontFamily="monospace">
                {pin.name}
              </text>
            </g>
          ) : null,
        )}
      </svg>

      <div
        style={{
          position: "absolute",
          right: 10,
          bottom: 10,
          display: "flex",
          gap: 8,
          fontFamily: "monospace",
          fontSize: 9,
          color: "rgba(234,228,215,0.7)",
        }}
      >
        <span>DRAG TO ORBIT · SCROLL TO ZOOM · [R] RESET VIEW</span>
        <button
          type="button"
          onClick={() => {
            setWireframe((w) => !w);
            playTick();
          }}
          style={{
            padding: "4px 10px",
            background: "rgba(201,154,69,0.14)",
            border: "none",
            borderRadius: 999,
            color: "#dfb462",
            cursor: "pointer",
            fontFamily: "monospace",
            fontSize: 9,
            boxShadow: "0 4px 12px rgba(201,154,69,0.18)",
          }}
        >
          {wireframe ? "SOLID" : "WIREFRAME"}
        </button>
        <button
          type="button"
          onClick={() => controlsRef.current?.reset()}
          style={{
            padding: "4px 10px",
            background: "rgba(234,228,215,0.05)",
            border: "none",
            borderRadius: 999,
            color: "rgba(234,228,215,0.7)",
            cursor: "pointer",
            fontFamily: "monospace",
            fontSize: 9,
            boxShadow: "0 4px 12px rgba(0,0,0,0.25)",
          }}
        >
          R
        </button>
      </div>
    </div>
  );
}
