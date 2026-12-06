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

// ShaderMaterial keys contain native shader-stage ids. Keeping a linked program
// alone is insufficient: disposal of the last material otherwise discards those
// ids, so identical source on return cannot find the retained program.
export function patchShaderStageLeases(source) {
  const marker = 'vp.nativeShaderStageLeases';
  if (source.includes(marker)) return source;
  const anchor = '\t\treleaseShaderCache: releaseShaderCache,';
  if (source.split(anchor).length !== 2) throw new Error('Unsupported Three shader cache lease location');
  return source.replace(anchor, anchor + `
        // ${marker}
        captureShaderStages( owner ) {
            let stages = shaderStageLeases.get( owner );
            if ( stages === undefined ) { stages = new Set(); shaderStageLeases.set( owner, stages ); }
            for ( const stage of _customShaders.shaderCache.values() ) {
                if ( ! stages.has( stage ) ) { stages.add( stage ); ++ stage.usedTimes; }
            }
        },
        releaseShaderStages( owner ) {
            const stages = shaderStageLeases.get( owner );
            if ( stages === undefined ) return;
            shaderStageLeases.delete( owner );
            for ( const stage of stages ) {
                if ( -- stage.usedTimes === 0 ) _customShaders.shaderCache.delete( stage.code );
            }
        },`)
    .replace('\tconst _customShaders = new WebGLShaderCache();', '\tconst _customShaders = new WebGLShaderCache();\n\tconst shaderStageLeases = new Map();');
}

// Explicit leases use Three's own releaseProgram, including its private map.
// Keeping a Material alive would also keep its maps and uniforms alive.
export function patchProgramLeases(source) {
  const marker = 'vp.nativeProgramLeases';
  const anchor = '\t\t\tprogramCache = new WebGLPrograms( _this, environments, extensions, capabilities, bindingStates, clipping );';
  if (source.split(anchor).length !== 2) throw new Error('Unsupported Three program lease location');
  if (source.includes(marker)) {
    const ownedBlock = /\n            const (?:leaseCache|programLeases) =[\s\S]*?\n            };\n/;
    if (!ownedBlock.test(source)) throw new Error('Unsupported native preparation patch');
    source = source.replace(ownedBlock, '');
  }
  return source.replace(anchor, anchor + `
            const leaseCache = programCache, geometryObjects = objects, geometryBindings = bindingStates, geometryAttributes = attributes;
            const programLeases = new Map();
            _this[ Symbol.for( '${marker}' ) ] = {
                activeOwners() { return programLeases.size; },
                uploadGeometry( object ) {
                    const geometry = geometryObjects.update( object );
                    if ( geometry.index ) {
                        geometryBindings.reset();
                        geometryAttributes.update( geometry.index, _gl.ELEMENT_ARRAY_BUFFER );
                    }
                    return geometry;
                },
                capture( owner ) {
                    leaseCache.captureShaderStages( owner );
                    let held = programLeases.get( owner );
                    if ( held === undefined ) { held = new Set(); programLeases.set( owner, held ); }
                    for ( const program of leaseCache.programs ) {
                        if ( ! held.has( program ) ) { held.add( program ); ++ program.usedTimes; }
                    }
                    return held.size;
                },
                release( owner ) {
                    const held = programLeases.get( owner );
                    if ( held === undefined ) return;
                    programLeases.delete( owner );
                    for ( const program of held ) leaseCache.releaseProgram( program );
                    leaseCache.releaseShaderStages( owner );
                }
            };
`);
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
    const programs = patchShaderStageLeases(patchArchivePrograms(source));
    const patched = name === 'build/three.module.js' ? patchProgramLeases(programs) : programs;
    if (source !== patched) writeFileSync(path, patched);
  }
  const rendererPath = new URL('src/renderers/WebGLRenderer.js', root);
  const rendererSource = readFileSync(rendererPath, 'utf8');
  const patchedRenderer = patchProgramLeases(rendererSource);
  if (rendererSource !== patchedRenderer) writeFileSync(rendererPath, patchedRenderer);
  console.log('Three Archive local program parameters verified');
}
