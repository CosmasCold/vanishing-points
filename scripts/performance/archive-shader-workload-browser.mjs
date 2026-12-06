// Isolated captured-source replay. No game state or production shader is changed.
export async function replayWorkload(input) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 512;
  const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true });
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const debug = gl.getExtension('WEBGL_debug_renderer_info');
  const translator = gl.getExtension('WEBGL_debug_shaders');
  if (!parallel || !timer) throw new Error('Completion and GPU timer extensions required');
  const renderer = gl.getParameter(debug.UNMASKED_RENDERER_WEBGL);
  const vertex = gl.createShader(gl.VERTEX_SHADER), fragment = gl.createShader(gl.FRAGMENT_SHADER), program = gl.createProgram();
  gl.shaderSource(vertex, input.vertex); gl.shaderSource(fragment, input.fragment);
  const started = performance.now();
  gl.compileShader(vertex); gl.compileShader(fragment);
  gl.attachShader(program, vertex); gl.attachShader(program, fragment);
  gl.bindAttribLocation(program, 0, 'position'); gl.linkProgram(program);
  const submissionMs = performance.now() - started;
  while (!gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
    if (performance.now() - started > 120000) throw new Error('Completion timeout');
    await new Promise(resolve => requestAnimationFrame(resolve));
  }
  const completionMs = performance.now() - started, reflect = performance.now();
  const logs = [gl.getProgramInfoLog(program), gl.getShaderInfoLog(vertex), gl.getShaderInfoLog(fragment)];
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(logs.join('\n'));
  const uniforms = Array.from({ length: gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) }, (_, i) => {
    const u = gl.getActiveUniform(program, i); return { name: u.name, type: u.type, size: u.size };
  });
  const attributes = Array.from({ length: gl.getProgramParameter(program, gl.ACTIVE_ATTRIBUTES) }, (_, i) => {
    const a = gl.getActiveAttrib(program, i); return { name: a.name, type: a.type, size: a.size };
  });
  const reflectionMs = performance.now() - reflect;
  const translated = translator?.getTranslatedShaderSource(fragment) ?? '';
  gl.useProgram(program);
  const identity4 = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1], identity3 = [1,0,0,0,1,0,0,0,1];
  for (const a of attributes) {
    const location = gl.getAttribLocation(program, a.name), buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    let data, components;
    if (a.name === 'position') { data = [-1,-1,0, 3,-1,0, -1,3,0]; components = 3; }
    else if (a.name === 'normal') { data = [0,0,1, .18,0,.984, 0,.18,.984]; components = 3; }
    else if (a.name === 'tangent') { data = [1,0,0,1, 1,0,0,1, 1,0,0,1]; components = 4; }
    else { data = [0,0, 2,0, 0,2]; components = 2; }
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(location); gl.vertexAttribPointer(location, components, gl.FLOAT, false, 0, 0);
  }
  let unit = 0;
  const textures = new Map();
  function texture(name, type) {
    const kind = type === gl.SAMPLER_CUBE_SHADOW ? 'cube-depth' : type === gl.SAMPLER_2D_SHADOW ? 'depth' : name;
    if (textures.has(kind)) return textures.get(kind);
    const index = unit++, tex = gl.createTexture(), cube = type === gl.SAMPLER_CUBE_SHADOW;
    const target = cube ? gl.TEXTURE_CUBE_MAP : gl.TEXTURE_2D, depth = cube || type === gl.SAMPLER_2D_SHADOW;
    gl.activeTexture(gl.TEXTURE0 + index); gl.bindTexture(target, tex);
    const size = depth ? 32 : 8;
    const data = depth ? new Uint32Array(size * size) : new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const i = y * size + x;
      if (depth) data[i] = Math.round((0.5 + 0.48 * ((x + y) % 3 ? 1 : 0)) * 0xffffffff);
      else {
        const rgba = /normalMap/i.test(name) ? [128 + (x % 3) * 4,128 + (y % 3) * 4,255,255] :
          name === 'dfgLUT' ? [100,110,0,255] : /roughness|metalness|aoMap/i.test(name) ? [220,70 + x * 20,160,255] :
          name === 'envMap' ? [35,50,70,255] : [110 + x * 12,90 + y * 14,80,255];
        data.set(rgba, i * 4);
      }
    }
    for (let face = 0; face < (cube ? 6 : 1); face++) gl.texImage2D(cube ? gl.TEXTURE_CUBE_MAP_POSITIVE_X + face : target,
      0, depth ? gl.DEPTH_COMPONENT24 : gl.RGBA8, size, size, 0, depth ? gl.DEPTH_COMPONENT : gl.RGBA,
      depth ? gl.UNSIGNED_INT : gl.UNSIGNED_BYTE, data);
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (cube) gl.texParameteri(target, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE);
    if (depth) { gl.texParameteri(target, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(target, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); }
    textures.set(kind, index); return index;
  }
  const locations = new Map(uniforms.map(u => [u.name, gl.getUniformLocation(program, u.name)]));
  function bindUniforms(scenario) {
    for (const u of uniforms) {
      const name = u.name, loc = locations.get(name), count = u.size;
      const i = +(name.match(/\[(\d+)\]/)?.[1] ?? 0);
      let value = 1;
      if (/opacity/.test(name)) value = 1;
      else if (/roughness|Roughness/.test(name)) value = scenario.roughness;
      else if (/metalness/.test(name)) value = 0.45;
      else if (/clearcoat$/.test(name)) value = 0.55;
      else if (/envMapIntensity/.test(name)) value = 0.6;
      else if (/fogNear/.test(name)) value = 1;
      else if (/fogFar/.test(name)) value = 15;
      else if (/distance$/.test(name)) value = 12;
      else if (/decay$/.test(name)) value = 2;
      else if (/coneCos$/.test(name)) value = 0.3;
      else if (/penumbraCos$/.test(name)) value = 0.8;
      else if (/shadowBias/.test(name)) value = 0.0001;
      else if (/shadowNormalBias/.test(name)) value = 0.01;
      else if (/shadowRadius/.test(name)) value = 2;
      else if (/shadowCameraNear/.test(name)) value = 0.1;
      else if (/shadowCameraFar/.test(name)) value = 12;
      else if (/shadowIntensity/.test(name)) value = 0.8;
      else if (/ior/.test(name)) value = 1.5;
      if (u.type === gl.SAMPLER_2D || u.type === gl.SAMPLER_2D_SHADOW || u.type === gl.SAMPLER_CUBE_SHADOW) {
        gl.uniform1i(loc, texture(name, u.type));
      } else if (u.type === gl.FLOAT_MAT4) {
        const matrices = [];
        for (let j = 0; j < count; j++) {
          const matrix = identity4.slice();
          if (/modelViewMatrix|^viewMatrix$/.test(name)) matrix[14] = -3;
          if (/projectionMatrix/.test(name)) matrix[10] = 0.1;
          if (/PointShadowMatrix/.test(name)) { matrix[12] = -(i + j) * 0.4; matrix[14] = -2; }
          if (/SpotLightMatrix/.test(name)) { matrix[0] = matrix[5] = 0.15; matrix[10] = 0; matrix[12] = matrix[13] = matrix[14] = 0.5; }
          matrices.push(...matrix);
        }
        gl.uniformMatrix4fv(loc, false, matrices);
      } else if (u.type === gl.FLOAT_MAT3) gl.uniformMatrix3fv(loc, false, identity3);
      else if (u.type === gl.FLOAT_VEC3) {
        let v = [0.25,0.3,0.35];
        if (/position$/.test(name)) v = [-1.2 + i % 6 * 0.45, -0.5 + Math.floor(i / 6) * 0.25, -0.5 + i % 3 * 0.3];
        else if (/direction$/.test(name)) v = [0,0,1];
        else if (/cameraPosition/.test(name)) v = [0,0,3];
        else if (/color$|Color$/.test(name)) v = /Lights\[/.test(name) ? [0.08,0.07,0.06] : [0.5,0.4,0.3];
        if (/emissive/.test(name)) v = [0,0,0];
        gl.uniform3fv(loc, Array.from({ length: count }, () => v).flat());
      } else if (u.type === gl.FLOAT_VEC2) gl.uniform2fv(loc, /shadowMapSize/.test(name) ? [32,32] : [1,1]);
      else if (u.type === gl.FLOAT_VEC4) gl.uniform4fv(loc, [1,1,1,1]);
      else if (u.type === gl.BOOL || u.type === gl.INT) gl.uniform1iv(loc, new Int32Array(count).fill(name === 'isOrthographic' ? 0 : scenario.shadows ? 1 : 0));
      else if (u.type === gl.FLOAT) gl.uniform1fv(loc, new Float32Array(count).fill(value));
      else throw new Error(`Unbound uniform type ${name}:${u.type}`);
    }
  }
  const images = [], scenarios = [{ roughness: 0.2, shadows: true }, { roughness: 0.55, shadows: true }, { roughness: 0.85, shadows: false }];
  for (const scenario of scenarios) {
    bindUniforms(scenario); gl.viewport(0,0,128,128); gl.drawArrays(gl.TRIANGLES,0,3);
    const pixels = new Uint8Array(128 * 128 * 4); gl.readPixels(0,0,128,128,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    let binary = ''; for (const byte of pixels) binary += String.fromCharCode(byte);
    images.push({ scenario, rgba: btoa(binary) });
  }
  bindUniforms(scenarios[1]); gl.viewport(0,0,512,512);
  for (let i = 0; i < 10; i++) { gl.drawArrays(gl.TRIANGLES,0,3); await new Promise(resolve => requestAnimationFrame(resolve)); }
  const gpuMs = [];
  for (let i = 0; i < input.gpuSamples; i++) {
    const query = gl.createQuery(); gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
    for (let draw = 0; draw < 4; draw++) gl.drawArrays(gl.TRIANGLES,0,3);
    gl.endQuery(timer.TIME_ELAPSED_EXT);
    while (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) await new Promise(resolve => requestAnimationFrame(resolve));
    if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) gpuMs.push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 4e6);
    gl.deleteQuery(query);
  }
  const error = gl.getError();
  return { renderer, submissionMs, completionMs, reflectionMs, logs, uniforms, attributes,
    translatedFragment: translated, gpuMs, images, error, textureUnits: unit };
}
