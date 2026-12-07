import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { config } from "@/lib/config";
import { AppError } from "@/lib/errors";
import { runConversionPipeline } from "@/lib/pipeline";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  extractTweetUrl,
  sendAnimation,
  sendChatAction,
  sendDocument,
  sendMessage,
  TelegramUpdate,
} from "@/lib/telegram";

export const runtime = "nodejs";
export const maxDuration = 60;

function verifySecretToken(provided: string | null, expected: string): boolean {
  if (!provided) return false;
  const expectedBuf = Buffer.from(expected, "utf8");
  const providedBuf = Buffer.from(provided, "utf8");
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

export async function POST(req: NextRequest) {
  if (!config.TELEGRAM_BOT_TOKEN || !config.TELEGRAM_WEBHOOK_SECRET) {
    return NextResponse.json(
      { error: "Telegram bot is not configured" },
      { status: 503 }
    );
  }

  const secretHeader = req.headers.get("x-telegram-bot-api-secret-token");
  if (!verifySecretToken(secretHeader, config.TELEGRAM_WEBHOOK_SECRET)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let update: TelegramUpdate;
  try {
    update = (await req.json()) as TelegramUpdate;
  } catch {
    return NextResponse.json({ ok: true });
  }

  const message = update?.message;
  const chatId = message?.chat?.id;
  const text = message?.text?.trim();

  if (!chatId || !text) {
    return NextResponse.json({ ok: true });
  }

  if (text.startsWith("/start") || text.startsWith("/help")) {
    await sendMessage(
      chatId,
      "Welcome to GIFSnap! Send me any public Twitter/X post URL containing a GIF or short video (<= 60s), and I'll reply with a WhatsApp-ready animated sticker (.webp) and looped MP4.\n\nExample:\nhttps://x.com/i/status/2123355537987240105"
    ).catch(() => {});
    return NextResponse.json({ ok: true });
  }

  const tweetUrl = extractTweetUrl(text);
  if (!tweetUrl) {
    await sendMessage(
      chatId,
      "Please send a valid public Twitter/X post URL.\n\nExample:\nhttps://x.com/i/status/2123355537987240105"
    ).catch(() => {});
    return NextResponse.json({ ok: true });
  }

  const rl = await checkRateLimit(`tg:${chatId}`);
  if (!rl.success) {
    await sendMessage(
      chatId,
      "You've reached the conversion rate limit. Please wait a few minutes and try again."
    ).catch(() => {});
    return NextResponse.json({ ok: true });
  }

  try {
    await sendChatAction(chatId, "upload_video").catch(() => {});
    await sendMessage(chatId, "Converting your tweet…").catch(() => {});

    const result = await runConversionPipeline(tweetUrl, {
      storeOutputs: false,
    });

    const trimNote = result.sticker.trimmed
      ? ` — Auto-trimmed to ${result.sticker.durationSec}s to fit WhatsApp's 500 KB limit.`
      : "";

    await sendDocument(
      chatId,
      result.stickerBuffer,
      result.sticker.filename,
      `WhatsApp Sticker (${result.sticker.width}x${result.sticker.height}, ${(result.sticker.sizeBytes / 1024).toFixed(1)} KB)${trimNote}`
    );

    await sendAnimation(
      chatId,
      result.gifBuffer,
      result.gif.filename,
      `WhatsApp GIF (${result.gif.width}x${result.gif.height}, ${(result.gif.sizeBytes / 1024).toFixed(1)} KB)`
    );
  } catch (err: unknown) {
    const friendlyMsg =
      err instanceof AppError
        ? err.message
        : "Sorry, I couldn't convert that tweet. Please verify it is a public tweet with a GIF or video (<= 60s).";

    await sendMessage(chatId, `Conversion error: ${friendlyMsg}`).catch(
      () => {}
    );
  }

  return NextResponse.json({ ok: true });
}
