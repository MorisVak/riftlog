"use client";

import { useActionState, useId } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { joinAndroidTest, type TesterState } from "@/app/actions/android-test";

const INITIAL: TesterState = { status: "idle" };

const ERRORS: Partial<Record<TesterState["status"], string>> = {
  invalid_email: "That doesn't look like an email address.",
  rate_limited: "Too many sign-ups right now. Please try again in a few minutes.",
  error: "Something went wrong. Please try again.",
};

/** Sign-up for the closed Android test → `joinAndroidTest` → `join_android_test`. */
export function TesterForm() {
  const [state, formAction, pending] = useActionState(joinAndroidTest, INITIAL);
  const id = useId();
  const error = ERRORS[state.status];

  if (state.status === "ok") {
    return (
      <p
        role="status"
        className="flex items-center gap-3 rounded-2xl border border-win/40 bg-win-deep px-5 py-4 font-display text-base text-ink-primary"
      >
        <Check size={20} strokeWidth={2.5} className="shrink-0 text-win-text" />
        You&apos;re on the list, thank you! I&apos;ll email you the link to
        install Riftlog.
      </p>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <label
        htmlFor={id}
        className="font-display text-base font-semibold text-ink-primary"
      >
        Email of the Google account on your phone
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          id={id}
          name="email"
          type="email"
          required
          maxLength={254}
          autoComplete="email"
          placeholder="you@gmail.com"
          aria-describedby={error ? `${id}-error` : undefined}
          className="w-full rounded-full border border-border bg-background px-5 py-3 font-display text-base text-ink-primary outline-none transition-colors placeholder:text-ink-tertiary focus:border-accent"
        />
        <button
          type="submit"
          disabled={pending}
          className="shrink-0 rounded-full bg-accent px-6 py-3 font-display text-base font-semibold text-background shadow-accent-btn transition-colors hover:bg-accent-soft active:bg-accent-strong disabled:opacity-60"
        >
          {pending ? "Signing up…" : "Join the test"}
        </button>
      </div>
      {/* Honeypot: hidden from people and assistive tech; bots fill it. */}
      <input
        type="text"
        name="company"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden
        className="hidden"
      />
      {error && (
        <p id={`${id}-error`} role="alert" className="font-display text-sm text-loss-text">
          {error}
        </p>
      )}
      <p className="font-display text-sm text-ink-secondary">
        I add your address to the tester list in Google Play and only email you
        about the test. It&apos;s deleted once Riftlog is out on Android. See
        the{" "}
        <Link href="/privacy" className="underline hover:text-ink-primary">
          Privacy Policy
        </Link>
        .
      </p>
    </form>
  );
}
