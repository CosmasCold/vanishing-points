"use client";

/**
 * Development-only character preview for the InvOne investigator.
 *
 * Nothing here is wired into gameplay: it is an isolated stage for inspecting
 * the exported GLB (materials, skin shading, scale, rig, animation clips) on the
 * real target renderer. Route: /dev/character
 *
 * Clip playback is dev-only: Idle, Walk, Crouch and Crawl from
 * /objects/investigator/investigator-surveyor.glb with crossfade switching,
 * clamped frame delta and disabled frustum culling for skinned meshes.
 */

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import {
  InvestigatorRig,
  type InvestigatorRigHandle,
} from "@/components/shared/PlayerCharacterBody";
import {
  HAND_FLASHLIGHT_MOUNT_KEY,
  type InvestigatorHandFlashlightMount,
} from "@/lib/cinematics/flashlightOptics";

const INVESTIGATOR_URL = "/objects/investigator/investigator-surveyor.glb";
const CLIP_ORDER = [
  "BreathingIdle",
  "Idle",
  "Walking",
  "Jogging",
  "Running",
  "CrouchingIdle",
  "CrouchedWalking",
  "Crawling",
  "Jump",
  "Falling",
  "FallingToLanding",
  "ClimbingUpWall",
  "ClimbingLadder",
  "BracedHangShimmy",
  "LeftShimmy",
  "RightShimmy",
  "WalkingTurn180",
  "OpeningDoorInwards",
  "ReachingOut",
  "SittingIdle",
] as const;
type ViewName = "front" | "side" | "close" | "face" | "hand";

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

function OrbitControlsRef({ controlsRef }: { controlsRef: React.MutableRefObject<any> }) {
  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      target={[0, 1.05, 0]}
      minDistance={0.28}
      maxDistance={6}
      maxPolarAngle={Math.PI / 2 + 0.08}
    />
  );
}

function PreviewHandBeam({ torchOn }: { torchOn: boolean }) {
  const { scene } = useThree();
  const spotRef = useRef<THREE.SpotLight>(null);
  const targetRef = useRef<THREE.Object3D>(null);
  const coneRef = useRef<THREE.Mesh>(null);
  const coneUniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color("#ffe8cd") },
      uOpacity: { value: 0 },
    }),
    [],
  );

  const coneGeo = useMemo(() => {
    const length = 3.2;
    const radius = Math.tan(THREE.MathUtils.degToRad(16)) * length;
    const geo = new THREE.CylinderGeometry(0.025, radius, length, 24, 1, true);
    geo.translate(0, -length / 2, 0);
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, []);

  useEffect(() => () => coneGeo.dispose(), [coneGeo]);

  useFrame((_, delta) => {
    const mount = (scene.userData as Record<string, unknown>)[
      HAND_FLASHLIGHT_MOUNT_KEY
    ] as InvestigatorHandFlashlightMount | undefined;
    if (!mount?.active) return;
    mount.sync?.(Math.min(delta, 0.05));

    const beamFactor = torchOn && mount.carried ? Math.max(0, 1 - mount.tuckAmount) : 0;
    if (spotRef.current && targetRef.current) {
      spotRef.current.position.copy(mount.lensWorldPosition);
      targetRef.current.position.copy(mount.targetWorldPosition);
      if (spotRef.current.target !== targetRef.current) {
        spotRef.current.target = targetRef.current;
      }
      spotRef.current.intensity = 18 * beamFactor;
      spotRef.current.updateMatrixWorld();
      targetRef.current.updateMatrixWorld();
    }
    if (coneRef.current) {
      coneRef.current.visible = beamFactor > 0.02;
      coneRef.current.position.copy(mount.lensWorldPosition);
      coneRef.current.quaternion.copy(mount.worldQuaternion);
      coneUniforms.uOpacity.value = 0.08 * beamFactor;
    }
  });

  return (
    <>
      <spotLight
        ref={spotRef}
        color="#ffe8cd"
        intensity={0}
        distance={14}
        angle={THREE.MathUtils.degToRad(26)}
        penumbra={0.8}
        decay={2}
        castShadow
        shadow-camera-near={0.18}
        shadow-mapSize={[512, 512]}
      />
      <object3D ref={targetRef} />
      <mesh ref={coneRef} geometry={coneGeo} visible={false}>
        <shaderMaterial
          transparent
          depthWrite={false}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          uniforms={coneUniforms}
          vertexShader={`
            varying vec3 vLocalPos;
            void main() {
              vLocalPos = position;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `}
          fragmentShader={`
            uniform vec3 uColor;
            uniform float uOpacity;
            varying vec3 vLocalPos;
            void main() {
              float d = clamp(-vLocalPos.z / 3.2, 0.0, 1.0);
              float fade = pow(1.0 - d, 1.7) * smoothstep(0.0, 0.08, d);
              gl_FragColor = vec4(uColor, uOpacity * fade);
            }
          `}
        />
      </mesh>
    </>
  );
}

