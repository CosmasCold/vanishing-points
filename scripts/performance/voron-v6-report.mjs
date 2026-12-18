import fs from 'node:fs/promises';
const paired=JSON.parse(await fs.readFile('docs/environments/case14/v6/paired/metrics.json','utf8'));
const verification=JSON.parse(await fs.readFile('docs/environments/case14/v6/verification.json','utf8'));
const adjacent=JSON.parse(await fs.readFile('docs/environments/case14/v6/adjacent-gpu-verification.json','utf8'));
const historical=JSON.parse(await fs.readFile('docs/environments/case14/v2/baseline/metrics.json','utf8'));
const num=x=>x==null?'n/a':Number(x).toFixed(2);
const quantile=(values,p)=>{const a=values.toSorted((a,b)=>a-b);return a[Math.min(a.length-1,Math.floor(a.length*p))];};
const summary=(row,indexed)=>{
  const runs=row.runs.filter(r=>r.indexed===indexed),samples=runs.flatMap(r=>r.samples);
  return {fps:1000/(samples.reduce((s,n)=>s+n,0)/samples.length),medianMs:quantile(samples,.5),p95Ms:quantile(samples,.95),p99Ms:quantile(samples,.99),drawCalls:quantile(runs.map(r=>r.drawCalls),.5),triangles:quantile(runs.map(r=>r.triangles),.5),programs:quantile(runs.map(r=>r.programs),.5),runs:runs.map(r=>({medianMs:r.medianMs,p95Ms:r.p95Ms,fps:r.fps})),buckets:runs[0].buckets};
};
const comparisons=paired.scenarios.map((row,i)=>({name:row.name,pose:row.pose,historical:historical.scenarios[i].perf,before:summary(row,false),after:summary(row,true),gpu:verification.gpu[i],adjacentSceneGpu:adjacent.gpu[i].adjacent}));
const lines=[
  '# Voron-2 V6: full-resolution outdoor recovery',
  '',
  'Production mode; NVIDIA RTX 4050 Laptop GPU; 1920×1080 viewport and drawing buffer; DPR 1; flashlight enabled. No render-scale reduction, LOD substitution, density reduction, material simplification, shadow-resolution reduction, or post-processing removal.',
  '',
  '## Method',
  '',
  'The historical November 26 baseline is preserved. Fresh before/after trials use one production build with the same instance data and shaders. The control expands the indexed prototypes back to the previous triangle-corner streams; the optimized mode restores exact indices. Three alternating repeats per reachable pose, 90 warmup frames and 90 measured frames each. The table pools the 270 measured frames per mode; FPS is their actual mean throughput, not 1000/median. Tail stalls are retained. Hardware timing is measured separately from those wall-frame trials.',
  '',
  'Old requests at (0,320) and (-330,270) were gameplay-clamped to (0,258) and (-215,258). These views now have explicit reachable-coordinate labels; scripts assert actual X/Z and yaw/pitch before sampling. Eye height is controller-derived and recorded separately. They are not claimed to be new dense-forest viewpoints outside the playable boundary.',
  '',
  '## Repeated wall-frame measurements',
  '',
  '| View | Historical FPS | Paired FPS before → after | Median ms before → after | P95 ms before → after | P99 ms before → after | Draw calls before → after | Triangles before → after | Programs before → after |',
  '|---|---:|---:|---:|---:|---:|---:|---:|---:|',
  ...comparisons.map(c=>`| ${c.name} | ${num(c.historical.avgFps)} | ${num(c.before.fps)} → ${num(c.after.fps)} | ${num(c.before.medianMs)} → ${num(c.after.medianMs)} | ${num(c.before.p95Ms)} → ${num(c.after.p95Ms)} | ${num(c.before.p99Ms)} → ${num(c.after.p99Ms)} | ${c.before.drawCalls} → ${c.after.drawCalls} | ${c.before.triangles.toLocaleString('en-US')} → ${c.after.triangles.toLocaleString('en-US')} | ${c.before.programs} → ${c.after.programs} |`),
  '',
  '## GPU pass timings and memory estimates',
  '',
  'EXT_disjoint_timer_query_webgl2 queries are accepted only when available and non-disjoint. RenderPass includes color rendering plus its shadow update; shadow-map GPU time is measured in a separate frame series to avoid illegal nested timer queries. Other pass timings, including N8AO depth work, are retained in verification.json. GPU memory is scene-buffer/texture accounting, not driver-reported VRAM.',
  '',
  '| View | RenderPass ms before → after | Shadow-map ms before → after | Estimated GPU assets MB before → after |',
  '|---|---:|---:|---:|',
  ...comparisons.map(c=>{const find=(mode,key)=>mode.passes?.find(p=>p.name===key)?.gpuMs;return `| ${c.name} | ${num(find(c.gpu.before,'RenderPass'))} → ${num(find(c.gpu.after,'RenderPass'))} | ${num(c.gpu.before.shadows?.[0]?.gpuMs)} → ${num(c.gpu.after.shadows?.[0]?.gpuMs)} | ${num(c.gpu.before.estimatedGpuMB)} → ${num(c.gpu.after.estimatedGpuMB)} |`;}),
  '',
  'These pass estimates are medians of three alternating trial means. They remain mixed in several views; no universal GPU-pass win is inferred from them. To reduce time-dependent measurement interference, an additional scene-component experiment renders both representations back-to-back at identical camera/wind time into a clone of the production composer target (same format, native dimensions and MSAA). It alternates order, discards two warmup pairs and records twelve paired GPU samples per view. This is a scene-component timing, not a replacement for full-game FPS or total post-processing time.',
  '',
  '| View | Adjacent scene GPU median ms before → after |',
  '|---|---:|',
  ...comparisons.map(c=>`| ${c.name} | ${num(c.adjacentSceneGpu.beforeMedianMs)} → ${num(c.adjacentSceneGpu.afterMedianMs)} |`),
  '',
  '## Source changes',
  '',
  '- [voronExactIndex.ts](../../../components/case14/voronExactIndex.ts): byte-exact static vertex deduplication, preserving signed zero, hard normals, UV seams, all attribute bytes, triangle order and geometry groups. No triangle reduction.',
  '- [VoronForest.tsx](../../../components/case14/VoronForest.tsx): index merged bark/foliage prototypes before the existing recentering path; correct triangle accounting to use index count. No placement, material, wind, shadow or culling changes.',
  '- [VoronDryGrass.tsx](../../../components/case14/VoronDryGrass.tsx): check completed patches for exact reuse after existing normal reconstruction; these grass corners are all unique, so retain their original non-indexed buffers. Correct accounting supports either representation. Grass shading remains unchanged by this pass.',
  '- [VoronShell.tsx](../../../components/case14/VoronShell.tsx) and [SharedPostProcessing.tsx](../../../components/shared/SharedPostProcessing.tsx): remove the prior 0.8 render-scale experiment; restore full native drawing resolution.',
  '- [voron-v2-benchmark.mjs](../../../scripts/performance/voron-v2-benchmark.mjs): reachable camera targets, pose validation and actual orientation/eye-position recording.',
  '- [next.config.ts](../../../next.config.ts): opt-in VORON_PERF_BUILD=1 uses .next-voron-perf, independent of the live dev/build output. The directory is ignored; Next generated its type includes automatically.',
  '',
  '## Fidelity and runtime verification',
  '',
  `- Trees: ${verification.population.trees}; dry-grass tufts: ${verification.population.grass}.`,
  `- Vegetation instance/tint/phase fingerprints: ${verification.initialFingerprint} → ${verification.finalFingerprint}. Animated breath is intentionally excluded from this static-data invariant.`,
  `- Synchronous same-camera, same-wind-time raw scene comparisons: ${verification.images.map(x=>x.changedChannels).join(', ')} changed color channels across eight views. These compare scene geometry/materials/shadows before temporal film-grain output. Post-processing settings are unchanged.`,
  `- Flashlight toggles off/restores: ${verification.flashlight.off}/${verification.flashlight.restored}; survey opens: ${verification.survey}; WASD movement: ${verification.movement.moved}; archive return/reentry: ${verification.archive.returned}/${verification.archive.reentered}.`,
  '- Tree placement audit: zero road intrusions or building-canopy overlaps; minimum road clearance 2.64 m, minimum building clearance 3.85 m. Dry-grass placement audit passed: zero tufts on asphalt, inside buildings or floating; 163,548 interior and 33,929 exterior tufts.',
  '- Rotation observations and full per-pass GPU timings are in [verification.json](verification.json).',
  '- Production compilation and TypeScript passed. The existing Next.js 16.4.2 security advisory remains; upgrading dependencies is outside this renderer pass.',
  '- Regression tests: 30/31 passed. The unchanged layout test fails because substation-front overlaps substation-p1; no road or building layout was changed for this task.',
  '',
  '## Interpretation and limitations',
  '',
  'Indexed vertex reuse reduces redundant vertex shader execution; unchanged draw/triangle counts are expected. Repeated timing runs include substantial variable stalls, so median, P95/P99 and mean FPS must be read together. A lower median alone does not prove a tail-latency win. Radar tails and underground mean FPS/P95 did not improve consistently. The scene is not certified at 60 FPS across outdoor views, and this is not a claim that the full recovery objective is finished. The main scene remains the limiting workload; separating forest wind arithmetic from alpha overdraw, and isolating the intermittent stalls, needs further work without reducing resolution or visual coverage.',
  '',
  'Tree batching trials at 120 m, 96 m and 64 m retained all 15,540 bark/foliage instances. Smaller cells saved about 1 ms in some views but increased draw overhead and produced inconsistent stalls. No regrouping was retained. Those exploratory draw/triangle counters used a rolling profiler window and can lag mode switches; the final paired counters settle the full window and are authoritative.',
  '',
  'The final paired run uses a dedicated production build directory to avoid live development/build output changes. Static vegetation fingerprints exclude animated cold-breath particles and are independently checked by the image/runtime verifier.',
  '',
  'Raw data: [historical baseline](../v2/baseline/metrics.json), [paired timings](paired/metrics.json), [verification](verification.json), [batching trials](batching.json), [indexed isolation](isolation.json).',
];
await fs.writeFile('docs/environments/case14/v6/summary.json',JSON.stringify(comparisons,null,2));
await fs.writeFile('docs/environments/case14/v6/REPORT.md',lines.join('\n')+'\n');
console.log(comparisons.map(c=>`${c.name}: median ${num(c.before.medianMs)} -> ${num(c.after.medianMs)}ms; FPS ${num(c.before.fps)} -> ${num(c.after.fps)}`).join('\n'));
