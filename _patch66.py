from pathlib import Path
p = Path('scripts/verification/verify-phase6.1-live.mjs')
t = p.read_text('utf-8')

old_start = t.index('const readStore = async () => {')
old_end = t.index('async function acquireLock()')
old_block = t[old_start:old_end]
new_block = '''// Read persisted state in-page and return only small fields. Returning the
// whole persisted JSON string through evaluate_script can be truncated by
// the MCP output limit, which made OBSERVED evidence read back as UNKNOWN
// even though the in-game disabled state proved it was recorded.
async function storeSnapshot(id) {
  const idJson = JSON.stringify(id);
  return ev(`() => {
    const raw = localStorage.getItem("vanishing-points-investigation") || "{}";
    let s = {};
    try { s = JSON.parse(raw); } catch { s = {}; }
    const root = s.state ?? s;
    const evs = root.events || [];
    const target = ${""}PLACEHOLDER;
    return {
      state: root.evidence?.[target]?.epistemicState ?? "UNKNOWN",
      observed: evs.filter((e) => e.type === "EVIDENCE_OBSERVED" && e.targetId === target).length,
      total: evs.filter((e) => e.targetId === target).length,
    };
  }`.replace("PLACEHOLDER", idJson), "store-" + id);
}
async function evidence(id) {
  const snap = await storeSnapshot(id);
  return snap?.state ?? "UNKNOWN";
}
async function observedEvents(id) {
  const snap = await storeSnapshot(id);
  return snap?.observed ?? 0;
}
async function totalEvents(id) {
  const snap = await storeSnapshot(id);
  return snap?.total ?? 0;
}

'''
# simpler: build without placeholder trick
new_block = new_block.replace('const target = ${""}PLACEHOLDER;', 'const target = ' + '__ID_JSON__;')
new_block = 'async function storeSnapshot(id) {\n  const idJson = JSON.stringify(id);\n  const src = `() => {\n    const raw = localStorage.getItem("vanishing-points-investigation") || "{}";\n    let s = {};\n    try { s = JSON.parse(raw); } catch { s = {}; }\n    const root = s.state ?? s;\n    const evs = root.events || [];\n    const target = ${idJson};\n    return {\n      state: root.evidence?.[target]?.epistemicState ?? "UNKNOWN",\n      observed: evs.filter((e) => e.type === "EVIDENCE_OBSERVED" && e.targetId === target).length,\n      total: evs.filter((e) => e.targetId === target).length,\n    };\n  }`;\n  return ev(src, "store-" + id);\n}\nasync function evidence(id) {\n  const snap = await storeSnapshot(id);\n  return snap?.state ?? "UNKNOWN";\n}\nasync function observedEvents(id) {\n  const snap = await storeSnapshot(id);\n  return snap?.observed ?? 0;\n}\nasync function totalEvents(id) {\n  const snap = await storeSnapshot(id);\n  return snap?.total ?? 0;\n}\n\n'
t = t[:old_start] + new_block + t[old_end:]

# Acquire lock after lamp climb, before pitch sweep
old = """  await climb();
  await sleep(800);
  let lampFocus = null;"""
new = """  await climb();
  await sleep(800);
  await acquireLock();
  await sleep(400);
  let lampFocus = null;"""
assert old in t, 'climb lock'
t = t.replace(old, new, 1)

# Re-acquire before lamp E if lock lost during teleports
old2 = """  await key("KeyE");
  await sleep(900);
  const lampModal"""
new2 = """  await acquireLock();
  await sleep(400);
  lampFocus = await ev(`() => window.__stElmoCameraControls.getCurrentInteractable?.() ?? null`);
  await key("KeyE");
  await sleep(900);
  const lampModal"""
assert old2 in t, 'lamp E lock'
t = t.replace(old2, new2, 1)

p.write_text(t, 'utf-8')
print('patched')