function CharacterRig({
  url,
  clip,
  fadeDuration,
  torchOn,
  onClips,
  setClipRef,
  setTorchRef,
}: {
  url: string;
  clip: string;
  fadeDuration: number;
  torchOn: boolean;
  onClips: (names: string[]) => void;
  setClipRef: React.MutableRefObject<(name: string) => void>;
  setTorchRef: React.MutableRefObject<(lit: boolean) => void>;
}) {
  const rigRef = useRef<InvestigatorRigHandle | null>(null);
  const { scene } = useThree();
  const clipStartRef = useRef(clip);
  clipStartRef.current = clip;

  const handleReady = useCallback(() => {
    const names = rigRef.current?.getClips() ?? [];
    onClips(names);
    if (clipStartRef.current && names.includes(clipStartRef.current)) {
      rigRef.current?.play(clipStartRef.current, 0.001, { loop: true, timeScale: 1 });
    }
  }, [onClips]);

  useEffect(() => {
    rigRef.current?.play(clip, Math.max(0.001, fadeDuration), { loop: true, timeScale: 1 });
  }, [clip, fadeDuration]);

  useEffect(() => {
    const api = {
      clips: () => rigRef.current?.getClips() ?? [],
      setClip: (name: string) => setClipRef.current(name),
      getClip: () => rigRef.current?.getCurrentClip() ?? "",
      getTime: () => rigRef.current?.getTime() ?? 0,
      getWeight: () => rigRef.current?.getWeight() ?? 0,
      getActiveActionCount: () => rigRef.current?.getActiveActionCount() ?? 0,
      setTorchOn: (lit: boolean) => setTorchRef.current(lit),
      getTorchState: () => {
        const m = (scene.userData as Record<string, unknown>)[
          HAND_FLASHLIGHT_MOUNT_KEY
        ] as InvestigatorHandFlashlightMount | undefined;
        if (!m) return null;
        return {
          active: m.active,
          carried: m.carried,
          tucked: m.tucked,
          tuckAmount: Number(m.tuckAmount.toFixed(3)),
          worldPosition: m.worldPosition.toArray().map((n) => Number(n.toFixed(3))),
          lensWorldPosition: m.lensWorldPosition.toArray().map((n) => Number(n.toFixed(3))),
          targetWorldPosition: m.targetWorldPosition.toArray().map((n) => Number(n.toFixed(3))),
        };
      },
    };
    (window as unknown as { __characterPreview?: typeof api }).__characterPreview = api;
    return () => {
      delete (window as unknown as { __characterPreview?: typeof api }).__characterPreview;
    };
  }, [scene, setClipRef, setTorchRef]);

  return (
    <Suspense fallback={null}>
      <InvestigatorRig
        ref={rigRef}
        modelUrl={url}
        initialClip={clip}
        castShadow
        receiveShadow
        hideHead={false}
        equipFlashlight
        torchLit={torchOn}
        aimSource="forward"
        onReady={handleReady}
      />
    </Suspense>
  );
}

