# Riftlog — Product Spec

Riftlog is a companion app for the Riftbound TCG (Riot Games). It does two
core things: **track scores live while two people play in person**, and
**log every match into a persistent history** players can revisit — with the
decks, scores, and format recorded alongside each game.

This document describes _what_ Riftlog is and what gets built. For _how_ the
project works (stack, conventions, commands, design tokens, Riot policy), see
the `CLAUDE.md` files. Where the two overlap (e.g. Riftbound terminology, the
binding Riot policy), `CLAUDE.md` is the source of truth and this spec defers
to it.

## Goals

- Be the fastest way to keep score during an in-person Riftbound match.
- Give players a durable, browsable record of the games they've played.
- Let players attach the deck they ran to each match, and see how a deck
  changed over time.
- Sync history to the cloud across a player's devices. The in-person tracker
  works offline; a match recorded offline is saved to the cloud automatically
  once a connection returns.

## Non-goals

- No metagame analytics across users (win rates by deck/card, matchup tables,
  play rates). This is both out of scope and prohibited by Riot policy. A user
  seeing **their own** stats is fine; cross-user aggregation is not.
- No real-time online play. Riftlog records in-person games; it is not a way
  to play the game itself.
- No social feed, comments, or public profiles in v1.
- No locally-mirrored match **history**. History lives in the cloud and is read
  on demand; the device never keeps a growing on-device copy of past matches.
  (Bounded offline state — the single in-progress match and a small outbox of
  unsynced completed matches — is kept and self-clears; see Feature 3.)

## Core concepts

These follow Riftbound's own terminology (see `CLAUDE.md` for the full
glossary). The ones that matter for the product:

- **Match** — a Bo1 or Bo3 sequence of games between two players.
- **Game** — a single game within a match. In Riftbound a game is won by
  reaching a target score (8, +1 per **Aspirant's Climb** Battlefield in
  play), but **Riftlog does not enforce this** — it's a manual tally. The
  player decides when a game is over and ends it explicitly. Score has no
  upper bound and no auto-end; the only rule is it can't drop below 0.
- **Deck** — what a player brought. Stored per match as an immutable
  **snapshot**, so a match always reflects the exact list played even if the
  deck is later edited or deleted.

A Riftbound deck is structured as: a chosen **Champion**, a **Legend**, a
**40-card main deck** (the chosen champion counts toward it), **12 Runes**,
**3 Battlefields**, and a **sideboard** (SPEC originally said 8 cards;
Piltover Archive currently shows decks with 10, so Riftlog shows the sideboard
as a plain count and never checks its size).

## Data model

The domain types live in `@riftlog/core` (`Match`, `Game`, `Player`,
`DeckSnapshot`). They already exist and are well-shaped; the work is mostly
writing the logic that drives them. Things to know:

1. **Match resolution is modelled but not yet implemented.** `Game` has
   `scoresAtEnd`, `winnerId`, `endedAt`; `Player` has `gameWins`; `Match` has
   `winnerId` and `endedAt`. None of these are currently written by the app —
   live score sits on `Player.gameScore` and nothing freezes a result. The
   match-lifecycle behavior in Feature 1 defines exactly when and how these
   get set. This is the single most important behavior to get right, because
   the entire win/loss/draw result system depends on it.

2. **Decks are modelled by section.** A `DeckList` holds `legend`,
   `champion`, `main`, `battlefields`, `runes`, `sideboard` (and
   `additionalLegends`, Neeko's three extra legends, hidden while empty) as
   `CardRef { name, code, count }`. `main` **excludes the chosen-champion
   copy**, matching the text export: 39 + the champion = 40. `code` is null for
   text imports; a deck-code import holds the full printing code (e.g.
   `SFD-149a`). An optional **`unsorted`** section holds deck-code printings
   the card catalog didn't know at import (so their section couldn't be
   told), named by their code; views move them into place once the catalog
   knows the code. Older lists have no `unsorted`.
   `DeckSnapshot` carries a `DeckList` plus the `deckId` / `versionId` it was
   taken from, so a match can pin the exact immutable version played.

3. **Timed mode is in the data model** — one field, `Match.timeLimitSeconds`
   (`null` = untimed), mirrored by `matches.time_limit_seconds`. One clock
   covers the whole match (the Bo1's game or the entire Bo3) and keeps running
   through the between-games break (sideboarding time is on the clock). It only
   stops when a player **pauses** it on the board — e.g. for a judge call — and
   a paused clock stays frozen, including while the app is in the background.
   There is no live clock state anywhere — remaining time is derived from
   wall-clock minus banked pauses (see `apps/mobile/lib/clock.ts`), so it
   survives backgrounding, a JS reload, and an outbox restore. History stores
   the configured limit and the total paused time; how long the match was
   played (excluding pauses), and so whether it went to overtime, is derived
   from those and `started_at`/`ended_at`.

Forward-compatible fields already in the model (`Player.userId`,
`Player.deck`, `Match.hostUserId`, `Match.guestUserIds`, `Match.tags`) exist
on purpose for the features below. Don't remove them. (`Match.notes` and
`Player.deck` are now in use: round notes, and the deck you played.)

---

## Feature 1 — Live score tracking

**Status:** built. The pre-match setup sheet (format, names, deck, timed
match, the opponent's legend), the full-screen board with Conquer / Hold / Special scoring and
take-backs (or, by the Profile → Scoring setting, a simple − / + counter whose
score graphs show the score only), the end-game prompt (win / loss / draw), match resolution, the Bo3
between-games screen, the game-start "VS" intro, and timed mode (one clock,
pause, overtime) are all built. Still open: track turns (Feature 10).

**What it is.** The default screen. Two players, two scores, tap to count up
as the game is played in person. The tab bar hides during an active match so
the board is full-screen. Scoring is a deliberate manual tally: nothing
auto-ends, so stray or meme taps never close a game — the player always ends
games and the match themselves.

**Match lifecycle (the core behavior to implement):**

1. **Pre-match setup.** Before a match starts, the player picks format
   (Bo1 / Bo3) and player names, and — signed in — optionally the deck they're
   playing (Feature 4), from a dropdown of their saved decks with "No deck"
   first. The player can also toggle **timed game** and choose a round
   length; one clock then counts down for the whole match — it keeps running
   between games in a Bo3 (sideboarding is on the clock) and past zero into
   overtime. The player also picks the **opponent's legend** from an art
   grid of every legend — required to start whenever the card catalog is
   loaded (under internal testing; it may become optional). Without a deck
   — say one not uploaded yet — they can pick their own legend instead
   (optional). History and
   Home show your legend as the match row's backdrop, tinted with the
   result; the opponent's legend is stored for later (match detail,
   matchups) but not shown in the row. The setup sheet is built around the matchup: two
   legend portraits side by side (you left), names under them, then deck,
   format and clock, with Start at the bottom; it's as tall as its
   content and grows when the custom clock opens. Built: format, names, deck, the
   timed toggle + presets, and the opponent's legend.
   The match saves the exact deck *version* played, so renaming, editing, or
   deleting the deck later never changes what history says you played.
