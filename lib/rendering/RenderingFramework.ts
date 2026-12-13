/**
 * RenderingFramework — one place that describes and accounts for the renderer.
 *
 * The project already has working renderers, water passes, post-processing and
 * warm-up. This module does not render anything and does not replace them. It
 * centralises the parts that were previously implicit in each case:
 *
 *  - renderer configuration (tone mapping, exposure, colour space, pixel ratio)
 *  - the declared render-pass graph (stages, dependencies, ordering)
 *  - shadow-resource declarations
 *  - render-target registration, reuse and disposal accounting
 *  - case rendering profiles (identity, not a generic preset)
 *  - per-frame and cumulative diagnostics, kept separate
 *
 * Compatibility contract: attaching a renderer or a profile never changes what
 * a case draws. Existing components keep their own passes; they only report
 * them here. The one behavioural change is correct disposal of render targets
 * that previously leaked at unmount.
 *
 * Pure TypeScript apart from three's enums and WebGLRenderTarget type; no
 * React, no DOM at module scope.
 */

import * as THREE from "three";

export const RENDERING_FRAMEWORK_VERSION = 1;

/* --------------------------------------------------------------- renderer -- */

export interface RendererConfiguration {
  toneMapping: THREE.ToneMapping;
  /** Exposure enforced by the shared post-processing authority. */
  toneMappingExposure: number;
  outputColorSpace: THREE.ColorSpace;
  /** Highest device pixel ratio any case may use. */
  maxPixelRatio: number;
  shadowMapType: THREE.ShadowMapType;
  shadowAutoUpdate: boolean;
}

/**
 * Effective values, not new art direction. Both integrated cases already end up
 * with these values after the existing post-processing authority runs.
 */
export const DEFAULT_RENDERER_CONFIGURATION: RendererConfiguration = {
  toneMapping: THREE.NoToneMapping,
  toneMappingExposure: 1.08,
  outputColorSpace: THREE.SRGBColorSpace,
  maxPixelRatio: 1.5,
  shadowMapType: THREE.PCFShadowMap,
  shadowAutoUpdate: false,
};

export interface RendererCapabilities {
  maxAnisotropy: number;
  maxTextureSize: number;
  maxSamples: number;
  /** Renderer identification when the browser exposes it. */
  vendor: string;
  renderer: string;
}

export interface RendererLease {
  id: string;
  caseId: string;
  capabilities: RendererCapabilities;
  configuration: RendererConfiguration;
  frames: number;
  lastFrameMs: number;
}

function readCapabilities(gl: THREE.WebGLRenderer): RendererCapabilities {
  const context = gl.getContext() as WebGL2RenderingContext | null;
  let maxSamples = 0;
  if (context && typeof context.getInternalformatParameter === "function") {
    try {
      const supported = context.getInternalformatParameter(
        context.RENDERBUFFER,
        context.RGBA16F,
        context.SAMPLES,
      ) as Int32Array | null;
      maxSamples = Math.max(0, ...Array.from(supported ?? []));
    } catch {
      maxSamples = 0;
    }
  }
  const debug = context?.getExtension("WEBGL_debug_renderer_info");
  return {
    maxAnisotropy: Number(gl.capabilities?.getMaxAnisotropy?.() ?? 1),
    maxTextureSize: Number(gl.capabilities?.maxTextureSize ?? 0),
    maxSamples,
    vendor: debug ? String(context?.getParameter(debug.UNMASKED_VENDOR_WEBGL) ?? "") : "",
    renderer: debug ? String(context?.getParameter(debug.UNMASKED_RENDERER_WEBGL) ?? "") : "",
  };
}

/* ------------------------------------------------------------------ passes -- */

export type RenderStage =
  | "environment"
  | "shadow"
  | "reflection"
  | "refraction"
  | "scene"
  | "post"
  | "overlay";

const STAGE_ORDER: Record<RenderStage, number> = {
  environment: 0,
  shadow: 1,
  reflection: 2,
  refraction: 3,
  scene: 4,
  post: 5,
  overlay: 6,
};

export type PassExecution = "framework" | "local";