function Scene({
  url,
  clip,
  fadeDuration,
  torchOn,
  view,
  viewNonce,
  onClips,
  setClipRef,
  setTorchRef,
}: {
  url: string;
  clip: string;
  fadeDuration: number;
  torchOn: boolean;
  view: ViewName;
  viewNonce: number;
  onClips: (names: string[]) => void;
  setClipRef: React.MutableRefObject<(name: string) => void>;
  setTorchRef: React.MutableRefObject<(lit: boolean) => void>;
}) {
  const controlsRef = useRef<any>(null);
  const { camera, scene } = useThree();

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    if (view === "face") {
      controls.target.set(0.0, 1.56, 0.04);
      camera.position.set(0.22, 1.60, 0.56);
      controls.update();
      return;
    }
    if (view === "hand") {
      const mount = (scene.userData as Record<string, unknown>)[
        HAND_FLASHLIGHT_MOUNT_KEY
      ] as InvestigatorHandFlashlightMount | undefined;
      const anchor = mount?.active
        ? mount.worldPosition.clone()
        : new THREE.Vector3(-0.18, 1.25, 0.35);
      controls.target.copy(anchor);
      camera.position.set(anchor.x - 0.36, anchor.y + 0.16, anchor.z + 0.38);
      controls.update();
      return;
    }
    const lowCrawl = clip.includes("Crawl") || clip.includes("FallFlat");
    const lowCrouch = clip.includes("Crouch") || clip.includes("Sit") || clip.includes("Kneel");
    const targetY = lowCrawl ? 0.42 : lowCrouch ? 0.72 : 1.0;
    const target = new THREE.Vector3(0, targetY, 0);
    const dist = view === "close" ? (lowCrawl ? 1.15 : 1.45) : 3.1;
    const pos =
      view === "side"
        ? new THREE.Vector3(dist, targetY + 0.3, 0.15)
        : view === "close"
          ? new THREE.Vector3(0.55, targetY + 0.35, dist)
          : new THREE.Vector3(0, targetY + 0.28, dist);
    camera.position.copy(pos);
    controls.target.copy(target);
    controls.update();
  }, [view, viewNonce, clip, camera, scene]);

  return (
    <>
      <color attach="background" args={["#0d0f11"]} />
      <fog attach="fog" args={["#0d0f11", 6, 16]} />
      <StudioLights />
      <CharacterRig
        url={url}
        clip={clip}
        fadeDuration={fadeDuration}
        torchOn={torchOn}
        onClips={onClips}
        setClipRef={setClipRef}
        setTorchRef={setTorchRef}
      />
      <PreviewHandBeam torchOn={torchOn} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[3.2, 64]} />
        <meshStandardMaterial color="#2a2d30" roughness={0.95} metalness={0} />
      </mesh>
      <ContactShadows position={[0, 0.005, 0]} opacity={0.55} scale={6} blur={2.4} far={2.6} />
      <OrbitControlsRef controlsRef={controlsRef} />
    </>
  );
}

