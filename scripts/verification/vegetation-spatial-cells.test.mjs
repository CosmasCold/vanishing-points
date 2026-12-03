import './resolve-ts.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

const { vegetationCell, groupVegetationCells } = await import('../../lib/vegetation/spatialCells.ts');

test('vegetation cells retain every placement in order across negative boundaries', () => {
  const placements = [{ x: -0.1, z: 0 }, { x: -75, z: -75 }, { x: 0, z: 0 }, { x: 74.9, z: 0 }, { x: 75, z: 0 }];
  const cells = groupVegetationCells(placements, 75);
  assert.deepEqual(vegetationCell(-0.1, 0, 75), [-1, 0]);
  assert.deepEqual(cells.get('-1_0'), [placements[0]]);
  assert.deepEqual(cells.get('-1_-1'), [placements[1]]);
  assert.deepEqual(cells.get('0_0'), [placements[2], placements[3]]);
  assert.deepEqual(cells.get('1_0'), [placements[4]]);
  assert.equal([...cells.values()].flat().length, placements.length);
});
