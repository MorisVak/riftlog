-- Card bans: which cards Riot has banned, per format, and from when.
--
-- Part of the card catalog: anyone may read it, only catalog admins write it
-- (or the dashboard). Every change bumps catalog_meta.version, so the app
-- refetches and marks decks with banned cards. The importer never touches
-- this table — Riftcodex carries no ban list. A ban wave is new rows here
-- (Table Editor or SQL); a lifted ban is a deleted row.
--
-- `format`: 'standard' (1v1 constructed — what the app checks) or '2v2'
-- (Riot's 2v2 list: every Standard ban plus a few of its own, kept here so
-- the data is complete).
--
-- Seeded with Riot's Rules Hub lists as of 2026-11-23
-- (playriftbound.com/en-us/rules-hub/, "Constructed Format Legality").

create table public.card_bans (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards (id) on delete cascade,
  format text not null default 'standard' check (format in ('standard', '2v2')),
  effective_on date not null,
  source_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (card_id, format)
);
create index card_bans_card_idx on public.card_bans (card_id);

-- updated_at and the catalog version, as on the other catalog tables.
create trigger card_bans_set_updated_at before update on public.card_bans
  for each row execute function public.catalog_set_updated_at();
create trigger card_bans_bump_insert after insert on public.card_bans
  referencing new table as new_rows
  for each statement execute function public.catalog_bump_on_insert();
create trigger card_bans_bump_update after update on public.card_bans
  referencing old table as old_rows new table as new_rows
  for each statement execute function public.catalog_bump_on_update();
create trigger card_bans_bump_delete after delete on public.card_bans
  referencing old table as old_rows
  for each statement execute function public.catalog_bump_on_delete();

alter table public.card_bans enable row level security;
revoke all on public.card_bans from public, anon, authenticated;
grant select on public.card_bans to anon, authenticated;
grant insert, update, delete on public.card_bans to authenticated;

create policy "card_bans: anyone can read" on public.card_bans
  for select to anon, authenticated using (true);
create policy "card_bans: admins can insert" on public.card_bans
  for insert to authenticated with check (public.is_catalog_admin());
create policy "card_bans: admins can update" on public.card_bans
  for update to authenticated
  using (public.is_catalog_admin()) with check (public.is_catalog_admin());
create policy "card_bans: admins can delete" on public.card_bans
  for delete to authenticated using (public.is_catalog_admin());