function CharacterPreviewInner() {
  const searchParams = useSearchParams();
  const modelUrl = searchParams.get("model") || INVESTIGATOR_URL;

  const [clipNames, setClipNames] = useState<string[]>([]);
  const [clip, setClip] = useState<string>("BreathingIdle");
  const [fadeDuration, setFadeDuration] = useState(0.3);
  const [torchOn, setTorchOn] = useState(true);
  const [autoCycle, setAutoCycle] = useState(false);
  const [view, setView] = useState<ViewName>("front");
  const [viewNonce, setViewNonce] = useState(0);
  const setClipRef = useRef<(name: string) => void>(() => {});
  const setTorchRef = useRef<(lit: boolean) => void>(() => {});

  setClipRef.current = useCallback((name: string) => setClip(name), []);
  setTorchRef.current = useCallback((lit: boolean) => setTorchOn(lit), []);

  const onClips = useCallback((names: string[]) => {
    setClipNames(names);
    setClip((current) => {
      if (names.includes(current)) return current;
      return names.includes("BreathingIdle")
        ? "BreathingIdle"
        : names.includes("Idle")
          ? "Idle"
          : (names[0] ?? current);
    });
  }, []);

  const available = useMemo(() => {
    const list: string[] = [];
    for (const name of CLIP_ORDER) if (clipNames.includes(name)) list.push(name);
    for (const name of clipNames) if (!list.includes(name)) list.push(name);
    return list;
  }, [clipNames]);

  useEffect(() => {
    if (!autoCycle) return;
    const id = window.setInterval(() => {
      setClip((current) => {
        const list = available.length > 0 ? available : [...CLIP_ORDER];
        const idx = list.indexOf(current);
        return list[(idx + 1 + list.length) % list.length];
      });
    }, 1800);
    return () => window.clearInterval(id);
  }, [autoCycle, available]);

  const pickView = useCallback((next: ViewName) => {
    setView(next);
    setViewNonce((n) => n + 1);
  }, []);

  return (
    <div style={{ position: "fixed", inset: 0, background: "#0d0f11" }}>
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ fov: 34, near: 0.05, far: 60, position: [0, 1.28, 3.1] }}
        gl={{
          antialias: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.0,
        }}>
        <Scene
          url={modelUrl}
          clip={clip}
          fadeDuration={fadeDuration}
          torchOn={torchOn}
          view={view}
          viewNonce={viewNonce}
          onClips={onClips}
          setClipRef={setClipRef}
          setTorchRef={setTorchRef}
        />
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
        <div style={{ color: "#c9d1d9", fontSize: 13, letterSpacing: "0.16em" }}>CHARACTER TEST</div>
        <div>{modelUrl}</div>
        <div>drag to orbit · scroll to dolly</div>
      </div>

      <div
        style={{
          position: "absolute",
          left: 18,
          bottom: 18,
          maxWidth: 780,
          padding: "12px 14px",
          borderRadius: 8,
          border: "1px solid rgba(139,148,158,0.35)",
          background: "rgba(13,15,17,0.86)",
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          fontSize: 11,
          letterSpacing: "0.06em",
          color: "#c9d1d9",
          lineHeight: 1.8,
          pointerEvents: "auto",
        }}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", maxHeight: "20vh", overflowY: "auto", paddingRight: 4 }}>
          <span style={{ color: "#8b949e" }}>CLIP</span>
          {(available.length > 0 ? available : [...CLIP_ORDER]).map((name) => (
            <button
              key={name}
              type="button"
              data-clip={name}
              onClick={() => setClip(name)}
              style={{
                fontFamily: "inherit",
                fontSize: 11,
                letterSpacing: "0.08em",
                padding: "4px 10px",
                borderRadius: 4,
                border: `1px solid ${clip === name ? "#58a6ff" : "rgba(139,148,158,0.45)"}`,
                background: clip === name ? "rgba(88,166,255,0.18)" : "rgba(255,255,255,0.03)",
                color: clip === name ? "#c9d1d9" : "#8b949e",
                cursor: "pointer",
              }}>
              {name}
            </button>
          ))}
          <button
            type="button"
            data-auto-cycle
            onClick={() => setAutoCycle((v) => !v)}
            style={{
              fontFamily: "inherit",
              fontSize: 11,
              letterSpacing: "0.08em",
              padding: "4px 10px",
              borderRadius: 4,
              border: `1px solid ${autoCycle ? "#58a6ff" : "rgba(139,148,158,0.45)"}`,
              background: autoCycle ? "rgba(88,166,255,0.18)" : "rgba(255,255,255,0.03)",
              color: autoCycle ? "#c9d1d9" : "#8b949e",
              cursor: "pointer",
            }}>
            {autoCycle ? "STOP CROSSFADE CYCLE" : "CROSSFADE CYCLE"}
          </button>
        </div>

        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginTop: 6 }}>
          <label style={{ display: "flex", gap: 6, alignItems: "center", color: "#8b949e" }}>
            FADE
            <input
              type="range"
              min={0}
              max={0.75}
              step={0.05}
              value={fadeDuration}
              onChange={(e) => setFadeDuration(Number(e.target.value))}
              style={{ width: 110 }}
            />
            <span style={{ color: "#c9d1d9", minWidth: 34 }}>{fadeDuration.toFixed(2)}s</span>
          </label>
          <span style={{ color: "#8b949e" }}>VIEW</span>
          {(["front", "side", "close", "face", "hand"] as ViewName[]).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => pickView(v)}
              style={{
                fontFamily: "inherit",
                fontSize: 11,
                letterSpacing: "0.08em",
                padding: "3px 8px",
                borderRadius: 4,
                border: `1px solid ${view === v ? "#58a6ff" : "rgba(139,148,158,0.45)"}`,
                background: view === v ? "rgba(88,166,255,0.18)" : "rgba(255,255,255,0.03)",
                color: view === v ? "#c9d1d9" : "#8b949e",
                cursor: "pointer",
              }}>
              {v.toUpperCase()}
            </button>
          ))}
          <button
            type="button"
            data-torch-toggle
            onClick={() => setTorchOn((v) => !v)}
            style={{
              fontFamily: "inherit",
              fontSize: 11,
              letterSpacing: "0.08em",
              padding: "3px 9px",
              borderRadius: 4,
              border: `1px solid ${torchOn ? "#f2b866" : "rgba(139,148,158,0.45)"}`,
              background: torchOn ? "rgba(242,184,102,0.18)" : "rgba(255,255,255,0.03)",
              color: torchOn ? "#f5d7a3" : "#8b949e",
              cursor: "pointer",
            }}>
            {torchOn ? "TORCH: ON" : "TORCH: OFF"}
          </button>
        </div>
        <div style={{ color: "#8b949e", marginTop: 4 }}>
          active: <span style={{ color: "#c9d1d9" }}>{clip}</span> · clips in GLB:{" "}
          <span style={{ color: "#c9d1d9" }}>{clipNames.length > 0 ? `${clipNames.length} clips` : "loading"}</span>
        </div>
      </div>
    </div>
  );
}

export default function CharacterPreviewPage() {
  return (
    <Suspense fallback={null}>
      <CharacterPreviewInner />
    </Suspense>
  );
}
