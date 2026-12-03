// node --import ./scripts/verification/resolve-ts.mjs scripts/verification/verify-physical-voice.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test, afterEach } from "node:test";
import {
  PHYSICAL_VOICE_CUES,
  MISSING_PHYSICAL_VOICE_CUES,
  selectPhysicalVoiceCue,
} from "../../components/shared/PhysicalVoiceCues.ts";
import { PhysicalVoicePlayback, physicalVoicePlaybackFailures } from "../../components/shared/PhysicalVoicePlayback.ts";

const normal = {
  impairment: 0, breath: 1, submerged: false, exhausted: false, coldShock: false,
  respiratoryDistress: false, speed: 0, active: true, intensity: 1, injurySeverity: "none",
  underwaterSpeed: 0,
};
const injured = { ...normal, impairment: 0.16, injurySeverity: "mild" };

afterEach(() => { physicalVoicePlaybackFailures.length = 0; });

class Param {
  constructor(value = 0) { this.value = value; this.events = []; }
  setValueAtTime(value) { this.value = value; this.events.push(["set", value]); }
  setTargetAtTime(value) { this.value = value; this.events.push(["target", value]); }
  linearRampToValueAtTime(value) { this.value = value; this.events.push(["linear", value]); }
  exponentialRampToValueAtTime(value) { this.value = value; this.events.push(["exp", value]); }
  cancelScheduledValues() {}
}
class Node {
  constructor() { this.output = []; }
  connect(destination) { this.output.push(destination); return destination; }
  disconnect() { this.output.length = 0; }
}
class Gain extends Node { constructor() { super(); this.gain = new Param(1); } }
class Delay extends Node { constructor() { super(); this.delayTime = new Param(0); } }
class Biquad extends Node {
  constructor() { super(); this.type = "lowpass"; this.frequency = new Param(350); this.Q = new Param(1); }
}
class Source extends Node {
  constructor(context) { super(); this.context = context; this.buffer = null; this.loop = false; this.playbackRate = new Param(1);
    this.onended = null; this.startedAt = null; this.stopAt = null; this.ended = false; }
  start(when = 0) { this.startedAt = when; }
  stop(when = 0) { this.stopAt = when; }
  fireEnded() { if (this.ended) return; this.ended = true; this.onended?.({}); }
}
class FakeContext {
  constructor() { this.currentTime = 0; this.state = "suspended"; this.sampleRate = 1000; this.destination = new Node();
    this.sources = []; this.buffers = []; }
  createGain() { return new Gain(); }
  createBiquadFilter() { return new Biquad(); }
  createDelay() { return new Delay(); }
  createBufferSource() { const source = new Source(this); this.sources.push(source); return source; }
  createBuffer(channels, length, rate) {
    const buffer = { numberOfChannels: channels, length, sampleRate: rate, duration: length / rate,
      channels: Array.from({ length: channels }, () => new Float32Array(length)),
      getChannelData(channel) { return this.channels[channel]; } };
    this.buffers.push(buffer);
    return buffer;
  }
  decodeAudioData(data) {
    const buffer = this.createBuffer(1, 800, 1000);
    buffer.__cue = data.__cue;
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < channel.length; i += 1) channel[i] = Math.sin(i / 9) * 0.5;
    return Promise.resolve(buffer);
  }
  resume() { this.state = "running"; return Promise.resolve(); }
  close() { this.state = "closed"; return Promise.resolve(); }
}

function fixture() {
  const context = new FakeContext();
  let failing = null;
  const fetched = [];
  const voice = new PhysicalVoicePlayback({
    context,
    fetchAsset: async (assetPath) => {
      fetched.push(assetPath);
      if (assetPath === failing) throw new Error("fixture decode failure");
      const data = new ArrayBuffer(8);
      data.__cue = assetPath;
      return data;
    },
  });
  return { context, voice, fetched, failWith: (assetPath) => { failing = assetPath; } };
}

function step(env, context, seconds, from = 10) {
  env.context.currentTime = from + seconds;
  env.voice.update(context, from + seconds);
  return from + seconds;
}

async function ready() {
  const env = fixture();
  env.voice.unlock();
  await env.voice.preload();
  return env;
}

