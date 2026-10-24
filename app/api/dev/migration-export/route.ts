import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export async function POST(req: NextRequest) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Export only available in development" }, { status: 403 });
  }

  try {
    const url = new URL(req.url);
    const queryFilename = url.searchParams.get("filename");
    const targetDir = path.join(process.cwd(), "migration-export", "case01");

    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    const contentType = req.headers.get("content-type") || "";

    // 1. Raw binary streaming (application/octet-stream)
    if (contentType.includes("application/octet-stream") && queryFilename) {
      const safeFilename = path.basename(queryFilename);
      const filePath = path.join(targetDir, safeFilename);
      const arrayBuffer = await req.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      fs.writeFileSync(filePath, buffer);

      return NextResponse.json({
        success: true,
        filename: safeFilename,
        filePath,
        bytesWritten: buffer.length,
      });
    }

    // 2. JSON payload (text or base64)
    const body = await req.json();
    const { filename, content, isBase64 } = body as {
      filename: string;
      content: string;
      isBase64?: boolean;
    };

    if (!filename || content === undefined) {
      return NextResponse.json({ error: "Missing filename or content" }, { status: 400 });
    }

    const safeFilename = path.basename(filename);
    const filePath = path.join(targetDir, safeFilename);

    if (isBase64) {
      const buffer = Buffer.from(content, "base64");
      fs.writeFileSync(filePath, buffer);
      return NextResponse.json({
        success: true,
        filename: safeFilename,
        filePath,
        bytesWritten: buffer.length,
      });
    } else {
      fs.writeFileSync(filePath, content, "utf8");
      return NextResponse.json({
        success: true,
        filename: safeFilename,
        filePath,
        bytesWritten: Buffer.byteLength(content, "utf8"),
      });
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[MigrationExport API] Write error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function GET() {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Export only available in development" }, { status: 403 });
  }

  try {
    const targetDir = path.join(process.cwd(), "migration-export", "case01");
    if (!fs.existsSync(targetDir)) {
      return NextResponse.json({ files: [] });
    }

    const fileNames = fs.readdirSync(targetDir);
    const stats = fileNames.map((name) => {
      const stat = fs.statSync(path.join(targetDir, name));
      return {
        name,
        sizeBytes: stat.size,
        sizeFormatted: (stat.size / (1024 * 1024)).toFixed(2) + " MB",
        updatedAt: stat.mtime.toISOString(),
      };
    });

    return NextResponse.json({ targetDir, files: stats });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
