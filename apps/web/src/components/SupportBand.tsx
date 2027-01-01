import Link from "next/link";
import { CoffeeButton } from "./CoffeeLink";
import { Reveal } from "./Reveal";

/** The home page's call for support, before the download card. */
export function SupportBand() {
  return (
    <section
      id="support"
      className="relative scroll-mt-20 border-t border-border/60"
    >
      <Reveal className="mx-auto flex w-full max-w-6xl flex-col items-center gap-8 px-5 py-16 text-center sm:px-8 md:flex-row md:justify-between md:text-left lg:py-20">
        <div className="max-w-xl">
          <h2 className="font-display text-3xl font-bold tracking-tight text-ink-primary sm:text-4xl">
            Support Riftlog
          </h2>
          <p className="mt-4 font-display text-lg leading-relaxed text-ink-secondary">
            Riftlog is free, and it will stay that way. But servers and
            infrastructure cost money, and the more people use it, the more it
            costs. A coffee helps me cover that.
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-center gap-4">
          <CoffeeButton />
          <Link
            href="/support"
            className="font-display text-sm font-medium text-accent-soft underline underline-offset-4 hover:text-ink-primary"
          >
            Other ways to help
          </Link>
        </div>
      </Reveal>
    </section>
  );
}
