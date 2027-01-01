# @riftlog/mobile

Expo SDK 58 app (React Native 0.88, iOS 16.4 or newer), Expo Router file-based routing, React 19, NativeWind v4
for styling, TypeScript strict.

Parent conventions in `../../CLAUDE.md` (pnpm-only, Riot policy, etc.) apply.

## Project structure

- `app/` — Expo Router routes. Each file is a screen.
  - `_layout.tsx` — root layout: `AuthProvider` > `ProfileProvider` >
    `MatchProvider` > `Stack` (with the onboarding guard, see below)
  - `(tabs)/_layout.tsx` — tab navigator: **Home · History · Decks ·
    Profile**. Home first (the app opens on it), then by how often they're
    used. One kind of thing per tab: decks are content, so they have their
    own tab; Profile is you and your settings, kept a tab (not a header
    avatar) so settings are in plain sight. The bar is our own
    (`components/tabBar.tsx`, passed as `tabBar`): a rounded bar floating
    just above the bottom edge, a soft accent pill behind the active tab
    that glides to the next on a tap (Reanimated spring), that tab's icon
    popping (1.18× and back), a light haptic on press. **No screen
    transition between tabs:** `animation: 'fade'` was tried and flashed
    bright between the dark screens — don't bring it back. During a
    match it's hidden on Home only (the board); on any other tab it stays,
    or there'd be no way back.
  - `(tabs)/index.tsx` — Home; also hosts the whole match flow by `phase`
  - `(tabs)/history.tsx` — match history (account-gated)
  - `(tabs)/decks.tsx` — your decks: the title row carries Select and
    Import (as History's carries Select), then search + sort, rows with
    swipe / multi-select delete (account-gated)
  - `(tabs)/profile.tsx` — you and your settings: an identity card, then
    three sections, each one card of the same rows (`Section` / `Row` in the
    file: a round lead, label, value or control, chevron) and **no hint
    text under them** — a page of grey footnotes read as clutter and
    "AI-ish" (owner, 2026-11-10). **Playing**: Default deck (its legend's
    face as the lead; opens the `DeckPicker` sheet), **Scoring mode** (opens
    `components/scoringSheet.tsx`: the two boards as preview cards, see
    below), Legend art. **Riftlog**: Send feedback, the
    feedback inbox (admins), Support Riftlog (opens riftlog.net/support, on
    Android `/support/app`: no way to pay there, Google Play's rule),
    Privacy policy (`/privacy`, on Android `/privacy/app`, without the site's
    menu for the same reason; Google wants it linked in the app).
    **Account → Sign out / Delete account** (one destructive confirm; an
    Apple account then confirms with Apple once more — `appleAuthorizationCode`
    → `revokeAppleSignIn` → the `revoke-apple` function — with "Delete
    anyway" if Apple can't be reached; then the `delete_my_account` RPC and
    a local sign-out)), Riot's statements at
    the bottom (account-gated).
  - `legend-art.tsx` — which art **replaces a legend's standard art**:
    "Prefer overnumbered art", a per-legend pick (a grid of every legend;
    tap for its printings, "Automatic" to undo), and "Use in decklists"
    (on by default). Saved on the profile (`profiles.legend_art`,
    `setLegendArt`). Core's `legendArtPrinting` applies it only where the
    deck's printing is the standard one — a deck with a special printing
    (overnumbered / signed / alt art / promo, from a deck code) keeps it; a
    text import always gets the standard art, which is why this exists.
    Used by `cardArt.tsx` everywhere: backdrops and portraits always,
    decklists (`CardArt`) and the **card sheet** unless "Use in decklists"
    is off — the sheet resolves the printing itself so its art *and* its
    number / set / artist match what the decklist showed (tapping a legend
    must not jump back to the standard art). `asPrinted` shows a printing
    exactly (the picker, the sheet). Deck codes never change. Sign
    out is a row in Account, not an icon by your name, so a stray tap
    can't reach it.
  - `login.tsx` / `verify-otp.tsx` — modal auth routes (sign-in carries
    the "RIFTLOG" lettering beside its ✕, over a plain "Sign in")
  - **First-launch intro** — `components/firstLaunchIntro.tsx`, an overlay
    in `_layout.tsx` (not a route): a welcome page (the app icon — read from
    `assets/images/icon.png`, so a new icon shows up there by itself — then
    "Welcome to" over the lettering (`components/wordmark.tsx`), what
    Riftlog is, its three main features, and a thank-you), three pages each
    showing a real screen (Keep score, Log every match, Track your decks),
    "More to come" (Matchmode, Stats, Tags, Quick log — the website's
    roadmap in its order, without what this version has; keep the
    two in step — and a call for feedback), then Sign in
    with Home. Keep score has a Classic / Detailed switch that swaps the
    board shot — a preview only; the mode is chosen at sign-up and on
    Profile. The copy names no tabs (owner's call). "Next" / "Skip" and on
    the last page "Sign in" (opens `login`) / "Not now" (the signed-out
    Home). Shown once per device, only to a signed-out user; a signed-in
    user never sees it (an update marks it seen). The shots in
    `assets/images/intro/` are copies of the website's demo-mode
    screenshots (`apps/web/public/screenshots/*@2x.webp`) — refresh them
    from there when the screens change. To see it again in a dev build:
    `EXPO_PUBLIC_SHOW_INTRO=1 pnpm exec expo start --dev-client --clear`.
  - `onboarding.tsx` — first-login handle + display-name step (guarded),
    plus the scoring choice (saved right after `complete_onboarding`,
    non-fatal)
  - `decks/import.tsx` — paste-a-decklist import (modal)
  - `decks/build.tsx` — the deckbuilder, for new decks (Decks → New) and
    saved ones ("Edit" on the deck screen); see "Deckbuilder" below
  - `decks/guide.tsx` — a deck's sideboard guide
  - `decks/[id].tsx` — one saved deck, read-only
  - `feedback.tsx` — the feedback inbox (feedback admins only)
- `components/` — reusable UI components; deck UI lives in `components/deck/`
- `contexts/` — React context providers (`authContext`, `profileContext`,
  `matchContext`)
- `hooks/` — shared hooks that aren't components (`useScreenIntro`)
- `assets/` — icons, splash images. The app icon, Android adaptive layers,
  splash mark, web favicon and `wordmark.png` (the lettering, for the
  intro and sign-in) are **generated** from the owner's art (`apps/web/assets/brand/`: the creature
  icon and the "RIFTLOG" lettering) by `pnpm --filter @riftlog/web icons`
  (`apps/web/scripts/generate-icons.mjs`) — regenerate rather than editing
  the PNGs. A new icon or splash needs a new native build to show on a
  device (`expo prebuild --platform ios --no-install`, then build).

## Styling

NativeWind v4. Tailwind classes via `className`.

- `tailwind.config.js` defines content paths (`./app/**`, `./components/**`)
  and includes the NativeWind preset.
- `global.css` at `app/global.css` has the three Tailwind directives.
- Imported once in `app/_layout.tsx`.
- Don't add `StyleSheet.create(...)` — use NativeWind classes.
- **No explanatory paragraphs.** A label and a control say it; helper text
  under them read as "AI text" and put the owner off (2026-12-24).
- **No inline hex.** Never use arbitrary values like `bg-[#7A1F2B]`. Every
  color comes from a token below. If you need a color that isn't a token,
  add it to `tailwind.config.js` first.
- **A rem is 14pt on native, not 16.** Size classes are smaller than their
  web names suggest (`w-20` = 70pt, not 80). Where a size must match a
  number in code — a swipe distance, a measured offset — set it as a style
  from that constant, not as a class (the swipe-to-delete strip bug).

### Design tokens — Archive Periwinkle

The palette lives in `tailwind.config.js`. Token names match the design
system 1:1 so there's no translation step from design to code.

**Base & surface** (darkest → lightest):

- `bg-background` `#0D1B2A` — app background
- `bg-surface` `#18223A` — cards, panels
- `bg-elevated` `#222D47` — raised surfaces (modals, menus)
- `border-border` `#3E506E` — hairlines, dividers

**Accent** — periwinkle, the single brand accent:

- `bg-accent` / `text-accent` `#8B93D9` — primary accent (buttons, active states)
- `accent-strong` `#6D74C4` — pressed / emphasis
- `accent-soft` `#A6ADE6` — lighter accent (e.g. icons on dark)
- `accent-deep` `#14182B` — very dark periwinkle wash (subtle fills)
- Translucent accent fills use opacity, not a token: `bg-accent/15`.

**Text** — under the `ink` family (named `ink`, not `text`, to avoid the
`text-text-*` class collision):

- `text-ink-primary` `#E4E5F2` — primary text
- `text-ink-secondary` `#868FB0` — secondary / labels
- `text-ink-tertiary` `#5E6788` — muted / disabled

**Results** — `win` / `loss` / `draw`, four tokens each:

- `bg-win` `#22C55E` · `text-win-text` `#4ADE80` · `bg-win-tint` `#385041` · `bg-win-deep` `#052E13`
- `bg-loss` `#EF4444` · `text-loss-text` `#FB8181` · `bg-loss-tint` `#573D3D` · `bg-loss-deep` `#2A0606`
- `bg-draw` `#C6A864` · `text-draw-text` `#D8C290` · `bg-draw-tint` `#524D42` · `bg-draw-deep` `#2B2102`

Role of each result token:

- base (`bg-win`) — the colored left bar, badge fill, solid indicator
- `-text` (`text-win-text`) — result text on a dark background
- `-tint` (`bg-win-tint`) — muted row / cell highlight on surface
- `-deep` (`bg-win-deep`) — faint full-bleed background wash

**Scoring actions** — `conquer` (green), `hold` (gold), `special` (pink), each
with a dark `-tint` for the button fill:

How a point was taken, on the play board. A separate family from win/loss/draw
on purpose — those describe a *result*, these describe an *action*, and mixing
them would make either impossible to restyle alone.

**Deck changes** — `added` (green) and `cut` (red), each with a dark `-tint`
for the count badge, used only by "Show changes" in the decklist. Their own
family: a deck edit isn't a result or a scoring action.

**Chosen champion** — `chosen` (gold) and `chosen-tint`: the gold frame on
the chosen champion's art in the decklist (list and gallery) plus its gold
"CC" chip (the players' short form; read as "Chosen champion" by screen readers) (`CardRow` / `CardGrid` `chosen`, `CardArt` `chosen`). Its own
token: gold elsewhere means a draw (result) or a hold (scoring action).

**Domains** — `domain-{fury,calm,mind,body,chaos,order}` (base) and
`domain-*-tint` (dark chip fill), for deck views: domain chips and the rune
proportion bar. An identity family, separate from results and scoring actions.

- fury `#E5484D` / `#3A1A1D` · calm `#3FB27F` / `#15332A` · mind `#4C8DEB` / `#172A45`
- body `#E8883A` / `#3A2716` · chaos `#9D6CE6` / `#2A1D42` · order `#E6C35C` / `#3A3219`

NativeWind only compiles class names that appear literally in source, so
per-domain classes come from the `DOMAIN_CLASSES` map in
`components/deck/domain.tsx` — never build `bg-domain-${d}` at runtime. Chips
always show the domain's name, so color is never the only signal.

**"Active" is always the accent, never a result color.** The game in progress
(the board divider's pip) and a paused clock's control both use `accent` plus
its glow — the same periwinkle the Start-match CTA and the board's END pill
carry. Don't reach for `draw`'s gold or introduce a second highlight color:
result colors mean results.

**Shadows: prefer a plain RN style object over a NativeWind `shadow-*` class on
the play board.** NativeWind parses those classes at render time, and on this
stack (expo-router + NativeWind) that has been implicated in spurious
"Couldn't find a navigation context" errors — the board clock's capsule and the
paused-clock control both threw it until their shadows moved to style objects
(`CLOCK_SHADOW` / `ACCENT_GLOW` in `playField.tsx`, values mirroring the
tokens). The onboarding Continue button hit it too — its `shadow-accent-btn`
was toggled on as the form became valid — and now uses `CTA_GLOW`. The
`shadow-accent-*` classes elsewhere are fine as they are; if a new one starts
throwing, this is the first thing to try. Note the stack trace can point at an
unrelated hook (it blamed `useSafeAreaInsets`); the Metro log's code frame
names the real element. See
https://github.com/expo/expo/issues/38423.

**Icons take token classes, not hex.** `components/icon.tsx` is Feather wrapped
with NativeWind's `cssInterop`, so `<Icon name="user" className="text-ink-tertiary" />`
routes the class's color into Feather's `color` prop. Use it for new icons
instead of mirroring a token as a hex constant. Likewise a `TextInput`'s
placeholder color comes from the **`placeholder:` variant** in its `className`
(`placeholder:text-ink-tertiary`), not `placeholderTextColor`. Note:
`placeholderClassName` type-checks but does nothing at runtime in NativeWind v4.
(Older screens still use the hex-constant pattern; migrate them opportunistically.)

**Section headings are sentence case, never all caps.** Use
`font-display text-base text-ink-secondary` (16px) for sub-headings and field
labels ("My decks", "Main deck", "Deck name") — at least as large as the
15px header actions beside them ("Select", "Import deck"). The old
`text-xs uppercase tracking-wider` label style was retired as hard to read.

**One avatar.** `components/avatar.tsx` is the only avatar in the app — profile,
onboarding, and later match mode and friend lists: a `user` silhouette in a
`bg-surface` circle, sized by a `size` prop. There are **no profile pictures**
anywhere (none stored, none read from the identity provider), so it has no
image prop on purpose. Don't add one.

**One place for card art.** Every card on every deck surface renders through
`components/deck/cardRow.tsx` (list), `components/deck/cardGrid.tsx`
(gallery), the deck header or the card sheet → `components/deck/cardArt.tsx`,
the single spot art is decided. Don't render card images anywhere else.
Deck cards (the Decks tab's rows and the deck field of `DeckPicker` —
Home's "Your deck", Profile's "Default deck", match setup's "Your deck") show their
legend's art as a backdrop — `CardBackdrop`, also in `cardArt.tsx`: the art
on the right ~70%, fading into the card's fill (`fill` = surface / elevated,
so a selected row has no seam), the date on a dark pill so it reads over any
art. Flag off → no backdrop, the old look. Pressing one lays
`components/pressOverlay.tsx` (a dark layer) over the whole card, art
included — a background change would hide under the art, and swipe rows
can't use opacity (the red delete action is behind them); the picker field
is a `TouchableOpacity`, which dims everything already. **The crop is worked out
from each legend's face**: `lib/legendArtFocus.json` holds the face's true
centre and height per printing (`x`, `y`, `h`, fractions of the image; every
one checked by eye), and `artRect` in `cardArt.tsx` places that face in any
box — a `FacePlace` says where and how large (`IN_ROW`, `IN_PORTRAIT`, and
the banner's, intro's and board's own). Never reuse one box's crop in a box
of another shape: that's what cut faces off in the match-start banner. The
file comes from `pnpm catalog:legend-focus` (face detection); misses —
most overnumbered art — are placed by hand in
`lib/legendArtFocus.manual.json`, which wins, and a signed or promo copy
uses its plain code's entry. Check new ones on the `--sheet` contact sheet.
The frame stays out via `FRAME_X` / `FRAME_Y`, the domain icons via
`ICON_COLUMN` where the face allows it.

- **Matching** (`@riftlog/core` `matchCard`, via `hooks/useCardMatch.ts`): by
  `card.code` when present, else by normalized name to the card's base
  printing (`pickBasePrinting`, the same rule the importer uses). Nothing is
  written back to stored decks.
- **The catalog** (`contexts/catalogContext.tsx` + `lib/catalog.ts`): cached
  as one JSON file (`expo-file-system`, `Documents/catalog/catalog.json`) with
  its version. On launch and when a deck screen opens (throttled to 5 min) the
  app reads `catalog_meta.version` and refetches the whole catalog only if it
  moved. No per-card requests. Offline or before the first download, decks
  show as written (no types, no art, no flags).
- **Images** go through `lib/cardImage.ts`, which returns URLs to try in
  order (`CardImage` moves to the next on error): our bucket first — the
  240 px `cards/small/` copy for views up to 240 px, else the full copy —
  then Riot's CDN sized to the view, then the plain `image_url`. The bucket
  can't resize on request, so rows must use the small copy. Battlefields are
  drawn landscape (`orientation`).
- **Domain icons** are Riot's official ones, bundled in `assets/domains/`
  (`DomainIcon` / `DomainIcons` in `components/deck/domain.tsx`). Chips show
  icon + name, in deck views and the card sheet alike.
- **Rune symbols** are Riot's rune glyphs (colored circles), rendered from
  their SVGs to PNGs in `assets/runes/` (no SVG renderer in the app), plus the
  rainbow "any rune" (cropped tighter). `RuneIcon` draws one domain's rune, a
  **dual rune** (two domains: the circle split down the middle, half from
  each) or the rainbow; `InlineRune` is the in-text version. Card text draws
  `:rb_rune_<domain>:` / `:rb_rune_rainbow:` as these symbols, with spoken
  labels (each glyph has its own shape, so color isn't the only signal).
  `:rb_might:` is Riot's might glyph (`assets/icons/might.png`, rendered
  white from its SVG; `MightIcon` in `cardText.tsx`), also beside the card
  sheet's Might value.
- **Keyword badges** (`KeywordBadge` in `components/deck/cardText.tsx`):
  `[Tank]`, `[Ganking]` … render as slanted uppercase badges in the printed
  cards' four colors (`keyword-{teal,pink,lime,gray}` tokens; lime takes dark
  text). The keyword → color map is `KEYWORD_GROUP`; a keyword not in it is
  gray, so add new ones there when a set brings them.
- **"Choose one —" options are bullets** (`splitOptions` in
  `cardText.tsx`): every line after the first line ending in "—" is drawn as
  a bullet with a hanging indent. The sources mark these as lists (Riftcodex
  `<li>`, Riot "- "), but the importer stores them as plain lines; in all 17
  such cards today the options run to the end of the text.
- **The card sheet is a centered popup** (`components/deck/cardSheet.tsx`, a
  transparent fade `Modal` over `bg-background/80`; ✕ or a tap outside
  closes it), laid out after Piltover Archive's: art, name, chips (supertype
  + type, rarity, domains, then the card's `tags`), an Energy · Power · Might
  row (Power = one rune per point, dual for two-domain cards, rainbow with no
  domain; a gear's might reads "+3", it's a bonus), "Card text", and a "Card
  information" box (number, set, printing flags, artist). No prices.
- **Rarity gems** (Riot's, `assets/rarity/`, `components/deck/rarity.tsx`)
  sit in the sheet's rarity chip; "Promo" has none. The
  catalog cache has a format number (`CACHE_FORMAT` in `lib/catalog.ts`):
  bump it when the fetched columns change, so old caches refetch once.
- **Foil** (`components/deck/foil.tsx`, as on Piltover Archive): Rare, Epic
  and Showcase printings get a rainbow sheen over their art only where you
  look at the card itself — the card sheet, and the decklist's gallery tiles
  (`CardArt`'s `foil`; tiles default to off, so pickers like the legend grid
  stay plain) — a `foil`-token gradient three
  times the card's size, `mixBlendMode: 'color-dodge'` at 60%, sliding across
  and back (Reanimated, 3 s each way; still with Reduce Motion). No new
  dependency: blend modes are built into React Native's New Architecture, and the
  card frame sets `isolation: 'isolate'` so the blend stays inside the card.
- **Art ships in every build**, store builds included (owner, 2026-11-07;
  the `CARD_ART` build flag that kept it out of `production` is gone). A
  card the catalog can't match still gets the named placeholder (rows stay
  text-only); types, text and flags always show.
- **The Legal Jibber Jabber statement appears once, at the bottom of the
  profile page** (`components/riotDisclaimer.tsx`: the fan-made disclaimer
  and the Legal Jibber Jabber statement, verbatim). Small and unobtrusive, but
  visible without opening anything, and always shown. Nowhere else in the app — not on deck screens, the card sheet or
  the import preview.
- **Banned cards and illegal decks** (Riot's Standard ban list, the
  catalog's `card_bans`; core `bannedCardNames`): a banned card gets a red
  "Banned" pill (`components/deck/legality.tsx`) — at the end of its row
  (after CC, so the pills line up), top-right on
  its gallery tile, under the legend / champion in the header. A deck with
  one gets "Illegal": a badge in the deck view's header (no names — the
  cards carry their own pills), and
  as a chip beside the domains on its Decks row and in the `DeckPicker`
  (rows and field). Match setup warns under "Your deck" when the chosen
  deck is illegal; it doesn't block Start (casual games are fine). Their own
  `banned` tokens — not `loss` or `cut`. No catalog yet → nothing is called
  illegal.
- **Additional legends (Neeko)** are drawn as a row of card tiles (no
  count badge) in both layouts, as Piltover Archive shows them, under the
  domain chips; the section also appears when the deck plays Neeko but has
  fewer than three, with a note (core `legendRuleIssue`) on what's off.
- **Flags, never color alone:** a card not in the catalog, a code that's a
  different card than its name, or a card of the wrong type for its section
  gets an icon + words on its row ("Not in the card catalog", "Unit in this
  section") or a "Check" badge on its tile, and the deck gets a summary line.
  Sections still come from the text export's headers; there's no "Unsorted"
  section.
- **Card art in the app is rendered here only**; the website shows it in pre-rendered screenshots and clips (allowed since 2026-11-05), never by loading images itself.

**Colorblind-safe rule (non-negotiable):** result color is NEVER the only
signal. Every win/loss/draw indicator pairs the color with (a) a `W`/`L`/`D`
letter badge and (b) a colored left bar. Don't convey result by color alone.

## Animation

Animations use **React Native Reanimated 4** (`react-native-reanimated`
~4.7.1) with `react-native-worklets` (0.13.3). Both already ship as deps with
the Expo template — there is nothing to install.

- **Don't touch `babel.config.js` for Reanimated.** `babel-preset-expo`
  auto-configures the worklets Babel plugin. Manually adding
  `react-native-worklets/plugin` on top of the preset can double-transform
  worklets and break them.
- Reanimated 4 requires the **New Architecture (Fabric)**, the only
  one there is since SDK 55.
- Reanimated is a **native module**: if animations don't run after you add
  them, clear the Metro cache (`pnpm mobile start --clear`) and rebuild the
  dev client — a JS reload isn't enough.
- Prefer Reanimated over the legacy `Animated` API and over layout hacks.
  Use `useSharedValue` / `useAnimatedStyle` / `withTiming` / `withSpring`
  and `Animated.View`.

### Screen entrance

Every tab shares one entrance: elements fade in while rising ~10px, each
starting `STAGGER_MS` after the last, so the screen assembles top-to-bottom
instead of appearing at once (the design's `.scr` / scrIn). It lives in
`hooks/useScreenIntro.ts` — `useRise` (boxes), `useFade` (hairlines, which read
as sliding if they move), and `playIntro(values)`, where array order is the
stagger order.

Call `playIntro` from the screen's `useFocusEffect` so it **replays on every
focus**, not just mount. Each screen declares its own `useSharedValue(0)` per
element rather than the hook allocating them — the count differs per screen and
allocating in a loop would break the rules of hooks. Don't re-inline the timing
constants into a screen; three divergent copies is what prompted extracting
them.

To re-pin SDK-compatible versions (idempotent, safe to run):

pnpm --filter @riftlog/mobile exec expo install react-native-reanimated react-native-worklets

## Match state

Global state lives in `contexts/matchContext.tsx`. The `MatchProvider` is
mounted at the root in `app/_layout.tsx` so all screens can use `useMatch()`.

The current API:

```typescript
const {
  match, // Match | null
  gameStarted, // derived: match !== null && !match.endedAt
  currentGame, // derived: match.games[match.currentGameIndex]
  phase, // derived: 'idle' | 'playing' | 'between-games' | 'over'
  startMatch, // (config: MatchConfig) => void — format (Bo1/Bo3) + player names from setup
  resumeMatch, // (match: Match) => void — rehydrate an interrupted match on launch (MatchSync)
  endMatch, // () => void — discards the active match (completed-match write already happened)
  endGame, // (result: GameResult) => void — freeze current game, resolve match
  advanceGame, // () => void — start the next game of a Bo3 (after between-games)
  pauseClock, // () => void — stop the timed-match clock (no-op if untimed)
  resumeClock, // () => void — resume it, banking the pause
  incrementScore, // (playerId: 'p1' | 'p2') => void
  decrementScore, // (playerId: 'p1' | 'p2') => void
  setScore, // (playerId: 'p1' | 'p2', value: number) => void
} = useMatch();
```

`GameResult` is `PlayerId | 'draw'` (exported from `matchContext`): the result a
player declares when ending a game. `endGame` freezes the current `Game`
(`scoresAtEnd` / `winnerId` / `endedAt`), increments the winner's `gameWins`,
and resolves the match, setting `Match.winnerId` / `endedAt`. When a Bo3 isn't
yet decided the match sits in the `between-games` phase until `advanceGame`
starts the next game.

A Bo3 settles on any of three conditions — all in `endGame`:

- a player reaches **two game wins**;
- the **third game** is played (the `bestOf` cap; without it, draws would let
  `advanceGame` run into game 4, 5, 6…);
- a game is **drawn while someone leads** — a draw can't be replayed and yields
  no win, so 1–0 followed by a drawn game 2 is a match win for whoever took
  game 1, with no game 3. Level standings (an opening draw, or 1–1) still have
  something to decide, so they play on to the cap and settle as a match draw if
  still level.

A settled Bo3 can therefore have fewer than three games; nothing downstream
(overview, history, persistence) assumes a fixed count — they all map over
`match.games`.

**Pre-match setup** (`components/matchSetup.tsx`) is a **bottom sheet as tall
as its content**, in a transparent `Modal` (so it covers the tab bar too; it
has its own `GestureHandlerRootView`). It slides up on open, and drag the
handle down, tap outside or ✕ to close. Two layers: the outer takes the
slide and the drag, the inner is the sheet. The custom wheels sit in a
`Reveal` that animates its own height (0 ↔ measured), so the sheet slides up
and down with them frame by frame (a layout transition on the sheet wasn't
visibly smooth). It's capped below the status bar and its content scrolls
past that. (A native page sheet is always
full height on iPhone — it left empty space under short content.) Built around
the **matchup**: two legend portraits side by side — **you left (p1), the
opponent right**, "VS" between — each a `LegendPortrait` (the legend's art,
cropped on its face) you tap to choose, with the two name fields under them.
Below: **Your deck** (signed in, optional), **Format** (Best of 1 / 3) and
**Clock** (Off / 30 min / 60 min / Custom, which opens the wheels) as rows of
equal buttons, and **Start pinned at the bottom**, so it's always in reach.
Everything goes to `startMatch` as a `MatchConfig`; blank names fall back to
"You"/"Opponent", and signed in your name starts as your **display name**.
The two slots are **not interchangeable**: `p1` is always the device owner
and `p2` the opponent (see the p1-perspective rule below).

- **Your deck** (`components/deck/deckPicker.tsx`, "No deck" first — a field
  that opens a full-height page sheet of large deck rows, with search and a
  "Legend" filter once your decks span 2+ legends) pre-selects your **default
  deck** (`profiles.default_deck_id`) → `MatchConfig.deck` →
  `players[0].deck`. The picker's rows show each deck's legend art
  (`CardBackdrop`; fill stays `bg-surface`, selection is the accent border +
  check, a press is the overlay). On save only its `versionId` is written
  (`matches.deck_version_id`); History reads it back through `matches →
  deck_versions → decks` (current name, archived flag). With a deck chosen,
  your portrait shows its legend ("From Rivon"); "Clear" beside the label
  drops the deck.
- **Their legend (required — under internal testing):** the opponent
  portrait opens `LegendSheet` (`components/match/legendPicker.tsx`: every
  catalog legend as a searchable art grid, one tap picks). Start stays off —
  "Choose their legend first" — until one is picked, except with no catalog
  to pick from (first launch offline), so a match can always start.
- **Your legend:** your portrait always opens the same sheet, with
  `optional` ("Clear") — for a deck not uploaded yet, or a guest. Picking a
  legend other than your deck's drops the deck, so what's saved is what you
  picked; with a deck and no other pick, the deck's legend is used.
- Both are stored as `Player.legend` (a `CardRef`) inside `matches.players`
  — no migration; older matches simply have none.
- Start uses `CTA_GLOW`, not `shadow-accent-btn`: the button enables
  mid-form, and toggling that class throws "Couldn't find a navigation
  context".

- **No ScrollView inside a `Pressable`:** on iOS it can't scroll while the
  touchable around it holds the touch. The custom-clock wheels sat in the
  tap-to-dismiss-keyboard `Pressable` and were stuck; they're now outside it.

Still deferred: the track-turns control. See the match flow before extending
it.

**Match rows show your legend.** History's rows draw your
legend as the row's backdrop — the same `CardBackdrop` as the deck cards, so
every legend's face comes out the same size — **untinted**: the result
already shows in the bar, the letter and the score color, and tinting every
row's art too was clutter (an earlier `mixBlendMode` tint also rendered every
row offscreen each frame and made expanding lag), with the title +
meta line and the score on soft dark pills. The legend is the one stored on
p1 with the match; for matches saved before that, the deck version played
(`fetchHistoryPage` selects just `list->legend`, no backfill), shown in the
**printing the deck uses now** when it's the same card (`yourLegendFor` in
`lib/historyView.ts` — older versions from text import name only the card).
The opponent's legend is stored but not shown in the row; the title is just
their name ("vs Opponent" when blank). Only your own matches are ever read
back — never aggregated across users (Riot policy). History's `FlatList`
**draws 20 rows first** and the rest ahead of the scroll (see "Long
histories"): rows created right as they scroll in, each with art and, back
then, its own `FadeInDown` entrance, made scrolling stutter. Rows have **no entrance animation** of their own; the
list fades in as a whole with the screen intro.
`HistoryRow` is `React.memo` (callbacks from History are stable), so a
selection change — which re-renders the list via `extraData` — redraws only
the rows it affects. Rows with a press overlay build their content **outside** the
`Pressable` children function (`const content = …`), so a press redraws only
the overlay, not the art. **Don't wrap `CardBackdrop` (or other components
rendered inside a `Pressable`) in `React.memo`:** NativeWind's css-interop
then throws "Component is not a function (it is Object)" and the app
renders a blank white screen.

**Every backdrop fades the same way.** The art always covers the whole
backdrop box (frame kept out), and the fade into the card's fill
(`FocusedArt`'s `edgeFade`, stops `FADE_STOPS`) runs across the box — one
ratio for every legend. Legends whose face fills their card (Vex - Gloomist
UNL-193, Kennen VEN-197) have crops in `lib/legendArtFocus.manual.json`
wider than the art (`w` > 1) to shrink the face; a backdrop zooms those in
until the art covers the box, so their faces come out somewhat larger.
That's deliberate: letting their art come out narrower (starting partway
into the box) was tried and read as cut off — the owner wants the same
fade for all. Setup portraits and banners use the crops as they are.

### Timed mode

`Match.timeLimitSeconds` (null = untimed) is the **only** timed-mode state.
There is no ticking value in context, no paused flag, nothing on `Game`:

- One clock covers the whole match and keeps running through the between-games
  break in a Bo3 (sideboarding is on the clock); only the board's pause control
  stops it.
- Remaining time is **derived from wall-clock** in `lib/clock.ts`
  (`limit - (now - game 1 startedAt)`), so it can't drift and needs no
  restoring after a background/reload/outbox resume. Don't add a stored
  countdown or a per-second reducer.
- At zero it keeps counting **into overtime** (`+mm:ss`, loss-colored, with
  the word "Overtime"). Nothing auto-ends — same rule as scoring.
- `components/matchClock.tsx` renders it and returns `null` when untimed, so
  it can be dropped in unconditionally. **Plain digits, no box** (the old
  sideways capsule looked bad): on the board each player has their own
  upright clock beside the pause button. States (`clockState`): normal,
  yellow from half the time (`clock-half`), orange from a third
  (`clock-third`), red in overtime, and paused (accent, with the word).
- **The clock can be paused**, so it is *not* purely wall-clock derived any
  more: `Match.clockPausedAt` + `clockPausedMs` bank the pauses and
  `runningMs()` subtracts them. Still nothing ticks — a paused clock is a
  steady derived value, and `MatchClock` stops its own timer while paused.
  The finished match persists the total (`totalPausedMs` →
  `matches.clock_paused_ms`), and History's "played" subtracts it.
- **`MatchClock` reads `Date.now()` at render time and opts out of the React
  Compiler (`'use no memo'`).** Two bugs taught this: (1) rendering with the
  last tick's stored timestamp made the countdown jump UP by the pause length
  on resume (the pause is banked immediately, the stale timestamp predates it);
  (2) with `experiments.reactCompiler` on, reading `Date.now()` in render got
  memoized on `match` alone and froze the clock. The tick (`useTick`) only
  triggers re-renders. Any other component that reads the clock during render
  needs the same opt-out.

### Board layout

The two halves are separated by a **line, not a bar** — no format label, no
game counter, nothing taking board space from either player:

- `components/boardDivider.tsx` draws the line. It **takes no height** (a
  0-height wrapper in `playField.tsx`, drawn over the seam): the halves and
  their legend art meet exactly at the line — as a plain row it left a ~16pt
  band of background between the two arts. For a Bo3 the series cells sit
  *inline* with it (line → cells → line) with **no gaps**, so the run reads as
  one connected honeycomb chain rather than dots on a rule. Cells are hexagons
  built from plain Views — a body rectangle plus a border-trick triangle at each
  end, with a smaller fill hexagon centered over an outline one to fake a
  stroke. There's no polygon primitive in RN and `react-native-svg` isn't a
  dependency; adding it would force a dev-client rebuild for one shape.
- Cell states: the game being played is `accent` filled with an `accent-soft`
  outline and a slow glow (2.2s breath, shadow opacity 0.45→0.95); decided games
  are solid ink; games not yet reached are hollow outlines, so the comb is
  visible from the start and fills in as the round is played.
- **The line is also the clock** (`TimeArm`): on a timed match it drains
  from the edges toward the middle, in the clock's colors (yellow at half,
  orange at a third, red in overtime).
- The controls float in an absolutely positioned `box-none` strip on the
  divider: a round exit `✕` on the right and, on a timed match, a round
  pause / play on the left, next to the clocks it acts on (filled with the
  accent while paused). Nothing else belongs here — the pass-turn control
  is still deferred.
- **Screen on, and landscape on the board only** (`hooks/useInGameScreen.ts`,
  called from the match flow in `(tabs)/index.tsx`). The screen is kept awake
  (`expo-keep-awake`) while a game or the between-games break is up. The app
  is portrait everywhere (`initialOrientation` in app.json) except those two
  match screens, which unlock rotation (`expo-screen-orientation`); it re-locks
  once the match is over. Never unlock it for menus. The between-games screen
  puts the banner left and the rest right in landscape, with its two clocks
  in opposite corners. In landscape the players sit at the long sides: each half keeps the
  numeral over its buttons (the numeral shrinks to 80px to fit), the name sits
  in one corner and **each player gets their own clock** in the other corner
  (END under yours). Both halves use the wider side safe-area inset so they
  stay mirror images, clear of the notch. Layout reads `useWindowDimensions`
  (`width > height`), not the orientation API.
- **Each half shows its player's legend** behind it (`LegendBackground` in
  `components/trackingField.tsx`): only the card's picture, never its name
  bar or icons (`pictureOnly` in `artRect`), **clear, with no soft fades at
  the sides** (tried, and the owner preferred it without), under a 45% `background`
  layer and a vignette, turning with the half so it faces its player; the
  score and buttons stay the focus. **Sideways** each half is a wide, short
  strip, and art covering all of it was zoomed far past the image (blurry,
  face cut off): there the art is a panel on the player's own side (44% of
  the width, behind their name) fading toward the score over its last
  quarter — a face near the art's edge (Akali VEN-189) sits there. The player's name
  is larger and bold on a soft pill. **A take-back is quiet on purpose** — it's usually fixing a
  mis-tap: the numeral dips a little and tints toward `loss-text` for a
  moment (`scoringComponent.tsx`), with a soft haptic. (A red flash over
  the half plus a shake was tried and was too much.) At 0 a tap does
  nothing (and plays nothing).
