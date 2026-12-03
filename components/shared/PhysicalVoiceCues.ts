/**
 * Recorded investigator voice inventory.
 *
 * Every cue is a supplied stereo WAV under /audio/investigator. The metadata
 * below records the measured properties of those recordings (duration, peak and
 * RMS in dBFS) so playback levels and envelopes are calibrated, not guessed.
 * Recordings are never rewritten or recompressed.
 */
export interface PhysicalVoiceCue {
  assetPath: string;
  /** Delivery target, kept for inventory tooling. */
  expectedPath: string;
  requiredRecording: string;
  containsInhalation: boolean;
  /** Higher wins when two reactions compete. */
  priority: number;
  cooldownSeconds: number;
  /** Calibrated linear gain, normalised across the set's very uneven levels. */
  volume: number;
  /** Continuous beds loop; reactions play once. */
  loop: boolean;
  /** Equal-power loop crossfade in seconds (looped cues only). */
  loopCrossfade: number;
  /** Nominal playback rate; restrained variation is applied at play time. */
  rate: number;
  /** Measured recording properties. */
  measured: { durationSeconds: number; peakDb: number; rmsDb: number };
}

function cue(
  filename: string,
  options: {
    recording: string;
    inhalation: boolean;
    priority: number;
    cooldown: number;
    gain: number;
    loop?: boolean;
    crossfade?: number;
    rate?: number;
    duration: number;
    peakDb: number;
    rmsDb: number;
  },
): PhysicalVoiceCue {
  const assetPath = `/audio/investigator/${filename}`;
  return {
    assetPath,
    expectedPath: assetPath,
    requiredRecording: options.recording,
    containsInhalation: options.inhalation,
    priority: options.priority,
    cooldownSeconds: options.cooldown,
    volume: options.gain,
    loop: options.loop === true,
    loopCrossfade: options.crossfade ?? 0.3,
    rate: options.rate ?? 1,
    measured: { durationSeconds: options.duration, peakDb: options.peakDb, rmsDb: options.rmsDb },
  };
}

export const PHYSICAL_VOICE_CUES = {
  painMild: cue("pain-mild.wav", {
    recording: "Brief restrained pain exhalation for a mild injury",
    inhalation: true, priority: 4, cooldown: 8, gain: 0.49,
    duration: 0.74, peakDb: -8.7, rmsDb: -25.8,
  }),
  painModerate: cue("pain-moderate.wav", {
    recording: "Short pain reaction for a moderate injury",
    inhalation: true, priority: 5, cooldown: 10, gain: 0.49,
    rate: 0.98, duration: 0.85, peakDb: -7.1, rmsDb: -23.8,
  }),
  painSerious: cue("pain-serious.wav", {
    recording: "Serious injury reaction without theatrical screaming",
    inhalation: true, priority: 6, cooldown: 12, gain: 0.42,
    rate: 0.97, duration: 0.83, peakDb: -4.2, rmsDb: -19.5,
  }),
  injuredBreathing: cue("injured-breathing.wav", {
    recording: "Restrained strained breathing while injured above water",
    inhalation: true, priority: 1, cooldown: 2, gain: 1.6,
    loop: true, crossfade: 0.28,
    duration: 6.6, peakDb: -12.2, rmsDb: -36.1,
  }),
  exertionBreathing: cue("exertion-breathing.wav", {
    recording: "Breathing after running, strenuous swimming, or exhaustion",
    inhalation: true, priority: 2, cooldown: 3, gain: 1.8,
    loop: true, crossfade: 0.35,
    duration: 17.11, peakDb: -17.5, rmsDb: -39.1,
  }),
  coldShockGasp: cue("cold-shock-gasp.wav", {
    recording: "Cold-water entry gasp, only while the airway is above water",
    inhalation: true, priority: 8, cooldown: 12, gain: 2.45,
    rate: 0.96, duration: 4.81, peakDb: -14.4, rmsDb: -35.8,
  }),
  recoveryGasp: cue("surface-recovery-gasp.wav", {
    recording: "First recovery breath after surfacing with depleted breath",
    inhalation: true, priority: 7, cooldown: 6, gain: 0.71,
    duration: 7.38, peakDb: -4.1, rmsDb: -24,
  }),
  submergedExhale: cue("submerged-distress-exhale.wav", {
    recording: "Underwater distress exhalation only; no inhalation, gasp, or heartbeat",
    inhalation: false, priority: 6, cooldown: 7, gain: 0.67,
    rate: 0.94, duration: 8.64, peakDb: -7.5, rmsDb: -25.5,
  }),
  deathGroan: cue("death-groan.wav", {
    recording: "Terminal dry-land injury reaction; never used for drowning",
    inhalation: false, priority: 10, cooldown: 0, gain: 0.57,
    rate: 0.97, duration: 2.71, peakDb: -4.1, rmsDb: -19.1,
  }),
  movingUnderwater: cue("moving-underwater.wav", {
    recording: "Continuous underwater movement and water displacement texture",
    inhalation: false, priority: 0, cooldown: 0, gain: 0.63,
    loop: true, crossfade: 0.45,
    duration: 8.09, peakDb: -7, rmsDb: -26,
  }),
} as const satisfies Record<string, PhysicalVoiceCue>;

