import './resolve-ts.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { wadingSpeedScale, WATER_LOCOMOTION } = await import('../../components/shared/WaterLocomotion.ts');

test('wading resistance increases continuously with depth', () => {
  assert.equal(wadingSpeedScale(0), 1);
  let previous = 1;
  for (let depth = .001; depth <= 1.3; depth += .001) {
    const speed = wadingSpeedScale(depth);
    assert.ok(speed <= previous + 1e-10 && previous - speed < .01);
    previous = speed;
  }
  assert.equal(wadingSpeedScale(WATER_LOCOMOTION.maximumWadingDepth), WATER_LOCOMOTION.deepWadeScale);
});
