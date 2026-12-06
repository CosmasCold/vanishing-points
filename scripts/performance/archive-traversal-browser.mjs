// Browser functions serialized by the Chrome MCP traversal harness.
// Input goes through the shared manager's real DOM listeners; no player flags,
// pointer-lock properties, collision rules or scene visibility are overridden.
export async function initializeTraversal() {
  const canvas = window.__archiveGl.domElement, im = window.__vpInputManager;
  window.focus();
  await canvas.requestPointerLock();
  await new Promise(resolve => setTimeout(resolve, 400));
  if (document.pointerLockElement !== canvas || !im.canGameplayInput()) throw new Error('Genuine gameplay pointer lock unavailable');
  if (window.__archiveCameraControls.getInteractionState().seated) {
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ', bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', key: ' ', bubbles: true }));
    for (let i = 0; i < 180; i++) {
      await new Promise(resolve => requestAnimationFrame(resolve));
      const state = window.__archiveCameraControls.getInteractionState();
      if (!state.seated && state.transition === 'none') break;
    }
  }
  const state = window.__archiveCameraControls.getInteractionState();
  if (state.seated || state.transition !== 'none') throw new Error('Player did not stand through normal input');
  return { locked: document.pointerLockElement === canvas, context: im.getContext(), ...state };
}

// The walk runs on the page's own animation loop instead of inside one remote
// call: a single cold shader compilation can block the main thread for minutes,
// which would otherwise exceed the DevTools protocol call timeout and lose the
// leg. Samples are retained page-side until readTraversal collects them.
export function startTraversal(run) {
  const c = window.__archiveCameraControls, im = window.__vpInputManager, renderer = window.__archiveGl;
  const forward = im.settings.bindings.moveForward[0], interact = im.settings.bindings.interact[0];
  const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
  c.teleport(...run.from, run.yaw, 0, 0);
  const state = {
    run, forward, interact, frames: [], interactions: [], clicked: [], activeMs: 0, distance: 0,
    last: performance.now(), previous: c.getPosition(), startPosition: c.getPosition(),
    inputError: null, inputOk: false, done: false, phase: 'relocation',
    programsBefore: renderer.info.programs.map(p => ({ id: p.id, key: p.cacheKey })),
  };
  window.__traversalState = state;
  key('keydown', forward);
  state.inputOk = im.isDown('moveForward');
  const fail = message => {
    state.inputError = message; state.done = true;
    key('keyup', state.forward); key('keyup', state.interact);
  };
  const tick = () => {
    if (state.done) return;
    const now = performance.now(), dt = now - state.last, position = c.getPosition();
    const locked = document.pointerLockElement === renderer.domElement, inputActive = im.isDown('moveForward');
    if (state.previous) state.distance += Math.hypot(position.x - state.previous.x, position.z - state.previous.z);
    state.previous = position;
    state.frames.push({ t: now, frameMs: dt, phase: state.phase, x: position.x, y: position.y, z: position.z, locked, inputActive, programs: renderer.info.programs.length });
    state.last = now;
    if (!locked || !inputActive) { fail('Gameplay lock or shared movement input lost'); return; }
    state.activeMs += Math.min(dt, 100); // a compiler stall must not consume the walking interval
    state.phase = 'walking';
    const target = c.getCurrentInteractable();
    if (state.run.interactDoors !== false && typeof target === 'string' && /door/.test(target) && !state.clicked.includes(target)) {
      state.clicked.push(target);
      state.interactions.push({ t: now, target, position });
      key('keydown', interact); key('keyup', interact);
    }
    if (state.activeMs >= state.run.seconds * 1000) {
      state.done = true;
      key('keyup', state.forward); key('keyup', state.interact);
      return;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return { startPosition: state.startPosition, inputOk: state.inputOk, programs: state.programsBefore.length };
}

export function readTraversal() {
  const st = window.__traversalState;
  if (!st) throw new Error('Traversal not started');
  // Samples stay page-side and every read returns the whole set: if a read is
  // lost to a main-thread stall the next one still returns complete data.
  const frames = st.frames.slice();
  const sorted = frames.map(f => f.frameMs).sort((a, b) => a - b);
  const percentile = (values, q) => values[Math.min(values.length - 1, Math.floor(values.length * q))];
  const result = { done: st.done, inputError: st.inputError, inputOk: st.inputOk, frames,
    interactions: st.interactions.slice(), startPosition: st.startPosition, programsBefore: st.programsBefore };
  if (st.done) {
    const elapsed = frames.reduce((sum, f) => sum + f.frameMs, 0);
    result.summary = { frameCount: frames.length, elapsedMs: elapsed, activeMs: st.activeMs,
      fps: 1000 * frames.length / elapsed,
      medianMs: percentile(sorted, 0.5), p95Ms: percentile(sorted, 0.95), p99Ms: percentile(sorted, 0.99),
      maxMs: percentile(sorted, 1), distance: st.distance, movementObserved: st.distance > 1,
      endPosition: window.__archiveCameraControls.getPosition(), programs: window.__archiveGl.info.programs.length };
  }
  return result;
}

export async function captureTraversalPng() {
  return new Promise(resolve => requestAnimationFrame(() => {
    const renderer = window.__archiveGl, ctx = renderer.getContext();
    const w = renderer.domElement.width, h = renderer.domElement.height;
    const pixels = new Uint8Array(w * h * 4);
    ctx.readPixels(0, 0, w, h, ctx.RGBA, ctx.UNSIGNED_BYTE, pixels);
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
    const output = canvas.getContext('2d'), frame = output.createImageData(w, h);
    let min = 255, max = 0, sum = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      const luma = 0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2];
      min = Math.min(min, luma); max = Math.max(max, luma); sum += luma;
    }
    for (let y = 0; y < h; y++) frame.data.set(pixels.subarray((h - y - 1) * w * 4, (h - y) * w * 4), y * w * 4);
    output.putImageData(frame, 0, 0);
    resolve({ png: canvas.toDataURL('image/png').split(',')[1], width: w, height: h,
      minLuma: min, maxLuma: max, meanLuma: sum / (w * h), nonUniform: max - min > 5 });
  }));
}
