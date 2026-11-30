import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { VORON_ARRAYS, VORON_ARRAY_FOUNDATIONS, VORON_ARRAY_FENCE, VORON_BUILDINGS,
  VORON_FENCE_LINES, VORON_GALLERY, VORON_RECEIVER_RACK_X,
  VORON_RECEIVER_RACK_Z, VORON_UNDERGROUND, VORON_STAIRS,
  VORON_ROADS,
  exteriorWalls, interiorWalls, voronFloorHeight, resolveVoronCollision } from
  "../../components/case14/voronLayout.ts";
import { buildArrayEngineering, validateArrayEngineering } from
  "../../components/case14/voronArrayEngineering.ts";

test("each receiving curtain has an unbroken structural path from antenna mount to footing", () => {
  for (const spec of VORON_ARRAYS) {
    const model = buildArrayEngineering(spec);
    assert.deepEqual(validateArrayEngineering(model), [], spec.id);
    assert.equal(model.foundations.length, spec.mastXs.length * 4);
    assert.ok(model.members.some(m => m.role === "arm"));
    assert.ok(model.members.some(m => m.role === "truss"));
    assert.ok(model.members.some(m => m.role === "brace"));
    assert.ok(model.gussets.length > spec.mastXs.length * 4);
  }
});

test("each pair of cylindrical cages has rings, longitudinal conductors, an isolated mount, and a center feed", () => {
  for (const spec of VORON_ARRAYS) {
    const model = buildArrayEngineering(spec);
    assert.ok(model.cages.length > 200, spec.id);
    for (const cage of model.cages) {
      const prefix = cage.id.slice(0, cage.id.lastIndexOf(":cage"));
      const index = cage.id.slice(cage.id.lastIndexOf("cage") + 4);
      assert.ok(model.nodes.has(cage.mount), cage.id);
      assert.ok(model.insulators.some(p => p.id === `${prefix}:isolation${index}`), cage.id);
      assert.ok(model.feeds.some(p => p.id === `${prefix}:feed-drop${index}`), cage.id);
      assert.ok(model.conductors.some(p => p.id.startsWith(`${cage.id}:1:ring`)), cage.id);
      assert.ok(model.conductors.some(p => p.id.startsWith(`${cage.id}:-1:long`)), cage.id);
    }
  }
});

test("reflector remains a separate, supported plane behind the driven cage faces", () => {
  for (const spec of VORON_ARRAYS) {
    const model = buildArrayEngineering(spec);
    const reflectorZ = spec.z + 1.4;
    assert.ok(model.reflectors.length > 150);
    assert.ok(model.reflectors.every(w => Math.abs(w.a[2] - reflectorZ) < .001 &&
      Math.abs(w.b[2] - reflectorZ) < .001));
    assert.ok(model.cages.every(cage => cage.feed[2] - reflectorZ > 3));
    assert.ok(model.nodes.has(`${spec.id}:screen:mount0:4.6`));
    assert.ok(model.feeds.some(p => p.id === `${spec.id}:exit`));
  }
});

test("individual mast footings leave the base inspection passages open", () => {
  assert.equal(VORON_ARRAY_FOUNDATIONS.length,
    VORON_ARRAYS.reduce((sum, spec) => sum + spec.mastXs.length * 4, 0));
  for (const spec of VORON_ARRAYS) {
    const p = new THREE.Vector3(spec.mastXs[0], 1.7, spec.z);
    const resolved = resolveVoronCollision(p.clone(), .34, 0);
    assert.ok(p.distanceTo(resolved) < .01, spec.id);
  }
});

test("receiver hall has a real double-height void and a clear route to the shift log", () => {
  assert.equal(voronFloorHeight(-4, -80, 7.7), .15);
  assert.equal(voronFloorHeight(-4, -57, 7.7), 6.15);
  assert.equal(VORON_RECEIVER_RACK_X.length * VORON_RECEIVER_RACK_Z.length - 1, 19);
  const route = [[-4, -55], [-4, -64], [-6.5, -72], [-6.5, -79],
    [-6.5, -88]];
  for (const [x, z] of route) {
    const p = new THREE.Vector3(x, 1.85, z);
    assert.ok(p.distanceTo(resolveVoronCollision(p.clone(), .34, .15)) < .01,
      `blocked at ${x}, ${z}`);
  }
});

