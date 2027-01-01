# @riftlog/core

Shared TypeScript domain model, schemas, and pure utilities used by all
Riftlog clients.

Parent conventions in `../../CLAUDE.md` apply.

## What belongs here

- TypeScript types for the domain (`Match`, `Game`, `Player`, `Profile`,
  `CardRef`, `DeckList`, `DeckSnapshot`, future `Card`, etc.)
- Zod schemas for those types (when added)
- Pure functions that operate on domain types (`parseDeckText`,
  `sectionTotals`, `diffDeckLists`, handle rules, deck codes, catalog matching)
- Constants (Riftbound formats, deck-building rules)

## What does NOT belong here

- React components or JSX
- React Native imports
- Anything platform-specific (no `expo-*`, no `react-*` outside type imports)
- I/O — no fetch, no Supabase client, no file system access
- UI types (button props, component props) — those stay in the consuming app

The package is consumed by:

- `@riftlog/mobile` (Expo / React Native, via Metro)
- `@riftlog/web` (Next.js, planned)
- Supabase Edge Functions (Deno runtime, planned)

So nothing here can assume a specific runtime. Pure TS only.

## Current structure

    src/
    ├── index.ts              re-exports the public API
    ├── handles.ts            @handle format rule, slugify, variants, suggestion source
    ├── decks/
    │   ├── parseText.ts      parseDeckText → { list, diagnostics }
    │   ├── formatText.ts     formatDeckText (inverse of the parser)
    │   ├── sections.ts       DeckSection, DECK_TARGETS, sectionTotals, emptyDeckList
    │   ├── domains.ts        DOMAINS, domainFromRuneName, deckDomains
    │   ├── diff.ts           diffDeckLists (per-section card changes), deckCardKey
    │   ├── sideboardPlan.ts  the sideboard guide's plans: plansFor (a legend, then general ones by
    │   │                     domain), shownPlans, swapOf / splitPlan (going first / second), planCards,
    │   │                     stepPlan, planIssues (notes, never blockers), fitPlan
    │   ├── neeko.ts          Neeko's additional legends: playsNeeko, legendRuleIssue
    │   ├── deckCode.ts       deck codes: decode / encode / DeckCodeError, deckCodeSetId,
    │   │                     deckCodeCanCarry — the ONLY importer of
    │   │                     @piltoverarchive/riftbound-deck-codes (pinned 1.7.0)
    │   ├── validate.ts       isDeckList (runtime guard for stored lists)
    │   ├── *.test.ts         Vitest
    │   └── __fixtures__/     kennen.txt (text export), kennen.code.txt (Piltover code)
    ├── catalog/
    │   ├── names.ts          normalizeCardName (match key), baseCardName, cleanCardText
    │   ├── printingCode.ts   SET-NNN[variant] (+ promo parent) parse / format
    │   ├── basePrinting.ts   pickBasePrinting — shared by importer and app
    │   ├── legendArt.ts      LegendArt (profile display preference), parseLegendArt,
    │   │                     legendArtPrinting / legendArtOptions
    │   ├── match.ts          Catalog types, buildCatalogIndex, matchCard, checkDeckList
    │   ├── legality.ts       banned cards: bannedCardNames, isDeckIllegal, isBannedMatch
    │   ├── build.ts          the deckbuilder's rules: buildCandidates (only cards of the
    │   │                     legend's domains, set by set), groupBySet, roomFor / mainRoom,
    │   │                     add / remove / move, setCardArt,
    │   │                     filterCards (name, type, tags, card text), deckStats,
    │   │                     deckBuildIssues (notes, never blockers), dropOffLegend
    │   ├── deckFromCode.ts   deckListFromCode (sort by type, unknown → unsorted),
    │   │                     resortUnsorted, deckCodeFromList
    │   └── __fixtures__/     catalog-kennen.json (real catalog rows for the Kennen deck)
    ├── matches/
    │   ├── timeline.ts       netPoints, scoreSeries, pointShare, toPointEvents / isPointEvent
    │   └── notes.ts          NOTE_MAX, normalizeNote (trimmed; blank → null)
    ├── types/
    │   ├── match.ts          Player, PlayerId, Game, Match, PointEvent, ScoringAction
    │   ├── deck.ts           CardRef, DeckList, DeckImportSource, DeckSnapshot
    │   └── profile.ts        Profile
    └── db/database.types.ts  generated Supabase types (never hand-edit)

When adding:

