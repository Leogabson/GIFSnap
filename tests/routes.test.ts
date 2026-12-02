import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/errors";
import { config } from "@/lib/config";

const runConversionPipelineMock = vi.fn();
const checkRateLimitMock = vi.fn();
const verifyTurnstileTokenMock = vi.fn();
const blobListMock = vi.fn();
const blobDelMock = vi.fn();
const tgSendMessageMock = vi.fn().mockResolvedValue({});
const tgSendChatActionMock = vi.fn().mockResolvedValue({});
const tgSendDocumentMock = vi.fn().mockResolvedValue({});
const tgSendAnimationMock = vi.fn().mockResolvedValue({});

vi.mock("@/lib/pipeline", () => ({
  runConversionPipeline: (...args: unknown[]) =>
    runConversionPipelineMock(...args),
}));

vi.mock("@/lib/rate-limit", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/rate-limit")>();
  return {
    ...actual,
    checkRateLimit: (...args: unknown[]) => checkRateLimitMock(...args),
  };
});

vi.mock("@/lib/turnstile", () => ({
  verifyTurnstileToken: (...args: unknown[]) =>
    verifyTurnstileTokenMock(...args),
}));

vi.mock("@vercel/blob", () => ({
  list: (...args: unknown[]) => blobListMock(...args),
  del: (...args: unknown[]) => blobDelMock(...args),
}));

vi.mock("@/lib/telegram", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/telegram")>();
  return {
    ...actual,
    sendMessage: (...args: unknown[]) => tgSendMessageMock(...args),
    sendChatAction: (...args: unknown[]) => tgSendChatActionMock(...args),
    sendDocument: (...args: unknown[]) => tgSendDocumentMock(...args),
    sendAnimation: (...args: unknown[]) => tgSendAnimationMock(...args),
  };
});

import { POST as convertPost } from "@/app/api/convert/route";
import { GET as cleanupGet } from "@/app/api/cron/cleanup/route";
import { POST as telegramPost } from "@/app/api/telegram/webhook/route";

describe("POST /api/convert", () => {
  beforeEach(() => {
    checkRateLimitMock.mockResolvedValue({
      success: true,
      limit: 10,
      remaining: 9,
      reset: Date.now() + 600_000,
    });
    verifyTurnstileTokenMock.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("returns 200 with structured sticker and gif metadata on success", async () => {
    runConversionPipelineMock.mockResolvedValueOnce({
      id: "12345678-1234-1234-1234-123456789012",
      sourceUrl: "https://x.com/i/status/2123355537987240105",
      sticker: {
        url: "/api/files/12345678-1234-1234-1234-123456789012/sticker.webp",
        filename: "gifsnap-sticker-12345678.webp",
        sizeBytes: 188972,
        width: 512,
        height: 512,
        durationSec: 4.2,
        trimmed: false,
      },
      gif: {
        url: "/api/files/12345678-1234-1234-1234-123456789012/gif.mp4",
        filename: "gifsnap-gif-12345678.mp4",
        sizeBytes: 38500,
        width: 354,
        height: 200,
        durationSec: 4.2,
      },
      gifImage: {
        url: "/api/files/12345678-1234-1234-1234-123456789012/animation.gif",
        filename: "gifsnap-animation-12345678.gif",
        sizeBytes: 120000,
        width: 354,
        height: 200,
        durationSec: 4.2,
      },
      stickerBuffer: Buffer.from("webp"),
      gifBuffer: Buffer.from("mp4"),
      gifImageBuffer: Buffer.from("gif"),
    });

    const req = new NextRequest("http://localhost:3002/api/convert", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "203.0.113.10",
      },
      body: JSON.stringify({
        url: "https://x.com/i/status/2123355537987240105",
        turnstileToken: "valid-token",
      }),
    });

    const res = await convertPost(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(res.headers.get("X-RateLimit-Limit")).toBe("10");

    const json = await res.json();
    expect(json.id).toBe("12345678-1234-1234-1234-123456789012");
    expect(json.sticker.width).toBe(512);
    expect(json.sticker.trimmed).toBe(false);
    expect(json.gif.filename).toBe("gifsnap-gif-12345678.mp4");
    expect(json.gifImage.filename).toBe("gifsnap-animation-12345678.gif");
  });

  it("returns 400 on missing or invalid JSON body", async () => {
    const req = new NextRequest("http://localhost:3002/api/convert", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: "" }),
    });

    const res = await convertPost(req);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error.code).toBe("INVALID_URL");
  });

  it("returns 429 with Retry-After when rate limit is exceeded", async () => {
    checkRateLimitMock.mockResolvedValueOnce({
      success: false,
      limit: 10,
      remaining: 0,
      reset: Date.now() + 120_000,
    });

    const req = new NextRequest("http://localhost:3002/api/convert", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: "https://x.com/i/status/2123355537987240105",
      }),
    });

    const res = await convertPost(req);
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("Retry-After"))).toBeGreaterThan(0);
    const json = await res.json();
    expect(json.error.code).toBe("RATE_LIMITED");
  });

  it("returns 403 when Turnstile verification fails", async () => {
    verifyTurnstileTokenMock.mockRejectedValueOnce(
      new AppError("CAPTCHA_FAILED", "Verification failed", 403)
    );

    const req = new NextRequest("http://localhost:3002/api/convert", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: "https://x.com/i/status/2123355537987240105",
      }),
    });

    const res = await convertPost(req);
    expect(res.status).toBe(403);
    const json = await res.json();
    expect(json.error.code).toBe("CAPTCHA_FAILED");
  });

  it("maps pipeline domain errors cleanly", async () => {
    runConversionPipelineMock.mockRejectedValueOnce(
      new AppError("DURATION_EXCEEDED", "Video exceeds 60s", 422)
    );

    const req = new NextRequest("http://localhost:3002/api/convert", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: "https://x.com/i/status/2123355537987240105",
      }),
    });

    const res = await convertPost(req);
    expect(res.status).toBe(422);
    const json = await res.json();
    expect(json.error.code).toBe("DURATION_EXCEEDED");
  });
});