test("receiver building entrances, annex rooms, and upper gallery have clear thresholds", () => {
  const clear = (x, z, feetY = .15) => {
    const p = new THREE.Vector3(x, feetY + 1.7, z);
    assert.ok(p.distanceTo(resolveVoronCollision(p.clone(), .34, feetY)) < .01,
      `blocked threshold at ${x}, ${z}, floor ${feetY}`);
  };
  // East service portal opens directly into the hall; the west hall door opens
  // into the annex spine. The annex rooms share real doorways with that spine.
  for (const [x, z] of [[8, -76], [6.5, -76], [-14, -74], [-18, -74],
    [-22, -84], [-22, -66], [-22, -54], [-38, -66], [-38, -54],
    [-26, -84], [-34, -84], [-34, -90], [-34, -97.5], [-38, -97.5],
    [-46, -100], [-18, -88], [-8, -54]]) clear(x, z);
  for (const [x, z] of [[-18, -96], [-22, -86], [-22, -67], [-22, -54],
    [-14, -57], [-4, -57]]) clear(x, z, 6.15);
  assert.equal(voronFloorHeight(6.5, -76, 7.7), .15);
  assert.equal(voronFloorHeight(-4, -57, 7.7), 6.15);
});

test("protected stair route connects R-1 through all three underground levels", () => {
  const gallery = VORON_UNDERGROUND.find(level => level.id === "b1").rooms.find(room => room.id === "b1-gallery");
  const stairRoom = VORON_UNDERGROUND.find(level => level.id === "b1").rooms.find(room => room.id === "b1-stair-b2");
  const corridor = VORON_UNDERGROUND.find(level => level.id === "b2").rooms.find(room => room.id === "b2-corridor");
  const stair = VORON_STAIRS.find(spec => spec.id === "sh9");
  assert.deepEqual(stair.rect, stairRoom.rect);
  assert.equal(stair.rect[3], gallery.rect[1], "B1 stair must meet the gallery's north wall");
  assert.equal(stair.rect[1], corridor.rect[3], "B2 stair must meet the corridor's south wall");
  assert.ok(gallery.doors.some(door => door.side === "n" && door.at === 78));
  assert.ok(stairRoom.doors.some(door => door.side === "s" && door.at === 78));
  assert.ok(corridor.doors.some(door => door.side === "s" && door.at === 78));
  const clear = (x, z, feetY) => {
    const p = new THREE.Vector3(x, feetY + 1.7, z);
    assert.ok(p.distanceTo(resolveVoronCollision(p.clone(), .34, feetY)) < .01,
      `blocked route at ${x}, ${z}, floor ${feetY}`);
  };
  let floor = .15;
  for (let z = -98; z <= -80; z += .5) {
    const next = voronFloorHeight(-46, z, floor);
    assert.ok(next <= floor + .001 && next >= floor - .15, `R-1 stair discontinuity at ${z}`);
    floor = next;
    clear(-46, z, floor);
  }
  assert.ok(Math.abs(floor + 4.5) < .01);
  clear(78, -79.5, floor);
  assert.equal(voronFloorHeight(24, -90.5, -9), -9, "B2 side doorway needs a level turning landing");
  assert.equal(voronFloorHeight(24, -102, -13.5), -13.5, "B3 side doorway needs a level turning landing");
  for (const x of [21, 21.5, 22, 22.5, 23, 23.5, 24]) clear(x, -103, -13.5);
  for (const x of [24, 24.5, 25, 25.5, 26, 26.5, 27]) clear(x, -89.5, -9);
  for (const [x, startZ, endZ, low, maxDrop] of [[78, -80, -88, -9, .32], [24, -89.5, -103, -13.5, .25]]) {
    for (let z = startZ; z >= endZ; z -= .5) {
      const next = voronFloorHeight(x, z, floor);
      assert.ok(next <= floor + .001 && next >= floor - maxDrop,
        `underground stair discontinuity at ${x}, ${z}`);
      floor = next;
      clear(x, z, floor);
    }
    assert.ok(Math.abs(floor - low) < .01);
  }
  clear(78, -88.5, -9);
  for (const [x, z] of [[-46, -80], [-9, -80], [-32, -74], [13, -74],
    [42, -74], [64, -74], [78, -80]]) clear(x, z, -4.5);
  for (const [x, z] of [[78, -88], [48, -96], [48, -102], [78, -96],
    [30, -88], [50, -88], [68, -88], [90, -88], [102, -88],
    [26, -89.5]]) clear(x, z, -9);
  for (const [x, z] of [[22, -103], [-33, -104], [-10, -104],
    [16, -104], [-9, -92], [12, -92]]) clear(x, z, -13.5);
});

