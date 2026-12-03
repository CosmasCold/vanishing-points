import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
register(new URL('./ts-resolve-hooks.mjs', import.meta.url));

for (const floor of [1, 2, 4]) {
  const layout = await import(`../../lib/archive/archiveFloor${floor}Layout.ts`);
  const origin = layout[`ARCHIVE_FLOOR${floor}_ORIGIN`];
  const doors = layout[`ARCHIVE_FLOOR${floor}_DOORS`];
  const key = doors.stair ?? doors.entrance ?? doors.upper;
  const resolve = layout[`resolveArchiveFloor${floor}Movement`];
  test(`Floor ${floor}: existing door state controls passage in both directions`, () => {
    for (const direction of [-1, 1]) {
      const current = { x: origin.x, z: origin.z - direction * 0.3 };
      const next = { x: origin.x, z: origin.z + direction * 0.3 };
      const open = resolve({ current, next, openDoors: new Set([key]) });
      assert.ok(open, 'entrance must belong to the floor movement solver');
      assert.ok(direction * (open.z - origin.z) > 0, 'open door allows crossing');
      const closed = resolve({ current, next, openDoors: new Set() });
      assert.ok(closed);
      assert.ok(direction * (closed.z - origin.z) <= 0, 'closed door blocks crossing');
    }
  });
}
