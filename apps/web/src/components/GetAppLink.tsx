"use client";

import Link from "next/link";
import { APP_STORE_URL } from "@/lib/store";

/**
 * The header's "Get the app". An iPhone goes straight to the App Store;
 * everything else goes to the download section (QR code, Android note).
 * Checked on tap, so the page itself stays static and the same for everyone.
 */
export function GetAppLink() {
  return (
    <Link
      href="/#download"
      onClick={(event) => {
        if (/iPhone|iPod/.test(navigator.userAgent)) {
          event.preventDefault();
          window.location.assign(APP_STORE_URL);
        }
      }}
      className="rounded-full bg-accent px-5 py-2 font-display text-sm font-semibold text-background shadow-accent-btn transition-colors hover:bg-accent-soft active:bg-accent-strong"
    >
      Get the app
    </Link>
  );
}
