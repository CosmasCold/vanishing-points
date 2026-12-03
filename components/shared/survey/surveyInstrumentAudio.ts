/**
 * Instrument feedback integration points.
 *
 * The VP Field Survey Instrument is meant to be heard as much as seen, but the
 * brief forbids synthesized sci-fi placeholders. These cues therefore load from
 * optional recordings; when a file is absent the cue is silent and the module
 * performs no work beyond one failed request per page lifetime.
 *
 * Expected assets (drop them in to enable the cues, no code change needed):
 *   /audio/survey/instrument-handle.wav   open / close handling
 *   /audio/survey/instrument-power.wav    screen initialisation
 *   /audio/survey/instrument-button.wav   tactile button tick
 *   /audio/survey/instrument-confirm.wav  selection confirmation
 *   /audio/survey/instrument-floor.wav    floor transition
 *   /audio/survey/instrument-mode.wav     mode transition
 *
 * Kept deliberately restrained: each cue is mixed well below speech level.
 */

export type SurveyInstrumentCue =
  | "handle"
  | "power"
  | "button"
  | "confirm"
  | "floor"
  | "mode";

const CUE_PATHS: Record<SurveyInstrumentCue, string> = {
  handle: "/audio/survey/instrument-handle.wav",
  power: "/audio/survey/instrument-power.wav",
  button: "/audio/survey/instrument-button.wav",
  confirm: "/audio/survey/instrument-confirm.wav",
  floor: "/audio/survey/instrument-floor.wav",
  mode: "/audio/survey/instrument-mode.wav",
};

const CUE_GAIN: Record<SurveyInstrumentCue, number> = {
  handle: 0.5,
  power: 0.34,
  button: 0.22,
  confirm: 0.3,
  floor: 0.32,
  mode: 0.26,
};

let context: AudioContext | null = null;
let master: GainNode | null = null;
const buffers = new Map<SurveyInstrumentCue, AudioBuffer>();
const loading = new Set<SurveyInstrumentCue>();
const unavailable = new Set<SurveyInstrumentCue>();

function audioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (context) return context;
  const Ctor = window.AudioContext;
  if (!Ctor) return null;
  try {
    context = new Ctor();
    master = context.createGain();
    master.gain.value = 0.9;
    master.connect(context.destination);
    return context;
  } catch {
    return null;
  }
}

function load(cue: SurveyInstrumentCue, ctx: AudioContext) {
  if (loading.has(cue) || unavailable.has(cue) || buffers.has(cue)) return;
  loading.add(cue);
  void fetch(CUE_PATHS[cue])
    .then((response) => {
      if (!response.ok) throw new Error("missing");
      return response.arrayBuffer();
    })
    .then((data) => ctx.decodeAudioData(data))
    .then((buffer) => {
      buffers.set(cue, buffer);
    })
    .catch(() => {
      unavailable.add(cue);
    })
    .finally(() => {
      loading.delete(cue);
    });
}

/** Play a cue if its recording exists. Never throws, never synthesises. */
export function playSurveyInstrumentCue(cue: SurveyInstrumentCue, gain = 1) {
  const ctx = audioContext();
  if (!ctx || !master) return;
  if (ctx.state === "suspended") void ctx.resume().catch(() => {});
  const buffer = buffers.get(cue);
  if (!buffer) {
    load(cue, ctx);
    return;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const level = ctx.createGain();
  level.gain.value = CUE_GAIN[cue] * gain;
  source.connect(level);
  level.connect(master);
  source.start();
}
