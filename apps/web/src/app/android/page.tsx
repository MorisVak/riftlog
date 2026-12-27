import type { Metadata } from "next";
import Link from "next/link";
import { AndroidRequest } from "@/components/AndroidRequest";
import { AndroidIcon } from "@/components/Platforms";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

/** Only reached from the launch email, so search engines skip it. */
export const metadata: Metadata = {
  title: "Riftlog for Android",
  robots: { index: false },
};

export default function AndroidPage() {
  return (
    <>
      <SiteHeader />
      <main className="flex flex-1 items-center justify-center px-5 py-20 sm:px-8">
        <div className="flex w-full max-w-lg flex-col items-center rounded-3xl border border-border bg-surface px-6 py-12 text-center sm:px-10">
          <AndroidIcon className="h-10 w-10 text-accent-soft" />
          <h1 className="mt-5 font-display text-3xl font-bold tracking-tight text-ink-primary">
            Riftlog for Android
          </h1>
          <p className="mb-8 mt-4 font-display text-lg text-ink-secondary">
            Want an email when it&apos;s out?
          </p>
          <AndroidRequest />
          <p className="mt-8 font-display text-sm text-ink-secondary">
            I&apos;ll keep your address for this one email, then delete it. See
            the{" "}
            <Link href="/privacy" className="underline hover:text-ink-primary">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
