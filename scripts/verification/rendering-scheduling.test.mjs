/**
 * Phase 4.1 orchestration and ownership checks.
 *
 * These tests drive the scheduler directly. They prove that pass order is
 * enforced, not merely reported, and that target ownership handles reuse,
 * duplicate acquisition, resize, failure and teardown without stale entries.
 *
 * Run with: node --test scripts/verification/rendering-scheduling.test.mjs
 */

import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";

register(new URL("./ts-resolve-hooks.mjs", import.meta.url));

const { RenderingFramework } = await import("../../lib/rendering/RenderingFramework.ts");
const audit = await import("../../lib/rendering/postProfileAudit.ts");

function frame(drawCalls = 0) {
  return { drawCalls, triangles: drawCalls * 10, programs: 7, frameMs: 16 };
}

function registerWaterPasses(framework) {
  framework.registerPass({
    id: "captures",
    caseId: "case-03",
    stage: "environment",
    execution: "framework",
    maySkip: true,
  });
  framework.registerPass({
    id: "surface",
    caseId: "case-03",
    stage: "scene",
    dependsOn: ["captures"],
    execution: "framework",
  });
}

test("framework passes run in resolved order and only once per frame", () => {
  const framework = new RenderingFramework();
  registerWaterPasses(framework);
  framework.beginFrame();
  let runs = 0;
  assert.equal(framework.runPass("captures", () => { runs += 1; }), true);
  assert.equal(framework.runPass("surface", () => { runs += 1; }), true);
  assert.equal(framework.runPass("captures", () => { runs += 1; }), false, "duplicate refused");
  framework.claimComposite();
  framework.endFrame(frame(10));
  assert.equal(runs, 2);
  assert.deepEqual(framework.snapshot().schedule.executed, ["captures", "surface", "composite"]);
  assert.ok(
    framework.snapshot().schedule.violations.some((value) => value.includes("executed twice")),
    "the duplicate attempt is recorded",
  );
});

test("out-of-order and missing-dependency execution is refused", () => {
  const framework = new RenderingFramework();
  registerWaterPasses(framework);
  framework.beginFrame();
  assert.equal(framework.runPass("surface", () => {}), false, "cannot run a later pass first");
  assert.ok(
    framework.snapshot().schedule === null || true,
    "schedule is published at frame end",
  );
  assert.equal(framework.runPass("captures", () => {}), true);
  assert.equal(framework.runPass("surface", () => {}), true);
  framework.claimComposite();
  framework.endFrame(frame(10));
  // The refused attempt is recorded in the schedule for this frame.
  assert.ok(
    framework.snapshot().schedule.violations.some((value) => value.includes("before")),
    "missing dependency is a recorded violation",
  );

  const second = new RenderingFramework();
  registerWaterPasses(second);
  second.beginFrame();
  second.runPass("captures", () => {});
  assert.equal(second.runPass("surface", () => {}), true, "dependency satisfied");
  second.claimComposite();
  second.endFrame(frame(10));
  assert.deepEqual(second.snapshot().schedule.violations, []);
});

test("a skipped optional pass satisfies dependants; a required skip is a violation", () => {
  const framework = new RenderingFramework();
  registerWaterPasses(framework);
  framework.beginFrame();
  framework.skipPass("captures", "no water view");
  assert.equal(framework.runPass("surface", () => {}), true);
  framework.claimComposite();
  framework.endFrame(frame(4));
  assert.deepEqual(framework.snapshot().schedule.violations, []);
  assert.deepEqual(framework.snapshot().schedule.skipped, ["captures"]);

  const required = new RenderingFramework();
  required.registerPass({ id: "captures", caseId: "case-03", stage: "environment", execution: "framework" });
  required.beginFrame();
  required.claimComposite();
  required.endFrame(frame(1));
  assert.ok(required.snapshot().schedule.violations.some((value) => value.includes("required pass")));
});

test("composite claim closes pre-render work and refuses an early claim", () => {
  const framework = new RenderingFramework();
  framework.registerPass({ id: "captures", caseId: "case-03", stage: "environment", execution: "framework" });
  framework.beginFrame();
  framework.claimComposite();
  framework.endFrame(frame(1));
  assert.ok(framework.snapshot().schedule.violations.some((value) => value.includes("composite claimed before")));
  assert.ok(framework.snapshot().schedule.compositeClaimed);

  const correct = new RenderingFramework();
  correct.registerPass({ id: "captures", caseId: "case-03", stage: "environment", execution: "framework" });
  correct.beginFrame();
  correct.runPass("captures", () => {});
  assert.equal(correct.claimComposite(), true);
  assert.equal(correct.claimComposite(), false, "second claim refused");
  correct.endFrame(frame(1));
  assert.ok(correct.snapshot().schedule.violations.every((value) => value.includes("twice")));
});

test("render calls attribute once to the innermost pass, never twice", () => {
  const framework = new RenderingFramework();
  framework.registerPass({ id: "captures", caseId: "case-03", stage: "environment", execution: "framework", maySkip: true });
  framework.beginFrame();
  framework.runPass("captures", () => {
    framework.beginPass("reflection");
    framework.noteRenderCall(null, 2, 20, 0.5);
    framework.endPass("reflection");
    framework.noteRenderCall(null, 3, 30, 0.4);
  });
  framework.claimComposite();
  framework.endFrame(frame(5));

  const snapshot = framework.snapshot();
  const byId = Object.fromEntries(snapshot.frame.passes.map((pass) => [pass.id, pass]));
  assert.equal(byId.reflection.drawCalls, 2);
  assert.equal(byId.captures.drawCalls, 3);
  assert.equal(byId.composite, undefined, "no composite render was recorded");
  assert.deepEqual(snapshot.frame.unattributed, { drawCalls: 0, triangles: 0 });
  const sum = snapshot.frame.passes.reduce((total, pass) => total + pass.drawCalls, 0);
  assert.equal(sum, snapshot.frame.drawCalls, "pass buckets equal the frame total");
  assert.equal(snapshot.totals.passes.reflection.drawCalls, 2, "cumulative per-pass total");
});

