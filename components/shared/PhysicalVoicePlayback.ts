import {
  PHYSICAL_VOICE_CUES,
  selectPhysicalVoiceCue,
  type PhysicalVoiceBedId,
  type PhysicalVoiceContext,
  type PhysicalVoiceCueId,
} from "./PhysicalVoiceCues";

export const physicalVoicePlaybackFailures: Array<{ cue: PhysicalVoiceCueId; assetPath: string; stack: string }> = [];

const SEVERITY_RANK = { none: 0, mild: 1, moderate: 2, serious: 3, critical: 4 } as const;
const clamp01 = (value: number) => (value < 0 ? 0 : value > 1 ? 1 : value);
const moveTowards = (value: number, target: number, step: number) =>
  value < target ? Math.min(target, value + step) : Math.max(target, value - step);

interface VoiceBed {
  id: PhysicalVoiceBedId;
  source: AudioBufferSourceNode;
  gain: GainNode;
  filter: BiquadFilterNode;
  target: number;
  automationAt: number;
}

interface OneShot {
  id: PhysicalVoiceCueId;
  source: AudioBufferSourceNode;
  gain: GainNode;
  endsAt: number;
  terminal: boolean;
  disconnect: () => void;
}

interface MovementBed {
  source: AudioBufferSourceNode;
  gain: GainNode;
  filter: BiquadFilterNode;
  stopAt: number;
}

interface RecoveryBreath {
  source: AudioBufferSourceNode;
  gain: GainNode;
}

export interface PhysicalVoicePlaybackOptions {
  /** Injected in tests; the app creates its own on the first gesture. */
  context?: AudioContext;
  /** Injected in tests; defaults to fetch(). */
  fetchAsset?: (assetPath: string) => Promise<ArrayBuffer>;
}

/**
 * Trim head/tail silence, then build an equal-power crossfade loop. The output
 * ends one crossfade before the source end, so its last sample leads directly
 * into its (blended) first sample. The original recording is never modified.
 */
function buildLoopBuffer(ctx: AudioContext, buffer: AudioBuffer, crossfadeSeconds: number): AudioBuffer {
  const channels = buffer.numberOfChannels;
  const threshold = 0.0015;
  let start = 0;
  let end = buffer.length;
  const channel0 = buffer.getChannelData(0);
  const channel1 = channels > 1 ? buffer.getChannelData(1) : channel0;
  while (start < end && Math.abs(channel0[start]) < threshold && Math.abs(channel1[start]) < threshold) start += 1;
  while (end > start && Math.abs(channel0[end - 1]) < threshold && Math.abs(channel1[end - 1]) < threshold) end -= 1;
  if (end - start < buffer.sampleRate * 0.05) {
    start = 0;
    end = buffer.length;
  }
  const pad = Math.floor(buffer.sampleRate * 0.02);
  start = Math.max(0, start - pad);
  end = Math.min(buffer.length, end + pad);

  const frames = end - start;
  let fade = Math.min(Math.floor(buffer.sampleRate * crossfadeSeconds), Math.floor(frames * 0.25));
  if (fade < 32) fade = 0;
  const length = frames - fade;
  const out = ctx.createBuffer(channels, length, buffer.sampleRate);
  for (let channel = 0; channel < channels; channel += 1) {
    const source = buffer.getChannelData(channel);
    const target = out.getChannelData(channel);
    for (let i = 0; i < fade; i += 1) {
      const t = (i / fade) * Math.PI * 0.5;
      const head = Math.sin(t);
      const tail = Math.cos(t);
      target[i] = source[start + i] * head + source[start + frames - fade + i] * tail;
    }
    // The blended head replaces the last `fade` frames, so the steady middle
    // runs from the head's end to the tail's start.
    target.set(source.subarray(start + fade, start + frames - fade), fade);
  }
  return out;
}

