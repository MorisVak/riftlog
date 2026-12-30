-- Deleting a deck's current version now works too: the deck goes back to the
-- newest version that's left. Only the last one left is refused
-- ('current_version', 22023), since a deck always has a list.
--
-- Still soft: the version is archived, and a match played with it keeps
-- opening it. Same signature, so apps already out there keep working.

create or replace function public.delete_deck_version(p_version_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.require_account();
  deck uuid;
  cur_version uuid;
  back_to uuid;
begin
  -- Lock the deck row, as update_deck_list does, so the current version
  -- can't move while we check it.
  select d.id, d.current_version_id into deck, cur_version
    from public.decks d
    join public.deck_versions v on v.deck_id = d.id
    where v.id = p_version_id and d.owner_id = uid and d.archived_at is null
    for update of d;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  if cur_version = p_version_id then
    select v.id into back_to
      from public.deck_versions v
      where v.deck_id = deck and v.id <> p_version_id and v.archived_at is null
      order by v.created_at desc, v.id desc
      limit 1;
    if back_to is null then
      raise exception 'current_version' using errcode = '22023';
    end if;
    update public.decks set current_version_id = back_to where id = deck;
  end if;

  update public.deck_versions
    set archived_at = now()
    where id = p_version_id and archived_at is null;
end;
$$;

revoke all on function public.delete_deck_version(uuid) from public, anon;
grant execute on function public.delete_deck_version(uuid) to authenticated;
