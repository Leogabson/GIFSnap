import { config } from "@/lib/config";
import { Footer } from "@/components/Footer";
import { GifSnapApp } from "@/components/GifSnapApp";
import { Header } from "@/components/Header";
import { UserGuide } from "@/components/UserGuide";

export default function Home() {
  const turnstileSiteKey =
    config.TURNSTILE_SITE_KEY ?? config.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? null;

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-zinc-50 text-zinc-900 dark:bg-[#090D0C] dark:text-zinc-50">
      {/* Subtle radial spotlight accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[420px] bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,rgba(16,185,129,0.14),transparent)] dark:bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,rgba(16,185,129,0.22),transparent)]"
      />

      <Header />
      <div className="relative z-10 flex-1">
        <GifSnapApp turnstileSiteKey={turnstileSiteKey} />
        <UserGuide />
      </div>
      <Footer />
    </div>
  );
}
