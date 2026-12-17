let audioContext: AudioContext | null = null;
let unlocked = false;

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioContext) {
    try {
      audioContext = new Ctx();
    } catch {
      audioContext = null;
    }
  }
  return audioContext;
}

function ensureRunning(ctx: AudioContext) {
  if (ctx.state === "suspended") {
    try { void ctx.resume(); } catch {}
  }
}

function tone(freq: number, duration: number, volume: number, type: OscillatorType = "square", filterHz?: number) {
  const ctx = getContext();
  if (!ctx) return;
  ensureRunning(ctx);
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume), now + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  if (filterHz) {
    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = filterHz;
    osc.connect(filter);
    filter.connect(gain);
  } else {
    osc.connect(gain);
  }
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playTick() {
  tone(2200, 0.012, 0.018, "square", 1400);
}

export function playSelect() {
  tone(180, 0.06, 0.05, "triangle");
  setTimeout(() => tone(1400, 0.01, 0.022, "square", 900), 18);
}

export function playStamp() {
  tone(95, 0.09, 0.07, "sawtooth");
  setTimeout(() => tone(620, 0.015, 0.03, "square", 500), 28);
}

export function playAlert() {
  tone(260, 0.12, 0.045, "sine");
  setTimeout(() => tone(200, 0.1, 0.04, "sine"), 70);
}
