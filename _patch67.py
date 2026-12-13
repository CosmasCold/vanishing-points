from pathlib import Path
p = Path('scripts/verification/verify-phase6.1-live.mjs')
t = p.read_text('utf-8')

# --- E-04 aim loop: reset to fixed proven stance every attempt, refresh scene, diagnostics ---
old_start = t.index('  await ev(`(() => { window.__stElmoCameraControls.teleport(-2.4, 2.28, -0.49, 1.571, 0); return true; })()`);')
old_end = t.index('  check("E-04 prerequisite')
new_block = '''  await ev(`() => { window.__stElmoCameraControls.refreshScene?.(); return true; }`);
  await sleep(400);
  const keeperState = await ev(`() => ({ sub: window.__stElmoSubScene ?? null, counts: window.__stElmoCameraControls?.getCounts?.() ?? null })`);
  check("keeper-house interior mounted for E-04", keeperState?.sub === "keeper-house-interior" && (keeperState?.counts?.interactables ?? 0) > 0, keeperState);
  await ev(`() => { window.__stElmoCameraControls.teleport(-2.4, 2.28, -0.49, 1.571, 0); return true; }`);
  await sleep(1000);
  let e04Focus = null;
  let e04Diag = null;
  for (const pitch of [-0.527, -0.45, -0.49, -0.55, -0.6, -0.65, -0.7, -0.8, -0.4]) {
    // Reset to the fixed proven stance each attempt; locomotion settle had
    // drifted the camera Y in earlier runs and lost the raycast.
    await ev(`() => {
      const c = window.__stElmoCameraControls;
      c.teleport(-2.4, 2.28, -0.49, 1.571, ${pitch});
      return true;
    }`);
    await sleep(600);
    e04Focus = await ev(`() => window.__stElmoCameraControls.getCurrentInteractable?.() ?? null`);
    e04Diag = await ev(`() => ({ cur: window.__stElmoCameraControls?.getCurrentInteractable?.() ?? null, pos: window.__stElmoCameraControls?.getCameraPosition?.() ?? null, counts: window.__stElmoCameraControls?.getCounts?.() ?? null, sub: window.__stElmoSubScene ?? null })`);
    if (e04Focus === "case-01-field-observation") break;
    const nowHit = await ev(`() => { try { return window.__stElmoCameraControls?.checkInteractableNow?.()?.nextTarget ?? null; } catch { return null; } }`);
    if (nowHit === "case-01-field-observation") { e04Focus = nowHit; break; }
  }
  console.log("E04_DIAG", JSON.stringify(e04Diag));
'''
t = t[:old_start] + new_block + t[old_end:]

# --- before E-04 E-press: ensure lock + focus still present ---
old = '''  await screenshot("stelmo-modal-e04");
  check("screenshot: St Elmo E-04 modal", true);

  await key("KeyE");'''
new = '''  await screenshot("stelmo-modal-e04");
  check("screenshot: St Elmo E-04 modal", true);

  await acquireLock();
  await sleep(400);
  e04Focus = await ev(`() => window.__stElmoCameraControls?.getCurrentInteractable?.() ?? null`);
  if (e04Focus !== "case-01-field-observation") {
    await ev(`() => { window.__stElmoCameraControls.teleport(-2.4, 2.28, -0.49, 1.571, -0.527); return true; }`);
    await sleep(600);
    e04Focus = await ev(`() => window.__stElmoCameraControls?.getCurrentInteractable?.() ?? null`);
    console.log("E04_REFOCUS", e04Focus);
  }
  await key("KeyE");'''
assert old in t
t = t.replace(old, new, 1)

# --- final hook/W section: wait for hooks, guard controls, section independence ---
old2_start = t.index('  // leave persisted OBSERVED evidence in place')
old2_end = t.index('  note({ t: "done"')
new_final = '''  // leave persisted OBSERVED evidence in place as reload-persistence evidence
  try {
    await waitFor(`!!window.__stElmoCameraControls`, 60000, "final-controls");
    await waitFor(`typeof window.__stElmoTeleport === "function"`, 60000, "final-teleport-hook");
    const hooks = await ev(`() => ({
      hasInteract: typeof window.__stElmoInteract === "function",
      hasTeleport: typeof window.__stElmoTeleport === "function",
      hasControls: !!window.__stElmoCameraControls,
    })`);
    check("existing St Elmo automation hooks present", hooks?.hasInteract && hooks?.hasTeleport, hooks);
    const testInteract = await ev(`() => { window.__stElmoInteract?.("st-elmo:test-interact"); return true; }`);
    await sleep(600);
    const testModal = await ev(`() => !!document.querySelector('[role="dialog"]')`);
    check("st-elmo:test-interact hook opens examination", testModal, { hook: testInteract, modal: testModal });
    await screenshot("stelmo-hook-modal");
    check("screenshot: St Elmo hook-opened modal", true);

    await ev(`() => { const c = document.querySelector('[aria-label="Close document"]'); c?.click(); return !!c; }`);
    await sleep(500);
    await acquireLock();
    await sleep(400);
    const beforeW = await ev(`() => window.__stElmoCameraControls?.getPosition?.() ?? null`);
    // Hold W via both synthetic key events, then release.
    await ev(`() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "w", code: "KeyW", bubbles: true, cancelable: true })); return true; }`);
    await sleep(900);
    const afterW = await ev(`() => window.__stElmoCameraControls?.getPosition?.() ?? null`);
    await ev(`() => { window.dispatchEvent(new KeyboardEvent("keyup", { key: "w", code: "KeyW", bubbles: true, cancelable: true })); return true; }`);
    const moved = beforeW != null && afterW != null ? Math.hypot((afterW.x ?? 0) - (beforeW.x ?? 0), (afterW.y ?? 0) - (beforeW.y ?? 0), (afterW.z ?? 0) - (beforeW.z ?? 0)) : 0;
    check("W movement displaces player", moved > 0.5, { before: beforeW, after: afterW, moved });
  } catch (err) {
    check("final St Elmo hook/movement section", false, String(err).slice(0, 300));
  }

'''
t = t[:old2_start] + new_final + t[old2_end:]
p.write_text(t, 'utf-8')
print('patched')
