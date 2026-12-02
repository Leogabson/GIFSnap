"use client";

import { useState, useSyncExternalStore } from "react";

export interface ArtifactData {
  url: string;
  filename: string;
  sizeBytes: number;
  width: number;
  height: number;
  durationSec: number;
  trimmed?: boolean;
}

export interface ConversionResponseData {
  id: string;
  sourceUrl: string;
  sticker: ArtifactData;
  gif: ArtifactData;
  gifImage?: ArtifactData;
}

interface ConversionResultsProps {
  result: ConversionResponseData;
  onReset: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function ShareIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4"
      aria-hidden="true"
    >
      <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
      <polyline points="16 6 12 2 8 6" />
      <line x1="12" y1="2" x2="12" y2="15" />
    </svg>
  );
}

const emptySubscribe = () => () => {};
const getCanShare = () =>
  typeof navigator !== "undefined" && typeof navigator.share === "function";

export function ConversionResults({ result, onReset }: ConversionResultsProps) {
  const canShare = useSyncExternalStore(
    emptySubscribe,
    getCanShare,
    () => false
  );
  const [shareError, setShareError] = useState<string | null>(null);

  async function handleShare(artifact: ArtifactData, title: string) {
    setShareError(null);
    if (!navigator.share) return;

    const absoluteUrl = new URL(
      artifact.url,
      window.location.origin
    ).toString();

    try {
      const response = await fetch(artifact.url);
      const blob = await response.blob();
      const file = new File([blob], artifact.filename, {
        type: blob.type || "application/octet-stream",
      });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title,
          files: [file],
        });
        return;
      }

      await navigator.share({
        title,
        url: absoluteUrl,
      });
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
      setShareError("Could not open share sheet. Use Download instead.");
    }
  }

  return (
    <section
      aria-label="Conversion results"
      className="mt-8 space-y-5 animate-in fade-in duration-300"
    >
      {shareError && (
        <p
          role="status"
          className="text-center text-xs text-amber-600 dark:text-amber-400"
        >
          {shareError}
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* 1. WhatsApp Animated Sticker (.webp) Card */}
        <div className="flex flex-col rounded-2xl border border-emerald-500/30 bg-white p-4 shadow-sm ring-1 ring-emerald-500/10 sm:p-5 dark:border-emerald-500/30 dark:bg-zinc-900/90">
          <div className="mb-3 flex min-h-[3.25rem] items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                  WhatsApp Sticker
                </h2>
                <span className="whitespace-nowrap shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                  WhatsApp Ready
                </span>
              </div>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                Animated WebP • Transparent padding
              </p>
            </div>
            <span className="whitespace-nowrap shrink-0 inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-500/30">
              ≤ 500 KB ✓
            </span>
          </div>

          <div
            className="relative mb-4 flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-700"
            style={{
              backgroundImage:
                "linear-gradient(45deg, #e4e4e7 25%, transparent 25%), linear-gradient(-45deg, #e4e4e7 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e4e4e7 75%), linear-gradient(-45deg, transparent 75%, #e4e4e7 75%)",
              backgroundSize: "16px 16px",
              backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0",
              backgroundColor: "#f4f4f5",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={result.sticker.url}
              alt="Converted WhatsApp animated sticker preview"
              className="h-full w-full object-contain p-2"
            />
          </div>

          <p className="mb-3 text-xs text-zinc-600 dark:text-zinc-300">
            <span className="font-semibold text-zinc-800 dark:text-zinc-100">
              Best for:
            </span>{" "}
            Import into WhatsApp Stickers
          </p>

          <div className="mb-4 flex flex-wrap gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-300">
            <span className="rounded-md bg-zinc-100 px-2 py-1 dark:bg-zinc-800">
              {result.sticker.width}×{result.sticker.height}
            </span>
            <span className="rounded-md bg-zinc-100 px-2 py-1 dark:bg-zinc-800">
              {formatBytes(result.sticker.sizeBytes)}
            </span>
            {result.sticker.durationSec > 0 && (
              <span className="rounded-md bg-zinc-100 px-2 py-1 dark:bg-zinc-800">
                {result.sticker.durationSec}s
              </span>
            )}
          </div>

          {result.sticker.trimmed && (
            <p className="mb-4 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1.5 text-xs text-emerald-700 dark:text-emerald-300">
              Auto-trimmed to {result.sticker.durationSec}s to fit
              WhatsApp&apos;s 500 KB limit
            </p>
          )}

          <div className="mt-auto flex items-center gap-2">
            <a
              href={result.sticker.url}
              download={result.sticker.filename}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
            >
              Download Sticker (.webp)
            </a>
            {canShare && (
              <button
                type="button"
                onClick={() =>
                  handleShare(result.sticker, "GIFSnap WhatsApp Sticker")
                }
                aria-label="Share WhatsApp Sticker"
                title="Share Sticker"
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              >
                <ShareIcon />
              </button>
            )}
          </div>

          <div className="mt-3 flex justify-start">
            <a
              href="#whatsapp-guide"
              className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-700 transition hover:border-emerald-500/40 hover:text-emerald-700 dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-300 dark:hover:text-emerald-300"
            >
              How to import into WhatsApp? →
            </a>
          </div>
        </div>

        {/* 2. WhatsApp GIF (MP4) Card */}
        <div className="flex flex-col rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5 dark:border-zinc-800 dark:bg-zinc-900/90">
          <div className="mb-3 flex min-h-[3.25rem] items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                WhatsApp GIF
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                Muted H.264 MP4 • Fast-start loop
              </p>
            </div>
            <span className="whitespace-nowrap shrink-0 inline-flex items-center rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              MP4
            </span>
          </div>

          <div className="relative mb-4 flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl border border-zinc-200 bg-zinc-950 dark:border-zinc-700">
            <video
              src={result.gif.url}
              autoPlay
              loop
              muted
              playsInline
              controls
              className="max-h-full max-w-full rounded-lg object-contain"
            />
          </div>

          <p className="mb-3 text-xs text-zinc-600 dark:text-zinc-300">
            <span className="font-semibold text-zinc-800 dark:text-zinc-100">
              Best for:
            </span>{" "}
            Send as a crisp looping video/GIF in chat
          </p>

          <div className="mb-4 flex flex-wrap gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-300">
            <span className="rounded-md bg-zinc-100 px-2 py-1 dark:bg-zinc-800">
              {result.gif.width}×{result.gif.height}
            </span>
            <span className="rounded-md bg-zinc-100 px-2 py-1 dark:bg-zinc-800">
              {formatBytes(result.gif.sizeBytes)}
            </span>
            {result.gif.durationSec > 0 && (
              <span className="rounded-md bg-zinc-100 px-2 py-1 dark:bg-zinc-800">
                {result.gif.durationSec}s
              </span>
            )}
          </div>

          <div className="mt-auto flex items-center gap-2">
            <a
              href={result.gif.url}
              download={result.gif.filename}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-zinc-100 px-4 py-2.5 text-sm font-semibold text-zinc-900 transition hover:bg-zinc-200 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
            >
              Download MP4
            </a>
            {canShare && (
              <button
                type="button"
                onClick={() => handleShare(result.gif, "GIFSnap WhatsApp GIF")}
                aria-label="Share WhatsApp MP4"
                title="Share MP4"
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              >
                <ShareIcon />
              </button>
            )}
          </div>
        </div>

        {/* 3. True Animated GIF (.gif) Card */}
        {result.gifImage && (
          <div className="flex flex-col rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5 dark:border-zinc-800 dark:bg-zinc-900/90">
            <div className="mb-3 flex min-h-[3.25rem] items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                  Animated GIF
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  Universal .gif • Palette optimized
                </p>
              </div>
              <span className="whitespace-nowrap shrink-0 inline-flex items-center rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                GIF
              </span>
            </div>

            <div className="relative mb-4 flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl border border-zinc-200 bg-zinc-950 dark:border-zinc-700">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={result.gifImage.url}
                alt="Converted animated GIF preview"
                className="max-h-full max-w-full rounded-lg object-contain"
              />
            </div>

            <p className="mb-3 text-xs text-zinc-600 dark:text-zinc-300">
              <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                Best for:
              </span>{" "}
              Upload to Discord, Slack, X replies, or web
            </p>

            <div className="mb-4 flex flex-wrap gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-300">
              <span className="rounded-md bg-zinc-100 px-2 py-1 dark:bg-zinc-800">
                {result.gifImage.width}×{result.gifImage.height}
              </span>
              <span className="rounded-md bg-zinc-100 px-2 py-1 dark:bg-zinc-800">
                {formatBytes(result.gifImage.sizeBytes)}
              </span>
              {result.gifImage.durationSec > 0 && (
                <span className="rounded-md bg-zinc-100 px-2 py-1 dark:bg-zinc-800">
                  {result.gifImage.durationSec}s
                </span>
              )}
            </div>

            <div className="mt-auto flex items-center gap-2">
              <a
                href={result.gifImage.url}
                download={result.gifImage.filename}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-zinc-100 px-4 py-2.5 text-sm font-semibold text-zinc-900 transition hover:bg-zinc-200 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
              >
                Download GIF
              </a>
              {canShare && (
                <button
                  type="button"
                  onClick={() =>
                    handleShare(result.gifImage!, "GIFSnap Animated GIF")
                  }
                  aria-label="Share Animated GIF"
                  title="Share GIF"
                  className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  <ShareIcon />
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="flex justify-center pt-1">
        <button
          type="button"
          onClick={onReset}
          className="rounded-xl border border-zinc-300 bg-white px-5 py-2.5 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          Convert another tweet
        </button>
      </div>
    </section>
  );
}
