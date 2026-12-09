"use client";

import { KeyboardEvent, ReactNode, useState } from "react";
import { TELEGRAM_BOT_HANDLE, TELEGRAM_BOT_URL } from "@/lib/constants";

type PlatformTab = "ios" | "android" | "desktop";

const PLATFORM_TABS: {
  id: PlatformTab;
  mobileLabel: string;
  desktopLabel: string;
}[] = [
  { id: "ios", mobileLabel: "iOS", desktopLabel: "iPhone (iOS)" },
  { id: "android", mobileLabel: "Android", desktopLabel: "Android" },
  {
    id: "desktop",
    mobileLabel: "Web / Desktop",
    desktopLabel: "WhatsApp Web / Desktop",
  },
];

const TAB_STEPS: Record<PlatformTab, ReactNode[]> = {
  ios: [
    <>
      Tap <strong>Download Sticker (.webp)</strong> and save it to the{" "}
      <strong>Files</strong> app.
    </>,
    <>
      Open <strong>WhatsApp</strong> → open any chat → tap the{" "}
      <strong>Sticker icon</strong> → tap <strong>+</strong> (Create), or use a
      free importer app (such as <em>Sticker Maker Studio</em> or{" "}
      <em>Personal Stickers</em>) to import the saved <code>.webp</code> from
      Files.
    </>,
    <>
      Tap <strong>Add to WhatsApp</strong> — your animated sticker is ready in
      your tray.
    </>,
  ],
  android: [
    <>
      Tap <strong>Download Sticker (.webp)</strong> (saves to your{" "}
      <code>Downloads</code> folder).
    </>,
    <>
      Open any WhatsApp sticker importer (e.g., <em>Sticker.ly</em>,{" "}
      <em>Personal Stickers for WhatsApp</em>, or <em>Sticker Maker</em>) →
      select <strong>Create animated pack</strong> → pick the <code>.webp</code>{" "}
      from <code>Downloads</code>.
    </>,
    <>
      Tap <strong>Add to WhatsApp</strong> and send it directly from your
      sticker tray.
    </>,
  ],
  desktop: [
    <>
      Click <strong>Download Sticker (.webp)</strong> (or{" "}
      <strong>Download MP4</strong> if you want to send it directly as a looping
      GIF).
    </>,
    <>
      In WhatsApp Web or Desktop, open a chat → click the <strong>+</strong>{" "}
      (Attach) icon → choose <strong>New Sticker</strong> (or drag and drop the{" "}
      <code>.mp4</code> and toggle the <strong>GIF</strong> switch in the
      preview).
    </>,
  ],
};

const FAQ_ITEMS = [
  {
    id: "faq-fail",
    question: "Why did my link fail?",
    answer:
      "GIFSnap only works with public X/Twitter posts that contain a GIF or video. Links to private/protected accounts, deleted tweets, or text/image-only tweets cannot be converted.",
  },
  {
    id: "faq-limits",
    question: "What are the duration and size limits?",
    answer:
      "Source videos can be up to 60 seconds long and 25 MB in size. Animated WebP stickers are automatically trimmed to 10 seconds and compressed to 512×512 at ≤ 500 KB to pass WhatsApp's strict sticker limits.",
  },
  {
    id: "faq-storage",
    question: "Are my downloads stored?",
    answer:
      "No accounts or tracking are required. Converted files are stored temporarily only so you can preview and download them, and are automatically deleted after 24 hours.",
  },
  {
    id: "faq-checkerboard",
    question: "Why does the .webp have checkerboard padding?",
    answer:
      "WhatsApp requires animated stickers to be an exact 512×512 square. To avoid stretching or cropping your video, GIFSnap centers it inside a transparent 512×512 canvas (shown as a checkerboard in the preview).",
  },
];

