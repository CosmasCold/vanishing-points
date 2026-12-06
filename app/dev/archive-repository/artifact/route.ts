import { NextRequest } from 'next/server';
import { appendFile, mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

const directory = path.join(process.cwd(), 'artifacts', 'captures', 'archive-repository-hybrid');
const allowed = new Set(['source.glb', 'manifest.json', 'baked.glb', 'baked-shipping.glb', 'lightmap.exr', 'reflection.exr', 'reflection-carrel.exr', 'reflection-corridor.exr', 'reflection-west.exr', 'bake-report.json']);

function artifactDirectory(request: NextRequest) {
  const dataset = request.nextUrl.searchParams.get('dataset');
  if (dataset && dataset !== 'connected-v2') return null;
  return dataset ? path.join(directory, dataset) : directory;
}

export async function GET(request: NextRequest) {
  if (process.env.ARCHIVE_HYBRID_BUILD !== '1') return new Response('Prototype disabled', { status: 404 });
  const name = request.nextUrl.searchParams.get('name') ?? '';
  const folder = artifactDirectory(request);
  if (!folder) return new Response('Unknown dataset', { status: 400 });
  if (!allowed.has(name)) return new Response('Unknown artifact', { status: 400 });
  try {
    const bytes = await readFile(path.join(folder, name));
    return new Response(new Uint8Array(bytes), { headers: { 'Content-Type': name.endsWith('.json') ? 'application/json' : 'application/octet-stream', 'Cache-Control': 'no-store' } });
  } catch { return new Response('Not generated', { status: 404 }); }
}

export async function POST(request: NextRequest) {
  if (process.env.ARCHIVE_HYBRID_BUILD !== '1') return new Response('Prototype disabled', { status: 404 });
  const name = request.nextUrl.searchParams.get('name') ?? '';
  const folder = artifactDirectory(request);
  if (!folder) return new Response('Unknown dataset', { status: 400 });
  if (!['source.glb', 'manifest.json'].includes(name)) return new Response('Unknown export', { status: 400 });
  await mkdir(folder, { recursive: true });
  const offset = Number(request.nextUrl.searchParams.get('offset') ?? 0);
  if (!Number.isSafeInteger(offset) || offset < 0) return new Response('Invalid offset', { status: 400 });
  const destination = path.join(folder, name), bytes = Buffer.from(await request.arrayBuffer());
  if (offset === 0) await writeFile(destination, bytes);
  else {
    if ((await stat(destination)).size !== offset) return new Response('Export offset mismatch', { status: 409 });
    await appendFile(destination, bytes);
  }
  return Response.json({ name });
}