2. **During a game.** `incrementScore` / `decrementScore` / `setScore` adjust
   `Player.gameScore`. Scores can't go below 0; there is no upper bound and no
   auto-end at any value — reaching 8 (or any number) does nothing on its own.
3. **Claim victory / end of game.** When a player ends the current game, a
   prompt confirms the intent. On confirm, the current `Game` is frozen:
   `scoresAtEnd` is copied from the players' live scores, `winnerId` is set,
   `endedAt` is stamped, and the winner's `Player.gameWins` increments. Then,
   depending on format and standings, it either ends the match (see "Match
   end" below) and routes to the match overview (the history detail view for
   that match), or advances to the next game.
4. **Advance (Bo3).** If the series isn't decided, a new `Game` is created and
   `currentGameIndex` advances; a between-games screen shows the match score
   (e.g. "1–0") before the next game.
5. **Match end.** A Bo1 ends after its single game. A Bo3 ends on any of:
   a player reaching **2 game wins**; the **3rd game** being played (the format
   cap); or a **drawn game while someone leads** — see Draws below. On end,
   `Match.winnerId` and `Match.endedAt` are set and the completed match is
   saved to history (Feature 2/3). A settled Bo3 may therefore hold only two
   games.
6. **Draws.** A game ends in a draw by the players declaring it (the third
   option on the end-game prompt); it freezes with `winnerId: null` and
   increments nobody's `gameWins`. Because a drawn game can't be replayed and
   yields no win, it **settles the series in favour of whoever is ahead**:
   1–0 followed by a drawn game 2 is a match win for the player who took game
   1, with no game 3. At level standings there's still something to decide, so
   an opening draw or a draw at 1–1 plays on to the format cap; a series still
   level at the cap is recorded as a **match draw** rather than forcing a
   winner. Same rule for the manual "end round now" escape hatch: the leader
   takes it, level standings are a draw.

**Note:** completing a match saves it to Supabase **when signed in**; only an
explicit "abandon/discard" (`endMatch()`) throws it away. A match completed
offline is queued locally and uploaded automatically on reconnect — see
Feature 3. A **guest** match is never saved at all: see Feature 11.

**Designed setup sheet (forward-looking).** Pre-match setup is designed as a
bottom sheet titled "New match" (from Claude Design), containing top to bottom:
a grab handle, a **Format** segmented toggle (Best of 1 / Best of 3), a **Your
deck** carousel, an **Opponent name** input, a **Scan QR** button shown with a
"SOON" teaser state, a **Track turns** toggle, and a **Start match** button.

Built: **Format, Timed match, your name + Your deck, Opponent name, Start**.
The sheet renders a name input for each side (blank falls back to "You" /
"Opponent"), styled like the design's input. The remaining designed elements
are recorded here so they slot onto this same sheet when their features land:

- **Your deck** carousel → deck selection (Feature 4). Built as a dropdown
  under the player's name rather than a carousel.
- **Scan QR ("SOON")** → match-mode teaser (Feature 8). The disabled "SOON"
  affordance could ship earlier than the feature itself (see open questions).
- **Track turns** toggle → turn tracking (Feature 10); not in the data model.

The designed sheet has **no** timed-game control; the built sheet adds one
(checkbox + round-length presets) per the lifecycle above. **Track turns** is
still unbuilt — the two are separate toggles, not alternatives.

---

## Feature 2 — Match history

**Status:** a minimal list is built (reads from cloud persistence, Feature 3):
a search plus a Filter sheet (result, format, period, your deck, your
legend, their legend) with the active filters as removable chips, rows
that open the match detail, and deleting — swipe a row left, or tap **Select** (or long-press a
row) to pick several and delete them together. Deleting a match is permanent
and removes its games. A match played with a deck shows the deck's name on
its row, and the expanded row links to the deck (a deck deleted since is
named but not linked). "View details" opens the **match detail**: the
result, a per-game breakdown, each game's score graph, and the deck you
played.

**What it is.** A browsable list of completed matches, newest first. Tapping a
match opens a detail view.

**List item shows:** date, result (W/L/D from the owner's perspective, with the
letter badge + colored bar), format (Bo1/Bo3), final game score, and the deck
played (once decks ship).

**Detail view (built, v1 — your side only).** A result card (Victory /
Defeat / Draw with the W/L/D badge, "vs {opponent} · Best of n", the series or
game score, the date, and for timed matches the time played excluding pauses).
Then **Games**: one card per game with your score, a bar filled to your share
of the points in the result color, their score, and the W/L/D badge (an
unfinished game, from ending the match early, is marked as such). Tapping a
game expands its **score graph**: your line and the opponent's as they climbed
over the game, ending in the final scores — deliberately low-detail, no
per-point labels. Your line is colored by how each point was scored: from a
point until the next, it takes that point's color (Conquer / Hold / Special,
the board's button colors); before your first point it's the standard color.
The opponent's line stays one muted color. A point taken back on the board cancels the point it undid,
and neither appears. Each game card also shows **your note on that game**
(or "Add note"). Then **Deck**: the deck you played, linking to its decklist,
or a note that none was chosen. Then **Notes**: your note on the whole round.

**Notes.** One free-text note per game plus one for the round (up to 2000
characters each), written in a full-screen editor (type, line-break, Save /
Cancel). They're offered while it's fresh — on the between-games screen
("Add a note for game n") and on the match-complete screen (every game, so
the last one too, plus the round) — and stay editable any time from the
match detail. Signed-in only (a guest's match isn't saved). Notes are part of
the match in Postgres: added on the match-complete screen they re-sync to the
already-saved match, offline through the outbox like any write.

Score graphs exist for games played since point recording shipped: the board
records each score change, including how it was scored (`Game.events`), so a
richer breakdown is possible later. Older games show the bars only, with a
note. Tags aren't built yet, and there's no location.

**With match mode (Feature 8)** the detail gains the opponent: their deck (a
"Decklist" card like yours), their linked Riftlog profile, your head-to-head
record, and their win rate. Nothing for it is shown in v1 — the data doesn't
exist until two accounts share a match.

