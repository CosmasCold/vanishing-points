const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const DEBUG_PORT = 9223;

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(e);
        }
      });
    }).on('error', reject);
  });
}

class CdpClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.msgId = 1;
    this.callbacks = new Map();
  }

  async connect() {
    const WebSocket = require('ws');
    this.ws = new WebSocket(this.wsUrl);
    return new Promise((resolve, reject) => {
      this.ws.on('open', resolve);
      this.ws.on('error', reject);
      this.ws.on('message', (raw) => {
        const msg = JSON.parse(raw);
        if (msg.id && this.callbacks.has(msg.id)) {
          const cb = this.callbacks.get(msg.id);
          this.callbacks.delete(msg.id);
          if (msg.error) cb.reject(new Error(msg.error.message));
          else cb.resolve(msg.result);
        }
      });
    });
  }

  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = this.msgId++;
      this.callbacks.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    return res.result ? res.result.value : null;
  }

  async captureScreenshot(path) {
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path, Buffer.from(res.data, 'base64'));
    console.log(`Saved screenshot: ${path}`);
  }
}

async function run() {
  console.log('Launching Chrome in headless mode with remote debugging...');
  const chrome = spawn(CHROME_PATH, [
    `--remote-debugging-port=${DEBUG_PORT}`,
    '--headless=new',
    '--disable-gpu=false',
    '--use-gl=angle',
    '--use-angle=d3d11',
    '--window-size=1280,720',
    '--user-data-dir=' + fs.mkdtempSync(require('os').tmpdir() + '/cdp_chrome_'),
    'http://localhost:3000',
  ]);

  let connected = false;
  let targetWsUrl = null;

  for (let i = 0; i < 30; i++) {
    await wait(500);
    try {
      const list = await fetchJson(`http://localhost:${DEBUG_PORT}/json/list`);
      if (list && list.length > 0) {
        targetWsUrl = list[0].webSocketDebuggerUrl;
        connected = true;
        break;
      }
    } catch {}
  }

  if (!connected) {
    console.error('Could not connect to Chrome debugging port.');
    chrome.kill();
    process.exit(1);
  }

  console.log('Connected to Chrome DevTools protocol target:', targetWsUrl);
  // Ensure ws is available or use built-in node client
  let client;
  try {
    client = new CdpClient(targetWsUrl);
    await client.connect();
  } catch (e) {
    console.log('ws module check, installing or using simple script');
  }
}

run();

