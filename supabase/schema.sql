-- ============================================================
-- AA Drop Log & Farm Tracker - Supabase PostgreSQL Schema
-- Run this entire script in Supabase SQL Editor for fresh setups
-- ============================================================

-- Enable UUID extension
create extension if not exists "pgcrypto";

-- 1. API Keys (Per Discord User)
create table if not exists public.api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null default 'Default Key',
  api_key text not null unique,
  discord_webhook_url text,
  alert_on_rare boolean not null default true,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

create index if not exists idx_api_keys_user on public.api_keys(user_id);

-- 2. Bot Accounts & Heartbeat Status
create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  bot_name text not null,
  roblox_username text,
  roblox_user_id bigint,
  status text not null default 'lobby' check (status in ('farming', 'lobby', 'offline')),
  current_mode text,
  current_map text,
  current_wave text,
  last_heartbeat timestamptz not null default now(),
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, bot_name)
);

create index if not exists idx_accounts_user on public.accounts(user_id);

-- 3. Run & Drop Logs
create table if not exists public.run_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid references public.accounts(id) on delete set null,
  run_id text,
  bot_name text not null,
  mode text not null default 'Dungeon',
  map_name text not null default 'Unknown',
  result text not null default 'Win' check (result in ('Win', 'Lose')),
  duration_sec integer not null default 0 check (duration_sec >= 0),
  rewards jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_run_logs_user_time on public.run_logs(user_id, created_at desc);
create index if not exists idx_run_logs_user_bot_time on public.run_logs(user_id, bot_name, created_at desc);
create index if not exists idx_run_logs_account on public.run_logs(account_id);
create unique index if not exists idx_run_logs_user_run_id
  on public.run_logs(user_id, run_id)
  where run_id is not null;

-- 4. Inventory Snapshots (Latest balance per bot)
create table if not exists public.inventory_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid not null unique references public.accounts(id) on delete cascade,
  currencies jsonb not null default '{}'::jsonb,
  items jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create index if not exists idx_inventory_snapshots_user on public.inventory_snapshots(user_id);

-- 5. User Share Settings (Revocation version counter)
create table if not exists public.user_share_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  token_version integer not null default 1 check (token_version >= 1),
  updated_at timestamptz not null default now()
);

-- ============================================================
-- Row Level Security (RLS)
-- ============================================================
alter table public.api_keys enable row level security;
alter table public.accounts enable row level security;
alter table public.run_logs enable row level security;
alter table public.inventory_snapshots enable row level security;
alter table public.user_share_settings enable row level security;

create policy "Users manage own api_keys"
  on public.api_keys for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users view own accounts"
  on public.accounts for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users view own run_logs"
  on public.run_logs for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users view own inventory_snapshots"
  on public.inventory_snapshots for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own share_settings"
  on public.user_share_settings for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ============================================================
-- Least-Privilege Grants (no anon table access, no TRUNCATE)
-- ============================================================
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke all on all tables in schema public from authenticated;
revoke all on all sequences in schema public from authenticated;

grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on public.api_keys to authenticated;
grant select, update, delete on public.accounts to authenticated;
grant select, delete on public.run_logs to authenticated;
grant select on public.inventory_snapshots to authenticated;
grant select, insert, update on public.user_share_settings to authenticated;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- ============================================================
-- RPC Functions (service_role only)
-- ============================================================
create or replace function public.merge_inventory_snapshot(
  p_user_id uuid,
  p_account_id uuid,
  p_currencies jsonb,
  p_tower jsonb,
  p_is_lobby boolean,
  p_team jsonb,
  p_units jsonb,
  p_items jsonb,
  p_items_complete boolean,
  p_updated_at timestamptz default now()
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prev_cur jsonb;
  v_prev_items jsonb;
  v_merged_cur jsonb;
  v_prev_tower jsonb;
  v_merged_event_floors jsonb;
  v_resolved_tower jsonb;
  v_incoming_items jsonb;
  v_merged_items jsonb;
  v_incoming_portals jsonb;
  v_incoming_regular jsonb;
  v_existing_portals jsonb;
  v_existing_regular jsonb;
  v_dawn_amount jsonb;
begin
  select currencies, items
    into v_prev_cur, v_prev_items
    from public.inventory_snapshots
   where account_id = p_account_id
   for update;

  v_prev_cur := coalesce(v_prev_cur, '{}'::jsonb);
  v_prev_items := coalesce(v_prev_items, '[]'::jsonb);
  v_merged_cur := v_prev_cur || coalesce(p_currencies, '{}'::jsonb);

  v_prev_tower := case when jsonb_typeof(v_prev_cur -> '_tower') = 'object' then v_prev_cur -> '_tower' else null end;
  if v_prev_tower is not null or (p_tower is not null and jsonb_typeof(p_tower) = 'object') then
    v_merged_event_floors := coalesce(v_prev_tower -> 'event_floors', '{}'::jsonb)
                          || coalesce(p_tower -> 'event_floors', '{}'::jsonb);
    v_resolved_tower := coalesce(v_prev_tower, '{}'::jsonb) || coalesce(p_tower, '{}'::jsonb);
    if v_merged_event_floors <> '{}'::jsonb then
      v_resolved_tower := jsonb_set(v_resolved_tower, '{event_floors}', v_merged_event_floors, true);
    else
      v_resolved_tower := v_resolved_tower - 'event_floors';
    end if;

    if p_is_lobby then
      v_resolved_tower := v_resolved_tower - 'active_room' - 'active_event_floor';
    elsif p_tower is not null and jsonb_typeof(p_tower) = 'object' then
      if p_tower ? 'active_room' then
        v_resolved_tower := jsonb_set(v_resolved_tower, '{active_room}', p_tower -> 'active_room', true);
      else
        v_resolved_tower := v_resolved_tower - 'active_room';
      end if;
      if p_tower ? 'active_event_floor' then
        v_resolved_tower := jsonb_set(v_resolved_tower, '{active_event_floor}', p_tower -> 'active_event_floor', true);
      else
        v_resolved_tower := v_resolved_tower - 'active_event_floor';
      end if;
    end if;

    v_merged_cur := jsonb_set(v_merged_cur, '{_tower}', v_resolved_tower, true);
  end if;

  if p_team is not null and jsonb_typeof(p_team) = 'array' and jsonb_array_length(p_team) > 0 then
    v_merged_cur := jsonb_set(v_merged_cur, '{_team}', p_team, true);
  end if;

  if p_units is not null and jsonb_typeof(p_units) = 'array' and jsonb_array_length(p_units) > 0 then
    v_merged_cur := jsonb_set(v_merged_cur, '{_units}', p_units, true);
  end if;

  v_incoming_items := case when p_items is not null and jsonb_typeof(p_items) = 'array' then p_items else '[]'::jsonb end;

  select elem -> 'amount'
    into v_dawn_amount
    from jsonb_array_elements(v_incoming_items) as elem
   where lower(coalesce(elem ->> 'name', '')) like '%dawn coin%'
     and jsonb_typeof(elem -> 'amount') = 'number'
   limit 1;

  if v_dawn_amount is not null then
    v_merged_cur := jsonb_set(v_merged_cur, '{Dawn Coins}', v_dawn_amount, true);
  end if;

  if p_items_complete then
    select coalesce(jsonb_agg(elem), '[]'::jsonb)
      into v_merged_items
      from jsonb_array_elements(v_incoming_items) as elem
     where lower(coalesce(elem ->> 'name', '')) <> 'portals';
  else
    select coalesce(jsonb_agg(elem), '[]'::jsonb)
      into v_incoming_portals
      from jsonb_array_elements(v_incoming_items) as elem
     where (elem ->> 'category') = 'portal'
        or lower(coalesce(elem ->> 'name', '')) like '%portal%';

    select coalesce(jsonb_agg(elem), '[]'::jsonb)
      into v_incoming_regular
      from jsonb_array_elements(v_incoming_items) as elem
     where not ((elem ->> 'category') = 'portal'
        or lower(coalesce(elem ->> 'name', '')) like '%portal%');

    select coalesce(jsonb_agg(elem), '[]'::jsonb)
      into v_existing_portals
      from jsonb_array_elements(v_prev_items) as elem
     where ((elem ->> 'category') = 'portal'
        or lower(coalesce(elem ->> 'name', '')) like '%portal%')
       and lower(coalesce(elem ->> 'name', '')) <> 'portals';

    select coalesce(jsonb_agg(elem), '[]'::jsonb)
      into v_existing_regular
      from jsonb_array_elements(v_prev_items) as elem
     where not ((elem ->> 'category') = 'portal'
        or lower(coalesce(elem ->> 'name', '')) like '%portal%');

    v_merged_items :=
      (case when jsonb_array_length(v_incoming_portals) > 0 then v_incoming_portals else v_existing_portals end)
      || (case when jsonb_array_length(v_incoming_regular) > 0 then v_incoming_regular else v_existing_regular end);
  end if;

  insert into public.inventory_snapshots (user_id, account_id, currencies, items, updated_at)
  values (p_user_id, p_account_id, v_merged_cur, v_merged_items, p_updated_at)
  on conflict (account_id) do update
    set user_id = excluded.user_id,
        currencies = excluded.currencies,
        items = excluded.items,
        updated_at = excluded.updated_at;
end;
$$;

revoke all on function public.merge_inventory_snapshot(uuid, uuid, jsonb, jsonb, boolean, jsonb, jsonb, jsonb, boolean, timestamptz) from public, anon, authenticated;
grant execute on function public.merge_inventory_snapshot(uuid, uuid, jsonb, jsonb, boolean, jsonb, jsonb, jsonb, boolean, timestamptz) to service_role;

create or replace function public.prune_old_run_logs(days_to_keep integer default 60)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  deleted_count integer;
begin
  if days_to_keep < 1 then
    raise exception 'days_to_keep must be >= 1';
  end if;

  delete from public.run_logs
   where created_at < now() - make_interval(days => days_to_keep);

  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;

revoke all on function public.prune_old_run_logs(integer) from public, anon, authenticated;
grant execute on function public.prune_old_run_logs(integer) to service_role;
