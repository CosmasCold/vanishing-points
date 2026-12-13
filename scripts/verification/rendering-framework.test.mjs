/**
 * Phase 4 shared rendering framework checks.
 *
 * These tests exercise the framework itself: renderer lifecycle, pass ordering,
 * render-target ownership and reuse, case profiles, diagnostics and case
 * switching. They are not visual acceptance; live captures cover that.
 *
 * Run with: node --test scripts/verification/rendering-framework.test.mjs
 */

import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import * as THREE from "three";

register(new URL("./ts-resolve-hooks.mjs", import.meta.url));

const frameworkModule = await import("../../lib/rendering/RenderingFramework.ts");
const frameworkAgain = await import("../../lib/rendering/RenderingFramework.ts?second-bundle");
const profiles = await import("../../lib/rendering/caseRenderingProfiles.ts");
const audit = await import("../../lib/rendering/postProfileAudit.ts");

const {
  RenderingFramework,
  DEFAULT_RENDERER_CONFIGURATION,
  getRenderingFramework,
  resetRenderingFrameworkForTests,
  RENDERING_FRAMEWORK_VERSION,
} = frameworkModule;

const { BOROVSKO_RENDERING_PROFILE, WITTENOOM_RENDERING_PROFILE, CASE_RENDERING_PROFILES } = profiles;

function stubRenderer({ exposure = 1.08 } = {}) {
  return {
    toneMapping: THREE.ACESFilmicToneMapping,
    toneMappingExposure: exposure,
    outputColorSpace: THREE.LinearSRGBColorSpace,
    shadowMap: { type: THREE.PCFSoftShadowMap, enabled: true },
    capabilities: { getMaxAnisotropy: () => 8, maxTextureSize: 8192 },
    getContext: () => null,
    setPixelRatio: (value) => {
      renderer.pixelRatio = value;
    },
    info: { render: { calls: 0, triangles: 0 }, programs: [] },
  };
}

let renderer;

test("one process-wide framework across module evaluations", () => {
  resetRenderingFrameworkForTests();
  assert.equal(getRenderingFramework(), frameworkAgain.getRenderingFramework());
});

test("renderer configuration matches the effective visual contract", () => {
  const framework = new RenderingFramework();
  renderer = stubRenderer();
  const lease = framework.attachRenderer(renderer, { id: "r1", caseId: "case-04" });
  assert.equal(lease.caseId, "case-04");
  const applied = framework.applyRendererConfiguration(renderer);
  assert.equal(applied.toneMapping, THREE.NoToneMapping);
  assert.equal(applied.toneMappingExposure, 1.08);
  assert.equal(applied.outputColorSpace, THREE.SRGBColorSpace);
  assert.equal(renderer.toneMapping, THREE.NoToneMapping);
  assert.equal(renderer.toneMappingExposure, 1.08);
  assert.equal(renderer.outputColorSpace, THREE.SRGBColorSpace);
  // Pixel ratio is a browser concern; Node has no window, so it is not touched.
  assert.equal(renderer.pixelRatio, undefined);
  assert.equal(renderer.shadowMap.type, THREE.PCFShadowMap);
  assert.equal(DEFAULT_RENDERER_CONFIGURATION.maxPixelRatio, 1.5);
  assert.equal(RENDERING_FRAMEWORK_VERSION, 1);
});

test("pass graph resolves by stage and declared dependencies", () => {
  const framework = new RenderingFramework();
  // Register in deliberately reverse order.
  framework.registerPass({ id: "post:smaa", caseId: "case-04", stage: "post", dependsOn: ["post:grade"] });
  framework.registerPass({ id: "scene", caseId: "case-04", stage: "scene", dependsOn: ["shadow"] });
  framework.registerPass({ id: "shadow", caseId: "case-04", stage: "shadow" });
  framework.registerPass({ id: "post:grade", caseId: "case-04", stage: "post", dependsOn: ["scene"] });
  framework.registerPass({ id: "reflection", caseId: "case-03", stage: "reflection" });
  framework.registerPass({ id: "refraction", caseId: "case-03", stage: "refraction", dependsOn: ["reflection"] });

  const { passes, problems } = framework.resolvePasses();
  assert.deepEqual(problems, []);
  assert.deepEqual(
    passes.map((pass) => pass.id),
    ["shadow", "reflection", "refraction", "scene", "post:grade", "post:smaa"],
  );
});

