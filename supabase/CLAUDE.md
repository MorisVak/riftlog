# Supabase

Database, auth, and Edge Functions for Riftlog. Postgres is the **single source
of truth** for match data.

**Status:** the project is linked; `matches` + `games` (with
`time_limit_seconds`), `profiles` (claimed handles + onboarding),
`reserved_names`, `decks` + `deck_versions`, and the card catalog are migrated with RLS; the mobile client,
the online write/read path, and the offline outbox are all built. Auth is
account-only — **anonymous sign-in has been removed** (see Auth below).

Parent conventions in `../CLAUDE.md` apply. Product detail and sequencing live
in `../SPEC.md`.

## CLI invocation

The Supabase CLI is a standalone binary, not an npm dep. Always invoke it via
**`pnpm dlx supabase …`**. Don't add it to `package.json` dependencies.

- **Use the CLI for everything.** Don't create schemas in the dashboard by hand
  — they won't be in version control.
- The project already exists remotely (ref `ruuxthqzkfzmakiywwec`, **region
  `eu-north-1` / Stockholm**). It was linked with
  `pnpm dlx supabase link --project-ref ruuxthqzkfzmakiywwec`, which created the
  local `config.toml`. Don't run `supabase init` again or re-link to a different
  ref. A project's region can't be changed after creation.
- **All tables get RLS.** Default-deny, then explicit per-operation policies.

## Structure

supabase/
├── functions/        Edge Functions (Deno runtime) — none scaffolded yet
│   ├── .env.example  documents the reserved SUPABASE_ prefix (see below)
│   └── .gitkeep
├── migrations/       SQL migrations (timestamped, append-only)
│   ├── 20260628215604_matches_games.sql
│   ├── 20260807143000_matches_time_limit.sql
│   ├── 20260808123409_profiles.sql
│   ├── 20260924151001_profile_identity.sql
│   ├── 20260924151509_drop_profile_avatar.sql
│   ├── 20260924155255_decks.sql
│   ├── 20261007131426_deck_soft_delete.sql
│   ├── 20261007132243_delete_decks_bulk.sql
│   ├── 20261007153123_match_deck.sql
│   ├── 20261007155324_matches_clock_paused.sql
│   ├── 20261007161708_games_point_events.sql
│   ├── 20261008092736_match_game_notes.sql
│   ├── 20261008111758_deck_edit.sql
│   ├── 20261009125510_profile_default_deck.sql
│   ├── 20261012165614_feedback.sql
│   ├── 20261012170431_feedback_manage.sql
│   ├── 20261015154509_waitlist.sql
│   ├── 20261015163420_contact_messages.sql
│   ├── 20261102184149_card_catalog.sql
│   ├── 20261102191647_promo_printing_codes.sql
│   ├── 20261102193701_catalog_version_where.sql
│   ├── …
│   └── 20261107090000_profile_scoring_mode.sql
└── config.toml       Supabase CLI config (linked, anon auth OFF)