test("all ten supplied WAV recordings are registered and match their measured durations", () => {
  assert.equal(MISSING_PHYSICAL_VOICE_CUES.length, 0);
  const ids = Object.keys(PHYSICAL_VOICE_CUES);
  assert.equal(ids.length, 10);
  assert.ok(!ids.some((id) => id.toLowerCase().includes("heart")));
  for (const [id, cue] of Object.entries(PHYSICAL_VOICE_CUES)) {
    assert.match(cue.assetPath, /^\/audio\/investigator\/[a-z-]+\.wav$/, id);
    const file = path.join(process.cwd(), "public", cue.assetPath);
    assert.ok(fs.existsSync(file), `${id} file exists`);
    const data = fs.readFileSync(file);
    let offset = 12, byteRate = 0, dataSize = 0, channels = 0, bits = 0;
    while (offset + 8 <= data.length) {
      const chunk = data.toString("ascii", offset, offset + 4);
      const size = data.readUInt32LE(offset + 4);
      if (chunk === "fmt ") {
        channels = data.readUInt16LE(offset + 10);
        bits = data.readUInt16LE(offset + 22);
        byteRate = data.readUInt32LE(offset + 16);
      }
      if (chunk === "data") dataSize = size;
      offset += 8 + size + (size & 1);
    }
    assert.equal(channels, 2, `${id} remains stereo`);
    assert.equal(bits, 16, `${id} remains 16-bit`);
    const seconds = dataSize / byteRate;
    assert.ok(Math.abs(seconds - cue.measured.durationSeconds) < 0.03, `${id} duration ${seconds}`);
  }
  assert.equal(PHYSICAL_VOICE_CUES.deathGroan.containsInhalation, false);
  assert.equal(PHYSICAL_VOICE_CUES.submergedExhale.containsInhalation, false);
  assert.deepEqual(
    Object.entries(PHYSICAL_VOICE_CUES).filter(([, cue]) => cue.loop).map(([id]) => id).sort(),
    ["exertionBreathing", "injuredBreathing", "movingUnderwater"],
  );
});

test("reactions follow real transitions, not every severity fluctuation", () => {
  assert.equal(selectPhysicalVoiceCue(injured, normal), "painMild");
  assert.equal(selectPhysicalVoiceCue({ ...injured, injurySeverity: "moderate" }, normal), "painModerate");
  assert.equal(selectPhysicalVoiceCue({ ...injured, injurySeverity: "serious" }, normal), "painSerious");
  assert.equal(selectPhysicalVoiceCue({ ...injured, injurySeverity: "critical" }, normal), "painSerious");
  assert.equal(selectPhysicalVoiceCue(injured, injured), null);
  assert.equal(selectPhysicalVoiceCue({ ...injured, injurySeverity: "moderate" }, injured), "painModerate");
  assert.equal(selectPhysicalVoiceCue({ ...normal, exhausted: true, speed: 3 }, normal), null);
  assert.equal(selectPhysicalVoiceCue({ ...normal, coldShock: true }, normal), "coldShockGasp");
  assert.equal(selectPhysicalVoiceCue({ ...normal, coldShock: true }, { ...normal, coldShock: true }), null);
  assert.equal(selectPhysicalVoiceCue({ ...normal, submerged: true, coldShock: true }, normal), null);
  assert.equal(selectPhysicalVoiceCue(normal, { ...normal, submerged: true, breath: 0.4 }), "recoveryGasp");
  assert.equal(selectPhysicalVoiceCue(normal, { ...normal, submerged: true, breath: 0.9 }), null);
  assert.equal(
    selectPhysicalVoiceCue({ ...normal, submerged: true, respiratoryDistress: true }, { ...normal, submerged: true }),
    "submergedExhale",
  );
  assert.equal(
    selectPhysicalVoiceCue({ ...normal, submerged: true, respiratoryDistress: true }, { ...normal, submerged: true, respiratoryDistress: true }),
    null,
  );
  assert.equal(selectPhysicalVoiceCue({ ...injured, active: false }, normal), null);
  assert.equal(selectPhysicalVoiceCue({ ...injured, intensity: 0 }, normal), null);
});

test("the context is only created and decoded after a gesture, then reused", async () => {
  const env = fixture();
  env.voice.update(injured, 10);
  assert.equal(env.fetched.length, 0);
  env.voice.unlock();
  await env.voice.preload();
  assert.equal(env.fetched.length, 10);
  assert.equal(env.context.sources.length, 0);
  assert.deepEqual(env.voice.diagnostics().failed, []);
  assert.equal(env.voice.diagnostics().loaded.length, 10);
  assert.equal(env.context.state, "running");
  await env.voice.preload();
  assert.equal(env.fetched.length, 10);
});

