// Node filesystem adapter for asset/world validation.
// Paths are resolved inside the repository; the public prefix is stripped.
import { existsSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

export function createNodeAssetFs(root) {
  const projectRoot = resolve(root);
  const publicRoot = join(projectRoot, "public");
  return {
    publicPath(url) {
      return join(publicRoot, url.replace(/^\//, ""));
    },
    exists(path) {
      return existsSync(path);
    },
    size(path) {
      try {
        return statSync(path).size;
      } catch {
        return 0;
      }
    },
    readBinary(path) {
      return new Uint8Array(readFileSync(path));
    },
    readText(path) {
      return readFileSync(path, "utf8");
    },
  };
}