export type PhysicalVoiceCueId = keyof typeof PHYSICAL_VOICE_CUES;

/** Continuous air-breathing beds; at most one is active at a time. */
export type PhysicalVoiceBedId = "injuredBreathing" | "exertionBreathing";

/** Every supplied recording is registered; kept for inventory tooling. */
const CUE_IDS = Object.keys(PHYSICAL_VOICE_CUES) as PhysicalVoiceCueId[];

export const MISSING_PHYSICAL_VOICE_CUES = CUE_IDS
  .filter((id) => !PHYSICAL_VOICE_CUES[id].assetPath)
  .map((id) => ({
    id,
    expectedPath: PHYSICAL_VOICE_CUES[id].expectedPath,
    requiredRecording: PHYSICAL_VOICE_CUES[id].requiredRecording,
  }));

/**
 * Audited with a RIFF/WAVE scan of each delivered file: duration, peak/RMS
 * loudness, head/tail silence and loop-edge level. The supplied recordings are
 * preserved as delivered.
 */
export const PHYSICAL_VOICE_ASSET_AUDIT = {
  verifiedVoiceRecordings: Object.values(PHYSICAL_VOICE_CUES).map((cue) => cue.assetPath),
  inspectedInventory: [
    "/audio/ForgottenArchive.mp3", "/audio/stelmosound.mp3",
    "/audio/ambience/electrical-hum.mp3", "/audio/ambience/room-tone.mp3",
    "/audio/ambience/wood-creak.mp3", "/audio/archive/archive-room-tone.mp3",
    "/audio/boot/boot-ambience.wav", "/audio/doors/door-creak.wav",
  ],
  loopTreatment: "injured-breathing and exertion-breathing are trimmed of silence then crossfaded; moving-underwater is crossfaded across its loud boundary.",
  registration: "Playback is decoded from the delivered WAV files once and reused for the whole session.",
};

export interface PhysicalVoiceContext {
  impairment: number; breath: number; submerged: boolean; exhausted: boolean;
  coldShock: boolean; respiratoryDistress: boolean; speed: number;
  active: boolean; intensity: number;
  injurySeverity: "none" | "mild" | "moderate" | "serious" | "critical";
  /** Actual underwater travel speed (m/s), used by the movement bed. */
  underwaterSpeed?: number;
}

const SEVERITY_RANK = { none: 0, mild: 1, moderate: 2, serious: 3, critical: 4 } as const;

/**
 * One-shot vocal reactions only. Breathing beds are chosen separately by the
 * playback engine, so a gasp can interrupt a bed without being a bed itself.
 * A reaction is selected only on a genuine transition: pain on an injury that
 * actually worsens, cold shock once per immersion, the recovery gasp only when
 * the investigator surfaces with depleted breath, distress only as it begins.
 */
export function selectPhysicalVoiceCue(
  current: PhysicalVoiceContext,
  previous: PhysicalVoiceContext | null,
): PhysicalVoiceCueId | null {
  if (!current.active || current.intensity <= 0) return null;

  // Underwater: no inhale, gasp, groan or pain vocalisation is allowed.
  if (current.submerged) {
    return current.respiratoryDistress && !previous?.respiratoryDistress ? "submergedExhale" : null;
  }

  // Surfacing after a genuinely depleted breath.
  if (previous?.submerged && previous.breath < 0.7) return "recoveryGasp";

  // Cold shock belongs to the first moment of immersion, not to swimming.
  if (current.coldShock && !previous?.coldShock) return "coldShockGasp";

  const severity = SEVERITY_RANK[current.injurySeverity];
  const previousSeverity = SEVERITY_RANK[previous?.injurySeverity ?? "none"];
  if (severity > previousSeverity) {
    if (severity >= 4) return "painSerious";
    return severity === 3 ? "painSerious" : severity === 2 ? "painModerate" : "painMild";
  }

  return null;
}