**`pnpm stats`** (`supabase/stats.mjs`) prints Riftlog's totals from the live
database: new accounts, decks added (list / deck code), matches saved and by
how many people, for today, 7 days, 30 days and overall. Read only. Keep it to
totals: no names or emails, and nothing per deck, legend or card across users
(Riot's policy). Deleted decks still count as added; guests never show up.

## Schema

Match, profile, and deck tables plus one lookup table. `matches` / `games`
mirror the `@riftlog/core` domain terms (a **match** is the Bo1/Bo3 series, a
**game** is one game within it); `profiles` is the account; `decks` /
`deck_versions` are the player's saved decks:

- **`matches`** — `id` (uuid PK = client `Match.id`), `user_id`
  (`default auth.uid()`, FK → `auth.users`), `best_of` (smallint, 1|3),
  `winner_id` (text `'p1'`/`'p2'`, null = draw), `players` (jsonb, mirrors the
  `Player[]` shape), `started_at`, `ended_at` (not null — a row only exists for a
  settled match), `time_limit_seconds` (integer, **null = untimed** — the
  configured clock for the whole match; see below), `deck_version_id`
  (nullable — the exact deck version the owner/p1 played, see below),
  `host_user_id` / `guest_user_ids` (forward-compat, unused in v1),
  `notes` (text, nullable, ≤ 2000 chars — the round note), `created_at`.

  **`deck_version_id` is ownership-checked by its key**: a composite FK
  `(user_id, deck_version_id) → deck_versions (owner_id, id)`, so a match can
  only reference a version its own user owns (null = no deck, MATCH SIMPLE).
  It pins the *version*, never the deck, so renames, edits, and soft deletes
  don't rewrite history. History embeds it as
  `deck_versions!matches_deck_version_fkey(deck:decks!deck_versions_deck_id_owner_id_fkey(...))`.
  A match-mode opponent's deck will get its own column.
- **`games`** — `id` (uuid PK = client `Game.id`), `match_id`
  (FK → `matches.id` `on delete cascade`), `user_id` (**denormalized**,
  `default auth.uid()` — so RLS is a direct column check, no join), `game_index`,
  `scores_at_end` (jsonb), `winner_id` (text, **nullable**), `started_at`,
  `ended_at` (**nullable**), `events` (jsonb array of core `PointEvent`s —
  the source of the match detail's score graph; `'[]'` for games recorded
  before it, ≤ 64 KB),
  `notes` (text, nullable, ≤ 2000 chars — the game note), `created_at`.
  `scores_at_end` stays the authority; the database never replays `events`.
  Notes are edited later with a plain owner-scoped UPDATE (the existing
  policies cover it).

- **`profiles`** — `id` (uuid PK **and** FK → `auth.users` `on delete cascade`
  — a profile can't exist without its user and dies with it), `username`
  (text, `^[a-z0-9_]{3,20}$` check + a `lower(username)` UNIQUE INDEX),
  `display_name` (text, trimmed, 1–32 chars, check), `username_changed_at`
  (null until the first post-onboarding rename), `onboarded_at` (**null = needs
  onboarding**), `created_at`, `updated_at`. **No avatar column** — there are
  no profile pictures of any kind; `avatar_url` was dropped on purpose.

  **`profiles.id` is the only identity reference.** Other tables (future match
  opponents, friends, teams) reference `profiles.id`, never the handle text —
  handles are renameable, so render the current one via a join.

  **`username` vs `display_name` are not redundant.** `username` is the unique
  `@handle` in *our* namespace, claimed by the user at onboarding;
  `display_name` is cosmetic and deliberately not unique. Don't collapse them.

  Case-insensitive uniqueness uses a `lower()` unique index rather than
  `citext`: no extension to install, and no `extensions.`-qualification
  friction inside a `search_path = ''` function.

- **`reserved_names`** — `name` (text PK, lowercase). Words no handle may take
  (`admin`, `riftlog`, `riot`, `me`, …). RLS on, **no policies, no client
  grants**: clients learn a name is reserved only through
  `is_username_available`. It's a table rather than a list in a function so a
  future teams namespace can share it via `is_name_reserved(text)`, and adding
  a word is a data insert.

- **`decks`** — `id` (uuid PK), `owner_id` (`default auth.uid()`, FK →
  `auth.users` `on delete cascade`), `name` (trimmed, 1–60), `import_source`
  (`'text' | 'piltover_code' | 'manual'`), `source_code` (nullable; only
  allowed on `piltover_code` imports), `current_version_id`, `archived_at`
  (null = live; set = deleted), `created_at`, `updated_at` (trigger).
- **`deck_versions`** — `id` (uuid PK), `deck_id`, `owner_id` (denormalized,
  like `games.user_id`), `list` (jsonb = the core `DeckList`; shape-checked by
  `is_deck_list()`, ≤ 64 KB), `created_at`, `archived_at` (null = live; set =
  deleted by the user). **The list is immutable** — no direct update or delete
  for any client, ever; only `delete_deck_version` stamps `archived_at`
  (and `update_deck_list` empties old unplayed versions, see below).

  Two composite FKs keep them honest: a version's `(deck_id, owner_id)` must
  match its deck, and a deck's `(id, current_version_id)` must name one of
  *its own* versions.

  **Versions are what everything pins.** Match history, per-deck stats, and a
  match-mode opponent's view will reference `deck_versions.id`, so an edit is
  a *new* version plus moving `current_version_id` (Feature 5), never an
  update in place. For the same reason **deleting a deck is a soft delete**:
  `delete_deck` stamps `archived_at` and the versions stay — a hard delete
  would cascade away versions that history points at. Every client read
  filters `archived_at is null`; there's no restore UI yet (one SQL update
  undoes it). Deleting the account still removes everything via the
  `auth.users` cascade.

  Designed for, not built: attaching versions to matches (`Player.deck` in the
  `players` jsonb, or a `match_decks` table), `profiles.favorite_deck_id`, and
  an extra `select` policy on `deck_versions` letting an opponent read the one
  version used in a shared match. Deck lists join the card catalog (below)
  by `CardRef.code`; text imports (code null) resolve by normalized name at
  read time, so no stored list ever needs migrating.

`winner_id`/`ended_at` on `games` are nullable because an early
`concludeMatch()` settles the series without freezing the in-progress game — a
settled match can carry a game with no winner / end time.

**Timed mode stores the limit plus total paused time.**
`matches.time_limit_seconds` is the configured clock; `clock_paused_ms` is how
long the board's pause control held the clock, in total (written once with the
settled match; a pause still open at the end counts up to `ended_at`). Played
time is `ended_at - started_at - clock_paused_ms`, and "went into overtime" is
that compared against the limit. Don't add elapsed / expired / live-clock
columns — the countdown itself is derived on the client
(`apps/mobile/lib/clock.ts`) and keeps running between games in a Bo3.

**The DB never re-derives Bo3 / draw logic.** The device settles every match in
`@riftlog/mobile`'s `matchContext` (`settleMatch` / `endGame` / `concludeMatch`);
the schema only persists outcomes already settled. IDs are client-generated
UUIDs, so writes are upserts by primary key.

