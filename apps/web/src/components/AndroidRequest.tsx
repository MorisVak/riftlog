"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { requestAndroidEmail, type AndroidState } from "@/app/actions/android";

const INITIAL: AndroidState = { status: "idle" };

/**
 * One button for the personal link in the launch email. The token sits after
 * the `#`, so it never reaches server logs or visit counts. It takes a press
 * (not just opening the page) because mail programs open links by themselves.
 */
export function AndroidRequest() {
  const [state, formAction, pending] = useActionState(
    () => requestAndroidEmail(window.location.hash.slice(1)),
    INITIAL,
  );

  if (state.status === "ok") {
    return (
      <p
        role="status"
        className="flex items-center gap-3 rounded-2xl border border-win/40 bg-win-deep px-5 py-4 text-left font-display text-base text-ink-primary"
      >
        <Check size={20} strokeWidth={2.5} className="shrink-0 text-win-text" />
        Done! I&apos;ll email you when Riftlog is out on Android.
      </p>
    );
  }

  return (
    <form action={formAction} className="flex flex-col items-center gap-4">
      <button
        type="submit"
        disabled={pending}
        className="rounded-full bg-accent px-6 py-3 font-display text-base font-semibold text-background shadow-accent-btn transition-colors hover:bg-accent-soft active:bg-accent-strong disabled:opacity-60"
      >
        {pending ? "Saving…" : "Yes, email me"}
      </button>
      {state.status !== "idle" && (
        <p role="alert" className="font-display text-sm text-loss-text">
          {state.status === "not_found" ? (
            <>
              This link doesn&apos;t work any more. Use the{" "}
              <Link href="/contact" className="underline hover:text-ink-primary">
                contact form
              </Link>{" "}
              instead.
            </>
          ) : (
            "Something went wrong. Please try again."
          )}
        </p>
      )}
    </form>
  );
}
