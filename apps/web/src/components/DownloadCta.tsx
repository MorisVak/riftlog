import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import qrCode from "../../assets/store/app-store-qr.png";
import { APP_STORE_URL } from "@/lib/store";
import { Backdrop } from "./Backdrop";
import { AndroidIcon } from "./Platforms";
import { Reveal } from "./Reveal";

/**
 * The page's last word: get the app. The QR code is for people reading on a
 * computer, so it's hidden on phones. It comes from Apple's marketing tools
 * and opens Riftlog's App Store page. The App Store badge itself is in the
 * hero only (Apple: one badge per layout).
 */
export function DownloadCta() {
  return (
    <section
      id="download"
      className="relative scroll-mt-20 overflow-hidden border-t border-border/60"
    >
      <Backdrop at="frame" glow={false} />
      <div className="relative mx-auto w-full max-w-6xl px-5 py-20 sm:px-8 lg:py-24">
        <Reveal className="relative overflow-hidden rounded-3xl border border-border bg-surface px-6 py-14 phone-glow sm:px-12">
          {/* Periwinkle glow wash inside the band. */}
          <div
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-full h-[320px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/20 blur-[110px]"
          />
          <div className="relative mx-auto flex max-w-4xl flex-col items-center gap-12 md:flex-row md:justify-between">
            <div className="flex max-w-lg flex-col items-center text-center md:items-start md:text-left">
              <h2 className="font-display text-3xl font-bold tracking-tight text-ink-primary sm:text-4xl">
                Riftlog is out now!
              </h2>
              <p className="mt-4 font-display text-lg text-ink-secondary">
                Get it for free on your iPhone.
              </p>
              <a
                href={APP_STORE_URL}
                className="mt-8 inline-flex items-center justify-center gap-2 rounded-full bg-accent px-6 py-3 font-display text-base font-semibold text-background shadow-accent-btn transition-colors hover:bg-accent-soft active:bg-accent-strong"
              >
                Open the App Store
                <ArrowUpRight size={18} strokeWidth={2.5} />
              </a>

              <div className="mt-10 flex flex-col items-center gap-3 border-t border-border pt-6 md:flex-row md:items-start">
                <AndroidIcon className="h-6 w-6 shrink-0 text-accent-soft" />
                <p className="font-display text-base text-ink-secondary">
                  <strong className="font-semibold text-ink-primary">
                    Android is coming later.
                  </strong>{" "}
                  I&apos;ve started the approval process with Google Play.
                  Riftlog will be there once it&apos;s approved.
                </p>
              </div>
            </div>

            <div className="hidden shrink-0 flex-col items-center gap-4 md:flex">
              <Image
                src={qrCode}
                alt="QR code that opens Riftlog in the App Store"
                sizes="208px"
                className="h-52 w-52 rounded-2xl"
              />
              <p className="font-display text-sm text-ink-secondary">
                Scan it with your iPhone
              </p>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