**Result perspective.** History is owner-centric: results render as win / loss
/ draw relative to the owning player, always pairing color with the W/L/D
letter badge and colored left bar (never color alone).

---

## Feature 3 — Cloud persistence

**Status:** built (online path + offline outbox). The `matches`/`games` schema
with RLS is live. Requires a signed-in account — see Feature 11.

**What it is.** Completed matches are saved to **Supabase** so a player's
history syncs across their devices and survives reinstalls. **Postgres is the
single source of truth** for match data.

**Offline-tolerant model.** The device keeps only two bounded things, and both
self-clear:

1. the **single in-progress match** (so an interrupted round survives the app
   being killed/restarted), and
2. a small **outbox** of completed-but-unsynced matches.

On completion the app writes to Postgres directly; if that fails (offline) the
match goes to the outbox, which flushes automatically on reconnect (and on app
foreground / after the next successful write). Once uploaded, the entry leaves
the outbox. Match **history is never mirrored locally** — it's read from
Postgres on demand. So a match recorded offline IS saved — just deferred until a
connection returns.

**Requirements:**

- Auth provides a user identity to own match rows. Persistence is **account
  only** — a signed-out player gets the guest sandbox and no saved history
  (Feature 11). There is no anonymous sign-in.
- `matches` (the Bo1/Bo3 series) and `games` (the games within it) tables, with
  RLS so a user can only read/write their own rows. The DB never re-derives
  Bo3/draw logic — it stores only outcomes the client has already settled.

---

## Feature 4 — Deck import

**Status:** plain-text import built (paste → live preview → save), the deck
view (List / Gallery), editing a list, the Decks tab (search, sort,
multi-select delete), a default deck, and choosing a deck for a match (the
match pins the exact version), and Piltover Archive **deck codes** — import
and "Copy deck code". Riftmana and manual entry are not built.

**What it is.** Players import a deck into Riftlog so they can attach it to
matches and review it later. Import sources, in priority order: **Piltover
Archive**, then **Riftmana**, then **manual** entry. Imported decks are stored
as decks the player owns; attaching one to a match will pin an immutable
version of it.

**Plain-text import (built).** The player pastes Piltover Archive's
*Export → Text* output (or taps "Paste from clipboard"). The parser is
forgiving: headers in any case, with or without a colon (`MainDeck` /
`Main Deck` / `Main`, `Sideboard` / `Side Deck`, `Legend` / `Legends`, …),
`3 Name` or `3x Name`, blank lines and stray whitespace; duplicate lines in a
section merge. The preview shows every section with its total and each problem
next to the line it came from:

- **Errors** (a line that couldn't be read, an unknown section, a card before
  any header) block saving, so nothing pasted silently disappears.
- **Warnings** (wrong main / rune / battlefield count, a missing legend or
  champion) never block. The sideboard size is never checked.

The deck name defaults to the legend's champion ("Kennen") and is editable.

**Deck codes (built).** The player pastes a Piltover Archive deck code (the
"Deck code" tab only changes the hints; a code is recognised whichever tab is
picked). A code carries printings without sections, so cards are sorted by
the card catalog's types (Feature 6): legend, chosen champion (its copy taken
out of the main deck), battlefields, runes, main deck, sideboard. Printings
the catalog doesn't know yet (today: RAD cards) go to an **"Unsorted"**
section, named by their code, and move into place once the catalog knows
them. An invalid code, a code from a newer format ("update Riftlog") and a
catalog that hasn't loaded yet each get a plain message. A code-imported
deck keeps its exact printings (alt arts) and is saved with its code. The
deck screen's **"Copy deck code"** writes any deck as a code — each card's
own printing, or its catalog base printing for text imports.

**Editing (built).** "Edit" opens the deckbuilder, which keeps every card's
printing. The old text editor for saved decks ("Edit as text") was removed
(owner, 2026-12-28).

**Deck view (built).** Laid out like Piltover Archive's: the legend and chosen
champion side by side as the deck's identity with its domains (derived from
rune names, e.g. "Chaos Rune" → Chaos; hidden if the names don't match), then
runes (split + a proportion bar in domain colors, x/12), battlefields (x/3),
the main deck (x/40, chosen champion first and tagged), and the sideboard
(plain count). Cards show their type, art (Feature 6) and a details sheet.

**Storage.** A deck is a named thing the player owns; its list lives in
**immutable versions**. Saving creates the deck and its first version
together. The name can be changed any time from the deck screen (renaming
never touches the list); a list edit will add a version (Feature 5).
**Deleting** works like match history — swipe a deck left in "My decks" and
confirm, or tap **Select** (or long-press a deck) to pick several and delete
them together — but it's a *soft* delete: the deck disappears for the player while
its versions stay, because match history will pin them. There's no restore in
the app yet.

**Entry points:** the Decks tab, and **Your deck** on the pre-match
setup sheet (Feature 1), where the player picks the deck they're running
before a match. Home's hero card shows your **default deck** (its legend's
art behind "Play", with Change); a deck's own screen has a "Make
default" button; Profile has the setting too.

**Requirements:**

- Parse a deck into the structured Riftbound sections.
- Respect third-party site rate limits; don't hammer Piltover Archive /
  Riftmana.
- Parsers belong in `@riftlog/core` (`src/decks/`) as pure functions — no
  platform or network code in core; the app does any fetching and hands raw
  input to the parser.

---

## Feature 5 — Deck versioning & change snapshots

**Status:** mostly built. Every list edit saves a new immutable version; the
deck screen has a "Versions" history (earlier versions open read-only) and a
"Show changes" toggle that marks added / cut cards against any earlier
version (`diffDeckLists` in core). A match links to the version it was played
with. Not built: a per-match diff snapshot shown in history.

**What it is.** When a player edits a deck they've already used and plays a new
game with the updated list, Riftlog records a new version. The history then
shows a **diff snapshot** — what changed between the previous version and the
one first played in that game (cards added/removed, quantity changes,
section changes).

**Why it works:** each match already stores an immutable `DeckSnapshot`, so
comparing the snapshot on game N against the snapshot on game N+1 yields the
diff. The diff logic (`diffDecks`) is a pure function in `@riftlog/core`.

---

## Feature 6 — Decklists & card art

**Status:** built in the mobile app. Card art is behind a build flag (on in
development / preview / TestFlight builds, off in production) until an
approved Riot API key exists; card names, types and text show regardless.
The website shows no card art.

