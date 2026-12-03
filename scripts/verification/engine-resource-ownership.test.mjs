import './resolve-ts.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { clear, peek, preload } from 'suspend-react';

const lifecycle = await import('../../lib/engine/engineLifecycle.ts');
const cache = await import('../../lib/sharedTextureCache.ts');

test('repeated temporary renders preserve logical viewport at high pixel ratio', () => {
  const viewport = new THREE.Vector4(0, 0, 1024, 768);
  const scissor = viewport.clone();
  const renderer = {
    shadowMap: { enabled: true }, autoClear: true,
    getRenderTarget: () => null, getActiveCubeFace: () => 0, getActiveMipmapLevel: () => 0,
    getClearColor: color => color.set(0), getClearAlpha: () => 1,
    getViewport: target => target.copy(viewport), getScissor: target => target.copy(scissor),
    getScissorTest: () => false,
    setViewport: value => viewport.copy(value), setScissor: value => scissor.copy(value),
    setScissorTest: () => {}, setClearColor: () => {}, setRenderTarget: () => {},
    getContext: () => ({ VIEWPORT: 1, SCISSOR_BOX: 2, getParameter: () => new Int32Array([0, 0, viewport.z * 1.5, viewport.w * 1.5]) }),
  };
  const scene = new THREE.Scene();
  for (let i = 0; i < 30; i++) lifecycle.withRendererState(renderer, scene, () => {});
  assert.deepEqual(viewport.toArray(), [0, 0, 1024, 768]);
  assert.deepEqual(scissor.toArray(), [0, 0, 1024, 768]);
});

function sharedTexture(key) {
  const texture = new THREE.Texture();
  texture.userData = {
    isSharedTexture: true,
    sharedTextureKey: key,
  };
  return texture;
}

test('useGLTF.preload submits into the loader cache without returning readiness', async () => {
  const key = { test: 'preload-is-submission-only' };
  let loaderCalls = 0;
  const submission = preload(
    async () => {
      loaderCalls += 1;
      return 'parsed-asset';
    },
    [key],
  );

  assert.equal(
    submission,
    undefined,
    'preload returns undefined; awaiting it would be a fake readiness signal',
  );
  assert.equal(peek([key]), undefined, 'the asset is not parsed when submission returns');

  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(loaderCalls, 1, 'the loader runs once');
  assert.equal(peek([key]), 'parsed-asset', 'parsing completes later, asynchronously');
  clear([key]);
});

test('shared texture reference counting survives repeated transitions', () => {
  const key = 'engine-test-texture-acquire-release';
  const texture = sharedTexture(key);

  for (let transition = 0; transition < 3; transition++) {
    cache.retainSharedTexture(texture);
    assert.equal(cache.getSharedTextureRefCount(texture), 1);
    assert.equal(
      cache.releaseSharedTexture(texture),
      true,
      'the only owner disposes its texture',
    );
    assert.equal(cache.getSharedTextureRefCount(texture), 0);
    // A repeated release has no owner to decrement and must never dispose.
    assert.equal(cache.releaseSharedTexture(texture), false);
  }
});

test('shared ownership is not released while another owner still holds it', () => {
  const key = 'engine-test-texture-shared';
  const texture = sharedTexture(key);
  cache.retainSharedTexture(texture);
  cache.retainSharedTexture(texture);
  assert.equal(cache.getSharedTextureRefCount(texture), 2);
  assert.equal(cache.releaseSharedTexture(texture), false);
  assert.equal(cache.getSharedTextureRefCount(texture), 1);
  assert.equal(cache.releaseSharedTexture(texture), true);
  assert.equal(cache.getSharedTextureRefCount(texture), 0);
});

test('releases are deferred across a transition and flushed when it ends', () => {
  const key = 'engine-test-texture-deferred';
  const texture = sharedTexture(key);

  cache.retainSharedTexture(texture);
  lifecycle.beginEnvironmentTransition();
  assert.equal(
    cache.releaseSharedTexture(texture),
    false,
    'reaching zero mid-transition keeps the texture for the incoming environment',
  );

  cache.flushDeferredSharedTextureReleases();
  assert.equal(
    cache.getSharedTextureRefCount(texture),
    0,
    'a flush mid-transition does not free deferred resources',
  );

  lifecycle.endEnvironmentTransition();
  cache.flushDeferredSharedTextureReleases();
  assert.equal(cache.getSharedTextureRefCount(texture), 0);
  // The entry is gone, so a later release cannot double free.
  assert.equal(cache.releaseSharedTexture(texture), false);
});

test('environment asset leases are only released by their last owner', () => {
  const path = '/objects/engine-test/door.glb';
  lifecycle.retainEnvironmentAsset('archive', path);
  assert.equal(lifecycle.isEnvironmentAssetLeased(path), true);
  lifecycle.retainEnvironmentAsset('case-01', path);
  assert.equal(lifecycle.getEnvironmentAssetLeaseCount(path), 2);

  lifecycle.releaseEnvironmentAsset('archive', path);
  assert.equal(
    lifecycle.isEnvironmentAssetLeased(path),
    true,
    'the departing environment cannot clear an asset the incoming one still uses',
  );
  assert.equal(lifecycle.getEnvironmentAssetLeaseCount(path), 1);
  lifecycle.releaseEnvironmentAsset('case-01', path);
  assert.equal(lifecycle.isEnvironmentAssetLeased(path), false);
  assert.equal(lifecycle.getEnvironmentAssetLeaseCount(path), 0);
});

test('a new generation supersedes and abandons the previous renderer', () => {
  const renderer = /** @type {THREE.WebGLRenderer} */ ({});
  const first = lifecycle.beginEnvironmentGeneration('archive-generation-test');
  lifecycle.registerEnvironmentRenderer(first, renderer);
  assert.equal(lifecycle.isEnvironmentGenerationCurrent(first), true);
  assert.equal(lifecycle.isRendererOwnedBy(first, renderer), true);
  assert.equal(lifecycle.isRendererAbandoned(renderer), false);

  const second = lifecycle.beginEnvironmentGeneration('archive-generation-test');
  assert.equal(
    lifecycle.isEnvironmentGenerationCurrent(first),
    false,
    'the abandoned generation can no longer publish readiness',
  );
  assert.equal(lifecycle.isEnvironmentGenerationCurrent(second), true);

  lifecycle.releaseEnvironmentRenderer(first, renderer);
  assert.equal(
    lifecycle.isRendererAbandoned(renderer),
    true,
    'the retired generation no longer owns the renderer',
  );

  lifecycle.retireEnvironmentGeneration(second);
  assert.equal(lifecycle.isEnvironmentGenerationCurrent(second), false);
});

test('immutable static transforms require an explicit author marker', () => {
  const authored = new THREE.Group();
  const child = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  authored.add(child);
  assert.equal(
    lifecycle.isImmutableStaticTransform(child),
    false,
    'absence of a dynamic flag is not evidence that geometry is static',
  );
  lifecycle.markImmutableStaticTransform(authored);
  assert.equal(lifecycle.isImmutableStaticTransform(child), true);
});
