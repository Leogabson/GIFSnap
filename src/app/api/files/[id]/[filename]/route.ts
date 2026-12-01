import { NextRequest, NextResponse } from "next/server";
import { readLocalOutputFile } from "@/lib/storage";

export const runtime = "nodejs";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string; filename: string }> }
) {
  const { id, filename } = await context.params;
  const file = readLocalOutputFile(id, filename);

  if (!file) {
    return NextResponse.json(
      { ok: false, error: { code: "NOT_FOUND", message: "File not found" } },
      { status: 404 }
    );
  }

  return new NextResponse(new Uint8Array(file.buffer), {
    status: 200,
    headers: {
      "Content-Type": file.contentType,
      "Content-Disposition": `inline; filename="${filename}"`,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
