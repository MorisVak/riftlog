-- A deck keeps its newest 20 versions, plus every version a match was played
-- with. Building in the app makes many small saves (one rune swapped), and each
-- one is a whole list.
--
-- The rest are emptied, not deleted: the row stays as an archived version with
-- an empty list (~150 bytes instead of ~2 KB). So the client's "Version N"
-- (its place among all rows) never shifts, and a match saved late from an
-- offline phone still finds the version it names.
--
-- Same signature and results as before; only the clean-up at the end is new.
-- Nothing changes for existing decks until their next save.

create or replace function public.update_deck_list(p_deck_id uuid, p_list jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  keep constant integer := 20;
  empty_list constant jsonb := '{"legend": null, "champion": null, "main": [], "battlefields": [], "runes": [], "sideboard": [], "additionalLegends": []}';
  uid uuid := public.require_account();
  cur_version uuid;
  cur_list jsonb;
  new_version uuid;
begin
  if p_list is null or not public.is_deck_list(p_list) then
    raise exception 'invalid_list' using errcode = '22023';
  end if;

  -- Lock the deck row so two concurrent edits serialize.
  select d.current_version_id into cur_version
    from public.decks d
    where d.id = p_deck_id and d.owner_id = uid and d.archived_at is null
    for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  select v.list into cur_list from public.deck_versions v where v.id = cur_version;
  if cur_list = p_list then
    return cur_version;
  end if;

  insert into public.deck_versions (deck_id, owner_id, list)
  values (p_deck_id, uid, p_list)
  returning id into new_version;

  update public.decks set current_version_id = new_version where id = p_deck_id;

  -- Beyond the newest `keep`: empty what no match was played with. Deleted
  -- versions don't use up the places of the ones still in the list.
  update public.deck_versions v
    set list = empty_list, archived_at = coalesce(v.archived_at, now())
    where v.deck_id = p_deck_id
      and v.id <> new_version
      and v.list <> empty_list
      and v.id not in (
        select n.id from public.deck_versions n
          where n.deck_id = p_deck_id
          order by n.created_at desc, n.id desc
          limit keep
      )
      and v.id not in (
        select n.id from public.deck_versions n
          where n.deck_id = p_deck_id and n.archived_at is null
          order by n.created_at desc, n.id desc
          limit keep
      )
      and not exists (
        select 1 from public.matches m where m.user_id = uid and m.deck_version_id = v.id
      );

  return new_version;
end;
$$;

revoke all on function public.update_deck_list(uuid, jsonb) from public, anon;
grant execute on function public.update_deck_list(uuid, jsonb) to authenticated;
