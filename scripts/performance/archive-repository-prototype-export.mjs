import { ChromeMcpClient } from './chrome-mcp.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
const client = new ChromeMcpClient(['--isolated','--headless','--viewport=1280x720','--no-usage-statistics','--no-performance-crux']);
const connected = process.argv.includes('--connected');
const output = `artifacts/captures/archive-repository-hybrid${connected ? '/connected-v2' : ''}`;
const parse = result => {
  const text = result.content?.filter(c => c.type === 'text').map(c => c.text).join('\n');
  if (result.isError) throw new Error(text);
  const match = text.match(/```json\s*([\s\S]*?)\s*```/); return match ? JSON.parse(match[1]) : text;
};
try {
  await client.init(); parse(await client.newPage(`http://localhost:3190/dev/archive-repository?mode=source&archiveDiagnostics=1${connected ? '&connected=1' : ''}`));
  for (let i = 0; i < 240; i++) {
    await new Promise(resolve => setTimeout(resolve,1000));
    const ready = parse(await client.evaluateScript('() => ({ready: !!window.__archiveReady, errors: document.body.innerText.slice(0,200)})',2));
    if (i % 15 === 0) console.log('startup',ready);
    if (ready.ready) break;
    if (i === 239) throw new Error('Prototype readiness timeout');
  }
  console.log('stats',parse(await client.evaluateScript('() => window.__repositoryPrototype.stats()',2)));
  await new Promise(resolve => setTimeout(resolve,5000));
  const result = parse(await client.evaluateScript(`async () => window.__repositoryPrototype.export(${!process.argv.includes('--manifest-only')})`,2));
  console.log('export', result);
  mkdirSync(output,{recursive:true});
  writeFileSync(`${output}/export-report.json`,JSON.stringify(result,null,2));
} finally { client.close(); }
