// One-off migration: replace hardcoded key-name HUD hints in case shells with the
// shared binding-driven ControlHints component.
import { readFileSync, writeFileSync } from "node:fs";

const edits = [
  {
    file: "components/case04/WittenoomShell.tsx",
    from: `        <span>
          Click to look · WASD / arrows walk · Shift jog · C toggle crouch · F flashlight · Q sidle · E examine
        </span>`,
    to: `        <ControlHints variant="ground" />`,
    importAfter: 'import SharedPostProcessing from "@/components/shared/SharedPostProcessing";',
  },
  {
    file: "components/case05/SedlecShell.tsx",
    from: `      <div className={styles.controls}>
        Click to look · WASD / arrows · Shift jog · C crouch · F flashlight · Q
        sidle · E inspect
      </div>`,
    to: `      <div className={styles.controls}>
        <ControlHints variant="ground" />
      </div>`,
    importAfter: 'import SharedPostProcessing from "@/components/shared/SharedPostProcessing";',
  },
  {
    file: "components/case09/HashimaShell.tsx",
    from: `        <span>
          Click to look · WASD / arrows · Shift jog · C crouch · F flashlight ·
          Q sidle · E return lamp
        </span>`,
    to: `        <ControlHints variant="lamp" />`,
    importAfter: 'import SharedPostProcessing from "@/components/shared/SharedPostProcessing";',
  },
  {
    file: "components/case12/KamenShell.tsx",
    from: `          Click to look · WASD move · Shift jog · C crouch · F flashlight · M survey · E return lamp`,
    to: `          <ControlHints variant="lamp" />`,
    importAfter: 'import SharedPostProcessing from "@/components/shared/SharedPostProcessing";',
  },
  {
    file: "components/case13/VeyrskShell.tsx",
    from: `          Click to look · WASD move · Shift jog · C crouch · F flashlight · M map · E return lamp`,
    to: `          <ControlHints variant="lamp" />`,
    importAfter: 'import SharedPostProcessing from "@/components/shared/SharedPostProcessing";',
  },
  {
    file: "components/case15/KalyraShell.tsx",
    from: `          Click to look · WASD move · Shift jog · C crouch · F flashlight · M map · E return lamp`,
    to: `          <ControlHints variant="lamp" />`,
    importAfter: 'import SharedPostProcessing from "@/components/shared/SharedPostProcessing";',
  },
  {
    file: "components/case14/VoronShell.tsx",
    from: `            : "Click to look · WASD move · Shift jog · C crouch · F flashlight · M survey · E gate / return lamp"}`,
    to: `            : <ControlHints variant="lamp" />}`,
    importAfter: 'import SharedPostProcessing from "@/components/shared/SharedPostProcessing";',
  },
  {
    file: "components/case08/VallencourtShell.tsx",
    from: `        <span className={styles.controlsHint}>
          {lookMode === "fallback"
            ? "Mouse look active · Move to orient · Esc release"
            : "Click to look · WASD move · Shift jog · C crouch · F flashlight · M dossier · E inspect / secret panels"}
        </span>`,
    to: `        <span className={styles.controlsHint}>
          {lookMode === "fallback"
            ? "Mouse look active · Move to orient · Esc release"
            : <ControlHints variant="dossier" />}
        </span>`,
    importAfter: 'import SharedPostProcessing from "@/components/shared/SharedPostProcessing";',
  },
  {
    file: "components/case02/FalkenruhShell.tsx",
    from: `        <span><strong className={styles.hudKey}>WASD</strong> Move</span>
        <span><strong className={styles.hudKey}>Shift</strong> Sprint</span>
        <span><strong className={styles.hudKey}>C</strong> Crouch</span>
        <span><strong className={styles.hudKey}>F</strong> Flashlight</span>
        <span><strong className={styles.hudKey}>M</strong> Site Survey</span>
        <span><strong className={styles.hudKey}>E</strong> Return Lamp</span>`,
    to: `        <ControlHints variant="lamp" />`,
    importAfter: 'import SharedPostProcessing from "../shared/SharedPostProcessing";',
  },
];

for (const edit of edits) {
  let src = readFileSync(edit.file, "utf8");
  if (!src.includes(edit.from)) {
    console.log(`SKIP (pattern missing): ${edit.file}`);
    continue;
  }
  src = src.replace(edit.from, edit.to);
  if (!src.includes('from "@/components/shared/ControlHints"')) {
    if (src.includes(edit.importAfter)) {
      src = src.replace(
        edit.importAfter,
        `${edit.importAfter}\nimport ControlHints from "@/components/shared/ControlHints";`,
      );
    } else {
      src = src.replace(
        /^("use client";\n)/,
        `$1\nimport ControlHints from "@/components/shared/ControlHints";\n`,
      );
    }
  }
  writeFileSync(edit.file, src);
  console.log(`patched: ${edit.file}`);
}
