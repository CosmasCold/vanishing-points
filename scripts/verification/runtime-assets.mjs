import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';

const tracked = new Set(execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).split('\0'));
const refs = new Map();
function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path);
    else if (/\.(?:ts|tsx|js|mjs|css)$/.test(entry.name)) {
      const text = readFileSync(path, 'utf8');
      for (const match of text.matchAll(/["'`]\/(objects|models|textures|images|audio|hdri|assets|characters)\/([^"'`\s?#${}]+)["'`]/g)) {
        const asset = `public/${match[1]}/${match[2]}`;
        if (!refs.has(asset)) refs.set(asset, path);
      }
    }
  }
}
for (const dir of ['app', 'components', 'lib', 'data']) if (existsSync(dir)) walk(dir);
let missing = 0, untracked = 0, casing = 0;
for (const [asset, source] of refs) {
  const parts = asset.split('/'); let parent = '.'; let mismatch = false, absent = false;
  for (const part of parts) {
    if (!existsSync(parent)) { absent = true; break; }
    const names = readdirSync(parent);
    if (!names.includes(part)) { if (names.some(name => name.toLowerCase() === part.toLowerCase())) mismatch = true; else absent = true; break; }
    parent = join(parent, part);
  }
  if (absent) { missing++; console.log(`MISSING ${asset} (${source})`); }
  else if (mismatch) { casing++; console.log(`CASE ${asset} (${source})`); }
  else if (!tracked.has(asset)) { untracked++; console.log(`UNTRACKED ${asset} (${source})`); }
}
console.log(JSON.stringify({ references: refs.size, missing, casing, untracked }));