**What it is.** Viewing a decklist shows the actual card arts and card text,
broken into the standard Riftbound sections: chosen Champion, Legend, 40-card
main deck, 12 Runes, 3 Battlefields, sideboard.

**How it works:**

- **A card catalog we own** (Postgres: sets, cards, printings) is filled
  from Riftcodex, an open, unofficial card API, by a server-side importer;
  the app never calls Riftcodex. Printings are keyed by printing code
  (`SFD-149a`). A card's text comes from its base printing, with line
  breaks. Corrections to the source are versioned in the importer.
- **The app caches the catalog** on the device and refetches it only when it
  changed. A card with a code shows that exact printing; a text-imported card
  matches by name and shows its base printing. No deck data was migrated.
- **Every card shows** its type and domains, and opens a sheet with the art,
  stats and rules text. Cards not in the catalog, or of the wrong type for
  their section, are flagged in words (never color alone), with a summary
  under the deck.
- **Riot's statements** (the fan-made disclaimer and the Legal Jibber Jabber
  statement) appear once in the app, at the bottom of the profile page,
  always.
- **Known gap:** the newest set, RAD, isn't in Riftcodex yet, so its cards
  aren't in the catalog (they show "Not in the card catalog"). Plan: sync
  again once Riftcodex adds it; enter cards by hand only if that takes too
  long.

---

## Feature 7 — Profile

**Status:** data model, first-login onboarding (handle claim), and the
profile screen (identity, default deck, "My decks", feedback) are built. Home
shows your own wins / losses / win rate. Handle rename UI and per-deck stats
are the next slices.

**What it is.** A profile screen with the player's display name and `@handle`.
From here the player imports decks and reviews their decklists. The profile is
where a player's owned decks live, distinct from the per-match snapshots.

**Identity.** `profiles.id` (= the auth user id) is immutable and is the
**only** thing other records may reference for identity — future match
opponents, friends, teams. Handle text is never copied onto another record; the
current handle is rendered via a join, so a rename can't leave stale copies.

**Two names, not one — they do different jobs:**

- **`username`** — the unique `@handle` in *Riftlog's* namespace. Lowercase
  `[a-z0-9_]{3,20}`, unique, **claimed by the user at onboarding**. Signup
  seeds a neutral `player_<hex>` placeholder that is never derived from a name
  or email (an email local-part is often a real name the user didn't choose to
  publish); provider names are only offered as *suggestions* at onboarding.
  Some words are reserved (`admin`, `riftlog`, `riot`, …). Renameable **once
  per 30 days**; the onboarding claim doesn't count toward that limit. The
  handle can only change through a server-side check (format, reserved,
  availability, rate limit) — never a plain write.
- **`display_name`** — cosmetic and **not** unique, 1–32 characters. Seeded
  from the provider name; the user confirms or edits it at onboarding. Two
  players called "Maurice" is fine; two `@maurice` is not.

**No profile pictures.** Every account renders the same generic default avatar
(a silhouette in a circle). No avatar is stored, uploaded, or read from the
identity provider.

**Built:** the `profiles` table (owner-only access; handle changes via RPC
only), the seeding trigger, onboarding (Feature 11), and a read-only profile
screen (avatar, display name, `@handle`, sign out, default deck, "My decks",
feedback). **Not built:** the handle rename UI (the server side already
supports it) and per-deck stats (strictly the owner's own matches).

---

## Feature 8 — Match mode (QR co-recording)

**Status:** built 2027-01-01 on branch `match-mode`, for 1.2.0; not merged,
its migration isn't live. Tested with two players on the Android emulator
against a stand-in server. Open: two real phones (camera, notification), an
iPhone build, Firebase for notifications on Android, `/privacy` and the stores'
privacy answers. How it works: `supabase/CLAUDE.md`, "Match rooms".

**What it is.** When both players have the app and want a shared record, one
player surfaces a QR code and the other scans it to join or receive the match,
so both end up with the game in their history.

**Design approved by the owner (2027-01-01).** One phone keeps score, both
players get the match.

Decided by the owner:

- **Join by QR code or by a short room code**, whichever suits the players.
- **Your deck is NOT shared unless you switch it on** (off by default, changed
  by the owner 2027-01-01). You pick it on your own phone after joining.
- **Without a deck the joining player picks a legend** on their own phone; the
  host never picks it for them. The host's screen updates when they tap "I'm
  ready", and only then can the match start. (An opponent without Riftlog:
  the host picks the legend, as today.)
- **"Add your deck"** on a finished match without one, from all your decks,
  not only those with the legend played. The match then takes the deck's legend.
- **A shared deck is read-only** for the other player. They can save a copy of
  it and edit that.
- **A notification when the match (Bo1 or Bo3) is finished** and saved to your
  history.

Agreed by the owner (2027-01-01):

- The deck shows only once the match is over, not before or between games.
- It's the version played: no later edits, and never the bench or the sideboard
  guide.
- Sharing is a switch per match with its default on Profile, decided before
  the match; a rematch keeps it. No switch on a finished match (owner,
  2027-01-01): to show a deck later, send its export.
- Each player gets their own copy of the match, from their side, with their own
  notes. It arrives without confirming; they can delete it.
- Only the player whose phone isn't keeping score is notified.
- No live score on the second phone at first. No opponent win rate.
- Version 1.2.0: needs camera and notification permission, and `/privacy`.

Added while building:

- **Joining after the match** works too: "Give your opponent this match" on the
  match-complete screen and, for 24 hours, on the match detail.
- **A rematch reaches both** without scanning again, with the same decks.
- **A code scanned with the phone's own camera** opens riftlog.net/join, which
  leads into the app.

---

## Feature 9 — Teams & friends

**Status:** concept, on the website roadmap. Not designed, not in the data
model. **Needs match mode (Feature 8) first** — inviting a friend into a game
is match mode with a known player instead of a QR scan.

**Friends.** Players add each other by `@handle` (a request the other side
accepts). A friends list then lets you:

- **Invite a friend to a game** — pick them instead of scanning a QR each time;
  the match lands in both histories, as in match mode.
- **Share decks** — send a deck to a friend, or let friends see the decks you
  choose to share.

**Teams.** A named group of players, like a clan: members join (by invite),
the team has a shared deck pool any member can add to and use, and the team
is a home for the group in the app.

**Rules that already apply:** reference players only by `profiles.id`, never
by copied handle text. Everything stays opt-in and between the people
involved. No cross-user aggregates (Riot policy) — a team page must not turn
into win rates per deck across members.