/** Shared, decoded investigator voice. One graph for the whole session. */
export class PhysicalVoicePlayback {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private buffers = new Map<PhysicalVoiceCueId, AudioBuffer>();
  private preloading: Promise<void> | null = null;
  private failed = new Set<PhysicalVoiceCueId>();
  private unlocked = false;
  private suspended = false;
  private disposed = false;
  private intensity = 1;
  private previous: PhysicalVoiceContext | null = null;
  private cooldowns = new Map<PhysicalVoiceCueId, number>();
  private duckUntil = 0;
  private exertion = 0;
  private movementLevel = 0;
  private bed: VoiceBed | null = null;
  private movement: MovementBed | null = null;
  private oneShot: OneShot | null = null;
  private recovery: RecoveryBreath | null = null;
  private terminalPlayed = false;
  private lastUpdateNow = -Infinity;
  private options: PhysicalVoicePlaybackOptions;
  private ownsContext = false;

  constructor(options: PhysicalVoicePlaybackOptions = {}) {
    this.options = options;
  }

  private ensureContext(): AudioContext | null {
    if (this.disposed) return null;
    if (this.ctx) return this.ctx;
    let ctx = this.options.context ?? null;
    if (ctx) {
      this.ownsContext = false;
    } else if (typeof window !== "undefined") {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      try {
        ctx = new Ctor({ latencyHint: "interactive" });
        this.ownsContext = true;
      } catch {
        return null;
      }
    }
    if (!ctx) return null;
    this.ctx = ctx;
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    this.master = master;
    return ctx;
  }

  /** First user gesture: create/resume the context and decode the recordings. */
  unlock() {
    if (this.disposed) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (!this.unlocked) {
      this.unlocked = true;
      this.applyMaster(0.08);
      void this.preload();
    }
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
  }

  /** Decode the ten recordings once; repeated calls share one promise. */
  preload(): Promise<void> {
    if (this.preloading) return this.preloading;
    const ctx = this.ctx;
    if (!ctx) return Promise.resolve();
    const load = async (id: PhysicalVoiceCueId) => {
      if (this.buffers.has(id) || this.failed.has(id)) return;
      const cue = PHYSICAL_VOICE_CUES[id];
      try {
        const data = await (this.options.fetchAsset
          ? this.options.fetchAsset(cue.assetPath)
          : fetch(cue.assetPath).then((response) => {
              if (!response.ok) throw new Error(`HTTP ${response.status} for ${cue.assetPath}`);
              return response.arrayBuffer();
            }));
        if (this.disposed) return;
        const decoded = await ctx.decodeAudioData(data);
        if (this.disposed) return;
        this.buffers.set(id, cue.loop ? buildLoopBuffer(ctx, decoded, cue.loopCrossfade) : decoded);
      } catch (error) {
        this.fail(id, error);
      }
    };
    this.preloading = Promise.all((Object.keys(PHYSICAL_VOICE_CUES) as PhysicalVoiceCueId[]).map(load)).then(
      () => undefined,
    );
    return this.preloading;
  }

  private fail(id: PhysicalVoiceCueId, reason: unknown) {
    if (this.failed.has(id)) return;
    this.failed.add(id);
    const cue = PHYSICAL_VOICE_CUES[id];
    const error = reason instanceof Error ? reason : new Error(String(reason));
    physicalVoicePlaybackFailures.push({ cue: id, assetPath: cue.assetPath, stack: error.stack ?? error.message });
    console.error(`[PhysicalVoice] ${id} (${cue.assetPath})`, error);
  }

  /** The existing expedition distress-audio preference, 0..1. */
  setIntensity(level: number) {
    const next = Number.isFinite(level) ? clamp01(level) : 1;
    if (Math.abs(next - this.intensity) < 0.001) return;
    this.intensity = next;
    this.applyMaster(0.12);
    if (next <= 0) this.stopContinuous(0.18);
  }

  /** Menus, blur and hidden tabs silence the voice; game state is untouched. */
  setSuspended(suspended: boolean) {
    if (this.suspended === suspended) return;
    this.suspended = suspended;
    this.applyMaster(suspended ? 0.05 : 0.12);
    if (suspended) this.stopContinuous(0.12);
  }

