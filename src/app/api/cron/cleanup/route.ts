import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { del, list } from "@vercel/blob";
import { config } from "@/lib/config";

export const runtime = "nodejs";

function isAuthorized(authHeader: string | null, secret: string): boolean {
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false;
  }
  const token = authHeader.slice("Bearer ".length);
  const expectedBuf = Buffer.from(secret, "utf8");
  const actualBuf = Buffer.from(token, "utf8");
  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export async function GET(req: NextRequest) {
  if (!config.CRON_SECRET) {
    return NextResponse.json(
      { error: "Cron secret is not configured" },
      { status: 503 }
    );
  }

  if (!isAuthorized(req.headers.get("authorization"), config.CRON_SECRET)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const cutoffMs = Date.now() - config.BLOB_TTL_HOURS * 60 * 60 * 1000;
  const cutoffDate = new Date(cutoffMs);

  if (!config.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json(
      {
        deletedCount: 0,
        checkedCount: 0,
        cutoff: cutoffDate.toISOString(),
        note: "BLOB_READ_WRITE_TOKEN not configured; skipped blob cleanup",
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  }

  let checkedCount = 0;
  let deletedCount = 0;
  let cursor: string | undefined;

  do {
    const page = await list({
      prefix: "conversions/",
      cursor,
      token: config.BLOB_READ_WRITE_TOKEN,
    });

    checkedCount += page.blobs.length;
    const expiredUrls = page.blobs
      .filter((blob) => new Date(blob.uploadedAt).getTime() < cutoffMs)
      .map((blob) => blob.url);

    if (expiredUrls.length > 0) {
      await del(expiredUrls, { token: config.BLOB_READ_WRITE_TOKEN });
      deletedCount += expiredUrls.length;
    }

    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);

  return NextResponse.json(
    {
      deletedCount,
      checkedCount,
      cutoff: cutoffDate.toISOString(),
    },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    }
  );
}