## Row Level Security

RLS is enabled on every table.

`matches` / `games` each have four owner-scoped policies
(`select` / `insert` / `update` / `delete`) for the `authenticated` role,
gated on `user_id = auth.uid()` (inserts/updates also `with check`). `user_id`
is defaulted from the caller's JWT, so the client never sends it.

`profiles` has only **two** policies — `select` and `update`, both
`id = auth.uid()`. The omissions are deliberate: rows are created solely by the
`security definer` seeding trigger (or `complete_onboarding`'s repair path) and
removed solely by the cascade from `auth.users`, so the client can neither mint
nor drop a profile. Don't "fix" this by adding an insert policy.

**RLS picks the row; column grants pick the columns.** `authenticated` holds
`UPDATE (display_name, default_deck_id, legend_art, scoring_mode)` and nothing else on `profiles` (insert / delete /
truncate revoked from `anon` and `authenticated`). Without that, the owner
update policy would let a client rewrite its own `username` — skipping format,
reserved, and rate-limit checks — or stamp `onboarded_at`. **Don't re-grant
table-wide UPDATE.**

**`default_deck_id`** (nullable) is the deck the match setup pre-selects. A
composite FK `(default_deck_id, id) → decks (id, owner_id)` means it can only
name one of the owner's own decks (`on delete set null (default_deck_id)` for
real deletes). Soft deletes don't trip an FK, so `delete_deck` / `delete_decks`
also clear it when they archive that deck.

**`legend_art`** (jsonb, not null, default `'{}'`; must be an object ≤ 16 KB)
is a display preference — which art legends are drawn with:
`{ overnumbered: boolean, picks: { <card id>: <printing code> }, decklists: boolean }`
(`decklists` missing = true), parsed
defensively by core's `parseLegendArt`. Owner-written with a plain update;
it never touches a deck's list or deck code.

**`scoring_mode`** (text, not null, default `'detailed'`, check
`detailed | simple`) is how the board scores — conquer / hold / special, or a
plain − / + counter (`simple` points are stored in `games.events` with
`"action": null`). Owner-written with a plain update; parsed by core's
`parseScoringMode`.

**`delete_my_account()`** (`security definer`, `require_account()`,
EXECUTE for `authenticated` only) deletes the caller's own `auth.users` row;
everything else of theirs goes through the `on delete cascade` FKs
(profiles, matches → games, decks → versions, feedback_submissions, admin
rows). Anonymous feedback has no user column and stays. The client signs
out locally afterwards. For an account that signs in with Apple, the app
first revokes its Apple tokens through the `revoke-apple` Edge Function
(see Edge Functions).

### Profile RPCs

All `security definer`, `search_path = ''`, executable by `authenticated`
only (revoked from `anon` and `public`), and they **reject anonymous JWTs**
(`is_anonymous`), which still carry the `authenticated` role. Each returns a
text status code rather than raising, so the client maps codes to copy:

- **`is_username_available(text)`** → `available | invalid_format | reserved |
  taken`. Read-only, for the live UI check. Your own current handle counts as
  available. Advisory only — the unique index is the guarantee.
- **`claim_username(text)`** → `ok | invalid_format | reserved | taken |
  rate_limited | no_profile`. Renames. Before onboarding: no rate limit and
  `username_changed_at` isn't stamped (the onboarding claim doesn't count).
  After: once per 30 days. Re-claiming your own handle is a no-op `ok`. Catches
  the `unique_violation` race and returns `taken`.
- **`complete_onboarding(p_username, p_display_name)`** → `ok |
  invalid_display_name | invalid_format | reserved | taken`. One transaction:
  creates the profile row if it's missing, claims the handle (same rules as
  above), sets the trimmed display name, stamps `onboarded_at`. Idempotent — an
  already-onboarded caller gets `ok` and nothing changes. `onboarded_at` has no
  other write path.

Internal helpers (`require_account`, `username_status`, `set_username`,
`seed_display_name`, `insert_seed_profile`, `is_name_reserved`) have EXECUTE
revoked from every client role. They still appear in the generated types —
types-gen reads the schema, not the grants.

**Supabase grants EXECUTE on new `public` functions to `anon` and
`authenticated` explicitly**, not just via `PUBLIC`. Any new function must
`revoke ... from public, anon, authenticated` and grant back only what's meant
to be callable.

### Deck access

Owner-only `select` on both deck tables. Clients hold `SELECT` on both and
`UPDATE (name)` on `decks` — nothing else: no direct inserts (so a deck can
never exist without a version), no direct deletes or `archived_at` writes, no
version writes.

**`delete_deck(p_deck_id)`** — `security definer`, `require_account()`,
`authenticated` only. Archives one of the caller's decks; idempotent; raises
`not_found` (`P0002`) for an id that doesn't exist or isn't theirs. The
"My decks" index is partial (`where archived_at is null`).

