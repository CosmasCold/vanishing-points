import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// r186 computes the native cache key before onBeforeCompile. Only receivers
// whose shader replaces native point/spot bindings may supply local counts.
const marker = 'vp.archive.localLightLayout';
const anchor = '\t\t_activeChannels.clear();\n\n\t\treturn parameters;';
const insertion = `\t\tconst archiveLayout = material[ Symbol.for( '${marker}' ) ];
\t\tif ( archiveLayout !== undefined ) {
\t\t\tparameters.numPointLights = archiveLayout.numPointLights;
\t\t\tparameters.numSpotLights = archiveLayout.numSpotLights;
\t\t\tparameters.numPointLightShadows = archiveLayout.numPointLightShadows;
\t\t\tparameters.numSpotLightShadows = archiveLayout.numSpotLightShadows;
\t\t\tparameters.numSpotLightMaps = archiveLayout.numSpotLightMaps;
\t\t\tparameters.numSpotLightShadowsWithMaps = archiveLayout.numSpotLightShadowsWithMaps;
\t\t}

`;

export function patchArchivePrograms(source) {
  if (source.includes(marker)) {
    if (!source.includes(insertion)) throw new Error('Incomplete Archive program parameter patch');
    return source;
  }
  if (source.split(anchor).length !== 2) throw new Error('Unsupported Three WebGLPrograms layout');
  return source.replace(anchor, insertion + anchor);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = new URL('../../node_modules/three/', import.meta.url);
  const manifest = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));
  if (manifest.version !== '0.186.1') throw new Error(`Review Archive program patch for Three ${manifest.version}`);
  // The r186 CJS entry delegates to three.module.js; it contains no renderer.
  const cjs = readFileSync(new URL('build/three.cjs', root), 'utf8');
  if (!cjs.includes("require( './three.module.js' )")) throw new Error('Review Three CJS renderer entry');
  for (const name of ['src/renderers/webgl/WebGLPrograms.js', 'build/three.module.js']) {
    const path = new URL(name, root);
    const source = readFileSync(path, 'utf8');
    const patched = patchArchivePrograms(source);
    if (source !== patched) writeFileSync(path, patched);
  }
  console.log('Three Archive local program parameters verified');
}
