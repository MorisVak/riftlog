-- The bench: cards a player is still thinking about, kept with a deck.
--
-- It belongs to the DECK, not to one of its versions: parking a card isn't a
-- deck edit, so it makes no version and never shows up in "Show changes" or in
-- a match. Owner-only like the rest of the row. Existing decks start with an
-- empty one; app versions that don't know it are unaffected.

alter table public.decks
  add column bench jsonb not null default '[]'
    -- CardRef[], as in a deck list.
    check (jsonb_typeof(bench) = 'array' and octet_length(bench::text) <= 65536);

-- Written directly, like the name.
grant update (bench) on public.decks to authenticated;
