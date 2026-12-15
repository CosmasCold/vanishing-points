"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { subscribeLocomotionSteps, type LocomotionStepEvent } from "./UnifiedLocomotion";

/**
 * ============================================================================
 * INVESTIGATOR SURFACE AUDIO (Stage 6)
 * ============================================================================
 * Fully procedural Web Audio footsteps, synthesized per surface material and
 * fired exactly on the UnifiedLocomotion head-bob trough. A shared acoustic
 * chain darkens footsteps and adds a subtle early reflection when the
 * investigator walks under cover.
 *
 * No audio files, no extra lights, no extra geometry.
 */

export type SurfaceAudioScene = "archive" | "st-elmo" | "bodie" | "falkenruh" | "borovsko" | "wittenoom" | "hashima" | "sedlec" | "nara-dreamland" | "veyrsk" | "kalyra" | "gedi" | "goli-otok" | "villa-epecuen" | "st-kilda";

type SurfaceKind =
  | "archive-parquet"
  | "st-elmo-wet"
  | "bodie-grit"
  | "bodie-plank"
  | "borovsko-concrete"
  | "borovsko-peat"
  | "borovsko-shallow-water"
  | "gedi-coral"
  | "goli-limestone"
  | "villa-salt";

interface StepProfile {
  /** Damped body/heel thud frequency in Hz. */
  thudHz: number;
  thudGain: number;
  thudDecay: number;
  /** Granular / frictional noise band. */
  bandHz: number;
  bandQ: number;
  bandGain: number;
  bandDecay: number;
  /** Wet transient layer strength (0 = dry). */
  wet: number;
}

const STEP_PROFILES: Record<SurfaceKind, StepProfile> = {
  // Crisp muted parlour heel on waxed parquet + institutional stone.
  "archive-parquet": {
    thudHz: 110,
    thudGain: 0.42,
    thudDecay: 0.14,
    bandHz: 2300,
    bandQ: 1.2,
    bandGain: 0.05,
    bandDecay: 0.05,
    wet: 0,
  },
  // Rain-soaked coastal timber and rock: low boot impact + wet squelch.
  "st-elmo-wet": {
    thudHz: 94,
    thudGain: 0.5,
    thudDecay: 0.17,
    bandHz: 1650,
    bandQ: 0.9,
    bandGain: 0.16,
    bandDecay: 0.11,
    wet: 0.42,
  },
  // Dry alkali grit / desert soil compression: granular multi-burst crunch.
  "bodie-grit": {
    thudHz: 122,
    thudGain: 0.26,
    thudDecay: 0.1,
    bandHz: 2650,
    bandQ: 0.8,
    bandGain: 0.26,
    bandDecay: 0.09,
    wet: 0,
  },
  // Hollow ghost-town plank on an elevated foundation.
  "bodie-plank": {
    thudHz: 88,
    thudGain: 0.58,
    thudDecay: 0.2,
    bandHz: 240,
    bandQ: 3.2,
    bandGain: 0.12,
    bandDecay: 0.13,
    wet: 0,
  },
  // Firm damp concrete heel strike on the bridge deck.
  "borovsko-concrete": {
    thudHz: 100,
    thudGain: 0.30,
    thudDecay: 0.16,
    bandHz: 1000,
    bandQ: 0.6,
    bandGain: 0.105,
    bandDecay: 0.12,
    wet: 0.025,
  },
  // Soft heavy peat / autumn leaf compression on the valley bank.
  "borovsko-peat": {
    thudHz: 76,
    thudGain: 0.23,
    thudDecay: 0.17,
    bandHz: 1250,
    bandQ: 0.5,
    bandGain: 0.11,
    bandDecay: 0.22,
    wet: 0,
  },
  // Shallow shoreline wading: layered slosh transient.
  "borovsko-shallow-water": {
    thudHz: 84,
    thudGain: 0.15,
    thudDecay: 0.17,
    bandHz: 850,
    bandQ: 0.55,
    bandGain: 0.13,
    bandDecay: 0.25,
    wet: 0.45,
  },
  // Gedi (case-07): coral-rag rubble and packed coral earth inside the
  // walls — dry, granular crunch higher than grit, soft thud below.
  "gedi-coral": {
    thudHz: 92,
    thudGain: 0.2,
    thudDecay: 0.14,
    bandHz: 2100,
    bandQ: 0.7,
    bandGain: 0.14,
    bandDecay: 0.16,
    wet: 0.08,
  },
  // Goli Otok (case-10): dry pale karst gravel and packed limestone dust —
  // bright granular crunch over a firm, flat thud. Fully dry inland.
  "goli-limestone": {
    thudHz: 96,
    thudGain: 0.24,
    thudDecay: 0.13,
    bandHz: 2400,
    bandQ: 0.7,
    bandGain: 0.2,
    bandDecay: 0.12,
    wet: 0,
  },
  // Villa Epecuén (case-11): brittle salt crust over dry sediment — a
  // bright, granular crunch with a hollow flat thud and no moisture.
  "villa-salt": {
    thudHz: 88,
    thudGain: 0.22,
    thudDecay: 0.13,
    bandHz: 2350,
    bandQ: 0.75,
    bandGain: 0.23,
    bandDecay: 0.11,
    wet: 0,
  },
};

