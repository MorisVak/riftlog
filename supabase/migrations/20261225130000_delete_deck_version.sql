-- Deleting one old version of a deck.
--
-- Soft, like delete_deck: matches pin deck_versions.id (matches.deck_version_id),
-- and a match keeps showing the exact list it was played with. The version is
-- stamped archived_at and leaves the deck's version list; its row stays until
-- the account is deleted (auth.users cascade). Numbers don't shift: the client
-- still reads archived rows to count "Version N".
--
-- Clients still have no direct write to deck_versions; this RPC is the one
-- way in, and the list itself stays immutable.

alter table public.deck_versions add column archived_at timestamptz;

-- ============================================================================
-- delete_deck_version: archive one of the caller's own earlier versions.
-- Idempotent. Raises 'not_found' (P0002) for a version that doesn't exist,
-- isn't the caller's, or belongs to a deleted deck; 'current_version' (22023)
-- for the deck's current one — a deck always has a list.
-- ============================================================================
create or replace function public.delete_deck_version(p_version_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.require_account();
  cur_version uuid;
begin
  -- Lock the deck row, as update_deck_list does, so the current version
  -- can't move while we check it.
  select d.current_version_id into cur_version
    from public.decks d
    join public.deck_versions v on v.deck_id = d.id
    where v.id = p_version_id and d.owner_id = uid and d.archived_at is null
    for update of d;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if cur_version = p_version_id then
    raise exception 'current_version' using errcode = '22023';
  end if;

  update public.deck_versions
    set archived_at = now()
    where id = p_version_id and archived_at is null;
end;
$$;

revoke all on function public.delete_deck_version(uuid) from public, anon;
grant execute on function public.delete_deck_version(uuid) to authenticated;
