"use client";

import { FormEvent, useEffect, useState } from "react";
import { TurnstileWidget } from "./TurnstileWidget";
import { ConversionResponseData, ConversionResults } from "./ConversionResults";

interface GifSnapAppProps {
  turnstileSiteKey: string | null;
}

const ALLOWED_HOSTS = new Set([
  "twitter.com",
  "x.com",
  "www.twitter.com",
  "www.x.com",
]);

const STATUS_PATH_REGEX = /^\/(?:i|[a-zA-Z0-9_]+)\/status\/\d+/;

function validateClientTweetUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return "Please paste a Twitter/X post URL.";

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return "Enter a valid URL starting with https://x.com/ or https://twitter.com/.";
  }

  if (parsed.protocol !== "https:") {
    return "Only HTTPS URLs are supported.";
  }

  if (!ALLOWED_HOSTS.has(parsed.hostname.toLowerCase())) {
    return "URL must be from x.com or twitter.com.";
  }

  if (!STATUS_PATH_REGEX.test(parsed.pathname)) {
    return "URL must link to a specific tweet (/username/status/123456).";
  }

  return null;
}

function getFriendlyErrorMessage(code: string, fallback: string): string {
  switch (code) {
    case "RATE_LIMITED":
      return "You've reached the conversion limit for now. Please wait a few minutes before trying again.";
    case "TWEET_NOT_FOUND":
      return "This tweet could not be found, or the account is private/protected.";
    case "NO_MEDIA":
      return "No GIF or video was found in that tweet.";
    case "DURATION_EXCEEDED":
      return "This video is longer than 60 seconds. GIFSnap supports videos up to 60 seconds.";
    case "FILE_TOO_LARGE":
      return "The source video exceeds the 25 MB download limit.";
    case "CAPTCHA_FAILED":
      return "Verification failed or expired. Please complete the challenge again.";
    case "INVALID_URL":
      return fallback || "Please enter a valid public Twitter/X status URL.";
    default:
      return fallback || "Conversion failed. Please try again.";
  }
}

const PROGRESS_STAGES = [
  "Fetching tweet media…",
  "Optimizing WhatsApp sticker & GIF…",
  "Validating 512×512 WebP compliance…",
];