export interface PlankZone {
  x: number;
  z: number;
  halfX: number;
  halfZ: number;
}

export interface InvestigatorSurfaceAudioProps {
  scene: SurfaceAudioScene;
  /** Overall bus level (0..1). */
  volume?: number;
  /** Optional elevated timber footprints (Bodie foundation / porch). */
  plankZones?: PlankZone[];
  enabled?: boolean;
}

// Borovsko bridge deck constants mirror BorovskoCamera / BorovskoValleyTerrain.
// Kept local so this shared module never pulls the heavy case modules into
// other bundles.
const BRIDGE_START_Z = 50.0;
const BRIDGE_END_Z = -163.2;
const BRIDGE_HALF_WIDTH = 10.6;
const BRIDGE_ROAD_Y = -4.69;
const SHALLOW_WATER_TOP = -6.1;
const SHALLOW_WATER_BOTTOM = -6.6;
const PLAYER_EYE_HEIGHT = 1.9484;

interface AudioGraph {
  ctx: AudioContext;
  master: GainNode;
  lowpass: BiquadFilterNode;
  reflection: GainNode;
  noise: AudioBuffer;
}

function createNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * 0.5));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let smoothed = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    smoothed = smoothed * 0.9 + white * 0.1;
    data[i] = white * 0.72 + smoothed * 0.5;
  }
  return buffer;
}

function buildGraph(ctx: AudioContext, volume: number): AudioGraph {
  const master = ctx.createGain();
  master.gain.value = volume;

  const lowpass = ctx.createBiquadFilter();
  lowpass.type = "lowpass";
  lowpass.frequency.value = 4200;
  lowpass.Q.value = 0.4;

  // Short sheltered early reflection: one 31ms tap with light feedback.
  const delay = ctx.createDelay(0.2);
  delay.delayTime.value = 0.031;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.16;
  const reflection = ctx.createGain();
  reflection.gain.value = 0;

  master.connect(lowpass);
  lowpass.connect(ctx.destination);
  lowpass.connect(delay);
  delay.connect(feedback);
  feedback.connect(delay);
  delay.connect(reflection);
  reflection.connect(ctx.destination);

  return { ctx, master, lowpass, reflection, noise: createNoiseBuffer(ctx) };
}

function isInsideZone(position: THREE.Vector3, zone: PlankZone, pad = 0): boolean {
  return (
    Math.abs(position.x - zone.x) <= zone.halfX + pad &&
    Math.abs(position.z - zone.z) <= zone.halfZ + pad
  );
}

