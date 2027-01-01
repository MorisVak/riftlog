-- Someone who deletes their account disappears from their opponents' matches
-- too: the match stays, their name becomes "Opponent" (the app's word for a
-- player without a name). On auth.users rather than in delete_my_account(), so
-- it also covers an account deleted by hand, and BEFORE, because the rooms that
-- link the two matches go with the account.
create or replace function public.forget_deleted_player()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.matches m
    set players = (
      select jsonb_agg(
        case when p.value ->> 'id' = 'p2'
          then p.value || jsonb_build_object('name', 'Opponent') else p.value end
        order by p.ordinality)
      from jsonb_array_elements(m.players) with ordinality p)
    from public.match_rooms r
    where (r.host_id = old.id and m.id = r.guest_match_id and m.user_id = r.guest_id)
       or (r.guest_id = old.id and m.id = r.host_match_id and m.user_id = r.host_id);
  return old;
end;
$$;

revoke all on function public.forget_deleted_player() from public, anon, authenticated;

create trigger forget_deleted_player
  before delete on auth.users
  for each row execute function public.forget_deleted_player();
