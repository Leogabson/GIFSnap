import crypto from "node:crypto";
import fs from "node:fs";
import { fetcher, FetcherError, TweetMediaInfo } from "./fetcher";
import {
  convertToTrueGif,
  convertToWebPSticker,
  convertToWhatsAppGif,
} from "./converter";
import { uploadConversionOutputs } from "./storage";
import { AppError } from "./errors";

export interface ConversionArtifactMeta {
  url: string;
  filename: string;
  sizeBytes: number;
  width: number;
  height: number;
  durationSec: number;
  trimmed?: boolean;
}

export interface StickerArtifactMeta extends ConversionArtifactMeta {
  trimmed: boolean;
}

export interface ConversionResult {
  id: string;
  sourceUrl: string;
  sticker: StickerArtifactMeta;
  gif: ConversionArtifactMeta;
  gifImage: ConversionArtifactMeta;
  stickerBuffer: Buffer;
  gifBuffer: Buffer;
  gifImageBuffer: Buffer;
}

function mapFetcherError(err: FetcherError): AppError {
  switch (err.code) {
    case "INVALID_URL":
      return new AppError("INVALID_URL", err.message, 400);
    case "NOT_FOUND_OR_PRIVATE":
      return new AppError("TWEET_NOT_FOUND", err.message, 404);
    case "NO_MEDIA":
      return new AppError("NO_MEDIA", err.message, 404);
    case "VIDEO_TOO_LONG":
      return new AppError("DURATION_EXCEEDED", err.message, 422);
    case "UPSTREAM_BLOCKED_OR_RATE_LIMITED":
      return new AppError("UPSTREAM_ERROR", err.message, 502);
    case "UPSTREAM_UNKNOWN_ERROR":
    default:
      if (err.message.toLowerCase().includes("25mb")) {
        return new AppError("FILE_TOO_LARGE", err.message, 413);
      }
      return new AppError("UPSTREAM_ERROR", err.message, 502);
  }
}

export function normalizeTweetSourceUrl(
  rawUrl: string,
  tweetId: string
): string {
  try {
    const parsed = new URL(rawUrl);
    return `https://${parsed.hostname.toLowerCase()}${parsed.pathname}`;
  } catch {
    return `https://x.com/i/status/${tweetId}`;
  }
}

export function computeScaledDimensions(
  width: number,
  height: number,
  maxAllowed: number
): { width: number; height: number } {
  const safeW = width > 0 ? width : 512;
  const safeH = height > 0 ? height : 512;
  const maxSide = Math.max(safeW, safeH);
  const scale = maxSide > maxAllowed ? maxAllowed / maxSide : 1;
  const outW = Math.max(2, Math.floor((safeW * scale) / 2) * 2);
  const outH = Math.max(2, Math.floor((safeH * scale) / 2) * 2);
  return { width: outW, height: outH };
}

export function computeGifDimensions(
  width: number,
  height: number
): { width: number; height: number } {
  return computeScaledDimensions(width, height, 720);
}

export async function runConversionPipeline(
  tweetUrl: string,
  options: { storeOutputs?: boolean } = {}
): Promise<ConversionResult> {
  const storeOutputs = options.storeOutputs !== false;
  let downloadedFilePath: string | null = null;

  try {
    let mediaInfo: TweetMediaInfo;
    try {
      mediaInfo = await fetcher.resolveTweet(tweetUrl);
    } catch (err: unknown) {
      if (err instanceof FetcherError) {
        throw mapFetcherError(err);
      }
      throw new AppError(
        "UPSTREAM_ERROR",
        err instanceof Error ? err.message : "Failed to resolve tweet media"
      );
    }

    try {
      const download = await fetcher.downloadVideo(mediaInfo.videoUrl);
      downloadedFilePath = download.filePath;
    } catch (err: unknown) {
      if (err instanceof FetcherError) {
        throw mapFetcherError(err);
      }
      throw new AppError(
        "UPSTREAM_ERROR",
        err instanceof Error ? err.message : "Failed to download video"
      );
    }

    const sourceDurationSec =
      mediaInfo.durationMs > 0 ? mediaInfo.durationMs / 1000 : undefined;

    let stickerResult;
    let gifResult;
    let gifImageResult;
    try {
      stickerResult = await convertToWebPSticker(
        downloadedFilePath,
        sourceDurationSec
      );
      if (!stickerResult.validation.valid) {
        throw new AppError(
          "CONVERSION_FAILED",
          stickerResult.validation.error ??
            "Generated sticker failed WhatsApp compliance validation"
        );
      }
      gifResult = await convertToWhatsAppGif(downloadedFilePath);
      gifImageResult = await convertToTrueGif(downloadedFilePath);
    } catch (err: unknown) {
      if (err instanceof AppError) throw err;
      throw new AppError(
        "CONVERSION_FAILED",
        err instanceof Error ? err.message : "Media conversion failed"
      );
    }

    const id = crypto.randomUUID();
    const shortId = id.slice(0, 8);
    const durationSec =
      mediaInfo.durationMs > 0
        ? Math.min(10, Number((mediaInfo.durationMs / 1000).toFixed(1)))
        : 0;
    const stickerDurationSec = stickerResult.trimmed
      ? stickerResult.finalDurationSec
      : durationSec;
    const gifDims = computeGifDimensions(mediaInfo.width, mediaInfo.height);
    const gifImageDims = computeScaledDimensions(
      mediaInfo.width,
      mediaInfo.height,
      480
    );

    let stickerUrl = "";
    let gifUrl = "";
    let gifImageUrl = "";

    if (storeOutputs) {
      const stored = await uploadConversionOutputs(
        id,
        stickerResult.stickerBuffer,
        gifResult.gifBuffer,
        gifImageResult.gifImageBuffer
      );
      stickerUrl = stored.sticker.url;
      gifUrl = stored.gif.url;
      gifImageUrl = stored.gifImage?.url ?? "";
    }

    return {
      id,
      sourceUrl: normalizeTweetSourceUrl(tweetUrl, mediaInfo.tweetId),
      sticker: {
        url: stickerUrl,
        filename: `gifsnap-sticker-${shortId}.webp`,
        sizeBytes: stickerResult.stickerBuffer.length,
        width: stickerResult.validation.width,
        height: stickerResult.validation.height,
        durationSec: stickerDurationSec,
        trimmed: stickerResult.trimmed,
      },
      gif: {
        url: gifUrl,
        filename: `gifsnap-gif-${shortId}.mp4`,
        sizeBytes: gifResult.sizeBytes,
        width: gifDims.width,
        height: gifDims.height,
        durationSec,
      },
      gifImage: {
        url: gifImageUrl,
        filename: `gifsnap-animation-${shortId}.gif`,
        sizeBytes: gifImageResult.sizeBytes,
        width: gifImageDims.width,
        height: gifImageDims.height,
        durationSec,
      },
      stickerBuffer: stickerResult.stickerBuffer,
      gifBuffer: gifResult.gifBuffer,
      gifImageBuffer: gifImageResult.gifImageBuffer,
    };
  } finally {
    if (
      downloadedFilePath &&
      fs.existsSync(/*turbopackIgnore: true*/ downloadedFilePath)
    ) {
      try {
        fs.unlinkSync(/*turbopackIgnore: true*/ downloadedFilePath);
      } catch {}
    }
  }
}
