import { readFile } from "node:fs/promises";
import path from "node:path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Development-only asset route for the H-28 integration test.
 *
 * The production GLB lives in tools/hydrophone.glb and is not copied into
 * public/. This route streams it so the test page uses the exact asset file.
 */
export async function GET() {
  try {
    const filePath = path.join(process.cwd(), "tools", "hydrophone.glb");
    const data = await readFile(filePath);
    const bytes = new Uint8Array(data.byteLength);
    bytes.set(data);
    return new Response(bytes, {
      status: 200,
      headers: {
        "Content-Type": "model/gltf-binary",
        "Content-Length": String(bytes.byteLength),
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unknown read error";
    return new Response(`Unable to read tools/hydrophone.glb: ${detail}`, {
      status: 500,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
}
