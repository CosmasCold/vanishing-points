import { readFile, writeFile, readdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const root = new URL('../../', import.meta.url);
const directory = new URL('node_modules/@react-three/fiber/dist/', root);
const marker = '// VP: frame temporaries belong to the invocation, not the module.';

/** Source lifetime repair for R3F 9.8.2. No runtime registry/state mutation.
 * Fail on upstream changes so a dependency upgrade requires explicit review. */
export function patchFiberLoop(source) {
  if (source.includes(marker)) {
    for (const fragment of ['  const subscribers = state.internal.subscribers;', '    const subscription = subscribers[i];', '  const frame = requestAnimationFrame(loop);', '  let repeat = 0;', '    const state = root.store.getState();']) {
      if (!source.includes(fragment)) throw new Error(`Incomplete R3F frame patch: ${fragment}`);
    }
    return source;
  }
  const changes = [
    ['let subscribers;\nlet subscription;\nfunction update(timestamp, state, frame) {', `${marker}\nfunction update(timestamp, state, frame) {`],
    ['  subscribers = state.internal.subscribers;', '  const subscribers = state.internal.subscribers;'],
    ['    subscription = subscribers[i];', '    const subscription = subscribers[i];'],
    ['let repeat;\nlet frame;\nlet state;\nfunction loop(timestamp) {\n  frame = requestAnimationFrame(loop);\n  running = true;\n  repeat = 0;',
      'function loop(timestamp) {\n  const frame = requestAnimationFrame(loop);\n  running = true;\n  let repeat = 0;'],
    ['    state = root.store.getState();', '    const state = root.store.getState();'],
  ];
  for (const [before, after] of changes) {
    if (source.split(before).length !== 2) throw new Error(`R3F frame patch no longer matches: ${before}`);
    source = source.replace(before, after);
  }
  return source;
}

export async function applyFiberLoopPatch() {
  const manifest = JSON.parse(await readFile(new URL('../package.json', directory), 'utf8'));
  if (manifest.version !== '9.8.2') throw new Error(`Review frame lifetime patch for R3F ${manifest.version}; expected 9.8.2`);
  const files = (await readdir(directory)).filter(name => /^events-.*\.js$/.test(name));
  if (files.length !== 3) throw new Error('Expected all three R3F ESM/development/production bundles');
  // Validate every bundle before touching any of them.
  const patches = await Promise.all(files.map(async name => {
    const path = new URL(name, directory), before = (await readFile(path, 'utf8')).replace(/\r\n/g, '\n');
    return { path, before, after: patchFiberLoop(before) };
  }));
  for (const patch of patches) if (patch.before !== patch.after) await writeFile(patch.path, patch.after);
  console.log(`R3F 9.8.2 frame-lifetime patch verified in ${files.length} bundles`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await applyFiberLoopPatch();
}
