// Asset and world-definition validation for integrated cases.
//
// Usage: node scripts/verification/validate-world-assets.mjs [--json]
//
// Exits non-zero on errors. Warnings are reported but do not fail the run.
import { register } from "node:module";
import { resolve } from "node:path";
import { createNodeAssetFs } from "./asset-validation-fs.mjs";

register(new URL("./ts-resolve-hooks.mjs", import.meta.url));

const root = resolve(new URL("../../", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const fs = createNodeAssetFs(root);

const { validateWorld, formatValidationReport } = await import("../../lib/assets/assetValidation.ts");
const { createBorovskoWorld } = await import("../../components/case03/borovskoWorld.ts");
const { createWittenoomWorld } = await import("../../components/case04/wittenoomWorld.ts");

const worlds = [createBorovskoWorld(), createWittenoomWorld()];
const reports = [];
const summaries = [];

for (const world of worlds) {
  const report = validateWorld({ definition: world.definition, assets: world.assets }, fs);
  reports.push(report);
  summaries.push({ definition: world.definition, definitionIssues: report.definitionIssues });
  console.log(`\n=== ${world.definition.identity.id} · ${world.definition.identity.title} ===`);
  console.log(
    `definition: ${world.definition.streaming.length} sections, ${world.definition.structures.length} structures, ` +
      `${world.definition.roads.length} roads, ${world.definition.vegetation.length} vegetation groups, ${world.assets.length} assets`,
  );
  console.log(
    formatValidationReport(report.assetReport, [
      { definition: world.definition, definitionIssues: report.definitionIssues },
    ]),
  );
}

const totals = reports.reduce(
  (sum, report) => ({
    checked: sum.checked + report.assetReport.checked,
    glb: sum.glb + report.assetReport.glbChecked,
    textures: sum.textures + report.assetReport.textureChecked,
    bytes: sum.bytes + report.assetReport.bytes,
    errors: sum.errors + report.assetReport.errors + report.definitionIssues.filter((issue) => issue.severity === "error").length,
    warnings:
      sum.warnings +
      report.assetReport.warnings +
      report.definitionIssues.filter((issue) => issue.severity === "warning").length,
  }),
  { checked: 0, glb: 0, textures: 0, bytes: 0, errors: 0, warnings: 0 },
);

console.log(
  `\nSummary: ${totals.checked} assets (${totals.glb} GLB/GLTF, ${totals.textures} textures), ` +
    `${(totals.bytes / (1024 * 1024)).toFixed(1)} MiB on disk; ${totals.errors} error(s), ${totals.warnings} warning(s).`,
);

if (process.argv.includes("--json")) {
  console.log(
    JSON.stringify(
      {
        totals,
        worlds: worlds.map((world, index) => ({
          id: world.definition.identity.id,
          assets: world.assets.length,
          sections: world.definition.streaming.length,
          issues: [
            ...reports[index].definitionIssues,
            ...reports[index].assetReport.issues,
          ],
        })),
      },
      null,
      2,
    ),
  );
}

process.exitCode = totals.errors > 0 ? 1 : 0;
