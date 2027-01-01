import Link from "next/link";
import { OPERATOR } from "@/lib/legal";
import { Fill, LegalPage } from "./LegalPage";

/** The privacy policy, for /privacy and /privacy/app (what the Android app opens). */
export function PrivacyPolicy({ inAndroidApp = false }: { inAndroidApp?: boolean }) {
  return (
    <LegalPage
      inAndroidApp={inAndroidApp}
      title="Privacy Policy"
      intro="This policy explains what information Riftlog handles, why, and which services are involved when you visit the site, join the waitlist or the Android test, send a message or use the app."
    >
      <h2>Overview</h2>
      <p>
        Riftlog is an unofficial fan project for Riftbound, run by{" "}
        <Fill value={OPERATOR.name} />. You can use much of it without an
        account. There are no ads, no cookies and no tracking across other
        sites, and your data is never sold.
      </p>

      <h2>Information Riftlog handles</h2>
      <ul>
        <li>
          <strong>Visiting the site:</strong> the host logs technical data such
          as your IP address, browser and the pages you open.
        </li>
        <li>
          <strong>Visit counts:</strong> Vercel Web Analytics counts which pages
          are visited, the site you came from, and your country, browser,
          system and device type. It uses no cookies, doesn&apos;t store your IP
          address and can&apos;t tell who you are. A visit is only recognised
          as the same visitor for 24 hours.
        </li>
        <li>
          <strong>Waitlist:</strong> your email address, when you signed up and
          which version of this policy you saw.
        </li>
        <li>
          <strong>Android test:</strong> the email address of your Google
          account, when you signed up, which version of this policy you saw and
          when I invited you. I add the address to the tester list in Google
          Play, so Google lets you install the app.
        </li>
        <li>
          <strong>Contact form:</strong> your name, email address and message.
        </li>
        <li>
          <strong>App account:</strong> your email and the basic profile your
          sign-in provider (Discord, Google or Apple) shares, your display name
          and @handle, and your matches, notes, decks and any opponent names you
          enter.
        </li>
        <li>
          <strong>Matches with another player:</strong> if you and your opponent
          both use Riftlog and join the same match, you both get it in your
          history, with both display names, both legends, the scores and when you
          played. Your notes stay private. They see the deck you played only if
          you share it for that match.
        </li>
        <li>
          <strong>Notifications:</strong> if you allow them, an ID for your
          phone, so the app can tell you when a match is saved.
        </li>
      </ul>
      <p>
        Guest matches stay on your phone and aren&apos;t saved. The camera is
        only used to scan a match code. No pictures are saved. Feedback sent from
        the app isn&apos;t linked to your account.
      </p>

      <h2>How information is used</h2>
      <ul>
        <li>to run and secure the site and the app,</li>
        <li>to see how many people visit the site and which pages they read,</li>
        <li>to send one email when Riftlog launches,</li>
        <li>to invite you to the Android test and email you about it,</li>
        <li>to answer your messages,</li>
        <li>to send you the notifications you allowed,</li>
        <li>
          to show you your own matches and decks. Nobody else sees them, except
          for the matches you play together with another player, as described
          above.
        </li>
      </ul>
      <p>
        The waitlist and the Android test are based on your consent, the app on providing the service
        you signed up for, and logs, visit counts and replies on my interest in
        a working, secure site.
      </p>

      <h2>Service providers</h2>
      <p>
        Riftlog uses Vercel (USA) to host this site and count visits,
        Supabase (Singapore) for sign-in and the database, which is hosted in
        the EU (Stockholm), and Resend (USA) to send emails, such as sign-in codes.
        All three process data only on my behalf, under data processing agreements
        that include the EU&apos;s standard safeguards. Notifications are sent
        through Expo (USA), under the same safeguards, and Apple. They contain the
        result and your opponent&apos;s name. Nothing is shared with Riot Games.
      </p>

      <h2>Cookies and similar storage</h2>
      <p>
        This website uses no cookies. The app keeps your login session, the
        match you&apos;re playing and matches waiting to upload on your phone.
      </p>

      <h2>Data retention</h2>
      <p>
        Account data stays until you delete your account, then it&apos;s
        deleted straight away. Waitlist emails are deleted after the launch
        email, Android test emails once Riftlog is out on Google Play (here and
        on the tester list), messages once answered, and server logs after a
        short time.
      </p>
      <p>
        A match you played together is saved once for each of you. If you delete
        yours, your opponent keeps theirs. If you delete your account, your name
        is removed from it. Unused match codes are deleted after about a day.
        Your phone&apos;s ID is deleted when you sign out or delete your account.
      </p>

      <h2>Your choices</h2>
      <p>
        You can delete single matches and decks in the app, or your whole
        account under Profile → Delete account. Your account is deleted
        immediately, with your profile, matches, notes and decks, and this
        can&apos;t be undone. If you signed in with Apple, Riftlog&apos;s access
        to your Apple ID is removed as well. Feedback you sent stays, since it
        was never linked to your account.
      </p>
      <p>
        Can&apos;t use the app? Email <Fill value={OPERATOR.email} />{" "}
        and I&apos;ll delete your account within 30 days. Email the same address to
        leave the waitlist or the Android test, or to get a copy of, correct or limit your data. You
        can also complain to a data protection authority, such as{" "}
        <Fill value={OPERATOR.supervisoryAuthority} />.
      </p>

      <h2>Policy changes and contact</h2>
      <p>
        This policy may change as Riftlog does; the date above shows the latest
        version. Questions?{" "}
        {inAndroidApp ? (
          "Email "
        ) : (
          <>
            Use the <Link href="/contact">contact page</Link> or email{" "}
          </>
        )}
        <Fill value={OPERATOR.email} />.
      </p>
    </LegalPage>
  );
}
