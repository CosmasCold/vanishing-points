"use client";

import { useEffect, useRef } from "react";

/**
 * Target volume levels for St. Elmo subscenes.
 * Initial exterior target is 0.15.
 */
const SUB_SCENE_VOLUMES: Record<string, number> = {
  exterior: 0.15,
  "keeper-house-interior": 0.03,
  "keeper-house-cellar": 0.01,
  "lighthouse-interior": 0.02,
  "shed-interior": 0.05,
};

const CROSSFADE_SEC = 2.0;

export default function StElmoOceanAmbience({ subScene }: { subScene: string }) {
  const audioCtxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const bufferRef = useRef<AudioBuffer | null>(null);
  const isPlayingRef = useRef(false);
  const scheduledTimersRef = useRef<number[]>([]);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const targetVolRef = useRef(SUB_SCENE_VOLUMES[subScene] ?? 0.15);

  targetVolRef.current = SUB_SCENE_VOLUMES[subScene] ?? 0.15;

  // React to subScene volume changes smoothly
  useEffect(() => {
    const gainNode = masterGainRef.current;
    const ctx = audioCtxRef.current;
    if (!gainNode || !ctx) return;
    const target = SUB_SCENE_VOLUMES[subScene] ?? 0.15;
    const now = ctx.currentTime;
    gainNode.gain.cancelScheduledValues(now);
    gainNode.gain.setValueAtTime(gainNode.gain.value, now);
    gainNode.gain.linearRampToValueAtTime(target, now + 1.2);
  }, [subScene]);

  useEffect(() => {
    let unmounted = false;

    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

    if (!AudioContextClass) {
      console.warn("[StElmoOcean] Web Audio API is not supported in this browser.");
      return;
    }

    const ctx = new AudioContextClass();
    audioCtxRef.current = ctx;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    masterGain.connect(ctx.destination);
    masterGainRef.current = masterGain;

    // Helper to resume context on player interaction if suspended
    const ensureContextRunning = async () => {
      if (ctx.state === "suspended") {
        try {
          await ctx.resume();
        } catch (e) {
          console.warn("[StElmoOcean] Failed to resume AudioContext on gesture:", e);
        }
      }
    };

    window.addEventListener("pointerdown", ensureContextRunning, { passive: true });
    window.addEventListener("keydown", ensureContextRunning, { passive: true });
    window.addEventListener("click", ensureContextRunning, { passive: true });

    // Handle tab visibility / suspension gracefully
    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (ctx.state === "running") {
          ctx.suspend().catch(() => {});
        }
      } else {
        if (ctx.state === "suspended") {
          ctx.resume().catch(() => {});
        }
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    // Schedule dual-buffer seamless looping with crossfade
    const scheduleNextLoop = (startTime: number) => {
      if (unmounted || !bufferRef.current || !audioCtxRef.current) return;
      const buffer = bufferRef.current;
      const currentCtx = audioCtxRef.current;

      const source = currentCtx.createBufferSource();
      source.buffer = buffer;

      const gain = currentCtx.createGain();
      const dur = buffer.duration;
      const crossfade = Math.min(CROSSFADE_SEC, dur * 0.1);

      // Fade in at start
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(1.0, startTime + crossfade);

      // Fade out at end
      gain.gain.setValueAtTime(1.0, startTime + dur - crossfade);
      gain.gain.linearRampToValueAtTime(0.0001, startTime + dur);

      source.connect(gain);
      gain.connect(masterGain);

      source.start(startTime);
      activeSourcesRef.current.push(source);

      source.onended = () => {
        try {
          source.disconnect();
          gain.disconnect();
        } catch {}
        activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== source);
      };

      // Next repetition starts exactly at (startTime + dur - crossfade)
      const nextStartTime = startTime + dur - crossfade;
      const delayMs = Math.max(0, (nextStartTime - currentCtx.currentTime - 1.0) * 1000);

      const timerId = window.setTimeout(() => {
        scheduleNextLoop(nextStartTime);
      }, delayMs);
      scheduledTimersRef.current.push(timerId);
    };

    const startPlayback = () => {
      if (isPlayingRef.current || unmounted || !bufferRef.current) return;
      isPlayingRef.current = true;
      const now = ctx.currentTime;
      scheduleNextLoop(now + 0.05);

      // Smooth initial fade in to target volume
      const targetVol = targetVolRef.current;
      masterGain.gain.setValueAtTime(0.0001, now);
      masterGain.gain.linearRampToValueAtTime(targetVol, now + 2.5);
    };

    // Fetch and decode MP3
    const loadAudio = async () => {
      try {
        const resp = await fetch("/audio/stelmosound.mp3");
        if (!resp.ok) {
          console.error(
            `[StElmoOcean] Failed to fetch /audio/stelmosound.mp3: HTTP ${resp.status} ${resp.statusText}`
          );
          return;
        }
        const arrayBuf = await resp.arrayBuffer();
        if (unmounted) return;
        const decoded = await ctx.decodeAudioData(arrayBuf);
        if (unmounted) return;
        bufferRef.current = decoded;

        if (ctx.state === "suspended") {
          // Will resume on gesture or immediately if already permitted
          void ctx.resume().then(() => {
            if (!unmounted && ctx.state === "running") {
              startPlayback();
            }
          });
          const triggerOnGesture = () => {
            if (!unmounted && !isPlayingRef.current) {
              startPlayback();
            }
          };
          window.addEventListener("pointerdown", triggerOnGesture, { once: true, passive: true });
          window.addEventListener("keydown", triggerOnGesture, { once: true, passive: true });
        } else {
          startPlayback();
        }
      } catch (err) {
        console.error("[StElmoOcean] Failed to load/decode ocean ambience:", err);
      }
    };

    loadAudio();

    // Expose diagnostic handle
    (window as unknown as { __stElmoOceanDiag?: unknown }).__stElmoOceanDiag = {
      getContext: () => audioCtxRef.current,
      getMasterGain: () => masterGainRef.current,
      isPlaying: () => isPlayingRef.current,
    };

    return () => {
      unmounted = true;
      delete (window as unknown as { __stElmoOceanDiag?: unknown }).__stElmoOceanDiag;
      window.removeEventListener("pointerdown", ensureContextRunning);
      window.removeEventListener("keydown", ensureContextRunning);
      window.removeEventListener("click", ensureContextRunning);
      document.removeEventListener("visibilitychange", handleVisibilityChange);

      scheduledTimersRef.current.forEach((id) => window.clearTimeout(id));
      scheduledTimersRef.current = [];

      // Fade out on unmount
      if (masterGainRef.current && ctx.state === "running") {
        try {
          const now = ctx.currentTime;
          masterGainRef.current.gain.cancelScheduledValues(now);
          masterGainRef.current.gain.setValueAtTime(masterGainRef.current.gain.value, now);
          masterGainRef.current.gain.linearRampToValueAtTime(0.0001, now + 0.3);
        } catch {}
      }

      window.setTimeout(() => {
        activeSourcesRef.current.forEach((s) => {
          try {
            s.stop();
            s.disconnect();
          } catch {}
        });
        activeSourcesRef.current = [];
        try {
          void ctx.close();
        } catch {}
      }, 350);
    };
  }, []);

  return null;
}
