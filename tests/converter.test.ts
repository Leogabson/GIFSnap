import fs from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  computeNextTrimDurationSec,
  convertToWebPSticker,
  MIN_STICKER_DURATION_SEC,
} from "@/lib/converter";
import { MAX_STICKER_SIZE_BYTES } from "@/lib/webp-validator";

function buildValidWebPBuffer(totalSize: number): Buffer {
  const buf = Buffer.alloc(Math.max(totalSize, 40));
  buf.write("RIFF", 0, 4, "ascii");
  buf.writeUInt32LE(buf.length - 8, 4);
  buf.write("WEBP", 8, 4, "ascii");
  buf.write("VP8X", 12, 4, "ascii");
  buf.writeUInt32LE(10, 16);
  buf[20] = 0x02; // Animation flag

  const wMinus1 = 511;
  const hMinus1 = 511;
  buf[24] = wMinus1 & 0xff;
  buf[25] = (wMinus1 >> 8) & 0xff;
  buf[26] = (wMinus1 >> 16) & 0xff;
  buf[27] = hMinus1 & 0xff;
  buf[28] = (hMinus1 >> 8) & 0xff;
  buf[29] = (hMinus1 >> 16) & 0xff;

  buf.write("ANIM", 30, 4, "ascii");
  buf.writeUInt32LE(6, 34);
  return buf;
}

describe("computeNextTrimDurationSec", () => {
  it("scales duration proportionally with safety factor", () => {
    // 10 * (490000 / 700000) * 0.92 = 6.44 -> 6.4
    expect(computeNextTrimDurationSec(10, 700_000)).toBe(6.4);
  });

  it("clamps to MIN_STICKER_DURATION_SEC floor", () => {
    expect(computeNextTrimDurationSec(2, 5_000_000)).toBe(
      MIN_STICKER_DURATION_SEC
    );
  });
});

describe("convertToWebPSticker auto-trim fallback", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns trimmed: false when initial quality ladder fits under 500 KB", async () => {
    const smallBuf = buildValidWebPBuffer(180_000);
    const runMock = vi.fn(async (args: string[]) => {
      const outPath = args[args.length - 1]!;
      fs.writeFileSync(outPath, smallBuf);
      return { stdout: "", stderr: "", exitCode: 0 };
    });

    const result = await convertToWebPSticker("input.mp4", 6.5, runMock);

    expect(result.trimmed).toBe(false);
    expect(result.finalDurationSec).toBe(6.5);
    expect(result.stickerBuffer.length).toBe(180_000);
    expect(runMock).toHaveBeenCalledTimes(1);
    expect(runMock.mock.calls[0]?.[0]).toContain("6.5");
  });

  it("triggers proportional trim fallback when quality ladder exceeds 512,000 bytes", async () => {
    const oversizedBuf = buildValidWebPBuffer(700_000);
    const trimmedBuf = buildValidWebPBuffer(420_000);

    let callCount = 0;
    const runMock = vi.fn(async (args: string[]) => {
      callCount++;
      const outPath = args[args.length - 1]!;
      // First 4 calls are the quality/FPS ladder (all oversized),
      // 5th call is trim pass 1 (-t 6.4) which fits under 512,000 bytes.
      if (callCount <= 4) {
        fs.writeFileSync(outPath, oversizedBuf);
      } else {
        fs.writeFileSync(outPath, trimmedBuf);
      }
      return { stdout: "", stderr: "", exitCode: 0 };
    });

    const result = await convertToWebPSticker("input.mp4", 18, runMock);

    expect(result.trimmed).toBe(true);
    expect(result.finalDurationSec).toBe(6.4);
    expect(result.stickerBuffer.length).toBe(420_000);
    expect(result.validation.valid).toBe(true);
    expect(runMock).toHaveBeenCalledTimes(5);
    // Verify 5th call used -t 6.4
    const lastArgs = runMock.mock.calls[4]?.[0] ?? [];
    const tIndex = lastArgs.indexOf("-t");
    expect(lastArgs[tIndex + 1]).toBe("6.4");
  });

  it("throws when sticker remains over 512,000 bytes at the 1.5s floor", async () => {
    const hugeBuf = buildValidWebPBuffer(MAX_STICKER_SIZE_BYTES + 200_000);
    const runMock = vi.fn(async (args: string[]) => {
      const outPath = args[args.length - 1]!;
      fs.writeFileSync(outPath, hugeBuf);
      return { stdout: "", stderr: "", exitCode: 0 };
    });

    await expect(
      convertToWebPSticker("input.mp4", 2.0, runMock)
    ).rejects.toThrow(/exceeds WhatsApp 500 KB limit/);
  });
});
