import Link from "next/link";
import { Wordmark } from "./Wordmark";
import { SupportLink } from "./CoffeeLink";
import { GetAppLink } from "./GetAppLink";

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
          <SupportLink />
          <GetAppLink />
        </div>
      </div>
    </header>
  );
}