**Open design:** request/accept vs. follow; whether a shared deck is a copy or
a live link to the owner's latest version (versions are immutable, so a copy
of a version is easy); team roles (owner/admin/member) and size limits; what
"clan" means beyond shared decks (a team name/tag on the profile? team match
history?); whether team members may see each other's own stats (a per-member
view of their own data is fine; a team-wide aggregate needs a Riot policy
check — ask the owner).

---

## Feature 10 — Turn tracking

**Status:** exploratory / deferred. Not in the data model.

**What it is.** An optional **Track turns** toggle on the pre-match setup sheet
(Feature 1). When on, Riftlog tracks turns during a game — e.g. whose turn it
is and/or a turn counter — alongside the score. Distinct from timed mode: this
counts turns, not time.

**Notes:** needs new model/runtime state (turn count, active player) and a
decision on what, if anything, persists to history. Designed as a toggle on the
setup sheet but not built or modelled. The designed sheet shows Track turns and
no timed control, while Feature 1's lifecycle describes a timed-game toggle —
reconcile the two (see open questions).

---

## Feature 11 — Accounts, guest mode & tab gating

**Status:** built. Replaces anonymous sign-in, which is gone.

**What it is.** Riftlog requires an account to save anything, but not to try
anything. Those are two separate decisions and the app treats them that way.

**Guest mode (Home only).** A signed-out player can run a full match from Home:
setup sheet, live board, timed mode, Bo3, the lot. It is **in-memory only** —
no Postgres write, no in-progress mirror, no offline outbox entry. Closing the
app loses it. Home shows a persistent, low-key banner the whole time
("Playing as guest — games aren't saved. Sign in to keep your match history.")
which taps through to login. The notice is shown *while they play*, not sprung
on them at the end: a wall that appears the moment something is lost reads as a
bait and switch, and by then the match is already gone.

**The guest match is DISCARDED on login.** Not uploaded, not merged, not
resumed. This is the load-bearing decision of the whole feature: it is what
makes "one data path" true rather than aspirational. Any migration story —
even a trivial one — means merge logic, conflict rules, and a second way for
data to reach the database, forever.

