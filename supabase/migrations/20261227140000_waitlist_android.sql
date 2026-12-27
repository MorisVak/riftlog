-- The launch email asks waitlist people whether they want one more email when
-- Riftlog is out on Android. Each row gets a random token for the link in that
-- email (riftlog.net/android#<token>); pressing the button there stamps
-- `android_requested_at`, which is the consent for the second email.
--
-- After the launch email, rows without the stamp are deleted, as the privacy
-- policy promises. The token is an unguessable uuid, so it needs no rate limit,
-- and the RPC never returns an address.

alter table public.waitlist
  add column android_token uuid not null default gen_random_uuid() unique,
  add column android_requested_at timestamptz;

create or replace function public.request_android_email(p_token uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- A second press keeps the first time.
  update public.waitlist
    set android_requested_at = coalesce(android_requested_at, now())
    where android_token = p_token;
  return case when found then 'ok' else 'not_found' end;
end;
$$;

revoke all on function public.request_android_email(uuid) from public, anon, authenticated;
grant execute on function public.request_android_email(uuid) to anon, authenticated;