export interface RenderPassRegistration {
  id: string;
  caseId: string;
  stage: RenderStage;
  /** Pass ids that must run before this one. Missing dependencies are reported. */
  dependsOn?: readonly string[];
  /** Declared by the case (`case`) or by shared infrastructure (`shared`). */
  owner?: "shared" | "case";
  /**
   * `framework`: executed through `runPass`, which enforces order and one run
   * per frame. `local`: executed by its owner (a composer or R3F) under an
   * explicit contract; the framework records the declaration only.
   */
  execution?: PassExecution;
  /** A framework pass may be absent for a frame (for example no water view). */
  maySkip?: boolean;
  /** Free-form purpose shown in diagnostics. */
  purpose?: string;
}

export interface ResolvedPass {
  id: string;
  caseId: string;
  stage: RenderStage;
  order: number;
  owner: "shared" | "case";
  execution: PassExecution;
  maySkip: boolean;
  purpose?: string;
}

export interface RenderPassFrame {
  id: string;
  drawCalls: number;
  triangles: number;
  ms: number;
  /** True when the pass declared itself absent for this frame. */
  skipped?: boolean;
  reason?: string;
}

/* ---------------------------------------------------------------- targets -- */

export interface RenderTargetSpec {
  width: number;
  height: number;
  /** Bits per channel used by the colour attachment. */
  bytesPerChannel?: 2 | 4;
  depth?: boolean;
  samples?: number;
}

export interface RegisteredRenderTarget {
  id: string;
  caseId: string;
  kind: string;
  width: number;
  height: number;
  estimatedBytes: number;
  textureBytes: number;
  shared: boolean;
  refCount: number;
}

function estimateBytes(spec: RenderTargetSpec, refCount = 1): number {
  const channels = 4;
  const color = spec.width * spec.height * channels * (spec.bytesPerChannel ?? 2);
  const depth = spec.depth ? spec.width * spec.height * 4 : 0;
  const msaa = spec.samples && spec.samples > 1 ? color * spec.samples : 0;
  return (color + depth + msaa) * refCount;
}

/* --------------------------------------------------------------- profiles -- */

export interface CaseLightDescriptor {
  id: string;
  kind: "directional" | "hemisphere" | "ambient" | "spot" | "point";
  color?: string;
  intensity?: number;
  castsShadow?: boolean;
  shadowMapSize?: readonly [number, number];
}

/**
 * A case's rendering identity. Every field describes what the case already
 * authors; nothing here is a shared default that flattens cases together.
 */
export interface CaseRenderingProfile {
  caseId: string;
  label: string;
  /** Existing SharedPostProcessing preset. The profile never replaces it. */
  postPreset: string;
  /**
   * Post-processing and grading identity. Authored grade values stay in the
   * existing `POST_PROFILES` registry so there is no second source of colour
   * numbers; this records which preset owns them and the shared exposure.
   */
  post: {
    preset: string;
    gradingOwner: string;
    exposure: number;
    colorSpace: "srgb";
  };
  lighting: {
    key: CaseLightDescriptor;
    ambient?: CaseLightDescriptor[];
  };
  shadows: {
    type: "PCF" | "PCFSoft" | "Basic" | "VSM";
    autoUpdate: boolean;
    strategies: readonly string[];
  };
  fog: {
    kind: "linear" | "exp2" | "none";
    color: string;
    density?: number;
    near?: number;
    far?: number;
    dynamic?: string;
  };
  sky: {
    kind: "hdri" | "gradient" | "shader" | "color";
    description: string;
  };
  atmosphere?: {
    volumetricMist?: boolean;
    scattering?: boolean;
    notes?: string;
  };
  water?: {
    surfaceY: number;
    reflection: boolean;
    refraction: boolean;
    underwaterLens: boolean;
    notes?: string;
  };
  localEffects: readonly string[];
  notes: string;
}

/* ------------------------------------------------------------ diagnostics -- */

export interface RenderingFrameStats {
  drawCalls: number;
  triangles: number;
  programs: number;
  frameMs: number;
  passes: RenderPassFrame[];
  /** Render calls outside every declared pass. Must stay at zero in practice. */
  unattributed: { drawCalls: number; triangles: number };
}

