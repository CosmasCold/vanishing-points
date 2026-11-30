// Opt-in DevTools module. Nothing imports this from the game or its frame loop.
export function distribution(values) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  const q = (p) => sorted.length ? sorted[Math.max(0, Math.ceil(sorted.length * p) - 1)] : null;
  return { count: sorted.length, median: q(0.5), p95: q(0.95), p99: q(0.99), max: sorted.at(-1) ?? null };
}

/** Read-only scalar inventory. Never save materials, programs or decoded images
 * in the returned report: reports must not keep an outgoing renderer alive. */
export function archiveResourceInventory(renderer = window.__archiveGl, scene = window.__archiveScene,
  composer = window.__archiveEffectComposer) {
  if (!renderer || !scene) throw new Error("Enter Archive before taking an inventory");
  const context = renderer.getContext();
  const materials = new Map(), textures = new Map(), images = new Map(), gpuTextures = new Map();
  const identify = (map, object) => {
    if (!object) return null;
    if (!map.has(object)) map.set(object, map.size + 1);
    return map.get(object);
  };
  const texture = (value, owner) => {
    if (!value?.isTexture) return null;
    let entry = textures.get(value);
    if (!entry) {
      const image = value.image;
      const gpu = renderer.properties.get(value).__webglTexture;
      entry = { uuid: value.uuid, name: value.name, sourceId: value.source?.uuid,
        imageId: identify(images, image), gpuId: identify(gpuTextures, gpu),
        url: image?.currentSrc || image?.src || null, width: image?.width ?? null, height: image?.height ?? null,
        format: value.format, type: value.type, colorSpace: value.colorSpace, channel: value.channel,
        wrapS: value.wrapS, wrapT: value.wrapT, minFilter: value.minFilter, magFilter: value.magFilter,
        anisotropy: value.anisotropy, generateMipmaps: value.generateMipmaps,
        mipmaps: value.mipmaps?.length ?? 0, renderTarget: value.isRenderTargetTexture, owners: [] };
      textures.set(value, entry);
    }
    entry.owners.push(owner);
    return value.uuid;
  };
  scene.traverse(object => {
    for (const mat of [].concat(object.material ?? [])) {
      let entry = materials.get(mat);
      if (!entry) {
        const properties = renderer.properties.get(mat);
        entry = { uuid: mat.uuid, name: mat.name, type: mat.type, key: mat.customProgramCacheKey(),
          programs: [...(properties.programs?.values() ?? [])].map(p => p.id),
          currentProgram: properties.currentProgram?.id ?? null, defines: mat.defines ?? null,
          extensions: mat.extensions ?? null, side: mat.side, shadowSide: mat.shadowSide,
          maps: {}, meshes: [] };
        for (const [slot, value] of Object.entries(mat)) if (value?.isTexture) entry.maps[slot] = texture(value, `${mat.uuid}:${slot}`);
        for (const [slot, uniform] of Object.entries(mat.uniforms ?? {})) if (uniform.value?.isTexture) texture(uniform.value, `${mat.uuid}:uniform:${slot}`);
        materials.set(mat, entry);
      }
      entry.meshes.push({ uuid: object.uuid, name: object.name, instanced: !!object.isInstancedMesh,
        batched: !!object.isBatchedMesh, skinned: !!object.isSkinnedMesh,
        morph: Object.keys(object.geometry?.morphAttributes ?? {}),
        attributes: Object.entries(object.geometry?.attributes ?? {}).map(([name, attr]) => [name, attr.itemSize, attr.normalized]),
        castShadow: object.castShadow, receiveShadow: object.receiveShadow });
    }
    if (object.isLight) texture(object.map, `light:${object.uuid}`);
  });
  texture(scene.environment, "scene.environment"); texture(scene.background, "scene.background");
  const hash = source => { let h = 2166136261; for (let i = 0; i < source.length; i++) h = Math.imul(h ^ source.charCodeAt(i), 16777619); return (h >>> 0).toString(16); };
  const programs = (renderer.info.programs ?? []).map(program => {
    const vertex = context.getShaderSource(program.vertexShader) ?? "";
    const fragment = context.getShaderSource(program.fragmentShader) ?? "";
    const normalize = source => source.replace(/^#define SHADER_NAME .*$/gm, "#define SHADER_NAME inventory");
    return { id: program.id, name: program.name, type: program.type, usedTimes: program.usedTimes,
      cacheKey: program.cacheKey, vertexBytes: vertex.length, fragmentBytes: fragment.length,
      sourceHash: hash(normalize(vertex) + "\n---\n" + normalize(fragment)),
      linked: context.getProgramParameter(program.program, context.LINK_STATUS) };
  });
  const groups = new Map();
  for (const p of programs) { const ids = groups.get(p.sourceHash) ?? []; ids.push(p.id); groups.set(p.sourceHash, ids); }
  return { timestamp: performance.now(), renderer: { ...renderer.info.memory, programs: programs.length },
    programs, materials: [...materials.values()], textures: [...textures.values()],
    decodedImages: images.size, referencedGpuTextures: gpuTextures.size,
    identicalSourceGroups: [...groups.values()].filter(ids => ids.length > 1),
    passes: composer?.passes.map(p => ({ name: p.name, enabled: p.enabled })) ?? [],
    limitations: "Shader hash is a candidate equivalence test, not proof. Texture inventory covers material/light/environment references, not all internal targets. GPU bytes unavailable; heap is not GPU memory." };
}

export function archiveCheckpoint(label, renderer = window.__archiveGl, ready = window.__archiveReady === true) {
  return {
    label, timestamp: performance.now(), phase: window.__gameStore?.getState().session.phase,
    ready,
    heapBytes: performance.memory?.usedJSHeapSize ?? null,
    renderer: renderer ? { geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures,
      programs: renderer.info.programs?.length ?? 0 } : null,
  };
}

/** Repeatable locomotion through the game's ordinary key/mouse handlers. No
 * teleport, position writes, collision bypass or visibility changes. DOM events
 * are synthetic, not hardware input. Pointer lock must be acquired explicitly. */
export async function navigateArchiveRoute(waypoints, { secondsPerWaypoint = 18, tolerance = .28 } = {}) {
  if (!window.__archiveReady || !document.pointerLockElement) throw new Error("Ready Archive and pointer lock required");
  const controls = window.__archiveCameraControls;
  if (!controls || controls.getInteractionState().seated) throw new Error("Stand before navigation capture");
  const samples = [], reached = [], held = new Set();
  const key = (code, down) => {
    if (down === held.has(code)) return;
    window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code.slice(3).toLowerCase(), bubbles: true }));
    if (down) held.add(code); else held.delete(code);
  };
  const started = performance.now();
  try {
    for (const target of waypoints) {
      const until = performance.now() + secondsPerWaypoint * 1000;
      let arrived = false;
      while (performance.now() < until) {
        if (!window.__archiveReady || !document.pointerLockElement) throw new Error("Navigation interrupted by teardown or lost pointer lock");
        const p = controls.getPosition(), dx = target.x - p.x, dz = target.z - p.z;
        const distance = Math.hypot(dx, dz);
        samples.push({ at: performance.now(), position: p, yaw: controls.getYaw(), programs: window.__archiveGl.info.programs.length, target: target.label });
        if (distance < tolerance) { arrived = true; break; }
        // Turn through the same accumulated mouse delta and camera smoothing as
        // player input. Cap individual turns to avoid an instantaneous pose jump.
        const desired = Math.atan2(-dx, -dz);
        const difference = Math.atan2(Math.sin(desired - controls.getYaw()), Math.cos(desired - controls.getYaw()));
        document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, movementX: -Math.max(-.18, Math.min(.18, difference)) / .0022 }));
        key('KeyW', Math.abs(difference) < .5);
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      key('KeyW', false);
      reached.push({ ...target, arrived, position: controls.getPosition(), at: performance.now() });
      if (!arrived) break;
    }
  } finally { for (const code of [...held]) key(code, false); }
  return { startedAt: started, endedAt: performance.now(), input: "DOM keyboard/mouse events through native game handlers; no teleports", reached, samples };
}

