import type { Metadata } from "next";
import { AndroidIcon } from "@/components/Platforms";
import { ScreenCarousel, type Screen } from "@/components/ScreenCarousel";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { TesterForm } from "@/components/TesterForm";
import { androidTesterCount } from "@/lib/rpc";

/** What Google asks for, and how many I'd like in case some drop out. */
const NEEDED = 12;
const GOAL = 20;

const TITLE = "Test Riftlog on Android";
const DESCRIPTION =
  "Help me bring Riftlog, the fan-made Riftbound companion, to Google Play.";
const PREVIEW = { title: TITLE, description: DESCRIPTION, images: "/opengraph-image.jpg" };

/** Only reached by its link, which the owner sends around. */
export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  robots: { index: false },
  openGraph: { ...PREVIEW, url: "/android-test" },
  twitter: { ...PREVIEW, card: "summary_large_image" },
};

const STEPS = [
  {
    title: "Sign up here",
    text: "With the Google account you use in the Play Store.",
  },
  {
    title: "Get my email",
    text: "It has the link to join and install Riftlog. This can take a few days.",
  },
  {
    title: "Use it for 14 days",
    text: "Stay in the test, open it now and then, and tell me what bugs you.",
  },
];

const SCREENS: Screen[] = [
  { shot: "home", caption: "Your games at a glance" },
  { shot: "board-simple", caption: "Keep score" },
  { shot: "between-games", caption: "Between games" },
  { shot: "match-detail", caption: "See how it went" },
  { shot: "history", caption: "Every match" },
  { shot: "builder", caption: "Build your decks" },
  { shot: "deck", caption: "Your decklist" },
  { shot: "share", caption: "Share a match" },
];

function Progress({ count }: { count: number }) {
  const left = GOAL - count;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4 font-display">
        <p className="text-base text-ink-secondary">
          <span className="font-mono text-3xl font-semibold text-ink-primary">
            {count}
          </span>{" "}
          of {GOAL} testers
        </p>
        <p className="text-sm font-medium text-accent-soft">
          {left > 0 ? `${left} to go` : "Goal reached, more are welcome"}
        </p>
      </div>
      <div
        role="progressbar"
        aria-label="Testers signed up"
        aria-valuemin={0}
        aria-valuemax={GOAL}
        aria-valuenow={Math.min(count, GOAL)}
        className="mt-3 h-3 overflow-hidden rounded-full bg-elevated"
      >
        <div
          className="h-full rounded-full bg-accent"
          style={{ width: `${Math.min(count / GOAL, 1) * 100}%` }}
        />
      </div>
    </div>
  );
}

export default async function AndroidTestPage() {
  const count = await androidTesterCount();
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <div className="mx-auto w-full max-w-2xl px-5 pt-14 sm:px-8 lg:pt-20">
          <AndroidIcon className="h-10 w-10 text-accent-soft" />
          <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-ink-primary sm:text-4xl">
            Test Riftlog on Android
          </h1>
          <p className="mt-4 font-display text-lg leading-relaxed text-ink-secondary">
            Riftlog is my free, fan-made companion app for Riftbound. Keep score,
            log every match and track your decks. It&apos;s out on iPhone, and now
            I&apos;m bringing it to Android.
          </p>
          <p className="mt-3 font-display text-lg leading-relaxed text-ink-secondary">
            Before I can publish it, Google wants at least {NEEDED}{" "}
            people to test it for 14 days in a row. I&apos;m looking for {GOAL},
            in case someone drops out.
          </p>

          <div className="mt-8 flex flex-col gap-8 rounded-3xl border border-border bg-surface p-6 sm:p-8">
            {count !== null && <Progress count={count} />}
            <TesterForm />
          </div>

          <h2 className="mt-12 font-display text-xl font-semibold text-ink-primary">
            How it works
          </h2>
          <ol className="mt-4 grid gap-4">
            {STEPS.map((step, index) => (
              <li key={step.title} className="flex gap-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-elevated font-mono text-base font-semibold text-accent-soft">
                  {index + 1}
                </span>
                <div className="font-display">
                  <h3 className="text-base font-semibold text-ink-primary">
                    {step.title}
                  </h3>
                  <p className="text-[15px] leading-relaxed text-ink-secondary">
                    {step.text}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <ScreenCarousel title="What you'll test" screens={SCREENS} />
      </main>
      <SiteFooter />
    </>
  );
}
