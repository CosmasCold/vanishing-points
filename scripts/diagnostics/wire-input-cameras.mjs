// One-off migration: route the identical pointer-lock/mouse/key handlers in the
// remaining case cameras through the centralized InputManager.
import { readFileSync, writeFileSync } from "node:fs";

const FILES = [
  "components/case12/KamenCamera.tsx",
  "components/case12/NaraDreamlandCamera.tsx",
  "components/case13/VeyrskCamera.tsx",
  "components/case15/KalyraCamera.tsx",
];

const IMPORT = 'import { inputManager } from "@/lib/input/InputManager";\n';

for (const file of FILES) {
  let src = readFileSync(file, "utf8");
  const before = src;

  if (!src.includes('from "@/lib/input/InputManager"')) {
    const lines = src.split("\n");
    let lastImport = -1;
    for (let i = 0; i < lines.length; i += 1) {
      if (/^import\s/.test(lines[i])) lastImport = i;
      // multi-line import blocks end on a line that closes them
      if (lastImport === i && !/;\s*$/.test(lines[i])) {
        let j = i + 1;
        while (j < lines.length && !/;\s*$/.test(lines[j])) j += 1;
        lastImport = j;
        i = j;
      }
    }
    lines.splice(lastImport + 1, 0, IMPORT.trimEnd());
    src = lines.join("\n");
  }

  src = src.replace(
    "if (!isLocked && !inputBlocked) dom.requestPointerLock?.();",
    "if (!isLocked && !inputBlocked) inputManager.requestGameplayPointerLock(dom);",
  );

  src = src.replace(
    "    const dom = gl.domElement;\n    let isLocked = false;",
    '    const dom = gl.domElement;\n    let isLocked = false;\n    inputManager.attachCanvas(dom);\n    inputManager.setContext(\n      document.pointerLockElement === dom ? "EXPLORATION" : "AWAITING_POINTER_LOCK",\n    );',
  );

  src = src.replace(
    '      window.removeEventListener("keyup", onKeyUp);\n    };',
    '      window.removeEventListener("keyup", onKeyUp);\n      inputManager.attachCanvas(null);\n      inputManager.clearAllInput();\n      if (document.pointerLockElement === dom) document.exitPointerLock?.();\n    };',
  );

  src = src.replace(
    "      yaw.current -= e.movementX * UNIFIED_LOCOMOTION.MOUSE_SENSITIVITY;\n      pitch.current -= e.movementY * UNIFIED_LOCOMOTION.MOUSE_SENSITIVITY;",
    "      const sens = inputManager.settings.mouseSensitivity;\n      const pitchSign = inputManager.settings.invertY ? 1 : -1;\n      yaw.current -= e.movementX * sens;\n      pitch.current += pitchSign * e.movementY * sens;",
  );

  src = src.replace(
    '    const onKeyDown = (e: KeyboardEvent) => {\n      keys.current[e.code] = true;\n      keys.current[e.key] = true;\n      if (e.key) keys.current[e.key.toLowerCase()] = true;',
    '    const onKeyDown = (e: KeyboardEvent) => {\n      if (inputManager.getContext() !== "EXPLORATION") return;\n      keys.current[e.code] = true;\n      keys.current[e.key] = true;\n      if (e.key) keys.current[e.key.toLowerCase()] = true;',
  );

  src = src.replace(
    '    const onKeyDown = (e: KeyboardEvent) => {\n      keys.current[e.code] = true;\n      if (e.code === "KeyE" && !inputBlocked && onReturnToArchive) {',
    '    const onKeyDown = (e: KeyboardEvent) => {\n      if (inputManager.getContext() !== "EXPLORATION") return;\n      keys.current[e.code] = true;\n      if (\n        !e.repeat &&\n        inputManager.canDispatchGameplayInteraction() &&\n        inputManager.settings.bindings.interact.includes(e.code) &&\n        onReturnToArchive\n      ) {',
  );

  if (src === before) {
    console.log(`unchanged: ${file}`);
    continue;
  }
  writeFileSync(file, src);
  console.log(`patched: ${file}`);
}
