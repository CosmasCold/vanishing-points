// One-off migration: camera/controller mount code must not clobber an active UI
// context (terminal, survey, dossier...) when its effect re-runs. Replace the
// inline "pointerLockElement === x ? EXPLORATION : AWAITING" initialization with
// InputManager.syncContextFromPointerLock().
import { readFileSync, writeFileSync } from "node:fs";

const files = [
  "components/archive/ArchiveRoomBlockout.tsx",
  "components/case01/StElmoCamera.tsx",
  "components/case02/BodieCamera.tsx",
  "components/case02/FalkenruhCamera.tsx",
  "components/case03/BorovskoCamera.tsx",
  "components/case06/CanfrancCamera.tsx",
  "components/case08/VallencourtCamera.tsx",
  "components/case12/KamenCamera.tsx",
  "components/case12/NaraDreamlandCamera.tsx",
  "components/case13/VeyrskCamera.tsx",
  "components/case14/VoronCamera.tsx",
  "components/case15/KalyraCamera.tsx",
];

const pattern =
  /inputManager\.setContext\(\s*document\.pointerLockElement === ([\w.]+)\s*\?\s*"EXPLORATION"\s*:\s*"AWAITING_POINTER_LOCK",?\s*\);/g;

for (const file of files) {
  const src = readFileSync(file, "utf8");
  const hits = src.match(pattern);
  if (!hits) {
    console.log(`SKIP (no match): ${file}`);
    continue;
  }
  const next = src.replace(pattern, "inputManager.syncContextFromPointerLock();");
  writeFileSync(file, next);
  console.log(`patched ${hits.length}x: ${file}`);
}

// TerrainLocomotion guards with LOADING/TRANSITION before syncing.
const terrain = "components/shared/TerrainLocomotion.tsx";
let t = readFileSync(terrain, "utf8");
const terrainOld = t.includes("inputManager.setContext(document.pointerLockElement === gl.domElement ? \"EXPLORATION\" : \"AWAITING_POINTER_LOCK\");");
if (terrainOld) {
  t = t.replace(
    "inputManager.setContext(document.pointerLockElement === gl.domElement ? \"EXPLORATION\" : \"AWAITING_POINTER_LOCK\");",
    "inputManager.syncContextFromPointerLock();",
  );
  writeFileSync(terrain, t);
  console.log(`patched: ${terrain}`);
}
