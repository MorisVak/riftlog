-- Rune printings our sources (Riftcodex, Riot's gallery and API) don't carry,
-- such as RAD-R01b and SFD-R02b. Decks using them showed the runes as unknown
-- cards. The list of codes was checked against Piltover Archive's rune page on
-- 2026-12-27 (codes only, none of its pictures).
--
-- Each row shows art we already have: the same picture where the printing
-- reuses it (SFD's alt arts are Origins', OGN's `b` is the Nexus Night promo),
-- else the normal rune of the same set, else of Origins. Sets since
-- Spiritforged number the runes alike, R01 Fury to R06 Order.
-- `source = 'manual'`: the importer reports these as conflicts and leaves them
-- alone. For the real art later, replace the row's `storage_path`, or hand it
-- over by setting its `source`.
with runes (name_key, num, origins) as (values
  ('fury rune', 'R01', '007'), ('calm rune', 'R02', '042'),
  ('mind rune', 'R03', '089'), ('body rune', 'R04', '126'),
  ('chaos rune', 'R05', '166'), ('order rune', 'R06', '214')
),
wanted (name_key, set_code, num, variant, art) as (
  select r.name_key, s.code, r.num, v.variant,
    case when s.code = 'SFD' and v.variant = 'a' then 'OGN-' || r.origins || 'a'
         when s.code in ('SFD', 'UNL') then 'OGN-' || r.origins
         else s.code || '-' || r.num end
  from runes r
  cross join (values ('SFD'), ('UNL'), ('VEN'), ('RAD')) as s (code)
  cross join (values (''), ('a'), ('b'), ('c')) as v (variant)
  where v.variant <> 'c' or s.code = 'RAD'
  union all
  select r.name_key, 'OGN', r.origins, 'b', 'OPP-OGN-' || r.origins || 'b' from runes r
)
insert into public.card_printings
  (code, card_id, set_code, collector_number, variant, alt_art, printed_text,
   image_url, storage_path, rarity, orientation, source, status)
select
  w.set_code || '-' || w.num || w.variant,
  c.id, w.set_code, w.num, w.variant, w.variant <> '', '',
  art.image_url, art.storage_path,
  case when w.variant = '' then 'Common' else 'Showcase' end,
  'portrait', 'manual', 'released'
from wanted w
join public.cards c on c.name_key = w.name_key and c.type = 'Rune'
join public.card_printings art on art.code = w.art
on conflict (code) do nothing;