function resolveSurface(
  scene: SurfaceAudioScene,
  camera: THREE.Vector3,
  plankZones: PlankZone[],
): SurfaceKind | null {
  const feetY = camera.y - PLAYER_EYE_HEIGHT;

  switch (scene) {
      case "sedlec":
        return camera.y > 4 ? "bodie-grit" : "borovsko-concrete";
      case "nara-dreamland":
        return camera.x > 38 && camera.x < 65 && camera.z > 10 && camera.z < 36 ? "bodie-plank" : "borovsko-concrete";
      case "veyrsk":
        return camera.y < -1 ? "borovsko-concrete" : camera.y > 4.5 ? "bodie-plank" : "bodie-grit";
      case "kalyra":
        return camera.y < -1.5 ? "borovsko-concrete" : camera.z > 65 ? "bodie-grit" : "borovsko-concrete";
      case "falkenruh":
        return feetY < -0.5 ? "borovsko-concrete" : feetY >= 1.0 ? "archive-parquet" : "bodie-grit";
      case "hashima":
        return "borovsko-concrete";
      case "wittenoom":
        return "bodie-grit";
      case "gedi": {
        // Inside the city walls: coral streets/pads. Outside: forest floor.
        const insideWalls =
          camera.x > -262 && camera.x < 268 && camera.z > -25 && camera.z < 502;
        return insideWalls ? "gedi-coral" : "borovsko-peat";
      }
      case "goli-otok": {
        // Goli datum: sea level is y=0. Below the surface the shared water
        // audio owns the soundscape; wading at the waterline sloshes;
        // everywhere else is dry karst limestone.
        if (feetY < 0) return null;
        if (feetY <= 0.4) return "borovsko-shallow-water";
        return "goli-limestone";
      }
      case "st-kilda": {
        // St Kilda datum: sea level is y=0. Below the surface the shared
        // water audio owns the soundscape; wading at the waterline sloshes;
        // everywhere else is wet Atlantic grassland/peat.
        if (feetY < 0) return null;
        if (feetY <= 0.4) return "borovsko-shallow-water";
        return "borovsko-peat";
      }
      case "villa-epecuen": {
        // Villa datum: lagoon surface is y=0. West of the dyke the ground is
        // exposed salt crust; the town side is dry packed earth. At the
        // present waterline the shared wading slosh takes over.
        if (feetY < -0.05) return null;
        if (feetY <= 0.22) return "borovsko-shallow-water";
        return camera.x < -155 ? "villa-salt" : "bodie-grit";
      }
    case "archive":
      return "archive-parquet";
    case "st-elmo":
      return "st-elmo-wet";
    case "bodie": {
      for (const zone of plankZones) {
        if (isInsideZone(camera, zone, 0.35)) return "bodie-plank";
      }
      return "bodie-grit";
    }
    case "borovsko": {
      const onBridgeSpan = camera.z <= BRIDGE_START_Z && camera.z >= BRIDGE_END_Z;
      if (
        onBridgeSpan &&
        Math.abs(camera.x) <= BRIDGE_HALF_WIDTH &&
        feetY >= BRIDGE_ROAD_Y - 0.35
      ) {
        return "borovsko-concrete";
      }
      if (feetY < SHALLOW_WATER_BOTTOM) return null; // underwater: existing water audio owns this
      if (feetY <= SHALLOW_WATER_TOP) return "borovsko-shallow-water";
      return "borovsko-peat";
    }
    default:
      return null;
  }
}

function resolveShelter(
  scene: SurfaceAudioScene,
  camera: THREE.Vector3,
  plankZones: PlankZone[],
): number {
  switch (scene) {
    case "archive":
      return 0.85;
    case "st-elmo": {
      // Keeper's house, lighthouse base and maintenance shed footprints.
      const house = camera.x > -10 && camera.x < 10 && camera.z > -12 && camera.z < 9;
      const tower = camera.x > 7 && camera.x < 19 && camera.z > 3 && camera.z < 17;
      const shed = camera.x > 24 && camera.x < 36 && camera.z > -36 && camera.z < -24;
      return house || tower || shed ? 0.85 : 0;
    }
    case "bodie": {
      for (const zone of plankZones) {
        if (isInsideZone(camera, zone, 1.2)) return 0.8;
      }
      return 0;
    }
    case "borovsko": {
      const feetY = camera.y - PLAYER_EYE_HEIGHT;
      const underSpan =
        camera.z <= BRIDGE_START_Z && camera.z >= BRIDGE_END_Z && Math.abs(camera.x) <= 12.5;
      return underSpan && feetY < BRIDGE_ROAD_Y - 0.5 ? 0.95 : 0;
    }
    default:
      return 0;
  }
}