/** Cancellable entry observer, including re-entry while old readiness is true.
 * No renderer, scene or callback closures survive stop. GL timings below are
 * synchronous API-call durations, not GPU execution or asynchronous link times. */
export function startArchiveEntryCapture({ glCalls = false, timeoutSeconds = 180 } = {}) {
  const startedAt = performance.now(), longTasks = [], stages = [], apiCalls = {}, slowCalls = [];
  const cleanup = [];
  let active = true, sawLoading = false, readyAt = null, overlayRemovedAt = null, previousStage = "";
  if (PerformanceObserver.supportedEntryTypes.includes("longtask")) {
    const observer = new PerformanceObserver(list => {
      for (const e of list.getEntries()) if (e.startTime >= startedAt) longTasks.push({ startTime: e.startTime, duration: e.duration });
    });
    observer.observe({ type: "longtask" }); cleanup.push(() => observer.disconnect());
  }
  if (glCalls) {
    for (const name of ["shaderSource", "compileShader", "linkProgram", "getUniformLocation", "getActiveUniform",
      "getAttribLocation", "getProgramParameter", "bufferData", "bufferSubData", "texImage2D", "texSubImage2D",
      "texStorage2D", "generateMipmap", "renderbufferStorageMultisample", "fenceSync", "clientWaitSync"]) {
      const prototype = WebGL2RenderingContext.prototype, original = prototype[name];
      if (typeof original !== "function") continue;
      const wrapped = function (...args) {
        const start = performance.now();
        try { return original.apply(this, args); }
        finally {
          const duration = performance.now() - start;
          const metric = apiCalls[name] ??= { count: 0, cpuMs: 0, maxMs: 0 };
          metric.count++; metric.cpuMs += duration; metric.maxMs = Math.max(metric.maxMs, duration);
          if (duration >= 5) {
            slowCalls.push({ name, startedAt: start, duration });
            if (slowCalls.length > 256) slowCalls.splice(slowCalls.reduce((best, value, i) => value.duration < slowCalls[best].duration ? i : best, 0), 1);
          }
        }
      };
      prototype[name] = wrapped;
      cleanup.push(() => { if (prototype[name] === wrapped) prototype[name] = original; });
    }
  }
  const poll = setInterval(() => {
    const state = window.__archiveLifecycleState;
    if (window.__archiveReady === false) sawLoading = true;
    if (state && sawLoading && state.message !== previousStage) {
      previousStage = state.message;
      stages.push({ at: performance.now(), stage: state.stage, message: state.message });
    }
    if (sawLoading && window.__archiveReady && readyAt === null) readyAt = performance.now();
    if (readyAt !== null && !document.querySelector('[aria-label="Archive Loading Screen"]') && overlayRemovedAt === null) overlayRemovedAt = performance.now();
    if (performance.now() - startedAt > timeoutSeconds * 1000) stop();
  }, 50);
  cleanup.push(() => clearInterval(poll));
  let result;
  function stop() {
    if (!active) return result;
    active = false; cleanup.splice(0).reverse().forEach(fn => fn());
    result = { startedAt, stoppedAt: performance.now(), sawLoading, readyAt, overlayRemovedAt,
      readyMs: readyAt === null ? null : readyAt - startedAt, stages, longTasks, apiCalls, slowCalls,
      compile: structuredClone(window.__archiveCompileMeasurements ?? []),
      warmup: structuredClone(window.__archiveWarmupInstrumentation ?? null),
      probe: structuredClone(window.__archiveEnvironmentProbeInstrumentation ?? null),
      postprocessing: structuredClone(window.__archivePostProcessingInstrumentation ?? null),
      checkpoint: archiveCheckpoint("entry-end"),
      resources: performance.getEntriesByType("resource").filter(e => e.startTime >= startedAt)
        .map(e => ({ name: e.name, startTime: e.startTime, duration: e.duration, transferSize: e.transferSize, decodedBodySize: e.decodedBodySize })),
      limitations: "API timing includes synchronous driver work, not GPU time. Resource timing excludes parsing/decoding. Unattributed React/parse/first-draw CPU remains in long tasks; these are not separate invented stage totals." };
    return result;
  }
  return { stop };
}

