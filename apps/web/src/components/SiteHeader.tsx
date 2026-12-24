import Link from "next/link";
import { Wordmark } from "./Wordmark";
import { CoffeeLink } from "./CoffeeLink";

const NAV_LINKS = [
  { href: "/#before", label: "Decks" },
  { href: "/#table", label: "Scoring" },
  { href: "/#after", label: "History" },
  { href: "/#coming-later", label: "Roadmap" },
];

/**
 * A light glass bar, not a dark strip: the hero's painting runs on behind it
 * (the hero pulls itself up under the bar), and further down the page it takes
 * the tone of whatever scrolls past.
 */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-ink-primary/10 bg-background/60 backdrop-blur-lg">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5 sm:px-8">
        <Link href="/" aria-label="Riftlog home">
          <Wordmark />
        </Link>

        <nav className="hidden items-center gap-8 md:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="font-display text-[15px] font-semibold text-ink-primary transition-colors hover:text-accent-soft"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <CoffeeLink />
          <Link
            href="/#waitlist"
            className="rounded-full bg-accent px-5 py-2 font-display text-sm font-semibold text-background shadow-accent-btn transition-colors hover:bg-accent-soft active:bg-accent-strong"
          >
            <span className="sm:hidden">Waitlist</span>
            <span className="hidden sm:inline">Join the waitlist</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
