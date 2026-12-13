import pathlib
p = pathlib.Path('scripts/verification/verify-phase6.1-live.mjs')
t = p.read_text(encoding='utf-8')
def rep(old,new,label):
    global t
    if old not in t:
        print('MISS',label); return
    t=t.replace(old,new,1); print('ok',label)

rep("""async function evidence(id) {
  const s = await readStore();
  const obj = s.state?.[id] ?? s?.[id] ?? {};
  return obj.state ?? "UNKNOWN";
}""",
"""async function evidence(id) {
  const s = await readStore();
  const root = s.state ?? s;
  const obj = root.evidence?.[id] ?? root[id] ?? {};
  return obj.epistemicState ?? obj.state ?? "UNKNOWN";
}
async function storeEvents(s) {
  const root = s.state ?? s;
  return root.events || [];
}""", "evidence reader")

rep("""async function observedEvents(id) {
  const s = await readStore();
  return (s.events || []).filter((e) => e.type === "EVIDENCE_OBSERVED" && e.targetId === id).length;
}""",
"""async function observedEvents(id) {
  const s = await readStore();
  return (await storeEvents(s)).filter((e) => e.type === "EVIDENCE_OBSERVED" && e.targetId === id).length;
}""", "observedEvents")

rep("""async function totalEvents(id) {
  const s = await readStore(); return (s.events || []).filter((e) => e.targetId === id || e.targetId === id).length ?? 0;
}""",
"""async function totalEvents(id) {
  const s = await readStore();
  return (await storeEvents(s)).filter((e) => e.targetId === id).length;
}""", "totalEvents")

# record click check must use actual result, not unconditional
rep("""  check("RECORD OBSERVATION clicked", true, "manual-envelope-passed");""",
"""  // result verified below by persisted state; button click issued next""", "remove fake check")

rep("""  await ev(`(() => {
    const btns = [...document.querySelectorAll("button")];
    const r = btns.find(b => /RECORD/.test(b.textContent || "") && !b.disabled);
    r?.click();
    return r != null;
  })()`);""",
"""  const recordClicked = await ev(`() => {
    const btns = [...document.querySelectorAll("button")];
    const r = btns.find(b => /RECORD/.test(b.textContent || "") && !b.disabled);
    if (r) r.click();
    return r != null;
  }`);
  check("RECORD OBSERVATION button clicked", recordClicked === true, { clicked: recordClicked });""", "record click check")

# hooks serialization: return booleans only
rep("""  const hooks = await ev(`(() => ({
    hasInteract: typeof window.__stElmoInteract === "function" || window.__stElmoInteract,
    hasTeleport: typeof window.__stElmoTeleport === "function" || window.__stElmoTeleport,
  }))`);""",
"""  const hooks = await ev(`() => ({
    hasInteract: typeof window.__stElmoInteract === "function",
    hasTeleport: typeof window.__stElmoTeleport === "function",
  })`);""", "hooks bool")

p.write_text(t,encoding='utf-8')
print('done')