-- The seed: one statement, so the catalog version moves once.
insert into public.card_bans (card_id, format, effective_on, source_note)
select c.id, b.format, b.effective_on::date, b.note
from (values
  ('called shot',               'standard', '2026-03-31', 'Riot ban list, 2026-03-31'),
  ('draven, vanquisher',        'standard', '2026-03-31', 'Riot ban list, 2026-03-31'),
  ('fight or flight',           'standard', '2026-03-31', 'Riot ban list, 2026-03-31'),
  ('scrapheap',                 'standard', '2026-03-31', 'Riot ban list, 2026-03-31'),
  ('reaver''s row',             'standard', '2026-03-31', 'Riot ban list, 2026-03-31'),
  ('the dreaming tree',         'standard', '2026-03-31', 'Riot ban list, 2026-03-31'),
  ('obelisk of power',          'standard', '2026-03-31', 'Riot ban list, 2026-03-31'),
  ('stealthy pursuer',          'standard', '2026-07-24', 'Riot ban list, 2026-07-24'),
  ('the arena''s greatest',     'standard', '2026-07-24', 'Riot ban list, 2026-07-24'),
  ('aspirant''s climb',         'standard', '2026-07-24', 'Riot ban list, 2026-07-24'),
  ('ekko, recurrent',           'standard', '2026-09-18', 'Riot ban list, 2026-09-18'),
  ('stacked deck',              'standard', '2026-09-18', 'Riot ban list, 2026-09-18'),
  ('riven, broken blade',       'standard', '2026-11-23', 'Radiance ban list, announced 2026-11-13'),
  ('zhonya''s hourglass',       'standard', '2026-11-23', 'Radiance ban list, announced 2026-11-13'),
  ('stellacorn herder',         'standard', '2026-11-23', 'Radiance ban list, announced 2026-11-13'),
  ('nocturne, horrifying',      'standard', '2026-11-23', 'Radiance ban list, announced 2026-11-13'),
  ('rhasa the sunderer',        'standard', '2026-11-23', 'Radiance ban list, announced 2026-11-13'),
  ('brynhir thundersong',       'standard', '2026-11-23', 'Radiance ban list, announced 2026-11-13'),
  ('dazzling aurora',           'standard', '2026-11-23', 'Radiance ban list, announced 2026-11-13'),
  ('baited hook',               'standard', '2026-11-23', 'Radiance ban list, announced 2026-11-13'),
  ('emperor''s dais',           'standard', '2026-11-23', 'Radiance ban list, announced 2026-11-13'),
  ('star spring',               'standard', '2026-11-23', 'Radiance ban list, announced 2026-11-13'),
  -- 2v2: the Standard list, plus Master Yi - Wuju Bladesman.
  ('called shot',               '2v2', '2026-03-31', 'Riot ban list, 2026-03-31'),
  ('draven, vanquisher',        '2v2', '2026-03-31', 'Riot ban list, 2026-03-31'),
  ('fight or flight',           '2v2', '2026-03-31', 'Riot ban list, 2026-03-31'),
  ('scrapheap',                 '2v2', '2026-03-31', 'Riot ban list, 2026-03-31'),
  ('reaver''s row',             '2v2', '2026-03-31', 'Riot ban list, 2026-03-31'),
  ('the dreaming tree',         '2v2', '2026-03-31', 'Riot ban list, 2026-03-31'),
  ('obelisk of power',          '2v2', '2026-03-31', 'Riot ban list, 2026-03-31'),
  ('stealthy pursuer',          '2v2', '2026-07-24', 'Riot ban list, 2026-07-24'),
  ('the arena''s greatest',     '2v2', '2026-07-24', 'Riot ban list, 2026-07-24'),
  ('aspirant''s climb',         '2v2', '2026-07-24', 'Riot ban list, 2026-07-24'),
  ('master yi, wuju bladesman', '2v2', '2026-07-24', 'Riot 2v2 ban list, 2026-07-24'),
  ('ekko, recurrent',           '2v2', '2026-09-18', 'Riot ban list, 2026-09-18'),
  ('stacked deck',              '2v2', '2026-09-18', 'Riot ban list, 2026-09-18'),
  ('riven, broken blade',       '2v2', '2026-11-23', 'Radiance ban list, announced 2026-11-13'),
  ('zhonya''s hourglass',       '2v2', '2026-11-23', 'Radiance ban list, announced 2026-11-13'),
  ('stellacorn herder',         '2v2', '2026-11-23', 'Radiance ban list, announced 2026-11-13'),
  ('nocturne, horrifying',      '2v2', '2026-11-23', 'Radiance ban list, announced 2026-11-13'),
  ('rhasa the sunderer',        '2v2', '2026-11-23', 'Radiance ban list, announced 2026-11-13'),
  ('brynhir thundersong',       '2v2', '2026-11-23', 'Radiance ban list, announced 2026-11-13'),
  ('dazzling aurora',           '2v2', '2026-11-23', 'Radiance ban list, announced 2026-11-13'),
  ('baited hook',               '2v2', '2026-11-23', 'Radiance ban list, announced 2026-11-13'),
  ('emperor''s dais',           '2v2', '2026-11-23', 'Radiance ban list, announced 2026-11-13'),
  ('star spring',               '2v2', '2026-11-23', 'Radiance ban list, announced 2026-11-13')
) as b (name_key, format, effective_on, note)
join public.cards c on c.name_key = b.name_key;

-- Every seeded name must have matched a card; fail the migration otherwise.
do $$
begin
  if (select count(*) from public.card_bans) <> 45 then
    raise exception 'card_bans seed: expected 45 rows, got %',
      (select count(*) from public.card_bans);
  end if;
end;
$$;
