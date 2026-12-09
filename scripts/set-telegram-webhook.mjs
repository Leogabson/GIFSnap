#!/usr/bin/env node

/**
 * Helper script to register or inspect the Telegram Bot webhook.
 *
 * Usage:
 *   node scripts/set-telegram-webhook.mjs https://your-domain.vercel.app
 *   node scripts/set-telegram-webhook.mjs https://your-domain.vercel.app/api/telegram/webhook
 *   node scripts/set-telegram-webhook.mjs --info
 */

import fs from "node:fs";
import path from "node:path";

function loadEnvFile(filename) {
  const envPath = path.join(process.cwd(), filename);
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let val = trimmed.slice(eqIndex + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(".env.local");
loadEnvFile(".env");

const token = process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;

if (!token) {
  console.error("Error: TELEGRAM_BOT_TOKEN is not set.");
  process.exit(1);
}

function normalizeWebhookUrl(rawUrl) {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== "https:") {
    throw new Error("Webhook URL must use HTTPS.");
  }
  const cleanPath = parsed.pathname.replace(/\/+$/, "");
  if (cleanPath === "" || cleanPath === "/") {
    parsed.pathname = "/api/telegram/webhook";
  } else if (!cleanPath.endsWith("/api/telegram/webhook")) {
    parsed.pathname = `${cleanPath}/api/telegram/webhook`;
  }
  return parsed.toString();
}

const arg = process.argv[2];

async function main() {
  if (!arg || arg === "--info") {
    const res = await fetch(
      `https://api.telegram.org/bot${token}/getWebhookInfo`
    );
    const data = await res.json();
    console.log(JSON.stringify(data, null, 2));
    return;
  }

  if (!secret) {
    console.error("Error: TELEGRAM_WEBHOOK_SECRET is not set.");
    process.exit(1);
  }

  const webhookUrl = normalizeWebhookUrl(arg);
  console.log(`Registering Telegram webhook: ${webhookUrl}`);

  const res = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      url: webhookUrl,
      secret_token: secret,
      allowed_updates: ["message"],
    }),
  });

  const data = await res.json();
  console.log(JSON.stringify(data, null, 2));
  if (!res.ok || !data.ok) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
