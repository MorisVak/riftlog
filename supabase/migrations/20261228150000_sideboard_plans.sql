-- Sideboard guide: what a player sides in and out against a legend, or, as a
-- general plan, against one or two domains (for legends without their own).
--
-- A plan belongs to a DECK, not to one of its versions, so editing the deck
-- keeps the guide (the app marks cards that are no longer in the list). One
-- legend can have several plans, told apart by `name` (the kind of deck they
-- play: "Aggro", "Control"). The legend is stored by card name, as everywhere
-- outside the catalog. Private: only its owner ever reads it.
--
-- Plans are plain rows the owner writes directly under RLS; nothing pins them.

create table public.sideboard_plans (
  id uuid primary key default gen_random_uuid(),
  deck_id uuid not null,
  owner_id uuid not null default auth.uid(),
  legend text
    check (legend = btrim(legend) and char_length(legend) between 1 and 120),
  -- A general plan's one or two domains; empty for a legend's plan.
  domains text[] not null default '{}'
    check (domains <@ array['fury', 'calm', 'mind', 'body', 'chaos', 'order']
           and cardinality(domains) <= 2
           and (cardinality(domains) < 2 or domains[1] <> domains[2])),
  -- The archetype; empty when one plan is enough.
  name text not null default ''
    check (name = btrim(name) and char_length(name) <= 40),
  -- CardRef[], as in a deck list.
  cards_out jsonb not null default '[]'
    check (jsonb_typeof(cards_out) = 'array' and octet_length(cards_out::text) <= 8192),
  cards_in jsonb not null default '[]'
    check (jsonb_typeof(cards_in) = 'array' and octet_length(cards_in::text) <= 8192),
  -- {"out": CardRef[], "in": CardRef[]} for going second, when it differs; the
  -- lists above are then for going first. Null = one list for both.
  going_second jsonb
    check (going_second is null
           or (jsonb_typeof(going_second) = 'object'
               and coalesce(jsonb_typeof(going_second -> 'out'), '') = 'array'
               and coalesce(jsonb_typeof(going_second -> 'in'), '') = 'array'
               and octet_length(going_second::text) <= 16384)),
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Against a legend or against domains, never both or neither.
  check ((legend is null) = (cardinality(domains) > 0)),
  -- Only for a deck of the same owner; gone with the account.
  foreign key (deck_id, owner_id) references public.decks (id, owner_id) on delete cascade
);

create index sideboard_plans_deck_idx on public.sideboard_plans (deck_id, created_at);

create trigger sideboard_plans_set_updated_at
  before update on public.sideboard_plans
  for each row execute function public.set_updated_at();

-- At most 100 plans per deck: far more than there are matchups, and a stop
-- for anything that writes rows without end.
create or replace function public.limit_sideboard_plans()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.sideboard_plans p where p.deck_id = new.deck_id) >= 100
     and not exists (select 1 from public.sideboard_plans p where p.id = new.id) then
    raise exception 'too_many_plans' using errcode = '22023';
  end if;
  return new;
end;
$$;
revoke all on function public.limit_sideboard_plans() from public, anon, authenticated;

create trigger sideboard_plans_limit
  before insert on public.sideboard_plans
  for each row execute function public.limit_sideboard_plans();

alter table public.sideboard_plans enable row level security;

create policy "sideboard_plans: owner can select" on public.sideboard_plans
  for select to authenticated using (owner_id = auth.uid());
create policy "sideboard_plans: owner can insert" on public.sideboard_plans
  for insert to authenticated with check (owner_id = auth.uid());
create policy "sideboard_plans: owner can update" on public.sideboard_plans
  for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "sideboard_plans: owner can delete" on public.sideboard_plans
  for delete to authenticated using (owner_id = auth.uid());

revoke all on public.sideboard_plans from anon, authenticated;
grant select, insert, update, delete on public.sideboard_plans to authenticated;
