import type * as THREE from "three";

export interface RenderPassInfo {
  args: unknown[];
  depth: number;
  target?: THREE.WebGLRenderTarget | null;
}

export interface BeforeRenderEvent {
  args: unknown[];
  depth: number;
  target: THREE.WebGLRenderTarget | null;
}

export interface AfterRenderEvent {
  args: unknown[];
  depth: number;
  target: THREE.WebGLRenderTarget | null;
  calls: number;
  triangles: number;
  aborted: boolean;
  error?: unknown;
}

export interface AfterDrawEvent {
  args: unknown[];
  calls: number;
  triangles: number;
  programsDelta: number;
  target: THREE.WebGLRenderTarget | null;
  mainColor: boolean;
  durationMs: number;
  render: RenderPassInfo | null;
}

export interface RendererObserver {
  beforeRender?: (event: BeforeRenderEvent) => void;
  afterRender?: (event: AfterRenderEvent) => void;
  afterDraw?: (event: AfterDrawEvent) => void;
}

export type RenderGatePredicate = (...args: unknown[]) => boolean;

export interface ArchiveRendererBroker {
  subscribe: (observer: RendererObserver) => () => void;
  gate: (predicate: RenderGatePredicate) => () => void;
  drawGate: (predicate: RenderGatePredicate) => () => void;
}

const BROKER_KEY = Symbol.for("archive.renderer.instrumentation.broker");

type BrokerHost = THREE.WebGLRenderer & { [BROKER_KEY]?: ArchiveRendererBroker };

function isDiagnosticsEnabled(): boolean {
  if (typeof window === "undefined") return true;
  return (window as unknown as { __archiveRendererDiagnosticsEnabled?: boolean })
    .__archiveRendererDiagnosticsEnabled !== false;
}

/**
 * Single shared coordinator for renderer instrumentation and readiness gating.
 * Wraps `gl.render` and `gl.renderBufferDirect` once while active, preserves
 * receivers/arguments/errors, separates nested cube-probe/shadow draws, and
 * restores the exact native methods whenever all observers and gates detach.
 */