test("injury breathing is one looping bed, not a new source per frame", async () => {
  const env = await ready();
  let now = step(env, { ...injured, intensity: 1 }, 0.05);
  for (let i = 0; i < 40; i += 1) now = step(env, { ...injured, intensity: 1 }, 0.05, now);
  const sources = env.context.sources;
  assert.equal(sources.filter((source) => source.loop).length, 1);
  assert.equal(env.voice.diagnostics().bed, "injuredBreathing");
  assert.ok(env.voice.diagnostics().bedTarget > 0.2);
  const before = env.context.sources.length;
  for (let i = 0; i < 60; i += 1) now = step(env, { ...injured, intensity: 1 }, 0.016, now);
  assert.equal(env.context.sources.length, before);
  // Severity darkens the breathing rate, never a restart of the bed itself.
  const loopsBefore = env.context.sources.filter((source) => source.loop).length;
  step(env, { ...injured, injurySeverity: "serious", intensity: 1 }, 0.1, now);
  assert.equal(env.context.sources.filter((source) => source.loop).length, loopsBefore);
  assert.ok(env.context.sources.find((source) => source.loop).playbackRate.value < 1);
});

test("a pain reaction ducks the bed instead of restarting it, and respects its cooldown", async () => {
  const env = await ready();
  let now = step(env, normal, 0.05);
  now = step(env, injured, 0.05, now);
  assert.equal(env.context.sources.length, 2);
  assert.equal(env.voice.diagnostics().oneShot, "painMild");
  assert.ok(env.context.sources.some((source) => source.loop));
  now = step(env, normal, 0.2, now);
  now = step(env, injured, 0.2, now);
  const vocals = env.context.sources.filter((source) => !source.loop).length;
  now = step(env, normal, 0.2, now);
  now = step(env, injured, 0.2, now);
  assert.equal(env.context.sources.filter((source) => !source.loop).length, vocals, "still inside the cooldown");
});

test("exertion builds during sustained effort and fades when rest returns", async () => {
  const env = await ready();
  let now = step(env, { ...normal, speed: 3.6 }, 0.05);
  for (let i = 0; i < 60; i += 1) now = step(env, { ...normal, speed: 3.6 }, 0.05, now);
  const built = env.voice.diagnostics();
  assert.equal(built.bed, "exertionBreathing");
  assert.ok(built.exertion > 0.4, `exertion ${built.exertion}`);
  for (let i = 0; i < 160; i += 1) now = step(env, { ...normal, speed: 0 }, 0.05, now);
  assert.ok(env.voice.diagnostics().exertion < 0.02);
  assert.equal(env.voice.diagnostics().bedTarget, 0);
});

test("underwater movement is continuous, independent of vocals, and stops when still or surfaced", async () => {
  const env = await ready();
  let now = step(env, { ...normal, submerged: true, underwaterSpeed: 2.4 }, 0.05);
  for (let i = 0; i < 20; i += 1) now = step(env, { ...normal, submerged: true, underwaterSpeed: 2.4 }, 0.05, now);
  const moving = env.voice.diagnostics();
  assert.equal(moving.movementActive, true);
  assert.ok(moving.movementLevel > 0.8, `movement ${moving.movementLevel}`);
  const movementSources = env.context.sources.filter((source) => source.loop).length;
  assert.equal(movementSources, 1);

  // Distress exhale starts while the movement bed keeps running.
  step(env, { ...normal, submerged: true, underwaterSpeed: 2.4, respiratoryDistress: true }, 0.05, now);
  const concurrent = env.voice.diagnostics();
  assert.equal(concurrent.oneShot, "submergedExhale");
  assert.equal(concurrent.movementActive, true);
  assert.equal(env.context.sources.filter((source) => source.loop).length, 1);

  for (let i = 0; i < 120; i += 1) now = step(env, { ...normal, submerged: true, underwaterSpeed: 0 }, 0.05, now);
  assert.ok(env.voice.diagnostics().movementLevel < 0.01);
  for (let i = 0; i < 40; i += 1) now = step(env, { ...normal, submerged: true, underwaterSpeed: 0 }, 0.05, now);
  assert.equal(env.voice.diagnostics().movementActive, false);

  // Above the surface the movement layer never starts again.
  now = step(env, { ...normal, underwaterSpeed: 2.4 }, 0.05, now);
  assert.equal(env.voice.diagnostics().movementActive, false);
});