**Tab gating.** Every tab stays visible in the tab bar in every auth state.
Home is guest-usable; **History and Profile are account-gated**. Gated tabs
render their real content blurred and inert under a login card ("You need to
log in to use this feature!" + "No account yet? Sign up!"). It is an in-place
overlay, not a redirect: a guest who taps History should see a
history-shaped screen behind a lock, because that is what makes an account
worth making. A redirect shows them nothing and tells them less.

**Sign-in and sign-up are the same action.** Every "Sign up" link routes to the
same login screen. An unknown email or a first-time OAuth identity creates the
account (and its profile) on the spot. There is no separate registration flow
and no password anywhere in the product.

**Methods:** Discord (primary), Google, Apple, and passwordless email — a
6-digit code, not a magic link. The last method used is remembered on the
device and badged next time, so returning users don't have to remember which
one their account is under. That badge is device-local only.

**Two mechanisms, deliberately.** Discord *and Google* both run the browser
redirect: `signInWithOAuth` → system auth session → tokens off the deep link.
They share one code path that takes the provider as an argument, and one
allow-listed redirect URI. Neither needs an SDK, a client id in the app, or a
config plugin — Supabase holds the credentials. Apple is the exception: iOS
offers no browser flow for it, so it uses the native id-token path via
`expo-apple-authentication`.

Sign in with Apple was briefly removed and then **restored**: App Store
Guideline 4.8 requires it once an app offers other third-party sign-in, so
shipping without it is not an option.

**Identity linking** is Supabase's automatic email matching; there is no manual
linking UI. **Known accepted limitation:** Apple's "Hide My Email" gives a
per-app relay address that will never match the user's real Discord or Google
address, so someone who signs in with Apple *and* Discord can end up with two
separate accounts holding two separate histories. We are not solving this. A
rename/merge flow would be a large feature to serve a small case, and the
alternative (blocking relay addresses) is worse for the user than the problem.

Apple also returns the user's name *only* on the first authorization and never
inside the identity token, so we back it up to user metadata on that one pass.
The profile row is already seeded by then, so Apple users typically get a
`display_name` from the fallback chain (email local part → `'Player'`). That is
accepted, not a bug — they confirm or change it at onboarding.

**Onboarding (first login).** A signed-in account whose onboarding isn't
complete sees one required screen before anything else: a preview of the
default avatar, a **display name** (prefilled from the seeded value), and an
**@handle** field. The handle is prefilled from the provider name (Discord
username, Google/Apple name) when that slug is free; if it's taken, it shows as
unavailable with two or three free variants to tap. Email users, and Apple
users who didn't share a name, start with an empty field and a hint.
Availability is checked live as they type (checking / available / taken /
reserved / invalid, with the rule). "Continue" claims the handle, saves the
name, and marks onboarding complete in one step.

This replaces the earlier "no profile step after login" decision: a handle
other players will use to find you is worth choosing once, on purpose. It is
**resumable** — nothing about it is stored on the device, so a user who kills
the app mid-flow lands back on it — and onboarded users never see it again.
Sign out is available from it, so nobody is trapped. It does **not** gate the
offline tracker: if the profile can't be read (offline launch), the app opens
normally and onboarding applies once the connection returns. An optional deck
import step will follow the required one once deck import (Feature 4) exists.

---

## Feature 12 — Deckbuilder and sideboard guide

**Status:** planned as one release (owner, 2026-12-27). The deckbuilder is
built on the branch `deckbuilder`, with open checks (see the todo list). So is
the sideboard guide.

**Deckbuilder.** Build a deck from scratch or adjust one on the go: search the
card catalog, add and remove cards, see the counts per section. Players
already ask for it. Today a deck's list can only be edited as text. What's
there to build on: the catalog on the device, immutable deck versions
(`update_deck_list`), the deck checks and ban list, "Copy deck code".

### Sideboard guide

**Built 2026-12-28** (branch `deckbuilder`), to be tested together with the
deckbuilder. Per deck, a list of plans: the opponent's **legend**, cards out of
the main deck, cards in from the sideboard, a note. One legend can have
**several named plans** ("Aggro", "Control"), since one legend is played as
different decks (owner). It's the player's own plan, never data from others.

- **On the deck screen:** "Sideboard guide" opens every plan by legend.
- **Between games of a Bo3** the plan for their legend is one tap away, and
  **closed until then** (owner): what you side is secret, and the phone lies
  between both players. The closed row looks the same with or without a plan.
  It closes again when you leave the app and on the next break. With several
  plans, their names switch between them; they can be edited or added there. The plans are read when the match starts, so the break needs no
  connection.
- **It belongs to the deck, not to a version.** After an edit, a plan with
  cards the deck no longer has is marked, and "Remove" cuts them. Uneven in
  and out is a note, never a blocker.
- **Going first / second** (owner): a plan is one list, or split into two.
- **General plans** (owner): against one or two domains, for a legend you have
  no plan for. They show only then, if the legend has all of the plan's
  domains; an exact pair comes before a single domain.

---

## Feature 13 — Stats

**Status:** concept. Builds on the win / loss / win rate already on Home and
the per-deck stats noted in Feature 7.

**What it is.** A player's own results, broader than one deck: overall stats
across all their decks, plus stats per deck. Strictly the player's own
matches — never cross-player aggregates (Riot policy).

---

## Feature 14 — Playerboard customization

**Status:** concept, on the website roadmap. Not designed, not in the data
model.

**What it is.** Players change the background of the live score board
(playerboard). Options:

- **The legend you're playing** — picked automatically from the deck chosen
  for the match.
- **Any legend** — pick one you like.
- **Custom backgrounds** — maybe; a few of our own designs.

**Riot policy:** legend art is Riot's asset, so legend backgrounds must stay
free. The art itself is already in the card catalog (Feature 6); like all
card art, it can't ship in a public release before an approved Riot API key.
Only our own custom designs could ever be paid content (it must be
transformative). The
board must stay readable on top of any art (dim/blur overlay, scores
unchanged), in both portrait and landscape.

**Open design:** per-player backgrounds (each side shows its own legend) vs.
one for the board; where the setting lives (setup sheet, Profile default, or
both); whether the choice is saved to the account or kept on the device.

---

## Feature 15 — Quick log

**Status:** concept, on the website roadmap. Not designed. Working name —
alternatives: "Log a match", "Quick record".

**What it is.** A way to record a match after it's been played, for players
who don't want to keep score live. Today the only way in is to start a match
and tick each score up to the end. Quick log is one short form instead:

- Format (Bo1 / Bo3) and opponent name, like the setup sheet.
- Per game: the final score for each side (the winner follows from it), or
  just who won.
- Optionally the deck you played, like the setup sheet.
- Optional notes — a few lines on how it went.

**Why it matters.** More logged matches means better personal stats, so it
comes **before Stats (Feature 13)** on the roadmap.

**Data model.** Writes the same `matches` / `games` rows as a live match
through the same write path and outbox — no second data path. The settling
rules (Bo3 winner, draws) still come from `@riftlog/core`, not the DB. A flag
such as `matches.source = 'live' | 'quick'` would let history show which is
which and let time-based fields (duration, timed mode) stay empty. Notes
need a new nullable text column (e.g. `matches.notes`) — useful for live
matches too.

**Open design:** whether a score is required or "who won" is enough; whether
the match date can be set to an earlier day; where the entry point lives
(Home next to "Start match", History, or both); whether a guest can use it
(guest mode saves nothing, so probably not).

---

## Feature 16 — Tags

**Status:** concept, on the website roadmap (third, "Planned"; owner,
2026-11-10). Not designed.

**What it is.** Your own labels on matches, to group and find them later.
Example: at a Skirmish you create a `skirmish-…` tag, put it on each match
you play there, and afterwards review that event's games together by
filtering History by the tag. **Names and colors are fully customizable** —
any name, any color.

- Create, rename, recolor and delete your tags.
- Put one or more tags on a match — at setup, between games, or later from
  the match detail.
- Filter (and sort) History by tag, next to the existing filters.

**Data model.** Personal data like decks: a `tags` table (owner, name,
color) and a `match_tags` join, both owner-scoped by RLS. Never shared or
aggregated across users (Riot policy). The color is the user's own value,
so it's stored per tag, not a design token — a tag always shows its name
with the color, never color alone (colorblind rule).

**Open design:** whether a tag can be set for "every match until I turn it
off" (handy for a whole event); how many tags show on a History row; whether
quick-log matches (Feature 15) take tags too (probably yes); whether tags
later feed personal stats (Feature 13).

---

## Website (riftlog.net)

**Status:** built (`apps/web`). A marketing one-pager describing only what's
built, with real app screenshots and a clearly labelled "Coming later"
roadmap (Match mode → Sideboard guide → Tags → Quick log → Stats →
Playerboard customization → Teams & friends, same order as below), ending in a blurred
"More to come" card whose "Suggest a feature" link goes to `/contact`; a waitlist backed by Supabase (`join_waitlist`, consent recorded,
single opt-in); `/contact` (form → Supabase), `/privacy`, `/terms` and `/legal-notice`
(Impressum; drafts pending the owner's review); both Riot statements in the footer. Any
copy about stats stays strictly personal — never cross-player data.

---

## Roadmap ideas (not todos yet)

Everything on the website's "Coming later" roadmap, in its order. These are
ideas, not commitments — the owner decides when each one becomes a todo.
Mark an item here when it does, then add it to the build order below.

| # | Item | Phase on site | Spec | Depends on | Todo? |
| - | ---- | ------------- | ---- | ---------- | ----- |
| 1 | Match mode (QR) | Up next | Feature 8 | Accounts | Built, in testing |
| 2 | Sideboard guide | Built, in testing | Feature 12 | Decks | Not yet |
| 3 | Stats | Planned | Feature 13 | Quick log helps | Not yet |
| 4 | Tags | Planned | Feature 16 | Match history (built) | Not yet |
| 5 | Quick log | Planned | Feature 15 | Match write path | Not yet |
| 6 | Playerboard customization | Later | Feature 14 | Card catalog (built); Riot API key for release | Not yet |
| 7 | Teams & friends | Later | Feature 9 | Match mode | Not yet |

Not on the website but also open: turn tracking (Feature 10), Riftmana
import (Feature 4), handle rename UI (Feature 7), and **who goes first**
(deciding and recording the first turn: a roll inside the game-start intro
was built and removed on 2026-12-24 because it looked bad; needs a new idea.
By the rules the player picked at random *chooses* first or last). Piltover Archive deck codes
and card art and text (Features 4 and 6) are built.

---

## Roadmap (suggested build order)

### Launch todo

**Next up (noted 2027-01-01, owner: "the rest later")**

- [ ] **Android testers:** the calls are posted on X and Instagram
      (2027-01-01). Invitations go out only when the owner says so: add the
      new sign-ups to the Play Console list, then `pnpm testers --apply
      <count>`. At least 12 have to join before the 14 days start (1 so far).
- [ ] **iPhone 1.1.0, submit around January 12–15** (it fixes the bug that
      can lose matches, which is in the live 1.0.x): the owner's TestFlight
      feedback, a new build (23 lacks the latest fixes), store texts in
      other languages (below).
- [ ] **Waitlist deletion by January 10** (below), with the owner's OK.
- [ ] "What Riftlog costs" list on `/support`: the owner sends the amounts
      (Apple, servers, emails, domain). The page promises to be open about it.
- [x] Bench for the deckbuilder: built 2027-01-01, for 1.1.0, only visible in
      the editor. Its migration is live. Still to check on Android.
- [ ] Match mode (1.2.0): built 2027-01-01 on `match-mode`. Left: the owner's
      OK for the migration and `/privacy`, two real phones, Firebase, the stores'
      privacy answers.
- [ ] Before Android is public: retake the sideboard guide store picture;
      screenshots on an Android phone instead of an iPhone.

**Riftlog 1.0 (build 19) is live in the App Store since 2026-12-27.** 1.0.1
(build 20, deck codes with `c` runes) was submitted the same day, released
automatically once approved.

**Before pressing release (owner)**

- [x] Riot's developer portal: Riftlog is approved (App ID 868190, checked
      by the owner on 2026-12-25). Still to clear up with Riot: their policy
      wants card art from the Riot API only; ours comes from Riftcodex and
      Riot's public gallery.
- [x] App Review asked for more information (2.1, 2026-12-25): answered the
      same day with a screen recording and the Riot approval; build 19
      resubmitted.
- [x] Watch the Apple developer account's email for the review result or
      questions. If it's rejected, fix or answer, then resubmit.
- [ ] Try on build 19: saving a match while offline. (Signing up and
      deleting the account: done in the review recording.)
- [x] Release 1.0 by hand in App Store Connect once it's approved.

**Around launch day (put off by the owner, 2026-12-24)**

- [x] Waitlist launch email: sent 2026-12-27 to all 11 addresses
      (`supabase/emails/`), with a button for one more email on Android.
- [ ] **By January 10, 2027 (promised in the email):** delete the waitlist
      rows without `android_requested_at`. The rest get the Android email
      when it's out and are deleted right after it.
- [x] App Store link on riftlog.net: the waitlist form is replaced by
      Apple's badge, a download section with Apple's QR code, and an
      "Android coming later" note (built 2026-12-27).
- [ ] After the waitlist email is sent and the addresses are deleted: take
      the waitlist out of `/privacy` (owner's sign-off).

**After launch**

- [ ] Optional: "RIFTLOG" lettering on the App Store header and search
      pictures. Apple's best practices say no logos, so submit the new
      pictures on their own through the Asset Library; that needs no new
      app version.
- [ ] Google Play (started 2026-12-27; rules and state in `CLAUDE.md`,
      "Before launch"):
  - [x] Google's ID check, then confirm the phone number (owner, 2026-12-30)
  - [ ] Find 15–20 testers with Android phones (owner; at least 12 needed)
  - [x] Test the current version on the Android emulator (2026-12-30, 1.1.0;
        not yet: signing in, which needs a real phone)
  - [x] "Buy me a coffee": not on Android. "Support Riftlog" on Profile opens
        riftlog.net/support, on Android a version without the coffee link.
  - [x] Store texts, 8 screenshots, form answers
        (`apps/mobile/store/google-play.md`), `/delete-account` page
  - [x] `/delete-account` and `/support` live (2026-12-30)
  - [x] First build, internal test; closed test approved by Google
        (live 2026-12-30)
  - [ ] The 14-day closed test with at least 12 joined testers
  - [ ] Apply to publish; then Google Play link on riftlog.net
- [ ] **Before April 2027:** build with the iOS 27 SDK (Xcode 27). From then
      on Apple refuses uploads built with an older one (ITMS-90725 warning on
      build 18, which used iOS 26.0). The live version isn't affected.
      It means Expo SDK 54 → 58 (React Native 0.81 → 0.88; SDK 58 is the one
      made for iOS 27, checked 2026-12-25), on its own branch with a full
      re-test. **Upgraded on branch `sdk-58` (2026-12-27), tried on the
      Android emulator; still to do: the test on an iPhone with iOS 27, then
      ship it with 1.1.** From then on Riftlog needs iOS 16.4. Watch: iOS 27 makes iPhone apps resizable, so the portrait
      lock (`ScreenOrientation.lockAsync`) may stop working.
- [ ] Seller name on the App Store: it's the owner's legal name, because the
      Apple account is an individual one, and it can't be a brand name.
      Changing it means having a legal entity (Apple refuses trade names),
      a D-U-N-S number and a website on its domain, then asking Apple to
      turn the membership into an organization. Afterwards check the legal
      notice, `/privacy`, `/terms` and the trader status.
- [ ] Stats (Feature 13) as the first big update.
- [x] Rating request (Apple's own star window), built 2027-01-01 for 1.1.0: after a saved win, never
      during a game, only from 5 saved matches on. Ask again a month later,
      then two months after that (owner: every four months is too far apart).
      Apple shows it at most three times in 365 days, and not to someone who
      already rated until a year has passed and there's a new version.
- [ ] **Check every text field: the keyboard must be easy to close** (owner,
      2026-12-27), by scrolling, a tap on empty space or a clear button. Go
      through all of them on iPhone and Android, along with the deckbuilder's
      search bar.
- [ ] **Store texts for other languages, with the next big update (1.1.0)**
      (owner, 2026-12-28). The App Store shows our subtitle and promotional
      text only in English; elsewhere the category stands in its place
      ("Dienstprogramme"). Add German, French, Spanish, Dutch, Swedish and
      Japanese in App Store Connect, with the same English texts, and fill in
      each language's own keyword field.
- [ ] **Deckbuilder: checks before TestFlight** (owner: later, 2026-12-27).
      Save a new deck and an edited one for real (with a test deck, deleted
      afterwards); the Android emulator; "Remove" for cards that no longer
      fit after changing the legend. Then smoothness on a real iPhone.
- [x] **Deckbuilder: import and export** — built 2026-12-28. Import (text or
      deck code) inside the builder; "Share deck" on a deck makes one
      1920 × 1080 picture of the whole list, or copies it as text.
      "Save Image" in the iOS share menu needs the next native build.
- [ ] **Deckbuilder with the sideboard guide** (Feature 12; owner,
      2026-12-27): build and adjust decks on the go. People already ask for it.

> **Account deletion — built.** Profile → Delete account (the
> `delete_my_account` RPC, FK cascades); an account that signs in with Apple
> first revokes its Apple tokens (the `revoke-apple` Edge Function).
> `/privacy` and `/terms` describe it (owner-approved, live 2026-11-10),
> with email as the fallback.

> **Account deletion tested end to end — done (owner, 2026-12-02).**

> **Website rework — done (live 2026-11-10).** New screenshots from the
> app's demo mode (card art allowed), the game-start face-off clip under the
> hero, both scoring modes in the hero (a Detailed / Simple switch), the
> features as three beats of a match (before, at the table, after), a slim
> details strip, the roadmap rail (with Tags), and the privacy notice and
> terms describing in-app account deletion.

> **Sign-in emails — done (2026-12-02).** Supabase Auth sends through
> Resend (custom SMTP, verified riftlog.net domain); `/privacy` lists
> Resend under "Service providers".

> **First-launch intro — built.** Six swipeable pages shown once per
> device to a signed-out user: a welcome (app icon, what Riftlog is, its
> three main features, a thank-you for trying it), what Riftlog does
> (Keep score — with a Detailed / Simple preview switch — match history,
> decks), "More to come" (the roadmap's next items, feedback welcome),
> ending at "Sign in" or "Not now" (the signed-out Home). It sits before
> sign-in and is separate from the first-login handle step.

> **Riot's statements in the app.** The fan-made disclaimer and the Legal
> Jibber Jabber statement appear once, at the bottom of the profile page,
> small but visible without tapping anything ("clear and easy to find").
> Not repeated on other screens.

Each step should be a working, committed slice before the next begins —
matching the incremental philosophy in `CLAUDE.md`.

1. **Design tokens in code** — Archive Periwinkle wired into
   `tailwind.config.js`; retoken existing inline colors. _(Done / in progress.)_
2. **Match lifecycle** — pre-match setup (format, names, timed-mode toggle),
   end-game prompt, game resolution, Bo3 advance, match end. Includes adding
   the timed-mode fields and using the resolution fields in the data model.
   (Feature 1.) The keystone everything else needs. _(Done.)_
3. **Auth + cloud persistence** — `matches`/`games` tables with RLS; completed
   matches save to the cloud, with an offline outbox that flushes on reconnect.
   Pulled forward because history depends on it. (Feature 3.)
4. **Match history** — list + detail reading from the cloud. (Feature 2.)
5. **Accounts + guest mode** — real sign-in (Discord / Google / Apple / email
   OTP) replacing anonymous auth, guest-mode Home, gated tabs, and the
   `profiles` table. (Feature 11 + Feature 7's data model.) _(Done.)_
6. **Profile identity + onboarding** — claimed handles, reserved names, rename
   rate limit, first-login onboarding, default avatar. (Features 7 + 11.)
   _(Done.)_ Next: handle rename UI (stats are step 13); owned decks live here.
7. **Deck import** — plain-text import, sectioned deck view, "My decks".
   (Feature 4.) _(Done: text import, deck view, editing, choosing a deck for a
   match, Piltover Archive deck-code import and "Copy deck code".)_ Next:
   Riftmana. (Edits keep printings: done.)
8. **Deck versioning & diffs** — version on edit, show change snapshots.
   (Feature 5.) _(Done except per-match diff snapshots in history.)_
9. **Card art and text in decklists** — _(Done in the app: card catalog from
   Riftcodex, art behind a build flag, card details.)_ Shipping art publicly
   needs the approved Riot API key. Known gap: RAD. (Feature 6.)
10. **Match mode (QR)** — first of the planned features. (Feature 8.)
11. **Sideboard guide** — built, in testing. (Feature 12.)
12. **Tags** — concept; your own named, colored labels on matches, to
    review an event's games together. (Feature 16.)
13. **Quick log** — concept; log a finished match without live scoring.
    (Feature 15.)
14. **Stats** — concept. (Feature 13.)
15. **Playerboard customization** — concept; legend art is in the catalog,
    but a public release needs the approved Riot API key. (Feature 14.)
16. **Teams & friends** — concept; needs match mode. (Feature 9.)
17. **Turn tracking** — exploratory. (Feature 10.)

## Constraints

- **Riot policy is binding** (full text in `CLAUDE.md`). Product implications:
  no cross-user metagame aggregation; a user's own stats only; free tier if
  any monetization exists; paid content must be transformative; the
  fan-made disclaimer and the Legal Jibber Jabber statement on every public
  web page, and once in the app (bottom of the profile page); an approved
  Riot API key before any public app release.
- **Cloud-backed history.** Postgres is the single source of truth. The live
  tracker works offline; a match recorded offline is queued in a small local
  outbox and uploaded automatically on reconnect. History itself is never
  mirrored locally — it's read from the cloud on demand.
- **Accessibility.** Result states (win/loss/draw) never rely on color alone —
  always a W/L/D letter badge plus a colored left bar.
- **Motion.** Animations use React Native Reanimated (details in the mobile
  `CLAUDE.md`).

## Open questions

- **Timed mode at zero** — answered for now: nothing auto-ends. The clock runs
  into overtime (counting up in red, labelled OT) and the players still end the
  game themselves, matching the no-auto-end rule for scoring. Still open:
  whether overtime should prompt anything (e.g. suggest ending the round on
  current standings) and whether presets should be editable / custom.
- **Track turns** — timed mode shipped first and the two are independent
  toggles. Whether turn tracking is still wanted alongside it is open
  (Feature 10).
- **Clock placement on the board** — the clock currently sits in the left slot
  of the center bar, rotated a quarter turn so neither player reads it upside
  down. Deliberately a first pass; the board may want a larger or two-sided
  treatment.
- **Scan QR "SOON" teaser** — should the disabled Scan QR affordance ship in v1
  as a teaser for the v2 match-mode feature, or stay out entirely until v2?
- **`Player.xp`** exists in the model but has no defined product meaning.
  Decide what it represents (a gamification/progression idea?) or remove it.
- **Draws** — answered for the match flow: any game can be declared a draw, a
  drawn game settles the series for the player who's ahead, and a series level
  at the format cap is recorded as a match draw (full rule in Feature 1, step
  6). Surfacing is built — `D` badge in the `draw` tokens on the between-games
  screen, the overview, and history rows. Still open: whether an untimed Bo1
  should offer Draw at all, and whether a match draw needs its own overview
  treatment rather than reusing the win/loss layout.
- **Deck ownership vs. snapshots** — confirm the relationship between a
  player's editable owned decks and the immutable per-match snapshots in the
  profile UI.