export function archiveRendererInstrumentation(gl: THREE.WebGLRenderer): ArchiveRendererBroker {
  const host = gl as BrokerHost;
  if (host[BROKER_KEY]) return host[BROKER_KEY]!;

  const observers = new Set<RendererObserver>();
  const gates = new Set<RenderGatePredicate>();
  const drawGates = new Set<RenderGatePredicate>();

  const originalRender = gl.render;
  const originalRenderBufferDirect = gl.renderBufferDirect;
  let originalAutoReset = gl.info?.autoReset ?? true;
  let installed = false;

  const renderStack: Array<{
    args: unknown[];
    depth: number;
    target: THREE.WebGLRenderTarget | null;
    startCalls: number;
    startTriangles: number;
  }> = [];

  const getTarget = (): THREE.WebGLRenderTarget | null => {
    try {
      return typeof gl.getRenderTarget === "function" ? gl.getRenderTarget() : null;
    } catch {
      return null;
    }
  };

  const wrappedRender = function (this: unknown, ...args: unknown[]) {
    for (const predicate of gates) {
      let allow = true;
      try {
        allow = predicate(...args);
      } catch {
        allow = true;
      }
      if (!allow) return undefined;
    }

    const depth = renderStack.length;
    const target = getTarget();
    const startCalls = gl.info?.render?.calls ?? 0;
    const startTriangles = gl.info?.render?.triangles ?? 0;
    const entry = { args, depth, target, startCalls, startTriangles };

    if (observers.size > 0 && isDiagnosticsEnabled()) {
      for (const observer of observers) {
        if (!observer.beforeRender) continue;
        try {
          observer.beforeRender({ args, depth, target });
        } catch {
          // Never allow diagnostic observers to disrupt rendering.
        }
      }
    }

    renderStack.push(entry);
    let aborted = false;
    let caughtError: unknown;
    try {
      return (originalRender as (...a: unknown[]) => unknown).apply(this, args);
    } catch (error) {
      aborted = true;
      caughtError = error;
      throw error;
    } finally {
      if (renderStack[renderStack.length - 1] === entry) {
        renderStack.pop();
      } else {
        const idx = renderStack.lastIndexOf(entry);
        if (idx >= 0) renderStack.splice(idx, 1);
      }
      const calls = (gl.info?.render?.calls ?? startCalls) - startCalls;
      const triangles = (gl.info?.render?.triangles ?? startTriangles) - startTriangles;
      if (observers.size > 0 && isDiagnosticsEnabled()) {
        for (const observer of observers) {
          if (!observer.afterRender) continue;
          try {
            observer.afterRender({
              args,
              depth,
              target,
              calls,
              triangles,
              aborted,
              error: aborted ? caughtError : undefined,
            });
          } catch {
            // Isolate observer errors from renderer execution.
          }
        }
      }
    }
  } as THREE.WebGLRenderer["render"];

  const wrappedRenderBufferDirect = function (this: unknown, ...args: unknown[]) {
    for (const predicate of drawGates) if (!predicate(...args)) return;
    if (observers.size === 0 || !isDiagnosticsEnabled()) {
      return (originalRenderBufferDirect as (...a: unknown[]) => unknown).apply(this, args);
    }
    const target = getTarget();
    const beforeCalls = gl.info?.render?.calls ?? 0;
    const beforeTriangles = gl.info?.render?.triangles ?? 0;
    const beforePrograms = gl.info?.programs?.length ?? 0;
    const top = renderStack.length > 0 ? renderStack[renderStack.length - 1] : null;
    const t0 = typeof performance !== "undefined" ? performance.now() : 0;

    const result = (originalRenderBufferDirect as (...a: unknown[]) => unknown).apply(this, args);

    const calls = (gl.info?.render?.calls ?? beforeCalls) - beforeCalls;
    const triangles = (gl.info?.render?.triangles ?? beforeTriangles) - beforeTriangles;
    const afterPrograms = gl.info?.programs?.length ?? beforePrograms;
    const durationMs = typeof performance !== "undefined" ? performance.now() - t0 : 0;
    const event: AfterDrawEvent = {
      args,
      calls,
      triangles,
      programsDelta: afterPrograms - beforePrograms,
      target,
      mainColor: target === null,
      durationMs,
      render: top ? { args: top.args, depth: top.depth, target: top.target } : null,
    };

    for (const observer of observers) {
      if (!observer.afterDraw) continue;
      try {
        observer.afterDraw(event);
      } catch {
        // Isolate observer errors.
      }
    }
    return result;
  } as THREE.WebGLRenderer["renderBufferDirect"];

  const syncAttachment = () => {
    const activeCount = observers.size + gates.size + drawGates.size;
    if (activeCount > 0 && !installed) {
      originalAutoReset = gl.info?.autoReset ?? true;
      gl.render = wrappedRender;
      gl.renderBufferDirect = wrappedRenderBufferDirect;
      if (gl.info) gl.info.autoReset = false;
      installed = true;
    } else if (activeCount === 0 && installed) {
      if (gl.render === wrappedRender) gl.render = originalRender;
      if (gl.renderBufferDirect === wrappedRenderBufferDirect) {
        gl.renderBufferDirect = originalRenderBufferDirect;
      }
      if (gl.info) gl.info.autoReset = originalAutoReset;
      renderStack.length = 0;
      installed = false;
    }
  };

  const broker: ArchiveRendererBroker = {
    drawGate(predicate) {
      drawGates.add(predicate); syncAttachment();
      let active = true;
      return () => { if (active) { active = false; drawGates.delete(predicate); syncAttachment(); } };
    },
    subscribe(observer) {
      observers.add(observer);
      syncAttachment();
      let active = true;
      return () => {
        if (!active) return;
        active = false;
        observers.delete(observer);
        syncAttachment();
      };
    },
    gate(predicate) {
      gates.add(predicate);
      syncAttachment();
      let active = true;
      return () => {
        if (!active) return;
        active = false;
        gates.delete(predicate);
        syncAttachment();
      };
    },
  };

  host[BROKER_KEY] = broker;
  return broker;
}