- **Game-start intro** (`components/gameStartIntro.tsx`, over `PlayField`):
  a versus animation (covering the board from its first frame — set in an
  effect, the empty board flashed first) — both **legends** slide in from the sides (yours from
  the left) and meet at a slanted cut, like the match detail's banner; "VS"
  pops at the cut; each side's champion and player name settle in its
  bottom corner, and "Match start" / "Game 2" / "Game 3" plus the format sit
  at the top. A player with no legend gets their initial, large and faint.
  ~2.2s, tap to skip. Laid out a quarter turn (-90°,
  like the board clock) at the screen's landscape size (no turn when the phone
  is already landscape), so both players read
  it from the side and your side sits at your end. Turned, the names' bottom
  corners land at the screen's top and bottom, so they're inset by the
  larger safe-area inset (clear of the status bar and home indicator). It plays once per game id and
  only for a game that *just* started (no events, `startedAt` < 3s ago), so a
  restored match never replays it.
- History stores the configured limit and the total paused time; played time
  (excluding pauses) and the overtime flag are derived in `lib/historyView.ts`.
- Setup's Clock offers Off, two presets (30 / 60 min) and **Custom**, which
  opens `components/durationPicker.tsx` — minute/second wheels built from a
  snapping `ScrollView`, not a picker dependency. They open by height
  (`Reveal`), and the sheet scrolls to them if they'd open below the fold. A timed match at 00:00 can't
  start; the Start button disables and says so.

