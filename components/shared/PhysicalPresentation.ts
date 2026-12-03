"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { getCondition, subscribeCondition } from "@/lib/expedition/condition";
import { getExpeditionSettings, subscribeExpeditionSettings } from "@/lib/expedition/settings";
import { inputManager } from "@/lib/input/InputManager";
import { locomotionState } from "./UnifiedLocomotion";
import { getInvestigatorVoice } from "./PhysicalVoicePlayback";

export { PHYSICAL_VOICE_CUES, MISSING_PHYSICAL_VOICE_CUES, PHYSICAL_VOICE_ASSET_AUDIT } from "./PhysicalVoiceCues";
export { physicalVoicePlaybackFailures } from "./PhysicalVoicePlayback";

/**
 * Shared recorded investigator voice. Everything is a single page-lifetime
 * graph: case cameras and TerrainLocomotion merely feed it condition, motion,
 * water and preference state, so nothing restarts on scene transitions.
 */
export function usePhysicalPresentation() {
  const camera = useThree((state) => state.camera);
  const voice = getInvestigatorVoice();
  const position = useRef(new THREE.Vector3());
  const previousPosition = useRef(new THREE.Vector3());
  const motionSpeed = useRef(0);
  const primed = useRef(false);

  useEffect(() => {
    primed.current = false;
    motionSpeed.current = 0;
  }, [camera]);

  useEffect(() => {
    voice.unlock();
    voice.setSuspended(document.hidden || !document.hasFocus());
    voice.setIntensity(getExpeditionSettings().distressAudioIntensity);
    const unlock = () => voice.unlock();
    const blur = () => voice.setSuspended(true);
    const focus = () => voice.setSuspended(document.hidden);
    const visibility = () => voice.setSuspended(document.hidden);
    const death = (event: Event) => {
      const outcome = (event as CustomEvent<{ outcome?: string }>).detail?.outcome;
      if (outcome) voice.playTerminal(outcome);
    };
    const started = () => voice.resetSession();

    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    window.addEventListener("blur", blur);
    window.addEventListener("focus", focus);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("vp:physical-death", death);
    window.addEventListener("vp:expedition-started", started);

    const unsubscribeContext = inputManager.subscribe(() => {
      // Menus, registries and surveys must not leave breathing or water loops
      // running under the interface.
      if (inputManager.getContext() !== "EXPLORATION") voice.stopContinuous(0.2);
    });
    const unsubscribeSettings = subscribeExpeditionSettings((settings) => {
      voice.setIntensity(settings.distressAudioIntensity);
    });
    // Condition is published during movement, so an immediate inhalation stop
    // lands in the same simulated frame as airway submersion.
    const unsubscribeCondition = subscribeCondition((condition) => {
      if (condition.submerged) voice.stopInhalation();
    });

    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("blur", blur);
      window.removeEventListener("focus", focus);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("vp:physical-death", death);
      window.removeEventListener("vp:expedition-started", started);
      unsubscribeContext();
      unsubscribeSettings();
      unsubscribeCondition();
      // The graph survives; only continuous layers stop with the scene.
      voice.stopContinuous(0.15);
    };
  }, [voice]);

  useFrame((_, delta) => {
    if (!primed.current) {
      camera.getWorldPosition(previousPosition.current);
      primed.current = true;
    } else {
      camera.getWorldPosition(position.current);
      const travelled = previousPosition.current.distanceTo(position.current);
      previousPosition.current.copy(position.current);
      const dt = Math.max(delta, 1 / 240);
      // Ignore head-bob chatter and teleports; track real travel.
      const instant = travelled / dt < 0.12 ? 0 : Math.min(8, travelled / dt);
      motionSpeed.current = THREE.MathUtils.damp(motionSpeed.current, instant, 7, Math.min(delta, 0.05));
    }

    const c = getCondition();
    voice.update(
      {
        impairment: c.impairment,
        breath: c.breath,
        submerged: c.submerged,
        injurySeverity:
          c.level === "mild" || c.level === "moderate" || c.level === "serious" || c.level === "critical"
            ? c.level
            : "none",
        exhausted: c.exhausted,
        coldShock: c.coldShock,
        respiratoryDistress: c.respiratoryDistress,
        speed: Math.max(locomotionState.currentSpeed, motionSpeed.current),
        underwaterSpeed: c.submerged ? motionSpeed.current : 0,
        active:
          inputManager.getContext() === "EXPLORATION" && !document.hidden && document.hasFocus(),
        intensity: getExpeditionSettings().distressAudioIntensity,
      },
      performance.now() / 1000,
    );
  });
}
