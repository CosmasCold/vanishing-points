import * as THREE from "three";
import { getArchiveSubsceneAt } from "@/lib/archive/archiveSubsceneLayout";
import {
  DEPARTMENT_VISIBILITY_TARGETS,
  PORTAL_CARREL_TO_REPO,
  PORTAL_REPO_TO_CORRIDOR,
  PORTAL_REPO_TO_WEST_CORRIDOR,
  PORTAL_TJUNCTION_TO_RECORDS,
  PORTAL_TJUNCTION_TO_STAIRWELL,
  PORTAL_STAIRWELL_TO_FLOOR2,
  PORTAL_STAIRWELL_TO_FLOOR1,
  PORTAL_STAIRWELL_TO_BASEMENT,
  PORTAL_STAIRWELL_TO_FLOOR4,
} from "@/lib/archive/spatialHierarchy";

const projection = new THREE.Matrix4(), frustum = new THREE.Frustum();
// Conservative loading envelope, not collision geometry. A glazed repository
// door remains a sightline even while closed, in every viewing direction.
const eastMainHall = new THREE.Box3(new THREE.Vector3(4.4, -.5, 8.5), new THREE.Vector3(23, 4, 12));
const westMainHall = new THREE.Box3(new THREE.Vector3(-23, -.5, 8.5), new THREE.Vector3(-4.4, 4, 12));

/** Closed portals request rehydration by sightline, with a release safety apron.
 * Open connections always overlap. Preparation is never a doorway input gate. */
export function archiveSubsceneDemand(camera: THREE.Camera, carrelOpen: boolean, openDoors: ReadonlySet<string>, feetPosition = camera.position) {
  projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(projection);
  const position = feetPosition;
  const occupied = getArchiveSubsceneAt(position);
  const attention = (portal: THREE.Box3) => portal.distanceToPoint(camera.position) < 5 || frustum.intersectsBox(portal);
  let core = occupied === "carrel-repository", east = occupied === "east-corridor", west = occupied === "west-corridor", stairwell = occupied === "stairwell", floor2 = occupied === "floor2", floor1 = occupied === "floor1", basement = occupied === "basement", floor4 = occupied === "floor4";
  if (core) {
    // Only the opaque internal Carrel leaf can hide the connected east/west scenes.
    const pastCarrel = position.z >= 6 || carrelOpen || PORTAL_CARREL_TO_REPO.distanceToPoint(camera.position) < 5;
    east = pastCarrel;
    west = pastCarrel;
  } else if (east) {
    const room = DEPARTMENT_VISIBILITY_TARGETS.find(target => target.wing === "east" &&
      position.x >= target.bounds.minX && position.x <= target.bounds.maxX && position.z >= target.bounds.minZ && position.z <= target.bounds.maxZ);
    if (room) core = openDoors.has(room.doorKey) || room.portal.distanceToPoint(camera.position) < 5;
    else if (position.z < 1.25) core = openDoors.has("RECORDS ROOM") || PORTAL_TJUNCTION_TO_RECORDS.distanceToPoint(camera.position) < 5;
    else core = eastMainHall.distanceToPoint(camera.position) < 5 || attention(PORTAL_REPO_TO_CORRIDOR);
    west = core;
    stairwell = openDoors.has("STAIRWELL") || PORTAL_TJUNCTION_TO_STAIRWELL.distanceToPoint(camera.position) < 6 || (position.x > 18 && position.z > 12 && attention(PORTAL_TJUNCTION_TO_STAIRWELL));
  } else if (west) {
    const room = DEPARTMENT_VISIBILITY_TARGETS.find(target => target.wing === "west" &&
      position.x >= target.bounds.minX && position.x <= target.bounds.maxX && position.z >= target.bounds.minZ && position.z <= target.bounds.maxZ);
    if (room) core = openDoors.has(room.doorKey) || room.portal.distanceToPoint(camera.position) < 5;
    else core = westMainHall.distanceToPoint(camera.position) < 5 || attention(PORTAL_REPO_TO_WEST_CORRIDOR);
    east = core;
  } else if (stairwell) {
    east = openDoors.has("STAIRWELL") || PORTAL_TJUNCTION_TO_STAIRWELL.distanceToPoint(camera.position) < 5;
    floor2 = (position.y < -1.5 && position.y > -6.5) || attention(PORTAL_STAIRWELL_TO_FLOOR2);
    floor1 = (position.y < -5.5 && position.y > -10.5) || attention(PORTAL_STAIRWELL_TO_FLOOR1);
    basement = position.y < -9.5 || attention(PORTAL_STAIRWELL_TO_BASEMENT);
    floor4 = position.y > 1.5 || attention(PORTAL_STAIRWELL_TO_FLOOR4);
    core = false;
    west = false;
  } else if (floor2) {
    stairwell = PORTAL_STAIRWELL_TO_FLOOR2.distanceToPoint(camera.position) < 6 || attention(PORTAL_STAIRWELL_TO_FLOOR2);
    east = false;
    core = false;
    west = false;
  } else if (floor1) {
    stairwell = PORTAL_STAIRWELL_TO_FLOOR1.distanceToPoint(camera.position) < 6 || attention(PORTAL_STAIRWELL_TO_FLOOR1);
    east = false;
    core = false;
    west = false;
  } else if (basement) {
    stairwell = PORTAL_STAIRWELL_TO_BASEMENT.distanceToPoint(camera.position) < 6 || attention(PORTAL_STAIRWELL_TO_BASEMENT);
    east = false;
    core = false;
    west = false;
  } else if (floor4) {
    stairwell = PORTAL_STAIRWELL_TO_FLOOR4.distanceToPoint(camera.position) < 6 || attention(PORTAL_STAIRWELL_TO_FLOOR4);
    east = false;
    core = false;
    west = false;
  } else {
    stairwell = false;
    east = false;
    core = false;
    west = false;
  }
  return { occupied, "carrel-repository": core, "east-corridor": east, "west-corridor": west, stairwell, floor2, floor1, basement, floor4 };
}