Conventions:

- **Classic is the default** (owner, 2026-12-24): playtesters mostly just
  pressed one button to count up, and the three scoring buttons confused
  them. "Classic" is the name on screen for the stored `simple`; new players
  (onboarding), guests and the intro start on it, Detailed is the opt-in. The
  database default is still `detailed`; onboarding writes the choice. A
  point makes the numeral swell and light up in the accent, and on Classic a
  ring spreads from the touch under a larger "+1".
- **Two scoring modes** (Profile → Scoring mode and onboarding,
  `profiles.scoring_mode`, core `ScoringMode`). Both places pick with
  `components/scoringChoice.tsx`: two cards side by side, each with a small
  board that plays itself (points go on to 8, then a new game; a "+1" rises
  from Conquer / Hold / Special in turn, or the right half lights up), so
  you see how a board scores before choosing it. Plain Views, decorative,
  still with Reduce Motion. The modes: **Detailed** is the
  conquer / hold / special board below; **Classic** (`simple`) is a plain counter — the
  player's **whole half is the button**: anything left of the middle takes a
  point back, anything right of it scores one (`SimpleBoard`, an absolute
  fill of the tracking field; name, END and the clock are drawn after it so
  they keep their taps). A large − and + icon either side of the numeral
  (no button shapes — the whole side is the target) say which side does
  what — bright (`ink-primary` / `accent-soft`) with a soft dark halo
  (`ICON_HALO`, a text shadow) so they hold up over any legend art; a held side tints faintly, and the "+1" rises from the spot touched
  (`locationX/Y` of the press). The numeral holds
  two digits' width so the marks don't shift at 10. (Tried first and dropped:
  a − and a wide + under the numeral looked odd; round − / + buttons beside
  it were redundant once the halves became the target.) The mode is fixed on the
  match when it starts (`MatchConfig.scoringMode` → `Match.scoringMode`,
  absent = detailed), so a profile that loads late can't swap the buttons
  mid-game; it isn't saved to Postgres. Simple points are recorded as
  `PointEvent`s with `action: null`.