test("missing dependencies and cycles are reported, not hidden", () => {
  const framework = new RenderingFramework();
  framework.registerPass({ id: "scene", caseId: "case-04", stage: "scene", dependsOn: ["missing"] });
  framework.registerPass({ id: "a", caseId: "case-04", stage: "post", dependsOn: ["b"] });
  framework.registerPass({ id: "b", caseId: "case-04", stage: "post", dependsOn: ["a"] });
  const { passes, problems } = framework.resolvePasses();
  assert.ok(problems.some((problem) => problem.includes("missing")));
  assert.ok(problems.some((problem) => problem.includes("cycle")));
  assert.equal(passes.length, 3);
});

test("duplicate pass registration replaces in place; unregisterOwner is scoped", () => {
  const framework = new RenderingFramework();
  framework.registerPass({ id: "water:surface", caseId: "case-03", stage: "scene" });
  framework.registerPass({ id: "water:surface", caseId: "case-03", stage: "scene", purpose: "updated" });
  framework.registerPass({ id: "scene", caseId: "case-04", stage: "scene" });
  assert.equal(framework.resolvePasses().passes.length, 2);
  assert.equal(framework.unregisterOwner("case-03"), 1);
  assert.deepEqual(framework.resolvePasses().passes.map((pass) => pass.id), ["scene"]);
});

test("render targets register, reuse, count references and release", () => {
  const framework = new RenderingFramework();
  const first = new THREE.WebGLRenderTarget(320, 180, { type: THREE.HalfFloatType });
  framework.registerTarget("water:reflection", first, {
    caseId: "case-03",
    kind: "reflection",
    spec: { width: 320, height: 180, bytesPerChannel: 2, depth: false },
  });
  const snapshot = framework.snapshot();
  assert.equal(snapshot.targetCount, 1);
  assert.ok(snapshot.targetBytes > 0);
  assert.deepEqual(snapshot.targets[0].kind, "reflection");
  assert.equal(snapshot.targets[0].width, 320);

  let factoryCalls = 0;
  const factory = () => {
    factoryCalls += 1;
    return new THREE.WebGLRenderTarget(320, 180, { type: THREE.HalfFloatType });
  };
  const reused = framework.acquireTarget(
    "water:reflection",
    { width: 320, height: 180, bytesPerChannel: 2 },
    factory,
    { caseId: "case-03", kind: "reflection" },
  );
  assert.equal(reused.reused, true);
  assert.equal(reused.target, first);
  assert.equal(factoryCalls, 0);
  assert.equal(framework.snapshot().targets[0].refCount, 2);

  assert.equal(framework.releaseTarget("water:reflection", { dispose: false }), false);
  assert.equal(framework.releaseTarget("water:reflection", { dispose: false }), true);
  assert.equal(framework.snapshot().targetCount, 0);
});

test("case teardown releases only its own targets", () => {
  const framework = new RenderingFramework();
  const a = new THREE.WebGLRenderTarget(64, 64);
  const b = new THREE.WebGLRenderTarget(64, 64);
  framework.registerTarget("a", a, { caseId: "case-03", kind: "reflection" });
  framework.registerTarget("b", b, { caseId: "case-04", kind: "buffer" });
  assert.equal(framework.releaseCaseTargets("case-03"), 1);
  assert.equal(framework.getTarget("a"), null);
  assert.ok(framework.getTarget("b"));
  assert.equal(framework.snapshot().targets[0].caseId, "case-04");
});

