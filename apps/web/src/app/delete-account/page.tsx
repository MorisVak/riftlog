import type { Metadata } from "next";
import Link from "next/link";
import { Fill, LegalPage } from "@/components/LegalPage";
import { OPERATOR } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Delete your account",
  alternates: { canonical: "/delete-account" },
  description: "How to delete your Riftlog account and everything saved with it.",
};

/** Google Play asks for a page like this; its link goes in the Data safety form. */
export default function DeleteAccountPage() {
  return (
    <LegalPage
      title="Delete your account"
      intro="How to delete your Riftlog account and everything saved with it."
    >
      <h2>In the app</h2>
      <ol className="mt-3 list-decimal pl-5">
        <li>Open Riftlog and sign in.</li>
        <li>Go to Profile.</li>
        <li>Tap Delete account and confirm.</li>
      </ol>
      <p>Your account is deleted straight away. This can&apos;t be undone.</p>

      <h2>Without the app</h2>
      <p>
        Email{" "}
        <a href={`mailto:${OPERATOR.email}?subject=Delete%20my%20Riftlog%20account`}>
          <Fill value={OPERATOR.email} />
        </a>{" "}
        from the address you signed up with. I&apos;ll delete your account within
        30 days.
      </p>

      <h2>What gets deleted</h2>
      <p>
        Your email address, name and @handle, and all your matches, notes, decks
        and sideboard plans.
      </p>

      <h2>What stays</h2>
      <p>
        Feedback you sent from the app. It was never linked to your account.
      </p>

      <h2>Delete only some of it</h2>
      <p>
        You can keep your account and delete single matches or decks: swipe them
        to the left in the app.
      </p>

      <p>
        More in the <Link href="/privacy">privacy policy</Link>.
      </p>
    </LegalPage>
  );
}
