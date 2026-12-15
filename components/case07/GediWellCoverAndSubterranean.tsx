"use client";

/**
 * Interactive stone cover for the Mosque of the Long Conduit well (-10.8, 81.0),
 * plus subterranean basin water surface and controlled low-intensity lighting.
 */

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useGameStore } from "@/stores/gameStore";
import { groundHeight } from "./gediLayout";
import { LONG_CONDUIT_WELL } from "./gediP5AWellDiscovery";

export const WELL_OPEN_REF_ID = "GEDI-MLC-WELL-OPEN";

/** Procedural low-frequency stone-slide and settle audio when opening the well. */
export function playStoneCoverAudio() {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const dur = 1.45;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const t = i / ctx.sampleRate;
      const env = Math.sin(Math.min(1, t / 0.18) * (Math.PI / 2)) * Math.max(0, 1 - t / dur);
      const grind = (Math.random() * 2 - 1) * 0.32;
      const rumble = Math.sin(2 * Math.PI * 52 * t) * 0.25;
      data[i] = (grind + rumble) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 260;
    const gain = ctx.createGain();
    gain.gain.value = 0.42;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    src.onended = () => ctx.close().catch(() => {});
  } catch {
    // Ignore audio context restrictions in headless/automated browsers.
  }
}

export default function GediWellCoverAndSubterranean({
  showSubterraneanEffects = true,
}: {
  showSubterraneanEffects?: boolean;
}) {
  const wellOpen = useGameStore((s) =>
    s.archiveRefsRevealed.includes(WELL_OPEN_REF_ID),
  );
  const surfaceWellY = useMemo(
    () => groundHeight(LONG_CONDUIT_WELL.x, LONG_CONDUIT_WELL.z),
    [],
  );
  const subY = surfaceWellY - LONG_CONDUIT_WELL.shaftDepth;

  const coverRef = useRef<THREE.Group>(null);
  const progressRef = useRef(wellOpen ? 1 : 0);
  const prevOpenRef = useRef(wellOpen);

  useEffect(() => {
    if (wellOpen && !prevOpenRef.current) {
      playStoneCoverAudio();
    }
    prevOpenRef.current = wellOpen;
  }, [wellOpen]);

  useFrame((_, delta) => {
    const g = coverRef.current;
    if (!g) return;
    const target = wellOpen ? 1 : 0;
    if (progressRef.current !== target) {
      const step = Math.min(1, delta / 1.6);
      progressRef.current =
        target > progressRef.current
          ? Math.min(1, progressRef.current + step)
          : Math.max(0, progressRef.current - step);
    }
    const t = progressRef.current;
    const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    g.position.set(
      LONG_CONDUIT_WELL.x + 0.28 * ease,
      surfaceWellY + LONG_CONDUIT_WELL.rimHeight + 0.12,
      LONG_CONDUIT_WELL.z + 2.45 * ease,
    );
    g.rotation.y = 0.18 * ease;
  });

  return (
    <group name="gedi-p5a-well-and-subterranean-fx">
      {/* Operable heavy coral-rag well cover */}
      <group
        ref={coverRef}
        name="gedi-mlc-well-cover"
        position={[
          LONG_CONDUIT_WELL.x + (wellOpen ? 0.28 : 0),
          surfaceWellY + LONG_CONDUIT_WELL.rimHeight + 0.12,
          LONG_CONDUIT_WELL.z + (wellOpen ? 2.45 : 0),
        ]}
        rotation={[0, wellOpen ? 0.18 : 0, 0]}
      >
        <mesh castShadow receiveShadow>
          <boxGeometry args={[2.46, 0.24, 2.46]} />
          <meshStandardMaterial color="#a79b84" roughness={0.94} />
        </mesh>
        <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.95, 0.08, 1.95]} />
          <meshStandardMaterial color="#857a68" roughness={0.96} />
        </mesh>
      </group>

      {showSubterraneanEffects && (
        <group name="gedi-p5a-subterranean-water-and-lights">
          {/* Shallow central water basin surface */}
          <mesh
            position={[4.0, subY - 0.09, LONG_CONDUIT_WELL.z]}
            rotation={[-Math.PI / 2, 0, 0]}
            receiveShadow
          >
            <planeGeometry args={[3.55, 3.55]} />
            <meshStandardMaterial
              color="#223638"
              roughness={0.14}
              metalness={0.35}
              transparent
              opacity={0.86}
            />
          </mesh>

          {/* Controlled subterranean lighting (only inside shaft & chamber) */}
          <pointLight
            position={[LONG_CONDUIT_WELL.x + 0.4, subY + 2.3, LONG_CONDUIT_WELL.z]}
            color="#9db5ad"
            intensity={1.35}
            distance={9}
            decay={2}
          />
          <pointLight
            position={[1.8, subY + 3.1, LONG_CONDUIT_WELL.z]}
            color="#cbb59a"
            intensity={1.65}
            distance={14}
            decay={2}
          />
          <pointLight
            position={[6.8, subY + 3.1, LONG_CONDUIT_WELL.z]}
            color="#8ea69f"
            intensity={1.45}
            distance={14}
            decay={2}
          />
        </group>
      )}
    </group>
  );
}