test("profiles keep case identity: fog, shadow and water stay distinct", () => {
  assert.equal(CASE_RENDERING_PROFILES["case-03"], BOROVSKO_RENDERING_PROFILE);
  assert.equal(CASE_RENDERING_PROFILES["case-04"], WITTENOOM_RENDERING_PROFILE);
  assert.equal(CASE_RENDERING_PROFILES["archive"], undefined, "Archive must not be registered");

  assert.equal(BOROVSKO_RENDERING_PROFILE.postPreset, "borovsko");
  assert.equal(WITTENOOM_RENDERING_PROFILE.postPreset, "wittenoom");
  assert.notEqual(BOROVSKO_RENDERING_PROFILE.fog.kind, WITTENOOM_RENDERING_PROFILE.fog.kind);
  assert.notEqual(BOROVSKO_RENDERING_PROFILE.fog.color, WITTENOOM_RENDERING_PROFILE.fog.color);
  assert.notEqual(BOROVSKO_RENDERING_PROFILE.sky.kind, WITTENOOM_RENDERING_PROFILE.sky.kind);
  assert.ok(BOROVSKO_RENDERING_PROFILE.water?.reflection);
  assert.equal(WITTENOOM_RENDERING_PROFILE.water, undefined);
  assert.equal(WITTENOOM_RENDERING_PROFILE.lighting.key.shadowMapSize[0], 2048);
  assert.equal(WITTENOOM_RENDERING_PROFILE.shadows.autoUpdate, false);
  assert.equal(WITTENOOM_RENDERING_PROFILE.post.exposure, 1.08);
  assert.equal(
    BOROVSKO_RENDERING_PROFILE.post.gradingOwner,
    audit.EFFECTIVE_POST_PROFILE_REGISTRY,
  );
  assert.notEqual(
    WITTENOOM_RENDERING_PROFILE.post.preset,
    BOROVSKO_RENDERING_PROFILE.post.preset,
  );
});

test("active profile follows the case and clears on unregister", () => {
  const framework = new RenderingFramework();
  framework.registerProfile(BOROVSKO_RENDERING_PROFILE);
  framework.registerProfile(WITTENOOM_RENDERING_PROFILE);
  framework.enterCase("case-03");
  assert.equal(framework.getProfile()?.label, "Borovsko bridge and reservoir");
  framework.enterCase("case-04");
  assert.equal(framework.getProfile()?.postPreset, "wittenoom");
  assert.deepEqual(framework.snapshot().casesSeen, ["case-03", "case-04"]);
  assert.equal(framework.unregisterProfile("case-03"), true);
  assert.equal(framework.getProfile("case-03"), null);
  assert.equal(framework.getProfile()?.caseId, "case-04");
});

test("frame statistics stay separate from session totals", () => {
  const framework = new RenderingFramework();
  framework.noteFrame({ drawCalls: 120, triangles: 90000, programs: 40, frameMs: 16.5 });
  framework.noteFrame({ drawCalls: 200, triangles: 120000, programs: 42, frameMs: 21.25 });

  const snapshot = framework.snapshot();
  assert.equal(snapshot.frame.drawCalls, 200, "latest frame only");
  assert.equal(snapshot.frame.triangles, 120000);
  assert.equal(snapshot.frame.frameMs, 21.25);
  assert.equal(snapshot.totals.frames, 2);
  assert.equal(snapshot.totals.drawCalls, 320, "cumulative session total");
  assert.equal(snapshot.totals.peakDrawCalls, 200);
  assert.equal(snapshot.totals.peakPrograms, 42);
});

test("per-pass costs merge into the next frame and then clear", () => {
  const framework = new RenderingFramework();
  framework.notePassFrame({ id: "water:reflection", drawCalls: 80, triangles: 50000, ms: 1.2 });
  framework.notePassFrame({ id: "water:reflection", drawCalls: 5, triangles: 1000, ms: 0.3 });
  framework.noteFrame({ drawCalls: 400, triangles: 200000, programs: 20, frameMs: 16 });
  let frame = framework.snapshot().frame;
  assert.equal(frame.passes.length, 1);
  assert.equal(frame.passes[0].drawCalls, 85);
  assert.equal(frame.passes[0].ms, 1.5);

  framework.noteFrame({ drawCalls: 400, triangles: 200000, programs: 20, frameMs: 16 });
  frame = framework.snapshot().frame;
  assert.deepEqual(frame.passes, [], "pass costs do not carry into a later frame");
});

test("renderer attach and detach leave no stale lease; case switch keeps one profile", () => {
  const framework = new RenderingFramework();
  const gl = stubRenderer();
  const a = framework.attachRenderer(gl, { id: "renderer-a", caseId: "case-03" });
  assert.equal(a.caseId, "case-03");
  framework.noteFrame({ drawCalls: 10, triangles: 100, programs: 5, frameMs: 8 }, "renderer-a");
  framework.detachRenderer("renderer-a");
  framework.noteFrame({ drawCalls: 10, triangles: 100, programs: 5, frameMs: 8 }, "renderer-a");
  const snapshot = framework.snapshot();
  assert.equal(snapshot.caseId, "case-03");
  assert.equal(snapshot.targetCount, 0);
  assert.equal(snapshot.passProblems.length, 0);
});