export function UserGuide() {
  const [activeTab, setActiveTab] = useState<PlatformTab>("ios");
  const [openFaqId, setOpenFaqId] = useState<string | null>(
    FAQ_ITEMS[0]?.id ?? null
  );

  function handleTabKeyDown(
    e: KeyboardEvent<HTMLButtonElement>,
    index: number
  ) {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      const next = PLATFORM_TABS[(index + 1) % PLATFORM_TABS.length];
      if (next) setActiveTab(next.id);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      const prev =
        PLATFORM_TABS[
          (index - 1 + PLATFORM_TABS.length) % PLATFORM_TABS.length
        ];
      if (prev) setActiveTab(prev.id);
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-12 px-4 pb-16 sm:space-y-16 sm:px-6 sm:pb-20">
      {/* A. How It Works */}
      <section id="how-it-works" className="scroll-mt-20">
        <div className="mb-6 text-center">
          <h2 className="text-xl font-bold tracking-tight text-zinc-900 sm:text-2xl dark:text-zinc-50">
            How It Works
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Three quick steps from tweet to WhatsApp sticker tray.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            {
              step: "1",
              title: "Copy any public X / Twitter link",
              desc: "Tap Share → Copy Link on any GIF or video post (≤ 60s).",
            },
            {
              step: "2",
              title: "Paste & Convert",
              desc: "GIFSnap trims, resizes, and compresses to WhatsApp's strict 512×512 and ≤ 500 KB sticker rules.",
            },
            {
              step: "3",
              title: "Download & Share",
              desc: "Save the .webp sticker, muted .mp4, or universal .gif with no watermarks or signup.",
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-2xl border border-zinc-200/80 bg-white/80 p-4 shadow-sm sm:p-6 dark:border-zinc-800 dark:bg-zinc-900/60"
            >
              <span className="mb-3 inline-flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/15 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                {item.step}
              </span>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                {item.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* B. Interactive WhatsApp Sticker Import Guide */}
      <section id="whatsapp-guide" className="scroll-mt-20">
        <div className="mb-6 text-center">
          <h2 className="text-xl font-bold tracking-tight text-zinc-900 sm:text-2xl dark:text-zinc-50">
            How to Import{" "}
            <code className="rounded bg-zinc-200/70 px-1.5 py-0.5 text-base font-semibold sm:text-lg dark:bg-zinc-800">
              .webp
            </code>{" "}
            Stickers into WhatsApp
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Choose your device for step-by-step instructions.
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200/80 bg-white/80 p-4 shadow-sm sm:p-6 dark:border-zinc-800 dark:bg-zinc-900/60">
          <div
            role="tablist"
            aria-label="Device import instructions"
            className="mb-5 grid grid-cols-3 gap-1 rounded-xl bg-zinc-100 p-1 dark:bg-white/5"
          >
            {PLATFORM_TABS.map((tab, index) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`tab-${tab.id}`}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  aria-controls={`panel-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                  className={`min-h-[40px] whitespace-nowrap rounded-lg px-2 py-2 text-center text-xs font-semibold transition sm:px-3 sm:text-sm ${
                    selected
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white"
                  }`}
                >
                  <span className="sm:hidden">{tab.mobileLabel}</span>
                  <span className="hidden sm:inline">{tab.desktopLabel}</span>
                </button>
              );
            })}
          </div>

          <div
            id={`panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`tab-${activeTab}`}
          >
            <ol className="space-y-3.5 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
              {TAB_STEPS[activeTab].map((content, idx) => (
                <li key={idx} className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">{content}</div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* C. Which Format Should I Download? */}
      <section id="formats" className="scroll-mt-20">
        <div className="mb-6 text-center">
          <h2 className="text-xl font-bold tracking-tight text-zinc-900 sm:text-2xl dark:text-zinc-50">
            Which Format Should I Download?
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Every conversion outputs all three formats automatically.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-emerald-500/30 bg-white/80 p-4 shadow-sm sm:p-6 dark:bg-zinc-900/60">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                WhatsApp Sticker (.webp)
              </h3>
              <span className="whitespace-nowrap shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                512×512
              </span>
            </div>
            <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              <code>512×512</code>, <code>≤ 500 KB</code>, <code>≤ 10s</code>,
              transparent padding — best for your WhatsApp sticker tray.
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-200/80 bg-white/80 p-4 shadow-sm sm:p-6 dark:border-zinc-800 dark:bg-zinc-900/60">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                WhatsApp GIF (.mp4)
              </h3>
              <span className="whitespace-nowrap shrink-0 rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                H.264
              </span>
            </div>
            <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              Muted H.264, <code>faststart</code> loop, smallest file size —
              best for sending directly in WhatsApp or iMessage chats as a crisp
              looping GIF.
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-200/80 bg-white/80 p-4 shadow-sm sm:p-6 dark:border-zinc-800 dark:bg-zinc-900/60">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                Animated GIF (.gif)
              </h3>
              <span className="whitespace-nowrap shrink-0 rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                Universal
              </span>
            </div>
            <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              Universal palette-optimized <code>.gif</code> — best for Discord,
              Slack, X/Twitter replies (shows the GIF badge), and older
              platforms.
            </p>
          </div>
        </div>
      </section>

      {/* D. Telegram Bot Callout */}
      <section id="telegram-bot" className="scroll-mt-20">
        <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-emerald-500/25 bg-gradient-to-br from-emerald-500/10 via-white to-zinc-50 p-4 shadow-sm sm:flex-row sm:items-center sm:p-6 dark:from-emerald-950/50 dark:via-zinc-900 dark:to-zinc-900">
          <div className="max-w-xl">
            <span className="inline-block rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              Convert on the go • {TELEGRAM_BOT_HANDLE}
            </span>
            <h2 className="mt-2 text-lg font-bold text-zinc-900 dark:text-zinc-50">
              Use the GIFSnap Telegram Bot
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-zinc-600 sm:text-sm dark:text-zinc-400">
              Paste any public <code>x.com</code> or <code>twitter.com</code>{" "}
              status link in <strong>{TELEGRAM_BOT_HANDLE}</strong> to get the
              WhatsApp-ready <code>.webp</code> sticker and looped{" "}
              <code>.mp4</code> right in chat.
            </p>
          </div>
          <a
            href={TELEGRAM_BOT_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center rounded-xl border border-emerald-600/30 bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500 sm:w-auto"
          >
            Open {TELEGRAM_BOT_HANDLE} →
          </a>
        </div>
      </section>

      {/* E. Collapsible FAQ & Privacy Accordion */}
      <section id="faq" className="scroll-mt-20">
        <div className="mb-6 text-center">
          <h2 className="text-xl font-bold tracking-tight text-zinc-900 sm:text-2xl dark:text-zinc-50">
            Frequently Asked Questions
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Limits, privacy, and troubleshooting.
          </p>
        </div>

        <div className="divide-y divide-zinc-200 overflow-hidden rounded-2xl border border-zinc-200/80 bg-white/80 shadow-sm dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/60">
          {FAQ_ITEMS.map((item) => {
            const isOpen = openFaqId === item.id;
            return (
              <div key={item.id}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`answer-${item.id}`}
                  onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                  className="flex min-h-[52px] w-full items-center justify-between gap-4 px-4 py-4 text-left text-sm font-semibold text-zinc-900 transition hover:bg-zinc-50 sm:px-6 dark:text-zinc-50 dark:hover:bg-zinc-800/50"
                >
                  <span>{item.question}</span>
                  <span
                    aria-hidden="true"
                    className="shrink-0 text-base text-zinc-400"
                  >
                    {isOpen ? "−" : "+"}
                  </span>
                </button>
                {isOpen && (
                  <div
                    id={`answer-${item.id}`}
                    className="px-4 pb-4 text-xs leading-relaxed text-zinc-600 sm:px-6 sm:text-sm dark:text-zinc-400"
                  >
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