export interface RenderingScheduleState {
  frameId: number;
  expected: string[];
  executed: string[];
  skipped: string[];
  compositeClaimed: boolean;
  /** Order or duplicate-execution violations, refused rather than reordered. */
  violations: string[];
}

export interface RenderingSnapshot {
  version: number;
  caseId: string | null;
  profile: CaseRenderingProfile | null;
  configuration: RendererConfiguration;
  capabilities: RendererCapabilities | null;
  rendererFrames: number;
  passes: ResolvedPass[];
  passProblems: string[];
  targets: RegisteredRenderTarget[];
  targetBytes: number;
  targetCount: number;
  /** Target factories that threw; nothing was left registered on failure. */
  targetFailures: number;
  schedule: RenderingScheduleState | null;
  /** The most recent frame only. */
  frame: RenderingFrameStats | null;
  /** Session totals, never mixed with the single-frame values. */
  totals: {
    frames: number;
    drawCalls: number;
    triangles: number;
    peakDrawCalls: number;
    peakTriangles: number;
    peakPrograms: number;
    /** Cumulative per-pass totals, kept apart from the session totals. */
    passes: Record<string, { drawCalls: number; triangles: number; ms: number; frames: number }>;
  };
  casesSeen: string[];
}

const ZERO_FRAME: RenderingFrameStats = {
  drawCalls: 0,
  triangles: 0,
  programs: 0,
  frameMs: 0,
  passes: [],
  unattributed: { drawCalls: 0, triangles: 0 },
};

/* --------------------------------------------------------------- framework -- */

export class RenderingFramework {
  readonly version = RENDERING_FRAMEWORK_VERSION;
  private configuration: RendererConfiguration = { ...DEFAULT_RENDERER_CONFIGURATION };
  private capabilities: RendererCapabilities | null = null;
  private renderers = new Map<string, RendererLease>();
  private activeCase: string | null = null;
  private profiles = new Map<string, CaseRenderingProfile>();
  private passes = new Map<string, RenderPassRegistration>();
  private targets = new Map<string, { target: THREE.WebGLRenderTarget; registration: RegisteredRenderTarget }>();
  private lastFrame: RenderingFrameStats | null = null;
  private totals = { frames: 0, drawCalls: 0, triangles: 0, peakDrawCalls: 0, peakTriangles: 0, peakPrograms: 0 };
  private passTotals = new Map<string, { drawCalls: number; triangles: number; ms: number; frames: number }>();
  private casesSeen = new Set<string>();
  private activeRendererId: string | null = null;
  private frameId = 0;
  private frameOpen = false;
  private compositeClaimed = false;
  private executed = new Set<string>();
  private skipped = new Set<string>();
  private violations: string[] = [];
  private passStack: string[] = [];
  private framePassCosts = new Map<string, RenderPassFrame>();
  private unattributed = { drawCalls: 0, triangles: 0 };
  private lastSchedule: RenderingScheduleState | null = null;
  private targetFailures = 0;
  private compositeExpected = true;

  /* --- renderer ---------------------------------------------------------- */

  attachRenderer(gl: THREE.WebGLRenderer, { id, caseId }: { id: string; caseId: string }): RendererLease {
    this.capabilities = readCapabilities(gl);
    const lease: RendererLease = {
      id,
      caseId,
      capabilities: this.capabilities,
      configuration: { ...this.configuration },
      frames: 0,
      lastFrameMs: 0,
    };
    this.renderers.set(id, lease);
    this.activeRendererId = id;
    this.enterCase(caseId);
    return lease;
  }

  detachRenderer(id: string): void {
    this.renderers.delete(id);
    if (this.activeRendererId === id) {
      const remaining = [...this.renderers.keys()];
      this.activeRendererId = remaining.length > 0 ? remaining[remaining.length - 1] : null;
    }
  }

  isActiveRenderer(id: string): boolean {
    return this.activeRendererId === null || this.activeRendererId === id;
  }

  getConfiguration(): RendererConfiguration {
    return { ...this.configuration };
  }

