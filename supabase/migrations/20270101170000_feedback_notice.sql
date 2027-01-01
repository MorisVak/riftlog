-- Tell the feedback admins on their phone that there is new feedback.
--
-- Feedback is anonymous, and its row keeps only the day it was sent. So the
-- notification carries neither its text nor its headline, and it goes out on a
-- 5-minute round rather than the moment someone sends one.
--
-- Sent through Expo's push service (pg_net), which hands it to Apple. Only
-- feedback admins can register a phone for now: /privacy says nothing about
-- notifications yet.

create extension if not exists pg_net;

-- Phones that get notifications. No policies, no grants: RPCs only.
create table public.push_devices (
  token text primary key
    check (token ~ '^Expo(nent)?PushToken\[[^\]]+\]$' and char_length(token) <= 200),
  user_id uuid not null references auth.users (id) on delete cascade,
  updated_at timestamptz not null default now(),
  -- The last notification sent to it (pg_net's request id).
  last_request bigint
);
alter table public.push_devices enable row level security;
revoke all on public.push_devices from public, anon, authenticated;
create index push_devices_user_idx on public.push_devices (user_id);

-- The request that announced it. Null = not announced yet.
alter table public.feedback add column notice_request bigint;
-- What's there already needs no notification.
update public.feedback set notice_request = 0;

-- true = registered, false = not someone who gets notifications.
create or replace function public.register_push_device(p_token text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.require_account();
begin
  if not public.is_feedback_admin(uid) then
    return false;
  end if;
  insert into public.push_devices (token, user_id) values (p_token, uid)
    on conflict (token) do update set user_id = excluded.user_id, updated_at = now();
  return true;
end;
$$;

create or replace function public.remove_push_device(p_token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.require_account();
begin
  delete from public.push_devices where token = p_token and user_id = uid;
end;
$$;

create or replace function public.announce_feedback()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  unread integer;
  device record;
  request bigint;
begin
  -- A phone that no longer has the app.
  delete from public.push_devices d
    using net._http_response r
    where r.id = d.last_request and r.content like '%DeviceNotRegistered%';

  -- A notification that didn't go through is tried again.
  update public.feedback f set notice_request = null
    from net._http_response r
    where r.id = f.notice_request and coalesce(r.status_code, 0) not between 200 and 299;

  if not exists (
    select 1 from public.feedback where read_at is null and notice_request is null
  ) then
    return;
  end if;
  select count(*) into unread from public.feedback where read_at is null;

  for device in
    select d.token from public.push_devices d
      join public.feedback_admins a on a.user_id = d.user_id
  loop
    select net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb,
      body := jsonb_build_object(
        'to', device.token,
        'title', 'New feedback',
        'body', case when unread = 1 then '1 unread message' else unread || ' unread messages' end,
        'sound', 'default',
        'priority', 'high',
        'data', jsonb_build_object('url', '/feedback')
      ),
      timeout_milliseconds := 10000
    ) into request;
    update public.push_devices set last_request = request where token = device.token;
  end loop;

  -- No phone registered yet: it waits.
  if request is not null then
    update public.feedback set notice_request = request
      where read_at is null and notice_request is null;
  end if;
end;
$$;

revoke all on function public.register_push_device(text) from public, anon, authenticated;
grant execute on function public.register_push_device(text) to authenticated;
revoke all on function public.remove_push_device(text) from public, anon, authenticated;
grant execute on function public.remove_push_device(text) to authenticated;
revoke all on function public.announce_feedback() from public, anon, authenticated;

select cron.schedule('announce-feedback', '*/5 * * * *', 'select public.announce_feedback()');
