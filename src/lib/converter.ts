import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import ffmpegPath from "ffmpeg-static";
import {
  validateWebPSticker,
  WebPValidationResult,
  MAX_STICKER_SIZE_BYTES,
} from "./webp-validator";

export interface EncodeAttempt {
  attempt: number;
  q: number;
  fps: number;
  sizeBytes: number;
  durationSec?: number;
}

export interface StickerConversionResult {
  stickerBuffer: Buffer;
  attempts: EncodeAttempt[];
  validation: WebPValidationResult;
  durationMs: number;
  trimmed: boolean;
  finalDurationSec: number;
}

export interface GifConversionResult {
  gifBuffer: Buffer;
  sizeBytes: number;
  durationMs: number;
}

export interface TrueGifConversionResult {
  gifImageBuffer: Buffer;
  sizeBytes: number;
  durationMs: number;
}

export interface FfmpegInfo {
  version: string;
  hasLibwebp: boolean;
}

let cachedFfmpegPath: string | null = null;

export function getFfmpegBinary(): string {
  if (
    cachedFfmpegPath &&
    fs.existsSync(/*turbopackIgnore: true*/ cachedFfmpegPath)
  ) {
    return cachedFfmpegPath;
  }

  const rawPath = ffmpegPath as unknown as string;
  if (!rawPath) {
    throw new Error("ffmpeg-static did not resolve a valid binary path");
  }

  // On Linux/Vercel serverless functions, the bundled binary may lack execute permissions.
  // We copy it to /tmp and chmod 755 if needed.
  if (process.platform === "linux") {
    const tmpBinary = path.join("/tmp", "ffmpeg");
    try {
      if (!fs.existsSync(/*turbopackIgnore: true*/ tmpBinary)) {
        fs.copyFileSync(rawPath, tmpBinary);
        fs.chmodSync(tmpBinary, 0o755);
      }
      cachedFfmpegPath = tmpBinary;
      return tmpBinary;
    } catch {
      // Fallback to rawPath if /tmp copy fails
    }
  }

  cachedFfmpegPath = rawPath;
  return rawPath;
}

