// One-off migration: case shells toggle their survey/map panel on a hardcoded
// KeyM. Route them through the shared survey binding and the SURVEY context so
// the panel owns input while it is open and reacquires pointer lock on close.
import { readFileSync, writeFileSync } from "node:fs";

const files = [
  {
    file: "components/case13/VeyrskShell.tsx",
    state: "isMapOpen",
    set: "setIsMapOpen",
    handler: "handleKeyDown",
    extra: "",
  },
  {
    file: "components/case15/KalyraShell.tsx",
    state: "isMapOpen",
    set: "setIsMapOpen",
    handler: "handleKeyDown",
    extra: "",
  },
  {
    file: "components/case12/KamenShell.tsx",
    state: "mapOpen",
    set: "setMapOpen",
    handler: "onKey",
    extra: "",
  },
  {
    file: "components/case14/VoronShell.tsx",
    state: "mapOpen",
    set: "setMapOpen",
    handler: "onKey",
    extra: '        setLookMode("idle");\n',
  },
  {
    file: "components/case09/HashimaShell.tsx",
    state: "map",
    set: "setMap",
    handler: "key",
    extra: "",
  },
  {
    file: "components/case04/WittenoomShell.tsx",
    state: "panel",
    set: "setPanel",
    handler: "key",
    extra: "",
  },
];

for (const cfg of files) {
  let src = readFileSync(cfg.file, "utf8");
  const before = src;

  const oldBlock = `      if (e.code === "KeyM" && !e.repeat) {\n        document.exitPointerLock?.();\n${cfg.extra}        ${cfg.set}((v) => !v);\n      }`;
  const newBlock =
    `      if (!e.repeat && inputManager.settings.bindings.survey.includes(e.code)) {\n` +
    `        const ctx = inputManager.getContext();\n` +
    `        const allowed = ${cfg.state}\n` +
    `          ? ctx === "SURVEY"\n` +
    `          : ctx === "EXPLORATION" || ctx === "AWAITING_POINTER_LOCK" || ctx === "LOADING";\n` +
    `        if (allowed) {\n` +
    `          e.preventDefault();\n` +
    `          ${cfg.extra}          ${cfg.set}((v) => !v);\n` +
    `        }\n` +
    `      }`;

  if (!src.includes(oldBlock)) {
    console.log(`SKIP (handler pattern missing): ${cfg.file}`);
    continue;
  }
  src = src.replace(oldBlock, newBlock);

  // Context transition effect, inserted before the shell's return.
  const guard = `  useEffect(() => {\n    if (!${cfg.state}) return;\n    inputManager.setContext("SURVEY");\n  }, [${cfg.state}]);`;
  src = src.replace(`\n  return (\n    <div className={styles.shell}>`, `\n${guard}\n\n  return (\n    <div className={styles.shell}>`);

  if (!src.includes('from "@/lib/input/InputManager"')) {
    const match = src.match(/^import .* from "[^"]+";$/m);
    src = src.replace(
      match[0],
      `${match[0]}\nimport { inputManager } from "@/lib/input/InputManager";`,
    );
  }

  if (src === before) {
    console.log(`unchanged: ${cfg.file}`);
    continue;
  }
  writeFileSync(cfg.file, src);
  console.log(`patched: ${cfg.file}`);
}