**`delete_decks(p_deck_ids uuid[])`** → number archived. The same soft delete
for multi-select, in one round trip; ids that aren't the caller's are skipped
silently; idempotent; max 200 ids (`too_many`). Matches have no RPC for this —
a bulk match delete is a plain `delete … in (ids)` under RLS, cascading games.

**`delete_deck_version(p_version_id)`** — archives one version of the caller's
deck; deleting the current one moves the deck back to the newest version left.
Soft, because matches pin versions; idempotent. `not_found`
(`P0002`) if it isn't theirs or the deck is deleted, `current_version`
(`22023`) for the last one left. Clients still read archived versions, to keep
the numbering and for match links.

**`update_deck_list(p_deck_id, p_list)`** → current version id. Editing a
list: inserts a new immutable version and moves `current_version_id` to it
(the deck row is locked `for update`, and `updated_at` moves via trigger).
An identical list adds nothing and returns the existing version, so a retry
can't stack duplicates. **Keeps the newest 20 versions** of the deck and every
one a match was played with; older ones are emptied on save (archived, empty
list), not deleted, so version numbers and late match uploads stay right.
`not_found` (`P0002`) for a deck that isn't the
caller's or is archived; `invalid_list` (`22023`) for a non-DeckList.

**`create_deck(p_name, p_import_source, p_source_code, p_list)`** → deck id.
`security definer`, `require_account()`, `authenticated` only. Inserts the
deck, its first version, and sets `current_version_id` in one transaction.
Invalid input raises `22023` with `invalid_name` / `invalid_source` /
`invalid_list` as the message (the client validates first, so this is a bug
path). `p_source_code` has no SQL default, so the generated type requires a
string: pass `''` for "none" — the function stores it as null.

The client embeds the current version with
`deck_versions!decks_current_version_fkey(...)`; the FK name is required
because the two tables are related both ways.

### Sideboard plans

**`decks.bench`** — cards the owner is still thinking about (`CardRef[]`).
On the deck, not in a version's list, so changing it makes no version. Written
directly by the owner (`grant update (bench)`), like `name`.

**`sideboard_plans`** — a deck's sideboard guide: `deck_id` + `owner_id`
(composite FK, so only for your own deck; gone with the account), `legend` (by
card name; null for a general plan, which has one or two `domains` instead —
exactly one of the two), `name` (the kind of deck, `''` for none — several plans per legend
are fine), `cards_out` / `cards_in` (`CardRef[]`), `going_second`
(`{out, in}` when that differs, else null), `notes`. Belongs to the
deck, not a version. Plain rows the owner reads and writes directly under RLS
(no RPC: nothing pins them); deletes are hard. At most 100 per deck
(`too_many_plans`, a trigger).

### Card catalog

Every Riftbound card and printing, owned by us
(`20261102184149_card_catalog.sql`). Postgres is the source of truth: an
importer seeds and syncs it from Riftcodex (an open, unofficial API) with the
secret key. Sets Riftcodex doesn't have yet (today: Radiance, RAD) come from
Riot's official card gallery and are written with `source = 'riot'`.
**Clients never call Riftcodex or Riot** — they read these tables with the
publishable key, and card art from our own bucket.

- **`sets`** — `code` PK (`OGN`), `name`, `released_on`, `deck_code_set_id`
  (the id deck codes use; **null = not deckable**: the promo sets OPP / PR /
  JDG).
- **`cards`** — gameplay identity, one row per card: `name`, `name_key`
  (unique normalized match key, written with `@riftlog/core`'s normalizer so
  importer and app agree), `type` (`card_type` enum), `supertype`, `domains`,
  `energy` / `might` / `power`, `tags`, `current_text` (the base printing's
  text).
- **`card_printings`** — `code` PK = the deck-code printing code
  `SET-NNN[variant]` (`SFD-149a`, `UNL-229*`, `VEN-R01`, `VEN-SP1`). **Promo
  sets** (no `deck_code_set_id`) reuse the number of the card they reprint, so
  their codes also name that parent set: `OPP-SFD-086`, `OPP-OGN-259m`
  (`m` = Metal), `PR-OGN-246b`; the parent rides in `collector_number`
  (`SFD-086`). A check forces `code = set_code || '-' || collector_number ||
  variant`. The DB regex allows a parent for any set; the importer (and its
  tests) keep it to promo sets, so deck-code codes stay exactly as deck codes
  write them. Also `card_id`, the `alt_art` / `overnumbered`
  / `signed` / `promo` flags, `printed_text`, `image_url` or `storage_path`
  (storage wins), `artist`, `rarity`, `orientation` (battlefields are
  landscape), `riftcodex_id` (unique — Riftcodex's `riftbound_id` is not).
- **`card_errata`** — `card_id`, previous / new text, `effective_on`,
  `source_note`. **Empty; nothing writes it yet.**
- **`card_bans`** — Riot's ban lists: `card_id`, `format` (`standard` |
  `2v2`), `effective_on`, `source_note`; one row per card and format. The
  app marks a card "Banned" and a deck holding one "Illegal" (Standard only,
  from `effective_on`, so a ban announced ahead can go in early). Seeded with
  Riot's Rules Hub lists as of 2026-11-23 (22 Standard; 2v2 = those plus
  Master Yi - Wuju Bladesman). The importer never touches it. **A new ban
  wave:** Table Editor → `card_bans` → insert a row per card (the card's
  `id` from `cards`, `format`, `effective_on`, a `source_note` naming the
  announcement) — for 2v2 too. A lifted ban: delete its row. The catalog
  version moves by itself; apps pick it up on their next check. No
  `source` / `manually_edited` / `status` columns — it's hand-kept only.
