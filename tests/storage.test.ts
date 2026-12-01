import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const putMock = vi.fn();

vi.mock("@vercel/blob", () => ({
  put: (...args: unknown[]) => putMock(...args),
}));

import { config } from "@/lib/config";
import {
  LOCAL_OUTPUTS_DIR,
  readLocalOutputFile,
  uploadConversionOutputs,
} from "@/lib/storage";

describe("Storage (Vercel Blob + Local Fallback)", () => {
  const createdIds: string[] = [];

  afterEach(() => {
    vi.clearAllMocks();
    config.BLOB_READ_WRITE_TOKEN = undefined;
    for (const id of createdIds) {
      const dir = path.join(LOCAL_OUTPUTS_DIR, id);
      if (fs.existsSync(dir)) {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    }
    createdIds.length = 0;
  });

  it("writes and reads files safely in local fallback mode", async () => {
    const id = crypto.randomUUID();
    createdIds.push(id);
    const stickerBuf = Buffer.from("webp-bytes");
    const gifBuf = Buffer.from("mp4-bytes");
    const gifImageBuf = Buffer.from("gif-bytes");

    const stored = await uploadConversionOutputs(
      id,
      stickerBuf,
      gifBuf,
      gifImageBuf
    );

    expect(stored.sticker.url).toBe(`/api/files/${id}/sticker.webp`);
    expect(stored.sticker.sizeBytes).toBe(stickerBuf.length);
    expect(stored.gif.url).toBe(`/api/files/${id}/gif.mp4`);
    expect(stored.gif.sizeBytes).toBe(gifBuf.length);
    expect(stored.gifImage?.url).toBe(`/api/files/${id}/animation.gif`);
    expect(stored.gifImage?.sizeBytes).toBe(gifImageBuf.length);

    const readSticker = readLocalOutputFile(id, "sticker.webp");
    expect(readSticker?.contentType).toBe("image/webp");
    expect(readSticker?.buffer.toString()).toBe("webp-bytes");

    const readGif = readLocalOutputFile(id, "gif.mp4");
    expect(readGif?.contentType).toBe("video/mp4");
    expect(readGif?.buffer.toString()).toBe("mp4-bytes");

    const readGifImage = readLocalOutputFile(id, "animation.gif");
    expect(readGifImage?.contentType).toBe("image/gif");
    expect(readGifImage?.buffer.toString()).toBe("gif-bytes");
  });

  it("blocks path traversal, invalid UUIDs, and unwhitelisted filenames", () => {
    const validId = crypto.randomUUID();
    expect(readLocalOutputFile("../etc", "sticker.webp")).toBeNull();
    expect(readLocalOutputFile("not-a-uuid", "sticker.webp")).toBeNull();
    expect(readLocalOutputFile(validId, "../secret.txt")).toBeNull();
    expect(readLocalOutputFile(validId, "evil.exe")).toBeNull();
  });

  it("uploads to Vercel Blob when BLOB_READ_WRITE_TOKEN is configured", async () => {
    config.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_test_token";
    putMock
      .mockResolvedValueOnce({
        url: "https://blob.vercel-storage.com/sticker.webp",
      })
      .mockResolvedValueOnce({
        url: "https://blob.vercel-storage.com/gif.mp4",
      });

    const id = crypto.randomUUID();
    const stored = await uploadConversionOutputs(
      id,
      Buffer.from("webp"),
      Buffer.from("mp4")
    );

    expect(putMock).toHaveBeenCalledTimes(2);
    expect(putMock).toHaveBeenNthCalledWith(
      1,
      `conversions/${id}/sticker.webp`,
      expect.any(Buffer),
      expect.objectContaining({
        access: "public",
        contentType: "image/webp",
        token: "vercel_blob_rw_test_token",
      })
    );
    expect(stored.sticker.url).toBe(
      "https://blob.vercel-storage.com/sticker.webp"
    );
    expect(stored.gif.url).toBe("https://blob.vercel-storage.com/gif.mp4");
  });
});
