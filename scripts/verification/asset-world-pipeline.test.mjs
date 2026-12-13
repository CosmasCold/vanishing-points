/**
 * Phase 5 asset lifecycle and world-definition checks.
 *
 * These tests drive the infrastructure directly: loading, cache reuse, retries,
 * leases, eviction, memory totals, world switching, definition validation and
 * real file/GLB checks for the two integrated worlds.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { resolve } from "node:path";

register(new URL("./ts-resolve-hooks.mjs", import.meta.url));

const { AssetLifecycle } = await import("../../lib/assets/AssetLifecycle.ts");
const { parseGlb, validateAssets } = await import("../../lib/assets/assetValidation.ts");
const { validateWorldDefinition } = await import("../../lib/world/WorldDefinition.ts");
const { estimateObjectMemory } = await import("../../lib/framework/AssetManager.ts");
const { createBorovskoWorld } = await import("../../components/case03/borovskoWorld.ts");
const { createWittenoomWorld } = await import("../../components/case04/wittenoomWorld.ts");
const { createNodeAssetFs } = await import("./asset-validation-fs.mjs");
const THREE = await import("three");

const root = resolve(new URL("../../", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const realFs = createNodeAssetFs(root);
const worlds = [createBorovskoWorld(), createWittenoomWorld()];

function descriptor(overrides = {}) {
  return {
    id: "test:asset",
    kind: "texture",
    url: "/textures/test.png",
    scope: "world",
    worldId: "case-03",
    required: true,
    ...overrides,
  };
}

function memoryFs(files) {
  return {
    publicPath: (url) => url,
    exists: (path) => files.has(path),
    size: (path) => files.get(path)?.length ?? 0,
    readBinary: (path) => new Uint8Array(files.get(path) ?? []),
    readText: (path) => new TextDecoder().decode(files.get(path) ?? []),
  };
}

function glbWith(json) {
  const jsonBytes = new TextEncoder().encode(JSON.stringify(json));
  const padded = new Uint8Array(Math.ceil(jsonBytes.length / 4) * 4).fill(0x20);
  padded.set(jsonBytes);
  const total = 12 + 8 + padded.length;
  const bytes = new Uint8Array(total);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, total, true);
  view.setUint32(12, padded.length, true);
  view.setUint32(16, 0x4e4f534a, true);
  bytes.set(padded, 20);
  return bytes;
}

test("asset registration rejects conflicting owners and duplicate URLs", () => {
  const lifecycle = new AssetLifecycle();
  lifecycle.register(descriptor());
  lifecycle.register(descriptor());
  assert.equal(lifecycle.snapshot().registered, 1, "same id is idempotent");
  assert.throws(
    () => lifecycle.register(descriptor({ worldId: "case-04" })),
    /already owned by case-03/,
  );
  assert.throws(
    () => lifecycle.register(descriptor({ id: "test:other" })),
    /registered twice in case-03/,
  );
});

test("concurrent and repeated loads reuse one result", async () => {
  const lifecycle = new AssetLifecycle();
  let calls = 0;
  lifecycle.register(descriptor(), async () => {
    calls += 1;
    return { value: { ok: true }, bytes: 1024 };
  });
  const [a, b] = await Promise.all([lifecycle.load("test:asset"), lifecycle.load("test:asset")]);
  const c = await lifecycle.load("test:asset");
  assert.equal(calls, 1);
  assert.equal(a, b);
  assert.equal(c, a);
  const snapshot = lifecycle.snapshot();
  assert.equal(snapshot.ready, 1);
  assert.equal(snapshot.cacheHits >= 2, true);
  assert.equal(snapshot.bytes, 1024);
});

test("failed loads retry and then report a failure", async () => {
  const lifecycle = new AssetLifecycle({ maxAttempts: 3 });
  let attempts = 0;
  lifecycle.register(descriptor(), async () => {
    attempts += 1;
    if (attempts < 3) throw new Error("network down");
    return { value: "texture" };
  });
  assert.equal(await lifecycle.load("test:asset"), "texture");
  assert.equal(attempts, 3);
  assert.equal(lifecycle.snapshot().retries, 2);

  const failing = new AssetLifecycle({ maxAttempts: 2 });
  failing.register(descriptor(), async () => {
    throw new Error("bad file");
  });
  await assert.rejects(() => failing.load("test:asset"), /bad file/);
  const snapshot = failing.snapshot();
  assert.equal(snapshot.failed, 1);
  assert.equal(snapshot.failures[0].message, "bad file");
  assert.equal(snapshot.failures[0].attempts, 2);
});

test("retry clears a failure and loads again", async () => {
  const lifecycle = new AssetLifecycle({ maxAttempts: 1 });
  let fail = true;
  lifecycle.register(descriptor(), async () => {
    if (fail) throw new Error("first");
    return { value: 42 };
  });
  await assert.rejects(() => lifecycle.load("test:asset"));
  fail = false;
  assert.equal(await lifecycle.retry("test:asset"), 42);
  assert.equal(lifecycle.snapshot().failed, 0);
});

test("leases are idempotent per owner and dispose at the last release", () => {
  const lifecycle = new AssetLifecycle();
  let disposed = 0;
  lifecycle.register(
    descriptor(),
    async () => ({ value: "texture" }),
    () => {
      disposed += 1;
    },
  );
  return lifecycle.load("test:asset").then(() => {
    lifecycle.acquire("test:asset", "section:a");
    lifecycle.acquire("test:asset", "section:a");
    lifecycle.acquire("test:asset", "section:b");
    assert.equal(lifecycle.snapshot().leases, 2);
    assert.equal(lifecycle.release("test:asset", "section:a"), false);
    assert.equal(disposed, 0);
    assert.equal(lifecycle.release("test:asset", "section:a"), false, "unknown lease is ignored");
    assert.equal(lifecycle.release("test:asset", "section:b"), true);
    assert.equal(disposed, 1);
  });
});

test("eviction is refused while leased and clears bytes when allowed", async () => {
  const lifecycle = new AssetLifecycle();
  lifecycle.register(descriptor({ bytes: 2048 }), async () => ({ value: "texture" }));
  await lifecycle.load("test:asset");
  lifecycle.acquire("test:asset", "owner");
  assert.equal(lifecycle.evict("test:asset"), false);
  lifecycle.release("test:asset", "owner");
  assert.equal(lifecycle.evict("test:asset"), true);
  assert.equal(lifecycle.get("test:asset").state, "evicted");
  assert.equal(lifecycle.snapshot().bytes, 0);
});

test("world switching evicts only unleased inactive world assets", async () => {
  const lifecycle = new AssetLifecycle();
  lifecycle.register(descriptor({ id: "a", url: "/a.png", worldId: "case-03" }), async () => ({ value: 1 }));
  lifecycle.register(descriptor({ id: "b", url: "/b.png", worldId: "case-04" }), async () => ({ value: 2 }));
  lifecycle.register(descriptor({ id: "g", url: "/g.png", worldId: "global", scope: "global" }), async () => ({ value: 3 }));
  await lifecycle.load("a");
  await lifecycle.load("b");
  await lifecycle.load("g");
  lifecycle.acquire("b", "keep");
  lifecycle.activateWorld("case-04");
  const evicted = lifecycle.evictInactiveWorlds();
  assert.equal(evicted, 1, "only inactive, unleased case-03 asset");
  assert.equal(lifecycle.get("a").state, "evicted");
  assert.equal(lifecycle.get("b").state, "ready");
  assert.equal(lifecycle.get("g").state, "ready");
});

test("observed values and failures do not fetch a second time", async () => {
  const lifecycle = new AssetLifecycle();
  lifecycle.register(descriptor({ kind: "gltf", url: "/x.glb" }));
  lifecycle.observe("test:asset", { scene: true }, 4096);
  const snapshot = lifecycle.snapshot();
  assert.equal(snapshot.ready, 1);
  assert.equal(snapshot.bytes, 4096);
  assert.equal(snapshot.loads, 0);

  const failing = new AssetLifecycle();
  failing.register(descriptor());
  failing.observeFailure("test:asset", new Error("parse error"));
  assert.equal(failing.snapshot().failed, 1);
  assert.equal(failing.snapshot().failures[0].message, "parse error");
});

test("memory accounting separates worlds and counts leases", async () => {
  const lifecycle = new AssetLifecycle();
  lifecycle.register(descriptor({ id: "a", url: "/a.png", worldId: "case-03", bytes: 100 }), async () => ({ value: 1 }));
  lifecycle.register(descriptor({ id: "b", url: "/b.png", worldId: "case-04", bytes: 200 }), async () => ({ value: 2 }));
  await lifecycle.load("a");
  await lifecycle.load("b");
  lifecycle.acquire("a", "one");
  lifecycle.acquire("a", "two");
  const snapshot = lifecycle.snapshot();
  assert.equal(snapshot.bytes, 300);
  assert.equal(snapshot.byWorld["case-03"].bytes, 100);
  assert.equal(snapshot.byWorld["case-04"].bytes, 200);
  assert.equal(snapshot.leases, 2);
});

test("both integrated world definitions have no errors", () => {
  for (const world of worlds) {
    const issues = validateWorldDefinition(world.definition);
    assert.deepEqual(
      issues.filter((issue) => issue.severity === "error"),
      [],
      `${world.definition.identity.id}: ${JSON.stringify(issues)}`,
    );
  }
});

test("section declarations match the existing streaming counts", () => {
  const borovsko = worlds[0].definition;
  assert.equal(borovsko.streaming.length, 25);
  assert.equal(borovsko.streaming.filter((section) => section.kind === "terrain").length, 15);
  assert.equal(borovsko.streaming.filter((section) => section.kind === "vegetation").length, 9);
  assert.equal(borovsko.streaming.filter((section) => section.critical).length, 2);
  const wittenoom = worlds[1].definition;
  assert.ok(wittenoom.streaming.length >= 18);
  assert.ok(wittenoom.streaming.some((section) => section.kind === "shared" && section.critical));
  for (const section of wittenoom.streaming.filter((item) => item.kind === "vegetation")) {
    assert.deepEqual(section.dependsOn, ["case-04:shared"]);
  }
});

test("survey contract references real structures, roads and entrances", () => {
  const wittenoom = worlds[1].definition;
  const structureIds = new Set(wittenoom.structures.map((structure) => structure.id));
  const roadIds = new Set(wittenoom.roads.map((road) => road.id));
  const entranceIds = new Set(wittenoom.entrances.map((entrance) => entrance.id));
  for (const id of wittenoom.survey.buildings) assert.ok(structureIds.has(id), id);
  for (const id of wittenoom.survey.roads) assert.ok(roadIds.has(id), id);
  for (const id of wittenoom.survey.entrances) assert.ok(entranceIds.has(id), id);
  assert.ok(wittenoom.survey.landmarks.length >= 7);
  assert.ok(wittenoom.survey.restricted.length >= 1);
  assert.ok(wittenoom.survey.floors.length >= 1);
});

test("validation passes for every real asset in both worlds", () => {
  for (const world of worlds) {
    const report = validateAssets(world.assets, realFs);
    assert.equal(
      report.errors,
      0,
      report.issues.map((issue) => `${issue.worldId} ${issue.assetId} ${issue.message}`).join("\n"),
    );
  }
  assert.ok(worlds[0].assets.length >= 30);
  assert.ok(worlds[0].assets.some((asset) => asset.scope === "global"));
});

test("validation catches missing files, duplicates, wrong extensions and LOD gaps", () => {
  const fs = memoryFs(new Map([["/a.png", new Uint8Array([1])]]));
  const report = validateAssets(
    [
      descriptor({ id: "ok", url: "/a.png" }),
      descriptor({ id: "missing", url: "/missing.png" }),
      descriptor({ id: "missing", url: "/missing.png" }),
      descriptor({ id: "wrong", url: "/a.png" }),
      descriptor({ id: "wrong-kind", url: "/a.glb" }),
      descriptor({ id: "lod:high", url: "/a.png", derivedFrom: "tree", lod: "high" }),
    ],
    fs,
  );
  const codes = report.issues.map((issue) => issue.code);
  assert.ok(codes.includes("asset.file.missing"));
  assert.ok(codes.includes("asset.id.duplicate"));
  assert.ok(codes.includes("asset.url.duplicate"));
  assert.ok(codes.includes("asset.extension.mismatch"));
  assert.ok(codes.includes("asset.lod.incomplete"));
});

test("GLB validation checks magic, chunk and material indices", () => {
  const badMagic = new Uint8Array(24);
  assert.ok("error" in parseGlb(badMagic));

  const valid = glbWith({
    asset: { version: "2.0" },
    scenes: [{ nodes: [] }],
    meshes: [{ primitives: [{ attributes: {}, material: 0 }] }],
    materials: [{ name: "stone" }],
  });
  const good = parseGlb(valid);
  assert.ok("json" in good);
  const fs = memoryFs(new Map([["/model.glb", valid]]));
  const report = validateAssets(
    [descriptor({ id: "model", kind: "gltf", url: "/model.glb" })],
    fs,
  );
  assert.equal(report.errors, 0);

  const invalid = glbWith({
    asset: { version: "2.0" },
    scenes: [{}],
    meshes: [{ primitives: [{ attributes: {}, material: 4 }] }],
    materials: [{ name: "stone" }],
  });
  const badReport = validateAssets(
    [descriptor({ id: "model", kind: "gltf", url: "/model.glb" })],
    memoryFs(new Map([["/model.glb", invalid]])),
  );
  assert.ok(badReport.issues.some((issue) => issue.code === "glb.material.invalid"));
});

test("world validation catches duplicate ids, broken dependencies and survey references", () => {
  const definition = worlds[1].definition;
  const broken = structuredClone(definition);
  broken.structures[0].id = broken.roads[0].id;
  broken.streaming[0].dependsOn = ["case-04:does-not-exist"];
  broken.structures[0].size = [9, 0, 9];
  broken.survey.buildings.push("case-04:structure:missing");
  const issues = validateWorldDefinition(broken);
  const codes = issues.map((issue) => issue.code);
  assert.ok(codes.includes("id.duplicate"));
  assert.ok(codes.includes("section.dependency.missing"));
  assert.ok(codes.includes("structure.height.zero"));
  assert.ok(codes.includes("survey.building.missing"));
});

test("object memory estimate counts shared geometry and textures once", () => {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const texture = new THREE.Texture();
  texture.image = { width: 64, height: 64 };
  const material = new THREE.MeshBasicMaterial({ map: texture });
  const rootObject = new THREE.Group();
  for (let index = 0; index < 3; index += 1) {
    rootObject.add(new THREE.Mesh(geometry, material));
  }
  const estimate = estimateObjectMemory(rootObject);
  assert.equal(estimate.meshes, 3);
  assert.equal(estimate.geometries, 1);
  assert.equal(estimate.textures, 1);
  assert.equal(estimate.materials, 1);
  assert.ok(estimate.bytes > 0);
});
