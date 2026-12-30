# Google Play: texts and form answers

Copy these into the Play Console. Pictures: `apps/web/store-screenshots/android/`
(01–08, `feature-graphic.png`, `play-icon.png`).

## Create the app

- Name: `Riftlog`
- Default language: English (United States)
- App, not game. Free.
- Package: `com.mmecke.riftlog` (fixed for good after the first upload)

## Store listing

**Short description** (max. 80)

    Keep score, log your matches and build decks. A fan-made Riftbound companion.

**Full description** (max. 4000)

    Riftlog is a fan-made companion app for the Riftbound TCG. Put your phone between you and your opponent, keep score, and every match is saved.

    KEEP SCORE
    • Tap your half of the screen to score, or record every conquer and hold
    • Best of one or best of three
    • An optional clock you can pause, with extra turns when time is up
    • Works upright and sideways

    LOG EVERY MATCH
    • Your matches with legends, decks, scores and notes
    • See how a game played out, point by point
    • Search and filter your history
    • Share a match as a picture

    BUILD YOUR DECKS
    • Search every card by name, tag or card text
    • Only see cards that fit your legend
    • Paste a list or a deck code, and copy your deck back out
    • Go back to earlier versions of a deck
    • Share your deck as a picture

    SIDEBOARD GUIDE
    • Write a plan for each legend you play against
    • Separate plans for going first and second
    • Your plan is there between games, hidden until you tap it

    You can keep score as a guest. Sign in to save your matches and decks.

    No ads. Your matches and decks are only visible to you.

    Riftlog is a fan-made application and is not affiliated with, endorsed by, or sponsored by Riot Games. All Riftbound imagery and trademarks are property of Riot Games.

    Riftlog was created under Riot Games' "Legal Jibber Jabber" policy using assets owned by Riot Games. Riot Games does not endorse or sponsor this project.

- Category: Tools. Contact email: support@riftlog.net. Website: https://www.riftlog.net

## App content

- **Privacy policy:** https://www.riftlog.net/privacy (in the app: Profile →
  Privacy policy, which opens `/privacy/app`, without the coffee link)
- **Ads:** no
- **Advertising ID:** not used
- **App access:** some parts need a sign-in, and Google's reviewers can't
  create accounts: give them a spare Google account (no 2-step verification)
  that has signed in to Riftlog once and picked a handle. The owner types its
  address and password into the form; never write them down here.
  Instructions:

      Tap "Not now" in the intro to use the app as a guest: Home > Start a match.
      History, Decks and Profile need an account. Tap "Log in", then the Google
      button, and sign in with the Google account given here.

- **Target audience:** 13 and over, as in the App Store
- **Content rating:** a utility. Mild, unrealistic violence without
  blood (the card art; submitted 2026-12-30: PEGI 7, USK 12, ESRB 10+). No
  gambling, purchases or shared
  location. Users can't contact each other or see each other's content.
  Online content: yes, the card art.
- **News, health, finance, government:** none

## Data safety

- Collects data: yes. Shares data: **no** (Supabase, Resend and Vercel only
  work on my behalf, which Google doesn't count as sharing).
- Encrypted in transit: yes
- Account creation: OAuth, and email with a code
- Delete account link: https://www.riftlog.net/delete-account
- Some data can be deleted without deleting the account: yes, same link

| Type | Which | Optional | Why |
| --- | --- | --- | --- |
| Personal info → Name | display name | yes | App functionality, account management |
| Personal info → Email address | sign-in | yes | App functionality, account management |
| Personal info → User IDs | account id, @handle | yes | App functionality, account management |
| App activity → Other user-generated content | matches, notes, decks, opponent names, feedback | yes | App functionality |

None of it is only held for a moment ("ephemeral"): it's saved. All optional,
because the app works without an account.

## The way to the store

1. Internal test first (up to 100 people, no 14 days): check sign-in on a
   real phone.
2. Closed test: at least 12 testers, opted in 14 days in a row. Google wants
   to know what they said and what changed because of it, so write that down.
3. Apply to publish (usually up to 7 days).

Profile → "Support Riftlog" opens `/support/app` on Android, a page without the
coffee link or the site's menu. Google doesn't let an app lead to a page with
another way to pay, not even through a link further on. Don't add one there.
