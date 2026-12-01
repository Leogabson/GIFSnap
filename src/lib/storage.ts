import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { put } from "@vercel/blob";
import { config } from "./config";

export const LOCAL_OUTPUTS_DIR = path.join(os.tmpdir(), "gifsnap-outputs");

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ALLOWED_FILENAMES = new Map<string, string>([
  ["sticker.webp", "image/webp"],
  ["gif.mp4", "video/mp4"],
  ["animation.gif", "image/gif"],
]);

export interface StoredArtifact {
  url: string;
  sizeBytes: number;
}

export interface StoredConversionOutputs {
  sticker: StoredArtifact;
  gif: StoredArtifact;
  gifImage?: StoredArtifact;
}

export function isValidUuid(id: string): boolean {
  return UUID_REGEX.test(id);
}

export function getAllowedContentType(filename: string): string | null {
  return ALLOWED_FILENAMES.get(filename) ?? null;
}

export async function uploadConversionOutputs(
  id: string,
  stickerBuffer: Buffer,
  gifBuffer: Buffer,
  gifImageBuffer?: Buffer
): Promise<StoredConversionOutputs> {
  if (!isValidUuid(id)) {
    throw new Error(`Invalid conversion ID: ${id}`);
  }

  const blobToken = config.BLOB_READ_WRITE_TOKEN;

  if (blobToken) {
    const [stickerBlob, gifBlob, gifImageBlob] = await Promise.all([
      put(`conversions/${id}/sticker.webp`, stickerBuffer, {
        access: "public",
        contentType: "image/webp",
        token: blobToken,
      }),
      put(`conversions/${id}/gif.mp4`, gifBuffer, {
        access: "public",
        contentType: "video/mp4",
        token: blobToken,
      }),
      gifImageBuffer
        ? put(`conversions/${id}/animation.gif`, gifImageBuffer, {
            access: "public",
            contentType: "image/gif",
            token: blobToken,
          })
        : Promise.resolve(null),
    ]);

    return {
      sticker: {
        url: stickerBlob.url,
        sizeBytes: stickerBuffer.length,
      },
      gif: {
        url: gifBlob.url,
        sizeBytes: gifBuffer.length,
      },
      ...(gifImageBuffer && gifImageBlob
        ? {
            gifImage: {
              url: gifImageBlob.url,
              sizeBytes: gifImageBuffer.length,
            },
          }
        : {}),
    };
  }

  // Local dev fallback: write to controlled temp directory
  const targetDir = path.join(LOCAL_OUTPUTS_DIR, id);
  fs.mkdirSync(/*turbopackIgnore: true*/ targetDir, { recursive: true });

  fs.writeFileSync(
    /*turbopackIgnore: true*/ path.join(targetDir, "sticker.webp"),
    stickerBuffer
  );
  fs.writeFileSync(
    /*turbopackIgnore: true*/ path.join(targetDir, "gif.mp4"),
    gifBuffer
  );
  if (gifImageBuffer) {
    fs.writeFileSync(
      /*turbopackIgnore: true*/ path.join(targetDir, "animation.gif"),
      gifImageBuffer
    );
  }

  return {
    sticker: {
      url: `/api/files/${id}/sticker.webp`,
      sizeBytes: stickerBuffer.length,
    },
    gif: {
      url: `/api/files/${id}/gif.mp4`,
      sizeBytes: gifBuffer.length,
    },
    ...(gifImageBuffer
      ? {
          gifImage: {
            url: `/api/files/${id}/animation.gif`,
            sizeBytes: gifImageBuffer.length,
          },
        }
      : {}),
  };
}

export function readLocalOutputFile(
  id: string,
  filename: string
): { buffer: Buffer; contentType: string } | null {
  if (!isValidUuid(id)) {
    return null;
  }

  const contentType = getAllowedContentType(filename);
  if (!contentType) {
    return null;
  }

  const resolvedBase = path.resolve(LOCAL_OUTPUTS_DIR);
  const targetPath = path.resolve(resolvedBase, id, filename);

  // Defense-in-depth path traversal check
  if (!targetPath.startsWith(resolvedBase + path.sep)) {
    return null;
  }

  if (!fs.existsSync(/*turbopackIgnore: true*/ targetPath)) {
    return null;
  }

  const buffer = fs.readFileSync(/*turbopackIgnore: true*/ targetPath);
  return { buffer, contentType };
}
