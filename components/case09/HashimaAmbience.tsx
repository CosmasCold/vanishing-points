"use client";
import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
/** Local environmental bed; shared unified footfall events still own footsteps. */
export default function HashimaAmbience() {
  const sound = useRef<{
    context: AudioContext;
    wind: GainNode;
    surf: GainNode;
  } | null>(null);
  const elapsed = useRef(0);
  useEffect(() => {
    const context = new AudioContext(),
      buffer = context.createBuffer(
        1,
        context.sampleRate * 8,
        context.sampleRate,
      ),
      channel = buffer.getChannelData(0);
    let brown = 0,
      seed = 841;
    for (let i = 0; i < channel.length; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const n = seed / 2147483648 - 1;
      brown = (brown + 0.025 * n) / 1.025;
      channel[i] = brown * 3.5;
    }
    const sources: AudioBufferSourceNode[] = [];
    const nodes: AudioNode[] = [];
    const layer = (frequency: number, gain: number) => {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = frequency;
      const amp = context.createGain();
      amp.gain.value = gain;
      source.connect(filter).connect(amp).connect(context.destination);
      source.start();
      sources.push(source);
      nodes.push(filter, amp);
      return amp;
    };
    sound.current = {
      context,
      wind: layer(1800, 0.065),
      surf: layer(380, 0.085),
    };
    const resume = () => {
      if (context.state === "suspended") void context.resume();
    };
    window.addEventListener("pointerdown", resume);
    window.addEventListener("keydown", resume);
    return () => {
      sound.current = null;
      window.removeEventListener("pointerdown", resume);
      window.removeEventListener("keydown", resume);
      for (const s of sources) {
        s.stop();
        s.disconnect();
      }
      for (const n of nodes) n.disconnect();
      void context.close();
    };
  }, []);
  useFrame(({ camera }, dt) => {
    elapsed.current += dt;
    const s = sound.current;
    if (!s || s.context.state !== "running") return;
    const t = elapsed.current;
    const sheltered =
      camera.position.x < -20 &&
      camera.position.z < 155 &&
      camera.position.z > -180;
    const cover = sheltered ? 0.35 : 1;
    s.wind.gain.setTargetAtTime(
      (0.045 + 0.02 * Math.sin(t * 0.17)) * cover,
      s.context.currentTime,
      0.6,
    );
    s.surf.gain.setTargetAtTime(
      (0.06 + 0.035 * Math.pow(0.5 + 0.5 * Math.sin(t * 0.73), 2)) *
        (sheltered ? 0.5 : 1),
      s.context.currentTime,
      0.4,
    );
  });
  return null;
}
