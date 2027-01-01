-- Match mode: one phone keeps score, both players get the match.
--
-- A room links two accounts for one match. The host opens it (a QR code or its
-- six-character code), the other player joins, picks a deck or a legend and
-- says they're ready. When the host's match is saved, the other player gets
-- their own copy, seen from their side. The two copies are independent:
-- notes, deleting and decks belong to whoever owns the copy.
--
-- Everything goes through RPCs: the table has no policies and no grants.

create table public.match_rooms (
  id uuid primary key default gen_random_uuid(),
  -- Null once nobody can join any more.
  code text unique check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  code_expires_at timestamptz not null default now() + interval '3 hours',
  best_of smallint not null default 1 check (best_of in (1, 3)),

  host_id uuid not null references auth.users (id) on delete cascade,
  host_legend jsonb,
  -- The client's Match.id; the row itself arrives when the match is over.
  host_match_id uuid unique,
  host_share boolean not null default false,

  guest_id uuid references auth.users (id) on delete cascade,
  guest_legend jsonb,
  guest_deck_version_id uuid,
  guest_match_id uuid unique,
  guest_share boolean not null default false,
  guest_ready boolean not null default false,

  -- A rematch gets a room of its own, made from the first one.
  rematch_of uuid references public.match_rooms (id) on delete set null,

  created_at timestamptz not null default now(),
  started_at timestamptz,
  -- The other player has their copy.
  delivered_at timestamptz,

  check (guest_id is null or guest_id <> host_id),
  check (not guest_ready or guest_id is not null),
  foreign key (guest_id, guest_deck_version_id) references public.deck_versions (owner_id, id)
);
alter table public.match_rooms enable row level security;
revoke all on public.match_rooms from public, anon, authenticated;
create index match_rooms_host_idx on public.match_rooms (host_id);
create index match_rooms_rematch_idx on public.match_rooms (rematch_of) where rematch_of is not null;
create index match_rooms_guest_idx on public.match_rooms (guest_id) where guest_id is not null;

-- Whether new matches start with your deck shared. Off unless you switch it on.
alter table public.profiles add column share_decks boolean not null default false;
grant update (share_decks) on public.profiles to authenticated;

