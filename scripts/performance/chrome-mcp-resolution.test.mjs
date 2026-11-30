import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { ChromeMcpClient, resolveServer } from "./chrome-mcp.mjs";

function sandbox(t) {
  const folder = mkdtempSync(join(tmpdir(), "vp-chrome-resolution-"));
  const before = { override: process.env.VP_CHROME_MCP_PATH, cache: process.env.npm_config_cache };
  delete process.env.VP_CHROME_MCP_PATH;
  process.env.npm_config_cache = folder;
  t.after(() => {
    for (const [name, value] of [["VP_CHROME_MCP_PATH", before.override], ["npm_config_cache", before.cache]]) {
      if (value === undefined) delete process.env[name]; else process.env[name] = value;
    }
    rmSync(folder, { recursive: true, force: true });
  });
  return folder;
}

test("npm cache resolver selects newest declared binary rather than hash order", (t) => {
  const folder = sandbox(t);
  function pkg(hash, version, bin, present = true) {
    const dir = join(folder, "_npx", hash, "node_modules", "chrome-devtools-mcp");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "package.json"), JSON.stringify({ version, bin: { "chrome-devtools-mcp": bin } }));
    if (present) writeFileSync(join(dir, bin), "");
    return join(dir, bin);
  }
  pkg("zzz", "1.9.0", "older.js");
  const newest = pkg("aaa", "1.14.0", "current.js");
  pkg("bbb", "1.15.0", "missing.js", false);
  assert.equal(resolveServer(), newest);
});

test("missing explicit binary fails with its actual path", (t) => {
  const folder = sandbox(t);
  process.env.VP_CHROME_MCP_PATH = join(folder, "missing.mjs");
  assert.throws(resolveServer, /VP_CHROME_MCP_PATH does not exist/);
});

test("server exit rejects pending and future requests", async (t) => {
  const folder = sandbox(t);
  const path = join(folder, "exits.mjs");
  writeFileSync(path, "process.exit(7);");
  process.env.VP_CHROME_MCP_PATH = path;
  const client = new ChromeMcpClient();
  t.after(() => client.close());
  await assert.rejects(client.init(), /Browser MCP exited \(7\)/);
  await assert.rejects(client.send("tools/list"), /Browser MCP exited \(7\)/);
});
