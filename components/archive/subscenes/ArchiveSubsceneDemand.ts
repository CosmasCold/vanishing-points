import * as THREE from "three";
import { getArchiveSubsceneAt } from "@/lib/archive/archiveSubsceneLayout";
import { DEPARTMENT_VISIBILITY_TARGETS, PORTAL_CARREL_TO_REPO, PORTAL_REPO_TO_CORRIDOR, PORTAL_TJUNCTION_TO_RECORDS } from "@/lib/archive/spatialHierarchy";

const projection = new THREE.Matrix4(), frustum = new THREE.Frustum();
// Conservative loading envelope, not collision geometry. A glazed repository
// door remains a sightline even while closed, in every viewing direction.
const eastMainHall = new THREE.Box3(new THREE.Vector3(4.4, -.5, 8.5), new THREE.Vector3(23, 4, 12));

/** Closed portals request rehydration by sightline, with a release safety apron.
 * Open connections always overlap. Preparation is never a doorway input gate. */
export function archiveSubsceneDemand(camera: THREE.Camera, carrelOpen: boolean, openDoors: ReadonlySet<string>, feetPosition = camera.position) {
  projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(projection);
  const position = feetPosition;
  const occupied = getArchiveSubsceneAt(position);
  const attention = (portal: THREE.Box3) => portal.distanceToPoint(camera.position) < 5 || frustum.intersectsBox(portal);
  let core = occupied === "carrel-repository", east = occupied === "east-corridor";
  if (core) {
    // Only the opaque internal Carrel leaf can hide the connected east scene.
    east = position.z >= 6 || carrelOpen || PORTAL_CARREL_TO_REPO.distanceToPoint(camera.position) < 5;
  } else if (east) {
    const room = DEPARTMENT_VISIBILITY_TARGETS.find(target => target.wing === "east" &&
      position.x >= target.bounds.minX && position.x <= target.bounds.maxX && position.z >= target.bounds.minZ && position.z <= target.bounds.maxZ);
    if (room) core = openDoors.has(room.doorKey) || room.portal.distanceToPoint(camera.position) < 5;
    else if (position.z < 1.25) core = openDoors.has("RECORDS ROOM") || PORTAL_TJUNCTION_TO_RECORDS.distanceToPoint(camera.position) < 5;
    else core = eastMainHall.distanceToPoint(camera.position) < 5 || attention(PORTAL_REPO_TO_CORRIDOR);
  }
  else if (occupied === "west-corridor") {
    // This actor has not been converted. Keep the complete connection while
    // its glazing can expose the Repository and the opposing wing.
    core = true; east = true;
  } else {
    // The six unconverted actors retain their native path. An open stair door
    // conservatively retains the east connection, including cross-boundary light.
    east = openDoors.has("STAIRWELL"); core = east;
  }
  return { occupied, "carrel-repository": core, "east-corridor": east };
}
