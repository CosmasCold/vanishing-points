import { test } from 'node:test';
import assert from 'node:assert/strict';
import { patchFiberLoop } from '../performance/patch-fiber-loop.mjs';
import { patchHtml } from '../maintenance/patch-drei-html.mjs';

test('dependency patches reject incompatible and incomplete targets', () => {
  assert.throws(() => patchFiberLoop('incompatible upstream source'), /no longer matches/);
  assert.throws(() => patchFiberLoop('// VP: frame temporaries belong to the invocation, not the module.'), /Incomplete/);
  assert.throws(() => patchHtml('incompatible upstream source', 'esm'), /Unsupported/);
  assert.throws(() => patchHtml('vpHtmlLifetime', 'cjs'), /Incomplete/);
});

test('installed patches remain idempotent', async () => {
  const { readFile, readdir } = await import('node:fs/promises');
  const directory = new URL('../../node_modules/@react-three/fiber/dist/', import.meta.url);
  for (const name of (await readdir(directory)).filter(name => /^events-.*\.js$/.test(name))) {
    const source = (await readFile(new URL(name, directory), 'utf8')).replace(/\r\n/g, '\n');
    assert.equal(patchFiberLoop(patchFiberLoop(source)), patchFiberLoop(source));
  }
  for (const [name, format] of [['Html.js', 'esm'], ['Html.cjs.js', 'cjs']]) {
    const source = await readFile(new URL(`../../node_modules/@react-three/drei/web/${name}`, import.meta.url), 'utf8');
    assert.equal(patchHtml(patchHtml(source, format), format), patchHtml(source, format));
  }
});
