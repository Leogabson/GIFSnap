# GIFSnap

GIFSnap is a public web application and Telegram bot that turns public Twitter/X GIFs and short videos (≤ 60s) into:

1. **WhatsApp-compliant animated stickers**: `.webp`, 512×512, ≤ 500 KB, ≤ 10s duration.
2. **WhatsApp-ready GIFs**: looped, muted H.264 `.mp4` (`yuv420p`, `+faststart`, max 720px, even dimensions).

Users paste a tweet URL directly into the web application or send it to the Telegram bot—no signup required.

---

## Prerequisites

- **Node.js**: `>=22` (Node.js 22 LTS recommended, see `.nvmrc`)
- **Package Manager**: `npm` (`>=10`)

---

## Setup & Zero-Config Local Development

1. **Clone the repository**:

   ```bash
   git clone <repo-url>
   cd GIFSnap
   ```

2. **Ensure Node.js 22 is active**:

   ```bash
   nvm use
   ```

3. **Install dependencies**:

   ```bash
   npm ci
   ```

4. **Prepare Environment Variables** (optional for local dev):

   ```bash
   cp .env.example .env.local
   ```

   GIFSnap runs out of the box with **zero external accounts** in local development:
   - When `BLOB_READ_WRITE_TOKEN` is unset, converted files are saved to a controlled OS temp folder and served via `GET /api/files/[id]/[filename]`.
   - When `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` are unset, an in-memory sliding-window rate limiter is used.
   - When `TURNSTILE_SECRET_KEY` is unset, Turnstile verification is bypassed.

