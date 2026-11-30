"use client";

/**
 * /dev/invone — direct Unreal MetaHuman FBX evaluation preview.
 *
 * Loads the original `InvOne_FullBody.fbx` with three.js FBXLoader. No Blender,
 * no GLB conversion, no replacement geometry: this page exists only to answer
 * "does the original MetaHuman export load and deform correctly in three.js?".
 */

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, ContactShadows } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import {
  InvOneFbxCharacter,
  InvOneFbxStats,
  INVONE_FBX_URL,
} from "@/components/character/InvOneFbxCharacter";

type ViewName = "full" | "front" | "side" | "face";

const VIEWS: Record<ViewName, { pos: [number, number, number]; target: [number, number, number] }> = {
  full: { pos: [0.5, 1.25, 3.4], target: [0, 0.95, 0] },
  front: { pos: [0, 1.2, 2.7], target: [0, 1.0, 0] },
  side: { pos: [2.8, 1.2, 0.1], target: [0, 1.0, 0] },
  face: { pos: [0.26, 1.67, 0.9], target: [0, 1.63, 0] },
};

function CameraRig({ view, controls }: { view: ViewName; controls: React.RefObject<OrbitControlsImpl | null> }) {
  const { camera } = useThree();
  useEffect(() => {
    const v = VIEWS[view];
    camera.position.set(...v.pos);
    if (controls.current) {
      controls.current.target.set(...v.target);
      controls.current.update();
    } else {
      camera.lookAt(new THREE.Vector3(...v.target));
    }
  }, [view, camera, controls]);
  return null;
}

function Fps({ onFps }: { onFps: (fps: number) => void }) {
  const acc = useRef({ frames: 0, time: 0 });
  useFrame((_state, delta) => {
    acc.current.frames += 1;
    acc.current.time += delta;
    if (acc.current.time >= 0.5) {
      onFps(acc.current.frames / acc.current.time);
      acc.current.frames = 0;
      acc.current.time = 0;
    }
  });
  return null;
}

export default function InvOneFbxPage() {
  const [stats, setStats] = useState<InvOneFbxStats | null>(null);
  const [fps, setFps] = useState(0);
  const [view, setView] = useState<ViewName>("full");
  const [poseTest, setPoseTest] = useState(false);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  const onStats = useCallback((s: InvOneFbxStats) => setStats(s), []);
  const onFps = useCallback((f: number) => setFps(Math.round(f)), []);

  if (process.env.NODE_ENV !== "development") {
    return (
      <main className="min-h-screen flex items-center justify-center bg-neutral-950 font-mono text-sm text-neutral-400">
        Development-only character preview.
      </main>
    );
  }

  const missing = [
    stats?.textureSlots === 0 && "no texture slots (material is M_FullBody_Clay)",
    stats?.morphTargets.length === 0 && "no facial morph targets in the FBX",
    stats?.animations.length === 0 && "no animation clips in the FBX",
  ].filter(Boolean) as string[];

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#101317]">
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{ position: VIEWS.full.pos, fov: 38, near: 0.03, far: 40 }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
      >
        <color attach="background" args={["#101317"]} />
        <ambientLight intensity={0.45} color="#b9c8dc" />
        <directionalLight
          position={[2.2, 3.4, 2.6]}
          intensity={2.6}
          color="#fff2e0"
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-bias={-0.0004}
          shadow-normalBias={0.02}
        />
        <directionalLight position={[-2.6, 2.1, 1.4]} intensity={0.8} color="#8fb3df" />
        <directionalLight position={[0.4, 2.6, -3.0]} intensity={1.2} color="#cddcf2" />

        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[5, 64]} />
          <meshStandardMaterial color="#191d22" roughness={0.95} />
        </mesh>
        <ContactShadows position={[0, 0.005, 0]} opacity={0.55} scale={3.6} blur={2.4} far={3} resolution={1024} />

        <Suspense fallback={null}>
          <InvOneFbxCharacter poseTest={poseTest} onStats={onStats} />
        </Suspense>

        <CameraRig view={view} controls={controlsRef} />
        <Fps onFps={onFps} />
        <OrbitControls
          ref={controlsRef}
          makeDefault
          target={VIEWS.full.target}
          minDistance={0.3}
          maxDistance={9}
          enableDamping
          dampingFactor={0.08}
        />
      </Canvas>

      <aside className="fixed top-4 left-4 z-20 w-80 rounded border border-slate-700/70 bg-slate-950/85 p-3 font-mono text-[11px] leading-relaxed text-slate-200 backdrop-blur">
        <div className="mb-1 font-bold tracking-wider text-amber-300">INVONE · METAHUMAN FBX (DIRECT)</div>
        <div className="mb-2 break-all text-[10px] text-slate-400">{INVONE_FBX_URL}</div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-slate-300">
          <span>Meshes</span><span>{stats ? `${stats.meshes} (${stats.skinnedMeshes} skinned)` : "…"}</span>
          <span>Bones</span><span>{stats?.bones ?? "…"}</span>
          <span>Triangles</span><span>{stats ? stats.triangles.toLocaleString() : "…"}</span>
          <span>Morph targets</span><span>{stats?.morphTargets.length ?? "…"}</span>
          <span>Animations</span><span>{stats?.animations.length ?? "…"}</span>
          <span>UV sets</span><span>{stats?.uvSets ?? "…"}</span>
          <span>Textures</span><span>{stats?.textureSlots ?? "…"}</span>
          <span>Height</span><span>{stats ? `${stats.heightMeters.toFixed(2)} m` : "…"}</span>
          <span>FPS</span><span className={fps && fps < 45 ? "text-amber-400" : "text-emerald-400"}>{fps || "…"}</span>
        </div>

        <div className="mt-2 text-[10px] text-slate-400">
          Material: <span className="text-slate-200">{stats?.materials.join(", ") ?? "…"}</span>
        </div>

        <div className="mt-3 text-[10px] uppercase tracking-wider text-slate-500">View</div>
        <div className="mt-1 flex gap-1">
          {(Object.keys(VIEWS) as ViewName[]).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className={`rounded border px-2 py-0.5 ${
                view === v
                  ? "border-amber-400/70 bg-amber-400/15 text-amber-200"
                  : "border-slate-600 bg-slate-800/70 hover:bg-slate-700"
              }`}
            >
              {v}
            </button>
          ))}
        </div>

        <div className="mt-3 text-[10px] uppercase tracking-wider text-slate-500">Rig test (runtime only)</div>
        <div className="mt-1 flex gap-1">
          <button
            type="button"
            onClick={() => setPoseTest((v) => !v)}
            className={`rounded border px-2 py-0.5 ${
              poseTest
                ? "border-sky-400/70 bg-sky-400/15 text-sky-200"
                : "border-slate-600 bg-slate-800/70 hover:bg-slate-700"
            }`}
          >
            {poseTest ? "reset pose" : "pose arm + head"}
          </button>
        </div>

        {stats && missing.length > 0 && (
          <div className="mt-3 border-t border-slate-700/70 pt-2 text-[10px] text-amber-400/90">
            {missing.map((m) => (
              <div key={m}>· {m}</div>
            ))}
          </div>
        )}
      </aside>

      <div className="fixed bottom-4 left-4 z-20 font-mono text-[10px] text-slate-500">
        drag = orbit · wheel = zoom · right-drag = pan
      </div>
    </main>
  );
}