/** A boot settles from heel to sole, followed by a quieter material release. */
function playBorovskoStep(graph: AudioGraph, profile: StepProfile, intensity: number, foot: number) {
  const { ctx, master, noise } = graph;
  const at = ctx.currentTime + 0.008;
  const weight = intensity * (0.96 + Math.random() * 0.08);
  const pitch = (foot === 0 ? 0.99 : 1.01) * (0.975 + Math.random() * 0.05);
  const rollAt = at + 0.042 + Math.random() * 0.016;

  const friction = (start: number, hz: number, q: number, gain: number, duration: number, attack: number) => {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    source.playbackRate.value = pitch * (0.97 + Math.random() * 0.06);
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = hz * pitch;
    band.Q.value = q;
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(gain * weight, start + attack);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    envelope.gain.linearRampToValueAtTime(0, start + duration + 0.025);
    source.connect(band);
    band.connect(envelope);
    envelope.connect(master);
    source.onended = () => { source.disconnect(); band.disconnect(); envelope.disconnect(); };
    source.start(start, Math.random() * 0.12);
    source.stop(start + duration + 0.03);
  };

  // A quiet, almost unpitched heel body avoids the old pronounced sine drop.
  const heel = ctx.createOscillator();
  heel.frequency.setValueAtTime(profile.thudHz * pitch, at);
  heel.frequency.exponentialRampToValueAtTime(profile.thudHz * pitch * 0.92, at + 0.09);
  const heelGain = ctx.createGain();
  heelGain.gain.setValueAtTime(0, at);
  heelGain.gain.linearRampToValueAtTime(profile.thudGain * weight * 0.28, at + 0.014);
  heelGain.gain.exponentialRampToValueAtTime(0.0001, at + profile.thudDecay);
  heelGain.gain.linearRampToValueAtTime(0, at + profile.thudDecay + 0.025);
  heel.connect(heelGain);
  heelGain.connect(master);
  heel.onended = () => { heel.disconnect(); heelGain.disconnect(); };
  heel.start(at);
  heel.stop(at + profile.thudDecay + 0.03);

  friction(at, profile.thudHz * 2.2, 0.55, profile.thudGain * 1.4, profile.thudDecay, 0.012);
  friction(at + 0.012, profile.bandHz, profile.bandQ, profile.bandGain * 0.62, profile.bandDecay, 0.018);
  friction(rollAt, profile.bandHz * 0.78, 0.5, profile.bandGain * 0.48, profile.bandDecay * 1.1, 0.025);
  // Wet steps release a low, broad slosh rather than a sharp high-frequency hiss.
  if (profile.wet > 0) {
    friction(rollAt + 0.016, 1050, 0.45, profile.wet * 0.12, 0.24, 0.028);
  }
}

