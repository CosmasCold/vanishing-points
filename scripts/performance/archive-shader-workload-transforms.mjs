// Offline experiments only. Never imported by gameplay or package build steps.
function replaceRequired(source, pattern, replacement) {
  const next = source.replace(pattern, replacement);
  if (next === source) throw new Error(`Captured shader pattern missing: ${pattern}`);
  return next;
}

export function transformWorkload(fragment, name) {
  if (name === 'control') return fragment;
  if (name === 'shadow-taps') {
    // Identical five Vogel samples and IGN rotation, shared by all PCF calls.
    let next = replaceRequired(fragment, /vogelDiskSample\(\s*([0-4]),\s*5,\s*phi\s*\)/g, (_, index) => `archiveSharedTap${index}`);
    const declarations = Array.from({ length: 5 }, (_, i) => `vec2 archiveSharedTap${i};`).join('\n');
    next = replaceRequired(next, 'float interleavedGradientNoise(', `${declarations}\nfloat interleavedGradientNoise(`);
    const setup = `float archiveSharedPhi = interleavedGradientNoise(gl_FragCoord.xy) * PI2;\n` +
      Array.from({ length: 5 }, (_, i) => `archiveSharedTap${i} = vogelDiskSample(${i}, 5, archiveSharedPhi);`).join('\n');
    return replaceRequired(next, 'IncidentLight directLight;', `${setup}\nIncidentLight directLight;`);
  }
  if (name === 'normal-frame') {
    const start = fragment.indexOf('float archiveFootprintAlpha('), end = fragment.indexOf('\n}', start);
    if (start < 0 || end < 0) throw new Error('Projected specular helper missing');
    const helper = `struct ArchiveFootprintFrame { vec3 t; vec3 b; float normalVariance; };
ArchiveFootprintFrame archiveBaseFrame;
ArchiveFootprintFrame archiveClearcoatFrame;
ArchiveFootprintFrame archiveFootprintFrame(vec3 n) {
  float signZ=n.z>=0.0?1.0:-1.0;
  float a=-1.0/(signZ+n.z);
  float b_val=n.x*n.y*a;
  vec3 t=vec3(1.0+signZ*n.x*n.x*a,signZ*b_val,-signZ*n.x);
  vec3 b=vec3(b_val,signZ+n.y*n.y*a,-n.y);
  vec3 dndx=dFdx(n),dndy=dFdy(n);
  return ArchiveFootprintFrame(t,b,dot(dndx,dndx)+dot(dndy,dndy));
}
float archiveFootprintAlpha(ArchiveFootprintFrame frame,vec3 h,float alpha){
  vec2 projected=vec2(dot(h,frame.t),dot(h,frame.b));
  vec2 dx=dFdx(projected),dy=dFdy(projected);
  float halfKernel=0.318309886*(dot(dx,dx)+dot(dy,dy));
  float kernel=min(halfKernel+0.25*frame.normalVariance,0.18);
  return sqrt(min(1.0,alpha*alpha+kernel));
}`;
    let next = fragment.slice(0, start) + helper + fragment.slice(end + '\n}'.length);
    // Clearcoat/base calls retain their own distinct normal frame.
    const clearStart = next.indexOf('vec3 BRDF_GGX_Clearcoat('), baseStart = next.indexOf('vec3 BRDF_GGX(');
    next = next.slice(0, clearStart) + next.slice(clearStart, baseStart).replaceAll('archiveFootprintAlpha(normal,halfDir,alpha)', 'archiveFootprintAlpha(archiveClearcoatFrame,halfDir,alpha)') +
      next.slice(baseStart).replaceAll('archiveFootprintAlpha(normal,halfDir,alpha)', 'archiveFootprintAlpha(archiveBaseFrame,halfDir,alpha)');
    return replaceRequired(next, 'IncidentLight directLight;', `archiveBaseFrame=archiveFootprintFrame(geometryNormal);
#ifdef USE_CLEARCOAT
archiveClearcoatFrame=archiveFootprintFrame(geometryClearcoatNormal);
#endif
IncidentLight directLight;`);
  }
  if (name === 'material-global') {
    // One fragment-private material rather than repeated large struct arguments.
    // No equation, field, uniform or light instruction is removed.
    let next = replaceRequired(fragment, /(struct PhysicalMaterial\s*\{[\s\S]*?\};)/, '$1\nPhysicalMaterial material;');
    next = replaceRequired(next, /,\s*const in PhysicalMaterial material/g, '');
    next = replaceRequired(next, /, material(?=\s*[,\)])/g, '');
    const main = next.indexOf('void main()');
    next = next.slice(0, main) + replaceRequired(next.slice(main), /PhysicalMaterial material;/, '');
    return next;
  }
  if (name === 'comments') return fragment.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '').replace(/\n[ \t]*\n/g, '\n');
  if (name === 'derivative-reuse') {
    // finishDx/finishDy are the exact same dFdx(normal)/dFdy(normal) that the
    // material setup already stored in dNdx/dNdy a few lines above. Reuse them
    // instead of recomputing the same screen-space derivative twice.
    let next = replaceRequired(fragment,
      /\n[ \t]*vec3 finishDx = dFdx\(\s*normal\s*\);\n[ \t]*vec3 finishDy = dFdy\(\s*normal\s*\);\n[ \t]*float finishVariance = 0\.15 \* \(dot\(\s*finishDx\s*,\s*finishDx\s*\) \+ dot\(\s*finishDy\s*,\s*finishDy\s*\)\);/,
      '\n  float finishVariance = 0.15 * (dot(dNdx, dNdx) + dot(dNdy, dNdy));');
    if (/finishDx|finishDy/.test(next)) throw new Error('Derivative reuse left dangling references');
    return next;
  }
  if (name === 'diagnostic-no-shadow') {
    // DIAGNOSTIC BOUND ONLY. Replaces every shadow-sampling call with an
    // unshadowed result to measure how much of the compile cost is the PCF
    // sampling body. This changes rendered output and must never be integrated.
    let count = 0;
    const next = fragment.replace(/get(Point|Spot)?Shadow\(\s*archive[^()]*\)/g, () => { count++; return '( 1.0 )'; });
    if (!count) throw new Error('No shadow sampling calls found for diagnostic');
    return next;
  }
  throw new Error(`Unknown isolated transformation: ${name}`);
}
