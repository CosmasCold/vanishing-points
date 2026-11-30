import { readFileSync, writeFileSync } from "node:fs";

const targets = [
  ["components/case13/VeyrskShell.tsx", "isMapOpen"],
  ["components/case15/KalyraShell.tsx", "isMapOpen"],
  ["components/case12/KamenShell.tsx", "mapOpen"],
  ["components/case14/VoronShell.tsx", "mapOpen"],
  ["components/case09/HashimaShell.tsx", "map"],
  ["components/case04/WittenoomShell.tsx", "panel"],
];

for (const [file, state] of targets) {
  let src = readFileSync(file, "utf8");
  const from = `  useEffect(() => {\n    if (!${state}) return;\n    inputManager.setContext("SURVEY");\n  }, [${state}]);`;
  const to =
    `  useEffect(() => {\n    if (${state}) {\n      inputManager.setContext("SURVEY");\n      return;\n    }\n    if (inputManager.getContext() === "SURVEY") {\n      inputManager.setContext(\n        document.pointerLockElement ? "EXPLORATION" : "AWAITING_POINTER_LOCK",\n      );\n    }\n  }, [${state}]);`;
  if (!src.includes(from)) {
    // Some files already have an existing panel effect; append a fresh one instead.
    console.log(`SKIP (context effect missing): ${file}`);
    continue;
  }
  writeFileSync(file, src.replace(from, to));
  console.log(`patched: ${file}`);
}