function playStep(
  graph: AudioGraph,
  profile: StepProfile,
  intensity: number,
  variant: number,
) {
  const { ctx, master, noise } = graph;
  const now = ctx.currentTime;
  const level = Math.max(0.02, Math.min(1, intensity));

  // Quiet clothing follow-through after the footfall. Uses the existing noise
  // buffer and acoustic bus, so it follows gait, shelter and the volume control.
  const cloth = ctx.createBufferSource();
  cloth.buffer = noise;
  const clothBand = ctx.createBiquadFilter();
  clothBand.type = "bandpass";
  clothBand.frequency.value = variant === 0 ? 640 : 730;
  clothBand.Q.value = 0.55;
  const clothGain = ctx.createGain();
  const clothAt = now + 0.045;
  clothGain.gain.setValueAtTime(0, now);
  clothGain.gain.linearRampToValueAtTime(0.012 * level * level, clothAt + 0.025);
  clothGain.gain.exponentialRampToValueAtTime(0.0001, clothAt + 0.16);
  cloth.connect(clothBand);
  clothBand.connect(clothGain);
  clothGain.connect(master);
  cloth.onended = () => { cloth.disconnect(); clothBand.disconnect(); clothGain.disconnect(); };
  cloth.start(clothAt, Math.random() * 0.3);
  cloth.stop(clothAt + 0.18);

  // 1. Body / heel thud: damped sine with a short downward pitch drop.
  const osc = ctx.createOscillator();
  osc.type = "sine";
  const baseHz = profile.thudHz * (variant === 0 ? 1 : 0.94);
  osc.frequency.setValueAtTime(baseHz, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(42, baseHz * 0.6), now + 0.09);

  const thudGain = ctx.createGain();
  thudGain.gain.setValueAtTime(0.0001, now);
  thudGain.gain.linearRampToValueAtTime(profile.thudGain * level, now + 0.006);
  thudGain.gain.exponentialRampToValueAtTime(0.0001, now + profile.thudDecay);

  osc.connect(thudGain);
  thudGain.connect(master);
  osc.start(now);
  osc.stop(now + profile.thudDecay + 0.03);

  // 2. Surface friction / granular crush layer.
  const source = ctx.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  source.playbackRate.value = variant === 0 ? 0.94 : 1.06;

  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = profile.bandHz * (variant === 0 ? 1 : 1.08);
  band.Q.value = profile.bandQ;

  const bandGain = ctx.createGain();
  bandGain.gain.setValueAtTime(0.0001, now);
  bandGain.gain.linearRampToValueAtTime(profile.bandGain * level, now + 0.004);
  bandGain.gain.exponentialRampToValueAtTime(0.0001, now + profile.bandDecay);

  source.connect(band);
  band.connect(bandGain);
  bandGain.connect(master);
  source.start(now, Math.random() * 0.4);
  source.stop(now + profile.bandDecay + 0.03);

  // 2b. Dry alkali grit reads as several micro-bursts, not one smooth hiss.
  if (profile.bandHz > 2400) {
    for (let i = 1; i <= 2; i += 1) {
      const burst = ctx.createBufferSource();
      burst.buffer = noise;
      burst.loop = true;
      burst.playbackRate.value = 1 + i * 0.12;
      const burstBand = ctx.createBiquadFilter();
      burstBand.type = "bandpass";
      burstBand.frequency.value = profile.bandHz * (1 + i * 0.18);
      burstBand.Q.value = profile.bandQ;
      const burstGain = ctx.createGain();
      const startAt = now + 0.014 * i;
      burstGain.gain.setValueAtTime(0.0001, startAt);
      burstGain.gain.linearRampToValueAtTime(profile.bandGain * level * 0.45, startAt + 0.004);
      burstGain.gain.exponentialRampToValueAtTime(0.0001, startAt + profile.bandDecay * 0.6);
      burst.connect(burstBand);
      burstBand.connect(burstGain);
      burstGain.connect(master);
      burst.start(startAt, Math.random() * 0.4);
      burst.stop(startAt + profile.bandDecay + 0.03);
    }
  }

  // 3. Wet squelch / splash transient (900-2800 Hz).
  if (profile.wet > 0) {
    const splash = ctx.createBufferSource();
    splash.buffer = noise;
    splash.loop = true;
    splash.playbackRate.value = 1.15;

    const high = ctx.createBiquadFilter();
    high.type = "highpass";
    high.frequency.value = 900;

    const wetBand = ctx.createBiquadFilter();
    wetBand.type = "bandpass";
    wetBand.frequency.value = 2400;
    wetBand.Q.value = 1.1;

    const wetGain = ctx.createGain();
    wetGain.gain.setValueAtTime(0.0001, now);
    wetGain.gain.linearRampToValueAtTime(profile.wet * 0.1 * level, now + 0.006);
    wetGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

    splash.connect(high);
    high.connect(wetBand);
    wetBand.connect(wetGain);
    wetGain.connect(master);
    splash.start(now, Math.random() * 0.3);
    splash.stop(now + 0.24);
  }
}

/**
 * React hook: creates the procedural audio graph on the first user gesture and
 * synthesizes a footstep for every UnifiedLocomotion footfall.
 */
