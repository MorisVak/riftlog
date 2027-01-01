"use client";

import { useSyncExternalStore } from "react";
import { cleanRoomCode, formatRoomCode, isRoomCode } from "@riftlog/core";
import { APP_STORE_URL } from "@/lib/store";

const subscribe = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};

/**
 * The code from the link, and the way into the app. It sits after the `#`, so
 * it never reaches server logs or visit counts.
 */
export function JoinMatch() {
  const hash = useSyncExternalStore(
    subscribe,
    () => window.location.hash.slice(1),
    () => "",
  );
  const code = cleanRoomCode(hash);
  const valid = isRoomCode(code);

  return (
    <>
      {valid && (
        <p className="mt-6 font-mono text-4xl tracking-widest text-ink-primary">
          {formatRoomCode(code)}
        </p>
      )}
      <a
        href={valid ? `riftlog://join?code=${code}` : "riftlog://join"}
        className="mt-8 rounded-full bg-accent px-8 py-3 font-display text-base font-semibold text-background shadow-accent-btn transition-colors hover:bg-accent-soft active:bg-accent-strong"
      >
        Open Riftlog
      </a>
      <p className="mt-6 font-display text-sm text-ink-secondary">
        Don&apos;t have it yet?{" "}
        <a href={APP_STORE_URL} className="underline hover:text-ink-primary">
          Get it in the App Store
        </a>
      </p>
    </>
  );
}
