import { readFile } from "node:fs/promises";
import path from "node:path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Development-only asset route for the H-28 field-kit integration test.
 *
 * The kit GLB lives in tools/hydrophone_field_kit/hydrophone_field_kit.glb
 * and is not copied into public/. This route streams it so the test page
 * uses the exact asset file. It is paired with the existing
 * /dev/hydrophone/hydrophone-glb route, which continues to serve the
 * original H-28 hydrophone only.
 */

export async function GET() {
  try {
    const filePath = path.join(
      process.cwd(),
      "tools",
      "hydrophone_field_kit",
      "hydrophone_field_kit.glb",
    );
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
    return new Response(
      `Unable to read tools/hydrophone_field_kit/hydrophone_field_kit.glb: ${detail}`,
      {
        status: 500,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      },
    );
  }
}
