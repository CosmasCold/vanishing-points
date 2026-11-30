/** Recorded investigator voice inventory. Null means missing, never synthesized. */
export const PHYSICAL_VOICE_CUES = {
  painMild: cue("pain-mild.ogg", "Brief restrained pain exhalation for mild injury", true, 4, 8),
  painModerate: cue("pain-moderate.ogg", "Short pain reaction for moderate injury", true, 5, 10),
  painSerious: cue("pain-serious.ogg", "Serious injury reaction without theatrical screaming", true, 6, 12),
  injuredBreathing: cue("injured-breathing.ogg", "Restrained strained breathing while injured above water", true, 1, 6),
  exertionBreathing: cue("exertion-breathing.ogg", "Breathing after running, strenuous swimming, or exhaustion", true, 2, 5),
  coldShockGasp: cue("cold-shock-gasp.ogg", "Cold-water entry gasp, only while the airway is above water", true, 7, 12),
  recoveryGasp: cue("surface-recovery-gasp.ogg", "First recovery breath after surfacing with depleted breath", true, 8, 6),
  submergedExhale: cue("submerged-distress-exhale.ogg", "Underwater distress exhalation only; no inhalation, gasp, or heartbeat", false, 3, 7),
} as const;

function cue(filename: string, requiredRecording: string, containsInhalation: boolean, priority: number, cooldownSeconds: number) {
  return {
    assetPath: null as string | null,
    expectedPath: `/audio/investigator/${filename}`,
    requiredRecording, containsInhalation, priority, cooldownSeconds, volume: 0.7,
  };
}

export type PhysicalVoiceCueId = keyof typeof PHYSICAL_VOICE_CUES;
/** Existing files are ambience/music/door sounds; none is a verified actor voice cue. */
export const PHYSICAL_VOICE_ASSET_AUDIT = {
  verifiedVoiceRecordings: [] as string[],
  inspectedInventory: [
    "/audio/ForgottenArchive.mp3", "/audio/stelmosound.mp3",
    "/audio/ambience/electrical-hum.mp3", "/audio/ambience/room-tone.mp3",
    "/audio/ambience/wood-creak.mp3", "/audio/archive/archive-room-tone.mp3",
    "/audio/boot/boot-ambience.wav", "/audio/doors/door-creak.wav",
  ],
  registration: "Supply and verify each recording, then set its assetPath. expectedPath is a delivery target, never a fetched placeholder.",
};
export const MISSING_PHYSICAL_VOICE_CUES = Object.entries(PHYSICAL_VOICE_CUES)
  .filter(([, recording]) => recording.assetPath === null)
  .map(([id, recording]) => ({ id, expectedPath: recording.expectedPath, requiredRecording: recording.requiredRecording }));

export interface PhysicalVoiceContext {
  impairment: number; breath: number; submerged: boolean; exhausted: boolean;
  coldShock: boolean; respiratoryDistress: boolean; speed: number;
  active: boolean; intensity: number;
  injurySeverity: "none" | "mild" | "moderate" | "serious" | "critical";
}

export function selectPhysicalVoiceCue(current: PhysicalVoiceContext, previous: PhysicalVoiceContext | null): PhysicalVoiceCueId | null {
  if (!current.active || current.intensity <= 0) return null;
  if (current.submerged) return current.respiratoryDistress ? "submergedExhale" : null;
  if (previous?.submerged && previous.breath < 0.85) return "recoveryGasp";
  if (current.coldShock && !previous?.coldShock) return "coldShockGasp";
  const severity = { none: 0, mild: 1, moderate: 2, serious: 3, critical: 4 };
  if (severity[current.injurySeverity] > severity[previous?.injurySeverity ?? "none"]) {
    return severity[current.injurySeverity] >= 3 ? "painSerious" : current.injurySeverity === "moderate" ? "painModerate" : "painMild";
  }
  if (current.exhausted || current.speed > 2.2 || current.breath < 0.65) return "exertionBreathing";
  return current.injurySeverity !== "none" ? "injuredBreathing" : null;
}
