"use client";

import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Environment } from "@react-three/drei";
import VallencourtColdBreath from "./VallencourtColdBreath";

/**
 * Vallencourt's sky is the St. Elmo environment, adapted for a late-November afternoon.
 *
 * St. Elmo lights its night exterior from `EveningSkyHDRI045B` with the environment crushed to
 * 0.008 so only the moon-washed cloud survives. Vallencourt reuses that same HDRI as its sky
 * dome, but it is the *only* sky here: the environment is opened up to a believable overcast
 * fill, rotated so the bright quarter of the sky sits behind the south-east shoulder of the
 * house and rakes across the east front, and the sun adds a soft directional read on top.
 * The background stays the painted overcast dome rather than the HDRI itself, because the raw
 * evening sky carries a low warm sun that would break the cold, sunless November grade.
 */
export const VALLENCOURT_SKY = {
  /** St. Elmo's own HDRI — the shared baseline environment for the estate. */
  file: "/objects/case01/EveningSkyHDRI045B_1K_HDR.exr",
  /** Radians. Puts the sky's brightest quarter over the south-east, grazing the entrance front. */
  rotation: 2.05,
  environmentIntensity: 0.62,
  fogColor: "#6f7c88",
  fogNear: 58,
  fogFar: 330,
  background: "#5b6874",
} as const;

function useVallencourtAmbience() {
  useEffect(() => {
    let ctx: AudioContext | null = null;
    let windGain: GainNode | null = null;
    let creakTimer: ReturnType<typeof setTimeout> | null = null;
    let stopped = false;

    const creak = () => {
      if (!ctx || stopped) return;
      try {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = 140 + Math.random() * 140;
        bp.Q.value = 4.2;
        osc.type = "sawtooth";
        osc.frequency.value = 38 + Math.random() * 20;
        g.gain.value = 0;
        osc.connect(bp);
        bp.connect(g);
        g.connect(ctx.destination);
        const t = ctx.currentTime;
        g.gain.linearRampToValueAtTime(0.009 + Math.random() * 0.008, t + 1.2);
        g.gain.linearRampToValueAtTime(0, t + 3.2 + Math.random() * 1.5);
        osc.start(t);
        osc.stop(t + 5.2);
      } catch {
        /* ignore audio error */
      }
      creakTimer = setTimeout(creak, 14000 + Math.random() * 24000);
    };

    const start = () => {
      if (ctx) return;
      try {
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        const buf = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
        const ch = buf.getChannelData(0);
        let last = 0;
        for (let i = 0; i < ch.length; i++) {
          const white = Math.random() * 2 - 1;
          last = (last + 0.018 * white) / 1.018;
          ch[i] = last * 3.0;
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 340;
        windGain = ctx.createGain();
        windGain.gain.value = 0;
        src.connect(lp);
        lp.connect(windGain);
        windGain.connect(ctx.destination);
        src.start();
        windGain.gain.linearRampToValueAtTime(0.048, ctx.currentTime + 3.5);
        creakTimer = setTimeout(creak, 10000);
      } catch {
        /* ambience is optional */
      }
    };

    window.addEventListener("pointerdown", start, { once: true });
    window.addEventListener("keydown", start, { once: true });
    return () => {
      stopped = true;
      window.removeEventListener("pointerdown", start);
      window.removeEventListener("keydown", start);
      if (creakTimer) clearTimeout(creakTimer);
      if (windGain && ctx) {
        try {
          windGain.gain.cancelScheduledValues(ctx.currentTime);
          windGain.gain.setValueAtTime(0, ctx.currentTime);
        } catch {
          /* ignore */
        }
      }
      ctx?.close().catch(() => undefined);
    };
  }, []);
}

export default function VallencourtAtmosphere() {
  useVallencourtAmbience();

  const skyDome = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext("2d")!;

    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, "#2f3b48");
    grad.addColorStop(0.4, "#4e5d6b");
    grad.addColorStop(0.6, "#78848d");
    grad.addColorStop(0.78, "#9aa3a8");
    grad.addColorStop(1.0, "#3d4750");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    // Velvet smooth atmospheric cloud veil without banding
    for (let i = 0; i < 40; i++) {
      const cx = Math.random() * 1024;
      const cy = 60 + Math.random() * 250;
      const rx = 140 + Math.random() * 220;
      const rg = ctx.createRadialGradient(cx, cy, 10, cx, cy, rx);
      const bright = Math.random() > 0.45;
      rg.addColorStop(0, bright ? "rgba(138, 150, 162, 0.08)" : "rgba(42, 50, 62, 0.07)");
      rg.addColorStop(1, "rgba(89, 104, 118, 0)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, rx * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dither the gradient: an 8-bit sky ramp bands badly across a 50° field of view.
    const img = ctx.getImageData(0, 0, 1024, 512);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 3.2;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    ctx.putImageData(img, 0, 0);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false, fog: false });
    const geo = new THREE.SphereGeometry(420, 48, 28);
    return { tex, mat, geo };
  }, []);

  useEffect(() => {
    return () => {
      skyDome.geo.dispose();
      skyDome.mat.dispose();
      skyDome.tex.dispose();
    };
  }, [skyDome]);

  const skyMeshRef = useRef<THREE.Mesh>(null);
  useFrame(({ camera }) => {
    if (skyMeshRef.current) {
      skyMeshRef.current.position.copy(camera.position);
    }
  });

  return (
    <group name="vallencourt-atmosphere">
      <color attach="background" args={[VALLENCOURT_SKY.background]} />
      {/* Late-afternoon November mist: it gathers in the park and along the terrace, but stays
          off the stone so the façade keeps its contrast and the roofline its silhouette. */}
      <fog attach="fog" args={[VALLENCOURT_SKY.fogColor, VALLENCOURT_SKY.fogNear, VALLENCOURT_SKY.fogFar]} />
      <mesh ref={skyMeshRef} geometry={skyDome.geo} material={skyDome.mat} renderOrder={-10} frustumCulled={false} />
      <Environment
        files={VALLENCOURT_SKY.file}
        environmentIntensity={VALLENCOURT_SKY.environmentIntensity}
        environmentRotation={[0, VALLENCOURT_SKY.rotation, 0]}
      />
      <VallencourtColdBreath />
    </group>
  );
}
