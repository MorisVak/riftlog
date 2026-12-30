import type { ReactNode } from "react";
import { APP_STORE_URL } from "@/lib/store";
import { BUY_ME_A_COFFEE_URL } from "./CoffeeLink";

const linkClass =
  "mt-4 inline-flex min-h-11 items-center rounded-full border border-border bg-elevated px-5 font-display text-sm font-semibold text-ink-primary transition-colors hover:border-accent";

function Way({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-surface p-6">
      <h2 className="font-display text-lg font-semibold text-ink-primary">{title}</h2>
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
        <p className="mt-4 font-display text-base leading-relaxed text-ink-secondary">
          I build Riftlog on my own, in my free time. If you like it, here is
          what helps.
        </p>

        <div className="mt-10 grid gap-4">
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
            <>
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
              <Way title="Buy me a coffee">
                <p>
                  A small tip, if you feel like it. It unlocks nothing: everyone
                  gets the same app.
                </p>
                <a
                  href={BUY_ME_A_COFFEE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={linkClass}
                >
                  Buy me a coffee
                </a>
              </Way>
            </>
          )}
        </div>

        <p className="mt-10 font-display text-base text-ink-primary">
          Thank you for playing with Riftlog.
        </p>
      </div>
    </main>
  );
}