describe("GET /api/cron/cleanup", () => {
  afterEach(() => {
    vi.clearAllMocks();
    config.CRON_SECRET = undefined;
    config.BLOB_READ_WRITE_TOKEN = undefined;
  });

  it("returns 503 when CRON_SECRET is not configured", async () => {
    config.CRON_SECRET = undefined;
    const req = new NextRequest("http://localhost:3002/api/cron/cleanup");
    const res = await cleanupGet(req);
    expect(res.status).toBe(503);
  });

  it("returns 401 when Authorization header is missing or invalid", async () => {
    config.CRON_SECRET = "super-secret-cron";
    const req = new NextRequest("http://localhost:3002/api/cron/cleanup", {
      headers: { authorization: "Bearer wrong-secret" },
    });
    const res = await cleanupGet(req);
    expect(res.status).toBe(401);
  });

  it("deletes expired blobs and keeps fresh ones", async () => {
    config.CRON_SECRET = "super-secret-cron";
    config.BLOB_READ_WRITE_TOKEN = "blob-token";
    config.BLOB_TTL_HOURS = 24;

    const oldDate = new Date(Date.now() - 48 * 3600 * 1000).toISOString();
    const freshDate = new Date(Date.now() - 1 * 3600 * 1000).toISOString();

    blobListMock.mockResolvedValueOnce({
      blobs: [
        {
          url: "https://blob.vercel-storage.com/old.webp",
          uploadedAt: oldDate,
        },
        {
          url: "https://blob.vercel-storage.com/fresh.webp",
          uploadedAt: freshDate,
        },
      ],
      hasMore: false,
    });
    blobDelMock.mockResolvedValueOnce(undefined);

    const req = new NextRequest("http://localhost:3002/api/cron/cleanup", {
      headers: { authorization: "Bearer super-secret-cron" },
    });

    const res = await cleanupGet(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.checkedCount).toBe(2);
    expect(json.deletedCount).toBe(1);
    expect(blobDelMock).toHaveBeenCalledWith(
      ["https://blob.vercel-storage.com/old.webp"],
      { token: "blob-token" }
    );
  });
});

