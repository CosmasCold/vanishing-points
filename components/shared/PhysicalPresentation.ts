"use client";

import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { getCondition, subscribeCondition } from "@/lib/expedition/condition";
import { getExpeditionSettings, subscribeExpeditionSettings } from "@/lib/expedition/settings";
import { inputManager } from "@/lib/input/InputManager";
import { locomotionState } from "./UnifiedLocomotion";
import { PhysicalVoicePlayback } from "./PhysicalVoicePlayback";

export { PHYSICAL_VOICE_CUES, MISSING_PHYSICAL_VOICE_CUES, PHYSICAL_VOICE_ASSET_AUDIT } from "./PhysicalVoiceCues";
export { physicalVoicePlaybackFailures } from "./PhysicalVoicePlayback";

/** Recorded voice playback. Missing recordings remain explicit inventory gaps. */
export function usePhysicalPresentation() {
  const playback = useRef<PhysicalVoicePlayback | null>(null);
  useEffect(() => {
    const voice = new PhysicalVoicePlayback();
    playback.current = voice;
    const unlock = () => voice.unlock();
    const mute = () => voice.stop();
    const visibility = () => { if (document.hidden) mute(); };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    window.addEventListener("blur", mute);
    document.addEventListener("visibilitychange", visibility);
    const unsubscribeContext = inputManager.subscribe(() => {
      if (inputManager.getContext() !== "EXPLORATION") mute();
    });
    const unsubscribeSettings = subscribeExpeditionSettings(settings => {
      if (settings.distressAudioIntensity <= 0) mute();
    });
    // Condition is published during movement, so inhalation stops in the same
    // simulated frame as airway submersion, before the next presentation tick.
    const unsubscribeCondition = subscribeCondition(condition => {
      if (condition.submerged) voice.stopInhalation();
    });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("blur", mute);
      document.removeEventListener("visibilitychange", visibility);
      unsubscribeContext(); unsubscribeSettings(); unsubscribeCondition();
      voice.dispose();
      if (playback.current === voice) playback.current = null;
    };
  }, []);
  useFrame(() => {
    const c = getCondition();
    playback.current?.update({
      impairment: c.impairment, breath: c.breath, submerged: c.submerged,
      injurySeverity: c.level === "mild" || c.level === "moderate" || c.level === "serious" || c.level === "critical"
        ? c.level : "none",
      exhausted: c.exhausted, coldShock: c.coldShock, respiratoryDistress: c.respiratoryDistress,
      speed: locomotionState.currentSpeed,
      active: inputManager.getContext() === "EXPLORATION" && !document.hidden && document.hasFocus(),
      intensity: getExpeditionSettings().distressAudioIntensity,
    }, performance.now() / 1000);
  });
}