- Every row above has `source` (`riftcodex | manual | riot`),
  `manually_edited` (**imports never overwrite a row where it's true**) and
  `status` (`spoiler | released`).
- **`catalog_overrides`** — `(riftcodex_id, field) → value` corrections the
  importer re-applies on every run (a broken name, a code like the Metal
  `m`, the `overnumbered` flag, `skip`). Keyed on Riftcodex's own `id`.
  Admin-only, reads included. The versioned source is
  `tools/catalog-import/overrides.json`; an `--apply` syncs it here.
- **`catalog_meta`** — one row, `version`. Statement-level triggers bump it
  once per statement that **really changed rows** (no-op updates and
  zero-row statements don't; `updated_at` also only moves on a real change),
  so dashboard edits bump it too. The app refetches the catalog only when
  it moves.
- **`catalog_admins`** — `user_id`, the same pattern as `feedback_admins`
  (RLS on, no policies, no client grants), kept separate on purpose. Rows are
  added by hand in the SQL editor. `is_catalog_admin()` (definer) reads it;
  `authenticated` holds EXECUTE because the write policies call it as the
  caller — it only answers for the caller.

Access: anyone (`anon` and `authenticated`) may **read** sets, cards,
printings, errata and `catalog_meta`; **writes** are admin-only by RLS. The
**`card-images`** storage bucket is public-read (via public URL), admin-only
write, 5 MB, png / jpeg / webp. It holds every printing's art twice,
`cards/<CODE>.webp` (744 px) and `cards/small/<CODE>.webp` (240 px; `*` is
written `s`), copied by `pnpm catalog:images`; `storage_path` points at the
full one (the rule is `cardImagePath` in `@riftlog/core`).

### Feedback

In-app feedback (Profile → "Send feedback"), **anonymous** and readable only
by feedback admins. Three tables, all RLS on with **no policies and no client
grants** — everything goes through definer RPCs:

- **`feedback`** — `id`, `headline` (trimmed, 1–80), `body` (trimmed,
  1–2000), `created_at`, `read_at` (null = unread). **No user column, on
  purpose** — don't add one. `created_at` holds **only the day** (noon UTC): an
  exact time matched the rate-limit log's and gave the sender away.
- **`feedback_submissions`** — `user_id`, `created_at`. The rate-limit log,
  deliberately **not linked** to `feedback` (no feedback id), purged of rows
  older than 24 h on every submit and hourly (pg_cron job
  `purge-feedback-submissions`).
- **`feedback_admins`** — `user_id`. Who may read feedback. Seeded once by the
  migration from the `morisv` profile; held by id, so renames don't matter.
  Add another admin with a plain SQL insert.

RPCs (`authenticated` only, `require_account()`):

- **`submit_feedback(p_headline, p_body)`** → `ok | invalid_headline |
  invalid_body | rate_limited`. Limits per account: 3 per 10 minutes, 10 per
  24 hours, serialised per account with an advisory lock so parallel calls
  can't slip past the count.
- **`feedback_unread_count()`** → the unread count for an admin, **null for
  everyone else** — the client uses the null to hide the inbox entry.
- **`list_feedback()`** → newest first (max 500); raises `forbidden`
  (`42501`) for non-admins.
- **`set_feedback_read(p_ids uuid[], p_read boolean)`** → number changed.
  Marks entries read (stamps `read_at`) or unread (clears it); admin only.
  The inbox marks an entry read when it's opened.
- **`delete_feedback(p_ids uuid[])`** → number deleted. A hard delete;
  admin only. Both take ≤ 500 ids (`too_many`), so selection mode is one
  round trip and a single entry is a one-element list.

**Notification to the admins** (`20270101170000_feedback_notice.sql`): the
pg_cron job `announce-feedback` runs `announce_feedback()` every 5 minutes; it
sends "New feedback, n unread messages" to the admins' phones through Expo's
push service (pg_net). **Never the text or the exact time**, feedback is
anonymous. `feedback.notice_request` marks what was announced; a failed one is
retried. Phones are in `push_devices` (token, user; RPCs only):
`register_push_device` (everyone since match mode, 10 newest per user),
`remove_push_device`.

(`mark_feedback_read()`, the first version's "everything read on open", was
dropped in `20261012170431_feedback_manage.sql`.)

### Match rooms

Match mode (`20270102100000_match_rooms.sql`): one phone keeps score, both
players get the match. A `match_rooms` row links them; clients never touch the
table, only the RPCs.

- **Host:** `create_match_room` (a 6-character code), `set_room_legend`,
  `start_match_room`, `deliver_match_room` once the match is uploaded.
  **Guest:** `join_match_room(code)` (limited per user through
  `match_room_attempts`), `ready_match_room` with a deck version or a legend,
  `unready_match_room`. Both: `match_room` (polled every 2 s), `leave_match_room`.
- **The guest gets a copy** (`copy_match_to_guest`), turned round so they are
  p1: their own row, deletable, **without the host's notes or deck**. The app
  sends "Match saved" to the guest's phones.
- **Joining after the match** uses the same room with the match's id.
- **A rematch** makes its room inside `deliver_match_room` (`rematch_of`), up to
  12 hours and 20 matches, so nobody scans again.
- **Decks are private unless shared.** `match_opponent(match)` returns the
  other's list only after the match and only while they share it
  (`share_match_deck` can change that later but the app doesn't use it; default `profiles.share_decks`, off). Only the version
  played: never the bench, the sideboard guide or later edits.
- `add_match_deck` puts any own deck on a finished match without one, and the
  match takes that deck's legend, in both copies.
- Old rooms are removed by the hourly job `purge-match-rooms`.
- **A deleted account loses its name in the opponents' matches** (owner): the
  trigger `forget_deleted_player` on `auth.users` turns it into "Opponent"
  (`20270102150000_forget_deleted_players.sql`). The match itself stays.

**No aggregates over rooms, ever** (Riot policy).

### Waitlist

The riftlog.net launch waitlist (`apps/web`). No account involved: the site
calls the RPC as **`anon`** with the publishable key. Both tables have RLS on,
**no policies and no client grants**:

- **`waitlist`** — `email` (PK, stored trimmed + lowercase, format-checked,
  ≤ 254), `created_at` (= when consent was given), `privacy_version` (which
  privacy policy text they agreed to — the consent record).
- **`waitlist_attempts`** — `created_at` only. A global burst log, **no email
  and no IP** on purpose (there's no per-visitor identity, and storing IPs
  would be more personal data than the list). Rows older than an hour are
  purged on every call.

**`join_waitlist(p_email, p_privacy_version)`** → `ok | invalid_email |
rate_limited`, executable by `anon` and `authenticated`. Global limit: 30
attempts per 10 minutes, serialised with one advisory lock. A repeat address
answers `ok` (`on conflict do nothing`), so the form can't reveal who signed
up. Read or delete entries with the secret key from the CLI only. The privacy
policy promises the list is deleted after the launch email — honour that.

**The launch email** is `emails/launch.html` / `.txt`, sent by
`emails/send-launch.mjs` through Resend (`RESEND_API_KEY` in `supabase/.env`,
send-only): dry run by default, `--test <email>`, `--apply <count>`. Resend
may only send from **auth.riftlog.net**; replies go to support@. The header
picture is `riftlog.net/email/header.png` (`pnpm icons` makes it), so it must
be live before sending. Each person
gets a personal link, `riftlog.net/android#<android_token>`; the button there
calls **`request_android_email(p_token)`** → `ok | not_found` (`anon`), which
stamps `android_requested_at`: consent for exactly one more email, when the
Android app is out. After the launch email, delete the rows without that
stamp; after the Android email, delete the rest.

### Android testers

Sign-up for Google Play's closed test, `riftlog.net/android-test`. Same shape as
the waitlist, kept apart from it (those people were promised one launch email):

- **`android_testers`** — `email` (PK, the tester's Google account),
  `created_at`, `privacy_version`, `invited_at`. **`android_tester_attempts`** —
  the global burst log.
- **`join_android_test(p_email, p_privacy_version)`** → `ok | invalid_email |
  rate_limited` (30 per 10 minutes). **`android_tester_count()`** → how many
  signed up, for the page's progress bar; the only thing anyone can read.
- **Inviting** (`pnpm testers`, `emails/send-tester-invites.mjs`): the dry run
  lists who's waiting, ready to paste into the tester list in the Play Console.
  Add them there FIRST (the link only works for people on it), then
  `pnpm testers --apply <count>` emails them and stamps `invited_at`.
- The privacy policy promises the addresses are deleted, here and in the Play
  Console, once Riftlog is out on Google Play.

### Contact form

The riftlog.net contact form (`/contact`), which is also the Impressum's
second contact channel (§ 5 DDG) — so messages must actually be read. The
owner reads them in the dashboard (Table Editor → `contact_messages`) and sets
`read_at` once handled. Same shape as the waitlist: called as `anon`, RLS on,
no policies, no client grants.

- **`contact_messages`** — `id`, `name` (trimmed, 1–80), `email` (where to
  reply; trimmed + lowercase, format-checked), `message` (trimmed, 1–2000),
  `created_at`, `read_at` (null = not yet handled).
- **`contact_attempts`** — `created_at` only, global burst log, purged after
  an hour.

**`submit_contact(p_name, p_email, p_message)`** → `ok | invalid_name |
invalid_email | invalid_message | rate_limited`. Global limit: 10 per 10
minutes. The privacy policy promises messages are deleted once dealt with.

## Auth

**Account only. Anonymous sign-in is OFF** (`enable_anonymous_sign_ins = false`)
and was removed on purpose — see `../SPEC.md` Feature 11. A signed-out user gets
an in-memory guest sandbox in the app that writes nothing here, and that match is
discarded on login rather than migrated. Don't reintroduce anonymous auth: it
would recreate the second data path (anon-owned rows needing conversion/merge)
that removing it eliminated.

Providers: Discord and Google (both browser redirect), Apple (native
id-token), and passwordless email OTP. Automatic email-based identity linking is
left at the Supabase default; `enable_manual_linking` stays `false`.

**The provider split decides what you configure here.** Discord and Google run
through Supabase's `/authorize` endpoint, so the dashboard holds their client id
+ secret and the app sends only a provider name — nothing to add under
*Authorized Client IDs*, which is a native-flow field. Apple is the opposite: the
app sends an id-token minted for the **iOS bundle**, so `com.m-mecke.riftlog`
must be listed in the Apple provider's Client IDs or `signInWithIdToken` rejects
it.

> Manual steps — `config.toml` only configures the LOCAL stack. On the **remote**
> project (dashboard → Authentication): disable Anonymous sign-ins; configure the
> Discord, Google, and Apple providers; set the URLs below; and edit the email
> template so it contains **`{{ .Token }}`** — at the default
> `{{ .ConfirmationURL }}` Supabase sends a magic link and the app's 6-digit code
> screen has nothing to accept.

**URL Configuration — exact values.** Both must be `riftlog://auth-callback`,
matching `AUTH_REDIRECT_URI` in `apps/mobile/lib/auth.ts`:

- **Redirect URLs** → add `riftlog://auth-callback`.
- **Site URL** → `riftlog://auth-callback`, *not* the default
  `http://localhost:3000`.

Site URL matters more than it looks: it is the **fallback** Supabase redirects to
when an OAuth `redirect_to` fails allow-list validation. It does not raise an
error, so a missing Redirect URL presents as the browser dead-ending on an
unreachable page while the app waits forever for a callback. Pointing Site URL at
the app turns that into a survivable bounce instead of a dead end.

### Profile seeding trigger

`public.handle_new_user()` — `security definer`, `search_path = ''`, fired
`after insert on auth.users` — writes the `profiles` row.

- **It's a trigger, not client code, on purpose.** Seeding from the client
  races the OAuth redirect and silently misses every user who bounces mid-flow.
- `display_name` is probed across provider metadata keys → email local part →
  `'Player'`, then trimmed and cut to 32 chars (`seed_display_name`). **Never
  assume a provider returns a name** — Apple sends one only on the very first
  authorization and never inside the token, and the email-OTP path supplies
  none at all. The client backfills Apple's name to user metadata after
  sign-in, but that lands *after* this trigger has inserted the row.
- **Observed Discord metadata (Supabase):** `custom_claims.global_name` = the
  display name, `full_name` = the Discord **username**, `name` =
  `username#0`. There is no top-level `global_name`. `avatar_url`/`picture` are
  present and are **not read**. Google and Apple shapes are unconfirmed against
  real rows.
- `username` is **always a neutral `player_<8 hex>`**, never derived from a name
  or the email (an email local part is often a real name). The user claims a
  real handle at onboarding. Collision safety is retrying the INSERT on
  `unique_violation` (`insert_seed_profile`), not a pre-check SELECT, which is
  racy.
- The function ends with `exception when others then raise warning …; return
  new;`. **A raising trigger aborts the signup**, and no metadata edge case is
  worth locking someone out of creating an account. Failure mode is a user with
  no profile row plus a log line — `complete_onboarding` creates the missing
  row, and the client treats a missing profile as "needs onboarding".

## Type generation

The generated `Database` type lives at
`packages/core/src/db/database.types.ts` (pure types, no runtime — so it's fine
in `@riftlog/core`) and is re-exported from `@riftlog/core`. Regenerate after
any schema change:

    pnpm db:types   # = supabase gen types typescript --linked, with a DO-NOT-EDIT header

Never hand-edit the generated file. `gen types --linked` reads the remote schema
over the access token (no DB password needed); applying migrations does.

## Migrations

- Created via `pnpm dlx supabase migration new <name>`
- Append-only — **never edit a committed migration**; add a new one
- Push to production: **`pnpm db:push:prod`** (= `supabase db push
  --remote`), so a production push is always explicit. Dry-run it first with
  `pnpm db:push:prod --dry-run` to see what will apply. Since CLI 3.0 plain
  `db push` targets a *local* stack, so `pnpm db:push` fails without Docker
  (kept for a future local stack). The DB password was
  cached in the macOS keychain when the project was linked, so this runs
  non-interactively. It prints a `failed to cache migrations catalog … Docker`
  warning — that's only the local catalog cache; the migration still applies.
- **Every UPDATE / DELETE needs a WHERE clause — even on a one-row table,
  even inside a function or trigger.** Supabase loads `pg-safeupdate` for API
  (PostgREST) sessions and refuses one without ("UPDATE requires a WHERE
  clause"). The SQL editor doesn't load it, and neither does a local PGlite
  test, so the failure only shows on the first API write.
- **After every push, run `pnpm db:types`.** The generated `Database` type is
  what the client codes against; skipping it means the new column is invisible
  to TypeScript and the write silently omits it.
- Local `supabase db reset` / `supabase start` need Docker (currently
  unavailable on this machine — schema is applied directly to the remote)

## Edge Functions

**`revoke-apple`** (`functions/revoke-apple/index.ts`) is the first one:
Sign in with Apple token revocation at account deletion. The app asks the
user to confirm with Apple once more (a one-time `authorizationCode`), the
function checks the caller against Auth (`/auth/v1/user` with their JWT —
`verify_jwt = false` in `config.toml`, so it doesn't rely on the gateway's
check with asymmetric signing keys), trades the code for the user's Apple
refresh token (`/auth/token`, client secret = an ES256 JWT signed with the
.p8), checks the id_token's `sub` is the caller's Apple identity, and
revokes it (`/auth/revoke`). The app then calls `delete_my_account`.
Secrets (set with `supabase secrets set`, never in a file):
`APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_CLIENT_ID` (`com.m-mecke.riftlog`),
`APPLE_PRIVATE_KEY` (the Sign in with Apple key, also kept in the owner's
password manager). Deploy: `pnpm dlx supabase functions deploy revoke-apple
--use-api` (`--use-api` bundles server-side — no Docker here). Errors:
`apple_token` (`invalid_grant` = used / expired code, `invalid_client` =
the secrets), `apple_revoke`, `not_your_apple_account`.

General rules for functions:

- Deno runtime, not Node. Different module resolution, different stdlib.
- Import shared code from `@riftlog/core` via the workspace (configuration
  TBD when the first function lands).
- Validate inputs with Zod schemas from `@riftlog/core` (Zod not added yet).
- Use the Supabase client with the secret key only for trusted server-side
  operations; user-scoped operations should use the user's JWT.
- **`functions/.env` (gitignored) is for LOCAL dev secrets only.** Do **not**
  set `SUPABASE_`-prefixed vars there — that prefix is reserved and
  auto-injected into the function runtime. See `functions/.env.example`.

## Data processing agreement

Supabase's DPA is incorporated into its Terms of Service; accepting them
counts as signing the EU Standard Contractual Clauses. Nothing to sign. The
contracting entity is **Supabase Pte. Ltd. (Singapore)**, which is how
`/privacy` names it.

## Sensitive data

- Never commit `.env`, `.env.local`, or any file containing keys. Both
  `supabase/.env` and `supabase/functions/.env` are gitignored; only the
  `.env.example` files are tracked.
- Keys are the **new format**: `sb_publishable_…` (safe in the client — see the
  mobile env contract) and `sb_secret_…` (**server / CLI only, never bundled**).
  `supabase/.env` holds the `sb_secret_` key for local CLI use.
- Use Supabase secrets for environment variables in Edge Functions.

## Riot Games policy (binding)

See parent `CLAUDE.md`. Specifically for backend:

- No aggregated win rate / play rate / matchup queries that surface across
  users. A user's own match data is fine; cross-user aggregation is not.
- Deck imports from third-party sites (Piltover Archive, Riftmana) must
  respect rate limits and not abuse those services.

## What's not built yet

Done: link + `config.toml`, `matches` / `games` / `profiles` /
`reserved_names` / `decks` / `deck_versions` schema + RLS, the profile seeding
trigger, the profile RPCs (availability, claim, onboarding), `create_deck`,
account auth, generated types, and the mobile client's write/read path +
offline outbox. Still ahead (later slices / features):

- Remote provider configuration (manual dashboard steps, see Auth above)
- The handle rename UI — `claim_username` supports it (30-day limit), no
  client calls it yet
- Restoring a deleted deck (deck editing via `update_deck_list` and pinning
  versions to matches are built)
- **Custom SMTP (urgent, see `../SPEC.md`)** — no sender is configured, so
  Auth uses Supabase's built-in email service: it only delivers to members of
  the Supabase organization, ~2 emails/hour. Email-OTP sign-in fails for real
  users until a provider (Resend / Postmark / Brevo) is set under
  Authentication → SMTP, with a verified riftlog.net domain. Add the provider
  to `/privacy` when it is.
- **Account deletion** — built (`delete_my_account`, plus `revoke-apple`
  for Apple accounts).
- The card catalog importer (Riftcodex → catalog, secret key), then the
  app's catalog cache and card display — the schema is in place.
- First Edge Function (none needed so far — text import parses on-device)

Build incrementally. Verify each step before moving on.
