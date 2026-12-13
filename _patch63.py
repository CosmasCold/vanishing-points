import pathlib
p=pathlib.Path('scripts/verification/verify-phase6.1-live.mjs')
t=p.read_text(encoding='utf-8')
def rep(old,new,label):
    global t
    if old not in t: print('MISS',label)
    else: t=t.replace(old,new,1); print('ok',label)

rep("  const s = await readStore(); return (s.events || []).filter((e) => e.targetId === id).length;",
    "  const s = await readStore(); return (await storeEvents(s)).filter((e) => e.targetId === id).length;", "totalEvents2")

rep('  check("RECORD OBSERVATION button clicked"',
    '  void recordBtn; check("RECORD OBSERVATION button clicked"', "unused guard")

# ensure record click result asserted after click: insert check after sleep(300) following recordBtn
rep("""  await sleep(300);
  const e201Record = await evidence("E-201");""",
"""  await sleep(300);
  check("RECORD OBSERVATION button clicked", recordBtn === true, { clicked: recordBtn });
  const e201Record = await evidence("E-201");""", "record assert")

# remove misleading dispatchFocused on never-exposed manager
rep("""  await ev(`(() => { window.__vpSharedInteractionManager?.dispatchFocused?.({ targetId: "anchor-admission-registry" }); return true; })()`);
  await sleep(300);""",
"""  await sleep(300);""", "remove dispatchFocused")

# E-04 unblocked before modal is wrong (button only exists in modal); replace with store-based prereq check
rep("""  const e04Unblocked = await ev(`(() => {
    const btns = [...document.querySelectorAll("button")];
    const r = btns.find(b => /RECORD FIELD OBSERVATION/.test(b.textContent || ""));
    return { present: r != null, disabled: r ? r.disabled : null };
  })()`);
  check("E-04 unblocked after E-03 (record enabled)", e04Unblocked?.present === true && e04Unblocked?.disabled === false, e04Unblocked);""",
"""  check("E-04 prerequisite E-03 OBSERVED before E-04 examination", (await evidence("E-03")) === "OBSERVED", { e03: await evidence("E-03") });""", "e04 unblocked")

# do not erase persisted evidence at end
rep("""  await ev(`(() => { window.__gameStore.getState().setEvidenceState("E-201", "UNKNOWN"); window.__gameStore.getState().setEvidenceState("E-03", "UNKNOWN"); window.__gameStore.getState().setEvidenceState("E-04", "UNKNOWN"); return true; })()`);

""", """  // leave persisted OBSERVED evidence in place as reload-persistence evidence
""", "no final reset")

# close hook modal + relock before W test
rep("""  const beforeW = await ev(`window.__stElmoCameraControls.getPosition?.()`);""",
"""  await ev(`() => { const c = document.querySelector('[aria-label="Close document"]'); c?.click(); return !!c; }`);
  await sleep(500);
  await acquireLock();
  await sleep(400);
  const beforeW = await ev(`window.__stElmoCameraControls.getPosition?.()`);""", "W prep")

p.write_text(t,encoding='utf-8')
