// One-off migration: Canfranc + Voron cameras use their own pointer-lock
// acquisition. Route them through the central InputManager without changing
// their locomotion, fallback look mode, or case-specific behaviour.
import { readFileSync, writeFileSync } from "node:fs";

const CANFRANC = "components/case06/CanfrancCamera.tsx";
const VORON = "components/case14/VoronCamera.tsx";

function addImport(src, anchor) {
  if (src.includes('from "@/lib/input/InputManager"')) return src;
  return src.replace(anchor, `${anchor}\nimport { inputManager } from "@/lib/input/InputManager";`);
}

let src = readFileSync(CANFRANC, "utf8");
src = addImport(src, 'import { updateCameraWithKeystone } from "../shared/ArchitecturalKeystoneProjection";');
src = src.replace(
  "    const onPointerDown = () => {\n      if (!isLocked && !inputBlocked) {\n        dom.requestPointerLock?.();\n      }\n    };",
  "    const onPointerDown = () => {\n      if (!isLocked && !inputBlocked) inputManager.requestGameplayPointerLock(dom);\n    };",
);
src = src.replace(
  "    const onLockChange = () => {\n      isLocked = document.pointerLockElement === dom;\n    };",
  '    const onLockChange = () => {\n      isLocked = document.pointerLockElement === dom;\n      if (!isLocked && inputManager.getContext() === "EXPLORATION") {\n        inputManager.setContext("AWAITING_POINTER_LOCK");\n      }\n    };',
);
src = src.replace(
  "      yaw.current -= e.movementX * UNIFIED_LOCOMOTION.MOUSE_SENSITIVITY;\n      pitch.current -= e.movementY * UNIFIED_LOCOMOTION.MOUSE_SENSITIVITY;",
  "      const sens = inputManager.settings.mouseSensitivity;\n      const pitchSign = inputManager.settings.invertY ? 1 : -1;\n      yaw.current -= e.movementX * sens;\n      pitch.current += pitchSign * e.movementY * sens;",
);
src = src.replace(
  "    const onKeyDown = (e: KeyboardEvent) => {\n      keys.current[e.code] = true;\n    };",
  '    const onKeyDown = (e: KeyboardEvent) => {\n      if (inputManager.getContext() !== "EXPLORATION") return;\n      keys.current[e.code] = true;\n    };',
);
src = src.replace(
  '    dom.addEventListener("pointerdown", onPointerDown);',
  '    inputManager.attachCanvas(dom);\n    inputManager.setContext(\n      document.pointerLockElement === dom ? "EXPLORATION" : "AWAITING_POINTER_LOCK",\n    );\n    dom.addEventListener("pointerdown", onPointerDown);',
);
src = src.replace(
  '      window.removeEventListener("keyup", onKeyUp);\n    };',
  '      window.removeEventListener("keyup", onKeyUp);\n      inputManager.attachCanvas(null);\n      inputManager.clearAllInput();\n      if (document.pointerLockElement === dom) document.exitPointerLock?.();\n    };',
);
writeFileSync(CANFRANC, src);
console.log(`patched: ${CANFRANC}`);

src = readFileSync(VORON, "utf8");
src = addImport(src, 'import { updateCameraWithKeystone } from "../shared/ArchitecturalKeystoneProjection";');
src = src.replace(
  "      if (document.pointerLockElement !== dom) {\n        try {\n          const request = dom.requestPointerLock?.();\n          if (request && typeof request.catch === \"function\") request.catch(() => undefined);\n        } catch {",
  "      if (document.pointerLockElement !== dom) {\n        try {\n          inputManager.requestGameplayPointerLock(dom);\n        } catch {",
);
writeFileSync(VORON, src);
console.log(`patched: ${VORON}`);