/** Start before clicking Enter Archive; timings are relative to this invocation. */
export function observeArchiveLoading({ timeoutSeconds = 120 } = {}) {
  const started = performance.now();
  return new Promise((resolve) => {
    let firstRendererAt = null;
    const poll = setInterval(() => {
      if (window.__archiveGl && firstRendererAt === null) firstRendererAt = performance.now() - started;
      const elapsed = performance.now() - started;
      if (window.__archiveReady || elapsed >= timeoutSeconds * 1000) {
        clearInterval(poll);
        resolve({ startedAt: started, firstRendererMs: firstRendererAt,
          readyMs: window.__archiveReady ? elapsed : null, timedOut: !window.__archiveReady,
          warmup: structuredClone(window.__archiveWarmupInstrumentation ?? null),
          probe: structuredClone(window.__archiveEnvironmentProbeInstrumentation ?? null),
          postprocessing: structuredClone(window.__archivePostProcessingInstrumentation ?? null),
          // Resource network timings do not measure image decoding or GPU uploads.
          resources: performance.getEntriesByType("resource").filter((entry) => entry.startTime >= started)
            .map((entry) => ({ name: entry.name, startTime: entry.startTime, duration: entry.duration,
              transferSize: entry.transferSize, decodedBodySize: entry.decodedBodySize })) });
      }
    }, 50);
  });
}