test("a terminal groan plays once before returning and never for drowning", async () => {
  const env = await ready();
  env.voice.playTerminal("drowning");
  assert.equal(env.context.sources.length, 0);
  assert.equal(env.voice.diagnostics().terminalPlayed, false);

  env.voice.playTerminal("critical-incident");
  assert.equal(env.voice.diagnostics().oneShot, "deathGroan");
  assert.equal(env.voice.diagnostics().terminalPlayed, true);
  const count = env.context.sources.length;
  env.voice.playTerminal("critical-incident");
  assert.equal(env.context.sources.length, count);

  env.voice.resetSession();
  env.voice.playTerminal("environmental-hazard");
  assert.equal(env.context.sources.length, count + 1);
});

test("settings mute the bus and a non-exploration context stops continuous beds", async () => {
  const env = await ready();
  env.voice.setIntensity(0.5);
  assert.equal(env.voice.diagnostics().masterGain, 0.5);
  let now = step(env, { ...injured, intensity: 0.5 }, 0.05);
  assert.equal(env.voice.diagnostics().bed, "injuredBreathing");
  env.voice.setIntensity(0);
  assert.equal(env.voice.diagnostics().masterGain, 0);
  assert.equal(env.voice.diagnostics().bed, null);
  env.voice.setIntensity(0.6);
  now = step(env, { ...injured, intensity: 0.6 }, 0.05, now);
  assert.equal(env.voice.diagnostics().bed, "injuredBreathing");
  env.voice.setSuspended(true);
  assert.equal(env.voice.diagnostics().masterGain, 0);
  now = step(env, { ...injured, intensity: 0.6, active: false }, 0.05, now);
  assert.equal(env.voice.diagnostics().bed, null);
  env.voice.setSuspended(false);
  assert.equal(env.voice.diagnostics().masterGain, 0.6);
});

test("submersion immediately stops an inhalation that was already playing", async () => {
  const env = await ready();
  const now = step(env, injured, 0.05);
  assert.equal(env.voice.diagnostics().oneShot, "painMild");
  env.voice.stopInhalation();
  assert.equal(env.voice.diagnostics().oneShot, null);
  assert.equal(env.voice.diagnostics().bed, null);
  step(env, { ...injured, submerged: true }, 0.05, now);
  assert.equal(env.voice.diagnostics().oneShot, null);
});

test("the recovery breath reuses the decoded breath, fades, and cleans up", async () => {
  const env = await ready();
  const before = env.context.sources.length;
  const stop = env.voice.playRecoveryBreath(4600);
  assert.equal(env.voice.diagnostics().recovery, true);
  assert.equal(env.context.sources.length, before + 1);
  const source = env.context.sources.at(-1);
  assert.equal(source.loop, false);
  assert.ok(source.buffer.duration < 1);
  assert.ok(source.stopAt !== null && source.stopAt > env.context.currentTime);
  stop();
  assert.equal(env.voice.diagnostics().recovery, false);
  env.voice.setIntensity(0);
  const quiet = env.voice.playRecoveryBreath(4600);
  assert.equal(env.voice.diagnostics().recovery, false);
  quiet();
});

test("a decode failure is logged with its stack and is not retried per frame", async () => {
  const env = fixture();
  const failing = PHYSICAL_VOICE_CUES.injuredBreathing.assetPath;
  env.failWith(failing);
  const logged = [];
  const original = console.error;
  console.error = (...args) => logged.push(args);
  try {
    env.voice.unlock();
    await env.voice.preload();
    assert.equal(physicalVoicePlaybackFailures.length, 1);
    assert.equal(physicalVoicePlaybackFailures[0].cue, "injuredBreathing");
    assert.match(physicalVoicePlaybackFailures[0].stack, /fixture decode failure/);
    assert.equal(logged.length, 1);
    await env.voice.preload();
    assert.equal(logged.length, 1);
    for (let i = 0; i < 30; i += 1) env.voice.update(injured, 10 + i * 0.05);
    assert.equal(logged.length, 1);
    assert.deepEqual(env.voice.diagnostics().failed, ["injuredBreathing"]);
  } finally {
    console.error = original;
  }
});
