import * as THREE from "three";
import { auditVoronSceneAssets, SceneAssetAuditSummary } from "./voronAssetRegistry";

export interface VoronProfilerSnapshot {
  enabled: boolean;
  /** FPS over the same recent-frame window as frameMs and percentiles. */
  fps: number;
  /** Rolling average frame time (ms) */
  frameMs: number;
  /** Statistics over the latest 120 frame intervals. */
  avgFps: number;
  avgFrameMs: number;
  medianMs: number;
  p95Ms: number;
  p99Ms: number;
  worstStallMs: number;
  maxSpikeMs: number;
  slowFramesCount: number;
  sampleCount: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  programs: number;
  baselinePrograms: number;
  programGrowth: number;
  estimatedGpuMB: number | null;
  heap: string;
  zone: string;
  phaseState: string;
  sceneLoadMs: number | null;
  initCosts: Record<string, number>;
  flashlightOn: boolean | null;
  flashlightCompare: {
    on: { samples: number; avgMs: number } | null;
    off: { samples: number; avgMs: number } | null;
  };
}

export function isVoronPerfEnabled(): boolean {
  if (typeof window === "undefined") return false;
  if (process.env.NODE_ENV === "development") return true;
  const w = window as unknown as Record<string, unknown>;
  if (w.__VORON_PERF_ENABLED) return true;
  return new URLSearchParams(window.location.search).get("voronPerf") === "1";
}

function percentile(sorted: number[], p: number): number {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * p)));
  return +sorted[idx].toFixed(2);
}

class VoronProfiler {
  private frameDts: number[] = [];
  private frameCalls: number[] = [];
  private frameTriangles: number[] = [];
  private flashlightOnDts: number[] = [];
  private flashlightOffDts: number[] = [];
  private initCosts: Record<string, number> = {};
  private mountTimestamp: number | null = null;
  private firstFrameTimestamp: number | null = null;
  private baselinePrograms: number | null = null;
  private cachedAudit: SceneAssetAuditSummary | null = null;

  markMountStart() {
    if (!isVoronPerfEnabled()) return;
    this.mountTimestamp = performance.now();
    this.firstFrameTimestamp = null;
    this.frameDts = [];
    this.frameCalls = [];
    this.frameTriangles = [];
    this.flashlightOnDts = [];
    this.flashlightOffDts = [];
    this.baselinePrograms = null;
    this.cachedAudit = null;
  }

  markFirstFrame() {
    if (!isVoronPerfEnabled() || this.firstFrameTimestamp !== null) return;
    this.firstFrameTimestamp = performance.now();
  }

  recordInitCost(label: string, ms: number) {
    if (!isVoronPerfEnabled()) return;
    this.initCosts[label] = +ms.toFixed(2);
  }

  recordFrame(dtMs: number, programs: number, flashlightOn: boolean | null,
    calls: number, triangles: number) {
    if (!isVoronPerfEnabled()) return;
    if (dtMs > 0 && dtMs < 5000) {
      this.frameDts.push(dtMs);
      this.frameCalls.push(calls);
      this.frameTriangles.push(triangles);
      if (this.frameDts.length > 120) {
        this.frameDts.shift();
        this.frameCalls.shift();
        this.frameTriangles.shift();
      }
      if (flashlightOn === true) {
        this.flashlightOnDts.push(dtMs);
        if (this.flashlightOnDts.length > 240) this.flashlightOnDts.shift();
      } else if (flashlightOn === false) {
        this.flashlightOffDts.push(dtMs);
        if (this.flashlightOffDts.length > 240) this.flashlightOffDts.shift();
      }
    }
    if (this.baselinePrograms === null && programs > 0 && this.frameDts.length >= 10) {
      this.baselinePrograms = programs;
    }
  }

  runAudit(scene: THREE.Scene, gl: THREE.WebGLRenderer): SceneAssetAuditSummary | null {
    if (!isVoronPerfEnabled()) return null;
    this.cachedAudit = auditVoronSceneAssets(scene, gl);
    return this.cachedAudit;
  }

  getCachedAudit(): SceneAssetAuditSummary | null {
    return this.cachedAudit;
  }

  resetStats() {
    this.frameDts = [];
    this.frameCalls = [];
    this.frameTriangles = [];
    this.flashlightOnDts = [];
    this.flashlightOffDts = [];
  }

  computePercentiles(programs: number) {
    const sorted = [...this.frameDts].sort((a, b) => a - b);
    const sum = sorted.reduce((acc, v) => acc + v, 0);
    const avgMs = sorted.length ? +(sum / sorted.length).toFixed(2) : 0;
    const avgFps = avgMs > 0 ? +(1000 / avgMs).toFixed(1) : 0;
    const avg = (arr: number[]) =>
      arr.length ? { samples: arr.length, avgMs: +(arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2) } : null;

    return {
      avgFps,
      avgFrameMs: avgMs,
      medianMs: percentile(sorted, 0.5),
      p95Ms: percentile(sorted, 0.95),
      p99Ms: percentile(sorted, 0.99),
      worstStallMs: sorted.length ? +sorted[sorted.length - 1].toFixed(2) : 0,
      slowFramesCount: sorted.filter(dt => dt > 25).length,
      drawCalls: this.frameCalls.length
        ? Math.round(this.frameCalls.reduce((a, b) => a + b, 0) / this.frameCalls.length) : 0,
      triangles: this.frameTriangles.length
        ? Math.round(this.frameTriangles.reduce((a, b) => a + b, 0) / this.frameTriangles.length) : 0,
      sampleCount: sorted.length,
      sceneLoadMs:
        this.mountTimestamp !== null && this.firstFrameTimestamp !== null
          ? +(this.firstFrameTimestamp - this.mountTimestamp).toFixed(1)
          : null,
      initCosts: { ...this.initCosts },
      baselinePrograms: this.baselinePrograms ?? programs,
      programGrowth: this.baselinePrograms !== null ? Math.max(0, programs - this.baselinePrograms) : 0,
      estimatedGpuMB: this.cachedAudit?.estimatedTotalGpuMB ?? null,
      flashlightCompare: {
        on: avg(this.flashlightOnDts),
        off: avg(this.flashlightOffDts),
      },
    };
  }
}

export const voronProfiler = new VoronProfiler();
