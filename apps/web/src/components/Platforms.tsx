import Image from "next/image";
import badge from "../../assets/store/app-store-badge.svg";
import { APP_STORE_URL } from "@/lib/store";

/**
 * The Android robot head (Material Symbols "android", Apache 2.0). The robot
 * itself is Google's, shared under CC BY 3.0 — the credit is in SiteFooter.
 */
export function AndroidIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden
      className={className}
    >
      <path d="M17.6 9.48l1.84-3.18c.16-.31.04-.69-.26-.85-.29-.15-.65-.06-.83.22l-1.88 3.24c-2.86-1.21-6.08-1.21-8.94 0L5.65 5.67c-.19-.29-.58-.38-.87-.2-.28.18-.37.54-.22.83L6.4 9.48C3.3 11.25 1.28 14.44 1 18h22c-.28-3.56-2.3-6.75-5.4-8.52zM7 15.25c-.69 0-1.25-.56-1.25-1.25s.56-1.25 1.25-1.25 1.25.56 1.25 1.25-.56 1.25-1.25 1.25zm10 0c-.69 0-1.25-.56-1.25-1.25s.56-1.25 1.25-1.25 1.25.56 1.25 1.25-.56 1.25-1.25 1.25z" />
    </svg>
  );
}

/**
 * Where to get Riftlog, for the hero: Apple's official badge (artwork from
 * Apple's marketing tools, never altered) and what's happening with Android.
 */
export function Platforms() {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-4">
      <a
        href={APP_STORE_URL}
        className="rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
      >
        <Image
          src={badge}
          alt="Download on the App Store"
          className="h-14 w-auto"
        />
      </a>
      <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-1.5 font-display text-sm font-medium text-ink-primary">
        <AndroidIcon className="h-4 w-4 text-accent-soft" />
        Android coming later
      </span>
    </div>
  );
}