  private applyMaster(timeConstant: number) {
    if (!this.ctx || !this.master) return;
    const target = this.unlocked && !this.suspended ? this.intensity : 0;
    this.master.gain.setTargetAtTime(target, this.ctx.currentTime, timeConstant);
  }

  private nowSeconds() {
    if (Number.isFinite(this.lastUpdateNow)) return this.lastUpdateNow;
    return typeof performance !== "undefined" ? performance.now() / 1000 : 0;
  }

  /** Called once per frame by the shared physical presentation. */
  update(context: PhysicalVoiceContext, now: number) {
    if (this.disposed) return;
    const previous = this.previous;
    this.previous = { ...context };
    if (!this.ctx || !this.unlocked) return;
    // TerrainLocomotion and a case camera can both present the same player.
    if (now - this.lastUpdateNow < 0.004) return;
    const dt = this.lastUpdateNow === -Infinity ? 0 : Math.min(0.1, Math.max(0, now - this.lastUpdateNow));
    this.lastUpdateNow = now;

    if (!context.active || this.suspended || this.intensity <= 0) {
      this.stopContinuous(0.25);
      this.exertion = moveTowards(this.exertion, 0, dt * 0.4);
      return;
    }

    this.updateMovementBed(context, dt);
    if (context.submerged) this.stopAirBed(0.12);
    else this.updateAirBeds(context, dt);

    const reaction = selectPhysicalVoiceCue(context, previous);
    if (reaction) this.trigger(reaction, now);
    this.reapOneShot(now);
  }

  private updateAirBeds(context: PhysicalVoiceContext, dt: number) {
    const rank = SEVERITY_RANK[context.injurySeverity];
    const exertionTarget = context.exhausted ? 1 : clamp01((context.speed - 1.4) / 2.4);
    const rate = exertionTarget > this.exertion ? 0.3 : 0.15;
    this.exertion = moveTowards(this.exertion, exertionTarget, rate * dt);

    let id: PhysicalVoiceBedId | null = null;
    let level = 0;
    let playbackRate = 1;
    if (rank > 0) {
      id = "injuredBreathing";
      level = [0, 0.45, 0.68, 0.86, 1][rank];
      playbackRate = 1.04 - rank * 0.03;
    } else if (this.exertion > 0.05) {
      id = "exertionBreathing";
      level = this.exertion;
      playbackRate = 1 + this.exertion * 0.06;
    }
    this.setAirBed(id, level, playbackRate);
  }

  private setAirBed(id: PhysicalVoiceBedId | null, level: number, playbackRate: number) {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;
    const now = ctx.currentTime;

    if (this.bed && this.bed.id !== id) {
      this.fadeBed(this.bed, now, 1.1);
      this.bed = null;
    }
    if (!id) {
      if (this.bed) {
        this.fadeBed(this.bed, now, 1.5);
        this.bed = null;
      }
      return;
    }
    if (!this.bed) {
      const buffer = this.buffers.get(id);
      if (!buffer) return;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 5200;
      filter.Q.value = 0.4;
      const gain = ctx.createGain();
      gain.gain.value = 0.0001;
      source.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      source.start(now + 0.01);
      this.bed = { id, source, gain, filter, target: 0, automationAt: -1 };
    }

    const bed = this.bed;
    const duck = this.nowSeconds() < this.duckUntil ? 0.28 : 1;
    const target = clamp01(level) * duck;
    bed.source.playbackRate.setTargetAtTime(playbackRate, now, 0.5);
    if (Math.abs(target - bed.target) > 0.02 || now - bed.automationAt > 0.9) {
      bed.gain.gain.setTargetAtTime(Math.max(0.0001, target), now, target > bed.target ? 0.55 : 0.4);
      bed.target = target;
      bed.automationAt = now;
    }
  }

  private fadeBed(bed: VoiceBed, at: number, seconds: number) {
    bed.gain.gain.cancelScheduledValues(at);
    bed.gain.gain.setTargetAtTime(0.0001, at, seconds / 4);
    this.disposeSource(bed.source, at + seconds + 0.05, () => {
      bed.filter.disconnect();
      bed.gain.disconnect();
    });
  }