5. **Start Development Server**:

   ```bash
   npm run dev
   ```

   Open [http://localhost:3002](http://localhost:3002) to view and use the application.

---

## Available Scripts

| Script         | Command                | Description                                    |
| -------------- | ---------------------- | ---------------------------------------------- |
| `dev`          | `npm run dev`          | Starts Next.js development server on port 3002 |
| `build`        | `npm run build`        | Compiles the optimized production build        |
| `start`        | `npm run start`        | Starts the production server on port 3002      |
| `lint`         | `npm run lint`         | Runs ESLint analysis                           |
| `typecheck`    | `npm run typecheck`    | Runs TypeScript compiler checks                |
| `test`         | `npm run test`         | Runs unit and route tests with Vitest          |
| `format`       | `npm run format`       | Formats all files using Prettier               |
| `format:check` | `npm run format:check` | Verifies code formatting                       |

---

## API Endpoints

| Endpoint                     | Method | Description                                                                            |
| ---------------------------- | ------ | -------------------------------------------------------------------------------------- |
| `/api/healthz`               | `GET`  | Health check returning `{ status, time, commit }`                                      |
| `/api/convert`               | `POST` | Validates URL, enforces rate limit & Turnstile, converts media, returns download URLs  |
| `/api/files/[id]/[filename]` | `GET`  | Serves local-fallback outputs (`sticker.webp` / `gif.mp4`) with strict UUID validation |
| `/api/cron/cleanup`          | `GET`  | Deletes Vercel Blobs older than `BLOB_TTL_HOURS` (`Authorization: Bearer CRON_SECRET`) |
| `/api/telegram/webhook`      | `POST` | Telegram Bot webhook (`x-telegram-bot-api-secret-token` verified)                      |

---

## Project Structure

```
.
├── .github/
│   └── workflows/
│       └── ci.yml                  # GitHub Actions CI pipeline
├── scripts/
│   ├── set-telegram-webhook.mjs    # Register or inspect Telegram Bot webhook
│   └── spike-local.mjs             # Local CLI conversion benchmark runner
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── convert/route.ts    # Main conversion endpoint (Node.js runtime)
│   │   │   ├── cron/cleanup/       # Daily Vercel Blob TTL cleanup job
│   │   │   ├── files/[id]/[filename]/ # Safe local fallback file server
│   │   │   ├── healthz/route.ts    # Health check endpoint
│   │   │   └── telegram/webhook/   # Telegram Bot webhook handler
│   │   ├── globals.css             # Global Tailwind CSS styles
│   │   ├── layout.tsx              # Root HTML layout and fonts
│   │   └── page.tsx                # Server Component entry passing public Turnstile key
│   ├── components/
│   │   ├── ConversionResults.tsx   # Sticker & MP4 preview cards + download buttons
│   │   ├── GifSnapApp.tsx          # Interactive URL form, stages, and error states
│   │   └── TurnstileWidget.tsx     # Conditional Cloudflare Turnstile widget
│   └── lib/
│       ├── config.ts               # Typed Zod environment schema & config
│       ├── converter.ts            # ffmpeg-static WebP & H.264 MP4 converter
│       ├── errors.ts               # Domain AppError codes & HTTP status mapping
│       ├── fetcher.ts              # X/Twitter URL validator & syndication downloader
│       ├── pipeline.ts             # Shared conversion orchestration & cleanup
│       ├── rate-limit.ts           # Upstash Redis + in-memory sliding-window limiter
│       ├── storage.ts              # Vercel Blob upload + local temp storage fallback
│       ├── telegram.ts             # Lightweight Telegram Bot HTTP API client
│       ├── turnstile.ts            # Cloudflare Turnstile siteverify helper
│       └── webp-validator.ts       # WebP RIFF/VP8X/ANIM compliance validator
├── tests/
│   ├── config.test.ts              # Env validation tests
│   ├── healthz.test.ts             # Health endpoint tests
│   ├── routes.test.ts              # /api/convert, /api/cron/cleanup, Telegram webhook tests
│   ├── spike.test.ts               # Tweet URL & WebP RIFF validator tests
│   └── storage.test.ts             # Blob & local fallback + path traversal tests
├── .env.example                    # Documented environment variables template
├── next.config.ts                  # serverExternalPackages & outputFileTracingIncludes
├── package.json                    # Project manifest and scripts (npm only)
└── vercel.json                     # Serverless maxDuration (60s) & daily cleanup cron
```

---

## Environment Variables

All variables are optional in local development and validated with Zod in `src/lib/config.ts`:

| Variable                    | Required in Prod | Description                                                                |
| --------------------------- | ---------------- | -------------------------------------------------------------------------- |
| `BLOB_READ_WRITE_TOKEN`     | Yes              | Vercel Blob storage token for storing generated stickers and MP4s          |
| `UPSTASH_REDIS_REST_URL`    | Recommended      | Upstash Redis REST URL for distributed IP & Telegram rate limiting         |
| `UPSTASH_REDIS_REST_TOKEN`  | Recommended      | Upstash Redis REST access token                                            |
| `TURNSTILE_SITE_KEY`        | Optional         | Cloudflare Turnstile public site key (or `NEXT_PUBLIC_TURNSTILE_SITE_KEY`) |
| `TURNSTILE_SECRET_KEY`      | Optional         | Cloudflare Turnstile secret key for server-side verification               |
| `TELEGRAM_BOT_TOKEN`        | For Bot          | Telegram Bot API token from `@BotFather`                                   |
| `TELEGRAM_WEBHOOK_SECRET`   | For Bot          | Secret token verified via `x-telegram-bot-api-secret-token`                |
| `CRON_SECRET`               | For Cron         | Bearer secret protecting `/api/cron/cleanup`                               |
| `RATE_LIMIT_MAX_REQUESTS`   | Optional         | Max conversions per window (default: `10`)                                 |
| `RATE_LIMIT_WINDOW_SECONDS` | Optional         | Rate-limit sliding window in seconds (default: `600`)                      |
| `BLOB_TTL_HOURS`            | Optional         | Hours before converted Blobs are deleted by cron (default: `24`)           |

---

## Telegram Bot Webhook Setup

Once deployed, set `TELEGRAM_BOT_TOKEN` and `TELEGRAM_WEBHOOK_SECRET` in `.env.local` (or environment) and register your webhook:

```bash
node scripts/set-telegram-webhook.mjs https://<your-domain>.vercel.app/api/telegram/webhook
```

To inspect the current webhook status:

```bash
node scripts/set-telegram-webhook.mjs --info
```

---

## Deploy to Vercel

1. **Push to GitHub** and import the repository in the [Vercel Dashboard](https://vercel.com/new).
2. **Node.js Version**: Ensure `22.x` is selected in Project Settings -> General.
3. **Configure Environment Variables**: Add `BLOB_READ_WRITE_TOKEN`, `CRON_SECRET`, and optionally Upstash, Turnstile, and Telegram variables.
4. **Verify**:
   - `GET https://<your-project>.vercel.app/api/healthz` returns `200 OK`.
   - `vercel.json` automatically configures `maxDuration: 60` for `/api/convert` and `/api/telegram/webhook` and schedules `/api/cron/cleanup` daily at `03:00 UTC`.