test("B1–B3 have high clear ceilings and unobstructed full-height door openings", () => {
  for (const level of VORON_UNDERGROUND) {
    assert.ok(level.height - .32 >= 3.75, `${level.id} ceiling is too low`);
    const walls = interiorWalls({ label: level.label, y: level.depth, height: level.height, rooms: level.rooms });
    for (const room of level.rooms) {
      const [x0, z0, x1, z1] = room.rect;
      for (const door of room.doors) {
        for (const offset of [-.3, 0, .3]) {
          const x = door.side === "n" || door.side === "s" ? door.at + offset : door.side === "w" ? x0 : x1;
          const z = door.side === "w" || door.side === "e" ? door.at + offset : door.side === "n" ? z0 : z1;
          const blocked = walls.some(wall =>
            x > wall.x - wall.w / 2 && x < wall.x + wall.w / 2 &&
            z > wall.z - wall.d / 2 && z < wall.z + wall.d / 2 &&
            wall.y < level.depth + 3.0 && wall.y + wall.h > level.depth);
          assert.ok(!blocked, `${level.id} ${room.id} ${door.side} doorway blocked at ${x}, ${z}`);
        }
      }
    }
  }
});

test("every above-ground exterior corner is closed through both wall faces", () => {
  for (const building of VORON_BUILDINGS) {
    const [x0, z0, x1, z1] = building.rect;
    const thickness = building.finish === "steel" ? .22 : .55;
    const walls = exteriorWalls(building, building.levels[0], 0);
    for (const x of [x0 - thickness / 4, x1 + thickness / 4]) {
      for (const z of [z0 - thickness / 4, z1 + thickness / 4]) {
        assert.ok(walls.some(w =>
          x >= w.x - w.w / 2 && x <= w.x + w.w / 2 &&
          z >= w.z - w.d / 2 && z <= w.z + w.d / 2),
        `${building.id} has an open corner at ${x}, ${z}`);
      }
    }
  }
});

test("S-1 clears the fence and array while all of its working rooms remain reachable", () => {
  const s1 = VORON_BUILDINGS.find(b => b.id === "signal-s1");
  assert.ok(s1);
  const [x0, z0, x1, z1] = s1.rect;
  const margin = .35;
  const overlaps = ([ax0, az0, ax1, az1]) =>
    x0 - margin < ax1 && x1 + margin > ax0 &&
    z0 - margin < az1 && z1 + margin > az0;
  for (const f of VORON_FENCE_LINES)
    assert.ok(!overlaps([Math.min(f.x0, f.x1) - .3, Math.min(f.z0, f.z1) - .3,
      Math.max(f.x0, f.x1) + .3, Math.max(f.z0, f.z1) + .3]));
  const a = VORON_ARRAY_FENCE;
  for (const segment of [
    [a.x0, a.z0, a.x1, a.z0], [a.x0, a.z1, a.x1, a.z1],
    [a.x0, a.z0, a.x0, a.z1], [a.x1, a.z0, a.x1, a.z1],
  ]) {
    const [sx0, sz0, sx1, sz1] = segment;
    assert.ok(!overlaps([Math.min(sx0, sx1) - .3, Math.min(sz0, sz1) - .3,
      Math.max(sx0, sx1) + .3, Math.max(sz0, sz1) + .3]));
  }
  assert.ok(!overlaps(VORON_GALLERY.rect));
  for (const f of VORON_ARRAY_FOUNDATIONS)
    assert.ok(!overlaps([f.x - f.w / 2, f.z - f.d / 2, f.x + f.w / 2, f.z + f.d / 2]));
  for (const array of VORON_ARRAYS)
    assert.ok(z0 > array.z + array.standoff + 6,
      `${array.id} intersects S-1 processing hall`);

  for (const [x, z] of [[-48, -116], [-48, -113], [-44, -110], [-42, -110],
    [-33, -110], [-22, -110], [-20, -110], [-18, -113], [-16, -113],
    [-18, -107], [-16, -107], [-16, -104], [-32, -104], [-32, -106]]) {
    const p = new THREE.Vector3(x, 1.85, z);
    assert.ok(p.distanceTo(resolveVoronCollision(p.clone(), .34, .15)) < .01,
      `S-1 route blocked at ${x}, ${z}`);
  }
});