export function startArchiveCapture({ label, build, gpu = false, maxFrames = 18000, runtime } = {}) {
  if (!label || !["development", "production"].includes(build)) throw new Error("Supply label and build: development or production");
  if (window.__archiveCaptureActive) throw new Error("An Archive capture is already active");
  if (!runtime && (!window.__archiveGl || !window.__archiveScene || !window.__archiveCamera)) throw new Error("Enter the Archive first");
  // This object is nulled at stop so a saved capture handle cannot retain a scene.
  let resources = runtime ? { renderer: runtime.renderer, scene: runtime.scene, camera: runtime.camera, composer: runtime.composer } : { renderer: window.__archiveGl, scene: window.__archiveScene, camera: window.__archiveCamera,
    composer: window.__archiveEffectComposer };
  const generalCapture = !!runtime;
  runtime = null; // Do not retain an outgoing scene through the caller's options.
  let context = resources.renderer.getContext();
  const timer = gpu ? context.getExtension("EXT_disjoint_timer_query_webgl2") : null;
  const debug = context.getExtension("WEBGL_debug_renderer_info");
  const metadata = {
    label, build, userAgent: navigator.userAgent, devicePixelRatio: devicePixelRatio,
    canvas: [resources.renderer.domElement.width, resources.renderer.domElement.height],
    gpuRenderer: debug ? context.getParameter(debug.UNMASKED_RENDERER_WEBGL) : context.getParameter(context.RENDERER),
    gpuTiming: timer ? "EXT_disjoint_timer_query_webgl2; asynchronously polled" : "unavailable or disabled",
    camera: { position: resources.camera.position.toArray(), quaternion: resources.camera.quaternion.toArray(),
      fov: resources.camera.fov, near: resources.camera.near, far: resources.camera.far },
    logicalPose: !generalCapture && window.__archiveCameraControls ? { position: window.__archiveCameraControls.getPosition(),
      yaw: window.__archiveCameraControls.getYaw(), pitch: window.__archiveCameraControls.getPitch() } : null,
    scene: { objects: 0, meshes: 0, lights: 0 },
    passes: resources.composer?.passes.map((pass) => ({ name: pass.name ?? pass.constructor.name, enabled: pass.enabled })) ?? null,
  };
  resources.scene.traverse((object) => {
    metadata.scene.objects++;
    if (object.isMesh) metadata.scene.meshes++;
    if (object.isLight) metadata.scene.lights++;
  });
  const cleanup = [];
  const frames = [];
  const longTasks = [];
  const longAnimationFrames = [];
  const compileEvents = [];
  const targets = new Map();
  const pending = [];
  const started = performance.now();
  const initial = archiveCheckpoint("start", resources.renderer, generalCapture ? null : window.__archiveReady === true);
  let active = true;
  let activeQuery = null;
  let previous = null;
  let raf;
  let hidden = document.hidden;
  let contextLost = false;
  let endedByUnmount = false;
  let gpuDisjointSamples = 0;
  let renderDepth = 0;
  const fresh = () => ({ frameMs: null, rendererMs: 0, composerMs: 0, matrixWorldMs: 0, raycastMs: 0,
    renderCalls: 0, drawCalls: 0, triangles: 0, targetSwitches: 0, gpuQueries: 0, gpuResolved: 0, gpuMs: 0, gpuInvalid: false });
  let current = fresh();

  function beginGpu(frame) {
    if (!timer || activeQuery) return null;
    if (pending.length >= 64 || context.isContextLost() ||
        context.getQuery(timer.TIME_ELAPSED_EXT, context.CURRENT_QUERY)) {
      frame.gpuInvalid = true;
      return null;
    }
    const query = context.createQuery();
    if (!query) return null;
    context.beginQuery(timer.TIME_ELAPSED_EXT, query);
    activeQuery = query;
    frame.gpuQueries++;
    return query;
  }

  function pollGpu() {
    if (!timer || !pending.length || context.isContextLost()) return;
    const disjoint = context.getParameter(timer.GPU_DISJOINT_EXT);
    for (let i = pending.length - 1; i >= 0; i--) {
      const entry = pending[i];
      if (!disjoint && !context.getQueryParameter(entry.query, context.QUERY_RESULT_AVAILABLE)) continue;
      if (disjoint) { entry.frame.gpuInvalid = true; gpuDisjointSamples++; }
      else { entry.frame.gpuMs += context.getQueryParameter(entry.query, context.QUERY_RESULT) / 1e6; entry.frame.gpuResolved++; }
      context.deleteQuery(entry.query);
      pending.splice(i, 1);
    }
  }

  function patch(owner, key, makeWrapper) {
    if (!owner || typeof owner[key] !== "function") return;
    const original = owner[key];
    const wrapped = makeWrapper(original);
    owner[key] = wrapped;
    cleanup.push(() => { if (owner[key] === wrapped) owner[key] = original; });
  }

  patch(resources.renderer, "render", (original) => function (...args) {
    const frame = current;
    const outer = renderDepth++ === 0;
    const start = performance.now();
    const beforeCalls = this.info.autoReset ? 0 : this.info.render.calls;
    const beforeTriangles = this.info.autoReset ? 0 : this.info.render.triangles;
    const query = outer ? beginGpu(frame) : null;
    try { return original.apply(this, args); }
    finally {
      renderDepth--;
      if (outer) {
        frame.rendererMs += performance.now() - start;
        frame.renderCalls++;
        frame.drawCalls += Math.max(0, this.info.render.calls - beforeCalls);
        frame.triangles += Math.max(0, this.info.render.triangles - beforeTriangles);
      }
      if (query) { context.endQuery(timer.TIME_ELAPSED_EXT); activeQuery = null; pending.push({ query, frame }); }
    }
  });
  patch(resources.composer, "render", (original) => function (...args) {
    const frame = current;
    const start = performance.now();
    const query = beginGpu(frame);
    try { return original.apply(this, args); }
    finally {
      frame.composerMs += performance.now() - start;
      if (query) { context.endQuery(timer.TIME_ELAPSED_EXT); activeQuery = null; pending.push({ query, frame }); }
    }
  });
  patch(resources.renderer, "setRenderTarget", (original) => function (target, ...args) {
    if (this.getRenderTarget() !== target) current.targetSwitches++;
    if (target && targets.size < 512) targets.set(target.uuid, { width: target.width, height: target.height,
      samples: target.samples, depthBuffer: target.depthBuffer, type: target.texture?.type });
    return original.call(this, target, ...args);
  });
  for (const [owner, key, metric] of [[resources.scene, "updateMatrixWorld", "matrixWorldMs"],
    [window.THREE?.Raycaster?.prototype, "intersectObjects", "raycastMs"]]) {
    patch(owner, key, (original) => function (...args) {
      const start = performance.now();
      try { return original.apply(this, args); }
      finally { current[metric] += performance.now() - start; }
    });
  }
  for (const method of ["compile", "compileAsync"]) {
    patch(resources.renderer, method, (original) => function (...args) {
      const start = performance.now();
      const result = original.apply(this, args);
      const event = { method, at: start - started, submissionMs: performance.now() - start, readyMs: null };
      if (compileEvents.length < 1000) compileEvents.push(event);
      if (result?.then) result.then(() => { event.readyMs = performance.now() - start; }, () => {});
      return result;
    });
  }
  for (const [type, output] of [["longtask", longTasks], ["long-animation-frame", longAnimationFrames]]) {
    if (!PerformanceObserver.supportedEntryTypes.includes(type)) continue;
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (output.length < 10000) output.push({ startTime: entry.startTime - started, duration: entry.duration,
          blockingDuration: entry.blockingDuration ?? null });
      }
    });
    observer.observe({ type });
    cleanup.push(() => observer.disconnect());
  }

  function sample(now) {
    if (!active) return;
    hidden ||= document.hidden;
    contextLost ||= context.isContextLost();
    pollGpu();
    if (previous !== null) {
      current.frameMs = now - previous;
      current.at = now - started;
      if (frames.length < maxFrames) frames.push(current);
    }
    previous = now;
    current = fresh();
    if (generalCapture ? resources.renderer.domElement.isConnected === false : window.__archiveGl !== resources.renderer) { endedByUnmount = true; return; }
    raf = requestAnimationFrame(sample);
  }
  raf = requestAnimationFrame(sample);
  window.__archiveCaptureActive = true;

  let report;
  return {
    stop() {
      if (!active) return report;
      active = false;
      cancelAnimationFrame(raf);
      pollGpu();
      const unresolvedGpuQueries = pending.length;
      for (const entry of pending) context.deleteQuery(entry.query);
      pending.length = 0;
      cleanup.reverse().forEach((restore) => restore());
      cleanup.length = 0;
      window.__archiveCaptureActive = false;
      const summaries = {};
      for (const key of ["frameMs", "rendererMs", "composerMs", "matrixWorldMs", "raycastMs", "drawCalls", "triangles", "renderCalls", "targetSwitches"])
        summaries[key] = distribution(frames.map((frame) => frame[key]));
      summaries.gpuMs = distribution(frames.filter((frame) => frame.gpuQueries > 0 && frame.gpuResolved === frame.gpuQueries && !frame.gpuInvalid).map((frame) => frame.gpuMs));
      report = { schema: 1, metadata, startedAt: new Date(performance.timeOrigin + started).toISOString(),
        durationMs: performance.now() - started, visibilityInvalid: hidden, contextLost, endedByUnmount,
        frameLimitReached: frames.length === maxFrames, unresolvedGpuQueries, gpuDisjointSamples,
        initial, final: archiveCheckpoint("stop", resources.renderer, generalCapture ? null : window.__archiveReady === true), summaries, frames, longTasks, longAnimationFrames, compileEvents,
        renderTargets: [...targets.values()],
        notes: ["RAF cadence is not CPU or GPU duration; CPU measurements are synchronous JS submission time.",
          "Composer CPU timing includes renderer time. Do not add overlapping metrics.",
          "GPU timing sums timed render/composer submissions, not browser presentation or work outside those calls.",
          "Texture/geometry counts are object counts, not VRAM bytes. JS heap excludes GPU and decoded image memory.",
          "No direct React reconciliation, GC pause, per-useFrame attribution, image decoding, fragment overdraw or total main-thread utilization is measured.",
          "Profiling adds overhead. Compare the same harness settings, foreground visibility, hardware, build and resolution."] };
      resources = null;
      context = null;
      return report;
    },
  };
}

export async function captureArchive({ seconds = 30, ...options } = {}) {
  const capture = startArchiveCapture(options);
  try { await new Promise((resolve) => setTimeout(resolve, Math.min(Math.max(seconds, 1), 300) * 1000)); }
  finally { capture.stop(); }
  return capture.stop();
}

export function downloadReport(report, filename = `${report.metadata?.label ?? "archive-loading"}.json`) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
