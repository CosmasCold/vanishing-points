import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { Vector3 } from "three";

register(new URL("./ts-resolve-hooks.mjs", import.meta.url));
const { ARCHIVE_SUBSCENES, getArchiveSubsceneAt } = await import("../../lib/archive/archiveSubsceneLayout.ts");

test("the carrel door never splits Carrel and Repository resource ownership", () => {
  for (const z of [0, 5.99, 6, 6.01, 10, 13]) {
    assert.equal(getArchiveSubsceneAt(new Vector3(0, 0, z)), "carrel-repository");
  }
});

test("corridor rooms belong to their complete wing, including the records annex", () => {
  for (const [x, z, region] of [
    [10, 10, "east-corridor"], [12, 14, "east-corridor"], [19, -4, "east-corridor"],
    [-10, 10, "west-corridor"], [-12, 5, "west-corridor"], [-19, 15, "west-corridor"],
  ]) assert.equal(getArchiveSubsceneAt(new Vector3(x, 0, z)), region);
});

test("one shared stairwell connects whole floors rather than individual rooms", () => {
  for (const [y, region] of [[4, "floor4"], [0, "east-corridor"], [-4, "floor2"], [-8, "floor1"], [-12, "basement"]]) {
    assert.equal(getArchiveSubsceneAt(new Vector3(21.64, y, 22)), "stairwell");
    assert.equal(getArchiveSubsceneAt(new Vector3(21.64, y, 18)), region);
  }
  assert.equal(Object.keys(ARCHIVE_SUBSCENES).length, 8);
});

test("the residency graph is reciprocal and contains no invented western stair connection", () => {
  for (const [id, scene] of Object.entries(ARCHIVE_SUBSCENES)) {
    for (const neighbor of scene.neighbors) {
      assert.ok(ARCHIVE_SUBSCENES[neighbor].neighbors.includes(id), `${id} <-> ${neighbor}`);
    }
  }
  assert.deepEqual(ARCHIVE_SUBSCENES["west-corridor"].neighbors, ["carrel-repository"]);
});
