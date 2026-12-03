import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
register(new URL('./ts-resolve-hooks.mjs', import.meta.url));
const layout = await import('../../lib/archive/archiveBasementLayout.ts');
const survey = await import('../../lib/archive/archiveSurveyLayout.ts');
const {BASEMENT_DOORS:doors,BASEMENT_ROOMS:rooms,BASEMENT_STATIC_COLLIDERS:colliders,basementBlocked,resolveArchiveBasementMovement:resolve} = layout;
const open = new Set(doors.map(d=>d.key));
const world=(x,z)=>({x:x+21.64,z:z+19.2});

test('Basement entrance passes in both directions only while open',()=>{
  for(const direction of [-1,1]){
    const current=world(0,-direction*.6),next=world(0,direction*.6);
    const result=resolve({current,next,openDoors:open});
    assert.ok(result);assert.ok(direction*(result.z-19.2)>.4);
    const closed=resolve({current,next,openDoors:new Set()});
    assert.ok(closed);assert.ok(direction*(closed.z-19.2)<0);
  }
});
test('Every usable room connects to the basement landing in the survey',()=>{
  for(const room of rooms){
    const route=survey.archiveSurveyRoute('stair-landing-basement-b',room.id);
    assert.equal(Boolean(route),!room.restricted,room.id);
    const zone=survey.ARCHIVE_SURVEY_ZONES.find(z=>z.id===room.id);
    assert.deepEqual(zone.bounds,[room.bounds[0]+21.64,room.bounds[1]+19.2,room.bounds[2]+21.64,room.bounds[3]+19.2]);
  }
});
test('Sealed repository stays solid even with a forged open-door state',()=>{
  for(const feetY of [-12,-11,-10])for(let z=-18.8;z<-16;z+=.1){
    const p=world(7.5,z);assert.ok(basementBlocked(p.x,p.z,open,.28,feetY));
  }
  const current=world(7,-17.5),next=world(8,-17.5);
  assert.ok(resolve({current,next,openDoors:open}).x<29.14);
});
test('All authored obstructions have honest vertical bounds',()=>{
  for(const c of colliders){assert.ok(Number.isFinite(c.minY)&&Number.isFinite(c.maxY));assert.ok(c.maxY>c.minY);assert.ok(c.maxX>c.minX&&c.maxZ>c.minZ);}
});
test('Open room doors have body clearance through their architectural openings',()=>{
  for(const d of doors.filter(d=>!d.locked)){
    for(const offset of [-.2,0,.2]){
      const p=world(d.x+(d.axis==='x'?offset:0),d.z+(d.axis==='z'?offset:0));
      assert.equal(basementBlocked(p.x,p.z,open),false,d.id);
    }
  }
});
