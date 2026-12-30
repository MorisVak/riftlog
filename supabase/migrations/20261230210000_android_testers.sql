-- Sign-up for the closed Android test (riftlog.net/android-test). Google wants
-- at least 12 testers for 14 days in a row before a new app can be published.
-- Kept apart from `waitlist`: those people were promised one launch email.
--
-- Same shape as the waitlist: called as `anon`, no table privileges, a global
-- rate limit without any visitor identity. The page also shows how many people
-- signed up, so the count (and only the count) is public.

create table public.android_testers (
  -- The address of the Google account on their phone. Trimmed, lowercase.
  email text primary key
    check (
      email = lower(btrim(email))
      and char_length(email) between 3 and 254
      and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    ),
  -- When they signed up = when they gave consent.
  created_at timestamptz not null default now(),
  -- Which privacy policy text they agreed to.
  privacy_version text not null
    check (char_length(privacy_version) between 1 and 40),
  -- When the invitation went out (supabase/emails/send-tester-invites.mjs).
  invited_at timestamptz
);
alter table public.android_testers enable row level security;

-- Burst log for the global rate limit. No email or IP in it.
create table public.android_tester_attempts (
  created_at timestamptz not null default now()
);
alter table public.android_tester_attempts enable row level security;

create index android_tester_attempts_created_idx
  on public.android_tester_attempts (created_at);

revoke all on public.android_testers, public.android_tester_attempts
  from public, anon, authenticated;

-- Sign up. Global limit: 30 attempts per 10 minutes. An address that is
-- already on the list answers `ok` too.
create or replace function public.join_android_test(p_email text, p_privacy_version text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_version text := btrim(coalesce(p_privacy_version, ''));
begin
  if char_length(v_email) not between 3 and 254
     or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    return 'invalid_email';
  end if;
  if char_length(v_version) not between 1 and 40 then
    raise exception 'invalid privacy_version' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('android_testers', 0));

  delete from public.android_tester_attempts where created_at < now() - interval '1 hour';

  if (select count(*) from public.android_tester_attempts
        where created_at > now() - interval '10 minutes') >= 30 then
    return 'rate_limited';
  end if;

  insert into public.android_tester_attempts default values;
  insert into public.android_testers (email, privacy_version)
    values (v_email, v_version)
    on conflict (email) do nothing;
  return 'ok';
end;
$$;

-- How many people signed up, for the page's progress bar.
create or replace function public.android_tester_count()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.android_testers;
$$;

revoke all on function public.join_android_test(text, text) from public, anon, authenticated;
revoke all on function public.android_tester_count() from public, anon, authenticated;
grant execute on function public.join_android_test(text, text) to anon, authenticated;
grant execute on function public.android_tester_count() to anon, authenticated;
