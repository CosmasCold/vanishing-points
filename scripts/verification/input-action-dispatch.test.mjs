import './resolve-ts.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

const { inputManager } = await import('../../lib/input/InputManager.ts');

test('flashlight actions respect context, focus, modifiers, repeat and unsubscription', () => {
  const previous = globalThis.document;
  let modal = false, calls = 0, prevented = 0;
  globalThis.document = { querySelector: () => modal ? {} : null };
  const unsubscribe = inputManager.subscribeAction('flashlight', () => calls++);
  const key = (extra = {}) => inputManager.onKeyDown({ code: 'KeyF', target: null, preventDefault: () => prevented++, ...extra });
  try {
    inputManager.setContext('EXPLORATION');
    key();
    key({ repeat: true }); key({ ctrlKey: true }); key({ target: { tagName: 'INPUT' } });
    modal = true; key(); modal = false;
    inputManager.setContext('SURVEY'); key();
    assert.equal(calls, 1);
    assert.equal(prevented, 1);
    unsubscribe(); inputManager.setContext('EXPLORATION'); key();
    assert.equal(calls, 1);
  } finally {
    unsubscribe(); inputManager.setContext('LOADING');
    if (previous === undefined) delete globalThis.document; else globalThis.document = previous;
  }
});