-- Wrong codes, so nobody can try them all. Purged hourly.
create table public.match_room_attempts (
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.match_room_attempts enable row level security;
revoke all on public.match_room_attempts from public, anon, authenticated;
create index match_room_attempts_user_idx on public.match_room_attempts (user_id, created_at);

-- ============================================================================
-- Helpers (not callable by clients)
-- ============================================================================

-- A legend as the client sends it: a small card reference, or nothing.
create or replace function public.room_legend(p_legend jsonb)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_legend is null or jsonb_typeof(p_legend) = 'null' then
    return null;
  end if;
  if jsonb_typeof(p_legend) <> 'object'
     or jsonb_typeof(p_legend -> 'name') is distinct from 'string'
     or octet_length(p_legend::text) > 500 then
    raise exception 'invalid_legend' using errcode = '22023';
  end if;
  return jsonb_build_object('name', p_legend -> 'name', 'code', p_legend -> 'code', 'count', 1);
end;
$$;

create or replace function public.new_room_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  -- 32 characters, none of them easy to mix up (no I, O, 0, 1).
  letters constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea;
  result text;
begin
  loop
    -- The first six bytes of a v4 uuid are fully random.
    bytes := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
    select string_agg(substr(letters, get_byte(bytes, i) % 32 + 1, 1), '' order by i)
      into result from generate_series(0, 5) i;
    exit when not exists (select 1 from public.match_rooms where code = result);
  end loop;
  return result;
end;
$$;

-- The room as one of its two players sees it.
create or replace function public.room_json(r public.match_rooms, p_uid uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', r.id,
    'role', case when r.host_id = p_uid then 'host' else 'guest' end,
    'code', case when r.host_id = p_uid and r.code_expires_at > now() then r.code end,
    'bestOf', r.best_of,
    'hostName', (select display_name from public.profiles where id = r.host_id),
    'hostLegend', r.host_legend,
    'guestName', (select display_name from public.profiles where id = r.guest_id),
    'guestReady', r.guest_ready,
    -- The host sees the legend once the other player is ready, not while
    -- they're still choosing.
    'guestLegend', case when r.guest_ready or r.guest_id = p_uid then r.guest_legend end,
    'started', r.started_at is not null,
    'finished', exists (select 1 from public.matches m where m.id = r.host_match_id),
    'delivered', r.delivered_at is not null,
    'matchId', case when r.host_id = p_uid then r.host_match_id else r.guest_match_id end
  );
$$;

-- p1 and p2 swapped: the host's side seen from the other chair.
create or replace function public.other_side(p_id text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_id when 'p1' then 'p2' when 'p2' then 'p1' end;
$$;

-- Give the other player their copy, once: the host's match is saved and the
-- other player is ready. The caller holds the room's row lock.
create or replace function public.copy_match_to_guest(p_room uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.match_rooms;
  m public.matches;
  copy_id uuid := gen_random_uuid();
  host_player jsonb;
  guest_player jsonb;
  host_name text;
  guest_name text;
  device record;
  outcome text;
begin
  select * into r from public.match_rooms where id = p_room;
  if r.delivered_at is not null then
    return true;
  end if;
  if r.guest_id is null or not r.guest_ready or r.host_match_id is null then
    return false;
  end if;
  select * into m from public.matches where id = r.host_match_id and user_id = r.host_id;
  if not found or not exists (select 1 from public.games where match_id = m.id) then
    return false;
  end if;

  select display_name into host_name from public.profiles where id = r.host_id;
  select display_name into guest_name from public.profiles where id = r.guest_id;
  select value into host_player from jsonb_array_elements(m.players) where value ->> 'id' = 'p1';
  select value into guest_player from jsonb_array_elements(m.players) where value ->> 'id' = 'p2';

  insert into public.matches (
    id, user_id, best_of, winner_id, players, started_at, ended_at,
    time_limit_seconds, clock_paused_ms, deck_version_id
  ) values (
    copy_id, r.guest_id, m.best_of, public.other_side(m.winner_id),
    jsonb_build_array(
      coalesce(guest_player, '{}') || jsonb_strip_nulls(jsonb_build_object(
        'id', 'p1', 'name', coalesce(guest_name, 'You'), 'legend', r.guest_legend)),
      -- Never the host's deck, should a client ever send it along.
      (coalesce(host_player, '{}') - 'deck') || jsonb_strip_nulls(jsonb_build_object(
        'id', 'p2', 'name', coalesce(host_name, 'Opponent')))
    ),
    m.started_at, m.ended_at, m.time_limit_seconds, m.clock_paused_ms,
    r.guest_deck_version_id
  );

  -- Notes stay with the player who wrote them.
  insert into public.games (
    id, match_id, user_id, game_index, scores_at_end, winner_id, started_at, ended_at, events
  )
  select gen_random_uuid(), copy_id, r.guest_id, g.game_index,
    jsonb_build_object('p1', g.scores_at_end -> 'p2', 'p2', g.scores_at_end -> 'p1'),
    public.other_side(g.winner_id), g.started_at, g.ended_at,
    coalesce((
      select jsonb_agg(
        e.value || jsonb_build_object('playerId', public.other_side(e.value ->> 'playerId'))
        order by e.ordinality)
      from jsonb_array_elements(g.events) with ordinality e
    ), '[]'::jsonb)
  from public.games g where g.match_id = m.id;

  update public.match_rooms
    set guest_match_id = copy_id, delivered_at = now(), code = null
    where id = r.id;

  -- The legend they say they played counts in the host's match too (the host
  -- may have guessed), and their name where the host left it blank.
  update public.matches h
    set players = (
      select jsonb_agg(
        case when p.value ->> 'id' = 'p2' then p.value
            || jsonb_build_object('legend', r.guest_legend)
            || case when p.value ->> 'name' = 'Opponent' and guest_name is not null
                 then jsonb_build_object('name', guest_name) else '{}'::jsonb end
          else p.value end
        order by p.ordinality)
      from jsonb_array_elements(h.players) with ordinality p)
    where h.id = m.id;

  -- Tell them. A notification that fails must never cost anyone the match.
  begin
    outcome := case m.winner_id when 'p2' then 'You won' when 'p1' then 'You lost' else 'Draw' end;
    for device in select token from public.push_devices where user_id = r.guest_id loop
      update public.push_devices set last_request = net.http_post(
        url := 'https://exp.host/--/api/v2/push/send',
        headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb,
        body := jsonb_build_object(
          'to', device.token,
          'title', 'Match saved',
          'body', outcome || ' against ' || coalesce(host_name, 'your opponent'),
          'sound', 'default',
          'priority', 'high',
          'data', jsonb_build_object('url', '/matches/' || copy_id)
        ),
        timeout_milliseconds := 10000
      ) where token = device.token;
    end loop;
  exception when others then
    null;
  end;
  return true;
end;
$$;

-- ============================================================================
-- The host
-- ============================================================================

-- Open a room: before a match (no p_match_id) or for one that's already saved.
create or replace function public.create_match_room(
  p_best_of integer, p_legend jsonb default null, p_match_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.require_account();
  r public.match_rooms;
begin
  perform pg_advisory_xact_lock(hashtextextended('room:' || uid::text, 0));
  if p_match_id is null then
    -- One open room at a time: an older one that never started goes.
    delete from public.match_rooms
      where host_id = uid and host_match_id is null and started_at is null;
  else
    if not exists (select 1 from public.matches where id = p_match_id and user_id = uid) then
      raise exception 'not_found' using errcode = 'P0002';
    end if;
    if exists (select 1 from public.match_rooms where guest_match_id = p_match_id) then
      raise exception 'already_shared' using errcode = '22023';
    end if;
    select * into r from public.match_rooms where host_match_id = p_match_id for update;
    if found then
      if r.delivered_at is null then
        update public.match_rooms
          set code = coalesce(code, public.new_room_code()),
              code_expires_at = now() + interval '3 hours'
          where id = r.id returning * into r;
      end if;
      return public.room_json(r, uid);
    end if;
  end if;
  insert into public.match_rooms (code, best_of, host_id, host_legend, host_match_id)
    values (public.new_room_code(), p_best_of, uid, public.room_legend(p_legend), p_match_id)
    returning * into r;
  return public.room_json(r, uid);
end;
$$;

-- The host picked another legend after inviting: the other player sees it too.
create or replace function public.set_room_legend(p_room uuid, p_legend jsonb default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.require_account();
begin
  update public.match_rooms set host_legend = public.room_legend(p_legend)
    where id = p_room and host_id = uid and started_at is null;
end;
$$;

-- The match begins: nobody can join or change their deck any more.
create or replace function public.start_match_room(
  p_room uuid, p_match_id uuid, p_best_of integer, p_legend jsonb default null,
  p_share boolean default false)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.require_account();
begin
  update public.match_rooms
    set started_at = coalesce(started_at, now()), code = null, host_match_id = p_match_id,
        best_of = p_best_of, host_legend = public.room_legend(p_legend), host_share = p_share
    where id = p_room and host_id = uid and guest_ready and delivered_at is null
      and (host_match_id is null or host_match_id = p_match_id);
  return found;
end;
$$;

-- After the host's match is uploaded. Safe to repeat. false = nobody to give it
-- to (they left, or aren't ready yet; then being ready delivers it). A second
-- match from the same room is a rematch: the same two players and decks, for
-- up to 12 hours.
create or replace function public.deliver_match_room(p_room uuid, p_match_id uuid, p_share boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.require_account();
  r public.match_rooms;
  first_room public.match_rooms;
begin
  select * into r from public.match_rooms where id = p_room and host_id = uid for update;
  if not found or not exists (
    select 1 from public.matches where id = p_match_id and user_id = uid
  ) then
    return false;
  end if;
  if r.host_match_id <> p_match_id then
    first_room := r;
    select * into r from public.match_rooms
      where host_match_id = p_match_id and host_id = uid for update;
    if not found then
      if not first_room.guest_ready or first_room.created_at < now() - interval '12 hours'
         or (select count(*) from public.match_rooms where rematch_of = first_room.id) >= 20 then
        return false;
      end if;
      insert into public.match_rooms (
        best_of, host_id, host_legend, host_match_id, host_share, guest_id, guest_legend,
        guest_deck_version_id, guest_share, guest_ready, started_at, rematch_of
      ) values (
        first_room.best_of, uid, first_room.host_legend, p_match_id, p_share,
        first_room.guest_id, first_room.guest_legend, first_room.guest_deck_version_id,
        first_room.guest_share, true, now(), first_room.id
      ) returning * into r;
    end if;
  end if;
  if r.delivered_at is not null then
    return true;
  end if;
  -- start_match_room may never have arrived (no connection at the table).
  update public.match_rooms
    set host_match_id = p_match_id, started_at = coalesce(started_at, now()),
        host_share = case when r.started_at is null then p_share else host_share end
    where id = r.id;
  return public.copy_match_to_guest(r.id);
end;
$$;

-- ============================================================================
-- The other player
-- ============================================================================

-- Returns the room, or {"error": not_found | own_room | full | rate_limited}.
create or replace function public.join_match_room(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.require_account();
  r public.match_rooms;
begin
  perform pg_advisory_xact_lock(hashtextextended('room:' || uid::text, 0));
  if (select count(*) from public.match_room_attempts
        where user_id = uid and created_at > now() - interval '10 minutes') >= 10 then
    return jsonb_build_object('error', 'rate_limited');
  end if;
  select * into r from public.match_rooms
    where code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'))
      and code_expires_at > now()
    for update;
  if not found then
    insert into public.match_room_attempts (user_id) values (uid);
    return jsonb_build_object('error', 'not_found');
  end if;
  if r.host_id = uid then
    return jsonb_build_object('error', 'own_room');
  end if;
  if r.guest_id is not null and r.guest_id <> uid then
    return jsonb_build_object('error', 'full');
  end if;
  update public.match_rooms set guest_id = uid where id = r.id returning * into r;
  return public.room_json(r, uid);
end;
$$;

-- "I'm ready", with a deck or just a legend. false = too late, or the room is gone.
create or replace function public.ready_match_room(
  p_room uuid, p_deck_version_id uuid default null, p_legend jsonb default null,
  p_share boolean default false)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.require_account();
  r public.match_rooms;
  legend jsonb;
begin
  select * into r from public.match_rooms where id = p_room and guest_id = uid for update;
  if not found or r.delivered_at is not null
     or (r.started_at is not null and r.guest_ready) then
    return false;
  end if;
  if p_deck_version_id is not null then
    select public.room_legend(list -> 'legend') into legend from public.deck_versions
      where id = p_deck_version_id and owner_id = uid and archived_at is null;
    if not found then
      raise exception 'invalid_deck' using errcode = '22023';
    end if;
  end if;
  legend := coalesce(legend, public.room_legend(p_legend));
  if legend is null then
    raise exception 'invalid_legend' using errcode = '22023';
  end if;
  update public.match_rooms
    set guest_ready = true, guest_deck_version_id = p_deck_version_id, guest_legend = legend,
        guest_share = p_share and p_deck_version_id is not null
    where id = r.id;
  -- The match may already be over: joined from the finished screen.
  perform public.copy_match_to_guest(r.id);
  return true;
end;
$$;

-- "Change deck", until the host starts.
create or replace function public.unready_match_room(p_room uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.require_account();
begin
  update public.match_rooms set guest_ready = false
    where id = p_room and guest_id = uid and started_at is null and delivered_at is null;
  return found;
end;
$$;

-- ============================================================================
-- Both
-- ============================================================================

-- null = the room is gone.
create or replace function public.match_room(p_room uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := public.require_account();
  r public.match_rooms;
begin
  select * into r from public.match_rooms where id = p_room and uid in (host_id, guest_id);
  if not found then
    return null;
  end if;
  return public.room_json(r, uid);
end;
$$;

-- The host closes the room (also by giving up a match that was never
-- finished); the other player gives their seat back until the match starts.
create or replace function public.leave_match_room(p_room uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.require_account();
begin
  delete from public.match_rooms
    where id = p_room and host_id = uid and delivered_at is null
      and (guest_id is null or not exists (select 1 from public.matches m where m.id = host_match_id));
  update public.match_rooms
    set guest_id = null, guest_ready = false, guest_legend = null,
        guest_deck_version_id = null, guest_share = false
    where id = p_room and guest_id = uid and delivered_at is null
      and (started_at is null or not guest_ready);
end;
$$;

-- The opponent of a saved match, if they have it too. Their deck only if they
-- share it: the version played, never later edits. null = nobody linked.
create or replace function public.match_opponent(p_match_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := public.require_account();
  r public.match_rooms;
  is_host boolean;
  their_match uuid;
  their_share boolean;
  version_id uuid;
  their_deck jsonb;
begin
  select * into r from public.match_rooms
    where delivered_at is not null
      and ((host_id = uid and host_match_id = p_match_id)
        or (guest_id = uid and guest_match_id = p_match_id));
  if not found or not exists (
    select 1 from public.matches where id = p_match_id and user_id = uid
  ) then
    return null;
  end if;
  is_host := r.host_id = uid;
  their_match := case when is_host then r.guest_match_id else r.host_match_id end;
  their_share := case when is_host then r.guest_share else r.host_share end;
  select deck_version_id into version_id from public.matches where id = their_match;
  if their_share and version_id is not null then
    select jsonb_build_object('name', d.name, 'list', v.list) into their_deck
      from public.deck_versions v join public.decks d on d.id = v.deck_id
      where v.id = version_id;
  end if;
  return jsonb_build_object(
    'name', (select display_name from public.profiles
              where id = case when is_host then r.guest_id else r.host_id end),
    'hasDeck', version_id is not null,
    'deck', their_deck,
    'sharing', case when is_host then r.host_share else r.guest_share end
  );
end;
$$;

-- Let the opponent of a saved match see your deck, or stop.
create or replace function public.share_match_deck(p_match_id uuid, p_share boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.require_account();
begin
  update public.match_rooms
    set host_share = case when host_id = uid then p_share else host_share end,
        guest_share = case when guest_id = uid then p_share else guest_share end
    where delivered_at is not null
      and ((host_id = uid and host_match_id = p_match_id)
        or (guest_id = uid and guest_match_id = p_match_id));
  return found;
end;
$$;

-- "Add your deck" on a match saved without one. Any of your decks; the match
-- takes its legend, in the opponent's copy too.
create or replace function public.add_match_deck(p_match_id uuid, p_deck_version_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.require_account();
  legend jsonb;
  other_match uuid;
begin
  select public.room_legend(list -> 'legend') into legend from public.deck_versions
    where id = p_deck_version_id and owner_id = uid and archived_at is null;
  if not found then
    raise exception 'invalid_deck' using errcode = '22023';
  end if;
  update public.matches m
    set deck_version_id = p_deck_version_id,
        players = case when legend is null then m.players else (
          select jsonb_agg(
            case when p.value ->> 'id' = 'p1'
              then p.value || jsonb_build_object('legend', legend) else p.value end
            order by p.ordinality)
          from jsonb_array_elements(m.players) with ordinality p) end
    where m.id = p_match_id and m.user_id = uid and m.deck_version_id is null;
  if not found then
    return false;
  end if;
  select case when host_id = uid then guest_match_id else host_match_id end into other_match
    from public.match_rooms
    where delivered_at is not null
      and ((host_id = uid and host_match_id = p_match_id)
        or (guest_id = uid and guest_match_id = p_match_id));
  if other_match is not null and legend is not null then
    update public.matches m
      set players = (
        select jsonb_agg(
          case when p.value ->> 'id' = 'p2'
            then p.value || jsonb_build_object('legend', legend) else p.value end
          order by p.ordinality)
        from jsonb_array_elements(m.players) with ordinality p)
      where m.id = other_match;
  end if;
  return true;
end;
$$;

-- ============================================================================
-- Notifications for everyone who plays in a room, not only the admin
-- ============================================================================
create or replace function public.register_push_device(p_token text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.require_account();
begin
  insert into public.push_devices (token, user_id) values (p_token, uid)
    on conflict (token) do update set user_id = excluded.user_id, updated_at = now();
  -- The ten phones used last are plenty.
  delete from public.push_devices where user_id = uid and token not in (
    select token from public.push_devices where user_id = uid order by updated_at desc limit 10);
  return true;
end;
$$;

-- ============================================================================
-- Who may call what, and the clean-up
-- ============================================================================
revoke all on function
  public.room_legend(jsonb), public.new_room_code(), public.room_json(public.match_rooms, uuid),
  public.other_side(text), public.copy_match_to_guest(uuid),
  public.create_match_room(integer, jsonb, uuid),
  public.set_room_legend(uuid, jsonb), public.start_match_room(uuid, uuid, integer, jsonb, boolean),
  public.deliver_match_room(uuid, uuid, boolean), public.join_match_room(text),
  public.ready_match_room(uuid, uuid, jsonb, boolean), public.unready_match_room(uuid),
  public.match_room(uuid), public.leave_match_room(uuid), public.match_opponent(uuid),
  public.share_match_deck(uuid, boolean), public.add_match_deck(uuid, uuid)
  from public, anon, authenticated;
grant execute on function
  public.create_match_room(integer, jsonb, uuid),
  public.set_room_legend(uuid, jsonb), public.start_match_room(uuid, uuid, integer, jsonb, boolean),
  public.deliver_match_room(uuid, uuid, boolean), public.join_match_room(text),
  public.ready_match_room(uuid, uuid, jsonb, boolean), public.unready_match_room(uuid),
  public.match_room(uuid), public.leave_match_room(uuid), public.match_opponent(uuid),
  public.share_match_deck(uuid, boolean), public.add_match_deck(uuid, uuid)
  to authenticated;

-- Rooms nobody finished go after a day, started ones after 30 (the scoring
-- phone may be offline for a while), linked ones once neither match is left.
select cron.schedule('purge-match-rooms', '43 * * * *', $$
  delete from public.match_room_attempts where created_at < now() - interval '1 hour';
  delete from public.match_rooms r where
    (r.delivered_at is null and r.started_at is null and r.created_at < now() - interval '1 day')
    or (r.delivered_at is null and r.created_at < now() - interval '30 days')
    or (r.delivered_at is not null and not exists (
      select 1 from public.matches m where m.id in (r.host_match_id, r.guest_match_id)));
$$);