  /**
   * Apply the framework's renderer configuration. The values equal the ones the
   * existing post-processing authority already produced, so this changes no
   * pixels; it only makes the authority explicit and single-sourced.
   */
  applyRendererConfiguration(gl: THREE.WebGLRenderer): RendererConfiguration {
    gl.toneMapping = this.configuration.toneMapping;
    gl.toneMappingExposure = this.configuration.toneMappingExposure;
    gl.outputColorSpace = this.configuration.outputColorSpace;
    if (typeof window !== "undefined" && gl.setPixelRatio) {
      gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.configuration.maxPixelRatio));
    }
    if (gl.shadowMap && this.configuration.shadowMapType !== undefined) {
      gl.shadowMap.type = this.configuration.shadowMapType;
    }
    return this.getConfiguration();
  }

  getCapabilities(): RendererCapabilities | null {
    return this.capabilities ? { ...this.capabilities } : null;
  }

  /* --- case + profiles --------------------------------------------------- */

  enterCase(caseId: string): void {
    if (this.activeCase === caseId) return;
    this.activeCase = caseId;
    this.casesSeen.add(caseId);
  }

  get activeCaseId(): string | null {
    return this.activeCase;
  }

  registerProfile(profile: CaseRenderingProfile): void {
    this.profiles.set(profile.caseId, profile);
  }

  unregisterProfile(caseId: string): boolean {
    return this.profiles.delete(caseId);
  }

  getProfile(caseId: string | null = this.activeCase): CaseRenderingProfile | null {
    return caseId ? this.profiles.get(caseId) ?? null : null;
  }

  /* --- passes ------------------------------------------------------------ */

  registerPass(registration: RenderPassRegistration): void {
    this.passes.set(registration.id, { ...registration });
  }

  unregisterPass(id: string): boolean {
    return this.passes.delete(id);
  }

  unregisterOwner(caseId: string): number {
    let removed = 0;
    for (const [id, pass] of this.passes) {
      if (pass.caseId !== caseId) continue;
      this.passes.delete(id);
      removed += 1;
    }
    return removed;
  }

  /**
   * Resolve the declared graph into execution order: stage first, then declared
   * dependencies (stable insertion order breaks ties). A missing dependency or
   * a cycle is reported, never silently reordered.
   */
  resolvePasses(): { passes: ResolvedPass[]; problems: string[] } {
    const problems: string[] = [];
    const entries = [...this.passes.values()];
    const byId = new Map(entries.map((entry) => [entry.id, entry]));
    const sorted = entries
      .map((entry, index) => ({ entry, index }))
      .sort((a, b) => {
        const stage = STAGE_ORDER[a.entry.stage] - STAGE_ORDER[b.entry.stage];
        return stage !== 0 ? stage : a.index - b.index;
      })
      .map((item) => item.entry);

    const visiting = new Set<string>();
    const done = new Set<string>();
    const ordered: RenderPassRegistration[] = [];
    const visit = (entry: RenderPassRegistration) => {
      if (done.has(entry.id)) return;
      if (visiting.has(entry.id)) {
        problems.push(`pass cycle at ${entry.id}`);
        return;
      }
      visiting.add(entry.id);
      for (const dependency of entry.dependsOn ?? []) {
        const next = byId.get(dependency);
        if (!next) {
          problems.push(`pass ${entry.id} depends on missing ${dependency}`);
          continue;
        }
        visit(next);
      }
      visiting.delete(entry.id);
      done.add(entry.id);
      ordered.push(entry);
    };
    for (const entry of sorted) visit(entry);

    return {
      passes: ordered.map((entry, order) => ({
        id: entry.id,
        caseId: entry.caseId,
        stage: entry.stage,
        order,
        owner: entry.owner ?? "case",
        execution: entry.execution ?? "local",
        maySkip: entry.maySkip ?? false,
        purpose: entry.purpose,
      })),
      problems,
    };
  }

  /* --- render targets ---------------------------------------------------- */

  registerTarget(
    id: string,
    target: THREE.WebGLRenderTarget,
    { caseId, kind, spec, shared = false }: { caseId: string; kind: string; spec?: RenderTargetSpec; shared?: boolean },
  ): RegisteredRenderTarget {
    const resolved: RenderTargetSpec = spec ?? {
      width: target.width,
      height: target.height,
      bytesPerChannel: target.texture.type === THREE.HalfFloatType ? 2 : 4,
      depth: Boolean(target.depthBuffer),
      samples: target.samples ?? 0,
    };
    const registration: RegisteredRenderTarget = {
      id,
      caseId,
      kind,
      width: resolved.width,
      height: resolved.height,
      estimatedBytes: estimateBytes(resolved),
      textureBytes: resolved.width * resolved.height * 4 * (resolved.bytesPerChannel ?? 2),
      shared,
      refCount: 1,
    };
    this.targets.set(id, { target, registration });
    return { ...registration };
  }

  /**
   * Reuse a target with the same id and size, or register a new one. Callers
   * that hand in a factory keep ownership of the returned object; `release`
   * drops one reference and disposes only when no reference remains.
   */
  acquireTarget(
    id: string,
    spec: RenderTargetSpec,
    factory: () => THREE.WebGLRenderTarget,
    { caseId, kind, replaceOnResize = false }: { caseId: string; kind: string; replaceOnResize?: boolean },
  ): { target: THREE.WebGLRenderTarget; registration: RegisteredRenderTarget; reused: boolean } {
    const existing = this.targets.get(id);
    if (existing && existing.registration.width === spec.width && existing.registration.height === spec.height) {
      const registration = existing.registration;
      registration.refCount += 1;
      const perReference = estimateBytes(spec);
      registration.estimatedBytes = perReference * registration.refCount;
      registration.textureBytes = perReference;
      return { target: existing.target, registration: { ...registration }, reused: true };
    }
    if (existing) {
      if (existing.registration.refCount > 1 && !replaceOnResize) {
        this.targetFailures += 1;
        throw new Error(`cannot resize shared target ${id} while it has ${existing.registration.refCount} references`);
      }
      // Single-owner id (or an explicit replacement): drop every reference to
      // the old allocation, dispose it, and register the resized target.
      this.targets.delete(id);
      existing.target.dispose();
    }
    let target: THREE.WebGLRenderTarget;
    try {
      target = factory();
    } catch (error) {
      // Failed allocation leaves no half-registered entry behind.
      this.targetFailures += 1;
      throw error;
    }
    const registration = this.registerTarget(id, target, { caseId, kind, spec });
    return { target, registration, reused: false };
  }

  releaseTarget(id: string, { dispose = true }: { dispose?: boolean } = {}): boolean {
    const entry = this.targets.get(id);
    if (!entry) return false;
    entry.registration.refCount = Math.max(0, entry.registration.refCount - 1);
    if (entry.registration.refCount > 0) return false;
    this.targets.delete(id);
    if (dispose) entry.target.dispose();
    return true;
  }

  releaseCaseTargets(caseId: string): number {
    let released = 0;
    for (const id of [...this.targets.keys()]) {
      if (this.targets.get(id)?.registration.caseId !== caseId) continue;
      // Force release regardless of reference count: the owner is gone.
      const entry = this.targets.get(id);
      this.targets.delete(id);
      entry?.target.dispose();
      released += 1;
    }
    return released;
  }

  getTarget(id: string): THREE.WebGLRenderTarget | null {
    return this.targets.get(id)?.target ?? null;
  }

  /* --- frame accounting -------------------------------------------------- */

  /* --- frame orchestration ---------------------------------------------- */

  /**
   * Open a frame. The binding calls this before any case render work. A pass
   * that runs without an open frame opens one itself, so tooling and tests can
   * exercise the scheduler directly.
   */
  beginFrame(): void {
    this.frameId += 1;
    this.frameOpen = true;
    this.compositeClaimed = false;
    this.executed.clear();
    this.skipped.clear();
    this.violations = [];
    this.passStack = [];
    this.framePassCosts.clear();
    this.unattributed = { drawCalls: 0, triangles: 0 };
  }

  /**
   * Execute a framework-owned pass in its resolved position.
   *
   * The scheduler refuses, rather than silently reorders: an unknown pass, a
   * duplicate run, a run after a later pass, or a missing dependency. The call
   * returns false when the pass did not run.
   */
  runPass(id: string, fn: () => void): boolean {
    if (!this.frameOpen) this.beginFrame();
    const resolved = this.resolvePasses().passes;
    const pass = resolved.find((entry) => entry.id === id);
    if (!pass) {
      this.violations.push(`unknown pass ${id}`);
      return false;
    }
    if (pass.execution !== "framework") {
      this.violations.push(`pass ${id} is local and cannot be scheduled`);
      return false;
    }
    if (this.executed.has(id)) {
      this.violations.push(`pass ${id} executed twice in one frame`);
      return false;
    }
    for (const done of this.executed) {
      const doneOrder = resolved.find((entry) => entry.id === done)?.order ?? -1;
      if (doneOrder > pass.order) {
        this.violations.push(`pass ${id} ran after later pass ${done}`);
        return false;
      }
    }
    for (const dependency of this.passes.get(id)?.dependsOn ?? []) {
      const dependencyPass = resolved.find((entry) => entry.id === dependency);
      if (!dependencyPass) continue;
      if (
        dependencyPass.execution === "framework" &&
        !this.executed.has(dependency) &&
        !this.skipped.has(dependency)
      ) {
        this.violations.push(`pass ${id} ran before ${dependency}`);
        return false;
      }
    }
    this.executed.add(id);
    this.beginPass(id);
    try {
      fn();
    } finally {
      this.endPass(id);
    }
    return true;
  }

  /** Declare a framework pass absent for this frame (no water view, etc.). */
  skipPass(id: string, reason: string): void {
    if (!this.frameOpen) this.beginFrame();
    if (this.executed.has(id)) {
      this.violations.push(`pass ${id} was skipped after it executed`);
      return;
    }
    this.skipped.add(id);
    this.framePassCosts.set(id, { id, drawCalls: 0, triangles: 0, ms: 0, skipped: true, reason });
  }

  /** A mounted composer expects one composite claim per frame. */
  setCompositeExpected(expected: boolean): void {
    this.compositeExpected = expected;
  }

  /**
   * The local composite contract: R3F and the effect composer render the scene
   * and post effects from here. Calling this closes the pre-render window; a
   * required framework pass that has not run is a violation.
   */
  claimComposite(): boolean {
    if (!this.frameOpen) this.beginFrame();
    if (this.compositeClaimed) {
      this.violations.push("composite claimed twice in one frame");
      return false;
    }
    for (const pass of this.resolvePasses().passes) {
      if (this.activeCase !== null && pass.caseId !== this.activeCase) continue;
      const registration = this.passes.get(pass.id);
      if (
        registration?.execution === "framework" &&
        !registration.maySkip &&
        !this.executed.has(pass.id) &&
        !this.skipped.has(pass.id)
      ) {
        this.violations.push(`composite claimed before required pass ${pass.id}`);
      }
    }
    this.compositeClaimed = true;
    this.executed.add("composite");
    this.beginPass("composite");
    return true;
  }

  /** Begin attributing renderer calls to a pass (may nest inside runPass). */
  beginPass(id: string): void {
    this.passStack.push(id);
  }

  endPass(id: string): void {
    for (let index = this.passStack.length - 1; index >= 0; index -= 1) {
      if (this.passStack[index] !== id) continue;
      this.passStack.length = index;
      return;
    }
  }

  /**
   * Attribute one renderer.render call to the innermost active pass. A call
   * outside every pass is counted once in `unattributed`, never in a pass.
   */
  noteRenderCall(
    rendererId: string | null,
    drawCalls: number,
    triangles: number,
    ms: number,
  ): void {
    if (rendererId && !this.isActiveRenderer(rendererId)) return;
    const calls = Math.max(0, Number(drawCalls) || 0);
    const tris = Math.max(0, Number(triangles) || 0);
    const elapsed = Math.max(0, Number(ms) || 0);
    const id = this.passStack[this.passStack.length - 1] ?? "unattributed";
    if (id === "unattributed") {
      this.unattributed.drawCalls += calls;
      this.unattributed.triangles += tris;
      return;
    }
    const entry = this.framePassCosts.get(id) ?? { id, drawCalls: 0, triangles: 0, ms: 0 };
    entry.drawCalls += calls;
    entry.triangles += tris;
    entry.ms += elapsed;
    this.framePassCosts.set(id, entry);
    const total = this.passTotals.get(id) ?? { drawCalls: 0, triangles: 0, ms: 0, frames: 0 };
    total.drawCalls += calls;
    total.triangles += tris;
    total.ms += elapsed;
    this.passTotals.set(id, total);
  }

  /**
   * Complete a frame: verify the schedule, publish per-pass and total values.
   * Totals are read from the accumulated wrapper counters, so one render is
   * counted exactly once.
   */
  endFrame(
    frame: { drawCalls: number; triangles: number; programs: number; frameMs: number },
    rendererId?: string,
  ): void {
    if (this.frameOpen) {
      for (const pass of this.resolvePasses().passes) {
        if (this.activeCase !== null && pass.caseId !== this.activeCase) continue;
        const registration = this.passes.get(pass.id);
        if (
          registration?.execution === "framework" &&
          !registration.maySkip &&
          !this.executed.has(pass.id) &&
          !this.skipped.has(pass.id)
        ) {
          this.violations.push(`required pass ${pass.id} did not run`);
        }
      }
      if (this.compositeExpected && !this.compositeClaimed) {
        this.violations.push("frame ended before composite claim");
      }
    }
    this.endPass("composite");
    const passes = [...this.framePassCosts.values()].map((pass) => ({ ...pass }));
    for (const id of this.framePassCosts.keys()) {
      const total = this.passTotals.get(id);
      if (total) total.frames += 1;
    }
    const stats: RenderingFrameStats = {
      drawCalls: Math.max(0, Number(frame.drawCalls) || 0),
      triangles: Math.max(0, Number(frame.triangles) || 0),
      programs: Math.max(0, Number(frame.programs) || 0),
      frameMs: Math.max(0, Number(frame.frameMs) || 0),
      passes,
      unattributed: { ...this.unattributed },
    };
    this.lastFrame = stats;
    this.lastSchedule = {
      frameId: this.frameId,
      expected: this.resolvePasses()
        .passes.filter((pass) => this.activeCase === null || pass.caseId === this.activeCase)
        .map((pass) => pass.id),
      executed: [...this.executed],
      skipped: [...this.skipped],
      compositeClaimed: this.compositeClaimed,
      violations: [...this.violations],
    };
    this.frameOpen = false;
    this.passStack = [];
    this.framePassCosts.clear();
    this.totals.frames += 1;
    this.totals.drawCalls += stats.drawCalls;
    this.totals.triangles += stats.triangles;
    this.totals.peakDrawCalls = Math.max(this.totals.peakDrawCalls, stats.drawCalls);
    this.totals.peakTriangles = Math.max(this.totals.peakTriangles, stats.triangles);
    this.totals.peakPrograms = Math.max(this.totals.peakPrograms, stats.programs);
    const lease = rendererId ? this.renderers.get(rendererId) : undefined;
    if (lease) {
      lease.frames += 1;
      lease.lastFrameMs = stats.frameMs;
    }
  }

  /** Finalize without schedule checks (tooling and legacy tests). */
  noteFrame(
    frame: { drawCalls: number; triangles: number; programs: number; frameMs: number },
    rendererId?: string,
  ): void {
    this.endFrame(frame, rendererId);
  }

  /** Explicit per-pass report for a pass that cannot be bracketed in-frame. */
  notePassFrame(pass: RenderPassFrame): void {
    const existing = this.framePassCosts.get(pass.id) ?? {
      id: pass.id,
      drawCalls: 0,
      triangles: 0,
      ms: 0,
    };
    existing.drawCalls += pass.drawCalls;
    existing.triangles += pass.triangles;
    existing.ms += pass.ms;
    this.framePassCosts.set(pass.id, existing);
  }

  /* --- diagnostics ------------------------------------------------------- */

  snapshot(): RenderingSnapshot {
    const resolved = this.resolvePasses();
    const targets = [...this.targets.values()].map((entry) => ({ ...entry.registration }));
    const passTotals: Record<string, { drawCalls: number; triangles: number; ms: number; frames: number }> = {};
    for (const [id, total] of this.passTotals) passTotals[id] = { ...total };
    return {
      version: this.version,
      caseId: this.activeCase,
      profile: this.getProfile(),
      configuration: this.getConfiguration(),
      capabilities: this.getCapabilities(),
      rendererFrames: [...this.renderers.values()].reduce((sum, lease) => sum + lease.frames, 0),
      passes: resolved.passes,
      passProblems: resolved.problems,
      targets,
      targetBytes: targets.reduce((sum, target) => sum + target.estimatedBytes, 0),
      targetCount: targets.length,
      targetFailures: this.targetFailures,
      schedule: this.lastSchedule
        ? {
            ...this.lastSchedule,
            expected: [...this.lastSchedule.expected],
            executed: [...this.lastSchedule.executed],
            skipped: [...this.lastSchedule.skipped],
            violations: [...this.lastSchedule.violations],
          }
        : null,
      frame: this.lastFrame
        ? {
            ...this.lastFrame,
            passes: this.lastFrame.passes.map((pass) => ({ ...pass })),
            unattributed: { ...this.lastFrame.unattributed },
          }
        : null,
      totals: { ...this.totals, passes: passTotals },
      casesSeen: [...this.casesSeen],
    };
  }

  /** Test/tooling reset only. The game never calls this while rendering. */
  resetForTests(): void {
    for (const entry of this.targets.values()) entry.target.dispose();
    this.targets.clear();
    this.renderers.clear();
    this.profiles.clear();
    this.passes.clear();
    this.activeCase = null;
    this.capabilities = null;
    this.configuration = { ...DEFAULT_RENDERER_CONFIGURATION };
    this.lastFrame = null;
    this.lastSchedule = null;
    this.passTotals.clear();
    this.passStack = [];
    this.framePassCosts.clear();
    this.executed.clear();
    this.skipped.clear();
    this.violations = [];
    this.frameOpen = false;
    this.compositeClaimed = false;
    this.frameId = 0;
    this.activeRendererId = null;
    this.targetFailures = 0;
    this.compositeExpected = true;
    this.unattributed = { drawCalls: 0, triangles: 0 };
    this.totals = { frames: 0, drawCalls: 0, triangles: 0, peakDrawCalls: 0, peakTriangles: 0, peakPrograms: 0 };
    this.casesSeen.clear();
  }

  /** Publishes `window.__vpRendering` as a live view in development. */
  publishDiagnostics(): void {
    if (typeof window === "undefined") return;
    const enabled =
      process.env.NODE_ENV !== "production" ||
      new URLSearchParams(window.location.search).has("renderingDiagnostics");
    if (!enabled) return;
    const target = window as unknown as { __vpRendering?: unknown };
    const framework = this;
    target.__vpRendering = {
      get snapshot() {
        return framework.snapshot();
      },
      get caseId() {
        return framework.activeCaseId;
      },
      get profile() {
        return framework.getProfile();
      },
      get passes() {
        return framework.resolvePasses();
      },
      get targets() {
        return framework.snapshot().targets;
      },
      get frame() {
        return framework.snapshot().frame;
      },
      get totals() {
        return framework.snapshot().totals;
      },
      get schedule() {
        return framework.snapshot().schedule;
      },
      get configuration() {
        return framework.getConfiguration();
      },
    };
  }
}

/* -------------------------------------------------------------- singleton -- */

const SHARED_KEY = Symbol.for("vp.renderingFramework.v1");

type SharedSlot = { framework: RenderingFramework | null };

function sharedSlot(): SharedSlot {
  const holder = globalThis as unknown as Record<symbol, SharedSlot | undefined>;
  let slot = holder[SHARED_KEY];
  if (!slot) {
    slot = { framework: null };
    holder[SHARED_KEY] = slot;
  }
  return slot;
}

export function getRenderingFramework(): RenderingFramework {
  const slot = sharedSlot();
  if (!slot.framework) slot.framework = new RenderingFramework();
  return slot.framework;
}

export function resetRenderingFrameworkForTests(): void {
  const slot = sharedSlot();
  slot.framework?.resetForTests();
  slot.framework = null;
}
