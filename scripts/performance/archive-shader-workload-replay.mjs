import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { ChromeMcpClient } from './chrome-mcp.mjs';
import { transformWorkload } from './archive-shader-workload-transforms.mjs';
import { replayWorkload } from './archive-shader-workload-browser.mjs';

// Isolated, offline workload experiment. Never imported by gameplay, build or
// package lifecycle steps. Each replay compiles one captured production
// fragment source in a fresh isolated browser; only the shader text differs.
export async function runWorkload() {
  const option = (name, fallback) => process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : fallback;
  const trials = +option('--trials', '3'), gpuSamples = +option('--gpu-samples', '30');
  const out = option('--out', 'artifacts/captures/archive-shader-workload-validation/isolated');
  const modes = option('--variants', 'control,comments,shadow-taps,normal-frame,material-global,derivative-reuse').split(',');
  const only = option('--only', '');
  const programs = JSON.parse(readFileSync('artifacts/captures/archive-native-parameter-validation/all-programs.json'));
  const pairs = JSON.parse(readFileSync('artifacts/captures/archive-native-parameter-validation/source-comparison.json'));
  const names = [['floor','archive-repository-floor-aged-v3',':p24:s16:'], ['wainscot','archive-corridor-wainscot-smoked-oak-v6',':p32:s12:'], ['radiator','archive-radiator-aged-bronze-cast-iron-v1',':p24:s16:']]
    .filter(([name]) => !only || only.split(',').includes(name));
  const hash = text => createHash('sha256').update(text).digest('hex');
  const percentile = (values, q) => [...values].sort((a,b) => a-b)[Math.min(values.length - 1, Math.floor(values.length * q))];
  const median = values => percentile(values, 0.5);
  const parse = result => {
    const text = result.content?.filter(c => c.type === 'text').map(c => c.text).join('\n');
    if (result.isError) throw new Error(text);
    const match = text.match(/```json\s*([\s\S]*?)\s*```/); return match ? JSON.parse(match[1]) : text;
  };
  const hlslStats = text => ({
    bytes: text.length,
    cos: (text.match(/\bcos\(/g) ?? []).length,
    sin: (text.match(/\bsin\(/g) ?? []).length,
    sqrt: (text.match(/\bsqrt\(/g) ?? []).length,
    ddx: (text.match(/\bddx\b/g) ?? []).length,
    ddy: (text.match(/\bddy\b/g) ?? []).length,
  });
  mkdirSync(out, { recursive: true });
  const rows = [];
  for (let trial = 0; trial < trials; trial++) for (const [name, key, layout] of names) {
    const pair = pairs.find(p => p.key.includes(key) && p.key.includes(layout));
    const source = programs.find(p => p.id === pair.currentId);
    writeFileSync(`${out}/${name}-reference.vert`, source.vertex);
    writeFileSync(`${out}/${name}-reference.frag`, source.fragment);
    // Alternate order per trial so a slow first compilation (driver warm-up,
    // GPU clock ramp) cannot systematically favour one variant.
    const order = trial % 2 ? [...modes].reverse() : modes;
    for (const mode of order) {
      const fragment = transformWorkload(source.fragment, mode);
      writeFileSync(`${out}/${name}-${mode}.frag`, fragment);
      const client = new ChromeMcpClient(['--isolated','--headless','--no-usage-statistics','--no-performance-crux',
        '--chromeArg=--disable-gpu-shader-disk-cache','--chromeArg=--disable-gpu-program-cache']);
      try {
        await client.init(); parse(await client.newPage('about:blank'));
        const result = parse(await client.evaluateScript(`() => (${replayWorkload.toString()})(${JSON.stringify({ vertex: source.vertex, fragment, gpuSamples })})`, 2));
        const { images, translatedFragment, ...timing } = result;
        const imageFiles = images.map((image, i) => {
          const file = `${name}-${mode}-${trial}-${i}.rgba`, bytes = Buffer.from(image.rgba, 'base64');
          writeFileSync(`${out}/${file}`, bytes);
          return { file, scenario: image.scenario, hash: hash(bytes), min: Math.min(...bytes), max: Math.max(...bytes) };
        });
        writeFileSync(`${out}/${name}-${mode}-${trial}.hlsl`, translatedFragment);
        rows.push({ trial, name, mode, ...timing,
          source: { vertexBytes: source.vertex.length, fragmentBytes: fragment.length,
            referenceHash: hash(source.fragment), fragmentHash: hash(fragment) },
          interfaceHash: hash(JSON.stringify({ uniforms: timing.uniforms, attributes: timing.attributes })),
          translatedHash: hash(translatedFragment), translatedBytes: translatedFragment.length,
          hlsl: hlslStats(translatedFragment),
          gpuMedianMs: percentile(timing.gpuMs, 0.5), gpuP95Ms: percentile(timing.gpuMs, 0.95), images: imageFiles });
        console.log(JSON.stringify({ trial, name, mode, completionMs: +timing.completionMs.toFixed(0), reflectionMs: +timing.reflectionMs.toFixed(1),
          gpuMedianMs: rows.at(-1).gpuMedianMs, hlslBytes: translatedFragment.length, error: timing.error }));
      } catch (error) {
        rows.push({ trial, name, mode, failure: String(error && error.message || error).slice(0, 400) });
        console.log(JSON.stringify({ trial, name, mode, failure: String(error && error.message || error).slice(0, 200) }));
      } finally {
        client.close();
      }
      writeFileSync(`${out}/results.json`, JSON.stringify(rows, null, 2));
    }
  }
  const comparisons = [];
  for (const row of rows.filter(r => !r.failure)) {
    const control = rows.find(r => r.name === row.name && r.trial === row.trial && r.mode === 'control');
    if (!control || control.failure) continue;
    const differences = row.images.map((image, i) => {
      const a = readFileSync(`${out}/${control.images[i].file}`), b = readFileSync(`${out}/${image.file}`);
      let max = 0, sum = 0, changed = 0;
      for (let j = 0; j < a.length; j++) { const d = Math.abs(a[j] - b[j]); max = Math.max(max, d); sum += d; if (d) changed++; }
      return { scenario: image.scenario, channels: a.length, changed, max, mean: sum / a.length };
    });
    comparisons.push({ name: row.name, mode: row.mode, trial: row.trial,
      interfaceEqual: row.interfaceHash === control.interfaceHash,
      hlslEqual: row.translatedHash === control.translatedHash,
      pixelIdentical: differences.every(d => d.changed === 0), differences });
  }
  const aggregates = [];
  for (const [name] of names) for (const mode of modes) {
    const set = rows.filter(r => r.name === name && r.mode === mode && !r.failure);
    if (!set.length) continue;
    const compiler = set.map(r => r.completionMs), gpu = set.flatMap(r => r.gpuMs ?? []);
    const control = rows.filter(r => r.name === name && r.mode === 'control' && !r.failure);
    aggregates.push({ name, mode, trials: set.length,
      completionMs: { median: +median(compiler).toFixed(1), min: +Math.min(...compiler).toFixed(1), max: +Math.max(...compiler).toFixed(1),
        values: compiler.map(v => +v.toFixed(1)), vsControl: control.length && mode !== 'control'
          ? +((median(compiler) / median(control.map(r => r.completionMs)) - 1) * 100).toFixed(1) : null },
      gpuMedianMs: gpu.length ? +median(gpu).toFixed(4) : null,
      gpuP95Ms: gpu.length ? +percentile(gpu, 0.95).toFixed(4) : null,
      hlsl: set[0].hlsl, hlslEqualControl: set[0].translatedHash === control[0]?.translatedHash,
      pixelIdentical: comparisons.filter(c => c.name === name && c.mode === mode).every(c => c.pixelIdentical) });
  }
  writeFileSync(`${out}/comparisons.json`, JSON.stringify(comparisons, null, 2));
  writeFileSync(`${out}/summary.json`, JSON.stringify({ trials, gpuSamples, modes, aggregates, failures: rows.filter(r => r.failure) }, null, 2));
  console.log(JSON.stringify(aggregates, null, 1));
}

if (process.argv[1]?.endsWith('archive-shader-workload-replay.mjs')) await runWorkload();