export function GifSnapApp({ turnstileSiteKey }: GifSnapAppProps) {
  const [url, setUrl] = useState("");
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileResetCount, setTurnstileResetCount] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [stageIndex, setStageIndex] = useState(0);
  const [error, setError] = useState<{ code: string; message: string } | null>(
    null
  );
  const [result, setResult] = useState<ConversionResponseData | null>(null);
  const [pasteNotice, setPasteNotice] = useState<string | null>(null);

  const clientValidationError = url.trim() ? validateClientTweetUrl(url) : null;
  const isUrlValid = url.trim().length > 0 && clientValidationError === null;
  const requiresCaptcha = Boolean(turnstileSiteKey);
  const canSubmit =
    isUrlValid &&
    !isSubmitting &&
    (!requiresCaptcha || Boolean(turnstileToken));

  useEffect(() => {
    if (!isSubmitting) return;

    const timer = setInterval(() => {
      setStageIndex((prev) =>
        prev < PROGRESS_STAGES.length - 1 ? prev + 1 : prev
      );
    }, 3200);

    return () => clearInterval(timer);
  }, [isSubmitting]);

  async function handlePaste() {
    setPasteNotice(null);
    if (!navigator.clipboard?.readText) {
      setPasteNotice("Clipboard access unavailable — paste with Ctrl+V / ⌘V.");
      return;
    }
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setUrl(text.trim());
        setError(null);
      }
    } catch {
      setPasteNotice("Clipboard permission denied — paste with Ctrl+V / ⌘V.");
    }
  }

  function handleReset() {
    setUrl("");
    setResult(null);
    setError(null);
    setPasteNotice(null);
    if (requiresCaptcha) {
      setTurnstileResetCount((c) => c + 1);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setPasteNotice(null);

    const validationMsg = validateClientTweetUrl(url);
    if (validationMsg) {
      setError({ code: "INVALID_URL", message: validationMsg });
      return;
    }

    setStageIndex(0);
    setIsSubmitting(true);
    setResult(null);

    try {
      const res = await fetch("/api/convert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: url.trim(),
          turnstileToken: turnstileToken ?? undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        const code = data?.error?.code ?? "CONVERSION_FAILED";
        const message = getFriendlyErrorMessage(
          code,
          data?.error?.message ?? "Conversion failed."
        );
        setError({ code, message });
        if (requiresCaptcha) {
          setTurnstileResetCount((c) => c + 1);
        }
        return;
      }

      setResult(data as ConversionResponseData);
    } catch {
      setError({
        code: "UPSTREAM_ERROR",
        message: "Network error while contacting the server. Please try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-16">
      <header className="mb-8 text-center">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300">
          <span>No signup required</span>
          <span aria-hidden="true">•</span>
          <span>512×512 ≤ 500 KB</span>
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl dark:text-zinc-50">
          GIFSnap
        </h1>
        <p className="mt-2 text-sm text-zinc-600 sm:text-base dark:text-zinc-400">
          Turn any public Twitter/X GIF or short video (≤ 60s) into a
          WhatsApp-ready animated sticker and looped MP4.
        </p>
      </header>

      <main>
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-6 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <label
            htmlFor="tweet-url"
            className="mb-2 block text-sm font-medium text-zinc-800 dark:text-zinc-200"
          >
            Twitter / X Post URL
          </label>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <input
                id="tweet-url"
                type="url"
                inputMode="url"
                autoComplete="off"
                placeholder="https://x.com/user/status/123456789"
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  if (error) setError(null);
                }}
                disabled={isSubmitting}
                aria-invalid={Boolean(clientValidationError)}
                className="w-full rounded-xl border border-zinc-300 bg-zinc-50 px-3.5 py-2.5 pr-20 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:bg-zinc-900"
              />
              <div className="absolute inset-y-0 right-1.5 flex items-center gap-1">
                {url ? (
                  <button
                    type="button"
                    onClick={() => {
                      setUrl("");
                      setError(null);
                    }}
                    disabled={isSubmitting}
                    className="rounded-lg px-2 py-1 text-xs font-medium text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                  >
                    Clear
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handlePaste}
                    disabled={isSubmitting}
                    className="rounded-lg bg-zinc-200/70 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                  >
                    Paste
                  </button>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex items-center justify-center rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? "Converting…" : "Convert"}
            </button>
          </div>

          {clientValidationError && (
            <p className="mt-2 text-xs text-amber-600 dark:text-amber-400">
              {clientValidationError}
            </p>
          )}

          {pasteNotice && (
            <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
              {pasteNotice}
            </p>
          )}

          {turnstileSiteKey && (
            <div className="mt-4">
              <TurnstileWidget
                siteKey={turnstileSiteKey}
                onToken={setTurnstileToken}
                resetTrigger={turnstileResetCount}
              />
            </div>
          )}
        </form>

        {isSubmitting && (
          <div
            role="status"
            aria-live="polite"
            className="mt-6 flex items-center justify-center gap-3 rounded-2xl border border-zinc-200 bg-white p-5 text-sm text-zinc-700 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
          >
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
            <span>{PROGRESS_STAGES[stageIndex]}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-6 flex items-start justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
          >
            <div>
              <p className="font-semibold">Unable to convert tweet</p>
              <p className="mt-0.5 text-xs sm:text-sm">{error.message}</p>
            </div>
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label="Dismiss error"
              className="rounded-lg px-2 py-1 text-xs font-medium hover:bg-red-100 dark:hover:bg-red-900/50"
            >
              Dismiss
            </button>
          </div>
        )}

        {result && <ConversionResults result={result} onReset={handleReset} />}
      </main>
    </div>
  );
}
