#!/usr/bin/env node

/**
 * Helper script to register or inspect the Telegram Bot webhook.
 *
 * Usage:
 *   node scripts/set-telegram-webhook.mjs https://your-domain.vercel.app/api/telegram/webhook
 *   node scripts/set-telegram-webhook.mjs --info
 */

import fs from "node:fs";
import path from "node:path";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim();
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const token = process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;

if (!token) {
  console.error("Error: TELEGRAM_BOT_TOKEN is not set.");
  process.exit(1);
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

  const res = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      url: arg,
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
  console.error(err);
  process.exit(1);
});