- **A point is scored by saying HOW** (Detailed). Under the numeral sit three buttons —
  conquer / hold / special — and **tapping the numeral takes a point back**;
  there is no separate decrement control. Every change is **recorded** on the
  current game as a `PointEvent` (`Game.events`: ms since the game started,
  player, ±1, and `conquer`/`hold`/`special`, or null for a take-back), in the
  same update as the score so they can't drift (`changeScore` in
  `matchContext`). A take-back at 0 records nothing. `setScore` jumps a score
  without events and isn't used by the board — don't wire it to UI.
- **Between games** (`components/betweenGamesScreen.tsx`, a Bo3's break)
  is built from the match detail's pieces, so the break already looks like
  the record it becomes: the **versus banner** for the game just played (its
  loser dimmed, "Game 1 · Won" over that game's score; as tall as the rest
  of the screen leaves over, so there's no empty band), a **series tracker** (one slot per game: the W/L/D letter on
  its result tint — the game just played pops in — the next game outlined in
  the accent with a play mark, a game not reached yet a dashed outline; the
  standing beside them), the game's in-place note (signed in), then the
  glowing "Start game N" low in thumb reach and "End round" (with a
  confirm). In portrait both clocks sit in the flow — the rotated one above
  the banner, yours at the bottom — so nothing floats over the content.
- **Match complete** (`components/matchOverview.tsx`) is the third of the
  set: the versus banner full bleed under the status bar (a soft shade keeps
  the time readable), `large`, with "Victory" / "Defeat" / "Draw" over the
  final score (a Bo1's points, a Bo3's games); "Match complete · Best of N";
  the detail's **Games** card (`GameCard`, score graphs included — the
  in-memory games go through the same `toDetailGameVM` as saved rows); the
  notes; and **Done pinned at the bottom**.
- **Match detail** (`app/matches/[id].tsx`, `fetchMatch` →
  `lib/matchDetailView.ts` → `components/match/gameCard.tsx`): a **versus
  banner** (`components/match/versusBanner.tsx`, shared with between games),
  edge to edge — your legend on the left, theirs on the right,
  meeting at a slanted cut (the right box is `skewX`-ed to clip, the art
  inside skewed back upright — no mask needed); the side that lost is
  darkened (a draw darkens neither), and the result word, the score and
  both names run along the bottom. Deliberately unlike setup's portraits (no
  "You"/"Opponent" tags, no boxes): a finished match gets its own look.
  Format, date and clock follow as one quiet line. Below, one rhythm: section
  label, one grouped card. **Games** is a single card with a line per game
  (`gameCard.tsx`: "G n", scores, a bar, W/L/D), **Deck** a tappable card
  with your legend's art (`CardBackdrop`), the deck name with an "Older
  version" chip when edited since (a chip, not a sentence), the legend's
  name, and a chevron — the owner prefers this over an upright-card variant
  that was tried — **Notes** a single card of in-place note fields.
  The per-game bars (fill = your share of points, `pointShare` in core) that
  expand into a score graph (`components/match/scoreGraph.tsx`, step lines
  drawn from plain Views — no SVG dependency), and your deck. The graph uses
  `scoreSeries` in core, which nets take-backs out first (`netPoints`: a -1
  cancels that player's latest point; neither is shown). Your line is colored
  per run by the scoring action that started it (`bg-conquer` / `bg-hold` /
  `bg-special`; `bg-accent` before your first point); the opponent's stays
  `ink-tertiary` so the two lines never share a color. A game scored on the
  Simple board (no point carries an action — core's `hasScoringActions`,
  `GameGraphVM.detailed`) keeps the graph, but your line is the plain accent
  and the legend reads just "You · Opponent". Validated for
  separation; the muted line is under 3:1 contrast, so both lines are always
  direct-labeled with their final score, and the legend explains the action
  colors.
  The VM builds on `toHistoryRowVM` so History and the detail can't disagree.
- **Notes** (`Game.notes`, `Match.notes`) are **written in place
  everywhere** — `components/match/inlineNote.tsx`: a label and a growing
  field, saved when it loses focus and only if changed. No modal editor
  (it was removed). On the **match detail** they save to Postgres
  (`updateGameNote` / `updateMatchNote`); on the **between-games** screen
  (in a small card; the page scrolls up so the note and Start game sit
  above the keyboard) and the
  **match-complete** screen they go through `setGameNote` / `setMatchNote` in
  `matchContext` (signed-in only). Each screen ends editing on a tap on
  empty space (`Keyboard.dismiss`, which also covers a hardware keyboard);
  on match-complete a tap on Done first just ends editing (blurring the
  focused field via `TextInput.State`, hardware keyboard too), so a note
  is never lost. **A Bo1 has a round note only** — its one game *is* the
  round, so the match-complete screen and the match detail hide the game
  note (the detail still shows one that an older Bo1 already has). Text is stored via core's `normalizeNote` (trimmed,
  blank → null). **The match is already saved when the match-complete screen
  shows**, so `MatchSync` re-syncs a settled match whenever its notes change
  (`notesKey`), and every completed-match write goes through one promise
  chain (`enqueueWrite`) so a late first save can't overwrite newer notes.
  The opponent's deck shows when they share it (see "Match mode").
- **Games often end before 8** (owner, 2026-12-24): players call a game
  early all the time, so nothing may depend on reaching the target score —
  no match point, and a 5–3 win looks like any other win.
- **Time's up** (core `timeCall` / `timeCallWinner`, from Riot's Tournament
  Rules 408.2, updated 2026-10-09): once the clock is past zero, "Turn done"
  appears beside END (`components/turnCounter.tsx`) and counts the turn being
  finished, then three extra turns; where it stands shows under both clocks.
  Counted out, "Who won?" says what the rules make of the score (a lead of
  two wins, closer is a draw) — the players still pick, nothing ends by
  itself. Between games with the time up, "End round" becomes the main
  button (no new game starts), starting one stays possible.
  `Match.turnsDone` is board state only, never saved to Postgres.
- **Who goes first: removed** (owner, 2026-12-24: the roll in the
  game-start intro — a light jumping between the legends — "looks bad").
  It's an idea for later in `SPEC.md`; don't bring that version back.
- **Rematch** on the match-complete screen (`rematch()`): the same players,
  legends, deck, format and clock, straight into a new game.
- **Share a match as a picture** (`components/share/`): 4:5, 1080×1350, in
  three looks — Face-off, Spotlight, Score race (needs recorded points) —
  from the match-complete screen and the match detail. The opponent's name is
  off unless switched on; stand-in names ("You") never go on it. Captured
  with `react-native-view-shot` (its size is in points, so divide by the
  pixel ratio) and handed to the phone's share sheet (`expo-sharing`).
- **Scoring is a manual tally — no auto-end.** Score can't drop below 0;
  there's no upper bound and no win-at-target logic. Games and the match end
  only via explicit user action (with a confirm prompt), so stray or accidental
  taps never close anything. END's prompt (`components/endGamePrompt.tsx`,
  "Who won game N?") shows both players as **legend tiles** side by side —
  face crop, champion + name, the score they're on — and you tap the
  winner; its frame is green on your side and red on theirs (the result the
  tap records for you). Below: Draw, and "Keep playing" (or tap outside).
