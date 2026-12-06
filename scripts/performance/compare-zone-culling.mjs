import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

// Compares two archive-lighting-traversal runs (same legs, same build, same
// machine) and prints the metrics the zone-culling decision depends on.
//   node scripts/performance/compare-zone-culling.mjs <dirA> <dirB>
const [dirA, dirB] = process.argv.slice(2);
if (!dirA || !dirB) {
  console.error('usage: compare-zone-culling.mjs <baselineDir> <candidateDir>');
  process.exit(1);
}

const load = dir => {
  const summaryPath = join(dir, 'traversal-summary.json');
  if (!existsSync(summaryPath)) throw new Error(`Missing ${summaryPath}`);
  const summary = JSON.parse(readFileSync(summaryPath, 'utf8'));
  const recordingPath = join(dir, 'production-recording.json');
  const recording = existsSync(recordingPath) ? JSON.parse(readFileSync(recordingPath, 'utf8')) : null;
  return { summary, recording };
};

const percentile = (values, q) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] : null;
};
const mean = values => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);
const round = (v, d = 1) => (v === null || v === undefined || !Number.isFinite(v) ? null : +v.toFixed(d));

// Frame times come from the harness's own per-frame samples. Long tasks are
// compilation/layout stalls, so they are reported separately from ordinary FPS
// instead of being folded into a mean that a single stall would dominate.
const legStats = leg => {
  const frames = leg.frames ?? [];
  const frameMs = frames.map(f => f.frameMs);
  const ordinary = frameMs.filter(ms => ms <= 250);
  const stalls = frames.filter(f => f.frameMs > 250);
  const programGrowth = frames.filter((f, i) => i > 0 && f.programs !== frames[i - 1].programs);
  return {
    id: leg.id,
    frames: frames.length,
    elapsedMs: round(leg.elapsedMs, 0),
    distance: round(leg.distance, 2),
    movementObserved: leg.movementObserved,
    inputError: leg.inputError ?? null,
    fps: round(leg.fps, 1),
    medianMs: round(percentile(frameMs, 0.5), 1),
    p95Ms: round(percentile(frameMs, 0.95), 1),
    p99Ms: round(percentile(frameMs, 0.99), 1),
    maxMs: round(Math.max(...frameMs), 1),
    ordinaryMedianMs: round(percentile(ordinary, 0.5), 1),
    ordinaryP95Ms: round(percentile(ordinary, 0.95), 1),
    stallCount: stalls.length,
    stallTotalMs: round(stalls.reduce((sum, f) => sum + f.frameMs, 0), 0),
    worstStalls: stalls.sort((a, b) => b.frameMs - a.frameMs).slice(0, 5)
      .map(f => ({ atMs: round(f.t, 0), frameMs: round(f.frameMs, 0), programs: f.programs, x: round(f.x, 2), z: round(f.z, 2) })),
    programGrowthEvents: programGrowth.length,
    programDelta: frames.length ? frames.at(-1).programs - frames[0].programs : 0,
    programsStart: frames.length ? frames[0].programs : null,
    programsEnd: frames.length ? frames.at(-1).programs : null,
    captures: leg.capture ? { width: leg.capture.width, height: leg.capture.height, meanLuma: round(leg.capture.meanLuma, 1), nonUniform: leg.capture.nonUniform } : null,
  };
};

