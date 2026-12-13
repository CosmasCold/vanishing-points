from pathlib import Path
p=Path('scripts/verification/verify-phase6.1-live.mjs')
t=p.read_text('utf-8')
old="""  await ev(`() => { window.__stElmoCameraControls.refreshScene?.(); return true; }`);
  await acquireLock();
  await ev(`() => { window.__stElmoInteract("keeper-house-front-door"); return true; }`);"""
new="""  await ev(`() => { window.__stElmoInteract("keeper-house-front-door"); return true; }`);"""
assert old in t
p.write_text(t.replace(old,new,1),'utf-8')
print('ok')