- Types → `src/types/<thing>.ts`, re-export from `src/index.ts`
- Deck parsers / decoders → `src/decks/`. Deck codes go through
  `decks/deckCode.ts` only; the proof test (`catalog/deckFromCode.test.ts`)
  checks that `kennen.code.txt` and `kennen.txt` resolve to the same deck.
- Schemas → `src/schemas/<thing>.ts` (folder doesn't exist yet; create when needed)

## The deck model

A Riftbound decklist is a `DeckList`, by section: `legend`, `champion`,
`main`, `battlefields`, `runes`, `sideboard`, `additionalLegends`.

- **`main` excludes the chosen-champion copy**, matching the text export: a
  legal list is 39 in `main` + 1 `champion` = the 40-card main deck. Anything
  that counts or shows the main deck adds the champion back — use
  `sectionTotals`, never re-derive 40/12/3.
- **Size checks are warnings, never errors.** Imports never check the
  **sideboard** (10, Tournament Rules since 2026-07-24). In the builder, adding
  stops at every limit (`roomFor`, `mainRoom`).
- `CardRef.code` is null for text imports; later it holds the full printing
  code including the variant suffix (e.g. `SFD-149a`).
- **`unsorted`** (optional; older lists have none) holds deck-code printings
  the card catalog didn't know at import, so their section couldn't be told —
  named by their code. `resortUnsorted` moves them into place for display
  once the catalog knows the code; the text format writes them under
  `Unsorted:` and the parser reads the codes back, so editing keeps them.
- `additionalLegends` are **Neeko's** three extra legends (Neeko - Blending
  In: "choose 3 different legends in addition to your starting legend").
  Deck codes carry them; the text format lists them as extra `Legend:` lines,
  which the parser takes without a warning when the deck plays Neeko.
  `legendRuleIssue` (`decks/neeko.ts`) says what's off: Neeko without exactly
  three, extra legends without Neeko (Neeko in the sideboard allows them), or
  two legends sharing a name. A note, never a blocker.
- **Banned cards** (`catalog/legality.ts`): `bannedCardNames` /
  `isDeckIllegal` check every section against `CatalogIndex.bannedCardIds` —
  the catalog's `bans` (`card_bans`), Standard only, in effect as of the day
  the index is built (`buildCatalogIndex(catalog, today?)`). A deck with any
  banned card is illegal; counts never are.
- Parser diagnostics carry a 1-based `line` (null for deck-level checks) and a
  `section`, so a UI can show each one where it belongs. Errors mean a line
  was dropped; warnings mean it was kept as written.

## Testing

Vitest, in this package only: `pnpm core test` (or `pnpm test` from the root,
which runs every package's `test` script). Test files sit next to the code as
`*.test.ts`. Fixtures load as text via Vite's `?raw` import
(`import text from './__fixtures__/kennen.txt?raw'`, typed by
`__fixtures__/fixtures.d.ts`), so core needs no `@types/node`. Test files are
type-checked by `pnpm typecheck` like everything else.

## Conventions

- **Dates as ISO 8601 strings**, not `Date` objects. Easier to serialize.
- **IDs as strings** (typically UUIDs for entities). PlayerId is a literal
  union (`'p1' | 'p2'`) because it represents a slot within a match, not a
  globally-unique entity.
- **No default exports** for types. Use named exports only.
- **No barrel re-exports from subfolders.** Re-export at `src/index.ts`
  explicitly for visibility.

## Forward-compatible fields

Several types include fields with no current consumer:

- `Player.userId` — Supabase user ID once auth lands
- `Player.deck` — DeckSnapshot for the deck p1 chose in setup; only its
  `versionId` is persisted (`matches.deck_version_id`). Never set for p2: a
  shared deck is read through `match_opponent`
- `Match.hostUserId` / `guestUserIds` — unused; match mode links two matches
  on the server instead (`Match.room`, `src/matches/room.ts`)
- `Match.tags` — for match history features (`Match.notes` is in use: the
  round note, with `Game.notes` per game — see `src/matches/notes.ts`)

These are intentional. Don't remove them or treat them as dead code.

## Why no build step

The package's `package.json` has `"main": "./src/index.ts"` — consumers
import TypeScript directly. Metro and Next.js both compile TS natively.

Don't add a build step (no `tsc -b`, no `tsup`, no bundling) unless the
package is being published to npm. Internal monorepo consumption doesn't
need one.

## What the package does not do yet

- No Zod schemas (runtime checks so far are hand-written: `isDeckList`)
- No Riftmana import, no win-rate utilities

These are on the roadmap. Stubs and placeholders should be avoided — add real
implementations when they're needed.
