import { spawn } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { createRequire } from "node:module";

function packageBin(pkg) {
  const metadata = JSON.parse(readFileSync(pkg, "utf8"));
  const bin = typeof metadata.bin === "string" ? metadata.bin : metadata.bin?.["chrome-devtools-mcp"];
  if (!bin) return null;
  const path = resolve(dirname(pkg), bin);
  return existsSync(path) ? { path, version: metadata.version || "0" } : null;
}

export function resolveServer() {
  if (process.env.VP_CHROME_MCP_PATH) {
    const path = resolve(process.env.VP_CHROME_MCP_PATH);
    if (!existsSync(path)) throw new Error(`VP_CHROME_MCP_PATH does not exist: ${path}`);
    return path;
  }
  const require = createRequire(import.meta.url);
  try {
    const installed = packageBin(require.resolve("chrome-devtools-mcp/package.json"));
    if (installed) return installed.path;
  } catch { /* Try the npm exec cache when not installed in this project. */ }
  const cache = process.env.npm_config_cache || join(process.env.LOCALAPPDATA || "", "npm-cache");
  const root = join(cache, "_npx");
  const candidates = [];
  const problems = [];
  if (existsSync(root)) {
    for (const entry of readdirSync(root)) {
      const pkg = join(root, entry, "node_modules", "chrome-devtools-mcp", "package.json");
      try {
        const candidate = packageBin(pkg);
        if (candidate) candidates.push(candidate);
      } catch (error) {
        if (error.code !== "ENOENT") problems.push(`${pkg}: ${error.message}`);
      }
    }
  }
  // npm cache directory hashes have no relationship to installed versions.
  candidates.sort((a, b) => b.version.localeCompare(a.version, "en", { numeric: true }));
  if (candidates.length) return candidates[0].path;
  throw new Error(`Browser verification requires chrome-devtools-mcp. Searched ${root}. Run npm exec --yes --package=chrome-devtools-mcp -- chrome-devtools-mcp --version or set VP_CHROME_MCP_PATH.${problems.length ? ` Read failures: ${problems.join("; ")}` : ""}`);
}

const DEFAULT_SERVER_ARGS = ["--allow-unrestricted-paths"];

export class ChromeMcpClient {
  constructor(args = []) {
    this.process = spawn(process.execPath, [resolveServer(), ...DEFAULT_SERVER_ARGS, ...args], {
      stdio: ["pipe", "pipe", "inherit"],
    });
    this.buffer = "";
    this.requestId = 1;
    this.pending = new Map();
    const fail = (error) => {
      this.failure = error;
      for (const request of this.pending.values()) request.reject(error);
      this.pending.clear();
    };
    this.process.on("error", fail);
    this.process.on("exit", (code) => fail(new Error(`Browser MCP exited (${code})`)));
    this.process.stdin.on("error", fail);

    this.process.stdout.on("data", (chunk) => {
      this.buffer += chunk.toString();
      const lines = this.buffer.split("\n");
      this.buffer = lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const msg = JSON.parse(line);
          if (msg.id && this.pending.has(msg.id)) {
            const { resolve, reject } = this.pending.get(msg.id);
            this.pending.delete(msg.id);
            if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
            else resolve(msg.result);
          }
        } catch {
          // Non-JSON or log lines
        }
      }
    });
  }

  send(method, params = {}) {
    if (this.failure) return Promise.reject(this.failure);
    return new Promise((resolve, reject) => {
      const id = this.requestId++;
      this.pending.set(id, { resolve, reject });
      const payload = JSON.stringify({ jsonrpc: "2.0", id, method, params });
      this.process.stdin.write(payload + "\n");
    });
  }

  notify(method, params = {}) {
    const payload = JSON.stringify({ jsonrpc: "2.0", method, params });
    this.process.stdin.write(payload + "\n");
  }

  async init() {
    await this.send("initialize", {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: "antigravity-mcp-client", version: "1.0" },
    });
    this.notify("notifications/initialized");
  }

  async callTool(name, args = {}) {
    const res = await this.send("tools/call", { name, arguments: args });
    return res;
  }

  async listPages() {
    return this.callTool("list_pages");
  }

  async newPage(url) {
    return this.callTool("new_page", { url });
  }

  async navigatePage(url, pageId = 1) {
    return this.callTool("navigate_page", { url, pageId });
  }

  async evaluateScript(fn, pageId = 1, options = {}) {
    return this.callTool("evaluate_script", { function: fn, pageId, waitForStableDom: false, ...options });
  }

  async takeScreenshot(filePath, pageId = 1) {
    return this.callTool("take_screenshot", { filePath, pageId });
  }

  async startTrace(pageId = 1) {
    return this.callTool("performance_start_trace", { pageId });
  }

  async stopTrace(filePath, pageId = 1) {
    return this.callTool("performance_stop_trace", { pageId, filePath });
  }

  async takeHeapSnapshot(filePath) {
    return this.callTool("take_heapsnapshot", { filePath });
  }

  close() {
    this.process.kill();
  }
}

// Standalone CLI runner
if (process.argv[1]?.endsWith("chrome-mcp.mjs") && process.argv[2]) {
  const toolName = process.argv[2];
  const toolArgs = process.argv[3] ? JSON.parse(process.argv[3]) : {};
  const client = new ChromeMcpClient();
  try {
    await client.init();
    const result = await client.callTool(toolName, toolArgs);
    console.log(JSON.stringify(result, null, 2));
  } catch (err) {
    console.error("MCP Tool Call Error:", err);
    process.exit(1);
  } finally {
    client.close();
  }
}