  private stopAirBed(seconds: number) {
    if (!this.ctx || !this.bed) return;
    this.fadeBed(this.bed, this.ctx.currentTime, seconds);
    this.bed = null;
  }

  private updateMovementBed(context: PhysicalVoiceContext, dt: number) {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;
    const targetLevel = context.submerged ? clamp01((context.underwaterSpeed ?? 0) / 2.4) : 0;
    const rate = targetLevel > this.movementLevel ? 2.2 : 1.05;
    this.movementLevel = moveTowards(this.movementLevel, targetLevel, rate * dt);

    if (!this.movement && this.movementLevel > 0.01) {
      const buffer = this.buffers.get("movingUnderwater");
      if (buffer) {
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = 520;
        filter.Q.value = 0.6;
        const gain = ctx.createGain();
        gain.gain.value = 0.0001;
        source.connect(filter);
        filter.connect(gain);
        gain.connect(master);
        source.start(ctx.currentTime + 0.01);
        this.movement = { source, gain, filter, stopAt: Infinity };
      }
    }

    const bed = this.movement;
    if (!bed) return;
    const now = ctx.currentTime;
    bed.gain.gain.setTargetAtTime(Math.max(0.0001, this.movementLevel * 0.8), now, 0.18);
    bed.filter.frequency.setTargetAtTime(420 + 360 * this.movementLevel, now, 0.2);
    if (this.movementLevel < 0.004) {
      if (bed.stopAt === Infinity) bed.stopAt = now + 1.2;
      else if (now > bed.stopAt) this.fadeMovement(0.3);
    } else {
      bed.stopAt = Infinity;
    }
  }

  private fadeMovement(seconds: number) {
    const bed = this.movement;
    const ctx = this.ctx;
    this.movement = null;
    if (!bed || !ctx) return;
    const now = ctx.currentTime;
    bed.gain.gain.setTargetAtTime(0.0001, now, seconds / 4);
    this.disposeSource(bed.source, now + seconds + 0.05, () => {
      bed.filter.disconnect();
      bed.gain.disconnect();
    });
  }

  private stopAirAndMovement(seconds: number) {
    this.stopAirBed(seconds);
    this.fadeMovement(seconds);
  }

  /** Stops continuous layers; a terminal reaction is allowed to finish. */
  stopContinuous(seconds: number) {
    this.stopAirAndMovement(seconds);
    if (this.oneShot && !this.oneShot.terminal) this.fadeOneShot(seconds);
  }

  stopInhalation() {
    if (this.oneShot && PHYSICAL_VOICE_CUES[this.oneShot.id].containsInhalation) this.fadeOneShot(0.06);
    this.stopAirBed(0.1);
  }

  private trigger(id: PhysicalVoiceCueId, now: number) {
    const cue = PHYSICAL_VOICE_CUES[id];
    if (cue.priority <= 0) return;
    if (this.failed.has(id) || !this.buffers.has(id)) return;
    if (now < (this.cooldowns.get(id) ?? 0)) return;
    if (this.oneShot) {
      const active = PHYSICAL_VOICE_CUES[this.oneShot.id];
      if (active.priority >= cue.priority) return;
      this.fadeOneShot(0.08);
    }
    this.startOneShot(id, now, 1);
  }

