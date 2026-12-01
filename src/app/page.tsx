import { config } from "@/lib/config";
import { GifSnapApp } from "@/components/GifSnapApp";

export default function Home() {
  const turnstileSiteKey =
    config.TURNSTILE_SITE_KEY ?? config.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? null;

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50">
      <GifSnapApp turnstileSiteKey={turnstileSiteKey} />
    </div>
  );
}