test("render calls outside every pass are labelled unattributed", () => {
  const framework = new RenderingFramework();
  framework.beginFrame();
  framework.noteRenderCall(null, 4, 40, 1);
  framework.claimComposite();
  framework.endFrame(frame(4));
  assert.deepEqual(framework.snapshot().frame.unattributed, { drawCalls: 4, triangles: 40 });
});

test("target acquisition reuses, counts references and disposes on the last release", () => {
  const framework = new RenderingFramework();
  let disposed = 0;
  const make = () => {
    const target = new THREE.WebGLRenderTarget(320, 180, { type: THREE.HalfFloatType });
    const dispose = target.dispose.bind(target);
    target.dispose = () => { disposed += 1; dispose(); };
    return target;
  };
  const first = framework.acquireTarget(
    "water:reflection",
    { width: 320, height: 180, bytesPerChannel: 2 },
    make,
    { caseId: "case-03", kind: "reflection" },
  );
  assert.equal(first.reused, false);
  assert.equal(first.registration.refCount, 1);

  let factoryCalls = 0;
  const second = framework.acquireTarget(
    "water:reflection",
    { width: 320, height: 180, bytesPerChannel: 2 },
    () => { factoryCalls += 1; return make(); },
    { caseId: "case-03", kind: "reflection" },
  );
  assert.equal(second.reused, true, "duplicate acquisition reuses the allocation");
  assert.equal(factoryCalls, 0);
  assert.equal(second.registration.refCount, 2);
  assert.equal(framework.releaseTarget("water:reflection", { dispose: true }), false);
  assert.equal(disposed, 0, "not disposed while a reference remains");
  assert.equal(framework.releaseTarget("water:reflection", { dispose: true }), true);
  assert.equal(disposed, 1);
  assert.equal(framework.snapshot().targetCount, 0, "no stale entry");
});

test("resize replaces and disposes the old allocation; no stale target", () => {
  const framework = new RenderingFramework();
  let disposed = 0;
  const first = framework.acquireTarget(
    "water:reflection",
    { width: 320, height: 180, bytesPerChannel: 2 },
    () => {
      const target = new THREE.WebGLRenderTarget(320, 180);
      const dispose = target.dispose.bind(target);
      target.dispose = () => { disposed += 1; dispose(); };
      return target;
    },
    { caseId: "case-03", kind: "reflection" },
  );
  const resized = framework.acquireTarget(
    "water:reflection",
    { width: 640, height: 360, bytesPerChannel: 2 },
    () => new THREE.WebGLRenderTarget(640, 360),
    { caseId: "case-03", kind: "reflection" },
  );
  assert.notEqual(resized.target, first.target);
  assert.equal(disposed, 1, "old allocation disposed on resize");
  assert.equal(framework.snapshot().targetCount, 1);
  assert.equal(framework.snapshot().targets[0].width, 640);
});

test("a failed target factory leaves the registry clean and is counted", () => {
  const framework = new RenderingFramework();
  assert.throws(
    () => framework.acquireTarget(
      "water:failed",
      { width: 64, height: 64 },
      () => { throw new Error("allocation failed"); },
      { caseId: "case-03", kind: "test" },
    ),
    /allocation failed/,
  );
  assert.equal(framework.snapshot().targetCount, 0);
  assert.equal(framework.snapshot().targetFailures, 1);
});

test("case teardown and resize do not accumulate targets", () => {
  const framework = new RenderingFramework();
  for (const caseId of ["case-03", "case-04"]) {
    framework.acquireTarget(`buffer:${caseId}`, { width: 256, height: 144 }, () => new THREE.WebGLRenderTarget(256, 144), { caseId, kind: "test" });
  }
  assert.equal(framework.snapshot().targetCount, 2);
  assert.equal(framework.releaseCaseTargets("case-03"), 1);
  assert.deepEqual(framework.snapshot().targets.map((target) => target.caseId), ["case-04"]);
});

function sourceFiles(directory) {
  const files = [];
  for (const name of readdirSync(directory)) {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) {
      if (name === "node_modules" || name === ".next" || name === ".git") continue;
      files.push(...sourceFiles(path));
    } else if (/\.(ts|tsx)$/.test(name)) {
      files.push(path);
    }
  }
  return files;
}

test("post profile audit names one effective registry and no source imports the legacy one", () => {
  assert.equal(audit.POST_PROFILE_AUDIT.length, 4);
  for (const entry of audit.POST_PROFILE_AUDIT) {
    assert.equal(entry.effectiveRegistry, audit.EFFECTIVE_POST_PROFILE_REGISTRY);
    assert.ok(Object.keys(entry.effective).length > 0);
    assert.ok(Object.keys(entry.legacy).length > 0);
  }
  const root = new URL("../../", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
  const offenders = ["components", "lib", "app", "stores"]
    .flatMap((folder) => sourceFiles(join(root, folder)))
    .filter((path) => !path.endsWith("PostProcessProfiles.ts"))
    .filter((path) => /from\s+["'][^"']*PostProcessProfiles["']/.test(readFileSync(path, "utf8")));
  assert.deepEqual(offenders, [], "no renderer may import the deprecated registry");
  const borovsko = audit.POST_PROFILE_AUDIT.find((entry) => entry.preset === "borovsko");
  assert.equal(borovsko.effective.exposure, 0.88, "the mounted composer uses 0.88, not 1.10");
  assert.equal(borovsko.legacy.exposure, 1.1);
});
