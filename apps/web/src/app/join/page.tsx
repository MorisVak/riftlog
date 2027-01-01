import type { Metadata } from "next";
import { JoinMatch } from "@/components/JoinMatch";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

/** Where a match's QR code leads when it's scanned with the phone's camera. */
export const metadata: Metadata = {
  title: "Join a match",
  robots: { index: false },
};

export default function JoinPage() {
  return (
    <>
      <SiteHeader />
      <main className="flex flex-1 items-center justify-center px-5 py-20 sm:px-8">
        <div className="flex w-full max-w-lg flex-col items-center rounded-3xl border border-border bg-surface px-6 py-12 text-center sm:px-10">
          <h1 className="font-display text-3xl font-bold tracking-tight text-ink-primary">
            Join a match
          </h1>
          <JoinMatch />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