  private startOneShot(id: PhysicalVoiceCueId, now: number, level: number, terminal = false) {
    const ctx = this.ctx;
    const master = this.master;
    const buffer = this.buffers.get(id);
    if (!ctx || !master || !buffer) return;
    const cue = PHYSICAL_VOICE_CUES[id];
    const startAt = ctx.currentTime + 0.015;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = cue.rate * (0.985 + Math.random() * 0.03);
    const gain = ctx.createGain();
    const peak = Math.max(0.0002, cue.volume * clamp01(level));
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(peak, startAt + 0.03);

    const disposers: Array<() => void> = [];
    source.connect(gain);
    if (id === "submergedExhale") {
      // Underwater treatment: body absorption plus a short enclosed tail.
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = "lowpass";
      lowpass.frequency.value = 780;
      lowpass.Q.value = 0.8;
      const delay = ctx.createDelay(0.3);
      delay.delayTime.value = 0.09;
      const feedback = ctx.createGain();
      feedback.gain.value = 0.22;
      const wet = ctx.createGain();
      wet.gain.value = 0.3;
      source.disconnect();
      source.connect(lowpass);
      lowpass.connect(gain);
      lowpass.connect(delay);
      delay.connect(feedback);
      feedback.connect(delay);
      delay.connect(wet);
      wet.connect(gain);
      disposers.push(() => {
        lowpass.disconnect();
        delay.disconnect();
        feedback.disconnect();
        wet.disconnect();
      });
    }
    gain.connect(master);

    const rate = Math.max(0.5, source.playbackRate.value);
    this.oneShot = {
      id,
      source,
      gain,
      endsAt: now + buffer.duration / rate + 0.15,
      terminal,
      disconnect: () => {
        disposers.forEach((dispose) => dispose());
        gain.disconnect();
      },
    };
    this.cooldowns.set(id, now + cue.cooldownSeconds);
    if (cue.priority >= 5) this.duckUntil = now + Math.max(0.9, (buffer.duration / rate) * 0.7);
    // A gasp replaces the breath it interrupts; a pain reaction lets the bed
    // continue underneath (ducked) instead of restarting it.
    if (cue.priority >= 7) this.stopAirBed(0.08);
    if (terminal) this.stopAirAndMovement(0.15);

    source.onended = () => {
      if (this.oneShot?.source === source) this.oneShot = null;
      disposers.forEach((dispose) => dispose());
      try {
        source.disconnect();
      } catch {
        // Already disconnected.
      }
    };
    source.start(startAt);
  }

  private fadeOneShot(seconds: number) {
    const current = this.oneShot;
    const ctx = this.ctx;
    this.oneShot = null;
    if (!current || !ctx) return;
    const now = ctx.currentTime;
    current.gain.gain.cancelScheduledValues(now);
    current.gain.gain.setTargetAtTime(0.0001, now, seconds / 4);
    this.disposeSource(current.source, now + seconds + 0.03);
  }

  private reapOneShot(now: number) {
    if (this.oneShot && now > this.oneShot.endsAt) this.fadeOneShot(0.08);
  }

  /**
   * Terminal injury reaction. Dry-land terminal events groan once; drowning
   * never uses this recording. The cue outlives the outgoing case scene.
   */
  playTerminal(outcome: string) {
    if (this.disposed || outcome === "drowning" || this.terminalPlayed) return;
    this.unlock();
    if (!this.ctx || !this.unlocked || this.suspended || this.intensity <= 0) return;
    if (!this.buffers.has("deathGroan")) return;
    this.terminalPlayed = true;
    this.stopAirBed(0.06);
    this.fadeMovement(0.2);
    if (this.oneShot) this.fadeOneShot(0.06);
    this.startOneShot("deathGroan", this.nowSeconds(), 1, true);
  }

  /** A new expedition may groan again; beds and cooldowns start clean. */
  resetSession() {
    this.terminalPlayed = false;
    this.exertion = 0;
    this.cooldowns.clear();
    this.previous = null;
    this.stopContinuous(0.2);
  }

  /**
   * The Archive recovery breath: one restrained, slowing recording into the
   * warm room, faded in and out by the shared voice bus. Silent when the cue is
   * unavailable or audio is muted/preferred off.
   */
  playRecoveryBreath(durationMs: number): () => void {
    let cancelled = false;
    this.unlock();
    if (!this.ctx || !this.unlocked || this.suspended || this.intensity <= 0) return () => {};
    const start = () => {
      if (cancelled) return () => {};
      return this.startRecoveryBreath(durationMs);
    };
    if (!this.buffers.has("injuredBreathing") && !this.buffers.has("exertionBreathing")) {
      void this.preload().then(() => {
        if (!cancelled) this.startRecoveryBreath(durationMs);
      });
      return () => {
        cancelled = true;
        this.stopRecovery(0.12);
      };
    }
    return start();
  }

