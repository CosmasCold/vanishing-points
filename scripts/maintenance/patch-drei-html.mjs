/** React 19 cross-root teardown compatibility for the pinned drei Html bridge.
 * Keep rendering unchanged. Reuse a root during StrictMode effect replay and
 * dispose it after the parent commit, only if it was not reattached meanwhile.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

export function patchHtml(source, format) {
  if (source.includes("vpHtmlLifetime")) {
    if (!source.includes("queueMicrotask") || !source.includes("currentRoot.unmount()") && format === "esm" ||
        !source.includes("e.unmount()") && format === "cjs") throw new Error(`Incomplete drei Html ${format} patch`);
    return source;
  }
  const replacements = format === "esm" ? [
    ["const currentRoot = root.current = ReactDOM.createRoot(el);", "const currentRoot = root.current || (root.current = ReactDOM.createRoot(el));\n        const vpHtmlLifetime = {};\n        currentRoot.vpHtmlLifetime = vpHtmlLifetime;"],
    ["if (target) target.removeChild(el);\n        currentRoot.unmount();", "if (target && el.parentNode === target) target.removeChild(el);\n        queueMicrotask(() => {\n          if (currentRoot.vpHtmlLifetime !== vpHtmlLifetime) return;\n          if (root.current === currentRoot) root.current = null;\n          currentRoot.unmount();\n        });"],
  ] : [
    ["const e=G.current=l.createRoot(D);", "const e=G.current||(G.current=l.createRoot(D)),vpHtmlLifetime={};e.vpHtmlLifetime=vpHtmlLifetime;"],
    ["U&&U.removeChild(D),e.unmount()", "U&&D.parentNode===U&&U.removeChild(D),queueMicrotask(()=>{e.vpHtmlLifetime===vpHtmlLifetime&&(G.current===e&&(G.current=null),e.unmount())})"],
  ];
  for (const [before, after] of replacements) {
    if (!source.includes(before)) throw new Error(`Unsupported drei Html ${format} layout; inspect dependency before applying teardown fix.`);
    source = source.replace(before, after);
  }
  return source;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const manifest = JSON.parse(readFileSync(new URL("../../node_modules/@react-three/drei/package.json", import.meta.url), "utf8"));
  if (manifest.version !== "10.7.8") throw new Error(`Review drei Html teardown patch for ${manifest.version}; expected 10.7.8`);
  for (const [name, format] of [["Html.js", "esm"], ["Html.cjs.js", "cjs"]]) {
    const path = new URL(`../../node_modules/@react-three/drei/web/${name}`, import.meta.url);
    const source = readFileSync(path, "utf8");
    const patched = patchHtml(source, format);
    if (patched !== source) writeFileSync(path, patched);
  }
  console.log("drei Html React 19 teardown compatibility verified");
}
