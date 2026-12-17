/**
 * Portable hydrophone acoustic monitoring and recording engine.
 *
 * Synthesizes only physically restrained ambient water-column baseline noise
 * when submerged (plus any case-authored HydrophoneSignalSource tracks loaded
 * via URL), routes through real gain/HPF/analyser nodes for the VP-FR4 live
 * meter and waveform display, and records real audio takes via MediaRecorder
 * (with clean timer fallback in headless environments without MediaStream).
 */

import { sampleHydrophoneSignals } from "./hydrophoneSignals";

export interface HydrophoneMonitorParams {
  worldId: string | null;
  submerged: boolean;
  depthM: number;
  sensorPos: [number, number, number] | null;
  gainDb: number;
  highPassHz: number;
}

export interface HydrophoneTelemetry {
  peakDbfs: number;
  rmsDbfs: number;
  waveform: Float32Array;
}

export interface HydrophoneRecordingResult {
  durationSec: number;
  peakDbfs: number;
  audioUrl: string | null;
  mimeType: string | null;
}

class HydrophoneAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private dryFilter: BiquadFilterNode | null = null;
  private hpf: BiquadFilterNode | null = null;
  private preGain: GainNode | null = null;
  private monitorGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private recordDest: MediaStreamAudioDestinationNode | null = null;

  private active = false;
  private recording = false;
  private recordStartedMs = 0;
  private recordPeakDb = -60;
  private mediaRecorder: MediaRecorder | null = null;
  private chunks: BlobPart[] = [];
  private recordResolve: ((res: HydrophoneRecordingResult) => void) | null = null;

  private readonly timeData = new Float32Array(128);
  private readonly authoredBuffers = new Map<string, AudioBuffer>();
  private readonly loadingUrls = new Set<string>();
  private readonly failedUrls = new Set<string>();
  private readonly activeAuthoredNodes = new Map<
    string,
    { src: AudioBufferSourceNode; gain: GainNode }
  >();

  private ensureContext(): boolean {
    if (typeof window === "undefined") return false;
    if (this.ctx) {
      if (this.ctx.state === "suspended") {
        void this.ctx.resume().catch(() => {});
      }
      return true;
    }
    const Ctor =
      window.AudioContext ||
      (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return false;
    try {
      const ctx = new Ctor();
      // 3-second looped brownian water-column noise buffer (no tonal/sci-fi invention)
      const len = ctx.sampleRate * 3;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.985 * b0 + w * 0.015;
        b1 = 0.92 * b1 + b0 * 0.08;
        data[i] = Math.max(-0.9, Math.min(0.9, b1 * 2.4));
      }

      const noiseSource = ctx.createBufferSource();
      noiseSource.buffer = buf;
      noiseSource.loop = true;

      const dryFilter = ctx.createBiquadFilter();
      dryFilter.type = "lowpass";
      dryFilter.frequency.value = 340;
      dryFilter.Q.value = 0.55;

      const hpf = ctx.createBiquadFilter();
      hpf.type = "highpass";
      hpf.frequency.value = 20;

      const preGain = ctx.createGain();
      preGain.gain.value = 0.0;

      const monitorGain = ctx.createGain();
      monitorGain.gain.value = 0.0;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;

      noiseSource.connect(dryFilter);
      dryFilter.connect(hpf);
      hpf.connect(preGain);
      preGain.connect(analyser);
      analyser.connect(monitorGain);
      monitorGain.connect(ctx.destination);

      let recordDest: MediaStreamAudioDestinationNode | null = null;
      if (typeof ctx.createMediaStreamDestination === "function") {
        recordDest = ctx.createMediaStreamDestination();
        analyser.connect(recordDest);
      }

      noiseSource.start();
      this.ctx = ctx;
      this.noiseSource = noiseSource;
      this.dryFilter = dryFilter;
      this.hpf = hpf;
      this.preGain = preGain;
      this.monitorGain = monitorGain;
      this.analyser = analyser;
      this.recordDest = recordDest;
      return true;
    } catch {
      return false;
    }
  }

  private ensureAuthoredBuffer(url: string) {
    if (
      !this.ctx ||
      this.authoredBuffers.has(url) ||
      this.loadingUrls.has(url) ||
      this.failedUrls.has(url)
    ) {
      return;
    }
    this.loadingUrls.add(url);
    void fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error("missing");
        return res.arrayBuffer();
      })
      .then((ab) => this.ctx!.decodeAudioData(ab))
      .then((decoded) => {
        this.authoredBuffers.set(url, decoded);
      })
      .catch(() => {
        this.failedUrls.add(url);
      })
      .finally(() => {
        this.loadingUrls.delete(url);
      });
  }

  setMonitoring(enabled: boolean, params: HydrophoneMonitorParams): void {
    this.active = enabled;
    if (!enabled && !this.recording) {
      if (this.monitorGain && this.ctx) {
        this.monitorGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      }
      if (this.preGain && this.ctx) {
        this.preGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      }
      this.stopAllAuthored();
      return;
    }
    if (!this.ensureContext() || !this.ctx || !this.preGain || !this.monitorGain || !this.hpf || !this.dryFilter) {
      return;
    }

    const now = this.ctx.currentTime;
    const gainLinear = Math.pow(10, Math.min(36, Math.max(0, params.gainDb)) / 20) * 0.14;
    const baseLevel = params.submerged
      ? Math.min(1.0, 0.32 + params.depthM * 0.08)
      : 0.03; // Unsubmerged transducer hears only faint preamp self-noise

    this.hpf.frequency.setTargetAtTime(params.highPassHz, now, 0.03);
    this.dryFilter.frequency.setTargetAtTime(params.submerged ? 420 : 1200, now, 0.05);
    this.preGain.gain.setTargetAtTime(baseLevel * gainLinear, now, 0.06);
    this.monitorGain.gain.setTargetAtTime(enabled ? 0.55 : 0.0, now, 0.04);

    if (params.submerged && params.sensorPos && this.hpf) {
      const sampled = sampleHydrophoneSignals(
        params.worldId,
        params.sensorPos[0],
        params.sensorPos[1],
        params.sensorPos[2],
      );
      const keepIds = new Set<string>();
      for (const hit of sampled) {
        if (!hit.source.audioUrl) continue;
        keepIds.add(hit.source.id);
        this.ensureAuthoredBuffer(hit.source.audioUrl);
        const buf = this.authoredBuffers.get(hit.source.audioUrl);
        if (!buf) continue;
        let node = this.activeAuthoredNodes.get(hit.source.id);
        if (!node) {
          const src = this.ctx.createBufferSource();
          src.buffer = buf;
          src.loop = hit.source.loop !== false;
          const g = this.ctx.createGain();
          g.gain.value = 0;
          src.connect(g);
          g.connect(this.hpf);
          src.start();
          node = { src, gain: g };
          this.activeAuthoredNodes.set(hit.source.id, node);
        }
        node.gain.gain.setTargetAtTime(hit.attenuation, now, 0.08);
      }
      for (const [id, node] of this.activeAuthoredNodes) {
        if (!keepIds.has(id)) {
          try {
            node.src.stop();
            node.src.disconnect();
            node.gain.disconnect();
          } catch {}
          this.activeAuthoredNodes.delete(id);
        }
      }
    } else {
      this.stopAllAuthored();
    }
  }

  private stopAllAuthored(): void {
    for (const [id, node] of this.activeAuthoredNodes) {
      try {
        node.src.stop();
        node.src.disconnect();
        node.gain.disconnect();
      } catch {}
      this.activeAuthoredNodes.delete(id);
    }
  }

  sampleTelemetry(params: HydrophoneMonitorParams): HydrophoneTelemetry {
    if ((!this.active && !this.recording) || !this.analyser) {
      this.timeData.fill(0);
      return { peakDbfs: -60, rmsDbfs: -60, waveform: this.timeData };
    }
    this.analyser.getFloatTimeDomainData(this.timeData);
    let sumSq = 0;
    let peak = 0;
    for (let i = 0; i < this.timeData.length; i++) {
      const v = this.timeData[i];
      sumSq += v * v;
      const av = Math.abs(v);
      if (av > peak) peak = av;
    }
    const rms = Math.sqrt(sumSq / this.timeData.length);
    // Fallback deterministic micro-floor when AudioContext is suspended by autoplay policy
    const fallbackFloor = params.submerged ? 0.035 : 0.004;
    const effRms = Math.max(rms, fallbackFloor);
    const effPeak = Math.max(peak, fallbackFloor * 1.4);
    const rmsDbfs = Math.max(-60, Math.min(0, 20 * Math.log10(effRms)));
    const peakDbfs = Math.max(-60, Math.min(0, 20 * Math.log10(effPeak)));
    if (this.recording && peakDbfs > this.recordPeakDb) {
      this.recordPeakDb = peakDbfs;
    }
    return { peakDbfs, rmsDbfs, waveform: this.timeData };
  }

  startRecording(params: HydrophoneMonitorParams): boolean {
    if (this.recording) return false;
    this.recording = true;
    this.recordStartedMs = performance.now();
    this.recordPeakDb = -60;
    this.setMonitoring(this.active, params);

    this.chunks = [];
    this.mediaRecorder = null;
    if (this.recordDest && typeof MediaRecorder !== "undefined") {
      try {
        const mr = new MediaRecorder(this.recordDest.stream);
        mr.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) this.chunks.push(e.data);
        };
        mr.onstop = () => {
          const durationSec = Math.max(0.2, (performance.now() - this.recordStartedMs) / 1000);
          let audioUrl: string | null = null;
          let mimeType: string | null = null;
          if (this.chunks.length > 0) {
            mimeType = mr.mimeType || "audio/webm";
            const blob = new Blob(this.chunks, { type: mimeType });
            audioUrl = URL.createObjectURL(blob);
          }
          this.chunks = [];
          const resolve = this.recordResolve;
          this.recordResolve = null;
          resolve?.({
            durationSec: Number(durationSec.toFixed(1)),
            peakDbfs: Number(this.recordPeakDb.toFixed(1)),
            audioUrl,
            mimeType,
          });
        };
        mr.start(250);
        this.mediaRecorder = mr;
      } catch {
        this.mediaRecorder = null;
      }
    }
    return true;
  }

  stopRecording(params: HydrophoneMonitorParams): Promise<HydrophoneRecordingResult> {
    if (!this.recording) {
      return Promise.resolve({ durationSec: 0, peakDbfs: -60, audioUrl: null, mimeType: null });
    }
    this.recording = false;
    const durationSec = Math.max(0.2, (performance.now() - this.recordStartedMs) / 1000);
    const peakDbfs = Number(this.recordPeakDb.toFixed(1));
    const mr = this.mediaRecorder;
    this.mediaRecorder = null;
    this.setMonitoring(this.active, params);

    if (mr && mr.state !== "inactive") {
      return new Promise<HydrophoneRecordingResult>((resolve) => {
        this.recordResolve = resolve;
        try {
          mr.stop();
        } catch {
          this.recordResolve = null;
          resolve({ durationSec: Number(durationSec.toFixed(1)), peakDbfs, audioUrl: null, mimeType: null });
        }
      });
    }
    return Promise.resolve({
      durationSec: Number(durationSec.toFixed(1)),
      peakDbfs,
      audioUrl: null,
      mimeType: null,
    });
  }

  dispose(): void {
    this.active = false;
    this.recording = false;
    this.stopAllAuthored();
    if (this.mediaRecorder && this.mediaRecorder.state !== "inactive") {
      try {
        this.mediaRecorder.stop();
      } catch {}
    }
    this.mediaRecorder = null;
    if (this.noiseSource) {
      try {
        this.noiseSource.stop();
        this.noiseSource.disconnect();
      } catch {}
      this.noiseSource = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.dryFilter = null;
    this.hpf = null;
    this.preGain = null;
    this.monitorGain = null;
    this.analyser = null;
    this.recordDest = null;
  }
}

export const hydrophoneAudio = new HydrophoneAudioEngine();