describe("POST /api/telegram/webhook", () => {
  beforeEach(() => {
    config.TELEGRAM_BOT_TOKEN = "123456:bot-token";
    config.TELEGRAM_WEBHOOK_SECRET = "tg-webhook-secret";
    checkRateLimitMock.mockResolvedValue({
      success: true,
      limit: 10,
      remaining: 9,
      reset: Date.now() + 600_000,
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
    config.TELEGRAM_BOT_TOKEN = undefined;
    config.TELEGRAM_WEBHOOK_SECRET = undefined;
  });

  it("returns 401 when secret token header does not match", async () => {
    const req = new NextRequest("http://localhost:3002/api/telegram/webhook", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-telegram-bot-api-secret-token": "wrong",
      },
      body: JSON.stringify({ update_id: 1 }),
    });

    const res = await telegramPost(req);
    expect(res.status).toBe(401);
  });

  it("replies with instructions on /start", async () => {
    const req = new NextRequest("http://localhost:3002/api/telegram/webhook", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-telegram-bot-api-secret-token": "tg-webhook-secret",
      },
      body: JSON.stringify({
        update_id: 1,
        message: {
          message_id: 10,
          chat: { id: 999, type: "private" },
          text: "/start",
        },
      }),
    });

    const res = await telegramPost(req);
    expect(res.status).toBe(200);
    expect(tgSendMessageMock).toHaveBeenCalledWith(
      999,
      expect.stringContaining("Welcome to GIFSnap")
    );
  });

  it("converts tweet URL and sends sticker document and animation", async () => {
    runConversionPipelineMock.mockResolvedValueOnce({
      id: "12345678-1234-1234-1234-123456789012",
      sourceUrl: "https://x.com/i/status/2123355537987240105",
      sticker: {
        url: "",
        filename: "gifsnap-sticker-12345678.webp",
        sizeBytes: 188972,
        width: 512,
        height: 512,
        durationSec: 6.4,
        trimmed: true,
      },
      gif: {
        url: "",
        filename: "gifsnap-gif-12345678.mp4",
        sizeBytes: 38500,
        width: 354,
        height: 200,
        durationSec: 4.2,
      },
      stickerBuffer: Buffer.from("webp"),
      gifBuffer: Buffer.from("mp4"),
    });

    const req = new NextRequest("http://localhost:3002/api/telegram/webhook", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-telegram-bot-api-secret-token": "tg-webhook-secret",
      },
      body: JSON.stringify({
        update_id: 2,
        message: {
          message_id: 11,
          chat: { id: 999, type: "private" },
          text: "Convert this https://x.com/i/status/2123355537987240105 please",
        },
      }),
    });

    const res = await telegramPost(req);
    expect(res.status).toBe(200);
    expect(runConversionPipelineMock).toHaveBeenCalledWith(
      "https://x.com/i/status/2123355537987240105",
      { storeOutputs: false }
    );
    expect(tgSendDocumentMock).toHaveBeenCalledWith(
      999,
      expect.any(Buffer),
      "gifsnap-sticker-12345678.webp",
      expect.stringContaining("Auto-trimmed to 6.4s")
    );
    expect(tgSendAnimationMock).toHaveBeenCalledWith(
      999,
      expect.any(Buffer),
      "gifsnap-gif-12345678.mp4",
      expect.stringContaining("WhatsApp GIF")
    );
  });

  it("replies politely when message contains no valid tweet URL", async () => {
    const req = new NextRequest("http://localhost:3002/api/telegram/webhook", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-telegram-bot-api-secret-token": "tg-webhook-secret",
      },
      body: JSON.stringify({
        update_id: 3,
        message: {
          message_id: 12,
          chat: { id: 999, type: "private" },
          text: "hello there",
        },
      }),
    });

    const res = await telegramPost(req);
    expect(res.status).toBe(200);
    expect(tgSendMessageMock).toHaveBeenCalledWith(
      999,
      expect.stringContaining("Please send a valid public Twitter/X post URL")
    );
  });
});
