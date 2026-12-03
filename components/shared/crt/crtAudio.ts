/**
 * CRT terminal feedback.
 *
 * The machines are meant to be heard, but only from real recordings: nothing
 * here synthesises a placeholder tone. Cues load from optional files and stay
 * silent when a file is absent (one failed request per page lifetime). The
 * mains hum is the repository's own electrical recording, faded in only while a
 * terminal is actually in use, so it reads as the nearest machine rather than a
 * second ambience layer.
 *
 * Expected assets (drop them in to enable the cues, no code change needed):
 *   /audio/terminals/crt-power-on.wav    switch-on and raster
 *   /audio/terminals/crt-power-off.wav   switch-off collapse
 *   /audio/terminals/crt-key.wav         mechanical key press
 *   /audio/terminals/crt-confirm.wav     selection confirmed
 *   /audio/terminals/crt-retrieve.wav    catalogue retrieval
 *   /audio/terminals/crt-denied.wav      access refused
 */

export type CrtCue = "power-on" | "power-off" | "key" | "confirm" | "retrieve" | "denied";

const CUE_PATHS: Record<CrtCue, string> = {
  "power-on": "/audio/terminals/crt-power-on.wav",
  "power-off": "/audio/terminals/crt-power-off.wav",
  key: "/audio/terminals/crt-key.wav",
  confirm: "/audio/terminals/crt-confirm.wav",
  retrieve: "/audio/terminals/crt-retrieve.wav",
  denied: "/audio/terminals/crt-denied.wav",
};

const CUE_GAIN: Record<CrtCue, number> = {
  "power-on": 0.26,
  "power-off": 0.2,
  key: 0.1,
  confirm: 0.16,
  retrieve: 0.18,
  denied: 0.2,
};

const HUM_PATH = "/audio/ambience/electrical-hum.mp3";
const HUM_LEVEL = 0.13;

let context: AudioContext | null = null;
let master: GainNode | null = null;
const buffers = new Map<CrtCue, AudioBuffer>();
const loading = new Set<CrtCue>();
const unavailable = new Set<CrtCue>();

interface HumVoice {
  source: AudioBufferSourceNode;
  gain: GainNode;
}
const hums = new Map<string, HumVoice>();
let humBuffer: AudioBuffer | null = null;
let humLoading = false;
let humUnavailable = false;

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

function load(cue: CrtCue, ctx: AudioContext) {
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

/** Play a terminal cue if its recording exists. Never throws, never synthesises. */
export function playCrtCue(cue: CrtCue, gain = 1) {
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

function loadHum(ctx: AudioContext) {
  if (humLoading || humUnavailable || humBuffer) return;
  humLoading = true;
  void fetch(HUM_PATH)
    .then((response) => {
      if (!response.ok) throw new Error("missing");
      return response.arrayBuffer();
    })
    .then((data) => ctx.decodeAudioData(data))
    .then((buffer) => {
      humBuffer = buffer;
    })
    .catch(() => {
      humUnavailable = true;
    })
    .finally(() => {
      humLoading = false;
    });
}

/** Fades the local mains hum for one machine. `level` is 0..1 of the nominal mix. */
export function setCrtHum(terminalId: string, level: number) {
  const ctx = audioContext();
  if (!ctx || !master) return;
  if (!humBuffer) {
    loadHum(ctx);
    if (level <= 0) return;
  }
  const existing = hums.get(terminalId);
  const now = ctx.currentTime;
  if (level <= 0) {
    if (!existing) return;
    hums.delete(terminalId);
    existing.gain.gain.cancelScheduledValues(now);
    existing.gain.gain.setTargetAtTime(0, now, 0.25);
    try {
      existing.source.stop(now + 1.2);
    } catch {
      // already stopped
    }
    return;
  }
  if (existing) {
    existing.gain.gain.setTargetAtTime(HUM_LEVEL * level, now, 0.2);
    return;
  }
  if (!humBuffer || !master) return;
  const source = ctx.createBufferSource();
  source.buffer = humBuffer;
  source.loop = true;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.gain.setTargetAtTime(HUM_LEVEL * level, now, 0.35);
  source.connect(gain);
  gain.connect(master);
  source.start();
  hums.set(terminalId, { source, gain });
}

export function stopAllCrtHum() {
  for (const id of [...hums.keys()]) setCrtHum(id, 0);
}
