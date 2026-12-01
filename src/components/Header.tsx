"use client";

import Link from "next/link";
import { BrandLogo } from "./BrandLogo";

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200/70 bg-white/80 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#090D0C]/85">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <BrandLogo variant="lockup" size="md" />
        </Link>

        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-3 overflow-x-auto text-xs font-medium text-zinc-600 sm:gap-5 sm:text-sm dark:text-zinc-400"
        >
          <a
            href="#how-it-works"
            className="whitespace-nowrap transition hover:text-zinc-900 dark:hover:text-zinc-100"
          >
            How it works
          </a>
          <a
            href="#whatsapp-guide"
            className="whitespace-nowrap transition hover:text-zinc-900 dark:hover:text-zinc-100"
          >
            WhatsApp Guide
          </a>
          <a
            href="#formats"
            className="hidden whitespace-nowrap transition hover:text-zinc-900 sm:inline dark:hover:text-zinc-100"
          >
            Formats
          </a>
          <a
            href="#faq"
            className="whitespace-nowrap transition hover:text-zinc-900 dark:hover:text-zinc-100"
          >
            FAQ
          </a>
          <a
            href="#telegram-bot"
            className="shrink-0 whitespace-nowrap rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-500/20 dark:text-emerald-300"
          >
            Telegram Bot
          </a>
        </nav>
      </div>
    </header>
  );
}