test("C-1 cable house has clear south and east entrances and service aisles", () => {
  const house = VORON_BUILDINGS.find(b => b.id === "cable-head-c1");
  assert.ok(house);
  assert.equal(house.doors.length, 2);
  for (const [x, z] of [
    [2, -122.8], [2, -123.5], [2, -124.3], [2, -127],
    [2, -130.4], [7.5, -127], [10, -126.5], [11.5, -126.5],
    [12, -126.5], [12.7, -126.5],
  ]) {
    const p = new THREE.Vector3(x, 1.8, z);
    assert.ok(p.distanceTo(resolveVoronCollision(p.clone(), .34, .15)) < .01,
      `C-1 route blocked at ${x}, ${z}`);
  }
});

test("site roads form one connected network without cutting through buildings", () => {
  const rect = (r) => [r.x - r.w / 2, r.z - r.d / 2, r.x + r.w / 2, r.z + r.d / 2];
  const overlap = (a, b) => [
    Math.min(a[2], b[2]) - Math.max(a[0], b[0]),
    Math.min(a[3], b[3]) - Math.max(a[1], b[1]),
  ];
  for (const road of VORON_ROADS) for (const building of VORON_BUILDINGS) {
    const [dx, dz] = overlap(rect(road), building.rect);
    assert.ok(dx < .15 || dz < .15, `${road.id} cuts through ${building.id}`);
  }
  const reached = new Set(["gate-spine"]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const road of VORON_ROADS) {
      if (reached.has(road.id)) continue;
      if (VORON_ROADS.some(other => reached.has(other.id) && overlap(rect(road), rect(other)).every(v => v >= -.01))) {
        reached.add(road.id);
        changed = true;
      }
    }
  }
  assert.deepEqual(VORON_ROADS.filter(r => !reached.has(r.id)).map(r => r.id), []);
  const entrance = VORON_ROADS.find(r => r.id === "gate-spine");
  const approach = VORON_ROADS.find(r => r.id === "forest-approach");
  const residence = VORON_ROADS.find(r => r.id === "garrison-north");
  const residenceLink = VORON_ROADS.find(r => r.id === "garrison-entrance-link");
  assert.ok(entrance && approach && residence && residenceLink);
  assert.ok(overlap(rect(entrance), rect(residenceLink)).every(v => v >= -.01));
  assert.ok(overlap(rect(residence), rect(residenceLink)).every(v => v >= -.01));
  assert.ok(overlap(rect(entrance), rect(approach)).every(v => v >= -.01));
  assert.ok(rect(approach)[3] >= 480, "forest approach should recede beyond the checkpoint");
  const arrayGate = VORON_ROADS.find(r => r.id === "array-gate");
  assert.ok(arrayGate);
  assert.ok(arrayGate.x - arrayGate.w / 2 > -64 && arrayGate.x + arrayGate.w / 2 < -56);
});

test("array service gate blocks its opening until opened", () => {
  const atGate = new THREE.Vector3(-60, 1.7, -120);
  const shut = resolveVoronCollision(atGate.clone(), .34, 0, false, false);
  const open = resolveVoronCollision(atGate.clone(), .34, 0, false, true);
  assert.ok(shut.distanceTo(atGate) > .1);
  assert.ok(open.distanceTo(atGate) < .01);
});