- **"{name} wins" goes through `winsLabel`** (`lib/playerText.ts`). A blank
  name falls back to "You", and "You wins" isn't English — it returns
  "You win". Use it for any new winner text.
- **All score actions take a `PlayerId`, never a setter.** The old setter-
  passing pattern was removed in the refactor.
- **Player identity within a match is `'p1' | 'p2'`.** This is independent
  of any future Supabase user account (which would be a separate `userId`
  field on `Player`).
- **`p1` is always "you", `p2` always the opponent.** History derives
  win/loss/draw, score order (`you–them`), and the "vs {name}" row label from
  p1's outcome (`lib/historyView.ts`), and the board puts p1 on the near side.
  Don't render a bare player name anywhere in history — label the opponent.
- **Match and Game IDs are UUIDs** generated via `expo-crypto`. Don't use
  incrementing counters.
- **`gameStarted` is derived, not stored.** Don't add a separate flag.
- **`phase` is derived, not stored.** It's computed from `match` /
  `endedAt` / the current game's `endedAt` — don't add a stored phase field.
- **Dates are ISO strings**, not `Date` objects. Easier to serialize for
  Supabase later.

## Adding new score-like actions

Follow the existing pattern in `matchContext.tsx`:

1. Add the action signature to `MatchContextType`.
2. Implement using `updatePlayer(playerId, updater)` for player-scoped changes.
3. Use functional `setMatch((prev) => ...)` to avoid stale closures.
4. Return new objects (immutable update) — don't mutate in place.

## Opening a screen from a sheet

**Let a closing sheet finish before the next screen opens**
(`lib/sheetClose.ts`). Pushing or swapping screens while a native sheet is
still sliding away can leave the app frozen on newer iOS versions (seen on
iOS 27 after saving an imported deck). So the deck import goes back, waits
`SHEET_CLOSE_MS`, then opens the deck, and the onboarding guard waits
`LOGIN_CLOSE_MS` after a sign-in. Do the same for any new sheet that leads
to a screen.

## Haptics

`expo-haptics` is installed. Pattern:

```typescript
import * as Haptics from 'expo-haptics';

Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); // tap
Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); // significant
Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); // win
```

Haptics don't work in the iOS simulator; test on a real device for the feel.

## Native module additions

Don't use `pnpm add <native-module>`. Use:

pnpm --filter @riftlog/mobile exec expo install <package>

Expo's resolver pins versions compatible with our SDK. Plain `pnpm add` picks
latest, which usually mismatches and causes runtime errors.

To verify alignment with the SDK after installs:

pnpm --filter @riftlog/mobile exec expo install --check

**A native module means a new dev client.** After adding one (most recently
`react-native-view-shot` and `expo-sharing`), rebuild: `cd ios && RCT_USE_PREBUILT_RNCORE=0 pod install`
(see the iOS build section), then build for the simulator — XcodeBuildMCP's
`build_run_sim`, or Xcode. `expo run:ios --device "<simulator name>"`
misidentified the simulator as a physical device and failed on code signing.
**Restart Metro with `--clear` too**: a Metro started before the install
can't resolve the new package ("Unable to resolve module") even though it's
in `node_modules`. Physical devices need a new EAS build.

## Android differences

Found in the Android pass (2026-11-10); each fix is in the code, this is
the list to check new screens against:

- **No skews.** Android draws a skewed view square (RN decomposes the
  transform into translate / rotate / scale). Slanted cuts (versus banner,
  game-start intro) are a tall box rotated around `transformOrigin: 'left
  center'` with a counter-rotated layer inside — and a percentage
  `transformOrigin` on the inner layer made it vanish, so it uses `'left
  center'` too. Card text's keyword badges still use `skewX` and come out
  square on Android (cosmetic, open).
- **Bottom sheets come in with `SLIDE_UP`** (`lib/slideUp.ts`), never
  Reanimated's `SlideInDown`: the Modal's window grows after the first
  layout, and the sheet stopped short of the bottom.
- **A local `android/` keeps the old icon** until
  `expo prebuild --platform android --no-install` (EAS always prebuilds).
- **iOS shadows don't render.** `shadowColor` / `shadowOpacity` /
  `shadow-accent-*` are iOS-only. Glows go through `glow()`
  (`lib/glow.ts`: iOS shadow as before, Android a `boxShadow`); don't use
  the `shadow-accent-*` classes for new glows. A boxShadow follows the
  rounded box, so shapes built from several views (the divider's
  hexagons) keep an iOS-only glow.
