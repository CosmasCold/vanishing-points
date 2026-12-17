/**
 * Authorable underwater acoustic signal registry.
 *
 * Provides clean hooks for case modules to register authored underwater audio
 * sources (positional or ambient) without inventing speculative anomalies inside
 * the shared equipment system.
 */

export interface HydrophoneSignalSource {
  id: string;
  worldId: string;
  /** Optional label surfaced in technical telemetry only if authored. */
  label?: string;
  position: [number, number, number];
  /** Maximum audible range in meters. */
  radiusM: number;
  /** Optional runtime audio asset URL (.wav / .mp3 / .ogg) under public/. */
  audioUrl?: string;
  /** Optional loop flag for continuous authored sources. */
  loop?: boolean;
  /** Base linear gain (0..1). */
  gain?: number;
  /** Optional evidence ID to observe upon completed recording when present in store. */
  evidenceId?: string;
}

const sources = new Map<string, HydrophoneSignalSource>();

export function registerHydrophoneSource(source: HydrophoneSignalSource): () => void {
  sources.set(source.id, source);
  return () => {
    if (sources.get(source.id)?.id === source.id) {
      sources.delete(source.id);
    }
  };
}

export function getHydrophoneSourcesForWorld(worldId: string | null): HydrophoneSignalSource[] {
  if (!worldId) return [];
  const out: HydrophoneSignalSource[] = [];
  for (const s of sources.values()) {
    if (s.worldId === worldId) out.push(s);
  }
  return out;
}

export interface SampledHydrophoneSignal {
  source: HydrophoneSignalSource;
  distanceM: number;
  attenuation: number;
}

export function sampleHydrophoneSignals(
  worldId: string | null,
  sensorX: number,
  sensorY: number,
  sensorZ: number,
): SampledHydrophoneSignal[] {
  const list = getHydrophoneSourcesForWorld(worldId);
  const hits: SampledHydrophoneSignal[] = [];
  for (const source of list) {
    const dx = sensorX - source.position[0];
    const dy = sensorY - source.position[1];
    const dz = sensorZ - source.position[2];
    const distanceM = Math.hypot(dx, dy, dz);
    if (distanceM > source.radiusM) continue;
    const t = 1 - distanceM / Math.max(0.01, source.radiusM);
    const attenuation = t * t * (source.gain ?? 0.85);
    hits.push({ source, distanceM, attenuation });
  }
  return hits;
}
