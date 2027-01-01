# App Store 1.2.0: texts (approved 2027-01-01, not entered yet)

Name, subtitle and keywords stay as they are. English only so far; the other
languages are still to do (SPEC.md, "Store texts for other languages").

## Promotional text (max. 170)

    New: match mode. Scan your opponent's code, play on one phone, and the match lands in both histories. Plus a full deckbuilder and a sideboard guide.

## What's new (max. 4000)

    The biggest update so far.

    MATCH MODE
    • Invite your opponent with a QR code or a short room code
    • One phone keeps score, and you both get the match
    • Show your deck after the match, only if you want to

    DECKBUILDER
    • Build a deck from every card, with search and filters
    • Only see cards that fit your legend
    • A bench for cards you're still thinking about
    • Share your deck as a picture

    SIDEBOARD GUIDE
    • Write a plan for each legend you play against
    • Look at it between games, hidden until you tap it

    Thank you for all the feedback! Keep it coming: Profile > Send feedback.

## Description (max. 4000)

    Keep score. Log every match. Track your decks.

    Riftlog is a free companion for your in-person Riftbound games.

    AT THE TABLE
    • One phone between you
    • Classic: tap to count up. Detailed: score by Conquer, Hold or Special
    • Best of one or best of three, with an optional clock
    • Works upright and sideways

    MATCH MODE
    • Your opponent joins with a QR code or a room code
    • One phone keeps score, and you both get the match
    • Your deck stays private unless you share it

    AFTER THE MATCH
    • Every match saved to your history
    • Score graphs and notes for each game
    • Search by opponent, deck or legend
    • Share a match as a picture

    YOUR DECKS
    • Build a deck from every card, or import a list or a deck code
    • Write sideboard plans for the legends you face
    • Go back to earlier versions of a deck
    • Share your deck as a picture

    Free, with no ads. Keep score as a guest, even offline. Sign in to save your matches and decks and to use match mode.

    Riftlog is a fan-made application and is not affiliated with, endorsed by, or sponsored by Riot Games. All Riftbound imagery and trademarks are property of Riot Games.

## Review notes (max. 4000)

    Riftlog keeps score for in-person games of the Riftbound card game.

    WITHOUT AN ACCOUNT: tap "Not now" at the end of the intro, then Home > Play. Pick the opponent's legend and tap Start.

    WITH AN ACCOUNT: Sign in with Apple works. Then History, Decks and Profile open up.

    NEW, MATCH MODE: both players need an account, so it takes two devices with two accounts. Device A: Home > Play > Invite shows a QR code and a room code. Device B: Home > Play > Join, scan or type the code, pick a legend, tap Ready. Device A starts the match and keeps score. When it's over, both have it in their history.

    CAMERA: only to scan that code. Typing the code works without it. No pictures are taken or saved.
    NOTIFICATIONS: one when a match you joined is saved. Asked when you tap Ready, and the app works without them.

    Players can't search for or message each other. They see each other's display name, and a deck only if its owner shared it for that match.

## Privacy answers in App Store Connect: what changes

- **Identifiers > Device ID** (the phone's notification ID): collected, linked
  to the user, not used for tracking, purpose App Functionality.
- Everything else stays. The camera needs no entry, nothing from it is stored.

# /privacy

Approved by the owner (2027-01-01) and in `PrivacyPolicy.tsx` on `match-mode`. It
goes live with the merge, before 1.2.0 is submitted: set `LEGAL_UPDATED` to that
day first.
