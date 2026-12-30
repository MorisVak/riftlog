import Link from "next/link";
import { RiotStatements } from "./RiotStatements";
import { Wordmark } from "./Wordmark";

const FOOTER_LINKS = [
  { href: "/legal-notice", label: "Legal Notice" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Service" },
  { href: "/contact", label: "Contact" },
  { href: "/support", label: "Support Riftlog" },
];

const linkClass =
  "font-display text-sm font-medium text-ink-secondary transition-colors hover:text-ink-primary";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border/60">
      <div className="mx-auto w-full max-w-6xl px-5 py-14 sm:px-8">
        <div className="flex flex-col gap-8 sm:flex-row sm:items-center sm:justify-between">
          <Link href="/" aria-label="Riftlog home">
            <Wordmark />
          </Link>
          <nav aria-label="More" className="flex flex-wrap gap-x-8 gap-y-3">
            {FOOTER_LINKS.map((link) => (
              <Link key={link.href} href={link.href} className={linkClass}>
                {link.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="mt-10 space-y-3 border-t border-border/60 pt-8">
          <RiotStatements />
          {/* Required credit for the Android robot (CC BY 3.0), shown in the
              hero's platform chips. */}
          <p className="max-w-3xl font-display text-xs leading-relaxed text-ink-secondary">
            The Android robot is reproduced or modified from work created and
            shared by Google and used according to terms described in the
            Creative Commons 3.0 Attribution License.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2 pt-1 font-display text-xs text-ink-secondary">
            <p>© {new Date().getFullYear()} Riftlog</p>
            {/* The icon creature, the lettering and the hero painting. */}
            <p>
              Original art by{" "}
              <a
                href="https://www.instagram.com/amon.artwork"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-ink-primary underline underline-offset-2 transition-colors hover:text-accent-soft"
              >
                @amon.artwork
              </a>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
