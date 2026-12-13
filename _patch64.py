from pathlib import Path
p = Path('scripts/verification/verify-phase6.1-live.mjs')
lines = p.read_text('utf-8').splitlines(keepends=True)

# Locate second climb block (starts with comment line for stairs after first)
climb_starts = [i for i,l in enumerate(lines) if 'const climb = async' in l]
print('climb starts', climb_starts)
if len(climb_starts) >= 2:
    second = climb_starts[1]
    # block starts 1 line before (comment) and ends at line containing 'await climb();' plus following sleep(800);
    start = second - 1  # comment line
    # find await climb(); after start
    end = None
    for i in range(second, len(lines)):
        if 'await climb();' in lines[i]:
            end = i + 2  # include await sleep(800);
            break
    print('replace', start, end)
    replacement = """  await ev(`() => { window.__stElmoInteract("keeper-house-front-door"); return true; }`);
  await waitFor(`window.__stElmoSubScene === "keeper-house-interior"`, 30000);
  await waitFor(`() => { const c = window.__stElmoCameraControls; const n = c?.getCounts?.().interactables ?? 0; return n > 0; }`, 30000, "keeper-bundle");
  await sleep(1200);
  await acquireLock();

"""
    lines[start:end] = [replacement]
    p.write_text(''.join(lines), 'utf-8')
    print('patched climb')
else:
    print('no duplicate')

# fix managerFocused undefined hook
t = p.read_text('utf-8')
old = """  const falkFocus = await ev(`(() => {
    const im = window.__vpSharedInteractionManager;
    return {
      prompt: document.querySelector('[data-testid="falkenruh-focus-prompt"]')?.textContent ?? null,
      cameraFocused: window.__falkenruhCamera?.getFocusedTargetId?.() ?? null,
      managerFocused: im?.getFocusedTargetId?.() ?? null,
    };
  })()`);"""
new = """  const falkFocus = await ev(`() => ({
      prompt: document.querySelector('[data-testid="falkenruh-focus-prompt"]')?.textContent ?? null,
      cameraFocused: window.__falkenruhCamera?.getFocusedTargetId?.() ?? null,
    })`);"""
if old in t:
    t = t.replace(old, new, 1); print('ok managerFocused')
else:
    print('MISS managerFocused')

# Remove second refreshScene/acquireLock that preceded duplicate climb if present before keeper code
# The block before second climb had refreshScene + acquireLock + comment; replacement kept keeper; ensure no stray duplicate comment remains
t = t.replace("""  await ev(`() => { window.__stElmoCameraControls.refreshScene?.(); return true; }`);
  await acquireLock();
  // Climb lantern stairs""", """  // Climb lantern stairs""", 1) if t.count('const climb')==1 else t

p.write_text(t, 'utf-8')
print('done climbs=', t.count('const climb'))
