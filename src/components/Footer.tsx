import { BrandLogo } from "./BrandLogo";

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-zinc-200/80 bg-zinc-50/50 dark:border-zinc-800/80 dark:bg-[#090D0C]/80">
      <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-zinc-500 sm:flex-row sm:px-6 dark:text-zinc-400">
        <div className="flex items-center gap-2">
          <BrandLogo variant="icon" size="sm" />
          <p>
            © {year}{" "}
            <span className="font-semibold text-zinc-800 dark:text-zinc-200">
              GIFSnap
            </span>
            . Built for fast X/Twitter to WhatsApp media.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <span>No signup • Auto-deleted after 24h</span>
          <a
            href="/api/healthz"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-medium text-zinc-700 underline-offset-2 hover:underline dark:text-zinc-300"
          >
            <span
              className="h-1.5 w-1.5 rounded-full bg-emerald-500"
              aria-hidden="true"
            />
            API Status
          </a>
        </div>
      </div>
    </footer>
  );
}
