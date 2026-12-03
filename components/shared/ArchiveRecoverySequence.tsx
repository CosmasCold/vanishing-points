"use client";

import { useEffect, useRef } from "react";
import { getInvestigatorVoice } from "./PhysicalVoicePlayback";
import styles from "./ArchiveRecoverySequence.module.css";

const SEQUENCE_MS = 4600;
const REDUCED_MS = 2400;

const clamp01 = (value: number) => (value < 0 ? 0 : value > 1 ? 1 : value);
const smooth = (value: number) => {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
};

/**
 * Irregular breathing that lengthens and evens out as the investigator settles.
 * Deterministic, so the rhythm never pops between frames.
 */
function breathingValue(ms: number) {
  let remaining = ms / 1000;
  let period = 1.06;
  let cycles = 0;
  while (remaining >= period && cycles < 16) {
    remaining -= period;
    cycles += 1;
    const jitter = ((cycles * 37) % 7) / 7 - 0.5;
    period = 1.02 + cycles * 0.05 + jitter * 0.14;
  }
  const phase = remaining / period;
  const shaped =
    phase < 0.38
      ? Math.pow(phase / 0.38, 0.8)
      : Math.pow(1 - (phase - 0.38) / 0.62, 1.3);
  return clamp01(shaped) * 2 - 1;
}

/**
 * Recovery breathing is the shared investigator voice: the decoded injured
 * breath, slowed and faded by the same audio bus, so it respects the expedition
 * audio preference and never instantiates a media element here.
 */
function playRecoveryBreath(durationMs: number) {
  return getInvestigatorVoice().playRecoveryBreath(durationMs);
}

export interface ArchiveRecoverySequenceProps {
  active: boolean;
  onComplete?: () => void;
}

/**
 * Nonverbal recovery beat after a critical return. It owns no game state and
 * never blocks input: a short defocus/exposure adaptation, a restrained screen
 * sway, and an optional recorded breath. Everything is restored on completion.
 */
export default function ArchiveRecoverySequence({ active, onComplete }: ArchiveRecoverySequenceProps) {
  const initialRef = useRef<HTMLDivElement>(null);
  const peripheralRef = useRef<HTMLDivElement>(null);
  const vignetteRef = useRef<HTMLDivElement>(null);
  const exposureRef = useRef<HTMLDivElement>(null);
  const warmthRef = useRef<HTMLDivElement>(null);
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    if (!active) return;
    const initial = initialRef.current;
    const peripheral = peripheralRef.current;
    const vignette = vignetteRef.current;
    const exposure = exposureRef.current;
    const warmth = warmthRef.current;

    const reduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const duration = reduced ? REDUCED_MS : SEQUENCE_MS;

    const canvas = reduced ? null : document.querySelector("canvas");
    const saved = canvas
      ? {
          transform: canvas.style.transform,
          transformOrigin: canvas.style.transformOrigin,
          willChange: canvas.style.willChange,
          transition: canvas.style.transition,
        }
      : null;
    if (canvas) {
      canvas.style.transformOrigin = "50% 50%";
      canvas.style.transition = "none";
      canvas.style.willChange = "transform";
    }

    const restoreCanvas = () => {
      if (!canvas || !saved) return;
      canvas.style.transform = saved.transform;
      canvas.style.transformOrigin = saved.transformOrigin;
      canvas.style.willChange = saved.willChange;
      canvas.style.transition = saved.transition;
    };

    const stopAudio = playRecoveryBreath(duration);
    const started = performance.now();
    let frame = 0;
    let finished = false;

    const finish = () => {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(frame);
      restoreCanvas();
      stopAudio();
      onCompleteRef.current?.();
    };

    // Establish the fully defocused state before the first paint.
    if (initial) initial.style.opacity = "1";
    if (peripheral) peripheral.style.opacity = "1";
    if (vignette) vignette.style.opacity = "0.82";
    if (exposure) exposure.style.opacity = "1";
    if (warmth) warmth.style.opacity = "0";

    const tick = (now: number) => {
      const elapsed = now - started;
      const t = clamp01(elapsed / duration);
      const clarity = smooth(t / (reduced ? 0.9 : 0.82));
      const centre = 1 - smooth(t / (reduced ? 0.9 : 0.3));
      const breath = reduced ? 0 : breathingValue(elapsed);
      const amp = reduced ? 0 : Math.max(0, 1 - smooth((t - 0.4) / 0.6));

      if (initial) initial.style.opacity = String(clamp01(centre));
      if (peripheral) peripheral.style.opacity = String(clamp01(1 - clarity));
      if (vignette) {
        vignette.style.opacity = String(clamp01(0.82 * (1 - clarity) + breath * 0.045 * amp));
      }
      if (exposure) exposure.style.opacity = String(clamp01(1 - smooth(t / 0.68)));
      if (warmth) warmth.style.opacity = String(clamp01(Math.sin(Math.PI * clamp01(t / 0.94)) * 0.62));

      if (canvas) {
        if (amp > 0.001) {
          const x =
            (Math.sin(elapsed / 1450) * 1.5 + Math.sin(elapsed / 2600 + 1.7) * 0.8) * amp;
          const y =
            (Math.sin(elapsed / 1850 + 0.8) * 1.0 + breath * 1.1) * amp;
          const rotation = Math.sin(elapsed / 3000 + 0.4) * 0.1 * amp;
          canvas.style.transform =
            `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) ` +
            `rotate(${rotation.toFixed(3)}deg) scale(1.012)`;
        } else {
          canvas.style.transform = "scale(1.012)";
        }
      }

      if (t >= 1) {
        finish();
        return;
      }
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);

    return () => {
      finished = true;
      cancelAnimationFrame(frame);
      restoreCanvas();
      stopAudio();
    };
  }, [active]);

  if (!active) return null;

  return (
    <div aria-hidden="true" data-testid="archive-recovery-sequence" className={styles.root}>
      <div ref={peripheralRef} className={`${styles.layer} ${styles.peripheral}`} />
      <div ref={initialRef} className={`${styles.layer} ${styles.initial}`} />
      <div ref={exposureRef} className={`${styles.layer} ${styles.exposure}`} />
      <div ref={warmthRef} className={`${styles.layer} ${styles.warmth}`} />
      <div ref={vignetteRef} className={`${styles.layer} ${styles.vignette}`} />
    </div>
  );
}
