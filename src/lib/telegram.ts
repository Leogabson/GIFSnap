import { config } from "./config";

const TELEGRAM_API_BASE = "https://api.telegram.org";

export interface TelegramUpdate {
  update_id: number;
  message?: {
    message_id: number;
    chat: {
      id: number;
      type: string;
    };
    from?: {
      id: number;
      username?: string;
    };
    text?: string;
  };
}

const TWEET_URL_REGEX =
  /https:\/\/(?:www\.)?(?:x\.com|twitter\.com)\/(?:i|[a-zA-Z0-9_]+)\/status\/\d+(?:\?[^\s]*)?/i;

export function extractTweetUrl(text: string): string | null {
  const match = TWEET_URL_REGEX.exec(text);
  return match ? match[0] : null;
}

function getBotToken(): string {
  const token = config.TELEGRAM_BOT_TOKEN;
  if (!token) {
    throw new Error("TELEGRAM_BOT_TOKEN is not configured");
  }
  return token;
}

async function callTelegramJson(
  method: string,
  payload: Record<string, unknown>
): Promise<unknown> {
  const token = getBotToken();
  const res = await fetch(`${TELEGRAM_API_BASE}/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    const bodyText = await res.text().catch(() => "");
    throw new Error(`Telegram ${method} failed (${res.status}): ${bodyText}`);
  }

  return res.json();
}

async function callTelegramMultipart(
  method: string,
  fieldName: string,
  chatId: number | string,
  buffer: Buffer,
  filename: string,
  mimeType: string,
  caption?: string
): Promise<unknown> {
  const token = getBotToken();
  const form = new FormData();
  form.append("chat_id", String(chatId));
  form.append(
    fieldName,
    new Blob([new Uint8Array(buffer)], { type: mimeType }),
    filename
  );
  if (caption) {
    form.append("caption", caption);
  }

  const res = await fetch(`${TELEGRAM_API_BASE}/bot${token}/${method}`, {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(25_000),
  });

  if (!res.ok) {
    const bodyText = await res.text().catch(() => "");
    throw new Error(`Telegram ${method} failed (${res.status}): ${bodyText}`);
  }

  return res.json();
}

export async function sendMessage(
  chatId: number | string,
  text: string
): Promise<unknown> {
  return callTelegramJson("sendMessage", {
    chat_id: chatId,
    text,
  });
}

export async function sendChatAction(
  chatId: number | string,
  action: "typing" | "upload_video" | "upload_document"
): Promise<unknown> {
  return callTelegramJson("sendChatAction", {
    chat_id: chatId,
    action,
  });
}

export async function sendDocument(
  chatId: number | string,
  buffer: Buffer,
  filename: string,
  caption?: string
): Promise<unknown> {
  return callTelegramMultipart(
    "sendDocument",
    "document",
    chatId,
    buffer,
    filename,
    "image/webp",
    caption
  );
}

export async function sendAnimation(
  chatId: number | string,
  buffer: Buffer,
  filename: string,
  caption?: string
): Promise<unknown> {
  return callTelegramMultipart(
    "sendAnimation",
    "animation",
    chatId,
    buffer,
    filename,
    "video/mp4",
    caption
  );
}
