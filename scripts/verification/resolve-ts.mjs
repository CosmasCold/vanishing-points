/**
 * Node ESM resolve hook used only by the locomotion verification scripts.
 * The game's TypeScript uses bundler-style extensionless relative imports, which
 * Node's ESM resolver does not attempt. This maps them to the real .ts files.
 */
import { register } from "node:module";

register(new URL("./ts-resolve-hooks.mjs", import.meta.url));