export function useInvestigatorSurfaceAudio({
  scene,
  volume = 1,
  plankZones,
  enabled = true,
}: InvestigatorSurfaceAudioProps) {
  const { camera } = useThree();
  const graphRef = useRef<AudioGraph | null>(null);
  const shelterRef = useRef(0);
  const plankZonesRef = useRef<PlankZone[]>(plankZones ?? []);
  const sceneRef = useRef(scene);
  const volumeRef = useRef(volume);
  const cameraRef = useRef(camera);
  const cameraScratch = useRef(new THREE.Vector3());
  const lastBorovskoStep = useRef<{ at: number; level: number; surface: SurfaceKind | null }>({
    at: -Infinity, level: 0.6, surface: null,
  });

  plankZonesRef.current = plankZones ?? [];
  sceneRef.current = scene;
  volumeRef.current = volume;
  cameraRef.current = camera;

  useEffect(() => {
    if (!enabled) return;
    let disposed = false;

    const ensureGraph = () => {
      if (disposed || graphRef.current) {
        if (graphRef.current && graphRef.current.ctx.state === "suspended") {
          void graphRef.current.ctx.resume();
        }
        return;
      }
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      try {
        const graph = buildGraph(new Ctor(), volumeRef.current * (sceneRef.current === "borovsko" ? 0.72 : 1));
        lastBorovskoStep.current = { at: -Infinity, level: 0.6, surface: null };
        graphRef.current = graph;
        void graph.ctx.resume();
      } catch {
        // Audio unavailable (private mode / policy): stay silent.
      }
    };

    const gestures = ["pointerdown", "keydown", "touchstart"];
    const gestureListener = ensureGraph as EventListener;
    gestures.forEach((name) =>
      window.addEventListener(name, gestureListener, { passive: true }),
    );
    ensureGraph();

    const unsubscribe = subscribeLocomotionSteps((event: LocomotionStepEvent) => {
      const graph = graphRef.current;
      if (!graph || graph.ctx.state !== "running") return;

      const cam = cameraRef.current;
      if (!cam) return;
      cam.getWorldPosition(cameraScratch.current);
      const surface = resolveSurface(sceneRef.current, cameraScratch.current, plankZonesRef.current);
      if (!surface) return;

      const profile = STEP_PROFILES[surface];
      const intensity =
        (0.5 + Math.min(event.speed, 4) * 0.12) * (event.crouching ? 0.7 : 1);
      // Stumble scrape: same surface profile and buffers, quieter and duller.
      if (event.kind === "scrape") {
        playStep(graph, profile, intensity * 0.45, 1);
        return;
      }
      if (sceneRef.current === "borovsko") {
        const previous = lastBorovskoStep.current;
        const elapsed = graph.ctx.currentTime - previous.at;
        // A slow frame can report two crossings together. Don't stack impacts.
        if (elapsed < 0.14) return;
        const level = elapsed > 0.9 ? intensity * 0.85 : THREE.MathUtils.lerp(previous.level, intensity, 0.4);
        let blended = profile;
        if (previous.surface && previous.surface !== surface && elapsed < 0.9) {
          const from = STEP_PROFILES[previous.surface];
          blended = { ...profile };
          for (const key of Object.keys(profile) as (keyof StepProfile)[]) {
            blended[key] = THREE.MathUtils.lerp(from[key], profile[key], 0.65);
          }
        }
        playBorovskoStep(graph, blended, level, event.foot === "left" ? 0 : 1);
        previous.at = graph.ctx.currentTime;
        previous.level = level;
        previous.surface = surface;
        return;
      }
      playStep(graph, profile, intensity, event.index % 2);
    });

    return () => {
      disposed = true;
      gestures.forEach((name) => window.removeEventListener(name, gestureListener));
      unsubscribe();
      const graph = graphRef.current;
      graphRef.current = null;
      if (graph) {
        try {
          void graph.ctx.close();
        } catch {
          // Ignore teardown races.
        }
      }
    };
  }, [enabled]);

  useFrame((_state, delta) => {
    const graph = graphRef.current;
    const cam = cameraRef.current;
    if (!graph || !cam) return;

    const borovsko = sceneRef.current === "borovsko";
    const volumeTarget = volumeRef.current * (borovsko ? 0.72 : 1);
    if (!borovsko) {
      graph.master.gain.value = volumeTarget;
    } else if (Math.abs(graph.master.gain.value - volumeTarget) > 0.001) {
      graph.master.gain.setTargetAtTime(volumeTarget, graph.ctx.currentTime, 0.035);
    }
    cam.getWorldPosition(cameraScratch.current);
    const targetShelter = resolveShelter(sceneRef.current, cameraScratch.current, plankZonesRef.current);
    shelterRef.current = THREE.MathUtils.damp(shelterRef.current, targetShelter, 2.6, Math.min(delta, 0.05));

    const shelter = shelterRef.current;
    if (borovsko) {
      graph.lowpass.frequency.setTargetAtTime(3200 - 2100 * shelter, graph.ctx.currentTime, 0.06);
      graph.reflection.gain.setTargetAtTime(shelter * 0.07, graph.ctx.currentTime, 0.06);
    } else {
      graph.lowpass.frequency.value = 4200 - 2100 * shelter;
      graph.reflection.gain.value = shelter * 0.12;
    }
  });
}

/**
 * Zero-geometry mount point for the hook inside an R3F canvas.
 */
export function InvestigatorSurfaceAudio(props: InvestigatorSurfaceAudioProps) {
  useInvestigatorSurfaceAudio(props);
  return null;
}

export default InvestigatorSurfaceAudio;
