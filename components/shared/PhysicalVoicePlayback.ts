import { PHYSICAL_VOICE_CUES, selectPhysicalVoiceCue, type PhysicalVoiceContext, type PhysicalVoiceCueId } from "./PhysicalVoiceCues";

export const physicalVoicePlaybackFailures: Array<{ cue: PhysicalVoiceCueId; assetPath: string; stack: string }> = [];

/** One recorded voice at a time. No oscillators, generated buffers, or fallback sound. */
export class PhysicalVoicePlayback {
  private playing: { id: PhysicalVoiceCueId; audio: HTMLAudioElement } | null = null;
  private previous: PhysicalVoiceContext | null = null;
  private cooldowns = new Map<PhysicalVoiceCueId, number>();
  private failed = new Set<PhysicalVoiceCueId>();
  private unlocked = false;
  private disposed = false;
  private createAudio: (src: string) => HTMLAudioElement;
  constructor(createAudio: (src: string) => HTMLAudioElement = src => new Audio(src)) {
    this.createAudio = createAudio;
  }

  unlock() { this.unlocked = true; }
  stopInhalation() {
    if (this.playing && PHYSICAL_VOICE_CUES[this.playing.id].containsInhalation) this.stop();
  }

  stop() {
    const current = this.playing;
    this.playing = null;
    if (!current) return;
    current.audio.onended = null;
    current.audio.onerror = null;
    current.audio.pause();
    current.audio.removeAttribute("src");
    current.audio.load();
  }

  dispose() { this.disposed = true; this.stop(); this.previous = null; this.cooldowns.clear(); }

  update(context: PhysicalVoiceContext, now: number) {
    if (this.disposed) return;
    const id = selectPhysicalVoiceCue(context, this.previous);
    this.previous = { ...context };
    if (!context.active || context.intensity <= 0) { this.stop(); return; }
    if (context.submerged) this.stopInhalation();
    if (this.playing) this.playing.audio.volume = Math.max(0, Math.min(1, context.intensity)) * PHYSICAL_VOICE_CUES[this.playing.id].volume;
    if (!id || !this.unlocked || this.failed.has(id)) return;
    const cue = PHYSICAL_VOICE_CUES[id];
    if (!cue.assetPath || (context.submerged && cue.containsInhalation)) return;
    if (now < (this.cooldowns.get(id) ?? 0)) return;
    if (this.playing && PHYSICAL_VOICE_CUES[this.playing.id].priority >= cue.priority) return;
    this.stop();
    const audio = this.createAudio(cue.assetPath);
    this.playing = { id, audio };
    audio.volume = Math.max(0, Math.min(1, context.intensity)) * cue.volume;
    audio.preload = "auto";
    this.cooldowns.set(id, now + cue.cooldownSeconds);
    const failed = (reason: unknown) => {
      if (this.disposed || this.playing?.audio !== audio) return;
      const error = reason instanceof Error ? reason : new Error(`Recorded physical cue ${id} failed: ${String(reason)}`);
      physicalVoicePlaybackFailures.push({ cue: id, assetPath: cue.assetPath!, stack: error.stack ?? error.message });
      console.error(`[PhysicalVoice] ${id} (${cue.assetPath})`, error);
      this.failed.add(id);
      this.stop();
    };
    audio.onerror = () => failed(new Error(`Media error ${audio.error?.code ?? "unknown"}: ${audio.error?.message ?? cue.assetPath}`));
    audio.onended = () => { if (this.playing?.audio === audio) this.stop(); };
    try { void audio.play().catch(failed); } catch (error) { failed(error); }
  }
}
