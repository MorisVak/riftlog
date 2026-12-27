-- Card data that was wrong or missing, found while building the deckbuilder
-- (it only offers cards of the legend's domains, so a wrong domain hides a
-- card or offers it to the wrong deck).
--
-- Compared with Riot's API (riftbound/content/v1/contents, 1.5.23) on
-- 2026-12-27. The Radiance rows came from Riot's gallery before release; for
-- eleven of them the API has no domain either, so those are read off the
-- printed cards. `manually_edited`: imports leave these cards alone.

with fix (code, domains) as (values
  ('RAD-009', array['Fury']), -- Antagonistic Apparatus
  ('RAD-001', array['Fury']), -- Amateur Demolitionist
  ('RAD-111', array['Chaos']), -- Mechanical Bandit
  ('RAD-017', array['Fury']), -- Detonation Amplifier
  ('RAD-022', array['Fury']), -- Whirling Twirligig
  ('RAD-041', array['Calm']), -- Hush
  ('RAD-106', array['Chaos']), -- The Good Stuff
  ('RAD-134', array['Order']), -- Raucous Anthem
  ('RAD-123', array['Order']), -- Protector's Shield
  ('RAD-093', array['Chaos']), -- Disposal Expert
  ('RAD-024', array['Calm']), -- Blossoming Dreamroot
  ('RAD-067', array['Mind']), -- Clocktower Guardian
  ('RAD-108', array['Chaos']), -- Bushwhack Trap
  ('RAD-121', array['Order']), -- One-Two Punch
  ('RAD-104', array['Chaos']), -- Pitiless Stalker
  ('RAD-006', array['Fury']), -- Scorched Earth
  ('RAD-012', array['Fury']), -- Runeblade Anvil
  ('RAD-047', array['Mind']), -- Fanfare
  ('RAD-016', array['Fury']), -- Coalesced Energy
  ('RAD-081', array['Body']), -- Elnuk Herd
  ('RAD-004', array['Fury']), -- Brawl
  ('RAD-102', array['Chaos']), -- Demon Shade
  ('RAD-049', array['Mind']), -- Industrious Mechsmith
  ('RAD-026', array['Calm']), -- Entrenched Boar
  ('RAD-073', array['Body']) -- Pillaged Armory
)
update public.cards c
set domains = fix.domains, manually_edited = true
from fix
join public.card_printings p on p.code = fix.code
where c.id = p.card_id and c.domains is distinct from fix.domains;

-- Whirlwind costs 4 energy, not 3.
update public.cards c
set energy = 4, manually_edited = true
from public.card_printings p
where p.code = 'OGN-187' and c.id = p.card_id and c.energy is distinct from 4;

-- The might bonus of equipment, which Riftcodex doesn't carry.
with fix (code, might) as (values
  ('SFD-102', 1), -- Hexdrinker
  ('SFD-016', 0), -- Recurve Bow
  ('SFD-042', 1), -- Brutalizer
  ('SFD-134', 1), -- Cull
  ('SFD-139', 2), -- Edge of Night
  ('SFD-073', 1), -- Experimental Hexplate
  ('SFD-033', 1), -- Doran's Shield
  ('SFD-133', 2), -- Boots of Swiftness
  ('SFD-064', 0), -- Cloth Armor
  ('SFD-086', 2), -- World Atlas
  ('SFD-150', 2), -- Last Rites
  ('SFD-059', 0), -- Svellsongur
  ('SFD-115', 2), -- Trinity Force
  ('SFD-161', 3), -- B.F. Sword
  ('SFD-118', 2), -- Boneshiver
  ('SFD-186', 3), -- Spinning Axe
  ('SFD-030', 2), -- Skyfall of Areion
  ('SFD-124', 1), -- Doran's Ring
  ('SFD-191', 3), -- Rabadon's Deathcrown
  ('SFD-056', 3), -- Sterak's Gage
  ('SFD-192', 2), -- Shurelya's Requiem
  ('SFD-022', 2), -- Long Sword
  ('SFD-095', 2), -- Doran's Blade
  ('SFD-178', 4), -- Blade of the Ruined King
  ('SFD-009', 0), -- Serrated Dirk
  ('SFD-153', 0), -- Eye of the Herald
  ('SFD-051', 1), -- Guardian Angel
  ('SFD-172', 1), -- Sacred Shears
  ('SFD-090', 2), -- The Zero Drive
  ('SFD-190', 3), -- Forgefire Cape
  ('SFD-108', 1), -- Warmog's Armor
  ('UNL-158', 2), -- Shepherd's Heirloom
  ('UNL-039', 1), -- Soul Sword
  ('UNL-019', 4), -- Blighted Battleaxe
  ('UNL-188', 3), -- Hextech Gauntlets
  ('UNL-096', 2), -- Hunter's Machete
  ('VEN-027', 1), -- Hand Hammer
  ('VEN-073', 2), -- Jagged Cutlass
  ('VEN-011', 1), -- Pendulum Blade
  ('VEN-137', 0) -- Shady Spectacles
)
update public.cards c
set might = fix.might, manually_edited = true
from fix
join public.card_printings p on p.code = fix.code
where c.id = p.card_id and c.might is distinct from fix.might;