const report = side => {
  const { summary, recording } = load(side);
  const legs = (summary.runs ?? []).map(legStats);
  const allFrames = (summary.runs ?? []).flatMap(run => run.frames ?? []);
  const ordinary = allFrames.map(f => f.frameMs).filter(ms => ms <= 250);
  const stalls = allFrames.filter(f => f.frameMs > 250);
  const recSummary = recording?.summary ?? null;
  return {
    legs,
    overall: {
      frames: allFrames.length,
      ordinaryMedianMs: round(percentile(ordinary, 0.5), 1),
      ordinaryP95Ms: round(percentile(ordinary, 0.95), 1),
      stallCount: stalls.length,
      stallTotalMs: round(stalls.reduce((sum, f) => sum + f.frameMs, 0), 0),
      maxMs: round(Math.max(...allFrames.map(f => f.frameMs)), 1),
    },
    startup: summary.startup ?? null,
    endState: summary.endState ?? null,
    errors: summary.errors ?? [],
    recording: recSummary ? {
      samples: recSummary.samples,
      meanFps: round(recSummary.meanFps, 1),
      p50FrameMs: recSummary.p50FrameMs,
      p95FrameMs: recSummary.p95FrameMs,
      p99FrameMs: recSummary.p99FrameMs,
      maxFrameMs: round(recSummary.maxFrameMs, 0),
      traversalStalls: recSummary.traversalStalls,
      gpuSamples: recSummary.gpuSamples,
    } : null,
    recordingGpu: (() => {
      const values = (recording?.samples ?? []).map(s => s.gpuMs).filter(v => typeof v === 'number' && Number.isFinite(v));
      return values.length ? { median: round(percentile(values, 0.5), 3), p95: round(percentile(values, 0.95), 3), samples: values.length } : null;
    })(),
    runtime: (() => {
      const samples = (recording?.samples ?? []);
      const heap = samples.map(s => s.heapBytes).filter(v => typeof v === 'number' && v > 0);
      const rooms = samples.map(s => s.activeRooms).filter(v => typeof v === 'number');
      const lights = samples.map(s => s.activeLights).filter(v => typeof v === 'number');
      const calls = samples.map(s => s.sceneCalls).filter(v => typeof v === 'number');
      const triangles = samples.map(s => s.sceneTriangles).filter(v => typeof v === 'number');
      const renderedFrames = samples.map(s => s.frameMs).filter(v => typeof v === 'number' && v > 0);
      return {
        transitions: (recording?.transitions ?? []).length,
        visibilityEvents: (summary.endState?.visibilityEvents ?? null),
        resourceEvents: (recording?.resourceEvents ?? []).length,
        programTraceEntries: (recording?.programTrace ?? []).length,
        shaderOperations: (recording?.shaderOperations ?? []).length,
        activeRooms: rooms.length ? { min: Math.min(...rooms), max: Math.max(...rooms), median: round(percentile(rooms, 0.5), 1) } : null,
        activeLights: lights.length ? { min: Math.min(...lights), max: Math.max(...lights), median: round(percentile(lights, 0.5), 1) } : null,
        heapBytes: heap.length ? { start: heap[0], end: heap[heap.length - 1], max: Math.max(...heap), median: Math.round(percentile(heap, 0.5)) } : null,
        sceneCalls: calls.length ? { median: Math.round(percentile(calls, 0.5)), p95: Math.round(percentile(calls, 0.95)), max: Math.max(...calls) } : null,
        sceneTriangles: triangles.length ? { median: Math.round(percentile(triangles, 0.5)), p95: Math.round(percentile(triangles, 0.95)), max: Math.max(...triangles) } : null,
        renderedFrameMs: renderedFrames.length ? { median: round(percentile(renderedFrames, 0.5), 1), p95: round(percentile(renderedFrames, 0.95), 1), p99: round(percentile(renderedFrames, 0.99), 1) } : null,
      };
    })(),
  };
};

const a = report(dirA), b = report(dirB);
const table = (label, key) => {
  const rows = a.legs.map(legA => {
    const legB = b.legs.find(l => l.id === legA.id) ?? {};
    return { leg: legA.id, baseline: legA[key], candidate: legB[key] };
  });
  return { label, rows };
};

const output = {
  baselineDir: dirA,
  candidateDir: dirB,
  baseline: a,
  candidate: b,
  comparison: {
    startup: { baseline: a.startup, candidate: b.startup },
    memory: { baseline: a.endState, candidate: b.endState },
    ordinaryFrameMs: table('ordinary p95 frame time', 'ordinaryP95Ms').rows,
    stalls: table('stall count', 'stallCount').rows,
    programGrowth: table('program growth events', 'programGrowthEvents').rows,
    gpu: { baseline: a.recordingGpu, candidate: b.recordingGpu },
    recording: { baseline: a.recording, candidate: b.recording },
  },
};
writeFileSync(join(dirB, 'zone-culling-comparison.json'), JSON.stringify(output, null, 2));
console.log(JSON.stringify(output.comparison, null, 1));
console.log('\nper-leg detail');
for (const leg of a.legs) {
  const other = b.legs.find(l => l.id === leg.id) ?? {};
  console.log(leg.id.padEnd(26), 'aggr', JSON.stringify({ med: leg.medianMs, p95: leg.ordinaryP95Ms, stalls: leg.stallCount, max: leg.maxMs, progs: `${leg.programsStart}->${leg.programsEnd}` }));
  console.log(''.padEnd(26), 'relax', JSON.stringify({ med: other.medianMs, p95: other.ordinaryP95Ms, stalls: other.stallCount, max: other.maxMs, progs: `${other.programsStart}->${other.programsEnd}` }));
}
