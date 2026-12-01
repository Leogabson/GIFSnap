"use client";

import { useState } from "react";

export interface ArtifactData {
  url: string;
  filename: string;
  sizeBytes: number;
  width: number;
  height: number;
  durationSec: number;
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

export function ConversionResults({ result, onReset }: ConversionResultsProps) {
  const [showTip, setShowTip] = useState(false);

  return (
    <section
      aria-label="Conversion results"
      className="mt-8 space-y-6 animate-in fade-in duration-300"
    >
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {/* WhatsApp Animated Sticker Card */}
        <div className="flex flex-col rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                WhatsApp Sticker
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Animated WebP • Transparent padding
              </p>
            </div>
            <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-500/30">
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

          <a
            href={result.sticker.url}
            download={result.sticker.filename}
            className="mt-auto inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
          >
            Download .webp
          </a>

          <div className="mt-3">
            <button
              type="button"
              onClick={() => setShowTip((v) => !v)}
              className="text-xs font-medium text-zinc-500 underline-offset-2 hover:text-zinc-800 hover:underline dark:text-zinc-400 dark:hover:text-zinc-200"
              aria-expanded={showTip}
            >
              {showTip ? "Hide import tip" : "How to import into WhatsApp?"}
            </button>
            {showTip && (
              <div className="mt-2 space-y-1.5 rounded-lg bg-zinc-50 p-3 text-xs leading-relaxed text-zinc-600 dark:bg-zinc-800/70 dark:text-zinc-300">
                <p>
                  <strong>Android:</strong> Open the downloaded{" "}
                  <code>.webp</code> in a sticker-pack app (e.g.,{" "}
                  <em>Sticker Maker</em> or <em>Personal Stickers</em>) and tap{" "}
                  <strong>Add to WhatsApp</strong>.
                </p>
                <p>
                  <strong>iPhone (iOS):</strong> Save the <code>.webp</code> to{" "}
                  <strong>Files</strong>, import it into{" "}
                  <em>Sticker Maker Studio</em>, and tap{" "}
                  <strong>Add to WhatsApp</strong>.
                </p>
                <p>
                  <strong>Desktop / Easiest mobile sync:</strong> Drag the{" "}
                  <code>.webp</code> into any WhatsApp Web/Desktop chat (such as
                  &ldquo;Message Yourself&rdquo;), then tap{" "}
                  <strong>Add to Favorites</strong> on your phone.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* WhatsApp GIF (MP4) Card */}
        <div className="flex flex-col rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                WhatsApp GIF
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Muted H.264 MP4 • Fast-start loop
              </p>
            </div>
            <span className="inline-flex items-center rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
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

          <a
            href={result.gif.url}
            download={result.gif.filename}
            className="mt-auto inline-flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            Download .mp4
          </a>
        </div>

        {/* True Animated GIF (.gif) Card */}
        {result.gifImage && (
          <div className="flex flex-col rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                  Animated GIF
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Standard .gif • For X / Discord / Web
                </p>
              </div>
              <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 ring-1 ring-inset ring-indigo-600/20 dark:bg-indigo-950/60 dark:text-indigo-300 dark:ring-indigo-500/30">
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

            <a
              href={result.gifImage.url}
              download={result.gifImage.filename}
              className="mt-auto inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              Download .gif
            </a>
          </div>
        )}
      </div>

      <div className="flex justify-center">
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
