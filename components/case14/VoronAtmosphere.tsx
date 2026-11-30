"use client";

import React, { useEffect } from "react";
import VoronNightHdri from "./VoronNightHdri";
import VoronColdBreath from "./VoronColdBreath";

/** Restrained procedural wind bed and occasional lattice creak. */
function useVoronAmbience() {
  useEffect(() => {
    let ctx: AudioContext | null = null;
    let gain: GainNode | null = null;
    let stopped = false;
    let creakTimer: ReturnType<typeof setTimeout> | null = null;

    const creak = () => {
      if (!ctx || stopped) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 180 + Math.random() * 160;
      filter.Q.value = 3.5;
      osc.type = "sawtooth";
      osc.frequency.value = 42 + Math.random() * 26;
      g.gain.value = 0;
      osc.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      const t = ctx.currentTime;
      g.gain.linearRampToValueAtTime(0.010 + Math.random() * 0.012, t + 1.4);
      g.gain.linearRampToValueAtTime(0, t + 3.6 + Math.random() * 2);
      osc.start(t);
      osc.stop(t + 6);
      creakTimer = setTimeout(creak, 12000 + Math.random() * 26000);
    };

    const start = () => {
      if (ctx) return;
      try {
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        let last = 0;
        for (let i = 0; i < data.length; i++) {
          const white = Math.random() * 2 - 1;
          last = (last + 0.02 * white) / 1.02;
          data[i] = last * 3.2;
        }
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.loop = true;
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 420;
        gain = ctx.createGain();
        gain.gain.value = 0;
        src.connect(lp);
        lp.connect(gain);
        gain.connect(ctx.destination);
        src.start();
        gain.gain.linearRampToValueAtTime(0.055, ctx.currentTime + 4);
        creakTimer = setTimeout(creak, 9000);
      } catch {
        /* ambience is optional and must never break the scene */
      }
    };

    window.addEventListener("pointerdown", start, { once: true });
    window.addEventListener("keydown", start, { once: true });
    return () => {
      stopped = true;
      window.removeEventListener("pointerdown", start);
      window.removeEventListener("keydown", start);
      if (creakTimer) clearTimeout(creakTimer);
      if (gain && ctx) {
        try {
          gain.gain.cancelScheduledValues(ctx.currentTime);
          gain.gain.setValueAtTime(0, ctx.currentTime);
        } catch {
          /* ignore */
        }
      }
      ctx?.close().catch(() => undefined);
    };
  }, []);
}

export default function VoronAtmosphere() {
  useVoronAmbience();

  return (
    <group name="voron-atmosphere">
      {/* Linear fog with gentle roll-off so all buildings across the 400m facility remain crisp and visible */}
      <fog attach="fog" args={["#101c2e", 120, 1100]} />
      <VoronNightHdri />
      <VoronColdBreath />
    </group>
  );
}
