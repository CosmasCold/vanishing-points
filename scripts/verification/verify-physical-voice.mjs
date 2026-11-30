// node --import ./scripts/verification/resolve-ts.mjs scripts/verification/verify-physical-voice.mjs
import assert from "node:assert/strict";
import { test, afterEach } from "node:test";
import { PHYSICAL_VOICE_CUES, MISSING_PHYSICAL_VOICE_CUES, selectPhysicalVoiceCue } from "../../components/shared/PhysicalVoiceCues.ts";
import { PhysicalVoicePlayback, physicalVoicePlaybackFailures } from "../../components/shared/PhysicalVoicePlayback.ts";

const normal={impairment:0,breath:1,submerged:false,exhausted:false,coldShock:false,respiratoryDistress:false,speed:0,active:true,intensity:1,injurySeverity:"none"};
const injured={...normal,impairment:0.16,injurySeverity:"mild"};
afterEach(()=> { for(const cue of Object.values(PHYSICAL_VOICE_CUES)) cue.assetPath=null; physicalVoicePlaybackFailures.length=0; });
function fixture() {
  const clips=[];
  const playback=new PhysicalVoicePlayback(src=> {
    const audio={src,volume:0,preload:"",onended:null,onerror:null,paused:false,released:false,
      play(){this.plays=(this.plays??0)+1; return Promise.resolve();},pause(){this.paused=true;},
      removeAttribute(name){if(name==="src")this.src="";},load(){this.released=true;}};
    clips.push(audio);return audio;
  });
  return {playback,clips};
}

test("all eight required recordings are explicitly missing; heartbeat is not a cue",()=> {
  assert.equal(MISSING_PHYSICAL_VOICE_CUES.length,8);
  assert.ok(MISSING_PHYSICAL_VOICE_CUES.every(c=>c.expectedPath.endsWith(".ogg") && c.requiredRecording));
  assert.ok(Object.keys(PHYSICAL_VOICE_CUES).every(id=>!id.toLowerCase().includes("heart")));
});
test("missing recordings never allocate audio or fetch a proposed placeholder path",()=> {
  const {playback,clips}=fixture();playback.unlock();playback.update(injured,10);
  playback.update({...normal,submerged:true,respiratoryDistress:true},11);
  assert.equal(clips.length,0);playback.dispose();
});
test("recorded cue selection distinguishes injury severity, exertion, shock and surface recovery",()=> {
  assert.equal(selectPhysicalVoiceCue(injured,normal),"painMild");
  assert.equal(selectPhysicalVoiceCue({...injured,injurySeverity:"moderate"},normal),"painModerate");
  assert.equal(selectPhysicalVoiceCue({...injured,injurySeverity:"serious"},normal),"painSerious");
  assert.equal(selectPhysicalVoiceCue({...normal,exhausted:true,impairment:0.34},normal),"exertionBreathing");
  assert.equal(selectPhysicalVoiceCue({...normal,coldShock:true},normal),"coldShockGasp");
  assert.equal(selectPhysicalVoiceCue(normal,{...normal,submerged:true,breath:0.4}),"recoveryGasp");
});
test("no inhale or gasp is selected or continued underwater",()=> {
  const {playback,clips}=fixture(); PHYSICAL_VOICE_CUES.painMild.assetPath="/test/recorded-pain.ogg";
  playback.unlock();playback.update(injured,10);assert.equal(clips.length,1);
  playback.update({...injured,submerged:true,coldShock:true},11);
  assert.equal(clips[0].paused,true);assert.equal(clips[0].released,true);
  assert.equal(selectPhysicalVoiceCue({...normal,submerged:true,coldShock:true},normal),null);
  assert.equal(selectPhysicalVoiceCue({...normal,submerged:true,respiratoryDistress:true},normal),"submergedExhale");
  playback.dispose();
});
test("recordings require user activation and follow the distress slider",()=> {
  const {playback,clips}=fixture(); PHYSICAL_VOICE_CUES.injuredBreathing.assetPath="/test/recorded-breath.ogg";
  playback.update(injured,10);assert.equal(clips.length,0);
  playback.unlock();playback.update({...injured,intensity:0.5},11);
  assert.equal(clips[0].volume,0.35);
  playback.update({...injured,intensity:0.2},12);assert.ok(Math.abs(clips[0].volume-0.14)<1e-12);
  playback.update({...injured,intensity:0},13);assert.equal(clips[0].paused,true);
  playback.dispose();
});
test("pause and disposal release the media and remove callbacks",()=> {
  const {playback,clips}=fixture();PHYSICAL_VOICE_CUES.painMild.assetPath="/test/recorded-pain.ogg";
  playback.unlock();playback.update(injured,10);playback.update({...injured,active:false},11);
  assert.equal(clips[0].paused,true);assert.equal(clips[0].onerror,null);assert.equal(clips[0].onended,null);
  playback.dispose();playback.update(injured,100);assert.equal(clips.length,1);
});
test("surface recovery has priority over continuous breathing without overlapping voices",()=> {
  const {playback,clips}=fixture();
  PHYSICAL_VOICE_CUES.injuredBreathing.assetPath="/test/recorded-breath.ogg";
  PHYSICAL_VOICE_CUES.recoveryGasp.assetPath="/test/recorded-gasp.ogg";
  playback.unlock();playback.update({...injured,submerged:true,breath:0.3},10);
  playback.update({...injured,breath:0.4},11);assert.equal(clips.length,1);
  playback.update(injured,12);assert.equal(clips.length,1);
  assert.ok(clips[0].src.endsWith("recorded-gasp.ogg"));playback.dispose();
});
test("playback failure preserves the full Error stack and does not retry a broken clip",async()=> {
  PHYSICAL_VOICE_CUES.painMild.assetPath="/test/broken-recording.ogg";
  const error=new Error("fixture decode failure"),logged=[];
  const playback=new PhysicalVoicePlayback(()=>({volume:0,preload:"",onended:null,onerror:null,
    play:()=>Promise.reject(error),pause(){},removeAttribute(){},load(){}}));
  const original=console.error;console.error=(...args)=>logged.push(args);
  try {
    playback.unlock();playback.update(injured,10);await Promise.resolve();
    assert.equal(physicalVoicePlaybackFailures[0].stack,error.stack);
    assert.equal(logged[0][1],error);
    playback.update(normal,20);playback.update(injured,30);
    assert.equal(logged.length,1);
  } finally {console.error=original;playback.dispose();}
});
