// Isolated browser verification. Seed only this disposable browser's storage.
// Run: node scripts/verification/verify-register-browser.mjs
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { ChromeMcpClient } from "../performance/chrome-mcp.mjs";

const client = new ChromeMcpClient(["--isolated", "--headless", "--viewport=1280x900", "--no-usage-statistics", "--no-performance-crux"]);
const base = process.env.VP_BASE || "http://127.0.0.1:3000";
let pageId;
let passed = 0;
function parse(result) {
  const text = (result.content ?? []).map((item) => item.text ?? "").join("\n");
  if (result.isError) throw new Error(text);
  const json = text.match(/```json\s*([\s\S]*?)```/);
  return json ? JSON.parse(json[1]) : text;
}
const evaluate = async (fn) => parse(await client.evaluateScript(fn, pageId));
function check(label, condition, detail) {
  assert.ok(condition, `${label}: ${JSON.stringify(detail)}`);
  passed++;
  console.log(`PASS ${label}${detail === undefined ? "" : ` ${JSON.stringify(detail)}`}`);
}
async function waitFor(expression, timeout = 90000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const value = await evaluate(`() => ({ value: Boolean(${expression}) })`);
    if (value.value) return true;
    await new Promise((done) => setTimeout(done, 500));
  }
  return false;
}
try {
  await client.init();
  const page = await client.newPage(base);
  const ids = [...parse(page).matchAll(/(\d+):/g)].map((match) => +match[1]);
  pageId = Math.max(...ids);
  check("app boots", await waitFor("window.__gameStore && window.__vpInputManager", 45000));
  await evaluate(`() => {
    const record = number => ({id:'register-browser-'+number,caseId:'case-01',caseName:'Register browser fixture '+number,number,startedAt:'2026-11-30T10:00:00Z',endedAt:'2026-11-30T10:02:00Z',durationMs:120000,distance:45,areasVisited:['Lantern room'],discoveries:3,documents:1,photographs:2,surveys:1,incidents:[],injuries:[],maxFallDistance:0,outcome:'voluntary-return',terminationReason:null,route:[],lastSafe:null});
    localStorage.setItem('vp.expedition.v1',JSON.stringify({state:{records:[record(1),record(2)],active:null,annotations:[]},version:1}));
    return {seeded:true};
  }`);
  parse(await client.callTool("navigate_page", { type: "reload", pageId }));
  check("store reloads", await waitFor("window.__gameStore && window.__vpInputManager", 45000));
  // Initial mounts start idle and do not emit a transition-completion event.
  // Exercise an actual return, rather than fabricating or bypassing readiness.
  await evaluate("() => { window.__gameStore.getState().setCase('case-13','case-13-arrival'); return {departed:true}; }");
  check("departure scene mounts before return", await waitFor("window.__veyrskCamera && window.__gameStore.getState().session.currentCaseId === 'case-13'", 90000));
  await evaluate("async () => { await new Promise(r=>setTimeout(r,1000)); return {settled:true}; }");
  await evaluate(`() => {
    window.__registerSceneReady = null;
    window.addEventListener('vp:scene-ready', event => {
      if(event.detail?.sceneKey === 'archive')window.__registerSceneReady = event.detail;
    });
    window.__gameStore.getState().returnToArchive();
    return {entered:true};
  }`);
  // Software-rendered shader warmup for the Archive runs long in headless
  // Chrome; the readiness assertion is unchanged, only its budget is honest.
  check("Archive completes its scene transition and becomes ready", await waitFor("window.__registerSceneReady?.sceneKey === 'archive' && window.__archiveReady && window.__archiveScene && window.__archiveCameraControls", 300000));
  const physical = await evaluate(`async () => {
    const node=window.__archiveScene.getObjectByName('records-room-expedition-register');
    if(!node)return {exists:false};
    const THREE=window.__archiveThree;
    const p=node.getWorldPosition(new THREE.Vector3());
    window.__archiveCameraControls.teleport(p.x-.85,1.75,p.z,-Math.PI/2,Math.atan2(p.y-1.75,.85),0);
    window.__vpInputManager.setContext('AWAITING_POINTER_LOCK');
    await new Promise(r=>setTimeout(r,700));
    return {exists:true,id:node.userData.interactable,callable:typeof node.userData.onInteract==='function',target:window.__archiveCameraControls.getCurrentInteractable(),world:p.toArray()};
  }`);
  check("existing ledger registers interaction", physical.exists && physical.id === "archive-expedition-register" && physical.callable, physical);
  check("room raycast selects physical ledger", physical.target === "archive-expedition-register", physical);
  await evaluate(`() => {
    window.__archiveScene.getObjectByName('records-room-expedition-register').userData.onInteract();
    return {requested:true};
  }`);
  check("register dialog mounts", await waitFor("document.querySelector('[data-testid=\"expedition-register\"]')", 15000));
  const opened = await evaluate(`() => {
    const dialog=document.querySelector('[data-testid="expedition-register"]');
    return {visible:!!dialog,text:dialog?.textContent,entries:dialog?.querySelectorAll('button[aria-pressed]').length,persisted:JSON.parse(localStorage.getItem('vp.expedition.v1')).state.records.length,context:window.__vpInputManager.getContext(),locked:!!document.pointerLockElement,gameplay:window.__vpInputManager.canGameplayInput()};
  }`);
  check("ledger reads both persisted records and suspends input", opened.visible && opened.entries === opened.persisted && opened.entries >= 2 && /fixture 1/.test(opened.text) && /fixture 2/.test(opened.text) && opened.context === "DOSSIER" && !opened.locked && !opened.gameplay, opened);
  const folder = resolve("artifacts/captures/verification/register-verification"); mkdirSync(folder, { recursive: true });
  parse(await client.takeScreenshot(resolve(folder, "register.png"), pageId));
  await evaluate(`() => {
    const dialog=document.querySelector('[data-testid="expedition-register"]');
    const entries=[...dialog.querySelectorAll('button[aria-pressed]')];
    entries.find(button=>button.textContent.includes('Register browser fixture 1')).click();
    return {selected:true};
  }`);
  check("selected entry renders", await waitFor("document.querySelector('[aria-label=\"Selected expedition\"] h3')?.textContent === 'Register browser fixture 1'", 15000));
  await evaluate(`() => {
    const dialog=document.querySelector('[data-testid="expedition-register"]');
    window.__registerReportId = null;
    window.addEventListener('vp:open-expedition-record',e=>{window.__registerReportId=e.detail.id;},{once:true});
    [...dialog.querySelectorAll('button')].find(b=>b.textContent==='Review filed report').click();
    return {requested:true};
  }`);
  check("filed report mounts", await waitFor("document.querySelector('[data-testid=\"expedition-document\"]')", 15000));
  const report = await evaluate(`() => {
    return {dispatched:window.__registerReportId,register:!!document.querySelector('[data-testid="expedition-register"]'),report:document.querySelector('[data-testid="expedition-document"]')?.textContent,context:window.__vpInputManager.getContext()};
  }`);
  check("selected stored record opens report without releasing input", report.dispatched === "register-browser-1" && !report.register && /Register browser fixture 1/.test(report.report) && report.context === "DOSSIER", report);
  await evaluate(`() => {
    document.querySelector('[data-testid="expedition-document"] button').click();
    return {requested:true};
  }`);
  check("report DOM closes", await waitFor("!document.querySelector('[data-testid=\"expedition-document\"]')", 15000));
  const closed = await evaluate(`() => {
    return {report:!!document.querySelector('[data-testid="expedition-document"]'),context:window.__vpInputManager.getContext()};
  }`);
  check("report closes awaiting fresh pointer lock", !closed.report && closed.context === "AWAITING_POINTER_LOCK", closed);
  for (const method of ["button", "escape"]) {
    await evaluate(`() => {
      window.__archiveScene.getObjectByName('records-room-expedition-register').userData.onInteract();
      return {requested:true};
    }`);
    check(`register reopens before ${method}`, await waitFor("document.querySelector('[data-testid=\"expedition-register\"]')", 15000));
    await evaluate(`() => {
      if(${JSON.stringify(method)}==='button')document.querySelector('[aria-label="Close expedition register"]').click();
      else window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true}));
      return {requested:true};
    }`);
    check(`register ${method} DOM closes`, await waitFor("!document.querySelector('[data-testid=\"expedition-register\"]')", 15000));
    const closed = await evaluate(`() => {
      return {register:!!document.querySelector('[data-testid="expedition-register"]'),context:window.__vpInputManager.getContext(),gameplay:window.__vpInputManager.canGameplayInput()};
    }`);
    check(`register ${method} closes with gameplay suspended`, !closed.register && closed.context === "AWAITING_POINTER_LOCK" && !closed.gameplay, closed);
  }
  console.log(`${passed} browser checks passed; screenshot ${resolve(folder, "register.png")}`);
} catch (error) {
  console.error(`FAIL after ${passed} passing browser checks:`, error.message);
  if (pageId) {
    try {
      console.error("Browser state:", JSON.stringify(await evaluate(`() => ({phase:window.__gameStore?.getState().session.phase,context:window.__vpInputManager?.getContext(),ready:!!window.__archiveReady,scene:!!window.__archiveScene,camera:!!window.__archiveCameraControls,sceneReady:window.__registerSceneReady,lifecycle:window.__archiveLifecycleState,text:document.body.innerText.slice(-1800)})`)));
      console.error("Console errors:", JSON.stringify(parse(await client.callTool("list_console_messages", { pageId, types: ["error"] }))));
    } catch (diagnosticError) {
      console.error("Diagnostic collection failed:", diagnosticError.message);
    }
  }
  process.exitCode = 1;
} finally {
  client.close();
}