- **`BlurView` draws no blur**, only a see-through tint: a header with rows
  scrolling behind it needs a solid background (History's `HeaderPane`).
- **`opacity` on a view dims each layer by itself**, so what lies behind the
  art shows through (card names in the builder). Set
  `needsOffscreenAlphaCompositing` while it's dimmed.
- **A `Switch` needs a `thumbColor`**, or its knob is Android's green.
- **Text taller than its box is clipped.** iOS lets a glyph spill out of a
  fixed-height box, Android cuts it (the card sheet's Energy numeral in an
  `h-9` row): use a min height.
- **Page sheets and modal routes are full screen**, under the status bar
  (edge to edge): pad them with `usePageSheetInsets` (`lib/pageSheetInsets.ts`).
  Transparent bottom-sheet Modals need `statusBarTranslucent` +
  `navigationBarTranslucent`, or the window stops short of the bottom and
  the sheet runs up behind the status bar. (Modal flags apply on a fresh
  start, not a fast refresh.)
- **A tap on anything but the field you type in closes the keyboard**, all over
  the app (owner; `tapClosesKeyboard.tsx` around the navigator, Modals
  included), and the tap still does what it's for. New screens need nothing
  extra, but give their ScrollViews `keyboardShouldPersistTaps="handled"`
  (or the first tap is swallowed) and `keyboardDismissMode="on-drag"`.
- **Closing the keyboard on a multi-line field** (iOS; return adds a line):
  give it a `KeyboardDoneBar` ("Done" above the keyboard), one per field, as
  on the deck import screen. Android's keyboard has its own hide button.
- **The keyboard doesn't shrink the window** (edge to edge): keyboard
  avoiding views use `behavior="padding"` on both platforms; ScrollViews
  that rely on iOS's `automaticallyAdjustKeyboardInsets` are wrapped in
  `AndroidKeyboardAvoider`. Closing the keyboard ends editing
  (`useEndEditingOnKeyboardHide`, root layout), as on iOS — notes save on blur.
- **The back button.** The match lives in the Home tab, so back there
  closed the app: the match screens take it over (`useAndroidBack`, only while
  their screen is in front, so a deck opened over them closes first), and
  select mode ends on back (`useSelection`).
- **Swipe right to go back** isn't there with three-button navigation: screens
  that open over the tabs have `SwipeBack` as their root view (not the
  builder, which asks before unsaved changes go). iOS does it by itself.
- **Three-button navigation** (common on Samsung; 48 high, a swipe strip is
  about 24): found on a real phone, 2026-12-30. The bar is see-through with
  light buttons (`expo-navigation-bar` in app.json: `style: "light"` means light
  *buttons*, its docs say the opposite; plus `android.userInterfaceStyle:
  "dark"`), or it's a white block on phones in light mode. Whatever is pinned to
  the bottom must clear `insets.bottom`, and a screen that scrolls to the edge
  ends with `NavBarShade`. Test with `adb shell cmd overlay enable-exclusive
  --category com.android.internal.systemui.navbar.threebutton` (`…gestural` to
  go back).
- **A ScrollView inside a ScrollView needs `nestedScrollEnabled`**, or the
  outer one takes the drag (the custom timer's wheels were stuck).
- **A view that changes shape when the phone turns gets a `key` per shape**:
  the board's legend art vanished sideways when one view was reused.
- **Landscape keeps the status bar** unless hidden (`useInGameScreen` hides
  it while a match screen is sideways).
- **Don't judge performance on the emulator.** The Pixel_8 AVD (API 36)
  runs with software rendering ("API level 36 requires GLES 3.1, forcing
  software rendering"): Android's own Settings app scrolls at ~5 fps there
  (median frame 200 ms), Riftlog's release build at ~23 (44 ms), its dev
  build at ~14 (73 ms). Measure on a phone, with a release build.

## Demo mode (screenshots and recordings)

`lib/demo.ts`. Dev builds only, switched on when Metro starts:
`EXPO_PUBLIC_DEMO=1 pnpm exec expo start --dev-client --clear` (restart
Metro without it to go back). Matches, decks and the default deck then come
from a generated, varied world instead of Postgres — the owner's real Riven
deck ("Rivon", read from the account, never changed) as the default deck,
four generated decks from real catalog cards, and a month of matches
against fictional opponents and all kinds of legends, with recorded points
for the graphs (fixed seed: the same every run). **Every write is skipped**
in demo mode (saving a match, notes, deck edits, deletes, the default deck)
— the guards sit in `lib/matchPersistence.ts`, `lib/decks.ts`,
`lib/profile.ts`. Sign-in, the profile and the legend-art setting stay real.
Use it for website shots so they don't show the owner's real history.

## Development

- Run on simulator: `pnpm mobile start` then press `i`
- Run on phone via Expo Go: `pnpm mobile start --go` then scan QR with iOS Camera
  (**Apple sign-in does not work in Expo Go** — `expo-apple-authentication` is
  a native module. Discord and Google are browser-redirect flows and do run in
  Expo Go, but use a dev build for anything touching auth.)
- Clear cache when config changes (Babel/Metro/tailwind): `pnpm mobile start --clear`

### iOS native build: RN must be built from source

Seen on SDK 54 (not rechecked on SDK 58, which needs Xcode 26.4 or newer to
build iOS locally; without it, test iOS through an EAS build): a fresh `ios/`
fails to link with:

```
Undefined symbols for architecture arm64
  _OBJC_CLASS_$_RCTPackagerConnection
  Referenced from: libexpo-dev-launcher.a(EXDevLauncherController.o)
```

RN 0.81.5 ships React Native as a **prebuilt** `React.xcframework`, and that
binary doesn't export `RCTPackagerConnection` — verified with `nm`: it has
`RCTDevMenu`, `RCTDevSettings`, and `RCTInspector*`, but zero matches for the
packager class that `expo-dev-launcher` links against. It is not caused by
anything in this project's source.

Fix — build React-Core from source instead:

    cd apps/mobile/ios && RCT_USE_PREBUILT_RNCORE=0 pod install

**Setting the env var on `expo run:ios` alone does nothing.** It skips
`pod install` when `Podfile.lock` is unchanged, so the flag never reaches
CocoaPods and you get the identical link error a second time. Run `pod install`
directly first, confirm `ios/Pods/React-Core-prebuilt/` is **gone**, then build.

Repeat after any wipe-and-prebuild of `ios/`. Clean builds get noticeably
slower, which is the trade. This is deliberately *not* baked into the Podfile:
`ios/` is gitignored and regenerated by prebuild, so a Podfile edit wouldn't
survive anyway — making it stick would need a config plugin, which is its own
decision.

## EAS

The project is configured for EAS Build:

- `apps/mobile/eas.json` has development, preview, production profiles
- `expo-dev-client` is installed for the development profile
- Apple credentials provisioned for `com.m-mecke.riftlog`
- One iPhone UDID is registered

Profiles: `development` (dev client), `preview` (internal) and
`production` (store: TestFlight, the App Store, Google Play). All carry card
art. Ship with `eas build --platform ios --profile production --auto-submit`.

Don't run `eas init`, `eas build:configure`, or change identifiers without
deliberate intent. The project on Expo's servers is `@m_mecke/riftlog`.

For simulator dev builds (free, no Apple credentials needed):
`eas build --profile development --platform ios --local`.

**No over-the-air updates** (owner, 2026-12-27): every app change goes through
Apple's review. `expo-updates` would send a per-install ID to Expo, which
means changing `/privacy`. Cards, runes, bans and art come from the database
and need no update anyway.

## Supabase & persistence

Postgres is the single source of truth for match data. The typed client lives in
`lib/supabase.ts` (**not** in `@riftlog/core`, which stays platform-agnostic):
`createClient<Database>` with the publishable key and an encrypted session store.
Schema, RLS, and types-gen are documented in `../../supabase/CLAUDE.md`.

**Env contract.** Two vars, both `EXPO_PUBLIC_`-prefixed — anything without that
prefix is **not** bundled into the app:

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — the `sb_publishable_…` key, safe in
  the client and gated by RLS.

`.env` is gitignored; `.env.example` is committed. **Never reference the secret
key (`sb_secret_…`) from the app** — it bypasses RLS and is server/CLI-only.

**Storage adapter.** The auth session is stored via `LargeSecureStore` (Expo
SecureStore holds a per-key AES-256 key; AsyncStorage holds the ciphertext) —
the approach from the official Supabase Expo quickstart. That store holds the
**session only**. Offline match data uses plain AsyncStorage (see Offline
outbox) — we deliberately do **not** add a second storage library.

**Auth.** See the "Auth & guest mode" section below — it's load-bearing enough
to have its own.

**Write path.** There is no "match completed" callback — completion is
`match.endedAt` flipping non-null inside the matchContext reducers. `MatchSync`
(`components/matchSync.tsx`, mounted under `MatchProvider`) watches `match` and:

- mirrors the in-progress match to local storage on every change;
- on completion, calls `syncCompletedMatch()` (`lib/sync.ts`) — into the outbox
  **first**, then upload — then clears the in-progress slot;
- on launch, rehydrates an interrupted in-progress match (`resumeMatch`) and
  flushes the outbox.

`saveCompletedMatch()` (`lib/matchPersistence.ts`) upserts the match + its games
by client UUID. The DB never re-derives Bo3 / draw logic — it persists only what
the context settled.

**Offline outbox.** `lib/localStore.ts` is the bounded local store: exactly two
AsyncStorage keys — the single in-progress match and an outbox array of
completed-but-unsynced matches. `flushOutbox()` (`lib/sync.ts`, single-flight)
drains the outbox on reconnect (NetInfo), on app foreground (AppState), and after
any successful write; confirmed uploads are removed so the outbox trends empty
online. Both items self-clear. A stress test (2026-12-30) lost matches here, so
keep these rules: a match is queued before its upload starts (a hanging one
must not lose it), outbox changes run one after another, an entry is removed
only if it's still the copy that was uploaded (notes may have been added), an
upload gives up after 20 s, and a match the server refuses doesn't hold up the
others. **Don't mirror history locally.** The only other
local deck or match data is the deckbuilder's one draft (`lib/deckDraft.ts`).

**Read path.** History reads come straight from Postgres on demand
(`fetchHistoryPage()`), scoped to the caller by RLS — never mirrored locally.
The list reads each game without its recorded points or notes
(`LIST_GAME_COLUMNS`; the detail's `fetchMatch` reads `games(*)`) — that
halved the payload.

**Long histories** (`lib/matchHistory.ts`): the newest 30 matches show at
once, the older ones load behind them in pages of 500 (the server returns at
most 1000 rows per request). All of them are needed on the device for search,
filters and the count, so it isn't fetch-as-you-scroll. Later visits read only
the newest 30, and everything again when the server's count doesn't fit, a deck
changed here (`markHistoryStale` in `lib/decks.ts`) or 10 minutes have passed.
The list draws 20 rows first, then ten screens ahead; not every row up front.

**Session cache (memory only, owner-approved).** `lib/sessionCache.ts` keeps
your matches (`matchHistoryCache` / `useMatchHistory`) and decks
(`myDecksCache` / `useMyDecks`) **in memory for the session** — nothing
written to the device, so the rule above holds. Screens show what was read
last at once and `refresh()` quietly on focus; an unchanged refresh keeps the
same objects, and a changed one reuses every unchanged row (`shareRows`), so
with `historyRowVM` (view-models cached per row object) and `React.memo` rows
only what changed redraws. Optimistic deletes go through `update()`. A failed
refresh keeps what's on screen; an error shows only with nothing cached.
Cleared on sign-out and on any account change (`authContext`); a saved match
or a flushed outbox refreshes the history. Use the named hooks — a method
called `.use()` was treated by the React Compiler like React's `use()` and
skipped on some renders (hook-order crash).

**Decks** (`lib/decks.ts`) follow the same rule: `fetchMyDecks()` /
`fetchDeck(id)` read on demand (the deck plus its current version's list,
narrowed with core's `isDeckList`, archived decks filtered out), never cached
on-device. The writes are `createDeck()` → the `create_deck` RPC,
`renameDeck()` → a plain update of `decks.name` (the one column clients may
write; the deck screen's pencil button), `updateDeckList()` → the
`update_deck_list` RPC (a new immutable version; matches keep the one they
pinned), and `deleteDeck()` → the
`delete_deck` RPC, a **soft** delete (see `../../supabase/CLAUDE.md`).
The Decks tab deletes like match history: swipe a row left
(`components/swipeToDelete.tsx`), confirm, the row drops optimistically and
comes back with an alert if the server call fails. A swipe row's card must be
opaque (`Pressable` + `bg-surface`, not `TouchableOpacity`) or the red action
shows through on tap.

**The import screen** (`decks/import.tsx`) is one decklist box and an **"Import
deck code"** button above it that opens a code field (Paste, close). A good
code — typed, pasted there, or pasted into the decklist box — fills the box
with the list it stands for; the code stays visible with "Decklist updated
from this code.", or a plain error. A code never stays in the decklist box.
Text carries names only, so on save each card gets the pasted code's printing
back (`withPrintingsFrom`). A list that is still exactly the code's is saved
with `import_source = 'piltover_code'` and the code.

**Deckbuilder** (`app/decks/build.tsx`, `components/builder/`, rules in core
`catalog/build.ts`): legend → champion → cards, with tabs for main deck,
battlefields, runes, sideboard and bench. Tap adds, hold opens the details and the
card's arts.

- **Only cards of the legend's domains, ever** (owner): not in the grid, a
  search or a filter, and none can be added. Ones already in a deck (after a
  legend change) show as a note in the deck sheet with "Remove".
- **Adding stops at every limit** (owner): 40 in the main deck (the chosen
  champion's place is kept free), 3 battlefields, 12 runes, 10 in the
  sideboard, 3 copies (bench included), 3 signature cards. A toast says which. An imported
  list over a limit stays as it is, with a note.
- **Picking a card closes the keyboard** (`Keyboard.dismiss` on every add,
  details and pick). Do the same in any new picker with a search.
- **The bench** (fifth tab): cards you're still thinking about. Units, spells
  and gear of the legend's domains, any number of cards, but its copies count
  toward the three (owner). Not part of the 40, the stats, legality, a deck
  code, text or the deck picture. It belongs to the **deck** (`decks.bench`,
  `saveBench`), not to a version: the builder works on a `DeckList` with a
  `bench` (`listWithBench`), and saving splits it off (core `splitBench`).
  One tap moves a benched copy to main deck or sideboard (`moveButtons.tsx`),
  in the deck sheet and under "On your bench", which fills the moment a card is
  added. **Bench only** (owner): on main deck and sideboard rows they looked bad,
  there a tap on the card opens its counters for all three places. **Only the
  builder shows the bench** (owner): not the deck screen, no export. Copying or
  importing keeps what fits (core `keepBench`).
- **Filters are a button beside the search that opens a sheet** like
  History's, with active ones as removable chips. A sideways row of chips
  was tried and rejected as not user friendly.
- The bar at the bottom opens the deck sheet: the deck and the stats. Runes come
  right below legend and champion, as on the deck screen (owner). The main
  deck is **one list by cost**, champion included, never split into units /
  spells / gear (owner); rows with a small picture, or a gallery (the same
  List / Gallery switch as the deck screen).
- **"Change" in the deck sheet comes back to it**, after picking a card and on
  going back (owner).
- **The unfinished deck** is kept on the device (`lib/deckDraft.ts`, one
  key, one draft), cleared on save, discard and sign-out. Decks then shows
  "Continue …".
- Overlays are plain views (`overlaySheet.tsx`), not Modals, so card details
  can open over the deck sheet. No Alert while the screen slides in: it left
  the transition stuck.
- **A set's special prints** (`VEN-SP3`, `RAD-SP1`) are an art to choose,
  labelled "Special", never a card's standard art (core `isSpecialPrint`).
- `type-unit` / `type-spell` / `type-gear` tokens are the curve's colors.
- **Import** (`importSheet.tsx`): a labeled button when starting a new deck, the
  download icon in the top bar later. One box takes text or a deck code
  (`lib/readDeck.ts`); it replaces the deck in the builder, undo brings it back.
- It's the only way to change a saved list; "Edit as text" was removed
  (owner, 2026-12-28).

**Sideboard guide** (`app/decks/guide.tsx`, `components/sideboard/`, rules in
core `decks/sideboardPlan.ts`, reads and writes in `lib/sideboardPlans.ts`):
plans per deck and opponent's legend, several per legend told apart by name, or
general ones against one or two domains. A plan can be split into going first
and second ("1st / 2nd").

- **Legends are folded** (owner). A tap on one shows all its plans with their
  cards (and a + for another); each plan folds on its own (`planRow.tsx`). Its
  line has the name and "Edit", a small link under the cards was hard to hit;
  tapping the cards edits too. No count of swapped cards (owner).
  A swipe left on a line deletes that plan, on the legend's picture the
  whole card with all its plans. All of them open was "way to
  long and big" (owner).
- **The editor** (`planEditor.tsx`) uses the builder's tiles: tap what goes out,
  then what comes in. It saves when it closes; a new plan left empty is
  dropped. The "n out, n in" line keeps its space, or the first tap would push
  the cards away.
- **The break of a Bo3** has the plan (`matchPlan.tsx`) behind "Show":
  **never open it by itself** (owner), the opponent sees the screen too. Closed,
  it's the same row with or without a plan, no name or count on it. It closes
  when the app goes to the background. Open, the banner gets smaller. `useMatchPlans` (in `MatchSync`) puts the plans on
  `Match.sideboard` when the match starts and reads them again at each break:
  they're kept with the in-progress match, so no connection is needed and
  there's no extra local store. Dropped when the match ends, never saved with
  it. Not read yet → it says so, rather than "no plan".

**Share a deck** (`components/share/deckShareSheet.tsx`, `deckPicture.tsx`):
the share button on the deck screen makes one 1920 × 1080 picture of the list
(an earlier version too), or copies it as text. It should differ from Piltover
Archive's and Rift Atlas's (owner): it lies on the sky of our painting, with
the deck's name and Riftlog's lettering in a header on top (never at the
bottom), legend
and chosen champion side by side over battlefields and runes, whole cards by
cost on the right. The runes are their real cards, two of them exactly as tall
as three battlefields (dots with a number left dead space, owner). (Cards cut below their name and stacked as a cost curve,
beside a large legend face, was tried: "looks really bad".) The picture is drawn at full
size and only scaled down for the preview, so the file is sharp; Share waits
for the art. iOS shows "Save Image" only with
`NSPhotoLibraryAddUsageDescription` (app.json), so after a new native build.
No QR code: decks have no public page to point to.

**A match links to the list as played.** History's deck link and the match
detail's "Decklist" go through `deckHref` (`lib/historyView.ts`) to
`/decks/[id]?version=<pinned version>`. If the deck was edited since, the deck
screen shows that version read-only (no rename, no Edit) under an
"Outdated version" note with a "See current list" link; if the version
is still current it's the normal view. The match detail says "You played an
earlier version" when it differs (`MatchDeckRef.edited`).

**List / Gallery.** The deck screen has a two-button switch beside the domain
chips (`LayoutSwitch` in `deckView.tsx`, state per visit — not persisted).
Gallery draws every section as a 3-column grid (`cardGrid.tsx`, width
measured with `onLayout`) of `CardArt` `tile`s — today a card-shaped
placeholder that names the card — with a "×n" badge bottom-right and the
chosen champion first, tagged "CC", as on Piltover Archive. Show changes
works in both layouts (gallery: tinted badge + label, cut cards faded).

**Order.** The builder's grid goes **set by set** in release order, each set
under its name and by energy within it (owner; core `groupBySet`; a card counts
for the set it first came out in). A text search has no headings: name matches
first. Main deck and sideboard on the deck screen, deck sheet and deck picture
stay one list by energy, then set, then name (core `sortByCost`).

**Copy a deck** (`components/deck/copyDeckSheet.tsx`): "Make a copy" in the deck
screen's Edit menu (an icon of its own looked odd and clunky, owner) makes a new deck from the list on screen, an earlier version too, with
its sideboard plans if wanted (`copyPlans`), and opens it.

**Version history.** The server keeps a deck's newest 20 versions and every
played one (see `update_deck_list` in `../../supabase/CLAUDE.md`). The deck screen loads every version with the deck
(`fetchDeckVersions`, oldest first, so "Version 1" is always the first
import). Once there's more than one, a "Versions" expander card at the bottom
(`components/deck/deckVersions.tsx`) lists them newest first — number, date,
"Current" tag, nothing else. **Deleting a version:** swipe its row left, or
open it and use the trash can at the top (both ask first). Swiping the current
one deletes it too: the deck goes back to the newest version left (the last
one can't go) → `deleteDeckVersion` → the `delete_deck_version` RPC, a **soft** delete:
a match played with it still opens it. `fetchDeckVersions` returns deleted
ones too (`deleted`), so the others keep their numbers. Tapping an earlier one opens the same read-only
`?version=` view a match link uses ("Version 1 of 2"); from there "See current
list" just goes back. Renames never create versions — the name lives on the
deck — so the history survives any rename.

**Show changes** (`components/deck/changesToggle.tsx`) sits at the BOTTOM of
the decklist, above "Versions", so the list itself stays clean; it appears on
any version but the first. Turned on, it marks inside the list what changed
since an earlier version — by default **the version just before the one on
screen** (for the current deck: your last edit), never the current list.
"Compared with" lets you pick any earlier version instead (only earlier ones,
so green always means "added since then"). `DeckView` takes
`changes = diffDeckLists(chosen earlier, shown)`: changed rows become an
inset rounded pill tinted `added` (green) or `cut` (red) — inset so they never
meet the section card's rounded edges — plus "+n" / "−n" / "New"; cards
cut since then are appended struck through with "Removed"; runes switch from
the bar to rows so their changes show; a replaced legend gets "New". Matching
is by `deckCardKey` (core). Color is never the only signal.

**Default deck** (Profile): the same `DeckPicker`, saved
with `setDefaultDeck()` (`lib/profile.ts`, a plain update of
`profiles.default_deck_id`) and tagged "Default" on its row. The setup sheet
pre-selects it (`preselect`) unless you've already picked. Deleting that deck
clears it server-side, so Profile refreshes after a delete.

**Search and sort (the Decks tab)**, once there's more than one deck: a search
field (deck name or legend, like the picker) with a sort dropdown beside it —
"Recently updated" (default) or "Recently created", built like the picker's
Legend menu. Rows show the date the list is sorted by (`DeckRow`'s `date`
prop). A search change clears the selection.

**Feedback** (`lib/feedback.ts`, schema in `../../supabase/CLAUDE.md`).
"Send feedback" on Profile opens `components/feedbackSheet.tsx` — headline +
text, anonymous, rate-limited server-side (the sheet shows `rate_limited`).
Feedback admins also get "View feedback" with an unread badge
(`feedback_unread_count()` is null for everyone else, which hides the row) →
`app/feedback.tsx`: All / Unread / Read chips with counts, search, tap to open
(marks read, "Mark as unread" to flip back), swipe to delete, and
multi-select with mark read / unread / delete. Changes are optimistic and
re-read on failure.

**Match mode** (`lib/matchRoom.ts`, `hooks/useMatchRoom.ts`,
`components/room/`, server side in `../../supabase/CLAUDE.md`, "Match rooms"):

- **Both start in the setup sheet** (owner: not on Home, never in the way of
  the legend picker, no extra form row): Invite is a pill on the opponent's
  empty seat (an icon in its corner once you've picked their legend), Join a
  pill beside the "New match" title. Signed in only. The seat itself opens the
  legend picker until someone has joined.
  Closing the join screen brings the sheet back as it was, unless a match was
  played (`joinedMatch`).
- **Host:** Invite opens `InviteView` (QR code + code); the pill then
  says "Show code", and their seat later shows "✓ Ready", with an x to remove
  them by their name. Once they've joined, Start
  waits for their Ready. The room travels as `Match.room` and is delivered by
  `lib/matchPersistence.ts` after the upload, so the outbox covers it offline.
- **Guest:** Join → `app/join.tsx`: scan or type, pick a deck
  or just a legend, Ready, wait; the finished match opens by itself. While
  typing, the camera makes room. `riftlog://join?code=` comes from
  riftlog.net/join. The phone's
  own camera opens the app straight from the QR code's web link (iPhone, from
  build 26; `associatedDomains`, `app/+native-intent.tsx` moves the code).
- **Afterwards** (`components/match/opponentDecks.tsx`): their deck
  (`app/matches/deck.tsx`, "Save a copy"), "Add your deck" from **all** your
  decks (owner), "Give your opponent this match".
- **Sharing is off by default** (owner; switch on Profile) and decided before
  the match, by each player for each invite; a rematch keeps both choices.
  Finished matches have no switch: a deck is shown later with its export.

**Phone notifications** (`lib/push.ts`, `components/pushSync.tsx`,
`expo-notifications`), only on iPhone until Firebase is set up for Android:
"New feedback" for the feedback admin, and "Match saved" for the player whose
phone isn't keeping score. Permission is asked in the feedback inbox and on
Ready, never at launch. A notification may only open `/feedback` or
`/matches/<id>`.

**Rating request** (`lib/rating.ts`, `hooks/useRatingRequest.ts`, rules in core
`matches/rating.ts`): the store's own star window after a won match is left
with Done, signed in, from 5 saved matches on; again 30 and then 60 days later,
then yearly. Never over a game. The system decides whether it shows, so **no
button may open it** (the stores' rule). TestFlight never shows it; a dev build
always does.

**Multi-select (History and Decks).** WhatsApp-style: a "Select" button
in the list header, or long-press a row (which selects it). While selecting,
a tap toggles a row (a check circle *outside* the card, to its left, plus an
accent outline), swipe-to-delete and
opening the detail are off, and the header becomes `components/selectionBar.tsx`
(Cancel · "N selected" · actions). State is `hooks/useSelection.ts`; actions
are a data array, so a future "Move to folder" is one more entry. Today the
only action is the trash can → `deleteMatches(ids)` (hard, cascade) or
`deleteDecks(ids)` (soft), both optimistic with restore-on-failure. Selection
exits on blur, after an action, or on Cancel; a History filter change clears
the selection so hidden rows are never deleted. Keep each row's `onLongPress`
set even while selecting: if it disappears mid-press (the long-press is what
enters selection mode), the release counts as a tap and deselects the row. Name rules live in `DECK_NAME_MAX` / `isValidDeckName`. Parsing is local and pure
(`parseDeckText` in `@riftlog/core`); the import screen shows each diagnostic
inside its section and blocks saving only on errors, never on count warnings.
Deck codes are recognised by shape (`looksLikeDeckCode`) and decoded with
`decodeDeckCode` + `deckListFromCode` (see "The import screen" above).

**History rows** (`lib/historyView.ts` → `components/historyRow.tsx`). The
view-model is the single place row display is decided; keep the components dumb.
Rules that are easy to get wrong:

- **Never render a bare player name.** `p1` is you, so the row labels the other
  side — `vs {opponent}` — and the match detail names both, you first, in
  score order (`you – opponent`).
- **Absent is not zero.** Rows written before a column existed read back as
  `undefined`, so optional fields use loose `== null` checks. A strict `=== null`
  on `time_limit_seconds` is what once rendered a `NaN:NaN` clock on every row.
- **The clock chip is for timed matches only.** `vm.timer` is `null` for an
  untimed match and the icon + limit are inside that guard — an untimed row
  shows just `BO1`/`BO3`.
- **Legacy placeholder names are normalized.** Matches started with blank name
  fields stored the literal `"Player 1"` / `"Player 2"`; those render as
  `You` / `Opponent` rather than being shown as if they were real names.
- **Home** (`app/(tabs)/index.tsx`) has **no brand header**: you know
  which app you opened, and the lettering is a drawing, out of place on a
  working screen (owner, 2026-12-21; it lives on the intro's welcome page
  and sign-in instead). Top to bottom: the
  **hero** (`components/home/heroCard.tsx`) — "Play" on your
  **default deck's** legend art (`CardBackdrop`), the deck named in the
  corner with **Change** beside it (a `DeckPicker` with `renderTrigger`, so
  the hero opens the same deck sheet; choosing sets the default). Without a
  default it says "None chosen" + Choose, with no decks "No decks yet" +
  Import, a guest "Ready to play" — the same card without art. Then **Your
  matches**: **Last 10** (`components/home/lastTenStrip.tsx`: your last ten
  results as W/L/D tiles, **newest on the left** — read left to right like
  the match list, no "newest first" label needed — each opening its match,
  plus the record of those ten, e.g. "6–4"; all-time stats wait for the
  stats section) and then **as many match lines as fit** — **one container,
  two parts**: Last 10 on top (`bare`), the matches below it in their own
  inset panel (`bg-background`, rounded, inside the `bg-surface` card).
  Each line (`components/home/matchLine.tsx`, 52pt): result bar + letter,
  the face of the legend **you** played (as History shows it — the
  opponent's face was tried and made no sense to the owner), "vs" name,
  format · deck, score in the result color, date. **No backdrop art**: art
  rows repeated your legend and looked busy. The section is `flex-1` and
  measures itself (heading + strip + `CARD_CHROME`, then `floor` of whole
  lines, **at most four** (`MAX_LINES`) — Last 10 covers more, History the
  rest); the leftover is shared above and below it (`justify-center`), so
  it reads as
  even spacing, never a gap at the bottom. With
  "See all"; then **Your decks**
  (`components/home/deckStrip.tsx`): a sideways row of deck tiles — legend
  face, name, your record with that deck (own matches only), "Default"
  tag — most recently played first, up to eight, ending in an Import tile;
  "See all" opens Decks. So Home reads: play → how it's going → what you
  play with. **Home fills exactly one screen**: no scrolling on a 6.1"
  iPhone (852pt) and no empty space at the bottom — the slack goes to
  *content* (more match lines, the rest as even section spacing), never to
  stretching a card. Home ends 24pt above the tab bar, so the deck row
  doesn't read as part of the bar (a hero that grew
  to fill the space was rejected outright). Hero 176pt, deck art 72pt,
  tight section spacing; the ScrollView's content has `flexGrow: 1`.
  Smaller phones may scroll
  a little, so a shade sits behind the status bar. No
  profile button: Profile is a tab. (A flat purple CTA, a separate deck
  field and a three-number stats box were merged into the hero and the
  strip. A fixed two rows looked too little and three made Home scroll —
  hence lines that fit. A "last match" versus card and art rows inside the
  card were tried and dropped. "Form" was renamed:
  it read as misleading.)
- **The default deck can be set in three places**: Home's hero (Change),
  the deck screen's top bar (**Make default** / **Default** pill beside
  Edit, `components/deck/defaultDeckToggle.tsx`; tap again to remove;
  not on an earlier version), and Profile. All write
  `profiles.default_deck_id`. It was hard to find with Profile and a plain
  field on Home only.
- **History's filters** (`lib/historyFilter.ts`,
  `components/history/filterSheet.tsx`): under the title, a **search**
  (opponent, deck or legend, yours or theirs) and a **Filter** button with
  a badge for how many filters are on. It opens a sheet from the bottom:
  Result (All / Wins / Losses / Draws), Format, Played (any time / 7 / 30 /
  90 days), then **Your deck**, **Your legend** and **Their legend** — only
  ones that appear in your matches, legends as pills with their face.
  Changes apply at once; the button says "Show N matches" and just closes.
  Active filters show under the search as removable chips (plus "Clear
  all"), and the count reads "12 of 51". Legends match by normalized card
  name, so printings of one legend count once. Filter state is per visit.
  (Day headings were tried and dropped.) The floating header measures its
  height (chips come and go) and the list starts below it.
- **Tapping a match row — History or Home — opens the match detail**
  (`/matches/[id]`). There is no inline expansion: it was tried in several
  forms and read as clutter that duplicated the detail screen, and animating
  a row's height inside the list was the main source of History's lag.

## Auth & guest mode

`contexts/authContext.tsx` is the only place session state lives. It exposes
`session` / `user` / `status` / `signOut`, and is mounted **above**
`MatchProvider` in `app/_layout.tsx` so `MatchSync` can read both.

- **`status` is `'loading' | 'authed' | 'guest'`, derived, never stored** —
  same rule as `phase`. `'loading'` is a real third state, not a synonym for
  guest: treating it as guest flashes the login gate over every account tab on
  every cold start.
- **There is no anonymous sign-in.** It was removed. A signed-out user gets a
  guest sandbox; see the write rules below.
- The `AppState` → `startAutoRefresh`/`stopAutoRefresh` pair is registered at
  module scope (process-wide, not per-mount).

### Guest mode — the write rules (don't soften these)

`components/matchSync.tsx` enforces them. A guest's match is **in-memory only**:
no Postgres row, no in-progress mirror, no outbox entry. On sign-in the guest
match is **discarded** (`endMatch()`), never uploaded or merged.

Two traps live here, both already handled — don't undo them:

1. **`guestMatchIds`.** Sign-in flips `status` and re-runs the write effect in
   the *same commit*, while the discard is a `setState` that hasn't landed yet.
   Gating writes on the current status alone therefore uploads the guest's
   match into the account that just signed in. Matches seen while signed out
   are tracked **by id** and stay untouchable regardless of later auth state.
2. **`clearOutbox()` on sign-out** (`lib/localStore.ts`, called from
   `signOut()`). Outbox entries carry **no `user_id`** — `matches.user_id`
   defaults from `auth.uid()` at insert time — so a match queued by account A
   and flushed while account B is signed in is written to **B**. The queue is
   only ever valid for the session that filled it.

### Profile & onboarding

`contexts/profileContext.tsx` holds the signed-in user's `profiles` row, read
from Postgres per user (keyed on user id, so token refreshes don't refetch) and
**never cached on-device**. It exposes `profile`, `profileStatus`
(`idle | loading | ready | error`), derived `needsOnboarding`, and `refresh()`.

**The onboarding gate is a `Stack.Protected` guard in `app/_layout.tsx`, not a
redirect effect.** While `needsOnboarding` holds (`ready` and `onboarded_at`
null, or no row at all), the tabs/login routes don't exist and `onboarding` is
the only screen. Rules that keep it correct:

- **Resumable by construction.** Nothing on the device records "mid-onboarding";
  the gate is re-derived from `onboarded_at` on every launch. Don't add a local
  flag for it.
- **An `error` read does not gate.** The live tracker must work offline, so an
  offline launch opens the app normally and retries on reconnect / foreground.
- **While the first read is `loading`,** a blank `bg-background` overlay covers
  the app (overlay, not swapping out `<Stack>`, so the navigator stays mounted)
  — otherwise the tabs flash and are then yanked away.
- **Continue is one RPC.** `completeOnboarding()` (`lib/profile.ts`) calls
  `complete_onboarding`, which claims the handle, sets the name, and stamps
  `onboarded_at` atomically; then `refresh()` flips the guard. It's idempotent,
  so a failed refresh is fixed by pressing Continue again.
- **Handles can't be written with a plain update** (column grants), only via
  the RPCs — see `../../supabase/CLAUDE.md`. `display_name` can.
- The handle field checks format locally (`HANDLE_PATTERN` in `@riftlog/core`
  mirrors the DB CHECK — keep them in lockstep), then asks
  `is_username_available` after a 300ms debounce, guarding against stale
  responses. Suggestions come from `handleSuggestionSource` — provider names
  only, **never the email**.
- **The display name starts empty when the seeded one is just the email's
  part before the @** (email sign-ups), so nobody is stuck with it.
- There is **no deck step**: deck import doesn't exist yet. When it does, an
  optional, skippable step goes *after* `onboarded_at` is set, so it can never
  hold the gate.

### Gating

`components/authGate.tsx` wraps History and Profile. Signed out it renders the
tab's real content inert (`pointerEvents="none"`) under a `BlurView` and a login
card. **In-place overlay, never a redirect** — and both gated screens skip their
own fetch while signed out, or they'd paint an RLS error behind the blur. Home is
guest-usable and shows `components/guestBanner.tsx` throughout.

`BlurView` takes a **style object, not a className** — NativeWind doesn't map
classes onto third-party native components without `cssInterop`.

### Providers

`lib/auth.ts`, one function per method, each recording `setLastAuthMethod` on
success. Cancellation returns `'cancelled'` rather than throwing, so a dismissed
sheet doesn't paint a red error.

- **Discord** — browser flow: `signInWithOAuth({ skipBrowserRedirect: true })` →
  `WebBrowser.openAuthSessionAsync` → `redirectParams` → `setSession`. Tokens
  come back in the URL **fragment**, which `Linking.parse` can't read — hence
  our own small `redirectParams`.

**The redirect URI is a hard-coded constant, `AUTH_REDIRECT_URI`
(`riftlog://auth-callback`) — do not "improve" it back into `makeRedirectUri()`.**
Called with no arguments, `makeRedirectUri()` only yields a bare `riftlog://`
when expo-linking considers the app Expo-hosted; otherwise it bakes the Metro
host in (`riftlog://192.168.0.34:8081`), so the value moves with the dev
machine's network and can't be allow-listed. One fixed value, allow-listed once,
identical in dev and production.

**Failure mode to know, because it is silent.** If that URI isn't in Supabase →
Authentication → URL Configuration → Redirect URLs, Supabase does **not** return
an error — it redirects to **Site URL** instead. The browser lands on a page that
isn't there, no deep link ever fires, and from the app's side that is
indistinguishable from the user cancelling. Hence the `__DEV__` warning on the
non-success branch in `signInWithDiscord`: if a sign-in "cancels" itself, read
the Metro logs. Site URL is set to the same app URL so a future misconfiguration
at least bounces back into Riftlog.

**On Android the router must ignore the redirect — `app/+native-intent.tsx`.**
iOS's auth session swallows `riftlog://auth-callback`; Android's browser hands
it to the app as an ordinary deep link, so Expo Router sees it too. Without
`redirectSystemPath` dropping it (`''` = don't navigate; `/` when it's the
launch URL), the router finds no `/auth-callback` route and replaces the whole
root layout — providers included — with "Unmatched Route": the sign-in
succeeds, but `SIGNED_IN` lands on unmounted listeners behind a dead screen.
Don't add an `auth-callback` screen instead; the tokens are read off
`openAuthSessionAsync`'s result, not by a route.
- **Google — the same handler as Discord.** `signInWithRedirectProvider` takes
  the provider as an argument; `signInWithDiscord` / `signInWithGoogle` are thin
  wrappers over it. One browser flow, one redirect URI, two callers. Google
  needs **no** client id in the app, **no** `EXPO_PUBLIC_GOOGLE_*` var, and
  **no** config plugin — Supabase holds the credentials. Native Google
  (`@react-native-google-signin`) was evaluated and removed: it bought nothing
  over the redirect and cost a client id, a reversed-client-id URL scheme, and
  a plugin. Don't reintroduce it.
- **Apple — the one native flow**, because iOS offers no browser path for it.
  `signInAsync` → `identityToken` → `signInWithIdToken`. Enabled by the
  `expo-apple-authentication` plugin **plus** `ios.usesAppleSignIn` in
  `app.json`, which together provision the `com.apple.developer.applesignin`
  entitlement at prebuild. Never hand-edit `ios/` for this — `ios/` is
  gitignored and regenerated. Required by App Store Guideline 4.8 once other
  third-party sign-in is offered.
- Apple's `fullName` arrives only on the first authorization and never in the
  token, so `signInWithApple` backfills it via `updateUser`. That call is
  intentionally non-fatal: the user is already signed in, and a cosmetic name
  is not worth failing a sign-in over.
- **Email** — `signInWithOtp({ shouldCreateUser: true })` → 6-digit
  `verifyOtp`. `shouldCreateUser` is what makes sign-in and sign-up one action.
  **No passwords anywhere in this app.**

**Apple sign-in is a native module, so it does not work in Expo Go** — `pnpm
mobile start --go` is not enough for auth work; use a dev client. Discord and
Google, being browser redirects, do work there.

`lib/authPrefs.ts` holds the "Last used" badge — device-local, non-sensitive,
readable while signed out, and deliberately **not** in `lib/localStore.ts` so
that file's "exactly two match keys" contract stays true.

## What not to build proactively

The user is building incrementally. Don't add the following until its slice
is explicitly started:

- The track-turns control in pre-match setup (format, names, timed mode,
  and deck are built)
- The opponent's linked profile, head-to-head and win rate on the match detail,
  and a live score on the second phone
- Riftmana import, restoring an old version as current, and restoring deleted
  decks. Text and deck-code import (a code is sorted by catalog types; unknown
  printings go to an "Unsorted" section that re-sorts on screen once the
  catalog knows them), "Copy deck code", the deck view, renaming, editing the
  list (new version), (soft) delete, the Decks tab, and choosing a deck for a
  match are built.
- The designed history UI / detail view (only a minimal read-only list exists)
- Profile **editing** — the handle rename UI and stats (the display name can
  be changed: the pencil on Profile, `components/displayNameEditor.tsx`). `claim_username`
  already enforces the rules (30-day limit); nothing calls it from the client
  yet. The only setting on Profile is the default deck.
- **Profile pictures of any kind** — not deferred, ruled out. One default
  avatar for everyone.
- Any manual account-linking UI

Match **history is never mirrored locally** — read from Postgres on demand — so
don't build a growing on-device history store. Local persistence is bounded to:
the encrypted auth **session** (LargeSecureStore), the **offline match state**
(in-progress match + outbox, `lib/localStore.ts`), the one non-sensitive
"last used sign-in method" key (`lib/authPrefs.ts`), the "intro seen" key
(`lib/introPrefs.ts`), when we last asked for a rating (`lib/rating.ts`), and the **card catalog
cache** (`lib/catalog.ts` — public reference data, one file, replaced
wholesale when the catalog version moves). Don't add more.

Also: don't add local persistence for **guest** matches. It looks like a
kindness and it isn't — anything durable a guest produces has to be either
migrated at login (merge logic, which this design exists to avoid) or thrown
away later anyway, more confusingly.

These are specced in `SPEC.md` and sequenced — build them when their roadmap
step begins, not ahead of it.

## Design handoffs

Screens come from Claude Design as web structure (HTML/CSS). Always

implement them in React Native (View/Text/NativeWind) against the

existing components and tokens — never paste web markup, never introduce

inline hex. Map every design color to a token in tailwind.config.js; if a

needed color has no token, add one rather than hardcoding it.