  private startRecoveryBreath(durationMs: number): () => void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || this.disposed || this.suspended) return () => {};
    const id: PhysicalVoiceCueId = this.buffers.has("injuredBreathing") ? "injuredBreathing" : "exertionBreathing";
    const buffer = this.buffers.get(id);
    if (!buffer) return () => {};
    this.stopRecovery(0.2);
    const seconds = Math.min(6, Math.max(1.5, durationMs / 1000));
    const startAt = ctx.currentTime + 0.02;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.setValueAtTime(0.95, startAt);
    source.playbackRate.linearRampToValueAtTime(0.86, startAt + seconds);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 4200;
    filter.Q.value = 0.4;
    const gain = ctx.createGain();
    const peak = Math.max(0.0002, PHYSICAL_VOICE_CUES[id].volume * 0.42);
    const releaseAt = Math.max(startAt + 0.7, startAt + seconds - 1.15);
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(peak, startAt + 0.55);
    gain.gain.setValueAtTime(peak, releaseAt);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(startAt);
    source.stop(startAt + seconds + 0.05);
    const recovery = { source, gain };
    this.recovery = recovery;
    source.onended = () => {
      if (this.recovery?.source === source) this.recovery = null;
      try {
        filter.disconnect();
        gain.disconnect();
        source.disconnect();
      } catch {
        // Already released.
      }
    };
    return () => this.stopRecovery(0.18);
  }

  private stopRecovery(seconds: number) {
    const recovery = this.recovery;
    const ctx = this.ctx;
    this.recovery = null;
    if (!recovery || !ctx) return;
    const now = ctx.currentTime;
    recovery.gain.gain.cancelScheduledValues(now);
    recovery.gain.gain.setTargetAtTime(0.0001, now, seconds / 4);
    this.disposeSource(recovery.source, now + seconds + 0.05);
  }

  private disposeSource(source: AudioBufferSourceNode, at: number, extra?: () => void) {
    try {
      source.stop(at);
    } catch {
      // Source already stopped.
    }
    const previous = source.onended;
    source.onended = (event) => {
      try {
        source.disconnect();
      } catch {
        // Already disconnected.
      }
      extra?.();
      if (typeof previous === "function") previous.call(source, event);
    };
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.stopContinuous(0.05);
    this.stopRecovery(0.05);
    try {
      if (this.ownsContext) void this.ctx?.close();
    } catch {
      // Context may already be closed.
    }
    this.buffers.clear();
    this.cooldowns.clear();
    this.previous = null;
    this.ctx = null;
    this.master = null;
  }

  /** Small, allocation-light snapshot for the focused verification harness. */
  diagnostics() {
    return {
      unlocked: this.unlocked,
      suspended: this.suspended,
      intensity: this.intensity,
      masterGain: this.master?.gain.value ?? 0,
      contextState: this.ctx?.state ?? "none",
      loaded: [...this.buffers.keys()],
      failed: [...this.failed],
      bed: this.bed?.id ?? null,
      bedTarget: this.bed?.target ?? 0,
      exertion: this.exertion,
      movementLevel: this.movementLevel,
      movementActive: Boolean(this.movement),
      oneShot: this.oneShot?.id ?? null,
      terminalPlayed: this.terminalPlayed,
      recovery: Boolean(this.recovery),
    };
  }
}

let sharedVoice: PhysicalVoicePlayback | null = null;

/**
 * Page-lifetime voice instance. It survives case cameras, menus and return
 * transitions, so recordings are decoded once and a terminal cue is not cut
 * off by the outgoing scene's teardown.
 */
export function getInvestigatorVoice(): PhysicalVoicePlayback {
  if (!sharedVoice) {
    sharedVoice = new PhysicalVoicePlayback();
    if (typeof window !== "undefined") {
      (window as unknown as { __vpInvestigatorVoice?: PhysicalVoicePlayback }).__vpInvestigatorVoice = sharedVoice;
      const unlock = () => sharedVoice?.unlock();
      window.addEventListener("pointerdown", unlock, { passive: true });
      window.addEventListener("keydown", unlock);
    }
  }
  return sharedVoice;
}
