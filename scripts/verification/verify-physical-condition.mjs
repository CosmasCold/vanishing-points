// Run: node --import ./scripts/verification/resolve-ts.mjs scripts/verification/verify-physical-condition.mjs
import assert from "node:assert/strict";
import { test, afterEach } from "node:test";
import * as THREE from "three";
import { getCondition, resetPhysicalCondition, tickCondition, applyInjury, markDrowning } from "../../lib/expedition/condition.ts";
import { getExpeditionSettings, saveExpeditionSettings, DEFAULT_EXPEDITION_SETTINGS } from "../../lib/expedition/settings.ts";
import { resolveLocomotionTarget, BiomechanicalLocomotionSolver } from "../../components/shared/UnifiedLocomotion.ts";
import { AdvancedLocomotionController } from "../../components/shared/AdvancedLocomotion.ts";
import { resolveWaterMode } from "../../components/shared/WaterLocomotion.ts";
import { drowningPresentation } from "../../components/case03/BorovskoDrowningState.ts";
import { classifyImpact } from "../../lib/expedition/consequences.ts";
import { emitLocomotionEvent, subscribeLocomotionEvents } from "../../components/shared/LocomotionEvents.ts";

const dry = { speed: 0, swimming: false, submerged: false, inWater: false };
const water = { speed: 1, swimming: true, submerged: true, inWater: true, coldWater: true };
afterEach(() => { resetPhysicalCondition(); saveExpeditionSettings(DEFAULT_EXPEDITION_SETTINGS); });

test("serious injury reduces every shared directional target and prevents sprinting", () => {
  const healthy = resolveLocomotionTarget({ forward: 1, strafe: 0, sprint: false, crouch: false }, 0).targetVelocity.length();
  applyInjury({ severity: "serious", kind: "fall" });
  const injured = resolveLocomotionTarget({ forward: 1, strafe: 0, sprint: true, crouch: false }, 0);
  assert.equal(injured.mode, "walk");
  assert.ok(injured.targetVelocity.length() < healthy);
  tickCondition(100, dry);
  assert.equal(getCondition().level, "normal");
});

test("injury camera preference removes only the additional injury motion", () => {
  applyInjury({ severity: "serious", kind: "fall" });
  const sample = enabled => {
    saveExpeditionSettings({ injuryCameraEffects: enabled });
    const solver = new BiomechanicalLocomotionSolver();
    let result;
    for (let i=0;i<25;i++) result = solver.update(0.025, 1.5, 0, 0, false, 1/60);
    return result;
  };
  const enabled = sample(true), disabled = sample(false);
  assert.notEqual(enabled.swayRoll, disabled.swayRoll);
  saveExpeditionSettings({ injuryCameraEffects: true });
  assert.equal(new BiomechanicalLocomotionSolver().update(0.025,1.5,0,0,false,1/60,1,0,0,0,false,0,1,false,0).swayRoll, 0);
});

test("brief surfacing recovers breath gradually and does not refill the next dive", () => {
  for(let i=0;i<600;i++) tickCondition(1/60, water);
  const before = getCondition().breath;
  tickCondition(0.05, dry);
  const recovered = getCondition().breath;
  tickCondition(0.05, water);
  assert.ok(recovered > before && recovered < 0.8);
  assert.ok(getCondition().breath < recovered);
});

test("cold shock triggers at water contact and does not retrigger continuously", () => {
  tickCondition(0.05, { ...water, submerged: false });
  assert.equal(getCondition().coldShock, true);
  for(let i=0;i<240;i++) tickCondition(1/60, { ...water, submerged: false });
  assert.equal(getCondition().coldShock, false);
  tickCondition(0.05,dry); tickCondition(0.05,water);
  assert.equal(getCondition().coldShock, true);
});

test("drowning remains critical until physical reset", () => {
  markDrowning(); tickCondition(1/60,dry);
  assert.equal(getCondition().impairment,1);
  resetPhysicalCondition(); assert.equal(getCondition().drowning,false);
});

test("water classification uses actual feet and airway elevations", () => {
  const sample = { inWater:true,surfaceY:4,depth:5 };
  assert.equal(resolveWaterMode({ sample,feetY:7,eyeY:8.68,swimming:false }),"dry");
  assert.equal(resolveWaterMode({ sample,feetY:2.44,eyeY:4.12,swimming:true }),"surface-swim");
  assert.equal(resolveWaterMode({ sample,feetY:2,eyeY:3.68,swimming:true }),"underwater");
  assert.equal(resolveWaterMode({ sample:{...sample,depth:0.3},feetY:7,eyeY:8.68,swimming:false }),"dry");
});

test("Borovsko presentation completes at each configured critical threshold", () => {
  for(const preset of ["exploration","standard","immersive"]) {
    saveExpeditionSettings({preset});
    const s=getExpeditionSettings(), grace=s.criticalSubmersionSeconds-s.breathHoldSeconds;
    assert.equal(drowningPresentation(0,true,grace-0.1).complete,false);
    assert.equal(drowningPresentation(0,true,grace).complete,true);
  }
});

test("landing emits one impact with retained fall height and duration", () => {
  const c=new AdvancedLocomotionController(); c.reset(0,0,4,0);
  let y=4, impacts=0;
  const zero=new THREE.Vector2();
  for(let i=0;i<180;i++) {
    const r=c.update({dt:1/60,x:0,z:0,feetY:y,yaw:0,desiredVelocity:zero,velocity:zero,localForward:0,localStrafe:0,crouched:false,sprinting:false,sidleRequested:false,probe:{sample:()=>({height:0,solid:true})},motionStrength:1});
    y=r.feetY;
    if(r.events.impactSpeed>0) {
      impacts++; assert.equal(r.fallStartY,4); assert.ok(r.fallDuration>0.5); assert.ok(r.events.impactSpeed>8);
    }
  }
  assert.equal(impacts,1);
});

test("only verified deep-water contact cushions an impact", () => {
  assert.equal(classifyImpact(5,1,"water"), "heavy");
  assert.equal(classifyImpact(5,1,"water",{waterDepth:0.3}), "heavy");
  assert.equal(classifyImpact(5,1,"water",{waterDepth:3}), "ordinary");
  assert.equal(classifyImpact(5,1,"ground",{waterDepth:3}), "heavy");
});

test("landing event stream preserves optional measured water depth", () => {
  const events=[];
  const unsubscribe=subscribeLocomotionEvents(event=>events.push(event));
  try {
    const contact={kind:"landing",caseId:"case-03",x:1,y:2,z:3,fallStartY:4,
      fallDistance:2,fallDuration:0.6,impactSpeed:5,surface:"water",safeX:1,safeY:2,safeZ:3};
    emitLocomotionEvent({...contact,waterDepth:3});
    emitLocomotionEvent(contact);
    assert.equal(events[0].waterDepth,3);
    assert.equal(events[0].y,2);
    assert.equal(events[1].waterDepth,undefined);
  } finally { unsubscribe(); }
});