export function runFfmpeg(
  args: string[],
  timeoutMs = 30_000
): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  return new Promise((resolve, reject) => {
    const binary = getFfmpegBinary();
    const proc = spawn(/*turbopackIgnore: true*/ binary, args, {
      windowsHide: true,
    });

    let stdout = "";
    let stderr = "";
    let killed = false;

    const timer = setTimeout(() => {
      killed = true;
      proc.kill("SIGKILL");
      reject(new Error(`ffmpeg execution timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    proc.stdout?.on("data", (d: Buffer) => {
      stdout += d.toString();
    });

    proc.stderr?.on("data", (d: Buffer) => {
      stderr += d.toString();
    });

    proc.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });

    proc.on("close", (code) => {
      clearTimeout(timer);
      if (killed) return;
      if (code === 0) {
        resolve({ stdout, stderr, exitCode: code });
      } else {
        reject(
          new Error(
            `ffmpeg process exited with code ${code}. Stderr: ${stderr.slice(-500)}`
          )
        );
      }
    });
  });
}

export async function getFfmpegInfo(): Promise<FfmpegInfo> {
  const { stdout: versionOut, stderr: versionErr } = await runFfmpeg(
    ["-version"],
    5000
  );
  const versionLine = (versionOut || versionErr).split("\n")[0] || "unknown";

  const { stdout: encodersOut, stderr: encodersErr } = await runFfmpeg(
    ["-hide_banner", "-encoders"],
    5000
  );
  const encodersText = encodersOut + encodersErr;
  const hasLibwebp = encodersText.includes("libwebp");

  return {
    version: versionLine.trim(),
    hasLibwebp,
  };
}

// Tuned compression_level=4 for fast, efficient WebP encoding within Vercel's CPU budget
const COMPRESSION_LEVEL = "4";

export const TRIM_TARGET_BYTES = 490_000;
export const TRIM_SAFETY_FACTOR = 0.92;
export const MIN_STICKER_DURATION_SEC = 1.5;
const MAX_TRIM_PASSES = 3;

export function computeNextTrimDurationSec(
  currentSec: number,
  actualBytes: number
): number {
  if (actualBytes <= 0) return MIN_STICKER_DURATION_SEC;
  return Math.max(
    MIN_STICKER_DURATION_SEC,
    Number(
      (
        currentSec *
        (TRIM_TARGET_BYTES / actualBytes) *
        TRIM_SAFETY_FACTOR
      ).toFixed(1)
    )
  );
}

export const STICKER_ATTEMPT_PROFILES = [
  { q: 60, fps: 15 },
  { q: 40, fps: 10 },
  { q: 30, fps: 8 },
  { q: 20, fps: 8 },
];

export async function convertToWebPSticker(
  inputVideoPath: string,
  sourceDurationSec?: number,
  runFfmpegFn: typeof runFfmpeg = runFfmpeg
): Promise<StickerConversionResult> {
  const startTime = Date.now();
  const attempts: EncodeAttempt[] = [];
  const tempOutPath = path.join(
    os.tmpdir(),
    `gifsnap-sticker-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.webp`
  );

  const initialCapSec =
    sourceDurationSec && sourceDurationSec > 0
      ? Math.min(Number(sourceDurationSec.toFixed(1)), 10)
      : 10;

  let bestBuffer: Buffer | null = null;
  let bestValidation: WebPValidationResult | null = null;
  let trimmed = false;
  let finalDurationSec = initialCapSec;

  try {
    for (let i = 0; i < STICKER_ATTEMPT_PROFILES.length; i++) {
      const profile = STICKER_ATTEMPT_PROFILES[i];
      if (!profile) break;
      const attemptNum = i + 1;

      const filterGraph = `fps=${profile.fps},scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=yuva420p`;

      const args = [
        "-y",
        "-t",
        String(initialCapSec),
        "-i",
        inputVideoPath,
        "-vf",
        filterGraph,
        "-c:v",
        "libwebp",
        "-loop",
        "0",
        "-lossless",
        "0",
        "-q:v",
        String(profile.q),
        "-compression_level",
        COMPRESSION_LEVEL,
        "-an",
        tempOutPath,
      ];

      await runFfmpegFn(args, 25_000);

      const buffer = fs.readFileSync(/*turbopackIgnore: true*/ tempOutPath);
      const sizeBytes = buffer.length;
      attempts.push({
        attempt: attemptNum,
        q: profile.q,
        fps: profile.fps,
        sizeBytes,
        durationSec: initialCapSec,
      });

      const validation = validateWebPSticker(buffer);

      if (validation.valid && sizeBytes <= MAX_STICKER_SIZE_BYTES) {
        bestBuffer = buffer;
        bestValidation = validation;
        break; // Within target WhatsApp sticker budget!
      }

      // If over size, save current buffer as fallback and continue next profile attempt
      bestBuffer = buffer;
      bestValidation = validation;
    }

    // Proportional duration-trim fallback if still over 500 KB
    if (bestBuffer && bestBuffer.length > MAX_STICKER_SIZE_BYTES) {
      let currentSec = initialCapSec;
      let actualBytes = bestBuffer.length;
      const trimProfile = { q: 35, fps: 10, compressionLevel: "6" };
      const trimFilter = `fps=${trimProfile.fps},scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=yuva420p`;

      for (let pass = 0; pass < MAX_TRIM_PASSES; pass++) {
        if (currentSec <= MIN_STICKER_DURATION_SEC) {
          break;
        }

        const nextSec = computeNextTrimDurationSec(currentSec, actualBytes);
        if (nextSec >= currentSec) {
          break;
        }

        const trimArgs = [
          "-y",
          "-t",
          String(nextSec),
          "-i",
          inputVideoPath,
          "-vf",
          trimFilter,
          "-c:v",
          "libwebp",
          "-loop",
          "0",
          "-lossless",
          "0",
          "-q:v",
          String(trimProfile.q),
          "-compression_level",
          trimProfile.compressionLevel,
          "-an",
          tempOutPath,
        ];

        await runFfmpegFn(trimArgs, 25_000);

        const buffer = fs.readFileSync(/*turbopackIgnore: true*/ tempOutPath);
        const sizeBytes = buffer.length;
        attempts.push({
          attempt: attempts.length + 1,
          q: trimProfile.q,
          fps: trimProfile.fps,
          sizeBytes,
          durationSec: nextSec,
        });

        const validation = validateWebPSticker(buffer);
        bestBuffer = buffer;
        bestValidation = validation;
        trimmed = true;
        finalDurationSec = nextSec;
        currentSec = nextSec;
        actualBytes = sizeBytes;

        if (validation.valid && sizeBytes <= MAX_STICKER_SIZE_BYTES) {
          break;
        }
      }
    }

    if (!bestBuffer || !bestValidation) {
      throw new Error(
        "No sticker was produced during ffmpeg encoding attempts"
      );
    }

    if (bestBuffer.length > MAX_STICKER_SIZE_BYTES) {
      throw new Error(
        `Sticker exceeds WhatsApp 500 KB limit (${bestBuffer.length} bytes) even after trimming to ${finalDurationSec}s`
      );
    }

    return {
      stickerBuffer: bestBuffer,
      attempts,
      validation: bestValidation,
      durationMs: Date.now() - startTime,
      trimmed,
      finalDurationSec,
    };
  } finally {
    if (fs.existsSync(/*turbopackIgnore: true*/ tempOutPath)) {
      try {
        fs.unlinkSync(/*turbopackIgnore: true*/ tempOutPath);
      } catch {}
    }
  }
}

export async function convertToWhatsAppGif(
  inputVideoPath: string
): Promise<GifConversionResult> {
  const startTime = Date.now();
  const tempOutPath = path.join(
    os.tmpdir(),
    `gifsnap-gif-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.mp4`
  );

  try {
    const filterGraph =
      "scale=w='min(720,iw)':h='min(720,ih)':force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p";

    const args = [
      "-y",
      "-t",
      "10",
      "-i",
      inputVideoPath,
      "-vf",
      filterGraph,
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-an",
      "-movflags",
      "+faststart",
      tempOutPath,
    ];

    await runFfmpeg(args, 25_000);

    const gifBuffer = fs.readFileSync(/*turbopackIgnore: true*/ tempOutPath);

    return {
      gifBuffer,
      sizeBytes: gifBuffer.length,
      durationMs: Date.now() - startTime,
    };
  } finally {
    if (fs.existsSync(/*turbopackIgnore: true*/ tempOutPath)) {
      try {
        fs.unlinkSync(/*turbopackIgnore: true*/ tempOutPath);
      } catch {}
    }
  }
}

export async function convertToTrueGif(
  inputVideoPath: string
): Promise<TrueGifConversionResult> {
  const startTime = Date.now();
  const tempOutPath = path.join(
    os.tmpdir(),
    `gifsnap-truegif-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.gif`
  );

  try {
    const filterGraph =
      "fps=12,scale=w='min(480,iw)':h='min(480,ih)':force_original_aspect_ratio=decrease:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=128:stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=3";

    const args = [
      "-y",
      "-t",
      "10",
      "-i",
      inputVideoPath,
      "-vf",
      filterGraph,
      "-loop",
      "0",
      tempOutPath,
    ];

    await runFfmpeg(args, 25_000);

    const gifImageBuffer = fs.readFileSync(
      /*turbopackIgnore: true*/ tempOutPath
    );

    return {
      gifImageBuffer,
      sizeBytes: gifImageBuffer.length,
      durationMs: Date.now() - startTime,
    };
  } finally {
    if (fs.existsSync(/*turbopackIgnore: true*/ tempOutPath)) {
      try {
        fs.unlinkSync(/*turbopackIgnore: true*/ tempOutPath);
      } catch {}
    }
  }
}
