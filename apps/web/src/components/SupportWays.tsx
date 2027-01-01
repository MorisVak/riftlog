import type { ReactNode } from "react";
import { APP_STORE_URL } from "@/lib/store";
import { CoffeeButton } from "./CoffeeLink";

const linkClass =
  "mt-4 inline-flex min-h-11 items-center rounded-full border border-border bg-elevated px-5 font-display text-sm font-semibold text-ink-primary transition-colors hover:border-accent";

function Way({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-surface p-6">
      <h3 className="font-display text-lg font-semibold text-ink-primary">{title}</h3>
      <div className="mt-1.5 font-display text-[15px] leading-relaxed text-ink-secondary">
        {children}
      </div>
    </section>
  );
}

/**
 * The ways to support Riftlog, for /support and /support/app.
 *
 * `inAndroidApp`: the version the Android app opens. Google Play doesn't let
 * an app lead to a page with another way to pay, so nothing there may link to
 * the coffee page, directly or through the site's own menu.
 */
export function SupportWays({ inAndroidApp = false }: { inAndroidApp?: boolean }) {
  return (
    <main className="flex-1">
      <div className="mx-auto w-full max-w-3xl px-5 py-14 sm:px-8 lg:py-20">
        <h1 className="font-display text-3xl font-bold tracking-tight text-ink-primary sm:text-4xl">
          Support Riftlog
        </h1>
        <p className="mt-4 font-display text-lg leading-relaxed text-ink-secondary">
          Riftlog is free, and it will stay that way.
        </p>

        {!inAndroidApp && (
          <section className="relative mt-10 overflow-hidden rounded-3xl border border-accent/50 bg-surface px-6 py-10 text-center phone-glow sm:px-12">
            <div
              aria-hidden
              className="pointer-events-none absolute left-1/2 top-full h-[260px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/20 blur-[110px]"
            />
            <div className="relative">
              <h2 className="font-display text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
                Buy me a coffee
              </h2>
              <p className="mx-auto mt-3 mb-7 max-w-md font-display text-base leading-relaxed text-ink-secondary">
                Servers and infrastructure cost money, and the more people use
                Riftlog, the more it costs. A coffee helps me cover that.
              </p>
              <CoffeeButton />
              <p className="mx-auto mt-5 max-w-md font-display text-sm leading-relaxed text-ink-secondary">
                It unlocks nothing: everyone gets the same app. I&apos;ll be as
                open as I can about what Riftlog costs.
              </p>
            </div>
          </section>
        )}

        <h2 className="mt-12 font-display text-xl font-semibold text-ink-primary">
          {inAndroidApp ? "What helps" : "Other ways to help"}
        </h2>
        <div className="mt-5 grid gap-4">
          <Way title="Tell your friends">
            <p>
              Show it to the people you play with, or share a match or a deck as
              a picture.
            </p>
          </Way>

          <Way title="Send feedback">
            <p>
              Tell me what bugs you and what you miss. In the app: Profile, then
              Send feedback.
            </p>
            {!inAndroidApp && (
              <a href="/contact" className={linkClass}>
                Write to me
              </a>
            )}
          </Way>

          {!inAndroidApp && (
            <Way title="Rate it in the App Store">
              <p>A rating helps other players find Riftlog.</p>
              <a
                href={`${APP_STORE_URL}?action=write-review`}
                target="_blank"
                rel="noopener noreferrer"
                className={linkClass}
              >
                Rate Riftlog
              </a>
            </Way>
          )}
        </div>

        <p className="mt-10 font-display text-base text-ink-primary">
          Thank you for playing with Riftlog.
        </p>
      </div>
    </main>
  );
}
